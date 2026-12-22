'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),T=require('../web/three.js');
const src=['flight','fishing'].map(f=>fs.readFileSync(__dirname+'/../web/'+f+'.js','utf8')).join('\n');
const {Fishing,BirdFlight}=vm.runInNewContext(src+'\n;({Fishing,BirdFlight})',{THREE:T});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,2,.02,100),cam={w:960,h:480};
camera.position.set(1,1,6);camera.updateMatrixWorld();
const project=(f,t)=>f.project(t,camera,cam,240*camera.projectionMatrix.elements[5],'test');
for(const [height,dist,period] of [[1.835,2.72,13],[1.76,2.72,13],[.99,1.5,12]]){
  const f=Fishing.create(scene,0,[0,height,0],[dist,0,0],period,0);
  const at=s=>project(f,period*.625+s);
  const start=at(-2),launch=at(-.26),dive=at(-.024);
  assert.ok(start.y>launch.y&&launch.y>dive.y&&dive.x>launch.x);
  assert.ok(dive.action.pitch<-1&&dive.action.spread===0&&!dive.fish);
  assert.ok(f.ring.visible&&f.splash.visible,'bill impact before body submerges');
  assert.equal(at(.079),undefined);
  assert.ok(f.ring.visible&&f.splash.visible&&!f.beak.visible);
  assert.ok(at(.174).fish===1,'catch should already be in the bill at emergence');
  const rise=at(.25);
  assert.ok(rise.action.pitch>.7&&rise.action.spread>.8&&rise.fish&&f.beak.visible);
  assert.equal(f.beak.parent,f.mesh);
  assert.ok(BirdFlight.hit(rise,rise.left+rise.sw*rise.eye[0],rise.sy+rise.sh*rise.eye[1]));
  const bank=at(.42);
  assert.ok(bank.z>.28&&bank.action.bank<-.25&&rise.y<bank.y&&rise.x>bank.x);
  const land=at(1.62);
  assert.ok(land.fish&&Math.abs(land.y-start.y)<1e-6&&Math.abs(land.x)<1e-6);
  at(3);
  assert.ok(!f.beak.visible&&!f.ring.visible&&!f.splash.visible);
  const pos=f.mesh.geometry.attributes.position;
  for(const fps of [30,120]){
    for(let i=-fps;i<fps/4;i++)f.update(period*.625+i/fps);
    const sample=at(.25);
    assert.deepEqual(sample.eye,rise.eye);
    assert.equal(sample.y,rise.y);
  }
  const before=pos.version;
  f.update(1,{position:{x:500,z:200}});
  assert.equal(pos.version,before);
  assert.ok(project(f,1)&&pos.version>before);
  f.hide();assert.ok(!f.mesh.visible&&!f.beak.visible&&!f.splash.visible);
}
for(const id of [6,29]){
  const f=Fishing.create(scene,id,[0,.24,0],[2,0,0],17,5);
  const at=s=>project(f,17*.51-5+s);
  const walking=at(-2),strike=at(.04),lift=at(.26);
  assert.ok(walking.x<strike.x&&strike.y===walking.y);
  assert.ok(strike.action.strike>.98&&strike.sh<walking.sh*.8);
  assert.ok(lift.fish&&f.beak.visible&&f.ring.visible);
  assert.ok(!at(1.45).fish);
  let prev=at(1.5);
  for(let i=151;i<830;i++){
    const b=at(i/100);
    const forward=(b.x-prev.x)*Math.cos(b.action.heading)+(b.z-prev.z)*Math.sin(b.action.heading);
    assert.ok(forward>=-1e-6&&!b.flight,'wader walked backwards');
    prev=b;
  }
  assert.ok(Math.abs(prev.x-at(-8).x)<1e-6);
}
console.log('Fishing motion, splash, eye projection, replay cadence and wading passed.');
