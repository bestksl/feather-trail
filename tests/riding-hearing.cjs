// CHROME_CHANNEL=chrome /usr/bin/python3 tests/loopback.py tests/riding-hearing.cjs
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(30000);
    await p.goto(process.argv[2]+'?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open);
    const current=()=>p.evaluate(()=>CallTrail.active()?.key);
    await p.tap('#listen');await p.waitForSelector('#callCue');
    const initial=await current();
    await p.tap('#motor');await p.tap('#mountCar');
    await p.waitForSelector('#rideListen');await p.waitForSelector('#callCue');
    assert.equal(await current(),initial);
    await p.tap('#rideListen');
    assert.equal(await current(),undefined);
    await p.tap('#rideListen');await p.waitForSelector('#callCue');
    const lock=await current();
    const drift=await p.evaluate(()=>{
      const b=CallTrail.active(),before=World.bearing(b.x,b.y,b.z).az;
      FieldDrive.pan(126,0);
      const after=World.bearing(b.x,b.y,b.z).az;
      return [World.angle(after-before),World.angle(cam.yaw-FieldDrive.viewYaw)];
    });
    assert.ok(Math.abs(drift[0])>.04&&Math.abs(drift[0]-drift[1])<1e-6);
    await p.keyboard.down('w');await p.waitForTimeout(420);await p.keyboard.up('w');
    assert.equal(await current(),lock);
    if(process.env.XY_CAPTURE)await p.screenshot({path:process.env.XY_CAPTURE+'/ride-track.jpg'});
    await p.keyboard.press('h');await p.waitForSelector('#callCue',{state:'hidden'});
    await p.evaluate(()=>{
      const b=CallTrail.nearest(group);
      CallTrail.heard(b.id,b.key,4);drawOptions();
    });
    await p.tap('#lockSong');await p.waitForSelector('#callCue');
    const song=await current();
    await p.tap('#tripWalk');await p.waitForFunction(()=>!cam.ride);
    assert.equal(await current(),song);
    assert.ok(await p.isVisible('#callCue')&&!await p.isVisible('#rideListen'));
    assert.deepEqual(errors,[]);
    console.log('PASS riding, tap, H, orbit, steering, song and dismount');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
