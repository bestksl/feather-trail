// Only use a fresh local room: node tests/isolated.cjs tests/live-flock.cjs http://127.0.0.1:PORT/
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/');
const errors=[];
async function client(browser,name,mobile){
  const ctx=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1366,height:768},
    isMobile:mobile,hasTouch:mobile,reducedMotion:mobile?'no-preference':'reduce'});
  const p=await ctx.newPage();
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  p.on('console',m=>{if(/CONTEXT_LOST|GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(0,160))});
  p.setDefaultTimeout(14000);
  await p.goto(url.href);await p.click('#enterSite');await p.click('[data-play=team]');await p.click('#setupLive');await p.fill('#liveName',name);
  return p;
}
async function join(p){
  await p.click('#liveJoin');
  await p.waitForFunction(()=>ready&&Wildlife.shared&&LiveRoom.self&&group.filter(b=>b.shared&&b.id===b.key).length===9);
}
async function point(p,id){
  const {x,y,clear}=await p.evaluate(id=>{
    const b=group.find(o=>o.key===id);
    return {x:b.left+b.sw*b.eye[0],y:b.sy+b.sh*b.eye[1],clear:World.eyeVisible(b,group)};
  },id);
  assert.ok(clear);
  await p.mouse.move(x,y);await p.mouse.down({button:'right'});
  await p.waitForFunction(id=>hold&&!travel&&lock===id,id);
}
async function compare(pages,label){
  const frames=await Promise.all(pages.map(p=>p.evaluate(()=>({
    t:Wildlife.roomTime,local:clock,cmd:LiveRoom.departures[18],
    birds:group.filter(o=>o.shared).map(o=>({key:o.key,x:o.x,y:o.y,z:o.z,f:o.flight}))
  }))));
  const [a,b]=frames,dt=Math.abs(a.t-b.t);
  assert.ok(dt<.48,'abnormal time skew '+dt);
  let worst=0,same=0;
  for(const bird of a.birds){
    const other=b.birds.find(x=>x.key===bird.key);
    if(!other)continue;
    same++;
    const delta=Math.hypot(bird.x-other.x,bird.y-other.y,bird.z-other.z);
    worst=Math.max(worst,delta);
    // The two devices submit different frames. Only allow travel during
    // that interval, never a different destination or an unrelated bird.
    assert.ok(delta<.07+dt*5.9,JSON.stringify({bird,other,dt,delta}));
  }
  assert.ok(same>=9);
  console.log(label,same,'birds',dt.toFixed(3),'s frame difference',worst.toFixed(3),'m max difference');
  return frames;
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const pages=await Promise.all([client(browser,'同场甲',false),client(browser,'同场乙',true)]);
    const [first,second]=pages;
    const status=await (await first.request.get(url.origin+'/live/status')).json();
    assert.equal(status.count,0,'Use a fresh empty local room');
    await join(first);
    await first.waitForFunction(()=>Wildlife.roomTime>1.55);
    await join(second);
    await first.waitForFunction(()=>LiveRoom.players.length===2);
    const start=await compare(pages,'late join');
    assert.ok(start.every(f=>f.birds.find(o=>o.key===18).x===-2.82));
    await first.bringToFront();
    await point(first,18);
    await first.evaluate(()=>LiveRoom.launch(18)); // explicit protocol fixture, separate from aiming
    await Promise.all(pages.map(p=>p.waitForFunction(()=>LiveRoom.departures[18]>0&&group.some(o=>o.key===18&&o.flight))));
    await first.mouse.up({button:'right'});
    await first.waitForFunction(()=>Wildlife.roomTime-LiveRoom.departures[18]>1.6);
    const flight=await compare(pages,'manual launch');
    assert.equal(flight[0].cmd,flight[1].cmd);
    assert.ok(flight.every(f=>f.birds.some(o=>o.key===18&&o.f)));
    // A room menu pauses local render frames, not the route.
    await second.click('#liveBadge');
    await first.waitForFunction(()=>Wildlife.roomTime-LiveRoom.departures[18]>5.15);
    await second.click('#close');
    await second.waitForFunction(()=>!dialog.open&&!group.find(o=>o.key===18).flight&&Math.abs(Wildlife.roomTime-LiveRoom.clock)<.13);
    const landed=await compare(pages,'same landing after paused menu');
    assert.ok(landed.every(f=>f.birds.find(o=>o.key===18).x===-7.68));
    // Check secondary itineraries before projection, which has a different
    // frustum on each device and may omit every bird on a refuge perch.
    await Promise.all(pages.map(async p=>{
      await p.evaluate(()=>{
        const member=Wildlife.roomMember;
        window.lakeSamples=new Map();
        Wildlife.roomMember=(bird,index)=>{
          const route=member(bird,index);
          if(bird.key.startsWith('lake-')){
            const t=Wildlife.roomTime,sample=Wildlife.sample(bird.id,t,route);
            lakeSamples.set(bird.key,{t,x:sample.x,y:sample.y,z:sample.z});
          }
          return route;
        };
      });
      await p.click('#minimap');await p.click('#mapStops');await p.click('[data-stop="3"]');
      await require('./walk-room.cjs')(p,3);
      await p.waitForFunction(()=>Math.hypot(cam.x-Shushan.stations[3].x,cam.z-Shushan.stations[3].z)<.1&&
        [...lakeSamples.values()].some(o=>o.t===Wildlife.roomTime));
    }));
    const [a,b]=await Promise.all(pages.map(p=>p.evaluate(()=>({
      t:Wildlife.roomTime, samples:Object.fromEntries([...lakeSamples].filter(([,o])=>o.t===Wildlife.roomTime))
    }))));
    const skew=Math.abs(a.t-b.t);
    assert.ok(skew<.48,'Lake room time skew '+skew);
    assert.ok(a.samples['lake-1']&&b.samples['lake-1'],'Lake route missing before projection');
    assert.deepEqual(Object.keys(a.samples),Object.keys(b.samples));
    for(const [key,bird] of Object.entries(a.samples)){
      const other=b.samples[key];
      assert.ok(Math.hypot(bird.x-other.x,bird.y-other.y,bird.z-other.z)<.07+skew*5.9,key);
    }
    for(const p of pages){
      await p.click('#liveBadge');await p.click('#liveLeave');
      await p.waitForFunction(()=>!LiveRoom.self&&!Wildlife.shared&&!group.some(o=>o.shared));
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
