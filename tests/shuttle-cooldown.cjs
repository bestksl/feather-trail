// CHROME_CHANNEL=chrome /usr/bin/python3 tests/loopback.py tests/shuttle-cooldown.cjs
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
    p.setDefaultTimeout(30000);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await p.goto(process.argv[2]+'?map=hengpaitou',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open);
    const label=()=>p.locator('#navShuttleLabel').innerText();
    const choose=async i=>{await p.tap('#minimap');await p.tap('#mapStops');await p.tap('[data-stop="'+i+'"]');await p.waitForSelector('#navShuttle')};
    await p.evaluate(()=>{const real=Date.now.bind(Date);window.__clockSkew=0;Date.now=()=>real()+window.__clockSkew});
    await choose(1);
    assert.equal(await p.locator('#navShuttle').isDisabled(),false);
    assert.equal(await label(),'观光车直达');
    assert.equal(await p.evaluate(()=>Waypoint.shuttleCooldown),0);
    await p.tap('#navShuttle');
    await p.waitForSelector('#shuttleTrip:not([hidden])',{timeout:2500});
    await p.waitForSelector('#shuttleTrip',{state:'hidden',timeout:6000});
    const cooling=await p.evaluate(()=>Waypoint.shuttleCooldown);
    assert.ok(cooling>0&&cooling<=30000,'cooldown after arrival '+cooling);
    // Re-open the map while cooling: the gold button must be disabled and count down.
    await choose(2);
    assert.equal(await p.locator('#navShuttle').isDisabled(),true);
    assert.match(await label(),/^观光车 \d+s$/);
    const before=await label();
    await p.evaluate(()=>window.__clockSkew+=10000);
    await p.waitForFunction(prev=>document.getElementById('navShuttleLabel').textContent!==prev,before,{timeout:5000});
    assert.equal(await p.locator('#navShuttle').isDisabled(),true);
    // Finish the 30s window: the button comes back and a second ride works.
    await p.evaluate(()=>window.__clockSkew+=21000);
    await p.waitForFunction(()=>!document.getElementById('navShuttle').disabled,null,{timeout:5000});
    assert.equal(await label(),'观光车直达');
    assert.equal(await p.locator('#navShuttle').isDisabled(),false);
    await p.tap('#navShuttle');
    await p.waitForSelector('#shuttleTrip:not([hidden])',{timeout:2500});
    await p.waitForSelector('#shuttleTrip',{state:'hidden',timeout:6000});
    assert.ok(await p.evaluate(()=>Waypoint.shuttleCooldown)>0);
    assert.deepEqual(errors,[]);
    console.log('PASS shuttle cooldown 30s: countdown, disabled button, expiry and reuse');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
