// Use the actual camera, silhouettes, AF loop and JPEG store. Advance the scene's
// clock in small steps to follow a visitor without depending on wall-clock speed.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href);
url.searchParams.set('map','woods');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
    for(let scene=0;scene<3;scene++){
      await p.evaluate(async id=>{
        await locationChange(id);
        const visitors=Wildlife.guestLists[id];
        await World.preload(visitors);
        // The synchronous simulation below outruns the real-time GS loader.
        // Enable the visitors once their own images have finished loading.
        Wildlife.invite(visitors);
      },scene);
      await p.mouse.move(683,384);
      await p.mouse.down({button:'right'});
      await p.waitForFunction(()=>hold&&!travel);
      const result=await p.evaluate(async()=>{
        const dt=1/60;
        for(let i=0;i<7000;i++){
          clock+=dt;advance(dt,performance.now());group=World.flock(clock);
          const b=group.find(b=>b.guest);
          if(!b||!b.flight||b.air<.65||Math.abs(b.x)>16){track(dt);continue}
          const dir=World.bearing(b.x,b.y,b.z);
          if(dir.range<5||dir.range>28)continue;
          cam.yaw+=dir.az;cam.pitch+=dir.el;
          for(let k=0;k<3;k++){
            const current=World.flock(clock).find(o=>o.id===b.id),[x,y]=World.sight();
            World.pan(x-current.left-current.eye[0]*current.sw,y-current.sy-current.eye[1]*current.sh);
          }
          group=World.flock(clock);track(dt);
          if(lock===b.id){
            await shoot();
            const photo=photos[0];
            return [photo.place,photo.bird,photo.flight,photo.guest,photo.src.length,
              $('receiptTitle').textContent,$('receiptText').textContent];
          }
        }
      });
      assert.ok(result,'caught a flying visitor');
      assert.equal(result[0],scene);assert.notEqual(Math.floor(result[1]/3),scene);
      assert.ok(result[2]&&result[3]&&result[4]>5000);
      assert.match(result[5],/飞行抓拍/);assert.match(result[6],/过境访客/);
      console.log(scene,result[5],result[6]);
      await p.mouse.up({button:'right'});
      await p.waitForTimeout(450);
    }
    await p.reload({waitUntil:"domcontentloaded",timeout:60000});await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
    assert.equal(await p.evaluate(()=>photos.filter(p=>p.flight&&p.guest).length),3);
    assert.deepEqual(errors,[]);await p.close();
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
