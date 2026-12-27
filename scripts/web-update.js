// Installed only in the network build. The turn-key offline build never polls.
(function watchBuild(current){
  'use strict';
  const root=document.documentElement;
  if(root.hasAttribute('data-offline')||!/^https?:$/.test(location.protocol))return;
  root.dataset.build=current;
  const notes=['金秋湖畔补上了 28 处栖枝和 16 块岸石，林荫步道和春樱花径多了落叶与花瓣。','大蜀山祥云广场的石碑和服务牌不再被挡住，牛角大圩和金秋湖畔的路牌也更好认了。','横排头东岸村口沿着巷子望去就能找鸟。优化了大蜀山远眺和姥山岛取景时的绘制。'];
  const seenKey='xy:lastRelease';
  let shown=false;
  function show(){
    if(shown)return;
    if(document.hidden){
      document.addEventListener('visibilitychange',show,{once:true});
      return;
    }
    try{if(localStorage.getItem(seenKey)===current)return}catch{}
    const card=document.createElement('aside');
    card.id='whatsNew';
    card.setAttribute('role','status');
    card.innerHTML='<strong>本次更新</strong><button aria-label="收起更新说明">×</button>';
    for(const note of notes){
      const line=document.createElement('p');
      line.textContent=note;
      card.append(line);
    }
    document.getElementById('camera').append(card);
    shown=true;
    try{localStorage.setItem(seenKey,current)}catch{}
    const timer=setTimeout(close,9000);
    function close(){
      clearTimeout(timer);
      window.removeEventListener('pointerdown',outside,true);
      card.remove();
    }
    function outside(e){if(!card.contains(e.target))close()}
    window.addEventListener('pointerdown',outside,true);
    card.querySelector('button').onclick=close;
  }
  window.WebRelease={show,notes};

  const endpoint=new URL('version.json',location.href);
  const retryKey='feather-trail:pending-refresh';
  const pause=ms=>new Promise(done=>setTimeout(done,ms));
  let checking=false,changing=false,toast,lastCheck=0;
  function notify(text){
    if(!toast){
      toast=document.createElement('div');
      toast.id='releaseStatus';toast.setAttribute('role','status');
      toast.style.cssText='position:fixed;top:max(14px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));z-index:2147483647;background:#0a211df5;color:#ffdf8a;padding:12px 18px;font:600 14px/1.5 system-ui;box-shadow:0 4px 16px #0016;border:1px solid #ffe3a555;border-radius:16px;pointer-events:none;max-width:75vw';
    }
    toast.textContent=text;
    const parent=document.querySelector('dialog[open]')||document.querySelector('#camera')||document.body;
    if(toast.parentNode!==parent)parent.append(toast);
  }
  const here=new URL(location.href);
  const target=here.searchParams.get('v');
  const reloadTag=here.searchParams.get('ft_refresh');
  if(reloadTag===current){
    here.searchParams.delete('ft_refresh');
    history.replaceState(history.state,'',here);
  }
  if(target&&target!==current&&/^[a-f0-9]{7,40}$/.test(target)){
    here.searchParams.set('v',current);
    history.replaceState(history.state,'',here);
    notify('已载入新版 · '+current.slice(0,8));
    setTimeout(()=>{if(!changing)toast?.remove()},2600);
  }
  let attempted='';
  try{
    attempted=sessionStorage.getItem(retryKey);
    if(attempted===current){
      sessionStorage.removeItem(retryKey);
      notify('已更新至 '+current.slice(0,8));
      setTimeout(()=>{if(!changing)toast?.remove()},2600);
    }
  }catch{}
  async function readVersion(){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
    try{
      const r=await fetch(endpoint,{signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
      if(!r.ok)return;
      const data=await r.json();
      if(data.game==='feather-trail'&&/^[0-9a-f]{16}$/.test(data.build))return data.build;
    }catch{/* Offline play and transient failures must not trigger refresh. */}
    finally{clearTimeout(timer)}
  }
  // Wait for a safe boundary. A slow write is never permission to reload.
  async function readyToRefresh(){
    while(!document.hidden){
      const reason=window.webRefreshBlocker?.();
      if(reason){
        notify('发现新版 · '+reason);
        await pause(1500);
        continue;
      }
      notify('发现新版本，5 秒后自动刷新');
      await pause(5000);
      if(document.hidden)return false;
      if(window.webRefreshBlocker?.())continue;
      const saved=await Promise.race([
        Promise.all([window.BirdAlbum?.mode(),window.FieldAccount?.whenSaved?.()]).catch(()=>null),
        pause(4000).then(()=>null)
      ]);
      if(!saved)continue;
      if(saved[0]==='memory'&&(await window.BirdAlbum.list()).length){
        notify('有临时照片，请先下载后手动刷新');
        await pause(8000);
        return false;
      }
      if(!window.webRefreshBlocker?.())return true;
    }
    return false;
  }
  async function check(){
    if(checking||changing||document.hidden||navigator.onLine===false)return;
    checking=true;lastCheck=Date.now();
    try{
      const next=await readVersion();
      if(!next||document.hidden)return;
      if(next===current){if(attempted&&attempted!==current)attempted='';return}
      if(next===attempted||next===reloadTag){
        notify('网页缓存仍是旧版，请关闭后重新打开');
        return;
      }
      changing=true;
      if(!await readyToRefresh()||document.hidden||await readVersion()!==next||document.hidden||window.webRefreshBlocker?.()){
        toast.remove();changing=false;return;
      }
      const url=new URL(location.href);
      url.searchParams.set('v',next);
      url.searchParams.set('ft_refresh',next);
      try{sessionStorage.setItem(retryKey,next)}catch{}
      location.replace(url.href);
    }finally{checking=false}
  }
  document.addEventListener('visibilitychange',check);
  window.addEventListener('pageshow',e=>{if(e.persisted||Date.now()-lastCheck>5000)check()});
  window.addEventListener('online',check);
  window.addEventListener('game-update',check);
  setInterval(check,60000);
  check();
})(new URL(document.currentScript.src).searchParams.get('v'));

// No frame-loop work. Batch the first milestones and disarm trusted
// input listeners during cooldown, including during a burst.
(function playerActivity(){
  'use strict';
  if(document.documentElement.hasAttribute('data-offline')||location.protocol!=='https:'||
     navigator.webdriver||navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
  const opt='xy:activityOff',key='xy:guestCounter';
  const types=['pointerdown','keydown','wheel'];
  const milestones={open:1,home:2,choose:4,enter:8,operate:16,shot:32};
  let mask=0,acked=0,active=false,interacted=false,journalPending=false;
  let cooldown=0,timer=0,idle=0,wakeup=0,request=null,retries=0,backoff=0;
  function allowed(){
    try{return localStorage.getItem(opt)!=='1'}catch{return false}
  }
  function inGame(){
    const account=window.FieldAccount;
    return window.XY_ENTERED&&(account?.enabled||account?.canLogin)&&typeof ready!=='undefined'&&ready;
  }
  function stopInput(){
    clearTimeout(wakeup);wakeup=0;
    for(const type of types)window.removeEventListener(type,interact,true);
  }
  function arm(){
    stopInput();
    if(document.hidden||active||!allowed())return;
    const delay=cooldown-performance.now();
    if(delay>0){wakeup=setTimeout(arm,delay);return}
    if(journalPending&&inGame()&&!window.FieldAccount.user){
      active=true;schedule(0);return;
    }
    for(const type of types)window.addEventListener(type,interact,{capture:true,passive:true});
  }
  function cancel(){
    clearTimeout(timer);timer=0;
    if(idle)window.cancelIdleCallback(idle);
    idle=0;
  }
  function reset(){
    stopInput();cancel();
    request?.abort();request=null;
    mask=acked=cooldown=retries=backoff=0;
    active=interacted=journalPending=false;
  }
  function schedule(delay=1200){
    if(timer||idle||request||document.hidden||navigator.onLine===false||(!active&&mask===acked))return;
    timer=setTimeout(()=>{
      timer=0;
      if(window.requestIdleCallback)idle=window.requestIdleCallback(()=>send(),{timeout:1800});
      else send();
    },Math.max(delay,backoff-performance.now()));
  }
  function stage(name){
    const bit=milestones[name];
    if(!bit||(mask&bit)||!allowed())return;
    mask|=bit;
    schedule();
  }
  function interact(event){
    if(!event.isTrusted||!inGame()||document.hidden||event.repeat||document.getElementById('dialog')?.open)return;
    active=interacted=true;
    stopInput();
    stage('operate');
    schedule();
  }
  function guestBirds(){
    if(typeof journal==='undefined')return;
    // Each bit is a bird ID. This matches the 0–1023 range accepted by the
    // account journal and keeps the same request size for a full collection.
    const bits=new Uint8Array(128);
    for(const key of Object.keys(journal)){
      const id=Number(key);
      if(Number.isInteger(id)&&id>=0&&id<1024)bits[id>>3]|=1<<(id&7);
    }
    return Array.from(bits,n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function send(leaving=false){
    idle=0;
    if(request||(!active&&mask===acked)||(!leaving&&document.hidden)||navigator.onLine===false||!allowed())return;
    // Send only new stages. A session running past midnight must not
    // generate another page open on each active heartbeat.
    const playing=active,sent=(mask&~acked)|(playing?milestones.operate:0),controller=new AbortController();
    request=controller;
    const end=setTimeout(()=>controller.abort(),3500);
    let success=false;
    try{
      const account=window.FieldAccount,signed=!!account?.user;
      let id=localStorage.getItem(key);
      if(!signed&&!/^[a-f0-9]{32}$/.test(id)){
        id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
        localStorage.setItem(key,id);
      }
      const mode=!playing?'progress':signed?'account':account?.enabled?'guest':'local';
      const headers={'X-Activity-Mode':mode,'X-Flow':String(sent)};
      if(id&&/^[a-f0-9]{32}$/.test(id))headers['X-Guest-Key']=id;
      if(playing&&!signed){
        const species=guestBirds();
        if(species)headers['X-Guest-Birds']=species;
      }
      if(playing)journalPending=false;
      const response=await fetch('/api/activity',{method:'POST',headers,credentials:'same-origin',
        cache:'no-store',redirect:'error',priority:'low',keepalive:true,referrerPolicy:'origin',signal:controller.signal});
      success=response.status===204;
    }catch{}finally{
      clearTimeout(end);
      if(request===controller){
        request=null;
        if(success){
          acked|=sent;retries=backoff=0;
          if(playing){active=false;cooldown=performance.now()+60000;arm()}
          schedule();
        }else if(retries<2){
          backoff=performance.now()+[2000,8000][retries++];
          schedule();
        }else{
          // No continuous retries on a failing network. A subsequent real
          // interaction, new milestone or reconnection can resume delivery.
          retries=backoff=0;active=false;
          cooldown=performance.now()+60000;arm();
        }
      }
    }
  }
  function resume(){
    if(!allowed()||document.hidden)return;
    arm();schedule();
  }
  function hide(){
    stopInput();cancel();
    if(performance.now()>=backoff)send(true);
  }
  function enable(){
    if(!allowed())return;
    stage('open');resume();
  }
  window.PlayerActivity={
    stage,
    get enabled(){return allowed()},
    journalChanged(){
      if(!interacted||journalPending||!allowed()||!inGame()||window.FieldAccount.user)return;
      journalPending=true;
      if(!active)arm();
    },
    set(value){
      try{
        localStorage.setItem(opt,value?'0':'1');
        if(!value)localStorage.removeItem(key);
      }catch{}
      if(value)enable();else reset();
    }
  };
  window.addEventListener('storage',e=>{if(e.key===opt){if(e.newValue==='1')reset();else enable()}});
  window.addEventListener('online',resume);
  window.addEventListener('pagehide',hide);
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',()=>document.hidden?hide():resume());
  enable();
})();
