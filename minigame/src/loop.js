let lastFrame=0,fps=0,frameStart=0,frames=0;
let settledAt=0,lastHud='',stampPrev=null,rateTime=0,wallPrev=0;
function resetFps(){stampPrev=null;wallPrev=0;fps=frameStart=frames=0;FramePace.resetRate()}
function beginPreview(){
  stampPrev=null;wallPrev=0;frameStart=frames=lastFrame=0;FramePace.pause();FramePace.resetRate();
}
function hudKey(){
  if(songHint||receipt||CallTrail.label!=='听声')return '';
  // Reuse the HUD texture when the finder is idle. The 3D pass and eye
  // acquisition still advance on every native callback.
  if(hold&&!travel&&raised===1&&!swap&&!touches.size&&mode==='field'&&!FieldInsects.searching&&
      !LiveRoom.active&&!BirdRace.running&&!focus&&lock==null&&acquire==null&&!Pursuit.flying&&!cam.binocular){
    return ['finder',CameraKit.mode,tele,cam.focusThird,cam.crouched,CameraPower.left,CameraPower.changing,
      !!autoBurst,Pursuit.lost,expires,flash,getSettings().fps&&fps].join('/');
  }
  if(swap||FieldMap.visible||hold||raised||travel||touches.size||mode==='macro'||cam.ride||FieldInsects.searching||LiveRoom.active)return '';
  return [FieldMap.stamp(),target,Math.round(cam.yaw*180/Math.PI),Math.round(cam.y-1.62-Trail.floor(cam.x,cam.z,site)),cam.crouched,
    gyro,connecting,CameraPower.left,CameraPower.changing,!!autoBurst,FieldDrive.available()&&FieldDrive.nearbyBike(),
    BirdRace.status,site===6&&Ferry.action,expires,flash,getSettings().fps&&fps].join('/');
}
function sampleFps(now,stamp){
  // Preserve sub-millisecond RAF precision for the cadence estimate. Some
  // hosts omit the callback timestamp or use a different time base.
  const ms=stampPrev!=null&&Number.isFinite(stamp)?stamp-stampPrev:0;
  rateTime+=ms>=2&&ms<250?ms:wallPrev?Math.max(0,now-wallPrev):0;
  stampPrev=stamp;wallPrev=now;
  FramePace.measure(rateTime);
  if(!frameStart){frameStart=now;return}
  frames++;
  if(now-frameStart>=750){
    fps=Math.round(1000*frames/(now-frameStart));
    frames=0;frameStart=now;
    if(panel==='more')dirty=true;
  }
}
// The default framebuffer may be discarded between frames. Keep a small
// backdrop only while a translucent field menu is open. The existing HUD
// scene draws this behind the menu without updating the simulation.
let pausedImage=null;
function releasePaused(){
  if(!pausedImage)return;
  plane.background=null;
  pausedImage.dispose();pausedImage=null;
}
function cachePause(){
  const k=Math.min(1,1152/Math.max(canvas.width,canvas.height));
  const w=Math.max(1,Math.round(canvas.width*k)),h=Math.max(1,Math.round(canvas.height*k));
  if(!pausedImage)pausedImage=new THREE.WebGLRenderTarget(w,h);
  else pausedImage.setSize(w,h);
  display.setRenderTarget(pausedImage);
  try{
    if(mode==='macro')macroDraw();else World.draw(clock,group,lock,1,false,hold);
  }finally{display.setRenderTarget(null)}
  plane.background=pausedImage.texture;
}
function render(stamp){
  const now=Date.now();
  if(document.hidden||gl.isContextLost?.())return;
  const measuring=ready&&panel==='more';
  if(pausedImage&&(!ready||!panel||measuring))releasePaused();
  if(songHint&&now>=songHint.until){songHint=null;dirty=true}
  if(flash&&now>=flash){flash=0;dirty=true}
  if(expires&&now>=expires){expires=0;dirty=true}
  if(!ready||panel&&!measuring){
    if(lastFrame){lastFrame=frameStart=frames=0;FramePace.pause()}
    if(!ready&&fps)resetFps();
    lastHud='';
    if(dirty||ready&&!pausedImage){
      if(ready&&!pausedImage)cachePause();
      paint();
    }else presentHud();
    return;
  }
  if(!lastFrame)beginPreview();
  if(shooting||travel||burst.burst)settledAt=now+350;
  const moving=touches.size||gyro||travel||hold||cam.jumpTime||cam.aboard||cam.ride||mode==='macro'||ai.length||LiveRoom.peers.length||cam.stance!==Number(cam.crouched)||group.some(b=>b.visible&&b.flight);
  if(!FramePace.frame(now,!!moving,now>=settledAt))return;
  if(FramePace.changed)World.tune();
  const dt=lastFrame?clamp((now-lastFrame)/1000,0,.1):0;
  lastFrame=now;
  if(measuring){
    // Keep the renderer and FPS counter live without advancing the field.
    if(mode==='macro')macroDraw();else{
      World.draw(clock,group,lock,1,false,hold&&!travel);
      if(!cam.ride&&hand&&raised<.83)World.foreground(clock,raised,0);
    }
    if(dirty)paint();else presentHud();
    lastHud='';sampleFps(now,stamp);return;
  }
  clock+=dt;

  if(mode==='macro')macroDraw();else birdsDraw(dt,shooting);
  if(shooting&&travel)shooting=false;
  if(shooting){
    shooting=false;
    pendingShutter=null;
    if(expose(null,true)&&shutterTouch!==null&&CameraPower.canShoot())burst.arm(shutterTouch,clock);
  }else if(pendingShutter){
    const {key,until}=pendingShutter;
    if(!hold||travel||clock>until||acquire!==key||Pursuit.flying||
       !group.some(b=>b.key===key&&b.mode==='rest'))pendingShutter=null;
    else if(lock===key){pendingShutter=null;expose(key)}
  }else if(burst.burst){
    if((!hold&&mode!=='macro')||travel||shutterTouch!==burst.burst.source||!CameraPower.canShoot())burst.reset();
    else if(burst.advance(clock,true,true)&&(!expose()||!CameraPower.canShoot()))burst.reset();
  }
  const key=hudKey();
  if(!dirty&&key&&key===lastHud)presentHud();else paint();
  lastHud=key;
  sampleFps(now,stamp);
}
// A host can drop a queued callback while the game is backgrounded.
let generation=0,scheduled=null;
function stopFrames(){
  generation++;
  if(scheduled!=null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(scheduled);
  scheduled=null;
}
function resumeFrames(){
  stopFrames();
  dirty=true;lastFrame=0;resetFps();FramePace.pause();
  if(document.hidden)return;
  const run=generation;
  function tick(stamp){
    if(run!==generation||document.hidden)return;
    try{render(stamp)}catch(e){recover(e)}
    if(run===generation)scheduled=requestAnimationFrame(tick);
  }
  scheduled=requestAnimationFrame(tick);
}
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault?.();dirty=true;cancelInput();
});
canvas.addEventListener('webglcontextrestored',()=>{
  releasePaused();texture.needsUpdate=true;resumeFrames();
});
// Follow native RAF without installing a fixed cap or synthesizing frames.
layout();
covers.forEach(name=>{
  assets.image(assets.path(name+'.webp')).then(im=>{artwork[name]=im;dirty=true}).catch(idle);
});
resumeFrames();
