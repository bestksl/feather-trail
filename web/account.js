// Opt-in account layer. Original photographs and backup files never leave the browser.
window.FieldAccount=(()=>{
  'use strict';
  const online=!document.documentElement.hasAttribute('data-offline')&&/^https?:$/.test(location.protocol);
  let user=null,enabled=false,cloud=[],cloudSave=false,tasks=Promise.resolve(),error='',busy=false;
  const pendingPrefs=new Map();
  let cameraRecord,cameraBase,writingCamera,cameraRetry;
  const cameraID=p=>[p?.body,p?.optic,p?.sight].join('/');
  const by=id=>document.getElementById(id);
  const prefix=()=>user?'xy:player:'+user.albumKey+':':'xy:';
  const key=k=>['volume','quality','finderSeen','gyroGain','gyroEnabled','mouseGain'].includes(k)?'xy:'+k:prefix()+k;
  async function api(path,body,initial=false,session){
    const signal=session?.controller.signal;
    const abort=signal?null:new AbortController();
    const timer=abort&&setTimeout(()=>abort.abort(),12000);
    try{
      const opts={signal:signal||abort.signal,credentials:'same-origin',cache:'no-store',redirect:'error'};
      if(path==='me'||path==='login')opts.priority='high';
      const build=document.documentElement.dataset.build;
      if(build&&(path==='rank'||path==='rank?board=journal'||path==='history'))opts.headers={'X-Game-Build':build};
      if(body)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(path==='preferences')opts.keepalive=true;
      const r=await (session?.response||fetch('/api/'+path,opts));
      if(initial&&r.status===404)return {enabled:false};
      if(signal&&!r.ok)
        throw Object.assign(Error('账号服务暂时不可用'),{status:r.status,transient:[408,500,502,503,504].includes(r.status)});
      if(!r.headers.get('content-type')?.includes('application/json'))throw Error('当前站点未开启账号服务');
      const data=await r.json();
      if(data?.code==='update')window.dispatchEvent(new Event('game-update'));
      if(signal&&typeof data?.enabled!=='boolean')throw Error('无法确认登录状态');
      if(initial&&r.ok&&data.enabled===false)return data;
      if(!r.ok||!data.enabled)throw Object.assign(Error(data.error||'暂时无法连接账号服务'),{code:data.code,status:r.status});
      return data;
    }catch(e){
      if(e instanceof TypeError||e.name==='AbortError')
        throw Object.assign(Error('网络暂时不可用，请稍后重试。'),{transient:true});
      throw e;
    }finally{clearTimeout(timer)}
  }
  // Race the whole response, including slow bodies and transports that ignore
  // abort. Only the initial read may be retried automatically, never a POST.
  async function checkSession(ms=12000,session={controller:new AbortController(),at:Date.now()}){
    const {controller,at}=session;
    const timeout=()=>Object.assign(Error('确认登录超时'),{transient:true,timeout:true});
    // A suspended tab can wake with a completed but stale response before
    // timers resume. Check at handoff and again after the body is decoded.
    function stale(){
      const now=Date.now();
      if(controller.signal.aborted||now<at||now-at>=12000)return true;
      try{return Number(localStorage.getItem('xy:account-change'))>at}catch{return false}
    }
    if(stale()){controller.abort();throw timeout()}
    let timer;
    const deadline=new Promise((_,reject)=>{
      controller.signal.addEventListener('abort',()=>reject(timeout()),{once:true});
      timer=setTimeout(()=>controller.abort(),Math.min(ms,12000-(Date.now()-at)));
    });
    try{
      const data=await Promise.race([api('me',null,true,session),deadline]);
      if(stale()){controller.abort();throw timeout()}
      if(data.enabled&&data.user!==null&&!validAccount(data.user))throw Error('无法确认登录状态');
      return data;
    }finally{clearTimeout(timer)}
  }
  // IndexedDB can store a CryptoKey without exporting private key bytes.
  // Authentication still requires a valid session row and a fresh server nonce.
  const supportsDevice=()=>!!(window.crypto?.subtle&&window.indexedDB);
  function deviceStore(value){
    return new Promise((resolve,reject)=>{
      const open=indexedDB.open('xy-device',1);
      let db,tx,done=false;
      function finish(err,result){
        if(done)return;
        done=true;clearTimeout(timer);db?.close();
        if(err)reject(err);else resolve(result);
      }
      const timer=setTimeout(()=>{try{tx?.abort()}catch{}finish(Error('设备存储暂不可用'))},1800);
      open.onupgradeneeded=()=>open.result.createObjectStore('keys');
      open.onerror=()=>finish(open.error);
      open.onsuccess=()=>{
        db=open.result;
        if(done){db.close();return}
        try{
          tx=db.transaction('keys',value===undefined?'readonly':'readwrite');
          const store=tx.objectStore('keys');
          const req=value===undefined?store.get('current'):value===null?store.delete('current'):store.put(value,'current');
          tx.oncomplete=()=>finish(null,req.result);
          tx.onabort=()=>finish(tx.error||Error('设备存储不可用'));
        }catch(e){finish(e)}
      };
    });
  }
  const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
  async function rememberDevice(data){
    if(!supportsDevice())return;
    const uid=data.user.id,old=await deviceStore();
    if(data.deviceKey&&old?.key===data.deviceKey&&old.uid===uid&&old.privateKey)return;
    const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
    const key=encode(await crypto.subtle.exportKey('spki',pair.publicKey));
    await api('device',{action:'bind',key,uid});
    if(user?.id===uid&&localStorage.getItem('xy:signed')==='yes')
      await deviceStore({uid,key,privateKey:pair.privateKey});
  }
  let restoring;
  async function restoreDevice(){
    if(!supportsDevice()||guestAfterFailure)return;
    if(restoring)return restoring;
    restoring=(async()=>{
      if(localStorage.getItem('xy:signed')!=='yes')return;
      const saved=await deviceStore();
      if(!saved?.privateKey||saved.privateKey.extractable||!saved.key)return;
      const {uid,key,privateKey}=saved;
      if((guideReturn&&uid!==guideReturn.id)||(user&&uid!==user.id))return;
      const {challenge}=await api('device',{action:'challenge',uid,key});
      const bytes=Uint8Array.from('xunyu-device-v1:'+atob(challenge),c=>c.charCodeAt(0));
      const signature=encode(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},privateKey,bytes));
      if(guestAfterFailure||localStorage.getItem('xy:signed')!=='yes')return;
      await api('device',{action:'resume',uid,key,signature});
      // Verify that this browser actually accepted the replacement cookie.
      return checkSession();
    })().catch(async e=>{
      if(e.status===409&&!guestAfterFailure)return checkSession();
      if(e.transient)throw e;
    }).finally(()=>{restoring=null});
    return restoring;
  }
  let phase='',previousStage;
  function accountStage(text){
    phase=text;
    if(!text&&previousStage===undefined)return;
    if(text&&by('loading').hidden)return;
    previousStage??=by('loadStage').textContent;
    by('loading').classList.toggle('entering',!!text);
    by('loadStage').textContent=text||previousStage;
  }
  const validAccount=u=>Number.isSafeInteger(u?.id)&&u.id>0&&/^[0-9a-f]{32}$/.test(u.albumKey);
  let guestAfterFailure=false,guideReturn=null;
  // Never reopen an album across an identity change until /me confirms
  // the account selected by the explicit login on the previous page.
  try{
    const raw=sessionStorage.getItem('xy:guide-login');
    sessionStorage.removeItem('xy:guide-login');
    if(raw)sessionStorage.removeItem('xy:after-login');
    const next=JSON.parse(raw),age=Date.now()-next?.at;
    if(Number.isSafeInteger(next?.id)&&next.id>0&&Number.isInteger(next.site)&&age>=0&&age<120000)guideReturn=next;
  }catch{}
  function clearReturn(){
    guideReturn=null;
    try{sessionStorage.removeItem('xy:guide-login')}catch{}
  }
  function sessionIssue(data){
    let wasSigned=false;
    try{wasSigned=localStorage.getItem('xy:signed')==='yes'}catch{}
    if(!data.enabled)return wasSigned||guideReturn?{status:404}:null;
    if(!data.user&&(wasSigned||guideReturn))return {status:401};
    if(guideReturn&&guideReturn.id!==data.user.id)return 'changed';
    return null;
  }
  async function initialSession(){
    accountStage('正在确认登录状态…');
    Atlas.first.then(()=>{if(phase)accountStage(phase)});
    try{
      const first=window.XY_SESSION;
      delete window.XY_SESSION;
      let data=await checkSession(3500,first);
      // The speculative read may predate cookie restoration or a sign-in
      // in another tab. Require a fresh server answer before opening a
      // previously signed-in browser as a guest. Never replay a POST.
      if(sessionIssue(data)?.status===401){
        accountStage('正在恢复登录…');
        data=await checkSession();
        if(sessionIssue(data)?.status===401)data=await restoreDevice()||data;
      }
      const issue=sessionIssue(data);
      if(issue)return chooseLocal(issue);
      return data.enabled?data:undefined;
    }catch(e){return chooseLocal(e)}
  }
  // Keep the album closed during recovery. Reconnecting here must not reload
  // the game and put the session request back behind all its assets.
  function chooseLocal(reason){
    return new Promise(resolve=>{
      const prompt=document.createElement('dialog');
      prompt.className='playerPanel';
      prompt.id='accountUnavailable';
      prompt.innerHTML='<section class="profilePage"><h2 id="sessionStatus" role="status" tabindex="-1" autofocus></h2>'+
        '<p id="guestSummary">可以先用本机游客档，稍后在首页登录。游客记录不会自动合并。</p>'+
        '<button class="primary" id="loginAccount">登录</button>'+
        '<form id="authForm" class="playerForm" hidden>'+identityFields(false,false)+
        '<div id="accountError" role="alert"></div><button class="primary" type="submit" id="authSubmit">登录并打开图鉴</button></form>'+
        '<div class="accountChoices"><button class="secondary" id="retryAccount">重新连接</button>'+
        '<button class="secondary" id="continueGuest">使用本机游客档</button></div></section>';
      document.body.append(prompt);
      async function previewGuest(){
        if(!prompt.isConnected||!window.BirdAlbum)return;
        try{
          const summary=await window.BirdAlbum.guestSummary();
          if(prompt.isConnected)by('guestSummary').textContent='本机游客档 · 鸟类 '+(summary?.species??0)+' 种 · 普通照片 '+(summary?.photos??0)+' 张。可先试玩，稍后登录，记录不会自动合并。';
        }catch{} // Unavailable storage must not block entry.
      }
      // The session prefetch can fail before the album script has loaded.
      if(window.BirdAlbum)previewGuest();
      else document.addEventListener?.('DOMContentLoaded',previewGuest,{once:true});
      prompt.oncancel=e=>e.preventDefault();
      const form=by('authForm');
      by('loginAccount').onclick=()=>{
        by('loginAccount').hidden=true;form.hidden=false;by('playerLogin').focus();
      };
      form.onsubmit=async e=>{
        e.preventDefault();
        if(prompt.inert)return;
        prompt.inert=true;
        by('accountError').textContent='正在登录…';
        try{
          const data=await api('login',credentials());
          finishLogin(data,{site:-1});
        }catch(err){
          prompt.inert=false;
          by('accountError').textContent=err.message;
          by('playerPassword').value='';
        }
      };
      const retry=by('retryAccount'),status=by('sessionStatus');
      let pending;
      function finish(data){
        pending?.abort();
        prompt.close();prompt.remove();resolve(data);
      }
      function failed(reason){
        pending=null;
        const expired=reason?.status===401;
        if(expired||reason==='changed')clearReturn();
        by('loginAccount').hidden=false;
        accountStage('请选择重新连接或使用本机游客档');
        status.textContent=expired?'未读到有效登录，请用原浏览器重连或登录':reason==='changed'?'登录账号已变化':
          reason?.timeout||reason?.status===408?'确认登录超时，请重试':
          reason?.status||!reason?'账号服务暂不可用':'暂时无法连接，请检查网络';
        retry.disabled=false;retry.textContent='重新连接';
      }
      async function reconnect(){
        if(prompt.inert||pending||guestAfterFailure)return;
        form.reset();form.hidden=true;
        by('loginAccount').hidden=true;
        by('accountError').textContent='';
        pending=new AbortController();
        accountStage('连接暂时中断，正在重试…');
        status.textContent='正在重新连接账号…';
        retry.disabled=true;retry.textContent='连接中…';
        try{
          let data=await checkSession(12000,{controller:pending,at:Date.now()});
          if(sessionIssue(data)?.status===401)data=await restoreDevice()||data;
          if(guestAfterFailure)return;
          const issue=sessionIssue(data);
          if(issue||!data.enabled)return failed(issue);
          pending=null;finish(data);
        }catch(e){if(!guestAfterFailure)failed(e)}
      }
      retry.onclick=reconnect;
      by('continueGuest').onclick=()=>{
        if(prompt.inert)return;
        guestAfterFailure=true;clearReturn();finish();
      };
      if(reason?.transient)reconnect();else failed(reason);
      prompt.showModal();
      // Resume after a network handoff without interrupting a login form.
      function online(){
        if(prompt.isConnected&&form.hidden&&!pending&&!guestAfterFailure)reconnect();
      }
      window.addEventListener?.('online',online);
      prompt.addEventListener?.('close',()=>window.removeEventListener('online',online),{once:true});
    });
  }
  const ready=online?initialSession().then(data=>{
    if(!data)return;
    try{localStorage.setItem('xy:signed',data.user?'yes':'no')}catch{}
    enabled=true;user=data.user;cloud=data.birds||[];if(typeof data.cloudSave==='boolean')cloudSave=data.cloudSave;
    if(!user)return;
    rememberDevice(data).catch(()=>{});
    try{
      const skin=JSON.parse(localStorage.getItem(key('unsent-skin')))?.skin;
      if(skin)pendingPrefs.set('skin',{skin});
    }catch{}
    try{
      cameraRecord=localStorage.getItem(key('unsent-camera'));
      const saved=JSON.parse(cameraRecord);
      if(saved?.body){
        const {body,optic}=Shelf.choose(saved.body,saved.optic);
        if(body.id===saved.body&&['dot','evf'].includes(saved.sight)){
          if(Array.isArray(saved.base))cameraBase=saved.base;
          pendingPrefs.set('camera',{body:body.id,optic:optic.id,sight:saved.sight});
          reconcileCamera();
        }
      }
    }catch{}
    cachePrefs();
  }).finally(()=>accountStage('')):Promise.resolve();
  function camera(){
    const prefs=pendingPrefs.get('camera')||user?.preferences;
    if(!prefs?.body)return;
    const rig=Shelf.choose(prefs.body,prefs.optic);
    // A retired lens should only change the lens, never the camera brand.
    if(rig.body.id===prefs.body)return {...rig,sight:prefs.sight==='dot'?'dot':'evf'};
  }
  function cachePrefs(){
    const skin=pendingPrefs.get('skin')?.skin||user.preferences?.skin;
    try{if(skin)localStorage.setItem(key('playerSkin'),skin)}catch{}
    const rig=camera();
    if(!rig)return;
    try{
      localStorage.setItem(key('body'),rig.body.id);
      localStorage.setItem(key('optic'),rig.optic.id);
      localStorage.setItem(key('sight'),rig.sight);
    }catch{}
  }
  function absorb(data,reset=false){
    if(!data.user||data.user.id!==user.id||data.user.albumKey!==user.albumKey||(!reset&&data.user.generation!==user.generation))
      throw Error('登录账号或图鉴轮次已改变，请刷新。');
    user=data.user;cloud=data.birds||[];if(typeof data.cloudSave==='boolean')cloudSave=data.cloudSave;error='';
  }
  // Only overlay summaries for display. A summary cannot masquerade as a
  // downloadable JPEG or as a local shot in a backup.
  function overlay(){
    for(const {bird,score,site} of user?[...cloud,...pendingBirds()]:cloud){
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
    if(part==='camera'){
      clearTimeout(cameraRetry);
      // A rapid second selection can precede the first server response.
      // Either state may be the last one acknowledged when this page closes.
      try{
        if(changes){
          cameraBase=[cameraID(user.preferences)];
          if(writingCamera)cameraBase.push(cameraID(writingCamera));
          const record=JSON.stringify({...changes,base:cameraBase});
          localStorage.setItem(name,record);
          cameraRecord=record;
        }else if(localStorage.getItem(name)===cameraRecord)localStorage.removeItem(name);
      }catch{cameraRecord=null}
      return;
    }
    try{
      if(changes)localStorage.setItem(name,JSON.stringify(changes));
      else localStorage.removeItem(name);
    }catch{}
  }
  // Only replay an explicit choice against a known account state. A newer
  // choice from a different tab/device takes precedence over an old retry.
  function reconcileCamera(){
    const changes=pendingPrefs.get('camera');
    if(!changes)return;
    const current=cameraID(user.preferences);
    if(current===cameraID(changes)||(cameraBase&&!cameraBase.includes(current)))remember('camera',null);
  }
  async function upload(part,changes){
    if(pendingPrefs.get(part)!==changes)return;
    if(part==='camera'){
      try{
        if(cameraRecord&&localStorage.getItem(key('unsent-camera'))!==cameraRecord){
          pendingPrefs.delete(part);
          return;
        }
      }catch{}
      writingCamera=changes;
    }
    try{
      absorb(await api('preferences',{...changes,uid:user.id}));
      if(part==='camera'&&cameraID(user.preferences)!==cameraID(changes))throw Error('器材保存未确认。');
    }finally{if(part==='camera')writingCamera=null}
    if(pendingPrefs.get(part)===changes)remember(part,null);
    overlay();showProgress();
  }
  function preferences(changes){
    if(!user)return;
    const part=changes.skin?'skin':'camera';
    remember(part,changes);
    schedule(()=>upload(part,changes)).catch(e=>{
      if(pendingPrefs.get(part)!==changes)return;
      if(part==='camera'){
        if((e.transient||e.status>=500||e.status===429)&&navigator.onLine!==false)
          cameraRetry=setTimeout(()=>{if(!document.hidden&&pendingPrefs.get(part)===changes)sync(true).catch(()=>{})},5000);
        toast('器材尚未同步，联网后会自动重试。',3300);
      }else toast('搭配已存本机，联网后请点「同步存档」。',3300);
    });
  }
  async function syncSave(){
    if(!user)throw Error('请先登录。');
    await tasks;
    await sync(true);
    await schedule(async()=>{
      for(const [part,changes] of pendingPrefs)await upload(part,changes);
      cachePrefs();
    });
    return '已同步 · 鸟类图鉴 '+cloud.length+' 种';
  }
  // Cache only unconfirmed species summaries. The album still owns all JPEGs.
  // A different account or a new journal generation cannot inherit these rows.
  const pendingKey=()=>key('pending-birds-'+user.generation);
  function pendingBirds(){
    try{
      const rows=JSON.parse(localStorage.getItem(pendingKey()));
      return Array.isArray(rows)?rows.filter(r=>Number.isInteger(r?.bird)&&birds[r.bird]&&
        Number.isInteger(r.score)&&r.score>=0&&r.score<=100&&Number.isInteger(r.site)&&r.site>=0&&r.site<=7):[];
    }catch{return []}
  }
  function saveDelta(delta){
    try{
      const name=pendingKey(),prior=localStorage.getItem(name);
      if(!delta.length){if(prior)localStorage.removeItem(name);return}
      const text=JSON.stringify(delta);
      if(text!==prior)localStorage.setItem(name,text);
    }catch{} // Full browser storage must not prevent a server write.
  }
  let retryTimer,retryDelay=5000;
  function retryJournal(){
    if(retryTimer||!user||document.hidden||navigator.onLine===false)return;
    retryTimer=setTimeout(()=>{
      retryTimer=null;
      if(!document.hidden&&navigator.onLine!==false)sync().catch(()=>{});
    },retryDelay);
    retryDelay=Math.min(120000,retryDelay*2);
  }
  function unsynced(list){
    const known=new Map(cloud.map(b=>[b.bird,b]));
    return list.filter(({bird,score,site})=>{
      const prior=known.get(bird);
      return !prior||prior.score<score||(site&~prior.site);
    });
  }
  function sync(force=false){
    if(!user)return Promise.resolve();
    const uid=user.id,generation=user.generation;
    const rows=new Map(pendingBirds().map(p=>[p.bird,p]));
    for(const {bird,score} of Object.values(journal)){
      const old=rows.get(bird);
      const site=(lakeRecords.has(bird)?1:0)|(mountainRecords.has(bird)?2:0)|(islandRecords.has(bird)?4:0);
      rows.set(bird,{bird,score:Math.max(score,old?.score??0),site:site|(old?.site??0)});
    }
    const delta=unsynced([...rows.values()]);
    saveDelta(delta);
    if(!force&&!delta.length)return Promise.resolve();
    return schedule(async()=>{
      if(user.generation!==generation)return;
      const batch=unsynced(delta);
      if(!force&&!batch.length)return;
      let data;
      try{
        data=batch.length?await api('journal',{uid,generation,birds:batch}):await api('me');
      }catch(e){
        // Retrying this operation is safe: the server merges maxima and site bits.
        if(e.status!==401)throw e;
        const restored=await restoreDevice();
        if(!restored?.user)throw e;
        absorb(restored);
        data=await api('journal',{uid,generation,birds:batch});
      }
      absorb(data);
      saveDelta(unsynced(pendingBirds()));
      clearTimeout(retryTimer);retryTimer=null;retryDelay=5000;
      overlay();showProgress();if(window.XY_ENTERED)updateGoal();
      if(force&&pendingPrefs.has('camera')){
        reconcileCamera();
        const changes=pendingPrefs.get('camera');
        if(changes)await upload('camera',changes);
      }
    }).catch(e=>{
      if(delta.length&&(e.transient||e.status>=500||e.status===429))retryJournal();
      throw e;
    });
  }
  function changed(guestJournalChanged=true){
    if(!user){
      if(guestJournalChanged)window.PlayerActivity?.journalChanged();
      return;
    }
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
  // The game can rotate a portrait canvas. Native keyboards and autofill
  // follow the physical viewport, so the account dialog stays in its axes.
  let fitFrame=0;
  function fitAccount(){
    if(!dialog.open||!dialog.classList.contains('playerPanel'))return;
    const view=window.visualViewport;
    const height=view?.height||innerHeight;
    dialog.style.setProperty('--account-top',(view?.offsetTop||0)+'px');
    dialog.style.setProperty('--account-height',height+'px');
    dialog.toggleAttribute('data-short-account',height<260);
    const field=document.activeElement;
    if(!field?.matches('.playerForm input'))return;
    const area=by('panel'),bounds=area.getBoundingClientRect(),box=field.getBoundingClientRect();
    if(box.bottom>bounds.bottom-8)area.scrollTop+=box.bottom-bounds.bottom+8;
    else if(box.top<bounds.top+8)area.scrollTop+=box.top-bounds.top-8;
  }
  function scheduleFit(){
    if(fitFrame||!dialog.open||!dialog.classList.contains('playerPanel'))return;
    fitFrame=requestAnimationFrame(()=>{fitFrame=0;fitAccount()});
  }
  function init(){
    if(!enabled&&!guestAfterFailure)return;
    dialog.addEventListener('focusin',scheduleFit);
    window.addEventListener('resize',scheduleFit);
    window.visualViewport?.addEventListener('resize',scheduleFit);
    window.visualViewport?.addEventListener('scroll',scheduleFit);
    const unsent=pendingPrefs.get('camera');
    if(unsent)schedule(()=>upload('camera',unsent)).catch(()=>{});
    changed();identify();
    by('accountOpen').hidden=false;
    by('rankOpen').hidden=!enabled;
    by('accountOpen').onclick=open;
    by('rankOpen').onclick=()=>rank();
    // Reuse the menu's live region. Never obscure save errors or interrupt play.
    const notice=by('memoryStatus');
    if(enabled&&!notice.textContent&&!by('atlas').hidden){
      const key='xy:rank-notice-v2:'+(user?'signed':'guest');
      let seen=false;
      try{seen=sessionStorage.getItem(key)==='1'}catch{}
      if(!seen){
        const message='同步鸟种自动计入图鉴总榜，默认匿名，可在个人资料设置打码昵称。';
        notice.textContent=message;
        try{sessionStorage.setItem(key,'1')}catch{}
        setTimeout(()=>{if(notice.textContent===message)notice.textContent=''},8000);
      }
    }
    if(user)by('forget').title='重开账号图鉴，保留原片与联机榜成绩';
    // Other tabs keep their own album handles. Never attach a new cookie to an old album.
    window.addEventListener('storage',e=>{if(e.key==='xy:account-change')location.reload()});
    window.addEventListener('online',()=>{if(user)sync(true).catch(()=>{})});
    document.addEventListener('visibilitychange',()=>{
      if(!user||document.hidden)return;
      if(pendingPrefs.has('camera'))sync(true).catch(()=>{});
      else if(pendingBirds().length)sync().catch(()=>{});
    });
    try{
      const next=sessionStorage.getItem('xy:after-login');
      sessionStorage.removeItem('xy:after-login');
      if(user&&guideReturn){
        const target=guideReturn;clearReturn();
        Guide.resume(target);
      }else if(user&&next&&!by('atlas').hidden)open();
    }catch{}
  }
  function fail(message){
    const el=by('accountError');
    if(el)el.textContent=message;
    else toast(message);
  }
  function ui(title,meta,html,back){
    panel(title,meta,'<section class="profilePage">'+html+'<div id="accountError" role="status"></div></section>','playerPanel',back);
    fitAccount();
  }
  // Return to the map between identities. No live session, pending photo or
  // in-memory journal survives this boundary.
  function changeIdentity(signed){
    if(!signed&&supportsDevice())deviceStore(null).catch(()=>{});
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
  function open(target){
    if(LiveRoom.self||BirdRace.running){toast('先退出真人房或结束鸟赛，再切换账号。');return}
    if(shooting||memoryBackup){toast('请稍候，正在保存本次图鉴变更。');return}
    if(user)profile();else auth('login',Number.isInteger(target?.site)?target:undefined);
  }
  const die='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">'+
    '<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-linecap="round" stroke-width="2.8" d="M8 8h0m8 0h0m-4 4h0m-4 4h0m8 0h0"/></svg>';
  function input(id,label,placeholder,auto,extra='',random=false){
    const field='<input id="'+id+'" name="'+id+'" required autocomplete="'+auto+'" placeholder="'+placeholder+'" '+extra+'>';
    if(!random)return '<label>'+label+field+'</label>';
    const show=id==='playerPassword'?'<button type="button" id="revealPassword" aria-controls="playerPassword">显示</button>':'';
    return '<div class="joinLine"><label for="'+id+'">'+label+'</label><div class="joinControls">'+field+show+
      '<button type="button" class="roll" data-roll="'+id+'" aria-label="随机生成'+label+'" title="随机生成'+label+'">'+die+'</button></div></div>';
  }
  function pick(pool){
    // Avoid modulo bias, including for the password alphabet.
    const byte=new Uint8Array(1);
    do{crypto.getRandomValues(byte)}while(byte[0]>=256-256%pool.length);
    return pool[byte[0]%pool.length];
  }
  function registration(){
    const password=by('playerPassword'),show=by('revealPassword'),copy=by('copyPassword');
    const make=(n,alphabet)=>Array.from({length:n},()=>pick(alphabet)).join('');
    const generators={
      playerLogin:()=>pick(['finch','egret','owl','swift','robin','kite'])+'_'+make(7,'abcdefghjkmnpqrstuvwxyz23456789'),
      playerName:()=>pick(['松间','雾里','湖畔','追风','林间','晓月','听雨','踏雪','向阳','逆光','溪边','初晴','山野','晚霞','竹影','逐浪'])+
        pick(['绣眼','翠鸟','小鸮','山雀','红隼','白鹭','银喉','戴胜','朱雀','鸬鹚','夜鹭','雨燕','蓝尾鸲','鹊鸲','红头','鸳鸯']),
      playerPassword:()=>make(12,'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789')
    };
    function reveal(on){
      password.type=on?'text':'password';
      show.textContent=on?'隐藏':'显示';
    }
    show.onclick=()=>reveal(password.type==='password');
    password.oninput=()=>{by('generatedTip').hidden=true;copy.textContent='复制密码'};
    for(const button of by('authForm').querySelectorAll('[data-roll]')){
      button.onclick=()=>{
        const id=button.dataset.roll,field=by(id),generate=generators[id];
        let next=generate();
        while(next===field.value)next=generate();
        field.value=next;
        field.dispatchEvent(new Event('input',{bubbles:true}));
        if(field===password){
          reveal(false);
          by('generatedTip').hidden=false;
          by('generatedTip').scrollIntoView({block:'nearest'});
        }
      };
    }
    copy.onclick=async()=>{
      const value=password.value;
      try{
        await navigator.clipboard.writeText(value);
        if(password.value===value)copy.textContent='已复制';
      }catch{
        if(!password.isConnected||password.value!==value)return;
        reveal(true);password.focus();password.select();
        copy.textContent='请手动复制';
      }
    };
  }
  // Render locally from the successful signup or reset. The recovery code,
  // session cookie and internal album key are never inputs to this image.
  function accountPng(id,login,name,password){
    const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
    const sans='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    const mono='ui-monospace,Menlo,Consolas,monospace';
    const valueFont='600 48px '+mono;
    g.font=valueFont;
    const lines=[''];
    const parts=typeof Intl.Segmenter==='function'
      ?Array.from(new Intl.Segmenter().segment(password),p=>p.segment):Array.from(password);
    for(const part of parts){
      const i=lines.length-1;
      if(lines[i]&&g.measureText(lines[i]+part).width>832)lines.push(part);
      else lines[i]+=part;
    }
    const h=732+64*(lines.length-1);
    canvas.width=960;canvas.height=h;
    const ink='#133e33',muted='#48695c',cream='#faf7e9',gold='#ffdf8f';
    function text(s,x,y,font,color,width=832){
      g.font=font;g.fillStyle=color;g.fillText(s,x,y,width);
    }
    g.fillStyle=cream;g.fillRect(0,0,960,h);
    const sky=g.createLinearGradient(0,0,960,165);
    sky.addColorStop(0,'#092e29');sky.addColorStop(.58,'#1d5347');sky.addColorStop(1,'#709488');
    g.fillStyle=sky;g.fillRect(0,0,960,210);
    g.fillStyle=gold;g.beginPath();g.arc(816,95,45,0,Math.PI*2);g.fill();
    for(const [color,path] of [
      ['#386758','M400 210 Q510 180 590 130 T760 122 Q806 165 960 64V210Z'],
      ['#214f40','M450 210 Q536 175 647 163 T830 122 Q894 98 960 144V210Z'],
      ['#103b32','M500 210 Q640 149 732 176 T960 122V210Z']
    ]){g.fillStyle=color;g.fill(new Path2D(path))}
    g.save();g.translate(56,45);g.scale(1.45,1.45);
    for(const path of document.querySelectorAll('header .brand svg path')){
      g.fillStyle=path.getAttribute('fill');g.fill(new Path2D(path.getAttribute('d')));
    }
    g.restore();
    text('旷野之翼',153,92,'bold 46px '+sans,cream);
    text('私人账号卡   /   '+name,64,163,'500 32px '+sans,gold,550);
    const label='500 30px '+sans;
    for(const [index,[title,value]] of [['玩家 ID',String(id)],['登录名',login],['密码',lines[0]]].entries()){
      const y=265+140*index;
      text(title,64,y,label,muted);
      text(value,64,y+63,valueFont,ink);
      if(index<2){g.fillStyle='#d7ddcd';g.fillRect(64,y+91,832,2)}
    }
    lines.slice(1).forEach((line,i)=>text(line,64,672+i*64,valueFont,ink));
    g.fillStyle=ink;g.fillRect(0,h-80,960,80);
    text('用登录名和密码登录',64,h-29,'500 28px '+sans,cream);
    text('含明文密码，请勿分享',608,h-29,'500 28px '+sans,gold,305);
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
      canvas.width=0;
      if(blob)resolve(blob);else reject(Error('无法生成账号图'));
    },'image/png'));
  }
  function receiptPage(account,code,password,join){
    ui(join?'注册成功':'密码已重置','仅本次可保存',
      '<div id="accountReceipt">'+
        '<div class="receiptIdentity">玩家 ID <b id="receiptId"></b><br>登录名 <b id="receiptLogin"></b></div>'+
        '<button id="showAccountCard" class="secondary" type="button">查看并保存账号图</button>'+
        '<p>图片含明文密码，请勿分享。相册可能自动同步到云端，也可用密码管理器保存。</p>'+
        '<div class="recoverHeading"><strong>单独保存恢复码</strong><button id="copyRecovery" type="button">复制恢复码</button></div>'+
        '<code id="recoveryText"></code><p>忘记密码时，用登录名和恢复码重设密码。恢复码只显示这一次，请与账号图分开保管。</p>'+
        '<button class="primary" id="recoveryDone">已保存，进入个人资料</button>'+
      '</div>'+
      '<div id="cardPreview" hidden><div class="cardActions"><button id="hideAccountCard" class="secondary">收起</button>'+
        '<a id="downloadCard" class="primary" download="旷野之翼-私人账号卡.png">下载账号图</a></div>'+
        '<p>也可以长按图片保存。请勿转发或放入共享相册。</p>'+
        '<img id="accountCard" alt="私人账号卡，含玩家 ID、登录名和明文密码"></div>');
    by('receiptId').textContent=account.id;
    by('receiptLogin').textContent=account.login;
    by('recoveryText').textContent=code;
    by('copyRecovery').onclick=async e=>{
      const button=e.currentTarget;
      try{await navigator.clipboard.writeText(code);button.textContent='已复制'}
      catch{
        if(!button.isConnected)return;
        const selection=getSelection();selection.removeAllRanges();selection.selectAllChildren(by('recoveryText'));
        button.textContent='请手动复制';
      }
    };
    const image=by('accountCard'),download=by('downloadCard'),show=by('showAccountCard');
    let url;
    function release(){
      if(url)URL.revokeObjectURL(url);
      url=null;image.removeAttribute('src');download.removeAttribute('href');
    }
    function preview(on){
      by('accountReceipt').hidden=on;by('cardPreview').hidden=!on;
      by('panel').scrollTop=0;
      (on?by('hideAccountCard'):show).focus({preventScroll:true});
    }
    show.onclick=async()=>{
      show.disabled=true;fail('');
      try{
        const blob=await accountPng(account.id,account.login,account.name,password);
        if(!dialog.open||!image.isConnected)return;
        url=URL.createObjectURL(blob);download.href=url;image.src=url;
        preview(true);
      }catch{fail('图片生成失败，请用密码管理器保存登录信息。')}
      finally{show.disabled=false}
    };
    by('hideAccountCard').onclick=()=>{release();preview(false)};
    by('recoveryDone').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{release();changeIdentity(true)},{once:true});
  }
  function credentials(){
    return {login:by('playerLogin').value.trim(),password:by('playerPassword').value};
  }
  function finishLogin(data,target){
    if(!validAccount(data.user))throw Error('登录未确认，请重新连接。');
    clearReturn();
    if(target){
      const {site,q,state,rank,page,bird}=target;
      try{sessionStorage.setItem('xy:guide-login',JSON.stringify({site,q,state,rank,page,bird,id:data.user.id,at:Date.now()}))}catch{}
    }
    changeIdentity(true);
  }
  function identityFields(join,recover){
    return input('playerLogin','登录名','3–24 位字母、数字、_ 或 -','username','maxlength="24" autocapitalize="none" spellcheck="false"',join)+
      (join?input('playerName','显示昵称','最多 10 个字','nickname','maxlength="10"',true):'')+
      (recover?input('playerCode','恢复码','注册时保存的一次性恢复码','off','spellcheck="false"'):'')+
      input('playerPassword',recover?'新密码':'密码','至少 8 个字符',join||recover?'new-password':'current-password','minlength="8" maxlength="128" type="password"',join);
  }
  function auth(mode,target){
    const join=mode==='register',recover=mode==='recover';
    const title=join?'注册账号':recover?'找回账号':'登录旷野之翼';
    ui(title,join?'点骰子随机生成':'游客也能直接拍摄',
      (mode==='login'?'<button class="secondary" id="restoreLogin"'+(enabled?' hidden':'')+'>重新连接已有账号</button>':'')+
      '<form id="authForm" class="playerForm">'+
      identityFields(join,recover)+
      (join?'<div id="generatedTip" role="status" hidden><span>已生成 12 位密码，请先保存。</span><button type="button" id="copyPassword">复制密码</button></div>':'')+
      '<p>本浏览器会记住登录，共用设备请用完后退出。游客档可手动合并。同步鸟种自动上榜，默认匿名。</p>'+
      '<button class="primary" type="submit" id="authSubmit">'+(recover?'重置密码并登录':title)+'</button></form>'+
      (!join&&!recover?'<div class="playerLinks"><button id="newPlayer">注册账号</button><button id="forgotPassword">忘记密码</button><button id="seeRanks">鸟种榜</button></div>':''),
      join||recover?()=>auth('login',target):target?()=>Guide.resume(target):null);
    if(join)registration();
    if(!join&&!recover){
      // The guest album is already open. Switch identities on a fresh page
      // only after the server has confirmed a session, never in place.
      by('restoreLogin').onclick=()=>action(async()=>{
        fail('正在确认登录状态…');
        const data=await checkSession();
        if(!data.enabled)throw Error('账号服务暂时不可用');
        if(data.user)return location.reload();
        enabled=true;by('rankOpen').hidden=false;
        by('restoreLogin').hidden=true;
        fail('没有可恢复的登录，请输入登录名和密码。');
      });
      by('newPlayer').onclick=()=>auth('register',target);
      by('forgotPassword').onclick=()=>auth('recover',target);
      by('seeRanks').onclick=()=>rank(open);
    }
    by('authForm').onsubmit=e=>{
      e.preventDefault();
      const body=credentials();
      if(join)body.name=by('playerName').value.trim();
      if(recover)body.code=by('playerCode').value.trim();
      action(async()=>{
        let data;
        try{data=await api(mode,body)}
        catch(e){
          if(mode==='login'&&(e.transient||e.status===409))by('restoreLogin').hidden=false;
          throw e;
        }
        if(!data.code)return finishLogin(data,target);
        receiptPage(data.user,data.code,body.password,join);
      });
    };
  }
  async function cloudAlbumRead(){
    const data=await api('cloud/v1/web/album');
    if(!user||data.user.id!==user.id)throw Error('账号已切换，请刷新页面。');
    return data;
  }
  async function cloudAlbumWrite(album){
    const state=await cloudAlbumRead(),route='cloud/v1/web/album',pendingKey=key('cloud-album-pending');
    const saved=JSON.parse(localStorage.getItem(pendingKey)||'null');
    if(saved&&saved.generation!==state.generation){
      localStorage.removeItem(pendingKey);
      throw Error('图鉴轮次已变更，请检查云相册后重试。');
    }
    const send=async payload=>{
      const request=async(path,body)=>{
        localStorage.setItem(pendingKey,JSON.stringify(body));
        return api(path,body);
      };
      await CloudSave.save(request,route,cloudAlbumRead,state,payload);
      localStorage.removeItem(pendingKey);
    };
    if(saved)await send(saved);
    if(!saved||JSON.stringify(saved.album)!==JSON.stringify(album))await send({uid:state.user.id,album});
  }
  function cloudAlbumPanel(){
    action(async()=>{
      const snapshot=await cloudAlbumRead();
      const items=snapshot.album.photos||[];
      ui('微信绑定与云相册','照片记录',
        '<form id="wechatLink" class="playerForm">'+input('wechatCode','微信绑定码','输入微信显示的绑定码','off','maxlength="16"')+
        '<button class="secondary" type="submit">核对绑定</button></form>'+
        '<button class="secondary" id="publishCloudAlbum">同步最近本机照片的记录</button>'+
        '<p>原片保存在拍摄设备。删除云相册记录会同步到已绑定的设备。</p><div id="cloudAlbumRows" class="playerLinks"></div>',profile);
      for(const item of items){
        const row=document.createElement('div'),name=document.createElement('span'),remove=document.createElement('button');
        name.textContent=item.name||'照片记录';
        remove.textContent='删除云记录';
        remove.onclick=()=>{if(confirm('删除这张照片的云记录？原片仍留在拍摄设备。'))
          action(async()=>{await cloudAlbumWrite({deletedPhotos:[item.id]});refreshCloudAlbumPanel()})};
        row.append(name,remove);
        by('cloudAlbumRows').append(row);
      }
      by('publishCloudAlbum').onclick=()=>action(async()=>{
        const metadata=photos.slice(0,36).map(item=>CloudSave.photo(item)).filter(Boolean);
        if(!metadata.length){fail('本机还没有照片记录。');return}
        await cloudAlbumWrite({photos:metadata});
        refreshCloudAlbumPanel();
      });
      by('wechatLink').onsubmit=e=>{
        e.preventDefault();
        const code=by('wechatCode').value;
        action(async()=>{
          const payload={schemaVersion:CloudSave.schemaVersion,code};
          const preview=await api('cloud/v1/link/preview',payload);
          if(!preview.canLink||preview.target.id!==user?.id)throw Error('当前微信身份无法与此网页账号绑定。');
          if(!confirm('将 '+preview.wechat.openidHint+' 与网页账号 '+preview.target.name+' 绑定？'))return;
          await api('cloud/v1/link/confirm',payload);
          fail('网页已确认，请回微信完成绑定。');
        });
      };
    });
  }
  function refreshCloudAlbumPanel(){
    setTimeout(cloudAlbumPanel,0);
  }
  function profile(message=''){
    identify();
    ui('个人资料','玩家编号 '+user.id,
      '<div class="playerFigures"><div><small>我的图鉴</small><b>'+anyCount()+' 种</b></div><div><small>本机原片</small><b>'+photos.length+' 张</b></div>'+
      '<button id="seeRanks"><small>真人鸟赛 ›</small><b>'+user.count+' 种</b></button></div>'+
      '<form id="nameForm" class="playerForm">'+input('playerName','显示昵称','最多 10 个字','nickname','maxlength="10"')+
      '<fieldset class="rankPrivacy"><legend>榜单显示</legend><div>'+
      '<label class="playerShare"><input type="checkbox" autocomplete="off" id="journalRank">图鉴显示打码昵称</label>'+
      '<label class="playerShare"><input type="checkbox" autocomplete="off" id="publicRank">公开真人鸟赛成绩</label></div>'+
      '<p>云端图鉴已同步 '+(user.journalCount??cloud.length)+' 种，自动上榜，默认匿名。真人鸟赛单独统计，公开后展示昵称和成绩。</p></fieldset>'+
      '<button id="saveProfile" class="primary" type="submit">保存资料</button></form>'+
      '<div class="playerLinks"><button id="mergeGuest">合并游客档</button><button id="syncNow">同步存档</button><button id="signOut">退出登录</button></div>'+
      (user.canUndo?'<button class="secondary" id="undoCloud">合并上一次失忆前的图鉴</button>':'')+
      '<button class="secondary" id="recentRaces">我的真人鸟赛　›</button><p>合并图鉴时保留最高分和拍摄地点。器材和皮肤下次进入生效。原片和昆虫记录留在本机。</p>');
    by('playerName').value=user.name;
    const choices={public:!!user.public,journalRank:!!user.journalRank};
    by('publicRank').checked=choices.public;
    by('journalRank').checked=choices.journalRank;
    fail(message||error);
    by('seeRanks').onclick=()=>rank(()=>profile(),'race');
    // Cloud album/link UI stays off unless the account service explicitly
    // advertises the opt-in capability. The default release backend has no
    // cloudSave field, so no /api/cloud request or entry is made.
    if(user&&online&&cloudSave){
      const current=user;
      api('cloud/v1/web/album',null,true).then(data=>{
        if(data.enabled&&data.user.id===current.id&&user?.id===current.id&&by('syncNow')){
          const button=document.createElement('button');
          button.id='cloudAlbum';
          button.textContent='微信绑定与云相册';
          button.onclick=()=>cloudAlbumPanel();
          by('syncNow').parentElement.append(button);
        }
      }).catch(()=>{});
    }
    by('recentRaces').onclick=recent;
    if(user.canUndo)by('undoCloud').onclick=()=>action(async()=>{
      await undo();await sync(true);profile('已恢复上一次图鉴，保留新拍的鸟种。');
    });
    by('nameForm').onsubmit=e=>{
      e.preventDefault();
      const changes={uid:user.id,name:by('playerName').value.trim()};
      // Editing a nickname must not re-enable a board disabled on another device.
      for(const [key,id] of [['public','publicRank'],['journalRank','journalRank']]){
        const checked=by(id).checked;
        if(checked!==choices[key])changes[key]=checked;
      }
      action(async()=>{
        await schedule(async()=>absorb(await api('profile',changes)));
        overlay();showProgress();identify();profile('个人资料和排名设置已保存。');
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
  function rank(back,initial='journal'){
    const asset=name=>'assets/'+name+'.webp?v='+window.XY_FILES?.rev[name+'.webp'];
    panel('鸟种排行榜','',
      '<section class="rankSummary">'+
        '<img class="rankView" src="'+asset('menustream')+'" alt=""><img class="rankBird" src="'+asset(0)+'" alt="">'+
        '<div id="rankIdentity"></div><strong id="rankCount"></strong><p id="rankHint"></p>'+
        '<button id="rankAccount" class="primary"></button></section>'+
      '<section class="rankBoard">'+
        '<div class="rankTabs" role="group" aria-label="排行榜类型"><button data-board="journal">图鉴总榜</button><button data-board="race">真人鸟赛</button></div>'+
        '<div class="rankCols"><span>排名</span><span>玩家昵称</span><span id="rankMetric">收集进度</span><span>鸟种数</span></div>'+
        '<div id="playerRanks" tabindex="0" aria-label="排名列表"></div>'+
        '<div id="rankRule"></div></section>','rankPanel',back);
    const root=by('playerRanks'),tabs=dialog.querySelectorAll('[data-board]');
    const identity=by('rankIdentity'),count=by('rankCount'),hint=by('rankHint'),account=by('rankAccount');
    const add=(parent,tag,text)=>{
      const node=document.createElement(tag);
      node.textContent=text;parent.append(node);return node;
    };
    function row(group,player,race){
      const line=add(group,'div','');
      line.className='playerRow'+(player.me?' mine':'');
      const pos=add(line,'b',player.rank);
      if(player.rank<=3)pos.className='medal medal'+player.rank;
      const name=add(line,'span',player.name);
      name.className='rankName';
      if(player.me)add(name,'small','我');
      if(!race){
        const progress=add(line,'div','');
        progress.className='rankProgress';
        const pct=100*player.count/birds.length;
        add(add(progress,'span',''),'i','').style.width=pct+'%';
        add(progress,'small',pct.toFixed(1)+'%');
      }
      add(line,'strong',player.count+' 种');
    }
    let current,request=0;
    async function show(board){
      if(board===current)return;
      current=board;
      const ticket=++request;
      const race=board==='race';
      for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.board===board));
      by('panelMeta').textContent=race?'大蜀山 · 盛夏日间':'全地图 · '+birds.length+' 种';
      by('rankMetric').hidden=race;
      root.classList.toggle('raceRanks',race);
      by('rankRule').textContent=race?'登录参加真人鸟赛，跨局去重。仅展示自愿公开的成绩。':'全地图已同步鸟种自动上榜，同种只计一次，同种数并列。';
      identity.textContent=user?user.name:race?'真人鸟赛':'我的图鉴 · 游客';
      count.textContent=user?'—':race?'组队观鸟':anyCount()+' 种';
      hint.textContent=user?'正在读取成绩…':race?'登录后参加鸟赛，可在资料中公开成绩。':'登录并同步鸟种后自动上榜，昵称默认隐藏。';
      account.textContent=user?'排名设置':'登录 / 注册';
      account.onclick=open;
      root.classList.remove('manyRanks');root.textContent='正在读榜…';root.scrollTop=0;
      try{
        const data=await api(race?'rank':'rank?board=journal');
        if(!root.isConnected||ticket!==request)return;
        if(data.board!==board||typeof data.participating!=='boolean')throw Error('榜单正在更新，请稍后重试。');
        const {mine,rows,participating}=data;
        if(user&&mine?.id===user.id){
          count.textContent=mine.rank?'第 '+mine.rank+' 名':'暂未上榜';
          if(race){
            user.count=mine.count;
            user.public=participating;
            if(!participating)count.textContent='未参与排名';
            hint.textContent=participating?'真人鸟赛 · '+mine.count+' 种':'在个人资料中开启真人鸟赛榜。';
          }else{
            user.journalCount=mine.count;
            if(typeof data.nameVisible==='boolean')user.journalRank=data.nameVisible;
            hint.textContent=(mine.count?'已同步 '+mine.count+' 种':'同步第一种鸟后上榜')+' · '+(user.journalRank?'昵称已打码':'昵称已隐藏');
          }
        }else if(user)hint.textContent='登录状态已变化，请刷新页面。';
        root.replaceChildren();
        // Keep the server's order and tied ranks when a short screen splits each ten into two columns.
        root.classList.toggle('manyRanks',rows.length>5);
        for(let i=0;i<rows.length;i+=10){
          const group=add(root,'div','');
          group.className='rankGroup';
          for(const player of rows.slice(i,i+10))row(group,player,race);
        }
        if(!rows.length)add(root,'p',race?'还没有公开的真人鸟赛成绩。':'还没有玩家同步鸟种记录。');
      }catch(e){
        if(!root.isConnected||ticket!==request)return;
        if(user)hint.textContent='暂时无法读取成绩';
        root.textContent=e.message;
        add(root,'button','重新加载').onclick=()=>{current=null;show(board)};
      }
    }
    for(const tab of tabs)tab.onclick=()=>show(tab.dataset.board);
    show(initial);
  }
  function driving(action,previous,delayed){
    if(!user||user.roadPermit!==1)throw Error('请刷新后重试。');
    return api('driving',{uid:user.id,version:1,action,previous,delayed});
  }
  return {ready,init,key,driving,changed,reset,undo,preferences,syncSave,whenSaved:()=>tasks,loginGuide:open,get canLogin(){return (enabled||guestAfterFailure)&&!user},refresh(){if(user)sync(true).catch(()=>{})},get user(){return user},get camera(){return camera()},get enabled(){return enabled}};
})();
