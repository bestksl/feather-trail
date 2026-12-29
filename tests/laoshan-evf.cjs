// Compare the same boat, lens, island and animation instant with and without
// static visibility filtering. Run via tests/loopback.py tests/laoshan-evf.cjs.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,
      hasTouch:true,isMobile:true,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const base=process.argv[2]||process.env.TEST_URL||require('node:url').pathToFileURL('旷野之翼.html');
    await p.goto(new URL('?map=laoshan',base).href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&cam.place===6);
    const dock=await p.evaluate(compareScene,true);
    await p.tap('#ferryOpen');await p.tap('[data-sail="0"]');
    await p.waitForFunction(()=>Ferry.voyage?.distance>0);
    await p.keyboard.down('f');await p.waitForFunction(()=>!!hold&&!travel);
    function compareScene(shore){
      const {renderer:r,scene:s}=World.field,gl=r.getContext();
      // Lake reflections vary even on repeated unfiltered draws. Keep the
      // full island, villages, trees, sky and boat in the exact pixel test.
      const water=s.getObjectByName('Chaohu lake'),visible=water.visible;
      water.visible=false;
      const initial={yaw:cam.yaw,pitch:cam.pitch,mm:cam.mm,frame:cam.frame};
      const before=s.onBeforeRender,raw=()=>{},samples=[];
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const a=new Uint8Array(4*w*h),b=new Uint8Array(a.length);
      const render=r.render.bind(r);
      let clipped=0;
      r.render=(scene,lens)=>{
        const target=r.getRenderTarget();
        if(target?.scissorTest)clipped=target.scissor.y;
        render(scene,lens);
      };
      const read=data=>gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      function compare(mm,x,z,y,frame=World.finderFrame){
        const dx=x-cam.x,dz=cam.z-z;
        cam.yaw=Math.atan2(dx,dz);cam.pitch=Math.atan2(y-cam.y,Math.hypot(dx,dz));
        cam.mm=mm;cam.frame=frame;World.project();
        const draw=()=>World.draw(16,group,null,0,frame===1&&mm>62,frame!==1);
        const finder=camera.dataset.finder;
        draw();draw();
        r.info.autoReset=false;
        s.onBeforeRender=raw;camera.dataset.finder='dot';
        r.info.reset();draw();read(a);
        const full=r.info.render.triangles;
        s.onBeforeRender=before;camera.dataset.finder=finder;clipped=0;
        r.info.reset();draw();read(b);
        const {triangles,calls}=r.info.render;
        r.info.autoReset=true;
        let diff=0,peak=0;
        for(let i=clipped?4*w*Math.floor(h*.18):0;i<a.length;i++)if(a[i]!==b[i]){diff++;peak=Math.max(peak,Math.abs(a[i]-b[i]))}
        if(s.children.some(o=>Array.isArray(o.material)))throw Error('material not restored');
        if(clipped>h*.18)throw Error('oversized housing mask');
        samples.push({depth:Math.round(cam.z),mm,x,frame,full,triangles,calls,clipped,diff,peak});
      }
      if(shore){
        compare(380,Laoshan.towerX,Laoshan.islandZ,71);
        compare(380,Laoshan.towerX+1,Laoshan.islandZ,71);
        compare(600,-135,Laoshan.islandZ+130,25,1);
        compare(380,-38,36.55,1.8);
        compare(600,20,95,2);
      }else for(const z of [-146,-1550,-2810,-3250]){
        while(cam.z>z&&!Ferry.voyage.done)Ferry.step(.05);
        compare(380,Laoshan.towerX,Laoshan.islandZ,71);
        // Move along the route and pan within the reuse margin.
        Ferry.step(.04);
        compare(380,Laoshan.towerX+1,Laoshan.islandZ,71);
        compare(600,Laoshan.towerX,Laoshan.islandZ,71);
        compare(600,-135,Laoshan.islandZ+130,25);
        compare(600,0,Laoshan.islandZ+340,11,1);
        compare(380,-40,85,4);
      }
      compare(62,0,Laoshan.islandZ,45,1);
      water.visible=visible;Object.assign(cam,initial);World.project();World.flock(clock);
      return {results:samples,towerX:Laoshan.towerX};
    }
    const {results,towerX}=await p.evaluate(compareScene,false);
    results.unshift(...dock.results);
    console.table(results);
    assert.deepEqual(errors,[]);
    for(const s of results){
      assert.equal(s.diff,0,'pixels changed '+JSON.stringify(s));
      if(s.frame===1)assert.equal(s.clipped,0);
      else assert.ok(s.clipped>0);
      if(s.mm===62)assert.equal(s.full,s.triangles);
      else if(s.x===towerX)assert.ok(s.triangles<s.full*.8,'insufficient culling');
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
