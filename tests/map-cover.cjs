// Delay a full-size cover after the thumbnail and switch before it arrives.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const server=require('../preview/server.cjs').createServer();
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  await new Promise(resolve=>server.listen(0,resolve));
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  let release;
  const slow=new Promise(resolve=>{release=resolve});
  await p.route('**/assets/laoshan.webp*',async r=>{await slow;await r.continue()});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?season=summer',{waitUntil:'domcontentloaded'});
  const choose=id=>p.tap('[data-scene="'+id+'"]');
  const ready=key=>p.waitForFunction(k=>{
    const v=document.getElementById('atlasView');
    return !v.hidden&&v.dataset.cover===k&&v.naturalWidth>0&&!document.getElementById('coverState').textContent;
  },key,{timeout:8000});
  await ready('shushan');
  const capture=async name=>{if(process.env.XY_CAPTURE)await p.screenshot({path:process.env.XY_CAPTURE+'/'+name+'.jpg',scale:'css'})};
  await capture('mountain');
  await choose(6);
  assert.ok(await p.isHidden('#atlasView'));
  assert.equal(await p.innerText('#coverState'),'加载中…');
  await capture('pending');
  await choose(7);await ready('hengpaitou');
  release();
  await capture('dam');
  for(const [i,key] of [[7,'hengpaitou'],[6,'laoshan'],[2,'marsh'],[3,'autumn'],[0,'woods-small'],[1,'orchard'],[4,'shushan'],[5,'night']]){
    if(i===5)await p.tap('#moonlight');else await choose(i);
    await ready(key);
    assert.equal(await p.innerText('#construction'),i===4||i===5?'接近施工完成':'半施工中');
    if(i===4||i===5)assert.equal(await p.getAttribute('[data-scene="4"] img','src'),await p.getAttribute('#atlasView','src'));
    const name=await p.innerText('#destination');
    await p.evaluate(i=>{document.getElementById('atlas').hidden=true;Atlas.loading(i)},i);
    await p.waitForFunction(key=>document.getElementById('loadView').style.backgroundImage.includes('/'+key+'.webp'),key,{timeout:6000});
    assert.equal(await p.innerText('#loadPlace'),name);
    assert.ok(await p.isVisible('#loadState'));
    if(i===6)await capture('lake-loading');
    await p.evaluate(()=>{Atlas.arrived();document.getElementById('atlas').hidden=false});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS delayed cover, interrupted switch, seven maps, night and loading screens');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
