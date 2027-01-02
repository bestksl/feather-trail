// One renderer for mutually exclusive AI and live groups. Solo never opens a socket.
window.PeerDemo=(()=>{
  const button=document.getElementById('peerBadge');
  const names=['松风','小满','青禾','晚霞','丹枫','云雀','赤羽'];
  const teams=[['蓝队','分头找鸟'],['红队','独立选鸟']];
  const presets=[
    ['solo','单人',0,0],['allies','带 2 名队友',2,0],
    ...[1,2,3].map(n=>[n+'v'+n,n+'v'+n,n-1,n])
  ];
  const modes=[['field','分级轮廓'],['lite','极简轮廓'],['off','隐藏人物']];
  const visible=[];
  let live=false,previousMode;
  let people=[],chosen,skin,quality='field',sceneRef,model,active=false;
  let lastStep=-Infinity,lastMap=-Infinity,lastRevision='',revision=0,geometry=0,draws=0,lastPose='';
  const find=document.getElementById('peerFind');
  let report=null,nextReport=0;
  const reported=new Set();
  function clearFind(){
    report=null;find.hidden=true;
  }
  function discoveries(flock,t){
    // No timers or offscreen targets. The arrow uses the same live bird
    // instance the teammate photographed, even in a flock of one species.
    if(!report&&!people.some(p=>p.discovery))return;
    const quiet=quality==='off'||hold||raised>.06||cam.ride||!ready||dialog.open||
      FieldInsects.searching||Macro.active||camera.classList.contains('readingMap');
    for(const p of people){
      const d=p.discovery;
      if(!d)continue;
      p.discovery=null;
      if(quiet||p.team||t<nextReport||t-d.t>.5||reported.has(d.id))continue;
      // A distant or vanished subject must not consume the team's cooldown.
      if(!CallTrail.local(CallTrail.find(flock,d)))continue;
      report={...d,from:p};
      p.signalAt=t;
      find.querySelector('strong').textContent=p.name+' · 我拍到了'+birds[d.id].name+'！';
      nextReport=t+45;reported.add(d.id);
    }
    if(!report)return;
    const b=CallTrail.find(flock,report);
    if(quiet||!CallTrail.local(b)||t<report.t||t-report.t>5||!people.includes(report.from)){clearFind();return}
    const {az,range}=World.bearing(b.x,b.y,b.z);
    const degree=Math.round(az*180/Math.PI);
    if(report.degree!==degree){
      find.querySelector('svg').style.transform='rotate('+degree+'deg)';
      report.degree=degree;
    }
    const dir=Math.abs(degree)<12?'正前方':Math.abs(degree)>168?'正后方':
      (degree>0?'右':'左')+(Math.abs(degree)<70?'前方':Math.abs(degree)>110?'后方':'侧');
    const label=dir+' · 约 '+Math.round(range)+' 米';
    if(report.label!==label){find.querySelector('span').textContent=label;report.label=label}
    if(find.hidden)find.hidden=false;
  }
  function hide(){
    clearFind();LiveTags.hide();model?.hide();visible.length=0;geometry=draws=0;lastPose='';
  }
  function mode(key){
    if(!modes.some(([id])=>id===key))return;
    quality=key;revision++;lastStep=-Infinity;hide();
    button.dataset.hidden=String(quality==='off');
  }
  function init(){
    Wardrobe.chooseWrap(store.get('lensWrap','0'));
    const savedSkin=store.get('playerSkin','');
    skin=Wardrobe.skins.find(s=>s.id===savedSkin)||Wardrobe.skins[0];
    const saved=store.get('aiSquad','0').split(',');
    const ids=names.map((_,id)=>id).filter(id=>saved.includes(String(id)));
    // Migrate crowded legacy groups to the two-person default, preserving solo.
    const blue=ids.filter(i=>i<3),red=ids.filter(i=>i>=3);
    lineup(blue.length>2||red.length>3?blue.slice(0,1).concat(red.slice(0,2)):ids);
    if(ids.length!==chosen.length)store.set('aiSquad',chosen.join(','));
  }
  const ground=(x,z)=>World.footing(x,z);
  function outfit(){
    // Sample once per new companion, without duplicating another coat.
    const used=new Set([skin?.id,...people.map(p=>p.skin)]);
    const options=Wardrobe.skins.filter(s=>!used.has(s.id));
    // Reserve insulated outfits for cold weather. Costume skins remain selectable.
    const winter=World.cam.season===3;
    const weight=s=>s.id==='plush'?0:s.signature?(winter?8:0):s.id==='ember'?(winter?6:1):4;
    let roll=Math.random()*options.reduce((n,s)=>n+weight(s),0);
    return options.find(s=>(roll-=weight(s))<0)?.id||Wardrobe.skins[0].id;
  }
  function lineup(ids){
    const own=ids.filter(i=>i<3).slice(0,2),rivals=ids.filter(i=>i>=3).slice(0,3);
    chosen=ids=own.concat(rivals);
    const label=rivals.length?'蓝 '+(own.length+1)+' · 红 '+rivals.length:'队伍 · '+(own.length+1)+' 人';
    button.querySelector('span').textContent=label;
    button.setAttribute('aria-label',label);
    if(!active)return;
    people=people.filter(p=>ids.includes(p.id));
    for(const id of ids){
      if(!people.some(p=>p.id===id)){
        const companion=AiFlock.spawn(id,Number(id>=3),names[id],World.cam,people,id<3?easyToSee:null);
        companion.skin=outfit();
        if(companion.long&&id%2===0)companion.wrap=World.cam.season===3?3:id%4?2:1;
        people.push(companion);
      }
    }
    people.sort((a,b)=>a.id-b.id);
    revision++;lastStep=-Infinity;hide();
  }
  function addOpponents(){
    if(chosen.some(i=>i>=3)||BirdRace.running)return;
    lineup([...chosen,...Array.from({length:chosen.length+1},(_,i)=>3+i)]);
    store.set('aiSquad',chosen.join(','));
  }
  function online(on){
    live=on;
    people=[];lastStep=-Infinity;revision++;hide();
    if(on){previousMode=quality;mode('field')}
    else{mode(previousMode||'field');lineup(chosen)}
  }
  function realtime(next){
    if(!live)return;
    if(people.length!==next.length){
      revision++;lastStep=-Infinity;
      if(!next.length)hide();
    }
    people=next;
  }
  function attach(scene){
    nextReport=0;reported.clear();
    sceneRef=scene;model=null;if(!live)people=[];hide();revision++;
    active=true;
    button.hidden=false;
    if(!live)lineup(chosen);
  }
  function inFrame(p,centered=false){
    const f=World.scale(),c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
    const dx=p.x-cam.x,dz=p.z-cam.z,dy=ground(p.x,p.z)+.88-cam.y;
    const forward=dx*s-dz*c,depth=forward*cp+dy*sp;
    if(centered&&(Math.abs(dx*c+dz*s)>depth*cam.w*.44/f||Math.abs(dy*cp-forward*sp)>depth*cam.h*.42/f))return 0;
    if(depth<.67||Math.abs(dx*c+dz*s)>depth*cam.w/(2*f)+.68||Math.abs(dy*cp-forward*sp)>depth*cam.h/(2*f)+1.06)return 0;
    return 1.75*f/depth;
  }
  // Only test occlusion on explicit formation changes, not on every frame.
  function easyToSee(p){
    return inFrame(p,true)>0&&World.peerSight(cam,{x:p.x,z:p.z,y:ground(p.x,p.z)+1.35});
  }
  function gather(){
    if(!active||quality==='off'||BirdRace.running||!people.some(p=>!p.team))return;
    // Keep the player's heading. Level a steep view only when the group
    // would otherwise be entirely above or below the frame.
    if(Math.abs(cam.pitch)>.32&&!people.some(p=>!p.team&&inFrame(p,true))){
      cam.pitch=-.08;World.project();
    }
    const missing=people.filter(p=>!p.team&&!easyToSee(p));
    if(!missing.length)return;
    people=people.filter(p=>!missing.includes(p));
    lineup(chosen);
  }
  function update(scene,cam,t,flock){
    if(scene!==sceneRef)attach(scene);
    if(!active)return;
    if(cam.aboard||cam.bio){hide();lastStep=t;return}
    // The finder and full-resolution exposure reuse the same pose at a given time.
    const lane=!live&&!cam.ride&&typeof RescueScene!=='undefined'&&RescueScene.active?
      AiFlock.watchLane(cam,RescueScene.bird):null;
    const dt=t-lastStep;
    if(dt!==0){
      lastStep=t;
      if(live)LiveRoom.step();
      else if(people.length)AiFlock.step(cam.ride?people.filter(p=>!p.kind):people,cam,flock,target,t,Number.isFinite(dt)&&dt>0?dt:0,lane);
    }
    if(cam.place===4||cam.place===5||cam.ride||FieldDrive.parked||FieldDrive.fleet?.visible||people.some(p=>p.kind))FieldDrive.update(scene,t,people,live,quality);
    if(!people.length)return;
    // Convert the same distance clock for live and local photographers.
    // Integrate the change in stride, so speeding up cannot reset the feet.
    if(dt>0)for(const p of people){
      const angle=p.step||0,delta=angle-(p.lastStride??angle);
      p.lastStride=angle;
      // Stable per-person lead keeps a group from marching in lockstep.
      p.footLead=(p.id&7)*2.4;
      if(p.kind||dt>.4||delta<0){
        p.sprint=p.strideOffset=p.signal=0;
        p.signalAt=undefined;
        continue;
      }
      const speed=delta/(4.6*dt);
      const previous=angle-delta-(p.strideOffset||0)+p.footLead;
      const target=Math.min(1,Math.max(0,(speed-2.32)/1.2))*Math.max(0,p.forward??1);
      const sprint=p.sprint||0;
      p.sprint=sprint+(target-sprint)*(-Math.expm1(-dt*10));
      p.strideOffset=(p.strideOffset||0)+delta*(2.05/4.6)*(p.sprint+sprint)*.5;
      const phase=angle-p.strideOffset+p.footLead;
      if(quality!=='off'&&speed>.5&&!(p.hop>.02)&&Math.floor(phase/Math.PI+.5)!==Math.floor(previous/Math.PI+.5))
        World.stir?.(p.x,undefined,p.z,t);
      const cue=t-p.signalAt;
      p.signal=!live&&cue>0&&cue<1.28?Math.sin(Math.PI*cue/1.28)**2:0;
    }
    // The map and AI race checks need fewer samples than a walking body.
    if(!Number.isFinite(dt)||dt<0||t-lastMap>=.05-.001){
      lastMap=t;
      if(!live&&BirdRace.running)BirdRace.observe(people.filter(p=>!p.kind),flock,t);
      if(!live)discoveries(flock,t);
      const key=people.map(p=>[p.id,Math.round(p.x*4),Math.round(p.z*4),Math.round(p.yaw*10),p.lift>.8,p.stance>.5].join('/')).join(';');
      if(key!==lastRevision){revision++;lastRevision=key}
    }
    if(quality==='off'){hide();return}
    visible.length=0;
    // A near lens can cross the finder before a companion finishes moving
    // aside. Limit the near clip to this one aim in a solo outing.
    const observing=lane&&cam.mm>World.wide+2&&
      lane.dx*Math.sin(cam.yaw)-lane.dz*Math.cos(cam.yaw)>.88;
    for(const p of people){
      if(p.kind||observing&&Math.abs(lane.side(p.x,p.z))<1.1)continue;
      const height=inFrame(p);
      if(height<10)continue;
      p.lod=quality==='lite'?0:height>(p.lod===2?164:188)?2:height>(p.lod>=1?47:54)?1:0;
      visible.push(p);
    }
    if(live){
      if(cam.ride||hold||raised>.06)LiveTags.hide();
      else LiveTags.frame(visible.concat(people.filter(p=>p.kind&&!p.seat)),cam,t);
    }
    // Sub-millimetre residuals in a stopped pose do not need another
    // geometry upload. Re-evaluate visibility and name tags on every frame.
    const q=v=>Math.round((v||0)*1000);
    const pose=visible.map(p=>[p.id,p.team,p.lod,p.skin,p.rig,p.wrap,p.long,p.white,q(p.x),q(p.z),q(p.yaw),
      q(p.pitch),q(p.look),q(p.review),q(p.hop),q(p.stance),q(p.lift),q(p.gait),q(p.step),q(p.strideOffset),q(p.sprint),q(p.signal),q(p.forward),q(p.strafe)].join('/')).join(';');
    if(pose===lastPose)return;
    lastPose=pose;
    if(!model&&visible.length)model=PeerBody.create(scene);
    geometry=model?model.update(visible,ground):0;
    draws=geometry?2:0;
  }
  function map(g,px,pz,big){
    if(!active||quality==='off')return;
    for(const p of people){
      if(p.seat)continue;
      const x=px(p.x)-360,z=pz(p.z)-360,d=Math.hypot(x,z);
      const edge=!big&&d>307,k=edge?307/d:1,r=big?10:edge?23:30;
      g.save();g.translate(360+x*k,360+z*k);
      if(p.kind){g.fillStyle=p.team?'#ff8060':'#70d6ff';g.strokeStyle='#102319';g.lineWidth=5;g.beginPath();g.arc(0,0,r*1.6,0,Math.PI*2);g.stroke()}
      g.rotate(edge?Math.atan2(x,-z):p.yaw);
      g.fillStyle=p.team?'#ff8060':'#70d6ff';g.strokeStyle='#101e19';g.lineWidth=big?4:9;g.lineJoin='round';
      if(!edge&&p.lift>.8){
        g.globalAlpha=.34;g.beginPath();g.moveTo(0,0);g.arc(0,0,r*3.6,-1.92,-1.22);g.fill();g.globalAlpha=1;
      }
      g.beginPath();g.moveTo(0,-1.65*r);g.lineTo(r,.9*r);g.lineTo(0,.53*r);g.lineTo(-r,.9*r);g.closePath();
      g.stroke();g.fill();g.restore();
    }
    if(live&&big)LiveTags.map(g,people,px,pz);
  }
  function equipment({body,optic}=CameraKit.body&&CameraKit.optic?CameraKit:Shelf.saved()){
    // The lobby can be the very first action, before CameraKit.init().
    // Matches the showroom finishes. Fixed-lens compacts have black barrels.
    const white=!body.fixed&&(
      (body.family==='canon'&&/RF(70-200|100-500|200-800)| L\b/.test(optic.name))||
      (body.family==='sony'&&!optic.name.startsWith('FE 100-400mm F5.6-8')&&/^FE (70-200|100-400|200-600|400-800|300mm|400mm|600mm)/.test(optic.name))||
      (body.family==='om'&&/150-400/.test(optic.name)));
    const gear={long:optic.length>=265||optic.diameter>=125,white,rig:PeerBody.rig(body,optic)};
    if(Wardrobe.wrap&&Wardrobe.supportsWrap(body,optic))gear.wrap=Wardrobe.wrap;
    return gear;
  }
  function portrait(carShot=false){
    const who=LiveRoom.self;
    const local={team:who?.team??0,name:who?.name||'我',mine:true,skin:skin.id,...equipment()};
    const all=[{...local,pose:who?who.id-1:0},...people.map(p=>({...p,pose:live?p.id-1:p.id+1,inFrame:!p.kind&&inFrame(p)>0}))];
    for(const p of all){p.portrait=true;p.lod=2}
    PeerPhoto.open(all,all.filter(p=>p.inFrame).length,hide,()=>live?LiveRoom.room():open(true),carShot===true);
  }
  // Keep changes local to the dialog until the player actually leaves the map.
  function chooseGame(go,host=false){
    if(dialog.open||live)return;
    const following=window.XY_ENTERED&&window.PostOffice?.tracking();
    let versus=host,duration=180,allies=chosen.filter(id=>id<3).length,size=2;
    const single='<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M4 21c0-10 16-10 16 0"/></svg>';
    function draw(){
      panel(host?'举办鸟赛':'选择玩法',FieldAccount.user?$('destination').textContent:'游客可直接玩 · 清理浏览器数据会丢失本机存档',
        '<div class="playModes" role="group" aria-label="游戏模式">'+
        '<button data-play="solo">'+single+'<span>'+(following?'继续跟拍<small>换图后继续记录山湖来信</small>':'自由探索<small>可带 AI 队友，随时拍摄</small>')+'</span></button>'+
        '<button data-play="team">'+button.querySelector('svg').outerHTML+'<span>组队游戏<small>红蓝两队，限时鸟赛</small></span></button></div>'+
        '<div class="playChoices"><strong id="partyTitle"></strong><div id="partySizes" role="group" aria-labelledby="partyTitle"></div></div>'+
        '<div id="partyRule"><select id="partyTime" aria-label="鸟赛时长"><option value="60">1 分钟</option><option value="180">3 分钟</option><option value="600">10 分钟</option></select><p id="partyNote" aria-live="polite"></p></div>'+
        '<div class="playActions"><button id="skinPick"><i></i>我的皮肤</button>'+
        '<button id="setupLive">真人房</button>'+
        '<button id="startGame" class="primary"></button></div>','playPanel');
      Atlas.mountGates();
      const skinButton=$('skinPick');
      skinButton.firstElementChild.style.backgroundColor=skin.color;
      skinButton.title='当前皮肤 · '+skin.name;
      skinButton.onclick=()=>wardrobe(draw);
      $('setupLive').onclick=()=>{dialog.close();LiveRoom.show()};
      $('startGame').onclick=launch;
      $('partyTime').value=String(duration);
      $('partyTime').onchange=()=>{duration=Number($('partyTime').value);describe()};
      if(host)dialog.querySelector('.playModes').hidden=true;
      for(const b of dialog.querySelectorAll('[data-play]'))b.onclick=()=>{versus=b.dataset.play==='team';options()};
      options();
    }
    function options(){
      for(const b of dialog.querySelectorAll('[data-play]'))b.setAttribute('aria-pressed',String(versus===(b.dataset.play==='team')));
      $('partyTitle').textContent=versus?'每队人数':'AI 队友';
      $('partySizes').innerHTML=(versus?[[2,'2 对 2'],[3,'3 对 3']]:[[0,'不带'],[1,'带 1 名'],[2,'带 2 名']])
        .map(([n,label])=>'<button data-count="'+n+'">'+label+'</button>').join('');
      for(const b of $('partySizes').children)b.onclick=()=>{
        if(versus)size=+b.dataset.count;else allies=+b.dataset.count;
        describe();
      };
      describe();
    }
    function describe(){
      for(const b of $('partySizes').children)b.setAttribute('aria-pressed',String(+b.dataset.count===(versus?size:allies)));
      $('partyTime').hidden=!versus;
      $('partyNote').textContent=versus?'你和 '+(size-1)+' 名 AI 队友对阵 '+size+' 名 AI。拍到的鸟种多就赢，同队去重。'+(duration===600?'战术赛锁定器材，注意体力和电量。':''):
        allies?'你和 '+allies+' 名 AI 队友一起探索。举镜也能拍到队友。':'独自探索，没有队友和对手。随时可以在场内添加队友。';
      $('startGame').textContent=versus?'开始鸟赛':following?'继续跟拍':'开始探索';
      $('setupLive').hidden=!versus||!LiveRoom.supported||BirdRace.running;
    }
    function launch(){
      if(!BirdRace.running)return depart();
      panel('结束当前鸟赛？','当前比分和剩余时间将清空',
        '<p>可以返回当前比赛继续拍摄，也可以放弃本场成绩，重新出发。</p>'+
        '<div class="prefsActions"><button id="resumeRace">继续当前比赛</button>'+
        '<button id="replaceRace">'+(versus?'放弃并开始新比赛':'放弃并开始探索')+'</button></div>','fieldPrefs',draw);
      $('resumeRace').onclick=()=>{dialog.close();$('returnSite').click()};
      $('replaceRace').onclick=depart;
      $('resumeRace').focus();
    }
    function depart(){
      const own=versus?size-1:allies;
      const fill=(pool,n)=>pool.filter(i=>chosen.includes(i)).concat(pool.filter(i=>!chosen.includes(i))).slice(0,n);
      const roster=fill([0,1,2],own).concat(versus?fill([3,4,5,6],size):[]);
      if(!versus&&!window.XY_ENTERED)window.PostOffice?.freeStart();
      BirdRace.prepare(versus,duration);
      if(quality==='off'&&roster.length)mode('field');
      lineup(roster);store.set('aiSquad',chosen.join(','));
      dialog.close();
      go();
    }
    draw();
  }
  function wardrobe(back){
    const done=typeof back==='function'?back:()=>live?LiveRoom.room():open(true);
    panel('我的皮肤',(LiveRoom.self?.team?'红队':'蓝队')+' · 摄影师',
      '<div class="skinRoom"><div class="skinView">'+
      '<canvas id="skinCanvas" width="520" height="500" aria-label="我的皮肤预览"></canvas>'+
      '<span id="skinFallback" hidden>暂时无法预览，可在单人照中查看。</span></div>'+
      '<div class="skinMenu"><div id="skinInfo" aria-live="polite"><strong id="skinName"></strong>'+
      '<p id="skinDesc"></p></div><div class="skinList" role="group" aria-label="选择皮肤">'+
      Wardrobe.skins.map(s=>'<button data-skin="'+s.id+'"><i></i>'+s.name+'</button>').join('')+
      '</div><div class="wrapList" role="group" aria-label="镜头炮衣"><span>炮衣</span>'+
      Wardrobe.wraps.map((w,i)=>'<button data-wrap="'+i+'"><i></i>'+w.name+'</button>').join('')+
      '</div><button class="primary" id="skinDone">完成换装</button></div></div>','skinDialog',done);
    const options=$('panel').querySelectorAll('[data-skin]');
    const covers=$('panel').querySelectorAll('[data-wrap]');
    covers.forEach((button,i)=>{
      button.onclick=()=>{
        if(i===Wardrobe.wrap)return;
        Wardrobe.chooseWrap(i);store.set('lensWrap',String(i));
        Handheld.refreshWrap();
        show();
      };
    });
    function show(){
      for(const option of options){
        const active=skin.id===option.dataset.skin;
        option.setAttribute('aria-pressed',String(active));
        option.firstElementChild.innerHTML=active?icon('check'):'';
      }
      covers.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Wardrobe.wrap)));
      $('skinName').textContent=skin.name;
      $('skinDesc').textContent=Wardrobe.wrap?'已穿戴 · '+Wardrobe.wraps[Wardrobe.wrap].name+'炮衣':skin.description;
      $('skinCanvas').setAttribute('aria-label',skin.name+' · '+Wardrobe.wraps[Wardrobe.wrap].name+'炮衣预览');
      $('skinFallback').hidden=Wardrobe.preview($('skinCanvas'),skin.id,LiveRoom.self?.team??0);
    }
    options.forEach((option,i)=>{
      const item=Wardrobe.skins[i];
      option.firstElementChild.style.backgroundColor=item.color;
      option.onclick=()=>{skin=item;store.set('playerSkin',skin.id);FieldAccount.preferences({skin:skin.id});show()};
    });
    $('skinDone').onclick=done;
    show();
  }
  function teamRow(team){
    const [title,hint]=teams[team];
    const ids=team?[3,4,5,6]:[0,1,2];
    return '<div class="aiTeam" data-team="'+team+'" role="group" aria-label="'+title+'">'+
      '<div><strong>'+title+' <span id="side'+team+'"></span></strong><small>'+hint+'</small></div>'+
      (team?'':'<span class="aiSelf">'+icon('camera')+'我</span>')+
      ids.map(id=>'<button type="button" data-ai="'+id+'"><i></i>'+names[id]+'</button>').join('')+'</div>';
  }
  function open(back=false){
    if(live)return;
    const setup=!$('atlas').hidden;
    if((!setup&&(!active||!ready))||(dialog.open&&back!==true))return;
    panel('AI 组队','',
      '<div class="peerOptions"><div class="aiPresets" role="group" aria-label="快速组队">'+
      presets.map(([id,title])=>'<button data-squad="'+id+'">'+title+'</button>').join('')+'</div>'+
      '<div class="aiSides">'+teamRow(0)+teamRow(1)+'</div>'+
      '<p id="peerStatus" role="status"></p>'+
      '<div class="peerModes" role="group" aria-label="同伴显示">'+modes.map(([id,title])=>
      '<button data-peer="'+id+'">'+title+'</button>').join('')+'</div>'+
      '<div class="peerActions"><button id="skinPick" class="secondary"><i></i>我的皮肤</button>'+
      '<button id="peerPhoto" class="secondary">'+icon('camera')+'拍人和合影</button>'+
      '<button id="peerDone" class="primary">完成组队</button></div></div>','peerPanel');
    const panelRoot=$('panel');
    function refresh(){
      const blue=chosen.filter(id=>id<3).length,red=chosen.length-blue;
      $('panelMeta').textContent='每队最多 3 人';
      const regroup=!setup&&blue>0&&!BirdRace.running&&quality!=='off'&&people.some(p=>!p.team&&!easyToSee(p));
      $('peerDone').textContent=regroup?'集合队友':chosen.length?'完成组队':'单人拍摄';
      $('side0').textContent=blue+1+' 人';$('side1').textContent=red+' 人';
      for(const b of panelRoot.querySelectorAll('[data-ai]')){
        const id=Number(b.dataset.ai),added=chosen.includes(id),p=people.find(a=>a.id===id);
        b.disabled=BirdRace.running||(!added&&(id<3?blue>=2:red>=3));
        b.setAttribute('aria-pressed',String(added));
        b.setAttribute('aria-label',(added?'移除':'添加')+(id<3?'队友':'对手')+names[id]);
        b.firstElementChild.innerHTML=icon(added?'check':'plus');
        b.title=p?p.activity+(p.focus==null?'':' · '+birds[p.focus].name):b.getAttribute('aria-label');
      }
      for(const b of panelRoot.querySelectorAll('[data-squad]')){
        const [,,a,r]=presets.find(([key])=>key===b.dataset.squad);
        b.setAttribute('aria-pressed',String(a===blue&&r===red));
      }
      for(const b of panelRoot.querySelectorAll('[data-peer]'))b.setAttribute('aria-pressed',String(b.dataset.peer===quality));
      $('peerStatus').textContent=BirdRace.running?'本局阵容已锁定，比赛结束后可重新组队。':quality==='off'&&chosen.length?'已隐藏人物和队伍标记，选择轮廓即可恢复。':
        blue?blue+' 名蓝队队友 · '+red+' 名红队对手。'+(regroup?'点「集合队友」让队友回到前方。':'可以直接举镜拍下队友。'):
        red?'你独自对战 '+red+' 名红队对手。点蓝队名字可以添加队友。':
        '当前是单人拍摄。点蓝队名字添加队友。';
    }
    for(const b of panelRoot.querySelectorAll('[data-ai],[data-squad]'))b.disabled=BirdRace.running;
    function select(ids){
      if(BirdRace.running)return;
      if(quality==='off'&&ids.length)mode('field');
      lineup(ids);store.set('aiSquad',chosen.join(','));refresh();
    }
    for(const b of panelRoot.querySelectorAll('[data-ai]'))b.onclick=()=>{
      const id=Number(b.dataset.ai);
      select(chosen.includes(id)?chosen.filter(i=>i!==id):[...chosen,id].sort((a,b)=>a-b));
    };
    for(const b of panelRoot.querySelectorAll('[data-squad]'))b.onclick=()=>{
      const [,,blue,red]=presets.find(([key])=>key===b.dataset.squad);
      select(names.map((_,i)=>i).filter(i=>i<blue||(i>=3&&i<3+red)));
    };
    for(const b of panelRoot.querySelectorAll('[data-peer]'))b.onclick=()=>{mode(b.dataset.peer);refresh()};
    $('skinPick').firstElementChild.style.backgroundColor=skin.color;
    $('skinPick').title='当前皮肤 · '+skin.name;
    $('skinPick').onclick=wardrobe;
    $('peerPhoto').hidden=setup;
    $('peerPhoto').onclick=portrait;
    $('peerDone').onclick=()=>{
      if(!setup)gather();
      dialog.close();
    };
    refresh();
  }
  button.onclick=()=>open();
  return {blocks:ray=>!!model?.blocks(ray),init,chooseGame,mode,map,update,addOpponents,realtime,online,wardrobe,portrait,equipment,get skin(){return skin.id},get nearby(){return active&&quality!=='off'&&people.length>0},
    poses:()=>people.map(({id,name,x,z,yaw,pitch,lift,team,focus,activity,stance,hop,skin,white,long,rig,wrap})=>
      ({id,name,x,z,yaw,pitch,lift,team,focus,activity,stance,hop,skin,white,long,rig,wrap})),
    get moving(){return visible.some(p=>p.hop>0||p.gait>.025||p.lift>.01&&p.lift<.99||p.stance>.01&&p.stance<.99)},
    get revision(){return revision},stats:()=>({mode:quality,simulated:!live&&people.length>0,players:people.length,
      visible:visible.length,triangles:geometry,draws,lod:visible.map(p=>p.lod),room:live?1:null})};
})();
