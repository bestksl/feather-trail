// node tests/isolated.cjs tests/bird-water-browser.cjs http://127.0.0.1:60985/ [output dir] [--baseline]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]),dir=process.argv[3],baseline=process.argv.includes('--baseline'),seed=641220;
assert.equal(url.hostname,'127.0.0.1');
if(dir)fs.mkdirSync(dir,{recursive:true});
function snapshot(){
  return {at:clock,build:document.documentElement.dataset.build,cam:[cam.x,cam.z,cam.yaw,cam.pitch],
    birds:Wildlife.ids().map(id=>{
      const {x,y,z,mode}=Wildlife.sample(id,clock);
      return {id,name:World.birds[id].name,x,y,z,mode,visible:group.find(b=>b.id===id)?.visible,
        margin:Heng.waterDist(x,z),above:y-Heng.waterAt(x,z)};
    })};
}
(async()=>{
  const browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'});
  const errors=[],records=[];
  let motion;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
  await page.addInitScript(s=>{Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)},seed);
  try{
    const res=await page.goto(url.origin+'/?map=hengpaitou&season=summer',{waitUntil:'domcontentloaded'});
    const version=await page.evaluate(async()=>(await fetch('/version.json')).json());
    assert.equal(res.headers()['x-game-build'],version.build);
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open&&cam.place===7);
    for(const id of [null,5,3,8]){
      if(id!==null){
        await page.click('#minimap');await page.click('#mapStops');
        const button=page.locator('[data-stop="'+id+'"]');
        await button.locator('strong').innerText();await button.click();
        await page.waitForFunction(()=>!dialog.open&&!travel);
        if(!baseline)await require('./finish-walk.cjs')(page,id);
      }
      const before=await page.evaluate(snapshot);
      await page.screenshot({path:dir?path.join(dir,'heng-'+(id??'entry')+'.png'):undefined});
      const after=await page.evaluate(snapshot);
      records.push({id,before,after});
      assert.equal(before.build,version.build);
      console.log(version.build,id,[before,after].map(r=>r.birds.filter(b=>[4,13].includes(b.id))
        .map(b=>[b.id,b.x,b.y,b.z,b.mode,b.visible,b.margin,b.above])));
    }
    // Art loading order can change which of the candidates the seeded roll
    // selects. Assert both reported anchors directly as well as live actors.
    const points=await page.evaluate(()=>[4,13].map(id=>Heng.birds(id)));
    for(const [i,x,y,z] of [[0,-6,6.7,123],[1,-33,5.53,58]]){
      assert.equal(points[i].some(p=>p[0]===x&&p[2]===z&&Math.abs(p[1]-y)<1e-5),baseline);
    }
    const observed=records.flatMap(r=>[...r.before.birds,...r.after.birds]);
    const rest=id=>observed.filter(b=>b.id===id&&b.mode==='rest');
    for(const id of [4,13]){
      assert.ok(rest(id).length,'missing resident '+id);
      if(!baseline)assert.ok(rest(id).every(b=>b.margin>0&&b.above>0),'wet perch '+id);
    }
    if(!baseline){
      assert.ok(observed.some(b=>[7,8].includes(b.id)&&b.margin<0&&Math.abs(b.above)<.03));
      assert.ok(observed.some(b=>b.id===26&&b.margin<=0&&b.above>0));
      motion=await page.evaluate(()=>{
        const out={flights:[],landings:[],swims:0,errors:[]},flight=new Set();
        for(let i=0;i<=2400;i++){
          const t=clock+i*.1;
          Wildlife.step(t);
          for(const id of Wildlife.ids()){
            const {mode,x,y,z}=Wildlife.sample(id,t),margin=Heng.waterDist(x,z);
            const point={id,t,x,y,z,mode,margin};
            if(mode==='swim'){
              out.swims++;
              if(!Wildlife.duck(id)||margin>=0||Heng.deckAt(x,z))out.errors.push(point);
            }
            if(![1,4,13].includes(id))continue;
            if(mode==='flight'){
              if(!flight.has(id))out.flights.push(point);
              flight.add(id);
            }else{
              if(flight.delete(id))out.landings.push(point);
              if(margin<=0||y<=Heng.waterAt(x,z))out.errors.push(point);
            }
          }
        }
        return out;
      });
      assert.deepEqual(motion.errors,[]);
      for(const id of [4,13])assert.ok(motion.landings.some(b=>b.id===id),'no return '+id);
      assert.ok(motion.swims>0);
    }
    assert.deepEqual(errors,[]);
  }finally{
    if(dir)fs.writeFileSync(path.join(dir,'seed-'+seed+'.json'),JSON.stringify({seed,records,motion,errors},null,2));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
