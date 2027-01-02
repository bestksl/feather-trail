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
const cam={w:844,h:390};
const camera=new THREE.PerspectiveCamera(38,2,.01,180);
camera.updateMatrixWorld(true);
// Check the actual projected bill ring, not a nominal length from a species table.
(async()=>{
  const tip=new THREE.Vector3(),pt=new THREE.Vector3();
  let contacts=0,ripples=0,largestGap=0,largestError=0;
  for(const id of [30,51,52,53,56,59,331]){
    const b=world.birds[id],length=b.plateMm/1000;
    images[id]=await sharp('web/assets/'+id+'.webp').metadata();
    await masksFor(id,images[id]);
    for(const compact of [false,true]){
      const n=compact?8:16,rig=F.folded(b,images[id],masks[id],eyes[id],W.facing(id)>0,true,compact);
      const p=rig.geometry.attributes.position;
      assert.ok(p.count<=(compact?410:1300));
      const a={id,phase:.73,at:[0,.35,-6],landed:0,due:10,size:1,face:1,heading:[.6,.8],stretch:0};
      let first,prev,phase=-1,hit=0,range=0;
      for(let i=0;i<420;i++){
        const t=i/60,s=W.sample(id,t,a);
        assert.equal(s.water.feed,0,'a shallow bill swipe tipped the whole duck');
        if(!s.water.lower)continue;
        const f=rig.pose(s,camera,cam,1320,length,1,false);
        assert.ok(f.visible&&f.eye.every(Number.isFinite));
        tip.set(0,0,0);
        for(let k=rig.feetStart-n;k<rig.feetStart;k++)tip.add(pt.fromBufferAttribute(p,k));
        tip.multiplyScalar(length/n).applyQuaternion(rig.q).add(rig.origin);
        if(s.water.lower>.9999){
          const gap=Math.abs(tip.y-s.water.line)/length;
          largestGap=Math.max(largestGap,gap);
          assert.ok(gap<.016,'floating bill '+[id,i,gap]);
          if(!first)first=tip.clone();
          range=Math.max(range,first.distanceTo(tip)/length);
          hit++;contacts++;
        }
        const m=s.water.impact;
        if(!m)continue;
        if(prev&&s.water.wavePhase>phase)assert.deepEqual(m,prev,'sliding ripple '+id);
        else{
          const error=Math.hypot(m.x-tip.x,m.z-tip.z)/length;
          largestError=Math.max(error,largestError);
          assert.ok(error<.025,'ring separated from bill '+[id,i,error]);
          const snapshot=p.array.slice();
          rig.pose(W.sample(id,t+.12,a),camera,cam,1320,length,1,false);
          const repeat=rig.pose(W.sample(id,t,a),camera,cam,1320,length,1,false);
          assert.deepEqual(f.eye,repeat.eye);assert.deepEqual(p.array,snapshot);
        }
        prev=m;phase=s.water.wavePhase;ripples++;
      }
      assert.ok(hit>=5&&range>(id===53?.21:.02),[id,hit,range]);
      rig.geometry.dispose();
    }
  }
  console.log('PASS 7 shallow-feeding ducks, compact & full meshes',{contacts,ripples,largestGap,largestError});
})().catch(e=>{console.error(e);process.exitCode=1});
