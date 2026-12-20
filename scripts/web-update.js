// Installed only in the network build. The turn-key offline build never polls.
(function watchBuild(current){
  'use strict';
  const root=document.documentElement;
  if(root.hasAttribute('data-offline')||!/^https?:$/.test(location.protocol))return;
  root.dataset.build=current;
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
