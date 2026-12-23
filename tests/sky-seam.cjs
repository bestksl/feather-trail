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
    // panorama above the horizon and the water surface below it.
    await p.evaluate(()=>{ready=false;const {x,z,y}=Shushan.lakes[0];Object.assign(cam,{x,z,y:y+1.62,yaw:Math.PI,pitch:0});World.project();World.draw(1,[],null)});
    const name=map+'-'+season;
    await shot(name);
    const measurements=await p.evaluate(()=>{
      const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const px=new Uint8Array(w*h*4);
      const values=[];
      let largest=0;
      const height=cam.y;cam.y=420; // Clear the TV mast as well as tree crowns during the sky-only scan.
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
  // Test a real foreground silhouette against the centre of each sun.
  // An additive or transparent post-pass would make the black card glow.
  for(const [map,x,y,z] of [['shushan',.45,.45,-1],['autumn',.601,.308,-.799],['hengpaitou',-.8,.86,-.48]]){
    await p.goto(pathToFileURL(path.resolve('旷野之翼.html')).href+'?map='+map+'&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
    const [open,covered]=await p.evaluate(([x,y,z])=>{
      ready=false;
      const {scene,camera,renderer}=World.field,gl=renderer.getContext();
      Object.assign(cam,{x:0,y:cam.place===4?420:180,z:0,yaw:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z)),mm:62});
      World.project();
      const read=()=>{
        World.draw(2,[],null);
        const px=new Uint8Array(4);
        gl.readPixels(gl.drawingBufferWidth>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
        return Math.max(px[0],px[1],px[2]);
      };
      const open=read();
      const card=new THREE.Mesh(new THREE.PlaneGeometry(.8,.8),new THREE.MeshBasicMaterial({color:0,fog:false}));
      card.quaternion.copy(camera.quaternion);
      card.position.set(0,0,-1).applyQuaternion(card.quaternion).add(camera.position);scene.add(card);
      const covered=read();scene.remove(card);card.material.dispose();card.geometry.dispose();
      return [open,covered];
    },[x,y,z]);
    console.log(map,'sky / occluded',open,covered);
    assert.ok(open>125&&covered<6,'sun must stay behind foreground at '+map);
  }
  assert.deepEqual(errors,[]);
  assert.ok(Math.max(...results)<13,'Abrupt colour change in panorama: '+Math.max(...results));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
