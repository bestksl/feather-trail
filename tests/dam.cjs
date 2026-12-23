// Exercise the real map picker, camera projection, AF, shutter and local journal.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=process.env.TEST_URL||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')).href;
(async()=>{
 const b=await chromium.launch();
 const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 const tap=s=>p.tap(s,{timeout:7000});
 const snap=name=>process.env.XY_CAPTURE&&p.screenshot({path:path.join(process.env.XY_CAPTURE,name+'.jpg'),quality:92});
 try{
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForSelector('#enterSite:enabled',{timeout:120000});
  await tap('[data-scene="7"]');
  await p.waitForFunction(()=>$('atlasView').complete&&$('atlasView').naturalWidth>0);
  assert.ok(await p.isVisible('#seasons')&&!await p.isVisible('#period'));
  await tap('[data-season="summer"]');
  await p.waitForFunction(()=>$('atlasView').currentSrc===document.querySelector('[data-scene="7"] img').src&&$('atlasView').naturalWidth>0);
  assert.match(await p.textContent('#aboutSite'),/小坝放水/);
  await snap('dam-menu');
  await tap('#enterSite');await tap('#startGame');
  await p.waitForFunction(()=>ready&&cam.place===7&&!dialog.open);
  assert.equal(await p.evaluate(()=>cam.season),1);
  const atEntry=()=>p.evaluate(()=>{
   const s=Heng.plan.spawn;
   return s.name==='景区入口'&&cam.z>Heng.crossZ&&cam.z<Heng.archZ&&Math.hypot(cam.x-s.x,cam.z-s.z)<.05&&
     Math.abs(cam.y-Heng.crest-1.62)<.05&&Math.abs(cam.yaw-s.yaw)<.01;
  });
  assert.ok(await atEntry(),'start on the west bank after the bridge, facing the gate');
  await snap('dam-entry');
  // Follow the curved road through the trees, then turn right onto the dam.
  const trip=await p.evaluate(()=>{
   const advance=done=>{
    for(let i=0;i<15000&&!done();i++){
     if(cam.z>=Heng.archZ&&cam.z<20){
      cam.yaw=Math.atan2(Heng.spine(cam.z+.25)-cam.x,-.25);
     }
     World.walk(0,1,1/60,false);
     if(cam.blocked||Math.abs(cam.y-Heng.crest-1.62)>.06)return false;
    }
    return done();
   };
   if(!advance(()=>cam.z>=20)||Math.abs(cam.x-47)>1)return false;
   cam.yaw=-Math.PI/2;
   if(!advance(()=>cam.x<=14))return false;
   cam.yaw=Math.PI;
   for(let i=0;i<340;i++){World.walk(0,1,1/60,false);if(cam.blocked)return false}
   if(cam.z<37||Math.abs(cam.y-10.9)>.06)return false;
   cam.yaw=0;
   for(let i=0;i<340;i++){World.walk(0,1,1/60,false);if(cam.blocked)return false}
   cam.yaw=-Math.PI/2;
   if(!advance(()=>cam.x<=6.35))return false;
   for(let i=0;i<40;i++)World.walk(0,1,1/60,false);
   return cam.x>=5.7&&cam.x<=6.35;
  });
  assert.ok(trip,'walk to the white gate, climb the upstream pavilion and stop at the spillway guard');
  for(const id of [0,18,6,17,1]){
   await tap('#minimap');await tap('#mapStops');
   if(id===0){assert.equal(await p.locator('#openSill').count(),1);await snap('dam-stations')}
   await tap('[data-stop="'+id+'"]');
   await require('./finish-walk.cjs')(p,id);
   await p.waitForFunction(i=>{
    const s=Heng.plan.stations[i];
    return !dialog.open&&Math.hypot(cam.x-s.x,cam.z-s.z)<.14;
   },id);
   if(id===0){
    await tap('#minimap');await tap('#mapStops');await tap('#openSill');
    await p.waitForFunction(()=>!dialog.open&&World.field.scene.getObjectByName('小坝 · 溢流与回水').material.uniforms.flow.value>1);
    await snap('dam-release');
    console.log('PASS local overflow at 听瀑滩');
   }
   if(id===17)assert.ok(await p.evaluate(()=>cam.z>Heng.crossZ&&cam.z<Heng.archZ),'walk back to the bridge entrance');
  }
  console.log('PASS bridgehead, divider walk and station round trip');
  // Turn from the weir to the sky above the river, as suggested by the station.
  for(const id of [174,160]){
   await p.evaluate(()=>{Object.assign(cam,{yaw:-.22,pitch:.43});World.project()});
   await p.waitForFunction(id=>group.some(b=>b.key==='soar-'+id),id,{timeout:42000});
   await tap('#af');await p.waitForFunction(()=>hold&&!travel);
   // Ease the virtual photographer's gaze onto the moving eye once a frame.
   await p.evaluate(id=>{
    function aim(){
     if(!hold)return;
     const mm=cam.mm;Object.assign(cam,{yaw:-.22,pitch:.43,mm:62});
     const bird=World.flock(clock).find(b=>b.key==='soar-'+id);
     if(bird){
      const [yaw,pitch]=World.point(bird.left+bird.sw*bird.eye[0],bird.sy+bird.sh*bird.eye[1]);
      Object.assign(cam,{yaw,pitch});
     }
     cam.mm=mm;World.project();requestAnimationFrame(aim);
    }
    aim();
   },id);
   await p.waitForFunction(id=>lock==='soar-'+id,id,{timeout:13000});
   await snap('dam-'+id);await tap('#shutter');
   await p.waitForFunction(id=>photos.some(p=>p.place===7&&p.bird===id)&&journal[id],id,{timeout:8000});
   await tap('#af');await p.waitForFunction(()=>!hold&&!travel);
   console.log('PASS flight photo',id);
  }
  assert.deepEqual(errors,[]);
 }catch(e){
  await snap('dam-error');console.log(await p.evaluate(()=>[cam.place,ready,!!hold,lock,group.map(o=>o.key),photos.map(p=>p.bird)]));throw e;
 }finally{await b.close()}
})()
