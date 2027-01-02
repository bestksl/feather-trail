// Touch check for borrowing, returning and switching between the two bikes.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,
      deviceScaleFactor:2,serviceWorkers:'block',ignoreHTTPSErrors:true});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.on('console',msg=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST/.test(msg.text()))errors.push(msg.text().slice(0,220))});
    const base=process.env.TEST_URL;
    if(!base)await p.route('https://cycle.test/**',route=>{
      const name=new URL(route.request().url()).pathname;
      return name.startsWith('/api/')?route.fulfill({json:{enabled:false}}):
        route.fulfill({path:path.join(__dirname,'../web',name==='/'?'index.html':name)});
    });
    const shot=name=>p.screenshot({path:path.join(__dirname,'../work/park/cycle-'+name+'.jpg'),quality:90});
    const tap=id=>p.locator('#'+id).tap({timeout:6000});
    await p.addInitScript(()=>localStorage.setItem('xy:aiSquad',''));
    const url=new URL(base||'https://cycle.test/');
    url.search='?map=shushan&v=4&season=summer';
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open&&FieldDrive.fleet?.visible,null,{timeout:60000});
    await shot('north');
    const state=()=>p.evaluate(()=>({x:cam.x,z:cam.z,kind:cam.ride?.kind||null,saved:store.get('dashuBike',''),
      n:FieldDrive.fleet?.children.filter(c=>c.name==='Vehicle-cycle').length}));
    const origin=await state();
    assert.equal(origin.n,2);
    // Take a short walk, with the same collision code as joystick movement.
    await p.evaluate(()=>{
      const target=FieldDrive.fleet.children.find(o=>o.name==='Vehicle-cycle').position;
      cam.yaw=Math.atan2(target.x-cam.x,cam.z-target.z);
      for(let j=0;j<32&&Math.hypot(cam.x-target.x,cam.z-target.z)>2.5;j++)World.walk(0,1,.05,false);
      World.project();
    });
    await p.waitForSelector('#rideBike',{timeout:4500});
    assert.match(await p.innerText('#rideBike'),/骑单车/);
    await shot('near');
    await tap('rideBike');
    assert.equal((await state()).kind,'cycle');
    const result=await p.evaluate(()=>{
      const angle=()=>FieldDrive.fleet.children.find(c=>c.name==='Vehicle-cycle'&&
        Math.hypot(c.position.x-cam.x,c.position.z-cam.z)<.2)?.userData.pedalPhase;
      const draw=t=>{World.project();World.draw(t,World.flock(t),null,1,true)};
      draw(clock);
      const start=angle();
      FieldDrive.navigate(9);
      for(let i=1;i<=35;i++){
        FieldDrive.step(0,0,.06);
        if(i%5===0)draw(clock+i*.06);
      }
      return {start,finish:angle(),ride:cam.ride.kind,speed:+document.getElementById('tripSpeed').textContent};
    });
    assert.equal(result.ride,'cycle');
    assert.ok(result.speed>=29&&Math.abs(result.start-result.finish)>.001,JSON.stringify(result));
    await shot('ride');
    await tap('tripWalk');
    const leave=await state();
    assert.equal(leave.kind,null);
    assert.equal(leave.saved,origin.saved);
    assert.ok(Math.hypot(leave.x-origin.x,leave.z-origin.z)>8);
    await p.waitForSelector('#rideBike',{timeout:4500});
    assert.match(await p.innerText('#rideBike'),/骑单车/);
    await tap('rideBike');
    assert.equal((await state()).kind,'cycle');
    await tap('tripWalk');
    await tap('motor');
    assert.deepEqual(await p.locator('[data-car]').evaluateAll(items=>items.map(b=>b.dataset.car)),['bike','wrc','bird','duck']);
    assert.match(await p.innerText('#motorChoices'),/小电驴/);
    await p.locator('#dialog').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    await shot('garage');
    await tap('mountCar');
    assert.equal((await state()).kind,'bike');
    await tap('tripWalk');
    assert.equal(JSON.parse((await state()).saved).layout,3);
    // Place the photographer on two real walking-only surfaces. The
    // approach to the waiting bike must use the path, even on the tower.
    for(const start of ['temple','tower']){
      const here=await p.evaluate(where=>{
        const [x,z]=where==='temple'?Shushan.temple(Kaifu.local(0,0)):[-62,-5];
        Object.assign(cam,{x,z,y:Shushan.floor(x,z)+1.62});
        World.project();
        return {x,z,clear:World.clear(x,z)&&ParkRoute.walkOnly(x,z)};
      },start);
      assert.ok(here.clear);
      await tap('motor');
      assert.match(await p.innerText('#mountCar'),/步行接车/);
      await tap('mountCar');
      const trip=await p.evaluate(()=>{
        const walk=cam.ride?.approach&&FieldDrive.cruise;
        const at=[cam.x,cam.z];
        let steps=0;
        while(FieldDrive.cruise&&++steps<3000)FieldDrive.step(0,0,.06);
        return {walk,at,steps,kind:cam.ride?.kind,parked:!cam.ride?.approach&&!cam.blocked&&
          World.clear(cam.x,cam.z)&&!ParkRoute.walkOnly(cam.x,cam.z)};
      });
      assert.ok(trip.walk&&trip.kind==='bike'&&trip.parked&&trip.steps<3000&&trip.steps>10,JSON.stringify(trip));
      assert.ok(Math.hypot(here.x-trip.at[0],here.z-trip.at[1])<4);
      await tap('tripWalk');
      console.log('PASS walk to scooter from',start,trip.steps);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS two shared bikes at north, walk up, pedal, return, borrow again, call personal scooter',result);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
