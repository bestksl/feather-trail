// Verify the production swimmer and pond clocks independently of the canvas.
// The duration, side, pace and turns here all come from the game's start().
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),math=Object.create(Math);
let seed=2026;
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const src=['catalog','wildlife','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n')
  .replace('stride,grove,behavior,','start,stride,grove,behavior,');
const {F,W,C}=vm.runInNewContext(src+'\n;({F:FieldFlock,W:Wildlife,C:Catalog})',
  {THREE,Math:math,atob,matchMedia:()=>({matches:false})});
const rates={},kicks=new Set();
let lines=0,contacts=0,turns=0,samples=0,impacts=0,pauses=0,distance=0;
const angle=(p,q)=>Math.atan2(Math.sin(p-q),Math.cos(p-q));
function inspect(sample,t,i,cache){
  const p=sample(t),w=p.water;
  assert.ok(w&&Number.isFinite(p.bearing)&&Number.isFinite(p.x)&&Number.isFinite(p.z));
  if(i%31===0){
    sample(t+.21);assert.deepEqual(sample(t),p,'sampling the EVF changed the photograph');
  }
  if(w.feed||w.rippleAge!=null)assert.ok(!w.path,'tracking a submerged bird');
  if(w.path){
    const marks=cache.marks??=new Map();
    for(let j=0;j<3;j++){
      const m=cache[j]??={};
      if(!W.wakeAt(w,j,m))break;
      const before=marks.get(m.i);
      if(before){
        distance=Math.max(distance,Math.hypot(before.x-m.x,before.z-m.z));
        assert.equal(before.side,m.side);
        contacts++;
      }else{
        marks.set(m.i,{x:m.x,z:m.z,side:m.side});
        const last=marks.get(m.i-1);
        if(last)assert.equal(m.side,-last.side,'same foot drives consecutive strokes');
      }
      assert.ok(m.age>=0&&m.age<1&&Number.isFinite(m.y)&&Number.isFinite(m.angle));
      const kick=w.path.start+(w.path.lead||0)+(m.i+.5)/w.path.hz;
      const at=sample(kick),dx=m.x-at.x,dz=m.z-at.z;
      const lateral=dx*Math.sin(m.angle)+dz*Math.cos(m.angle);
      assert.ok(Math.abs(lateral-m.side*w.path.width)<.000001,'misplaced paddle');
      kicks.add(m.track);
    }
  }
  samples++;
  return p;
}
function checkTakeoff(before,after,id,t){
  assert.equal(after.mode,'flight');
  assert.ok(Math.hypot(after.x-before.x,after.y-before.y,after.z-before.z)<1e-6,
    'discontinuous takeoff '+[id,t]);
}
for(let id=0;id<C.length;id++){
  if(!W.duck(id)||id===80||id===81)continue; // tested through real marsh paths by rail-run
  const a={id,phase:.52+id*.23,face:-1,size:1,at:[0,.2,0],heading:[-1,0],landed:0};
  W.start(a,[11,.2,.37],1,'swim');
  const tr=a.trip,read=t=>W.sample(id,t,a),cache={};
  assert.ok(tr.lead>0&&tr.strokes>2,'no reversal or kick '+id);
  const start=read(1);
  assert.ok(Math.abs(angle(start.bearing,Math.PI))<.001);
  rates[id]=tr.hz;
  let last=start,port=0,starboard=0;
  const n=Math.ceil(tr.duration*40);
  for(let i=0;i<=n;i++){
    const t=1+i*tr.duration/n,p=inspect(read,t,i,cache);
    if(t<1+tr.lead){assert.equal(p.x,0);turns++}
    if(p.water.scull>.061)port++;
    if(p.water.scull<-.061)starboard++;
    const d=Math.hypot(p.x-last.x,p.z-last.z);
    assert.ok(d<.061&&p.x>=last.x-1e-9,'jump or reversal '+id);
    if(d>.0001)assert.ok(Math.abs(angle(p.bearing,Math.atan2(p.z-last.z,p.x-last.x)))<.53,'side slip '+[id,t]);
    last=p;
  }
  assert.ok(port&&starboard,'no alternating scull '+id);
  assert.ok(Math.abs(last.x-11)<.00001);
  // Interrupt, rather than finish, several alternating strokes. Flight
  // coordinates must include the last kick and exactly one surface bob.
  for(const phase of [.13,.41,1.08,1.69]){
    const t=tr.start+tr.lead+(1+phase)/tr.hz;
    const b={...a},before=read(t);
    if(before.water.dive&&before.water.feed>.12)continue;
    b.at=[before.x,before.water.line,before.z];
    W.start(b,[15,.2,1],t,'flight');
    checkTakeoff(before,W.sample(id,t,b),id,t);
  }
  lines++;
}
assert.ok(rates[60]>rates[57]&&rates[57]>rates[32]&&rates[109]>rates[34]);
for(const id of [57,60])for(const rate of [-.14,.126]){
  const f=F.dayFlock([{id,home:[3,0,0],refuge:[-3,0,0],size:1,face:1,
    pond:[0,0,3,1.8,rate,.68],phase:.41}],()=>-1);
  const a=f.members[0],read=t=>f.sample(a,t,{yaw:2*t}),cache={};
  let last,ring;
  for(let i=0;i<42*40;i++){
    const t=i/40;
    f.step(t);
    const p=inspect(read,t,i,cache),w=p.water;
    assert.equal(p.mode,'swim');
    assert.ok(Math.abs((p.x/3)**2+(p.z/1.8)**2-1)<1e-9);
    if(last){
      const d=Math.hypot(p.x-last.x,p.z-last.z);
      if(d>1e-5){
        const heading=Math.atan2(p.z-last.z,p.x-last.x);
        assert.ok(Math.abs(angle(p.bearing,heading))<.07,'pond side slip '+[id,t]);
      }
      assert.ok(d<.016);
      if(id===57&&w.feed>.92){assert.ok(d<.000001);pauses++}
    }
    if(w.impact){
      if(ring&&ring.rising===w.rising){
        assert.ok(Math.hypot(w.impact.x-ring.x,w.impact.z-ring.z)<.000001,'drifting dive');
        impacts++;
      }
      ring={...w.impact,rising:w.rising};
    }else ring=null;
    last=p;
  }
  const t=42.05,before=read(t);
  assert.ok(f.launch(a.key,t));
  checkTakeoff(before,read(t),id,t);
}
assert.ok(lines>40&&contacts>800&&turns>60&&impacts>65&&pauses>100&&distance<.000001);
console.log('PASS',{lines,lanes:kicks.size,samples,contacts,distance,turns,impacts,pauses});
