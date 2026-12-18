// The player pans and focuses. Only the shutter is automated.
const AutoShot=(()=>{
  const limit=200,button=document.getElementById('autoShot');
  const key='field.auto.remaining';
  let suspended=false,enabled=false,subject=null,count=0,lostAt=null,next=0;
  let outing={left:limit,saving:false};
  try{
    const value=sessionStorage.getItem(key);
    if(value!==null&&/^\d+$/.test(value)&&Number(value)<=limit)outing.left=Number(value);
  }catch{} // In restricted browsers the in-memory counter still works.
  function persist(){
    try{sessionStorage.setItem(key,String(outing.left))}catch{}
  }
  function label(){
    const n=outing.left;
    button.setAttribute('aria-pressed',String(enabled));
    button.querySelector('span').textContent=!n?'自动已满':enabled?'自动 · '+n:n<limit?'续拍 · '+n:'自动拍摄';
    button.title=n?(enabled?'关闭':'开启')+'自动拍摄，本次出发剩余 '+n+' 张 (T)':'自动拍摄已满，可继续手动拍摄';
    button.setAttribute('aria-label',button.title);
  }
  function paint(){
    setAutoPan(!suspended&&enabled);
    label();
  }
  function reset(){
    subject=null;count=0;lostAt=null;
  }
  function endOuting(){
    enabled=false;next=0;
    outing={left:limit,saving:false};
    persist();reset();paint();
  }
  function toggle(){
    if(suspended||!ready||dialog.open||camera.classList.contains('exchanging')||camera.classList.contains('pickingKit'))return;
    if(!outing.left){toast('本次自动拍摄已满，可继续手动拍摄');return}
    enabled=!enabled;
    reset();paint();
    toast((enabled?'已开启自动拍摄 · 绿框连拍 3 张':'已关闭自动拍摄')+' · 剩余 '+outing.left+' 张');
  }
  async function capture(run){
    run.saving=true;
    let saved;
    try{saved=await shoot()}finally{run.saving=false}
    // A pending JPEG belongs to this outing, even after toggling off and on.
    if(outing!==run)return;
    if(saved===false){enabled=false;paint();return}
    if(!saved)return;
    run.left--;persist();
    if(run.left===0){
      enabled=false;
      toast('已自动拍摄 200 张，可继续手动拍摄');
    }
    paint();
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
    if(count>=3||outing.saving||pendingShot||shooting||Pursuit.bursting||now<next||
       now-lastCapture<300||camera.classList.contains('exchanging')||camera.classList.contains('pickingKit'))return;
    next=now+300;
    const before=lastCapture;
    capture(outing);
    if(lastCapture!==before)count++;
  }
  label();
  button.onclick=toggle;
  function suspend(on){
    if(on===suspended)return;
    suspended=on;reset();paint();
  }
  return {update,toggle,suspend,endOuting,get active(){return !suspended&&enabled}};
})();
