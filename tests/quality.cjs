// node tests/isolated.cjs tests/quality.cjs
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=process.argv[2]||process.env.TEST_URL||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href;

async function checkPicker(p,quality){
  await p.waitForSelector('#homeGuide:enabled');
  assert.equal(await p.locator('#qualityPicker,#qualityHint,[data-quality]').count(),0);
  assert.equal(await p.evaluate(()=>SceneQuality.level),quality);
  const button=p.locator('#downloadMap');
  if(await button.count()){
    if(await button.isEnabled())await button.click({trial:true});
    const problems=await button.evaluate(el=>{
      const a=el.getBoundingClientRect(),issues=[];
      if(a.left<0||a.top<0||a.right>innerWidth||a.bottom>innerHeight)issues.push('offscreen');
      for(const other of document.querySelectorAll('#atlas button')){
        if(el===other||!other.getClientRects().length)continue;
        const b=other.getBoundingClientRect();
        if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&
           Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)issues.push(other.id||other.textContent);
      }
      return issues;
    });
    assert.deepEqual(problems,[],'download '+JSON.stringify(p.viewportSize()));
  }
}

async function run(browser,mobile){
  const viewport=mobile?{width:844,height:390}:{width:1200,height:680};
  const p=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,
    deviceScaleFactor:2,offline:url.startsWith('file:'),reducedMotion:'reduce'});
  const errors=[],initial='high',alternate='low';
  p.on('pageerror',e=>errors.push(e.message));
  const click=sel=>mobile?p.tap(sel):p.click(sel);
  const arrive=id=>p.waitForFunction(id=>window.XY_ENTERED&&ready&&cam.place===id&&
    $('atlas').hidden&&$('loading').hidden,id,{timeout:60000});
  const load={waitUntil:'domcontentloaded',timeout:60000};
  try{
    await p.goto(url,load);
    await checkPicker(p,initial);
    for(const selector of ['#atlasBrand h1','header h1','.loadTitle']){
      assert.equal(await p.textContent(selector),'旷野之翼');
    }
    const enter=async id=>{
      await click('#enterSite');await click('[data-play="solo"]');await click('#startGame');await arrive(id);
    };
    await enter(4);
    const dpr={[initial]:await p.evaluate(()=>cam.dpr)};
    await click('#settingsBtn');
    assert.equal(await p.getAttribute('[data-level=high]','aria-pressed'),'true');
    await click('[data-level=low]');await click('#resumeGame');
    dpr[alternate]=await p.evaluate(()=>cam.dpr);
    assert.ok(dpr.low>0&&dpr.low<dpr.high,JSON.stringify(dpr));
    // Chromium cannot emulate another device size while the window is fullscreen.
    if(await p.evaluate(()=>!!document.fullscreenElement)){
      assert.ok(mobile,'desktop entry should keep the window size');
      await click('#fullscreen');await p.waitForFunction(()=>!document.fullscreenElement);
    }

    await click('#place');
    for(const size of [...(mobile?[{width:568,height:320}]:[{width:800,height:500}]),{width:390,height:844},viewport]){
      await p.setViewportSize(size);
      await p.waitForFunction(expected=>turned===expected,mobile&&size.height>size.width);
      await checkPicker(p,alternate);
    }
    await click('#returnSite');await arrive(4);
    assert.ok(await p.evaluate(()=>!document.fullscreenElement),'manual exit survives map changes');
    await p.reload(load);
    await checkPicker(p,alternate);
    assert.equal(await p.locator('[data-scene="0"]').count(),0);
    const legacy=new URL(url);legacy.searchParams.set('map','woods');
    await p.goto(legacy.href,load);await arrive(0);
    assert.equal(await p.evaluate(()=>TrailGS.active&&TrailGS.quality),alternate);
    await click('#density');
    assert.equal(await p.evaluate(()=>TrailGS.quality),initial);
    await click('#place');await checkPicker(p,initial);
    assert.deepEqual(errors,[]);
    console.log('quality OK',mobile?'mobile':'desktop',dpr);
  }finally{await p.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{await run(browser,false);await run(browser,true)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
