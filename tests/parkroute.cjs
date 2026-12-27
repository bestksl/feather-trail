// node tests/parkroute.cjs
// Run against the real seasonal terrain and obstacles with no WebGL context.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const T=require('../web/three.js');
const ctx=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>ctx)});
const document={createElement:()=>({getContext:()=>ctx})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['fishing','green','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','shushan','parkroute'];
const code=sources.map(name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
let mobile=false;
const {S,K,R}=vm.runInNewContext(code+'\n({S:Shushan,K:Kaifu,R:ParkRoute})',
  {THREE:T,document,atob,matchMedia:q=>({matches:mobile&&q.includes('coarse')})});
const station=i=>[S.stations[i].x,S.stations[i].z];
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const length=line=>line.reduce((sum,p,i)=>sum+(i?d(p,line[i-1]):0),0);
for(mobile of [false,true]){
  const land=S.create(new T.Scene(),images,false,mobile?3:1);
  R.reset(land.obstacles);
  // Reversed segments and footprints extending into adjacent cells.
  let hits=0;
  for(let i=0;i<500;i++){
    const o=land.obstacles[i*73%land.obstacles.length];
    const x=o.x-6*Math.sin(i),z=o.z+4*Math.cos(i);
    const dx=2*(o.x-x)+i%3,dz=2*(o.z-z)+i%5,d2=dx*dx+dz*dz;
    function blocks(q){
      const ox=q.x-x,oz=q.z-z,t=(ox*dx+oz*dz)/d2;
      return t>0&&t<1&&(ox-dx*t)**2+(oz-dz*t)**2<q.r*q.r;
    }
    const reference=land.obstacles.some(blocks);
    assert.equal(R.someInBox(x,z,x+dx,z+dz,blocks),reference);
    if(reference)hits++;
  }
  assert.ok(hits>0&&hits<500);
  const wetland=land.roost.members.filter(a=>a.pond&&a.stop>=25);
  assert.equal(wetland.length,4);
  for(const {pond:[x,z,rx,rz],home,refuge} of wetland){
    const wet=(x,z)=>assert.ok(S.floor(x,z)<home[1]-.13,'dry swim lane '+[x,z]);
    assert.equal(home[1],12.12);
    wet(refuge[0],refuge[2]);
    for(let i=0;i<96;i++)wet(x+rx*Math.cos(i*Math.PI/48),z+rz*Math.sin(i*Math.PI/48));
  }
  const reference=(x,z,r=.24)=>S.walkable(x,z)&&!land.obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+r)**2);
  const tested=new Set();
  let probes=0,rides=0,longest=0;
  function check(start,i){
    const line=R.plan(...start,i),end=station(i);
    assert.ok(line?.length,'unreachable '+start+' → '+i);
    assert.ok(d(line[0],start)<1e-6&&d(line.at(-1),end)<1e-6,'wrong endpoints');
    for(let n=1;n<line.length;n++){
      const a=line[n-1],b=line[n],key=a[0]<b[0]||a[0]===b[0]&&a[1]<b[1]?a+';'+b:b+';'+a;
      if(tested.has(key))continue;
      tested.add(key);
      const m=Math.ceil(d(a,b)/.07);
      assert.ok(m>0,'duplicate waypoint');
      let y=S.floor(...a);
      for(let k=0;k<=m;k++){
        const x=a[0]+(b[0]-a[0])*k/m,z=a[1]+(b[1]-a[1])*k/m,h=S.floor(x,z);
        assert.ok(R.clear(x,z),'blocked at '+[x,z]+' while routing '+start+' → '+i);
        if(++probes%59===0)assert.ok(reference(x,z),'world collision '+[x,z]);
        assert.ok(Math.abs(y-h)<.2,'step at '+[x,z]);y=h;
      }
    }
    longest=Math.max(longest,length(line));rides++;
    return line;
  }
  // Check all ordered pairs including identical stations, then exercise
  // the jetty, the interior stairs, a tower landing and open woodland.
  const start=performance.now(),peak=check(station(0),5),ready=performance.now();
  assert.ok(length(peak)>500&&length(peak)<S.roadMetres*.55);
  const paved=peak.reduce((sum,p,i)=>sum+(i&&S.road(...p)<1.5?d(p,peak[i-1]):0),0);
  assert.ok(paved>.95*length(peak),'cut across the slope instead of following the carriageway');
  assert.ok(!peak.some(p=>R.walkOnly(...p)),'main road forces a dismount');
  for(let i=0;i<S.stations.length;i++){
    for(let j=0;j<S.stations.length;j++)check(station(i),j);
  }
  const pairs=performance.now();
  // At each entrance the first leg is the actual gateway approach.
  for(let i=22;i<=24;i++){
    const approach=S.mapTrails.find(a=>d(a[0],station(i))<.001);
    assert.ok(approach);
    const line=check(station(i),5);
    assert.ok(line.some(p=>d(p,approach[1])<1.5),'missed gateway '+i);
    assert.ok(!line.some(p=>R.walkOnly(...p)),'unnecessary dismount at '+i);
  }
  assert.ok(check(station(28),27).every(([x,z])=>Math.abs(z-174)<2.24),'missed island boardwalk');
  assert.equal(R.plan(-366,158,0),null,'starting in western lake');
  const t=S.tower;
  const gallery=check([t.x+3.7,t.z],11);
  assert.ok(length(gallery)>40&&gallery.some(p=>R.walkOnly(...p)));
  const yard=check(K.local(0,-29),21);
  assert.ok(yard.some(p=>R.walkOnly(...p)));
  assert.ok(check([-20,88],6).some(p=>S.pierAt(...p)));
  assert.ok(!check(station(15),21).some(p=>K.yard(...p)),'vehicle through temple');
  for(const p of [[-5,1],[-110,-78.5],[-87.1,-81],[-49.87,59.77],[-66.54,60.32],
      [-220,200],[-50,-184],[-490,-253]]){
    if(reference(...p))check(p,0);
  }
  // A legacy save on a near-vertical bank must not silently enable
  // the old unrestricted fallback, even when no other road is nearby.
  const ridden=new Set();
  function ride(start,goal,id){
    const path=R.rideTo(...start,goal,id);
    assert.ok(path?.length&&d(path[0],start)<1e-6,'wrong departure '+start);
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j],key=a+';'+b;
      if(ridden.has(key))continue;
      assert.ok(R.bikeLane(...a,...b),'illegal climb or dismount '+key);
      ridden.add(key);
    }
    assert.ok(!R.walkOnly(...path.at(-1)));
    return path.at(-1);
  }
  for(const p of [[-47.41,-71.73],[-45.02,-55.89]]){
    if(!reference(...p))continue;
    assert.equal(R.passage(...p,p[0]-.1,p[1]),R.BLOCKED);
    const foot=check(p,0);
    for(let j=1;j<foot.length;j++)assert.notEqual(R.passage(...foot[j-1],...foot[j]),R.BLOCKED);
    const gap=d(ride(station(0),p),p);
    assert.ok(gap>0&&gap<10,'unreachable bank '+gap);
  }
  const edge=ride(station(5),[t.x+3.7,t.z]);
  assert.ok(Math.abs(d(edge,[t.x,t.z])-t.stairOut-.5)<.1);
  const stops=S.stations.map((_,i)=>ride(station(0),station(i),i));
  assert.equal(R.rideTo(...station(7),station(0),0),null,'cached parking used as departure');
  for(const p of stops)for(let i=0;i<stops.length;i++){
    const end=ride(p,station(i),i);
    assert.ok(d(end,station(i))<=(i===7?.35:.01),'missed '+i+' from '+p);
  }
  assert.equal(R.plan(S.lake.x,S.lake.z,0),null);
  assert.equal(R.plan(...K.local(4,37),0),null);
  assert.equal(R.plan(...station(0),S.stations.length),null);
  assert.equal(R.plan(NaN,2,5),null);
  // Adding an obstacle after a season change must discard old road edges.
  const [x,z]=station(5);
  R.reset([...land.obstacles,{x,z,r:.6}]);
  assert.equal(R.plan(...station(4),5),null);
  R.reset(land.obstacles);
  assert.ok(R.plan(...station(4),5));
  console.log('PASS park routes',mobile?'winter touch':'summer desktop',
    {walks:rides,bikePairs:stops.length**2,probes,longest:Math.round(longest),firstMs:Math.round(ready-start),allPairsMs:Math.round(pairs-ready)});
  land.dispose();
}
