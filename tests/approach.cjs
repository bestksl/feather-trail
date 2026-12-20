// Use the same real woodland perch for each pass. Run via tests/isolated.cjs.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');
url.search='?map=woods';
(async()=>{
  const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await browser.newPage({viewport:{width:1120,height:630},offline:url.protocol==='file:',reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
      const requestFrame=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=cb=>requestFrame(now=>{
        if(now<(window.testResumeFramesAt||0))requestAnimationFrame(cb);
        else cb(now);
      });
    });
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&TrailGS.active&&group.length>=6);
    const reset=()=>p.evaluate(()=>{
      releaseAll();World.home();hideTips();dismissReceipt();
      lastWarning=lastFlush=-Infinity;
      for(let i=0;i<150;i++){
        Wildlife.reset(0,true);
        const b=Wildlife.sample(0,0);
        if(b.x!==GROVE.perches[1][0])continue;
        cam.yaw=Math.atan2(b.x-cam.x,cam.z-b.z);
        group=World.flock(clock);return;
      }
      throw Error('Failed to find near perch');
    });
    const shot=name=>process.env.XY_CAPTURE&&p.screenshot({path:path.join(process.env.XY_CAPTURE,name+'.jpg'),quality:93});
    // The closest perch starts inside the new full-stride radius.
    // Use the next perch to observe both the warning and the departure.
    const distances=[];
    for(const low of [false,true]){
      await reset();
      if(low){
        await p.keyboard.press('Control');
        await p.waitForFunction(()=>cam.stance===1);
        assert.match(await p.textContent('#toast'),/惊飞距离减半/);
      }
      await p.keyboard.down('w');
      if(!low){
        await p.waitForFunction(()=>!$('toast').hidden&&$('toast').textContent.includes('再近会惊飞'));
        await p.keyboard.up('w');
        await shot('approach');
        await p.keyboard.down('w');
      }else{
        await p.waitForFunction(()=>cam.walked>3);
        assert.equal(await p.evaluate(()=>Wildlife.sample(0,clock).mode),'rest');
      }
      const d=await p.waitForFunction(()=>{
        if(Wildlife.sample(0,clock).mode!=='flight')return false;
        const [x,,z]=GROVE.perches[1];
        return Math.hypot(cam.x-x,cam.z-z);
      },null,{timeout:9000});
      await p.keyboard.up('w');
      distances.push(await d.jsonValue());
      await shot(low?'low-flight':'flight');
    }
    console.log('Woodland approach, standing and crouched (m)',distances);
    assert.ok(Math.abs(distances[0]-6.13)<.21&&Math.abs(distances[1]-3.065)<.14);
    await reset();
    const result=await p.evaluate(async()=>{
      lift('button');if(travel)animateLift(travel.start+travel.duration+1);
      cam.pitch=1;group=World.flock(clock);
      const before=lastCapture;
      await shoot();
      const scenic=lastCapture>before&&photos[0]?.bird===null&&!pendingShot&&anyCount()===0;
      await new Promise(r=>setTimeout(r,330));
      const aim=()=>{
        cam.pitch=0;
        for(let i=0;i<5;i++){
          group=World.flock(clock);
          const b=group.find(b=>b.id===0);
          [cam.yaw,cam.pitch]=World.point(b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh);
        }
        group=World.flock(clock);clearFocus();track(Handling.focusSeconds(tele)-.04);
      };
      const oldYaw=cam.yaw;
      mouseLook(10,0);const normal=cam.yaw-oldYaw;cam.yaw=oldYaw;
      keys.add('slow');mouseLook(10,0);keys.delete('slow');
      const fine=(cam.yaw-oldYaw)/normal;panDistance=0;
      aim();await shoot();const early=pendingShot?.key===0;
      lower(true);
      const cancelled=pendingShot===null;
      lift('button');if(travel)animateLift(travel.start+travel.duration+1);
      aim();await shoot();
      cam.pitch=1;group=World.flock(clock);track(0);
      const lost=pendingShot===null;
      aim();await shoot();window.dispatchEvent(new Event('blur'));
      const background=pendingShot===null&&!hold;
      lift('button');if(travel)animateLift(travel.start+travel.duration+1);
      aim();await shoot();
      const queued=pendingShot?.key===0;
      window.testResumeFramesAt=performance.now()+2100;
      return {scenic,early,cancelled,lost,background,queued,fine};
    });
    assert.ok(result.scenic&&result.early&&result.cancelled&&result.lost&&result.background&&result.queued&&Math.abs(result.fine-.45)<1e-5,JSON.stringify(result));
    await p.waitForFunction(()=>photos.length===2&&!shooting,null,{timeout:6000});
    await p.waitForTimeout(350);
    assert.deepEqual(await p.evaluate(()=>[photos.length,photos[0].bird,photos[0].src.startsWith('data:image/jpeg;base64,')]),[2,0,true]);
    assert.deepEqual(errors,[]);
    console.log('PASS approach warning, Ctrl, fine aim, early tap, cancel, scenic exposure and bird JPEG');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
