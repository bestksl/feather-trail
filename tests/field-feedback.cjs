// /usr/bin/python3 tests/loopback.py tests/field-feedback.cjs
// Use a fresh local browser. Seed only the approach to each battery boundary.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
const errors=[];
async function check(p){
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  await p.goto(url.href+'?map=shushan&v=4');
  const readyField=()=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!travel);
  await readyField();
  for(const key of ['i','c','+','-']){
    await p.keyboard.press(key);
    assert.match(await p.innerText('#toast'),/请先.*举镜/);
  }
  await p.keyboard.down('w');
  await p.evaluate(()=>{dispatchEvent(new Event('blur'));dispatchEvent(new Event('focus'))});
  assert.equal(await p.evaluate(()=>keys.size),0);
  assert.match(await p.innerText('#toast'),/WASD/);
  await p.keyboard.up('w');
  await p.keyboard.press('h');
  await p.waitForFunction(()=>!!CallTrail.active());
  await p.keyboard.press('h');
  assert.match(await p.innerText('#toast'),/收起听声/);
  await p.keyboard.press('r');
  assert.match(await p.innerText('#toast'),/导航回起点|已到达/);
  await p.keyboard.press('?');
  await p.getByText('地图与出行',{exact:true}).click();
  assert.match(await p.innerText('#panel'),/按 G 打开选站/);
  await p.click('#close');
  const shots=await p.evaluate(()=>[.09,.12,.47,.49].map((ratio,i)=>{
    const size=ratio*Math.min(cam.w,cam.h),cx=i===3?0:cam.w/2,cy=cam.h/2;
    return evaluateShot({cx,cy,sw:size,sh:size,left:cx-size/2,sy:cy-size/2,flight:true,eye:[.5,.5]});
  }));
  for(const s of shots)assert.equal(s.sharp+s.compose+s.size,s.score);
  for(const s of shots.slice(0,2))assert.match(s.note,/偏小/);
  assert.doesNotMatch(shots[2].note,/偏小/);assert.match(shots[3].note,/裁切/);
  const pack=()=>p.evaluate(()=>[photos.length,CameraPower.summary().used,CameraPower.summary().card]);
  // Aim high into empty sky, then grab the field with the mouse in auto mode.
  await p.evaluate(()=>{cam.pitch=1.1;World.project()});
  await p.keyboard.down('f');await p.waitForFunction(()=>hold&&!travel&&lock==null);
  await p.keyboard.press('t');await p.waitForFunction(()=>AutoShot.active);
  await p.mouse.move(600,330);await p.mouse.down();await p.mouse.move(630,330,{steps:12});await p.mouse.up();
  await p.waitForTimeout(450);
  assert.deepEqual(await pack(),[0,0,400]);
  await p.keyboard.press('t');
  const shoot=async n=>{
    await p.keyboard.press('Space');
    await p.waitForFunction(n=>photos.length===n&&!shooting,n);
    assert(await p.evaluate(()=>photos[0].src.startsWith('data:image/jpeg')&&photos[0].trigger==='manual'));
  };
  await p.evaluate(()=>{for(let n=0;n<198;n++)CameraPower.spend()});
  await shoot(1);assert.deepEqual(await pack(),[1,199,201]);
  await shoot(2);assert.deepEqual(await pack(),[2,200,200]);
  const blocked=async pattern=>{
    for(const key of ['t','Space']){
      await p.evaluate(()=>{$('toast').hidden=true});
      await p.keyboard.press(key);
      assert.ok(await p.isVisible('#toast'));
      assert.match(await p.innerText('#toast'),pattern);
      assert.equal(await p.isDisabled('#autoShot'),true);
      assert.equal(await p.isDisabled('#shutter'),true);
    }
  };
  await blocked(/电池 1 已耗尽.*换电池/);
  assert.deepEqual(await pack(),[2,200,200]);
  await p.click('#swapBattery');await p.waitForFunction(()=>CameraPower.canShoot());
  await shoot(3);assert.deepEqual(await pack(),[3,201,199]);
  await p.evaluate(()=>{for(let n=201;n<398;n++)CameraPower.spend()});
  await shoot(4);assert.deepEqual(await pack(),[4,399,1]);
  await shoot(5);await p.keyboard.down('Space');await p.waitForTimeout(450);await p.keyboard.up('Space');
  assert.deepEqual(await pack(),[5,400,0]);
  await blocked(/存储卡已满.*首页补给/);
  assert.match(await p.textContent('#packReadout'),/卡已满/);
  await p.keyboard.up('f');
  await p.goto(url.href+'?v=4');
  await p.waitForSelector('#enterSite:enabled');
  assert.match(await p.innerText('#enterSite'),/已拍满/);
  assert.deepEqual(await pack(),[5,400,0]);
  assert.equal(await p.evaluate(async()=>{
    for(const item of photos){const img=new Image();img.src=(await db.original(item.id)).src;await img.decode()}
    return photos.filter(p=>p.trigger==='manual'&&p.bird===null).length;
  }),5);
  await p.click('#newOuting');await p.click('#resetPack');
  assert.deepEqual(await pack(),[5,0,400]);
  // Simulate collections with one or both observation periods recorded.
  for(const [day,night] of [[1,0],[0,1],[1,1]]){
    const counts=await p.evaluate(([day,night])=>{
      mountainRecords.clear();
      if(day)mountainRecords.add(19);
      if(night)mountainRecords.add(27);
      showProgress();return [localBirds(4).length,localBirds(5).length];
    },[day,night]);
    for(const [period,n,i] of [['sunrise',day,0],['moonlight',night,1]]){
      await p.click('#'+period);
      const stats=await p.innerText('#periodProgress');
      assert(stats.includes('全时段 '+(day+night)+'/')&&stats.endsWith(' '+n+'/'+counts[i]),stats);
      await p.click('#periodProgress');assert.equal(await p.inputValue('#guideSite'),String(i+4));
      await p.click('#close');
    }
  }
  await p.route('**/api/me',r=>r.fulfill({status:503,body:'unavailable'}));
  await p.reload();await p.waitForSelector('#retryAccount:enabled');
  assert.match(await p.innerText('#sessionStatus'),/服务暂不可用/);
  await p.waitForFunction(()=>$('guestSummary').textContent.includes('普通照片 5 张'));
  await p.click('#continueGuest');await p.waitForSelector('#enterSite:enabled');
  assert.deepEqual(await pack(),[5,0,400]);
  console.log('PASS auto empty drag, 199/200/201/399/400/401, five decoded originals, refill, periods, guest recovery');
}
async function maps(p){
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  for(const name of ['shushan','night','hengpaitou','laoshan','niujiao','autumn','orchard','woods']){
    await p.goto(url.href+'?map='+name+(name==='woods'?'&classic=1':'')+'&v=4');
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
    const place=await p.evaluate(()=>habitats[cam.place][0]);
    if(name==='woods')assert.equal(place,'林荫步道');
    await p.tap('#peerBadge');await p.tap('[data-squad="2v2"]');await p.tap('#peerPhoto');
    for(const mode of ['lineup','vehicle','action','solo','view']){
      await p.tap('[data-shot-mode="'+mode+'"]');
      assert((await p.innerText('#photoTip')).startsWith(place+' · '),name+' '+mode);
      await p.waitForFunction(mode=>$('photoFrame').dataset.mode===mode&&!$('photoSave').disabled,mode);
      if(process.env.XY_CAPTURE&&mode==='vehicle')await p.locator('#photoFrame').screenshot({path:process.env.XY_CAPTURE+'/'+name+'-car.jpg'});
      if(name==='laoshan'&&mode==='vehicle'){
        assert.match(await p.innerText('#photoTip'),/中庙码头/);
        const [file]=await Promise.all([p.waitForEvent('download'),p.tap('#photoSave')]);
        assert(file.suggestedFilename().includes(place));
      }
      if(mode==='lineup'||mode==='vehicle')assert.equal(await p.getAttribute('#photoCount','data-count'),'4');
    }
    await p.tap('#close');
    if(name==='shushan'){
      await p.tap('#kitBtn');
      const gear=()=>p.evaluate(()=>['body','optic'].map(k=>document.querySelector('[data-'+k+'][aria-pressed=true]').dataset[k]));
      const before=await gear();
      await p.getByRole('button',{name:'红点取景器',exact:true}).tap();
      assert.deepEqual(await gear(),before);
      await p.getByRole('button',{name:'红点追拍套装',exact:true}).tap();
      await p.tap('#close');
    }
    console.log('PASS',place,'portraits');
  }
}
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await b.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
    await check(p);await p.close();
    await maps(await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,reducedMotion:'reduce'}));
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
