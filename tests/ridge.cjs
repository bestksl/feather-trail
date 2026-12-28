// Use the production terrain, obstacles and branch geometry without WebGL.
const T=require('../web/three.js'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=new Proxy({},{get:(o,k)=>o[k]??(()=>ctx)});
const document={createElement:()=>({getContext:()=>ctx})};
const images=new Proxy({},{get:()=>({width:40,height:40})});
const source=['fishing','green','woodland','trail','ridge','patina','shushan','catalog','wildlife','encounters']
  .map(f=>fs.readFileSync('web/'+f+'.js','utf8')).join('\n');
const LiveRoom={self:null};
const {Shushan:S,Encounters:E,Catalog,Wildlife:W}=vm.runInNewContext(source+';({Shushan,Encounters,Catalog,Wildlife})',
  {THREE:T,LiveRoom,document,atob,matchMedia:()=>({matches:true})});
const {x,z}=S.stations[5];
assert.equal(S.floor(x,z),70);
assert.equal(S.walkable(-76,3),true);
LiveRoom.self={id:1};assert.equal(S.walkable(-76,3),false);
assert.equal(S.walkable(-63,3),true);LiveRoom.self=null;
for(const season of [0,1,2,3])for(const night of [false,true]){
  const scene=new T.Scene(),land=S.create(scene,images,night,season);scene.updateMatrixWorld(true);
  const d=(x,z)=>Math.min(...land.obstacles.map(o=>Math.hypot(x-o.x,z-o.z)-o.r));
  let margin=Infinity;
  for(let x=-48;x>=-76;x-=.1){
    const z=S.ridgePath(x);
    assert.ok(S.walkable(x,z));margin=Math.min(margin,d(x,z));
    assert.ok(d(x,z)>.32,'obstruction at '+[x,z,season,night]);
  }
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.24);
  for(const [x,y,z] of S.upland()){
    ray.ray.origin.set(x,y+.16,z);
    const hit=ray.intersectObjects(land.occluders,false)[0];
    assert.ok(hit&&Math.abs(hit.point.y-y)<.005,'bad ridge perch '+[x,y,z]);
  }
  const place=night?5:4;
  W.reset(place,false,season);
  const id=Catalog.findIndex((b,id)=>b.place===place&&W.present(id,season)&&[10,23,27,28].includes(b.base));
  const summit={place,x:-55,z:1,yaw:-Math.PI/2};
  const stop=W.owlStop(id);
  if(night)assert.equal(W.exchange(id,null,summit),false);
  assert.ok(W.exchange(id,null,night?S.stations[stop]:summit));
  const a=W.sample(id,0);
  const habitat=night?S.spots(Catalog[id].base,stop):S.upland();
  assert.ok(habitat.some(p=>Math.hypot(a.x-p[0],a.z-p[2])<.01));
  console.log('Clear western path, ridge visitor and feet',season,night,margin.toFixed(2));
  land.dispose();
}
let seed=812338;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
for(const place of [4,5]){
  const pool=Catalog.map((b,id)=>({...b,id})).filter(b=>b.place===place&&W.present(b.id,2));
  const results={};
  for(const [x,z] of [[0,16],[12,5],[-14,-8],[-55,1]]){
    const zone=E.habitat({place,x,z});
    const counts={water:0,rock:0,canopy:0};
    const bins=[0,0,0,0];
    for(let i=0;i<20000;i++){
      const b=E.draw(pool,{},null,0,0,rand,zone);
      bins[b.tier]++;
      if([0,1,29].includes(b.base))counts.water++;
      if([20,22,11].includes(b.base))counts.rock++;
      if([5,10,12,13,14,21,23,27,28].includes(b.base))counts.canopy++;
    }
    for(const b of pool)assert.equal(E.draw(pool,{},b.id,E.limits[b.tier]-1,0,rand,zone).id,b.id);
    const sum=E.odds.reduce((n,w,t)=>n+(pool.some(b=>b.tier===t)?w:0),0);
    for(const [i,v] of bins.entries())if(pool.some(b=>b.tier===i))assert.ok(Math.abs(v/20000-E.odds[i]/sum)<.013);
    results[zone]=counts;
  }
  console.log(place,results);
  assert.ok(results.water.water>results.ridge.water*1.45);
  assert.ok(results.ridge.canopy>results.water.canopy*1.45);
  if(place===4)assert.ok(results.rock.rock>results.forest.rock*1.45);
}
