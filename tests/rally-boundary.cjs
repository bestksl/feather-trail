// A flat, entirely walkable lawn isolates the road test from water,
// tree collisions, slope limits and the independent ranger speed check.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const cam={place:8,x:0,z:0,yaw:0};
let lane=(x,z)=>Math.abs(x)<=2;
const World={clear:()=>true,footing:()=>0,belowBridge:()=>false};
const ParkRoute={passage:()=>1,BLOCKED:-1};
const scope={cam,World,ParkRoute,Trail:{walkable:()=>true},Beiyan:{driveLane:(x,z)=>lane(x,z)},
  keys:new Set(),clamp:(v,a,b)=>Math.min(b,Math.max(a,v))};
const field=vm.runInNewContext(['rally','rallyfield'].map(n=>
  fs.readFileSync(__dirname+'/../web/'+n+'.js','utf8')).join('\n')+';RallyField',scope);
const reset=(x,z,yaw)=>{
  Object.assign(cam,{x,z,yaw,blocked:false,steep:false});
  return field.create();
};
function inspect(){
  const {x,z,yaw}=cam;
  for(const side of [-.79,.79])for(const axle of [-1.27,1.27]){
    assert.ok(lane(x+side*Math.cos(yaw)+axle*Math.sin(yaw),z+side*Math.sin(yaw)-axle*Math.cos(yaw)));
  }
  assert.ok(lane(x,z)&&field.clear(x,z,yaw));
}
reset(18,0,0);
assert.equal(field.startPoint(),undefined);
reset(2.7,0,0);
const spot=field.startPoint();
assert.ok(spot&&field.clear(spot.x,spot.z,spot.yaw));
assert.equal(cam.x,2.7);
assert.ok(field.clear(1.2,0,0));
assert.ok(!field.clear(1.25,0,0)); // centre and tyres on different surfaces
assert.ok(!field.clear(1,0,.32));
assert.ok(!field.clear(1,0,-.32));
let cases=0;
for(const fps of [12,24,30,60,90,120,144])for(const side of [-1,1])for(const dir of [-1,1]){
  const r=reset(0,0,side*Math.PI/2);
  r.gear=dir>0?6:0;r.speed=dir>0?55:-9;
  for(let i=0;i<fps;i++){
    field.drive(r,0,dir,1/fps,1);
    inspect();
    if(cam.blocked)break;
  }
  assert.ok(cam.blocked&&!cam.steep&&r.edge===dir&&r.speed===0);
  const x=cam.x;
  for(let i=0;i<fps;i++){
    cam.blocked=false;
    field.drive(r,0,dir,1/fps,1);
    assert.ok(cam.blocked&&r.edge===dir&&r.speed===0&&x===cam.x);
  }
  for(let i=0;i<Math.ceil(.42*fps);i++){
    cam.blocked=false;
    field.drive(r,0,-dir,1/fps,1);
    inspect();
  }
  assert.ok(!cam.blocked&&!r.edge&&r.speed*dir<0&&(cam.x-x)*dir*side<0);
  cases++;
}
// A fast car cannot jump a strip of lawn between two parallel roads.
lane=x=>Math.abs(x)<=2||Math.abs(x-5)<=2;
const crossing=reset(0,0,Math.PI/2);
crossing.speed=55;crossing.gear=6;
field.drive(crossing,0,1,.1,1);
inspect();
assert.ok(cam.blocked&&cam.x<.74&&crossing.speed===0);
lane=x=>Math.abs(x)<=2;
const slide=reset(0,0,0);
slide.gear=4;slide.speed=31;
for(let i=0;i<100&&!cam.blocked;i++){field.drive(slide,1,1,1/60,1);inspect()}
assert.ok(cam.blocked&&slide.edge===1&&Math.abs(cam.x)<1.21);
// Free driving changes lane access, not the map's surveyed road graph,
// swept collision, steep banks, or the outer water boundary.
for(const fps of [12,30,60,120,144])for(const dir of [-1,1]){
  reset(6,0,Math.PI/2);
  assert.ok(!field.startPoint()&&field.startPoint(false,null,true));
  const call=field.startPoint(true,null,true);
  assert.ok(call&&Math.hypot(cam.x-call.x,cam.z-call.z)>1.35);
  assert.equal(field.startPoint(true,()=>false,true),undefined,'recall cannot overlap another vehicle');
  const r=field.create(true);
  assert.ok(!field.clear(cam.x,cam.z,cam.yaw)&&r.dirt);
  r.gear=dir>0?6:0;r.speed=dir>0?55:-9;
  World.clear=(x,z,pad)=>dir*(x-6)+pad<7;
  for(let i=0;i<fps&&!cam.blocked;i++)field.drive(r,0,dir,1/fps,1);
  const travel=dir*(cam.x-6);
  assert.ok(cam.blocked&&!r.edge&&r.speed===0&&travel>4&&travel<5);
  World.clear=()=>true;
}
console.log('PASS WRC road boundaries:',cases,'forward/reverse stops and recoveries, spawn, grass median and drift.');
