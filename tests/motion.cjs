// Runs against the standalone build by default. Input uses real mouse/key/touch events.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const url=new URL(process.argv[2]||pathToFileURL(path.join(__dirname,'../寻羽.html')).href);
url.searchParams.set('map','woods');
if(!process.argv[2])url.searchParams.set('classic','1');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,360))});
    const state=()=>p.evaluate(()=>({...cam,free:rig.free,lock,held:!!hold}));
    const key=async(k,t=485)=>{await p.keyboard.down(k);await p.waitForTimeout(t);await p.keyboard.up(k);await p.waitForTimeout(240)};
    const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:50000});
    p.setDefaultTimeout(8000);
    await p.mouse.move(683,384);await p.waitForTimeout(250);
    await p.keyboard.press('r');
    const spawn=await state();
    const bird=await p.evaluate(()=>{
      const b=group.find(b=>b.visible&&b.z>0&&Math.abs(b.x)<=1);
      return b&&[b.id,b.x,b.z,b.sw];
    });
    assert.ok(bird);
    await key('w');const forward=await state();
    assert.ok(forward.z<spawn.z-.7&&Math.abs(forward.x)<.03);
    const approach=await p.evaluate(id=>{const b=group.find(b=>b.id===id);return [b.x,b.z,b.sw]},bird[0]);
    assert.deepEqual(approach.slice(0,2),bird.slice(1,3));
    assert.ok(approach[2]>bird[3]*1.05&&spawn.mm===forward.mm);
    await key('s');const back=await state();assert.ok(back.z>forward.z+.7);
    await key('d');const right=await state();assert.ok(right.x>back.x+.7);
    await key('a');const left=await state();assert.ok(left.x<right.x-.7);
    assert.ok(Math.abs(left.yaw)<.001&&Math.abs(left.pitch-spawn.pitch)<.001);
    console.log('WASD, fixed lens, perspective growth',bird[3].toFixed(1),'->',approach[2].toFixed(1));
    await p.mouse.move(1070,264,{steps:10});await p.waitForTimeout(350);
    const turn=await state();assert.ok(range(left,turn)<.03&&turn.yaw>.085&&turn.pitch>spawn.pitch+.035);
    await p.keyboard.press('v');await p.waitForTimeout(250);
    if((await state()).free){
      await p.keyboard.down('w');await p.mouse.move(1290,330,{steps:9});await p.waitForTimeout(350);await p.keyboard.up('w');await p.waitForTimeout(240);
      const mid=await state();assert.ok(mid.yaw>turn.yaw+.11&&mid.x>turn.x+.17&&mid.z<turn.z-.15);
      await p.keyboard.press('v');await p.waitForTimeout(250);
      assert.ok(!(await state()).free);console.log('Pointer lock, walk while turning and release passed');
    }
    await p.keyboard.press('r');await p.mouse.move(683,384);await p.waitForTimeout(330);await p.keyboard.press('r');
    const r={button:'right'};
    await p.mouse.down(r);await p.waitForFunction(()=>hold&&!travel);
    const before=await state();await key('w',510);const after=await state();
    assert.ok(after.held&&after.mm>200&&range(before,after)>.15&&range(before,after)<.96);
    await p.mouse.up(r);await p.waitForFunction(()=>!hold&&!travel);assert.ok(range(after,await state())<.05);
    console.log('Telephoto walking',range(before,after).toFixed(2),'m');
    const limits=await p.evaluate(()=>{
      World.home();
      const walk=(s,f,n)=>{for(let i=0;i<n;i++)World.walk(s,f,1/60,false)};
      walk(1,0,132);const bank=cam.x;
      walk(-1,0,45);
      World.home();walk(0,1,326);walk(1,0,222);
      const bridge=[cam.x,cam.z,Trail.far(cam.z,cam.place)];
      World.home();walk(0,1,950);
      const north=cam.z;
      World.home();cam.yaw=Math.PI;walk(0,1,46);
      const south=cam.z;
      World.home();return {bank,bridge,north,south};
    });
    console.log('Limits',limits);
    assert.ok(limits.bank>1&&limits.bank<4&&limits.bridge[0]>limits.bridge[2]&&limits.north<-18&&limits.north>=-21&&limits.south>13);
    await p.setViewportSize({width:844,height:390});await p.waitForTimeout(420);await p.keyboard.press('r');
    const cdp=await p.context().newCDPSession(p);
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const box=await p.locator('#stick').boundingBox();
    const finger={x:box.x+box.width/2,y:box.y+box.height/2-34,id:1};
    const from=await state();
    await touch('touchStart',finger);await p.waitForTimeout(320);
    const look={x:488,y:184,id:2};
    await touch('touchStart',finger,look);
    for(let x=475;x>335;x-=20)await touch('touchMove',finger,{...look,x});
    await touch('touchEnd');await p.waitForTimeout(300);
    const to=await state();assert.ok(to.z<from.z-.28&&to.yaw<from.yaw-.1&&!to.held);
    await touch('touchStart',look);await p.waitForFunction(()=>!!hold&&!travel);
    const second={x:377,y:185,id:3};
    const tele=(await state()).mm;
    await touch('touchStart',look,second);await touch('touchMove',look,{...second,x:315});
    await p.waitForTimeout(250);assert.ok((await state()).mm>tele+18);
    await touch('touchCancel');await p.waitForFunction(()=>!hold&&!travel);
    console.log('Joystick, simultaneous look, long press and pinch passed');
    assert.deepEqual(errors,[]);await p.close();
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
