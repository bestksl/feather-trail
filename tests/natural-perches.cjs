// Test the expanded daytime forest, including the gap after leaving a compact room.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict'),THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const expanded=true;
const sources=['fishing','green','woodland','ridge','kaifuhalls','kaifuforest','kaifu','shushangates','westpark',...(expanded?['dashuheight','monkeypark','foothills','dashu','dashuscene']:[]),'shushan','trail','catalog','wildlife']
  .map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
let seed=2085;
const math=Object.create(Math);
math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const {Shushan:S,Wildlife:W,Catalog}=vm.runInNewContext(sources+'\n({Shushan,Wildlife,Catalog})',
  {THREE,document,atob,Math:math,matchMedia:q=>({matches:q.includes('coarse')})});
assert.equal(S.forest().length,0);
assert.equal(S.spots(22).length,0);
const scene=new THREE.Scene(),land=S.create(scene,images,false,1);
const {tree,litter}=S.anchors;
const shapes=new Set(tree.map(p=>p.style).filter(Number.isInteger));
const layers=new Set(tree.map(p=>p.layer));
console.log(shapes.size,layers,tree.length,litter.length);
assert.equal(shapes.size,24);
for(const name of ['low','fork','crown','top'])assert.ok(layers.has(name),name);
assert.ok(litter.length>25);
const trunks=land.obstacles.filter(o=>o.bark).map(o=>o.bark);
const reset=()=>{
  W.reset(4,false,1,trunks,land.lakeLife,land.roost.members);
  W.populate(W.lineup(4,1));
};
reset();
assert.ok(!W.ids().includes(18)&&W.exchange(18));
const {roost}=land;
const ground=roost.members.filter(a=>a.flock==='sparrow');
assert.ok([22,23,24].some(i=>ground.filter(a=>a.stop===i).length>=6));
assert.equal(new Set(ground.map(a=>a.refuge)).size,ground.length);
assert.ok(roost.members.some(a=>a.flock==='magpie'));
const first=ground.find(a=>a.fields&&a.spots.length>1),home=first.home;
const neighbours=ground.filter(a=>a.stop===first.stop);
const walker={x:home[0],y:home[1]+1.62,z:home[2]};
roost.step(0,walker);
roost.step(.4,walker);
assert.ok(neighbours.every(a=>a.trip?.to===a.refuge));
for(let t=1;t<16;t++)roost.step(t,walker);
assert.ok(neighbours.every(a=>a.away&&!a.trip));
walker.x+=21;
for(let t=16;t<27;t++)roost.step(t,walker);
assert.ok(neighbours.every(a=>!a.away&&!a.trip));
assert.notEqual(first.home,home);
assert.ok(neighbours.some(a=>roost.sample(a,a.landed+1.14).action.stage==='啄食'));
walker.x=home[0]+26;
for(let t=27;t<100;t+=.25)roost.step(t,walker);
assert.ok(neighbours.some(a=>a.fields[1].includes(a.home)),'moved to another food patch');
const locations=new Set();
for(let i=0;i<18;i++){
  reset();
  const p=W.sample(22,0);
  locations.add(p.x+','+p.z);
}
assert.ok(locations.size>=9);
for(let id=0;id<Catalog.length;id++){
  const [layer,pause,short]=W.habit(id);
  assert.ok(layer&&pause>0&&short>0&&short<1);
}
const a={id:22,at:litter[0],face:1,landed:0,phase:1,size:1,span:1,look:1,stretch:.01};
for(const [time,stage] of [[.35,'行走'],[.97,'跳跃'],[1.83,'啄食'],[2.82,'警戒']]){
  const p=W.sample(22,time,a);
  assert.deepEqual(W.sample(22,time,a),p);
  assert.equal(p.action.stage,stage);
  assert.ok(p.gait.feet.every(f=>Number.isFinite(f.y)));
  assert.ok(p.y>=a.at.soil(p.x,p.z));
}
let stops=0,close=0;
for(const st of S.stations){
  const t=++stops*2;
  W.step(t,()=>{},{...st,y:S.floor(st.x,st.z)+1.62,yaw:st.yaw||0});
  const resting=W.ids().map(id=>W.sample(id,t)).filter(p=>p.mode==='rest');
  if(resting.some(p=>Math.hypot(p.x-st.x,p.z-st.z)<38))close++;
  resting.forEach((a,i)=>resting.slice(0,i).forEach(b=>{
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1,'overlap at '+st.name);
  }));
}
console.log({stops,close,locations:locations.size});
assert.ok(close>stops*.6);
const world=fs.readFileSync(path.join(__dirname,'../web/world.js'),'utf8');
const separate=vm.runInNewContext(world.slice(world.indexOf('function separate('),world.indexOf('function flock('))+';separate',{cam:{focusKey:2},lengths:[.28,.33,.55]});
const bird=key=>({id:key,key,x:1,y:1,z:1});
const frame=[bird(1),bird(2),{...bird(0),z:5}];
frame.offscreen=[bird(0)];
const kept=separate(frame);
assert.deepEqual(kept.map(b=>b.key),[2,0]);
assert.equal(kept.offscreen.length,0);
// Two distinct positions can still cover each other at a long lens.
const body=(key,depth,left=10)=>({...bird(key),z:depth,visible:true,depth,left,sy:12,sw:52,sh:42});
const front=body(0,21),back=body(1,23.3,19),target=body(2,23.3,19);
for(const pair of [[front,back],[back,front]])assert.deepEqual(separate(pair),[front]);
assert.deepEqual(separate([front,target]),[target]);
assert.equal(separate([front,body(1,23,45)]).length,2,'partial contact');
assert.equal(separate([front,body(1,35)]).length,2,'distant background');
assert.equal(separate([front,{...back,flight:true}]).length,2,'flight across line of sight');
console.log('PASS natural branches, occupied space, ground gait, close encounters and photo consistency');

// Revisit in the same season. Roadside trunks and collision footprints stay
// fixed while the actual contacts and branching patterns change.
const firstTrees=tree.map(p=>[p.tree,...p,p.style]);
const second=S.create(new THREE.Scene(),images,false,1);
const again=S.anchors.tree;
assert.equal(again.length,firstTrees.length);
let reshaped=0,moved=0;
for(const [i,p] of again.entries()){
  const [key,x,y,z,style]=firstTrees[i];
  assert.equal(p.tree,key);
  if(p.style!==style)reshaped++;
  if(Math.hypot(p[0]-x,p[1]-y,p[2]-z)>.12)moved++;
}
assert.ok(reshaped>again.length*.8&&moved>again.length*.7);
console.log({reshaped,moved,total:again.length});
const active=S.forest();
assert.ok(active.length);
land.dispose();
assert.equal(S.forest(),active);
second.dispose();
assert.equal(S.forest().length,0);
assert.equal(S.spots(22).length,0);
console.log('PASS old scene disposal and room handoff');
