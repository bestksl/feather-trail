// XY_VIEW=compact or portrait /usr/bin/python3 tests/loopback.py tests/ranger-field.cjs
// Optional XY_PATROL_SHOTS is a local evidence folder. No remote traffic.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const site=new URL(process.argv[2]),shots=process.env.XY_PATROL_SHOTS;
assert.equal(site.hostname,'127.0.0.1');
const size={compact:[568,320],portrait:[390,844],desktop:[1366,768]}[process.env.XY_VIEW]||[844,390];
(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']});
  const errors=[];
  if(shots)fs.mkdirSync(shots,{recursive:true});
  try{
    const ctx=await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    await ctx.addInitScript(()=>{
      let seed=10871;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      localStorage.setItem('xy:activityOff','1');
      const real=Date.now;Date.now=()=>window.surveyNow||real();
    });
    async function field(){
      const p=await ctx.newPage();
      p.setDefaultTimeout(13000);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/.test(m.text()))errors.push(m.text().slice(0,140))});
      await p.goto(new URL('?map=beiyanhu&season=summer',site).href);
      await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:60000});
      return p;
    }
    const p=await field(),wait=ms=>p.waitForTimeout(ms);
    const snap=async name=>{if(shots){await wait(220);await p.screenshot({path:path.join(shots,name+'.jpg'),quality:93})}};
    const tap=async s=>{await p.tap(s);await wait(105)};
    const car=async()=>{await tap('#motor');await tap('[data-car=wrc]')};
    const start=async()=>{await car();await tap('#mountCar')};
    const noScroll=()=>p.evaluate(()=>['scrollWidth','scrollHeight'].map((k,i)=>$('panel')[k]-$('panel')[i?'clientHeight':'clientWidth']));
    await start();assert.ok(await p.isDisabled('#ecoSign'));await tap('#back');await tap('#close');
    assert.equal(await p.evaluate(()=>cam.ride?.kind||ForestPass.read().signed),0);
    assert.equal(await p.evaluate(()=>FieldDrive.resume('wrc')),false);
    await start();await tap('#ecoAgree');await snap('01-pledge');
    assert.deepEqual(await noScroll(),[0,0],'agreement fits rotated phone');
    await tap('#ecoSign');await p.waitForFunction(()=>cam.ride?.kind==='wrc');
    const signed=await p.evaluate(()=>{FramePace.frame=()=>false;return ForestPass.read().signed});
    assert.ok(signed>0);
    const move=n=>p.evaluate(n=>{
      for(let i=0;i<n&&cam.ride?.kind==='wrc';i++){
        clock+=1/60;FieldDrive.step(0,FieldDrive.rally.speed>10.8?0:1,1/60);
      }
      World.draw(clock,group,null);
      return [cam.ride?.kind||null,$('ecoLimit').classList.contains('caution'),ForestPass.read().stop];
    },n);
    assert.deepEqual(await move(127),['wrc',true,0]);
    await snap('02-warning');await tap('#tripBrake');
    assert.deepEqual(await move(2),['wrc',false,0]);
    // Drive along the dam, past the gate within the quiet zone. A straight
    // launch from the lookout now hits the opposite kerb before four seconds.
    await p.reload();await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:60000});
    await p.evaluate(()=>{
      Object.assign(cam,{x:-295,z:504-155*221/285,yaw:Math.atan2(-285,221)});
    });
    await start();await p.waitForFunction(()=>cam.ride?.kind==='wrc');
    await p.evaluate(()=>{FramePace.frame=()=>false});
    const result=await move(430);
    assert.ok(result[0]===null&&result[2]>0,'ranger intercepts a sustained manual violation '+result);
    const at=result[2],until=at+86400000;
    await p.waitForSelector('#parkAcknowledge');await wait(1390);await snap('03-ranger');
    assert.deepEqual(await p.evaluate(()=>[RoadPatrol.inspecting,!!FieldDrive.rally,!!cam.ride,
      !!World.field.scene.getObjectByName('Vehicle-wrc'),!!Waypoint.goal]),[true,false,false,true,false]);
    await tap('#parkAcknowledge');
    assert.deepEqual(await p.evaluate(()=>[RoadPatrol.inspecting,FieldDrive.resume('wrc'),ForestPass.read().signed]),[false,false,signed]);
    await car();await tap('[data-rally=c3]');await tap('[data-paint=orange]');await tap('#mountCar');
    await p.waitForSelector('#depotTime');await snap('04-hold');
    assert.deepEqual(await noScroll(),[0,0]);
    await tap('#toGarage');await tap('#mountCar');
    assert.equal(await p.evaluate(()=>cam.ride.kind),'bike');
    await tap('#tripWalk');
    const other=await field();
    assert.deepEqual(await other.evaluate(()=>[RoadPatrol.locked,FieldDrive.resume('wrc'),ForestPass.until(ForestPass.read())]),[true,false,until]);
    await other.close();
    await p.reload();await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:60000});
    await p.evaluate(n=>window.surveyNow=n,until-1);
    await start();assert.match(await p.innerText('#depotTime'),/00:00:01/);
    await p.evaluate(n=>window.surveyNow=n,until);
    await p.waitForFunction(()=>$('depotTime').textContent==='车辆已归还');
    await tap('#toGarage');await tap('[data-car=wrc]');await tap('#mountCar');
    await p.waitForFunction(()=>cam.ride?.kind==='wrc');
    assert.equal(await p.evaluate(()=>ForestPass.read().signed),signed);
    assert.deepEqual(errors,[]);
    console.log('PASS',size,'explicit signature, slow-down, roadside stop, car swap, bike alternative, second tab, reload, 24 hour return.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
