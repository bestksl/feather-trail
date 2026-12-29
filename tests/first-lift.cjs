// Run with python3 tests/loopback.py tests/first-lift.cjs. Never time a
// screenshot, gl.finish or pixel readback in the measured animation.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try{
  for(const [map,version] of [['shushan',5],['night',5],['shushan',4]]){
    url.search=new URLSearchParams({map,v:version,season:'summer'});
    console.log('First lift',map,version);
    await check(browser);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
async function check(browser){
  const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,
    hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
  p.setDefaultTimeout(45000);
  const errors=[];
  p.on('console',m=>{if(m.text().includes('During lift'))console.log(m.text())});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(0,240))});
  await p.addInitScript(()=>{
    let seed=10871;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const calls=window.cost={linkProgram:0,createFramebuffer:0,getImageData:0};
    window.addEventListener('pointerdown',e=>{
      if(window.armed&&e.target.closest('#af')){
        window.armed=false;window.logLift=true;
      }
    },true);
    for(const name of Object.keys(calls)){
      const api=name==='getImageData'?CanvasRenderingContext2D:WebGL2RenderingContext;
      const original=api.prototype[name];
      api.prototype[name]=function(...args){
        if(window.logLift){
          calls[name]++;
          console.warn('During lift',name,new Error().stack?.slice(0,260));
        }
        return original.apply(this,args);
      };
    }
  });
  await p.goto(url.href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&$('carried').classList.contains('depth'));
  await p.evaluate(()=>{
    const draw=World.draw;
    World.draw=function(...args){
      const measure=window.logLift&&hold;
      if(!measure)return draw(...args);
      const t=performance.now();
      const result=draw(...args);
      window.samples.push([t,performance.now()-t,cam.mm,raised]);
      if(!travel)window.logLift=false;
      return result;
    };
  });
  for(const number of [1,2]){
    await p.evaluate(()=>{window.samples=[];window.armed=true});
    await p.tap('#af');
    await p.waitForFunction(()=>!window.logLift&&hold&&!travel);
    const {calls,rows,enabled}=await p.evaluate(()=>({calls:cost,rows:samples,enabled:!$('shutter').disabled}));
    assert.deepEqual(calls,{linkProgram:0,createFramebuffer:0,getImageData:0});
    assert.ok(enabled&&rows.length>=2);
    assert.ok(rows.every(r=>r[3]>.35||r[2]===62));
    assert.ok(rows.every(r=>r[3]<.82||Math.abs(r[2]-800)<.001));
    const gap=Math.max(...rows.slice(1).map((row,i)=>row[0]-rows[i][0]));
    const switchMs=rows.find(row=>row[2]>64)[1];
    console.log('lift',number,'frames',rows.length,'max gap',gap.toFixed(1),'ms, lens draw',switchMs.toFixed(1),'ms',calls);
    await p.tap('#af');
    await p.waitForFunction(()=>!hold&&!travel);
  }
  // Viewport changes after the warm pass (fullscreen, rotation, a mobile
  // browser bar or adaptive preview resolution) must re-warm the lens target
  // right away. Otherwise its texture/framebuffer is recreated on next lift.
  await p.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{})});
  await p.waitForFunction(()=>!document.fullscreenElement);
  await p.setViewportSize({width:844,height:340});
  await p.waitForFunction(()=>cam.w===844&&cam.h===340);
  await p.waitForTimeout(700);
  await p.evaluate(()=>{window.logLift=false;window.cost.linkProgram=window.cost.createFramebuffer=window.cost.getImageData=0;window.armed=true;window.samples=[]});
  await p.tap('#af');
  await p.waitForFunction(()=>hold&&!travel);
  const afterResize=await p.evaluate(()=>({calls:{...window.cost},rows:samples.length}));
  assert.deepEqual(afterResize.calls,{linkProgram:0,createFramebuffer:0,getImageData:0},'first lift after resize allocates');
  assert.ok(afterResize.rows>=2);
  console.log('first lift after resize: no allocation',afterResize.calls);
  await p.tap('#af');
  await p.waitForFunction(()=>!hold&&!travel);
  const mid=await p.evaluate(()=>{
    const before=lastCapture;
    lift('button');animateLift(travel.start+.45*travel.duration);
    shoot();
    const state=[getComputedStyle(document.querySelector('.settings')).opacity,$('shutter').disabled,
      before===lastCapture,!$('flash').classList.contains('active')];
    releaseAll();
    return state;
  });
  // The button accepts a hold, but a mid-lift exposure is still forbidden.
  assert.deepEqual(mid,['0',false,true,true]);
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const down=async selector=>{
    const r=await p.locator(selector).boundingBox();
    await touch('touchStart',{x:r.x+r.width/2,y:r.y+r.height/2,id:1});
  };
  for(const end of ['touchEnd','touchCancel','held']){
    await down('#af');await touch('touchEnd');
    await down('#shutter');
    assert.ok(await p.evaluate(()=>travel&&Pursuit.bursting&&!Pursuit.frames&&!CameraPower.summary().used));
    if(end==='held'){
      await p.waitForFunction(()=>!travel&&Pursuit.frames>=2);
      await touch('touchEnd');
      await p.waitForFunction(()=>!shooting&&photos.length>=2);
    }else{
      await touch(end);
      await p.waitForFunction(()=>!travel);
      assert.equal(await p.evaluate(()=>CameraPower.summary().used),0);
    }
    assert.equal(await p.evaluate(()=>Pursuit.bursting),false);
    await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
  }
  console.log('PASS early touch release, cancellation and held shutter');
  if(url.searchParams.get('v')==='5'){
    // A walk reveals water, rushes and road tiles hidden at the entrance.
    // The first lens frame here must not compile their offscreen variants.
    await p.evaluate(async()=>{
      const {x,z}=Shushan.stations[34];
      Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw:.415,pitch:.021});
      World.project();
      for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);
      window.samples=[];window.cost.linkProgram=0;window.armed=true;
    });
    await p.tap('#af');
    await p.waitForFunction(()=>!window.logLift&&hold&&!travel);
    const shore=await p.evaluate(()=>[samples.length,cost.linkProgram]);
    assert.ok(shore[0]>=2);
    assert.equal(shore[1],0,'first lift by the pond compiled new shaders');
    console.log('PASS first lift by the pond without linking');
  }
  assert.deepEqual(errors,[]);
  await p.close();
}
