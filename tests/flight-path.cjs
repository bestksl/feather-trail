const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=['catalog','wildlife'].map(name=>fs.readFileSync(path.join(__dirname,'../web/'+name+'.js'),'utf8')).join('\n');
// Two perches at equal range reveal whether a practice flight only pans
// sideways. Other perches are behind the observer for the room circuits.
const from=[-3,1,-10],to=[3,1,-10];
const perches=[from,to,...Array.from({length:10},(_,i)=>[i*3,2,20])];
const Shushan={spots:id=>id===18?perches:perches.map(([x,y,z])=>[x+id*10,y,z])};
function create(reduced){
  const math=Object.assign(Object.create(Math),{random:()=>.5});
  const sim=vm.runInNewContext(source+'\nWildlife',{Math:math,Trail:{perches:()=>perches},Shushan});
  sim.reset(4,reduced,1);
  return sim;
}
// A woodpecker's claws stay on the same spot through a burst of taps.
{
  const birds=create(false);
  const at=Object.assign([1,2,3],{trunk:[1.2,3]});
  const actor={id:11,at,phase:.42,face:1,size:1,landed:0,look:100,span:1,stretch:0};
  const frames=Array.from({length:1400},(_,i)=>birds.sample(11,i/100,actor));
  assert(frames.every(p=>p.trunk===at.trunk&&p.x===1&&p.y===2&&p.z===3));
  assert(frames.some(p=>Math.abs(p.tilt)>.39));
  assert(frames.filter((p,i)=>i&&Math.abs(p.tilt)<.26&&Math.abs(frames[i-1].tilt)>=.26).length>=3);
  assert.equal(birds.sample(18,2,actor).tilt,0);
  const trip={type:'flight',from:at,to,start:0,duration:4,height:1.6,glide:true,rate:5,bend:.1};
  assert.equal(birds.sample(11,2,{...actor,trip}).tilt,0);
}
const sim=create(true);
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
function checkHeading(sample,t){
  const p=sample(t),a=sample(t-.001),b=sample(t+.001);
  const alignment=((b.x-a.x)*p.dx+(b.z-a.z)*p.dz)/(distance(a,b)*Math.hypot(p.dx,p.dz));
  assert.ok(alignment>.995,'the bird must face along its curved path');
  for(const field of ['bank','pitch','shoulder','tip','pull','glide','enter','leave']){
    assert.ok(Number.isFinite(p.action[field]),field);
  }
  return p;
}

// Compare the same flight between branches across species and turn sides.
function crossing(id,rate,bend){
  const trip={type:'flight',from,to,start:0,duration:4,height:1.6,glide:true,rate,bend};
  const actor={id,at:from,phase:1.3,trip,face:1,size:1};
  const sample=t=>sim.sample(id,t,actor);
  const frames=Array.from({length:79},(_,i)=>checkHeading(sample,(i+1)/20));
  for(const [t,target] of [[0,from],[4,to]]){
    const p=sample(t);
    assert.ok(Math.hypot(p.x-target[0],p.y-target[1],p.z-target[2])<1e-6,'perch moved');
    assert.ok(Math.abs(p.action.bank)<.01,'wings should level at the perch');
  }
  assert.ok(distance(sample(3.8),sample(4))<.65*distance(sample(1.8),sample(2)),'slow before touchdown');
  assert.ok(frames.some(p=>p.action.pitch<-.05)&&frames.at(-1).action.pitch>.1,'flare after descent');
  assert.ok(frames[0].dz*frames.at(-1).dz<0,'heading should change through the turn');
  return {height:Math.max(...frames.map(p=>p.air)),coast:frames.filter(p=>p.action.glide>.5).length,
    bank:sample(2).action.bank};
}
const pitta=crossing(18,5,.13),opposite=crossing(18,5,-.13);
assert.ok(pitta.bank*opposite.bank<0,'bank into opposite turns');
assert.ok(crossing(0,5,.13).height<pitta.height,'kingfishers should skim lower');
assert.ok(crossing(6,2.4,.13).coast>crossing(7,4.5,.13).coast,'egrets should glide longer than ducks');

assert.ok(sim.launch(18,0,{x:0,z:0}));
const sample=t=>sim.sample(18,t);
const radial=[];
for(let i=1;i<=240;i++){
  const t=i/20;
  sim.step(t);
  if(sample(t).mode==='rest')break;
  const p=checkHeading(sample,t);
  radial.push((p.x*p.dx+p.z*p.dz)/(Math.hypot(p.x,p.z)*Math.hypot(p.dx,p.dz)));
}
assert.ok(Math.min(...radial)<-.35&&Math.max(...radial)>.35,'practice must include approach and departure');
assert.equal(sample(12).mode,'rest','practice bird did not land');
assert.ok(distance(sample(12),{x:to[0],z:to[2]})<1e-6,'practice should reach the intended perch');

// A late joiner with a different local clock and update cadence must see
// the same pose, including the shared takeoff and the next scheduled flight.
const host=create(false),peer=create(true),commands={18:2.6};
const pose=p=>[p.mode,p.x,p.y,p.z,p.dx,p.dz,p.wing,p.action?.bank,p.action?.pitch,p.action?.shoulder,p.action?.tip];
for(let i=0;i<=500;i++){
  const t=i/10;
  host.syncRoom(t,commands);
  if(i<35||i%5)continue;
  peer.syncRoom(t,commands);
  const a=host.sample(18,t+10),b=peer.sample(18,t-3);
  if(i===35)assert.equal(a.mode,'flight','late join did not exercise a shared takeoff');
  assert.deepEqual(pose(a),pose(b),'room pose diverged at '+t);
}
console.log('Flight paths, headings, species movement, landing and room clocks passed.');
