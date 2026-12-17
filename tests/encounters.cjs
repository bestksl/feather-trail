// Node simulation. Test the distribution separately from fatigue protection.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=name=>fs.readFileSync(__dirname+'/../web/'+name+'.js','utf8');
const ctx=vm.runInNewContext(['catalog','wildlife','encounters'].map(script).join('\n')+';({Catalog,Wildlife,Encounters})');
const {Catalog,Wildlife,Encounters}=ctx;
let seed=617392;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
assert.equal(Catalog.length,360);
assert.equal(new Set(Catalog.map(b=>b.latin)).size,360);
const all=Catalog.map((b,id)=>({...b,id})).slice(30);
const total=new Set();
for(let site=0;site<6;site++){
  const values=all.filter(b=>b.place===site),bins=[0,0,0,0];
  for(let i=0;i<20000;i++){
    const next=Encounters.draw(values,{},null,0,0,rand);
    bins[next.tier]++;total.add(next.id);
    if(i<80)assert.ok(Encounters.draw(values,{},null,0,12,rand).tier>=2);
  }
  for(const [tier,n] of bins.entries())assert.ok(Math.abs(n/200-Encounters.odds[tier])<1.1);
  console.log('Site',site,'base %',bins.map(n=>n/200));
  for(const b of values){
    assert.ok([0,1,2,3].some(t=>Wildlife.present(b.id,t)));
    assert.equal(Encounters.draw(values,{},b.id,Encounters.limits[b.tier]-1,12,()=>.999999).id,b.id);
  }
}
assert.equal(total.size,330);
const one=[{id:40,tier:1},{id:51,tier:1}];
let newCount=0;
for(let i=0;i<30000;i++)if(Encounters.draw(one,{40:true},null,0,0,rand).id===51)newCount++;
assert.ok(Math.abs(newCount/30000-2.5/3.5)<.01);
console.log('120,000 base encounters, all 330 eligible, every watch limit, rare guarantee and 2.5x discovery bias passed');
