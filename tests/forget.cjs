// python3 tests/loopback.py tests/forget.cjs
// Only a fresh browser context on the ephemeral loopback origin is allowed.
// Seed a previous-version save before opening the game, then use UI input.
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&!url.username&&!url.password);
url.search='?season=summer&spot=ring';
const old={0:84,3:82,6:87,15:89,18:100,27:94};
const zero=Array(8).fill(0),one=[0,0,0,0,1,0,0,0];

async function seed(localOnly){
  // Real JPEG data for the gallery. Best records can outlive deleted shots.
  const canvas=document.createElement('canvas');canvas.width=32;canvas.height=18;
  const src=canvas.toDataURL('image/jpeg');
  const rows=[];
  function record(bird,place,score,photo=false){
    const time=1700000000000+rows.length,id=String(time);
    const value={bird,place,score,time,id,thumb:src,body:'canon',optic:'zoom',mm:400,
      speed:'1/1250',iso:500,fstop:'F6.3',sharp:score-55,compose:30,size:25,season:1};
    if(photo)value.src=src;
    rows.push([photo?'p:'+id:'j:'+bird,value]);
  }
  record(18,4,99,true);record(18,4,100);
  record(0,3,84,true); // No separate best record, depending on photo import.
  record(6,3,87);record(3,1,82);record(27,5,94);record(15,2,89);
  const putLocal=([key,value])=>localStorage.setItem('xunyu-v1:'+key,JSON.stringify(value));
  if(localOnly)rows.forEach(putLocal);
  else{
    putLocal(rows.pop()); // Legacy saves may span both storage backends.
    await new Promise((resolve,reject)=>{
      const req=indexedDB.open('xunyu-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('album');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('album','readwrite');
        for(const [k,v] of rows)tx.objectStore('album').put(v,k);
        tx.oncomplete=()=>{db.close();resolve()};
        tx.onabort=()=>reject(tx.error);
      };
    });
  }
  // Some site records come from these keys, others only from old photos.
  for(const [key,value] of Object.entries({'xy:body':'nikon','xy:optic':'640',
    'xy:volume':'off','xy:lakeBirds':'6','xy:mountainBirds':'27',unrelated:'keep'}))
    localStorage.setItem(key,value);
  if(localOnly)localStorage.setItem('xy:islandBirds','0');
  return src;
}

