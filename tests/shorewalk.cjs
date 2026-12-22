// Verify each shore using the game's actual touch controls. No camera warps.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');url.searchParams.set('map','laoshan');
(async()=>{
 const browser=await chromium.launch();
 try{
  const out=process.env.XY_CAPTURE;
  if(out)fs.mkdirSync(out,{recursive:true});
  const small=process.env.XY_PORTRAIT==='1';
  const p=await browser.newPage({viewport:small?{width:320,height:568}:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block',offline:url.protocol==='file:'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const shot=n=>out?p.screenshot({path:path.join(out,n+'.jpg'),quality:94}):null;
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>window.XY_ENTERED&&ready&&cam.place===6);
  for(const port of [0,1]){
   if(!port){
    await p.tap('#captainTag');await p.tap('#guideShore');
   }else {await p.tap('#minimap');await p.tap('#mapStops');}
   const n=await p.evaluate(port=>Ferry.stops[port].length,port);
   assert.equal(await p.locator('[data-wharf]').count(),n);
   await p.locator('[data-wharf="0"]').waitFor({state:'visible'});
   if(out){await p.waitForTimeout(400);await shot('guide'+port)}
   if(!port){
    // Ride up from the pontoon, then back down the central ramp.
    await p.tap('[data-wharf="1"]');await require('./finish-walk.cjs')(p,1);
    await p.tap('#minimap');await p.tap('#mapStops');
    // Feed the same navigation and collision loop as a normal ride.
    await p.tap('[data-wharf="17"]');
    await p.waitForFunction(()=>!dialog.open&&!cam.aboard);
    await p.tap('#navAuto');
    const downhill=await p.evaluate(()=>{
      let top=false,foot=false,samples=0;
      for(let i=0;i<5000&&(Waypoint.planning||FieldDrive.cruise);i++){
        Waypoint.plan(0,0);
        if(FieldDrive.cruise)FieldDrive.step(0,0,.01);
        Waypoint.tick();
        if(cam.z<=152&&cam.z>=138){
          if(Math.abs(cam.x-Laoshan.promenadeX(cam.z))>.24)throw Error('left centre ramp');
          if(cam.z>150)top=true;
          if(cam.z<140&&top)foot=true;
          samples++;
        }
      }
      return top&&foot&&samples>80&&!Waypoint.goal;
    });
    assert(downhill,'did not descend the lake street ramp');
    assert(await p.evaluate(()=>cam.ride?.kind==='bike'&&!cam.ride.approach));
    await p.tap('#tripWalk');
    // Climb in the street's direction, cross the open plaza, descend
    // sideways to the gallery and return through the old town.
    const route=await p.evaluate(()=>{
      let count=0;
      const high=Laoshan.floor(Laoshan.promenadeX(140),140)+3+1.62;
      function go(x,z,flat=false){
        while(Math.hypot(x-cam.x,z-cam.z)>.075){
          const angle=Math.atan2(x-cam.x,cam.z-z)-cam.yaw,y=cam.y;
          const d=World.walk(Math.sin(angle),Math.cos(angle),.04,false);
          if(++count>3000||d<.01||Math.abs(y-cam.y)>.061||flat&&Math.abs(cam.y-high)>.002)
            throw Error('Waterfront path '+[x,z,cam.x,cam.z,cam.y,high]);
        }
      }
      go(Laoshan.promenadeX(138),138);
      go(Laoshan.promenadeX(151),151);
      go(Laoshan.promenadeX(173),173,true);
      go(-78,173,true);go(-50,173,true);
      go(Laoshan.promenadeX(204),204,true);
      go(-32,204);const low=cam.y;
      go(Laoshan.promenadeX(204),204);
      go(Laoshan.promenadeX(225),225,true);
      return [high-low,count];
    });
    assert(Math.abs(route[0]-5.85)<.01);
    console.log('PASS uphill, square, gallery and town',route);
    await p.tap('#minimap');await p.tap('#mapStops');
   }
   for(let i=1;i<=n;i++){
    if(i!==1){await p.tap('#minimap');await p.tap('#mapStops');}
    await p.tap('[data-wharf="'+i%n+'"]');
    await p.waitForFunction(()=>!dialog.open&&!cam.aboard);
    await require('./finish-walk.cjs')(p,i%n);
    await p.waitForTimeout(350);
    // Birds may be landing from their previous perch for a second or two after
    // a guided walk; wait for the local flock to settle instead of sampling
    // one frame at 350 ms (this was timing-sensitive at 文峰塔下).
    await p.waitForFunction(()=>group.filter(b=>Math.hypot(b.x-cam.x,b.z-cam.z)<38).length>0,null,{timeout:6000}).catch(()=>{});
    await p.waitForTimeout(120);
    const status=await p.evaluate(()=>({port:Ferry.port,pos:[cam.x,cam.z],clear:World.clear(cam.x,cam.z),
      nearby:group.filter(b=>Math.hypot(b.x-cam.x,b.z-cam.z)<38).length}));
    console.log(port,i,status);
    assert.equal(status.port,port);assert.ok(status.clear);assert.ok(status.nearby>0,'birds near landing '+i%n);
    if(out){await p.waitForFunction(()=>$('toast').hidden);await shot('area'+port+'-'+i%n)}
    if(port&&await p.evaluate(k=>Ferry.station(k).name==='南船塘',i%n)){
      // Leave the pier, walk through the fishing village and descend
      // through the other alley. Exercise the shore in both directions.
      const trip=await p.evaluate(()=>{
        const pier=Laoshan.southArm.slice(0,5);
        const route=[...pier.slice().reverse(),[-300,-629],[-289,-631],
          [-289,-634],[-284,-634],[-283,-627],[-270,-628],[-254,-633],[-253,-640],
          [-253,-634],[-236,-632],...Laoshan.lanes.at(-3).slice().reverse(),
          ...Laoshan.lanes.at(-2).slice(2,-Laoshan.southArm.length),...pier];
        const y0=cam.y;
        let steps=0,high=y0,low=y0;
        for(const [x,v] of [...route,...route.slice().reverse()]){
          const z=Laoshan.worldZ(v);
          while(Math.hypot(cam.x-x,cam.z-z)>.09){
            const angle=Math.atan2(x-cam.x,cam.z-z)-cam.yaw,y=cam.y;
            const d=World.walk(Math.sin(angle),Math.cos(angle),.04,false);
            if(++steps>6500||d<.01||Math.abs(y-cam.y)>.07)
              throw Error('South beach obstruction '+[x,v,cam.x,cam.z,y,cam.y]);
            high=Math.max(high,cam.y);low=Math.min(low,cam.y);
          }
        }
        return [high-y0,low-y0,Math.abs(cam.y-y0),steps];
      });
      assert(trip[0]>5&&trip[1]<-.2&&trip[2]<.01);
      console.log('PASS south pier, beach and hillside lanes',trip);
    }
    if(port&&await p.evaluate(k=>Ferry.station(k).name==='酒店前广场',i%n)){
      // Walk from the map landing, up the left ramp, through the porte
      // cochere and back down. Only feed steering, never move the camera.
      const result=await p.evaluate(()=>{
        const [x,z]=Laoshan.courtView,c=Math.cos(.235),s=Math.sin(.235);
        let high=cam.y,steps=0;
        function walkTo(r,d){
          const tx=x+r*c-(d-79)*s,tz=z-r*s-(d-79)*c;
          while(Math.hypot(cam.x-tx,cam.z-tz)>.085){
            const yaw=Math.atan2(tx-cam.x,cam.z-tz)-cam.yaw,last=cam.y;
            const moved=World.walk(Math.sin(yaw),Math.cos(yaw),.04,false);
            if(++steps>2000||moved<.01||Math.abs(last-cam.y)>.04)
              throw Error('Hotel drive obstruction '+[r,d,cam.x,cam.z,last,cam.y]);
            high=Math.max(high,cam.y);
          }
        }
        const low=cam.y;
        walkTo(-37.5,74);
        for(const side of [-1,1])for(let j=0;j<=60;j++){
          const a=(side<0?60-j:j)*Math.PI/120;
          walkTo(side*(17+20.5*Math.sin(a)),71-20.5*Math.cos(a));
        }
        walkTo(37.5,74);walkTo(0,79);
        return [high-low,Math.abs(cam.y-low),steps];
      });
      assert(Math.abs(result[0]-4.36)<.01&&result[1]<.01);
      console.log('PASS hotel approach, through arch and return',result);
    }
   }
   // Keep the same scooter for the return. East Bay tests the narrow
   // harbour approach and the hotel tests a long trip over the saddle.
   await p.evaluate(destination=>{
     let bike;
     for(const i of [destination,0]){
       const stop=Ferry.station(i);
       Waypoint.mark(stop);$('navAuto').click();
       let ticks=0;
       while((Waypoint.planning||FieldDrive.cruise)&&++ticks<12000){
         Waypoint.plan(0,0);
         if(FieldDrive.cruise){
           FieldDrive.step(0,0,.06);
           if(!cam.ride||cam.ride.approach||cam.blocked)throw Error('interrupted ride to '+stop.name);
         }
         Waypoint.tick();
       }
       if(!cam.ride||bike&&bike!==cam.ride||Waypoint.goal||Math.hypot(cam.x-stop.x,cam.z-stop.z)>.01)
         throw Error('missed '+stop.name+' '+[cam.x,cam.z]);
       bike=cam.ride;
     }
   },port?16:11);
   console.log('PASS round trip on the same scooter',port?'hotel plaza':'East Bay');
   await p.tap('#tripWalk');
   if(!port){
    await p.tap('#ferryOpen');await p.tap('[data-sail="0"]');
    // Advance the long fixed crossing at simulation time. Only the skipper
    // moves the boat, and the normal control handles disembarkation.
    await p.waitForFunction(()=>cam.aboard&&Ferry.voyage?.speed>0);
    await p.evaluate(()=>{
      for(let i=0;i<12000&&!Ferry.voyage.done;i++)Ferry.step(.05);
      if(!Ferry.voyage.done)throw Error('Crossing did not finish');
    });
    await p.tap('#ferryPause');await p.waitForFunction(()=>!cam.aboard&&Ferry.port===1);
   }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS '+await p.evaluate(()=>Ferry.stops.map(s=>s.length).join(' mainland + '))+' island landings');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
