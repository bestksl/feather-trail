// One listen should point at the bird at once with an edge-mounted arrow,
// the direction and the range. Only idle time counts toward expiry.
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
      const box=c.getBoundingClientRect();
      return {right:box.right,angle:parseFloat(s.getPropertyValue('--cue-angle')),theta,w:cam.w};
    });
    assert.ok(geo.right<geo.w*.4,'cue stays out of the central view');
    assert.ok(Math.abs(geo.angle-(geo.theta*180/Math.PI+90))<1,'arrow points at the bird');

    await p.keyboard.press('h');
    await p.waitForFunction(()=>CallTrail.label==='听声'&&$('callCue').hidden);
    assert.equal((await state()).cue,false);

    // Walk past the old 20-second timeout, turn away and force a refresh
    // of the objective (also happens when a photo finishes saving).
    await p.keyboard.press('h');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    const caller=await p.evaluate(()=>{
      const d=Date.now;window.__now=d;Date.now=()=>d()+90000;
      cam.yaw+=Math.PI;updateGoal();return CallTrail.active().key;
    });
    await p.keyboard.down('w');
    await p.waitForFunction(()=>cam.walked>1);
    await p.keyboard.up('w');
    await p.evaluate(()=>{Date.now=window.__now});
    assert.equal((await state()).cue,true);
    assert.equal(await p.evaluate(()=>CallTrail.active().key),caller);
    const idle=await p.evaluate(()=>{
      const same=()=>CallTrail.active()?.key;
      const start=same();
      CallTrail.activity();
      for(let i=0;i<6;i++){
        CallTrail.tick(19.9,false);
        if(same()!==start)throw Error('expired while searching');
        if(i%2)CallTrail.tick(.1,true);else nudge(3,0);
      }
      CallTrail.tick(19.9,false);
      const before=same();
      CallTrail.tick(.11,false);
      drawCaller();
      return {start,before,expired:!CallTrail.active(),hidden:$('callCue').hidden};
    });
    assert.deepEqual(idle,{start:caller,before:caller,expired:true,hidden:true});
    await p.keyboard.press('h');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    await p.evaluate(()=>chooseBird(group.find(b=>b.id!==target).id,cam.place));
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
    assert.match(await p.getAttribute('#lockSong','aria-label'),/追踪.*鸣叫/);
    await p.waitForTimeout(3300);
    assert.equal(await p.isVisible('#callHint'),true,'hint must outlast a 4.3 s call');
    await p.click('#lockSong');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    assert.equal(await p.evaluate(()=>CallTrail.active().id),song.id);
    await p.evaluate(()=>clue());

    assert.deepEqual(errors,[]);
    console.log('PASS listen bearing, renewal and 20s idle expiry, manual stop, target change and ambient call');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
