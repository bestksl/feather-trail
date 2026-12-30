'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
let player='',now=1780000000000,offline=false,storageOK=true;
const state=new Map(),data={getItem:k=>state.get(k),removeItem:k=>state.delete(k),setItem:(k,v)=>{if(!storageOK)throw Error('no space');state.set(k,v)}};
const fallback=new Map(),session={getItem:k=>fallback.get(k),removeItem:k=>fallback.delete(k),setItem:(k,v)=>fallback.set(k,v)};
const FieldAccount={key:k=>player+k,user:null};
const scope={FieldAccount,Date:{now:()=>now},localStorage:data,sessionStorage:session};
scope.window=scope;
const load=()=>vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web/forestpass.js'),'utf8')+';ForestPass',{...scope});
const pass=load();
const near=pass.reserve([{x:-45,z:42},{x:2,z:-1},{x:10000,z:-10000}],.25);
assert.ok(near(-45,54)&&near(-57,42)&&!near(-57.01,42)&&!near(15,0)&&near(9999,-10011)&&!near(0,400));
for(const fps of [15,30,60,120,144]){
  const dt=1/fps,f={over:0,peak:0};
  const tick=(k=50,q=1,m=true,d=.7)=>pass.tick(f,dt,q,k,d,m);
  for(const restore of [()=>tick(30),()=>tick(51,0),()=>tick(99,2,false),()=>tick(35,2,true,0)]){
    for(let i=0;i<4*fps-1;i++)assert.equal(tick(),false);
    assert.equal(restore(),false);
    assert.equal(f.over,0);
  }
  for(let i=0;i<4*fps-1;i++)assert.equal(tick(i<fps?38:55,i%2?1:2),false);
  assert.ok(tick());assert.equal(f.peak,55);
}
const issued=pass.sign().signed;
now+=4500;
let p=pass.intercept(1,79);
assert.equal(pass.left(p),86400000);assert.equal(pass.label(pass.left(p)),'24:00:00');
now+=987;
assert.equal(pass.intercept(2,46).stop,p.stop);
assert.equal(pass.sign().signed,issued);
assert.equal(load().read().stop,p.stop);
player='other:';
assert.equal(pass.read().signed,0);
storageOK=false;
pass.sign();pass.intercept(2,51);
assert.equal(load().read().stop,now);
storageOK=true;player='';now=p.stop+86400000-1;
assert.equal(pass.label(pass.left(pass.read())),'00:00:01');
now++;assert.equal(pass.left(pass.read()),0);

(async()=>{
  player='user:';FieldAccount.user={id:42,roadPermit:1};
  const server={version:1,uid:42,stop:0,signed:0,until:0};
  FieldAccount.driving=async(action,prior,delayed)=>{
    if(offline)throw Error('offline');
    if(action==='sign')server.signed||=now+500;
    if(action==='stop'&&prior===server.stop){
      server.stop=delayed||now+500;server.until=server.stop+pass.day;
    }
    return {...server,now:now+500};
  };
  assert.equal(pass.sign().signed,0);
  await pass.sync('sign');
  assert.equal(pass.read().signed,now+500);
  now+=5000;offline=true;
  const stopped=pass.intercept(2,53);
  assert.ok(stopped.pending);
  await new Promise(setImmediate);
  now+=98765;offline=false;
  const restart=load(),r=await restart.sync();
  assert.ok(!r.pending);
  assert.equal(server.stop,stopped.stop);
  assert.equal(restart.left(r),pass.day-98765);
  state.clear();
  const other=load();
  assert.equal((await other.sync()).stop,stopped.stop);
  assert.equal(other.left(other.read()),pass.day-98765);
  console.log('PASS driving pledge, local fallback, receipt isolation, server reconciliation, 15–144 Hz warnings, expiration and offline retry');
})().catch(e=>{console.error(e);process.exitCode=1});
