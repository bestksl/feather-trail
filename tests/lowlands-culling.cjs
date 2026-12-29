// Exercise the actual Three meshes and AF rays without a browser or GPU.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['patina','groundcover','fishing','grove','green','woodland','ridge','shushan','laoshanheight','laoshan','lakebench','laketrees',
  'lake','trail','lowlands','heng','habitat','occlusion'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const {Trail,Heng,Habitat,LakePark,SightIndex}=vm.runInNewContext(sources+
  '\n;({Trail,Heng,Habitat,LakePark,SightIndex})',{THREE:T,document,atob,matchMedia:()=>({matches:true})});

function checkGround(scene,land,id){
  const root=scene.children.find(m=>m.geometry?.type==='PlaneGeometry'&&m.geometry.attributes.color);
  const patches=[root,...root.children],attrs=root.geometry.attributes;
  const {widthSegments:nx,heightSegments:nz}=root.geometry.parameters;
  const expected=new T.PlaneGeometry(1,1,nx,nz).index.array,seen=new Set(),v=new T.Vector3();
  assert.ok(patches.length>1);
  for(const mesh of patches){
    const g=mesh.geometry,indices=g.index.array;
    assert.equal(mesh.material,root.material);
    assert.ok(mesh.receiveShadow);
    assert.equal(land.occluders.includes(mesh),id===7,'only the dam terrain blocks AF');
    for(const [key,attr] of Object.entries(attrs))assert.equal(g.attributes[key],attr);
    for(let i=0;i<indices.length;i+=6){
      const first=indices[i],quad=first-Math.floor(first/(nx+1));
      assert.ok(!seen.has(quad));seen.add(quad);
      for(let j=0;j<6;j++){
        assert.equal(indices[i+j],expected[quad*6+j]);
        assert.ok(g.boundingSphere.distanceToPoint(v.fromBufferAttribute(attrs.position,indices[i+j]))<1e-8);
      }
    }
  }
  assert.equal(seen.size,nx*nz);
  return patches;
}

// The compact woodland fallback and the orchard used to draw every tree
// and terrain triangle in a single batch of each type. Preserve the exact
// original totals, including off-screen instances and their shadows.
for(const [id,triangles,instances] of [[0,522254,13873],[1,518318,13739]]){
  const scene=new T.Scene(),land=Habitat.create(scene,id,images);
  scene.updateMatrixWorld(true);
  checkGround(scene,land,id);
  const cam=new T.PerspectiveCamera(58,1.6,.046,165);
  cam.position.set(0,1.62,11.6);cam.zoom=380/62;
  cam.updateMatrixWorld();cam.updateProjectionMatrix();
  const frustum=new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  let total=0,count=0,submitted=0;
  scene.traverse(o=>{
    if(!o.geometry)return;
    const cost=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1);
    count+=o.isInstancedMesh?o.count:0;
    total+=cost;
    if(!o.frustumCulled||frustum.intersectsObject(o))submitted+=cost;
    if(o.isInstancedMesh)assert.ok(o.visible&&o.receiveShadow);
  });
  assert.equal(total,triangles);assert.equal(count,instances);
  assert.ok(submitted<total*.65,'the long lens should leave most distant cells off the draw list');
  const indexed=SightIndex.build(land.occluders);
  for(let i=0;i<120;i++){
    const direction=new T.Vector3(.8*Math.sin(i),.3*Math.sin(i*.334),-1).normalize();
    const probe=new T.Raycaster(cam.position,direction,.02,35);
    assert.equal(indexed(probe),land.occluders.some(o=>probe.intersectObject(o,false).length>0));
  }
  console.log('PASS compact habitat',id,submitted,'of',total,'triangles in view,',count,'instances');
  land.dispose();
}

