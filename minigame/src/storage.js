'use strict';
// One atomic index write per shot. A failed copy or write must not destroy a previous photo.
module.exports=function createAlbum(wx,limit=36,scope=''){
  const key='feather-trail:wx:1'+(scope?':'+scope:''), fs=wx.getFileSystemManager();
  const root=wx.env.USER_DATA_PATH+'/wild-'+(scope?scope+'-':'');
  let saved;
  try{saved=wx.getStorageSync(key)}catch{throw Error('无法读取微信存档，已停止写入，请重新打开')}
  if(!saved||typeof saved!=='object') saved={};
  const state={settings:saved.settings||{},guide:saved.guide||{},photos:Array.isArray(saved.photos)?saved.photos:[]};
  const sites=['lakeRecords','islandRecords','mountainRecords'];
  const which=i=>i===3?sites[0]:i===6?sites[1]:i===4||i===5?sites[2]:null;
  const records=Object.fromEntries(sites.map(k=>[k,new Set(saved[k]||[])]));
  for(const p of state.photos){
    const key=which(p.site);
    if(key&&!p.guest&&/^b\d+$/.test(p.key))records[key].add(+p.key.slice(1));
  }
  for(const k of sites)state[k]=[...records[k]];
  const file=id=>root+id+'.jpg';
  const remove=id=>{
    if(/^\d+-\d+$/.test(id))try{fs.unlinkSync(file(id))}catch{/* May already be absent. */}
  };
  function commit(next){
    wx.setStorageSync(key,next);
    Object.assign(state,next);
  }
  function settings(patch){commit({...state,settings:{...state.settings,...patch}})}
  function record(meta,temp,priorGuide={}){
    const guide={...state.guide};
    if(meta.key)guide[meta.key]=Math.max(guide[meta.key]||0,priorGuide[meta.key]||0);
    if(meta.key)guide[meta.key]=(guide[meta.key]||0)+1;
    const id=Date.now()+'-'+Math.floor(Math.random()*1e6);
    const k=which(meta.site);
    const idBird=k&&!meta.guest&&/^b\d+$/.test(meta.key)?Number(meta.key.slice(1)):null;
    const changes=idBird==null?{}:{[k]:[...new Set([...records[k],idBird])]};
    const previous=state.photos;
    const photos=[{...meta,id},...state.photos].slice(0,limit);
    try{
      if(!temp)throw Error('照片导出失败');
      if(fs.copyFileSync)fs.copyFileSync(temp,file(id));
      else fs.writeFileSync(file(id),fs.readFileSync(temp));
      commit({...state,...changes,guide,photos});
      if(idBird!=null)records[k].add(idBird);
    }catch{
      remove(id);
      if(meta.key)commit({...state,...changes,guide});
      if(idBird!=null)records[k].add(idBird);
      return false;
    }
    for(const old of previous.slice(limit-1))remove(old.id);
    return true;
  }
  function erase(id){
    if(!state.photos.some(p=>p.id===id))return;
    commit({...state,photos:state.photos.filter(p=>p.id!==id)});
    remove(id);
  }
  return {state,settings,record,erase,file,limit,...records};
};
