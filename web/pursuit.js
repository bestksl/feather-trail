// Manual panning. The camera focuses within the field chosen by the player.
const Pursuit=(()=>{
  let flying=false,previous=null,slip=0,burst=null;
  let vx=0,vy=0,lostUntil=0;
  const eye=b=>[b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh];
  function clearMotion(){
    previous=null;cam.streak=null;slip=vx=vy=0;
  }
  // The HUD reflects the subject in the player's focus area. Observation
  // never schedules a departure or turns the lens toward a moving bird.
  function observe(active){
    if(flying===active)return;
    flying=active;
    camera.classList.toggle('pursuit',active);
    $('driveMode').textContent=active?'飞行 · 连拍':'JPEG';
    if(!active)clearMotion();
    lens();
  }
  function reset(){
    observe(false);
    clearMotion();burst=null;lostUntil=0;
  }
  const size=()=>Math.max(16,Math.min(cam.w,cam.h)*.42*Math.min(1,cam.mm/tele));
  function inFrame(b){
    if(!b?.visible)return false;
    const [x,y]=eye(b);
    const [cx,cy]=World.sight();
    return Math.max(Math.abs(x-cx),Math.abs(y-cy)/.78)<=size()*.5&&World.eyeVisible(b,group);
  }
  function choose(center){
    const keep=group.find(b=>b.key===acquire);
    if(keep?.flight&&inFrame(keep))return keep;
    if(center&&!center.flight)return center;
    const [cx,cy]=World.sight();
    let found,nearest=Infinity;
    for(const b of group){
      if(!b.flight||!inFrame(b))continue;
      const [x,y]=eye(b),d=Math.hypot(x-cx,y-cy);
      if(d<nearest){nearest=d;found=b}
    }
    return found;
  }
  function step(dt){
    if(!hold||travel||!dt)return;
    const b=group.find(b=>b.key===lock);
    if(previous&&previous.key!==lock)clearMotion();
    if(!b?.flight)return;
    if(!inFrame(b)){
      clearMotion();
      lostUntil=clock+1.7;
      return;
    }
    lostUntil=0;
    const [x,y]=eye(b),f=World.scale();
    // Only measure the player's actual pan and residual eye motion.
    if(previous){
      const gain=1-Math.exp(-dt*10);
      const drift=Math.hypot(x-previous.x,y-previous.y)/(dt*cam.h);
      slip+=(Math.min(drift,4)-slip)*gain;
      vx+=(World.angle(cam.yaw-previous.yaw)*Math.cos(cam.pitch)/dt-vx)*gain;
      vy+=((cam.pitch-previous.pitch)/dt-vy)*gain;
      cam.streak=[vx*f/80,vy*f/80];
    }
    previous={key:b.key,yaw:cam.yaw,pitch:cam.pitch,x,y};
  }
  function status(b){
    return burst?.n?'连拍 '+burst.n:slip>.54?'跟住鸟眼':b.stage||'飞行合焦';
  }
  function frame(){
    const [x,y]=World.sight();
    return {x,y,size:size()};
  }
  // A held shutter belongs to the input that fired the first exposure.
  function press(source){
    if(burst)return;
    const before=lastCapture;
    shoot();
    if(hold&&lastCapture!==before&&CameraPower.canShoot())
      burst={source,n:1,next:lastCapture+340};
  }
  function release(source){
    if(burst?.source===source)burst=null;
  }
  function repeat(){
    if(!burst)return;
    if(!hold||!ready||travel||dialog.open||!CameraPower.canShoot()){burst=null;return}
    if(shooting||performance.now()<burst.next)return;
    const before=lastCapture;
    shoot();
    if(!burst)return;
    if(before===lastCapture){burst=null;return}
    burst.n++;burst.next=lastCapture+275;
  }
  return {observe,reset,choose,step,frame,status,press,release,repeat,
    get bursting(){return !!burst},get lost(){return clock<lostUntil},get flying(){return flying},get slip(){return slip}};
})();
