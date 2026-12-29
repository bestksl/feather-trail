// Chaohu: measured-scale crossing, harbour, island, wildlife and both fixed courses.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{width:64,height:64}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const read=name=>fs.readFileSync(path.join(__dirname,'../web',name),'utf8');
const Laoshan=vm.runInNewContext(read('patina.js')+'\n'+read('groundcover.js')+'\n'+read('fishing.js')+'\n'+read('laoshanheight.js')+'\n'+read('laoshan.js')+'\nLaoshan',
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
assert.ok(Math.abs(polygon-871584)<4000,'island outline area '+polygon);
assert.ok(isle>810000&&shore>140000,'playable area '+isle+' / '+shore);
assert.equal(Laoshan.shore.length,170,'1:1 OSM shoreline point count');
let shorePerimeter=0;
for(let i=0;i<Laoshan.shore.length;i++){
  const [x,z]=Laoshan.shore[i],[u,v]=Laoshan.shore[(i+1)%Laoshan.shore.length];
  shorePerimeter+=Math.hypot(u-x,v-z);
}
assert.ok(Math.abs(shorePerimeter-4635)<25,'1:1 OSM shoreline perimeter '+shorePerimeter);
const laoshanHeight=vm.runInNewContext(read('laoshanheight.js')+'\nLaoshanHeight',{});
let summit=0;
for(const row of laoshanHeight.data)for(const h of row)if(h>summit)summit=h;
assert.ok(Math.abs(summit-109.6)<2,'Terrarium DEM summit '+summit);
assert.ok(Math.abs(Laoshan.floor(84,Z(-592))-summit)<1.01,'DEM summit floor '+Laoshan.floor(84,Z(-592)));
assert.ok(!Laoshan.walkable(-354,240)&&!Laoshan.walkable(0,431));
assert.equal(Laoshan.floor(Laoshan.towerX,Laoshan.islandZ),103,'1:1 文峰塔 floor');
// The stepped tip / straight west flank of OSM 416999151 replace a wider
// ellipse. The old -165 / -96 edge samples are both over water now.
for(const [x,z] of [[-131,-157],[-158,-119],[-104,-119],[-158,-139],[-104,-151],[-117,-82],[-306,125],[-60,125],[-46,162.5]])
  assert(Laoshan.walkable(x,z),'headland gap '+[x,z]);
for(const [x,z] of [[-165,-119],[-96,-119],[-103,-80],[-154,-156],[-162,-76],[-94,-76],[-230,-20],[-70,15]])
  assert(!Laoshan.walkable(x,z),'filled in lake '+[x,z]);
for(let x=-79;x<=-19;x++){
  assert(Laoshan.walkable(x,27));
  assert(Math.abs(Laoshan.floor(x,27)-Laoshan.floor(x-1,27))<.1);
}
assert(Laoshan.board(-22,27)&&!Laoshan.walkable(-22,32));
for(const [x,z] of Laoshan.capeOutline)assert(Laoshan.walkable(x,z));
for(const x of [-32,32])assert(Laoshan.board(x,162)&&Laoshan.board(x,Z(79)));
for(let z=64;z<=93;z++)assert(Laoshan.board(0,Z(z)));
// The 1:1 hill rises above the old z=-24 deck; the board now ends on the
// landing apron (z=76.5) and the village trail carries the walker uphill.
for(let z=8;z<64;z+=.5)assert(!Laoshan.board(0,Z(z))&&Laoshan.walkable(0,Z(z)),'landing trail closed '+z);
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
      // The 1:1 Terrarium DEM reports open lake as bed 0 (not <0); walkable
      // is the land test around the new shoreline.
      assert(!Laoshan.walkable(u,v),'hull touches land '+[port,fast,index,j,u,v]);
    }
    for(const [px,,pz] of stakes){
      const dx=px-x,dz=pz-z;
      if(Math.abs(dz)>reach+beam+1||Math.abs(dx)>reach+beam+1)continue;
      assert(Math.abs(dx*d.x+dz*d.z)>reach+.5||Math.abs(dx*d.z-dz*d.x)>beam+.5,
        'post in fairway '+[port,fast,index,j,px,pz]);
    }
  }
}

