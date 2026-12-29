// 横排头: the 淠河 opens out towards a 500 m weir and runs from the river bridge
// (z≈-990) through a wide mouth into 丰源湖; the 淠河总干渠 leaves a five-bay
// 进水闸 on the east bank and is crossed by 思源桥 / 清渠桥 / 湖东桥; 九公寨 is a
// walkable hill with a trail and 翠微亭. The lower canal parallels the
// weir tailwater. Real terrain, collision and scene geometry without WebGL.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['patina','groundcover','fishing','lowlands','heng'].map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const hengContext={THREE:T,document,atob,matchMedia:()=>({matches:false}),Math,setTimeout,Trail:{water:-.27}};
const Heng=vm.runInNewContext(sources.replace('return {plan,chart,',
  'return {hamlets,cottage,fields,paths:[EAST_CANAL,EAST_LOW,HILL_LOOP,HILL_SPUR,...NORTH_CONN,...SOUTH_CONN],plan,chart,')+'\nHeng',hengContext);
const scene=new T.Scene(),land=Heng.create(scene,images);scene.updateMatrixWorld(true);
// Check the actual sign faces, not the separate map pins. These used to
// stay at the old ground level when the intake and bridge landings rose.
for(const name of ['溢流坝','淠河总干渠','思源桥','清渠桥','湖东桥','望河台','九公寨','丰源湖南堤']){
  const signs=[];
  scene.traverse(o=>{if(o.name==='横排头 · '+name)signs.push(o)});
  assert.equal(signs.length,name==='九公寨'?2:1,'missing sign '+name);
  for(const sign of signs){
    const {x,y,z}=sign.getWorldPosition(new T.Vector3()),clearance=y-Heng.floor(x,z);
    assert.ok(clearance>.8&&clearance<1.85,name+' at '+clearance+' m');
  }
}
// The 2.0 shoreline formula (before the river was widened) for before/after checks.
const oldBank=z=>z<7?19.7+Math.sin(z*.16)*1.2+Math.cos(z*.27)*.62:z<=22?21:21+Math.min(10,(z-22)*.42)+2*Math.sin((z-22)*.19);

// 1. Area: 2 m grid sample over the enlarged bounds (1,075 m × 1,336 m).
const oldArea=59940;
let area=0;
for(let x=Heng.bounds.x0+2;x<Heng.bounds.x1;x+=2)for(let z=Heng.bounds.z0+2;z<Heng.bounds.z1;z+=2)if(Heng.walkable(x,z))area+=4;
const ratio=area/oldArea;
// The widened canal and spillway replace former dry land.
assert.ok(area>=730000&&area<=740000,'walkable area '+area+' (was '+oldArea+')');
for(const z of [-86,-75,-60]){
  const c=Heng.outlet(z);
  for(const sign of [-1,1]){
    assert.ok(Heng.waterDist(c+sign*13.95,z)<0&&Heng.waterDist(c+sign*14.05,z)>0,'28 m open water at '+z);
  }
}
assert.deepEqual([Heng.bounds.x0,Heng.bounds.x1,Heng.bounds.z0,Heng.bounds.z1],[-675,400,-1060,276]);
assert.ok(Heng.walkable(124,0)&&Heng.walkable(-521,0)&&Heng.walkable(-481,-190)&&Heng.walkable(174,-170)&&Heng.walkable(-100,140)&&Heng.walkable(120,140),'outer land is walkable');
assert.ok(!Heng.walkable(0,-170)&&!Heng.walkable(0,-100)&&!Heng.walkable(0,60),'river centre stays water');

// Through-flow from the headpond to the downstream braid and under the river bridge.
for(let z=-1058;z<=274;z+=2){
  for(const x of [-327,-191]){
    if(z>=-5&&z<25)continue;
    assert.ok(Heng.reachD(x,z)<0&&Heng.floor(x,z)<Heng.waterAt(x,z)||Heng.crossing(x,z),'dry break at '+[x,z]);
    if(!Heng.crossing(x,z))assert.ok(!Heng.walkable(x,z));
  }
}
assert.ok(Heng.half(Heng.crossZ)>30&&Heng.half(-80)<18);
function checkBridges(clear){
  for(const [line,expected] of [[Heng.survey.canalBridge,122],[Heng.survey.riverBridge,583]]){
    const [a,b]=line[0],[u,v]=line.at(-1),len=Math.hypot(u-a,v-b);
    assert.ok(Math.abs(len-expected)<1);
    for(let t=0;t<=len;t+=.25){
      const x=a+(u-a)*t/len,z=b+(v-b)*t/len;
      assert.ok(clear(x,z)&&Math.abs(Heng.floor(x,z)-Heng.crest)<.01,'broken bridge '+[x,z]);
    }
  }
  assert.ok(!clear(-220,Heng.crossZ),'no phantom shortcut over the floodplain');
}
checkBridges(Heng.walkable);

