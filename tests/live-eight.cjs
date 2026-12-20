// Never fill a public room. Use a new, private loopback server and seven empty profiles.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/',
  'Specify an empty local game server with an explicit port');
const names=['南风','山雀','白羽','林溪','丹枫','新月','远山'];
const out=process.env.XY_CAPTURE,errors=[];
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 const pages=[];
 const status=async p=>{
   const response=await p.request.get(new URL('/live/status',url).href,{maxRedirects:0});
   assert.equal(response.status(),200);
   return response.json();
 };
 const capture=async(p,name)=>{
   if(!out)return;
   await p.waitForTimeout(360);
   await p.screenshot({path:out+'/'+name+'.png'});
 };
 try{
  for(const [i,name] of names.entries()){
    const p=await browser.newPage({isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce',
      viewport:i===0?{width:844,height:390}:{width:640,height:350},deviceScaleFactor:i===0?2.5:.65});
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(30000);
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin===url.origin||u.protocol==='data:')return r.continue();
      errors.push('Unexpected URL '+u.origin);return r.abort();
    });
    await p.routeWebSocket(new RegExp('^wss?://(?!127\\.0\\.0\\.1:'+url.port+'/live(?:\\?|$))'),
      ws=>{errors.push('Unexpected socket '+ws.url());return ws.close()});
    pages.push(p);await p.goto(url.href,{waitUntil:'domcontentloaded'});
    if(!i){assert.equal((await status(p)).count,0);await p.waitForSelector('#enterSite:enabled');await capture(p,'home')}
    await p.tap('#enterSite');await p.tap('[data-play=team]');
    if(i>0&&i<6){
      const look=['pine','dune','lake','ember','mist','night','pine','ember'][i];
      await p.tap('#skinPick');await p.tap('[data-skin="'+look+'"]');
      await p.tap('#skinDone');
    }
    await p.tap('#setupLive');await p.fill('#liveName',name);await p.tap('#liveJoin');
    if(i===6){
      await p.waitForFunction(()=>!LiveRoom.self&&!$('liveJoin')?.disabled&&$('liveStatus')?.textContent.includes('房间已满 6 人'));
      await capture(p,'full');
      await p.locator('#liveJoin').scrollIntoViewIfNeeded();
      assert.ok(await p.evaluate(()=>{
        const button=$('liveJoin'),r=button.getBoundingClientRect();
        return dialog.open&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===button;
      }),'the retry button must be reachable above the map');
      break;
    }
    await p.waitForFunction(n=>LiveRoom.self?.name===n&&ready&&cam.place===4&&LiveRoom.players.length>0,name);
    console.log(i+1,name,await p.evaluate(()=>[cam.x,cam.z,World.clear(cam.x,cam.z)]));
    if(i>0){
      await p.tap('#liveBadge');await p.tap('#liveRoster [data-player="1"]');
      if(i===2||i===4)await p.tap('#af');
    }
  }
  const host=pages[0],last=pages[6];
  await host.waitForFunction(()=>LiveRoom.players.length===6&&PeerDemo.poses().length===5&&PeerDemo.stats().visible>=3);
  assert.equal((await status(host)).count,6);
  await host.waitForFunction(()=>$('toast').hidden&&$('observe').hidden);await capture(host,'field');
  await host.tap('#minimap');await host.tap('#mapStops');await host.waitForSelector('#parkPlan');await capture(host,'map');await host.tap('#close');
  await host.tap('#liveBadge');await host.waitForSelector('#liveRoster');await capture(host,'roster');
  assert.equal(await host.locator('#liveRoster [data-player]').count(),6);
  await host.tap('#livePhoto');await host.tap('#photoLineup');
  await host.locator('#photoFrame').evaluate(i=>i.decode());
  assert.equal(await host.getAttribute('#photoCount','data-count'),'6');
  await capture(host,'group');
  await host.tap('#photoAction');
  await host.locator('#photoFrame[data-mode="action"]').evaluate(i=>i.decode());
  assert.equal(await host.getAttribute('#photoCount','data-count'),'6');
  await capture(host,'group-action');await host.tap('#close');
  await pages[5].tap('#liveBadge');await pages[5].tap('#liveLeave');await host.waitForFunction(()=>LiveRoom.players.length===5);
  await pages[5].waitForFunction(()=>!LiveRoom.self);
  assert.equal((await status(host)).count,5);
  // This player has already left. Release its WebGL context before loading
  // the replacement, keeping six active game scenes throughout the match.
  await pages[5].close();
  await last.tap('#liveJoin');await host.waitForFunction(()=>LiveRoom.players.some(p=>p.name==='远山')&&LiveRoom.players.length===6);
  assert.equal((await status(host)).count,6);
  await last.waitForFunction(()=>ready&&cam.place===4&&LiveRoom.self?.name==='远山');
  await host.tap('#liveBadge');await host.tap('[data-live-time="60"]');await host.tap('#liveStart');
  await Promise.all(pages.filter((p,i)=>i!==5).map(p=>p.waitForFunction(()=>LiveRoom.race?.phase==='running')));
  await capture(host,'match');assert.deepEqual(errors,[]);
  console.log('PASS 6 real web clients, seventh refused and rejoined after exit, shared start and group photo');
 }catch(e){
  console.error(errors);
  console.error(await pages.at(-1).locator('dialog').innerText({timeout:1000}).catch(()=>null));
  await capture(pages[0],'error-host').catch(()=>{});
  throw e;
 }finally{
  for(const p of pages.reverse())if(!p.isClosed())await p.close().catch(()=>{});
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
