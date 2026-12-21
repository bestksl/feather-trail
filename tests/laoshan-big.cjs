// Chaohu: measured-scale crossing, harbour, island, wildlife and both fixed courses.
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

const Z=Laoshan.worldZ;
let area=0,isle=0,shore=0,polygon=0;
for(let x=-559;x<=839;x+=2)for(let z=-963;z<=431;z+=2){
  if(z<140&&Laoshan.radius(x,Z(z))<1)polygon+=4;
  if(z<144&&Laoshan.walkable(x,Z(z)))isle+=4;
  if(z>=-159&&Laoshan.walkable(x,z))shore+=4;
}
area=isle+shore;
assert.ok(Math.abs(polygon-860000)<4000,'island outline area '+polygon);
assert.ok(isle>810000&&shore>140000,'playable area '+isle+' / '+shore);
assert.ok(!Laoshan.walkable(-354,240)&&!Laoshan.walkable(0,431));
assert.equal(Laoshan.floor(Laoshan.towerX,Laoshan.islandZ),99);
// Rounded temple terrace, narrow neck, then two diverging seawalls.
for(const [x,z] of [[-131,-157],[-165,-119],[-96,-119],[-306,125],[-60,125],[-46,162.5]])
  assert(Laoshan.walkable(x,z),'headland gap '+[x,z]);
for(const [x,z] of [[-154,-156],[-162,-76],[-94,-76],[-230,-20],[-70,15]])
  assert(!Laoshan.walkable(x,z),'filled in lake '+[x,z]);
for(let x=-79;x<=-19;x++){
  assert(Laoshan.walkable(x,27));
  assert(Math.abs(Laoshan.floor(x,27)-Laoshan.floor(x-1,27))<.1);
}
assert(Laoshan.board(-22,27)&&!Laoshan.walkable(-22,32));
for(const [x,z] of Laoshan.capeOutline)assert(Laoshan.walkable(x,z));
for(const x of [-32,32])assert(Laoshan.board(x,162)&&Laoshan.board(x,Z(79)));
for(let z=10;z<=93;z++)assert(Laoshan.board(0,Z(z)));
assert.equal(Laoshan.board(0,199),true);
assert.equal(Laoshan.floor(0,199),1.1);
assert.equal(Laoshan.floor(0,Z(91)),1.1);
for(const [x,z] of [[0,0],[-80,-333],[78,-348],[0,5.4],[0,64.5],[0,264],[-88,Laoshan.coast(-88)+4.5],[88,Laoshan.coast(88)+4.5]])
  assert.ok(Laoshan.walkable(x,Z(z)),'old ground blocked at '+x+','+z);
// Keep the original mainland spawn and the first five stops.
assert.deepEqual(stops[0].slice(0,5).map(([n,x,z])=>[n,x,z]),[
  ['中庙码头',-.35,199.9],['中庙老街',0,225],['西岸浅滩',-88,Laoshan.coast(-88)+4.5],
  ['东岸芦湾',88,Laoshan.coast(88)+4.5],['后山远眺',0,264]]);
assert.deepEqual(stops[1].slice(0,8).map(s=>s[0]),['岛上码头','渔村小径','文峰塔下','岛北林缘','西山观景','东岸山径','圣妃庙','南塘遗址']);
assert.equal(stops.reduce((n,s)=>n+s.length,0),35);
for(const [port,list] of stops.entries())for(const [i,[name,x,z,yaw,pitch,note]] of list.entries()){
  assert.ok(Laoshan.walkable(x,z),'station not walkable: '+name);
  assert.ok(Number.isFinite(Laoshan.floor(x,z)),'no floor at '+name);
  assert.ok(Laoshan.path(x,z)<1.3,'station is not on a trail: '+name);
  assert.ok(Number.isFinite(yaw)&&Math.abs(yaw)<=PI+1e-9&&Number.isFinite(pitch)&&Math.abs(pitch)<1.5,'bad yaw/pitch at '+name);
  assert.ok(typeof note==='string'&&note.length>=10,'missing field note at '+name);
}
assert.equal(docks[0].z-docks[1].z,3500);
for(const [i,points] of paths.entries()){
  const c=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
  c.arcLengthDivisions=800;
  assert(i?c.getLength()>6900:Math.abs(c.getLength()-3500)<.01);
  for(const end of [0,1])assert(Math.abs(c.getPointAt(end).z-docks[end].z)<1e-6);
  for(let j=0;j<=4000;j++){
    const {x,z}=c.getPointAt(j/4000);
    for(const dx of [-1.79,0,1.79])assert(!Laoshan.walkable(x+dx,z)&&Laoshan.bed(x+dx,z)<0,'grounding at '+x+','+z);
  }
}

