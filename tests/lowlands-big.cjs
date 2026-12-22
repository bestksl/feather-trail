// Both lowland parks expanded to roughly five times their walkable area:
// 牛角大圩 gains 横城湖, a ring dike, a pier and four outer districts;
// 金秋湖畔 gains 镜秋湖, 红枫岗, 芦苇湾, 银杏林道 and a lakefront loop.
// Uses the real collision, trail, scene construction and lake life without WebGL.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const TrailGS={active:false,attach:()=>({dispose(){}}),liftAt:()=>0};
const sources=['fishing','grove','green','woodland','ridge','shushan','laoshan','lakebench','laketrees',
  'lake','trail','lowlands','heng','habitat'].map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const {Trail,Habitat,LakePark}=vm.runInNewContext(sources+'\n;({Trail,Habitat,LakePark})',
  {THREE:T,document,atob,matchMedia:()=>({matches:false})});
const dist=(x,z,o)=>Math.hypot(o.x-x,o.z-z);
const clear=(land,x,z)=>land.obstacles.every(o=>dist(x,z,o)>o.r+.24);
const old={
  2:{area:13060,stations:[[0,11.6],[-13.9,-9],[-38,-51],[0,-51],[36,11],[21.4,43],[-17,51]],
    names:['水湾入口','风车花田','稻香村','北汊观鸟屋','莲塘','柳堤水车','芦花渡']},
  3:{area:10860,stations:[[0,13.9],[-48,-9],[48,8],[-54,40],[0,40],[54,40],[-26,68]],
    names:['湖畔长椅','西湾栈桥','望湖亭','枫林驿','银杏长廊','落叶草甸','南林曲径']}
};
const result={};
for(const id of [2,3]){
  const lake=id===3,plan=Trail.parks[id],b=plan.bounds;
  assert.ok(b,'map '+id+' has no declared bounds');
  // 1. Walkable area on a 2 m grid: 4.6–5.6 times the old park.
  let area=0;
  for(let x=b.x0;x<=b.x1;x+=2)for(let z=b.z0;z<=b.z1;z+=2)if(Trail.walkable(x,z,id))area+=4;
  const ratio=area/old[id].area;
  assert.ok(ratio>4.6&&ratio<5.6,'map '+id+' area ratio '+ratio.toFixed(2));
  result[id]={area,ratio};
  // 2. Old core stations, names and coords untouched; three or more new stops.
  assert.ok(plan.stations.length>=10,'map '+id+' stations '+plan.stations.length);
  for(let i=0;i<7;i++){
    assert.equal(plan.stations[i].name,old[id].names[i]);
    assert.equal(plan.stations[i].x,old[id].stations[i][0]);
    assert.equal(plan.stations[i].z,old[id].stations[i][1]);
  }
  const newNames=plan.stations.slice(7).map(s=>s.name);
  assert.ok(newNames.length>=3);
  assert.equal(newNames.join(','),id===2?'横城湖栈桥,四季花海,葡萄长廊,稻浪亭,丙子河拱桥,栾树大道,采摘园,派河大堤,芦洲观鸟廊,湿地水榭':'银杏林道,红枫岗,芦苇湾,荷风栈道');
  // Every stop is on walkable dry ground and clear of obstacles.
  const scene=new T.Scene();
  const land=lake?LakePark.create(scene,images):Habitat.create(scene,2,images);
  scene.updateMatrixWorld(true);
  for(const [i,s] of plan.stations.entries()){
    assert.ok(Trail.walkable(s.x,s.z,id),s.name+' is not walkable');
    assert.ok(Number.isFinite(Trail.floor(s.x,s.z,id)),s.name+' has no floor');
    assert.ok(clear(land,s.x,s.z),s.name+' is blocked by an obstacle');
    assert.ok(s.day&&s.day.length>6&&Number.isFinite(s.yaw)&&Number.isFinite(s.pitch),s.name+' lacks help text or yaw/pitch');
  }
  // 3. New lake: its centre is water, and the whole ring footpath is walkable,
  // clear of props and actually marked as a trail.
  const L=lake?Trail.lake3:Trail.lake2;
  const D=lake?Trail.lake3D:Trail.lake2D;
  const ringD=lake?1.12:1.1;
  assert.ok(D(L.x,L.z)<.01&&!Trail.walkable(L.x,L.z,id),'lake centre must be water');
  if(!lake)assert.ok(Trail.elevation(L.x,L.z,2)<Trail.water-.3,'横城湖 centre is not deep water');
  let ringBad=0,ringTrail=0,ringBlocked=0;
  for(let i=0;i<240;i++){
    const a=i*Math.PI/120,x=L.x+Math.cos(a)*L.rx*ringD,z=L.z+Math.sin(a)*L.rz*ringD;
    if(!Trail.walkable(x,z,id))ringBad++;
    const td=lake?Trail.parkPath(x,z):Trail.dike(x,z);
    if(td<1.7)ringTrail++;
    if(!clear(land,x,z))ringBlocked++;
  }
  assert.equal(ringBad,0,'ring path blocked');
  assert.equal(ringBlocked,0,'ring path obstructed by a prop');
  assert.equal(ringTrail,240,'ring path is not a trail');
  // 4. The pier is a flat deck over the water, walkable to its end.
  const pierZ=lake?126:116;
  assert.ok(Trail.walkable(0,pierZ,id)&&Trail.board(0,pierZ,id),'pier deck is not walkable');
  assert.equal(Trail.floor(0,pierZ,id),.13,'pier deck height');
  assert.ok(D(0,pierZ)<.9,'pier must reach open water');
  assert.ok(!Trail.walkable(0,lake?134.2:120.4,id),'pier must end on the lake');
  // 5. Old dikes and old station floors remain in place.
  if(lake){
    assert.ok(Trail.parkPath(0,40)<.3&&Trail.parkPath(-48,10)<.3&&Trail.parkPath(26,40)<.3);
    assert.equal(Trail.floor(-48,-9,3),.13);
  }else{
    assert.ok(Trail.dike(-49,0)<.3&&Trail.dike(-20.4,10)<.3&&Trail.dike(21.4,40)<.3);
    assert.ok(Trail.pond(36,-7)<0&&!Trail.walkable(36,-7,2));
    assert.ok(Trail.walkable(-38,-51,2)&&Trail.walkable(36,11,2));
  }
  // Old landmarks keep their blockers: 牛角大圩 windmill / lodges, 金秋湖畔 pavilion.
  if(lake){
    assert.ok(land.obstacles.some(o=>Math.hypot(o.x-45.57,o.z+17.25)<.6),'望湖亭 posts missing');
    assert.ok(land.obstacles.some(o=>Math.hypot(o.x+48,o.z-27)<7),'枫林驿 missing');
  }else{
    assert.ok(land.obstacles.some(o=>Math.hypot(o.x+8.8,o.z+17.7)<2.5),'风车 missing');
    assert.ok(land.obstacles.some(o=>Math.hypot(o.x+40,o.z+61)<4.5),'稻香村 missing');
  }
  // 6. Perches and pools cover the new districts so birds can relocate there.
  const perches=Trail.perches(id);
  for(const s of plan.stations.slice(7)){
    const near=perches.filter(p=>Math.hypot(p[0]-s.x,p[2]-s.z)<24).length;
    assert.ok(near>=5,s.name+' has only '+near+' perches within 24 m');
  }
  const pools=[...Trail.pools(0,id),...Trail.pools(1,id)];
  for(const s of plan.stations.slice(7)){
    if(Math.hypot(s.x-L.x,s.z-L.z)<40)assert.ok(pools.some(p=>Math.hypot(p[0]-s.x,p[2]-s.z)<30),s.name+' has no duck pool nearby');
  }
  // 7. Lake ecology: fish schools, lily pads and two diving fishers.
  const life=land.lakeLife;
  assert.ok(life&&life.fish.length>=50,'fish schools missing');
  assert.equal(life.fishers.length,2);
  assert.equal(life.fishers.map(f=>f.id).join(','),'0,6');
  assert.ok(life.fish.every(f=>D(f.cx,f.cz)<1),'fish must live in the new lake');
  let fishMesh=null,padMesh=null;
  scene.traverse(o=>{
    if(!o.isInstancedMesh)return;
    if(o.count===life.fish.length)fishMesh=o;
    if(o.geometry&&o.geometry.type==='CircleGeometry'&&o.count>20)padMesh=o;
  });
  assert.ok(fishMesh&&padMesh,'lake life meshes are not in the scene');
  const cam={position:new T.Vector3(0,1.6,lake?13.9:11.6),quaternion:new T.Quaternion(),zoom:1};
  const start=fishMesh.instanceMatrix.array[12];
  let showed=false,hid=false,ring=false,beak=false;
  for(let t=0;t<14;t+=.1){
    if(lake)land.tick(t,cam,false,[]);else land.tick(t,cam,false,[]);
    const f=life.fishers[0];
    if(f.mesh.visible)showed=true;else hid=true;
    if(f.ring.visible)ring=true;
    if(f.beak&&f.beak.visible)beak=true;
  }
  assert.ok(showed&&hid&&ring&&beak,'fisher animation did not perch, dive, splash and return with a fish');
  assert.notEqual(fishMesh.instanceMatrix.array[12],start,'fish did not move when ticked');
  // 8. New outer areas carry vegetation blockers and real paths across the map.
  assert.ok(land.obstacles.some(o=>o.x<b.x0+30)&&land.obstacles.some(o=>o.x>b.x1-30),'new west/east areas lack trees');
  assert.ok(land.obstacles.some(o=>o.z>b.z1-50),'new south area lacks props');
  if(lake){
    for(let z=24;z<=114;z+=3){assert.ok(Trail.walkable(0,z,3)&&clear(land,0,z),'银杏林道 blocked at '+z)}
    for(let z=168;z<=192;z+=3){assert.ok(Trail.walkable(0,z,3)&&clear(land,0,z),'南岸林道 blocked at '+z)}
    for(let z=106;z<=194;z+=3){const x=Trail.redTrail(z);assert.ok(Trail.walkable(x,z,3)&&clear(land,x,z),'红枫小径 blocked at '+z)}
    assert.equal(land.lakeLife.fish.filter(f=>f.cx===0||Math.abs(f.cx)<2).length>0,true);
  }else{
    // Both ramps, every turn, and the centre of each arch must be
    // traversable at stride resolution, without teleporting across gaps.
    function follow(route,deck){
      for(let i=1;i<route.length;i++){
        const [x,z]=route[i-1],[u,v]=route[i],n=Math.ceil(Math.hypot(u-x,v-z)*10);
        let last=Trail.floor(x,z,2);
        for(let j=0;j<=n;j++){
          const a=x+(u-x)*j/n,b=z+(v-z)*j/n,y=Trail.floor(a,b,2);
          assert.ok(Trail.walkable(a,b,2)&&clear(land,a,b),'route blocked at '+[a,b]);
          assert.ok(Math.abs(y-last)<.05,'step at '+[a,b]);
          if(deck&&b>210)assert.ok(Trail.board(a,b,2)&&Math.abs(y-.18)<.01);
          last=y;
        }
      }
    }
    follow([[-49,192],...Trail.paiWalk,[80,192]],true);
    assert.equal(Trail.floor(-49,200,2),1.65);
    assert.ok(!Trail.walkable(0,225,2)&&Trail.elevation(0,225,2)<Trail.water);
    assert.equal(Trail.bridgesAt(2).filter(Trail.archAt).length,3);
    for(const z of Trail.bridgesAt(2).filter(Trail.archAt)){
      const l=Trail.shore(z)-1.55,r=Trail.far(z,2)+1.55;
      follow([[l,z],[r,z]],false);
      assert.ok(Math.abs(Trail.floor((l+r)/2,z,2)-Trail.archAt(z))<1e-6);
    }
    for(const x of [88,97]){
      follow([[x,51],[x,73]],false);
      assert.ok(!Trail.walkable(x+1.34,62,2)&&!Trail.walkable(x-2.74,62,2));
    }
    for(let x=-100;x<=100;x+=3){assert.ok(Trail.walkable(x,100,2)&&clear(land,x,100),'横城湖北堤 blocked at '+x)}
    for(let x=-100;x<=100;x+=3){assert.ok(Trail.walkable(x,186,2)&&clear(land,x,186),'南堤 blocked at '+x)}
    for(let z=70;z<=184;z+=3){assert.ok(Trail.walkable(-80,z,2)&&clear(land,-80,z),'西堤 blocked at '+z)}
    for(let z=70;z<=184;z+=3){assert.ok(Trail.walkable(80,z,2)&&clear(land,80,z),'东堤 blocked at '+z)}
    for(const z of Trail.outerBridges)assert.ok(Trail.walkable((Trail.shore(z)+Trail.far(z,2))/2,z,2)&&Trail.board((Trail.shore(z)+Trail.far(z,2))/2,z,2),'outer bridge '+z+' is not crossable');
  }
  land.dispose();
}
assert.ok(result[2].area>60000&&result[2].area<73000,'牛角大圩 area '+result[2].area);
assert.ok(result[3].area>50000&&result[3].area<61000,'金秋湖畔 area '+result[3].area);
console.log('PASS big lowlands: 牛角大圩 '+result[2].area+' m² ('+result[2].ratio.toFixed(2)+'×), 金秋湖畔 '+result[3].area+' m² ('+result[3].ratio.toFixed(2)+'×); ring lakes, piers, 17 and 11 stations, fish/fishers and new districts');
