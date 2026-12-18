// Run in a browser with real pointer lock, e.g.
// CHROME_CHANNEL=chrome node tests/isolated.cjs tests/look-scale.cjs
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const base=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(base.protocol==='file:'||base.protocol==='http:'&&base.hostname==='127.0.0.1');
base.search='?map=shushan&season=summer';
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    for(const [width,height,dpr] of [[1280,720,1],[1600,960,2]]){
      const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,serviceWorkers:'block'});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      // Count the browser's real relative motion, including any OS rounding.
      await p.addInitScript(()=>{
        window.travelCounts=[0,0];
        document.addEventListener('mousemove',e=>{
          if(e.isTrusted&&document.pointerLockElement){
            travelCounts[0]+=e.movementX;travelCounts[1]+=e.movementY;
          }
        },true);
      });
      const read=()=>p.evaluate(()=>[...travelCounts,cam.yaw,cam.pitch,cam.mm,World.wide]);
      const wait=fn=>p.waitForFunction(fn,null,{timeout:12000});
      const sweep=async(dx,dy,steps,gain=1)=>{
        const a=await read();
        await p.mouse.move(width/2+dx,height/2+dy,{steps});
        const b=await read(),rad=.08*Math.PI/180*gain*b[5]/b[4];
        assert.ok(Math.abs(b[0]-a[0])>5&&Math.abs(b[1]-a[1])>5);
        assert.ok(Math.abs(b[2]-a[2]-(b[0]-a[0])*rad)<1e-6,'horizontal proportionality');
        assert.ok(Math.abs(b[3]-a[3]+(b[1]-a[1])*rad)<1e-6,'vertical proportionality');
        await p.waitForTimeout(180);
        assert.deepEqual(await read(),b,'no continued movement after stopping');
        return b[4];
      };
      await p.goto(base.href,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>window.XY_ENTERED&&ready);
      await p.mouse.click(width/2,height/2);await wait(()=>rig.free);
      await sweep(120,60,1);await sweep(-60,-30,15);
      await p.mouse.down({button:'right'});await wait(()=>hold&&!travel);
      const mm=await sweep(60,30,4);
      await p.mouse.wheel(0,-185);await p.waitForFunction(m=>cam.mm>m,mm);
      const longer=await sweep(-70,-35,6);
      await p.keyboard.press('Escape');await wait(()=>!rig.free&&!hold&&!travel&&cam.mm===World.wide);
      await p.mouse.up({button:'right'});
      await p.click('#help');
      await p.click('#mouseGain [data-gain="fine"]');
      assert.equal(await p.getAttribute('#mouseGain [data-gain="fine"]','aria-pressed'),'true');
      await p.click('#close');
      await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.XY_ENTERED&&ready);
      await p.click('#help');assert.equal(await p.getAttribute('#mouseGain [aria-pressed=true]','data-gain'),'fine');
      await p.click('#close');await p.mouse.click(width/2,height/2);await wait(()=>rig.free);
      await sweep(120,55,8,.65);
      await p.keyboard.press('b');await wait(()=>dialog.open&&!rig.free);
      assert.deepEqual(errors,[]);
      console.log('PASS mouse',width,height,'DPR',dpr,'wide and',mm,longer,'mm, sensitivity, Esc, panel');
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
