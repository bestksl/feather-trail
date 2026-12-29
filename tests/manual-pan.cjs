// Run with python3 tests/loopback.py tests/manual-pan.cjs. Use real browser
// events. Freeze neither the bird nor the camera, even on the no-input pass.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
url.search='?map=shushan&v=4&season=summer&spot=ring';
async function run(browser,touch){
  const width=touch?844:1366,height=touch?390:768;
  const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(10500);
  p.on('pageerror',e=>errors.push(String(e)));
  await p.addInitScript(()=>{
    let seed=10871;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  });
  const read=()=>p.evaluate(()=>{
    const b=group.find(b=>b.key===18);
    const rect=$('reticle').getBoundingClientRect();
    return {yaw:cam.yaw,pitch:cam.pitch,streak:cam.streak,mm:cam.mm,lock,clock,
      x:b.left+b.eye[0]*b.sw,y:b.sy+b.eye[1]*b.sh,airborne:b.flight,
      focus:[rect.x+rect.width/2,rect.y+rect.height/2],intended:[reticleBox.x,reticleBox.y]};
  });
  try{
    await p.goto(url.href);
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&group.length>=3);
    assert.equal(await p.locator('#flyMode').count(),0);
    await p.keyboard.press('t');
    assert.deepEqual(await p.evaluate(()=>[Pursuit.flying,AutoShot.active]),[false,true]);
    await p.keyboard.press('t');
    assert.equal(await p.evaluate(()=>AutoShot.active),false);
    // The pitta now rotates through the forest. Prepare a real visitor at a
    // clear viewpoint before any input, leaving movement and AF untouched.
    await p.evaluate(async()=>{
      await World.preload([18]);
      // The ring entrance has an isolated landing. The northern slope
      // has several natural takeoff destinations inside the 30 m limit.
      Object.assign(cam,{x:126,z:-906,y:World.footing(126,-906)+1.62,yaw:0,pitch:0});
      World.project();
      if(!Wildlife.ids().includes(18)&&!Wildlife.exchange(18,null,cam))throw Error('No pitta perch');
      const bird=Wildlife.sample(18,clock);
      for(const r of [10,12,8,14])for(let i=0;i<16;i++){
        const x=bird.x+r*Math.sin(i*Math.PI/8),z=bird.z+r*Math.cos(i*Math.PI/8);
        if(!World.clear(x,z))continue;
        Object.assign(cam,{x,z,y:World.footing(x,z)+1.62,yaw:Math.atan2(bird.x-x,z-bird.z)});
        cam.pitch=World.bearing(bird.x,bird.y,bird.z).el;
        group=World.flock(clock);
        const b=group.find(o=>o.key===18);
        if(b?.visible&&World.eyeVisible(b,group))return;
      }
      throw Error('No unobstructed pitta view');
    });
    const start=await read();
    let x=start.x,y=start.y;
    const cdp=await ctx.newCDPSession(p);
    const finger=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:5,x,y}]});
    if(touch)await finger('touchStart');
    else{await p.mouse.move(x,y);await p.mouse.down({button:'right'})}
    await p.waitForFunction(()=>lock===18&&!travel);
    const locked=await read();
    // A still lens must not launch a resting subject. Drive one known
    // path explicitly in the fixture, so we can reproduce the loss of focus.
    await p.waitForTimeout(1650);
    assert.equal((await read()).airborne,false);
    assert.ok(await p.evaluate(()=>World.launch(group.find(b=>b.key===18),clock)));
    await p.waitForFunction(()=>group.some(b=>b.key===18&&b.flight)&&lock===null);
    const lost=await read();
    assert.ok(lost.airborne&&lost.lock===null);
    assert.ok(Math.abs(lost.yaw-locked.yaw)<1e-8&&Math.abs(lost.pitch-locked.pitch)<1e-8,'uncommanded rotation');
    assert.ok(!lost.streak||Math.hypot(...lost.streak)<.00001,'uncommanded pan blur');
    assert.ok(Math.hypot(lost.focus[0]-width/2,lost.focus[1]-height/2)<.1);
    let tracked=0,poses=new Set(),b=lost;
    for(let i=0;i<55&&tracked<6;i++){
      x+=(b.x-width/2)*.58;y+=(b.y-height/2)*.58;
      if(touch)await finger('touchMove');else await p.mouse.move(x,y);
      await p.waitForTimeout(24);
      b=await read();
      assert.ok(b.airborne);
      if(b.lock===18){
        tracked++;
        assert.ok(Math.hypot(b.focus[0]-b.intended[0],b.focus[1]-b.intended[1])<.1);
        poses.add(await p.evaluate(()=>group.find(b=>b.key===18).action.stroke));
      }
    }
    assert.ok(tracked===6&&poses.size>2&&Math.hypot(lost.yaw-b.yaw,lost.pitch-b.pitch)>.01);
    assert.ok(Math.hypot(...b.streak)>.1);
    assert.equal(await p.evaluate(()=>photos.length),0,'panning cannot expose a photo');
    // One quick press during a manual pan is a single exposure. The shutter
    // must not steal the finger that is steering the lens.
    if(touch){
      const box=await p.locator('#shutter').boundingBox();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
        {id:5,x,y},{id:6,x:box.x+box.width/2,y:box.y+box.height/2}
      ]});
      await finger('touchEnd');
    }else{
      await p.mouse.down({button:'left'});await p.mouse.up({button:'left'});
      await p.mouse.up({button:'right'});
    }
    await p.waitForFunction(()=>!shooting&&!hold&&!travel);
    assert.deepEqual(await p.evaluate(()=>photos.map(o=>[o.bird,o.pan,o.flight])),[[18,true,true]]);
    assert.equal(await p.evaluate(()=>Pursuit.flying),false);
    console.log(width,'fixed aim, lost AF after takeoff, reacquired by',touch?'touch alone':'mouse alone',
      'at',b.mm,'mm. No gyro or automatic rotation.');
    assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{await run(browser,false);await run(browser,true)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
