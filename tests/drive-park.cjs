// Private loopback only. Exercise real gestures, the game's road follower and JPEG export.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const mobile=!!process.env.XY_MOBILE,url=new URL(process.argv[2]),out=process.env.XY_CAPTURE;
assert.equal(url.hostname,'127.0.0.1');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined}),p=await b.newPage({viewport:mobile?{width:844,height:390}:{width:1440,height:810},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',acceptDownloads:true});
 const tap=s=>mobile?p.tap(s):p.click(s),errs=[];
 if(out)fs.mkdirSync(out,{recursive:true});
 const snap=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.jpg',quality:92})};
 p.on('pageerror',e=>{errs.push(e.message);console.error(e.stack?.slice(0,220))});p.setDefaultTimeout(11000);
 try{
   // Exercise the original ring, parking slot and return point below. The
   // larger mountain uses a different coordinate system (parkride.cjs).
   await p.route('**/dashu.js*',r=>r.fulfill({contentType:'application/javascript',body:'/* local forest */'}));
   await p.goto(url.href+'?map=shushan&v=4&spot=ring&season=summer',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4,null,{timeout:30000});
   await snap('home');await tap('#motor');await snap('garage');
   assert.deepEqual(await p.locator('[data-car]').evaluateAll(nodes=>nodes.map(n=>n.dataset.car)),['bike','wrc','bird','duck']);
   assert.match(await p.getAttribute('[data-car="bike"]','aria-label'),/小电驴/);
   assert.ok(await p.isEnabled('#mountCar'));
   assert.equal(await p.innerText('#mountCar'),'召唤并骑上');
   assert.ok(await p.isHidden('#rideBike'));
   await tap('#close');
   await p.evaluate(()=>{
     const p=JSON.parse(store.get('shushanBike','null'))||{x:-4.05,z:11.9};
     cam.yaw=Math.atan2(p.x-cam.x,cam.z-p.z);
     for(let i=0;i<23;i++)World.walk(0,1,.08,false);
   });
   await p.waitForFunction(()=>$('rideBike').textContent.trim()==='骑车'&&!$('rideBike').hidden);
   await tap('#rideBike');await p.waitForFunction(()=>cam.ride?.kind==='bike');
   await p.waitForTimeout(300);await snap('drive');
   if(mobile){
     const cdp=await p.context().newCDPSession(p),box=await p.locator('#stick').boundingBox();
     const move=(type,offset)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:
       [{x:box.x+box.width*.5,y:box.y+box.height*offset,id:1}]});
     await move('touchStart',.5);await move('touchMove',.13);
     try{await p.waitForFunction(()=>cam.x>-.95)}finally{await move('touchEnd',0);await cdp.detach()}
     await tap('#tripBrake');
   }else{
     await p.keyboard.down('w');await p.waitForFunction(()=>cam.x>-.95);await p.keyboard.up('w');await p.keyboard.press('Space');
     await p.keyboard.press('f');assert.equal(await p.evaluate(()=>!!hold),false);
   }
   await tap('#summitRide');
   await p.waitForFunction(()=>FieldDrive.cruise);
   if(!mobile){
     await p.keyboard.press('Escape');
     assert.equal(await p.evaluate(()=>FieldDrive.cruise),false);
     await p.keyboard.press('g');
     await p.waitForFunction(()=>FieldDrive.cruise);
   }
   await p.waitForFunction(()=>Math.abs(cam.z)>34||!FieldDrive.cruise,null,{timeout:23000});
   await snap('road');
   await require('./finish-ride.cjs')(p,5,{dismount:false});
   await p.waitForFunction(()=>!FieldDrive.cruise,null,{timeout:105000});
   console.log('Stop',await p.evaluate(()=>[cam.x,cam.z,cam.y,cam.walked,document.querySelector('#toast').textContent]));
   await snap('stop');assert.ok(await p.evaluate(()=>FieldDrive.atPeak()));
   await tap('#tripPortrait');await p.waitForSelector('#photoFrame[data-mode=vehicle]');
   const img=p.locator('#photoFrame');
   await img.evaluate(i=>i.decode());await snap('booth');
   const [download]=await Promise.all([p.waitForEvent('download'),tap('#photoSave')]);
   if(out)await download.saveAs(out+'/portrait.jpg');
   await tap('#close');await tap('#tripWalk');await p.waitForFunction(()=>!cam.ride);
   await p.waitForTimeout(300);await snap('summit');
   assert.ok(await p.evaluate(()=>photos.length===0&&group.some(b=>b.key==='soar-164')));
   assert.ok(await p.evaluate(()=>['minimap','rideBike'].every(id=>{
     const button=document.getElementById(id),box=button.getBoundingClientRect();
     return box.width>0&&button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
   })),'Map and ride buttons must both receive their own center click');
   await tap('#minimap');await tap('#mapStops');await snap('map');await tap('[data-stop="0"]');
   await require('./finish-ride.cjs')(p,0);
   assert.equal(await p.evaluate(()=>cam.z),16);
   for(const near of [true,false]){
     if(!near){
       await p.evaluate(()=>{
         const parked=JSON.parse(store.get('shushanBike','null'));
         cam.yaw=Math.atan2(cam.x-parked.x,parked.z-cam.z);
         for(let i=0;i<16;i++)World.walk(0,1,.08,false);
       });
       await p.waitForFunction(()=>$('rideBike').hidden||$('rideBike').textContent.includes('单车'));
     }
     await tap('#motor');await tap('[data-car="bike"]');
     assert.equal(await p.innerText('#mountCar'),near?'骑上小电驴':'召唤并骑上');
     const start=await p.evaluate(()=>[cam.x,cam.z]);
     await tap('#mountCar');await p.waitForFunction(()=>cam.ride?.kind==='bike');
     const offset=await p.evaluate(([x,z])=>Math.hypot(cam.x-x,cam.z-z),start);
     assert.ok(near?offset>1&&offset<=2.6:offset<.01,'Expected nearby pickup or summon in place');
     await snap(near?'bike-near':'bike-summon');
     await tap('#tripWalk');await p.waitForFunction(()=>!cam.ride);
   }
   assert.deepEqual(errs,[]);
   console.log('PASS garage, driving, summit navigation, photo, raptors and dismount',mobile?'phone':'desktop');
 }catch(e){await snap('error');throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
