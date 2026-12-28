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
  if(id===2)Object.assign(bird,require('../art/rest-frames.json')[id],{length:.39});
  const source=sharp(__dirname+'/../web/assets/'+id+'.webp');
  const image=await source.metadata();
  const mask=await source.ensureAlpha().resize(96,96,{fit:'fill'}).extractChannel('alpha').raw().toBuffer();
  const rig=BirdFlight.make(bird,image,mask,bird.eye,bird.right);
  const camera=new THREE.PerspectiveCamera(),cam={w:844,h:390},focal=cam.w*380/36,mesh=new THREE.Group();
  return (p,view,blocks)=>{
    camera.position.set(view.x,view.y,view.z);
    camera.lookAt(p.x,p.y+.24,p.z);camera.updateMatrixWorld();
    const base=bird.length*p.size;
    const length=base*(id===2?1.22:1.28)*rig.bodyScale;
    const frame=BirdFlight.project(rig,p,camera,cam,focal,length,0,0,base*image.height/image.width);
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
  let hover=0,skims=0,steady=0,last,anchor;
  const strokes=new Set(),first={};
  for(let i=0;i<180*30;i++){
    const t=i/30;
    W.step(t);
    const k=W.sample(186,t),s=W.sample(222,t);
    if(k.action?.stage==='定点悬停'){
      if(!last)anchor=k;
      assert.ok(Math.hypot(k.x-anchor.x,k.y-anchor.y,k.z-anchor.z)<.04);
      strokes.add(k.wing);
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
  console.log('orchard',first,steady,strokes.size,skims);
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
    let hits=0,miss=0,lowest=Infinity,dives=0,visible=0;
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
      assert.equal(read(hit-2.7).action.stage,'悬停');
      assert.equal(S.basin(q.x,q.z),lake);
      assert.ok(Math.abs(q.y-lake.y)<1e-5&&!S.pierAt(q.x,q.z));
      assert.ok(life.fish.some(f=>{
        const a=f.a+hit*f.w;
        return Math.hypot(f.cx+Math.cos(a)*f.r-q.x,f.cz+Math.sin(a)*f.r*f.flat-q.z)<.001;
      }));
      const pull=read(hit+.48);
      assert.ok(pull.spray&&pull.spray.y===lake.y&&pull.y>lake.y);
      if(focus(pull,cam,blocks))visible++;
      assert.deepEqual(read(hit+.48),pull);
      Soaring.grip(mesh,{...pull,length:1});
      assert.ok(mesh.userData.feet.visible);
      if(pull.action.catchFish){
        hits++;
        assert.ok(mesh.userData.prey.visible&&mesh.userData.prey.position.y<-.22);
      }else{miss++;assert.ok(!mesh.userData.prey?.visible)}
    }
    console.log(station.name,near(station),[lake.x,lake.y,lake.z],{dives,hits,miss,lowest,visible});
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
