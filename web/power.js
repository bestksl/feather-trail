// One photographer, two physical packs and one card shared by both bodies.
// A real shutter release costs power. Focusing, reviewing and exporting do not.
const CameraPower=(()=>{
  const capacity=200,cardSize=capacity*2;
  let slot,used=0,second=false,changing=false,timer,refresh;
  const left=()=>capacity*(second?2:1)-used;
  const remaining=()=>Math.min(cardSize-used,2*capacity-used);
  const bars=()=>Math.ceil(left()/(capacity/4));
  function persist(){
    try{sessionStorage.setItem(slot,JSON.stringify({used,second}))}catch{}
  }
  function init(onUpdate){
    slot=FieldAccount.key('field.pack');
    refresh=onUpdate;
    try{
      const snap=JSON.parse(sessionStorage.getItem(slot));
      if(Number.isInteger(snap?.used)&&snap.used>=0&&snap.used<=capacity*2){
        used=snap.used;
        second=used>capacity||used===capacity&&snap.second===true;
      }
    }catch{}
    for(const [parent,id] of [[camera,'swapBattery'],[$('microView'),'microBattery']]){
      const panel=document.createElement('div');
      panel.className='batteryPrompt';panel.hidden=true;
      panel.setAttribute('role','status');
      panel.innerHTML='<span></span><button type="button" id="'+id+'">换电池</button>';
      parent.append(panel);$(id).onclick=change;
    }
    paint();
  }
  function paint(){
    // The exact card count changes on every exposure. The inherited
    // battery gauge and the controls normally stay put for a whole burst.
    const n=bars(),pack=second?'2':'1';
    if(camera.dataset.bars!==String(n)){
      camera.style.setProperty('--pack-level',n*25+'%');
      camera.dataset.bars=String(n);
    }
    if(camera.dataset.pack!==pack)camera.dataset.pack=pack;
    const message=blockedReason(),powered=left()>0,noSwap=second||changing;
    for(const id of ['swapBattery','microBattery']){
      const button=$(id),panel=button.parentNode;
      if(panel.hidden!==powered)panel.hidden=powered;
      if(button.hidden!==noSwap)button.hidden=noSwap;
      if(panel.firstElementChild.textContent!==message)panel.firstElementChild.textContent=message;
    }
    const shutter=$('shutter'),micro=$('microShoot'),disabled=!canShoot(),locked=!hold||disabled;
    if(shutter.disabled!==locked)shutter.disabled=locked;
    if(micro.disabled!==disabled)micro.disabled=disabled;
    const display=$('packReadout');
    if(display){
      const pct=Math.ceil(100*left()/capacity);
      display.textContent=(second?2:1)+'/2  '+pct+'% · '+(cardSize===used?'卡已满':'卡余 '+(cardSize-used)+' 张');
      display.classList.toggle('low',pct<=15);
    }
    const meter=$('kitInventory');
    if(meter)meter.dispatchEvent(new Event('powerchange'));
    refresh();
  }
  function blockedReason(){
    if(changing)return '正在更换电池…';
    if(used>=cardSize)return '存储卡已满 · 请从设置退出到首页补给';
    if(!left())return '电池 1 已耗尽 · 请换电池'+(matchMedia('(pointer:coarse)').matches?'':'（E）');
    return '';
  }
  function canShoot(notify=false){
    if(left()>0&&!changing)return true;
    if(notify)toast(blockedReason());
    return false;
  }
  function spend(){
    if(!canShoot())return false;
    used++;persist();paint();
    return true;
  }
  function change(){
    if(dialog.open)return;
    if(left()){toast('当前电池还可拍 '+left()+' 张，用完后再换');return}
    if(second||changing){toast(blockedReason());return}
    changing=true;paint();
    timer=setTimeout(()=>{
      changing=false;second=true;persist();paint();
      if(ready&&!dialog.open)toast('已换上电池 2 · 可拍 '+capacity+' 张');
    },1200);
  }
  function reset(){
    clearTimeout(timer);used=0;second=changing=false;persist();paint();
  }
  function summary(){
    const first=second?0:left(),spare=second?left():capacity;
    return {first,spare,second,used,card:cardSize-used,total:remaining()};
  }
  return {init,blockedReason,canShoot,spend,change,reset,summary,get left(){return left()},get capacity(){return capacity},get bars(){return bars()}};
})();
