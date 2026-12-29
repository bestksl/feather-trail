// node tests/isolated.cjs tests/waterfowl.cjs
// Reuse the actual camera, shaders, focus mask and clock in a fresh browser.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.env.TEST_URL||process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.hostname==='127.0.0.1');
url.search='?map=hengpaitou&season=summer';
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/Shader Error/.test(m.text()))errors.push(m.text())});
    await p.addInitScript(()=>{
      let seed=9321;
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    });
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===7&&!dialog.open);
    const result=await p.evaluate(async()=>{
      await World.preload([7,8,49]);
      Wildlife.reset(7,false);
      Wildlife.populate([7,8]);
      let tips=0,banks=0,returned=0,flights=0;
      const ashore=new Set();
      for(let j=0;j<6000;j++){
        const t=j*.15;
        Wildlife.step(t);
        for(const id of [7,8]){
          const a=Wildlife.sample(id,t);
          if(a.water?.feed>.94&&!a.water.dive)tips++;
          if(a.mode==='flight'){flights++;continue}
          if(!a.water){
            if(!Heng.walkable(a.x,a.z)||Heng.deckAt(a.x,a.z)||Heng.waterDist(a.x,a.z)<=0)throw Error('bad bank');
            if(!ashore.has(id))banks++;
            ashore.add(id);
          }else if(ashore.delete(id))returned++;
        }
      }
      // Force the same trajectory in both directions on the open reservoir.
      // Only the actor fixture is synthetic. Pose, waterline and AF use production code.
      const sample=Wildlife.sample,actor={size:1,phase:1,landed:0,face:-1};
      let views=0;
      for(const id of [7,8,49]){
        actor.id=id;Wildlife.ids=()=>[id];
        // Keep secondary flock members on their own routes. Forcing them
        // onto our swim track makes the real overlap filter remove the duck.
        Wildlife.sample=(key,t,other)=>sample(key,t,other??(key===id?actor:undefined));
        for(const reverse of [false,true])for(const side of [1,-1]){
          const from=[reverse?3:-3,5.73,45],to=[-from[0],5.73,45];
          actor.at=from;actor.trip={from,to,type:'swim',start:0,duration:9};
          Object.assign(cam,{x:0,y:6.6,z:45+side*7,yaw:side===1?0:Math.PI,pitch:-.09,mm:110});
          for(const t of [1,4.5,8]){
            const birds=World.flock(t),b=birds.find(b=>b.key===id);
            World.draw(t,birds,null);
            if(t===4.5&&id===49){
              if(b.visible||World.eyeVisible(b,birds))throw Error('underwater AF');
              continue;
            }
            // Inspect the projected eye, including the actual seasonal
            // plate. Its source direction may differ from the base sprite.
            const heading=Math.sign(b.eye[0]-.5);
            if(!b.visible||heading!==side*(reverse?-1:1))throw Error('reverse '+[id,t,side,reverse,heading,b.visible,b.cx,b.cy]);
            if(World.onBird(b,b.cx,b.water.cut+2))throw Error('AF below surface');
            views++;
          }
        }
      }
      return {tips,banks,returned,flights,views};
    });
    assert.equal(result.views,32);
    assert.ok(result.tips&&result.banks&&result.returned&&result.flights,JSON.stringify(result));
    assert.deepEqual(errors,[]);
    console.log('PASS swim profiles, tipping, diving, shore flights and waterline AF',result);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
