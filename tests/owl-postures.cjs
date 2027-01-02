// Real plumages and pupil masks. Long-lens behaviour must be independent of
// the player's distance, frame rate, and duplicate exposures.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict'),THREE=require('../web/three.js'),sharp=require('sharp');
const source=['catalog','wildlife','flight','world'].map(name=>
  fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')).join('\n');
const {World,Wildlife:W,BirdFlight:F}=vm.runInNewContext(source+'\n;({World,Wildlife,BirdFlight})',
  {THREE,window:{},document:{getElementById:()=>({})},matchMedia:()=>({matches:false})});
const far={x:0,y:1.6,z:25},clear=()=>false;
let checks=0;
function check(rig,eye,b){
  const {pos,uv,indices}=rig;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,c=indices[i+1]*3,d=indices[i+2]*3;
    const area=(pos[c]-pos[a])*(pos[d+1]-pos[a+1])-(pos[c+1]-pos[a+1])*(pos[d]-pos[a]);
    if(!(area>0))assert.fail(b.name+' inverted cheek '+i+' area '+area);
  }
  for(let i=0;i<uv.length/2;i++){
    if(1-uv[2*i+1]<b.fy)continue;
    assert.ok(Math.hypot(pos[3*i]+.5-uv[i*2],pos[3*i+1]+.5-uv[i*2+1])<1e-6);
  }
  const [x,y]=rig.source(...rig.eye);
  assert.ok(Math.hypot(x-eye[0],y-eye[1])<1e-5,b.name+' near eye');
  if(rig.far){
    const [u,v]=rig.source(...rig.far),other=F.otherPupil(b.id);
    assert.ok(Math.hypot(u-other[0],v-other[1])<1e-5,b.name+' second eye');
  }
  checks++;
}
(async()=>{
  const actions=new Set(),tracks=new Set();
  for(const b of World.birds){
    const id=b.id;
    if(W.owlStop(id)==null)continue;
    const eye=World.eyes[id],face=W.facing(id);
    const {width,height}=await sharp(path.join(__dirname,'../web/assets',id+'.webp')).metadata();
    const rear=F.otherPupil(id)&&F.rearOwl(id);
    const camera=new THREE.PerspectiveCamera(7,16/9,.1,90);
    camera.position.set(far.x,far.y,far.z);camera.updateMatrixWorld();
    const traces=[];
    for(const phase of [0,1.3,4.2]){
      const bird={id,at:[0,2,0],landed:0,due:120,phase,face,size:1};
      const trace=[],watch=F.attention(()=>assert.fail('a long lens never rolls a proximity alarm'));
      let span=0,rest=0,peak=0;
      for(let i=0;i<=600;i++){
        const t=i/30,a=W.sample(id,t,bird);
        assert.equal(a.owlPhase,phase);
        const backwards=a.rear;
        a.rear=false;
        const read=()=>watch.look(id,id,a,t,far,eye,height/width,face,true,clear,.1,b);
        const rig=read();
        if(!rig){rest++;continue}
        check(rig,eye,b);
        if(i%12===0){
          const before=rig.pos.slice();
          assert.equal(read(),rig);assert.deepEqual(before,rig.pos);
          assert.equal(watch.owlAlarm(bird,t,far,clear),0);
          trace.push(rig.eye.map(x=>x.toFixed(3)).join(':'));
        }
        const r=Math.hypot(eye[0]-rig.eye[0],eye[1]-rig.eye[1]);
        peak=Math.max(r,peak);span++;
        actions.add(rig.stage);
        if(backwards&&rear){
          a.rear=true;
          const neck=watch.look('back',id,a,t,far,eye,height/width,face,true,clear,.1,b);
          const v={...far,w:960,h:540};
          const p=rear.geometry.attributes.position;
          const base=p.array.slice(0,3*rear.neck);
          rear.project(a,camera,v,3800,.31,neck);
          assert.deepEqual(base,p.array.slice(0,3*rear.neck));
          const version=p.version;
          rear.project(a,camera,v,3800,.31,neck);
          assert.equal(p.version,version);
        }
      }
      assert.ok(span>90&&rest>60&&peak>.024&&peak<.13,b.name+' '+[span,rest,peak]);
      traces.push(trace.join('/'));
    }
    assert.equal(new Set(traces).size,3,b.name+' individuals');
    tracks.add(traces[0]);
    rear?.geometry.dispose();
    // Also sample the blend from a listening pause to a nearby reaction.
    for(const r of [.23,.52,.74]){
      const w=F.attention(()=>r);
      for(let i=0;i<=420;i++){
        const t=i/30,a=W.sample(id,t,{id,at:[0,2,0],landed:0,due:27,phase:r*9,face,size:1});
        a.rear=false;
        const rig=w.look(id,id,a,t,{...far,z:6,y:r*10},eye,height/width,face,true,clear,.34,b);
        if(rig)check(rig,eye,b);
      }
    }
  }
  assert.equal(actions.size,12);assert.equal(tracks.size,12);
  console.log('PASS 12 owl postures, 36 individuals, both pupils, grounded toes, zoom and alarm independence,',checks,'poses');
})().catch(e=>{console.error(e);process.exitCode=1});
