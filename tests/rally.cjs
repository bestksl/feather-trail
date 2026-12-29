'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),THREE=require('../web/three.js');
const script=name=>fs.readFileSync(__dirname+'/../web/'+name+'.js','utf8');
const SceneQuality={level:'high'};
const {R,V,P}=vm.runInNewContext(['rally','rallypaint','rallymodel','vehiclemodel'].map(script).join('\n')+
  ';({R:RallyDrive,V:VehicleModel,P:RallyPaint})',{THREE,SceneQuality});
const v=V.create('wrc'),hull=v.getObjectByName('Coachwork'),tyres=v.getObjectByName('Tyres');
assert.equal(v.children.length,3);
assert.equal(tyres.count,4);
let tris=0;
for(const m of v.children){
  tris+=m.geometry.index.count*(m.count||1)/3;
  for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
}
// The instanced wheels, contact shadows and closed painted body stay at
// three draws. Check both geometry budgets and template invalidation.
assert.ok(tris<20000);
assert.equal(v.userData.rallyFinish,'a3-pearl');
const fixtures=['a3-pearl','c3-red','yaris-blue'];
assert.deepEqual(Array.from(P.cars,c=>c.id+'-'+c.finish),fixtures);
for(const level of ['low','high']){
  SceneQuality.level=level;
  for(const c of P.cars){
    P.select(c.id);
    const car=V.create('wrc');
    assert.equal(car.userData.rallyFinish,c.id+'-'+c.finish);
    assert.equal(car.children.length,3);
    assert.equal(car.userData.low,level==='low');
    let count=0;
    for(const mesh of car.children){
      const geo=mesh.geometry;
      count+=geo.index.count*(mesh.count||1)/3;
      for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite));
    }
    const body=car.getObjectByName('Coachwork').geometry;
    body.computeBoundingBox();
    const size=body.boundingBox.getSize(new THREE.Vector3());
    assert.ok(size.x>1.8&&size.x<2&&size.y<1.74&&size.z>4&&size.z<4.19);
    assert.ok(count<(level==='low'?15500:22500),c.id+' '+level+' '+count);
    car.userData.dispose();
  }
}
P.select('a3','orange');
const custom=V.create('wrc');
assert.equal(custom.userData.rallyFinish,'a3-orange');
assert.notDeepEqual(custom.getObjectByName('Coachwork').geometry.attributes.color.array,hull.geometry.attributes.color.array);
custom.userData.dispose();
assert.equal(P.select('invalid','unknown').key,'a3-pearl');
const r=R.create();
function run(time,side,gas,dirt=false,brake=false){
  for(let t=0;t<Math.round(time*120);t++)R.tick(r,side,gas,brake,dirt,1/120);
}
run(.5,1,0);
assert.equal(r.delta,0);
let sprint=0;
while(r.speed<100/3.6&&sprint<6){run(1/120,0,1);sprint+=1/120}
assert.ok(sprint>3.45&&sprint<4.6);
assert.equal(r.gear,3);
assert.equal(R.shift(r,-1),false); // over-rev guard
run(30,0,1);
assert.equal(r.gear,6);
assert.ok(r.speed*3.6>201&&r.speed*3.6<218);
assert.ok(r.rpm<=R.limiter);
R.stop(r);
assert.equal(r.rpm,R.idle);
assert.equal(r.load,0);
run(2,0,1,true);run(.9,1,1,true);
assert.ok(r.slip>.44&&r.slip<.62);
assert.ok(r.turn>1&&r.axle<0&&r.speed>8);
v.userData.drive(r,.92);
assert.ok(Math.abs(tyres.instanceMatrix.array[2])>.01);
assert.ok(Math.abs(hull.rotation.z)>.005);
run(1,0,1);
assert.ok(Math.abs(r.slip)<.01&&Math.abs(r.turn)<.01);
run(2,.2,1);
assert.ok(Math.abs(r.slip)<.001);
run(6,0,-1);
assert.ok(r.speed<0&&r.gear===0);
run(.5,1,-1);
assert.ok(r.turn<0);
R.stop(r);
r.auto=false;
run(4,0,1);
assert.ok(r.limiting&&r.gear===1);
assert.ok(R.shift(r,1));assert.ok(!R.shift(r,1));
run(.3,0,1);assert.equal(r.gear,2);
run(2,1,0,true,true);assert.equal(r.speed,0);
R.stop(r);
r.auto=true;
// Letting go mid-pull should unload the engine, then allow a rolling
// restart or a complete coast back to idle, including automatic downshifts.
run(3.6,0,1);
const pullSpeed=r.speed,pullRPM=r.rpm;
assert.equal(r.gear,3);
run(2.5,0,0);
assert.ok(r.speed>0&&r.speed<pullSpeed&&r.rpm<pullRPM&&r.load<.001);
const rolling=r.speed;
run(1.5,0,1);
assert.ok(r.speed>rolling&&r.load>.98);
const gears=new Set();
for(let i=0;i<2500;i++){
  const before=r.speed;
  R.tick(r,0,0,false,false,1/120);
  assert.ok(r.speed<=before&&r.speed>=0);
  gears.add(r.gear);
}
assert.deepEqual([...gears],[3,2,1]);
assert.equal(r.speed,0);
assert.ok(Math.abs(r.rpm-R.idle)<1);
// W and the thumb stick ease to zero via advance(), unlike the digital
// pedal. Lifting near the shift light used to kick 4th into 5th at 132 km/h.
for(const hz of [30,60,90,120]){
  const lift=Object.assign(R.create(),{gear:4,speed:132/3.6,rpm:7050,load:1});
  let input=1;
  for(let i=0;i<2*hz;i++){
    input*=Math.exp(-18/hz);
    const n=Math.ceil(180/hz);
    for(let j=0;j<n;j++)R.tick(lift,0,input,false,false,1/(hz*n));
    assert.equal(lift.gear,4);
  }
  assert.ok(lift.rpm<6400&&lift.speed<116/3.6&&lift.load<.001);
}
R.stop(r);
for(let i=0;i<60;i++)R.follow(r,-5*(i+1)/60,.23,true,1/60);
assert.equal(r.gear,0);
assert.equal(r.speed,-5);
assert.ok(r.rpm>3000&&r.axle<0&&r.load>.45);
v.userData.drive(r,-.2);
const reverse=hull.geometry.attributes.color.array.slice(-24);
R.follow(r,-4,.19,true,1/60);
assert.ok(r.braking>.5&&r.gear===0);
R.follow(r,0,0,true,1/60);
R.follow(r,1,.19,true,1/60);
v.userData.drive(r,.1);
assert.notDeepEqual(hull.geometry.attributes.color.array.slice(-24),reverse);
assert.equal(r.gear,1);
assert.ok(r.speed>0&&r.axle>0);
for(let i=0;i<5;i++)v.userData.drive(r,0);
v.userData.dispose();
console.log('A3 / C3 / Yaris, lead car',tris,'triangles, three draws, 0–100',sprint.toFixed(2),'s, six gears, reverse, slide, recovery, brakes and manual limiter OK');
