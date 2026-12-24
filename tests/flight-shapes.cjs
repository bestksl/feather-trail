// node tests/flight-shapes.cjs — requires sharp, but no browser or WebGL context.
'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sharp=require('sharp'),THREE=require('../web/three.js');
const web=path.join(__dirname,'../web');
const source=name=>fs.readFileSync(path.join(web,name+'.js'),'utf8');
const {World,Wildlife,BirdFlight}=vm.runInNewContext(
  ['catalog','wildlife','flight','world'].map(source).join('\n')+'\n;({World,Wildlife,BirdFlight})',
  {THREE,window:{},document:{getElementById:()=>({})},matchMedia:()=>({matches:false})}
);
const originals=[...require('../art/rest-frames.json'),...require('../art/rest30-frames.json')];

function checkWader(){
  const body=new THREE.Mesh(BirdFlight.waderBody()),step=BirdFlight.waderLegs(body);
  assert.ok(!BirdFlight.egretBody(.668,.671)&&BirdFlight.egretBody(.857,.669),'crop the baked leg, keep wing tip');
  assert.ok(!BirdFlight.egretBody(.438,.688,true)&&BirdFlight.egretBody(.19,.72,true),'breeding egret has its wing on the left');
  const feet=[{x:21,y:-.31,z:-6,lift:0},{x:21.2,y:-.173,z:-6.08,lift:1}];
  const segments=body.children[0],matrix=new THREE.Matrix4(),tip=new THREE.Vector3();
  for(const sign of [-1,1])for(const tilt of [0,.095,.88]){
    body.scale.set(sign*.84,1.1,1);
    body.rotation.set(.25,2.7,sign*tilt);
    body.position.set(21,.25,-6);
    step({dx:sign,dz:.03,tilt,water:{feet}});
    body.updateMatrixWorld(true);
    for(const [i,f] of feet.entries()){
      // Second cylinder per leg ends at the ankle with a half-radius overlap.
      segments.getMatrixAt(i*6+1,matrix);
      tip.set(0,.5,0).applyMatrix4(matrix).applyMatrix4(segments.matrixWorld);
      assert.ok(tip.distanceTo(new THREE.Vector3(f.x,f.y,f.z))<.006,'foot drift on turn or strike');
    }
  }
  // Inspect the actual instanced cylinders from both banks. The visible
  // hock folds away from the bill, even on a nearly head-on approach.
  const point=(i,y)=>{
    segments.getMatrixAt(i,matrix);
    return new THREE.Vector3(0,y,0).applyMatrix4(matrix).applyMatrix4(segments.matrixWorld);
  };
  for(const egretRight of [false,true])for(const yaw of [0,1.1,Math.PI])for(const face of [-1,1])for(const tilt of [0,.095,.88]){
    const right=new THREE.Vector3(Math.cos(yaw),0,Math.sin(yaw));
    const front=right.clone().multiplyScalar(face);
    const plate=egretRight?World.birds[6].forms[0]:originals[6];
    const [fx,fy]=plate.foot,h=egretRight?.785:1.08;
    body.scale.set((egretRight?face:-face)*.84,h,1);
    body.rotation.set(-.09,-yaw,0,'YXZ');
    body.rotateZ(-face*tilt);
    body.position.set((.5-fx)*body.scale.x,(fy-.5)*h,0).applyQuaternion(body.quaternion);
    for(const side of [.01,.6,1]){
      const depth=Math.sqrt(1-side*side);
      const dx=front.x*side-right.z*depth,dz=front.z*side+right.x*depth;
      for(let t=0;t<=2;t+=.125){
        const contacts=[0,1].map(i=>{
          const {at,lift}=Wildlife.stride(t,i),d=(at-t)*.35,s=i?.042:-.042;
          return {x:dx*d-dz*s,z:dz*d+dx*s,y:.137*lift,lift};
        });
        step({dx,dz,tilt,egretRight,water:{feet:contacts}});
        body.updateMatrixWorld(true);
        for(const k of [0,6]){
          const thigh=point(k,-.5),hock=point(k,.5),ankle=point(k+1,.5);
          assert.ok(thigh.y>hock.y&&hock.y>ankle.y,'inverted leg');
          const chord=thigh.clone().lerp(ankle,(thigh.y-hock.y)/(thigh.y-ankle.y));
          assert.ok(chord.sub(hock).dot(front)>.001,'hock must bend backwards');
          for(let j=2;j<=5;j++){
            const reach=point(k+j,.5).sub(point(k+j,-.5)).dot(front);
            assert.ok(j===5?reach<0:reach>0,'toe direction must agree with visible bill');
          }
        }
      }
    }
  }
}

