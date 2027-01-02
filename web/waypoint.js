// A pin is just a bearing. Movement always requires an explicit choice.
const Waypoint=(()=>{
  const by=id=>document.getElementById(id),hud=by('waypoint'),arrow=by('navArrow');
  const label=by('navName'),range=by('navDistance'),auto=by('navAuto'),manual=by('navManual');
  let goal=null,search=null,revision=0,angle,metres,start=null;
  const mountain=()=>cam.place===4||cam.place===5;
  const units=()=>typeof ParkRoute==='undefined'?1:ParkRoute.units?.(cam.place)??1;
  const distance=p=>Math.hypot(p.x-cam.x,p.z-cam.z)/units();
  function pause(){
    search=null;
    auto.textContent=cam.ride?.kind==='wrc'?'赛车导航':'沿路骑行';
    auto.setAttribute('aria-pressed','false');
  }
  function clear(){
    if(!goal)return;
    if(running&&!running.arrived)endShuttle();
    pause();goal=null;revision++;hud.hidden=true;
  }
  function mark(point){
    if(cam.bio){toast('收回设备后可使用地图导航');return}
    if(!ready||cam.aboard||!point||!Number.isFinite(point.x+point.z))return false;
    if(FieldDrive.cruise)FieldDrive.brake();
    pause();goal=point;revision++;
    angle=metres=null;
    label.textContent=point.name;
    auto.hidden=!!LiveRoom.self;
    shuttle.hidden=auto.hidden||!!point.crossTo;
    auto.title=cam.ride?.kind==='wrc'?'驾驶赛车前往，转向或踩踏板可接管':'骑小电驴前往，推摇杆可接管';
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
  // Gate forecourts and signed stations are distinct. Capture the actual
  // arrival point before a photo link changes the first camera position.
  function rememberStart(crossing){
    start=null;
    if(LiveRoom.self)return;
    const {place,x,z,yaw,pitch}=cam;
    if(place===8){
      const park=Beiyan.plan;
      start=crossing?{x,z,yaw,pitch,name:'大蜀山南门'}:park.stations[cam.entrance??0]||park.spawn;
    }
    if(mountain()&&Shushan.big){
      const station=Shushan.stations[cam.entrance??22];
      if(station)start=station.x===x&&station.z===z?station:{x,z,yaw,pitch,name:station.name};
    }
  }
  function home(){
    if(cam.aboard)return;
    const park=Trail.parks[cam.place];
    const point=start&&!LiveRoom.self?start:cam.place===6?Ferry.station(0):park?park.spawn||park.stations[0]:
      mountain()?Shushan.stations[LiveRoom.self?0:cam.entrance||(Shushan.big?22:0)]:
      {x:0,z:11.6,yaw:0,pitch:-.027,name:'步道起点'};
    const marked=mark(point);
    // mark() checks arrival immediately. Keep that message when already there.
    if(marked&&goal)toast('导航回'+(cam.place===6?'码头':'起点')+' · '+point.name+' '+metres+' 米，跟随箭头前往');
    return marked;
  }
  function tick(){
    syncShuttle();
    if(!goal)return;
    if(goal.crossTo&&!ShuRegion.enabled()){
      if(FieldDrive.cruise)FieldDrive.brake();
      clear();toast('当前模式暂停跨区，已取消接驳导航');return;
    }
    const d=distance(goal);
    if(goal.crossTo)ShuRegion.approach(goal,d);
    if(FieldDrive.cruise){if(!hud.hidden)hud.hidden=true;return}
    if(goal.crossTo&&d<=1.8){
      if(cam.walked>goal.started+.03&&!hold&&!travel&&!cam.jumpTime&&!FieldMap.visible&&!dialog.open&&ShuRegion.arrive(goal,false))return;
    }else if(d<=1.8){
      const name=goal.name;
      clear();toast('已到达 · '+name,2200);return;
    }
    if(hud.hidden)hud.hidden=false;
    const car=cam.ride?.kind==='wrc';
    const action=car?'自己开':cam.ride?'自己骑':'自己走';
    if(!search&&auto.textContent!==(car?'赛车导航':'沿路骑行'))pause();
    if(manual.textContent!==action)manual.textContent=action;
    const bearing=Math.round((Math.atan2(goal.x-cam.x,cam.z-goal.z)-FieldDrive.viewYaw)*180/Math.PI);
    if(angle!==bearing){angle=bearing;arrow.style.transform='rotate('+angle+'deg)'}
    const m=goal.crossTo&&d<=1.8?0:Math.max(1,Math.round(d));
    if(metres!==m){
      metres=m;
      range.textContent=m===0?'已到南门':(goal.crossTo&&goal.name!=='南门'?'至南门 ':'')+
        (goal.crossTo&&m>=1000?(m/1000).toFixed(1)+'km':m+(goal.crossTo?'m':' m'));
    }
  }
  function draw(g,X,Z,big,zoom=1,labels=null,throughGate=false){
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
    g.setLineDash([]);
    if(throughGate){
      // On the shared chart the South Gate is just an interchange. The
      // destination pin is already painted at the actual remote station.
      g.beginPath();g.arc(u,v,r*.55,0,Math.PI*2);
      g.lineWidth=r*.22;g.strokeStyle='#ffda73';g.fillStyle='#153a36';g.fill();g.stroke();
    }else drawPin(g,u,v,r);
    g.restore();
  }
  function drawPin(g,u,v,r){
    g.save();g.translate(u,v);g.scale(r,r);
    g.beginPath();g.moveTo(0,.13);g.bezierCurveTo(-.3,-.34,-1,-.88,-1,-1.55);
    g.arc(0,-1.55,1,Math.PI,Math.PI*2);
    g.bezierCurveTo(1,-.88,.3,-.34,0,.13);
    g.fillStyle='#ffce5b';g.fill();g.lineWidth=.21;g.strokeStyle='#132e26';g.stroke();
    g.beginPath();g.arc(0,-1.55,.39,0,Math.PI*2);g.fillStyle='#18392b';g.fill();
    g.restore();
  }
  // Parks without a road graph search the reachable riding surface directly.
  // Yield between search slices so the player can still cancel or take over.
  // Off-road photographers walk to the first accessible road. Validate
  // every stride against the same rails and shores as manual movement.
  function* walkToRoad(origin){
    const queue=[{x:origin.x,z:origin.z,key:0}],visited=new Set([0]);
    let until=performance.now()+3;
    for(let i=0;i<queue.length&&i<6000;i++){
      if(performance.now()>until){yield;until=performance.now()+3}
      const p=queue[i];
      if(Heng.rideLane(p.x,p.z)&&World.clear(p.x,p.z,.4)){
        const path=[];
        for(let q=p;q.prev;q=q.prev)path.push({x:q.x,z:q.z,walk:true});
        return path.reverse();
      }
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const key=p.key+4096*a+b;
        if(visited.has(key))continue;
        let k=1;
        for(;k<=10;k++)if(!World.clear(p.x+a*k*.1,p.z+b*k*.1))break;
        if(k<=10)continue;
        visited.add(key);
        queue.push({key,x:p.x+a,z:p.z+b,prev:p});
      }
    }
    return null;
  }
  function* pathTo(target){
    let origin=cam;
    const result=[];
    if(cam.place===8&&(Math.hypot(target.x-cam.x,target.z-cam.z)>25||
      Beiyan.district?.(cam.x,cam.z)||Beiyan.district?.(target.x,target.z))){
      const link=Beiyan.route(cam,target);
      if(link.length){
        const entry=yield* legTo(cam,link[0],false);
        if(entry){
          const exit=yield* legTo(link.at(-1),target,true);
          return entry.concat(link.slice(1),exit);
        }
      }
    }
    if(cam.place===7&&!Heng.rideLane(cam.x,cam.z)){
      const approach=yield* walkToRoad(cam);
      if(!approach)return [];
      result.push(...approach);
      origin=approach.at(-1);
    }
    const car=cam.ride?.kind==='wrc';
    const turns=target.via||(cam.place===7?Heng.approachRoute(origin,target,car):[]);
    // Approach the hairpin at Red Maple Ridge from the west. The shortcut
    // from the east needs a U-turn in a single-lane junction.
    if(car&&!target.via&&cam.place===3){
      const ridge=p=>p.z>105&&p.z<175&&Math.abs(p.x-Trail.redTrail(p.z))<1.5;
      const east=p=>p.z<100&&p.x> -102;
      const west=[{x:-122,z:96},{x:-122,z:104}];
      if(ridge(target)&&east(origin))turns.push(...west);
      else if(ridge(origin)&&east(target))turns.push(...west.reverse());
    }
    for(const dest of [...turns,target]){
      const leg=yield* legTo(origin,dest,dest===target);
      // Optional turns can be blocked. Retry from the last reachable turn.
      if(!leg)continue;
      result.push(...leg);
      origin=dest;
    }
    return result;
  }
  function* legTo(origin,target,allowEdge){
    const start={x:origin.x,z:origin.z,g:0,f:0,key:0};
    // The obstacle radius alone does not cover shorelines. Check both
    // sides of the tyre track too, particularly at diagonal pier joins.
    const heng=cam.place===7,car=cam.ride?.kind==='wrc';
    let margin;
    function open(a,b){
      const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      if(!car&&!ParkRoute.bikeLane(a.x,a.z,b.x,b.z,cam.place))return false;
      const n=Math.ceil(len/.16);
      for(let i=1;i<=n;i++){
        const x=a.x+dx*i/n,z=a.z+dz*i/n;
        const end=(a===start&&i*.16<.8)||(b===target&&(n-i)*.16<.8);
        if(car?!RallyField.road(x,z):heng&&!Heng.rideLane(x,z))return false;
        if(!World.clear(x,z,end ? .24 : margin))return false;
        if(!end&&!LiveRoom.self){
          const w=(margin-.13)/len;
          if(!Trail.walkable(x-dz*w,z+dx*w,cam.place)||!Trail.walkable(x+dz*w,z-dx*w,cam.place))return false;
        }
      }
      return true;
    }
    const distance=p=>Math.hypot(p.x-target.x,p.z-target.z);
    let closest=start;
    const island=cam.place===6&&start.z<Laoshan.islandZ+600;
    const narrow=car&&(cam.place===2||cam.place===3);
    for(const step of narrow?[.5,.37]:island&&distance(start)>100?[3,1.4,.65]:[1.4,.65]){
      margin=car?(step<1?.94:1.12):LiveRoom.self||step<1 ? .29 : .4;
      if((heng||distance(start)<45)&&open(start,target))return [target];
      const queue=ParkRoute.heap(),best=new Map([[0,0]]),closed=new Set();
      queue.push(start);
      let until=performance.now()+3,stale=0;
      for(let p=queue.pop();p&&best.size<48000;p=queue.pop()){
        if(performance.now()>until){yield;until=performance.now()+3}
        if(closed.has(p.key)||p.g>best.get(p.key))continue;
        closed.add(p.key);
        const gap=distance(p);
        if(gap<distance(closest))closest=p;
        // Bound the search around an inaccessible pin. Refine the
        // reachable side of the boundary instead of abandoning the trip.
        if(allowEdge&&distance(closest)<8&&++stale>800)break;
        // A narrow deck can fall between grid rows. Test the entire
        // approach from the bridgehead, including both railings.
        if(gap<(narrow?2:14)&&open(p,target)){
          const path=[target];
          while(p.prev){path.push(p);p=p.prev}
          return path.reverse();
        }
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
          if(!i&&!j)continue;
          const key=p.key+i*4096+j;
          if(closed.has(key))continue;
          const x=p.x+i*step,z=p.z+j*step;
          let g=p.g+step*(i&&j?Math.SQRT2:1);
          if(best.get(key)<=g)continue;
          if(narrow){
            if(!RallyField.road(x,z,.81))continue;
            const drift=cam.place===2?Math.min(Trail.dike(x,z),Trail.paiDistance(x,z)):Trail.parkPath(x,z);
            g+=step*1.3*Math.min(.5,drift*drift);
            if(best.get(key)<=g)continue;
          }
          if(car&&heng&&!Heng.rideLane(x,z,-.88))continue;
          if(!open(p,{x,z}))continue;
          best.set(key,g);
          queue.push({key,x,z,prev:p,g,f:g+(island?2:1.25)*Math.hypot(x-target.x,z-target.z)});
        }
      }
      if(allowEdge&&distance(closest)<.35)break;
    }
    if(!allowEdge)return null;
    // The grid is anchored at departure. For a narrow ramp between grid
    // lines (e.g. East Bay to the wharf), try the destination grid before
    // accepting a partial route. All riding links work in both directions.
    if(distance(closest)>.01&&(!heng||Heng.rideLane(target.x,target.z))&&World.clear(target.x,target.z)){
      const back=yield* legTo(target,start,false);
      if(back){
        back.pop(); // remove the current position
        return back.reverse().concat(target);
      }
    }
    // Use only points connected to the origin by checked tyre tracks.
    // Never snap across the wall to a closer but disconnected point.
    margin=car?.94:.29;
    const path=[];
    for(let p=closest;p.prev;p=p.prev)path.push(p);
    path.reverse();
    const tail=ParkRoute.refine(closest.x,closest.z,target.x,target.z,
      (x,z,u,v)=>open({x,z},{x:u,z:v}));
    for(const [x,z] of tail)path.push({x,z});
    return path;
  }
  function* mountainRoute(target){
    const i=target.crossTo?23:Shushan.stations.indexOf(target);
    return yield* ParkRoute.rideSearch(cam.x,cam.z,[target.x,target.z],i<0?undefined:i);
  }
  function* carTo(target){
    let raw;
    if(mountain())raw=yield* mountainRoute(target);
    if(!raw){
      const points=yield* pathTo(target);
      raw=[[cam.x,cam.z],...points.map(p=>[p.x,p.z])];
    }
    return {road:yield* RoadGuide.rally(raw)};
  }
  function plan(dx,dy){
    if(!search){
      if(mountain()&&ready&&!travel&&!hold&&!LiveRoom.self&&(FieldMap.visible||goal||cam.ride))ParkRoute.prepareRide();
      return;
    }
    if(dx||dy||cam.jumpTime||hold||travel||cam.aboard||LiveRoom.self||
      cam.ride?.kind==='wrc'&&RallyField.engaged){pause();return}
    const result=search.next();
    if(!result.done)return;
    pause();
    if(result.value?.mountain)FieldDrive.navigate(goal,result.value.path);
    else FieldDrive.rideTrail(goal,result.value);
    tick();
  }
  function detour(station){
    // The vehicle must not coast away from the checked start position
    // while a multi-frame search is running.
    if(cam.ride)FieldDrive.brake();
    if(goal!==station)mark(station);
    if(goal!==station)return;
    search=cam.ride?.kind==='wrc'?carTo(station):pathTo(station);
    auto.textContent='取消寻路';auto.setAttribute('aria-pressed','true');
    plan(0,0);
  }
  function guide(station){
    if(!mountain()||cam.ride?.kind==='wrc'||LiveRoom.self)return FieldDrive.navigate(station);
    if(cam.ride)FieldDrive.brake();
    search=(function*(){
      const path=yield* mountainRoute(station);
      return {mountain:true,path:path?yield* RoadGuide.bikePath(path):null};
    })();
    auto.textContent='取消寻路';auto.setAttribute('aria-pressed','true');
    plan(0,0);
  }
  // A shuttle is a cut between stops. Never integrate a high-speed chord
  // through terrain, or use a bird's live position as a drop-off point.
  const shuttle=by('navShuttle'),panel=by('shuttleTrip'),cancel=by('shuttleCancel'),shuttleLabel=by('navShuttleLabel');
  let coolUntil=0;
  const SHUTTLE_COOLDOWN=30000;
  const shuttleWait=()=>Math.max(0,coolUntil-Date.now());
  function syncShuttle(){
    const wait=shuttleWait(),cooling=wait>0,left=Math.ceil(wait/1000);
    if(shuttle.disabled!==cooling)shuttle.disabled=cooling;
    const text=cooling?'观光车 '+left+'s':'观光车直达';
    if(shuttleLabel.textContent!==text)shuttleLabel.textContent=text;
    if(cooling){
      shuttle.title='冷却中 · 约 '+left+' 秒后可再乘';
      shuttle.setAttribute('aria-label','观光车直达，冷却中，还需 '+left+' 秒');
    }else{
      shuttle.title='约 3 秒到附近路边，下车后步行 · 每次乘车后冷却 30 秒';
      shuttle.removeAttribute('aria-label');
    }
  }
  let running=null;
  function onRoad(x,z,p){
    if(p===8)return Beiyan.road(x,z)<1.6||Beiyan.board(x,z)||Beiyan.district?.(x,z,.48);
    if(p===7)return Heng.rideLane(x,z);
    if(p===6)return Ferry.onShore(z)&&Laoshan.path(x,z)<1.35;
    if(mountain())return !ParkRoute.walkOnly(x,z)&&(Shushan.road(x,z)<1.7||Shushan.trail(x,z)<1);
    if(Trail.board(x,z,p))return true;
    if(p===3)return Trail.parkPath(x,z)<1.1;
    if(p===2)return Trail.dike(x,z)<1.1;
    return !p&&TrailGS.active?Math.abs(x)<1:Trail.creekPath(x,z,p)<1;
  }
  function landing(x,z){
    const p=cam.place;
    if(!onRoad(x,z,p)||!World.clear(x,z,.48))return null;
    const y=Trail.floor(x,z,p);
    if(!Number.isFinite(y))return null;
    // Leave room for a step in every direction, even at a parapet or
    // a junction where the bridge overlays a much lower floodplain.
    for(const [dx,dz] of [[.42,0],[-.42,0],[0,.42],[0,-.42]]){
      if(!World.clear(x+dx,z+dz)||Math.abs(Trail.floor(x+dx,z+dz,p)-y)>.19)return null;
    }
    return {x,z,y:y+1.62};
  }
  function shuttleStop(target){
    if(cam.place===6&&!Ferry.onShore(target.z))return null;
    // Tap-time search only. Sample tightly at the curb, more sparsely
    // in the hills. Fall back to a signed stop on this side of the lake.
    for(let r=0;r<=128;r+=r<5 ? .5 : r<20 ? 1.5 : 4){
      const n=r?Math.min(64,Math.ceil(r*8)):1;
      for(let i=0;i<n;i++){
        const a=(i/n+r*.037)*Math.PI*2;
        const stop=landing(target.x+r*Math.cos(a),target.z+r*Math.sin(a));
        if(stop)return stop;
      }
    }
    const list=mountain()?Shushan.stations:cam.place===6?
      Ferry.stops[Ferry.port].map((_,i)=>Ferry.station(i)):Trail.parks[cam.place].stations;
    const gap=s=>Math.hypot(s.x-target.x,s.z-target.z);
    for(const s of [...list].sort((a,b)=>gap(a)-gap(b))){
      const stop=landing(s.x,s.z);
      if(stop)return stop;
    }
    return null;
  }
  function endShuttle(){
    if(!running)return;
    cancelAnimationFrame(running.frame);running=null;
    panel.hidden=true;panel.classList.remove('arriving');
    audio.shuttle('end');PanGyro.reset();
  }
  function transit(now){
    const trip=running;
    if(!trip)return;
    const {place,target,stop,start}=trip,elapsed=now-start;
    if(!ready||cam.place!==place||cam.aboard||LiveRoom.self||dialog.open||document.hidden||
        (!trip.arrived&&goal!==target))return endShuttle();
    if(!trip.arrived&&elapsed>=2200){
      const point=landing(stop.x,stop.z);
      if(!point){endShuttle();toast('下车点暂不可用，请重新选站');return}
      trip.arrived=true;cancel.hidden=true;coolUntil=Date.now()+SHUTTLE_COOLDOWN;syncShuttle();
      if(cam.ride)FieldDrive.parkForShuttle();
      const dx=target.x-point.x,dz=target.z-point.z,gap=Math.hypot(dx,dz)/units();
      const yaw=gap>1.8?Math.atan2(dx,-dz):target.yaw??cam.yaw;
      Object.assign(cam,point,{y:World.footing(point.x,point.z)+1.62,yaw,pitch:gap>1.8?-.045:target.pitch??-.035,stance:0,crouched:false,
        velocityX:0,velocityZ:0,bob:0,sway:0,flushRadius:5.2,blocked:false,steep:false});
      CallTrail.reset();clearFocus();PanGyro.reset();World.project();
      if(gap<=1.8)clear();
      else {tick();toast('已下车 · 跟箭头步行约 '+Math.ceil(gap)+' 米',3700)}
      by('shuttleNote').textContent='已到站';
      audio.shuttle('arrive');panel.classList.add('arriving');
      trip.finish=now+410;
    }
    if(trip.arrived&&now>=trip.finish){
      endShuttle();
      if(!goal)toast('已到达 · '+target.name,2200);
      return;
    }
    trip.frame=requestAnimationFrame(transit);
  }
  shuttle.onclick=()=>{
    if(!goal||goal.crossTo||running||!ready||hold||travel||cam.aboard||LiveRoom.self||dialog.open)return;
    if(shuttleWait()>0){toast('观光车冷却中 · 还需 '+Math.ceil(shuttleWait()/1000)+' 秒');return}
    if(cam.jumpTime){toast('落地后再乘车');return}
    const stop=shuttleStop(goal);
    if(!stop){toast('附近没有合适的下车点，请换个站点');return}
    if(distance(stop)<1.8){FieldMap.close();toast('已在最近下车点 · 请跟箭头步行');return}
    FieldMap.close();releaseAll();stopScan();hideTips();rig.vx=rig.vy=0;
    if(FieldInsects.searching)FieldInsects.search(false);
    const gap=Math.hypot(goal.x-stop.x,goal.z-stop.z)/units();
    by('shuttleName').textContent=goal.name;
    by('shuttleNote').textContent=gap>1.8?'下车后步行约 '+Math.ceil(gap)+' 米':'预计 3 秒到站';
    panel.hidden=cancel.hidden=false;cancel.focus({preventScroll:true});
    running={place:cam.place,target:goal,stop,start:performance.now(),frame:requestAnimationFrame(transit)};
    audio.shuttle('start');
  };
  cancel.onclick=()=>{if(running&&!running.arrived)endShuttle()};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)endShuttle()});
  window.addEventListener('keydown',e=>{
    if(!running||e.ctrlKey||e.metaKey||e.altKey)return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.key==='Escape'||e.key==='Enter'||e.key===' ')cancel.click();
  },true);
  auto.onclick=()=>{
    if(!goal||!ready||hold||travel||cam.aboard||LiveRoom.self||dialog.open)return;
    FieldMap.close();
    if(search){pause();return}
    releaseAll();stopScan();rig.vx=rig.vy=0;
    if(goal.crossTo&&distance(goal)<=1.8&&ShuRegion.arrive(goal,true))return;
    guide(goal);
    tick();
  };
  manual.onclick=()=>{
    pause();
    FieldMap.close();
    // A deliberate tap is enough consent to return at the crossing. A
    // passive pin or an arrival in the other scene never triggers a bounce.
    if(goal?.crossTo&&ready&&!hold&&!travel&&!cam.jumpTime&&!dialog.open&&distance(goal)<=1.8)
      ShuRegion.arrive(goal,false);
  };
  by('navClear').onclick=()=>clear();
  return {shuttleStop,mark,pin,rememberStart,home,clear,detour,guide,pause,draw,drawPin,plan,tick,pathTo,get goal(){return goal},get revision(){return revision},get planning(){return !!search},get shuttleCooldown(){return shuttleWait()}};
})();
