// A pin is just a bearing. Only the explicit Auto button can start movement.
const Waypoint=(()=>{
  const by=id=>document.getElementById(id),hud=by('waypoint'),arrow=by('navArrow');
  const label=by('navName'),range=by('navDistance'),auto=by('navAuto'),manual=by('navManual');
  let goal=null,search=null,revision=0,angle,metres;
  const mountain=()=>cam.place===4||cam.place===5;
  const distance=p=>Math.hypot(p.x-cam.x,p.z-cam.z);
  function pause(){
    search=null;
    auto.textContent='自动骑行';
    auto.setAttribute('aria-pressed','false');
  }
  function clear(){
    if(!goal)return;
    pause();goal=null;revision++;hud.hidden=true;
  }
  function mark(point){
    if(!ready||cam.aboard||!point||!Number.isFinite(point.x+point.z))return false;
    if(FieldDrive.cruise)FieldDrive.brake();
    pause();goal=point;revision++;
    angle=metres=null;
    label.textContent=point.name;
    auto.hidden=!!LiveRoom.self;
    auto.title='骑小电驴前往，推摇杆可接管';
    tick();
    return true;
  }
  // A map pixel often covers a tree or railing. Pick a nearby free footprint
  // only on the same shore. Never move the player to make a pin fit.
  function pin(x,z){
    if(cam.aboard||!Number.isFinite(x+z))return false;
    for(let r=0;r<=4;r+=.8)for(let i=0;i<(r?16:1);i++){
      const u=x+r*Math.cos(i*Math.PI/8),v=z+r*Math.sin(i*Math.PI/8);
      if(cam.place===6&&!Ferry.onShore(v))continue;
      if(World.clear(u,v))return mark({x:u,z:v,name:'标记点'});
    }
    toast('这里无法落脚，请点附近的路或站点');
    return false;
  }
  function home(){
    if(cam.aboard)return;
    if(cam.place===6)return mark(Ferry.station(0));
    if(Trail.parks[cam.place])return mark(Trail.parks[cam.place].stations[0]);
    if(mountain())return mark(Shushan.stations[LiveRoom.self?0:cam.entrance||0]);
    return mark({x:0,z:11.6,yaw:0,pitch:-.027,name:'步道起点'});
  }
  function tick(){
    if(!goal)return;
    if(FieldDrive.cruise){if(!hud.hidden)hud.hidden=true;return}
    const d=distance(goal);
    if(d<=1.8){
      const name=goal.name;
      clear();toast('已到达 · '+name,2200);return;
    }
    if(hud.hidden)hud.hidden=false;
    const action=cam.ride?'自己骑':'自己走';
    if(manual.textContent!==action)manual.textContent=action;
    const bearing=Math.round((Math.atan2(goal.x-cam.x,cam.z-goal.z)-FieldDrive.viewYaw)*180/Math.PI);
    if(angle!==bearing){angle=bearing;arrow.style.transform='rotate('+angle+'deg)'}
    const m=Math.max(1,Math.round(d));
    if(metres!==m){metres=m;range.textContent=m+' m'}
  }
  function draw(g,X,Z,big,zoom=1,labels=null){
    // Project the remaining route on both the live chart and minimap.
    const trip=FieldDrive.trip;
    if(trip){
      const {path,index,station}=trip;
      g.save();g.beginPath();g.moveTo(X(cam.x),Z(cam.z));
      for(let j=index;j<path.length;j++)g.lineTo(X(path[j][0]),Z(path[j][1]));
      g.lineJoin='round';g.lineCap='round';
      g.strokeStyle='#102e28';g.lineWidth=(big?13:28)/zoom;g.stroke();
      g.strokeStyle='#72ffde';g.lineWidth=(big?7:16)/zoom;g.stroke();
      g.beginPath();g.arc(X(station.x),Z(station.z),(big?12:23)/zoom,0,Math.PI*2);
      g.fillStyle='#153a36';g.fill();g.stroke();
      g.restore();
    }
    if(!goal||trip){
      if(labels)g.drawImage(labels,0,0);
      return;
    }
    const x=X(cam.x),z=Z(cam.z),dx=X(goal.x)-x,dz=Z(goal.z)-z;
    const f=big?1:Math.min(1,255/(zoom*Math.hypot(dx,dz)));
    const u=x+f*dx,v=z+f*dz,r=(big?19:32)/zoom;
    g.save();g.lineCap='round';
    g.beginPath();g.moveTo(x,z);g.lineTo(u,v);
    g.setLineDash([r*.78,r*.94]);
    g.lineWidth=r*.65;g.strokeStyle='#1b2c27aa';g.stroke();
    g.lineWidth=r*.34;g.strokeStyle='#ffda73';g.stroke();
    // Keep place names above the dashed bearing, but below the pin.
    if(labels)g.drawImage(labels,0,0);
    g.setLineDash([]);g.translate(u,v);g.scale(r,r);
    g.beginPath();g.moveTo(0,.13);g.bezierCurveTo(-.3,-.34,-1,-.88,-1,-1.55);
    g.arc(0,-1.55,1,Math.PI,Math.PI*2);
    g.bezierCurveTo(1,-.88,.3,-.34,0,.13);
    g.fillStyle='#ffce5b';g.fill();g.lineWidth=.21;g.strokeStyle='#132e26';g.stroke();
    g.beginPath();g.arc(0,-1.55,.39,0,Math.PI*2);g.fillStyle='#18392b';g.fill();
    g.restore();
  }
  // Parks without a road graph use the same ground routes as pedestrians.
  // Yield between search slices so the player can still cancel or take over.
  function* pathTo(target){
    let origin=cam;
    const result=[];
    for(const dest of [...(target.via||[]),target]){
      const leg=yield* legTo(origin,dest);
      if(!leg)return null;
      result.push(...leg);
      origin=dest;
    }
    return result;
  }
  function* legTo(origin,target){
    const start={x:origin.x,z:origin.z,g:0,f:0,key:0};
    // The obstacle radius alone does not cover shorelines. Check both
    // sides of the tyre track too, particularly at diagonal pier joins.
    let margin;
    function open(a,b){
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      const n=Math.ceil(len/.16);
      for(let i=1;i<=n;i++){
        const x=a.x+dx*i/n,z=a.z+dz*i/n;
        const end=(a===start&&i*.16<.8)||(b===target&&(n-i)*.16<.8);
        if(!World.clear(x,z,end ? .24 : margin))return false;
        if(!end&&!LiveRoom.self){
          const w=(margin-.13)/len;
          if(!Trail.walkable(x-dz*w,z+dx*w,cam.place)||!Trail.walkable(x+dz*w,z-dx*w,cam.place))return false;
        }
      }
      return true;
    }
    for(const step of [1.4,.65]){
      margin=LiveRoom.self||step<1 ? .29 : .4;
      if(Math.hypot(start.x-target.x,start.z-target.z)<45&&open(start,target))return [target];
      const queue=ParkRoute.heap(),best=new Map([[0,0]]);
      queue.push(start);
      let until=performance.now()+3;
      for(let p=queue.pop();p&&best.size<48000;p=queue.pop()){
        if(performance.now()>until){yield;until=performance.now()+3}
        if(p.g>best.get(p.key))continue;
        if(Math.hypot(p.x-target.x,p.z-target.z)<4&&open(p,target)){
          const path=[target];
          while(p.prev){path.push(p);p=p.prev}
          return path.reverse();
        }
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
          if(!i&&!j)continue;
          const key=p.key+i*4096+j,g=p.g+step*(i&&j?Math.SQRT2:1);
          if(best.has(key)&&best.get(key)<=g)continue;
          const x=p.x+i*step,z=p.z+j*step;
          if(!open(p,{x,z}))continue;
          best.set(key,g);
          queue.push({key,x,z,prev:p,g,f:g+1.25*Math.hypot(x-target.x,z-target.z)});
        }
      }
    }
    return null;
  }
  function plan(dx,dy){
    if(!search)return;
    if(dx||dy||cam.jumpTime||hold||travel||cam.aboard||LiveRoom.self){pause();return}
    const result=search.next();
    if(!result.done)return;
    pause();
    if(!result.value){toast('找不到通路，请按箭头自行绕行');return}
    FieldDrive.rideTrail(goal,result.value);
    tick();
  }
  auto.onclick=()=>{
    if(!goal||!ready||hold||travel||cam.aboard||LiveRoom.self||dialog.open)return;
    FieldMap.close();
    if(search){pause();return}
    releaseAll();stopScan();rig.vx=rig.vy=0;
    if(mountain()){
      FieldDrive.navigate(goal);
      tick();return;
    }
    search=pathTo(goal);
    auto.textContent='取消寻路';auto.setAttribute('aria-pressed','true');
    plan(0,0);
  };
  manual.onclick=()=>{
    pause();
    FieldMap.close();
  };
  by('navClear').onclick=()=>clear();
  return {mark,pin,home,clear,pause,draw,plan,tick,pathTo,get goal(){return goal},get revision(){return revision},get planning(){return !!search}};
})();
