// /usr/bin/python3 tests/loopback.py tests/shushan-walk.cjs
// Move through the production scene with the normal player radius and substeps.
// Coordinates only seed each independent walk. All waypoints use World.walk.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');

function checkPaths(){
  const S=Shushan,t=S.tower,eye=1.62;
  const station=i=>[S.stations[i].x,S.stations[i].z];
  const polar=(turn,r=t.mid)=>[t.x+Math.cos(t.start+turn)*r,t.z+Math.sin(t.start+turn)*r];
  const results={};
  function check(ok,reason){
    if(!ok)throw Error(reason+' at '+[cam.x,cam.z,cam.y].map(n=>n.toFixed(3)));
  }
  function start([x,z]){
    check(World.clear(x,z),'invalid start '+[x,z]);
    Object.assign(cam,{x,z});
    World.walk(0,0,1/60,false);
  }
  function follow(name,points){
    let distance=0,maxStep=0;
    for(const [x,z] of points){
      const remaining=()=>Math.hypot(x-cam.x,z-cam.z);
      for(let i=0;remaining()>.001;i++){
        const y=cam.y;
        cam.yaw=Math.atan2(x-cam.x,cam.z-z);
        const moved=World.walk(0,1,Math.min(1/30,remaining()/3.05),false);
        check(moved>1e-6&&i<1000,name+' blocked towards '+[x,z]);
        check(World.clear(cam.x,cam.z),name+' inside obstacle');
        distance+=moved;
        maxStep=Math.max(maxStep,Math.abs(cam.y-y));
      }
    }
    check(maxStep<.2,name+' abrupt change of '+maxStep+' m');
    results[name]=[+distance.toFixed(2),+maxStep.toFixed(3)];
  }

  const approach=[station(11),polar(-.09,t.stairOut+.5)];
  const steps=Array.from({length:57},(_,i)=>polar(i*t.turn/56));
  const ascent=[...approach,...steps,polar(t.turn+.02,3.65)];
  start(approach[0]);
  for(let i=1;i<=2;i++){
    follow('up'+i,ascent);
    check(Math.abs(cam.y-eye-t.top)<.001,'missed gallery');
    follow('gallery'+i,Array.from({length:97},(_,j)=>polar(t.turn+.02+j*Math.PI/48,3.65)));
    follow('down'+i,[...ascent].reverse());
    check(Math.abs(cam.y-eye-S.floor(...approach[0]))<.001,'missed tower exit');
  }
  check(!World.clear(t.x,t.z)&&!World.clear(...polar(1,t.stairOut+.2))&&
    !World.clear(...polar(0,(t.stairIn+t.deckOut)/2)),'tower rail or mast open');

  start(S.route[0]);
  follow('loop',[...S.route,S.route[0]]);
  const gates=S.route.filter(([x,z])=>x< -38&&x> -58&&Math.abs(z)<=17);
  start(gates[0]);
  follow('southbound',gates);
  follow('northbound',gates.reverse());
  for(const side of [-1,1]){
    const shoulder=gates.filter(([,z])=>z>=6).map(([x,z])=>[x+side*1.15,z]);
    start(shoulder[0]);
    follow('shoulder-in'+side,shoulder);
    follow('shoulder-out'+side,shoulder.reverse());
  }
  function both(name,path){
    start(path[0]);
    follow(name,path);
    follow(name+'-back',[...path].reverse());
  }
  // Exercise each continuous side of both climbs, including the curves,
  // terrace seams and forks. Use a centred tangent at every road sample.
  for(const side of [-1,1]){
    const lane=S.route.map(([x,z],i,line)=>{
      const [a,b]=line[(i+line.length-1)%line.length],[c,d]=line[(i+1)%line.length];
      const scale=1.15*side/Math.hypot(c-a,d-b);
      return [x+(d-b)*scale,z-(c-a)*scale];
    });
    both('lane'+side,[...lane,lane[0]]);
  }
  for(const side of [-1,1]){
    const path=Array.from({length:97},(_,i)=>polar(t.turn*i/96,t.mid+side*(t.stairOut-t.mid-.25)));
    both('stairs'+side,[...approach,...path,polar(t.turn+.02,3.65)]);
  }
  both('bay-to-grove',[station(2),[11.75,-4],station(3)]);
  both('cedar-stop',[[-120,-150],station(14),[-180,-150]]);
  both('tower-path',[station(5),station(11)]);
  both('east-planks',[[-42.931,5.998],[-42.931,9.3]]);
  both('east-planks-return',[[-42.998,9.3],[-42.998,6]]);
  both('falls',[station(0),...Array.from({length:81},(_,i)=>[-i/4,S.spur(-i/4)])]);
  both('mid',S.mapTrails[0]);
  both('north-outer',S.mapTrails[1]);
  both('south-outer',S.mapTrails[2]);
  both('ridge',Array.from({length:855},(_,i)=>[-48-i/2,S.ridgePath(-48-i/2)]));
  // No intermediate resets from the new west entrance, across the
  // mid-slope junction and tower approach, up to the viewing gallery.
  const west=S.mapTrails[3],ridgeFrom=x=>Array.from({length:1+(-48-x)*2},(_,i)=>[x+i/2,S.ridgePath(x+i/2)]);
  const toGallery=[...west,...ridgeFrom(west.at(-1)[0]),...approach,...steps,polar(t.turn+.02,3.65)];
  both('west-gallery',toGallery);
  both('west-lookout',[station(18),...ridgeFrom(-475).filter(([x])=>x< -455).reverse()]);
  both('tree-bases',[station(13),[-103.61,-22],[-101,-22]]);
  for(let i=0;i<16;i++){
    const [x,z]=station(11),a=i*Math.PI/8;
    check(World.clear(x+Math.cos(a)*1.5,z+Math.sin(a)*1.5),'tree next to tower stop');
  }
  both('lake-path',[station(6),[-18,54],station(7)]);
  both('lake',Array.from({length:145},(_,i)=>{
    const a=i*Math.PI/72;
    return [S.lake.x+S.lake.rx*.94*Math.cos(a),S.lake.z+S.lake.rz*.94*Math.sin(a)];
  }));
  const rail=S.bayRail;
  for(const z of [rail.north,rail.south]){
    for(let x=rail.x;x<S.bank(z)-.6;x+=.05)check(!World.clear(x,z),'gap around rail end');
  }
  for(const running of [false,true]){
    start(station(2));
    for(const side of [1,-1]){
      cam.yaw=side*Math.PI/2;
      if(running)for(let i=0;i<24;i++)World.walk(0,1,1/60,false);
      check((rail.x-cam.x)*side>0,'walked through rail');
      jump.click();
      let over=false;
      for(let i=0;i<38;i++){
        World.walk(0,Number(running),1/60,false);
        if(Math.abs(cam.x-rail.x)<.09){
          over=true;
          check(cam.y-eye>1.09,'under rail top');
        }
      }
      check(over&&cam.jumpTime===0&&World.clear(cam.x,cam.z)&&
        (cam.x-rail.x)*side>.32&&Math.abs(cam.y-eye-S.floor(cam.x,cam.z))<.001,'bad landing');
    }
  }
  // No space between the north end and the water for a safe landing.
  start([12.5,rail.north+.4]);
  cam.yaw=Math.PI/2;jump.click();
  for(let i=0;i<38;i++)World.walk(0,1,1/60,false);
  check(cam.x<rail.x&&World.clear(cam.x,cam.z),'jump into water');
  return results;
}

(async()=>{
  const browser=await chromium.launch();
  try{
    for(const [width,height,mobile] of [[1366,768,false],[865,907,false],[844,390,true]]){
      const p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
        reducedMotion:'reduce',serviceWorkers:'block'});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(url+'?map=shushan&season=summer',{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4);
      console.log(width,await p.evaluate(checkPaths));
      assert.deepEqual(errors,[]);
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
