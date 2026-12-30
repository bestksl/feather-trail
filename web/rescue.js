// The story is optional. A pin, a picture in the album or a player's HUD
// alone cannot grant a reward. Interactions use the current scene and outing.
const RescueJournal=(()=>{
  const book=RescueBook,scene=RescueScene,slot=Rescue.slot;
  const count=['一','二','三','四'],sideName=i=>i===8?'北雁湖':'大蜀山';
  const distance=(a,b=cam)=>Math.hypot(a.x-b.x,a.z-b.z);
  let saveKey,raw,s=null,volatile=false,bad=false,entry,tag,pin;
  let home=null,patches=null,near=null,bankHost=null,latest=-1,steady=0,lastSeen=null,searchOwner=false;
  const current=()=>book.list(s);
  const winterBox=()=>book.nursery(s,cam.season);
  const provisionTip=c=>winterBox()?'雪天不用找凤蝶。夏禾在北门备了救护站的饲养盒，检查盒内的嫩叶和卷叶。':
    c.method==='litter'&&cam.season===3?'去火山岩背风的一面，检查雪水润湿的落叶和枝头剩下的熟果。':c.food;
  const allowed=()=>!LiveRoom.self&&!BirdRace.running;
  const started=()=>s&&!s.paused&&s.phase!=='offer'&&s.phase!=='done';
  const same=()=>current().site===cam.place;
  const local=()=>started()&&same()&&allowed();
  const active=()=>local()&&ready&&!cam.bio&&!cam.ride&&!cam.aboard&&!FieldDrive.cruise;
  const lookout=()=>s.phase==='observe'||s.phase==='release';
  const done=()=>book.complete(s);
  const stepName=()=>s.job!=null?'委托':done()?'已完成':book.names[s.phase];

  // Never index by a nickname. Re-read before writing so that a stale second
  // tab cannot roll back an already submitted chapter.
  function restore(){
    saveKey=FieldAccount.key(slot);volatile=false;
    try{raw=localStorage.getItem(saveKey)}catch{raw=null;volatile=true}
    s=book.read(raw);bad=!s;
    // Leave an unknown future format untouched.
    if(!s){s=book.initial();volatile=true}
  }
  function refresh(){
    let value;
    if(saveKey!==FieldAccount.key(slot)){restore();reset();return true}
    try{value=localStorage.getItem(saveKey)}catch{volatile=true;return false}
    if(value===raw)return false;
    restore();reset();return true;
  }
  function change(e,ticket=s.revision){
    if(refresh()||ticket!==s.revision||!allowed())return false;
    const next=book.advance(s,{...e,revision:ticket});
    if(!next)return false;
    s=next;
    if(!bad){
      const data=JSON.stringify(s);
      try{localStorage.setItem(saveKey,data);raw=data;volatile=false}catch{volatile=true}
    }
    reset();return true;
  }
  function unpin(){
    if(pin&&Waypoint.goal===pin)Waypoint.clear();
    pin=null;
  }
  function leave(){
    endFollow();RescueFood.stop();scene.hide();home=patches=near=bankHost=null;steady=0;lastSeen=null;latest=-1;
    if(tag)tag.hidden=true;
    if(searchOwner&&FieldInsects.searching&&!Macro.active)FieldInsects.search(false);
    searchOwner=false;
  }
  function reset(){
    leave();unpin();sync();
  }
  function visit(){
    if(!entry){
      entry=$('rescueOpen');entry.onclick=PatrolBoard.open;
      tag=document.createElement('button');tag.type='button';tag.id='patrolTag';tag.hidden=true;
      tag.onclick=()=>{if(scene.dispatched)PatrolBoard.talk();else if(bankHost&&allowed()&&done()&&scene.revisit())jobs();else open()};tag.setAttribute('aria-haspopup','dialog');camera.append(tag);
      window.addEventListener('storage',event=>{
        if(event.key!==saveKey&&event.key!==null)return;
        if(refresh()&&dialog.open&&dialog.className.startsWith('rescue'))dialog.close();
      });
    }
    if(!s||saveKey!==FieldAccount.key(slot))restore();
    else refresh();
    reset();
  }
  function sync(){
    if(!entry)return;
    entry.hidden=!allowed();
    const label=s.paused?'暂停':s.phase==='offer'?'':stepName();
    entry.lastChild.textContent=label;
    entry.dataset.active=String(!!started());
    delete entry.dataset.near;
    entry.title='归野手记 · '+(label||'救护主线')+' (L)';
    PatrolBoard.visit(s);
    if(local())prepare();
  }
  function shore(index){
    const [x,z,dx,dz]=BeiyanLife.banks[index];
    // The seated angler occupies the centre. Stand slightly behind them.
    for(const lateral of [1.5,-1.5,0,2.4,-2.4]){
      const u=x-dx*1.35+dz*lateral,v=z-dz*1.35-dx*lateral;
      if(World.clear(u,v))return {name:Beiyan.plan.stations[index].name+'钓位',x:u,z:v,yaw:Math.atan2(dx,-dz),index};
    }
    return {name:'岸边钓位',x,z,index};
  }
  function prepare(){
    const c=current();
    home=ShuRegion.stations(c.site)[c.index];
    if(c.site===8&&lookout()){
      // Approach the lake-facing edge. A person arriving from the path
      // would otherwise lock onto an egret hidden behind the handrail.
      home={...home,z:home.z-1.56,name:home.name+' · 临湖侧',base:home};
    }
    if(s.phase==='gather'||s.phase==='clean'){
      if(c.site===8){
        patches=s.phase==='clean'?[shore(0)]:BeiyanLife.banks.map((_,i)=>shore(i));
      }else if(winterBox()){
        patches=[{...home,point:home,name:'北门 · 冬季饲养盒'}];
      }else{
        patches=InsectSites.layout(c.site).filter(p=>book.isLeaf(s)?book.canTrace(p.id):p.id===23)
          .map(p=>({x:p.x+1.68*Math.sin(p.yaw),z:p.z+1.68*Math.cos(p.yaw),point:p,
            yaw:Math.atan2(-Math.sin(p.yaw),Math.cos(p.yaw)),pitch:-.4,
            name:book.isLeaf(s)?'林缘 · '+MacroField.species[p.id].name:'火山瀑 · 湿润的落叶'}));
      }
    }
    choosePoint();
  }
  function choosePoint(){
    if(!home)return;
    const target=patches?.length?patches.reduce((a,b)=>distance(a)<=distance(b)?a:b):home;
    if(target===near)return;
    near=target;
    // At the lake the seated anglers are already part of BeiyanLife. Zhou's
    // home station is 0. Other anglers can lend the same tools.
    const role=patches?current().site===8?null:'naturalist':
      ['observe','report'].includes(s.phase)?'ranger':'doctor';
    scene.setup(s,home.base??home,role,near.base??near,s.revision+'-'+(near.index??near.point?.id??'base'));
  }
  function reaches(){
    if(!local()||!near)return false;
    if(patches&&current().site===8){
      const [x,z]=BeiyanLife.banks[near.index];
      return Math.hypot(cam.x-x,cam.z-z)<5.2;
    }
    if(patches)return distance(near.point)<3.15;
    if(home.base)return distance(home)<2.55&&cam.z<=home.base.z+.53;
    return distance(home)<(lookout()?2.8:7);
  }
  function completeFlight(t){
    if(!scene.finished(t))return;
    const award=PatrolBook.medals[s.chapter].title;
    if(change({kind:'departed'})){
      audio.success();toast('获得「'+award+'」勋章 · 点主线读回信',3300);
    }
  }
  function update(t){
    if(!entry||cam.bio)return;
    if(entry.hidden===allowed()){
      if(!allowed())leave();
      sync();
    }
    PatrolBoard.tick(t,local());
    if(!local()){
      if(cam.place===8&&allowed()&&done()&&(t<latest||latest<0||t-latest>.24)){
        latest=t;
        if(scene.revisit()){
          const [x,z]=BeiyanLife.banks[0];
          bankHost??={x,z,y:World.footing(x,z)-.6,person:book.people.angler};
        }else if(bankHost){
          bankHost=null;tag.hidden=true;
        }
      }
      return;
    }
    if(!home)prepare();
    if(t<latest||latest<0||t-latest>.14){
      latest=t;
      choosePoint();
      const d=distance(near);
      const canTalk=String(reaches()&&!cam.ride);
      if(entry.dataset.near!==canTalk)entry.dataset.near=canTalk;
      const status=entry.lastChild;
      const label=scene.leaving?(t-scene.leaving.start<scene.leaving.lead?'觅食':'起飞'):canTalk==='false'&&d>2?Math.round(World.metres(d))+' 米':stepName();
      if(!PatrolBoard.tracking&&status.textContent!==label)status.textContent=label;
    }
    scene.tick(t,s);
    if(scene.leaving){
      const f=scene.leaving,b=scene.bird;
      if(!f.sound&&t-f.start>=f.lead){
        f.sound=true;
        environmentalSound('wings',b.id,b.x,b.y,b.z);
      }
      follow(t);completeFlight(t);
    }
  }
  function showTag(){
    let p=scene.dispatched?scene.person:bankHost??scene.person;
    if(!p&&patches&&near&&current().site===8&&distance(near)<16){
      const [x,z]=BeiyanLife.banks[near.index];
      p=near.staff??={x,z,y:World.footing(x,z)-.6,person:near.index===0?book.people.angler:{name:'岸钓志愿者'}};
    }
    const canSpeak=bankHost||scene.dispatched?ready&&allowed()&&!cam.ride&&!cam.aboard&&!FieldDrive.cruise:active();
    if(!p||hold||travel||!canSpeak||FieldMap.visible||Scouting.active||scene.leaving||FieldInsects.searching||
       distance(p)>14||dialog.open){if(!tag.hidden)tag.hidden=true;return}
    const at=World.bearing(p.x,p.y+1.93,p.z);
    if(Math.abs(at.az)>.9||Math.abs(at.el)>.68){if(!tag.hidden)tag.hidden=true;return}
    const v=projected??=new THREE.Vector3();
    v.set(p.x,p.y+1.94,p.z).project(World.field.camera);
    const x=Math.round((1+v.x)*cam.w/2),y=Math.round((1-v.y)*cam.h/2);
    if(v.z>1||v.z< -1||x<cam.w*.23||x>cam.w*.77||y<cam.h*.145||y>cam.h*.72){
      if(!tag.hidden)tag.hidden=true;return;
    }
    const name=p.person.name+(scene.dispatched?' · 巡护':bankHost?' · 委托':reaches()?' · 对话':'');
    if(tag.textContent!==name)tag.textContent=name;
    if(tag.hidden)tag.hidden=false;
    const transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)';
    if(tag.style.transform!==transform)tag.style.transform=transform;
  }
  let projected;
  function evidence(dt,frame){
    if(!entry)return;
    if(cam.bio){tag.hidden=true;steady=0;return}
    if(bankHost||scene.dispatched){showTag();return}
    if(!local()){if(!tag.hidden)tag.hidden=true;return}
    showTag();
    if(!active()||FieldMap.visible||travel||document.hidden||scene.leaving){steady=0;return}
    const watching=s.phase==='observe',tracing=s.phase==='gather'&&book.isLeaf(s)&&s.trace===null&&!winterBox();
    if(!watching&&!tracing)return;
    const b=scene.bird;
    const focus=watching&&b&&frame.find(o=>o.key===b.key);
    const insect=FieldInsects.current;
    // A camera lock or a deliberate steady observation both count. A wild
    // neighbour with the same species ID must never complete the report.
    const seen=watching?
      (reaches()&&focus&&distance(b)>1.25&&!!hold&&lock===b.key):
      (reaches()&&insect&&book.canTrace(insect.id)&&FieldInsects.searching&&FieldInsects.target());
    const id=seen?(watching?b.key:insect.id):null;
    steady=seen?(id===lastSeen?steady:0)+dt:0;lastSeen=id;
    if(steady<(watching?1.65:1.3))return;
    const event=watching?{kind:'observe',bird:b.id,method:'watch'}:{kind:'trace',id};
    if(change(event))toast(watching?'观察已记录 · 收镜后点「主线」联系林溪':'找到食痕 · 点「主线」翻看叶背',3200);
  }
  function stamp(proof){
    if(!allowed()||!book.qualifies(s.job,proof))return false;
    return change({kind:'stamp',proof,place:cam.place});
  }
  function photo(b,capture){
    PatrolBoard.photo(b,capture);
    if(s?.job!=null){
      if(!b.caseBird&&stamp({type:'bird',bird:b.id,capture,flying:b.flight,waterside:Wildlife.waterside(b.id)}))
        flashStamp();
      return;
    }
    if(!started()||s.phase!=='observe'||!active()||!reaches()||b.key!==scene.bird?.key||distance(b)<=1.25)return;
    change({kind:'observe',bird:b.id,method:'camera',capture});
  }
  function macro(p){
    const logged=PatrolBoard.macro(p);
    if(s?.job!=null&&p.place===cam.place&&stamp({type:'macro',micro:p.id,insect:p.insect})){flashStamp();return 'stamp'}
    if(!s||!local()||!book.isLeaf(s)||winterBox()||s.phase!=='gather'||s.trace!==null||p.place!==cam.place||
       !book.canTrace(p.insect)||FieldInsects.current?.id!==p.insect||!reaches())return logged?'patrol':false;
    return change({kind:'trace',id:p.insect})?'trace':false;
  }
  function aim(p,height){
    cam.yaw=Math.atan2(p.x-cam.x,cam.z-p.z);
    cam.pitch=Math.atan2(p.y+height-cam.y,distance(p));
    World.project();
  }
  function retry(){
    if(scene.failed){
      leave();sync();message('正在重试加载这只鸟，稍后再点一次。');
    }else message('正在准备观察，请稍候。');
  }
  function watch(){
    const b=scene.bird;
    if(!b||!scene.active){retry();return}
    if(distance(b)<1.35){message('离它太近了，往后退两步再观察。');return}
    dialog.close();unpin();
    if(FieldInsects.searching)FieldInsects.search(false);
    aim(b,b.id===6?.32:b.id===22?.097:.066);
    const subject=World.flock(clock).find(o=>o.key===b.key);
    if(subject?.visible){
      const [yaw,pitch]=World.point(subject.cx,subject.cy);
      cam.yaw=yaw;cam.pitch=pitch;World.project();
    }
    lift('toggle',cam.w/2,cam.h/2,null,{yaw:cam.yaw,pitch:cam.pitch});
    toast('等对焦框变绿 · 拍一张或稳住约 2 秒',2700);
  }
  function findInsect(){
    const p=near.point;dialog.close();unpin();
    FieldInsects.seek(p.id);searchOwner=true;
    aim(p,p.height+.025);
    toast('对准凤蝶停留片刻，或点按它拍一张微距',3400);
  }
  function route(){
    dialog.close();
    pin=near;
    if(!Waypoint.mark(pin))toast('请在岸上打开主线导航');
    else if(Waypoint.goal)toast('前往'+near.name+' · 到达后点「主线」');
  }
  async function crossing(){
    const c=current(),rev=s.revision,button=$('storyCross');
    button.disabled=true;button.textContent='规划中…';
    try{
      await ShuRegion.connect();
      if(rev!==s.revision||!dialog.open||!button.isConnected||!ready||!allowed())return;
      pin=ShuRegion.remote(c.site,c.index);
      dialog.close();Waypoint.mark(pin);
    }catch{if(button.isConnected){button.disabled=false;button.textContent='重试导航';message('地图未能载入，也可直接从目的地入园。')}}
  }
  function headToCase(){
    if(cam.ride||cam.aboard){message('请先下车或上岸。');return}
    dialog.close();
    locationChange(current().site);
  }
  // A few seconds looking through the ranger's binoculars. This view uses
  // the live flock; it never changes the player's lens selection or location.
  let view=null;
  function endFollow(event){
    if(!view)return;
    // Leave the button in place through pointerup. Hiding it on touch-down
    // redirects the compatibility click to Settings underneath on phones.
    if(event?.type==='pointerdown'&&event.target===$('flightReturn'))return;
    if(event?.type==='keydown'&&event.key==='Escape'){
      event.preventDefault();event.stopImmediatePropagation();
    }
    view=null;camera.classList.remove('rescueFlight');$('flightReturn').hidden=true;
    window.removeEventListener('keydown',endFollow,true);
    camera.removeEventListener('pointerdown',endFollow,true);
    camera.removeEventListener('wheel',endFollow,true);
    if(!Scouting.active)cam.binocular=false;
    if(!hold&&!travel&&!Scouting.active)cam.mm=World.wide;
    World.project();PanGyro.reset();
  }
  function follow(t){
    if(!view)return;
    if(!scene.leaving||!active()||FieldMap.visible||Scouting.active||hold||travel||dialog.open||cam.thermal){
      endFollow();return;
    }
    const f=scene.leaving,age=t-f.start,elapsed=Math.max(0,age-f.lead);
    const ease=x=>{const v=Math.min(1,Math.max(0,x));return v*v*(3-2*v)};
    const pos=scene.path(f,elapsed);
    const reach=distance(pos);
    const yaw=Math.atan2(pos.x-cam.x,cam.z-pos.z);
    const pitch=Math.atan2(pos.y-cam.y,reach);
    const blend=ease(age/.46);
    cam.yaw=view.yaw+World.angle(yaw-view.yaw)*blend;
    cam.pitch=view.pitch+(pitch-view.pitch)*blend;
    const close=1+.46*(1-ease((age-f.lead+.34)/.74));
    const zoom=Math.min(view.limit,Math.max(2.6,reach*view.power*close));
    cam.mm=World.wide*(1+(zoom-1)*blend*ease((f.duration-elapsed)/.91));
    cam.binocular=true;
    World.project();
  }
  function followRelease(b){
    if(reduced.matches||cam.thermal)return;
    view={limit:b.id===6?12:23,power:b.id===6?.37:b.id===10?1.79:1.42,
      yaw:cam.yaw,pitch:cam.pitch};
    const exit=$('flightReturn');
    exit.textContent=current().tag+'  ·  返回取景';exit.hidden=false;exit.onclick=endFollow;
    camera.classList.add('rescueFlight');
    window.addEventListener('keydown',endFollow,true);
    camera.addEventListener('pointerdown',endFollow,true);
    camera.addEventListener('wheel',endFollow,{capture:true,passive:true});
  }
  function release(){
    if(!scene.active){retry();return}
    if(distance(scene.bird)<1.35){message('给它留些空间，往后退两步再放归。');return}
    dialog.close();unpin();hideTips();
    if(FieldInsects.searching)FieldInsects.search(false);
    aim(scene.bird,scene.bird.id===6?.32:.105);
    if(scene.release(clock)){
      followRelease(scene.bird);entry.lastChild.textContent='觅食';
    }
  }
  const portraits=['#b7d6c6','#d4d7a9','#dbbc92','#aed0d5'];
  const roleFor=()=>s.phase==='gather'||s.phase==='clean'?current().guide:
    ['diet','deliver','recover','release'].includes(s.phase)?'doctor':'ranger';
  const number=n=>String(n+1).padStart(2,'0');
  const button=(id,text,cls='secondary')=>'<button type="button" id="'+id+'" class="'+cls+'">'+text+'</button>';
  const message=text=>{if($('storyHint'))$('storyHint').textContent=text};
  function plate(c,n){
    return '<aside class="storyPlate" style="--paper:'+portraits[n]+'"><div class="plateInfo"><span>档案 '+c.tag+
      '</span><span>'+sideName(c.site)+'</span></div><div class="plateArt"><img alt="'+birds[c.bird].name+
      '" src="'+file(c.bird)+'"></div><div class="plateFoot"><b>'+birds[c.bird].name+
      '</b><small>'+Catalog[c.bird].latin+'</small></div></aside>';
  }
  function jobPlate(i){
    const person=book.people[book.jobs[i].giver];
    const art=['wing','camera','butterfly','leaf'][i];
    return '<aside class="storyPlate" style="--paper:'+portraits[i]+'">'+
      '<div class="plateInfo"><span>委托 '+number(i)+'</span><span>山湖巡护</span></div>'+
      '<div class="plateArt jobArt">'+icon(art)+'</div><div class="plateFoot"><b>'+person.name+
      '</b><small>'+person.job+'</small></div></aside>';
  }
  function pages(){
    return '<div class="chapterPath">'+book.cases.map((c,i)=>{
      const current=i===s.chapter;
      const label=s.records[i]?'✓':number(i);
      return '<button data-chapter="'+i+'"'+(current?' aria-current="step"':'')+
        (i>s.chapter?' disabled':'')+'><b>'+label+'</b><span>'+c.title+'</span></button>';
    }).join('')+'</div>';
  }
  function banner(){
    return '<div class="storyTools">'+PatrolBoard.footer()+button('storyLog','巡护档案 · '+s.records.length+'/4','storySub')+
      (done()?button('storyCard','巡护纪念卡','storySub'):'')+
      (started()?button('storyPause','暂停主线','storySub'):'')+
      '<small>'+(volatile?'当前进度仅本次有效':FieldAccount.user?'本机 · 此账号':'本机 · 游客')+'</small></div>';
  }
  function flashStamp(){
    const mark=s.stamps.at(-1);
    entry.lastChild.textContent='新回信';
    entry.title='巡护委托 · '+book.jobs[mark.job].label+' 已完成';
    if(s.stamps.length===book.jobs.length&&!hold&&!Macro.active)toast('四封回信到齐 · 获得「四方回信」勋章');
  }
  async function macroMemory(mark){
    const insect=MacroField.species[mark.insect];
    panel(insect.name,'夏禾 · 微距记录',
      '<div class="surveyImage"><p id="surveyState" role="status">正在读取微距相册…</p>'+
      '<img id="surveyPic" alt="'+insect.name+'" hidden></div>',
      'rescuePanel',jobs);
    const image=$('surveyPic'),status=$('surveyState');
    try{
      const src=await Macro.albumPhoto(mark.micro,mark.insect,mark.place);
      if(!image.isConnected)return;
      if(!src)throw Error();
      image.src=src;await image.decode();
      status.hidden=true;image.hidden=false;
    }catch{status.textContent='本机未找到这张原片，夏禾的回信和签章仍然保留。'}
  }
  function jobs(){
    const rev=s.revision,stamps=s.stamps??[];
    const evidence=[];
    const cards=book.jobs.map((j,i)=>{
      const own=s.job===i,proof=stamps.find(r=>r.job===i);
      const who=book.people[j.giver];
      if(proof?.micro)evidence[i]=proof;
      else if(proof?.capture)evidence[i]=photos.find(p=>p.id===proof.capture&&p.bird===proof.bird&&p.place===proof.place);
      return '<section class="jobCard" data-state="'+(proof?'complete':own?'taken':'free')+'">'+
        '<small>'+who.name+' · '+who.job+'</small><h3>'+j.label+'</h3>'+
        '<p>'+(proof?j.reply:own?j.tips:j.brief)+'</p>'+
        (evidence[i]?button('stampShot'+i,'看照片'):'')+
        (proof?'<strong>✓ '+habitats[proof.place][0]+' · '+new Date(proof.when).toLocaleDateString('zh-CN')+'</strong>':
          button('take'+i,own?'放下委托':s.job!=null?'换成这项':'接下委托',own?'secondary':'primary'))+'</section>';
    }).join('');
    panel('巡护委托',stamps.length+' / '+book.jobs.length,
      '<div class="jobBoard">'+cards+'</div><p class="storyFine">'+
      (stamps.length===book.jobs.length?'四位伙伴的回信已收齐。你可以随时回来翻看。':
       '任选一项，在单人探索时手动拍下新照片即可。不限时，换图保留。')+'</p>','rescuePanel',open);
    for(let i=0;i<book.jobs.length;i++){
      const p=evidence[i];
      if(p)$('stampShot'+i).onclick=()=>p.micro?macroMemory(p):showPhoto(p,'',false,undefined,jobs);
      const b=$('take'+i);if(!b)continue;
      b.onclick=()=>{
        const withdraw=s.job===i;
        if(!change({kind:withdraw?'withdraw':'take',job:i},rev)){open();return}
        if(withdraw){jobs();return}
        dialog.close();toast('已接下「'+book.jobs[i].label+'」 · 点主线看提示',3200);
      };
    }
  }
  function log(){
    const crew=Object.entries(PatrolBook.people).map(([id,p])=>{
      const line=id==='angler'&&s.records.length?'你带回了它的第一份鱼虾。他一直记着湖 01。':
        id==='doctor'&&s.records.length?'和你一起放归了 '+Math.min(3,s.records.length)+' 只鸟。':
        id==='naturalist'&&s.records[1]?'她把找到山雀食物的那片叶子夹进了手记。':
        id==='ranger'&&done()?'她把下一次湖岸巡查交给了你。':p.bio;
      return '<li><b>'+p.name+'</b><small>'+p.job+'</small><p>'+line+'</p></li>';
    }).join('');
    const records=s.records.map((r,i)=>{
      const c=book.cases[i];
      return '<button data-record="'+i+'"><img src="'+file(c.bird)+'" alt=""><span><strong>'+c.reward+
        '</strong><small>'+c.place+' · '+(r.proof==='camera'?'照片记录':'现场观察')+' · '+new Date(r.when).toLocaleDateString('zh-CN')+
        '</small></span><b>›</b></button>';
    }).join('');
    panel('巡护档案',PatrolBoard.title||(done()?'山湖巡护员':'山湖救护站'),
      '<div class="storyRecords"><div><h3>我的记录</h3>'+(records||'<p>第一封放归回信会收藏在这里。</p>')+
      '</div><div><h3>一起巡护的人</h3><ul>'+crew+'</ul></div></div>'+
      '<p class="storyFine">手记按玩家保存在本机，离开游戏不扣进度。游戏中的食物交给救护站检查。现实中遇见受伤的野鸟，请联系专业救护人员，不自行投喂。</p>',
      'rescuePanel',open);
    for(const b of $('panel').querySelectorAll('[data-record]'))b.onclick=()=>memory(+b.dataset.record,log);
  }
  function memory(i,back){
    const c=book.cases[i],capture=s.records[i].capture;
    const shot=capture&&photos.find(p=>p.id===capture&&p.bird===c.bird&&p.place===c.site);
    panel('第'+count[i]+'章 · '+c.title,'巡护回信',
      '<div class="storyGrid">'+plate(c,i)+'<section class="storyContent"><small class="storySpeaker">林溪 · 巡护员</small>'+
      '<h3>'+c.reward+'</h3><p>'+c.note+'</p>'+
      '<div class="storyActions">'+(shot?button('storyPhoto','查看当时的照片','primary'):'')+
      button('storyReturn','返回手记',shot?'secondary':'primary')+'</div></section></div>',
      'rescuePanel',back);
    $('storyReturn').onclick=back;
    if(shot)$('storyPhoto').onclick=()=>showPhoto(shot,'',false,undefined,()=>memory(i,back));
  }
  function inventory(c){
    if(!['gather','deliver'].includes(s.phase))return '';
    return '<div class="storyBag">'+[...new Set(c.menu)].map(item=>{
      const amount=a=>a.filter(value=>value===item).length;
      const n=amount(s.bag),need=amount(c.menu);
      return '<span class="'+(n===need?'packed':'')+'">'+book.items[item]+' <b>'+n+' / '+need+'</b></span>';
    }).join('')+'</div>';
  }
  function open(){
    if(cam.bio){toast('收回设备后可查看手记');return}
    if(!ready||!entry||!allowed()||FieldMap.visible||Macro.active||KitSwap.busy)return;
    RescueFood.stop();refresh();PatrolBoard.flush();PatrolBoard.storyFirst();
    const letter=entry.lastChild.textContent==='新回信';
    sync();
    if(local()){if(!home)prepare();choosePoint()}
    if(done()&&letter){jobs();return}
    const c=current(),n=s.chapter,rev=s.revision;
    const phase=s.phase;
    const person=s.job==null&&near?.index>0&&phase==='gather'&&c.site===8?
      {name:'沿湖钓友',job:'岸钓志愿者'}:book.people[book.jobs[s.job]?.giver??roleFor()];
    const handlers={},actions=[];
    let hint='',title='',text='';
    const choice=(id,label,handler,cls='secondary')=>{
      handlers[id]=handler;actions.push(button(id,label,cls));
    };
    const main=(label,handler)=>choice('storyAct',label,handler,'primary');
    const commit=e=>{
      if(!active()||!reaches()||!dialog.open||rev!==s.revision){open();return}
      if(!change(e,rev)){open();return}
      if(e.kind==='recycle')audio.success();
      open();
    };
    const check=next=>()=>{if(active()&&reaches()&&rev===s.revision)next();else open()};
    const advance=kind=>()=>{change({kind},rev);open()};
    if(s.paused){
      title='手记已收起';text='进度停在「'+stepName()+'」。人不在时由救护站照看，不会超时。';
      main('继续巡护',advance('resume'));
    }else if(phase==='offer'){
      title=c.place+'的来讯';text=c.brief;
      main('接下任务',advance('accept'));
      hint='可随时暂停。完成本章能获勋章，也可以先接巡护任务。';
    }else if(phase==='done'){
      title=done()?'山湖巡护员':'收到回信 · '+c.reward;text=c.note;
      if(done()){
        const task=book.jobs[s.job],num=s.stamps?.length||0;
        if(task){
          title=task.label;text=task.brief;hint=task.tips;
          main('继续拍摄',()=>dialog.close());
          choice('storyJobs','更换委托',jobs);
        }else{
          hint='3 只鸟已放归，1 次回访完成。可保存你的巡护纪念卡。';
          main('巡护委托 · '+num+'/'+book.jobs.length,jobs);
          choice('storyRoam','继续拍鸟',()=>dialog.close());
        }
      }else main('下一章 · '+book.cases[n+1].title,advance('next'));
    }else if(!same()){
      const name=sideName(c.site),gate=c.site===4?'北门':'望蜀台';
      title='前往'+name+' · '+c.place;
      text=phase==='observe'?c.clue:'救护单还在，回到'+c.place+'继续「'+stepName()+'」。';
      if(!cam.ride&&!cam.aboard)main('从'+name+gate+'出发',headToCase);
      if(ShuRegion.enabled())choice('storyCross','沿路跨区导航',crossing);
      if(cam.ride||cam.aboard)hint='下车或上岸后可直接换图。';
    }else if(scene.leaving){
      title='它起飞了';text='回到画面看它离开，稍后就能收到巡护回信。';
      main('看放归',()=>dialog.close());
    }else if(!reaches()){
      const range=Math.round(World.metres(distance(near)));
      title='前往'+near.name;
      text=patches?provisionTip(c):phase==='observe'?c.clue:phase==='deliver'?c.place+'的方遥正在等你。':'回到'+c.place+'，继续「'+stepName()+'」。';
      main('导航 · '+Math.max(1,range)+' 米',route);
      hint='沿路骑行、观光车或自己走，到达后点「主线」。';
    }else if(cam.ride||cam.aboard){
      title='已到附近';text='停稳后下车，再和'+person.name+'对话。';
      main('回到现场',()=>dialog.close());
    }else if(lookout()&&c.site===8&&cam.crouched){
      title='站起来看向湖面';text='从栏杆上方，才能看清白鹭脚边的细节。';
      main('起身',()=>{dialog.close();toggleCrouch();toast('起身后点「主线」继续')});
    }else if(phase==='observe'){
      title='看清'+birds[c.bird].name;text=c.clue;
      main('举镜观察',check(watch));
      hint='拍下这只鸟，或稳住绿框约两秒。';
    }else if(phase==='report'||phase==='diet'){
      const report=phase==='report',right=report?c.correct:c.meal;
      title=report?'你会怎么做？':'救护站需要什么？';text=report?c.report:winterBox()?'雪落在枝头，山雀还在查看卷叶里的食痕。夏禾带来的饲养盒里，哪一种适合它？':c.care;
      const options=report?c.responses:c.diets;
      options.forEach((label,i)=>choice('answer'+i,label,check(()=>{
        if(i===right){commit({kind:report?'answer':'diet',choice:i});return}
        $('answer'+i).disabled=true;
        message(report?c.warning:'再想想它在野外从哪里找到食物。');
      })));
      hint=report?'记录来自'+(s.observed==='camera'?'本次拍摄':'现场观察')+' · 选择一种处理方式。':'按它的食性准备，交给方遥检查。';
    }else if(phase==='gather'||phase==='clean'){
      const lake=c.site===8,fish=phase==='gather'&&lake;
      title=fish?(near.index===0?'望蜀台':Beiyan.plan.stations[near.index].name)+' · 岸钓':
        lake?'给湖岸收尾':book.isLeaf(s)?s.trace===null?'跟着凤蝶找食痕':'检查寄主植物':'一顿林下餐';
      text=provisionTip(c);
      if(fish){
        main(s.bag.length?'换虾笼':'拿起鱼竿',check(()=>RescueFood.fishing(s,BeiyanLife.banks[near.index],commit,open,person.name)));
      }else if(winterBox()){
        title='北门值守点 · 冬季备食';
        main('打开饲养盒',check(()=>RescueFood.inspect(s,commit,open,cam.season)));
      }else if(book.isLeaf(s)&&s.trace===null){
        main('看向'+MacroField.species[near.point.id].name,check(findInsect));
        hint='对准凤蝶停留片刻，或点按它拍一张微距。';
      }else{
        if(book.isLeaf(s))text='找到了'+MacroField.species[s.trace].name+'。让成蝶飞走，看看附近的嫩叶和卷叶。';
        main(lake?'检查钓位':book.isLeaf(s)?'翻看叶背':'检查林下',check(()=>RescueFood.inspect(s,commit,open)));
      }
    }else if(phase==='deliver'){
      title='把食物交给方遥';text='这份食物给「'+c.tag+'」。我来检查，合适的才能送进恢复区。';
      main('交给救护站',()=>commit({kind:'deliver'}));
    }else if(phase==='recover'){
      title='方遥的护理记录';text=c.returnLine;
      main('翻到复查日',()=>commit({kind:'clear'}));
      hint='康复需要时间。游戏将跳到复查那天。';
    }else if(phase==='release'){
      title='通过放归评估';text=c.recovery;
      main('看它觅食、起飞',check(release));hint=c.release;
    }
    const history='<div class="storyStamp">'+(s.job!=null?'进行中':phase==='done'?'✓ 已记录':c.place+' · '+stepName())+'</div>';
    const line=bad?'已有手记格式无法识别。原记录保留，本次进度仅临时有效。':
      volatile?'浏览器无法保存这份手记，进度仅本次有效。':hint;
    panel('归野手记',s.job!=null?'巡护委托':'第'+count[n]+'章 / '+c.title,
      (s.job!=null?'':pages())+'<div class="storyGrid">'+(s.job!=null?jobPlate(s.job):plate(c,n))+'<section class="storyContent"><div class="storyByline">'+
      '<span class="storySpeaker">'+person.name+' · '+person.job+'</span>'+history+'</div><h3>'+title+
      '</h3><p>'+text+'</p>'+inventory(c)+'<div class="storyActions">'+actions.join('')+
      '</div><small role="status" id="storyHint">'+line+'</small></section></div>'+banner(),'rescuePanel');
    for(const [id,handler] of Object.entries(handlers))$(id).onclick=handler;
    for(const b of $('panel').querySelectorAll('[data-chapter]')){
      const i=+b.dataset.chapter;
      b.onclick=()=>{if(s.records[i])memory(i,open);else open()};
    }
    if($('storyPause'))$('storyPause').onclick=()=>{change({kind:'pause'},rev);dialog.close();toast('主线已暂停 · 随时可继续')};
    PatrolBoard.bind();$('storyLog').onclick=log;
    if($('storyCard'))$('storyCard').onclick=()=>RescuePrint.open(s,open);
  }
  return {open,home:PatrolBoard.open,visit,leave(){PatrolBoard.leave();leave()},update,evidence,photo,macro,
    motion:PatrolBoard.motion,ferry:PatrolBoard.ferry,get following(){return !!view}};
})();
