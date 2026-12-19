// CHROME_CHANNEL=chrome node tests/isolated.cjs tests/endurance-input.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {once}=require('node:events'),{chromium}=require('playwright');
const {createServer}=require('../preview/server.cjs');
const out=process.env.XY_CAPTURE;
if(out)fs.mkdirSync(out,{recursive:true});
async function phone(browser,url,width,height){
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('websocket',()=>errors.push('Unexpected WebSocket'));
  p.setDefaultTimeout(14000);
  const tap=sel=>p.tap(sel),wait=f=>p.waitForFunction(f);
  const shot=async name=>{
    if(!out)return;
    await p.waitForTimeout(400);
    await p.screenshot({path:path.join(out,'pack-'+width+'-'+name+'.png')});
  };
  const start=async t=>{
    await tap('#place');await tap('#hostRace');await p.selectOption('#partyTime',String(t));
    if(t===600)assert.match(await p.innerText('#partyNote'),/体力和电量/);
    await tap('#startGame');await wait(()=>BirdRace.running);
  };
  const stop=async()=>{
    await tap('#raceBadge');await tap('#raceOther');await tap('#raceOther');
    await wait(()=>!BirdRace.running);
  };
  try{
    await p.goto(url+'?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4,null,{timeout:45000});
    await tap('#kitBtn');
    assert.match(await p.innerText('#kitStats'),/战术赛模拟/);
    await shot('kit');
    assert.ok(await p.locator('#kitModel').isVisible());
    await tap('#close');
    await start(600);
    await wait(()=>Endurance.locked&&$('endurance')?.hidden===false&&$('toast').hidden);
    await shot('field');
    await tap('#kitBtn');assert.ok(await p.isDisabled('#kitSave'));await tap('#close');
    await tap('#af');await wait(()=>hold&&!travel);
    // Advance actual exercise logic without waiting out ten wall-clock minutes.
    const tick=dt=>p.evaluate(dt=>Endurance.tick(dt,performance.now(),0),dt);
    await tick(8);
    await shot('aim');
    const overlap=await p.evaluate(()=>{
      const a=$('endurance').getBoundingClientRect(),b=document.querySelector('.zoom').getBoundingClientRect();
      return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    });
    assert.ok(!overlap,'Endurance meter overlaps manual zoom');
    await tick(130);await wait(()=>!hold&&!travel);
    assert.ok(parseInt(await p.innerText('#strength'))<22,'still recovering from exhaustion');
    await tap('#af');assert.ok(await p.evaluate(()=>!hold));
    await tick(5);
    assert.equal(await p.evaluate(()=>CameraPower.left),200,'time alone never drains the battery');
    await p.evaluate(()=>{for(let i=0;i<200;i++)CameraPower.spend()});
    await tap('#swapBattery');await wait(()=>$('swapBattery').hidden);
    await shot('swap');
    await wait(()=>CameraPower.left===200);
    await stop();await wait(()=>$('endurance').hidden);
    await start(180);
    assert.ok(await p.evaluate(()=>$('endurance').hidden&&!Endurance.locked&&Endurance.focus===1));
    await stop();
    await start(600);await wait(()=>!$('endurance').hidden);
    assert.equal(await p.innerText('#strength'),'100%');
    assert.equal(await p.evaluate(()=>CameraPower.summary().second),true);
    assert.deepEqual(errors,[]);
    console.log('PASS tactical HUD, rest, battery, equipment lock, short race and reset',width,height);
  }catch(e){await shot('error').catch(()=>{});console.error(errors);throw e}
  finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  const server=createServer();
  try{
    server.listen(0);await once(server,'listening');
    const url='http://127.0.0.1:'+server.address().port+'/';
    await phone(browser,url,844,390);
    await phone(browser,url,320,568);
  }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1});
