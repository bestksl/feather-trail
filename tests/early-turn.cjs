// node tests/isolated.cjs tests/early-turn.cjs
// Pause the parser at two real script boundaries. A cached page can otherwise
// hide the portrait loading frame and the gap before the game takes over.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('../preview/server.cjs');
const portrait={width:390,height:844},wide={width:844,height:390};

async function check(browser,base,{touch,viewport,offline=false}){
  const p=await browser.newPage({hasTouch:touch,isMobile:touch,viewport,serviceWorkers:'block'});
  const errors=[],launch=Promise.withResolvers(),atlas=Promise.withResolvers(),game=Promise.withResolvers();
  let checks=0;
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(new URL(r.url()).pathname==='/api/me')checks++});
  p.setDefaultTimeout(10000);
  const frame=async(size,stage)=>{
    const view=await p.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const el=document.getElementById('camera'),r=el.getBoundingClientRect();
      return [document.documentElement.classList.contains('turned'),el.clientWidth,el.clientHeight,
        Math.round(r.width),Math.round(r.height)];
    });
    const rotate=touch&&size.height>size.width;
    assert.deepEqual(view,[rotate,rotate?size.height:size.width,rotate?size.width:size.height,
      size.width,size.height],stage);
  };
  try{
    // The loading sheet and the map picker share #camera.
    await p.addInitScript(()=>{
      // Chromium cannot emulate rotations in fullscreen. The separate
      // mobile-screen test covers fullscreen before the picker is ready.
      Object.defineProperty(document,'fullscreenEnabled',{value:false});
      const first=new MutationObserver(()=>{
        if(!document.getElementById('camera'))return;
        window.firstTurn=document.documentElement.classList.contains('turned');
        first.disconnect();
      });
      first.observe(document,{childList:true,subtree:true});
    });
    if(offline)await p.route(base,async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text()).replace('<html lang="zh-CN">','<html lang="zh-CN" data-offline>')});
    });
    for(const [file,gate] of [['launch',launch],['atlas',atlas],['game',game]]){
      await p.route('**/'+file+'.js',async route=>{await gate.promise;await route.continue()});
    }
    await p.goto(base,{waitUntil:'commit'});
    await p.waitForSelector('#launchTrack');
    const shell=async size=>{
      const rotated=touch&&size.height>size.width;
      const view=await p.evaluate(()=>{
        const el=document.getElementById('launch'),b=el.getBoundingClientRect();
        const bar=document.getElementById('launchTrack').getBoundingClientRect();
        return [el.clientWidth,el.clientHeight,b.x,b.y,b.width,b.height,bar.height>bar.width];
      });
      assert.deepEqual(view,[rotated?size.height:size.width,rotated?size.width:size.height,
        0,0,size.width,size.height,rotated],'launch orientation before any external JS or CSS');
    };
    await shell(viewport);
    await p.setViewportSize(viewport===portrait?wide:portrait);
    await shell(viewport===portrait?wide:portrait);
    await p.setViewportSize(viewport);
    launch.resolve();
    await p.waitForSelector('#loading');
    await shell(viewport);
    assert.equal(await p.evaluate(()=>window.firstTurn),touch&&viewport===portrait,'orientation at first paint');
    await frame(viewport,'loading');
    const rotated=viewport===portrait?wide:portrait;
    await p.setViewportSize(rotated);
    await frame(rotated,'rotated before atlas.js');
    atlas.resolve();
    await p.waitForSelector('#atlas');
    await frame(rotated,'map picker');
    await p.setViewportSize(viewport);
    await frame(viewport,'rotated before game.js');
    if(touch&&!offline){
      await p.waitForSelector('#lessonOpen:enabled');
      await p.tap('#lessonOpen');
      await p.tap('#lessonListen');
      assert.equal(await p.getAttribute('#lesson','data-step'),'2','can practice before engine loads');
      assert.equal(await p.isDisabled('#lessonGo'),true);
    }
    game.resolve();
    await p.waitForLoadState('domcontentloaded');
    if(touch&&!offline){
      await p.waitForFunction(()=>!document.getElementById('lessonGo').disabled);
      assert.equal(await p.getAttribute('#lesson','data-step'),'2','engine cannot replace active practice');
      await p.tap('#lessonExit');
    }
    await frame(viewport,'game handoff');
    await p.setViewportSize(rotated);
    await frame(rotated,'game resize');
    assert.equal(checks,offline?0:1,'session request count');
    assert.deepEqual(errors,[]);
    console.log('PASS first frame, rotation and handoff',touch?'touch':'desktop',viewport,offline?'offline':'online');
  }finally{
    launch.resolve();atlas.resolve();game.resolve();
    await p.close();
  }
}

(async()=>{
  const server=createServer();
  await new Promise(resolve=>server.listen(0,resolve));
  const base='http://127.0.0.1:'+server.address().port+'/';
  let browser;
  try{
    browser=await chromium.launch();
    await check(browser,base,{touch:true,viewport:portrait});
    await check(browser,base,{touch:true,viewport:wide});
    await check(browser,base,{touch:true,viewport:portrait,offline:true});
    await check(browser,base,{touch:false,viewport:portrait});
  }finally{
    await browser?.close();
    server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
