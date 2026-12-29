// node tests/lake-seasons.cjs
// Use real instance transforms, with no browser, images or graphics context.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64})});
const code=['patina','shulink','beiyangeo','fishing','beiyanlife','beiyanhu']
  .map(n=>fs.readFileSync(require.resolve('../web/'+n+'.js'),'utf8')).join('\n');
const {Beiyan,BeiyanLife}=vm.runInNewContext(code+'\n;({Beiyan,BeiyanLife})',{THREE,document});
const renderer={autoClear:true,getRenderTarget(){},getClearAlpha(){},getClearColor(){},
  setRenderTarget(){},setClearColor(){},render(){}};
function checkVisitors(scene,world,season){
  const {banks,swim,paddle}=BeiyanLife,{spawn}=Beiyan.plan;
  assert.equal(banks.length,15);
  for(const [x,z,u,v] of banks){
    assert.ok(Beiyan.walkable(x,z)&&!Beiyan.board(x,z)&&Beiyan.road(x,z)>3);
    assert.ok(Beiyan.swimmingWater(x+6*u,z+6*v),'cast faces dry land');
    const nearby=world.obstacles.filter(o=>Math.hypot(o.x-x,o.z-z)<o.r+.47);
    assert.ok(nearby.length===1&&nearby[0].x===x&&nearby[0].z===z,'overlapping seat');
  }
  const group=scene.getObjectByName('北雁湖 · 湖畔人家');
  const boat=group.getObjectByName('北雁湖 · 单人艇');
  const camera=new THREE.PerspectiveCamera(58,844/390,.09,8100);
  function aim(yaw){
    camera.position.set(spawn.x,Beiyan.floor(spawn.x,spawn.z)+1.62,spawn.z);
    camera.rotation.set(0,-yaw,0,'YXZ');camera.updateMatrixWorld(true);
  }
  aim(spawn.yaw);
  // Watching at the same instant (e.g. a second exposure) must not
  // advance the paddle or the float. Reduced motion freezes the scene.
  const pose=(t,reduced=false)=>{
    world.tick(t,camera,reduced);
    assert.ok(boat.visible);
    return boat.matrix.toArray();
  };
  const initial=pose(0);
  function blocked(x,y,z,shorten=0){
    const ray=new THREE.Vector3(x,y,z).sub(camera.position);
    const far=ray.length()-shorten;
    return world.blocksBoat(new THREE.Raycaster(camera.position,ray.normalize(),.02,far));
  }
  const testSwimmer=t=>{
    const {x,z}=swim({},spawn,t);
    assert.ok(blocked(x,.033,z),'focus went through swimmer');
    assert.ok(!blocked(x,.033,z,3),'a nearer subject was blocked');
  };
  testSwimmer(0);
  assert.ok(blocked(initial[12],.094,initial[14]),'focus went through boat');
  assert.notDeepEqual(initial,pose(2));
  testSwimmer(2);
  assert.deepEqual(initial,pose(0));
  assert.deepEqual(initial,pose(2,true));
  aim(spawn.yaw+Math.PI);
  world.tick(2,camera,false);
  assert.ok(group.children.every(o=>!o.visible),'no visitors behind the deck');
  for(const [x,z,u,v] of banks){
    camera.position.set(x-u*3,2.1,z-v*3);
    camera.lookAt(x,1.54,z);camera.updateMatrixWorld(true);
    world.tick(1,camera,false);
    assert.ok(blocked(x,1.54,z),'focus went through seated angler');
    assert.ok(!blocked(x,1.54,z,1),'clear subject in front of angler');
  }
  if(season!==1)return;
  aim(spawn.yaw);
  const across=p=>(p.x-spawn.x)*Math.cos(spawn.yaw)+(p.z-spawn.z)*Math.sin(spawn.yaw);
  let last,prev,turns=0,side=1;
  // More than one circuit, including both turns of the swim lane.
  for(let i=0;i<=1440;i++){
    const t=i/10,s=swim({},spawn,t),k=paddle({},spawn,t);
    for(const p of [s,k]){
      assert.ok(Beiyan.swimmingWater(p.x,p.z));
      assert.ok(world.lakeLife.feeding.posts.every(([x,,z])=>Math.hypot(x-p.x,z-p.z)>4));
    }
    assert.ok(Math.hypot(s.x-k.x,s.z-k.z)>10);
    if(last){
      for(const [p,q,low,high] of [[s,last,.08,.09],[k,prev,.16,.2]]){
        const step=Math.hypot(p.x-q.x,p.z-q.z);
        assert.ok(step>low&&step<high&&Math.cos(p.yaw-q.yaw)>.99,'discontinuous turn');
      }
    }
    if(across(s)*side>12){turns++;side*=-1}
    last=s;prev=k;
    if(i%5)continue;
    const matrix=pose(t);
    assert.ok(Math.hypot(matrix[12]-k.x,matrix[14]-k.z)<1e-6);
    for(const m of group.children){
      if(!m.visible)continue;
      if(m.isInstancedMesh)assert.ok(m.count<=m.instanceMatrix.count);
      else if(m.geometry.drawRange.count!==Infinity)
        assert.ok(m.geometry.drawRange.count<=m.geometry.index.count);
    }
  }
  assert.ok(turns>=4);
}
function checkHysteresis(world,mesh){
  const camera=new THREE.PerspectiveCamera(58,16/9,.09,8100);
  const m=mesh.instanceMatrix.array;
  const centre=v=>(Math.floor(v/160)+.5)*160;
  function walk(distance){
    camera.position.set(centre(m[12])+distance,2.4,centre(m[14]));
    world.tick(0,camera,false);
    return mesh.visible;
  }
  // A few steps either side of the 238 m cut cannot flicker the entire cell.
  assert.deepEqual([224,240,235,241,250,236,241,229].map(walk),
    [true,true,true,true,false,false,false,true]);
}
function sample(season){
  const scene=new THREE.Scene(),world=Beiyan.create(scene,images,season,renderer);
  const {pads,feeding,fish}=world.lakeLife;
  checkVisitors(scene,world,season);
  const layout={stone:[],reed:[],trunk:[],needle:[]};
  let leaves=0,flowers=0;
  for(const mesh of scene.children){
    if(!mesh.isInstancedMesh)continue;
    const key=mesh.name.replace('北雁湖 · ','');
    if(key==='pad')leaves+=mesh.count;
    if(key==='bloom')flowers+=mesh.count;
    if(!layout[key])continue;
    const m=mesh.instanceMatrix.array;
    for(let i=0;i<mesh.count*16;i+=16){
      // Grass and seasonal wildflowers share the reed mesh. Scale Z encodes atlas tile + 1.
      if(key==='reed'&&Math.hypot(m[i+8],m[i+9],m[i+10])<8.5)continue;
      layout[key].push(...m.subarray(i,i+16));
    }
  }
  assert.equal(leaves,pads.length,'lily anchors and leaves must agree');
  assert.equal(leaves>0,season!==3);
  assert.equal(flowers>0,season===1);
  const counts=Object.fromEntries(Object.entries(layout).map(([k,v])=>[k,v.length/16]));
  assert.ok(counts.stone>1000&&counts.reed>1000&&counts.trunk>5000&&counts.needle>500);
  assert.ok(feeding.posts.length>5&&fish.length>0);
  if(season===1)checkHysteresis(world,scene.children.find(m=>m.name==='北雁湖 · reed'&&m.instanceMatrix.array[14]>0));
  console.log({season,...counts,posts:feeding.posts.length,leaves,flowers});
  world.dispose();
  // create() refills the shared perching array in place.
  return {layout,posts:feeding.posts.slice(),fish};
}
const summer=sample(1);
for(const season of [0,2,3]){
  const {layout,posts,fish}=sample(season);
  assert.deepEqual(posts,summer.posts,'water perch moved in season '+season);
  assert.deepEqual(fish,summer.fish,'shoal moved in season '+season);
  for(const [key,values] of Object.entries(layout)){
    const baseline=summer.layout[key];
    assert.equal(values.length,baseline.length,key+' count changed in season '+season);
    assert.equal(values.findIndex((v,i)=>v!==baseline[i]),-1,key+' moved in season '+season);
  }
}
console.log('PASS Beiyanhu four seasons, swim turns, kayak circuit, 15 fishing seats and dynamic occlusion');
