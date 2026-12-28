// python3 tests/loopback.py tests/ecology-water-browser.cjs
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
    const waves=process.env.WATER_WAVES==='1';
    const results=await p.evaluate(async waves=>{
      FramePace.frame=()=>false;PeerDemo.mode('off');lower(true);Pursuit.reset();clearFocus();hideTips();
      let seed=1;
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      World.beginOuting(1);
      await World.preload([29,...Wildlife.lineup(7,1),60,179]);
      const seen={};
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
    },waves);
    for(const [id,{frame,...v}] of Object.entries(results)){
      if(process.env.WATER_PROOF)fs.writeFileSync(process.env.WATER_PROOF+'-'+id+'.jpg',Buffer.from(frame.split(',')[1],'base64'));
      console.log(id,v);
    }
    assert.deepEqual(errors,[]);
    if(waves){
      for(const id of [6,16,25])assert.ok(results[id]?.eye&&results[id].shot&&results[id].wave>0,'missing wave '+id);
      return;
    }
    assert.ok(results[8]?.shot&&!results[8].eye,'tipped duck should expose without underwater eye AF');
    for(const id of [0,6,7,16,25,26,29,60,179])assert.ok(results[id]?.eye&&results[id].shot,'missing '+id);
    assert.equal(results[29].plumage,'幼鸟');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
