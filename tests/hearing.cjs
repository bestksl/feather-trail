// One listen should point at the bird at once: an arrow around the reticle,
// the direction and the range. A second press or the timeout clears it.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    const url=new URL(process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href);
    url.searchParams.set('map','shushan');url.searchParams.set('season','summer');
    const p=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url.href,{timeout:60000,waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:60000});
    const state=()=>p.evaluate(()=>({label:CallTrail.label,active:!!CallTrail.active(),
      cue:!$('callCue').hidden,text:$('callCueText').textContent,
      pressed:$('listen').getAttribute('aria-pressed')}));
    assert.deepEqual(await state(),{label:'听声',active:false,cue:false,text:'',pressed:'false'});

    // A single press shows the cue immediately, without a second lock press.
    await p.keyboard.press('h');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    await p.evaluate(()=>{
      const b=group.find(b=>b.key===target)??group.find(b=>b.id===target);
      cam.yaw+=World.bearing(b.x,b.y,b.z).az+Math.PI/2;
    });
    await p.waitForFunction(()=>!$('callCue').hidden&&$('callCueText').textContent.startsWith('左侧 · '));
    const seen=await state();
    assert.equal(seen.active,true);assert.equal(seen.pressed,'true');
    assert.match(seen.text,/^左侧 · \d+ 米$/);
    const geo=await p.evaluate(()=>{
      const c=$('callCue'),s=c.style,theta=CallTrail.cue(group).theta;
      return {left:parseFloat(s.left),top:parseFloat(s.top),
        angle:parseFloat(s.getPropertyValue('--cue-angle')),theta,w:cam.w,h:cam.h};
    });
    const radius=Math.max(110,Math.min(geo.w,geo.h)*.33);
    assert.ok(Math.abs(Math.hypot(geo.left-geo.w/2,geo.top-geo.h/2)-radius)<1.5,'cue orbits the reticle');
    assert.ok(Math.abs(geo.angle-(geo.theta*180/Math.PI+90))<1,'arrow points at the bird');

    await p.keyboard.press('h');
    await p.waitForFunction(()=>CallTrail.label==='听声'&&$('callCue').hidden);
    assert.equal((await state()).cue,false);

    // The 20-second stop is silent state; the HUD must not keep a stale cue.
    await p.keyboard.press('h');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    await p.evaluate(()=>{const d=Date.now;window.__now=d;Date.now=()=>d()+21000});
    await p.waitForFunction(()=>CallTrail.label==='听声'&&$('callCue').hidden,null,{timeout:3000});
    await p.evaluate(()=>{Date.now=window.__now});
    assert.equal(await p.evaluate(()=>$('callCue').hidden),true);

    // Changing the goal retires the old bird's cue (for example after a shot).
    await p.keyboard.press('h');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    await p.evaluate(()=>{target=group.find(b=>b.id!==target).id;updateGoal()});
    await p.waitForFunction(()=>CallTrail.label==='听声'&&$('callCue').hidden);

    // An ambient call hint lasts past its longest recording and its button
    // starts the same cue directly.
    await p.mouse.click(640,360);
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>!document.pointerLockElement);
    await p.evaluate(()=>BirdSound.unlock());
    await p.waitForTimeout(300);
    const song=await p.evaluate(()=>{
      audio.stop();$('callHint').hidden=true;
      const id=Wildlife.ids().find(i=>audio.record(i)&&audio.record(i).duration>4);
      const b=group.find(b=>b.id===id);
      environmentalSound('song',id,b.x,b.y,b.z);
      return {id,duration:audio.record(id).duration};
    });
    assert.ok(song.id!=null&&song.duration>4);
    await p.waitForSelector('#callHint:not([hidden])',{timeout:10000});
    assert.equal(await p.isVisible('#lockSong'),true);
    assert.match(await p.innerText('#lockSong'),/追踪/);
    await p.waitForTimeout(3300);
    assert.equal(await p.isVisible('#callHint'),true,'hint must outlast a 4.3 s call');
    await p.click('#lockSong');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    assert.equal(await p.evaluate(()=>CallTrail.active().id),song.id);
    await p.evaluate(()=>clue());

    assert.deepEqual(errors,[]);
    console.log('PASS single listen cue, bearing, range, timeout, goal reset and ambient call');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