// 3. Three loops are closed, walkable trails; 姥山水库 is really water.
const rings=[
  ['姥山水库环',a=>[-161+16*Math.cos(a),Z(-234+11.5*Math.sin(a))]],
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
// 姥山水库 basin: the 1:1 pond west of the village is shallow water in the middle.
assert.equal(Laoshan.pond.x,-161);
assert.equal(Laoshan.pond.z,Z(-234));
assert.ok(Laoshan.bed(-161,Z(-234))<Laoshan.pond.water&&!Laoshan.walkable(-161,Z(-234)),'姥山水库 centre must be water');
assert.ok(Laoshan.bed(-161,Z(-234))>Laoshan.pond.water-1.6,'姥山水库 should be a shallow pond');
for(const [x,z] of [[-161,-222.5],[-177,-234],[-145,-234],[-161,-245.5]])assert.ok(Laoshan.walkable(x,Z(z)),'姥山水库 ring point blocked');
// The 1:1 path network still joins the old trails: 中庙后山脊 → 望姥亭, 老街 → 昭忠祠.
for(const [x,z] of [[-367.6,-406.6],[-367.6,-408.2],[-367.6,-410.6]])assert.ok(Laoshan.walkable(x,Z(z))&&Laoshan.path(x,Z(z))<1.3,'圣妃庙 spur broken');
for(const [x,z] of [[-170,250],[-170,255],[-170,261.8],[-207,212],[-207,216.1]])assert.ok(Laoshan.walkable(x,z)&&Laoshan.path(x,z)<1.3,'west spur broken');
for(const [x,z] of [[0,296],[0,300],[0,309.6]])assert.ok(Laoshan.walkable(x,z)&&Laoshan.path(x,z)<1.3,'ridge spur broken');

// 4. Scene: landmarks, blockers and the lakeside ecology.
const scene=new T.Scene(),land=Laoshan.create(scene,images);scene.updateMatrixWorld(true);
// Both shores share a single texture, but the pagoda must not repeat
// one front door and inscription on all 56 faces.
{
  const tower=scene.getObjectByName('文峰塔 · 七层八面');
  const atlas=tower.material.map,uv=tower.geometry.attributes.uv;
  assert.equal(uv.count,7*8*6);
  let doors=0;
  for(let j=0;j<7;j++){
    const row=new Set();
    for(let side=0;side<8;side++){
      const tiles=new Set();
      for(let i=0;i<6;i++){
        const k=48*j+side*6+i,u=uv.getX(k),v=uv.getY(k);
        assert(u>0&&u<1&&v>0&&v<.5,'tower samples the temple atlas strip');
        tiles.add(Math.floor(u*4)+4*Math.floor((.5-v)*4));
      }
      assert.equal(tiles.size,1,'tower UV crosses an octagon seam');
      if(tiles.has(0)){assert.equal(j,0);doors++}
      row.add([...tiles][0]);
    }
    assert(row.size>=3,'identical tower faces on stage '+(j+1));
  }
  assert.equal(doors,1);
  for(const name of ['中庙 · 红墙','圣妃庙 · 红墙']){
    const mesh=scene.getObjectByName(name);
    assert.equal(mesh.material.map,atlas);
    const uv=mesh.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)assert(uv.getY(i)>.5&&uv.getY(i)<1,name+' atlas bleed');
  }
  assert(!land.openGround(-416.5,Z(-94.5),.29),'shrine has no footprint');
  for(let z=-82;z>=-101;z-=.5){
    const x=z>=-92?-412+(-79-z)*2/13:-410+(-92-z)*5/12;
    assert(land.openGround(x,Z(z),.45),'blocked temple approach '+z);
  }
}
// Scooter arrival at 东岭林缘 used to fail within 2 m of the station.
// Test the rendered triangles, not just the smoother DEM centreline.
{
  const [,x,z]=stops[1].find(([name])=>name==='东岭林缘');
  for(let i=0;i<8;i++){
    const dx=Math.cos(i*PI/4),dz=Math.sin(i*PI/4);
    for(let j=0;j<=10;j++){
      const u=x+dx*.2*j,v=z+dz*.2*j;
      const rise=land.terrainAt(u+dx*.2,v+dz*.2)-land.terrainAt(u-dx*.2,v-dz*.2);
      assert(land.openGround(u,v,.4)&&Math.abs(rise)<=.4*.43,'unsafe approach to 东岭林缘 '+[i,j]);
    }
  }
}
// Both arrival signs share a rope post. A second foot would either
// straddle the edge of the jetty or pass straight through the railing.
for(const [title,z] of [['中 庙 码 头',196.212],['姥 山 岛',Z(87.75)]]){
  const sign=scene.getObjectByName('姥山岛 · '+title);
  const axis=sign.localToWorld(new T.Vector3(0,0,-.192));
  assert(Math.hypot(axis.x+1.415,axis.z-z)<.005,'sign not on rope post '+title);
  assert(land.openGround(0,z,.35),'blocked jetty '+title);
}
// The lakeside shelter used to stand offshore. Walk from the bend
// through the open pair of columns, and keep the board off the paving.
{
  const sign=scene.getObjectByName('姥山岛 · 临 湖 亭').position;
  assert(Laoshan.walkable(sign.x,sign.z)&&Laoshan.path(sign.x,sign.z)>3.2);
  assert(Math.abs(sign.y-Laoshan.floor(sign.x,sign.z)-1.5)<.08);
  assert(Math.hypot(sign.x-780,sign.z-Z(-516))<5);
  for(let j=0;j<=20;j++){
    const x=775+j*.25,z=Z(-511-j*.25);
    assert(land.openGround(x,z,.35),'临湖亭 entrance blocked '+[x,z]);
  }
  const posts=land.obstacles.filter(o=>Math.abs(Math.hypot(o.x-780,o.z-Z(-516))-3.68*.78)<.03);
  assert.equal(posts.length,8);
  for(const o of posts)assert(Math.abs(Laoshan.floor(o.x,o.z)-10.47)<.05,'临湖亭 plinth is not level');
}
// Walk from the old street through the land gate to the glazed apron,
// then under the stone gate facing the lake. Check actual obstacle radii.
{
  const route=[[-131,-65],[-131,-84],[-143,-89],[-143,-141],[-137,-149],[-131,-153],
    [-119,-151],[-119,-132]];
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[u,v]=route[i];
    const n=Math.ceil(Math.hypot(u-x,v-z)/.25);
    for(let j=0;j<=n;j++){
      const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
      assert(Laoshan.walkable(a,b)&&land.openGround(a,b,.42),'blocked Phoenix Rock walk '+[a,b]);
      const rise=a===-119&&b>=-149.85&&b<=-138.75;
      const y=Laoshan.floor(a,b);
      if(!rise)assert(Math.abs(y-3.95)<.01,'uneven Phoenix Rock '+[a,b]);
      else assert(y>=3.95&&y<=4.601&&Math.abs(y-Laoshan.floor(a,b-.25))<.131,'gate step '+b);
    }
  }
  // Five real treads at each mouth, same height as the visible granite.
  for(const side of [-1,1])for(let j=0;j<=5;j++){
    const z=-144.3+side*(3.45+(4.5-j)*.42);
    const foot=land.terrainAt(-119,z);
    assert(Math.abs(foot-(3.95+.13*j))<.001,'landing '+[side,j]);
    const down=new T.Raycaster(new T.Vector3(-119,foot+.3,z),new T.Vector3(0,-1,0),0,.6);
    const tread=down.intersectObjects(land.occluders,false)[0];
    assert(tread&&Math.abs(tread.point.y-foot)<.01,'step surface '+[side,j,tread?.point.y]);
    assert(Math.abs(Laoshan.floor(-115,z)-3.95)<.001,'flat apron beside landing');
  }
  const library=land.shoreline.halls.find(([x,z,w,d,h])=>h>20);
  assert(library&&library[1]+library[3]/2< -81&&library[1]+library[3]/2> -86,'library by the water');
  assert(!land.openGround(-117,-85,.36),'missing library wall');
  // Walk onto the square and round the library without crossing water
  // or the old return wall. Check the rendered paving as well as the floor.
  const apron=[[-118,-69],[-118,-81.8],[-106.2,-81.8],[-106.2,-91]];
  for(let i=1;i<apron.length;i++){
    const [x,z]=apron[i-1],[u,v]=apron[i],d=Math.hypot(u-x,v-z);
    const ray=new T.Raycaster(new T.Vector3(x,4.59,z),new T.Vector3((u-x)/d,0,(v-z)/d),0,d);
    assert.equal(ray.intersectObjects(land.occluders,false).length,0,'wall across west apron '+i);
    for(let j=0;j<=Math.ceil(d/.25);j++){
      const t=j/Math.ceil(d/.25),a=x+(u-x)*t,b=z+(v-z)*t;
      assert(Laoshan.walkable(a,b)&&land.openGround(a,b,.42),'west apron gap '+[a,b]);
      assert(Math.abs(land.terrainAt(a,b)-3.95)<.001,'west apron height '+[a,b]);
    }
  }
  for(const [x,z] of [[-118,-80],[-111,-81],[-106.2,-81.8]]){
    const down=new T.Raycaster(new T.Vector3(x,4.25,z),new T.Vector3(0,-1,0),0,.6);
    const slab=down.intersectObjects(land.occluders,false)[0];
    assert(slab&&Math.abs(slab.point.y-3.95)<.01,'missing west apron paving '+[x,z]);
  }
  assert(land.shoreline.boats.filter(([,z])=>z< -3200).length>=45);
  assert.equal(land.shoreline.boats.filter(([,z])=>z> -300).length,18);
  assert(scene.getObjectByName('凤凰矶 · 临湖题字'));
}
// The Huai Army inscription should sit parallel to the gate wall,
// clear of the coping at the top and the slope in front of the plaque.
{
  const sign=scene.getObjectByName('姥山岛 · 淮 军 忠 魂');
  const {x,y,z}=sign.position;
  assert(Math.abs(sign.rotation.y)<.01&&z>249.535&&z<249.68);
  assert(y+.43<23.36&&y-.43>Laoshan.floor(x,z+.5));
  let last=Laoshan.floor(-170,249);
  for(let v=249;v<=262;v+=.45){
    const h=Laoshan.floor(-170,v);
    assert(land.openGround(-170,v,.35)&&Math.abs(h-last)<.288,'昭忠祠 landing blocked at '+v);
    last=h;
  }
}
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
// 1:1 停船湾: a surveyed timber jetty runs from the shore at (-399,-292)
// out to (-431,-292), guarded by the two new breakwaters and moored skiffs.
for(let x=-431;x<=-399;x+=.5)
  assert(Laoshan.board(x,Z(-292))&&Laoshan.floor(x,Z(-292))===1.1,'停船湾 jetty deck '+x);
