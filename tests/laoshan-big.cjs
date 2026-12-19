// The 2.0 姥山岛: the old 50,100 m² island + 中庙 shore grow by ~32% with
// the 红石矶 headland + 望姥亭 ridge on the mainland and a new 南塘 loop and
// 圣妃庙 spur on the island, five new stations, and a fish / kingfisher /
// egret pond ecology. Uses the real terrain, collision and scene geometry
// without WebGL (same harness as tests/shushan-big.cjs).
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{width:64,height:64}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const read=name=>fs.readFileSync(path.join(__dirname,'../web',name),'utf8');
const Laoshan=vm.runInNewContext(read('laoshan.js')+'\nLaoshan',
  {THREE:T,document,atob,matchMedia:()=>({matches:false}),Math});
const ferry=read('ferry.js');
const PI=Math.PI;
// Station rows, boat courses and docks are literals in ferry.js; evaluate the
// literals so this test checks the real lists the game uses.
const literal=(name,close='];')=>{
  const start=ferry.indexOf('const '+name+'=');assert.ok(start>=0,name+' missing from ferry.js');
  const end=ferry.indexOf(close,start);assert.ok(end>start,name+' literal not closed');
  return vm.runInNewContext('('+ferry.slice(start+('const '+name+'=').length,end+1)+')',
    {Laoshan,PI,Math});
};
const plain=x=>JSON.parse(JSON.stringify(x));
const stops=plain(literal('stops')),paths=plain(literal('paths')),docks=plain(literal('docks','];'));
assert.equal(ferry.includes('const stops=['),true);

// 1. Walkable area: 50,100 → 60–72k m² on the same 2 m grid used for the map.
let area=0,isle=0,shore=0;
for(let x=-230;x<=132;x+=2)for(let z=-100;z<=320;z+=2)if(Laoshan.walkable(x,z)){
  area+=4;if(z>144)shore+=4;else isle+=4;
}
assert.ok(area>=60000&&area<=72000,'walkable area '+area);
assert.ok(area/50100>1.2&&area/50100<1.45,'area ratio '+(area/50100).toFixed(2));
assert.ok(isle>25500&&isle<26800,'old island area changed: '+isle);
assert.ok(shore>38000,'new shore area missing: '+shore);
assert.ok(Laoshan.walkable(-218,240)&&Laoshan.walkable(0,314),'new west / ridge land is walkable');
assert.ok(!Laoshan.walkable(-224,240)&&!Laoshan.walkable(0,319),'walkable boundary moved too far');
// The old island, tower, village and both piers are untouched.
assert.equal(Laoshan.floor(-3,-5),27);
assert.equal(Laoshan.board(0,199),true);
assert.equal(Laoshan.floor(0,199),1.1);
assert.equal(Laoshan.floor(0,91),1.1);
for(const [x,z] of [[0,0],[-78,-4],[78,-4],[0,5.4],[0,64.5],[0,264],[-88,Laoshan.coast(-88)+4.5],[88,Laoshan.coast(88)+4.5]])
  assert.ok(Laoshan.walkable(x,z),'old ground blocked at '+x+','+z);
// Every old station row is bit-for-bit the old coordinate list.
assert.deepEqual(stops[0].slice(0,5).map(([n,x,z])=>[n,x,z]),[
  ['中庙码头',-.35,199.9],['中庙老街',0,225],['西岸浅滩',-88,Laoshan.coast(-88)+4.5],
  ['东岸芦湾',88,Laoshan.coast(88)+4.5],['后山远眺',0,264]]);
assert.deepEqual(stops[1].slice(0,6).map(([n,x,z])=>[n,x,z]),[
  ['岛上码头',0,91],['渔村小径',0,69],['文峰塔下',0,5.4],
  ['岛北林缘',0,-72],['西山观景',-78,-4],['东岸山径',78,-4]]);

