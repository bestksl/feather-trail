// Observe an interrupted hop, a neighbour outside the direct alarm radius,
// a retreat without flushing, then a full departure and safe return.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),math=Object.create(Math);
let seed;
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const code=['catalog','wildlife','flight','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {F,W,B,C}=vm.runInNewContext(code+'\n;({F:FieldFlock,W:Wildlife,B:BirdFlight,C:Catalog})',
  {THREE,Math:math,atob,matchMedia:()=>({matches:false})});
const soil=(x,z)=>0;
function visit(hz){
  seed=618;
  const seats=[0,1,2].map(i=>{
    const home=[i*1.45,.013,-i*1.6],refuge=[-3+i*4,2.3,-8-i];
    return {id:4,stop:0,feeding:true,flock:'sparrow',size:1,phase:i*.24,face:1,home,
      spots:[home],refuge,rests:[refuge]};
  });
  const f=F.dayFlock(seats,soil),cam={x:0,y:1.62,z:9.3,walked:0,flushRadius:6.2};
  const logs=f.members.map(()=>({})),frames=[];
  for(let j=0;j<=hz*21;j++){
    const t=j/hz;
    if(t>=.1&&t<.2)Object.assign(cam,{z:9.3-(t-.1)*3,velocityZ:-3,walked:.3});
    if(t>=.2&&t<4)Object.assign(cam,{z:9,velocityZ:0});
    if(t>=4&&t<5.5)Object.assign(cam,{z:9-3*(t-4),velocityZ:-3});
    if(t>=5.5&&t<10)Object.assign(cam,{z:4.5,velocityZ:0});
    if(t>=10)Object.assign(cam,{z:Math.min(14,4.5+3*(t-10)),velocityZ:t<13?3:0});
    f.step(t,cam);
    for(const [i,a] of f.members.entries()){
      const p=f.sample(a,t,cam),log=logs[i];
      assert.deepEqual(f.sample(a,t,cam),p);
      if(p.action?.stage==='抬头警戒')log.warn??=t;
      if(t>.55&&t<.74){
        assert.equal(p.action.stage,'抬头警戒');
        assert.equal(p.gait.dip,0);
        assert.ok(p.gait.hop<1e-10,'interrupted hop must land');
        log.pause??=p.x;assert.ok(Math.abs(log.pause-p.x)<1e-6,'drift during alert');
      }
      if(t>.9&&t<4&&p.action.stage==='啄食')log.resumed??=t;
      if(t<4)assert.ok(!a.trip&&!a.away);
      if(t<.3&&i===1)assert.equal(W.alarm(4,...a.home,cam,null,true),0);
      if(a.trip&&!a.away){log.fly??=a.trip.start;assert.equal(log.fly,a.trip.start)}
      if(a.away&&!a.trip)log.landed??=a.landed;
      if(a.away&&a.trip)log.returned??=a.trip.start;
      if(t>7&&t<10)assert.ok(a.away&&!a.trip);
      if(t>19)assert.ok(!a.away&&!a.trip);
      if(i===0&&t<.8&&j%(hz/30)===0)frames.push([p.x,p.y,p.z]);
    }
  }
  assert.ok(logs[0].warn<logs[1].warn&&logs[1].warn<logs[2].warn);
  for(const log of logs)assert.ok(log.warn<log.resumed&&log.resumed<log.fly&&log.fly<log.landed&&log.returned>10);
  console.log(hz,'Hz notices',logs.map(a=>a.warn),'returns',logs.map(a=>a.returned));
  return frames;
}
const trace=visit(30);
for(const hz of [60,120])assert.deepEqual(trace,visit(hz));
// Every food item uses the actual projected bill and body scale. No
// time advance, food movement or camera drift on a repeated exposure.
const camera=new THREE.PerspectiveCamera(18,16/9,.01,80),view={w:1280,h:720};
camera.position.set(.24,.45,2.5);camera.lookAt(.24,.1,0);camera.updateMatrixWorld(true);
for(const id of [4,9,1,22]){
  const f=F.dayFlock([{id,feeding:true,home:[0,.013,0],refuge:[7,2,3],size:1,phase:.93,face:1}],soil);
  const a=f.members[0],food=B.morsel(id),length=C[id].length;
  const rig=id===22?B.thrush():B.forager(id,null,C[id].plateMm/1000/length);
  let contacts=0,toss=0,previous;
  for(let j=0;j<1440;j++){
    const p=f.sample(a,j/120),gait=p.gait,bite=gait.bite;
    if(previous!=null)assert.ok(Math.cos(gait.heading-previous)>.95,'abrupt turn');
    previous=gait.heading;
    if(!(bite>=0&&bite<1))continue;
    const b=rig.project(p,camera,view,2200,length);
    const eye=[b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]];
    assert.ok(B.hit({...b,rig},...eye));
    const hold=()=>food.userData.hold({gait,rig,length},bite);
    hold();
    const delta=food.position.clone().multiplyScalar(length).applyQuaternion(rig.q).add(rig.origin).sub(rig.bill);
    if(bite<.53){assert.ok(delta.length()<1e-6);contacts++}
    if(id===9&&bite>.61&&bite<.76)toss=Math.max(toss,delta.y);
    const pos=food.position.clone(),vertices=food.geometry.attributes.position.array.slice();
    hold();assert.deepEqual(food.position,pos);assert.deepEqual(food.geometry.attributes.position.array,vertices);
  }
  assert.ok(contacts>=10);
  if(id===9)assert.ok(toss>.01);
  console.log(id,food.name,contacts,'bill contacts, toss height',toss);
}
