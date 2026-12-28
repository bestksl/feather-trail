// node tests/isolated.cjs tests/activity-browser.cjs after build:online
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'../dist/online');
const {build}=require(base+'/version.json');
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    const errors=[],requests=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!=='https://wild.test')return route.abort();
      const file=url.pathname;
      if(file==='/api/me')return route.fulfill({json:{enabled:true,user:null}});
      if(file==='/api/activity'){
        requests.push(req.headers());
        return route.fulfill({status:requests.filter(r=>r['x-activity-mode']==='guest').length===1?503:204,body:''});
      }
      if(file==='/web-update.js'){
        // Local fixture only. Exercise the non-automation branch without
        // touching a real analytics endpoint or changing the browser UA.
        const src=fs.readFileSync(base+file,'utf8').replace('navigator.webdriver||','');
        return route.fulfill({contentType:'text/javascript',body:src});
      }
      return route.fulfill({path:path.join(base,file==='/'?'index.html':file)});
    });
    await p.goto('https://wild.test/?map=shushan&season=summer&v='+build,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
    assert.ok(requests.every(r=>r['x-activity-mode']==='progress'));
    const rate=()=>p.evaluate(()=>new Promise(resolve=>{
      let frames=0,first=performance.now();
      function tick(t){
        if(t-first>=2200)resolve({callback:Math.round(frames*1000/(t-first)),game:FramePace.rate});
        else{frames++;requestAnimationFrame(tick)}
      }
      requestAnimationFrame(tick);
    }));
    const before=await rate();
    await p.evaluate(()=>{journal[11]={bird:11,score:90,site:4}});
    await p.keyboard.press('w');
    const during=await rate();
    await p.waitForTimeout(2500);
    const active=requests.filter(r=>r['x-activity-mode']==='guest');
    assert.equal(active.length,2);
    assert.equal(requests.reduce((bits,r)=>bits|Number(r['x-flow']),0),31);
    assert.equal(active[1]['x-flow'],active[0]['x-flow']);
    assert.equal(active[1]['x-guest-key'],active[0]['x-guest-key']);
    assert.equal(active[0]['x-activity-mode'],'guest');
    assert.match(active[0]['x-guest-key'],/^[a-f0-9]{32}$/);
    assert.equal(active[0]['x-guest-birds'],'0008'+'00'.repeat(126));
    await p.tap('#settingsBtn');
    await p.tap('#releaseNotes summary');
    const movie=p.locator('#releaseNotes a.fieldFilm');
    assert(await movie.isVisible());
    assert.equal(await movie.getAttribute('href'), 'together-1228.mp4');
    assert.equal(await movie.getAttribute('target'), '_blank');
    assert.equal(await p.locator('#releaseNotes p:visible').count(),3);
    await p.tap('.activityPrefs:has(#activityOpt) summary');await p.tap('#activityOpt');
    assert.equal(await p.evaluate(()=>window.PlayerActivity.enabled),false);
    await p.tap('#resumeGame');
    const after=await rate();
    assert.deepEqual(errors,[]);
    console.log({before,during,after,pings:requests.length});
  }finally{await browser.close()}
})();
