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
  const entry=new URL(start);
  await p.goto(entry.href,{timeout:45000});await p.waitForSelector('#enterSite:enabled');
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
  await p.waitForFunction(()=>Macro.active&&!KitSwap.busy&&$('microAf').className==='locked'&&$('microAf').offsetWidth>0,null,{timeout:45000});
}
async function approach(p,id,touch=false){
  // Selecting a clue returns to the field. Start on the path facing that
  // perch, then take the final step with the normal collision checks.
  await p.waitForFunction(()=>ready&&!Macro.active&&FieldInsects.searching,null,{timeout:45000});
  const target=await p.evaluate(id=>{
    const q=FieldInsects.seeking||InsectSites.layout(cam.place).find(s=>s.id===id);
    const x=q.x+Math.sin(q.yaw)*1.2,z=q.z+Math.cos(q.yaw)*1.2;
    if(!World.clear(x,z))throw Error('No approach to '+q.id+' on map '+cam.place);
    Object.assign(cam,{x,z,yaw:-q.yaw,pitch:-.84});
    const moved=World.walk(0,1,.08,false);
    return {id:q.id,moved};
  },id);
  assert.equal(target.id,id);
  assert.ok(target.moved>.1);
  await p.waitForFunction(id=>FieldInsects.current?.id===id&&FieldInsects.searching,id);
  await require('./find-insect.cjs')(p);
  if(touch)await p.tap('#af');
  else await p.keyboard.press('f');
  await lock(p);
  assert.equal(await p.evaluate(()=>speciesId()),id);
}
async function guideRoute(browser,id,place,site,touch){
  const p=await setup(browser,touch?844:1280,touch?390:720,touch);
  const press=s=>touch?p.tap(s):p.click(s);
  try{
    await press('#homeGuide');await press('#microLink');await p.waitForSelector('#maSite');
    assert.equal(await p.locator('[data-insect]').count(),48);
    assert.doesNotMatch(await p.textContent('#maList'),/林荫步道/);
    assert.equal(await p.locator('#maSite option[value="0"]').count(),0);
    const card='[data-insect="'+id+'"]';
    assert.ok((await p.textContent(card)).includes(site));
    if(touch)await p.selectOption('#maSite',String(place));
    await press(card);await p.waitForSelector('#macroSeek');
    assert.equal(await p.textContent('.maSites'),site);
    await press('#macroSeek');
    await p.waitForFunction(([place,id])=>ready&&cam.place===place&&FieldInsects.searching&&
      FieldInsects.seeking?.id===id,[place,id],{timeout:45000});
    await approach(p,id,touch);
    await capture(p,'macro-site-'+place);
    await press('#microShoot');await p.waitForSelector('#microReceipt');
    assert.deepEqual(await p.evaluate(id=>{
      const photo=MacroAlbum.best(id);
      return [photo.place,photo.score>0];
    },id),[place,true]);
    console.log('PASS home guide to',site,'found, focused and saved',id);
  }finally{await p.close()}
}
async function desktop(browser){
  const p=await setup(browser,1366,768);
  await p.click('[data-scene="4"]');await p.click('#enterSite');await p.click('#startGame');await require('./find-insect.cjs')(p);await p.keyboard.press('z');await lock(p);await fit(p);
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
  await p.click('#microWide');assert.equal(await p.locator('#microPins button').count(),10);
  const position=await p.evaluate(()=>[cam.place,cam.x,cam.z]);
  await p.click('#microPins button:nth-child(2)');
  assert.deepEqual(await p.evaluate(()=>[cam.place,cam.x,cam.z]),position);
  await approach(p,0);
  // One small adjustment should be safe, a quick push on a short lens
  // should disturb a beetle. Reframing does not teleport it home.
  await p.click('#microLens');await p.click('#microLens');
  await p.click('#microIn');
  assert.equal(await p.evaluate(()=>FieldInsects.current.start),null);
  await p.evaluate(()=>{$('microOut').click();$('microIn').click();$('microIn').click()});
  await p.waitForFunction(()=>FieldInsects.current.flight>.01);
  await p.click('#microReset');
  await p.waitForFunction(()=>FieldInsects.current.start===null);await lock(p);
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
  await p.waitForFunction(()=>document.querySelectorAll('#maList img').length===48&&[...document.querySelectorAll('#maList img')].every(i=>i.naturalWidth>0));
  await capture(p,'macro-insects');
  await p.click('[data-insect="9"]');await p.click('#macroSeek');await approach(p,9);
  assert.equal(await p.evaluate(()=>String(cam.place)),'5');
  assert.equal(await p.evaluate(()=>speciesId()),9);
  await capture(p,'macro-night');
  await p.emulateMedia({reducedMotion:'reduce'});
  const routes=await p.evaluate(()=>MacroField.routes),all=[];
  let blocked;
  for(const [i,route] of routes.entries()){
    await p.keyboard.press('Escape');await p.waitForFunction(()=>ready&&!KitSwap.busy);
      await p.evaluate(async i=>{await locationChange(i);FieldInsects.seek(MacroField.routes[i][0])},i);
      await approach(p,route[0]);
      for(const [n,id] of route.entries()){
        if(n){await p.click('#microNext');await approach(p,id)}
        // Wait for the focus box overlay to reflect the current insect after
        // the approach/next-step frame instead of sampling a stale style.
        await p.waitForFunction(id=>{
          const s=FieldInsects.current,box=$('microAf');
          if(!s||s.id!==id)return false;
          const at=patch.locate(parseFloat(box.style.left)/100,parseFloat(box.style.top)/100);
          return at?.spot===s;
        },id,{timeout:15000});
        const result=await p.evaluate(()=>{
        const s=FieldInsects.current,eye=patch.eye(s);
        const hit=patch.locate(eye.x,eye.y);
        const box=$('microAf'),at=patch.locate(parseFloat(box.style.left)/100,parseFloat(box.style.top)/100);
        return [cam.place,speciesId(),hit?.spot===s,at?.spot===s,eye.x,eye.y];
      });
      assert.deepEqual(result.slice(0,4),[i,id,true,true]);
      all.push(result);
      // From both low angles the stag beetle's body hides its eye.
      // The nearest body surface must win even at the projected eye.
      if(i===0&&id===10)blocked=await p.evaluate(()=>{
        const beetle=FieldInsects.current;
        return [-1.28,1.28].map(az=>{
          patch.setCamera({at:beetle.center,mm:100,ratio:.35,tilt:.15,az,aspect:16/9});
          const eye=patch.eye(beetle),surface=patch.locate(eye.x,eye.y);
          return surface?.spot===beetle&&!surface.eye;
        });
      });
    }
  }
  assert.equal(all.length,90,'nine habitats with ten distinct landings each');
  assert.equal(new Set(all.map(x=>x[1])).size,48);
  assert.deepEqual(all.filter(([,,,,x,y])=>!(x>=0&&x<=1&&y>=0&&y<=1)),[]);
  assert.deepEqual(blocked,[true,true]);
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>ready&&!KitSwap.busy);
  await p.click('#place');await p.waitForSelector('#atlas');
  await p.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await p.textContent('#homeCount'),initial);
  await p.reload({timeout:45000});await p.click('#homeGuide:enabled');await p.click('#microLink');
  await p.waitForSelector('[data-insect="3"]');
  assert.deepEqual(await p.evaluate(()=>[MacroAlbum.count,MacroAlbum.best(3)?.score,photos.length]),[2,best.score,0]);
  await p.click('#macroClose');
  await p.click('#enterSite');await p.click('#startGame');await p.waitForFunction(()=>ready,null,{timeout:45000});
  await require('./find-insect.cjs')(p);
  await p.click('#macroOpen');await p.click('[data-loadout=macro]');await lock(p);assert.equal(await p.evaluate(()=>ready),false);
  await p.keyboard.press('Escape');await p.waitForFunction(()=>ready&&!KitSwap.busy);
  await p.click('#album');await p.click('#microLink');
  await p.waitForSelector('[data-macro-photo="0"]');
  assert.equal(await p.locator('[data-macro-photo]').count(),3);
  await p.keyboard.press('Escape');await p.waitForFunction(()=>ready);
  await p.keyboard.press('z');await lock(p);await p.click('#microExit');
  await p.waitForFunction(()=>!KitSwap.busy);
  assert.deepEqual(await p.evaluate(()=>[ready,photos.length,anyCount(),birds.length]),[true,0,0,420]);
  await p.close();
  console.log('PASS all 90 perches, 48 species, eye AF, score improvement, JPEG and backup, reload, return to birds');
}
async function phone(browser,width,height){
  const p=await setup(browser,width,height,true);
  await p.tap('[data-scene="2"]');await p.tap('#enterSite');await p.tap('#startGame');await require('./find-insect.cjs')(p);await p.tap('#macroOpen');await p.tap('[data-loadout=macro]');await lock(p);await fit(p);
  assert.equal(await p.evaluate(()=>String(cam.place)),'2');
  await p.tap('#microHelp');await p.tap('#microGotIt');
  await p.touchscreen.tap(...await p.evaluate(()=>eyePixel()));
  await p.waitForFunction(()=>$('microStatus').textContent==='复眼合焦');
  const other=await p.evaluate(()=>{
    const v=patch.eye(FieldInsects.current,1),r=$('microScene').getBoundingClientRect();
    return turned?[r.right-r.width*v.y,r.top+r.height*v.x]:[r.left+r.width*v.x,r.top+r.height*v.y];
  });
  await p.touchscreen.tap(...other);
  await p.waitForFunction(()=>$('microStatus').textContent==='复眼合焦'&&
    Math.abs(parseFloat($('microAf').style.left)/100-patch.eye(FieldInsects.current,1).x)<.007);
  await capture(p,'macro-phone-'+width);await p.tap('#microShoot');await p.waitForSelector('#microReceipt');
  assert.equal(await p.evaluate(()=>MacroAlbum.best(6)?.sharp),45);
  await p.tap('#microWide');await fit(p);await capture(p,'macro-overview-'+width);
  await p.tap('#microPins button:nth-child(4)');await approach(p,12,true);
  await p.tap('#microInfo');await p.tap('#macroClose');
  await p.tap('#microExit');
  await p.waitForFunction(()=>ready&&!KitSwap.busy);
  await capture(p,'macro-birds-'+width);await fit(p,'.fieldKit button');
  await p.tap('#macroOpen');await p.tap('[data-loadout=macro]');await lock(p);await p.tap('#microExit');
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
    await guideRoute(browser,28,6,'姥山岛',false);
    await guideRoute(browser,36,8,'北雁湖',true);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e,errors.slice(0,5));process.exitCode=1});