// 2. The main 淠河: noticeably wider and longer.
const width=z=>Heng.westBank(z)+Heng.bank(z);
for(const z of [-60,-48,-34,-15,0,20,40,60,68]){
  assert.ok(Heng.bank(z)>=oldBank(z)*1.28,'river not widened at z='+z+' ('+Heng.bank(z).toFixed(1)+' vs '+oldBank(z).toFixed(1)+')');
}
let wsum=0,wn=0;for(let z=-60;z<=66;z+=2){wsum+=width(z)/(2*oldBank(z));wn++}
const widen=wsum/wn;
assert.ok(widen>7&&widen<10,'mean widening ratio '+widen.toFixed(2));
assert.ok(width(-48)>=62&&width(0)>=66&&width(20)>=66&&width(60)>=80,'key river widths '+[-48,0,20,60].map(z=>width(z).toFixed(0)).join('/'));
assert.equal(width(20),535);
assert.equal(Heng.mainFace.width,500);
assert.equal(width(20),Heng.spill.width);
assert.equal(Heng.bank(20)-Heng.spill.width/2,Heng.spill.x);
assert.ok(width(60)>80&&width(60)<width(20),'wide pool tapers towards lake');
assert.equal(Heng.tower.tiers,7);
const pagoda=scene.getObjectByName('清源楼');
assert.ok(pagoda&&land.occluders.includes(pagoda)&&pagoda.position.z>65);
// Test the actual gallery, including off-centre fasteners. A plaque
// aligned to the axes instead of the angled wall floats at one end.
for(const title of ['横排头水利枢纽','进水闸','清源楼','淠史杭工程展览馆','望湖阁','观湖亭']){
  const sign=scene.getObjectByName('横排头 · '+title);
  const {width,height,depth}=sign.geometry.parameters;
  assert.ok(depth>0&&depth<.25,title+' thickness');
  const normal=sign.getWorldDirection(new T.Vector3()).negate();
  for(const edge of [-1,1]){
    const x=edge*width*.38;
    const start=sign.localToWorld(new T.Vector3(x,0,-depth/2+.04));
    const back=new T.Raycaster(start,normal,0,.08);
    assert.ok(back.intersectObjects(land.occluders.filter(o=>o!==sign),false).length,title+' backing at '+edge);
    const rim=sign.localToWorld(new T.Vector3(x,height*.43,depth/2+.32));
    const front=new T.Raycaster(rim,normal,0,.34);
    assert.equal(front.intersectObjects(land.occluders,false)[0]?.object.name,sign.name,title+' exposed rim at '+edge);
  }
}
const {position,uv}=pagoda.geometry.attributes;
assert.equal(uv.count,position.count);
assert.ok(uv.array.every(f=>f>0&&f<1),'tower atlas bounds');
const size=new T.Box3().setFromObject(pagoda);
assert.ok(Math.abs(size.max.y-Heng.tower.y-30)<.02);
assert.ok(Heng.tower.x>Heng.canalC(76)+Heng.canalW(76));
assert.ok(Heng.bounds.z0<=-180&&Heng.bounds.z1>=150,'bounds do not cover the longer reach');
// The old shoreline near the old stations is now river bed, not land.
for(const [x,z] of [[24,-15],[-35,49],[-23,-34],[0,60],[0,-140]])assert.ok(!Heng.walkable(x,z)&&Heng.floor(x,z)<5.7,'old shoreline still land at '+x+','+z);
// Continuous water from the north edge to the dam, and through the mouth into the lake.
for(const z of [-176,-150,-120,-90,-70,-50,-30,-10,5,16,40,55,64,67])assert.ok(!Heng.walkable(0,z)&&Heng.floor(0,z)<5.75,'river broken at z='+z);
for(const z of [70,74,77])assert.ok(Heng.floor(Heng.mouthC(z),z)<5.75&&!Heng.walkable(Heng.mouthC(z),z),'mouth is not water at z='+z);
assert.ok(Heng.floor(-20,83)<5.7&&!Heng.walkable(-20,83),"mouth does not reach 丰源湖");
assert.ok(Heng.floor(-12,108)<5.5&&!Heng.walkable(-12,108),'lake centre is water');
// Former memorial and both crossings now lie in a single floodplain.
// Bars support bird feet, but never create walkable or rideable islands.
for(let z=-575;z<=-54;z+=3)for(let x=-325;x<=10;x+=3){
  assert.ok(!Heng.walkable(x,z)&&!Heng.deckAt(x,z)&&Heng.floor(x,z)<Heng.waterAt(x,z),'land across the reach '+[x,z]);
}
assert.ok(!land.obstacles.some(o=>o.x<0&&o.x> -130&&o.z< -58&&o.z> -180),'leftover trees or masonry');
assert.ok(!Heng.plan.stations.some(p=>/纪念园|淠河木桥|北湾栈桥/.test(p.name)));
// Both toe walls stop the camera at the visible lip and leave the bank open.
for(const s of [-1,1]){
  const bankX=(x,z)=>s>0?x:-x-Heng.westBank(z)+Heng.bank(z);
  assert.ok(Heng.floor(bankX(37,-15),-15)>=1&&Heng.walkable(bankX(34.36,-15),-15)&&!Heng.walkable(bankX(34.34,-15),-15));
  for(let z=-23;z<=-7;z+=.1){
    assert.ok(Heng.walkable(bankX(37,z),z));
    assert.ok(!land.obstacles.some(o=>Math.hypot(o.x-bankX(37,z),o.z-z)<o.r+.24),'towpath '+z);
  }
  assert.ok(!Heng.walkable(bankX(41,11),11)&&Heng.walkable(bankX(41.6,11),11),'wing footprint');
}
const soil=scene.children.find(m=>m.geometry?.type==='PlaneGeometry'&&m.geometry.attributes.color);
for(const [x,z] of [[39,-14],[37.41,-46],[-8,134.3],[56,-49],[49,36.5],[-112,129]]){
  const probe=new T.Raycaster(new T.Vector3(x,80,z),new T.Vector3(0,-1,0));
  const hit=probe.intersectObject(soil)[0];
  assert(hit&&Math.abs(land.terrainAt(x,z)-hit.point.y)<.002,'河岸落脚错位 '+[x,z]);
}
const timber=scene.children.filter(m=>m.isInstancedMesh&&m.geometry.type==='BoxGeometry');
const down=new T.Vector3(0,-1,0);
// The east-bank terrace used to end in the middle of a row of houses.
// Check the visible ground at the downhill corners, not just floor().
for(const [x,z] of [[118,-16],[124,-25],[130,-34],[129,-43],[129,-52],[127,-62],[123,-74],[128,-85]]){
  for(const dx of [-3,3])for(const dz of [-2,2]){
    const hit=new T.Raycaster(new T.Vector3(x+dx,10,z+dz),down).intersectObject(soil)[0];
    assert.ok(hit&&Math.abs(hit.point.y-Heng.floor(x,z))<.1,'unsupported home '+[x,z,dx,dz]);
  }
}
{
  const labels=scene.getObjectByName('东岸村口 · 搪瓷门牌');
  const {position,uv}=labels.geometry.attributes;
  assert.equal(position.count,12);
  assert.ok(uv.array.every(q=>q>0&&q<1));
  const bands=new Set();
  for(let i=0;i<position.count;i+=4){
    bands.add(uv.getY(i));
    const p=j=>new T.Vector3().fromBufferAttribute(position,i+j);
    const centre=p(0).lerp(p(2),.5);
    assert.ok(Math.abs(centre.y-Heng.floor(centre.x,centre.z)-1.795)<.01);
    const ray=new T.Raycaster(centre.clone().add(new T.Vector3(1,0,0)),new T.Vector3(-1,0,0));
    assert.ok(ray.intersectObject(labels).length,'missing outward face '+i);
    assert.ok(Math.abs(ray.intersectObjects(timber)[0]?.distance-1.002)<.001,'exposed or detached number '+i);
  }
  assert.equal(bands.size,3);
}
// The original museum stairs faced into the plinth. Follow the central
// aisle and compare collision height with the actual individual treads.
{
  let last=Heng.floor(58,-120),rises=0;
  for(let i=0;i<=30;i++){
    const z=-123.13-.09*i,x=58.28,h=Heng.floor(x,z);
    const ray=new T.Raycaster(new T.Vector3(x,1.4,z),down);
    assert.ok(Heng.walkable(x,z)&&Math.abs(ray.intersectObjects(timber)[0]?.point.y-h)<.002,'museum paving '+z);
    assert.ok(ray.intersectObject(soil)[0]?.point.y<h-.02,'earth through landing '+z);
    assert.ok(h>=last&&h-last<.15);
    if(h>last)rises++;
    last=h;
  }
  assert.equal(rises,4);
  assert.ok(!Heng.walkable(58,-126.7),'closed doors');
  for(const x of [45,51,55,61,68,71])for(const z of [-110.5,-112.5,-119,-123.5,-125,-140]){
    const surface=new T.Raycaster(new T.Vector3(x,10,z),down).intersectObject(soil)[0];
    assert.ok(surface&&surface.point.y<Heng.floor(x,z)-.002,'soil over forecourt '+[x,z]);
  }
}
// The north grid follows the floodplain. Its junction with the south
// grid must not expose lake water through the dry ground at the hide.
for(let z=-199;z<=-181;z+=1.5)for(let x=-484;x< -465;x+=2){
  if(Heng.waterDist(x,z)<2.5)continue;
  const hit=new T.Raycaster(new T.Vector3(x,20,z),down).intersectObject(soil)[0];
  assert(hit&&hit.point.y>Heng.waterAt(x,z),'淠河西滩地形裂缝 '+[x,z]);
}
// Sample the actual coarse triangles. A high vertex outside the boundary
// used to lift the entire western plain through the village roofs.
{
  const trees=land.obstacles.filter(o=>o.crown);
  assert.ok(trees.filter(o=>o.x< -500).length>500&&trees.filter(o=>o.x>281).length>650);
  const belt=land.obstacles.filter(o=>(o.crown||o.bark)&&o.z> -660&&o.z<16);
  assert.ok(belt.every(o=>Math.abs(o.x-Heng.spine(o.z))>4.15),'tree in west sidewalk');
  const east=belt.filter(o=>o.z> -300&&o.z< -10&&o.x>Heng.outlet(o.z));
  const setback=o=>Math.abs(o.x-Heng.outlet(o.z)-Heng.half(o.z)-5.5);
  assert.ok(east.every(o=>setback(o)>1.5),'trunk in footway');
  assert.ok(east.filter(o=>setback(o)<12).length>=60,'lost canal tree belt');
  assert.ok(Heng.hamlets.length>=10&&Heng.fields.length>=175);
  for(const [x,z] of Heng.hamlets){
    assert.ok(Heng.walkable(x,z)&&!land.obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+.5));
    for(const s of [-1,1])for(const t of [-1,1]){
      const [u,v]=Heng.cottage(x,z,s,t),y=Heng.floor(u,v);
      const ray=new T.Raycaster(new T.Vector3(u,80,v),down);
      assert.ok(Math.abs(ray.intersectObject(soil)[0].point.y-y)<.4,'ground under house '+[u,v]);
      assert.ok(ray.intersectObjects(timber)[0]?.point.y>y+3,'roof at '+[u,v]);
      assert.ok(land.obstacles.some(o=>Math.hypot(o.x-u,o.z-v)<3&&o.r>1),'house collision '+[u,v]);
    }
  }
  // Even when crouched, the eye should stay above the eastern slope.
  for(let z=-585;z<260;z+=28)for(let x=280;x<=400;x+=13){
    if(!Heng.walkable(x,z))continue;
    const ray=new T.Raycaster(new T.Vector3(x,80,z),down);
    assert.ok(ray.intersectObject(soil)[0].point.y<Heng.floor(x,z)+.9,'raised terrain '+[x,z]);
  }
  for(const line of [Heng.survey.east,Heng.survey.levee])for(let i=1;i<line.length;i++){
    const [x,z]=line[i-1],[u,v]=line[i];
    for(let j=0;j<12;j++){
      const a=x+(u-x)*j/12,b=z+(v-z)*j/12;
      const ray=new T.Raycaster(new T.Vector3(a,80,b),down);
      assert.ok(ray.intersectObject(soil)[0].point.y<=Heng.floor(a,b)+.04,'soil over road '+[a,b]);
    }
  }
}
for(const [x,z] of [[0,-112],[0,-164],[-52,-101.2],[-52,-86.5],[-52,-100]]){
  const ray=new T.Raycaster(new T.Vector3(x,15,z),down,0,15.27);
  assert.equal(ray.intersectObjects(timber).length,0,'bridge or plaza above water '+[x,z]);
  assert.equal(ray.intersectObject(soil).length,0,'dry terrain at '+[x,z]);
}
// The lamp bases are on the rails, outside the collision band. The old
// floor lookup put the lights partly under the boards or in the river.
const poles=scene.children.filter(m=>m.isInstancedMesh&&m.geometry.type==='CylinderGeometry');
for(const z of [-92,-108]){
  const x=35.1,y=Heng.floor(x,z);
  const seat=new T.Raycaster(new T.Vector3(x,y+1.2,z),down).intersectObjects(timber)[0];
  assert.ok(Math.abs(seat?.point.y-y-.499)<.002,'levee seat at twice ground height '+z);
}
for(const [x,z,deck,h] of [[16,16.2,20,2.6],[16,23.8,20,2.6],[35,-82,-82,2.5],[35,-97,-97,2.5],[35,-111,-111,2.5]]){
  const y=Heng.floor(x,deck)+h;
  const pole=new T.Raycaster(new T.Vector3(x,y+.1,z),down,0,.2).intersectObjects(poles)[0];
  assert.ok(pole&&Math.abs(pole.point.y-y)<.002,'lamp off deck '+[x,z]);
}
for(const [x,z] of [[-12,89.13],[-12,82.72],[-20,81.2],[60,50],[60,72],[60,104]]){
  const top=Heng.floor(x,z),ray=new T.Raycaster(new T.Vector3(x,top+.25,z),down);
  const ground=ray.intersectObject(soil)[0],deck=ray.intersectObjects(timber)[0];
  assert.ok(ground&&ground.point.y<top-.045,'terrain at deck height '+[x,z]);
  assert.ok(deck&&Math.abs(deck.point.y-top)<.002,'misaligned boards '+[x,z]);
}
for(const [x0,x1,z] of [[43,67,33.5],[48,71,50],[48,71,72],[48,71,104],[-29,5,81.2]]){
  for(let x=x0;x<x1;x+=.08)assert.ok(Math.abs(Heng.floor(x,z)-Heng.floor(x+.08,z))<.06,'lip '+[x,z]);
}
assert.ok(Heng.walkable(-12,82.67)&&!Heng.walkable(-14,82.67),'T-junction');
for(const x of [-27.5,4.5]){
  const y=Heng.floor(x,138.4);
  const seat=new T.Raycaster(new T.Vector3(x,y+1,138.4),down,0,1).intersectObjects(timber)[0];
  assert.ok(seat&&Math.abs(seat.point.y-y-.505)<.01,'detached bench '+x);
}

