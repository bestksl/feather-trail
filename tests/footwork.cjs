// Walk the real species meshes on sloping soil. The projected eye and
// contacts must agree when a second exposure samples the same instant.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),sharp=require('sharp'),window={};
const code=['files','catalog','wildlife','flight','world'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {F,W,world}=vm.runInNewContext(code.replace('  let flightCenter,attention;',`
  let flightCenter,attention;
  land={occluders:[]};window.probe={images,masksFor,masks,eyes};`)+
  '\n;({F:BirdFlight,W:Wildlife,world:World})',
  {THREE,window,atob,document:{getElementById:()=>({})},matchMedia:()=>({matches:false})});
const {images,masksFor,masks,eyes}=window.probe;
const {cam,birds}=world;
const camera=new THREE.PerspectiveCamera(38,2,.01,180);
camera.updateMatrixWorld(true);
const soil=(x,z)=>.067*x-.036*(z+3);
function member(id,phase=.33,face=1){
  return {id,face,phase,landed:0,due:42,size:1,look:4,span:1,stretch:.02,
    at:Object.assign([0,.013,-3],{layer:'ground',soil,groundBearing:.38,groundClear:()=>true})};
}
function worldPoint(r,i,len){
  return new THREE.Vector3().fromBufferAttribute(r.geometry.attributes.position,i)
    .applyQuaternion(r.q).multiplyScalar(len).add(r.origin);
}
(async()=>{
  let walkers=0,hoppers=0,contacts=0,lifts=0,bills=0,maxSlide=0;
  const rates=new Set();
  Object.assign(cam,{x:0,y:.12,z:0,w:844,h:390,mm:600,yaw:0,pitch:0});
  world.project();
  for(const b of birds){
    const id=b.id,key=W.behavior(id).key;
    if(!['walk','game','soil','wag','seed','thrush'].includes(key)||[1,4,9,22].includes(id))continue;
    const walking=['walk','game','soil'].includes(key)||id>=300&&id<=303;
    if(walking)walkers++;else hoppers++;
    const {width,height}=await sharp('web/assets/'+id+'.webp').metadata();
    images[id]={width,height};await masksFor(id,images[id]);
    const length=b.plateMm/1000;
    for(const compact of [false,true]){
      const a=member(id,compact?1.3:.33,compact?-1:1);
      const rig=F.folded(b,images[id],masks[id],eyes[id],W.facing(id)>0,false,compact);
      assert.ok(rig&&rig.geometry.attributes.position.count<=(compact?410:1300),'vertex budget '+id);
      const planted=[null,null],raised=[0,0],count=compact?8:16;
      let prev,closest=Infinity,maxDip=0;
      for(let j=0;j<=240;j++){
        const t=j/30,p=W.sample(id,t,a),g=p.footwork;
        assert.ok(g&&Number.isFinite(p.bearing),'missing stride '+id);
        const shift=prev?Math.hypot(p.x-prev.x,p.z-prev.z):0;
        if(shift>1e-6){
          assert.ok(shift<.071,'ground teleport '+[id,j,shift]);
          if(walking){
            const dot=(p.x-prev.x)*p.dx+(p.z-prev.z)*p.dz;
            assert.ok(dot>shift*.999,'sideways walk '+[id,j]);
          }else assert.ok(g.rise>0||prev.footwork.rise>0,'slide between hops '+[id,j]);
        }
        // Test selected frames on the real vertex buffer. No thousands
        // of hidden rigs are created in the game to obtain this coverage.
        if(j%3===0||g.dip>.85||walking&&j<65){
          const q=rig.pose(p,camera,cam,1200,length,1,false);
          assert.ok(q.visible&&q.eye.every(Number.isFinite),'invalid eye '+id);
          if(walking)for(let i=0;i<2;i++){
            const foot=g.feet[i];
            const toe=worldPoint(rig,rig.feetStart+45*i+25,length);
            const h=toe.y-soil(toe.x,toe.z);
            if(foot.lift>0||foot.rake){
              planted[i]=null;
              if(foot.lift>.68&&h>.002)raised[i]++;
            }else{
              assert.ok(Math.abs(h)<length*.024,'floating toe '+[id,j,h]);
              if(planted[i]){
                const slip=planted[i].distanceTo(toe);
                maxSlide=Math.max(maxSlide,slip);
                assert.ok(slip<.00001,'sliding foot '+[id,i,j,slip]);
                contacts++;
              }
              planted[i]=toe;
            }
          }
          if(g.dip>maxDip){
            maxDip=g.dip;
            const bill=worldPoint(rig,rig.feetStart-count,length);
            closest=Math.abs(bill.y-soil(bill.x,bill.z))/length;
          }
          if(j===42){
            const copy=rig.geometry.attributes.position.array.slice();
            rig.pose(W.sample(id,t+.14,a),camera,cam,1200,length,1,false);
            const again=rig.pose(W.sample(id,t,a),camera,cam,1200,length,1,false);
            assert.deepEqual(again.eye,q.eye);
            assert.deepEqual(copy,rig.geometry.attributes.position.array);
          }
        }
        if(walking&&j===16)rates.add(g.travel.toFixed(3));
        prev=p;
        if(walking)for(let i=0;i<2;i++)if(g.feet[i].lift||g.feet[i].rake)planted[i]=null;
      }
      if(walking){
        assert.ok(raised.every(n=>n>0),'missing alternating feet '+id);
        lifts+=raised[0]+raised[1];
      }
      assert.ok(maxDip>.92&&closest<.048,'missed food '+[id,closest,maxDip]);
      bills++;
      rig.geometry.dispose();
    }
  }
  assert.ok(walkers>=30&&hoppers>40&&contacts>5000&&rates.size>18);
  // Look to the correct side, release the gaze and leave the feet
  // where they were. Test both a grazing bird and a perched lookout.
  for(const id of [149,260,303,205,22,9,4,1,12,5]){
    const a=member(id);
    if(id===5||id===12)a.at=Object.assign([0,.013,-3],{layer:'fork',tangent:0});
    const t=1.34,calm=W.sample(id,t,a),heading=calm.gait?.heading??calm.bearing;
    for(const side of [1,-1]){
      const v={x:calm.x+6*Math.cos(heading+side*2.63),y:1.45,z:calm.z+6*Math.sin(heading+side*2.63)};
      a.notice=null;W.notice(a,1,v);
      const alert=W.sample(id,t,a);
      assert.ok(alert.notice?.yaw*side>1.34&&alert.action.stage==='回头警戒','missing turn '+id);
      assert.equal(alert.x,calm.x);assert.equal(alert.z,calm.z);
      assert.deepEqual(W.sample(id,t,a),alert);
      assert.ok(!W.sample(id,3.1,a).notice,'never relaxed');
    }
  }
  console.log('PASS',{walkers,hoppers,contacts,lifts,bills,maxSlide,distinct:rates.size});
})().catch(e=>{console.error(e);process.exitCode=1});