assert(Laoshan.board(-405,Z(-292)-1.75)&&Laoshan.floor(-405,Z(-292)+1.75)===1.1,'停船湾 deck edge');
assert(!Laoshan.board(-398,Z(-292))&&!Laoshan.board(-432,Z(-292)),'停船湾 jetty runs past its root/end');
assert.equal(Laoshan.moles.length,4,'two new 1:1 breakwaters');
{
  const [south,north]=Laoshan.moles.slice(2);
  assert(Math.hypot(south.at(-1)[0]-north[0][0],south.at(-1)[1]-north[0][1])>15,'新停船湾 mouth blocked');
  for(const [x,z] of [...south,...north])assert(!Laoshan.walkable(x,Z(z)),'new breakwater on land '+[x,z]);
}
// The three small 1:1 bends — island landing, cove village, boat harbour —
// all lie on the surveyed trail network and are walkable.
for(const [name,x,z] of [['岛上码头',0,91],['小渔村',-320,-191],['北船塘',-405,-292]])
  assert.ok(Laoshan.walkable(x,Z(z))&&Laoshan.path(x,Z(z))<1.3,name+' is not on a walkable trail');
// The old southern arm survives in the data as a landing, but the previous
// 南塘 basin is now dry 1:1 land.
for(const [x,z] of Laoshan.southArm.slice(1))
  assert(Laoshan.board(x,Z(z))&&Laoshan.floor(x,Z(z))===1.1,'uneven south arm landing');
