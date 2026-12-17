// Local-only. node tests/gsbench.cjs path/to/trail.html [--baseline old.html]
// BASELINE=old.html SAMPLE_MS=1800 node tests/gsbench.cjs trail.html > results.json
// JSON on stdout, progress on stderr. No server, screenshots or downloads.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {fileURLToPath,pathToFileURL}=require('node:url');

function localFile(input){
  if(!input)throw Error('Expected a standalone local HTML file');
  const query=/^file:/i.test(input)?new URL(input).search:'';
  if(/^file:/i.test(input))input=fileURLToPath(input);
  if(/^[a-z]+:/i.test(input)||/^[/\\]{2}/.test(input))throw Error('Only local HTML files are accepted');
  const file=fs.realpathSync(path.resolve(input));
  if(!/\.html?$/i.test(file)||!fs.statSync(file).isFile())throw Error('Expected an HTML file');
  const url=pathToFileURL(file);
  url.search=query;url.searchParams.set('map','woods');
  return {url:url.href,name:path.basename(file),bytes:fs.statSync(file).size};
}

const profiles=[
  {device:'desktop',width:1366,height:768,dpr:1,touch:false},
  {device:'phone-emulation',width:844,height:390,dpr:2,touch:true}
];
const cases=['steady-turn','fast-turn','walk','200mm','380mm','800mm','zoom-sweep'];
const round=n=>Math.round(n*100)/100;

function summarize(values){
  if(!values.length)return null;
  const sorted=values.slice().sort((a,b)=>a-b);
  const p=q=>round(sorted[Math.ceil(q*sorted.length)-1]);
  return {p50:p(.5),p95:p(.95),max:p(1)};
}
function measurements(data){
  const {times,submit,raf,stats,...meta}=data;
  if(times.length<2)throw Error('Fewer than two game frames in '+data.scenario);
  const gaps=times.slice(1).map((t,i)=>t-times[i]);
  const elapsed=times[times.length-1]-times[0];
  const slowest=gaps.slice().sort((a,b)=>b-a).slice(0,Math.ceil(gaps.length*.01));
  return {...meta,intervals:gaps.length,elapsedMs:round(elapsed),
    fps:round(gaps.length*1000/elapsed),frameMs:summarize(gaps),
    low1Fps:gaps.length>=100?round(1000*slowest.length/slowest.reduce((a,b)=>a+b,0)):null,
    gapsOver25ms:gaps.filter(t=>t>25).length,gapsOver50ms:gaps.filter(t=>t>50).length,
    rafFps:round((raf.length-1)*1000/(raf[raf.length-1]-raf[0])),
    rafGapsMs:summarize(raf.slice(1).map((t,i)=>t-raf[i])),
    drawSubmitMs:summarize(submit),stats};
}

// Executed at document creation. Times are relative to navigationStart.
// Two consecutive rAFs allow a paint after ready. This is a proxy, not a GPU fence.
function markStartup(){
  const start=window.__xyStartup={};
  function observe(){
    if(typeof ready!=='undefined'&&ready&&!document.hidden){
      start.readyMs=performance.now();
      requestAnimationFrame(()=>start.afterReadyRafMs=performance.now());
    }else requestAnimationFrame(observe);
  }
  requestAnimationFrame(observe);
}

