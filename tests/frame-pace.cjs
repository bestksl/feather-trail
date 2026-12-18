const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const fresh=()=>vm.runInNewContext(fs.readFileSync('web/cadence.js','utf8')+';FramePace');
for(const hz of [30,60,75,90,120,144]){
  const loop=fresh();
  loop.configure(true);
  for(const busy of [true,false]){
    const frames=[];
    loop.pause();
    for(let i=0;i<10*hz;i++){
      const now=i*1000/hz;
      if(loop.frame(now,busy,true))frames.push(now);
    }
    const rate=frames.length/10;
    assert.ok(Math.abs(rate-Math.min(hz,busy?60:30))<.2,'pacing at '+hz+' Hz: '+rate);
    if(hz>=60)assert.equal(loop.scale,1,'healthy rendering stays sharp');
  }
}
const pace=fresh();
pace.configure(true);
let now=0;
const run=(count,ms,active,stable=true)=>{
  let changes=0;
  for(let i=0;i<count;i++){
    now+=ms;
    if(pace.frame(now,active,stable)&&pace.changed)changes++;
  }
  return changes;
};
assert.equal(run(400,33,true,false),0);
assert.equal(run(300,40,false),0);
assert.equal(run(3,40,true),0);
assert.equal(run(140,34,true),2);
assert.equal(pace.scale,.7);
pace.pause();now+=10000;
assert.equal(run(20,17,true),0);
assert.equal(run(30,17,true),0,'do not bounce on a short recovery');
assert.equal(run(1200,1000/60,true),2);assert.equal(pace.scale,1);
assert.equal(run(90,34,true),1);
pace.configure(true,true);
assert.equal(pace.scale,1);
assert.equal(run(140,34,true),2);assert.equal(pace.scale,.8);
assert.equal(run(1800,1000/75,true),2);assert.equal(pace.scale,1);
pace.configure(false);
assert.equal(run(500,50,true),0);assert.equal(pace.scale,1);
console.log('PASS display cadence, slow-frame response, idle, shutter, recovery and manual high quality');
