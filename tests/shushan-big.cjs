// The expanded mountain: five times the walkable area, a closed south lake
// with a ring footpath, the lakeside jetty, new stations and their lake life.
// Uses the real terrain, collision and scene geometry without WebGL.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['green','woodland','ridge','shushan'].map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const Shushan=vm.runInNewContext(sources+'\nShushan',{THREE:T,document,atob,matchMedia:()=>({matches:false})});
const scene=new T.Scene(),land=Shushan.create(scene,images,false,1);scene.updateMatrixWorld(true);
const oldArea=12068.5;
let area=0;
for(let x=-212;x<=20;x+=2)for(let z=-142;z<=142;z+=2)if(Shushan.walkable(x,z))area+=4;
const ratio=area/oldArea;
assert.ok(ratio>4.6&&ratio<5.6,'walkable area ratio '+ratio.toFixed(2));
assert.ok(Shushan.walkable(-209,0)&&Shushan.walkable(0,-138)&&Shushan.walkable(-20,76),'outer land is walkable');
assert.ok(Shushan.walkable(-76,3),'old ridge stays walkable');
assert.equal(Shushan.stations.length,10);
assert.equal(Shushan.stations.slice(7).map(s=>s.name).join(','),'南湖栈桥,西峰云台,北岭松风');
for(const [i,s] of Shushan.stations.entries())assert.ok(Shushan.walkable(s.x,s.z)&&Number.isFinite(Shushan.floor(s.x,s.z)),s.name+' is not reachable');
for(const i of [7,8,9])assert.equal(Shushan.zone(Shushan.stations[i].x,Shushan.stations[i].z),i);
// The lake is actually water at its centre and the whole ring trail is dry.
const lake=Shushan.lake;
assert.ok(Shushan.lakeD(lake.x,lake.z)<.01&&Shushan.floor(lake.x,lake.z)<-2&&!Shushan.walkable(lake.x,lake.z),'lake centre is water');
let ringBad=0,ringTrail=0;
for(let i=0;i<120;i++){
  const a=i*Math.PI/60*2,x=lake.x+Math.cos(a)*lake.rx*.94,z=lake.z+Math.sin(a)*lake.rz*.94;
  if(!Shushan.walkable(x,z))ringBad++;
  if(Shushan.trail(x,z)<1.5)ringTrail++;
}
assert.equal(ringBad,0,'ring path blocked');
assert.equal(ringTrail,120,'ring path is not a trail');
// The jetty is a flat deck above the water and can be walked to its end.
for(const z of [82,85,88,90])assert.equal(Shushan.floor(-20,z),2.05);
assert.ok(Shushan.walkable(-20,89)&&!Shushan.walkable(-20,91),'jetty extends onto the lake only');
// The roost now has new residents at the lake and the two new summits.
for(const stop of [7,8,9])assert.ok(land.roost.members.some(m=>m.stop===stop),'no roost at stop '+stop);
assert.ok(land.roost.members.some(m=>m.stop===7&&m.id===0),'no kingfisher perch at the south lake');
// Lake life: several schools of fish, lily pads, a diving kingfisher and a wading egret.
assert.ok(land.lakeLife.fish.length>=50,'fish schools missing');
assert.equal(land.lakeLife.fishers.length,2);
assert.equal(land.lakeLife.fishers.map(f=>f.id).join(','),'0,6');
let fishMesh=null,padMesh=null;
scene.traverse(o=>{
  if(o.isInstancedMesh){if(o.count===land.lakeLife.fish.length)fishMesh=o;if(o.geometry&&o.geometry.type==='CircleGeometry'&&o.count>20)padMesh=o}
});
assert.ok(fishMesh&&padMesh,'lake life meshes are not in the scene');
// Old landmarks, the loop road and the summit are unchanged.
assert.equal(Shushan.floor(Shushan.stations[5].x,Shushan.stations[5].z),34);
assert.ok(Shushan.route.some(([x,z])=>x===-48&&z===0));
assert.ok(land.obstacles.some(o=>o.x<-100)&&land.obstacles.some(o=>o.z>80),'new outer areas have no vegetation blockers');
land.dispose();
console.log('PASS big Shushan: '+area.toFixed(0)+' m² ('+ratio.toFixed(2)+'×), ring lake, jetty, new stations and fishing lake life');
