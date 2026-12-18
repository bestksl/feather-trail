// Local Chrome exercises normal motion, in contrast to the reduced-motion catalog checks.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
url.search='?map=shushan&season=summer';
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try{
  for(const [width,height,mobile] of [[1440,900,false],[844,390,true],[390,844,true]]){
   const p=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:{width,height},offline:url.protocol==='file:',reducedMotion:'no-preference'});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST|Shader Error/.test(m.text()))errors.push(m.text().slice(0,180))});
   const click=sel=>mobile?p.tap(sel):p.click(sel);
   const shot=async name=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+width+'.jpg'),quality:94})};
   await p.addInitScript(()=>{
    let seed=10871;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
   });
   await p.goto(url.href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&$('gear').naturalWidth>0&&$('carried').classList.contains('depth'));
   await shot('hand');
   const check=async()=>{
    const [x,y,h]=await p.evaluate(()=>{
     const root=$('carried'),eyepiece=getComputedStyle(root).transformOrigin.split(' ').map(parseFloat);
     return [root.offsetLeft+eyepiece[0]-cam.w/2,(root.offsetTop+eyepiece[1])/cam.h,root.offsetTop/cam.h];
    });
    assert.ok(Math.abs(x)<1&&y>.8&&y<1&&h>.50&&h<.83,[x,y,h].join());
   };
   await check();
   for(const mode of ['evf','dot']){
    if(mode==='dot'){
     await click('#kitBtn');await click('[data-sight=dot]');await click('#kitSave');
     await p.waitForFunction(()=>!dialog.open);
     await p.waitForTimeout(465);
     await shot('install');
     await p.waitForTimeout(730);
     await check();
     assert.ok(await p.evaluate(()=>{
      const style=getComputedStyle($('shoe'));
      return Math.abs(parseFloat(style.height)/parseFloat(style.width)-1.1)<.02&&style.opacity==='1';
     }),'red-dot body must follow the camera scale');
     await shot('mounted');
    }
    if(mobile)await click('#af');else await p.keyboard.down('f');
    await p.waitForTimeout(126);
    await shot('raise-'+mode);
    await p.waitForFunction(()=>hold&&!travel);
    await p.waitForTimeout(130);
    await shot('aim-'+mode);
    if(mobile)await click('#af');else await p.keyboard.up('f');
    await p.waitForFunction(()=>!hold&&!travel);
    await check();
    assert.equal(await p.evaluate(()=>CameraKit.mode),mode);
    assert.equal(await p.evaluate(()=>getComputedStyle($('carried')).opacity),'1');
   }
   // Reverse a partially raised lens twice, then blur while midway.
   const states=await p.evaluate(()=>{
     const states=[];
     const save=()=>states.push([raised,cam.mm]);
     lift('button');animateLift(travel.start+travel.duration*.34);save();
     lower();save();animateLift(travel.start+travel.duration*.47);save();
     lift('button');save();animateLift(travel.start+travel.duration*.64);save();
     releaseAll();save();return states;
   });
   assert.deepEqual(states[0],states[1]);assert.deepEqual(states[2],states[3]);
   assert.ok(states[0][0]>states[2][0]&&states[4][0]>states[2][0]);
   assert.deepEqual(states[5],[0,62]);
   assert.deepEqual(errors,[]);console.log(width,height,'low carry, mount, raise, lower, rapid reversal and focus loss passed');
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
