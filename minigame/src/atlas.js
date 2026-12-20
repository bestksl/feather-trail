// The web atlas supplies the order, photography and place descriptions.
// All hit boxes are in logical landscape coordinates, inside the safe area.
let seasonChoice=getSettings().season??1;
let versus=false,allies=1,partySize=2,minutes=3;
const rim='rgba(230,240,211,.32)',tint='rgba(18,33,26,.78)';
const cardBirds=places.ids.map(i=>i===4?localBirds(4).concat(localBirds(5)):localBirds(i));
function crest(x,y){
  g.save();g.translate(x,y);g.scale(.61,.61);
  g.fillStyle='#e4b658';g.beginPath();g.moveTo(2,7);g.quadraticCurveTo(14,8,27,20);g.lineTo(24,23);g.quadraticCurveTo(13,20,2,7);g.fill();
  g.fillStyle=gold;g.beginPath();g.moveTo(23,25);g.bezierCurveTo(30,4,36,6,48,1);g.quadraticCurveTo(40,8,36,18);g.quadraticCurveTo(42,14,46,17);
  g.lineTo(52,17);g.lineTo(46,20);g.quadraticCurveTo(38,32,23,32);g.lineTo(4,40);g.lineTo(17,29);g.lineTo(10,29);g.fill();g.restore();
}
function pin(x,y){
  ring(x,y,5,null,gold);ring(x,y,1.5,gold);
  g.beginPath();g.moveTo(x-4,y+3);g.lineTo(x,y+8);g.lineTo(x+4,y+3);g.stroke();
}
function paragraph(text,x,y,max,size,lines=2){
  g.font=size+'px sans-serif';
  let row='',line=1;
  for(const c of text){
    if(line<lines&&g.measureText(row+c).width>max&&!/[，。]/.test(c)){
      label(row,x,y,size,paper,'left',false,max+5);line++;row='';y+=size+6;
    }
    row+=c;
  }
  label(row,x,y,size,paper,'left',false,max);
}
function pill(id,text,x,y,w,fn,on=false,h=32){
  box(x,y,w,h,on?gold:tint,h/2,on?'#fff0bd':rim);
  label(text,x+w/2,y+h/2,12,on?ink:paper,'center',true,w-10);
  zone(id,x,y,w,h,fn);
}
function segment(id,text,x,y,w,fn,current,h=30){
  if(current)box(x+1,y+1,w-2,h-2,gold,h/2);
  label(text,x+w/2,y+h/2,12,current?ink:paper,'center',current,w-4);
  zone(id,x,y,w,h,fn);
}
let heroKey='';
function loadHero(key){
  if(heroKey===key)return;
  if(heroKey&&!covers.includes(heroKey)){
    assets.release(assets.path(heroKey+'.webp'));delete artwork[heroKey];
  }
  heroKey=key;
  if(!covers.includes(key))assets.image(assets.path(key+'.webp')).then(im=>{
    if(heroKey===key){artwork[key]=im;dirty=true}
  }).catch(idle);
}
function homeDraw(){
  const mountain=site===4||site===5;
  const [name,district]=places.data[site],banner=places.banner(site,seasonChoice);
  const x=Math.max(L+3,W*.05),right=Math.min(W*.95,R-3),top=A+1;
  const bottom=B-9,cardY=bottom-58,controls=cardY-74;
  g.fillStyle=ink;g.fillRect(0,0,W,H);
  loadHero(places.cover(site,seasonChoice));
  cover(artwork[heroKey]||artwork[covers[site]],0,0,W,H);
  const shade=g.createLinearGradient(0,0,W,0);
  shade.addColorStop(0,'rgba(2,15,12,.86)');shade.addColorStop(.42,'rgba(4,17,14,.37)');shade.addColorStop(.76,'rgba(4,17,14,.02)');
  g.fillStyle=shade;g.fillRect(0,0,W,H);
  const fade=g.createLinearGradient(0,H*.47,0,H);
  fade.addColorStop(0,'rgba(2,15,12,0)');fade.addColorStop(1,'rgba(2,15,12,.86)');
  g.fillStyle=fade;g.fillRect(0,0,W,H);
  crest(x,top+3);label('旷 野 之 翼',x+37,top+16,18,paper,'left',true,85);
  box(x+128,top+6,65,21,tint,11,rim);label('微信 '+config.version,x+160,top+17,10,gold,'center',true,59);
  const end=Math.max(x+381,Math.min(right,viewport.menuLeft/scale-9,W*.65));
  pill('guide','我的图鉴   '+total('b')+' / '+birds.length,end-(cloudSave.enabled?262:186),top,118,()=>guideOpen());
  pill('album','相册 '+album.state.photos.length,end-62,top,62,()=>openPanel('album'));
  if(cloudSave.enabled)pill('cloud','云存档',end-137,top,69,()=>openPanel('cloudSave'));
  const y=top+(controls-top)*.36;
  pin(x+6,y-1);label(district,x+17,y,12,gold,'left',true,125);
  if(mountain){
    box(x+146,y-16,174,32,tint,17,rim);
    ['随机','春','夏','秋','冬'].forEach((t,k)=>{
      const v=k-1;
      segment('season'+v,t,x+148+(k?42+(k-1)*32:0),y-15,k?32:42,()=>{
        seasonChoice=v;if(v>=0)Atlas.season=v;save({season:v});
      },seasonChoice===v);
    });
  }
  const headline=y+(controls-y)*.355;
  g.font='bold 40px serif';g.fillStyle=paper;g.textBaseline='middle';g.textAlign='left';
  g.fillText(name.split('').join(' '),x,headline);
  const desc=banner.aboutSite.textContent;
  paragraph(desc,x,controls-39,Math.min(350,W*.47),12.5);
  if(mountain){
    box(x,controls,117,37,tint,19,rim);
    segment('map4','☀ 日间',x+3,controls+3,55,()=>{site=4},site===4,31);
    segment('map5','☾ 夜观',x+59,controls+3,55,()=>{site=5},site===5,31);
  }
  const startX=x+(mountain?124:0);
  function setup(team){versus=team;openPanel('play')}
  if(site!==6)pill('race','举办鸟赛',startX,controls,72,()=>setup(true),false,37);
  pill('start','进入游戏  →',startX+(site===6?0:79),controls,109,()=>setup(false),true,37);
  const qx=right-210,qy=cardY-93,high=SceneQuality.level==='high';
  const detail=banner.featureBird.textContent;
  if(detail){
    box(right-126,qy-14,44,1,paper,0);
    label(detail,right,qy-14,10,paper,'right',true,detail.length>5?74:46);
  }
  box(qx,qy,210,81,'rgba(15,33,26,.91)',14,rim);
  label('画质',qx+16,qy+21,13,paper,'left',true);
  segment('quality','流畅',qx+77,qy+6,60,()=>{if(high)quality()},!high,31);
  segment('high','高清',qx+140,qy+6,62,()=>{if(!high)quality()},high,31);
  paragraph(high?'优先保留羽毛细节，手机持续掉帧时微调预览。':'优先保持跟拍流畅，减少发热和耗电。',qx+11,qy+51,187,11.5);
  const width=(right-x-6*9)/7;
  places.ids.forEach((i,k)=>{
    const px=x+k*(width+9),chosen=site===i||i===4&&site===5;
    if(chosen)box(px-2,cardY-2,width+4,62,null,10,gold);
    g.save();box(px,cardY,width,58,ink,8);g.clip?.();
    cover(artwork[covers[i]],px,cardY,width,58);
    const grad=g.createLinearGradient(0,cardY,0,cardY+58);
    grad.addColorStop(0,'rgba(5,24,19,0)');grad.addColorStop(1,'rgba(5,24,19,.9)');
    g.fillStyle=grad;g.fillRect(px,cardY,width,58);g.restore();
    box(px,cardY,width,58,null,8,rim);
    const ids=cardBirds[k],n=ids.filter(b=>recorded(i,b)).length;
    const w=Math.min(width-8,66);
    box(px+width-w-4,cardY+4,w,16,tint,9);
    label('已拍 '+n+' / '+ids.length,px+width-4-w/2,cardY+12,9.5,paper,'center',true,w-4);
    label(places.data[i][0],px+7,cardY+43,12,chosen?gold:paper,'left',true,width-12);
    zone('site'+i,px,cardY,width,58,()=>{if(site!==i)queuedBird=null;site=i});
  });
  if(mode==='loading'){
    g.fillStyle='rgba(1,19,14,.74)';g.fillRect(0,0,W,H);zones.length=0;
    label(loadingText,W/2,H/2-16,22,paper,'center',true);
    button('cancel','返回',W/2-40,H/2+24,80,home);
  }
}
function playDraw(){
  zones.length=0;
  g.fillStyle='rgba(1,12,9,.72)';g.fillRect(0,0,W,H);
  const w=546,x=(W-w)/2,y=(H-269)/2;
  const shade=g.createLinearGradient(x,y,x+w,y+269);
  shade.addColorStop(0,'#263d35');shade.addColorStop(1,'#0e201b');
  box(x,y,w,269,shade,19,rim);
  label('选择玩法',x+17,y+24,18,paper,'left',true);
  label('本机存档 · 清除小游戏数据后无法恢复',x+112,y+24,12,gold);
  pill('close','×',x+w-49,y+8,34,()=>openPanel(''));
  const island=site===6;
  for(const i of (island?[0]:[0,1])){
    const u=x+16+i*263,active=!!i===versus,bw=island?w-32:251;
    box(u,y+55,bw,59,active?'rgba(255,219,120,.08)':'rgba(255,255,255,.02)',14,active?gold:rim);
    const color=active?gold:paper;
    ring(u+28,y+79,5,null,color,1.8);
    g.beginPath();g.arc(u+28,y+95,10,Math.PI,2*Math.PI);g.stroke();
    if(i){ring(u+38,y+79,4,null,color);g.beginPath();g.arc(u+38,y+94,8,-1.3,0);g.stroke()}
    label(i?'组队游戏':'单人游戏',u+54,y+75,14,color,'left',true);
    label(i?'红蓝两队，限时鸟赛':'自由探索，随时拍摄',u+54,y+96,12,light);
    zone(i?'versus':'solo',u,y+55,bw,59,()=>{versus=!!i});
  }
  if(island)label('从中庙出发，乘船前往姥山岛。',x+16,y+153,14);
  else{
    label(versus?'每队人数':'AI 队友',x+16,y+145,14,paper,'left',true);
    const counts=versus?[2,3]:[0,1,2],selected=versus?partySize:allies;
    counts.forEach((n,i)=>{
      pill('count'+n,versus?n+' 对 '+n:n?'带 '+n+' 名':'不带',x+w-16-(counts.length-i)*80,y+128,75,
        ()=>{if(versus)partySize=n;else allies=n},n===selected,36);
    });
    if(versus)pill('duration',minutes+' 分钟  ›',x+16,y+171,77,()=>{minutes=minutes===3?10:minutes===10?1:3});
    label(versus?'你和 '+(partySize-1)+' 名 AI 队友对阵 '+partySize+' 名 AI。'+(minutes===10?'战术赛锁定器材，注意体力和电量。':'同队拍到同种鸟只计一次。'):
      allies?'你和 '+allies+' 名 AI 队友一起探索，举镜也能拍到队友。':'独自探索。进入后仍可邀请 AI 队友。',x+(versus?104:16),y+187,12,light);
  }
  box(x+16,y+210,w-32,1,rim,0);
  skinButton(x+16,y+220,'play');
  if(versus)pill('live','真人房',x+142,y+220,92,()=>openPanel('join'),false,38);
  pill('help','玩法说明',x+245,y+220,95,()=>openPanel('help'),false,38);
  pill('go',versus?'开始鸟赛':'开始探索',x+w-140,y+219,124,()=>{
    openPanel('');start(island?0:versus?partySize*2-1:allies,versus?partySize:0,minutes*60);
  },true,40);
}
