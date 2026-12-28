// Build the default mountain (not the 4.0 fallback), with physical walkway and flight clearance.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['catalog','wildlife','trail','fishing','green','groundcover','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','monkeypark','foothills','foothills5','dashu','dashu5data','dashu5','dashuscene','dashu5gates','dashu5polish','forestlod','dashu5scene','shushan','parkroute']
  .map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
let seed=2085;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const {S,W,P,Trail}=vm.runInNewContext(sources+'\n;({S:Shushan,W:Wildlife,P:ParkRoute,Trail})',
  {THREE,Math:math,URLSearchParams,location:{search:'?map=shushan'},atob,document,matchMedia:q=>({matches:q.includes('coarse')})});
const scene=new THREE.Scene(),gates=new Map(),entrance=S.entranceFlock;
S.entranceFlock=(...args)=>{gates.set(args[0],args);return entrance(...args)};
const land=S.create(scene,images,false,1);
scene.updateMatrixWorld(true);
console.log(S.gateSites.map(g=>[S.stations[g.i].name,gates.get(g.i)?.[2]?.length,land.roost.members.filter(a=>a.stop===g.i&&a.flock==='sparrow').length]));
const surface=Trail.pathIndex(THREE,land.walkPaths);
P.reset(land.obstacles,true);
W.reset(4,false,1,[],land.lakeLife,land.roost.members,{floor:Trail.floor,someInBox:P.someInBox});
const objects=[];
scene.traverse(o=>{if(o.isMesh&&/入口|南门|北门|栖枝|枝杈|林枝|树干|枝干/.test(o.name))objects.push(o)});
const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.09);
for(const g of S.gateSites){
  const args=gates.get(g.i),st=S.entranceSpawn(g.i),layers=new Set();
  const rejected={};let empty=0,groups=0,escaped=0,total=0,near=0;
  for(const p of args[2]){
    layers.add(p.layer);
    ray.ray.origin.set(p[0],p[1]+.045,p[2]);
    const hit=ray.intersectObjects(objects,false).find(h=>Math.abs(h.point.y-p[1])<.003);
    assert.ok(hit,'missing '+p.layer+' '+p);
  }
  for(let n=0;n<100;n++){
    const draw=entrance(...args);
    if(!draw.length){empty++;continue}
    if(draw[0].id!==4)continue;
    groups++;
    const roost=S.dayFlock(draw,S.ground),birds=roost.members;
    const c={...st,y:S.floor(st.x,st.z)+1.62,walked:0,flushRadius:6.2};
    const feeding=birds.filter(a=>!a.startHigh);
    if(feeding.some(a=>Math.hypot(st.x-a.home[0],st.z-a.home[2])<6.4))near++;
    for(let i=0;i<=20;i++){
      const t=i*.2;roost.step(t,c);
      for(const a of feeding){
        const p=roost.sample(a,t,c);
        assert.equal(p.mode,'rest');
        assert.deepEqual(p,roost.sample(a,t,c));
        const h=surface(p.x,p.z,land.terrainAt(p.x,p.z));
        if(Math.abs(p.y-h-.013)>.069)throw Error('paving '+g.i+' '+[p.x,p.y,p.z,h]);
      }
    }
    const lifted=new Map(),warned=new Set();
    for(let j=0;j<230;j++){
      const t=4+j*.05,d=Math.min(6,j*.15);
      Object.assign(c,{x:st.x+d*Math.sin(st.yaw),z:st.z-d*Math.cos(st.yaw),walked:d,
        velocityX:j<40?3*Math.sin(st.yaw):0,velocityZ:j<40?-3*Math.cos(st.yaw):0,flushRadius:j<40?7:6.2});
      c.y=S.floor(c.x,c.z)+1.62;
      roost.step(t,c);
      for(const a of feeding){
        if(a.alertUntil>t)warned.add(a);
        if(a.trip&&!a.away){
          assert.ok(warned.has(a));
          assert.ok(a.rests.includes(a.trip.to));
          if(!lifted.has(a))lifted.set(a,a.trip.start);
          assert.equal(lifted.get(a),a.trip.start,"repeat alarm while stationary");
        }
      }
    }
    for(const a of feeding)if(!lifted.has(a))rejected[a.refuge.layer]=(rejected[a.refuge.layer]||0)+1;
    escaped+=lifted.size;total+=feeding.length;
    assert.equal(new Set(birds.map(a=>a.refuge)).size,birds.length);
  }
  console.log(g.i,{empty,groups,near,escaped,total,rejected,layers:[...layers]});
  assert.ok(groups>65&&groups<100&&empty>0&&escaped>.9*total);
}
land.dispose();
