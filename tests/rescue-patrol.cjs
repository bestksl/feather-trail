// Extra endgame tour, called by rescue-field.cjs --all-jobs. Begin on
// Zhou's stamped postcard. No chapter, NPC, AF or photo state is assigned.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function patrol({p,tap,open,get,save,entered,snap,url,side,viewport,shots}){
  const readyFor=i=>p.waitForFunction(([key,n])=>{
    const s=JSON.parse(localStorage.getItem(key));
    return s.stamps.length===n&&s.job===null&&!shooting;
  },[save,i]);
  const visit=async (map,i)=>{
    await p.goto(url+'?map='+map+'&season=summer',{waitUntil:'domcontentloaded'});
    await entered(i);
    await p.waitForFunction(()=>typeof RescueJournal!=='undefined'&&!KitSwap.busy);
    if(await p.evaluate(()=>AutoShot.active))await tap('autoShot');
  };
  const pick=async i=>{
    if(!await p.locator('#take'+i).count())await tap();
    await tap('take'+i);assert.equal((await get()).job,i);
  };
  await tap('back');await pick(3);
  await visit('laoshan',6);
  await p.waitForFunction(()=>group.some(b=>b.key===6&&b.visible&&World.eyeVisible(b,group)));
  await p.evaluate(()=>{
    const b=group.find(a=>a.key===6);
    lift('toggle',b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh);
  });
  await p.waitForFunction(()=>lock===6&&!!hold&&!travel);
  await tap('shutter');await readyFor(2);
  await tap('af');await p.waitForTimeout(500);
  assert.equal((await get()).stamps[1].job,3);
  assert.notEqual((await get()).stamps[0].capture,(await get()).stamps[1].capture);
  console.log('PASS veterinarian: a new photo of a wild egret');

  await open();await pick(2);
  await visit('shushan',4);
  await require('./find-insect.cjs')(p);
  await tap('macroOpen');await tap('[data-loadout=macro]');
  await p.waitForFunction(()=>!KitSwap.busy&&(Macro.active||FieldInsects.searching));
  if(!await p.evaluate(()=>Macro.active)){
    const [x,y]=await p.evaluate(()=>{
      const v=FieldInsects.current.bug.root.getWorldPosition(new THREE.Vector3()).project(World.field.camera);
      return [cam.w*(1+v.x)/2,cam.h*(1-v.y)/2];
    });
    await p.touchscreen.tap(...(side?[viewport.width-y,x]:[x,y]));
  }
  await p.locator('#microAf.locked').waitFor({state:'visible'});
  await tap('microShoot');await readyFor(3);
  await p.locator('#microReceipt').waitFor({state:'visible'});
  await snap('16-insect');
  assert.equal((await get()).stamps[2].job,2);
  assert.equal(await p.evaluate(()=>MacroAlbum.count),1);
  await tap('microTele');await tap('[data-loadout=tele]');
  await p.waitForFunction(()=>!KitSwap.busy&&!FieldInsects.searching&&!Macro.active);
  console.log('PASS field survey: live macro, stamp and telephoto return');

  await open();await pick(0);
  await visit('laoshan',6);
  // Pan along an actual flying gull and let the normal focus logic converge.
  // Use the regular shutter and verify the resulting album entry.
  const attempts=await p.evaluate(async()=>{
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    const eye=b=>[b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]];
    const start=performance.now(),initial=cam.yaw;
    let turns=0;
    while(performance.now()-start<26000){
      lower(true);
      cam.yaw=[initial,0,1.19,Math.PI,-Math.PI/2][turns++%5];cam.pitch=.11;World.project();
      await frame();await frame();
      const b=group.find(b=>b.flight&&String(b.key).startsWith('chaohu-gull-')&&b.visible&&World.eyeVisible(b,group));
      if(!b)continue;
      lift('toggle',...eye(b));
      for(let k=0;k<45&&(hold||travel);k++){
        await frame();
        if(travel)continue;
        if(k<4||k===10)setZoom(Math.round(b.depth*20));
        const v=group.find(a=>a.key===b.key);
        if(!v)break;
        if(lock===b.key&&World.eyeVisible(v,group)&&v.flight&&!shooting){
          await shoot(false);
          if(photos[0]?.flight&&photos[0].trigger==='manual')return turns;
        }
        [cam.yaw,cam.pitch]=World.point(...eye(v));
        World.project();
      }
    }
    throw Error('No manual gull flight exposure');
  });
  await readyFor(4);await snap('17-flight');
  const journal=await get(),last=journal.stamps[3];
  assert.equal(last.job,0);
  assert.deepEqual(journal.stamps.map(s=>s.job),[1,3,2,0]);
  assert.ok(await p.evaluate(id=>photos.some(s=>s.id===id&&s.flight&&s.trigger==='manual'),last.capture));
  await tap('af');await p.waitForTimeout(500);await open();
  await p.locator('#stampShot0').waitFor({state:'visible'});
  assert.equal(await p.locator('[id^=take]').count(),0);
  await snap('18-replies');
  await tap('stampShot2');await p.locator('#surveyPic').waitFor({state:'visible'});
  assert.ok(await p.evaluate(()=>$('surveyPic').naturalWidth>800));
  await snap('18-macro-original');await tap('back');
  await tap('back');await tap('patrolMedals');
  assert.equal(await p.locator('[data-medal].lit').count(),5,'four chapters + a full set of partner letters');
  await tap('[data-medal="letters"]');await tap('wearPin');
  assert.equal(await p.evaluate(()=>PatrolBoard.title),'四方回信');
  await tap('back');await tap('back');await tap('storyCard');
  await p.locator('#cardSave:enabled').waitFor();
  assert.match(await p.innerText('#cardCaption'),/收齐/);
  await snap('19-finished');
  const download=p.waitForEvent('download');await tap('cardSave');
  const card=await download;
  assert.ok(fs.statSync(await card.path()).size>14000);
  if(shots)await card.saveAs(path.join(shots,'20-card.jpg'));
  const beforeCard=(await get()).records.filter(r=>r.capture).length;
  const insectAt=beforeCard+journal.stamps.slice(0,2).filter(r=>r.capture).length;
  for(let i=0;i<insectAt;i++){
    await tap('coverNext');await p.locator('#cardSave:enabled').waitFor();
  }
  assert.match(await p.innerText('#cardCaption'),/收齐/);
  await snap('21-insect-cover');
  console.log('PASS wild flight ('+attempts+' pans), all four replies and four-stamp postcard');
};
