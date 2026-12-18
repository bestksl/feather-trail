// node tests/isolated.cjs tests/macro.cjs (after npm run build)
// or python3 tests/loopback.py tests/macro.cjs to exercise the web build.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const start=process.argv[2]||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')).href;
const errors=[];
async function capture(p,name){
  if(!process.env.XY_CAPTURE)return;
  await p.evaluate(()=>Promise.all($('microFlash').getAnimations().map(a=>a.finished)));
  await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+'.jpg'),quality:94});
}
async function setup(browser,width,height,touch=false){
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch});
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID/i.test(m.text()))errors.push(m.text().slice(0,180))});
  p.on('dialog',d=>{errors.push(d.message());d.dismiss()});
  p.setDefaultTimeout(10000);
  await p.goto(start,{timeout:45000});await p.waitForSelector('#macroStart:enabled');
  // Observe projection in the actual game. Never synthesize a focus hit.
  await p.evaluate(()=>{
    const create=MacroStage.create;
    MacroStage.create=c=>window.patch=create(c);
    window.eyePixel=()=>{
      const id=speciesId();
      const v=patch.eye(patch.spots.find(s=>s.id===id)),r=$('microScene').getBoundingClientRect();
      return turned?[r.right-r.width*v.y,r.top+r.height*v.x]:[r.left+r.width*v.x,r.top+r.height*v.y];
    };
    window.speciesId=()=>MacroField.species.find(i=>$('microName').textContent.startsWith(i.name)).id;
  });
  return p;
}
async function fit(p,selector='#microView button'){
  assert.deepEqual(await p.locator(selector).evaluateAll(buttons=>{
    const visible=buttons.filter(el=>el.offsetWidth&&el.offsetHeight);
    const issues=[];
    for(const el of visible){
      const r=el.getBoundingClientRect();
      if(r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight)issues.push(el.id+' outside viewport');
      if(!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push(el.id+' blocked');
    }
    return issues;
  }),[]);
}
async function lock(p){
  await p.waitForFunction(()=>Macro.active&&$('microAf').className==='locked'&&$('microAf').offsetWidth>0);
}
async function desktop(browser){
  const p=await setup(browser,1366,768);
  await p.click('#macroStart');await lock(p);await fit(p);
  assert.equal(await p.evaluate(()=>speciesId()),3);
  await capture(p,'macro-butterfly');
  const initial=await p.textContent('#homeCount');
  await p.keyboard.press('Space');await p.waitForSelector('#microReceipt');
  const first=await p.evaluate(()=>MacroAlbum.best(3));
  assert.ok(first.score>0&&first.score<100);
  await p.click('#microReceipt');await p.waitForSelector('#macroDownload:enabled');
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#macroDownload')]);
  const original=fs.readFileSync(await download.path());
  const md=await require('sharp')(original).metadata();
  assert.equal(md.width,2400);assert.equal(md.format,'jpeg');
  await p.click('#macroBackup');
  const [backup]=await Promise.all([p.waitForEvent('download'),p.click('#maExport')]);
  const json=fs.readFileSync(await backup.path());
  const [shot]=JSON.parse(json).photos;
  assert.deepEqual(Buffer.from(shot.src.split(',')[1],'base64'),original);
  assert.equal(shot.score,shot.sharp+shot.compose+shot.size);
  await p.setInputFiles('#maFile',{name:'macro.json',mimeType:'application/json',buffer:json});
  await p.waitForFunction(()=>$('maStatus').textContent.includes('没有新照片'));
  await p.click('#macroClose');await p.click('#microIn');await lock(p);
  await p.mouse.click(...await p.evaluate(()=>eyePixel()));
  await p.waitForFunction(()=>$('microStatus').textContent==='复眼合焦');
  await p.click('#microShoot');await p.waitForSelector('#microReceipt');
  const best=await p.evaluate(()=>MacroAlbum.best(3));
  assert.equal(best.sharp,45);assert.ok(best.score>first.score);
  await capture(p,'macro-record');
  await p.click('#microWide');assert.equal(await p.locator('#microPins button').count(),5);
  await p.click('#microPins button:nth-child(2)');await lock(p);
  assert.equal(await p.evaluate(()=>speciesId()),0);
  // One small adjustment should be safe, a quick push on a short lens
  // should disturb a beetle. Reframing does not teleport it home.
  await p.click('#microLens');await p.click('#microLens');
  await p.click('#microIn');
  assert.equal(await p.evaluate(()=>patch.spots[1].start),null);
  await p.evaluate(()=>{$('microOut').click();$('microIn').click();$('microIn').click()});
  await p.waitForFunction(()=>patch.spots[1].flight>.01);
  await p.click('#microReset');
  await p.waitForFunction(()=>patch.spots[1].start===null);await lock(p);
  await p.click('#microLens');
  await p.click('#microLens');assert.equal(await p.textContent('#microLens'),'180 mm');
  await p.keyboard.press('i');assert.equal(await p.textContent('#microAperture'),'F11');
  await p.mouse.click(270,130);
  await p.waitForFunction(()=>$('microStatus').textContent==='点昆虫对焦');
  await p.click('#microShoot');assert.equal(await p.evaluate(()=>MacroAlbum.count),1);
  await p.keyboard.press('r');await lock(p);
  await p.mouse.click(...await p.evaluate(()=>eyePixel()));
  await p.waitForFunction(()=>$('microStatus').textContent==='复眼合焦');
  await capture(p,'macro-ladybug');await p.click('#microShoot');await p.waitForSelector('#microReceipt');
  await p.click('#microGuide');
  await p.waitForFunction(()=>document.querySelectorAll('#maList img').length===18&&[...document.querySelectorAll('#maList img')].every(i=>i.naturalWidth>0));
  await capture(p,'macro-insects');
  await p.click('[data-insect="9"]');await p.click('#macroSeek');await lock(p);
  assert.equal(await p.inputValue('#microSite'),'5');
  assert.equal(await p.evaluate(()=>speciesId()),9);
  await capture(p,'macro-night');
  const all=await p.evaluate(async()=>{
    const result=[];
    for(let i=0;i<MacroField.routes.length;i++){
      $('microSite').value=i;$('microSite').dispatchEvent(new Event('change'));
      for(let n=0;n<5;n++){
        const id=speciesId(),s=patch.spots.find(s=>s.id===id),eye=patch.eye(s);
        const hit=patch.locate(eye.x,eye.y);
        const box=$('microAf'),at=patch.locate(parseFloat(box.style.left)/100,parseFloat(box.style.top)/100);
        result.push([i,id,hit?.spot.id,at?.spot.id,eye.x,eye.y]);
        $('microNext').click();
      }
      await new Promise(requestAnimationFrame);
    }
    return result;
  });
  assert.equal(new Set(all.map(x=>x[1])).size,18);
  assert.deepEqual(all.filter(([,id,hit,at,x,y])=>id!==hit||id!==at||x<0||x>1||y<0||y>1),[]);
  // Low-angle shots across two flowers can put a wing or the neighbouring
  // perch in front of a butterfly's eye. The nearest visible surface wins.
  const blocked=await p.evaluate(()=>{
    patch.load(1);patch.tick(0);
    const white=patch.spots[3];
    return [-1.28,1.28].map(az=>{
      patch.setCamera({at:white.center,mm:100,ratio:.35,tilt:.15,az,aspect:16/9});
      const eye=patch.eye(white),surface=patch.locate(eye.x,eye.y);
      return !surface||surface.spot!==white||!surface.eye;
    });
  });
  assert.deepEqual(blocked,[true,true]);
  await p.keyboard.press('Escape');
  assert.equal(await p.textContent('#homeCount'),initial);
  await p.reload({timeout:45000});await p.click('#homeGuide:enabled');await p.click('#microLink');
  await p.waitForSelector('[data-insect="3"]');
  assert.deepEqual(await p.evaluate(()=>[MacroAlbum.count,MacroAlbum.best(3)?.score,photos.length]),[2,best.score,0]);
  await p.click('#macroClose');
  await p.click('#enterSite');await p.waitForFunction(()=>ready,null,{timeout:45000});
  await p.click('#macroOpen');await lock(p);assert.equal(await p.evaluate(()=>ready),false);
  await p.keyboard.press('Escape');await p.waitForFunction(()=>ready&&!KitSwap.busy);
  await p.click('#album');await p.click('#microLink');
  await p.waitForSelector('[data-macro-photo="0"]');
  assert.equal(await p.locator('[data-macro-photo]').count(),3);
  await p.keyboard.press('Escape');await p.waitForFunction(()=>ready);
  await p.keyboard.press('z');await lock(p);await p.click('#microExit');
  await p.waitForFunction(()=>!KitSwap.busy);
  assert.deepEqual(await p.evaluate(()=>[ready,photos.length,anyCount(),birds.length]),[true,0,0,360]);
  await p.close();
  console.log('PASS all 35 perches, 18 species, eye AF, score improvement, JPEG and backup, reload, return to birds');
}
async function phone(browser,width,height){
  const p=await setup(browser,width,height,true);
  await p.tap('[data-scene="2"]');await p.tap('#macroStart');await lock(p);await fit(p);
  assert.equal(await p.inputValue('#microSite'),'2');
  await p.tap('#microHelp');await p.tap('#microGotIt');
  await p.touchscreen.tap(...await p.evaluate(()=>eyePixel()));
  await p.waitForFunction(()=>$('microStatus').textContent==='复眼合焦');
  const other=await p.evaluate(()=>{
    const v=patch.eye(patch.spots[2],1),r=$('microScene').getBoundingClientRect();
    return turned?[r.right-r.width*v.y,r.top+r.height*v.x]:[r.left+r.width*v.x,r.top+r.height*v.y];
  });
  await p.touchscreen.tap(...other);
  await p.waitForFunction(()=>$('microStatus').textContent==='复眼合焦'&&
    Math.abs(parseFloat($('microAf').style.left)/100-patch.eye(patch.spots[2],1).x)<.007);
  await capture(p,'macro-phone-'+width);await p.tap('#microShoot');await p.waitForSelector('#microReceipt');
  assert.equal(await p.evaluate(()=>MacroAlbum.best(6)?.sharp),45);
  await p.tap('#microWide');await fit(p);await capture(p,'macro-overview-'+width);
  await p.tap('#microPins button:nth-child(4)');await lock(p);
  await p.tap('#microInfo');await p.tap('#macroClose');
  await p.tap('#microExit');
  await p.tap('#enterSite');await p.waitForFunction(()=>ready,null,{timeout:45000});
  await capture(p,'macro-birds-'+width);await fit(p,'.fieldKit button');
  await p.tap('#macroOpen');await lock(p);await p.tap('#microExit');
  await p.waitForFunction(()=>!KitSwap.busy);
  assert.equal(await p.evaluate(()=>ready&&!Macro.active),true);
  await p.close();
  console.log('PASS phone '+width+' × '+height+' touch AF, capture, navigation, bird HUD');
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    await desktop(browser);
    await phone(browser,844,390);await phone(browser,320,568);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e,errors.slice(0,5));process.exitCode=1});
