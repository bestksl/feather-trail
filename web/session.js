// This blocking head script runs before the loading screen can paint. Keep the
// map and loader in landscape until game.js takes over the touch coordinates.
(()=>{
  if(!window.matchMedia||location.protocol==='feather:')return;
  const touch=matchMedia('(pointer:coarse)');
  const orient=()=>document.documentElement.classList.toggle('turned',touch.matches&&innerHeight>innerWidth);
  orient();
  window.addEventListener('resize',orient);
  window.visualViewport?.addEventListener('resize',orient);
  touch.addEventListener?.('change',orient);
  document.addEventListener('DOMContentLoaded',()=>{
    window.removeEventListener('resize',orient);
    window.visualViewport?.removeEventListener('resize',orient);
    touch.removeEventListener?.('change',orient);
  },{once:true});
})();

// Start the read-only session check before the map preview and scene assets
// compete for the browser's per-origin connections. account.js owns the result.
(()=>{
  if(document.documentElement.hasAttribute('data-offline')||!/^https?:$/.test(location.protocol))return;
  const controller=new AbortController();
  const response=fetch('/api/me',{credentials:'same-origin',cache:'no-store',redirect:'error',
    priority:'high',signal:controller.signal});
  // account.js may not have arrived by the time a network failure is reported.
  response.catch(()=>{});
  window.XY_SESSION={controller,response,at:Date.now()};
})();
