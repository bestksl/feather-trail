// Playwright, isolated storage per run. No server, existing player data, or network needed.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const web=path.resolve(__dirname,'../web');
const scripts=['icons','three','insects','macrodata','macroscene','macroalbum'];
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="macroalbum.css">'+
  '<main id="camera"><div id="atlas"></div></main>'+scripts.map(n=>'<script src="'+n+'.js"></script>').join('');
const errors=[];
async function setup(browser,options={}){
  const page=await browser.newPage({viewport:{width:1240,height:790},hasTouch:true,...options});
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(6000);
  await page.route('**/*',r=>{
    const file=new URL(r.request().url()).pathname.slice(1);
    if(!file)return r.fulfill({contentType:'text/html',body:html});
    return r.fulfill({path:path.join(web,path.basename(file))});
  });
  return page;
}
async function load(page,albumKey='one',storage='indexedDB'){
  await page.goto('http://macro.test/');
  await page.evaluate(async({albumKey,storage})=>{
    window.FieldAccount={user:{albumKey},ready:Promise.resolve()};
    if(storage!=='indexedDB')Object.defineProperty(window,'indexedDB',{value:undefined});
    if(storage==='memory')Object.defineProperty(window,'localStorage',{value:undefined});
    window.calls=[];
    await MacroAlbum.init(MacroField.species,(id,site)=>{calls.push(id);window.lastSite=site},()=>calls.push('close'),MacroStage.thumbnail);
    window.shot=async(id,score,insect=0,options)=>{
      const c=document.createElement('canvas'),ctx=c.getContext('2d');
      c.width=640;c.height=400;ctx.fillStyle='#355441';ctx.fillRect(0,0,640,400);
      const image=new Image();image.src=MacroStage.thumbnail(insect);await image.decode();
      ctx.drawImage(image,54,0,532,400);
      const src=c.toDataURL('image/jpeg',.95),thumb=c.toDataURL('image/jpeg',.75);
      return MacroAlbum.save({id:String(id),insect,place:insect,time:1730000000000+id,
        mm:100,ratio:.84,speed:'1/640',iso:280,aperture:8,distance:18.74,
        score,sharp:score-50,compose:28,size:22,note:'触角清晰，焦点准确。',src,thumb},options);
    };
  },{albumKey,storage});
}
async function download(page,selector){
  const [file]=await Promise.all([page.waitForEvent('download'),page.click(selector)]);
  return fs.readFileSync(await file.path());
}
async function restore(page,backup){
  await page.setInputFiles('#maFile',{name:'macro.json',mimeType:'application/json',buffer:Buffer.from(backup)});
  await page.waitForFunction(()=>!document.querySelector('#maImport').disabled);
  return page.textContent('#maStatus');
}
async function capture(p,name){
  const bounds=await p.evaluate(()=>{
    const elements=document.querySelectorAll('.maBar button:not([hidden]),.maSide .maFoot button,#maSite');
    return [...elements].every(b=>{
      const rect=b.getBoundingClientRect();
      return rect.width>20&&rect.height>20&&rect.left>=0&&rect.top>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight;
    });
  });
  assert.ok(bounds,name+' buttons fit');
  if(name.startsWith('photo'))await p.waitForSelector('#macroDownload:enabled');
  if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'journal-'+name+'.png')});
}
async function swipeList(p){
  const list=p.locator('#maList');
  const {x,y,width,height}=await list.boundingBox();
  const {initial,remaining,turned}=await list.evaluate(el=>({
    initial:el.scrollTop,remaining:el.scrollHeight-el.clientHeight-el.scrollTop,
    turned:document.documentElement.classList.contains('turned')
  }));
  assert.ok(remaining>40,'Touch gesture needs room to scroll');
  const cdp=await p.context().newCDPSession(p);
  const move=(type,step)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:step===null?[]:[
    {id:1,x:x+width*(turned?.17+step:.5),y:y+height*(turned?.5:.83-step)}]});
  try{
    await move('touchStart',0);
    for(let i=1;i<=12;i++){
      await move('touchMove',i*.052);
      // Allow Chromium to consume each native movement before sending the next one.
      await p.waitForTimeout(17);
    }
    await move('touchEnd',null);
    await p.waitForFunction(initial=>document.getElementById('maList').scrollTop>initial+40,initial);
  }finally{await cdp.detach()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    const p=await setup(browser);
    await load(p);
    await p.evaluate(()=>MacroAlbum.open());
    await p.waitForFunction(()=>[...document.querySelectorAll('#maList img')].every(i=>i.naturalWidth>0));
    assert.equal(await p.locator('[data-insect]').count(),48);
    assert.equal(await p.locator('#maSite option[value="0"]').count(),0);
    assert.doesNotMatch(await p.innerText('#maList'),/林荫步道/);
    for(const [id,name] of [[28,'姥山岛'],[36,'北雁湖']]){
      await p.click('[data-insect="'+id+'"]');
      assert.equal((await p.innerText('.maSites')).trim(),name);
      await p.evaluate(()=>MacroAlbum.open('guide'));
    }
    await capture(p,'desktop');
    await p.selectOption('#maSite','5');
    assert.equal(await p.locator('[data-insect]').count(),10);
    await p.click('[data-insect="9"]');
    assert.match(await p.textContent('.maSide'),/独角仙.*大蜀山夜观.*寻找线索.*观察笔记/);
    await p.click('#macroSeek');
    assert.deepEqual(await p.evaluate(()=>[MacroAlbum.opened,calls]),[false,[9]]);
    assert.equal(await p.evaluate(()=>lastSite),5);
    await p.evaluate(()=>MacroAlbum.open('guide',0));
    await p.click('#macroClose');
    await p.evaluate(()=>MacroAlbum.open('album'));
    await p.click('#maReset');
    await p.keyboard.press('Escape');
    assert.deepEqual(await p.evaluate(()=>calls),[9,'close','close']);

    assert.deepEqual(await p.evaluate(()=>shot(1,70)),{first:true,record:false,transient:false,fallback:false});
    assert.equal(await p.evaluate(async()=>(await shot(2,92)).record),true);
    assert.equal(await p.evaluate(async()=>(await shot(3,84)).record),false);
    await load(p);
    assert.deepEqual(await p.evaluate(()=>[MacroAlbum.count,MacroAlbum.has(0),MacroAlbum.best(0).id]),[1,true,'2']);
    await p.evaluate(()=>MacroAlbum.open('guide'));
    await p.click('[data-view="lit"]');
    assert.equal(await p.locator('[data-insect]').count(),1);
    await p.click('[data-insect="0"]');await p.click('#maBest');
    assert.match(await p.textContent('.maSide'),/林荫步道/);
    assert.match(await p.textContent('.maSide'),/92.*100 mm.*1\/640.*ISO 280.*18.7 cm/);
    await p.click('#maInspect');await p.keyboard.press('Escape');
    assert.ok(await p.evaluate(()=>MacroAlbum.opened));
    const original=await download(p,'#macroDownload');
    await p.click('[data-tab="album"]');
    assert.equal(await p.locator('[data-macro-photo]').count(),3);
    await p.click('[data-macro-photo="0"]');
    assert.match(await p.textContent('.maSide'),/84/);
    await p.keyboard.press('ArrowRight');
    assert.match(await p.textContent('.maSide'),/92/);
    await p.click('#macroBackup');
    const backup=await download(p,'#maExport'),data=JSON.parse(backup);
    assert.equal(data.photos.length,3);
    assert.deepEqual(original,Buffer.from(data.photos.find(x=>x.id==='2').src.split(',')[1],'base64'));
    await load(p,'two');
    assert.equal(await p.evaluate(()=>MacroAlbum.count),0);
    await p.evaluate(()=>MacroAlbum.open('album'));await p.click('#macroBackup');
    const damaged=JSON.parse(backup);
    damaged.photos[2].src='https://invalid.invalid/photo.jpg';
    assert.match(await restore(p,JSON.stringify(damaged)),/损坏/);
    assert.equal(await p.evaluate(()=>MacroAlbum.count),0);
    assert.match(await restore(p,backup),/合并 3/);
    assert.match(await restore(p,backup),/没有新照片/);
    await load(p,'two');
    assert.equal(await p.evaluate(()=>MacroAlbum.best(0).score),92);

    const storageState=await p.context().storageState({indexedDB:true});
    for(const [width,height] of [[844,390],[320,568]]){
      // Set the mobile viewport before navigation so Chrome's native hit testing
      // uses the same geometry as the document. Carry the restored album over.
      const phone=await setup(browser,{viewport:{width,height},isMobile:true,storageState});
      try{
        await load(phone,'two');
        await phone.evaluate(turned=>{document.documentElement.classList.toggle('turned',turned);MacroAlbum.open()},height>width);
        await phone.waitForFunction(()=>[...document.querySelectorAll('#maList img')].every(i=>i.naturalWidth>0));
        await capture(phone,'guide-'+width);
        await swipeList(phone);
        await phone.tap('[data-tab="guide"]');
        await phone.tap('[data-insect="1"]');
        await capture(phone,'species-'+width);
        await phone.tap('#maBack');await phone.tap('[data-tab="album"]');await phone.tap('[data-macro-photo="0"]');
        await capture(phone,'photo-'+width);
        await phone.tap('#macroClose');
        await phone.evaluate(()=>MacroAlbum.open('photo','2'));
        await phone.tap('#maAgain');
        assert.deepEqual(await phone.evaluate(()=>[MacroAlbum.opened,calls.slice(-2)]),[false,['close',0]]);
      }finally{await phone.context().close()}
    }
    await p.setViewportSize({width:320,height:568});
    await load(p,'three','local');
    assert.equal(await p.evaluate(async()=>(await shot(1,87)).fallback),true);
    await load(p,'three','local');
    assert.equal(await p.evaluate(()=>MacroAlbum.count),1);
    await p.evaluate(()=>MacroAlbum.open('photo','1'));
    assert.match(await p.textContent('#maWarning'),/本地存储/);
    await load(p,'four','memory');
    assert.equal(await p.evaluate(async()=>(await shot(1,93)).transient),true);
    await p.evaluate(()=>MacroAlbum.open('photo','1'));
    assert.match(await p.textContent('#maWarning'),/仅在本次/);
    assert.ok((await download(p,'#macroDownload')).length);
    // The original receipt stays stable. A field report can opt into the resolved key after a collision.
    assert.deepEqual(await p.evaluate(async()=>{
      const {id}=await shot(1,79,0,{withId:true});
      return [id,!!await MacroAlbum.lookup(id,0,0),await MacroAlbum.lookup(id,1,0),await MacroAlbum.lookup(id,0,2)];
    }),['1~1',true,null,null]);
    assert.deepEqual(errors,[]);
    console.log('Macro journal OK: 48 models, sites, seek/close, best shot, originals, backup, account isolation, storage fallbacks, touch and rotation.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
