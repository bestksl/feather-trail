// TEST_URL=http://127.0.0.1:60786/ node tests/isolated.cjs tests/macro-field-lens.cjs
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=new URL(process.env.TEST_URL||'http://127.0.0.1:60778/');
assert.equal(url.hostname,'127.0.0.1');
url.search='?map=autumn';
async function check(browser,width,height,mobile,mm){
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:mobile?2:1,
    hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/CONTEXT_LOST|GL_INVALID|Shader Error/.test(m.text()))errors.push(m.text().slice(0,150))});
  const tap=s=>mobile?p.tap(s):p.click(s);
  const capture=async q=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:process.env.XY_CAPTURE+'/autumn-'+width+'-'+mm+'-'+q+'.jpg',quality:96,scale:'css'});
  };
  p.setDefaultTimeout(11000);
  try{
    await p.addInitScript(mm=>localStorage.setItem('xy:macroMM',String(mm)),mm);
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&cam.place===3&&FieldInsects.current?.bug);
    const kit=()=>p.evaluate(()=>[tele,CameraKit.body.id,CameraKit.optic.id,CameraKit.mode,cam.x,cam.z]);
    const original=await kit();
    await tap('#macroOpen');await tap('[data-loadout=macro]');
    await p.waitForFunction(()=>!KitSwap.busy&&FieldInsects.searching&&!$('macroCue').hidden);
    await capture('walk');
    assert.equal((await kit())[0],mm);
    assert.equal(await p.evaluate(()=>FieldInsects.target()),false);
    const raise=async()=>{
      if(mobile)await tap('#af');else await p.keyboard.down('f');
      await p.waitForFunction(()=>hold&&!travel);
      assert.equal(await p.evaluate(()=>cam.mm),mm);
      assert.equal(await p.evaluate(()=>CameraKit.mode),'evf');
    };
    const lower=async()=>{
      if(mobile)await tap('#af');else await p.keyboard.up('f');
      await p.waitForFunction(()=>!hold&&!travel);
    };
    await raise();await capture('raised');await lower();
    if(mm===100||mm===60)await raise();
    const pos=await p.evaluate(()=>{
      const pt=FieldInsects.current.bug.root.getWorldPosition(new THREE.Vector3()).project(World.field.camera);
      const u=cam.w*(1+pt.x)/2,v=cam.h*(1-pt.y)/2;
      const [x,y]=turned?[innerWidth-v,u]:[u,v];
      return [x,y,document.elementFromPoint(x,y)?.id,FieldInsects.target(u,v)];
    });
    assert.deepEqual(pos.slice(2),['scene',true],JSON.stringify(pos));
    const initial=await p.evaluate(()=>[photos.length,CameraPower.summary().used]);
    if(mobile)await p.touchscreen.tap(pos[0],pos[1]);else await p.mouse.click(pos[0],pos[1]);
    await p.waitForFunction(()=>Macro.active&&!KitSwap.busy&&$('microAf').classList.contains('locked'));
    assert.deepEqual(await p.evaluate(()=>[photos.length,CameraPower.summary().used]),initial);
    if(!mobile)await p.keyboard.up('f');
    await capture('close');await tap('#microShoot');
    await p.waitForFunction(()=>!$('microReceipt').hidden&&MacroAlbum.count===1);
    assert.deepEqual(await p.evaluate(()=>[photos.length,CameraPower.summary().used]),[initial[0],initial[1]+1]);
    await tap('#microTele');await tap('[data-loadout=tele]');
    await p.waitForFunction(()=>ready&&!Macro.active&&!KitSwap.busy&&!FieldInsects.searching);
    assert.deepEqual(await kit(),original);
    // A prime still takes ordinary environmental bird photos. Reset the
    // view up to the bench after equipping it, then aim with real inputs.
    if(width===844||mm===180){
      await p.keyboard.press('r');
      await tap('#macroOpen');await tap('[data-loadout=macro]');
      await p.waitForFunction(()=>!KitSwap.busy&&FieldInsects.searching);
      await p.keyboard.press('r');await p.waitForTimeout(300);
      const eye=await p.evaluate(()=>{
        for(const b of group.filter(b=>b.visible&&!b.flight).sort((a,b)=>b.sw-a.sw)){
          const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*b.eye[1];
          if(document.elementFromPoint(x,y)===canvas&&World.onBird(b,x,y))return {key:b.key,x,y};
        }
      });
      assert.ok(eye);
      const dev=await p.context().newCDPSession(p);
      const touch=(type,...touchPoints)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints});
      const finger={x:eye.x,y:eye.y,id:1};
      if(mobile)await touch('touchStart',finger);
      else{await p.mouse.move(eye.x,eye.y);await p.mouse.down({button:'right'})}
      await p.waitForFunction(k=>!travel&&hold&&lock===k,eye.key);
      await capture('bird');
      if(mobile){
        const b=await p.locator('#shutter').boundingBox();
        await touch('touchStart',finger,{id:2,x:b.x+b.width/2,y:b.y+b.height/2});
        // Release the shutter finger before waiting for the write queue.
        // Leaving it down starts a continuous burst.
        await touch('touchEnd',finger);
      }else{await p.mouse.down({button:'left'});await p.mouse.up({button:'left'})}
      await p.waitForFunction(()=>!shooting&&photos.length===1);
      if(mobile)await touch('touchEnd');else await p.mouse.up({button:'right'});
      const meta=await p.evaluate(()=>[photos[0].mm,photos[0].optic,photos[0].sight,photos[0].place]);
      assert.deepEqual(meta,[mm,'macro'+mm,'evf',3]);
      console.log('PASS regular bird JPEG',meta);
    }
    if(width===390||mm===60){
      await tap('#macroOpen');await tap('[data-loadout=macro]');
      await p.waitForFunction(()=>!KitSwap.busy&&FieldInsects.searching&&!$('macroCue').hidden);
      const [x,y]=await p.evaluate(()=>{
        const {x,y}=$('macroCue').getBoundingClientRect();return [x,y];
      });
      if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
      await p.waitForFunction(()=>Macro.active&&!KitSwap.busy);
      if(mobile){
        await tap('#microPhotos');await tap('#macroBackup');await tap('#macroClose');
      }
      await tap('#microNext');
      await p.waitForFunction(()=>ready&&!Macro.active&&FieldInsects.searching&&FieldInsects.seeking);
      assert.match(await p.innerText('#toast'),/方|侧/);
      assert.match(await p.innerText('#toast'),/米/);
      assert.equal(await p.evaluate(()=>CameraPower.summary().used),initial[1]+1);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,mm,'mm field, raise, dragonfly, macro album, original kit');
  }catch(e){
    await capture('error');
    console.log(width,height,mm,errors,await p.evaluate(()=>[cam.mm,tele,!!hold,Macro.active,FieldInsects.searching,$('toast').textContent]).catch(()=>null));throw e;
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const entry of [[844,390,true,100],[390,844,true,100],[1280,720,false,60],[1280,720,false,180]])await check(browser,...entry)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
