// node tests/bird-scale.cjs — exercise the actual camera, masks and flight
// meshes, with the same feet at the same distance. Requires sharp, no GPU.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),sharp=require('sharp'),THREE=require('../web/three.js');
const web=path.join(__dirname,'../web');
const read=name=>fs.readFileSync(path.join(web,name+'.js'),'utf8');
const window={};
const World=vm.runInNewContext(['files','catalog','wildlife','flight','world'].map(read).join('\n')
  .replace('  let flightCenter,attention;',`  let flightCenter,attention;
  land={occluders:[]};window.probe={images,masksFor,pose,Wildlife};`)+'\n;World',
  {THREE,atob,window,document:{getElementById:()=>({})},matchMedia:()=>({matches:true})});
const {images,masksFor,pose}=window.probe;
const {cam,birds}=World;
const cm=require('../art/body-length-cm.json');
const close=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-6,label+' '+a+' vs '+b);
Object.assign(cam,{x:0,y:.5,z:0,w:844,h:390,mm:600});
const sample={x:0,y:0,z:-20,size:1,poseX:1,poseY:1,dx:1,dz:0,face:1,wing:-1,air:0,mode:'rest'};
function project(bird,changes){
  return pose(bird,0,{...sample,...changes,flip:(changes?.face??1)!==window.probe.Wildlife.facing(bird.id)});
}
(async()=>{
  let count=0;
  assert.equal(birds.length,420);
  World.project();
  const widths=[],heights=[];
  for(const b of birds){
    const id=b.id;
    close(100*b.length,cm[b.latin],b.latin);
    assert.ok(b.motionScale>0);
    for(const form of [undefined,...b.forms||[]]){
      const key=form?.key??id;
      const {width,height}=await sharp(path.join(web,'assets',key+'.webp')).metadata();
      images[id]={width,height,form};
      await masksFor(id,images[id]);
      if(!form&&[80,81,109].includes(id)){
        const water={line:0,dive:false,feed:0};
        const bird=project(b,{water,bearing:0,floating:true});
        const {geometry,feetStart,headStart,origin}=bird.rig;
        const {position,uv}=geometry.attributes;
        // Standing plates sit on their bellies, not on the tips of their toes.
        let bottom=Infinity;
        for(let i=0;i<headStart;i++)bottom=Math.min(bottom,origin.y+bird.length*position.getY(i));
        assert.ok(bottom<-.006&&bottom>-.06&&World.eyeVisible(bird,[bird]),id+' floating profile');
        assert.ok(!World.onBird(bird,bird.cx,water.cut+1),id+' submerged pixels');
        if(id===109)assert.equal(feetStart,position.count,'no running limbs on a phalarope');
        else{
          // Leg geometry can be present but invisible if it samples a
          // transparent part of the species' plumage texture.
          const rgba=await sharp(path.join(web,'assets',key+'.webp')).ensureAlpha().raw().toBuffer();
          for(let i=feetStart;i<feetStart+150;i++){
            const x=Math.floor(uv.getX(i)*width),y=Math.floor((1-uv.getY(i))*height);
            assert.ok(rgba[(y*width+x)*4+3]>190,id+' invisible foot '+i);
          }
        }
      }
      const source=form||b;
      const rest=project(b);
      const expected=World.scale()*source.plateMm/1000/20;
      close(rest.sw,expected,key+' width');
      close(rest.sh,expected*height/width,key+' aspect');
      close(rest.left+rest.sw*rest.pivotX,cam.w/2,key+' foot X');
      close(rest.sy+rest.sh*rest.pivotY,cam.h/2+World.scale()*cam.y/20,key+' foot Y');
      assert.ok(rest.width>source.length*.52&&rest.width<source.length*1.1,key+' side view');
      assert.ok(World.eyeVisible(rest,[rest]),key+' perched eye');
      if(!form){widths[id]=rest.sw;heights[id]=rest.height}
      const far=project(b,{z:-40,size:.94,face:-1});
      close(far.sw,.47*rest.sw,key+' distance/individual');
      assert.ok(World.focusPoint(far,[far]),key+' focus');
      if([1,4,9,22].includes(id)){
        for(const heading of [0,-Math.PI/2,Math.PI,.5*Math.PI,0]){
          const walking=project(b,{gait:{dip:0,hop:0,heading}});
          const back=heading===-Math.PI/2;
          close(walking.length,source.length,key+' walking');
          assert.equal(World.eyeVisible(walking,[walking]),!back,key+' walking AF at '+heading);
          assert.ok(World.focusPoint(walking,[walking]),key+' lost subject');
          assert.equal(walking.bodyFocus,back,key+' body fallback');
        }
      }
      const flight={wing:1,air:1,mode:'flight',action:{glide:1,bank:.17}};
      const air=project(b,flight);
      close(air.length,source.length*air.rig.bodyScale,key+' flight');
      assert.ok(air.visible&&World.eyeVisible(air,[air]),key+' flying eye');
      const lift=project(b,{...flight,action:{enter:0,glide:1}});
      for(const p of ['left','sy']){
        const i=p==='left'?0:1,len=i?'sh':'sw';
        close(lift[p]+lift[len]*lift.eye[i],rest[p]+rest[len]*rest.eye[i],key+' lift');
      }
      count++;
    }
  }
  assert.equal(count,434);
  assert.ok(widths[3]<widths[4]&&widths[4]<widths[0]&&widths[22]<widths[23]);
  assert.ok(widths[4]/widths[22]>.48&&widths[4]/widths[22]<.56);
  assert.ok(heights[6]>.50&&heights[6]<.6&&heights[15]>.8&&heights[15]<1);
  // The same sparrow remains selectable without inflating its size in
  // the wide view, and at the normal and long ends of the finder.
  for(const mm of [62,380,600]){
    cam.mm=mm;World.project();
    const sparrow=project(birds[4],{z:-10});
    close(sparrow.sw,widths[4]*2*mm/600,'lens ratio');
    assert.ok(World.focusPoint(sparrow,[sparrow])&&!sparrow.bodyFocus,mm+' mm sparrow AF');
  }
  console.log('PASS 420 species + 14 plumages, feet, eye AF, takeoff and lens projection');
})().catch(e=>{console.error(e);process.exitCode=1});
