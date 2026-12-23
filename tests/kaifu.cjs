// CHROME_CHANNEL=chrome TEST_URL=http://127.0.0.1:18854/ node tests/isolated.cjs tests/kaifu.cjs
// Also runs against the unbundled web directory without a preview server.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
  const base=process.env.TEST_URL||process.argv[2];
  const url=new URL(base||'https://kaifu.test/');
  for(const [key,value] of Object.entries({map:'shushan',season:'winter',spot:'kaifu'}))url.searchParams.set(key,value);
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block',reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(0,240))});
    if(!base)await page.route('https://kaifu.test/**',route=>{
      const file=new URL(route.request().url()).pathname;
      return file==='/api/me'?route.fulfill({json:{enabled:false}}):
        route.fulfill({path:path.join(__dirname,'../web',file==='/'?'index.html':file)});
    });
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
    const state=()=>page.evaluate(()=>({
      place:cam.place,season:cam.season,x:cam.x,z:cam.z,yaw:cam.yaw,pitch:cam.pitch,
      clear:World.clear(cam.x,cam.z),walked:cam.walked,blocked:cam.blocked,
      y:cam.y,local:Shushan.big?Shushan.campus(cam.x,cam.z):Kaifu.layout(cam.x,cam.z),keys:[...keys],clock
    }));
    const initial=await state();
    assert.deepEqual([initial.place,initial.season,initial.clear],[4,3,true]);
    const stops=await page.evaluate(()=>Shushan.stations.slice(20,22));
    assert.deepEqual(stops.map(s=>s.name),['开福寺观景台','开福寺山门']);
    const at=(here,stop)=>assert.ok(Math.hypot(here.x-stop.x,here.z-stop.z)<.1&&here.clear,
      'not at '+stop.name+' '+JSON.stringify(here));
    at(initial,stops[0]);
    const visit=async index=>{
      await page.click('#minimap');
      await page.click('#mapStops');
      const station=page.locator('[data-stop="'+index+'"]');
      assert.equal(await station.locator('strong').innerText(),stops[index-20].name);
      await station.click();
      // The async dialog close handler releases held keys, then removes the
      // controls. Wait for that cleanup before pressing W.
      await station.waitFor({state:'detached'});
      await require('./finish-ride.cjs')(page,index);
      const here=await state();
      at(here,stops[index-20]);
      return here;
    };
    const gate=await visit(21);
    if(await page.evaluate(()=>Shushan.big)){
      assert.ok(Math.abs(gate.local[1]+20)<.1);
      const probes=await page.evaluate(()=>[[0,0],[11,0],[0,28],[44,28],[0,80],[44,80],
        [0,146],[0,210],[-18,210],[18,210],[0,266],[0,315]].map(p=>World.clear(...Shushan.axis(...p))));
      assert.deepEqual(probes,[true,false,true,false,true,false,true,false,true,true,true,true]);
      await page.keyboard.down('w');
      try{
        await page.waitForFunction(()=>Shushan.campus(cam.x,cam.z)[1]>3,null,{timeout:45000});
      }finally{await page.keyboard.up('w')}
      const inside=await state();
      assert.ok(inside.clear&&Math.abs(inside.local[0])<1&&inside.walked-gate.walked>22);
      const returned=await visit(20);
      assert.ok(Math.abs(returned.yaw-initial.yaw)<.001&&Math.abs(returned.pitch-initial.pitch)<.001);
      assert.deepEqual(errors,[]);
      console.log('PASS Kaifu winter lookout, gate, pool banks, stairs, keyboard entry and return');
      return;
    }
    // Probe real player clearance on both sides of each passage, independent
    // of the mesh's hit-test helper. Points are in the building's local frame.
    const plan=await page.evaluate(()=>{
      const {local,gate,heightScale,depth}=Kaifu;
      const clear=(x,z)=>World.clear(...local(x,z));
      const probes=[-1,1].map(side=>({
        gateway:clear(side*4,37),front:clear(side*12,37),side:clear(side*27,30),
        sideDoor:clear(side*27,0),inner:clear(side*4,21)
      }));
      return {probes,yaw:gate.yaw,heightScale,depth};
    });
    for(const wall of plan.probes)assert.deepEqual(wall,{gateway:false,front:false,side:false,sideDoor:true,inner:false});
    assert.ok(Math.abs(gate.yaw-plan.yaw)<.01&&gate.local[1]>40,'face the temple from outside the south gate');
    // Use actual movement input through the south gate, 天王殿 and inner gate.
    // Measure progress along the temple axis without touching camera state.
    const pass=(v,timeout)=>page.waitForFunction(v=>Kaifu.layout(cam.x,cam.z)[1]<v,v,{timeout});
    const reached=(here,v)=>assert.ok(here.clear&&Math.abs(here.local[0])<1&&
      here.walked-gate.walked>=(gate.local[1]-v)*plan.depth-.01,JSON.stringify(here));
    let court;
    await page.keyboard.down('w');
    try{
      await pass(31,30000);
      await pass(-8,75000);
      court=await state();
      reached(court,-8);
      await pass(-28,45000);
    }catch(error){
      console.error('Walk stopped at',await state(),errors);
      throw error;
    }finally{await page.keyboard.up('w')}
    const hall=await state();
    reached(hall,-28);
    // The gate station sits on sloping ground. Measure the climb from the level courtyard.
    assert.ok(Math.abs(hall.y-court.y-1.42*plan.heightScale)<.08,'main hall steps '+JSON.stringify({court,hall}));
    const returned=await visit(20);
    assert.ok(Math.abs(returned.yaw-initial.yaw)<.001&&Math.abs(returned.pitch-initial.pitch)<.001,
      'map and deep link should frame the same view');
    assert.deepEqual(errors,[]);
    console.log('PASS Kaifu winter lookout, both walls, three gates, main hall steps and return',
      gate.z,'→',court.z,'→',hall.z,'rise',hall.y-court.y);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
