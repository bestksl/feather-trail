// A player's walkable foothold may still overlap a rendered reservoir.
// Exercise the real landing search around every Heng duck anchorage.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const files=['patina','groundcover','fishing','lowlands','heng','catalog','wildlife'];
const source=files.map(n=>fs.readFileSync('web/'+n+'.js','utf8')).join('\n')
  .replace('let site=-1,','let site=7,').replace('stride,grove,behavior,','bankSeat,stride,grove,behavior,');
const {Heng,W}=vm.runInNewContext(source+'\n;({Heng,W:Wildlife})',
  {THREE,atob,matchMedia:()=>({matches:false}),Trail:{water:-.27}});
const starts=new Set([...Heng.birds(7,true),...Heng.birds(8,true)]);
let attempts=0,landed=0,min=Infinity,supports=0;
for(const at of starts)for(let i=0;i<40;i++){
  const id=i%2?7:8,phase=(i+.375)*2*Math.PI/40;
  const p=W.bankSeat({at,phase,id});
  attempts++;
  if(!p)continue;
  const [x,y,z]=p;
  const dist=Heng.waterDist(x,z);
  assert.ok(p.bank&&Heng.walkable(x,z)&&!Heng.deckAt(x,z),[id,phase,x,z]);
  assert.ok(Math.abs(Heng.floor(x,z)-y)<1e-6&&y>=Heng.waterAt(x,z)+.075,[id,x,z,y]);
  assert.ok(dist>=.24,[id,phase,x,z,dist]);
  for(const [u,v] of [[x+.17,z],[x-.17,z],[x,z+.17],[x,z-.17]]){
    assert.ok(Heng.waterDist(u,v)>0&&!Heng.deckAt(u,v)&&Math.abs(Heng.floor(u,v)-y)<.126,[id,x,z,u,v]);
    supports++;
  }
  min=Math.min(min,dist);landed++;
}
assert.ok(attempts>1000&&landed>attempts*.14,'cannot reach the bank');
console.log('PASS',{origins:starts.size,attempts,landed,supports,min});