for(const [x,z] of [...Laoshan.strandHomes,[-266,-638.36],[-217,-636.15],[-278,-632.6]])
  assert(!land.openGround(x,Z(z),.24),'walking through waterfront prop '+[x,z]);
// Both street mouths, the gate and the quay side alley must be reachable
// on foot, including the gaps between pillars.
for(let z=-62;z<198;z+=.5)assert(land.openGround(-131,z,.24),'blocked market at '+z);
for(let x=-131;x<=-19.5;x+=.5)assert(land.openGround(x,27,.24),'blocked pier alley at '+x);
// New 1:1 hotel: the surveyed service road turns down the hillside to the
// court's west arc and sweeps round to the lake-side drop-off (courtView).
assert.ok(land.openGround(...Laoshan.courtView,.29)&&Laoshan.walkable(...Laoshan.courtView),'hotel courtView blocked');
assert.ok(Laoshan.path(...Laoshan.courtView)<1.3,'courtView is not on the hotel approach');
assert.ok(Math.abs(Laoshan.floor(Laoshan.hotel.x,Laoshan.hotel.z)-8.5)<.001,'1:1 hotel shelf');
assert.ok(Math.abs(Laoshan.floor(...Laoshan.courtView)-7.92)<.001,'1:1 hotel court floor');
// The vehicle approach is also a walkable route. Verify the actual deck
// mesh against foot height along both bends and the level upper crossing.
// Recover the rotated hotel frame from the exported courtView
// (courtPoint(0,79)), so the test never carries a stale hotelYaw copy.
const courtPoint=(()=>{
  const {x,z}=Laoshan.hotel,[vx,vz]=Laoshan.courtView,dx=vx-x,dz=vz-z;
  const c=(-22*dx-79*dz)/(22*22+79*79),s=(-79*dx+22*dz)/(22*22+79*79);
  assert.ok(Math.abs(c*c+s*s-1)<1e-9,'hotel frame is not a rotation');
  return (r,d)=>[x+(r-22)*c-d*s,z-(r-22)*s-d*c];
})();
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
// See the sign on arrival, with solid stone immediately behind it.
// The broad podium used to stretch a single texture over 34 metres.
{
  const board=scene.getObjectByName('姥山岛 · 酒 店 前 广 场');
  const [x,z]=Laoshan.courtView,eye=new T.Vector3(x,Laoshan.floor(x,z)+1.62,z);
  const dir=board.position.clone().sub(eye).normalize();
  const ray=new T.Raycaster(eye,dir,0,24),face=ray.intersectObject(board,false)[0];
  const wall=ray.intersectObjects(land.occluders,false)[0];
  assert(face&&wall&&wall.distance>face.distance&&wall.distance<face.distance+.14,'hidden or floating hotel sign');
  const {position,uv}=wall.object.geometry.attributes;
  const {a,b,c}=wall.face;
  const width=(attr,i,j)=>Math.hypot(...Array.from({length:attr.itemSize},(_,k)=>
    attr.array[i*attr.itemSize+k]-attr.array[j*attr.itemSize+k]));
  for(const i of [b,c]){
    const repeat=width(position,a,i)/width(uv,a,i);
    assert(repeat>4.7&&repeat<4.9,'stretched concrete '+repeat);
  }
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
    assert(Math.abs(prev-12.28)<.001);
    for(let i=0;i<=68;i++)assert(Math.abs(checkCourt(i*.5-17,50.5-offset)-prev)<.001);
  }
  for(let j=0;j<=75;j++)checkCourt(side*j/2,74);
}
for(let d=60;d<=80;d++)assert(Math.abs(checkCourt(0,d,d===78)-7.92)<.001);
assert(!land.openGround(...courtPoint(0,56.35),.24),'walked through raised podium');
// Enter straight from the upper drop-off, descend between the galleries
// and continue under the guest wing to the open courtyard. Check the
// rendered surface and head clearance as well as the navigation height.
for(const r of [-2,0,2]){
  let previous=checkCourt(r,50);
  for(let i=1;i<=290;i++){
    const d=50-i*.2,y=checkCourt(r,d);
    assert(previous>=y-1e-6&&previous-y<.07,'lobby discontinuity '+[r,d,y]);
    previous=y;
  }
  assert(Math.abs(previous-8.5)<.001);
}
for(const d of [46,44,40,32.5,25,16,4])checkCourt(0,d,true);
for(const start of [26,33.5])for(let i=0;i<12;i++)checkCourt(0,start+(i+.5)*5.5/12,true);
for(const d of [48,45,42,39,36,33,30,27,24,20,16,12,8,4,1,-2,-5]){
  const [x,z]=courtPoint(0,d),y=Laoshan.floor(x,z);
  const ray=new T.Raycaster(new T.Vector3(x,y+.18,z),new T.Vector3(0,1,0),0,1.9);
  assert.equal(ray.intersectObjects(land.occluders,false).length,0,'blocked lobby clearance '+d);
}
for(const side of [-1,1]){
  assert(!land.openGround(...courtPoint(side*4,31),.24),'walked through stair rail');
  assert(!land.openGround(...courtPoint(side*8,44.6),.24),'walked through closed wall');
}
// The 1:1 shelf is 8.5 m while the old hotel storeys stood on the 14 m
// terrace: the wing plinths used to hang 4.64 m in the air. The underside
// of all seven wings must now be buried in the terrain.
{
  const hx=Laoshan.hotel.x,hz=Laoshan.hotel.z,dx=Laoshan.courtView[0]-hx,dz=Laoshan.courtView[1]-hz;
  const hc=(-22*dx-79*dz)/(22*22+79*79),hs=(-79*dx+22*dz)/(22*22+79*79);
  const c=hc,s=hs;
  for(const [u,v] of [[-8,-14],[-71,-2],[76,-16],[-37,27],[65,23],[11,49],[23,-32.75]]){
    const px=hx+u*c+v*s,pz=hz-u*s+v*c;
    const ray=new T.Raycaster(new T.Vector3(px,0,pz),new T.Vector3(0,1,0),0,80);
    const hit=ray.intersectObjects(land.occluders,false)[0];
    assert.ok(hit&&hit.point.y<Laoshan.floor(px,pz),'hotel wing floats at '+[u,v,hit?.point.y]);
  }
  for(const [u,v] of [[15,32],[19.5,3],[-25,8]]){
    const px=hx+u*c+v*s,pz=hz-u*s+v*c;
    assert(land.openGround(px,pz,.35),'obstructed hotel garden '+[u,v]);
    const ray=new T.Raycaster(new T.Vector3(px,10,pz),new T.Vector3(0,1,0),0,50);
    assert.equal(ray.intersectObjects(land.occluders,false).length,0,'covered hotel garden '+[u,v]);
  }
}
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
for(let z=10;z<=76;z++)assert(land.openGround(0,Z(z),.29),'jetty center blocked '+z);
// The whole island landing trail (pier → apron → village entrance) must be
// open. The old d*.49 house discs at (-11,-27) and (-11,-66) reached 17.6 m
// across the path and walled off z=-10..-72.
for(let z=93;z>=-48;z-=.5)assert(land.openGround(0,Z(z),.29),'island landing trail blocked '+z);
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
// Check the actual mesh too. Collision height alone cannot catch missing
// shoreline tiles or paths submerged by coarse height interpolation.
const terrainTiles=scene.children.filter(o=>o.material?.customProgramCacheKey?.()?.startsWith('chaohu-relief'));
const pathRay=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,180);
for(const [x,z] of [...Laoshan.ringRoad,[148.685,24.027],[-97.693,58]]){
  pathRay.ray.origin.set(x,160,Z(z));
  const hit=pathRay.intersectObjects(terrainTiles,false)[0];
  assert(hit&&hit.point.y>.08,'环岛路缺地面或被淹 '+[x,z]);
  assert(Math.abs(hit.point.y-Laoshan.floor(x,Z(z)))<1,'环岛路地面错位 '+[x,z]);
  assert(Math.abs(hit.point.y-land.terrainAt(x,Z(z)))<.002,'环岛路落脚错位 '+[x,z]);
}
for(const [x,z] of [[-20,27],[-2.06,27],[0,Z(90)],[-418,Z(-292)]])
  assert.equal(land.terrainAt(x,z),Laoshan.floor(x,z),'码头高度 '+[x,z]);
