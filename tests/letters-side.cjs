// Follow a commission without ever opening the story. Use the public controls
// to move between locations, set a walking marker and change seasons.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
url.searchParams.set('season','summer');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    const p=await browser.newPage({offline:url.protocol==='file:',viewport:{width:1280,height:720},serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,240))});
    p.setDefaultTimeout(10000);
    const wait=(f,data,timeout=10000)=>p.waitForFunction(f,data,{timeout});
    const act=(name,value)=>p.click('[data-po="'+name+'"]'+(value==null?'':'[data-value="'+value+'"]'));
    const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(FieldAccount.key('field-letters-v1'))));
    const readyAt=site=>wait(i=>ready&&!dialog.open&&cam.place===i&&!travel&&!hold,site,90000);
    const request=async(group,job)=>{await act('jobs');await act('group',group);await act('job',job)};
    const capture=async label=>{
      if(!process.env.XY_CAPTURE)return;
      await p.waitForTimeout(180);
      await p.screenshot({path:path.join(process.env.XY_CAPTURE,'side-'+label+'.jpg'),quality:92});
    };
    const shoot=async()=>{
      const n=await p.evaluate(()=>photos.length);
      await p.mouse.move(640,360);await p.keyboard.press('q');await wait(()=>hold&&!travel);
      await p.keyboard.press('Space');await wait(n=>!shooting&&photos.length>n,n);
      await p.keyboard.press('q');await wait(()=>!hold&&!travel);
    };
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:70000});
    await wait(()=>!$('postOpen').disabled,null,50000);
    await p.click('#postOpen');await request('flower','footbridge');await act('go',1);await readyAt(1);
    await p.click('#task');await capture('footbridge');await act('mark');
    await wait(()=>Waypoint.goal?.name==='北木桥'&&FieldMap.visible&&!FieldDrive.trip);
    assert.equal((await state()).pin,'footbridge');
    await capture('waypoint');await p.click('#mapClose');
    console.log('PASS side only, marker on the actual bridge without starting a ride');
    await p.click('#task');await request('gate','weather');
    for(const season of [1,3]){
      await p.selectOption('#postSeason',String(season));await capture('season'+season);
      await act('season');await readyAt(4);
      assert.equal(await p.evaluate(()=>cam.season),season);
      await shoot();
      assert.equal((await state()).pages.length,0);
      await p.click('#task');
    }
    const winter=await state();
    assert.deepEqual(winter.tallies.weather,[1,3]);
    assert.ok(winter.receipts.weather&&winter.receipts.snow&&winter.receipts.north);
    await capture('winter');
    console.log('PASS summer and winter, gate + second season + winter receipt, no story progress');
    const check=await p.evaluate(async()=>{
      // The hosted bundle loads these two station catalogues on demand.
      if(window.XY_BOOT?.scene)await Promise.all([7,8].map(i=>window.XY_BOOT.scene(i)));
      const wrong=[];
      for(const j of Letters.stops){
        const [site]=j.sites;
        const stops=(site===4?Shushan:Trail.parks[site]).stations;
        const pt=stops.find(pt=>pt.name===j.stop);
        if(!pt||!Number.isFinite(pt.x+pt.z))wrong.push([site,j.stop,'station']);
      }
      const ids={regular:[4,22,23],owl:[27,28],reed:[6,8,80],blue:[0],circle:[3,14],
        leg:[6,15,16,25],tail:[1,2,4],pilot:[6,15,26],hawk:[174,160]};
      for(const [key,list] of Object.entries(ids)){
        const j=Letters.byId.get(key),site=j.sites[0];
        for(const id of list){
          if(!j.goal.includes(birds[id].name)||!belongsHere(site,birds[id])||!j.test({kind:'photo',place:site,bird:id}))
            wrong.push([site,key,id,birds[id].name,'bird']);
        }
      }
      return {wrong,stops:Letters.stops.length,ids:Object.values(ids).flat().length};
    });
    assert.deepEqual(check.wrong,[]);
    console.log('PASS catalogue and positions',check);
    await request('gate','regular');await act('find');await readyAt(4);
    assert.equal(await p.evaluate(()=>chosenSpecies),4);
    assert.equal((await state()).pin,'regular');
    await p.click('#task');await request('small','tiny');await act('go',4);await readyAt(4);
    // Reuse the game's macro test helper to walk to and aim at a real insect.
    await require('./find-insect.cjs')(p);await p.keyboard.press('z');
    await wait(()=>Macro.active&&!KitSwap.busy&&$('microAf').className==='locked'&&$('microAf').offsetWidth>0,null,45000);
    await p.click('#microShoot');await p.waitForSelector('#microReceipt');
    const micro=await state();
    assert.equal(micro.receipts.tiny.kind,'macro');assert.ok(micro.receipts.tiny.insect!=null);
    assert.equal(micro.pages.length,0);assert.ok(await p.evaluate(()=>MacroAlbum.count>0));
    await capture('micro');await p.click('#microExit');await wait(()=>!Macro.active&&!KitSwap.busy);
    await p.click('#task');await capture('tiny');await act('finishJob');
    assert.equal((await state()).pin,'');
    console.log('PASS species search, real macro AF + save + reply, close tracking, no story progress');
    await act('story');await act('go',4);await readyAt(4);
    assert.equal((await state()).pin,'main');
    await p.reload({waitUntil:'domcontentloaded',timeout:60000});
    await wait(()=>!$('postOpen').disabled,null,50000);
    assert.match(await p.textContent('#postOpen'),/继续故事/);
    await p.click('#enterSite');await p.click('[data-play="solo"]');await p.click('#startGame');await readyAt(4);
    const resumed=await state();
    assert.equal(resumed.pin,'');assert.deepEqual(resumed.receipts,micro.receipts);
    await shoot();assert.deepEqual(await state(),resumed);
    assert.deepEqual(errors,[]);
    console.log('PASS free exploration after reload keeps the letters and does not record new photos');
    await p.keyboard.press('j');await act('go',4);await readyAt(4);
    const pinned=await state();
    await p.click('#place');await p.click('[data-scene="1"]');await p.click('#enterSite');
    assert.match(await p.textContent('[data-play="solo"]'),/继续跟拍/);
    await p.click('#startGame');await readyAt(1);
    assert.deepEqual(await state(),pinned);
    assert.ok(await p.isVisible('#fieldMail'));
    await p.click('#place');await p.click('#hostRace');await p.click('#startGame');
    await wait(()=>BirdRace.running&&!dialog.open&&ready,null,60000);
    assert.ok(await p.isHidden('#fieldMail'));
    await shoot();assert.deepEqual(await state(),pinned);
    await p.keyboard.press('j');await p.waitForSelector('#postBoard');
    assert.ok(await p.isDisabled('[data-po="go"]'));await p.click('#close');
    await p.click('#raceBadge');await p.click('#raceOther');await p.click('#raceOther');
    await wait(()=>!BirdRace.running&&!dialog.open&&!$('fieldMail').hidden);
    await shoot();assert.equal((await state()).pages.length,1);
    assert.deepEqual(errors,[]);
    console.log('PASS AI race suspends story credit until the player returns to the field');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
