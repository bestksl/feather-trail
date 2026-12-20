// node tests/isolated.cjs tests/account-reconnect.cjs http://127.0.0.1:PORT/
// Only run against a local room server with a disposable -db.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/');
const login='bird'+crypto.randomUUID().slice(0,12),password=crypto.randomUUID();
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'});
    p.setDefaultTimeout(22000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const tap=id=>p.tap('#'+id);
    const credentials=async()=>{
      await p.fill('#playerLogin',login);await p.fill('#playerPassword',password);
      await tap('authSubmit');
    };
    const me='**/api/me',reload=()=>p.reload({waitUntil:'domcontentloaded'});
    const partition=()=>p.evaluate(()=>FieldAccount.key('journal'));
    const signed=()=>p.waitForSelector('#accountOpen.signed');
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await tap('accountOpen');await tap('newPlayer');await p.fill('#playerName','松雀');await credentials();
    await tap('recoveryDone');await signed();
    const own=await partition();assert.match(own,/^xy:player:[0-9a-f]{32}:journal$/);

    // Every session read takes longer than the former 3.5 second deadline.
    // The second request must still open the same user's actual account.
    let attempts=0;
    await p.route(me,async r=>{
      attempts++;
      const response=await r.fetch();
      await new Promise(done=>setTimeout(done,4100));
      await r.fulfill({response}).catch(()=>{}); // the first request was cancelled
    });
    await reload();await p.waitForSelector('#retryAccount:disabled');
    assert(await p.isEnabled('#continueGuest'));
    await signed();assert.equal(attempts,2);assert.equal(await partition(),own);
    await p.unroute(me);

    // Three unavailable reads exercise both auto-retry and manual failure.
    const interrupt=times=>p.route(me,r=>r.fulfill({status:503,body:'unavailable'}),{times});
    await interrupt(3);await reload();await p.waitForSelector('#retryAccount:enabled');
    const navigation=await p.evaluate(()=>performance.timeOrigin);
    await tap('retryAccount');await p.waitForSelector('#retryAccount:enabled');
    await tap('retryAccount');await signed();
    assert.equal(await p.evaluate(()=>performance.timeOrigin),navigation);
    assert.equal(await partition(),own);

    // Opening a guest album requires a clean page boundary to switch back.
    await p.setViewportSize({width:390,height:844});
    await interrupt(2);await reload();await p.waitForSelector('#retryAccount:enabled');
    await tap('continueGuest');await p.waitForSelector('#accountOpen');
    assert.equal(await partition(),'xy:journal');assert(await p.isHidden('#rankOpen'));
    await tap('accountOpen');await tap('restoreLogin');await signed();
    assert.equal(await partition(),own);

    // With no server cookie, the same guest choice must still permit sign-in.
    await p.context().clearCookies();await interrupt(2);await reload();
    await p.waitForSelector('#retryAccount:enabled');await tap('continueGuest');
    await tap('accountOpen');
    let posts=0;
    p.on('request',r=>{if(r.url()===url.origin+'/api/login')posts++});
    await p.route('**/api/login',r=>r.abort(),{times:1});
    await credentials();await p.waitForSelector('#accountError:not(:empty)');
    assert.equal(posts,1);assert.equal(await partition(),'xy:journal');
    await credentials();await signed();assert.equal(posts,2);
    assert.equal(await partition(),own);assert.deepEqual(errors,[]);
    console.log('PASS slow reads, manual retry, guest isolation, existing session recovery and explicit login');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
