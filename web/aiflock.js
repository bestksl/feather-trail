// Local photographers. Read bird positions but never touch the flock, game RNG or shutter.
const AiFlock=(()=>{
  // Offsets from the player in metres (right, forward). Leave a clear central sight line.
  const slots=[[-2.1,4.1],[2.15,4.8],[-1.6,7.4],[4.05,5.6],[-4.5,6.1],[1.6,8.35],[-3.6,10.4]];
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const parkedCar=(x,z)=>typeof FieldDrive!=='undefined'&&FieldDrive.atCar?.(x,z,.24);
  // Allow room for a whole person even in a narrow, unrotated browser window.
  const spread=cam=>Math.min(.78,.75*cam.w/(2*World.scale())*cam.mm/World.wide);
  function slot(id,cam,angle){
    // Shorten the formation on the observation decks, keeping the
    // central sightline to the kingfisher posts clear of photographers.
    const [offset,depth]=slots[id],s=Math.sin(angle),c=Math.cos(angle);
    const forward=cam.place===8&&Beiyan.board(cam.x,cam.z)?depth*.52:depth;
    const side=Math.sign(offset)*Math.min(Math.abs(offset),spread(cam)*forward);
    return {x:cam.x+c*side+s*forward,z:cam.z+s*side-c*forward};
  }
  function spawn(id,team,name,cam,others,preferred){
    let spot=cam;
    // Fan out around trees and fences; stay on the inner side of the boardwalk rail.
    for(let k=0;k<32;k++){
      const a=cam.yaw+(k%2?1:-1)*Math.ceil(k/2)*.2;
      const q=slot(id,cam,a);
      if(k>15){q.x=(q.x+cam.x)/2;q.z=(q.z+cam.z)/2}
      if((cam.place===4||cam.place===5)&&q.x>13&&q.z>-5&&q.z<13)continue;
      if(!parkedCar(q.x,q.z)&&World.clear(q.x,q.z)&&others.every(p=>distance(p,q)>.92)){
        if(spot===cam)spot=q;
        if(!preferred||preferred(q)){spot=q;break}
      }
    }
    return {id,team,name,x:spot.x,z:spot.z,yaw:cam.yaw,pitch:0,lift:0,step:0,gait:0,
      signalAt:undefined,signal:0,lastStride:0,strideOffset:0,sprint:0,
      speed:0,course:cam.yaw,forward:1,strafe:0,detour:0,parked:null,
      white:id%3!==1,long:id%3!==2,focus:null,focusKey:null,activity:'找鸟',
      anchorX:cam.x,anchorZ:cam.z,heading:cam.yaw,homeX:spot.x,homeZ:spot.z,dx:0,dz:0,
      lastX:cam.x,lastZ:cam.z,watch:null,cycle:0,since:null,turnedFor:0,stance:0,hop:0,cheer:null,
      look:0,review:0,low:false,steady:0,exposed:false,discovery:null,scout:false};
  }
  // In a race one ally watches our selected bird until it is recorded.
  // The others look for species missing from their own team's list.
  function follow(p,target){
    return !p.team&&(!window.BirdRace?.running||(p.id===0&&!BirdRace.seen(0,target)));
  }
  function choose(p,group,target,t,cam){
    p.watch=target;p.since=t;p.cycle++;
    // Meet the player at the first subject, then split up to scout.
    p.scout=!window.BirdRace?.running&&(p.cycle+p.id)%3!==1;
    p.exposed=false;p.steady=0;
    const previous=p.focus;
    p.focus=p.focusKey=null;
    let best=Infinity;
    const mirror=!p.scout&&follow(p,target);
    for(const bird of group){
      if(bird.caseBird)continue;
      const d=distance(p,bird);
      // Multiple individuals of the same species can be hundreds of
      // metres apart. Keep the selected individual through exposure.
      const score=mirror&&bird.id===target&&d<=24?d-100:d+(window.BirdRace?.seen(p.team,bird.id)?22:0)+(d<2?6:0)+(bird.id===previous?(p.scout?12:4):0)+
        3*Math.sin(bird.id*1.1+p.id*4+p.cycle)-(bird.flight?2:0);
      if(score<best){p.focus=bird.id;p.focusKey=bird.key;best=score}
    }
    const bird=group.find(b=>b.id===p.focus&&b.key===p.focusKey);
    p.dx=p.dz=0;
    if(!bird)return;
    const x=bird.x-p.homeX,z=bird.z-p.homeZ,d=Math.hypot(x,z)||1;
    const advance=p.scout?clamp(d-5,-1,2.7):p.team?clamp(d-6,-1,1.9):0;
    p.low=!bird.flight&&bird.y-Trail.floor(p.x,p.z,cam.place)<2.8&&Math.random()<.54;
    const side=Math.sin(p.cycle*2.1+p.id*1.7)*(p.scout?1.85:p.team?1.1:.74);
    p.dx=(advance*x-side*z)/d;p.dz=(advance*z+side*x)/d;
    // Keep the shooting lane clear when choosing a new viewpoint.
    const c=Math.cos(p.heading),s=Math.sin(p.heading);
    const u=p.homeX-p.anchorX,v=p.homeZ-p.anchorZ;
    const ahead=(u+p.dx)*s-(v+p.dz)*c;
    if(ahead>1){
      const sign=u*c+v*s<0?-1:1;
      const offset=((u+p.dx)*c+(v+p.dz)*s)*sign;
      const limit=spread(cam);
      const push=(clamp(offset,Math.min(.17,limit*.6)*ahead,limit*ahead)-offset)*sign;
      p.dx+=push*c;p.dz+=push*s;
    }
  }
  // Probe beyond the next footfall. Keep a chosen side around a trunk instead
  // of alternating between the left and right of it at each collision.
  const turns=[.42,-.42,.85,-.85,1.27,-1.27,1.68,-1.68];
  function closer(p,x,z,q,r){
    const d=(x-q.x)**2+(z-q.z)**2;
    return d<r*r&&d<(p.x-q.x)**2+(p.z-q.z)**2;
  }
  function clear(p,cam,people,x,z){
    if(closer(p,x,z,cam,1.2))return false;
    for(const q of people)if(q!==p&&closer(p,x,z,q,.82))return false;
    return !parkedCar(x,z)&&World.clear(x,z);
  }
  function move(p,cam,people,dx,dz,dt,following){
    const d=Math.hypot(dx,dz);
    if(!dt)return p.speed;
    if(p.parked){
      p.parked.wait-=dt;
      if(Math.hypot(p.x+dx-p.parked.x,p.z+dz-p.parked.z)>.5)p.parked=null;
      else if(p.parked.wait<=0){
        p.parked.wait=.7;
        if(clear(p,cam,people,p.x+dx,p.z+dz))p.parked=null;
      }
    }
    if(!p.speed&&(p.parked||d<.28))return 0;
    const direct=Math.atan2(dx,-dz),probe=Math.min(d,.48+p.speed*.11);
    const desired=p.parked||d<.1?0:Math.min(3.55,1.85*d);
    p.speed+=clamp(desired-p.speed,-6*dt,4.2*dt);
    const stride=Math.min(d,p.speed*dt);
    if(!stride){p.speed=0;return 0}
    function open(angle){
      const x=Math.sin(angle),z=-Math.cos(angle);
      return clear(p,cam,people,p.x+x*probe,p.z+z*probe)&&clear(p,cam,people,p.x+x*stride,p.z+z*stride);
    }
    let course=direct;
    if(!p.parked&&!open(direct)){
      const side=p.detour||(p.id%2?1:-1);
      // The destination itself can be inside a tree or another photographer.
      // Settle nearby and wait for a different vantage rather than orbiting it.
      const blocked=!following&&d<3&&!clear(p,cam,people,p.x+dx,p.z+dz);
      const turn=!blocked&&d>.82&&turns.find(a=>(!p.detour||a>0)&&open(direct+a*side));
      if(!turn)p.parked={x:p.x+dx,z:p.z+dz,wait:.7};
      else{p.detour=Math.sign(turn)*side;course+=turn*side}
    }else p.detour=0;
    const delta=World.angle(course-p.course);
    let angle=course;
    if(p.speed>.35&&Math.abs(delta)>8*dt){
      const candidate=p.course+Math.sign(delta)*8*dt;
      if(clear(p,cam,people,p.x+Math.sin(candidate)*stride,p.z-Math.cos(candidate)*stride))angle=candidate;
    }
    if(p.parked&&!clear(p,cam,people,p.x+Math.sin(angle)*stride,p.z-Math.cos(angle)*stride)){
      p.speed=0;
      return 0;
    }
    p.course=angle;
    p.x+=Math.sin(angle)*stride;p.z-=Math.cos(angle)*stride;
    p.step+=stride*4.6;
    return stride/dt;
  }
  // A successful exposure can trigger a small celebration. Only some
  // discoveries are shared, and an ally never writes to the player's album.
  function celebrate(p,bird,t){
    const roll=Math.random();
    const special=bird.guest||bird.flight||p.stance>.75||window.BirdRace?.running;
    if(roll<(special?.42:.24))p.cheer=t;
    if(!p.team&&roll<(special?.16:.08))p.discovery={id:bird.id,key:bird.key,t};
  }
  // Visual attention is local. Keep the optical bearing used by the race
  // separate from the head's lead and the occasional glance at the LCD.
  const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
  function attend(p,bearing,elapsed,period,dt){
    if(!dt)return;
    let lead=0;
    if(bearing!=null){
      const turn=World.angle(bearing-p.yaw);
      // Look ahead into a turn, but avoid snapping between the two sides
      // when a moving subject is directly behind a walking photographer.
      lead=clamp(turn,-.67,.67)*ease((Math.PI-Math.abs(turn))/.65);
    }else{
      const slot=p.id*1.63+p.cycle*2.4;
      const u=elapsed-.34-.2*(p.id%3);
      const glance=ease(u/.48)-ease((u-1.44)/.67);
      lead=Math.sin(slot)*.78*glance;
    }
    const review=p.exposed&&p.cheer==null&&!p.speed&&(p.id+p.cycle)%3===1&&elapsed>period-.73;
    p.look+=(lead*(1-p.lift)-p.look)*(-Math.expm1(-dt*12));
    p.review+=clamp((review?1:0)-p.review,-dt*3.6,dt*3);
  }
  // Keep solo companions off the rescue sightline. Only the intended
  // waypoint moves sideways. Existing obstacle, stride and turn checks
  // still decide where the photographer can put their feet.
  const lane={
    side(x,z){
      const d=(x-this.x)*this.dx+(z-this.z)*this.dz;
      if(d<-.2||d>this.range+.6)return Infinity;
      return (z-this.z)*this.dx-(x-this.x)*this.dz;
    }
  };
  function watchLane(cam,b){
    const range=distance(cam,b);
    if(range<1.25||range>29)return null;
    lane.x=cam.x;lane.z=cam.z;lane.range=range;
    lane.dx=(b.x-cam.x)/range;lane.dz=(b.z-cam.z)/range;
    return lane;
  }
  function step(people,cam,group,target,t,dt,view){
    dt=clamp(dt||0,0,.1);
    for(const p of people){
      const jump=Math.hypot(cam.x-p.lastX,cam.z-p.lastZ);
      // Only a station change or dismount resets formation. A lagging walker
      // must catch up on foot, even when off screen.
      if(jump>6||!p.kind&&parkedCar(p.x,p.z))
        Object.assign(p,spawn(p.id,p.team,p.name,cam,people.filter(q=>q!==p)));
      p.lastX=cam.x;p.lastZ=cam.z;
      const walking=Math.hypot(cam.x-p.anchorX,cam.z-p.anchorZ);
      // Follow a sustained turn on foot. Short camera sweeps should not pull
      // everyone away from the bird, and rivals keep their own vantage points.
      p.turnedFor=!p.team&&Math.abs(World.angle(cam.yaw-p.heading))>1.05&&cam.mm<=World.wide+2?p.turnedFor+dt:0;
      const linger=p.scout&&p.focus!=null&&!window.BirdRace?.running;
      if(walking>(p.team?6:linger?2.6:.001)||p.turnedFor>1){
        // Slide the goal along with the player. Avoid swinging the entire
        // formation through a long arc on a quick pan or while using the EVF.
        if(p.team||p.turnedFor>1)p.heading=cam.yaw;
        else if(cam.mm<=World.wide+2)p.heading+=clamp(World.angle(cam.yaw-p.heading),-dt,dt);
        const q=slot(p.id,cam,p.heading);
        p.turnedFor=0;
        p.homeX=q.x;p.homeZ=q.z;p.anchorX=cam.x;p.anchorZ=cam.z;
      }
      const period=5.8+(p.id*1.3)%2.7;
      const newTarget=follow(p,target)&&(target!==p.watch||!p.scout&&p.focus!==target&&group.some(b=>!b.caseBird&&b.id===target&&distance(p,b)<=24));
      const focused=b=>b.id===p.focus&&b.key===p.focusKey;
      if(p.since===null||t<p.since||t-p.since>period||newTarget||
        (p.focus===null?group.length:!group.some(focused)))choose(p,group,target,t,cam);
      const bird=group.find(focused),elapsed=t-p.since;
      let gx=p.homeX+p.dx,gz=p.homeZ+p.dz;
      if(view){
        const side=view.side(gx,gz);
        if(Math.abs(side)<1.65){
          const current=view.side(p.x,p.z);
          const sign=Number.isFinite(current)&&Math.abs(current)>.14?Math.sign(current):Math.sign(side)||((p.id%2)*2-1);
          const push=sign*1.65-side;
          gx-=view.dz*push;gz+=view.dx*push;
        }
      }
      const speed=move(p,cam,people,gx-p.x,gz-p.z,dt,!p.team&&walking>.001);
      const k=-Math.expm1(-dt*7);
      const age=p.cheer==null?-1:t-p.cheer;
      if(speed||age>=1.1||age<0)p.cheer=null;
      const excited=p.cheer!=null;
      const air=excited?clamp((age-.4)/.46,0,1):0;
      p.hop=4*.26*air*(1-air);
      const tracking=!excited&&bird&&!speed&&elapsed>.4+.17*(p.id%4)&&elapsed<period-.75;
      p.lift=clamp(p.lift+(tracking?1:-1)*dt*2.6,0,1);
      const bend=excited?(age<.4?.34*Math.sin(Math.PI*age/.4):age>.86?.25*Math.sin(Math.PI*(age-.86)/.24):0)
        :tracking&&p.low&&!bird.flight?1:0;
      p.stance+=clamp(bend-p.stance,-dt*4,dt*3);
      const bearing=bird?Math.atan2(bird.x-p.x,p.z-bird.z):null;
      const yaw=speed?p.course:bearing??(p.heading+.23*Math.sin(p.id*2.51+p.cycle));
      const pitch=!speed&&bird?Math.atan2(bird.y-Trail.floor(p.x,p.z,cam.place)-1.6+.56*p.stance,distance(p,bird)):0;
      p.yaw+=clamp(World.angle(yaw-p.yaw)*k,-4.6*dt,4.6*dt);
      p.pitch+=(clamp(pitch,-.78,.78)-p.pitch)*k;
      attend(p,bearing,elapsed,period,dt);
      if(speed){
        const last=Math.atan2(p.strafe,p.forward);
        const dir=p.course-p.yaw;
        const local=p.gait<.025?dir:last+World.angle(dir-last)*(-Math.expm1(-dt*16));
        p.forward=Math.cos(local);p.strafe=Math.sin(local);
      }
      p.gait+=(Math.min(1,speed)-p.gait)*(-Math.expm1(-dt*14));
      p.activity=speed?(p.team||p.scout?'换位':'跟队'):excited?'欢呼':!bird?'找鸟':p.lift>.8?'跟拍':'观察';
      if(!dt||p.exposed||window.BirdRace?.running)continue;
      const stable=tracking&&p.lift>.95&&Math.abs(World.angle(yaw-p.yaw))<.065&&Math.abs(pitch-p.pitch)<.09;
      p.steady=stable?p.steady+dt:0;
      if(p.steady>=.95){
        p.exposed=true;
        const d=distance(p,bird);
        if(d>1.45&&d<22&&World.peerSight(p,bird))celebrate(p,bird,t);
      }
    }
  }
  return {spawn,step,celebrate,watchLane};
})();