// The signpost sits on the rail outside the walking line, not on
// the submerged river bed returned by floor() on the far side of it.
{
  const {x,y,z}=scene.getObjectByName('横排头 · 丰源湖栈桥').position;
  assert.ok(!Heng.walkable(x,z)&&Math.abs(y-Heng.floor(x,81.2)-1.51)<.002);
  const deck=new T.Raycaster(new T.Vector3(x,y-1.3,z+.14),down,0,.25).intersectObjects(timber)[0];
  assert.ok(Math.abs(deck?.point.y+1.51-y)<.002,'pier sign is not above deck');
}
// Check both shores of the inlet. At the eastern landing the bank
// used to drop 79 cm below the walking surface just outside the deck.
for(const x of [-27.51,3.51,-27.89,3.89])for(const z of [80.1,81.2,82.3]){
  const y=Heng.floor(x,z),ray=new T.Raycaster(new T.Vector3(x,y+.3,z),down,0,1);
  const surface=ray.intersectObjects([soil,...timber])[0];
  assert.ok(surface&&Math.abs(surface.point.y-y)<.045,'gap at bridgehead '+[x,z]);
}
for(const z of [135.3,135.61,136.26,137.53]){
  const y=Heng.floor(-12,z);
  const surface=new T.Raycaster(new T.Vector3(-12,y+.4,z),down).intersectObject(soil)[0];
  assert.ok(Math.abs(surface.point.y-y)<.14,'南堤 above the bank '+z);
}
// Walk every entrance, through the cross aisle and out the other side.
// Sample the same 40 cm grade window as ParkRoute, including the turns
// at which two too-short stair treads would be treated as one cliff.
const pavilion=scene.getObjectByName('望湖阁');
assert.ok(land.occluders.includes(pavilion)&&pavilion.geometry.attributes.uv.array.every(v=>v>0&&v<1));
for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
  let last=Heng.floor(22,137.8),steps=0;
  for(let i=0;i<=88;i++){
    const x=22+u*i*.043,z=137.8+v*i*.043,y=Heng.floor(x,z);
    assert.ok(Heng.walkable(x,z)&&!land.obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+.24),'blocked pavilion bay '+[x,z]);
    assert.ok(Math.abs(Heng.floor(x+.2*u,z+.2*v)-Heng.floor(x-.2*u,z-.2*v))<.4*.72,'step too high '+[x,z]);
    if(y<last-.1)steps++;
    last=y;
    if(y>7.16&&i%4===0){
      const hit=new T.Raycaster(new T.Vector3(x,y+.28,z),down,0,.4).intersectObjects(timber)[0];
      assert.ok(Math.abs(hit?.point.y-y)<.002,'visible landing height '+[x,z]);
    }
  }
  assert.equal(steps,3,'stone steps on each side');
  const eave=new T.Raycaster(new T.Vector3(22+u*3,18,137.8+v*3),down).intersectObject(pavilion)[0];
  assert.ok(eave&&eave.point.y>11.2,'roof overhang');
}

