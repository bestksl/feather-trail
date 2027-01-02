// Manual panning. The camera focuses within the field chosen by the player.
const Pursuit=(()=>{
  let flying=false,previous=null,slip=0,burst=null;
  let vx=0,vy=0,lostUntil=0,shutterRate=0;
  // Swallows and swifts cross a telephoto frame in a fraction of a
  // second. Meter for a frozen wingbeat. Other birds retain slow panning.
  function flightRate(id){
    const model=id==null?null:Wildlife.flightModel(id);
    return model===31||model===32?3200:80;
  }
  const eye=b=>[b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh];
  function clearMotion(){
    previous=null;cam.streak=null;slip=vx=vy=0;
  }
  // The HUD reflects the subject in the player's focus area. Observation
  // never schedules a departure or turns the lens toward a moving bird.
  function observe(active,id){
    const rate=active?flightRate(id):0;
    if(flying===active&&shutterRate===rate)return;
    if(flying&&shutterRate!==rate)clearMotion();
    flying=active;shutterRate=rate;
    camera.classList.toggle('pursuit',active);
    $('driveMode').textContent=active?'飞行 · 连拍':'JPEG';
    lens();
  }
  function reset(){
    observe(false);
    refine(null,0,0);clearMotion();burst=null;lostUntil=0;
  }
  // A single AF point, with a catchment around it for handheld framing.
  // The red dot shows scenery beyond the sensor, which cannot be focused.
  function candidate(b,cx,cy,limit=Infinity){
    if(!b?.visible)return Infinity;
    // A wide drone feed covers much more ground than a long lens. Don't
    // lock on an unresolved speck behind the bird the player can see.
    if(cam.bio&&Math.max(b.sw,b.sh)<Math.min(cam.w,cam.h)*.015)return Infinity;
    const crop=Math.min(1,cam.mm*cam.frame/tele);
    const reach=Math.max(12,Math.min(cam.w,cam.h)*.29*Math.min(1,cam.mm/tele));
    // Cheap screen-space bounds before any occlusion ray. Birds can still
    // be in the AF area with one wing or the head outside the sensor.
    const dx=Math.max(0,Math.abs(b.cx-cx)-b.sw*.5),dy=Math.max(0,Math.abs(b.cy-cy)-b.sh*.5);
    if(Math.hypot(dx,dy)>Math.min(limit,reach)||!World.focusPoint(b,group,crop))return Infinity;
    const p=b.focusAnchor,d=Math.hypot(b.left+p[0]*b.sw-cx,b.sy+p[1]*b.sh-cy);
    return d<=reach||World.onBird(b,cx,cy)?d:Infinity;
  }
  function choose(tracked){
    const [cx,cy]=World.sight();
    let nearest=Infinity,subject;
    for(const b of group){
      // The motion meter just evaluated the locked flyer in this projection.
      // Reuse that ray only for this selection. A shutter rechecks its own crop.
      const d=b===tracked?.bird?tracked.distance:candidate(b,cx,cy,nearest);
      if(d===Infinity||d>nearest||d===nearest&&b.key!==acquire)continue;
      nearest=d;subject=b;
    }
    return subject;
  }
  function step(dt){
    if(!hold||travel||!dt)return;
    const b=group.find(b=>b.key===lock);
    if(previous&&previous.key!==lock)clearMotion();
    if(!b?.flight)return;
    const tracked={bird:b,distance:candidate(b,...World.sight())};
    if(!Number.isFinite(tracked.distance)){
      clearMotion();
      lostUntil=clock+1.7;
      return tracked;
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
      const exposure=f/flightRate(b.id);
      cam.streak=[vx*exposure,vy*exposure];
    }
    previous={key:b.key,yaw:cam.yaw,pitch:cam.pitch,x,y};
    return tracked;
  }
  function status(b){
    return burst?.n?'连拍 '+burst.n:slip>.54?'跟住鸟眼':b.stage||'飞行合焦';
  }
  // One recognition cycle per subject. Settle over its body, then narrow
  // onto a resolved pupil. Never steer the player's lens during this step.
  let focusKey=null,eyeTime=0;
  function refine(b,progress,dt){
    if(!b||focusKey!==b.key){focusKey=b?.key??null;eyeTime=0;return 0}
    if(b.bodyFocus||progress<.44||Math.max(b.sw,b.sh)<14)eyeTime=0;
    else eyeTime=Math.min(1,eyeTime+dt/(b.flight ? .064 : .135));
    return eyeTime*eyeTime*(3-2*eyeTime);
  }
  function frame(b,t=1){
    if(!b){
      const [x,y]=World.sight();
      return {x,y,size:Math.min(45,cam.h*.095)};
    }
    if(b.bodyFocus)t=0;
    const [x,y]=eye(b);
    const gap=b.pair?.length>1?(b.pair[1][0]-b.pair[0][0])*b.sw:b.sh*.13;
    const fine=b.pair?Math.max(13,Math.min(28,gap*.76)):Math.max(13,Math.min(27,Math.max(b.sw,b.sh)*.16));
    const w=Math.min(cam.w*.72,Math.max(32,b.sw+8)),h=Math.min(cam.h*.72,Math.max(28,b.sh+8));
    const mx=Math.max(w*.5,Math.min(cam.w-w*.5,b.cx)),my=Math.max(h*.5,Math.min(cam.h-h*.5,b.cy));
    return {x:mx+(x-mx)*t,y:my+(y-my)*t,size:w+(fine-w)*t,height:h+(fine-h)*t};
  }
  // Start on the down event. The only interval is between actual frames,
  // measured from exposure start so encoding time does not add a second delay.
  function press(source){
    // All inputs can arm during a lift. Only repeat() can expose a frame,
    // and a release before the finder seats cancels the press.
    if(!hold||!ready||dialog.open||document.hidden||!CameraPower.canShoot(true))return;
    // Hand off without resetting the series, frame count or drive interval.
    if(burst){burst.sources.add(source);return}
    burst={sources:new Set([source]),n:0,next:0};
    repeat();
  }
  function release(source){
    if(burst?.sources.delete(source)&&!burst.sources.size)burst=null;
  }
  function repeat(){
    if(!burst)return;
    if(!hold||!ready||dialog.open||document.hidden||!CameraPower.canShoot()){burst=null;return}
    if(travel)return;
    const now=performance.now();
    if(driveFull()||now<burst.next)return;
    const before=lastCapture,owner=burst;
    const result=shoot(false,owner.n>0,owner);
    // A storage error should stop this press, never a later one.
    result?.then(saved=>{if(saved===false&&burst===owner)burst=null});
    if(burst!==owner)return;
    if(!CameraPower.canShoot()){burst=null;return}
    // A momentary loss of the subject can reject a frame. Keep the drive
    // armed only while held. Never debit a frame or queue one after release.
    if(before===lastCapture){burst.next=now+Math.min(120,CameraKit.drive.interval);return}
    // Absorb small frame-timing errors without catching up after a stall.
    const interval=CameraKit.drive.interval;
    burst.next=Math.max(burst.n?burst.next:lastCapture,lastCapture-interval*.12)+interval;
    // A normal laptop click can outlast a frame at 15–20 fps. Give
    // stationary subjects a short tap window, keeping flight at full speed.
    if(!burst.n&&!flying&&(burst.sources.has('key')||burst.sources.has('mouse'))){
      burst.next=Math.max(burst.next,lastCapture+135);
    }
    burst.n++;
  }
  return {observe,reset,choose,step,refine,frame,status,press,release,repeat,
    get bursting(){return !!burst},get frames(){return burst?.n||0},
    get lost(){return clock<lostUntil},get shutterRate(){return shutterRate},get flying(){return flying},get slip(){return slip}};
})();
