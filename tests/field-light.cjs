// python3 tests/loopback.py tests/field-light.cjs
// Count submitted game frames. Keep all pixel reads outside timed sections.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
async function test(browser,site){
  const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,
    isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST|Shader Error|Sunlight unavailable/.test(m.text()))errors.push(m.text().slice(-480))});
  try{
    url.search=new URLSearchParams({map:site,season:'summer',v:5});
    await p.goto(url.href);
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
    await p.tap('#settingsBtn');
    await p.waitForSelector('#fieldLight');
    assert.ok(await p.isChecked('#fieldLight'));
    await p.tap('#fieldLight');
    assert.equal(await p.evaluate(()=>localStorage.getItem('xy:fieldLight')),'off');
    await p.tap('#resumeGame');
    await p.evaluate(()=>{
      const {renderer}=World.field,render=renderer.render,counts=window.passes={};
      renderer.render=function(obj,eye){
        if(obj.name==='林间散射'||obj.name==='山湖光影')counts[obj.name]=(counts[obj.name]||0)+1;
        return render.call(this,obj,eye);
      };
    });
    const wait=()=>p.evaluate(async()=>{for(let i=0;i<8;i++)await new Promise(requestAnimationFrame)});
    await wait();
    assert.deepEqual(await p.evaluate(()=>window.passes),{});
    // Looking away from the sun at the entrance, the light pass should
    // preserve sky and canopy colour. Looking down, no noisy sun atlas
    // should appear on the plaza or planks. Compare the same game tick.
    const entrance=await p.evaluate(()=>{
      const c=document.createElement('canvas');c.width=168;c.height=78;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      const pitch=cam.pitch;
      function read(on){
        FieldLight.set(on);
        World.project();World.draw(clock,World.flock(clock),null);
        ctx.drawImage(canvas,0,0,c.width,c.height);
        return ctx.getImageData(0,0,c.width,c.height).data;
      }
      function chroma(px,i){
        return Math.max(px[i],px[i+1],px[i+2])-Math.min(px[i],px[i+1],px[i+2]);
      }
      try{
        const off=read(false),on=read(true);
        let base=0,lit=0;
        for(let i=0;i<off.length/2;i+=4){base+=chroma(off,i);lit+=chroma(on,i)}
        cam.pitch=-.65;
        const a=read(false),b=read(true),diff=[];
        for(let i=4*c.width*39;i<a.length;i+=4)diff.push(Math.abs(a[i+1]-b[i+1]));
        diff.sort((l,r)=>l-r);
        return {chromaRatio:lit/Math.max(1,base),groundP95:diff[Math.floor(diff.length*.95)]};
      }finally{cam.pitch=pitch;World.project();FieldLight.set(false)}
    });
    console.log(site,'entrance colour and ground',entrance);
    assert.ok(entrance.chromaRatio>.83,'washed out sky and foliage');
    assert.ok(entrance.groundP95<10,'light pass repainted the foreground');
    const shots=await p.evaluate(async site=>{
      const {renderer}=World.field;
      const [x,z,yaw]=site==='beiyanhu'?[-513,-721,-.26]:[-699,-60,.28];
      if(!World.clear(x,z))throw Error('walkable test spot missing');
      Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw,pitch:.07});
      const c=document.createElement('canvas');c.width=126;c.height=60;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      const run=async on=>{
        FieldLight.set(on);
        for(let i=0;i<8;i++)await new Promise(requestAnimationFrame);
        World.project();World.draw(clock,World.flock(clock),null);
        ctx.drawImage(canvas,0,0,c.width,c.height);
        const bytes=ctx.getImageData(0,0,c.width,c.height).data;
        let sum=0;
        for(let i=1;i<bytes.length;i+=4)sum+=bytes[i];
        return {value:sum/(bytes.length/4),textures:renderer.info.memory.textures};
      };
      return [await run(false),await run(true),await run(false),await run(true)];
    },site);
    assert.ok(shots.every(s=>s.value>15&&s.value<245),JSON.stringify(shots));
    assert.ok(Math.abs(shots[1].value-shots[0].value)>1);
    assert.ok(shots[3].textures<=shots[1].textures+2);
    assert.ok((await p.evaluate(()=>passes['山湖光影']))>=2);
    console.log(site,'effect switch',shots);
    // All rays in the centre crop face at least 70 degrees away from
    // the light. Only the woodland term can produce a shaft here.
    const side=await p.evaluate(site=>{
      const yaw=cam.yaw;
      const c=document.createElement('canvas');c.width=200;c.height=92;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      function read(on){
        FieldLight.set(on);World.project();World.draw(clock,World.flock(clock),null);
        ctx.drawImage(canvas,0,0,c.width,c.height);
        return ctx.getImageData(80,28,40,36).data;
      }
      const az=site==='beiyanhu'?Math.atan2(-.66,.59):Math.atan2(site==='night'?.44:.45,1);
      try{
        const deltas=[];
        for(const sign of [-1,1]){
          cam.yaw=az+sign*Math.PI/2;
          const a=read(false),b=read(true);
          for(let i=1;i<a.length;i+=4)deltas.push(b[i]-a[i]);
        }
        deltas.sort((a,b)=>a-b);
        const at=f=>deltas[Math.floor(deltas.length*f)];
        return {median:at(.5),p98:at(.98)};
      }finally{cam.yaw=yaw;World.project();FieldLight.set(true)}
    },site);
    console.log(site,'lateral shafts',side);
    assert.ok(side.p98>=6&&side.p98-side.median>=5,'no distinct shafts across the path');
    assert.ok(side.median<12,'broad veil over the neighbouring shadows');
    if(site!=='night'){
      // Exact same camera, cloud clock, no moving birds. Face the solar
      // disc through two different gaps, then compare to unlit silhouettes.
      const backlight=await p.evaluate(site=>{
        const sky=World.field.scene.userData.skyAxis||new THREE.Vector3(-.66,.52,-.59).normalize();
        const {x,z,y,pitch,yaw}=cam;
        const c=document.createElement('canvas');c.width=320;c.height=148;
        const g=c.getContext('2d',{willReadFrequently:true});
        function read(on){
          FieldLight.set(on);World.project();World.draw(9.6,[],null);
          g.drawImage(canvas,0,0,c.width,c.height);
          return g.getImageData(0,0,c.width,c.height).data;
        }
        const spots=site==='shushan'?[[-767,20],[-729,-18]]:[[-513,-721],[-512,-717]];
        try{
          return spots.map(([x,z])=>{
            Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw:Math.atan2(sky.x,-sky.z),pitch:Math.asin(sky.y)});
            const a=read(false),b=read(true),shade=[],lift=[];
            let edges=0,litEdges=0;
            for(let row=10;row<138;row++)for(let col=25;col<295;col++){
              const i=(row*c.width+col)*4+1;
              lift.push(b[i]-a[i]);
              if(a[i]<90)shade.push(b[i]-a[i]);
              // Preserve fine edges against the sky beside the sun.
              if(Math.abs(col-160)<65&&Math.abs(a[i]-a[i-8])>50){
                edges+=Math.abs(a[i]-a[i-8]);litEdges+=Math.abs(b[i]-b[i-8]);
              }
            }
            const quantile=(list,q)=>list.sort((x,y)=>x-y)[Math.floor(list.length*q)];
            return {x,z,shade:quantile(shade,.5),p90:quantile(shade,.9),mid:quantile(lift,.5),
              rays:quantile(lift,.98),contrast:litEdges/Math.max(1,edges)};
          });
        }finally{Object.assign(cam,{x,z,y,pitch,yaw});FieldLight.set(true);World.project()}
      },site);
      console.log(site,'backlight',backlight);
      for(const b of backlight){
        assert.ok(b.contrast>.73,'sun-facing edges lost their contrast');
        assert.ok(b.shade<24&&b.mid<20,'veiling glare filled the shadows');
        assert.ok(b.rays-b.mid>17,'direct light lost its distinct shafts');
      }
    }
    await p.tap('#settingsBtn');await p.tap('[data-level=low]');
    assert.ok(await p.isDisabled('#fieldLight'));
    await wait();
    const off=await p.evaluate(()=>passes['山湖光影']);
    await wait();
    assert.equal(await p.evaluate(()=>passes['山湖光影']),off);
    await p.tap('[data-level=high]');await p.tap('#resumeGame');
    await wait();
    assert.ok((await p.evaluate(()=>passes['山湖光影']))>off);
    if(process.env.FIELD_BENCH){
      for(const bank of site==='shushan'?[false,true]:[false]){
        const result=await p.evaluate(async bank=>{
          const points=bank?[-1473.667,-395.035,-2.35]:cam.place===8?[-512,-717,.12]:
            cam.place===5?[-699,-60,-1.16]:[-699,-60,.28];
          const [sx,sz,a]=points;
          const {renderer}=World.field;
          const frames=async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)};
          const run=async on=>{
            FieldLight.set(on);
            Object.assign(cam,{x:sx,z:sz,y:World.footing(sx,sz)+1.62,yaw:a,pitch:bank?-.04:.06});
            await frames(42);
            const t0=performance.now(),draw=World.draw,times=[];
            let last=t0;
            World.draw=function(...args){
              const now=performance.now();
              if(!args[4]){times.push(now-last);last=now}
              return draw(...args);
            };
            try{
              while(last-t0<3500){
                const f=(last-t0)/3500;
                cam.yaw=a+.41*Math.sin(f*6.28);
                cam.x=sx+Math.sin(f*6.28)*.6;cam.z=sz+.45*Math.cos(f*6.28);
                await frames(1);
              }
            }finally{World.draw=draw}
            times.sort((a,b)=>a-b);
            return [on,Math.round(10000*times.length/(last-t0))/10,Math.round(times[Math.floor(times.length*.95)]*10)/10,canvas.width,canvas.height,renderer.info.memory.textures,FramePace.scale];
          };
          return [await run(false),await run(true),await run(true),await run(false)];
        },bank);
        console.log('FPS / P95 ms / width / height / textures / scale',site,bank?'water':'trees',JSON.stringify(result));
      }
      // The A/B cycle finishes with the unlit reference. Turn the feature
      // back on before checking that the lens suspends and restores it.
      await p.evaluate(()=>FieldLight.set(true));
      await wait();
    }
    await p.tap('#af');
    await p.waitForFunction(()=>hold&&!travel);
    const held=await p.evaluate(()=>passes['山湖光影']);
    await wait();
    assert.equal(await p.evaluate(()=>passes['山湖光影']),held);
    await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
    await wait();
    assert.ok((await p.evaluate(()=>passes['山湖光影']))>held);
    // A still and a viewport change both resize the shared optical target.
    // Check actual pixels on the very first wide draw after the exposure.
    const exposure=await p.evaluate(async()=>{
      // The game can be fullscreen. Resize the drawing surface directly.
      const saved=canvas.style.cssText;
      canvas.style.setProperty('width','792px','important');
      canvas.style.setProperty('height','365px','important');
      World.resize();
      const c=document.createElement('canvas');c.width=72;c.height=32;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      const read=()=>{
        World.project();World.draw(6.5,[],null);
        ctx.drawImage(canvas,0,0,c.width,c.height);
        const data=ctx.getImageData(0,0,c.width,c.height).data;
        let sum=0;
        for(let i=1;i<data.length;i+=4)sum+=data[i];
        return sum*4/data.length;
      };
      const before=read();
      await World.expose(6.5,null,100,false,null).image;
      const after=read();
      canvas.style.cssText=saved;World.resize();
      return [before,after];
    });
    assert.ok(exposure.every(value=>value>15)&&Math.abs(exposure[0]-exposure[1])<12,
      'wide preview lost after resize and exposure '+exposure);
    assert.deepEqual(errors,[]);
    console.log('PASS',site,'high/low, realtime light, restore after EVF, no GPU errors');
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{for(const site of ['shushan','beiyanhu','night'])await test(browser,site)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
