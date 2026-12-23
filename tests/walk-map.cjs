const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const url=new URL(process.env.TEST_URL||pathToFileURL(path.resolve('旷野之翼.html')));
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [width,height,map] of [[844,390,'shushan'],[320,568,'laoshan'],[390,844,'shushan'],[1280,720,'shushan']]){
   const touch=width<1000,portrait=width<height;
   const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,ignoreHTTPSErrors:true,serviceWorkers:'block'});
   const errors=[];
   p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
   const tap=s=>touch?p.tap(s):p.click(s);
   const shot=async name=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+width+'.jpg'),quality:92})};
   const point=async (sel,id=1)=>{const r=await p.locator(sel).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2,id}};
   url.searchParams.set('map',map);url.searchParams.set('season','summer');
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:120000});
   await p.waitForTimeout(450);
   if(touch)await tap('#minimap');else await p.keyboard.press('n');
   await p.waitForSelector('#walkMap',{timeout:4000});
   assert.equal(await p.evaluate(()=>dialog.open),false);
   await shot('walk');
   const small=await p.locator('#walkChart').evaluate(el=>el.clientWidth);
   await tap('#mapSize');
   assert.ok(await p.locator('#walkChart').evaluate(el=>el.clientWidth)>small);
   await tap('#mapIn');
   assert.equal(await p.isEnabled('#mapOut'),true);
   const start=await p.evaluate(()=>{window.lastFrame=document.getElementById('walkChart').toDataURL();return [cam.x,cam.z,clock]});
   const cdp=await p.context().newCDPSession(p);
   const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   if(touch&&map==='shushan'){
    const centre=await point('#walkChart');
    const fingers=d=>[1,2].map(id=>({...centre,id,x:centre.x+(id===1?-d:d)}));
    const zoom=()=>p.locator('#walkChart').evaluate(el=>+el.dataset.zoom);
    const before=await zoom();
    await send('touchStart',...fingers(24));
    await send('touchMove',...fingers(70));
    await send('touchEnd');
    await p.waitForTimeout(180);
    assert.ok(await zoom()>before*2,'two fingers should zoom the chart');
    for(let i=0;i<7&&await p.isEnabled('#mapIn');i++)await tap('#mapIn');
    assert.equal(await zoom(),10);
    await tap('#mapFollow');
    await shot('zoom');
    assert.ok(await p.evaluate(()=>!Waypoint.goal),'pinch must not drop a pin');
   }
   if(touch){
    const pad=await point('#stick');
    await send('touchStart',pad);
    if(portrait)pad.x+=34;else pad.y-=34;
    await send('touchMove',pad);
    await p.waitForTimeout(250);
    const finger=await point('#walkChart',2);
    await send('touchStart',pad,finger);
    await send('touchMove',pad,{...finger,x:finger.x+34});
    await send('touchEnd',finger);
    assert.ok(await p.evaluate(()=>pad.id!==null&&!document.getElementById('mapFollow').classList.contains('following')));
   }else await p.keyboard.down('w');
   await p.waitForTimeout(650);
   await shot('walking');
   const [x,z,t,changed]=await p.evaluate(()=>[cam.x,cam.z,clock,window.lastFrame!==document.getElementById('walkChart').toDataURL()]);
   if(touch)await send('touchEnd');else await p.keyboard.up('w');
   console.log(width,map,start,[x,z,t,changed]);
   assert.ok(Math.hypot(x-start[0],z-start[1])>.25&&t>start[2]&&changed);
   assert.equal(await p.isVisible('#walkMap'),true);
   await tap('#mapFollow');await tap('#mapOut');await tap('#mapClose');
   assert.equal(await p.isVisible('#walkMap'),false);
   if(touch){
    const pad=await point('#stick'),finger=await point('#minimap',2);
    await send('touchStart',pad);
    if(portrait)pad.x+=32;else pad.y-=32;
    await send('touchMove',pad);
    await send('touchStart',pad,finger);
    await send('touchEnd',finger);
    await p.waitForTimeout(300);
    assert.ok(await p.evaluate(()=>pad.id!==null&&!document.getElementById('walkMap').hidden),'open while moving');
    await send('touchEnd');
   }else await tap('#minimap');
   await tap('#mapStops');
   await p.waitForSelector(map==='shushan'?'#parkPlan':'[data-wharf]',{timeout:3500});
   assert.equal(await p.isVisible('#walkMap'),false);
   assert.deepEqual(errors,[]);
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
