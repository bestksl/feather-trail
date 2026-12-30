// python3 tests/loopback.py tests/bio-drive.cjs
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const origin=process.argv[2];
assert.equal(new URL(origin).hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  const errors=[];
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(11000);
  page.on('pageerror',e=>{console.error(e.stack?.slice(0,320));errors.push(e.message)});
  page.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST|VALIDATE_STATUS/.test(m.text()))errors.push(m.text().slice(0,140))});
  await page.addInitScript(()=>{
    localStorage.setItem('xy:activityOff','1');
    let seed=867;
    Math.random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  });
  const tap=s=>page.tap(s),snap=name=>process.env.XY_SHOTS?page.screenshot({path:process.env.XY_SHOTS+'/'+name+'.jpg',quality:92}):null;
  const cdp=await page.context().newCDPSession(page);
  const press=async(sel,dx,dy,duration)=>{
    const b=await page.locator(sel).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
    const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints});
    await touch('Start',[{x,y,id:1}]);
    if(dx||dy)await touch('Move',[{x:x+dx,y:y+dy,id:1}]);
    await page.waitForTimeout(duration);
    await touch('End',[]);
  };
  const enter=async map=>{
    await page.goto(origin+'?map='+map+'&season=summer',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:45000});
  };
  const at=()=>page.evaluate(()=>[cam.x,cam.z,cam.y,cam.walked]);
  const open=async kind=>{
    await tap('#motor');await tap('[data-car='+kind+']');
    assert.equal(await page.locator('#panel').evaluate(e=>e.scrollHeight-e.clientHeight),0);
    await snap('options-'+kind);await tap('#mountCar');
    await page.waitForFunction(kind=>!dialog.open&&cam.bio?.kind===kind,kind);
    await page.waitForTimeout(450);
  };
  const save=async name=>{
    if(!process.env.XY_SHOTS)return;
    const jpg=await page.evaluate(()=>photos[0].src);
    require('node:fs').writeFileSync(process.env.XY_SHOTS+'/'+name+'.jpg',Buffer.from(jpg.split(',')[1],'base64'));
  };
  const shoot=async kind=>{
    await tap('#af');await page.waitForFunction(()=>!!hold&&!travel);
    const n=await page.evaluate(()=>photos.length);
    assert.ok(await page.evaluate(()=>World.field.camera.position.distanceTo(new THREE.Vector3(cam.x,cam.y,cam.z))<.001));
    await page.waitForTimeout(560);
    if(kind==='duck'){
      await page.waitForFunction(()=>lock!=null&&lock===cam.bio.follow,null,{timeout:4500});
    }
    await snap('aim-'+kind);
    await tap(await page.isVisible('#manualShutter')?'#manualShutter':'#shutter');
    await page.waitForFunction(n=>photos.length>n,n);
    const photo=await page.evaluate(()=>[photos[0].remote,photos[0].srcLength,photos[0].bird]);
    console.log('photo',photo);
    assert.equal(photo[0],kind);assert.ok(photo[1]>4000);
    await save('photo-'+kind);
    if(kind==='duck')assert.ok(await page.evaluate(()=>Wildlife.duck(photos[0].bird)&&journal[photos[0].bird]!=null));
    await tap('#af');await page.waitForFunction(()=>!travel&&!hold);
  };
  try{
    await enter('beiyanhu');
    const launch=await at();
    await open('bird');await snap('flight');
    // Select a visible bird through the real third-person camera and make
    // sure the raised lens has compensated for its different viewpoint.
    const perch=await page.evaluate(()=>{
      const b=group.filter(b=>!b.flight&&b.visible&&b.cx>155&&b.cx<654&&b.cy>145&&b.cy<325&&World.focusPoint(b,group))
        .sort((a,b)=>a.depth-b.depth)[0];
      return b&&[b.cx,b.cy,b.key];
    });
    assert.ok(perch,'visible bird in flight view');
    await page.touchscreen.tap(Math.round(perch[0]),Math.round(perch[1]));
    await page.waitForFunction(key=>hold&&!travel&&lock===key,perch[2]);
    await tap(await page.isVisible('#manualShutter')?'#manualShutter':'#shutter');
    await page.waitForFunction(()=>photos[0]?.remote==='bird'&&photos[0].bird!=null&&journal[photos[0].bird]!=null);
    await save('air-bird');
    await tap('#af');await page.waitForFunction(()=>!travel&&!hold);
    const h=(await at())[2];
    await press('[data-height="1"]',0,0,440);
    const high=(await at())[2];
    assert.ok(high>h+.8);
    await press('[data-height="-1"]',0,0,300);
    assert.ok((await at())[2]<high-.4);
    await press('#stick',0,-48,530);
    const [x,z]=await at();
    assert.ok(Math.hypot(x-launch[0],z-launch[1])>1.5);
    await page.waitForFunction(()=>cam.bio.speed<.05);
    await tap('#bioSnap');
    await page.waitForFunction(()=>photos[0]?.remote==='bird'&&photos[0]?.mm===World.wide);
    await save('aerial');
    await shoot('bird');
    await tap('#minimap');
    assert.ok(await page.evaluate(()=>!FieldMap.visible&&cam.bio.kind==='bird'&&!Waypoint.goal));
    await tap('#bioRecall');
    assert.deepEqual(await at(),launch);
    await open('duck');
    assert.ok(await page.evaluate(()=>World.field.scene.getObjectByName('BioModel-duck').visible));
    await tap('#settingsBtn');await tap('#exitGame');await tap('#goHome');
    assert.ok(await page.evaluate(()=>!cam.bio&&!World.field.scene.getObjectByName('BioModel-duck')&&$('bioHud').hidden));
    await enter('hengpaitou');
    const dam=await at();
    await open('bird');
    await page.keyboard.down('e');
    await page.waitForTimeout(400);
    await page.keyboard.up('e');
    assert.ok((await at())[2]>dam[2]+8);
    await tap('#bioRecall');
    assert.deepEqual(await at(),dam);
    await enter('autumn');
    const shore=await at();
    await open('duck');
    await snap('floating');
    const water=await at();
    console.log('water',water,await page.evaluate(()=>group.filter(b=>b.water).map(b=>[b.id,Math.hypot(cam.x-b.x,cam.z-b.z).toFixed(1)])));
    await tap('#bioFind');
    await page.waitForFunction(()=>cam.bio.target==null);
    await page.waitForTimeout(800);
    const end=await at();
    assert.ok(Math.hypot(end[0]-water[0],end[1]-water[1])>.25);
    assert.ok(await page.evaluate(()=>BioWater.level(cam.x,cam.z)!=null));
    await snap('near');await shoot('duck');
    await press('#stick',32,0,250);
    assert.ok(await page.evaluate(()=>cam.bio.follow==null&&BioWater.level(cam.x,cam.z)!=null));
    await tap('#bioRecall');
    assert.deepEqual(await at(),shore);
    assert.deepEqual(errors,[]);
    console.log('PASS remote launch, touch flight, waterbird approach, camera, saves and recall');
  }catch(e){
    await snap('error');
    console.log('failure',await page.evaluate(()=>[document.body.innerText.slice(0,200),window.XY_ENTERED&&[cam.place,cam.x,cam.y,cam.z,cam.bio?.target,cam.bio?.speed]]));
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
