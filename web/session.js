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
