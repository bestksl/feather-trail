// Startup progress is measured on the actual first-playable files alone.
// Images and GS tiles are streamed. Engine script sizes are estimated until
// their Resource Timing entries expose encodedBodySize. Cached data counts.
(()=>{
  const info=window.XY_FILES;
  const el=id=>document.getElementById(id);
  const mobile=matchMedia('(pointer:coarse)').matches;
  if(mobile&&innerHeight>innerWidth)document.documentElement.classList.add('turned');
  const urls={};
  const path=name=>'assets/'+name+'?v='+info.rev[name];
  const fmt=n=>n>=1000000?(n/1e6).toFixed(2)+' MB':Math.ceil(n/1000)+' KB';
  const boot=window.XY_BOOT={urls,path,fmt};
  boot.ready=Atlas.first.then(async site=>{
    const lake=site===3;
    const classic=new URLSearchParams(location.search).has('classic')||!window.WebGL2RenderingContext;
    await window.FieldAccount?.ready;
    const saved=Shelf.saved(),gear=Shelf.asset(saved.body,saved.optic);
    const first=Wildlife.starters(site,Atlas.season);
    const keys=[...first.map(i=>i+'.webp'),gear+'.webp'];
    if(lake)keys.unshift('lakesky.webp','goldfloor.webp','trunk-small.webp');
    else if(site===6)keys.unshift('mountsky.webp','shushan-detail.webp','bough.webp','moss-small.webp');
    else if(site>=4)keys.unshift('mountsky.webp','bough.webp','shushan-detail.webp','leaves-small.webp','moss-small.webp');
    else if(site===2)keys.unshift('poldersky.webp','soil-small.webp');
    else if(!site&&!classic)keys.unshift('woods-small.webp','grove.gs','soil-small.webp','leaves-small.webp','moss-small.webp','trunk-small.webp');
    if((site===4||site===5)&&Atlas.season===0)keys.unshift('blossom.webp');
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
