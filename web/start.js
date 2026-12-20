// Startup progress is measured on the actual first-playable files alone.
// Images and GS tiles are streamed. Engine script sizes are estimated until
// their Resource Timing entries expose encodedBodySize. Cached data counts.
(()=>{
  const info=window.XY_FILES;
  const el=id=>document.getElementById(id);
  const mobile=matchMedia('(pointer:coarse)').matches;
  if(mobile&&innerHeight>innerWidth)document.documentElement.classList.add('turned');
  const urls={};
  // Browsing covers never fetches the playable maps. Optional downloads
  // contain only the chosen scenery and its local birds, not the catalogue.
  const asset=name=>'assets/'+name+'?v='+info.rev[name];
  const local=new Map(),saved=new Set();
  const path=name=>local.get(name)||asset(name);
  const fmt=n=>n>=1000000?(n/1e6).toFixed(2)+' MB':Math.ceil(n/1000)+' KB';
  function terrain(site,season){
    if(site===7)return ['mountsky.webp','soil-small.webp'];
    if(site===6)return ['mountsky.webp','shushan-detail.webp','bough.webp','moss-small.webp'];
    if(site>=4)return ['mountsky.webp','bough.webp','shushan-detail.webp','leaves-small.webp','moss-small.webp',
      ...(season<=0?['blossom.webp']:[])];
    if(site===3)return ['lakesky.webp','goldfloor.webp','trunk-small.webp'];
    if(site===2)return ['poldersky.webp','soil-small.webp'];
    if(!site&&window.WebGL2RenderingContext&&!new URLSearchParams(location.search).has('classic'))
      return ['woods-small.webp','grove.gs','soil-small.webp','leaves-small.webp','moss-small.webp','trunk-small.webp'];
    return [];
  }
  function files(site){
    const list=terrain(site,-1);
    if(list.includes('grove.gs')){
      list.push('grove2.gs',mobile?'woods2.webp':'woods.webp','moss.webp','soil.webp','trunk.webp','leaves.webp');
      if(SceneQuality.level==='high')list.push('grove3.gs');
    }
    return [...new Set([...list,...Wildlife.residents[site].concat(Wildlife.guestLists[site],site===7?[174,160]:site===4?[6,57,60]:[]).map(id=>id+'.webp')])];
  }
  const picker=el('qualityPicker');
  picker.append(el('featureBird'));
  picker.insertAdjacentHTML('beforeend','<div id="mapFetch"><button type="button" id="downloadMap" aria-describedby="mapHint"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span></span><b></b></button><p id="mapHint" role="status"></p></div>');
  const button=el('downloadMap'),hint=el('mapHint');
  let site=Atlas.selected,task=null,cache;
  const size=names=>names.reduce((n,k)=>n+info.sizes[k],0);
  function paintDownload(message){
    const list=files(site),todo=list.filter(k=>!saved.has(k));
    const done=!todo.length,total=size(list);
    button.disabled=done;
    button.querySelector('span').textContent=done?'地图已缓存':task?'暂停下载':todo.length<list.length?'补齐地图':'预下载地图';
    button.querySelector('b').textContent=done?'✓':task?Math.floor(100*(1-size(todo)/total))+'%':fmt(size(todo));
    hint.textContent=message||(done?(cache?'同一浏览器可复用。更新或清理缓存后需重新下载。':'当前页面可复用，浏览器未允许持久缓存。'):
      task?'正在下载本地图场景和常驻鸟类。':'可跳过，进入时按需加载。缓存有效时无需重复下载。');
  }
  const storage=(async()=>{
    try{
      cache=await caches.open('xy-map-assets-v1');
      for(const request of await cache.keys()){
        const url=new URL(request.url),name=url.pathname.split('/').pop();
        if(info.rev[name]&&url.href===new URL(asset(name),location.href).href)saved.add(name);
        else if(url.pathname.startsWith(new URL('assets/',location.href).pathname))await cache.delete(request);
      }
    }catch{cache=null}
    paintDownload();
  })();
  function cancel(){task?.abort();task=null}
  function select(id){if(id!==site){cancel();site=id}paintDownload()}
  button.onclick=async()=>{
    if(task){cancel();paintDownload();return}
    const run=task=new AbortController();
    paintDownload();
    await storage;
    if(run.signal.aborted)return;
    const todo=files(site).filter(k=>!saved.has(k));
    async function worker(){
      while(todo.length&&!run.signal.aborted){
        const name=todo.shift(),url=asset(name);
        const res=await fetch(url,{cache:'force-cache',signal:run.signal,priority:'low'});
        if(!res.ok)throw Error(name);
        const blob=await res.blob();
        if(blob.size!==info.sizes[name])throw Error(name);
        if(run.signal.aborted)return;
        if(cache)await cache.put(url,new Response(blob));
        else local.set(name,URL.createObjectURL(blob));
        saved.add(name);
        if(task===run)paintDownload();
      }
    }
    try{
      await Promise.all([worker(),worker(),worker()]);
      if(task===run){task=null;paintDownload()}
    }catch{
      if(task===run){cancel();paintDownload('下载中断，点按重试。也可直接进入游戏。')}
    }
  };
  async function prepare(id){
    cancel();await storage;
    if(!cache)return;
    // Resolve only the selected map, including repeat visits and deep links.
    // The normal HTTP path remains available if the browser evicts an entry.
    await Promise.all(files(id).map(async name=>{
      if(!saved.has(name)||local.has(name))return;
      try{
        const blob=await (await cache.match(asset(name)))?.blob();
        if(blob?.size===info.sizes[name]){local.set(name,URL.createObjectURL(blob));return}
      }catch{}
      saved.delete(name);
    }));
  }
  el('atlas').addEventListener('depart',cancel);
  window.addEventListener('scenequalitychange',()=>{if(site===0){cancel();paintDownload()}});
  select(site);
  const boot=window.XY_BOOT={urls,path,fmt,select,prepare};
  boot.ready=Atlas.first.then(async site=>{
    const lake=site===3;
    const classic=new URLSearchParams(location.search).has('classic')||!window.WebGL2RenderingContext;
    await Promise.all([window.FieldAccount?.ready,prepare(site)]);
    const saved=Shelf.saved(),gear=Shelf.asset(saved.body,saved.optic);
    const first=Wildlife.starters(site,Atlas.season);
    const keys=[...first.map(i=>i+'.webp'),gear+'.webp'];
    keys.unshift(...terrain(site,Atlas.season));
    const bytes=new Map(),sizes=new Map();
    for(const name of [...info.js,...keys])sizes.set(name,info.sizes[name]);
    let raf=0,finished=false;
    function paint(){
      raf=0;
      let total=0,got=0;
      sizes.forEach((size,k)=>{total+=size;got+=Math.min(size,bytes.get(k)||0)});
      const value=Math.floor(got*100/total);
      el('loadPercent').textContent=value+'%';
      el('loadTrack').setAttribute('aria-valuenow',value);
      el('loadFill').style.transform='scaleX('+got/total+')';
      el('loadGot').textContent=fmt(got);
      el('loadLeft').textContent=fmt(total-got);
      if(got===total)el('loadStage').textContent=site?'正在生成三维场景':classic?'正在进入溪谷':'正在绘制高斯点';
      else if(value>65)el('loadStage').textContent=site?'正在加载鸟羽和栖点':classic?'正在加载鸟类':'正在加载林间栖枝';
    }
    function update(k,n){bytes.set(k,n);if(!raf&&!finished)raf=requestAnimationFrame(paint)}
    function clockEntry(entry){
      const name=entry.name.split('/').pop().split('?')[0];
      if(!info.js.includes(name))return;
      if(entry.encodedBodySize)sizes.set(name,entry.encodedBodySize);
      update(name,sizes.get(name));
    }
    let watch;
    if(typeof PerformanceObserver==='function'){
      watch=new PerformanceObserver(list=>list.getEntries().forEach(clockEntry));
      watch.observe({entryTypes:['resource']});
    }
    performance.getEntriesByType('resource').forEach(clockEntry);
    document.addEventListener('load',ev=>{
      if(ev.target.tagName==='SCRIPT')clockEntry({name:ev.target.src});
    },true);
    if(lake){
      el('loading').classList.add('lakeLoading');
      el('loadStage').textContent='正在加载湖畔秋景';el('loadTech').textContent='3D 湖畔公园';el('loadPlace').textContent='金秋湖畔';
      el('loadView').style.backgroundImage='none';
    }else if(!site&&classic){el('loadStage').textContent='正在加载首屏资源';el('loadTech').textContent='自然观察';el('loadPlace').textContent='翡翠溪谷'}
    paint();
    async function get(name){
      const response=await fetch(path(name),{priority:name==='woods-small.webp'?'high':'auto'});
      if(!response.ok)throw Error('Missing '+name);
      const size=Number(response.headers.get('Content-Length'));
      if(size)sizes.set(name,size);
      const chunks=[];let length=0;
      if(response.body?.getReader){
        const reader=response.body.getReader();
        for(;;){
          const {value,done}=await reader.read();if(done)break;
          chunks.push(value);length+=value.byteLength;update(name,length);
        }
      }else{
        const raw=await response.arrayBuffer();chunks.push(raw);length=raw.byteLength;
      }
      if(length!==info.sizes[name])throw Error('Unexpected asset size');
      update(name,length);
      if(name==='grove.gs'){
        window.XY_GS=new Uint8Array(await new Blob(chunks).arrayBuffer());return;
      }
      const src=URL.createObjectURL(new Blob(chunks,{type:'image/webp'}));
      urls[name.slice(0,-5)]=src;
      if(name==='woods-small.webp'||name==='lakesky.webp')el('loadView').style.backgroundImage='url("'+src+'")';
    }
    const ready=Promise.all(keys.map(name=>get(name).catch(()=>{})));
    function done(){
      finished=true;
      watch?.disconnect();if(raf)cancelAnimationFrame(raf);
      if(el('loadPercent')){for(const [k,size] of sizes)bytes.set(k,size);paint()}
    }
    boot.done=done;
    await ready;
  });
})();
