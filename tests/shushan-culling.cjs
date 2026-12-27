// Test the real ground indices, camera matrices and instance data. No GPU
// needed: ignore only the drawing operations used to generate textures.
const T=require('../web/three.js'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let mobile=false;
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:40,height:40})});
const sources=['fishing','green','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','shushan'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
// Keep nest sites repeatable when counting the geometry of a stationary view.
const fieldMath=Object.create(Math);
let seed=70853;
fieldMath.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const map=vm.runInNewContext(sources+'\nShushan',
  {THREE:T,document,atob,Math:fieldMath,matchMedia:query=>({matches:mobile&&query.includes('coarse')})});
function build(night,season){
  seed=70853;
  const scene=new T.Scene(),land=map.create(scene,images,night,season);
  scene.updateMatrixWorld(true);
  const ground=scene.children.filter(m=>m.geometry?.attributes.shade);
  const skies=scene.children.filter(m=>m.geometry?.type==='BoxGeometry'&&m.material.uniforms?.sky);
  assert.equal(skies.length,1,'panorama and sunlight must share one depth-tested pass');
  const sky=skies[0];
  assert.ok(sky.renderOrder>0&&!sky.material.transparent&&sky.material.depthTest&&!sky.material.depthWrite);
  assert.match(sky.material.vertexShader,/gl_Position.z=gl_Position.w/);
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
  // Match the old full scan around obstacles, including cell boundaries.
  for(const {x,z,r} of land.obstacles.filter((_,i)=>i%11===0)){
    for(const radius of [.24,.75,1.5])for(const dx of [0,r+radius-.01,r+radius+.01]){
      const u=x+dx;
      assert.equal(land.openGround(u,z,radius),map.walkable(u,z)&&
        !land.obstacles.some(o=>(o.x-u)**2+(o.z-z)**2<(o.r+radius)**2));
    }
  }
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
// At the ring road and north gate a stationary phone used to submit the entire
// boardwalk and flower field. Count the real geometry, not just scene nodes.
function checkIdle({scene,land},{x,z,yaw,pitch,name}){
  const camera=new T.PerspectiveCamera(58,844/390,.046,165);
  camera.position.set(x,map.floor(x,z)+1.62,z);
  camera.rotation.set(pitch,-yaw,0,'YXZ');camera.updateMatrixWorld(true);
  land.tick(0,camera,false);scene.onBeforeRender(null,scene,camera);
  const frustum=new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const patches=scene.children.filter(m=>m.isMesh&&!m.matrixWorldAutoUpdate);
  const bounds=m=>m.isInstancedMesh?m.boundingBox:m.geometry.boundingBox;
  assert.ok(patches.length>100);
  const checkView=()=>{
    frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const m of patches){
      assert.ok(m.matrixWorld.equals(new T.Matrix4()),'static bounds must be in world space');
      assert.equal(m.visible,frustum.intersectsBox(bounds(m)),'view must include every intersecting patch');
    }
  };
  checkView();
  assert.ok(patches.some(m=>!m.visible&&m.castShadow));
  scene.onBeforeRender({shadowMap:{needsUpdate:true}},scene,camera);
  assert.ok(patches.every(m=>!m.castShadow||m.visible),'rebuild shadows with offscreen trees');
  scene.onBeforeRender(null,scene,camera);
  checkView();
  const opposite=camera.clone();
  opposite.rotateY(Math.PI);opposite.updateMatrixWorld(true);
  scene.onBeforeRender(null,scene,opposite);
  scene.onBeforeRender(null,scene,camera);
  checkView();
  let calls=0,triangles=0,flowers=0,planks=0;
  for(const mesh of scene.children){
    if(!mesh.isMesh)continue;
    const g=mesh.geometry,n=(g.index||g.attributes.position).count/3*(mesh.count??1);
    if(g.type==='IcosahedronGeometry'&&mesh.material.color?.getHex()===0xffe89d)flowers+=n;
    if(mesh.material.shininess===13){
      assert.ok(mesh.castShadow&&mesh.receiveShadow&&land.occluders.includes(mesh));
      planks+=n;
    }
    if(!mesh.visible||mesh.frustumCulled&&!frustum.intersectsObject(mesh))continue;
    calls++;triangles+=n;
  }
  // Full summer geometry on the expanded 70 m ridge, before frustum culling.
  // Shifted verge planting and three roadside bins with slatted sides.
  assert.equal(flowers,160580);assert.equal(planks,140988);
  console.log('Shushan stationary map',name,{calls,triangles});
  assert.ok(calls<=150&&triangles<=600000,name+' stationary wide view exceeds mobile scene budget');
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
  if(!night&&season===1)for(const i of [0,22])checkIdle(world,map.stations[i]);
  world.land.dispose();
}
console.log('PASS complete terrain, conservative fern culling, repeat views and camera changes');
