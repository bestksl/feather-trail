// Run with python3 tests/loopback.py tests/arrivals.cjs.
// Exercise the real maps, browser image decoding, hit tests and movement.
// The clock is stepped explicitly so a slow renderer cannot change the test.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
url.searchParams.set('map','woods');
url.searchParams.set('season','spring');

async function exercise(site){
  const check=(ok,msg)=>{if(!ok)throw Error('Map '+site+': '+msg)};
  const pending=birds.slice(30).filter(b=>b.place===site);
  const verified=[],rendered=new Set(),reports=[];
  const original=Math.random;
  let seed;
  function perch(b,base){
    const choices=site>=4?Shushan.spots(base,Wildlife.owlStop(b.id)):
      Wildlife.duck(b.id)?Trail.pools(base-7,site):
      site===3&&base===6?LakePark.bankSpots().concat(Trail.lakePosts,Trail.lake3Bank):Trail.perches(site);
    // Swimmers bob up and down around their local waterline.
    const tol=Wildlife.duck(b.id)?.015:1e-6;
    return choices.some(([x,y,z])=>Math.hypot(b.x-x,b.y-y,b.z-z)<tol);
  }
  function pose(id,t){
    const group=World.flock(t),b=group.find(o=>o.id===id);
    check(b&&[b.x,b.y,b.z,b.cx,b.cy,b.sw,b.sh,b.depth,...b.eye].every(Number.isFinite)
      &&b.sw>0&&b.sh>0&&b.eye.every(v=>v>0&&v<1),'invalid pose '+id+' at '+t);
    if(b.mode==='rest'){
      check(perch(b,birds[id].base),'invalid perch '+id);
      check(group.filter(a=>a.key===a.id).every(a=>a.id===id||a.mode!=='rest'||Math.hypot(a.x-b.x,a.z-b.z)>1.52),'overlap '+id);
    }else if(b.flight){
      check(b.rig.geometry.userData.species===id&&[0,1,2].includes(b.wing),'bad flight mesh '+id);
    }else check(b.mode==='swim'&&Wildlife.duck(id),'invalid swim '+id);
    return b;
  }
  // A valid perch may be occluded from the spawn point. Try walking positions
  // around it before declaring it inaccessible to the camera.
  function focus(b,t){
    const viewpoints=[[cam.x,cam.z]];
    for(const r of [5,9,16])for(let i=0;i<12;i++)
      viewpoints.push([b.x+r*Math.sin(i*Math.PI/6),b.z+r*Math.cos(i*Math.PI/6)]);
    for(const [x,z] of viewpoints){
      if(!World.clear(x,z)||Math.hypot(x-b.x,z-b.z)<1.7)continue;
      Object.assign(cam,{x,z,y:1.62+Trail.floor(x,z,site),yaw:Math.atan2(b.x-x,z-b.z),pitch:0});
      cam.pitch=World.bearing(b.x,b.y,b.z).el;
      for(let i=0;i<3;i++){
        b=World.flock(t).find(o=>o.id===b.id);
        [cam.yaw,cam.pitch]=World.point(b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh);
      }
      b=pose(b.id,t);
      if(World.onBird(b,...World.sight()))return b;
    }
  }
  function render(b,t){
    World.draw(t,[b],b.id,1);
    check($('scene').getContext('webgl2').getError()===0,'GPU error '+b.id);
  }
  try{
    while(pending.length){
      Atlas.follow(pending[0].id);
      const season=Atlas.season;
      if(!ready||site!==cam.place||site>=4&&cam.season!==season)await locationChange(site);
      check(ready&&cam.place===site,'load failure');
      ready=false; // pause the wall-clock RAF and scheduled encounter draws
      const lineup=Wildlife.lineup(site,season);
      await World.preload(lineup);
      const batch=pending.filter(b=>Wildlife.present(b.id,season));
      check(batch.length,'no eligible season for '+pending[0].id);
      const denied=birds.slice(30).filter(b=>!Wildlife.visits(site,b.id)||!Wildlife.present(b.id,season));
      Wildlife.reset(site,false,season);
      for(const b of denied)check(!Wildlife.exchange(b.id),'wrong site or season allowed '+b.id);
      const visitors=[];
      let flights=0,swims=0,retries=0;
      for(const bird of batch){
        const {id,base}=bird;
        const old=visitors.length===3?visitors[0]:undefined;
        check(Wildlife.flightModel(id)===(bird.flight??base),'motion mismatch '+id);
        await World.preload([id]);
        let status='no available perch';
        for(let trial=0;trial<6;trial++){
          seed=(id*7133+trial*569+17)>>>0;
          Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
          World.home();
          Wildlife.reset(site,false,season);
          Wildlife.populate(lineup);
          check(lineup.every(k=>Wildlife.ids().includes(k)),'missing resident before '+id);
          // Recreate a full complement of rotating visitors, even when the
          // preceding three all use the same type of perch as the next one.
          if(!visitors.every(k=>Wildlife.exchange(k)))continue;
          if(!Wildlife.exchange(id,old))continue;
          check(!Wildlife.ids().includes(old)&&!Wildlife.exchange(id),'failed exchange '+id);
          check(Wildlife.ids().length===lineup.length+Math.min(3,visitors.length+1),'lost bird '+id);
          const forest=Shushan.stations[Wildlife.owlStop(id)];
          if(forest)Object.assign(cam,{x:forest.x,z:forest.z,y:Shushan.floor(forest.x,forest.z)+1.62});
          const start=pose(id,0);
          check(start.mode==='rest','did not start at rest '+id);
          const aimed=focus(start,0);
          if(!aimed){status='occluded';continue}
          const sample=!rendered.has(bird.flight??base);
          if(sample)render(aimed,0);
          Wildlife.launch(id,0,cam);
          let mode;
          for(let step=1;step<=360;step++){
            const t=step*.25;
            Wildlife.step(t);
            const b=pose(id,t);
            if(!mode&&b.mode!=='rest'){
              mode=b.mode;
              if(sample&&b.flight){
                const flying=focus(b,t);
                if(flying){render(flying,t);rendered.add(bird.flight??base)}
              }
            }
            if(mode&&b.mode==='rest'){
              check(Math.hypot(b.x-start.x,b.z-start.z)>2.3,'no displacement '+id);
              if(mode==='flight')flights++;else swims++;
              retries+=trial;status='ok';break;
            }
          }
          if(status==='ok')break;
          status='no successful transfer';
        }
        Math.random=original;
        check(status==='ok',bird.name+' #'+id+' '+status);
        if(old!=null)visitors.shift();
        visitors.push(id);verified.push(id);pending.splice(pending.indexOf(bird),1);
        World.trim();
      }
      reports.push({site,season,verified:batch.length,flights,swims,retries});
    }
    return {verified,reports};
  }finally{Math.random=original}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  try{
    const page=await browser.newPage({viewport:{width:800,height:450}}),errors=[],verified=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready);
    assert.equal(await page.evaluate(()=>birds.length),420);
    for(let site=0;site<6;site++){
      const result=await page.evaluate(exercise,site);
      verified.push(...result.verified);
      for(const row of result.reports)console.log(row);
    }
    assert.deepEqual(verified.sort((a,b)=>a-b),Array.from({length:390},(_,i)=>30+i));
    assert.deepEqual(errors,[]);
    console.log('All 390 species reached legal perches, eye AF and a new landing.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
