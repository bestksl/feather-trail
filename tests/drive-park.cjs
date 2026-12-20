// Private loopback only. Exercise real gestures, the game's road follower and JPEG export.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const mobile=!!process.env.XY_MOBILE,url=new URL(process.argv[2]),out=process.env.XY_CAPTURE;
assert.equal(url.hostname,'127.0.0.1');
(async()=>{
 const b=await chromium.launch(),p=await b.newPage({viewport:mobile?{width:844,height:390}:{width:1440,height:810},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',acceptDownloads:true});
 const tap=s=>mobile?p.tap(s):p.click(s),errs=[];
 if(out)fs.mkdirSync(out,{recursive:true});
 const snap=async name=>{if(out)await p.screenshot({path:out+'/'+name+'.jpg',quality:92})};
 p.on('pageerror',e=>{errs.push(e.message);console.error(e.stack?.slice(0,220))});p.setDefaultTimeout(11000);
 try{
   await p.goto(url.href+'?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4,null,{timeout:30000});
   await snap('home');await tap('#motor');await snap('garage');
   assert.ok(await p.isDisabled('#mountCar'));
   await tap('#close');
   await p.evaluate(()=>{
     const p=JSON.parse(store.get('shushanBike','null'))||{x:-4.05,z:11.9};
     cam.yaw=Math.atan2(p.x-cam.x,cam.z-p.z);
     for(let i=0;i<18;i++)World.walk(0,1,.08,false);
   });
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
   // The 597 m north arm takes over a minute at the bike’s 9 m/s.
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
   assert.equal(await p.evaluate(()=>cam.z),16);
   for(const kind of ['trike','jeep']){
     await tap('#motor');await tap('[data-car='+kind+']');await tap('#mountCar');
     await p.waitForFunction(k=>cam.ride?.kind===k,kind);await p.waitForTimeout(400);await snap(kind);
     await tap('#tripWalk');await p.waitForFunction(()=>!cam.ride);
   }
   assert.deepEqual(errs,[]);
   console.log('PASS garage, driving, summit navigation, photo, raptors and dismount',mobile?'phone':'desktop');
 }catch(e){await snap('error');throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
