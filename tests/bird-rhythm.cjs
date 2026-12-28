'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const source=['catalog','wildlife','flight','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {B,F,W,C}=vm.runInNewContext(source+'\n;({B:BirdFlight,F:FieldFlock,W:Wildlife,C:Catalog})',
  {THREE,atob,matchMedia:()=>({matches:false})});
function flap(id,fps){
  const from=[0,2,-6],to=[19,3,-9];
  const trip={from,to,start:0,type:'flight',duration:4,height:1,bend:.02,rate:W.routePace(id)};
  const a={id,at:from,phase:1,trip,face:1,size:1};
  let beats=0,last=0,tuck=0;
  const samples=[];
  for(let i=0;i<=fps*4;i++){
    const p=W.sample(id,i/fps,a),q=p.action;
    if(i>fps*.3&&i<=fps*3.3&&last<=0&&q.shoulder>0)beats++;
    last=q.shoulder;
    tuck=Math.max(tuck,q.tuck);
    if(i%(fps/30)===0)samples.push([p.x,p.y,p.z,q.shoulder,q.tip,q.tuck]);
  }
  return {beats,tuck,samples};
}
function foraging(id,field,phase=0,roam){
  const soil=(x,z)=>x*.1-z*.02;
  const home=Object.assign([0,.013,0],{soil,layer:'ground'});
  const f=F.dayFlock([{id,home,refuge:[6,0,8],size:1,face:1,phase,feeding:field,roam}],soil);
  const a=f.members[0];
  return {a,sample:t=>field?f.sample(a,t):W.sample(id,t,a)};
}
// Compare at common real times, including the two passes for a shutter press.
assert.equal(C.length,420);
for(let id=0;id<C.length;id++){
  const hz=W.frequency(id);
  assert.ok(hz>0&&hz<12,'invalid wing clock '+id);
}
const counts=[224,3,245,4,22,6,15].map(id=>{
  const run=flap(id,30);
  for(const fps of [60,120])assert.deepEqual(flap(id,fps),run,'frame-dependent stroke '+id);
  assert.ok(Math.abs(run.beats-3*W.frequency(id))<1.5,'stroke rate '+id);
  assert.equal(run.tuck,id===22||id===6||id===15?0:1);
  return run.beats;
});
assert.deepEqual(counts,[...counts].sort((a,b)=>b-a));
assert.ok(counts[3]>counts[4]*1.65&&counts[4]>counts[5]*1.6);
assert.equal(flap(0,60).tuck,0,'a kingfisher should fly directly');

function bouts(id,field,roam){
  const {a,sample}=foraging(id,field,.9,roam);
  let prev,pecks=0,hops=0,rests=0;
  for(let j=0;j<1920;j++){
    const t=j/120,p=sample(t),g=p.gait;
    if(prev){
      if(prev.gait.dip<.5&&g.dip>=.5)pecks++;
      if(prev.gait.hop<.3&&g.hop>=.3)hops++;
      if(!g.dip&&!g.hop)rests++;
      assert.ok(Math.hypot(prev.x-p.x,prev.z-p.z)<.025,'ground teleport');
      if(id===4&&!g.hop&&!prev.gait.hop){
        assert.equal(p.x,prev.x,'sliding foot');
        assert.ok(Math.cos(g.heading-prev.gait.heading)>.99,'turned on planted feet');
      }
    }
    if(j%24===0)assert.deepEqual(sample(t),p);
    prev=p;
  }
  if(id===4){
    assert.ok(rests>160,'no time to look around');
    a.alertUntil=3;
    const p=sample(1.14);
    assert.ok(p.gait.dip===0&&p.gait.alert===1&&p.gait.bite<0);
  }
  return {pecks,hops};
}
for(const field of [true,false]){
  const sparrow=bouts(4,field),thrush=bouts(22,field);
  assert.ok(sparrow.pecks>thrush.pecks*1.5&&sparrow.hops>thrush.hops*1.5);
}
bouts(4,true,{stay:()=>5});
const p=foraging(4,true,.3).sample,q=foraging(4,true,1.2).sample;
assert.notEqual(p(.12).gait.hop,q(.12).gait.hop);

const id=3,at=Object.assign([0,1,0],{tangent:.7,radius:.028});
const a={id,at,phase:.65,face:1,size:1,landed:0,look:4,span:1,stretch:0};
const gaze=B.attention(()=>assert.fail('re-rolled a scheduled glance')),eye=[.81,.25];
let hops=0,lift=false,rig,looks=0,quiet=0,pause=0;
for(let j=0;j<480;j++){
  const t=j/120,p=W.sample(id,t,a),moving=p.action.stage==='跳枝';
  const look=z=>gaze.look('bird',id,p,t,{x:0,y:1,z},eye,.8,W.facing(id),false,()=>false,.1);
  if(moving&&!lift)hops++;
  lift=moving;
  quiet=p.x===at[0]&&p.y===at[1]&&!p.tilt?quiet+1:0;
  pause=Math.max(pause,quiet);
  const r=look(5);
  if(!r)continue;
  looks++;
  assert.ok(!p.tilt&&!moving);
  if(rig)assert.equal(rig,r,'rebuilt head mesh');
  rig=r;
  const shot=[...r.eye];
  assert.deepEqual([...look(5).eye],shot);
  const uv=r.source(...shot);
  assert.ok(Math.hypot(uv[0]-eye[0],uv[1]-eye[1])<1e-5,'eye AF drift');
  if(p.action.scan>.9)assert.ok(Math.abs(shot[0]-eye[0])>.01);
}
assert.ok(looks>55&&hops>=6&&pause>45,'missing glance, hop or pause');
const far=W.sample(id,.9,a);
assert.ok(far.action.scan);
assert.equal(gaze.look('bird',id,far,.9,{x:0,y:1,z:15},eye,.8,1,false,()=>false,.1),null);
console.log('PASS 420 wing clocks, 30/60/120 fps strokes',counts,'feeding bouts, pauses and gaze AF');
