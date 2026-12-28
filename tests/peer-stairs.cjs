// node tests/peer-stairs.cjs. Exercise the actual uploaded geometry, including
// shoes and contact shadows, without requiring WebGL or a network connection.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js');
const source=fs.readFileSync('web/peerbody.js','utf8');
const length=28;
const dx=-.8,dz=-.6,road={kind:'steps',width:2.55,points:[[0,0],[dx*length,dz*length]]};
const run=Math.hypot(dx*length,dz*length)-5,span=run/Math.ceil(run/.46);
const Shushan={v5:true,roads:[road]},World={cam:{place:4}};
const PeerBody=vm.runInNewContext(source+';PeerBody',{THREE,Shushan,World});
const scene=new THREE.Scene(),model=PeerBody.create(scene);
const mesh=scene.getObjectByName('Photographers'),shadow=scene.children.find(o=>o.isInstancedMesh);
const matrix=new THREE.Matrix4(),tau=2*Math.PI;
let probes=0,peak=0,clearance=Infinity;
const centre=(p,start,n)=>{
  const sum=new THREE.Vector3();
  for(let j=start;j<start+n;j++)sum.add(new THREE.Vector3().fromBufferAttribute(p,j));
  return sum.divideScalar(n);
};
for(const dir of [1,-1])for(const rise of [.122,.218,.291])for(const hz of [30,48,120]){
  function floor(x,z){
    ++probes;
    const q=(x*dx+z*dz-2.5)/span;
    return 75+rise*(Math.floor(q)+.08*(q-Math.floor(q)));
  }
  let old,swaps=0;
  for(let i=0;i<2*hz;i++){
    const s=8+dir*i/hz;
    const p={id:0,x:s*dx+.51*dz,z:s*dz-.51*dx,lod:2,yaw:Math.atan2(dir*dx,-dir*dz)+.091,
      pitch:.16,gait:1,step:tau+i*4.6/hz,forward:1};
    probes=0;
    model.update([p],floor);
    assert.ok(probes<=7,'no additional terrain scans for stair shoes or shadows');
    const pos=mesh.geometry.attributes.position;
    const hip=centre(pos,35,7);
    // At LOD 2 the first two leg sections include 211 vertices each.
    const feet=[0,211].map(b=>{
      let gap=Infinity;
      for(let k=b+149;k<b+181;k++)gap=Math.min(gap,pos.getY(k)-floor(pos.getX(k),pos.getZ(k)));
      clearance=Math.min(clearance,gap);
      return {gap,ankle:centre(pos,b+42,7)};
    });
    const support=feet[0].gap<feet[1].gap?0:1;
    assert.ok(feet[support].gap>=-.002&&feet[support].gap<.005,
      'sole contact '+[dir,rise,hz,i,feet[support].gap]);
    shadow.getMatrixAt(0,matrix);
    const h=matrix.elements[13];
    if(old){
      const speed=Math.abs(hip.y-old.hip.y)*hz;
      peak=Math.max(peak,speed);
      assert.ok(speed<.84,'pelvis jumped '+[dir,rise,hz,i,speed]);
      assert.ok(Math.abs(h-old.h)*hz<.70,'shadow leapt between steps');
      if(old.support!==support)swaps++;
      else if(feet[support].gap<.0025&&old.feet[support].gap<.0025)
        assert.ok(feet[support].ankle.distanceTo(old.feet[support].ankle)<.002,'support foot slid');
    }
    old={hip,feet,h,support};
  }
  assert.ok(swaps>=4,'both legs should take turns supporting the body');
}
// A live room is outside the 5.0 stair map. Its ordinary gait and probes
// must not depend on the cached stair flights from another view.
const peer={id:1,x:8*dx,z:8*dz,yaw:Math.atan2(dx,-dz),pitch:0,lod:2,gait:1,step:.7};
for(const place of [0,1,2,3,6,7]){
  World.cam.place=place;
  probes=0;
  model.update([peer],()=>{probes++;return 3});
  assert.equal(probes,15,'carried mountain stair checks into another map');
}
World.cam.place=4;
Shushan.v5=false;
probes=0;
model.update([peer],()=>{probes++;return 3});
assert.equal(probes,15);
console.log('PASS stairs, uphill/downhill at 30/48/120 Hz, max vertical speed',peak.toFixed(3),'m/s, min sole gap',clearance.toFixed(4),'m');
