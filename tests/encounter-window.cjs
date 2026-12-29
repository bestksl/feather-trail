// Project actual feeding strips at the same walk-in FOV as the phone.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const code=['catalog','wildlife','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const F=vm.runInNewContext(code+'\n;FieldFlock',{THREE,atob,matchMedia:()=>({matches:false})});
let seed=4823;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const camera=new THREE.PerspectiveCamera(58,844/390,.046,165);
camera.position.set(0,1.62,0);
let quiet=0,groups=0,alone=0,total=0,visible=0,left=0,right=0,elevated=0,highSeen=0;
const soil=()=>0;
for(let i=0;i<1200;i++){
  const yaw=i*Math.PI/17,s=Math.sin(yaw),c=Math.cos(yaw),pitch=.035;
  camera.rotation.set(pitch,-yaw,0,'YXZ');
  camera.updateMatrixWorld(true);
  // Some supports are behind the photographer. Seven in the approach
  // are available, enough even if all but the first start high.
  const points=Array.from({length:18},(_,j)=>{
    const r=j%2?j:-j,d=j<10?9+j*.45:-7;
    return [r*c+d*s,2,r*s-d*c];
  });
  const seats=F.entranceFlock(0,{x:0,z:0,yaw,pitch,halfW:14},points,soil,()=>true,22,random);
  total+=seats.length;
  if(!seats.length){quiet++;continue}
  if(seats[0].id!==4){alone++;continue}
  groups++;
  const all=seats.flatMap(a=>a.rests);
  assert.ok(all.every(p=>points.includes(p))&&new Set(all).size===all.length);
  let l=false,r=false;
  for(const a of seats){
    assert.equal(a.home,a.spots[0]);
    if(a.fields)assert.equal(a.fields[0],a.spots);
    const [x,h,z]=a.startHigh?a.refuge:a.home;
    const p=new THREE.Vector3(x+(a.startHigh?0:.28),h,z).project(camera);
    const px=422*(1+p.x),py=195*(1-p.y);
    if(a.startHigh){
      elevated++;
      if(p.z<1&&px>217&&px<644&&py>96&&py<218)highSeen++;
      continue;
    }
    const d=(x+.28)*s-z*c;
    if(d<3.6||d>7||py<250||py>326)continue;
    if(px>=328&&px<=405)l=true;
    if(px>=526&&px<=618)r=true;
  }
  if(l||r)visible++;
  if(l)left++;
  if(r)right++;
}
console.log({quiet,groups,alone,total,visible,left,right,elevated,highSeen});
// Identical encounter rolls and sizes for this survey before reframing.
assert.deepEqual([quiet,groups,alone,total,elevated],[53,1026,121,6235,1341]);
const both=left+right-visible;
assert.ok(visible>.92*groups&&both>.7*groups&&highSeen>.94*elevated);

// No dry patch near the lens. Every toe and every hop must stay on the
// far slope instead, even when the foreground is the easier composition.
const slope=(x,z)=>.06*x-.025*z,dry=(x,z)=>z< -7;
const supports=Array.from({length:12},(_,i)=>[i-6,2,-13]);
const st={x:0,z:0,yaw:0,trail:true};
let hops=0;
for(let i=0;i<60;i++){
  const seats=F.entranceFlock(1,st,supports,slope,dry,22,random);
  const f=F.dayFlock(seats,slope);
  for(const a of f.members)if(a.id===4){
    for(let j=0;j<100;j++){
      const p=f.sample(a,j/30);
      assert.ok(dry(p.x,p.z));
      assert.ok(Math.abs(p.y-slope(p.x,p.z)-.013-p.gait.rise)<1e-8);
      if(p.gait.hop>.1)hops++;
    }
  }
}
assert.ok(hops>0);
