// Relative optical-axis motion only. The player can drag to reframe at any
// time, without the next sensor sample pulling them back to an absolute pose.
const PanGyro=(()=>{
  'use strict';
  const rad=Math.PI/180,still=Object.freeze({yaw:0,pitch:0});
  let active=false,pending=false,session=0,timer,notify;
  let prior=null,dx=0,dy=0,turned,lastRead,clutched=false;
  // Accumulate horizontal gain at the sensor's cadence. Busy render frames
  // must not turn a slow sweep into a flick, or consume a flick twice.
  let standard=0,sensitive=0,direction=0;
  function smooth(t){
    t=Math.max(0,Math.min(1,t));
    return t*t*(3-2*t);
  }
  function reset(){
    prior=null;dx=dy=standard=sensitive=direction=0;turned=lastRead=undefined;
  }
  function clutch(on){
    // While held the player can bring the phone back to neutral. Release
    // starts a new relative reference without displacing the scene.
    clutched=active&&on;reset();
  }
  function sample({alpha,beta,gamma}){
    if(clutched||document.hidden||!Number.isFinite(alpha)||!Number.isFinite(beta)||!Number.isFinite(gamma))return;
    const now=performance.now();
    // W3C Device Orientation, Appendix A.1. Rz(alpha) Rx(beta) Ry(gamma)
    // rotates the rear camera axis (0,0,-1). Its heading is independent of
    // screen roll, including the CSS-rotated view and either landscape grip.
    const b=beta*rad,g=gamma*rad;
    const yaw=Math.atan2(-Math.sin(g),Math.sin(b)*Math.cos(g))-alpha*rad;
    const pitch=Math.asin(-Math.cos(b)*Math.cos(g));
    if(prior){
      const diff=yaw-prior.yaw;
      const x=Math.atan2(Math.sin(diff),Math.cos(diff)),y=pitch-prior.pitch;
      // Ignore sudden reference-frame changes. Directly up or down there
      // is no unique heading, so progressively suppress only that component.
      const horizontal=Math.min(Math.cos(prior.pitch),Math.cos(pitch));
      const delta=Math.abs(x)<36*rad?x*Math.min(1,Math.max(0,(horizontal-.05)/.18)):0;
      dx+=delta;
      const ms=now-prior.at,sign=Math.sign(delta);
      // Require consecutive movement. A lone change of reference or a
      // deliberate tiny correction near the eye remains at unit gain.
      if(sign&&sign===direction&&ms>=3&&ms<=100){
        const degreesPerSec=Math.abs(delta)*1000/(rad*ms);
        standard+=delta*2*smooth((degreesPerSec-40)/100);
        sensitive+=delta*2*smooth((degreesPerSec-24)/70);
      }
      direction=sign;
      if(Math.abs(y)<36*rad)dy+=y;
    }
    prior={yaw,pitch,at:now};
    if(pending){
      clearTimeout(timer);
      active=true;pending=false;
      notify('陀螺仪已开启，转动手机摇拍');
    }
  }
  function read(dt,rotated,gain='off'){
    if(!active||clutched||document.hidden||!(dt>0))return still;
    const now=performance.now();
    // A long render (raising a lens or saving a frame) can straddle a
    // fresh sensor event. Drop stale input, not motion just received.
    if((turned!==undefined&&turned!==rotated)||
       (lastRead!==undefined&&now-lastRead>250&&(!prior||now-prior.at>250)))reset();
    turned=rotated;lastRead=now;
    // Preserve sub-threshold differences so even a very slow pan registers.
    // Let intentional large movements through with less smoothing.
    const distance=Math.hypot(dx,dy),dead=.045*rad;
    if(distance<=dead+1e-6){standard=sensitive=0;return still}
    const rate=17+59*Math.min(1,distance/(1.1*rad));
    const fraction=(1-dead/distance)*(-Math.expm1(-dt*rate));
    const extra=gain==='standard'?standard:gain==='sensitive'?sensitive:0;
    const yaw=(dx+extra)*fraction,pitch=dy*fraction;
    dx*=1-fraction;dy*=1-fraction;
    standard*=1-fraction;sensitive*=1-fraction;
    return {yaw,pitch};
  }
  function visibility(){
    reset();clearTimeout(timer);
    // Some browsers send events only on change. Time out only the first
    // reading, and never time out a permission prompt or a stationary camera.
    if(!document.hidden&&pending)
      timer=setTimeout(()=>stop('未收到方向数据，可继续拖动取景'),3000);
  }
  function stop(message){
    session++;active=pending=clutched=false;
    clearTimeout(timer);reset();
    window.removeEventListener('deviceorientation',sample);
    window.removeEventListener('orientationchange',reset);
    window.screen?.orientation?.removeEventListener?.('change',reset);
    document.removeEventListener('visibilitychange',visibility);
    notify(message);
  }
  async function toggle(report){
    notify=report;
    if(active||pending)return stop(active?'已关闭陀螺仪':'已取消开启陀螺仪');
    const api=window.DeviceOrientationEvent;
    if(window.isSecureContext===false)return notify('请用 HTTPS 打开游戏以开启陀螺仪');
    if(!api)return notify('当前浏览器不支持陀螺仪，可继续拖动取景');
    const token=++session;
    pending=true;
    try{
      // Call directly during the tap. Relative orientation needs no compass.
      if(typeof api.requestPermission==='function'){
        const permission=await api.requestPermission();
        if(session!==token)return;
        if(permission!=='granted')return stop('未获得动作与方向权限，可继续拖动取景');
      }
      visibility();
      document.addEventListener('visibilitychange',visibility);
      window.addEventListener('orientationchange',reset);
      window.screen?.orientation?.addEventListener?.('change',reset);
      window.addEventListener('deviceorientation',sample);
    }catch{
      if(session===token)stop('无法开启陀螺仪，请检查动作与方向权限');
    }
  }
  return {toggle,read,reset,clutch,get active(){return active},get pending(){return pending}};
})();
