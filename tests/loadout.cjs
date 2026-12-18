'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=new URL(process.env.TEST_URL||pathToFileURL(path.join(__dirname,'../旷野之翼.html')));
url.searchParams.set('map','woods');
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [width,height] of [[844,390],[320,568],[1280,800]]){
   const touch=width!==1280;
   const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,offline:url.protocol==='file:'});
   const errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   p.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST/.test(m.text())){errors.push(m.text());console.error(m.text().slice(0,650))}});
   const snap=async key=>{if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,key+width+'.jpg'),quality:93})};
   const tap=selector=>touch?p.tap(selector):p.click(selector);
   p.setDefaultTimeout(8000);
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:130000});
   await tap('#macroOpen');
   await snap('gear');
   assert.deepEqual(await p.locator('#kitChoices button').allTextContents(),['长焦套装','微距套装','热成像']);
   assert.equal(await p.getAttribute('[data-loadout=tele]','aria-pressed'),'true');
   await tap('[data-loadout=tele]');
   assert.equal(await p.locator('#kitChoices').count(),0);
   await tap('#macroOpen');await tap('[data-loadout=thermal]');
   await p.waitForFunction(()=>cam.thermal&&!KitSwap.busy);
   await p.waitForTimeout(450);await snap('thermal');
   assert.ok(await p.evaluate(()=>!hold&&!Macro.active&&photos.length===0));
   if(touch)await tap('#af');else await p.keyboard.down('f');
   await p.waitForFunction(()=>!!hold&&!travel&&!cam.thermal);
   await snap('back');
   if(touch)await tap('#af');else await p.keyboard.up('f');
   await p.waitForFunction(()=>!hold&&!travel);
   await tap('#macroOpen');await tap('[data-loadout=thermal]');
   await p.waitForFunction(()=>cam.thermal&&!KitSwap.busy);
   await tap('#macroOpen');await tap('[data-loadout=tele]');
   await p.waitForFunction(()=>!cam.thermal&&!KitSwap.busy);
   assert.deepEqual(errors,[]);
   console.log('PASS loadout and thermal spotting',width,height);
   await p.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
