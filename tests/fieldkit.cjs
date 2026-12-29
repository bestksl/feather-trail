// python3 tests/loopback.py tests/fieldkit.cjs
// node tests/fieldkit.cjs file:///absolute/path/to/旷野之翼.html
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
url.searchParams.set('map','woods');
const offline=url.protocol==='file:';
assert.ok(offline||url.protocol==='http:'&&url.hostname==='127.0.0.1');
const catalogs=Object.fromEntries(['canon','nikon','sony','om'].map(id=>[id,require('../art/'+id+'.json')]));
// Fixed-lens cameras are specified here in 35 mm equivalents.
const fixed={p1000:[24,3000],p1100:[24,3000],rx10:[24,600]};
const mounts={canon:'canon',r1:'canon',r7:'canon',r10:'canon',r6ii:'canon',r8:'canon',
  nikon:'nikon',z8:'nikon',z70:'nikon',sony:'sony',a1:'sony',a7v:'sony',a9iii:'sony',om:'om'};
const bodyIds=[...Object.keys(mounts),...Object.keys(fixed)].sort();
const compatible=id=>catalogs[mounts[id]].filter(l=>l.max*Math.max(mounts[id]==='nikon'?1.5:1,l.crop)>=200).map(l=>{
  const crop=Math.max(id==='z70'?1.5:id==='r7'||id==='r10'?1.6:1,l.crop);
  return {id:l.id,near:Math.round(l.min*crop),far:Math.round(l.max*crop)};
}).filter(l=>l.far>=200);

