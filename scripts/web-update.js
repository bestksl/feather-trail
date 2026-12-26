// Installed only in the network build. The turn-key offline build never polls.
(function watchBuild(current){
  'use strict';
  const root=document.documentElement;
  if(root.hasAttribute('data-offline')||!/^https?:$/.test(location.protocol))return;
  root.dataset.build=current;
  const notes=['飞鸟会绕开树干，越过山坡再落枝。','靠近湖岸、闸口时可以听到不同方向的水声，翠鸟入水也有轻响。','连拍照片自动成组，点开可逐张查看。相册按需读取原片，减少内存占用。'];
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

// Only the online build installs this listener. No RAF, polling or startup
// request. Disarm input handlers during the cooldown, including during bursts.
(function playerActivity(){
  'use strict';
  if(document.documentElement.hasAttribute('data-offline')||location.protocol!=='https:'||
     navigator.webdriver||navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
  const opt='xy:activityOff',key='xy:guestCounter';
  const types=['pointerdown','keydown','wheel'];
  let timer=0,idle=0,cooldown=0,interacted=false,journalPending=false;
  function allowed(){
    try{return localStorage.getItem(opt)!=='1'}catch{return false}
  }
  function arm(){
    if(document.hidden||timer)return;
    for(const type of types)window.addEventListener(type,interact,{capture:true,passive:true});
  }
  function stop(){
    clearTimeout(timer);timer=0;
    if(idle)window.cancelIdleCallback(idle);
    idle=0;
    for(const type of types)window.removeEventListener(type,interact,true);
  }
  function inGame(){
    return window.XY_ENTERED&&window.FieldAccount?.enabled&&typeof ready!=='undefined'&&ready;
  }
  function schedule(delay){
    timer=setTimeout(()=>{
      timer=0;
      if(window.requestIdleCallback)idle=window.requestIdleCallback(send,{timeout:3000});
      else send();
    },delay);
  }
  function resume(){
    stop();
    if(document.hidden||!allowed())return;
    const delay=cooldown-performance.now();
    if(journalPending&&inGame()&&!window.FieldAccount.user){
      schedule(Math.max(1200,delay));
      return;
    }
    if(delay>0)timer=setTimeout(()=>{timer=0;arm()},delay);
    else arm();
  }
  function interact(event){
    if(!event.isTrusted||!inGame()||document.hidden||event.repeat||document.getElementById('dialog')?.open)return;
    interacted=true;
    stop();
    schedule(1200);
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
  function send(){
    idle=0;
    journalPending=false;
    cooldown=performance.now()+60000;
    resume();
    try{
      if(!allowed()){stop();return}
      if(document.hidden||navigator.onLine===false)return;
      const signed=!!window.FieldAccount.user;
      let id=localStorage.getItem(key);
      if(!signed&&!/^[a-f0-9]{32}$/.test(id)){
        id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
        localStorage.setItem(key,id);
      }
      const headers={'X-Activity-Mode':signed?'account':'guest'};
      if(id&&/^[a-f0-9]{32}$/.test(id))headers['X-Guest-Key']=id;
      if(!signed){
        const species=guestBirds();
        if(species)headers['X-Guest-Birds']=species;
      }
      const controller=new AbortController(),end=setTimeout(()=>controller.abort(),2500);
      fetch('/api/activity',{method:'POST',headers,credentials:'same-origin',cache:'no-store',
        redirect:'error',priority:'low',referrerPolicy:'origin',signal:controller.signal})
        .catch(()=>{}).finally(()=>clearTimeout(end));
    }catch{} // Restricted storage and network failures never block play.
  }
  window.PlayerActivity={
    get enabled(){return allowed()},
    journalChanged(){
      if(!interacted||journalPending||!allowed()||!inGame()||window.FieldAccount.user)return;
      journalPending=true;
      resume();
    },
    set(value){
      try{
        localStorage.setItem(opt,value?'0':'1');
        if(!value)localStorage.removeItem(key);
      }catch{}
      if(value)resume();
      else {journalPending=false;stop()}
    }
  };
  window.addEventListener('storage',e=>{if(e.key===opt){if(e.newValue==='1')stop();else resume()}});
  document.addEventListener('visibilitychange',resume);
  resume();
})();
