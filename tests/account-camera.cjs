// Run only against a loopback room -static web -db instance with a disposable DB.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]),errors=[];
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/');
const login='bird'+crypto.randomUUID().slice(0,15),password=crypto.randomUUID();
const nikon={body:'nikon',optic:'640',sight:'dot'};
const equipped=p=>p.evaluate(()=>({body:CameraKit.body.id,optic:CameraKit.optic.id,sight:CameraKit.mode}));
const cloud=p=>p.evaluate(async()=>{
  const {body,optic,sight}=(await (await fetch('/api/me',{cache:'no-store'})).json()).user.preferences;
  return {body,optic,sight};
});
async function signIn(browser,register){
  const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>errors.push(e.message));
  if(!register)await p.addInitScript(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&/^xy:player:.*:(body|optic|sight)$/.test(key))
        throw new DOMException('No local camera cache','QuotaExceededError');
      return write.call(this,key,value);
    };
  });
  await p.goto(url.href,{waitUntil:'domcontentloaded'});
  await p.click('#accountOpen');
  if(register){await p.click('#newPlayer');await p.fill('#playerName','山雀')}
  await p.fill('#playerLogin',login);
  await p.fill('#playerPassword',password);
  await p.click('#authSubmit');
  if(register)await p.click('#recoveryDone');
  await p.waitForSelector('#saveProfile');
  await p.click('#close');
  return p;
}
async function failedSave(p,save){
  const post='**/api/preferences';
  const block=r=>r.abort();
  await p.route(post,block);
  const failure=p.waitForEvent('requestfailed',r=>r.method()==='POST'&&r.url()===url.origin+'/api/preferences');
  await save();
  await failure;
  await p.evaluate(()=>FieldAccount.whenSaved());
  assert.ok(await p.evaluate(()=>localStorage.getItem(FieldAccount.key('unsent-camera'))));
  await p.unroute(post,block);
}
async function synced(p,expected){
  await p.evaluate(()=>FieldAccount.whenSaved());
  assert.equal(await p.evaluate(()=>localStorage.getItem(FieldAccount.key('unsent-camera'))),null);
  assert.deepEqual(await cloud(p),expected);
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const a=await signIn(browser,true);
    await a.click('#enterSite');
    await a.click('#startGame');
    await a.waitForFunction(()=>ready&&!dialog.open,null,{timeout:30000});
    await a.keyboard.press('k');
    await a.click('[data-body="nikon"]');
    await a.click('[data-optic="640"]');
    await a.click('[data-sight=dot]');
    await failedSave(a,()=>a.click('#kitSave'));
    assert.deepEqual(await equipped(a),nikon);
    await a.reload({waitUntil:'domcontentloaded'});
    await a.waitForSelector('#accountOpen');
    assert.deepEqual(await equipped(a),nikon);
    await synced(a,nikon);

    // A fresh browser profile must be able to equip the cloud kit without storing it.
    const b=await signIn(browser,false);
    assert.equal(await b.evaluate(()=>localStorage.getItem(FieldAccount.key('body'))),null);
    assert.deepEqual(await equipped(b),nikon);
    const next={...nikon,body:'z8',sight:'evf'};
    await failedSave(a,()=>a.evaluate(kit=>FieldAccount.preferences(kit),next));
    assert.deepEqual(await cloud(a),nikon);
    await a.evaluate(()=>window.dispatchEvent(new Event('online')));
    await synced(a,next);
    await b.reload({waitUntil:'domcontentloaded'});
    await b.waitForSelector('#accountOpen');
    assert.deepEqual(await equipped(b),next);

    // Delay the first confirmation until the user has already changed their mind.
    const urlPattern='**/api/preferences';
    let release;
    const hold=new Promise(resolve=>{release=resolve});
    await a.route(urlPattern,async route=>{await hold;await route.continue()},{times:1});
    const first=a.waitForRequest(urlPattern);
    await a.evaluate(kit=>FieldAccount.preferences(kit),nikon);
    await first;
    await a.evaluate(kit=>FieldAccount.preferences(kit),next);
    release();
    await synced(a,next);

    // A goes offline before B saves a newer kit from a version with a retired lens.
    await failedSave(a,()=>a.evaluate(()=>FieldAccount.preferences({body:'canon',optic:'zoom',sight:'evf'})));
    const legacy={...nikon,optic:'retired_lens'};
    assert.equal(await b.evaluate(async kit=>(await fetch('/api/preferences',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({...kit,uid:FieldAccount.user.id})})).status,
      legacy),200);
    await a.evaluate(()=>window.dispatchEvent(new Event('online')));
    await synced(a,legacy);
    await b.reload({waitUntil:'domcontentloaded'});
    await b.waitForSelector('#accountOpen');
    const fallback=await b.evaluate(()=>Shelf.choose('nikon').optic.id);
    assert.deepEqual(await equipped(b),{...nikon,optic:fallback});
    assert.deepEqual(errors,[]);
    console.log('PASS account camera, reload and online retry, cache write failure, device conflict, legacy lens');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
