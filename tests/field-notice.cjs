// Approach birds living on ordinary orchard seats. Calm viewing, a retreat,
// a renewed approach and a return to a single available refuge are distinct.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),math=Object.create(Math);
let seed=1;
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const code=['files','catalog','trail','wildlife','flight'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const W=vm.runInNewContext(code.replace('stride,grove,behavior,','actor:id=>actors.find(a=>a.id===id),stride,grove,behavior,')+'\n;Wildlife',
  {THREE,window:{},atob,TrailGS:{active:false},Math:math,document:{getElementById:()=>({})},matchMedia:()=>({matches:false})});
function approach(id,hz,retreat,oneSeat){
  let a;
  for(let i=1;i<44;i++){
    seed=i;
    W.reset(1,false,1);
    if(!W.ids().includes(id)&&!W.exchange(id,null,null))continue;
    a=W.actor(id);
    if(a.at.soil)break;
  }
  assert.ok(a?.at.soil,'no orchard ground for '+id);
  if(oneSeat)a.spots=[a.at];
  const bird=W.sample(id,0),angle=bird.bearing+2.77;
  const dx=Math.cos(angle),dz=Math.sin(angle);
  let gaze=0,takeoff,flights=0,landed=false,prev='rest',watch;
  for(let j=0;j<=(oneSeat?9:retreat?3.6:3.65)*hz;j++){
    const t=j/hz,walk=Math.max(0,t-.36)*1.75;
    const walked=Math.min(walk,retreat?2.64:4.83);
    const r=9.1-walked+(retreat?Math.max(0,walk-2.64):0);
    const v=walked>0?(walk>walked?(retreat?-1.75:0):1.75):0;
    const eye={x:bird.x+r*dx,y:bird.y+1.36,z:bird.z+r*dz,velocityX:-v*dx,velocityZ:-v*dz,walked,flushRadius:5.2};
    W.step(t,null,eye);
    const p=W.sample(id,t);
    if(p.notice){
      watch??=t;gaze=Math.max(gaze,p.notice.yaw);
      if(p.notice.amount>.95)assert.ok((p.footwork?.dip||0)<.06,'eating through alert');
      assert.deepEqual(W.sample(id,t),p,'different shutter sample');
    }
    if(p.mode==='flight'&&prev!=='flight'){flights++;takeoff??=t}
    if(prev==='flight'&&p.mode==='rest')landed=true;
    prev=p.mode;
    if(retreat&&j>3.44*hz)assert.ok(!p.notice,'still alert after retreat');
  }
  assert.ok(gaze>1.4,'no turn '+id);
  assert.equal(flights,retreat?0:1,'inappropriate flush '+[id,hz,retreat,oneSeat]);
  if(oneSeat)assert.ok(landed,'did not settle on the only seat');
  if(!retreat)assert.ok(watch+.42<takeoff,'no warning before launch');
  return {watch,takeoff};
}
const times=new Set();
for(const id of [149,205,260,297]){
  let previous;
  for(const hz of [30,60,120]){
    const e=approach(id,hz,false,false);
    approach(id,hz,true,false);
    if(previous)assert.ok(Math.abs(previous.takeoff-e.takeoff)<1/hz*2);
    previous=e;
  }
  approach(id,60,false,true);
  times.add(previous.takeoff);
  console.log(id,previous);
}
assert.ok(times.size>=3,'synchronised flight');
