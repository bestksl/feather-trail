// Local geometry checks. No DOM, network API or render context required.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),THREE=require('../web/three.js');
const source=fs.readFileSync(path.join(__dirname,'../web/vehiclemodel.js'),'utf8');
const VehicleModel=vm.runInNewContext(source+'\nVehicleModel',{THREE});
const EPS=.003;
const assertInside=(n,bound)=>assert.ok(Math.abs(n)<bound+EPS,n+' outside +/-'+bound);
for(const [kind,capacity] of [['bike',2],['trike',3],['jeep',4]]){
  const spec=VehicleModel.specs[kind];
  assert.equal(spec.seats.length,capacity);
  const car=VehicleModel.create(kind),red=VehicleModel.create(kind,1),second=VehicleModel.create(kind);
  const hull=car.getObjectByName('Coachwork'),wheels=car.getObjectByName('Tyres');
  for(const [x,y,z] of spec.seats){
    assertInside(x,spec.width/2);assertInside(z,spec.length/2);
    assert.ok(y>.5&&y<spec.height);
  }
  assert.ok(car.isGroup&&wheels.isInstancedMesh);
  assert.equal(wheels.count,capacity);
  assert.equal(car.children.length,3);
  const box=new THREE.Box3().setFromObject(hull).expandByObject(wheels);
  for(const p of [box.min,box.max]){
    assertInside(p.x,spec.width/2);assertInside(p.z,spec.length/2);assertInside(p.y,spec.height);
  }
  assertInside(box.min.y,.002);
  assert.notStrictEqual(hull.geometry,second.getObjectByName('Coachwork').geometry);
  assert.notDeepEqual(hull.geometry.attributes.color.array,red.getObjectByName('Coachwork').geometry.attributes.color.array);
  assert.deepEqual(hull.geometry.attributes.color.array,second.getObjectByName('Coachwork').geometry.attributes.color.array);
  const original=Array.from(wheels.instanceMatrix.array);
  car.userData.roll(.312);
  assert.notDeepEqual(Array.from(wheels.instanceMatrix.array),original);
  assert.deepEqual(Array.from(second.getObjectByName('Tyres').instanceMatrix.array),original);
  car.userData.roll(-.312);
  assert.deepEqual(Array.from(wheels.instanceMatrix.array),original);
  let tris=0,bytes=0,freed=0;
  for(const mesh of car.children){
    const geo=mesh.geometry;
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
    tris+=geo.index.count*(mesh.count||1)/3;
    for(const attr of [...Object.values(geo.attributes),geo.index])bytes+=attr.array.byteLength;
    geo.addEventListener('dispose',()=>freed++);
  }
  car.userData.dispose();red.userData.dispose();second.userData.dispose();
  assert.equal(freed,3);
  assert.ok(tris<14000&&bytes<400*1024);
  console.log(kind,capacity+' seats, '+tris+' triangles, '+Math.ceil(bytes/1024)+' KiB');
}
assert.ok(VehicleModel.specs.bike.length<=1.8);
assert.throws(()=>VehicleModel.create('toString'),/Unknown vehicle/);
