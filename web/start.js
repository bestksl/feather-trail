// The engine has its own progress meter. Count only the selected scene here.
(()=>{
  const info=window.XY_FILES;
  const el=id=>document.getElementById(id);
  const mobile=matchMedia('(pointer:coarse)').matches;
  const urls={};
  // Browsing covers never fetches the playable maps. Optional downloads
  // contain only the chosen scenery and its local birds, not the catalogue.
  const asset=name=>'assets/'+name+'?v='+info.rev[name];
  const local=new Map(),saved=new Set();
  const remember=(name,blob)=>local.set(name,{blob,url:URL.createObjectURL(blob)});
  const path=name=>local.get(name)?.url||asset(name);
  // Object URLs are for <img>. Binary consumers read the verified bytes
  // directly, including later detail levels under connect-src 'self'.
  function read(name,options){
    const cached=local.get(name);
    return cached?new Response(cached.blob):fetch(asset(name),options);
  }
  const fmt=n=>n>=1000000?(n/1e6).toFixed(2)+' MB':Math.ceil(n/1000)+' KB';
  function terrain(site,season){
    if(site===8)return ['mountsky.webp','soil-small.webp','bough.webp'];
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
  // Offline distributions already contain every script. In online builds
  // wait for core dependencies on direct links, and share in-flight loads.
  const scenes=document.documentElement.dataset.scenes?.split(' ');
  const pending=new Map();
  function part(url){
    if(!pending.has(url))pending.set(url,new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=url;
      script.onload=()=>resolve();
      script.onerror=()=>{
        script.remove();pending.delete(url);
        reject(Error('地图脚本未载入'));
      };
      document.head.append(script);
    }));
    return pending.get(url);
  }
  async function scene(id){
    if(!scenes||(id<4&&id!==2))return;
    if(document.readyState==='loading')
      await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
    // Niujiao shares Heng's egret. Heng also uses the mountain flock.
    await Promise.all((id===8?[3]:id===7?[0,2]:id===6?[1]:id===2?[2]:[0]).map(i=>part(scenes[i])));
  }
  let mesh;
  function forest(id){
    if(id!==0||!info.forest||!terrain(id,-1).includes('grove.gs'))return;
    return mesh??=new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      tag.src=info.forest;
      tag.onload=()=>info.mesh[0]&&info.mesh[1]?resolve():tag.onerror();
      tag.onerror=()=>{tag.remove();mesh=null;reject(Error('林地模型未载入'))};
      document.head.append(tag);
    });
  }
  function files(site){
    const list=terrain(site,-1);
    if(list.includes('grove.gs')){
      list.push('grove2.gs',mobile?'woods2.webp':'woods.webp','moss.webp','soil.webp','trunk.webp','leaves.webp');
      if(SceneQuality.level==='high')list.push('grove3.gs');
    }
    // Include the seasonal flight routes and ground foragers that can
    // spawn immediately, before the first random guest encounter.
    const extra=site===7?[174,160,273]:site===4?[3,6,9,13,57,60,160,162,163,164,166,168,169,170,175,224,245]:[];
    const ids=Wildlife.residents[site].concat(Wildlife.guestLists[site],extra);
    for(const id of ids){
      list.push(id+'.webp');
      // The chosen plumage is randomized on arrival, after predownload.
      for(const form of Catalog[id].forms||[])list.push(form.key+'.webp');
      if(id===27||id===28)list.push('owl'+id+'.webp');
    }
    const gear=Shelf.saved();
    list.push(Shelf.asset(gear.body,gear.optic)+'.webp');
    return [...new Set(list)];
  }
  el('mapTools').insertAdjacentHTML('beforeend','<button type="button" id="downloadMap" aria-describedby="mapHint"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span></span><b></b></button><p id="mapHint" role="status"></p>');
  const button=el('downloadMap'),hint=el('mapHint');
  let site=Atlas.selected,task=null,cache;
  const size=names=>names.reduce((n,k)=>n+info.sizes[k],0);
  function paintDownload(message){
    const list=files(site),todo=list.filter(k=>!saved.has(k));
    const done=!todo.length&&!task,total=size(list);
    button.disabled=done;
    button.querySelector('span').textContent=done?'地图已缓存':task?'暂停下载':todo.length<list.length?'补齐地图':'预下载地图';
    button.querySelector('b').textContent=done?'✓':task?Math.floor(100*(1-size(todo)/total))+'%':fmt(size(todo));
    hint.classList.toggle('mapNotice',!!message||done||!!task);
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
        else remember(name,blob);
        saved.add(name);
        if(task===run)paintDownload();
      }
    }
    try{
      await Promise.all([forest(site),worker(),worker(),worker()]);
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
        if(blob?.size===info.sizes[name]){remember(name,blob);return}
      }catch(error){console.warn('地图缓存读取失败，将重新加载',name,error)}
      saved.delete(name);
      await cache.delete(asset(name)).catch(error=>console.warn('地图缓存清理失败',name,error));
    }));
  }
  el('atlas').addEventListener('depart',cancel);
  window.addEventListener('scenequalitychange',()=>{if(site===0){cancel();paintDownload()}});
  select(site);
  let notify;
  const terrainReady=new Promise(resolve=>{notify=resolve});
  const boot=window.XY_BOOT={urls,path,read,fmt,select,prepare,forest,scene,terrainReady};
  boot.ready=Atlas.first.then(async site=>{
    scene(site).catch(()=>{});
    const lake=site===3;
    // Start concurrently with textures. locationChange checks again before use.
    forest(site)?.catch(()=>{});
    const classic=new URLSearchParams(location.search).has('classic')||!window.WebGL2RenderingContext;
    await Promise.all([window.FieldAccount?.ready,prepare(site)]);
    const saved=Shelf.saved(),gear=Shelf.asset(saved.body,saved.optic);
    const first=Wildlife.starters(site,Atlas.season);
    const keys=[...first.map(i=>i+'.webp'),gear+'.webp'];
    const landscape=terrain(site,Atlas.season);
    keys.unshift(...landscape);
    const bytes=new Map(),sizes=new Map();
    for(const name of keys)sizes.set(name,info.sizes[name]);
    let raf=0,finished=false;
    function paint(){
      raf=0;
      let total=0,got=0;
      sizes.forEach((size,k)=>{total+=size;got+=Math.min(size,bytes.get(k)||0)});
      const pending=landscape.some(k=>(bytes.get(k)||0)<sizes.get(k));
      window.FieldLoad?.download(got,total,pending?(site?'正在加载地图与植被':'正在加载高斯林景'):'正在加载鸟类与器材',sizes.size);
      el('loadGot').textContent=fmt(got);
      el('loadLeft').textContent=fmt(total-got);
    }
    function update(k,n){bytes.set(k,n);if(!raf&&!finished)raf=requestAnimationFrame(paint)}
    if(lake){
      el('loading').classList.add('lakeLoading');
      el('loadStage').textContent='正在加载湖畔秋景';el('loadTech').textContent='3D 湖畔公园';el('loadPlace').textContent='金秋湖畔';
    }else if(!site&&classic){el('loadStage').textContent='正在加载首屏资源';el('loadTech').textContent='自然观察';el('loadPlace').textContent='林荫步道'}
    paint();
    async function get(name){
      const cached=local.get(name);
      if(cached){
        if(name==='grove.gs')window.XY_GS=new Uint8Array(await cached.blob.arrayBuffer());
        else urls[name.slice(0,-5)]=cached.url;
        update(name,cached.blob.size);
        return;
      }
      const response=await fetch(asset(name),{priority:landscape.includes(name)?'high':'auto',
        signal:AbortSignal.timeout?.(30000)});
      if(!response.ok)throw Error('Missing '+name);
      // Readers deliver decoded bytes. The packed transfer length can differ
      // from the verified asset size, so keep the manifest denominator fixed.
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
    }
    const transfers=new Map([...sizes.keys()].map(name=>[name,get(name).catch(error=>{
      console.warn('地图资源预加载失败，将按需加载',name,error);
    })]));
    Promise.all(landscape.map(k=>transfers.get(k))).then(()=>notify());
    const ready=Promise.all(transfers.values());
    function done(){
      finished=true;
      if(raf)cancelAnimationFrame(raf);
      paint();
    }
    boot.done=done;
    await ready;
  });
})();
