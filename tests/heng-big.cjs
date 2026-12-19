// The expanded 横排头: five times the walkable area, the 丰源湖 ring lake with
// its inlet bridge and pier, the 千米长堤 / 苏家埠战役纪念园 / 淠史杭工程展览馆
// to the north, five new stations and lakeside fish, lily pads and fishers.
// Uses the real terrain, collision and scene geometry without WebGL.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['lowlands','heng'].map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const Heng=vm.runInNewContext(sources+'\nHeng',{THREE:T,document,atob,matchMedia:()=>({matches:false}),Math,setTimeout,Trail:{water:-.27}});
const scene=new T.Scene(),land=Heng.create(scene,images);scene.updateMatrixWorld(true);

// 1. Area: 2 m grid sample over the whole enlarged bounds.
const oldArea=12432;
let area=0;
for(let x=-124;x<=124;x+=2)for(let z=-144;z<=150;z+=2)if(Heng.walkable(x,z))area+=4;
const ratio=area/oldArea;
assert.ok(ratio>4.6&&ratio<5.6,'walkable area ratio '+ratio.toFixed(2));
assert.deepEqual([Heng.bounds.x0,Heng.bounds.x1,Heng.bounds.z0,Heng.bounds.z1],[-125,125,-145,150]);
assert.ok(Heng.walkable(118,0)&&Heng.walkable(-118,0)&&Heng.walkable(-110,-140)&&Heng.walkable(-100,140)&&!Heng.walkable(0,-140),'outer land is walkable');

// 2. The old 8 stations, dam, sluice and bridge are preserved exactly.
const oldNames=['听瀑滩','横排头大坝','分流闸','丰源湖','西岸人家','白鹭洲','淠河木桥','东岸村口'];
const oldPos=[[24,-15],[-6,20],[28,20],[-35,49],[-54,-21],[-23,-34],[0,-48],[51,-44]];
assert.equal(Heng.plan.stations.slice(0,8).map(s=>s.name).join(','),oldNames.join(','));
for(const [i,s] of Heng.plan.stations.slice(0,8).entries())assert.deepEqual([s.x,s.z],oldPos[i],s.name+' moved');
let oldCore=0;
for(let x=-68;x<=68;x+=1)for(let z=-67;z<=67;z+=1){
  if(Math.abs(x)>Heng.bank(z)+.55||Math.abs(z-20)<1.53||Math.abs(z+48)<1.53){oldCore+=1;assert.ok(Heng.walkable(x,z),'old core lost '+[x,z]);}
}
assert.ok(oldCore>12000,'old core sample '+oldCore);
assert.equal(Heng.floor(-6,20),6);
assert.equal(Heng.floor(0,-48),1.36);
assert.ok(Heng.walkable(0,-48)&&Heng.walkable(-30,20)&&Heng.walkable(30,20),'bridge and dam top');

// 3. 13 stations, 5 new, every one walkable and clear of solid obstacles.
assert.equal(Heng.plan.stations.length,13);
assert.equal(Heng.plan.stations.slice(8).map(s=>s.name).join(','),'丰源湖栈桥,丰源湖南堤,千米长堤,苏家埠纪念园,淠史杭展览馆');
for(const [i,s] of Heng.plan.stations.entries()){
  assert.ok(Heng.walkable(s.x,s.z)&&Number.isFinite(Heng.floor(s.x,s.z)),s.name+' is not reachable');
  assert.ok(typeof s.yaw==='number'&&typeof s.pitch==='number'&&s.day.length>6,s.name+' needs yaw/pitch/help');
  assert.ok(Array.isArray(s.offset)&&s.offset.length===2,s.name+' needs a map label offset');
  assert.ok(!land.obstacles.some(o=>Math.hypot(o.x-s.x,o.z-s.z)<o.r+.24),s.name+' blocked by an obstacle');
}

// 4. 丰源湖: deep water at the centre, a continuous dry ring and the inlet bridge.
const lake=Heng.lake;
assert.ok(Heng.lakeD(lake.x,lake.z)<.01&&Heng.floor(lake.x,lake.z)<5.5&&!Heng.walkable(lake.x,lake.z),'lake centre is water');
let ringBad=0,ringTrail=0;
for(let i=0;i<120;i++){
  const a=i*Math.PI/60,x=lake.x+Math.cos(a)*lake.rx*.975,z=lake.z+Math.sin(a)*lake.rz*.975;
  if(!Heng.walkable(x,z)||Heng.floor(x,z)<5.72)ringBad++;
  if(Heng.lakeRing(x,z)<1.5&&Heng.road(x,z)<1.9)ringTrail++;
}
assert.equal(ringBad,0,'ring footpath blocked');
assert.equal(ringTrail,120,'ring is not a footpath');
// The inlet bridge carries the north point of the ring; the pier runs south into the lake.
assert.ok(Heng.walkable(-12,80.7)&&Heng.inletBridgeAt(-12,80.7),'inlet bridge missing');
assert.ok(Heng.walkable(6,82.2),'north-east shore of the ring');
for(const z of [82.5,86.5,90,91.5])assert.equal(Heng.floor(-12,z),6.45,'pier deck height');
assert.ok(Heng.pierAt(-12,86.5)&&Heng.walkable(-12,91.5)&&!Heng.walkable(-12,92.6)&&!Heng.pierAt(-12,92.6),'pier ends in the lake');