// Longitudinal walking lines must cross the dry ends of all three
// bridges. Water-side guardrails and gate pillars remain solid.
for(const path of Heng.paths)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],n=Math.ceil(Math.hypot(x-u,z-v)/.1);
  let y=Heng.floor(x,z);
  for(let j=0;j<=n;j++){
    const a=x+(u-x)*j/n,b=z+(v-z)*j/n,h=Heng.floor(a,b);
    assert.ok(Heng.walkable(a,b)&&!land.obstacles.some(o=>(o.x-a)**2+(o.z-b)**2<(o.r+.24)**2),'blocked path '+[a,b]);
    assert.ok(Math.abs(h-y)<.12,'abrupt approach '+[a,b]);
    y=h;
  }
}
for(const z of [50,72,104])for(const side of [-1,1]){
  assert.ok(!Heng.walkable(60,z+side*1.36)&&!Heng.walkable(66,z+side*1.36),'unprotected canal crossing');
}
assert.ok(!Heng.walkable(55,32.42)&&!Heng.walkable(55,34.58));
// 3. Keep the 19 station IDs stable and move flooded stops onto dry banks.
const stationNames=['听瀑滩','横排头大坝','分流闸','丰源湖','西岸人家','白鹭洲','芦苇浅湾','东岸村口'];
const keepPos={2:[28,20],4:[-509,-21],6:[21,-280],7:[51,-44],8:[-12,86.5],9:[-12,135.3],10:[38,-104],11:[-481,-190],12:[58,-111.5]};
assert.equal(Heng.plan.stations.length,19);
assert.equal(Heng.plan.stations.slice(0,8).map(s=>s.name).join(','),stationNames.join(','));
assert.equal(Heng.plan.stations.slice(13,18).map(s=>s.name).join(','),'总干渠进水闸,思源桥,九公寨,东侧牌坊,景区入口');
for(const [i,[x,z]] of Object.entries(keepPos))assert.deepEqual([Heng.plan.stations[i].x,Heng.plan.stations[i].z],[x,z],Heng.plan.stations[i].name+' moved unexpectedly');
assert.deepEqual([Heng.plan.stations[0].x,Heng.plan.stations[0].z],[37,-15]);
assert.deepEqual([Heng.plan.stations[1].x,Heng.plan.stations[1].z],[7.2,17.6]);
assert.deepEqual([Heng.plan.stations[3].x,Heng.plan.stations[3].z],[-118,124]);
assert.deepEqual([Heng.plan.stations[5].x,Heng.plan.stations[5].z],[36,-177]);
for(const [i,s] of Heng.plan.stations.entries()){
  assert.ok(Heng.walkable(s.x,s.z)&&Number.isFinite(Heng.floor(s.x,s.z)),s.name+' is not reachable');
  assert.ok(typeof s.yaw==='number'&&typeof s.pitch==='number'&&s.day.length>6,s.name+' needs yaw/pitch/help');
  assert.ok(Array.isArray(s.offset)&&s.offset.length===2,s.name+' needs a map label offset');
  assert.ok(!land.obstacles.some(o=>Math.hypot(o.x-s.x,o.z-s.z)<o.r+.24),s.name+' blocked by an obstacle');
}
assert.ok(Heng.walkable(30,20)&&Heng.walkable(34,20),'intake bridge');
const sheet=scene.getObjectByName('主坝 · 常流溢洪面');
assert.ok(sheet);
const solidDecks=land.occluders.filter(m=>m.isInstancedMesh&&m.geometry.type==='BoxGeometry');
for(const x of [-494,-392,-256,-198,-142,-78,-50,-21.5,3]){
  assert.ok(!new T.Raycaster(new T.Vector3(x,12,20),down,0,6.26).intersectObjects(solidDecks).length,'no deck above the weir');
  for(let z=9;z<=23;z+=.5){
    assert.ok(!Heng.walkable(x,z),'no passage across the spillway');
    if(z>=19.5||z===9)continue;
    const y=Heng.waterAt(x,z);
    assert.ok(y>Heng.waterAt(x,z-.5)&&Heng.floor(x,z)<y,'water flows downhill');
    const hit=new T.Raycaster(new T.Vector3(x,10,z),down).intersectObject(sheet)[0];
    assert.ok(hit&&Math.abs(hit.point.y-y)<.02,'rendered water and physics agree at '+[x,z]);
  }
}

// Across the inner sluice, compare actual coping heights, not just the
// terrain function. Check the turn for soil protruding through the wall.
const bankMesh=scene.getObjectByName('小坝 · 分水堤与乱石滩');
const capY=(x,z)=>new T.Raycaster(new T.Vector3(x,9,z),down,0,8).intersectObject(bankMesh)[0]?.point.y;
for(let z=-4;z<16;z+=.5){
  const i=Heng.island.findIndex(a=>a[0]>z),a=Heng.island[i-1],b=Heng.island[i];
  const x=a[2]+(b[2]-a[2])*(z-a[0])/(b[0]-a[0]);
  const edge=Heng.bank(z),left=capY(edge,z);
  assert.ok(Math.abs(left-capY(x-.14,z))<.002,'uneven sluice banks at '+z);
  assert.ok(Math.abs(left-Heng.floor(edge+.72,z)-.08)<.002,'bank path at '+z);
  const hit=new T.Raycaster(new T.Vector3(edge-.4,9,z),down).intersectObject(soil)[0];
  assert.ok(hit.point.y<-.27,'exposed ground at '+z);
}
assert.ok(Math.abs(capY(Heng.bank(Heng.sill.toe),Heng.sill.toe)-Heng.island[0][3])<.002);
assert.ok(Heng.floor(37,-15)>3&&Heng.floor(37,-15)<Heng.crest);

// From west to east: main spillway, divider, flushing channel and canal.
// The inner sill spans the outlet only. Keep a continuous ridge on the
// reservoir side, including a walkable gap between the road railings.
assert.equal(Heng.mainFace.x+Heng.mainFace.width/2,Heng.island.at(-1)[1]);
assert.equal(Heng.island.at(-1)[2],24);
assert.equal(Heng.island[0][2],Heng.sill.left);
assert.ok(Heng.waterAt(25,13)>Heng.waterAt(25,4)&&Heng.waterAt(25,4)>Heng.waterAt(25,-6));
assert.equal(Heng.waterAt(-14,4),Heng.waterAt(-14,-6));
assert.equal(Heng.plan.stations[18].name,'分流堤凉亭');
const apronMesh=scene.getObjectByName('小坝 · 分水堤与乱石滩');
for(let z=23.5;z<=38;z+=.1){
  assert.ok(Heng.walkable(14,z)&&Math.abs(Heng.floor(14,z)-Heng.floor(14,z-.1))<.022);
  if(z<24.05)continue;
  const y=Heng.floor(14,z);
  const hit=new T.Raycaster(new T.Vector3(14,y+.23,z),down,0,.4).intersectObject(apronMesh)[0];
  assert.ok(hit&&Math.abs(hit.point.y-y)<.028,'ramp contact at '+z);
}
assert.ok(!Heng.walkable(12.5,23.8)&&!Heng.walkable(15.64,37)&&!Heng.walkable(14,40));

// 4. 总干渠: own water, 5-bay 进水闸 deck and three small bridges across.
for(const z of [38,46,60,66,80,96,110,120,136,146]){
  const c=Heng.canalC(z);
  assert.ok(!Heng.walkable(c,z)&&!Heng.walkable(c+Heng.canalW(z)-1,z)&&!Heng.walkable(c-Heng.canalW(z)+1,z),'canal is not water at z='+z);
  assert.ok(Heng.floor(c,z)<5.0,'canal is not carved at z='+z);
  assert.ok(Heng.walkable(c+Heng.canalW(z)+.6,z)&&Heng.walkable(c-Heng.canalW(z)-.6,z),'canal bank missing at z='+z);
}
// 进水闸 deck (five bays, x 44.8..66.2) is walkable across the channel.
assert.ok(Heng.atGate(55,33.5)&&Heng.walkable(55,33.5)&&Math.abs(Heng.floor(55,33.5)-6.6)<.01,'进水闸 deck');
for(let x=44.9;x<=66.1;x+=.5)assert.ok(Heng.walkable(x,33.5),'进水闸 deck broken at '+x);
assert.ok(Heng.walkable(43,33.5)&&Heng.walkable(67,33.5),'进水闸 does not meet both banks');
// The three canal bridges: dry on both sides and walkable all the way across.
const bridges=[[50,Heng.cuiBridgeAt],[72,Heng.qingBridgeAt],[104,Heng.huBridgeAt]];
for(const [z,fn] of bridges){
  assert.ok(fn(59.5,z),'bridge deck missing at z='+z);
  for(let x=48.2;x<=71;x+=.4){assert.ok(Heng.walkable(x,z),'bridge '+z+' broken at '+x);}
  assert.equal(Heng.floor(59.5,z),6.45,'bridge deck height '+z);
  assert.ok(Heng.walkable(Heng.canalC(z)-Heng.canalW(z)-1.6,z)&&Heng.walkable(Heng.canalC(z)+Heng.canalW(z)+1.6,z),'bridge '+z+' banks');
}
// Every other point of the canal (away from the deck / bridges) is unwalkable.
for(const z of [44,55,60,66,80,88,96,115,130])assert.ok(!Heng.walkable(Heng.canalC(z),z),"canal centre walkable at "+z);

