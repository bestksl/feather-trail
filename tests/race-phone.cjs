// Mobile controls and original JPEGs for the multiplayer preview.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const out=process.env.XY_CAPTURE;
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},
    deviceScaleFactor:3,offline:true,acceptDownloads:true,serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];
 p.setDefaultTimeout(15000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('websocket',ws=>errors.push(ws.url()));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 const tap=s=>p.tap(s);
 async function shot(name){
   if(!out)return;
   await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
   await p.screenshot({path:path.join(out,name+'.png')});
 }
 async function photo(mode,name){
   await tap('[data-shot-mode="'+mode+'"]');
   await p.waitForFunction(m=>{const f=$('photoFrame');return f?.dataset.mode===m&&f.complete&&f.naturalWidth>0&&!$('photoSave').disabled},mode);
   if(mode==='lineup')assert.equal(await p.getAttribute('#photoCount','data-count'),'6');
   await shot(name+'-ui');
   const [d]=await Promise.all([p.waitForEvent('download'),tap('#photoSave')]);
   if(out)await d.saveAs(path.join(out,name+'.jpg'));
   assert.ok(fs.statSync(await d.path()).size>10000);
 }
 try{
  await p.goto(pathToFileURL(path.resolve('旷野之翼.html')).href+'?map=shushan&season=summer',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4&&cam.season===1);
  await tap('#peerBadge');await tap('[data-squad="3v3"]');await shot('squad');
  await tap('#skinPick');
  assert.equal(await p.locator('[data-skin]').count(),9);
  for(const id of ['pine','night','mist','ember','lake','dune','polar','puffer','plush']){
    await tap('[data-skin="'+id+'"]');
    assert.equal(await p.getAttribute('[data-skin][aria-pressed=true]','data-skin'),id);
    assert.equal(await p.isVisible('#skinFallback'),false);
    await shot('skin-'+id);
  }
  await tap('#skinDone');await tap('#peerDone');
  await p.waitForFunction(()=>PeerDemo.stats().visible>=4&&$('toast').hidden);
  await tap('#minimap');await tap('#mapStops');await p.waitForTimeout(330);await shot('map');await tap('#close');
  assert.equal(await p.isVisible('#raceBadge'),false);
  await tap('#place');await tap('#hostRace');await tap('[data-count="3"]');
  await p.selectOption('#partyTime','60');await shot('options');
  await tap('#startGame');
  await p.waitForFunction(()=>BirdRace.running&&$('toast').hidden);
  await shot('forest');
  // Slow software WebGL advances the game clock by at most 80 ms per frame.
  await p.waitForFunction(()=>{
    const {seconds,remaining,teams}=BirdRace.stats();
    if(seconds-remaining>50)throw Error('No species scored within 50 game seconds');
    return teams.some(x=>x.length>0);
  },null,{timeout:150000});
  await shot('action');
  await tap('#peerBadge');
  assert.equal(await p.locator('[data-ai]:enabled,[data-squad]:enabled').count(),0);
  assert.equal(await p.locator('#skinPick').isEnabled(),true);
  await tap('#peerPhoto');await photo('view','candid');await photo('lineup','group');await photo('solo','self');
  await tap('#close');await tap('#raceBadge');
  await shot('board');
  const a=await p.evaluate(()=>BirdRace.stats());
  await p.waitForTimeout(1100);
  assert.deepEqual(await p.evaluate(()=>BirdRace.stats()),a);
  await tap('#raceOther');await tap('#raceOther');
  assert.equal(await p.evaluate(()=>BirdRace.stats().phase),'idle');
  await tap('#peerBadge');await tap('[data-squad="solo"]');await tap('#peerDone');
  await tap('#place');await tap('#hostRace');await tap('#startGame');
  await p.waitForFunction(()=>BirdRace.running);
  assert.equal(await p.evaluate(()=>PeerDemo.poses().filter(p=>p.team===1).length),2);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile team selection, skins, group, solo, race pause, quit and automatic opponent.');
 }catch(e){await shot('error').catch(()=>{});console.error(errors);throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
