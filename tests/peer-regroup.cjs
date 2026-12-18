// Exercise the visual centre of each blue teammate, not the padded render bounds.
const assert=require('node:assert/strict'),path=require('path');
const {pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    for(const [width,height,mobile] of [[844,390,true],[390,844,false],[1280,800,false]]){
      const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,offline:true});
      const errors=[];
      p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
      p.on('websocket',s=>errors.push(s.url()));
      const tap=s=>mobile?p.tap(s):p.click(s);
      const shot=async key=>{
        if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,key+width+'.png')});
      };
      const inView=async (n,turnedAt)=>{
        await p.waitForFunction(({n,turnedAt})=>{
          // The game's 80 ms frame cap slows walking on software WebGL.
          if(turnedAt!=null&&clock-turnedAt>10.5)throw Error('No teammate in view after 10.5 game seconds');
          const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw),scale=World.scale();
          return !dialog.open&&PeerDemo.stats().draws>0&&PeerDemo.poses().filter(q=>{
            if(q.team)return false;
            const dx=q.x-cam.x,dz=q.z-cam.z,dy=Shushan.floor(q.x,q.z)+1-cam.y;
            const forward=dx*s-dz*c,depth=forward*Math.cos(cam.pitch)+dy*Math.sin(cam.pitch);
            if(depth<1)return false;
            const x=(dx*c+dz*s)*scale/depth,y=(dy*Math.cos(cam.pitch)-forward*Math.sin(cam.pitch))*scale/depth;
            return Math.abs(x)<cam.w*.49&&Math.abs(y)<cam.h*.49;
          }).length>=n;
        },{n,turnedAt},{timeout:turnedAt==null?2800:60000});
      };
      try{
        await p.goto(pathToFileURL(path.resolve('旷野之翼.html')).href+'?season=summer');
        await tap('#setupTeam');await tap('[data-ai="0"]');await tap('#peerDone');
        await tap('#enterSite');await p.waitForFunction(()=>ready&&cam.place===4);
        await inView(1);await shot('first');
        await tap('#peerBadge');await tap('[data-squad="allies"]');await tap('#peerDone');await inView(3);
        await p.evaluate(()=>{cam.yaw+=Math.PI;World.project()});
        await tap('#peerBadge');await tap('[data-squad="allies"]');
        assert.equal(await p.innerText('#peerDone'),'集合队友');
        await tap('#peerDone');await inView(3);await shot('regroup');
        const turnedAt=await p.evaluate(()=>{cam.yaw+=Math.PI;World.project();return clock});
        await inView(1,turnedAt);
        await p.evaluate(()=>{cam.pitch=.92;World.project()});
        await tap('#peerBadge');await tap('[data-squad="solo"]');await tap('[data-ai="0"]');await tap('#peerDone');
        await inView(1);await shot('level');
        await tap('#peerBadge');await tap('[data-peer="off"]');await tap('#peerDone');
        await p.waitForFunction(()=>PeerDemo.stats().mode==='off'&&!PeerDemo.stats().visible);
        await tap('#peerBadge');await tap('[data-squad="allies"]');await tap('#peerDone');await inView(2);
        await tap('#peerBadge');await tap('[data-squad="1v1"]');
        assert.match(await p.innerText('#peerStatus'),/独自对战 1 名红队对手/);
        await tap('#peerDone');assert.equal(await p.evaluate(()=>PeerDemo.poses().filter(q=>!q.team).length),0);
        assert.deepEqual(errors,[]);
        console.log(width,'PASS first launch, turning, regrouping, sky, display modes and 1v1');
      }catch(e){await shot('fail');console.log(await p.evaluate(()=>[cam.pitch,cam.yaw,PeerDemo.poses()]));throw e}
      finally{await p.close()}
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
