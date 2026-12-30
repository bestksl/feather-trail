// node tests/isolated.cjs tests/mobile-screen.cjs [http://127.0.0.1:60778/]
// Use trusted touch input and the real game. Only emulate the browser APIs,
// keeping the test window and the host's screen orientation untouched.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const base=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(base.protocol==='file:'||base.protocol==='http:'&&base.hostname==='127.0.0.1');

function installScreen(mode){
  const webkit=mode==='webkit',unsupported=mode==='unsupported';
  if(mode==='auto')Object.defineProperty(navigator.permissions,'query',{value:async options=>{
    if(options.name!=='fullscreen'||!options.allowWithoutGesture)throw Error('unexpected permission');
    return {state:'granted'};
  }});
  const log=window.screenLog={entries:[],exits:0,locks:[],gyro:0};
  let active=null,source='';
  for(const name of ['pointerup','click'])window.addEventListener(name,e=>{
    if(e.isTrusted)source=(e.target.closest('button')||e.target).id;
  },true);
  function change(element){
    active=element;
    document.dispatchEvent(new Event(webkit?'webkitfullscreenchange':'fullscreenchange'));
    if(!webkit)return Promise.resolve();
  }
  function request(){
    log.entries.push([source,navigator.userActivation.isActive,this===document.documentElement]);
    if(mode==='denied')return Promise.reject(new DOMException('Blocked','NotAllowedError'));
    return change(this);
  }
  function exit(){log.exits++;return change(null)}
  window.systemExit=()=>change(null);
  const set=(obj,key,value)=>Object.defineProperty(obj,key,{configurable:true,value});
  for(const prefix of ['','webkit']){
    const supported=!unsupported&&!!prefix===webkit;
    const key=prefix?'webkitFullscreen':'fullscreen';
    set(document,key+'Enabled',supported?true:undefined);
    Object.defineProperty(document,key+'Element',{configurable:true,get:()=>supported?active:undefined});
    set(Element.prototype,prefix?'webkitRequestFullscreen':'requestFullscreen',supported?request:undefined);
    set(document,prefix?'webkitExitFullscreen':'exitFullscreen',supported?exit:undefined);
  }
  set(screen.orientation,'lock',async value=>{
    log.locks.push(value);
    throw new DOMException('Portrait lock','NotSupportedError');
  });
  set(screen.orientation,'unlock',()=>{});
  set(window,'DeviceOrientationEvent',{requestPermission:async()=>{log.gyro++;return 'denied'}});
}

