// Count actual geometry submissions, including on repeated exposure passes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),THREE=require('../web/three.js');
const element=()=>({dataset:{},querySelector:()=>({style:{}}),setAttribute(){}});
const cam={w:844,h:390,x:0,y:1.6,z:0,yaw:0,pitch:0,place:4};
const env={window:{},THREE,document:{getElementById:element},$:element,store:{get:()=>''},
  World:{cam,scale:()=>390,footing:()=>0},cam,raised:0,hold:null,
  FieldDrive:{update(){}},LiveTags:{hide(){},frame(){}},LiveRoom:{step(){}},
  Trail:{floor:()=>0},habitats:[[],[],[],[],['大蜀山'],['夜观']],Atlas:{modeLabel(){}}};
const {PeerBody,AiFlock}=vm.runInNewContext(['wardrobe','peerbody','aiflock','peers']
  .map(f=>fs.readFileSync('web/'+f+'.js','utf8')).join('\n')+'\n;({PeerBody,AiFlock})',env);
const demo=env.window.PeerDemo;
demo.init();demo.online(true);
for(const hz of [30,60,120])for(const mode of ['lite','field']){
  const scene=new THREE.Scene();
  const p={id:1,live:true,x:0,z:-4,yaw:Math.PI/2,pitch:0,team:0,gait:1,lift:0,step:0,forward:1,strafe:0};
  demo.mode(mode);demo.realtime([p]);
  const frame=t=>demo.update(scene,cam,t,[]);
  frame(0);
  const mesh=scene.getObjectByName('Photographers'),pos=mesh.geometry.attributes.position;
  assert.equal(demo.stats().draws,2);
  assert.equal(demo.moving,true);
  let previous=pos.version;
  for(let i=1;i<=hz;i++){
    p.x=i*2/hz;p.step=p.x*4.6;
    frame(i/hz);
    assert.equal(pos.version,++previous,mode+' at '+hz+' Hz frame '+i);
    assert.equal(p.sprint,0,'ordinary walking must not blend into sprint');
    assert.equal(p.strideOffset,0,'walk keeps the recorded distance phase');
    frame(i/hz);
    assert.equal(pos.version,previous);
  }
  p.gait=0;frame(2);
  assert.equal(demo.moving,false);
  frame(3);assert.equal(pos.version,previous+1);
  env.raised=1;env.hold={};frame(4);assert.equal(mesh.visible,true);
  const probe=new THREE.Raycaster(new THREE.Vector3(p.x,1,0),new THREE.Vector3(0,0,-1),.01,5);
  assert.ok(demo.blocks(probe));
  probe.far=2;assert.ok(!demo.blocks(probe));
  env.hold=null;
  env.raised=0;frame(5);assert.equal(mesh.visible,true);
  demo.realtime([]);frame(6);assert.equal(mesh.visible,false);
}
console.log('PASS field and lite gait at 30, 60 and 120 Hz, still pose reuse and camera transitions');

