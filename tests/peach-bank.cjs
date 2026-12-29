// Exercise the actual 5.0 terrain, rail obstacles and indexed walking surface.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['catalog','wildlife','trail','habitat','fishing','green','groundcover','woodland','ridge','patina',
  'kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','monkeypark','foothills','foothills5',
  'dashu','dashu5data','dashu5','dashuscene','dashu5gates','dashu5polish','forestlod','dashu5scene','shushan','parkroute',
  'soaring','flight'].map(n=>fs.readFileSync(__dirname+'/../web/'+n+'.js','utf8')).join('\n');
const {S,P}=vm.runInNewContext(sources+'\n;({S:Shushan,P:ParkRoute})',
  {THREE,URLSearchParams,setTimeout,location:{search:'?map=shushan'},atob,document,matchMedia:q=>({matches:q.includes('coarse')})});
function eachInstance(mesh,check){
  const m=new THREE.Matrix4();
  assert.ok(mesh?.count>0);
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    check(m.premultiply(mesh.matrixWorld),i);
  }
}
function checkShore(scene,land){
  const leaves=scene.getObjectByName('西扩湖岸 · 睡莲叶');
  if(leaves){
    // A leaf centre can be on water while its edges slice the sloped bank.
    const water=[],seen=[],pos=leaves.geometry.attributes.position;
    const ray=new THREE.Raycaster(),point=new THREE.Vector3();
    scene.traverse(o=>{if(o.name==='水岸'&&o.isMesh)water.push(o)});
    ray.ray.direction.set(0,-1,0);
    eachInstance(leaves,(m,i)=>{
      const centre=new THREE.Vector3().setFromMatrixPosition(m);
      const radius=new THREE.Vector3().setFromMatrixColumn(m,0).length();
      for(const prev of seen)assert.ok(centre.distanceTo(prev.centre)>radius+prev.radius,'overlapping lily pads');
      seen.push({centre,radius});
      for(let j=0;j<pos.count;j++){
        point.fromBufferAttribute(pos,j).applyMatrix4(m);
        assert.ok(point.y>land.terrainAt(point.x,point.z),'lily pad '+i+' clips bank');
        ray.ray.origin.copy(point);
        assert.ok(ray.intersectObjects(water,false)[0]?.distance<.05,'lily pad '+i+' extends beyond water');
      }
    });
    const flowers=scene.getObjectByName('西扩湖岸 · 睡莲花');
    if(flowers)eachInstance(flowers,m=>{
      const p=new THREE.Vector3().setFromMatrixPosition(m);
      assert.ok(seen.some(({centre})=>centre.x===p.x&&centre.z===p.z),'flower missing its lily pad');
      assert.ok(p.y-land.terrainAt(p.x,p.z)>.14,'flower buried in bank');
    });
  }
  for(const [name,min] of [['香蒲芦苇',.6],['岸石',.08]]){
    eachInstance(scene.getObjectByName('西扩湖岸 · '+name),(m,i)=>{
      const tip=new THREE.Vector3(0,.5,0).applyMatrix4(m),base=new THREE.Vector3(0,-.5,0).applyMatrix4(m);
      assert.ok(tip.y-land.terrainAt(tip.x,tip.z)>min,name+i+' buried in bank');
      assert.ok(base.y<land.terrainAt(base.x,base.z),name+i+' floating above bank');
      assert.ok(S.trail(base.x,base.z,true)>.5,name+i+' on path');
    });
  }
}
function checkSupports(scene,deck,top){
  const beams=[],posts=[],underside=top-deck.geometry.parameters.height;
  eachInstance(scene.getObjectByName('桃花岛 · 亲水台梁柱与围栏'),m=>{
    const p=deck.worldToLocal(new THREE.Vector3().setFromMatrixPosition(m));
    const size=new THREE.Vector3().setFromMatrixScale(m),y=m.elements[13]+size.y/2;
    assert.ok(Math.abs(y-top)>.01,'timber face flush with deck surface');
    if(p.y<0)(size.z>1?beams:posts).push({p,size,y});
  });
  assert.equal(beams.length,3);
  assert.equal(posts.length,6);
  for(const {p,size,y} of posts){
    assert.ok(y<underside,'post protrudes into deck');
    assert.ok(beams.some(b=>b.y>=underside&&y>b.y-b.size.y&&
      Math.abs(p.x-b.p.x)+size.x/2<=b.size.x/2&&Math.abs(p.z-b.p.z)+size.z/2<=b.size.z/2),'detached support');
  }
}
let roots;
for(let season=0;season<4;season++){
  const scene=new THREE.Scene(),land=S.create(scene,images,false,season);
  scene.updateMatrixWorld(true);
  P.reset(land.obstacles,true);
  const crown=scene.getObjectByName('桃花岛 · 花冠'),attrs=crown.geometry.attributes;
  assert.equal(attrs.trunkXZ.count,crown.count);
  assert.ok(crown.count>0&&crown.instanceMatrix.array.every(Number.isFinite));
  crown.geometry.computeBoundingBox();
  assert.ok(crown.geometry.boundingBox.getSize(new THREE.Vector3()).z>.2,'flat blossoms');
  roots??=attrs.trunkXZ.array;
  assert.deepEqual(attrs.trunkXZ.array,roots,'orchard moved between seasons');
  assert.equal(!!scene.getObjectByName('西扩湖岸 · 睡莲叶'),season!==3);
  assert.equal(!!scene.getObjectByName('西扩湖岸 · 睡莲花'),season===1);
  const reeds=scene.getObjectByName('西扩湖岸 · 香蒲芦苇');
  assert.ok(reeds.count>0);
  const {r,g,b}=reeds.material.color;
  assert.ok(season<2?g>r:r>g&&g>b,'reeds should dry out in autumn and winter');
  checkShore(scene,land);

  const deck=scene.getObjectByName('桃花岛 · 亲水木台'),st=S.stations[27];
  assert.ok(land.walkPaths.includes(deck)&&deck.isInstancedMesh&&deck.count>1);
  const top=deck.position.y+deck.geometry.parameters.height/2;
  checkSupports(scene,deck,top);
  const at=(u,v)=>{
    const p=deck.localToWorld(new THREE.Vector3(u,0,v));
    return [p.x,p.z];
  };
  const floor=p=>land.pathAt(...p,land.terrainAt(...p));
  for(let i=-21;i<=21;i++)for(let j=-35;j<=35;j++)
    assert.ok(land.terrainAt(...at(i*.1,j*.05))<top-.01,'bank clips through deck');
  // Check every plank joint as well as the transition onto the paved path.
  for(let i=1;i<deck.count;i++){
    const joint=(i-deck.count/2)*deck.geometry.parameters.depth;
    assert.ok(Math.abs(floor(at(0,joint))-top)<1e-5,'gap between planks');
  }
  for(let i=-4;i<=7;i++){
    let last;
    for(let j=52;j>=-22;j--){
      const p=at(i*.2,j*.05),to=at(i*.2,(j-1)*.05),h=floor(p);
      assert.ok(P.clear(...p,.24),'blocked approach');
      assert.notEqual(P.passage(...p,...to),P.BLOCKED,'bank too steep');
      if(i>=-2&&i<=5&&j>=-14){
        assert.ok(P.clear(...p,.53)&&P.bikeLane(...p,...to)&&P.bikeLane(...to,...p),'blocked bicycle lane');
      }
      if(j<35)assert.ok(Math.abs(h-top)<1e-5,'feet through planks');
      if(last!=null)assert.ok(Math.abs(h-last)<.05,'lip at trail');
      last=h;
    }
  }
  for(const side of [-1,1])for(let i=-29;i<=33;i++)assert.ok(!P.clear(...at(1.98*side,.05*i)),'gap in side rail');
  // Only the paved part of the back edge should be accessible. The bend
  // at the left corner used to expose a quarter-metre drop onto the bank.
  for(let i=-42;i<=42;i++){
    const inside=at(i*.05,1.74),outside=at(i*.05,1.76);
    if(P.clear(...inside)&&P.clear(...outside))assert.ok(Math.abs(floor(inside)-floor(outside))<.05,'drop at deck edge');
  }
  for(let i=-39;i<=39;i++)assert.ok(!P.clear(...at(.05*i,-1.47)),'gap in lake rail');
  for(const road of S.roads)for(let i=1;i<road.points.length;i++){
    const [x,z]=road.points[i-1],[u,v]=road.points[i];
    if(Math.min(Math.hypot(x-st.x,z-st.z),Math.hypot(u-st.x,v-st.z))>32)continue;
    for(let k=0;k<=100;k++)assert.ok(P.clear(x+(u-x)*k/100,z+(v-z)*k/100,.53),'trail obstructed');
  }
  land.dispose();
}
console.log('PASS Peach Island: stable orchard, floating lilies, rooted reeds and stones, inset deck supports, level planks, rails and paths');
