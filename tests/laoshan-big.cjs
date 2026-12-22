// Chaohu: measured-scale crossing, harbour, island, wildlife and both fixed courses.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{width:64,height:64}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const read=name=>fs.readFileSync(path.join(__dirname,'../web',name),'utf8');
const Laoshan=vm.runInNewContext(read('fishing.js')+'\n'+read('laoshan.js')+'\nLaoshan',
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
// Check the new floating pier spawn and the first five stops.
assert.deepEqual(stops[0].slice(0,5).map(([n,x,z])=>[n,x,z]),[
  ['中庙码头',-14.5,27],['中庙老街',0,225],['西岸浅滩',-88,Laoshan.coast(-88)+4.5],
  ['东岸芦湾',88,Laoshan.coast(88)+4.5],['后山远眺',0,264]]);
assert.deepEqual(stops[1].slice(0,8).map(s=>s[0]),['岛上码头','渔村小径','文峰塔下','岛北林缘','西山观景','东岸山径','圣妃庙','南塘遗址']);
assert.deepEqual(stops.map(s=>s.length),[20,20]);
const offsets=plain(literal('offsets'));
for(const [port,list] of stops.entries()){
  assert.equal(list.length,offsets[port].length,'every stop needs a hit target');
  const labels=list.map(([name,x,z],i)=>{
    const [dx,dy]=offsets[port][i];
    const left=300+(port?(x-136)*.401:(x+26)*.73)+dx;
    const top=300+(port?(z-Laoshan.islandZ)*.401:(z-141)*.73)+dy;
    return {name,left,top,w:10*name.length};
  });
  for(const [i,a] of labels.entries()){
    assert(a.left>a.w&&a.left<600-a.w&&a.top>20&&a.top<596,a.name+' outside map');
    for(const b of labels.slice(i+1))
      assert(Math.abs(a.top-b.top)>=24||Math.abs(a.left-b.left)>=a.w+b.w,'labels overlap '+a.name+' '+b.name);
  }
}
for(const [port,list] of stops.entries())for(const [i,[name,x,z,yaw,pitch,note]] of list.entries()){
  assert.ok(Laoshan.walkable(x,z),'station not walkable: '+name);
  assert.ok(Number.isFinite(Laoshan.floor(x,z)),'no floor at '+name);
  assert.ok(Laoshan.path(x,z)<1.3,'station is not on a trail: '+name);
  assert.ok(Number.isFinite(yaw)&&Math.abs(yaw)<=PI+1e-9&&Number.isFinite(pitch)&&Math.abs(pitch)<1.5,'bad yaw/pitch at '+name);
  assert.ok(typeof note==='string'&&note.length>=10,'missing field note at '+name);
}
// Check both legs and both vessels, including the stern-first movement.
const ChaohuBoat=vm.runInNewContext(read('chaohuboat.js')+'\nChaohuBoat',{THREE:T,Laoshan});
const routes=vm.runInNewContext(ferry.slice(ferry.indexOf('  const mooring='),ferry.indexOf('  let service='))+
  '\nroutes',{T,paths,docks,ChaohuBoat,min:Math.min,max:Math.max,atan2:Math.atan2});
const stakes=Laoshan.spots(6);
for(const [port,fleet] of routes.entries())for(const [fast,lines] of fleet.entries())
for(const [index,{sample,back,length}] of lines.entries()){
  const beam=fast?1.55:3.9,reach=fast?4.66:16.1;
  assert.ok(index?length>6500:length>3300&&length<3500);
  assert.equal(back,fast||port?0:48);
  for(const i of [0,1]){
    const p=sample(i*length),q=ChaohuBoat.berth(i^port,!!fast,docks[1].z);
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.001);
  }
  let last=sample(0).yaw;
  for(let j=0;j<=Math.ceil(length);j++){
    const {x,z,yaw}=sample(Math.min(j,length)),d={x:Math.sin(yaw),z:-Math.cos(yaw)};
    if(j<back)assert.ok(x===-23+j&&z===18&&yaw===-PI/2);
    assert.ok(Math.cos(yaw-last)>.96,'sudden turn '+[port,fast,index,j]);last=yaw;
    for(const a of [-reach,0,reach])for(const b of [-beam,0,beam]){
      const u=x+d.x*a-d.z*b,v=z+d.z*a+d.x*b;
      assert(!Laoshan.walkable(u,v)&&Laoshan.bed(u,v)<0,'hull touches land '+[port,fast,index,j,u,v]);
    }
    for(const [px,,pz] of stakes){
      const dx=px-x,dz=pz-z;
      if(Math.abs(dz)>reach+beam+1||Math.abs(dx)>reach+beam+1)continue;
      assert(Math.abs(dx*d.x+dz*d.z)>reach+.5||Math.abs(dx*d.z-dz*d.x)>beam+.5,
        'post in fairway '+[port,fast,index,j,px,pz]);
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
assert.deepEqual(stops[0].slice(-4).map(s=>s[0]),['中庙步行街','临湖商街','湖街石阶','中庙停车场']);
assert.deepEqual(stops[1].slice(-3).map(s=>s[0]),['姥山村古井','月亮亭','南船塘']);
for(let x=-207;x<=-131;x+=.5)assert(land.openGround(x,195,.4),'crossing blocked '+x);
for(let x=-300;x<=-118;x+=2)for(let z=205;z<214;z+=.5){
  assert(Laoshan.walkable(x,z)&&Laoshan.floor(x,z)>=1.099,'gap behind parking at '+[x,z]);
}
for(const o of land.obstacles)if(o.z>0&&o.z<140)
  assert(Laoshan.walkable(o.x,o.z),'obstacle in port fairway '+[o.x,o.z]);
for(const [name,x,z] of [...stops[0].slice(-1),...stops[1].slice(-3)])
  assert(Laoshan.perches().some(([u,,v])=>Math.hypot(x-u,z-v)<30),name+' no nearby perches');
for(const [x,z] of Laoshan.southArm.slice(1)){
  assert(Laoshan.board(x,Z(z))&&Laoshan.bed(x,Z(z))<0,'missing arm in south harbour');
  assert(Laoshan.floor(x,Z(z))===1.1,'uneven landing');
}
assert(!Laoshan.walkable(-270,Z(-655)),'filled in south harbour');
// Village → ring road → slip → pier. Check both the height change and
// the maximum grade: navigation may silently dismount on a steep lip.
const shoreY=(x,z)=>Laoshan.floor(x,Z(z));
assert(shoreY(-267,-604)-shoreY(-300,-626)>3,'flat village approach');
assert(shoreY(-300,-626)-shoreY(-300,-636)>1.5,'missing pier incline');
for(const x of [-301,-300,-299]){
  let y=shoreY(x,-636);
  for(let z=-635.75;z<=-626;z+=.25){
    const next=shoreY(x,z);
    assert(land.openGround(x,Z(z),.4)&&next>=y-1e-6&&next-y<.43*.25,'pier slip '+[x,z]);
    y=next;
  }
}
for(const x of [-288,-252,-238,-212]){
  let z=-655;
  while(z< -630&&Laoshan.bed(x,Z(z))<=0)z+=.1;
  assert(z< -630&&shoreY(x,z+3)<.65&&shoreY(x,z+14)>2.5,'lost beach at '+x);
  for(let d=3;d<=14;d+=.25){
    const rise=shoreY(x,z+d)-shoreY(x,z+d-.25);
    assert(land.openGround(x,Z(z+d),.29)&&rise>=-1e-5&&rise<.12,'blocked bank '+[x,z+d]);
  }
}
for(const [x,z] of [...Laoshan.strandHomes,[-266,-638.36],[-217,-636.15],[-278,-632.6]])
  assert(!land.openGround(x,Z(z),.24),'walking through waterfront prop '+[x,z]);
// Both street mouths, the gate, the quay side alley, and the open hotel
// lobby must be reachable on foot, including the gaps between pillars.
for(let z=-62;z<198;z+=.5)assert(land.openGround(-131,z,.24),'blocked market at '+z);
for(let x=-131;x<=-19.5;x+=.5)assert(land.openGround(x,27,.24),'blocked pier alley at '+x);
for(let d=63;d>=7;d-=.5)assert(land.openGround(107,Laoshan.hotel.z+d,.24),'hotel entry '+d);
// The vehicle approach is also a walkable route. Verify the actual deck
// mesh against foot height along both bends and the level upper crossing.
const courtPoint=(r,d)=>{
  const c=Math.cos(.235),s=Math.sin(.235),{x,z}=Laoshan.hotel;
  return [x+(r-22)*c-d*s,z-(r-22)*s-d*c];
};
function checkCourt(r,d,probe=false){
  const [x,z]=courtPoint(r,d),y=Laoshan.floor(x,z);
  assert(land.openGround(x,z,.29),'blocked drive '+[r,d]);
  if(probe){
    const ray=new T.Raycaster(new T.Vector3(x,y+1.5,z),new T.Vector3(0,-1,0),0,2);
    const hit=ray.intersectObjects(land.occluders,false)[0];
    assert(hit&&Math.abs(hit.point.y-y)<.04,'hotel deck mismatch '+[r,d,hit?.point.y,y]);
  }
  return y;
}
for(const side of [-1,1]){
  for(const offset of [-2.5,0,2.5]){
    const R=20.5+offset;
    let prev=checkCourt(side*(17+R),72);
    for(let j=0;j<=160;j++){
      const t=j*PI/320;
      const y=checkCourt(side*(17+R*Math.cos(t)),71-R*Math.sin(t),offset===0&&j%37===8);
      assert(y>=prev-1e-6&&y-prev<.032,'uneven vehicle approach');
      prev=y;
    }
    assert(Math.abs(prev-17.78)<.001);
    for(let i=0;i<=68;i++)assert(Math.abs(checkCourt(i*.5-17,50.5-offset)-prev)<.001);
  }
  for(let j=0;j<=75;j++)checkCourt(side*j/2,74);
}
for(let d=60;d<=80;d++)assert(Math.abs(checkCourt(0,d,d===78)-13.42)<.001);
assert(!land.openGround(...courtPoint(0,56.35),.24),'walked through raised podium');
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
// The top used to fall 5.85 m after an 8 m landing. Test both the
// camera floor and actual mesh, including the join to the old street.
const high=Laoshan.floor(Laoshan.promenadeX(140),140)+3;
function square(x,z,probe=false){
  const y=Laoshan.floor(x,z);
  assert(land.openGround(x,z,.29),'blocked square '+[x,z]);
  assert(Math.abs(y-high)<.001,'dropped from the square '+[x,z,y]);
  if(!probe)return;
  const ray=new T.Raycaster(new T.Vector3(x,high+1,z),new T.Vector3(0,-1,0),0,1.15);
  const hit=ray.intersectObjects(land.occluders,false)[0];
  assert(hit&&Math.abs(hit.point.y-y)<.04,'square mesh mismatch '+[x,z,hit?.point.y,y]);
}
for(let z=150;z<=225;z+=.25)square(Laoshan.promenadeX(z),z,z%9===0||z===205);
for(const z of [153,173,196])for(let x=-79;x<=-50;x+=.25)square(x,z,x===-68||x===-52);
// A short, perpendicular flight joins the low gallery. There must be
// no shortcut over the previous plank into the side of the high wall.
assert(!Laoshan.walkable(-44.8,162.5));
let stairHeight=high;
for(let x=-55;x<=-32;x+=.125){
  const y=Laoshan.floor(x,204);
  assert(land.openGround(x,204,.29)&&y<=stairHeight+1e-6&&stairHeight-y<.063,'jetty steps '+x);
  stairHeight=y;
}
assert.equal(stairHeight,1.1);
for(let z=140;z>=-15;z-=.5){
  assert(land.openGround(Laoshan.promenadeX(z),z,.29),'shore walk blocked '+z);
  assert(Math.abs(Laoshan.floor(Laoshan.promenadeX(z),z)-Laoshan.floor(-131,-83))<.001);
}
for(const mesh of scene.children)if(mesh.geometry?.attributes.normal)
  assert.equal(mesh.geometry.attributes.normal.count,mesh.geometry.attributes.position.count,'partial normal buffer');
// The pond-to-dock route must turn inland of this exposed plank corner.
assert(land.openGround(3.55,Z(21.86),.24)&&!land.openGround(3.55,Z(21.86),.29));
for(let z=10;z<=76;z++)assert(land.openGround(0,Z(z),.29),'jetty center blocked '+z);
// Test the chart polylines themselves, including the junction by the fish
// sheds, the two hill turns and the bypass by the north retaining wall.
const walkLine=(name,line)=>{
  let last;
  for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[u,v]=line[i],steps=Math.ceil(Math.hypot(x-u,z-v)/.45);
    for(let j=0;j<=steps;j++){
      const a=x+(u-x)*j/steps,b=Z(z+(v-z)*j/steps),y=Laoshan.floor(a,b);
      assert(land.openGround(a,b,.4),name+' blocked '+[a,b]);
      assert(Laoshan.path(a,b)<.6,name+' leaves trail '+[a,b]);
      assert(last===undefined||Math.abs(last-y)<.35,name+' ledge '+[a,b,last,y]);
      last=y;
    }
  }
};
assert.deepEqual(Laoshan.ringRoad[0],Laoshan.ringRoad.at(-1));
walkLine('环岛路',Laoshan.ringRoad);
walkLine('小渔村',Laoshan.lanes[5].slice(1,4));
walkLine('渔村下滩巷',Laoshan.lanes.at(-3));
walkLine('南船塘',Laoshan.lanes.at(-2));
walkLine('码头巷',Laoshan.lanes.at(-1));
const [,pierX,pierZ]=stops[1].find(([name])=>name==='北船塘');
assert(Laoshan.board(pierX,pierZ)&&Laoshan.floor(pierX,pierZ)===1.1);
assert(Laoshan.bed(pierX,pierZ)<0&&!Laoshan.walkable(pierX,Z(-94)));
assert(Laoshan.spots(6).filter(([x,y,z])=>Math.hypot(x-pierX,z-pierZ)<22&&
  y>0&&Laoshan.bed(x,z)<0&&!Laoshan.walkable(x,z)).length>=3,'no fishing pier perches');
const [left,right]=Laoshan.moles;
assert(Math.hypot(left.at(-1)[0]-right[0][0],left.at(-1)[1]-right[0][1])>25,'blocked cove mouth');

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
