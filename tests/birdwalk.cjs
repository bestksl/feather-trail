// node tests/isolated.cjs tests/birdwalk.cjs
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await p.route('https://walk.test/**',r=>{
      const file=new URL(r.request().url()).pathname;
      return file==='/api/me'?r.fulfill({json:{enabled:false}}):r.fulfill({path:path.join('web',file==='/'?'index.html':file)});
    });
    await p.goto('https://walk.test/?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4&&!dialog.open,null,{timeout:70000});
    const tap=id=>p.tap(id,{timeout:7500});
    await tap('#minimap');
    assert.equal(await p.locator('#walkMap').getByText(/三站|组照/).count(),0);
    await tap('#mapStops');
    assert.equal(await p.locator('.stationList button:not([data-stop])').count(),0);
    await tap('#close');
    await tap('#album');
    const button=await p.locator('#albumWalk').boundingBox();
    assert.ok(button&&button.y>=0&&button.y+button.height<=390);
    await tap('#albumWalk');
    const aligned=()=>p.evaluate(()=>document.querySelector('.walkStops').getBoundingClientRect().bottom<=
      document.getElementById('rerollWalk').getBoundingClientRect().top);
    assert.ok(await aligned(),'route actions must not obscure the last station');
    const original=await p.textContent('#panelMeta');
    await tap('#rerollWalk');assert.notEqual(await p.textContent('#panelMeta'),original);
    const stops=await p.locator('[data-walk] strong').allTextContents();
    assert.equal(new Set(stops).size,3);
    const idx=await p.evaluate(names=>names.findIndex(name=>{
      const s=Shushan.stations.find(t=>t.name===name);
      return Math.hypot(cam.x-s.x,cam.z-s.z)>2;
    }),stops);
    await tap('[data-walk="'+idx+'"]');
    assert.deepEqual(await p.evaluate(()=>[Waypoint.goal?.name,!!FieldDrive.trip,FieldMap.visible]),[stops[idx],false,true]);
    await tap('#mapClose');await tap('#album');await tap('#albumWalk');await tap('#close');
    const results=await p.evaluate(async names=>{
      const move=name=>spawnPhotoView(Shushan.stations.find(s=>s.name===name));
      move(names[0]);
      const out=[await scenePhoto(performance.now(),false),BirdWalk.label()];
      const stale=BirdWalk.frame();
      BirdWalk.record(stale,{place:cam.place,id:'repeat',bird:null});out.push(BirdWalk.label());
      for(const name of names.slice(1)){
        move(name);BirdWalk.record(BirdWalk.frame(),{place:cam.place,id:name,bird:null});
      }
      out.push(BirdWalk.label());
      BirdWalk.record(BirdWalk.frame(),{place:cam.place,id:'bird',bird:0});
      out.push(BirdWalk.label());
      BirdWalk.open();
      out.push(dialog.querySelectorAll('.walkStops img').length);
      BirdWalk.reset();BirdWalk.record(stale,{place:cam.place,id:'stale',bird:1});
      out.push(BirdWalk.label(),!!Waypoint.goal);
      return out;
    },stops);
    assert.deepEqual(results,[true,'三站组照 · 1/3','三站组照 · 1/3','寻羽 · 补拍鸟','回看三站',1,'三站组照',false]);
    const changed=await p.evaluate(async()=>{
      if(dialog.open)dialog.close();
      const before=Shushan.perches();
      await locationChange(4);
      const after=Shushan.perches();
      return before!==after&&after.length>0&&after.some((p,i)=>p.style!==before[i]?.style);
    });
    assert.ok(changed,'fresh same-season outing should rebuild branches');
    assert.deepEqual(errors,[]);
    console.log('Passed mobile route choice, manual waypoint, landscape save, duplicates, bird credit and stale writes.',stops);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
