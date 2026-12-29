// A common survey for two independently loaded habitats. Only the active
// region owns a WebGL scene, wildlife clocks, collision grid and driver.
const ShuRegion=(()=>{
  const summit=[(117.1707934-117.147)*94686,(31.814-31.840586)*110880],kx=94686/(111320*Math.cos(31.840586*Math.PI/180)),kz=110880/111320;
  const scale=()=>typeof ParkRoute==='undefined'?1:ParkRoute.units?.(cam.place)??1;
  const project=(x,z)=>[summit[0]+(x+38.56)*kx/.75,summit[1]+(z-1.03)*kz/.75];
  const enabled=()=> (cam.place===8?ShuLink.open():cam.place===4&&Shushan.v5&&!LiveRoom.self&&!BirdRace.running);
  const other=()=>cam.place===8?4:8;
  const title=site=>site===8?'北雁湖':'大蜀山';
  const stations=site=>site===8?Beiyan.plan.stations:Shushan.stations;
  const destination=(site,index)=>stations(site)[index];
  const coord=(site,p)=>site===8?[p.x,p.z]:project(p.x,p.z);
  // The lake corridor ends on the eastbound carriageway beside station 24.
  // On the mountain the signed crossing goes north towards the gatehouse.
  function interchange(site){
    if(site===4)return Shushan.stations[23];
    const [x,z]=ShuLink.gate;
    return {x,z,name:'大蜀山南门'};
  }
  async function connect(){
    await window.XY_BOOT?.scene?.(other());
    if(!Shushan.v5)throw Error('旧版山图不支持接驳');
  }
  function remote(site,index){
    const goal=destination(site,index);
    if(cam.place===site)return goal;
    return {...interchange(cam.place),name:goal.name,crossTo:site,stopIndex:index,started:cam.walked};
  }
  let busy=false,notice,returnAfter=0,preparing=null;
  function approach(goal,distance){
    if(distance>350||busy||preparing===goal)return;
    preparing=goal;
    // Prepare the next region's static textures near the boundary. Scene
    // construction must wait until the outgoing GPU buffers are released.
    const site=goal.crossTo;
    const keys=site===4?Shushan.resources.concat(cam.season===0?['blossom']:[]):['mountsky','soil-small','bough'];
    World.preload(keys,'high').catch(()=>{if(preparing===goal)preparing=null});
  }
  function arrive(goal,auto){
    if(!enabled()||goal.crossTo!==other())return false;
    if(busy)return true;
    if(Math.hypot(cam.x-goal.x,cam.z-goal.z)>2*scale()){
      toast('南门接驳点在前方，请沿道路靠近');return false;
    }
    const trip={site:goal.crossTo,index:goal.stopIndex,kind:cam.ride?.kind,auto,
      pitch:cam.pitch,walked:cam.walked};
    busy=true;
    if(notice)notice.hidden=true;
    const origin=cam.place;
    if(cam.ride)FieldDrive.brake();
    // Finish the current position and odometer update before changing scene.
    queueMicrotask(async()=>{
      try{
        if(!ready||cam.place!==origin||!enabled())return;
        trip.walked=cam.walked;
        FieldMap.close();
        await locationChange(trip.site,null,null,trip);
      }finally{busy=false;preparing=null}
    });
    return true;
  }
  function enter(trip){
    const gate=interchange(trip.site),{x,z}=gate;
    // Face the continuation of the crossing, including on foot.
    let yaw=gate.yaw??0;
    if(trip.site===8){
      const [,next]=ShuLink.path(false);
      if(next)yaw=Math.atan2(next[0]-x,z-next[1]);
    }
    Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw,pitch:trip.pitch,walked:trip.walked});
    World.project();
  }
  function continueTrip(trip){
    // Do not let a double tap undo a crossing. Re-enable an explicit
    // return once the arrival message has had time to appear.
    returnAfter=performance.now()+1800;
    if(trip.kind)FieldDrive.resume(trip.kind);
    if(trip.index==null){
      toast(trip.site===8?'已到望江西路 · 向西沿路前往北雁湖':'已到大蜀山南门');return;
    }
    const station=destination(trip.site,trip.index);
    if(!Waypoint.mark(station)||!Waypoint.goal)return;
    if(trip.auto)FieldDrive.navigate(station);
    else toast('已进入'+title(trip.site)+'区域 · 继续前往'+station.name);
  }
  // Walking and independent driving can use the same transfer, without
  // crossing on merely visiting the gate or dismounting near a bus stop.
  function dToGate(){
    const gate=cam.place===8?ShuLink.gate:Shushan.stations[23];
    return Math.hypot(cam.x-(gate.x??gate[0]),cam.z-(gate.z??gate[1]))/scale();
  }
  function tick(){
    if(!enabled()||busy||hold||travel||dialog.open||FieldMap.visible||Waypoint.goal||FieldDrive.cruise){
      if(notice&&!notice.hidden)notice.hidden=true;
      return;
    }
    const d=dToGate();
    if(d>(cam.ride?11:3)||performance.now()<returnAfter){if(notice&&!notice.hidden)notice.hidden=true;return}
    if(!notice){
      notice=document.createElement('button');notice.id='shuTransfer';
      camera.append(notice);
      notice.onclick=async()=>{
        const site=cam.place;
        notice.disabled=true;
        try{
          await connect();
          if(!ready||!enabled()||site!==cam.place)return;
          const goal=remote(other(),other()===8?0:23);
          goal.stopIndex=null;
          // At speed the button appears a few metres early. Guide the
          // rider up to the crossing instead of jumping over the road.
          if(dToGate()>1.8){
            goal.name='南门';
            Waypoint.mark(goal);
          }else arrive(goal,false);
        }catch{toast('暂时无法连接，请重试')}
        finally{notice.disabled=false}
      };
    }
    if(notice.hidden||!notice.textContent)notice.textContent=other()===8?'前往北雁湖 →':'进入大蜀山 →';
    notice.hidden=false;
  }
  // Draw a compact joined overview only while picking between regions.
  function overview(canvas,selected){
    const g=canvas.getContext('2d'),P=x=>162+x*.122,Q=z=>568+z*.122;
    const draw=(pts,ink,width,fill=false)=>{
      g.beginPath();
      for(const [i,[x,z]] of pts.entries())i?g.lineTo(P(x),Q(z)):g.moveTo(P(x),Q(z));
      if(fill){g.fillStyle=ink;g.fill()}else{g.lineWidth=width;g.strokeStyle=ink;g.stroke()}
    };
    const dot=([x,z],r,color)=>{
      g.beginPath();g.arc(P(x),Q(z),r,0,Math.PI*2);g.fillStyle=color;g.fill();
      g.strokeStyle='#102d29';g.lineWidth=2.5;g.stroke();
    };
    const text=(s,x,y,size=22,color='#fffadc')=>{
      g.lineWidth=7;g.strokeStyle='#122c27';g.fillStyle=color;g.font='bold '+size+'px sans-serif';
      g.strokeText(s,x,y);g.fillText(s,x,y);
    };
    g.save();g.resetTransform();g.lineCap='round';g.lineJoin='round';
    g.fillStyle='#233f38';g.fillRect(0,0,720,720);
    const d=Dashu5Data,{westEdge,north,east,limit}=d.bounds;
    draw([[westEdge,north],[east,north],[east,limit],[westEdge,limit]].map(p=>project(...p)),'#395d46',0,true);
    for(const r of d.roads)draw(r.pts.map(v=>project(...v)),r.kind==='avenue'?'#a9b78b':'#87a177',r.kind==='avenue'?2:1);
    for(const lake of d.lakes)draw(lake.edge.map((r,i)=>project(lake.x+r*Math.cos(i*2*Math.PI/lake.edge.length),lake.z+r*Math.sin(i*2*Math.PI/lake.edge.length))),'#4d9caa',0,true);
    draw(BeiyanGeo.park,'#587950',0,true);
    for(const l of BeiyanGeo.pools)draw(l,'#58a8b5',0,true);
    for(const l of BeiyanGeo.islands)draw(l,'#709a58',0,true);
    for(const l of BeiyanGeo.paths)draw(l,'#dada9c',1.3);
    ShuLink.chart(g,P,Q,1);
    const hits=[];
    for(const site of [4,8])stations(site).forEach((s,i)=>{
      const pt=coord(site,s);
      hits.push({x:P(pt[0]),z:Q(pt[1]),site,i});
      dot(pt,5,site===cam.place?'#e6efcb':'#ffdb82');
    });
    text('大蜀山',391,114,32);text('北雁湖',257,590,32);
    text('望江西路',236,281,20);text('浮山路',70,388,20);
    text('南门',461,311,22);text('北入口',166,470,21);
    text('N ↑',650,49);text('1 km',565,667,20);draw([[3250,935],[4250,935]],'#fffad8',4);
    dot(coord(cam.place,cam),9,'#82ffdc');
    if(selected){
      const pt=coord(selected.site,selected.point);
      dot(pt,12,'#ffc451');
      text(selected.point.name,Math.max(16,Math.min(P(pt[0])+14,704-selected.point.name.length*24)),Math.max(27,Q(pt[1])-15),23);
    }
    g.restore();return hits;
  }
  return {enabled,other,title,coord,stations,remote,connect,approach,enter,continueTrip,arrive,tick,overview};
})();
