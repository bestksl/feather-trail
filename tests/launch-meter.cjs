// Slow stylesheet, engine, terrain and failed script on a cold visit.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    const errors=[];
    p.setDefaultTimeout(13500);
    p.on('pageerror',e=>errors.push(e.message));
    const url=process.argv[2]||process.env.TEST_URL;
    const shot=name=>process.env.XY_CAPTURE?p.screenshot({path:process.env.XY_CAPTURE+'/'+name+'.png'}):null;
    async function gate(pattern){
      let release;
      const wait=new Promise(resolve=>{release=resolve});
      await p.route(pattern,async r=>{await wait;await r.continue()},{times:1});
      return release;
    }
    const style=await gate('**/style.css*'),engine=await gate('**/three.js*'),terrain=await gate('**/assets/mountsky.webp*');
    await p.goto(url,{waitUntil:'commit'});
    await p.waitForSelector('#launchTrack');
    assert.ok(await p.isVisible('#launchStep'));
    assert.equal(await p.locator('#launch .entry time').count(),3);
    const still=await p.innerText('#launchPercent');
    await shot('opening');
    await p.waitForTimeout(700);
    assert.equal(await p.innerText('#launchPercent'),still);
    assert.doesNotMatch(await p.innerText('#launchTime'),/约剩|估算/);
    style();
    await p.waitForSelector('#atlas #launchTrack');
    const progress=()=>p.evaluate(()=>Number(document.querySelector('#launchTrack').getAttribute('aria-valuenow')));
    const initial=await progress();
    assert.ok(initial>0&&initial<90);
    const [done,total]=(await p.innerText('#launchTime')).match(/\d+/g).map(Number);
    assert.equal(initial,Math.floor(100*done/total));
    assert.ok(await p.isDisabled('#enterSite'));
    for(const [width,height] of [[844,390],[568,320],[320,568],[667,375],[390,844],[1280,720]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(220);
      await shot('meter'+width);
      assert.ok(await p.evaluate(()=>{
        const el=document.getElementById('launchMeter'),b=el.getBoundingClientRect();
        const q=document.getElementById('mapTools').getBoundingClientRect();
        return (b.right<=q.left||b.bottom<=q.top||b.left>=q.right||b.top>=q.bottom)&&b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight&&
          el.querySelector('.numbers').scrollWidth<=el.querySelector('.numbers').clientWidth+1;
      }),'clipped '+width);
    }
    await p.setViewportSize({width:844,height:390});
    await p.tap('[data-scene="6"]');
    assert.equal(await p.innerText('#destination'),'姥山岛');
    await p.waitForSelector('#launchMeter.stalled #launchRetry:visible');
    assert.equal(await p.innerText('#launchStep'),'加载较慢');
    engine();
    await p.waitForSelector('#enterSite:enabled');
    assert.ok(await p.isHidden('#launchMeter'));
    await p.tap('#enterSite');await p.tap('[data-play="solo"]');await p.tap('#startGame');
    await p.waitForSelector('#loadTrack');
    await p.waitForFunction(()=>parseInt(document.getElementById('loadPercent').textContent)>6);
    await p.waitForTimeout(700);
    assert.ok(parseInt(await p.innerText('#loadPercent'))<100);
    assert.doesNotMatch(await p.innerText('#loadState'),/约剩|估算/);
    const waiting=await p.innerText('#loadPercent');
    assert.match(await p.innerText('#loadStage'),/地图/);
    await shot('scene');
    await p.waitForSelector('#loadSlow:visible');
    assert.match(await p.innerText('#loadState'),/已等待/);
    assert.equal(await p.innerText('#loadPercent'),waiting);
    terrain();
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&cam.place===6);
    assert.equal(await p.textContent('#loadPercent'),'100%');
    assert.ok(await p.isHidden('#loadSlow'));
    assert.deepEqual(errors,[]);
    await p.route('**/three.js*',r=>r.abort(),{times:1});
    await p.goto(url,{waitUntil:'commit'});
    await p.waitForSelector('#launchMeter.stalled #launchRetry');
    await shot('retry');
    await p.tap('#launchRetry');
    await p.waitForSelector('#enterSite:enabled');
    console.log('PASS cold launch, responsive meter, selection, field, missing engine and retry');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
