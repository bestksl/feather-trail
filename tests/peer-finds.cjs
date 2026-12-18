// Exercise the rare roll without altering birds, timing, camera or collision tests.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=new URL(process.env.TEST_URL||'http://127.0.0.1:60778/');
assert.equal(url.hostname,'127.0.0.1');
url.search='?map=autumn';
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},deviceScaleFactor:2});
    const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready);
    assert.equal(await p.isVisible('header .brand'),false);
    assert.equal(await p.textContent('#placeName'),'金秋湖畔');
    assert.ok(await p.evaluate(()=>Math.abs($('place').getBoundingClientRect().left-document.querySelector('header').getBoundingClientRect().left)<2));
    await p.evaluate(()=>{
      const step=AiFlock.step;
      AiFlock.step=(...args)=>{
        const original=Math.random;
        try{Math.random=()=>0;step(...args)}
        finally{Math.random=original}
      };
    });
    const hint=p.locator('#peerFind');
    await hint.waitFor({timeout:45000});
    assert.match(await hint.innerText(),/我拍到了.+[\s\S]*米/);
    assert.equal(await hint.evaluate(e=>getComputedStyle(e).pointerEvents),'none');
    const angle=()=>p.evaluate(()=>parseFloat($('peerFind').querySelector('svg').style.transform.slice(7)));
    const first=await angle();
    if(process.env.XY_CAPTURE)await p.screenshot({path:process.env.XY_CAPTURE+'/discovery.jpg',scale:'css',quality:95});
    console.log(await hint.innerText(),await p.evaluate(()=>PeerDemo.poses()));
    await p.evaluate(()=>{cam.yaw+=Math.PI/2;World.project()});
    await p.waitForFunction(a=>Math.abs(parseFloat($('peerFind').querySelector('svg').style.transform.slice(7))-a)>45,first,{timeout:3000});
    const delta=(first-await angle()+360)%360;
    assert.ok(delta>65&&delta<115,'updated bearing '+delta);
    await hint.waitFor({state:'hidden',timeout:18000});
    assert.equal(await p.evaluate(()=>photos.length),0);
    assert.deepEqual(errors,[]);
    console.log('PASS map first, ally discovery bearing, expiry and no changes to album');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
