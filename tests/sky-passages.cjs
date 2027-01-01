// node tests/sky-passages.cjs — daytime crossings on the real lake grid.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=n=>fs.readFileSync(path.join(__dirname,'../web',n+'.js'),'utf8');
let seed=19018;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const {Soaring,Wildlife,Beiyan,birds,ParkRoute}=vm.runInNewContext(
  ['catalog','beiyangeo','beiyanhu','wildlife','soaring','parkroute'].map(src).join('\n')+
  '\n({Soaring,Wildlife,Beiyan,birds:Catalog.map((b,id)=>({...b,id})),ParkRoute})',{Math:math});
const start=Beiyan.plan.spawn;
const cam={...start,place:8,y:Beiyan.floor(start.x,start.z)+1.62};
const area={floor:Beiyan.floor,someInBox:ParkRoute.someInBox};
const pose=({id},t,a,key)=>({id,key,...a,visible:true});
function pass(t,c=cam){
  const group=[];
  Soaring.append(group,t,c,pose,birds);
  return group.filter(b=>b.key.startsWith('sky-'));
}
function forward(a){
  const s=Math.sin(cam.yaw),c=Math.cos(cam.yaw),x=a.x-cam.x,z=a.z-cam.z,d=x*s-z*c;
  // The ordinary 844 x 390 walking view. Ignore tiny, faraway silhouettes,
  // and leave 8% of the screen to the HUD at either edge.
  const f=195/Math.tan(29*Math.PI/180);
  return d>0&&Math.abs(x*c+z*s)*f<355*d&&Math.abs(a.y-cam.y)*f<164*d&&
    birds[a.id].length*f/d>1.6;
}
(async()=>{
  const load=(ids,priority)=>assert.equal(priority,'low');
  const flat={floor:()=>0,someInBox:()=>false};
  for(let place=0;place<9;place++){
    if(place===4||place===7)continue; // covered by the summit and sluice tests
    const c={...cam,place};
    await Soaring.visit(place,1,load,null,flat);
    let n=0;
    for(let t=0;t<265;t+=2)for(const a of pass(t,c)){
      assert.ok(Wildlife.residents[place].includes(a.id)||Wildlife.visits(place,a.id));
      assert.ok(a.id<30||Soaring.ids().includes(a.id));
      n++;
    }
    if(place===5)assert.equal(n,0);else assert.ok(n>0);
  }
  let resolve;
  const loading=Soaring.visit(8,1,()=>new Promise(done=>{const prior=resolve;resolve=()=>{prior?.();done()}}),null,flat);
  assert.equal(pass(0).length,0);
  await Soaring.visit(5,1,load,null,flat);
  resolve();await loading;
  assert.equal(pass(15,{...cam,place:5}).length,0);
  const n=96;
  let kites=0,groups=0,early=0,active=0,quiet=0,max=0;
  const seen=new Set();
  for(let i=0;i<n;i++){
    await Soaring.visit(8,i%4,load,null,area);
    let kite=false,flock=false,earlyBird=false,frames=0;
    const startSeed=seed;
    const keys=new Set();
    for(let t=0;t<90;t+=.5){
      const now=pass(t);
      max=Math.max(max,now.length);
      assert.equal(now.length,new Set(now.map(b=>b.key)).size);
      if(!now.length)quiet++;
      const visible=now.filter(forward);
      if(visible.length){
        frames++;
        if(t<20)earlyBird=true;
        if(visible.some(b=>b.id===174))kite=true;
        if(visible.filter(b=>b.id===149||b.id===151).length>=2)flock=true;
      }
      for(const b of now){
        seen.add(b.id);keys.add(b.key);
        assert.ok(b.y>Beiyan.floor(b.x,b.z)+9);
        assert.ok(Number.isFinite(b.action.bank+b.action.pitch+b.dx+b.dz));
        assert.ok(b.mode==='flight'&&!b.guest&&b.wing>=0);
        for(const other of now)if(other!==b){
          assert.ok(Math.hypot(b.x-other.x,b.z-other.z,b.y-other.y)>1.5);
        }
      }
      if(t%10===0){
        const pan={...cam,yaw:cam.yaw+1.8,pitch:1,x:cam.x+1};
        const repeat=pass(t,pan);
        for(const b of now)if(Math.hypot(b.x-pan.x,b.z-pan.z)<170){
          assert.deepEqual(repeat.find(a=>a.key===b.key),b);
        }
      }
    }
    assert.equal(seed,startSeed,'rendering consumed encounter randomness');
    assert.ok(keys.size<=10,'flight rigs grow without limit');
    active+=frames;kites+=Number(kite);groups+=Number(flock);early+=Number(earlyBird);
  }
  console.log({outings:n,kites,groups,early,active:active/(n*180),max,quiet,seen:[...seen]});
  assert.ok(max<=4&&quiet>0);
  assert.ok(kites>.6*n&&groups>.5*n&&early>.56*n);
  assert.ok(active/(n*180)<.56);
  // A high obstacle must lift the whole route even if the camera pans.
  const high={floor:()=>1,someInBox:(x,z,u,v,scan)=>scan({top:43})};
  await Soaring.visit(8,1,load,null,high);
  for(let t=0;t<100;t++)for(const b of pass(t))assert.ok(b.y>43);
  // A vehicle can keep pace past the end of a normal fly-by. It must not
  // lose focus, teleport to a fresh route or drag the rest of the flock on.
  const held=new Set();
  const ridge={...flat,floor:(x,z)=>Math.max(0,Math.hypot(x-cam.x,z-cam.z)-240)*.125};
  for(let i=0;i<5&&held.size<2;i++){
    await Soaring.visit(8,1,load,null,ridge);
    for(let t=0;t<180;t++){
      const b=pass(t).find(a=>!held.has(a.id===174));
      if(!b)continue;
      held.add(b.id===174);
      const follow={...cam,focusKey:b.key};
      let prev=pass(t,follow).find(a=>a.key===b.key);
      for(let tick=1;tick<=68;tick++){
        follow.x=prev.x;follow.z=prev.z;
        const next=pass(t+tick,follow).find(a=>a.key===b.key);
        assert.ok(next&&Number.isFinite(next.y+next.action.pitch));
        assert.ok(next.y>ridge.floor(next.x,next.z)&&Math.abs(prev.y-next.y)<3);
        assert.ok(Math.hypot(next.x-prev.x,next.z-prev.z)<16);
        prev=next;
      }
      break;
    }
  }
  assert.equal(held.size,2);
  console.log('PASS sky crossings, late loads, stable exposure, obstacle clearance, bounded slots and extended tracking');
})().catch(e=>{console.error(e);process.exitCode=1});
