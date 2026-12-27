// Walkable deck edges can be less than one stride from the lake bed.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),THREE=require('../web/three.js');
const source=['laoshanheight','laoshan','shushan','peerbody'].map(name=>fs.readFileSync('web/'+name+'.js','utf8')).join('\n');
const {Laoshan,Shushan,PeerBody}=vm.runInNewContext(source+'\n;({Laoshan,Shushan,PeerBody})',{THREE,atob});
const scene=new THREE.Scene(),model=PeerBody.create(scene),mesh=scene.getObjectByName('Photographers');
const shadow=scene.children.find(obj=>obj.isInstancedMesh),matrix=new THREE.Matrix4();
function check(p,floor){
  const base=floor(p.x,p.z)+(p.hop||0);
  model.update([p],floor);
  const {index,attributes:{position},drawRange}=mesh.geometry;
  let low=Infinity,high=-Infinity;
  for(let i=0;i<drawRange.count;i++){
    const y=position.getY(index.getX(i))-base;
    low=Math.min(low,y);high=Math.max(high,y);
  }
  assert.ok(low>-.06&&low<.05&&high<2.1,'body heights '+[low,high]+' at '+JSON.stringify(p));
  shadow.getMatrixAt(0,matrix);
  assert.ok(new THREE.Vector3(0,0,1).transformDirection(matrix).y>.999,'shadow tilted off deck');
}
for(const [map,x,z] of [[Laoshan,-20,31.45],[Laoshan,-2.06,27],[Laoshan,-176,Laoshan.worldZ(-100)],
                       [Shushan,-20,90.16],[Shushan,-21.25,88]]){
  assert.ok(map.walkable(x,z));
  assert.ok(Math.abs(map.floor(x+.15,z+.089)-map.floor(x-.15,z-.089))>5,'expected a drop at '+[x,z]);
  for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*.73]){
    for(const lod of [0,1,2]){
      const p={x,z,lod,yaw,pitch:0};
      check(p,map.floor);
      check({...p,gait:1,step:1.5,stance:1,lift:1},map.floor);
      check({...p,gait:1,step:.7,hop:.28},map.floor);
    }
    check({x,z,yaw,pitch:0,portrait:true,posed:true,pose:2},map.floor);
  }
}
// LOD 0 starts each leg with a four-vertex ring centred at the planted foot.
const p={x:0,z:0,lod:0,yaw:0,pitch:0};
function leftFoot(){
  const a=mesh.geometry.attributes.position,foot=new THREE.Vector3();
  for(let i=0;i<4;i++)foot.add(new THREE.Vector3().fromBufferAttribute(a,i));
  return foot.multiplyScalar(.25);
}
let samples=0;
model.update([p],x=>{samples++;return 1+x*.4});
assert.equal(samples,7,'no extra terrain probes on an ordinary slope');
assert.ok(leftFoot().distanceTo(new THREE.Vector3(-.126,1-.126*.4,-.093))<1e-5,'slope contact');
for(const outside of [8,-15,NaN]){
  check(p,x=>x<-.05?outside:1);
  assert.ok(leftFoot().distanceTo(new THREE.Vector3(0,1,-.093))<1e-5,'keep the step along the edge');
}
// Check rendered vertices, including the leading toe at full stride.
for(const lod of [1,2])for(const yaw of [0,.75,Math.PI/2,Math.PI,4.3])
  for(const step of [0,.6,1.5,3.9])for(const hop of [0,.31]){
    const floor=(x,z)=>3+.27*x-.39*z;
    model.update([{...p,id:1,lod,yaw,step,gait:step?1:0,hop}],floor);
    const {index,attributes:{position},drawRange}=mesh.geometry;
    let low=Infinity;
    for(let j=0;j<drawRange.count;j++){
      const i=index.getX(j);
      low=Math.min(low,position.getY(i)-floor(position.getX(i),position.getZ(i))-hop);
    }
    assert.ok(low>-.01&&low<.025,'sole clearance '+[lod,yaw,step,hop,low]);
  }
model.update([{...p,rider:{base:1,height:.813,bike:true,pilot:true}}],()=>assert.fail('rider must use footrests'));
assert.ok(leftFoot().y>1.2);
assert.equal(shadow.count,0);
console.log('PASS photographer footing and shadows on lake piers, slopes, jumps, portraits and bikes');
