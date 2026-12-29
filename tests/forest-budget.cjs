// Real Three instance transforms, independent of asset loading and the outing seed.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js'),SceneQuality={level:'high'},FramePace={scale:1};
const ForestLOD=vm.runInNewContext(fs.readFileSync(require.resolve('../web/forestlod.js'),'utf8')+'\nForestLOD',
  {THREE,SceneQuality,FramePace});
const treeKey=(x,z)=>Math.round(x*100)*1e6+Math.round(z*100);
function nursery(season=1,n=1){
  const scene=new THREE.Scene(),clusters=new Map(),perchRoots=new Map();
  const root={x:1,z:-155,bud:[1.6,3,-155]},key=treeKey(root.x,root.z);
  perchRoots.set(key,root);
  function patch(id,z,k){
    const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(),new THREE.MeshLambertMaterial(),k);
    const forms=[];
    for(let i=0;i<k;i++){
      const x=1+i*.5;
      trunks.setMatrixAt(i,new THREE.Matrix4().makeScale(.23,8,.23).setPosition(x,2.7,z));
      forms.push(0,10,1);
    }
    trunks.visible=false;
    clusters.set(id,{trunks,forms,parts:[trunks]});
    return trunks;
  }
  const local=patch(-1,-8,n);
  const remote=patch(-2,-155,1);
  const forest=ForestLOD.create({scene,clusters,mobile:true,season,treeKey,wood:new THREE.MeshLambertMaterial(),ground:()=>0,perchRoots,
    fronds:new THREE.MeshBasicMaterial(),canopy:new THREE.MeshBasicMaterial()});
  const camera=new THREE.PerspectiveCamera(58,2,.04,500);
  const twigs=scene.getObjectByName('近林 · 根与枝'),fans=scene.getObjectByName('近林 · 透光枝梢');
  function frame(z=0,target=false,freeze=false,altitude=1.6,pitch=0){
    camera.rotation.x=pitch;
    camera.position.set(1,altitude,z);camera.updateMatrixWorld(true);
    const bird=target?{key:0,tree:key,x:2,y:4,z:-155,height:.25}:null;
    forest.update(camera,altitude,bird,freeze);
    return twigs.count;
  }
  return {frame,twigs,remote,local,fans,camera,forest};
}
const {frame,twigs,remote}=nursery();
const full=frame(),stable=twigs.instanceMatrix.version;
assert.equal(full,25);
frame(.1);
assert.equal(twigs.instanceMatrix.version,stable);
assert.equal(frame(5),full,'hold detail while backing away to 13m');
assert.equal(frame(9),4,'simplify beyond 16m');
assert.equal(frame(5),4,'do not pop back at 13m');
assert.equal(frame(3),full,'restore inside 12m');
assert.equal(frame(35),0);
assert.equal(frame(),full);
assert.equal(remote.visible,false);
assert.ok(frame(0,true)>full,'a distant focused tree gains detail');
assert.ok(remote.visible,'remote perch sector retained');
assert.equal(frame(0,false),full);
assert.equal(remote.visible,false);
assert.equal(frame(0,false,false,110),0);
// A small rise or dip in the ground below the camera must not flip the
// entire detail pool. Force rescans too, so the frame cache cannot hide it.
const lift=nursery();
assert.equal(lift.frame(0,false,false,23),full);
const lowVersion=lift.twigs.instanceMatrix.version;
for(const h of [24.99,25.01,24.99,25.99])assert.equal(lift.frame(0,false,true,h),full);
assert.equal(lift.frame(1,false,false,25.5),full);
assert.equal(lift.twigs.instanceMatrix.version,lowVersion);
assert.equal(lift.frame(1,false,false,26),0);
for(const h of [25.01,24.99,25.01,24.01])assert.equal(lift.frame(1,false,true,h),0);
assert.equal(lift.frame(0,false,false,24.5),0);
assert.ok(lift.frame(0,true,false,24.5)>0,'lost focused tree above the canopy');
assert.equal(lift.frame(0,false,false,24.5),0);
assert.equal(lift.frame(0,false,false,24),full);
const dense=nursery(1,12);
assert.equal(dense.frame(),6*25+6*4);
SceneQuality.level='low';
assert.equal(dense.frame(0,false,true),6*25+6*4,'exposure freezes the preview choice');
assert.equal(dense.frame(),3*7+9*4);
SceneQuality.level='high';
assert.equal(dense.frame(),6*25+6*4);
const versions=[dense.twigs,dense.fans].map(m=>m.instanceMatrix.version);
for(const scale of [.9,.8,.7,.84,.83,1]){
  FramePace.scale=scale;
  assert.equal(dense.frame(),6*25+6*4);
  assert.deepEqual([dense.twigs,dense.fans].map(m=>m.instanceMatrix.version),versions,
    'resolution changes must not rebuild branches on a stationary camera');
}
const snow=nursery(3);
assert.ok(snow.frame()>0);
assert.equal(snow.fans.count,0,'no new deciduous leaf sprays in winter');
snow.frame(60,false,false,19.62,-.4);
assert.ok(snow.local.visible,'close forest still visible from the bridge');
snow.frame(60,false,false,62,-.4);
assert.ok(!snow.local.visible,'avoid crossed fans from a high oblique view');
snow.frame(60,true,false,62,-.4);
assert.ok(snow.remote.visible,'keep a distant subject tree in detail even from above');
snow.frame();
assert.ok(snow.local.visible&&!snow.remote.visible,'restore the local grove on descent');
// A camera pass and its reflections must choose the same crown.
const shot=nursery(),canopy=shot.fans.geometry.attributes.position;
assert.equal(canopy.count,9);
assert.ok(canopy.getX(4)===0&&canopy.getY(4)===0&&canopy.getZ(4)===0,'branch tip moved');
assert.ok(Math.abs(canopy.getZ(3))>.1&&Math.abs(canopy.getZ(7))>.06,'edge-on bough is flat');
const programs=['leaves','far','trunk','limb','orchard'].map(kind=>{
  const mat=new THREE.MeshLambertMaterial(),shader={...THREE.ShaderLib.lambert,uniforms:{}};
  shot.forest.install(mat,kind);
  mat.onBeforeCompile(shader);
  return shader;
});
const {treeOrigin,treeRange}=programs[0].uniforms;
assert.ok(programs.every(p=>p.uniforms.treeOrigin===treeOrigin&&p.uniforms.treeRange===treeRange));
assert.ok(programs[0].vertexShader.includes('detailWeight(trunkXZ)'),'loose spray has its own LOD');
assert.ok(programs[3].vertexShader.includes('detailWeight(trunkXZ)')&&
  programs[3].vertexShader.includes('transformed-=branchOffset'),'branch does not thin with its trunk');
assert.ok(programs[4].vertexShader.includes('detailWeight(trunkXZ)')&&
  programs[4].fragmentShader.includes('treeFade'),'orchard must fade from its own root');
assert.equal(shot.frame(2),full);
assert.equal(treeOrigin.value.y,2);
assert.equal(treeRange.value,96);
assert.equal(shot.frame(0,false,false,42),0);
assert.equal(treeRange.value,48);
assert.equal(shot.frame(0,false,false,62),0);
assert.equal(treeRange.value,0);
assert.ok(shot.frame(0,true)>full,'AF not restored');
console.log('PASS forest budget, hysteresis, distant focus, freeze, altitude and winter');
