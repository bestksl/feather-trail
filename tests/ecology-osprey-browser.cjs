// Follow the live fish schools from map stations, including misses and occlusions.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=new URL(process.argv[2]);assert.equal(base.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  const out=process.env.ECOLOGY_PROOF;
  if(out)fs.mkdirSync(out,{recursive:true});
  try{
    for(const version of [5,4]){
      const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      await p.addInitScript(()=>{
        let seed=10871;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      });
      await p.goto(base.origin+'/?map=shushan&v='+version+'&season=summer',{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
      const result=await p.evaluate(async version=>{
        FramePace.frame=()=>false;PeerDemo.mode('off');lower(true);Pursuit.reset();clearFocus();
        if(!!Shushan.v5!==(version===5))throw Error('wrong map');
        await World.preload([160]);
        const records=[];
        for(const st of Shushan.stations.filter(s=>['蜀峰湾','南湖栈桥','西扩北塘','桃花岛'].includes(s.name))){
          const survey={...st,place:4};
          Object.assign(cam,{frame:1,sway:0,bob:0,walked:0});
          const stages={};
          // The renderer normally discards an off-screen flight. Read the
          // same unculled pose solely to aim the lens before taking a shot.
          for(let i=0;i<3000;i++){
            const t=i/10,g=[];
            Soaring.append(g,t,survey,(_,t,a,key)=>({...a,key,visible:true}),birds);
            const a=g.find(o=>o.key==='hunt-160'),stage=a?.action.stage;
            if(!a||!['俯冲','携鱼爬升','悬停'].includes(stage)||stages[stage]||a.action.impact>1.2)continue;
            const age=a.action.impact;
            if(stage==='俯冲'&&age<-.8||stage==='携鱼爬升'&&age<.48)continue;
            // The station marker itself can be behind trees or a raised deck.
            // Search the real bank, then recheck the active school after moving.
            const {hitX,hitZ}=a.action;
            for(let j=0;j<828;j++){
              const radius=9+Math.floor(j/36)*1.8,theta=j*Math.PI/18;
              const x=hitX+radius*Math.sin(theta),z=hitZ-radius*Math.cos(theta);
              if(!Shushan.walkable(x,z)||!World.clear(x,z,.34))continue;
              const y=World.footing(x,z)+1.62;
              if(Math.abs(y-Shushan.basin(hitX,hitZ).y)>4.5)continue;
              Object.assign(cam,{x,y,z});
              const dx=a.x-x,dz=a.z-z,d=Math.hypot(dx,dz);
              Object.assign(cam,{yaw:Math.atan2(dx,-dz),pitch:Math.atan2(a.y-y,d),mm:Math.min(800,d*21)});
              const group=World.flock(t),b=group.find(o=>o.key===a.key);
              if(!b?.visible||b.stage!==stage||b.action.hitX!==hitX||!World.eyeVisible(b,group)||b.bodyFocus)continue;
              World.draw(t,group,b.key,1,true);
              const frame=World.field.renderer.domElement.toDataURL('image/jpeg',.93);
              const shot=World.expose(t,b.key,cam.mm,true,evaluateShot,true);
              if(!shot||!(await shot.image)?.src?.startsWith('data:image/'))continue;
              stages[stage]={frame,t,x,y,z};break;
            }
            if(Object.keys(stages).length===3)break;
          }
          records.push({station:st.name,stages});
        }
        return records;
      },version);
      for(const {station,stages} of result){
        for(const [key,{frame,...pos}] of Object.entries(stages)){
          if(out)fs.writeFileSync(out+'/v'+version+station+key+'.jpg',Buffer.from(frame.split(',')[1],'base64'));
          console.log(version,station,key,pos);
        }
      }
      assert.deepEqual(errors,[]);
      for(const name of version===5?['蜀峰湾','桃花岛','西扩北塘']:['蜀峰湾','南湖栈桥']){
        const record=result.find(r=>r.station===name);
        assert.ok(record&&Object.keys(record.stages).length===3,'incomplete views '+version+name);
      }
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
