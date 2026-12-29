// CHROME_CHANNEL=chrome TEST_URL=http://127.0.0.1:18854/ node tests/isolated.cjs tests/entrygates.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');

async function check(browser,width,height,play){
  const mobile=width<1000,errors=[];
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
    reducedMotion:'reduce',serviceWorkers:'block',ignoreHTTPSErrors:true});
  const url=new URL(process.env.TEST_URL||'https://gates.test/');
  url.search='?season=winter';
  const tap=q=>mobile?page.tap(q):page.click(q);
  const selected=async id=>{
    const selection=page.locator('#entryGates [aria-pressed=true]');
    assert.equal(await selection.count(),1);
    assert.equal(await selection.getAttribute('data-gate'),String(id));
    assert.equal(await page.evaluate(()=>Atlas.hasGate()),false,'selection committed before launch');
  };
  const layout=async()=>{
    const valid=await page.evaluate(()=>{
      const panel=document.getElementById('panel');
      return panel.scrollHeight<=panel.clientHeight+1&&panel.scrollWidth<=panel.clientWidth+1&&
        [...panel.querySelectorAll('[data-gate]')].every(b=>b.offsetHeight>=44&&b.offsetWidth>=44);
    });
    assert.ok(valid,'gate picker must fit '+width+'×'+height);
  };
  const cancel=async()=>{
    await tap('#close');
    await page.locator('#startGame').waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>Atlas.hasGate()),false);
  };
  const arrived=async(place,id,peers,race,season=3)=>{
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
    const state=await page.evaluate(id=>{
      // The three trailheads spawn outside the arch. Verify the authored
      // offset independently of entranceSpawn, which is used by World.
      const g=cam.place!==8&&Shushan.gateSites?.find(g=>g.i===id);
      const s=cam.place===8?Beiyan.plan.stations[id]:
        g?{x:g.x-Math.sin(g.yaw)*g.spawn,z:g.z+Math.cos(g.yaw)*g.spawn}:Shushan.stations[id];
      return [cam.place,cam.entrance,cam.season,!!s&&Math.hypot(cam.x-s.x,cam.z-s.z)<.04,
        World.clear(cam.x,cam.z),PeerDemo.poses().length,BirdRace.running,Atlas.hasGate(),Atlas.takeGate()];
    },id);
    assert.deepEqual(state,[place,id,season,true,true,peers,race,false,null]);
  };
  // Exercise R only for fresh starts. The same-season re-entry cases must
  // preserve the destination selected by the player until it is checked.
  const checkHome=async id=>{
    const home=await page.evaluate(()=>{
      const {x,z}=cam;
      try{
        cam.x=x+14;cam.z=z+3;
        Waypoint.home();
        const goal=Waypoint.goal;
        return !!goal&&Math.hypot(goal.x-x,goal.z-z)<.04;
      }finally{
        Waypoint.clear();cam.x=x;cam.z=z;
      }
    });
    assert.ok(home,'return route missed starting point '+id);
  };
  try{
    page.on('pageerror',e=>errors.push(e.message));
    page.on('websocket',ws=>errors.push(ws.url()));
    if(!process.env.TEST_URL)await page.route('https://gates.test/**',route=>{
      const file=new URL(route.request().url()).pathname;
      return file==='/api/me'?route.fulfill({json:{enabled:false}}):
        route.fulfill({path:path.join(__dirname,'../web',file==='/'?'index.html':file)});
    });
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForSelector('#enterSite:enabled',{timeout:90000});
    await tap('#enterSite');
    assert.deepEqual(await page.locator('#entryGates button').allTextContents(),
      ['北门半边街','南门望江西路','西入口蜀山西','野生动物园正门广场']);
    await selected(22);await layout();
    await tap('[data-gate="23"]');await tap('[data-play="team"]');
    await page.selectOption('#partyTime','600');
    await selected(23);await layout();
    await tap('#skinPick');await tap('#skinDone');
    await selected(23);await cancel();
    await tap('[data-scene="8"]');await tap('#enterSite');
    assert.deepEqual(await page.locator('#entryGates button').allTextContents(),
      ['望蜀台西南岸','北入口景观桥','三桥湿地东岸','南岸草坪花田','西门营地林荫道']);
    await selected(0);await layout();
    await tap('[data-gate="8"]');await tap('#skinPick');await tap('#skinDone');
    await selected(8);await tap('[data-play="team"]');await layout();await cancel();
    await tap('[data-scene="1"]');await tap('#enterSite');
    assert.equal(await page.locator('#entryGates').count(),0);
    await cancel();
    await tap('[data-scene="4"]');await tap('#moonlight');await tap('#hostRace');
    await selected(22);await tap('[data-gate="24"]');await selected(24);await cancel();
    if(play){
      await tap('#sunrise');await tap('#enterSite');await selected(22);
      await tap('[data-count="0"]');await tap('#startGame');await arrived(4,22,0,false);await checkHome(22);
      // Re-enter the very same scene and season with a new gate and an ally.
      await tap('#place');await tap('#enterSite');await tap('[data-gate="23"]');
      await tap('[data-count="1"]');await tap('#startGame');await arrived(4,22,1,false);
      assert.equal(await page.innerText('#navName'),'南门');
      await tap('#place');await tap('#enterSite');await tap('[data-gate="24"]');
      await cancel();await tap('#returnSite');await arrived(4,22,1,false);
      await tap('#place');await tap('#moonlight');await tap('#enterSite');
      await tap('[data-play="team"]');await tap('[data-gate="24"]');
      await tap('#startGame');await arrived(5,24,3,true);
      await tap('#place');await tap('#sunrise');await tap('#enterSite');
      await tap('[data-gate="36"]');await selected(36);await layout();
      await tap('[data-count="0"]');await tap('#startGame');await tap('#replaceRace');await arrived(4,36,0,false);
      assert.ok(await page.evaluate(()=>Math.abs(cam.yaw)<.01&&cam.pitch>0));
      await checkHome(36);
      // Change season to begin a fresh lake visit. No unselected region may
      // donate its entrance index, even if the other park also has that stop.
      for(const [id,season] of [[14,3],[4,0],[8,1],[12,2],[0,3]]){
        await tap('#place');await tap('[data-scene="8"]');
        await tap('[data-season="'+['spring','summer','autumn','winter'][season]+'"]');
        await tap('#enterSite');await selected(0);
        await tap('[data-gate="'+id+'"]');await tap('[data-count="0"]');await tap('#startGame');
        await arrived(8,id,0,false,season);await checkHome(id);
        if(id===14){
          await tap('#place');await tap('#enterSite');await selected(14);
          assert.equal(await page.innerText('#gateTitle'),'导航至');
          await tap('[data-gate="0"]');await tap('#startGame');await arrived(8,14,0,false,3);
          assert.equal(await page.innerText('#navName'),'望蜀台');
        }
      }
      // South was a navigation target above and west was a team start.
      // Also enter each one as a fresh solo trip in daytime.
      for(const [id,season] of [[23,0],[24,1]]){
        await tap('#place');await tap('[data-scene="4"]');
        await tap('[data-season="'+['spring','summer'][season]+'"]');
        await tap('#enterSite');await tap('[data-gate="'+id+'"]');
        await tap('[data-count="0"]');await tap('#startGame');
        await arrived(4,id,0,false,season);await checkHome(id);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,'gate picker, wardrobe, cancellation, other sites',play?'and nine solo starts with return routes':'');
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    await check(browser,1280,720,false);
    await check(browser,320,568,false);
    await check(browser,844,390,true);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
