// Run after scripts/offline.mjs. Inspect the actual sky and water shaders at
// either side of the +/- pi longitude, both centred and near the screen edge.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 try{
  const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
    reducedMotion:'reduce',deviceScaleFactor:1,serviceWorkers:'block',offline:true});
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
  if(process.env.XY_WEBGL1)await p.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2'?null:get.call(this,type,...args);
    };
  });
  const shot=async key=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,key+'.png')});
  };
  const results=[];
  for(const [map,season] of [['shushan','summer'],['shushan','autumn'],['shushan','winter'],['shushan','spring'],['night','summer']]){
    await p.goto(pathToFileURL(path.resolve('旷野之翼.html')).href+'?map='+map+'&season='+season,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place>=4);
    if(map==='shushan'&&season==='summer'){
      await p.tap('#peerBadge');await p.tap('[data-squad="allies"]');await p.tap('#peerDone');
      await p.evaluate(()=>{cam.yaw=Math.PI;World.project()});
      await p.tap('#peerBadge');await p.tap('#peerDone');
      await p.waitForTimeout(500);await shot('south');
    }
    // With the camera over open water the centre line crosses both the
    // panorama above the horizon and its animated reflection below it.
    await p.evaluate(()=>{ready=false;Object.assign(cam,{x:57,z:0,y:1.62,yaw:Math.PI,pitch:0});World.project();World.draw(1,[],null)});
    const name=map+'-'+season;
    await shot(name);
    const measurements=await p.evaluate(()=>{
      const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const px=new Uint8Array(w*h*4);
      const values=[];
      let largest=0;
      const height=cam.y;cam.y=80; // Exclude nearby branches and trunks from the full rotation.
      // Scan every column of overlapping views all the way around. A
      // texture derivative discontinuity can move to a blend boundary.
      for(let i=0;i<8;i++){
        cam.yaw=i*Math.PI/4+.001;World.project();World.draw(1,[],null);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
        for(let x=1;x<w;x++){
          const rows=[];
          for(let y=Math.round(.71*h);y<.97*h;y+=5){
            const j=(y*w+x)*4;
            rows.push(Math.max(...[0,1,2].map(k=>Math.abs(px[j+k]-px[j+k-4]))));
          }
          rows.sort((a,b)=>a-b);
          largest=Math.max(largest,rows[Math.floor(rows.length/2)]);
        }
      }
      cam.y=height;
      for(const offset of [-.58,-.009,0,.007,.58]){
        cam.yaw=Math.PI+offset;World.project();World.draw(1,[],null);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
        const centre=Math.round(w/2-Math.tan(offset)*World.scale()*w/cam.w);
        for(const side of [-1,1]){
          const rows=[];
          for(let dy=Math.ceil(h*.12);dy<h*.34;dy++){
            const y=Math.floor(h/2)+side*dy;
            let delta=0;
            for(let x=centre-4;x<=centre+4;x++){
              const j=(y*w+x)*4;
              for(let i=0;i<3;i++)delta=Math.max(delta,Math.abs(px[j+i]-px[j+i-4]));
            }
            rows.push(delta);
          }
          rows.sort((a,b)=>a-b);
          values.push(rows[Math.floor(rows.length/2)]);
        }
      }
      return [largest,...values];
    });
    console.log(name,'360 max',measurements[0],'south water/sky',measurements.slice(1).join(','));
    results.push(...measurements);
  }
  assert.deepEqual(errors,[]);
  assert.ok(Math.max(...results)<13,'Abrupt colour change in panorama: '+Math.max(...results));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
