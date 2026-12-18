// npm run build && node tests/isolated.cjs tests/microflight.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href;
async function check(browser,width,height,phone,site){
  const p=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,offline:url.startsWith('file:')});
  const errors=[];
  p.setDefaultTimeout(14000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,250))});
  const tap=selector=>phone?p.tap(selector):p.click(selector);
  const capture=async label=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'flight-'+label+'-'+width+'.jpg'),quality:95});
  };
  try{
    await p.goto(url,{timeout:45000});
    await p.waitForSelector('#macroStart:enabled');
    await p.evaluate(()=>{
      const create=MacroStage.create,save=MacroAlbum.save;
      window.shots=[];window.motion=0;
      MacroStage.create=c=>{
        const stage=window.patch=create(c),aim=stage.setCamera;
        stage.setCamera=view=>{aim(view);if(view.streak)motion=Math.max(motion,view.streak.length())};
        return stage;
      };
      MacroAlbum.save=async photo=>{
        const result=await save(photo);shots.push(photo);return result;
      };
    });
    await tap('[data-scene="'+site+'"]');await tap('#macroStart');
    await p.waitForFunction(()=>$('microAf').className==='locked');
    if(phone)await tap('#microFlight');else await p.keyboard.press('t');
    assert.equal(await p.getAttribute('#microFlight','aria-pressed'),'true');
    const shutter=await p.locator('#microShoot').boundingBox();
    const cdp=phone?await p.context().newCDPSession(p):null;
    if(phone)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
      {x:shutter.x+shutter.width*.5,y:shutter.y+shutter.height*.5}]});
    else await p.keyboard.down('Space');
    await p.waitForFunction(()=>shots.length===3);
    await p.waitForTimeout(400);
    if(phone)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    else await p.keyboard.up('Space');
    await p.waitForTimeout(250);await capture('burst');
    const result=await p.evaluate(()=>({
      total:shots.length,distinct:new Set(shots.map(x=>x.src)).size,
      phases:shots.map(x=>x.flight),speed:shots.map(x=>x.speed),ids:new Set(shots.map(x=>x.insect)).size,
      progress:MacroAlbum.count,birds:photos.length,motion
    }));
    assert.equal(result.total,3);assert.equal(result.distinct,3);
    assert.ok(result.phases.every(v=>v&&v!=='停栖'));
    assert.ok(result.speed.every(v=>v==='1/125'));
    assert.deepEqual([result.ids,result.progress,result.birds],[1,1,0]);assert.ok(result.motion>.001);
    if(process.env.XY_CAPTURE){
      const jpeg=await p.evaluate(()=>shots[1].src);
      fs.writeFileSync(path.join(process.env.XY_CAPTURE,'flight-original-'+width+'.jpg'),Buffer.from(jpeg.split(',')[1],'base64'));
    }
    await tap('#microPhotos');
    assert.equal(await p.locator('[data-macro-photo]').count(),3);
    await tap('[data-macro-photo="0"]');await p.waitForSelector('#macroDownload:enabled');
    assert.match(await p.innerText('.maSide'),/飞版/);await capture('album');
    await tap('#macroClose');await p.waitForFunction(()=>patch.spots[2].start==null);
    await tap('#microFlight');assert.equal(await p.getAttribute('#microFlight','aria-pressed'),'false');
    await tap('#microReset');await p.waitForFunction(()=>$('microAf').className==='locked');
    await tap('#microShoot');await p.waitForFunction(()=>shots.length===4);
    assert.ok(await p.evaluate(()=>!shots[3].flight&&photos.length===0));
    assert.deepEqual(errors,[]);
    console.log('PASS',width,result);
  }catch(error){await capture('fail');console.error(errors);throw error}
  finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    await check(browser,1280,720,false,4);
    await check(browser,844,390,true,2);
    await check(browser,320,568,true,0);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
