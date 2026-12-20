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
      // Flood the real walkable surface at half-metre intervals over the
      // park's declared bounds (expanded parks are no longer 144 m square).
      const park=Trail.parks[cam.place];
      const b=cam.place===7?Heng.bounds:park.bounds||{x0:-75,z0:(park.cz||0)-75,x1:75,z1:(park.cz||0)+75};
      const w=Math.ceil((b.x1-b.x0)*2)+4,h=Math.ceil((b.z1-b.z0)*2)+4,grid=new Uint8Array(w*h);
      const index=(x,z)=>{const i=Math.round((x-b.x0)*2)+2,j=Math.round((z-b.z0)*2)+2;return i+j*w};
      const queue=[index(cam.x,cam.z)];grid[queue[0]]=1;
      for(let i=0;i<queue.length;i++){
        const a=queue[i],ix=a%w,iz=(a-ix)/w;
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const jx=ix+dx,jz=iz+dz;
          if(jx<0||jx>=w||jz<0||jz>=h)continue;
          const n=jz*w+jx;
          if(grid[n])continue;
          const x=b.x0+(jx-2)/2,z=b.z0+(jz-2)/2;
          if(!Trail.walkable(x,z,cam.place)){grid[n]=2;continue}
          grid[n]=1;queue.push(n);
        }
      }
      return {area:queue.length/4,stops:park.stations.map(s=>[s.name,World.clear(s.x,s.z),grid[index(s.x,s.z)]])};
    });
    console.log(map,width,JSON.stringify(survey));
    assert.ok(survey.area>10000);
    assert.ok(survey.area>50000,'expanded walkable area '+survey.area);
    assert.ok(survey.stops.every(s=>s[1]&&s[2]===1));
    await p.waitForTimeout(350);
    for(let i=0;i<survey.stops.length;i++){
      if(touch)await tap('#minimap');else await p.keyboard.press('n');
      if(!i){await tap('#mapIn');await tap('#mapFollow');await tap('#mapOut')}
      await tap('#mapStops');
      if(!i)await photo('map');
      await tap('[data-stop="'+i+'"]');
      await require('./finish-walk.cjs')(p,i);
      await p.waitForTimeout(320);
      const state=await p.evaluate(i=>{
        const s=Trail.parks[cam.place].stations[i];
        return [!dialog.open&&Math.hypot(cam.x-s.x,cam.z-s.z)<.14&&World.clear(cam.x,cam.z),group.filter(b=>Math.hypot(b.x-cam.x,b.z-cam.z)<32).length];
      },i);
      console.log(map,i,state);assert.ok(state[0]);assert.ok(state[1]>0,`no birds within 32 m of ${map} station ${i}`);
      await photo('stop'+i);
    }
    if(map==='hengpaitou'){
      await tap('#minimap');await tap('#mapStops');await tap('[data-stop="1"]');
      await require('./finish-walk.cjs')(p,1);
      await p.waitForFunction(()=>group.some(b=>b.key==='soar-174')&&group.some(b=>b.key==='soar-160'),null,{timeout:18000});
      // 12 residents, 4 visiting river birds and 2 raptors.
      assert.equal(await p.evaluate(()=>localBirds(cam.place).length),18);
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
