// python3 tests/loopback.py tests/region-drive.cjs
// Use real touch input to select a different region. Advance only the driving
// clock. A round trip must keep its car, steering, odometer and road contact.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const site=new URL(process.argv[2]);
assert.equal(site.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:['--mute-audio']});
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},
    reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const tap=s=>page.locator(s).tap({timeout:7000});
  const readyAt=place=>page.waitForFunction(place=>ready&&cam.place===place&&!dialog.open&&cam.ride?.kind==='wrc',place,{timeout:60000});
  async function route(to){
    const pos=await page.evaluate(site=>{
      const s=ShuRegion.stations(site)[site===4?5:0];
      return ShuRegion.uv(...ShuRegion.coord(site,s));
    },to);
    const box=await page.locator('#walkChart').boundingBox();
    await page.touchscreen.tap(box.x+box.width*pos[0],box.y+box.height*pos[1]);
    assert.equal(await page.evaluate(()=>Waypoint.goal?.crossTo),to);
    assert.equal(await page.innerText('#navAuto'),'赛车导航');
    assert.equal(await page.innerText('#navManual'),'自己开');
    await tap('#navAuto');
  }
  async function travelLeg(){
    const result=await page.evaluate(()=>{
      const initial=cam.walked,car=FieldDrive.rally;
      let n=0,slices=0,top=0,rate=0,flips=0,prev=0;
      const pose=[cam.x,cam.z,cam.yaw];
      while(Waypoint.planning&&++slices<8000)Waypoint.plan(0,0);
      const plan=FieldDrive.trip;
      if(!plan||cam.x!==pose[0]||cam.z!==pose[1]||cam.yaw!==pose[2])throw Error('invalid cold start');
      const planned=plan.distance;
      while(FieldDrive.cruise&&++n<72000){
        const dt=[1/30,1/60,1/20,.08][n%4],{x,z,yaw}=cam;
        const d=FieldDrive.step(0,0,dt);
        const turn=World.angle(cam.yaw-yaw)/dt;
        const span=Math.hypot(cam.x-x,cam.z-z)/ParkRoute.units(cam.place);
        if(span>d+.001||d>dt*46.001||cam.blocked||cam.steep||!RallyField.clear(cam.x,cam.z,cam.yaw))
          throw Error('unsafe movement at '+[cam.place,cam.x,cam.z,cam.yaw,d]);
        if(prev*turn<-.25)flips++;
        prev=turn;rate=Math.max(rate,Math.abs(turn));top=Math.max(top,Math.abs(car.speed));
      }
      return {site:cam.place,n,top,rate,flips,slices,planned,travel:cam.walked-initial,
        stop:Math.hypot(cam.x-plan.station.x,cam.z-plan.station.z),kind:cam.ride?.kind};
    });
    assert.equal(result.kind,'wrc');
    assert.ok(result.n<72000&&result.n>0&&result.top>30&&result.rate<1.44,JSON.stringify(result));
    assert.ok(Math.abs(result.travel-result.planned)<.1&&result.stop<1.8&&result.flips===0,JSON.stringify(result));
    console.log('PASS WRC',result.site,Math.round(result.travel),'m, speed',result.top,'m/s, max yaw',result.rate.toFixed(2),'rad/s');
  }
  try{
    await page.addInitScript(()=>localStorage.setItem('xy:aiSquad','0'));
    await page.goto(new URL('/?map=beiyanhu&v=5&season=summer',site).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
    await tap('#minimap');
    const before=await page.evaluate(()=>[cam.x,cam.z,cam.place]);
    await page.waitForSelector('#mapRegion');
    const b=await page.locator('#walkChart').boundingBox();
    const cdp=await page.context().newCDPSession(page);
    const move=(type,f)=>cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'?[]:[{id:1,x:b.x+b.width*.5,y:b.y+b.height*f}]});
    await move('touchStart',.2);await move('touchMove',.45);await move('touchMove',.8);await move('touchEnd');
    await page.waitForSelector('#walkMap.regionOpen');
    assert.deepEqual(await page.evaluate(()=>[cam.x,cam.z,cam.place]),before);
    assert.equal(await page.evaluate(()=>Waypoint.goal),null);
    await tap('#mapFollow');await tap('#mapClose');
    await tap('#motor');await tap('[data-car=wrc]');await tap('#mountCar');
    await tap('#ecoAgree');await tap('#ecoSign');await readyAt(8);
    await page.evaluate(()=>{FramePace.frame=()=>false});
    for(const to of [4,8]){
      await tap('#minimap');await tap('#mapRegion');await page.waitForSelector('#walkMap.regionOpen');
      await route(to);await travelLeg();await readyAt(to);await travelLeg();
    }
    assert.ok(await page.evaluate(()=>cam.walked>18500&&cam.walked<19200&&!Waypoint.goal));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
