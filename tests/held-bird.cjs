// Headless Chromium against an isolated local build. The wharf egret is a
// real subject; never set camera, focus, clock, flight or album state.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');
url.searchParams.set('map','laoshan');
async function exercise(browser,touch,auto){
  const p=await browser.newPage({isMobile:touch,hasTouch:touch,viewport:{width:844,height:390},
    serviceWorkers:'block',deviceScaleFactor:touch?2:1,reducedMotion:'reduce',offline:url.protocol==='file:'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  const cdp=await p.context().newCDPSession(p);
  const finger=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>window.XY_ENTERED&&typeof ready!=='undefined'&&ready&&cam.place===6&&!dialog.open);
    await p.evaluate(()=>{
      const encode=HTMLCanvasElement.prototype.toBlob;
      window.jpegFrames=[];
      HTMLCanvasElement.prototype.toBlob=function(fn,type,quality){
        if(type==='image/jpeg'&&this.width>1000)jpegFrames.push([this.width,this.height,quality]);
        return encode.call(this,fn,type,quality);
      };
    });
    if(auto){
      if(touch)await p.tap('#autoShot');else await p.keyboard.press('t');
      assert.ok(await p.evaluate(()=>AutoShot.active));
    }
    const aim=await p.evaluate(()=>{
      const b=group.find(b=>b.key===6&&b.visible&&World.eyeVisible(b,group));
      return b&&{id:1,x:b.left+b.eye[0]*b.sw,y:b.sy+b.eye[1]*b.sh};
    });
    assert.ok(aim,'expected a small egret at the wharf');
    if(touch)await finger('touchStart',aim);
    else{await p.mouse.move(aim.x,aim.y);await p.mouse.down({button:'right'})}
    await p.waitForFunction(()=>lock===6&&!travel);
    if(auto)await p.waitForFunction(()=>photos.length===3&&!shooting);
    const initial=auto?3:0;
    const fingers=[aim];
    if(auto&&touch){
      const r=await p.locator('#shutter').boundingBox();
      const pan={id:2,x:r.x+r.width/2,y:r.y+r.height/2};
      fingers.push(pan);
      await finger('touchStart',...fingers);
      await p.waitForTimeout(400);
      assert.deepEqual(await p.evaluate(()=>[photos.length,CameraPower.left,!!hold]),[3,197,true]);
    }
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'drive-'+touch+'-'+auto+'.jpg')});
    if(touch){
      const r=await p.locator(auto?'#manualShutter':'#shutter').boundingBox();assert.ok(r);
      const button={x:r.x+r.width/2,y:r.y+r.height/2,id:3};
      await finger('touchStart',...fingers,button);
      await finger('touchMove',...fingers,{...button,x:button.x-r.width*.6});
    }else await p.mouse.down({button:'left'});
    assert.ok(await p.evaluate(n=>Pursuit.bursting&&CameraPower.left<200-n,initial));
    await p.waitForFunction(n=>photos.length>=n+5,initial,{timeout:10000});
    if(touch)await finger('touchEnd');else await p.mouse.up({button:'left'});
    await p.waitForFunction(()=>!shooting&&!Pursuit.bursting);
    const count=await p.evaluate(()=>photos.length);
    await p.waitForTimeout(460);
    assert.deepEqual(await p.evaluate(()=>[photos.length,CameraPower.left,
      photos.filter(o=>o.trigger==='auto').length,photos.every(o=>o.bird===6&&o.src.length>5000)]),
      [count,200-count,initial,true]);
    const frames=await p.evaluate(()=>jpegFrames);
    assert.equal(frames.length,count);
    for(const [i,[w,h,q]] of frames.entries()){
      assert.deepEqual([w,h],frames[0].slice(0,2));
      assert.equal(q,i===0||i===initial ? .955 : .89);
    }
    if(!touch)await p.mouse.up({button:'right'});
    assert.deepEqual(errors,[]);
    console.log('PASS held egret',touch?'touch':'mouse','automatic',initial,'manual',count-initial);
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const touch of [true,false])for(const auto of [false,true])await exercise(browser,touch,auto)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
