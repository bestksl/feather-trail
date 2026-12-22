// node tests/isolated.cjs tests/fishing-browser.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('https://wild.test/**',r=>{
      const file=new URL(r.request().url()).pathname;
      return file==='/api/me'?r.fulfill({json:{enabled:false}}):r.fulfill({path:path.join('web',file==='/'?'index.html':file)});
    });
    await p.goto('https://wild.test/?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4,null,{timeout:90000});
    const result=await p.evaluate(async()=>{
      FramePace.frame=()=>false;
      lower(true);Pursuit.reset();clearFocus();hideTips();
      const x=-20,z=82,y=Shushan.floor(x,z)+1.62;
      Object.assign(cam,{x,z,y,yaw:Math.atan2(3.2,-10),pitch:Math.atan2(.75-y,10.5),sway:0,bob:0,mm:70});
      const seen=[];
      for(const t of [1,8.03,8.2,8.39,8.7,9.5]){
        const g=World.flock(t),b=g.find(b=>b.angler&&b.id===0);
        World.draw(t,g,null);
        seen.push(b?[b.stage,World.eyeVisible(b,g),b.fish>0,World.focusPoint(b,g)]:null);
      }
      const snap=World.expose(8.39,'lake-angler-0',70,true,(b,g)=>({...evaluateShot(b,g),id:b.id,stage:b.stage}),true);
      return {seen,id:snap?.id,stage:snap?.stage,score:snap?.score,encoded:!!(await snap?.image)?.src};
    });
    console.log(JSON.stringify({result,errors}));
    assert.deepEqual(errors,[]);
    assert.equal(result.seen[2],null);
    // The reeds may cover the eye at entry. The body must still be
    // available to AF, and the eye reacquired as the bird emerges.
    assert.ok(result.seen.every((a,i)=>i===2||a?.[3]));
    assert.ok(result.seen[3][1]&&result.seen[3][2]);
    assert.equal(result.id,0);
    assert.equal(result.stage,'叼鱼出水');
    assert.ok(Number.isFinite(result.score)&&result.encoded);
  }finally{await browser.close()}
})();
