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
    // Walk up from the pontoon, then back down the central ramp.
    await p.tap('[data-wharf="1"]');await require('./finish-walk.cjs')(p,1);
    await p.tap('#minimap');await p.tap('#mapStops');
    // Feed the same navigation and collision loop as the normal walk.
    await p.tap('[data-wharf="17"]');
    await p.waitForFunction(()=>!dialog.open&&!cam.aboard);
    await p.tap('#navAuto');
    const downhill=await p.evaluate(()=>{
      let top=false,foot=false,samples=0;
      for(let i=0;i<5000&&Waypoint.walking;i++){
        const [side,back]=Waypoint.steer(.05,0,0)||[0,0];
        World.walk(side,-back,.05,false);Waypoint.tick();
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
   }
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
