// Exercise the real picker, a fresh profile, and a backup of a real photograph.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
url.search='?season=summer&spot=ring';
const capture=process.env.XY_CAPTURE;
async function test(browser,width,height,save){
  const touch=width!==1366;
  const ctx=await browser.newContext({isMobile:touch,hasTouch:touch,viewport:{width,height},
    serviceWorkers:'block',acceptDownloads:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();
  const errors=[],requests=[];
  p.setDefaultTimeout(14500);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack||e.message)});
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await p.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()==='GET'&&u.origin===url.origin){
      requests.push(u.pathname);return route.continue();
    }
    errors.push(req.method()+' '+u.origin);return route.abort();
  });
  const click=s=>touch?p.tap(s):p.click(s);
  const shot=async name=>{
    if(!capture)return;
    await p.waitForFunction(()=>[...document.querySelectorAll('dialog[open] img')].every(i=>i.complete&&i.naturalWidth));
    await p.waitForTimeout(250);
    await p.screenshot({path:path.join(capture,'guide-'+width+'-'+name+'.jpg'),quality:92});
  };
  const checkLayout=async()=>{
    const problems=await p.evaluate(()=>['.guideTools','#panel','.guideFoot','#guideScroll'].filter(sel=>{
      const n=document.querySelector(sel);return n.scrollWidth>n.clientWidth+2;
    }));
    assert.deepEqual(problems,[]);
  };
  try{
    await p.goto(url.href);
    await p.waitForFunction(()=>$('homeGuide').disabled===false);
    await shot('home');
    assert.equal(await p.textContent('#homeCount'),'0 / 420');
    await click('#homeGuide');
    await p.waitForFunction(()=>[...document.querySelectorAll('#guideGrid img')].every(i=>i.complete&&i.naturalWidth));
    await shot('start');
    await checkLayout();
    const size=touch?8:15;
    assert.equal(await p.locator('.birdCard.unseen').count(),size);
    assert.ok(new Set(requests.filter(k=>/\/\d+\.webp$/.test(k))).size<=size);
    assert.match(await p.locator('.birdCard img').first().evaluate(i=>getComputedStyle(i).filter),/grayscale/);
    await click('[data-state=new]');await checkLayout();
    assert.equal(await p.textContent('#resultCount'),'共 60 种');
    await click('[data-id="360"]');
    assert.match(await p.textContent('#dialog'),/黑鹳/);
    await click('#back');await click('[data-state=all]');
    await click('#guideNext');await click('#guidePrev');
    // One region, independent start points. A kingfisher belongs to both
    // areas but the totals and filters count each permanent species ID once.
    const combined={label:'大蜀山·北雁湖'};
    await p.selectOption('#guideSite',combined);
    const union=await p.evaluate(()=>new Set([4,5,8].flatMap(i=>localBirds(i).map(b=>b.id))).size);
    assert.equal(await p.textContent('#resultCount'),'共 '+union+' 种');
    assert.equal(await p.textContent('#panelMeta'),'0 / '+union+' 种已拍');
    await checkLayout();await shot('combined');
    assert.ok(await p.locator('#guideScroll').evaluate(el=>el.scrollHeight<=el.clientHeight+1),'combined guide must fit both rows');
    for(const [id,site] of [[0,'大蜀山'],[6,'北雁湖'],[27,'大蜀山夜观']]){
      await p.fill('#findBird',String(id+1));
      await click('[data-id="'+id+'"]');
      assert.ok((await p.innerText('#panelMeta')).startsWith(site));
      await click('#back');
      assert.equal(await p.innerText('#guideSite option:checked'),combined.label);
    }
    await p.fill('#findBird','');
    await p.selectOption('#guideRank','3');await p.selectOption('#guideSite','3');
    assert.ok(await p.locator('[data-id="31"]').count()===1);
    await p.selectOption('#guideRank','-1');await p.selectOption('#guideSite','-1');
    await p.fill('#findBird','360');await click('[data-id="359"]');
    await shot('detail');
    await click('#back');assert.equal(await p.inputValue('#findBird'),'360');
    await p.fill('#findBird','');
    if(save){
      await click('#manageSave');
      const load=async data=>p.setInputFiles('#backupInput',{name:'寻羽.json',mimeType:'application/json',buffer:data});
      await load(Buffer.from('{"format":false}'));
      await p.waitForFunction(()=>$('saveStatus').textContent.includes('备份内容'));
      assert.equal(await p.locator('#confirmRestore').count(),0);
      await load(save);
      await p.waitForSelector('#confirmRestore');await shot('preview');
      assert.equal(await p.evaluate(()=>anyCount()),0);
      await click('#cancelRestore');await load(save);await click('#confirmRestore');
      await click('#openRestored');await click('[data-state=lit]');
      const prev=JSON.parse(save.toString()).photos[0];
      // Only thumbnails are resident after restore. Read back the full file
      // through the same lazy path as the guide detail view.
      assert.deepEqual(await p.evaluate(async src=>[anyCount(),photos.length,journal[18].score,
        (await db.original(photos[0].id)).src===src,mountainRecords.has(18)],prev.src),[1,1,prev.score,true,true]);
      await p.selectOption('#guideSite',combined);
      assert.equal(await p.textContent('#panelMeta'),'1 / '+union+' 种已拍');
      assert.equal(await p.textContent('#resultCount'),'共 1 种');
      await p.reload();await p.waitForFunction(()=>$('homeCount').textContent==='1 / 420');
      await click('#homeGuide');await click('[data-state=lit]');await click('[data-id="18"]');
      await shot('restored');await click('#follow');
      await p.waitForFunction(()=>ready&&target===18&&cam.place===4);
      await click('#af');await p.waitForFunction(()=>hold&&!travel);
      await shot('fly');await click('#af');
      await p.waitForFunction(()=>!hold&&!travel);await click('#place');await click('#homeGuide');
      await p.fill('#findBird','棉凫');await click('[data-id="30"]');await click('#follow');
      await p.waitForFunction(()=>cam.place===2&&ready&&target===30);
      await p.waitForFunction(()=>Wildlife.ids().some(i=>i>=30));
    }else{
      await p.fill('#findBird','Pitta nympha');await click('[data-id="18"]');await click('#follow');
      await p.waitForFunction(()=>ready&&target===18&&cam.place===4);
      assert.ok(await p.evaluate(()=>Math.hypot(cam.x-Shushan.stations[0].x,cam.z-Shushan.stations[0].z)<.01));
      const eye=await p.evaluate(async()=>{
        // The pitta is now a rotating visitor. Bring it in on a real perch
        // before aiming, without waiting through its random encounter rounds.
        await World.preload([18]);
        if(!Wildlife.ids().includes(18)&&!Wildlife.exchange(18,null,cam))throw Error('No pitta perch');
        group=World.flock(clock);
        let b=group.find(o=>o.key===18);
        // The new trailhead is outside some sight lines. Find a clear
        // viewpoint for this shot without changing the bird or AF state.
        for(const r of [10,8,14])for(let i=0;i<16;i++){
          const x=b.x+r*Math.sin(i*Math.PI/8),z=b.z+r*Math.cos(i*Math.PI/8);
          if(!World.clear(x,z))continue;
          Object.assign(cam,{x,z,y:1.62+Trail.floor(x,z,4),yaw:Math.atan2(b.x-x,z-b.z),pitch:0});
          cam.pitch=World.bearing(b.x,b.y,b.z).el;
          for(let j=0;j<3;j++){
            group=World.flock(clock);b=group.find(o=>o.key===18);
            [cam.yaw,cam.pitch]=World.point(b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh);
          }
          if(World.onBird(b,...World.sight()))return World.sight();
        }
        return [b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh];
      });
      await p.mouse.move(...eye);await p.mouse.down({button:'right'});
      await p.waitForFunction(()=>lock===18&&!travel);
      await p.mouse.click(...eye);
      await p.waitForFunction(()=>photos.length===1&&!shooting);
      await p.mouse.up({button:'right'});
      assert.ok(await p.evaluate(()=>Guide.notes(18).length>0));
      await click('#book');await click('#guideNext');await shot('lit');
      assert.equal(await p.locator('.birdCard.lit').count(),1);
      await click('[data-state=unseen]');assert.equal(await p.textContent('#resultCount'),'共 419 种');
      await click('#manageSave');await shot('backup');
      const [download]=await Promise.all([p.waitForEvent('download'),click('#fullExport')]);
      save=fs.readFileSync(await download.path());
      const data=JSON.parse(save.toString());
      assert.equal(data.photos[0].bird,18);assert.equal(data.journal.length,1);
    }
    // A visiting species also lives at Shushan. The filtered guide must
    // keep its island hint and destination, without a mountain season.
    if(await p.locator('#dialog').evaluate(d=>d.open))await click('#close');
    await click('#book');
    await p.selectOption('#guideSite','6');
    const total=await p.evaluate(()=>localBirds(6).length);
    assert.equal(total,124);
    assert.equal(await p.textContent('#resultCount'),'共 '+total+' 种');
    assert.equal(await p.textContent('#panelMeta'),'0 / '+total+' 种已拍');
    await p.fill('#findBird','冠鱼狗');await click('[data-id="178"]');
    assert.match(await p.textContent('#panelMeta'),/姥山岛/);
    assert.doesNotMatch(await p.textContent('.detail'),/环山路|蜀峰湾|大蜀山/);
    await click('#follow');
    await p.waitForFunction(()=>cam.place===6&&ready&&target===178);
    const stats=await p.evaluate(()=>{
      const before=anyCount();
      const pose={bird:22,plumage:'雌鸟',moment:'啄食'};
      Guide.collect(pose);Guide.collect(pose);Guide.collect({...pose,moment:'跳跃'});
      return [before===anyCount(),Guide.notes(22),World.chooseForm(birds[136],0,0).label,
        World.chooseForm(birds[136],3,0).label,localBirds(7).length];
    });
    assert.deepEqual(stats,[true,['啄食','雌鸟','跳跃'],'繁殖羽','非繁殖羽',99]);
    await p.evaluate(()=>targets(6));
    const tip=Number(await p.getAttribute('.fieldTip','data-id'));
    await click('.fieldTip');
    assert.ok(await p.evaluate(id=>id===target&&Wildlife.visits(6,id),tip));
    await p.reload();await p.waitForFunction(()=>$('homeGuide').disabled===false);
    assert.equal(await p.evaluate(()=>Guide.notes(22).length),3);
    // For shared species the selected launch point wins, even if a bird's
    // historical home in the catalog is a different map altogether.
    await click('[data-scene="8"]');await click('#homeGuide');await p.selectOption('#guideSite',combined);
    await click('[data-id="0"]');
    assert.match(await p.textContent('#panelMeta'),/北雁湖/);
    assert.match(await p.textContent('.detail'),/望蜀台/);
    await click('#follow');
    await p.waitForFunction(()=>ready&&target===0&&cam.place===8);
    assert.ok(await p.evaluate(()=>Math.hypot(cam.x-Beiyan.plan.spawn.x,cam.z-Beiyan.plan.spawn.z)<.01));
    assert.deepEqual(errors,[]);
    console.log(width,height,'grey cards, pagination, filters, watch, backup and interface passed');
    return save;
  }finally{await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 try{
   const save=await test(browser,1366,768);
   await test(browser,844,390,save);
   await test(browser,320,568,save);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
