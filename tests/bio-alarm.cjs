// Exercise the real bird clock and flight path without WebGL or a live room.
const assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const source=['catalog','trail','parkroute','wildlife'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
let seed=1388;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const w=vm.runInNewContext(source+'\nWildlife',{Math:math,Shushan:{scale:.75},TrailGS:{active:false}});
const camera=(kind,d,speed,y=.245)=>({x:-d,z:0,y:10,place:2,walked:5,
  flushRadius:9,velocityX:speed,bio:{kind,speed,y}});
const level=(id,kind,d,speed,y)=>w.alarm(id,0,0,0,camera(kind,d,speed,y));
for(const id of [7,8,80,81,109]){
  assert.equal(level(id,'duck',2,0),0);
  assert.equal(level(id,'duck',1.8,.85),1);
  assert.equal(level(id,'duck',1.8,-.85),0);
  assert.equal(level(id,'duck',.9,.3),2);
  assert.equal(level(id,'duck',3,3.4),2);
}
assert.equal(level(18,'duck',1.8,.6),2,'bank birds still wary');
assert.equal(level(7,'bird',1.8,.6),2);
assert.equal(level(7,'bird',.1,8,12),0,'high flight should not flush a swimmer');
assert.equal(level(7,'bird',4,0,1),0);
assert.equal(level(7,'bird',4,8,1),2);
assert.equal(w.alarm(7,0,0,0,{...camera('duck',1,0),place:4}),0,'mountain scale');
assert.equal(w.alarm(7,0,0,0,{...camera('duck',2,.4),bio:null,y:1.6}),2,'ordinary approach');

// Stop beside a real resting or swimming duck, then accelerate toward it.
// Flight starts at the live waterline pose, with no teleport to a waypoint.
for(const moving of [false,true]){
  w.reset(2,false);
  let t=0;
  if(moving){
    while(t<200&&w.sample(7,t).mode!=='swim')w.step(t+=.1);
    assert.ok(t<200);
    t+=.7;
  }
  const at=w.sample(7,t),craft=camera('duck',1.95,.75,at.y+.245);
  craft.x+=at.x;craft.z=at.z;
  w.step(t,null,craft);
  assert.equal(w.sample(7,t).mode,moving?'swim':'rest');
  craft.velocityX=craft.bio.speed=3;
  const before=w.sample(7,t+.03);
  w.step(t+.03,null,craft);
  const after=w.sample(7,t+.03);
  assert.equal(after.mode,'flight');
  assert.ok(Math.hypot(after.x-before.x,after.y-before.y,after.z-before.z)<1e-6);
}
console.log('PASS low wake, fast approach, altitude, map scale and continuous duck takeoff');
