// Exercise the real touch targets and both directions of the foreground swap.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=new URL(process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')));
url.searchParams.set('map','orchard');
async function check(b){
  const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
    reducedMotion:'no-preference',offline:url.protocol==='file:'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/Camera animation|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(0,140))});
  p.setDefaultTimeout(15000);
  const snap=async name=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+'.jpg'),quality:91});
  };
  const kitButton=async (selector,label)=>{
    const button=p.locator(selector);
    await button.waitFor({state:'visible'});
    assert.equal((await button.innerText()).trim(),label);
    return button.boundingBox();
  };
  const field=()=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!Macro.active&&!KitSwap.busy&&!travel&&!dialog.open,null,{timeout:85000});
  const insect=()=>p.waitForFunction(()=>Macro.active&&!KitSwap.busy&&!$('microView').inert&&$('microAf').className==='locked');
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await field();
    await require('./find-insect.cjs')(p);
    const start=await p.evaluate(()=>[cam.yaw,cam.pitch,tele]);
    const back=await p.locator('#turnBack').boundingBox();
    const cdp=await p.context().newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:back.x+back.width/2,y:back.y+back.height/2}]});
    await p.waitForFunction(()=>$('turnBack').getAttribute('aria-pressed')==='true');
    assert.ok(Math.cos(await p.evaluate(()=>cam.yaw)-start[0])<-.9999);
    await snap('hold-back');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.waitForFunction(()=>$('turnBack').getAttribute('aria-pressed')==='false');
    assert.deepEqual(await p.evaluate(()=>[cam.yaw,cam.pitch,tele]),start);
    await p.tap('#autoShot');
    const pos=await kitButton('#macroOpen','装备');
    await p.evaluate(()=>{
      window.layers=[];
      window.contexts=0;
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type.includes('webgl'))contexts++;
        return get.call(this,type,...args);
      };
      new MutationObserver(()=>{
        if(KitSwap.busy&&KitSwap.dip>0)layers.push(KitSwap.dip);
      }).observe($('kitMotion'),{attributes:true});
    });
    for(const dir of ['macro','tele']){
      const into=dir==='macro';
      await p.tap(into?'#macroOpen':'#microTele');
      await p.tap('[data-loadout='+dir+']');
      await p.keyboard.press('z'); // Ignore repeated switches during the gesture.
      if(into)await insect();else await field();
      const [label,body,lens]=await p.evaluate(into=>{
        const {body,optic}=into?CameraKit.macro:CameraKit;
        return [into?'微距套装':'长焦套装',body.mark+' '+body.model,optic.name];
      },into);
      assert.deepEqual(await p.locator('#kitNotice > *').allTextContents(),[label,body,lens]);
      assert.ok(await p.isVisible('#kitNotice'));
      assert.equal(await p.locator('#kitMotion canvas').count(),0);
      assert.equal(await p.evaluate(()=>window.contexts),0);
      assert.ok(await p.evaluate(()=>layers.length>0&&KitSwap.dip===0));
      const next=await kitButton(into?'#microTele':'#macroOpen','装备');
      for(const key in pos)assert.ok(Math.abs(pos[key]-next[key])<=1,'button changed '+key);
      if(into)assert.ok(!await p.locator('#microShoot').evaluate(el=>el.classList.contains('panMode')));
      else{
        assert.equal(await p.getAttribute('#autoShot','aria-pressed'),'true');
        assert.match(await p.getAttribute('#shutter','aria-label'),/移镜/);
      }
      await snap('ready-'+dir);
    }
    assert.deepEqual(await p.evaluate(()=>[cam.yaw,cam.pitch,tele]),start);
    await p.tap('#autoShot');
    assert.match(await p.getAttribute('#shutter','aria-label'),/拍摄/);
    const moves=await p.evaluate(()=>layers.length);
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.tap('#macroOpen');await p.tap('[data-loadout=macro]');await insect();
    await p.tap('#microTele');await p.tap('[data-loadout=tele]');await field();
    assert.equal(await p.evaluate(()=>layers.length),moves);
    await p.waitForSelector('#kitNotice',{state:'hidden'});
    await p.tap('#macroOpen');await p.tap('[data-loadout=macro]');await insect();
    await p.tap('#microTele');await p.tap('[data-loadout=thermal]');
    await field();
    assert.ok(await p.evaluate(()=>cam.thermal&&!hold&&!FieldInsects.searching));
    await p.tap('#macroOpen');await p.tap('[data-loadout=macro]');await insect();
    assert.ok(await p.evaluate(()=>!cam.thermal));
    await p.tap('#microTele');await p.tap('[data-loadout=tele]');await field();
    assert.deepEqual(errors,[]);
    console.log('PASS',url.protocol,'touch hold and release, two-way camera animation, input guard, same button bounds, reduced motion',pos);
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
