// In the production bundles, ride from the lake to the summit and back.
// Accelerate only the test clock. Use the real route search and incremental motion.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),root=path.resolve(__dirname,'../dist/online');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--mute-audio']});
 try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'});
  const errors=[],parts=[];
  p.setDefaultTimeout(16000);
  p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
  p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID|CONTEXT_LOST/.test(m.text())){console.log(m.text().slice(-420));errors.push(m.text().slice(-230))}});
  await p.route('**/*',r=>{
    const url=new URL(r.request().url()),f=url.pathname;
    if(url.origin!=='https://wild.test')return r.abort();
    if(f.startsWith('/api/'))return r.fulfill({json:{enabled:true,user:null,birds:[]}});
    if(/^\/boot-(mountain|beiyan)\.js/.test(f))parts.push(f);
    return r.fulfill({path:path.join(root,f==='/'?'index.html':f)});
  });
  await p.goto('https://wild.test/?map=beiyanhu&season=autumn',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open);
  assert.deepEqual(parts,['/boot-beiyan.js']);
  const shot=async name=>{if(process.env.XY_SHOTS)await p.screenshot({path:process.env.XY_SHOTS+'/'+name+'.jpg'})};
  async function choose(site,id,name){
    await p.tap('#minimap');
    await p.tap('#mapStops');
    if(process.env.XY_SHOTS)await p.waitForTimeout(320);
    await shot('local'+site);
    await p.tap('#regionStops');
    await p.waitForSelector('[data-region]');
    assert.equal(await p.locator('[data-region]').count(),59);
    if(process.env.XY_SHOTS)await p.waitForTimeout(320);
    await shot('region'+site);
    await p.fill('#findStop',name);
    await p.tap('[data-region="'+site+'"][data-stop="'+id+'"]');
    assert.equal(await p.evaluate(()=>Waypoint.goal?.crossTo),site);
    assert.equal(await p.isVisible('#navShuttle'),false);
    assert.equal(await p.textContent('#navName'),name);
    assert.match(await p.textContent('#navDistance'),/^至南门 /);
    assert.ok(await p.evaluate(()=>{
      const gate=ShuLink.gate,[x,z]=ShuRegion.coord(4,Shushan.stations[23]);
      return Math.hypot(gate[0]-x,gate[1]-z)<.01;
    }));
    await shot('plan'+site);
    await p.tap('#navAuto');
  }
  async function step(label){
    const result=await p.evaluate(()=>{
      const from=cam.walked;
      for(let i=0;i<3000&&Waypoint.planning;i++)Waypoint.plan(0,0);
      const length=FieldDrive.trip?.distance;
      let n=0;
      while(FieldDrive.cruise&&++n<32000){
        FieldDrive.step(0,0,.06);
        if(cam.steep||cam.blocked||cam.ride?.kind!=='bike'||cam.ride.approach)
          throw Error('Interrupted '+JSON.stringify([cam.x,cam.z,cam.steep,cam.blocked,cam.ride]));
      }
      return {from,metres:cam.walked-from,n,length,x:cam.x,z:cam.z,kind:cam.ride?.kind,site:cam.place,season:cam.season,walked:cam.walked};
    });
    console.log(label,result);
    assert.ok(result.n>0&&result.n<32000);
    assert.equal(result.kind,'bike');assert.equal(result.season,2);
    assert.ok(Math.abs(result.metres-result.length)<.5);
    return result;
  }
  const transition=async(site,prior)=>{
    await p.waitForFunction(site=>ready&&cam.place===site&&!dialog.open,site);
    const state=await p.evaluate(()=>[cam.ride?.kind,cam.walked,cam.season,Shushan.v5,ParkRoute.units(cam.place)]);
    assert.equal(state[0],'bike');assert.ok(state[1]>=prior.walked-.01&&state[1]<prior.walked+50);
    assert.deepEqual(state.slice(2),[2,true,site===4?.75:1]);
    await shot('entry'+site);
  };
  await choose(4,5,'蜀山之巅');
  async function rideTo(metres,key){
    if(!process.env.XY_SHOTS)return;
    await p.evaluate(target=>{
      for(let i=0;i<3000&&Waypoint.planning;i++)Waypoint.plan(0,0);
      while(cam.walked<target){
        const from=cam.walked;
        if(!FieldDrive.cruise||!cam.ride)throw Error('unexpected stop before '+target);
        FieldDrive.step(0,0,.06);
        if(cam.steep||cam.blocked||cam.ride?.kind!=='bike'||cam.walked<=from)throw Error('blocked before '+target);
      }
    },metres);
    await p.waitForTimeout(380);
    await shot(key);
  }
  await rideTo(1940,'northbank');
  await rideTo(2440,'fushan');
  await rideTo(3020,'junction');
  await rideTo(3493,'underpass');
  await rideTo(4220,'town');
  await rideTo(5360,'southgate');
  const leave=await step('lake → south gate');
  await transition(4,leave);
  await rideTo(8500,'forest');
  await step('south gate → summit');
  if(process.env.XY_SHOTS)await p.waitForTimeout(350);
  await shot('summit');
  assert.ok(await p.evaluate(()=>Math.hypot(cam.x-Shushan.stations[5].x,cam.z-Shushan.stations[5].z)<3));
  await choose(8,0,'望蜀台');
  const exit=await step('summit → south gate');
  await transition(8,exit);
  await step('south gate → lake');
  assert.ok(await p.evaluate(()=>Math.hypot(cam.x+306,cam.z-348)<.1));
  // The old 19,008 m trip doubled back down the same spur north of the lake.
  assert.ok(await p.evaluate(()=>Math.abs(cam.walked-18921)<2),'unexpected total ride distance');
  assert.deepEqual(parts,['/boot-beiyan.js','/boot-mountain.js']);
  // Approach the gate without a pin. A walk to the gate alone must not
  // switch areas until the player taps the crossing prompt.
  await p.goto('https://wild.test/?season=summer&v=5',{waitUntil:'domcontentloaded'});
  for(const button of ['#enterSite','[data-gate="23"]','[data-count="0"]','#startGame'])await p.tap(button);
  await p.waitForFunction(()=>window.XY_ENTERED&&ready&&cam.place===4&&!dialog.open);
  const atStart=async name=>{
    await p.keyboard.press('r');
    assert.ok(await p.evaluate(()=>!Waypoint.goal));
    assert.equal(await p.textContent('#toast'),'已到达 · '+name);
  };
  assert.ok(await p.evaluate(()=>cam.entrance===23&&
    Math.hypot(cam.x-Shushan.stations[23].x,cam.z-Shushan.stations[23].z)>20));
  await atStart('南门');
  await p.evaluate(()=>{
    const {x,z}=Shushan.stations[23];
    Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw:Math.PI,walked:31});
    World.project();
  });
  await p.waitForSelector('#shuTransfer',{state:'visible'});
  assert.ok(await p.evaluate(()=>cam.place===4&&!Waypoint.goal&&!cam.ride));
  await shot('walk4');
  await p.tap('#shuTransfer');
  await p.waitForFunction(()=>ready&&cam.place===8&&!dialog.open);
  assert.ok(await p.evaluate(()=>!cam.ride&&!Waypoint.goal&&cam.season===1&&
    Math.abs(cam.walked-31)<.1&&Math.hypot(cam.x-ShuLink.gate[0],cam.z-ShuLink.gate[1])<.1));
  assert.equal(await p.isVisible('#shuTransfer'),false);
  await shot('walk8');
  await atStart('大蜀山南门');
  await p.waitForSelector('#shuTransfer',{state:'visible'});
  assert.equal(await p.textContent('#shuTransfer'),'进入大蜀山 →');
  for(const button of ['#minimap','#mapStops','#regionStops'])await p.tap(button);
  await p.fill('#findStop','南门');
  await p.tap('[data-region="4"][data-stop="23"]');
  assert.equal(await p.textContent('#navDistance'),'已到南门');
  assert.equal(await p.evaluate(()=>cam.place),8);
  await p.tap('#navManual');
  await p.waitForFunction(()=>ready&&cam.place===4&&!dialog.open);
  assert.ok(await p.evaluate(()=>!cam.ride&&!Waypoint.goal&&cam.entrance===23&&
    Math.abs(cam.walked-31)<.1&&Math.abs(cam.yaw-Shushan.stations[23].yaw)<.01));
  await atStart('南门');
  console.log('PASS manual crossing on foot preserves season and distance');
  await p.goto('https://wild.test/?map=beiyanhu&season=summer&v=4',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.XY_ENTERED&&ready&&cam.place===8&&!dialog.open);
  await atStart('望蜀台');
  assert.ok(await p.evaluate(()=>!ShuRegion.enabled()&&!Beiyan.walkable(...ShuLink.gate)&&
    !Beiyan.route(cam,{x:ShuLink.gate[0],z:ShuLink.gate[1]}).length));
  await p.tap('#minimap');await p.tap('#mapStops');
  assert.equal(await p.locator('#regionStops').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS two-way mountain/lake transfer on mobile, continuous riding, season, odometer and on-demand bundles');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
