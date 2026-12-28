// The two spawning systems must deliver the same kind of ground pose.
// Sample the real mesh and projected eye rather than the old tilt metadata.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const source=['catalog','wildlife','flight','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {B,F,W,C}=vm.runInNewContext(source+'\n;({B:BirdFlight,F:FieldFlock,W:Wildlife,C:Catalog})',
  {THREE,atob,matchMedia:()=>({matches:false})});
const camera=new THREE.PerspectiveCamera(17,16/9,.01,60),cam={w:1920,h:1080};
camera.position.set(.25,.2,2.3);camera.lookAt(.25,.074,0);camera.updateMatrixWorld(true);
const focal=cam.h/2/Math.tan(camera.fov*Math.PI/360);
let contacts=0,steps=0;
for(const id of [1,4,9,22])for(const field of [false,true])for(const slope of [-.157,0,.157]){
  const soil=(x,z)=>slope*x+.013*z;
  const home=Object.assign([0,.013,0],{soil,layer:'ground'});
  const f=F.dayFlock([{id,home,refuge:[6,0,8],size:1,face:1,phase:0,feeding:field}],soil);
  const a=f.members[0];
  const t=id===1?1.09:id===4?field?1.14:1.83:id===9?1.61:field?1.39:1.83;
  const sample=time=>field?f.sample(a,time):W.sample(id,time,a);
  const species=C[id],form=id===1&&slope<0?species.forms[0]:null;
  const length=species.length;
  const rig=id===22?B.thrush(form):B.forager(id,form,(form||species).plateMm/1000/length);
  const {position:p}=rig.geometry.attributes;
  function pose(time){
    const q=sample(time);
    assert.ok(q.gait,'missing pose '+[id,field,slope,time]);
    const b=rig.project(q,camera,cam,focal,length),eye=[b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]];
    assert.ok(b.visible&&eye.every(Number.isFinite));
    assert.ok(B.hit({...b,rig},...eye));
    let tail=Infinity,tailY=0;
    for(let i=0;i<p.count;i++)if(p.getX(i)<tail){tail=p.getX(i);tailY=p.getY(i)}
    return {eye,tailY,gait:q.gait};
  }
  // At -310 ms the sparrow may still be touching the previous seed.
  const before=pose(t-(id===4?.16:.31)),at=pose(t);
  assert.equal(at.gait.dip,1);
  assert.ok(at.eye[1]-before.eye[1]>focal*length*.055,'eye must drop '+[id,field,slope]);
  assert.ok(at.tailY>before.tailY+.13,'tail must rise '+[id,field,slope]);
  assert.ok(Math.abs(rig.bill.y-soil(rig.bill.x,rig.bill.z))<.00002,'missed meal '+[id,field,slope]);
  assert.ok(Math.abs(rig.origin.y-soil(rig.origin.x,rig.origin.z))<1e-6);
  contacts++;
  const planted=[null,null];
  for(let j=0;j<=120;j++){
    const q=sample(j/120);
    if(!q.gait.feet||q.gait.hop){planted.fill(null);continue}
    for(const [i,step] of q.gait.feet.entries()){
      if(step.lift){planted[i]=null;continue}
      const x=q.x+Math.cos(q.gait.heading)*step.x;
      if(planted[i]!=null)assert.ok(Math.abs(planted[i]-x)<1e-9,'sliding toe '+[id,field,j]);
      planted[i]=x;steps++;
    }
  }
  // No change in posture, geometry or foot anchor between the viewfinder
  // sample and the corresponding shutter frame.
  const position=p.array.slice();
  const repeated=pose(t);
  assert.deepEqual(repeated,at);assert.deepEqual(position,p.array);
}
console.log('Ground poses:',contacts,'bill contacts,',steps,'support-foot samples');