// 5. 九公寨: a real hill with a trail, a lookout and a pavilion at the top.
assert.ok(Heng.hillH(97,47)>8.4,'hill summit height');
assert.ok(Heng.floor(97,47)>14.4&&Heng.walkable(97,47),'hill top floor');
assert.ok(Heng.hillH(97,47)>Heng.hillH(84,58)&&Heng.hillH(84,58)>Heng.hillH(70,50),'hill rises smoothly');
for(const z of [23,71])assert.ok(Heng.hillH(97,z)<.05,"hill leaks to z="+z);
assert.ok(Heng.hillH(97,30)>1&&Heng.hillH(97,64)>1,"hill footprint too small");
for(const [x,z] of [[76,53.5],[84,58],[94,61],[104,58],[109,50],[107,41],[100,35],[90,34],[82,39],[80,46],[91,52],[95,49]]){
  assert.ok(Heng.walkable(x,z)&&Heng.road(x,z)<2.2,'hill trail missing at '+x+','+z);
}
for(const [x,z] of [[86,58],[98,34],[105,52],[82,41]])assert.ok(Heng.hillH(x,z)>.8,'hill interior');
const hillTrees=land.obstacles.filter(o=>o.bark&&Heng.hillH(o.x,o.z)>.2).length;
assert.ok(hillTrees>=14,'hill is not forested: '+hillTrees+' trees');
// summit pavilion (4 posts around 97,47) and its floor are there.
assert.ok(land.obstacles.filter(o=>Math.hypot(o.x-97,o.z-47)<3.6&&o.r>=.12).length>=4,'翠微亭 pavilion posts missing');
assert.ok(land.obstacles.some(o=>Math.hypot(o.x-72.4,o.z-49.4)<1.5),'九公寨 stele is missing');

// 6. 丰源湖: deep centre, a continuous dry ring, the longer inlet bridge and pier.
const lake=Heng.lake;
assert.ok(Heng.lakeD(lake.x,lake.z)<.01&&Heng.floor(lake.x,lake.z)<5.5&&!Heng.walkable(lake.x,lake.z),'lake centre is water');
let ringBad=0,ringTrail=0;
for(let i=0;i<120;i++){
  const a=i*Math.PI/60,[x,z]=lake.point(a,.975);
  if(!Heng.walkable(x,z)||Heng.floor(x,z)<5.72)ringBad++;
  if(Heng.lakeRing(x,z)<1.5&&Heng.road(x,z)<1.9)ringTrail++;
}
assert.equal(ringBad,0,'ring footpath blocked');
assert.equal(ringTrail,120,'ring is not a footpath');
// inlet bridge carries the ring across the wider river mouth (x -27.5..3.5 at z=81.2)
assert.ok(Heng.walkable(-12,81.2)&&Heng.inletBridgeAt(-20,81.2)&&Heng.inletBridgeAt(0,81.2),'inlet bridge missing');
for(let x=-27;x<=3;x+=.5)assert.ok(Heng.walkable(x,81.2),'inlet bridge broken at '+x);
assert.ok(Heng.walkable(-29,81.2)&&Heng.walkable(5,81.2),'inlet bridge does not meet the ring');
for(const z of [84,86.5,90,93.5])assert.equal(Heng.floor(-12,z),6.45,'pier deck height');
assert.ok(Heng.pierAt(-12,86.5)&&Heng.walkable(-12,93.5)&&!Heng.walkable(-12,94.6)&&!Heng.pierAt(-12,94.6),'pier ends in the lake');
// East shore link + 湖东桥 connect the ring to the canal promenade.
for(const [x,z] of [[30.6,104.2],[39,104.5],[45,104],[60,104],[70,104],[72.6,105]])assert.ok(Heng.walkable(x,z),'湖东 link missing at '+x+','+z);

// 7. Walkable connectivity with the same obstacle clearance as World.clear.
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
  const nx=(Heng.bounds.x1-Heng.bounds.x0)*2+4,nz=(Heng.bounds.z1-Heng.bounds.z0)*2+4,seen=new Uint8Array(nx*nz);
  const at=(x,z)=>Math.round((z-Heng.bounds.z0)*2+2)*nx+Math.round((x-Heng.bounds.x0)*2+2);
  const q=[at(Heng.plan.spawn.x,Heng.plan.spawn.z)];seen[q[0]]=1;
  for(let h=0;h<q.length;h++){
    const a=q[h],i=a%nx,j=(a-i)/nx;
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=nx||jj>=nz)continue;
      const b=jj*nx+ii;if(seen[b])continue;
      if(!clear(Heng.bounds.x0+(ii-2)/2,Heng.bounds.z0+(jj-2)/2))continue;seen[b]=1;q.push(b);
    }
  }
  assert.ok(q.length/4>area*.93,'walkable clear area '+q.length/4);
  for(const s of Heng.plan.stations)assert.ok(seen[at(s.x,s.z)],s.name+' unreachable on foot');
  // Courtyard, river lookout and pale forecourt across the gate.
  for(const [x0,x1,z] of [[50,65,-44],[43,56,-16.6],[71,86,27.68]]){
    for(let x=x0;x<=x1;x+=.1){
      assert.ok(clear(x,z)&&seen[at(x,z)],'plaza access '+[x,z]);
      assert.ok(Math.abs(Heng.floor(x+.1,z)-Heng.floor(x,z))<.095,'step '+[x,z]);
    }
  }
  // A single connected trip from the arch to the dry lookout on the divider.
  // Sample the centre lane and both sidewalks, including the undercroft.
  for(const z of [17,20,23])for(let x=6;x<=132;x+=.25){
    const top=Heng.floor(x,z);
    assert.ok(clear(x,z)&&Math.abs(top-Heng.floor(x+.25,z))<.06,'crossing '+[x,z]);
    if(x>=-82&&x<=73.4)assert.equal(top,Heng.crest);
  }
  const start=Heng.plan.spawn;
  assert.equal(start.name,'景区入口');
  assert.ok(start.z>Heng.crossZ&&start.z<Heng.archZ&&start.x<Heng.outlet(start.z)&&start.z< -570);
  const gate=Heng.spine(Heng.archZ),dam=Heng.plan.stations[1];
  assert.equal(Heng.archZ-Heng.crossZ,25);
  for(const offset of [-5.04,-3.15,3.15,5.04])assert.ok(!clear(gate+offset,Heng.archZ),'missing gate pillar');
  for(let x=gate-2.25;x<=gate+2.25;x+=.25)assert.ok(clear(x,Heng.archZ),'gate lane obstructed');
  const turns=Heng.approachRoute(start,dam);
  assert.ok(turns.length>5&&turns.every(p=>p.x===Heng.spine(p.z)&&clear(p.x,p.z)));
  assert.deepEqual(Heng.approachRoute(dam,start),turns.slice().reverse());
  const west=Heng.approachRoute(start,Heng.plan.stations[4]);
  assert.ok(west.some(p=>p.x===-625)&&west.every(p=>clear(p.x,p.z)),'follow the levee to the river bridge');
  assert.ok(Math.abs(Heng.crest-Heng.waterAt(0,0)-7.75)<1e-6);
  for(let z=start.z;z<=20;z+=.1){
    const x=z<Heng.archZ?start.x-Math.tan(start.yaw)*(z-start.z):Heng.spine(z);
    assert.ok(clear(x,z),'walk from the bridgehead to the dam '+[x,z]);
    assert.ok(Math.abs(Heng.floor(x,z)-Heng.crest)<.035,'continuous high roadway '+[x,z]);
  }
  checkBridges(clear);
  for(const road of [Heng.survey.levee,Heng.survey.east]){
    for(let i=1;i<road.length;i++){
      const [x,z]=road[i-1],[u,v]=road[i],n=Math.ceil(Math.hypot(u-x,v-z)*3);
      for(let j=0;j<n;j++){
        const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
        assert.ok(clear(a,b)&&Heng.rideLane(a,b),'blocked OSM road '+[a,b]);
      }
    }
  }
  for(let z=Heng.crossZ-12;z<=16;z+=.25){
    for(const side of [-1,1]){
      const x=Heng.outlet(z)+side*(Heng.half(z)+5.5);
      assert.ok(clear(x,z)&&Math.abs(Heng.floor(x,z)-Heng.crest)<.02,'level approach '+[x,z]);
      if(z>=-275&&z<=-14)assert.equal(Heng.rideLane(x,z),side<0,'route scooters along west bank '+[x,z]);
    }
    const c=Heng.outlet(z);
    if(Heng.crossing(c,z))continue;
    assert.ok(!Heng.walkable(c,z)&&Heng.floor(c,z)<Heng.waterAt(c,z)&&Heng.waterDist(c,z)<-3);
    for(const s of [-1,1]){
      const x=Heng.edgePath(s,z);
      assert.ok(clear(x,z),'towpath '+[s,z]);
      assert.ok(Heng.floor(x,z)-Heng.waterAt(c,z)>2.8,'embankment '+[s,z]);
    }
  }
  for(const x of [44,50,72.7])for(let z=14;z<=20;z+=.125)
    assert.ok(clear(x,z),'walk from gate to bank '+[x,z]);
  for(const z of [16.2,23.8])assert.ok(!clear(0,z)&&!clear(61,z),'rail gap over water');
  // west & east banks, canal promenade, hilltop, the north bay, both banks of the canal
  for(const [x,z] of [[40.5,50],[44.5,50],[59.5,50],[69.5,50],[59.5,72],[59.5,104],[72,60],[76,53.5],[96,47.5],
    [36,-170],[21,-280],[-481,-190],[34,120],[-62,120],[75.5,120],[-509,-21],[51,-44],[-118,124],[37,-15],[-12,86.5],[38,-104]]){
    assert.ok(seen[at(x,z)],'unreachable on foot: '+x+','+z);
  }
  // Walk across each canal bridge from the river strip to the east bank inside the flood fill.
  for(const [z] of bridges)assert.ok(seen[at(46,z)]&&seen[at(69,z)],'bridge '+z+' does not connect both sides');
  let ringSeen=0,ringTotal=0;
  for(let i=0;i<120;i++){
    const a=i*Math.PI/60;
    for(const k of [.965,.975,.985]){
      const [xx,zz]=lake.point(a,k);
      ringTotal++;if(seen[at(xx,zz)])ringSeen++;
    }
  }
  assert.ok(ringSeen>=ringTotal*.95,'ring is not continuously reachable: '+ringSeen+'/'+ringTotal);
  assert.ok(seen[at(-12,93.5)],'pier end unreachable on foot');
}

