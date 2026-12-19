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
  Shushan:{peak:56,create:()=>({occluders:[],setSplats:noop}),floor:()=>1},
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
const summit={place:4,x:-44.65,y:57.62,z:0,pitch:-.20,yaw:Math.PI/2,mm:62,w:844,h:390};
const frames=t=>{
  const group=[];
  Soaring.append(group,t,summit,({id},_,s,key)=>({id,key,...s,visible:true}),World.birds);
  return group;
};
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
    assert.deepEqual(loaded,[164,[175,166,162,170][season]]);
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
  assert.deepEqual(frames(4).map(b=>b.id),[166]);
  await Soaring.visit(4,1,()=>Promise.reject(Error('missing bodies')));
  assert.equal(frames(4).length,0);
  await Soaring.visit(4,1,noop);
  sim.roomSeconds=0;
  assert.deepEqual(frames(40),frames(10));
  assert.ok(frames(5).every(b=>b.shared));
  sim.roomSeconds=undefined;
  const phases=new Set(),wings=new Set();
  let prev=frames(0);
  for(let i=1;i<=3600;i++){
    const now=frames(i/30);
    for(const [j,b] of now.entries()){
      const last=prev[j];
      assert.equal(b.key,'soar-'+b.id);
      assert.ok(!b.shared&&!b.guest&&b.mode==='flight');
      assert.ok(b.x>=-20&&b.x<=4&&Math.abs(b.z)<=10&&b.y>=48&&b.y<=60);
      assert.ok(Math.hypot(b.x-last.x,b.y-last.y,b.z-last.z)<2.6/30);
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
      assert.ok(World.eyeVisible(target,sim.group));
      assert.equal(Pursuit.choose(null)?.key,b.key);
      assert.ok(target.sw>cam.h*.095&&target.sw<cam.h*.4);
    }
  }
  World.trim();
  Object.assign(cam,summit);
  assert.equal(World.flock(3).length,2,'encounters evicted flight plumage');
  console.log('PASS summit seasons, failed/late loads, shared clock, 120 s orbits and 288 projected 380 mm flight AF checks');
})().catch(e=>{console.error(e);process.exitCode=1});
