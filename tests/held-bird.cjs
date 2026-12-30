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
      window.busyFrames=[0,0];
      window.bufferSamples=[];
      const save=saveInOrder;
      window.saveInOrder=function(...args){
        const task=save(...args);
        const lcd=$('shotBuffer');
        bufferSamples.push([inFlight,Number(lcd.querySelector('b').textContent),
          Number(lcd.style.getPropertyValue('--free')),lcd.dataset.state]);
        busyFrames[0]=Math.max(busyFrames[0],encoding);
        busyFrames[1]=Math.max(busyFrames[1],inFlight);
        return task;
      };
      const send=Worker.prototype.postMessage;
      Worker.prototype.postMessage=function(msg,...rest){
        if(msg?.frame?.width>1000&&msg.quality)jpegFrames.push([msg.frame.width,msg.frame.height,msg.quality]);
        return send.call(this,msg,...rest);
      };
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
    const lcd=p.locator('#shotBuffer');
    assert.ok(await lcd.isVisible());
    assert.equal(await lcd.getAttribute('data-state'),'ready');
    assert.equal(await lcd.locator('b').textContent(),'15');
    const fingers=[aim];
    if(auto&&touch){
      const r=await p.locator('#shutter').boundingBox();
      const pan={id:2,x:r.x+r.width/2,y:r.y+r.height/2};
      fingers.push(pan);
      await finger('touchStart',...fingers);
      await p.waitForTimeout(400);
      assert.deepEqual(await p.evaluate(()=>[photos.length,CameraPower.left,!!hold]),[3,197,true]);
    }
    // Force the JPEG buffer to be useful, with writes still progressing.
    if(touch&&auto)await p.evaluate(()=>{
      const put=db.put;
      db.put=async photo=>{
        await new Promise(resolve=>setTimeout(resolve,235));
        return put(photo);
      };
    });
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
    assert.deepEqual(await p.evaluate(async()=>{
      const stored=await db.list();
      const recent=photos.filter(o=>o.src);
      return [photos.length,CameraPower.left,photos.filter(o=>o.trigger==='auto').length,
        stored.length,stored.every((o,i)=>o.bird===6&&o.src.length>5000&&o.id===photos[i].id),
        recent.length<=16&&recent.reduce((n,o)=>n+o.src.length,0)<=6*1024*1024,
        new Set(stored.slice(0,5).map(p=>p.series)).size,!!stored[0].series];
    }),[count,200-count,initial,count,true,true,1,true]);
    const [raw,queued]=await p.evaluate(()=>busyFrames);
    assert.ok(raw>0&&raw<=3&&queued<=15);
    if(touch&&auto)assert.ok(queued>3,'slow storage should use the compressed frame buffer');
    assert.deepEqual(await p.evaluate(()=>[encoding,bufferedChars,inFlight,
      photos.every((p,i)=>!i||p.time<photos[i-1].time)]),[0,0,0,true]);
    const samples=await p.evaluate(()=>bufferSamples);
    assert.equal(samples.length,count);
    for(const [pending,free,bars,state] of samples){
      assert.equal(free,15-pending);assert.equal(bars,free);
      assert.equal(state,free?'writing':'full');
    }
    assert.equal(await lcd.getAttribute('data-state'),'ready');
    assert.equal(await lcd.locator('b').textContent(),'15');
    const frames=await p.evaluate(()=>jpegFrames);
    assert.equal(frames.length,count);
    for(const [i,[w,h,q]] of frames.entries()){
      assert.deepEqual([w,h],frames[0].slice(0,2));
      assert.equal(q,i===0||i===initial ? .955 : .89);
    }
    if(!touch)await p.mouse.up({button:'right'});
    if(touch&&auto){
      // Re-open with only the index. The preceding automatic burst and
      // the following manual press must have independent album groups.
      await p.evaluate(async()=>{photos=await db.directory();album()});
      const batch=p.locator('[data-shot]').filter({hasText:'连拍'});
      assert.equal(await batch.count(),2);
      assert.ok((await batch.nth(1).textContent()).includes('连拍 '+initial+' 张'));
      assert.ok((await batch.first().textContent()).includes('连拍 '+(count-initial)+' 张'));
      await batch.first().tap();
      assert.equal(await p.locator('[data-shot]').count(),count-initial);
      await p.locator('[data-shot]').first().tap();
      await p.waitForSelector('#download:enabled');
      assert.ok(await p.evaluate(async()=>$('photoZoom').querySelector('img').src===(await db.original(photos[0].id)).src));
      await p.tap('#continue');
      assert.equal(await p.locator('[data-shot]').count(),count-initial);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS held egret',touch?'touch':'mouse','automatic',initial,'manual',count-initial,'peak raw',raw,'pending',queued);
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const touch of [true,false])for(const auto of [false,true])await exercise(browser,touch,auto)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
