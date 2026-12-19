'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const storage=require('../src/storage.js');
const createAssets=require('../src/assets.js');
const room=require('../src/room.js');

test('不依赖微信或浏览器解码，360 种鸟的对焦轮廓逐字节一致',()=>{
  const decode=require('../src/base64.js');
  const {af}=require('../../dist/wechat/data.js');
  assert.equal(Object.keys(af).length,360);
  for(const s of Object.values(af)){
    const raw=Buffer.from(s,'base64');
    assert.equal(decode(s),raw.toString('latin1'));
    assert.equal(raw.reduce((sum,x)=>sum+x,0),96*96);
  }
  for(const n of [0,1,2,3,4095,4096,4097,65538]){
    const raw=Buffer.alloc(n);
    for(let i=0;i<n;i++)raw[i]=i%256;
    const s=raw.toString('base64');
    assert.equal(decode(s),raw.toString('latin1'));
    assert.equal(decode(' '+s.replace(/=+$/,'')+'\n'),raw.toString('latin1'));
  }
  for(const s of ['A','A===','b=Z4','山'])assert.throws(()=>decode(s));
});

function phone(){
  const disk=new Map(),store=new Map();
  return {
    disk,store,env:{USER_DATA_PATH:'wxfile://usr'},
    getStorageSync:k=>structuredClone(store.get(k)),
    setStorageSync:(k,v)=>store.set(k,structuredClone(v)),
    getFileSystemManager:()=>({
      copyFileSync(a,b){if(!a)throw Error('missing');disk.set(b,a)},
      unlinkSync:k=>disk.delete(k)
    })
  };
}
test('微信档案在重启、换机身、相册滚动以及删照片后保持独立',()=>{
  const wx=phone();
  wx.store.set('xy:body','old');
  const a=storage(wx,2);
  a.settings({body:'nikon'});
  a.record({key:'b0'},'a');
  a.record({key:'i0'},'b');
  a.record({key:'b0'},'c');
  const b=storage(wx,2);
  assert.deepEqual(b.state.guide,{b0:2,i0:1});
  assert.deepEqual(Array.from(wx.disk.values()),['b','c']);
  b.erase(b.state.photos[0].id);
  assert.deepEqual(Array.from(wx.disk.values()),['b']);
  assert.deepEqual(storage(wx).state.guide,{b0:2,i0:1});
  assert.equal(storage(wx).state.settings.body,'nikon');
  assert.equal(wx.store.get('xy:body'),'old');
});
test('相册空间不足时保留旧照片，索引写入失败可以回滚',()=>{
  const wx=phone();
  const a=storage(wx,1);
  a.record({key:'b2'},'old');
  const fs=wx.getFileSystemManager;
  wx.getFileSystemManager=()=>({...fs(),copyFileSync(){throw Error('quota')}});
  assert.equal(storage(wx,1).record({key:'i3'},'new'),false);
  assert.deepEqual(storage(wx).state.guide,{b2:1,i3:1});
  wx.getFileSystemManager=fs;
  const b=storage(wx,1);
  wx.setStorageSync=()=>{throw Error('quota')};
  assert.throws(()=>b.record({key:'b1'},'new'),/quota/);
  assert.deepEqual(Array.from(wx.disk.values()),['old']);
  assert.deepEqual(b.state.guide,{b2:1,i3:1});
  assert.equal(storage(wx).state.photos[0].key,'b2');
});
test('同一分包的并发请求只加载一次，失败后可以重试',async()=>{
  let calls=0;
  const a=createAssets({loadSubpackage({success,fail}){++calls===1?fail():success()}},{});
  const results=await Promise.allSettled([a.ready(['birds/0.webp']),a.ready(['birds/1.webp'])]);
  assert(results.every(r=>r.status==='rejected'));
  assert.equal(calls,1);
  await a.ready(['birds/2.webp','birds/3.webp','night.webp']);
  await a.ready(['birds/4.webp']);
  assert.equal(calls,2);
  assert.throws(()=>a.path('missing'),/找不到/);
});
test('分包无回调时可重新加载，旧回调不会干扰重试',async()=>{
  const callbacks=[];
  const a=createAssets({loadSubpackage(o){callbacks.push(o)}},{},20);
  await assert.rejects(a.ready(['forest/a.bin']),/超时/);
  const retry=a.ready(['forest/a.bin']);
  callbacks[0].fail();callbacks[1].success();
  await retry;await a.ready(['forest/a.bin']);
  assert.equal(callbacks.length,2);
});
test('点云数据缺失时不把截断的文件交给 GPU',async()=>{
  const wx={loadSubpackage:({success})=>success(),getFileSystemManager:()=>({readFileSync:()=>new ArrayBuffer(16)})};
  const a=createAssets(wx,{'grove.gs':'p/a.bin','grove2.gs':'p/b.bin'});
  assert.equal((await a.forest(2)).length,32);
  await assert.rejects(a.forest(3),/不完整/);
});
test('默认不联网，主动加入后只发游戏消息，忽略离房后的过期事件',()=>{
  const packets=[],handlers={};
  let connections=0;
  const wx={connectSocket(){
    connections++;
    return {onOpen:f=>handlers.open=f,onError:f=>handlers.error=f,onMessage:f=>handlers.message=f,
      onClose:f=>handlers.close=f,send:({data})=>packets.push(JSON.parse(data)),close:()=>handlers.close()};
  }};
  const empty=()=>{};
  room(wx,'',empty,empty).join({});
  const r=room(wx,'wss://room.invalid/live',empty,empty);
  assert.equal(connections,0);
  r.join({rig:1});handlers.open();
  const msg=data=>handlers.message({data:JSON.stringify(data)});
  msg({type:'welcome',id:1,roomTicks:5000});
  msg({type:'state',players:[{id:1},{id:2,x:3,z:1}],race:{phase:'running',match:4}});
  assert.equal(r.peers.length,1);
  r.step({x:1,z:3,yaw:.1,pitch:.1,phone:'hidden',photos:['hidden']},false,{},.1);
  r.shot(1);
  assert.deepEqual(packets.map(p=>p.type),['join','pose','shot']);
  assert(!JSON.stringify(packets).includes('hidden'));
  r.leave();msg({type:'welcome',id:1});
  assert.equal(r.self,null);assert.equal(r.peers.length,0);
});
test('小游戏构建产物仅使用包内资源，所有分包、图鉴和录音都能定位',()=>{
  const dir=path.resolve(__dirname,'../../dist/wechat');
  const game=require(path.join(dir,'game.json'));
  const config=require(path.join(dir,'project.config.json'));
  const {files,af}=require(path.join(dir,'data.js'));
  assert.equal(config.compileType,'game');
  assert.equal(config.setting.urlCheck,true);
  assert.equal(game.deviceOrientation,'landscape');
  assert.equal(Object.keys(af).length,360);
  assert.equal(Object.keys(files).filter(n=>/^call\d+\.m4a$/.test(n)).length,358);
  const packages=new Set(game.subpackages.map(({root,name})=>{
    assert.equal(root,name+'/');
    assert(fs.existsSync(path.join(dir,root,'game.js')));
    return name;
  }));
  for(let i=0;i<360;i++)assert(files[i+'.webp']);
  const pictures=Object.entries(files).filter(([key])=>key.endsWith('.webp'));
  assert.equal(pictures.length,415);
  assert.match(files['hengpaitou.webp'],/^hengpaitou\.jpg$/);
  for(const [key,file] of pictures){
    const header=fs.readFileSync(path.join(dir,file)).subarray(0,3).toString('hex');
    assert.match(file,/\.(png|jpg)$/,key);
    assert.equal(header,file.endsWith('.png')?'89504e':'ffd8ff',file);
    if(/^\d+\./.test(key))assert(file.endsWith('.png'),file);
  }
  for(const file of Object.values(files)){
    assert(!file.includes('..')&&!path.isAbsolute(file));
    if(file.includes('/'))assert(packages.has(file.split('/')[0]));
    assert(fs.statSync(path.join(dir,file)).size>0,file);
  }
  const sizes={};
  for(const file of fs.readdirSync(dir,{recursive:true})){
    const stat=fs.statSync(path.join(dir,file));
    if(!stat.isFile()||file.startsWith('project.'))continue;
    const group=file.includes(path.sep)?file.split(path.sep)[0]:'main';
    sizes[group]=(sizes[group]||0)+stat.size;
    assert(!/\.(pem|html|key|env)$/.test(file));
  }
  assert(Math.max(...Object.values(sizes))<=3900000);
  assert(Object.values(sizes).reduce((s,n)=>s+n,0)<=29900000);
});

test('微信相册本地文件不触发分包下载',async()=>{
  const loads=[];
  const wx={env:{USER_DATA_PATH:'userdata'},createImage:()=>({set src(v){this.onload()}}),
    loadSubpackage({name,success}){loads.push(name);success()}};
  const assets=createAssets(wx,{});
  for(const root of ['wxfile://usr','http://usr','/private/data','userdata'])
    await assets.image(root+'/wild-1-2.jpg');
  await assets.image('birds3/egret.jpg');
  assert.deepEqual(loads,['birds3']);
});
