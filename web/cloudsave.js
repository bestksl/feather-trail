'use strict';
(function(root){
  const schemaVersion=1, path='/api/cloud/v1/';
  const ids=/^[A-Za-z0-9._~-]{1,64}$/;
  const kinds=/^(?:b(?:0|[1-9]\d{0,2})|i(?:0|[1-9]\d?))$/;
  const species=k=>kinds.test(k)&&Number(k.slice(1))<=(k[0]==='b'?419:17);
  const sites={lakeRecords:1,mountainRecords:2,islandRecords:4};
  const within=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
  const validId=id=>typeof id==='string'&&ids.test(id);
  const operation=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-save';
  function photo(row,id=row.id){
    if(!validId(id))return null;
    const clean={id};
    const k=row.key??(Number.isInteger(row.bird)?'b'+row.bird:Number.isInteger(row.insect)?'i'+row.insect:'');
    if(species(k)||k==='')clean.key=k;
    for(const [name,max] of Object.entries({name:40,body:48,lens:48,speed:16,note:80})){
      if(typeof row[name]==='string')clean[name]=Array.from(row[name]).slice(0,max).join('');
    }
    for(const [name,[min,max]] of Object.entries({site:[0,7],mm:[1,3000],score:[0,100],sharp:[0,45],compose:[0,30],size:[0,25],fstop:[.5,64],iso:[1,204800],time:[0,Number.MAX_SAFE_INTEGER]})){
      const input=name==='site'?(row.site??row.place):row[name];
      const n=name==='fstop'&&typeof input==='string'?Number(input.replace(/^F/i,'')):input;
      if(within(n,min,max)&&(name==='fstop'||Number.isInteger(n)))clean[name]=n;
    }
    for(const name of ['gyro','flying','guest','pan','habitat','flight'])if(typeof row[name]==='boolean')clean[name]=row[name];
    if(['evf','dot'].includes(row.sight))clean.sight=row.sight;
    return clean;
  }
  function preferences(settings){
    const data={}, {skin,body,lens,sight}=settings||{}, id=/^[A-Za-z0-9_-]{1,48}$/;
    if(['pine','dune','lake','ember','mist','night','polar','puffer','plush'].includes(skin))data.skin=skin;
    if(typeof body==='string'&&typeof lens==='string'&&id.test(body)&&id.test(lens)&&['evf','dot'].includes(sight))
      Object.assign(data,{body,optic:lens,sight});
    return data;
  }
  function legacy(state){
    const album={guide:{},photos:[]},scores=new Map();
    for(const [id,n] of Object.entries(state.guide||{}))if(species(id)&&Number.isInteger(n)&&within(n,0,100000))album.guide[id]=n;
    for(const name of Object.keys(sites))album[name]=[...new Set(state[name]||[])].filter(id=>Number.isInteger(id)&&within(id,0,419));
    for(const item of (state.photos||[]).slice(0,36)){
      const meta=photo(item);
      if(!meta)continue;
      album.photos.push(meta);
      if(meta.key?.[0]!=='b'||meta.guest||meta.score==null)continue;
      const bird=Number(meta.key.slice(1)), score=Math.max(scores.get(bird)?.score??0,meta.score);
      const site=Object.entries(sites).reduce((n,[key,flag])=>n|(album[key].includes(bird)?flag:0),0);
      scores.set(bird,{bird,score,site});
    }
    return {journal:[...scores.values()],preferences:preferences(state.settings),album};
  }
  function visiblePhotos(local,snapshot){
    const deleted=new Set(snapshot?.album?.deletedPhotos||[]);
    const byId=new Map((snapshot?.album?.photos||[]).map(row=>[row.id,{...row,remote:true}]));
    for(const item of local)byId.set(item.id,item);
    return [...byId.values()].filter(item=>!deleted.has(item.id)).sort((a,b)=>(b.time||0)-(a.time||0)||b.id.localeCompare(a.id));
  }
  function error(result,status){
    if(status>=200&&status<300&&result?.enabled)return result;
    if(status===200&&result?.enabled===false)return result;
    throw Object.assign(new Error(result?.error||'暂时无法连接云存档'),{code:result?.code,status});
  }
  async function save(request,route,load,state,payload,rebase=()=>{}){
    let body={schemaVersion:1,generation:state.generation,baseRevision:state.revision,opId:operation(),...payload};
    try{return await request(route,body)}
    catch(e){
      if(e.code!=='revision_stale')throw e;
      const fresh=await load();
      if(fresh.user.id!==state.user.id||fresh.generation!==state.generation)throw Object.assign(new Error('账户或图鉴轮次已变更'),{code:'generation_stale'});
      body={...body,baseRevision:fresh.revision};
      rebase(body.baseRevision);
      return request(route,body);
    }
  }
  const api={schemaVersion,path,photo,preferences,legacy,visiblePhotos,operation,error,save,sites};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CloudSave=api;
})(globalThis);
