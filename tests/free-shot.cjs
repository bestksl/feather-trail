// Run with tests/loopback.py or TEST_URL and tests/isolated.cjs. Guest profile only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=process.env.TEST_URL||process.argv[2];
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:['--no-proxy-server']});
 try{
  const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
    ignoreHTTPSErrors:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const tap=s=>p.tap(s),wait=f=>p.waitForFunction(f,null,{timeout:120000});
  const cdp=await p.context().newCDPSession(p);
  p.setDefaultTimeout(15000);
  const snap=async name=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+'.jpg'),quality:90})};
  await p.addInitScript(()=>{
    window.asked=0;
    Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:async()=>{
      window.asked++;return navigator.userActivation.isActive?'granted':'denied';
    }});
  });
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await wait(()=>document.querySelector('#enterSite:enabled'));
  await tap('#enterSite');await snap('visitor');
  assert.match(await p.innerText('#panelMeta'),/游客/);
  await tap('#startGame');
  await cdp.send('DeviceOrientation.setDeviceOrientationOverride',{alpha:271,beta:0,gamma:-78});
  await wait(()=>typeof ready!=='undefined'&&ready&&!dialog.open);
  assert.equal(await p.evaluate(()=>window.asked),1);
  await cdp.send('DeviceOrientation.setDeviceOrientationOverride',{alpha:270,beta:0,gamma:-78});
  await p.waitForFunction(()=>PanGyro.active);
  await tap('#gyro');await wait(()=>!PanGyro.active);
  assert.equal(await p.evaluate(()=>store.get('gyroEnabled')),'off');
  console.log('PASS guest entry, automatic gyro activation and manual off');
  const r=await p.locator('#stick').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  const move=(type,f=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x,y:y-r.height*f}]});
  await move('touchStart');await move('touchMove',.47);await p.waitForTimeout(200);
  const start=await p.evaluate(()=>{if(cam.jumpTime)throw Error('premature jump');return [cam.x,cam.z,cam.yaw]});
  await move('touchMove',.8);
  await p.waitForFunction(([x,z,yaw])=>cam.jumpTime>0&&(cam.x-x)*Math.sin(yaw)-(cam.z-z)*Math.cos(yaw)>.01,start);
  await move('touchEnd');
  await wait(()=>!cam.jumpTime);
  console.log('PASS push past walking range to jump while moving');
  await tap('#af');await wait(()=>hold&&!travel);
  await p.waitForFunction(()=>$('focusState').textContent.includes('景物合焦'));
  await snap('scenic');
  await tap('#autoShot');await p.waitForTimeout(650);
  assert.deepEqual(await p.evaluate(()=>[AutoShot.active,photos.length,CameraPower.left]),[true,0,200]);
  await tap('#autoShot');await tap('#shutter');await wait(()=>!shooting&&photos.length===1);
  assert.deepEqual(await p.evaluate(()=>[photos[0].bird,anyCount(),CameraPower.left]),[null,0,199]);
  await tap('#af');await wait(()=>!hold&&!travel);
  await tap('#album');await tap('[data-shot="0"]');await snap('landscape');
  assert.match(await p.innerText('#critique'),/自由拍摄/);
  const [jpeg]=await Promise.all([p.waitForEvent('download'),tap('#download')]);
  assert.match(jpeg.suggestedFilename(),/风景.*jpg$/);
  const [backup,summary]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>Backup.exportFile(true))]);
  assert.deepEqual([summary.photos,summary.species],[1,0]);
  const file=await require('node:fs/promises').readFile(await backup.path(),'utf8');
  await p.evaluate(s=>Backup.preview(new File([s],'backup.json',{type:'application/json'})).then(()=>true),file);
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await wait(()=>document.querySelector('#enterSite:enabled'));
  await tap('#enterSite');await tap('#startGame');await wait(()=>ready&&!dialog.open);
  assert.deepEqual(await p.evaluate(()=>[asked,PanGyro.active,photos.length,photos[0].bird,anyCount()]),[0,false,1,null,0]);
  assert.deepEqual(errors,[]);
  console.log('PASS scenery AF, manual only, battery, JPEG, backup, reload, no species and remembered gyro off');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
