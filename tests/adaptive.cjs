// Slow only game rAF callbacks, leaving the browser, input and the shutter real.
// node tests/isolated.cjs tests/adaptive.cjs http://127.0.0.1:60778/
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port);
async function check(browser,quality){
  const high=quality==='high',initial=high?2.25:1.5,min=high?1.8:1.05;
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,
    deviceScaleFactor:3,serviceWorkers:'block',reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/CONTEXT_LOST|GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(0,200))});
  try{
    await p.addInitScript(q=>{
      localStorage.setItem('xy:quality',q);
      window.constrained=false;
      const raf=window.requestAnimationFrame.bind(window);
      let last=-Infinity;
      window.requestAnimationFrame=fn=>fn.name!=='render'?raf(fn):raf(function tick(now){
        if(window.constrained&&now-last<32){raf(tick);return}
        last=now;fn(now);
      });
    },quality);
    await p.goto(new URL('?map=shushan&season=summer&spot=ring',url).href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&group.length>=3,null,{timeout:60000});
    assert.equal(await p.evaluate(()=>cam.dpr),initial);
    const dev=await p.context().newCDPSession(p);
    const touch=(type,...touchPoints)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints});
    const point=await p.evaluate(()=>{
      for(const b of group.filter(b=>b.visible&&!b.flight).sort((a,b)=>a.depth-b.depth)){
        const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*b.eye[1];
        if(document.elementFromPoint(x,y)===canvas&&World.onBird(b,x,y))return {x,y,key:b.key};
      }
    });
    assert.ok(point,'visible starting bird');
    const finger={x:point.x,y:point.y,id:1};
    await touch('touchStart',finger);
    await p.waitForFunction(key=>hold&&!travel&&lock===key,point.key,{timeout:6500});
    await p.evaluate(()=>{window.constrained=true});
    await p.waitForFunction(min=>Math.abs(cam.dpr-min)<.001,min,{timeout:9000});
    assert.equal(await p.evaluate(()=>lock),point.key);
    const box=await p.locator('#shutter').boundingBox();
    assert.ok(box);
    await touch('touchStart',finger,{id:2,x:box.x+box.width/2,y:box.y+box.height/2});
    await p.waitForFunction(()=>photos.length&&!shooting,null,{timeout:7000});
    await touch('touchEnd');
    const data=await p.evaluate(async()=>{
      const [photo]=await BirdAlbum.list(),img=new Image();
      img.src=photo.src;await img.decode();
      return {quality:SceneQuality.level,dpr:+cam.dpr.toFixed(3),buffer:canvas.width,
        photo:img.naturalWidth,height:img.naturalHeight,score:photo.score};
    });
    assert.equal(data.quality,quality);
    assert.equal(data.dpr,min);
    assert.ok(Math.abs(data.buffer-844*min)<1.1);
    assert.ok(data.photo>=2047&&data.photo<=2048&&data.height>940&&data.score>0);
    assert.deepEqual(errors,[]);
    console.log('PASS reduced preview, lock and full exposure',JSON.stringify(data));
  }catch(e){
    console.error(errors,await p.evaluate(()=>({dpr:cam.dpr,lock,level:SceneQuality.level,scale:FramePace.scale})).catch(()=>null));
    throw e;
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const q of ['high','low'])await check(browser,q)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
