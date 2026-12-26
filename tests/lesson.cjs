// node tests/isolated.cjs tests/lesson.cjs [home URL]
// Guest only. Drive the actual controls, stopping at the regular mode picker.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('../preview/server.cjs');

async function aim(p,touch){
  const photo=p.locator('#lessonPhoto');
  await photo.waitFor({state:'visible'});
  await photo.evaluate(img=>img.decode());
  // The bird's eye is at (68%, 28.3%) in the source photograph. The virtual
  // landscape rotates both the field and all gesture coordinates clockwise.
  const {x,y,dx,dy}=await photo.evaluate(img=>{
    const field=document.getElementById('lessonField').getBoundingClientRect();
    const box=img.getBoundingClientRect(),turned=document.documentElement.classList.contains('turned');
    const x=field.left+field.width/2,y=field.top+field.height/2;
    return {x,y,dx:x-(box.left+box.width*(turned?1-.283:.68)),
      dy:y-(box.top+box.height*(turned ? .68 : .283))};
  });
  assert.ok(Math.hypot(dx,dy)>10,'the player must find the bird');
  // Desktop drags the scene. Touch moves the camera in the opposite direction.
  const point=t=>({x:x+t*dx,y:y+t*dy});
  if(!touch){
    const from=point(-.5),to=point(.5);
    await p.mouse.move(from.x,from.y);
    await p.mouse.down();
    await p.mouse.move(to.x,to.y,{steps:10});
    await p.mouse.up();
    return;
  }
  const cdp=await p.context().newCDPSession(p);
  const finger=(type,t)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:t==null?[]:[{...point(t),id:1}]});
  try{
    await finger('touchStart',.5);
    for(let i=1;i<=10;i++)await finger('touchMove',.5-i/10);
    await finger('touchEnd');
  }finally{await cdp.detach()}
}

async function check(browser,base,width,height,touch){
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,
    reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[],unexpected=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('websocket',()=>unexpected.push('room connection'));
  p.on('request',r=>{
    const path=new URL(r.url()).pathname;
    if(!['GET','HEAD'].includes(r.method())||path.startsWith('/live/'))unexpected.push(r.method()+' '+path);
  });
  p.setDefaultTimeout(10000);
  const click=sel=>touch?p.tap(sel):p.click(sel);
  const state=()=>p.evaluate(async()=>({
    map:Atlas.selected,options:[...document.querySelectorAll('#atlas [aria-pressed=true]')]
      .map(el=>el.id||el.dataset.scene||el.dataset.season),
    count:document.getElementById('homeCount').textContent,
    checklist:await BirdAlbum.journal(),photos:(await BirdAlbum.list()).length,entered:ready
  }));
  const open=async()=>{
    await click('#lessonOpen');
    await p.waitForSelector('dialog#lesson[open] #lessonListen:enabled');
    const box=await p.locator('#lesson').boundingBox();
    assert.ok(box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,
      'tutorial fits '+width+'×'+height+' '+JSON.stringify(box));
  };
  const practice=async(replay=false)=>{
    const keys=replay&&!touch;
    if(keys)await p.keyboard.press('h');else await click('#lessonListen');
    assert.equal(await p.innerText('#lessonRaise'),'帮我对准');
    if(replay&&touch)await click('#lessonRaise');
    else await aim(p,touch);
    assert.equal(await p.innerText('#lessonRaise'),'举镜');
    if(keys){
      await p.keyboard.press('q');
      await p.waitForSelector('#lessonShoot:enabled');
      await p.keyboard.press('q');
      await p.waitForSelector('#lessonRaise:visible');
      await p.keyboard.press('Enter');
      await p.waitForSelector('#lessonShoot:enabled');
      // Moving the eye away after AF lock must disarm the shutter.
      for(let n=0;n<15;n++)await p.keyboard.press('ArrowRight');
      await p.waitForSelector('#lessonShoot:disabled');
      for(let n=0;n<15;n++)await p.keyboard.press('ArrowLeft');
      await p.waitForSelector('#lessonShoot:enabled');
      await p.keyboard.press('Space');
    }else{
      await click('#lessonRaise');
      await click('#lessonShoot:enabled');
    }
    await p.waitForSelector('#lessonAgain');
  };
  try{
    await p.goto(base,{waitUntil:'domcontentloaded',timeout:120000});
    await p.waitForSelector('#enterSite:enabled',{timeout:60000});
    assert.equal(await p.locator('#qualityPicker').count(),0);
    if(width===390){
      await click('[data-season="winter"]');
      await click('#moonlight');
    }else await click('[data-scene="7"]');
    const before=await state();
    assert.equal(before.map,width===390?5:7);
    for(const action of ['exit','escape']){
      await open();
      if(action==='exit')await click('#lessonExit');
      else{await click('#lessonListen');await p.keyboard.press('Escape')}
      await p.waitForSelector('#lesson',{state:'hidden'});
      assert.ok(await p.isVisible('#atlas'));
      assert.deepEqual(await state(),before,'preserve preferences on '+action);
    }
    await open();
    await practice();
    assert.deepEqual(await state(),before,'practice is separate from real shots');
    await click('#lessonAgain');
    await p.waitForSelector('#lessonListen:enabled');
    if(touch){
      // Chrome cannot resize a fullscreen window to simulate rotation.
      await p.evaluate(()=>document.fullscreenElement&&document.exitFullscreen());
      await p.setViewportSize({width:height,height:width});
    }
    await practice(true);
    await click('#lessonGo');
    await p.waitForSelector('#dialog[open] #startGame:enabled');
    assert.ok(!await p.isVisible('#lesson'));
    assert.deepEqual(await state(),before,'regular entry uses the original map');
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    console.log('PASS lesson',width,height,'exit, Esc, aim, shutter, retry, mode picker and guest save');
  }catch(e){
    console.error(width,height,errors,await p.locator('body').innerText().then(t=>t.slice(-320)));
    throw e;
  }finally{await p.close()}
}

(async()=>{
  const server=process.argv[2]?null:createServer();
  if(server)await new Promise(resolve=>server.listen(0,resolve));
  const base=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/';
  let browser;
  try{
    browser=await chromium.launch();
    await check(browser,base,1280,720,false);
    await check(browser,base,844,390,true);
    await check(browser,base,390,844,true);
  }finally{
    await browser?.close();
    server?.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
