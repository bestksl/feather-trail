// XY_CAPTURE=work/photos node tests/isolated.cjs tests/peer-photo.cjs [旷野之翼.html]
// Test a loopback web page and an offline session. Prefer the standalone build.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {once}=require('node:events'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {createServer}=require('../preview/server.cjs');

const out=process.env.XY_CAPTURE;
if(out)fs.mkdirSync(out,{recursive:true});
const errors=[];
const capture=async(p,name)=>{
  if(out){await p.waitForTimeout(260);await p.screenshot({path:path.join(out,name+'.png'),scale:'device'})}
};
async function squad(p,size,label){
  await p.tap('#peerBadge');
  await p.tap('[data-squad="'+size+'v'+size+'"]');
  const {stats,teams}=await p.evaluate(()=>({stats:PeerDemo.stats(),teams:PeerDemo.poses().map(q=>q.team)}));
  assert.equal(stats.players,2*size-1);
  assert.equal(stats.simulated,true);
  assert.equal(stats.room,null);
  assert.deepEqual([0,1].map(side=>teams.filter(t=>t===side).length),[size-1,size]);
  await capture(p,label+'-'+size+'v'+size);
}
async function photograph(p,label,mode,total){
  if(await p.getAttribute('#photoFrame','data-mode')!==mode)await p.tap('[data-shot-mode="'+mode+'"]');
  await p.waitForFunction(mode=>{
    const img=$('photoFrame');
    return dialog.open&&img?.complete&&img.naturalWidth>0&&img.dataset.mode===mode&&!$('photoSave').disabled;
  },mode);
  const frame=p.locator('#photoFrame');
  await frame.evaluate(img=>img.decode());
  assert.ok(await frame.isVisible());
  const count=Number(await p.getAttribute('#photoCount','data-count'));
  if(mode==='view')assert.ok(count>0&&count<total,'Expected AI photographers in frame');
  else assert.equal(count,mode==='solo'?1:total);
  if(mode==='lineup'){
    const text=await p.textContent('#photoCount');
    for(const team of ['蓝队','红队'])assert.ok(text.includes(team+' '+total/2),text);
  }
  const name=label+'-'+mode;
  await capture(p,name);
  const [download]=await Promise.all([p.waitForEvent('download'),p.tap('#photoSave')]);
  assert.match(download.suggestedFilename(),/\.jpe?g$/i);
  const bytes=fs.readFileSync(await download.path());
  assert.equal(bytes.readUIntBE(0,3),0xffd8ff);
  assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
  // Decode the original download independently of the on-screen preview.
  const [w,h]=await p.evaluate(async data=>{
    const img=new Image();
    img.src='data:image/jpeg;base64,'+data;
    await img.decode();
    return [img.naturalWidth,img.naturalHeight];
  },bytes.toString('base64'));
  assert.ok(w>0&&h>0);
  if(out)await download.saveAs(path.join(out,name+'.jpg'));
  console.log(name,count+' photographers',w+'x'+h,bytes.length+' bytes');
  return bytes;
}
async function check(browser,origin,offline){
  const single=offline&&(process.argv[2]||(fs.existsSync('旷野之翼.html')&&'旷野之翼.html'));
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},
    deviceScaleFactor:3,offline:!!single,acceptDownloads:true,serviceWorkers:'block'});
  const label=offline?'offline':'web';
  p.setDefaultTimeout(14000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',e=>{if(e.type()==='error'||/Shader Error|CONTEXT_LOST|GL_INVALID/.test(e.text()))errors.push(e.text().slice(0,190))});
  p.on('websocket',ws=>errors.push('Unexpected WebSocket '+ws.url()));
  if(single)p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected connection '+r.url())});
  await p.goto((single?pathToFileURL(path.resolve(single)).href:origin+'/')+'?map=shushan&v='+(offline?'4':'5')+'&season=summer',
    {waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4&&cam.season===1);
  assert.equal(await p.evaluate(()=>PeerDemo.stats().players),1);
  const records=()=>p.evaluate(async()=>({saved:await BirdAlbum.snapshot(),journal,photos}));
  const before=await records();
  await p.tap('#peerBadge');await p.tap('[data-squad="solo"]');
  assert.equal(await p.evaluate(()=>PeerDemo.stats().players),0);
  await p.tap('#peerPhoto');
  await p.tap('#photoSolo');
  assert.equal(await p.locator('#photoPerson option').count(),1);
  await photograph(p,label+'-alone','solo',1);
  await p.tap('#back');await p.tap('#peerDone');
  if(offline&&!single){await p.waitForLoadState('networkidle');await p.context().setOffline(true)}
  await squad(p,3,label);
  const positions=await p.evaluate(()=>PeerDemo.poses());
  // Frame one actual teammate. Patrols can move the others outside the shot.
  await p.evaluate(()=>{
    const {x,z}=PeerDemo.poses().find(q=>Math.hypot(q.x-cam.x,q.z-cam.z)>1.5);
    cam.yaw=Math.atan2(x-cam.x,cam.z-z);
    cam.pitch=Math.atan2(World.footing(x,z)+.88-cam.y,Math.hypot(x-cam.x,z-cam.z));
    World.project();
  });
  await p.tap('#peerPhoto');
  const view=await photograph(p,label,'view',6);
  const lineup=await photograph(p,label,'lineup',6);
  assert.ok(!view.equals(lineup),'Lineup must export a new photograph');
  const action=await photograph(p,label,'action',6);
  assert.ok(!action.equals(lineup),'Raised cameras must change the group shot');
  assert.deepEqual(await p.evaluate(()=>PeerDemo.poses()),positions,'Lineup must leave AI positions intact');
  await p.tap('#close');
  await p.waitForFunction(()=>!dialog.open&&PeerDemo.stats().players===5);
  await p.tap('#af');
  await p.waitForFunction(()=>hold&&!travel&&raised===1);
  await p.tap('#af');
  await p.waitForFunction(()=>!hold&&!travel&&PeerDemo.stats().players===5);
  await p.tap('#peerBadge');await p.tap('#peerPhoto');await p.tap('#photoSolo');
  assert.equal(await p.locator('#photoPerson option').count(),6);
  await p.selectOption('#photoPerson',{index:0});
  const me=await photograph(p,label+'-me','solo',6);
  await p.selectOption('#photoPerson',{index:1});
  const teammate=await photograph(p,label+'-ai','solo',6);
  assert.ok(!me.equals(teammate),'Selecting another photographer must change the portrait');
  await p.tap('#back');await p.waitForSelector('#peerPhoto');await p.tap('#peerDone');
  // Riding from the gate to the ring road parks the bike at the destination.
  await require('./finish-ride.cjs').visit(p,0,q=>p.tap(q));
  assert.ok(await p.evaluate(()=>{
    const parked=JSON.parse(store.get(Shushan.big?'dashuBike':'shushanBike','null'));
    return parked&&World.clear(parked.x,parked.z)&&(Shushan.big?parked.layout===3:parked.z>cam.z)&&
      Math.abs(Math.hypot(parked.x-cam.x,parked.z-cam.z)-1.83)<.01&&
      Math.abs(World.footing(parked.x,parked.z)-World.footing(cam.x,cam.z))<=.49;
  }));
  await p.tap('#rideBike');
  await p.waitForFunction(()=>cam.ride?.kind==='bike'&&$('tripDetail').textContent.includes('2/2'));
  const start=await p.evaluate(()=>[cam.x,cam.z]);
  await p.keyboard.down('w');
  try{await p.waitForFunction(([x,z])=>Math.hypot(cam.x-x,cam.z-z)>3.1,start)}finally{await p.keyboard.up('w')}
  await p.tap('#tripBrake');
  await p.tap('#summitRide');
  await p.waitForFunction(()=>FieldDrive.cruise);
  await require('./finish-ride.cjs')(p,5,{dismount:false});
  await p.waitForFunction(()=>FieldDrive.atPeak()&&!FieldDrive.cruise,null,{timeout:60000});
  await p.tap('#tripPortrait');
  const bike=await photograph(p,label+'-peak','vehicle',6);
  assert.deepEqual(await p.locator('#portraitVehicle option').evaluateAll(options=>options.map(o=>o.value)),['bike']);
  assert.ok(await p.isHidden('#portraitVehicle'));
  const onFoot=await photograph(p,label+'-peak','lineup',6);
  assert.ok(!bike.equals(onFoot),'The bike and on-foot group portraits must differ');
  await p.tap('#close');await p.tap('#tripWalk');
  await p.waitForFunction(()=>!cam.ride&&PeerDemo.stats().players===5);
  await squad(p,2,label);
  await p.tap('#peerPhoto');
  await photograph(p,label+'-pairs','lineup',4);
  await p.tap('#close');
  assert.deepEqual(await records(),before,'People photos must leave the bird album and guide intact');
  await p.close();
}
(async()=>{
  const srv=createServer(),browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    srv.listen(0);await once(srv,'listening');
    const origin='http://127.0.0.1:'+srv.address().port;
    await check(browser,origin,false);
    await check(browser,origin,true);
    assert.deepEqual(errors,[]);
    console.log('PASS web + offline AI portraits, lineup, JPEG downloads, album isolation and lens visibility');
  }finally{
    await browser.close();
    await new Promise(resolve=>srv.close(resolve));
  }
})().catch(e=>{console.error(e,errors);process.exitCode=1});
