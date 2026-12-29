// Deterministic checks against the actual GS anchors and the fallback trail.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../web/'+name+'.js'),'utf8');
const math=Object.create(Math),TrailGS={active:false};
let seed=3822;
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
// Mountain perches normally come from a rendered Three.js scene. Substitute
// separated groups to check that each resident only lands on its own terrain.
const zones=Array.from({length:5},(_,z)=>Array.from({length:10},(_,i)=>[i*3-12,z*.63,z*4]));
const Shushan={
  perches:()=>zones[4],
  spots:id=>zones[id===18?0:[20,22].includes(id)?1:[0,1,29].includes(id)?2:[28,11].includes(id)?3:4]
};
const files=['grove','lakebench','laketrees','lake','trail','wildlife'];
const {sim,trail}=vm.runInNewContext(files.map(source).join('\n')+'\n({sim:Wildlife,trail:Trail})',
  {Math:math,TrailGS,Shushan,THREE:{}});
const flyers=new Set(),swimmers=new Set(),calls=new Set(),moving=new Set();
const takeoff=new Set(),approach=new Set(),walking=new Set();
let hops=0,grooming=0;
const residents=[
  [0,1,2,9,10,11],[3,4,5,12,13,14],[6,7,8,15,16,17,24,25,26],[0,1,2,6,7,8],
  [18,19,20,21,22,23,0,1,10,11],[27,28,29],[6,7,8,15,26,29,16,25,0,1,10,13,19,23],
  [6,15,26,7,8,16,0,1,4,13,29,25],[6,0,8,15,26,7,29,1,4,13,22,23,19,10,2,9]
];
assert.deepEqual(Array.from(sim.residents,a=>[...a]),residents);
assert.equal(sim.populate([9]).length,0);
for(const [scene,gs] of [[0,true],[0,false],[1,false],[2,false],[3,false],[4,false],[5,false]]){
  TrailGS.active=gs;
  const all=residents[scene],ids=all.slice(0,3),extra=all.slice(3);
  const bridges=scene===3?[]:trail.bridgesAt(scene);
  if(scene<3)assert.equal(bridges.length,scene===2?6:2);
  const guests=new Set(),spots=all.map(()=>new Set());
  for(let run=0;run<10;run++){
    const low=run===0;
    sim.reset(scene,low);
    assert.deepEqual([...sim.ids()].sort((a,b)=>a-b),ids);
    if(scene>=4)assert.deepEqual([...sim.ids()],ids);
    sim.invite(sim.guestLists[scene]);
    // Delayed art may arrive during a flight, a visit, or an unrelated scene.
    for(let i=0;i<run*48;i++)sim.step(i/10);
    const t0=run*4.8,prior=ids.map(i=>sim.sample(i,t0));
    assert.deepEqual([...sim.populate([null,9.5,...ids,...extra,...extra,-1,30,...sim.guestLists[scene]])],extra);
    assert.equal(sim.populate(extra).length,0);
    assert.deepEqual(ids.map(i=>sim.sample(i,t0)),prior);
    let prev=new Map();
    const contacts=new Map();
    for(let i=0;i<1800;i++){
      const t=t0+i/20;
      sim.step(t,(event,id)=>{if(event==='song')calls.add(id)});
      const frame=new Map();
      for(const id of sim.ids()){
        const b=sim.sample(id,t),old=prev.get(id),duck=id===7||id===8;
        if(b.guest)guests.add(id);
        if(i%107===0)assert.deepEqual(sim.sample(id,t),b);
        assert.ok(!frame.has(id));
        assert.ok(Number.isFinite(b.x+b.y+b.z));
        if(b.mode==='flight'){
          flyers.add(id);
          assert.ok([0,1,2].includes(b.wing));
          const {enter,leave,shoulder,tip,bank,pitch}=b.action;
          assert.ok(enter>=0&&enter<=1&&leave>=0&&leave<=1);
          assert.ok(Number.isFinite(shoulder+tip+bank+pitch));
          if(enter<1)takeoff.add(id);
          if(leave<1)approach.add(id);
        }else{
          if(b.mode==='swim'){
            swimmers.add(id);
            for(const bridge of bridges)assert.ok(Math.abs(b.z-bridge)>1.22,'do not swim through a bridge');
          }
          assert.equal(b.wing,-1);
          if(old&&old.mode!=='flight'&&!b.gait){
            assert.equal(old.flip,b.flip,'changed profile without a flight or ground turn');
            if(!duck)assert.ok(old.x===b.x&&old.z===b.z,'slipped off the perch');
          }
          if(b.mode==='rest'){
            // "rest" includes walking, bobbing and tiny vertical hops.
            // Measure occupancy and distinct seats at the actual touchdown.
            let base=contacts.get(id);
            if(!base||base.landed!==b.landed){
              base=sim.sample(id,b.landed);
              contacts.set(id,base);
            }
            if(b.gait){
              const g=b.gait;
              assert.ok(!low&&[1,4,9].includes(id));
              assert.ok(Math.abs(b.y-g.soil(b.x,b.z)-g.clearance-g.rise)<1e-7);
              assert.ok(Math.cos(g.heading)*b.dx+Math.sin(g.heading)*b.dz>.99999);
              assert.equal(b.flip,(b.dx<0?-1:1)!==sim.facing(id));
              if(old?.gait){
                const step=Math.hypot(old.x-b.x,old.z-b.z);
                assert.ok(step<.1,'ground jump '+[scene,id,t,step]);
                if(step>.001)walking.add(id);
              }
            }else if(!duck){
              // The wagtail's tail beat and the bulbul's quick rise
              // use their own motion clocks instead of a branch-hop rig.
              const lift=low?0:id===13?.052:id===1?.032:b.action?.hop?.043:0;
              assert.ok(base.x===b.x&&base.z===b.z&&base.y<=b.y&&b.y<=base.y+lift);
              if(b.action?.hop){
                const {load,push,tuck,reach,land}=b.action.hop;
                for(const v of [load,push,tuck,reach,land])assert.ok(v>=0&&v<=1);
                if(tuck>.5){assert.ok(b.y>base.y);hops++}
              }
              if(b.action?.groomTime!=null){
                const u=b.action.groomTime;
                assert.ok(u>=0&&u<=1&&Math.abs(b.action.side)===1);
                assert.equal(b.y,base.y);
                if(u>0&&u<1)grooming++;
              }
            }
            if(!b.guest){
              spots[all.indexOf(id)].add(base.x);
              if(scene>=4)assert.ok(Shushan.spots(id).some(p=>p[0]===base.x&&p[1]===base.y&&p[2]===base.z));
            }
            for(const [other,a] of frame)if(a.mode==='rest'){
              const seat=contacts.get(other);
              assert.ok(Math.hypot(seat.x-base.x,seat.z-base.z)>1.5);
              assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1,'bodies too close');
            }
          }
        }
        if(low||b.mode!=='rest')assert.ok(b.poseX===1&&b.poseY===1);
        // A sideways sweep shortens the profile only while bent down.
        const sweep=sim.behavior(id).key==='sweep'?Math.min(1,Math.abs(b.tilt)/.57):0;
        assert.ok(b.poseX>.97*(1-.23*sweep)&&b.poseX<1.03);
        // The small breathing envelope applies before the bill reaches
        // downward. Waterbirds also stretch when lifting a wet bill.
        if(duck&&b.water){
          const {feed,shake=0}=b.water,bow=b.action?.bow;
          assert.ok(feed>=0&&feed<=1&&shake>=0&&shake<=1);
          assert.ok(b.poseY>.96*(1-.025*feed-.10*(bow??0)));
          assert.ok(b.poseY<1.04*(1+.025*feed+(bow==null?0:.061))+.108*shake);
        }else{
          const lean=b.action?.spread?0:b.tilt*sim.facing(id);
          assert.ok(Math.abs(b.poseY/(1+.18*lean)-1)<.04);
        }
        if(b.poseX!==1||b.poseY!==1)moving.add(id);
        frame.set(id,b);
      }
      assert.ok(frame.size===all.length||frame.size===all.length+1);
      if(scene===5)assert.equal(frame.size,3);
      prev=frame;
    }
  }
  assert.ok(spots.every(s=>s.size>3),scene+' landing counts '+spots.map(s=>s.size));
  if(scene===5)assert.equal(guests.size,0);
  else assert.ok(guests.size>=2);
  console.log(gs?'GS':scene,'resident count',all.length,'landing counts',spots.map(s=>s.size),'visitors',[...guests]);
}
assert.deepEqual([...swimmers].sort(),[7,8]);
for(const set of [flyers,calls,moving,takeoff,approach])assert.equal(set.size,30);
assert.deepEqual([...walking].sort(),[1,4,9]);
assert.ok(hops&&grooming);
// A visiting sparrow has phase zero. On some exact multiples of
// 2.63 s, division and remainder used to disagree on which leg was
// active, briefly moving the bird to the opposite end of the strip.
const guest={id:4,at:[0,0,0],face:1,phase:0,landed:0};
const soil=()=>0;
for(let leg=1;leg<=20;leg++){
  const t=leg*2.63;
  for(const time of [t-1e-8,t,t+1e-8]){
    const p={x:0,z:0};
    sim.seedHops(guest,p,time,soil);
    assert.ok(Math.abs(Math.hypot(p.x,p.z)-.27*(leg%2))<1e-7);
    assert.equal(p.gait.hop,0);
  }
}
console.log('All 30 original species fly, call and animate. Landings, hops, grooming and walking checked.');

