// Exercise the expanded day and night park including rendered collision footprints.
const T=require('../web/three.js'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64})});
const sources=['fishing','green','woodland','ridge','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','foothills','dashu','dashuscene','shushan','parkroute'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {S,P,room}=vm.runInNewContext(sources+';({S:Shushan,P:ParkRoute,room:LiveRoom})',{LiveRoom:{self:null},THREE:T,document,atob,matchMedia:()=>({matches:false})});
assert.equal(S.stations.length,43);
assert.ok(S.roadMetres>5000&&S.roadMetres<6000);
assert.ok(S.peak-S.floor(145,-832)>170);
assert.equal(S.yard(...S.temple([-74.8,202])),true);
assert.equal(S.walkable(867,8),false);
assert.equal(S.walkable(-395,660),true);
assert.equal(S.walkable(-395,685),false);
assert.equal(S.walkable(-975,385),false);
assert.equal(S.walkable(-1065,-335),false);
for(const [night,season] of [[false,1],[true,3]]){
  const scene=new T.Scene(),land=S.create(scene,images,night,season);
  P.reset(land.obstacles);
  for(const [i,s] of S.stations.entries()){
    assert.ok(P.clear(s.x,s.z),s.name);
    assert.equal(S.zone(s.x,s.z),i);
  }
  // An uninterrupted street, bridge decks above the canal and an open zoo entrance.
  for(let z=-1112;z<=-832;z++)assert.ok(P.clear(145,z,.55),'street '+z);
  for(const z of [-1040,-965,-897]){
    for(let x=145;x<=167;x+=.25){
      assert.ok(P.clear(x,z,.42),'bridge '+[x,z]);
      assert.ok(Math.abs(S.floor(x,z)-24)<.1,'canal deck '+[x,z]);
    }
    assert.ok(!P.clear(157,z+6));
  }
  for(let z=557;z<=596;z++)assert.ok(P.clear(-570,z,.55),'arch '+z);
  assert.ok(!P.clear(-610,532)&&!P.clear(-554,508)&&!P.clear(131,-1075));
  assert.ok(P.clear(-554,519)&&P.clear(-604,540));
  if(!night){
    assert.ok(land.roost.members.some(p=>p.stop===29));
    assert.equal(land.roost.members.filter(p=>p.stop===41&&p.pond).length,2);
    const body=scene.children.find(m=>m.name==='长颈鹿园 · 木栈栏'&&m.geometry.type==='SphereGeometry');
    const camera=new T.PerspectiveCamera();camera.position.set(-604,38.62,543);
    land.tick(0,camera,false);
    const pose=body.instanceMatrix.array.slice();
    land.tick(2,camera,false);
    assert.ok(body.visible&&pose.some((n,i)=>n!==body.instanceMatrix.array[i]));
    camera.position.set(145,25.62,-1112);
    land.tick(3,camera,false);
    assert.ok(!body.visible);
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
  for(let id=22;id<=24;id++)for(const side of [-1,1]){
    const {x,z}=S.cycleBay(id,side);assert.ok(P.clear(x,z,.64));
  }
  if(!night){
    for(const from of S.stations.slice(22,25))for(const [i,s] of S.stations.entries()){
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
assert.equal(S.westBound(),-1240);
console.log('PASS Dashu terrain, 3 gates × 43 destinations by foot and bike, wetland and night habitat, room isolation');
