// Prefer device-relative angular velocity. A level camera must still pan.
// Use device attitude as a fallback when angular rates are unavailable.
let gyroIssue='',privacyPrompt=null;
// Show the game's platform contract only when WeChat requests a decision.
// Keep the current screen beneath it and never decide on the player's behalf.
wx.onNeedPrivacyAuthorization?.(resolve=>{
  if(!privacyPrompt){
    privacyPrompt={pending:[],back:panel,page};
    cancelInput();panel='privacy';dirty=true;
  }
  privacyPrompt.pending.push({resolve,shown:false});dirty=true;
});
function privacyDraw(){
  const w=Math.min(444,R-L-16),x=(W-w)/2,y=(H-220)/2;
  zones.length=0;
  g.fillStyle='rgba(2,12,9,.76)';g.fillRect(0,0,W,H);
  box(x,y,w,220,'#142c24',18,rim);
  label('隐私保护指引',x+23,y+33,18,gold,'left',true);
  const info=sensor?'转动手机取景需要使用设备方向或角速度。感应数据只在本机用于控制镜头。不同意也可以滑动屏幕拍摄。':'请阅读隐私保护指引，了解保存照片到手机、复制来源链接等功能如何使用相册和剪贴板。';
  paragraph(info,x+23,y+65,w-46,12.5,3);
  pill('contract','查看《旷野之翼隐私保护指引》',x+21,y+112,w-42,()=>{
    wx.openPrivacyContract?.({fail:()=>toast('无法打开微信隐私保护指引')});
  });
  function choose(yes){
    const request=privacyPrompt;if(!request)return;
    privacyPrompt=null;panel=request.back;page=request.page;dirty=true;
    if(!yes&&sensor)save({gyroEnabled:false});
    for(const a of request.pending)a.resolve({event:yes?'agree':'disagree'});
  }
  pill('decline','不同意',x+21,y+161,w/2-28,()=>choose(false),false,38);
  pill('consent','同意',x+w/2+7,y+161,w/2-28,()=>choose(true),true,38);
}
function privacyShown(){
  for(const p of privacyPrompt.pending)if(!p.shown){
    p.shown=true;p.resolve({event:'exposureAuthorization'});
  }
}
function sensorError(err){
  const code=Number(err?.errno??err?.errCode),msg=String(err?.errMsg||err?.message||'');
  if([112,1025,1026].includes(code)||/not declared|go to mp|implement the privacy/i.test(msg))return '小游戏隐私声明待完善'+(code?' · '+code:'');
  if(code===104||/privacy permission|auth deny|permission denied|not authorized/i.test(msg))return '未授权感应，可滑动取景';
  return '';
}
let gyro=false,connecting=false,sensor=null,reversed=false;
function resetMotion(){
  PanGyro.reset();
  if(sensor)sensor.last=0
}
function stopGyro(){
  const s=sensor;
  sensor=null;gyro=connecting=false;dirty=true;PanGyro.arm();
  if(!s)return;
  clearTimeout(s.timer);
  try{wx[s.off]?.(s.sample)}catch{}
  try{wx[s.stop]?.({})}catch{}
}
function startSensor(manual=false,rates=getSettings().gyroSource!=='attitude',retry=true){
  if(!ready||document.hidden||sensor||mode!=='field')return;
  const kind=rates?'Gyroscope':'DeviceMotion';
  const s={on:'on'+kind+'Change',off:'off'+kind+'Change',start:'start'+kind+(rates?'':'Listening'),
    stop:'stop'+kind+(rates?'':'Listening'),last:0,rates,received:0,
    count:0,window:Date.now(),rate:0,zeroSince:0};
  sensor=s;connecting=true;dirty=true;PanGyro.arm();
  function failed(e){
    if(sensor!==s)return;
    const denied=sensorError(e);
    stopGyro();
    if(retry&&!denied)return startSensor(manual,!rates,false);
    const code=Number(e?.errno??e?.errCode);
    gyroIssue=denied||(e?'传感器启动失败'+(code?' · '+code:''):'未收到方向数据，可切换感应方式');
    if(manual)toast(gyroIssue,3500);
  }
  if(!wx[s.start]||!wx[s.on])return failed();
  function watch(){
    if(sensor!==s||document.hidden)return;
    if(privacyPrompt){s.timer=setTimeout(watch,600);return}
    const now=Date.now();
    const missing=!s.received||now-s.received>1600;
    const zero=s.zeroSince&&now-s.zeroSince>900;
    if(missing||zero){
      if(retry&&((!rates&&wx.startGyroscope&&wx.onGyroscopeChange)||(rates&&wx.startDeviceMotionListening&&wx.onDeviceMotionChange)))return failed();
      if(!s.received||zero||now-s.received>3600)return failed();
    }
    s.timer=setTimeout(watch,650);
  }
  s.sample=e=>{
    if(sensor!==s||document.hidden)return;
    let {alpha,beta,gamma}=e,dx,dy;
    if(rates){
      if(!Number.isFinite(e.x)||!Number.isFinite(e.y))return;
      const now=Date.now(),dt=s.last&&now-s.last<150?(now-s.last)/1000:0;
      s.last=now;
      const k=(reversed?-1:1)*dt;
      dx=-e.x*k;dy=-e.y*k;
    }else{
      if(![alpha,beta,gamma].every(Number.isFinite))return;
      if(!s.units)s.units=Math.abs(alpha)>2*Math.PI||Math.abs(beta)>Math.PI||Math.abs(gamma)>Math.PI/2?1:180/Math.PI;
      alpha*=s.units;beta*=s.units;gamma*=s.units;
    }
    const now=Date.now();
    s.received=now;s.count++;
    if(now-s.window>=750){
      s.rate=Math.round(1000*s.count/(now-s.window));s.window=now;s.count=0;
      if(panel==='more')dirty=true;
    }
    // A constant (0,0,0) attitude can be a placeholder. Let the user
    // move away from a flat start, then try angular velocity if available.
    if(!rates&&alpha===0&&beta===0&&gamma===0){
      if(!s.zeroSince)s.zeroSince=now;
      return;
    }
    s.zeroSince=0;
    if(connecting){gyroIssue='';gyro=true;connecting=false;dirty=true}
    if(now-(s.previous||now)>350)PanGyro.reset();
    s.previous=now;
    if(panel||mode!=='field'||cam.ride){resetMotion();return}
    if(rates)PanGyro.rate(dx,dy);else PanGyro.sample({alpha,beta,gamma});
  };
  try{
    wx[s.on](s.sample);
    s.timer=setTimeout(watch,1800);
    wx[s.start]({interval:'game',fail:failed});
  }catch(e){failed(e)}
}
function defaultGyro(){
  if(!ready||getSettings().gyroEnabled===false||sensor||privacyPrompt)return;
  if(!wx.getPrivacySetting){startSensor();return}
  const rev=ticket;
  wx.getPrivacySetting({
    success:v=>{
      if(rev!==ticket||sensor||getSettings().gyroEnabled===false)return;
      if(v.needAuthorization){gyroIssue='点开启感应，阅读隐私指引';dirty=true;return}
      startSensor();
    },
    fail:()=>{if(rev===ticket&&!sensor){gyroIssue='点开启感应重试';dirty=true}}
  });
}
function switchSensor(){
  const rates=sensor?!sensor.rates:getSettings().gyroSource!=='attitude';
  stopGyro();save({gyroEnabled:true,gyroSource:rates?'rate':'attitude'});startSensor(true,rates);
}
function sensorInfo(){
  if(!sensor)return getSettings().gyroEnabled===false?'陀螺仪已关闭':gyroIssue||'暂未收到传感器数据';
  const source=sensor.rates?'角速度':'设备方向';
  if(connecting)return source+' · 连接中';
  return source+(sensor.rate?' · '+sensor.rate+' 次/秒':' · 已连接');
}
function toggleGyro(){
  const on=!sensor;
  save({gyroEnabled:on});
  if(panel)openPanel('');
  if(on)startSensor(true);else stopGyro();
}
wx.onDeviceOrientationChange?.(({value})=>{
  reversed=value==='landscapeReverse';resetMotion();
});
// Axis corrections apply to sensor motion only. Never reverse a finger or mouse drag.
function axisReversed(axis){
  return !!getSettings()['reverse'+axis];
}
function flipAxis(axis){
  save({['reverse'+axis]:!axisReversed(axis)});resetMotion();
}
function motionInput(dt){
  if(!gyro||!dt||cam.ride)return;
  const {yaw,pitch}=PanGyro.read(dt,reversed,hold||travel?'off':getSettings().gyroGain||'standard');
  if(!yaw&&!pitch)return;
  const gain=hold?clamp(Math.sqrt(200/tele)*.62+Math.min(.28,Math.hypot(yaw,pitch)/dt*.65),.3,.9):1;
  const scaleFactor=gain*World.scale();
  nudge((axisReversed('X')?yaw:-yaw)*scaleFactor,(axisReversed('Y')?-pitch:pitch)*scaleFactor);
}
