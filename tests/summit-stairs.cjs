// python3 tests/loopback.py tests/summit-stairs.cjs
// Use the normal stick integrator on the live 5.0 layout. Only the first
// point of each independent walk is seeded, never the intermediate turns.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const host=new URL(process.argv[2]);
assert.equal(host.hostname,'127.0.0.1');
function check(){
  FramePace.frame=()=>false;
  PeerDemo.mode('off');
  const S=Shushan,t=S.tower,station=S.stations[11],scale=ParkRoute.units(cam.place);
  const {sin,cos,hypot,abs,PI}=Math;
  const polar=(a,r=t.mid)=>[t.x+r*cos(a+t.start),t.z+r*sin(a+t.start)];
  const turn=()=>((Math.atan2(cam.z-t.z,cam.x-t.x)-t.start+2*PI+.25)%(2*PI))-.25;
  const demand=(ok,s)=>{if(!ok)throw Error(s+' at '+[cam.x,cam.y,cam.z,turn(),cam.steep])};
  let count=0,total=0,maxY=0;
  function start([x,z]){
    demand(World.clear(x,z),'invalid start '+[x,z]);
    Object.assign(cam,{x,z,jumpTime:0,crouched:false,stance:0});
    World.walk(0,0,1/60,false);
  }
  function push(yaw,dt){
    cam.yaw=yaw;
    const y=cam.y,moved=World.walk(0,1,dt,false);
    demand(moved>1e-7&&!cam.steep,'blocked');
    demand(World.clear(cam.x,cam.z),'clipped railing');
    maxY=Math.max(maxY,abs(cam.y-y));total+=moved;count++;
  }
  function follow(path,hz){
    for(const [x,z] of path){
      for(let k=0;k<1500;k++){
        const d=hypot(x-cam.x,z-cam.z);
        if(d<.0001)break;
        push(Math.atan2(x-cam.x,cam.z-z),Math.min(1/hz,d/(3.05*scale)));
        demand(k<1499,'lost route');
      }
    }
  }
  const run=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  const gate=[station.x,station.z],hall=t.station;
  for(const [r,hz] of [[t.mid,30],[t.stairOut-.008,60],[t.stairIn+.008,120]]){
    const path=[gate,polar(-.09,t.stairOut+.5),...run(156,k=>polar(k*t.turn,r)),polar(t.turn,3.65)];
    start(gate);follow(path,hz);
    demand(abs(cam.y-1.62-t.top)<.001,'missed gallery');
    for(const rim of [t.deckIn+.008,t.deckOut-.008]){
      follow(run(144,f=>polar(t.turn+f*PI*2,rim)),hz);
      follow([polar(t.turn,3.65)],hz);
    }
    follow(path.reverse(),hz);
    demand(abs(cam.y-1.62-World.footing(...gate))<.001&&abs(cam.y-1.62-t.base)<.1,'missed exit');
  }
  // Hold a stick into the guard while advancing along it. Cover a whole
  // quadrant in each direction (including exact map-axis directions).
  for(const side of [-1,1])for(const dir of [-1,1]){
    const r=side<0?t.stairIn+.002:t.stairOut-.002;
    start(polar(dir>0?.28:5.1,r));
    const begin=turn();
    for(let i=0;i<720;i++){
      const a=turn()+t.start;
      push(a+(dir>0?PI:0)-dir*side*.65,1/60);
    }
    demand((turn()-begin)*dir>2.3,'sticking to rail');
    follow([polar(turn())],60);
  }
  for(const r of [t.deckIn+.005,t.deckOut-.005,t.stairIn+.005,t.stairOut-.005]){
    for(let i=1;i<=31;i++){
      const a=.19+i*.157;
      start(polar(a,r));
      follow([polar(a,r<t.stairIn?3.65:t.mid)],30);
    }
  }
  demand(!World.clear(t.x,t.z)&&!World.clear(...polar(1,t.stairOut+.22))&&
    !World.clear(...polar(1,(t.stairIn+t.deckOut)/2)),'opened tower or rail');
  demand(!World.clear(hall.x,hall.z),'service building open');
  const west=t.x-t.stairOut-1.1;
  start([west,t.z-11]);follow([[west,t.z+11]],30);
  demand(!ParkRoute.bikeLane(...polar(.35),...polar(.37),cam.place),'rode on stairs');
  const descent=ParkRoute.plan(...polar(2.65,t.deckIn+.018),11);
  demand(descent?.length>2,'no walking exit from gallery');
  start(descent[0]);follow(descent,60);
  demand(hypot(cam.x-station.x,cam.z-station.z)<.1,'did not reach road');
  demand(maxY<.115,'unexpected step '+maxY);
  return {count,metres:total.toFixed(1),maxY:maxY.toFixed(4)};
}
(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']});
  try{
    for(const map of ['shushan','night']){
      const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(host.origin+'/?map='+map+'&season=summer&v=5',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:90000});
      const result=await page.evaluate(check);
      assert.deepEqual(errors,[]);
      console.log('PASS summit',map,result);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
