'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'../dist/online');
const {build}=require(path.join(root,'version.json'));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const nginx=fs.readFileSync(root+'-version.conf','utf8');
assert(nginx.includes(build)&&!nginx.includes('__BUILD__'));
assert(fs.readFileSync(root+'-routes.conf','utf8').includes('web-reload.js'));
assert.ok(html.includes('id="launchBuild">'+build.slice(0,8)));
assert.equal((html.match(/<article class="entry">/g)||[]).length,3);
const movie=html.match(/<a class="fieldFilm" href="([\w.-]+\.mp4)"/)?.[1];
assert(movie&&fs.existsSync(path.join(root,movie)));
assert(fs.readFileSync(root+'-routes.conf','utf8').includes('location = /'+movie+' {'));
assert(!html.includes('src="'+movie+'"'));
const resources=html.match(/data-resources="([^"]+)"/)[1].split(' ');
assert.deepEqual(resources,[...html.matchAll(/(?:href|src)="([^"?]+\.(?:js|css))\?/g)]
  .map(m=>m[1]).filter(name=>name!=='web-update.js'));
const scenes=html.match(/data-scenes="([^"]+)"/)[1].split(' ').map(url=>url.split('?')[0]);
assert.deepEqual(scenes,['boot-mountain.js','boot-island.js','heng.js','boot-beiyan.js']);
assert.ok(scenes.every(name=>!resources.includes(name)));
const manifest={};
require('node:vm').runInNewContext(fs.readFileSync(path.join(root,'files.js'),'utf8'),
  {window:manifest,URL,document:{currentScript:{src:'https://wild.test/files.js?v='+build}}});
