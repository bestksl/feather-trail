// /usr/bin/python3 tests/loopback.py tests/mountain-loop.cjs
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]),out=process.env.XY_CAPTURE,mobile=process.env.XY_MOBILE==='1';
assert.equal(url.hostname,'127.0.0.1');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
 try{
  const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1366,height:768},
    isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[],tap=s=>mobile?p.tap(s):p.click(s);
  p.on('pageerror',err=>{console.error(err.message);errors.push(err.message)});
  p.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,230))});
  p.setDefaultTimeout(11000);
  const shot=async name=>{
    if(out)await p.screenshot({path:out+'/'+(mobile?'phone':'desk')+name+'.jpg',quality:93});
  };
  await p.goto(url.href);
  for(const id of [4,5]){
    if(id===5){await tap('#place');await tap('#moonlight')}
    await tap('[data-season="summer"]');await tap('#enterSite');await tap('#startGame');
    await p.waitForFunction(id=>ready&&cam.place===id&&typeof World!=='undefined',id);
    const test=await p.evaluate(()=>{
      const route=Shushan.route;
      const blocked=[],slope=[];
      const run=route.reduce((total,[x,z],i)=>{
        const [a,b]=route[(i+1)%route.length];
        const distance=Math.hypot(x-a,z-b);
        const dy=Shushan.floor(x,z)-Shushan.floor(a,b);
        slope.push(Math.abs(dy)/distance);
        for(let j=0;j<8;j++){
          const phi=j*Math.PI/4;
          // The summit plaza's tree pits, benches and rail sit on the old
          // route; allow them only inside the terrace, keep the trail clear elsewhere.
          if(!Shushan.summitDeck(x,z,.42)&&(!World.clear(x,z)||!World.clear(x+1.32*Math.sin(phi),z+1.32*Math.cos(phi))))blocked.push(i);
        }
        return total+distance;
      },0);
      return {blocked:[...new Set(blocked)],run,maxGrade:Math.max(...slope),
        valid:Shushan.stations.every(s=>World.clear(s.x,s.z)),summit:Shushan.floor(-48,0)};
    });
    console.log('track',test);
    for(const i of [5,4,6]){
      await tap('#minimap');await tap('#mapStops');await p.waitForSelector('#parkPlan');
      if(i===5)await shot(id+'-map');
      await tap('[data-stop="'+i+'"]');
      await require('./finish-ride.cjs')(p,i);
      await p.waitForFunction(i=>!dialog.open&&Shushan.zone(cam.x,cam.z)===i,i);
      await p.waitForTimeout(400);
      if(i===5)await p.waitForFunction(()=>$('toast').hidden);
      await shot(id+'-'+i);
      if(i===5){
        await tap('#motor');await tap('#groupCar');
        await p.waitForSelector('#photoFrame[data-mode=vehicle]');
        assert.match(await p.innerText('#photoVehicle'),/山顶/);
        await p.locator('#photoFrame').evaluate(i=>i.decode());
        if(out){
          const [photo]=await Promise.all([p.waitForEvent('download'),tap('#photoSave')]);
          await photo.saveAs(out+'/'+(mobile?'phone':'desk')+id+'-bike.jpg');
        }
        await tap('#close');
        await p.waitForFunction(()=>!dialog.open);
      }
      const list=await p.evaluate(()=>group.filter(b=>typeof b.key==='string'&&b.key.startsWith('loop-')).map(b=>[b.key,b.id,World.eyeVisible(b,group)]));
      console.log(id,i,list);
      assert.ok(list.some(b=>b[2]),'no visible bird at station '+i);
    }
    assert.ok(test.valid&&test.run>275&&test.summit>24&&!test.blocked.length);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS road, perches and station coverage');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
