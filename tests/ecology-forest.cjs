// Build the default mountain (not the 4.0 fallback), with physical walkway and flight clearance.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={getElementById:()=>({}),createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['catalog','wildlife','flight','world','trail','fishing','green','groundcover','woodland','ridge','patina','kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','monkeypark','foothills','foothills5','dashu','dashu5data','dashu5','dashuscene','dashu5gates','dashu5polish','forestlod','dashu5scene','shushan','parkroute']
  .map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
let seed=2085;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const {S,W,P,Trail,BirdFlight,World}=vm.runInNewContext(sources+'\n;({S:Shushan,W:Wildlife,P:ParkRoute,Trail,BirdFlight,World})',
  {window:{},THREE,Math:math,URLSearchParams,location:{search:'?map=shushan'},atob,document,matchMedia:q=>({matches:q.includes('coarse')})});
const scene=new THREE.Scene(),land=S.create(scene,images,false,1);
assert.ok(S.v5&&S.nests().length&&land.localBirds.includes(22));
console.log('Summer broods',S.nests().map(n=>S.stations[n.stop].name));
const rig=BirdFlight.thrush(),camera=new THREE.PerspectiveCamera(18,16/9,.05,150);
const heads=scene.children.filter(o=>o.name==='乌鸫雏鸟'),worm=scene.getObjectByName('亲鸟衔虫');
assert.equal(heads.length,3,'all nurseries should share one rig');
const scale=heads[0].scale.x;
assert.ok(heads.every(h=>h.scale.x===.62));
for(const n of S.nests()){
  assert.ok(n.y>S.ground(n.x,n.z)+1);
  const near=land.obstacles.filter(o=>Math.abs(o.x-n.x)<12+o.r&&Math.abs(o.z-n.z)<9+o.r);
  let hit=0;
  for(let i=0;i<241;i++){
    const t=24+i/24-n.offset;
    land.parents(t,n,p=>{
      if(near.some(o=>(o.top??Infinity)>p.y&&Math.hypot(p.x-o.x,p.z-o.z)<o.r+.08)||p.y<S.ground(p.x,p.z)+.1)hit++;
    });
  }
  assert.equal(hit,0,'blocked nest approach at '+S.stations[n.stop].name);
  camera.position.set(n.x,n.y+.48,n.z+3);
  camera.lookAt(n.x,n.y+.21,n.z);camera.updateMatrixWorld();
  const clock=s=>24+s-n.offset;
  const read=s=>{
    const list=[];
    land.parents(clock(s),camera.position,(a,key)=>list.push({...a,key}));
    assert.ok(list.length<2);
    return list[0];
  };
  const turns=[];
  for(const [s,stage] of [[1.55,'归巢'],[2.79,'守巢'],[3,'守巢'],[4.08,'喂雏'],[8,'离巢'],[14,undefined],[28.08,'喂雏'],[52.08,'喂雏'],[76.08,'喂雏']]){
    const p=read(s);
    assert.deepEqual(p,read(s));
    assert.equal(p?.action.stage,stage);
    if(!p?.gait)continue;
    assert.equal(p.size,1);
    const frame=rig.project(p,camera,{w:960,h:540},1600,World.birds[22].length*p.size);
    assert.ok(frame.visible&&frame.eye.every(x=>x>0&&x<1));
    land.tend(clock(s),camera,[{...p,rig}],false);
    const target=p.action.chick;
    assert.ok(heads.every(h=>h.visible&&h.children[0].scale.y>.66)&&worm.visible);
    if(s===2.79)assert.ok(p.gait.cock>.6);
    if(stage==='喂雏'){
      assert.equal(worm.scale.x,scale);
      turns.push(target);
      const gape=heads[target].children[0].localToWorld(new THREE.Vector3(-.039,-.006,0));
      assert.ok(gape.distanceTo(rig.bill)<.004,'missed open gape '+gape.distanceTo(rig.bill));
      const sample=dt=>{
        const after=read(s+dt);
        rig.project(after,camera,{w:960,h:540},1600,World.birds[22].length*after.size);
        land.tend(clock(s+dt),camera,[{...after,rig}],false);
      };
      const mouth=heads[target].children[0];
      assert.ok(mouth.scale.y>.97);
      sample(.45);
      assert.ok(!worm.visible&&mouth.scale.y<.3);
      const lifted=heads[target].position.y;
      assert.ok(heads.every((h,i)=>i===target||h.children[0].scale.y>.65));
      sample(1.05);
      assert.ok(lifted-heads[target].position.y>.045*scale);
      sample(0);
      assert.ok(worm.visible&&mouth.localToWorld(new THREE.Vector3(-.039,-.006,0)).distanceTo(rig.bill)<.004);
    }
  }
  assert.equal(new Set(turns.slice(0,3)).size,3);
  assert.equal(turns[0],turns[3]);
  // Run the same camera path forwards and backwards. A fast footstep
  // should only affect the post-feed check, even at very close range.
  function detail(s,velocityZ=0,flushRadius=5.2,reduce=false){
    const group=[];
    land.parents(clock(s),{...camera.position,velocityZ,flushRadius},(a,key)=>{
      if(!a.gait)return;
      rig.project(a,camera,{w:960,h:540},1600,World.birds[22].length*a.size);
      group.push({...a,key,rig});
    });
    land.tend(clock(s),camera,group,reduce);
    return {p:group[0],ys:heads.map(h=>(h.position.y-n.y)/scale),
      mouths:heads.map(h=>h.children[0].scale.y),yaw:heads.map(h=>h.rotation.y)};
  }
  for(let k=0;k<3;k++){
    const meal=k*24,index=turns[k],other=(index+1)%3;
    const first=detail(meal+1.22),last=detail(meal+1.7);
    assert.ok(first.ys[index]-last.ys[index]>.018&&first.mouths.every(v=>v<.3));
    assert.ok(last.ys[(index+2)%3]-first.ys[(index+2)%3]>.018);
    const track=detail(meal+4.08,-2);
    assert.equal(track.p.action.guard,0);
    for(const [j,h] of heads.entries())if(j!==index){
      const angle=Math.atan2(rig.bill.z-h.position.z,Math.max(.014,h.position.x-rig.bill.x));
      assert.ok(Math.abs(track.yaw[j]-Math.max(-1.1,Math.min(1.1,angle)))<.24);
    }
    const watch=detail(meal+5.7,-1.6);
    assert.equal(watch.p.action.stage,'护巢警戒');
    assert.ok(watch.p.gait.heading>.45&&watch.p.gait.dip<0&&watch.mouths.every(v=>v<.3));
    const leave=detail(meal+5.7,1.6),soft=detail(meal+5.7,-1.6,2.6);
    assert.equal(leave.p.action.guard,0);
    assert.equal(soft.p.action.guard,0);
    assert.ok(Math.max(...leave.mouths)>.68);
    const peek=detail(meal+11.9),rest=detail(meal+14.2),low=detail(meal+11.9,0,5.2,true);
    assert.ok(peek.ys[other]-low.ys[other]>.027&&low.ys[index]-rest.ys[index]>.013);
    assert.ok(peek.mouths.every(v=>v<.3)&&rest.mouths.every(v=>v<.3));
  }
  land.tend(clock(14),camera,[],false);
  assert.ok(heads.every(h=>h.children[0].scale.y<.3));
  camera.position.z+=25;
  land.tend(clock(4),camera,[],false);
  assert.ok(heads.every(h=>!h.visible)&&!read(4));
}
P.reset(land.obstacles);
const bark=land.obstacles.filter(o=>o.bark).map(o=>o.bark);
const space={birds:World.birds,floor:Trail.floor,someInBox:P.someInBox};
W.reset(4,false,1,bark,land.lakeLife,land.roost.members,space);
W.populate(W.lineup(4,1));
for(const id of [3,10,19])console.log('5.0',World.birds[id].name,land.roost.members.filter(a=>a.id===id&&a.at.tangent!=null).map(a=>S.stations[a.stop].name).join('、'));
const actions=new Map();
function note(id,p){
  if(!actions.has(id))actions.set(id,new Set());
  if(p.action)actions.get(id).add(p.action.stage);
  assert.ok(Number.isFinite(p.x+p.y+p.z));
}
function hasStages(id,stages){
  for(const stage of stages)assert.ok(actions.get(id)?.has(stage),World.birds[id].name+' missing '+stage);
  console.log(World.birds[id].name,stages.join(' / '));
}
for(const a of land.roost.members.filter(a=>[3,10,19].includes(a.id)&&a.at.tangent!=null)){
  let reach=0;
  for(let i=0;i<140;i++){
    const p=land.roost.sample(a,i/60);
    assert.deepEqual(land.roost.sample(a,i/60),p);
    note(a.id,p);
    const dx=p.x-a.at[0],dz=p.z-a.at[2];
    assert.ok(Math.abs(dx*Math.sin(a.at.tangent)-dz*Math.cos(a.at.tangent))<1e-6);
    assert.ok(p.y>=a.at[1]-.008);
    reach=Math.max(reach,Math.hypot(dx,dz));
  }
  assert.ok(reach>.09&&reach<.1);
}
for(const id of [3,10,19])hasStages(id,['跳枝','探枝觅虫']);
const perch=W.sample(11,0);
assert.ok(perch.trunk);
const radius=p=>Math.hypot(p.x-p.trunk[0],p.z-p.trunk[1]);
let moved=false;
for(let i=0;i<=200;i++){
  const t=i/30;
  const p=W.sample(11,t);
  note(11,p);
  assert.deepEqual(p,W.sample(11,t));
  assert.ok(Math.abs(radius(p)-radius(perch))<1e-6);
  if(Math.hypot(p.x-perch.x,p.z-perch.z)>.1)moved=true;
}
assert.ok(moved);
hasStages(11,['绕干','叩击']);
W.invite([5]);
const visits=new Set();
// Changing stations moves the camera instantly. A guest already there
// completes its visit around the original perch before a new one arrives.
let origin=null;
for(let i=0;i<3000;i++){
  const t=i/20;
  const st=S.stations[i<1000?0:i<2000?2:7];
  W.step(t,null,{x:st.x,y:S.floor(st.x,st.z)+1.62,z:st.z,yaw:st.yaw,pitch:0,w:960,h:540});
  if(W.ids().includes(5)){
    const p=W.sample(5,t);
    note(5,p);
    origin??=st;
    assert.ok(Math.hypot(p.x-origin.x,p.z-origin.z)<60,'blue magpie not local');
    if(p.mode==='rest'&&origin===st)visits.add(st.name);
  }else origin=null;
}
assert.ok(visits.size);
console.log('Blue magpie landings',...visits);
hasStages(5,['穿林']);
W.reset(0,false,1);
let home,chase,returned=false,intercept=Infinity;
for(let i=0;i<2100;i++){
  const t=i/25;
  W.step(t);
  const p=W.sample(2,t);
  note(2,p);
  if(p.action?.gnat!=null)intercept=Math.min(intercept,Math.abs(p.action.gnat));
  if(p.mode==='rest'){
    if(chase){
      assert.ok(Math.hypot(p.x-home.x,p.y-home.y,p.z-home.z)<1e-6,'redstart missed branch');
      returned=true;
      break;
    }
    home=p;
  }else if(p.action.stage==='扑虫')chase=true;
}
assert.ok(returned);
assert.ok(intercept<.022,'redstart missed the insect');
hasStages(2,['扑虫','折返']);
P.reset([]); World.clear=P.clearOfObstacles;
W.reset(1,false,3);
W.populate(W.lineup(1,3));
for(let i=0;i<500;i++){
  const t=i/25;
  W.step(t);
  note(13,W.sample(13,t));
}
hasStages(13,['探啄','仰头吞咽']);
console.log('PASS v5 summer brood feeding, gape/AF, branch contacts and natural forest flights');