// Keep the game's own rAF, advance, AF, flora, birds, rendering and post-processing.
// Count completed World.draw calls only. A skipped game frame is not a new frame.
function installSampler(isBaseline){
  const gs=typeof TrailGS==='undefined'?null:TrailGS;
  if(!isBaseline&&(!gs||!gs.setQuality||!gs.stats))throw Error('TrailGS API missing from test build');
  if(isBaseline&&gs)throw Error('BASELINE should be a separate, non-TrailGS build');
  const canvas=document.querySelector('#scene');
  const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
  if(!gl)throw Error('WebGL unavailable');
  let lost=false;
  canvas.addEventListener('webglcontextlost',()=>{lost=true});
  function glStatus(){
    const errors=[];
    for(let i=0;i<8;i++){
      const code=gl.getError();
      if(!code)break;
      errors.push('0x'+code.toString(16));
    }
    if(lost||gl.isContextLost())errors.push('context-lost');
    return errors;
  }
  const stats=()=>gs?gs.stats():null;
  const dimensions=()=>[gl.drawingBufferWidth,gl.drawingBufferHeight];
  const rendererInfo=gl.getExtension('WEBGL_debug_renderer_info');
  const initial={
    ...window.__xyStartup,coarse:matchMedia('(pointer:coarse)').matches,
    dpr:devicePixelRatio,renderDpr:cam.dpr,buffer:dimensions(),place:cam.place,
    webgl:gl.getParameter(gl.VERSION),
    renderer:rendererInfo?gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
    initialStats:stats(),glErrors:glStatus()
  };
  const next=()=>new Promise(done=>requestAnimationFrame(done));
  const draw=World.draw,origin={yaw:cam.yaw,pitch:cam.pitch};
  let draws=0,submitMs=0;
  World.draw=function(t,birds,locked,settling){
    const before=performance.now();
    draw.call(World,t,birds,locked,settling);
    submitMs=performance.now()-before;
    draws++;
  };
  if(World.draw===draw)throw Error('Unable to instrument World.draw');
  window.__xyQuality=quality=>{
    releaseAll();
    const t=performance.now();
    if(gs)gs.setQuality(quality);
    return {quality,switchCpuMs:performance.now()-t,stats:stats(),glErrors:glStatus()};
  };
  window.__xySample=async({scenario,sampleMs,warmMs})=>{
    const sweep=scenario==='zoom-sweep';
    const mm=sweep?200:parseInt(scenario,10)||World.wide;
    const aiming=mm!==World.wide;
    const walking=scenario==='walk';

    if(!ready||document.hidden||document.querySelector('dialog[open]'))throw Error('Game not active');
    releaseAll();
    if(walking){World.home();keys.add('up')}
    cam.yaw=origin.yaw;cam.pitch=origin.pitch;World.project();
    if(aiming){
      lift('button');setZoom(mm);
      if(travel)animateLift(travel.start+travel.duration+1);
    }
    // Wide shots otherwise fall back to the game's idle 30 Hz limiter.
    // This inert contact keeps all scenarios on the active 60 Hz path.
    const contact='__gsbench';
    pointers.set(contact,{x:cam.w/2,y:cam.h/2,drag:true});
    const times=[],submit=[],raf=[];
    let lastDraw=draws,prevTime=clock,started=await next(),startSample=null;
    let minMM=Infinity,maxMM=0;
    for(;;){
      const ts=await next();
      if(document.hidden||!ready||lost||!pointers.has(contact)||!!hold!==aiming)
        throw Error('Interrupted benchmark: '+scenario);
      if(ts-started>=warmMs){
        if(startSample===null)startSample=ts;
        raf.push(ts);
        if(draws!==lastDraw){
          if(draws!==lastDraw+1||clock===prevTime)throw Error('Unexpected game-loop timing: '+scenario);
          times.push(ts);submit.push(submitMs);
          minMM=Math.min(minMM,cam.mm);maxMM=Math.max(maxMM,cam.mm);
        }
        if(ts-startSample>=sampleMs)break;
      }
      lastDraw=draws;prevTime=clock;
      // Identical wall-clock trajectories per profile. Change the pose for the
      // next game rAF, never call draw ourselves or force synchronous readback.
      const t=(ts-started-warmMs)/1000;
      if(!aiming){
        const phase=t*(scenario==='fast-turn'?5.8:.86);
        cam.yaw=origin.yaw+.48*Math.sin(phase);
        cam.pitch=origin.pitch+.068*Math.sin(.75*phase);
      }else{
        cam.yaw=origin.yaw+.115*Math.sin(2.1*t);
        cam.pitch=origin.pitch+.031*Math.sin(3.6*t);
        if(sweep){
          const f=Math.max(0,Math.min(1,t*1000/sampleMs));
          // Hold the endpoints for several frames, including on slower devices.
          const a=Math.max(0,Math.min(1,(f-.08)/.4));
          const b=Math.max(0,Math.min(1,(f-.56)/.35));
          setZoom(200+600*(a-b));
        }
      }
    }
    if(walking)keys.delete('up');
    pointers.delete(contact);
    const result={scenario,activeCapHz:60,mm:[minMM,maxMM],buffer:dimensions(),
      travelled:cam.walked,times,submit,raf,stats:stats(),glErrors:glStatus()};
    releaseAll();World.home();
    return result;
  };
  return initial;
}

