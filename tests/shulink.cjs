// Run with node tests/shulink.cjs. Check directed travel and the actual
// Three.js surface meshes without a browser, map tiles or online data.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const T=require('../web/three.js');
const {L,B,D}=vm.runInNewContext(['shulink','beiyangeo','beiyanhu','dashu5data'].map(name=>
  fs.readFileSync(__dirname+'/../web/'+name+'.js','utf8')).join('\n')+
  '\n;({L:ShuLink,B:Beiyan,D:Dashu5Data})');
const out=L.path(true),back=L.path(false),[gx,gz]=L.gate;
const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const length=p=>p.slice(1).reduce((s,q,i)=>s+d(p[i],q),0);
const station=D.stations[23];
assert.ok(d(L.gate,[(117.1707934-117.147)*94686+(station.x+38.56)*94686/(.75*111320*Math.cos(31.840586*Math.PI/180)),
  (31.814-31.840586)*110880+(station.z-1.03)*110880/(.75*111320)])<.01);
assert.equal(L.floor(...L.lake),.78);
assert.ok(Math.abs(L.floor(gx,gz)-(station.H/.75-28))<.01);
assert.ok(Math.abs(length(out)-3499.6)<.1&&Math.abs(length(back)-3547.84)<.1);
assert.ok(d(out.at(-1),L.gate)<.001&&d(back[0],L.gate)<.001);
assert.ok(d(out[0],L.lake)<.001&&d(back.at(-1),L.lake)<.001);
assert.ok(back[1][0]>gx&&back[1][1]<gz-13);
assert.ok(!L.contains(264.62,-2113)&&!L.contains(332.05,-2057.37));
assert.ok(!L.contains(-178,-950)&&L.contains(-178,-950,-1));
assert.ok(!L.contains(500,-2099)&&!L.contains(500,-2098));
const gate={x:gx,z:gz},bridge=B.plan.stations[4];
for(const pair of [[bridge,gate],[gate,bridge]]){
  const road=B.route(...pair);
  const trip=road.map(p=>[p.x,p.z]),raw=pair[0]===gate?back:out;
  assert.ok(Math.abs(length(trip)-25-length(L.rideLane(raw)))<.01);
  assert.ok(Math.abs(length(trip)-25-length(raw))<.65);
  const side=pair[0]===gate?-1:1;
  let checks=0;
  sample(trip,.5,(x,z)=>{
    if(z>=-950)return;
    assert.ok(L.contains(x,z,1.5),'lane clearance '+[x,z]);
    if(z < -1030&&z > -1350){
      const centre=-151.94-2.58*(z+987.96)/(-1384.78+987.96);
      assert.ok(Math.abs((x-centre)*side-2.12)<.01);
      checks++;
    }
  });
  assert.ok(checks>600);
  // Replan from both lanes, including turns and interrupted east/west
  // approaches. No snap to a different rider position or a median.
  for(const p of L.rideLane(raw))for(const target of [L.lake,L.gate]){
    const leg=L.rideLane(L.route(p,target));
    assert.ok(d(p,leg[0])<.001&&d(target,leg.at(-1))<.001);
    sample(leg,2,(x,z)=>assert.ok(L.contains(x,z,1.2)));
  }
}
function sample(path,step,visit){
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i],n=Math.ceil(d(path[i-1],path[i])/step);
    for(let j=0;j<=n;j++)visit(x+(a-x)*j/n,z+(b-z)*j/n);
  }
}
let count=0,maxGrade=0;
for(const path of [out,back]){
  const direction=path===out?1:-1;
  let last;
  sample(path,.45,(x,z)=>{
    assert.ok(L.contains(x,z,1.5)&&L.distance(x,z)<.0001&&B.walkable(x,z));
    const y=L.floor(x,z);
    if(last&&d(last,[x,z])>.001)maxGrade=Math.max(maxGrade,Math.abs(y-last[2])/d(last,[x,z]));
    last=[x,z,y];count++;
  });
  sample(path,150,(x,z)=>{
    for(const end of [L.gate,L.lake]){
      const leg=L.route({x,z},end);
      assert.ok(leg.length&&d(leg[0],[x,z])<.001&&d(leg.at(-1),end)<.001);
      sample(leg,9,(u,v)=>assert.ok(L.contains(u,v,1.2)));
      if(x>40&&x<780&&leg.length>1)assert.ok((leg[1][0]-x)*direction>0);
    }
  });
}
assert.ok(maxGrade<.04);
const scene=new T.Scene(),leaf=new T.MeshLambertMaterial();
const handle=L.create(scene,T,1,leaf),paving=scene.children.find(obj=>obj.name.includes('望江西路'));
const bridgeMesh=scene.children.find(obj=>obj.name.includes('G4001'));
assert.ok(paving&&bridgeMesh&&scene.children.length<=9);
scene.updateMatrixWorld(true);
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
// Check the rendered contact plane, including the higher junction surfaces.
for(const path of [out,back])sample(path,43,(x,z)=>{
  ray.ray.origin.set(x,85,z);
  const slab=ray.intersectObject(paving,false)[0];
  assert.ok(slab,JSON.stringify({x,z}));
  const gap=L.floor(x,z)+L.pavement(x,z)-slab.point.y;
  assert.ok(Math.abs(gap)<.012,JSON.stringify({x,z,gap}));
});
// The bridge has two decks. Probe both carriageways underneath them.
let under=0;
for(const path of [out,back])sample(path,12,(x,z)=>{
  if(x<265||x>338)return;
  ray.ray.origin.set(x,50,z);
  const road=ray.intersectObject(paving,false)[0],over=ray.intersectObject(bridgeMesh,false);
  assert.ok(road&&Math.abs(road.point.y-L.floor(x,z))<.12);
  if(over.length){
    assert.ok(over.at(-1).point.y-road.point.y>4.5);
    under++;
  }
});
assert.ok(under>=5);
handle.dispose();
console.log('山湖接驳 · 去程 %d m，返程 %d m，%d 处通行采样，最大坡度 %s%%，桥下 %d 处净空通过',
  Math.round(length(out)),Math.round(length(back)),count,(100*maxGrade).toFixed(2),under);
