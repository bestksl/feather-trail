// Observe the shipped focus UI without steering the camera from the test.
// Occlude just the pupil, then the full bird, using the nearer bird mask.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),path=require('node:path');
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');
url.searchParams.set('map','laoshan');
(async()=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block',offline:url.protocol==='file:'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===6&&!dialog.open);
  const point=await p.evaluate(()=>{
    const b=group.find(o=>o.key===6&&o.visible&&World.eyeVisible(o,group));
    const el=$('reticle');
    window.phases=[];
    new MutationObserver(()=>{
      if(!hold||travel||!['body','refine','eye'].includes(el.dataset.phase))return;
      const w=parseFloat(el.style.width);
      phases.push({phase:el.dataset.phase,w,yaw:cam.yaw,pitch:cam.pitch,subject:acquire});
    }).observe(el,{attributes:true,attributeFilter:['data-phase']});
    return [b.cx,b.cy];
  });
  await p.touchscreen.tap(...point);
  await p.waitForFunction(()=>lock===6&&$('reticle').dataset.phase==='eye');
  const state=await p.evaluate(()=>{
    const b=group.find(o=>o.key===6),[ex,ey]=b.eye;
    const imagePoint=[b.left+b.sw*ex,b.sy+b.sh*ey];
    const error=Math.hypot(reticleBox.x-imagePoint[0],reticleBox.y-imagePoint[1]);
    // The same bird scaled down over the pupil covers it with opaque plumage.
    const fg={...b,depth:b.depth-.1,sw:b.sw*.12,sh:b.sh*.12};
    fg.left=imagePoint[0]-fg.sw*ex;fg.sy=imagePoint[1]-fg.sh*ey;
    const partial={...b},hidden={...b};
    const body=World.focusPoint(partial,[fg,partial])&&partial.bodyFocus;
    const obscured=!World.focusPoint(hidden,[{...b,depth:b.depth-.1},hidden]);
    const returns=World.focusPoint(partial,[partial])&&!partial.bodyFocus;
    const reset=Pursuit.refine({...b,key:'different-bird'},1,.08);
    return {phases,error,body,obscured,returns,reset};
  });
  const {phases,error,body,obscured,returns,reset}=state;
  console.log(state);
  assert.deepEqual(phases.slice(0,3).map(o=>o.phase),['body','refine','eye']);
  assert(phases[0].w>phases[2].w&&error<1);
  assert(phases.every(o=>o.subject===6&&o.yaw===phases[0].yaw&&o.pitch===phases[0].pitch));
  assert(body&&obscured&&returns&&reset===0);
  assert.deepEqual(errors,[]);
  console.log('PASS subject-first AF, eye refinement without steering, body fallback, occlusion and reacquisition');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
