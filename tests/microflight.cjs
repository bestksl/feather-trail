// npm run build && node tests/isolated.cjs tests/microflight.cjs
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href;
async function check(browser,width,height,phone,site){
  const p=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,offline:url.startsWith('file:')});
  const errors=[];
  p.setDefaultTimeout(14000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,250))});
  const tap=selector=>phone?p.tap(selector):p.click(selector);
  const capture=async label=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'flight-'+label+'-'+width+'.jpg'),quality:95});
  };
  try{
    const entry=new URL(url);
    if(site===0)entry.searchParams.set('map','woods');
    await p.goto(entry.href,{timeout:45000});
    if(site===0)await p.waitForFunction(()=>window.XY_ENTERED&&ready,null,{timeout:90000});
    else await p.waitForSelector('#enterSite:enabled');
    await p.evaluate(()=>{
      const create=MacroStage.create,save=MacroAlbum.save;
      window.shots=[];window.motion=0;window.exposures=0;
      const released=()=>{window.releasedAt=exposures};
      $('microShoot').addEventListener('pointerup',released,true);
      addEventListener('keyup',e=>{if(e.key===' ')released()},true);
      MacroStage.create=c=>{
        const stage=window.patch=create(c),aim=stage.setCamera,tick=stage.tick;
        stage.tick=t=>{window.sim=t;tick(t)};
        window.read=()=>{
          const s=FieldInsects.current,eye=stage.eye(s),box=$('microAf');
          const w=c.clientWidth,h=c.clientHeight;
          const x=parseFloat(box.style.left)/100,y=parseFloat(box.style.top)/100;
          return {t:sim-s.start,air:s.airborne,dx:w*(x-eye.x),dy:h*(y-eye.y),
            w,h,x,y,lock:box.className,at:axis,count:shots.length,exposures,phase:s.phase,
            burst:Number(($('microStatus').textContent.match(/连拍 (\d+)/)||[])[1]||0)};
        };
        stage.setCamera=view=>{aim(view);window.axis=[...view.at.toArray(),view.ratio,view.az,view.tilt];if(view.streak)motion=Math.max(motion,view.streak.length())};
        return stage;
      };
      MacroAlbum.save=async photo=>{
        exposures++;
        const result=await save(photo);shots.push(photo);return result;
      };
    });
    if(site!==0){await tap('[data-scene="'+site+'"]');await tap('#enterSite');await tap('#startGame')}
    await require('./find-insect.cjs')(p);await tap('#macroOpen');await tap('[data-loadout=macro]');
    await p.waitForFunction(()=>$('microAf').className==='locked');
    assert.ok(await p.evaluate(site=>{
      const s=FieldInsects.current;
      return patch.spots.length===1&&patch.spots[0]===s&&s.root.parent===World.field.scene&&
        s.id===MacroField.routes[site][0];
    },site),'the finder must track the single nearby insect in the walking scene');
    assert.equal(await p.locator('#microFlight,#flyMode').count(),0);
    if(phone){
      await tap('#microHelp');
      assert.doesNotMatch(await p.innerText('#microTips'),/滚轮|空格|按 Z|Esc/);
      assert.equal(await p.getAttribute('#microPrev','aria-label'),'上一处');
      assert.equal(await p.getAttribute('#microNext','aria-label'),'下一处');
      await tap('#microGotIt');
    }else await p.keyboard.press('t');
    // Use shorter magnification for a manually tracked moving subject.
    for(let n=0;n<4;n++)await tap('#microOut');
    await p.waitForFunction(()=>$('microAf').className==='locked');
    await p.waitForFunction(()=>axis[3].toFixed(2)+'×'===$('microRatio').textContent&&$('microToast').hidden);
    // Only shorten the random waiting period. Motion is driven by the real
    // flight path. Without input, composition and focus point must stay put.
    const before=await p.evaluate(()=>{
      const s=FieldInsects.current;
      if(s.start!=null)throw Error('premature flight');
      s.depart=sim+.4;return read();
    });
    const lost=await (await p.waitForFunction(()=>{
      const a=read();return a.air&&a.t>.88&&a.lock==='idle'&&a;
    })).jsonValue();
    assert.deepEqual(lost.at,before.at);assert.deepEqual([lost.x,lost.y],[before.x,before.y]);
    assert.equal(lost.lock,'idle');assert.ok(await p.evaluate(()=>motion<1e-6));
    const shutter=await p.locator('#microShoot').boundingBox();
    if(phone){
      assert.ok(await p.isVisible('#packReadout'));
      const gear=await p.locator('#microTele').boundingBox();
      assert.ok(shutter.width>=87&&Math.abs(shutter.width-shutter.height)<1,JSON.stringify(shutter));
      assert.ok(width>height?gear.x+gear.width>=width-10&&gear.y+gear.height<shutter.y:
        gear.y+gear.height>=height-10&&gear.x>shutter.x+shutter.width,JSON.stringify({shutter,gear}));
    }
    const cdp=phone?await p.context().newCDPSession(p):null;
    const point={id:2,x:shutter.x+shutter.width*.5,y:shutter.y+shutter.height*.5};
    let u=before.w*.36,v=before.h*.58,held=false;
    const finger=()=>width<height?{id:1,x:width-v,y:u}:{id:1,x:u,y:v};
    const fingers=type=>cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'?[]:held?[finger(),point]:[finger()]});
    if(phone)await fingers('touchStart');
    else{await p.mouse.move(u,v);await p.mouse.down()}
    const trace=[];
    // The second finger must be able to press while the first finger pans.
    for(let i=0;i<160;i++){
      const a=await p.evaluate(()=>read());
      // Stop on the third initiated burst frame, not waiting for its async
      // save to resolve; otherwise a slow save lets the held shutter start a
      // fourth capture before this test can release it.
      if(!a.air||a.exposures>=3||a.burst>=3)break;
      trace.push([a.t.toFixed(2),a.dx.toFixed(),a.dy.toFixed(),a.lock,a.count,a.phase]);
      if(!held&&a.lock==='locked'){
        held=true;
        if(phone)await fingers('touchStart');else await p.keyboard.down('Space');
      }
      u+=a.dx*.88;v+=a.dy*.88;
      if(phone)await fingers('touchMove');else await p.mouse.move(u,v);
      await p.waitForTimeout(18);
    }
    assert.ok(held,JSON.stringify(trace.slice(-8)));
    if(phone)await fingers('touchEnd');else{await p.keyboard.up('Space');await p.mouse.up()}
    await p.waitForFunction(()=>shots.length>=3);
    await p.waitForTimeout(250);await capture('burst');
    const result=await p.evaluate(()=>({
      total:shots.length,distinct:new Set(shots.map(x=>x.src)).size,
      phases:shots.map(x=>x.flight),speed:shots.map(x=>x.speed),ids:new Set(shots.map(x=>x.insect)).size,
      progress:MacroAlbum.count,birds:photos.length,motion
    }));
    // A fast camera may expose again while CDP is delivering touchEnd.
    // Count the frames actually initiated before the physical release.
    assert.ok(result.total>=3,JSON.stringify(trace.slice(-8)));
    assert.equal(result.total,await p.evaluate(()=>releasedAt));
    assert.equal(result.distinct,result.total);
    assert.ok(result.phases.every(v=>v&&v!=='停栖'));
    assert.ok(result.speed.every(v=>v==='1/125'));
    assert.deepEqual([result.ids,result.progress,result.birds],[1,1,0]);assert.ok(result.motion>.001);
    const stored=await p.evaluate(async()=>{
      const databases=(await indexedDB.databases()).filter(row=>row.name==='xunyu-insects-v1-guest');
      const out={shots:0,originals:0,jpeg:0};
      for(const {name} of databases){
        const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
        const tx=db.transaction(['shots','originals'],'readonly');
        const get=store=>new Promise((resolve,reject)=>{const r=tx.objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
        const [shots,originals]=await Promise.all([get('shots'),get('originals')]);
        out.shots+=shots.length;out.originals+=originals.length;
        out.jpeg+=originals.filter(src=>typeof src==='string'&&src.startsWith('data:image/jpeg;base64,')).length;
        db.close();
      }
      return out;
    });
    assert.deepEqual(stored,{shots:result.total,originals:result.total,jpeg:result.total},'one original per exposure');
    const missed=await p.evaluate(()=>{
      const track=new MicroTrack();track.arm('space',1,CameraKit.macro.drive.interval/1000);
      const early=track.advance(1.1,false,true);
      track.advance(1.3,false,true);
      return {early,cleared:track.burst===null};
    });
    assert.deepEqual(missed,{early:false,cleared:true},'sustained focus loss must stop the flight burst');
    if(process.env.XY_CAPTURE){
      const jpeg=await p.evaluate(()=>shots[1].src);
      fs.writeFileSync(path.join(process.env.XY_CAPTURE,'flight-original-'+width+'.jpg'),Buffer.from(jpeg.split(',')[1],'base64'));
    }
    await tap('#microPhotos');
    assert.equal(await p.locator('[data-macro-photo]').count(),result.total);
    await tap('[data-macro-photo="0"]');await p.waitForSelector('#macroDownload:enabled');
    assert.match(await p.innerText('.maSide'),/飞版/);await capture('album');
    await tap('#macroClose');await p.waitForFunction(()=>FieldInsects.current.start==null);
    await tap('#microReset');await p.waitForFunction(()=>$('microAf').className==='locked');
    // Keep shooting a resting subject while held. Release ends the burst.
    const resting=await p.evaluate(()=>read());
    if(phone){
      u=resting.w*.32;v=resting.h*.52;held=false;
      await fingers('touchStart');held=true;await fingers('touchStart');
    }
    else await p.keyboard.down('Space');
    await p.waitForFunction(n=>exposures>=n+5,result.total);
    if(phone)await fingers('touchEnd');else await p.keyboard.up('Space');
    const final=await p.evaluate(()=>read());
    assert.ok(final.exposures>=result.total+5);
    assert.equal(final.exposures,await p.evaluate(()=>releasedAt));
    // An exposure that began before release may finish writing afterwards.
    await p.waitForFunction(()=>!Macro.saving);
    await p.waitForTimeout(540);
    const settled=await p.evaluate(()=>read());
    assert.equal(settled.exposures,final.exposures);
    assert.equal(settled.count,final.exposures);
    assert.deepEqual([final.x,final.y],[resting.x,resting.y],'resting finger must not change focus');
    assert.ok(await p.evaluate(n=>shots.slice(n).every(s=>!s.flight)&&photos.length===0,result.total));
    assert.deepEqual(errors,[]);
    console.log('PASS',width,result);
  }catch(error){await capture('fail');console.error(errors);throw error}
  finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    await check(browser,1280,720,false,4);
    await check(browser,844,390,true,2);
    await check(browser,320,568,true,0);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
