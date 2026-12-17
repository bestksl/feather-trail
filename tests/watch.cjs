// Advance virtual observation time only. Entry, encounter draws, eye AF and
// photo persistence use the game as shipped.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    let seed=88777;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await p.goto(url.href);
  const shot=async name=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'watch-'+name+'.jpg'),quality:94});
  };
  await p.click('#homeGuide');await p.fill('#findBird','疣鼻天鹅');
  await p.click('[data-id="31"]');await p.click('#follow');
  await p.waitForFunction(()=>ready&&cam.place===3&&target===31);
  const found=await p.evaluate(async()=>{
    for(let i=0;i<60;i++){
      if(Wildlife.ids().includes(target))return [i,group.filter(b=>b.id>=30).length];
      clock+=16;await new Promise(r=>setTimeout(r,125));
    }
  });
  assert.ok(found&&found[1]<=3);
  await p.evaluate(()=>{
    const b=group.find(b=>b.id===target);
    cam.x=Math.max(-11,Math.min(11,b.x));cam.z=5;
    cam.yaw=Math.atan2(b.x-cam.x,cam.z-b.z);cam.pitch=World.bearing(b.x,b.y,b.z).el;
    group=World.flock(clock);
    const a=group.find(o=>o.id===target);
    lift('button',a.left+a.eye[0]*a.sw,a.sy+a.eye[1]*a.sh);
  });
  await p.waitForFunction(()=>lock===31&&!travel);await shot('eye');
  await p.keyboard.press('Space');
  await p.waitForFunction(()=>photos.length===1&&!shooting);
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>!hold&&!travel);
  await p.reload();await p.click('#homeGuide');
  await p.selectOption('#pageJump','2');
  await p.waitForFunction(()=>[...document.querySelectorAll('.birdCard img')].every(i=>i.complete&&i.naturalWidth));
  await shot('guide');
  assert.equal(await p.locator('.birdCard.lit').count(),1);
  assert.deepEqual(await p.evaluate(()=>[+photos[0].bird,lakeRecords.has(31),journal[31].id===photos[0].id]),[31,true,true]);
  await p.click('[data-id="31"]');await p.waitForTimeout(260);await shot('best');
  assert.deepEqual(errors,[]);
  console.log('Watch from home, random rotation, legal AF, photo and reload passed',found);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
