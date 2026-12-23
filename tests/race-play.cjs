// XY_CAPTURE=work/race node tests/isolated.cjs tests/race-play.cjs 旷野之翼.html
// One real-time round. No network, saved-state injection, RNG override or clock changes.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const source=process.argv[2]||'旷野之翼.html';
const url=source.startsWith('file:')?new URL(source):pathToFileURL(path.resolve(source));
assert.ok(url.protocol==='file:'&&!url.hostname);
url.search='?map=shushan&season=summer';
const out=process.env.XY_CAPTURE;
if(out)fs.mkdirSync(out,{recursive:true});
const errors=[];
function unique(teams){
  assert.equal(teams.length,2);
  for(const ids of teams){
    assert.ok(ids.every(id=>Number.isInteger(id)&&id>=0&&id<420));
    assert.equal(new Set(ids).size,ids.length,'A team counted the same species twice');
  }
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:2,offline:true,
    reducedMotion:'reduce',acceptDownloads:true,serviceWorkers:'block'});
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('websocket',ws=>errors.push('Unexpected WebSocket '+ws.url()));
  page.on('console',m=>{if(m.type()==='error'||/Shader Error|CONTEXT_LOST|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,180))});
  const click=s=>page.click(s);
  const race=()=>page.evaluate(()=>BirdRace.stats());
  const shot=async name=>{
    if(out)await page.screenshot({path:path.join(out,'race-'+name+'.png'),scale:'device'});
  };
  const field=async name=>{
    await page.mouse.move(683,384);
    await page.waitForFunction(()=>!dialog.open&&!hold&&!travel&&$('toast').hidden&&$('receipt').hidden&&
      PeerDemo.stats().visible>0&&BirdRace.stats().phase==='running');
    assert.ok(await page.isVisible('#raceBadge'));
    assert.equal(await page.isVisible('#toast'),false);
    await shot(name);
  };
  const board=async (state,name)=>{
    await click('#raceBadge');
    await page.locator('dialog[open] #raceResult').waitFor();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('#raceResult img')).every(im=>im.complete&&im.naturalWidth));
    await page.evaluate(()=>document.fonts.ready);
    const current=await race();
    assert.equal(current.phase,state);
    unique(current.teams);
    const rows=await page.locator('#raceResult .raceList').evaluateAll(lists=>lists.map(list=>list.querySelectorAll('.raceEntry').length));
    assert.deepEqual(rows,current.teams.map(ids=>ids.length));
    await shot(name);
    return current;
  };
  const shots=[];
  async function photograph(id,fill,preview){
    // Read a real perch and turn using the same control path as the mouse.
    const eligible=await page.evaluate(id=>{
      const b=group.find(b=>b.id===id);
      if(!b||b.flight)return false;
      const {az,el}=World.bearing(b.x,b.y,b.z);
      nudge(-az*World.scale(),el*World.scale());
      return true;
    },id);
    if(!eligible)return false;
    await page.mouse.move(683,384);
    await page.keyboard.down('f');
    try{
      await page.waitForFunction(()=>hold&&!travel&&raised===1);
      const clear=await page.evaluate(([id,fill])=>{
        const bird=()=>World.flock(clock).find(b=>b.id===id);
        const initial=bird();
        if(!initial||initial.flight)return false;
        const size=Math.max(initial.sw,initial.sh)/cam.h;
        setZoom(Math.round(tele*fill/size/10)*10);
        const [x,y]=World.sight();
        for(let j=0;j<5;j++){
          const b=bird();
          nudge(x-b.left-b.sw*b.eye[0],y-b.sy-b.sh*(b.eye[1]+.035));
        }
        return World.onBird(bird(),x,y);
      },[id,fill]);
      if(!clear)return false;
      try{
        await page.waitForFunction(id=>(lock===id&&moveRate<.15&&performance.now()-lastCapture>450)||
          !group.some(b=>b.id===id&&!b.flight),id,{timeout:4500});
      }catch(e){
        if(e.name!=='TimeoutError')throw e;
        return false;
      }
      if(!await page.evaluate(id=>lock===id&&BirdRace.stats().phase==='running',id))return false;
      if(preview)await shot('finder');
      await page.keyboard.press('Space');
      await page.waitForFunction(n=>!shooting&&photos.length===n,shots.length+1,{timeout:6000});
      const item=await page.evaluate(async()=>{
        const [p]=await BirdAlbum.list();
        return {bird:p.bird,name:birds[p.bird].name,place:p.place,season:p.season,score:p.score,mm:p.mm,time:p.time};
      });
      assert.equal(item.bird,id);
      assert.equal(item.place,4);
      assert.equal(item.season,1);
      shots.push(item);
      await page.waitForFunction(id=>BirdRace.stats().teams[0].includes(id),id,{timeout:3500});
      const state=await race();
      unique(state.teams);
      console.log('Shutter',item.name,item.mm+' mm','personal photo',item.score,'team species',state.teams.map(t=>t.length));
      return true;
    }finally{
      await page.keyboard.up('f');
      await page.waitForFunction(()=>!hold&&!travel);
    }
  }
  try{
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&window.BirdRace&&cam.place===4&&cam.season===1&&
      [18,19].every(id=>group.some(b=>b.id===id)));
    await click('#peerBadge');await click('[data-squad="3v3"]');
    await shot('squad');
    await click('#peerDone');
    await page.waitForFunction(()=>!dialog.open&&PeerDemo.stats().players===5&&PeerDemo.stats().visible>0);
    const peers=await page.evaluate(()=>PeerDemo.poses());
    assert.equal(peers.filter(p=>p.team===0).length,2);
    assert.equal(peers.filter(p=>p.team===1).length,3);
    await click('#place');
    // A photo deep link controls only the first outing. Start this timed
    // round on the original trail so the pitta is still on its first perch.
    await page.goto(new URL('?season=summer&spot=ring',url).href,{waitUntil:'domcontentloaded',timeout:45000});
    await click('#hostRace');await click('[data-count="3"]');
    await page.selectOption('#partyTime','60');await shot('setup');
    const started=Date.now();
    await click('#startGame');
    await field('start');
    assert.equal((await race()).seconds,60);
    assert.ok(await page.evaluate(()=>Math.hypot(cam.x,cam.z-16)<.01));
    const home=await page.evaluate(()=>[cam.yaw,cam.pitch]);
    // The starting log and nearby tit are reliable even before visitors arrive.
    assert.ok(await photograph(18,.405,false),'Starting fairy pitta unavailable');
    assert.ok(await photograph(18,.465,true),'Repeat exposure unavailable');
    assert.equal((await race()).teams[0].filter(id=>id===18).length,1);
    // Prefer unobstructed birds. A moving visitor can leave during acquisition.
    const candidates=await page.evaluate(()=>[19,21,10,23,11,22,0,1,...group.filter(b=>b.id>=30).map(b=>b.id)]);
    for(const id of candidates){
      if(new Set(shots.map(p=>p.bird)).size>=3||Date.now()-started>28000)break;
      await photograph(id,.44,false);
    }
    // A last wider shot of the pitta keeps some of the forest in the frame.
    if(Date.now()-started<18000)await photograph(18,.435,false);
    const own=[...new Set(shots.map(p=>p.bird))];
    assert.ok(own.length>=2,'Photograph at least two distinct species');
    // Return to the original sight line without teleporting the player or the birds.
    await page.evaluate(([yaw,pitch])=>nudge(-World.angle(yaw-cam.yaw)*World.scale(),(pitch-cam.pitch)*World.scale()),home);
    await field('play');
    const live=await board('running','live');
    await click('#raceContinue');
    await page.waitForFunction(()=>!dialog.open);
    await page.waitForFunction(()=>BirdRace.stats().phase==='finished',null,{timeout:120000});
    const elapsed=Date.now()-started;
    assert.ok(elapsed>=59000,'Race finished before a real minute elapsed');
    assert.equal(await page.evaluate(()=>dialog.open),false);
    const result=await board('finished','result');
    const [a,b]=result.teams.map(t=>t.length);
    assert.equal(result.remaining,0);
    assert.equal(result.winner,a===b?null:Number(b>a));
    for(const id of own)assert.ok(result.teams[0].includes(id));
    for(const team of [0,1])for(const id of live.teams[team])assert.ok(result.teams[team].includes(id));
    console.log('Final result',elapsed+' ms',result);
    if(out){
      // Export the original saved JPEG bytes, independently of the HUD and result dialog.
      const [url,latest]=await page.evaluate(async()=>{
        const [p]=await BirdAlbum.list();
        return [p.src,p.time];
      });
      assert.equal(latest,shots.at(-1).time);
      assert.match(url,/^data:image\/jpeg;base64,/);
      const bytes=Buffer.from(url.split(',')[1],'base64');
      assert.equal(bytes.readUIntBE(0,3),0xffd8ff);
      assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
      fs.writeFileSync(path.join(out,'race-last.jpg'),bytes);
      fs.writeFileSync(path.join(out,'race.json'),JSON.stringify({elapsed,shots,live,result},null,2));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS offline AI 3v3, one minute, distinct species, repeat and final standings');
  }catch(e){
    await shot('error').catch(()=>{});
    console.error(errors);
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
