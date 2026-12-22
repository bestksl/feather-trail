// node tests/isolated.cjs tests/fishing-browser.cjs
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const server=require('../preview/server.cjs').createServer();
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const p=await browser.newPage({viewport:{width:960,height:540},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto('http://127.0.0.1:'+server.address().port+'/?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&typeof ready!=='undefined'&&ready&&cam.place===4&&!dialog.open,null,{timeout:90000});
    const result=await p.evaluate(async()=>{
      FramePace.frame=()=>false;PeerDemo.mode('off');lower(true);Pursuit.reset();clearFocus();hideTips();
      await World.preload([0,6]);
      // Repeatable encounter, but keep the actual wildlife, renderer, camera and storage.
      const grounds=Fishing.grounds;
      Fishing.grounds=life=>grounds(life,0);
      try{World.center(4)}finally{Fishing.grounds=grounds}
      const x=-19.25,z=89.4,y=Shushan.floor(x,z)+1.62;
      const wide={x,z,y,yaw:Math.atan2(3.25,-1.6),pitch:-.54,sway:0,bob:0,frame:1,mm:50,flushRadius:2.4};
      Object.assign(cam,wide);
      // The launch meter can leave the first rendered frame at t=0. Advance
      // once so the following rewind resets the roost with the test seed.
      World.flock(.01);
      const find=g=>g.find(b=>b.id===0&&String(b.key).startsWith('loop-')&&b.z>80);
      let impact;
      for(let i=0;i<320;i++){
        const b=find(World.flock(i/50));
        if(b?.spray){impact=i/50-b.spray.age+.028;break}
      }
      if(!impact)throw Error('no dive from south lake flock');
      function aim(s){
        clock=impact+s;
        Object.assign(cam,wide);
        const b=find(World.flock(clock));
        cam.mm=tele=180;
        cam.yaw=Math.atan2(b.x-x,z-b.z);
        cam.pitch=Math.atan2(b.y-y+(b.flight?.05:.215),Math.hypot(b.x-x,z-b.z));
        group=World.flock(clock);
        World.draw(clock,group,b.key,1,true);
        return find(group);
      }
      const seen=[];
      for(const s of [-2,-.154,.079,.29,.53,1.42]){
        const b=aim(s);
        seen.push({key:b.key,id:b.id,stage:b.stage,visible:b.visible,fish:!!b.fish,
          species:b.rig?.geometry.userData.species,eye:World.eyeVisible(b,group),focus:World.focusPoint(b,group)});
        if(s===.079){
          if(!b.spray||World.launch(b,clock)||World.expose(clock,b.key,tele,true,evaluateShot,true))throw Error('submerged bird was actionable');
        }
        if(s===.29||s===1.42){
          if(!hold){lift('key');travel=null}
          clearFocus();Pursuit.reset();
          for(let i=0;i<60;i++)track(1/60);
          const saved=await shoot(false,true);
          Object.assign(seen.at(-1),{lock,saved});
        }
      }
      const list=await db.list(),book=await db.journal();
      const bird=aim(3.4);
      return {seen,album:list.map(p=>[p.bird,Number.isFinite(p.score),p.src.length>5000]),guide:!!book[0],
        launched:World.launch(bird,clock)};
    });
    console.log(JSON.stringify({result,errors}));
    assert.deepEqual(errors,[]);
    const {seen}=result;
    assert.ok(seen.every(b=>b.key===seen[0].key&&b.id===0));
    assert.ok(!seen[2].visible&&!seen[2].focus);
    assert.ok(seen.every((b,i)=>i===2||b.focus));
    assert.equal(seen[3].species,0);
    assert.equal(seen[3].stage,'叼鱼出水');
    assert.equal(seen[5].stage,'衔鱼');
    for(const b of [seen[3],seen[5]])assert.ok(b.eye&&b.fish&&b.saved&&b.lock===b.key);
    assert.deepEqual(result.album,[[0,true,true],[0,true,true]]);
    assert.ok(result.guide&&result.launched);
  }finally{await browser.close();server.close()}
})();
