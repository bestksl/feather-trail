'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),sharp=require('sharp'),window={};
const code=['files','catalog','wildlife','flight','world','shushan'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {F,W,world,R}=vm.runInNewContext(code.replace('  let flightCenter,attention;',`
  let flightCenter,attention;
  land={occluders:[]};window.probe={images,masksFor,masks,eyes};`)+
  '\n;({F:BirdFlight,W:Wildlife,world:World,R:FieldFlock})',
  {THREE,window,atob,document:{getElementById:()=>({})},matchMedia:()=>({matches:false})});
const {images,masksFor,masks,eyes}=window.probe;
const cam={w:844,h:390};
const camera=new THREE.PerspectiveCamera(38,2,.01,180);
camera.updateMatrixWorld(true);
// A bill reaching the surface and a foot landing on a branch must
// use the same time in the finder, the shutter and the saved photo.
(async()=>{
  let birds=0,hits=0,waves=0,maxGap=0;
  const tall=world.birds.filter(b=>W.behavior(b.id).key==='graze');
  for(const b of tall){
    const id=b.id;
    images[id]=await sharp('web/assets/'+id+'.webp').metadata();
    await masksFor(id,images[id]);
    for(const compact of [true,false]){
      const n=compact?8:16;
      const rig=F.folded(b,images[id],masks[id],eyes[id],true,true,compact);
      const attr=rig.geometry.attributes.position,length=b.plateMm/1000;
      const i=rig.feetStart-n;
      const tip=new THREE.Vector3(),pupil=new THREE.Vector3();
      assert.ok(attr.count<=(compact?410:1300));
      let saw=0;
      for(let tryNo=0;tryNo<8&&!saw;tryNo++){
        const a={id,face:1,phase:tryNo*.62,size:1,landed:0,due:5,look:15,span:1,
          stretch:0,at:[0,.38,-5],heading:[1,0]};
        let mark;
        for(let k=0;k<=180;k++){
          const t=k/60,p=W.sample(id,t,a);
          if(!p.water?.lower)continue;
          const frame=rig.pose(p,camera,cam,1100,length,1,false);
          assert.ok(frame.visible&&frame.eye.every(Number.isFinite));
          assert.ok(Math.abs(p.tilt)<.095,'body pitched with neck '+id);
          if(p.water.impact){
            const m=p.water.impact;
            if(mark)assert.deepEqual(m,mark);
            mark=m;waves++;
          }
          if(p.water.lower<.999)continue;
          tip.set(0,0,0);
          for(let j=0;j<n;j++)tip.add(pupil.fromBufferAttribute(attr,i+j));
          tip.multiplyScalar(length/n).applyQuaternion(rig.q).add(rig.origin);
          const gap=(tip.y-p.water.line)/length;
          maxGap=Math.max(maxGap,Math.abs(gap));
          assert.ok(gap<.001&&gap>-.018,'bill not at surface '+[id,k,gap]);
          if(mark)assert.ok(Math.hypot(tip.x-mark.x,tip.z-mark.z)<.015*length);
          if(!saw++){
            const next=attr.array.slice();
            rig.pose(W.sample(id,t+.39,a),camera,cam,1100,length,1,false);
            const photo=rig.pose(W.sample(id,t,a),camera,cam,1100,length,1,false);
            assert.deepEqual(photo.eye,frame.eye);assert.deepEqual(attr.array,next);
          }
          hits++;
        }
      }
      assert.ok(saw,'no reach '+id);
      rig.geometry.dispose();
    }
    birds++;
  }
  assert.equal(birds,12);
  let jumps=0;
  for(const fps of [30,60,120])for(const face of [1,-1]){
    const flock=R.dayFlock([{id:19,stop:3,home:[0,1,0],refuge:[3,2,4],face,size:1,phase:.15}],()=>0);
    const a=flock.members[0];
    let prior,load=0,tuck=0,land=0;
    for(let i=0;i<fps*18;i++){
      const t=i/fps,p=flock.sample(a,t),g=p.action?.hop;
      if(prior&&Math.abs(p.z-prior.z)>1e-7){
        assert.ok(g||prior.action?.hop,'no leg motion between grips');
        assert.ok(p.y>1||prior.y>1);
        jumps++;
      }
      if(g){load+=g.load;tuck+=g.tuck;land+=g.land}
      if(i%33===0)assert.deepEqual(flock.sample(a,t),p);
      prior=p;
    }
    assert.ok(load&&tuck&&land);
  }
  console.log('PASS',{birds,hits,waves,maxGap,jumps});
})().catch(e=>{console.error(e);process.exitCode=1});