// 2. Five new stations (3 shore + 2 island), all reachable on foot.
assert.deepEqual(stops[0].map(s=>s[0]),['中庙码头','中庙老街','西岸浅滩','东岸芦湾','后山远眺','昭忠祠','红石矶','望姥亭']);
assert.deepEqual(stops[1].map(s=>s[0]),['岛上码头','渔村小径','文峰塔下','岛北林缘','西山观景','东岸山径','圣妃庙','南塘遗址']);
assert.equal(stops.reduce((n,s)=>n+s.length,0),16);
for(const [port,list] of stops.entries())for(const [i,[name,x,z,yaw,pitch,note]] of list.entries()){
  assert.ok(Laoshan.walkable(x,z),'station not walkable: '+name);
  assert.ok(Number.isFinite(Laoshan.floor(x,z)),'no floor at '+name);
  assert.ok(Laoshan.path(x,z)<1.3,'station is not on a trail: '+name);
  assert.ok(Number.isFinite(yaw)&&Math.abs(yaw)<=PI+1e-9&&Number.isFinite(pitch)&&Math.abs(pitch)<1.5,'bad yaw/pitch at '+name);
  assert.ok(typeof note==='string'&&note.length>=10,'missing field note at '+name);
}
// Old docks and boat courses are exactly unchanged.
assert.deepEqual(docks,[{name:'中庙码头',z:196},{name:'姥山岛码头',z:91}]);
assert.deepEqual(paths[0],[[3.4,196],[3.4,183],[2.9,160],[3.4,124],[3.4,103],[3.4,91]]);
assert.deepEqual(paths[1],[[3.4,196],[3.4,177],[2,152],[-8,130],[-34,111],[-78,91],[-115,56],
  [-131,6],[-121,-45],[-85,-87],[-40,-106],[9,-111],[59,-100],
  [99,-75],[126,-32],[129,19],[109,62],[74,93],[40,108],[13,112],
  [5,106],[3.4,99],[3.4,91]]);

// 3. New loops are closed, walkable trails; 南塘 is really water.
const rings=[
  ['南塘环塘步道',a=>[-62+16*Math.cos(a),50+11.5*Math.sin(a)]],
  ['红石矶环道',a=>[-178+34*Math.cos(a),246+28*Math.sin(a)]],
  ['望姥亭松岭环道',a=>[50*Math.cos(a),300+11*Math.sin(a)]]
];
for(const [name,at] of rings){
  let bad=0,notTrail=0;
  for(let i=0;i<120;i++){
    const [x,z]=at(i*Math.PI/60);
    if(!Laoshan.walkable(x,z))bad++;
    if(Laoshan.path(x,z)>1.5)notTrail++;
  }
  assert.equal(bad,0,name+' is blocked');
  assert.equal(notTrail,0,name+' is not a trail');
}
// 南塘 basin: shallow water in the middle, dry path all round, old shore still swims.
assert.ok(Laoshan.bed(-62,50)<-.5&&!Laoshan.walkable(-62,50),'南塘 centre must be water');
assert.ok(Laoshan.bed(-62,50)>-1.6,'南塘 should be a shallow pond');
for(const [x,z] of [[-62,61.2],[-46,50],[-78,50],[-62,38.5]])assert.ok(Laoshan.walkable(x,z),'南塘 ring point blocked');
// The new path network joins old trails: 内环 → 圣妃庙, 中庙后山脊 → 望姥亭, 老街 → 昭忠祠.
for(const [x,z] of [[42.4,53.4],[42.4,51.8],[42.4,49.4]])assert.ok(Laoshan.walkable(x,z)&&Laoshan.path(x,z)<1.3,'圣妃庙 spur broken');
for(const [x,z] of [[-170,250],[-170,255],[-170,261.8],[-207,212],[-207,216.1]])assert.ok(Laoshan.walkable(x,z)&&Laoshan.path(x,z)<1.3,'west spur broken');
for(const [x,z] of [[0,296],[0,300],[0,309.6]])assert.ok(Laoshan.walkable(x,z)&&Laoshan.path(x,z)<1.3,'ridge spur broken');

