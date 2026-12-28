// The shutter, live view and slow-motion capture all sample the same footholds.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=['catalog','wildlife'].map(k=>fs.readFileSync('web/'+k+'.js','utf8')).join('\n');
const {W,C}=vm.runInNewContext(source+'\n;({W:Wildlife,C:Catalog})',{atob});
const ids=C.flatMap((b,i)=>i===11||b.name?.includes('啄木鸟')?[i]:[]);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
let volleys=0,grips=0;
for(const id of ids)for(const radius of [.13,.24,.57]){
  const at=Object.assign([4+radius,1.78,-8],{trunk:[4,-8],bole:radius});
  const a={id,at,landed:.17,phase:.78+id*.19,face:1,size:1};
  const pose=t=>W.sample(id,t+a.landed,a);
  // Check both directions, including the exact boundary between cycles.
  let prev=pose(0),start=0,landed=0,from=prev;
  const rate=240;
  for(let i=1;i<=rate*9.2;i++){
    const t=i/rate,p=pose(t),moving=p.action.stage==='绕干';
    if(i%5===0)assert.deepEqual(p,pose(t),'repeated exposure changed pose');
    assert.ok(Math.abs(Math.hypot(p.x-4,p.z+8)-radius)<1e-9,'bark contact lost');
    assert.ok(distance(p,prev)<.006,'jump at cycle boundary or slide');
    if(moving&&!start){
      assert.ok(t-landed>.12,'no interval with both feet planted');
      from=prev;start=t;
    }else if(!moving&&start){
      assert.ok(t-start<.14,'prolonged sideways slide');
      assert.ok(distance(from,p)>.04&&distance(from,p)<.09,'oversized step');
      start=0;landed=t;grips++;
    }else if(!moving){
      assert.equal(distance(prev,p),0,'toes drift during pause or strike');
    }
    if(p.action.stage==='叩击'&&prev.action.stage!=='叩击')volleys++;
    prev=p;
  }
  assert.ok(distance(prev,pose(0))<1e-9);
  const taps=Array.from({length:221},(_,i)=>pose(i/48)).filter(p=>p.action.stage==='叩击');
  if(taps.length)assert.ok(Math.max(...taps.map(p=>p.tilt))-Math.min(...taps.map(p=>p.tilt))>.11);
}
assert.ok(ids.includes(11)&&volleys);
assert.equal(grips,ids.length*3*6);
console.log('PASS',ids.length,'woodpeckers,',grips,'short climbs,',volleys,'stationary volleys');
