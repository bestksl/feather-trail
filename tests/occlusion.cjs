// Aim at the same bird eye with and without a tree trunk on the ray.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  const url=new URL(process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href);
  url.searchParams.set('map','woods');
  // Trail.limbs belongs to the classic forest, including over HTTP.
  url.searchParams.set('classic','1');
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:45000});
  const results=await p.evaluate(()=>{
    // Seed the visits after loading. Boot timing must not pick the flock.
    let seed=10871;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const outcomes=[];
    for(let n=0;n<120&&outcomes.length<24;n++){
      World.center(0);clock=0;
      // A visit need no longer fill the near branch. Track the same
      // individual on both sides of the trunk, even in a mixed flock.
      const b=World.flock(0).find(b=>b.key===b.id&&b.visible&&b.z>0&&Math.abs(b.x)<1);
      if(!b)continue;
      const trunk=Trail.limbs[1];
      function eye(){
        const dir=World.bearing(b.x,b.y,b.z);
        cam.yaw+=dir.az;cam.pitch+=dir.el;
        for(let i=0;i<5;i++){
          const u=World.flock(0).find(o=>o.key===b.key);
          World.pan(cam.w/2-u.left-u.eye[0]*u.sw,cam.h/2-u.sy-u.eye[1]*u.sh);
        }
        const all=World.flock(0),u=all.find(o=>o.key===b.key);
        const visible=World.onBird(u,cam.w/2,cam.h/2);
        const gl=canvas.getContext('webgl2');
        function pixel(list){
          // One feather pixel can match the ground to within a colour step.
          // Compare a 3 × 3 patch centred at the actual framebuffer aim.
          const rgb=new Uint8Array(3*3*4);
          World.draw(0,list,null);
          gl.readPixels((gl.drawingBufferWidth>>1)-1,(gl.drawingBufferHeight>>1)-1,3,3,gl.RGBA,gl.UNSIGNED_BYTE,rgb);
          return rgb;
        }
        const before=pixel(all.filter(o=>o.key!==u.key)),after=pixel(all);
        const difference=after.reduce((s,v,i)=>s+Math.abs(v-before[i]),0)/9;
        return {visible,difference};
      }
      const clear=eye();
      const [x,z]=trunk;
      // The trunk leans, so the line through its root may miss the eye.
      // Use the depth-tested image to identify which side of the trunk hides it.
      cam.x=x+1.2*(x-b.x);
      let hidden=false;
      for(const offset of [0,.17,-.17,.32,-.32,.48,-.48]){
        cam.z=z+1.2*(z-b.z)+offset;
        if(!World.clear(cam.x,cam.z))continue;
        const ray=eye();
        if(ray.difference===0){
          hidden=!ray.visible;break;
        }
      }
      outcomes.push([clear.visible&&clear.difference>5,hidden]);
    }
    return outcomes;
  });
  console.log('Clear and occluded rays',results.filter(a=>a.every(Boolean)).length,results.length);
  assert.equal(results.length,24);assert.ok(results.every(a=>a.every(Boolean)));await p.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
