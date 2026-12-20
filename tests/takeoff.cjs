const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../web/'+name+'.js'),'utf8');
const math=Object.create(Math),TrailGS={active:false};
let seed=3822;
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
// Mountain surfaces are built by Three.js. Use representative world coordinates
// for each of its five zones, including the two starting logs and branch tips.
const low=[[-2.82,1.28,8],[-7.68,1.86,2.27],[-13.4,1.97,13.5],[-4.9,1.39,-3.4],[-9.76,1.96,-5.82],[-7.1,1.4,17],[-16,2.36,4],[-20,2.5,9]];
const trees=[[2.5,2.86,5.95],[-3.25,3.05,3.3],[-3.81,3.66,11.6],[3.9,2.94,16.4],[-2.32,2.83,-3.7],[2.1,3.1,-8.2],[-4.4,4.2,22],[4.22,3.16,-19.2],[-6.3,4.1,-13],[3.97,2.1,26.3],[-9.25,3.7,7.51],[-13.3,4.2,19.46]];
const rock=[[-19.9,4.2,-9.4],[-17.8,4.7,-13.8],[-23.1,6,-15.6],[-17.1,5.4,-18.5],[-20.3,5.7,-22.4],[-24,7,-24.6],[-19.9,6.5,-28.2]];
const hill=[[-16.7,6,-16],[-22.9,6,-12.6],[-10.5,3.2,-3.7],[-17.38,8,-23],[-24.3,8,-24.6],[-25.4,5,-5],[-10.9,6,-21.4]];
const bank=Array.from([-4,-1,2,5,8,11],z=>[13,1,z]).concat(Array.from([-16.8,-10,17,22,29],z=>[14,.5,z]));
const Shushan={
  stations:{8:{x:0,z:16},13:{x:0,z:16}},
  perches:()=>trees,
  spots:id=>id===18?low:[20,22].includes(id)?rock:[0,1,29].includes(id)?bank:[28,11].includes(id)?hill:trees
};
const files=['grove','lakebench','laketrees','lake','trail','wildlife'];
const sim=vm.runInNewContext(files.map(source).join('\n')+'\nWildlife',
  {Math:math,TrailGS,Shushan,THREE:{}});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const range=(b,c)=>Math.hypot(b.x-c.x,b.z-c.z);
const tested=new Set();
for(const [place,gs] of [[0,true],[0,false],[1,false],[2,false],[3,false],[4,false],[5,false]]){
  TrailGS.active=gs;
  const home={x:0,z:place>=4?16:place===3?13.9:11.6};
  const ids=sim.residents[place];
  for(const id of ids){
    let checked=0;
    for(let run=0;run<12;run++){
      const season=id===20?3:0;
      sim.reset(place,false,season);
      const late=sim.starters(place,season).includes(id)&&run%2===0;
      if(!late)sim.populate(ids);
      sim.step(1);
      const cam={...home},p=sim.sample(id,1),events=[];
      const ok=sim.launch(id,1,cam,(...e)=>events.push(e));
      if(!ok){assert.deepEqual(events,[]);assert.deepEqual(sim.sample(id,1),p);continue}
      assert.equal(events.length,1);
      assert.deepEqual(events[0].slice(0,2),['wings',id]);
      assert.equal(sim.launch(id,1,cam),false);
      if(late)sim.populate(ids);
      const halfway=sim.sample(id,2.5);
      cam.x+=6;cam.z-=4;
      assert.deepEqual(sim.sample(id,2.5),halfway,'moving camera changed the route');
      let prev=p,t=1,turn=0,maxAir=0;
      const wings=new Set();
      for(let i=0;i<700;i++){
        t=1+i/60;sim.step(t);
        const b=sim.sample(id,t);
        if(i===0)assert.ok(dist(p,b)<1e-6,'jump on takeoff');
        assert.ok(dist(prev,b)<.22,'discontinuity');
        assert.ok(range(b,home)>=Math.min(range(p,home),1.54)-1e-6,'rushed toward lens');
        const delta=Math.atan2((prev.x-home.x)*(b.z-home.z)-(prev.z-home.z)*(b.x-home.x),
          (prev.x-home.x)*(b.x-home.x)+(prev.z-home.z)*(b.z-home.z));
        assert.ok(Math.abs(delta)<.012&&turn*delta>=-1e-8,'jerky horizontal pass');
        turn+=delta;prev=b;
        if(b.mode==='rest')break;
        assert.equal(b.mode,'flight');
        maxAir=Math.max(maxAir,b.air);
        wings.add(b.wing);
      }
      assert.equal(prev.mode,'rest');
      assert.ok(t>3&&maxAir>.75&&wings.size===3&&dist(p,prev)>2.3);
      if([18,19,27].includes(id))assert.ok(Math.abs(turn)>.14,'too little pan at trailhead');
      if(place>=4)assert.ok(Shushan.spots(id).some(([x,,z])=>x===prev.x&&z===prev.z));
      for(const other of sim.ids())if(other!==id){
        const b=sim.sample(other,t);
        if(b.mode==='rest')assert.ok(range(prev,b)>1.5,'perch taken during flight');
      }
      checked++;tested.add(id);
    }
    assert.ok(checked>0,'no flight for species '+id);
  }
}
assert.equal(tested.size,30);
// A visitor still leaves after its pass and does not consume a resident slot.
sim.reset(1,false);sim.invite([1]);
let t=0;
while(t<60&&(!sim.ids().includes(1)||sim.sample(1,t).mode!=='rest'))sim.step(t+=.1);
assert.ok(sim.launch(1,t,{x:0,z:11.6}));
sim.step(t+15);
assert.ok(!sim.ids().includes(1));
// No legal landing or missing due to season. Keep the resting pose unchanged.
low.length=1;
sim.reset(4,false,0);
const before=sim.sample(18,0);
assert.equal(sim.launch(20,0,{x:0,z:16}),false);
assert.equal(sim.launch(18,0,{x:0,z:16}),false);
assert.deepEqual(sim.sample(18,0),before);
console.log(tested.size,'species, seasonal availability, visitor departure, camera pan and occupied perches passed');
