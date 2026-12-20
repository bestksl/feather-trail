// Test the real ground indices, camera matrices and instance data. No GPU
// needed: ignore only the drawing operations used to generate textures.
const T=require('../web/three.js'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let mobile=false;
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:40,height:40})});
const sources=['green','woodland','ridge','kaifuhalls','kaifuforest','kaifu','shushan'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const map=vm.runInNewContext(sources+'\nShushan',
  {THREE:T,document,atob,matchMedia:query=>({matches:mobile&&query.includes('coarse')})});
function build(night,season){
  const scene=new T.Scene(),land=map.create(scene,images,night,season);
  scene.updateMatrixWorld(true);
  const ground=scene.children.filter(m=>m.geometry?.attributes.shade);
  assert.equal(scene.children.some(m=>m.geometry?.type==='BoxGeometry'&&m.renderOrder>0&&
    !m.material.transparent&&m.material.depthTest&&!m.material.depthWrite),mobile);
  return {scene,ground,land};
}
const desktop=build(false,1);
assert.equal(desktop.ground.length,1);
const original=desktop.ground[0].geometry;
desktop.land.dispose();
function checkTerrain(patches){
  const seen=new Set();
  assert.ok(patches.length>1);
  for(const {geometry:g} of patches){
    assert.equal(g.attributes.position,patches[0].geometry.attributes.position);
    assert.equal(g.attributes.shade,patches[0].geometry.attributes.shade);
    const v=new T.Vector3();
    // Every original quad belongs to exactly one fully enclosing patch.
    for(let i=0;i<g.index.count;i+=6){
      const start=g.index.array[i];
      assert.ok(!seen.has(start));seen.add(start);
      const offset=(start-Math.floor(start/(original.parameters.widthSegments+1)))*6;
      for(let j=0;j<6;j++){
        const index=g.index.array[i+j];
        assert.equal(index,original.index.array[offset+j]);
        assert.ok(g.boundingSphere.distanceToPoint(v.fromBufferAttribute(g.attributes.position,index))<=1e-9);
      }
    }
  }
  assert.equal(seen.size*6,original.index.count);
}
function checkFerns({scene,land}){
  const plants=scene.children.find(m=>m.isInstancedMesh&&m.instanceMatrix.usage===T.DynamicDrawUsage);
  const matrices=plants.instanceMatrix.array.slice(),colors=plants.instanceColor.array.slice();
  const view=new T.Matrix4(),camera=new T.PerspectiveCamera(58,844/390,.046,165);
  const frustum=new T.Frustum(),spheres=Array.from({length:plants.count},(_,i)=>
    plants.geometry.boundingSphere.clone().applyMatrix4(view.fromArray(matrices,i*16)));
  let min=Infinity,max=0;
  for(const {x,z,yaw,pitch} of map.stations)for(const mm of [62,400,800,62]){
    const cam=mm===400?camera.clone():camera; // a second camera for portraits
    cam.position.set(x,map.floor(x,z)+1.62,z);cam.rotation.set(pitch,-yaw,0,'YXZ');
    cam.zoom=mm/62;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    land.tick(0,cam,false);
    scene.onBeforeRender(null,scene,cam);
    frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    let n=0;
    for(let i=0;i<spheres.length;i++)if(frustum.intersectsSphere(spheres[i])){
      for(let j=0;j<16;j++)assert.equal(plants.instanceMatrix.array[n*16+j],matrices[i*16+j]);
      for(let j=0;j<3;j++)assert.equal(plants.instanceColor.array[n*3+j],colors[i*3+j]);
      n++;
    }
    assert.equal(plants.count,n);
    assert.equal(plants.visible,n>0);
    const version=plants.instanceMatrix.version;
    scene.onBeforeRender(null,scene,cam);
    assert.equal(plants.instanceMatrix.version,version,'a repeated view should reuse the same buffer');
    min=Math.min(n,min);max=Math.max(n,max);
  }
  assert.ok(min<max&&max<spheres.length);
  console.log('Visible ferns',min,'to',max,'of',spheres.length);
}
mobile=true;
for(const [night,season] of [[false,1],[true,0],[true,3]]){
  const world=build(night,season);
  checkTerrain(world.ground);
  const frame=new T.PerspectiveCamera(58,16/9,.046,165);
  const visit=i=>{
    const s=map.stations[i];
    frame.position.set(s.x,map.floor(s.x,s.z)+1.62,s.z);
    frame.rotation.set(s.pitch,-s.yaw,0,'YXZ');frame.updateMatrixWorld(true);
    world.land.tick(0,frame,false);
  };
  visit(0);
  assert.equal(world.scene.getObjectByName('South slope canopy'),undefined,'eager south ridge');
  visit(20);
  const canopy=world.scene.getObjectByName('South slope canopy');
  assert.ok(canopy.visible);
  assert.equal(canopy.children.length,2,'one batch each for terrain and crowns');
  const triangles=canopy.children.reduce((sum,o)=>sum+o.geometry.index.count/3,0);
  assert.ok(triangles<=16000,'mobile southern ridge cost '+triangles);
  visit(5);assert.ok(!canopy.visible,'unneeded distant canopy at summit');
  visit(20);assert.equal(world.scene.getObjectByName('South slope canopy'),canopy,'reuse south ridge');
  if(season!==3)checkFerns(world);
  world.land.dispose();
}
console.log('PASS complete terrain, conservative fern culling, repeat views and camera changes');
