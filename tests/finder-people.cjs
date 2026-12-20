// Aim at real field models, inspect the live draw and the full resolution draw,
// and save the actual JPEGs from the album in the screenshot directory.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.TEST_URL||pathToFileURL(path.resolve('旷野之翼.html')));
url.searchParams.set('map','shushan');url.searchParams.set('season','summer');url.searchParams.set('spot','ring');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:['--no-proxy-server']});
 try{
 for(const touch of [true,false]){
  const width=touch?844:1366,p=await b.newPage({isMobile:touch,hasTouch:touch,
    viewport:{width,height:touch?390:768},serviceWorkers:'block',offline:url.protocol==='file:'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const click=s=>touch?p.tap(s):p.click(s);
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&PeerDemo.stats().visible&&FieldDrive.fleet?.visible,null,{timeout:100000});
  await p.evaluate(()=>{
    const scene=World.field.scene;
    window.draws={};
    for(const name of ['Photographers','Coachwork']){
      const mesh=scene.children.find(n=>n.name===name)||FieldDrive.fleet.getObjectByName(name);
      mesh.onBeforeRender=()=>{if(hold&&!travel)draws[name+(cam.frame===1?'JPEG':'EVF')]=true};
    }
  });
  for(const name of ['Photographers','Coachwork']){
    const aim=()=>p.evaluate(name=>{
      const person=name==='Photographers',obj=person?PeerDemo.poses()[0]:FieldDrive.fleet.getObjectByName('Vehicle-bike').position;
      const {x,z}=obj,d=Math.hypot(x-cam.x,z-cam.z);
      cam.yaw=Math.atan2(x-cam.x,cam.z-z);
      cam.pitch=Math.atan2((person?Trail.floor(x,z,cam.place)+1.24:obj.y+.65)-cam.y,d);
      World.project();
    },name);
    await aim();if(touch)await click('#af');else{await p.mouse.move(width/2,384);await p.keyboard.down('f')}await p.waitForFunction(()=>hold&&!travel);
    await p.evaluate(()=>setZoom(100));await aim();
    await p.waitForFunction(n=>draws[n+'EVF'],name,{timeout:6000});
    assert.equal(await p.evaluate(()=>FieldDrive.fleet.visible),true);
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+width+'.jpg'),quality:94});
    await aim();const count=await p.evaluate(()=>photos.length);
    if(touch)await click('#shutter');else await p.keyboard.press('Space');await p.waitForFunction(n=>!shooting&&photos.length>n,count);
    assert.ok(await p.evaluate(n=>draws[n+'JPEG'],name),name+' missing from exposure');
    const {bird,src}=await p.evaluate(()=>photos[0]);
    assert.equal(bird,null);assert.match(src,/^data:image\/jpeg;base64,/);
    if(process.env.XY_CAPTURE)fs.writeFileSync(path.join(process.env.XY_CAPTURE,name+width+'-original.jpg'),Buffer.from(src.split(',')[1],'base64'));
    if(touch)await click('#af');else await p.keyboard.up('f');await p.waitForFunction(()=>!hold&&!travel);
    console.log('PASS',width,name,'in live finder and saved exposure');
  }
  assert.deepEqual(await p.evaluate(()=>[photos.length,anyCount(),CameraPower.left]),[2,0,198]);
  assert.deepEqual(errors,[]);await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