async function check(browser,mode){
  const desktop=mode==='desktop',direct=mode==='direct',portrait=mode==='standard';
  const viewport=desktop?{width:1280,height:720}:portrait?{width:390,height:844}:{width:844,height:390};
  const p=await browser.newPage({viewport,isMobile:!desktop,hasTouch:!desktop,offline:base.protocol==='file:',
    serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const read=()=>p.evaluate(()=>window.screenLog);
  const button=async active=>p.waitForFunction(label=>
    document.getElementById('fullscreen').getAttribute('aria-label')===label,active?'退出全屏':'全屏');
  const readyInField=()=>p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open&&cam.place===4);
  try{
    p.setDefaultTimeout(12000);
    await p.addInitScript(installScreen,mode);
    const url=new URL(base);url.search=direct?'?map=shushan&v=4&season=summer':'';
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    if(!direct){
      assert.deepEqual((await read()).entries,[]);
      if(mode==='standard'){
        await p.tap('[data-scene="6"]');
        assert.equal(await p.innerText('#destination'),'姥山岛');
        assert.deepEqual((await read()).entries,[['',true,true]],'first map selection enters fullscreen');
        await p.tap('[data-scene="4"]');
      }
      if(desktop)await p.click('#enterSite');else await p.tap('#enterSite');
      if(mode==='webkit')assert.deepEqual((await read()).entries,[['enterSite',true,true]]);
      if(desktop)await p.click('#startGame');else await p.tap('#startGame');
    }
    await readyInField();
    if(direct){
      assert.deepEqual((await read()).entries,[]);
      await p.tap('#gyro');
      assert.equal((await read()).gyro,1);
      assert.deepEqual((await read()).entries,[],'do not consume sensor permission gestures');
      await p.tap('#scene');
    }
    const available=!desktop&&mode!=='unsupported',accepted=available&&mode!=='denied';
    const expected=available?[[direct?'scene':mode==='standard'?'':'enterSite',true,true]]:[];
    if(accepted)await button(true);
    assert.deepEqual((await read()).entries,expected,mode+' fullscreen gesture');
    assert.deepEqual((await read()).locks,accepted?['landscape']:[]);
    if(mode==='unsupported')assert.equal(await p.isVisible('#fullscreen'),false);
    if(!desktop){
      assert.deepEqual(await p.evaluate(()=>[cam.w,cam.h,document.documentElement.classList.contains('turned')]),[844,390,portrait]);
      if(accepted){await p.evaluate(()=>window.systemExit());await button(false)}
      await p.tap('#af');await p.waitForFunction(()=>hold?.type==='button'&&!travel);
      await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
      await p.tap('#place');await p.tap('#returnSite');await readyInField();
      assert.deepEqual((await read()).entries,expected,'exit or rejection must persist across gameplay and map resume');
      if(accepted){
        await p.tap('#fullscreen');await button(true);
        await p.tap('#fullscreen');await button(false);
        const result=await read();
        assert.deepEqual(result.entries,[...expected,['fullscreen',true,true]]);
        assert.equal(result.exits,1);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS fullscreen',mode);
  }finally{await p.close()}
}
async function openWhileLoading(p){
  // Evaluating JS while launch.js downloads can set userActivation
  // before the first real tap. Observe the parser's load event passively.
  await p.addInitScript(()=>{
    document.addEventListener('load',e=>{
      if(e.target.tagName==='SCRIPT'&&/\/launch\.js(?:\?|$)/.test(e.target.src)&&window.FieldScreen)
        console.log('fullscreen handler installed');
    },true);
  });
  const installed=p.waitForEvent('console',m=>m.text()==='fullscreen handler installed');
  await p.goto(base.href,{waitUntil:'commit'});
  await installed;
}
// Exercise Chromium's real fullscreen transition while game.js is stalled.
async function nativePicker(browser,first){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const gate=Promise.withResolvers();
  try{
    p.setDefaultTimeout(10000);
    await p.route('**/game.js*',async r=>{await gate.promise;await r.continue()});
    await openWhileLoading(p);
    await p.waitForSelector('#lessonOpen:enabled');
    assert.equal(await p.evaluate(()=>!!document.fullscreenElement),false);
    await p.tap(first);
    await p.waitForFunction(()=>document.fullscreenElement===document.documentElement);
    if(first==='#lessonOpen'){
      await p.tap('#lessonListen');
      assert.equal(await p.getAttribute('#lesson','data-step'),'2');
    }else{
      assert.equal(await p.innerText('#destination'),'姥山岛');
    }
    console.log('PASS native fullscreen on picker',first);
  }finally{gate.resolve();await p.close()}
}
async function duringLoad(browser,mode){
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const gate=Promise.withResolvers();
  try{
    await p.addInitScript(installScreen,mode);
    await p.route('**/style.css*',async r=>{await gate.promise;await r.continue()});
    await openWhileLoading(p);
    if(mode==='splash')await p.tap('#launchStep');
    const expected=[[mode==='splash'?'launchStep':'',mode==='splash',true]];
    assert.deepEqual(await p.evaluate(()=>screenLog.entries),expected);
    assert.deepEqual(await p.evaluate(()=>screenLog.locks),['landscape']);
    gate.resolve();
    await p.waitForSelector('#atlas');
    await p.tap('[data-scene="6"]');
    assert.equal(await p.innerText('#destination'),'姥山岛');
    assert.deepEqual(await p.evaluate(()=>screenLog.entries),expected);
    console.log('PASS fullscreen during load',mode);
  }finally{gate.resolve();await p.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    if(base.protocol==='http:'){
      for(const mode of ['splash','auto'])await duringLoad(browser,mode);
      for(const first of ['[data-scene="6"]','#lessonOpen'])await nativePicker(browser,first);
    }
    for(const mode of ['standard','direct','denied','unsupported','webkit','desktop'])await check(browser,mode);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
