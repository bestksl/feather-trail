'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const label={},button={querySelector:()=>label,setAttribute(k,v){this[k]=v}};
let now=0,saved=0;
const env={
  setAutoPan(active){env.pan=active},ready:true,dialog:{open:false},document:{getElementById:()=>button},camera:{classList:{contains:()=>false}},
  performance:{now:()=>now},lock:0,hold:true,travel:null,shooting:false,pendingShot:null,
  lastCapture:-Infinity,Pursuit:{bursting:false},toast(){},
  async shoot(){env.lastCapture=now;saved++;return true}
};
const auto=vm.runInNewContext(fs.readFileSync(require.resolve('../web/autoshot.js'),'utf8')+'\nAutoShot',env);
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
  for(let i=1;i<=70;i++){
    env.lock=i;
    for(let j=0;j<3;j++)await frame();
  }
  assert.equal(saved,200);
  assert.equal(button['aria-pressed'],'false');
  assert.equal(env.pan,false);
  auto.toggle();
  assert.equal(label.textContent,'自动 · 200');
  for(let i=0;i<67;i++){
    env.lock=i;
    for(let j=0;j<3;j++)await frame();
  }
  assert.equal(saved,400);
  assert.equal(button['aria-pressed'],'false');
  assert.equal(env.pan,false);
  auto.toggle();
  let finish;
  env.shoot=()=>new Promise(resolve=>{finish=resolve});
  await frame();
  const original=finish;await frame();assert.equal(finish,original);
  auto.toggle();auto.toggle();finish(true);await new Promise(setImmediate);
  assert.equal(label.textContent,'自动 · 200','previous JPEG finished after restart');
  env.shoot=async()=>false;await frame();
  assert.equal(button['aria-pressed'],'false','stop on storage error');
  assert.equal(env.pan,false);
  console.log('PASS automatic shutter, focus loss, 200-photo limit and in-flight restart');
})().catch(e=>{console.error(e);process.exitCode=1});