// Check the actual spline with both headings. A 32 m vessel can clip
// the edge of a wharf even when its centreline stays in the water.
const ChaohuBoat=vm.runInNewContext(read('chaohuboat.js')+'\nChaohuBoat',{THREE:T,Laoshan});
const fleetRoutes=vm.runInNewContext(ferry.slice(ferry.indexOf('  const buildRoute='),ferry.indexOf('  let service='))+
  '\n[routes,cruises]',{T,paths,docks,ChaohuBoat});
const stakes=Laoshan.spots(6);
for(const [large,lines] of fleetRoutes.entries())for(const [index,{curve,length}] of lines.entries()){
  const beam=large?3.9:1.55,reach=large?16.1:4.66;
  assert.ok(index?length>6800:Math.abs(length-(large?3479.9:3500))<.02);
  for(const port of [0,1]){
    const p=curve.getPointAt(port);
    assert(Math.abs(p.x-(large?-5.72:3.4))<1e-6);
    assert.ok(Math.abs(p.z-docks[port].z-(large?(port?9.6:-10.5):0))<.001);
  }
  const steps=Math.ceil(length/1.5);
  for(let j=0;j<=steps;j++){
    const {x,z}=curve.getPointAt(j/steps),d=curve.getTangentAt(j/steps);
    for(const a of [-reach,0,reach])for(const b of [-beam,0,beam]){
      const u=x+d.x*a-d.z*b,v=z+d.z*a+d.x*b;
      assert(!Laoshan.walkable(u,v)&&Laoshan.bed(u,v)<0,'hull touches land '+[large,index,u,v]);
    }
    for(const [px,,pz] of stakes){
      const dx=px-x,dz=pz-z;
      if(Math.abs(dz)>reach+beam+1||Math.abs(dx)>reach+beam+1)continue;
      assert(Math.abs(dx*d.x+dz*d.z)>reach+.5||Math.abs(dx*d.z-dz*d.x)>beam+.5,
        'post in fairway '+[large,index,px,pz]);
    }
  }
}