// 8. Lake life: fish schools, lily pads, a diving kingfisher and a wading egret.
assert.ok(land.lakeLife.fish.length>=50,'fish schools missing');
assert.equal(land.lakeLife.pads.length,58);
require('./feeding-habitat.cjs').verify(land.lakeLife);
for(const f of land.lakeLife.fish)for(const t of [0,2.5,5,7.5]){
  const a=f.a+t*f.w,x=f.cx+Math.cos(a)*f.r,z=f.cz+Math.sin(a)*f.r*f.flat;
  assert.ok(Heng.lakeD(x,z)<.96,'fish leaves the lake');
}
for(const p of land.lakeLife.feeding.posts)assert.ok(Heng.birds(0).includes(p),'stake missing from kingfisher route');
const fishMesh=scene.getObjectByName('heng-fish'),padMesh=scene.getObjectByName('heng-pads');
assert.equal(fishMesh.count,land.lakeLife.fish.length);
assert.equal(padMesh.count,land.lakeLife.pads.length);
assert.ok(fishMesh&&padMesh,'lake life meshes are not in the scene');
// Trace the contact actually used by the birds, including the top of
// the batched wood. Counting cylinders missed a cap suspended in midair.
assert.equal(land.lakeLife.feeding.posts.length,6);
for(const [x,y,z] of land.lakeLife.feeding.posts){
  const ray=new T.Raycaster(new T.Vector3(x,y+.4,z),down,0,1);
  const contact=ray.intersectObjects(poles)[0];
  assert.ok(Math.abs(contact?.point.y-y)<.001,'unsupported kingfisher at '+[x,z]);
}
assert.ok(land.obstacles.some(o=>o.x<-90)&&land.obstacles.some(o=>o.z>120),'new outer areas have no vegetation blockers');
assert.ok(land.obstacles.length>=1500,'scene lost its vegetation blockers');

// 9. Wildlife anchors reach the new water: lake, canal, the wider banks and 九公寨.
const birdSpots={
  kingfisher:Heng.birds(0),egret:Heng.birds(6),heron:Heng.birds(15),cormorant:Heng.birds(26),duck:Heng.birds(7)
};
assert.ok(birdSpots.kingfisher.some(p=>p[2]>85&&p[2]<135&&p[0]>-60&&p[0]<35),'no kingfisher perch at the lake');
assert.ok(birdSpots.cormorant.some(p=>p[2]>85&&p[2]<135),'no cormorant stake at the lake');
assert.ok(birdSpots.cormorant.some(p=>p[2]>38&&p[2]<130&&p[0]>50&&p[0]<70),'no cormorant stake along the 总干渠');
assert.ok(birdSpots.duck.some(p=>p[2]>85&&p[2]<135&&p[1]===5.73),'no duck pool at the lake');
assert.ok(birdSpots.duck.some(p=>p[2]>38&&p[2]<140&&p[0]>52&&p[0]<68),'no duck pool in the 总干渠');
assert.ok(birdSpots.egret.some(p=>p[2]>70&&p[1]>5.5),'no lake shore perch for egrets/herons');
assert.ok(birdSpots.egret.every(([x,,z])=>Heng.waterDist(x,z)<=0),'waders stay off dry plazas');
assert.ok(birdSpots.duck.every(([x,y,z])=>Heng.swimmingWater(x,z)&&y===Heng.waterAt(x,z)),'duck spawn matches local water');
for(const x of [-490,-208,-80,-12])for(const z of [8,12,18,21,24])assert.ok(!Heng.swimmingWater(x,z),'ducks avoid spillway');
assert.ok(birdSpots.duck.some(([x,,z])=>x< -400&&z>24),'quiet western cove for ducks');
assert.ok(birdSpots.egret.some(([x,,z])=>x< -400&&z<0),'tailwater rock for egrets');
assert.ok(Heng.birds(4,false).some(([x,,z])=>x< -495&&z<0),'songbird posts in western village');
assert.ok(birdSpots.kingfisher.some(p=>p[2]<-10&&p[2]>-70),'old river posts lost');
assert.ok(Heng.spots.length>130&&Heng.spots.every(p=>p.every(Number.isFinite)),'spots list is broken');

// Sightlines stay closed on the bridgehead approach. After the last
// bend there must be an open view across the spillway from the footpath.
for(const z of [-79,-73,-57])for(const x of [-36,-16,0,16,34]){
  const a=new T.Vector3(Heng.spine(z),Heng.crest+1.62,z);
  const v=new T.Vector3(x,4.4,13).sub(a);
  assert.ok(new T.Raycaster(a,v.clone().normalize(),0,27).intersectObjects(timber).length,'early view '+[x,z]);
}
{
  const a=new T.Vector3(Heng.spine(-14)-3.3,Heng.crest+1.62,-14);
  const v=new T.Vector3(5,4.6,15).sub(a);
  assert.equal(new T.Raycaster(a,v.clone().normalize(),0,28).intersectObjects(timber).length,0);
}

