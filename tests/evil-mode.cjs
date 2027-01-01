// Run on loopback only. Use the real settings, car picker, permit and collision grid.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
const shots=process.env.XY_CAPTURE;
(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']});
  try{
    const errors=[];
    const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'});
    const field=async()=>{
      const p=await ctx.newPage();
      p.on('pageerror',e=>errors.push(e.stack));
      p.setDefaultTimeout(9000);
      await p.addInitScript(()=>{localStorage.setItem('xy:activityOff','1');let seed=10871;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
      await p.goto(new URL('?map=beiyanhu&season=summer',url).href,{waitUntil:'domcontentloaded'});
      await readyPage(p);
      return p;
    };
    async function readyPage(p){
      await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:60000});
      await p.evaluate(()=>{FramePace.frame=()=>false});
    }
    const p=await field(),tap=async s=>{await p.tap(s);await p.waitForTimeout(76)};
    const snap=async (name)=>{if(shots)await p.screenshot({path:shots+'/wrc-'+name+'.jpg',quality:93})};
    const open=()=>tap('#settingsBtn'),start=async()=>{await tap('#motor');await tap('[data-car=wrc]');await tap('#mountCar')};
    const confirm=async()=>{
      await tap('#evilMode');
      assert.ok(await p.isDisabled('#evilConfirm'));
      await tap('#evilAgree');await tap('#evilConfirm');
      assert.equal(await p.getAttribute('#evilMode','aria-checked'),'true');
    };
    const state=()=>p.evaluate(()=>[RoadPatrol.evil,ForestPass.read().signed,ForestPass.read().stop,!!cam.ride]);
    await open();assert.equal(await p.getAttribute('#evilMode','aria-checked'),'false');
    await tap('#evilMode');await snap('agree');
    assert.ok(await p.isDisabled('#evilConfirm'));
    assert.match(await p.innerText('#panel'),/破坏环境/);
    await tap('#evilAgree');await tap('#evilCancel');
    assert.deepEqual(await state(),[false,0,0,false]);
    await tap('#evilMode');await tap('#close');assert.deepEqual(await state(),[false,0,0,false]);
    await open();await confirm();await snap('enabled');await tap('#resumeGame');
    await start();
    assert.deepEqual(await state(),[true,0,0,true]);
    // Sustained 39 km/h past a patrolled dam. Same start as ranger-field.
    const fast=await p.evaluate(()=>{
      Object.assign(cam,{x:-295,z:504-155*221/285,yaw:Math.atan2(-285,221)});
      let metres=0,over=0,peak=0;
      const near=ForestPass.reserve(Beiyan.plan.stations,ParkRoute.units(8));
      for(let i=0;i<430&&cam.ride;i++){
        const d=FieldDrive.step(0,FieldDrive.rally.speed>10.8?0:1,1/60);
        metres+=d;
        if(d>0&&near(cam.x,cam.z)&&FieldDrive.rally?.speed*3.6>31)peak=Math.max(peak,++over);else over=0;
      }
      return [metres,peak,$('ecoLimit').hidden,!!cam.ride];
    });
    assert.ok(fast[0]>48&&fast[1]>240&&fast[2]&&fast[3],JSON.stringify(fast));
    await tap('#tripBrake');
    // Find a flat clear stretch off a marked lane by surveying this map.
    const grass=await p.evaluate(()=>{
      for(const pt of Beiyan.plan.stations)for(let i=0;i<64;i++){
        const yaw=i*Math.PI/32,s=Math.sin(yaw),c=Math.cos(yaw);
        if(!RallyField.clear(pt.x,pt.z,yaw))continue;
        let outside=0;
        for(let d=.18;d<48;d+=.18){
          const x=pt.x+s*d,z=pt.z-c*d;
          if(!RallyField.clear(x,z,yaw,0,true)||ParkRoute.passage(x-.18*s,z+.18*c,x,z,8,false)===ParkRoute.BLOCKED)break;
          outside=RallyField.road(x,z)?0:outside+.18;
          if(outside>=8)return {x:pt.x,z:pt.z,yaw,go:d-2};
        }
      }
    });
    assert.ok(grass,'no usable grass verge found');
    const result=await p.evaluate(({x,z,yaw,go})=>{
      Object.assign(cam,{x,z,yaw});
      for(let i=0;i<600&&cam.ride&&Math.hypot(cam.x-x,cam.z-z)<go;i++)FieldDrive.step(0,1,1/60);
      const r=FieldDrive.rally;
      return [r?.dirt,RallyField.road(cam.x,cam.z),cam.blocked,r?.edge,Math.hypot(cam.x-x,cam.z-z)];
    },grass);
    assert.deepEqual(result.slice(0,4),[true,false,false,0],JSON.stringify({result,grass}));
    // Closing the door on grass must not let a direct remount bypass
    // confirmation or silently move the car back to the road.
    const tick=()=>p.evaluate(()=>{
      FieldDrive.update(World.field.scene,clock,[],false,'high');
      const car=FieldDrive.fleet?.getObjectByName('Vehicle-wrc');
      return [FieldDrive.parked,!!car,$('rideBike').hidden];
    });
    const parked=await p.evaluate(()=>[cam.x,cam.z,cam.yaw]);
    await tap('#tripWalk');
    assert.deepEqual(await tick(),[true,true,false]);
    await tap('#rideBike');
    assert.deepEqual(await p.evaluate(()=>[cam.x,cam.z,cam.yaw]),parked);
    assert.deepEqual(await state(),[true,0,0,true]);
    await tap('#tripWalk');await start(); // Garage off-road start, still no signature.
    assert.deepEqual(await state(),[true,0,0,true]);
    await open();await tap('#evilMode');assert.deepEqual(await state(),[false,0,0,false]);
    await tap('#resumeGame');assert.deepEqual(await tick(),[true,true,true]);
    await start();assert.ok(await p.isVisible('#ecoSign'));await tap('#close');
    // A legal recall on a road brings the same car back under the ranger.
    await p.evaluate(()=>{Object.assign(cam,{x:-152.1,z:-1010,yaw:0});cam.y=World.footing(cam.x,cam.z)+1.62;World.project()});
    await tap('#motor');await tap('[data-car=wrc]');
    assert.match(await p.innerText('#driveGuide'),/限速/);
    await tap('#recallRally');await tap('#ecoAgree');await tap('#ecoSign');
    assert.deepEqual(await tick(),[true,true,false]);
    await tap('#rideBike');assert.ok(await p.evaluate(()=>cam.ride&&FieldDrive.rally&&!FieldDrive.rally.unrestricted));
    await open();await confirm();
    assert.ok(await p.evaluate(()=>FieldDrive.rally?.unrestricted&&FieldDrive.rally.speed===0&&$('ecoLimit').hidden));
    await tap('#evilMode');await tap('#resumeGame');
    assert.ok(await p.evaluate(()=>!cam.ride&&!RoadPatrol.evil&&FieldDrive.parked));
    // A normal-mode impound belongs to its original slot and cannot be erased by toggling.
    const receipt=await p.evaluate(()=>{return ForestPass.intercept(1,47)});
    await open();await confirm();await tap('#resumeGame');
    await p.reload({waitUntil:'domcontentloaded'});await readyPage(p);
    assert.deepEqual(await state(),[true,receipt.signed,receipt.stop,false]);
    await start();assert.deepEqual(await state(),[true,receipt.signed,receipt.stop,true]);
    const other=await field();
    assert.deepEqual(await other.evaluate(()=>[RoadPatrol.evil,RoadPatrol.locked,FieldDrive.resume('wrc')]),[false,true,false]);
    await other.close();
    await open();await tap('#evilMode');await tap('#resumeGame');await start();
    assert.ok(await p.isVisible('#depotTime'));
    assert.deepEqual(await state(),[false,receipt.signed,receipt.stop,false]);
    await tap('#close');
    assert.deepEqual(errors,[]);
    console.log('PASS explicit evil-mode opt-in, cancel, off-road, stop/return, speed in reserve, separate tabs and receipt',fast,result);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
