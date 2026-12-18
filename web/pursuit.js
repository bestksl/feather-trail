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
    if(!active){clearMotion();burst=null}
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
    return burst?.n?'连拍 '+burst.n+' / 3':slip>.54?'跟住鸟眼':b.stage||'飞行合焦';
  }
  function frame(){
    const [x,y]=World.sight();
    return {x,y,size:size()};
  }
  // A held shutter is a short burst, not an unbounded album writer.
  function press(source){
    if(!flying||lock==null||!hold||!ready||dialog.open)return shoot();
    if(burst)return;
    const id=lock,b=group.find(o=>o.key===id);
    if(!b?.flight)return shoot();
    // Take the first exposure on contact. A blocked tap never queues a later
    // shot, even if the same bird subsequently returns to the focus area.
    const before=lastCapture;
    shoot();
    if(lastCapture!==before&&flying&&id===lock)
      burst={source,n:1,id,wing:b.wing};
  }
  function release(source){
    if(burst?.source===source)burst=null;
  }
  function repeat(){
    if(!burst)return;
    if(!hold||!ready||travel||dialog.open||lock!==burst.id){burst=null;return}
    if(shooting||burst.n>=3)return;
    const b=group.find(o=>o.key===lock);
    if(!b?.flight){burst=null;return}
    // Debounce a brief press. Wait a little longer for a fresh wing pose
    // without starving a bird that is gliding.
    if(performance.now()-lastCapture<(b.wing===burst.wing?275:220))return;
    const before=lastCapture;
    shoot();
    if(burst&&before!==lastCapture){burst.n++;burst.wing=b.wing}
  }
  return {observe,reset,choose,step,frame,status,press,release,repeat,
    get bursting(){return !!burst},get lost(){return clock<lostUntil},get flying(){return flying},get slip(){return slip}};
})();
