// Run with node tests/startle.cjs. Exercise the actual wildlife clock and
// flight paths with deterministic perches, without loading WebGL or a room.
const assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const source=['catalog','trail','wildlife'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
function setup(perches,CallTrail){
  let seed=1388;
  const math=Object.create(Math);
  math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const Shushan={perches:()=>[],spots:id=>id===18&&perches?perches:
    Array.from({length:12},(_,i)=>[id*40+i*4,1,0])};
  const sim=vm.runInNewContext(source+'\nWildlife',{Math:math,Shushan,CallTrail,TrailGS:{active:false}});
  sim.reset(4,true,1);
  return sim;
}
function viewer(x,stance=0,pace=1,z=0){
  return {x,z,y:1.62-.62*stance,stance,flushRadius:(2.6+.8*Math.abs(pace))*(1-.5*stance),
    velocityX:3.05*pace*(1-.44*stance)};
}
const sim=setup([[0,1,0],[9,1,0],[-7,1,0]]);
// The live radius comes from actual ground speed. Include the longer
// approach distances for open mountain and river sites here as well.
for(const base of [5.2,6.2])for(const stance of [0,1]){
  const scale=1-.5*stance,r=(base+1)*scale;
  const at=d=>sim.alarm(7,0,-.27,0,{...viewer(-d,stance),flushRadius:(base+.8)*scale});
  assert.equal(at(r+2.41),0);
  assert.equal(at(r+.01),1);
  assert.equal(at(r-.01),2);
}
// Also test callers that supply their own shorter radius.
for(const stance of [0,1]){
  const scale=1-.5*stance;
  for(const [id,y] of [[0,1.5],[7,-.251],[11,3.5],[18,.25]]){
    const r=scale*(id===18?3.74:3.6);
    const at=(d,cover=false)=>sim.alarm(id,0,y,0,viewer(-d,stance),()=>cover);
    assert.equal(at(r+2.41),0);
    assert.equal(at(r+2.39),1);
    assert.equal(at(r+.01),1);
    assert.equal(at(r-.01),2);
    assert.equal(at(r*.8,true),1);
    assert.equal(at(r*.75,true),2);
  }
  assert.equal(sim.alarm(0,0,1,0,viewer(-4,stance,-1)),0);
  assert.equal(sim.alarm(0,0,1,0,viewer(-4,stance,0)),0);
  assert.equal(sim.alarm(0,0,15,0,viewer(-.5,stance)),0);
}
const notices=[],sounds=[];
const notify=(level,id)=>notices.push([level,id]);
const emit=(type,id)=>sounds.push([type,id]);
// A nearby bird at the entrance should not fly away during loading, while
// turning in place or as the player starts walking away or passes it sideways.
for(const exit of [false,true]){
  const w=setup([[0,1,0],[9,1,0]]);
  const start={...viewer(-2,0,0),walked:0};
  w.step(0,emit,start,null,notify);
  w.step(.1,emit,{...start,yaw:Math.PI},null,notify);
  w.step(.2,emit,{...viewer(-2,0,1,.1),velocityX:0,velocityZ:3,walked:.1},null,notify);
  w.step(.3,emit,{...viewer(exit?-4.1:-2.2,0,-1),walked:exit?2.1:.2},null,notify);
  assert.equal(w.sample(18,.3).mode,'rest');
  assert.deepEqual(notices,[]);assert.deepEqual(sounds,[]);
  w.step(.4,null,{...viewer(exit?-3:-1.8),walked:3});
  assert.equal(w.sample(18,.4).mode,'flight');
}
// Expanded mountain and river sight lines. Still protected while walking
// away past 4 m, then flight once the photographer actually closes the gap.
{
  const w=setup([[0,1,0],[9,1,0]]);
  w.step(0,null,{...viewer(-4.25,0,0),flushRadius:3.8,walked:0});
  w.step(.1,null,{...viewer(-4.35,0,-1),flushRadius:4.6,walked:.1});
  assert.equal(w.sample(18,.1).mode,'rest');
  w.step(.2,null,{...viewer(-4,0,1),flushRadius:4.6,walked:.45});
  assert.equal(w.sample(18,.2).mode,'flight');
}
sim.step(.1,emit,viewer(-5),null,notify);
assert.deepEqual(notices,[[1,18]]);
sim.step(.2,emit,viewer(-2,1),null,notify);
assert.equal(sim.sample(18,.2).mode,'rest');
sim.step(.3,emit,viewer(-2),null,notify);
sim.step(.4,emit,viewer(-1),null,notify);
assert.equal(sim.sample(18,.4).mode,'flight');
assert.deepEqual(notices,[[1,18],[1,18],[2,18]]);
assert.deepEqual(sounds,[['wings',18]]);
sim.step(6);
assert.equal(sim.sample(18,6).x,9,'chose a route through the observer');

// Even a lone tree must support takeoff. Never teleport or evict a neighbour.
for(const points of [[[0,1,0]],[[0,1,0],[6,1,0]]]){
  const w=setup(points);
  w.step(.1,null,viewer(-1));
  assert.equal(w.sample(18,.1).mode,'flight');
  assert.ok(w.sample(18,1).x>0);
  w.step(6);
  const p=w.sample(18,6);
  assert.equal(p.mode,'rest');
  assert.equal(p.x,points.at(-1)[0]);
  w.step(6.1,null,viewer(p.x-1));
  assert.equal(w.sample(18,6.1).mode,'flight');
  w.step(12);
  assert.equal(w.sample(18,12).x,0,'previous perch should remain usable');
}

// Ducks may swim naturally, but an alarm must interrupt swimming at the
// current coordinates, including shore curvature and the bob on the water.
for(const swimming of [false,true]){
  const w=setup();
  w.reset(2,false);
  let t=0;
  if(swimming){
    while(t<200&&w.sample(7,t).mode!=='swim')w.step(t+=.1);
    assert.ok(t<200,'missing natural swim');
    t+=.9;
  }
  const before=w.sample(7,t);
  assert.equal(before.mode,swimming?'swim':'rest');
  w.step(t,null,viewer(before.x-2,0,1,before.z));
  const after=w.sample(7,t);
  assert.equal(after.mode,'flight');
  assert.ok(Math.hypot(after.x-before.x,after.y-before.y,after.z-before.z)<1e-6);
  assert.ok(w.sample(7,t+.5).air>0);
}

// A short-term visitor flies out, rather than becoming a permanent resident.
const visit=setup();
visit.reset(1,true);visit.invite([1]);
let t=0;
while(t<80&&(!visit.ids().includes(1)||visit.sample(1,t).mode!=='rest'))visit.step(t+=.1);
assert.ok(t<80);
const guest=visit.sample(1,t);
visit.step(t+.1,null,viewer(guest.x-1,0,1,guest.z));
assert.equal(visit.sample(1,t+.1).mode,'flight');
visit.step(t+12);assert.ok(!visit.ids().includes(1));
// A rotating catalogue encounter keeps its own identity through the flight.
assert.ok(visit.exchange(143));
const visitor=visit.sample(143,t+12);
visit.step(t+12.1,null,viewer(visitor.x-1,0,1,visitor.z));
assert.equal(visit.sample(143,t+12.1).mode,'flight');
visit.step(t+26);assert.ok(visit.ids().includes(143));

// Use the game's survey conversion for both listening and bearing. No
// renderer is started, and we can change the map during one test run.
function listener(position){
  const scripts=['hearing','parkroute','world'].map(name=>
    fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
  const state=vm.runInNewContext(scripts+'\nconst {cam}=World;({World,cam,CallTrail})',{
    THREE:require('../web/three.js'),Wildlife:{residents:[]},Shushan:{scale:.75},
    document:{getElementById(){}},matchMedia:()=>({matches:false})});
  Object.assign(state.cam,position);
  return state;
}
{
  const {World,cam,CallTrail:calls}=listener({x:0,y:0,z:0});
  const bird={x:0,y:18,z:-24,id:4,key:4};
  for(const place of [0,4,8,5,6,7,1,2,3]){
    cam.place=place;
    const mountain=place===4||place===5;
    const {az,el,range}=World.bearing(bird.x,bird.y,bird.z);
    assert.equal(range,mountain?40:30);
    assert.equal(az,0);assert.equal(el,Math.atan2(18,24));
    assert.equal(calls.local({...bird,y:0,z:50}),!mountain);
    calls.heard(4,4,2);
    assert.equal(calls.options([bird])[0].range,range);
    calls.start(bird);
    assert.equal(calls.cue([bird],1).range,range);
    assert.equal(!!calls.cue([{...bird,y:0,z:55}],2),!mountain);
    calls.reset();
  }
  console.log('PASS live map changes preserve heading and elevation, with metric song and tracking radii');
}

// Keep one keyed caller in its original territory through a real approach,
// ordinary moves and offscreen rotations. Other birds remain independent.
{
  const tracking=listener({x:0,y:1,z:0,w:640,h:320}).CallTrail;
  const w=setup([[0,1,0],[3,1,0],[6,1,0],[9,1,0]],tracking);
  tracking.start({id:18,key:18,x:0,y:1,z:0});
  let alarms=0,maxRange=0;
  for(let i=0;i<1600;i++){
    const t=i/10;
    w.step(t,null,viewer(-1),null,(level,id)=>{if(level===2&&id===18)alarms++});
    const b=w.sample(18,t);
    maxRange=Math.max(maxRange,Math.hypot(b.x,b.z));
  }
  assert.equal(alarms,1);
  assert.ok(maxRange>=3&&maxRange<4.6);
  const other={id:18,key:'second',x:120,y:1,z:0};
  assert.equal(tracking.cue([other],1).lastSeen,true);
  assert.equal(tracking.cue([other],1).range,0);
  assert.equal(tracking.cue([other,{...other,key:18,x:3}],2).range,3);
  tracking.start(other);
  assert.equal(tracking.tracks(18),false);
  w.step(165,null,viewer(0));
  assert.equal(w.sample(18,165).mode,'flight');
  tracking.reset();
  assert.equal(tracking.active(),null);

  w.reset(1,true);w.invite([1]);
  let t=0;
  while(t<90&&(!w.ids().includes(1)||w.sample(1,t).mode!=='rest'))w.step(t+=.1);
  assert.ok(t<90);
  const b=w.sample(1,t);
  tracking.start({...b,id:1,key:1});
  for(let i=0;i<300;i++)w.step(t+=.5,null,viewer(b.x-1,0,1,b.z));
  assert.ok(w.ids().includes(1));
  assert.ok(w.exchange(143));
  tracking.start({id:143,key:143});
  assert.ok(!w.exchange(145,143));
  tracking.clear();
  assert.ok(w.exchange(145,143));
  console.log('PASS persistent caller, bounded movement, single startle, keyed recovery and visitor protection');
}

// Depth sorting, camera direction and a distant namesake must not win
// over a nearby perch behind the photographer.
{
  const ear={x:0,y:1.6,z:0,w:844,h:390};
  const calls=listener(ear).CallTrail;
  const bird=(id,key,x)=>({id,key,x,y:ear.y,z:0});
  const far=bird(19,19,400),near=bird(19,'loop',-14),peer=bird(23,'second',21),edge=bird(21,21,60);
  const field=[far,edge,peer, {...bird(18,18,1),flight:true},{...bird(0,0,2),action:{feeding:true}},
    {...bird(7,7,3),water:{dive:true,feed:1}}, {...bird(2,2,0),y:302}];
  field.offscreen=[near];
  assert.equal(calls.nearest(field),near);
  assert.equal(calls.nearest(field,19),near);
  assert.equal(calls.nearest(field,20),undefined);
  assert.equal(calls.nearest([far]),undefined);
  assert.equal(calls.singer(field,id=>id!==23),near);
  assert.equal(calls.singer(field,()=>true,near),peer);
  assert.equal(calls.singer(field,id=>id===21),edge);
  assert.equal(calls.singer([far,field.at(-1)],()=>true),undefined);
  // Exercise the real field timer with no primary actor within earshot.
  const w=setup(),heard=[];
  for(let t=0;t<25;t+=.25)w.step(t,(event,...a)=>{if(event==='song')heard.push(a)},ear,null,null,null,
    ()=>calls.singer(field,id=>id===19));
  assert.ok(heard.length>=3&&heard.every(([id,x,y,z,key])=>id===19&&x===-14&&key==='loop'));
  calls.heard(19,'loop',4);
  calls.heard(23,'second',4);
  assert.deepEqual(Array.from(calls.options(field),o=>o.source.key),['loop','second']);
  calls.start(near);
  near.x=-61;
  assert.equal(calls.options(field).length,1);
  assert.equal(calls.cue(field,1).range,61);
  near.x=-73;
  assert.equal(calls.cue(field,2),null);
  assert.equal(calls.active(),null);
  near.x=-14;
  calls.start(near);
  assert.equal(calls.cue([far],3).lastSeen,true);
  calls.tick(2,true);
  assert.equal(calls.cue([far],6),null);
  assert.equal(calls.active(),null);
  console.log('PASS short-range voices, secondary perches, height, nearest heard first, range and stale expiry');
}

// Room actors and extra flock members share one species-wide cooldown.
// The client must never animate a launch ahead of the server command.
const room=setup(),requests=[],alerts=[];
const launch=id=>{requests.push(id);return true};
const hint=(level,id)=>alerts.push([level,id]);
const cam=viewer(18*40-2);
room.syncRoom(1);
room.step(1,null,cam,null,hint,launch);
const member=room.roomMember({id:18,key:'test',home:[cam.x+1,1,0],refuge:[cam.x+9,1,0],phase:1,size:1},0);
room.checkShared(member,cam,null,hint,launch);
room.step(1.1,null,cam,null,hint,launch);
assert.deepEqual(requests,[18]);assert.deepEqual(alerts,[]);
assert.equal(room.sample(18,1.1).mode,'rest');
room.syncRoom(1.3,{18:1.2});
room.step(1.3,null,cam,null,hint,launch);
room.step(1.4,null,cam,null,hint,launch);
assert.deepEqual(alerts,[[2,18]]);
assert.equal(room.sample(18,1.4).mode,'flight');
room.syncRoom(6.1,{18:1.2});
room.checkShared(member,cam,null,hint,launch);
assert.deepEqual(requests,[18]);
room.syncRoom(6.3,{18:1.2});
room.checkShared(member,cam,null,hint,launch);
assert.deepEqual(requests,[18,18]);
console.log('PASS approach warnings, half-distance crouch, flight, waterbirds, visitors and shared launches');
