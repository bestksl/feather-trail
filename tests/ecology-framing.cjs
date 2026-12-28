// Compare the same summer outing across lenses without advancing any pose.
// Set ECOLOGY_REFERENCE=1 only when measuring a pre-change build.
'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=new URL(process.argv[2]);
assert.equal(root.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    const out=process.env.ECOLOGY_PROOF;
    if(out)fs.mkdirSync(out,{recursive:true});
    const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      let seed=10871;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
    await page.goto(root.origin+'/?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
    const report=await page.evaluate(async()=>{
      FramePace.frame=()=>false;await World.preload([4]);
      const t=3,frame=World.flock(t);
      const feeding=frame.filter(b=>b.id===4&&b.gait&&b.visible);
      const rows=feeding.map(b=>{
        const v=new THREE.Vector3(),p=b.rig.geometry.attributes.position;
        let length=0;
        for(let i=0;i<p.count;i++){
          v.fromBufferAttribute(p,i).multiplyScalar(b.length).applyQuaternion(b.rig.q).add(b.rig.origin);
          length=Math.max(length,v.distanceTo(b.rig.bill));
        }
        return {key:b.key,x:b.cx,y:b.cy,distance:Math.hypot(b.x-cam.x,b.z-cam.z),width:b.sw,height:b.sh,
          cm:length*100,ref:b.length*100,eye:World.eyeVisible(b,frame),stage:b.stage};
      });
      const images={},lenses=[];
      const save=name=>images[name]=World.field.renderer.domElement.toDataURL('image/jpeg',.97);
      World.draw(t,frame,null);save('wide');
      const row=rows.filter(q=>q.eye).sort((a,b)=>b.width-a.width)[0];
      const bird=feeding.find(b=>b.key===row.key);
      const dx=bird.x-cam.x,dz=bird.z-cam.z;
      for(const mm of [62,380,600]){
        Object.assign(cam,{mm,yaw:Math.atan2(dx,-dz),pitch:Math.atan2(bird.y+.045-cam.y,Math.hypot(dx,dz))});
        const g=World.flock(t),b=g.find(q=>q.key===row.key);
        World.draw(t,g,row.key,1,true);save(mm);
        const shot=World.expose(t,row.key,mm,false,evaluateShot,true);
        lenses.push({mm,key:row.key,width:b.sw,height:b.sh,eye:World.eyeVisible(b,g),jpeg:!!(await shot?.image)?.src});
      }
      return {rows,lenses,images};
    });
    if(out)for(const [key,v] of Object.entries(report.images))fs.writeFileSync(out+'/'+key+'.jpg',Buffer.from(v.split(',')[1],'base64'));
    delete report.images;
    console.log(JSON.stringify(report,null,2));
    assert.deepEqual(errors,[]);
    assert.ok(report.rows.length>=2);
    assert.ok(report.rows.every(r=>r.ref>13.5&&r.ref<15.5&&r.cm>11&&r.cm<17));
    const [wide,...lenses]=report.lenses;
    for(const l of [wide,...lenses]){
      assert.ok(l.eye&&l.jpeg&&Math.abs(l.width/wide.width-l.mm/62)<.001);
    }
    if(!process.env.ECOLOGY_REFERENCE){
      assert.ok(report.rows.filter(r=>r.eye&&r.distance<6.4&&Math.max(r.width,r.height)>6).length>=2);
      assert.ok(report.rows.some(r=>r.width>=7&&r.eye));
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
