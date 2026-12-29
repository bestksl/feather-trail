// Exercise ordinary rotating birds, the mobile collision index and the real
// 5.0 scene. No camera commands, injected poses or audio required.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),THREE=require('../web/three.js');
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const sources=['catalog','wildlife','trail','habitat','fishing','green','groundcover','woodland','ridge','patina',
  'kaifuhalls','kaifuforest','kaifu','shushangates','westpark','dashuheight','monkeypark','foothills','foothills5',
  'dashu','dashu5data','dashu5','dashuscene','dashu5gates','dashu5polish','forestlod','dashu5scene','shushan',
  'parkroute','soaring','heng','occlusion','flight','lowlands','laoshanheight','laoshan']
  .map(n=>fs.readFileSync(__dirname+'/../web/'+n+'.js','utf8')).join('\n');
let seed=2085;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const v4=process.argv.includes('--v4');
const {S,W,P,Trail,Soaring,Habitat,Catalog,Heng,Laoshan,SightIndex,BirdFlight}=vm.runInNewContext(sources+
  '\n;({S:Shushan,W:Wildlife,P:ParkRoute,Trail,Soaring,Habitat,Catalog,Heng,Laoshan,SightIndex,BirdFlight})',
  {THREE,Math:math,URLSearchParams,setTimeout,location:{search:v4?'?map=shushan&v=4':'?map=shushan'},
    atob,document,matchMedia:q=>({matches:q.includes('coarse')})});
