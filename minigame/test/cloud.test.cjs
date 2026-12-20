'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const {readFileSync}=require('node:fs'),vm=require('node:vm');
const cloudModule={exports:{}};
const source=readFileSync(require.resolve('../src/cloud.js'),'utf8');
const sharedModule=require('../../web/cloudsave.js');
vm.runInThisContext('(function(require,module){'+source+'\n})')(()=>sharedModule,cloudModule);
const createCloud=cloudModule.exports;
const shared=require('../../web/cloudsave.js');

test('两组测试身份经 v2 绑定，照片记录与墓碑跨端，同一迁移只接受一次',async()=>{
  const people=new Map(), sessions=new Map(), effects=new Set(), challenges=new Map();
  let sequence=0, browserUser=1, throwAfterCommit=false, stale=0;
  const user=id=>{
    if(!people.has(id))people.set(id,{user:{id,albumKey:id.toString(16).padStart(32,'0')},revision:0,generation:1,
      preferences:{},journal:[],album:{photos:[],deletedPhotos:[]}});
    return people.get(id);
  };
  const ok=data=>({statusCode:200,data:{enabled:true,schemaVersion:1,...structuredClone(data)}});
  const reject=(statusCode,code)=>({statusCode,data:{enabled:true,code,error:code}});
  const identities=new Map([['test-A',11],['test-B',22]]);
  function session(id){
    const token=String(++sequence).padStart(64,'0');
    sessions.set(token,id);
    return ok({...user(id),session:{token}});
  }
  function write(id,body){
    const row=user(id);
    assert.equal(body.schemaVersion,1);
    const op=id+':'+body.opId;
    if(body.generation!==row.generation)return reject(409,'generation_stale');
    if(effects.has(op))return ok({revision:row.revision,duplicate:true});
    if(!body.migrationId&&body.baseRevision!==row.revision){stale++;return reject(409,'revision_stale')}
    effects.add(op);row.revision++;
    if(body.preferences)Object.assign(row.preferences,body.preferences);
    for(const entry of body.journal||[]){
      const prior=row.journal.find(x=>x.bird===entry.bird);
      if(prior){prior.score=Math.max(prior.score,entry.score);prior.site|=entry.site}
      else row.journal.push(entry);
    }
    const deleted=new Set([...row.album.deletedPhotos,...(body.album?.deletedPhotos||[])]);
    const list=[...row.album.photos,...(body.album?.photos||[])];
    row.album={...row.album,photos:[...new Map(list.map(p=>[p.id,p])).values()].filter(p=>!deleted.has(p.id)),deletedPhotos:[...deleted]};
    if(throwAfterCommit){throwAfterCommit=false;throw Error('response lost')}
    return ok({revision:row.revision,generation:row.generation});
  }
  function mini(code){
    const storage=new Map();
    return createCloud({
      login:async()=>({code}),getStorageSync:key=>structuredClone(storage.get(key)),
      setStorageSync:(key,value)=>storage.set(key,structuredClone(value)),
      cloud:{init(){},async callContainer({path,header,data}){
        const route=path.slice(shared.path.length);
        if(route==='session'){assert.equal(data.code,code);return session(identities.get(code))}
        const token=header.Authorization?.slice(7), id=sessions.get(token);
        if(!id)return reject(401,'session_revoked');
        if(route==='link/start'){
          const challengeId=id.toString(16).padStart(32,'0');
          challenges.set(challengeId,{id,code,state:'started'});
          return ok({challengeId,code});
        }
        if(route.startsWith('link/state')){
          const entry=challenges.get(new URL(path,'http://127.0.0.1').searchParams.get('challengeId'));
          return ok({state:entry.state});
        }
        if(route==='link/final'){
          const entry=challenges.get(data.challengeId);
          assert.equal(entry.id,id);assert.equal(entry.state,'web_confirmed');
          identities.set(code,entry.target);sessions.delete(token);
          return session(entry.target);
        }
        if(route==='save')return data?write(id,data):ok(user(id));
        if(route==='logout'){sessions.delete(token);return ok({})}
        throw Error(route);
      }}
    },{env:'fixture',service:'fixture'},()=>{});
  }
  async function web(route,body){
    const id=browserUser;
    let result;
    if(route==='cloud/v1/web/album'){
      if(body&&body.uid!==id)result=reject(409,'account_changed');
      else result=body?write(id,body):ok(user(id));
    }else{
      const entry=[...challenges.values()].find(row=>row.code===body.code);
      if(route.endsWith('/confirm')){entry.state='web_confirmed';entry.target=id}
      result=ok({canLink:true,target:{id},state:entry.state});
    }
    return shared.error(result.data,result.statusCode);
  }
  async function bind(client,id){
    browserUser=id;
    await client.login();
    await client.startLink();
    const input={schemaVersion:1,code:client.challenge.code};
    assert.equal((await web('link/preview',input)).target.id,id);
    await web('link/confirm',input);
    await client.linkState();
    await client.finishLink();
    assert.equal(client.snapshot.user.id,id);
  }
  const a=mini('test-A'),b=mini('test-B');
  await bind(a,1);await bind(b,2);
  browserUser=1;
  const route='cloud/v1/web/album',load=()=>web(route);
  const before=await load();
  const old={settings:{body:'nikon',lens:'640',sight:'evf'},guide:{b18:1},mountainRecords:[18],
    photos:[{id:'legacy-photo-a',key:'b18',score:86,src:'local-only'}]};
  throwAfterCommit=true;
  await assert.rejects(()=>a.importLegacy(old),/response lost/);
  await a.importLegacy(old);
  assert.equal(a.snapshot.revision,1);
  assert.equal(a.snapshot.preferences.optic,'640');
  assert.deepEqual((await load()).journal,[{bird:18,score:86,site:2}]);
  assert.equal('src' in (await load()).album.photos[0],false);
  await shared.save(web,route,load,before,{uid:1,album:{photos:[shared.photo({id:'web-photo-a',bird:19,src:'local'})]}});
  assert.equal(stale,1);
  await a.load();
  assert.ok(a.snapshot.album.photos.some(row=>row.id==='web-photo-a'));
  a.enqueue({album:{deletedPhotos:['web-photo-a']}});await a.flush();
  const state=await load();
  assert.ok(state.album.deletedPhotos.includes('web-photo-a'));
  await shared.save(web,route,load,state,{uid:1,album:{deletedPhotos:['legacy-photo-a']}});
  a.enqueue({album:{photos:[{id:'legacy-photo-a'}]}});await a.flush();
  assert.equal(a.snapshot.album.photos.length,0);
  browserUser=2;
  assert.equal((await load()).album.photos.length,0);
  await assert.rejects(()=>shared.save(web,route,load,state,{uid:1,album:{deletedPhotos:['legacy-photo-a']}}),{code:'account_changed'});
  await b.load();
  assert.deepEqual(b.snapshot.album.deletedPhotos,[]);

  a.enqueue({journal:[{bird:71,score:100,site:1}],preferences:{skin:'polar'}});
  user(1).generation=2;
  user(1).journal=[];
  await a.load();
  a.enqueue({journal:[{bird:72,score:91,site:2}]});
  await assert.rejects(()=>a.flush(),/旧轮次待同步记录已保存在本机/);
  assert.deepEqual(a.pendingPreferences(),{});
  assert.deepEqual(a.snapshot.journal,[{bird:72,score:91,site:2}]);
  await a.flush();
  assert.equal(a.snapshot.generation,2);
  assert.ok(!a.snapshot.journal.some(row=>row.bird===71));
});
