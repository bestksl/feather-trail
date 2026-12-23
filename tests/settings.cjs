const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=new URL(process.argv[2]||process.env.TEST_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
url.search='?map=shushan&season=summer';
async function check(browser,width,height){
  const touch=width<1000;
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
    reducedMotion:'reduce',offline:url.protocol==='file:'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
  const hit=sel=>p.locator(sel)[touch?'tap':'click']({timeout:4500});
  const photo=name=>process.env.XY_CAPTURE&&p.screenshot({type:'jpeg',quality:93,scale:'css',
    path:path.join(process.env.XY_CAPTURE,'prefs-'+name+width+'.jpg')});
  const playing=()=>p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
  try{
    await p.addInitScript(()=>sessionStorage.setItem('xy:field.pack',JSON.stringify({used:3,second:false})));
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await playing();
    assert.equal(await p.evaluate(()=>SceneQuality.level),'high');
    assert.equal(await p.locator('#qualityPicker,[data-quality]').count(),0);
    assert.equal(await p.evaluate(()=>CameraPower.left),197);
    await photo('field');
    await hit('#settingsBtn');
    await hit('[data-level=high]');await hit('[data-level=low]');
    assert.equal(await p.evaluate(()=>SceneQuality.level),'low');
    await hit('[data-level=high]');
    await hit('#fpsSwitch');
    await p.waitForFunction(()=>Number($('fpsValue')?.textContent)>0,null,{timeout:5000});
    assert.equal(await p.getAttribute('#fpsSwitch','aria-checked'),'true');
    await p.waitForFunction(()=>/\d+ Hz/.test($('refreshHint').textContent),null,{timeout:5000});
    console.log(width,await p.innerText('#refreshHint'),await p.innerText('#fpsValue'),'FPS');
    assert.equal(await p.getAttribute('[data-level=high]','aria-pressed'),'true');
    await photo('menu');
    await hit('#resumeGame');
    await p.waitForFunction(()=>parseInt($('frameRate').textContent)>0);
    if(touch)assert.ok(await p.evaluate(()=>{
      const a=$('frameRate').getBoundingClientRect(),b=$('crouch').getBoundingClientRect();
      return a.left>=b.right||a.right<=b.left||a.top>=b.bottom||a.bottom<=b.top;
    }),'FPS overlaps crouch');
    await photo('meter');
    if(touch)await hit('#af');else await p.keyboard.down('f');
    await p.waitForFunction(()=>!!hold&&!travel,null,{timeout:4500});
    await photo('aim');
    await hit('#finderSettings');
    if(!touch)await p.keyboard.up('f');
    await hit('#exitGame');
    await hit('#cancelExit');
    assert.equal(await p.evaluate(()=>CameraPower.left),197);
    await hit('#exitGame');
    await hit('#goHome');
    await p.locator('#enterSite:visible').waitFor({timeout:4500});
    assert.ok(await p.evaluate(()=>!ready&&!dialog.open&&$('returnSite').hidden&&!AutoShot.active&&!hold&&$('frameRate').getClientRects().length===0));
    await hit('#enterSite');await hit('[data-play=solo]');await hit('#startGame');
    await playing();
    assert.equal(await p.textContent('#autoShot span'),'自动拍摄');
    assert.equal(await p.evaluate(()=>CameraPower.summary().card),400);
    await hit('#settingsBtn');
    assert.equal(await p.getAttribute('#fpsSwitch','aria-checked'),'true');
    await hit('#resumeGame');
    // The expanded map's first insect patch is at gate 22, away from stop 0.
    const patch=await p.evaluate(()=>Shushan.big?22:0);
    if(!await p.evaluate(i=>Math.hypot(cam.x-Shushan.stations[i].x,cam.z-Shushan.stations[i].z)<.1,patch))
      await require('./finish-ride.cjs').visit(p,patch,hit);
    await require('./find-insect.cjs')(p);await hit('#macroOpen');await hit('[data-loadout=macro]');
    await p.waitForFunction(()=>Macro.active&&!KitSwap.busy,null,{timeout:9000});
    if(await p.isVisible('#microGotIt'))await hit('#microGotIt');
    assert.ok(await p.isVisible('#frameRate'));
    await photo('macro');
    await hit('#microSettings');
    await p.waitForFunction(()=>Number($('fpsValue')?.textContent)>0,null,{timeout:5000});
    await hit('[data-level=low]');
    await hit('#fpsSwitch');await hit('#resumeGame');
    assert.ok(await p.isHidden('#frameRate'));
    await hit('#microSettings');await hit('#exitGame');await hit('#goHome');
    assert.ok(await p.evaluate(()=>!Macro.active&&!ready&&!$('atlas').hidden));
    await p.reload({waitUntil:'domcontentloaded',timeout:90000});
    await playing();
    assert.ok(await p.evaluate(()=>SceneQuality.level==='low'&&$('frameRate').hidden));
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,'live FPS, quality, viewfinder, exit, re-entry, persistence');
  }catch(e){await photo('error');throw e}finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch();
  try{for(const [w,h] of [[844,390],[320,568],[1366,768]])await check(b,w,h)}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
