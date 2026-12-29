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
  await p.waitForSelector('.region small');
  const combined='大蜀山·北雁湖';
  assert.equal(await p.innerText('#destination'),combined);
  assert.equal(await p.locator('#regions > *').count(),7);
  assert.deepEqual(await p.locator('.pairedRegion .region span').allTextContents(),['大蜀山','北雁湖']);
  for(const [width,height] of [[568,320],[667,375],[390,844],[1280,720],[844,390]]){
    await p.setViewportSize({width,height});
    await p.waitForFunction(rotated=>document.documentElement.classList.contains('turned')===rotated,height>width);
    const cards=await p.locator('#regions .region').evaluateAll(items=>items.map(card=>{
      const stage=card.querySelector('.mapStage'),title=card.querySelector('span'),count=card.querySelector('small');
      return [card.dataset.scene,stage.textContent,stage.scrollWidth<=stage.clientWidth+1,
        stage.offsetHeight>0&&stage.offsetTop+stage.offsetHeight<=card.clientHeight+1,
        count.offsetLeft>=-1&&count.offsetTop+count.offsetHeight<=title.offsetTop+1,stage.offsetTop>=title.offsetTop+title.offsetHeight-1];
    }));
    assert.deepEqual(cards.map(c=>c[0]),['4','8','7','6','2','3','0','1']);
    assert.ok(await p.locator('#periodProgress').evaluate(b=>{
      const css=getComputedStyle(b);
      return b.offsetHeight<=2*parseFloat(css.lineHeight)+2*parseFloat(css.paddingBlockStart)+3;
    }),width+' progress must fit on two lines');
    for(const id of ['moonlight','enterSite','periodProgress']){
      const visible=await p.locator('#'+id).evaluate(button=>{
        const r=button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      });
      assert.ok(visible,width+' '+id+' covered by map cards');
    }
    for(const [id,status,...fits] of cards){
      assert.equal(status,id==='4'?'44 站 · 全山':id==='8'?'15 站 · 环湖':id==='6'?'1:1 重构':'可游览');
      assert.ok(fits.every(Boolean),width+' '+id+' '+fits);
    }
    await capture('cards-'+width);
    // Keep fullscreen disarmed until the last viewport change.
    await p.evaluate(()=>document.querySelector('[data-season="random"]').click());await ready('dashutrip');
    await capture('default-'+width);
    await p.evaluate(()=>document.querySelector('[data-season="summer"]').click());await ready('shushan');
  }
  await capture('mountain');
  await choose(6);
  assert.ok(await p.isHidden('#atlasView'));
  assert.equal(await p.innerText('#coverState'),'加载中…');
  await capture('pending');
  const during=[];
  p.on('request',req=>during.push(req.url()));
  await p.context().setOffline(true);
  await p.evaluate(()=>Atlas.loading(6));
  assert.equal(await p.evaluate(()=>document.getElementById('loadView').style.backgroundImage),'none');
  assert.ok(!during.some(url=>url.includes('laoshan.webp')));
  await p.context().setOffline(false);
  await p.evaluate(()=>Atlas.arrived());
  await choose(7);await ready('hengpaitou');
  release();
  await capture('dam');
  for(const [i,key] of [[8,'beiyanhu'],[7,'hengpaitou'],[6,'laoshan'],[2,'marsh'],[3,'autumn'],[0,'woods-small'],[1,'orchard'],[4,'shushan'],[5,'night']]){
    if(i===5)await p.tap('#moonlight');else await choose(i);
    await ready(key);
    assert.equal(await p.innerText('.region[aria-pressed=true] .mapStage'),i===4||i===5?'44 站 · 全山':i===8?'15 站 · 环湖':i===6?'1:1 重构':'可游览');
    if(i!==4&&i!==5)assert.match(await p.innerText('[data-scene="4"] .mapStage'),/夜观/);
    if(i===4||i===5)assert.match(await p.getAttribute('[data-scene="4"] img','src'),/menudashu\.webp\?v=[a-f0-9]{12}$/);
    const name=await p.innerText('#destination');
    if([4,5,8].includes(i)){
      assert.equal(name,combined);
      assert.equal(await p.evaluate(()=>Atlas.selected),i);
      assert.equal(await p.isVisible('#period'),i!==8);
      await capture('area-'+i);
      await p.tap('#periodProgress');
      assert.equal(await p.inputValue('#guideSite'),String(i));
      await p.tap('#close');
    }
    await p.evaluate(i=>{document.getElementById('atlas').hidden=true;Atlas.loading(i)},i);
    await p.waitForFunction(key=>document.getElementById('loadView').style.backgroundImage.includes('/'+key+'.webp'),key,{timeout:6000});
    assert.equal(await p.innerText('#loadPlace'),name);
    assert.ok(await p.isVisible('#loadState'));
    if(i===6)await capture('lake-loading');
    await p.evaluate(()=>{Atlas.arrived();document.getElementById('atlas').hidden=false});
  }
  assert.deepEqual(errors,[]);
  console.log('PASS delayed cover, interrupted switch, seven destinations, eight starts, night and loading screens');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
