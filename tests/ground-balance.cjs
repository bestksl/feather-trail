// Inspect actual skinned vertices in both the resident and field flocks.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const source=['catalog','wildlife','flight','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {B,F,W,C}=vm.runInNewContext(source+'\n;({B:BirdFlight,F:FieldFlock,W:Wildlife,C:Catalog})',
  {THREE,atob,matchMedia:()=>({matches:false})});
const camera=new THREE.PerspectiveCamera(17,16/9,.01,60),view={w:1920,h:1080};
camera.position.set(.25,.2,2.3);camera.lookAt(.25,.074,0);camera.updateMatrixWorld(true);
const focal=view.h/2/Math.tan(camera.fov*Math.PI/360);
const mean=a=>a.reduce((n,v)=>n+v,0)/a.length;
let checks=0;
for(const id of [1,4,9,22])for(const field of [false,true])for(const slope of [-.157,0,.157]){
  const soil=(x,z)=>slope*x+.013*z;
  const home=Object.assign([0,.013,0],{soil,layer:'ground'});
  const f=F.dayFlock([{id,home,refuge:[6,0,8],size:1,face:1,phase:0,feeding:field}],soil);
  const a=f.members[0],length=C[id].length;
  const rig=id===22?B.thrush():B.forager(id,null,C[id].plateMm/1000/length);
  const p=rig.geometry.attributes.position;
  function pose(t){
    const q=field?f.sample(a,t):W.sample(id,t,a);
    rig.project(q,camera,view,focal,length);
    return q;
  }
  pose(.326);
  const initial=p.array.slice();
  const hold=[],catchUp=[],left=[],right=[],launch=[],land=[];
  const fps=slope?30:120;
  let last;
  for(let j=0;j<fps*5;j++){
    const q=pose(j/fps),g=q.gait,c=Math.cos(g.heading),s=Math.sin(g.heading);
    // Include the turn and the return across the same sloping strip.
    for(let i=0;i<p.count;i++)if(p.getX(i)<-.30){
      const x=p.getX(i)*length,z=p.getZ(i)*length;
      const ground=soil(q.x+c*x-s*z,q.z+s*x+c*z);
      assert.ok(p.getY(i)*length+rig.origin.y>=ground-.0002,'tail below soil '+[id,field,slope,j]);
    }
    if(id===22&&!g.hop)for(const step of g.feet)if(!step.lift){
      assert.ok(Math.abs(step.y+soil(q.x,q.z)-soil(q.x+step.x*c,q.z))<1e-7,'foot on wrong slope');
    }
    checks++;
    if(slope)continue;
    // One head thrust per pair of steps on the fast wagtail.
    const phase=g.stride/(id===1?2:1)%1;
    if(last&&g.stride>0&&g.stride<g.steps&&q.x-last.x>.0006){
      const ratio=(rig.bill.x-last.bill)/(q.x-last.x);
      if(phase>=last.phase&&phase<.22)hold.push(ratio);
      if(phase>=last.phase&&last.phase>.34&&phase<.66)catchUp.push(ratio);
      if(g.feet[0].lift>.9||g.feet[1].lift>.9){
        let z=0;
        for(let i=0;i<p.count;i++)z+=p.getZ(i);
        (g.feet[0].lift>.9?right:left).push(z/p.count);
      }
    }
    // The first vertex is on the leg. At equal heights the toes should
    // trail behind on launch and reach forward on approach.
    if(g.hop>.47&&g.hop<.87)(g.jump<.5?launch:land).push(p.getX(0)-(g.feet?.[0].x||0)/length);
    last={x:q.x,bill:rig.bill.x,phase};
  }
  if(!slope&&id!==4){
    assert.ok(Math.abs(mean(hold))<.55&&mean(catchUp)>1.7,'head does not hold then catch up '+id);
    assert.ok(mean(left)<-.002&&mean(right)>.002,'weight not moving to support foot '+id);
  }
  if(!slope&&id!==9)assert.ok(mean(land)-mean(launch)>.04,'symmetric jump '+id);
  pose(.326);assert.deepEqual(p.array,initial,'seek changed mesh '+[id,field,slope]);
}
// A lane close to the camera axis. Block the preferred direction with
// a shoreline, then check the mirrored lane and both sets of footprints.
for(const id of [1,4,9,22])for(const field of [false,true])for(const blocked of [false,true]){
  let probes=0;
  const soil=(x,z)=>.028*x-.087*z;
  const groundClear=(x,z)=>{probes++;return !blocked||z<.015};
  const home=Object.assign([0,.013,0],{soil,layer:'ground',groundClear});
  const f=F.dayFlock([{id,home,refuge:[6,0,8],size:1,face:1,phase:.66,feeding:field}],soil);
  const a=f.members[0],sample=t=>field?f.sample(a,t):W.sample(id,t,a);
  const held=[null,null];
  let prev,forward=0,back=0;
  for(let frame=0;frame<1200;frame++){
    const p=sample(frame/120),g=p.gait;
    if(blocked)assert.ok(p.z<.015,'walked over bank');
    assert.ok(Math.abs(p.y-soil(p.x,p.z)-.013-g.rise)<1e-7,'wrong ground height');
    assert.ok(Math.cos(g.heading)*p.dx+Math.sin(g.heading)*p.dz>.99999,'head and path disagree');
    if(prev){
      const x=p.x-prev.x,z=p.z-prev.z,d=Math.hypot(x,z);
      if(z>0)forward+=z;else back-=z;
      // The thrush turns while airborne.
      if(d>.0001&&!(id===22&&g.hop))assert.ok((p.dx*x+p.dz*z)/d>.99,'sideways step');
    }
    if(g.feet)for(let i=0;i<2;i++){
      const foot=g.feet[i];
      if(g.hop||foot.lift||foot.pivot!=null){held[i]=null;continue}
      const x=p.x+foot.x*p.dx,z=p.z+foot.x*p.dz;
      if(held[i])assert.ok(Math.hypot(x-held[i].x,z-held[i].z)<1e-7,'toe sliding in XZ');
      assert.ok(Math.abs(foot.y+soil(p.x,p.z)-soil(x,z))<1e-7,'toe height in XZ');
      held[i]={x,z};
    }
    prev=p;
  }
  assert.ok(forward>.24&&back>.24,'expected real movement towards and away from camera');
  assert.ok(probes>0&&probes<=10,'clearance must only be tested once per landing');
}
console.log('PASS gaze, weight transfer, toe reach, tail clearance, repeated exposure and 3D paths',checks,'poses');
