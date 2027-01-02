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
    // The live feed must not inherit a prime, red-dot crop or body-specific HUD.
    localStorage.setItem('xy:body','nikon');
    localStorage.setItem('xy:optic','640');
    localStorage.setItem('xy:sight',location.search.includes('beiyanhu')?'dot':'evf');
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
  const kit=()=>page.evaluate(()=>[CameraKit.mode,CameraKit.body.id,CameraKit.optic.id,tele,cam.focusThird,cam.swayFactor]);
  const open=async kind=>{
    await tap('#motor');await tap('[data-car='+kind+']');
    assert.equal(await page.locator('#panel').evaluate(e=>e.scrollHeight-e.clientHeight),0);
    await snap('options-'+kind);await tap('#mountCar');
    await page.waitForFunction(kind=>!dialog.open&&cam.bio?.kind===kind,kind);
    await page.waitForTimeout(450);
    assert.equal(await page.textContent('#af span'),'图传');
    assert.equal(await page.isVisible('#bioFeed'),false);
    assert.equal(await page.isVisible('#touchPoint'),false);
    assert.equal(await page.isVisible('#rescueOpen'),false);
    await page.keyboard.press('l');
    assert.ok(await page.evaluate(()=>!dialog.open&&!!cam.bio));
    assert.ok(await page.evaluate(kind=>{
      const model=World.field.scene.getObjectByName('BioModel-'+kind);
      const part=model.children[0].children[0];
      return kind==='bird'?part.isInstancedMesh&&part.count===4:part.isMesh&&!part.isInstancedMesh;
    },kind));
  };
  const save=async name=>{
    if(!process.env.XY_SHOTS)return;
    const jpg=await page.evaluate(()=>photos[0].src);
    require('node:fs').writeFileSync(process.env.XY_SHOTS+'/'+name+'.jpg',Buffer.from(jpg.split(',')[1],'base64'));
  };
  const feed=async kind=>{
    assert.equal(await page.getAttribute('#camera','data-remote'),kind);
    assert.equal(await page.isVisible('#bioFeed'),true);
    assert.equal(await page.isVisible('#bioGimbal'),kind==='bird');
    assert.equal(await page.isVisible('.bioTelemetry'),kind==='bird');
    assert.equal(await page.isVisible('.bioLift'),kind==='bird');
    assert.equal(await page.isVisible('#bioPack'),true);
    assert.equal(await page.textContent('#af span'),'返回');
    assert.ok(await page.evaluate(()=>['#finderGlass','#finderHud','#reticle','#centerDot','.zoom','.frame','#carried']
      .every(s=>!document.querySelector(s).getClientRects().length)));
    assert.ok(await page.evaluate(()=>cam.frame===1&&cam.mm===tele&&CameraKit.mode==='remote'&&CameraKit.drive.fps===6&&
      World.field.camera.zoom===tele/World.wide&&!World.field.scene.getObjectByName('BioModel-'+cam.bio.kind).visible));
  };
  const zoom=async ratio=>{
    await tap('[data-power="'+ratio+'"]');
    await page.waitForFunction(r=>tele===World.wide*r&&World.field.camera.zoom===r,ratio);
    assert.equal(await page.getAttribute('[data-power="'+ratio+'"]','aria-pressed'),'true');
  };
  const pinch=async()=>{
    const touch=(type,half)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:half?
      [{x:422-half,y:190,id:5},{x:422+half,y:190,id:6}]:[]});
    await touch('Start',60);await touch('Move',90);await touch('End');
    await page.waitForFunction(()=>tele/World.wide>1.4&&tele/World.wide<1.6);
    assert.equal(await page.isVisible('#bioFactor'),true);
  };
  const backup=async kind=>{
    const [download]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>Backup.exportFile(true))]);
    const text=require('node:fs').readFileSync(await download.path(),'utf8'),saved=JSON.parse(text);
    assert.ok(saved.journal.some(p=>p.remote===kind&&p.sight==='remote'&&p.optic==='onboard'&&p.body===kind));
    assert.ok(saved.photos.some(p=>p.remote===kind&&p.body===kind));
    const preview=await page.evaluate(s=>Backup.preview(new Blob([s],{type:'application/json'})),text);
    assert.equal(preview.photos,saved.photos.length);
    assert.equal(preview.species,saved.journal.length);
  };
  const record=async kind=>{
    // The recorder composites the AF box separately from the screen HUD.
    // Check the actual frame input while the camera is locked on a bird.
    await page.evaluate(()=>{
      const frame=FieldMedia.frame;
      window.clipProbe={frame,locked:0,overlay:false};
      FieldMedia.frame=(...args)=>{
        if(lock!=null)clipProbe.locked++;
        if(args[3]>0&&args[4]>0)clipProbe.overlay=true;
        return frame(...args);
      };
    });
    await tap('#finderClip');
    await page.waitForFunction(()=>clipProbe.locked>=3);
    await page.waitForTimeout(650);
    await snap('clip-'+kind);
    const [download]=await Promise.all([page.waitForEvent('download'),tap('#finderClip')]);
    assert.ok(require('node:fs').statSync(await download.path()).size>1024);
    assert.equal(await page.evaluate(()=>{
      const {frame,overlay}=clipProbe;
      FieldMedia.frame=frame;delete window.clipProbe;
      return overlay;
    }),false);
    await tap('#clipSave button:last-child');
  };
  const shoot=async kind=>{
    await tap('#af');await page.waitForFunction(()=>!!hold&&!travel);
    await feed(kind);
    const n=await page.evaluate(()=>photos.length);
    assert.ok(await page.evaluate(()=>World.field.camera.position.distanceTo(new THREE.Vector3(cam.x,cam.y,cam.z))<.001));
    await page.waitForTimeout(560);
    if(kind==='duck'){
      await page.waitForFunction(()=>lock!=null&&lock===cam.bio.follow,null,{timeout:4500});
    }
    await snap('aim-'+kind);
    if(kind==='bird'){
      const pitch=await page.evaluate(()=>cam.pitch);
      await tap('#bioGimbal');
      await page.waitForFunction(()=>cam.pitch<-1.57&&$('bioTilt').textContent==='-90°');
      await snap('overhead');
      await tap('#bioGimbal');await page.waitForFunction(p=>Math.abs(cam.pitch-p)<.001&&!cam.bio.tiltMove,pitch);
      const y=await page.evaluate(()=>cam.y);
      await press('[data-lift="1"]',0,0,410);
      await page.waitForFunction(before=>cam.y>before+.38,y);
      await zoom(1);await pinch();await zoom(3);await zoom(12);await zoom(1);
    }else{
      assert.equal(await page.evaluate(()=>tele/World.wide),6);
      assert.ok(await page.isVisible('#bioFocus.locked'));
    }
    await tap(await page.isVisible('#manualShutter')?'#manualShutter':'#shutter');
    await page.waitForFunction(n=>photos.length>n,n);
    const photo=await page.evaluate(()=>[photos[0].remote,photos[0].srcLength,photos[0].bird]);
    console.log('photo',photo);
    assert.equal(photo[0],kind);assert.ok(photo[1]>4000);
    assert.ok(await page.evaluate(()=>photos[0].mm===tele&&photos[0].sight==='remote'&&photos[0].body===cam.bio.kind));
    await save('photo-'+kind);
    if(kind==='duck'){
      assert.ok(await page.evaluate(()=>Wildlife.duck(photos[0].bird)&&journal[photos[0].bird]!=null));
      await zoom(12);
      await page.waitForFunction(()=>cam.bio.follow!=null&&cam.bio.follow===lock);
      await snap('duck-12x');await record('duck');
      await zoom(6);
    }
    await tap('#af');await page.waitForFunction(()=>!travel&&!hold);
  };
  try{
    await enter('beiyanhu');
    const launch=await at(),before=await kit();
    assert.deepEqual(before.slice(0,3),['dot','nikon','640']);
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
    await feed('bird');await snap('air-focus');
    await tap(await page.isVisible('#manualShutter')?'#manualShutter':'#shutter');
    await page.waitForFunction(()=>photos[0]?.remote==='bird'&&photos[0].bird!=null&&journal[photos[0].bird]!=null);
    await save('air-bird');
    // Confirm the score notice leaves the climb control free after release.
    await page.waitForFunction(()=>!$('receipt').hidden);
    assert.ok(await page.evaluate(()=>$('receipt').getBoundingClientRect().left>
      document.querySelector('.bioLift').getBoundingClientRect().right));
    await snap('air-receipt');await record('bird');
    await tap('#af');await page.waitForFunction(()=>!travel&&!hold);
    // The longest primary is almost a metre from the optical axis. Measure
    // its actual screen position when the player rotates a narrow phone.
    await page.evaluate(()=>document.fullscreenElement&&document.exitFullscreen());
    for(const [width,height] of [[320,712],[390,844],[844,390]]){
      await page.setViewportSize({width,height});
      // Touch controls keep the canvas in landscape even when the physical
      // phone is held in portrait. Wait for the post-rotation canvas size.
      await page.waitForFunction(w=>cam.w===w&&World.field.scene.getObjectByName('BioModel-bird').visible,Math.max(width,height));
      await page.waitForTimeout(180);
      const [left,right]=await page.evaluate(()=>{
        const {camera,scene}=World.field,hull=scene.getObjectByName('BioModel-bird').children[0];
        const v=new THREE.Vector3();
        let left=1,right=-1;
        for(let i=0;i<hull.geometry.attributes.position.count;i++){
          hull.getVertexPosition(i,v);
          v.applyMatrix4(hull.matrixWorld).project(camera);
          left=Math.min(left,v.x);right=Math.max(right,v.x);
        }
        return [left,right];
      });
      await snap('wing-'+width);
      console.log('wing margins',width,left,right);
      assert.ok(left>-.98&&left<-.15&&right<.98&&right>.15,'wing framing '+width);
    }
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
    assert.deepEqual(await kit(),before);
    assert.equal(await page.textContent('#af span'),'举镜');
    await tap('#af');await page.waitForFunction(()=>hold&&!travel);
    assert.ok(await page.isVisible('.fvSight'));
    await tap('#af');await page.waitForFunction(()=>!hold&&!travel);
    await backup('bird');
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
    await backup('duck');
    assert.deepEqual(errors,[]);
    console.log('PASS remote models, FPV, gimbal, touch zoom, waterbird approach, AF, clean video, saves, backups and kit restore');
  }catch(e){
    await snap('error');
    console.log('failure',await page.evaluate(()=>[document.body.innerText.slice(0,200),window.XY_ENTERED&&[cam.place,cam.x,cam.y,cam.z,cam.bio?.target,cam.bio?.speed]]));
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
