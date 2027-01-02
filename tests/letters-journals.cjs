// npm run test:letters:journals
// Exercise both journals in the *packed* game. The rescue code is loaded
// on demand, while a letter or a camera can already be active.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'../dist/online');
const {build}=require(path.join(dir,'version.json'));
async function visit(browser,origin,prepare,width,height,touch){
  const context=await browser.newContext({isMobile:touch,hasTouch:touch,serviceWorkers:'block',
    viewport:{width,height},extraHTTPHeaders:{'X-XY-Test':'1','DNT':'1'}});
  const p=await context.newPage(),errors=[];
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:60000});
  const click=sel=>touch?p.tap(sel):p.click(sel);
  const close=()=>click('#close');
  // A successful tap at the centre is not enough on compact screens. The
  // map download used to cover the last character of the story button.
  const checkPicker=async()=>{
    const collisions=await p.evaluate(()=>{
      const ids=['postOpen','enterSite','periodProgress','memoryStatus','downloadMap','whatsNew'];
      const rect=id=>document.getElementById(id)?.getBoundingClientRect();
      const found=[];
      for(const a of ids)for(const b of ids){
        if(a>=b)continue;
        const x=rect(a),y=rect(b);
        if(x?.width&&y?.width&&Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&
           Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)found.push(a+' / '+b);
      }
      return found;
    });
    assert.deepEqual(collisions,[],'Picker buttons and notices overlap: '+collisions.join(', '));
  };
  const letters=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(FieldAccount.key('field-letters-v1'))));
  const patrol=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(FieldAccount.key(Rescue.patrolSlot))));
  const snap=async n=>{
    if(!process.env.XY_CAPTURE)return;
    fs.mkdirSync(process.env.XY_CAPTURE,{recursive:true});
    await p.waitForTimeout(180);
    await p.screenshot({path:path.join(process.env.XY_CAPTURE,width+'-'+n+'.jpg'),quality:92});
  };
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|violates.*Content Security Policy/i.test(m.text()))errors.push(m.text().slice(0,150))});
  await p.addInitScript(()=>localStorage.setItem('xy:activityOff','1'));
  await p.routeWebSocket('**/*',ws=>ws.close());
  await prepare(p);
  try{
    await p.goto(origin+'/?v='+build+'&season=summer',{waitUntil:'domcontentloaded',timeout:90000});
    await wait(()=>document.getElementById('postOpen')?.disabled===false);
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.build),build);
    assert.equal(await letters(),null);
    await checkPicker();
    if(await p.isVisible('#whatsNew button'))await click('#whatsNew button');
    await snap('home');
    await click('#postOpen');
    await snap('start');
    assert.equal(await letters(),null);
    await click('[data-po=go][data-value="4"]');
    await wait(()=>ready&&!dialog.open&&cam.place===4&&!travel&&!hold);
    assert.equal(await p.evaluate(()=>typeof RescueJournal),'undefined');
    assert.equal((await letters()).pin,'main');
    await click('#help');
    const section=p.locator('.fieldGuide').filter({hasText:'故事与委托'});
    assert.match(await section.textContent(),/山湖来信.*归野手记/s);
    await close();
    if(touch)await click('#rescueOpen');else await p.keyboard.press('l');
    await click('#patrolList');await click('[data-assignment=bank]');await click('#taskAccept');
    assert.equal((await patrol()).active,'bank');
    await close();
    assert.equal((await letters()).pin,'main');
    if(touch)await click('#task');else await p.keyboard.press('j');
    await p.waitForSelector('#postBoard');
    assert.ok(await p.isVisible('[data-po=go]'));
    await close();await snap('both');
    if(!touch)await p.mouse.move(width/2,height/2);
    const lift=()=>touch?click('#af'):p.keyboard.press('q');
    await lift();await wait(()=>hold&&!travel);
    if(touch)await click('#shutter');else await p.keyboard.press('Space');
    await wait(()=>!shooting&&photos.length>0);
    await lift();await wait(()=>!hold&&!travel);
    const saved=await letters();
    assert.equal(saved.pages.length,1);
    assert.equal(saved.pages[0].id,await p.evaluate(()=>photos[0].id));
    assert.equal((await patrol()).active,'bank');
    await click('#task');assert.match(await p.textContent('.poFrom'),/回信/);
    await snap('receipt');
    await click('[data-po=pause]');
    assert.ok(await p.isHidden('#fieldMail'));
    await click('#task');assert.match(await p.textContent('#panelTitle'),/拍摄目标/);await close();
    assert.equal((await patrol()).active,'bank');
    await p.reload({waitUntil:'domcontentloaded',timeout:90000});
    await wait(()=>document.getElementById('postOpen')?.disabled===false);
    await checkPicker();
    const after=await letters();
    assert.deepEqual(after.pages,saved.pages);assert.equal(after.pin,'');
    assert.equal((await patrol()).active,'bank');
    await click('#postOpen');assert.match(await p.textContent('.poFrom'),/回信/);
    assert.deepEqual(errors,[]);
    console.log('PASS',build,width,height,'J/L or touch, help, lazy rescue, patrol, photo receipt, pause, target and reload');
  }catch(e){
    await snap('failure').catch(()=>{});
    console.error('Failed in',width,height,await p.evaluate(()=>[location.pathname,document.querySelector('#panelTitle')?.textContent,document.querySelector('#panelMeta')?.textContent]).catch(()=>null));
    throw e;
  }finally{await context.close()}
}
async function local(){
  const origin='https://check.test';
  const prepare=p=>p.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/api/me')return route.fulfill({json:{enabled:true,user:null}});
    const file=path.resolve(dir,'.'+(u.pathname==='/'?'/index.html':u.pathname));
    if(!file.startsWith(dir+path.sep)||!fs.existsSync(file))return route.abort();
    return route.fulfill({path:file,headers:{'X-Game-Build':build}});
  });
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    for(const spec of [[1280,720,false],[844,390,true],[568,320,true],[390,844,true]])
      await visit(browser,origin,prepare,...spec);
  }finally{await browser.close()}
}
module.exports=visit;
if(path.resolve(process.argv[1])===__filename)local().catch(e=>{console.error(e);process.exitCode=1});
