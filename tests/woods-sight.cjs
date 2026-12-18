// The trail has many transformed instances of one high-detail trunk mesh.
// Compare the game's shortcut with unmodified Three raycasts in map order.
// Run with node tests/woods-sight.cjs. No renderer or Gaussian download needed.
const T=require('../web/three.js'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const nativeRaycast=T.Mesh.prototype.raycast;
const source=['green','grove','gaussian','woodland'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const {Woodland,GROVE,TrailGS}=new Function('THREE','window','SceneQuality','matchMedia',
  source+'\nreturn {Woodland,GROVE,TrailGS}')(T,{addEventListener(){}},{},()=>({matches:true}));
// Keep the actual Gaussian branch height correction used by the AF tubes.
TrailGS.attach=()=>({dispose(){}});
const scene=new T.Scene(),images=new Proxy({},{get:()=>({width:40,height:40})});
const land=Woodland.create(scene,images,{width:844,height:390});
scene.updateMatrixWorld(true);
const meshes=land.occluders.slice();
assert.equal(meshes.length,GROVE.trees.length+GROVE.masks.length+GROVE.stems.length/10);
assert.equal(GROVE.perches.length,12);
const rays=[];
const views=[[0,1.62,10.35],[0,1.62,4],[0,1.62,14],[-1.1,1.62,8.5],[1.1,1.62,8.5],
  [-1.5,1.02,2],[1.5,1.02,12]];
for(const eye of views){
  const origin=new T.Vector3(...eye);
  for(const [i,[x,y,z]] of GROVE.perches.entries()){
    const dir=new T.Vector3(x,y+.16,z).sub(origin),far=dir.length()-.035;
    rays.push({name:'perch '+i+' from '+eye,probe:new T.Raycaster(origin,dir.normalize(),.02,far)});
  }
}

// Aim through each trunk, then bracket its first surface with millimetre
// near/far offsets. The local trunk space differs in scale and yaw per tree.
for(const [i,[x,z]] of GROVE.trees.entries()){
  const origin=new T.Vector3(x-Math.sign(x)*1.6,.5,z);
  const dir=new T.Vector3(Math.sign(x),0,0);
  const hits=[];
  nativeRaycast.call(meshes[i],new T.Raycaster(origin,dir,.02,3.2),hits);
  assert.ok(hits.length,'missed trunk '+i);
  const d=Math.min(...hits.map(hit=>hit.distance));
  for(const [kind,near,far] of [['through',.02,3.2],['before',.02,d-.001],
    ['surface',d-.001,d+.001],['clipped',d+.001,d+.002]]){
    rays.push({name:'tree '+i+' '+kind,probe:new T.Raycaster(origin,dir,near,far)});
  }
}
for(const [i,p] of GROVE.perches.entries()){
  const origin=new T.Vector3(...p);origin.y+=.2;
  rays.push({name:'landing '+i,probe:new T.Raycaster(origin,new T.Vector3(0,-1,0),.02,.4)});
}

function original(probe){
  const hits=[];
  for(const mesh of meshes){
    if(!probe.layers.test(mesh.layers))continue;
    nativeRaycast.call(mesh,probe,hits);
    if(hits.length)return true;
  }
  return false;
}
function sample(blocked){
  const start=performance.now(),answers=rays.map(({probe})=>blocked(probe));
  return {answers,ms:+(performance.now()-start).toFixed(2)};
}
const expected=sample(original);
const actual=sample(probe=>land.blockedRay(probe));
const count=expected.answers.filter(Boolean).length;
const perches=expected.answers.slice(0,views.length*GROVE.perches.length);
assert.ok(perches.includes(true)&&perches.includes(false),'cover visible and hidden perches');
for(const [i,{name}] of rays.entries())assert.equal(actual.answers[i],expected.answers[i],name);
console.log('Woodland',{rays:rays.length,blocked:count,originalMs:expected.ms,indexedMs:actual.ms});
land.dispose();
