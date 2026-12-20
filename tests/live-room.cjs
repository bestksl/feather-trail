// node tests/isolated.cjs tests/live-room.cjs http://127.0.0.1:PORT
// Run against an empty local room. Two isolated browser profiles, real input,
// real sockets and no mutations to the game's state, clock, or network frames.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const base=new URL(process.argv[2]);
assert.ok(base.protocol==='http:'&&base.hostname==='127.0.0.1'&&base.port&&base.href===base.origin+'/',
          'Supply the loopback URL of the test game with an explicit port');
const out=process.env.XY_CAPTURE,errors=[];
if(out)fs.mkdirSync(out,{recursive:true});
async function photo(p,name){
  if(!out)return;
  await p.waitForTimeout(250);
  await p.screenshot({path:path.join(out,'live-'+name+'.png')});
}
async function client(browser,mobile){
  const ctx=await browser.newContext({isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1.5,
    viewport:mobile?{width:844,height:390}:{width:1280,height:720},
    reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.origin===base.origin||url.protocol==='data:')return r.continue();
    errors.push('Non-local request '+url.origin);return r.abort();
  });
  // Let Playwright pass through only this local server's WebSocket.
  await ctx.routeWebSocket(new RegExp('^wss?://(?!127\\.0\\.0\\.1:'+base.port+'/live(?:\\?|$))'),
    ws=>{errors.push('Unexpected socket '+ws.url());return ws.close()});
  const p=await ctx.newPage();
  p.setDefaultTimeout(40000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',e=>{if(/CONTEXT_LOST|GL_INVALID|Shader Error/.test(e.text()))errors.push(e.text().slice(0,160))});
  p.on('websocket',ws=>assert.equal(new URL(ws.url()).host,base.host));
  return p;
}
const atField=()=>typeof ready!=='undefined'&&ready&&!dialog.open&&cam.place===4&&cam.season===1;
async function join(p,home,name,team){
  const press=s=>home?p.tap(s):p.click(s);
  await p.goto(base.href+(home?'':'?map=shushan&season=summer'),{waitUntil:'domcontentloaded'});
  if(!home){
    await p.waitForFunction(atField);
    assert.ok(await p.evaluate(()=>!LiveRoom.self&&PeerDemo.poses().length===1));
  }
  if(!home)await press('#place');
  await press('#enterSite');await press('[data-play=team]');await press('#setupLive');
  await p.fill('#liveName',name);
  await press('[data-side="'+team+'"]');
  await photo(p,home?'join-home':'join-field');
  await press('#liveJoin');
  await p.waitForFunction(atField);
  await p.waitForFunction(name=>LiveRoom.self?.name===name,name);
  return p.evaluate(()=>({id:LiveRoom.self.id,name:LiveRoom.self.name,team:LiveRoom.self.team}));
}
async function paired(p,me,other){
  await p.waitForFunction(other=>LiveRoom.players.length===2&&PeerDemo.poses().length===1&&
    PeerDemo.poses()[0].name===other.name,other);
  const result=await p.evaluate(()=>({
    roster:LiveRoom.players.map(({id,name,team})=>({id,name,team})),
    peers:PeerDemo.poses().map(({id,name,team})=>({id,name,team}))
  }));
  assert.deepEqual(result.roster.sort((a,b)=>a.id-b.id),[me,other].sort((a,b)=>a.id-b.id));
  assert.deepEqual(result.peers,[other]);
}
const pose=p=>p.evaluate(()=>({x:cam.x,z:cam.z,yaw:cam.yaw}));
async function synced(sender,observer,who){
  const actual=await pose(sender);
  await observer.waitForFunction(({actual,who})=>{
    const close=a=>a&&Math.hypot(a.x-actual.x,a.z-actual.z)<.12&&Math.abs(World.angle(a.yaw-actual.yaw))<.05;
    return close(LiveRoom.players.find(v=>v.name===who))&&close(PeerDemo.poses().find(v=>v.name===who));
  },{actual,who});
  return actual;
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  let phone,pc;
  try{
    phone=await client(browser,true);pc=await client(browser,false);
    const host=await join(phone,true,'蜀山青羽',0);
    const guest=await join(pc,false,'林风_23',1);
    assert.notEqual(host.id,guest.id);assert.equal(host.team,0);assert.equal(guest.team,1);
    await paired(phone,host,guest);await paired(pc,guest,host);
    const before=await synced(pc,phone,guest.name);
    await synced(phone,pc,host.name);
    await phone.waitForFunction(()=>PeerDemo.stats().visible===1&&PeerDemo.stats().draws>0);
    await photo(phone,'mobile-field');
    console.log('Shared roster',host,guest);
    await pc.keyboard.press('Control');
    await phone.waitForFunction(()=>PeerDemo.poses()[0]?.stance>.91);
    await photo(phone,'peer-crouch');
    await pc.keyboard.press('Control');
    await phone.waitForFunction(()=>PeerDemo.poses()[0]?.stance<.1);
    await phone.tap('#crouch');
    await pc.waitForFunction(()=>PeerDemo.poses()[0]?.stance>.91);
    await phone.tap('#crouch');
    await pc.waitForFunction(()=>PeerDemo.poses()[0]?.stance<.1);
    await pc.keyboard.down('w');
    try{
      await pc.waitForFunction(v=>Math.hypot(cam.x-v.x,cam.z-v.z)>.85,before);
    }finally{await pc.keyboard.up('w')}
    const after=await synced(pc,phone,guest.name);
    assert.ok(Math.hypot(before.x-after.x,before.z-after.z)>.8);
    // Use the actual roster action to look back at the first photographer.
    await pc.click('#liveBadge');
    await pc.click('#liveRoster [data-player="'+host.id+'"]');
    await pc.waitForFunction(()=>!dialog.open);
    await pc.waitForFunction(()=>PeerDemo.stats().visible===1&&PeerDemo.stats().draws>0);
    const turned=await synced(pc,phone,guest.name);
    assert.ok(Math.abs(turned.yaw-before.yaw)>.3);
    console.log('Walk and turn',before,turned);
    await pc.keyboard.down('f');
    try{
      await pc.waitForFunction(()=>!!hold&&!travel);
      await phone.waitForFunction(()=>PeerDemo.poses()[0]?.lift>.85);
      await photo(phone,'mobile-peer-aiming');
    }finally{await pc.keyboard.up('f')}
    await pc.waitForFunction(()=>!hold&&!travel);
    await phone.waitForFunction(()=>PeerDemo.poses()[0]?.lift<.15);
    await phone.tap('#af');
    await pc.waitForFunction(()=>PeerDemo.poses()[0]?.lift>.85&&PeerDemo.stats().visible===1);
    await photo(pc,'desktop-peer-aiming');
    await phone.tap('#af');
    await phone.waitForFunction(()=>!hold&&!travel);
    await pc.waitForFunction(()=>PeerDemo.poses()[0]?.lift<.15);
    await phone.tap('#minimap');await phone.tap('#mapStops');await phone.waitForSelector('#parkPlan');
    await photo(phone,'mobile-map');await phone.tap('#close');
    await phone.tap('#liveBadge');
    await phone.waitForFunction(names=>names.every(name=>document.querySelector('#liveRoster')?.textContent.includes(name)),
      [host.name,guest.name]);
    await phone.tap('[data-live-time="60"]');
    await photo(phone,'mobile-roster');await phone.tap('#liveStart');
    for(const p of [phone,pc]){
      await p.waitForFunction(()=>LiveRoom.race?.phase==='running'&&LiveRoom.race.seconds===60&&
        LiveRoom.race.remaining>0&&LiveRoom.race.remaining<=60);
    }
    await photo(pc,'desktop-race');
    await pc.click('#liveBadge');await pc.click('#liveLeave');
    await pc.waitForFunction(()=>!LiveRoom.self&&PeerDemo.poses().length===1);
    // A host menu may still be open after starting the match.
    if(await phone.isVisible('dialog[open]'))await phone.tap('#close');
    await phone.waitForFunction(()=>LiveRoom.players.length===1&&LiveRoom.players[0].id===LiveRoom.self.id&&
      !PeerDemo.poses().length&&!PeerDemo.stats().visible);
    await phone.tap('#liveBadge');await phone.tap('#liveLeave');
    await phone.waitForFunction(()=>!LiveRoom.self);
    if(await pc.isVisible('dialog[open]'))await pc.click('#close');
    await pc.click('#peerBadge');await pc.click('[data-squad="1v1"]');await pc.click('#peerDone');
    await pc.waitForFunction(()=>!LiveRoom.self&&PeerDemo.stats().simulated&&PeerDemo.poses().length===1);
    await pc.click('#peerBadge');await pc.click('[data-squad="solo"]');await pc.click('#peerDone');
    await pc.waitForFunction(()=>!LiveRoom.self&&!PeerDemo.poses().length&&!PeerDemo.stats().simulated);
    await pc.goto(base.href,{waitUntil:'domcontentloaded'});await pc.click('#enterSite');await pc.click('[data-play=team]');await pc.click('#setupLive');
    assert.equal(await pc.inputValue('#liveName'),guest.name);
    assert.deepEqual(errors,[]);
    console.log('PASS two real clients, names, positions, orientation, lift, map, shared race, leave, solo/AI and saved ID');
  }catch(e){
    console.error(errors);
    for(const [label,p] of [['phone',phone],['pc',pc]])if(p&&!p.isClosed()){
      console.error(label,await p.evaluate(()=>({
        ui:document.querySelector('dialog[open]')?.innerText.slice(0,240),
        me:typeof LiveRoom!=='undefined'&&LiveRoom.self,
        others:typeof PeerDemo!=='undefined'&&PeerDemo.poses()
      })).catch(()=>null));
      await photo(p,label+'-error').catch(()=>{});
    }
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
