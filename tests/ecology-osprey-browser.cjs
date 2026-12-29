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
        let sequence=false,recovery=false;
        for(const st of Shushan.stations.filter(s=>['蜀峰湾','南湖栈桥','西扩北塘','桃花岛'].includes(s.name))){
          const survey={...st,place:4};
          Object.assign(cam,{frame:1,sway:0,bob:0,walked:0});
          const stages={},detail={};
          // The renderer normally discards an off-screen flight. Read the
          // same unculled pose solely to aim the lens before taking a shot.
          for(let i=0;i<3000;i++){
            const t=i/10,g=[];
            Soaring.append(g,t,survey,(_,t,a,key)=>({...a,key,visible:true}),birds);
            const a=g.find(o=>o.key==='hunt-160'),stage=a?.action.stage;
            const seek=stage==='携鱼爬升'&&!sequence&&st.name==='蜀峰湾';
            const empty=stage==='空爪甩水'&&!recovery;
            if(!a||!empty&&!['俯冲','携鱼爬升','悬停'].includes(stage)||(stages[stage]&&!seek)||a.action.impact>1.2)continue;
            const age=a.action.impact;
            if(stage==='俯冲'&&age<-.8||stage==='携鱼爬升'&&age<.48)continue;
            // The station marker itself can be behind trees or a raised deck.
            // Search the real bank, then recheck the active school after moving.
            const {hitX,hitZ}=a.action;
            // Follow both outcomes continuously from walkable banks.
            if(empty&&age<.55||seek&&age<.59&&Math.abs(a.action.ankleYaw)>.37){
              const hit=t-age;
              const series=empty?[['甩水一',.46],['甩水二',.65],['回旋',2.6],['瞄准',-2.7],['收脚',-1]]:
                [['出水',.31],['调鱼',.77],['顺鱼',1.57]];
              if(empty){
                const bank=[];
                Soaring.append(bank,hit+2.6,survey,(_,t,p,key)=>({...p,key,visible:true}),birds);
                if(!bank.some(b=>b.key===a.key&&b.action.stage==='回旋巡水'))continue;
              }
              for(let j=0;j<800;j++){
                const radius=10+Math.floor(j/8)*.45;
                const theta=Math.atan2(a.dx,-a.dz)+(j%2?1:-1)*(1.23+.15*Math.floor(j%8/2));
                const x=hitX+radius*Math.sin(theta),z=hitZ-radius*Math.cos(theta);
                if(!Shushan.walkable(x,z)||!World.clear(x,z,.34))continue;
                const y=World.footing(x,z)+1.62;
                if(Math.abs(y-Shushan.basin(hitX,hitZ).y)>4.5)continue;
                const frames={};
                for(const [name,delta] of series){
                  const tick=hit+delta,all=[];
                  Soaring.append(all,tick,survey,(_,t,p,key)=>({...p,key,visible:true}),birds);
                  const p=all.find(o=>o.key===a.key);
                  const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
                  const span=delta<0?Math.hypot(d,p.y-y):d;
                  Object.assign(cam,{x,y,z,yaw:Math.atan2(dx,-dz),pitch:Math.atan2(p.y+.19-y,d),mm:Math.min(1200,span*48)});
                  const g=World.flock(tick),b=g.find(o=>o.key===a.key);
                  if(!b?.visible||!!b.fish===empty||b.action.hitX!==hitX||!World.eyeVisible(b,g)||b.bodyFocus)break;
                  World.draw(tick,g,b.key,1,true);
                  const mesh=World.field.scene.children.find(o=>o.visible&&o.userData?.feet?.isInstancedMesh&&o.userData?.runoff);
                  if(!mesh||!!mesh.userData.prey?.visible===empty||mesh.userData.runoff.visible!==(delta>0&&delta<1))break;
                  if(empty&&mesh.userData.feet.visible!==(delta===-2.7||delta>0&&delta<1))break;
                  const fish=mesh.userData.prey;
                  // An unobstructed eye can still leave the catch behind a
                  // post. Verify the head, centre and tail of the fish.
                  if(!empty&&![-.44,0,.34].every(u=>World.peerSight(cam,fish.localToWorld(new THREE.Vector3(u,0,0)))))break;
                  const frame=World.field.renderer.domElement.toDataURL('image/jpeg',.96);
                  const shot=World.expose(tick,b.key,cam.mm,true,evaluateShot,true);
                  if(!shot||!(await shot.image)?.src?.startsWith('data:image/'))break;
                  frames[name]={frame,t:tick,x,y,z,mm:cam.mm,yaw:b.action.ankleYaw,
                    stage:b.action.stage,bank:b.action.bank,kick:b.action.kick,grip:b.action.grip,
                    drops:mesh.userData.runoff.visible?mesh.userData.runoff.count:0};
                }
                if(Object.keys(frames).length===series.length){
                  if(empty)recovery=true;else sequence=true;
                  Object.assign(detail,frames);break;
                }
              }
            }
            if(empty)continue;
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
            if(Object.keys(stages).length===3&&recovery&&(sequence||st.name!=='蜀峰湾'))break;
          }
          records.push({station:st.name,stages,detail});
        }
        return records;
      },version);
      for(const {station,stages,detail} of result){
        for(const [key,{frame,...pos}] of Object.entries({...stages,...detail})){
          if(out)fs.writeFileSync(out+'/v'+version+station+key+'.jpg',Buffer.from(frame.split(',')[1],'base64'));
          console.log(version,station,key,pos);
        }
      }
      assert.deepEqual(errors,[]);
      const miss=result.find(r=>r.detail.回旋)?.detail;
      assert.ok(miss&&miss.甩水一.kick*miss.甩水二.kick<0&&miss.回旋.stage==='回旋巡水','missing recovery');
      const series=result.find(r=>r.station==='蜀峰湾').detail;
      assert.ok(series.出水&&series.调鱼&&series.顺鱼&&Math.abs(series.顺鱼.yaw)<.04,'missing transition');
      for(const name of version===5?['蜀峰湾','桃花岛','西扩北塘']:['蜀峰湾','南湖栈桥']){
        const record=result.find(r=>r.station===name);
        assert.ok(record&&Object.keys(record.stages).length===3,'incomplete views '+version+name);
      }
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
