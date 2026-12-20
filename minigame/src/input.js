const touches=new Map(),stick={x:0,y:0},motion={vx:0,vy:0};
let shutterTouch=null;
let pinch=0,holdTimer=null,heldBy=null;
const gain=()=>({fine:.72,fast:1.35})[getSettings().touchGain]||1;
function cancelInput(){
  clearTimeout(holdTimer);
  if(heldBy!==null&&hold)setAim(false);
  heldBy=null;pendingShutter=null;resetMotion();
  touches.clear();pinch=0;shutterTouch=null;burst.reset();stick.x=stick.y=motion.vx=motion.vy=0;shooting=false;
}
function steer(t){
  const z=t.zone,dx=t.x-z.x-z.w/2,dy=t.y-z.y-z.h/2,r=Math.min(76,z.w)*.34;
  const d=Math.hypot(dx,dy),f=Math.min(1,d/r),k=Handling.stick(f)**1.45/Math.max(1,d);
  t.vx=dx*k;t.vy=dy*k;
}
function panStick(dt){
  if(!hold||!autoBurst||travel)return;
  for(const t of touches.values())if(t.pan){
    const k=dt*cam.h*1.8*gain();
    nudge(-t.vx*k,-t.vy*k);break;
  }
}
function touchPoint(t){return {x:(t.clientX??t.pageX)/scale,y:(t.clientY??t.pageY)/scale}}
function inside(p,z){return p.x>=z.x&&p.x<=z.x+z.w&&p.y>=z.y&&p.y<=z.y+z.h}
function jumpUp(){
  if(!cam.jumpTime&&!cam.aboard){cam.crouched=false;cam.jumpTime=.62}
}
function joystick(p,touch){
  const dx=p.x-joy.x,dy=p.y-joy.y,d=Math.hypot(dx,dy);
  const k=Handling.stick(d/joy.r)/Math.max(d,.01);
  stick.x=dx*k;stick.y=dy*k;
  if(touch){
    if(-dy<joy.r*.92)touch.jumped=false;
    if(!touch.jumped&&-dy>=joy.r*1.4&&Math.abs(dx)<-dy*.75){touch.jumped=true;jumpUp()}
  }
}
function pinchDistance(){
  const pair=Array.from(touches.values()).filter(t=>!t.zone);
  if(pair.length!==2)return 0;
  const [a,b]=pair;a.moved=b.moved=true;
  return Math.hypot(a.x-b.x,a.y-b.y);
}
wx.onTouchStart(e=>{
  if(updates.locked)return;
  if(swap)dipAt(Infinity);
  for(const t of e.changedTouches){
    const p=touchPoint(t),zone=zones.find(z=>inside(p,z));
    if(!zone&&(!ready||panel))continue;
    touches.set(t.identifier,{...p,start:p,zone,time:Date.now(),moved:false});
    if(zone?.id==='stick')joystick(p);
    const a=touches.get(t.identifier);
    clearTimeout(holdTimer);
    if(!cam.binocular&&!zone&&mode==='field'&&!cam.ride&&!hold&&touches.size===1&&!FieldInsects.searching){
      holdTimer=setTimeout(()=>{
        if(!a.moved&&touches.get(t.identifier)===a&&!hold&&!panel){
          heldBy=t.identifier;aim(a.x*scale,a.y*scale,true);
        }
      },260);
    }
    if(zone?.id==='shutter'&&autoBurst&&hold){a.pan=true;steer(a)}
    else if(zone?.id==='shutter'&&(mode==='macro'||hold)){
      touches.get(t.identifier).pressed=true;
      if(shutterTouch===null){shutterTouch=t.identifier;shooting=true}
    }
  }
  pinch=pinchDistance();
});
wx.onTouchMove(e=>{
  for(const t of e.changedTouches){
    const a=touches.get(t.identifier);
    if(!a)continue;
    const p=touchPoint(t),dx=p.x-a.x,dy=p.y-a.y,now=Date.now();
    if(!a.zone&&!a.moved&&Math.hypot(p.x-a.start.x,p.y-a.start.y)*scale<(hold?1.5:4))continue;
    if(!a.zone){a.moved=true;clearTimeout(holdTimer)}
    a.x=p.x;a.y=p.y;
    if(a.zone?.id==='walkChart')FieldMap.drag(a);
    if(a.zone?.id==='stick')joystick(p,a);
    if(a.pan&&autoBurst&&!panel)steer(a);
    if(a.pressed&&shutterTouch===t.identifier&&!inside(p,a.zone)){burst.reset();shutterTouch=null}
    if(a.zone||!ready||panel)continue;
    const d=pinchDistance();
    if(!cam.binocular&&pinch&&d){zoom(d/pinch);pinch=d}
    else if(mode==='macro'){
      view.az=clamp(view.az-dx/W*3.5,-1.28,1.28);view.tilt=clamp(view.tilt+dy/H*1.8,.15,1.46);
    }else{
      const mm=travel?.mm??cam.mm;
      const speed=hold?Handling.drag(Math.hypot(dx,dy)*scale,now-a.time,mm):cam.ride||cam.aboard?1.25:1.55;
      const k=scale*speed*gain()*cam.mm/mm;
      nudge(-dx*k,-dy*k);
    }
    a.time=now;
  }
});
wx.onTouchEnd(e=>{
  for(const t of e.changedTouches){
    const a=touches.get(t.identifier);
    if(!a)continue;
    touches.delete(t.identifier);pinch=pinchDistance();
    const p=touchPoint(t);
    if(t.identifier===heldBy){
      const other=[...touches].find(([,v])=>!v.zone);
      heldBy=other?other[0]:null;
      if(!other)setAim(false);
      continue;
    }
    if(a.zone?.id==='stick'){stick.x=stick.y=0;continue}
    if(a.pressed){if(shutterTouch===t.identifier){burst.reset();shutterTouch=null}continue}
    if(a.zone){
      if(!a.moved&&inside(p,a.zone)&&zones.some(z=>z.id===a.zone.id)){
        if(a.zone.id==='parkPlan')a.zone.fn(p);else a.zone.fn();
        dirty=true;
      }
    }else if(!cam.binocular&&!a.moved&&mode==='field'&&!panel&&!cam.ride){
      if(hold&&FieldInsects.searching&&FieldInsects.target(p.x*scale,p.y*scale))closeUp(p.x*scale,p.y*scale);
      else if(!hold)aim(p.x*scale,p.y*scale);
    }
  }
});
wx.onTouchCancel(cancelInput);
wx.onHide(()=>{
  if(swap)dipAt(Infinity);
  document.hidden=true;syncSound();FieldMap.close();stopFrames();cancelInput();autoFocusOff();resetFps();stopGyro();LiveRoom.leave();stopCall();FramePace.pause();
});
wx.onShow(()=>{if(cloudSave.current())cloudSave.run(cloudSave.flush);document.hidden=false;updates.foreground();syncSound();defaultGyro();resumeFrames()});
wx.onWindowResize?.(()=>{cancelInput();measure();layout()});
wx.onMemoryWarning?.(()=>{FieldMap.reset();releasePaused();dirty=true;World.trim();if(SceneQuality.level==='high')quality()});
