// python3 tests/loopback.py tests/field-budget.cjs
// XY_SITES=autumn,shushan,beiyanhu,laoshan,hengpaitou,night,niujiao,orchard,woods XY_MS=3000 XY_BURST_MS=6000 XY_TEST_TIMEOUT=600 python3 tests/loopback.py tests/field-budget.cjs
// XY_TOUCH=1 XY_SITES=shushan,night XY_MS=3200 python3 tests/loopback.py tests/field-budget.cjs
// XY_REFERENCE_WEB=work/previous/web XY_TEST_TIMEOUT=600 python3 tests/loopback.py tests/field-budget.cjs
// XY_PATROL=1 XY_SITES=beiyanhu opens a real assignment before the timed loop.
// XY_CPU=3 XY_TOUCH=1 simulates a slower main thread after scene loading.
// XY_LETTERS=1 accepts the first letter only in the candidate build.
// Count real field draws, including shutter work. No screenshots, forced
// GPU synchronisation or storage reads inside the measured frame loop.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
// For side-by-side comparisons pass a second loopback URL after the first.
// Alternate play order by map to balance warm-up and thermal drift.
const base=new URL(process.argv[2]),reference=process.argv[3]?new URL(process.argv[3]):null;
for(const url of [base,reference].filter(Boolean))assert.equal(url.hostname,'127.0.0.1');
const touch=process.env.XY_TOUCH==='1',ms=Number(process.env.XY_MS||2400);
const cpuRate=Number(process.env.XY_CPU||1);
assert.ok(Number.isFinite(cpuRate)&&cpuRate>=1);
const burstMs=Number(process.env.XY_BURST_MS||ms);
const sites=(process.env.XY_SITES||'autumn,shushan,night,beiyanhu,hengpaitou,laoshan').split(',');
assert.ok(Number.isFinite(ms)&&ms>=500);
assert.ok(Number.isFinite(burstMs)&&burstMs>=500);
async function measure(browser,site,url,direction){
  const p=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1440,height:900},
    deviceScaleFactor:touch?3:2,hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error|Sunlight unavailable/.test(m.text()))errors.push(m.text().slice(0,200))});
  try{
    const letters=process.env.XY_LETTERS==='1'&&url!==reference;
    await p.addInitScript(follow=>{
      let seed=10871;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      localStorage.setItem('xy:quality','high');localStorage.setItem('xy:fieldLight','on');
      // Resume a blank journal with its first letter pinned. Opening an
      // extra menu would activate input and audio on only one of the runs.
      if(follow)localStorage.setItem('xy:field-letters-v1',JSON.stringify({version:1,pin:'main'}));
    },letters);
    await p.goto(new URL('?map='+site+'&season=summer',url).href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open&&group.length>0,null,{timeout:60000});
    // 牛角大圩's public route and its habitat code differ.
    assert.equal(await p.evaluate(()=>habitats[cam.place][2]),site==='niujiao'?'marsh':site);
    if(site==='woods')await p.waitForFunction(()=>TrailGS.active&&!TrailGS.loading&&
      TrailGS.stats().count===GROVE.count&&TrailGS.stats().visible>0,null,{timeout:45000});
    const patrol=site==='beiyanhu'&&url!==reference&&process.env.XY_PATROL==='1';
    if(patrol){
      for(const id of ['#rescueOpen','#patrolList','[data-assignment=bank]','#taskAccept','#close'])await p.click(id);
      await p.waitForFunction(()=>!dialog.open&&RescueScene.dispatched&&RescueScene.person?.person.name==='林溪',null,{timeout:12000});
    }
    if(letters)assert.ok(await p.evaluate(()=>PostOffice.tracking()),'Expected a resumed first letter');
    if(cpuRate>1){
      const cdp=await p.context().newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpuRate});
    }
    const stats=await p.evaluate(async({ms,burstMs,direction})=>{
      if(SceneQuality.level!=='high')throw Error('Expected HD');
      // Pin this test to full resolution so a slow frame cannot be hidden
      // by an adaptive pixel ratio. The normal game keeps its own policy.
      FramePace.configure(false,true);World.tune();
      const next=()=>new Promise(requestAnimationFrame),pause=dt=>new Promise(r=>setTimeout(r,dt));
      await pause(850);
      const r=World.field.renderer,gl=r.getContext(),size=[canvas.width,canvas.height];
      const step=window.advance,draw=window.drawField;
      const state=()=>[...r.getViewport(new THREE.Vector4()).toArray(),...r.getScissor(new THREE.Vector4()).toArray(),
        r.getScissorTest(),r.autoClear,r.getPixelRatio(),r.getRenderTarget()===null];
      let active,frames=[],resizes=0,targets=0,links=0,siteWrites=0;
      const save=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(this===localStorage&&/(?:lake|mountain|island)Birds(?:Collection)?$/.test(key))siteWrites++;
        return save.call(this,key,value);
      };
      for(const [owner,key,count] of [[r,'setPixelRatio',()=>resizes++],[r,'setDrawingBufferSize',()=>resizes++],
        [gl,'createFramebuffer',()=>targets++],[gl,'linkProgram',()=>links++]]){
        const op=owner[key];
        owner[key]=function(...args){count();return op.apply(this,args)};
      }
      window.advance=function(dt,ts,...rest){
        active={start:performance.now()};
        return step(dt,ts,...rest);
      };
      window.drawField=function(...args){
        const result=draw(...args);
        if(active){
          active.cpu=performance.now()-active.start;
          active.lock=lock;frames.push(active);active=null;
          if(canvas.width!==size[0]||canvas.height!==size[1]||FramePace.scale!==1)throw Error('Preview size changed');
        }
        return result;
      };
      const rows=[];
      async function sample(stage,span,start=()=>{}){
        await next();frames=[];targets=links=0;
        const time=performance.now(),yaw=cam.yaw,arc=stage==='turn'?.84:stage==='pan'?.045:0;
        start();
        while(performance.now()-time<span){
          if(arc){
            cam.yaw=yaw+arc*Math.sin(2*Math.PI*(performance.now()-time)/span);
            World.project();
          }
          await next();
        }
        if(arc){cam.yaw=yaw;World.project()}
        const n=frames.length-1;
        if(n<1)throw Error('Missing field frames in '+stage);
        const q=(values,p)=>+values[Math.ceil(p*values.length)-1].toFixed(2);
        const duration=frames[n].start-frames[0].start;
        const gaps=frames.slice(1).map((f,i)=>f.start-frames[i].start).sort((a,b)=>a-b);
        const cpu=frames.map(f=>f.cpu).sort((a,b)=>a-b);
        // A brief dip can straddle two fixed one-second bins. Count actual
        // draws in every complete second starting just after a frame.
        let worstSecond=null;
        for(let i=0,end=0;i<n&&frames[i].start+1000<=frames[n].start;i++){
          while(end<n&&frames[end+1].start<=frames[i].start+1000)end++;
          worstSecond=Math.min(worstSecond??Infinity,end-i);
        }
        rows.push({stage,n,worstSecond,fps:+(1000*n/duration).toFixed(2),p95:q(gaps,.95),p99:q(gaps,.99),
          worst:q(gaps,1),over12:gaps.filter(d=>d>12.5).length,over25:gaps.filter(d=>d>25).length,
          cpu95:q(cpu,.95),locked:frames.filter(f=>f.lock!=null).length,targets,links});
      }
      await sample('turn',ms);
      const b=group.filter(b=>b.visible&&!b.flight).sort((a,b)=>a.depth-b.depth)
        .find(b=>World.onBird(b,b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh));
      const aim=b?[b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh]:[cam.w/2,cam.h/2];
      // Birds move on a real clock. Match the second camera's pose to the
      // first one without freezing bird animation or simulating a lock.
      const [yaw,pitch]=direction?[direction.yaw,direction.pitch]:World.point(...aim);
      const view={x:cam.x,z:cam.z,yaw,pitch};
      await sample('lift',750,()=>lift('button',...aim,null,direction));
      await sample('focus',ms);
      const before=CameraPower.summary().used,count=photos.length,preview=state();
      siteWrites=0;
      await sample('burst',burstMs,()=>Pursuit.press('key'));
      Pursuit.release('key');
      const shots=CameraPower.summary().used-before;
      await saveTail;
      const saved=(await db.directory()).length-count;
      if(photos.length-count!==saved)throw Error('Album disagrees with storage');
      const species=new Set(photos.slice(0,saved).filter(p=>!p.guest&&p.bird!=null).map(p=>p.bird)).size;
      const restored=state().every((v,i)=>v===preview[i]);
      await sample('pan',ms);
      releaseAll();await pause(850);
      await sample('walk',ms,()=>keys.add('up'));
      keys.delete('up');
      return {size,view,rows,shots,saved,species,siteWrites,resizes,restored,gl:gl.getError()};
    },{ms,burstMs,direction});
    console.log(JSON.stringify({build:url===reference?'before':'after',site,touch,cpuRate,patrol,letters,...stats}));
    if(letters)assert.ok(await p.evaluate(()=>document.getElementById('task').classList.contains('replyReady')),
      'A successful burst should also deliver the first reply');
    assert.deepEqual(errors,[]);
    assert.equal(stats.gl,0);
    assert.ok(stats.shots>0);
    assert.equal(stats.saved,stats.shots);
    if(direction)assert.deepEqual(stats.view,direction,'The two runs must use the same camera pose');
    if(url!==reference){
      assert.ok(stats.restored,'Shutter changed preview state');
      assert.equal(stats.resizes,0,'A shot must not resize the live image');
      assert.ok(stats.rows.find(row=>row.stage==='burst').targets<=1,'Reallocated the full-size sensor');
      assert.ok(stats.siteWrites<=stats.species*6,'Repeated site writes for the same press');
    }
    return stats.view;
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    for(const [i,site] of sites.entries()){
      const builds=reference?(i%2?[base,reference]:[reference,base]):[base];
      let direction;
      for(const url of builds)direction=await measure(browser,site,url,direction);
    }
  }
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
