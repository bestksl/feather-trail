// Local geometry checks. No DOM, network API or render context required.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),THREE=require('../web/three.js');
const source=fs.readFileSync(path.join(__dirname,'../web/vehiclemodel.js'),'utf8');
const VehicleModel=vm.runInNewContext(source+'\nVehicleModel',{THREE});
const EPS=.003;
const assertInside=(n,bound)=>assert.ok(Math.abs(n)<bound+EPS,n+' outside +/-'+bound);
for(const [kind,capacity] of [['bike',2],['cycle',1],['trike',3],['jeep',4]]){
  const spec=VehicleModel.specs[kind];
  assert.equal(spec.seats.length,capacity);
  const car=VehicleModel.create(kind),red=VehicleModel.create(kind,1),second=VehicleModel.create(kind);
  const hull=car.getObjectByName('Coachwork'),wheels=car.getObjectByName('Tyres');
  for(const [x,y,z] of spec.seats){
    assertInside(x,spec.width/2);assertInside(z,spec.length/2);
    assert.ok(y>.5&&y<spec.height);
  }
  assert.ok(car.isGroup&&wheels.isInstancedMesh);
  const pedals=kind==='cycle';
  assert.equal(wheels.count,pedals?2:capacity);
  assert.equal(car.children.length,pedals?4:3);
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
  if(pedals){
    const drive=car.getObjectByName('Crankset'),positions=drive.geometry.attributes.position;
    const untouched=second.getObjectByName('Crankset').geometry.attributes.position;
    const turn=2*Math.PI*.345*42/18;
    assert.equal(car.userData.pedalPhase,0);
    assert.deepEqual(positions.array,untouched.array);
    const parked=[positions.version,wheels.instanceMatrix.version];
    car.userData.roll(0);
    assert.deepEqual([positions.version,wheels.instanceMatrix.version],parked);
    // A full right/left pedal cycle including the two vertical dead centres.
    for(let i=1;i<=8;i++){
      car.userData.roll(turn/8);
      const a=i*Math.PI/4;
      assert.ok(Math.abs(Math.cos(car.userData.pedalPhase)-Math.cos(a))<1e-6);
      for(const s of [-1,1]){
        const tread=new THREE.Box3(),p=new THREE.Vector3();
        for(let j=0;j<positions.count;j++){
          p.fromBufferAttribute(positions,j);
          assertInside(p.x,spec.width/2);assert.ok(p.y>.1);
          if(s*p.x>.12)tread.expandByPoint(p);
        }
        // The tread stays level so the sole of the shoe can track it directly.
        assertInside(tread.max.y-tread.min.y-.031,0);
        tread.getCenter(p);
        assertInside(p.y-(.30-s*.165*Math.sin(a)),0);
        assertInside(p.z+s*.165*Math.cos(a),0);
      }
    }
    assert.equal(second.userData.pedalPhase,0);
  }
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
  assert.equal(freed,car.children.length);
  if(pedals)assert.ok(tris<6500&&bytes<170*1024);
  assert.ok(tris<14000&&bytes<400*1024);
  console.log(kind,capacity+' seats, '+tris+' triangles, '+Math.ceil(bytes/1024)+' KiB');
}
assert.ok(VehicleModel.specs.bike.length<=1.8);
assert.throws(()=>VehicleModel.create('toString'),/Unknown vehicle/);
