const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const url=process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')).href;
const endpoint=new URL(url);
assert.ok(endpoint.protocol==='file:'||endpoint.protocol==='http:'&&endpoint.hostname==='127.0.0.1');
async function run(browser,width,height,mobile,direct){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
   deviceScaleFactor:mobile?2:1,offline:url.startsWith('file:'),serviceWorkers:'block',reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[];
 p.setDefaultTimeout(11000);
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,800));errors.push(m.text().slice(0,300))}});
 const tap=s=>mobile?p.tap(s):p.click(s);
 const shot=async key=>{
   if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,key+width+'.jpg'),quality:94,scale:'css'});
 };
 await p.addInitScript(()=>{
   let seed=808;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 });
 const start=Date.now();
 await p.goto(url+(direct?'?map=autumn':'?map=woods'),{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
 console.log(width,'first playable ms',Date.now()-start);
 if(!direct){
   await tap('#place');await p.waitForFunction(()=>!document.getElementById("atlas").hidden);
   await p.waitForFunction(()=>[...document.querySelectorAll('.region img')].every(im=>im.complete&&im.naturalWidth));
   assert.equal(await p.locator('.region').count(),7);
   await shot('menu');
   await tap('[data-scene="3"]');await tap('#enterSite');await tap('#startGame');
 }
 await p.waitForFunction(()=>ready&&cam.place===3&&group.length>=3);
 console.log(width,'in lake ms',Date.now()-start);
 await shot('autumn');
 console.log(width,'entered',await p.evaluate(()=>[cam.place,Wildlife.ids(),$('placeName').innerText,group.map(o=>[o.id,Math.round(o.cx),Math.round(o.cy),o.visible])]));
 assert.deepEqual(await p.evaluate(()=>[TrailGS.active,World.clear(0,6.65),World.clear(0,-2.3),World.clear(0,10)]),[false,false,false,true]);
 await tap('#task');
 assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.birdCard')].map(el=>+el.dataset.id).filter(id=>id<30).sort()),
   await p.evaluate(()=>World.trailFlock?[0,1,2,4,6,7,8]:[0,1,2,6,7,8]));
 await tap('[data-id="7"]');
 assert.deepEqual(await p.evaluate(()=>[target,cam.place]),[7,3]);
 // A passing flock can reserve the bench for its escape. In that case
 // select a nearby perched resident, and track the individual by its key.
 const {id,key}=await p.evaluate(()=>{
   const local=group.filter(b=>!b.flight&&b.id<30&&Math.hypot(b.x-cam.x,b.z-cam.z)<22);
   local.sort((a,b)=>Math.abs(a.z-6.35)-Math.abs(b.z-6.35));
   for(const start of local){
     cam.yaw=Math.atan2(start.x-cam.x,cam.z-start.z);
     cam.pitch=Math.atan2(start.y+.08-cam.y,Math.hypot(start.x-cam.x,start.z-cam.z));
     group=World.flock(clock);
     const b=group.find(b=>b.key===start.key);
     if(b&&World.eyeVisible(b,group)&&World.onBird(b,b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]))return {id:b.id,key:b.key};
   }
   throw Error('No unobstructed subject near the bench');
 });
 await tap('#task');await tap('[data-id="'+id+'"]');
 assert.deepEqual(await p.evaluate(()=>[target,cam.place]),[id,3]);
 const centre=()=>p.evaluate(key=>{
   for(let i=0;i<4;i++){
     const b=World.flock(clock).find(b=>b.key===key);
     if(!b)throw Error('Target moved away from the bench');
     [cam.yaw,cam.pitch]=World.point(b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]);
   }
 },key);
 await centre();
 if(mobile)await tap('#af');else {await p.mouse.move(width/2,height/2);await p.mouse.down({button:'right'})}
 await p.waitForFunction(()=>hold&&!travel);
 await centre();
 await p.waitForFunction(key=>lock===key,key,{timeout:4600}).catch(async e=>{
   console.error(await p.evaluate(key=>({key,acquire,lock,mm:tele,sight:World.sight(),under:subjectAt(...World.sight())?.key,
     target:group.filter(b=>b.key===key).map(b=>[b.visible,b.flight,b.cx,b.cy,World.eyeVisible(b,group)])}),key));
   throw e;
 });
 await shot('finder');
 if(mobile)await tap('#shutter');else await p.mouse.click(width/2,height/2);
 await p.waitForFunction(()=>photos.length===1);
 assert.deepEqual(await p.evaluate(()=>[photos[0].place,photos[0].bird,count(3),!!journal[photos[0].bird]]),[3,id,1,true]);
 if(mobile)await tap('#af');else await p.mouse.up({button:'right'});
 await p.waitForFunction(()=>!hold&&!travel);
 if(!mobile){
   await p.keyboard.down('w');await p.waitForTimeout(460);await p.keyboard.up('w');
   assert.ok(await p.evaluate(()=>cam.z<13.2));
 }
 await p.waitForFunction(()=>[0,1,2,6,7,8].every(id=>Wildlife.ids().includes(id)));
 console.log(width,'all 6 residents ms',Date.now()-start);
 await tap('#album');await tap('[data-shot="0"]');assert.match(await p.textContent('#panelMeta'),/金秋湖畔/);await tap('#close');
 await tap('#place');await p.waitForFunction(()=>!document.getElementById("atlas").hidden&&[...document.querySelectorAll('.region img')].every(im=>im.complete&&im.naturalWidth));
 await shot('map');
 assert.equal(await p.textContent('[data-scene="3"] small'),'已拍 1/'+await p.evaluate(()=>localBirds(3).length));
 assert.equal(await p.locator('[data-scene="0"]').count(),0);
 await tap('[data-scene="4"]');await tap('#enterSite');await tap('#startGame');
 await p.waitForFunction(()=>cam.place===4&&ready&&!TrailGS.active);
 assert.equal(await p.evaluate(()=>$('scene').getContext('webgl2').getError()),0);
 assert.deepEqual(errors,[]);console.log(width,'lake AF, capture, album, map progress, return to forest passed');
 await p.goto('about:blank');await ctx.close();
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 try{
  if(!process.env.MOBILE_ONLY)await run(browser,1366,768,false,false);
  if(!process.env.DESKTOP_ONLY)await run(browser,844,390,true,true);
  if(!process.env.DESKTOP_ONLY)await run(browser,320,568,true,false);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
