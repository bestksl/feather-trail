// Pick a legal field perch before lifting the lens. From takeoff onwards
// track the real actor through mouse or orientation input and save real JPEGs.
// Manual fire lasts until release. Automatic fire stops at three on one lock.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
async function run(browser,width,height,touch,site,season,bird,automatic=false){
 const ctx=await browser.newContext({isMobile:touch,hasTouch:touch,viewport:{width,height},deviceScaleFactor:touch?2:1,
  serviceWorkers:'block',offline:url.protocol==='file:',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 try{
  p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST|Shader Error/i.test(m.text()))errors.push(m.text().slice(0,200))});
  await p.addInitScript(()=>{
   let seed=10871;
   window.seedOuting=value=>{seed=value};
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
   Object.defineProperty(window,'DeviceOrientationEvent',{value:{requestPermission:async()=>'granted'}});
   window.orientSample=(alpha,beta)=>dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha,beta,gamma:0}));
  });
  if(touch)await p.addInitScript(()=>{
   localStorage.setItem('xy:body','canon');localStorage.setItem('xy:optic','zoom');
  });
  if(process.env.XY_LETTERS==='1')await p.addInitScript(()=>{
   const key='xy:field-letters-v1';
   if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:1,pin:'pan'}));
  });
  const shot=async label=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'pursuit-'+label+width+(automatic?'-auto':'')+'.jpg'),quality:95,scale:'css'})};
  url.searchParams.set('map',site);url.searchParams.set('season',season);
  // Default to the live mountain, preserving the packaged URL's build ID.
  if(process.env.XY_V4)url.searchParams.set('v','4');
  url.searchParams.set('spot','ring');
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&group.length>0,null,{timeout:60000});
  const v5=await p.evaluate(()=>!!Shushan.v5);
  assert.equal(v5,url.searchParams.get('v')!=='4');
  const tap=s=>touch?p.tap(s):p.click(s);
  if(site==='night')await require('./finish-ride.cjs').visit(p,13,tap);
  else await p.waitForFunction(()=>group.length>=3);
  if(touch){
   await tap('#gyro');
   await p.evaluate(()=>orientSample(0,90));
   assert.equal(await p.getAttribute('#gyro','aria-pressed'),'true');
  }
  if(!touch){
   await tap('#kitBtn');await tap('[data-optic="640"]');await tap('#kitSave');
   await p.waitForFunction(()=>!dialog.open);
  }
  assert.equal(await p.locator('#flyMode').count(),0);
  // The fairy pitta now rotates. A species can also have several members
  // on screen. Follow the resident by its focus key, not the first lookalike.
  const startPoint=await p.evaluate(async id=>{
   await World.preload([id]);
   // Reseed the winter outing after asset loading. The file and HTTP
   // loaders consume different amounts of randomness before the visit.
   if(id===19){seedOuting(19);World.center(cam.place)}
   if(id===18){
    // The north slope has nearby refuges while the gate perch is isolated.
    Object.assign(cam,{x:126,z:-906,y:World.footing(126,-906)+1.62,yaw:0,pitch:0});
    World.project();
    if(!Wildlife.ids().includes(id)&&!Wildlife.exchange(id,null,cam))throw Error('No pitta visitor');
   }
   const a=Wildlife.sample(id,clock);
   for(const r of (id===27?[18,16,20,14]:[12,10,14,16,9,18]))for(let i=0;i<24;i++){
    const x=a.x+r*Math.sin(i*Math.PI/12),z=a.z+r*Math.cos(i*Math.PI/12);
    if(!World.clear(x,z)||!Wildlife.nearby(id,{x,z}))continue;
    Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw:Math.atan2(a.x-x,z-a.z)});
    cam.pitch=Math.atan2(a.y-cam.y,Math.hypot(a.x-x,a.z-z));
    group=World.flock(clock);
    const b=group.find(b=>b.key===id);
    if(b?.visible&&!b.flight&&World.eyeVisible(b,group))return {x,z,id,r};
   }
   throw Error('No clear approach to '+id);
  },bird);
  console.log('view',width,site,startPoint);
  await shot('mode');
  const get=()=>p.evaluate(id=>{
   const b=group.find(o=>o.key===id);
   if(!b?.eye)throw Error("Target left frame "+id+" at "+clock);
   const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*b.eye[1];
   const occluded=lock==null&&b.flight&&b.visible&&!World.peerSight(cam,b)&&
     !World.focusPoint({...b},group,Math.min(1,cam.mm*cam.frame/tele));
   return {x,y,u:(x-cam.w/2)/World.scale(),v:(y-cam.h/2)/World.scale(),lock,flight:b.flight,occluded,
     frames:Pursuit.frames,spent:CameraPower.summary().used,turned,z:cam.mm,speed:Pursuit.slip,range:b.depth,yaw:cam.yaw,s:cam.streak};
  },bird);
  let state=await get();
  const cdp=await ctx.newCDPSession(p);
  const fingers=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  let x=state.x,y=state.y,alpha=0,beta=90;
  if(touch)await tap('#af');
  else{await p.mouse.move(x,y);await p.mouse.down({button:'right'})}
  await p.waitForFunction(id=>lock===id&&!travel,bird,{timeout:4000}).catch(async e=>{
   console.error('aim',await p.evaluate(id=>({lock,acquire,key:hold?.type,cam:[cam.x,cam.y,cam.z,cam.mm,cam.pitch,cam.yaw],clock,
     subjects:group.filter(b=>b.id===id||b.visible).map(b=>[b.key,b.id,b.visible,b.depth,b.cx,b.cy,b.flight,b.stage])}),bird));
   await shot('failed');throw e;
  });
  await shot('wait');
  // Trigger a deterministic flight only in this test. The player must pan.
  let shutter,pressed=false,swung=false,interrupted=false,blocked=false,reacquired=false;
  if(touch){
   const r=await p.locator('#shutter').boundingBox();
   shutter={id:2,x:r.x+r.width/2,y:r.y+r.height/2};
  }
  assert.ok(await p.evaluate(id=>World.launch(group.find(b=>b.key===id),clock),bird));
  await p.waitForFunction(id=>group.find(o=>o.key===id)?.flight,bird);
  // Make a small, deliberate tracking correction while the bird is still
  // in the AF window, including when its first movement is nearly axial.
  if(touch){
    alpha=-1.6;
    await p.evaluate(([a,b])=>orientSample(a,b),[alpha,beta]);
    await p.waitForTimeout(40);
  }
  const start=Date.now();
  while(Date.now()-start<1350){
   state=await get();
   assert.ok(state.flight,'Expected a flying bird');
   if(state.lock!==bird){
    // The night owl can pass behind a trunk on the 5.0 route. Keep
    // panning, verify actual occlusion and never shoot through it.
    if(!v5||!automatic||bird!==27||state.lock!=null||state.spent!==0)
      throw Error('Lost the flying bird '+JSON.stringify(state));
    interrupted=true;
    blocked||=state.occluded;
   }else if(interrupted)reacquired=true;
   if(state.s&&Math.hypot(...state.s)>1)swung=true;
   if(touch){
    alpha-=state.u*27;beta-=state.v*27;
    await p.evaluate(([a,b])=>orientSample(a,b),[alpha,beta]);
   }else{
    x+=(state.x-width/2)*.75;y+=(state.y-height/2)*.75;
    await p.mouse.move(x,y);
   }
   if(!pressed&&Date.now()-start>410&&swung){
    if(automatic)await tap('#autoShot');
    else if(touch)await fingers('touchStart',shutter);
    else await p.mouse.down({button:'left'});
    pressed=true;
   }
   if(pressed&&!automatic&&state.frames>=3)break;
   await p.waitForTimeout(12);
  }
  assert.ok(pressed&&swung,'The player must follow before releasing the shutter');
  if(interrupted){
   assert.ok(blocked&&reacquired,'A lock interruption requires a real obstruction and recovery');
   console.log('PASS owl occlusion, no exposure until reacquisition');
  }
  if(automatic)await tap('#autoShot');
  else if(touch)await fingers('touchEnd');
  else await p.mouse.up({button:'left'});
  if(touch)await tap('#af');else await p.mouse.up({button:'right'});
  await p.waitForFunction(()=>!shooting&&!hold&&!travel);
  await p.waitForTimeout(350);
  const result=await p.evaluate(async()=>{
   const rows=await BirdAlbum.list();
   const shots=await Promise.all(rows.map(async({src,bird,pan,flight,gyro,score,speed,trigger,series,id})=>{
    const img=new Image();img.src=src;await img.decode();
    return {id,bird,pan,flight,gyro,score,speed,trigger,series,bytes:src.length,w:img.naturalWidth,h:img.naturalHeight};
   }));
   return {shots,used:CameraPower.summary().used,distinct:new Set(rows.map(p=>p.src)).size,
     visible:photos.map(p=>p.id),armed:Pursuit.bursting};
  });
  console.log(width,site,JSON.stringify(result));
  const {shots}=result;
  assert.equal(shots.length,3);assert.equal(result.distinct,3);
  assert.deepEqual(result.visible,shots.map(o=>o.id));
  assert.equal(result.used,3);assert.equal(result.armed,false);
  for(const photo of shots){
   assert.equal(photo.bird,bird);assert.ok(photo.pan&&photo.flight&&photo.gyro===touch&&photo.score>0&&photo.bytes>5000);
   assert.equal(photo.speed,'1/80');assert.equal(photo.trigger,automatic?'auto':'manual');
   assert.ok(photo.w>= (touch?1439:1919)&&photo.h>0);
  }
  if(process.env.XY_CAPTURE){
   const src=await p.evaluate(()=>photos.map(p=>p.src));
   src.forEach((s,i)=>fs.writeFileSync(path.join(process.env.XY_CAPTURE,'pursuit-burst'+width+(automatic?'-auto':'')+'-'+i+'.jpg'),Buffer.from(s.split(',')[1],'base64')));
  }
  assert.ok(shots[0].series&&shots.every(o=>o.series===shots[0].series),'One lock must appear as a group of three');
  // After the exposures, turn away from the same flyer at a fixed instant.
  // Off-screen animation may be skipped but listening must retain its
  // position, and turning back must restore the same eye and wing pose.
  if(touch&&bird===19){
    const away=await p.evaluate(id=>{
      const {yaw}=cam,at=clock;
      const before=World.flock(at).find(b=>b.key===id);
      cam.yaw+=Math.PI;
      const back=World.flock(at),off=CallTrail.find(back,before);
      cam.yaw=yaw;
      const again=World.flock(at).find(b=>b.key===id);
      return [before.flight,!!before.rig,off?.visible,!!off?.rig,off?.flight,
        !!off&&off.x===before.x&&off.y===before.y&&off.z===before.z,
        !!again?.rig&&Math.abs(before.eye[0]-again.eye[0])+Math.abs(before.eye[1]-again.eye[1])<1e-6];
    },bird);
    assert.deepEqual(away,[true,true,false,false,true,true,true]);
  }
  await p.reload({waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&photos.length===3,null,{timeout:60000});
  if(process.env.XY_LETTERS==='1'){
   const s=await p.evaluate(()=>JSON.parse(localStorage.getItem(FieldAccount.key('field-letters-v1'))));
   assert.equal(s.pages.length,0);
   for(const id of ['burst','lift','pan']){
    assert.equal(s.receipts[id]?.bird,bird,id);
    assert.ok(shots.some(p=>p.id===s.receipts[id].id));
   }
   console.log('PASS flight, pan and same-burst letters after reload',width,automatic?'auto':'manual');
  }
  await tap('#album');
  assert.equal(await p.locator('[data-shot]').count(),1);
  await tap('[data-shot="0"]');
  assert.equal(await p.locator('[data-shot]').count(),3);
  await tap('[data-shot="0"]');
  assert.match(await p.textContent('#panelMeta'),/飞版摇拍/);
  if(touch)assert.match(await p.textContent('#panelMeta'),/陀螺仪/);
  assert.deepEqual(errors,[]);await p.goto('about:blank');
 }finally{await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 try{
  await run(browser,1366,768,false,'shushan','summer',18);
  await run(browser,844,390,true,'shushan','winter',19);
  await run(browser,320,568,true,'night','summer',27,true);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
