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
// Use a real fishing event including misses. The fish stays on the
// three-dimensional bill while the splash remains fixed in the lake.
const {Wildlife,actor,impact}=require('./feeding-habitat.cjs');
const at=[0,-.025,-5];
Wildlife.reset(4,false,1,[],{feeding:{line:0,posts:[],shoals:[at],wet:()=>true},
  fish:[{cx:1.54,cz:-4.32,r:.54,flat:1,a:.4,bob:1,w:.37}]});
(async()=>{
  let hits=0,misses=0,feet=0,touches=0,samples=0,retreat=0,maxError=0;
  const ids=[6,29,15,65,66,70,71,72,73,74,75,76,78,403];
  for(const id of ids){
    const b=world.birds[id];
    images[id]=await sharp('web/assets/'+id+'.webp').metadata();
    await masksFor(id,images[id]);
    for(const compact of [false,true]){
      const rig=F.folded(b,images[id],masks[id],eyes[id],W.facing(id)>0,false,compact,true);
      const attr=rig.geometry.attributes.position,n=compact?8:16,pt=new THREE.Vector3(),sum=new THREE.Vector3();
      const centre=(i,size)=>{
        sum.set(0,0,0);
        for(let k=0;k<size;k++)sum.add(pt.fromBufferAttribute(attr,i+k));
        return sum.multiplyScalar(1/size);
      };
      let caught=false,missed=false;
      for(let phase=0;phase<40&&!(caught&&missed);phase++){
        const a=actor(id,at,phase),time=impact(a);
        if(time==null)continue;
        const length=b.plateMm/1000*a.size;
        const shot=t=>Wildlife.sample(id,time+t,a);
        const hit=!!shot(.46).fish;
        if(hit?caught:missed)continue;
        if(hit){caught=true;hits++}else{missed=true;misses++}
        let mark,hold,slide;
        for(let j=-119;j<177;j++){
          const t=j/60,p=shot(t);
          assert.ok(p.reach?.hunt,'no active rig '+id);
          const f=rig.pose(p,camera,cam,1180,length,1);
          assert.ok(f.eye.every(Number.isFinite)&&f.visible);
          samples++;
          if(p.water.feet)for(let i=0;i<2;i++){
            const foot=p.water.feet[i];
            const ankle=centre(rig.feetStart+(9*i+2)*rig.knot,rig.knot);
            ankle.y-=.004;
            ankle.multiplyScalar(length).applyQuaternion(rig.q).add(rig.origin);
            const err=ankle.distanceTo(pt.set(foot.x,foot.y,foot.z));
            maxError=Math.max(err,maxError);feet++;
            assert.ok(err<1e-6,[id,t,err]);
          }
          if(p.spray){
            if(mark)assert.deepEqual(mark,[p.spray.x,p.spray.z]);
            mark=[p.spray.x,p.spray.z];
            if(p.water.strike===1){
              const tip=centre(rig.feetStart-n,n).multiplyScalar(length).applyQuaternion(rig.q).add(rig.origin);
              const err=Math.hypot(tip.x-p.spray.x,tip.z-p.spray.z);
              maxError=Math.max(err,maxError);
              assert.ok(err<1e-6&&Math.abs(tip.y-p.spray.y)<.014,[id,j,err]);
              touches++;
            }
          }
          if(p.fish){
            assert.ok(hit);
            const tip=centre(rig.feetStart-n,n);
            if(j===25){
              hold=tip.distanceTo(rig.grip);
              assert.ok(hold<.083,[id,hold]);
              const copy=attr.array.slice(),grip=rig.grip.clone();
              rig.pose(shot(.98),camera,cam,1180,length,1);
              const again=rig.pose(shot(t),camera,cam,1180,length,1);
              assert.deepEqual(copy,attr.array);assert.deepEqual(grip,rig.grip);assert.deepEqual(f.eye,again.eye);
            }
            if(j===59)slide=tip.distanceTo(rig.grip);
          }
        }
        if(hit){assert.ok(slide>hold*2,[id,hold,slide]);retreat++}
      }
      assert.ok(caught&&missed,'need both outcomes '+id);
      rig.geometry.dispose();
    }
  }
  assert.ok(touches>250&&feet>500);
  console.log('PASS',{species:ids.length,hits,misses,feet,touches,retreat,samples,maxError});
})().catch(e=>{console.error(e);process.exitCode=1});
