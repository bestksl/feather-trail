// Exercise only guest play. A live room requires an additional, explicit join.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')));
url.search='?season=summer';
async function check(browser,width,height,side){
  const touch=width<1000,errors=[];
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,offline:url.protocol==='file:'});
  const click=q=>touch?p.tap(q):p.click(q);
  const snap=async name=>{
    if(!process.env.XY_CAPTURE)return;
    await p.waitForTimeout(300);
    await p.screenshot({path:path.join(process.env.XY_CAPTURE,'menu-'+name+'-'+width+'.jpg'),quality:92});
  };
  p.setDefaultTimeout(18000);
  p.on('websocket',ws=>errors.push(ws.url()));p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForSelector('#enterSite:enabled',{timeout:85000});
    assert.equal(await p.innerText('#enterText'),'进入游戏');
    assert.equal(await p.locator('#setupLive:visible,#setupTeam:visible,#macroStart:visible').count(),0);
    await snap('home');
    if(side===3)await click('[data-scene="1"]');
    await click('#enterSite');await snap('single');
    assert.equal(await p.locator('#macroStart,#microSite').count(),0);
    const selected=()=>p.locator('#partySizes [aria-pressed=true]').getAttribute('data-count');
    assert.equal(await selected(),'1');
    await click('#skinPick');await click('#skinDone');
    if(side>1){
      await click('[data-play="team"]');assert.equal(await selected(),'2');
      if(side===3)await click('[data-count="3"]');
      await snap('team');
    }
    await click('#startGame');
    await p.waitForFunction(()=>ready&&!dialog.open&&PeerDemo.stats().visible>0,null,{timeout:85000});
    const count=()=>p.evaluate(()=>[1+PeerDemo.poses().filter(v=>!v.team).length,PeerDemo.poses().filter(v=>v.team).length,BirdRace.running]);
    assert.deepEqual(await count(),side>1?[side,side,true]:[2,0,false]);
    await snap('field');
    if(side===1){
      await click('#peerBadge');await click('[data-squad="3v3"]');
      assert.deepEqual(await count(),[3,3,false]);
      assert.equal(await p.locator('[data-ai]:disabled').count(),2);
      await click('#peerDone');
    }
    if(side>1){
      await click('#place');
      const paused=await p.evaluate(()=>BirdRace.stats());
      await click('#hostRace');await click('#startGame');
      assert.deepEqual(await p.evaluate(()=>BirdRace.stats()),paused);
      await click('#resumeRace');
      assert.deepEqual(await count(),[side,side,true]);
    }
    await click('#place');await click('#enterSite');await click('[data-count="0"]');await click('#startGame');
    if(side>1)await click('#replaceRace');
    await p.waitForFunction(()=>ready&&!dialog.open&&!BirdRace.running);
    assert.deepEqual(await count(),[1,0,false]);
    await click('#place');await click('#enterSite');assert.equal(await selected(),'0');
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,'side',side,'single CTA, skins, parties, race, solo and no auto-join');
  }catch(e){await snap('failure');console.error(errors,await p.evaluate(()=>document.body.innerText.slice(-260)));throw e}
  finally{await p.close()}
}
(async()=>{
 const b=await chromium.launch();
 try{
   await check(b,844,390,2);
   if(url.protocol!=='https:'){await check(b,1280,720,1);await check(b,320,568,3)}
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
