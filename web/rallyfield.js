// Manual driving, using the same collision grid and footing as a photographer.
// No route graph, parked-bike slot or slope restrictions for bicycles here.
const RallyField=(()=>{
  const {sin,cos,abs,min,max,hypot}=Math;
  const by=id=>document.getElementById(id);
  const axle=1.27,track=.79,sides=[-1,1];
  // The terrain colour and the walkable area are deliberately broader than
  // a road. Use the mapped lane widths, even on low detail and at night.
  function road(x,z,inset=0){
    const p=cam.place;
    if(p===8)return Beiyan.driveLane(x,z);
    if(p===7)return Heng.rideLane(x,z);
    if(p===6)return Laoshan.driveLane(x,z);
    if(p===4||p===5){
      if(Shushan.driveLane)return Shushan.driveLane(x,z);
      if(Shushan.carriageGap)return Shushan.carriageGap(x,z)<=0;
      return Shushan.road(x,z)<=1.76;
    }
    if(p===3)return Trail.parkPath(x,z)<=1.48-inset||Trail.board(x,z,p);
    if(p===2)return Trail.dike(x,z)<=1.48-inset||Trail.board(x,z,p)&&
      (!inset||Trail.paiDistance(x,z)<=1.5-inset||Trail.pier2At(x,z)&&abs(x)<=1.75-inset);
    if(p===0&&typeof TrailGS!=='undefined'&&TrailGS.active)return Trail.walkable(x,z,p);
    return (p===0||p===1)&&(Trail.creekPath(x,z,p)<=1.48||Trail.board(x,z,p));
  }
  // Check at the yaw of the vehicle, not the travel vector: in a slide
  // the outer rear tyre may reach the kerb before the front does.
  function onRoad(x,z,s,c,pad=0){
    const w=track+pad,dx=s*axle,dz=c*axle,u=c*w,v=s*w;
    return road(x,z)&&road(x+dx-u,z-dz-v)&&road(x+dx+u,z-dz+v)&&
      road(x-dx-u,z+dz-v)&&road(x-dx+u,z+dz+v);
  }
  // Three overlapping discs for the shell; shores on several maps only
  // check a point. Verify the four tyre contacts independently of the body.
  function clear(x,z,yaw,pad=0,unrestricted=false){
    const s=sin(yaw),c=cos(yaw);
    return (unrestricted||onRoad(x,z,s,c,pad))&&free(x,z,s,c,pad);
  }
  function free(x,z,s,c,pad=0){
    const halfTrack=track+pad;
    if(!World.clear(x,z,.91+pad))return false;
    const y=World.footing(x,z);
    for(const k of sides){
      const u=x+s*k*axle,v=z-c*k*axle;
      if(!World.clear(u,v,.923+pad))return false;
      const left=World.footing(u-c*halfTrack,v-s*halfTrack);
      const right=World.footing(u+c*halfTrack,v+s*halfTrack);
      if(abs(left-right)>1.19||abs((left+right)*.5-y)>1.07||
        !Trail.walkable(u-c*halfTrack,v-s*halfTrack,cam.place,.08)||
        !Trail.walkable(u+c*halfTrack,v+s*halfTrack,cam.place,.08))return false;
    }
    return true;
  }
  // Only used on a door/garage interaction. A nearby road may be across a
  // wall, up on a viaduct or on the other side of a narrow strip of water.
  function reachable(x,z){
    const dx=x-cam.x,dz=z-cam.z,n=Math.ceil(hypot(dx,dz)/.24);
    const below=World.belowBridge(cam.x,cam.z);
    let u=cam.x,v=cam.z,y=World.footing(u,v);
    for(let i=1;i<=n;i++){
      const a=cam.x+dx*i/n,b=cam.z+dz*i/n;
      if(!World.clear(a,b)||ParkRoute.passage(u,v,a,b,cam.place,false,below)===ParkRoute.BLOCKED)return false;
      const h=World.footing(a,b);
      if(abs(h-y)>.42)return false;
      u=a;v=b;y=h;
    }
    return true;
  }
  function exitPoint(){
    const s=sin(cam.yaw),c=cos(cam.yaw);
    // Look back at the car from the driver's side. At a barrier, try the
    // passenger door, then the two ends, without moving the parked car.
    for(const [side,along] of [[-3.18,2.8],[3.18,2.8],[-2.65,2.28],[2.65,2.28],[-1.8,0],[1.8,0],[0,-3.6],[0,3.6],
      [-1.28,0],[1.28,0],[0,-2.42],[0,2.42],[-1.3,1.45],[1.3,1.45],[-1.3,-1.45],[1.3,-1.45]]){
      const x=cam.x+c*side+s*along,z=cam.z+s*side-c*along;
      if(reachable(x,z))return {x,z,yaw:Math.atan2(cam.x-x,z-cam.z),pitch:Math.atan2(
        World.footing(cam.x,cam.z)-World.footing(x,z)-.81,hypot(side,along))};
    }
  }
  function startPoint(beside=false,available=null,unrestricted=false){
    // Align with a clear exit. This is especially useful at a lakeside
    // lookout where the initial camera is pointing over the water.
    let best=null,score=-Infinity;
    const base=!unrestricted&&cam.place===8&&hypot(cam.x+306,cam.z-348)<3?Math.atan2(-13,-17):cam.yaw;
    function tryPoint(x,z,loss){
      if(!unrestricted&&!road(x,z))return;
      for(const angle of [0,.21,-.21,.42,-.42,.82,-.82,1.24,-1.24,1.57,-1.57,2.1,-2.1,2.62,-2.62,Math.PI]){
        const yaw=base+angle;
        const s=sin(yaw),c=cos(yaw);
        if(beside){
          const dx=cam.x-x,dz=cam.z-z;
          if(abs(dx*c+dz*s)<1.34&&abs(dx*s-dz*c)<2.52)continue;
        }
        if(!clear(x,z,yaw,0,unrestricted)||available&&!available(x,z,s,c))continue;
        let room=0;
        for(const d of [1.2,2.7,5,8,12]){
          if(!clear(x+d*s,z-d*c,yaw,0,unrestricted))break;
          room=d;
        }
        const merit=min(room,8)-abs(angle)*1.33-loss;
        if(merit>score){best={x,z,yaw};score=merit}
        if(room>=8&&score>=7)return;
      }
    }
    if(!beside)tryPoint(cam.x,cam.z,0);
    if(best)return best;
    // In a doorway shorten the walk to the nearest open spot. Do not cross
    // a bank, fence or building to spawn a vehicle on the other side.
    const order=beside?[1.5,-1.5,1,-1,0,2,-2,3,-3,4,-4,5,-5,6]:[0,1,-1,2,-2,3,-3,4,-4,5,-5,6];
    for(const d of beside?[4.2,3.25,2.12]:[1.25,2.5,4.5]){
      for(const i of order){
        const a=(beside?cam.yaw:base)+i*Math.PI/6;
        const x=cam.x+sin(a)*d,z=cam.z-cos(a)*d;
        if((unrestricted||road(x,z))&&reachable(x,z))tryPoint(x,z,d);
        if(best)return best;
      }
    }
  }
  function setTerrain(r,unrestricted){
    r.unrestricted=unrestricted;
    r.dirt=unrestricted&&!onRoad(cam.x,cam.z,sin(cam.yaw),cos(cam.yaw));
    r.edge=0;r.hudAt=-1;
  }
  function create(unrestricted=false){
    const r=RallyDrive.create();
    r.viewYaw=cam.yaw;r.lift=0;r.elevation=0;r.hudAt=-1;r.reverseView=0;r.slope=r.bank=0;
    r.lastX=cam.x;r.lastZ=cam.z;
    setTerrain(r,unrestricted);
    return r;
  }
  // Substep both the translation and the sweep of the corners. In particular,
  // a 30 Hz frame at rally speeds must not skip a thin tree or a bridge lip.
  function drive(r,side,forward,dt,scale){
    const gas=pedals.gas!=null,brake=pedals.brake!=null;
    const pedal=brake?-1:gas?1:forward;
    const turn=clamp(side,-1,1);
    const hand=keys.has(' ');
    // Hold the stop while the same pedal is down. Repeated acceleration
    // against the boundary would flicker the HUD and chatter the engine.
    if(r.edge&&pedal*r.edge>.055&&abs(turn-r.edgeTurn)<.1){
      RallyDrive.tick(r,turn,0,hand,false,dt);
      r.braking=1;cam.blocked=true;return;
    }
    const steps=Math.max(1,Math.ceil(dt*max(72,(abs(r.speed)+3)*scale/.225)));
    const h=dt/steps;
    r.edge=0;
    let x=cam.x,z=cam.z,yaw=cam.yaw;
    for(let i=0;i<steps;i++){
      RallyDrive.tick(r,turn,pedal,hand,r.dirt,h);
      const yaw0=yaw;
      yaw+=r.delta;
      const travel=yaw-r.slip,run=r.speed*scale*h;
      x+=sin(travel)*run;z-=cos(travel)*run;
      if(!run&&yaw===yaw0)continue;
      if(i+1<steps&&abs(x-cam.x)+abs(z-cam.z)+2*abs(yaw-cam.yaw)<.11)continue;
      const s=sin(yaw),c=cos(yaw);
      const outside=!onRoad(x,z,s,c);
      if(outside&&!r.unrestricted){r.edge=run<0?-1:1;r.edgeTurn=turn}
      const grade=abs(World.footing(x,z)-World.footing(cam.x,cam.z));
      if(r.edge||grade>.255||ParkRoute.passage(cam.x,cam.z,x,z,cam.place,false,World.belowBridge(cam.x,cam.z))===ParkRoute.BLOCKED||
        !free(x,z,s,c)){
        cam.steep=grade>.255;cam.blocked=true;
        const impact=min(1,abs(r.speed)/13),reverse=r.gear===0;
        RallyDrive.stop(r);
        r.braking=1;r.gear=reverse?0:1;r.pitch=-.041*impact;
        break;
      }
      r.dirt=outside;
      cam.x=x;cam.z=z;cam.yaw=yaw;
    }
  }
  function ground(r,{x,z,yaw},y){
    const s=sin(yaw),c=cos(yaw);
    const front=World.footing(x+s*axle,z-c*axle);
    const rear=World.footing(x-s*axle,z+c*axle);
    r.lift=clamp((front+rear)*.5-y,-.06,.19);
    r.slope=Math.atan((front-rear)/(2*axle));
    r.bank=clamp(Math.atan((World.footing(x+c*track,z+s*track)-
      World.footing(x-c*track,z-s*track))/(2*track)),-.58,.58);
  }
  function update(r,dt){
    ground(r,cam,cam.y-1.62);
    const k=-Math.expm1(-dt*10);
    r.elevation+=(r.slope-r.elevation)*k;
    r.reverseView+=((r.gear===0?1:0)-r.reverseView)*k*.55;
    // The camera follows the path more than the nose in a slide.
    const target=cam.yaw-.76*r.slip;
    r.viewYaw=World.angle(r.viewYaw+World.angle(target-r.viewYaw)*k);
    BirdSound.motorTick(r);
  }
  function chase(view,r,orbit,tilt){
    const yaw=r.viewYaw+orbit,power=min(1,abs(r.speed)/42);
    const d=(cam.w<cam.h?7.5:6.32)+.36*power+r.reverseView*.83;
    const x=cam.x-sin(yaw)*d,z=cam.z+cos(yaw)*d;
    const rise=clamp(Math.sin(r.elevation)*cos(orbit)*d,-2.8,2.8);
    const y=cam.y-1.62;
    const ground=World.footing(x,z);
    // Do not pull the view up to a footbridge while driving beneath it.
    const supported=abs(ground-y+rise)<3.6?ground: y-rise;
    const h=max(supported+1.18,y+2.68+.21*power-rise-d*tilt+r.reverseView*.91);
    view.position.set(x,h,z);
    view.fov=(cam.w<cam.h?69:53)+r.reverseView*3+(reduced.matches?0:6.5*power);
    view.zoom=1;
    view.lookAt(cam.x,y+1.02+.04*power,cam.z);
  }
  const pedals={gas:null,brake:null};
  function release(){
    for(const id of ['gas','brake']){
      pedals[id]=null;by('rally'+id)?.classList.remove('held');
    }
  }
  function controls(get,shift){
    for(const id of ['gas','brake']){
      const button=by('rally'+id);
      button.onpointerdown=e=>{
        if(e.button!==0||!get()||pedals[id]!=null)return;
        e.stopPropagation();e.preventDefault();
        button.setPointerCapture(e.pointerId);
        button.classList.add('held');pedals[id]=e.pointerId;
      };
      button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
        if(pedals[id]===e.pointerId){pedals[id]=null;button.classList.remove('held')}
      };
      button.oncontextmenu=e=>e.preventDefault();
    }
    by('rallyShiftDown').onclick=()=>shift(-1);
    by('rallyShiftUp').onclick=()=>shift(1);
    by('rallyGear').onclick=()=>shift(0);
  }
  function shift(r,dir){
    if(!r)return;
    if(!dir){
      r.auto=!r.auto;
      toast(r.auto?'自动换挡':'手动换挡 · 用 − / + 或 Q / E 换挡',1500);
    }else{
      r.auto=false;
      if(!RallyDrive.shift(r,dir)&&!r.cool&&r.gear>1&&dir<0)toast('转速过高，减速后再降挡',1200);
    }
    r.hudAt=-1;hud(r);
  }
  function hud(r){
    if(r.elapsed<r.hudAt)return;
    r.hudAt=r.elapsed+.049;
    const gear=by('rallyGear'),meter=by('rallyMeter');
    const num=r.gear?''+r.gear:'R',mode=r.auto?'AUTO':'MAN';
    if(gear.firstChild.textContent!==num)gear.firstChild.textContent=num;
    if(gear.lastChild.textContent!==mode){
      gear.lastChild.textContent=mode;
      gear.setAttribute('aria-pressed',String(!r.auto));
      by('rallyShift').hidden=r.auto;
    }
    const rpm=Math.round(r.rpm/50)*50;
    if(rpm!==r.lastRPM){
      r.lastRPM=rpm;
      by('rallyRPM').textContent=rpm+' RPM';
      by('rallyBar').style.transform='scaleX('+min(1,r.rpm/RallyDrive.limiter).toFixed(3)+')';
    }
    meter.classList.toggle('redline',r.rpm>=7200);
    const note=cam.blocked?(r.edge?'路沿':'倒车绕行'):r.slide>.42?'漂移':r.unrestricted?r.dirt?'越野':'邪恶':'WRC';
    if(by('rallyNote').textContent!==note)by('rallyNote').textContent=note;
  }
  return {create,setTerrain,clear,startPoint,reachable,exitPoint,ground,drive,update,chase,shift,hud,controls,release,road,
    get engaged(){return pedals.gas!=null||pedals.brake!=null||keys.has(' ')}};
})();
