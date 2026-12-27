// node tests/wading-rocks.cjs
// Replay actual selection, station resurvey and departure. Only the RNG's
// choice among already eligible rocks is steered, never the actor position.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const src=n=>fs.readFileSync(path.join(__dirname,'../web',n+'.js'),'utf8');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
let seed,force,steer;
const math=Object.create(Math);
math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return force??seed/4294967296};
const code=['patina','groundcover','fishing','trail','lowlands','lakebench','laketrees','lake','heng','catalog','wildlife'].map(src).join('\n')
  .replace('const pick=a=>a[Math.floor(Math.random()*a.length)];','const pick=a=>select(a,Math.random());')
  .replace('ids:()=>actors.map', 'actors:()=>actors,depart,ids:()=>actors.map');
const {Heng:H,Wildlife:w,Trail,LakePark}=vm.runInNewContext(code+'\n({Wildlife,Heng,Trail,LakePark})',
  {THREE,Math:math,document,atob,matchMedia:()=>({matches:false}),setTimeout,
   select(a,r){return (Array.isArray(a[0])&&steer&&a.find(steer))||a[Math.floor(r*a.length)]}});
const scene=new THREE.Scene(),land=H.create(scene,images);
scene.updateMatrixWorld(true);
const rockMeshes=scene.children.filter(o=>o.isInstancedMesh&&o.geometry.type==='IcosahedronGeometry');
const down=new THREE.Vector3(0,-1,0);
const riverY=H.waterAt;
const rock=([x,,z])=>z<=-74&&z>=-138&&(z+74)%8===0&&Math.abs(H.waterDist(x,z)+1.9)<1e-5||
  [-166,-183,-191,-276,-291,-181,-192,-198].includes(z)&&H.waterDist(x,z)<0;
const data=[],errors=[];
function observe(id,phase,p){
  const {x,y,z,mode}=p,bed=H.floor(x,z),surface=H.waterDist(x,z)<=0?riverY(x,z):null;
  const ray=new THREE.Raycaster(new THREE.Vector3(x,y+.1,z),down,0,.2);
  const support=mode==='rest'?ray.intersectObjects(rockMeshes,false).find(h=>Math.abs(h.point.y-y)<.002)?.point.y:null;
  const row={id,phase,x,y,z,mode,bed,surface,support};
  data.push(row);
  if(surface!=null&&y<surface-.01||mode==='rest'&&support==null)errors.push(row);
}
const rocks=H.birds(16).filter(rock);
assert.equal(rocks.length,17); // Nine shallows and eight on the two banks of the expanded river.
for(const [x,y,z] of H.birds(16))observe(16,'rock',{x,y,z,mode:'rest'});
const camera=({x,z,yaw,pitch})=>({x,z,y:H.floor(x,z)+1.62,yaw,pitch,w:1280,h:800,mm:62,walked:1});
const trunks=land.obstacles.filter(o=>o.bark).map(o=>o.bark);
function start(id,group){
  seed=641220^(id*67);force=undefined;steer=group?rock:null;
  w.reset(7,false,-1,trunks);
  if(group)w.populate(w.lineup(7,-1));
  const view=camera(H.plan.stations[0]);
  w.step(0,null,view);
  if(id>=30)w.exchange(id,null,view);else w.populate([id]);
  steer=null;
  const actors=w.actors(),a=actors.find(a=>a.id===id);
  assert.ok(a);actors.splice(0,actors.length,a);
  return a;
}
for(const id of [16,25,29]){
  const a=start(id,true);
  assert.ok(rock(a.at));
  observe(id,'spawn '+(641220^(id*67)),w.sample(id,.3));
  let t=17;
  for(let n=0;n<3;n++){
    steer=rock;force=[.95,.17,.02][n];w.depart(a,t);steer=null;
    if(!a.trip)continue;
    const {start,duration}=a.trip;
    for(const u of [0,.1,.5,.95,.99])observe(id,'flight',w.sample(id,start+duration*u));
    w.step(start+duration+.002);
    observe(id,'landing',w.sample(id,start+duration+.002));
    t=a.landed+10;
  }
  assert.ok(data.some(r=>r.id===id&&r.phase==='landing'&&rock([r.x,r.y,r.z])));
}
for(const id of [6,15,25,29,74]){
  const a=start(id,false);
  for(let i=0;i<=10;i++){
    const t=1.2*(i+1);w.step(t,null,camera(H.plan.stations[i]));
    if(a.trip)break;
    if(i===10)observe(id,'station 11 '+(641220^(id*67)),w.sample(id,t));
  }
  assert.ok(data.some(r=>r.id===id&&r.phase.startsWith('station 11')&&r.z<=-74));
}
// The exposed rock is a real support for egrets. At the exact edge of
// the northern water mesh it is unsuitable for a terrestrial bird.
const stone=LakePark.bankSpots().find(p=>p[0]===11.9);
assert.ok(stone&&!Trail.pier(stone[0],stone[2])&&stone[1]>Trail.water);
console.log("Checked",data.length,"wader samples and",rocks.length,"bay rocks");
assert.equal(Trail.dryPerch(stone,3),false);
assert.deepEqual(errors,[]);
land.dispose();
