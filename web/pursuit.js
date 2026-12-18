// Manual panning. The camera focuses within the field chosen by the player.
const Pursuit=(()=>{
  let enabled=false,perch=null,due=0,previous=null,slip=0,burst=null;
  let vx=0,vy=0,lostUntil=0;
  const eye=b=>[b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh];
  const toggle=()=>{
    if(!ready||dialog.open)return;
    enabled=!enabled;
    reset();
    camera.classList.toggle('pursuit',enabled);
    $('flyMode').setAttribute('aria-pressed',String(enabled));
    $('driveMode').textContent=enabled?'手动摇拍 · 3连拍':'JPEG';
    $('shutter').setAttribute('aria-label',enabled?'按住连拍，最多三张':'拍摄');
    if(enabled)toast('对准停鸟，起飞后手动跟拍。让鸟眼留在中央框内，按住快门连拍。',3500);
    else toast('单张拍摄');
    lens();
  };
  function reset(){
    previous=perch=burst=null;
    slip=vx=vy=due=lostUntil=0;
    cam.streak=null;
  }
  // The fixed zone corresponds exactly to the viewfinder brackets. Focusing
  // can select a subject in that zone, but never changes the camera transform.
  const size=()=>Math.max(16,Math.min(cam.w,cam.h)*.42*Math.min(1,cam.mm/tele));
  function inFrame(b,span){
    if(!b?.visible)return false;
    const [x,y]=eye(b);
    const inside=enabled?
      Math.max(Math.abs(x-cam.w/2),Math.abs(y-cam.h/2)/.78)<=size()*.5:
      Math.hypot(x-cam.w/2,y-cam.h/2)<span*Math.min(cam.w,cam.h)*.5;
    return inside&&World.onBird(b,x,y);
  }
  function choose(center){
    if(!enabled){
      const last=group.find(b=>b.key===acquire);
      if(last?.flight&&inFrame(last,.48))return last;
      if(center)return center;
      return group.find(b=>b.flight&&inFrame(b,.22));
    }
    const keep=group.find(b=>b.key===acquire);
    if(keep?.flight&&inFrame(keep))return keep;
    if(center&&!center.flight)return center;
    let found,nearest=Infinity;
    for(const b of group){
      if(!b.flight||!inFrame(b))continue;
      const [x,y]=eye(b),d=Math.hypot(x-cam.w/2,y-cam.h/2);
      if(d<nearest){nearest=d;found=b}
    }
    return found;
  }
  function step(dt){
    if(!enabled||!hold||travel||!dt)return;
    const b=group.find(b=>b.key===lock);
    if(!b||!b.flight){
      previous=null;vx=vy=slip=0;cam.streak=null;
      if(!b||b.mode!=='rest'||b.wait>0){perch=null;return}
      if(perch!==b.key){perch=b.key;due=clock+1.25}
      if(clock>=due&&World.onBird(b,cam.w/2,cam.h/2)){
        const launched=World.launch(b,clock,environmentalSound);
        due=clock+4;
        if(launched){perch=null;group=World.flock(clock)}
        else toast('暂时没有空落点，可换一只鸟追拍',1900);
      }
      return;
    }
    perch=null;
    if(!inFrame(b)){
      previous=null;cam.streak=null;slip=vx=vy=0;
      lostUntil=clock+1.7;
      return;
    }
    lostUntil=0;
    const [x,y]=eye(b),f=World.scale();
    // Only measure the player's actual pan and residual eye motion.
    if(previous?.key===b.key){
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
    if(b.flight)return burst?.n?'连拍 '+burst.n+' / 3':slip>.54?'跟住鸟眼':b.stage||'飞版追焦';
    if(b.wait>0)return '稍歇 '+Math.ceil(b.wait)+' s';
    if(b.mode!=='rest')return '已合焦';
    const left=perch===b.key?due-clock:1.25;
    return left>1.3?'已合焦':left>.05?'起飞 '+left.toFixed(1)+' s':'准备起飞';
  }
  function frame(b){
    if(enabled)return {x:cam.w/2,y:cam.h/2,size:size()};
    const [x,y]=eye(b);
    return {x,y,size:clamp(b.sw*.14,22,56)};
  }
  // A held shutter is a short burst, not an unbounded album writer.
  function press(source){
    if(!enabled||!hold||!ready||dialog.open)return shoot();
    if(burst)return;
    burst={source,n:0,id:lock,wing:-1};
    fire();
  }
  function fire(){
    if(!burst||!hold||!ready||dialog.open||shooting)return;
    if(burst.id!=null&&lock!==burst.id)return;
    const elapsed=performance.now()-lastCapture;
    if(elapsed<180||lock==null)return;
    const b=group.find(o=>o.key===lock);
    if(!b)return;
    burst.id=lock;
    // Hold during countdown to arm the shutter. Avoid aliasing the frame
    // rate with the wing beat; a glide must still allow continuous shooting.
    if(!b.flight||burst.n>=3)return;
    if(b.wing===burst.wing&&elapsed<275)return;
    burst.n++;burst.wing=b.wing;
    shoot();
  }
  function release(source,cancelled=false){
    if(burst?.source!==source)return;
    const tap=!cancelled&&!burst.n&&(burst.id==null||lock===burst.id);
    burst=null;
    if(tap)shoot();
  }
  function repeat(){
    if(burst?.n<3&&lock!=null)fire();
  }
  return {toggle,reset,choose,step,frame,status,press,release,repeat,
    get lost(){return enabled&&clock<lostUntil},get enabled(){return enabled},get slip(){return slip}};
})();
