// node tests/isolated.cjs tests/rescue-field.cjs [--online | --offline] [--portrait | --compact] [--ride] [--jobs | --all-jobs [--marathon]] [--retry] [--lag] [--home] [--winter] [--storage] [--observe-only]
// All browser traffic is fulfilled locally. --ride actually rides every leg;
// the short run only relocates the player after checking the navigation pin.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const on=flag=>process.argv.includes('--'+flag);
const dir=path.resolve(__dirname,on('online')?'../dist/online':'../web');
const build=on('online')?'&v='+require(dir+'/version.json').build:'';
const side=on('portrait'),viewport=side?{width:390,height:844}:on('compact')?{width:568,height:320}:{width:844,height:390};
const base='https://wild.test',save='xy:wing-rescue-v1';
const url=on('offline')?require('node:url').pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href:base+'/';
const shots=process.env.XY_RESCUE_SHOTS;
(async()=>{
  const browser=await chromium.launch({headless:true});
  const observeOnly=on('observe-only');
  const context=await browser.newContext({viewport,reducedMotion:observeOnly?'reduce':'no-preference',hasTouch:true,isMobile:true,offline:on('offline'),serviceWorkers:'block'});
  const p=await context.newPage();
  const errors=[];let storyLoads=0,gate;
  const slowStory=new Promise(resolve=>{gate=resolve});
  p.on('pageerror',e=>{errors.push(e.stack);console.log('error',e.stack)});
  p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|CONTEXT_LOST|GL_INVALID/.test(m.text()))errors.push(m.text().slice(-450))});
  await p.routeWebSocket('**/*',ws=>ws.close());
  if(!on('offline'))await p.route('**/*',async route=>{
    const u=new URL(route.request().url()),file=u.pathname;
    if(u.origin!==base)return route.abort();
    if(file==='/boot-rescue.js'){
      storyLoads++;
      if(on('lag')&&new URL(route.request().frame().url()).searchParams.get('map')==='laoshan')await slowStory;
      if(on('retry')&&storyLoads===1)return route.fulfill({status:503,body:''});
    }
    if(file==='/api/me')return route.fulfill({json:{enabled:false}});
    if(file.startsWith('/api/'))return route.fulfill({status:204,body:''});
    const full=path.join(dir,file==='/'?'index.html':file);
    if(!full.startsWith(dir+path.sep)||!fs.existsSync(full))return route.fulfill({status:404,body:''});
    return route.fulfill({path:full});
  });
  p.setDefaultTimeout(12000);
  const wait=ms=>p.waitForTimeout(ms);
  const snap=async name=>{
    if(!shots)return;
    await wait(235);
    await p.screenshot({path:path.join(shots,name+'.jpg'),quality:95});
  };
  const tap=async(id='storyAct')=>{
    await p.locator(id.startsWith('[')?id:'#'+id).first().tap();
    await wait(100);
  };
  const get=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),save);
  const phase=name=>p.waitForFunction(([k,v])=>JSON.parse(localStorage.getItem(k))?.phase===v,[save,name],{timeout:23000});
  const label=()=>p.locator('#storyAct').innerText();
  const open=()=>tap('rescueOpen');
  const entered=place=>p.waitForFunction(dest=>window.XY_ENTERED&&ready&&!dialog.open&&cam.place===dest,place,{timeout:90000});
  async function navigate(n,stage){
    let text=await label();
    if(text.startsWith('从')){
      await tap();await entered([8,4,4,8][n]);await wait(300);
      await open();text=await label();
    }
    if(!text.startsWith('导航'))return;
    await tap();
    const pin=await p.evaluate(()=>{
      const g=Waypoint.goal;
      return g&&{name:g.name,clear:World.clear(g.x,g.z)};
    });
    assert.ok(pin?.clear,'walkable marker at '+stage+' '+n);
    console.log('pin',n+1,stage,pin.name,text);
    if(on('ride')){
      await tap('navAuto');
      await p.waitForFunction(()=>!Waypoint.goal&&!Waypoint.planning&&!FieldDrive.cruise,null,{timeout:165000});
      if(await p.evaluate(()=>!!cam.ride))await tap('tripWalk');
    }else{
      await p.evaluate(()=>{
        const g=Waypoint.goal;
        spawnPhotoView({...g,yaw:g.yaw??0,pitch:g.pitch??0});World.project();
      });
    }
    await wait(350);await open();
    assert.doesNotMatch(await label(),/^导航|^从/);
  }
  async function checkPatch(i,ok){
    await tap('[data-patch="'+i+'"]');
    assert.equal(await p.locator('#patchKeep').isEnabled(),ok);
  }
  async function storage(){
    // A real second tab sends storage events. This page owns no gameplay.
    const peer=await p.context().newPage();
    await peer.route('**/*',r=>r.fulfill({status:200,contentType:'text/html',body:'<title>tab 2</title>'}));
    await peer.goto(base+'/second-tab');
    await p.bringToFront();
    const replace=async value=>{
      await peer.evaluate(([k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v)),[save,value]);
      await p.waitForFunction(()=>!dialog.open);
    };
    const newer={version:99,chapter:1,data:'keep'};
    await replace(newer);
    await open();
    assert.match(await p.innerText('#panel'),/原记录保留/);
    await tap();
    assert.deepEqual(await get(),newer,'must not overwrite an unknown save');
    await replace(null);await open();
    assert.equal(await label(),'接下任务','unlock after restored storage');
    await p.evaluate(k=>{
      const native=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(k===key)throw new DOMException('quota','QuotaExceededError');
        return native.call(this,key,value);
      };
      window.restoreJournalWrites=()=>{Storage.prototype.setItem=native};
    },save);
    await tap();
    assert.equal(await get(),null);
    assert.match(await p.innerText('#panel'),/进度仅本次有效/);
    assert.equal(await label(),'举镜观察');
    await p.evaluate(()=>{window.restoreJournalWrites();delete window.restoreJournalWrites});
    await tap('storyPause');
    const paused=await get();
    assert.equal(paused.paused,true,'retry local writes on the next valid step');
    await open();
    assert.equal(await label(),'继续巡护');
    await replace({...paused,paused:false,revision:paused.revision+1});
    await open();assert.equal(await label(),'举镜观察');
    await replace(null);await open();assert.equal(await label(),'接下任务');
    // Before the event loop can deliver a cross-tab event, the write guard
    // still needs to reject a stale click.
    await p.evaluate(([k,v])=>{
      localStorage.setItem(k,JSON.stringify(v));
      $('storyAct').click();
    },[save,paused]);
    assert.deepEqual(await get(),paused);
    assert.equal(await label(),'继续巡护');
    await replace(null);await peer.close();await open();
    assert.equal(await label(),'接下任务');
    console.log('PASS unknown schema, quota exhaustion, storage recovery, concurrent tabs and stale click');
  }
  const season=on('winter')?'winter':'summer';
  async function start(){
    if(!on('home')){
      await p.goto(url+'?map=beiyanhu&season='+season+build,{waitUntil:'domcontentloaded'});
      return;
    }
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await tap('[data-scene="8"]');
    await tap('[data-season="'+season+'"]');
    await tap('enterSite');await tap('[data-play="solo"]');
    await tap('[data-gate="0"]');await tap('startGame');
  }
  try{
    await start();
    await entered(8);await wait(400);
    assert.equal(await p.evaluate(()=>cam.season),on('winter')?3:1);
    assert.equal(await get(),null,'no state written before opt-in');
    assert.equal(await p.evaluate(()=>dialog.open||typeof RescueScene!=='undefined'&&(!!RescueScene.person||!!RescueScene.bird)),false);
    if(on('online'))assert.equal(storyLoads,0,'free roaming must not fetch the story bundle');
    await open();
    if(on('online')&&on('retry')){
      await p.waitForFunction(()=>$('rescueOpen').textContent.includes('重试'));
      assert.equal(await get(),null);
      await open();
    }
    await p.waitForSelector('#storyAct');
    if(on('online'))assert.equal(storyLoads,on('retry')?2:1);
    if(on('storage')&&!on('offline'))await storage();
    await snap('01-journal');
    for(let n=0;n<4;n++){
      if(n)await tap();
      await tap();await phase('observe');await navigate(n,'observation');
      assert.equal(await label(),'举镜观察');
      if(!n){
        await tap('storyPause');assert.equal((await get()).paused,true);
        assert.equal(await p.evaluate(()=>!!RescueScene.bird),false);
        await open();await tap();
        assert.equal((await get()).paused,false);
        await tap('close');
        await p.waitForSelector('#patrolTag:visible');
        await snap('02-ranger');await tap('patrolTag');
        // This is a different egret in the same place.
        await p.evaluate(()=>Rescue.photo({id:6,key:6},'123'));
        assert.equal((await get()).phase,'observe');
      }
      await tap();
      await p.waitForFunction(()=>!!hold&&!travel&&lock===RescueScene.bird?.key);
      if(!observeOnly&&n!==1)await tap('shutter');
      await phase('report');
      assert.equal((await get()).observed,observeOnly||n===1?'watch':'camera');
      await snap('03-observation-'+n);
      await tap('af');await wait(430);await open();
      const answer=[1,0,1,0][n];
      await tap('answer'+(1-answer));assert.equal((await get()).phase,'report');
      assert.ok(await p.locator('#answer'+(1-answer)).isDisabled());
      await tap('answer'+answer);
      if(n!==3){
        const diet=[0,1,0][n];
        await tap('answer'+(1-diet));assert.equal((await get()).phase,'diet');
        await tap('answer'+diet);
      }
      await navigate(n,'provisions');
      if(n===0){
        await tap();await tap('castLine');await tap('castLine');
        assert.equal(await p.locator('#castLine').getAttribute('data-mode'),'early');
        assert.deepEqual((await get()).bag,[]);
        await tap('back');
        assert.ok(await p.evaluate(()=>!RescueFood.casting&&!camera.classList.contains('rescueCasting')));
        for(const i of [0,1]){
          await tap();await tap('castLine');
          await p.waitForSelector('#castLine[data-mode=strike]');
          await snap('04-fishing-'+i);await tap('castLine');
          assert.deepEqual((await get()).bag,i?['fish','shrimp']:['fish']);
          if(!i){
            if(on('home'))await start();else await p.reload({waitUntil:'domcontentloaded'});
            await entered(8);
            assert.deepEqual((await get()).bag,['fish']);
            await open();await navigate(0,'resume');assert.equal(await label(),'换虾笼');
          }
        }
      }else{
        if(n===1&&on('winter')){
          assert.equal(await label(),'打开饲养盒');
          assert.equal(await p.evaluate(()=>FieldInsects.searching),false);
        }else if(n===1){
          await tap();await snap('05-macro');
          await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).trace!=null,save);
          await open();
        }
        for(const i of [[],[0,3],[1,2],[2]][n]){
          await tap();
          if(n===1&&on('winter'))assert.match(await p.innerText('#dialog'),/夏禾的饲养盒/);
          await checkPatch(n===1?2:0,false);
          await checkPatch(i,true);await snap('06-search-'+n+'-'+i);await tap('patchKeep');
          if(n===1&&on('winter'))assert.equal((await get()).trace,'nursery');
        }
      }
      if(n<3){
        await phase('deliver');await navigate(n,'handoff');
        await tap();await phase('recover');assert.deepEqual((await get()).bag,[]);
        await tap();await phase('release');await navigate(n,'release');
        await tap();await p.waitForFunction(()=>RescueScene.leaving);
        await p.waitForFunction(()=>clock-RescueScene.leaving.start>.84);
        if(observeOnly){
          assert.ok(await p.evaluate(()=>!Rescue.following&&!cam.binocular&&$('flightReturn').hidden));
        }else{
          const feed=await p.evaluate(()=>{
            // Check both sides of the strike even on a slow software GPU.
            const f=RescueScene.leaving,bird=RescueScene.bird;
            const grab=RescueScene.sample(f.start+(bird.id===6?1.42:1.34));
            const meal=RescueScene.sample(f.start+1.77);
            const idle=RescueScene.sample(f.start+f.lead-.02);
            const flight=RescueScene.sample(f.start+f.lead+.6);
            return {ate:bird.id===6?grab.water.strike===1&&!!grab.spray&&meal.fish>0:
              (meal.gait??meal.footwork).bite>0,done:idle.mode==='rest'&&flight.mode==='flight'};
          });
          assert.deepEqual(feed,{ate:true,done:true});
          await p.waitForFunction(()=>clock-RescueScene.leaving.start>1.43);
          await snap('07-meal-'+n);
          await p.waitForFunction(()=>clock-RescueScene.leaving.start>RescueScene.leaving.lead+.68);
          await snap('07-flight-'+n);
          if(n===1){
            await tap('flightReturn');
            assert.ok(await p.evaluate(()=>!dialog.open&&!Rescue.following&&!cam.binocular&&cam.mm===World.wide),
              'return must not tap through to game settings');
          }
        }
        await phase('done');
        assert.ok(await p.evaluate(()=>!Rescue.following&&!cam.binocular&&cam.mm===World.wide));
        await open();
      }
      assert.equal((await get()).records.length,n+1);
      console.log('returned',n+1,(await get()).records[n].proof);
    }
    await tap('close');
    await p.waitForFunction(()=>World.field.scene.getObjectByName('望蜀台 · 废线回收筒')?.visible);
    await p.evaluate(()=>{
      const [x,z,dx,dz]=BeiyanLife.banks[0];
      const bin=World.field.scene.getObjectByName('望蜀台 · 废线回收筒').position;
      const pailX=x+.459*dz+.061*dx,pailZ=z-.459*dx+.061*dz;
      if(Math.hypot(bin.x-pailX,bin.z-pailZ)<.34||Math.abs(bin.y-World.footing(x,z))>.23)
        throw Error('recycling bin overlaps the tackle or misses the bank');
      cam.yaw=Math.atan2(x-cam.x,cam.z-z);
      cam.pitch=Math.atan2(World.footing(x,z)+.84-cam.y,Math.hypot(cam.x-x,cam.z-z));
      World.project();
    });
    await p.waitForSelector('#patrolTag:visible');
    await snap('10-lakeside');
    assert.match(await p.innerText('#patrolTag'),/周师傅.*委托/);
    await tap('patrolTag');
    assert.equal(await p.locator('#take1').count(),1);
    await tap('back');
    await tap('storyCard');
    await p.locator('#cardSave:enabled').waitFor();
    assert.match(await p.innerText('#cardCaption'),observeOnly?/插画/:/实拍/);
    await snap('12-postcard');
    const dl=p.waitForEvent('download');await tap('cardSave');
    const card=await dl;
    assert.match(card.suggestedFilename(),/归野手记.+jpg$/);
    const posterPath=await card.path(),picture=fs.readFileSync(posterPath);
    assert.equal(picture.readUInt16BE(0),0xffd8);
    assert.ok(picture.length>14000);
    if(shots)await card.saveAs(path.join(shots,'12-saved-postcard.jpg'));
    const count=(await get()).records.filter(r=>r.capture).length;
    for(let j=0;j<count;j++){await tap('coverNext');await p.locator('#cardSave:enabled').waitFor()}
    assert.match(await p.innerText('#cardCaption'),/插画/);
    await snap('13-illustrated');
    const art=p.waitForEvent('download');await tap('cardSave');
    assert.ok(fs.statSync(await (await art).path()).size>14000);
    await tap('back');
    await tap('storyLog');await snap('08-log');
    await tap('[data-record="3"]');
    if(observeOnly){
      assert.equal(await p.locator('#storyPhoto').count(),0);
      assert.equal(await p.evaluate(()=>photos.length),0);
      assert.equal(count,0);
      console.log('PASS four steady observations, reduced motion, no photos and illustrated souvenir');
    }else{
      await tap('storyPhoto');await snap('09-photo');await tap('continue');
    }
    await tap('back');await tap('back');
    await tap();await snap('10-board');
    await tap('take2');await open();await snap('11-commission');
    await tap('storyJobs');await tap('take1');
    assert.equal((await get()).job,1);
    await open();await tap('storyJobs');await tap('take1');
    assert.equal((await get()).job,null);
    if(on('jobs')||on('all-jobs')){
      await tap('take1');
      // A real wharf subject, without mutating focus, the flock or the album.
      await p.goto(url+'?map=laoshan&season=summer'+build,{waitUntil:'domcontentloaded'});
      await entered(6);
      assert.equal((await get()).job,1);
      await p.tap('#autoShot');
      await p.waitForFunction(()=>group.some(b=>b.key===6&&b.visible&&World.eyeVisible(b,group)));
      const at=await p.evaluate(()=>{
        const b=group.find(b=>b.key===6);
        return {id:1,x:b.left+b.eye[0]*b.sw,y:b.sy+b.eye[1]*b.sh};
      });
      const cdp=await p.context().newCDPSession(p);
      const touch=(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
      if(side)[at.x,at.y]=[viewport.width-at.y,at.x];
      await touch('touchStart',at);
      await p.waitForFunction(()=>lock===6&&!travel&&!shooting&&photos.filter(a=>a.place===6&&a.trigger==='auto').length>=3);
      assert.equal((await get()).job,1,'automatic frames must not sign for the player');
      const b=await p.locator('#manualShutter').boundingBox();
      await touch('touchStart',at,{id:2,x:b.x+b.width/2,y:b.y+b.height/2});
      await touch('touchEnd');
      if(on('lag')){
        await p.waitForFunction(()=>!shooting&&photos.some(p=>p.place===6&&p.trigger==='manual'));
        assert.equal((await get()).job,1);
        gate();
      }
      await p.waitForFunction(k=>!hold&&!shooting&&JSON.parse(localStorage.getItem(k)).stamps.length===1,save);
      assert.equal((await get()).job,null);
      const mark=(await get()).stamps[0];
      assert.deepEqual([mark.bird,mark.place,mark.job],[6,6,1]);
      assert.equal(await p.evaluate(id=>photos.find(a=>a.id===id)?.trigger,mark.capture),'manual');
      await p.waitForTimeout(370);await open();await snap('14-stamped');
      await tap('stampShot1');await tap('continue');
      assert.ok(await p.locator('#stampShot1').isVisible());
      await tap('back');await tap('storyCard');await p.locator('#cardSave:enabled').waitFor();
      await snap('15-reward');
      console.log('PASS cross-map commission: auto photos excluded, manual wharf shot stamped and linked');
      if(on('all-jobs'))await require('./rescue-patrol.cjs')({p,tap,open,get,save,entered,snap,url,side,viewport,shots});
    }
    if(on('marathon')){
      assert.ok(on('all-jobs'),'The marathon starts after all partner commissions');
      await require('./patrol-field.cjs')(p);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS four rescue cases, two proof paths, retry, reload, release, photo return and commissions',viewport);
  }catch(e){
    await snap('failure');
    console.error(await p.evaluate(()=>({text:document.querySelector('#dialog')?.innerText?.slice(0,450),
      state:localStorage.getItem('xy:wing-rescue-v1'),marker:document.querySelector('#navName')?.innerText})).catch(()=>null));
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
