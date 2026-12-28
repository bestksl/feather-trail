// The branch, the rendered pose and the AF mask must agree throughout the jump.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const source=['catalog','wildlife','flight'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {B,W}=vm.runInNewContext(source+'\n;({B:BirdFlight,W:Wildlife})',
  {THREE,atob,matchMedia:()=>({matches:false})});
const id=3,at=Object.assign([0,1,0],{tangent:.7,radius:.028});
const actor={id,at,phase:.65,face:1,size:1,landed:0,look:4,span:1,stretch:0};
const eye=[.7462,.1615],foot={fx:.5938,fy:.8815};
function run(hz){
  const lens=B.attention(()=>assert.fail('random draw during the jump'));
  const frames=[],peaks={};
  let rig,pinned=0,retracted=0;
  for(let j=0;j<=hz;j++){
    const t=j/hz,p=W.sample(id,t,actor),hop=p.action.hop;
    const look=(z=5)=>lens.look('bird',id,p,t,{x:0,y:1,z},eye,.98,W.facing(id),false,()=>false,.1,foot);
    if(!hop){frames.push([p.x,p.y,p.z]);continue}
    const pose=look();
    assert.ok(pose,'missing rig');
    if(rig)assert.equal(pose,rig,'rebuilt geometry on the same perch');
    rig=pose;
    const shot=[...pose.eye];
    const uv=pose.source(...shot);
    assert(Math.hypot(uv[0]-eye[0],uv[1]-eye[1])<1e-5,'AF slipped');
    assert.deepEqual([...look().eye],shot);
    const displacement=Math.hypot(p.x,p.z);
    const y=at[1]-at.radius*.15*displacement/.1;
    const alt=p.y-y;
    const stride=pose.edge+1,ankle=pose.uv.length/2-2*stride;
    let contact=ankle;
    for(let k=ankle;k<ankle+stride;k++)
      if(Math.abs(pose.uv[k*2]-foot.fx)<Math.abs(pose.uv[contact*2]-foot.fx))contact=k;
    const x=pose.pos[3*contact]+.5-pose.uv[2*contact],dy=.5-pose.pos[3*contact+1]-foot.fy;
    if(alt<1e-6){
      assert.ok(Math.hypot(x,dy)<1e-6,'feet slid on the branch');
      pinned++;
    }else if(hop.tuck>.95){
      assert.ok(dy<-.047,'airborne toes did not retract');
      retracted++;
    }
    for(const [name,weight] of Object.entries(hop)){
      assert(weight>=0&&weight<=1);
      if(t<.45&&weight>(peaks[name]?.weight||0))peaks[name]={weight,t,eye:shot[1],alt};
    }
    frames.push([p.x,p.y,p.z,...shot,x,dy]);
  }
  assert(pinned&&retracted);
  const {load,push,tuck,reach,land}=peaks;
  assert(load.t<push.t&&push.t<tuck.t&&tuck.t<reach.t&&reach.t<land.t);
  assert(load.eye>eye[1]+.05&&push.eye<eye[1]&&land.eye>eye[1]+.04);
  assert(tuck.alt>.035&&land.alt<1e-8);
  return frames;
}
const full=run(120);
for(const hz of [30,60])run(hz).forEach((f,j)=>assert.deepEqual(f,full[j*(120/hz)]));
assert.equal(W.branchHop(-1),null);
assert.equal(W.branchHop(2),null);
console.log('PASS branch preload, anchored push, tuck, reach, landing and eye AF at 30/60/120 Hz');