for(const [key,file] of [['flora','microflora.js'],['photo','photo-worker.js']]){
  const rev=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex').slice(0,20);
  assert.equal(manifest.XY_FILES.workers[key],file+'?v='+rev);
  assert.ok(nginx.includes('"/'+file+':'+rev+'" 1;'));
  assert.ok(!resources.includes(file),'worker must not block the picker');
}
for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.gz'))){
  assert.deepEqual(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,name))),
    fs.readFileSync(path.join(root,name.slice(0,-3))));
}
const prior='aaaaaaaaaaaaaaaa',host='https://wild.test/';
const mime={'.js':'application/javascript','.css':'text/css','.webp':'image/webp','.m4a':'audio/mp4'};
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
    const errors=[],reads=[],models=[];
    await p.context().addCookies([{name:'sessionProbe',value:'test',url:host,httpOnly:true,secure:true}]);
    await p.addInitScript(()=>{
      const original=window.fetch;
      window.fetch=(input,options)=>{
        if(input==='/api/me'){
          const request=new Request(input,options);
          window.sessionFetch=[request.credentials,request.cache,request.redirect];
        }
        if(String(input).endsWith('/version.json'))window.versionCache=new Request(input,options).cache;
        return original(input,options);
      };
    });
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/violates.*Content Security Policy/i.test(m.text()))errors.push(m.text())});
    const headers={'Content-Security-Policy':"default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
    let release=prior,loads=0,checks=0,legacy=false;
    await p.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(url.origin!==new URL(host).origin)return route.abort();
      const file=url.pathname.slice(1);
      if(!file||file==='index.html'){
        loads++;
        if(legacy){
          legacy=false;
          return route.fulfill({contentType:'text/html',headers,body:'<body><script src="files.js"></script></body>'});
        }
        return route.fulfill({contentType:'text/html',headers,body:loads===1?html.replaceAll(build,prior):html});
      }
      if(file==='files.js'&&!url.search)return route.fulfill({path:path.join(root,'web-reload.js'),contentType:mime['.js']});
      if(file==='version.json'){
        checks++;

        return release?route.fulfill({json:{game:'feather-trail',build:release}}):route.fulfill({status:503});
      }
      if(file==='forest-mesh.js')models.push(loads);
      if(file==='api/me'){
        reads.push([loads,req.method(),(await req.headerValue('cookie'))?.includes('sessionProbe=test')]);
        return route.fulfill({json:{enabled:false},headers:{'Cache-Control':'no-store'}});
      }
      if(file.startsWith('api/'))return route.fulfill({json:{enabled:false}});
      if(file==='live/status')return route.fulfill({json:{capacity:6,count:0}});
      if(/\.(js|css)$/.test(file)){
        const tied=/^(session|files|game|web-update|forest-mesh)\.js$/.test(file);
        const expected=tied?(loads===1?prior:build):require('node:crypto').createHash('sha256')
          .update(fs.readFileSync(path.join(root,file))).digest('hex').slice(0,20);
        assert.equal(url.searchParams.get('v'),expected,file);
        if(!tied)assert.ok(nginx.includes('"/'+file+':'+expected+'" 1;'));
      }
      return route.fulfill({path:path.join(root,file),contentType:mime[path.extname(file)]||'application/octet-stream'});
    });
    await p.goto(host+'?map=woods&v=138ef4d#trail');
    await p.waitForFunction(()=>!!window.BirdAlbum&&document.getElementById('enterSite'));
    assert.deepEqual(await p.evaluate(()=>window.sessionFetch),['same-origin','no-store','error']);
    assert.deepEqual(reads,[[1,'GET',true]]);
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.build),prior);
    await p.evaluate(()=>localStorage.setItem('save-test','present'));
    const check=async()=>{
      const reply=p.waitForResponse(r=>r.url().endsWith('/version.json'));
      await p.evaluate(()=>window.dispatchEvent(new Event('online')));
      await reply;await p.waitForTimeout(150);
    };
    release=null;await check();
    release='not-a-version';await check();
    assert.equal(loads,1);assert.equal(await p.evaluate(()=>window.versionCache),'no-store');
    // A room warning also reaches clients that don't poll in the background.
    // Simulate an exposure in progress, then a match starting in the countdown.
    await p.waitForFunction(()=>typeof window.webRefreshBlocker==='function'&&ready);
    assert.ok(await p.evaluate(()=>TrailGS.active&&Array.from(GREEN).every(Boolean)));
    assert.deepEqual(models,[1]);
    await p.waitForSelector('#whatsNew');
    assert.equal(await p.locator('#whatsNew p').count(),3);
    // Before any pointerdown dismisses the notes, the whole album must be clear.
    assert.ok(await p.evaluate(()=>{
      const album=$('album').getBoundingClientRect(),note=$('whatsNew').getBoundingClientRect();
      return note.top>=album.bottom&&$('album').contains(document.elementFromPoint(
        album.left+album.width/2,album.top+album.height/2));
    }));
    await p.keyboard.press('q');await p.waitForFunction(()=>hold&&!travel);
    assert.equal(await p.isVisible('#whatsNew'),false);
    await p.keyboard.press('q');await p.waitForFunction(()=>!hold&&!travel);
    await p.locator('#whatsNew button').click();
    await p.evaluate(()=>window.WebRelease.show());
    assert.equal(await p.locator('#whatsNew').count(),0);
    await p.evaluate(()=>{shooting=true});
    release=build;
    await p.evaluate(()=>window.dispatchEvent(new Event('game-update')));
    await p.waitForFunction(()=>document.querySelector('#releaseStatus')?.textContent.includes('保存后'));
    await p.evaluate(()=>{shooting=false});
    await p.waitForFunction(()=>document.querySelector('#releaseStatus')?.textContent.includes('自动刷新'));
    assert.ok(await p.evaluate(()=>{BirdRace.prepare(true,60);BirdRace.arrive();return BirdRace.running}));
    await p.waitForFunction(()=>document.querySelector('#releaseStatus')?.textContent.includes('本局结束'));
    assert.equal(loads,1);
    await p.evaluate(()=>BirdRace.tick(clock+61));
    await p.waitForFunction(b=>document.documentElement.dataset.build===b,build,{timeout:15000});
    await p.waitForLoadState('load');
    assert.equal(await p.evaluate(()=>localStorage.getItem('save-test')),'present');
    assert.equal(new URL(p.url()).searchParams.get('v'),build);
    assert.equal(new URL(p.url()).searchParams.get('map'),'woods');
    assert.equal(new URL(p.url()).hash,'#trail');
    assert(!p.url().includes('ft_refresh'));
    await p.waitForSelector('#whatsNew');
    assert.equal(await p.evaluate(()=>localStorage.getItem('xy:lastRelease')),build);
    await check();assert.equal(loads,2);
    legacy=true;
    await p.goto(host+'?v=abc1234&map=woods#field',{waitUntil:'commit'});
    await p.waitForURL(u=>u.searchParams.get('v')===build&&u.hash==='#field');
    await p.waitForFunction(b=>document.documentElement.dataset.build===b,build);
    assert.equal(new URL(p.url()).searchParams.get('map'),'woods');
    assert.equal(await p.evaluate(()=>localStorage.getItem('save-test')),'present');
    assert.equal(loads,4);
    await p.waitForFunction(()=>window.FieldAccount&&FieldAccount.ready);
    assert.deepEqual(reads,[[1,'GET',true],[2,'GET',true],[4,'GET',true]]);
    // Let the direct visit finish writing its own release marker before
    // simulating a returning player. Account readiness precedes scene entry.
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&window.XY_ENTERED);
    // The picker hides the walking HUD. Its CSS must leave release notes visible.
    await p.evaluate(()=>localStorage.setItem('xy:lastRelease','old'));
    await p.goto(host+'?v='+build);
    await p.waitForSelector('#atlas:not([hidden]) #enterSite:enabled');
    assert.equal(await p.evaluate(()=>FieldLoad.film?.getAttribute('href')),movie);
    assert.equal(await p.evaluate(name=>performance.getEntriesByType('resource').some(e=>e.name.endsWith(name)),movie),false);
    await p.waitForSelector('#whatsNew');
    await p.tap('#whatsNew button');
    await p.reload();
    await p.waitForSelector('#enterSite:enabled');
    assert.equal(await p.locator('#whatsNew').count(),0);
    // The default mountain cover has its own small card, even after visiting night mode.
    const mountainCover=async()=>{
      await p.waitForSelector('#atlasView[data-cover=dashutrip]:visible');
      const card=p.locator('[data-scene="4"] img');
      await card.evaluate(img=>img.decode());
      assert.match(await card.getAttribute('src'),/menudashu\.webp\?v=[a-f0-9]{12}$/);
    };
    await mountainCover();
    await p.tap('#moonlight');await p.waitForSelector('#atlasView[data-cover=night]:visible');
    await p.tap('#sunrise');await mountainCover();
    // The mountain shares only fern #2. Enter without the forest data, then
    // check a live switch fetches the deferred meshes once at full detail.
    const count=models.length;
    await p.tap('#enterSite');await p.tap('#startGame');
    await p.waitForFunction(()=>ready&&cam.place===4);
    assert.equal(models.length,count);
    assert.equal(await p.evaluate(()=>document.getElementById('loadView').dataset.cover),'dashutrip');
    assert.deepEqual(await p.evaluate(()=>[SceneQuality.level,Array.from(GREEN,Boolean)]),['high',[false,false,true]]);
    await p.evaluate(()=>locationChange(0));
    assert.ok(await p.evaluate(()=>ready&&cam.place===0&&TrailGS.active&&Array.from(GREEN).every(Boolean)));
    assert.equal(models.length,count+1);
    await p.evaluate(()=>locationChange(1).then(()=>locationChange(0)));
    assert.equal(models.length,count+1);
    assert.deepEqual(errors,[]);
    console.log('PASS online build',build,'version checks',checks,'navigations',loads,'UI, storage and deep links intact');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
