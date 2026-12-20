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
  const errors=[],cloud=[],events=[];
  p.on('pageerror',()=>errors.push('pageerror'));
  p.on('request',r=>{if(r.url().includes('/api/cloud/'))cloud.push('unexpected')});
  p.on('response',r=>{if(['me','login'].some(k=>r.url()===url.origin+'/api/'+k))events.push({at:new Date().toISOString(),status:r.status(),op:r.url().split('/').at(-1)})});
  const tap=id=>touch?p.tap('#'+id):p.click('#'+id);
  const shot=async id=>{
    console.log(width,id);
    await p.evaluate(()=>new Promise(done=>setTimeout(done,250)));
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
    await p.selectOption('#guideSite','4');await shot('guest-guide');await tap('guideLogin');await shot('guide-form');
    await enter();await valid();assert.equal(await p.inputValue('#guideSite'),'4');await shot('returned');
    await p.reload({waitUntil:'domcontentloaded'});await tap('homeGuide');await valid();await shot('restored');
    await p.context().clearCookies();
    await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#loginAccount');await shot('expired');
    await tap('loginAccount');await shot('expired-form');
    await p.route('**/api/login',r=>r.fulfill({status:503,json:{enabled:false,error:'登录服务暂不可用'}}),{times:1});
    await enter();await p.waitForFunction(()=>!document.getElementById('accountUnavailable').inert&&document.getElementById('accountError').textContent.includes('不可用'));
    assert(await p.isEnabled('#continueGuest'));assert(await p.isEnabled('#retryAccount'));await enter();await valid();
    await p.context().clearCookies();
    let count=0;
    const slow=async r=>{count++;await new Promise(r=>setTimeout(r,4300));await r.fulfill({json:{enabled:true,user:null,birds:[]}}).catch(()=>{})};
    await p.route('**/api/me',slow,{times:2});
    await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#loginAccount');
    assert.equal(count,2);await shot('unreachable');await tap('loginAccount');await enter();await valid();
    await p.waitForTimeout(950);await valid();await shot('timeout-return');
    await p.route('**/api/me',r=>r.fulfill({status:401,json:{enabled:true,error:'登录已过期'}}),{times:1});
    await p.reload({waitUntil:'domcontentloaded'});await tap('continueGuest');await tap('homeGuide');
    assert(await p.evaluate(()=>!FieldAccount.user&&FieldAccount.key('journal')==='xy:journal'&&photos.length===1&&anyCount()===1));
    await shot('guest-isolated');
    // Simulate another tab switching the session in between a successful login
    // and the next page. No identity may be selected by a pending guide return.
    await p.context().clearCookies();
    await tap('guideLogin');
    await p.route('**/api/me',r=>r.fulfill({json:{enabled:true,user:{id:999999999,albumKey:'b'.repeat(32)}}}),{times:1});
    await enter();await p.waitForSelector('#loginAccount');
    assert.equal(await p.textContent('#accountUnavailable h2'),'登录账号已变化');
    await shot('identity-change');await tap('continueGuest');await tap('homeGuide');
    assert(await p.evaluate(()=>!FieldAccount.user&&photos.length===1&&!sessionStorage.getItem('xy:guide-login')));
    assert.deepEqual(errors,[]);assert.deepEqual(cloud,[]);
    if(out)fs.writeFileSync(out+'/result-'+width+'.json',JSON.stringify({width,touch,events,errors,cloud,passed:true},null,2));
    console.log(width,'PASS anonymous, login, return to filtered guide, restored session, expiration, failed login recovery, deadline, guest partition');
  }finally{await p.close()}
}
(async()=>{const b=await chromium.launch();try{for(const t of [false,true])await check(b,t)}finally{await b.close()}})().catch(e=>{console.error(e.name,String(e.message).split('\n')[0].slice(0,120),e.stack.split('\n').filter(l=>l.includes('guide-login.cjs')).slice(-2));process.exitCode=1});