// 5. Walkable connectivity with the same obstacle clearance as World.clear.
{
  const bump=land.obstacles,cell=4,buckets=new Map();
  const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
  for(const o of bump){
    const r=o.r+.24;
    for(let ix=Math.floor((o.x-r)/cell);ix<=Math.floor((o.x+r)/cell);ix++)
      for(let iz=Math.floor((o.z-r)/cell);iz<=Math.floor((o.z+r)/cell);iz++){
        const k=ix+','+iz;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(o);
      }
  }
  const clear=(x,z)=>{for(const o of buckets.get(key(x,z))||[])if((o.x-x)**2+(o.z-z)**2<(o.r+.24)**2)return false;return Heng.walkable(x,z)};
  const nx=500,nz=590,seen=new Uint8Array(nx*nz);
  const at=(x,z)=>Math.round((z+145)*2)*nx+Math.round((x+125)*2);
  const q=[at(24,-15)];seen[q[0]]=1;
  for(let h=0;h<q.length;h++){
    const a=q[h],i=a%nx,j=(a-i)/nx;
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=nx||jj>=nz)continue;
      const b=jj*nx+ii;if(seen[b])continue;
      if(!clear(-125+ii/2,-145+jj/2))continue;seen[b]=1;q.push(b);
    }
  }
  assert.ok(q.length/4>50000,'walkable clear area '+q.length/4);
  for(const [i,s] of Heng.plan.stations.entries())assert.ok(seen[at(s.x,s.z)],s.name+' unreachable on foot');
  let ringSeen=0,ringTotal=0;
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60,x=lake.x+Math.cos(a)*lake.rx*.975,z=lake.z+Math.sin(a)*lake.rz*.975;
    // sample the centre line and both trail edges (the 2.4 m wide ring footpath)
    for(const k of [.965,.975,.985]){
      const xx=lake.x+Math.cos(a)*lake.rx*k,zz=lake.z+Math.sin(a)*lake.rz*k;
      ringTotal++;if(seen[at(xx,zz)])ringSeen++;
    }
  }
  assert.ok(ringSeen>=ringTotal*.95,'ring is not continuously reachable: '+ringSeen+'/'+ringTotal);
  assert.ok(seen[at(-12,91.5)],'pier end unreachable on foot');
}

// 6. Lake life: fish schools, lily pads, a diving kingfisher and a wading egret.
assert.ok(land.lakeLife.fish.length>=50,'fish schools missing');
assert.equal(land.lakeLife.pads.length,58);
assert.equal(land.lakeLife.fishers.length,2);
assert.equal(land.lakeLife.fishers.map(f=>f.id).join(','),'0,6');
for(const f of land.lakeLife.fish)for(const t of [0,2.5,5,7.5]){
  const a=f.a+t*f.w,x=f.cx+Math.cos(a)*f.r,z=f.cz+Math.sin(a)*f.r*f.flat;
  assert.ok(Heng.lakeD(x,z)<.96,'fish leaves the lake');
}
for(const f of land.lakeLife.fishers){
  assert.ok(Heng.lakeD(f.perch[0],f.perch[2])>0&&Heng.lakeD(f.perch[0],f.perch[2])<1.15,'fisher perch is not beside the lake');
  assert.ok(Heng.lakeD(f.dive[0],f.dive[2])<.94,'fisher dive is not over water');
}
let fishMesh=null,padMesh=null;
scene.traverse(o=>{
  if(o.isInstancedMesh){if(o.count===land.lakeLife.fish.length)fishMesh=o;if(o.count===land.lakeLife.pads.length)padMesh=o}
});
assert.ok(fishMesh&&padMesh,'lake life meshes are not in the scene');
// Stakes for the kingfisher/cormorants and pier planks are real geometry.
let stakes=0;
scene.traverse(o=>{if(o.isMesh&&o.geometry?.type==='CylinderGeometry'&&o.geometry.parameters.height===2.4)stakes++});
assert.ok(stakes>=6,'lake stakes missing');
assert.ok(land.obstacles.some(o=>o.x<-90)&&land.obstacles.some(o=>o.z>120),'new outer areas have no vegetation blockers');

// 7. Wildlife anchors reach the new areas (fish-eating birds can use the lake).
const birdSpots={
  kingfisher:Heng.birds(0),egret:Heng.birds(6),heron:Heng.birds(15),cormorant:Heng.birds(26),duck:Heng.birds(7)
};
assert.ok(birdSpots.kingfisher.some(p=>p[2]>85&&p[2]<135&&p[0]>-60&&p[0]<35),'no kingfisher perch at the lake');
assert.ok(birdSpots.cormorant.some(p=>p[2]>85&&p[2]<135),'no cormorant stake at the lake');
assert.ok(birdSpots.duck.some(p=>p[2]>85&&p[2]<135&&p[1]===5.73),'no duck pool at the lake');
assert.ok(birdSpots.egret.some(p=>p[2]>70&&p[1]>5.5),'no lake shore perch for egrets/herons');
assert.ok(Heng.spots.length>100&&Heng.spots.every(p=>p.every(Number.isFinite)),'spots list is broken');
// The old station anchors still exist too.
assert.ok(birdSpots.kingfisher.some(p=>p[2]<-10&&p[2]>-70),'old river posts lost');

// 8. Chart draws all 13 station dots and the enlarged lake without throwing.
{
  let arcs=0,ellipses=0;
  const g={beginPath(){},lineTo(){},fill(){},stroke(){},ellipse(){ellipses++},fillRect(){},strokeRect(){},setLineDash(){},arc(){arcs++}};
  Heng.chart({g,line(){},route(){},samples:(a,b,f)=>Array.from({length:b-a+1},(_,i)=>f(a+i)),px:x=>(x+153.2)*2.35,pz:z=>(z+150.7)*2.35});
  assert.equal(arcs,13,'chart station dots');
  assert.equal(ellipses,1,'chart lake');
}
land.dispose();
console.log('PASS big Heng: '+area.toFixed(0)+' m² ('+ratio.toFixed(2)+'×), 13 stations, ring lake, pier, fish/fishers');