// Test real foot contacts and visits, including an empty walk. Picking
// a station or recomputing a photo must never resample the encounter.
{
  const sim=['catalog','wildlife','shushan'].map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
  const {Shushan,Wildlife,Catalog}=vm.runInNewContext(sim+'\n;({Shushan,Wildlife,Catalog})',
    {THREE:T,document,matchMedia:()=>({matches:false}),Math,Trail:{water:-.27}});
  hengContext.Shushan=Shushan;
  // Confirm the actual flock retains the perch references consumed by
  // Fishing.grounds. Never target fish from the higher, southern lake.
  const basin=land.lakeLife.basins[0],seen=new Set();
  const canalRails=timber.filter(m=>m.boundingBox.min.z< -188);
  for(const bird of Heng.entryBirds(()=>.33)){
    if(bird.waterside){
      assert.ok(basin.feeding.posts.includes(bird.home)&&basin.feeding.posts.includes(bird.refuge));
      continue;
    }
    if(bird.home.layer!=='towpath')continue;
    for(const point of bird.branches){
      const [x,y,z]=point;
      assert.ok(!seen.has(z));seen.add(z);
      const hit=new T.Raycaster(new T.Vector3(x,y+.015,z),down,0,.035).intersectObjects(canalRails,false)[0];
      assert.ok(hit&&Math.abs(hit.point.y-y)<.002,'unsupported canal bird '+point);
    }
  }
  assert.ok(seen.size>35);
  for(const f of basin.fish)for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    assert.ok(basin.feeding.wet(f.cx+Math.cos(a)*f.r,f.cz+Math.sin(a)*f.r*f.flat));
  }
  const [x,y,z]=basin.feeding.posts[0];
  land.lakeLife.update(1,{position:{x,y,z}});
  assert.equal(land.lakeLife.fishMesh.name,'heng-minnows');
  assert.ok(!fishMesh.visible);
  land.lakeLife.update(2,{position:{x:0,y:8,z:110}});
  assert.equal(land.lakeLife.fishMesh,fishMesh);
  assert.ok(!scene.getObjectByName('heng-minnows').visible);
  // Test every alternative landing branch against real rail geometry.
  {
    let state=721052,visits=0;
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    const rails=timber.filter(m=>m.boundingBox.min.x<63&&m.boundingBox.max.x>3&&m.boundingBox.min.z<24&&m.boundingBox.max.z>16);
    for(let i=0;i<5000;i++){
      for(const bird of Heng.entryBirds(random)){
        if(bird.home.layer!=='dam')continue;
        visits++;
        assert.ok(bird.branches.includes(bird.home)&&bird.branches.includes(bird.refuge));
        for(const [x,y,z] of bird.branches){
          assert.ok(x>5.4&&x<12.38||x>=21&&x<29||x>=49&&x<57);
          if(i<40){
            const hit=new T.Raycaster(new T.Vector3(x,y+.016,z),down,0,.04).intersectObjects(rails,false)[0];
            assert.ok(hit&&Math.abs(hit.point.y-y)<.002,'unsupported rail bird '+[x,y,z]);
          }
        }
      }
    }
    assert.ok(visits>5000);
    console.log('PASS 5000 dam visits',visits*5,'perch positions');
  }
  assert.equal(Catalog[273].name,'鹊鸲');
  assert.ok(Wildlife.riverVisitor(273));
  let seed=7319;
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Simulate complete watches. Waiting in another district or rendering
  // another exposure must neither spend the encounter nor reroll the bird.
  const observer={x:50,y:9.1,z:9,yaw:Math.PI/2};
  const coords=new Set();
  let absent=0,flew=0,rail=0,success=0,attempts=0;
  for(let n=0;n<220;n++){
    const visitor=Heng.sluiceVisit(rng);
    if(!visitor){absent++;continue}
    visitor.step(0,Heng.plan.spawn);
    assert.equal(visitor.sample(0,observer,Wildlife),null);
    let saw=false,air=false,hit=false;
    for(let i=1;i<=1100;i++){
      const t=i/10;
      visitor.step(t,observer);
      const p=visitor.sample(t,observer,Wildlife);
      if(!p)continue;
      assert.ok([p.x,p.y,p.z,p.poseY].every(Number.isFinite));
      if(p.wing>=0){
        if(!saw)air=true;
        assert.ok(p.y>Heng.waterAt(p.x,p.z)-.1);
        continue;
      }
      saw=true;
      if(!p.water){
        assert.equal(p.y,Heng.crest+1.08);
        assert.equal(p.z,16.2);rail++;continue;
      }
      const fromEast=visitor.sample(t,{...observer,yaw:-Math.PI/2},Wildlife);
      assert.notEqual(p.flip,fromEast.flip);
      assert.equal(p.x,fromEast.x);
      assert.equal(p.fish,fromEast.fish);
      assert.ok(p.dz>0&&Math.abs(p.y-Heng.waterAt(p.x,p.z)-.015)<1e-6);
      if(!coords.has(p.x)){
        coords.add(p.x);
        const cap=new T.Raycaster(new T.Vector3(p.x,p.y+.1,p.z),down,0,.12).intersectObjects(timber)[0];
        assert.ok(cap&&Math.abs(cap.point.y-p.y)<.002,'unsupported toes');
      }
      if(p.tilt>.8)attempts++;
      if(p.fish)hit=true;
    }
    assert.ok(saw);
    if(air)flew++;
    if(hit)success++;
  }
  assert.ok(absent>48&&absent<112&&flew>15&&rail>0&&success>30&&attempts>success&&coords.size>85);
  console.log('220 watches',{absent,flew,success});
  // The second egret follows the shallow lane, stays photographable
  // through a strike, and can flush and come back without respawning.
  // Exercise the actual world-space foot stations, including the return
  // trip. A moving ankle must never drag the planted foot across the water.
  for(const fps of [30,120])for(const reach of [null,{x:-11,z:247,key:'pai-egret'},{x:39,z:245,key:'reed-egret'}]){
    const bird=Heng.apronVisit(()=>.2,reach),eye=reach?{x:reach.x,y:1.8,z:reach.z-9,yaw:Math.PI}:{x:37,y:2,z:-15,yaw:-2.48};
    const lifted=new Set(),ahead=new Set();
    let previous;
    for(let frame=0;frame<24*fps;frame++){
      const t=frame/fps;
      bird.step(t,eye);
      const p=bird.sample(t,eye,Wildlife),{feet,line}=p.water;
      assert.ok(feet.some(f=>!f.lift&&f.y<=line),'no skating or floating between steps');
      if(p.tilt>.7)assert.ok(feet.every(f=>!f.lift),'feet stay down during a strike');
      for(const [i,f] of feet.entries()){
        if(f.y>line+.035)lifted.add(p.dx+':'+i);
        if(!f.lift&&previous&&!previous[i].lift)assert.deepEqual(f,previous[i]);
      }
      ahead.add(Math.sign(feet[0].x-feet[1].x));
      previous=feet;
    }
    assert.equal(lifted.size,4,'both feet clear the water in both directions');
    assert.ok(ahead.has(-1)&&ahead.has(1),'feet pass each other');
  }
  const ground=Shushan.dayFlock([{id:22,feeding:true,home:[0,.013,0],size:1,face:1}],()=>0);
  const walk=t=>ground.sample(ground.members[0],t,{yaw:0});
  for(const [t0,t1,i] of [[.09,.21,1],[.4,.53,0]]){
    const a=walk(t0),b=walk(t1);
    assert.equal(a.action.stage,'行走');
    assert.ok(b.x>a.x&&b.gait.feet[1-i].y>0);
    assert.ok(Math.abs(a.x+a.gait.feet[i].x-b.x-b.gait.feet[i].x)<1e-8);
  }
  const wader=Heng.apronVisit(()=>.2),shore={x:37,y:2,z:-15,yaw:-2.48};
  wader.step(0,Heng.plan.spawn);
  assert.equal(wader.sample(0,shore,Wildlife),null);
  let minX=Infinity,maxX=-Infinity,dipped=false,prey=false;
  for(let i=10;i<=160;i++){
    const t=i/10;
    wader.step(t,shore);
    const p=wader.sample(t,shore,Wildlife);
    assert.ok(p.water.wading&&Math.abs(p.y-p.water.line)<.05);
    assert.equal(p.x,wader.sample(t,shore,Wildlife).x);
    minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
    dipped||=p.tilt>.8;prey||=!!p.fish;
  }
  assert.ok(maxX-minX>10&&dipped&&prey);
  assert.ok(wader.launch(16));
  wader.step(17,shore);assert.ok(wader.sample(17,shore,Wildlife).wing>=0);
  wader.step(22,shore);assert.equal(wader.sample(22,shore,Wildlife),null);
  wader.step(50,shore);wader.step(56,shore);
  assert.ok(wader.sample(56,shore,Wildlife).water.wading);
  const flow=scene.getObjectByName('小坝 · 溢流与回水').material.uniforms.flow;
  land.apron.reset();land.apron.tick(20,false);assert.equal(flow.value,0);
  land.apron.open(20);land.apron.tick(22,true);assert.ok(flow.value>1);
  land.apron.tick(34,true);assert.equal(flow.value,0);
  land.apron.tick(34,false);assert.equal(flow.value,1);
  land.apron.reset();

  const gravel=scene.getObjectByName('淠河 · 低草浅滩');
  for(let run=0;run<20;run++){
    const visitors=Heng.barVisitors(rng);
    assert.ok(visitors.length>=3&&visitors.length<=14);
    for(const seat of visitors){
      for(const [x,y,z] of [seat.home,seat.refuge,seat.roam.land()]){
        assert.ok(Heng.waterDist(x,z)>=0&&!Heng.walkable(x,z),'gravel is neither a swimming lane nor a path');
        assert.ok(Math.abs(Heng.feedingY(x+.28,z)+.013-y)<.001);
        const hit=new T.Raycaster(new T.Vector3(x,y+.2,z),down,0,.35).intersectObject(gravel)[0];
        assert.ok(hit&&Math.abs(hit.point.y-y)<.018,'bar birds touch the gravel');
      }
    }
  }
  let empty=0,group=0,robin=0,contact=0;
  const zones=new Set();
  for(let n=0;n<500;n++){
    const seats=Heng.foragers(land.obstacles,rng);
    if(!seats.length)empty++;
    if(seats.length>=3)group++;
    if(seats.some(s=>s.id===273))robin++;
    for(const a of seats){
      const [x,y,z]=a.home;
      zones.add(x<53?'court':x<Heng.outlet(z)?'west':'east');
      assert.ok(Heng.waterDist(x,z)>0&&y>Heng.waterAt(x,z),'not on dry ground');
      assert.ok(Math.abs(Heng.floor(x+.28,z)+.013-y)<.001,'level hopping lane');
      if(contact++<30){
        const probe=new T.Raycaster(new T.Vector3(x,y+.3,z),down,0,.5);
        const hit=probe.intersectObjects(scene.children).find(o=>o.object.isMesh&&o.object.material.depthWrite);
        assert.ok(hit&&Math.abs(hit.point.y-y)<.025,'feet meet visible surface '+a.home);
      }
    }
    if(!seats.length||n>=60)continue;
    const flock=Shushan.dayFlock(seats,Heng.floor),a=flock.members[0];
    const home=a.home,far={x:0,z:-120,y:1.62};
    let hop=false,peck=false;
    for(let i=0;i<100;i++){
      const t=i*.05,p=flock.sample(a,t,far);
      assert.deepEqual(p,flock.sample(a,t,far));
      hop||=p.y>home[1]+.05;peck||=(p.gait?.dip??Math.abs(p.tilt))>.72;
    }
    assert.ok(hop&&peck,'foraging animation');
    flock.step(5,{x:home[0]+.85,z:home[2],y:home[1]+1.62});
    assert.equal(a.trip?.type,'flight','approach flushes a feeding bird');
    // A bird crossing the widened canal can still be airborne at 12 s.
    const landed=a.trip.start+a.trip.duration+.01;
    assert.ok(landed<16);
    flock.step(landed,far);
    assert.ok(a.away&&a.stay>=22);
    assert.notDeepEqual(a.home,home);
    flock.step(landed+6,far);
    assert.ok(!a.trip&&a.away,'cover cooldown');
    flock.step(landed+75,far);
    assert.equal(a.trip?.to,a.home);
  }
  assert.equal(zones.size,3);
  assert.ok(empty>5&&group>50&&robin>15&&robin<480);
  console.log('500 visits', {empty,group,robin});
}

