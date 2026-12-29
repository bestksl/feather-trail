// Use a local -db instance with disposable data only. This test creates accounts.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]),errors=[];
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/');
const login='bird'+crypto.randomUUID().slice(0,15),password=crypto.randomUUID(),next=crypto.randomUUID();
const shot=(p,name)=>process.env.XY_CAPTURE?p.screenshot({path:process.env.XY_CAPTURE+'/'+name+'.png'}):undefined;
async function open(browser,mobile=false){
  const p=await browser.newPage({viewport:mobile?{width:812,height:375}:{width:1366,height:768},
    hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{
    if(r.url().includes('/api/')&&/data:image|thumb|;base64/.test(r.postData()||''))errors.push('Photo upload');
  });
  p.on('response',r=>{if(r.status()>=500)errors.push('Server failure: '+r.status())});
  await p.goto(url.href,{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#accountOpen');
  return p;
}
const summary=p=>p.evaluate(()=>[FieldAccount.user?.name||'',anyCount(),photos.length,FieldAccount.user?.count||0]);
async function credentials(p,mode,name,pass,code){
  await p.click('#accountOpen');
  if(mode==='register'){await p.click('#newPlayer');await p.fill('#playerName','山雀')}
  if(mode==='recover'){await p.click('#forgotPassword');await p.fill('#playerCode',code)}
  await p.fill('#playerLogin',name);
  await p.fill('#playerPassword',pass);
  await p.click('#authSubmit');
  let recovery;
  if(mode!=='login'){
    recovery=await p.textContent('#recoveryText');
    assert.ok(recovery.length>=26);
    await p.click('#recoveryDone');
  }
  await p.waitForSelector('#saveProfile');
  return recovery;
}
async function logout(p){
  await p.click('#signOut');
  await p.waitForSelector('#accountOpen:not(.signed)');
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
 let current;
 try{
  const a=current=await open(browser);
  assert.match(await a.textContent('#memoryStatus'),/同步鸟种自动计入图鉴总榜/);
  await a.reload({waitUntil:'domcontentloaded'});
  await a.waitForSelector('#accountOpen');
  assert.doesNotMatch(await a.textContent('#memoryStatus'),/同步鸟种自动计入图鉴总榜/);
  // Preserve an old device-local observation across separate user identities.
  await a.evaluate(async()=>{
    const src=document.createElement('canvas').toDataURL('image/jpeg');
    const time=Date.now();
    const shot={id:String(time),time,src,thumb:src,bird:19,place:4,score:89,
      mm:140,season:1,sharp:40,compose:25,size:24,habitat:true,body:'nikon',optic:'640',fstop:'F4',iso:500,speed:'1/1250',note:'湖边'};
    await db.put(shot);
    await db.put({...shot,id:String(time+1),time:time+1,place:6,season:null,sharp:32,score:81});
  });
  await a.reload();
  await a.waitForSelector('#accountOpen');
  assert.deepEqual(await summary(a),['',1,2,0]);
  const recovery=await credentials(a,'register',login,password);
  assert.deepEqual(await summary(a),['山雀',0,0,0]);
  assert.equal(await a.isChecked('#publicRank'),false);
  assert.equal(await a.isChecked('#journalRank'),false);
  await a.fill('#playerName','松林摄影师');
  await a.check('#publicRank');
  await a.click('#saveProfile');
  await a.waitForFunction(()=>FieldAccount.user?.public&&FieldAccount.user.name==='松林摄影师');
  for(let n=0;n<2;n++){
    await a.click('#mergeGuest');
    await a.click('#confirmGuest');
    await a.waitForSelector('#saveProfile');
    assert.deepEqual(await summary(a),['松林摄影师',1,2,0]);
  }
  assert.equal(await a.isChecked('#journalRank'),false,'race opt-in and merge do not expose the journal nickname');
  assert.match(await a.innerText('#seeRanks'),/真人鸟赛.*0 种/s);
  assert.match(await a.innerText('.rankPrivacy'),/云端图鉴已同步 1 种/);
  const me=await a.evaluate(async()=>await (await fetch('/api/me')).json());
  assert.equal(me.user.journalCount,me.birds.length);
  assert.equal(me.user.count,0);
  await a.click('#seeRanks');
  await a.click('[data-board="journal"]');
  await a.waitForSelector('.playerRow.mine');
  assert.match(await a.innerText('.playerRow.mine'),/匿名鸟友/);
  assert.match(await a.innerText('#rankHint'),/昵称已隐藏/);
  assert.equal(await a.innerText('#rankCount'),'第 1 名');
  await shot(a,'private-rank');
  await a.click('#back');
  assert.equal(await a.isChecked('#journalRank'),false);
  await a.check('#journalRank');await a.click('#saveProfile');
  await a.waitForFunction(()=>FieldAccount.user.journalRank);
  await shot(a,'profile');
  await a.click('#seeRanks');
  await a.waitForSelector('[data-board="race"][aria-pressed=true]');
  await a.waitForFunction(()=>document.getElementById('rankCount').textContent==='暂未上榜');
  await a.click('[data-board="journal"]');
  await a.waitForSelector('.playerRow.mine');
  assert.match(await a.innerText('.playerRow.mine'),/松\*{3}师/);
  assert.equal(await a.innerText('.playerRow.mine strong'),'1 种');
  await shot(a,'rank');
  await a.click('#back');
  assert.doesNotMatch(await a.textContent('#accountError'),/object/);
  await a.click('#close');
  await a.click('#enterSite');await a.click('#skinPick');
  await a.click('[data-skin="lake"]');await a.click('#skinDone');
  await a.click('#startGame');
  await a.waitForFunction(()=>ready&&!dialog.open,{},{timeout:30000});
  await a.keyboard.press('k');await a.click('[data-body="nikon"]');
  await a.click('[data-optic="640"]');await a.click('[data-sight=dot]');await a.click('#kitSave');
  await a.waitForFunction(()=>FieldAccount.user.preferences?.optic==='640'&&FieldAccount.user.preferences.skin==='lake');
  // Retry only a failed preference write and report actual server state.
  await a.route('**/api/preferences',r=>r.abort(),{times:1});
  await a.evaluate(()=>FieldAccount.preferences({skin:'lake'}));
  await a.waitForFunction(()=>localStorage.getItem(FieldAccount.key('unsent-skin'))!==null);
  await a.click('#settingsBtn');
  await a.click('#syncSave');await a.waitForFunction(()=>document.getElementById('syncStatus').textContent.includes('已同步'));
  assert.equal(await a.evaluate(()=>localStorage.getItem(FieldAccount.key('unsent-skin'))),null);
  await a.click('#resumeGame');
  await a.click('#place');
  const viewport=a.viewportSize();
  await a.setViewportSize({width:1350,height:900});
  await a.waitForSelector('#returnSite');
  const back=await a.locator('#returnSite').boundingBox();
  assert.ok(back.x+back.width<=1350,'return button clipped on a signed-in map');
  await a.setViewportSize(viewport);
  await a.click('#accountOpen');
  await logout(a);
  assert.deepEqual(await summary(a),['',1,2,0]);
  const b=current=await open(browser,true);
  await shot(b,'phone');
  // First touch may also enter fullscreen. Confirm the public nickname
  // board, then follow the guest login link without restarting the game.
  await b.tap('#rankOpen');
  await b.waitForSelector('[data-board="journal"][aria-pressed=true]');
  await b.waitForSelector('.playerRow');
  assert.ok((await b.locator('.rankName').allTextContents()).includes('松***师'));
  assert.doesNotMatch(await b.innerText('#playerRanks'),/ID \d+/);
  assert.equal(await b.locator('.playerRow.mine').count(),0);
  await b.tap('#rankAccount');
  await b.waitForSelector('#playerLogin');
  await b.tap('#close');

  await credentials(b,'login',login,password);
  assert.equal(await b.isChecked('#journalRank'),true);
  await b.uncheck('#journalRank');await b.click('#saveProfile');
  await b.waitForFunction(()=>!FieldAccount.user.journalRank);
  assert.equal(await b.isChecked('#publicRank'),true);
  await a.click('#rankOpen');
  await a.waitForFunction(()=>!document.getElementById('playerRanks').textContent.includes('正在读榜'));
  assert.doesNotMatch(await a.innerText('#playerRanks'),/松林摄影师/);
  assert.match(await a.innerText('#playerRanks'),/匿名鸟友/);
  await a.click('#close');
  await shot(b,'profile-phone');
  assert.deepEqual(await b.evaluate(()=>[PeerDemo.skin,Shelf.saved().body.id,Shelf.saved().optic.id,store.get('sight')]),['lake','nikon','640','dot']);
  assert.deepEqual(await summary(b),['松林摄影师',1,0,0]);
  assert.deepEqual(await b.evaluate(()=>[journal[19].cloud,mountainRecords.has(19),islandRecords.has(19),journal[19].score]),[true,true,true,89]);
  await b.click('#close');
  await b.click('#homeGuide');
  await b.click('#manageSave');
  assert.match(await b.innerText('.saveSummary'),/图鉴 1 种.*本机可导出 0 种/);
  await b.click('#back');
  await b.click('[data-state="lit"]');
  await b.selectOption('#guideSite','6');
  assert.equal(await b.textContent('#resultCount'),'共 1 种');
  await b.click('.birdCard[data-id="19"]');
  assert.match(await b.textContent('#panelMeta'),/姥山岛/);
  assert.doesNotMatch(await b.textContent('.detail'),/环山路/);
  assert.match((await b.locator('.captionLine').allTextContents()).join(' '),/账号记录/);
  await b.click('#close');
  await b.click('#forget');
  await b.waitForSelector('#undoForget');
  assert.equal((await summary(b))[1],0);
  assert.equal(await b.evaluate(()=>islandRecords.size),0);
  await b.click('#undoForget');
  await b.waitForFunction(()=>anyCount()===1);
  assert.ok(await b.evaluate(()=>islandRecords.has(19)));
  await b.click('#accountOpen');
  // A local best and a remote site flag should both survive a manual sync.
  await b.evaluate(()=>{journal[19].score=95});
  await b.fill('#playerName','未提交昵称');
  await b.click('#syncNow');
  await b.waitForFunction(()=>document.getElementById('accountError').textContent.includes('已同步'));
  assert.equal(await b.inputValue('#playerName'),'未提交昵称');
  assert.deepEqual(await b.evaluate(async()=>{const x=await (await fetch('/api/me')).json();return x.birds.map(b=>[b.bird,b.score,b.site])}),[[19,95,6]]);
  await logout(b);
  assert.deepEqual(await summary(b),['',0,0,0]);
  const rotated=await credentials(b,'recover',login,next,recovery);
  assert.notEqual(rotated,recovery);
  assert.deepEqual(await summary(b),['松林摄影师',1,0,0]);
  current=a;
  await credentials(a,'login',login,next);
  assert.deepEqual(await summary(a),['松林摄影师',1,2,0]);
  // A second device adds a species after B has last loaded its journal.
  assert.equal(await a.evaluate(async()=>{
    const {id:uid,generation}=FieldAccount.user;
    const res=await fetch('/api/journal',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({uid,generation,birds:[{bird:18,score:94,site:2}]})});
    return res.status;
  }),200);
  current=b;
  await b.click('#close');
  await b.click('#forget');
  await b.waitForSelector('#undoForget');
  await b.reload();
  await b.click('#accountOpen');
  await b.click('#undoCloud');
  await b.waitForFunction(()=>anyCount()===2&&!document.getElementById('undoCloud'));
  assert.deepEqual(await b.evaluate(()=>[journal[18].score,mountainRecords.has(18),journal[19].score,[...islandRecords]]),[94,true,95,[19]]);
  await b.route('**/api/me',r=>r.abort());
  await b.reload();
  await b.click('#continueGuest');
  await b.waitForSelector('#enterSite');
  assert.deepEqual(await summary(b),['',0,0,0]);
  current=a;
  await logout(a);
  await credentials(a,'register','a'+login,password);
  assert.deepEqual(await summary(a),['山雀',0,0,0]);
  assert.deepEqual(await a.evaluate(()=>[PeerDemo.skin,CameraKit.body.id,CameraKit.optic.id,CameraKit.mode]),['pine','z8','863','evf']);
  assert.deepEqual(errors,[]);
  console.log('PASS account UI, merge twice, private ranking, nickname visibility, remote-only journal, reset and undo, recovery, cross-device undo on refresh, explicit network fallback, guest and second account isolation');
 }catch(e){
  console.error(errors,await current?.evaluate(()=>({title:document.getElementById('panelTitle')?.textContent,status:document.getElementById('accountError')?.textContent,home:document.getElementById('homeCount')?.textContent})).catch(()=>null));
  throw e;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