// Exact totals include the gate, the gallery, the museum and levee,
// plus the homes with material-based tiles in place of individual rods.
// Six benches and two planting beds. The pavilion now has four real
// piers without a solid centre, and just one sign attached to the beam.
// Reconnecting the village paths changes the deterministic roadside placement.
const damInstances=16376,damObstacles=8169;
// Three fittings per sign, one gable and two seven-piece entries per house.
const fittings=(boards,houses)=>3*boards+15*houses;
const ringTrees=Trail.lake3Branches.length-8;
const ringLimbs=ringTrees*8+Trail.lake3Branches.length*4;
for(const [id,instances,obstacles] of [[7,damInstances,damObstacles],[2,5549+fittings(15,3),707],
  [3,2650+fittings(10,1)+Trail.lake3Posts.length+ringLimbs,403+Trail.lake3Posts.length+ringTrees]]){
  const scene=new T.Scene(),land=id===7?Heng.create(scene,images):
    id===2?Habitat.create(scene,2,images):LakePark.create(scene,images);
  scene.updateMatrixWorld(true);
  const ground=id===3?[]:checkGround(scene,land,id);
  const mat=land.occluders.find(o=>o.isInstancedMesh&&o.geometry.parameters?.radiusTop===.82).material;
  const solids=land.occluders.filter(o=>o.isInstancedMesh&&o.material===mat);
  let labelsDisposed=false,towerDisposed=false,finishDisposed=false,coverDisposed=false,pavingDisposed=false,shoreDisposed=false,walkSegments=0;
  if(id===7){
    const maps=scene.children.map(o=>o.material?.uniforms?.shore?.value).filter(Boolean);
    assert.ok(maps.length>=3&&new Set(maps).size===1,'share shoreline mask across river and canal');
    assert.deepEqual([maps[0].image.width,maps[0].image.height],[512,512]);
    maps[0].addEventListener('dispose',()=>{shoreDisposed=true});
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    assert(ground.every(o=>o.geometry.hasAttribute('bankDistance')));
    ground[0].material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/marginD=bankDistance/);
    assert.match(shader.fragmentShader,/texture2D\(duff/);
    const cover=shader.uniforms.valleyCover.value;
    assert.equal(cover.image.width,1024);
    assert.equal(cover.image.height,1024);
    cover.addEventListener('dispose',()=>{coverDisposed=true});
    const bank={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    mat.onBeforeCompile(bank);
    assert.equal(bank.uniforms.valleyCover.value,cover);
    const finish=bank.uniforms.finishMap.value;
    const labels=scene.getObjectByName('东岸村口 · 搪瓷门牌').material.map;
    assert.deepEqual([labels.image.width,labels.image.height],[256,512]);
    labels.addEventListener('dispose',()=>{labelsDisposed=true});
    const gallery=scene.getObjectByName('清源楼').material.map;
    assert.deepEqual([finish.image.width,finish.image.height],[256,256]);
    assert.deepEqual([gallery.image.width,gallery.image.height],[512,512]);
    assert.equal(scene.getObjectByName('望湖阁').material.map,gallery,'share timber and tile atlas');
    finish.addEventListener('dispose',()=>{finishDisposed=true});
    gallery.addEventListener('dispose',()=>{towerDisposed=true});
    const paving=bank.uniforms.pavingMap.value;
    assert.deepEqual([paving.image.width,paving.image.height],[512,1024]);
    paving.addEventListener('dispose',()=>{pavingDisposed=true});
  }
  assert.equal(land.obstacles.length,obstacles);
  assert.equal(solids.reduce((n,o)=>n+o.count,0),instances);
  const matrix=new T.Matrix4(),box=new T.Box3();
  for(const mesh of solids){
    assert.ok(mesh.castShadow&&mesh.receiveShadow&&mesh.frustumCulled);
    assert.equal(mesh.instanceColor.count,mesh.count);
    const finish=mesh.geometry.getAttribute('finish');
    if(id===7)assert.equal(finish.count,mesh.count);
    else assert.equal(finish,undefined);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      if(id===7){
        const kind=finish.getX(i),a=matrix.elements,z=a[14];
        const foot=z>Heng.survey.east[4][1]&&a[12]>Heng.outlet(z);
        if(kind===1||kind===2)assert.equal(kind,foot?2:1,'wrong bank surface');
        if(kind===2){
          assert.ok(Math.abs(a[0]-2.36)<.01);
          walkSegments++;
        }
      }
      box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
      assert.ok(mesh.boundingBox.containsBox(box),'cell cuts off a beam or pole');
      assert.ok(mesh.boundingSphere.distanceToPoint(box.min)<1e-8&&mesh.boundingSphere.distanceToPoint(box.max)<1e-8);
    }
  }
  const indexed=SightIndex.build(land.occluders);
  const cam=new T.PerspectiveCamera(58,844/390,.046,id===7?790:165),frustum=new T.Frustum();
  const meshes=solids.concat(ground);
  if(id===7)meshes.push(scene.getObjectByName('东岸村口 · 搪瓷门牌'),scene.getObjectByName('望湖阁'));
  const cost=o=>(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count||1);
  const full=meshes.reduce((n,o)=>n+cost(o),0);
  const canopy=id===7?scene.children.filter(o=>o.isInstancedMesh&&o.material.alphaTest>.1):[];
  const stats=[];
  for(const {x,z,yaw,pitch} of (id===7?Heng.plan:Trail.parks[id]).stations){
    cam.position.set(x,(id===7?Heng.floor(x,z):0)+1.62,z);
    cam.rotation.set(pitch||0,-yaw||0,0,'YXZ');
    cam.updateMatrixWorld(true);
    for(const mm of [62,800]){
      cam.zoom=mm/62;cam.updateProjectionMatrix();
      land.tick(0,cam,false,[]);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      assert.ok(meshes.every(o=>o.visible),'off-camera blockers must remain available for shadows and group photos');
      const visible=meshes.filter(o=>frustum.intersectsObject(o));
      const leaves=canopy.filter(o=>frustum.intersectsObject(o));
      stats.push([visible.length,visible.reduce((n,o)=>n+cost(o),0),leaves.length,leaves.reduce((n,o)=>n+cost(o),0)]);
    }
    for(const dir of [cam.getWorldDirection(new T.Vector3()),new T.Vector3(0,-1,0)]){
      const ray=new T.Raycaster(cam.position,dir,.02,60);
      assert.equal(indexed(ray),land.occluders.some(o=>ray.intersectObject(o,false).length>0));
    }
  }
  const average=i=>Math.round(stats.reduce((n,s)=>n+s[i],0)/stats.length);
  assert.ok(average(0)<=34,'too many draw calls for solid and ground patches');
  assert.ok(average(1)<full*.5,'insufficient off-screen culling');
  if(id===7){
    assert.equal(walkSegments,35,'continuous east-bank path');
    // Cap the combined cost so that saving triangles on posts cannot mask
    // excessive foliage. Previously 131,472 triangles and ~65 batches.
    assert.ok(average(3)>0&&average(1)+average(3)<134000,'banks and canopy triangle budget');
    assert.ok(average(0)+average(2)<=67,'banks and canopy draw budget');
    // An expanded dam must stay below the old 143,725 triangle average.
    // Include the new hand-built tower, outside the instanced solid cells.
    const tower=scene.getObjectByName('清源楼');
    const bank=scene.getObjectByName('小坝 · 分水堤与乱石滩'),water=scene.getObjectByName('小坝 · 溢流与回水');
    const gravel=scene.getObjectByName('淠河 · 低草浅滩');
    const added=(bank.geometry.index.count+water.geometry.index.count+gravel.geometry.index.count)/3;
    console.log('dam budget',average(1),tower.geometry.attributes.position.count/3,added,average(0));
    assert.ok(average(1)+tower.geometry.attributes.position.count/3+added<135000,'dam geometry budget');
    assert.ok(average(0)+4<=34,'dam draw budget including tower');
  }
  console.log('PASS lowland',id,{views:stats.length,full,averageTriangles:average(1),averageCells:average(0)});
  land.dispose();
  if(id===7)assert.ok(labelsDisposed&&towerDisposed&&finishDisposed,'release plates, gallery and gate textures on change of map');
  if(id===7)assert.ok(coverDisposed&&pavingDisposed&&shoreDisposed,'release farm, shore and pavement textures on change of map');
}
