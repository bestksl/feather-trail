// Run with node tests/westpark.cjs from the repository root.
const T=require('../web/three.js'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64})});
const sources=['fishing','green','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {S,P}=vm.runInNewContext(sources+';({S:Shushan,P:WestPark})',{THREE:T,document,atob,matchMedia:()=>({matches:false})});
const scene=new T.Scene(),land=S.create(scene,images,false,1);
const blocked=(x,z)=>land.obstacles.find(o=>Math.hypot(x-o.x,z-o.z)<.68+o.r);
for(let i=0;i<P.stations.length;i++){
  const s=P.stations[i];
  assert.equal(S.stations[25+i],s);
  assert.ok(S.walkable(s.x,s.z)&&!blocked(s.x,s.z),s.name);
}
assert.equal(P.floor(-455,174),undefined);
assert.equal(S.walkable(-385,158),false);
assert.equal(S.walkable(-385,174),true);
assert.equal(S.walkable(-413,176.36),false);
assert.equal(S.walkable(-356,176.36),true);
assert.equal(S.walkable(-456,97),false);
assert.equal(S.walkable(-356,169),true);
for(const path of P.paths){
  let peak=0,length=0;
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i],d=Math.hypot(a-x,b-z),n=Math.ceil(d/.1);
    length+=d;
    let prev=S.floor(x,z);
    for(let k=1;k<=n;k++){
      const u=x+(a-x)*k/n,v=z+(b-z)*k/n,h=S.floor(u,v);
      peak=Math.max(peak,Math.abs(h-prev)*n/d);
      prev=h;
      assert.ok(S.trail(u,v)<1.8&&S.walkable(u,v),'water at '+[u,v]);
      const obstacle=blocked(u,v);
      assert.ok(!obstacle,'blocked at '+[u,v]+' by '+JSON.stringify(obstacle));
    }
  }
  console.log('Trail',length.toFixed(1),'m, steepest sample',(peak*100).toFixed(1)+'%');
  assert.ok(peak<.28,'abrupt side trail transition');
}
for(const name of ['西扩湿地','祥云广场','桃花岛木栈道','水岸芦苇'])assert.ok(scene.getObjectByName(name));
assert.equal(scene.getObjectByName('西扩湿地').material,scene.getObjectByName('Shufeng Bay').material);
scene.updateMatrixWorld(true);
for(const stop of [25,26,27,28]){
  const bird=land.roost.members.find(a=>a.stop===stop&&!a.pond);
  assert.ok(bird,'no bird at '+stop);
  for(const [x,y,z] of [bird.home,bird.refuge]){
    const down=new T.Raycaster(new T.Vector3(x,y+.05,z),new T.Vector3(0,-1,0),0,.12);
    const foot=down.intersectObjects(land.occluders,false)[0];
    assert.ok(foot&&Math.abs(foot.point.y-y)<.006,'missing perch under '+[stop,x,y,z]);
  }
}
assert.equal(P.shorelines.filter(a=>a.land).length,3);
assert.equal(S.walkable(-430,138),true,'west islet');
assert.equal(S.walkable(-417,135),false,'plaza pond');
assert.equal(S.walkable(-419,192),false,'south wetland');
for(const pts of P.walkways)for(const [x,z] of pts)assert.ok(P.board(x,z)&&S.walkable(x,z));
assert.ok(P.board(-382,174));
assert.ok(!P.board(-447,174));
const waterbirds=land.roost.members.filter(m=>m.stop>=25&&m.pond);
assert.equal(waterbirds.length,4);
for(const {pond:[x,z,rx,rz],refuge:[u,y,v]} of waterbirds){
  assert.equal(y,12.12);
  assert.ok(!S.walkable(u,v)&&S.floor(u,v)<12.12,'refuge above water');
  for(let i=0;i<128;i++){
    const a=Math.PI*i/64,p=x+rx*Math.cos(a),q=z+rz*Math.sin(a);
    assert.ok(!S.walkable(p,q)&&S.floor(p,q)<12.12,'waterbird on dry land');
  }
}
const flowers=scene.getObjectByName('湿地荷花').geometry;
flowers.computeBoundingBox();
assert.ok(flowers.boundingBox.min.y>=12.119&&flowers.boundingBox.min.y<12.133);
assert.ok(flowers.boundingBox.max.y<12.38,'floating lotus');

// A peach / cherry bird has to land on a physical fork at both ends.
scene.updateMatrixWorld(true);
const canopy=land.roost.members.filter(a=>a.stop>=27&&a.canopy&&!a.flock);
assert.equal(canopy.filter(a=>a.stop===27).length,5);
assert.equal(canopy.filter(a=>a.stop===28).length,3);
assert.ok(S.forest().length>=12);
for(const [x,y,z] of [...canopy.flatMap(a=>[a.home,a.refuge]),...S.forest()]){
  const ray=new T.Raycaster(new T.Vector3(x,y+.05,z),new T.Vector3(0,-1,0),0,.11);
  assert.ok(ray.intersectObjects(land.occluders,true).some(hit=>Math.abs(hit.point.y-y)<.01),'missing fork '+[x,y,z]);
}

// Roll the same site across outings. Quiet days and different flock sizes
// must both be possible, with separate escape branches for each sparrow.
let seed=123;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const trees=Array.from({length:6},(_,i)=>new T.Vector3(-357,15,169+i));
const sites=[{kind:'peach',point:[-364.55,0,170.82]}],counts=new Set();
for(let i=0;i<200;i++){
  const flock=S.sparrowFlocks(sites,trees,S.floor,p=>p.toArray(),[],rng);
  counts.add(flock.length);
  assert.ok(!flock.length||flock.length>=2&&flock.length<=5);
  assert.equal(new Set(flock.map(a=>a.refuge.join(','))).size,flock.length);
  assert.ok(flock.every(a=>a.id===4&&a.feeding&&S.walkable(a.home[0],a.home[2])));
}
assert.ok(counts.has(0)&&counts.size>=3);
const {Wildlife,actor,impact}=require('./feeding-habitat.cjs');
Wildlife.reset(4,false,1,[],land.lakeLife);
const basin=land.lakeLife.basins[0],{wet,line,posts}=basin.feeding;
for(const [id,points] of [[0,posts.slice(0,2)],[178,basin.visitor]]){
  let caught=0;
  for(const at of points){
    assert.ok(at[1]>line);
    for(let phase=0;phase<12;phase++){
      const a=actor(id,at,phase),t=impact(a);
      if(!t)continue;
      const p=Wildlife.sample(id,t+.25,a);
      assert.ok(p.spray.y===line&&wet(p.spray.x,p.spray.z));
      if(p.fish){caught++;break}
    }
  }
  assert.ok(caught,'no catch in elevated wetland for '+id);
}
console.log('PASS blossom perches, variable roadside flocks and elevated wetland dives');
