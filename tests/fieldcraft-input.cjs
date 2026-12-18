// CHROME_CHANNEL=chrome node tests/isolated.cjs tests/fieldcraft-input.cjs http://127.0.0.1:60777/
// New browser contexts only. The game receives trusted Chrome sensor events
// and pointer input. No direct camera mutation, website writes or multiplayer.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.equal(url.protocol,'http:');
assert.equal(url.hostname,'127.0.0.1');
assert.ok(url.port&&!url.username&&!url.password);
url.search='?map=shushan&season=summer';

async function phone(browser,width,height){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,
    deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:false});
  const errors=[],rotated=width<height;
  try{
    await ctx.route('**/*',route=>{
      const request=route.request();
      if(request.method()==='GET'&&new URL(request.url()).origin===url.origin)return route.continue();
      errors.push(request.url());return route.abort();
    });
    await ctx.routeWebSocket('**/*',ws=>{errors.push('multiplayer');ws.close()});
    await ctx.addInitScript(()=>{
      Object.defineProperty(DeviceOrientationEvent,'requestPermission',{value:async()=>navigator.userActivation.isActive?'granted':'denied'});
    });
    const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    const wait=f=>page.waitForFunction(f);
    const view=()=>page.evaluate(()=>[cam.yaw*180/Math.PI,cam.pitch*180/Math.PI,cam.y]);
    const settle=async()=>page.waitForFunction(end=>clock>=end,await page.evaluate(()=>clock+.32));
    const pose=async(yaw,pitch,initial=false)=>{
      const data={alpha:(rotated?90:270)-yaw,beta:0,gamma:(rotated?-1:1)*(90+pitch)};
      await cdp.send('DeviceOrientation.setDeviceOrientationOverride',data);
      if(!initial)await page.waitForFunction(d=>window.lastPose&&
        ['alpha','beta','gamma'].every(k=>Math.abs(window.lastPose[k]-d[k])<.15),data);
    };
    const near=async(yaw,pitch,label)=>{
      await settle();
      const [x,y]=await view();
      const d=(x-yaw+540)%360-180;
      assert.ok(Math.hypot(d,y-pitch)<.18,label+' expected '+[yaw,pitch]+' got '+[x,y]);
    };
    const button=async selector=>{
      const r=await page.locator(selector).boundingBox();
      assert.ok(r,selector);
      const point={x:r.x+r.width/2,y:r.y+r.height/2,id:1};
      assert.ok(await page.evaluate(({point,selector})=>document.elementFromPoint(point.x,point.y)?.closest(selector)!=null,{point,selector}),'blocked '+selector);
      return point;
    };
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4,null,{timeout:45000});
    assert.equal(await page.evaluate(()=>turned),rotated);
    assert.ok(await page.isHidden('#gyroRest'));
    await page.tap('#help');
    for(const key of ['off','sensitive','standard']){
      const selector='#gyroGain button[data-gain="'+key+'"]';
      await page.tap(selector);
      assert.equal(await page.getAttribute(selector,'aria-pressed'),'true');
      assert.equal(await page.evaluate(()=>store.get('gyroGain','')),key);
    }
    await page.tap('#close');await wait(()=>!dialog.open);
    const [x,y,h]=await view();
    await page.tap('#crouch');await wait(()=>cam.stance===1);
    const low=(await view())[2];
    assert.ok(Math.abs(h-low-.62)<.001);
    assert.equal(await page.textContent('#crouch'),'起身');
    await touch('touchStart',await button('#turnBack'));
    await wait(()=>$('turnBack').getAttribute('aria-pressed')==='true');
    await near(x+180,y,'manual turn');
    await touch('touchEnd');await near(x,y,'manual return');
    await pose(0,-15,true);await page.tap('#gyro');
    await wait(()=>PanGyro.active&&!$('gyroRest').hidden);
    await page.evaluate(()=>window.addEventListener('deviceorientation',e=>{if(e.isTrusted)window.lastPose=e}));
    await pose(5,-13);await near(x+5,y+2,'small movement');
    const held=await button('#gyroRest');
    await touch('touchStart',held);await wait(()=>$('gyroRest').getAttribute('aria-pressed')==='true');
    await pose(-9,-20);await pose(-21,-28);await near(x+5,y+2,'clutch held');
    await touch('touchEnd');await wait(()=>$('gyroRest').getAttribute('aria-pressed')==='false');
    await pose(-25,-25);await near(x+5,y+2,'clutch release');
    await pose(-20,-23);await near(x+10,y+4,'reframed');
    await touch('touchStart',await button('#turnBack'));
    await wait(()=>$('turnBack').getAttribute('aria-pressed')==='true');
    await pose(-17,-22);await near(x+190,y+4,'turn with gyro');
    await touch('touchEnd');await near(x+10,y+4,'restore after gyro');
    await pose(-16,-21);
    await page.tap('#af');await wait(()=>hold?.type==='button'&&!travel);
    await near(x+10,y+4,'same direction on lift');
    assert.ok(await page.isHidden('#turnBack'));
    await button('#crouch');await button('#gyroRest');
    await pose(-11,-19);await settle();
    const [az,el]=await view(),delta=(az-x-10+540)%360-180;
    assert.ok(delta>1&&delta<5.6&&el>y+4&&el<y+7,'finer steering through EVF');
    await touch('touchStart',await button('#gyroRest'));await pose(0,-15);
    await touch('touchCancel');await pose(5,-20);await near(az,el,'cancelled clutch');
    await page.tap('#crouch');await wait(()=>!cam.stance);
    assert.ok(Math.abs((await view())[2]-h)<.001);
    await page.tap('#af');await wait(()=>!hold&&!travel);
    await near(az,el,'lowering');
    await page.tap('#gyro');await wait(()=>!PanGyro.active&&$('gyroRest').hidden);
    const stick=await button('#stick');
    await touch('touchStart',stick);
    await touch('touchMove',{...stick,x:stick.x+(rotated?11:0),y:stick.y-(rotated?0:11)});
    await wait(()=>$('stick').classList.contains('slow')&&cam.walked>.03);
    assert.ok(await page.evaluate(()=>cam.flushRadius>=2.6&&cam.flushRadius<3.0));
    await touch('touchEnd');await wait(()=>pad.id===null);
    await page.keyboard.press('Control');await wait(()=>cam.stance===1);
    await page.keyboard.press('Control');await wait(()=>cam.stance===0);
    await page.keyboard.down('q');await near(az+180,el,'keyboard turn');
    await page.keyboard.up('q');await near(az,el,'keyboard return');
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height+': quiet steps, crouch, gyro, clutch, turn, EVF and keyboard passed');
  }catch(e){
    if(errors.length)console.error(errors);
    throw e;
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||undefined,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
    await phone(browser,844,390);
    await phone(browser,320,568);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
