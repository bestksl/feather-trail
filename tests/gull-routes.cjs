// Follow the actual pier and open-water flight paths at independent
// simulation times. A photo/AF pass must never advance a circuit.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const T=require('../web/three.js'),{PI,sin,cos,min,max,hypot,atan2}=Math;
const read=n=>fs.readFileSync(require.resolve('../web/'+n+'.js'),'utf8');
const Laoshan=vm.runInNewContext(['patina','groundcover','fishing','laoshanheight','laoshan'].map(read).join('\n')+'\nLaoshan',
 {THREE:T,atob,matchMedia:()=>({matches:false})});
const ferry=read('ferry');
const docks=vm.runInNewContext(ferry.slice(ferry.indexOf('const docks='),ferry.indexOf('const stops='))+'docks',{Laoshan});
const {gullRoutes,gullFlock}=vm.runInNewContext(ferry.slice(ferry.indexOf('  function gullRoutes('),ferry.indexOf('  function flock('))+
 '\n;({gullRoutes,gullFlock})',{docks,PI,sin,cos,min,max,hypot,atan2});
let seed=16483;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function observe(runs,t,x,z){
 const birds=[];
 gullFlock(runs,t,{x,z},(id,key,a)=>birds.push({id,key,...a}));
 return birds;
}
let closest=Infinity,low=Infinity,samples=0;
const species=new Set(),stages=new Set(),counts=new Set();
for(let r=0;r<10;r++){
 const runs=gullRoutes(rand);
 for(const [x,z] of [[-14.5,27],[0,docks[1].z],[-5,-2480]]){
  const first=observe(runs,0,x,z);
  assert.ok(first.length>=(z===27?19:z===-2480?6:14)&&first.length<=27);
  assert.equal(new Set(first.map(b=>b.key)).size,first.length);
  for(let i=0;i<300;i++){
    const t=i*.23,live=observe(runs,t,x,z);
    assert.equal(live.length,first.length);
    if(i===0)assert.deepEqual(live,first);
    if(z===27)counts.add(live.length);
    for(let j=0;j<live.length;j++){
      const b=live[j];species.add(b.id);stages.add(b.action.stage);samples++;
      assert.ok([b.x,b.y,b.z,b.dx,b.dz,b.action.bank,b.action.pitch].every(Number.isFinite));
      if(i%16===0)assert.ok(Laoshan.floor(b.x,b.z)<b.y-1,'path inside shore or dock');
      if(z===27&&Math.abs(b.z-18)<6&&Math.abs(b.x+23)<17)assert.ok(b.y>12,'mainland mast');
      if(z===docks[1].z&&Math.abs(b.x+5.72)<6&&Math.abs(b.z+3290)<17)assert.ok(b.y>12,'island mast');
      for(let k=0;k<j;k++){
        const c=live[k];closest=min(closest,hypot(c.x-b.x,c.y-b.y,c.z-b.z));
      }
      low=min(low,b.y);
    }
  }
 }
 assert.equal(observe(runs,10,Laoshan.towerX,Laoshan.islandZ).length,0);
}
assert.ok(stages.size===2&&species.has(136)&&species.has(138)&&counts.size>1);
console.log('Gull flights',samples,'positions, minimum clearance',low,'nearest pair',closest,'counts',counts);
assert.ok(closest>1.6&&low>1.4);
