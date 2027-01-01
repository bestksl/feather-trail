// Verify every location-specific request against the current map. Use the
// regular interface to ask for directions. As in finish-ride.cjs only the
// vehicle simulation is accelerated. The destination and shutter stay live.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
url.searchParams.set('season','summer');
async function follow(p,name){
  await p.click('[data-po="mark"]');
  await p.waitForFunction(n=>Waypoint.goal?.name===n&&FieldMap.visible&&!FieldDrive.trip,name);
  await p.click('#navAuto');
  await p.waitForFunction(()=>!Waypoint.planning,null,{timeout:30000});
  await p.evaluate(()=>{
    if(!FieldDrive.cruise)throw Error('No route to '+Waypoint.goal?.name);
    let steps=0;
    while(FieldDrive.cruise&&++steps<=25000)FieldDrive.step(0,0,.06);
    if(FieldDrive.cruise)throw Error('Ride did not reach destination');
  });
  await p.click('#tripWalk');
  await p.waitForFunction(()=>!dialog.open&&!cam.ride&&!travel&&!FieldDrive.cruise);
}
async function check(p,j,first){
  const act=(k,v)=>p.click('[data-po="'+k+'"][data-value="'+v+'"]');
  await p.click(first?'#postOpen':'#task');
  await p.click('[data-po="jobs"]');await act('group',j.group);await act('job',j.id);
  await act('go',j.site);
  await p.waitForFunction(i=>ready&&cam.place===i&&!dialog.open&&!travel,j.site,{timeout:75000});
  await p.click('#task');
  if(await p.isVisible('[data-po="mark"]'))await follow(p,j.stop);
  else await act('go',j.site);
  const d=await p.evaluate(j=>{
    const stations=cam.place===4?Shushan.stations:Trail.parks[cam.place].stations;
    const pt=stations.find(pt=>pt.name===j.stop);
    return World.metres(Math.hypot(pt.x-cam.x,pt.z-cam.z));
  },j);
  assert.ok(d<=j.r,j.stop+' out of range, '+d+' m');
  await p.waitForTimeout(200);
  if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,j.id+'-site.jpg'),quality:91});
  const n=await p.evaluate(()=>photos.length);
  await p.mouse.move(640,360);await p.keyboard.press('q');await p.waitForFunction(()=>hold&&!travel);
  await p.keyboard.press('Space');await p.waitForFunction(n=>!shooting&&photos.length>n,n);
  await p.keyboard.press('q');await p.waitForFunction(()=>!hold&&!travel);
  const {pages,receipts}=await p.evaluate(()=>JSON.parse(localStorage.getItem(FieldAccount.key('field-letters-v1'))));
  assert.equal(pages.length,0);
  assert.ok(receipts[j.id],'No receipt for '+j.stop);
  console.log('PASS',j.site,j.stop,'distance',d.toFixed(2),'m','radius',j.r);
}
(async()=>{
  const b=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    const p=await b.newPage({viewport:{width:1280,height:720},offline:url.protocol==='file:',serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    p.setDefaultTimeout(11000);
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>!$('postOpen').disabled,null,{timeout:50000});
    const cases=await p.evaluate(()=>Letters.stops.map(x=>({id:x.id,group:x.group,site:x.sites[0],stop:x.stop,r:x.r})));
    assert.equal(cases.length,10);
    for(const [i,j] of cases.entries())await check(p,j,i===0);
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
