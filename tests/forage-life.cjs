// The photographer stands just inside the retreat margin, outside alarm
// range. A time-lapse should still show feeding, short rests and returns.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),math=Object.create(Math);
let seed=386;
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const source=['catalog','wildlife','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const F=vm.runInNewContext(source+'\n;FieldFlock',{THREE,Math:math,atob,matchMedia:()=>({matches:false})});
function visit(){
  const seats=[-1.5,0,1.5].map((x,i)=>{
    const home=[x,.013,-8.1],far=[x,3,-19],near=[x,1.4,-10];
    return {id:4,stop:0,feeding:true,flock:'sparrow',phase:i*1.4,size:1,face:1,
      home,spots:[home,[x+.1,.013,-8.1]],refuge:far,rests:[far,near]};
  });
  const f=F.dayFlock(seats,()=>0),cam={x:0,y:1.62,z:0,walked:0,flushRadius:6.2};
  f.step(0,cam);
  // Force equal deadlines to stress simultaneous departures.
  for(const a of f.members)a.stay=6;
  return {f,cam};
}
for(const fps of [30,120]){
  const {f,cam}=visit(),departed=new Set(),returned=new Set(),used=new Set();
  if(fps===120)cam.walked=12;
  const alarms=[],last=new Map();
  for(let j=0;j<=fps*90;j++){
    const t=j/fps;
    f.step(t,cam,null,level=>alarms.push(level));
    assert.ok(f.members.some(a=>!a.trip&&!a.away),'whole flock left');
    assert.ok(f.members.filter(a=>a.trip&&!a.away).length<=1);
    for(const a of f.members){
      const p=f.sample(a,t);
      if(a.trip?.start===t){
        const q=last.get(a);
        assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.03,'jump at takeoff');
        if(!a.away){
          assert.ok(q.gait.load>.4&&q.gait.hop===0);
          if(!departed.has(a))assert.equal(a.trip.to,a.rests[1]);
          departed.add(a);used.add(a.trip.to);
        }else assert.ok(a.spots.includes(a.trip.to));
      }
      if(a.away&&!a.trip)assert.ok(a.rests.includes(a.at));
      if(!a.away&&!a.trip&&departed.has(a)&&p.action.stage==='啄食')returned.add(a);
      last.set(a,p);
    }
  }
  assert.equal(alarms.length,0);
  assert.ok(departed.size===3&&returned.size===3&&used.size>3);
  console.log(fps,'Hz: resumed feeding',returned.size,'reserved supports used',used.size);
}
// Acquiring focus or locking this individual during its crouch should
// cancel the voluntary departure. A real approach can still flush it.
for(const acquiring of [true,false]){
  const {f,cam}=visit(),first=f.members[0];
  f.step(6.05,cam);
  assert.ok(first.depart>6.05);
  cam.aiming=true;cam.focusKey=acquiring?null:first.key;
  for(let j=0;j<300;j++){
    f.step(6.1+j/30,cam);
    assert.ok(!first.trip&&!first.away);
  }
  Object.assign(cam,{aiming:false,focusKey:null,z:-6,walked:6});
  for(let i=0;i<15;i++)f.step(16.1+i/30,cam);
  assert.ok(f.members.every(a=>a.trip||a.away));
}
