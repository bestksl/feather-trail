// Standalone survey and route regression. Also see online-scenes for actual vehicles.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {B,G}=vm.runInNewContext(['beiyangeo','beiyanhu'].map(name=>
  fs.readFileSync(path.join(__dirname,'..','web',name+'.js'),'utf8')).join('\n')+'\n;({B:Beiyan,G:BeiyanGeo})');
const length=l=>l.slice(1).reduce((d,[x,z],i)=>d+Math.hypot(x-l[i][0],z-l[i][1]),0);
const area=l=>.5*Math.abs(l.slice(1).reduce((a,[x,z],i)=>a+x*l[i][1]-z*l[i][0],0));
const sum=(lines,f)=>lines.reduce((a,l)=>a+f(l),0);
for(const shapes of [G.streets.surface,G.streets.kerbs]){
  assert.ok(shapes.length>0);
  for(const rings of shapes)for(const ring of rings){
    assert.ok(ring.length>=3);
    for(const [x,z] of ring)assert.ok(Number.isFinite(x+z)&&!B.walkable(x,z));
  }
}
const km=(length(G.paths[0])+length(G.paths.at(-1)))/1000;
const ha=(sum(G.pools,area)-sum(G.islands,area))/1e4;
assert.equal(G.islands.length,3);assert.equal(G.pools.length,3);
assert.equal(G.bridges.length,3);
assert.ok(G.buildings.length>=1400&&G.buildings.filter(b=>b[6]>0).length>=25);
assert.ok(G.buildings.every(([x,z,dx,dz,width,kind,h])=>
  Math.hypot(dx,dz)>0&&width>0&&[0,1,2].includes(kind)&&Number.isFinite(h)&&h>=0));
assert.ok(km>5.5&&km<5.7&&ha>65&&ha<66);
for(const l of [G.park,...G.pools,...G.islands])assert.deepEqual(l[0],l.at(-1));
assert.ok(B.swimmingWater(-123,-421)&&!B.walkable(-123,-421));
for(const i of G.bridges)for(const [x,z] of G.paths[i])assert.ok(B.board(x,z)&&!B.swimmingWater(x,z));
const {stations,spawn}=B.plan;
const high=Math.max(...G.relief.flat()),row=G.relief.findIndex(l=>l.includes(high));
const dx=G.origin[0]+G.step[0]*G.relief[row].indexOf(high)-spawn.x;
const dz=G.origin[1]+G.step[1]*row-spawn.z;
assert.ok(dx>0&&dz<0&&high>=260&&Math.abs(Math.atan2(dx,-dz)-spawn.yaw)<.01);
// Both sides of the rendered 10 m diagonals must remain gentle off-trail.
let knolls=0;
for(let x=-710;x<710;x+=10)for(let z=-970;z<970;z+=10){
  const h=B.floor(x,z);
  assert.ok(Number.isFinite(h)&&h>=.78&&h<6);
  if(h>.83){
    knolls++;
    assert.ok(B.walkable(x,z)&&B.road(x,z)>16);
    assert.ok(Math.abs(B.floor(x+10,z)-h)<1.11&&Math.abs(B.floor(x,z+10)-h)<1.11);
    assert.ok(Math.abs(B.floor(x+3,z+2)-(.5*h+.3*B.floor(x+10,z)+.2*B.floor(x,z+10)))<1e-6);
  }
}
assert.ok(knolls>500);
const meadow=B.meadowSeats();
assert.ok(meadow.length>=16&&meadow.length<=24);
for(const [x,z] of meadow){
  assert.ok(B.walkable(x,z)&&B.road(x,z)>3.4&&!B.board(x,z)&&B.waterDist(x,z)>1.7);
  assert.ok(Math.hypot(x+378,z-637)>7);
}
const checked=new Set();
assert.equal(stations.length,15);
for(const start of stations)for(const stop of stations){
  if(start===stop)continue;
  const path=B.route(start,stop);
  assert.ok(path.length>1,start.name+' → '+stop.name);
  for(const [a,b] of [[start,path[0]],[stop,path.at(-1)]]){
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.01,a.name);
  }
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],key=[a.x,a.z,b.x,b.z].join(',');
    if(checked.has(key))continue;
    checked.add(key);
    const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*10);
    for(let j=0;j<=n;j++){
      const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;
      assert.equal(B.floor(x,z),B.board(x,z)?.78+.045:.78,key);
      assert.ok(B.walkable(x,z)&&!B.swimmingWater(x,z),key);
    }
  }
}
console.log('PASS Beiyanhu',km.toFixed(2),'km',ha.toFixed(2),'ha, NE summit, 210 station pairs,',checked.size,'directed edges');
