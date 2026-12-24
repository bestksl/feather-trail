// Exercise the actual Three meshes and AF rays without a browser or GPU.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['fishing','grove','green','woodland','ridge','shushan','laoshanheight','laoshan','lakebench','laketrees',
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

for(const [id,instances,obstacles] of [[7,12830,2806],[2,5549,707],[3,2650+Trail.lake3Posts.length,403+Trail.lake3Posts.length]]){
  const scene=new T.Scene(),land=id===7?Heng.create(scene,images):
    id===2?Habitat.create(scene,2,images):LakePark.create(scene,images);
  scene.updateMatrixWorld(true);
  const ground=id===3?[]:checkGround(scene,land,id);
  const mat=land.occluders.find(o=>o.isInstancedMesh&&o.geometry.parameters?.radiusTop===.82).material;
  const solids=land.occluders.filter(o=>o.isInstancedMesh&&o.material===mat);
  assert.equal(land.obstacles.length,obstacles);
  assert.equal(solids.reduce((n,o)=>n+o.count,0),instances);
  const matrix=new T.Matrix4(),box=new T.Box3();
  for(const mesh of solids){
    assert.ok(mesh.castShadow&&mesh.receiveShadow&&mesh.frustumCulled);
    assert.equal(mesh.instanceColor.count,mesh.count);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
      assert.ok(mesh.boundingBox.containsBox(box),'cell cuts off a beam or pole');
      assert.ok(mesh.boundingSphere.distanceToPoint(box.min)<1e-8&&mesh.boundingSphere.distanceToPoint(box.max)<1e-8);
    }
  }
  const indexed=SightIndex.build(land.occluders);
  const cam=new T.PerspectiveCamera(58,844/390,.046,id===7?790:165),frustum=new T.Frustum();
  const meshes=solids.concat(ground),cost=o=>o.geometry.index.count/3*(o.count||1);
  const full=meshes.reduce((n,o)=>n+cost(o),0);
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
      stats.push([visible.length,visible.reduce((n,o)=>n+cost(o),0)]);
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
}
