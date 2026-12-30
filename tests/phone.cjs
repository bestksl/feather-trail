// Touch input only, with a simultaneous two-thumb turn and a real camera capture.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const url=new URL((process.argv[2]?.startsWith('--')?null:process.argv[2])||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href);
url.searchParams.set('map','woods');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try{
  const rotated=process.argv.includes('--portrait');
  const viewport=rotated?{width:390,height:844}:{width:844,height:390};
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport,deviceScaleFactor:2,offline:url.protocol==='file:'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))});
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:points.map(({x,y,id})=>rotated?{x:viewport.width-y,y:x,id}:{x,y,id})});
  const point=async(selector,id=1)=>{
    const box=await p.locator(selector).boundingBox();assert.ok(box,selector);
    const x=box.x+box.width/2,y=box.y+box.height/2;
    return rotated?{x:y,y:viewport.width-x,id}:{x,y,id};
  };
  const swipe=async (x,y,dx,dy)=>{
    await touch('touchStart',{x,y,id:5});
    for(let j=1;j<=4;j++)await touch('touchMove',{x:x+dx*j/4,y:y+dy*j/4,id:5});
    await touch('touchEnd');await p.waitForTimeout(100);
  };
  const lastPackShot=process.argv.includes('--last-shot');
  // This suite drags a zoom ring. The starter NIKKOR 800 mm is a prime.
  await p.addInitScript(()=>{localStorage.setItem('xy:body','canon');localStorage.setItem('xy:optic','zoom')});
  if(lastPackShot){
    // Reproduce the same independent flock through the battery exchange.
    await p.addInitScript(s=>{Math.random=()=>(s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296},10871);
    await p.addInitScript(()=>sessionStorage.setItem('xy:field.pack',JSON.stringify({used:199,second:false})));
  }
  await p.goto(url.href,{timeout:60000,waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:50000});
  p.setDefaultTimeout(8000);
  const checkLens=async()=>{
    await p.waitForFunction(()=>Number(getComputedStyle($('finderHud')).opacity)>.99,null,{timeout:1500});
    const lens=await p.evaluate(()=>{
      const el=$('finderHud'),r=el.querySelector('.fvCup').getBoundingClientRect();
      return {width:r.width,height:r.height,x:r.x+r.width/2,y:r.y+r.height/2,
        vw:innerWidth,vh:innerHeight,opacity:getComputedStyle(el).opacity,shape:getComputedStyle(el.querySelector('.fvCup')).borderRadius,
        dims:[cam.w,cam.h],free:getComputedStyle(el).pointerEvents==='none',
        delay:getComputedStyle(el.querySelector('.fvCup')).transitionDelay};
    });
    assert.equal(lens.delay,'0s','no delayed eyecup zoom after the lens has seated');
    assert.ok(Math.max(lens.width,lens.height)>Math.min(lens.width,lens.height)&&lens.shape!=='0px'&&lens.free);
    assert.ok(Math.abs(lens.width-lens.vw*.6)<1&&Math.abs(lens.height-lens.vh*.6)<1,JSON.stringify(lens));
    assert.ok(Math.abs(lens.x-lens.vw/2)<1&&Math.abs(lens.y-lens.vh/2)<1&&Number(lens.opacity)>.99);
    assert.ok(lens.dims[0]>lens.dims[1]);
  };
  assert.deepEqual(await p.evaluate(()=>[cam.w,cam.h,turned]),[844,390,rotated]);
  if(process.argv.includes('--burst')){
    const counts=await p.evaluate(()=>Shelf.bodies.map(b=>[b.id,Shelf.lenses(b).length]));
    assert.equal(counts.reduce((n,[,count])=>n+count,0),254);
    for(const id of ['r7','r10','r6ii','r8'])assert.deepEqual(counts.find(([k])=>k===id),[id,17]);
    assert.equal(await p.evaluate(()=>Shelf.choose('r7','zoom').optic.far),1280);
    await p.tap('#listen');await p.waitForFunction(()=>CallTrail.label==='停止');
    await p.evaluate(()=>{cam.yaw+=Math.PI});
    await p.waitForFunction(()=>!$('callCue').hidden);
    assert.match(await p.innerText('#callCueText'),/ · \d+ 米$/);
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'track.png'),scale:'css'});
    await p.tap('#listen');await p.waitForFunction(()=>$('callCue').hidden&&CallTrail.label==='听声');
    await p.tap('#af');await p.waitForFunction(()=>hold&&!travel);
    // Observe the same input dispatch, before any timer, frame or pointerup.
    await p.evaluate(()=>{
      window.pressChecks=[];
      const el=$('shutter');
      el.addEventListener('pointerdown',()=>{
        const left=CameraPower.left;
        document.addEventListener('pointerdown',()=>{
          pressChecks.push([left-CameraPower.left,Pursuit.bursting]);
        },{once:true});
      },true);
    });
    await p.tap('#shutter');
    await p.waitForFunction(()=>photos.length===1&&!shooting);
    await p.waitForTimeout(380);
    assert.deepEqual(await p.evaluate(()=>[pressChecks,photos.length,Pursuit.bursting]),[[[1,true]],1,false]);
    await touch('touchStart',await point('#shutter'));
    assert.deepEqual(await p.evaluate(()=>pressChecks[1]),[1,true]);
    await p.waitForFunction(()=>photos.length>=6);
    await touch('touchEnd');await p.waitForFunction(()=>!shooting);
    const n=await p.evaluate(()=>photos.length);
    await p.waitForTimeout(600);
    assert.deepEqual(await p.evaluate(()=>[photos.length,CameraPower.left]),[n,200-n]);
    assert.match(await p.innerText('#packReadout'),new RegExp('余 '+(400-n)+' 张'));
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'held.png'),scale:'css'});
    assert.deepEqual(errors,[]);console.log('PASS sound lock, cancel, RF and held shutter',n);return;
  }
  const from=await p.evaluate(()=>[cam.z,cam.yaw]);
  const left=await point('#stick'),right={x:541,y:181,id:2};
  await touch('touchStart',left);left.y-=36;await touch('touchMove',left);
  await touch('touchStart',left,right);
  for(let i=0;i<6;i++)await touch('touchMove',left,{...right,x:right.x+i*11});
  await p.waitForTimeout(330);await touch('touchEnd');await p.waitForTimeout(230);
  const to=await p.evaluate(()=>[cam.z,cam.yaw,pad.id,hold]);
  assert.ok(to[0]<from[0]-.29&&to[1]>from[1]+.09&&to[2]===null&&!to[3]);
  assert.ok(await p.evaluate(()=>TrailGS.active&&TrailGS.quality==='high'));
  await p.tap('#help');await p.tap('#trees');assert.equal(await p.evaluate(()=>TrailGS.quality),'low');
  await p.tap('#trees');assert.equal(await p.evaluate(()=>TrailGS.quality),'high');
  await p.tap('#home');await p.waitForTimeout(180);
  // Generate a complete visit, including the local flock's perch reservations.
  // Resetting just Wildlife can put two birds on the same branch mid-swipe.
  // Both automatic cases require the same stationary target. A redstart
  // can finish a hunting flight on another branch during the exchange.
  const auto=lastPackShot||process.argv.includes('--auto');
  const id=await p.evaluate(kingfisher=>{
    let seed=808;
    const random=Math.random;
    try{
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      // The first resident stays long enough to switch kits and batteries.
      // Other individuals can leave mid-swipe or share a species ID.
      for(let i=0;i<60;i++){
        clock=0;World.center(cam.place);
        group=World.flock(clock);
        const first=Wildlife.ids()[0];
        const b=group.find(b=>(!kingfisher||b.id===0)&&b.key===first&&b.id===first&&b.visible&&
          Math.abs(b.x)<1&&b.z>0&&b.mode==='rest'&&World.eyeVisible(b,group));
        if(b)return b.id;
      }
    }finally{Math.random=random}
  },auto);
  assert.ok(Number.isInteger(id),'Expected a visible bird on the woodland approach');
  if(auto)assert.equal(id,0,'zero is a valid focus key');
  // Follow the visible perch with right thumb swipes only.
  async function follow(gain){
    for(let j=0;j<4;j++){
      const [x,y]=await p.evaluate(id=>{
        const b=group.find(o=>o.key===id);
        if(!b?.eye)throw Error('Lost the test perch '+id+' at '+clock+
          ', visible keys '+group.filter(o=>o.visible).map(o=>o.key));
        return [b.left+b.eye[0]*b.sw-cam.w/2,b.sy+b.eye[1]*b.sh-cam.h/2];
      },id);
      if(Math.hypot(x,y)<3.5)break;
      await swipe(540,175,Math.max(-141,Math.min(114,x/gain)),Math.max(-86,Math.min(84,y/gain)));
    }
  }
  assert.equal(await p.getAttribute('#autoShot','aria-pressed'),'false');
  if(auto){
    await p.tap('#autoShot');
    await p.tap('#macroOpen');
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'equipment.jpg'),quality:94,scale:'css'});
    await p.tap('[data-loadout=thermal]');
    await p.waitForFunction(()=>cam.thermal&&!KitSwap.busy);
    await p.waitForTimeout(300);
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'spot.jpg'),quality:94,scale:'css'});
  }
  await follow(1.25);
  assert.equal(await p.evaluate(()=>photos.length),0);
  await p.tap('#af');await p.waitForFunction(()=>hold?.type==='button'&&!travel);
  if(auto)assert.ok(await p.evaluate(()=>!cam.thermal&&AutoShot.active));
  await checkLens();await follow(.84);await p.waitForFunction(id=>lock===id,id,{timeout:3200});
  if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'lens.jpg'),quality:94,scale:'css'});
  if(lastPackShot){
    await p.waitForFunction(()=>!shooting&&photos.length===1&&!CameraPower.left);
    await p.waitForTimeout(800);
    assert.ok(await p.evaluate(()=>!AutoShot.active&&photos.length===1&&CameraPower.summary().card===200));
    assert.ok(await p.isDisabled('#shutter'));
    await p.keyboard.press('Space');await p.waitForTimeout(400);
    assert.equal(await p.evaluate(()=>photos.length),1);
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'change.jpg'),quality:94,scale:'css'});
    await p.tap('#swapBattery');
    await p.waitForFunction(()=>CameraPower.left===200&&!$('shutter').disabled);
    await follow(.84);await p.waitForFunction(id=>lock===id,id);
    await p.tap('#shutter');await p.waitForFunction(()=>photos.length===2);
    assert.equal(await p.evaluate(()=>CameraPower.left),199);
    assert.deepEqual(await p.evaluate(()=>photos.map(photo=>photo.bird)),[id,id]);
    await p.tap('#macroOpen');
    assert.match(await p.innerText('#kitInventory'),/199 张/);
    if(process.env.XY_CAPTURE){
      await p.waitForTimeout(450);
      await p.screenshot({path:path.join(process.env.XY_CAPTURE,'second.jpg'),quality:94,scale:'css'});
    }
    assert.deepEqual(errors,[]);
    console.log('PASS 200th photo stops burst, manual exchange and 201st photo');
    return;
  }
  if(auto){
    await p.waitForFunction(()=>photos.length===3);
    await p.waitForTimeout(650);
    assert.deepEqual(await p.evaluate(()=>photos.map(o=>o.bird)),[id,id,id]);
    assert.ok(await p.evaluate(()=>photos[0].series&&photos.every(o=>o.series===photos[0].series&&o.trigger==='auto')),
      'one automatic lock should produce one album series');
    assert.equal(await p.textContent('#autoShot span'),'自动 · 197');
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'auto.jpg'),quality:94,scale:'css'});
  }
  const shutterLabel=()=>p.evaluate(()=>getComputedStyle($('shutter').querySelector('span'),'::after').content);
  if(auto){
    assert.match(await shutterLabel(),/移镜/);
    assert.match(await p.getAttribute('#shutter','aria-label'),/移镜/);
    await p.tap('#shutter');await p.waitForTimeout(450);
    assert.equal(await p.evaluate(()=>photos.length),3,'move button tapped without firing');
    assert.equal(await p.textContent('#autoShot span'),'自动 · 197');
    await p.tap('#autoShot');
    assert.equal(await p.getAttribute('#autoShot','aria-pressed'),'false');
    assert.match(await shutterLabel(),/拍摄/);
    assert.equal(await p.textContent('#autoShot span'),'自动拍摄');
  }
  const total=auto?4:1;
  await p.tap('#shutter');await p.waitForFunction(n=>photos.length===n,total);
  if(auto)assert.ok(await p.evaluate(()=>photos[0].trigger==='manual'&&photos[0].series!==photos[1].series));
  const shot=await p.evaluate(()=>[photos[0].bird,photos[0].src.length,photos[0].score]);
  assert.equal(shot[0],id);assert.ok(shot[1]>20000);console.log('Two-thumb walk, pan, AF, shutter, JPEG',shot);
  const sensor=await p.evaluate(async()=>{
    const img=new Image();img.src=photos[0].src;await img.decode();
    const c=document.createElement('canvas');c.width=160;c.height=80;
    const g=c.getContext('2d');g.drawImage(img,0,0,160,80);
    const sides=[0,145].map(x=>{
      const rect=g.getImageData(x,0,15,80).data;
      let sum=0;
      for(let j=0;j<rect.length;j+=4)sum+=rect[j]+rect[j+1]+rect[j+2];
      return Math.round(sum/(15*80*3));
    });
    return [img.width/img.height,...sides];
  });
  assert.ok(Math.abs(sensor[0]-844/390)<.01&&sensor[1]>18&&sensor[2]>18,'unmasked JPEG expected');
  const zoom=await point('#zoomSlider');
  // Narrow EVF gutters place the +/- buttons only 19px from the
  // slider midpoint. Start on the rail, not on a neighbouring button.
  const box=await p.locator('#zoomSlider').boundingBox();
  const span=rotated?box.height:box.width;
  assert.ok(span>=20);
  await swipe(zoom.x-span*.25,zoom.y,span*.6,0);assert.ok(await p.evaluate(()=>cam.mm>660));
  await swipe(zoom.x+span*.25,zoom.y,-span*.6,0);assert.ok(await p.evaluate(()=>cam.mm<360));
  const mm=()=>p.evaluate(()=>cam.mm);
  const start=await mm();
  const fingers=radius=>[{x:422-radius,y:175,id:5},{x:422+radius,y:175,id:6}];
  await touch('touchStart',...fingers(50));
  for(const r of [60,70,85,100])await touch('touchMove',...fingers(r));
  await p.waitForFunction(start=>cam.mm>start*1.9,start);
  for(const r of [85,70,60,50])await touch('touchMove',...fingers(r));
  await touch('touchEnd');await p.waitForTimeout(100);
  assert.ok(Math.abs(await mm()-start)<6,'two-finger pinch reversed');
  await p.tap('#third');assert.equal(await p.evaluate(()=>cam.focusThird),-1);
  await p.tap('#third');assert.equal(await p.evaluate(()=>cam.focusThird),1);
  await p.tap('#third');assert.equal(await p.evaluate(()=>cam.focusThird),0);
  const fstop=await p.textContent('#fstop');await p.tap('#fstop');
  assert.notEqual(await p.textContent('#fstop'),fstop);
  await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
  await p.waitForFunction(()=>getComputedStyle($('finderHud')).visibility==='hidden');
  if(auto){
    await p.tap('#autoShot');
    assert.equal(await p.textContent('#autoShot span'),'自动 · 196','resume after a manual shot');
    await p.tap('#autoShot');
  }
  await p.tap('#album');
  assert.equal(await p.locator('.gallery button').count(),auto?2:1);
  if(auto){
    const batch=p.locator('.gallery button').filter({hasText:'连拍 3 张'});
    assert.equal(await batch.count(),1);
    assert.match(await batch.textContent(),/翠鸟/);
    await batch.tap();assert.equal(await p.locator('.gallery button').count(),3);
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'touch-series.jpg'),quality:94,scale:'css'});
  }
  await p.tap('#close');
  const aim=await p.evaluate(()=>{
    const b=group.find(b=>b.visible&&b.z>0&&Math.abs(b.x)<1);
    return b?[b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh]:[422,195];
  });
  await touch('touchStart',{x:aim[0],y:aim[1],id:4});
  await p.waitForFunction(()=>hold?.type==='touch'&&!travel);
  await checkLens();await touch('touchCancel');
  await p.waitForFunction(()=>!hold&&!travel);
  await p.tap('#af');await p.waitForFunction(()=>!!hold&&!travel);
  if(auto){
    await p.tap('#autoShot');
    const pad=await point('#stick'),pan=await point('#shutter',2);
    const view=()=>p.evaluate(()=>[cam.yaw,cam.pitch,cam.z]);
    const initial=await view();
    await touch('touchStart',pad);pad.y-=32;await touch('touchMove',pad);
    await touch('touchStart',pad,pan);
    for(let i=1;i<=5;i++)await touch('touchMove',pad,{...pan,x:pan.x-18*i,y:pan.y-8*i});
    await p.waitForTimeout(280);
    const moved=await view();
    assert.ok(moved[0]<initial[0]&&moved[1]>initial[1]&&moved[2]<initial[2],JSON.stringify({initial,moved}));
    await touch('touchEnd');await p.waitForTimeout(150);
    assert.ok(await p.evaluate(()=>!shutterGrip&&pad.id===null&&!!hold));
    await touch('touchStart',pan);await touch('touchCancel');
    assert.ok(await p.evaluate(()=>!shutterGrip&&!!hold));
    await p.tap('#autoShot');
    assert.match(await shutterLabel(),/拍摄|连拍/);
    console.log('PASS move-only tap, manual restore, simultaneous stick + pan, drag outside and cancel');
  }
  // Restore a resizable test window before emulating a physical rotation.
  if(await p.evaluate(()=>!!document.fullscreenElement)){
    await p.evaluate(()=>document.exitFullscreen());
    await p.waitForFunction(()=>!document.fullscreenElement&&hold?.type==='button');
  }
  await p.setViewportSize(rotated?{width:844,height:390}:{width:390,height:844});
  await p.waitForTimeout(460);
  assert.ok(await p.evaluate(()=>hold?.type==='button'&&cam.w===844&&cam.h===390&&pad.id===null));
  await checkLens();await p.tap('#af');
  for(const [width,height] of [[320,568],[390,844],[667,375],[915,412],[768,1024]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(225);
    const visible=await p.evaluate(()=>['stick','af','jump','crouch','album','kitBtn','autoShot','task','place','help'].every(id=>{
      const el=$(id),r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(x,y));
    }));
    assert.ok(visible,'hit targets at '+width);
    await p.tap('#af');await p.waitForFunction(()=>!!hold&&!travel);
    await p.waitForTimeout(90);await checkLens();
    await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'phone'+width+'.jpg'),quality:88});
  }
  assert.deepEqual(errors,[]);console.log('Zoom rail, pinch, thirds, aperture, JPEG edges, album, hold, EVF and screen rotations passed');await p.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
