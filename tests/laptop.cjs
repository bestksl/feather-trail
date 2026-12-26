// npm run build && node tests/isolated.cjs tests/laptop.cjs
// Exercise real keyboard/button events. Gesture and IME shapes are synthetic.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=require('node:url').pathToFileURL(require('node:path').resolve('旷野之翼.html'));
url.search='?map=hengpaitou&season=summer';
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{localStorage.setItem('xy:aiSquad','');localStorage.setItem('xy:activityOff','1')});
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForFunction(()=>window.XY_ENTERED&&ready&&cam.place===7&&!dialog.open);
    page.setDefaultTimeout(9000);
    const k=page.keyboard,m=page.mouse;
    const wide=()=>page.waitForFunction(()=>!hold&&!travel);
    const aim=()=>page.waitForFunction(()=>hold&&!travel);
    assert.ok(await page.isVisible('#observe .desktop'));
    await m.move(640,360);
    // Ctrl+click and Command shortcuts must not trigger standalone bindings.
    await k.down('Control');await m.click(640,360);await k.up('Control');
    assert.ok(await page.evaluate(()=>{
      const event=(type,key,code,options={})=>document.dispatchEvent(new KeyboardEvent(type,{key,code,cancelable:true,...options}));
      for(const mod of ['ctrlKey','metaKey','altKey']){
        if(!event('keydown','q','KeyQ',{[mod]:true})||hold)return false;
      }
      event('keydown','Process','KeyW');
      if(!keys.has('up'))return false;
      event('keyup','w','KeyW');
      return !keys.size&&!cam.crouched;
    }));
    // A released press during travel must never deliver a delayed frame.
    const ms=await page.evaluate(()=>{
      const send=(type,key,code)=>document.dispatchEvent(new KeyboardEvent(type,{key,code,cancelable:true}));
      send('keydown','q','KeyQ');send('keyup','q','KeyQ');
      send('keydown',' ','Space');send('keyup',' ','Space');
      return travel.duration;
    });
    assert.ok(ms>200&&ms<300);
    await aim();
    assert.ok(await page.evaluate(()=>hold.type==='toggle'&&!Pursuit.bursting&&lastCapture===-Infinity));
    const start=await page.evaluate(()=>[cam.x,cam.z,cam.yaw,tele]);
    await k.down('ArrowRight');
    await page.waitForFunction(y=>World.angle(cam.yaw-y)>.006,start[2]);
    await k.up('ArrowRight');
    assert.deepEqual(await page.evaluate(()=>[cam.x,cam.z]),start.slice(0,2));
    assert.ok(await page.evaluate(()=>{
      const adjust=shift=>{
        const yaw=cam.yaw;
        const press=(type,key)=>document.dispatchEvent(new KeyboardEvent(type,{key,cancelable:true}));
        if(shift)press('keydown','Shift');
        press('keydown','ArrowLeft');press('keyup','ArrowLeft');
        if(shift)press('keyup','Shift');
        return World.angle(yaw-cam.yaw);
      };
      const coarse=adjust(false),fine=adjust(true);
      return fine>0&&fine<coarse*.3;
    }));
    const yaw=()=>page.evaluate(()=>cam.yaw);
    let before=await yaw();
    await m.move(706,360);
    assert.notEqual(await yaw(),before);
    before=await yaw();await m.wheel(80,4);
    await page.waitForFunction(y=>cam.yaw!==y,before);
    assert.equal(await page.evaluate(()=>tele),start[3]);
    await m.wheel(0,-80);await page.waitForFunction(n=>tele>n,start[3]);
    assert.ok(await page.evaluate(()=>{
      const mm=tele;
      const pinch=(type,scale)=>canvas.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{scale}));
      pinch('gesturestart',1);pinch('gesturechange',.9);pinch('gesturechange',.8);pinch('gestureend',.8);
      return tele===Math.round(mm*.8)&&lastCapture===-Infinity;
    }));
    await page.setViewportSize({width:1024,height:600});
    await page.waitForFunction(()=>cam.w===1024&&hold?.type==='toggle');
    await k.press('q');await wide();
    await page.setViewportSize({width:760,height:450});
    await page.waitForFunction(()=>cam.w===760);
    assert.equal(await page.locator('#stick:visible,#af:visible,#jump:visible,#shutter:visible').count(),0);
    await m.move(380,225);
    await k.press('q');await k.down('Space');
    await page.waitForFunction(()=>Pursuit.frames>=2);
    await k.up('Space');
    await page.waitForFunction(()=>!shooting&&!Pursuit.bursting&&photos.length>=2);
    await k.press('Escape');await wide();
    await k.down('f');await aim();await k.up('f');await wide();
    await m.down({button:'right'});await aim();
    const count=await page.evaluate(()=>photos.length);
    await m.down();await m.up();await m.up({button:'right'});await wide();
    await page.waitForFunction(()=>!shooting);
    assert.equal(await page.evaluate(()=>photos.length),count+1);
    await k.press('n');await page.waitForFunction(()=>FieldMap.visible);
    await k.press('n');await page.waitForFunction(()=>!FieldMap.visible);
    await k.down('w');await k.press('q');await aim();await k.down('Space');
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    assert.ok(await page.evaluate(()=>!hold&&!travel&&!keys.size&&!Pursuit.bursting));
    await k.up('w');await k.up('Space');
    await k.press('?');await page.waitForFunction(()=>dialog.open);
    assert.match(await page.innerText('#panel'),/按 Q 举镜/);
    assert.doesNotMatch(await page.innerText('#panel'),/横握手机|摇杆|陀螺仪/);
    await k.press('q');assert.ok(await page.evaluate(()=>!hold));
    assert.deepEqual(errors,[]);
    console.log('PASS laptop controls, lift '+Math.round(ms)+' ms, arrows, gestures, burst, map, shortcuts, blur');
  }finally{await browser.close()}
})();