// 10. Chart draws all 19 station dots, the lake, the 九公寨 contours and the canal.
{
  let arcs=0,ellipses=0,strokeCalls=0,shore=0;
  const g={beginPath(){},moveTo(){},lineTo(){shore++},fill(){},stroke(){strokeCalls++},ellipse(){ellipses++},fillRect(){},strokeRect(){},setLineDash(){},arc(){arcs++}};
  Heng.chart({g,line(){},route(){},samples:(a,b,f)=>Array.from({length:b-a+1},(_,i)=>f(a+i)),px:x=>(x+137.5)*720/1336+360,pz:z=>(z+1060)*720/1336});
  assert.equal(arcs,Heng.plan.stations.length,'chart station dots');
  assert.equal(ellipses,3,'only the three hill contours are ellipses');assert.ok(shore>=96);
}
// Test continuous tyre tracks on the real collision mesh, not just the
// endpoints. In particular, never cut down from the canal road to the bank.
{
  const cam={place:7},World={},ctx={Shushan:Heng,cam,World,Heng,Trail:Heng,performance,Math,
    LiveRoom:{self:null},window:{addEventListener(){}},document:{addEventListener(){},getElementById:()=>({})}};
  const {P,W}=vm.runInNewContext(['parkroute','waypoint'].map(n=>
    fs.readFileSync(path.join(__dirname,'../web',n+'.js'),'utf8')).join('\n')+';({P:ParkRoute,W:Waypoint})',ctx);
  P.reset(land.obstacles);
  World.clear=(x,z,m=.24)=>Heng.walkable(x,z)&&P.clearOfObstacles(x,z,m);
  const stops=Heng.plan.stations;
  // This slope used to force a chain of hairpins. Check the grade in
  // both directions and the chosen tyre track below the junction.
  const beach=stops.find(s=>s.name==='听瀑滩');
  assert.ok(P.bikeLane(43,1,beach.x,beach.z,7)&&P.bikeLane(beach.x,beach.z,43,1,7));
  for(const target of [...stops,{x:Heng.spine(-340)-6.5,z:-340}]){
    const drop=W.shuttleStop(target);
    assert.ok(drop&&Heng.rideLane(drop.x,drop.z)&&World.clear(drop.x,drop.z,.48));
    assert.ok(Math.abs(drop.y-1.62-Heng.floor(drop.x,drop.z))<.001);
    assert.ok(Math.hypot(drop.x-target.x,drop.z-target.z)<10,'nearby road '+target.name);
  }
  function ride(from,b,walk=false){
    Object.assign(cam,from);
    const it=W.pathTo(stops[b]);
    let result;
    do{result=it.next()}while(!result.done);
    let last=cam,riding=!walk;
    assert.equal(!!result.value[0]?.walk,walk);
    for(const p of result.value){
      if(!p.walk)riding=true;
      assert.ok(!riding||!p.walk);
      const dx=p.x-last.x,dz=p.z-last.z,n=Math.ceil(Math.hypot(dx,dz)/.13);
      for(let j=1;j<=n;j++){
        const x=last.x+dx*j/n,z=last.z+dz*j/n;
        assert.ok(!riding||Heng.rideLane(x,z,.09),'left road on way to '+stops[b].name+' at '+[x,z]);
        if(riding&&stops[b]===beach&&x<42&&z>beach.z&&z<0){
          assert.ok(dz<=0,'reversed on the beach ramp at '+[x,z]);
          assert.ok(World.clear(x,z),'obstruction on the beach ramp at '+[x,z]);
        }
        if(from===stops[17]&&[1,2,8,9,18].includes(b)&&z< -90)
          assert.ok(Math.abs(x-Heng.spine(z))<3.5,'left upper canal road '+[x,z,Heng.spine(z)]);
      }
      last=p;
    }
    assert.ok(Math.hypot(last.x-stops[b].x,last.z-stops[b].z)<.02,stops[b].name);
  }
  stops.forEach((_,i)=>{if(i!==17)ride(stops[17],i)});
  for(const [a,b] of [[4,17],[1,4],[18,6],[6,17],[12,1],[1,17],[4,11]])ride(stops[a],b);
  const verge=Array.from({length:200},(_,i)=>({x:Heng.spine(-340-i)-6.5,z:-340-i}))
    .find(({x,z})=>!Heng.rideLane(x,z)&&World.clear(x,z));
  assert.ok(verge);
  ride(verge,1,true);
}
land.dispose();
console.log('PASS big Heng: '+area.toFixed(0)+' m² ('+ratio.toFixed(2)+'× 2.0), 19 stations, river '+
  width(-48).toFixed(0)+'–'+width(20).toFixed(0)+' m wide (+'+((widen-1)*100).toFixed(0)+'%), canal + 3 bridges, 九公寨 hill');
