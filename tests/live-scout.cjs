// Real inputs, three independent players, disposable local room.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const server=new URL(process.argv[2]),errors=[];
assert.ok(server.protocol==='http:'&&server.hostname==='127.0.0.1'&&server.port);
const screenshot=(p,name)=>process.env.XY_CAPTURE?p.screenshot({path:process.env.XY_CAPTURE+'/'+name+'.png'}):undefined;
(async()=>{
  const browser=await chromium.launch(),players=[];
  try{
    async function join(name,team,mobile){
      const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1366,height:768},deviceScaleFactor:1,
        isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',serviceWorkers:'block'});
      players.push(p);p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(30000);
      await p.goto(server.href,{waitUntil:'domcontentloaded'});
      await p.click('#enterSite');await p.click('[data-play=team]');await p.click('#setupLive');await p.fill('#liveName',name);await p.click('[data-side="'+team+'"]');await p.click('#liveJoin');
      await p.waitForFunction(()=>LiveRoom.self&&ready&&Wildlife.shared&&!dialog.open);
      return p;
    }
    const host=await join('探路',0,true);
    const [blue,red]=await Promise.all([join('青鸟',0,false),join('红雀',1,false)]);
    await host.tap('#liveBadge');await host.tap('[data-live-time="600"]');await host.tap('#liveStart');
    await Promise.all(players.map(p=>p.waitForFunction(()=>LiveRoom.race?.phase==='running'&&!dialog.open)));
    await host.waitForSelector('#endurance');
    await screenshot(host,'scout-start');
    await host.tap('#scopeOpen');
    // Look left manually. The stageless binocular view never turns towards the bird by itself.
    for(let i=0;i<5;i++){
      const {dx,dy}=await host.evaluate(()=>{
        const b=group.find(b=>b.id===18);
        const {az,el}=World.bearing(b.x,b.y,b.z);
        return {dx:-az*World.scale(),dy:el*World.scale()};
      });
      if(Math.hypot(dx,dy)<9)break;
      await host.mouse.move(330,195);await host.mouse.down();
      await host.mouse.move(330+Math.min(280,Math.max(-275,dx)),195+Math.min(104,Math.max(-104,dy)),{steps:3});
      await host.mouse.up();
      await host.waitForTimeout(120);
    }
    await host.waitForFunction(()=>Scouting.active&&$('scopeInfo').textContent.includes('仙八色鸫'));
    await screenshot(host,'scout-aim');
    await host.tap('#sendReport');
    await host.waitForFunction(()=>!Scouting.active);
    await blue.waitForFunction(()=>$('intelOpen').textContent.includes('1'));
    assert.deepEqual(await host.evaluate(()=>[photos.length,LiveRoom.race.teams[0].length]),[0,0]);
    await red.click('#intelOpen');
    assert.doesNotMatch(await red.innerText('#intelList'),/探路|仙八色鸫/);
    await blue.click('#intelOpen');await blue.click('#intelList button');
    await blue.waitForFunction(()=>$('intelList').textContent.includes('青鸟 已接手'));
    await screenshot(blue,'scout-log');
    await host.tap('#intelOpen');
    assert.match(await host.innerText('#intelList'),/青鸟 已接手/);
    await host.tap('#returnScout');
    await blue.click('#returnScout');await blue.click('#minimap');await blue.click('#mapStops');await blue.click('[data-stop="0"]');
    await require('./walk-room.cjs')(blue,0);
    await blue.waitForFunction(()=>!dialog.open&&Math.abs(cam.z-16)<.1);
    await blue.waitForFunction(()=>LiveRoom.race?.phase==='running'&&
      group.some(o=>o.key===18&&o.mode==='rest'&&!o.flight),null,{timeout:10000});
    assert.ok(await require('./exposure.cjs').expose(blue,18,1,'assist'),'Claimed fairy pitta exposure unavailable');
    await host.waitForFunction(()=>LiveRoom.players.find(p=>p.name==='探路')?.assists===1);
    assert.equal(await host.evaluate(()=>LiveRoom.race.teams[0].length),1);
    assert.deepEqual(errors,[]);
    console.log('PASS three clients: 10 min tactical HUD, report, private claim, no score for watching, teammate photo granted one assist.');
  }catch(e){
    console.error(errors);
    for(const p of players){
      console.error(await p.evaluate(()=>[LiveRoom.self?.name,LiveRoom.race?.remaining,Scouting.active,$('scopeInfo')?.textContent,$('intelOpen')?.textContent,$('toast')?.textContent,$('panelTitle')?.textContent,lock]).catch(()=>null));
    }
    if(players[0])await screenshot(players[0],'scout-error');
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
