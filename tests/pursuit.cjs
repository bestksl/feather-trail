// Local game only. Start on the trail and follow naturally moving eyes with
// mouse or simulated phone orientation. No camera, clock or flock overrides.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
async function run(browser,width,height,touch,site,season,bird){
 const ctx=await browser.newContext({isMobile:touch,hasTouch:touch,viewport:{width,height},deviceScaleFactor:touch?2:1,
  serviceWorkers:'block',offline:url.protocol==='file:',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 try{
  p.setDefaultTimeout(8000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST|Shader Error/i.test(m.text()))errors.push(m.text().slice(0,200))});
  await p.addInitScript(()=>{
   let seed=10871;
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
   Object.defineProperty(window,'DeviceOrientationEvent',{value:{requestPermission:async()=>'granted'}});
   window.orientSample=(alpha,beta)=>dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha,beta,gamma:0}));
  });
  const shot=async label=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'pursuit-'+label+width+'.jpg'),quality:95,scale:'css'})};
  url.searchParams.set('map',site);url.searchParams.set('season',season);
  url.searchParams.set('spot','ring');
  await p.goto(url.href);await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&group.length>0);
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
  await shot('mode');
  const get=()=>p.evaluate(id=>{
   const b=group.find(o=>o.id===id);
   const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*b.eye[1];
   return {x,y,u:(x-cam.w/2)/World.scale(),v:(y-cam.h/2)/World.scale(),lock,flight:b.flight,
     turned,z:cam.mm,speed:Pursuit.slip,range:b.depth,yaw:cam.yaw,s:cam.streak};
  },bird);
  let state=await get();
  const cdp=await ctx.newCDPSession(p);
  const fingers=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const finger={id:1,x:state.turned?width-state.y:state.x,y:state.turned?state.x:state.y};
  let x=state.x,y=state.y,alpha=0,beta=90;
  if(touch)await fingers('touchStart',finger);
  else{await p.mouse.move(x,y);await p.mouse.down({button:'right'})}
  await p.waitForFunction(id=>lock===id&&!travel,bird);
  await shot('wait');
  // Trigger a deterministic flight only in this test. The player must pan.
  let shutter,pressed=false,swung=false;
  if(touch){
   const r=await p.locator('#shutter').boundingBox();
   shutter={id:2,x:r.x+r.width/2,y:r.y+r.height/2};
  }
  assert.ok(await p.evaluate(id=>World.launch(group.find(b=>b.id===id),clock),bird));
  await p.waitForFunction(id=>group.find(o=>o.id===id).flight,bird);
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
   if(!state.flight||state.lock!==bird)throw Error('Lost the flying bird '+JSON.stringify(state));
   if(state.s&&Math.hypot(...state.s)>1)swung=true;
   if(touch){
    alpha-=state.u*27;beta-=state.v*27;
    await p.evaluate(([a,b])=>orientSample(a,b),[alpha,beta]);
   }else{
    x+=(state.x-width/2)*.75;y+=(state.y-height/2)*.75;
    await p.mouse.move(x,y);
   }
   if(!pressed&&Date.now()-start>535){
    await shot('track');
    if(touch)await fingers('touchStart',finger,shutter);
    else await p.mouse.down({button:'left'});
    pressed=true;
   }
   await p.waitForTimeout(24);
  }
  assert.ok(pressed&&swung);
  if(touch)await fingers('touchEnd');
  else{await p.mouse.up({button:'left'});await p.mouse.up({button:'right'})}
  await p.waitForFunction(()=>!shooting&&!hold&&!travel);
  const result=await p.evaluate(()=>photos.map(({src,bird,pan,flight,gyro,score,speed})=>({bird,pan,flight,gyro,score,speed,bytes:src.length})));
  console.log(width,site,result);
  assert.equal(result.length,3);
  for(const photo of result){
   assert.equal(photo.bird,bird);assert.ok(photo.pan&&photo.flight&&photo.gyro===touch&&photo.score>0&&photo.bytes>5000);
   assert.equal(photo.speed,'1/80');
  }
  if(process.env.XY_CAPTURE){
   const src=await p.evaluate(()=>photos.map(p=>p.src));
   src.forEach((s,i)=>fs.writeFileSync(path.join(process.env.XY_CAPTURE,'pursuit-burst'+width+'-'+i+'.jpg'),Buffer.from(s.split(',')[1],'base64')));
  }
  await tap('#album');await tap('[data-shot="0"]');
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
  await run(browser,320,568,true,'night','summer',27);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
