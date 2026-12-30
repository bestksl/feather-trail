// node tests/ai-motion.cjs — deterministic walking and scouting, without WebGL.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const filename=__dirname+'/../web/aiflock.js';
const angle=v=>Math.atan2(Math.sin(v),Math.cos(v));
const race={running:false,seen:()=>false};
const World={angle,scale:()=>540,wide:62};
let roll=0;
const math=Object.create(Math,{random:{value:()=>roll}});
const AI=vm.runInNewContext(fs.readFileSync(filename,'utf8')+';AiFlock',
  {World,Math:math,Trail:{floor:()=>0},habitats:[[],[],[],[],['大蜀山'],['夜观']],BirdRace:race,window:{BirdRace:race}},{filename});
function setup(count=1){
  World.clear=()=>true;
  const cam={x:0,z:0,yaw:0,w:1280,mm:62},people=[];
  for(let id=0;id<count;id++)people.push(AI.spawn(id,Number(id>=3),'AI'+id,cam,people));
  return {cam,people,p:people[0]};
}
for(const fps of [30,120]){
  const {p,people,cam}=setup();
  const b={x:0,y:0,z:-20,id:6,key:'rescue6',caseBird:true};
  const view=AI.watchLane(cam,b);
  Object.assign(p,{x:0,z:-3,homeX:0,homeZ:-3});
  for(let i=0;i<fps*3;i++){
    const {x,z}=p;
    AI.step(people,cam,[b],6,i/fps,1/fps,view);
    assert.ok(Math.hypot(p.x-x,p.z-z)<3.56/fps);
    assert.equal(p.focus,null,'AI must not report a staged bird');
  }
  assert.ok(Math.abs(view.side(p.x,p.z))>1.1,'step clear of the observation lane');
  assert.equal(view.side(0,2),Infinity,'behind the player');
  assert.equal(view.side(0,-24),Infinity,'beyond the subject');
  assert.equal(AI.watchLane(cam,{x:0,z:50}),null);
}
for(const fps of [15,24,30,60,90,120]){
  for(let radius=0;radius<=22;radius+=2){
    const {cam,p,people}=setup(),dt=1/fps;
    const x0=p.x,z0=p.z;
    World.clear=(x,z)=>Math.hypot(x-x0,z-z0+4)>radius/10;
    let speed=0;
    for(let i=0;i<9*fps;i++){
      const t=i*dt;
      if(i<5*fps)cam.z-=2*dt;
      const {x,z,step,yaw,forward,strafe}=p;
      AI.step(people,cam,[],6,t,dt);
      const travel=Math.hypot(p.x-x,p.z-z),v=travel/dt;
      assert.ok(World.clear(p.x,p.z));
      assert.ok(Math.abs(v-speed)<=6*dt+1e-7,'no sudden change of speed');
      if(t>1&&t<5)assert.ok(v>.1,'does not stop at a trunk');
      assert.ok(Math.abs(p.step-step-travel*4.6)<1e-8);
      assert.ok(Math.abs(angle(p.yaw-yaw))<=4.6*dt+1e-8);
      assert.ok(Math.abs(Math.hypot(p.forward,p.strafe)-1)<1e-8);
      if(!travel)assert.deepEqual([p.forward,p.strafe],[forward,strafe]);
      speed=v;
    }
    assert.ok(Math.hypot(p.x-x0,p.z-z0+10)<.15);
    assert.ok(!p.speed&&p.gait<.01);
  }
}
{
  const {cam,p,people}=setup(),x0=p.x,z0=p.z;
  World.clear=(x,z)=>Math.hypot(x-x0,z-z0+4)>1.2;
  for(let i=0;i<480;i++){
    if(i<120)cam.z-=2/60;
    AI.step(people,cam,[],6,i/60,1/60);
    if(i>300)assert.equal(p.speed,0,'settles near an occupied destination');
  }
  World.clear=()=>true;
  for(let i=480;i<720;i++)AI.step(people,cam,[],6,i/60,1/60);
  assert.ok(Math.hypot(p.x-x0,p.z-z0+4)<.15);
  p.z+=30;
  const z=p.z;
  AI.step(people,cam,[],6,12,1/60);
  assert.ok(Math.abs(p.z-z)<.1,'no teleport if left behind');
  cam.x+=50;
  AI.step(people,cam,[],6,12.1,.1);
  assert.ok(Math.hypot(p.x-cam.x,p.z-cam.z)<12,'regroup after station change');
}
{
  const {cam,p,people}=setup(7);
  const birds=[{id:6,x:0,y:1.6,z:-18},{id:7,x:0,y:1.6,z:-8}];
  race.running=true;
  for(let i=0;i<240;i++)AI.step(people,cam,birds,6,i/60,1/60);
  assert.equal(p.focus,6);
  assert.ok(people.slice(1).some(q=>q.focus===7));
  assert.ok(people.some(q=>q.team===1&&q.lift>.93&&q.activity==='跟拍'));
  const pose=JSON.stringify(people);
  AI.step(people,cam,birds,6,239/60,0);
  assert.equal(JSON.stringify(people),pose,'photo redraw must not advance animation');
}
{
  race.running=false;
  for(const blocked of [true,false]){
    let probes=0;
    World.peerSight=()=>{probes++;return !blocked};
    const {cam,p,people}=setup();
    const birds=[{id:6,key:'a',x:0,y:.72,z:-11},{id:7,key:'b',x:-3,y:1.7,z:-13}];
    let crouched=false,peak=0;
    for(let i=0;i<340;i++){
      AI.step(people,cam,birds,6,i/60,1/60);
      crouched ||= p.stance>.95&&p.lift>.93;
      peak=Math.max(peak,p.hop);
    }
    assert.ok(crouched);assert.equal(probes,1);
    assert.equal(p.hop,0);
    if(blocked){assert.equal(p.discovery,null);assert.equal(peak,0)}
    else{
      assert.ok(peak>.25&&peak<=.26);
      assert.equal(p.discovery.key,'a');
    }
    AI.step(people,cam,birds,6,6,1/60);
    assert.equal(p.focus,7,'tries another subject instead of always mirroring player');
    const rival=AI.spawn(3,1,'rival',cam,people);
    AI.celebrate(rival,birds[0],7);assert.equal(rival.discovery,null);
    p.discovery=null;roll=.9;AI.celebrate(p,birds[1],8);assert.equal(p.discovery,null);roll=0;
  }
}
{
  race.running=true;
  const {cam,p,people}=setup();
  const birds=[{id:19,key:19,x:0,y:2,z:-193},{id:19,key:'north',x:-3,y:2,z:-16}];
  for(let i=0;i<200;i++)AI.step(people,cam,birds,19,i/60,1/60);
  assert.equal(p.focusKey,'north','follow the nearby individual even with a distant namesake');
  assert.equal(p.activity,'跟拍');
}
{
  race.running=false;roll=.95;
  const {p,people,cam}=setup();
  for(let i=0;i<66;i++)AI.step(people,cam,[],6,i/60,1/60);
  assert.ok(Math.abs(p.look)>.35&&Math.abs(p.yaw)<.24,'scan without spinning the torso');
}
{
  const {p,people,cam}=setup();
  const birds=[{id:6,key:'tree',x:p.x+7,y:2,z:p.z-6}];
  let aimed=false,reviewed=false;
  for(let i=0;i<360;i++){
    AI.step(people,cam,birds,6,1.1+i/60,1/60);
    aimed ||= p.lift===1&&Math.abs(p.look)<.005;
    reviewed ||= p.review>.8&&p.lift<.1;
    assert.ok(Math.abs(p.look)<=.78);
  }
  assert.ok(aimed&&reviewed,'head settles at the finder, then checks the rear display');
}
console.log('PASS AI walking, detours, parked poses, station changes and race tracking');