// Stream real distance ticks for two live photographers. The reverse walker
// travels just as fast, but should not switch to a forward running pose.
const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,a+' != '+b);
for(const hz of [30,60,120]){
  const scene=new THREE.Scene(),frame=t=>demo.update(scene,cam,t,[]);
  const runner={id:1,live:true,x:-1.9,z:-4,yaw:Math.PI/2,pitch:0,team:0,gait:1,lift:0,
    step:0,forward:1,strafe:0,signalAt:0};
  const other={...runner,id:2,z:-6,yaw:-Math.PI/2,forward:-1};
  demo.realtime([runner,other]);frame(0);
  assert.notEqual(runner.footLead,other.footLead,'avoid synchronized marching across slots');
  const lead=runner.footLead;
  const pos=scene.getObjectByName('Photographers').geometry.attributes.position;
  const speed=3.8,dx=speed/hz;
  let phase=0;
  for(let i=1;i<=hz;i++){
    for(const a of [runner,other]){a.x+=dx;a.step+=dx*4.6}
    const last=runner.sprint;
    frame(i/hz);
    assert.equal(runner.footLead,lead,'the leading leg cannot change on a new frame');
    assert.equal(other.sprint,0);assert.equal(other.strideOffset,0);
    assert.equal(runner.signal,0,'a live pose cannot trigger a local discovery');
    assert.ok(runner.sprint>last&&runner.sprint-last<.3,'ease into a run');
    const next=runner.step-runner.strideOffset;
    const radians=(next-phase)/dx;
    assert.ok(radians>=2.55&&radians<=4.6,'no step reversal, reset or double advance');
    if(i===hz)near(radians,2.55,.001);
    phase=next;
    const before=[pos.version,runner.sprint,runner.strideOffset];
    frame(i/hz);
    assert.deepEqual([pos.version,runner.sprint,runner.strideOffset],before);
  }
  const offset=runner.strideOffset;
  runner.gait=other.gait=0;
  for(let i=1;i<=hz;i++){
    const previous=runner.sprint;
    frame(1+i/hz);
    assert.ok(runner.sprint>=0&&runner.sprint<=previous);
    near(runner.strideOffset,offset);
  }
  assert.ok(runner.sprint<.0001&&!demo.moving);
  runner.gait=1;runner.step+=4.6/hz;frame(2+1/hz);
  near(runner.step-runner.strideOffset-phase,4.6/hz,.00001);
  runner.step=0;frame(2+2/hz);
  assert.equal(runner.strideOffset,0);assert.equal(runner.sprint,0);
  runner.step=.5;frame(2+3/hz);assert.ok(runner.sprint>0);
  frame(3);assert.equal(runner.sprint,0);assert.equal(runner.strideOffset,0);
  demo.realtime([]);
}

// Check actual vertices, not only the animation flags. On level ground an
// ordinary stride has a planted boot. Mid-run there is a short aerial phase.
const actor={id:0,x:0,z:0,yaw:0,pitch:0,lod:0,gait:1,forward:1,step:Math.PI/2};
const stage=new THREE.Scene(),model=PeerBody.create(stage);
function pose(p){
  model.update([p],()=>0);
  const a=stage.getObjectByName('Photographers').geometry.attributes.position;
  return a.array.slice(0,a.updateRanges[0].count);
}
const foot=(v,n,axis)=>[0,1,2,3].reduce((h,j)=>h+v[(12*n+j)*3+axis],0)/4;
const walk=pose(actor),run=pose({...actor,sprint:1});
for(const leg of [0,1]){
  near(foot(walk,leg,1),0,.0001);
  near(foot(walk,leg,2),(leg?1:-1)*Math.asin(.965)/(.965*4.6),.0001);
  assert.ok(foot(run,leg,1)>.02&&Math.abs(foot(run,leg,2))>.35,'airborne with a longer stride');
}
assert.deepEqual(walk,pose({...actor,step:actor.step+1,strideOffset:1}));
assert.deepEqual(pose({...actor,gait:0,sprint:1}),pose({...actor,gait:0}));
// Relative leg length, weight transfer and heel/toe contacts are measured
// on the rendered mesh, not at the inputs to the walk cycle.
{
  const centre=(data,i,n)=>{
    const p=new THREE.Vector3();
    for(let j=i;j<i+n;j++)p.add(new THREE.Vector3().fromArray(data,j*3));
    return p.multiplyScalar(1/n);
  };
  const right=(step,z=0)=>{
    const data=pose({...actor,lod:2,step,z});
    // Each near trouser leg and boot has 211 vertices, without costume trim.
    const at=(i,n=7)=>centre(data,211+i,n);
    return {knee:at(0),hip:at(35),ankle:at(42),heel:at(149,8),toe:at(173,8)};
  };
  for(let i=-60;i<=60;i++){
    const t=Math.PI*i/60;
    const {knee,hip,ankle}=right(t,-t/4.6);
    if(Math.abs(t)<1)near(ankle.z,0,.0001);
    for(const d of [knee.distanceTo(ankle),knee.distanceTo(hip)])
      assert.ok(d>.40&&d<.412,'walking must not stretch either leg segment');
  }
  const push=right(Math.PI/2),land=right(-Math.PI/2);
  assert.ok(push.heel.y-push.toe.y>.04&&land.toe.y-land.heel.y>.025,'toe-off and heel strike');
  assert.ok(right(0).hip.x>right(Math.PI).hip.x+.04,'shift towards supporting leg');
  for(const direction of [-1,1]){
    const data=pose({...actor,step:direction*Math.PI/2});
    const hips=centre(data,20,4).z-centre(data,8,4).z;
    const shoulders=data[28*3+2]-data[30*3+2];
    assert.ok(hips*direction>.03&&shoulders*direction<-.03,'counter-rotation even at low detail');
  }
  const lite=pose({...actor,step:Math.PI});
  assert.ok(centre(lite,16,4).z<centre(lite,12,4).z-.1,'distant knee leads the recovering foot');
}
const kit={...actor,lod:2,skin:'ember',rig:32,gait:0};
assert.notDeepEqual(pose(kit),pose({...kit,signal:1}));
assert.deepEqual(pose({...kit,lift:1}),pose({...kit,lift:1,signal:1}),'both hands on the raised camera');

