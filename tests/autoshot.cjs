'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const label={},button={querySelector:()=>label,setAttribute(k,v){this[k]=v}};
let now=0,saved=0;
const store=new Map();
const env={
  sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  setAutoPan(active){env.pan=active},ready:true,dialog:{open:false},document:{getElementById:()=>button},camera:{classList:{contains:()=>false}},
  performance:{now:()=>now},lock:0,hold:true,travel:null,shooting:false,pendingShot:null,
  lastCapture:-Infinity,Pursuit:{bursting:false},toast(){},
  async shoot(){env.lastCapture=now;saved++;return true}
};
const load=()=>vm.runInNewContext('(()=>{'+fs.readFileSync(require.resolve('../web/autoshot.js'),'utf8')+'\nreturn AutoShot})()',env);
let auto=load();
async function frame(ms=350){now+=ms;auto.update();await new Promise(setImmediate)}
(async()=>{
  await frame();
  assert.equal(saved,0);
  auto.toggle();
  assert.equal(env.pan,true);
  for(const field of ['travel','shooting','pendingShot']){
    env[field]=true;await frame();env[field]=null;
  }
  env.Pursuit.bursting=true;await frame();env.Pursuit.bursting=false;
  env.hold=false;await frame();env.hold=true;
  env.lock=null;await frame();
  assert.equal(saved,0);
  env.lock=0;
  for(let i=0;i<8;i++)await frame();
  assert.equal(saved,3);
  env.lock=null;await frame();env.lock=0;await frame();
  assert.equal(saved,3,'brief loss must not restart a burst');
  env.lock=null;await frame();env.lock=0;await frame(680);
  assert.equal(saved,4);
  env.hold=false;await frame();env.hold=true;
  assert.equal(label.textContent,'自动 · 196');
  auto.toggle();assert.equal(label.textContent,'续拍 · 196');
  auto.toggle();assert.equal(label.textContent,'自动 · 196');
  auto.suspend(true);await frame();assert.equal(env.pan,false);
  auto.suspend(false);assert.equal(label.textContent,'自动 · 196');
  for(let i=1;i<=70;i++){
    env.lock=i;
    for(let j=0;j<3;j++)await frame();
  }
  assert.equal(saved,200);
  assert.equal(button['aria-pressed'],'false');
  assert.equal(env.pan,false);
  auto.toggle();await frame();
  assert.equal(label.textContent,'自动已满');
  assert.equal(saved,200);
  auto=load();auto.toggle();await frame();
  assert.equal(auto.active,false,'same tab reload must not refill an exhausted quota');
  auto.endOuting();auto.toggle();
  assert.equal(label.textContent,'自动 · 200');
  for(let i=0;i<67;i++){
    env.lock=i;
    for(let j=0;j<3;j++)await frame();
  }
  assert.equal(saved,400);
  assert.equal(button['aria-pressed'],'false');
  assert.equal(env.pan,false);
  auto.endOuting();auto.toggle();
  let finish;
  env.shoot=()=>new Promise(resolve=>{finish=resolve});
  await frame();
  const original=finish;await frame();assert.equal(finish,original);
  auto.toggle();auto.toggle();await frame();assert.equal(finish,original);
  finish(true);await new Promise(setImmediate);
  assert.equal(label.textContent,'自动 · 199','previous JPEG finished after restart');
  await frame();auto.toggle();finish(true);await new Promise(setImmediate);
  assert.equal(label.textContent,'续拍 · 198');
  auto=load();auto.toggle();assert.equal(label.textContent,'自动 · 198');
  await frame();auto.endOuting();auto.toggle();finish(true);await new Promise(setImmediate);
  assert.equal(label.textContent,'自动 · 200','old outing must not charge new outing');
  env.shoot=async()=>undefined;await frame();assert.equal(label.textContent,'自动 · 200');
  env.shoot=async()=>false;await frame();
  assert.equal(button['aria-pressed'],'false','stop on storage error');
  assert.equal(env.pan,false);
  auto.toggle();assert.equal(label.textContent,'自动 · 200');
  console.log('PASS automatic shutter, focus loss, 200-photo limit and in-flight restart');
})().catch(e=>{console.error(e);process.exitCode=1});
