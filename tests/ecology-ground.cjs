// Compare both feet of the stone-to-stone route with actual instanced rock caps.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
let seed=3822;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const math=Object.create(Math);math.random=random;
const code=['patina','groundcover','fishing','trail','lowlands','lakebench','laketrees','lake','heng','catalog','wildlife','flight','shushan']
  .map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {H,F,B}=vm.runInNewContext(code+'\n;({H:Heng,F:FieldFlock,B:BirdFlight})',
  {THREE,document,atob,setTimeout,Math:math,matchMedia:()=>({matches:false})});
const scene=new THREE.Scene(),land=H.create(scene,images);
scene.updateMatrixWorld(true);
const stones=scene.children.filter(o=>o.isInstancedMesh&&o.geometry.type==='IcosahedronGeometry');
const checked=new Set(),ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.13);
let visits=0;
for(let i=0;i<100;i++){
  const seats=H.rockVisitors(random);
  if(!seats.length)continue;
  visits++;
  const flock=F.dayFlock(seats,H.feedingY),a=flock.members[0],span=3.2+.33*Math.sin(a.phase);
  for(const [t,index] of [[.6,0],[1,1],[span+1,0]]){
    const p=flock.sample(a,t);
    assert.ok([p.x,p.y,p.z].every((v,k)=>Math.abs(v-a.stones[index][k])<1e-9));
    assert.ok(p.y>H.waterAt(p.x,p.z));
    if(checked.has(a.stones[index]))continue;
    ray.ray.origin.set(p.x,p.y+.06,p.z);
    assert.ok(ray.intersectObjects(stones,false).some(h=>Math.abs(h.point.y-p.y)<.002));
    checked.add(a.stones[index]);
  }
  const p=flock.sample(a,.795);
  assert.deepEqual(p,flock.sample(a,.795));
  assert.equal(p.action.stage,'跨石短跳');
  assert.ok(Math.abs(p.y-(a.stones[0][1]+a.stones[1][1])/2-.34)<1e-5);
}
assert.ok(checked.size>=6&&visits>30&&visits<90);
console.log('Stone hops',visits,'/ 100, verified rock caps',checked.size);
land.dispose?.();
for(const id of [1,9,22]){
  const soil=(x,z)=>.05*x+.006*z;
  const f=F.dayFlock([{id,home:[0,0,0],refuge:[6,0,8],size:1,face:1,phase:.93,feeding:true}],soil);
  const a=f.members[0],stages=new Set(),eye=id===9?[.6688,.2]:[.8256,.1217];
  const rig=id===22?null:B.plumage(id,eye);
  let crest=0,previous;
  for(let i=0;i<2400;i++){
    const t=i/60,p=f.sample(a,t);
    assert.deepEqual(p,f.sample(a,t));
    assert.ok(p.y>=soil(p.x,p.z)&&p.y<=soil(p.x,p.z)+.11);
    if(previous)assert.ok(Math.abs(p.x-previous.x)<.046);
    previous=p;
    stages.add(p.action.stage);
    if(p.action.crest>.5)crest++;
    if(!rig)continue;
    rig.project(p.action);
    const [u,v]=rig.source(...eye);
    assert.ok(Math.hypot(u-eye[0],v-eye[1])<1e-5);
    const {indices,pos}=rig;
    for(let j=0;j<indices.length;j+=3){
      const q=3*indices[j],b=3*indices[j+1],c=3*indices[j+2];
      assert.ok((pos[b]-pos[q])*(pos[c+1]-pos[q+1])>(pos[c]-pos[q])*(pos[b+1]-pos[q+1]),'plumage fold');
    }
  }
  for(const stage of id===1?['快跑','急停','短跳','啄虫','摆尾']:id===9?['迈步','探土','仰头吞咽','开冠']:['行走','跳跃','歪头听虫','翻找落叶','啄食'])assert.ok(stages.has(stage),stage);
  if(id===9)assert.ok(crest>0&&crest<180);
  console.log(id,[...stages]);
}
