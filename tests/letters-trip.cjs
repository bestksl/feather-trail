// Optional long outing. Sail a normal speedboat service and let the game
// clock run. No station changes, travel acceleration or injected exposures.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
url.searchParams.set('season','summer');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},
      offline:url.protocol==='file:',serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,240))});
    p.setDefaultTimeout(10000);
    const wait=(fn,timeout=10000)=>p.waitForFunction(fn,null,{timeout});
    const act=(key,value)=>p.tap('[data-po="'+key+'"]'+(value==null?'':'[data-value="'+value+'"]'));
    const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(FieldAccount.key('field-letters-v1'))));
    const snap=async label=>{
      if(!process.env.XY_CAPTURE)return;
      await p.waitForTimeout(210);
      await p.screenshot({path:path.join(process.env.XY_CAPTURE,'ship-'+label+'.jpg'),quality:92});
    };
    const shoot=async()=>{
      const n=await p.evaluate(()=>photos.length);
      await p.tap('#af');await wait(()=>hold&&!travel);
      await p.tap('#shutter');await p.waitForFunction(n=>!shooting&&photos.length>n,n);
      await p.tap('#af');await wait(()=>!hold&&!travel);
    };
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await wait(()=>!$('postOpen').disabled,45000);
    await p.tap('#postOpen');await act('jobs');await act('group','ship');await act('job','bank');
    await act('go',6);await wait(()=>ready&&cam.place===6&&!travel&&!dialog.open,70000);
    await shoot();let s=await read();assert.ok(s.receipts.bank&&!s.receipts.deck&&!s.receipts.isle);
    await p.tap('#task');await act('sibling','deck');await act('go',6);
    await wait(()=>!$('captainTag').hidden);await p.tap('#captainTag');
    await p.tap('[data-ship="1"]');await p.tap('[data-sail="0"]');
    await wait(()=>cam.aboard&&Ferry.voyage?.distance>12);
    console.log('PASS real shot at Zhongmiao, voyage started');
    await shoot();s=await read();assert.ok(s.receipts.deck&&!s.receipts.isle);
    await p.tap('#task');await snap('deck');await act('sibling','isle');await act('go',6);
    await p.tap('#task');await act('jobs');await act('group','gate');await act('job','crumb');await act('go',4);
    assert.match(await p.textContent('#postError'),/下船/);assert.equal((await read()).pin,'isle');
    await p.tap('#close');await snap('cruise');
    console.log('PASS deck receipt, other maps locked while aboard, waiting for scheduled arrival');
    await wait(()=>Ferry.voyage?.done,115000);
    await shoot();assert.ok(!(await read()).receipts.isle);
    await p.tap('#ferryPause');await wait(()=>!cam.aboard&&Ferry.port===1);
    await shoot();s=await read();assert.ok(s.receipts.isle&&s.receipts.deck&&s.receipts.bank);
    assert.equal(s.pages.length,0);
    await p.tap('#task');await snap('island');await act('seals');await act('seal','ship');
    assert.match(await p.textContent('.poGoal'),/已点亮/);await snap('stamp');
    assert.deepEqual(errors,[]);
    console.log('PASS only a landed photo counts at Laoshan, 3 ferry letters, seal and no main-story credit');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
