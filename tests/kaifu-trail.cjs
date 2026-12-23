// CHROME_CHANNEL=chrome TEST_URL=http://127.0.0.1:18854/ node tests/isolated.cjs tests/kaifu-trail.cjs
// Follow real walk substeps from the lookout through both temple gates and
// up the south arm. No camera teleports or collision overrides.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
function checkTrail(){
  const S=Shushan,t=S.tower;
  const same=([x,z],[u,v])=>Math.hypot(x-u,z-v)<.001;
  const ensure=(ok,msg)=>{
    if(!ok)throw Error(msg+' at '+[cam.x,cam.z,cam.y].map(n=>n.toFixed(3)));
  };
  const measure={};
  function walk(name,points){
    let maxStep=0,meters=0;
    for(const [x,z] of points){
      let d=Math.hypot(x-cam.x,z-cam.z);
      while(d>.001){
        const y=cam.y;
        cam.yaw=Math.atan2(x-cam.x,cam.z-z);
        meters+=World.walk(0,1,Math.min(1/30,d/3.05),false);
        const next=Math.hypot(x-cam.x,z-cam.z);
        ensure(next<d-.00001&&World.clear(cam.x,cam.z),name+' obstructed towards '+[x,z]);
        maxStep=Math.max(maxStep,Math.abs(cam.y-y));
        d=next;
      }
    }
    ensure(maxStep<.16,name+' height discontinuity '+maxStep);
    measure[name]=[+meters.toFixed(1),+maxStep.toFixed(3)];
  }
  if(S.big){
    const mapPath=line=>line.map(([u,q])=>S.axis(u,q));
    const lookout=S.axis(0,-72),entry=mapPath(KaifuPark.paths[0]);
    ensure(same([cam.x,cam.z],lookout),'missed lookout');
    walk('avenue',[entry[0]]);
    const y=cam.y;
    walk('main',entry);
    ensure(Math.abs(cam.y-y-16.8)<.08,'wrong main terrace');
    const rear=mapPath(KaifuPark.paths[5]),back=mapPath(KaifuPark.paths[8]);
    walk('library',rear);
    ensure(Math.abs(cam.y-y-19.2)<.08,'wrong library terrace');
    walk('return',[...back.reverse(),...entry.slice(0,-1).reverse(),lookout]);
    ensure(same([cam.x,cam.z],lookout),'missed lookout');
    return measure;
  }
  const [west,approach,climb]=Kaifu.paths,south=S.mapTrails[2];
  ensure(same([cam.x,cam.z],approach.at(-1)),'wrong starting position');
  const junction=south.findIndex(p=>same(p,climb[0]));
  ensure(junction>=0&&same(south[junction+1],west[0]),'south trail disconnected');
  const temple=[...approach].reverse().concat([...west].reverse(),[climb[0]]);
  walk('temple',temple);
  const lake=south.slice(0,junction+1).reverse();
  walk('lake',lake);
  ensure(S.lakeD(cam.x,cam.z)<1.1&&!S.walkable(S.lake.x,S.lake.z),'south lake disconnected');
  walk('fork',lake.reverse());
  walk('climb',climb);
  const summit=S.route.findIndex(p=>same(p,[-48,0])),join=S.route.findIndex(p=>same(p,climb.at(-1)));
  ensure(summit>=0&&join>summit,'climb must meet the south carriageway');
  const toe=(a,r=t.mid)=>[t.x+Math.cos(t.start+a)*r,t.z+Math.sin(t.start+a)*r];
  const towerApproach=S.stations[11];
  const ridge=S.route.slice(summit,join+1).reverse().concat([[towerApproach.x,towerApproach.z],toe(-.09,t.stairOut+.5)]);
  const turns=Array.from({length:57},(_,i)=>toe(i*t.turn/56));
  const ascent=[...ridge,...turns,toe(t.turn+.02,3.65)];
  walk('tower',ascent);
  ensure(Math.abs(cam.y-1.62-t.top)<.01,'missed tower gallery');
  walk('return',[...ascent.reverse(),...[...climb].reverse(),...temple.reverse()]);
  ensure(same([cam.x,cam.z],approach.at(-1)),'missed lookout');
  return measure;
}
(async()=>{
  const server=process.env.TEST_URL||process.argv[2]?null:require('../preview/server.cjs').createServer();
  if(server)await new Promise(r=>server.listen(0,r));
  const url=new URL(process.env.TEST_URL||process.argv[2]||'http://127.0.0.1:'+server.address().port+'/');
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    for(const touch of [false,true]){
      const season=touch?'summer':'winter';
      url.search='?map=shushan&season='+season+'&spot=kaifu';
      const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1366,height:768},
        hasTouch:touch,isMobile:touch,reducedMotion:'reduce',serviceWorkers:'block'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(url.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4);
      console.log('Kaifu',season,await page.evaluate(checkTrail));
      assert.deepEqual(errors,[]);
      await page.close();
    }
  }finally{await browser.close();server?.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