// Wide gaps between players and the long lens on a moving photographer
// exercise both the per-pose bounds and the exact mesh test.
{
  const people=stage.getObjectByName('Photographers');
  let rays=0,hits=0;
  for(const t of [0,.9,1.8]){
    model.update(Array.from({length:6},(_,i)=>({...kit,id:i,step:t+i,
      x:(i-2.5)*2.4+Math.sin(t+i)*.55,z:-4-(i%2),yaw:t-i*.45,
      lift:(i%3)*.5,gait:i%2,lod:i%3,sprint:i%2,hop:i%2?t*.3:0})),x=>x*.02);
    stage.updateMatrixWorld(true);
    for(let i=-15;i<=15;i++)for(const y of [.18,.77,1.28,1.6,2.1]){
      const ray=new THREE.Raycaster(new THREE.Vector3(0,y,0),
        new THREE.Vector3(i*.11,0,-1).normalize(),.02,i%7?12:3);
      const expected=ray.intersectObject(people,false).length>0;
      assert.equal(model.blocks(ray),expected);
      rays++;hits+=Number(expected);
    }
  }
  assert.ok(hits>0&&hits<rays/2);
  // Keep the geometry cache hot across pose changes, then switch lens
  // topology, seat and outfit in the same slots. Probe from inside and
  // outside the group, including rays that stop in front of a camera.
  const compare=ray=>{
    const expected=ray.intersectObject(people,false).length>0;
    assert.equal(model.blocks(ray),expected,'posed occlusion at ray '+rays);
    rays++;hits+=Number(expected);
  };
  for(let frame=0;frame<9;frame++){
    const near=frame%3,t=frame*.28;
    const rider=frame>=6?{base:.3,height:.813,bike:true,pilot:true,pedalPhase:t}:null;
    const one={...kit,x:Math.sin(t)*.22,z:-3,yaw:2.95+t*.28,step:t,lift:near*.5,stance:near===1?.9:0,
      pitch:Math.sin(t)*.4,rig:frame<3?32:128,skin:frame<3?'ember':'polar',wrap:frame<3?0:1,rider};
    model.update([one,{...kit,id:4,x:4,z:-6,lod:frame<6?1:2}],()=>0);
    stage.updateMatrixWorld(true);
    for(let i=0;i<84;i++){
      const y=.065+(i%21)*.093,x=one.x+Math.cos(i*3.52)*.34;
      const origin=new THREE.Vector3(0,y,i%11?-1:-3);
      const dir=new THREE.Vector3(x,.014*Math.sin(i),-3-origin.z).normalize();
      const near=i%7===0&&i%5!==0 ? 1.91 : .01;
      compare(new THREE.Raycaster(origin,dir,near,i%5?10:1.85));
    }
  }
  const straight=new THREE.Raycaster(new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,-1));
  straight.layers.set(3);compare(straight);
  straight.layers.set(0);
  people.position.x=.5;stage.updateMatrixWorld(true);compare(straight);
  people.position.x=0;stage.updateMatrixWorld(true);
  model.hide();
  assert.equal(model.blocks(new THREE.Raycaster()),false);
  console.log('PASS photographer occlusion matches Three,',hits,'hits in',rays,'rays');
}