// Optional real Web Audio render. No speakers, network, or wall-clock waits.
if(process.argv.includes('--audio'))(async()=>{
  const browser=await require('playwright').chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    const page=await browser.newPage();
    await page.addScriptTag({content:source('sound')});
    // All field recordings and their panning are tested in tests/calls.cjs.
    const levels=await page.evaluate(async()=>{
      let ctx,t=0,seed=3822;
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      window.AudioContext=class extends OfflineAudioContext{
        constructor(){super(2,63*22050,22050);ctx=this}
        get currentTime(){return t}
        get state(){return 'running'}
      };
      BirdSound.unlock();
      for(let id=0;id<30;id++){
        t=1+2*id;
        BirdSound.takeoff(id,1);
      }
      const pcm=await ctx.startRendering();
      const peak=(c,s)=>pcm.getChannelData(c).subarray(s*pcm.sampleRate,(s+1)*pcm.sampleRate)
        .reduce((max,x)=>Math.max(max,Math.abs(x)),0);
      return Array.from({length:30},(_,i)=>[peak(1,2*i+1),peak(0,2*i+1)]);
    });
    for(const [i,[signal,background]] of levels.entries()){
      assert.ok(signal>background*1.3&&signal<1,'missing, mis-panned or clipping sound '+i);
    }
    console.log('30 takeoffs rendered with directional audio');
    // Silence the random wind and water, making night-only chirps measurable.
    await page.reload();
    await page.addScriptTag({content:source('sound')});
    const [day,night,after,muted]=await page.evaluate(async()=>{
      Math.random=()=>.5;
      // Suppress wall-clock teardown until the scheduled audio fades render.
      window.setTimeout=()=>0;
      let ctx,t=0;
      window.AudioContext=class extends OfflineAudioContext{
        constructor(){super(2,6*22050,22050);ctx=this}
        get currentTime(){return t}
        get state(){return 'running'}
      };
      BirdSound.scene(4);
      BirdSound.unlock();
      t=1; BirdSound.scene(5);
      t=2.98; BirdSound.call(28);
      t=3; BirdSound.scene(4);
      t=4; BirdSound.scene(5);
      t=4.5; BirdSound.enable(false);
      t=5; BirdSound.call(29); BirdSound.takeoff(28);
      const pcm=await ctx.startRendering(),left=pcm.getChannelData(0);
      const peak=(a,b)=>left.subarray(a*pcm.sampleRate,b*pcm.sampleRate)
        .reduce((max,x)=>Math.max(max,Math.abs(x)),0);
      return [peak(0,1),peak(1,2.9),peak(3.32,4),peak(5,6)];
    });
    assert.ok(day===0&&night>.0005&&night<.01&&after<.00001&&muted<.00001,
      'night loop, scene transition or mute '+[day,night,after,muted]);
    console.log('Night ambience fades on return to daylight and mute');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
