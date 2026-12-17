// XY_CAPTURE=work/real-shots node tests/isolated.cjs tests/live-shutter.cjs http://127.0.0.1:PORT
// Use an empty local game server and two clean, independent browser profiles.
// Only read the game state. Use mouse, F and Space for every actual exposure.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const base=new URL(process.argv[2]);
assert.ok(base.protocol==='http:'&&base.hostname==='127.0.0.1'&&base.port&&base.href===base.origin+'/',
  'Specify an empty local game server with an explicit port');
const out=process.env.XY_CAPTURE,names=['林间','青杉'],errors=[];
if(out)fs.mkdirSync(out,{recursive:true});
const image=(p,name)=>out?p.screenshot({path:path.join(out,'shutter-'+name+'.png')}):undefined;
async function client(browser,team){
  const ctx=await browser.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1,
    reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===base.origin||u.protocol==='data:')return r.continue();
    errors.push('Unexpected URL '+u.origin);return r.abort();
  });
  await ctx.routeWebSocket(new RegExp('^wss?://(?!127\\.0\\.0\\.1:'+base.port+'/live(?:\\?|$))'),
    ws=>{errors.push('Unexpected socket '+ws.url());return ws.close()});
  const p=await ctx.newPage();
  p.setDefaultTimeout(40000);
  p.on('pageerror',err=>errors.push(err.message));
  p.on('console',e=>{if(/CONTEXT_LOST|GL_INVALID|Shader Error/.test(e.text()))errors.push(e.text().slice(0,160))});
  await p.goto(base.href,{waitUntil:'domcontentloaded'});
  await p.click('#setupLive');await p.fill('#liveName',names[team]);
  await p.click('[data-side="'+team+'"]');
  return p;
}
async function join(p,team){
  await p.click('#liveJoin');
  await p.waitForFunction(({team,name})=>typeof ready!=='undefined'&&ready&&!dialog.open&&
    cam.place===4&&cam.season===1&&LiveRoom.self?.name===name&&LiveRoom.self.team===team&&
    group.some(b=>b.id===18&&!b.flight),{team,name:names[team]});
}
// Lifting and lowering the camera can finish synchronously in reduced-motion
// mode. Wait for the actual render before using the resulting pixel coordinates.
async function nextFrame(p){
  const previous=await p.evaluate(()=>clock);
  await p.waitForFunction(t=>clock>t,previous,{timeout:4000});
}
async function locateEye(p,id){
  // A visible bird can be targeted anywhere in frame. For off-screen birds,
  // use a short real mouse drag and remeasure after every render. A single
  // wheel delta does not have the same scale across displays and platforms.
  for(let attempt=0;attempt<6;attempt++){
    await nextFrame(p);
    const target=await p.evaluate(id=>{
      const b=group.find(b=>b.id===id&&!b.flight);
      if(!b||LiveRoom.race?.phase!=='running')return null;
      const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*(b.eye[1]+.035);
      const {az,el}=World.bearing(b.x,b.y,b.z);
      return {x,y,inside:b.visible&&x>45&&x<cam.w-45&&y>90&&y<cam.h-75,
        dx:-az*World.scale(),dy:el*World.scale()};
    },id);
    if(!target)return null;
    if(target.inside)return [target.x,target.y];
    const limit=(n,max)=>Math.max(-max,Math.min(max,n));
    await p.mouse.move(683,384);
    await p.mouse.down();
    try{await p.mouse.move(683+limit(target.dx,525),384+limit(target.dy,250),{steps:3})}
    finally{await p.mouse.up()}
  }
  return null;
}
async function expose(p,id,n,label){
  for(let attempt=0;attempt<3;attempt++){
    const saved=await tryExposure(p,id,n,label);
    if(saved)return true;
    if(!await p.evaluate(id=>LiveRoom.race?.remaining>5&&group.some(b=>b.id===id&&!b.flight),id))break;
  }
  return false;
}
async function tryExposure(p,id,n,label){
  const eye=await locateEye(p,id);
  if(!eye)return false;
  await p.mouse.move(...eye);
  await p.keyboard.down('f');
  try{
    await p.waitForFunction(()=>!!hold&&!travel&&PeerDemo.stats().visible===0,null,{timeout:4500});
    let [x,y]=eye;
    for(let i=0;i<5;i++){
      await nextFrame(p);
      const offset=await p.evaluate(id=>{
        const b=group.find(b=>b.id===id&&b.visible&&!b.flight);
        if(!b)return null;
        const [cx,cy]=World.sight();
        return [(b.left+b.sw*b.eye[0]-cx)/.94,(b.sy+b.sh*(b.eye[1]+.035)-cy)/.94];
      },id);
      if(!offset)return false;
      if(Math.hypot(...offset)<2)break;
      x+=offset[0];y+=offset[1];
      if(x<1||x>1365||y<1||y>767)return false;
      await p.mouse.move(x,y);
    }
    try{
      await p.waitForFunction(id=>(lock===id&&moveRate<.15&&performance.now()-lastCapture>460)||
        !group.some(b=>b.id===id&&!b.flight),id,{timeout:2600});
    }catch(e){if(e.name==='TimeoutError')return false;throw e}
    const focused=()=>p.evaluate(id=>lock===id&&LiveRoom.race?.phase==='running',id);
    if(!await focused())return false;
    if(out){await image(p,label);if(!await focused())return false}
    await p.keyboard.press('Space');
    await p.waitForFunction(n=>!shooting&&(photos.length>=n||lock===null),n,{timeout:6500});
    if(await p.evaluate(n=>photos.length<n,n))return false;
    const item=await p.evaluate(async()=>{
      const [p]=await BirdAlbum.list();
      return {id:p.bird,bird:birds[p.bird].name,time:p.time,mm:p.mm,score:p.score,place:p.place,
        season:p.season,jpeg:p.src.startsWith('data:image/jpeg;base64,')};
    });
    assert.equal(item.id,id);assert.equal(item.place,4);assert.equal(item.season,1);assert.ok(item.jpeg);
    console.log(label,item.bird,item.time,item.mm+' mm','personal score',item.score);
    return true;
  }finally{
    await p.keyboard.up('f');
    await p.waitForFunction(()=>!hold&&!travel);
  }
}
async function verify(pages,captures){
  const teams=captures.map((ids,i)=>[...new Set(ids)].map(id=>({id,name:names[i]})));
  await Promise.all(pages.map(async (p,i)=>{
    await p.waitForFunction(counts=>LiveRoom.race?.teams.every((team,j)=>team.length>=counts[j]),
      teams.map(t=>t.length),{timeout:5000});
    const state=await p.evaluate(async()=>({
      teams:LiveRoom.race.teams,
      album:(await BirdAlbum.list()).map(x=>x.bird),
      journal:Object.keys(await BirdAlbum.journal()).map(Number),
      local:photos.map(x=>x.bird)
    }));
    assert.deepEqual(state.teams,teams,'Both clients should see the same deduplicated team lists');
    const sorted=ids=>[...ids].sort((x,y)=>x-y);
    assert.deepEqual(sorted(state.album),sorted(captures[i]),'Unexpected photo in '+names[i]+' album');
    assert.deepEqual(sorted(state.local),sorted(captures[i]));
    assert.deepEqual(sorted(state.journal),sorted(new Set(captures[i])));
  }));
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  let pages=[];
  try{
    pages=await Promise.all([client(browser,0),client(browser,1)]);
    const [blue,red]=pages;
    await join(blue,0);await blue.click('#liveBadge');
    await join(red,1);
    await blue.waitForFunction(()=>LiveRoom.players.length===2&&LiveRoom.leader===LiveRoom.self.id);
    await blue.click('[data-live-time="60"]');
    const start=Date.now();
    await blue.click('#liveStart');
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!dialog.open&&LiveRoom.race?.phase==='running'&&
      LiveRoom.race.seconds===60&&LiveRoom.players.length===2)));
    const captures=[[],[]];
    await verify(pages,captures);
    // Spectate from the red-side results panel while the blue player photographs.
    await red.click('#liveScore');await red.waitForSelector('#liveResult');
    for(let n=1;n<=2;n++){
      assert.ok(await expose(blue,18,n,'blue-pitta-'+n),'Blue fairy pitta exposure '+n+' unavailable');
      captures[0].push(18);
      await verify(pages,captures);
      const list=red.locator('#liveResult .team0 .raceEntry');
      assert.equal(await list.count(),1);
      assert.match(await list.innerText(),/仙八色鸫/);
      assert.match(await list.innerText(),/林间/);
    }
    await image(red,'red-watching');
    await red.click('#liveContinue');
    // Use the same public observation stop, independently recording the same species.
    await red.click('#minimap');await red.click('[data-stop="0"]');
    await red.waitForFunction(()=>!dialog.open&&Math.abs(cam.z-16)<.01);
    assert.ok(await expose(red,18,1,'red-pitta'),'Red fairy pitta unavailable');
    captures[1].push(18);
    await verify(pages,captures);
    // One more species decides the match. A moving or obstructed bird can be skipped.
    for(const id of [19,21,23,10,1,0]){
      if(Date.now()-start>44500)break;
      if(await expose(blue,id,3,'blue-next')){
        captures[0].push(id);
        await verify(pages,captures);
        break;
      }
    }
    const a=new Set(captures[0]).size,b=new Set(captures[1]).size;
    const expected=a===b?'平局':a>b?'蓝队胜出':'红队胜出';
    await Promise.all(pages.map(p=>p.click('#liveScore')));
    await Promise.all(pages.map(p=>p.waitForFunction(()=>LiveRoom.race.phase==='finished'&&
      LiveRoom.race.remaining===0,null,{timeout:80000})));
    const elapsed=Date.now()-start;
    assert.ok(elapsed>=59000,'Round ended before a full minute elapsed');
    await verify(pages,captures);
    for(const [i,p] of pages.entries()){
      assert.equal(await p.innerText('#liveTime'),expected);
      assert.deepEqual(await p.locator('#liveResult .raceList').evaluateAll(nodes=>
        nodes.map(n=>n.querySelectorAll('.raceEntry').length)),[a,b]);
      await image(p,i?'red-result':'blue-result');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS real-time online match',elapsed+' ms',a,b,expected,'independent albums',captures);
  }catch(e){
    console.error(errors);
    for(const [i,p] of pages.entries()){
      console.error(await p.evaluate(()=>({race:LiveRoom.race,held:!!hold,lock,clock,yaw:cam.yaw,pitch:cam.pitch,
        status:document.querySelector('#liveStatus')?.textContent,photos:photos.map(x=>x.bird)})).catch(()=>null));
      await image(p,'error-'+i)?.catch(()=>{});
    }
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
