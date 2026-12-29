// Compare two local builds under identical phone viewport and input loads.
// XY_IDLE=1 XY_SITES=shushan,hengpaitou XY_CPU=4 node tests/isolated.cjs tests/mobile-perf.cjs http://127.0.0.1:60778/
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port);
const quality=process.env.XY_QUALITY||'high';
assert.ok(['high','low'].includes(quality));
const routes=['woods','orchard','niujiao','autumn','shushan','night','laoshan','hengpaitou','beiyanhu'];
const cpu=Number(process.env.XY_CPU||1),duration=Number(process.env.XY_MS||2300);
async function profile(browser,site){
  const context=await browser.newContext({viewport:{width:844,height:390},deviceScaleFactor:3,
    hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'no-preference'});
  try{
    const p=await context.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/CONTEXT_LOST|GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(0,120))});
    await p.addInitScript(quality=>{
      localStorage.setItem('xy:quality',quality);
      let seed=10871;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const meter=window.meter={calls:0,tris:0};
      const proto=WebGL2RenderingContext.prototype;
      for(const m of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
        const draw=proto[m],index=m.startsWith('drawArrays')?2:1,instances=m.endsWith('Instanced');
        proto[m]=function(...args){
          meter.calls++;
          if(args[0]===this.TRIANGLES)meter.tris+=args[index]*(instances?args.at(-1):1)/3;
          return draw.apply(this,args);
        };
      }
    },quality);
    const route=site==='team'?'shushan':site==='wharf'?'laoshan':site;
    assert.ok(routes.includes(route),'unexpected map '+site);
    url.search='?map='+route+'&season=summer';
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&group.length>=1,null,{timeout:60000});
    assert.equal(await p.evaluate(()=>SceneQuality.level),quality);
    assert.equal(await p.evaluate(()=>cam.place),routes.indexOf(route));
    // Measure the final cloud, not the placeholder or the fallback creek.
    if(site==='woods')await p.waitForFunction(()=>TrailGS.active&&!TrailGS.loading&&
      TrailGS.stats().count===(SceneQuality.level==='high'?GROVE.count:GROVE.low)&&
      TrailGS.stats().visible>0,null,{timeout:30000});
    if(site==='team'){
      await p.tap('#peerBadge');await p.tap('[data-squad="3v3"]');await p.tap('#peerDone');
      await p.waitForFunction(()=>!dialog.open&&PeerDemo.stats().players===5);
    }else if(site==='laoshan'){
      await p.tap('#captainTag');await p.tap('[data-sail="1"]');
      await p.waitForFunction(()=>cam.aboard);
    }
    const dev=await context.newCDPSession(p);
    if(cpu!==1)await dev.send('Emulation.setCPUThrottlingRate',{rate:cpu});
    await p.evaluate(()=>{
      const draw=World.draw,advanceFrame=window.advance;
      window.bench=[];
      window.advance=function(...args){
        const now=performance.now();
        const r=advanceFrame(...args);
        bench.push({now,update:performance.now()-now,calls:meter.calls,tris:meter.tris,px:canvas.width*canvas.height});
        return r;
      };
      World.draw=function(...args){
        const f=bench.at(-1),t=performance.now();
        const r=draw.apply(this,args);
        if(f){f.scene=performance.now()-t;f.cpu=performance.now()-f.now;f.target=lock}
        return r;
      };
    });
    const sample=async(name,ms,key=null)=>p.evaluate(async({name,ms,key})=>{
      const start=performance.now(),base=cam.yaw;
      bench.length=0;
      if(name==='walk')keys.add('up');
      if(name==='evf'){keys.delete('up');keys.add('slow')}
      const next=()=>new Promise(requestAnimationFrame);
      while(performance.now()-start<ms){
        await next();
        if(name==='walk'&&!cam.aboard){cam.yaw=base+.18*Math.sin((performance.now()-start)*.002);World.project()}
      }
      if(name==='walk')keys.delete('up');
      const frames=bench.slice(0,-1).filter(f=>f.cpu!=null);
      if(!frames.length)throw Error('empty sample');
      const sorted=fn=>frames.map((f,i)=>fn(f,bench[i+1])).sort((a,b)=>a-b),q=(xs,p=.5)=>+xs[Math.floor(p*xs.length)].toFixed(2);
      const dt=sorted((a,b)=>b.now-a.now);
      return {name,frames:frames.length,locked:frames.filter(f=>key===null?f.target!=null:f.target===key).length,fps:+(1000*frames.length/dt.reduce((a,b)=>a+b,0)).toFixed(1),
        p95:q(dt,.95),max:q(dt,.9999),over25:dt.filter(t=>t>25).length,
        cpu95:q(sorted(f=>f.cpu),.95),update95:q(sorted(f=>f.update),.95),scene95:q(sorted(f=>f.scene),.95),
        draws:q(sorted((a,b)=>b.calls-a.calls)),triangles:q(sorted((a,b)=>b.tris-a.tris)),pixels:q(sorted(f=>f.px)),
        hz:FramePace.hz,peak:FramePace.peak,preview:FramePace.scale,
        dpr:+cam.dpr.toFixed(2),splats:TrailGS.stats().count};
    },{name,ms,key});
    await p.waitForTimeout(650);
    const log=result=>console.log(JSON.stringify({site,cpu,quality,...result}));
    log(await sample('idle',duration));
    if(process.env.XY_IDLE==='1'){assert.deepEqual(errors,[]);return}
    log(await sample('walk',duration));
    await p.tap('#af');
    log(await sample('lift',750));
    await p.waitForFunction(()=>hold&&!travel);
    log(await sample('evf',duration));
    await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
    if(site!=='team'){
      if(site==='laoshan')await p.tap('#ferryPause');
      else await p.keyboard.press('r');
      await p.waitForTimeout(350);
      const tried=[];
      let locked=false;
      for(let i=0;i<3&&!locked;i++){
        const spot=await p.evaluate(tried=>{
          for(const b of group.filter(b=>b.visible&&!b.flight&&!tried.includes(b.key)).sort((a,b)=>a.depth-b.depth)){
            const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*b.eye[1];
            if(document.elementFromPoint(x,y)===canvas&&World.onBird(b,x,y))return {x,y,key:b.key};
          }
        },tried);
        if(!spot)break;
        const {x,y,key}=spot;
        tried.push(key);
        await dev.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        try{
          const acquired=await p.waitForFunction(k=>hold?.type==='touch'&&!travel&&lock===k,key,{timeout:2600})
            .then(()=>true,e=>{if(e.name!=='TimeoutError')throw e;return false});
          if(acquired){
            const result=await sample('focus',duration,key);
            locked=result.locked>=result.frames*.9;
            if(locked)log(result);
          }
        }finally{
          await dev.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          await p.waitForFunction(()=>!hold&&!travel);
        }
      }
      if(!locked)console.warn(site,'no sustained bird lock, focus sample skipped');
    }
    if(cpu!==1)await dev.send('Emulation.setCPUThrottlingRate',{rate:1});
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
}
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{for(const site of (process.env.XY_SITES||'shushan,team,night,orchard,hengpaitou,niujiao,autumn,wharf,laoshan,woods').split(','))await profile(b,site)}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
