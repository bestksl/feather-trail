// python3 tests/loopback.py tests/gyro-input.cjs
// Chrome provides sensor events and native touch input. Only the permission
// prompt is simulated. The game, camera, focus and album are read-only here.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&!url.username&&!url.password);
url.search='?map=hengpaitou';
async function run(browser,width,height){
  const rotated=width<height,errors=[];
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,isMobile:true,
    hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:false});
  try{
    await ctx.route('**/*',route=>{
      const req=route.request();
      if(req.method()==='GET'&&new URL(req.url()).origin===url.origin)return route.continue();
      errors.push(req.url());return route.abort();
    });
    await ctx.routeWebSocket('**/*',ws=>{errors.push('WebSocket');ws.close()});
    await ctx.addInitScript(()=>{
      localStorage.setItem('xy:body','canon');localStorage.setItem('xy:optic','zoom');
      window.prompts=[];
      Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:async function(){
        window.prompts.push(navigator.userActivation.isActive);
        return window.prompts.length===1?'granted':'denied';
      }});
    });
    const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
    page.setDefaultTimeout(8000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    page.on('console',e=>{if(e.type()==='error'||/GL_INVALID|Shader Error|CONTEXT_LOST/.test(e.text()))errors.push(e.text().slice(0,180))});
    const tap=s=>page.tap(s);
    const wait=fn=>page.waitForFunction(fn);
    const view=()=>page.evaluate(()=>[cam.yaw,cam.pitch].map(v=>v*180/Math.PI));
    const settle=async()=>page.waitForFunction(until=>clock>=until,await page.evaluate(()=>clock+.25));
    // Two landscape grips, using the W3C Z-X'-Y'' Euler parameterisation.
    const orient=async(yaw,pitch,initial=false)=>{
      const pose={alpha:(rotated?90:270)-yaw,beta:pitch>0?-180:0,gamma:(rotated?-1:1)*(90-Math.abs(pitch))};
      await cdp.send('DeviceOrientation.setDeviceOrientationOverride',pose);
      // The CDP command can resolve a few frames before the sensor update.
      if(!initial)await page.waitForFunction(p=>window.sensorSample&&
        Object.keys(p).every(k=>Math.abs(window.sensorSample[k]-p[k])<.15),pose);
    };
    const near=async([x,y],label)=>{
      const [u,v]=await view();
      assert.ok(Math.hypot(x-u,y-v)<.15,label+' expected '+[x,y]+' got '+[u,v]);
    };
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===7&&group.length>=3,null,{timeout:45000});
    assert.equal(await page.evaluate(()=>turned),rotated);
    assert.ok(await page.isVisible('#gyro'));
    assert.deepEqual(await page.evaluate(()=>window.prompts),[]);
    const [x,y]=await view();
    await settle();
    await orient(0,-15,true);
    await tap('#gyro');
    await wait(()=>PanGyro.active&&$('gyro').getAttribute('aria-pressed')==='true');
    await page.evaluate(()=>window.addEventListener('deviceorientation',e=>{
      if(e.isTrusted)window.sensorSample={alpha:e.alpha,beta:e.beta,gamma:e.gamma};
    }));
    assert.deepEqual(await page.evaluate(()=>window.prompts),[true]);
    await near([x,y],'initial pose');
    await orient(6,-11);await settle();
    await near([x+6,y+4],'right and up');
    console.log(width,'gyro on, wide direction passed');
    await tap('#af');await wait(()=>hold?.type==='button'&&!travel);
    const initial=await page.evaluate(()=>cam.mm);
    await tap('#closer');
    assert.equal(await page.evaluate(()=>cam.mm),initial+50);
    const [a,b]=await view();
    await orient(0,-15);await settle();
    const [u,v]=await view();
    assert.ok(a-u>1.6&&a-u<5.2&&b-v>1&&b-v<3.5,'telephoto movement '+[a-u,b-v]);
    await tap('#af');await wait(()=>!hold&&!travel);
    await near([u,v],'lowering preserves pan');
    await settle();
    // Species rotate. Use a visible perched bird and require
    // the same individual to lock and the same species to reach the album.
    const [yaw,pitch,key,id]=await page.evaluate(()=>{
      for(const bird of group.filter(b=>b.visible&&!b.flight).sort((a,b)=>b.sw-a.sw)){
        if(!World.focusPoint(bird,group))continue;
        const x=bird.left+bird.sw*bird.focusAnchor[0];
        const y=bird.sy+bird.sh*bird.focusAnchor[1];
        if(!World.onBird(bird,x,y))continue;
        const [az,el]=World.point(x,y);
        return [World.angle(az-cam.yaw)*180/Math.PI,(el-cam.pitch)*180/Math.PI,bird.key,bird.id];
      }
      throw new Error('Starting bird hidden');
    });
    await orient(yaw,pitch-15);await settle();
    await tap('#af');await page.waitForFunction(k=>lock===k,key);
    await tap('#shutter');await wait(()=>!shooting&&photos.length===1);
    assert.deepEqual(await page.evaluate(async()=>{
      const [photo]=await BirdAlbum.list();
      return [photo.bird,photo.gyro,photo.mm,photo.score>0];
    }),[id,true,initial+50,true]);
    await tap('#af');await wait(()=>!hold&&!travel);
    await orient(0,-15);await settle();
    await near([u,v],'sensor round trip');
    console.log(width,'gyro aim, AF, shutter and album passed');
    await tap('#minimap');await tap('#mapStops');await wait(()=>dialog.open);
    await orient(10,-12);await page.waitForTimeout(70);
    await orient(24,-6);await page.waitForTimeout(70);
    await near([u,v],'pause');
    await tap('#close');await wait(()=>!dialog.open);await settle();
    await near([u,v],'resume');
    await orient(30,-8);await settle();
    await near([u,v],'resume reference');
    await orient(34,-5);await settle();
    await near([u+4,v+3],'resumed movement');
    console.log(width,'telephoto, map pause and resume passed');

    await tap('#gyro');await wait(()=>!PanGyro.active&&$('gyro').getAttribute('aria-pressed')==='false');
    const fixed=await view();
    await orient(10,-17);await settle();
    await near(fixed,'switch off');
    await tap('#gyro');await wait(()=>!PanGyro.pending&&!PanGyro.active);
    assert.deepEqual(await page.evaluate(()=>window.prompts),[true,true]);
    assert.match(await page.textContent('#toast'),/权限/);
    await orient(0,-23);await settle();
    await near(fixed,'permission denied');
    // After denial a single-finger drag must still reach the original canvas.
    const drag=async(type,offset=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:
      type==='touchEnd'?[]:[{id:1,x:width/2+(rotated?0:offset),y:height/2+(rotated?offset:0)}]});
    await drag('touchStart');await drag('touchMove',30);await drag('touchMove',58);await drag('touchEnd');
    await wait(()=>!pointers.size&&!hold);
    assert.ok((await view())[0]>fixed[0]+4,'touch control after denial');
    assert.deepEqual(errors,[]);
    console.log(width,height,'switch off, denial and drag fallback passed');
  }finally{await ctx.close()}
}
(async()=>{
  // Playwright's headless shell can report only a null orientation even
  // with a CDP override. Full Chromium and Chrome deliver the actual angles.
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chromium',headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{for(const profile of [[844,390],[320,568]])await run(browser,...profile)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
