// Local photographers. Read bird positions but never touch the flock, game RNG or shutter.
const AiFlock=(()=>{
  // Offsets from the player in metres (right, forward). Leave a clear central sight line.
  const slots=[[-2.1,4.1],[2.15,4.8],[-1.6,7.4],[4.05,5.6],[-4.5,6.1],[1.6,8.35],[-3.6,10.4]];
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  // Allow room for a whole person even in a narrow, unrotated browser window.
  const spread=cam=>Math.min(.78,.75*cam.w/(2*World.scale())*cam.mm/World.wide);
  function slot(id,cam,angle){
    const [offset,forward]=slots[id],s=Math.sin(angle),c=Math.cos(angle);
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
      if(q.x>13&&q.z>-5&&q.z<13)continue;
      if(World.clear(q.x,q.z)&&others.every(p=>distance(p,q)>.92)){
        if(spot===cam)spot=q;
        if(!preferred||preferred(q)){spot=q;break}
      }
    }
    return {id,team,name,x:spot.x,z:spot.z,yaw:cam.yaw,pitch:0,lift:0,step:0,gait:0,
      white:id%3!==1,long:id%3!==2,focus:null,activity:'找鸟',
      anchorX:cam.x,anchorZ:cam.z,heading:cam.yaw,homeX:spot.x,homeZ:spot.z,dx:0,dz:0,
      lastX:cam.x,lastZ:cam.z,watch:null,cycle:0,since:null,turnedFor:0};
  }
  // In a race one ally watches our selected bird until it is recorded.
  // The others look for species missing from their own team's list.
  function follow(p,target){
    return !p.team&&(!window.BirdRace?.running||(p.id===0&&!BirdRace.seen(0,target)));
  }
  function choose(p,group,target,t,cam){
    p.watch=target;p.since=t;p.cycle++;
    // Teammates prioritise the player's subject; rivals prefer nearby birds
    // and look for a fresh subject at the end of each observation.
    const previous=p.focus;
    p.focus=null;
    let best=Infinity;
    for(const bird of group){
      const d=distance(p,bird);
      const score=d+(window.BirdRace?.seen(p.team,bird.id)?22:0)+(d<2?6:0)+(bird.id===previous?4:0)+
        3*Math.sin(bird.id*1.1+p.id*4+p.cycle)-(bird.flight?2:0);
      if(follow(p,target)&&bird.id===target){p.focus=target;break}
      if(score<best){p.focus=bird.id;best=score}
    }
    const bird=group.find(b=>b.id===p.focus);
    p.dx=p.dz=0;
    if(!bird)return;
    const x=bird.x-p.homeX,z=bird.z-p.homeZ,d=Math.hypot(x,z)||1;
    const advance=p.team?clamp(d-6,-1,1.9):0;
    const side=Math.sin(p.cycle*2.1+p.id*1.7)*(p.team?1.1:.74);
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
  function move(p,cam,people,dx,dz,dt){
    const d=Math.hypot(dx,dz);
    if(d<.18||!dt)return 0;
    const speed=clamp(d*1.3,.48,d>3?3.35:1.23);
    const stride=Math.min(d,speed*dt),yaw=Math.atan2(dx,-dz);
    const sign=p.id%2?1:-1;
    // Slide around obstacles. Short probes also keep neighbours separated.
    for(const turn of [0,.62,-.62,1.21,-1.21]){
      const a=yaw+turn*sign,x=p.x+Math.sin(a)*stride,z=p.z-Math.cos(a)*stride;
      const next={x,z};
      if(distance(next,cam)<1.2&&distance(next,cam)<distance(p,cam))continue;
      if(people.some(q=>q!==p&&distance(next,q)<.82&&distance(next,q)<distance(p,q)))continue;
      if(!World.clear(x,z))continue;
      p.x=x;p.z=z;p.step+=stride*4.6;
      p.yaw+=World.angle(a-p.yaw)*Math.min(1,dt*6);
      return speed;
    }
    return 0;
  }
  function step(people,cam,group,target,t,dt){
    dt=clamp(dt||0,0,.1);
    for(const p of people){
      const jump=Math.hypot(cam.x-p.lastX,cam.z-p.lastZ);
      if(jump>6||distance(p,cam)>20)
        Object.assign(p,spawn(p.id,p.team,p.name,cam,people.filter(q=>q!==p)));
      p.lastX=cam.x;p.lastZ=cam.z;
      const walking=Math.hypot(cam.x-p.anchorX,cam.z-p.anchorZ);
      // Follow a sustained turn on foot. Short camera sweeps should not pull
      // everyone away from the bird, and rivals keep their own vantage points.
      p.turnedFor=!p.team&&Math.abs(World.angle(cam.yaw-p.heading))>1.05&&cam.mm<=World.wide+2?p.turnedFor+dt:0;
      if(walking>(p.team?6:1.25)||p.turnedFor>1){
        const q=slot(p.id,cam,cam.yaw);
        p.turnedFor=0;
        p.homeX=q.x;p.homeZ=q.z;p.anchorX=cam.x;p.anchorZ=cam.z;p.heading=cam.yaw;
      }
      const period=5.8+(p.id*1.3)%2.7;
      const newTarget=follow(p,target)&&(target!==p.watch||p.focus!==target&&group.some(b=>b.id===target));
      if(p.since===null||t<p.since||t-p.since>period||newTarget||
        (p.focus===null?group.length:!group.some(b=>b.id===p.focus)))choose(p,group,target,t,cam);
      const bird=group.find(b=>b.id===p.focus),elapsed=t-p.since;
      const speed=move(p,cam,people,p.homeX+p.dx-p.x,p.homeZ+p.dz-p.z,dt);
      const k=Math.min(1,dt*7);
      p.gait+=(Math.min(1,speed)-p.gait)*k;
      const tracking=bird&&!speed&&elapsed>.4+.17*(p.id%4)&&elapsed<period-.75;
      p.lift=clamp(p.lift+(tracking?1:-1)*dt*2.6,0,1);
      if(!speed){
        const yaw=bird?Math.atan2(bird.x-p.x,p.z-bird.z):cam.yaw+Math.sin(t+p.id)*.4;
        const pitch=bird?Math.atan2(bird.y-Shushan.floor(p.x,p.z)-1.6,distance(p,bird)):0;
        p.yaw+=World.angle(yaw-p.yaw)*k;
        p.pitch+=(clamp(pitch,-.78,.78)-p.pitch)*k;
      }
      p.activity=speed?(p.team?'换位':'跟队'):!bird?'找鸟':p.lift>.8?'跟拍':'观察';
    }
  }
  return {spawn,step};
})();
