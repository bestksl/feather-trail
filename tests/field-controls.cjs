const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=process.env.TEST_URL||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href;
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
 try{
 for(const [width,height] of [[844,390],[320,568]]){
  const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.setDefaultTimeout(9000);
  const snap=async key=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,key+width+'.jpg'),quality:91})};
  const tap=s=>p.tap(s),wait=f=>p.waitForFunction(f,null,{timeout:70000});
  await p.goto(url,{timeout:120000,waitUntil:'domcontentloaded'});
  await wait(()=>document.querySelector('#hostRace:enabled'));
  await snap('map');
  await tap('#hostRace');await snap('host');
  await p.selectOption('#partyTime','60');
  await tap('#startGame');await wait(()=>ready&&BirdRace.running);
  assert.equal(await p.evaluate(()=>BirdRace.stats().seconds),60);
  await tap('#raceBadge');await tap('#raceOther');await tap('#raceOther');
  assert.equal(await p.isVisible('#raceBadge'),false);
  await snap('field');
  const cdp=await p.context().newCDPSession(p);
  const point=async sel=>{const r=await p.locator(sel).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2,id:1}};
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const origin=await point('#stick'),jump=await point('#jump'),crouch=await point('#crouch');
  assert.ok(width>height?Math.abs(jump.x-origin.x)<2&&jump.y<origin.y&&crouch.x<origin.x&&crouch.y>origin.y:
    Math.abs(jump.y-origin.y)<2&&jump.x>origin.x&&crouch.y<origin.y&&crouch.x<origin.x);
  const stickWidth=(await p.locator('#stick').boundingBox()).width;
  const keyWidth=(await p.locator('#jump').boundingBox()).width;
  assert.ok(keyWidth>=44&&keyWidth<=52);
  assert.equal((await p.locator('#crouch').boundingBox()).width,keyWidth);
  assert.ok(Math.hypot(jump.x-origin.x,jump.y-origin.y)-stickWidth*.55-keyWidth/2>1);
  const base=await p.evaluate(()=>cam.y);
  await tap('#jump');await p.waitForFunction(y=>cam.y>y+.18,base);
  assert.ok(await p.isVisible('#jump.airborne'));
  await p.waitForFunction(()=>cam.jumpTime===0);
  assert.equal(await p.isVisible('#jump.airborne'),false);
  const forward=t=>({...origin,x:origin.x+(width<height?t:0),y:origin.y-(width>height?t:0)});
  await touch('touchStart',origin);await touch('touchMove',forward(stickWidth*.49));
  await p.waitForTimeout(160);
  const start=await p.evaluate(()=>{if(cam.jumpTime)throw Error('walk triggered jump');return [cam.x,cam.z,cam.yaw]});
  await touch('touchMove',forward(stickWidth*.59));
  await p.waitForFunction(()=>$('jump').classList.contains('primed'));
  const remaining=await p.locator('.jumpMeter').evaluate(el=>parseFloat(getComputedStyle(el).strokeDashoffset));
  assert.ok(remaining>0&&remaining<100);
  await touch('touchMove',forward(stickWidth*.78));
  await p.waitForFunction(([x,z,yaw])=>cam.jumpTime>0&&(cam.x-x)*Math.sin(yaw)-(cam.z-z)*Math.cos(yaw)>.04,start,{timeout:3000});
  await snap('jump');await p.waitForFunction(()=>!cam.jumpTime);
  await touch('touchMove',forward(stickWidth*.82));assert.equal(await p.evaluate(()=>cam.jumpTime),0);
  await touch('touchMove',forward(stickWidth*.32));await touch('touchMove',forward(stickWidth*.8));
  await p.waitForFunction(()=>cam.jumpTime>0);await touch('touchEnd');await p.waitForFunction(()=>!cam.jumpTime);
  await p.keyboard.press('r');
  await require('./finish-ride.cjs').visit(p,0,tap);
  await tap('#crouch');await p.waitForFunction(()=>cam.crouched);
  assert.equal(await p.innerText('#crouch[aria-pressed=true]'),'起身');
  assert.notEqual(await p.locator('#crouch').evaluate(el=>getComputedStyle(el).backgroundImage),
    await p.locator('#jump').evaluate(el=>getComputedStyle(el).backgroundImage));
  await tap('#crouch');
  assert.equal(await p.innerText('#crouch[aria-pressed=false]'),'下蹲');
  if(!process.env.TEST_URL){
   await p.evaluate(()=>{
     audio.stop();$('callHint').hidden=true;
     const b=selectSong();
     environmentalSound('song',b.id,b.x,b.y,b.z,b.key);
   });
   await p.waitForSelector('#callHint');
   await snap('call');
   assert.match(await p.getAttribute('#lockSong','aria-label'),/鸣叫.*米/);
   assert.equal(await p.evaluate(()=>getComputedStyle($('callHint')).pointerEvents),'none');
   await tap('#lockSong');await p.waitForFunction(()=>CallTrail.label==='停止');
   await tap('#listen');await p.waitForFunction(()=>CallTrail.label==='听声');
  }
  await tap('#autoShot');
  await touch('touchStart',await point('#macroOpen'));
  await p.waitForSelector('[data-loadout=thermal]');
  const choice=await point('[data-loadout=thermal]');
  await touch('touchMove',choice);await touch('touchEnd');
  await p.waitForFunction(()=>cam.thermal&&!KitSwap.busy);
  await tap('#af');await p.waitForFunction(()=>hold&&!travel&&!cam.thermal);
  const pan=await point('#shutter');
  const view=()=>p.evaluate(()=>[cam.yaw,cam.pitch]);
  const prev=await view();
  await touch('touchStart',pan);await touch('touchMove',{...pan,x:pan.x+15,y:pan.y+(width>height?-15:15)});
  await p.waitForTimeout(230);const a=await view();
  await snap('joystick');await p.waitForTimeout(220);
  const c=await view();
  assert.ok(a[0]>prev[0]&&a[1]>prev[1]&&c[0]>a[0]&&c[1]>a[1],JSON.stringify([prev,a,c]));
  await touch('touchEnd');await p.waitForFunction(()=>shutterGrip===null);
  await p.waitForTimeout(100);const still=await view();
  await p.waitForTimeout(190);
  const released=await view();
  // Ignore floating-point roundoff while requiring the camera to stay still.
  assert.ok(released.every((angle,i)=>Math.abs(angle-still[i])<=4*Number.EPSILON),
    'camera drift after releasing the joystick: '+JSON.stringify([still,released]));
  await tap('#af');await p.waitForFunction(()=>!hold&&!travel&&cam.thermal);
  await snap('restored');await tap('#macroOpen');await tap('[data-loadout=tele]');
  await p.waitForFunction(()=>!cam.thermal&&!KitSwap.busy);
  if(!process.env.TEST_URL){
   // The expanded mountain parks on either shoulder, depending on the trail.
   const {parked,x,z,big}=await p.evaluate(()=>({
     parked:JSON.parse(store.get(Shushan.big?'dashuBike':'shushanBike','null')),x:cam.x,z:cam.z,big:Shushan.big
   }));
   assert.ok(parked&&(big?parked.layout===3:parked.z>z)&&Math.abs(Math.hypot(parked.x-x,parked.z-z)-1.83)<.01,
     'Map ride must leave the e-bike at the selected stop '+JSON.stringify({parked,x,z}));
   await p.waitForSelector('#rideBike');await snap('bike');
   await tap('#rideBike');await p.waitForFunction(()=>cam.ride?.kind==='bike');
  }
  assert.deepEqual(errors,[]);console.log('PASS field controls',width,height);await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
