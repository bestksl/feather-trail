// Runs solely against a loopback preview or the self-contained game.
// Simulate passengers using only the game's controls and actual shutter.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');
const out=process.env.XY_CAPTURE,mobile=process.env.XY_MOBILE==='1',long=process.env.XY_ROUND==='1';
const portrait=mobile&&process.env.XY_PORTRAIT==='1',direct=process.env.XY_DIRECT==='1';
if(direct)url.searchParams.set('map','laoshan');
(async()=>{
 const browser=await chromium.launch(),p=await browser.newPage({viewport:portrait?{width:320,height:568}:mobile?{width:844,height:390}:{width:1440,height:810},isMobile:mobile,hasTouch:mobile,
    reducedMotion:direct?'no-preference':'reduce',offline:url.protocol==='file:',serviceWorkers:'block'});
 try{
   const errors=[],tap=s=>mobile?p.tap(s):p.click(s);
   p.on('pageerror',e=>{if(!errors.length)console.error(e.stack);errors.push(e.message)});
   p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST/.test(m.text())){if(errors.length<3)console.error(m.text().slice(0,220));errors.push(m.text().slice(0,100))}});
   p.setDefaultTimeout(11500);
   if(out)fs.mkdirSync(out,{recursive:true});
   const shot=key=>out?p.screenshot({path:path.join(out,key+'.jpg'),quality:96}):null;
   const cdp=await p.context().newCDPSession(p),touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   async function snap(name){
     // On a rotated 320px phone the starboard perches can sit under
     // the listening control. Pan toward them as a player would.
     if(portrait&&name==='wharf'){
       await touch('touchStart',{id:4,x:160,y:301});
       await touch('touchMove',{id:4,x:160,y:342});
       await touch('touchEnd');await p.waitForTimeout(240);
     }
     const eye=await p.evaluate(preferred=>{
       // Prefer a stationary subject so a duck swimming between the pointer
       // event and the exposure does not invalidate this controls test.
       const rank=b=>b.id===preferred?0:b.depth+([6,15,26,29].includes(b.id)?0:50);
       for(const b of [...group].sort((a,b)=>rank(a)-rank(b))){
         if(!b.visible||b.depth<4||b.depth>40||b.flight||!World.eyeVisible(b,group))continue;
         // A portrait handset rotates the game surface, while touch and
         // elementFromPoint still receive viewport coordinates.
         const u=b.left+b.eye[0]*b.sw,v=b.sy+b.eye[1]*b.sh;
         const box=$('camera').getBoundingClientRect();
         const [x,y]=turned?[box.right-v,box.top+u]:[u,v];
         if(document.elementFromPoint(x,y)?.id==='scene')return {x,y,key:b.key,n:photos.length};
       }
     },name==='wharf'?6:26);
     console.log(name,eye);
     assert.ok(eye);
     const f={id:1,x:eye.x,y:eye.y};
     if(mobile)await touch('touchStart',f);
     else{await p.mouse.move(f.x,f.y);await p.mouse.down({button:'right'})}
     await p.waitForFunction(key=>!travel&&hold&&lock===key,eye.key,{timeout:4000});
     await shot(name+'-evf');
     if(mobile){
       const b=await p.locator('#shutter').boundingBox();
       await touch('touchStart',f,{id:2,x:b.x+b.width/2,y:b.y+b.height/2});
       // Single exposure: release on the tap. Holding the second finger
       // until the camera is idle keeps burst mode running.
       await touch('touchEnd');
     }else await p.keyboard.press('Space');
     await p.waitForFunction(n=>!shooting&&photos.length===n+1,eye.n);
     if(!mobile)await p.mouse.up({button:'right'});
     await p.waitForFunction(()=>!hold&&!travel);
     const pic=await p.evaluate(()=>{const s=photos[0];return {bird:birds[s.bird].name,site:s.place,score:s.score,src:s.src,credited:islandRecords.has(s.bird)&&!mountainRecords.has(s.bird)}});
     assert.ok(pic.site===6&&pic.score&&pic.credited);
     if(out)fs.writeFileSync(path.join(out,name+'-original.jpg'),Buffer.from(pic.src.split(',')[1],'base64'));
     console.log(pic.bird,pic.score);
   }
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});
   if(!direct){
     await tap('[data-scene="6"]');await p.waitForFunction(()=>$('atlasView').complete&&$('atlasView').naturalWidth>0);
     await shot('menu');await tap('#enterSite');await tap('#startGame');
   }
   await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===6&&!dialog.open,null,{timeout:30000});
   await p.waitForTimeout(550);await shot('pier');
   if(out){await p.waitForFunction(()=>$('birdNote').hidden&&$('observe').hidden);await shot('pier-clear')}
   assert.equal(await p.isVisible('#motor'),true);assert.equal(await p.isVisible('#peerBadge'),true);
   assert.match(await p.textContent('#peerBadge'),/2\s*人/);
   assert.equal(await p.isVisible('#raceBadge'),false);
   if(!process.env.XY_SKIPPHOTO)await snap('wharf');
   await p.waitForFunction(()=>!$('captainTag').hidden);
   assert.equal(await p.evaluate(()=>turned),portrait);
   await tap('#captainTag');await shot('captain');
   await tap('#close');await p.waitForTimeout(360);
   assert.ok(await p.evaluate(()=>!dialog.open&&!cam.aboard&&!Ferry.voyage&&Math.hypot(cam.x+14.5,cam.z-27)<.2));
   if(mobile)await tap('#ferryOpen');else await p.keyboard.press('u');
   assert.equal(await p.locator('[data-sail]').count(),2);
   const outbound=process.env.XY_SWAP==='1'?1:0;
   // Check both the scene transform and the passenger, especially when
   // switching from a world-positioned standby hull at the other terminal.
   async function checkShip(fast){
     await p.waitForFunction(()=>cam.aboard&&Ferry.voyage?.distance>12);
     assert.ok(await p.isHidden('#motor'));
     const state=await p.evaluate(fast=>{
       const {scene}=World.field,boat=scene.getObjectByName('Chaohu ferry');
       const active=boat.getObjectByName(fast?'快艇':'观鸟游船');
       const idle=scene.getObjectByName(fast?'观鸟游船':'快艇');
       const ship=Ferry.voyage.ship,berth=ChaohuBoat.berth(Ferry.port,!fast,Laoshan.worldZ(91));
       return {
         name:ship.name,
         mounted:active.visible&&active.position.length()<.001&&Math.abs(active.quaternion.w)>.99999,
         crew:boat.userData.captain.parent.parent===active.parent,
         passenger:Math.abs(Math.hypot(cam.x-boat.position.x,cam.z-boat.position.z)-ship.seat)<.001&&cam.y===ship.height,
         standby:idle.visible&&idle.parent===scene&&Math.hypot(idle.position.x-berth.x,idle.position.z-berth.z)<.01&&Math.cos(idle.rotation.y+berth.yaw)>.999
       };
     },fast);
     assert.deepEqual(state,{name:fast?'快艇':'游船',mounted:true,crew:true,passenger:true,standby:true});
   }
   await tap('[data-ship="'+outbound+'"]');
   const advertised=await p.textContent('[data-sail="0"]');
   await tap('[data-sail="0"]');
   await checkShip(outbound);
   const km=await p.evaluate(()=>(Ferry.voyage.length/1000).toFixed(1));
   assert.ok(advertised.includes(km+' km'));
   assert.ok(advertised.includes(outbound?'1分00秒':'3分00秒'));
   assert.equal(await p.evaluate(()=>Ferry.voyage.astern),!outbound);
   await tap('#ferryPause');
   await p.waitForFunction(()=>Ferry.voyage?.wait);
   const here=await p.evaluate(()=>[cam.x,cam.z]);
   await p.keyboard.press('r');await p.keyboard.down('w');await p.keyboard.down('d');await p.waitForTimeout(320);
   await p.keyboard.up('w');await p.keyboard.up('d');
   const after=await p.evaluate(()=>[cam.x,cam.z]);
   if(outbound){
     assert.deepEqual(after,here);
     assert.ok(!await p.isVisible('#stick'));
   }else{
     assert.ok(Math.hypot(after[0]-here[0],after[1]-here[1])>.05,'walk on the stopped liner');
     if(mobile){
       const box=await p.locator('#stick').boundingBox();
       assert.ok(box?.width,'visible walking stick on upper deck');
       const stick={id:1,x:box.x+box.width*.5,y:box.y+box.height*.5};
       await touch('touchStart',stick);await touch('touchMove',portrait?{...stick,y:stick.y-box.height*.34}:{...stick,x:stick.x-box.width*.34});
       await p.waitForFunction(x=>cam.z>x+.05,after[1]);await touch('touchEnd');
     }
     await p.waitForTimeout(440);
   }
   await p.waitForFunction(()=>$('toast').hidden);await shot('lake');
   if(!process.env.XY_SKIPPHOTO)await snap('ferry');
   await tap('#ferryLook');
   if(direct){
     await tap('#minimap');await tap('#mapStops');assert.equal(await p.locator('[data-sail]').count(),0);
     await tap('#voyageAction');
   }else await tap('#ferryPause');
   if(!mobile){
     // Looking through the finder must not interrupt the captain.
     const before=await p.evaluate(()=>Ferry.voyage.distance);
     await p.keyboard.down('f');await p.waitForFunction(z=>hold&&!travel&&Ferry.voyage.distance>z+1,before);
     await p.keyboard.up('f');await p.waitForFunction(()=>!hold&&!travel);
   }
   await tap('#minimap');
   assert.equal(await p.textContent('#mapStops'),'航线');
   const underway=await p.evaluate(()=>Ferry.voyage.distance);
   await p.waitForFunction(z=>!dialog.open&&Ferry.voyage.distance>z+1,underway,{timeout:5000});
   assert.ok(await p.isVisible('#walkMap'));await tap('#mapClose');
   // Advance simulation time only in the harness. The passenger has no
   // throttle, fast-forward, or jump-to-destination control.
   const sailUntil=async target=>p.evaluate(target=>{
     const v=Ferry.voyage;
     let n=0;
     while(!v.done&&n++<30000){
       const backing=v.astern,dwell=v.dwell;
       Ferry.step(.05);
       if(backing&&(v.speed>2.701||Math.abs(v.yaw+Math.PI/2)>.001))throw Error('reverse heading or speed');
       if(backing&&!v.astern&&(v.speed!==0||v.dwell<1||v.distance!==v.back))throw Error('reverse stop');
       if(dwell>=.05&&(v.distance!==v.back||v.speed!==0))throw Error('drifting during gear shift');
       if(v.speed>v.ship.speed+.001)throw Error('speed cap');
       if(target==='approach'&&cam.z<Laoshan.worldZ(125))break;
       if(target==='east'&&cam.x>440)break;
       if(target==='north'&&cam.z<Laoshan.islandZ-450)break;
       if(target==='west'&&cam.x< -560)break;
     }
     if(n>=30000||target!=='end'&&v.done)throw Error('missing segment '+target);
     if(v.done&&Math.abs(v.time-v.ship.duration)>.001)throw Error('schedule drift');
   },target);
   await sailUntil('approach');await shot('arrival');
   await p.waitForFunction(()=>Ferry.voyage?.done,null,{timeout:36000});await shot('land');
   await tap('#ferryPause');
   await p.waitForFunction(()=>!cam.aboard&&Ferry.port===1);await shot('island');assert.ok(await p.isVisible('#motor'));
   if(!mobile){
     await p.keyboard.down('w');await p.waitForFunction(()=>cam.z<Laoshan.worldZ(85));await p.keyboard.up('w');
   }
   await tap('#minimap');await tap('#mapStops');await shot('walk');await tap('[data-wharf="2"]');
   await require('./finish-walk.cjs')(p,2);
   await p.waitForFunction(()=>!dialog.open&&Math.hypot(cam.x-(Laoshan.towerX-14),cam.z-Laoshan.islandZ-8.7)<.2);
   await p.waitForTimeout(500);await shot('pagoda');
   if(mobile){await tap('#minimap');await tap('#mapStops');await tap('[data-wharf="0"]')}
   else await p.keyboard.press('r');
   await require('./finish-walk.cjs')(p,0);
   assert.ok(await p.evaluate(()=>Ferry.port===1&&Math.abs(cam.z-Laoshan.worldZ(91))<.14&&!cam.aboard));
   await tap('#ferryOpen');
   await tap('[data-ship="'+(1-outbound)+'"]');
   await tap(long?'[data-sail="1"]':'[data-sail="0"]');
   await checkShip(1-outbound);
   if(long){
     await sailUntil('east');await shot('east');
     if(!mobile){
       await p.keyboard.press('g');await p.waitForFunction(()=>Ferry.voyage.wait);
       await p.mouse.move(720,405);
       const [dx,dy]=await p.evaluate(()=>[World.angle(Math.atan2(-cam.x,cam.z-Laoshan.islandZ)-cam.yaw)*World.scale(),(cam.pitch-.09)*World.scale()]);
       await p.mouse.wheel(dx,dy);
       await p.waitForFunction(()=>Math.abs(World.angle(Math.atan2(-cam.x,cam.z-Laoshan.islandZ)-cam.yaw))<.1&&$('toast').hidden);
       await shot('island-view');await tap('#ferryLook');
       await p.keyboard.press('g');await p.waitForFunction(()=>!Ferry.voyage.wait);
     }
     await sailUntil('north');await shot('north');
     await sailUntil('west');await shot('west');
   }
   await sailUntil('end');
   await tap('#ferryPause');await p.waitForFunction(()=>!cam.aboard&&Ferry.port===0);
   await tap('#place');await tap('[data-scene="4"]');await tap('#enterSite');await tap('#startGame');
   await p.waitForFunction(()=>cam.place===4&&ready);
   assert.ok(await p.isVisible('#motor'));assert.ok(!await p.isVisible('#ferryOpen'));
   await tap('#place');await tap('[data-scene="6"]');await tap('#enterSite');await tap('#startGame');
   await p.waitForFunction(()=>ready&&cam.place===6&&!cam.aboard);
   if(!process.env.XY_SKIPPHOTO)assert.ok(await p.evaluate(()=>count(6)>=1&&photos.length===2));
   assert.deepEqual(errors,[]);
   console.log('PASS captain dialogue, direct route, passenger controls, disembark, tower, return, map switch',mobile?'touch':'PC',long?'island loop':'direct');
 }catch(e){
   if(out)await p.screenshot({path:path.join(out,'error.png')});
   console.error(await p.evaluate(()=>({error:document.querySelector('#loadError')?.innerText,pos:typeof cam==='object'?[cam.x,cam.y,cam.z,cam.place,cam.aboard]:null,toast:$('toast').textContent,dialog:dialog.open&&$('panelTitle').innerText,ready})).catch(()=>null));
   throw e;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
