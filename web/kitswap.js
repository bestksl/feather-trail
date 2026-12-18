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
  function notify(macro){
    clearTimeout(timer);
    if(document.hidden||(!ready&&!Macro.active))return;
    const {body,optic}=macro?CameraKit.macro:CameraKit;
    title.textContent=macro?'已切换到微距':'已切换到长焦';
    model.textContent=body.mark+' '+body.model;
    lens.textContent=optic.name;
    note.hidden=false;
    timer=setTimeout(()=>{note.hidden=true},2300);
  }
  function run(intoMacro,change,done=()=>{}){
    if(current)return;
    const fromMacro=Macro.active||FieldInsects.searching;
    const start=performance.now();
    let switched=false,frame;
    const carried=$('carried');
    note.hidden=true;
    function handoff(){
      if(switched)return;
      switched=true;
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
        if(intoMacro===(Macro.active||FieldInsects.searching))notify(intoMacro);
      }
    }
    function tick(now){
      if(current?.finish!==finish)return;
      const elapsed=Math.max(0,now-start);
      if(elapsed>=down+up||document.hidden||reduced.matches){finish();return}
      if(elapsed>=down&&!switched){
        try{handoff()}catch(error){finish();throw error}
      }
      const t=switched?1-(elapsed-down)/up:elapsed/down;
      dip=t*t*(3-2*t);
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
  return {run,prepare,notify,get busy(){return !!current},get dip(){return dip}};
})();
