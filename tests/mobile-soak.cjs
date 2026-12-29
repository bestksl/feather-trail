// XY_MS=8500 python3 tests/loopback.py tests/mobile-soak.cjs
// Keep a single WebGL context across map changes and inner/outer screen
// resizes. FPS is observational. Browser APIs cannot reproduce phone thermals.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port);
const inner={width:782,height:718},outer={width:792,height:353};
const ms=Number(process.env.XY_MS||4000);
async function sample(page,aim){
  return page.evaluate(async({ms,aim})=>{
    const start=performance.now(),base=cam.yaw;
    const intervals=[];
    let prev;
    const draw=window.drawField;
    window.drawField=function(now){
      draw(now);
      if(prev!==undefined)intervals.push(now-prev);
      prev=now;
    };
    try{
      while(performance.now()-start<ms){
        await new Promise(requestAnimationFrame);
        cam.yaw=base+(aim?.045:.45)*Math.sin((performance.now()-start)*.003);
        World.project();
      }
      const n=intervals.length,total=intervals.reduce((a,b)=>a+b,0);
      intervals.sort((a,b)=>a-b);
      return {n,fps:+(n*1000/total).toFixed(1),p95:+intervals[Math.floor(n*.95)].toFixed(1),
        over33:intervals.filter(t=>t>33.5).length,scale:FramePace.scale,aim:!!hold,quality:SceneQuality.level};
    }finally{window.drawField=draw;cam.yaw=base;World.project()}
  },{ms,aim});
}
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({viewport:inner,isMobile:true,hasTouch:true,deviceScaleFactor:3});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/CONTEXT_LOST|GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(0,140))});
    await p.addInitScript(()=>{
      localStorage.setItem('xy:quality','high');
      let seed=147;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      window.lost=0;
      document.addEventListener('webglcontextlost',()=>window.lost++,true);
    });
    const session=await p.context().newCDPSession(p);
    url.search='?map=laoshan&season=summer';
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready,null,{timeout:60000});
    for(let round=0;round<3;round++)for(const id of [6,4]){
      if(round||id!==6)await p.evaluate(i=>{
        // The last instanced raycast used to retain an entire old forest
        // through its material, even when GPU counters looked healthy.
        window.retiredForest=cam.place===4?new WeakRef(World.field.scene):null;
        return locationChange(i);
      },id);
      await p.waitForFunction(i=>ready&&cam.place===i,id);
      await p.waitForTimeout(700);
      for(const aim of [false,true]){
        if(aim){await p.tap('#af');await p.waitForFunction(()=>hold&&!travel)}
        const size=(round+Number(aim))%2?outer:inner;
        // The trusted AF tap can put the page in fullscreen. Change the
        // emulated screen, leaving the browser window and lens alone.
        await session.send('Emulation.setDeviceMetricsOverride',{...size,
          screenWidth:size.width,screenHeight:size.height,deviceScaleFactor:3,mobile:true});
        await p.waitForFunction(({width,height})=>cam.w===width&&cam.h===height,size,{timeout:5000});
        const frame=await sample(p,aim);
        assert.equal(frame.quality,'high');
        assert.equal(frame.aim,aim);
        assert.ok(frame.n>0);
        // GC between windows, never in the timed sample. Both figures are
        // browser process counters, not total device or GPU memory.
        await session.send('HeapProfiler.collectGarbage');
        const {usedSize,backingStorageSize}=await session.send('Runtime.getHeapUsage');
        const gl=await p.evaluate(()=>({...World.field.renderer.info.memory,lost:window.lost,
          forestRetained:!!window.retiredForest?.deref()}));
        console.log(JSON.stringify({round,id,...size,...frame,heapMiB:Math.round(usedSize/1048576),
          backingMiB:Math.round(backingStorageSize/1048576),...gl}));
        assert.equal(gl.lost,0);
        assert.equal(gl.forestRetained,false,'Retained a previous forest after switching maps');
        assert.deepEqual(errors,[]);
        if(aim){await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel)}
      }
    }
    console.log('PASS HD observation, viewfinder, viewport changes and map re-entry');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