// The old village pier was buried by the surveyed terrain. Both ends and
// the former crosspiece must now follow the hillside, not a 1.1 m deck.
for(const [x,z] of [[-176,-100],[-169,-120],[-169,-140]]){
  const v=Z(z);
  assert(!Laoshan.board(x,v)&&Laoshan.floor(x,v)>15);
  assert(Math.abs(land.terrainAt(x,v)-Laoshan.floor(x,v))<.35);
}
// The southern terraces used to cross the lake plane and a bank that
// rose 13 m across one house. Check actual rendered ground at each wall,
// threshold and awning, including the coarser grid west of the lane.
{
  const signs=scene.getObjectByName('南船塘 · 搪瓷门牌和春联');
  const {position,normal,uv}=signs.geometry.attributes;
  const point=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i);
  const numbers=new Set();
  assert.equal(Laoshan.strandHomes.length,12);
  assert.equal(position.count,12*4*4);
  for(const [i,[x,z,w,d,,angle]] of Laoshan.strandHomes.entries()){
    const c=Math.cos(angle),s=Math.sin(angle),h=Laoshan.floor(x,Z(z))+.18;
    for(const u of [-w*.5,0,w*.5])for(const v of [-d*.5,0,d*.5]){
      const a=x-u*c-v*s,b=Z(z+u*s-v*c);
      pathRay.ray.origin.set(a,50,b);
      const surface=pathRay.intersectObjects(terrainTiles,false)[0];
      assert(surface&&Math.abs(surface.point.y-h)<.56,'渔舍墙脚 '+[i,a,b,h,surface?.point.y]);
    }
    for(let v=d*.5+.58;v<d*.5+3.05;v+=.2){
      const a=x-v*s,b=Z(z-v*c);
      assert(land.openGround(a,b,.25),'blocked doorstep '+i);
      const y=Laoshan.floor(a,b);
      if(v<=d*.5+1.14)assert(Math.abs(y-h)<.29,'渔舍门槛 '+i);
      pathRay.ray.origin.set(a,50,b);
      const ground=pathRay.intersectObjects(terrainTiles,false)[0];
      assert(ground&&Math.abs(ground.point.y-y)<.32,'门前地面错位 '+[i,ground?.point.y,y]);
    }
    const j=i*16,face=point(position,j).lerp(point(position,j+3),.5);
    const n=point(normal,j);
    assert(n.dot(new T.Vector3(-s,0,-c))>.999&&Math.abs(face.y-h-1.79)<.015);
    const start=face.clone().addScaledVector(n,1.2);
    assert(land.openGround(start.x,start.z,.24),'门牌前不可站立 '+i);
    const probe=new T.Raycaster(start,n.negate(),0,1.42);
    const hit=probe.intersectObjects(land.occluders,false)[0];
    assert(hit&&Math.abs(hit.distance-1.266)<.01,'门牌遮挡或未贴墙 '+[i,hit?.distance]);
    numbers.add([uv.getX(j),uv.getY(j)].join());
  }
  assert.equal(numbers.size,12);
  const [,x,z]=stops[1][7],dock=Laoshan.lanes.find(line=>line.at(-1)[0]===-234&&line.at(-1)[1]===-672);
  const spur=Laoshan.lanes.find(line=>line.some(([u,v])=>x===u&&z===Z(v)));
  assert(spur&&dock);
  walkLine('古船塘晒网架',spur);
  walkLine('渔舍至南堤',dock);
  walkLine('南船塘下滩',Laoshan.lanes.find(line=>line.at(-1)[0]===-235&&line.at(-1)[1]===-632));
  const sign=scene.getObjectByName('姥山岛 · 南 塘 遗 址');
  const eye=new T.Vector3(x,Laoshan.floor(x,z)+1.62,z);
  const ray=new T.Raycaster(eye,sign.position.clone().sub(eye).normalize(),0,eye.distanceTo(sign.position)-.05);
  assert(!ray.intersectObjects(land.occluders,false).length,'古船塘标牌被挡住');
  // A ray down the open centre catches the inside planking, rather
  // than looking through the raised boat to the grass under its keel.
  const boatZ=Z(-582),deck=Laoshan.floor(-258.7,boatZ);
  pathRay.ray.origin.set(-258.7,deck+1.34,boatZ);
  const floor=pathRay.intersectObjects(land.occluders,false)[0];
  assert(floor&&Math.abs(floor.point.y-deck-.68)<.03,'旧木船缺底或埋入坡里');
  assert(!land.openGround(-258.7,boatZ,.24));
}
// On the north spit the DEM formerly came up through half the deck.
// and two courses of overlapping boards flickered at its outer end.
{
  const lane=Laoshan.lanes.find(line=>line.at(-1)[0]===-431&&line.at(-1)[1]===-292);
  assert(lane&&Laoshan.ringRoad.some(p=>Math.hypot(p[0]-lane[0][0],p[1]-lane[0][1])<.1));
  walkLine('北船塘接环岛路',lane);
  for(let i=0;i<67;i++)for(const dz of [-1.56,0,1.56]){
    const x=-399-(i+.5)*32/67,z=Z(-292+dz);
    pathRay.ray.origin.set(x,4,z);
    const surface=pathRay.intersectObjects(terrainTiles,false)[0];
    assert(surface&&surface.point.y<1.1,'sand covers board '+[i,dz,surface?.point.y]);
  }
  for(const x of [-399.21,-412.01,-427.1,-429.49,-430.84]){
    pathRay.ray.origin.set(x,3,Z(-291.75));
    const tops=pathRay.intersectObjects(land.occluders,false).filter(h=>h.point.y>1.06);
    assert.equal(tops.length,1,'duplicate or missing decking '+x);
    assert(Math.abs(tops[0].point.y-1.1)<.005,'timber above walk height '+x);
  }
  for(const [x,z] of [[-405.8,-296.24],[-414.9,-296.65],[-424.4,-296.32],
    [-431.83,-286.85],[-445,-291],[-419.5,-278.25],[-406,-312.7]])
    assert(Laoshan.bed(x,Z(z))<=0&&!Laoshan.walkable(x,Z(z)),'grounded skiff '+[x,z]);
}
walkLine('小渔村',Laoshan.lanes[5].slice(1,4));
// Twenty projecting signs, both faces on a shared, padded sheet. Check
// their actual UVs, viewing directions and backing at the steepest shops.
{
  const signs=scene.getObjectByName('姥山岛渔村 · 双面店招');
  const {position,normal,uv}=signs.geometry.attributes;
  const point=(attribute,i)=>new T.Vector3().fromBufferAttribute(attribute,i);
  const panels=new Set();
  assert.equal(position.count,20*2*4);
  for(let i=0;i<position.count;i+=4){
    const centre=point(position,i).lerp(point(position,i+3),.5);
    const n=point(normal,i),width=point(position,i).distanceTo(point(position,i+1));
    const height=point(position,i).distanceTo(point(position,i+2));
    assert(Math.abs(width/height-78/248)<.005,'distorted lettering');
    assert(centre.y-height/2>Laoshan.floor(centre.x,centre.z)+.5,'buried shop sign '+i);
    assert(n.dot(point(normal,i%8?i-4:i+4))<-.999);
    const u=uv.getX(i),v=uv.getY(i);
    panels.add([u,v].join());
    assert(u>0&&v<1&&uv.getX(i+1)<1&&uv.getY(i+2)>0);
    const probe=new T.Raycaster(centre.clone().addScaledVector(n,.16),n.negate(),0,.26);
    const backing=probe.intersectObjects(land.occluders,false)[0];
    assert(backing&&Math.abs(backing.distance-.165)<.005,'sign backing '+i);
  }
  assert.equal(panels.size,8);
}
walkLine('新酒店前庭',Laoshan.lanes[14]);
// 1:1 OSM village streets, ridge steps, footways and the temple approach.
for(const i of [18,21,27,28,29,32,33,39,41])walkLine('1:1 OSM 路网 '+i,Laoshan.lanes[i]);
for(const [i,line] of Laoshan.lanes.slice(-6).entries())walkLine('亭台引路 '+i,line);
for(const [x,z,y] of Laoshan.rests){
  assert(land.openGround(x,Z(z),.4),'pavilion entrance '+[x,z]);
  assert(Math.abs(Laoshan.floor(x,Z(z))-y)<.05,'pavilion floor '+[x,z]);
}
for(const [x,z] of [[-450.57,-131.22],[20,88]])assert(Laoshan.board(x,Z(z))&&land.openGround(x,Z(z),.4));
const [,mx,mz]=stops[1].find(s=>s[0]==='月亮亭');
assert(Math.hypot(mx+247.09,mz-Z(-285.45))<9);
const [,pierX,pierZ]=stops[1].find(([name])=>name==='北船塘');
assert.equal(pierX,-405);assert.equal(pierZ,Z(-292));
assert(Laoshan.board(pierX,pierZ)&&Laoshan.floor(pierX,pierZ)===1.1);
assert(Laoshan.spots(6).filter(([x,y,z])=>Math.hypot(x-pierX,z-pierZ)<22&&
  y>0&&Laoshan.bed(x,z)<=.16&&!Laoshan.walkable(x,z)).length>=2,'no fishing pier perches');

