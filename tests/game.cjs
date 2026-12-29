// node tests/game.cjs [旷野之翼.html] or python3 tests/loopback.py tests/game.cjs
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const source=process.argv[2]||path.join(__dirname,'../旷野之翼.html');
const url=/^(https?|file):/i.test(source)?source:pathToFileURL(path.resolve(source)).href;
const endpoint=new URL(url);
assert.ok(endpoint.protocol==='file:'||endpoint.protocol==='http:'&&endpoint.hostname==='127.0.0.1');
const output=process.env.XY_CAPTURE;
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try{
  for(const [width,height] of [[1366,768],[844,390]]){
   const mobile=width===844;
   if(process.env.XY_WIDTH&&+process.env.XY_WIDTH!==width)continue;
   const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,reducedMotion:'reduce'});
   // Keep the first target away from an edge for the hold/blur regression.
   // Other random layouts are covered separately in motion.cjs and wildlife.cjs.
   await page.addInitScript(()=>{
     let seed=10871;
     Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
   });
   const errors=[];
   page.on('pageerror',err=>errors.push(err.stack));
   page.on('console',m=>m.type()==='error' && errors.push(m.text()));
   page.setDefaultTimeout(15000);
   const wait=async s=>page.locator(s).first().waitFor();
   const click=async s=>page.locator(s).first().click();
   const snap=async n=>{if(output)await page.screenshot({path:path.join(output,'test'+width+'-'+n+'.png')})};
   const wide=async()=>page.waitForFunction(()=>!travel&&!document.querySelector('#camera.aiming,#focusState.locked'));
   const aimed=async()=>page.waitForFunction(()=>!!document.querySelector('#camera.aiming'));
   const locked=async i=>page.waitForFunction(i=>!!document.querySelector('#camera.aiming #focusState.locked')&&lock===i,i,{timeout:4500});
   const scene=async i=>page.waitForFunction(i=>typeof group!=='undefined'&&group.some(b=>b.id===i)&&
     document.querySelector('#loading').hidden&&!document.querySelector('dialog[open]'),i);
   const view=()=>page.evaluate(()=>[World.cam.x,World.cam.z,World.cam.mm,World.cam.yaw,World.cam.pitch]);
   const bird=async i=>page.evaluate(i=>{
     const b=group.find(b=>b.id===i);
     return {x:b.left+b.sw*b.eye[0],y:b.sy+b.sh*b.eye[1]};
   },i);
   // Give a known bird a reproducible starting position. Focus and releases use browser input.
   const pan=async (i,x=width/2,y=height/2)=>{
     await page.evaluate(({i,x,y})=>{
       const initial=group.find(b=>b.id===i);
       // Search for a reachable, unoccluded observation point around this perch.
       const {x:bx,y:by,z:bz}=initial;
       for(const d of [6.7,5,8,3.2,10])for(let n=0;n<64;n++){
         const a=n*Math.PI/32;
         const px=bx+Math.sin(a)*d,pz=bz+Math.cos(a)*d;
         if(!World.clear(px,pz))continue;
         // Do not scare the next subject away while positioning this shot.
         if(group.some(o=>Math.hypot(o.x-px,o.z-pz)<1.85))continue;
         cam.x=px;cam.z=pz;cam.y=1.62+Trail.floor(px,pz,cam.place);
         cam.yaw=Math.atan2(bx-px,pz-bz);cam.pitch=Math.atan2(by-cam.y,d);
         for(let j=0;j<4;j++){
           group=World.flock(clock);
           const b=group.find(b=>b.id===i);
           World.pan(x-b.left-b.sw*b.eye[0],y-b.sy-b.sh*b.eye[1]);
         }
         group=World.flock(clock);
         const subject=subjectAt(x,y);
         if(subject?.key===i&&World.eyeVisible(subject,group))return;
       }
       throw new Error('no clear view of '+i);
     },{i,x,y});
     await page.waitForTimeout(100);
   };
   const right={button:'right'},left={button:'left'};
   const cdp=mobile?await page.context().newCDPSession(page):null;
   const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   const center=async (selector,id)=>{
     const box=await page.locator(selector).boundingBox();
     assert.ok(box,selector+' must be visible');
     return {id,x:box.x+box.width/2,y:box.y+box.height/2};
   };
   const retract=async()=>{
     if(await page.evaluate(()=>hold?.type==='button')){
       await touch('touchStart',await center('#af',3));await touch('touchEnd');
     }
   };
   const checkEmpty=async()=>{
     await page.waitForTimeout(420);
     await wide();
     assert.equal(await page.locator('#dialog[open]').count(),0);
     assert.equal(await page.locator('#total').textContent(),'0');
     assert.equal(await page.evaluate(async()=>(await BirdAlbum.list()).length),0);
   };
   endpoint.searchParams.set('map','woods');
   await page.goto(endpoint.href,{waitUntil:'domcontentloaded',timeout:45000});
   await scene(0);
   // The starter 800 mm is a prime. Exercise wheel zoom with a zoom lens.
   await click('#kitBtn');await click('[data-body="z8"]');
   await click('[data-optic="zoom"]');await click('#kitSave');
   await page.waitForFunction(()=>!dialog.open&&!$('zoomSlider').disabled);
   await page.waitForTimeout(700);await wide();
   await snap('start');
   await pan(0);
   const position=await view();
   await page.keyboard.press('h');await page.keyboard.press('h');
   await page.waitForTimeout(1100);
   assert.deepEqual(await view(),position,'H must not move the camera or zoom');
   const p=await bird(0);
   await page.mouse.click(p.x,p.y);await page.keyboard.press('Space');
   await checkEmpty();
   // A plain click may enter free look. Return to cursor-based targeting for
   // the off-centre right-button and long-press checks below.
   if(await page.evaluate(()=>rig.free||!!document.pointerLockElement)){
     await page.keyboard.press('Escape');
     await page.waitForFunction(()=>!rig.free&&!document.pointerLockElement);
   }
   // Space jumps in the wide view. Let both the player and the startled
   // subject land before aiming at the new perch with a stationary cursor.
   await page.waitForFunction(()=>!cam.jumpTime&&group.some(b=>b.key===0&&!b.flight));
   if(!mobile){
     await pan(0);
     const point=await bird(0);
     await page.mouse.move(point.x,point.y);
     await page.keyboard.down('f');await aimed();await locked(0);
     await page.keyboard.up('f');await wide();
     await pan(0,width*.59);
     const q=await bird(0);
     await page.mouse.move(q.x,q.y);await page.mouse.down(right);await aimed();
     await locked(0);
     const mm=(await view())[2];
     await page.mouse.wheel(0,mm>=650?160:-160);
     await page.waitForFunction(mm=>Math.abs(World.cam.mm-mm)>1,mm);
     await snap('zoom');
     await page.mouse.up(right);await wide();
     await page.mouse.down(right);await aimed();
     await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
     await wide();await page.mouse.up(right);await checkEmpty();
   }else{
     // Cancel an in-progress hold. A stale long-press timer must not reopen the finder.
     await touch('touchStart',{id:1,...p});
     await touch('touchCancel');await page.waitForTimeout(650);await checkEmpty();
     await pan(0);
     await touch('touchStart',await center('#af',1));await aimed();
     await page.waitForFunction(()=>!travel);await pan(0);await locked(0);
     await touch('touchEnd');await retract();await wide();await checkEmpty();
   }
   const route=[0,1,2,9,10,11,3,4,5,12,13,14,6,7,8,15,16,17,24,25,26,18,19,21,22,23,20,27,28,29];
   for(const [number,i] of route.entries()){
     console.log(width,'seeking',i);
     if(i===18||i===27){
       await page.waitForFunction(()=>ready&&!dialog.open);
       await click('#place');await click('[data-scene="4"]');
       if(i===27)await click('#moonlight');
       else await click('[data-season=summer]');
       await click('#enterSite');await click('#startGame');
     }
     if(i===20){
       await click('#book');await page.fill('#findBird','021');await click('[data-id="20"]');await click('#follow');
     }
     if(i===18){
       await page.waitForFunction(()=>ready&&cam.place===4&&!dialog.open);
       await page.evaluate(async()=>{
         await World.preload([18]);
         if(!Wildlife.ids().includes(18)&&!Wildlife.exchange(18,null,cam))throw Error('No pitta perch');
         group=World.flock(clock);
       });
     }
     if(i===27||i===28){
       await page.waitForFunction(()=>ready&&cam.place===5&&!dialog.open);
       await require('./finish-ride.cjs').visit(page,i===27?13:8,click);
     }
     await scene(i);await wide();
     await page.waitForFunction(id=>group.some(b=>b.id===id&&!b.flight),i);
     // The first mouse/long-press target is deliberately off center.
     await pan(i,i===0?width*.59:width/2);
     const pt=await bird(i);
     let held;
     const onCanvas=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='scene',pt);
     if(mobile){
       if(i===0){
         held={id:1,...pt};await touch('touchStart',held);
       }else{
         await page.tap('#af');
       }
     }else{
       const x=onCanvas?pt.x:width/2, y=onCanvas?pt.y:height/2;
       await page.mouse.move(x,y);await page.mouse.down(right);
     }
     await aimed();
     if(i===0)await locked(i);
     else{
       // Move targets near the edge into the telephoto field before focusing.
       await page.waitForTimeout(360);
       // Wild birds can depart during the lens transition. Reframe only
       // if the original subject actually left the focus area.
       const reframe=async()=>{
         await page.waitForFunction(id=>group.some(b=>b.key===id&&!b.flight),i);
         await pan(i);
       };
       await reframe();
       try{
         const left=await page.waitForFunction(id=>lock===id?'locked':
           group.some(b=>b.key===id&&(b.flight||!b.visible))?'left':false,i,{timeout:4500});
         if(await left.jsonValue()==='left')await reframe();
         await locked(i);
       }catch(error){
         console.log('Focus failure',await page.evaluate(i=>{
           const b=group.find(b=>b.id===i);
           return {hold,travel,lock,acquire,moveRate,clock,subject:subjectAt(...World.sight())?.id,b,player:[cam.x,cam.z,cam.yaw,cam.pitch]};
         },i));throw error;
       }
     }
     await snap(i);
     if(mobile){
       if(held){
         await touch('touchStart',held,await center('#shutter',2));await touch('touchEnd');
       }else await page.tap('#shutter');
       await page.waitForFunction(n=>photos.length===n,number+1);
       await retract();
     }else{
       // Queue both edges of one click together so a slow render cannot
       // stretch a test click into a held burst. Keep the right button down.
       await Promise.all([page.mouse.down(left),page.mouse.up(left)]);await page.mouse.up(right);
     }
     await wait('#receipt');await wide();await click('#receipt');await wait('#continue');
     const shot=await page.evaluate(()=>[photos[0].bird,photos[0].score,photos[0].src.length]);
     assert.equal(shot[0],i);assert.ok(shot[2]>5000);assert.ok(shot[1]>=45&&shot[1]<=100);
     assert.equal(await page.locator('#total').textContent(),String(number+1));
     console.log(width,'captured',...shot);
     if(i===0){
       await snap('photo');
       const d=page.waitForEvent('download');await click('#download');
       const download=await d;
       assert.match(download.suggestedFilename(),/\.jpg$/);
       assert.equal(await download.failure(),null);
     }
     await click('#continue');
   }
   await page.goto(url,{waitUntil:'domcontentloaded'});await click('#enterSite');await click('#startGame');
   await page.waitForFunction(()=>document.getElementById('total').textContent==='30');
   await click('#book');await wait('.birdCard');assert.equal(await page.textContent('#resultCount'),'共 420 种');
   await snap('book');
   await click('.birdCard');await click('#follow');await scene(0);await wide();
   await click('#album');await wait('.gallery button');
   assert.equal(await page.locator('.gallery button').count(),30);
   await snap('album');
   await click('.gallery button');await click('#remove');await click('#delete');await wait('.gallery');
   assert.equal(await page.locator('.gallery button').count(),29);
   await page.keyboard.press('Escape');await click('#place');await wait('[data-scene="1"]');await snap('map');
   await click('[data-scene="1"]');await click('#enterSite');await click('#startGame');await scene(3);await wide();await snap('orchard');
   await click('#task');await click('[data-id="4"]');
   await click('#help');await click('#resume');
   await click('#audio');await click('#audio');await page.reload();await click('#enterSite');await click('#startGame');
   await page.waitForFunction(()=>document.getElementById('total').textContent==='29');
   assert.equal(await page.locator('#count').textContent(),'30 / 420');
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('All game flows passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
