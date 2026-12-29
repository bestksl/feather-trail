// CHROME_CHANNEL=chrome TEST_URL=http://127.0.0.1:18854/ node tests/isolated.cjs tests/parkride.cjs
// Mobile guest session. Without TEST_URL the browser reads the unbundled web directory.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
  const base=process.env.TEST_URL||process.argv[2];
  const url=new URL(base||'https://parkride.test/');
  url.search='?map=shushan&v=4&season=summer';
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,
      hasTouch:true,isMobile:true,serviceWorkers:'block',ignoreHTTPSErrors:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(0,240))});
    if(!base)await page.route('https://parkride.test/**',route=>{
      const file=new URL(route.request().url()).pathname;
      return file==='/api/me'?route.fulfill({json:{enabled:false}}):
        route.fulfill({path:path.join(__dirname,'../web',file==='/'?'index.html':file)});
    });
    const tap=selector=>page.locator(selector).tap({timeout:12000});
    const shot=name=>page.screenshot({path:path.join(__dirname,'../work/park/mobile-'+name+'.png')});
    const state=()=>page.evaluate(()=>({
      x:cam.x,z:cam.z,clear:World.clear(cam.x,cam.z),ride:cam.ride?.kind||null,
      cruise:FieldDrive.cruise,to:FieldDrive.trip?.station.name,remaining:FieldDrive.trip?.distance
    }));
    await page.addInitScript(()=>localStorage.setItem('xy:finderSeen','1'));
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
    const stops=await page.evaluate(()=>Shushan.stations);
    assert.ok(stops.length>=29);
    assert.deepEqual(await page.evaluate(()=>[cam.place,cam.season]),[4,1]);
    const start=await state(),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    assert.ok(start.clear&&!start.ride&&dist(start,stops[22])<.1,JSON.stringify(start));
    await tap('#minimap');
    await tap('#mapStops');
    await page.locator('#parkPlan').waitFor();
    assert.equal(await page.locator('[data-stop]').count(),stops.length);
    const station=page.locator('[data-stop="27"]');
    await station.scrollIntoViewIfNeeded();
    await shot('map');
    await station.tap();
    await station.waitFor({state:'detached'});
    const marked=await state();
    assert.ok(!marked.ride&&!marked.cruise&&dist(marked,start)<.001);
    assert.equal(await page.innerText('#navName'),stops[27].name);
    await shot('bearing');
    await tap('#navAuto');
    // A cold summit network is built in frame-sized slices. The button
    // must acknowledge the touch immediately and leave the start intact.
    assert.ok(await page.evaluate(()=>Waypoint.planning||FieldDrive.cruise));
    await page.waitForFunction(()=>!!FieldDrive.trip,null,{timeout:30000});
    const entry=await state();
    assert.ok(entry.cruise&&entry.ride==='bike'&&entry.to===stops[27].name&&entry.remaining>100&&
      dist(entry,start)<30,JSON.stringify(entry));
    await page.waitForFunction(d=>FieldDrive.trip?.distance<d-46,entry.remaining,{timeout:30000});
    await shot('ride');
    const moving=await state();
    assert.ok(moving.cruise&&dist(moving,start)>10&&moving.remaining<entry.remaining);
    assert.ok((await page.innerText('#tripDetail')).includes(stops[27].name));
    await tap('#tripWalk');
    await page.waitForSelector('#navAuto');
    const left=await state();
    assert.ok(left.clear&&!left.ride&&!left.cruise&&dist(left,stops[27])>100,JSON.stringify(left));
    assert.equal(await page.locator('#stick').getAttribute('aria-label'),'步行摇杆');
    console.log('PASS touch map, continuous ride from '+stops[22].name+' toward '+entry.to+', manual dismount');

    // Walk to a clearing beside the actual boarding road, respecting every collision.
    const from=await page.evaluate(()=>{
      for(let k=0;k<24;k++){
        const yaw=Math.PI/2+k*Math.PI/12;
        const x=i=>cam.x+Math.sin(yaw)*i,z=i=>cam.z-Math.cos(yaw)*i;
        const d=6.1;
        if(Shushan.trail(x(d),z(d))<3.5||!World.clear(x(d),z(d),1.7)||ParkRoute.walkOnly(x(d),z(d)))continue;
        let free=true;
        for(let i=0;i<d;i+=.1)if(!World.clear(x(i),z(i),.35)){free=false;break}
        if(!free)continue;
        cam.yaw=yaw;
        for(let i=0;i<40;i++)World.walk(0,1,.05,false);
        World.project();
        return {x:cam.x,z:cam.z,trail:Shushan.trail(cam.x,cam.z)};
      }
    });
    assert.ok(from&&dist(from,left)>5&&from.trail>3,JSON.stringify({left,from}));
    await tap('#motor');
    await tap('[data-car="bike"]');
    assert.equal(await page.innerText('#mountCar'),'召唤并骑上');
    await shot('summon');
    await tap('#mountCar');
    await page.locator('#mountCar').waitFor({state:'detached'});
    const mounted=await state();
    assert.ok(mounted.ride==='bike'&&!mounted.cruise&&dist(from,mounted)<.01,JSON.stringify(mounted));
    await tap('#summitRide');
    assert.equal((await state()).to,stops[5].name);
    await page.waitForFunction(p=>Math.hypot(cam.x-p.x,cam.z-p.z)>1,from);
    // A real finger on the left stick should cancel guidance without ejecting the rider.
    const cdp=await page.context().newCDPSession(page);
    const r=await page.locator('#stick').boundingBox();
    const finger=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'?[]:[{id:1,x:r.x+r.width/2,y:r.y+r.height*(.5-dy)}]});
    await finger('touchStart');
    await finger('touchMove',.44);
    await page.waitForFunction(()=>cam.ride&&!FieldDrive.cruise,null,{timeout:5000});
    await finger('touchEnd');
    await tap('#tripBrake');
    await tap('#summitRide');
    assert.equal((await state()).to,stops[5].name);
    console.log('PASS summon '+from.trail.toFixed(1)+'m off road, touch takeover and re-engagement');

    // Keep the production integration step and collision checks, skip real-time waits only.
    const ride=round=>page.evaluate(round=>{
      let total=0,ticks=0;
      for(const i of round?Shushan.stations.keys():[5]){
        const stop=Shushan.stations[i],label=i+' '+stop.name;
        const x=cam.x,z=cam.z;
        if(round)FieldDrive.navigate(i);
        if(FieldDrive.trip?.station!==stop||cam.x!==x||cam.z!==z)throw Error('failed to depart '+label);
        total+=FieldDrive.trip.distance;
        let n=0;
        while(FieldDrive.cruise&&n++<12000){
          const x=cam.x,z=cam.z;
          FieldDrive.step(0,0,.06);
          if(!cam.ride||cam.ride.approach||cam.blocked||Math.hypot(cam.x-x,cam.z-z)>.82)throw Error('blocked or jumped en route to '+label);
        }
        const controls=cam.ride?.kind==='bike'&&!document.getElementById('motorHud').hidden;
        const edge=i===7; // South jetty has a pedestrian-only deck.
        if(edge&&ParkRoute.walkOnly(cam.x,cam.z))throw Error('rode onto jetty');
        if(!controls||FieldDrive.cruise||Math.hypot(cam.x-stop.x,cam.z-stop.z)>(edge?.35:.01)||
          !World.clear(cam.x,cam.z))throw Error('arrival '+label+' failed at '+cam.x+', '+cam.z);
        ticks+=n;
      }
      return {metres:Math.round(total),ticks};
    },round);
    console.log('Summit',await ride(false));
    assert.equal(await page.evaluate(()=>FieldDrive.atPeak()),true);
    await tap('#tripWalk');
    assert.equal((await state()).ride,null);
    const loop=await ride(true);
    // South Lake banks (~59% and ~90% grade). Check the actual
    // joystick path as well as precomputed routes, at two frame rates.
    await page.evaluate(()=>{
      const saved={x:cam.x,z:cam.z,yaw:cam.yaw,y:cam.y};
      for(const dt of [1/30,1/120])for(const throttle of [-1,1]){
        for(const [x,z] of [[-733,1061],[-738,1064]]){
          if(!World.clear(x,z))throw Error('slope fixture is obstructed');
          Object.assign(cam,{x,z,yaw:Math.PI/2});
          FieldDrive.step(0,throttle,dt);
          if(!cam.steep||cam.x!==x||cam.z!==z||!cam.ride)throw Error('rode up or down steep slope');
        }
      }
      Object.assign(cam,saved);
    });
    await tap('#tripWalk');
    await page.evaluate(()=>{
      for(const dt of [1/30,1/120])for(const forward of [-1,1]){
        for(const jumpTime of [0,.62]){
          Object.assign(cam,{x:-738,z:1064,yaw:Math.PI/2,jumpTime});
          World.walk(0,forward,dt,false);
          if(!cam.steep||cam.x!==-738||cam.z!==1064)throw Error('walked or jumped through cliff');
        }
        Object.assign(cam,{x:-733,z:1061,yaw:Math.PI/2,jumpTime:0});
        World.walk(0,forward,dt,false);
        if(cam.steep||(cam.x+733)*forward<=0)throw Error('blocked pedestrian on moderate grade');
      }
    });
    console.log('PASS manual throttle, reversing, walking and jumping at 30/120 Hz');
    await page.locator('#motor').waitFor({state:'visible'});
    // Starting inside a pedestrian area may require an automatic pickup.
    // Once on the bike there must never be a second walking leg.
    await page.evaluate(()=>{
      for(const [x,z] of [Shushan.temple(Kaifu.local(0,0)),Shushan.axis(0,266),Shushan.axis(0,315),[-62,-5]]){
        Object.assign(cam,{x,z,y:Shushan.floor(x,z)+1.62});
        FieldDrive.navigate(0);
        if(!cam.ride?.approach)throw Error('no pickup inside walk-only area');
        let riding=false,ticks=0;
        while(FieldDrive.cruise&&ticks++<12000){
          FieldDrive.step(0,0,.06);
          if(!cam.ride||cam.blocked||riding&&cam.ride.approach)throw Error('interrupted pickup');
          if(!cam.ride.approach)riding=true;
        }
        const end=Shushan.stations[0];
        if(!riding||FieldDrive.cruise||Math.hypot(cam.x-end.x,cam.z-end.z)>.01)throw Error('failed transfer');
        $('tripWalk').click();
      }
    });
    console.log('PASS automatic pickups from inside temple and tower, followed by uninterrupted rides');
    assert.deepEqual(errors,[]);
    console.log('PASS '+stops.length+' consecutive station rides, rideable arrivals without automatic dismounts',loop);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
