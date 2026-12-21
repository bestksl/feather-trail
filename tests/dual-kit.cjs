// After npm run build: node tests/isolated.cjs tests/dual-kit.cjs
// Web build: python3 tests/loopback.py tests/dual-kit.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=new URL(process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
url.searchParams.set('map','orchard');

async function check(browser,width,height,mobile){
  const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,offline:url.protocol==='file:'});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,200))});
  const tap=selector=>mobile?p.tap(selector):p.click(selector);
  const swap=async into=>{
    await tap(into?'#macroOpen':'#microTele');
    await tap(into?'[data-loadout=macro]':'[data-loadout=tele]');
  };
  const key=k=>p.keyboard.press(k);
  const slot=id=>tap('#dialog [data-slot="'+id+'"]');
  const body=id=>tap('#dialog [data-body="'+id+'"]');
  const lens=id=>tap('#dialog [data-optic="'+id+'"]');
  const selected=async(b,l)=>{
    assert.equal(await p.getAttribute('#dialog [data-body="'+b+'"]','aria-pressed'),'true',b);
    assert.equal(await p.getAttribute('#dialog [data-optic="'+l+'"]','aria-pressed'),'true',l);
  };
  const pair=()=>p.evaluate(()=>[CameraKit.body.id,CameraKit.optic.id,CameraKit.mode,
    CameraKit.macro.body.id,CameraKit.macro.optic.mm]);
  const framing=()=>p.evaluate(()=>[tele,cam.mm,$('fstop').textContent,cam.focusThird,cam.place]);
  const insectPhoto=()=>p.evaluate(()=>{
    const best=MacroField.species.map(s=>MacroAlbum.best(s.id)).find(Boolean);
    return [best?.body,best?.mm];
  });
  const field=()=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!Macro.active&&!KitSwap.busy&&!dialog.open&&!travel,
    null,{timeout:45000});
  const macro=async mm=>{
    await p.waitForFunction(()=>Macro.active&&!ready&&!dialog.open&&$('microAf').className==='locked'&&$('microAf').offsetWidth>0);
    assert.equal(await p.textContent('#microLens'),mm+' mm');
  };
  const fit=async selector=>{
    const problems=await p.locator(selector).evaluateAll(items=>items.flatMap(el=>{
      const r=el.getBoundingClientRect();
      const blocked=!el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      return blocked||!r.width||!r.height||r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight
        ?[el.id||el.dataset.slot]:[];
    }));
    assert.deepEqual(problems,[],'controls must be visible and reachable at '+width+' × '+height);
  };
  const shot=async name=>{
    if(!process.env.XY_CAPTURE)return;
    // Allow the modal entrance and the first model frame to reach the compositor.
    await p.waitForTimeout(400);
    await p.screenshot({path:path.join(process.env.XY_CAPTURE,'dual-'+name+'-'+width+'.jpg'),quality:94});
  };
  try{
    await p.goto(url.href,{timeout:45000});await field();
    const initial=await pair();
    assert.equal(initial[4],100);
    if(mobile)await tap('#kitBtn');else await key('k');
    await slot('tele');await body('nikon');await lens('z100-400f45');
    assert.match(await p.innerText('#kitStats .kitPace'),/6 张\/秒 · 镜头对焦快速/);
    await slot('macro');
    assert.deepEqual(await p.locator('#dialog [data-optic]:visible').evaluateAll(nodes=>
      nodes.map(n=>n.dataset.optic).sort()),['macro100','macro180','macro60']);
    assert.deepEqual(await p.locator('#dialog [data-body]:visible:enabled').evaluateAll(nodes=>
      nodes.map(n=>n.dataset.body).filter(id=>['rx10','p1000','p1100'].includes(id))),[]);
    await body('sony');await lens('macro180');
    assert.match(await p.innerText('#kitStats .kitPace'),/7 张\/秒 · 镜头对焦较慢/);
    await slot('tele');await selected('nikon','z100-400f45');
    await shot('tele');
    await slot('macro');await selected('sony','macro180');
    await fit('#dialog [data-slot],#kitSave,#close');await shot('macro');
    assert.deepEqual(await pair(),initial,'unsaved selections must not change either camera');
    await tap('#kitSave');await field();
    const saved=['nikon','z100-400f45','evf','sony',180];
    assert.deepEqual(await pair(),saved);

    // Discard changes on both tabs, then verify that storage still has the first pair.
    await tap('#kitBtn');await slot('tele');await body('canon');await lens('640');
    await slot('macro');await body('z8');await lens('macro60');await tap('#close');await field();
    assert.deepEqual(await pair(),saved);
    await p.reload({timeout:45000});await field();
    assert.deepEqual(await pair(),saved);

    await require('./find-insect.cjs')(p);
    // Start at a non-default zoom with the telephoto viewfinder raised.
    if(mobile)await tap('#af');else await p.keyboard.down('f');
    await p.waitForFunction(()=>!!hold&&!travel);
    const pace=await p.evaluate(()=>{
      const line=document.querySelector('.fvPace');
      const r=line.getBoundingClientRect();
      const status=$('focusState').getBoundingClientRect(),turned=innerHeight>innerWidth;
      return [line.textContent,line.classList.contains('visible'),turned?r.left>=status.right:r.bottom<=status.top,
        (turned?r.bottom:r.right)<cam.w*.33,CameraKit.drive.fps,CameraKit.macro.drive.fps];
    });
    assert.deepEqual(pace,['6 张/秒 · AF 快速',true,true,true,6,7]);
    const original=await framing();
    if(mobile){await tap('#closer');await tap('#fstop')}
    else{await key('=');await key('i')}
    const raised=await framing();
    assert.notEqual(raised[0],original[0]);assert.notEqual(raised[2],original[2]);
    await fit('#macroOpen');assert.equal(await p.locator('#flyMode').count(),0);await shot('finder');
    if(mobile)await swap(true);
    else{await key('z');await p.keyboard.up('f')}
    await macro(180);await fit('#microTele,#microKit,#microLens,#microShoot');await shot('insect');
    await tap('#microShoot');await p.waitForSelector('#microReceipt');
    assert.deepEqual(await insectPhoto(),['sony',180]);
    if(mobile)await swap(false);else await key('z');
    await field();
    assert.deepEqual(await pair(),saved);
    assert.deepEqual(await framing(),raised,'telephoto view and aperture must survive a round trip');
    assert.equal(await p.evaluate(()=>!!hold),true);

    // Editing from the macro finder must apply in place and leave the telephoto lens alone.
    await swap(true);await macro(180);await tap('#microKit');
    await selected('sony','macro180');
    await body('z8');await lens('macro60');await tap('#kitSave');await macro(60);
    const changed=[...saved.slice(0,3),'z8',60];
    assert.deepEqual(await pair(),changed);
    await swap(false);await field();
    assert.deepEqual(await framing(),raised);
    await p.reload({timeout:45000});await field();
    assert.deepEqual(await pair(),changed);
    await require('./find-insect.cjs')(p);
    await swap(true);await macro(60);
    await p.waitForFunction(()=>MacroAlbum.count===1);
    assert.deepEqual(await insectPhoto(),['sony',180],'changing the kit must not relabel an existing shot');

    // Equip both cameras before mounting any telephoto gear on the initial map.
    const home=new URL(url);home.searchParams.delete('map');
    await p.goto(home.href,{timeout:45000});await p.waitForSelector('#enterSite:enabled');
    await tap('[data-scene="3"]');await tap('#enterSite');await tap('#startGame');await field();
    await require('./find-insect.cjs')(p);await swap(true);await macro(60);
    assert.equal(await p.locator('#microSite').count(),0);
    const ratio=async()=>parseFloat(await p.textContent('#microRatio'));
    const full=await ratio();
    for(const [id,crop] of [['z70',1.5],['om',2]]){
      await tap('#microKit');await body(id);await lens('macro100');
      await slot('tele');await body('nikon');await lens('640');
      await tap('#kitSave');await macro(100);
      assert.deepEqual(await pair(),['nikon','640','evf',id,100]);
      assert.ok((await p.getAttribute('#microLens','title')).includes(100*crop+' mm'));
      assert.ok(Math.abs(full/crop-await ratio())<.011,'sensor crop must preserve framing');
    }
    await swap(false);await field();
    assert.equal(await p.evaluate(()=>cam.place),3,'return to the original field location');
    assert.deepEqual(await pair(),['nikon','640','evf','om',100]);
    assert.equal(await p.evaluate(()=>tele),600);
    await require('./find-insect.cjs')(p);
    await swap(true);await macro(100);
    assert.equal(await p.evaluate(()=>cam.place),3);
    assert.deepEqual(errors,[]);
    console.log('PASS dual kit '+width+' × '+height+' drafts, save, cancel, reload, finder swap and macro capture');
  }finally{await p.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    await check(browser,1280,720,false);
    await check(browser,844,390,true);
    await check(browser,320,568,true);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
