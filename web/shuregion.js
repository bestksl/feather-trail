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
    const trip={site:goal.crossTo,index:goal.stopIndex,pin:goal.pin,kind:cam.ride?.kind,auto,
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
    if(trip.kind&&!FieldDrive.resume(trip.kind)&&trip.kind==='wrc'){
      toast('赛车未能接续，请在道路上重新上车');return;
    }
    if(trip.pin){
      if(Waypoint.pin(trip.pin.x,trip.pin.z)&&Waypoint.goal&&trip.auto)Waypoint.guide(Waypoint.goal);
      return;
    }
    if(trip.index==null){
      toast(trip.site===8?'已到望江西路 · 向西沿路前往北雁湖':'已到大蜀山南门');return;
    }
    const station=destination(trip.site,trip.index);
    if(!Waypoint.mark(station)||!Waypoint.goal)return;
    if(trip.auto)Waypoint.guide(station);
    else toast('已进入'+title(trip.site)+'区域 · 继续前往'+station.name);
  }
  // Walking and independent driving can use the same transfer, without
  // crossing on merely visiting the gate or dismounting near a bus stop.
  function dToGate(){
    const gate=cam.place===8?ShuLink.gate:Shushan.stations[23];
    return Math.hypot(cam.x-(gate.x??gate[0]),cam.z-(gate.z??gate[1]))/scale();
  }
  function tick(){
    if(cam.bio||!enabled()||busy||hold||travel||dialog.open||FieldMap.visible||Waypoint.goal||FieldDrive.cruise){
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
  // One projected sheet for both scenes. Its origin and dimensions are in
  // metres. Loading the second survey never creates another WebGL world.
  const extent=6200;
  const uv=(x,z)=>[(x+1420)/extent,(z+4840)/extent];
  function local(site,x,z){
    if(site===8)return {x,z};
    return {x:(x-summit[0])*.75/kx-38.56,z:(z-summit[1])*.75/kz+1.03};
  }
  function markSheet(u,v,targets,tolerance){
    const x=u*extent-1420,z=v*extent-4840;
    let best=tolerance,near,tag;
    if(tolerance)for(const d of targets){
      const distance=Math.hypot(u-d.u,v-d.v);
      if(distance<best){best=distance;near=d}
      if(Math.abs(d.tx-u)<=d.w&&Math.abs(d.ty-v)<=d.h)tag=d;
    }
    const station=near||tag;
    if(station)return Waypoint.mark(remote(station.site,station.i));
    const site=ShuLink.contains(x,z)||z>-1760?8:4;
    const pin=local(site,x,z);
    if(site===cam.place)return Waypoint.pin(pin.x,pin.z);
    if(!(site===8?Beiyan.walkable(pin.x,pin.z):Shushan.walkable(pin.x,pin.z))){
      toast('这里无法落脚，请点附近的路或站点');return false;
    }
    return Waypoint.mark({...interchange(cam.place),name:title(site)+'标记点',crossTo:site,pin,started:cam.walked});
  }
  let survey;
  function prepareSheet(){
    const d=Dashu5Data,{westEdge,north,east,limit}=d.bounds,H=d.height;
    const shade=document.createElement('canvas');
    shade.width=H[0].length;shade.height=H.length;
    const c=shade.getContext('2d');
    // North-west illumination from the same elevation samples as the game.
    for(let j=0;j<H.length;j++)for(let i=0;i<H[j].length;i++){
      const h=H[j][i],s=(h-H[j][Math.max(0,i-1)])+(h-H[Math.max(0,j-1)][i]);
      c.globalAlpha=Math.min(1,i/6,j/5,(H.length-1-j)/6,(H[j].length-1-i)/6);
      c.fillStyle='hsl('+(144-h*.29)+' 29% '+(26+h*.114+Math.min(8,Math.max(-8,s*.68)))+'%)';
      c.fillRect(i,j,1,1);
    }
    const line=(path,points)=>{
      for(let j=0;j<points.length;j++){
        const [x,z]=points[j];
        if(j)path.lineTo(x,z);else path.moveTo(x,z);
      }
      return path;
    };
    const roads=new Path2D(),walks=new Path2D(),water=new Path2D();
    for(const r of d.roads)line(r.kind==='avenue'?roads:walks,r.pts.map(p=>project(...p)));
    for(const l of d.lakes)line(water,l.edge.map((r,i)=>{
      const a=i*Math.PI*2/l.edge.length;
      return project(l.x+r*Math.cos(a),l.z+r*Math.sin(a));
    })).closePath();
    const G=BeiyanGeo,lake=new Path2D(),park=line(new Path2D(),G.park),isles=new Path2D();
    const streets=new Path2D(),blocks=new Path2D();
    for(const rings of G.streets.surface)for(const points of rings)line(streets,points).closePath();
    for(const [x,z,u,v,w] of G.buildings){
      const k=w/Math.hypot(u,v);
      if(!Number.isFinite(k))continue;
      line(blocks,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+(a*u-b*v*k)/2,z+(a*v+b*u*k)/2])).closePath();
    }
    for(const path of G.pools)line(lake,path).closePath();
    for(const path of G.islands)line(isles,path).closePath();
    for(const path of G.paths)line(walks,path);
    for(const i of G.bridges)if(G.paths[i])line(roads,G.paths[i]);
    const dots=[];
    for(const site of [4,8])stations(site).forEach((p,i)=>{
      const [u,v]=uv(...coord(site,p));
      dots.push({site,i,u,v,name:p.name});
    });
    return {shade,roads,walks,water,park,lake,isles,dots,streets,blocks,link:line(new Path2D(),ShuLink.path()),
      from:project(westEdge,north),to:project(east,limit)};
  }
  // Paint into the map's existing 720 px cache. Only the player and active
  // trip are redrawn on live ticks, even when zoomed into the other region.
  function chart(canvas,width,centre,zoom){
    const c=canvas.getContext('2d'),s=720*zoom,m=s/extent;
    const X=u=>360+(u-centre[0])*s,Z=v=>360+(v-centre[1])*s;
    const P=x=>X((x+1420)/extent),Q=z=>Z((z+4840)/extent);
    const {shade,roads,walks,water,park,lake,isles,dots,streets,blocks,link,from,to}=survey??=prepareSheet();
    c.save();c.setTransform(1,0,0,1,0,0);
    const wash=c.createLinearGradient(0,0,160,680);
    wash.addColorStop(0,'#284b3d');wash.addColorStop(1,'#133435');c.fillStyle=wash;c.fillRect(0,0,720,720);
    c.save();c.setTransform(m,0,0,m,P(0),Q(0));
    c.strokeStyle='#bbdebc15';c.lineWidth=1/m;c.beginPath();
    const interval=zoom>3?250:500;
    for(let j=-5000;j<5000;j+=interval){c.moveTo(j,-5000);c.lineTo(j,1800);c.moveTo(-2000,j);c.lineTo(5000,j)}
    c.stroke();
    fill(streets,'#91aca32d');fill(blocks,'#a0b8b02a');
    c.drawImage(shade,from[0],from[1],to[0]-from[0],to[1]-from[1]);
    c.lineJoin='round';c.lineCap='round';
    function fill(shape,color){c.fillStyle=color;c.fill(shape,'evenodd')}
    function stroke(shape,color,w){c.strokeStyle=color;c.lineWidth=w/m;c.stroke(shape)}
    fill(park,'#466e49');stroke(park,'#749464',1.5);
    for(const p of [lake,water]){
      fill(p,'#246879');stroke(p,'#87c0b3',1.8);
    }
    fill(isles,'#74985e');
    stroke(walks,'#cecd9b',Math.min(3,1.2*Math.sqrt(zoom)));
    stroke(roads,'#254137',6);stroke(roads,'#ead49c',3.4);
    c.restore();
    ShuLink.chart(c,P,Q,1/Math.sqrt(zoom));
    const selected=Waypoint.goal;
    c.save();c.setTransform(m,0,0,m,P(0),Q(0));c.lineJoin='round';c.lineCap='round';
    stroke(link,'#152f2e',9);
    stroke(link,selected?.crossTo?'#74ffdb':'#f7cd7b',5);
    c.restore();
    const dest=selected?.crossTo?(selected.pin||destination(selected.crossTo,selected.stopIndex)):selected;
    const targetSite=selected?.crossTo||cam.place;
    const targets=dots.map(d=>({...d,x:X(d.u),y:Z(d.v)})).filter(d=>d.x>-10&&d.x<730&&d.y>-10&&d.y<730);
    const used=[],font=Math.max(19,Math.min(31,12*720/width));
    // Only the first leg is drivable in the current scene. Use the same
    // dotted bearing for the next leg, reserving solid teal for roads.
    const via=!!selected?.crossTo;
    const finish=via?coord(targetSite,dest):null;
    if(via){
      const x=P(finish[0]),z=Q(finish[1]);
      const gate=coord(cam.place,selected);
      used.push({x,y:z-23,w:18,h:24});
      c.save();c.beginPath();c.moveTo(P(gate[0]),Q(gate[1]));c.lineTo(x,z);
      c.lineCap='round';c.setLineDash([8,12]);
      c.strokeStyle='#102e28af';c.lineWidth=8;c.stroke();
      c.strokeStyle='#ffda73';c.lineWidth=4;c.stroke();c.restore();
    }
    c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
    const label=(name,x,y,color,size,priority=false)=>{
      const h=size*.69;
      c.font='bold '+size+'px sans-serif';
      const w=c.measureText(name).width/2;
      if(x-w<8||x+w>712||y-h<64||y+h>651||used.some(p=>Math.abs(p.x-x)<p.w+w+12&&Math.abs(p.y-y)<p.h+h+8))return;
      if(!priority&&targets.some(t=>Math.abs(t.x-x)<w+9&&Math.abs(t.y-y)<h+7))return;
      used.push({x,y,w,h});
      c.strokeStyle='#132e27';c.lineWidth=7;c.fillStyle=color;
      c.strokeText(name,x,y);c.fillText(name,x,y);
      return {tx:centre[0]+(x-360)/s,ty:centre[1]+(y-360)/s,w:(w+5)/s,h:h/s};
    };
    if(zoom<=1.72){
      label('大蜀山',P(2050),Q(-4050),'#ffeeaf',font*1.32,true);
      label('北雁湖',P(1090),Q(390),'#adf3ee',font*1.32,true);
    }
    function dot(x,y,r,color){
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
      c.strokeStyle='#102b21';c.lineWidth=2.6;c.stroke();
    }
    const major={4:[23,5,22,29,25,36,37,2,11,1,0,21],8:[4,0,8,12,14,2,7,11]};
    const priority=d=>{
      if(targetSite===d.site&&destination(d.site,d.i)===dest)return -1;
      const rank=major[d.site].indexOf(d.i);
      return rank===-1?99:rank;
    };
    targets.sort((a,b)=>priority(a)-priority(b));
    const zoomed=zoom>2;
    for(const d of targets){
      const big=priority(d)<(zoomed?99:5);
      dot(d.x,d.y,big?8:zoomed?6:4.5,d.site===8?'#93e5db':'#ffda82');
    }
    for(const d of targets){
      if(!zoomed&&priority(d)>(zoom>1.4?11:5))continue;
      const w=d.name.length*font/2+14,h=font*.74+10;
      for(const [a,b] of [[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,1],[-1,-1],[1,1],[0,-1.65],[0,1.65]]){
        const box=label(d.name,d.x+w*a,d.y+h*b,'#fff6d4',font,priority(d)<2);
        if(box){Object.assign(d,box);break}
      }
    }
    label('望江西路',P(1020),Q(-1890),'#fae2a5',font*.84);
    label('浮山路',P(-540),Q(-1520),'#fae2a5',font*.84);
    if(via)Waypoint.drawPin(c,P(finish[0]),Q(finish[1]),18);
    else if(dest){
      const [x,z]=coord(targetSite,dest);
      dot(P(x),Q(z),13,'#ff9b56');
    }
    const metres=[1000,500,250,100,50].find(n=>n*m<142)||50;
    c.fillStyle='#102d26e8';c.fillRect(548,656,172,64);c.fillRect(658,0,62,57);
    c.fillStyle='#fff2c4';c.font='bold 23px sans-serif';
    c.fillText('N',689,30);c.fillText(metres===1000?'1 km':metres+' m',634,678);
    c.fillRect(634-metres*m/2,696,metres*m,3);
    c.restore();
    return targets;
  }
  function live(c,centre,zoom){
    const [ox,oz]=uv(...coord(cam.place,{x:0,z:0})),m=zoom*720/extent;
    const mx=cam.place===8?m:m*kx/.75,mz=cam.place===8?m:m*kz/.75;
    const X=x=>360+(ox-centre[0])*720*zoom+x*mx;
    const Z=z=>360+(oz-centre[1])*720*zoom+z*mz;
    Waypoint.draw(c,X,Z,true,1,null,!!Waypoint.goal?.crossTo);
    window.PeerDemo?.map(c,X,Z,true);
    c.save();c.translate(X(cam.x),Z(cam.z));c.rotate(cam.yaw);
    c.fillStyle='#fff9c5';c.strokeStyle='#0e251e';c.lineWidth=5;
    c.beginPath();c.moveTo(0,-22);c.lineTo(14,15);c.lineTo(0,9);c.lineTo(-14,15);c.closePath();c.stroke();c.fill();c.restore();
  }
  return {enabled,other,title,coord,stations,remote,connect,approach,enter,continueTrip,arrive,tick,overview,
    uv,extent,chart,live,markSheet};
})();
