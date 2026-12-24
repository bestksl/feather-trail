// CHROME_CHANNEL=chrome /usr/bin/python3 tests/loopback.py tests/shuttle.cjs
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await b.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
    p.setDefaultTimeout(30000);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    const tap=s=>p.tap(s);
    const shot=name=>process.env.XY_CAPTURE&&p.screenshot({path:process.env.XY_CAPTURE+'/'+name+'.jpg'});
    const coords=()=>p.evaluate(()=>[cam.x,cam.z]);
    await p.goto(process.argv[2]+'?map=hengpaitou',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open);
    // Advance only the wall clock used by the shuttle cooldown; rAF timing stays real.
    await p.evaluate(()=>{const real=Date.now.bind(Date);window.__clockSkew=0;Date.now=()=>real()+window.__clockSkew});
    for(const [id,index] of [[7,1],[4,36],[5,11],[3,1],[2,14],[1,1],[0,1],[6,1],[6,11],[6,0],[6,9]]){
      if(id!==await p.evaluate(()=>cam.place))await p.evaluate(i=>locationChange(i),id);
      if(id===6&&index===9){
        await tap('#ferryOpen');await tap('[data-sail="0"]');
        await p.waitForFunction(()=>cam.aboard&&Ferry.voyage?.speed>0);
        await p.evaluate(()=>{for(let i=0;i<12000&&!Ferry.voyage.done;i++)Ferry.step(.05)});
        await tap('#ferryPause');await p.waitForFunction(()=>!cam.aboard&&Ferry.port===1);
      }
      const survey=await p.evaluate(()=>{
        const stops=cam.place===6?Ferry.stops[Ferry.port].map((_,i)=>Ferry.station(i)):
          Trail.parks[cam.place]?.stations||Shushan.stations;
        const gaps=[];
        for(const s of stops){
          const pt=Waypoint.shuttleStop(s);
          if(!pt||!World.clear(pt.x,pt.z,.48)||Math.abs(pt.y-Trail.floor(pt.x,pt.z,cam.place)-1.62)>.001||
            cam.place===7&&!Heng.rideLane(pt.x,pt.z)||cam.place===6&&!Ferry.onShore(pt.z)||
            [4,5].includes(cam.place)&&ParkRoute.walkOnly(pt.x,pt.z))throw Error('unsafe stop '+s.name);
          const gap=Math.hypot(pt.x-s.x,pt.z-s.z);
          if(gap>5)gaps.push([s.name,Math.round(gap)]);
        }
        if(cam.place===6&&Waypoint.shuttleStop({x:0,z:Ferry.port?225:Laoshan.islandZ}))throw Error('crossed lake');
        return [stops.length,gaps];
      });
      console.log('checked',id,index,survey);
      if(id===4){await tap('#motor');await tap('#mountCar');await p.waitForFunction(()=>!!cam.ride)}
      const start=await coords();
      async function choose(){
        await tap('#minimap');await tap('#mapStops');await tap('[data-'+(id===6?'wharf':'stop')+'="'+index+'"]');
        await p.waitForSelector('#navShuttle');
        for(const sel of ['#navShuttle','#navAuto','#navManual']){
          const r=await p.locator(sel).boundingBox();
          assert.ok(Math.min(r.width,r.height)>=44&&Math.max(r.width,r.height)>=120,sel+JSON.stringify(r));
        }
      }
      await choose();
      const [dest,stop]=await p.evaluate(()=>[Waypoint.goal,Waypoint.shuttleStop(Waypoint.goal)]);
      if(id===7){
        await shot('choice');
        await tap('#navShuttle');await p.waitForSelector('#shuttleCancel');await tap('#shuttleCancel');
        assert.deepEqual(await coords(),start);
        await tap('#minimap');
      }
      await tap('#navShuttle');
      await p.waitForSelector('#shuttleTrip',{timeout:2500});
      if(id===7){await p.waitForTimeout(850);await shot('transit')}
      assert.deepEqual(await coords(),start);
      await p.waitForSelector('#shuttleTrip',{state:'hidden',timeout:6000});
      const [x,z]=await coords();
      assert.ok(Math.hypot(x-stop.x,z-stop.z)<.02,dest.name);
      assert.ok(await p.evaluate(()=>!cam.ride&&!FieldDrive.cruise&&!Waypoint.planning&&
        Math.abs(cam.y-Trail.floor(cam.x,cam.z,cam.place)-1.62)<.01));
      assert.equal(await p.evaluate(()=>!!Waypoint.goal),Math.hypot(x-dest.x,z-dest.z)>1.8);
      if(id===4||id===5)await shot('arrival'+id);
      const cooling=await p.evaluate(()=>Waypoint.shuttleCooldown);
      assert.ok(cooling>0&&cooling<=30000,'shuttle cooldown missing after '+dest.name);
      await p.evaluate(()=>window.__clockSkew+=30001);
      assert.deepEqual(errors,[]);
      console.log('PASS',id,dest.name,[x,z]);
    }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
