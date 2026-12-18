// Usage: node tests/gsinput.cjs path/to/standalone.html
// Drive the live game with keys, mouse chords and Chromium touch events. The
// page's own bird coordinates only guide the inputs. Never move the camera,
// advance the bird simulation, assign focus, or invoke the shutter through JS.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const {fileURLToPath,pathToFileURL}=require('node:url');

function localGame(input){
  if(!input)throw Error('Pass a local standalone HTML file');
  const query=/^file:/i.test(input)?new URL(input).search:'';
  if(/^file:/i.test(input))input=fileURLToPath(input);
  if(/^[a-z]+:/i.test(input)||/^[/\\]{2}/.test(input))throw Error('Local files only');
  const name=fs.realpathSync(input);
  assert.ok(/\.html?$/i.test(name)&&fs.statSync(name).isFile());
  const url=pathToFileURL(name);
  url.search=query;url.searchParams.set('map','woods');
  return url.href;
}

async function exercise(browser,url,mobile){
  const viewport=mobile?{width:844,height:390}:{width:1366,height:768};
  const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,
    deviceScaleFactor:mobile?2:1,offline:true,serviceWorkers:'block',acceptDownloads:false,
    reducedMotion:'reduce'}); // Long rests and no passive mouse-edge panning.
  const errors=[],report={device:mobile?'touch':'desktop',viewport};
  await context.route(/^(https?|wss?):/i,r=>{errors.push('External request blocked');return r.abort()});
  const p=await context.newPage();
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message.slice(0,350)));
  p.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST|WebGL: INVALID|Shader Error/i.test(m.text()))
      errors.push(m.text().slice(0,350));
  });
  p.on('websocket',()=>errors.push('WebSocket requested'));
  const cdp=mobile?await context.newCDPSession(p):null;
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const click=selector=>mobile?p.tap(selector):p.click(selector);
  const waitFrames=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  const pose=()=>p.evaluate(()=>({x:cam.x,z:cam.z,yaw:cam.yaw,place:cam.place,mm:cam.mm}));
  const status=async checkGS=>{
    const s=await p.evaluate(check=>{
      const el=document.querySelector('#scene');
      const gl=el.getContext('webgl2')||el.getContext('webgl');
      const codes=[];
      for(let i=0;i<8;i++){const code=gl.getError();if(!code)break;codes.push(code)}
      return {place:cam.place,name:document.querySelector('#placeName').textContent,
        dims:[cam.w,cam.h],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        lost:gl.isContextLost()||window.__inputLost,glErrors:codes,
        stats:check?TrailGS.stats():null};
    },checkGS);
    assert.ok(!s.lost&&s.dims[0]>s.dims[1],'Healthy landscape WebGL context required');
    assert.deepEqual(s.glErrors,[]);
    if(checkGS){assert.ok(s.stats,'TrailGS.stats() returned no data');if('count' in s.stats)assert.ok(s.stats.count>0)}
    return s;
  };
  const center=async(selector,id)=>{
    const box=await p.locator(selector).boundingBox();assert.ok(box,selector);
    return {id,x:box.x+box.width/2,y:box.y+box.height/2};
  };
  const swipe=async(dx,dy)=>{
    const start={x:viewport.width*.60,y:viewport.height*.49,id:7};
    await touch('touchStart',start);
    for(let i=1;i<=4;i++)await touch('touchMove',{...start,x:start.x+dx*i/4,y:start.y+dy*i/4});
    await touch('touchEnd');
    await waitFrames();
  };
  const clamp=(v,n)=>Math.min(n,Math.max(-n,v));
  try{
    await p.addInitScript(()=>{
      window.__inputLost=false;
      document.addEventListener('webglcontextlost',()=>window.__inputLost=true,true);
    });
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&group.length>0,null,{timeout:45000});
    // Chrome's mobile emulation can still expose navigator.onLine=true.
    // Deny every non-local request via context.route above and verify the resource list.
    assert.deepEqual(await p.evaluate(()=>performance.getEntriesByType('resource')
      .map(r=>r.name).filter(url=>/^https?:/.test(url))),[]);
    assert.equal(await p.evaluate(()=>matchMedia('(pointer:coarse)').matches),mobile);
    report.start=await status(true);
    const here=report.start.place;
    if(!mobile){
      report.walk={};
      // Measure signed displacement in the camera basis, independent of spawn yaw.
      for(const [key,fwd,side] of [['w',1,0],['s',-1,0],['a',0,-1],['d',0,1]]){
        await p.keyboard.press('r');await waitFrames();
        const start=await pose();
        await p.keyboard.down(key);
        try{
          await p.waitForFunction(q=>Math.hypot(cam.x-q.x,cam.z-q.z)>.17,start,{timeout:2300});
        }finally{await p.keyboard.up(key)}
        const end=await pose();
        const s=Math.sin(start.yaw),c=Math.cos(start.yaw);
        const projected=(end.x-start.x)*(s*fwd+c*side)+(end.z-start.z)*(-c*fwd+s*side);
        assert.ok(projected>.12,key+' moved in wrong direction: '+projected);
        report.walk[key]=+projected.toFixed(3);
      }
      await p.keyboard.press('r');
    }else{
      const a=await pose(),left=await center('#stick',1),right={id:2,x:523,y:185};
      await touch('touchStart',left);left.y-=36;await touch('touchMove',left);
      await touch('touchStart',left,right);
      for(let i=1;i<=6;i++)await touch('touchMove',left,{...right,x:right.x+i*11});
      await p.waitForFunction(q=>Math.hypot(cam.x-q.x,cam.z-q.z)>.20,a,{timeout:2500});
      await touch('touchEnd');await waitFrames();
      const b=await pose();
      const distance=Math.hypot(b.x-a.x,b.z-a.z),yaw=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
      assert.ok(distance>.18&&yaw>.05,'Simultaneous thumbstick and look input failed');
      assert.ok(await p.evaluate(()=>pad.id===null&&!hold&&pointers.size===0));
      report.touch={metres:+distance.toFixed(3),turnRadians:+yaw.toFixed(3)};
      await click('#help');await click('#home');
    }
    await waitFrames();
    // Find a clear, stationary target at any bearing. Prefer the nearest clear
    // bird eye. Check a few interior points too, in case its head is hidden.
    const choose=()=>p.evaluate(()=>{
      const candidates=group.filter(b=>b.visible&&!b.flight).sort((a,b)=>a.depth-b.depth);
      for(const b of candidates){
        for(const uv of [b.eye,[.5,.44],[.5,.55],[.4,.42],[.6,.42]]){
          const x=b.left+uv[0]*b.sw,y=b.sy+uv[1]*b.sh;
          if(x<16||x>cam.w-16||y<16||y>cam.h-16)continue;
          if(document.elementFromPoint(x,y)?.id!=='scene')continue;
          if(World.onBird(b,x,y))return {id:b.id,uv,x,y,depth:b.depth};
        }
      }
      return null;
    });
    let target;
    for(let attempt=0;attempt<14;attempt++){
      target=await choose();
      if(target)break;
      if(mobile)await swipe(135,0);
      else{
        await p.mouse.move(820,380);await p.mouse.down();
        await p.mouse.move(450,380,{steps:5});await p.mouse.up();await waitFrames();
      }
    }
    assert.ok(target,'No unoccluded stationary bird after looking around from spawn');
    report.target=target.id;
    const offset=()=>p.evaluate(({id,uv})=>{
      const b=group.find(b=>b.id===id);
      if(!b||b.flight)throw Error('Target flew away while aligning');
      return [b.left+b.sw*uv[0]-cam.w/2,b.sy+b.sh*uv[1]-cam.h/2];
    },target);
    async function followTouch(gain){
      for(let i=0;i<7;i++){
        const [dx,dy]=await offset();
        if(Math.hypot(dx,dy)<4.5)break;
        await swipe(clamp(dx/gain,150),clamp(dy/gain,103));
      }
    }
    if(mobile){await followTouch(1.25);await click('#af')}
    else{await p.mouse.move(target.x,target.y);await p.mouse.down({button:'right'})}
    await p.waitForFunction(type=>hold?.type===type&&!travel&&document.querySelector('#camera.aiming'),mobile?'button':'right');
    await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('#finderHud')).opacity)>.99);
    const lens=await p.evaluate(()=>{
      const el=document.querySelector('#finderHud .fvCup'),r=el.getBoundingClientRect(),style=getComputedStyle(el);
      return {w:r.width,h:r.height,center:[r.left+r.width/2,r.top+r.height/2],
        round:style.borderRadius!=='0px',free:style.pointerEvents==='none',mm:cam.mm};
    });
    assert.ok(lens.round&&lens.free&&lens.w>lens.h);
    assert.ok(Math.abs(lens.h-viewport.height*.6)<1&&Math.abs(lens.w-viewport.width*.6)<1);
    assert.ok(Math.abs(lens.center[0]-viewport.width/2)<1&&Math.abs(lens.center[1]-viewport.height/2)<1);
    assert.ok(lens.mm>=200&&lens.mm<=800);report.lens=lens;
    if(mobile)await followTouch(.84);
    else{
      let {x,y}=target;
      for(let i=0;i<4;i++){
        const [dx,dy]=await offset();if(Math.hypot(dx,dy)<2)break;
        x+=dx/.94;y+=dy/.94;await p.mouse.move(x,y,{steps:3});await waitFrames();
      }
    }
    await p.waitForFunction(id=>lock===id&&document.querySelector('#focusState.locked'),target.id,{timeout:6000});
    if(mobile)await click('#shutter');
    else{await p.mouse.down({button:'left'});await p.mouse.up({button:'left'})}
    await p.waitForFunction(()=>photos.length===1&&!shooting);
    if(mobile)await click('#af');else await p.mouse.up({button:'right'});
    await p.waitForFunction(()=>!travel&&!hold&&lock===null&&!document.querySelector('#camera.aiming'));
    report.photo=await p.evaluate(async()=>{
      const [saved]=await BirdAlbum.list(),img=new Image();
      img.src=saved.src;await img.decode();
      const preview=document.createElement('canvas');preview.width=96;preview.height=48;
      const g=preview.getContext('2d');g.drawImage(img,0,0,96,48);
      const pixels=g.getImageData(0,0,96,48).data;
      let min=255,max=0;
      for(let i=0;i<pixels.length;i+=4){
        const light=(pixels[i]+pixels[i+1]+pixels[i+2])/3;
        min=Math.min(min,light);max=Math.max(max,light);
      }
      return {id:saved.bird,place:saved.place,score:saved.score,width:img.naturalWidth,height:img.naturalHeight,
        jpeg:saved.src.startsWith('data:image/jpeg;base64,'),contrast:Math.round(max-min),
        journal:!!(await BirdAlbum.journal())[saved.bird]};
    });
    const shot=report.photo;
    assert.equal(shot.id,target.id);assert.equal(shot.place,here);
    assert.ok(shot.jpeg&&shot.journal&&shot.score>0&&shot.score<=100&&shot.contrast>8);
    assert.ok(shot.width>500&&Math.abs(shot.width/shot.height-viewport.width/viewport.height)<.01);
    await status(true);
    await click('#album');await p.locator('.gallery button').first().waitFor();await click('#close');
    await click('#place');
    const ids=await p.locator('[data-scene]').evaluateAll(els=>els.map(el=>Number(el.dataset.scene)));
    const other=ids.find(id=>Number.isInteger(id)&&id!==here);
    assert.ok(ids.includes(here)&&other!=null,'Expected an alternative location');
    for(const id of [other,here]){
      if(id===here)await click('#place');
      await click('[data-scene="'+id+'"]');
      await click('#enterSite');await click('#startGame');
      await p.waitForFunction(id=>ready&&cam.place===id&&group.length>0&&!document.querySelector('dialog[open]')&&document.querySelector('#loading').hidden,id,{timeout:25000});
      await waitFrames();
      report[id===here?'returned':'away']=await status(id===here);
    }
    assert.equal(report.returned.name,report.start.name);
    assert.equal(await p.locator('#total').textContent(),'1');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(report));
  }catch(e){
    console.error('Input failure',JSON.stringify(report),errors);
    throw e;
  }finally{await context.close()}
}

(async()=>{
  const url=localGame(process.argv[2]);
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run']});
  try{for(const mobile of [false,true])await exercise(browser,url,mobile)}
  finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
