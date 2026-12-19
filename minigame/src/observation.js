// Shared guide and listening rules
let localGuide=false,filterCaught=0,queuedBird=null,guideQuery='',guideTier=-1;
const atSite=(id,i)=>belongsHere(i,birds[id]);
function chooseTarget(id){
  if(mode!=='field')return;
  FieldInsects.search(false);openPanel('');CallTrail.clear();target=id;
  if(id>=30&&!Wildlife.ids().includes(id)&&!Soaring.ids().includes(id)){
    Encounters.wait(id);toast('守候'+birds[id].name+' · '+Guide.clue(birds[id],site),5000);
  }else toast(site===3&&id<30?lakeClue(id):Guide.clue(birds[id],site),4300);
}
function goBird(id){
  if(LiveRoom.active||BirdRace.running)return toast('请先结束比赛或退出房间');
  const dest=atSite(id,site)?site:birds[id].place;
  if(ready)home();
  site=dest;
  if((site===4||site===5)&&(seasonChoice<0||!Wildlife.present(id,seasonChoice))){
    seasonChoice=Atlas.season=Wildlife.periods(id)?.[1]??1;
    save({season:seasonChoice});
  }
  queuedBird=id;openPanel('');toast('已选 '+birds[id].name+' · 进入游戏后开始寻找');
}
function guideOpen(local=false){
  guideType='b';localGuide=local;filterCaught=0;guideQuery='';guideTier=-1;openPanel('guide');
}
function seenBirds(){
  const i=site;
  const visitors=Wildlife.ids().filter(id=>id>=30).concat(i===7?Soaring.ids():[]);
  return [...new Set([...visitors,...Wildlife.lineup(i,cam.season)])];
}
function choices(x,y,w,h){
  const items=seenBirds(),n=8,pages=Math.ceil(items.length/n);
  page=clamp(page,0,pages-1);
  pill('siteGuide','本地图鉴',x+123,y+12,91,()=>guideOpen(true));
  if(!LiveRoom.active&&!BirdRace.running)pill('different','切换观鸟地',x+224,y+12,104,home);
  const cw=(w-34)/4,rh=(h-117)/2;
  items.slice(n*page,n*page+n).forEach((id,j)=>{
    const u=x+17+j%4*cw,v=y+58+Math.floor(j/4)*rh;
    box(u,v,cw-6,rh-6,id===target?'#3b5341':tint,12,id===target?gold:rim);
    const im=World.portraitImage(id),size=Math.min(64,rh-48);
    if(im?.width){
      const ratio=size/Math.max(im.width,im.height);
      g.drawImage(im,u+(cw-6-im.width*ratio)/2,v+4,im.width*ratio,im.height*ratio);
    }
    label(birds[id].name,u+cw/2-3,v+rh-37,13,paper,'center',true,cw-12);
    label(recorded(site,birds[id])?'已拍摄':id>=30&&site!==7?'正在来访':Guide.localHint(id,site)||'本地待拍',u+cw/2-3,v+rh-18,10.5,gold,'center',false,cw-14);
    zone('target'+id,u,v,cw-6,rh-6,()=>chooseTarget(id));
  });
  label('现场鸟种 '+items.length+'   ·   来访鸟定时轮换',x+20,y+h-28,13,light);
  if(pages>1)pill('nextTarget','下一页  '+(page+1)+'/'+pages,x+w-132,y+h-45,115,()=>{page=(page+1)%pages});
}
function listen(){
  songHint=null;
  if(CallTrail.active()){CallTrail.clear();stopCall();dirty=true;return toast('已停止方向提示',1500)}
  const b=group.find(b=>b.key===target)??group.find(b=>b.id===target);
  if(!b)return chooseTarget(target);
  const {az,el,range}=World.bearing(b.x,b.y,b.z),id=target;
  CallTrail.start(b);
  // Shared directional clue
  if(ambient&&config.files['call'+id+'.m4a'])hear(id,false,direction);
  else toast(direction,3000);
}
const liveRace=()=>LiveRoom.self&&LiveRoom.race?.phase==='running';
function closeScope(){
  if(!cam.binocular)return;
  cam.binocular=false;cam.mm=World.wide;World.project();resetMotion();dirty=true;
}
function openScope(){
  if(!liveRace()||hold||travel||cam.ride)return;
  FieldMap.close();cancelInput();resetMotion();
  cam.binocular=true;cam.mm=World.wide*4;World.project();dirty=true;
}
function binocular(){
  const x=W/2,y=H/2,b=scopeBird();
  ring(x,y,H*.135,null,'#ffe999c9',1.4);
  ring(x,y,2,gold);
  box(x-112,A+9,224,32,glass);
  label(b?birds[b.id].name+' · '+Math.round(b.depth)+' m':'4× 双筒 · 寻找停鸟',x,A+25,14,paper,'center',true);
  pill('scopeExit','收起',L+6,A+6,78,closeScope,false,40);
  pill('sendReport','报点',R-105,B-88,94,()=>{
    const bird=scopeBird();
    if(!bird)return toast('把停栖的常驻鸟放进中央圆圈');
    if(LiveRoom.report(bird))closeScope();
  },true,48);
}
function reports(){
  return Object.values(LiveRoom.intel).filter(n=>birds[n.bird]&&n.until>LiveRoom.clock).sort((a,b)=>b.until-a.until);
}
function intelList(l,t,w){
  const rows=reports(),pages=Math.max(1,Math.ceil(rows.length/4));
  page=Math.min(pages-1,page);
  if(!rows.length)label('暂无鸟讯。用双筒观察常驻鸟，瞄准后点「报点」。',l,t+40,14,light);
  rows.slice(page*4,page*4+4).forEach((n,i)=>{
    const y=t+i*49,rel=World.bearing(n.x,cam.y,n.z);
    const dir=sectors[(Math.round(rel.az*4/Math.PI)+8)%8];
    label(birds[n.bird].name+'   ·   '+dir+' '+Math.round(rel.range)+' m',l,y+9,14,paper,'left',true);
    label(n.reporter+' 发现 · '+Math.ceil(n.until-LiveRoom.clock)+' 秒后过期',l,y+29,12,light);
    const mine=n.reporter===LiveRoom.self.name;
    if(n.recorder||mine)label(n.recorder?n.recorder+' 已接手':'已报点',l+w-6,y+19,13,gold,'right');
    else pill('claim'+n.bird,'接手记录',l+w-110,y+2,110,()=>LiveRoom.claim(n.bird),true,35);
  });
  if(pages>1)pill('moreIntel','下一页 '+(page+1)+'/'+pages,l,t+205,118,()=>{page=(page+1)%pages});
}
// Keep only the displayed page of bird portraits. Opening a guide does
// not initialise the 3D renderer or preload all 360 textures.
let cards=null;
function freeCards(){
  if(cards)for(const path of cards.files)assets.release(path);
  cards=null;
}
function birdGrid(data,x,y,w,h){
  const pages=Math.max(1,Math.ceil(data.length/8));
  page=clamp(page,0,pages-1);
  const rows=data.slice(page*8,page*8+8),key=rows.map(r=>r.id).join(',');
  if(cards?.key!==key){
    freeCards();
    const batch=cards={key,files:[],pictures:[]};
    for(const {id} of rows){
      const path=assets.path(id+'.webp');
      batch.files.push(path);
      assets.image(path).then(im=>{if(batch===cards){batch.pictures[id]=im;dirty=true}}).catch(idle);
    }
  }
  rows.forEach(({id,o,active},j)=>{
    const a=w/4,b=h/2,u=x+j%4*a,v=y+Math.floor(j/4)*b,im=cards.pictures[id];
    box(u,v,a-6,b-6,active?'#3a5340':tint,10,active?gold:rim);
    label(String(id+1).padStart(3,'0'),u+7,v+11,9.5,light);
    label(Guide.tier(o),u+a-13,v+11,10,gold,'right');
    if(im?.width){
      const k=Math.min((b-34)/im.height,(a-38)/im.width);
      g.drawImage(im,u+(a-6-im.width*k)/2,v+5,im.width*k,im.height*k);
    }
    label((active?'✓ ':'')+o.name,u+(a-6)/2,v+b-19,12,paper,'center',true,a-12);
    zone('item'+j,u,v,a-6,b-6,()=>{guidePage=page;entry={id,o};openPanel('entry')});
  });
  if(pages>1){
    pill('back','上一页',x,y+h+7,94,()=>{page=(page+pages-1)%pages});
    label((page+1)+' / '+pages,W/2,y+h+23,13,light,'center');
    pill('forward','下一页',x+w-99,y+h+7,92,()=>{page=(page+1)%pages});
  }
}
