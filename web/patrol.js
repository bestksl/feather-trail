// One selected side assignment. Rescue chapters keep running independently,
// so a photographer can collect survey evidence while following the story.
const PatrolBoard=(()=>{
  const book=PatrolBook,art=PatrolArt,slot=Rescue.patrolSlot;
  const allowed=()=>!LiveRoom.self&&!BirdRace.running;
  const canOpen=()=>allowed()&&ready&&!cam.bio&&!FieldMap.visible&&!Macro.active&&!KitSwap.busy;
  const inField=()=>allowed()&&ready&&!document.hidden&&!travel&&!FieldMap.visible&&!dialog.open&&!Macro.active;
  const active=()=>book.task(s?.active);
  const row=id=>s.rows[id]??{n:0};
  const done=id=>row(id).done!=null;
  const medal=id=>book.medals.find(m=>m.id===id);
  const score=()=>book.earned(s,story);
  const pin=()=>s.pin&&score().has(s.pin)?medal(s.pin):null;
  const btn=(id,text,style='secondary')=>'<button id="'+id+'" type="button" class="'+style+'">'+text+'</button>';
  const two=n=>String(n).padStart(2,'0');
  const date=n=>{const d=new Date(n);return d.getFullYear()+'.'+two(d.getMonth()+1)+'.'+two(d.getDate())};
  let s,story,key,raw,entry,leaf,volatile=false,bad=false,preferred=false,notice=null;
  let rest=0,metres=0,trip=null,pinPoint=null,last=-1;
  function clearMark(){
    if(pinPoint&&Waypoint.goal===pinPoint)Waypoint.clear();
    pinPoint=null;
  }
  function reset(){
    metres=rest=0;trip=null;last=-1;
    RescueScene.withdraw();clearMark();
  }
  function restore(){
    key=FieldAccount.key(slot);volatile=false;
    try{raw=localStorage.getItem(key)}catch{raw=null;volatile=true}
    s=book.read(raw);bad=!s;
    if(!s){volatile=true;s=book.initial()}
    notice=null;preferred=!!s.active;
    reset();
  }
  function changed(){
    if(!s||key!==FieldAccount.key(slot)){restore();return true}
    try{if(raw===localStorage.getItem(key))return false}catch{volatile=true;return false}
    restore();return true;
  }
  function visit(storyState){
    if(!entry){
      entry=$('rescueOpen');leaf=entry.querySelector('svg').outerHTML;
      window.addEventListener('storage',event=>{
        if(event.key!==key&&event.key!==null||!changed())return;
        decorate();
        if(dialog.open&&dialog.className.includes('patrol'))dialog.close();
      });
      document.addEventListener('visibilitychange',()=>{if(document.hidden){rest=0;flush()}});
      window.addEventListener('pagehide',flush);
      dialog.addEventListener('close',()=>{rest=0});
    }
    story=storyState;changed();decorate();
  }
  function write(action,ticket=s.revision){
    if(changed()||!allowed())return false;
    const before=s.active;
    const next=book.advance(s,{...action,ticket},story);
    if(!next)return false;
    s=next;
    if(!bad){
      const data=JSON.stringify(s);
      try{localStorage.setItem(key,data);raw=data;volatile=false}catch{volatile=true}
    }
    if(before!==s.active){
      reset();preferred=!!s.active;
      notice=before&&done(before)?before:null;
    }
    if(before!==s.active||action.type==='wear')decorate();
    return true;
  }
  function decorate(){
    const worn=pin(),id=worn?.id??'';
    if((entry.dataset.worn||'')!==id){
      entry.dataset.worn=id;
      entry.querySelector('svg').outerHTML=worn?art.pin(worn):leaf;
    }
    const t=active();
    const extra=!!notice||!!(t&&preferred);
    entry.querySelector('span').textContent=extra?'巡护':'主线';
    if(!extra&&entry.dataset.side==='true'){
      entry.lastChild.textContent='';
      delete entry.dataset.side;
      entry.title='归野手记 · 救护主线 (L)';
    }
    if(extra){
      entry.dataset.side='true';
      entry.dataset.active='true';
      entry.title=(notice?'新勋章 · '+medal(notice).title:t.title)+(worn?' · '+worn.title:'')+' (L)';
      entry.lastChild.textContent=notice?'新勋章':label(t);
    }
  }
  function announce(t){
    const n=row(t.id).n;
    if(done(t.id)){
      audio.success();
      if(!hold&&!Macro.active&&!dialog.open&&!cam.aboard&&!cam.ride)toast('获得勋章 · '+t.medal);
    }else if(preferred)entry.lastChild.textContent=n+'/'+t.goal+t.unit;
  }
  function place(t){
    const stop=t.stops?.[Math.min(row(t.id).n,t.stops.length-1)];
    if(!stop)return null;
    const [site,index]=stop;
    if(cam.place!==site)return {site,index};
    const station=site===6?Ferry.station(index):Trail.parks[site].stations[index];
    return {site,index,station,distance:World.metres(Math.hypot(station.x-cam.x,station.z-cam.z))};
  }
  const onFoot=()=>!cam.bio&&!cam.ride&&!cam.aboard&&!FieldDrive.cruise&&!(cam.jumpTime>0);
  const here=p=>!!p?.station&&p.distance<=6&&onFoot();
  function label(t){
    const p=place(t);
    if(p){
      if(!p.station)return habitats[p.site][0];
      if(t.id==='ferry'&&cam.aboard)return '在途';
      if(p.distance>6)return Math.round(p.distance)+' 米';
      if(cam.ride)return '下车';
      if(t.id==='quiet')return Math.min(8,Math.floor(rest))+'/8 秒';
      return t.id==='ferry'?'乘船':'到站';
    }
    return (row(t.id).n+Math.floor(metres))+'/'+t.goal+t.unit;
  }
  function tick(time,storyActive){
    if(!s)return;
    const t=active();
    if(!t||!allowed()||cam.bio)return;
    if(last<0||time<last||time-last>=.2){
      last=time;
      if(preferred){
        const text=label(t);
        if(entry.lastChild.textContent!==text)entry.lastChild.textContent=text;
      }
      if(t.group===0){
        const p=place(t);
        if(p.distance<23&&!cam.aboard&&(!storyActive||preferred&&!RescueScene.leaving))RescueScene.dispatch(p.station,t.by,book.people[t.by]);
        else RescueScene.withdraw();
      }
    }
    if(!storyActive&&RescueScene.dispatched)RescueScene.tick(time);
  }
  // Flush only whole metres every 25 m, when leaving, or when opening the
  // journal. Never credit teleports, a passenger seat or a camera move.
  function flush(){
    const id=s?.active;
    if((id!=='green'&&id!=='slow')||metres<1)return;
    const d=Math.min(25,Math.floor(metres));
    metres-=d;
    if(write({id,type:'move',metres:d})&&done(id))announce(book.task(id));
  }
  function motion(dt,d,elapsed){
    const id=s?.active;
    if(id!=='quiet'&&id!=='slow'&&id!=='green')return;
    if(!inField()||!(dt>0)||cam.bio||cam.aboard||cam.ride?.seat){rest=0;return}
    if(id==='quiet'){
      if(d>.0001||!onFoot()||cam.place!==3||!here(place(active()))){rest=0;return}
      rest+=Math.min(.25,elapsed??dt);
      if(rest>=active().goal&&write({id,type:'wait',site:cam.place,seconds:rest}))announce(book.task(id));
      return;
    }
    if(!(d>0)||!Number.isFinite(d)||d>Math.min(8,35*dt+.25)||RoadPatrol.inspecting)return;
    if(id==='green'){
      if(cam.ride&&!['cycle','bike'].includes(cam.ride.kind))return;
    }else{
      const car=FieldDrive.rally;
      if(cam.ride?.kind!=='wrc'||!car||car.unrestricted||FieldDrive.cruise||car.dirt||RoadPatrol.speeding||
          Math.round(Math.abs(car.speed)*3.6)>ForestPass.limit||!RallyField.road(cam.x,cam.z))return;
    }
    metres+=d;
    if(metres>=25||metres+row(id).n>=active().goal)flush();
  }
  function ferry(port,depart){
    if(!allowed()||s?.active!=='ferry'||cam.place!==6)return;
    if(depart){trip={port,key};return}
    const start=trip;trip=null;
    if(start&&start.key===key&&write({id:'ferry',type:'land',from:start.port,to:port,site:6}))announce(book.task('ferry'));
  }
  function photo(b,capture){
    const t=active();
    if(t?.group!==1||b.caseBird||!allowed())return;
    if(write({id:t.id,type:'photo',place:cam.place,bird:b.id,flying:!!b.flight,capture,
        water:t.id==='divide'&&Wildlife.waterside(b.id)}))announce(t);
  }
  function macro(p){
    if(s?.active!=='web'||p.place!==cam.place||!allowed())return false;
    if(!write({id:'web',type:'macro',place:p.place,insect:p.insect,capture:p.id}))return false;
    announce(book.task('web'));return true;
  }
  function leave(){flush();reset()}
  function storyFirst(){
    preferred=false;notice=null;RescueScene.withdraw();decorate();
  }
  function open(){
    if(!canOpen())return;
    changed();flush();
    if(notice){const id=notice;notice=null;showMedal(id);return}
    if(preferred&&s.active){detail(s.active);return}
    RescueJournal.open();
  }
  function talk(){
    if(!canOpen())return;
    if(s.active&&active()?.group===0){detail(s.active);return}
    open();
  }
  function footer(){
    return btn('patrolList','巡护任务 · '+book.count(s)+'/'+book.list.length,'storySub')+
      btn('patrolMedals','勋章 · '+score().size+'/'+book.medals.length,'storySub');
  }
  function bind(){
    $('patrolList').onclick=()=>board(active()?.group??0);
    $('patrolMedals').onclick=gallery;
  }
  function storageLine(){
    return bad?'巡护档案格式无法识别，已保留旧档。本次进度仅临时有效。':
      volatile?'浏览器空间不足，本次进度可能无法保存。':'任务可切换，已完成的步骤会保留。';
  }
  function board(group=0){
    if(!canOpen())return;
    changed();flush();
    const tabs=book.groups.map((name,i)=>{
      const total=book.list.filter(t=>t.group===i&&done(t.id)).length;
      return '<button data-section="'+i+'" aria-pressed="'+(i===group)+'">'+name+'<small>'+total+'/4</small></button>';
    }).join('');
    const cells=book.list.filter(t=>t.group===group).map(t=>{
      const medalArt=art.pin(medal(t.id),true),n=row(t.id).n;
      const note=done(t.id)?'✓ 已完成':s.active===t.id?'巡护中':n?n+'/'+t.goal+t.unit:'可接取';
      return '<button class="patrolCard" data-assignment="'+t.id+'" aria-pressed="'+(s.active===t.id)+'">'+medalArt+
        '<span><strong>'+t.title+'</strong><small>'+t.where+'</small></span><em>'+note+'</em></button>';
    }).join('');
    panel('巡护任务',book.count(s)+' / '+book.list.length+' 完成',
      '<nav class="patrolNav">'+tabs+'</nav><div class="patrolCards">'+cells+'</div>'+
      '<div class="patrolFoot"><small>'+storageLine()+'</small>'+btn('openAwards','我的勋章 · '+score().size,'storySub')+'</div>',
      'rescuePanel patrolPanel',RescueJournal.open);
    for(const el of $('panel').querySelectorAll('[data-section]'))el.onclick=()=>board(+el.dataset.section);
    for(const el of $('panel').querySelectorAll('[data-assignment]'))el.onclick=()=>detail(el.dataset.assignment);
    $('openAwards').onclick=()=>gallery(()=>board(group));
  }
  function evidence(t){
    const r=row(t.id),keys=r.picks??[],n=r.n;
    let steps;
    if(t.group===1){
      steps=({trio:['第一种','第二种','第三种'],divide:['北雁湖 · 水鸟','大蜀山 · 林鸟'],
        web:['昆虫','野鸟'],flight:['未起飞','飞行中']})[t.id].map((name,i)=>{
        const slot=({divide:['lake','hill'],web:['macro','bird'],flight:['rest','air']})[t.id]?.[i];
        const mark=slot?keys.find(p=>p.slot===slot):keys[i];
        const who=mark&&(mark.slot==='macro'?MacroField.species[mark.insect]?.name:birds[mark.bird]?.name);
        return [name+(mark?' · '+(who||'已记录'):''),!!mark];
      });
    }else if(t.id==='line')steps=[['听瀑滩',n>0],['白鹭洲',n>1]];
    else if(t.id==='pane')steps=['左窗','中窗','右窗'].map((v,i)=>[v,n>i]);
    else if(t.id==='ferry')steps=[[((r.from??(cam.place===6?Ferry.port:0))?'岛上码头 → 中庙':'中庙 → 岛上码头'),done(t.id)]];
    if(steps)return '<div class="taskSteps">'+steps.map(([v,ok])=>'<span'+(ok?' class="filled"':'')+'>'+(ok?'✓ ':'○ ')+v+'</span>').join('')+'</div>';
    if(t.goal>1)return '<div class="taskProgress"><progress max="'+t.goal+'" value="'+n+'"></progress><b>'+n+' / '+t.goal+' '+t.unit+'</b></div>';
    return '';
  }
  function navigate(t,p){
    if(cam.aboard)return;
    dialog.close();
    if(p.station){
      pinPoint=p.station;
      if(Waypoint.mark(p.station))toast('前往'+p.station.name+' · 到站后点「巡护」');
      return;
    }
    if(cam.ride){toast('请先下车再换地图');return}
    const oldKey=key;
    locationChange(p.site).then(()=>{
      if(!ready||active()!==t||cam.place!==p.site||oldKey!==key||!allowed())return;
      const target=place(t);
      if(here(target))toast('已到'+target.station.name+' · 点「巡护」');
      else if(!Waypoint.goal){pinPoint=target.station;Waypoint.mark(pinPoint)}
    });
  }
  function work(t){
    const p=place(t),n=row(t.id).n,ticket=s.revision;
    if(!here(p)||active()!==t||!canOpen()){detail(t.id);return}
    PatrolWork.open(t,n,()=>{
      if(!canOpen()||!dialog.open||!here(place(t))||
        !write({id:t.id,type:'solve',stage:n,site:p.site,index:p.index},ticket)){
        board(t.group);return;
      }
      if(done(t.id)){
        audio.success();showMedal(t.id);
      }else if(t.id==='pane')work(t);
      else{clearMark();RescueScene.withdraw();detail(t.id)}
    },()=>detail(t.id));
  }
  function detail(id){
    if(!canOpen())return;
    changed();flush();
    const t=book.task(id),person=book.people[t.by],progress=row(id),p=place(t);
    const chosen=id===s.active,ok=done(id),ticket=s.revision;
    const actions=[],hooks={};
    let hint=storageLine();
    function action(name,text,run,cls='primary'){
      actions.push(btn(name,text,cls));
      hooks[name]=()=>{
        if(changed()||ticket!==s.revision||!canOpen()){board(t.group);return}
        run();
      };
    }
    if(ok){
      hint='完成于 '+date(progress.done);
      action('taskMedal','查看勋章',()=>showMedal(id,()=>detail(id)));
    }else if(!chosen){
      if(s.active)hint='接取后暂停「'+active().title+'」，已完成的步骤会保留。';
      if(t.id==='ferry'&&cam.aboard)hint='请在岸上接信，下次开航时带上它。';
      else action('taskAccept',s.active?'切换并接取':'接取巡护',()=>{
        if(write({type:'select',id},ticket))detail(id);
      });
    }else{
      preferred=true;decorate();
      if(p&&!p.station){
        if(!cam.ride&&!cam.aboard)action('taskTravel','前往'+habitats[p.site][0],()=>navigate(t,p));
        hint=cam.ride||cam.aboard?'先下车或上岸，再换地图。':'将从目的地入口出发，原来的任务进度会保留。';
      }else if(p&&cam.aboard){
        hint=trip?'到对岸下船后，码头值班员会自动接收。':'下一趟过湖时记得带上信。';
      }else if(p&&!here(p)){
        if(cam.ride&&p.distance<=6)hint='已经到站，下车后再开始。';
        else{
          action('taskRoute','导航去'+p.station.name,()=>navigate(t,p));
          hint='距'+p.station.name+'约 '+Math.round(p.distance)+' 米 · 到站后下车。';
        }
      }else if(t.group===0){
        action('taskWork',({bank:'查看岸边',pane:'查看窗面',line:'收线',path:'查看岔路'})[id],()=>work(t));
        hint='已到'+p.station.name+' · '+person.name+'在这里等你。';
      }else if(id==='ferry'){
        action('taskFerry','找周船长',()=>{dialog.close();Ferry.open()});
        hint='登船后请到对岸下船。';
      }else if(id==='slow'&&RoadPatrol.evil){
        action('taskRules','打开游戏设置',()=>{dialog.close();document.getElementById('settingsBtn').click()});
        hint='邪恶模式下不累计文明驾驶里程。关闭后即可继续。';
      }else if(id==='slow'&&!cam.ride&&!cam.aboard){
        const held=RoadPatrol.locked;
        action('taskCar',held?'查看车库':'选择赛车',()=>{dialog.close();FieldDrive.menu()});
        hint=held?'车辆暂扣中，可先接其他任务。归还后再继续。':'手动驾驶，沿道路轻踩油门。';
      }else{
        action('taskPlay',id==='quiet'?'开始静候':t.group===1?'继续拍摄':'返回巡护',()=>dialog.close());
        hint=id==='trio'&&progress.n?'调查地图 · '+habitats[progress.picks[0].place][0]:
          t.group===1?'仅计手动拍摄的野鸟，救护中的个体不计。':'进度会在巡护途中自动记录。';
      }
      action('taskPause','暂缓任务',()=>{write({type:'select',id:null});RescueJournal.open()},'secondary');
    }
    if(volatile)hint=storageLine();
    const html='<section class="taskTicket">'+
      '<div class="taskEmblem">'+art.pin(medal(id))+'<small>'+(ok?'已获得':'完成奖励')+'</small><b>'+t.medal+'</b></div>'+
      '<div class="storyContent"><div class="storyByline"><span class="storySpeaker">'+person.name+' · '+person.job+
      '</span><span class="storyStamp">'+book.groups[t.group]+'</span></div><h3>'+t.title+'</h3><p>'+(ok?t.reply:t.brief)+'</p>'+
      evidence(t)+'<div class="storyActions">'+actions.join('')+'</div><small id="storyHint">'+hint+'</small></div></section>';
    panel('巡护任务',t.where,html,'rescuePanel patrolPanel',()=>board(t.group));
    for(const [id,handler] of Object.entries(hooks))$(id).onclick=handler;
  }
  function gallery(back){
    if(!canOpen())return;
    changed();flush();notice=null;decorate();
    const won=score(),worn=pin();
    const rows=[3,0,1,2].map(g=>{
      const set=book.medals.filter(m=>m.group===g);
      const cells=set.map(m=>{
        const earned=won.has(m.id),current=worn===m;
        return '<button type="button" data-medal="'+m.id+'" class="'+(earned?'lit':'dim')+
          '" aria-pressed="'+current+'" aria-label="'+m.title+(current?'，已佩戴':earned?'，已获得':'，查看获取条件')+'">'+
          art.pin(m,earned)+'<span>'+m.title+'</span></button>';
      }).join('');
      return '<section class="pinTray"><h3>'+([...book.groups,'归野手记'][g])+'<small>'+
        set.filter(m=>won.has(m.id)).length+' / '+set.length+'</small></h3><div>'+cells+'</div></section>';
    }).join('');
    const head='<div class="patrolFoot"><small>'+(volatile?storageLine():worn?'正在佩戴 · '+worn.title:'点勋章查看获得方式，已获得的可以佩戴。')+
      '</small>'+btn('awardTasks','查看任务','storySub')+'</div>';
    panel('我的勋章',won.size+' / '+book.medals.length,head+rows,'rescuePanel patrolPanel',
      typeof back==='function'?back:RescueJournal.open);
    $('awardTasks').onclick=()=>board(active()?.group??0);
    for(const el of $('panel').querySelectorAll('[data-medal]'))el.onclick=()=>showMedal(el.dataset.medal,()=>gallery(back));
  }
  function showMedal(id,back=gallery){
    if(!canOpen())return;
    changed();notice=null;decorate();
    const m=medal(id),worn=pin()===m,won=score(),lit=won.has(id);
    const t=m.task,person=t&&book.people[t.by];
    const label=t?person.name+' · '+t.title:id==='warden'?'全部巡护':id==='letters'?'伙伴委托':'归野手记 · 第 '+(m.index+1)+' 章';
    const chapter=RescueBook.cases[m.index];
    const line=chapter?'完成「'+chapter.title+'」':id==='letters'?'完成四位伙伴的摄影委托':
      id==='warden'?'收齐其余 17 枚勋章':t.brief;
    const note=t?t.reply:chapter?chapter.release:id==='warden'?'山湖间的每一段路，都留下了你的守护。':'林溪、方遥、夏禾和周师傅都寄来了回信。';
    const finale=lit&&id!=='warden'&&won.size===book.medals.length&&won.get('warden')===won.get(id);
    const actions=(lit?btn('wearPin',worn?'摘下勋章':'佩戴勋章','primary'):'')+
      btn('seeTask',finale?'查看总勋章':lit?'继续巡护':t?'查看任务':id==='warden'?'查看全部':'回到主线',lit?'secondary':'primary');
    const info=volatile?storageLine():finale?'全部达成，已获得「山湖守护者」勋章。':worn?'已佩戴 · 主线入口和纪念卡会展示这枚勋章。':lit?'点佩戴后，勋章会出现在主线入口和巡护纪念卡上。':
      id==='warden'?won.size+' / 17 枚':id==='letters'?(story.stamps?.length||0)+' / 4 封':'暂未获得';
    panel('巡护勋章',lit?'获得于 '+date(won.get(id)):'获取方式',
      '<section class="taskTicket"><div class="taskEmblem">'+art.pin(m,lit)+'<small>'+(lit?'已获得':'待解锁')+'</small></div>'+
      '<div class="storyContent"><span class="storySpeaker">'+label+'</span><h3>'+m.title+'</h3><p>'+(lit?note:line)+'</p>'+
      '<div class="storyActions">'+actions+'</div><small id="storyHint" role="status">'+info+'</small></div></section>',
      'rescuePanel patrolPanel',back);
    if(lit)$('wearPin').onclick=()=>{
      if(write({type:'wear',id:worn?null:id})){audio.success();showMedal(id,back)}else gallery();
    };
    $('seeTask').onclick=()=>finale?showMedal('warden'):lit?board(t?.group??0):t?detail(id):id==='warden'?gallery():RescueJournal.open();
  }
  return {visit,leave,tick,motion,photo,macro,ferry,open,talk,storyFirst,footer,bind,flush,
    get tracking(){return !!notice||preferred&&!!s?.active},get title(){return pin()?.title}};
})();
