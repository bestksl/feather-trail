// Run with node tests/isolated.cjs tests/navigation.cjs
'use strict';
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const base=process.env.TEST_URL||pathToFileURL(path.resolve('旷野之翼.html')).href;
async function check(browser,map,width,height){
  const touch=width<1000,errors=[];
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
    reducedMotion:'reduce',serviceWorkers:'block',ignoreHTTPSErrors:true});
  const tap=s=>p[touch?'tap':'click'](s,{timeout:7000});
  const shot=name=>process.env.XY_CAPTURE&&p.screenshot({path:path.join(process.env.XY_CAPTURE,name+width+'.jpg'),quality:94});
  const coords=()=>p.evaluate(()=>[cam.x,cam.z]);
  const clickAt=async(u,v)=>{
    const r=await p.locator('#walkChart').boundingBox();
    await (touch?p.touchscreen:p.mouse)[touch?'tap':'click'](
      r.x+r.width*(width<height?1-v:u),r.y+r.height*(width<height?u:v));
  };
  async function checkMapDots(){
    const dots=await p.evaluate(()=>(Trail.parks[cam.place]?.stations||Shushan.stations)
      .filter(s=>Math.hypot(cam.x-s.x,cam.z-s.z)>1.8)
      .map(s=>({name:s.name,u:FieldMap.px(s.x)/720,v:FieldMap.pz(s.z)/720})));
    const start=await coords();
    for(const {name,u,v} of dots){
      await clickAt(u,v);
      assert.equal(await p.evaluate(()=>Waypoint.goal?.name),name,'tap the dot for '+name);
    }
    assert.deepEqual(await coords(),start);
    await tap('#navClear');
  }
  // Exercise the native touch stream including the rotated CSS playfield.
  async function placePrecisely(zoom){
    const end=await p.evaluate(zoom=>{
      const X=x=>FieldMap.px(x)/720,Z=z=>FieldMap.pz(z)/720;
      const centre=f=>Math.max(.5/zoom,Math.min(1-.5/zoom,f));
      // Just outside a station dot. A normal tap here would snap to the stop.
      for(const s of [Shushan.stations[27],...Shushan.stations]){
        for(const [dx,dz] of [[8,0],[0,8],[-8,0],[0,-8]]){
          const x=s.x+dx,z=s.z+dz;
          const u=.5+(X(x)-centre(X(cam.x)))*zoom,v=.5+(Z(z)-centre(Z(cam.z)))*zoom;
          if(Math.max(Math.abs(u-.5),Math.abs(v-.5))<.39&&World.clear(x,z,2))return {x,z,u,v};
        }
      }
    },zoom);
    assert.ok(end);
    const r=await p.locator('#walkChart').boundingBox();
    const x=r.x+r.width*(width<height?1-end.v:end.u),y=r.y+r.height*(width<height?end.u:end.v);
    const cdp=await p.context().newCDPSession(p);
    const send=(type,delta=0)=>cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:['touchEnd','touchCancel'].includes(type)?[]:[{id:4,x:x+delta,y}]});
    await send('touchStart',18);
    await p.waitForSelector('#mapLoupe',{timeout:3000});
    await send('touchMove');
    await shot('loupe'+zoom+'x');
    assert.ok(await p.evaluate(()=>!Waypoint.goal));
    await send('touchEnd');
    await p.waitForSelector('#navManual',{timeout:3000});
    const pin=await p.evaluate(()=>Waypoint.goal);
    assert.equal(pin.name,'标记点');
    assert.ok(Math.hypot(pin.x-end.x,pin.z-end.z)<2,'magnifier and pin agree');
    assert.ok(await p.isHidden('#mapLoupe'));
    await send('touchStart',-16);
    await p.waitForSelector('#mapLoupe',{timeout:3000});
    await send('touchCancel');
    await p.waitForSelector('#mapLoupe',{state:'hidden',timeout:3000});
    assert.deepEqual(await p.evaluate(()=>Waypoint.goal),pin,'cancel leaves the original pin alone');
    await tap('#navClear');
    await cdp.detach();
  }
  p.on('pageerror',e=>errors.push(e.message));
  try{
    const url=new URL(base);url.search='?map='+map+'&season=summer';
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
    const start=await coords();
    if(map==='shushan'){
      const dest=await p.evaluate(()=>{
        const {x,z,name}=Shushan.stations[27];
        return {x,z,name,u:FieldMap.px(x)/720,v:FieldMap.pz(z)/720};
      });
      await tap('#minimap');
      if(touch){
        await placePrecisely(1);
        await tap('#mapIn');await placePrecisely(1.5);await tap('#mapOut');
      }
      await checkMapDots();
      await tap('#mapSize');
      await clickAt(dest.u,dest.v);
      await p.waitForSelector('#navClear',{timeout:4000});
      assert.equal(await p.innerText('#navName'),dest.name);
      assert.ok(await p.isVisible('#walkMap'));
      for(const id of ['#navAuto','#navManual']){
        const rect=await p.locator(id).boundingBox();
        assert.ok(Math.min(rect.width,rect.height)>=44&&Math.max(rect.width,rect.height)>=120);
      }
      await shot('destination');
      await tap('#navManual');
      assert.ok(await p.isHidden('#walkMap'));
      assert.deepEqual(await coords(),start);
      assert.ok(await p.evaluate(()=>!cam.ride&&!FieldDrive.cruise&&!Waypoint.planning));
      assert.deepEqual(await p.evaluate(()=>{
        const overlap=id=>{
          const a=$('waypoint').getBoundingClientRect(),b=$(id).getBoundingClientRect();
          return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
        };
        return ['motor','gyro','af','help','stick'].filter(overlap);
      }),[],'keep the other controls clear');
      await shot('bearing');
      const angle=()=>p.evaluate(()=>parseInt($('navArrow').style.transform.split('(')[1]));
      const old=await angle();
      await p.evaluate(()=>{cam.yaw+=Math.PI/2;World.project()});
      await p.waitForFunction(a=>Math.abs(World.angle((parseInt($('navArrow').style.transform.split('(')[1])-a+90)*Math.PI/180))<.02,old,{timeout:4000});
      assert.deepEqual(await coords(),start);
      await tap('#minimap');
      await shot('pin');
      await tap('#mapClose');await tap('#navClear');
      assert.ok(await p.evaluate(()=>!Waypoint.goal&&$('waypoint').hidden));
      assert.deepEqual(await coords(),start);
      await tap('#minimap');await tap('#mapStops');
      await shot('stations');
      await p.fill('#findStop','蜀山之巅');
      assert.equal(await p.locator('[data-stop]:visible').count(),1);
      await tap('[data-stop="5"]');
      assert.ok(await p.isVisible('#navManual'));
      assert.deepEqual(await coords(),start);
      await tap('#navAuto');
      await p.waitForFunction(([x,z])=>FieldDrive.trip&&Math.hypot(cam.x-x,cam.z-z)>5,start);
      await tap('#tripWalk');
      await p.waitForSelector('#waypoint',{timeout:5000});
      assert.equal(await p.innerText('#navName'),'蜀山之巅');
      const parked=await coords();
      await p.keyboard.press('r');
      assert.deepEqual(await coords(),parked);
      assert.match(await p.innerText('#toast'),/导航回起点.*北门.*米/);
      assert.equal(await p.innerText('#navName'),'北门');
      await tap('#navClear');await tap('#help');await tap('#home');
      assert.equal(await p.innerText('#navName'),'北门');
      assert.deepEqual(await coords(),parked);
      if(!touch){
        await p.keyboard.down('w');
        await p.waitForFunction(([x,z])=>Math.hypot(cam.x-x,cam.z-z)>.25,parked,{timeout:3000});
        await p.waitForFunction(()=>!cam.ride&&Math.abs(Math.hypot(cam.velocityX,cam.velocityZ)-3.05)<.02,null,{timeout:3000});
        await p.keyboard.up('w');
      }
      if(width===844){
        // Walk back to the entrance, then take the road to a custom
        // destination between the north gate and the mountain paths.
        await p.evaluate(()=>{cam.yaw=Math.atan2(Waypoint.goal.x-cam.x,cam.z-Waypoint.goal.z);World.project()});
        await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        const cdp=await p.context().newCDPSession(p);
        const r=await p.locator('#stick').boundingBox();
        const touch=(type,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,
          touchPoints:type==='touchEnd'?[]:[{id:1,x:r.x+r.width/2,y:r.y+r.height*(.5-dy)}]});
        await touch('touchStart');await touch('touchMove',.42);
        await p.waitForFunction(()=>!Waypoint.goal,null,{timeout:7000});
        await touch('touchEnd');
        assert.ok(await p.evaluate(()=>!cam.ride&&Math.hypot(cam.x-Shushan.stations[22].x,cam.z-Shushan.stations[22].z)<1.85));
        const origin=await coords();
        await p.evaluate(()=>Waypoint.pin(145,-1211));
        assert.equal(await p.innerText('#navName'),'标记点');
        assert.deepEqual(await coords(),origin);
        await tap('#navAuto');
        await p.waitForFunction(()=>!!FieldDrive.trip,null,{timeout:5000});
        await p.evaluate(()=>{
          for(let i=0;FieldDrive.cruise&&i<1000;i++)FieldDrive.step(0,0,.06);
          if(!cam.ride||cam.ride.approach||Waypoint.goal||!Number.isFinite(cam.yaw+cam.pitch)||Math.hypot(cam.x-145,cam.z+1211)>.05)
            throw Error('free pin did not finish at target');
        });
      }
    }else{
      await tap('#minimap');
      if(map!=='laoshan')await checkMapDots();
      await tap('#mapStops');
      await tap(map==='laoshan'?'[data-wharf="1"]':'[data-stop="1"]');
      assert.deepEqual(await coords(),start);
      assert.equal(await p.innerText('#navAuto'),'沿路骑行');
      await tap('#navManual');
      assert.ok(await p.evaluate(()=>!Waypoint.planning&&!cam.ride&&!!Waypoint.goal));
      assert.deepEqual(await coords(),start);
      await tap('#navAuto');
      await p.waitForFunction(([x,z])=>FieldDrive.trip&&cam.ride?.kind==='bike'&&FieldDrive.fleet?.visible&&
        Math.hypot(cam.x-x,cam.z-z)>4,start,{timeout:15000});
      await shot('bike-'+map);
      await p.keyboard.down('s');
      await p.waitForFunction(()=>!FieldDrive.cruise);
      await p.keyboard.up('s');await p.waitForTimeout(150);
      assert.ok(await p.isVisible('#waypoint'));
      assert.equal(await p.innerText('#navManual'),'自己骑');
      assert.ok(await p.isHidden('#summitRide'));
      await tap('#tripWalk');
      assert.ok(await p.evaluate(()=>!cam.ride&&!!Waypoint.goal));
      await tap('#navAuto');
      await require('./finish-walk.cjs')(p,1);
      assert.ok(await p.isHidden('#waypoint'));
      const arrived=await coords();
      await p.keyboard.press('r');
      assert.deepEqual(await coords(),arrived);
      assert.ok(await p.isVisible('#waypoint'));
      await tap('#navClear');
      if(map==='niujiao'){
        // The zoomed chart follows the visitor. Choose a clear patch of
        // ground far enough from all icons and labels for a custom pin.
        await tap('#minimap');await tap('#mapSize');await tap('#mapIn');
        const point=await p.evaluate(()=>{
          const X=x=>FieldMap.px(x)/720,Z=z=>FieldMap.pz(z)/720;
          const c=f=>Math.max(1/3,Math.min(2/3,f));
          const stops=Trail.parks[2].stations;
          for(let x=-95;x<100;x+=7)for(let z=90;z>10;z-=7){
            const u=.5+(X(x)-c(X(cam.x)))*1.5,v=.5+(Z(z)-c(Z(cam.z)))*1.5;
            if(Math.max(Math.abs(u-.5),Math.abs(v-.5))<.34&&World.clear(x,z,2)&&
              stops.every(s=>Math.hypot(s.x-x,s.z-z)>35))return {u,v,x,z};
          }
        });
        assert.ok(point);
        await clickAt(point.u,point.v);
        await p.waitForSelector('#waypoint',{timeout:4000});
        const pin=await p.evaluate(()=>Waypoint.goal);
        assert.equal(pin.name,'标记点');
        assert.ok(Math.hypot(pin.x-point.x,pin.z-point.z)<2);
        assert.deepEqual(await coords(),arrived);
        await require('./finish-walk.cjs')(p,pin);
        // Travel through the new districts, including both ends of the
        // wetland boardwalk, using live collision and steering throughout.
        for(const i of [11,12,14,15,16,13]){
          await p.evaluate(i=>Waypoint.mark(Trail.parks[2].stations[i]),i);
          await require('./finish-walk.cjs')(p,i);
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,map,'manual pin, automatic travel, takeover, arrival or return');
  }catch(e){await shot('error');console.error(map,width,errors,await p.evaluate(()=>[cam.x,cam.z,cam.yaw,cam.blocked,cam.walked,Waypoint.goal?.name,pad.id,pad.x,pad.y]));throw e}
  finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    for(const args of [['shushan',844,390],['shushan',320,568],['shushan',1280,720],
      ['niujiao',844,390],['autumn',844,390],['laoshan',390,844],['hengpaitou',1280,720]])await check(b,...args);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
