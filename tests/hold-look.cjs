// python3 tests/loopback.py tests/hold-look.cjs
// No camera overrides. The second touch really walks while the first looks back.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(require('node:path').join(__dirname,'../旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port);
url.search='?map=orchard';
async function test(browser,width,height){
  const p=await browser.newPage({isMobile:true,hasTouch:true,offline:url.protocol==='file:',viewport:{width,height}});
  const errors=[];
  p.on('pageerror',error=>errors.push(error.message));
  p.setDefaultTimeout(9000);
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const point=async(id,n)=>{
    const box=await p.locator('#'+id).boundingBox();
    assert.ok(box,id);
    return {id:n,x:box.x+box.width/2,y:box.y+box.height/2};
  };
  const bearing=()=>p.evaluate(()=>({yaw:cam.yaw,pitch:cam.pitch}));
  const waitBack=()=>p.waitForFunction(()=>$('turnBack').getAttribute('aria-pressed')==='true');
  const checkFront=async original=>{
    await p.waitForFunction(()=>$('turnBack').getAttribute('aria-pressed')==='false');
    const {yaw,pitch}=await bearing();
    assert.ok(Math.hypot(yaw-original.yaw,pitch-original.pitch)<1e-9,'original heading and pitch restored');
  };
  const checkBack=async original=>{
    await waitBack();
    const current=await bearing();
    assert.ok(Math.abs(Math.cos(current.yaw-original.yaw)+1)<1e-8);
    assert.ok(Math.abs(current.pitch-original.pitch)<1e-9);
  };
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!travel,null,{timeout:45000});
    const origin=await bearing(),key=await point('turnBack',1);
    await p.tap('#turnBack');await p.waitForTimeout(230);
    await checkFront(origin);
    await touch('touchStart',key);await checkBack(origin);
    await touch('touchMove',{...key,x:width/2,y:height/2});
    await p.waitForTimeout(90);await checkBack(origin);
    await touch('touchEnd');await checkFront(origin);
    await touch('touchStart',key);await checkBack(origin);
    await touch('touchCancel');await checkFront(origin);
    const stick=await point('stick',2);
    const moving={...stick,x:stick.x+(width<height?20:0),y:stick.y-(width<height?0:20)};
    await touch('touchStart',stick);
    await touch('touchMove',moving);
    await p.waitForFunction(()=>cam.walked>.03);
    await touch('touchStart',moving,key);await checkBack(origin);
    const progress=async()=>{
      const [x,z]=await p.evaluate(()=>[cam.x,cam.z]);
      await p.waitForTimeout(270);
      const [xx,zz]=await p.evaluate(()=>[cam.x,cam.z]);
      assert.ok((xx-x)*Math.sin(origin.yaw)-(zz-z)*Math.cos(origin.yaw)>.01,'walking direction changed');
    };
    await progress();await touch('touchEnd',key);
    await checkFront(origin);await progress();
    await touch('touchEnd');await p.waitForFunction(()=>pad.id===null);
    await p.keyboard.down('q');await checkBack(origin);
    await p.keyboard.down('q');await p.keyboard.press('Shift');await checkBack(origin);
    await p.keyboard.up('q');await checkFront(origin);
    await p.keyboard.down('q');await checkBack(origin);
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await checkFront(origin);await p.keyboard.up('q');
    await p.keyboard.down('q');await checkBack(origin);
    await p.tap('#af');await p.waitForFunction(()=>!!hold&&!travel);
    await checkFront(origin);await p.keyboard.up('q');
    await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
    await p.keyboard.down('q');await checkBack(origin);
    await p.tap('#help');await p.waitForFunction(()=>dialog.open);
    await checkFront(origin);await p.keyboard.up('q');
    await p.tap('#resume');
    await p.keyboard.down('q');await checkBack(origin);
    await p.keyboard.press('z');
    await p.waitForFunction(()=>!KitSwap.busy&&FieldInsects.searching&&!Macro.active);
    const searching=await bearing();
    assert.ok(Math.abs(searching.yaw-origin.yaw)<1e-9,'search started facing backwards');
    await p.keyboard.up('q');
    await checkFront(searching);
    await p.tap('#macroOpen');await p.tap('[data-loadout=tele]');
    await p.waitForFunction(()=>ready&&!FieldInsects.searching);
    await checkFront(searching);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,'tap, hold, slide out, cancel, walking, key repeat, blur, finder, menu, kit');
  }finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{await test(b,844,390);await test(b,320,568)}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
