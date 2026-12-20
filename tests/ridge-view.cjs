const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const root=process.env.XY_CAPTURE||path.resolve('work/shushan');
 require('node:fs').mkdirSync(root,{recursive:true});
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
 try{
 for(const [map,season] of [['shushan','summer'],['night','autumn'],['shushan','winter'],['shushan','autumn'],['shushan','spring']]){
  const p=await browser.newPage({viewport:{width:940,height:460},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
  p.on('console',m=>{if(/Shader Error|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,230))});
  await p.addInitScript(()=>{localStorage.setItem('xy:aiSquad','');localStorage.setItem('xy:gyroEnabled','off')});
  await p.goto(process.argv[2]+'?map='+map+'&season='+season,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place>=4);
  const baseHaze=await p.evaluate(()=>World.field.scene.fog.density);
  await p.tap('#minimap');await p.tap('#mapStops');await p.tap('[data-stop="5"]');
  await require('./finish-ride.cjs')(p,5);
  await p.waitForFunction(()=>!dialog.open&&cam.x===Shushan.stations[5].x&&cam.z===Shushan.stations[5].z);
  const shot=async(name,yaw,pitch)=>{
    if(yaw!=null)await p.evaluate(([yaw,pitch])=>{cam.yaw=yaw;cam.pitch=pitch;World.project()},[yaw,pitch]);
    await p.waitForTimeout(490);
    const state=await p.evaluate(()=>[cam.place,cam.season,cam.y,group.filter(b=>b.flight&&b.visible).length]);
    assert.equal(state[0],map==='night'?5:4);
    if(name==='summit')assert.equal(state[2],71.62);
    console.log(map,season,name,state);
    await p.screenshot({path:path.join(root,map+'-'+season+'-'+name+'.jpg'),quality:92});
  };
  await shot('summit');
  assert.ok(await p.evaluate(()=>{
    // A downward ray to the opposite shore must clear the observation rail.
    const edge=-45.5+7.4*Math.sqrt(1-(cam.z/10.5)**2);
    const sight=cam.y-(cam.y+.24)*(edge-cam.x)/(48-cam.x);
    return World.clear(cam.x,cam.z)&&cam.x<edge&&sight>Shushan.peak+1.16;
  }),'summit stop should overlook the bay rather than the deck');
  if(season==='summer'&&map==='shushan'){
    await shot('west',-Math.PI/2,-.13);await shot('back',3.8,-.08);await shot('side',.2,-.21);await shot('below',1.58,-.64);
    const end=await p.evaluate(()=>{
      for(let i=0;i<220&&cam.x>-75.7;i++){
        const z=Shushan.ridgePath(Math.min(-48,cam.x-.45));
        cam.yaw=Math.atan2(-.45,cam.z-z);
        World.walk(0,1,.08,false);
      }
      return cam.x;
    });
    assert.ok(end<-75.5,'west path blocked at '+end);
    await shot('return',1.63,.07);
    await p.tap('#minimap');await p.tap('#mapStops');await p.tap('[data-stop="4"]');
    await require('./finish-ride.cjs')(p,4);await shot('north');
  }
  const clear=await p.evaluate(()=>{
    const {x,z,deckOut}=Shushan.tower,r=deckOut-.38;
    cam.x=x+r*Math.cos(.32);cam.z=z+r*Math.sin(.32);
    cam.y=Shushan.floor(cam.x,cam.z)+1.62;
    return World.clear(cam.x,cam.z)&&Math.abs(cam.y-Shushan.tower.top-1.62)<.01;
  });
  assert.ok(clear,'gallery lookout must be walkable');
  await shot('gallery',Math.PI/2,-.49);
  const bay=await p.evaluate(()=>{
    const {scene,camera}=World.field;
    const objects=['',' park',' waterfront',' skyline'].map(s=>scene.getObjectByName('Shufeng Bay'+s));
    // The skyline and bay exceed the vegetation budget even when looking
    // straight east. Both must reach the renderer from the upper gallery.
    const seen=objects.map(()=>false);
    objects.forEach((part,i)=>part.onAfterRender=()=>{seen[i]=true});
    return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
      resolve({seen,haze:scene.fog.density,far:camera.far});
    })));
  });
  assert.ok(bay.haze<baseHaze&&bay.far===165&&bay.seen.every(Boolean),JSON.stringify(bay));
  await shot('gallery-north',.64,-.47);
  assert.deepEqual(errors,[]);await p.close();
  if(process.env.SHORT&&map==='night')break;
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