// 3. New loops are closed, walkable trails; 南塘 is really water.
const rings=[
  ['南塘环塘步道',a=>[-250+16*Math.cos(a),Z(-580+11.5*Math.sin(a))]],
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
assert.ok(Laoshan.bed(-250,Z(-580))<-.5&&!Laoshan.walkable(-250,Z(-580)),'南塘 centre must be water');
assert.ok(Laoshan.bed(-250,Z(-580))>-1.6,'南塘 should be a shallow pond');
for(const [x,z] of [[-250,-568.8],[-234,-580],[-266,-580],[-250,-591.5]])assert.ok(Laoshan.walkable(x,Z(z)),'南塘 ring point blocked');
// The new path network joins old trails: 内环 → 圣妃庙, 中庙后山脊 → 望姥亭, 老街 → 昭忠祠.
for(const [x,z] of [[-367.6,-406.6],[-367.6,-408.2],[-367.6,-410.6]])assert.ok(Laoshan.walkable(x,Z(z))&&Laoshan.path(x,Z(z))<1.3,'圣妃庙 spur broken');
for(const [x,z] of [[-170,250],[-170,255],[-170,261.8],[-207,212],[-207,216.1]])assert.ok(Laoshan.walkable(x,z)&&Laoshan.path(x,z)<1.3,'west spur broken');
for(const [x,z] of [[0,296],[0,300],[0,309.6]])assert.ok(Laoshan.walkable(x,z)&&Laoshan.path(x,z)<1.3,'ridge spur broken');

// 4. Scene: landmarks, blockers and the lakeside ecology.
const scene=new T.Scene(),land=Laoshan.create(scene,images);scene.updateMatrixWorld(true);
for(const [port,list] of stops.entries())for(const [i,[name,x,z]] of list.entries()){
  const hit=land.obstacles.filter(o=>(o.x-x)**2+(o.z-z)**2<(o.r+.24)**2);
  assert.equal(hit.length,0,'station '+name+' overlaps an obstacle');
}
assert.deepEqual(stops[0].slice(-3).map(s=>s[0]),['中庙步行街','临湖商街','湖街石阶']);
// Both street mouths, the gate, the quay side alley, and the open hotel
// lobby must be reachable on foot, including the gaps between pillars.
for(let z=-62;z<198;z+=.5)assert(land.openGround(-131,z,.24),'blocked market at '+z);
for(let x=-131;x<=-19.5;x+=.5)assert(land.openGround(x,27,.24),'blocked pier alley at '+x);
for(let d=63;d>=7;d-=.5)assert(land.openGround(107,Laoshan.hotel.z+d,.24),'hotel entry '+d);
// Both stair flights, the ramp and the length of the arcade must be
// traversable. A detached shop in the lakeside walk would break this.
for(const side of [-4.6,0,4.6]){
  const height=z=>Laoshan.floor(Laoshan.promenadeX(z)+side,z);
  assert(Math.abs(height(152)-height(140)-3)<.001);
  for(let z=187;z>137;z-=.2){
    assert(land.openGround(Laoshan.promenadeX(z)+side,z,.29),'blocked stairs '+[side,z]);
    assert(Math.abs(height(z)-height(z-.2))<.065,'ledge on entry '+z);
  }
}
for(let z=140;z>=-15;z-=.5){
  assert(land.openGround(Laoshan.promenadeX(z),z,.29),'shore walk blocked '+z);
  assert(Math.abs(Laoshan.floor(Laoshan.promenadeX(z),z)-Laoshan.floor(-131,-83))<.001);
}
for(const mesh of scene.children)if(mesh.geometry?.attributes.normal)
  assert.equal(mesh.geometry.attributes.normal.count,mesh.geometry.attributes.position.count,'partial normal buffer');
// The pond-to-dock route must turn inland of this exposed plank corner.
assert(land.openGround(3.55,Z(21.86),.24)&&!land.openGround(3.55,Z(21.86),.29));
for(let z=10;z<=76;z++)assert(land.openGround(0,Z(z),.29),'jetty center blocked '+z);
// New landmark footprints exist as solid obstacles and new zones have vegetation.
assert.ok(land.obstacles.some(o=>o.x> -375&&o.x< -358&&o.z>Z(-428)&&o.z<Z(-412)),'圣妃庙 buildings have no blockers');
assert.ok(land.obstacles.some(o=>o.x<-155&&o.x>-185&&o.z>234&&o.z<252),'昭忠祠 has no blockers');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x-9.4,o.z-304.4)<4),'望姥亭 has no blockers');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x+207,o.z-216.1)<4),'听涛台 has no blockers');
assert.ok(land.obstacles.some(o=>o.x<-150&&o.z>264),'west headland has no trees');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x+250,o.z-Z(-580))<22),'南塘 bank has no trees');
assert.ok(land.obstacles.length>1200,'new areas have no vegetation blockers: '+land.obstacles.length);
// Perches: new west, ridge and pond rest stops are in the wildlife territories.
const perches=Laoshan.perches();
assert.ok(perches.length>220,'perch list did not grow: '+perches.length);
assert.ok(perches.some(p=>p[0]<-130&&p[2]>220),'no perches on the west headland');
assert.ok(perches.some(p=>p[2]>294&&Math.abs(p[0])<60),'no perches at 望姥亭');
assert.ok(perches.some(p=>Math.hypot(p[0]+250,p[2]-Z(-580))<20),'no perches round 南塘');
assert.ok(Laoshan.spots(6).some(p=>p[0]<-130),'no waterbird posts off 红石矶');
assert.ok(Laoshan.spots(7).some(p=>Math.hypot(p[0]+250,p[2]-Z(-580))<12),'no ducks on 南塘');
assert.ok(Laoshan.spots(10).some(p=>p[0]> -375&&p[0]< -350&&p[2]>Z(-435)&&p[2]<Z(-405)),'no tree perches at 圣妃庙');
// Lakeside ecology: six fish schools, lily pads, and a diving kingfisher + wading egret.
const life=land.lakeLife;
assert.ok(life&&life.fish.length>=60,'fish schools missing: '+life?.fish?.length);
assert.ok(life.pads.length>=50,'lily pads missing');
assert.equal(life.fishers.length,2);
assert.deepEqual([...life.fishers].map(f=>f.id),[0,6]);
assert.ok(life.schools.length>=5,'new bays have no fish schools');
assert.ok(life.fish.some(f=>Math.hypot(f.cx+250,f.cz-Z(-580))<1),'no fish in 南塘');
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
console.log('PASS big Laoshan: '+area.toFixed(0)+' m² walkable, island polygon '+polygon+' m², '+stops[0].length+'+'+stops[1].length+' stations, 3 new loops, 南塘 water, '+life.fish.length+' fish, '+life.pads.length+' pads, 2 fishers');
