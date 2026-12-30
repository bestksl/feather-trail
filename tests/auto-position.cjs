const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=new URL(process.env.TEST_URL||process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
url.search='?map=shushan&v=4&season=summer';
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
 try{
  for(const [width,height] of [[844,390],[320,568],[667,375],[390,844],[720,390],[782,718],[568,320]]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   await p.addInitScript(()=>{
     Object.defineProperty(window,'DeviceOrientationEvent',{value:{requestPermission:async()=>'granted'}});
   });
   const errors=[];p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
   const shot=async key=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,key+width+'.jpg'),quality:94})};
   p.setDefaultTimeout(7500);
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
   await p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:65000});
   await p.waitForTimeout(350);
   assert.equal(await p.locator('#turnBack').count(),0);
   await p.tap('#gyro');
   await p.evaluate(()=>dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha:0,beta:90,gamma:0})));
   await p.waitForFunction(()=>PanGyro.active);
   const yaw=await p.evaluate(()=>cam.yaw);
   await p.keyboard.down('q');await p.waitForTimeout(250);
   assert.equal(await p.evaluate(()=>cam.yaw),yaw);
   await p.keyboard.up('q');
   // Q toggles the viewfinder. Return to walking before measuring the raise button.
   await p.waitForFunction(()=>hold&&!travel);
   await p.keyboard.press('q');
   await p.waitForFunction(()=>!hold&&!travel&&$('af').getBoundingClientRect().width>=87);
   const check=async id=>{
    const r=await p.evaluate(id=>{
     function box(which){
      const rect=$(which).getBoundingClientRect();
      return turned?[rect.top,innerWidth-rect.right,rect.height,rect.width]:[rect.left,rect.top,rect.width,rect.height];
     }
     const [x,y,w,h]=box('autoShot'),[u,v,a,b]=box(id),[gx,,gw]=box('finderSettings');
     const [rx,ry,rw,rh]=box('macroOpen'),[mx,my,mw,mh]=box('packReadout');
     const [lx,ly,lw,lh]=box('af');
     const lowerClear=!mw||ly>=my+mh+3||lx+lw<=mx||my>=ly+lh+3;
     const clear=lowerClear&&(!mw||mx+mw+4<=rx||my>=ry+rh+4)&&(ry+rh+8<=v);
     // Chrome may round a square button's width and height by a few
     // thousandths of a CSS pixel on different layers. Keep the real size
     // bounds while tolerating subpixel layout rounding.
     return [a>=87&&Math.abs(a-b)<=.05&&rw<=48&&rw>=44&&rh>=48&&rx+rw>=cam.w-10&&clear&&x>=u&&y>=v+b+4&&y+h<=cam.h-3&&x+w<=cam.w-4&&(!gw||gx+gw<x),x,y,w,h,u,v,a,b,gx,gw,rx,ry,rw,rh,mx,my,mw,mh,lx,ly,lw,lh];
    },id);
    assert.ok(r[0],JSON.stringify(r));return r.slice(1,5);
   };
   const start=await check('af');await shot('walk');
   await p.tap('#macroOpen');await p.waitForSelector('#kitInventory');await shot('inventory');
   assert.equal(await p.locator('.packRig').count(),2);
   assert.match(await p.innerText('.packInfo'),/400 张/);
   await p.tap('[data-loadout=tele]');
   await p.tap('#af');await p.waitForFunction(()=>hold&&!travel);
   // The touch tap that raises the lens can leave :active/scale transition
   // on the newly revealed shutter under slow synthetic events. Wait for the
   // button to settle before measuring its layout bounds.
   await p.waitForFunction(()=>{
     const el=$('shutter');
     return !el.matches(':active')&&getComputedStyle(el).transform==='none'&&
       !el.getAnimations().some(a=>a.playState==='running');
   });
   const shutter=await check('shutter');
   assert.ok(shutter.every((value,index)=>Math.abs(value-start[index])<=.05),
     'auto shot button moved: '+JSON.stringify([start,shutter]));
   await p.tap('#autoShot');await p.waitForFunction(()=>AutoShot.active);
   const panel=await p.evaluate(()=>{
     const lcd=$('shotBuffer'),r=lcd.getBoundingClientRect();
     const overlaps=el=>{
       const b=el.getBoundingClientRect();
       return b.width&&b.left<r.right&&b.right>r.left&&b.bottom>r.top&&b.top<r.bottom;
     };
     const blockers=['shutter','manualShutter','packReadout','af','stick','autoShot','reticle'];
     return [r.width>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
       getComputedStyle(lcd).pointerEvents,blockers.filter(key=>overlaps($(key)))];
   });
   assert.deepEqual(panel,[true,'none',[]],'finder buffer must clear both shutters and the focus area');
   await shot('finder');
   // Simulate the landscape cutouts or a rotated phone's top/bottom insets.
   // Measure actual hit testing and the readouts under the second shutter.
   const collisions=await p.evaluate(()=>{
     const c=$('camera'),insets=turned?{l:47,r:34,t:0,b:0}:{l:44,r:44,t:0,b:21};
     for(const [side,v] of Object.entries(insets))c.style.setProperty('--safe-'+side,v+'px');
     const ids=['stick','jump','crouch','gyroRest','af','shutter','manualShutter','autoShot',
       'finderSettings','macroOpen','packReadout','shotBuffer','speed','iso','fstop','third',
       'focusState','toast','.zoom','.fvLeft','.fvRight'];
     const failed=[],rects=new Map();
     const lcd=$('shotBuffer'),scale=lcd.querySelector('.bufScale').getBoundingClientRect();
     if(lcd.scrollWidth>lcd.clientWidth+1||(turned?scale.height:scale.width)<30)failed.push(['slot scale','clipped']);
     for(const id of ids){
       const el=id.startsWith('.')?document.querySelector(id):$(id),r=el.getBoundingClientRect();
       if(!r.width||!r.height||r.left<0||r.top<0||r.bottom>innerHeight||r.right>innerWidth)failed.push([id,'bounds']);
       if(el.matches('button')&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))failed.push([id,'blocked']);
       for(const [name,b] of rects){
         if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>.1&&
           Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>.1)failed.push([name,id]);
       }
       rects.set(id,r);
     }
     return failed;
   });
   await shot('safe');assert.deepEqual(collisions,[],'touch controls, meter and card on '+width+' × '+height);
   await p.tap('#autoShot');
   assert.ok(await p.evaluate(()=>!AutoShot.active));
   await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
   await p.evaluate(()=>{for(const side of 'lrtb')$('camera').style.removeProperty('--safe-'+side)});
   if(!process.env.TEST_URL){
    for(let i=1;i<=4;i++){
     const bars=await p.evaluate(()=>{for(let j=0;j<50;j++)CameraPower.spend();return CameraPower.bars});
     assert.equal(bars,4-i);
    }
    await p.tap('#af');await p.waitForFunction(()=>hold&&!travel);
    await shot('empty');await p.tap('#swapBattery');
    await p.waitForFunction(()=>CameraPower.left===200);
    assert.equal(await p.evaluate(()=>CameraPower.summary().card),200);
    await p.evaluate(()=>{for(let j=0;j<200;j++)CameraPower.spend()});
    await shot('spent');
    assert.equal(await p.isVisible('#swapBattery'),false);
    assert.ok(await p.evaluate(()=>!CameraPower.spend()&&!CameraPower.canShoot()));
   }
   assert.deepEqual(errors,[]);
   console.log('PASS auto position, inventory, battery',width,height);await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
