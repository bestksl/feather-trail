// Compare the real mobile occluders against Three, with only canvas drawing stubbed.
const T=require('../web/three.js'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:40,height:40})});
const sources=['patina','groundcover','fishing','green','woodland','ridge','shushan','laoshanheight','laoshan','occlusion'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const {Shushan,Laoshan,SightIndex}=new Function('THREE','document','matchMedia',sources+'\nreturn {Shushan,Laoshan,SightIndex}')(
  T,document,()=>({matches:true}));
function build(map,night=false){
  const scene=new T.Scene(),land=map.create(scene,images,night,1);
  scene.updateMatrixWorld(true);
  return land;
}
const stops=[[-14.5,27],[-.35,199.9],[0,225],[-88,Laoshan.coast(-88)+4.5],[88,Laoshan.coast(88)+4.5],
  [0,264],[0,Laoshan.worldZ(91)],[0,Laoshan.worldZ(69)],[Laoshan.towerX-14,Laoshan.islandZ+8.7],[...Laoshan.courtView],[-131,64],[-78.9,55],[-320,Laoshan.worldZ(-191)],[78,Laoshan.worldZ(-348)],[3.4,152],[-131,-87],[7,-970],[128,-3200]];
const boat=(x,z)=>!Laoshan.walkable(x,z);
function ray(a,b){
  const dir=b.clone().sub(a),far=dir.length()-.035;
  return new T.Raycaster(a,dir.normalize(),.02,far);
}
function measure(rays,test){
  const samples=[],hits=rays.map(r=>{
    const t=performance.now(),hit=test(r);
    samples.push(performance.now()-t);
    return hit;
  });
  samples.sort((a,b)=>a-b);
  return {hits,p95:+samples[Math.floor(samples.length*.95)].toFixed(3)};
}
function compare(map,views){
  const land=build(map),perches=map.perches().map(p=>new T.Vector3(...p));
  const rays=views.flatMap(([x,z])=>{
    const eye=new T.Vector3(x,map===Laoshan&&boat(x,z)?2.4:map.floor(x,z)+1.62,z);
    const targets=perches.slice().sort((a,b)=>eye.distanceToSquared(a)-eye.distanceToSquared(b)).slice(0,6);
    return targets.map(p=>ray(eye,p.clone().add(new T.Vector3(0,.21,0))))
      .concat(ray(eye,eye.clone().add(new T.Vector3(0,-10,0))));
  });
  const t=performance.now(),blocked=SightIndex.build(land.occluders),buildMs=performance.now()-t;
  const base=measure(rays,r=>land.occluders.some(m=>r.intersectObject(m,false).length>0));
  const indexed=measure(rays,blocked);
  assert.deepEqual(indexed.hits,base.hits);
  assert.ok(base.hits.includes(true)&&base.hits.includes(false));
  console.log(map===Laoshan?'Laoshan':'Shushan',{rays:rays.length,blocked:base.hits.filter(Boolean).length,
    buildMs:+buildMs.toFixed(1),originalP95ms:base.p95,indexedP95ms:indexed.p95});
  land.dispose();
}
compare(Laoshan,stops);
compare(Shushan,Shushan.stations.map(({x,z})=>[x,z]).concat([[-40,0],[-43.5,3],[12,4],[-18,-8],[0,-6],[-36,38]]));

// Segment end points, face culling and changes to static state.
const shape=new T.PlaneGeometry(24,24),surface=new T.Mesh(shape,new T.MeshBasicMaterial());
const visible=(z=4,x=0,near=.02,far=12)=>new T.Raycaster(new T.Vector3(x,0,z),
  new T.Vector3(0,0,-Math.sign(z)),near,far);
function check(mesh){
  const blocked=SightIndex.build([mesh]);
  return (probe,expected)=>{
    const original=probe.intersectObject(mesh,false).length>0;
    assert.equal(original,expected);
    assert.equal(blocked(probe),original);
  };
}
const plane=check(surface);
plane(visible(4,10,4,4),true);
plane(visible(4,0,.01,3.99),false);
plane(visible(4,0,4.01),false);
plane(visible(-4),false);
surface.material.side=T.BackSide;
plane(visible(-4),true);
plane(visible(4),false);
surface.material.side=T.DoubleSide;
plane(visible(-4),true);
plane(visible(4),true);
surface.layers.set(1);
plane(visible(),false);
surface.layers.set(0);
surface.position.x=50;surface.updateMatrixWorld();
plane(visible(4,50),true);
surface.position.x=0;surface.updateMatrixWorld();
shape.setDrawRange(0,0);plane(visible(),false);
shape.setDrawRange(0,Infinity);
shape.translate(30,0,0);plane(visible(4,30),true);

for(const dynamic of [false,true]){
  const trees=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3);
  if(dynamic)trees.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const transform=x=>new T.Matrix4().makeScale(2,8,1).setPosition(x,0,0);
  for(let i=0;i<3;i++)trees.setMatrixAt(i,transform(i*12));
  const test=check(trees);
  test(visible(4,24.8),true);
  test(visible(4,16),false);
  trees.setMatrixAt(0,transform(32));
  trees.instanceMatrix.needsUpdate=true;
  trees.computeBoundingSphere();
  test(visible(4,32),true);
  test(visible(4,0),false);
}

