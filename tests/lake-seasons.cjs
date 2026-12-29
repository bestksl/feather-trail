// node tests/lake-seasons.cjs
// Use real instance transforms, with no browser, images or graphics context.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64})});
const code=['patina','shulink','beiyangeo','fishing','beiyanhu']
  .map(n=>fs.readFileSync(require.resolve('../web/'+n+'.js'),'utf8')).join('\n');
const Beiyan=vm.runInNewContext(code+'\nBeiyan',{THREE,document});
const renderer={autoClear:true,getRenderTarget(){},getClearAlpha(){},getClearColor(){},
  setRenderTarget(){},setClearColor(){},render(){}};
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
console.log('PASS Beiyanhu shoreline, trees, perches, fish and seasonal lilies');
