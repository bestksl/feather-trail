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
      const b=CallTrail.find(group,CallTrail.active());
      if(!CallTrail.local(b))throw Error('listening outside local range');
      cam.yaw+=World.bearing(b.x,b.y,b.z).az+Math.PI/2;
      drawCaller();
    });
    await p.waitForFunction(()=>!$('callCue').hidden&&$('callCueText').textContent.startsWith('左侧 · '));
    const seen=await state();
    assert.equal(seen.active,true);assert.equal(seen.pressed,'true');
    assert.match(seen.text,/^左侧 · \d+ 米$/);
    const geo=await p.evaluate(()=>{
      const c=$('callCue'),s=c.style,b=CallTrail.find(group,CallTrail.active());
      const heading=Math.atan2(b.x-cam.x,cam.z-b.z)-cam.yaw;
      const box=c.getBoundingClientRect();
      return {right:box.right,angle:parseFloat(s.getPropertyValue('--cue-angle')),heading,w:cam.w};
    });
    assert.ok(geo.right<geo.w*.4,'cue stays out of the central view');
    assert.ok(Math.abs(wrapDegrees(geo.angle-geo.heading*180/Math.PI))<1,'arrow points at the bird');
    function wrapDegrees(deg){return deg-360*Math.round(deg/360)}
    // A compass bearing is unaffected by tilt. Up means forward, down behind.
    const turn=await p.evaluate(()=>{
      const b=CallTrail.find(group,CallTrail.active()),{yaw,pitch}=cam;
      const bearing=Math.atan2(b.x-cam.x,cam.z-b.z);
      const angles=[0,45,90,179,-179,-90].map(deg=>{
        cam.yaw=bearing-deg*Math.PI/180;cam.pitch=.46;
        drawCaller();
        return parseFloat($('callCue').style.getPropertyValue('--cue-angle'));
      });
      Object.assign(cam,{yaw,pitch});drawCaller();return angles;
    });
    assert.deepEqual(turn,[0,45,90,179,-179,-90]);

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
    // An explicit species across the park doesn't silently switch to
    // the local long-tailed tit. The player can opt back into nearby listening.
    await p.evaluate(()=>chooseBird(18,cam.place));
    await p.waitForFunction(()=>CallTrail.label==='听声'&&$('callCue').hidden);
    await p.keyboard.press('h');
    assert.equal((await state()).active,false);
    await p.click('#task');await p.click('#listenNearby');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    assert.equal(await p.evaluate(()=>target===18&&CallTrail.local(CallTrail.find(group,CallTrail.active()))),true);
    await p.keyboard.press('h');

    // An ambient call hint lasts past its longest recording and its button
    // starts the same cue directly.
    await p.mouse.click(640,360);
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>!document.pointerLockElement);
    await p.evaluate(()=>BirdSound.unlock());
    await p.waitForTimeout(300);
    const song=await p.evaluate(()=>{
      audio.stop();CallTrail.silence();$('callHint').hidden=true;
      // Observe the actual field job and panner. A new preview would cancel
      // this promise, even if its audio had not finished decoding yet.
      const call=audio.call,create=BaseAudioContext.prototype.createStereoPanner;
      window.songProbe={previews:0};
      BaseAudioContext.prototype.createStereoPanner=function(){
        const node=create.call(this);
        songProbe.lastPan=node.pan;
        return node;
      };
      audio.call=(id,pan,level,options)=>{
        if(!options?.ambient)songProbe.previews++;
        const job=call(id,pan,level,options);
        if(!songProbe.job){
          songProbe.job=job;
          const start=options.started;
          options.started=()=>{songProbe.pan=songProbe.lastPan;songProbe.at=performance.now();start()};
        }
        return job;
      };
      const b=selectSong(),{id,key}=b;
      // Simulate crossing to another part of the map before decode.
      let pending;
      const probe=audio.call;
      audio.call=(id,pan,level,job)=>{pending=job};
      environmentalSound('song',id,b.x,b.y,b.z,key);
      const x=cam.x;
      cam.x+=370;
      if(pending.valid()||pending.spatial().volume)throw Error('stale song survived a move');
      cam.x=x;audio.call=probe;
      environmentalSound('song',id,b.x,b.y,b.z,key);
      return {id,key,duration:audio.record(id).duration};
    });
    assert.ok(song.id!=null&&song.duration>4);
    await p.waitForSelector('#callHint:not([hidden])',{timeout:10000});
    assert.equal(await p.isVisible('#lockSong'),true);
    assert.match(await p.getAttribute('#lockSong','aria-label'),/追踪.*鸣叫/);
    // Turn each ear toward the singer without restarting the recording.
    for(const sign of [1,-1]){
      await p.evaluate(({id,key,sign})=>{
        const b=CallTrail.find(group,{id,key});
        cam.yaw+=World.bearing(b.x,b.y,b.z).az-sign*Math.PI/2;
      },{...song,sign});
      await p.waitForFunction(s=>songProbe.pan.value*s>.8,sign,{timeout:1500});
    }
    await p.waitForFunction(()=>performance.now()-songProbe.at>=3300);
    assert.equal(await p.isVisible('#callHint'),true,'hint must last through the recording');
    await p.click('#lockSong');
    await p.waitForFunction(()=>CallTrail.label==='停止');
    assert.equal(await p.evaluate(()=>CallTrail.active().key),song.key);
    await p.evaluate(()=>clue());
    assert.equal(await p.evaluate(()=>songProbe.job),'done','stop tracking must let the original recording finish');
    assert.equal(await p.evaluate(()=>songProbe.previews),0,'tracking must not play a preview');
    await p.evaluate(()=>{clue();clue()});
    assert.equal(await p.evaluate(()=>songProbe.previews),0,'direct tracking is silent too');

    assert.deepEqual(errors,[]);
    console.log('PASS listen bearing, renewal and 20s idle expiry, manual stop, target change and ambient call');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
