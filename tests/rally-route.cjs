// python3 tests/loopback.py tests/rally-route.cjs
// Test the actual loaded geometry, not only the route centreline. Start from
// the same legal parked pose for each case, including the narrow bridge and
// parking approaches where the first manoeuvre can require reverse.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=new URL(process.argv[2]);
assert.equal(base.hostname,'127.0.0.1');
const cases={shushan:[19,11,42,5],hengpaitou:[1,5,12,14],beiyanhu:[1,4],laoshan:[3,4],
  autumn:[1,8],niujiao:[14,16],orchard:[1,2]};
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:['--mute-audio']});
  let total=0,reverse=0;
  try{
    for(const [site,ids] of Object.entries(cases)){
      const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},
        reducedMotion:'reduce',serviceWorkers:'block'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{
        localStorage.setItem('xy:aiSquad','0');localStorage.setItem('xy:activityOff','1');
        let seed=10871;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      });
      await page.goto(new URL('/?map='+site+'&v=5&season=summer',base).href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
      const results=await page.evaluate(ids=>{
        FramePace.frame=()=>false;
        const place=cam.place,scale=ParkRoute.units(place);
        const station=i=>place===4?Shushan.stations[i]:place===6?Ferry.station(i):Trail.parks[place].stations[i];
        const start=RallyField.startPoint();
        if(!start)throw Error('no parking');
        Object.assign(cam,start);
        if(FieldDrive.resume('wrc'))throw Error('unsigned driver mounted');
        ForestPass.sign();
        // A clear patch of grass is a valid walking position, never a
        // vehicle respawn or a way around the road-only restriction.
        let checked=false;
        for(let z=-60;z<=60&&!checked;z+=2)for(let x=-60;x<=60;x+=2){
          const u=start.x+x,v=start.z+z;
          if(RallyField.road(u,v)||!World.clear(u,v,1))continue;
          cam.x=u;cam.z=v;
          if(RallyField.clear(u,v,start.yaw)||FieldDrive.resume('wrc'))throw Error('off-road resume');
          checked=true;break;
        }
        if(!checked)throw Error('missing off-road control');
        Object.assign(cam,start);
        if(!FieldDrive.resume('wrc'))throw Error('cannot resume signed car');
        const driver=FieldDrive.rally;
        function reset(){
          FieldDrive.brake();Waypoint.clear();Object.assign(cam,start);
          cam.y=World.footing(cam.x,cam.z)+1.62;
        }
        // Cancel during a multi-frame cold search and ensure no stale route
        // is applied on the next frame, even if the graph is now warm.
        reset();FieldDrive.navigate(station(ids[0]));
        if(Waypoint.planning){
          Waypoint.plan(1,0);Waypoint.plan(0,0);
          if(Waypoint.planning||FieldDrive.cruise)throw Error('did not cancel on manual input');
        }
        return ids.map(i=>{
          reset();
          const s=station(i),bad=reason=>{throw Error([s.name,cam.x,cam.z,reason].join(' '))};
          const pose=[cam.x,cam.z,cam.yaw];
          FieldDrive.navigate(s);
          let slices=0;
          while(Waypoint.planning&&++slices<6000)Waypoint.plan(0,0);
          const plan=FieldDrive.trip;
          if(!plan||cam.x!==pose[0]||cam.z!==pose[1]||cam.yaw!==pose[2])bad('moved while planning');
          const planned=plan.distance;
          let n=0,rev=0,top=0,rate=0,previous=0,meters=0;
          while(FieldDrive.cruise&&++n<50000){
            const dt=[.05,1/30,1/60,.065][n%4],{x,z,yaw}=cam;
            const d=FieldDrive.step(0,0,dt),v=driver.speed;
            const dy=World.angle(cam.yaw-yaw)/dt;
            if(cam.blocked||cam.steep||!RallyField.clear(cam.x,cam.z,cam.yaw))bad('obstruction');
            const sin=Math.sin(cam.yaw),cos=Math.cos(cam.yaw);
            for(const a of [-1.27,1.27])for(const b of [-.79,.79]){
              if(!RallyField.road(cam.x+a*sin+b*cos,cam.z-a*cos+b*sin))bad('tyre left road');
            }
            if(!(d>=0&&d<=46.001*dt&&Math.hypot(cam.x-x,cam.z-z)<=d*scale+.001))bad('jump');
            if(!(Math.abs(dy)<1.45)||dy*previous<-.25)bad('instant steering reversal');
            previous=dy;rate=Math.max(rate,Math.abs(dy));meters+=d;
            top=Math.max(top,Math.abs(v));if(v<-.04)rev++;
          }
          if(n>=50000||!n||Math.abs(planned-meters)>.12||cam.ride?.kind!=='wrc')bad('incomplete '+meters+'/'+planned);
          const gap=Math.hypot(s.x-cam.x,s.z-cam.z)/scale;
          // The concrete approach to Siyuan bridge ends short of the narrow
          // signed point. Do not force the car to hit the pin through a rail.
          if(gap>(place===7&&i===14?10.5:3.6))bad('parking gap '+gap);
          return {i,rev,meters,rate,top,slices};
        });
      },ids);
      assert.deepEqual(errors,[]);
      for(const result of results){
        total+=result.meters;
        reverse+=result.rev;
        assert.ok(result.slices<6000&&result.top>3&&result.top<=46.01);
      }
      console.log('PASS',site,results.map(r=>[r.i,Math.round(r.meters),r.rate.toFixed(2),r.rev]));
      await page.close();
    }
    assert.ok(total>16000&&reverse>0);
    console.log('PASS safe routes including reverse and arrival',Math.round(total),'m');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
