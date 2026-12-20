'use strict';
const shared=require('./cloudsave.js');
module.exports=function createCloud(wx,config,changed){
  const enabled=!!(config&&wx.cloud?.callContainer);
  const prefix='feather-trail:cloud:';
  const sessionKey=prefix+'session:'+ (config?.env||'');
  let session=enabled?wx.getStorageSync(sessionKey)||null:null;
  let snapshot=null, challenge=null, busy=false, problem='', initialized=false;
  const scoped=albumKey=>prefix+config.env+':'+albumKey;
  const read=(key,fallback)=>wx.getStorageSync(key)||fallback;
  function current(){return session?.user?.albumKey}
  function validAccount(value){return /^[0-9a-f]{32}$/.test(value?.user?.albumKey)&&Number.isInteger(value.user.id)}
  if(session&&!validAccount(session))session=null;
  if(current())snapshot=read(scoped(current())+':snapshot',null);
  function notify(){changed()}
  async function request(route,body,token=session?.session?.token){
    if(!enabled)throw new Error('云存档暂未开放');
    if(!initialized){wx.cloud.init({env:config.env});initialized=true}
    const header=body?{'Content-Type':'application/json'}:{};
    if(token)header.Authorization='Bearer '+token;
    const result=await wx.cloud.callContainer({config:{env:config.env},service:config.service,
      path:shared.path+route,method:body?'POST':'GET',header,data:body});
    return shared.error(typeof result.data==='string'?JSON.parse(result.data):result.data,result.statusCode);
  }
  function use(value){
    if(!validAccount(value))throw new Error('账号信息无效');
    wx.setStorageSync(sessionKey,value);
    session=value;snapshot=read(scoped(current())+':snapshot',null);challenge=null;notify();
  }
  async function load(){
    if(!session)return null;
    const active=session,value=await request('save');
    if(session!==active||!validAccount(value)||value.user.id!==active.user.id||value.user.albumKey!==active.user.albumKey)
      throw new Error('账号已切换');
    wx.setStorageSync(scoped(current())+':snapshot',value);
    snapshot=value;notify();return value;
  }
  async function login(){
    const {code}=await wx.login({});
    use(await request('session',{schemaVersion:shared.schemaVersion,code},''));
    await load();
  }
  async function startLink(){
    challenge=await request('link/start',{schemaVersion:shared.schemaVersion});
  }
  async function linkState(){
    if(!challenge)return;
    const state=await request('link/state?challengeId='+encodeURIComponent(challenge.challengeId));
    challenge={...challenge,...state};
  }
  async function finishLink(){
    if(challenge?.state!=='web_confirmed')return;
    // Re-authentication via login also recovers if final consumed the old
    // token but its response never reached this device.
    use(await request('link/final',{schemaVersion:shared.schemaVersion,challengeId:challenge.challengeId}));
    await load();
  }
  async function logout(){
    const token=session?.session?.token;
    wx.setStorageSync(sessionKey,'');
    session=snapshot=challenge=null;notify();
    if(token)await request('logout',{schemaVersion:shared.schemaVersion},token);
  }
  function enqueue(payload){
    if(!current())return;
    const key=scoped(current())+':queue';
    const queue=read(key,[]);
    queue.push({generation:snapshot?.generation??session.generation,opId:shared.operation(),...payload});
    wx.setStorageSync(key,queue);
  }
  async function flush(){
    const account=current();
    if(!account)return;
    await load();
    const key=scoped(account)+':queue';
    let retired=false;
    while(current()===account){
      const item=read(key,[])[0];
      if(!item)break;
      if(item.generation!==snapshot.generation){
        // A reset supersedes old writes. Preserve them once per operation so
        // they cannot re-create the old journal or block this generation.
        wx.setStorageSync(scoped(account)+':retired:'+item.opId,item);
        wx.setStorageSync(key,read(key,[]).slice(1));
        retired=true;
        continue;
      }
      const persistRevision=baseRevision=>{
        const queued=read(key,[]);
        if(queued[0]?.opId!==item.opId)throw new Error('待同步记录已变化');
        item.baseRevision=baseRevision;
        queued[0]=item;
        wx.setStorageSync(key,queued);
      };
      if(item.baseRevision==null)persistRevision(snapshot.revision);
      try{await shared.save(request,'save',load,snapshot,item,persistRevision)}
      catch(error){
        if(error.code!=='generation_stale')throw error;
        await load();
        // An unchanged generation means the response was not a reset we can reconcile.
        if(snapshot.generation===item.generation)throw error;
        continue;
      }
      const remaining=read(key,[]);
      if(remaining[0]?.opId===item.opId)wx.setStorageSync(key,remaining.slice(1));
      if(item.migrationId)wx.setStorageSync(prefix+'legacyOwner:'+config.env,account);
      await load();
    }
    if(retired)throw new Error('图鉴轮次已变更，旧轮次待同步记录已保存在本机');
  }
  function importLegacy(state){
    const owner=read(prefix+'legacyOwner:'+config.env,'');
    if(owner)throw new Error(owner===current()?'旧档已迁移':'旧档已归属另一账号');
    const key=prefix+'install';
    let install=read(key,'');
    if(!install){install=shared.operation();wx.setStorageSync(key,install)}
    if(read(scoped(current())+':queue',[]).some(item=>item.migrationId))return flush();
    // Claim locally before issuing the import so a lost receipt cannot copy
    // the same guest archive into a different account on this device.
    const claim=prefix+'legacyClaim:'+config.env;
    const prior=read(claim,'');
    if(prior&&prior!==current())throw new Error('旧档已有迁移账号');
    wx.setStorageSync(claim,current());
    enqueue({...shared.legacy(state),sourceId:'wx:'+install,migrationId:'legacy-'+install});
    return flush();
  }
  async function run(fn){
    if(busy)return;
    busy=true;problem='';notify();
    try{await fn()}
    catch(e){problem=e.message||'暂时无法连接云存档'}
    finally{busy=false;notify()}
  }
  function pendingPreferences(){
    if(!current())return {};
    const generation=snapshot?.generation??session.generation;
    return Object.assign({},...read(scoped(current())+':queue',[])
      .filter(item=>item.generation===generation&&item.preferences).map(item=>item.preferences));
  }
  return {enabled,current,pendingPreferences,ownsLegacy:()=>!!current()&&read(prefix+'legacyOwner:'+config.env,'')===current(),run,login,startLink,linkState,finishLink,logout,load,enqueue,flush,importLegacy,
    get snapshot(){return snapshot},get challenge(){return challenge},get busy(){return busy},get problem(){return problem}};
};
