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
  await p.tap('#minimap');await p.tap('#mapStops');await p.tap('[data-stop="5"]');
  await p.waitForFunction(()=>!dialog.open&&cam.x<-42);
  const shot=async(name,yaw,pitch)=>{
    if(yaw!=null)await p.evaluate(([yaw,pitch])=>{cam.yaw=yaw;cam.pitch=pitch;World.project()},[yaw,pitch]);
    await p.waitForTimeout(490);
    const state=await p.evaluate(()=>[cam.place,cam.season,cam.y,group.filter(b=>b.flight&&b.visible).length]);
    assert.equal(state[0],map==='night'?5:4);
    if(name==='summit')assert.equal(state[2],35.62);
    console.log(map,season,name,state);
    await p.screenshot({path:path.join(root,map+'-'+season+'-'+name+'.jpg'),quality:92});
  };
  await shot('summit');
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
    await p.tap('#minimap');await p.tap('#mapStops');await p.tap('[data-stop="4"]');await shot('north');
  }
  assert.deepEqual(errors,[]);await p.close();
  if(process.env.SHORT&&map==='night')break;
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
