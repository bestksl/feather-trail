// The expanded mountain: five times the walkable area, a closed south lake
// with a ring footpath, the lakeside jetty, new stations and their lake life.
// Uses the real terrain, collision and scene geometry without WebGL.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['fishing','green','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','shushan'].map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const Shushan=vm.runInNewContext(sources+'\nShushan',{THREE:T,document,atob,matchMedia:()=>({matches:false})});
const scene=new T.Scene(),land=Shushan.create(scene,images,false,1);scene.updateMatrixWorld(true);
// The outer woodland must never span the open east shore. Inspect referenced
// vertices only: the perimeter grid also has unused samples along the bay.
const rim=scene.getObjectByName('Shushan outer ridge').geometry;
for(const i of rim.index.array){
  const p=rim.attributes.position;
  assert.ok(p.getX(i)<0||Math.abs(p.getZ(i))>280,'woodland triangle across the bay');
}
assert.equal(Shushan.floor(11.75,11),.045);
assert.ok(Shushan.floor(Shushan.bank(11)+1,11)<-.24);
const oldArea=60404;
let area=0;
for(let x=Shushan.westBound();x<=20;x+=4)for(let z=-300;z<=300;z+=4)if(Shushan.walkable(x,z))area+=16;
const ratio=area/oldArea;
assert.ok(ratio>4.7&&ratio<5.4,'walkable area ratio '+ratio.toFixed(2));
assert.ok(Shushan.walkable(-209,0)&&Shushan.walkable(0,-138)&&Shushan.walkable(-20,76),'outer land is walkable');
assert.ok(Shushan.walkable(-400,0)&&Shushan.walkable(-380,Shushan.ridgePath(-380))&&Shushan.walkable(-60,-240),'new outer ring is walkable');
assert.ok(Shushan.walkable(-76,3),'old ridge stays walkable');
assert.ok(Shushan.walkable(-522,0)&&!Shushan.walkable(-533,0));
assert.ok(Shushan.board(-455,1.67)&&Shushan.mapTrails[3].some(([x])=>x< -500));
for(const [x,z] of [Shushan.mapTrails[3][0],Shushan.mapTrails[3].at(-1)]){
  assert.equal(z,Shushan.ridgePath(x),'west entrance does not meet the ridge');
}
assert.equal(Shushan.stations.length,29);
assert.equal(Shushan.stations.slice(7).map(s=>s.name).join(','),'南湖栈桥,西峰云台,北岭松风,蜀峰亭,大蜀山电视塔,西岭远眺,半山云径,北麓杉谷,南麓花坡,西岭茶亭,杉岭古道,林海尽头,西谷驿站,开福寺观景台,开福寺山门,北门,南门,西入口,祥云广场,滨水林,桃花岛,樱花路');
// The mid-slope loop and both outer ring trails are continuous walkable trails.
for(const path of Shushan.mapTrails){
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)/.5);
    for(let j=0;j<=n;j++){
      const x=ax+(bx-ax)*j/n,z=az+(bz-az)*j/n;
      assert.ok(Shushan.walkable(x,z),'new trail blocked '+[x.toFixed(1),z.toFixed(1)]);
      assert.ok(Shushan.trail(x,z)<1.8,'new trail not painted '+[x.toFixed(1),z.toFixed(1)]);
    }
  }
}
// The summit now has broad shoulders rather than a sharp cone: the east
// foot starts near the ring road and the north/south crest is much longer.
assert.ok(Shushan.floor(-30,0)>35&&Shushan.floor(-30,0)<52.5,'east face too steep: '+Shushan.floor(-30,0));
assert.ok(Shushan.floor(-45,50)>20&&Shushan.floor(-45,-50)>20,'crest too narrow');
assert.equal(Shushan.pavilion.x,-96);assert.equal(Shushan.pavilion.z,26);
assert.ok(Math.hypot(Shushan.pavilion.x-Shushan.stations[8].x,Shushan.pavilion.z-Shushan.stations[8].z)>40,'pavilion still crowded next to 西峰云台');
assert.equal(Shushan.floor(Shushan.pavilion.x,Shushan.pavilion.z),59.4);
for(const dx of [-2.6,0,2.6])for(const dz of [-2.6,0,2.6])
  assert.equal(Shushan.floor(Shushan.pavilion.x+dx,Shushan.pavilion.z+dz),59.4,'slope inside pavilion');
// Expanded forest crowns and collision footprints used to be created after
// the last trunk submission, leaving invisible obstacles under floating leaves.
const tree=land.obstacles.find(o=>o.x< -110&&o.r>.25&&'bark' in o);
const ray=new T.Raycaster(new T.Vector3(tree.x-.7,Shushan.floor(tree.x,tree.z)+.5,tree.z),
  new T.Vector3(1,0,0),0,1.4);
