// python3 tests/loopback.py tests/webverify.cjs
// Fresh contexts, same-origin read-only requests, no credentials or TLS bypass.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.ok(!url.username&&!url.password&&url.protocol==='http:'&&url.hostname==='127.0.0.1',
  'Expected a loopback HTTP URL');
url.searchParams.set('map','woods');
assert.ok(!url.searchParams.has('classic'),'The smoke test requires the GS scene');

async function verify(browser,mobile){
  const started=Date.now();
  const viewport=mobile?{width:844,height:390}:{width:1366,height:768};
  const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,
    serviceWorkers:'block',acceptDownloads:false,reducedMotion:'reduce'});
  const problems=[],resources=new Map(),result={device:mobile?'landscape-touch':'desktop'};
  await context.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(!['GET','HEAD'].includes(req.method())||u.origin!==url.origin){
      problems.push('Blocked '+req.method()+' '+u.origin+u.pathname.slice(0,100));
      return route.abort();
    }
    return route.continue();
  });
  if(context.routeWebSocket)await context.routeWebSocket('**/*',ws=>{
    problems.push('WebSocket blocked');ws.close();
  });
  try{
    const p=await context.newPage();
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>problems.push(e.message.slice(0,300)));
    p.on('console',m=>{
      if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST|WebGL: INVALID|Shader Error|content security policy|林地载入失败/i.test(m.text()))
        problems.push(m.text().slice(0,300));
    });
    p.on('requestfailed',req=>problems.push(new URL(req.url()).pathname+' '+req.failure()?.errorText));
    p.on('response',res=>{
      const u=new URL(res.url());
      if(!/^https?:$/.test(u.protocol))return;
      if(u.origin!==url.origin||!res.ok())problems.push(res.status()+' '+u.origin+u.pathname);
      const type=res.headers()['content-type']||'';
      if(u.pathname.endsWith('.js')&&!/javascript|ecmascript/i.test(type))problems.push('Script MIME '+u.pathname+': '+type);
      resources.set(u.pathname.split('/').pop(),type);
    });
    await p.addInitScript(()=>{
      window.__xyViolations=[];
      document.addEventListener('securitypolicyviolation',e=>window.__xyViolations.push(e.effectiveDirective+' '+e.blockedURI.slice(0,100)));
      document.addEventListener('webglcontextlost',()=>window.__xyViolations.push('context lost'),true);
    });
    const response=await p.goto(url.href,{waitUntil:process.env.XY_SAMPLE?'commit':'domcontentloaded',timeout:90000});
    assert.ok(response?.ok()&&new URL(p.url()).origin===url.origin,'HTTP document failed');
    if(process.env.XY_SAMPLE){
      await p.waitForSelector('#loadPercent',{state:'attached'});
      result.progress=[];
      while(await p.evaluate(()=>!document.querySelector('#loading').hidden)){
        const state=await p.evaluate(()=>['loadTech','loadPercent','loadGot','loadLeft'].map(k=>document.getElementById(k)?.textContent));
        result.progress.push(state);
        if(!result.photo&&parseInt(state[1])>=36){
          await p.screenshot({path:'work/'+result.device+'-start.jpg',quality:94,scale:'css'});
          result.photo=true;
        }
        if(Date.now()-started>48000)break;
        await p.waitForTimeout(450);
      }
    }
    result.csp=!!response.headers()['content-security-policy'];
    if(process.env.XY_REQUIRE_CSP)assert.ok(result.csp,'Missing test Content-Security-Policy');
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&group.length&&document.querySelector('#loading').hidden,null,{timeout:90000});
    result.readyMs=Date.now()-started;
    console.error(result.device,'playable',result.readyMs);
    async function inspect(){
      // Replacing the progressive point buffer clears its instance count
      // until the next animation frame has culled and sorted the new data.
      const state=await p.evaluate(async()=>{
        for(let frame=0;frame<5&&TrailGS.active&&!TrailGS.stats().visible;frame++)
          await new Promise(resolve=>requestAnimationFrame(resolve));
        const gl=document.querySelector('#scene').getContext('webgl2');
        return {name:document.querySelector('#placeName').textContent.trim(),active:TrailGS.active,
          ...TrailGS.stats(),bytes:window.XY_GS?.byteLength,expectedBytes:GROVE.count*16,
          gl:gl?.getParameter(gl.VERSION),lost:gl?.isContextLost(),error:gl?.getError(),
          coarse:matchMedia('(pointer:coarse)').matches,buffer:[gl?.drawingBufferWidth,gl?.drawingBufferHeight],
          dims:[cam.w,cam.h],cspErrors:window.__xyViolations.slice()};
      });
      assert.equal(state.name,'林荫步道');assert.ok(state.active,'GS fallback detected');
      assert.match(state.gl,/WebGL 2/i);assert.equal(state.error,0);assert.equal(state.lost,false);
      assert.ok(state.bytes>=state.count*16&&state.bytes<=state.expectedBytes);
      assert.deepEqual(state.cspErrors,[]);assert.equal(state.coarse,mobile);
      assert.deepEqual(state.dims,[viewport.width,viewport.height]);
      assert.ok(state.count>0&&state.visible>0&&state.visible<=state.count);
      return state;
    }
    result.start=await inspect();
    assert.equal(result.start.quality,'high');
    if(process.env.XY_SAMPLE)await p.screenshot({path:'work/'+result.device+'-play.jpg',quality:94,scale:'css'});
    const initial=await p.evaluate(()=>cam.z);
    const moved=()=>p.waitForFunction(z=>cam.z<z-.13,initial,{timeout:5500});
    let touch;
    if(mobile){
      const cdp=await context.newCDPSession(p);
      touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      const box=await p.locator('#stick').boundingBox();assert.ok(box);
      const left={id:1,x:box.x+box.width/2,y:box.y+box.height/2};
      await touch('touchStart',left);
      try{await touch('touchMove',{...left,y:left.y-35});await moved()}
      finally{await touch('touchEnd')}
    }else{
      await p.keyboard.down('w');try{await moved()}finally{await p.keyboard.up('w')}
    }
    result.movedMetres=+(initial-await p.evaluate(()=>cam.z)).toFixed(3);
    const toggle=async previous=>{
      if(mobile)await p.tap('#density');else await p.keyboard.press('g');
      await p.waitForFunction(q=>TrailGS.quality!==q&&TrailGS.stats().visible>0,previous.quality);
      const state=await inspect();
      assert.equal(state.quality,previous.quality==='high'?'low':'high');
      assert.ok(state.count>0);
      return state;
    };
    const next=await toggle(result.start),restored=await toggle(next);
    result.density=[result.start.count,next.count,restored.count];
    assert.equal(result.start.quality,restored.quality);
    // Read a visible eye as a target. Drive the viewfinder with real input.
    // Movement can flush the first bird. Wait for a real unobstructed eye
    // instead of assuming a bird will be perched on one particular frame.
    const eye=await p.waitForFunction(()=>{
      for(const bird of group.filter(o=>o.visible&&!o.flight).sort((a,b)=>a.depth-b.depth)){
        const x=bird.left+bird.sw*bird.eye[0],y=bird.sy+bird.sh*bird.eye[1];
        if(document.elementFromPoint(x,y)?.id==='scene'&&World.onBird(bird,x,y))return {key:bird.key,x,y};
      }
      return null;
    },null,{timeout:8000});
    const b=await eye.jsonValue();
    await eye.dispose();
    async function align(gain){
      for(let i=0;i<5;i++){
        const [dx,dy]=await p.evaluate(id=>{
          const o=group.find(q=>q.key===id);
          return [o.left+o.sw*o.eye[0]-cam.w/2,o.sy+o.sh*o.eye[1]-cam.h/2];
        },b.key);
        if(Math.hypot(dx,dy)<4)break;
        const x=Math.max(-140,Math.min(130,dx/gain)),y=Math.max(-90,Math.min(90,dy/gain));
        await touch('touchStart',{x:508,y:181,id:2});
        for(let k=1;k<=3;k++)await touch('touchMove',{x:508+x*k/3,y:181+y*k/3,id:2});
        await touch('touchEnd');await p.waitForTimeout(95);
      }
    }
    if(mobile){await align(1.25);await p.tap('#af')}
    else{await p.mouse.move(b.x,b.y);await p.mouse.down({button:'right'})}
    await p.waitForFunction(()=>hold&&!travel&&cam.mm>=200&&document.querySelector('#camera.aiming'));
    if(mobile)await align(.84);
    await p.waitForFunction(id=>lock===id&&document.querySelector('#focusState.locked'),b.key);
    result.af=await p.evaluate(()=>({bird:lock,mm:cam.mm,gl:document.querySelector('#scene').getContext('webgl2').getError()}));
    assert.equal(result.af.gl,0);
    if(mobile)await p.tap('#shutter');else await p.keyboard.press('Space');
    await p.waitForFunction(()=>!shooting&&photos.length===1);
    result.captured=await p.evaluate(()=>!!journal[photos[0].bird]&&photos[0].src.startsWith('data:image/jpeg;base64,'));
    assert.equal(result.captured,true);
    if(mobile)await p.tap('#af');else await p.mouse.up({button:'right'});
    await p.waitForFunction(()=>!hold&&!travel&&lock===null);
    console.error(result.device,'AF, shutter, quality selection OK');
    if(!process.env.FIRST_ONLY&&(!process.env.FAST_PC||mobile)){
      await p.waitForFunction(()=>TrailGS.stats().count===(TrailGS.quality==='high'?GROVE.count:GROVE.low),null,{timeout:210000});
      result.pointsReadyMs=Date.now()-started;
      await p.waitForLoadState('networkidle',{timeout:180000});
      result.full=await inspect();result.completeMs=Date.now()-started;
    }
    const scripts=await p.evaluate(()=>Array.from(document.scripts,s=>s.src).filter(Boolean));
    assert.ok(scripts.length>=5&&scripts.every(src=>new URL(src).origin===url.origin));
    for(const file of [...scripts.map(src=>new URL(src).pathname.split('/').pop()),'style.css','grove.gs','woods-small.webp','leaves-small.webp',...(process.env.FIRST_ONLY||process.env.FAST_PC&&!mobile?[]:['grove2.gs',mobile?'woods2.webp':'woods.webp','soil.webp','moss.webp','trunk.webp','leaves.webp'])])
      assert.ok(resources.has(file),'Not loaded: '+file);
    result.scripts=scripts.length;result.resources=resources.size;result.gsMime=resources.get('grove.gs');
    if(process.env.XY_SAMPLE&&result.completeMs)await p.screenshot({path:'work/'+result.device+'-full.jpg',quality:94,scale:'css'});
    assert.deepEqual(problems,[]);console.log(JSON.stringify({...result,ok:true}));
  }catch(e){
    console.error('Smoke failed',JSON.stringify({result,problems}));throw e;
  }finally{await context.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync']});
  try{if(!process.env.MOBILE_ONLY)await verify(browser,false);if(!process.env.DESKTOP_ONLY)await verify(browser,true)}
  finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
