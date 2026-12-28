// Exercise the harbour species with the same seasonal textures and masks
// used to project the viewfinder, including both sides of a head-on flyby.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js'),sharp=require('sharp');
const source=['catalog','flight'].map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n');
const {Catalog,BirdFlight}=vm.runInNewContext(source+'\n;({Catalog,BirdFlight})',{THREE});
const camera=new THREE.PerspectiveCamera(19,16/9,.01,60),cam={w:1920,h:1080};
camera.position.set(0,.225,4);camera.lookAt(0,.11,0);camera.updateMatrixWorld(true);
const focal=.5*cam.h/Math.tan(camera.fov*Math.PI/360);
(async()=>{
  for(const id of [136,138])for(const form of [null,...(Catalog[id].forms||[])]){
    const bird={...Catalog[id],...form,id},label=bird.name+(form?.label||'');
    const image=sharp('web/assets/'+(form?.key||id)+'.webp'),meta=await image.metadata();
    const mask=await image.ensureAlpha().resize(96,96,{fit:'fill'}).extractChannel('alpha').raw().toBuffer();
    const rig=BirdFlight.make(bird,meta,mask,bird.eye,bird.right);
    const {geometry}=rig,{position:p,color}=geometry.attributes;
    assert.ok(p.count<1100,label+' flock mesh exceeds mobile budget');
    rig.move({glide:1});geometry.computeBoundingBox();
    const size=geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(bird.length);
    assert.ok(Math.abs(size.x-bird.length)<.0001,label+' bill to tail');
    assert.ok(Math.abs(size.z-(id===136?1:1.47))<.05,label+' extended span');
    const tip=side=>{
      let y=0,count=0;
      for(let i=0;i<p.count;i++)if(p.getZ(i)*side>size.z*.415/bird.length&&color.getX(i)<.16){
        count++;y+=p.getY(i);
      }
      assert.ok(count>3,label+' missing dark outer hand');
      return y/count;
    };
    assert.ok(Math.abs(tip(1)-tip(-1))<1e-5);
    const lift=dir=>{
      rig.move({shoulder:.73*dir,tip:.82*dir});geometry.computeBoundingBox();
      return dir===1?geometry.boundingBox.max.y:geometry.boundingBox.min.y;
    };
    assert.ok(lift(1)>.5&&lift(-1)<-.5,label+' upstroke/downstroke');
    let prev;
    for(let i=-8;i<=8;i++){
      const yaw=i*.0004;
      const a={x:0,y:0,z:0,dx:Math.sin(yaw),dz:Math.cos(yaw),action:{glide:1,bank:.39}};
      const b=BirdFlight.project(rig,a,camera,cam,focal,bird.length,0,0,.25);
      const x=b.left+b.eye[0]*b.sw,y=b.sy+b.eye[1]*b.sh;
      assert.ok(b.visible&&BirdFlight.hit({...b,rig},x,y),label+' eye AF');
      if(prev)assert.ok(Math.hypot(x-prev.x,y-prev.y)<1,label+' eye drift');
      prev={x,y};
    }
    console.log(label,Math.round(size.x*100)+'cm body',Math.round(size.z*100)+'cm span',p.count+' vertices');
    geometry.dispose();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
