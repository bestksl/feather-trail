// Exercise the expanded day and night park including rendered collision footprints.
require('./zoo-animals.cjs');
const T=require('../web/three.js'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64})});
const sources=['fishing','green','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','monkeypark','foothills','dashu','dashuscene','shushan','parkroute'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {S,P,K,room}=vm.runInNewContext(sources+';({S:Shushan,P:ParkRoute,K:KaifuPark,room:LiveRoom})',{LiveRoom:{self:null},THREE:T,document,atob,
  Wildlife:{sample:(_,t,a)=>({x:a.at[0],y:a.at[1],z:a.at[2]}),alarm:()=>0,frequency:()=>6,routePace:()=>6,hunting:()=>false},matchMedia:()=>({matches:false})});
assert.equal(S.stations.length,44);
assert.deepEqual([S.bank(0)-S.westEdge,S.limit-S.north],[3480,3180]);
assert.equal(S.stations[22].z-S.stations[29].z,280);
assert.ok(Math.hypot(S.stations[22].x-S.stations[5].x,S.stations[22].z-S.stations[5].z)>1250);
for(const [x,z,i] of [[145,-832,22],[-570,596,36],[-356-664,174-160,27],[284,-489,0]]){
  const bike=S.relocateBike({x,z,yaw:1});
  assert.deepEqual([bike.x,bike.z,bike.yaw],[S.stations[i].x,S.stations[i].z,1]);
}
assert.equal(S.relocateBike({x:-855,z:894,yaw:0,layout:2}).z,S.stations[36].z);
assert.equal(S.relocateBike({x:145,z:-1254,yaw:0,layout:2}).z,-1254);
assert.ok(S.roadMetres>7700&&S.roadMetres<8400);
assert.ok(S.peak-S.floor(145,-1248)>220);
assert.equal(S.yard(...S.temple([-74.8,202])),true);
assert.equal(S.walkable(1300.5,12),false);
assert.equal(S.walkable(-593,982),true);
assert.equal(S.walkable(-593,1007),false);
assert.equal(S.walkable(-1462.5,577.5),false);
assert.equal(S.walkable(-1597.5,-502.5),false);
// Both lakes must be visible from eye level, even before climbing the tower.
const summit=S.stations[5];
for(const lake of S.lakes.slice(1,3)){
  const eye=S.floor(summit.x,summit.z)+1.62;
  for(let j=1;j<1000;j++){
    const t=j/1000,x=summit.x+t*(lake.x-summit.x),z=summit.z+t*(lake.z-summit.z);
    assert.ok(S.ground(x,z)<eye+t*(lake.y-eye),'summit skyline '+[x,z]);
  }
}
for(const line of S.network)for(const point of line){
  assert.ok(Array.isArray(point)&&point.length===2&&point.every(Number.isFinite));
}
const climbs=S.roads.filter(r=>r.kind==='steps');
assert.equal(climbs.length,4);
for(const {points} of climbs){
  assert.ok(S.network.includes(points)&&!S.bikePaths.includes(points));
  for(const [x,z] of [points[0],points.at(-1)])
    assert.ok(S.network.some(line=>line!==points&&line.some(([a,b])=>a===x&&b===z)));
}
for(const [night,season] of [[false,1],[true,3]]){
  const scene=new T.Scene(),land=S.create(scene,images,night,season);
  P.reset(land.obstacles);
  const tower=S.tower,hall=tower.station,mast=scene.getObjectByName('大蜀山发射台');
  assert.ok(mast&&land.occluders.includes(mast));
  mast.geometry.computeBoundingBox();
  assert.ok(Math.abs(mast.geometry.boundingBox.max.y-tower.perch)<.01);
  assert.ok(!P.clear(hall.x,hall.z)&&!P.clear(hall.x+hall.halfX,hall.z+hall.halfZ));
  for(let i=0;i<=96;i++){
    const t=tower.turn*i/96,a=tower.start+t;
    const x=tower.x+tower.mid*Math.cos(a),z=tower.z+tower.mid*Math.sin(a);
    assert.ok(P.clear(x,z,.28),'transmitter stair '+i);
    assert.ok(Math.abs(S.floor(x,z)-tower.stairY(t))<.01);
  }
  for(const [i,s] of S.stations.entries()){
    assert.ok(P.clear(s.x,s.z),s.name);
    assert.equal(S.zone(s.x,s.z),i);
  }
  // The parking aisle and its approach must stay clear even after car placement.
  for(let z=1214;z<=1263;z+=.2)assert.ok(P.clear(-941,z,.5),'parking access '+z);
  assert.ok(scene.getObjectByName('登山木栏'));
  if(!night)assert.ok(scene.getObjectByName('林下蕨丛'));
  assert.equal(scene.children.filter(p=>p.name==='登山路标').length,6);
  let steps=0;
  for(const slab of scene.children.filter(p=>p.name==='山径石阶')){
    const v=slab.geometry.attributes.position;
    for(let i=0;i<v.count;i+=12){
      const x=(v.getX(i)+v.getX(i+3))/2,z=(v.getZ(i)+v.getZ(i+3))/2;
      const y=(v.getY(i)+v.getY(i+3))/2;
      assert.ok(Math.abs(y-S.floor(x,z))<.12,'step mismatch '+[x,z,y,S.floor(x,z)]);
      steps++;
    }
  }
  assert.ok(steps>3000);
  const river=scene.getObjectByName('火山瀑');
  assert.ok(river.count>650&&river.count<1250);
  const m=new T.Matrix4(),ends=[0,river.count-1].map(i=>{
    river.getMatrixAt(i,m);return new T.Vector3().setFromMatrixPosition(m);
  });
  assert.ok(ends[0].distanceTo(ends[1])>390&&ends[0].y-ends[1].y>80);
  for(const [start,end,min,max] of [[0,1,350,430],[36,7,350,450],[36,43,260,400],[36,42,160,340]]){
    const a=S.stations[start],b=S.stations[end];
    for(const route of [P.plan(a.x,a.z,end),P.rideTo(a.x,a.z,[b.x,b.z],end)]){
      const d=route.reduce((t,[x,z],i)=>i?t+Math.hypot(x-route[i-1][0],z-route[i-1][1]):0,0);
      assert.ok(d>=min&&d<=max,a.name+' to '+b.name+' '+d);
    }
  }
  // Pool margins, retaining wall and both halves of the split staircase.
  for(const point of [[-42,28],[44,28],[105,32],[0,210],[0,184],[44,80]]){
    assert.ok(!S.walkable(...S.axis(...point)),'unprotected '+point);
  }
  for(const line of K.paths){
    for(let j=1;j<line.length;j++){
      const [a,b]=line[j-1],[c,d]=line[j],n=Math.ceil(Math.hypot(a-c,b-d)*4);
      for(let k=0;k<=n;k++){
        const u=a+(c-a)*k/n,q=b+(d-b)*k/n;
        assert.ok(P.clear(...S.axis(u,q),.38),'temple path blocked '+[u,q]);
      }
    }
  }
  // Use the street datum, not the raw engine Y, for the sampled terrain profile.
  const road=S.floor(...S.axis(0,-33));
  for(const [q,rise] of [[-72,-1],[0,0],[80,5],[146,11],[266,26],[326,33]]){
    assert.ok(Math.abs(S.floor(...S.axis(0,q))-road-rise)<.01,'terrace '+q);
  }
  for(const [q,rise] of [[400,38],[480,45],[640,55],[800,86],[960,139],[1120,209],[1223,242]]){
    assert.ok(Math.abs(S.ground(...S.axis(0,q))-road-rise)<3,'shoulder '+q);
  }
  // The road winds across the steeper face on the last bend to the tower.
  for(const [i,p] of S.route.entries())if(i&&p[1]>-200&&p[0]>-100){
    assert.ok(P.bikeLane(...S.route[i-1],...p),'summit road '+p);
  }
  // Check the physical centre lines too. A valid detour in the route
  // planner should not hide a broken bridge, railing or blocked crossing.
  const avenue=S.roads.find(r=>r.kind==='avenue'),gate=S.stations[21],bridge=S.stations[30];
  const [cx,cz]=S.frontage(0);
  assert.ok(avenue.points.some(([x,z])=>x===cx&&z===cz));
  assert.ok(Math.hypot(gate.x-cx,gate.z-cz)<25);
  assert.ok(scene.getObjectByName('玉兰大道'));
  const west=S.roads.find(r=>r.name==='望江西路');
  assert.ok(west.points.includes(avenue.points.at(-1)));
  assert.equal(S.stations[36].z+63,S.stations[23].z+18);
  for(const [x,z] of west.points)if(x>=S.stations[36].x)assert.equal(z,S.stations[23].z+18);
  assert.ok(scene.getObjectByName(west.name));
  for(const [start,end] of [[36,21],[21,36]]){
    const {x,z}=S.stations[start],dest=S.stations[end];
    for(const route of [P.plan(x,z,end),P.rideTo(x,z,[dest.x,dest.z],end)]){
      for(const [u,v] of [[-855,1263],[-308,1263],[cx,cz]]){
        assert.ok(route.some(([a,b])=>Math.hypot(a-u,b-v)<2),'missed crossing '+[u,v]);
      }
    }
  }
  const paths=[...S.roads.filter(r=>r.kind==='avenue'),S.roads.find(r=>r.points[0][0]===687&&r.points.at(-1)[0]===gate.x),S.roads.find(r=>r.kind==='paving'&&r.points[0][0]===gate.x),
    S.roads.find(r=>r.points.some(([x,z])=>x===bridge.x&&z===bridge.z))];
  for(const {points} of paths){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i],steps=Math.ceil(Math.hypot(x-u,z-v)*2);
      assert.ok(P.bikeLane(x,z,u,v),'grade '+[x,z,u,v]);
      for(let k=0;k<=steps;k++){
        const a=x+(u-x)*k/steps,b=z+(v-z)*k/steps;
        assert.ok(P.clear(a,b,.32),'blocked '+[a,b]);
      }
    }
  }
  // An uninterrupted street, bridge decks above the canal and an open zoo entrance.
  for(let z=-1528;z<=-1248;z++)assert.ok(P.clear(145,z,.55),'street '+z);
  for(const z of [-1456,-1381,-1313]){
    for(let x=145;x<=167;x+=.25){
      assert.ok(P.clear(x,z,.42),'bridge '+[x,z]);
      assert.ok(Math.abs(S.floor(x,z)-24)<.1,'canal deck '+[x,z]);
    }
    assert.ok(!P.clear(157,z+6));
  }
  for(let z=1161;z<=1200;z++)assert.ok(P.clear(-855,z,.55),'arch '+z);
  assert.ok(!P.clear(-1025,1109)&&!P.clear(-839,1112)&&!P.clear(131,-1491));
  assert.ok(P.clear(-839,1123)&&P.clear(-1019,1117));
  const monkeys=scene.getObjectByName('松鼠猴园 · 松鼠猴群');
  const view=new T.PerspectiveCamera();
  view.position.set(-845,38.62,923);
  land.tick(0,view,false);
  const troop=monkeys.children[0];
  assert.ok(monkeys.visible&&troop?.isSkinnedMesh&&troop.geometry.index.count>0);
  const pose=()=>troop.skeleton.bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
  const initial=pose();
  land.tick(1,view,false);
  const after=pose();
  assert.equal(initial.some((v,i)=>after[i]!==v),!night);
  assert.ok(after.every(Number.isFinite));
  assert.ok(P.clear(-843,923)&&!P.clear(-838,923));
  if(!night){
    const resident=land.roost.members.find(p=>p.stop===29&&p.branches?.length>=4);
    assert.ok(resident);
    const group=S.dayFlock([resident],S.floor),a=group.members[0];
    group.step(0,{focusKey:a.key});
    group.step(60,{focusKey:a.key});
    assert.ok(!a.trip&&a.at===a.home);
    const visited=new Set([a.at]);
    for(let t=61;t<150;t+=42){
      group.step(t,{});
      assert.ok(a.trip&&a.branches.includes(a.trip.to));
      assert.deepEqual([...a.trip.from],[...a.at]);
      const target=a.trip.to;
      group.step(t+6,{});
      assert.equal(a.at,target);
      visited.add(target);
    }
    assert.ok(visited.size>=3,'must not alternate between two scripted positions');
    assert.equal(land.roost.members.filter(p=>p.stop===41&&p.pond).length,2);
    const body=scene.children.flatMap(o=>o.isGroup?o.children:[o]).find(m=>m.name==='长颈鹿园 · 木栈栏'&&m.geometry.type==='SphereGeometry');
    const camera=new T.PerspectiveCamera();camera.position.set(-1019,38.62,1120);
    land.tick(0,camera,false);
    const pose=body.instanceMatrix.array.slice();
    land.tick(2,camera,false);
    assert.ok(body.visible&&pose.some((n,i)=>n!==body.instanceMatrix.array[i]));
    camera.position.set(145,25.62,-1528);
    land.tick(3,camera,false);
    assert.ok(!body.visible&&!monkeys.visible);
  }
  for(const i of [8,13]){
    const a=S.stations[i],points=S.spots(27,i);
    assert.ok(points.length>=2);
    for(const [x,y,z] of points){
      assert.ok(Math.hypot(x-a.x,z-a.z)<16);
      assert.ok(y>S.floor(x,z)+1);
      for(const g of S.stations.slice(22,25))assert.ok(Math.hypot(x-g.x,z-g.z)>200);
    }
  }
  for(const id of [22,23,24,36])for(const side of [-1,1]){
    const {x,z}=S.cycleBay(id,side);assert.ok(P.clear(x,z,.64));
  }
  if(!night){
    for(const from of [...S.stations.slice(22,25),S.stations[36]])for(const [i,s] of S.stations.entries()){
      const path=P.plan(from.x,from.z,i),ride=P.rideTo(from.x,from.z,[s.x,s.z],i);
      for(const route of [path,ride]){
        assert.ok(route?.length,from.name+' to '+s.name);
        const [x,z]=route.at(-1);
        assert.ok(Math.hypot(x-s.x,z-s.z)<.35,s.name);
        // The last connector may span a few metres around the summit railing.
        for(let j=1;j<route.length;j++){
          const [x,z]=route[j-1],[u,v]=route[j];
          if(Math.hypot(u-x,v-z)<1.46)continue;
          assert.ok(route===ride?P.bikeLane(x,z,u,v):P.passage(x,z,u,v)!==P.BLOCKED,s.name);
          for(let k=0;k<20;k++)assert.ok(P.clear(x+(u-x)*k/20,z+(v-z)*k/20),s.name);
        }
      }
    }
    for(const p of land.roost.members.filter(p=>p.pond)){
      const [x,z,rx,rz]=p.pond;
      for(let i=0;i<32;i++){
        const u=x+rx*Math.cos(i),v=z+rz*Math.sin(i);
        assert.ok(S.ground(u,v)<p.home[1],'swimmer above solid ground at '+[u,v]);
      }
    }
  }
  land.dispose();
}
room.self={};
assert.equal(S.westBound(),-64);
assert.ok(!S.big);
room.self=null;
assert.equal(S.westBound(),-1860);
console.log('PASS Dashu terrain, 4 gates × 44 destinations by foot and bike, wetland and night habitat, room isolation');
