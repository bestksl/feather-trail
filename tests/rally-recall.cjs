// python3 tests/loopback.py tests/rally-recall.cjs
// Verify the actual garage, scene and touch controls on a private, fresh guest.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const site=process.argv[2],shots=process.env.XY_RALLY_SHOTS;
  assert.equal(new URL(site).hostname,'127.0.0.1');
  const browser=await chromium.launch({args:['--mute-audio']});
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'});
    const errors=[];
    p.setDefaultTimeout(11000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/.test(m.text()))errors.push(m.text().slice(0,190))});
    await p.addInitScript(()=>localStorage.setItem('xy:activityOff','1'));
    await p.goto(site+'?map=beiyanhu&season=summer');
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:60000});
    const tap=async s=>{await p.tap(s);await p.waitForTimeout(100)};
    const snap=async name=>{
      if(shots){await p.waitForTimeout(200);await p.screenshot({path:path.resolve(shots,name+'.jpg'),quality:96})}
    };
    const garage=async()=>{await tap('#motor');await tap('[data-car=wrc]')};
    const status=()=>p.evaluate(()=>{
      const cars=FieldDrive.fleet?.children.filter(v=>v.name==='Vehicle-wrc')||[],v=cars[0];
      return {kind:cam.ride?.kind||null,x:cam.x,z:cam.z,driving:!!FieldDrive.rally,count:cars.length,
        position:v?[v.position.x,v.position.z,-v.rotation.y]:null,paint:v?.userData.rallyFinish,
        gap:v?Math.hypot(cam.x-v.position.x,cam.z-v.position.z):null,
        hot:!!World.field.scene.getObjectByName('Rear tyre spray'),
        door:!$('rideBike').hidden?$('rideBike').textContent:'',parked:!!v?.userData.atRest};
    });
    const place=async (x,z,yaw=0)=>{
      await p.evaluate(([x,z,yaw])=>{
        Object.assign(cam,{x,z,yaw,y:World.footing(x,z)+1.62});World.project();
      },[x,z,yaw]);
      await p.waitForTimeout(180);
    };
    await garage();await snap('garage');await tap('#mountCar');await tap('#ecoAgree');await tap('#ecoSign');
    await p.waitForFunction(()=>cam.ride?.kind==='wrc'&&!!FieldDrive.fleet?.getObjectByName('Vehicle-wrc'));
    const begin=await status();assert.equal(begin.count,1);
    await p.evaluate(()=>window.firstCar=FieldDrive.fleet.getObjectByName('Vehicle-wrc').uuid);
    await snap('driving');await tap('#tripWalk');await p.waitForFunction(()=>!$('rideBike').hidden);
    const stop=await status();
    assert.equal(stop.kind,null);assert.equal(stop.count,1);assert(!stop.driving&&!stop.hot&&stop.parked);
    assert.deepEqual(stop.position,begin.position);
    assert(stop.gap>=1.24&&stop.gap<4.3&&stop.door.includes('上车'),JSON.stringify(stop));
    assert(await p.evaluate(()=>firstCar===FieldDrive.fleet.getObjectByName('Vehicle-wrc').uuid));
    await snap('parked');await tap('#rideBike');
    assert.deepEqual((await status()).position,begin.position);
    assert.equal((await status()).kind,'wrc');
    await tap('#tripWalk');await p.waitForFunction(()=>!$('rideBike').hidden);
    // Walk back to the same car. It should not vanish when the garage changes.
    await garage();await tap('[data-rally=c3]');await tap('[data-paint=orange]');await tap('#close');
    assert.equal((await status()).paint,'a3-pearl');
    await place(-152.1,-1010);
    assert.equal((await status()).count,0);
    await place(stop.x,stop.z);
    assert.deepEqual((await status()).position,begin.position);
    assert.equal((await status()).paint,'a3-pearl');
    await place(-152.1,-1010);
    await garage();
    const fit=()=>p.evaluate(()=>[$('panel').scrollWidth-$('panel').clientWidth,$('panel').scrollHeight-$('panel').clientHeight]);
    const cdp=await p.context().newCDPSession(p);
    for(const [width,height] of [[390,844],[568,320],[844,390]]){
      await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
      await p.waitForTimeout(250);
      const layout=await fit();await snap('remote-'+width);
      // CSS transforms the field into landscape on a portrait phone.
      assert(layout.every(n=>n<=1),width+' x '+height+' garage fits screen '+layout);
    }
    await tap('#recallRally');
    await p.waitForFunction(()=>!dialog.open&&!$('rideBike').hidden);
    const next=await status();
    assert.equal(next.kind,null);assert(!next.driving&&!next.hot&&next.parked);
    assert.equal(next.paint,'c3-orange');assert.equal(next.count,1);
    assert.equal(next.x,-152.1);assert.equal(next.z,-1010);
    assert(next.gap>1.3&&next.gap<4.3);
    await snap('recalled');
    const xy=await p.evaluate(()=>{
      const v=FieldDrive.fleet.getObjectByName('Vehicle-wrc');
      const at=v.position.clone();at.y+=.75;at.project(World.field.camera);
      return [(1+at.x)*cam.w/2,(1-at.y)*cam.h/2];
    });
    await p.touchscreen.tap(...xy);await p.waitForFunction(()=>!!cam.ride);
    assert.deepEqual((await status()).position,next.position);
    await tap('#tripWalk');
    const again=await status();
    await place(stop.x,stop.z);
    assert.equal((await status()).count,0,'former position should now be empty');
    // No road within the search radius. The previous car must survive.
    await place(-10000,-10000);
    await garage();await tap('#recallRally');
    assert.match(await p.textContent('#driveGuide'),/原处/);
    await tap('#close');await place(again.x,again.z);
    assert.deepEqual((await status()).position,next.position);
    await place(-152.1,-1070);
    await garage();await tap('#mountCar');await p.waitForFunction(()=>!!cam.ride);
    const driver=await status();
    assert.equal(driver.count,1);assert.equal(driver.paint,'c3-orange');
    assert(Math.hypot(driver.x+152.1,driver.z+1070)<=4.51);
    await tap('#tripWalk');
    await p.evaluate(()=>ForestPass.intercept(8,48));await tap('#rideBike');
    assert(await p.isVisible('#depotTime'));assert.equal((await status()).kind,null);
    assert.deepEqual(errors,[]);
    console.log('PASS one stationary car, retained orientation/paint, door, cull/reload, 3 viewports, both recall modes, blocked road and impound');
  }finally{await browser.close()}
})();
