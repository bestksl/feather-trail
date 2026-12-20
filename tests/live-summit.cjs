// Three independent players. The third player walks to the summit. Use
// the actual vehicle, menus and JPEG download for the group photo.
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const {client,equip,synchronized,players,errors,out,save}=require('./live-costumes.cjs');
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch(),pages=[];
  const snap=(p,name)=>p.screenshot({path:out+'/'+name+'.jpg',quality:94});
  try{
    for(const i of players.keys())pages.push(await client(browser,i));
    const [driver,passenger,other]=pages;
    const setup=await Promise.all(pages.map((p,i)=>equip(p,players[i])));
    await Promise.all(pages.map(p=>synchronized(p,setup)));
    await driver.click('#motor');await driver.click('#mountCar');
    await driver.waitForFunction(()=>cam.ride?.seat===0);
    await passenger.click('#motor');await passenger.click('[data-ride="1"]');
    await passenger.waitForFunction(()=>cam.ride?.seat===1);
    await other.click('#motor');
    await other.waitForSelector('[data-ride="1"]:disabled');
    await snap(other,'bike-full');
    await other.click('#close');
    await driver.waitForTimeout(550);
    await snap(driver,'two-riders');
    await other.click('#minimap');await other.click('#mapStops');await other.click('[data-stop="5"]');
    await require('./walk-room.cjs')(other,5);
    await driver.click('#summitRide');
    await driver.waitForFunction(()=>FieldDrive.cruise);
    await driver.waitForFunction(()=>cam.z>32||cam.z<-12,null,{timeout:30000});
    await snap(passenger,'passenger');
    const distance=await passenger.evaluate(()=>Math.hypot(cam.x-LiveRoom.players[0].x,cam.z-LiveRoom.players[0].z));
    assert.ok(distance<3);
    await driver.waitForFunction(()=>!FieldDrive.cruise,null,{timeout:70000});
    console.log('arrived',await driver.evaluate(()=>[cam.x,cam.z,cam.walked]));
    await Promise.all(pages.map(p=>p.waitForFunction(()=>FieldDrive.atPeak()&&LiveRoom.players.every(v=>Shushan.summitDeck(v.x,v.z)))));
    await driver.waitForTimeout(520);
    await snap(driver,'arrived');
    await driver.click('#tripPortrait');
    await driver.waitForSelector('#photoFrame[data-mode=vehicle]');
    assert.equal(await driver.getAttribute('#photoCount','data-count'),'3');
    assert.match(await driver.innerText('#photoVehicle'),/山顶/);
    assert.deepEqual(await driver.locator('#portraitVehicle option').evaluateAll(options=>options.map(o=>o.value)),['bike']);
    assert.ok(await driver.isHidden('#portraitVehicle'));
    await save(driver,'summit-bike');
    await snap(driver,'summit-photo-ui');
    for(const mode of ['lineup','action']){
      await driver.click('[data-shot-mode="'+mode+'"]');
      await driver.waitForSelector('#photoFrame[data-mode="'+mode+'"]');
      assert.equal(await driver.getAttribute('#photoCount','data-count'),'3');
      await save(driver,'summit-'+mode);
    }
    await driver.click('#close');await driver.click('#tripWalk');
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!cam.ride&&!LiveRoom.players.some(v=>v.kind))));
    await driver.waitForTimeout(300);await snap(driver,'lookout');
    for(const p of pages){
      assert.equal(await p.evaluate(()=>photos.length),0);
      await p.click('#liveBadge');await p.click('#liveLeave');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS two seats, third refused, shared summit arrival, bike and two on-foot portraits, dismount and album integrity.');
  }catch(e){
    console.error(errors.slice(0,5));
    for(const [i,p] of pages.entries()){
      await snap(p,'error'+i).catch(()=>{});
      console.error(await p.evaluate(()=>[cam.ride,cam.x,cam.z,LiveRoom.players.map(p=>[p.kind,p.driver,p.x,p.z,p.seat]),$('toast').textContent]).catch(()=>null));
    }
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
