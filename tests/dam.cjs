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
  await snap('dam-menu');
  await tap('#enterSite');await tap('#startGame');
  await p.waitForFunction(()=>ready&&cam.place===7);
  await tap('#minimap');await tap('#mapStops');await tap('[data-stop="1"]');
  await require('./finish-walk.cjs')(p,1);
  await p.waitForFunction(()=>group.some(b=>b.key==='soar-174')&&group.some(b=>b.key==='soar-160'));
  for(const id of [174,160]){
   await tap('#af');await p.waitForFunction(()=>hold&&!travel);
   // Ease the virtual photographer's gaze onto the moving eye once a frame.
   await p.evaluate(id=>{
    function aim(){
     if(!hold)return;
     const mm=cam.mm;Object.assign(cam,{yaw:.24,pitch:.39,mm:62});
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
