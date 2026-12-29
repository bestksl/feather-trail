// Pose the actual flight meshes without WebGL. All offsets are in body lengths.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js'),sharp=require('sharp');
const src=['catalog','wildlife','flight','world'].map(n=>fs.readFileSync(__dirname+'/../web/'+n+'.js','utf8')).join('\n');
const {World,BirdFlight}=vm.runInNewContext(src+'\n;({World,BirdFlight})',
  {THREE,window:{},document:{getElementById:()=>({})},matchMedia:()=>({matches:false})});
const camera=new THREE.PerspectiveCamera(34,844/390,.01,100),cam={w:844,h:390};
camera.position.set(-1,3,.5);camera.lookAt(0,0,0);camera.updateMatrixWorld();
const focal=cam.h*camera.projectionMatrix.elements[5]/2;
const original=require('../art/rest-frames.json');
async function check(id){
  const bird=World.birds[id],image=sharp(__dirname+'/../web/assets/'+id+'.webp');
  const meta=await image.metadata();
  const mask=await image.ensureAlpha().resize(96,96,{fit:'fill'}).extractChannel('alpha').raw().toBuffer();
  const rig=BirdFlight.make(bird,meta,mask,World.eyes[id],bird.right??original[id].right);
  const {geometry}=rig,p=geometry.attributes.position,data=p.array;
  const gull=id===136,rows=gull?14:20,cols=gull?14:24,sides=gull?12:16;
  const start=(gull?37:57)*(sides+1),n=(rows+1)*(cols+1);
  assert.equal(p.count,start+n*2+(id===6?140:0),bird.name+' mobile vertex budget');
  const wing=(r,side=0)=>start+side*n+Math.round(r*rows)*(cols+1)+Math.round(cols*.375);
  const tail=start-sides-1,tip=wing(1),other=wing(1,1);
  const width=()=>p.getZ(tail+sides/4)-p.getZ(tail+3*sides/4);
  rig.move({});
  const neutral=data.slice(),span=width(),inner=p.getZ(start)-p.getZ(wing(.4)),outer=p.getZ(wing(.4))-p.getZ(tip);
  assert.equal(p.getZ(tip),-p.getZ(other));
  for(const action of [{enter:.5},{leave:.5}]){
    rig.move(action);
    const arm=(p.getZ(start)-p.getZ(wing(.4)))/inner,hand=(p.getZ(wing(.4))-p.getZ(tip))/outer;
    assert.ok(arm>hand+.12&&hand>0,bird.name+' wrist should open last and fold first');
    assert.ok(width()>span*1.18,bird.name+' tail fan');
    if(id===6){
      const end=start+n*2+14;
      assert.ok(Math.abs(p.getX(end)-p.getX(end+70))>.025,'lead foot');
    }
  }
  // Reverse pressure without changing the wrist angle. The outer hand
  // must curve in opposite directions, not just rotate as one flat panel.
  function bend(shoulder){
    rig.move({shoulder,tip:0});
    const a=wing(.6),b=wing(.8),t=(p.getZ(tip)-p.getZ(a))/(p.getZ(b)-p.getZ(a));
    return p.getY(tip)-p.getY(a)-t*(p.getY(b)-p.getY(a));
  }
  assert.ok(bend(-.6)>.002&&bend(.6)<-.002,bird.name+' primary flex');
  rig.move({bank:.59,glide:1});
  assert.ok(p.getX(tip)>p.getX(other)+.06&&-p.getZ(tip)>p.getZ(other)+.035,bird.name+' inside hand');
  assert.ok(p.getZ(tail)>.025,bird.name+' tail steering');
  const right=data.slice();
  rig.move({bank:-.59,glide:1});
  for(let j=0;j<n;j++){
    const k=(start+n+j)*3;
    assert.equal(p.getX(start+j),right[k]);assert.equal(p.getY(start+j),right[k+1]);
    assert.equal(p.getZ(start+j),-right[k+2]);
  }
  for(const enter of [0,.31,1]){
    const a={x:0,y:0,z:0,dx:1,dz:0,action:{enter,bank:.46,shoulder:.42,tip:.81}};
    const shot=()=>BirdFlight.project(rig,a,camera,cam,focal,1,.22,.24,.6);
    const frame=shot(),points=rig.screen.slice();
    for(const side of [0,1]){
      const i=wing(.86,side);
      const centre=k=>(points[k+2*i]+points[k+2*(i+1)]+points[k+2*(i+cols+1)])/3;
      assert.ok(BirdFlight.hit({...frame,rig},centre(0),centre(1)),bird.name+' AF at outer hand');
    }
    rig.move({bank:-.41,pull:1,tip:-.55,shoulder:.17});
    assert.deepEqual(shot(),frame);assert.deepEqual(rig.screen,points);
  }
  // Approach the wrap at -pi from the opposite side. Both takeoff and
  // landing must arrive at the same world-space heading and eye anchor.
  const contact={heading:Math.PI-.19,ex:.19,ey:.21,ez:-.06,eyeZ:.037,depth:.079};
  const mid=new THREE.Vector3(contact.ex,contact.ey,contact.ez);
  const across=new THREE.Vector3(-Math.sin(contact.heading),0,Math.cos(contact.heading));
  const near=THREE.MathUtils.clamp(camera.position.clone().sub(mid).normalize().dot(across)/.24,-1,1);
  const pixel=mid.clone().addScaledVector(across,near*contact.eyeZ).project(camera);
  for(const phase of ['enter','leave']){
    const a={x:.1,y:.05,z:0,dx:-Math.cos(.19),dz:-Math.sin(.19),action:{bank:.28,pitch:.19,shoulder:.7,tip:.8}};
    const shoot=(w,anchor)=>{
      a.action[phase]=w;
      return BirdFlight.project(rig,a,camera,cam,focal,.63,.18,.26,.48*meta.height/meta.width,anchor);
    };
    const cruise=shoot(1,null),free=data.slice();
    const frame=shoot(0,contact),first=data.slice();
    const centre=new THREE.Vector3(0,.63*rig.eyeY,0).applyQuaternion(rig.q).add(rig.origin);
    assert.ok(centre.distanceTo(mid)<1e-7,'rotated world-space contact twice');
    assert.ok(Math.abs(frame.left+frame.sw*frame.eye[0]-cam.w*(1+pixel.x)/2)<1e-5,'contact pupil x');
    assert.ok(Math.abs(frame.sy+frame.sh*frame.eye[1]-cam.h*(1-pixel.y)/2)<1e-5,'contact pupil y');
    assert.ok(Math.abs(p.getZ(tip)-p.getZ(other))<.02,'unfolded wing at contact');
    let half=0;
    for(let i=0;i<start;i++)half=Math.max(half,p.getZ(i)*.63);
    assert.ok(Math.abs(half-contact.depth)<1e-6,'chest width jumps at contact');
    for(const w of [.01,.23,.5,.74,.99]){
      shoot(w,contact);
      const heading=new THREE.Vector3(1,0,0).applyQuaternion(rig.q);
      assert.ok(heading.x<-.94,'long way around the yaw seam');
      assert.ok(Math.abs(heading.y-Math.sin(w*a.action.pitch))<1e-6);
      assert.ok(data.every(Number.isFinite));
    }
    assert.deepEqual(shoot(0,contact),frame);assert.deepEqual(data,first);
    assert.deepEqual(shoot(1,contact),cruise);assert.deepEqual(data,free);
  }
  rig.move({});
  assert.equal(p.array,data);assert.deepEqual(data,neutral);
  geometry.dispose();
}
Promise.all([4,6,7,8,136,166,222].map(check)).then(()=>
  console.log('PASS wing flex, differential banking, tail steering, takeoff, touchdown, foot reach, AF and replay'))
  .catch(error=>{console.error(error);process.exitCode=1});
