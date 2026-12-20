// No DOM or GPU. Check the projected head, mirrored AF mask, and quiet periods.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),sharp=require('sharp');
const web=path.join(__dirname,'../web');
const {World,Wildlife,BirdFlight}=vm.runInNewContext(
  ['catalog','wildlife','flight','world'].map(k=>fs.readFileSync(path.join(web,k+'.js'),'utf8')).join('\n')+'\n;({World,Wildlife,BirdFlight})',
  {THREE,window:{},document:{getElementById:()=>({})},matchMedia:()=>({matches:false})}
);
const cam={x:0,y:1.6,z:6},rest={x:0,y:2,z:0,mode:'rest',landed:0};
const clear=()=>false;
const near=(watch,t,a=rest,viewer=cam,blocked=clear)=>watch.look(27,27,a,t,viewer,World.eyes[27],1.33,1,true,blocked,.36);
for(const [a,viewer,blocked,chance] of [[rest,{...cam,z:14}],[rest,cam,()=>true],[rest,cam,clear,.99],
  ...[{mode:'flight'},{mode:'swim'},{tilt:.1},{water:{}},{trunk:true},{feeding:true},{action:{stage:'啄食'}}].map(props=>[{...rest,...props},cam])]){
  const w=BirdFlight.attention(()=>chance??.2);
  for(let i=0;i<140;i++)assert.equal(near(w,i*.1,a,viewer,blocked),null);
}
function timeline(hz){
  let draws=0;
  const w=BirdFlight.attention(()=>{draws++;return .33});
  const frames=[];
  for(let i=0;i<=hz*3;i++){
    const t=i/hz,rig=near(w,t),n=draws;
    assert.equal(near(w,t),rig);
    assert.equal(draws,n,'duplicate exposure rerolled a decision');
    if(i%(hz/10)===0)frames.push(rig?[...rig.eye]:null);
  }
  assert.equal(frames[0],null);assert.ok(frames[8]);assert.equal(frames.at(-1),null);
  assert.equal(near(w,3.01,{...rest,mode:'flight'}),null);
  return frames;
}
const slow=timeline(30),fast=timeline(120);
for(let i=0;i<slow.length;i++)assert.ok(Math.abs((slow[i]?.[0]??.7173)-(fast[i]?.[0]??.7173))<.023);
(async()=>{
 let count=0;
 for(const b of World.birds){
  const id=b.id,owl=Wildlife.owlStop(id)!=null;
  if(!owl&&b.length>.6)continue;
  const eye=World.eyes[id],face=Wildlife.facing(id);
  const {width,height}=await sharp(path.join(web,'assets',id+'.webp')).metadata();
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry());
  for(const r of [.02,.32,.45]){
   const watch=BirdFlight.attention(()=>r);
   const view={...cam,y:r>.4?4:0};
   const sample=t=>watch.look(id,id,rest,t,view,eye,height/width,face,owl,clear,.36);
   sample(0);sample(.4);
   const rig=sample(.68);
   assert.ok(rig,b.name);
   BirdFlight.poseHead(mesh,rig);
   const {pos,indices,uv}=rig;
   const back=rig.source(...rig.eye);
   assert.ok(Math.hypot(back[0]-eye[0],back[1]-eye[1])<1e-5,b.name+' AF drift');
   assert.ok((eye[0]-rig.eye[0])*face>0,b.name+' yaw');
   for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,c=indices[i+1]*3,d=indices[i+2]*3;
    const area=(pos[c]-pos[a])*(pos[d+1]-pos[a+1])-(pos[c+1]-pos[a+1])*(pos[d]-pos[a]);
    assert.ok(area>0,b.name+' folded cheek '+i+' '+area);
   }
   for(let i=0;i<uv.length/2;i++){
    if(1-uv[2*i+1]<b.fy)continue;
    assert.ok(Math.hypot(pos[3*i]+.5-uv[i*2],pos[3*i+1]+.5-uv[i*2+1])<1e-6,b.name+' foot moved');
   }
   BirdFlight.poseHead(mesh,null);assert.equal(mesh.geometry.drawRange.count,6);
  }
  mesh.geometry.dispose();mesh.material.dispose();count++;
 }
 console.log('PASS perch gaze',count,'profiles, resting feet, eye tracking, no folded triangles, 30/120 fps');
})().catch(e=>{console.error(e);process.exitCode=1});
