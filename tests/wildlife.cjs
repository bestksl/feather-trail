const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../web/trail.js'),'utf8')+'\n'+fs.readFileSync(path.join(__dirname,'../web/wildlife.js'),'utf8');
let seed=761234;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const {sim,bounds}=vm.runInNewContext(src+'\n({sim:Wildlife,bounds:Trail.bounds2})',{Math:math});
for(let place=0;place<3;place++){
  const starts=new Set(),landings=[new Set(),new Set(),new Set()];
  let calls=0,flaps=0,swims=0;
  for(let run=0;run<24;run++){
    sim.reset(place,false);
    const ids=[0,1,2].map(i=>3*place+i);
    starts.add(ids.map(i=>sim.sample(i,0).x).join(','));
    let prev=ids.map(i=>sim.sample(i,0));
    for(let j=0;j<1440;j++){
      const t=j/20;
      sim.step(t,type=>{if(type==='wings')flaps++;else calls++});
      const now=ids.map(i=>sim.sample(i,t));
      for(let n=0;n<3;n++){
        const b=now[n],old=prev[n];
        const inside=place===2?b.x>bounds.x0&&b.x<bounds.x1&&b.z>bounds.z0&&b.z<bounds.z1:
          Math.abs(b.x)<19&&Math.abs(b.z)<21;
        assert.ok(inside&&b.y>-.32&&b.y<10);
        assert.ok(Math.hypot(b.x-old.x,b.z-old.z,b.y-old.y)<.85,'no jumps');
        if(b.mode==='rest')landings[n].add(b.x);
        if(b.mode==='swim')swims++;
        if(j%37===0)assert.deepEqual(b,sim.sample(ids[n],t));
        for(let i=0;i<n;i++)if(now[i].mode==='rest'&&b.mode==='rest')
          assert.ok(Math.hypot(b.x-now[i].x,b.z-now[i].z)>1.5);
      }
      prev=now;
    }
  }
  console.log('scene',place,'unique starts',starts.size,'landing counts',landings.map(v=>v.size),'takeoffs',flaps,'calls',calls);
  assert.ok(starts.size>6 && flaps>10 && calls>20 && landings.every(s=>s.size>=4));
  if(place===2)assert.ok(swims>0);
}
for(let scene=0;scene<3;scene++){
  sim.reset(scene,false);sim.invite(sim.guestLists[scene]);
  let visits=new Set(),away=false,visiting=false;
  for(let n=0;n<1800;n++){
    sim.step(n/10);
    const ids=sim.ids();
    assert.ok(ids.length===3||ids.length===4);
    assert.equal(new Set(ids).size,ids.length);
    if(ids.length===4){
      visiting=true;
      const id=ids.at(-1),b=sim.sample(id,n/10);
      assert.ok(b.guest && Math.floor(id/3)!==scene);
      if(b.mode==='rest')visits.add(id);
    }else if(visiting)away=true;
  }
  console.log('scene',scene,'visitors',Array.from(visits));
  assert.ok(visits.size>=2&&away);
}

sim.reset(0,false);
const i=sim.ids()[0],b=sim.sample(i,0);
sim.step(.2,null,{x:b.x,y:1.62,z:b.z});
assert.equal(sim.sample(i,.22).mode,'flight');
console.log('Close approach triggers takeoff');
