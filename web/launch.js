// The picker can be used while the renderer loads. Measure the two waits
// separately: reaching the play button and entering the selected habitat.
window.FieldLoad=(()=>{
  const by=id=>document.getElementById(id),now=()=>performance.now();
  const shell=by('launch'),meter=by('launchMeter'),retry=by('launchRetry');
  const offline=document.documentElement.hasAttribute('data-offline');
  const loaded=new Set();
  let phase='boot',value=0,received=0,status='',last=now(),since=last,estimate=0,failed=false;
  const write=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text};
  function bar(prefix,percent){
    write(by(prefix+'Percent'),percent+'%');
    by(prefix+'Track').setAttribute('aria-valuenow',percent);
    by(prefix+'Fill').style.transform='scaleX('+percent/100+')';
  }
  function paint(){
    const idle=now()-last,boot=phase==='boot';
    const time=by(boot?'launchTime':'loadState');
    if(boot){
      meter.classList.toggle('stalled',failed||idle>8500);
      retry.hidden=!failed&&idle<=8500;
    }else{
      // A refresh during a later map switch would interrupt an outing.
      by('loadSlow').hidden=idle<=8500||!!window.XY_ENTERED;
    }
    if(failed||idle>8500){
      write(time,failed?'':('已等待 '+Math.floor(idle/1000)+' 秒'));
      return;
    }
    const remaining=Math.ceil((estimate-now())/1000);
    write(time,remaining>0?'约剩 '+remaining+' 秒':idle>1500?'已用 '+Math.floor((now()-since)/1000)+' 秒':value>=90?'即将完成':'估算中');
  }
  let timer=setInterval(paint,500);
  function step(percent,text,ratio){
    if(failed||phase==='idle')return;
    const boot=phase==='boot',t=now();
    if(percent>value||status!==text)last=t;
    status=text;value=Math.max(value,percent);
    // No artificial ticking or countdown beyond the measured transfer.
    estimate=ratio>.04&&ratio<1&&t-since>450?t+(t-since)*(1-ratio)/ratio:0;
    bar(boot?'launch':'load',value);
    write(by(boot?'launchStep':'loadStage'),text);
    paint();
  }
  function fail(){
    if(phase!=='boot')return stop();
    step(value,'游戏加载失败');failed=true;paint();
  }
  function resource(ev){
    const node=ev.target;
    if(node.tagName==='LINK'&&node.rel==='stylesheet'){
      if(ev.type==='error')return fail();
      if(!loaded.has('files.js'))step(Math.min(9,value+1),'正在加载界面');
    }
    if(node.tagName!=='SCRIPT'||!node.src)return;
    const name=new URL(node.src).pathname.split('/').pop();
    if(name==='web-update.js')return;
    if(ev.type==='error')return fail();
    last=now();
    loaded.add(name);
    const files=window.XY_FILES;
    if(!files||value>=90)return;
    let got=0,total=0,next;
    for(const key of files.js){
      total+=files.sizes[key];
      if(loaded.has(key))got+=files.sizes[key];
      else next??=key;
    }
    const label=!loaded.has('atlas.js')?'载入观鸟地图':
      !loaded.has('three.js')?'加载 3D 引擎':
      !loaded.has('world.js')?'加载山林与湖岛':
      !loaded.has('peers.js')?'准备摄影装备':'加载拍摄功能';
    if(next)step(10+Math.floor(78*got/total),label,got/total);
  }
  for(const type of ['load','error'])document.addEventListener(type,resource,true);
  step(1,'正在加载界面');
  function picker(){
    if(phase!=='boot')return;
    retry.hidden=true;
    by('enterSite').parentElement.append(meter);
    shell.hidden=true;shell.remove();paint();
  }
  function playable(){
    if(failed)return;
    for(const type of ['load','error'])document.removeEventListener(type,resource,true);
    clearInterval(timer);meter.remove();shell.remove();phase='idle';
    if(by('atlas').hidden)scene();
    else window.WebRelease?.show();
  }
  function scene(){
    if(phase==='boot')return;
    clearInterval(timer);timer=setInterval(paint,500);
    phase='field';since=last=now();value=received=0;
    by('loading').querySelector('.loadBytes')?.setAttribute('hidden','');
    step(3,offline?'正在读取场景':'正在检查地图缓存');
  }
  function download(got,total,label){
    if(phase!=='field')return;
    if(got>received)last=now();
    received=got;
    const ratio=got/total;
    const bytes=by('loading').querySelector('.loadBytes');
    if(bytes)bytes.hidden=false;
    step(6+Math.floor(66*ratio),label,ratio);
  }
  function stop(){
    clearInterval(timer);phase='idle';
    by('loadSlow').hidden=true;
  }
  function finish(){
    stop();bar('load',100);
    write(by('loadState'),'准备就绪');
    write(by('loadLeft'),'0 KB');
    window.WebRelease?.show();
  }
  return {picker,playable,scene,download,finish,step,fail,stop};
})();
