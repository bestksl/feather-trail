// Run via the loopback-only server with the test CSP.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 try{
  const page=await browser.newPage({viewport:{width:1050,height:680},reducedMotion:'reduce'});
  const errors=[],calls=[];
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(e.message));
  let offline=true;
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==url.origin)return route.abort();
    calls.push(u.pathname);
    if(offline&&u.pathname==='/assets/11.webp')return route.abort();
    return route.continue();
  });
  await page.addInitScript(()=>{
    localStorage.setItem('xy:body','sony');localStorage.setItem('xy:optic','863');
  });
  await page.goto(url.href+"?map=woods&season=summer");
  await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&group.filter(b=>b.id<30&&!b.guest).length===5);
  assert.deepEqual(await page.evaluate(()=>[CameraKit.body.id,tele,$('loadPercent').textContent,$('loadLeft').textContent]),['sony',800,'100%','0 KB']);
  assert.equal(calls.filter(k=>/\/(sony|nikon|camera)\.webp$/.test(k)).join(','),'/assets/sony.webp');
  assert.ok(await page.evaluate(()=>[9,10].every(id=>Wildlife.ids().includes(id))));
  await page.evaluate(()=>chooseBird(11));
  await page.waitForFunction(()=>$('toast').textContent.includes('重试'));
  offline=false;
  await page.keyboard.press('h');
  await page.waitForFunction(()=>Wildlife.ids().includes(11)&&target===11);
  await page.evaluate(async()=>{
    await Promise.all([locationChange(1,14),locationChange(2,17),locationChange(0,9)]);
  });
  await page.waitForFunction(()=>group.filter(b=>b.id<30&&!b.guest).length===6);
  assert.deepEqual(await page.evaluate(()=>Wildlife.ids().filter(i=>i<30).sort((a,b)=>a-b)),[0,1,2,9,10,11]);
  const keys=new Set();
  for(const [site,total,cold] of [[0,6],[1,6],[2,9],[3,6],[4,9],[4,8,true],[5,3]]){
    if(cold)await page.evaluate(()=>Atlas.follow(20));
    await page.evaluate(site=>locationChange(site),site);
    // On the summer mountain the pitta now rotates in. Bring it in
    // explicitly so all 30 species still exercise their four AF masks.
    if(site===4&&!cold)await page.evaluate(async()=>{
      await World.preload([18]);
      if(!Wildlife.ids().includes(18))Wildlife.exchange(18,null,cam);
    });
    // Count loaded residents, not visible bodies. Night owls stay in the forest.
    await page.waitForFunction(total=>Wildlife.ids().filter(i=>i<30).length===total,total);
    assert.equal(await page.innerText('#loadPercent'),'100%');
    if(site===5)assert.ok(await page.evaluate(()=>!group.some(b=>Wildlife.owlStop(b.id)!=null)));
    const states=await page.evaluate(()=>{
      const original=Wildlife.sample;
      const origin={...cam};
      const rows=[];
      for(const id of Wildlife.ids().filter(i=>i<30)){
        // The artificial perch can already be occupied. Keep the subject
        // under test selected through the normal overlap resolution.
        cam.focusKey=id;
        const stop=Wildlife.owlStop(id);
        const [x,y,z]=stop!=null?Shushan.spots(id,stop)[0]:Trail.perches(cam.place)[0];
        // Mountain gates are now far from the branches. Inspect the same
        // four eye masks from beside the perch, with real occlusion enabled.
        if(cam.place>=4)Object.assign(cam,{x,y:y+.3,z:z+5});
        const a=original(id,clock);
        for(let wing=-1;wing<=2;wing++){
          const action=wing<0?undefined:{enter:1,leave:1,pitch:.11,tip:1-wing,stroke:Math.abs(wing-1),pull:.1,bank:.07};
          Wildlife.sample=(i,t,...rest)=>!rest.length&&i===id?{...a,x,y,z,wing,action,gait:null,dx:1,dz:0,flip:false}:original(i,t,...rest);
          cam.yaw=Math.atan2(x-cam.x,cam.z-z);
          cam.pitch=Math.atan2(y-cam.y,Math.hypot(x-cam.x,z-cam.z));
          let b;
          for(let k=0;k<4;k++){
            b=World.flock(clock).find(o=>o.key===id);
            if(!b)throw Error('Missing subject '+id+' at '+cam.place+', wing '+wing);
            [cam.yaw,cam.pitch]=World.point(b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh);
          }
          World.draw(clock,[b],id,1);
          rows.push([b.maskKey,World.onBird(b,...World.sight()),$('scene').getContext('webgl2').getError()]);
        }
      }
      Wildlife.sample=original;Object.assign(cam,origin);
      return rows;
    });
    assert.equal(states.length,total*4);
    for(const [key,focused,error] of states){
      assert.equal(error,0);assert.equal(focused,true,'Eye AF in mask '+key);keys.add(key);
    }
  }
  assert.equal(keys.size,120);assert.deepEqual(errors,[]);
  assert.ok(!calls.some(path=>/\/flight\d+\.webp$/.test(path)),'legacy flight atlas requested');
  console.log('Saved rig, isolated texture failure + retry, fast site switches, 30 resting + 90 flying eye masks passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