async function run(browser,profile,file,base,sampleMs,warmMs){
  const {width,height,touch,dpr,device}=profile;
  const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,
    deviceScaleFactor:dpr,acceptDownloads:false,offline:true,serviceWorkers:'block'});
  const errors=[];
  await context.route(/^(https?|wss?):/i,r=>{errors.push('Blocked external request');return r.abort()});
  try{
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message.slice(0,250)));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))});
    await page.addInitScript(markStartup);
    await page.goto(file.url,{waitUntil:'domcontentloaded',timeout:45000});
    await page.waitForFunction(()=>window.__xyStartup?.afterReadyRafMs>0,null,{timeout:30000});
    const startup=await page.evaluate(installSampler,base);
    if(startup.coarse!==touch)throw Error('Unexpected pointer type for '+device);
    const rows=[],switches=[];
    console.error(device,file.name,'ready',round(startup.readyMs),'ms',startup.buffer.join('x'),startup.renderer);
    // Counterbalance quality order across the two independent contexts.
    for(const quality of base?['baseline']:touch?['high','low']:['low','high']){
      switches.push(await page.evaluate(q=>window.__xyQuality(q),quality));
      for(const scenario of cases){
        const data=await page.evaluate(opts=>window.__xySample(opts),{scenario,sampleMs,warmMs});
        const row={quality,...measurements(data)};
        rows.push(row);
        console.error(device,quality,scenario,row.fps,'FPS, p50 / p95',row.frameMs.p50,row.frameMs.p95,'ms');
      }
    }
    return {device,file:file.name,bytes:file.bytes,baseline:base,startup,switches,rows,errors};
  }finally{await context.close()}
}

(async()=>{
  const args=process.argv.slice(2);
  const test=localFile(args.shift());
  let baseline=process.env.BASELINE;
  if(args[0]==='--baseline')baseline=args[1];
  else if(args.length)baseline=args[0].replace(/^BASELINE=/,'');
  const base=baseline?localFile(baseline):null;
  const sampleMs=Number(process.env.SAMPLE_MS||(base?1150:1750));
  const warmMs=Number(process.env.WARM_MS||350);
  if(!(sampleMs>=300&&sampleMs<=60000&&warmMs>=100&&warmMs<=10000))throw Error('Invalid sample or warmup length');
  const start=Date.now();
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,
    args:['--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run']});
  const result={chrome:browser.version(),sampleMs,warmMs,
    method:'Local standalone builds. Sequential fresh contexts. Active in-game 60 Hz cap. FPS counts game draws by rAF timestamp, not display presents. Frame intervals and JS draw submission measured separately. No per-frame reads or GPU fences. Phone uses desktop GPU. Startup measured on default quality. Low 1% omitted below 100 intervals.',
    runs:[]};
  try{
    for(const profile of profiles){
      result.runs.push(await run(browser,profile,test,false,sampleMs,warmMs));
      if(base)result.runs.push(await run(browser,profile,base,true,sampleMs,warmMs));
    }
  }finally{await browser.close()}
  result.elapsedSeconds=round((Date.now()-start)/1000);
  result.ok=result.runs.every(r=>!r.errors.length&&!r.startup.glErrors.length&&
    [...r.switches,...r.rows].every(v=>!v.glErrors.length));
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
  if(!result.ok)process.exitCode=1;
})().catch(e=>{console.error(e.stack);process.exitCode=1});
