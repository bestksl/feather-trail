'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const files=['catalog','wildlife','trail','habitat','fishing','green','groundcover','woodland','ridge','patina',
  'kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','monkeypark','foothills','foothills5',
  'dashu','dashu5data','dashu5','dashuscene','dashu5gates','dashu5polish','forestlod','dashu5scene','shushan','parkroute',
  'laoshanheight','laoshan','chaohuboat','heng','shulink','beiyangeo','beiyanhu','biowater'];
const src=files.map(n=>fs.readFileSync(__dirname+'/../web/'+n+'.js','utf8')).join('\n');
const cam={place:0},group=[],TrailGS={active:true};
const {B,P,S,H,T,L,G}=vm.runInNewContext(src+'\n;({B:BioWater,P:ParkRoute,S:Shushan,H:Heng,T:Trail,L:Laoshan,G:BeiyanGeo})',
  {THREE,URLSearchParams,setTimeout,location:{search:'?map=shushan'},atob,matchMedia:()=>({matches:false}),cam,group,TrailGS,Math});
const valid=(x,z,yaw=0)=>{
  const p=B.launch(x,z,yaw);
  assert.ok(p&&Number.isFinite(p.x+p.y+p.z+p.yaw),'launch '+cam.place+' '+x+' '+z);
  assert.equal(B.level(p.x,p.z),p.y);
  P.reset([{x:p.x,z:p.z,r:.12}]);
  assert.equal(B.level(p.x,p.z),null);
  P.reset([]);
  return p;
};
assert.equal(B.launch(0,11.6,0),null);
TrailGS.active=false;
for(let i=0;i<9;i++){
  cam.place=i;
  const p=valid(0,11.6);
  assert.equal(B.level(1e5,1e5),null);
  assert.equal(B.level(NaN,0),null);
  console.log('PASS launch',i,p.x,p.z,p.y);
}
cam.place=1;
assert.equal(B.level(T.shore(-5)+2,-5),null);
assert.equal(B.level(0,0),null);
cam.place=2;
assert.equal(B.level(36,-7),T.water);
assert.equal(B.level(0,138),T.water);
assert.equal(B.level(0,114),null);
for(const [x,z] of T.islets)assert.equal(B.level(x,z),null);
cam.place=3;
assert.equal(B.level(48,-14),null);
assert.equal(B.level(0,142),T.water);
assert.equal(B.level(0,20),null);
cam.place=4;
assert.ok(S.v5);
assert.equal(B.level(S.lake.x,S.lake.z),S.lake.y);
assert.equal(B.level(S.stations[5].x,S.stations[5].z),null);
cam.place=6;
assert.equal(B.level(-14,27),null);
assert.equal(B.level(-23,18),null);
assert.equal(B.level(0,L.worldZ(91)),null);
assert.equal(B.level(14,L.worldZ(113)),0);
assert.equal(B.level(14,L.worldZ(99)),null);
assert.equal(B.level(L.towerX,L.islandZ),null);
assert.equal(B.level(-10,-800),0);
cam.place=7;
assert.equal(B.level(H.mainFace.x,14),null);
for(const [x,,z] of H.birds(0,true))assert.equal(B.level(x,z),null);
assert.ok(H.birds(7,true).some(([x,y,z])=>B.level(x,z)===y));
cam.place=8;
for(const i of G.bridges)for(const [x,z] of G.paths[i])assert.equal(B.level(x,z),null);
assert.equal(B.level(-123,-421),0);
group.push({x:-123,z:-421,id:7,water:{line:0}});
const p=valid(-306,348);
assert.ok(Math.abs(p.x+10*Math.sin(p.yaw)+123)<1e-6&&Math.abs(p.z-10*Math.cos(p.yaw)+421)<1e-6);
console.log('PASS shore, rocks, posts, bridges, islands, heights and approach bearing');
