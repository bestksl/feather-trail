// python3 tests/loopback.py tests/ecology-water-browser.cjs
// WATER_PAIR=1 checks a full two-bird response. WATER_WAVES=1 checks only the wader ripples.
// Only the camera moves. Filter actual poses for the required behaviour
// and test the full renderer, image variant, AF and saved image pipeline.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
  const url=new URL(process.argv[2]);
  assert.equal(url.hostname,'127.0.0.1');
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    const p=await browser.newPage({viewport:{width:920,height:520},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/Shader Error/.test(m.text()))errors.push(m.text())});
    await p.goto(url.origin+'/?map=hengpaitou&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===7&&!dialog.open,null,{timeout:90000});
    const waves=process.env.WATER_WAVES==='1',pairs=process.env.WATER_PAIR==='1';
    const results=await p.evaluate(async({waves,pairs})=>{
      FramePace.frame=()=>false;PeerDemo.mode('off');lower(true);Pursuit.reset();clearFocus();hideTips();
      let seed=1;
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      World.beginOuting(1);
      await World.preload([29,...Wildlife.lineup(7,1),60,179]);
      const seen={};
      if(pairs){
        // Use a single camera on the bank for both halves of the exchange.
        // Search for a clear view, never replace either bird or its route.
        async function capture(view,t,a,m,subject){
          const x=m?(a.x+m.x)/2:a.x,z=m?(a.z+m.z)/2:a.z;
          const dx=x-view.x,dz=z-view.z,d=Math.hypot(dx,dz);
          if(d<3||d>24)return;
          if(m&&Math.abs((a.x-m.x)*dz-(a.z-m.z)*dx)/d<.64)return;
          Object.assign(cam,{x:view.x,z:view.z,y:view.y,yaw:Math.atan2(dx,-dz),
            pitch:Math.atan2(a.water.line-view.y+(m?.095:.14),d),
            mm:Math.min(800,(m?35:44)*d),sway:0,bob:0,frame:1});
          const g=World.flock(t);
          if(m&&g.some(q=>q.id!==7&&q.visible&&q.depth<d))return;
          if(m&&a.mode==='swim'&&(a.dx*dz-a.dz*dx)*(m.dx*dz-m.dz*dx)<=0)return;
          for(const key of m?[7,'mate7']:[8]){
            const b=g.find(v=>v.key===key);
            if(!b?.visible||World.screened(b.x,b.z)||!World.eyeVisible(b,g)||World.onBird(b,b.cx,b.water.cut+2))return;
          }
          const b=g.find(v=>v.key===subject);
          World.draw(t,g,b.key,1,true);
          const frame=World.field.renderer.domElement.toDataURL('image/jpeg',.94);
          const shot=World.expose(t,b.key,cam.mm,true,evaluateShot,true);
          if(!shot||!(await shot.image)?.src?.startsWith('data:image/'))return;
          return {station:view.name,t,stage:b.stage,subject,eye:true,shot:true,frame};
        }
        for(let loop=0;loop<64&&Object.keys(seen).length<4;loop++){
          const station=Heng.plan.stations[[8,9,5,0,6,8][loop%6]];
          seed=loop+1;
          World.center(7);Wildlife.populate(Wildlife.lineup(7,1));
          const view={...station,y:Heng.floor(station.x,station.z)+1.62,w:cam.w,h:cam.h,mm:62,walked:0};
          Wildlife.step(0,null,view);
          if(Wildlife.paired)await World.preload(['mate7']);
          let first;
          for(let j=1;j<250;j++){
            const t=j/10;
            Wildlife.step(t,null,view);
            if(!seen.shake){
              const duck=Wildlife.sample(8,t);
              if(duck.water?.shake>.65&&Math.abs(duck.tilt)>.18){
                const v=await capture(view,t,duck,null,8);
                if(v)seen.shake={seed:loop+1,...v};
              }
            }
            if(!Wildlife.paired||seen.reply&&seen.swim)continue;
            const a=Wildlife.sample(7,t),m=Wildlife.mate(t);
            if(!a.water||!m.water)continue;
            if(!seen.swim&&a.mode==='swim'&&m.mode==='swim'){
              const before=Wildlife.mate(t-.25);
              if(Math.hypot(m.x-before.x,m.z-before.z)>.22){
                const v=await capture(view,t,a,m,7);
                if(v)seen.swim={seed:loop+1,...v};
              }
            }
            if(seen.reply||!(a.action?.bow>.6||m.action?.bow>.6))continue;
            const who=a.action?.bow>.6?7:'mate7';
            const v=await capture(view,t,a,m,who);
            if(v?.stage==='向伴点头')first=v;
            if(v?.stage==='点头回应'&&first&&v.subject!==first.subject&&t-first.t<.6){
              seen.bow={seed:loop+1,...first};seen.reply={seed:loop+1,...v};
            }
          }
        }
        return seen;
      }
      const goals=waves?{6:'涉水',16:'浅滩啄食',25:'左右扫食'}:{6:'涉水',7:'结伴游弋',8:'倒立取食',16:'泥滩啄食',25:'左右扫食',26:'展翅晾羽',29:'衔鱼',60:'浮出换气',179:'悬停寻鱼',0:'衔鱼'};
      for(let loop=0;loop<64&&Object.keys(seen).length<Object.keys(goals).length;loop++){
        const station=Heng.plan.stations[[8,9,5,0,6,8][loop%6]];
        seed=loop+1;
        World.center(7);
        Wildlife.populate(Wildlife.lineup(7,1));
        const view={...station,y:Heng.floor(station.x,station.z)+1.62,w:cam.w,h:cam.h,mm:62,walked:0};
        Wildlife.step(0,null,view);
        for(const id of [179,60])Wildlife.exchange(id,null,view);
        if(Wildlife.paired)await World.preload(['mate7']);
        for(let j=1;j<250;j++){
          const t=j/10;
          Wildlife.step(t,null,view);
          for(const id of Wildlife.ids()){
            if(seen[id]||!goals[id])continue;
            const a=Wildlife.sample(id,t);
            if(a.action?.stage!==goals[id]||a.action.spread<.88)continue;
            if(waves){
              const f=a.water?.wavePhase;
              if(!(f>=.08&&f<.86))continue;
            }else if(a.action.probe<.94)continue;
            if(id===8&&a.water.feed<.88)continue;
            if(id===25&&!a.water?.wading)continue;
            const dx=a.x-view.x,dz=a.z-view.z,d=Math.hypot(dx,dz);
            if(d<3||d>40)continue;
            const h=a.mode==='flight'?0:id===7||id===8||id===60?.12:.36;
            Object.assign(cam,{x:view.x,z:view.z,y:view.y,yaw:Math.atan2(dx,-dz),
              pitch:Math.atan2(a.y-view.y+h,d),mm:Math.min(800,(id===7?11:18)*d),sway:0,bob:0,frame:1});
            const g=World.flock(t),b=g.find(b=>b.key===id);
            if(!b?.visible)continue;
            const eye=World.eyeVisible(b,g);
            if(!eye&&id!==8)continue;
            if(id===7&&!g.some(q=>q.key==='mate7'&&q.visible&&World.eyeVisible(q,g)))continue;
            World.draw(t,g,b.key,1,true);
            const frame=World.field.renderer.domElement.toDataURL('image/jpeg',.9);
            const shot=World.expose(t,b.key,cam.mm,true,evaluateShot,true);
            if(!shot&&id!==8)continue;
            if(shot&&!(await shot.image)?.src?.startsWith('data:image/'))throw Error('empty photo '+id);
            seen[id]={station:station.name,seed:loop+1,t,stage:b.stage,wave:a.water?.wavePhase,eye,plumage:shot?.plumage,shot:!!shot,frame};
          }
        }
      }
      return seen;
    },{waves,pairs});
    for(const [id,{frame,...v}] of Object.entries(results)){
      if(process.env.WATER_PROOF)fs.writeFileSync(process.env.WATER_PROOF+'-'+id+'.jpg',Buffer.from(frame.split(',')[1],'base64'));
      console.log(id,v);
    }
    assert.deepEqual(errors,[]);
    if(pairs){
      for(const key of ['bow','reply','swim','shake'])assert.ok(results[key]?.eye&&results[key].shot,'missing '+key);
      assert.equal(results.bow.seed,results.reply.seed);
      assert.ok(results.reply.t-results.bow.t>.09);
      return;
    }
    if(waves){
      for(const id of [6,16,25])assert.ok(results[id]?.eye&&results[id].shot&&results[id].wave>0,'missing wave '+id);
      return;
    }
    assert.ok(results[8]?.shot&&!results[8].eye,'tipped duck should expose without underwater eye AF');
    for(const id of [0,6,7,16,25,26,29,60,179])assert.ok(results[id]?.eye&&results[id].shot,'missing '+id);
    assert.equal(results[29].plumage,'幼鸟');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