// Exercise both regional levels. A long triangle or an overhanging tree
// can be hit well outside the cell containing the centre of its bounds.
{
  const positions=[],index=[],n=80;
  const trees=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),n);
  for(let i=0;i<n;i++){
    const x=i*256-10240;
    positions.push(x-96,0,0,x+96,0,0,x,8,0);
    index.push(3*i,3*i+1,3*i+2);
    trees.setMatrixAt(i,new T.Matrix4().makeScale(192,8,1).setPosition(x,4,0));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(index);
  for(const mesh of [new T.Mesh(g,new T.MeshBasicMaterial()),trees]){
    const test=check(mesh);
    for(let i=0;i<n;i++)for(const offset of [-72,72,112]){
      const probe=visible(4,i*256-10240+offset);
      probe.ray.origin.y=1;
      test(probe,offset!==112);
      probe.far=3;
      test(probe,false);
    }
  }
  console.log('PASS cross-region triangle and instance bounds');
}

// Adjacent fixed terrain, a non-uniform instance, an offset wall, and
// ordinary moving blockers share one index. Their draw lists must not change.
{
  const scene=new T.Scene(),fixed=[],geo=new T.BoxGeometry(),plain=geo.toNonIndexed(),mat=new T.MeshBasicMaterial();
  for(let i=-40;i<=40;i++){
    const x=i*173;
    const m=i%2?new T.InstancedMesh(Math.abs(i)%4===1?plain:geo,mat,1):new T.Mesh(geo,mat);
    if(m.isInstancedMesh)m.setMatrixAt(0,new T.Matrix4().makeScale(120,3,1).setPosition(x,0,0));
    else {m.scale.set(120,3,1);m.position.x=x;m.updateMatrix()}
    m.matrixAutoUpdate=false;m.userData.fixedOccluder=true;
    scene.add(m);fixed.push(m);
  }
  const mover=new T.Mesh(geo,mat);
  mover.position.x=70;scene.add(mover);scene.updateMatrixWorld(true);
  const meshes=[...fixed,mover],blocked=SightIndex.build(meshes);
  let n=0;
  function compare(probe){
    const expected=meshes.some(m=>probe.intersectObject(m,false).length>0);
    assert.equal(blocked(probe),expected);
    n++;
  }
  for(let i=-40;i<=40;i++)for(const offset of [-61,-59,0,59,61]){
    for(const far of [3.49,3.5,6])compare(visible(4,i*173+offset,.02,far));
  }
  compare(visible(4,70));
  mover.position.x=80;mover.updateMatrixWorld();
  compare(visible(4,70));compare(visible(4,80));
  fixed[40].layers.set(2);
  compare(visible(4,0));
  assert.equal(geo.drawRange.count,Infinity);
  console.log('PASS fixed map batches and moving blockers,',n,'rays');
}

// Dense cells split into several levels. Check that misses skip only the
// rejected subtree and that a hit on a child plane keeps its inclusive end.
{
  const terrain=new T.PlaneGeometry(6,6,25,19).translate(4,4,2);
  // sqrt(18) squared rounds just below 18. Pad only the reference mesh's
  // broad phase so Three tests the four exact corner hits against the faces.
  terrain.computeBoundingSphere();
  terrain.boundingSphere.radius*=1+Number.EPSILON;
  const mesh=new T.Mesh(terrain,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const before=terrain.index.array.slice(),blocked=SightIndex.build([mesh]);
  let n=0;
  for(const z of [-2,6])for(const x of [.99,1,1.02,3.99,4,6.75,7,7.01])
    for(const y of [1,1.1,3,4,6.9,7])for(const far of [3.9999,4,4.0001]){
      const p=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(-0,0,z>2?-1:1),.02,far);
      const inside=x>=1&&x<=7&&y>=1&&y<=7&&far>=4;
      assert.equal(p.intersectObject(mesh,false).length>0,inside);
      assert.equal(blocked(p),inside);
      n++;
    }
  for(const p of [
    ray(new T.Vector3(4,4,0),new T.Vector3(6,5,4)),
    ray(new T.Vector3(4,4,2),new T.Vector3(4,8,2)),
    ray(new T.Vector3(4,4,0),new T.Vector3(19,3,2))
  ])assert.equal(blocked(p),p.intersectObject(mesh,false).length>0);
  assert.deepEqual(terrain.index.array,before);
  console.log('PASS dense cell splits, signed zero and segment ends,',n+3,'rays');
}

// A float32 world-space box around this distant narrow instance collapses
// to a single x coordinate. Keep the transformed bounds at full precision.
{
  const post=new T.InstancedMesh(new T.PlaneGeometry(.0001,2),new T.MeshBasicMaterial(),1);
  post.setMatrixAt(0,new T.Matrix4().makeTranslation(4096,0,0));
  const test=check(post);
  test(visible(4,4096+.00004),true);
  test(visible(4,4096-.00004),true);
  test(visible(4,4096+.00006),false);
  const empty=new T.InstancedMesh(shape,surface.material,0);
  assert.equal(SightIndex.build([empty])(visible()),false);
  console.log('PASS precise distant instance bounds and empty batches');
}
