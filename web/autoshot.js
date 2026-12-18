// The player pans and focuses. Only the shutter is automated.
const AutoShot=(()=>{
  const limit=200,button=document.getElementById('autoShot');
  let session=null,subject=null,count=0,lostAt=null,next=0;
  function paint(){
    setAutoPan(!!session);
    const label=session?'自动 · '+session.left:'自动拍摄';
    button.setAttribute('aria-pressed',String(!!session));
    button.querySelector('span').textContent=label;
    button.title=session?'关闭自动拍摄，剩余 '+session.left+' 张 (T)':'自动拍摄，每次最多 200 张 (T)';
    button.setAttribute('aria-label',button.title);
  }
  function reset(){
    subject=null;count=0;lostAt=null;
  }
  function toggle(){
    if(!ready||dialog.open||camera.classList.contains('exchanging')||camera.classList.contains('pickingKit'))return;
    session=session?null:{left:limit,saving:false};
    reset();paint();
    toast(session?'已开启自动拍摄 · 绿框连拍 3 张，最多 200 张':'已关闭自动拍摄');
  }
  async function capture(run){
    run.saving=true;
    const saved=await shoot();
    run.saving=false;
    // A pending JPEG may finish after the user has switched off and back on.
    if(session!==run)return;
    if(saved===false){session=null;paint();return}
    if(!saved)return; // recheck rejected the exposure
    run.left--;
    if(run.left===0){
      session=null;
      toast('已自动拍摄 200 张，自动拍摄已关闭');
    }
    paint();
  }
  function update(){
    if(!session)return;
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
    if(count>=3||session.saving||pendingShot||shooting||Pursuit.bursting||now<next||
       now-lastCapture<300||camera.classList.contains('exchanging')||camera.classList.contains('pickingKit'))return;
    next=now+300;
    const before=lastCapture;
    capture(session);
    if(lastCapture!==before)count++;
  }
  button.onclick=toggle;
  return {update,toggle,get active(){return !!session}};
})();
