// node tests/rail-run.cjs — real shorelines and encounter seats, no browser or forced poses.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const renderer={autoClear:true,getRenderTarget(){},getClearAlpha(){},getClearColor(){},
  setRenderTarget(){},setClearColor(){},render(){}};
let seed;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const src=['patina','groundcover','fishing','grove','green','woodland','lakebench','laketrees','lake',
  'lowlands','trail','ridge','shushan','laoshanheight','laoshan','heng','shulink','beiyangeo','beiyanlife',
  'beiyanhu','catalog','wildlife'].map(n=>fs.readFileSync(require.resolve('../web/'+n+'.js'),'utf8')).join('\n')
  .replace('stride,grove,behavior,','actor:id=>actors.find(b=>b.id===id),stride,grove,behavior,');
const {Trail,Heng,Laoshan,Beiyan,Lowlands,w}=vm.runInNewContext(src+
  '\n({Trail,Heng,Laoshan,Beiyan,Lowlands,w:Wildlife})',
  {THREE,Math:math,atob,document,URLSearchParams,matchMedia:()=>({matches:false}),setTimeout});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const results=[];
function check(site,season){
  seed=1257+site*17+season;
  const scene=new THREE.Scene();
  const field=site===8?Beiyan.create(scene,images,season,renderer):site===7?Heng.create(scene,images,season):
    site===6?Laoshan.create(scene,images):Lowlands.build(scene,site,[],[],images,season);
  const life=field.lakeLife;
  if(site===8&&season===3)assert.equal(life.pads.length,0,'winter must exercise the no-pad route');
  const row={site,season,swim:0,spontaneous:0,escape:0,coot:0,steps:0,peak:0};
  const wet=(x,z)=>site===8?Beiyan.swimmingWater(x,z):site===7?Heng.swimmingWater(x,z):
    site===6?!Laoshan.board(x,z)&&Laoshan.floor(x,z)<Laoshan.waterAt(x,z):
    !Trail.board(x,z,site)&&(z>210?!Trail.islets.some(([u,v,w,d])=>Math.hypot((x-u)/w,(z-v)/d)<1):
      z>100?Trail.lake2D(x,z)<1:x>Trail.shore(z)&&x<Trail.far(z,site));
  const line=(x,z)=>site===8?0:site===7?Heng.waterAt(x,z):site===6?Laoshan.waterAt(x,z):Trail.water;
  function spawn(id,reduce){
    w.reset(site,reduce,season,[],life);
    assert.ok(w.exchange(id,null,null),'no rail available '+[site,season,id]);
    return w.actor(id);
  }
  function inspect(a,viewer){
    const {id,trip:tr}=a,end=tr.start+tr.duration;
    const label=[site,season,id,tr.start,tr.from,tr.to].join(' ');
    assert.equal(tr.type,'swim',label);
    const impacts=new Map();
    let previous,peak=0,moving=false,repeat=0,load=false,settle=false;
    const n=Math.max(24,Math.ceil(tr.duration*60));
    for(let i=0;i<n;i++){
      const t=tr.start+tr.duration*i/n,p=w.sample(id,t);
      assert.ok(wet(p.x,p.z)&&Math.abs(p.water.line-line(p.x,p.z))<.05,'left water '+label);
      assert.ok(Number.isFinite(p.y)&&Math.abs(p.y-p.water.line)<.055,'hovering '+label);
      if(p.water.run?.crouch>.5)load=true;
      if(p.water.run?.drive>.7&&p.water.run.spring>.6)moving=true;
      if(moving&&p.water.run?.drive<.15)settle=true;
      if(previous){
        const d=dist(previous,p),speed=d*n/tr.duration;
        if(speed>.5){
          const along=(p.x-previous.x)*Math.cos(p.bearing)+(p.z-previous.z)*Math.sin(p.bearing);
          assert.ok(along>.97*d,'skating sideways '+label);
        }
        peak=Math.max(peak,speed);
      }
      previous=p;
      if(i===Math.floor(n/2))assert.deepEqual(w.sample(id,t),p,'resampling moved the bird');
      for(const hit of p.water.steps||[]){
        const {x,y,z,dx,dz,side,age,power}=hit;
        assert.ok([x,y,z,dx,dz,age,power].every(Number.isFinite)&&Math.abs(side)===1);
        assert.ok(age>=0&&age<=.58&&wet(x,z)&&Math.abs(y-line(x,z))<.06,'invalid splash '+label);
        const moment=Math.round((t-age)*1e5),old=impacts.get(moment);
        if(old){
          assert.ok(dist(old,hit)<1e-5&&old.side===side,'sliding footprint '+label);
          repeat++;
        }else{
          const bird=w.sample(id,t-age);
          assert.ok(((z-bird.z)*dx-(x-bird.x)*dz)*side>.02,'wrong-side splash '+label);
          impacts.set(moment,{x,z,side});
        }
      }
    }
    assert.ok(load&&settle&&repeat>0&&impacts.size>=2&&peak>3,'no fast continuous footwork '+label);
    const feet=[...impacts].sort((a,b)=>a[0]-b[0]).map(pair=>pair[1]);
    for(let i=1;i<feet.length;i++)assert.equal(feet[i].side,-feet[i-1].side,'same foot twice '+label);
    row.steps+=feet.length;row.peak=Math.max(row.peak,+peak.toFixed(2));
    w.step(end+.001,null,viewer);
    const rest=w.sample(id,end+.001);
    assert.ok(!rest.water.run&&rest.water.steps?.length,'missing wake after settling '+label);
    assert.ok(dist(rest,{x:tr.to[0],z:tr.to[2]})<.04,'landing shifted '+label);
    w.step(end+.65,null,viewer);
    const tail=w.sample(id,end+.65);
    assert.ok(!tail.water?.steps?.length&&!a.trip?.run,'stale wake or repeated alarm '+label);
    if(viewer)for(let i=1;i<=8;i++){
      w.step(end+i,null,viewer);
      assert.ok(!a.trip?.run,'repeat run while observer is still '+label);
    }
  }
  // No observer. Let the real rest timer decide when and how to move.
  for(let i=0;i<8;i++){
    const a=spawn(80,false);
    for(let j=0;j<12;j++){
      w.step(a.due+.001);
      const tr=a.trip;
      if(!tr)continue;
      if(tr.run){row.spontaneous++;inspect(a);continue}
      assert.equal(tr.type,'swim');
      const p=w.sample(80,tr.start+.5*tr.duration);
      assert.ok(!p.water.run&&!p.water.steps?.length);
      const stroke=w.sample(80,tr.start+tr.duration*.25);
      assert.ok(Math.abs(stroke.water.nod)>.01||Math.abs(w.sample(80,tr.start+tr.duration*.13).water.nod)>.01,
        'gliding without a stroke');
      row.swim++;
      w.step(tr.start+tr.duration+.001);
    }
  }
  // Approach from different directions, then stand still through the splash decay.
  for(const id of [80,81])for(let i=0;i<28;i++){
    const reduce=i>=24,a=spawn(id,reduce),[x,y,z]=a.at;
    const u=Math.cos(i*.83),v=Math.sin(i*.83);
    const view={x:x+4*u,y:y+1.62,z:z+4*v,walked:3,velocityX:-3*u,velocityZ:-3*v,mm:62};
    w.step(1,null,view);
    view.velocityX=view.velocityZ=0;
    if(reduce){
      assert.ok(!a.trip?.run&&!w.sample(id,1.2).water?.steps?.length,'reduced motion');
    }else if(a.trip?.run){
      if(id===80)row.escape++;else row.coot++;
      inspect(a,view);
    }
  }
  // An alarm can interrupt a turn into a normal swim. Depart from the
  // current heading, not the heading the swimmer would eventually reach.
  if(site===8&&season===3){
    let interrupted=0;
    for(let i=0;i<16;i++){
      const a=spawn(80,false);
      w.step(a.due+.001);
      if(!a.trip||a.trip.run)continue;
      const t=a.trip.start+.035,before=w.sample(80,t),{x,y,z}=before;
      w.step(t,null,{x:x+4,y:y+1.62,z,walked:3,velocityX:-3,mm:62});
      if(!a.trip?.run)continue;
      const after=w.sample(80,t);
      assert.ok(dist(before,after)<.001&&Math.cos(after.bearing-before.bearing)>.999,
        'snapped around on alarm '+[before.bearing,after.bearing]);
      interrupted++;
    }
    assert.ok(interrupted>0,'missed alarm during turn');
  }
  results.push(row);console.log(row);
  field.dispose?.();
}
for(const site of [8,7,2,6])for(const season of [1,3])check(site,season);
for(const r of results){
  assert.ok(r.swim>r.spontaneous&&r.escape>0&&r.peak>3,'expected ordinary swims and fast escapes '+JSON.stringify(r));
}
assert.ok(results.some(r=>r.spontaneous>0),'no spontaneous short run');
assert.ok(results.some(r=>r.coot>0),'no coot water run');
// The red-necked phalarope is another standing plate, but the bird
// paddles around a fixed feeding patch and never adopts a rail gait.
w.reset(3,false,2);
assert.ok(w.exchange(109,null,null));
const spinner=w.actor(109),centre=spinner.at;
let prev;
for(let j=0;j<=90;j++){
  const b=w.sample(109,spinner.landed+(spinner.due-spinner.landed)*j/90);
  assert.ok(!b.water.run&&!b.water.steps&&b.water.spin);
  const {x,z}=b.water.spin;
  assert.ok(Math.abs(Math.hypot(b.x-x,b.z-z)-.114)<1e-6);
  assert.ok(Math.abs((b.x-x)*b.dx+(b.z-z)*b.dz)<1e-6,'sliding across the circle');
  if(prev)assert.ok(dist(prev,{x,z})<1e-6,'vortex drifted');
  if(!j||j===90)assert.ok(Math.hypot(b.x-centre[0],b.z-centre[2])<1e-6);
  prev={x,z};
}
console.log('PASS seasonal rail runs, alternating water contacts, stationary wakes and reduced motion');
