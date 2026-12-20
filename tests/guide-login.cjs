// Use a disposable account database only. This creates synthetic profiles.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]),fs=require('node:fs'),out=process.env.XY_CAPTURE;
assert(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/');
if(out)fs.mkdirSync(out,{recursive:true});
async function check(browser,touch){
  const width=touch?844:865,login='guide'+crypto.randomUUID().slice(0,12),password=crypto.randomUUID();
  const p=await browser.newPage({viewport:{width,height:touch?390:907},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  p.setDefaultTimeout(25000);
  const errors=[],cloud=[],events=[],checks=[];
  // Observe the real signal and deadline. Count completed attempts in this
  // document only, never all route callbacks from the surrounding test.
  await p.addInitScript(()=>{
    const realFetch=window.fetch,open=indexedDB.open,timer=window.setTimeout;
    const state=window.sessionProbe={calls:[],opened:0,ready:false};
    let deadline=null;
    window.setTimeout=function(callback,ms,...args){
      if(ms<3400||ms>12000)return timer(callback,ms,...args);
      const record={ms,start:performance.now()};
      return timer(function(...values){
        deadline=record;
        try{return callback.apply(this,values)}finally{deadline=null}
      },ms,...args);
    };
    indexedDB.open=function(name,...args){
      if(name==='xunyu-v1'||name.startsWith('xunyu-player-'))state.opened++;
      return open.call(this,name,...args);
    };
    window.fetch=async function(input,init){
      if(input!=='/api/me')return realFetch(input,init);
      const start=performance.now(),entry={start,sameOrigin:init?.credentials==='same-origin'};
      state.calls.push(entry);
      init?.signal?.addEventListener('abort',()=>{
        entry.abort=performance.now();
        // The early fetch starts before account.js arms its deadline. The
        // abort event must occur synchronously inside the deadline callback.
        entry.deadline=deadline;
      },{once:true});
      try{
        const response=await realFetch(input,init);
        entry.status=response.status;
        return response;
      }catch(e){entry.failure=e.name;throw e}
    };
    addEventListener('DOMContentLoaded',()=>FieldAccount.ready.then(()=>{state.ready=true}));
  });
  const inspect=async label=>{
    await p.waitForSelector('#loginAccount');
    const result=await p.evaluate(()=>({
      ...sessionProbe,title:document.querySelector('#accountUnavailable h2').textContent,
      choices:['loginAccount','retryAccount','continueGuest'].map(id=>{
        const b=document.getElementById(id);return b&&!b.disabled&&b.getBoundingClientRect().height?b.textContent:'';
      }),
      locked:!FieldAccount.user&&!document.querySelector('#guideGrid')&&document.getElementById('accountOpen').hidden
    }));
    checks.push({label,...result});
    assert(result.locked&&!result.ready&&result.opened===0);
    assert.deepEqual(result.choices,['登录','重新连接','使用本机游客档']);
    return result;
  };
  function deadlines(result){
    assert.equal(result.calls.length,2);
    for(const [i,call] of result.calls.entries()){
      assert.equal(call.status,undefined,'unexpected HTTP response in timeout case');
      assert(call.sameOrigin&&call.deadline);
      const expected=i===0?3500:12000;
      assert(call.deadline.ms>=expected-10&&call.deadline.ms<=expected);
      assert(call.abort>=call.deadline.start+call.deadline.ms&&call.abort>call.start&&call.failure==='AbortError');
    }
    assert(result.calls[1].start>=result.calls[0].abort);
    assert.equal(result.title,'暂时无法确认登录状态');
  }
  p.on('pageerror',()=>errors.push('pageerror'));
  p.on('request',r=>{if(r.url().includes('/api/cloud/'))cloud.push('unexpected')});
  p.on('response',r=>{if(['me','login'].some(k=>r.url()===url.origin+'/api/'+k))events.push({at:new Date().toISOString(),status:r.status(),op:r.url().split('/').at(-1)})});
  const tap=id=>touch?p.tap('#'+id):p.click('#'+id);
  const shot=async id=>{
    console.log(width,id);
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    if(out)await p.screenshot({path:out+'/'+id+'-'+width+'.jpg',quality:90});
  };
  const enter=async()=>{
    await p.fill('#playerLogin',login);await p.fill('#playerPassword',password);await tap('authSubmit');
  };
  const valid=async()=>{
    await p.waitForSelector('#guideGrid');
    assert(await p.evaluate(async()=>{
      const data=await (await fetch('/api/me',{credentials:'same-origin'})).json();
      return !!data.user&&FieldAccount.user?.id===data.user.id&&
        FieldAccount.key('journal')==='xy:player:'+data.user.albumKey+':journal'&&
        !document.getElementById('guideLogin')&&!document.getElementById('accountUnavailable')&&
        !sessionStorage.getItem('xy:guide-login')&&anyCount()===0&&photos.length===0;
    }));
  };
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await tap('accountOpen');await tap('newPlayer');await p.fill('#playerName','图鉴复核');await enter();
    await tap('recoveryDone');await tap('signOut');await p.waitForSelector('#accountOpen:not(.signed)');
    await p.evaluate(async()=>{
      const time=Date.now(),src=document.createElement('canvas').toDataURL('image/jpeg');
      await db.put({id:String(time),time,src,thumb:src,bird:19,place:4,score:89,mm:140,season:1,sharp:40,compose:25,size:24,habitat:true,body:'nikon',optic:'640',fstop:'F4',iso:500,speed:'1/1250',note:'游客测试'});
    });
    await p.reload({waitUntil:'domcontentloaded'});await tap('homeGuide');
    assert(await p.evaluate(()=>!FieldAccount.user&&photos.length===1&&anyCount()===1));
    await p.selectOption('#guideSite','4');
    const site=await p.inputValue('#guideSite');assert.equal(site,'4');await shot('guest-guide');await tap('guideLogin');await shot('guide-form');
    await enter();await valid();const restoredSite=await p.inputValue('#guideSite');
    assert.equal(restoredSite,site);await shot('returned');
    await p.reload({waitUntil:'domcontentloaded'});await tap('homeGuide');await valid();await shot('restored');
    await p.context().clearCookies();
    await p.reload({waitUntil:'domcontentloaded'});const expired=await inspect('expired');
    assert.equal(expired.title,'登录已失效');assert.deepEqual(expired.calls.map(c=>c.status),[200]);
    await shot('expired');
    await tap('loginAccount');await shot('expired-form');
    await p.route('**/api/login',r=>r.fulfill({status:503,json:{enabled:false,error:'登录服务暂不可用'}}),{times:1});
    await enter();await p.waitForFunction(()=>!document.getElementById('accountUnavailable').inert&&document.getElementById('accountError').textContent.includes('不可用'));
    assert(await p.isEnabled('#continueGuest'));assert(await p.isEnabled('#retryAccount'));await enter();await valid();
    // The old count-only check accepted two callbacks even if an anonymous
    // 200 reached the application. Prove this real negative control is rejected.
    let calls=0;
    await p.route('**/api/me',r=>++calls===1?r.fulfill({status:503,json:{enabled:true}}):
      r.fulfill({json:{enabled:true,user:null,birds:[]}}),{times:2});
    await p.reload({waitUntil:'domcontentloaded'});
    const negative=await inspect('anonymous-control');
    assert.equal(calls,2);assert.deepEqual(negative.calls.map(c=>c.status),[503,200]);
    assert.equal(negative.title,'登录已失效');
    assert.throws(()=>deadlines(negative),/unexpected HTTP response/);
    await tap('retryAccount');await p.waitForSelector('#accountOpen.signed');await tap('homeGuide');await valid();
    // Keep the verified session intact. Hold the two requests until their
    // own deadlines fire. No anonymous fallback and no sleep-based verdict.
    const held=[],hold=route=>{held.push(route)};
    await p.route('**/api/me',hold);
    try{
      await p.reload({waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>sessionProbe.calls.length===2&&sessionProbe.calls.every(c=>c.failure||c.status));
      deadlines(await inspect('timeout'));
      assert.equal(held.length,2);await shot('unreachable');
    }finally{
      await p.unroute('**/api/me',hold);
      await Promise.all(held.map(route=>route.abort().catch(()=>{})));
    }
    // Only expire the synthetic login after checking both cancellations.
    // A valid session cannot be replaced by a second login.
    await tap('loginAccount');await enter();
    await p.waitForFunction(()=>document.getElementById('accountError')?.textContent.includes('登录状态已变化'));
    assert(await p.isEnabled('#retryAccount'));assert(await p.isEnabled('#continueGuest'));
    await p.context().clearCookies();await enter();await valid();await shot('timeout-return');
    await p.route('**/api/me',r=>r.fulfill({status:401,json:{enabled:true,error:'登录已过期'}}),{times:1});
    await p.reload({waitUntil:'domcontentloaded'});
    const refused=await inspect('401');
    assert.equal(refused.title,'登录已失效');assert.deepEqual(refused.calls.map(c=>c.status),[401]);
    await tap('continueGuest');await tap('homeGuide');
    assert(await p.evaluate(()=>!FieldAccount.user&&FieldAccount.key('journal')==='xy:journal'&&photos.length===1&&anyCount()===1));
    await shot('guest-isolated');
    // Simulate another tab switching the session in between a successful login
    // and the next page. No identity may be selected by a pending guide return.
    await p.context().clearCookies();
    await tap('guideLogin');
    await p.route('**/api/me',r=>r.fulfill({json:{enabled:true,user:{id:999999999,albumKey:'b'.repeat(32)}}}),{times:1});
    await enter();await p.waitForSelector('#loginAccount');
    const changed=await inspect('identity-change');
    assert.equal(changed.title,'登录账号已变化');
    await shot('identity-change');await tap('continueGuest');await tap('homeGuide');
    assert(await p.evaluate(()=>!FieldAccount.user&&photos.length===1&&!sessionStorage.getItem('xy:guide-login')));
    assert.deepEqual(errors,[]);assert.deepEqual(cloud,[]);
    if(out)fs.writeFileSync(out+'/result-'+width+'.json',JSON.stringify({width,touch,site,restoredSite,events,checks,errors,cloud,passed:true},null,2));
    console.log(width,'PASS anonymous, login, return to filtered guide, restored session, expiration, failed login recovery, deadline, guest partition');
  }finally{await p.close()}
}
(async()=>{const b=await chromium.launch();try{for(const t of [false,true])await check(b,t)}finally{await b.close()}})().catch(e=>{console.error(e.name,String(e.message).split('\n')[0].slice(0,120),e.stack.split('\n').filter(l=>l.includes('guide-login.cjs')).slice(-2));process.exitCode=1});
