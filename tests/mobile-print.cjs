// Compare the same shutter instant against the original full-size canvas
// on touch and desktop, including loss of the encoder after transfer.
// node tests/isolated.cjs tests/mobile-print.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');
url.searchParams.set('season','summer');
(async()=>{
  const browser=await chromium.launch();
  try{
    await check(browser,true,844,390,3);
    await check(browser,false,1440,900,2);
    await check(browser,false,1365,767,1.25); // fractional viewport and two uneven edges
    await check(browser,false,960,610,1);     // small-window readback fallback
    await check(browser,true,844,390,3,'beiyanhu'); // wide, with the light composite
    await check(browser,false,1440,900,2,'laoshan'); // wide, with direct multisampling
  }
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
async function check(browser,mobile,width,height,deviceScaleFactor,wideMap){
  url.searchParams.set('map',wideMap||'laoshan');
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor,isMobile:mobile,hasTouch:mobile,offline:url.protocol==='file:'});
  try{
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(wide=>{
      localStorage.setItem('xy:quality','high');
      if(wide){
        localStorage.setItem('xy:body','rx10');localStorage.setItem('xy:optic','fixed');
        localStorage.setItem('xy:sight','evf');localStorage.setItem('xy:fieldLight','on');
      }
      let seed=10871;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    },!!wideMap);
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(map=>typeof ready!=='undefined'&&ready&&habitats[cam.place][2]===map,wideMap||'laoshan');
    const point=wideMap?[width/2,height/2]:await p.evaluate(()=>{
      // The wharf egret can be looking away on the first frame. Pick
      // the same bird via its real AF target, including the visible torso.
      const b=group.find(o=>o.key===6&&o.visible&&World.focusPoint(o,group));
      if(!b)throw Error('No focusable wharf egret');
      return [b.left+b.sw*b.focusAnchor[0],b.sy+b.sh*b.focusAnchor[1]];
    });
    // Tapping empty scenery does not select a bird. Use the AF control
    // for the wide landscape case and tap the actual bird for telephoto.
    if(mobile&&wideMap)await p.tap('#af');
    else if(mobile)await p.touchscreen.tap(...point);
    else await p.evaluate(([x,y])=>lift('button',x,y),point);
    await p.waitForFunction(wide=>hold&&!travel&&(wide||lock===6),!!wideMap);
    const shots=wideMap?[[false,false,24],[false,true,60]]:[[false,false],[true,false],[false,true]];
    for(const [flight,lose,focal] of shots){
      if(focal)await p.evaluate(n=>{setZoom(n);if(tele!==n)throw Error('Missing wide lens')},focal);
      const edge=flight?(mobile?1440:1920):(mobile?2048:2560);
      const scale=Math.max(Math.min(Math.max(deviceScaleFactor,1.15),2.25,2400/width),edge/width);
      const stats=await p.evaluate(async({lose,flight,scale,id})=>{
        const r=World.field.renderer,gl=r.getContext(),t=clock;
        let resets=0,transferred=false;
        const ratio=r.setPixelRatio,resize=r.setDrawingBufferSize,send=Worker.prototype.postMessage;
        const before=[canvas.width,canvas.height];
        const view=r.getViewport(new THREE.Vector4()),clip=r.getScissor(new THREE.Vector4());
        const test=r.getScissorTest(),clear=r.autoClear;
        r.setPixelRatio=function(...args){resets++;return ratio.apply(this,args)};
        r.setDrawingBufferSize=function(...args){resets++;return resize.apply(this,args)};
        Worker.prototype.postMessage=function(m,...args){
          if(m?.frame?.pixels||m?.frame instanceof ImageBitmap){
            transferred=true;
            if(lose){
              // The copy has already left the main thread when the worker fails.
              structuredClone(m,{transfer:args[0]}).frame.close?.();
              queueMicrotask(()=>this.onmessageerror());
              return;
            }
          }
          return send.call(this,m,...args);
        };
        const shot=World.expose(t,id,tele,flight,()=>({}),flight);
        r.setPixelRatio=ratio;r.setDrawingBufferSize=resize;
        if(r.getRenderTarget()||!r.getViewport(new THREE.Vector4()).equals(view)||
          !r.getScissor(new THREE.Vector4()).equals(clip)||r.getScissorTest()!==test||r.autoClear!==clear)
          throw Error('Shutter leaked rendering state');
        const sameSize=canvas.width===before[0]&&canvas.height===before[1];
        const {dpr,frame,mm}=cam;
        cam.dpr=scale;cam.frame=1;cam.mm=tele;
        r.setPixelRatio(cam.dpr);
        World.draw(t,World.flock(t),id,1,true);
        const reference=canvas.toDataURL('image/jpeg',flight?.89:.955);
        Object.assign(cam,{dpr,frame,mm});r.setPixelRatio(dpr);World.project();
        World.draw(t,World.flock(t),id,1,false,true);
        const photo=await shot.image;
        Worker.prototype.postMessage=send;
        async function sample(src){
          const img=new Image();img.src=src;await img.decode();
          const c=document.createElement('canvas');c.width=320;c.height=Math.round(320*cam.h/cam.w);
          const ctx=c.getContext('2d');
          ctx.drawImage(img,0,0,c.width,c.height);
          const pixels=ctx.getImageData(0,0,c.width,c.height).data;
          // Check both joins at native resolution. Downsampling alone
          // could miss one blank row at the edge of a viewport.
          const strips=[];
          for(const [x,y,w,h] of [[before[0]-4,0,8,img.height],[0,before[1]-4,img.width,8]]){
            if(x+w>img.width||y+h>img.height)continue;
            c.width=w;c.height=h;ctx.drawImage(img,-x,-y);
            strips.push(ctx.getImageData(0,0,w,h).data);
          }
          return {pixels,strips,w:img.width,h:img.height};
        }
        const [a,b,thumb]=await Promise.all([sample(reference),sample(photo.src),sample(photo.thumb)]);
        const diff=x=>a.pixels.reduce((s,v,i)=>s+Math.abs(v-x.pixels[i]),0)/a.pixels.length;
        const seam=Math.max(0,...a.strips.map((s,k)=>s.reduce((n,v,i)=>n+Math.abs(v-b.strips[k][i]),0)/s.length));
        return {flight,lose,transferred,resets,sameSize,dims:[b.w,b.h,thumb.w],error:diff(b),seam,thumb:diff(thumb),gl:gl.getError()};
      },{lose,flight,scale,id:wideMap?null:6});
      console.log(mobile?'mobile print':'desktop print',wideMap||'tele',focal||'',JSON.stringify(stats));
      assert.ok(stats.transferred&&stats.sameSize);
      assert.equal(stats.resets,0);assert.equal(stats.gl,0);
      assert.deepEqual(stats.dims,[Math.floor(width*scale),Math.floor(height*scale),360]);
      assert.ok(stats.error<3&&stats.seam<3&&stats.thumb<6,'orientation, colour and crop must match the reference');
    }
    assert.deepEqual(errors,[]);
  }finally{await p.close()}
}
