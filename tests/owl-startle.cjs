// Real gaze clock and wildlife simulation with isolated, unoccupied perches.
// The camera can sample twice on one frame without triggering a second alarm.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict'),THREE=require('../web/three.js');
const source=['catalog','trail','wildlife','flight'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
function run(hz,{id=28,distance=6,screen=false,leave=false,miss=false,repeat=false}={}){
  let seed=8846;
  const math=Object.create(Math);
  math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const Shushan={perches:()=>[],stations:Array.from({length:20},()=>({x:0,z:0})),
    spots:i=>Array.from({length:5},(_,j)=>[(i-id)*48+4*j,2,-j])};
  const {Wildlife:w,BirdFlight:f}=vm.runInNewContext(source+'\n;({Wildlife,BirdFlight})',
    {Math:math,THREE,Shushan,TrailGS:{active:false}});
  w.reset(5,false,1);
  const watch=f.attention(()=>miss?.99:.35);
  const p=w.sample(id,0);
  const cam={walked:0,velocityX:0,velocityZ:0,x:p.x,y:1.62,z:p.z+distance,aiming:true,focusKey:id};
  const screened=()=>screen;
  const alarm=(a,t)=>watch.owlAlarm(a,t,cam,screened);
  let launch,turn,heard=0,seen=0,firstFlight;
  const emit=(type,i)=>{if(type==='wings'&&i===id)heard++};
  const notify=(level,i)=>{if(level===2&&i===id)seen++};
  for(let i=0;i<3*hz;i++){
    const t=i/hz;
    if(leave&&t>.98)cam.z=p.z+16;
    w.step(t,emit,cam,screened,notify,null,null,alarm);
    const a=w.sample(id,t);
    if(a.mode==='flight'){
      if(!launch){launch=t;firstFlight=[a.x,a.y,a.z];}
      watch.forget(id);
      assert.ok([a.x,a.y,a.z,a.action.shoulder].every(Number.isFinite));
      continue;
    }
    if(launch)continue;
    const sample=()=>watch.look(id,id,a,t,cam,[.7,.18],1,1,true,screened,.18);
    const gaze=sample();
    if(repeat){assert.equal(sample(),gaze);assert.deepEqual(w.sample(id,t),a)}
    if(gaze&&turn==null)turn=t;
  }
  if(screen||leave||miss||distance>10.5){
    assert.equal(launch,undefined);assert.equal(heard,0);assert.equal(seen,0);return;
  }
  assert.ok(turn>0&&launch>turn+.6&&launch<turn+1.6);
  assert.ok(Math.hypot(firstFlight[0]-p.x,firstFlight[1]-p.y,firstFlight[2]-p.z)<1e-8);
  assert.equal(heard,1);assert.equal(seen,1);
  return launch;
}
for(const id of [27,28]){
  for(const options of [{screen:true},{leave:true},{miss:true},{distance:11.5}])run(30,{id,...options});
  const first=run(30,{id}),second=run(120,{id,repeat:true});
  assert.ok(Math.abs(second-first)<.068);
  assert.equal(run(30,{id,repeat:true}),first);
}
console.log('PASS owl sighting, delayed takeoff, blocked/distant views and duplicate AF samples at 30/120 Hz');
// Check continuity from a crouched perching body to the first flight
// pose, then verify the actual wing mesh opens and the AF frame follows.
{
  const f=vm.runInNewContext(source+'\n;BirdFlight',{THREE,TrailGS:{active:false}});
  const camera=new THREE.PerspectiveCamera(18,16/9,.05,150);
  camera.position.set(0,2,6);camera.updateMatrixWorld();
  const cam={x:0,y:2,z:6,w:960,h:540};
  for(const id of [27,28]){
    const perch=f.rearOwl(id),fly=f.rearOwl(id,true);
    const a={x:0,y:2,z:0,dx:.12,dz:-.98,landed:1};
    const before=perch.project(a,camera,cam,1700,.42,{push:1,amount:0});
    a.action={enter:0,leave:1,bank:.1,shoulder:.56,tip:.32,pitch:.22,pull:.1};
    const project=()=>fly.project(a,camera,cam,1700,.42,{perchYaw:perch.perchYaw});
    const start=project();
    assert.ok(perch.q.angleTo(fly.q)<1e-6&&start.visible&&before.visible);
    const points=fly.geometry.attributes.position.array;
    assert.deepEqual(points.slice(0,perch.neck*3),perch.geometry.attributes.position.array.slice(0,perch.neck*3));
    for(const enter of [.06,.25,.54,1]){
      a.action.enter=enter;
      const pose=project();
      assert.ok(points.every(Number.isFinite)&&pose.visible&&pose.sw>start.sw);
      assert.ok(pose.bodyFocus&&pose.eye===pose.body);
    }
  }
}
