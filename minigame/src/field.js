const {cam,birds,habitats,clamp}=World;
const getSettings=()=>album.state.settings;
const journal=Object.create(null);
for(const [key,n] of Object.entries(album.state.guide))if(key[0]==='b')journal[key.slice(1)]=n;
let site=clamp(getSettings().site??4,0,habitats.length-1);
let kit=Shelf.choose(getSettings().body,getSettings().lens);
let macroBody=Shelf.choose(getSettings().macroBody).body;
if(macroBody.fixed)macroBody=Shelf.choose().body;
let prime=[60,100,180].includes(getSettings().prime)?getSettings().prime:100;
const reduced={matches:false};
let travel=null,raised=0;
let tele=clamp(380,kit.optic.near,kit.optic.far);
let ready=false,clock=0,group=[],target=null,hold=false,lock=null,acquire=null,shooting=false;
let mode='home',panel='',page=0,ticket=0,notice='',expires=0,flash=0;
let stage=null,view=null,spot=null,hit=null,macroIndex=2,focus=null;
let ai=[],portraitScene=null,model=null,loadingText='',dirty=true;
let songHint=null;
let call=null,soundTicket=0,hand=null,handFile='',photo=null,preview=null;
let ambient=getSettings().ambient!==false;
let iris=0,teleKit=null;
function fieldMacro(on){
  if(!on&&!teleKit)return;
  if(hold||travel){hold=false;travel=null;raised=0;cam.frame=1;lock=focus=null}
  if(on){
    if(!teleKit)teleKit={kit,tele,iris};
    const b=macroBody,l=Shelf.macroLenses(b).find(o=>o.mm===prime),mm=Math.round(prime*b.crop);
    const weight=prime===60?350:prime===100?650:1050;
    kit={body:b,optic:{...l,weight,near:mm,far:mm,mm,factor:b.crop,endF:l.f,sway:.54+weight/4300}};
    tele=mm;iris=0;
  }else{
    ({kit,tele,iris}=teleKit);teleKit=null;
  }
  cam.focusThird=0;lens();resetMotion();
}
function cycleAperture(){
  const limit=kit.body.fixed?(kit.body.id==='rx10'?11:8):16;
  iris=[4,5.6,8,11,16].find(f=>f>CameraKit.aperture(tele)&&f<=limit)||0;
}
const CameraKit={
  get mode(){return teleKit?'evf':sightMode},view:()=>finderZoom(),
  get body(){return kit.body},
  get optic(){return kit.optic},
  aperture(mm){
    const {f,endF,near,far}=kit.optic;
    return Math.max(iris,Math.round(10*(f+(endF-f)*Math.pow(clamp((mm-near)/Math.max(1,far-near),0,1),.72)))/10);
  }
};
const dialog={get open(){return !!panel||mode!=='field'}};
const $=id=>({hidden:id!=='toast'||expires<Date.now()});
function toast(text,time=2300){notice=text;expires=Date.now()+time;dirty=true}
function updateGoal(){dirty=true}
function refreshCloudKit(){
  const {body,lens:optic,sight}=getSettings();
  kit=Shelf.choose(body,optic);
  tele=clamp(tele,kit.optic.near,kit.optic.far);
  sightMode=sight==='dot'?'dot':'evf';
}
function save(settings){
  try{album.settings(settings)}catch{toast('存储空间不足，本次设置未能保存')}
}
const LiveRoom=require('./room.js')(wx,config.endpoint||config.cloud,toast,m=>{
  ai=[];BirdRace.reset();FieldInsects.search(false);setAim(false);
  if(World.clear(m.x,m.z))Object.assign(cam,{x:m.x,z:m.z,yaw:m.yaw||0,pitch:m.pitch||0});
  World.project();openPanel('live');
},p=>{
  if(p!==false)FieldDrive.receive(p);
  if(!p)lastPose='';
  if(!liveRace()){closeScope();if(panel==='intel')openPanel('')}
  if(!p&&['live','liveMap','score','motor'].includes(panel))openPanel('join');
  if(!p&&skinBack==='live')skinBack='join';
  if(!p&&portraitBack==='live')portraitBack='join';
  if(['live','score','motor','liveMap','intel'].includes(panel))dirty=true;
});
function gear(){
  const {body,optic}=kit;
  return {skin:outfit().id,long:optic.length>=265||optic.diameter>=125,white:/RF(70-200|100-500|200-800)| L\b|^FE [124]/.test(optic.name),
    rig:PeerBody.rig(body,optic)};
}
let lastPose='';
window.PeerDemo={blocks(ray){return !!model?.blocks(ray)},update(scene){
  if(scene!==portraitScene){portraitScene=scene;model=null;lastPose=''}
  const players=LiveRoom.self?LiveRoom.peers:ai;
  if(FieldDrive.available())FieldDrive.update(scene,clock,players,!!LiveRoom.self,SceneQuality.level);
  else if(LiveRoom.active)FieldDrive.dispose();
  const level=getSettings().people||'field';
  const visible=level==='off'?[]:players.filter(p=>{
    if(p.kind)return false;
    const height=inFrame(p);
    if(height<10)return false;
    p.lod=level==='lite'?0:height>(p.lod===2?106:123)?2:height>(p.lod>=1?47:54)?1:0;
    return true;
  });
  if(!visible.length){model?.hide();lastPose='';return}
  const q=v=>Math.round((v||0)*1000);
  const pose=visible.map(p=>[p.id,p.team,p.lod,p.skin,p.rig,p.long,p.white,q(p.x),q(p.z),q(p.yaw),
    q(p.pitch),q(p.hop),q(p.stance),q(p.lift),q(p.gait),q(p.step),q(p.forward),q(p.strafe)].join('/')).join(';');
  if(pose===lastPose)return;
  lastPose=pose;
  if(!model)model=PeerBody.create(scene);
  model.update(visible,(x,z)=>Trail.floor(x,z,cam.place));
}};
function ground(x,z){return Trail.floor(x,z,site)}
const names=['松风','小满','青禾','晚霞','丹枫','云雀','赤羽'];
function teammates(count=2,side=0){
  const chosen=getSettings().roster||[];
  const fill=(all,n)=>all.filter(id=>chosen.includes(id)).concat(all.filter(id=>!chosen.includes(id))).slice(0,n);
  lineup([...fill([0,1,2],side?side-1:Math.min(2,count)),...fill([3,4,5,6],side||Math.max(0,count-2))]);
}
function lineup(ids,gather=false){
  if(LiveRoom.active||BirdRace.running)return;
  const prev=ai;
  ai=[];
  const styles=Wardrobe.skins.filter(s=>!ids.some(id=>prev.find(p=>p.id===id)?.skin===s.id));
  ids.forEach(id=>{
    const old=prev.find(p=>p.id===id);
    if(old&&!gather){ai.push(old);return}
    const picks=styles.filter(s=>s.signature);
    const pool=picks.length&&Math.random()<.8?picks:styles;
    const style=pool[Math.floor(Math.random()*pool.length)];
    styles.splice(styles.indexOf(style),1);
    const peer=AiFlock.spawn(id,id<3?0:1,names[id],cam,ai);
    ai.push(Object.assign(peer,{skin:old?.skin||style.id,lod:2}));
  });
  save({roster:ids,...(ids.length&&getSettings().people==='off'?{people:'field'}:{})});
  releasePaused();dirty=true;
}
const stations=()=>site===4||site===5?Shushan.stations:Trail.parks[site]?.stations;
function goStation(s,clue){
  if(cam.ride||LiveRoom.active||BirdRace.running||mode!=='field')return;
  openPanel('');setAim(false);
  World.home();
  const {x,z,yaw,pitch}=s;
  Object.assign(cam,{x,z,yaw,pitch,y:1.62+Trail.floor(x,z,site),jumpTime:0});
  World.project();group=World.flock(clock);
  if(ai.length)lineup(ai.map(p=>p.id),true);
  toast(s.name+' · '+clue,4500);
}
function stopCall(){
  ++soundTicket;
  if(call){call.destroy();call=null}
}
async function hear(id,automatic=false,message='',volume=1){
  if(automatic&&(call||!ambient||!config.files['call'+id+'.m4a']))return;
  stopCall();
  const revision=soundTicket,name='call'+id+'.m4a';
  if(!config.files[name])return toast('暂未收录这只鸟的鸣声');
  const path=assets.path(name);
  try{
    await assets.ready([path]);
    if(revision!==soundTicket||document.hidden||automatic&&(!ambient||!ready||panel))return;
    const audio=call=wx.createInnerAudioContext();
    audio.onError(()=>{if(audio===call){stopCall();if(!automatic)toast('未能播放这段鸟鸣')}});
    audio.onEnded?.(()=>{if(audio===call)stopCall()});
    audio.volume=volume;
    if(automatic)audio.onTimeUpdate?.(()=>{
      if(call!==audio||!audio.duration)return;
      audio.volume=volume*clamp(Math.min(audio.currentTime/.15,(audio.duration-audio.currentTime)/.5),0,1);
    });
    audio.src=path;audio.play();
    if(automatic){
      if(!hold&&mode==='field'){songHint={id,until:Date.now()+Math.max(3100,Math.round((Recordings[id]?.duration||0)*1000)+600)};dirty=true}
      return;
    }
    toast(message||birds[id].name+'  ·  '+Recordings[id].author+'  /  '+Recordings[id].license,3500);
  }catch{if(revision===soundTicket){stopCall();if(!automatic)toast('鸟鸣加载失败，请重试')}}
}
function syncSound(){
  const active=ambient&&ready&&!document.hidden;
  if(active)BirdSound.scene(site,cam.season);
  BirdSound.enable(active);
}
function toggleAmbience(){
  ambient=!ambient;save({ambient});
  if(!ambient)stopCall();
  syncSound();
}
function lens(){
  const {body,optic}=kit;
  cam.mm=hold?CameraKit.view():World.wide;
  cam.tint=body.tint;cam.swayFactor=optic.sway;
  World.project();
  const key=assets.path(Shelf.asset(body,optic)+'.webp');
  if(handFile&&handFile!==key)assets.release(handFile);
  hand=null;handFile=key;
  assets.image(key).then(im=>{
    if(kit.optic!==optic||kit.body!==body)return;
    hand=im;Handheld.mount(im,body,optic);
  }).catch(idle);
}
function setKit(body,optic){
  iris=0;cam.focusThird=0;kit=Shelf.choose(body.id,optic.id);
  tele=clamp(tele,kit.optic.near,kit.optic.far);
  save({body:kit.body.id,lens:kit.optic.id});lens();openPanel('');
  toast(kit.body.model+'  ·  '+kit.optic.name);
}
function zoom(factor){
  if(mode==='macro'){view.ratio=clamp(view.ratio*factor,.07,2);return}
  if(FieldInsects.searching)return;
  if(!hold)setAim(true);
  tele=clamp(tele*factor,kit.optic.near,kit.optic.far);
  if(travel)travel.mm=CameraKit.view();
  else{cam.mm=CameraKit.view();World.project()}
}
function setAim(on,yaw=cam.yaw,pitch=cam.pitch){
  if(on&&Endurance.locked&&!Endurance.canAim())return;
  if(on){cam.thermal=false;expires=0}
  else if(autoBurst){autoBurst.count=0;autoBurst.key=null}
  hold=on;clearFocus();Pursuit.reset();moveRate=panDistance=0;resetMotion();
  if(!on&&raised===0){travel=null;cam.mm=World.wide;cam.frame=1;World.project();return}
  travelTo(on?CameraKit.view():World.wide,yaw,pitch);
}
const eyeXY=b=>[b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]];
function aim(x,y,press=false){
  if(FieldDrive.available()&&FieldDrive.pickBike(x,y))return;
  if(FieldInsects.searching&&FieldInsects.target(x,y))return closeUp(x,y);
  const b=group.filter(o=>o.visible).sort((a,b)=>a.depth-b.depth).find(o=>World.onBird(o,x,y)||
    (Math.hypot(o.cx-x,o.cy-y)<17&&World.eyeVisible(o,group)));
  if(!b&&!press)return;
  if(b){CallTrail.clear();target=b.id;[x,y]=eyeXY(b)}
  setAim(true,...World.point(x,y));
}
function chooseSpot(index){
  macroIndex=(index+stage.spots.length)%stage.spots.length;
  spot=stage.spots[macroIndex];
  const sp=MacroField.species[spot.id],sensor=36/macroBody.crop,aspect=cam.w/cam.h;
  view={at:spot.center.clone(),az:0,tilt:MacroStage.elevation(spot.id),sensor,mm:prime,aspect,
    ratio:clamp(sensor*(sp.unit==='翼展'?.49:.344)/sp.size*Math.min(1,1.86/aspect),.07,2)};
}
function toggleMacro(){
  cam.thermal=false;
  cancelInput();
  autoFocusOff();
  if(mode==='macro'){
    stage.dispose();stage=spot=view=hit=null;
    mode='field';World.resize();setAim(false);defaultGyro();
  }else if(cam.aboard||LiveRoom.active){
    toast('上岸或退出房间后再使用微距');
  }else{
    FieldInsects.search(!FieldInsects.searching);
  }
}
function closeUp(x,y){
  const subject=FieldInsects.nearby(x,y);
  if(!subject)return setAim(true);
  cancelInput();setAim(false);
  FieldInsects.restore(subject);
  stopGyro();stage=MacroStage.create(canvas);chooseSpot(0);mode='macro';expires=0;
}
function macroDraw(){
  stage.tick(clock);
  view.at.copy(spot.center).sub(spot.foot).add(spot.bug.root.position);
  stage.setCamera(view);
  hit=null;focus=null;
  for(const side of [0,1]){
    const eye=stage.eye(spot,side);
    if(eye.x<=0||eye.y<=0||eye.x>=1||eye.y>=1)continue;
    const near=stage.locate(eye.x,eye.y);
    if(near?.spot===spot&&(!hit||near.eye)){
      hit=near;focus=[eye.x*cam.w,eye.y*cam.h];
      if(hit.eye)break;
    }
  }
  if(!hit)hit=stage.locate(.5,.5);
  stage.draw(canvas.width,canvas.height,hit?.depth||prime*(1+1/view.ratio),8);
}
function birdsDraw(dt,capture){
  const dip=dipAt(performance.now());
  animateLift(performance.now());motionInput(dt);panStick(dt);
  const [side,forward]=Handling.walk(motion,stick.x,-stick.y,dt,false);
  const stance=cam.stance;let moved=0;
  if(cam.ride)FieldDrive.step(side,forward,dt);
  else if(site===6&&Ferry.aboard)Ferry.step(dt);
  else moved=World.walk(side,forward,dt,hold);
  Handheld.step(dt,cam.blocked?0:Math.min(1,Math.hypot(side,forward))*(1-.44*cam.stance),false);
  Endurance.tick(dt,Date.now(),moved/Math.max(dt,.001));
  if(hold)panDistance+=(moved+Math.abs(cam.stance-stance)*.62)*170*cam.swayFactor;
  moveRate=Handling.motion(moveRate,panDistance,dt);panDistance=0;
  if(LiveRoom.self)LiveRoom.step(cam,hold,gear(),dt);
  Wildlife.syncRoom(LiveRoom.clock,LiveRoom.departures,idle);
  cam.aiming=!!hold;
  Wildlife.step(clock,environmentalSound,cam,World.screened,idle,LiveRoom.launch);
  group=World.flock(clock,idle);
  if(ai.length&&!cam.ride)AiFlock.step(ai,cam,group,target,clock,dt);
  if(BirdRace.running){BirdRace.tick(clock);BirdRace.observe(ai,group,clock)}
  Encounters.step();
  if(hold){Pursuit.step(dt);focusTick(dt)}
  else clearFocus();
  if(autoBurst&&hold&&!panel&&!capture&&shutterTouch===null&&!burst.burst){
    if(lock==null){
      if(clock-autoBurst.last>.6)autoBurst.key=null;
    }else{
      if(autoBurst.key!==lock){autoBurst.key=lock;autoBurst.count=0}
      autoBurst.last=clock;
      if(autoBurst.count<3&&clock>=autoBurst.next){
        shooting=true;autoBurst.count++;autoBurst.next=clock+.30;
      }
    }
  }
  World.draw(clock,group,lock,1,false,hold&&!travel);
  if(!cam.ride&&hand&&raised<.83)World.foreground(clock,raised,dip);
}
// A quick tap always takes one frame. Only an uninterrupted hold on the
// same airborne subject can add frames two and three.
const burst=new MicroTrack();
let autoBurst=null;
function autoFocusOff(){autoBurst=null}
function toggleAutoBurst(){
  if(!CameraPower.canShoot())return toast('请先更换电池');
  autoBurst=autoBurst?null:{key:null,count:0,last:0,next:0};
  toast(autoBurst?'合焦自动连拍三张 · 拖动快门移镜':'已关闭自动拍摄');
}
function flightSubject(){
  if(mode==='macro')return hit?.spot.airborne?'i'+hit.spot.id:null;
  const subject=group.find(o=>o.key===lock);
  return subject?.flight?'b'+subject.key:null;
}
function expose(expected=null,allowEarly=false){
  if(!CameraPower.canShoot()){burst.reset();return}
  if(getSettings().haptic!==false){try{wx.vibrateShort?.({type:'light',fail:idle})}catch{}}
  const micro=mode==='macro',b=group.find(o=>o.key===lock);
  if(expected!=null&&(b?.key!==expected||b.mode!=='rest'))return;
  if(allowEarly&&!micro&&!b&&!Pursuit.flying&&acquire!=null&&
     (1-progress)*Handling.focusSeconds(tele)<=.12&&group.some(row=>row.key===acquire&&row.mode==='rest')){
    pendingShutter={key:acquire,until:clock+.16};
    return;
  }
  const id=micro?hit?.spot.id:b?.id;
  const key=id==null?'':(micro?'i':'b')+id;
  const name=!key?'风景':micro?MacroField.species[id].name:birds[id].name;
  const meta={key,name,site,body:micro?macroBody.model:kit.body.model,lens:micro?prime+' mm 微距':kit.optic.name,
    gyro:!micro&&gyro,mm:micro?prime:Math.round(cam.mm),flying:!!(micro?hit?.spot.airborne:b?.flight),time:Date.now()};
  let temp;
  try{
    if(micro)temp=canvas.toTempFilePathSync({fileType:'jpg',quality:.92});
    else{
      const shot=World.expose(clock,lock,tele,b?.flight,evaluateShot);
      if(!shot)return toast('鸟眼已出画，重新瞄准后拍摄');
      const {image,...rating}=shot;
      temp=image;
      Object.assign(meta,rating,{gyro,mm:tele,sight:CameraKit.mode,fstop:CameraKit.aperture(tele),iso:iso(),speed:b?.flight?'1/80':habitats[site][3]});
    }
  }catch(e){console.warn('快门',e.message);return toast('未能保存，请重试')}
  try{
    if(!CameraPower.spend()){burst.reset();return}
    const saved=album.record(meta,temp);
    if(key&&!micro){journal[id]=album.state.guide[key];if(!meta.guest)LiveRoom.shot(id);if(BirdRace.running)BirdRace.shot(id,clock)}
    if(saved)recentShot();
    else toast(key?'图鉴已更新，照片保存失败':'照片保存失败，请检查存储空间');
    flash=Date.now()+(burst.burst?60:120);
    return saved;
  }catch{toast('存储空间不足，未能保存')}
}
function openPanel(name){
  FieldMap.close();closeScope();
  if(panel==='guide'&&name!=='guide')freeCards();
  if(panel==='album'&&name!=='album')clearThumbs();
  if(panel==='portrait'&&name!=='portrait')clearPortrait();
  if(panel==='skins'&&name!=='skins'){Wardrobe.release();outfitPreview=null}
  if(name)expires=0;
  cancelInput();panel=name;page=0;dirty=true;
  if(photo){assets.release(album.file(photo.id));photo=preview=null}
}
function home(){
  receipt=null;CallTrail.clear();
  swap=null;queuedBird=null;
  FieldMap.reset();Ferry.visit();clearFocus();Pursuit.reset();closeScope();
  if(cam.ride)FieldDrive.dismount(true);
  Endurance.reset();CameraPower.reset();FieldDrive.dispose();BirdRace.reset();ticket++;stopCall();BirdSound.enable(false);LiveRoom.leave();stopGyro();ai=[];
  if(stage){stage.dispose();stage=spot=view=null}
  FieldInsects.dispose();autoFocusOff();cam.thermal=false;cam.jumpTime=0;focus=null;
  ready=false;hold=false;mode='home';openPanel('');expires=0;
}
async function start(count=0,side=0,seconds=180){
  songHint=null;CallTrail.clear();
  if(mode!=='home')return;
  const revision=++ticket,id=site;
  mode='loading';loadingText='正在进入'+habitats[site][0];dirty=true;
  save({site});clock=0;
  if((id===4||id===5)&&seasonChoice===-1)Atlas.season=Math.floor(Math.random()*4);
  const season=id===4||id===5?Atlas.season:-1;
  const ids=Wildlife.lineup(id,season),visitors=Wildlife.guestLists[id];
  const scenery=id===7?['mountsky','soil-small',174,160]:id===6?Laoshan.resources:id>=4?Shushan.resources.concat(season===0?['blossom']:[]):
    id===2?['poldersky','soil-small']:id===3?['lakesky','goldfloor','trunk-small']:[];
  try{
    const tasks=[World.preload([...ids,...visitors,...scenery])];
    World.useGrove=false;
    if(!id&&isGL2){
      tasks.push(Promise.all([World.preload(['woods','moss','soil','trunk','leaves'].map(k=>k+'-small')),
        window.XY_GS||assets.forest(GROVE.low)]).then(([,bytes])=>{
          if(revision===ticket){window.XY_GS=bytes;World.useGrove=true}
        }).catch(e=>console.warn('使用溪谷场景',e.message)));
    }
    await Promise.all(tasks);
    if(revision!==ticket)return;
    cam.aboard=false;
    if(id!==4&&id!==5)cam.season=-1;
    World.resize();World.center(id);
    Wildlife.populate(ids);Wildlife.invite(visitors);
    target=ids.find(k=>!recorded(id,birds[k]))??ids[0];
    Encounters.reset(id,season);group=World.flock(0);
    hold=false;raised=0;travel=null;cam.frame=1;cam.focusThird=0;lock=null;lens();
    mode='field';ready=true;dirty=true;FramePace.pause();syncSound();defaultGyro();
    toast(!id&&!TrailGS.active?'当前使用翡翠溪谷场景':'左手走动 · 右手转向 · 点鸟举镜',3200);
    if(queuedBird!=null&&atSite(queuedBird,id)&&Wildlife.present(queuedBird,season))chooseTarget(queuedBird);
    queuedBird=null;
    if(count&&id!==6)teammates(count,side);
    if(side&&id!==6)BirdRace.start(seconds);
  }catch(e){if(revision===ticket)recover(e)}
}
function recover(e){
  console.error(e);home();toast('未能进入 · '+(e.message||'请重试'),5000);
}
