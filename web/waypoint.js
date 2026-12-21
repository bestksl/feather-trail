// A pin is just a bearing. Only the explicit Auto button can start movement.
const Waypoint=(()=>{
  const by=id=>document.getElementById(id),hud=by('waypoint'),arrow=by('navArrow');
  const label=by('navName'),range=by('navDistance'),auto=by('navAuto'),manual=by('navManual');
  let goal=null,walk=null,revision=0,angle,metres;
  const mountain=()=>cam.place===4||cam.place===5;
  const distance=p=>Math.hypot(p.x-cam.x,p.z-cam.z);
  function pause(){
    walk=null;
    auto.textContent='自动导航';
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
    auto.title=mountain()?'沿路骑行，推摇杆可接管':'沿可通行地面步行，推摇杆可接管';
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
    const last=walk&&walk.path?.length===walk.index+1;
    if(walk?last&&d<=.12:d<=1.8){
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
    if(!goal||FieldDrive.trip){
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
  // Outside Shushan there is no vehicle network. Search in small frame
  // slices, then steer normal World.walk input. Never write camera coordinates.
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
    function open(a,b){
      // Keep a small safety margin on bends. Tight starts and stops
      // (e.g. the temple steps) must fit the actual walking footprint.
      const radius=(b===target||a===start) ? .24 : .29;
      const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.18);
      for(let i=1;i<=n;i++){
        if(!World.clear(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,radius))return false;
      }
      return true;
    }
    if(Math.hypot(start.x-target.x,start.z-target.z)<45&&open(start,target))return [target];
    for(const step of [1.4,.65]){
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
  function steer(dt,dx,dy){
    if(!walk)return;
    if(dx||dy||cam.jumpTime||hold||travel||cam.ride||cam.aboard){pause();return}
    if(!walk.path){
      const result=walk.search.next();
      if(!result.done)return [0,0];
      if(!result.value){pause();toast('找不到通路，请按箭头自行绕行');return}
      walk.path=result.value;walk.search=null;
      auto.textContent='停止步行';
    }
    let p=walk.path[walk.index];
    if(distance(p)<.09&&walk.index+1<walk.path.length){
      p=walk.path[++walk.index];walk.best=Infinity;
    }
    const d=distance(p);
    if(d<walk.best-.01){walk.best=d;walk.stuck=0}
    else if((walk.stuck+=dt)>.8){pause();toast('前方受阻，已停止自动步行');return}
    const yaw=Math.atan2(p.x-cam.x,cam.z-p.z);
    // Ease toward the station's viewing direction over the final few steps.
    // Steering still follows the path, so the view turn never cuts a corner.
    let look=yaw;
    if(goal.yaw!=null&&distance(goal)<2.5){
      look=goal.yaw;
      cam.pitch+=(goal.pitch-cam.pitch)*-Math.expm1(-dt*7);
    }
    cam.yaw=World.angle(cam.yaw+World.angle(look-cam.yaw)*-Math.expm1(-dt*7));
    const scale=Math.min(1,d/Math.max(.001,3.05*dt));
    return [Math.sin(yaw-cam.yaw)*scale,-Math.cos(yaw-cam.yaw)*scale];
  }
  auto.onclick=()=>{
    if(!goal||!ready||hold||travel||cam.aboard||LiveRoom.self||dialog.open)return;
    FieldMap.close();
    if(walk){pause();return}
    releaseAll();stopScan();rig.vx=rig.vy=0;
    if(mountain()){
      FieldDrive.navigate(goal);
      tick();return;
    }
    walk={search:pathTo(goal),index:0,best:Infinity,stuck:0};
    auto.textContent='寻路中…';auto.setAttribute('aria-pressed','true');
  };
  manual.onclick=()=>{
    pause();
    FieldMap.close();
  };
  by('navClear').onclick=()=>clear();
  return {mark,pin,home,clear,pause,draw,steer,tick,pathTo,get goal(){return goal},get revision(){return revision},get walking(){return !!walk}};
})();
