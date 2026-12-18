// Run via tests/loopback.py or with no URL against the standalone page.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve('旷野之翼.html')).href;
assert.match(url,/^(file:\/\/|http:\/\/127\.0\.0\.1:)/);
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,
      reducedMotion:'reduce',offline:url.startsWith('file:')});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const note=p.locator('#birdNote'),fact=()=>p.textContent('#birdFact');
    await p.goto(url);
    await p.waitForFunction(()=>!document.getElementById('homeGuide').disabled);
    assert.ok(await note.isHidden());
    // Hold the first scene until a second note appears, then exercise retry.
    await p.evaluate(()=>{
      const preload=World.preload;
      World.preload=(keys,priority)=>{
        if(priority!=='high')return preload(keys,priority);
        World.preload=preload;
        return new Promise((_,reject)=>window.failScene=()=>reject(Error('test')));
      };
    });
    await p.tap('#moonlight');await p.tap('#enterSite');await p.tap('#startGame');
    await p.waitForFunction(()=>!!window.failScene);
    assert.ok(await note.isVisible());
    const first=await fact();
    await p.waitForFunction(s=>$('birdFact').textContent!==s,first,{timeout:12000});
    const second=await fact();
    await p.evaluate(()=>failScene());
    await p.waitForSelector('#retry');
    assert.ok(await note.isHidden());
    await p.tap('#retry');
    await p.waitForFunction(()=>ready&&cam.place===5);
    const third=await fact();
    assert.equal(new Set([first,second,third]).size,3);
    assert.ok(await note.isVisible());
    await p.tap('#place');await p.tap('#returnSite');
    assert.ok(await note.isHidden());
    assert.equal(await fact(),third);
    await p.goto(url+'?map=night');
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
    const fourth=await fact();
    // Loading from a direct URL remembers the previous visits, including
    // failed ones. Check the reshuffle boundary and the current season.
    const more=await p.evaluate(()=>{
      const next=site=>{Atlas.loading(site);return $('birdFact').textContent};
      const rows=[next(5),next(5),next(5)];
      Atlas.follow(20);
      for(let i=0;i<16;i++){
        const s=next(4);
        if(!Wildlife.lineup(4,Atlas.season).some(id=>s.includes(birds[id].name)))throw Error(s);
      }
      Atlas.arrived();
      return rows;
    });
    const night=[first,second,third,fourth,...more];
    for(const s of night)assert.match(s,/领角鸮|斑头鸺鹠|夜鹭/);
    assert.equal(new Set(night.slice(0,6)).size,6);
    assert.notEqual(night[5],night[6]);
    await p.waitForSelector('#birdNote',{state:'hidden',timeout:6500});
    await p.tap('#place');await p.tap('[data-scene="1"]');await p.tap('#enterSite');await p.tap('#startGame');
    await p.waitForFunction(()=>ready&&cam.place===1);
    assert.ok(await note.isVisible());
    assert.match(await fact(),/暗绿绣眼鸟|树麻雀|红嘴蓝鹊|红耳鹎|白头鹎|红嘴相思鸟/);
    await p.keyboard.press('w');
    assert.ok(await note.isHidden());
    assert.deepEqual(errors,[]);
    console.log('Bird notes passed: rotation, retry, reload, seasonal selection, timeout and dismissal');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
