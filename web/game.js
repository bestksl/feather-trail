'use strict';
const $=id=>document.getElementById(id);
const {birds,habitats,cam,clamp,file}=World, audio=BirdSound, db=BirdAlbum;
const dialog=$('dialog'), canvas=$('scene');
const store={
  get(key,fallback){try{return localStorage.getItem(FieldAccount.key(key))??fallback}catch{return fallback}},
  set(key,value){try{localStorage.setItem(FieldAccount.key(key),value);return true}catch{return false}}
};
let journal={},photos=[],target=0,group=[],ready=false,shooting=false,clock=0;
let lock=null,acquire=null,progress=0,frameTime=0,savedToast;
let volume=store.get('volume','on')==='on',placeTicket=0;
const pointers=new Map(),keys=new Set(),shiftKeys=new Set();
function clearFieldKeys(){keys.clear();shiftKeys.clear()}
const residents=i=>Wildlife.lineup(i,Atlas.season).map(id=>birds[id]);
const lakeRecords=new Set(),mountainRecords=new Set(),islandRecords=new Set();
function restoreSites(){
  Backup.restoreSites();
  const restore=(key,set)=>{
    if(store.get(key+'Collection','0')!==String(db.collection))return;
    for(const id of store.get(key,'').split(',').filter(Boolean))set.add(Number(id));
  };
  restore('lakeBirds',lakeRecords);restore('mountainBirds',mountainRecords);restore('islandBirds',islandRecords);
  for(const p of photos)if(p.bird!=null&&!p.guest&&db.belongs(p)){
    if(p.place===3)lakeRecords.add(p.bird);
    if(p.place===4||p.place===5)mountainRecords.add(p.bird);
    if(p.place===6)islandRecords.add(p.bird);
  }
}
function persistSites(press){
  // These sets can only grow during a shutter press. Flush on the first
  // photo and every new site record, and retry a failed storage write.
  const total=lakeRecords.size+mountainRecords.size+islandRecords.size;
  if(press?.savedSites===total)return;
  let saved=true;
  for(const [key,ids] of [['lakeBirds',lakeRecords],['mountainBirds',mountainRecords],['islandBirds',islandRecords]]){
    if(!store.set(key,[...ids].join(',')))saved=false;
    if(!store.set(key+'Collection',String(db.collection)))saved=false;
  }
  if(saved&&press)press.savedSites=total;
}
const recorded=(i,b)=>i===3?lakeRecords.has(b.id):i===6?islandRecords.has(b.id):i===4||i===5?mountainRecords.has(b.id):!!journal[b.id];
// A passing flock shares the sparrow's guide entry with orchard residents.
// Keep the site's total stable even on an outing when the flock didn't land.
const trailVisitor=(i,id)=>id===4&&(i===0||i===2||i===3||i===6);
const belongsHere=(i,b)=>i===4&&Wildlife.grove(b.id)?true:b.id<30?Wildlife.residents[i].includes(b.id)||trailVisitor(i,b.id):(i===7&&(b.id===174||b.id===160))||i===4&&b.id===160||Wildlife.visits(i,b.id);
const localBirds=i=>birds.filter(b=>belongsHere(i,b));
// Pick a playable home for legacy records without rewriting the site stored
// in the original photo. The active area's own list takes precedence.
const guidePlace=b=>b.place||[4,8,5,...Atlas.otherRegions].find(i=>belongsHere(i,b));
const count=i=>localBirds(i).filter(b=>recorded(i,b)).length;
const anyCount=()=>birds.filter(b=>journal[b.id]).length;
const residentGoal=i=>residents(i).find(b=>!recorded(i,b))?.id;
// True for the special birds that are not handed out by Encounters (soaring
// raptors, the Shushan grove flock, Heng's foraging flock) — those keep their
// own clue/守候 flows instead of being auto-targeted.
const specialTarget=(i,b)=>i===4&&((typeof Soaring!=='undefined'&&Soaring.ids().includes(b.id))||Wildlife.grove(b.id))||
  i===7&&((typeof Soaring!=='undefined'&&Soaring.ids().includes(b.id))||World.foragingVisitors.includes(b.id));
const targetable=(i,b)=>(b.id>=30||Wildlife.rotatingPitta(i,b.id))&&!specialTarget(i,b)&&(i<4||i===6||Wildlife.present(b.id,Atlas.season));
// After the residents are done, keep handing out the next missing local
// visitor from the whole map's pool (not only the three currently loaded
// actors). requestTarget() then turns it into an Encounters.wait() target, so
// the documented "arrives within N rounds" guarantee never goes to sleep.
const pending=i=>{
  const rg=residentGoal(i);if(rg!=null)return rg;
  const gate=Encounters.atGate?.();
  return localBirds(i).filter(b=>!recorded(i,b)&&targetable(i,b)&&(!gate||(b.tier??0)<2))
    .sort((a,b)=>(a.tier??0)-(b.tier??0)||a.id-b.id)[0]?.id;
};
const validImage=s=>typeof s==='string' && /^data:image\/jpeg;base64,[a-zA-Z0-9+\/=]+$/.test(s)?s:'';
const fstop=()=>'F'+CameraKit.aperture(tele);
const speed=()=>Pursuit.shutterRate?'1/'+Pursuit.shutterRate:habitats[cam.place][3];
const iso=()=>{
  const f=CameraKit.aperture(tele);
  const base=habitats[cam.place][4];
  // Use the same exposure for the finder, motion integration and album.
  const ratio=Pursuit.shutterRate?Pursuit.shutterRate/Number(habitats[cam.place][3].slice(2)):1;
  const value=base*ratio*(f/5.6)**2;
  return [100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400].reduce((a,b)=>
    Math.abs(a-value)<=Math.abs(b-value)?a:b);
};
function toast(msg,delay=2400){
  if(touchDisplay.matches)$('observe').hidden=true;
  if(touchDisplay.matches&&hold){
    $('onboard').hidden=true;
    if(!$('receipt').hidden)dismissReceipt();
  }
  clearTimeout(savedToast);$('toast').textContent=msg;$('toast').hidden=false;
  savedToast=setTimeout(()=>$('toast').hidden=true,delay);
}
function hideTips(){
  $('observe').hidden=true;
  $('onboard').hidden=true;
  $('toast').hidden=true;
}
function updateGoal(){
  const portrait=$('goalImage'),src=file(target);
  if(portrait.getAttribute('src')!==src)portrait.src=src;
  setLine($('goalName'),birds[target].name);
  const waiting=(target>=30||Wildlife.rotatingPitta(cam.place,target))&&!Wildlife.ids().includes(target)&&!World.foragingVisitors.includes(target)&&!(cam.place===4&&Wildlife.grove(target));
  const watch=waiting?Encounters.state?.():null;
  setLine($('goalTitle'),!waiting?(recorded(cam.place,birds[target])?'再拍挑战':'拍摄目标'):watch&&watch.watch===target&&watch.limit?'守候中 · '+Math.min(watch.misses+1,watch.limit)+'/'+watch.limit+' 轮':'正在守候');
  setLine($('count'),anyCount()+' / '+birds.length);
  setLine($('placeName'),habitats[cam.place][0]+(Atlas.seasonal(cam.place)&&!touchDisplay.matches?' · '+Atlas.caption[cam.season]:''));
  setLine($('total'),String(photos.length));
  // A burst updates the newest thumbnail up to 15 times a second. Keep
  // the same image node instead of parsing the whole JPEG as HTML.
  const stack=document.querySelector('.stack'),cover=stack.querySelector('img');
  if(photos.length){
    const thumbnail=validImage(photos[0].thumb);
    if(cover){
      if(cover.getAttribute('src')!==thumbnail)cover.src=thumbnail;
    }else{
      const image=new Image();image.alt='';image.src=thumbnail;
      stack.replaceChildren(image);
    }
  }else if(cover)stack.innerHTML=icon('image');
}
const camera=$('camera');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// Use a single landscape coordinate system, even when the OS keeps a portrait viewport.
// The Electron shell always uses keyboard and mouse, including on hybrid PCs.
const desktopApp=location.protocol==='feather:';
camera.classList.toggle('desktopApp',desktopApp);
const touchDisplay=matchMedia(desktopApp?'not all':'(pointer:coarse)');
if(touchDisplay.matches){
  $('scene').setAttribute('aria-label','左摇杆移动，右手滑动转向，点举镜对焦，轻点快门拍摄，长按连拍');
  $('shutter').title='轻点拍摄，按住连拍，松开停止';
  $('af').title='轻点举镜或收镜';
}
const root=document.documentElement;
let turned=false,turnedBounds=null;
function orient(){
  const next=touchDisplay.matches&&innerHeight>innerWidth;
  const changed=turned!==next;
  turned=next;
  root.classList.toggle('turned',turned);
  return changed;
}
orient();
function position(e){
  if(!turned)return {x:e.clientX,y:e.clientY};
  // A rotated playfield has one origin for both thumbs. Re-measure after a
  // viewport change, not after each HUD write during a swipe or a pinch.
  const box=turnedBounds??=camera.getBoundingClientRect();
  return {x:e.clientY-box.top,y:box.right-e.clientX};
}
function vector(x,y){return turned?{x:y,y:-x}:{x,y}}
const defaultLens=()=>clamp(Math.round(375*Math.min(1,canvas.clientWidth/canvas.clientHeight)/10)*10,220,480);
let tele=defaultLens(),hold=null,travel=null,focusTime=0,lastCapture=-Infinity;
let toggleHintShown=false,pinchLens=null;
let lastMouse=null,receiptTimeout,moveRate=0,holdTimer,panDistance=0;
const grip=$('af');
let gyroGain=store.get('gyroGain','standard');
if(!['off','standard','sensitive'].includes(gyroGain))gyroGain='standard';
function gyroState(message){
  $('gyro').setAttribute('aria-pressed',String(PanGyro.active));
  $('gyro').setAttribute('aria-busy',String(PanGyro.pending));
  $('gyro').querySelector('span').textContent=PanGyro.pending?'连接中':'陀螺仪';
  $('gyro').title=PanGyro.active?'关闭陀螺仪':PanGyro.pending?'取消开启陀螺仪':'开启陀螺仪';
  $('gyro').setAttribute('aria-label',$('gyro').title);
  gyroRest.hidden=!PanGyro.active;
  if(!PanGyro.active)releaseRest();
  if(message)toast(message);
}
// Permission APIs on iOS require a user gesture. Ask on the departure tap,
// before the fullscreen transition consumes that activation.
let triedGyro=false;
function defaultGyro(gesture=false){
  if(triedGyro||desktopApp||!touchDisplay.matches||!window.DeviceOrientationEvent||
     !window.isSecureContext||store.get('gyroEnabled','on')==='off')return;
  if(!gesture&&typeof DeviceOrientationEvent.requestPermission==='function')return;
  triedGyro=true;
  PanGyro.toggle(()=>gyroState());gyroState();
}
document.addEventListener('click',e=>{
  if(e.isTrusted&&e.target.closest('#startGame,#returnSite'))defaultGyro(true);
},true);
document.addEventListener('touchend',e=>{
  if(ready&&!dialog.open&&e.target.closest('#scene,#stick,#af'))defaultGyro(true);
},{capture:true,passive:true});
$('gyro').onclick=()=>{
  if(!ready||dialog.open)return;
  triedGyro=true;
  store.set('gyroEnabled',PanGyro.active||PanGyro.pending?'off':'on');
  PanGyro.toggle(gyroState);
  gyroState();
};
function motionInput(dt){
  if(cam.ride||!PanGyro.active)return;
  // Extra horizontal gain is for looking around, never for aiming the lens.
  const {yaw,pitch}=PanGyro.read(dt,turned,hold||travel||Scouting.active?'off':gyroGain);
  if(!yaw&&!pitch)return;
  // Long lenses need finer hand control. A faster intentional sweep keeps
  // enough range to follow a bird. Touch drags remain available throughout.
  const gain=Scouting.active?.35:hold?clamp(Math.sqrt(200/tele)*.62+Math.min(.28,Math.hypot(yaw,pitch)/dt*.65),.3,.9):1;
  // Reject sensor jitter while the handset is resting.
  if(Math.hypot(yaw,pitch)>.022*dt)CallTrail.activity();
  nudge(-yaw*gain*World.scale(),pitch*gain*World.scale(),true);
}
function gripState(up){
  grip.setAttribute('aria-pressed',String(up));
  // Accept a held thumb during the lift. Pursuit waits for the seated view.
  $('shutter').disabled=!up||!CameraPower.canShoot();
  // Do not turn a held pan into an unintended step when lowering.
  for(const arrow of arrows)keys.delete(arrow);
  const label=cam.bio?(up?'返回':'图传'):up?'收镜':'举镜';
  grip.setAttribute('aria-label',label);grip.title=label;
  grip.querySelector('span').textContent=label;
  grip.querySelector('i').innerHTML=icon(up?'down':cam.bio?'feed':'camera');
}
// The held camera is drawn in a separate foreground pass, after the sensor.
const rig={vx:0,vy:0,free:false,duck:false};
const centerDot=$('centerDot'),roam=$('roam');
const walkKeys={a:'left',d:'right',w:'up',s:'down'};
const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
const walking=(direction,arrow)=>Number(keys.has(direction)||(!hold&&keys.has(arrow)));
const mouseRates={fine:.65,standard:1,fast:1.45};
const touchRates={fine:.72,standard:1,fast:1.35};
let touchGain=store.get('touchGain','standard');
if(!Object.hasOwn(touchRates,touchGain))touchGain='standard';
let haptic=store.get('haptic','on')==='on'?'on':'off';
function tripShutter(){
  CallTrail.activity();audio.shutter();
  if(!touchDisplay.matches||reduced.matches||haptic==='off'||!navigator.vibrate)return;
  try{navigator.vibrate(12)}catch{/* Some browsers block vibration. */}
}
let mouseGain=store.get('mouseGain','standard'),wantLock=false;
if(!Object.hasOwn(mouseRates,mouseGain))mouseGain='standard';
function stopScan(){
  rig.vx=rig.vy=0;
  rig.duck=false;
}
function updateRig(dt){
  const effort=Math.hypot(rig.vx,rig.vy);
  const pace=cam.blocked?0:Math.min(1,effort)*(keys.has('slow')?.39:1)*(1-.44*cam.stance);
  Handheld.step(dt,pace,rig.duck);
}
// Locked input has no screen cursor. Keep angular travel independent of
// window size, event frequency and DPR, then scale it by the view's zoom.
// When a cursor is visible the unlocked finder instead tracks CSS pixels.
function mouseLook(dx,dy){
  if(!dx&&!dy)return;
  const mm=travel?.mm??cam.mm;
  const wideRate=.08*Math.PI/180;
  const gain=rig.free?wideRate*World.scale()*World.wide/mm:.94*cam.mm/mm;
  const rate=gain*mouseRates[mouseGain]*(hold&&keys.has('slow')?.45:1);
  nudge(-dx*rate,-dy*rate);
}
function exitRoam(){
  wantLock=false;
  if(document.pointerLockElement===canvas)document.exitPointerLock();
}
function lockUnavailable(){
  if(!wantLock)return;
  wantLock=false;
  toast('浏览器未允许锁定鼠标，按住左键拖动画面也能观察');
}
async function toggleRoam(){
  if(!ready||dialog.open||FieldMap.visible)return;
  if(rig.free||wantLock){exitRoam();return}
  if(hold||travel||Scouting.active)return;
  wantLock=true;
  try{await canvas.requestPointerLock()}
  catch{lockUnavailable()}
}
roam.hidden=!canvas.requestPointerLock;
roam.onclick=toggleRoam;
const lookPrompt=canvas.requestPointerLock?'单击环视 · Esc 释放 · ? 帮助':'左键拖动观察 · ? 帮助';
$('lookLabel').textContent=lookPrompt;
document.addEventListener('pointerlockchange',()=>{
  const locked=document.pointerLockElement===canvas;
  if(locked&&(!wantLock||!ready||dialog.open||document.hidden)){exitRoam();return}
  if(locked===rig.free)return;
  rig.free=locked;wantLock=locked;
  camera.classList.toggle('roaming',locked);
  centerDot.hidden=!locked;
  $('lookLabel').textContent=locked?'Esc 释放鼠标':lookPrompt;
  roam.setAttribute('aria-pressed',String(locked));
  if(locked){
    pointers.delete('mouse');lastMouse=null;rig.duck=false;
    hideTips();toast('鼠标环视 · 右键举镜 · Esc 释放鼠标',2200);
  }else{
    releaseAll();
    if(ready&&!dialog.open&&!FieldMap.visible&&!document.hidden)toast('鼠标已释放 · 单击画面或按 V 继续环视',1750);
  }
});
document.addEventListener('pointerlockerror',lockUnavailable);
canvas.addEventListener('mouseleave',()=>{
  if(!rig.free){rig.duck=false;lastMouse=null}
});
const sectors=['正前方','右前方','右侧','右后方','正后方','左后方','左侧','左前方'];
let lastSinger=null,chosenSpecies=null;
function showCall(id,key){
  if(!volume||!ready||dialog.open||document.hidden)return;
  lastSinger={id,key:key??id};
  CallTrail.heard(id,key,audio.record(id)?.duration||0);
  drawOptions();
}
function selectSong(){
  if(volume&&ready&&!dialog.open)return CallTrail.singer(group,audio.record,lastSinger);
}
function fieldSoundAt(x,y,z,voice=false){
  const {az,range}=World.bearing(x,y,z);
  return {pan:Math.sin(az),level:(voice?7.4/Math.hypot(range,12):clamp(8/(range+5),.08,.91))*(.83+.17*Math.cos(az))};
}
function environmentalSound(type,id,x,y,z,key=null){
  const {pan,level}=fieldSoundAt(x,y,z,type!=='wings');
  if(type==='wings'){
    World.stir?.(x,y,z,clock,true);
    audio.takeoff(Wildlife.flightModel(id),pan,level);
  }
  else if(ready&&!dialog.open){
    const ticket=placeTicket;
    const source={id,key:key??id},singer=()=>CallTrail.find(group,source);
    // Recheck the exact bird after async audio loading, including a move
    // to another gate on this same map.
    const valid=()=>{
      const b=singer();
      return volume&&ready&&!dialog.open&&ticket===placeTicket&&CallTrail.local(b)&&CallTrail.settled(b);
    };
    if(!valid())return;
    audio.call(id,pan,level*.35,{ambient:true,started:()=>showCall(id,key),valid,
      spatial:()=>{
        // Stay with the individual that sang, even if the player selects another one.
        const b=singer();
        if(!CallTrail.local(b))return {pan:0,volume:0};
        const {pan,level}=fieldSoundAt(b.x,b.y,b.z,true);
        return {pan,volume:level*.35};
      }});
  }
}
const stick=$('stick'),pad={id:null,x:0,y:0,box:null,aiming:false,stanceBox:null,latched:false,trail:[]};
// Independent pointer capture lets either thumb keep moving while the other
// one returns the phone to neutral or raises the lens.
function fieldButton(id,label,shape){
  stick.insertAdjacentHTML('afterend','<button type="button" class="fieldMotion" id="'+id+'">'+
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+shape+
    '</svg><span>'+label+'</span></button>');
  return $(id);
}
// Side-on silhouettes keep the cap, pack and bent limbs legible at thumb size.
const cap=(x,y)=>'<g fill="currentColor" stroke="none" transform="translate('+x+' '+y+')">'+
  '<circle r="3.35"/><path d="M-3.45-.4a3.5 3.5 0 0 1 6.8-1L5.8-.6Q6 .1 5 .2L-3.4.4Z"/></g>';
