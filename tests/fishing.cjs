'use strict';
const assert=require('node:assert/strict'),T=require('../web/three.js');
const {Wildlife,Fishing,actor,impact}=require('./feeding-habitat.cjs');
const post=[0,1.54,0],shoal=[1,-.025,0],branch=[0,1.54,0];
const life={feeding:{line:0,posts:[post],shoals:[shoal],wet:()=>true},
  fish:[{cx:2.6,cz:.12,r:.44,flat:1,a:.4,bob:1,w:.3}]};
Wildlife.reset(4,false,1,[],life);
const roster=Wildlife.ids();
for(const id of [0,178,179,180,181,6,29,15,65,66,70,71,72,73,74,75,76,78,403]){
  const king=[0,178,179,180,181].includes(id);
  let missed=0,skipped=0,caught=0;
  const positions=new Set(),times=new Set();
  for(let phase=0;phase<30;phase++){
    const a=actor(id,king?post:shoal,phase),time=impact(a);
    if(time==null){skipped++;continue}
    const at=s=>Wildlife.sample(id,time+s,a);
    const before=at(-2.1),strike=at(.04),rise=at(.25);
    assert.ok(!before.fish&&strike.spray&&rise.spray);
    assert.equal(strike.spray.king,king);
    assert.ok(Wildlife.hunting(a,time)&&!Wildlife.hunting(a,time+3.2));
    assert.equal(rise.size,a.size);
    positions.add(rise.spray.z);times.add(time);
    if(king){
      const dive=at(-.024),bank=at(.42);
      assert.ok(before.y>dive.y&&dive.action.pitch<-1&&dive.action.spread===0&&!dive.fish);
      assert.ok(at(.079).submerged&&!rise.submerged);
      assert.equal(rise.mode,'flight');
      assert.ok(rise.action.pitch>.7&&rise.action.spread>.8&&bank.action.bank<-.25&&bank.y>rise.y);
      assert.equal(at(1.62).mode,'rest');
      assert.equal(at(1.62).fish,rise.fish);
    }else{
      assert.equal(strike.mode,'rest');
      assert.equal(strike.action.stage,'探颈啄鱼');
      assert.ok(strike.poseY<.8&&strike.y===shoal[1]&&!strike.submerged);
      assert.equal(!!rise.water.feet,id===6);
      assert.ok(!at(1.45).fish);
    }
    if(rise.fish){caught++;assert.equal(at(king?2.53:.97).action.stage,'吞鱼')}
    else{missed++;assert.ok(!at(.62).fish&&!at(1.3).fish)}
    const settled=at(3.1);
    assert.ok(!settled.fish&&!settled.spray);
    assert.deepEqual([settled.x,settled.y,settled.z],a.at);
    if(phase<4)for(const fps of [30,120]){
      for(let i=-fps;i<fps/4;i++)at(i/fps);
      assert.deepEqual(at(.25),rise,'AF and shutter sampled different poses');
    }
  }
  assert.ok(skipped&&missed&&caught&&positions.size>3&&times.size>3,'unchanging routine for '+id);
}
assert.deepEqual(Wildlife.ids(),roster);
for(const [id,point] of [[1,post],[177,post],[0,branch],[6,post],[0,shoal],[7,shoal],[29,post]]){
  for(let phase=0;phase<8;phase++)assert.equal(impact(actor(id,point,phase)),undefined);
}
const a=actor(0,post,1);
for(const ground of [{...life,fish:[]},{...life,feeding:{...life.feeding,wet:()=>false}}]){
  Wildlife.reset(4,false,1,[],ground);
  assert.equal(impact(a),undefined);
}
Wildlife.reset(4,true,1,[],life);
assert.equal(impact(a),undefined);
// Remote players must agree even if the two local sessions have different seeds.
const sessions=[.03,.88].map(seed=>Fishing.grounds(life,seed));
const remote={...a,path:[post,branch]};
for(let t=0;t<30;t+=.09){
  const poses=sessions.map(s=>{const p={x:0,y:post[1],z:0};s.pose(remote,t,p);return p});
  assert.deepEqual(...poses);
}
const scene=new T.Scene(),fx=Fishing.effects(scene);
fx.update(.08,1,0,3,true);
assert.ok(fx.ring.visible&&fx.splash.visible&&fx.splash.count===30);
fx.update(-1);assert.ok(!fx.ring.visible&&!fx.splash.visible);
const school=Fishing.school(scene,[{...life.fish[0],color:'#c9d5d2',size:.28}],0);
school.update(1);
const m=school.mesh.instanceMatrix.array,calm=m.slice();
Fishing.scatter(school.mesh,{age:.3,x:m[12],z:m[14],king:true});
assert.ok(m[13]<0,'fish stayed on surface during a dive');
school.update(1);assert.deepEqual(m,calm,'fish reaction accumulated between exposures');
console.log('PASS species feeding, misses, wading, splashes, repeat exposures and shared timing');

// The centre stays in the bill while the tail flicks during the return flight.
const catchFish=Fishing.catchMesh(),body=catchFish.geometry.attributes.position;
const rest=body.array.slice();
catchFish.userData.flex(.06);
let moved=false,held=0;
for(let i=0;i<body.count;i++){
  if(rest[3*i]===0){
    held++;
    assert.equal(body.getX(i),0);assert.equal(body.getY(i),rest[3*i+1]);
  }
  if(rest[3*i]<-.35&&Math.abs(body.getY(i)-rest[3*i+1])>.01)moved=true;
}
assert.ok(held>=4&&moved);
catchFish.userData.flex(0);assert.deepEqual(body.array,rest);
