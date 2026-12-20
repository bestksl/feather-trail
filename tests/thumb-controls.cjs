// npm run build && node tests/isolated.cjs tests/thumb-controls.cjs
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
url.searchParams.set('map','orchard');
async function check(browser,width,height){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,offline:url.protocol==='file:'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(16000);
  const cdp=await p.context().newCDPSession(p);
  const input=async(type,...touchPoints)=>{
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    // Wait for Chromium to dispatch coalesced motion before sampling the pad.
    if(type==='touchMove')await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
  };
  const point=async(id,n=1)=>{
    const box=await p.locator('#'+id).boundingBox();
    assert.ok(box,id);
    const x=box.x+box.width/2,y=box.y+box.height/2;
    assert.equal(await p.evaluate(({id,x,y})=>$(id).contains(document.elementFromPoint(x,y)),{id,x,y}),true,id+' obstructed');
    return {x,y,id:n};
  };
  const offset=(pt,x,y)=>({...pt,x:pt.x+(width>height?x:-y),y:pt.y+(width>height?y:x)});
  const same=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<2,JSON.stringify({a,b}));
  const state=()=>p.evaluate(()=>[cam.crouched,pad.id!==null,pad.x,pad.y]);
  const capture=async tag=>{
    await p.waitForTimeout(260);
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'hands-'+tag+'-'+width+'.jpg'),quality:94});
  };
  try{
    await p.goto(url.href,{timeout:60000});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!travel&&!dialog.open,null,{timeout:60000});
    const settle=async()=>{
      await p.evaluate(()=>{document.activeElement?.blur?.();const cam=$('camera');cam.scrollTop=0;cam.scrollLeft=0});
      await p.waitForTimeout(220);
    };
    await settle();
    const origin=await point('stick'),target=await point('crouch'),raise=await point('af'),swap=await point('macroOpen');
    const forward=offset(origin,0,-27);
    const w=Math.max(width,height),h=Math.min(width,height);
    const left=width>height?origin.x:origin.y,right=w-(width>height?raise.x:raise.y);
    assert.ok(Math.abs(left-(w*.067+Math.max(90,h*.28)/2))<1,'walking grip moved');
    // Web scales the WeChat 710 × 368 thumb target to the landscape field.
    const diameter=h<=345?88:Math.max(88,Math.min(114,w*.141,h*.272));
    const safeRight=await p.evaluate(()=>parseFloat(getComputedStyle(camera).getPropertyValue('--safe-r'))||0);
    assert.ok(Math.abs(right-(safeRight+diameter*.84))<1.5,'shutter grip moved');
    // A resting thumb should never turn a pan into telephoto while walking.
    // Repeat in the opposite order and reverse the diagonal on a rotated field.
    const thumb={x:width/2,y:height/2,id:2},sweep=offset(thumb,120,-60);
    const view=()=>p.evaluate(()=>[cam.yaw,cam.pitch,cam.mm,!!hold,!!travel]);
    const start=await view();
    for(const stickFirst of [true,false]){
      const a=stickFirst?thumb:sweep,b=stickFirst?sweep:thumb;
      if(stickFirst){
        await input('touchStart',origin);await input('touchMove',forward);
        await input('touchStart',forward,a);
      }else{
        await input('touchStart',a);await input('touchStart',a,origin);
        await input('touchMove',a,forward);
      }
      await p.waitForTimeout(390);
      assert.deepEqual((await view()).slice(2),[start[2],false,false],'unexpected long press');
      if(stickFirst)await input('touchMove',forward,b);
      else await input('touchMove',b,forward);
      const [yaw,pitch]=await view();
      const expected=stickFirst?120*1.55*2*Math.tan(29*Math.PI/180)/h:0;
      assert.ok(Math.abs(yaw-start[0]-expected)<.005,'horizontal turn');
      assert.ok(Math.abs(pitch-start[1]-expected/2)<.005,'up/down ratio');
      await input('touchEnd');
    }
    await input('touchStart',origin);
    // A diagonal and a wide sidestep must not switch stance.
    await input('touchMove',offset(origin,28,-24));
    await input('touchMove',offset(origin,65,0));
    assert.equal((await state())[0],false);
    await input('touchMove',forward);await p.waitForTimeout(160);
    const walk=await state();
    assert.ok(walk[3]<-.2&&Math.abs(walk[2])<.02);
    await input('touchMove',target);
    assert.deepEqual(await state(),[true,...walk.slice(1)]);
    assert.equal(await p.textContent('#crouch span'),'起身');
    await input('touchMove',offset(target,4,-3));
    await input('touchMove',offset(target,-27,2));
    await input('touchMove',target);
    assert.equal((await state())[0],true,'button-edge jitter must not rearm');
    await capture('crouch');
    await input('touchMove',origin);
    await input('touchMove',target);
    assert.equal((await state())[0],false);
    await input('touchCancel');assert.deepEqual(await state(),[false,false,0,0]);
    await input('touchStart',origin);await input('touchMove',target);await input('touchEnd');
    assert.deepEqual(await state(),[true,false,0,0]);
    await p.tap('#crouch');assert.equal((await state())[0],false);
    await p.keyboard.press('h');
    await p.waitForFunction(()=>!$('toast').hidden&&/米/.test($('toast').textContent));
    console.log('clue',await p.innerText('#toast'));
    await p.keyboard.press('h');
    await p.waitForFunction(()=>$('listen').getAttribute('aria-pressed')==='false');
    assert.equal(await p.innerText('#toast'),'已停止方向提示');
    await p.tap('#audio');await p.keyboard.press('h');
    await p.waitForFunction(()=>!$('toast').hidden&&/米.*已静音/.test($('toast').textContent));
    assert.equal(await p.isVisible('#observe'),false);
    await p.keyboard.press('h');
    await p.tap('#audio');
    await p.tap('#af');await p.waitForFunction(()=>!!hold&&!travel);
    // Browser focus can scroll the overflow-hidden camera by a few pixels;
    // clear it and let button transitions settle before comparing reach.
    await settle();
    same(origin,await point('stick'));same(target,await point('crouch'));
    same(raise,await point('shutter'));same(swap,await point('macroOpen'));
    await input('touchStart',origin);await input('touchMove',target);await input('touchEnd');
    assert.deepEqual(await state(),[true,false,0,0]);
    await p.tap('#crouch');await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
    // With a temporary long press, either finger can leave the pinch first.
    const points=[thumb,offset(thumb,0,-64),offset(thumb,-72,0),offset(thumb,0,64)];
    const a=await p.evaluate(({points,wide})=>points.find(({x,y})=>
      [0,65,90].every(d=>document.elementFromPoint(x+(wide?d:0),y+(wide?0:d))===$('scene'))),
      {points,wide:width>height});
    assert.ok(a,'long-press and pinch require unobstructed canvas targets');
    const b={...offset(a,65,0),id:3};
    await input('touchStart',a);await p.waitForFunction(()=>hold?.type==='touch'&&!travel);
    await input('touchStart',a,b);await input('touchMove',a,offset(b,25,0));
    await input('touchEnd',b);
    assert.ok(await p.evaluate(()=>hold?.type==='touch'));
    await input('touchEnd');await p.waitForFunction(()=>!hold&&!travel);
    await p.tap('#help');
    await p.tap('#touchGain [data-gain="fine"]');
    await p.tap('#resume');await p.tap('#help');
    assert.equal(await p.getAttribute('#touchGain [data-gain="fine"]','aria-pressed'),'true');
    await p.tap('#resume');
    // The prior walking gestures can leave the initial perch outside macro range.
    await p.evaluate(()=>locationChange(cam.place));
    await require('./find-insect.cjs')(p);
    await p.tap('#macroOpen');await p.tap('[data-loadout=macro]');
    await p.waitForFunction(()=>Macro.active&&$('microAf').className==='locked');
    await settle();
    same(raise,await point('microShoot'));same(swap,await point('microTele'));
    const space=await p.evaluate(()=>{
      const shutter=$('microShoot').getBoundingClientRect();
      const tools=document.querySelector('.miTools').getBoundingClientRect();
      return turned?shutter.left-tools.right:tools.top-shutter.bottom;
    });
    assert.ok(space>=3,'macro toolbar overlaps shutter');
    const minus=await point('microOut'),plus=await point('microIn');
    assert.ok(width>height?minus.x<plus.x:minus.y<plus.y);
    await p.tap('#microShoot');await p.waitForSelector('#microReceipt');await capture('macro');
    assert.deepEqual(errors,[]);
    console.log('PASS stance, pinch, dual-kit reach, clues and preferences',width,height);
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const [w,h] of [[844,390],[320,568]])await check(browser,w,h)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