async function main(){
  checkWader();
  assert.equal(World.birds.length,420);
  const seen=new WeakSet(),signatures=new Map(),sources=new Set();
  const cam={w:900,h:540},camera=new THREE.PerspectiveCamera(45,cam.w/cam.h,.05,100);
  camera.position.z=5;camera.updateMatrixWorld();
  const focal=cam.h*camera.projectionMatrix.elements[5]/2;
  for(const [id,bird] of World.birds.entries()){
    const label=id+' '+bird.name;
    assert.equal(bird.id,id,label);
    const original=fs.readFileSync(path.join(web,'assets',id+'.webp'));
    const hash=createHash('sha256').update(original).digest('hex');
    assert.ok(!sources.has(hash),label+' duplicates another species texture');
    sources.add(hash);
    const image=sharp(original);
    const {width,height}=await image.metadata();
    const mask=await image.ensureAlpha().resize(96,96,{fit:'fill'}).extractChannel('alpha').raw().toBuffer();
    assert.equal(mask.length,96*96,label);
    const eye=World.eyes[id],right=bird.right??originals[id]?.right;
    assert.equal(typeof right,'boolean',label);
    assert.equal(Wildlife.facing(id)>0,right,label+' wrong source orientation');
    const [x,y]=eye.map(v=>Math.floor(v*96));
    assert.ok(mask[y*96+x]>135,label+' eye is outside its source silhouette');
    const rig=BirdFlight.make(bird,{width,height},mask,eye,right);
    const {geometry}=rig;
    assert.ok(geometry instanceof THREE.BufferGeometry,label);
    assert.equal(geometry.userData.species,id,label);
    assert.ok(!seen.has(geometry),label+' shares mutable geometry with another species');
    seen.add(geometry);
    const {position,uv}=geometry.attributes;
    assert.equal(position.itemSize,3,label);
    assert.equal(uv.itemSize,2,label);
    assert.ok(position.count>=3&&position.count===uv.count,label+' incomplete mesh');
    assert.ok(uv.array.every(v=>v>=0&&v<=1),label+' invalid texture coordinate');
    if(geometry.index)assert.ok(geometry.index.array.every(i=>i<position.count),label+' invalid triangle');
    // Wing vertices are initialized by the first animation step.
    rig.move({shoulder:.7,tip:.95});
    const raised=position.array.slice();
    assert.ok(raised.every(Number.isFinite),label+' non-finite upstroke');
    rig.move({shoulder:-.7,tip:-.95});
    assert.ok(position.array.every(Number.isFinite),label+' non-finite downstroke');
    assert.ok(position.array.some((v,i)=>v!==raised[i]),label+' wing pose never changes');
    signatures.set(id,createHash('sha256').update(position.array).update(uv.array).digest('hex'));
    let last;
    for(const angle of [0,Math.PI/2-.001,Math.PI/2,Math.PI/2+.001,Math.PI,Math.PI*1.5]){
      const dx=Math.cos(angle),dz=Math.sin(angle);
      const a={x:0,y:0,z:0,dx,dz,action:{glide:1,bank:.17}};
      const frame=BirdFlight.project(rig,a,camera,cam,focal,1,0,0,.8);
      const direction=new THREE.Vector3(1,0,0).applyQuaternion(rig.q);
      assert.ok(direction.x*dx+direction.z*dz>.999,label+' does not face along its path');
      const px=frame.left+frame.eye[0]*frame.sw,py=frame.sy+frame.eye[1]*frame.sh;
      assert.ok(frame.visible&&BirdFlight.hit({...frame,rig},px,py),label+' missed eye AF');
      assert.ok(!BirdFlight.hit({...frame,rig},frame.left-10,py),label+' empty space selected');
      if(last&&angle-last.angle<.002)assert.ok(Math.hypot(px-last.px,py-last.py)<1,label+' jumps at head-on crossing');
      last={angle,px,py};
    }
    geometry.dispose();
  }

  assert.equal(new Set(signatures.values()).size,420,'duplicate geometry and UV map');
  assert.ok(Wildlife.frequency(224)>Wildlife.frequency(245)&&Wildlife.frequency(245)>Wildlife.frequency(22)&&Wildlife.frequency(22)>Wildlife.frequency(15));
  // A distinct ID on a copy of a generic mesh would still let a peregrine
  // turn into a buzzard. Compare actual vertices and source coordinates.
  for(const ids of [[0,99,178,179],[7,30,49],[17,31,32],[164,166,189,340]]){
    const names=ids.map(id=>World.birds[id].name).join(' / ');
    assert.equal(new Set(ids.map(Wildlife.flightModel)).size,1,names+' no longer share a motion profile');
    assert.equal(new Set(ids.map(id=>signatures.get(id))).size,ids.length,names+' share a flight shape');
  }
  console.log('PASS 420 flight meshes, source eye anchors, wing motion, finite positions and UVs, distinct species sharing flight profiles');
}
main().catch(err=>{console.error(err);process.exitCode=1});