// Exercise the actual local follow and discovery paths, with no socket.
let crew;
Object.assign(env,{ready:true,target:null,BirdRace:{running:false},dialog:{open:false},
  Math:Object.assign(Object.create(Math),{random:()=>0}),
  camera:{classList:{contains:()=>false}},FieldInsects:{searching:false},Macro:{active:false},
  birds:[{name:'翠鸟'}],CallTrail:{local:b=>!!b,find:(group,d)=>group.find(b=>b.key===d.key)}});
Object.assign(env.World,{wide:62,clear:()=>true,peerSight:()=>true,angle:a=>Math.atan2(Math.sin(a),Math.cos(a)),
  bearing:()=>({az:.5,range:8})});
env.FieldDrive.update=(_scene,_t,people)=>{crew=people};
env.store.get=k=>k==='aiSquad'?'0,3':'';
cam.mm=62;
demo.online(false);demo.init();
const field=new THREE.Scene(),step=(t,birds=[])=>demo.update(field,cam,t,birds);
step(0);
const [ally,rival]=crew;
for(let i=1;i<=90;i++){cam.z-=3.4/60;step(i/60)}
assert.ok(ally.sprint>.7&&ally.strideOffset>0,'AI catches up on foot');
for(let i=91;i<=330;i++)step(i/60);
assert.ok(ally.sprint<.001&&ally.gait<.001,'AI stops after catching up');
const bird={id:0,key:'local',x:ally.x,y:3,z:ally.z-6};
AiFlock.celebrate(ally,bird,5.6);
AiFlock.celebrate(rival,bird,5.6);
assert.equal(ally.discovery.key,bird.key);assert.equal(rival.discovery,null);
step(5.6,[bird]);assert.equal(ally.signalAt,5.6);
assert.equal(rival.signalAt,undefined);
for(let i=1;i<=32;i++)step(5.6+i/50,[bird]);
near(ally.signal,1);assert.equal(rival.signal,0);
for(let i=33;i<=66;i++)step(5.6+i/50,[bird]);
assert.equal(ally.signal,0,'return hand to the lens after the discovery cue');

// A station change reuses the same photographer object. Even when both
// stride counters are zero, the old cue must not rebound on the next tick.
function checkReset(t){
  for(const at of [t,t+.02]){
    step(at);
    assert.equal(ally.signal,0,'do not point at a bird from the previous station');
    assert.equal(ally.signalAt,undefined);
    assert.equal(ally.strideOffset,0);assert.equal(ally.sprint,0);
  }
}
cam.z-=15;step(7);
ally.signalAt=7;
step(7.32);step(7.64);
near(ally.signal,1);assert.equal(ally.step,0);assert.equal(ally.lastStride,0);
cam.z-=15;checkReset(7.66);
// A long pause resets the animation without replacing the actor or
// changing station. Its elapsed cue time is still within the 1.28s window.
ally.signalAt=7.68;step(7.84);assert.ok(ally.signal>0);
checkReset(8.34);
console.log('PASS live and local sprint, stride continuity, stopping and ally-only discovery gesture');
