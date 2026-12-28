// node tests/isolated.cjs tests/canopy-af.cjs [optional capture directory]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch();
  const out=process.argv[2];
  if(out)fs.mkdirSync(out,{recursive:true});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('https://wild.test/**',r=>{
      const file=new URL(r.request().url()).pathname;
      return file==='/api/me'?r.fulfill({json:{enabled:false}}):r.fulfill({path:path.join('web',file==='/'?'index.html':file)});
    });
    await p.goto('https://wild.test/?map=shushan&v=4&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4);
    // The crown and reed pairs live in the compact room. v=4 alone
    // selects the expanded park. Exercise room coordinates offline.
    await p.evaluate(()=>{
      FramePace.frame=()=>false;
      Object.defineProperty(LiveRoom,'self',{get:()=>({id:1})});
      World.center(4);
    });
    await p.evaluate(()=>World.preload([224,3,245,...Wildlife.ids()]));
    await p.evaluate(()=>{
      window.sampleAt=t=>{
        clock=t;group=World.flock(t);
        for(let i=0;i<24;i++)track(1/30);
        Finder.update();drawField(performance.now());
        return {lock,yaw:cam.yaw,pitch:cam.pitch,
          seen:group.filter(b=>b.grove&&b.visible).map(b=>[b.key,b.id,World.eyeVisible(b,group),Math.round(b.cx),Math.round(b.cy),Math.round(b.sw)])};
      };
      window.viewPair=reed=>{
        lower(true);Pursuit.reset();clearFocus();moveRate=panDistance=0;
        const x=reed?8:0,z=reed?17.9:10,t=reed?2:1;
        Object.assign(cam,{x,z,y:Shushan.floor(x,z)+1.62,yaw:0,pitch:0,sway:0,bob:0});
        const pair=World.flock(t).filter(b=>b.grove&&b.key.startsWith(reed?'reed':'crown'));
        const mid=k=>(pair[0][k]+pair[1][k])/2,dx=mid('x')-x,dz=mid('z')-z;
        cam.yaw=Math.atan2(dx,-dz);cam.pitch=Math.atan2(mid('y')+.09-cam.y,Math.hypot(dx,dz));
        World.project();setZoom(500);lift('button');animateLift(performance.now()+1200);hideTips();
        return sampleAt(t);
      };
    });
    for(const reed of [false,true]){
      const keys=reed?['reed-a','reed-b']:['crown-red','crown-eye'];
      const initial=await p.evaluate(keys=>{
        lower(true);CallTrail.reset();hideTips();setAudio(true);
        const x=keys[0]==='reed-a'?8:0,z=x?17.9:10;
        Object.assign(cam,{x,z,y:Shushan.floor(x,z)+1.62});
        group=World.flock(1);
        // Simulate the audio-start callbacks, including two conspecifics.
        for(const key of keys){
          const b=group.find(o=>o.key===key);
          if(!audio.record(b.id))throw Error('no recording '+b.id);
          showCall(b.id,b.key);
        }
        drawCaller();
        const dock=$('soundDock').getBoundingClientRect();
        const order=callers.map(btn=>btn.source?.key);
        // With the scene paused, turn only the observer. Each dial must
        // follow its own caller, including two of the same species.
        const yaw=cam.yaw;
        for(const offset of [0,Math.PI/2,Math.PI,-Math.PI/2,0]){
          cam.yaw=yaw+offset;clock+=.1;drawCaller();
          for(const btn of callers){
            const b=CallTrail.find(group,btn.source),dial=btn.querySelector('.songDial');
            const expected=Math.atan2(b.x-cam.x,cam.z-b.z)-cam.yaw;
            const matrix=new DOMMatrix(getComputedStyle(dial,'::before').transform);
            const actual=Math.atan2(matrix.b,matrix.a);
            if(dial.offsetWidth<20||Math.cos(actual-expected)<.9998)throw Error('wrong dial '+b.key);
          }
        }
        return {target,yaw:cam.yaw,pitch:cam.pitch,edge:dock.right/cam.w,order};
      },keys);
      assert.ok(initial.edge<.4);
      assert.equal(await p.locator('#callHint button:visible').count(),2);
      assert.deepEqual(initial.order.slice().sort(),keys.slice().sort());
      await p.tap(initial.order[0]===keys[0]?'#lockSong':'#otherSong',{timeout:3000});
      assert.equal(await p.evaluate(()=>CallTrail.active()?.key),keys[0]);
      await p.tap('#lockSong',{timeout:3000});
      const switched=await p.evaluate(()=>[CallTrail.active()?.key,target,cam.yaw,cam.pitch]);
      assert.deepEqual(switched,[keys[1],initial.target,initial.yaw,initial.pitch]);
      const state=await p.evaluate(r=>viewPair(r),reed);
      assert.ok(state.seen.length===2&&state.seen.every(row=>row[2]));
      assert.equal(await p.locator('#afChoice').count(),0);
      assert.equal(await p.isVisible('#soundDock'),false);
      const resultKeys=await p.evaluate(({keys,reed})=>{
        const t=reed?2:1;
        const results=[];
        for(const key of keys){
          const b=group.find(o=>o.key===key),x=b.left+b.eye[0]*b.sw,y=b.sy+b.eye[1]*b.sh;
          [cam.yaw,cam.pitch]=World.point(x+10,y-4);
          World.project(); // normalise the yaw before checking for lens steering
          const before=[cam.yaw,cam.pitch];
          const s=sampleAt(t);
          if(Math.hypot(cam.yaw-before[0],cam.pitch-before[1])>1e-10)throw Error('auto pan '+JSON.stringify([before,cam.yaw,cam.pitch]));
          if(CallTrail.active()?.key!==keys[1])throw Error('AF changed caller');
          results.push(s.lock);
        }
        return results;
      },{keys,reed});
      assert.deepEqual(resultKeys,keys);
      console.log('PASS independent sound selection and nearest eye',keys);
      if(out)await p.screenshot({path:path.join(out,reed?'reed.jpg':'canopy.jpg'),quality:94});
      const capture=await p.evaluate(async()=>{
        const shot=World.expose(clock,lock,tele,false,(subject,all)=>({
          key:subject.key,id:subject.id,...evaluateShot(subject,all)
        }));
        if(!shot)throw Error('lost selected subject at exposure');
        const {src}=await shot.image;
        return {key:shot.key,id:shot.id,score:shot.score,src};
      });
      assert.equal(capture.key,reed?'reed-b':'crown-eye');
      assert.equal(capture.id,reed?245:3);
      assert.ok(capture.score>0&&capture.src.startsWith('data:image/jpeg;base64,'));
      if(out)fs.writeFileSync(path.join(out,reed?'reed-photo.jpg':'canopy-photo.jpg'),Buffer.from(capture.src.split(',')[1],'base64'));
      const result=await p.evaluate(r=>{
        const before=lock;
        const turn=cam.yaw;
        const state=sampleAt(r?5.95:5.88);
        const flight=group.find(o=>o.key===before)?.flight;
        cam.yaw=turn+Math.PI;sampleAt(r?6:6.01);
        const lost=lock!==before;
        lower(true);
        return [!!flight,Math.abs(state.yaw-turn)<1e-10,lost];
      },reed);
      assert.deepEqual(result,[true,true,true]);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