// New landmark footprints exist as solid obstacles and new zones have vegetation.
assert.ok(land.obstacles.some(o=>Math.hypot(o.x+413.5,o.z-Z(-82.5))<3),'华藏净寺 plaque has no blocker');
assert.ok(land.obstacles.some(o=>o.x<-155&&o.x>-185&&o.z>234&&o.z<252),'昭忠祠 has no blockers');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x-9.4,o.z-304.4)<4),'望姥亭 has no blockers');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x+207,o.z-216.1)<4),'听涛台 has no blockers');
assert.ok(land.obstacles.some(o=>o.x<-150&&o.z>264),'west headland has no trees');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x+161,o.z-Z(-234))<30),'姥山水库 bank has no trees');
{
  const cove=land.obstacles.filter(o=>o.x>-420&&o.x<-290&&o.z>Z(-270)&&o.z<Z(-90));
  assert.ok(cove.length>150,'1:1 cove village has no solid footprints: '+cove.length);
}
assert.ok(land.obstacles.length>1200,'new areas have no vegetation blockers: '+land.obstacles.length);
// Perches: new west, ridge and pond rest stops are in the wildlife territories.
const perches=Laoshan.perches();
assert.ok(perches.length>220,'perch list did not grow: '+perches.length);
assert.ok(perches.some(p=>p[0]<-130&&p[2]>220),'no perches on the west headland');
assert.ok(perches.some(p=>p[2]>294&&Math.abs(p[0])<60),'no perches at 望姥亭');
assert.ok(perches.some(p=>Math.hypot(p[0]+161,p[2]-Z(-234))<50),'no perches round 姥山水库');
assert.ok(Laoshan.spots(6).some(p=>p[0]<-130),'no waterbird posts off 红石矶');
assert.ok(Laoshan.spots(10).some(p=>p[0]> -430&&p[0]< -400&&p[2]>Z(-100)&&p[2]<Z(-60)),'no tree perches at 圣妃庙');
// Lakeside ecology: six fish schools, lily pads, and a diving kingfisher + wading egret.
const life=land.lakeLife;
assert.ok(life&&life.fish.length>=60,'fish schools missing: '+life?.fish?.length);
assert.ok(life.pads.length>=50,'lily pads missing');
require('./feeding-habitat.cjs').verify(life);
assert.ok(life.schools.length>=5,'new bays have no fish schools');
assert.ok(life.schools.some(([cx,cz])=>Math.hypot(cx+161,cz-Z(-234))<1),'no fish school in 姥山水库');
assert.ok(life.fish.some(f=>Math.hypot(f.cx+161,f.cz-Z(-234))<1),'no fish in 姥山水库');
for(const [cx,cz] of life.schools){
  const lake=[Laoshan.pond,Laoshan.tiger].find(p=>Math.hypot(cx-p.x,cz-p.z)<14);
  assert.ok(Laoshan.bed(cx,cz)<(lake?.water??0),'fish school on dry land at '+cx+','+cz);
  for(const f of life.fish.filter(f=>f.cx===cx&&f.cz===cz))
    assert.equal(f.line??0,lake?.water??0,'fish at wrong elevation');
}
{
  const {x,z,water}=Laoshan.tiger;
  assert.ok(!Laoshan.walkable(x,z)&&Math.abs(Laoshan.bed(x,z)-water+1.05)<.02);
  assert.equal(life.basins[1].feeding.line,water);
  assert.ok(Laoshan.bed(165,Z(-668))>65,'phantom crater on the ridge');
  for(const [x,z] of [[-292,-657],[-287,-660],[-269,-666],[-264,-664],[-260,-664],[-244,-663]])
    assert.ok(Laoshan.bed(x,Z(z))<-.5,'buried south harbour boat '+[x,z]);
  for(const [x,z] of Laoshan.southArm)
    assert.ok(Laoshan.bed(x,Z(z))<=1.1,'terrain covers breakwater');
  for(const [x,z,end] of [[78,-348,-361],[-41,-461,-453],[-300,-626,-636]]){
    const step=Math.sign(end-z)*.2;
    for(let v=z;Math.abs(end-v)>.1;v+=step){
      assert.ok(land.openGround(x,Z(v),.24),'blocked approach '+[x,v]);
      assert.ok(Math.abs(Laoshan.floor(x,Z(v))-Laoshan.floor(x,Z(v+step)))<.22,'cliff '+[x,v]);
    }
  }
}
assert.equal(life.feeding.line,0);
assert.ok(life.feeding.posts.length&&life.feeding.posts.every(p=>p[1]>life.feeding.line));
assert.equal(life.basins?.[0]?.feeding?.line,Laoshan.pond.water,'姥山水库 fishing basin level');
let fishMesh=null,padMesh=null;
scene.traverse(o=>{
  if(!o.isInstancedMesh)return;
  if(o.count===life.fish.length)fishMesh=o;
  if(o.geometry&&o.geometry.type==='CircleGeometry'&&o.count>20)padMesh=o;
});
assert.ok(fishMesh,'fish InstancedMesh missing from scene');
assert.ok(padMesh,'lily-pad InstancedMesh missing from scene');
// Fish continue to swim independently of the birds.
const camera=new T.PerspectiveCamera();
land.tick(1.3,camera,false);
land.tick(8.2,camera,false);
assert.ok(fishMesh.instanceMatrix.version>0,'fish instance matrices were not written');
const fishMatrix=new T.Matrix4();fishMesh.getMatrixAt(0,fishMatrix);
assert.ok(Number.isFinite(fishMatrix.elements[12])&&Number.isFinite(fishMatrix.elements[14]),'fish matrix is not finite');
land.dispose();
console.log('PASS big Laoshan: '+area.toFixed(0)+' m² walkable, island polygon '+polygon+' m², '+stops[0].length+'+'+stops[1].length+' stations, 3 loops, 姥山水库 water, '+life.fish.length+' fish, '+life.pads.length+' pads, species feeding grounds');