// 4. Scene: landmarks, blockers and the lakeside ecology.
const scene=new T.Scene(),land=Laoshan.create(scene,images);scene.updateMatrixWorld(true);
for(const [port,list] of stops.entries())for(const [i,[name,x,z]] of list.entries()){
  const hit=land.obstacles.filter(o=>(o.x-x)**2+(o.z-z)**2<(o.r+.24)**2);
  assert.equal(hit.length,0,'station '+name+' overlaps an obstacle');
}
// New landmark footprints exist as solid obstacles and new zones have vegetation.
assert.ok(land.obstacles.some(o=>o.x>35&&o.x<52&&o.z>32&&o.z<48),'圣妃庙 buildings have no blockers');
assert.ok(land.obstacles.some(o=>o.x<-155&&o.x>-185&&o.z>234&&o.z<252),'昭忠祠 has no blockers');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x-9.4,o.z-304.4)<4),'望姥亭 has no blockers');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x+207,o.z-216.1)<4),'听涛台 has no blockers');
assert.ok(land.obstacles.some(o=>o.x<-150&&o.z>264),'west headland has no trees');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x+62,o.z-50)<22),'南塘 bank has no trees');
assert.ok(land.obstacles.length>1200,'new areas have no vegetation blockers: '+land.obstacles.length);
// Perches: new west, ridge and pond rest stops are in the wildlife territories.
const perches=Laoshan.perches();
assert.ok(perches.length>220,'perch list did not grow: '+perches.length);
assert.ok(perches.some(p=>p[0]<-130&&p[2]>220),'no perches on the west headland');
assert.ok(perches.some(p=>p[2]>294&&Math.abs(p[0])<60),'no perches at 望姥亭');
assert.ok(perches.some(p=>Math.hypot(p[0]+62,p[2]-50)<20),'no perches round 南塘');
assert.ok(Laoshan.spots(6).some(p=>p[0]<-130),'no waterbird posts off 红石矶');
assert.ok(Laoshan.spots(7).some(p=>Math.hypot(p[0]+62,p[2]-50)<12),'no ducks on 南塘');
assert.ok(Laoshan.spots(10).some(p=>p[0]>35&&p[0]<60&&p[2]>25&&p[2]<55),'no tree perches at 圣妃庙');
// Lakeside ecology: six fish schools, lily pads, and a diving kingfisher + wading egret.
const life=land.lakeLife;
assert.ok(life&&life.fish.length>=60,'fish schools missing: '+life?.fish?.length);
assert.ok(life.pads.length>=50,'lily pads missing');
assert.equal(life.fishers.length,2);
assert.deepEqual([...life.fishers].map(f=>f.id),[0,6]);
assert.ok(life.schools.length>=5,'new bays have no fish schools');
assert.ok(life.fish.some(f=>Math.hypot(f.cx+62,f.cz-50)<1),'no fish in 南塘');
for(const [cx,cz] of life.schools)assert.ok(Laoshan.bed(cx,cz)<0,'fish school on dry land at '+cx+','+cz);
for(const f of life.fishers){
  assert.ok(Laoshan.bed(f.dive[0],f.dive[2])<0,'fisher dives onto land at '+f.id);
  assert.equal(f.dive[1],0,'fisher must dive to the water surface');
  assert.ok(f.mesh.parent===scene&&f.ring.parent===scene,'fisher is not in the scene');
}
let fishMesh=null,padMesh=null;
scene.traverse(o=>{
  if(!o.isInstancedMesh)return;
  if(o.count===life.fish.length)fishMesh=o;
  if(o.geometry&&o.geometry.type==='CircleGeometry'&&o.count>20)padMesh=o;
});
assert.ok(fishMesh,'fish InstancedMesh missing from scene');
assert.ok(padMesh,'lily-pad InstancedMesh missing from scene');
// Tick drives the fish and the dive cycle; the kingfisher perches above the pond.
const camera=new T.PerspectiveCamera();
land.tick(1.3,camera,false);
assert.ok(life.fishers[0].mesh.visible,'kingfisher should be visible while perched');
assert.ok(life.fishers[0].mesh.position.y>1.2,'kingfisher is not on the stake');
land.tick(8.2,camera,false); // inside the dive window (period 13, offset 0)
assert.ok(!life.fishers[0].mesh.visible,'kingfisher should be under water at the dive bottom');
assert.ok(life.fishers[0].ring.visible,'no splash ring during the kingfisher dive');
assert.ok(fishMesh.instanceMatrix.version>0,'fish instance matrices were not written');
const fishMatrix=new T.Matrix4();fishMesh.getMatrixAt(0,fishMatrix);
assert.ok(Number.isFinite(fishMatrix.elements[12])&&Number.isFinite(fishMatrix.elements[14]),'fish matrix is not finite');
land.dispose();
console.log('PASS big Laoshan: '+area.toFixed(0)+' m² ('+(area/50100).toFixed(2)+'×), '+stops[0].length+'+'+stops[1].length+' stations, 3 new loops, 南塘 water, '+life.fish.length+' fish, '+life.pads.length+' pads, 2 fishers');