const crouchShape=cap(20,6.6)+
  '<path stroke-width="6.4" d="m16 12-6.2 7.2"/>'+
  '<path stroke-width="3.25" d="m16.4 12.8 3.2 5.1 7-.7M10 19l9.4 1.2 2.6 7.4h3M10 19l-5 6 7 1.7-1 2"/>'+
  '<path stroke-width="3.8" d="m10.5 9.4-4.2 5"/>';
const standShape=cap(15,4.6)+
  '<path stroke-width="6.5" d="M14 11.7 13.5 18"/>'+
  '<path stroke-width="3.4" d="m14 12 4 5 5-2.4M13.5 18l5.8 3 1.6 7h2.5M13 18l-3 6-4 4h3"/>'+
  '<path stroke-width="3.7" d="m8 10-.7 6"/>';
const jumpShape=cap(18.4,5)+
  '<path stroke-width="6.3" d="m15.2 11.3-3.5 7.5"/>'+
  '<path stroke-width="3.3" d="m16.5 11.5 6.4-.3 4.7-6.6M14.4 11 8 11.5 3.7 16M12 19l9-2.3 2 7.6h3M12 19l-1 6-7 3-.8-2.4"/>';
const crouch=fieldButton('crouch','下蹲',crouchShape);
const jump=fieldButton('jump','跳跃',jumpShape);
for(const button of [jump,crouch])button.firstElementChild.setAttribute('viewBox','0 0 32 32');
jump.title='点按跳跃，或从摇杆向上推过外圈';
jump.insertAdjacentHTML('beforeend','<svg class="jumpMeter" viewBox="0 0 52 52" aria-hidden="true">'+
  '<circle cx="26" cy="26" r="24.5" pathLength="100" stroke-dasharray="100" transform="rotate(-90 26 26)"/></svg>');
const jumpStart=.38,jumpTrigger=.70;
function primeJump(reach){
  const active=reach>jumpStart&&!cam.jumpTime;
  jump.classList.toggle('primed',active);
  if(active)jump.style.setProperty('--jump-left',Math.round(100*Math.max(0,(jumpTrigger-reach)/(jumpTrigger-jumpStart))));
}

// A second thumb on the jump button gets no compatibility click while
// the first touch is captured by the movement stick.
jump.onpointerdown=e=>{
  if((cam.place===4||cam.place===5)&&e.pointerType==='touch'&&!e.isPrimary&&pad.id!==null){
    e.preventDefault();jump.click();
  }
};
jump.onclick=()=>{
  if(!ready||dialog.open||cam.ride||cam.aboard||cam.bio||travel||cam.jumpTime>0)return;
  if(cam.crouched){cam.crouched=false;syncStance()}
  cam.jumpTime=.62;primeJump(0);jump.classList.add('airborne');clearFocus();
};
const gyroRest=fieldButton('gyroRest','回正','<circle cx="12" cy="12" r="7.4"/><path d="M2 12h5m10 0h5M12 2v5m0 10v5"/><circle cx="12" cy="12" r="1"/>');
gyroRest.hidden=true;gyroRest.title='按住回正，松开继续转动';
let restPointer=null,ctrlAlone=false;
function releaseRest(e){
  if(restPointer===null||(e&&e.pointerId!==restPointer))return;
  restPointer=null;gyroRest.setAttribute('aria-pressed','false');
  PanGyro.clutch(false);
}
gyroRest.onpointerdown=e=>{
  if(!ready||dialog.open||!PanGyro.active||restPointer!==null)return;
  e.preventDefault();restPointer=e.pointerId;gyroRest.setPointerCapture(e.pointerId);
  PanGyro.clutch(true);gyroRest.setAttribute('aria-pressed','true');
};
gyroRest.onlostpointercapture=gyroRest.onpointercancel=gyroRest.onpointerup=releaseRest;
function syncStance(){
  crouch.setAttribute('aria-pressed',String(cam.crouched));
  const action=cam.crouched?'起身':'下蹲';
  crouch.firstElementChild.innerHTML=cam.crouched?standShape:crouchShape;
  crouch.querySelector('span').textContent=action;
  crouch.title='点按或从摇杆滑到这里'+action;
  stick.setAttribute('aria-label','移动摇杆，向上越过外圈跳跃，拖到「'+action+'」切换姿态');
}
syncStance();
function toggleCrouch(){
  if(!ready||dialog.open||travel||cam.ride||cam.aboard||cam.bio||cam.jumpTime>0)return;
  cam.crouched=!cam.crouched;syncStance();clearFocus();
  if(!hold&&!touchDisplay.matches)toast(cam.crouched?'已下蹲 · 惊飞距离减半':'已起身',cam.crouched?1650:900);
}
let lastWarning=-Infinity,lastFlush=-Infinity;
function approachHint(level,id){
  if(hold||travel||cam.ride||cam.aboard||cam.bio||Scouting.active||!$('receipt').hidden||
     !group.some(b=>b.id===id&&b.visible))return;
  const now=performance.now();
  const tip=touchDisplay.matches?'点「下蹲」':'轻按 Ctrl 蹲下';
  if(level===1){
    if(cam.crouched||now-lastWarning<24000||now-lastFlush<10000||!$('toast').hidden)return;
    lastWarning=now;
    toast(touchDisplay.matches?'再近会惊飞，先下蹲':'再近会惊飞 · '+tip+'可再靠近一半',2000);
  }else if(now-lastFlush>6500&&($('toast').hidden||now-lastWarning<2300)){
    lastFlush=now;
    toast(birds[id].name+(touchDisplay.matches?'受惊飞走了':'受惊飞走了 · '+(cam.crouched?'停下等它落稳':'下次先'+tip)),2000);
  }
}
crouch.onclick=toggleCrouch;
function resetStick(){
  pad.id=pad.box=null;pad.x=pad.y=0;stick.firstElementChild.style.transform='';
  stick.classList.remove('slow','engaged');
  pad.jumped=false;primeJump(0);
  pad.stanceBox=null;pad.latched=false;pad.trail.length=0;
  crouch.classList.remove('nearStick','stickHit');
}
// The thumb stays captured by the stick. Enter the actual button once,
// then return inside the stick to re-arm. All hit testing uses screen
// coordinates, so a portrait lock and landscape use the same path.
function slideStance(e,distance){
  const box=pad.stanceBox;
  if(!box?.width||cam.ride||cam.aboard||dialog.open||!ready)return false;
  if(pad.latched){
    if(distance>pad.box.width*.46)return true;
    pad.latched=false;pad.trail.length=0;crouch.classList.remove('stickHit');
  }
  const gap=Math.hypot(e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2)-box.width/2;
  crouch.classList.toggle('nearStick',gap>0&&gap<18);
  // Leave full diagonal movement inside the pad untouched. When the thumb
  // crosses the button, keep the walk from just before that short detour.
  const path=pad.trail;
  while(path.length>1&&path[1].time<=e.timeStamp-95)path.shift();
  if(gap<=0&&!travel&&distance>pad.box.width*.5){
    const before=path[0];
    pad.x=before?.x??0;pad.y=before?.y??0;
    pad.latched=true;path.length=0;
    stick.classList.remove('slow');
    stick.firstElementChild.style.transform='translate('+pad.x*pad.box.width*.34+'px,'+pad.y*pad.box.height*.34+'px)';
    crouch.classList.add('stickHit');
    toggleCrouch();
    return true;
  }
  return false;
}
function steer(e){
  if(pad.id!==e.pointerId)return;
  // Cache hit areas for the gesture and remeasure after a layout change.
  const aiming=camera.classList.contains('aiming');
  if(!pad.box||pad.aiming!==aiming){
    pad.box=stick.getBoundingClientRect();pad.aiming=aiming;
    pad.stanceBox=e.pointerType!=='mouse'&&!cam.ride&&!cam.aboard&&!cam.bio?crouch.getBoundingClientRect():null;
  }
  const box=pad.box,r=box.width*.34;
  const {x,y}=vector(e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2);
  const distance=Math.hypot(x,y),k=Math.max(r,distance);
  if(slideStance(e,distance)){primeJump(0);return}
  const amount=cam.ride?(distance<.09*r?0:distance/k*(.6+.4*distance/k)):Handling.stick(distance/r);
  stick.classList.toggle('slow',amount>0&&distance<.55*r);
  pad.x=x/Math.max(.001,distance)*amount;pad.y=y/Math.max(.001,distance)*amount;
  // Movement saturates at .34 diameters. A distinct upward overtravel
  // crosses the jump marker once, without giving up pointer capture.
  if(pad.stanceBox&&e.type==='pointermove'){
    const reach=-y/box.width,forward=Math.abs(x)<-y*.75;
    if(reach<.46)pad.jumped=false;
    primeJump(forward&&!pad.jumped&&!travel&&!cam.bio?reach:0);
    if(forward&&reach>=jumpTrigger&&!pad.jumped&&!travel&&!cam.ride&&!cam.aboard&&!cam.bio){
      pad.jumped=true;
      jump.click();
    }
  }
  if(pad.stanceBox)pad.trail.push({time:e.timeStamp,x:pad.x,y:pad.y});
  // The handle stays under the thumb even at the slow end of the curve.
  stick.firstElementChild.style.transform='translate('+x/k*r+'px,'+y/k*r+'px)';
}
stick.onpointerdown=e=>{
  if(desktopApp||!ready||dialog.open||pad.id!==null||e.button!==0)return;
  // The other thumb may already be resting on the scene. Reserve that
  // gesture for looking around even if the walking thumb lifts first.
  clearTimeout(holdTimer);
  e.preventDefault();pad.id=e.pointerId;stick.setPointerCapture(pad.id);stick.classList.add('engaged');steer(e);
};
stick.onpointermove=steer;
stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{
  if(pad.id!==e.pointerId)return;
  if(e.type==='pointerup'&&!pad.latched&&pad.stanceBox)steer(e);
  resetStick();
};