async function run(browser,width,height,localOnly){
  const initial=[1,1,2,2,2,0,localOnly?1:0,3];
  const mobile=width<1000,errors=[];
  const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:mobile?2:1,
    isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:false});
  try{
    await ctx.route('**/*',route=>{
      const req=route.request();
      if(req.method()==='GET'&&new URL(req.url()).origin===url.origin)return route.continue();
      errors.push(req.url());return route.abort();
    });
    await ctx.routeWebSocket('**/*',ws=>{errors.push('WebSocket');ws.close()});
    if(localOnly)await ctx.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
    const p=await ctx.newPage(),tap=s=>mobile?p.tap(s):p.click(s);
    const shot=async key=>{
      if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'forget-'+key+width+'.jpg'),quality:94,scale:'css'});
    };
    p.setDefaultTimeout(11000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))});
    await p.goto(new URL('files.js',url).href);
    const jpeg=await p.evaluate(seed,localOnly);
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    const reload=()=>p.reload({waitUntil:'domcontentloaded'});
    async function check(progress,best,total=2){
      await p.waitForFunction(values=>{
        const cards=document.querySelectorAll('#regions .region small');
        return !document.querySelector('#atlas').hidden&&cards.length===7&&
          Array.from(cards).every(el=>Number(el.textContent.match(/\d+/)?.[0])===values[el.parentElement.dataset.scene]);
      },progress);
      const state=await p.evaluate(async jpeg=>{
        const scores=j=>Object.fromEntries(Object.entries(j).map(([id,v])=>[id,v.score]));
        const list=await BirdAlbum.list();
        return [await BirdAlbum.mode(),scores(await BirdAlbum.journal()),scores(journal),
          list.length,list.filter(v=>v.src===jpeg&&v.thumb===jpeg).length,
          ...['xy:body','xy:optic','xy:volume','unrelated'].map(k=>localStorage.getItem(k))];
      },jpeg);
      assert.deepEqual(state,[localOnly?'localStorage':'indexedDB',best,best,total,2,'nikon','640','off','keep']);
    }
    async function forget(total=2){
      await tap('#forget');
      await p.locator('#undoForget').waitFor();
      await check(zero,{},total);
    }
    async function undo(){
      await tap('#undoForget');
      await p.locator('#undoForget').waitFor({state:'hidden'});
    }
    await check(initial,old);
    await p.waitForFunction(()=>[...document.querySelectorAll('#atlasView,.region img')].every(im=>im.complete&&im.naturalWidth));
    await shot('home');
    await forget();await shot('undo');await undo();await check(initial,old);
    await reload();await check(initial,old);
    await forget();await reload();await check(zero,{});
    console.log(width,'legacy photo import, deleted best, all maps, undo and repeated reset passed');

    await tap('#enterSite');await tap('#startGame');
    await p.waitForFunction(()=>ready&&cam.place===4&&!dialog.open);
    assert.ok(await p.evaluate(()=>Math.hypot(cam.x,cam.z-16)<.01));
    await p.waitForFunction(()=>ready&&cam.place===4&&group.some(o=>o.id===18&&o.visible));
    assert.deepEqual(await p.evaluate(()=>[CameraKit.body.id,CameraKit.optic.id,turned,target]),
      ['nikon','640',width<height,18]);
    await tap('#book');
    assert.match(await p.textContent('#panelMeta'),/^0\s*\/\s*360/);
    assert.doesNotMatch(await p.textContent('.birdGrid'),/最佳/);
    await tap('#close');await tap('#album');
    assert.equal(await p.locator('[data-shot]').count(),2);
    await tap('[data-shot="1"]');
    assert.equal(await p.textContent('#panelTitle'),'仙八色鸫');
    assert.equal(await p.textContent('.points strong'),'99');
    await p.waitForFunction(()=>document.querySelector('.photo img').naturalWidth===32);
    await tap('#close');
    // Focus on the same bird's body, deliberately below its old 100 points.
    const pt=await p.evaluate(()=>{
      const b=group.find(o=>o.id===18);
      const x=b.left+b.sw*(.5+b.eye[0])*.5,y=b.sy+b.sh*.43;
      if(!World.onBird(b,x,y))throw new Error('Expected a clear view of bird 18');
      return turned?{x:innerWidth-y,y:x}:{x,y};
    });
    const cdp=mobile?await ctx.newCDPSession(p):null;
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const finger={id:1,...pt};
    if(mobile)await touch('touchStart',finger);
    else{await p.mouse.move(pt.x,pt.y);await p.mouse.down({button:'right'})}
    await p.waitForFunction(()=>lock===18&&!travel);
    if(mobile){
      const r=await p.locator('#shutter').boundingBox();
      await touch('touchStart',finger,{id:2,x:r.x+r.width/2,y:r.y+r.height/2});
    }else await p.keyboard.press('Space');
    await p.waitForFunction(()=>!shooting&&photos.length===3);
    if(mobile)await touch('touchEnd');else await p.mouse.up({button:'right'});
    await p.waitForFunction(()=>!hold&&!travel);
    const score=await p.evaluate(()=>photos[0].score);
    assert.ok(score>0&&score<99,'new score '+score);
    assert.match(await p.textContent('#receiptTitle'),/新鸟种/);
    await tap('#book');
    assert.match(await p.textContent('#panelMeta'),/^1\s*\/\s*360/);
    await tap('[data-state=lit]');
    assert.ok((await p.textContent('[data-id="18"]')).includes('最佳 '+score+' 分'));
    await tap('#close');await tap('#place');
    const next={18:score};
    await check(one,next,3);
    await forget(3);await undo();await check(one,next,3);
    await reload();await check(one,next,3);
    if(!mobile){
      await forget(3);
      const start=Date.now();
      await p.locator('#undoForget').waitFor({state:'hidden',timeout:12500});
      assert.ok(Date.now()-start>9000,'undo expired early');
      await reload();await check(zero,{},3);
    }
    assert.deepEqual(errors,[]);
    console.log(width,height,localOnly?'localStorage':'IndexedDB + fallback','new score',score,
      'gear, gallery, recapture, reset and second undo passed');
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{
    await run(browser,1366,768,false);
    await run(browser,844,390,false);
    await run(browser,320,568,true);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
