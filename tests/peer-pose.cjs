// Test the meshes actually sent to the renderer, including warm caches.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const {PeerBody,Wardrobe,Shelf}=vm.runInNewContext(['equipment','rig','wardrobe','peerbody']
  .map(name=>fs.readFileSync(__dirname+'/../web/'+name+'.js','utf8')).join('\n')+
  '\n;({PeerBody,Wardrobe,Shelf})',{THREE});
const scene=new THREE.Scene(),model=PeerBody.create(scene);
const mesh=scene.getObjectByName('Photographers'),floor=()=>0;
const player={x:0,z:0,yaw:.75,id:0,skin:'pine',team:0,white:true,long:true,lod:2,rig:32};
function render(list){
  model.update(list,floor);
  assert.equal(scene.children.length,2);
  const {index,attributes:{position,normal,color},drawRange}=mesh.geometry;
  const n=position.updateRanges[0].count/3;
  assert.ok(n<=list.length*4096&&n>0&&drawRange.count<=index.count);
  return {index,position,normal,color,n,count:drawRange.count};
}
const poses=render([player]);
const saved=[poses.index.version,poses.color.version];
const tint=new THREE.Color(PeerBody.optics(player).ring).toArray().map(x=>Math.round(x*255));
function ring(p){
  const {position,color,n}=render([p]),center=new THREE.Vector3(),axis=new THREE.Vector3();
  const points=[];
  for(let i=0;i<n;i++)if(tint.every((c,j)=>color.array[i*3+j]===c)){
    const v=new THREE.Vector3().fromBufferAttribute(position,i);points.push(v);center.add(v);
  }
  assert.equal(points.length,24);
  for(let i=0;i<12;i++)axis.add(points[i+12]).sub(points[i]);
  return {center:center.divideScalar(points.length),axis:axis.normalize()};
}
for(const pitch of [-.61,0,.63]){
  const p={...player,pitch};
  let last=ring(p);
  for(let i=1;i<=30;i++){
    const next=ring({...p,lift:i/30,stance:i/30});
    assert.ok(last.center.distanceTo(next.center)<.095,'discontinuous lift');
    last=next;
  }
  const expected=new THREE.Vector3(Math.sin(p.yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(p.yaw)*Math.cos(pitch));
  assert.ok(last.axis.distanceTo(expected)<.0001,'lens tracking should not inherit shoulder twist');
}
assert.deepEqual([poses.index.version,poses.color.version],saved,'pose changes only upload position and normal');
const change=render([{...player,wrap:1}]);
assert.ok(change.index.version>saved[0]&&change.color.version>saved[1],'different cloth must invalidate the batch');
const kits=Shelf.bodies.flatMap(body=>Shelf.lenses(body).map(optic=>PeerBody.rig(body,optic)));
let peak=0;
for(const [i,rig] of kits.entries()){
  for(const skin of Wardrobe.skins){
    const p={...player,skin:skin.id,rig,wrap:i%4,white:!!(i%2),lift:(i%5)/4,pitch:.37};
    const {position,normal,index,n,count}=render([p]);
    peak=Math.max(peak,n);
    assert.ok(position.array.subarray(0,n*3).every(Number.isFinite)&&normal.array.subarray(0,n*3).every(Number.isFinite));
    for(let j=0;j<count;j++)if(index.array[j]>=n)assert.fail('stale camera indices');
  }
}
for(const lod of [0,1,2])for(const skin of Wardrobe.skins){
  const list=Array.from({length:8},(_,id)=>({...player,id,skin:skin.id,lod,x:id,wrap:id%3+1,rig:96,stance:id%2,lift:id/7}));
  const a=render(list),count=a.count,first=a.position.array.slice(0,a.n*3);
  render([player]);
  const b=render(list);
  assert.equal(b.count,count);
  assert.deepEqual(b.position.array.subarray(0,b.n*3),first,'kit cache changed pose');
}
console.log('PASS',kits.length,'kits ×',Wardrobe.skins.length,'outfits, peak',peak,'vertices, full rooms, alignment and upload reuse');