function third(){
  if(!hold||travel||dialog.open||cam.bio||CameraKit.mode==='dot')return;
  cam.focusThird=cam.focusThird===-1?1:cam.focusThird===1?0:-1;
  clearFocus();lens();
}
$('third').onclick=third;
$('fstop').onclick=CameraKit.cycleAperture;
function lens(){
  if(cam.bio){BioCam.zoom();return}
  if(CameraKit.mode==='dot')cam.focusThird=0;
  const dot=CameraKit.mode==='dot';
  if($('third').hidden!==dot)$('third').hidden=dot;
  setLine($('third'),cam.focusThird===1?'右侧':cam.focusThird===-1?'左侧':'中央');
  const mm=$('mm').firstChild;
  if(mm.data!==String(tele))mm.data=String(tele);
  $('zoomSlider').value=tele;
  setLine($('primeStop'),fstop());
  const {near,far}=CameraKit.optic;
  const fraction=clamp((tele-near)/Math.max(1,far-near),0,1);
  $('finderGlass').style.setProperty('--dial',(fraction*90).toFixed(2)+'deg');
  document.querySelector('.zoom').style.setProperty('--level',fraction*100+'%');
  Finder.update();
  setLine($('speed'),speed());setLine($('iso'),'ISO '+iso());setLine($('fstop'),fstop());
}
let raised=0;
// Downloads and decoding may overlap a lift. Defer nonessential main-thread
// work until the hands have settled, including quick reversals.
async function afterLift(){
  while(ready&&travel)await new Promise(requestAnimationFrame);
}
function travelTo(mm,yaw,pitch){
  const end=hold?1:0;
  const weight=clamp(.92+CameraKit.optic.weight/18000,.94,1.18);
  const ms=hold?250:210;
  const duration=reduced.matches||KitSwap.busy?0:Math.abs(end-raised)*ms*weight;
  const dot=CameraKit.mode==='dot';
  travel={start:performance.now(),duration,from:raised,end,dot,initial:Handheld.phase(raised,dot),
    fromYaw:cam.yaw,fromPitch:cam.pitch,fromMM:cam.mm,yaw,pitch,mm};
  animateLift(travel.start);
}
function animateLift(now){
  if(!travel)return;
  const {start,duration,from,end,dot}=travel;
  const t=duration?clamp((now-start)/duration,0,1):1;
  raised=from+(end-from)*t;
  // Finish bringing the view to the intended direction before magnifying.
  // The steering is still the player's; no bird position is sampled here.
  const view=Handheld.phase(raised,dot);
  const first=travel.initial;
  const fraction=(value,base)=>end===base?t:(value-base)/(end-base);
  const smooth=t*t*(3-2*t);
  const k=cam.bio?smooth:fraction(view.pan,first.pan),zoomT=cam.bio?smooth:fraction(view.zoom,first.zoom);
  cam.mm=travel.fromMM*Math.pow(travel.mm/travel.fromMM,zoomT);
  cam.frame=cam.bio||dot?1:1-(1-World.finderFrame)*view.zoom;
  cam.yaw=travel.fromYaw+World.angle(travel.yaw-travel.fromYaw)*k;
  cam.pitch=travel.fromPitch+(travel.pitch-travel.fromPitch)*k;
  World.project();
  camera.classList.toggle('lifting',t<1);
  if(!cam.bio)Finder.travel(view);
  camera.classList.toggle('aiming',!!hold||raised>.51);
  if(t>=1){
    travel=null;
    if(!hold&&cam.heatKit)KitSwap.viewHeat(true);
    lens();
  }
}
function lift(type,x=cam.w/2,y=cam.h/2,id=null,restore=null){
  if(cam.ride)return;
  if(!ready||dialog.open||hold||document.hidden||!Endurance.canAim())return;
  if(type==='key'||type==='toggle')focusScene();
  if(FieldInsects.searching){
    if(rig.free||type==='key'||type==='toggle'){x=cam.w/2;y=cam.h/2}
    // The macro prime can focus to infinity. A missed insect still raises
    // the actual camera, with the wide field of the selected B lens.
    if(FieldInsects.target(x,y)){Macro.switchToMacro({x,y});return}
  }
  CallTrail.activity();
  if(cam.thermal)KitSwap.viewHeat(false);
  if(Scouting.active){Scouting.close();x=cam.w/2;y=cam.h/2}
  rig.duck=false;hideTips();dismissReceipt();
  if(rig.free){x=cam.w/2;y=cam.h/2}
  // Leave the aim point where the player touched the subject. A near miss
  // on a tiny bird gets a body-centred assist, never a preselected eye.
  let aimed;
  if(!restore&&(cam.bio||type==='right'||type==='touch'||type==='key'||type==='toggle')){
    const b=group.filter(o=>o.visible).sort((a,b)=>a.depth-b.depth).find(o=>World.onBird(o,x,y)||
      (Math.hypot(o.cx-x,o.cy-y)<17&&World.focusPoint(o,group)));
    if(b){
      aimed=b;
      if(target!==b.id){chosenSpecies=null;target=b.id;updateGoal()}
      if(!World.onBird(b,x,y)){x=b.cx;y=b.cy}
    }
  }
  const [u,v]=restore?[restore.yaw,restore.pitch]:cam.bio?BioCam.aim(x,y,aimed):World.point(x,y);
  hold={type,id,offsetYaw:World.angle(u-cam.yaw),offsetPitch:v-cam.pitch};
  pointers.delete('mouse');
  clearFocus();moveRate=panDistance=0;
  camera.classList.add('aiming');
  if(!cam.bio)Finder.showPace();
  camera.classList.toggle('rightHold',type==='right');
  gripState(true);
  const showToggle=!cam.bio&&type==='toggle'&&!toggleHintShown;
  if(showToggle)toggleHintShown=true;
  $('onboard').hidden=!!cam.bio||!showToggle&&store.get('finderSeen','')==='1';
  if(!$('onboard').hidden){
    const view=hold;
    setTimeout(()=>{if(hold===view)$('onboard').hidden=true},3500);
  }
  travelTo(CameraKit.view(),u,v);
  if(!cam.bio)audio.zoom();
}
function lower(immediate=false){
  cancelShutterGrip();
  clearTimeout(holdTimer);
  if(!hold&&!immediate)return;
  // Return to the wide view without undoing the walk or the player's tracking.
  const x=hold?(travel?.yaw??cam.yaw)-hold.offsetYaw:travel?.yaw??cam.yaw;
  const pitch=hold?(travel?.pitch??cam.pitch)-hold.offsetPitch:travel?.pitch??cam.pitch;
  const y=cam.bio?BioCam.leave(pitch):pitch;
  pinchLens=null;hold=null;moveRate=panDistance=0;clearFocus();rig.duck=false;Pursuit.reset();
  if(immediate)stopScan();
  camera.classList.remove('rightHold');
  if(immediate)camera.classList.remove('aiming');
  gripState(false);
  if(!shooting && performance.now()-lastCapture>500)$('toast').hidden=true;
  if(immediate){
    if(cam.heatKit)KitSwap.viewHeat(true);
    travel=null;raised=0;Handheld.reset();camera.classList.remove('lifting');
    cam.frame=1;cam.mm=World.wide;cam.yaw=x;cam.pitch=y;World.project();
  }else{travelTo(World.wide,x,y);if(!cam.bio)audio.zoom()}
}
function releaseAll(){
  if(cam.bio)BioCam.clearInput();
  if(Waypoint.planning)Waypoint.pause();
  if(cam.ride)FieldDrive.brake();
  Scouting.close();
  lower(true);releaseRest();resetStick();pointers.clear();clearFieldKeys();lastMouse=null;ctrlAlone=false;
}
function setZoom(n){
  if(!ready||!hold||CameraKit.optic.mm)return;
  const next=CameraKit.clampZoom(n);
  if(next===tele)return;
  CallTrail.activity();
  if(Math.abs(next-tele)>Math.max(45,tele*.18))clearFocus();
  tele=next;
  if(cam.bio)cam.bio.manualZoom=true;
  if(travel)travel.mm=CameraKit.view();
  else{cam.mm=CameraKit.view();World.project()}
  lens();if(!cam.bio)audio.zoom();hideTips();
}
function clearFocus(){
  if(cam.bio)BioCam.focusStatus('');
  lock=null;acquire=null;progress=0;focusTime=0;Pursuit.refine(null,0,0);
  $('reticle').classList.remove('locked','waiting');
  $('focusState').classList.remove('locked');
  $('focusMeter').hidden=true;
  $('focusState').lastElementChild.textContent='寻找焦点';
}
function distance(b){return Math.hypot((b.cx/cam.w-.5)*2,(b.cy/cam.h-.5)*2)}
function subjectAt(x,y){
  for(let i=group.length-1;i>=0;i--){
    const b=group[i];
    if(World.onBird(b,x,y))return b;
  }
  return null;
}
const reticleBox={x:null,y:null,size:null};
function track(dt,tracked){
  if(!hold)return;
  const [x,y]=World.sight();
  // Once the camera is pointed at the chosen position, start metering
  // during the remaining optical zoom. No lock or exposure until seated.
  // A different subject, occlusion or hand movement discards the head start.
  if(travel&&!travel.dot&&raised>=.43&&!FieldInsects.searching){
    const b=moveRate+panDistance+Endurance.blur*10<26?Pursuit.choose():null;
    if(!b||b.key!==acquire)focusTime=0;
    else focusTime=Math.min(b.flight ? .035 : .15,focusTime+dt*CameraKit.drive.af*Endurance.focus);
    acquire=b?.key??null;
    return;
  }
  const subject=!travel&&(FieldInsects.searching?subjectAt(x,y):Pursuit.choose(tracked));
  const chasing=!!subject?.flight;
  Pursuit.observe(chasing,subject?.id);
  const motion=(chasing?Pursuit.slip*28:moveRate+panDistance)+Endurance.blur*10;
  if(!subject || subject.key!==acquire || motion>(subject.flight?190:80)){
    if(lock!=null||acquire!=null)clearFocus();
    if(subject && motion<=(subject.flight?190:80))acquire=subject.key;
  }
  const stable=motion<(subject?.flight?145:26);
  const focusStep=dt*CameraKit.drive.af*Endurance.focus;
  if(acquire!=null && lock==null){
    focusTime=stable?focusTime+focusStep:Math.max(0,focusTime-dt*1.8);
    progress=clamp(focusTime/(subject?.flight?.105:Handling.focusSeconds(tele)),0,1);
    if(progress>=1){lock=acquire;audio.focus()}
  }
  const locked=lock!=null;
  const detected=acquire!=null?subject:null;
  if(detected)detected.afSubject=true;
  const refine=Pursuit.refine(detected,progress,focusStep);
  const phase=!detected?'search':refine===1?'eye':refine>0?'refine':'body';
  const scenery=!subject&&!travel&&stable&&!FieldInsects.searching&&!Pursuit.lost;
  let status;
  if(locked){
    const focus=phase==='eye'?'鸟眼合焦':phase==='refine'?'识别鸟眼':'主体合焦';
    const mode=Pursuit.frames>1?'连拍 '+Pursuit.frames:subject.flight?Pursuit.status(subject):focus;
    status=mode+'  ·  '+World.bearing(subject.x,subject.y,subject.z).range.toFixed(1)+' m';
  }else if(travel)status='举镜中';
  else if(!stable)status='稳住镜头';
  else if(detected)status=phase==='body'?'识别主体':'识别鸟眼';
  else if(Pursuit.lost)status='脱焦 · 找回主体';
  else if(FieldInsects.searching)status=FieldInsects.target(x,y)?'昆虫 · 按快门对焦放大':'点按昆虫放大 · 快门拍普通照';
  else if(scenery)status=AutoShot.active?'自动 · 等待鸟类合焦':'景物合焦';
  else status='寻找焦点';
  if(cam.bio){
    BioCam.focusStatus(detected||Pursuit.lost?status:'',locked);
    return;
  }
  // The onboard feed has neither a viewfinder overlay nor a recorded
  // AF box. Skip the corner geometry and its per-frame DOM writes.
  const el=$('reticle'), meter=$('focusMeter');
  if(el.dataset.phase!==phase)el.dataset.phase=phase;
  const {x:fx,y:fy,size,height=size*.78}=Pursuit.frame(detected,refine);
  const resized=reticleBox.size!==size||reticleBox.height!==height;
  const changed=reticleBox.x!==fx||reticleBox.y!==fy||resized;
  if(changed){
    reticleBox.x=fx;reticleBox.y=fy;reticleBox.size=size;reticleBox.height=height;
    // Keep the AF point as the layout anchor. Tracking a moving eye then
    // changes only the translation, preserving the animated box dimensions.
    if(reticleBox.sx!==x||reticleBox.sy!==y){
      reticleBox.sx=x;reticleBox.sy=y;
      el.style.left=x+'px';el.style.top=y+'px';
    }
    el.style.transform=fx===x&&fy===y?'':'translate('+(fx-x)+'px,'+(fy-y)+'px) translate(-50%,-50%)';
    if(resized){el.style.width=size+'px';el.style.height=height+'px'}
  }
  el.classList.toggle('owlAF',!!subject?.pair);
  el.classList.toggle('locked',locked);el.classList.toggle('waiting',acquire!=null&&!locked);
  const showMeter=acquire!=null&&!locked;
  if(showMeter){
    if(changed||meter.hidden){
      meter.style.left=fx+'px';meter.style.top=(fy+height*.5+12)+'px';
    }
    meter.firstElementChild.style.transform='scaleX('+progress+')';
  }
  if(meter.hidden===showMeter)meter.hidden=!showMeter;
  el.classList.toggle('scenery',scenery);
  $('focusState').classList.toggle('locked',locked||scenery);
  const label=$('focusState').lastElementChild;
  setLine(label,status);
}
const callCue=$('callCue'),callCueText=$('callCueText'),callHint=$('callHint');
const callers=[$('lockSong'),$('otherSong')];
let nextHint=0;
function setLine(el,value){
  const text=el.firstChild;
  if(text?.nodeType===3&&!text.nextSibling){
    if(text.data!==value)text.data=value;
  }else if(el.textContent!==value)el.textContent=value;
}
// Relative heading in the horizontal plane. Forward points up even if
// the bird is on the ground. No rotation tween across the rear seam.
function setBearing(el,{az,el:elevation}){
  const angle=Math.round(az*180/Math.PI);
  if(el.degrees!==angle){
    el.degrees=angle;
    el.style.setProperty('--cue-angle',angle+'deg');
  }
  const centered=Math.abs(az)<.105&&Math.abs(elevation)<.105;
  if(el.aligned!==centered){
    el.aligned=centered;el.classList.toggle('centered',centered);
  }
  return sectors[(Math.round(az*4/Math.PI)+8)%8];
}
function drawOptions(){
  const list=CallTrail.options(group);
  // Reserve one of the two slots for an active track.
  if(cam.ride)list.length=Math.min(list.length,CallTrail.active()?0:1);
  else if(CallTrail.active()&&list.length>1)list.length=1;
  if(callHint.hidden!==!list.length)callHint.hidden=!list.length;
  callers.forEach((btn,i)=>{
    const {source,b}=list[i]||{};
    if(btn.hidden!==!b)btn.hidden=!b;
    btn.source=source;
    if(!b)return;
    const bearing=World.bearing(b.x,b.y,b.z);
    const side=setBearing(btn,bearing),metres=Math.round(bearing.range);
    const text=btn.lastElementChild;
    setLine(text.firstElementChild,birds[b.id].name);
    setLine(text.lastElementChild,side+' · '+metres+' 米');
    const title='追踪'+birds[b.id].name+'鸣叫，'+side+metres+'米';
    if(btn.getAttribute('aria-label')!==title)btn.setAttribute('aria-label',title);
  });
  // Update only while the small list is visible.
  nextHint=clock+.06;
}
function drawCaller(){
  const cue=CallTrail.cue(group,clock),label=$('listen').lastElementChild,state=CallTrail.label;
  if(label.textContent!==state){label.textContent=state;nextHint=0}
  const pressed=String(state==='停止');
  if($('listen').getAttribute('aria-pressed')!==pressed)$('listen').setAttribute('aria-pressed',pressed);
  if(clock>=nextHint&&(nextHint===0||!callHint.hidden))drawOptions();
  if(cam.ride){
    const button=$('rideListen');
    if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
    setLine(button,state==='停止'?'停止追踪':'听声锁定');
  }
  const hide=!cue||FieldInsects.searching||dialog.open;
  if(callCue.hidden!==hide)callCue.hidden=hide;
  if(hide)return;
  const side=setBearing(callCue,cue);
  setLine($('callerName'),(cue.lastSeen?'上次 · ':'')+birds[cue.id].name);
  setLine(callCueText,side+' · '+Math.round(cue.range)+' 米');
}
function listenTo(b){
  CallTrail.start(b);nextHint=0;drawCaller();
  PostOffice.heard(b.id);
}
function selectCaller(source){
  if(!ready||hold||dialog.open||!source||source.expires<=Date.now())return;
  const b=CallTrail.find(group,source);
  if(CallTrail.local(b))listenTo(b);
  else drawOptions();
}
callers.forEach(btn=>{
  let pressed;
  btn.onpointerdown=()=>{pressed=btn.source};
  btn.onpointercancel=()=>{pressed=null};
  btn.onclick=e=>{selectCaller(e.detail&&pressed?pressed:btn.source);pressed=null;btn.blur()};
});
$('rideListen').onclick=$('listen').onclick=clue;
function clue(){
  if(!ready)return;
  if(CallTrail.active()){CallTrail.clear();drawCaller();toast('已收起听声指引',1500);return}
  const preferred=chosenSpecies===target?target:null;
  const b=CallTrail.nearest(group,preferred);
  if(b){listenTo(b);return}
  if(preferred!=null){
    if(Wildlife.ids().includes(preferred))toast('附近未发现'+birds[preferred].name+'，可改为就近听声',3200);
    else requestTarget(preferred);
    return;
  }
  toast('附近暂无鸟鸣，往前走走',2400);
}

function nudge(dx,dy,sensor=false){
  if(!sensor&&(dx||dy))CallTrail.activity();
  if(cam.ride)return FieldDrive.pan(dx,dy);
  if(cam.bio&&!sensor)BioCam.cancel();
  if(hold)panDistance+=Math.hypot(dx,dy)*720/Math.max(1,cam.h);
  if(travel){
    travel.yaw-=dx/World.scale();travel.pitch+=dy/World.scale();return;
  }
  World.pan(dx,dy);
}
// A tap makes one small adjustment even between frames. Held arrows
// continue at a constant fraction of the view per second, independent of OS repeat.
function panArrows(dt){
  const x=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
  const y=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
  if(!x&&!y)return;
  const speed=cam.h*dt*(keys.has('slow') ? .14 : .72)/Math.hypot(x,y);
  nudge(-x*speed,-y*speed);
}
let blockedAt=0,lastHint=-9000;
const directions=['北','东北','东','东南','南','西南','西','西北'];
const headingText=$('heading').firstChild,walkText=$('metres').firstChild,needle=$('needle');
let lastDegree,lastMetres;
function compass(){
  const deg=(Math.round(cam.yaw*180/Math.PI)+360)%360;
  if(lastDegree!==deg){
    lastDegree=deg;
    headingText.data=directions[Math.round(deg/45)%8]+'  '+String(deg).padStart(3,'0')+'°';
    needle.style.transform='rotate('+(-deg)+'deg)';
    PostOffice.onBearing?.(deg);
  }
  const metres=Math.floor(cam.walked);
  if(lastMetres!==metres){
    lastMetres=metres;
    walkText.data=metres+' m';
  }
}
function advance(dt,now,elapsed=dt){
  animateLift(now);motionInput(dt);panStick(dt);
  if(hold)panArrows(dt);
  const dx=walking('right','ArrowRight')-walking('left','ArrowLeft')+pad.x;
  const dy=walking('down','ArrowDown')-walking('up','ArrowUp')+pad.y;
  const stance=cam.stance;
  Waypoint.plan(dx,dy);
  let moved;
  if(cam.bio){
    moved=BioCam.step(dx,-dy,dt,!!hold||!!travel);
  }else if(cam.ride||cam.aboard){
    const k=reduced.matches?1:1-Math.exp(-dt*18);
    rig.vx+=(dx-rig.vx)*k;rig.vy+=(dy-rig.vy)*k;
    if(Math.abs(rig.vx)<.005)rig.vx=0;
    if(Math.abs(rig.vy)<.005)rig.vy=0;
    moved=cam.aboard?Ferry.step(dt,rig.vx,-rig.vy,elapsed):FieldDrive.step(rig.vx,-rig.vy,dt);
  }else{
    const [side,back]=Handling.walk(rig,dx,dy,dt,reduced.matches);
    moved=World.walk(side,-back,dt,!!hold,keys.has('slow'));
  }
  Rescue.motion(dt,moved,elapsed);
  if(cam.ride||cam.aboard)cam.jumpTime=0;
  if(!cam.jumpTime&&jump.classList.contains('airborne'))jump.classList.remove('airborne');
  CallTrail.tick(elapsed,!!(dx||dy||moved>0||travel||Pursuit.bursting));
  Endurance.tick(dt,now,cam.ride||cam.bio?0:moved/Math.max(dt,.001));
  if(crouch.getAttribute('aria-pressed')!==String(cam.crouched))syncStance();
  if(hold)panDistance+=(moved+Math.abs(cam.stance-stance)*.62)*170*cam.swayFactor;
  if(cam.blocked&&!cam.ride){
    if(!blockedAt)blockedAt=now;
    if(now-blockedAt>420&&now-lastHint>5200){
      const bounds=Trail.parks[cam.place]?.bounds;
      const edge=bounds?(cam.x<bounds.x0+1.2||cam.x>bounds.x1-1.2||cam.z<bounds.z0+1.2||cam.z>bounds.z1-1.2):TrailGS.active?(Math.abs(cam.x)>1.36||cam.z>14||cam.z<2.5):Math.abs(cam.x)>16.8||Math.abs(cam.z)>20.8;
      const water=cam.x>Trail.shore(cam.z)-1&&cam.x<Trail.far(cam.z,cam.place)+1;
      if(cam.steep)toast('坡太陡了，请沿步道绕行');
      else if(cam.place===8&&Beiyan.district(cam.x,cam.z)){
        toast(ShuRegion.enabled()?'请沿接驳道路行进，打开地图可选山湖站点':'南门接驳暂停，请沿道路返回北雁湖');
      }else toast(cam.place===8?'前方是湖岸或障碍，请沿步道绕行':cam.place===7?(cam.z< -190?'过淠河走北侧淠河桥，过总干渠走景区入口旁的跨渠桥':Heng.inCanal(cam.x,cam.z)?'已到淠河总干渠边，可从进水闸闸桥、思源桥、清渠桥或湖东桥过渠':Heng.lakeD(cam.x,cam.z)<1.02?'已到丰源湖边，沿环湖步道可绕行':cam.x>Heng.bounds.x1-1.5||cam.x<Heng.bounds.x0+1.5||cam.z>Heng.bounds.z1-1.5||cam.z<Heng.bounds.z0+1.5?'已到横排头边界，转身继续探索':'前方是淠河浅滩，过河请走北侧弯堤路和淠河桥'):cam.place===6?'前方是水岸或障碍，沿小路走，去码头乘船':cam.place>=4?(Shushan.big&&Shushan.basin(cam.x,cam.z,1.05)?'已到水岸，沿岸边步道绕行':!Shushan.big&&cam.x>Shushan.bank(cam.z)-1?'已到蜀峰湾岸边，沿岸观察水鸟':Shushan.lakeD(cam.x,cam.z)<1.02?'已到南湖岸边，沿环湖步道可绕行':cam.x<Shushan.westBound()+1.5||cam.z>Shushan.limit-1.5||cam.z<(Shushan.north??-Shushan.limit)+1.5?'已到山林边缘，点小地图可选落脚点':'前方有障碍，侧移绕行'):cam.place===3?(cam.z<-1.59?'已到湖岸，可沿岸寻找水鸟':Trail.lake3D(cam.x,cam.z)<1.02?'已到镜秋湖边，沿环湖步道可绕行':edge?'已到公园边界，转身继续探索':'前面有长椅或树木，试试侧移绕开'):edge?(cam.place===2?'已到圩田边界，转身继续探索':'已到步道边界，转身继续探索'):cam.place===2&&Trail.lake2D(cam.x,cam.z)<1.02?'已到横城湖边，沿环湖步道可绕行':cam.place===2&&Trail.pond(cam.x,cam.z)<1?'已到莲塘，沿岸行走可绕到另一侧':water?'前方是水岸，可从木桥过河':'前方有障碍，试试侧移绕开');
      lastHint=now;
    }
  }else blockedAt=0;
  if(!cam.ride&&!cam.bio)updateRig(dt);
  Waypoint.tick();
  if(typeof ShuRegion!=='undefined')ShuRegion.tick();
  if(cam.place===6&&!hold)Ferry.paint();
  else if(!hold)FieldMap.paint(cam);
  if(!hold)compass();
  // Freeze one room instant for observation, AF, EVF and every pass of the
  // same shutter. A subsequent frame catches up after a menu or a tab switch.
  Wildlife.syncRoom(LiveRoom.self?LiveRoom.clock:null,LiveRoom.departures,environmentalSound);
  cam.aiming=!!(hold||travel);
  cam.focusKey=cam.aiming?(lock??acquire):null;
  Wildlife.step(clock,environmentalSound,cam,World.screened,approachHint,LiveRoom.launch,selectSong,World.owlAlarm);
  if(!travel)Encounters.step();
  moveRate=Handling.motion(moveRate,panDistance,dt);panDistance=0;
}

