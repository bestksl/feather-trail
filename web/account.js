// Opt-in account layer. Original photographs and backup files never leave the browser.
window.FieldAccount=(()=>{
  'use strict';
  const online=!document.documentElement.hasAttribute('data-offline')&&/^https?:$/.test(location.protocol);
  let user=null,enabled=false,cloud=[],tasks=Promise.resolve(),error='',busy=false;
  const pendingPrefs=new Map();
  const by=id=>document.getElementById(id);
  const prefix=()=>user?'xy:player:'+user.albumKey+':':'xy:';
  const key=k=>['volume','quality','finderSeen','gyroGain','gyroEnabled','mouseGain'].includes(k)?'xy:'+k:prefix()+k;
  async function api(path,body,initial=false){
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),path==='me'?3500:12000);
    try{
      const opts={signal:abort.signal,credentials:'same-origin',cache:'no-store',redirect:'error'};
      if(body)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const r=await fetch('/api/'+path,opts);
      if(initial&&r.status===404)return {enabled:false};
      if(!r.headers.get('content-type')?.includes('application/json'))throw Error('当前站点未开启账号服务');
      const data=await r.json();
      if(initial&&r.ok&&data.enabled===false)return data;
      if(!r.ok||!data.enabled)throw Error(data.error||'暂时无法连接账号服务');
      return data;
    }catch(e){
      if(e instanceof TypeError||e.name==='AbortError')throw Error('网络暂时不可用，请稍后重试。');
      throw e;
    }finally{clearTimeout(timer)}
  }
  function chooseLocal(){
    return new Promise(resolve=>{
      const prompt=document.createElement('dialog');
      prompt.className='playerPanel';
      prompt.id='accountUnavailable';
      prompt.innerHTML='<section class="profilePage"><h2>暂时无法确认登录状态</h2><p>重新连接以打开账号图鉴，或只使用本机游客档。游客记录单独保存，不会自动合并。</p><button class="primary" id="retryAccount">重新连接</button><button class="secondary" id="continueGuest">使用本机游客档</button></section>';
      document.body.append(prompt);
      prompt.oncancel=e=>e.preventDefault();
      by('retryAccount').onclick=()=>location.reload();
      by('continueGuest').onclick=()=>{prompt.close();prompt.remove();resolve()};
      prompt.showModal();
    });
  }
  const ready=online?api('me',null,true).then(data=>{
    let wasSigned=false;
    try{wasSigned=localStorage.getItem('xy:signed')==='yes'}catch{}
    if(!data.enabled)return wasSigned?chooseLocal():undefined;
    if(data.user&&!/^[0-9a-f]{32}$/.test(data.user.albumKey))return chooseLocal();
    try{localStorage.setItem('xy:signed',data.user?'yes':'no')}catch{}
    enabled=true;user=data.user;cloud=data.birds||[];
    if(!user)return;
    for(const part of ['skin','camera']){
      try{
        const changes=JSON.parse(localStorage.getItem(key('unsent-'+part)));
        if(changes)pendingPrefs.set(part,changes);
      }catch{}
    }
    cachePrefs(user.preferences);
  }).catch(chooseLocal):Promise.resolve();
  function cachePrefs(prefs){
    prefs=Object.assign({},prefs,...pendingPrefs.values());
    try{
      if(prefs.skin)localStorage.setItem(key('playerSkin'),prefs.skin);
      if(prefs.body){
        const {body,optic}=Shelf.choose(prefs.body,prefs.optic);
        if(body.id===prefs.body&&optic.id===prefs.optic){
          for(const k of ['body','optic','sight'])localStorage.setItem(key(k),prefs[k]);
        }
      }
    }catch{}
  }
  function absorb(data,reset=false){
    if(!data.user||data.user.id!==user.id||data.user.albumKey!==user.albumKey||(!reset&&data.user.generation!==user.generation))
      throw Error('登录账号或图鉴轮次已改变，请刷新。');
    user=data.user;cloud=data.birds||[];error='';
  }
  // Only overlay summaries for display. A summary cannot masquerade as a
  // downloadable JPEG or as a local shot in a backup.
  function overlay(){
    for(const {bird,score,site} of cloud){
      if(!birds[bird])continue;
      if(!journal[bird]||journal[bird].score<score)journal[bird]={bird,score,cloud:true};
      if(site&1)lakeRecords.add(bird);
      if(site&2)mountainRecords.add(bird);
      if(site&4)islandRecords.add(bird);
    }
  }
  function schedule(fn){
    const job=tasks.then(fn);
    tasks=job.catch(e=>{error=e.message});
    return job;
  }
  // Keep failed uploads per player and per preference group. Never replay
  // a different account's loadout, or post stale defaults on a fresh device.
  function remember(part,changes){
    const name=key('unsent-'+part);
    if(changes)pendingPrefs.set(part,changes);else pendingPrefs.delete(part);
    try{
      if(changes)localStorage.setItem(name,JSON.stringify(changes));
      else localStorage.removeItem(name);
    }catch{}
  }
  async function upload(part,changes){
    if(pendingPrefs.get(part)!==changes)return;
    absorb(await api('preferences',{...changes,uid:user.id}));
    if(pendingPrefs.get(part)===changes)remember(part,null);
    overlay();showProgress();
  }
  function preferences(changes){
    if(!user)return;
    const part=changes.skin?'skin':'camera';
    remember(part,changes);
    schedule(()=>upload(part,changes)).catch(()=>toast('搭配已存本机，联网后请点「同步存档」。',3300));
  }
  async function syncSave(){
    if(!user)throw Error('请先登录。');
    await tasks;
    await sync(true);
    await schedule(async()=>{
      for(const [part,changes] of pendingPrefs)await upload(part,changes);
      cachePrefs(user.preferences);
    });
    return '已同步 · 鸟类图鉴 '+cloud.length+' 种';
  }
  function sync(force=false){
    if(!user)return Promise.resolve();
    const uid=user.id,generation=user.generation;
    const list=Object.values(journal).map(({bird,score})=>({bird,score,site:
      (lakeRecords.has(bird)?1:0)|(mountainRecords.has(bird)?2:0)|(islandRecords.has(bird)?4:0)}));
    const known=new Map(cloud.map(b=>[b.bird,b]));
    const delta=list.filter(({bird,score,site})=>{
      const prior=known.get(bird);
      return !prior||prior.score<score||(site&~prior.site);
    });
    if(!force&&!delta.length)return Promise.resolve();
    return schedule(async()=>{
      if(user.generation!==generation)return;
      const data=delta.length?await api('journal',{uid,generation,birds:delta}):await api('me');
      absorb(data);overlay();showProgress();if(window.XY_ENTERED)updateGoal();
    });
  }
  function changed(){
    if(!user)return;
    overlay();sync().catch(()=>{});
  }
  async function reset(){
    if(!user)return;
    // Upload pending local records before the server snapshots this generation.
    await sync(true);
    return schedule(async()=>{
      const generation=user.generation;
      const data=await api('reset',{uid:user.id,generation});
      if(data.user?.generation!==generation+1||!data.user.canUndo)throw Error('重开结果未确认，请刷新后检查。');
      absorb(data,true);
    });
  }
  async function undo(){
    if(!user)return;
    return schedule(async()=>{
      const data=await api('undo',{uid:user.id,generation:user.generation});
      absorb(data);overlay();showProgress();
    });
  }
  function identify(){
    by('accountOpen').querySelector('span').textContent=user?.name||'登录';
    by('accountOpen').title=user?'个人资料 · '+user.name:'游客 · 登录或注册';
    by('accountOpen').classList.toggle('signed',!!user);
  }
  function init(){
    if(!enabled)return;
    changed();identify();
    by('accountOpen').hidden=by('rankOpen').hidden=false;
    by('accountOpen').onclick=open;
    by('rankOpen').onclick=()=>rank();
    if(user)by('forget').title='重开账号图鉴，保留原片与联机榜成绩';
    // Other tabs keep their own album handles. Never attach a new cookie to an old album.
    window.addEventListener('storage',e=>{if(e.key==='xy:account-change')location.reload()});
    window.addEventListener('online',()=>{if(user)sync(true).catch(()=>{})});
    try{
      const next=sessionStorage.getItem('xy:after-login');
      sessionStorage.removeItem('xy:after-login');
      if(user&&next&&!by('atlas').hidden)open();
    }catch{}
  }
  function fail(message){
    const el=by('accountError');
    if(el)el.textContent=message;
    else toast(message);
  }
  function ui(title,meta,html,back){
    panel(title,meta,'<section class="profilePage">'+html+'<div id="accountError" role="status"></div></section>','playerPanel',back);
  }
  // Return to the map between identities. No live session, pending photo or
  // in-memory journal survives this boundary.
  function changeIdentity(signed){
    try{localStorage.setItem('xy:signed',signed?'yes':'no')}catch{}
    try{localStorage.setItem('xy:account-change',String(Date.now()))}catch{}
    try{if(signed)sessionStorage.setItem('xy:after-login','1')}catch{}
    location.replace(location.pathname);
  }
  async function action(work){
    if(busy)return;
    busy=true;
    const cancel=e=>e.preventDefault();
    dialog.addEventListener('cancel',cancel);
    by('close').disabled=true;
    const section=dialog.querySelector('.profilePage');
    if(section){section.inert=true;section.setAttribute('aria-busy','true')}
    by('back').disabled=true;
    try{await work()}catch(e){fail(e.message)}
    finally{
      busy=false;
      if(section){section.inert=false;section.removeAttribute('aria-busy')}
      by('close').disabled=by('back').disabled=false;
      dialog.removeEventListener('cancel',cancel);
    }
  }
  function open(){
    if(LiveRoom.self||BirdRace.running){toast('先退出真人房或结束鸟赛，再切换账号。');return}
    if(shooting||memoryBackup){toast('请稍候，正在保存本次图鉴变更。');return}
    if(user)profile();else auth('login');
  }
  const input=(id,label,placeholder,auto,extra='')=>'<label>'+label+'<input id="'+id+'" name="'+id+'" required autocomplete="'+auto+'" placeholder="'+placeholder+'" '+extra+'></label>';
  function auth(mode){
    const join=mode==='register',recover=mode==='recover';
    const title=join?'注册账号':recover?'找回账号':'登录旷野之翼';
    ui(title,'游客也能直接拍摄',
      '<form id="authForm" class="playerForm">'+
      input('playerLogin','登录名','3–24 位字母、数字、_ 或 -','username','maxlength="24" autocapitalize="none" spellcheck="false"')+
      (join?input('playerName','公开昵称','房间里显示的名字，最多 10 个字','nickname','maxlength="10"'):'')+
      (recover?input('playerCode','恢复码','注册时保存的一次性恢复码','off','spellcheck="false"'):'')+
      input('playerPassword',recover?'新密码':'密码','至少 8 个字符',join||recover?'new-password':'current-password','minlength="8" maxlength="128" type="password"')+
      '<p>游客可直接玩，清除网站数据会丢失游客档。登录可同步鸟类图鉴、器材和皮肤，游客档需手动合并。</p>'+
      '<button class="primary" type="submit" id="authSubmit">'+(recover?'重置密码并登录':title)+'</button></form>'+
      (!join&&!recover?'<div class="playerLinks"><button id="newPlayer">注册账号</button><button id="forgotPassword">忘记密码</button><button id="seeRanks">鸟种榜</button></div>':''),
      join||recover?()=>auth('login'):null);
    if(!join&&!recover){
      by('newPlayer').onclick=()=>auth('register');
      by('forgotPassword').onclick=()=>auth('recover');
      by('seeRanks').onclick=()=>rank(open);
    }
    by('authForm').onsubmit=e=>{
      e.preventDefault();
      const body={login:by('playerLogin').value.trim(),password:by('playerPassword').value};
      if(join)body.name=by('playerName').value.trim();
      if(recover)body.code=by('playerCode').value.trim();
      action(async()=>{
        const data=await api(mode,body);
        if(!data.code)return changeIdentity(true);
        ui('保存恢复码','仅显示这一次',
          '<p>忘记密码时，用登录名和这串恢复码重设密码。请保存到安全位置，勿发给他人。</p>'+
          '<code id="recoveryText"></code><button class="primary" id="recoveryDone">已保存，进入个人资料</button>');
        by('recoveryText').textContent=data.code;
        by('recoveryDone').onclick=()=>dialog.close();
        dialog.addEventListener('close',()=>changeIdentity(true),{once:true});
      });
    };
  }
  function profile(message=''){
    identify();
    ui('个人资料','玩家编号 '+user.id,
      '<div class="playerFigures"><div><small>我的图鉴</small><b>'+anyCount()+' 种</b></div><div><small>本机原片</small><b>'+photos.length+' 张</b></div>'+
      '<button id="seeRanks"><small>联机鸟种榜 ›</small><b>'+user.count+' 种</b></button></div>'+
      '<form id="nameForm" class="playerForm">'+input('playerName','显示昵称','最多 10 个字','nickname','maxlength="10"')+
      '<label class="playerShare"><input type="checkbox" id="publicRank">在鸟种榜公开昵称和联机种数</label>'+
      '<button id="saveProfile" class="primary" type="submit">保存资料</button></form>'+
      '<div class="playerLinks"><button id="mergeGuest">合并游客档</button><button id="syncNow">同步存档</button><button id="signOut">退出登录</button></div>'+
      (user.canUndo?'<button class="secondary" id="undoCloud">合并上一次失忆前的图鉴</button>':'')+
      '<button class="secondary" id="recentRaces">我的真人鸟赛　›</button><p>合并两端鸟类图鉴，保留最高分和拍摄地点。器材和皮肤下次进入生效。原片和昆虫记录留在本机。</p>');
    by('playerName').value=user.name;
    by('publicRank').checked=user.public;
    fail(message||error);
    by('seeRanks').onclick=()=>rank(()=>profile());
    by('recentRaces').onclick=recent;
    if(user.canUndo)by('undoCloud').onclick=()=>action(async()=>{
      await undo();await sync(true);profile('已恢复上一次图鉴，保留新拍的鸟种。');
    });
    by('nameForm').onsubmit=e=>{
      e.preventDefault();
      const name=by('playerName').value.trim(),show=by('publicRank').checked;
      action(async()=>{
        await schedule(async()=>absorb(await api('profile',{uid:user.id,name,public:show})));
        overlay();showProgress();identify();profile('资料已保存，下次入房使用新昵称。');
      });
    };
    by('mergeGuest').onclick=()=>action(guest);
    const syncButton=by('syncNow'),status=by('accountError');
    syncButton.parentElement.after(status);
    syncButton.onclick=()=>action(async()=>{
      syncButton.textContent='同步中…';
      try{
        const result=await syncSave();
        dialog.querySelector('.playerFigures b').textContent=anyCount()+' 种';
        fail(result);
      }catch(e){fail(e.message)}
      finally{
        syncButton.textContent='同步存档';
        status.scrollIntoView({block:'nearest'});
      }
    });
    by('signOut').onclick=()=>action(async()=>{
      await tasks;
      await api('logout',{uid:user.id});
      changeIdentity(false);
    });
  }
  async function guest(){
    const plan=await Backup.guestPlan();
    if(!plan)return fail('这台设备还没有游客记录。');
    ui('合并游客档','只合并到当前账号',
      '<p>游客档中有 '+plan.species+' 种鸟、'+plan.photos+' 张原片。合并到 <strong id="mergeName"></strong> 后，预计本机新增 '+plan.newSpecies+' 种、'+plan.newPhotos+' 张本机原片，更新 '+plan.improved+' 个本机最佳分。</p>'+
      '<p>保留原游客档，重复照片自动去重。图鉴摘要会同步，原图只留在本机，合并记录不计入联机榜。</p>'+
      '<button id="confirmGuest" class="primary">确认合并</button>',()=>profile());
    by('mergeName').textContent=user.name;
    by('confirmGuest').onclick=()=>action(async()=>{
      await Backup.restore(plan);showProgress();if(window.XY_ENTERED)updateGoal();
      await tasks;profile(error||'已合并到个人图鉴。');
    });
  }
  function recent(){
    ui('我的真人鸟赛','最近 10 场','<div id="matchHistory">正在读取赛果…</div>',()=>profile());
    const root=by('matchHistory');
    api('history').then(({uid,rows,total})=>{
      if(!root.isConnected||uid!==user.id)return;
      by('panelMeta').textContent='共 '+total+' 场 · 最近 10 场';
      root.textContent=rows.length?'':'还没有已结束的比赛。在真人房完成一局，这里会显示比分和自己拍到的鸟种。';
      for(const r of rows){
        const item=document.createElement('article'),date=document.createElement('time');
        const title=document.createElement('strong'),body=document.createElement('p');
        date.textContent=new Date(r.ended).toLocaleString('zh-CN')+'　·　'+r.seconds/60+' 分钟';
        title.textContent=(r.team?'红队':'蓝队')+' · '+({win:'获胜',loss:'落败',draw:'平局'})[r.result]+'　 蓝 '+r.blue+' ∶ '+r.red+' 红';
        body.textContent='我拍到 '+r.kinds+' 种　'+(r.birds||[]).map(id=>birds[id]?.name).join('、');
        item.append(date,title,body);root.append(item);
      }
    }).catch(e=>{if(root.isConnected)root.textContent=e.message});
  }
  function rank(back){
    ui('鸟种榜','大蜀山 · 盛夏日间',
      '<div class="rankNote"><b>真人鸟赛 · 累计体验榜</b><p>只统计登录后参加真人鸟赛拍到的不同鸟种，跨局去重。同种数并列。当前由客户端报告快门，未核验照片。</p></div>'+
      '<div id="playerRanks">正在读榜…</div><button id="rankAccount" class="primary">'+(user?'管理公开设置':'登录后记录成绩')+'</button>',back);
    const root=by('playerRanks');
    by('rankAccount').onclick=open;
    api('rank').then(({rows,mine})=>{
      if(!root.isConnected)return;
      root.textContent='';
      const row=(pos,name,n,me)=>{
        const line=document.createElement('div');
        line.className='playerRow'+(me?' mine':'');
        for(const [tag,value] of [['b',pos],['span',name],['strong',n+' 种']]){
          const el=document.createElement(tag);el.textContent=value;line.append(el);
        }
        root.append(line);
      };
      if(mine&&user){
        user.count=mine.count;
        if(!rows?.some(item=>item.me))row(mine.rank?'#'+mine.rank:'—',mine.name+' · 我'+(user.public?'':'（未公开）'),mine.count,true);
      }
      if(!rows?.length){
        const empty=document.createElement('p');
        empty.textContent='还没有公开的联机成绩。约上朋友，去大蜀山拍第一种鸟吧。';
        root.append(empty);
      }
      for(const player of rows||[])row('#'+player.rank,player.name+(player.me?' · 我':''),player.count,player.me);
    }).catch(e=>{if(root.isConnected)root.textContent=e.message});
  }
  return {ready,init,key,changed,reset,undo,preferences,syncSave,refresh(){if(user)sync(true).catch(()=>{})},get user(){return user},get enabled(){return enabled}};
})();
