// node tests/zoo-animals.cjs — exercise the real 5.0 enclosures without a GPU.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const empty=()=>{};
const zoo=vm.runInNewContext(['monkeypark','foothills5'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n')+'\nFoothills5',
  {document,Patina:{grainMap:empty,sign:empty}});
const skin=m=>m.children.find(o=>o.isSkinnedMesh);
function checkBounds(mesh){
  assert.ok(mesh.frustumCulled);
  const pos=mesh.geometry.attributes.position,p=new T.Vector3();
  for(let i=0;i<pos.count;i++){
    mesh.getVertexPosition(i,p);
    assert.ok(mesh.boundingSphere.containsPoint(p),mesh.name+' out of bounds at '+i);
  }
}
function checkWeights(mesh){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
  assert.ok(mesh.geometry.index.count/3<35000);
  for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite),a.name);
  for(let i=0;i<position.count;i++){
    assert.ok(skinIndex.getX(i)<mesh.skeleton.bones.length&&skinIndex.getY(i)<mesh.skeleton.bones.length);
    assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-6);
  }
}
for(const night of [false,true]){
  const scene=new T.Scene();
  const tick=zoo.build({T,scene,night,winter:night,season:night?3:1,texture:()=>new T.Texture(),
    grow:empty,bush:empty,singer:empty,twig:empty,seats:[],water:new T.MeshBasicMaterial(),occluders:[],obstacles:[],
    worldS:{lift:()=>0,ground:()=>37,trail:()=>18,world:(...p)=>p}});
  const pasture=scene.getObjectByName('长颈鹿园 · 草食区');
  const troop=scene.getObjectByName('松鼠猴园 · 松鼠猴群');
  const fall=scene.getObjectByName('松鼠猴园 · 假山跌水');
  const at=(where,t)=>{tick(...where,t);scene.updateMatrixWorld(true)};
  const hill=[0,0],rail=zoo.savanna(-612,543),bank=zoo.primate(-534.5,507);
  at(hill,0);
  for(const g of [pasture,troop,fall])assert.ok(!g.visible&&!g.children.length,'no mesh on the summit');
  // Also cover the approach path. Stop midway and leave the area once.
  if(!night){
    const path=zoo.savanna(-612,641),approach=zoo.primate(-612,507);
    at(path,.01);at(hill,.02);
    assert.ok(!pasture.visible&&!pasture.children.length);
    for(let n=0;n<16;n++)at(path,.03+n*.004);
    assert.ok(!pasture.visible&&skin(pasture));
    for(let n=0;n<10;n++)at(approach,.095+n*.0004);
    assert.ok(!troop.visible&&skin(troop));
  }
  at(rail,.1);
  assert.ok(pasture.visible&&!troop.visible&&!fall.visible);
  const herd=skin(pasture);
  assert.equal(herd.children.length,5);
  checkWeights(herd);checkBounds(herd);
  const pose=m=>m.skeleton.bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
  const still=pose(herd);
  at(rail,2);
  assert.notDeepEqual(pose(herd),still);checkBounds(herd);
  at(bank,3);
  assert.ok(!pasture.visible&&troop.visible&&fall.visible);
  const monkeys=skin(troop);
  assert.equal(monkeys.children.length,night?3:6);
  checkWeights(monkeys);
  const animals=monkeys.children;
  const first=pose(monkeys);
  const from=night?null:animals[3].position.clone();
  for(let n=0;n<360;n++){
    at(bank,3+n/20);
    assert.ok(pose(monkeys).every(Number.isFinite));
    if(n%30===0)checkBounds(monkeys);
    if(!night){
      const [lo,hi,slope]=animals.slice(3).map(b=>b.position);
      assert.ok(Math.abs(lo.y-39.36-.043*(lo.z-507)**2)<1e-5);
      assert.ok(Math.abs(hi.y-41.424-.65*((hi.z-507)/4.55)**2)<1e-5);
      const d=(slope.x+529.6)/5.6;
      assert.ok(d>0&&d<1&&Math.abs(slope.y-((39.32+.043*4.55**2)*(1-d)+42*d-1.72*d*(1-d)+.034))<1e-5);
    }
  }
  const finalPose=pose(monkeys);
  assert.equal(first.some((v,i)=>v!==finalPose[i]),!night);
  if(!night)assert.ok(animals[3].position.distanceTo(from)>.5);
  const inactive=pose(monkeys);
  at(hill,22);at(hill,35);
  assert.ok(!pasture.visible&&!troop.visible&&!fall.visible);
  assert.deepEqual(pose(monkeys),inactive);
  const idleBone=monkeys.skeleton.bones[0];
  idleBone.matrixWorldNeedsUpdate=true;
  at(hill,35.5);
  assert.ok(idleBone.matrixWorldNeedsUpdate,'hidden joints do not update');
  at(bank,36);assert.equal(skin(troop),monkeys);
  assert.ok(!idleBone.matrixWorldNeedsUpdate);
  at(rail,40);assert.equal(skin(pasture),herd);
  for(const m of [monkeys,herd]){
    m.skeleton.computeBoneTexture();m.material.dispose();
    assert.equal(m.skeleton.boneTexture,null);
  }
}
console.log('PASS zoo · day / night, animal poses, 3 cable profiles, culling and disposal');