let previewDue=false;
function render(now){
  requestAnimationFrame(render);
  if(!document.hidden)FramePace.browserFrame(now);
  if(ready&&!document.hidden&&RoadPatrol.inspecting&&RoadPatrol.animate(now)){
    frameTime=now;Endurance.pause();drawField(now);return;
  }
  if (!ready || document.hidden || (dialog.open&&!FieldSettings.active())){
    if(!Macro.active)FieldSettings.pause();
    frameTime=now;FramePace.pause();Endurance.pause();return;
  }
  if(dialog.open&&FramePace.lightFrame(now)){
    frameTime=now;Endurance.pause();return;
  }
  // A lens transition is paused behind settings, so that fixed preview
  // can be measured even if the menu opened in the middle of a lift.
  if(!FramePace.frame(now,(!travel||dialog.open)&&!shooting&&now-lastCapture>350))return;
  if(FramePace.changed)World.tune();
  // Settings preview keeps the renderer running, without moving the player,
  // progressing a local race or firing the automatic shutter behind the menu.
  if(dialog.open){
    frameTime=now;Endurance.pause();drawField(now);return;
  }
  // Bound walking physics separately so slow frames do not stretch the crossing.
  const elapsed=Math.max(0,(now-frameTime)/1000),dt=Math.min(.08,elapsed);frameTime=now;clock+=dt;BirdRace.tick(clock);
  if(cam.heatKit&&(cam.ride||cam.aboard||LiveRoom.self))KitSwap.heat(false);
  advance(dt,now,elapsed);Rescue.update(clock);group=World.flock(clock,approachHint);audio.updateField(cam);drawCaller();
  track(dt,Pursuit.step(dt));Rescue.evidence(dt,group);
  // The upcoming preview already restores the live lens. Pointer events
  // outside this loop still need their own immediate restore.
  previewDue=true;
  try{Pursuit.repeat();AutoShot.update()}finally{previewDue=false}
  if(shooting)showDrive(now);
  Finder.update();
  drawField(now);
}
function drawField(now){
  World.draw(clock,group,lock,progress,false,!!hold&&!travel&&!cam.bio&&CameraKit.mode!=='dot',travel&&!travel.dot?raised:null);
  if(!cam.thermal&&!Scouting.active&&!Rescue.following&&!RoadPatrol.inspecting&&!cam.ride&&!cam.bio&&!(FieldInsects.searching&&KitSwap.busy))World.foreground(clock,raised,KitSwap.dip);
  if(FieldMedia.busy){
    if(cam.bio)FieldMedia.frame(now,0,0,0,0,false);
    else{
      const box=reticleBox;
      FieldMedia.frame(now,box.x/cam.w,box.y/cam.h,hold&&acquire!=null?box.size/cam.w:0,box.height/cam.h,lock!=null);
    }
  }
  FieldSettings.frame(now);
}

// Late arrivals belong to the visit that requested them.
async function addResident(bird,ticket){
  await World.preload([bird.id]);
  await afterLift();
  if(ticket!==placeTicket)return;
  if(Wildlife.populate([bird.id]).length)group=World.flock(clock);
}
async function requestTarget(id){
  if(trailVisitor(cam.place,id)){
    toast(World.trailFlock?'有麻雀在这一带活动，留意步道和低枝。':'这次没有遇到雀群，春樱花径常有麻雀。',4600);
    return;
  }
  if(cam.place===4&&Wildlife.grove(id)){
    if(id===13){toast('秋冬沿环山路走走，留意林缘高枝上的白头鹎。',4800);return}
    toast(id===4||id===9?Guide.clue(birds[id],4):id===245?'沿湖往南走，找芦苇穗下的棕头鸦雀。':'从入口沿山路向前看，抬头找左侧树梢上的'+birds[id].name+'。',4800);
    return;
  }
  if(cam.place===4&&Soaring.ids().includes(id)){toast(Guide.clue(birds[id],4),4800);return}
  if(cam.place===7&&(Soaring.ids().includes(id)||World.foragingVisitors.includes(id))){toast(Heng.hint(id));return}
  const ticket=placeTicket;
  if(!Wildlife.ids().includes(id)){
    if(id>=30||Wildlife.rotatingPitta(cam.place,id)){
      Encounters.wait(id);
      toast('守候'+birds[id].name+' · '+Guide.clue(birds[id],cam.place),5200);return;
    }
    toast('正在载入'+birds[id].name+'…',6000);
    try{await addResident(birds[id],ticket)}catch{}
    if(ticket!==placeTicket||target!==id)return;
    if(!Wildlife.ids().includes(id)){
      toast('暂时无法载入'+birds[id].name+'，点听声重试');return;
    }
  }
  if(!dialog.open)toast(cam.place===3&&id<30?lakeClue(id):Guide.clue(birds[id],cam.place),4600);
}
function lakeClue(id){
  if(id===6)return '沿湖岸看石头，白鹭喜欢在水边停留。';
  if(id===7||id===8)return '走到湖岸，沿着水面的波纹找'+birds[id].name+'。';
  return '从长椅靠背开始，抬头看看两侧的树枝。';
}
async function locationChange(id,goal,staged,crossing){
  if(cam.bio)BioCam.recall(true);
  FieldMedia.stop();
  Microflora.prepare();
  if(LiveRoom.self&&(id!==4||Atlas.season!==1))LiveRoom.leave('已离开真人房');
  Rescue.leave();Waypoint.clear();FieldDrive.visit(id);
  const ticket=++placeTicket;
  if(cam.heatKit)KitSwap.heat(false);
  CallTrail.reset();nextHint=0;callCue.hidden=true;
  $('callHint').hidden=true;cam.jumpTime=0;ready=false;releaseAll();dismissReceipt();
  $('toast').hidden=true;
  if(id!==0&&TrailGS.active){
    TrailGS.stopUpgrade();World.stopRefinement();
  }
  // Atlas.first already opened the first transition while the engine loaded.
  if(ticket>1){
    Atlas.loading(id);
    if(crossing){
      Atlas.hideNote();
      $('loadPlace').textContent='超级大蜀山';
      $('loadTech').textContent=id===4?'南门 · 进入山林':'南门 · 前往北雁湖';
    }
  }
  try{
    if(window.XY_BOOT){
      await Promise.all([window.XY_BOOT.scene?.(id),ticket>1&&window.XY_BOOT.prepare(id)]);
      if(ticket!==placeTicket)return;
    }
    if(typeof Ferry!=='undefined')Ferry.visit(id);
    World.beginOuting(Atlas.seasonal(id)?Atlas.season:-1);
    const first=Wildlife.starters(id,Atlas.season);
    const scenery=id===8?['mountsky','soil-small','bough']:id===7?['mountsky','soil-small']:id===6?Laoshan.resources:id>=4?Shushan.resources.concat(Atlas.season===0?['blossom']:[]):id===2?['poldersky','soil-small']:id===3?['lakesky','goldfloor','trunk-small']:[];
    if(!staged)window.FieldLoad?.field(1,'正在准备地图和鸟类');
    const basic=World.preload([...first,...scenery],'high');
    const gs=!id&&window.WebGL2RenderingContext&&!(new URLSearchParams(location.search).has('classic'));
    const extra=gs?Promise.all([TrailGS.load(),World.preload(['woods','moss','soil','trunk','leaves'].map(k=>window.XUNYU_ASSETS?k:k+'-small'))]).then(()=>true,()=>false):false;
    const [,usable]=await Promise.all([basic,extra,gs&&window.XY_BOOT?.forest?.(id)]);
    if(ticket!==placeTicket)return;
    World.useGrove=usable;
  }
  catch{
    if(ticket!==placeTicket)return;
    Atlas.hideNote();
    if(LiveRoom.self)LiveRoom.leave();
    window.FieldLoad?.stop();
    $('loadError').hidden=false;
    $('retrySite').onclick=()=>Atlas.open(null,i=>locationChange(i));
    $('retry').onclick=()=>locationChange(id,goal,null,crossing);return;
  }
  if(ticket!==placeTicket)return;
  lastWarning=lastFlush=-Infinity;
  const mountain=id===4||id===5;
  const loadingFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  // Paint progress before the two synchronous 3D stages.
  window.FieldLoad?.field(2,World.useGrove?'正在绘制高斯林景':'正在生成三维场景');
  await loadingFrame();
  if(ticket!==placeTicket)return;
  // The same station number can mean different things across the two
  // regions. A transfer always lands at the interchange, not a picker start.
  if(mountain||id===8){
    const entry=Atlas.takeGate();
    cam.entrance=id===8?(crossing?null:entry??0):LiveRoom.self?0:crossing?23:entry??22;
  }
  clock=0;lastSinger=null;chosenSpecies=goal??null;World.resize();World.center(id,staged,true);
  if(crossing)ShuRegion.enter(crossing);
  Waypoint.rememberStart(crossing);
  if(ticket===1&&mountain&&!LiveRoom.self){
    const spot=new URLSearchParams(location.search).get('spot');
    const views={peak:5,bay:2,lakeside:40,bridge:30,banbian:29,zoo:36,aviary:41,giraffe:42,monkeys:43,kaifu:20,'kaifu-gate':21,ring:0};
    if(Object.hasOwn(views,spot))spawnPhotoView(Shushan.stations[views[spot]]);
  }
  window.FieldLoad?.field(3,'正在绘制第一帧');
  await loadingFrame();
  if(ticket!==placeTicket)return;
  BirdWalk.reset();LiveRoom.arrive();BirdRace.visit(id,Atlas.season);Encounters.reset(id,Atlas.season);audio.scene(id,cam.season);densityLabel();
  if(!id&&!TrailGS.active){
    habitats[0].splice(1,2,'清晨','stream');
    toast('林荫步道 · 已加载经典溪谷场景');
  }else if(!id)habitats[0].splice(1,2,'林间晨光','woods');
  frameTime=performance.now();
  const initial=Wildlife.starters(id,Atlas.season);
  const open=initial.map(i=>birds[i]).filter(b=>!recorded(id,b));
  const next=pending(id);
  target=goal??(id>=4&&next!=null?next:null)??open[Math.floor(Math.random()*open.length)]?.id??next??initial[Math.floor(Math.random()*initial.length)];
  // Load the visiting flock in the background so it never blocks the first frame.
  const visitors=Wildlife.guestLists[id];
  const invite=()=>visitors.length&&World.preload(visitors).then(()=>{
    if(ticket===placeTicket)Wildlife.invite(id===4?visitors.filter(n=>!Wildlife.grove(n)):visitors);
  }).catch(()=>{});
  if((TrailGS.active||id>=3)&&!window.XUNYU_ASSETS)setTimeout(()=>{if(placeTicket===ticket)invite()},2800);
  else invite();
  Wildlife.syncRoom(LiveRoom.self?LiveRoom.clock:null,LiveRoom.departures);
  lens();updateGoal();group=World.flock(0);track(0);World.draw(0,group,null);
  $('minimap').hidden=false;
  if(id!==6){
    $('minimap').setAttribute('aria-label',habitats[id][0]+'地图');
    $('minimap').title=habitats[id][0]+'地图 (N)';
  }
  if(id===6)Ferry.paint(true);
  else FieldMap.paint(cam,true);
  camera.classList.toggle('atNight',id===5);
  const newKeys=!touchDisplay.matches&&!store.get('laptopKeysSeen','');
  if(!window.XY_ENTERED&&(newKeys||!store.get('finderSeen',''))){
    if(newKeys)store.set('laptopKeysSeen','1');
    $('observe').hidden=false;
    setTimeout(()=>$('observe').hidden=true,6800);
  }else $('observe').hidden=true;
  PanGyro.reset();ready=true;defaultGyro();window.XY_ENTERED=true;window.PlayerActivity?.stage?.('enter');Atlas.arrived();BirdRace.arrive();
  Rescue.visit();
  PostOffice.paint();
  if(crossing)ShuRegion.continueTrip(crossing);
  CameraKit.resume();
  if(!Wildlife.ids().includes(target))requestTarget(target);
  setTimeout(()=>{
    if(ticket!==placeTicket)return;
    for(const bird of residents(id).slice(initial.length)){
      if(!Wildlife.ids().includes(bird.id))addResident(bird,ticket).catch(()=>{});
    }
  },window.XUNYU_ASSETS?0:250);
  if(TrailGS.active&&!window.XUNYU_ASSETS){
    TrailGS.upgrade();densityLabel();
    // One high-resolution texture at a time. Keep the low-resolution maps usable on errors.
    (async()=>{
      for(const key of ['woods','trunk','leaves','soil','moss']){
        if(ticket!==placeTicket)break;
        try{
          await World.preload([key],'low');
          await new Promise(requestAnimationFrame);
          await afterLift();
          if(ticket===placeTicket)World.refine(key);
        }catch(error){if(ticket===placeTicket)console.warn('保留预览纹理',key,error)}
      }
    })();
  }
  store.set('place',id);
}
function shutterEffect(continuous){
  tripShutter();
  // Replaying the full blackout at drive speed hides the tracking subject.
  if(continuous||cam.place===5||reduced.matches)return;
  const flash=$('flash');
  flash.onanimationend=()=>flash.classList.remove('active');
  flash.classList.add('active');
}
function evaluateShot(b,frameBirds=[]){
  const frame=Math.max(b.sw,b.sh)/Math.min(cam.w,cam.h);
  const safe=Math.min(b.left,cam.w-b.left-b.sw,b.sy,cam.h-b.sy-b.sh)>=0;
  const third=Math.hypot(Math.abs(b.cx/cam.w-.5)-1/6,Math.abs(b.cy/cam.h-.5)-1/6);
  const error=Math.min(third*2+.045,Math.max(0,distance(b)-.31));
  const [x,y]=World.sight();
  const [ex,ey]=b.focusAnchor||b.eye;
  const miss=Math.hypot((x-b.left)/b.sw-ex,(y-b.sy)/b.sh-ey);
  const pan=b.flight&&Pursuit.shutterRate===80;
  let sharp=b.flight?clamp(Math.round(46-Pursuit.slip*24-distance(b)*4),20,45):
    clamp(Math.round(47-miss*26-moveRate*(b.flight?.039:.38)),20,45);
  sharp=clamp(sharp-Math.round(Endurance.blur*4),20,45);
  const compose=clamp(Math.round(31-37*error)-(safe?0:16),0,30);
  // Rate the taking frame, not the wide red-dot preview. In an environmental
  // portrait reward readable detail, negative space and layered perches.
  // Only the focused species goes into the guide, including in a flock.
  const habitat=!b.flight&&frame<.38;
  let size,note;
  if(habitat){
    const eye=World.eyeVisible(b,frameBirds);
    const neighbours=frameBirds.filter(o=>o.key!==b.key&&o.id===b.id&&o.visible&&
      Math.max(o.sw,o.sh)>.047*Math.min(cam.w,cam.h)&&World.eyeVisible(o,frameBirds));
    const layers=neighbours.some(o=>Math.abs(o.depth-b.depth)>b.depth*.12&&
      Math.hypot((o.cx-b.cx)/cam.w,(o.cy-b.cy)/cam.h)>.16);
    const margin=Math.min(b.left/cam.w,1-(b.left+b.sw)/cam.w,b.sy/cam.h,1-(b.sy+b.sh)/cam.h);
    const legible=clamp((frame-.032)/.068,0,1);
    sharp=eye?Math.round(sharp*(.47+.53*legible)):Math.min(18,sharp);
    size=eye?Math.round(legible*(12+9*clamp(margin/.13,0,1)+(layers?4:0))):0;
    note=!safe?'主鸟被裁切了，稍微拉远一点。':b.eyeHidden?'鸟背对着镜头，等它回头再拍。':!eye?'枝叶或前景挡住了鸟眼，换个角度试试。':
      frame<.09?'主鸟太小，再拉近一点，保留一些环境。':sharp<40?'对准主鸟的眼睛，稳住镜头。':
      neighbours.length?(neighbours.length+1)+' 只同框，'+(layers?'前后层次分明。':'在枝间留些空间，突出主鸟。')+'同种只记 1 种。':
      margin<.1?'给主鸟周围多留一点空间。':'鸟眼清晰，留白交代了周围的生境。';
  }else{
    size=clamp(Math.round(25-68*Math.max(.38-frame,frame-.55,0)),0,25);
    note=!safe?'鸟儿被裁切了，稍微拉远一点。':sharp<40?'试着把焦点移到鸟眼上，镜头停稳再拍。':frame<.34?'再拉近一点，让鸟儿填满更多画面。':frame>.6?'拉远一点，给鸟儿留些空间。':compose<24?'让主体靠近中心或三分线交点。':'焦点清晰，构图也很舒服。';
  }
  if(b.flight&&safe){
    if(frame<.34)note=(sharp>=40?'对焦稳定，':'')+'主体偏小。再拉近一点，给飞行方向留出空间。';
    else if(frame<=.6)note=sharp<40?(pan?'跟着鸟眼匀速转动，按下快门后继续摇拍。':'保持鸟眼合焦，顺着飞行方向跟拍。'):compose<24?'往飞行方向多留一点空间。':'鸟眼跟得很稳，飞行姿态清晰。';
  }
  if(CameraKit.optic.mm)note=note.replace('拉远一点','往后退几步').replace('再拉近一点','再靠近一点');
  return {sharp,compose,size,note,pan,habitat,gyro:PanGyro.active,flight:b.flight,guest:b.guest,score:sharp+compose+size};
}
function dismissReceipt(){
  clearTimeout(receiptTimeout);
  $('receipt').hidden=true;
}
const remotePhoto=p=>p.remote==='bird'||p.remote==='duck';
const magnification=p=>remotePhoto(p)?Number((Number(p.mm)/World.wide).toFixed(1))+'×':Number(p.mm)+' mm';
function receipt(p,status,transient,raceNew){
  clearTimeout(receiptTimeout);
  const el=$('receipt');
  $('receiptThumb').src=p.thumb;
  const title=p.bird===null?(transient?'请下载原片':'风景照片 · 已保存'):transient?'存储不足，请下载':(p.pan?'飞版摇拍':p.flight?'飞行抓拍':status)+'  ·  '+p.score+' 分';
  setLine($('receiptTitle'),!transient&&raceNew!==undefined?(raceNew?'蓝队新增 1 种':'蓝队已拍过该鸟种'):title);
  setLine($('receiptText'),p.bird===null?habitats[p.place][0]+' · '+magnification(p):birds[p.bird].name+(p.guest&&LiveRoom.race?.phase==='running'?'  ·  过境访客，只记图鉴':p.habitat?'  ·  生境':p.guest?'  ·  过境访客':count(p.place)===localBirds(p.place).length?'  ·  本地集齐':''));
  el.onclick=()=>{dismissReceipt();showPhoto(p,status,transient)};
  if(el.hidden)el.hidden=false;
  receiptTimeout=setTimeout(dismissReceipt,transient?10000:4400);
}
// A shutter press exposes now, never when a previous save completes.
// Keep at most three uncompressed frames. Once storage is making progress,
// let smaller JPEGs wait in order while the next frame uses the freed slot.
// A stalled writer gets no extra slots. Never queue future shutter presses.
let inFlight=0,saveTail=Promise.resolve(),lastPhotoTime=0;
let encoding=0,bufferedChars=0,lastWrite=-Infinity;
// Allow roughly one second of compressed pictures at the default rate.
const bufferSize=15;
const driveFull=()=>encoding>=3||inFlight>=bufferSize||
  (inFlight>=3&&(bufferedChars>=6*1024*1024||performance.now()-lastWrite>500));
