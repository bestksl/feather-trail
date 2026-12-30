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
    // Keep the independent sparrow flock off the measured perch for both passes.
    // Resetting the three resident birds alone does not reset that flock.
    await p.addInitScript(s=>{Math.random=()=>(s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296},10871);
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
        group=World.flock(clock);
        // A nearer bird can flush immediately and replace the warning
        // with its departure toast before the first frame is painted.
        const distance=Math.hypot(b.x-cam.x,b.z-cam.z);
        if(group.some(a=>a.visible&&a.id!==0&&Math.hypot(a.x-cam.x,a.z-cam.z)<distance))continue;
        if(group.some(a=>a.id===0&&a.visible))return;
      }
      throw Error('No visible kingfisher at the measured perch');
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
      const scenic=lastCapture>before&&photos[0]?.bird===null&&anyCount()===0;
      await new Promise(r=>setTimeout(r,330));
      const aim=()=>{
        const bird=Wildlife.sample(0,clock);
        cam.pitch=Math.atan2(bird.y-cam.y,Math.hypot(bird.x-cam.x,bird.z-cam.z));
        for(let i=0;i<5;i++){
          group=World.flock(clock);
          const b=group.find(b=>b.id===0&&b.visible);
          if(!b)throw Error('Kingfisher left the measured perch before exposure');
          [cam.yaw,cam.pitch]=World.point(b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh);
        }
        group=World.flock(clock);clearFocus();
        // Leave 40 ms of AF work outstanding, including the current
        // camera body's acquisition speed (the starter body is now Z8).
        track((Handling.focusSeconds(tele)-.04)/(CameraKit.drive.af*Endurance.focus));
      };
      const oldYaw=cam.yaw;
      mouseLook(10,0);const normal=cam.yaw-oldYaw;cam.yaw=oldYaw;
      keys.add('slow');mouseLook(10,0);keys.delete('slow');
      const fine=(cam.yaw-oldYaw)/normal;panDistance=0;
      aim();
      const early=acquire===0&&lock===null;
      const left=CameraPower.left;
      Pursuit.press('key');
      const immediate=CameraPower.left===left-1&&Pursuit.bursting;
      // Even if the camera moves before the JPEG finishes, the recorded
      // exposure must be the bird that was in front of it on keydown.
      cam.pitch=1;group=World.flock(clock);track(0);
      window.dispatchEvent(new Event('blur'));
      const background=!Pursuit.bursting&&!hold;
      return {scenic,early,immediate,background,fine};
    });
    assert.ok(result.scenic&&result.early&&result.immediate&&result.background&&Math.abs(result.fine-.45)<1e-5,JSON.stringify(result));
    await p.waitForFunction(()=>photos.length===2&&!shooting,null,{timeout:6000});
    await p.waitForTimeout(350);
    assert.deepEqual(await p.evaluate(()=>[photos.length,photos[0].bird,photos[0].src.startsWith('data:image/jpeg;base64,')]),[2,0,true]);
    // Species zero is a real kingfisher. Read the original after a reload
    // to catch truthiness checks at either end of the album write.
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&photos.length===2);
    const stored=await p.evaluate(async()=>{
      const photo=await BirdAlbum.original(photos[0].id);
      const img=new Image();img.src=photo.src;await img.decode();
      return {species:photos.map(p=>p.bird),bird:photo.bird,score:photo.score,
        src:photo.src,w:img.naturalWidth,h:img.naturalHeight};
    });
    assert.deepEqual(stored.species,[0,null]);assert.equal(stored.bird,0);
    assert.ok(stored.score>0&&stored.w>=1920&&stored.h>0);
    assert.match(stored.src,/^data:image\/jpeg;base64,/);
    if(process.env.XY_CAPTURE)require('node:fs').writeFileSync(path.join(process.env.XY_CAPTURE,'kingfisher.jpg'),
      Buffer.from(stored.src.split(',')[1],'base64'));
    console.log('PASS kingfisher album original after reload',stored.w,stored.h,stored.score);
    assert.deepEqual(errors,[]);
    console.log('PASS approach warning, Ctrl, fine aim, immediate near-lock shot, blur cancellation, scenic exposure and bird JPEG');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
