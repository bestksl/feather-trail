// Node simulation. Test the distribution separately from fatigue protection.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=name=>fs.readFileSync(__dirname+'/../web/'+name+'.js','utf8');
const ctx=vm.runInNewContext(['catalog','wildlife','encounters'].map(script).join('\n')+';({Catalog,Wildlife,Encounters})');
const {Catalog,Wildlife,Encounters}=ctx;
let seed=617392;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
assert.equal(Catalog.length,420);
assert.equal(new Set(Catalog.map(b=>b.latin)).size,420);
const all=Catalog.map((b,id)=>({...b,id})).slice(30);
const total=new Set();
for(let site=0;site<6;site++){
  const values=all.filter(b=>b.place===site),bins=[0,0,0,0];
  for(let i=0;i<20000;i++){
    const next=Encounters.draw(values,{},null,0,0,rand);
    bins[next.tier]++;total.add(next.id);
    if(i<80)assert.ok(Encounters.draw(values,{},null,0,true,rand).tier<2);
  }
  for(const [tier,n] of bins.entries())assert.ok(Math.abs(n/200-Encounters.odds[tier])<1.1);
  console.log('Site',site,'base %',bins.map(n=>n/200));
  for(const b of values){
    assert.ok([0,1,2,3].some(t=>Wildlife.present(b.id,t)));
    assert.equal(Encounters.draw(values,{},b.id,Encounters.limits[b.tier]-1,12,()=>.999999).id,b.id);
  }
}
assert.equal(total.size,390);
const one=[{id:40,tier:1},{id:51,tier:1}];
let newCount=0;
for(let i=0;i<30000;i++)if(Encounters.draw(one,{40:true},null,0,0,rand).id===51)newCount++;
assert.ok(Math.abs(newCount/30000-2.5/3.5)<.01);
console.log('120,000 base encounters, all 390 eligible, every watch limit, rare cooldown and 2.5x discovery bias passed');

const four=[0,1,2,3].map(tier=>({tier,id:31+tier,place:4}));
let deep=0;
for(let i=0;i<10000;i++)if(Encounters.draw(four,{},null,0,0,rand,'deep').tier>=2)deep++;
assert.ok(deep>320&&deep<500);

// No automatic guarantee, including when a season only has rare candidates.
assert.equal(Encounters.draw(four.slice(2),{},null,0,false,()=>.7),undefined);
assert.equal(Encounters.draw(four,{},null,0,true,()=>0).tier,0);
// Park gates only draw common/uncommon birds naturally; an explicit watch
// still gets its guarantee when the player chooses a rare target.
let gateRare=0;
for(let i=0;i<20000;i++)if(Encounters.draw(four,{},null,0,false,rand,'gate').tier>=2)gateRare++;
assert.equal(gateRare,0,'gate naturally drew a rare/珍稀 bird');
assert.equal(Encounters.draw(four,{},33,Encounters.limits[2]-1,false,()=>.999999,'gate').id,33,'watched rare lost its gate guarantee');
async function rotation(){
  let loads=0;
  const c={birds:four.concat([35,36,37,38].map(id=>({id,tier:0,place:4}))),clock:0,cam:{place:4,x:0,z:0},ready:true,dialog:{},document:{},
    group:[],shooting:false,hold:false,travel:false,lock:null,acquire:null,target:null,journal:{},
    Shushan:{zone:()=>0},CallTrail:{local:()=>false,tracks:()=>false,singing:()=>false},
    Wildlife:{present:()=>true,nearby:()=>true,fishingBank:()=>false,
      exchange(id,old){
        c.group=c.group.filter(b=>b.id!==old);
        c.group.push({id,key:id,mode:'rest',inFrame:true});
        return true;
      }},
    World:{trim(){},flock:()=>c.group,preload(){loads++;return Promise.resolve()}}};
  const e=vm.runInNewContext(script('encounters')+';Encounters',c);
  e.reset(4,1);
  // The guide's target progress is observable: waiting a tier-2 bird reports
  // the restored 12-round guarantee, and clearing the target resets the probe.
  e.wait(33);
  assert.equal(e.state().watch,33);
  assert.equal(e.state().limit,e.limits[2]);
  assert.equal(e.state().limit,12);
  e.wait(null);
  assert.equal(e.state().watch,null);
  const tick=async(turn=()=>{})=>{
    c.clock+=20;e.step();turn();await new Promise(resolve=>setImmediate(resolve));
  };
  c.navigator={onLine:false};c.XY_BOOT={};
  c.World.cachedBird=()=>false;
  await tick();assert.equal(loads,0,'offline rotation requested an uncached visitor');
  c.navigator.onLine=true;
  for(let i=0;i<4;i++)await tick();
  assert.equal(loads,3,'visible birds cannot be retired');
  const b=c.group[0];
  b.inFrame=false;
  await tick(()=>b.inFrame=true);
  assert.equal(loads,4);assert.ok(c.group.includes(b),'turned during preload');
  b.inFrame=false;
  c.CallTrail.singing=id=>id===b.id;
  await tick();assert.equal(loads,4,'singer rotated out');
  c.CallTrail.singing=()=>false;
  await tick();assert.ok(!c.group.includes(b),'offscreen rotation stopped');
  console.log('PASS protected visitor rotation, including turns during preload');
}
rotation().catch(err=>{console.error(err);process.exitCode=1});
