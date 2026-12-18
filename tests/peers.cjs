'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path');
const {pathToFileURL}=require('url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');
url.search='?map=shushan&season=summer';
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try{
 for(const [width,height,touch] of [[844,390,true],[1440,900,false],[390,844,true]]){
  const p=await b.newPage({isMobile:touch,hasTouch:touch,viewport:{width,height},deviceScaleFactor:touch?2:1,offline:url.protocol==='file:'});
  p.setDefaultTimeout(11000);
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  p.on('websocket',ws=>errors.push('Unexpected WebSocket '+ws.url()));
  p.on('console',e=>{if(e.type()==='error'||/INVALID|Shader Error/.test(e.text())){console.log(e.text().slice(0,170));errors.push(e.text().slice(0,170))}});
  const click=selector=>touch?p.tap(selector):p.click(selector);
  const shot=async name=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+width+'.jpg'),quality:95})};
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:40000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&$('carried').classList.contains('depth'));
  assert.equal(await p.evaluate(()=>PeerDemo.stats().players),1);
  if(url.protocol==='file:'){
    await p.evaluate(()=>store.set('mode-check','shared'));
    assert.deepEqual(await p.evaluate(()=>[localStorage.getItem('xy:mode-check'),store.get('mode-check'),localStorage.getItem('xy-peer-preview:mode-check')]),['shared','shared',null]);
  }
  await click('#peerBadge');
  await click('#skinPick');
  await click('[data-skin="mist"]');
  assert.equal(await p.evaluate(()=>store.get('playerSkin','')),'mist');
  assert.equal(await p.isHidden('#skinFallback'),true);
  assert.ok(await p.evaluate(()=>$('panel').scrollHeight<=$('panel').clientHeight+1));
  await shot('skin');
  await click('#skinDone');
  await click('[data-squad="3v3"]');
  await click('#peerDone');
  await p.waitForFunction(()=>!dialog.open&&PeerDemo.stats().players===5&&PeerDemo.stats().visible>0);
  const stats=await p.evaluate(()=>PeerDemo.stats());
  assert.ok(stats.simulated);
  assert.equal(stats.room,null);
  await shot('field');
  console.log(width,await p.evaluate(()=>PeerDemo.stats()));
  await click('#peerBadge');await p.waitForTimeout(240);await shot('settings');
  for(const mode of ['lite','off','field']){
    await click('[data-peer='+mode+']');
    await click('#peerDone');
    await p.waitForFunction(m=>!dialog.open&&PeerDemo.stats().mode===m&&(m==='off'?PeerDemo.stats().visible===0:PeerDemo.stats().visible>0),mode);
    const current=await p.evaluate(()=>PeerDemo.stats());
    assert.equal(current.players,5);
    assert.equal(current.visible,current.lod.length);
    assert.ok(current.visible<=current.players);
    assert.equal(current.draws,mode==='off'?0:2);
    if(mode==='lite')assert.ok(current.lod.every(l=>l===0));
    if(mode==='field')assert.ok(current.lod.every(l=>[0,1,2].includes(l)));
    if(mode!=='field'){
      await shot(mode);console.log(width,mode,await p.evaluate(()=>PeerDemo.stats().triangles));await click('#peerBadge');
    }
  }
  await click('#minimap');await click('#mapStops');await p.waitForTimeout(270);await shot('map');await click('#close');
  await p.waitForFunction(()=>!dialog.open);
  await p.evaluate(()=>lift('button'));
  await p.waitForFunction(()=>hold&&!travel&&PeerDemo.stats().visible===0);
  await shot('aim');await p.evaluate(()=>lower());
  await p.waitForFunction(()=>!hold&&!travel&&PeerDemo.stats().players===5);
  await p.evaluate(()=>{cam.yaw+=Math.PI;World.project()});
  await p.waitForTimeout(160);
  const turned=await p.evaluate(()=>PeerDemo.stats());
  assert.equal(turned.players,5);
  assert.ok(turned.visible>=0&&turned.visible<=turned.players);
  assert.equal(turned.draws,turned.visible?2:0);
  await click('#peerBadge');await click('[data-squad="2v2"]');await click('#peerDone');
  await p.waitForFunction(()=>!dialog.open&&PeerDemo.stats().players===3);
  assert.deepEqual(errors,[]);
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