const noop=()=>{};
async function optics(id){
  const bird={...Catalog[id],id},sharp=require('sharp');
  if(id===2)Object.assign(bird,require('../art/rest-frames.json')[id]);
  const source=sharp(__dirname+'/../web/assets/'+id+'.webp');
  const image=await source.metadata();
  const mask=await source.ensureAlpha().resize(96,96,{fit:'fill'}).extractChannel('alpha').raw().toBuffer();
  const rig=BirdFlight.make(bird,image,mask,bird.eye,bird.right);
  const camera=new THREE.PerspectiveCamera(),cam={w:844,h:390},focal=cam.w*380/36,mesh=new THREE.Group();
  function project(p,view,blocks){
    const base=bird.plateMm/1000*p.size;
    const length=bird.length*p.size*rig.bodyScale;
    const height=base*image.height/image.width;
    camera.position.set(view.x,view.y,view.z);
    const lift=p.action.impact==null?height*.37+.09*length:.22*length;
    camera.lookAt(p.x,p.y+lift,p.z);camera.updateMatrixWorld();
    const frame=BirdFlight.project(rig,p,camera,cam,focal,length,0,0,height);
    if(p.action.gnat!=null){
      Soaring.gnat(mesh,{...p,id,rig,length});
      const bug=mesh.userData.prey;
      assert.ok(bug.visible&&bug.geometry.attributes.position.array.every(Number.isFinite));
      if(p.action.gnat<=0)assert.equal(bug.position.x,rig.bill.cx);
    }
    const x=frame.left+frame.sw*frame.eye[0],y=frame.sy+frame.sh*frame.eye[1];
    assert.ok(frame.visible&&BirdFlight.hit({...frame,rig},x,y),'eye lost '+id);
    const ray=new THREE.Vector3((x-cam.w/2)/focal,(cam.h/2-y)/focal,-1).applyQuaternion(camera.quaternion);
    const far=ray.length()*frame.depth-.035;
    return !blocks?.(new THREE.Raycaster(camera.position,ray.normalize(),.02,far));
  };
  project.rig=rig;
  return project;
}
const at=(cam,t)=>{
  const g=[];
  Soaring.append(g,t,cam,(_,t,p,key)=>({...p,key,visible:true}),Catalog);
  return g;
};
function sampleCost(cam,t){
  const sample=(_,t,p)=>p,g=[],runs=[];
  for(let j=0;j<6;j++){
    const start=performance.now();
    for(let i=0;i<5000;i++)Soaring.append(g,t+i%30/30,cam,sample,Catalog);
    if(j)runs.push((performance.now()-start)/5);
  }
  console.log(cam.name,'Soaring.append median µs (CPU, no renderer)',runs.sort((a,b)=>a-b)[2].toFixed(3));
}
async function orchard(){
  const focus=await optics(186),swallow=await optics(222);
  const land=Habitat.create(new THREE.Scene(),1,images);
  P.reset(land.obstacles,true);
  W.reset(1,false,-1,[],null,[],{birds:Catalog,floor:Trail.floor,someInBox:P.someInBox});
  for(const id of [186,222])assert.ok(W.exchange(id));
  let hover=0,skims=0,steady=0,last,anchor,bankMin=1,bankMax=-1;
  const strokes=new Set(),first={};
  for(let i=0;i<180*30;i++){
    const t=i/30;
    W.step(t);
    const k=W.sample(186,t),s=W.sample(222,t);
    if(k.action?.stage==='定点悬停'){
      if(!last)anchor=k;
      assert.ok(Math.hypot(k.x-anchor.x,k.y-anchor.y,k.z-anchor.z)<.04);
      strokes.add(k.wing);
      bankMin=Math.min(bankMin,k.action.bank);bankMax=Math.max(bankMax,k.action.bank);
      steady=Math.max(steady,++hover);
      first.hover??=[t,k.x,k.y,k.z];
      if(hover%10===1)focus(k,{x:-1,y:1.62,z:12});
      assert.deepEqual(W.sample(186,t),k);
      last=k;
    }else{last=null;hover=0}
    if(s.action?.stage==='贴水追虫'){
      skims++;
      first.skim??=[t,s.x,s.y,s.z];
      swallow(s,{x:-1,y:1.62,z:12});
      assert.ok(s.x>Trail.shore(s.z)&&s.x<Trail.far(s.z,1)&&!Trail.board(s.x,s.z,1));
      assert.ok(s.y>Trail.water+.32&&s.y<Trail.water+.6);
      assert.deepEqual(W.sample(222,t),s);
    }
  }
  console.log('orchard',first,steady,strokes.size,skims,{bankMin,bankMax});
  assert.ok(bankMin<-.05&&bankMax>.05);
  assert.ok(steady>45&&strokes.size===3&&skims>0);
  land.dispose();
}
async function redstart(){
  const focus=await optics(2);
  W.reset(0,false,1);
  let chase=false;
  for(let i=0;i<120*60;i++){
    const t=i/60;
    if(i%6===0)W.step(t);
    const p=W.sample(2,t);
    if(p.action?.gnat==null)continue;
    focus(p,{x:-1,y:1.62,z:13});
    if(p.action.gnat>.15)chase=true;
    if(chase&&p.action.gnat<=0){
      assert.equal(p.action.stage,'折返');
      console.log('redstart bill contact',t);
      return;
    }
  }
  assert.fail('redstart failed to close on insect');
}
async function mountain(){
  const focus=await optics(160);
  const scene=new THREE.Scene(),land=S.create(scene,images,false,1);
  scene.updateMatrixWorld(true);
  const blocks=SightIndex.build(land.occluders);
  assert.equal(!!S.v5,!v4);
  const life=land.lakeLife;
  seed=934;
  P.reset(land.obstacles,true);
  await Soaring.visit(4,1,noop,life);
  if(process.argv.includes('--perf'))sampleCost({...S.stations[22],place:4},0);
  const pools=new Set(life.fish.map(f=>S.basin(f.cx,f.cz)).filter(Boolean));
  assert.ok(pools.size>=(v4?2:3));
  const mesh=new THREE.Group();
  for(const lake of pools){
    const school=life.fish.find(f=>S.basin(f.cx,f.cz)===lake);
    const near=s=>Math.hypot(s.x-school.cx,s.z-school.cz);
    const station=S.stations.slice().sort((a,b)=>near(a)-near(b))[0];
    const cam={...station,place:4};
    assert.ok(near(station)<60);
    cam.y=S.floor(cam.x,cam.z)+1.62;
    const read=t=>at(cam,t).find(b=>b.key==='hunt-160');
    let hits=0,miss=0,lowest=Infinity,dives=0,visible=0,turns=0;
    for(let i=0;i<3000;i++){
      const t=i/10,p=read(t);
      if(!p)continue;
      const gap=p.y-S.floor(p.x,p.z);
      lowest=Math.min(gap,lowest);
      if(p.y-lake.y<9)assert.ok(!P.someInBox(p.x,p.z,p.x,p.z,o=>
        Math.hypot(o.x-p.x,o.z-p.z)<o.r+.3&&(o.top??S.floor(o.x,o.z)+4)>p.y),'obstacle on dive');
      if(p.action.impact<0||p.action.impact>=.1)continue;
      dives++;
      const hit=t-p.action.impact,q=read(hit);
      if(dives===1&&process.argv.includes('--perf'))sampleCost(cam,hit-.5);
      assert.equal(read(hit-.7).action.stage,'俯冲');
      const aim=read(hit-2.7);
      assert.equal(aim.action.stage,'悬停');
      assert.ok(aim.action.pitch<-.24&&aim.action.grip>.7&&aim.action.foldLeg<-.6);
      assert.equal(S.basin(q.x,q.z),lake);
      assert.ok(Math.abs(q.y-lake.y)<1e-5&&!S.pierAt(q.x,q.z));
      const prey=life.fish.find(f=>{
        const a=f.a+hit*f.w;
        return Math.hypot(f.cx+Math.cos(a)*f.r-q.x,f.cz+Math.sin(a)*f.r*f.flat-q.z)<.001;
      });
      assert.ok(prey);
      const pull=read(hit+.48);
      assert.ok(pull.spray&&pull.spray.y===lake.y&&pull.y>lake.y);
      if(focus(pull,cam,blocks))visible++;
      assert.deepEqual(read(hit+.48),pull);
      const rig=focus.rig,length=Catalog[160].length*pull.size*rig.bodyScale;
      const grip=p=>Soaring.grip(mesh,{...p,rig,length});
      grip(pull);
      assert.ok(mesh.userData.feet.visible);
      const runoff=mesh.userData.runoff;
      assert.ok(runoff.visible&&runoff.count>0&&runoff.count<=32);
      const drops=runoff.instanceMatrix.array.slice(0,16*runoff.count);
      assert.ok(drops.every(Number.isFinite));
      if(pull.action.catchFish){
        hits++;
        const fish=mesh.userData.prey;
        assert.ok(fish.visible&&fish.position.y<-.22);
        assert.ok(Math.abs(fish.scale.x*length-prey.size)<1e-5);
        const a=prey.a+hit*prey.w,fx=-Math.sin(a)*prey.w,fz=Math.cos(a)*prey.flat*prey.w;
        const tangent=Math.atan2(q.dz*fx-q.dx*fz,q.dx*fx+q.dz*fz);
        assert.ok(Math.abs(tangent-q.action.ankleYaw)<1e-6,'wrong fish heading at contact');
        grip(read(hit+1.65));
        assert.ok(fish.visible&&Math.abs(fish.rotation.y)<.03&&!runoff.visible,'late grip');
      }else{
        miss++;assert.ok(!mesh.userData.prey?.visible);
        const first=read(hit+.46),second=read(hit+.65),bank=read(hit+2.6);
        assert.ok(first.action.kick*second.action.kick<-.005);
        for(const kick of [first,second]){
          grip(kick);
          assert.equal(kick.action.stage,'空爪甩水');
          assert.ok(mesh.userData.feet.visible&&runoff.visible&&!mesh.userData.prey?.visible);
          assert.ok(mesh.userData.feet.instanceMatrix.array.every(Number.isFinite));
        }
        grip(bank);assert.ok(!mesh.userData.feet.visible&&!runoff.visible);
        if(bank.action.stage==='回旋巡水'){
          turns++;
          assert.ok(Math.abs(bank.action.bank)>.65);
          for(let i=0;i<=90;i++){
            const t=hit+1.1+i/30,a=read(t),b=read(t+.0001);
            assert.ok(S.basin(a.x,a.z)===lake&&!S.pierAt(a.x,a.z));
            assert.ok(Math.hypot((b.x-a.x)*1e4-a.dx,(b.z-a.z)*1e4-a.dz)<.002);
          }
        }
        assert.equal(read(hit+4.2).action.stage,'巡水');
        assert.deepEqual(read(hit+.65),second);
      }
      grip(aim);assert.ok(mesh.userData.feet.visible&&!runoff.visible&&!mesh.userData.prey?.visible);
      grip(read(hit-1));
      assert.ok(!mesh.userData.feet.visible&&!mesh.userData.prey?.visible&&!runoff.visible);
      grip(pull);
      assert.deepEqual(runoff.instanceMatrix.array.slice(0,16*runoff.count),drops);
    }
    console.log(station.name,near(station),[lake.x,lake.y,lake.z],{dives,hits,miss,turns,lowest,visible});
    assert.ok(dives>=4&&hits>0&&miss>0&&visible>0&&lowest>=0);
  }
  land.dispose?.();
}
function channel(site,map,station){
  seed=2085;
  const land=map.create(new THREE.Scene(),images);
  P.reset(land.obstacles,true);
  const {name,x,z}=station,cam={place:site,x,z,y:map.floor(x,z)+1.62,yaw:0};
  let skim=0;
  for(let visit=0;visit<5&&!skim;visit++){
    W.reset(site,false,-1,[],null,[],{birds:Catalog,floor:site===6?Trail.floor:Heng.flightFloor,someInBox:P.someInBox});
    assert.ok(W.exchange(222,null,cam));
    for(let j=0;j<1200;j++){
      const t=j/10;
      W.step(t);
      const p=W.sample(222,t);
      if(p.action?.stage!=='贴水追虫')continue;
      const gap=p.y-map.waterAt(p.x,p.z);
      assert.ok(gap>.32&&gap<.66);
      assert.ok(site===6?!map.board(p.x,p.z)&&map.floor(p.x,p.z)<map.waterAt(p.x,p.z):map.swimmingWater(p.x,p.z));
      if(!skim++)console.log(name,'skim',t,p.x,p.y,p.z);
    }
  }
  assert.ok(skim>0);
  land.dispose?.();
}
async function river(){
  await Soaring.visit(7,1,noop);
  const cam={...Heng.plan.stations[1],place:7};
  cam.y=Heng.floor(cam.x,cam.z)+1.62;
  const focus=await optics(174);
  const phases=new Set();
  for(let i=0;i<360;i++){
    const sky=at(cam,i/3);
    assert.deepEqual(sky.map(b=>b.key),['soar-174','soar-160']);
    for(const b of sky)assert.ok(!b.action.talons&&b.y>Heng.flightFloor(b.x,b.z));
    phases.add(sky[0].action.stage);
    if(i%10===0)focus(sky[0],cam);
  }
  assert.ok(phases.has('盘旋'));
  const first=at(cam,0)[0],next=at(cam,36)[0];
  assert.ok(Math.hypot(next.x-first.x,next.z-first.z)>1,'thermal did not drift');
  console.log(cam.name,phases);
}
(async()=>{
  if(process.argv.includes('--channels')){
    channel(6,Laoshan,{name:'东岸芦湾',x:88,z:Laoshan.coast(88)+4.5});
    channel(7,Heng,Heng.plan.stations[0]);
    return;
  }
  await orchard();
  await river();
  await mountain();
  await redstart();
})().catch(e=>{console.error(e);process.exitCode=1});
