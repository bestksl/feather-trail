// Build the room binary first. This test creates a disposable loopback room
// and two independent browsers with the same generated test login.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const os=require('node:os'),readline=require('node:readline'),{once}=require('node:events');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'wing-traffic-'));
const bin=path.resolve(process.argv[2]||'work/patrol-room');
const login='bird'+crypto.randomUUID().slice(0,15),password=crypto.randomUUID();
(async()=>{
  let browser,server;
  const errors=[];
  try{
    assert.ok(fs.existsSync(bin),'Build the test room server first');
    server=spawn(bin,['-listen','127.0.0.1:0','-static',path.resolve('web'),'-db',path.join(temp,'local.db')],{
      stdio:['ignore','pipe','inherit'],env:{PATH:process.env.PATH}});
    const lines=readline.createInterface({input:server.stdout});
    const url=new URL((await Promise.race([once(lines,'line'),once(server,'exit').then(()=>{throw Error('test server closed')})]))[0]);
    assert.equal(url.hostname,'127.0.0.1');
    browser=await chromium.launch({args:['--mute-audio']});
    async function signIn(first){
      const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
      const p=await ctx.newPage();
      p.setDefaultTimeout(20000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(()=>localStorage.setItem('xy:activityOff','1'));
      await p.goto(url.href,{waitUntil:'domcontentloaded'});
      await p.click('#accountOpen');
      if(first){await p.click('#newPlayer');await p.fill('#playerName','候鸟守望员')}
      await p.fill('#playerLogin',login);await p.fill('#playerPassword',password);
      await p.click('#authSubmit');
      if(first)await p.click('#recoveryDone');
      await p.waitForSelector('#saveProfile');
      await p.click('#close');
      await p.goto(url.href+'?map=beiyanhu&season=summer',{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
      assert.equal(await p.evaluate(()=>ForestPass.shared()),true);
      return p;
    }
    async function ignition(p){
      await p.tap('#motor');await p.tap('[data-car=wrc]');await p.tap('#mountCar');
    }
    const a=await signIn(true);
    // Stay on the dam road throughout the 4 s speeding scenario.
    await a.evaluate(()=>{Object.assign(cam,{x:-295,z:504-155*221/285,yaw:Math.atan2(-285,221)})});
    await ignition(a);
    assert.equal(await a.innerText('#ecoDriver'),'候鸟守望员');
    await a.tap('#ecoAgree');await a.tap('#ecoSign');
    await a.waitForFunction(()=>cam.ride?.kind==='wrc');
    const since=await a.evaluate(()=>ForestPass.read().signed);
    assert.ok(since>0);
    const b=await signIn(false);
    assert.equal(await b.evaluate(()=>ForestPass.read().signed),0);
    await ignition(b);await b.waitForFunction(()=>cam.ride?.kind==='wrc');
    assert.equal(await b.evaluate(()=>ForestPass.read().signed),since,'other device honours signature');
    await a.bringToFront();
    await a.evaluate(()=>{
      for(let i=0;i<430&&cam.ride?.kind==='wrc';i++){clock+=1/60;FieldDrive.step(0,FieldDrive.rally.speed>10.8?0:1,1/60)}
    });
    await a.waitForFunction(()=>!cam.ride&&RoadPatrol.locked&&!ForestPass.read().pending);
    const receipt=await a.evaluate(()=>ForestPass.read());
    assert.ok(receipt.stop>=since&&receipt.stop<=Date.now()+5000);
    await b.bringToFront();
    // Headless contexts can both remain visible. Exercise the foreground
    // handler there too, without mutating the permit or the client's clock.
    await b.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await b.waitForFunction(()=>!cam.ride&&RoadPatrol.locked);
    assert.equal(await b.evaluate(()=>ForestPass.read().stop),receipt.stop);
    await b.reload();await b.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
    await ignition(b);await b.waitForSelector('#depotTime');
    assert.ok(await b.evaluate(()=>ForestPass.left(ForestPass.read())>23*3600*1000));
    assert.deepEqual(errors,[]);
    console.log('PASS local Go server + two independent browser profiles, one signature, actual ranger stop, live revocation and restart');
  }finally{
    if(browser)await browser.close();
    if(server?.pid&&server.exitCode===null){const exited=once(server,'exit');server.kill();await exited}
    fs.rmSync(temp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1});
