// The player pans and focuses. All shutter paths consume the same pack.
const AutoShot=(()=>{
  const button=document.getElementById('autoShot');
  let suspended=false,enabled=false,subject=null,count=0,lostAt=null,next=0;
  let outing={saving:false};
  function paint(){
    const n=CameraPower.left;
    if(!n)enabled=false;
    setAutoPan(!suspended&&enabled);
    button.disabled=!n;
    button.setAttribute('aria-pressed',String(enabled));
    button.querySelector('span').textContent=!n?(CameraPower.summary().card?'电量耗尽':'卡已满'):enabled?'自动 · '+n:'自动拍摄';
    button.title=n?(enabled?'关闭':'开启')+'自动拍摄，仅拍合焦的鸟，当前电池剩 '+n+' 张 (T)':CameraPower.blockedReason();
    button.setAttribute('aria-label',button.title);
  }
  function reset(){
    subject=null;count=0;lostAt=null;
  }
  function manual(key){
    // A deliberate shot takes over this lock. Do not finish an automatic
    // three-shot sequence after the player's thumb has been lifted.
    if(enabled&&!suspended){subject=key;count=3;lostAt=null}
  }
  function endOuting(){
    enabled=false;next=0;outing={saving:false};reset();CameraPower.reset();
  }
  function toggle(){
    if(suspended||!ready||dialog.open||camera.classList.contains('exchanging')||camera.classList.contains('pickingKit')||!CameraPower.canShoot(true))return;
    enabled=!enabled;
    reset();paint();
    toast((enabled?'自动仅拍鸟 · 合焦连拍 3 张':'已关闭自动拍摄')+' · 电池 '+camera.dataset.pack+' 剩 '+CameraPower.left+' 张');
  }
  async function capture(run){
    run.saving=true;
    let saved;
    try{saved=await shoot(true,count>0)}finally{run.saving=false}
    if(outing===run&&saved===false){enabled=false;paint()}
  }
  function update(){
    if(suspended||!enabled)return;
    if(!hold||travel){reset();return}
    const now=performance.now();
    if(lock==null){
      lostAt??=now;
      return;
    }
    // Brief focus jitter must not start another burst on the same bird.
    if(subject!==lock||lostAt!=null&&now-lostAt>=600){
      subject=lock;count=0;
    }
    lostAt=null;
    if(count>=3||outing.saving||shooting||Pursuit.bursting||now<next||
       now-lastCapture<CameraKit.drive.interval||camera.classList.contains('exchanging')||camera.classList.contains('pickingKit'))return;
    next=now+CameraKit.drive.interval;
    const before=lastCapture;
    capture(outing);
    if(lastCapture!==before)count++;
  }
  button.onclick=toggle;
  function suspend(on){
    if(on===suspended)return;
    suspended=on;reset();paint();
  }
  return {paint,update,manual,toggle,suspend,endOuting,get active(){return !suspended&&enabled}};
})();
