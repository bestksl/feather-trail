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
    await p.goto('https://wild.test/?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4);
    await p.evaluate(()=>World.preload([224,3,245]));
    await p.evaluate(()=>{
      // Freeze the field tick, leaving real DOM touch events and WebGL active.
      FramePace.frame=()=>false;
      window.sampleAt=(t,key)=>{
        clock=t;group=World.flock(t);
        for(let i=0;i<24;i++)track(1/30);
        Finder.update();drawField(performance.now());
        return {lock,yaw:cam.yaw,pitch:cam.pitch,options:[...document.querySelectorAll('#afChoice button')].filter(o=>o.offsetWidth).map(o=>o.textContent),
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
      const state=await p.evaluate(r=>viewPair(r),reed);
      console.log(JSON.stringify(state));
      assert.equal(state.options.length,2);
      assert.deepEqual(state.options,reed?['1棕头鸦雀','2棕头鸦雀']:['1红头长尾山雀','2暗绿绣眼鸟']);
      {
        await p.locator('#afChoice button').first().tap({timeout:2500});
        const a=await p.evaluate(t=>sampleAt(t),reed?2:1);
        console.log('touch',a.lock);
        await p.keyboard.press('2');
        const b=await p.evaluate(t=>sampleAt(t),reed?2:1);
        console.log('keyboard',b.lock);
        assert.ok(a.lock&&b.lock&&a.lock!==b.lock);
        assert.equal(a.yaw,b.yaw);assert.equal(a.pitch,b.pitch);
        assert.equal(b.lock,reed?'reed-b':'crown-eye');
        const kept=await p.evaluate(r=>{
          const t=r?2.06:1.05;
          group.reverse();track(0);
          const selected=lock;
          const s=sampleAt(t);
          const b=group.find(o=>o.key===selected);
          if(!audio.record(b.id)||!CallTrail.fromSong(b.id,group,b.key)||CallTrail.active()?.key!==selected)throw Error('wrong caller');
          CallTrail.clear();
          return s;
        },reed);
        assert.equal(kept.lock,b.lock);
      }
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
        const lost=!Pursuit.focusBox({id:r?245:3,key:before});
        lower(true);
        return [!!flight,state.lock===before,state.yaw===turn,lost,$('afChoice').hidden];
      },reed);
      assert.deepEqual(result,[true,true,true,true,true]);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
