'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),sharp=require('sharp'),window={};
const code=['files','catalog','wildlife','flight','world','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {F,W,world,R}=vm.runInNewContext(code.replace('let site=-1,','let site=8,').replace('  let flightCenter,attention;',`
  let flightCenter,attention;
  land={occluders:[]};window.probe={images,masksFor,masks,eyes};`)+
  '\n;({F:BirdFlight,W:Wildlife,world:World,R:FieldFlock})',
  {THREE,window,atob,document:{getElementById:()=>({})},matchMedia:()=>({matches:false})});
const {images,masksFor,masks,eyes}=window.probe;
const cam={w:844,h:390};
const camera=new THREE.PerspectiveCamera(38,2,.01,180);
camera.updateMatrixWorld(true);
// Exercise the actual catalog silhouettes, both mesh budgets and the same
// sampled poses as an exposure. Inspect vertices, not just state labels.
(async()=>{
  const groups=new Set(['stalk','stride','sweep','probe','plover','rail']);
  let species=0,hits=0,planted=0,maxError=0,watch=0,rings=0;
  const counts={},actions=new Set(),skip=new Set([16,25,80,81,109]);
  const centre=new THREE.Vector3(),point=new THREE.Vector3();
  for(const b of world.birds){
    const {id}=b,key=W.behavior(id).key;
    if(!groups.has(key)||skip.has(id))continue;
    images[id]=await sharp('web/assets/'+id+'.webp').metadata();
    await masksFor(id,images[id]);
    for(const compact of [true,false]){
      const n=compact?8:16,length=b.plateMm/1000;
      const rig=F.folded(b,images[id],masks[id],eyes[id],W.facing(id)>0,false,compact,true);
      assert.ok(rig?.bill,'failed to find the bill of '+id);
      const attr=rig.geometry.attributes.position;
      assert.ok(attr.count<=(compact?410:1300),[id,attr.count]);
      const a={id,face:id%2?1:-1,phase:.2*(id%7),size:1,landed:0,due:40,look:25,
        span:1,stretch:0,at:Object.assign([0,-.015,-6],{shore:'water'})};
      const feet=[],steps=new Set();
      let full=0,mark,age=Infinity,fall=0;
      function ring(offset,size){
        centre.set(0,0,0);
        for(let j=0;j<size;j++)centre.add(point.fromBufferAttribute(attr,offset+j));
        return centre.multiplyScalar(length/size).applyQuaternion(rig.q).add(rig.origin);
      }
      for(let j=0;j<=540;j++){
        const t=j/30,p=W.sample(id,t,a),g=p.reach;
        if(!g)continue;
        actions.add(p.action.stage);
        if(g.settle>.69)steps.add(g.lead);
        if(j%7&&g.settle<.09&&g.amount<.995&&p.water?.wavePhase==null)continue;
        const f=rig.pose(p,camera,cam,1100,length,1);
        assert.ok(f.visible&&f.eye.every(Number.isFinite),'eye '+[id,j]);
        assert.ok(Math.abs(p.tilt)<=.34);
        for(let leg=0;leg<2;leg++){
          const toe=ring(rig.feetStart+(9*leg+5)*rig.knot,rig.knot);
          feet[leg]??=toe.clone();
          if(g.lead!==leg||g.settle===0){
            const err=feet[leg].distanceTo(toe);
            assert.ok(err<.000001,'planted toe slip '+[id,j,leg,err]);
            maxError=Math.max(err,maxError);planted++;
          }else if(g.settle>.6){
            assert.ok(toe.y>feet[leg].y+.005*length,'toe not lifted '+id);
          }
        }
        if(p.water?.impact){
          const m=p.water.impact;
          if(mark&&p.water.wavePhase>age)assert.deepEqual(m,mark,'moving ring '+[id,j]);
          mark=m;age=p.water.wavePhase;rings++;
        }else mark=undefined;
        if(g.amount<.9999)continue;
        const tip=ring(rig.feetStart-n,n);
        assert.ok(tip.distanceTo(rig.bill)<1e-6);
        const gap=(tip.y-p.water.line)/length;
        assert.ok(gap<.001&&gap>-.012,'bill missed '+[id,j,gap]);
        if(!full++){
          const original=attr.array.slice();
          assert.ok(original.every(Number.isFinite));
          rig.pose(W.sample(id,t+.57,a),camera,cam,1100,length,1);
          const second=rig.pose(W.sample(id,t,a),camera,cam,1100,length,1);
          assert.deepEqual(second.eye,f.eye);assert.deepEqual(attr.array,original);
        }
        fall=Math.max(fall,g.amount);hits++;
      }
      assert.ok(fall>.999,'no full reach '+[id,key]);
      assert.equal(steps.size,2,'leg never changed '+[id,key]);
      a.at=[0,.55,-6];
      for(let k=0;k<80;k++){
        const p=W.sample(id,k*.117,a);
        assert.ok(!p.reach?.amount&&!p.water?.wavePhase,'striking a post '+[id,k]);
      }
      const before=W.sample(id,1,a),angle=before.bearing+2.81;
      W.notice(a,1,{x:5*Math.cos(angle),y:1.61,z:-6+5*Math.sin(angle)});
      const active=W.sample(id,1.45,a);
      assert.ok(active.notice?.yaw>1.45,'no response to approach '+id);
      const f=rig.pose(active,camera,cam,1100,length,1);
      assert.ok(f.eye.every(Number.isFinite));
      watch++;
      rig.geometry.dispose();
    }
    counts[key]=(counts[key]||0)+1;species++;
  }
  assert.ok(species>40);
  for(const name of ['左右扫食','抬头吞咽','探颈突刺','急啄','探泥','探食'])assert.ok(actions.has(name),name);
  console.log({species,counts,hits,rings,planted,maxError,watch});
})().catch(e=>{console.error(e);process.exitCode=1});
