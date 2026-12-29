// Verify real rig geometry at both feeding and missed-strike phases.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const src=['catalog','wildlife','shushan','flight'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {F,B,C}=vm.runInNewContext(src+'\n;({F:FieldFlock,B:BirdFlight,C:Catalog})',
  {THREE,atob,matchMedia:()=>({matches:false})});
const camera=new THREE.PerspectiveCamera(20,16/9,.01,60),view={w:1280,h:720};
camera.position.set(.22,.4,2.8);camera.lookAt(.22,.1,0);camera.updateMatrixWorld(true);
const counts={hulls:0,leaves:0,escaped:0,contacts:0,turns:0,crown:0,miss:0,secondLook:0};
for(const id of [4,1,9,22]){
  const length=C[id].length;
  const rig=id===22?B.thrush():B.forager(id,null,C[id].plateMm/1000/length);
  const trace=id!==9&&B.forageTrace(id);
  const soil=(x,z)=>.09*x-.047*z;
  const home=Object.assign([0,.013,0],{soil});
  const f=F.dayFlock([{id,home,refuge:[6,1,8],size:1,phase:.93,feeding:true,face:1}],soil);
  const a=f.members[0],pos=rig.geometry.attributes.position;
  const point=i=>new THREE.Vector3().fromBufferAttribute(pos,i).multiplyScalar(length).applyQuaternion(rig.q).add(rig.origin);
  let target,maxFan=0,minFan=Infinity;
  const toes=[null,null];
  for(let j=0;j<120*32;j++){
    const t=j/120,p=f.sample(a,t),g=p.gait;
    if(g.feet?.[0].pivot==null)toes.fill(null);
    if(!target&&g.midge==null&&g.feet?.[0].pivot==null&&!(g.shell>=0)&&!(g.rake>-.49&&g.rake<1)&&id!==9)continue;
    const frame=rig.project(p,camera,view,1920,length);
    assert.ok(frame.visible&&frame.eye.every(Number.isFinite));
    if(g.feet?.[0].pivot!=null){
      for(let i=0;i<2;i++){
        // Each leg has two links followed by three four-sided toes.
        const tip=point(40*i+28);
        if(g.feet[i].lift>0){toes[i]=null;continue}
        if(toes[i]){
          assert.ok(toes[i].distanceTo(tip)<1e-6,'sliding toe '+[id,i,t,toes[i].distanceTo(tip)]);
          counts.turns++;
        }
        toes[i]=tip;
      }
    }
    if(id===9){
      // The two outer vanes must really separate, not simply rotate as
      // one silhouette. The tips stay attached to their own shafts.
      const d=point(pos.count-11*24+20).distanceTo(point(pos.count-4));
      if(p.action.crest>.96){maxFan=Math.max(maxFan,d);counts.crown++}
      if(p.action.crest===0)minFan=Math.min(minFan,d);
      if(p.action.stage==='甩喙'){
        assert.ok(g.bite<0&&!g.swallow);
        counts.miss++;
      }
      continue;
    }
    if(p.action.stage==='侧耳复听'){assert.ok(!g.swallow&&g.bite<0);counts.secondLook++}
    if(g.midge!=null||g.shell>=0||g.rake>-.49&&g.rake<1){
      const pose=()=>trace.userData.pose({rig,gait:g,length});
      pose();
      const v=trace.position.clone();
      assert.ok([v.x,v.y,v.z,trace.scale.x].every(Number.isFinite));
      const world=v.clone().multiplyScalar(length).applyQuaternion(rig.q).add(rig.origin);
      if(g.midge!=null){
        if(g.escape&&g.midge>.25){
          assert.ok(g.bite<0&&!g.swallow&&world.y>rig.origin.y+.04);
          counts.escaped++;
        }
        if(!g.escape&&g.midge>-.01)target=world;
      }else if(id===4)counts.hulls++;
      else counts.leaves++;
      pose();assert.deepEqual(trace.position,v);
    }
    if(id===1&&target&&g.bite>=0&&g.bite<.035){
      assert.ok(target.distanceTo(rig.bill)<.004,'missed target '+target.distanceTo(rig.bill));
      counts.contacts++;target=null;
    }
  }
  if(id===9)assert.ok(maxFan>minFan*1.45);
}
for(const [k,n] of Object.entries(counts))assert.ok(n>0,k);
console.log('PASS planted toes, crest vanes, leaf and hull trajectories, missed and successful pecks',counts);
