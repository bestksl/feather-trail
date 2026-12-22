// Run via tests/loopback.py. Use the map/garage UI, then advance only the
// simulation clock. The real planner, steering, terrain and parking stay on.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const finish=require('./finish-walk.cjs');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const errors=[];
    const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    p.setDefaultTimeout(12000);
    const tap=id=>p.tap(id);
    const shot=name=>process.env.XY_CAPTURE?p.screenshot({path:process.env.XY_CAPTURE+'/'+name+'.png'}):null;
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(process.argv[2]+'?map=hengpaitou',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
    for(const id of [7,2,3,6,1,0]){
      if(id!==7)await p.evaluate(id=>locationChange(id),id);
      const start=await p.evaluate(()=>[cam.place,cam.x,cam.z]);
      assert.equal(start[0],id);
      await shot('start'+id);
      await tap('#motor');
      if(id===7)await shot('garage');
      await tap('#mountCar');
      assert.ok(await p.evaluate(()=>cam.ride?.kind==='bike'&&!FieldDrive.cruise));
      await tap('#tripWalk');
      await p.waitForSelector('#rideBike');
      await tap('#rideBike');
      await tap('#tripWalk');
      await tap('#motor');await tap('#rideMap');await tap('#mapStops');
      await tap(id===6?'[data-wharf="1"]':'[data-stop="1"]');
      await p.waitForSelector('#navAuto');
      if(id===7||id<=1)await shot('choice'+id);
      const state=()=>p.evaluate(()=>[cam.x,cam.z]);
      const from=await state();
      await tap('#navManual');
      assert.deepEqual(await state(),from);
      assert.ok(await p.evaluate(()=>!cam.ride&&!!Waypoint.goal));
      await tap('#navAuto');
      assert.ok(await p.evaluate(()=>cam.ride?.kind==='bike'));
      if(id===7){
        await p.waitForFunction(()=>FieldDrive.trip&&FieldDrive.fleet?.visible);
        await shot('dam');
        await tap('#tripWalk');
        assert.ok(await p.evaluate(()=>!cam.ride&&!!Waypoint.goal&&!FieldDrive.cruise));
        await tap('#navAuto');
      }
      await finish(p,1);
      if(id===7){
        await p.keyboard.press('r');
        assert.equal(await p.innerText('#navName'),'景区入口');
        await finish(p,17);
      }
      if(id!==7&&id!==6){
        await p.keyboard.press('r');
        await finish(p,0);
      }
      if(id!==6){
        // Revisit the entrance between rides. Include both directions of
        // narrow bridges, long wetland paths, and the dam's split channels.
        const legs=await p.evaluate(()=>{
          const park=Trail.parks[cam.place],home=Math.max(0,park.stations.indexOf(park.spawn));
          return park.stations.map((_,i)=>i===home?[]:[i,home]).flat();
        });
        for(const index of legs){
          await p.evaluate(index=>{
            const {x,z}=cam;
            FieldDrive.navigate(index);
            if(cam.x!==x||cam.z!==z||cam.ride?.kind!=='bike')throw Error('departure '+index);
          },index);
          await finish(p,index);
        }
        console.log('PASS',id,legs.length,'outbound and return legs');
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',id,'summon, remount, manual, scooter, stop and parking');
    }
    await p.goto(process.argv[2]+'?classic',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
    await tap('#minimap');await tap('#mapStops');await tap('[data-stop="1"]');
    await finish(p,1);
    assert.deepEqual(errors,[]);
    console.log('PASS classic creek');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
