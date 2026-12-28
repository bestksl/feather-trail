// Replay the real reservoir roster, ordinary arrivals, routes and prey.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
let seed=4728;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const src=['patina','groundcover','fishing','trail','lowlands','lakebench','laketrees','lake','heng','catalog','wildlife']
  .map(n=>fs.readFileSync(__dirname+'/../web/'+n+'.js','utf8')).join('\n');
const {Heng,Wildlife:w,Fishing}=vm.runInNewContext(src+'\n({Heng,Wildlife,Fishing})',
  {THREE,Math:math,document,atob,matchMedia:()=>({matches:false}),setTimeout});
const land=Heng.create(new THREE.Scene(),images),life=land.lakeLife;
const counts={pairs:0,solo:0,swims:0,dived:0,surfaced:0,stillRings:0,fish:0,hover:0,missed:0,folded:0,footprints:0,sweeps:0,dryPecks:0};
const goals={6:['涉水','探颈啄鱼'],7:['结伴游弋'],8:['倒立取食'],16:['泥滩啄食'],25:['左右扫食'],
  26:['展翅晾羽'],29:['衔鱼'],60:['潜水','浮出换气'],179:['悬停寻鱼','扎水'],0:['叼鱼出水','衔鱼','吞鱼']};
const seen={},fan=new THREE.Mesh();
for(let run=0;run<24;run++){
  seed=run+1;
  const stop=Heng.plan.stations[[8,9,0,6,5,8][run%6]];
  const view={...stop,y:Heng.floor(stop.x,stop.z)+1.62,w:920,h:520,mm:62,walked:0};
  w.reset(7,false,1,[],life);
  w.populate(w.lineup(7,1));w.step(0,null,view);
  for(const id of [60,179])w.exchange(id,null,view);
  counts[w.paired?'pairs':'solo']++;
  let ring,hover;
  for(let i=1;i<340;i++){
    const t=i/10;
    w.step(t,null,view);
    if(w.paired){
      const m=w.mate(t);
      if(m.mode!=='flight'){
        assert.ok(Heng.swimmingWater(m.x,m.z),'partner off water '+[run,t,m.x,m.z]);
        assert.ok(Math.abs(m.water.line-Heng.waterAt(m.x,m.z))<.05);
        if(m.mode==='swim')counts.swims++;
      }
    }
    for(const id of w.ids()){
      if(!goals[id])continue;
      const p=w.sample(id,t),key=p.action?.stage;
      if(goals[id].includes(key)&&!seen[id+' '+key]){
        assert.deepEqual(w.sample(id,t),p,'resampling moved '+id);
        seen[id+' '+key]=[stop.name,run+1,t,+p.x.toFixed(2),+p.z.toFixed(2)];
      }
      if(id===26&&p.mode==='rest'){
        Fishing.dry(fan,p.action);
        if(p.action?.spread>.92){
          const g=fan.userData.fan.geometry;
          g.computeBoundingBox();
          assert.ok(g.boundingBox.max.x-g.boundingBox.min.x>1.7);
        }else if(!p.action?.spread&&fan.userData.fan){
          assert.ok(!fan.userData.fan.visible);counts.folded++;
        }
      }
      if(p.water?.wavePhase!=null){
        const {wavePhase,impact,skim}=p.water;
        assert.ok(p.water.wading&&wavePhase>=0&&wavePhase<1,'invalid contact wave');
        if(id===6){
          assert.ok(Number.isFinite(impact.x+impact.z)&&impact.lift<1e-6);
          counts.footprints++;
        }else if(id===25){
          assert.ok(Math.abs(skim)<=1&&Math.abs(skim)>.05);
          counts.sweeps++;
        }else if(id===16)assert.equal(skim,0);
      }
      if(id===16&&key==='泥滩啄食'){
        counts.dryPecks++;
        assert.equal(p.water?.wavePhase,undefined,'dry ground should not leave a ring');
        assert.ok(Math.abs(Heng.feedingY(p.x,p.z)+.013-p.y)<.001);
      }
      if(id===60&&p.water){
        const {rippleAge:age,impact,feed,rising}=p.water;
        if(feed>=.99)counts.dived++;
        if(rising)counts.surfaced++;
        if(impact&&ring&&age>ring.age){
          assert.ok(Math.hypot(impact.x-ring.x,impact.z-ring.z)<1e-6);
          counts.stillRings++;
        }
        ring=impact&&{age,...impact};
      }
      if(id===179){
        if(key==='悬停寻鱼'){
          assert.ok(p.mode==='flight'&&p.action.spread>.9);
          if(hover&&t-hover.t<.2){
            assert.ok(Math.hypot(p.x-hover.x,p.z-hover.z)<.15);
            counts.hover++;
          }
          hover={x:p.x,z:p.z,t};
        }
        if(key==='出水')counts.missed++;
      }
      if(id===0&&p.spray&&p.fish&&p.spray.age<.35){
        const hit=t-p.spray.age+.028,entry=w.sample(id,hit),returning=w.sample(id,hit+1.6);
        const departure=w.sample(id,hit-1.7);
        assert.ok(Math.hypot(entry.x-p.spray.x,entry.z-p.spray.z)<1e-5);
        assert.ok(returning.fish&&returning.mode==='rest'&&returning.x===departure.x&&returning.z===departure.z);
        const bait=entry.action.minnow;
        if(bait)assert.ok(Math.hypot(bait.x-entry.x,bait.z-entry.z)<1e-5);
        else assert.ok(life.fish.some(f=>{
          const a=f.a+hit*f.w;
          return Math.hypot(f.cx+f.r*Math.cos(a)-entry.x,f.cz+f.r*f.flat*Math.sin(a)-entry.z)<1e-5;
        }));
        counts.fish++;
      }
    }
  }
}
for(const [id,stages] of Object.entries(goals))for(const stage of stages)assert.ok(seen[id+' '+stage],stage);
for(const key of Object.keys(counts))assert.ok(counts[key],key);
for(const [id,fx,fy,ex,ey,aspect] of [[16,.4953,.9537,.7297,.0638,799/640],
   [25,.3696,.9574,.7164,.0675,681/744],[25,.3395,.977,.7073,.0787,343/386]]){
  const pose=Fishing.probe(id,fx,fy,[ex,ey],aspect);
  for(let i=0;i<=100;i++){
    pose.project(i/100,Math.sin(i*.21));
    const [x,y]=pose.source(...pose.eye);
    assert.ok(Math.hypot(x-ex,y-ey)<1e-6,'probe eye AF drift');
  }
}
w.reset(7,true,1,[],life);w.populate(w.lineup(7,1));
assert.ok(!w.paired&&!w.sample(26,2).action?.spread);
console.log('PASS Heng, station/seed/seconds/x/z',seen,counts);
