// No browser required. Inspect actual projected grip geometry and spring response.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('../web/three.js'),path=require('node:path');
const nodes={};
const $=id=>nodes[id]??={complete:true,naturalWidth:768,naturalHeight:509,dataset:{},style:{setProperty(){}},
  classList:{add(){},remove(){}},querySelector(){return this},cloneNode(){return this},removeAttribute(){},setAttribute(){}};
const cam={w:844,h:390,stride:0,yaw:0,pitch:0,z:16,x:0,place:4};
const env={THREE:T,document:{createElement:()=>({getContext:()=>({drawImage(){}})})},$,cam,touchDisplay:{matches:true},reduced:{matches:false},performance,
  CameraKit:{mode:'evf'},hold:null,travel:null,Image:class{},file:x=>x,XMLSerializer:class{serializeToString(){return ''}},
  clamp:T.MathUtils.clamp,World:{angle:x=>Math.atan2(Math.sin(x),Math.cos(x))}};
const {Handheld,Shelf}=vm.runInNewContext(['equipment','rig','handheld'].map(f=>
  fs.readFileSync(path.join(__dirname,'../web',f+'.js'),'utf8')).join('\n')+'\n({Handheld,Shelf})',env);
let holder,view;
const renderer={autoClear:true,render(scene,camera){
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  holder=scene.children[0];view=camera;
}};
function frame(raise=0,t=0){
  Handheld.paint(renderer,t,raise);
  assert.ok(renderer.autoClear);
  const mesh=holder.children.find(m=>m.material.uniforms);
  const pos=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv;
  const project=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(holder.matrixWorld).project(view);
  const eye=project(0,0,0);
  // Enforce a similarity transform in real pixels, even mid-pan. The
  // centreline, both edges and the engraved rings must stay straight.
  const pixels=i=>{
    const q=project(pos.getX(i),pos.getY(i),pos.getZ(i));
    return new T.Vector2(q.x*cam.w/2,q.y*cam.h/2);
  };
  const last=pos.count-1,pts=Array.from({length:pos.count},(_,i)=>pixels(i));
  const x=pts[1].clone().sub(pts[0]).divideScalar(768*(uv.getX(1)-uv.getX(0)));
  const y=pts[last].clone().sub(pts[0]).addScaledVector(x,-768).divideScalar(509*(1-uv.getY(last)));
  assert.ok(Math.abs(x.length()/y.length()-1)<1e-5,'non-uniform lens scaling');
  assert.ok(Math.abs(x.dot(y))<1e-5*x.length()*y.length(),'lens shear');
  assert.ok(x.cross(y)<0,'inverted projection');
  for(let i=0;i<pos.count;i++){
    const predicted=pts[0].clone().addScaledVector(x,uv.getX(i)*768).addScaledVector(y,(1-uv.getY(i))*509);
    assert.ok(predicted.distanceTo(pts[i])<.05,'lens geometry drift');
    if(uv.getY(i)===0)assert.ok(pts[i].y<=-cam.h/2,'cropped wrist visible');
  }
  const top=pts[0].clone().addScaledVector(x,384);
  const hood=new T.Vector2(top.x*2/cam.w,top.y*2/cam.h);
  assert.ok(Number.isFinite(hood.x+hood.y+eye.x+eye.y));
  return {eye,hood,mesh,uv};
}
let count=0;
const assets=new Set();
for(const b of Shelf.bodies){
 for(const o of Shelf.lenses(b)){
   Handheld.mount(b,o,'evf',false);
   const {eye,hood,mesh}=frame();
   assert.ok(eye.y<-.72&&eye.y>-.99&&eye.x>0&&eye.x<.15,JSON.stringify(eye));
   assert.ok(hood.y<-.02&&hood.y>eye.y+.29&&Math.abs(hood.x)<.115,JSON.stringify([b.id,o.id,hood]));
   for(const velocity of [-.044,.044]){
     for(let j=0;j<20;j++){cam.yaw+=velocity;cam.pitch+=velocity/2;Handheld.step(1/60,1,false)}
     for(const phase of [0,.25,.45,.6])frame(phase);
     const seated=frame(.655).eye;
     assert.ok(Math.hypot(seated.x*cam.w,seated.y*cam.h)/2<1,'EVF missed the centre');
     env.CameraKit.mode='dot';
     for(const phase of [0,.25,.45,.6,.72,.81])frame(phase);
     const sight=holder.children.find(m=>!m.material.uniforms);
     const windowCentre=new T.Vector3(0,sight.geometry.parameters.height*.14,0)
       .applyMatrix4(sight.matrixWorld).project(view);
     assert.ok(Math.hypot(windowCentre.x*cam.w,windowCentre.y*cam.h)/2<1,'red dot missed the centre');
     env.CameraKit.mode='evf';
     cam.pitch=0;Handheld.reset();
   }
   assets.add(Shelf.asset(b,o));count++;
 }
}
const {body,optic}=Shelf.choose('canon','zoom');
Handheld.mount(body,optic,'evf',false);
const rest=frame();
for(let i=0;i<18;i++){cam.yaw+=.03;Handheld.step(1/60,0,false)}
const pan=frame();
assert.ok(pan.eye.x<rest.eye.x-.01&&pan.hood.x<rest.hood.x-.015);
for(let i=0;i<75;i++)Handheld.step(1/60,0,false);
assert.ok(frame().eye.distanceTo(rest.eye)<.0005);
cam.yaw+=.15;Handheld.step(.032,1,true);Handheld.reset();
assert.ok(frame().eye.distanceTo(rest.eye)<1e-5);
console.log(count,'camera configurations,',assets.size,'grips, straight edges, aspect ratio, wrist coverage and return passed');
