'use strict';
// Only local AI squads. Check both the pre-game picker and in-field changes.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const {createServer}=require('../preview/server.cjs');
(async()=>{
  const server=createServer(),browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true}),errors=[];
  try{
    await new Promise(resolve=>server.listen(0,resolve));
    const base='http://127.0.0.1:'+server.address().port+'/';
    const p=await browser.newPage({viewport:{width:1280,height:800}});
    p.setDefaultTimeout(16000);
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    p.on('websocket',ws=>errors.push(ws.url()));
    const shot=async name=>{
      if(!process.env.XY_CAPTURE)return;
      await p.waitForTimeout(240);
      await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+'.jpg'),quality:92});
    };
    const roster=()=>p.evaluate(()=>PeerDemo.poses().map(p=>p.id));
    const readyAt=i=>p.waitForFunction(i=>typeof ready!=='undefined'&&ready&&cam.place===i,i);
    const enter=async i=>{await p.click('#enterSite');await p.click('#startGame');await readyAt(i)};
    await p.goto(base+'?season=summer');
    await p.waitForSelector('#enterSite:enabled');
    await shot('atlas');
    await enter(4);await p.click('#peerBadge');await p.click('[data-squad=solo]');
    assert.equal(await p.locator('#peerName,#peerCode,#peerCreate,#peerEnter,#peerLeave').count(),0);
    assert.ok(await p.isVisible('#peerPhoto'));
    assert.equal(await p.getAttribute('[data-squad=solo]','aria-pressed'),'true');
    for(const id of [2,0,2,5])await p.click('[data-ai="'+id+'"]');
    assert.equal(await p.textContent('#side0'),'2 人');
    assert.equal(await p.textContent('#side1'),'1 人');
    await shot('custom');
    await p.click('#peerDone');
    assert.deepEqual(await roster(),[0,5]);
    const start=await p.evaluate(()=>PeerDemo.poses()[0]);
    await p.waitForFunction(()=>PeerDemo.poses()[0].focus===target&&PeerDemo.poses()[0].lift>.8);
    await shot('tracking');
    // Start from the selected entrance, then regroup at each observation stop.
    const origin=await p.evaluate(()=>[cam.x,cam.z]);
    assert.deepEqual(origin,await p.evaluate(()=>[Shushan.stations[22].x,Shushan.stations[22].z]));
    await p.keyboard.down('w');
    await p.waitForFunction(([x,z])=>Math.hypot(cam.x-x,cam.z-z)>2,origin);
    await p.keyboard.up('w');
    await p.waitForFunction(a=>Math.hypot(PeerDemo.poses()[0].x-a.x,PeerDemo.poses()[0].z-a.z)>1,start);
    await p.click('#peerBadge');
    await p.click('[data-squad="3v3"]');
    await p.click('#peerDone');
    for(const stop of [1,2]){
      await p.click('#minimap');await p.click('#mapStops');await p.click('[data-stop="'+stop+'"]');
      await require('./finish-ride.cjs')(p,stop);
      await p.waitForFunction(s=>!dialog.open&&Math.hypot(cam.x-Shushan.stations[s].x,cam.z-Shushan.stations[s].z)<.01&&
        PeerDemo.poses().every(a=>Math.hypot(cam.x-a.x,cam.z-a.z)<14&&World.clear(a.x,a.z)),stop);
      assert.equal((await roster()).length,5);
      await shot('stop'+stop);
    }
    await p.click('#peerBadge');
    await p.click('[data-squad=allies]');
    assert.deepEqual(await roster(),[0,1]);
    await p.click('[data-ai="1"]');await p.click('[data-ai="4"]');
    assert.deepEqual(await roster(),[0,4]);
    await p.click('#peerDone');
    await p.goto(base+'?map=night&season=winter');
    await readyAt(5);
    assert.deepEqual(await roster(),[0,4]);
    await p.click('#place');await p.click('[data-scene="2"]');
    assert.ok(await p.isHidden('#setupTeam'));
    await enter(2);
    assert.ok(await p.isVisible('#peerBadge'));
    assert.deepEqual(await roster(),[0]);
    await p.click('#place');await p.click('[data-scene="4"]');
    await enter(4);
    assert.deepEqual(await roster(),[0]);
    await p.click('#peerBadge');await p.click('[data-squad=solo]');await p.click('#peerDone');
    await p.waitForFunction(()=>PeerDemo.stats().players===0&&!PeerDemo.stats().draws&&!PeerDemo.nearby);
    await p.reload();await readyAt(5);
    assert.deepEqual(await roster(),[]);
    assert.deepEqual(errors,[]);
    console.log('PASS local AI roster, following, tracking, station changes, persistence, maps and solo');
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(e=>{console.error(e);process.exitCode=1});
