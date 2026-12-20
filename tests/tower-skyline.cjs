// node tests/isolated.cjs tests/tower-skyline.cjs [web-directory]
// Read the real mobile framebuffer at the south meridian of the upper gallery.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');

(async()=>{
  const web=path.resolve(process.argv[2]||'web');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const page=await browser.newPage({viewport:{width:1114,height:528},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,230))});
    await page.route('https://xy.test/**',route=>{
      const {pathname}=new URL(route.request().url());
      if(pathname==='/api/me')return route.fulfill({json:{enabled:true,user:null,birds:[]}});
      return route.fulfill({path:path.join(web,pathname==='/'?'index.html':pathname)});
    });
    await page.addInitScript(()=>{
      localStorage.setItem('xy:aiSquad','');localStorage.setItem('xy:gyroEnabled','off');
    });
    await page.goto('https://xy.test/?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4);
    const sample=await page.evaluate(()=>{
      const {x,z,deckOut}=Shushan.tower;
      const {renderer,scene,camera}=World.field;
      cam.x=x;cam.z=z+deckOut-.4;cam.y=Shushan.floor(cam.x,cam.z)+1.62;
      cam.pitch=-25*Math.PI/180;cam.yaw=Math.PI;cam.mm=World.wide;cam.frame=1;
      World.project();World.draw(0,group,null);
      const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      // Stay above the foreground canopy, below the sun. Sample across ±π
      // before the canvas is cleared or its HUD drawn over the image.
      const rows=Math.floor(h*.084),bytes=new Uint8Array(4*4*rows),delta=[];
      gl.readPixels(Math.floor(w/2)-2,Math.floor(h*.739),4,rows,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      for(let i=0;i<bytes.length;i+=16){
        if(bytes[i+3]!==255)throw new Error('empty framebuffer');
        delta.push(Math.max(...[0,1,2].map(n=>Math.abs(bytes[i+n]-bytes[i+n+12]))));
      }
      delta.sort((a,b)=>a-b);
      const skyline=scene.getObjectByName('Shufeng Bay skyline');
      const district=scene.getObjectByName('Shufeng Bay waterfront').parent;
      const meshes=[skyline,...district.children].filter(o=>o.geometry);
      return {height:cam.y,walkable:World.clear(cam.x,cam.z),far:camera.far,
        median:delta[delta.length>>1],rows,visible:skyline.visible&&district.visible,
        meshes:meshes.length,triangles:meshes.reduce((sum,m)=>sum+(m.count||1)*
          (m.geometry.index||m.geometry.attributes.position).count/3,0)};
    });
    console.log(sample);
    assert.deepEqual(errors,[]);
    assert.ok(sample.walkable&&sample.height>75&&sample.visible,'upper balcony and visible bay');
    assert.ok(sample.rows>12&&sample.median<=4,'discontinuous fog at south meridian');
    assert.equal(sample.far,165,'do not extend the forest draw distance');
    assert.ok(sample.meshes<=4&&sample.triangles<30000,'mobile skyline geometry budget');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
