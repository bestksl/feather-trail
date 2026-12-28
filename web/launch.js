// Count completed startup dependencies and readiness checks, never wall time.
// The production packer lists the actual bundles, including the UI stylesheet.
window.FieldLoad=(()=>{
  const by=id=>document.getElementById(id),now=()=>performance.now();
  const shell=by('launch'),meter=by('launchMeter'),retry=by('launchRetry');
  const offline=document.documentElement.hasAttribute('data-offline');
  const plan=new Set(shell.dataset.resources?.split(' ')),loaded=new Set(),parts=new Set();
  const film=shell.querySelector('a.fieldFilm');
  const history=Array.from(shell.querySelectorAll('.entry'),(item,i)=>({
    date:item.querySelector('time').textContent,version:(i?item.querySelector('code'):by('launchBuild')).textContent,
    note:item.querySelector('p').textContent
  }));
  let phase='boot',value=0,received=0,status='',last=now(),since=last,failed=false;
  let checks=0,units=0;
  const write=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text};
  function bar(prefix,percent){
    write(by(prefix+'Percent'),percent+'%');
    by(prefix+'Track').setAttribute('aria-valuenow',percent);
    by(prefix+'Fill').style.transform='scaleX('+percent/100+')';
  }
  function paint(){
    const t=now(),idle=t-last,boot=phase==='boot',slow=idle>8500;
    if(boot){
      meter.classList.toggle('stalled',failed||slow);
      retry.hidden=!failed&&!slow;
    }else by('loadSlow').hidden=!slow||!!window.XY_ENTERED;
    if(!failed){
      let text=status;
      if(slow&&(boot||!window.XY_ENTERED)){
        if(navigator.onLine===false)text='请检查网络';
        else if(idle>=30000)text='加载超时';
        else if(boot)text='加载较慢';
      }
      write(by(boot?'launchStep':'loadStage'),text);
    }
    const elapsed='已用 '+Math.floor((t-since)/1000)+' 秒';
    const count=plan.size?(loaded.size+checks)+' / '+(plan.size+3)+' 项':'';
    write(by(boot?'launchTime':'loadState'),failed?'':slow?'已等待 '+Math.floor(idle/1000)+' 秒':
      boot&&count?count:elapsed);
  }
  let timer=setInterval(paint,500);
  function step(done,total,text){
    if(failed||phase==='idle')return;
    const boot=phase==='boot',percent=Math.min(99,Math.floor(100*done/total));
    if(percent>value||status!==text)last=now();
    status=text;value=Math.max(value,percent);
    bar(boot?'launch':'load',value);
    paint();
  }
  function fail(){
    if(phase!=='boot')return stop();
    write(by('launchStep'),'游戏加载失败');failed=true;paint();
  }
  function resource(ev){
    const node=ev.target;
    const css=node.tagName==='LINK'&&node.rel==='stylesheet';
    if(!css&&(node.tagName!=='SCRIPT'||!node.src))return;
    const name=new URL(css?node.href:node.src).pathname.split('/').pop();
    if(name==='web-update.js'||(plan.size&&!plan.has(name)))return;
    if(ev.type==='error')return fail();
    if(failed||loaded.has(name))return;
    loaded.add(name);last=now();
    for(const part of (node.dataset.parts||name).split(' '))parts.add(part);
    if(!plan.size&&window.XY_FILES){
      // Unpacked preview. By files.js, all blocking styles are known.
      for(const key of [...loaded,...window.XY_FILES.js,'start.js'])plan.add(key);
    }
    if(!plan.size||checks)return;
    const label=!parts.has('files.js')?'正在加载界面':!parts.has('atlas.js')?'载入观鸟地图':
      !parts.has('three.js')?'加载 3D 引擎':!parts.has('world.js')?'加载山林与湖岛':
      !parts.has('peers.js')?'准备摄影装备':'加载拍摄功能';
    step(loaded.size,plan.size+3,label);
  }
  function startup(completed,label){
    // game.js can enter init() before its own load event.
    if(plan.has('game.js'))loaded.add('game.js');
    checks=completed;
    step(loaded.size+checks,plan.size+3,label);
  }
  for(const type of ['load','error'])document.addEventListener(type,resource,true);
  step(0,1,'正在加载界面');
  function picker(){
    if(phase!=='boot')return;
    by('enterSite').parentElement.append(meter);
    shell.remove();paint();
  }
  function playable(){
    if(failed)return;
    for(const type of ['load','error'])document.removeEventListener(type,resource,true);
    clearInterval(timer);bar('launch',100);meter.remove();shell.remove();phase='idle';
    if(by('atlas').hidden)scene();
    else window.WebRelease?.show();
  }
  // Cache lookup, N files (measured together by bytes), decoding, scene
  // assembly and the first frame. Subsequent visits skip the download batch.
  function scene(){
    if(phase==='boot')return;
    clearInterval(timer);timer=setInterval(paint,500);
    phase='field';since=last=now();value=received=units=0;
    by('loading').querySelector('.loadBytes')?.setAttribute('hidden','');
    step(0,4,offline?'正在读取场景':'正在检查地图缓存');
  }
  function download(got,total,label,count){
    if(phase!=='field'||!total)return;
    if(got>received)last=now();
    received=got;units=count;
    const bytes=by('loading').querySelector('.loadBytes');
    if(bytes)bytes.hidden=false;
    step(1+units*got/total,units+4,got===total?'正在准备地图和鸟类':label);
  }
  function field(completed,label){
    if(phase!=='field')return;
    by('loading').querySelector('.loadBytes')?.setAttribute('hidden','');
    step(units+completed,units+4,label);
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
  return {picker,playable,scene,download,finish,startup,field,fail,stop,history,film};
})();