async function check(browser,width,height,mobile){
  const p=await browser.newPage({offline,viewport:{width,height},isMobile:mobile,serviceWorkers:'block',
    deviceScaleFactor:mobile?2:1,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  const tap=selector=>mobile?p.tap(selector):p.click(selector);
  const shot=async name=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,name+width+'.jpg'),quality:94,scale:'css'});
  };
  await p.addInitScript(()=>{
    let seed=10871;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  });
  const loaded=()=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&group.length>0&&$('gear').naturalWidth>0);
  const current=()=>p.evaluate(()=>[CameraKit.body.id,CameraKit.optic.id,CameraKit.mode,tele]);
  const body=id=>tap('[data-body="'+id+'"]');
  const lens=id=>tap('[data-optic="'+id+'"]');
  const options=()=>p.locator('#dialog [data-optic]:visible').evaluateAll(a=>a.map(n=>n.dataset.optic).sort());
  const close=async button=>{await tap(button);await p.waitForFunction(()=>!dialog.open)};
  const raise=async()=>{
    if(mobile)await tap('#af');else await p.keyboard.down('f');
    await p.waitForFunction(()=>!!hold&&!travel);
  };
  const lower=async()=>{
    if(mobile)await tap('#af');else await p.keyboard.up('f');
    await p.waitForFunction(()=>!hold&&!travel);
  };
  async function inspectMenu(){
    if(mobile)await tap('#kitBtn');else await p.keyboard.press('k');
    const list=await p.locator('#dialog [data-body]').evaluateAll(a=>a.map(b=>b.dataset.body).sort());
    assert.deepEqual(list,bodyIds);
    const registry=await p.evaluate(()=>Object.fromEntries(CameraKit.bodies.map(b=>[b.id,
      CameraKit.lenses(b).map(({id,near,far})=>({id,near,far}))
    ])));
    const missingArt=await p.evaluate(()=>{
      const keys=CameraKit.bodies.flatMap(b=>CameraKit.lenses(b).map(l=>Shelf.asset(b,l)));
      return [...new Set(keys)].filter(k=>!(window.XUNYU_ASSETS?.[k]||window.XY_FILES?.rev[k+'.webp']));
    });
    assert.deepEqual(missingArt,[],'missing hand-held camera art');
    const byId=(a,b)=>a.id.localeCompare(b.id);
    for(const id of bodyIds){
      await body(id);
      const actual=await options();
      assert.equal(await p.isDisabled('#lensSearch'),!!fixed[id],id+' search availability');
      if(mounts[id]){
        assert.deepEqual(registry[id].sort(byId),compatible(id).sort(byId),id+' mount and crop');
      }else{
        assert.equal(registry[id].length,1,id+' has exactly one built-in lens');
        assert.deepEqual([registry[id][0].near,registry[id][0].far],fixed[id],id+' equivalent zoom');
      }
      assert.deepEqual(actual,registry[id].map(l=>l.id).sort(),id+' visible options');
      const overflow=await p.evaluate(()=>['dialog','panel'].filter(id=>{
        const n=document.getElementById(id);
        return n.scrollWidth>n.clientWidth+2||n.scrollHeight>n.clientHeight+2;
      }));
      assert.deepEqual(overflow,[],id+' outer dialog must fit '+width+'x'+height);
    }
    // A formerly accepted Nikon-only optic must disappear on Sony and Canon.
    await body('nikon');await lens('863');await body('sony');
    assert.ok(!(await options()).includes('863'));
    await body('canon');
    assert.ok(!(await options()).some(id=>id==='663'||id==='863'));
    await p.fill('#lensSearch','200-800');
    assert.deepEqual(await options(),['zoom']);
    await p.fill('#lensSearch','no-such-lens');
    assert.deepEqual(await options(),[]);
    await p.fill('#lensSearch','');
    assert.equal((await options()).length,compatible('canon').length);
    await body('om');await lens('m3004');await tap('[data-sight=dot]');
    assert.ok(await p.locator('#kitModel').isVisible());
    assert.equal(await p.getAttribute('[data-sight=dot]','aria-pressed'),'true');
    await shot('kit');
    await close('#close');
    assert.deepEqual(await current(),['z8','863','evf',800],'cancel must discard the draft');
  }

  async function choose(id,optic,mode){
    await tap('#kitBtn');await body(id);
    if(optic)await lens(optic);
    await tap('[data-sight='+mode+']');
    await close('#kitSave');
    await p.waitForFunction(()=>$('gear').complete&&$('gear').naturalWidth>0);
    const [actualId,selected,actualMode]=await current();
    assert.equal(actualId,id);
    assert.equal(await p.getAttribute('#gear','data-brand'),id);
    assert.equal(await p.evaluate(()=>Number(getComputedStyle($('shoe')).opacity)),mode==='dot'?1:0);
    assert.equal(selected,optic||'fixed');
    assert.equal(actualMode,mode);
    if(fixed[id])assert.deepEqual(await p.evaluate(()=>[CameraKit.optic.near,CameraKit.optic.far]),fixed[id]);
    assert.equal(await p.getAttribute('#camera','data-finder'),mode);
  }

  async function finder(mode){
    assert.equal(await p.locator('.fvCup').isVisible(),mode==='evf');
    assert.equal(await p.locator('.fvDot').isVisible(),mode==='dot');
    if(mode==='evf'){
      assert.equal(await p.evaluate(()=>cam.mm),await p.evaluate(()=>tele));
    }else{
      const [preview,target,wide,fraction,offset]=await p.evaluate(()=>{
        const dot=document.querySelector('.fvDot').getBoundingClientRect();
        const box=$('camera').getBoundingClientRect();
        const gate=document.querySelector('.fvGate');
        return [cam.mm,tele,World.wide,+getComputedStyle(gate).getPropertyValue('--fv-ratio'),
          Math.hypot(dot.left+dot.width/2-box.left-box.width/2,dot.top+dot.height/2-box.top-box.height/2)];
      });
      assert.equal(preview,Math.min(target,wide*1.22),'dot sight field of view');
      assert.ok(Math.abs(preview/target-fraction)<.001,'dot gate must match saved framing');
      assert.ok(offset<2,'red dot is not centered on screen');
    }
  }

  async function zoomRange(min,max){
    const range=await p.evaluate(()=>{
      const slider=$('zoomSlider');
      return [+slider.min,+slider.max,slider.disabled];
    });
    assert.deepEqual(range,[min,max,false]);
    await p.evaluate(()=>setZoom(-1));
    if(mobile)await tap('#closer');else await p.keyboard.press('=');
    assert.ok(await p.evaluate(()=>tele)>min,'zoom control should increase focal length');
    const ends=await p.evaluate(()=>{
      setZoom(-1);const lo=[tele,+$('zoomSlider').value];
      setZoom(10000);return [...lo,tele,+$('zoomSlider').value];
    });
    assert.deepEqual(ends,[min,min,max,max]);
    assert.match(await p.textContent('#mm'),new RegExp('^'+max+'\\s*mm'));
  }

  // Align the camera at a perched bird's eye. The game performs AF and exposure.
  async function capture(mode){
    await choose('nikon','640',mode);
    await shot('rig');
    await raise();
    await finder(mode);
    assert.deepEqual(await p.evaluate(()=>[tele,$('zoomSlider').disabled,$('fstop').textContent]),[600,true,'F4']);
    if(mobile)await p.evaluate(()=>setZoom(420));
    else{await p.mouse.wheel(0,197);await p.keyboard.press('-')}
    assert.equal(await p.evaluate(()=>tele),600,'prime zoom changed');
    const id=await p.evaluate(()=>{
      // Read the actual projection when JPEG pixels are copied, independently of EXIF labels.
      const snapshot=World.snapshot;
      World.snapshot=function(...args){
        window.exposure=[cam.mm,World.scale()];
        return snapshot.apply(this,args);
      };
      Object.assign(cam,{z:13.75,x:.3,pitch:0,yaw:0});
      group=World.flock(clock);
      const o=group.filter(b=>!b.flight&&!b.guest&&b.depth>4).sort((a,b)=>Math.abs(a.x)-Math.abs(b.x))[0];
      if(!o)throw Error('No forward perch available');
      for(let i=0;i<5;i++){
        group=World.flock(clock);
        const b=group.find(b=>b.id===o.id);
        [cam.yaw,cam.pitch]=World.point(b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]);
      }
      return o.id;
    });
    await p.waitForFunction(id=>lock===id,id);
    await shot('prime');
    if(mobile)await tap('#shutter');else await p.keyboard.press('Space');
    await p.waitForFunction(()=>photos.length===1&&!shooting);
    assert.deepEqual(await p.evaluate(()=>{
      const photo=photos[0];
      return [photo.body,photo.optic,photo.mm,photo.fstop,photo.bird,photo.src.startsWith('data:image/jpeg;base64,')];
    }),['nikon','640',600,'F4',id,true]);
    // The EVF includes peripheral vision outside the saved frame. The dot
    // sight also uses a shorter preview focal length. Account for both.
    const [exposureMM,rendered,live]=await p.evaluate(()=>[...window.exposure,World.scale()*tele/(cam.mm*cam.frame)]);
    assert.equal(exposureMM,600,'saved the finder view instead of the telephoto frame');
    assert.ok(Math.abs(rendered/live-1)<.001,'JPEG projection does not match telephoto framing');
    await finder(mode);
    await lower();
    await p.reload();await loaded();
    assert.deepEqual(await current(),['nikon','640',mode,600]);
    await tap('#album');await tap('[data-shot="0"]');
    const caption=await p.textContent('.photo div');
    assert.match(caption,/Nikon Z9.*NIKKOR Z 600mm.*600\s*mm.*F4/i);
    assert.equal(caption.includes('红点'),mode==='dot');
    await close('#close');
  }

  try{
    await p.goto(url.href);await loaded();await shot('start');
    assert.deepEqual(await current(),['z8','863','evf',800]);
    await inspectMenu();
    await capture(mobile?'dot':'evf');
    for(const [brand,code,mode,min,max] of [
      ['canon','zoom','evf',200,800],
      ['canon','rfs55210f571','evf',88,336],
      ['z70','zoom','evf',270,900],
      ['om','zoom','evf',300,800],
      ['sony','zoom','evf',200,600],
      ['rx10',null,'evf',24,600],
      ['p1000',null,'dot',24,3000],
      ['p1100',null,'evf',24,3000]
    ]){
      await choose(brand,code,mode);await raise();
      await zoomRange(min,max);
      await finder(mode);
      if(max===3000)await shot(brand);
      await lower();
    }
    for(const [id,kind,expected,mode] of [
      ['p1000','flight',380,'dot'],['canon','habitat',140,'evf'],['nikon','detail',600,'evf']
    ]){
      await tap('#kitBtn');await body(id);
      await tap('[data-preset='+kind+']');
      assert.match(await p.innerText('#kitSave'),new RegExp(expected+' mm'));
      if(kind==='habitat')await shot('habitat-kit');
      await close('#kitSave');
      assert.deepEqual(await p.evaluate(()=>[CameraKit.body.id,tele,CameraKit.mode,Pursuit.flying]),[id,expected,mode,false]);
      if(kind==='habitat')assert.equal(await p.evaluate(()=>CameraKit.aperture(tele)),8);
    }
    // Import an old in-game preference that paired Sony with a Nikon lens.
    await p.evaluate(()=>{store.set('body','sony');store.set('optic','863')});
    await p.reload();await loaded();
    const [brand,code]=await current();
    assert.equal(brand,'sony');
    assert.equal(code,'sel400800g','stale 863 should map to the native 400–800mm');
    assert.equal(await p.evaluate(()=>tele),800,'stale 863 should preserve reach');
    assert.deepEqual(await p.evaluate(()=>[photos.length,photos[0].body,photos[0].optic]),[1,'nikon','640']);
    await tap('#book');assert.ok(await p.locator('.birdCard').count()<=15);
    assert.equal(await p.textContent('#resultCount'),'共 420 种');await shot('guide');
    await p.fill('#findBird','016');await tap('[data-id="15"]');await tap('#follow');
    await p.waitForFunction(()=>ready&&cam.place===2&&target===15&&group.some(b=>b.id===15));
    await tap('#task');
    assert.equal(await p.locator('.birdCard').evaluateAll(a=>a.filter(b=>+b.dataset.id<30).length),9);
    await tap('[data-id="17"]');await p.waitForTimeout(170);
    assert.equal(await p.evaluate(()=>target===17&&!$('toast').hidden),true);
    assert.deepEqual(errors,[]);
    console.log(width,height,bodyIds.length,'bodies, native mounts, EVF, dot sight, crop, 3000 mm, capture, reload and guide passed');
  }finally{
    await p.goto('about:blank');
    await p.context().close();
  }
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  try{
    await check(browser,1366,768,false);
    await check(browser,844,390,true);
    await check(browser,320,568,true);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
