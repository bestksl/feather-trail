// python3 tests/loopback.py tests/peer-bench.cjs
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&!url.username&&!url.password);
url.search='?map=shushan&season=summer';
url.hash='';
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  try{
    const ctx=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:844,height:390},
      deviceScaleFactor:2,reducedMotion:'no-preference',serviceWorkers:'block',acceptDownloads:false});
    const errors=[];
    await ctx.route('**/*',r=>{
      const q=r.request(),u=new URL(q.url());
      if(u.origin===url.origin&&q.method()==='GET'&&!u.username&&!u.password)return r.continue();
      errors.push('Unexpected request '+u.origin);return r.abort();
    });
    await ctx.routeWebSocket('**/*',ws=>{errors.push('WebSocket');ws.close()});
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error'||/Shader Error|CONTEXT_LOST|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,180))});
    await p.addInitScript(()=>{
      // The game now starts with a buddy. Set the solo baseline explicitly.
      localStorage.setItem('xy:aiSquad','');
      let seed=10871;
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      const meter=window.__peerMeter={calls:0,instanced:0};
      for(const type of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
        if(!type)continue;
        for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
          const fn=type.prototype[key];
          if(typeof fn!=='function'||fn.__metered)continue;
          const instanced=key.endsWith('Instanced');
          function hook(){
            if(this.canvas.id==='scene'){meter.calls++;if(instanced)meter.instanced++}
            return Reflect.apply(fn,this,arguments);
          }
          hook.__metered=true;
          type.prototype[key]=hook;
        }
      }
    });
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&window.PeerDemo&&cam.place===4&&cam.season===1);
    assert.equal(await p.evaluate(()=>PeerDemo.stats().players),0);
    await p.tap('#peerBadge');
    await p.tap('[data-squad="3v3"]');
    await p.tap('#peerDone');
    await p.waitForFunction(()=>!dialog.open&&PeerDemo.stats().players===5&&PeerDemo.stats().visible>0);
    const started=await p.evaluate(()=>PeerDemo.stats());
    assert.ok(started.simulated);
    assert.equal(started.room,null);
    const result=await p.evaluate(async()=>{
      const meter=window.__peerMeter,demo=window.PeerDemo;
      const origin=[cam.x,cam.y,cam.z],baseYaw=cam.yaw;
      const warmMs=460,sampleMs=1550;
      const results=[],all={off:[],lite:[],field:[]};
      const rnd=n=>+n.toFixed(3);
      const summary=frames=>{
        const stat=key=>{
          const values=frames.map(f=>f[key]).sort((a,b)=>a-b);
          const q=p=>rnd(values[Math.ceil(p*values.length)-1]);
          return {p50:q(.5),p95:q(.95)};
        };
        return {frames:frames.length,fps:rnd(frames.length*1000/frames.reduce((s,f)=>s+f.dt,0)),
          intervalMs:stat('dt'),worldMs:stat('world'),calls:stat('calls'),worldCalls:stat('worldCalls'),instanced:stat('instanced')};
      };
      // Keep render() on its active cadence without moving the observer.
      // A frame is the time between consecutive World.draw submissions,
      // not rAF callbacks. Count the entire frame, including foreground.
      const draw=World.draw;
      let bucket=null,previous=null,epoch=0;
      World.draw=function(...args){
        const t=performance.now(),start=meter.calls,inst=meter.instanced;
        if(bucket&&previous)bucket.push({dt:t-previous.t,world:previous.world,worldCalls:previous.worldCalls,
          calls:start-previous.start,instanced:inst-previous.inst});
        const value=draw.apply(this,args);
        const end=performance.now();
        if(bucket)previous={t,start,inst,world:end-t,worldCalls:meter.calls-start};
        return value;
      };
      const next=()=>new Promise(requestAnimationFrame);
      try{
        keys.add('left');keys.add('right');
        for(const [i,order] of [['off','lite','field'],['field','lite','off']].entries()){
          for(const mode of order){
            await demo.mode(mode);
            epoch=performance.now();
            const frames=[];
            for(;;){
              await next();
              const elapsed=performance.now()-epoch;
              cam.yaw=baseYaw+.028*Math.sin((elapsed-warmMs)*Math.PI*2/sampleMs);
              if(elapsed>=warmMs&&!bucket){bucket=frames;previous=null}
              if(elapsed>=warmMs+sampleMs&&frames.length>=4)break;
              if(elapsed>8000)throw Error('Not enough draw submissions in '+mode);
            }
            bucket=null;previous=null;
            if(Math.hypot(cam.x-origin[0],cam.y-origin[1],cam.z-origin[2])>1e-5)throw Error('Observer moved');
            if(!frames.some(f=>f.calls>0))throw Error('No WebGL draws intercepted');
            all[mode].push(...frames);
            results.push({round:i+1,mode,...summary(frames),geometry:JSON.parse(JSON.stringify(await demo.stats()??null))});
          }
        }
      } finally{
        keys.delete('left');keys.delete('right');cam.yaw=baseYaw;
        World.draw=draw;
      }
      // Pick a current AI position, since some may have walked out of view.
      // Render an identical flock and camera at one instant within a single task.
      const {x,z}=demo.poses().find(q=>Math.hypot(q.x-cam.x,q.z-cam.z)>1.5);
      cam.yaw=Math.atan2(x-cam.x,cam.z-z);
      cam.pitch=Math.atan2(Shushan.floor(x,z)+.88-cam.y,Math.hypot(x-cam.x,z-cam.z));
      World.project();
      const matched={},inFrame={};
      for(const mode of ['off','lite','field']){
        demo.mode(mode);
        const start=meter.calls;
        draw(clock,group,lock,progress);
        matched[mode]=meter.calls-start;
        inFrame[mode]=demo.stats().visible;
      }
      return {matched,inFrame,viewport:[cam.w,cam.h],dpr:devicePixelRatio,renderDpr:cam.dpr,warmMs,sampleMs,origin,
        rounds:results,combined:Object.fromEntries(Object.entries(all).map(([k,frames])=>[k,summary(frames)]))};
    });
    assert.deepEqual(errors,[]);
    assert.equal(result.inFrame.off,0);
    assert.ok(result.inFrame.lite>0&&result.inFrame.field>0);
    for(const {geometry} of result.rounds)assert.equal(geometry.players,5);
    assert.equal(result.matched.lite-result.matched.off,2);
    assert.equal(result.matched.field-result.matched.off,2);
    console.log(JSON.stringify(result));
  } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