assert.ok(ray.intersectObjects(land.occluders,false).length,'no trunk at outer tree footprint');
for(const [i,s] of Shushan.stations.entries())assert.ok(Shushan.walkable(s.x,s.z)&&Number.isFinite(Shushan.floor(s.x,s.z)),s.name+' is not reachable');
for(const i of [7,8,9])assert.equal(Shushan.zone(Shushan.stations[i].x,Shushan.stations[i].z),i);
assert.equal(Shushan.floor(Shushan.stations[5].x,Shushan.stations[5].z),70);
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
assert.equal(land.roost.members.filter(m=>m.stop===7&&m.id===0).length,1,'duplicate kingfisher at south lake');
for(const m of land.roost.members.filter(m=>m.stop===7&&!m.pond)){
  for(const p of [m.home,m.refuge]){
    const [x,y,z]=p;
    if(m.waterside&&p===m.home)assert.ok(land.lakeLife.feeding[m.id===0?'posts':'shoals'].includes(p));
    else assert.ok(Shushan.lakeD(x,z)>1&&y>0,'submerged lake perch');
  }
}
// Lake life: several schools of fish, lily pads, a diving kingfisher and a wading egret.
assert.ok(land.lakeLife.fish.length>=50,'fish schools missing');
require('./feeding-habitat.cjs').verify(land.lakeLife);
let fishMesh=null,padMesh=null;
scene.traverse(o=>{
  if(o.isInstancedMesh){if(o.count===land.lakeLife.fish.length)fishMesh=o;if(o.geometry&&o.geometry.type==='CircleGeometry'&&o.count>20)padMesh=o}
});
assert.ok(fishMesh&&padMesh,'lake life meshes are not in the scene');
// Old landmarks, the loop road and the summit are unchanged.
assert.ok(Shushan.route.some(([x,z])=>x===-48&&z===0));
// A spiral stair climbs the broadcast tower: continuous height, top gallery at the deck.
{
  const tower=Shushan.tower,pt=(r,a)=>[tower.x+Math.cos(a)*r,tower.z+Math.sin(a)*r];
  assert.equal(tower.top-tower.base,18);
  assert.ok(!Shushan.walkable(tower.x,tower.z));
  const depth=tower.run*tower.mid/tower.steps,rise=tower.rise/(tower.steps*tower.flights);
  assert.ok(depth>=.25&&rise<=.18&&tower.stairOut-tower.stairIn>=2,'usable walking dimensions');
  // Cast onto the rendered metalwork. A collision-only bridge or missing
  // wedge can pass the route walk and still look like a floating staircase.
  const down=new T.Vector3(0,-1,0);
  const ray=new T.Raycaster(undefined,down,0,.45);
  function hit(r,t,meshes){
    const [x,z]=pt(r,tower.start+t),y=Shushan.floor(x,z);
    assert.ok(Shushan.walkable(x,z),'closed step at '+[r,t]);
    ray.ray.origin.set(x,y+.25,z);
    const h=ray.intersectObjects(meshes,false)[0];
    assert.ok(h&&Math.abs(h.point.y-y)<.06,'unsupported step at '+[r,t]);
    return h.object;
  }
  const stairs=[hit(tower.mid,-tower.entry/2,land.occluders)];
  hit((tower.deckOut+tower.stairIn)/2,tower.turn+.015,stairs);
  for(let k=0;k<tower.flights;k++){
    const start=tower.landing+k*(tower.run+tower.rest),end=start+tower.run;
    const height=tower.base+(k+1)*tower.rise/tower.flights;
    assert.ok(Math.abs(tower.stairY(end)-height)<.001,'wrong flight height');
    assert.ok(Math.abs(tower.stairY(end+tower.rest*.96)-height)<.001,'sloping landing');
    hit(tower.mid,end+tower.rest/2,stairs);
    for(let j=0;j<tower.steps;j++){
      const middle=start+(j+.5)*tower.run/tower.steps;
      hit(tower.mid,middle,stairs);
      hit(j%2?tower.stairIn+.15:tower.stairOut-.15,middle,stairs);
    }
  }
  const top=Shushan.floor(...pt(4,tower.start+tower.turn-.2));
  assert.equal(top,tower.top);assert.ok(Shushan.walkable(...pt(4,tower.start+tower.turn-.2)));
  assert.ok(tower.top-Shushan.floor(...pt(tower.mid,tower.start+tower.turn-.01))<.1);
  assert.ok(!Shushan.walkable(...pt(tower.mid,tower.start+tower.turn+tower.landing+.05)),'rail closes above the top landing');
  assert.ok(Shushan.walkable(...pt(4,0)),'top gallery is walkable all round');
  assert.ok(Shushan.upland().some(p=>Math.abs(p[1]-tower.perch)<.01),'no tower-top perch');
  for(const [i,extra] of [[10,'蜀峰亭'],[11,'大蜀山电视塔'],[12,'西岭远眺']])assert.equal(Shushan.stations[i].name,extra);
  assert.ok(Shushan.summitPits.length===5,'summit tree pits');
}
assert.ok(land.obstacles.some(o=>o.x<-100)&&land.obstacles.some(o=>o.z>80),'new outer areas have no vegetation blockers');
land.dispose();
console.log('PASS big Shushan: '+area.toFixed(0)+' m² ('+ratio.toFixed(2)+'×), ring lake, jetty, new stations and fishing lake life');
