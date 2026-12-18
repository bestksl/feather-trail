// Exercise the real touch targets and both directions of the foreground swap.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=new URL(process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')));
url.searchParams.set('map','orchard');
async function check(b){
  const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
    reducedMotion:'no-preference',offline:url.protocol==='file:'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/Camera animation|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(0,140))});
  p.setDefaultTimeout(15000);
  const snap=async name=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+'.jpg'),quality:91});
  };
  const kitButton=async (selector,label)=>{
    const button=p.locator(selector);
    await button.waitFor({state:'visible'});
    assert.equal((await button.innerText()).trim(),label);
    return button.boundingBox();
  };
  const field=()=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!Macro.active&&!KitSwap.busy&&!travel&&!dialog.open,null,{timeout:85000});
  const insect=()=>p.waitForFunction(()=>Macro.active&&!KitSwap.busy&&!$('microView').inert&&$('microAf').className==='locked');
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await field();
    await require('./find-insect.cjs')(p);
    const start=await p.evaluate(()=>[cam.yaw,cam.pitch,tele]);
    const back=await p.locator('#turnBack').boundingBox();
    const cdp=await p.context().newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:back.x+back.width/2,y:back.y+back.height/2}]});
    await p.waitForFunction(()=>$('turnBack').getAttribute('aria-pressed')==='true');
    assert.ok(Math.cos(await p.evaluate(()=>cam.yaw)-start[0])<-.9999);
    await snap('hold-back');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForFunction(()=>$('turnBack').getAttribute('aria-pressed')==='false');
    assert.deepEqual(await p.evaluate(()=>[cam.yaw,cam.pitch,tele]),start);
    const pos=await kitButton('#macroOpen','微距');
    await p.evaluate(()=>{
      window.layers=[];
      new MutationObserver(records=>{
        for(const r of records)for(const n of r.addedNodes)if(n.id==='kitMotion')layers.push(n.dataset.to);
      }).observe(camera,{childList:true});
    });
    for(const dir of ['macro','tele']){
      const into=dir==='macro';
      await p.tap(into?'#macroOpen':'#microTele');
      await p.waitForSelector('#kitMotion[data-to="'+dir+'"] canvas');
      await p.keyboard.press('z'); // Ignore repeated switches during the gesture.
      await p.waitForFunction(m=>KitSwap.busy&&m===!$('microView').hidden,into);
      if(process.env.XY_CAPTURE){await p.waitForTimeout(220);await snap('swap-'+dir)}
      if(into)await insect();else await field();
      assert.equal(await p.locator('#kitMotion').count(),0);
      const next=await kitButton(into?'#microTele':'#macroOpen',into?'长焦':'微距');
      for(const key in pos)assert.ok(Math.abs(pos[key]-next[key])<=1,'button changed '+key);
      await snap('ready-'+dir);
    }
    assert.deepEqual(await p.evaluate(()=>[cam.yaw,cam.pitch,tele]),start);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.tap('#macroOpen');await insect();
    await p.tap('#microTele');await field();
    assert.deepEqual(await p.evaluate(()=>window.layers),['macro','tele']);
    assert.deepEqual(errors,[]);
    console.log('PASS',url.protocol,'touch hold and release, two-way camera animation, input guard, same button bounds, reduced motion',pos);
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
