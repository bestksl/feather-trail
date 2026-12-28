// node tests/isolated.cjs tests/fishing-browser.cjs
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const server=require('../preview/server.cjs').createServer();
(async()=>{
  const browser=await chromium.launch({headless:true,args:["--mute-audio"]});
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    for(const version of [5,4])await check(browser,version);
  }finally{await browser.close();server.close()}
})();
async function check(browser,version){
    const p=await browser.newPage({viewport:{width:960,height:540},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto('http://127.0.0.1:'+server.address().port+'/?map=shushan&v='+version+'&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&typeof ready!=='undefined'&&ready&&cam.place===4&&!dialog.open,null,{timeout:90000});
    const result=await p.evaluate(async()=>{
      FramePace.frame=()=>false;PeerDemo.mode('off');lower(true);Pursuit.reset();clearFocus();hideTips();
      await World.preload([0,6]);
      // Repeatable encounter, but keep the actual wildlife, renderer, camera and storage.
      const grounds=Fishing.grounds;
      // Both mountain surveys moved the feeding perches to 蜀峰湾.
      // Find a walkable sightline clear of the other stakes for the whole return.
      const [cx,cy,cz]=Shushan.anchors.water[4];
      let wide,x,y,z,impact,key;
      const find=g=>g.find(b=>b.id===0&&b.key===key);
      search:for(const d of [4.2,5.1,6,8,10,12])for(let n=0;n<16;n++){
        x=cx+d*Math.cos(n*Math.PI/8);z=cz+d*Math.sin(n*Math.PI/8);
        if(!World.clear(x,z))continue;
        y=Shushan.floor(x,z)+1.62;
        wide={x,z,y,yaw:Math.atan2(cx-x,z-cz),pitch:Math.atan2(cy-y,d),sway:0,bob:0,frame:1,mm:50,flushRadius:2.4};
        for(let j=0;j<8;j++){
          Fishing.grounds=life=>grounds(life,j/8);
          try{World.center(4)}finally{Fishing.grounds=grounds}
          Object.assign(cam,wide);World.flock(.01);
          const post=World.flock(0).find(b=>b.id===0&&String(b.key).startsWith('loop-')&&Math.abs(b.x-cx)<.1&&Math.abs(b.z-cz)<.1);
          if(!post)continue;
          key=post.key;
          for(let i=125;i<320;i++){
            const b=find(World.flock(i/50));
            if(!b?.spray)continue;
            const at=i/50-b.spray.age+.028;
            const ok=[.29,.53,1.42].every(s=>{
              Object.assign(cam,wide);
              const a=find(World.flock(at+s));
              if(!a?.fish)return false;
              cam.mm=180;
              cam.yaw=Math.atan2(a.x-x,z-a.z);
              cam.pitch=Math.atan2(a.y-y+(a.flight?.05:.215),Math.hypot(a.x-x,a.z-z));
              const g=World.flock(at+s),subject=find(g);
              return subject&&World.eyeVisible(subject,g);
            });
            if(ok){impact=at;break search}
            break;
          }
        }
      }
      if(!impact)throw Error('no visible catch at water posts '+[cx,cy,cz]);
      function aim(s){
        clock=impact+s;
        Object.assign(cam,wide);
        const b=find(World.flock(clock));if(!b)throw Error('missing at '+[s,x,y,z]);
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
      return {seen,view:[x,y,z],impact,album:list.map(p=>[p.bird,Number.isFinite(p.score),p.src.length>5000]),guide:!!book[0],
        launched:World.launch(bird,clock)};
    });
    console.log(JSON.stringify({version,result,errors}));
    await p.close();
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
}
