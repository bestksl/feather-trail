// Advance through real shoal events and independently project the resting
// plate's grip as Three does when the body tilts about the foot anchor.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js');
const source=fs.readFileSync(__dirname+'/../web/fishing.js','utf8');
const Wildlife={facing:id=>id===6?-1:1,stride:at=>({at,lift:0})};
const Fishing=vm.runInNewContext(source+'\nFishing',{THREE,Wildlife});
const camera=new THREE.PerspectiveCamera(),line=2.1,at=[8,line-.025,9];
const lake={feeding:{line,wet:()=>true,posts:[],shoals:[at]},
  fish:[{cx:8.6,cz:10,bob:0,a:0,w:0,r:.2,flat:.5}]};
const profiles=[
  [6,.5839,.9175,.84,.87,Fishing.bills.get(6)],
  [6,.435,.935,.73,.86,[.936,.129]],
  [29,.4448,.9367,.565,.46,Fishing.bills.get(29)],
  [29,.49,.925,.51,.49,[.928,.164]],
  [65,.4496,.9705,.842,1.06,Fishing.bills.get(65)]
];
let n=0;
for(const [id,fx,fy,w,h,grip] of profiles)for(const flip of [false,true]){
  for(const pitch of [-1.06,-.17,0,.4]){
    const site=Fishing.grounds(lake,.1),bird={at,id,landed:0,phase:0};
    function sample(t){
      const p={x:at[0],y:at[1],z:at[2],poseY:1,flip};
      site.pose(bird,t,p);
      return p;
    }
    let impact;
    for(let t=2;t<7;t+=.02){
      const p=sample(t);
      if(p.spray){impact=t-p.spray.age+.000001;break}
    }
    assert.ok(impact);
    const p=sample(impact);
    assert.equal(p.water.strike,1,'splash before bill contact');
    assert.ok(!sample(impact-.003).spray);
    camera.rotation.set(pitch,flip?-2.4:1.35,0,'YXZ');camera.updateMatrixWorld();
    const project=p=>Fishing.alignStrike(p,{fx,fy},w,h*p.poseY,grip,camera.matrixWorld.elements);
    project(p);
    const plate=new THREE.Object3D();
    plate.quaternion.copy(camera.quaternion);plate.rotateZ(flip?-p.tilt:p.tilt);
    plate.scale.set(flip?-w:w,h*p.poseY,1);
    plate.position.set(p.x,p.y,p.z);plate.updateMatrix();
    const bill=new THREE.Vector3(grip[0]-fx,fy-grip[1],0).applyMatrix4(plate.matrix);
    assert.ok(bill.distanceTo(new THREE.Vector3(p.spray.x,p.spray.y,p.spray.z))<1e-7);
    const repeat=sample(impact);project(repeat);assert.deepEqual(repeat,p);
    camera.rotation.set(-pitch,-.3,0,'YXZ');camera.updateMatrixWorld();
    const later=sample(impact+.9),before=later.tilt;project(later);
    assert.equal(later.tilt,before,'swallow should keep its own pose');
    assert.deepEqual([later.spray.x,later.spray.z],[p.spray.x,p.spray.z],'ring moved when camera panned');
    n++;
  }
}
console.log('Wader contact and persistent splash verified for',n,'plate / yaw / pitch combinations.');

// Heng's visitors have their own clocks and use the existing ripple pool.
// Confirm a second strike gets a new anchor while footsteps remain independent.
const Heng=vm.runInNewContext(fs.readFileSync(__dirname+'/../web/heng.js','utf8')+'\nHeng',{THREE});
Wildlife.sample=(id,t,a)=>({x:a.at[0],y:a.at[1],z:a.at[2],poseY:1});
for(const visitor of [Heng.apronVisit(()=>.35),Heng.sluiceVisit(()=>.35)]){
  const apron=visitor.key==='apron-egret',cam={x:apron?24:65,z:17,y:1.7,yaw:0};
  let contacts=0,anchor,steps=0;
  for(let i=0;i<3200;i++){
    const t=i/100;visitor.step(t,cam);
    const p=visitor.sample(t,cam,Wildlife),water=p.water;
    if(!water.contact){
      if(water.impact){assert.ok(water.feet.includes(water.impact));steps++}
      continue;
    }
    const fresh=water.landed!==anchor?.landed;
    camera.rotation.set(-.22,fresh?.12:.66,0,'YXZ');camera.updateMatrixWorld();
    Fishing.alignStrike(p,{fx:.5839,fy:.9175},.84,.87*p.poseY,Fishing.bills.get(6),camera.matrixWorld.elements);
    if(fresh){
      assert.equal(water.strike,1);
      anchor=water.impact;contacts++;
      assert.ok(Math.hypot(anchor.x-p.x,anchor.z-p.z)>.5,'ring under the body');
    }else assert.equal(water.impact,anchor);
  }
  if(apron)assert.ok(steps>0);
  assert.ok(contacts>=2);
  console.log(visitor.key,'distinct strikes',contacts);
}
