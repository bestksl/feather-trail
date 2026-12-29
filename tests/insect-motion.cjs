'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const THREE=require('../web/three.js');
const source=['insects','macrodata','microflight','insectmotion'].map(n=>fs.readFileSync(path.join(__dirname,'../web/'+n+'.js'),'utf8')).join('\n');
// Texture brushes are irrelevant to motion. Keep the real geometry, wing
// joints and leg mesh so that anatomy changes cannot silently break the gait.
const document={createElement(){
  return {getContext(){return new Proxy({
    canvas:this,getImageData:()=>({data:[]}),
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})
  },{get:(o,k)=>o[k]??(()=>{})})}};
}};
const {Insects,MacroField,MicroFlight,InsectMotion}=vm.runInNewContext(
  source+'\n;({Insects,MacroField,MicroFlight,InsectMotion})',{THREE,document,Path2D:class{}});
function spot(id,real=false){
  const foot=new THREE.Vector3(-71,180,27);
  const bug=real?Insects.create(id):{root:new THREE.Group(),tick(){}};
  const contact={position:new THREE.Vector3(),material:{}};
  return {id,foot,bug,contact,start:null};
}
const {tick}=InsectMotion;
assert.equal(MacroField.species.length,48);
assert.equal(MacroField.routes.length,9);
for(const ids of MacroField.routes)assert.equal(new Set(ids).size,10);
for(const {id,sites,size} of MacroField.species){
  assert(sites[0]>0&&size>0,'requires hidden woods card '+id);
  const bug=Insects.create(id,false);
  assert(!bug.detailed);
  const s={id,bug,foot:new THREE.Vector3(),contact:{position:new THREE.Vector3(),material:{}}};
  tick(s,0,false);
  const root=bug.root.matrixWorld.clone(),eye=bug.eye.clone(),base=new Set();
  bug.root.traverse(o=>{if(o.isMesh)base.add(o.geometry)});
  bug.refine();tick(s,0,true);
  assert(bug.detailed&&root.equals(bug.root.matrixWorld)&&eye.equals(bug.eye),'detail shifted pose '+id);
  const after=new Set();
  bug.root.traverse(o=>{
    if(!o.isMesh)return;
    const pos=o.geometry.attributes.position.array;
    assert(pos.every(Number.isFinite),'invalid vertex on '+id);
    after.add(o.geometry);
  });
  assert(after.size>base.size&&[...base].every(g=>after.has(g)),'detail replaced body '+id);
  bug.refine();
  let count=0;
  bug.root.traverse(o=>{if(o.isMesh&&!after.has(o.geometry))count++});
  assert.equal(count,0,'detail attached twice');
  bug.dispose();
}
const actors=MacroField.species.map(({id})=>spot(id));
const flights=actors.map(()=>0);
for(let i=0;i<3200;i++){
  for(const s of actors){
    const old=s.start;
    tick(s,i/10,false);
    if(old==null&&s.start!=null)flights[s.id]++;
    const delta=s.bug.root.position.clone().sub(s.foot);
    assert(delta.y>=0&&delta.y<330&&Math.hypot(delta.x,delta.z)<360);
    if(s.airborne)assert((s.flight>0||s.phase==='起飞')&&s.phase!=='停栖',s.id+' '+s.phase);
    assert(s.contact.material.opacity>=0&&s.contact.material.opacity<=1);
  }
  for(const ids of MacroField.routes){
    assert(ids.filter(id=>actors[id].airborne).length<=1,'natural departures overlap at '+i/10);
  }
}
for(const id of [0,9,10,11,17])assert.equal(flights[id],0);
for(const id of [1,2,3,4,5,6,7,14,15,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,42,43,45,46])
  assert(flights[id]>=3);
for(const id of [0,9,10,11,17]){
  const s=spot(id,true),root=s.bug.root;
  const legs=root.children[0].children[1].children[0].geometry.attributes.position;
  const original=legs.array.slice();
  tick(s,0,false);
  const origin=root.position.clone();
  let moved=false;
  for(let i=1;i<125;i++){
    tick(s,i*.1,false);
    assert(!s.airborne);
    assert(Math.abs(s.contact.position.x-root.position.x)<.001);
    if(s.phase==='爬行'){
      moved=true;
      assert(root.position.distanceTo(origin)>0);
      assert(legs.array.some((x,j)=>x!==original[j]),'sliding on rigid legs');
    }
  }
  assert(moved);
  assert.deepEqual(legs.array,original,'feet must return to rest without accumulated error');
  assert(root.position.distanceTo(origin)<1e-6);
  s.bug.dispose();
}
// Switching lenses at the same instant may not move, turn or land a subject.
for(const {id} of MacroField.species){
  const s=spot(id);
  tick(s,0,false);
  for(const t of [3.1,10.9,30.5,39.8]){
    tick(s,t,false);
    const p=s.bug.root.matrixWorld.clone();
    tick(s,t,true);
    assert(p.equals(s.bug.root.matrixWorld));
  }
}
// A culled patch may recreate its mesh. The original timing and flight
// radius belong to the location, while the new animal owns its new legs.
{
  const s=spot(3),point=s.point={};
  s.bug.root.rotation.y=-.27;
  tick(s,0,false);tick(s,12.1,false);
  assert(s.airborne);
  const reloaded={...spot(3),point,depart:s.depart,start:s.start};
  tick(reloaded,12.1,true);
  assert(s.bug.root.matrixWorld.equals(reloaded.bug.root.matrixWorld));
}
// Slower close walking keeps the insect near the focused region.
{
  const field=spot(0),close=spot(0);
  for(const s of [field,close]){tick(s,0,false);tick(s,1.7,false)}
  const start=field.bug.root.position.clone();
  tick(field,2.4,false);tick(close,2.4,true);
  assert(close.bug.root.position.distanceTo(start)<field.bug.root.position.distanceTo(start)*.1);
}
// Close approaches still trigger the original species-specific flight
// including for insects that normally crawl. Repeated samples are stable.
for(const id of [0,3,6,9]){
  const s=spot(id);
  tick(s,0,true);
  s.start=.2;
  for(const dt of [0,.1,1.5,2.7,4.5]){
    const pose=MicroFlight.pose(id,dt);
    tick(s,s.start+dt,true);
    const p=s.bug.root.position.clone().sub(s.foot);
    assert(p.distanceTo(new THREE.Vector3(pose.x,pose.y,pose.z))<1e-7);
    assert.equal(s.phase,pose.stage);
    assert(Math.abs(s.flight-pose.beat)<1e-8);
  }
  tick(s,8,true);assert.equal(s.start,null);assert.equal(s.flight,0);
  assert.equal(s.contact.material.opacity,1);
}
console.log('PASS insect motion: all 9 habitats, 48 species, staggered flights, walking legs, lens continuity and manual takeoff');
