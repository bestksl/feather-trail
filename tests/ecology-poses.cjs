// Observe generated subjects from walkable camera positions. Never create
// a test actor, assign a bird pose or override an AF result.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const host=new URL(process.argv[2]);assert.equal(host.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({args:['--mute-audio'],headless:true});
  try{
    const out=process.env.ECOLOGY_PROOF;
    if(out)fs.mkdirSync(out,{recursive:true});
    for(const site of ['shushan','hengpaitou','night']){
      const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(()=>{
        let seed=10871;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      });
      await p.goto(host.origin+'/?map='+site+'&season=summer',{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
      const result=await p.evaluate(async site=>{
        FramePace.frame=()=>false;PeerDemo.mode('off');
        const night=site==='night',river=site==='hengpaitou';
        const ids=night?[28]:river?[1]:[4,9,22];
        await World.preload(ids);
        const goals={28:['转头左眼'],1:['快跑','啄虫','跨石短跳','摆尾','抬头追虫'],
          4:['树麻雀','嗑籽','吞籽','找籽','落壳'],22:['歪头听虫','翻找落叶','衔蚯蚓','侧耳复听'],
          9:['探土','抛虫','仰头吞咽','开冠','甩喙']};
        const stages=ids.flatMap(id=>goals[id]);
        const sightings={},stations=night?[Shushan.stations[8]]:river?Heng.plan.stations:[{...Shushan.entranceSpawn(22),name:'北门'},...Shushan.stations];
        const all=g=>g.concat(g.offscreen||[]);
        const log=[];
        let t=1;
        // A perched owl may face forward for an entire visit. Survey more
        // outings for the rear pose without forcing its orientation or gaze.
        // A hoopoe only shakes its bill after a failed probe. Allow further
        // forest outings if all visible attempts succeeded or raised the crest.
        // On the river, stone-hoppers and running birds use different sites.
        const visits=river?36:night?12:10;
        for(let run=0;run<visits&&stages.some(s=>!sightings[s]);run++){
          if(run){
            World.center(cam.place,null,!river);t=1;
            await World.preload(ids);
          }
          for(const st of stations){
            if(!stages.some(s=>!sightings[s]))break;
            Object.assign(cam,{x:st.x,z:st.z,y:World.footing(st.x,st.z)+1.62,mm:62,
              pitch:0,yaw:st.yaw,frame:1,sway:0,bob:0,walked:0,crouched:true,stance:1,flushRadius:3.1});
            t+=1;
            const near=all(World.flock(t)).filter(b=>ids.includes(b.id)&&!b.flight&&
              (night||String(b.key).startsWith('feed-')||String(b.key).startsWith('bank-')));
            if(st.name==='北门')near.sort((a,b)=>a.depth-b.depth);
            for(const a of near){
              const id=a.id;
              if(goals[id].every(s=>sightings[s]))continue;
              if(!stages.some(s=>!sightings[s]))break;
              if(!night&&Math.hypot(a.x-st.x,a.z-st.z)>60)continue;
              if(river&&a.key.startsWith('bank-')&&goals[1].every(s=>s==='跨石短跳'||sightings[s]))continue;
              if(id===4&&(!a.gait||st.name!=='北门'))continue;
              log.push([id,a.key,st.name]);
              for(let k=0;k<(river?60:18);k++){
                const angle=k*2.4,d=night?6:river?5.3+(k%12)*.79:id===4?5.35:5.6;
                const bearing=night?angle:k<6?[0,Math.PI,.3,-.3,Math.PI+.3,Math.PI-.3][k]:angle;
                const x=a.x+Math.sin(bearing)*d,z=a.z+Math.cos(bearing)*d;
                if(id===4&&near.some(o=>o.gait&&Math.hypot(o.x-x,o.z-z)<4.5))continue;
                const gap=Math.hypot(a.x-x,a.z-z);
                if(!World.clear(x,z,.35))continue;
                if(!night&&Math.abs(Math.cos(bearing))<.55)continue;
                const y=World.footing(x,z)+1.05;
                Object.assign(cam,{x,y,z,mm:Math.min(800,(id===1?13:night?22:43)*d),yaw:Math.atan2(a.x-x,z-a.z),
                  pitch:Math.atan2(a.y+.13-y,gap)});
                const first=World.flock(t),b=first.find(o=>o.key===a.key);
                if(!b||!World.focusPoint(b,first))continue;
                for(let j=0;j<240;j++){
                  t+=.055;
                  const g=World.flock(t),bird=g.find(o=>o.key===a.key);
                  if(!bird?.visible)continue;
                  if(bird.flight)break;
                  const bite=bird.gait?.bite;
                  const stage=night?(bird.rig?.plumage==='owl28'&&bird.pair?.length===2?'转头左眼':null):
                    id===4&&bird.stage==='啄食'?'树麻雀':
                    id===4&&bird.gait?.shell>.30&&bird.gait.shell<.73?'落壳':
                    id===9&&bite>.63&&bite<.79?'抛虫':
                    id===22&&bite>.48&&bite<.72&&sightings['翻找落叶']?'衔蚯蚓':bird.stage;
                  if(!stages.includes(stage)||sightings[stage]||!World.eyeVisible(bird,g)||bird.bodyFocus)continue;
                  if(night&&!(bird.eye===bird.pair[0]&&bird.eye[0]<bird.pair[1][0]))continue;
                  if(['探土','树麻雀','啄虫'].includes(stage)&&!(bird.gait?.dip>=.92))continue;
                  if(stage==='开冠'&&bird.action.crest<.94||stage==='翻找落叶'&&bird.gait.flick<.7)continue;
                  if(stage==='跨石短跳'&&bird.y<.27)continue;
                  if(stage==='抬头追虫'&&!(bird.gait?.midge>.14&&bird.gait.midge<.36))continue;
                  const {yaw,pitch,mm}=cam;
                  if(night)cam.mm=510;
                  else{
                    const d=Math.hypot(bird.x-x,bird.z-z);
                    Object.assign(cam,{yaw:Math.atan2(bird.x-x,z-bird.z),pitch:Math.atan2(bird.y+(id===4?.05:.09)-y,d),
                      mm:Math.min(800,(id===1||id===4?177:132)*d)});
                  }
                  const aimed=World.flock(t),subject=aimed.find(o=>o.key===a.key);
                  let shot,frame;
                  if(subject?.visible&&World.eyeVisible(subject,aimed)&&
                    (!night||subject.eye===subject.pair?.[0]&&subject.eye[0]<subject.pair?.[1]?.[0])){
                    World.draw(t,aimed,a.key,1,true);
                    frame=World.field.renderer.domElement.toDataURL('image/jpeg',.94);
                    shot=World.expose(t,a.key,cam.mm,false,evaluateShot,true);
                  }
                  Object.assign(cam,{yaw,pitch,mm});
                  if(!shot)continue;
                  if(!(await shot.image)?.src?.startsWith('data:image/'))throw Error('empty photo '+stage);
                  sightings[stage]={id,run,station:st.name,t:+t.toFixed(2),x,z,pair:bird.pair,frame};
                  if(goals[id].every(s=>sightings[s]))break;
                }
                break;
              }
            }
          }
        }
        return {sightings,log:log.slice(0,25),missing:stages.filter(s=>!sightings[s])};
      },site);
      for(const [name,{frame,...data}] of Object.entries(result.sightings)){
        if(out)fs.writeFileSync(out+'/'+name+'.jpg',Buffer.from(frame.split(',')[1],'base64'));
        console.log(name,data);
      }
      if(result.missing.length)console.log('missing',site,result.missing,result.log);
      assert.deepEqual(errors,[]);
      if(result.missing.length)process.exitCode=1;
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
