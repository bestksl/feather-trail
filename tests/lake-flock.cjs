// node tests/lake-flock.cjs
// Exercise World.center with the actual lake, path obstacles and branch tips.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const canvas={clientWidth:844,clientHeight:390,getContext:()=>draw,addEventListener(){}};
const document={getElementById:()=>canvas,createElement:()=>canvas};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
class Renderer{
  constructor(){this.shadowMap={}}
  setDrawingBufferSize(){}
}
const Atlas={season:0};
let seed=932;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const code=['patina','catalog','wildlife','shulink','beiyangeo','fishing','beiyanlife','beiyanhu','flight','trail',
  'shushan','parkroute','occlusion','world'].map(n=>fs.readFileSync(require.resolve('../web/'+n+'.js'),'utf8')).join('\n');
const {World,Beiyan,Wildlife}=vm.runInNewContext(code+'\n;({World,Beiyan,Wildlife})',{
  THREE:{...THREE,WebGLRenderer:Renderer},Math:math,window:{},document,Image:class {},atob,Atlas,
  devicePixelRatio:1,URLSearchParams,location:{protocol:'http:',search:'?map=beiyanhu&v=5'},matchMedia:()=>({matches:false}),
  FramePace:{scale:1,configure(){}},SceneQuality:{level:'high'}});
const create=Beiyan.create;
let land;
Beiyan.create=(scene,_,season,renderer)=>land=create(scene,images,season,renderer);
World.resize();
for(let season=0;season<4;season++){
  Atlas.season=season;
  const patches=new Set(),areas=new Set();
  let encounters=0,flushed=0;
  for(let i=0;i<48;i++){
    World.center(8,null,true);
    const members=land.roost?.members;
    if(!members)continue;
    encounters++;
    assert.ok(members.length>=2&&members.length<=4,'only one small flock per outing');
    assert.equal(new Set(members.map(b=>b.refuge)).size,members.length);
    const [x,,z]=members[0].home;
    const distance=s=>Math.hypot(s.x-x,s.z-z);
    const closest=Beiyan.plan.stations.reduce((a,b)=>distance(a)<distance(b)?a:b);
    areas.add(closest.name);patches.add(Math.round(x)+','+Math.round(z));
    // Replay the approach separately so it does not alter the outing sample.
    const savedSeed=seed,cam=World.cam;
    land.roost.step(0,cam,World.screened);
    const onGround=members.filter(m=>!m.away);
    assert.ok(onGround.length);
    Object.assign(cam,{x,y:World.footing(x,z)+1.62,z,walked:10});
    for(let f=1;f<20;f++)land.roost.step(f/30,cam,World.screened);
    seed=savedSeed;
    for(const m of onGround){
      assert.ok(m.trip&&m.rests.includes(m.trip.to),'blocked escape from feeding lane');
      flushed++;
    }
    for(const m of members){
      assert.ok(m.id===4&&m.flock==='sparrow'&&m.west&&Wildlife.lineup(8,season).includes(m.id));
      for(const p of m.rests)assert.ok(Beiyan.spots.includes(p)&&p[1]>Beiyan.floor(p[0],p[2])+.68);
      for(const spots of m.fields||[m.spots])for(const [u,y,v] of spots){
        assert.ok(Math.abs(y-World.footing(u,v)-.013)<1e-6);
        for(const [dx,dz] of [[0,0],[.28,-.092],[.28,.092],[.56,0]]){
          const a=u+dx,b=v+dz;
          assert.ok(World.clear(a,b,.38)&&!Beiyan.board(a,b)&&Beiyan.waterDist(a,b)>.5,'unsafe feeding strip');
        }
      }
    }
  }
  assert.ok(encounters>0&&encounters<48,'flocks must be possible but not guaranteed');
  assert.ok(areas.size>1&&patches.size>encounters*.8,'feeding patch stuck at one point');
  console.log({season,encounters,flushed,areas:[...areas],patches:patches.size});
}
console.log('PASS seasonal Beiyan field flocks, separate refuges and dry feeding lanes');