// Arm fullscreen before the account check, stylesheets and map picker.
window.FieldScreen=(()=>{
  const root=document.documentElement;
  const touch=()=>location.protocol!=='feather:'&&matchMedia('(pointer:coarse)').matches;
  const active=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  const standalone=()=>navigator.standalone||matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const request=root.requestFullscreen||root.webkitRequestFullscreen;
  const close=document.exitFullscreen||document.webkitExitFullscreen;
  const supported=!!request&&!!close&&(document.fullscreenEnabled??document.webkitFullscreenEnabled??true);
  let attempted=false,busy=false,landscape=false,paint;
  function sync(e){
    const on=active();
    // The first tap can open a picker dialog and request fullscreen together.
    // Restore the dialog above the fullscreen root without rebuilding its UI.
    if(on&&e){
      const modal=document.querySelector('dialog[open]');
      if(modal&&!modal.querySelector('#accountReceipt')){
        const focus=document.activeElement;
        modal.close();modal.showModal();
        if(modal.contains(focus))focus.focus({preventScroll:true});
      }
    }
    paint?.(on);
    if(on){attempted=true;disarm()}
    if(on&&touch()&&!landscape&&screen.orientation?.lock){
      landscape=true;
      try{
        Promise.resolve(screen.orientation.lock('landscape')).catch(()=>{});
      }catch{/* The portrait viewport still has a rotated game layout. */}
    }else if(!on&&landscape){
      landscape=false;
      try{screen.orientation?.unlock?.()}catch{}
    }
  }
  async function change(on,manual){
    if(busy||!supported||on===active())return;
    attempted=busy=true;disarm();
    try{
      if(on)await request.call(root,{navigationUI:'hide'});
      else await close.call(document);
    }catch{
      if(manual)toast('浏览器未允许切换全屏，可以继续拍摄');
    }finally{busy=false;sync()}
  }
  function disarm(){
    document.removeEventListener('click',firstTap,true);
    document.removeEventListener('pointerup',firstTap,true);
  }
  function enter(){
    if(attempted||!supported||!touch()||active()||standalone()||navigator.userActivation?.isActive===false)return;
    change(true,false);
  }
  function firstTap(e){
    if(!e.isTrusted)return;
    const target=e.target;
    if(target.closest('#fullscreen,#gyro,input,textarea,select,a'))return;
    // Wait for click on the picker so resizing cannot change the selected card.
    // The splash and the direct scene also accept a raw touch.
    if(e.type==='click'){
      if(!target.closest('#launch,#atlas,#loading,#whatsNew'))return;
    }else{
      if(e.pointerType!=='touch'||!e.isPrimary)return;
      if(!target.closest('#launch,#loading')&&
        !(window.XY_ENTERED&&target.closest('#camera')&&document.getElementById('atlas').hidden&&!target.closest('[aria-haspopup=dialog]')))return;
    }
    enter();
  }
  if(supported&&touch()&&!standalone()&&!active()){
    document.addEventListener('click',firstTap,true);
    document.addEventListener('pointerup',firstTap,true);
    // An early tap during this script's download may still be active.
    if(navigator.userActivation?.isActive)change(true,false);
    else navigator.permissions?.query({name:'fullscreen',allowWithoutGesture:true}).then(permission=>{
      if(permission.state==='granted'&&!attempted&&!standalone())change(true,false);
    }).catch(()=>{}); // Ordinary browsers require the first tap.
  }
  function init(render){paint=render;sync()}
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  return {enter,init,supported,toggle:()=>change(!active(),true)};
})();
