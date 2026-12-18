// Exercise the length of the path with unscripted bird movement.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 try{
   const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,
     isMobile:true,hasTouch:true,offline:true,reducedMotion:'no-preference'});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))});
   const input=process.argv[2]||'旷野之翼.html';
   const url=/^file:/i.test(input)?new URL(input):pathToFileURL(path.resolve(input));
   url.searchParams.set('map','woods');
   await page.goto(url.href);
   await page.waitForFunction(()=>typeof ready!=='undefined'&&ready);
   const r=await page.evaluate(async()=>{
      const gl=$('scene').getContext('webgl2');
      let flights=0,moved=new Set(),frames=0,visible=0,peak=0;
      const original=World.draw;
      World.draw=function(t,flock,...other){
        original(t,flock,...other);frames++;
        for(const b of flock)if(b.flight){flights++;moved.add(b.id)}
        const n=TrailGS.stats().visible;visible+=n;peak=Math.max(peak,n);
      };
      const next=()=>new Promise(r=>requestAnimationFrame(r));
      cam.z=14.05;World.project();
      const t0=await next(),pass=[];
      for(const yaw of [0,Math.PI]){
        cam.yaw=yaw;World.project();keys.add('up');
        const from=cam.z,start=await next();
        while((await next())-start<7900){
          if(Math.abs(cam.z-from)>11.58&&cam.blocked)break;
        }
        keys.clear();pass.push({from,to:cam.z,blocked:cam.blocked});
        for(let i=0;i<20;i++){cam.yaw=yaw+(i+1)*Math.PI/20;await next()}
      }
      const end=await next();
      return {pass,ms:end-t0,walked:cam.walked,frames,fps:frames*1000/(end-t0),flights,
        movingBirds:[...moved],meanVisible:visible/frames,peak,stats:TrailGS.stats(),
        glError:gl.getError(),lost:gl.isContextLost()};
   });
   console.log(JSON.stringify({...r,errors},null,2));
   assert.ok(r.pass.every(p=>Math.abs(p.from-p.to)>11.55&&p.blocked));
   assert.ok(r.movingBirds.length&&r.flights>0&&!r.lost&&!r.glError);assert.deepEqual(errors,[]);
   await page.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
