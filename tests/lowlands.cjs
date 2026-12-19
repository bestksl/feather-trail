const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=new URL(process.env.TEST_URL||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
async function run(browser,width,height,map){
  const touch=width<1000;
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce',offline:url.protocol==='file:'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))errors.push(m.text().slice(0,500))});
  const tap=sel=>p.locator(sel)[touch?'tap':'click']({timeout:4000});
  const photo=name=>process.env.XY_CAPTURE&&p.screenshot({type:'jpeg',quality:91,scale:'css',
    path:path.join(process.env.XY_CAPTURE,map+width+'-'+name+'.jpg')});
  try{
    url.search='?map='+map;
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&group.length>=3,null,{timeout:90000});
    await photo('entry');
    const survey=await p.evaluate(()=>{
      // Flood the real walkable surface at half-metre intervals. The grid covers
      // ±150 m so the enlarged 横排头 (and any future lowland) fits.
      const park=Trail.parks[cam.place],n=600,off=300,grid=new Uint8Array(n*n);
      const index=(x,z)=>Math.round((z-park.cz)*2+off)*n+Math.round(x*2+off);
      const queue=[index(cam.x,cam.z)];grid[queue[0]]=1;
      for(let i=0;i<queue.length;i++){
        const a=queue[i],ix=a%n,iz=(a-ix)/n;
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const jx=ix+dx,jz=iz+dz;
          if(jx<0||jx>=n||jz<0||jz>=n)continue;
          const b=jz*n+jx;
          if(grid[b])continue;
          const x=(jx-off)/2,z=park.cz+(jz-off)/2;
          if(!World.clear(x,z)){grid[b]=2;continue}
          grid[b]=1;queue.push(b);
        }
      }
      return {area:queue.length/4,stops:park.stations.map(s=>[s.name,World.clear(s.x,s.z),grid[index(s.x,s.z)]])};
    });
    console.log(map,width,JSON.stringify(survey));
    assert.ok(survey.area>10000);
    assert.ok(survey.stops.every(s=>s[1]&&s[2]===1));
    await p.waitForTimeout(350);
    for(let i=0;i<survey.stops.length;i++){
      if(touch)await tap('#minimap');else await p.keyboard.press('n');
      if(!i){await tap('#mapIn');await tap('#mapFollow');await tap('#mapOut')}
      await tap('#mapStops');
      if(!i)await photo('map');
      await tap('[data-stop="'+i+'"]');
      await p.waitForTimeout(320);
      const state=await p.evaluate(i=>{
        const s=Trail.parks[cam.place].stations[i];
        return [!dialog.open&&cam.x===s.x&&cam.z===s.z&&World.clear(cam.x,cam.z),group.filter(b=>Math.hypot(b.x-cam.x,b.z-cam.z)<32).length];
      },i);
      console.log(map,i,state);assert.ok(state[0]);assert.ok(state[1]>0,`no birds within 32 m of ${map} station ${i}`);
      await photo('stop'+i);
    }
    if(map==='hengpaitou'){
      await tap('#minimap');await tap('#mapStops');await tap('[data-stop="1"]');
      await p.waitForFunction(()=>group.some(b=>b.key==='soar-174')&&group.some(b=>b.key==='soar-160'),null,{timeout:18000});
      assert.equal(await p.evaluate(()=>localBirds(cam.place).length),17);
      await tap('#task');await tap('[data-id="174"]');
      await p.waitForFunction(()=>target===174&&!dialog.open);
      await photo('raptors');
    }
    assert.deepEqual(errors,[]);
  }catch(e){await photo('err');throw e}finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch();
  try{for(const [w,h] of [[844,390],[1280,720],[320,568]])for(const map of (process.env.TEST_MAP?[process.env.TEST_MAP]:['niujiao','autumn','hengpaitou'])){
    try{await run(b,w,h,map)}catch(e){console.error(map,w,e);process.exitCode=1}
  }}finally{await b.close()}
})()
