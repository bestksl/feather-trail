// node tests/soaring.cjs — real perspective projection and flight geometry,
// no WebGL context or network needed.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../web/'+name+'.js'),'utf8');
const noop=()=>{};
const sim=vm.createContext({
  window:{},document:{getElementById:()=>({clientWidth:844,clientHeight:390,getContext:()=>({}),addEventListener:noop})},atob,
  THREE:{...require('../web/three.js'),WebGLRenderer:class{shadowMap={};setPixelRatio(){}setSize(){}setDrawingBufferSize(){}}},
  SceneQuality:{},location:{protocol:'file:'},devicePixelRatio:1,matchMedia:()=>({matches:false}),Atlas:{season:1},
  Image:class{width=300;height=320;set src(url){queueMicrotask(()=>this.onload())}},
  Shushan:{peak:56,create:()=>({occluders:[],setSplats:noop,terrainAt:()=>1}),floor:()=>1},
  camera:{classList:{toggle:noop}},$:()=>({setAttribute:noop}),toast:noop,lens:noop,
  acquire:null,ready:true,dialog:{open:false},tele:380,roomSeconds:undefined
});
const {Soaring,Sky,World,Pursuit,cam}=vm.runInContext(
  ['files','catalog','wildlife','soaring','flight','cadence','occlusion','world','pursuit'].map(source).join('\n')+
  `\nconst cam=World.cam;
  // Keep this isolated from the random resting birds that require map assets.
  Wildlife.reset=()=>{};
  Object.defineProperty(Wildlife,'roomTime',{get(){return roomSeconds}});
  ({Soaring,Sky:Wildlife,World,Pursuit,cam})`,sim);
