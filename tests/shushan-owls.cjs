// Exercise the real terrain, night roosts, guide IDs and flight clock.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict'),THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const expanded=process.argv.includes('--expanded');
const sources=['fishing','green','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark',...(expanded?['dashuheight','monkeypark','foothills','dashu','dashuscene']:[]),'shushan','trail','catalog','wildlife']
  .map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
let seed=2085;
const math=Object.create(Math);
math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const {Shushan:S,Wildlife:W,Catalog}=vm.runInNewContext(sources+'\n({Shushan,Wildlife,Catalog})',
  {THREE,document,atob,Math:math,matchMedia:q=>({matches:q.includes('coarse')})});
const owls=[27,28,...Array.from(Catalog.keys()).filter(i=>/鸮|鸺鹠/.test(Catalog[i].name))];
assert.equal(owls.length,12);
for(const id of Catalog.keys())assert.equal(W.owlStop(id)!=null,owls.includes(id),Catalog[id].latin);
const gates=[22,23,24].map(i=>S.stations[i]);
function deep(x,z){
  for(const gate of gates)assert(Math.hypot(x-gate.x,z-gate.z)>120,'owl near '+gate.name);
  assert(expanded?[8,13].some(i=>Math.hypot(S.stations[i].x-x,S.stations[i].z-z)<19):x<-70&&Math.abs(z)<45,'outside forest '+[x,z]);
}
const scene=new THREE.Scene(),land=S.create(scene,images,true,1);
scene.updateMatrixWorld(true);
// Check the final instanced leaf planes, independently of trunk collisions.
const leaves=[];
if(expanded){
  scene.traverse(o=>{
    if(!o.isInstancedMesh||o.name!=='林冠')return;
    const m=new THREE.Matrix4();
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);
      const centre=new THREE.Vector3().setFromMatrixPosition(m);
      if([8,13].some(k=>Math.hypot(centre.x-S.stations[k].x,centre.z-S.stations[k].z)<40)){
        leaves.push(m.clone().invert());
      }
    }
  });
  assert.ok(leaves.length);
}
const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.24);
for(const id of [27,28]){
  const stand=S.spots(id,W.owlStop(id));
  assert.equal(stand.length,expanded?9:6);
  for(const [x,y,z] of stand){
    deep(x,z);
    for(const inverse of leaves){
      for(const height of [.12,.34,.49]){
        const p=new THREE.Vector3(x,y+height,z).applyMatrix4(inverse);
        assert.ok(Math.abs(p.x)>.5||Math.abs(p.y)>.5||Math.abs(p.z)>.05,'foliage through owl '+[x,y,z]);
      }
    }
    ray.ray.origin.set(x,y+.16,z);
    const hit=ray.intersectObjects(land.occluders,false)[0];
    assert(hit&&Math.abs(hit.point.y-y)<.005,'missing branch '+[x,y,z]);
  }
}
const fixed=land.roost.members.filter(a=>owls.includes(a.id));
assert(fixed.length>0);
for(const a of fixed){
  assert((expanded?[8,13]:[10,16,17]).includes(a.stop));
  for(const [x,y,z] of [a.home,a.refuge])deep(x,z);
}
assert(land.roost.members.some(a=>a.stop===26&&a.id===29),'wetland night heron');
const seen=new Set();
for(let season=0;season<4;season++){
  W.reset(5,false,season);
  assert.equal(W.lineup(5,season)[0],29);
  const visitors=owls.filter(id=>id>=30&&W.present(id,season));
  for(const gate of gates){
    for(const id of visitors)assert(!W.exchange(id,null,gate),'target must not summon owl at gate');
    for(const id of owls)assert.equal(W.nearby(id,gate),false);
  }
  for(const id of visitors)assert(W.exchange(id,null,S.stations[W.owlStop(id)]),Catalog[id].name);
  const calls=[];
  for(let i=0;i<1800;i++){
    const t=i/10,viewer=gates[Math.floor(i/600)];
    W.step(t,(type,id)=>calls.push(id),viewer);
    for(const id of W.ids()){
      if(!owls.includes(id))continue;
      const b=W.sample(id,t),s=S.stations[W.owlStop(id)];
      deep(b.x,b.z);
      assert(Math.hypot(b.x-s.x,b.z-s.z)<19,'flight left stand');
      if(b.mode==='flight')seen.add(id);
    }
  }
  assert(!calls.some(id=>owls.includes(id)),'owl heard at entrance');
}
assert.deepEqual(seen,new Set(owls));
land.dispose();
console.log('PASS night forest perches, all '+owls.length+' owls, four seasons, three gates and 12 simulated minutes');
