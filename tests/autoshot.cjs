'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
// A press may save several JPEGs asynchronously. Only skip redundant writes
// once all site lists and their collection markers have reached storage.
{
  const source=fs.readFileSync(require.resolve('../web/game.js'),'utf8');
  const lakeRecords=new Set([6]),mountainRecords=new Set(),islandRecords=new Set();
  const writes=[],press={};
  let fail=false;
  const persist=vm.runInNewContext(source.slice(source.indexOf('function persistSites('),
    source.indexOf('const recorded='))+'\npersistSites',{
    lakeRecords,mountainRecords,islandRecords,db:{collection:3},
    store:{set(key,value){writes.push([key,value]);return !(fail&&key==='lakeBirds')}}
  });
  for(let i=0;i<15;i++)persist(press);
  assert.equal(writes.length,6);
  assert.deepEqual(writes.slice(0,2),[['lakeBirds','6'],['lakeBirdsCollection','3']]);
  lakeRecords.add(27);fail=true;persist(press);
  fail=false;persist(press);persist(press);
  assert.equal(writes.length,18);
  assert.deepEqual(writes[12],['lakeBirds','6,27']);
  persist({});lakeRecords.clear();persist();
  assert.equal(writes.length,30);
  assert.deepEqual(writes[24],['lakeBirds','']);
}
const label={},button={querySelector:()=>label,setAttribute(k,v){this[k]=v}};
let now=0,saved=0;
const store=new Map();
let finishSwap,power;
const nodes={packReadout:{classList:{toggle(k,v){nodes.packReadout[k]=v}}}};
const env={matchMedia:()=>({matches:false}),
  sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  setAutoPan(active){env.pan=active},ready:true,dialog:{open:false},
  document:{getElementById:()=>button,createElement:()=>({setAttribute(){}})},
  camera:{classList:{contains:()=>false,toggle(){}},dataset:{},style:{setProperty(){}},append(){}},
  FieldAccount:{key:k=>k},$:id=>id==='kitInventory'?null:nodes[id]??={append(){},parentNode:{firstElementChild:{}}},
  setTimeout:f=>finishSwap=f,clearTimeout:()=>{finishSwap=null},
  performance:{now:()=>now},lock:0,hold:true,travel:null,shooting:false,driveFull:()=>false,
  lastCapture:-Infinity,CameraKit:{drive:{interval:200}},Pursuit:{bursting:false},toast(){},
  async shoot(){assert.ok(power.spend());env.lastCapture=now;saved++;return true}
};
function load(){
  const src=['power','autoshot'].map(k=>fs.readFileSync(require.resolve('../web/'+k+'.js'),'utf8')).join('\n');
  const result=vm.runInNewContext('(()=>{'+src+'\nreturn {AutoShot,CameraPower}})()',env);
  power=result.CameraPower;power.init(result.AutoShot.paint);
  return result.AutoShot;
}
// Simulate a fast camera to distinguish the drive interval from save time.
function checkDrive(flight,interval){
  let time=0;
  const exposures=[];
  const drive={
    ...env,CameraKit:{drive:{interval}},lens(){},driveFull:()=>drive.shooting,CameraPower:{canShoot:()=>true},performance:{now:()=>time},
    shoot(){exposures.push(time);drive.lastCapture=time}
  };
  const pursuit=vm.runInNewContext(fs.readFileSync(require.resolve('../web/pursuit.js'),'utf8')+'\nPursuit',drive);
  pursuit.observe(flight);
  pursuit.press(5);
  assert.deepEqual(exposures,[0]);
  time=interval-1;pursuit.repeat();assert.equal(exposures.length,1);
  time++;pursuit.repeat();
  pursuit.release(6); // lifting the steering thumb must not cancel the shutter
  time+=interval;pursuit.repeat();
  assert.deepEqual(exposures,[0,interval,2*interval]);
  pursuit.release(5);
  time+=interval;pursuit.repeat();assert.equal(exposures.length,3);
  drive.shooting=true;pursuit.press(7);pursuit.release(7);
  drive.shooting=false;pursuit.repeat();assert.equal(exposures.length,3);
  pursuit.press(8);pursuit.release(8);
  assert.equal(exposures.length,4);
  // One rejected crop must not terminate a held shutter or count as a JPEG.
  const shoot=drive.shoot;
  drive.shoot=()=>undefined;
  pursuit.press(9);assert.ok(pursuit.bursting);assert.equal(pursuit.frames,0);
  drive.shoot=shoot;time+=interval;pursuit.repeat();
  assert.equal(pursuit.frames,1);
  time+=interval;drive.shoot=()=>undefined;pursuit.repeat();
  assert.equal(pursuit.frames,1);assert.ok(pursuit.bursting);
  drive.shoot=shoot;time+=interval;pursuit.repeat();
  assert.equal(pursuit.frames,2);assert.equal(exposures.length,6);
  pursuit.release(9);time+=interval;pursuit.repeat();
  assert.equal(pursuit.frames,0);assert.equal(exposures.length,6);
}
for(const interval of [50,1000/17,1000/15,1000/12,100,125,1000/6,250,1000/3])for(const flight of [false,true])checkDrive(flight,interval);
// Desktop taps, held presses during lift, and uninterrupted flight cadence.
for(const source of ['key','mouse'])for(const flight of [false,true]){
  let time=0;
  const shots=[],second=flight?50:135;
  const drive={...env,travel:{},CameraKit:{drive:{interval:50}},lens(){},
    performance:{now:()=>time},CameraPower:{canShoot:()=>true},
    shoot(){shots.push(time);drive.lastCapture=time}};
  const pursuit=vm.runInNewContext(fs.readFileSync(require.resolve('../web/pursuit.js'),'utf8')+'\nPursuit',drive);
  pursuit.press(source);
  assert.deepEqual(shots,[]);
  pursuit.observe(flight);
  drive.travel=null;pursuit.repeat();
  time=second-1;pursuit.repeat();assert.deepEqual(shots,[0]);
  time=second;pursuit.repeat();
  time+=50;pursuit.repeat();
  pursuit.release(source);time+=50;pursuit.repeat();
  assert.deepEqual(shots,[0,second,second+50]);
}
// At 30/60/120 Hz, a fractional frame deadline must not drift by a
// full display frame on every exposure. A slow disk must not queue a burst.
for(const hz of [30,60,120]){
  let t=0,full=false;
  const shots=[],period=1000/6;
  const drive={...env,CameraKit:{drive:{interval:period}},driveFull:()=>full,
    performance:{now:()=>t},CameraPower:{canShoot:()=>true},
    shoot(auto,continuous){assert.equal(continuous,!!shots.length);shots.push(t);drive.lastCapture=t}};
  const pursuit=vm.runInNewContext(fs.readFileSync(require.resolve('../web/pursuit.js'),'utf8')+'\nPursuit',drive);
  pursuit.press('held');
  for(let i=1;i<hz*3;i++){t=i*1000/hz+(i%2?1:-1);pursuit.repeat()}
  assert.equal(shots.length,18);
  full=true;t+=800;pursuit.repeat();assert.equal(shots.length,18);
  full=false;pursuit.repeat();t+=50;pursuit.repeat();assert.equal(shots.length,19);
  pursuit.release('held');t+=500;pursuit.repeat();assert.equal(shots.length,19);
}
console.log('PASS immediate manual shutter, even drive cadence and release');
let auto=load();
async function frame(ms=350){now+=ms;auto.update();await new Promise(setImmediate)}
(async()=>{
  await frame();
  assert.equal(saved,0);
  auto.toggle();
  assert.equal(env.pan,true);
  for(const field of ['travel','shooting']){
    env[field]=true;await frame();env[field]=null;
  }
  env.Pursuit.bursting=true;await frame();env.Pursuit.bursting=false;
  env.hold=false;await frame();env.hold=true;
  env.lock=null;await frame();
  assert.equal(saved,0);
  env.lock=0;
  // Explicit manual takeover during AF suppresses the remaining automatic
  // shots on the same lock. The next new subject starts a fresh sequence.
  auto.manual(env.lock);
  await frame();await frame();assert.equal(saved,0);
  env.lock=1;
  await frame();assert.equal(saved,1);
  await frame(199);assert.equal(saved,1);
  await frame(1);assert.equal(saved,2);
  for(let i=0;i<8;i++)await frame();
  assert.equal(saved,3);
  env.lock=null;await frame();env.lock=1;await frame();
  assert.equal(saved,3,'brief loss must not restart a burst');
  env.lock=null;await frame();env.lock=1;await frame(680);
  assert.equal(saved,4);
  env.hold=false;await frame();env.hold=true;
  assert.equal(label.textContent,'自动 · 196');
  auto.toggle();assert.equal(label.textContent,'自动拍摄');
  auto.toggle();assert.equal(label.textContent,'自动 · 196');
  auto.suspend(true);await frame();assert.equal(env.pan,false);
  auto.suspend(false);assert.equal(label.textContent,'自动 · 196');
  power.change();assert.equal(finishSwap,undefined,'no premature replacement');
  for(let i=1;i<=70;i++){
    env.lock=i;
    for(let j=0;j<3;j++)await frame();
  }
  assert.equal(saved,200,'stop mid burst');
  assert.equal(button['aria-pressed'],'false');
  assert.equal(env.pan,false);
  auto.toggle();await frame();
  assert.equal(label.textContent,'电量耗尽');
  assert.equal(saved,200);
  auto=load();auto.toggle();await frame();
  assert.equal(auto.active,false,'reloading cannot refill an exhausted pack');
  power.change();assert.equal(power.spend(),false);finishSwap();
  assert.equal(power.left,200);
  assert.equal(power.summary().card,200);
  auto.toggle();
  for(let i=0;i<85;i++){
    env.lock=i;
    for(let j=0;j<3;j++)await frame();
  }
  assert.equal(saved,400);
  assert.equal(nodes.packReadout.low,true);
  assert.match(nodes.packReadout.textContent,/2\/2  0% · 卡已满/);
  assert.equal(power.summary().card,0);
  assert.equal(power.summary().total,0);
  assert.equal(button['aria-pressed'],'false');
  finishSwap=null;power.change();assert.equal(finishSwap,null);
  auto=load();assert.equal(power.spend(),false);
  auto.endOuting();auto.toggle();
  assert.equal(power.summary().total,400);assert.equal(power.summary().card,400);
  let finish;
  env.shoot=()=>{power.spend();return new Promise(resolve=>{finish=resolve})};
  await frame();
  const original=finish;await frame();assert.equal(finish,original);
  auto.toggle();auto.toggle();await frame();assert.equal(finish,original);
  finish(true);await new Promise(setImmediate);
  assert.equal(label.textContent,'自动 · 199','in-flight exposure consumes only one shot');
  await frame();auto.toggle();finish(true);await new Promise(setImmediate);
  auto=load();auto.toggle();assert.equal(label.textContent,'自动 · 198');
  await frame();auto.endOuting();auto.toggle();finish(true);await new Promise(setImmediate);
  assert.equal(label.textContent,'自动 · 200','old outing must not charge new outing');
  env.shoot=async()=>undefined;await frame();assert.equal(label.textContent,'自动 · 200');
  env.shoot=async()=>false;await frame();
  assert.equal(button['aria-pressed'],'false','stop on storage error');
  assert.equal(env.pan,false);
  // All three exposures can start while the first JPEG is still pending.
  // A new lock waits for these saves to drain and never shoots after lowering.
  auto.endOuting();auto.toggle();
  const queue=[],modes=[],sequences=[];
  env.driveFull=()=>queue.length>=3;
  env.CameraKit.drive.interval=100;
  env.shoot=(automatic,continuous,sequence)=>{
    assert.equal(automatic,true);
    assert.ok(sequence);
    sequences.push(sequence);
    modes.push(continuous);
    env.lastCapture=now;env.shooting=true;
    return new Promise(resolve=>queue.push(resolve));
  };
  await frame();await frame(99);assert.equal(queue.length,1);
  await frame(1);await frame(100);await frame(100);
  assert.deepEqual(modes,[false,true,true]);
  assert.equal(new Set(sequences).size,1,'one album group during delayed saves');
  queue.shift()(true);await frame(100);
  assert.equal(modes.length,3,'no fourth exposure even with a free slot');
  env.lock++;await frame();
  assert.equal(modes.length,3,'no overlapping subject changes');
  env.hold=false;env.shooting=false;
  for(const finish of queue.splice(0))finish(true);
  await frame();await frame();assert.equal(modes.length,3);
  env.hold=true;await frame();assert.deepEqual(modes,[false,true,true,false]);
  assert.notEqual(sequences[3],sequences[0],'fresh group after lowering');
  queue.shift()(true);
  console.log('PASS automatic shutter, focus loss, two batteries, reload and mid-burst cutoff');
})().catch(e=>{console.error(e);process.exitCode=1});