let writeFailed=false;
function showDrive(now){
  // A short wait for the encoder is normal. Only flag a visible stall,
  // and distinguish it from using the last physical slot.
  const state=writeFailed?'failed':inFlight===bufferSize?'full':
    inFlight&&now-lastCapture>220&&driveFull()?'busy':inFlight?'writing':'ready';
  Finder.showBuffer(inFlight,bufferSize,state);
}
showDrive(0);
function photoTime(){
  return lastPhotoTime=Math.max(Date.now(),lastPhotoTime+1);
}
// saveInOrder serializes exposures. Keep a small recent window for
// instant replay, without retaining all the originals from a long burst.
function showExposure(p){
  const row={...p,collection:db.collection,srcLength:p.src.length};
  photos.unshift(row);
  let budget=6*1024*1024;
  for(let i=0;i<photos.length&&photos[i].src;i++){
    budget-=photos[i].src.length;
    if(i>=16||budget<0)delete photos[i].src;
  }
}
function beginExposure(){
  inFlight++;shooting=true;$('forget').disabled=true;
}
function endExposure(){
  shooting=--inFlight>0;
  if(!shooting)lastWrite=-Infinity;
  showDrive(performance.now());
  $('forget').disabled=shooting;
  if(!shooting&&!$('atlas').hidden)showProgress();
}
function saveInOrder(image,commit){
  // Handle errors immediately even if a later frame finishes first.
  encoding++;
  if(inFlight===1)writeFailed=false;
  showDrive(lastCapture);
  const encoded=image.then(value=>{
    const size=value.src.length+value.thumb.length;
    bufferedChars+=size;
    return {value,size};
  }).catch(error=>({error,size:0})).finally(()=>{encoding--});
  const saved=saveTail.then(async()=>{
    const result=await encoded;
    let stored=false;
    try{
      if('error' in result)throw result.error;
      stored=await commit(result.value);
      return stored;
    }finally{
      bufferedChars-=result.size;
      writeFailed=!stored;
      lastWrite=stored?performance.now():-Infinity;
    }
  });
  saveTail=saved.catch(()=>{});
  return saved;
}
$('bioSnap').onclick=()=>{
  if(!cam.bio||!ready||dialog.open||document.hidden||hold||travel||driveFull()||!CameraPower.canShoot(true))return;
  scenePhoto(performance.now(),false,null,World.wide);
};
function photoEquipment(){
  const kit={body:cam.bio?.kind??CameraKit.body.id,optic:CameraKit.optic.id,sight:CameraKit.mode,rigVersion:1};
  if(cam.bio)kit.remote=cam.bio.kind;
  return kit;
}
async function scenePhoto(pressedAt,continuous,press,mm=tele){
  beginExposure();
  try{
    const walk=BirdWalk.frame(),mail=PostOffice.frame();
    const {image}=World.expose(clock,null,mm,false,null,continuous,previewDue);
    const time=photoTime(),p={id:String(time),time,trigger:'manual',bird:null,place:cam.place,season:Atlas.seasonal(cam.place)?Atlas.season:null,
      ...photoEquipment(),mm,
      speed:speed(),fstop:fstop(),iso:iso(),gyro:PanGyro.active};
    if(press)p.series=press.series??=time;
    lastCapture=pressedAt;CameraPower.spend();window.PlayerActivity?.stage?.('shot');shutterEffect(continuous);
    return await saveInOrder(image,async pixels=>{
      Object.assign(p,pixels);
      const stored=await db.put(p);
      showExposure(p);updateGoal();
      if(cam.place===p.place&&!dialog.open)receipt(p,'风景照片',!stored);
      if(stored){BirdWalk.record(walk,p);PostOffice.commit(mail,p)}
      return stored;
    });
  }catch{toast('没有保存成功，请检查设备空间。');return false}
  finally{endExposure()}
}
async function shoot(auto=false,continuous=false,press=null){
  if(!ready || document.hidden || dialog.open || travel || driveFull())return;
  const pressedAt=performance.now();
  if(!hold){toast(touchDisplay.matches?'先点举镜，再按快门。':'先按 Q 或按住右键举镜，再按快门。');return}
  if(!CameraPower.canShoot(!auto&&!continuous)||!Endurance.canAim())return;
  hideTips();
  // Pointer input can arrive between frames. Repeats already have the
  // current frame's visibility and focus result immediately above.
  if(!previewDue){group=World.flock(clock);track(0)}
  // Keep the near-lock tolerance for a stationary bird, but expose this
  // frame. Never queue a later shot after the player's finger has lifted.
  let subject=lock;
  if(!auto&&subject==null&&acquire!=null&&!Pursuit.flying&&
     (1-progress)*Handling.focusSeconds(tele)<=.12*CameraKit.drive.af*Endurance.focus&&
     group.some(o=>o.key===acquire&&o.mode==='rest'))subject=acquire;
  const b=group.find(b=>b.key===subject);
  if(!b){
    if(auto===true)return;
    if(FieldInsects.searching&&FieldInsects.target(...World.sight())){
      const [x,y]=World.sight();
      Macro.switchToMacro({x,y});return;
    }
    if(AutoShot.active)return;
    return scenePhoto(pressedAt,continuous,press);
  }
  beginExposure();
  try{
    store.set('finderSeen','1');
    // Both sights show extra live space outside the recorded frame.
    const exposure=World.expose(clock,b.key,tele,b.flight,evaluateShot,continuous,previewDue);
    if(!exposure){toast('主体被遮挡或已出画，请重新瞄准');return}
    const walk=BirdWalk.frame(),mail=PostOffice.frame();
    const {image,...shot}=exposure;
    lastCapture=pressedAt;CameraPower.spend();window.PlayerActivity?.stage?.('shot');shutterEffect(continuous);
    const time=photoTime();
    if(!auto){AutoShot.manual(b.key);Rescue.photo(b,String(time))}
    if(LiveRoom.self&&!shot.guest)LiveRoom.shot(b.id);
    const raceNew=LiveRoom.self?undefined:BirdRace.shot(b.id,clock);
    const p={...shot,trigger:auto===true?'auto':'manual',id:String(time),bird:b.id,place:cam.place,time,season:Atlas.seasonal(cam.place)?cam.season:null,...photoEquipment(),mm:tele,speed:speed(),fstop:fstop(),iso:iso()};
    if(press)p.series=press.series??=time;
    return await saveInOrder(image,async pixels=>{
      const first=!journal[b.id],record=!first && shot.score>journal[b.id].score;
      Object.assign(p,pixels);
      const stored=await db.put(p);
      Guide.collect(p);
      const entry=await db.record(b.id);
      if(entry&&(!journal[b.id]||journal[b.id].score<=entry.score))journal[b.id]=entry;
      showExposure(p);
      $('toast').hidden=true;
      const site=p.place===3?lakeRecords:p.place===4||p.place===5?mountainRecords:p.place===6?islandRecords:null;
      if(site&&!p.guest){
        site.add(p.bird);persistSites(press);
      }
      FieldAccount.changed(first&&!!journal[b.id]);
      if(target===b.id&&p.place===cam.place){
        chosenSpecies=null;target=pending(cam.place)??b.id;
        if(!Wildlife.ids().includes(target))requestTarget(target);
      }
      updateGoal();
      if(first||record)audio.success();
      if(cam.place===p.place&&!dialog.open)receipt(p,first?anyCount()===birds.length?'全部鸟种已集齐':'新鸟种':record?'刷新纪录':'已保存',!stored,raceNew);
      if(stored){BirdWalk.record(walk,p);PostOffice.commit(mail,p)}
      return stored;
    });
  }catch(err){toast(err.name==='SecurityError'?'请打开打包好的《旷野之翼》离线版，或通过网站拍摄。':'照片未能保存，请检查浏览器存储空间。');return false}
  finally{endExposure()}
}
// Mouse button chords emit mousedown/up for each button, but pointerdown/up
// only for the first press and last release. Handle mouse and touch separately.
canvas.oncontextmenu=grip.oncontextmenu=e=>e.preventDefault();
camera.addEventListener('contextmenu',e=>{if(hold)e.preventDefault()});
function focusScene(){
  // The canvas cancels native mouse focus to support button chords.
  const control=document.activeElement;
  if(camera.contains(control)&&control.matches('button,#zoomSlider'))control.blur();
}
canvas.addEventListener('pointerdown',e=>{
  if(ready&&!dialog.open)focusScene();
  if(e.pointerType==='mouse' && e.button===2 && !rig.free && !e.ctrlKey && !e.metaKey)canvas.setPointerCapture(e.pointerId);
});
canvas.onmousedown=e=>{
  if(!ready||dialog.open||e.metaKey||e.ctrlKey)return;
  e.preventDefault();
  lastMouse=position(e);
  if(e.button===2){
    pointers.delete('mouse');
    if(hold?.type==='swap'||hold?.type==='toggle'){lower();return}
    lift('right',lastMouse.x,lastMouse.y);
  }else if(e.button===0){
    if(hold){
      // A pointer over the insect is an entry into close-up, not a shutter
      // press at the (potentially different) centre of the finder.
      if(!rig.free&&FieldInsects.searching&&FieldInsects.target(lastMouse.x,lastMouse.y)){
        Macro.switchToMacro(lastMouse);return;
      }
      Pursuit.press('mouse');
    }
    else if(!rig.free){rig.duck=false;pointers.set('mouse',{...lastMouse,drag:false})}
  }
};
window.addEventListener('mousemove',e=>{
  if(!ready||dialog.open)return;
  if(hold?.type==='right'&&!(e.buttons&2)){lower();return}
  if(rig.free){
    if(wantLock&&document.pointerLockElement===canvas){
      const delta=vector(e.movementX,e.movementY);
      mouseLook(delta.x,delta.y);
    }
    return;
  }
  const {x,y}=position(e),prev=lastMouse;
  // Crossing a tool must not drag the scene or leave a stale aim point.
  lastMouse=e.target===canvas?{x,y}:null;
  if(hold){
    if(prev&&lastMouse&&hold.type!=='touch')mouseLook(x-prev.x,y-prev.y);
    return;
  }
  // With the cursor released, hovering a bird or a toolbar never pans.
  // A left drag grabs the scene. Only a stationary click starts mouse look.
  const p=pointers.get('mouse');
  if(!p)return;
  if(!(e.buttons&1)){pointers.delete('mouse');return}
  if(!p.drag&&Math.hypot(x-p.x,y-p.y)<4)return;
  p.drag=true;nudge(x-p.x,y-p.y);
  p.x=x;p.y=y;
});
window.addEventListener('mouseup',e=>{
  if(e.button===2&&hold?.type==='right')lower();
  if(e.button===0){
    const p=pointers.get('mouse');
    Pursuit.release('mouse');pointers.delete('mouse');rig.duck=false;
    if(p&&!p.drag&&!e.buttons&&e.target===canvas&&!cam.ride&&!rig.free){
      const {x,y}=position(e);
      if(Math.hypot(x-p.x,y-p.y)<4){
        if(FieldDrive.pickBike(x,y))return;
        if(FieldInsects.searching)Macro.switchToMacro({x,y});
        else if(canvas.requestPointerLock)toggleRoam();
      }
    }
  }
});
function gap(){
  const [a,b]=[...pointers.values()];
  return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
}
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'||!ready||dialog.open||FieldMap.visible)return;
  if(desktopApp){e.preventDefault();return}
  e.preventDefault();canvas.setPointerCapture(e.pointerId);
  if(!hold)rig.duck=false;
  const p={...position(e),drag:false,time:e.timeStamp};
  pointers.set(e.pointerId,p);
  clearTimeout(holdTimer);
  if(!hold && !Scouting.active && pointers.size===1 && pad.id===null)holdTimer=setTimeout(()=>{
    if(!p.drag && pointers.has(e.pointerId))lift('touch',p.x,p.y,e.pointerId);
  },260);
});
canvas.onpointermove=e=>{
  if(desktopApp||e.pointerType==='mouse')return;
  const p=pointers.get(e.pointerId);
  if(!p||pointers.size>2)return;
  const {x,y}=position(e);
  if(pointers.size===2){
    const before=gap();p.x=x;p.y=y;p.time=e.timeStamp;
    if(hold)setZoom(tele*gap()/before);
  }else dragView(p,e,x,y);
};
// Direct scene swipes keep their original zoom-dependent sensitivity.
function dragView(p,e,x,y){
  const pixels=Math.hypot(x-p.x,y-p.y);
  if(!p.drag&&pixels<(hold?1.5:4))return;
  clearTimeout(holdTimer);p.drag=true;
  const mm=travel?.mm??cam.mm;
  // Constant, equal travel on both axes while walking. Use the destination
  // focal length during a transition so lowering the finder never stalls a pan.
  const wideRate=cam.h>cam.w?1.95:cam.ride||cam.aboard||Scouting.active?1.25:1.55;
  const sensitivity=hold?Handling.drag(pixels,e.timeStamp-p.time,mm):wideRate;
  p.time=e.timeStamp;
  const rate=sensitivity*touchRates[touchGain]*cam.mm/mm;
  nudge((p.x-x)*rate,(p.y-y)*rate);p.x=x;p.y=y;
  if(!hold)rig.duck=Math.abs(2*x/cam.w-1)<.37&&y>cam.h*.605;
}
function endPointer(e){
  if(desktopApp&&e.pointerType!=='mouse')return;
  if(e.pointerType!=='mouse'){clearTimeout(holdTimer);rig.duck=false}
  const press=pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if(e.type==='pointerup'&&press&&!press.drag&&e.timeStamp-press.time<250&&!pointers.size){
    if(FieldDrive.pickBike(press.x,press.y))return;
    if(FieldInsects.searching)Macro.switchToMacro(press);
    // Tap and long press share the same body-first framing.
    else if(e.pointerType!=='mouse'&&!hold&&!cam.ride&&!Scouting.active&&!rig.free&&!FieldMap.visible){
      const b=group.filter(o=>o.visible).sort((a,b)=>a.depth-b.depth).find(o=>World.onBird(o,press.x,press.y)||
        (Math.hypot(o.cx-press.x,o.cy-press.y)<17&&World.focusPoint(o,group)));
      if(b){
        if(target!==b.id){chosenSpecies=null;target=b.id;updateGoal()}
        if(World.onBird(b,press.x,press.y))lift('button',press.x,press.y);
        else lift('button',b.cx,b.cy);
      }
    }
  }
  // Some browsers drop capture after releasing the left shutter button
  // even when the right button is still down. The chord is still active.
  if(hold?.type==='touch'&&hold.id===e.pointerId){
    const next=[...pointers].find(([id])=>id!=='mouse');
    if(!next)lower();
    else{
      hold.id=next[0];next[1].time=e.timeStamp;next[1].drag=false;
    }
  }
  else if(hold?.type==='right' && e.pointerType==='mouse' &&
          (e.type==='pointercancel'||(e.type==='lostpointercapture' && !(e.buttons&2))))lower();
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=endPointer;
grip.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();
  clearTimeout(holdTimer);
  if(hold)lower();
  else lift('button',cam.w/2,cam.h/2);

};
grip.onclick=e=>{
  if(e.detail===0&&!e.pointerType){if(hold)lower();else lift('button')}
};
const shutter=$('shutter'),mobileHint=$('onboard').querySelector('.mobile');
const sceneLabel=canvas.getAttribute('aria-label');
const manualTitle=shutter.title,manualLabel=shutter.getAttribute('aria-label'),manualHint=mobileHint.innerHTML;
const manualShutter=$('manualShutter');
let shutterGrip=null,manualGrip=null;
function releaseManual(){
  if(!manualGrip)return;
  const {button,id}=manualGrip;
  manualGrip=null;
  Pursuit.release(id);
  if(button.hasPointerCapture(id))button.releasePointerCapture(id);
}
function cancelShutterGrip(){
  releaseManual();
  releasePan();
}
function releasePan(){
  if(!shutterGrip)return;
  const {id}=shutterGrip;
  shutterGrip=null;
  shutter.style.removeProperty('--pan-x');shutter.style.removeProperty('--pan-y');
  if(shutter.hasPointerCapture(id))shutter.releasePointerCapture(id);
}
function setAutoPan(enabled){
  enabled=enabled&&touchDisplay.matches;
  if(shutter.classList.contains('panMode')===enabled)return;
  cancelShutterGrip();
  shutter.classList.toggle('panMode',enabled);
  const symbol=shutter.querySelector('i');
  symbol.dataset.icon=enabled?'drag':'camera';
  symbol.innerHTML=icon(symbol.dataset.icon);
  shutter.title=enabled?'推摇杆移镜，轻推微调，松手停止':manualTitle;
  shutter.setAttribute('aria-label',enabled?'移镜摇杆，轻推微调，仅鸟类合焦时自动拍摄':manualLabel);
  if(touchDisplay.matches)canvas.setAttribute('aria-label',enabled?'左摇杆移动，举镜后拖动移镜，合焦自动拍摄':sceneLabel);
  mobileHint.innerHTML=enabled?'推摇杆移镜<br>按住白色快门连拍':manualHint;
}
shutter.onpointerdown=manualShutter.onpointerdown=e=>{
  const button=e.currentTarget;
  const pan=button===shutter&&shutter.classList.contains('panMode');
  if(e.button!==0||!hold||button.disabled)return;
  // A new primary touch cannot be the old thumb still holding the shutter.
  if(!pan&&manualGrip&&(e.pointerId===manualGrip.id||
      (e.pointerType==='touch'&&e.isPrimary&&manualGrip.type==='touch')))releaseManual();
  if(pan?shutterGrip:manualGrip)return;
  e.preventDefault();
  button.setPointerCapture(e.pointerId);
  if(!pan){
    // Keep ownership through thumb drift, even when tracking with another
    // finger. Only the matching release or cancellation ends this press.
    manualGrip={button,id:e.pointerId,type:e.pointerType};
    Pursuit.press(e.pointerId);
    return;
  }
  const r=shutter.getBoundingClientRect();
  const origin=position({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
  shutterGrip={id:e.pointerId,...origin,radius:r.width*.34,vx:0,vy:0};
  steerLens(e);
};
function steerLens(e){
  const s=shutterGrip;
  if(!hold||s?.id!==e.pointerId)return;
  const {x,y}=position(e),dx=x-s.x,dy=y-s.y;
  const d=Math.hypot(dx,dy),fraction=Math.min(1,d/s.radius);
  const speed=Handling.stick(fraction)**1.45/Math.max(1,d);
  s.vx=dx*speed;s.vy=dy*speed;
  const reach=fraction*s.radius*.77/Math.max(1,d);
  shutter.style.setProperty('--pan-x',dx*reach+'px');
  shutter.style.setProperty('--pan-y',dy*reach+'px');
}
shutter.onpointermove=steerLens;
function panStick(dt){
  if(!shutterGrip||!AutoShot.active||!hold||travel)return;
  const gain=dt*cam.h*1.8*touchRates[touchGain];
  nudge(-shutterGrip.vx*gain,-shutterGrip.vy*gain);
}
function endShutter(e){
  if(manualGrip?.id===e.pointerId)releaseManual();
  if(shutterGrip?.id===e.pointerId)releasePan();
}
window.addEventListener('pointerup',endShutter,true);
window.addEventListener('pointercancel',endShutter,true);
for(const button of [shutter,manualShutter]){
  button.onlostpointercapture=endShutter;
  button.onclick=e=>{
    if(!button.classList.contains('panMode')&&e.detail===0&&!e.pointerType)shoot();
  };
}
// Safari sends trackpad pinch as a cumulative scale rather than wheel ticks.
canvas.addEventListener('gesturestart',e=>{
  if(touchDisplay.matches||!hold||CameraKit.optic.mm)return;
  e.preventDefault();pinchLens={view:hold,mm:tele};
});
canvas.addEventListener('gesturechange',e=>{
  if(!pinchLens||pinchLens.view!==hold||!Number.isFinite(e.scale))return;
  e.preventDefault();setZoom(pinchLens.mm*e.scale);
});
canvas.addEventListener('gestureend',()=>{pinchLens=null});
canvas.onwheel=e=>{
  e.preventDefault();
  ctrlAlone=false;
  if(!ready||dialog.open||FieldMap.visible)return;
  const unit=e.deltaMode===1?16:e.deltaMode===2?cam.h:1;
  const dx=e.deltaX*unit,dy=e.deltaY*unit;
  if(!hold){if(!travel)nudge(-dx,-dy);return}
  // Trackpads send both axes on a single swipe. Ignore incidental zoom
  // while following a bird horizontally. Pinch is a Ctrl-wheel gesture.
  const fine=e.shiftKey ? .35 : 1;
  if(!e.ctrlKey&&Math.abs(dx)>Math.abs(dy)){
    nudge(-dx*fine,0);
  }else setZoom(tele*Math.exp(clamp(-dy*(e.ctrlKey?.014:.00155)*fine,-.36,.36)));
};
$('ruler').innerHTML='<i></i>'.repeat(31);
const slider=$('zoomSlider'),rail=slider.parentElement;
slider.oninput=e=>setZoom(+e.target.value);
// End pointer editing with the drag. Tab users keep native range arrows.
slider.onpointerup=slider.onpointercancel=slider.onlostpointercapture=()=>slider.blur();
// A rotated native range may keep tracking the physical screen X axis.
// The rail handles touch directly, the native input remains keyboard accessible.
function scrub(e){
  if(!hold||!rail.hasPointerCapture(e.pointerId))return;
  const box=rail.getBoundingClientRect();
  const fraction=turned?(e.clientY-box.top)/box.height:(e.clientX-box.left)/box.width;
  const {near,far}=CameraKit.optic;
  setZoom(near+(far-near)*clamp(fraction,0,1));
}
rail.onpointerdown=e=>{
  if(!touchDisplay.matches||!hold||e.button!==0)return;
  e.preventDefault();rail.setPointerCapture(e.pointerId);scrub(e);
};
rail.onpointermove=scrub;
$('closer').onclick=()=>setZoom(tele+50);
$('further').onclick=()=>setZoom(tele-50);


$('place').onclick=locations;$('task').onclick=()=>PostOffice.tracking()?PostOffice.open():targets(cam.place);
$('book').onclick=book;$('album').onclick=album;$('help').onclick=help;
function setAudio(value){
  if(!value){CallTrail.silence();$('callHint').hidden=true;callers.forEach(btn=>btn.source=null)}
  volume=value;audio.enable(value);store.set('volume',value?'on':'off');
  $('audio').innerHTML=icon(value?'audio':'silent');
  $('audio').title=value?'关闭声音':'开启声音';$('audio').setAttribute('aria-label',$('audio').title);
}
$('audio').onclick=()=>setAudio(!volume);
$('fullscreen').hidden=!FieldScreen.supported;
$('fullscreen').onclick=FieldScreen.toggle;
FieldScreen.init(active=>{
  const button=$('fullscreen');
  button.innerHTML=icon(active?'shrink':'open');
  button.title=active?'退出全屏':'全屏';
  button.setAttribute('aria-label',button.title);
});
function fitView(){
  turnedBounds=pad.box=null;
  const changed=orient();
  if(!ready||(!changed&&cam.w===canvas.clientWidth&&cam.h===canvas.clientHeight))return;
  // A browser toolbar or a physical rotation can resize without changing aspect.
  // Never keep a cancelled thumbstick running, but preserve a latched lens.
  const latched=hold?.type==='button'||hold?.type==='toggle';
  const before=cam.w<cam.h;
  if(latched){
    cancelShutterGrip();clearTimeout(holdTimer);releaseRest();resetStick();pointers.clear();clearFieldKeys();ctrlAlone=false;
    lastMouse=null;stopScan();Pursuit.reset();clearFocus();
  }else releaseAll();
  World.resize();
  if(!cam.bio&&!CameraKit.optic.mm&&before!==(cam.w<cam.h)){
    tele=CameraKit.clampZoom(defaultLens());
    if(latched){
      if(travel)travel.mm=CameraKit.view();
      else cam.mm=CameraKit.view();
    }
  }
  group=World.flock(clock);lens();
}
window.addEventListener('resize',fitView);
window.visualViewport?.addEventListener('resize',fitView);
touchDisplay.addEventListener?.('change',fitView);
if(window.ResizeObserver)new ResizeObserver(fitView).observe(canvas);
window.addEventListener('pointerdown',()=>{
  ctrlAlone=false;
  audio.unlock();
  if(ready)Atlas.hideNote();
},{capture:true});
function leaveFieldInput(){exitRoam();releaseAll()}
let movementInterrupted=false;
function interruptFieldInput(){
  if(ready&&!dialog.open&&keys.size>Number(keys.has('slow')))movementInterrupted=true;
  leaveFieldInput();
}
window.addEventListener('blur',interruptFieldInput);
window.addEventListener('focus',()=>{
  if(movementInterrupted&&ready&&!dialog.open)toast('移动已停止 · 重新按住方向键或 WASD 继续',2200);
  movementInterrupted=false;
});
document.addEventListener('visibilitychange',()=>{frameTime=performance.now();if(document.hidden)interruptFieldInput()});
function fieldKey(e){
  // Key positions stay usable when a desktop IME reports "Process".
  if(/^Key[A-Z]$/.test(e.code))return e.code[3].toLowerCase();
  if(e.code==='Space')return ' ';
  return e.key.toLowerCase();
}
document.onkeyup=e=>{
  const key=fieldKey(e);
  if(cam.bio)BioCam.key(key,false);
  if(e.key==='Control'){
    if(ctrlAlone)toggleCrouch();
    ctrlAlone=false;
  }
  if(e.key==='Shift'){
    shiftKeys.delete(e.code||e.location);
    if(!shiftKeys.size)keys.delete('slow');
  }
  if(key===' ')Pursuit.release('key');
  keys.delete(walkKeys[key]||e.key);
  if(key==='f'&&hold?.type==='key')lower();
};
document.onkeydown=e=>{
  audio.unlock();
  // Toggle on a standalone Ctrl tap only, preserving browser shortcuts.
  if(!e.repeat)ctrlAlone=false;
  if(!ready||dialog.open||$('lesson').open||e.defaultPrevented||
     e.target.isContentEditable||e.target.matches?.('textarea,select,input:not(#zoomSlider)'))return;
  if(e.key==='Control'&&!e.repeat&&!e.metaKey&&!e.altKey&&!e.shiftKey)ctrlAlone=true;
  // macOS can swallow letter keyups while Command is down.
  if(e.key==='Meta'){
    clearFieldKeys();Pursuit.release('key');
    if(hold?.type==='key')lower();
  }
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  const key=fieldKey(e);
  // Let the browser activate the focused control exactly once.
  if((key===' '||key==='enter')&&e.target.matches?.('button,summary'))return;
  Atlas.hideNote();
  if(!hold&&!e.repeat&&(e.key==='1'||e.key==='2')){
    const button=callers[+e.key-1];
    if(button.offsetWidth){e.preventDefault();selectCaller(button.source);return}
  }
  if(e.key==='Escape'){if(FieldInsects.searching)FieldInsects.search(false);focusScene();leaveFieldInput();return}
  if(key==='f'&&(hold?.type==='swap'||hold?.type==='toggle')&&!e.repeat){lower();return}
  if(key==='z'&&!e.repeat&&!LiveRoom.self){Macro.switchToMacro();return}
  if(e.key==='Shift'){shiftKeys.add(e.code||e.location);keys.add('slow');return}
  if(cam.aboard&&key==='r'){e.preventDefault();if(!e.repeat)toast('靠岸下船后可导航回码头');return}
  if(cam.bio&&BioCam.key(key,true)){e.preventDefault();return}
  if(cam.bio&&(key==='u'||key==='r')){e.preventDefault();if(!e.repeat)BioCam.recall();return}
  if(key==='u'){e.preventDefault();if(!e.repeat){if(cam.place===6&&!cam.ride)Ferry.open();else FieldDrive.menu()}return}
  if(cam.place===6&&cam.aboard&&key==='g'){e.preventDefault();if(!e.repeat)Ferry.toggle();return}
  if(cam.ride?.kind==='wrc'&&['q','e','m',' '].includes(key)){
    e.preventDefault();
    if(key===' ')keys.add(key);
    else if(!e.repeat)FieldDrive.key(key);
    return;
  }
  if(key==='e'&&!e.repeat){e.preventDefault();CameraPower.change();return}
  const arrow=arrows.includes(e.key);
  if(arrow||Object.hasOwn(walkKeys,key)){
    if(arrow&&e.target===slider&&hold)return;
    e.preventDefault();
    if(!e.repeat){
      keys.add(arrow?e.key:walkKeys[key]);
      if(arrow&&hold)panArrows(1/60);
    }
    return;
  }
  if(cam.ride){
    e.preventDefault();
    if(!e.repeat){
      if(key==='h')clue();else FieldDrive.key(key);
    }
    return;
  }
  const zoomKey=key==='+'||key==='='||key==='-';
  if(zoomKey||key==='i'||key==='c'){
    e.preventDefault();
    if(!hold){if(!e.repeat)toast(cam.bio?'先按 Q 打开图传':'请先按 Q 或按住右键举镜');return}
    if(key==='c'&&CameraKit.mode==='dot'){if(!e.repeat)toast('切换到 EVF 取景器后可调整对焦点');return}
    if(zoomKey&&CameraKit.optic.mm){if(!e.repeat)toast('当前为定焦镜头，无法变焦');return}
  }
  if(zoomKey)return setZoom(tele+(key==='-'?-30:30));
  if(key===' '||key==='q'||key==='f')e.preventDefault();
  if(e.repeat)return;
  const action={t:AutoShot.toggle,c:third,i:CameraKit.cycleAperture,n:()=>$('minimap').click(),k:CameraKit.open,g:toggleTrees,r:()=>{releaseAll();Waypoint.home()},
    ' ':()=>hold?Pursuit.press('key'):jump.click(),
    f:()=>lift('key',lastMouse?.x,lastMouse?.y),
    q:()=>hold?lower():lift('toggle',lastMouse?.x,lastMouse?.y),
    h:clue,m:locations,l:Rescue.open,j:PostOffice.open,b:book,p:album,v:toggleRoam,'?':help}[key];
  if(action){e.preventDefault();action()}
};

function panel(title,meta,html,mode='',back){
  audio.stop();
  if(window.XY_ENTERED){exitRoam();releaseAll();dismissReceipt();hideTips()}
  dialog.className=mode;
  $('panelTitle').textContent=title;
  $('panelMeta').textContent=meta;
  $('albumWalk').hidden=true;
  $('microLink').hidden=title!=='我的图鉴'&&title!=='我的相册';
  $('microLink').textContent=title==='我的相册'?'微距相册':'昆虫图鉴';
  $('panel').innerHTML=html;
  $('back').hidden=!back;
  $('back').onclick=back||null;
  if(!dialog.open)dialog.showModal();
  $('panel').scrollTop=0;
  dialog.focus({preventScroll:true});
}
$('close').onclick=()=>dialog.close();
dialog.onclick=e=>{
  if(e.target!==dialog||$('close').disabled)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
};
// panel() already clears input on entry. The asynchronous close event can
// arrive after the first movement key on the way to a new pin.
dialog.onclose=()=>{if(!dialog.open){audio.stop();Showcase.dispose();PanGyro.reset();$('panel').replaceChildren()}};
let packReady=false;
function mountainProgress(){
  const day=localBirds(4),night=localBirds(5);
  const all=new Set([...day,...night].map(b=>b.id));
  return {total:all.size,n:[...all].filter(id=>mountainRecords.has(id)).length};
}
function showPeriod(){
  const i=Atlas.selected,button=$('periodProgress');
  button.hidden=i!==4&&i!==5&&i!==8;
  if(button.hidden)return;
  if(i===8){
    button.textContent='北雁湖 · 已拍 '+count(i)+'/'+localBirds(i).length;
    button.title='查看北雁湖图鉴';
    button.disabled=!packReady;button.onclick=()=>Guide.open(i);
    return;
  }
  const {n,total}=mountainProgress(),period=i===4?'日间':'夜观';
  button.textContent='全时段 '+n+'/'+total+'\n'+period+' '+count(i)+'/'+localBirds(i).length;
  button.title='查看大蜀山'+period+'图鉴';
  button.disabled=!packReady;
  button.onclick=()=>Guide.open(i);
}
$('atlas').addEventListener('sitechange',showPeriod);
$('newOuting').onclick=()=>{
  if(ready||!$('returnSite').hidden||shooting||Macro.saving)return;
  panel('结束本轮？','', '<p>重新出发会补满两块电池和存储卡。已保存的照片与图鉴都会保留。</p>'+
    '<div class="prefsActions"><button id="keepPack">继续本轮</button><button id="resetPack">结束并补给</button></div>','fieldPrefs');
  $('keepPack').onclick=()=>dialog.close();
  $('resetPack').onclick=()=>{AutoShot.endOuting();showProgress();dialog.close()};
};
function showProgress(){
  showPeriod();
  const {used,card}=CameraPower.summary();
  $('outingLeft').hidden=!used;
  $('outingLeft').textContent=card?'存储卡余 '+card+' 张':'存储卡已拍满';
  $('newOuting').hidden=!used||!$('returnSite').hidden;
  $('homeCount').textContent=anyCount()+' / '+birds.length;
  document.querySelectorAll('.region').forEach(card=>{
    const i=+card.dataset.scene;
    const {n,total}=i===4?mountainProgress():{n:count(i),total:localBirds(i).length};
    let label=card.querySelector('small');
    if(!label){label=document.createElement('small');card.appendChild(label)}
    label.textContent=(i===4?'昼夜 ':'已拍 ')+n+'/'+total;
  });
}
// The quick, local undo ends on departure. A signed-in player can still
// merge the previous cloud journal from the profile after this notice expires.
let memoryBackup=null,memoryTimer;
function endMemoryNotice(){
  clearTimeout(memoryTimer);
  memoryBackup=null;
  $('memoryStatus').textContent='';
  $('forget').hidden=false;$('undoForget').hidden=true;
}
$('atlas').addEventListener('depart',endMemoryNotice);
async function changeMemory(undo){
  if($('atlas').hidden||shooting||$('forget').disabled||undo!==!!memoryBackup)return;
  clearTimeout(memoryTimer);
  if(!undo&&!anyCount()&&!mountainRecords.size&&!lakeRecords.size&&!islandRecords.size){
    $('memoryStatus').textContent='还没有记录鸟种';
    memoryTimer=setTimeout(endMemoryNotice,2400);return;
  }
  const buttons=['forget','undoForget','enterSite','lessonOpen','hostRace','returnSite','homeGuide','accountOpen','rankOpen'].map($);
  buttons.forEach(b=>b.disabled=true);
  try{
    if(undo){
      const old=memoryBackup;
      await FieldAccount.undo();
      await db.restore(old.album);
      for(const id of old.lake)lakeRecords.add(id);
      for(const id of old.mountain)mountainRecords.add(id);
      for(const id of old.island)islandRecords.add(id);
      target=old.target;
      memoryBackup=null;
    }else{
      await FieldAccount.reset();
      try{
        memoryBackup={lake:[...lakeRecords],mountain:[...mountainRecords],island:[...islandRecords],target,album:await db.forget()};
      }catch(e){
        if(FieldAccount.user)await FieldAccount.undo();
        throw e;
      }
      lakeRecords.clear();mountainRecords.clear();islandRecords.clear();
      if(window.XY_ENTERED)target=Wildlife.starters(cam.place,cam.season)[0];
    }
    persistSites();journal=await db.journal();
    if(undo||!FieldAccount.user)FieldAccount.changed();
    if(window.XY_ENTERED)updateGoal();
    showProgress();
    $('forget').hidden=!undo;$('undoForget').hidden=undo;
    $('memoryStatus').textContent=undo?'已恢复图鉴':'已清空图鉴，照片已保留';
  }catch{
    $('memoryStatus').textContent=FieldAccount.user?'未确认结果，请刷新后在个人资料检查图鉴。':undo?'恢复失败，请重试':'未能清空，记录已保留';
  }finally{
    buttons.forEach(b=>b.disabled=false);
    memoryTimer=setTimeout(endMemoryNotice,memoryBackup?10000:2600);
  }
}
$('forget').onclick=()=>changeMemory(false);
$('undoForget').onclick=()=>changeMemory(true);
let queuedGoal;
function locations(){
  if(!ready)return;
  if(cam.bio)BioCam.recall(true);
  if(cam.ride&&!LiveRoom.self){toast('请先下车再更换地图');return}
  if(LiveRoom.self){LiveRoom.show();return}
  if(dialog.open)dialog.close();
  exitRoam();releaseAll();dismissReceipt();hideTips();
  ready=false;
  Atlas.open(cam.place,i=>{
    const goal=queuedGoal;queuedGoal=undefined;
    if(LiveRoom.waiting||i!==cam.place||(Atlas.seasonal(i)&&cam.season!==Atlas.season)){locationChange(i,goal);return}
    World.resize();PanGyro.reset();ready=true;frameTime=performance.now();CameraKit.resume();BirdRace.arrive();
    const gate=Atlas.takeGate();
    if(gate!=null)Waypoint.mark(i===8?Beiyan.plan.stations[gate]:Shushan.stations[gate]);
    if(goal!=null){CallTrail.clear();chosenSpecies=target=goal;updateGoal();requestTarget(goal)}
  });
  showProgress();
}
function spawnPhotoView(station){
  if(cam.bio)BioCam.recall(true);
  Object.assign(cam,{x:station.x,z:station.z,y:1.62-.62*cam.stance+World.footing(station.x,station.z),
    yaw:station.yaw,pitch:station.pitch,bob:0,sway:0,blocked:false});
}
function openFieldMap(){
  if(!ready||dialog.open)return;
  if(cam.bio){toast('收回设备后可使用地图导航');return}
  if(cam.place===6){Ferry.open(true);return}
  FieldMap.open(cam);
}
FieldMap.connect(openFieldMap);
function chooseBird(id,preferredSite){
  const b=birds[id];
  if(LiveRoom.self&&((preferredSite>=0&&preferredSite!==4)||!belongsHere(4,b)||!Wildlife.present(id,1))){
    dialog.close();toast('换地图或季节前，请先退出真人房。');return
  }
  dialog.close();
  const place=Number.isInteger(preferredSite)&&habitats[preferredSite]&&belongsHere(preferredSite,b)?preferredSite:
    window.XY_ENTERED&&belongsHere(cam.place,b)?cam.place:guidePlace(b);
  if(!$('atlas').hidden){queuedGoal=id;Atlas.go(place,id);return}
  if(place!==6)Atlas.follow(id);
  if(place!==cam.place||(Atlas.seasonal(place)&&cam.season!==Atlas.season))locationChange(place,id);
  else{CallTrail.clear();chosenSpecies=target=id;updateGoal();requestTarget(id)}
}
function targets(i){
  const tip=Encounters.bulletin();
  const visitors=[...new Set(Wildlife.ids().filter(id=>id>=30||Wildlife.rotatingPitta(i,id)).concat(i===7||i===4?Soaring.ids():[],i===4?[224,3,4,245]:i===7?World.foragingVisitors:[]))].map(id=>birds[id]);
  if(trailVisitor(i,4)&&World.trailFlock)visitors.push(birds[4]);
  const listed=new Set([...visitors,...residents(i)].map(b=>b.id));
  const unseen=localBirds(i).filter(b=>!recorded(i,b)).length;
  const next=pending(i);
  const gate=Encounters.atGate?.();
  const gateTip=gate&&next==null&&unseen>0?'<p class="muted">山门口只有常见和少见鸟；往山里走，稀有和珍稀鸟在深处。</p>':'';
  const nextOffer=next!=null&&!listed.has(next)?'<button class="textBtn fieldTip" data-id="'+next+'">'+icon('pin')+'下一只未拍 · '+birds[next].name+'　去守候</button>':'';
  panel('拍摄目标',habitats[i][0]+' · '+count(i)+' / '+localBirds(i).length+' · 未拍 '+unseen+(gate?' · 山门口':''),
    '<div class="targetIntro">'+(chosenSpecies===target?
      '<button class="secondary" id="listenNearby">'+icon('waves')+'改为就近听声</button>':
      '听声优先找附近的鸟。点鸟卡可指定鸟种。')+
    '<button class="textBtn" id="browseSite">'+icon('book')+'本地图鉴</button>'+
    '<button class="textBtn" id="browseUnseen">'+icon('book')+'只看未拍</button></div>'+
    gateTip+nextOffer+
    (tip?'<button class="textBtn fieldTip" data-id="'+tip.id+'">'+icon('pin')+'今日鸟情 · '+tip.name+'　'+(Wildlife.ids().includes(tip.id)?'已到场':'去守候')+'</button>':'')+
    '<div class="birdGrid">'+[...visitors,...residents(i)].map(b=>Guide.card(b,i)).join('')+'</div>'+
    '<button id="different" class="textBtn">'+icon('pin')+'切换观鸟地</button>');
  PostOffice.door(()=>targets(i));
  dialog.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>chooseBird(+el.dataset.id,i));
  $('different').onclick=locations;
  $('browseSite').onclick=()=>Guide.open(i);
  $('browseUnseen').onclick=()=>Guide.resume({site:i,state:'unseen'});
  if($('listenNearby'))$('listenNearby').onclick=()=>{
    dialog.close();chosenSpecies=null;CallTrail.clear();drawCaller();clue();
  };
}
function book(){Guide.open()}
function detail(id){Guide.detail(id)}
$('homeGuide').onclick=book;
function album(){
  gallery();
}
function gallery(series){
  const entries=[],groups=new Map();
  for(const p of photos){
    if(series!=null&&p.series!==series)continue;
    const batch=series==null&&p.series!=null?groups.get(p.series):null;
    if(batch){
      batch.count++;
      if((p.sharp??-1)>(batch.cover.sharp??-1)||
         p.sharp===batch.cover.sharp&&p.score>batch.cover.score)batch.cover=p;
    }else{
      const entry={cover:p,count:1};
      if(p.series!=null)groups.set(p.series,entry);
      entries.push(entry);
    }
  }
  if(series!=null&&!entries.length)return album();
  panel(series!=null?'连拍照片':'我的相册',(series!=null?entries.length:photos.length)+' 张',
    (entries.length?'<div class="gallery">'+entries.map(({cover:p,count},i)=>
      '<button data-shot="'+i+'"><img loading="lazy" decoding="async" alt="" src="'+validImage(p.thumb)+'"><span>'+
      (p.bird===null?'风景':birds[p.bird].name)+'<b>'+(count>1?'连拍 '+count+' 张 ›':p.bird===null?habitats[p.place][0]:(+p.score)+' 分')+'</b></span></button>').join('')+'</div>':
      '<div class="empty">'+icon('image')+'<h3>还没有照片</h3><p>' +(touchDisplay.matches?AutoShot.active?'举镜后推右摇杆跟鸟，合焦后自动拍摄。':'点举镜后可随时拍风景，锁定鸟眼后拍摄可记录鸟种。':'按 Q 或按住右键举镜，合焦后按左键或空格拍照。')+'</p><button class="primary" id="resume">继续找鸟</button></div>')+
    '<p class="muted">'+(FieldAccount.user?'账号同步图鉴摘要，照片原片仅保存在本机。':'相册和图鉴仅保存在本机。')+'更换设备前，请分别备份鸟类和微距相册。</p>','',series!=null?album:null);
  if(series==null)PostOffice.door(album);
  if(BirdWalk.available()){
    $('albumWalk').hidden=false;
    $('albumWalk').textContent=BirdWalk.label();
    $('albumWalk').onclick=()=>BirdWalk.open();
  }
  if(!photos.length)$('resume').onclick=()=>dialog.close();
  dialog.querySelectorAll('[data-shot]').forEach(el=>el.onclick=()=>{
    const {cover,count}=entries[+el.dataset.shot];
    if(count>1)gallery(cover.series);
    else showPhoto(cover,'',false,series);
  });
}
function download(p){
  const link=document.createElement('a');
  link.href=validImage(p.src);link.download='旷野之翼-'+(p.bird===null?'风景':birds[p.bird].name)+'-'+Number(p.time)+'.jpg';
  document.body.append(link);link.click();link.remove();
}
function showPhoto(p,status='',transient=false,series,returnTo){
  const back=returnTo||(()=>gallery(series));
  const scene=p.bird===null,b=scene?{name:'风景照片'}:birds[p.bird],done=!scene&&b.id<30&&residentGoal(p.place)==null;
  const other=habitats.slice(1).map((_,n)=>(p.place+n+1)%habitats.length).find(i=>residentGoal(i)!=null);
  const nextPlace=done && other!=null && !!status;
  const when=new Date(Number(p.time)).toLocaleDateString('zh-CN');
  const lensInfo=(remotePhoto(p)?'':CameraKit.caption(p))+magnification(p);
  const meta=habitats[p.place][0]+(p.remote==='bird'?' · 仿生鸟航拍':p.remote==='duck'?' · 仿生鸭船':'')+(p.trigger==='auto'?' · 自动拍摄':p.trigger==='manual'?' · 手动拍摄':'')+(Atlas.seasonal(p.place)&&Atlas.caption[p.season]?' · '+Atlas.caption[p.season]:'')+'　·　'+(p.pan?'飞版摇拍':p.flight?'飞行抓拍':p.habitat?'生境摄影 · '+when:status||when)+(p.gyro?' · 陀螺仪':'')+(p.guest?' · 过境':'');
  const scores=[['对焦',+p.sharp,45],['构图',+p.compose,30],[p.habitat?'生境':'占比',+p.size,25]];
  panel(b.name,meta,
    '<div class="resultGrid"><div class="photo"><button id="photoZoom" aria-label="双指缩放或点击放大，再点还原"><img src="'+validImage(p.src||p.thumb)+'" alt="'+b.name+'的照片"><small>双指缩放</small></button><div>'+lensInfo+'　'+p.speed+'　'+p.fstop+'　ISO '+Number(p.iso)+'</div></div>'+
    '<div class="score">'+(scene?'<h3>'+habitats[p.place][0]+'</h3>':'<div class="points"><strong>'+Number(p.score)+'</strong> / 100 分</div>'+
    scores.map(([label,n,max])=>'<div class="rating"><span>'+label+'</span><div><i style="width:'+100*n/max+'%"></i></div><b>'+n+'</b></div>').join(''))+
    '<p id="critique"></p><div class="resultBtns"><button class="primary" id="continue">'+
      (status?(nextPlace?'下一站 · '+habitats[other][0]:'继续拍摄'):returnTo?'返回手记':series!=null?'回到连拍':'回到相册')+
      '</button><button class="secondary" id="download" title="下载照片" aria-label="下载照片">'+icon('download')+'下载原图</button></div>'+
    (status?'':'<button id="remove" class="textBtn">'+icon('trash')+'删除照片</button>')+
    '</div></div>','result',status?null:back);
  $('critique').textContent=transient?'本地存储空间不足或已禁用，照片仅本次可见，请下载。':scene?'自由拍摄 · '+when+'，不计入图鉴或鸟赛。':p.note;
  const save=$('download'),image=$('photoZoom').querySelector('img');
  save.onclick=()=>download(p);
  if(!p.src){
    save.disabled=true;
    const caption=save.innerHTML;
    save.textContent='读取原图中…';
    db.original(p.id).then(full=>{
      if(!save.isConnected||!dialog.open)return;
      if(!full?.src)throw Error('原图不可用');
      p=full;image.src=validImage(full.src);
      save.innerHTML=caption;save.disabled=false;
    }).catch(()=>{if(save.isConnected)save.textContent='原图读取失败'});
  }
  FieldMedia.zoom($('photoZoom'));
  $('continue').onclick=()=>{
    if(!status)return back();
    dialog.close();
    if(nextPlace)locationChange(other);
  };
  if(!status)$('remove').onclick=()=>{
    panel('删除这张照片？','',
      '<p>这张照片将从相册移除。图鉴记录不受影响。</p><div class="resultBtns confirm"><button id="cancel" class="secondary">取消</button><button class="primary" id="delete">确认删除</button></div>','compact');
    $('cancel').onclick=()=>showPhoto(p,'',false,series,returnTo);
    $('delete').onclick=async()=>{
      try{await db.remove(p.id);photos=await db.directory();updateGoal();back()}
      catch{$('delete').textContent='删除失败'}
    };
  };
}
function densityLabel(){
  const b=$('density');
  b.hidden=!TrailGS.active;
  const high=TrailGS.quality==='high';
  b.innerHTML='<i></i><span>3DGS</span>'+(high?'高清':'流畅');
  b.classList.toggle('refining',TrailGS.loading);
  const pct=TrailGS.percent;
  b.dataset.pct=pct+'%';
  b.style.setProperty('--progress',pct+'%');
  b.title=TrailGS.loading?'高斯泼溅细节已加载 '+pct+'%，可以继续拍摄':'切换取景画质和林道细节 (G)';
  b.setAttribute('aria-pressed',String(high));
}
window.addEventListener('grovechange',densityLabel);
window.addEventListener('scenequalitychange',()=>{
  if(ready)World.resize();
  densityLabel();
});
window.addEventListener('groveprogress',()=>{
  const b=$('density'),pct=TrailGS.percent+'%';
  if(b.dataset.pct===pct)return;
  b.dataset.pct=pct;b.style.setProperty('--progress',pct);
  b.title='高斯泼溅细节已加载 '+pct+'%，可以继续拍摄';
});
window.addEventListener('groveretry',()=>{if(TrailGS.active)toast('网络较慢，保留当前细节。切换画质可重试。')});
function switchDensity(){
  TrailGS.setQuality(TrailGS.quality==='low'?'high':'low');
  toast('实景林道 · '+(TrailGS.quality==='high'?'高清':'流畅')+(TrailGS.loading?' · 正在补充细节':' · '+(TrailGS.stats().count/10000).toFixed(1)+' 万点'));
}
$('density').onclick=switchDensity;
function toggleTrees(){
  if(cam.place>=3){openFieldMap();return}
  if(TrailGS.active){switchDensity();return}
  const count=World.setSplats(!World.splats);
  toast(World.splats?'远景树冠 · 高斯泼溅实验（'+count+' 点）':'远景树冠 · 三维模型');
}
function help(){
  const phone=touchDisplay.matches;
  const steps=phone?[
    ['drag','行走','横握手机，左手推摇杆，右手滑屏转向。轻推缓步。向前推满是行走，再上推到「跳跃」就能边走边跳。回拉进圈可再跳。左下蹲下。把摇杆滑到「下蹲」，拉回再滑过去就起身。也可以直接点按。竖屏锁定时，手机顶端朝左。'],
    ['waves','找鸟','点「听声」找 60 米内的鸟。看左侧箭头和距离，慢慢转向，箭头朝上时看前方。没提示就换个地方听。靠近时点「下蹲」慢走。'],
    ['focus','举镜','白点对准鸟，点金色「举镜」。慢拖微调，快滑追拍。变焦镜头可双指缩放或滑动焦距条。'],
    ['camera','拍摄','等绿框锁住鸟眼，轻点白色快门拍一张，按住连拍，松开停止。点「收镜」回到观察。没锁定鸟时也能拍风景。'],
    ['book','收藏','图鉴可导出和恢复存档。灰色鸟种拍到后会点亮，点相册可查看原图。']
  ]:[
    ['drag','步行','W / S 前进、后退，A / D 左右侧移，未举镜时方向键也能走。空格跳跃，举镜时空格拍摄。按住 Shift 缓步，轻按 Ctrl 蹲下或起身。按 R 导航回入口。'],
    ['pin','找鸟','单击画面或按 V 环视，点「听声」或按 H 找 60 米内的近鸟。看左侧箭头和距离，箭头朝上就看前方。没提示就换个地方听。靠太近会惊飞鸟儿，轻按 Ctrl 蹲走，惊飞距离减半。'],
    ['meter','鼠标','按 Esc 退出环视，光标可自由点菜单。按住左键可拖动画面，松开即停。'],
    ['focus','举镜','用中央白点或鼠标指向鸟，按 Q 举镜，再按一次收镜。也可按住右键或 F，松开收镜。'],
    ['plus','跟焦','滑动触控板、移动鼠标或按方向键跟拍，按住 Shift 微调。双指上下滑、捏合、滚轮或 + / − 变焦（定焦除外），双指横滑平移。把框对准鸟身，停稳等框变绿，焦点越靠近鸟眼得分越高。'],
    ['camera','快门','轻按左键或空格拍一张，按住连拍，松开即停。鸟会自行换位置，跟上飞行中的鸟，还能记录飞行抓拍。'],
    ['meter','G 键',cam.aboard?'收镜后按 G 停船或续航。':cam.place===6?'按 G 打开本岸导览。乘船时按 G 停船或续航。':
      cam.place>=3?'按 G 打开选站地图。'+(cam.place===4||cam.place===5?'驾驶时按 G 自动上山，再按停止。':''):
      TrailGS.active?'按 G 或点左上角 3DGS 切换高清和流畅。':'按 G 切换远景树冠的渲染方式。'],
    ['book','收藏','按 B 查看图鉴或导出备份，按 P 翻相册。灰色鸟种拍到后会点亮。']
  ];
  if(!desktopApp&&!phone&&matchMedia('(any-pointer:coarse)').matches)steps.splice(6,0,['pointer','触屏','横握手机，左手推摇杆行走，右手滑动转向。点金色按钮举镜，绿框时点白色快门。']);
  const bikeMap=(cam.place===4||cam.place===5)&&!LiveRoom.self;
  steps.splice(1,0,['pin','地图',(phone?'点左上角地名换地图，点小地图展开。':'按 M 选地图，按 N 展开实时地图。')+
    '轻点选目的地，长按放大，拖动微调后松手。选「自己走」跟着箭头走。'+(LiveRoom.self?'':'选「观光车直达」约 3 秒到附近路边，跟箭头步行到目的地；每次乘车后冷却 30 秒。选「沿路骑行」会沿缓坡绕行，禁骑区停在附近。停车后点「下车」。'+(phone?'推摇杆可接管。':'按 WASD 可接管。'))+
    (cam.place===6?'岛岸、山体与站点按公开数据 1:1 重构，仅作游戏导览，不用于实地导航。':ShuRegion.enabled()?'选站后打开山湖总览，可经南门来往两区。导航按米计，路线仅供游戏使用。':cam.place===4||cam.place===5?'请走门洞或路口，沿路围栏不可穿越。':'地图为游戏内尺度改编，不是现实等比地图，不能用于实地导航。')]);
  steps.splice(2,0,['camera','器材',(phone?'点右上方「器材」':'按 K 或点「器材」')+'分别装备 A 长焦和 B 微距。点「装备」选长焦套装、微距套装或热成像。热成像下暖色是鸟，举镜切回长焦。微距下走近后点虫子或对准它举镜。'+(phone?'':'电脑按 Z。')+'长焦 EVF 查看实际构图，红点保留外侧视野，框线内为拍摄范围。']);
  steps.splice(3,0,['focus','生境构图',phone?'点取景器下方的「中央」切换对焦点。点光圈值调整景深。':'举镜后，在 EVF 里点「中央」或按 C，把对焦点放在画面左侧或右侧。点光圈值或按 I 收小光圈，让周围枝叶更清晰。']);
  if(!LiveRoom.self&&!BirdRace.running){
    steps.push(['mail','山湖来信',(phone?'在相册里点「山湖来信」':'按 J 或从相册打开「山湖来信」')+'，接小禾的信或选摄影委托。拍好收镜，点信封读回信。选「自由拍摄」可暂停来信，进度保存在本机。']);
    steps.push(['leaf','归野手记',(phone?'点左上角的「主线」':'点「主线」或按 L')+'接下巡护任务。先在北雁湖望蜀台观察小白鹭，听巡护员的提示准备食物。随时可在手记中暂停，回来再继续。']);
  }
  steps.splice(4,0,['wing','抓拍飞行','鸟会自然起飞，靠得太近也会惊飞。'+(phone?'滑动跟住鸟眼，绿框亮起后轻点拍一张，按住白色快门':'移动鼠标跟住鸟眼，合焦后按住左键或空格')+'持续连拍，松开停止。跟丢时拉远镜头再找。']);
  const hasGyro=!desktopApp&&matchMedia('(any-pointer:coarse),(pointer:coarse)').matches;
  steps.push(['waves','切换目标','左侧最多显示两只刚叫过的鸟。'+(phone?'点鸟名':'点鸟名或按 1、2')+'切换目标，点「停止」收起。骑车时也可'+(phone?'点「听声锁定」':'按 H 听声')+'，停好车再下车拍。']);
  steps.push(['focus','自动拍摄',(phone?'点「自动拍摄」，推右摇杆跟鸟':'按 T 切换自动拍摄，移动鼠标跟鸟')+'，鸟合焦后自动连拍。数字是这块电池还能拍的张数。']);
  steps.push(['image','看照片',(phone?'打开相册，选一张照片，双指张开放大，拖动看细节。':'按 P 打开相册，选一张照片，点图放大。')+'再点还原。选「下载原图」保存到本机。']);
  steps.push(['camera','录像','点红点开始录制游戏画面和游戏声音，再点停止。每段最长 60 秒，结束时尝试自动下载。浏览器拦截时，30 秒内点「下载录像」。']);
  if(hasGyro)steps.splice(6,0,['gyro','摇拍','手机默认开启，按系统提示允许方向数据。右上角「陀螺仪」可关闭，下次记住选择。观察时快速横转手机可加速回望，举镜后精细跟拍。按住「回正」，将手机转回舒适角度再松开，画面方向不变。']);
  if(cam.place===6)steps.push(['drag','湖上观鸟',phone?'点小地图逛本岸，找周船长选航线。途中可以举镜，收镜后点「请停船」或「续航」。':'点小地图或按 N 逛本岸。找周船长对话或按 U 选航线。途中可举镜拍鸟，收镜后点「请停船」或按 G 停船、续航。靠岸后点「下船」。']);
  else if(cam.place===8)steps.push(['drag','隔湖望蜀','正前方是大蜀山。沿栈道找木桩上的翠鸟，也可以打开小地图骑车去三桥湿地。']);
  else if(cam.place===7)steps.push(['drag','分流岛观鹰','点小地图前往横排头大坝。朝北抬高镜头，等黑鸢和鹗掠过河谷；也可经进水闸、思源桥登上九公寨俯瞰大坝。']);
  if(bikeMap)steps.push(['drag','载具','点「载具」召唤小电驴，走近黄色共享单车点「骑单车」。'+(phone?'用左摇杆驾驶，滑屏环顾。':'W/S 前后，A/D 转向，空格停车，U 下车。')+'点「自动上山」沿路登顶，下车后举镜拍鸟。']);
  else if(!LiveRoom.self)steps.push(['drag','小电驴','点「载具」可召唤小电驴，或选「地图导航」标记目的地。点「沿路骑行」上车，途中可接管或下车。'+(cam.place===6?'过湖请先下车乘船。':'')]);
  else if(cam.place>=4)steps.push(['drag','载具',phone?'走到小电驴旁点「骑车」，也可点「载具」选车。左摇杆控制方向和速度，停车下车后举镜拍鸟。':'点「载具」或按 U 选车。W/S 前进倒车，A/D 转向。空格停车，U 下车。真人队友在 8 米内可搭乘，停车下车后举镜拍鸟。']);
  steps.push(['meter','电池','两套相机共用 2 块电池和 1 张卡。每次出发可拍 400 张。每拍 50 张掉一格，200 张后点「换电池」或按 E。两块用完后退出到首页再出发。点「装备」查看余量。']);
  steps.push(['meter','战术赛','10 分钟鸟赛会锁定器材。蹲姿更省力，收镜静止可恢复体力。']);
  // Keep the everyday actions in playing order regardless of device.
  const sections=[
    ['第一张鸟照',['行走','步行','鼠标','找鸟','切换目标','举镜','跟焦','拍摄','快门']],
    ['地图与出行',['地图','小电驴','载具','湖上观鸟','分流岛观鹰','G 键']],
    ...(!LiveRoom.self&&!BirdRace.running?[['故事与委托',['山湖来信','归野手记']]]:[]),
    ['照片、录像与图鉴',['看照片','录像','收藏','电池']],
    ['进阶拍摄与鸟赛',['自动拍摄','抓拍飞行','摇拍','触屏','生境构图','器材','战术赛']]
  ];
  const guide=sections.map(([title,labels],i)=>{
    const items=labels.map(label=>steps.find(row=>row[1]===label)).filter(Boolean);
    return '<details class="fieldGuide"'+(i?'':' open')+'><summary>'+title+'</summary><div class="steps">'+
      items.map(([ic,label,desc])=>'<div>'+icon(ic)+'<strong>'+label+'</strong><p>'+desc+'</p></div>').join('')+'</div></details>';
  }).join('');
  panel('操作指南','旷野之翼 · 自然摄影手记',
    '<div class="fieldOptions"><button id="home" class="secondary">导航回起点</button><button id="trees" class="secondary"></button></div>'+
    '<div id="'+(phone?'touchGain':'mouseGain')+'" role="group" aria-label="'+(phone?'滑动灵敏度':'鼠标灵敏度')+'"><strong>'+(phone?'滑动灵敏度':'鼠标灵敏度')+'</strong><button data-gain="fine">精细</button><button data-gain="standard">标准</button><button data-gain="fast">灵敏</button></div>'+
    (phone&&navigator.vibrate&&!reduced.matches?'<div id="haptic" role="group" aria-label="快门振动"><strong>快门振动</strong><button data-gain="off">关闭</button><button data-gain="on">开启</button></div>':'')+
    (hasGyro?'<div id="gyroGain" role="group" aria-label="陀螺仪水平快转"><strong>陀螺仪快转</strong><button data-gain="off">关闭</button><button data-gain="standard">标准</button><button data-gain="sensitive">灵敏</button></div>':'')+
    guide+'<p class="muted">地图和鸟点为游戏模拟，请勿用于实地导航。鸟声取自同种野外录音，缺录音时只提示方位。</p><button class="primary" id="resume">继续找鸟</button>','compact');
  const refresh=()=>{
    $('trees').hidden=cam.place>=3;
    if(TrailGS.active){
      $('trees').textContent='3DGS · '+(TrailGS.quality==='high'?'高清':'流畅');
      $('trees').setAttribute('aria-pressed',String(TrailGS.quality==='high'));return;
    }
    $('trees').textContent='高斯树冠 · '+(World.splats?'已开':'已关');
    $('trees').setAttribute('aria-pressed',String(World.splats));
  };
  function gainOptions(id,current,select){
    const options=$(id).querySelectorAll('button');
    const update=()=>options.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gain===current)));
    options.forEach(b=>b.onclick=()=>{current=b.dataset.gain;select(current);store.set(id,current);update()});
    update();
  }
  if(phone)gainOptions('touchGain',touchGain,value=>touchGain=value);
  else gainOptions('mouseGain',mouseGain,value=>mouseGain=value);
  if($('haptic'))gainOptions('haptic',haptic,value=>haptic=value);
  if(hasGyro)gainOptions('gyroGain',gyroGain,value=>gyroGain=value);
  refresh();$('trees').onclick=()=>{toggleTrees();refresh()};
  if(cam.place===6)$('home').textContent=cam.aboard?'航行中':Ferry.port?'导航回姥山岛码头':'导航回中庙码头';
  $('home').disabled=!!cam.ride||!!cam.aboard||!!cam.bio;
  $('home').onclick=()=>{dialog.close();if(!cam.ride&&!cam.aboard&&!cam.bio)Waypoint.home()};
  $('resume').onclick=()=>dialog.close();
}
async function init(){
  window.FieldLoad?.startup(0,'正在读取本机存档');
  const stopSampling=FramePace.sampleMenu();
  setAudio(volume);
  $('shutter').disabled=true;
  try{await Backup.mergePrevious()}
  catch{
    // Continue with the original album. The next visit can retry the import.
    $('memoryStatus').textContent='组队存档合并未完成，记录已保留。请检查空间后重试。';
  }
  window.FieldLoad?.startup(1,'正在打开相册');
  journal=await db.journal();photos=await db.directory();
  lastPhotoTime=Math.max(lastPhotoTime,photos[0]?.time||0);
  World.setSplats(new URLSearchParams(location.search).get('splat')==='1');
  restoreSites();
  window.FieldLoad?.startup(2,'正在确认登录状态');
  await FieldAccount.ready;
  PeerDemo.init();LiveRoom.init();FieldAccount.init();CameraKit.prepare();Macro.init();FieldSettings.init();FieldMedia.init(canvas);CameraPower.init(AutoShot.paint);packReady=true;$('hostRace').disabled=$('enterSite').disabled=false;
  PostOffice.init();
  showProgress();$('forget').disabled=$('homeGuide').disabled=false;
  if(window.FieldLoad)window.FieldLoad.playable();
  else $('launch')?.remove();
  window.PlayerActivity?.stage?.('home');
  const start=await Atlas.first;
  window.PlayerActivity?.stage?.('choose');
  const boot=window.XY_BOOT,mountain=start===4||start===5;
  let staged,downloaded=false;
  if(boot){
    const transfer=boot.ready.then(()=>{
      boot.done();downloaded=true;
      CameraKit.init();
      // Decode the starting birds during terrain assembly. A failed asset
      // follows the same retry path as all other first entries.
      if(mountain)World.preload(Wildlife.starters(start,Atlas.season),'high').catch(()=>{});
    });
    if(mountain){
      await Promise.race([boot.terrainReady,transfer]);
      // If the download fails, locationChange owns retry and error UI.
      const loaded=await boot.scene?.(start).then(()=>true,()=>false);
      if(loaded!==false)staged=await World.stageMountain(start,n=>{
        if(downloaded)window.FieldLoad?.field(1,n<77?'正在铺设山路':n<80?'正在生成山林':'正在布置观鸟点');
      });
    }
    await transfer;
  }else CameraKit.init();
  stopSampling();
  requestAnimationFrame(render);
  await locationChange(start,queuedGoal,staged);queuedGoal=undefined;

}
// The network watcher can load before the game. Sample again just before
// navigation: a shutter press or a match can start during the countdown.
window.webRefreshBlocker=()=>{
  if(FieldMedia.busy)return '录像结束后更新';
  if(FieldMedia.pending)return '关闭录像下载提示后更新';
  if(BirdRace.running||LiveRoom.race?.phase==='running')return '本局结束后更新';
  if(shooting||Macro.saving||Pursuit.bursting)return '拍摄保存后更新';
  if(MacroAlbum.temporary)return '有临时照片，请先下载后手动刷新';
  if(hold||travel||Macro.active)return '收镜后更新';
  if(document.querySelector('dialog[open]')||MacroAlbum.opened)return '关闭面板后更新';
  return '';
};
init().catch(error=>{
  Atlas.hideNote();
  window.FieldLoad?.fail();
  $('loadError').hidden=false;
  $('retry').textContent='加载失败，重新打开游戏';
  $('retry').onclick=()=>location.reload();
  $('retrySite').hidden=true;
  console.error(error);
});
