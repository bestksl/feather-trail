'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../src/update.js'),'utf8');
function host(storage=new Map(),legacy=false){
  const events={},messages=[],timers=new Map();
  let hidden=false,count=0,exit=false;
  const wx={
    setStorageSync:(k,v)=>storage.set(k,v),getStorageSync:k=>storage.get(k),
    showToast:o=>messages.push(o.title),showModal:o=>{messages.push(o.title);events.confirm=()=>o.success({confirm:true})},
    exitMiniProgram:()=>exit=true,
    getUpdateManager:legacy?undefined:()=>({
      onCheckForUpdate:fn=>events.check=fn,onUpdateReady:fn=>events.ready=fn,onUpdateFailed:fn=>events.fail=fn,applyUpdate:()=>count++
    })
  };
  const api=vm.runInNewContext(source.slice(0,source.indexOf('const updates='))+'watchVersion(wx,"0.2.7",hidden,()=>{})',{
    wx,hidden:()=>hidden,clearTimeout:fn=>timers.delete(fn),setTimeout:(fn,n)=>{timers.set(fn,n);return fn}
  });
  return {api,events,messages,hide:v=>{hidden=v;if(!v)api.foreground()},tick:()=>{for(const f of [...timers.keys()]){timers.delete(f);f()}},count:()=>count,exit:()=>exit};
}
test('download can finish offscreen, mandatory apply runs only once on return',()=>{
  const h=host();h.events.check({hasUpdate:true});h.tick();assert.equal(h.count(),0);
  h.hide(true);h.events.ready();h.tick();assert.equal(h.count(),0);
  h.hide(false);h.events.ready();assert(h.api.locked);h.tick();h.events.ready();h.hide(false);
  assert.equal(h.count(),1);assert.equal(h.messages.length,2);
});
test('failed download explains next step and never applies a partial package',()=>{
  const h=host();h.events.fail();h.events.fail();h.tick();
  assert.equal(h.count(),0);assert.equal(h.messages.length,1);h.events.confirm();assert(h.exit());
});
test('upgrade message appears once even on legacy game saves without a build identifier',()=>{
  const old={photos:[1],guide:{b1:1}},data=new Map([['feather-trail:wx:1',old]]);
  assert.match(host(data,true).messages[0],/0\.2\.7/);
  assert.equal(host(data,true).messages.length,0);
  assert.equal(data.get('feather-trail:wx:1'),old);
  assert.equal(host().messages.length,0);
});
test('both cameras share card and battery counters across the pack change',()=>{
  const code=fs.readFileSync(path.resolve(__dirname,'../../dist/wechat/field.js'),'utf8');
  const src=code.slice(code.indexOf('const CameraPower=')).split('})();')[0]+'})();';
  let finish;
  const power=vm.runInNewContext('let dirty=false;'+src+'CameraPower',{panel:'',ready:true,mode:'macro',autoFocusOff(){},clearTimeout(){},setTimeout:fn=>finish=fn});
  for(let i=0;i<200;i++)assert(power.spend());
  assert.equal(power.summary().card,200);assert.equal(power.left,0);assert(!power.spend());
  power.change();assert(!power.spend());finish();assert.equal(power.left,200);assert(power.summary().second);
  for(let i=0;i<200;i++)assert(power.spend());
  assert.equal(power.summary().card,0);assert.equal(power.summary().total,0);assert(!power.spend());
});
