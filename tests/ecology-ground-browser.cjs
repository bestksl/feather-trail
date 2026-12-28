// Exercise an actual default entrance using only the walking input.
// Separate park surveys observe the game's own patch constructor.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=new URL(process.argv[2]);
assert.equal(base.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  const proof=process.env.ECOLOGY_PROOF;
  if(proof)fs.mkdirSync(proof,{recursive:true});
  try{
    for(const site of ['shushan','orchard','niujiao','autumn','woods','laoshan']){
      const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(-240))});
      await page.addInitScript(()=>{
        let seed=10871;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      });
      await page.goto(base.origin+'/?map='+site+'&season=summer',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
      if(site==='shushan'){
        const start=await page.evaluate(async()=>{
          await World.preload([4]);
          const sample=World.flock,times={},stages=new Set();
          window.walkReport=()=>({times,stages:[...stages],walked:cam.walked});
          World.flock=function(...args){
            const frame=sample(...args);
            for(const b of frame){
              if(!b.visible||b.id!==4||!String(b.key).startsWith('feed-'))continue;
              stages.add(b.stage);
              const row=times[b.key]??={};
              if(b.stage==='抬头警戒')row.warn??=args[0];
              if(row.fly&&b.stage==='啄食')row.resumed??=args[0];
              if(b.flight)row.fly??=args[0];
              else if(row.fly)row.landed??=args[0];
              else if(b.stage==='啄食'&&World.eyeVisible(b,frame))row.peck??=args[0];
            }
            return frame;
          };
          return {v5:Shushan.v5,gate:cam.entrance,birds:group.filter(b=>b.id===4).map(b=>[b.key,b.visible,b.stage,b.depth,b.sy])};
        });
        console.log(site,start);
        await page.waitForTimeout(3100);
        if(proof)await page.screenshot({path:proof+'/north.jpg'});
        await page.keyboard.down('ArrowUp');
        await page.waitForTimeout(1430);
        await page.keyboard.up('ArrowUp');
        await page.waitForTimeout(4100);
        const {times,stages,walked}=await page.evaluate(()=>walkReport());
        console.log({times,stages,walked});
        const seen=Object.values(times);
        assert.ok(start.v5&&walked>1&&seen.some(a=>a.peck>=0));
        assert.ok(seen.some(a=>a.warn<a.fly));
        assert.ok(new Set(seen.map(a=>a.fly).filter(Number.isFinite)).size>=2);
        assert.ok(new Set(seen.map(a=>a.warn).filter(Number.isFinite)).size>=2);
        assert.ok(!seen.some(a=>a.resumed),'returned while patch was still guarded');
        await page.keyboard.down('ArrowDown');
        await page.waitForTimeout(1900);
        await page.keyboard.up('ArrowDown');
        await page.waitForFunction(()=>Object.values(walkReport().times).some(r=>r.resumed>r.fly),null,{timeout:20000});
        const resumed=await page.evaluate(()=>walkReport().times);
        console.log('After the retreat',resumed);
        if(proof)await page.screenshot({path:proof+'/north-return.jpg'});
      }else{
        const stats=await page.evaluate(()=>{
          FramePace.frame=()=>false;
          const original=FieldFlock.trailFlock,visits=[];
          FieldFlock.trailFlock=(...args)=>{
            const birds=original(...args);
            if(birds.length){
              for(const b of birds){
                if(!args[1].includes(b.refuge)||!World.clear(b.home[0],b.home[2],.28))throw Error('no contact '+b.home);
                // Recheck every alternate landing strip, including both
                // directions the sparrow may face after returning.
                for(const strip of b.fields??[b.spots])for(const [x,,z] of strip){
                  for(const [dx,dz] of [[0,0],[.28,-.092],[.28,.092],[.56,0]]){
                    if(!args[3](x+dx,z+dz))throw Error('invalid hopping lane '+[x+dx,z+dz]);
                  }
                }
              }
              const [x,,z]=birds[0].home;
              const names=cam.place===6?Ferry.stops[0].map(([name,x,z])=>({name,x,z})):Trail.parks[cam.place].stations;
              const near=s=>Math.hypot(s.x-x,s.z-z);
              visits.push({n:birds.length,place:names.slice().sort((a,b)=>near(a)-near(b))[0].name});
            }
            return birds;
          };
          for(let j=0;j<40;j++)World.center(cam.place);
          FieldFlock.trailFlock=original;
          return {groups:visits.length,n:[...new Set(visits.map(a=>a.n))],near:[...new Set(visits.map(a=>a.place))]};
        });
        console.log(site,stats);
        assert.ok(stats.groups>0&&stats.groups<40);
      }
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
