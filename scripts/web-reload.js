// Served only instead of a stale bootstrap. Never import an old game module.
(function replaceLegacyPage(current){
  if(window.__ftReplacing)return;
  window.__ftReplacing=true;
  const url=new URL(location.href);
  if(url.searchParams.get('ft_refresh')===current){
    const note=document.createElement('p');
    note.style.cssText='position:fixed;z-index:2147483647;top:15%;left:10%;background:#102b24;color:white;padding:1em';
    note.textContent='浏览器仍在使用旧缓存，请关闭此页面后重新打开。';
    document.body.append(note);
    return;
  }
  url.pathname='/';
  url.searchParams.set('v',current);
  url.searchParams.set('ft_refresh',current);
  location.replace(url.href);
})('__BUILD__');
