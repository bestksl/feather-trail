// Two separate presses while the first JPEG is pending. Observe real shutter
// events, the first exposure's pixels, and the order of the persisted shots.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');
url.searchParams.set('map','laoshan');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,hasTouch:true,isMobile:true,offline:url.protocol==='file:'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===6&&!dialog.open);
  const aim=await p.evaluate(()=>{
    const b=group.find(o=>o.key===6&&o.visible&&World.eyeVisible(o,group));
    return [b.cx,b.cy];
  });
  await p.touchscreen.tap(...aim);
  await p.waitForFunction(()=>lock===6&&$('reticle').dataset.phase==='eye'&&!travel);
  await p.evaluate(()=>{
    const proto=HTMLCanvasElement.prototype,encode=proto.toBlob;
    // Simulate a mobile JPEG encoder that never invokes the first callback.
    proto.toBlob=function(cb,...args){
      if(this.width<1000||args[1]!==.955)return encode.call(this,cb,...args);
      proto.toBlob=encode;
      window.missed=true;
    };
  });
  const tap=()=>p.tap('#shutter');
  await tap();
  assert.deepEqual(await p.evaluate(()=>[window.missed,CameraPower.left,shooting,!!manualGrip]),[true,199,true,false]);
  await tap();
  assert.equal(await p.evaluate(()=>CameraPower.left),198,'second tap must expose before the first JPEG returns');
  await p.waitForFunction(()=>!shooting&&photos.length===2,null,{timeout:6500});
  await tap();
  await p.waitForFunction(()=>!shooting&&photos.length===3,null,{timeout:4500});
  const saved=await p.evaluate(async()=>{
    const list=await db.list();
    return [CameraPower.left,lock,new Set(list.map(o=>o.id)).size,
      list.every((o,i)=>o.bird===6&&o.src.length>5000&&o.thumb.length>100&&(!i||o.time<list[i-1].time)),
      Pursuit.bursting,!!manualGrip];
  });
  assert.deepEqual(saved,[197,6,3,true,false,false]);
  const shape=await p.evaluate(()=>{
    const box=$('reticle');
    const compact=getComputedStyle(box).boxShadow!=='none'&&getComputedStyle(box.firstElementChild).display==='none';
    const probe=box.cloneNode(true);
    probe.className='scenery';
    probe.style.cssText='width:13px;height:13px;transition:none';
    box.after(probe);
    const {width,height}=probe.firstElementChild.getBoundingClientRect();
    probe.remove();
    return [compact,width<=6.5&&height<=6.5];
  });
  assert.deepEqual(shape,[true,true],'eye box and the first frame after AF loss');
  // The IDB commit notification can stall independent of JPEG encoding.
  await p.evaluate(()=>{
    const proto=IDBDatabase.prototype,transaction=proto.transaction;
    proto.transaction=function(...args){
      const tx=transaction.apply(this,args);
      if(args[1]==='readwrite'){
        proto.transaction=transaction;
        tx.addEventListener('complete',e=>{e.stopImmediatePropagation();window.stalled=true},true);
      }
      return tx;
    };
  });
  await tap();
  await p.waitForFunction(()=>window.stalled);
  const r=await p.locator('#shutter').boundingBox();
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[{id:9,x:r.x+r.width/2,y:r.y+r.height/2}]);
  await p.waitForFunction(()=>inFlight===3);
  await p.waitForTimeout(400);
  assert.deepEqual(await p.evaluate(()=>[inFlight,CameraPower.left,Pursuit.bursting]),[3,194,true]);
  await p.waitForFunction(()=>photos.length>=7,null,{timeout:9500});
  await touch('touchEnd',[]);
  const remaining=await p.evaluate(()=>CameraPower.left);
  await p.waitForFunction(()=>!shooting&&!Pursuit.bursting);
  await p.waitForTimeout(400);
  assert.deepEqual(await p.evaluate(()=>[CameraPower.left,photos.length,!!manualGrip,inFlight]),[remaining,200-remaining,false,0]);
  await tap();
  await p.waitForFunction(n=>photos.length===n&&!shooting,201-remaining);
  console.log('PASS stalled IDB completion, bounded drive, resume, release, re-tap and AF corner geometry');
  // Force both durable paths to fail. Keep the current exposure available
  // for export but do not fill RAM for as long as the button is held.
  const initial=await p.evaluate(()=>{
    const put=IDBObjectStore.prototype.put,write=Storage.prototype.setItem;
    const full=()=>{throw new DOMException('Test storage full','QuotaExceededError')};
    IDBObjectStore.prototype.put=function(v,k){
      return String(k).startsWith('p:')?full():put.call(this,v,k);
    };
    Storage.prototype.setItem=function(k,v){
      return String(k).includes(':p:')?full():write.call(this,k,v);
    };
    window.restoreWrites=()=>{IDBObjectStore.prototype.put=put;Storage.prototype.setItem=write};
    return photos.length;
  });
  await touch('touchStart',[{id:10,x:r.x+r.width/2,y:r.y+r.height/2}]);
  await p.waitForFunction(n=>photos.length>n&&!shooting&&!Pursuit.bursting,initial,{timeout:5000});
  const stopped=await p.evaluate(()=>photos.length);
  assert.ok(stopped<=initial+3);
  await p.waitForTimeout(600);
  assert.deepEqual(await p.evaluate(()=>[photos.length,CameraPower.left,photos[0].src.startsWith('data:image/jpeg'),$('receiptTitle').textContent.includes('存储不足')]),
    [stopped,200-stopped,true,true]);
  await touch('touchEnd',[]);
  await p.evaluate(()=>window.restoreWrites());
  await tap();
  await p.waitForFunction(n=>photos.length===n+1&&!shooting,stopped);
  assert.ok(await p.evaluate(()=>!$('receiptTitle').textContent.includes('存储不足')));
  console.log('PASS storage full stops a held press, keeps exportable JPEGs and recovers');
  assert.deepEqual(errors,[]);
  console.log('PASS mobile eye AF, missing first JPEG callback, immediate re-tap and third shot',saved);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
