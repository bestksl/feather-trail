// Only an explicit Join opens a socket. The room never receives pictures, a save
// file, a device location, or records from previous outings.
window.LiveRoom=(()=>{
  const el=id=>document.getElementById(id),badge=el('liveBadge'),score=el('liveScore');
  const supported=!document.documentElement.hasAttribute('data-offline')&&/^https?:$/.test(location.protocol)&&typeof WebSocket!=='undefined';
  const colors=['蓝队','红队'],VALID=/^[A-Za-z0-9_\u4e00-\u9fff-]{1,10}$/;
  // A name belongs to the guest in this tab. An account always uses its profile.
  let guestName='';
  try{guestName=sessionStorage.getItem('xy:liveID')||''}catch{}
  let socket=null,self=null,players=[],leader=0,race=null,others=[],side=-1,duration=180;
  let cancelled=false,timeout,prevPose='',lastSent=0,lastAt=0,rosterKey='',lastScore='',waiting=false;
  let offset=NaN,departures={};
  function syncClock(ticks){
    if(!Number.isFinite(ticks))return;
    const sample=(ticks-performance.now())/1000;
    // Prefer low latency samples. Smooth changes between snapshots so a
    // delayed frame cannot rewind a bird in flight.
    if(!Number.isFinite(offset))offset=sample;
    else offset+=Math.max(-.001,Math.min(.012,(sample-offset)*.16));
  }
  const teamClass=n=>n?'raceR':'raceB';
  const fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  const range=p=>Math.hypot(cam.x-p.x,cam.z-p.z);
  const shown=()=>dialog.open&&el('liveRoster');
  const send=msg=>{
    if(socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<4096){socket.send(JSON.stringify(msg));return true}
    return false;
  };
  function init(){
    if(!supported)return;
    badge.onclick=show;
    score.onclick=board;
    dialog.addEventListener('close',()=>{if(!self&&socket&&!dialog.open)leave()});
    // On mobile the fullscreen root can cover the already-open dialog in
    // the browser's top layer. Re-promote the same form without replacing
    // its fields or starting a second join. A welcome may have closed it.
    function raiseJoin(){
      if(!dialog.open||!el('liveJoin')||!(document.fullscreenElement||document.webkitFullscreenElement))return;
      dialog.close();dialog.showModal();dialog.focus({preventScroll:true});
    }
    document.addEventListener('fullscreenchange',raiseJoin);
    document.addEventListener('webkitfullscreenchange',raiseJoin);
    window.addEventListener('pagehide',()=>{if(socket)leave()});
  }
  function info(message){
    const node=el('liveStatus');
    if(node&&dialog.open)node.textContent=message;
    else toast(message,3300);
  }
  function controls(){
    const on=!!self;badge.hidden=!on;
    el('camera').classList.toggle('onlineRoom',on);
    badge.querySelector('span').textContent=on?colors[self.team]+' · '+Math.max(1,players.length)+'/6':'真人组队';
    badge.setAttribute('aria-label',on?'真人组队 · '+colors[self.team]+' · '+Math.max(1,players.length)+' / 6':'真人组队');
    badge.dataset.team=on?String(self.team):'';
    score.hidden=!on||!race;
    if(!score.hidden){
      const [a,b]=race.teams.map(t=>t.length);
      const text=race.phase==='running'?fmt(race.remaining):a===b?'平局':(a>b?'蓝':'红')+'队胜';
      const key=[a,b,text].join('/');
      if(key!==lastScore){
        score.innerHTML='<span class="raceB">蓝 '+a+'</span><span class="raceR">红 '+b+'</span><b>'+text+'</b>';
        lastScore=key;
      }
    }
  }
  function leave(message=''){
    clearTimeout(timeout);
    const old=socket,joined=!!self;
    cancelled=true;socket=null;self=null;players=[];leader=0;race=null;others=[];waiting=false;
    if(old){
      old.onmessage=old.onclose=old.onerror=old.onopen=null;
      old.close(1000);
    }
    departures={};offset=NaN;prevPose='';lastAt=lastSent=0;
    if(joined){
      Waypoint.clear();FieldDrive.reset();Scouting.state();PeerDemo.online(false);controls();FieldAccount.refresh();
      if(dialog.open&&(dialog.matches('.livePanel,.liveStandings,.portraitDialog,.skinDialog')))dialog.close();
      if(cam.place>=4&&ready)FieldMap.paint(cam,true);
    }
    if(el('liveJoin'))el('liveJoin').disabled=false;
    if(message)info(message);
  }
  function join(){
    if(socket||self||!el('liveName'))return;
    const name=el('liveName').value.trim();
    if(!VALID.test(name)){info('请用 1 至 10 个汉字、字母、数字、下划线或短横线。');return}
    el('liveName').blur();el('liveJoin').disabled=true;info('正在加入大蜀山…');
    // Request while the tap is still trusted, before the server reply.
    window.FieldScreen?.enter();
    cancelled=false;
    try{
      const ws=socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live');
      timeout=setTimeout(()=>leave('连接超时，请稍后重试。'),11000);
      ws.onopen=()=>send({type:'join',build:document.documentElement.dataset.build,uid:FieldAccount.user?.id||0,name,team:side,skin:PeerDemo.skin,...PeerDemo.equipment()});
      ws.onerror=()=>leave('连接失败，请检查网络后重试。');
      ws.onclose=()=>leave(self?'联机已断开，已退出真人房。':'连接已关闭，可以重新加入。');
      ws.onmessage=e=>{
        if(cancelled||socket!==ws)return;
        let msg;
        try{msg=JSON.parse(e.data)}catch{return leave('连接异常，请重新加入。')}
        if(msg.code==='update')window.dispatchEvent(new Event('game-update'));
        if(msg.type==='error'){leave(msg.message);return}
        if(msg.type==='notice'){info(msg.message);return}
        if(msg.type==='welcome'&&!self){
          if(!dialog.open||!el('liveJoin'))return leave();
          clearTimeout(timeout);
          syncClock(msg.roomTicks);
          self={id:msg.id,join:msg.join,team:msg.team,name:msg.name||name,x:msg.x,z:msg.z,yaw:msg.yaw,pitch:msg.pitch};waiting=true;
          if(!FieldAccount.user){
            guestName=name;
            try{sessionStorage.setItem('xy:liveID',name)}catch{}
          }
          dialog.close();
          PeerDemo.online(true);controls();
          if(!el('atlas').hidden){queuedGoal=undefined;Atlas.joinField()}
          else if(cam.place!==4||cam.season!==1){Atlas.summer();locationChange(4)}
          else{arrive();World.project();FieldMap.paint(cam,true)}
          return;
        }
        if(msg.type==='state'&&self)state(msg);
      };
    }catch{leave('浏览器未能连接，请稍后重试。')}
  }
  function arrive(){
    if(!self||!waiting)return;
    waiting=false;Waypoint.clear();
    let {x,z}=self;
    if(!World.clear(x,z)){
      outer:for(const d of [.6,1.2,1.8,2.4,3])for(let a=0;a<6.28;a+=.6){
        const u=x+Math.sin(a)*d,v=z+Math.cos(a)*d;
        if(World.clear(u,v)){x=u;z=v;break outer}
      }
    }
    Object.assign(cam,{x,z,y:Shushan.floor(x,z)+1.62,yaw:self.yaw||0,crouched:false,stance:0,pitch:self.pitch??-.012,bob:0,sway:0});
    World.project();prevPose='';lastSent=0;
    toast('已加入'+colors[self.team]+' · 点左上角队名查看全房位置',2600);
  }
  // The server batches poses at 10 Hz. Play back by server time, leaving a
  // tick plus some jitter tolerance. Keep this history out of photos/rosters.
  const tracks=new WeakMap(),playbackDelay=145;
  function snap(p,q,t){
    tracks.set(p,[{t,q}]);
    Object.assign(p,q,{stance:q.crouched?1:0,step:0,gait:0,forward:1,strafe:0});
  }
  function queuePose(p,q,t){
    const frames=tracks.get(p),last=frames?.[frames.length-1],prev=last?.q;
    if(!prev||dialog.open||t<=last.t||prev.driver!==q.driver||prev.kind!==q.kind||prev.seat!==q.seat||
       Math.hypot(prev.x-q.x,prev.z-q.z)>3.5)return snap(p,q,t);
    // A broadcast caused by somebody else is not a new walking sample.
    if(q.x===prev.x&&q.z===prev.z&&q.yaw===prev.yaw&&q.pitch===prev.pitch&&q.lift===prev.lift&&
       q.crouched===prev.crouched){last.q=q;return}
    // Idle clients are silent. Do not stretch the first stride over idle time.
    if(t-last.t>250)last.t=t-100;
    frames.push({t,q});
    if(frames.length>6)frames.shift();
  }
  function movePeer(p,time,dt){
    const frames=tracks.get(p);
    if(dt>.4){
      const last=frames[frames.length-1];
      snap(p,last.q,last.t);
      return;
    }
    while(frames.length>1&&frames[1].t<=time)frames.shift();
    const a=frames[0],b=frames[1]||a,u=b===a?0:Math.max(0,(time-a.t)/(b.t-a.t));
    const from=a.q,to=b.q;
    // A short final damper covers missing frames without predicting past a
    // stop. Walk phase is measured on screen, never from packet arrival rate.
    const k=-Math.expm1(-dt*26);
    let dx=(from.x+(to.x-from.x)*u-p.x)*k,dz=(from.z+(to.z-from.z)*u-p.z)*k;
    // Bound catch-up after a burst of lost ticks. Vehicles have their own speeds.
    let travel=p.kind?0:Math.hypot(dx,dz);
    if(travel>5*dt){dx*=5*dt/travel;dz*=5*dt/travel;travel=5*dt}
    p.x+=dx;p.z+=dz;
    p.yaw=World.angle(p.yaw+World.angle(from.yaw+World.angle(to.yaw-from.yaw)*u-p.yaw)*k);
    p.pitch+=(from.pitch+(to.pitch-from.pitch)*u-p.pitch)*k;
    p.lift+=(from.lift+(to.lift-from.lift)*u-p.lift)*k;
    const crouch=from.crouched?1:0;
    p.stance+=(crouch+((to.crouched?1:0)-crouch)*u-p.stance)*k;
    const speed=travel/dt;
    if(speed>.035){
      const dir=Math.atan2(dx,-dz)-p.yaw,old=Math.atan2(p.strafe,p.forward);
      const heading=p.gait<.025?dir:old+World.angle(dir-old)*(-Math.expm1(-dt*16));
      p.forward=Math.cos(heading);p.strafe=Math.sin(heading);
    }
    p.step+=travel*4.6;
    p.gait+=(Math.min(1,speed)-p.gait)*(-Math.expm1(-dt*14));
    p.activity=p.lift>.7?'举镜':p.stance>.5?'蹲姿':p.gait>.2?'行走':'观察';
  }
  function state(m){
    syncClock(m.roomTicks);departures=m.departures||{};
    const prev=race;
    players=m.players;leader=m.leader;race=m.race||null;
    FieldDrive.receive(players,self);
    const next=[],ticks=m.roomTicks??performance.now();
    for(const q of players){
      if(q.id===self.id)continue;
      let p=others.find(p=>p.id===q.id&&p.name===q.name);
      if(!p)p={live:true,pose:q.id-1,lod:0};
      queuePose(p,q,ticks);
      p.kind=q.kind;p.driver=q.driver;p.seat=q.seat;
      p.white=q.white;p.long=q.long;p.rig=q.rig;p.skin=q.skin;p.team=q.team;
      next.push(p);
    }
    others=next;PeerDemo.realtime(others);
    Scouting.state(m.intel);
    controls();
    if(race?.phase==='running'&&prev?.phase!=='running'){
      if(shown()&&leader===self.id)dialog.close();
      if(!dialog.open)toast('联机体验赛开始 · '+race.seconds/60+' 分钟',2000);
    }else if(prev?.phase==='running'&&race?.phase==='finished')toast('比赛结束 · '+score.innerText.replace(/\s+/g,' '),3700);
    if(shown())roster();
    if(dialog.open&&el('liveResult'))drawBoard();
    el('parkPlan')?.dispatchEvent(new Event('presence'));
  }
  // The connection sees at most 10 small poses/s. Idle observers are silent.
  function transport(type,data={}){
    if(!self||!ready||waiting)return false;
    step(true);
    return send({type,...data});
  }
  function step(force=false){
    if(!self||!ready||waiting)return;
    Scouting.step();
    const now=performance.now();
    if(force||now-lastSent>=99){
      lastSent=now;
      const r=v=>Math.round(v*1000)/1000;
      const payload={type:'pose',crouched:!!cam.crouched,x:r(cam.x),z:r(cam.z),yaw:Math.max(-3.141,Math.min(3.141,r(World.angle(cam.yaw)))),pitch:r(cam.pitch),lift:r(raised),skin:PeerDemo.skin,...PeerDemo.equipment()};
      const json=JSON.stringify(payload);
      if((force||prevPose!==json)&&socket.readyState===1&&socket.bufferedAmount<4096){socket.send(json);prevPose=json}
    }
    if(force||now<=lastAt)return;
    const dt=(now-lastAt)/1000,time=now+(offset||0)*1000-playbackDelay;
    lastAt=now;
    for(const p of others)movePeer(p,time,dt);
  }
  function show(){
    if(self){room();return}
    if(cam.ride){toast('请先下车再加入真人房');return}
    if(BirdRace.running){toast('请先结束本局 AI 鸟赛再加入真人房。');return}
    if(!supported||socket||dialog.open)return;
    panel('真人组队','大蜀山 · 盛夏日间',
      '<form class="liveJoinForm" autocomplete="off"><div class="liveLine"><strong>全服同一间房</strong><b id="liveCount">最多 6 人</b></div>'+
      '<label for="liveName">房间公开昵称</label><input id="liveName" maxlength="10" placeholder="取一个名字，最多 10 个字" spellcheck="false" enterkeyhint="go">'+
      '<div class="liveSides" role="group" aria-label="选择队伍">'+[-1,0,1].map(i=>'<button type="button" data-side="'+i+'">'+(i<0?'自动分队':colors[i])+'</button>').join('')+'</div>'+
      '<p>联机体验赛，蓝红各 3 席。进房后，其他玩家能看到你的昵称、游戏内位置和举镜动作。退出即停止共享。</p>'+
      '<small id="liveStatus" role="status"></small><button id="liveJoin" class="primary" type="submit">加入真人房</button></form>','livePanel');
    el('liveName').value=FieldAccount.user?.name||guestName;
    el('liveName').readOnly=!!FieldAccount.user;
    if(FieldAccount.user)el('liveStatus').textContent='使用个人昵称，可在首页个人资料里修改。';
    const options=[...dialog.querySelectorAll('[data-side]')];
    function choose(i){side=i;options.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.side===side)))}
    choose(-1);
    options.forEach(b=>b.onclick=()=>choose(+b.dataset.side));
    el('liveJoin').form.onsubmit=e=>{e.preventDefault();join()};
    const count=el('liveCount');
    fetch('/live/status',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(s=>{
      if(s?.capacity===6)count.textContent=s.count===6?'6 / 6 · 房间已满':s.count+' / 6 人在线';
    }).catch(()=>{});
  }
  function room(){
    if(!self)return;
    rosterKey='';
    panel('真人组队','大蜀山 · 盛夏日间',
      '<div class="liveRoom"><div class="liveLine"><strong id="liveMe"></strong><b id="liveCount"></b></div>'+
      '<div id="liveRoster"></div><small id="liveStatus" role="status">点名字转向对方。小地图可查看全员位置。</small>'+
      '<div id="liveMatch"></div><div class="liveActions"><button id="liveSkin">我的皮肤</button><button id="livePhoto">拍人和合影</button><button id="liveLeave">退出房间</button></div></div>',
      'livePanel',null);
    el('liveLeave').onclick=()=>leave('已退出真人房');
    el('liveSkin').onclick=()=>PeerDemo.wardrobe();
    el('livePhoto').onclick=()=>PeerDemo.portrait();
    roster();
  }
  function roster(){
    const key=[leader,...players.map(p=>[p.id,p.name,p.team].join('/')),race?.phase].join(';');
    if(key!==rosterKey){
      rosterKey=key;
      el('liveMe').textContent=colors[self.team]+' · '+self.name+(self.id===leader?'　房主':'');
      el('liveCount').textContent=players.length+' / 6 人在线';
      el('liveRoster').innerHTML=colors.map((c,i)=>'<div class="liveTeam '+teamClass(i)+'"><b>'+c+'　'+players.filter(p=>p.team===i).length+' / 3</b><div></div></div>').join('');
      const lists=el('liveRoster').querySelectorAll('.liveTeam div');
      for(const p of players){
        const b=document.createElement('button'),title=document.createElement('span'),status=document.createElement('small');
        title.textContent=p.name;b.dataset.player=p.id;b.type='button';
        if(p.id===self.id)b.disabled=true;
        b.onclick=()=>{
          const other=players.find(x=>x.id===p.id);
          if(!other)return;
          cam.yaw=Math.atan2(other.x-cam.x,cam.z-other.z);cam.pitch=-.025;
          World.project();dialog.close();toast('面向 '+other.name+' · '+Math.round(range(other))+' 米');
        };
        b.append(title,status);lists[p.team].append(b);
      }
      const host=self.id===leader,running=race?.phase==='running';
      el('liveMatch').innerHTML=(race?'<button id="liveReview"></button>':'')+
        (running?'':host?
          '<div class="liveTimes">'+[60,180,600].map(t=>'<button data-live-time="'+t+'">'+t/60+' 分钟</button>').join('')+'<button id="liveStart" class="primary">'+(race?'再赛一局':'开始鸟赛')+'</button></div>':
          '<small>自由拍摄中，房主可发起限时鸟赛。</small>');
      const review=el('liveReview');
      if(review)review.onclick=board;
      if(el('liveStart')){
        const opts=dialog.querySelectorAll('[data-live-time]');
        const choose=t=>{duration=t;
          el("liveStatus").textContent=t===600?"10 分钟战术赛 · 负重影响体力，收镜静止恢复，备电 1 块":"双筒观察后报点，队友可在鸟讯簿接手。";opts.forEach(b=>b.setAttribute('aria-pressed',String(t===+b.dataset.liveTime)))};
        for(const b of opts)b.onclick=()=>choose(+b.dataset.liveTime);
        choose(duration);
        el('liveStart').onclick=()=>send({type:'start',seconds:duration});
      }
    }
    for(const p of players){
      const status=el('liveRoster').querySelector('[data-player="'+p.id+'"] small');
      const text=(p.id===leader?'房主 ':'')+(p.kind?(p.seat?'搭乘 ':'驾驶 '):'')+(p.id===self.id?'我':(p.lift>.75?'举镜 · ':'')+Math.round(range(p))+' m');
      if(status.textContent!==text)status.textContent=text;
    }
    if(race)el('liveReview').textContent=(race.phase==='running'?'比赛中　':'赛果　')+score.innerText.replace(/\s+/g,' ')+'　查看鸟种 ›';
  }
  function board(){
    if(!self||!race)return;
    panel('真人鸟种赛','大蜀山 · '+race.seconds/60+' 分钟',
      '<div id="liveResult"><div class="raceHeadline"><strong id="liveTime"></strong><span>盛夏名录内同种只计一次，比赛不会暂停</span></div><div class="raceTeams"></div><div id="livePersonal"></div><div id="liveAwards" hidden></div><button class="primary" id="liveContinue">回到林间</button></div>',
      'racePanel resultsPanel liveStandings',room);
    el('liveContinue').onclick=()=>dialog.close();drawBoard();
  }
  function drawBoard(){
    const [a,b]=race.teams.map(t=>t.length),root=el('liveResult');
    el('liveTime').textContent=race.phase==='running'?'剩余 '+fmt(race.remaining):a===b?'平局':(a>b?'蓝队':'红队')+'胜出';
    const standings=race.results||players;
    const key=[race.match,race.phase,a,b,...standings.map(p=>[p.name,p.kinds,p.first,p.assists,p.logs].join(':'))].join('/');
    if(root.dataset.key===key)return;
    root.dataset.key=key;
    const personal=el('livePersonal');
    personal.replaceChildren();
    for(const p of [...standings].sort((a,b)=>(b.kinds||0)-(a.kinds||0)||a.id-b.id)){
      const score=document.createElement('span');
      score.className=teamClass(p.team);
      score.textContent=p.name+((race.results?p.join===self.join:p.id===self.id)?'（我）':'')+' '+(p.kinds||0)+' 种 · 首拍 '+(p.first||0)+((p.assists||p.logs)?' · 协作 '+((p.assists||0)+(p.logs||0)):'');
      personal.append(score);
    }
    const awards=el('liveAwards');
    if(race.phase==='finished'){
      const titles=[];
      for(const [label,points] of [
        ['至尊鸟友',p=>2*(p.first||0)+(p.kinds||0)+(p.assists||0)+(p.logs||0)],
        ['鹰眼侦察',p=>p.assists||0],['金牌记录',p=>p.logs||0]
      ]){
        const best=Math.max(0,...standings.map(points));
        if(best)titles.push(label+'　'+standings.filter(p=>points(p)===best).map(p=>p.name).join('、'));
      }
      awards.textContent=titles.join('　·　');
      awards.hidden=!titles.length;
    }else awards.hidden=true;
    root.querySelector('.raceTeams').innerHTML=race.teams.map((list,i)=>
      '<div class="raceList team'+i+'"><div class="raceHead"><strong>'+colors[i]+'</strong><b>'+list.length+' <small>种</small></b></div><div class="raceEntries">'+
      (list.length?list.map(e=>'<div class="raceEntry"><img alt="" src="'+file(e.id)+'"><span>'+birds[e.id].name+'</span><small>'+(VALID.test(e.name)?e.name:'')+'</small></div>').join(''):'<p>还没拍到鸟</p>')+'</div></div>').join('');
  }
  function sendIntel(type,bird,position={}){
    return !!self&&race?.phase==='running'&&send({type,bird,match:race.match,...position});
  }
  function launch(id){
    return !!self&&Number.isFinite(offset)&&id<30&&send({type:'launch',bird:id});
  }
  function shot(bird){
    if(self&&race?.phase==='running')send({type:'shot',bird,match:race.match});
  }
  return {init,supported,show,room,leave,step,transport,arrive,shot,launch,sendIntel,get departures(){return departures},get clock(){return offset+performance.now()/1000},get self(){return self},get players(){return players},get leader(){return leader},get race(){return race},get waiting(){return waiting}};
})();
