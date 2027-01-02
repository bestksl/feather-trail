// Real silhouettes, including the small-screen geometry and the recorded eye.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js'),sharp=require('sharp'),window={};
const source=['files','catalog','wildlife','flight','world'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {F,W,world}=vm.runInNewContext(source.replace('  let flightCenter,attention;',`
  let flightCenter,attention;
  land={occluders:[]};window.probe={images,masksFor,masks,eyes,pose};`)+
  '\n;({F:BirdFlight,W:Wildlife,world:World})',
  {THREE,window,atob,document:{getElementById:()=>({})},matchMedia:()=>({matches:false})});
const {images,masksFor,masks,eyes,pose}=window.probe;
const {cam,birds}=world;
const seat=(id,phase=.82)=>({id,phase,face:1,landed:0,due:42,size:1,look:4,span:1,stretch:.02,
  at:Object.assign([0,0,-12],{tangent:0,layer:'fork',radius:.028})});
const camera=new THREE.PerspectiveCamera(38,2,.01,180);
camera.updateMatrixWorld(true);
const render=(rig,p)=>rig.pose(p,camera,cam,1400,.45,1,false);
const shot=(id,t,a)=>pose(birds[id],t,W.sample(id,t,a));
const flat=points=>Array.from(points,Math.fround);
(async()=>{
  let count=0,angles=0;
  Object.assign(cam,{x:0,y:.12,z:0,w:844,h:390,mm:600,yaw:0,pitch:0});
  world.project();
  for(const b of birds){
    const id=b.id,a=seat(id);
    const p=W.sample(id,.35,a);
    if(p.bearing==null)continue;
    assert.ok(Number.isFinite(p.bearing));
    const {width,height}=await sharp('web/assets/'+id+'.webp').metadata();
    images[id]={width,height};await masksFor(id,images[id]);
    for(const compact of [false,true]){
      const rig=F.folded(b,images[id],masks[id],eyes[id],W.facing(id)>0,p.floating,compact);
      assert(rig,'missing model '+id);
      const {position,uv}=rig.geometry.attributes;
      assert(position.count<=(compact?410:1300),'vertex budget '+id);
      assert.equal(position.count,uv.count);
      for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
        const frame=render(rig,{...p,bearing:angle});
        assert.ok(frame.sw>0&&frame.sh>0&&frame.visible&&frame.eye.every(Number.isFinite),'view '+id);
        assert.ok(rig.screen.every(Number.isFinite));
        const billAxis=new THREE.Vector3(1,0,0).applyQuaternion(rig.q);
        assert.ok(Math.abs(billAxis.x-Math.cos(angle))+Math.abs(billAxis.z-Math.sin(angle))<1e-6);
        angles++;
      }
      rig.geometry.dispose();
    }
    count++;
  }
  assert(count>=300);
  // Hold the camera still. In a grooming bout the bill crosses the
  // shoulder three times and the feet must stay on the same twig.
  const actor=seat(5,1.08);
  let previous,reference,eye,strokes=0,down=false,active=false,frames=0;
  const targets=[];
  for(let j=0;j<=330;j++){
    const t=j/120,b=shot(5,t,actor),r=b.rig;
    assert(r&&r=== (previous??r));previous=r;
    const p=r.geometry.attributes.position.array;
    const feet=flat(p.subarray((r.feetStart+15)*3,(r.feetStart+45)*3));
    reference??=feet;assert.deepEqual(feet,reference,'sliding toe');
    if(b.stage!=='整理羽毛')continue;
    // The bill sweeps past the far shoulder twice. The pupil disappears
    // behind the head, but the subject must stay selectable throughout.
    assert.ok(world.focusPoint(b,[b]),'lost subject at '+t);
    assert.equal(world.eyeVisible(b,[b]),!b.eyeHidden,'pupil at '+t);
    assert.equal(b.bodyFocus,b.eyeHidden,'AF at '+t);
    assert.equal(b.focusAnchor===b.eye,!b.eyeHidden,'target at '+t);
    if(targets.at(-1)!==b.bodyFocus)targets.push(b.bodyFocus);
    const tip=p[(r.feetStart-16)*3+1],pressed=tip<p[r.headStart*3+1]-.036;
    if(!down&&pressed)strokes++;
    down=pressed;
    if(b.action.groomTime>.3&&b.action.groomTime<.57){
      active=true;
      assert(p[(r.feetStart-16)*3]<p[r.headStart*3],'bill must turn back');
    }
    if(j%4===0){
      const saved=p.slice(),before=[...b.eye];
      shot(5,t+.027,actor);
      const again=shot(5,t,actor);
      assert.deepEqual(p,saved);assert.deepEqual([...again.eye],before);
      eye=before;frames++;
    }
  }
  assert.deepEqual(targets,[false,true,false,true,false],'eye → body → eye through both turns');
  assert(active&&eye&&frames>36&&strokes>=2,'missing preen strokes '+strokes);
  // Same landing, species and twig. Changing only the individual phase
  // must change both the choice and timing, without drawing on each read.
  const displays=new Set(),moments=new Set(),counts=new Set(),sides=new Set(),samples=new Set();
  for(let i=0;i<80;i++){
    const member=seat(5,i*.073);
    const choice=W.sample(5,1,member).action;
    if(!choice?.display)continue;
    displays.add(choice.display);sides.add(choice.side);
    if(choice.strokes)counts.add(choice.strokes);
    moments.add(Math.round(choice.progress*100));
    const b=shot(5,1,member);
    const p=b.rig.geometry.attributes.position.array;
    assert(p.every(Number.isFinite));
    samples.add(p[b.rig.headStart*3+2].toFixed(3));
    assert.deepEqual(W.sample(5,1,member).action,choice);
  }
  assert.equal(displays.size,5);
  assert.equal(sides.size,2);
  assert.equal(counts.size,3);
  assert(moments.size>15&&samples.size>12,'synchronized poses');
  console.log('PASS simultaneous gestures, timings and head positions',displays.size,moments.size,samples.size);
  const watcher=seat(3,.65);
  const jump=W.sample(3,.22,watcher),rest=W.sample(3,0,watcher);
  assert(Math.abs(jump.bearing-rest.bearing)>.25);
  const far=seat(5);far.at[2]=-900;
  assert(!shot(5,1,far).rig,'far LOD');
  far.at[2]=12;
  assert(!shot(5,1,far).rig,'behind viewer');
  console.log('PASS folded species, cardinal views, preen beats, repeat exposures',count,angles,strokes,frames);
})().catch(e=>{console.error(e);process.exitCode=1});
