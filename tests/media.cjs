// node tests/isolated.cjs tests/media.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const server=require('../preview/server.cjs').createServer();
async function pinch(p,selector){
  const el=p.locator(selector),box=await el.boundingBox();
  const cx=box.x+box.width/2,cy=box.y+box.height/2;
  const cdp=await p.context().newCDPSession(p);
  const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x:cx+x,y:cy+y,id:id+1}))});
  try{
    await send('touchStart',[[-20,0],[20,0]]);
    for(const d of [28,36,48,62])await send('touchMove',[[-d,0],[d,0]]);
    await send('touchEnd',[]);
    await p.waitForTimeout(100);
    const state=()=>el.locator('img').evaluate(img=>Array.from(new DOMMatrix(getComputedStyle(img).transform).toFloat32Array()));
    const a=await state();assert.ok(a[0]>2.8&&a[0]<3.4,a);
    await send('touchStart',[[0,0]]);
    await send('touchMove',[[25,25]]);
    await send('touchEnd',[]);
    const b=await state();assert.ok(Math.hypot(b[12]-a[12],b[13]-a[13])>10);
    await el.tap();assert.equal(await el.locator('img').evaluate(img=>img.style.transform),'');
  }finally{await cdp.detach()}
}
async function getFile(p,selector){
  const [download]=await Promise.all([p.waitForEvent('download'),p.tap(selector)]);
  return {name:download.suggestedFilename(),data:fs.readFileSync(await download.path())};
}
async function capture(p,name){
  if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+'.jpg'),quality:91,scale:'css'});
}
async function checkVideo(p,selector){
  const {name,data}=await getFile(p,selector);
  assert.match(name,/\.(mp4|webm)$/);assert.ok(data.length>8192&&data.length<=20*1024*1024);
  if(process.env.XY_CAPTURE)fs.writeFileSync(path.join(process.env.XY_CAPTURE,name),data);
  const result=await p.evaluate(async()=>{
    const video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.src=document.querySelector('#clipSave a').href;
    await video.play();
    const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
    c.width=64;c.height=32;
    const snap=()=>{g.drawImage(video,0,0,64,32);return g.getImageData(0,0,64,32).data.filter((_,i)=>i%4===1)};
    const a=snap();await new Promise(r=>setTimeout(r,630));const b=snap();
    const raw=await (await fetch(video.src)).arrayBuffer();
    const context=new AudioContext();
    const audio=await context.decodeAudioData(raw.slice(0));
    const peak=audio.getChannelData(0).reduce((max,s)=>Math.max(max,Math.abs(s)),0);
    await context.close();
    video.pause();
    return {width:video.videoWidth,height:video.videoHeight,time:video.currentTime,bytes:raw.byteLength,peak,
      range:Math.max(...b)-Math.min(...b),difference:b.reduce((sum,v,i)=>sum+Math.abs(v-a[i]),0)};
  });
  console.log(name,result);
  assert.equal(result.bytes,data.length);
  await capture(p,'media-saved'+selector.slice(1));assert.ok(result.time>.25&&result.width>300&&result.width<=1280&&result.height<=720);
  assert.ok(result.range>24&&result.difference>0&&result.peak>0);
  assert.ok(!await p.evaluate(()=>FieldMedia.busy));
  assert.deepEqual((await getFile(p,'#clipSave a')).data,data);
  await p.tap('#clipSave button:last-child');
  assert.ok(!await p.evaluate(()=>FieldMedia.pending));
}
(async()=>{
  const browser=await chromium.launch();
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const errors=[];p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    const url='http://127.0.0.1:'+server.address().port+'/?map=shushan&v=4&season=summer&spot=ring';
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:60000});
    p.setDefaultTimeout(9000);
    await p.evaluate(()=>{hideTips();Atlas.hideNote()});
    await capture(p,'media-field');
    await p.tap('#recordClip');
    assert.match(await p.evaluate(()=>webRefreshBlocker()),/录像/);
    await p.waitForTimeout(800);
    await capture(p,'media-on');
    await p.tap('#af');await p.waitForFunction(()=>hold&&!travel);
    await p.tap('#shutter');await p.waitForFunction(()=>photos.length&&!shooting);
    await p.waitForTimeout(650);
    await capture(p,'media-evf');
    await checkVideo(p,'#finderClip');
    await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
    await p.tap('#album');await p.tap('[data-shot="0"]');
    await p.waitForFunction(()=>$('photoZoom').querySelector('img').naturalWidth>0);
    await capture(p,'media-photo');await pinch(p,'#photoZoom');
    const jpg=await getFile(p,'#download');assert.match(jpg.name,/\.jpg$/);
    assert.deepEqual(jpg.data,Buffer.from(await p.evaluate(()=>photos[0].src.split(',')[1]),'base64'));
    await p.evaluate(()=>document.fullscreenElement&&document.exitFullscreen());
    await p.waitForFunction(()=>!document.fullscreenElement);
    await p.setViewportSize({width:390,height:844});await p.waitForFunction(()=>turned);
    await p.waitForTimeout(300);await pinch(p,'#photoZoom');
    await p.tap('#close');
    // The walking camera can be away from the macro patch after rotation.
    // Start the macro recording leg beside an actual plant on this map.
    await p.evaluate(()=>{
      const point=InsectSites.layout(cam.place)[0];
      cam.x=point.x+1.65;cam.z=point.z-1.35;cam.y=Trail.floor(cam.x,cam.z,cam.place)+1.62;
      World.project();
    });
    await require('./find-insect.cjs')(p);
    await p.keyboard.press('z');
    await p.waitForFunction(()=>Macro.active&&!KitSwap.busy&&$('microAf').className==='locked',null,{timeout:20000});
    await p.tap('#microClip');await p.waitForTimeout(1050);
    await capture(p,'media-macro');
    await p.tap('#microShoot');await p.waitForSelector('#microReceipt');
    await p.waitForTimeout(450);await checkVideo(p,'#microClip');
    await p.tap('#microPhotos');await p.tap('[data-macro-photo="0"]');
    await p.waitForSelector('#macroDownload:enabled');await pinch(p,'#maInspect');
    assert.ok((await getFile(p,'#macroDownload')).data.length>4096);
    await p.tap('#macroClose');
    // Interrupt a recording, mimicking the document going into the background.
    await p.tap('#microClip');await p.waitForTimeout(900);
    await p.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await p.waitForTimeout(300);
    assert.ok(await p.evaluate(()=>FieldMedia.busy&&!FieldMedia.pending));
    const [resumed]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    })]);
    assert.ok(fs.statSync(await resumed.path()).size>1024);
    await p.tap('#clipSave button:last-child');
    await p.evaluate(()=>{window.MediaRecorder=undefined});
    await p.tap('#microClip');
    assert.match(await p.textContent('#clipSave'),/系统录屏/);
    assert.ok(!await p.evaluate(()=>FieldMedia.busy||FieldMedia.pending));
    assert.deepEqual(errors,[]);
    console.log('PASS real field, EVF, macro video/audio and file retry, both JPEG albums, rotated pinch, pan and reset');
  }finally{server.close();await browser.close()}
})();
