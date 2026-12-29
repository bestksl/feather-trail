// python3 tests/loopback.py tests/rail-lens.cjs
// The observer follows a real moorhen from the pier. No bird, pose, AF
// target, generated splash or album entry is injected into the scene.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
  const url=new URL(process.argv[2]);
  assert.equal(url.hostname,'127.0.0.1');
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    const page=await browser.newPage({viewport:{width:920,height:520},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|CONTEXT_LOST/.test(m.text()))errors.push(m.text())});
    await page.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
    await page.goto(url.origin+'/?map=hengpaitou&season=summer',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===7&&!dialog.open);
    const {photo,...result}=await page.evaluate(async()=>{
      FramePace.frame=()=>false;PeerDemo.mode('off');lower(true);hideTips();
      let seed=1;
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      const id=80,site=7,station=Heng.plan.stations.find(s=>s.name==='丰源湖栈桥');
      World.beginOuting(1);
      await World.preload([id,...Wildlife.lineup(site,1)]);
      const check=(v,msg)=>{if(!v)throw Error(msg)};
      const dx=a=>a.x-station.x,dz=a=>a.z-station.z;
      const range=a=>Math.hypot(dx(a),dz(a));
      function aim(a){
        cam.yaw=Math.atan2(dx(a),-dz(a));
        cam.pitch=Math.atan2(a.water.line+.12-cam.y,range(a));
        group=World.flock(clock);
        return group.find(b=>b.key===id);
      }
      function foam(){
        const ripple=World.field.scene.getObjectByName('踏水 · 足迹');
        if(!ripple?.visible)return;
        const g=ripple.geometry;
        check(g.drawRange.count>0&&g.drawRange.count<=g.index.count,'invalid footprint draw');
        return JSON.stringify([ripple.position,g.drawRange.count,g.attributes.position.array]);
      }
      let runs=0,views=0;
      for(let visit=1;visit<=32;visit++){
        seed=visit;
        lower(true);World.center(site);
        const view={...station,y:Heng.floor(station.x,station.z)+1.62,w:cam.w,h:cam.h,mm:62,walked:0};
        Wildlife.step(0,null,view);
        if(!Wildlife.exchange(id,null,view))continue;
        const at=Wildlife.sample(id,0);
        if(range(at)>19)continue;
        Object.assign(cam,{x:view.x,y:view.y,z:view.z,sway:0,bob:0});
        clock=0;
        aim(at);lift('key');animateLift(performance.now()+500);
        setZoom(Math.min(800,Math.round(range(at)*55)));
        let captured=null,locked=0,forward=false,back=false;
        const repeat=a=>check(JSON.stringify(a)===JSON.stringify(Wildlife.sample(id,clock)),'pose changed on reread');
        repeat(at);
        for(let j=1;j<=2400;j++){
          clock=j/30;
          Wildlife.step(clock,null,view);
          const a=Wildlife.sample(id,clock);
          if(!a.water?.run){
            if(captured){
              repeat(a);
              aim(a);World.draw(clock,group,id,1,true);
              check(foam(),'last footfall vanished on landing');
              clock+=.65;Wildlife.step(clock,null,view);aim(Wildlife.sample(id,clock));
              World.draw(clock,group,id,1,true);
              check(!foam(),'stale footprint after settling');
              check(forward&&back,'legs never exchanged positions');
              return {...captured,visit,station:station.name,locked};
            }
            continue;
          }
          if(!a.water.steps){forward=back=false;locked=0}
          runs++;
          const b=aim(a);
          if(!b?.visible||!World.eyeVisible(b,group))continue;
          views++;
          check(Number.isFinite(b.water.cut)&&!World.onBird(b,b.cx,b.water.cut+2),'AF below water');
          // The third ring of each leg is the foot.
          // Compare in local space so camera movement cannot fake a stride.
          const attr=b.rig.geometry.attributes.position;
          const foot=b.rig.feetStart+10;
          const step=attr.getX(foot)-attr.getX(foot+75);
          if(step>.08)forward=true;
          if(step<-.08)back=true;
          track(1/30);
          if(lock!==id||$('reticle').dataset.phase!=='eye')continue;
          locked++;
          const x=b.left+b.eye[0]*b.sw,y=b.sy+b.eye[1]*b.sh;
          check(y<b.water.cut&&!b.bodyFocus&&Math.hypot(reticleBox.x-x,reticleBox.y-y)<1,'AF missed pupil');
          // Expose mid-stride, with both feet separated and the spray
          // clearly visible behind the bird rather than hidden by it.
          if(captured||!(a.water.steps?.length>=4)||Math.abs(step)<.38||b.stage!=='踏水疾跑')continue;
          repeat(a);
          const frame=attr.array.slice();
          World.draw(clock,group,id,1,true);
          const footprints=foam();
          check(footprints,'missing visible footfalls');
          // shoot() reprojects the same instant with World.expose, then
          // saves through the normal browser JPEG, album and guide paths.
          check(await shoot(false,true),'shutter failed');
          const shot=(await db.list())[0];
          check(shot?.bird===id&&journal[id]&&shot.moment===b.stage,'wrong species or action');
          check(shot.src.startsWith('data:image/jpeg')&&shot.src.length>5000&&shot.thumb,'missing JPEG');
          repeat(a);
          check(footprints===foam(),'splash changed on exposure');
          const replay=aim(a);
          check(frame.every((v,i)=>v===replay.rig.geometry.attributes.position.array[i]),'pose changed on exposure');
          // Reproject the latest exact instant of contact, not the frame
          // recorded a few milliseconds later. The foot and spray must meet.
          const hit=a.water.steps[0];
          const strike=World.flock(clock-hit.age).find(o=>o.key===id);
          const ankle=foot+(hit.side>0?75:0),point=strike.rig.origin.clone().set(0,0,0);
          const xyz=strike.rig.geometry.attributes.position;
          for(let i=ankle;i<ankle+5;i++){
            point.x+=xyz.getX(i);point.y+=xyz.getY(i);point.z+=xyz.getZ(i);
          }
          point.multiplyScalar(strike.length/5).applyQuaternion(strike.rig.q).add(strike.rig.origin);
          const gap=Math.hypot(point.x-hit.x,point.y-hit.y,point.z-hit.z);
          check(gap<.01,'spray missed the foot '+gap);
          captured={photo:shot.src,stage:b.stage,clock,steps:a.water.steps.length,gap,score:shot.score};
        }
      }
      throw Error('no focused moorhen run '+JSON.stringify({runs,views}));
    });
    assert.deepEqual(errors,[]);
    if(process.env.RAIL_PHOTO)fs.writeFileSync(process.env.RAIL_PHOTO,Buffer.from(photo.split(',')[1],'base64'));
    console.log('PASS moorhen eye, waterline, repeatable pose, saved JPEG and guide',result);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