// Use the shipped tower dimensions. Its viewing deck is below the mast.
const tower=sim.Shushan.tower=vm.runInNewContext(source('shushan')+';Shushan.tower',{THREE:sim.THREE});
const summit={place:4,x:-44.65,y:57.62,z:0,pitch:-.20,yaw:Math.PI/2,mm:62,w:844,h:390};
const frames=(t,view=summit)=>{
  const group=[];
  Soaring.append(group,t,view,({id},_,s,key)=>({id,key,...s,visible:true}),World.birds);
  return group;
};
const lower=t=>frames(t).filter(b=>b.key.startsWith('soar-'));
(async()=>{
  for(const p of [0,1,2,3,5]){
    let loads=0;
    await Soaring.visit(p,1,()=>loads++);
    assert.equal(loads,0,'unexpected download');
    assert.equal(Soaring.ids().length,0);
  }
  for(const season of [0,1,2,3]){
    const loaded=[];
    await Soaring.visit(4,season,(keys,priority)=>{
      assert.equal(priority,'low');loaded.push(...keys);
    });
    assert.deepEqual(loaded,[164,[175,166,162,170][season],160]);
    for(const id of Soaring.ids()){
      assert.equal(Sky.flightModel(id),30);assert.ok(Sky.present(id,season));
    }
  }
  let release;
  const pending=Soaring.visit(4,1,([id])=>id===164&&new Promise(r=>{release=r}));
  assert.equal(frames(5).length,0);
  Soaring.visit(5,1,noop);release();await pending;
  assert.equal(frames(5).length,0,'stale loads after scene change');
  await Soaring.visit(4,1,([id])=>{if(id===164)throw Error('missing bird')});
  assert.deepEqual(frames(4).map(b=>b.id),[166,166,166]);
  await Soaring.visit(4,1,()=>Promise.reject(Error('missing bodies')));
  assert.equal(frames(4).length,0);
  await Soaring.visit(4,1,noop);
  sim.roomSeconds=0;
  assert.deepEqual(frames(40),frames(10));
  assert.ok(frames(5).every(b=>b.shared));
  sim.roomSeconds=undefined;
  const phases=new Set(),wings=new Set();
  let prev=lower(0);
  for(let i=1;i<=3600;i++){
    const now=lower(i/30);
    for(const [j,b] of now.entries()){
      const last=prev[j];
      assert.equal(b.key,'soar-'+b.id);
      assert.ok(!b.shared&&!b.guest&&b.mode==='flight');
      assert.ok(b.x>=-20&&b.x<=4&&Math.abs(b.z)<=10&&b.y>=48&&b.y<=60);
      assert.ok(Math.hypot(b.x-last.x,b.y-last.y,b.z-last.z)<7.5/30);
      assert.ok(Number.isFinite(b.action.pitch)&&Number.isFinite(b.action.pull));
      assert.ok((last.dx*b.dz-last.dz*b.dx)*b.action.bank>0,'bank into the orbit');
      phases.add(b.action.stage);wings.add(b.wing);
    }
    prev=now;
  }
  assert.equal(phases.size,3);assert.equal(wings.size,3);

  // A build without precomputed silhouettes still exercises projection.
  for(const id of Soaring.ids())sim.window.XY_FILES.af[id]??=[];
  World.resize();World.center(4);
  await Soaring.visit(4,1,World.preload);
  assert.equal(World.flock(1).length,0,'visible outside summit');
  Object.assign(cam,summit);
  assert.equal(Pursuit.flying,false);
  let rear=0,pupils=0;
  // Validate the projection independently with the orbit tangent in world
  // space. At the far end of a turn the back of the head hides the eyes.
  function checkFocus(b){
    const dx=cam.x-b.x,dy=cam.y-b.y,dz=cam.z-b.z;
    const forward=new sim.THREE.Vector3(1,0,0).applyQuaternion(b.rig.q);
    const side=new sim.THREE.Vector3(0,0,1).applyQuaternion(b.rig.q);
    const toward=new sim.THREE.Vector3(dx,dy,dz).normalize();
    const back=toward.dot(forward)<-.5&&Math.abs(toward.dot(side))<.36;
    assert.equal(World.eyeVisible(b,sim.group),!back,b.key+' pupil vs bearing');
    assert.ok(World.focusPoint(b,sim.group),b.key+' dropped from AF');
    assert.equal(b.bodyFocus,back,b.key+' focus plane');
    assert.equal(b.focusAnchor===b.eye,!back);
    back?rear++:pupils++;
  }
  for(let t=0;t<36;t+=.25){
    Object.assign(cam,summit);
    const wide=World.flock(t);
    assert.equal(wide.length,2,'not visible from summit overlook');
    for(const b of wide){
      Object.assign(cam,summit);
      World.project();
      const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*b.eye[1];
      const [yaw,pitch]=World.point(x,y);
      Object.assign(cam,{yaw,pitch,mm:380});
      sim.group=World.flock(t);
      const target=sim.group.find(o=>o.key===b.key);
      checkFocus(target);
      assert.equal(Pursuit.choose(null)?.key,b.key);
      // Different species used to fill almost the same frame at 380 mm.
      // Check the new bill-to-tail scales as well as projected framing.
      const axis=target.id===164?.65*.92:.42;
      assert.ok(Math.abs(target.length-axis*(target.id===164?.886:1.14))<1e-6);
      assert.ok(target.sw>cam.h*.05&&target.sw<cam.h*.25);
    }
  }
  World.trim();
  Object.assign(cam,summit);
  assert.equal(World.flock(3).length,2,'encounters evicted flight plumage');

  const gallery={...summit,x:tower.x+tower.deckOut-.45,z:tower.z,y:tower.top+1.62,pitch:.60};
  const above=(t,view=gallery)=>frames(t,view).filter(b=>b.key.startsWith('tower-soar-'));
  sim.roomSeconds=11;
  assert.deepEqual(above(10),above(100,{...gallery,x:tower.x-tower.stairOut,y:tower.base+4}),
    'same sky from the far stairs and the gallery, even for a late join');
  sim.roomSeconds=undefined;
  const last=above(0);
  for(let i=1;i<=3600;i++){
    const pair=above(i/30);
    assert.equal(pair.length,2);
    const visible=frames(i/30,gallery);
    assert.equal(new Set(visible.map(b=>b.key)).size,visible.length);
    for(const [j,b] of pair.entries()){
      assert.ok(b.action.aboveHaze&&b.y>(j?tower.top+11:tower.perch+3));
      assert.ok(Math.hypot(b.x-tower.x,b.z-tower.z)>tower.stairOut+12);
      const prev=last[j];
      assert.ok(Math.hypot(b.x-prev.x,b.y-prev.y,b.z-prev.z)<10/30,'smooth tower pass');
      assert.ok((prev.dx*b.dz-prev.dz*b.dx)*b.action.bank>0);
      last[j]=b;
    }
  }
  for(const season of [0,1,2,3]){
    await Soaring.visit(4,season,World.preload);
    for(let t=0;t<88;t+=.5){
      Object.assign(cam,gallery);
      const wide=World.flock(t).filter(b=>b.key.startsWith("tower-soar-"));
      assert.equal(wide.length,2,'both tower birds visible facing east and up');
      for(const b of wide){
        assert.ok(b.key.startsWith('tower-soar-')&&Sky.present(b.id,season));
        Object.assign(cam,gallery);
        World.project();
        const [yaw,pitch]=World.point(b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]);
        assert.ok(pitch>.16&&pitch<1.23,'within a handheld upward tilt');
        Object.assign(cam,{yaw,pitch,mm:600,frame:.6});
        sim.group=World.flock(t);
        const subject=sim.group.find(o=>o.key===b.key);
        checkFocus(subject);
        assert.equal(Pursuit.choose(null)?.key,b.key);
        const extent=Math.max(subject.sw,subject.sh)/cam.h;
        assert.ok(extent>(subject.id===164?.04:.06)&&extent<.35);
        cam.frame=1;
      }
    }
  }
  assert.equal(rear+pupils,1696);
  assert.ok(rear>150&&pupils>1300,'check both the back and the visible pupils');
  console.log('PASS continuous AF through the orbit',{rear,pupils});
  // A fishing pass has one contact per lap, then a recovery or a miss.
  for(const [x,z,period,first] of [[12,3,41,11],[-20,89,37,7]]){
    const view={place:4,x,z},hunter=t=>frames(t,view).find(b=>b.key==='hunt-160');
    let peakSpeed=0,slowest=99;
    for(let j=0;j<3;j++){
      const impact=first+j*period,b= hunter(impact);
      assert.ok(b&&b.id===160&&Math.abs(b.y+.24)<1e-5);
      assert.equal(b.action.catchFish,j!==1);
      assert.equal(hunter(impact-.8).action.stage,'俯冲');
      assert.ok(hunter(impact+.7).y>0);
      for(let k=-210;k<=180;k++){
        const t=impact+k/60,a=hunter(t),b=hunter(t+1/60);
        const speed=60*Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
        assert.ok(a.y>=-.241&&speed<23);
        peakSpeed=Math.max(peakSpeed,speed);slowest=Math.min(slowest,speed);
      }
    }
    assert.ok(peakSpeed>14&&slowest<2);
    console.log('PASS three osprey strikes',x,z,slowest.toFixed(1),peakSpeed.toFixed(1));
  }
  const transit=frames(15,gallery).find(b=>b.action.stage==='过境');
  assert.ok(transit&&Math.hypot(transit.dx,transit.dz)>12);
  await Soaring.visit(5,1,noop);
  assert.equal(frames(0,{...gallery,place:5}).length,0,'no daytime raptors at night');
  console.log('PASS both tower altitudes, 120 s continuous orbits and 1408 seasonal 600 mm flight AF checks');
  console.log('PASS summit seasons, failed/late loads, shared clock, 120 s orbits and 288 projected 380 mm flight AF checks');
})().catch(e=>{console.error(e);process.exitCode=1});
