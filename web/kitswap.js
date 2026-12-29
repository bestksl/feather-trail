// Only the hand moves. Walking uses the existing foreground pass. In a
// finder, a cached rear view slides over the bottom edge of the frame.
const KitSwap=(()=>{
  const down=100,up=130;
  let current=null,dip=0,timer;
  const hand=document.createElement('img');
  hand.id='kitMotion';hand.alt='';hand.draggable=false;hand.hidden=true;
  const note=document.createElement('aside');
  note.id='kitNotice';note.hidden=true;note.setAttribute('role','status');
  note.setAttribute('aria-atomic','true');
  const title=document.createElement('b'),model=document.createElement('span'),lens=document.createElement('span');
  note.append(title,model,lens);
  function prepare(){
    if(!hand.isConnected)camera.append(hand,note);
    const {body,optic}=CameraKit.macro;
    const key=Shelf.asset(body,optic);
    if(hand.dataset.key!==key){hand.src=file(key);hand.dataset.key=key}
  }
  // The two field views use the same small selector and the same handoff.
  function picker(switchMacro,switchTele){
    const menu=document.createElement('div');
    menu.id='kitChoices';menu.setAttribute('role','group');menu.setAttribute('aria-label','选择装备');
    const options=[['tele','长焦套装','camera'],['macro','微距套装','butterfly'],['thermal','热成像','waves']];
    const anchors=[$('macroOpen'),$('microTele')];
    let anchor=null;
    const selected=()=>cam.heatKit?'thermal':Macro.active||FieldInsects.searching?'macro':'tele';
    function close(){
      if(!anchor)return;
      anchor.setAttribute('aria-expanded','false');
      camera.classList.remove('pickingKit');
      menu.remove();anchor=null;
    }
    function pick(id){
      const previous=selected();
      anchor.focus({preventScroll:true});close();
      if(id===previous||current)return;
      if(shooting){toast('照片保存中，请稍后换装');return}
      if(id==='thermal'&&!World.field.renderer.capabilities.isWebGL2){
        toast('热成像需要 WebGL 2');return;
      }
      if(id==='macro')return switchMacro();
      if(Macro.active)return switchTele(id==='thermal');
      run(false,()=>{
        if(hold||travel)releaseAll();
        if(FieldInsects.searching)FieldInsects.search(false);
        heat(id==='thermal');
      });
    }
    for(const [id,label,symbol] of options){
      const b=document.createElement('button');
      b.dataset.loadout=id;b.innerHTML=icon(symbol)+label;
      b.onclick=()=>pick(id);
      menu.append(b);
    }
    const inventory=document.createElement('div');
    inventory.id='kitInventory';
    menu.prepend(inventory);inventory.addEventListener('powerchange',listGear);
    function listGear(){
      const {first,spare,second,card,total}=CameraPower.summary();
      const rig=(label,{body,optic})=>'<div class="packRig"><b>'+label+'</b><span>'+body.mark+' '+body.model+'</span><span title="'+optic.name+'">'+optic.name.replace(/ (?:IS|VR|OSS|G OSS|DG|Di|USM)\b.*/,'')+'</span></div>';
      const cell=(n,charge,active)=>'<span class="packCell'+(active?' loaded':'')+'">'+n+
        '<i class="fvCell" style="--pack-level:'+Math.ceil(charge*4/CameraPower.capacity)*25+'%"></i>'+charge+'</span>';
      inventory.innerHTML=rig('A 长焦',CameraKit.longKit)+rig('B 微距',CameraKit.macro)+
        '<div class="packInfo"><span>电池 ×2</span>'+cell(1,first,!second)+cell(2,spare,second)+
        '<span>存储卡余 '+card+' 张</span><strong>可拍 '+total+' 张</strong></div>';
    }
    function open(el){
      if(anchor||current){close();return}
      if(dialog.open||(!ready&&!Macro.active))return;
      anchor=el;listGear();
      const id=selected();
      for(const b of menu.querySelectorAll('button')){
        b.classList.remove('hoverChoice');
        b.setAttribute('aria-pressed',String(id===b.dataset.loadout));
      }
      (Macro.active?$('microView'):camera).append(menu);
      const r=el.getBoundingClientRect();
      const {x,y}=position({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
      const gap=(turned?r.width:r.height)/2+8;
      const w=menu.offsetWidth,h=menu.offsetHeight;
      // Never place a choice under the thumb that opened the menu.
      const half=(turned?r.height:r.width)/2,side=touchDisplay.matches&&x-half-w>=16;
      menu.style.left=clamp(side?x-half-w-8:x+half-w,8,camera.clientWidth-w-8)+'px';
      const top=side?y-h+27:y+gap+h>camera.clientHeight-6?y-gap-h:y+gap;
      menu.style.top=clamp(top,5,camera.clientHeight-h-5)+'px';
      el.setAttribute('aria-expanded','true');camera.classList.add('pickingKit');
      menu.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
    for(const el of anchors){
      el.setAttribute('aria-expanded','false');
      // A tap leaves the choices open. Hold and slide to equip in one gesture.
      el.onpointerdown=e=>{
        if(e.button!==0||e.pointerType==='mouse')return;
        e.preventDefault();el.setPointerCapture(e.pointerId);open(el);
      };
      const pointed=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('#kitChoices button');
      el.onpointermove=e=>{
        if(anchor!==el||!el.hasPointerCapture(e.pointerId))return;
        const hit=pointed(e);
        for(const b of menu.querySelectorAll('button'))b.classList.toggle('hoverChoice',b===hit);
      };
      el.onpointerup=e=>{
        if(anchor!==el||!el.hasPointerCapture(e.pointerId))return;
        const hit=pointed(e);
        for(const b of menu.querySelectorAll('button'))b.classList.remove('hoverChoice');
        if(hit)pick(hit.dataset.loadout);
      };
      el.onpointercancel=close;
      el.oncontextmenu=e=>e.preventDefault();
      el.onclick=e=>{if(!e.detail||!e.pointerType||e.pointerType==='mouse')open(el)};
    }
    window.addEventListener('pointerdown',e=>{
      if(anchor&&!menu.contains(e.target)&&!anchor.contains(e.target))close();
    },true);
    window.addEventListener('keydown',e=>{
      if(!anchor)return;
      if(e.key==='Escape'){
        e.stopImmediatePropagation();e.preventDefault();anchor.focus({preventScroll:true});close();
      }else if(!['Tab','Enter',' '].includes(e.key))close();
      else if(e.key===' '&&menu.contains(e.target))e.stopImmediatePropagation();
    },true);
    window.addEventListener('resize',close);
    window.addEventListener('blur',close);
    menu.addEventListener('focusout',e=>{if(e.relatedTarget&&!menu.contains(e.relatedTarget)&&e.relatedTarget!==anchor)close()});
  }
  function heat(on){
    cam.heatKit=on;
    viewHeat(on);
    if(on){hideTips();dismissReceipt();toast('热成像 · 举镜拍摄，收镜继续找鸟')}
  }
  function viewHeat(on){
    cam.thermal=on;
    camera.classList.toggle('heatView',on);
    $('macroOpen').querySelector('span').textContent=on?'热成像':'装备';

  }
  function notify(macro){
    clearTimeout(timer);
    if(document.hidden||(!ready&&!Macro.active))return;
    const {body,optic}=macro?CameraKit.macro:CameraKit;
    title.textContent=macro?'微距套装':'长焦套装';
    model.textContent=body.mark+' '+body.model;
    lens.textContent=optic.name;
    note.hidden=false;
    timer=setTimeout(()=>{note.hidden=true},2300);
  }
  function run(intoMacro,change,done=()=>{},lowerLens){
    if(current)return;
    const fromMacro=Macro.active||FieldInsects.searching;
    const lower=lowerLens?240:down;
    const start=performance.now();
    let switched=false,frame;
    const carried=$('carried');
    note.hidden=true;
    function handoff(){
      if(switched)return;
      switched=true;
      if(intoMacro&&cam.heatKit)heat(false);
      change();
    }
    function finish(){
      if(current?.finish!==finish)return;
      cancelAnimationFrame(frame);
      try{handoff()}finally{
        dip=0;current=null;
        carried.style.removeProperty('--swap-drop');carried.style.removeProperty('--swap-fade');
        hand.hidden=true;hand.style.removeProperty('transform');hand.style.removeProperty('opacity');
        camera.classList.remove('exchanging');
        done();
        if(!cam.thermal&&intoMacro===(Macro.active||FieldInsects.searching))notify(intoMacro);
      }
    }
    function tick(now){
      if(current?.finish!==finish)return;
      const elapsed=Math.max(0,now-start);
      if(elapsed>=lower+up||document.hidden||reduced.matches){finish();return}
      if(elapsed>=lower&&!switched){
        try{handoff()}catch(error){finish();throw error}
      }
      const t=switched?1-(elapsed-lower)/up:elapsed/lower;
      dip=t*t*(3-2*t);
      if(!switched)lowerLens?.(dip);
      hand.hidden=!(switched?intoMacro:fromMacro);
      const drop=dip*105+'%',fade=String(Math.min(1,(1-dip)*4,dip*3));
      if(!hand.hidden){
        hand.style.transform='translateY('+drop+')';
        hand.style.opacity=Macro.active?fade:'1';
      }else if(hold){
        carried.style.setProperty('--swap-drop',drop);
        carried.style.setProperty('--swap-fade',fade);
      }
      frame=requestAnimationFrame(tick);
    }
    current={finish};camera.classList.add('exchanging');
    if(reduced.matches||document.hidden)finish();
    else tick(start);
  }
  function guard(e){
    if(!current||e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();e.stopImmediatePropagation();
  }
  for(const event of ['keydown','pointerdown','mousedown','click'])window.addEventListener(event,guard,true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)current?.finish()});
  window.addEventListener('pagehide',()=>current?.finish());
  return {run,prepare,notify,picker,heat,viewHeat,get busy(){return !!current},get dip(){return dip}};
})();
