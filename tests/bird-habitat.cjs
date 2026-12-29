// node tests/bird-habitat.cjs [matrix.tsv]
// Drive the real simulation with deterministic randomness. Expose the closure
// only in this VM to inspect every candidate as well as the sampled endpoints.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const THREE=require('../web/three.js');
const src=name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8');
const math=Object.create(Math);
let seed=3083;
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const draw=new Proxy({canvas:{}},{get:(o,k)=>o[k]??(()=>draw)});
const document={createElement:()=>({getContext:()=>draw})};
const images=new Proxy({},{get:()=>({width:64,height:64,naturalWidth:64})});
const TrailGS={active:false};
const files=['patina','groundcover','fishing','grove','green','woodland','lakebench','laketrees','lake','lowlands','trail','ridge','shushan','laoshanheight','laoshan','heng','shulink','beiyangeo','beiyanlife','beiyanhu','catalog','soaring','wildlife'];
const code=files.map(src).join('\n').replace('return {visit,append,ids:', 'return {sample,visit,append,ids:').replace('stride,grove,behavior,',
 'territory,visit,depart,bankSeat,surveyLake,actors:()=>actors,main:()=>room.main,stride,grove,behavior,');
const world=src('world');
const registry=world.slice(world.indexOf('const habitats ='),world.indexOf('const flightWidth='));
const maps=vm.runInNewContext(code+'\n'+registry+'\n({habitats,birds,Catalog,Trail,Heng,Shushan,Laoshan,Beiyan,Lowlands,Wildlife,Soaring})',
 {THREE,document,atob,matchMedia:()=>({matches:false}),TrailGS,Math:math,setTimeout});
const {habitats,birds,Catalog,Trail,Heng,Shushan,Laoshan,Beiyan,Wildlife:sim,Soaring}=maps;
const renderer={autoClear:true,getRenderTarget(){},getClearAlpha(){},getClearColor(){},
  setRenderTarget(){},setClearColor(){},render(){}};
const rows=[],faults=[];
const asPoint=b=>[b.x,b.y,b.z];
const point=p=>p.map(x=>Number(x.toFixed(3))).join(',');
function wet(site,[x,y,z]){
  switch(site){
    case 0:if(TrailGS.active)return false;
    case 1:return x>=Trail.shore(z)&&x<=Trail.far(z,site);
    case 2:return y<0||Trail.pond(x,z)<=0||Trail.lake2D(x,z)<=1||
      (z<163.5&&x>=Trail.shore(z)&&x<=Trail.far(z,site));
    case 3:return z<=-2.38||Trail.lake3D(x,z)<=1.006;
    case 4:case 5:return x>=Shushan.bank(z)-.49||Shushan.lakeD(x,z)<=1;
    case 6:return Laoshan.bed(x,z)<=Laoshan.waterAt(x,z);
    case 7:return Heng.waterDist(x,z)<=0;
    case 8:return Beiyan.waterDist(x,z)<=0;
    default:throw Error('Unmapped site '+site);
  }
}
const fishers=new Set([0,178,179,180,181,416]);
function kind(id){
  if(fishers.has(id))return '翠鸟';
  if([7,8,80,81,109].includes(id)||Catalog[id].family==='游禽')return '游禽';
  if([6,15,16,17,24,25,26,29].includes(id)||['秧鸡','鸻鹬','鹤鹭鹈鹕','鸥类'].includes(Catalog[id].family))return '涉水';
  return '陆栖';
}
for(const [site,[place]] of habitats.entries()){
  const scene=new THREE.Scene();
  const obstacles=[];
  const field=site===4||site===5?Shushan.create(scene,images,site===5,1):site===7?Heng.create(scene,images):site===6?Laoshan.create(scene,images):
    site===8?Beiyan.create(scene,images,1,renderer):site===2||site===3?maps.Lowlands.build(scene,site,obstacles,[],images):null;
  const trunks=(field?.obstacles||obstacles).filter(o=>o.bark).map(o=>o.bark);
  const members=field?.roost?.members||[];
  // Trace through the rendered contact surface rather than assuming every
  // wet coordinate is shallow enough for a standing bird.
  if([2,3,6,7,8].includes(site)){
    scene.updateMatrixWorld(true);
    const beds=scene.getObjectsByProperty('name','岸缘 · 涉禽浅滩');
    const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
    const life=field.lakeLife;
    let n=0;
    for(const {feeding} of [life,...(life.basins||[])])for(const [x,y,z] of feeding.shoals){
      n++;
      assert.ok(feeding.wet(x,z)&&feeding.line>y&&feeding.line-y<.06,place+' deep contact');
      if(site===2||site===7)assert.ok(Trail.floor(x,z,site)<=y,place+' buried wader');
      for(const [u,v] of [[0,0],[.38,0],[-.38,0],[0,.38],[0,-.38]]){
        ray.set(new THREE.Vector3(x+u,y+1,z+v),down);
        const hit=ray.intersectObjects(beds,false)[0];
        assert.ok(hit&&Math.abs(hit.point.y-y)<.003,place+' missing shoal '+[x,y,z,u,v]);
      }
    }
    assert.ok(n>=(site===8?40:2),place+' lost shoreline encounters');
  }
  for(const a of members.filter(m=>m.pond)){
    for(let i=0;i<40;i++){
      const p=field.roost.sample(a,i*.53,{yaw:i});
      assert.ok(Math.cos(p.bearing-Math.atan2(p.dz,p.dx))>.999,'swimming backwards');
    }
  }
  const roster=new Map();
  function add(id,path){
    assert.ok(Catalog[id],place+' '+id);
    if(!roster.has(id))roster.set(id,new Set());
    roster.get(id).add(path);
  }
  sim.residents[site].forEach(id=>add(id,'常驻'));
  sim.guestLists[site].forEach(id=>add(id,'访客'));
  Catalog.forEach((b,id)=>{
    if(id>=30&&(sim.visits(site,id)))add(id,'轮换');
  });
  for(const m of members)add(m.id,'栖群');
  for(let season=0;season<4;season++){
    Soaring.visit(site,season,async()=>{});
    Soaring.ids().forEach((id,i)=>{
      add(id,'盘旋');
      for(let t=0;t<36;t+=.5){
        const b=Soaring.sample(t,i===1,false,site===7);
        assert.ok(b.mode==='flight'&&b.y>6,'soaring bird landed '+id);
      }
    });
  }
  for(const m of members)if(m.waterside)add(m.id,'捕鱼');
  for(const [id,sources] of [...roster].sort((a,b)=>a[0]-b[0])){
    const name=birds[id]?.name||Catalog[id].name,habitat=kind(id),bad=[];
    let anchors=0,flights=0,swims=0,spawned=0;
    const label=place+' / '+id+' '+name;
    function check(p,stage){
      if(!p||p.length<3||!p.every(Number.isFinite))throw Error(label+' '+stage+' invalid point');
      const inWater=wet(site,p);
      if(inWater){
        const [x,y,z]=p,water=site===8?0:site===7?Heng.waterAt(x,z):site===6?Laoshan.waterAt(x,z):
          (site===4||site===5)&&Shushan.lakeD(x,z)<=1?(Shushan.lake.y??-.24):Trail.water;
        if(y<water-.055||habitat==='游禽'&&Math.abs(y-water)>.055)bad.push(stage+' water height '+point(p));
      }
      if(habitat==='陆栖'&&inWater)bad.push(stage+' '+point(p));
      if(habitat==='游禽'&&!inWater){
        const [x,y,z]=p,bridge=site===7?Heng.deckAt(x,z):site===6?Laoshan.board(x,z):Trail.board(x,z,site);
        const shore=(stage==='flight target'||stage==='landing')&&p.bank&&!bridge&&
          Trail.walkable(x,z,site)&&Math.abs(Trail.floor(x,z,site)-y)<.001;
        if(!shore)bad.push(stage+' off-water '+point(p));
      }
      if(stage==='swim'&&(site===7?Heng.deckAt(p[0],p[2])||Heng.floor(p[0],p[2])>p[1]+.05:
         site===6?Laoshan.board(p[0],p[2]):Trail.board(p[0],p[2],site)))bad.push('bridge '+point(p));
    }
    function run(gs){
      TrailGS.active=gs;
      sim.reset(site,false,-1,trunks,field?.lakeLife);
      const guest=sources.has('访客');
      if(guest){sim.invite([id]);sim.visit(0)}
      else if(id>=30)sim.exchange(id,null,site===5&&sim.owlStop(id)!=null?
        {...Shushan.stations[sim.owlStop(id)],yaw:0}:site===4||site===5?{x:-48,z:0,yaw:0}:null);
      else sim.populate([id]);
      const points=sim.territory(id);
      anchors+=points.length;
      if(!points.length)bad.push('empty territory');
      for(const p of points)check(p,'territory');
      const a=sim.actors().find(b=>b.id===id);
      if(!a){bad.push('spawn failed');return}
      if(id===80&&field?.lakeLife?.pads?.length){
        assert.ok(a.at.cover,place+' moorhen needs leaf cover');
        assert.ok(field.lakeLife.pads.some(l=>Math.hypot(a.at[0]-l.x,a.at[2]-l.z)<l.s+1.3));
      }
      function finish(){
        const tr=a.trip;
        if(!tr||a.leaving)return;
        check(tr.to,tr.type+' target');
        if(tr.type==='swim'){
          swims++;
          if(habitat!=='游禽')bad.push('swim');
          for(let k=0;k<=10;k++)check(asPoint(sim.sample(id,tr.start+tr.duration*k/10)),'swim');
        }else flights++;
        sim.step(tr.start+tr.duration+.001);
        check(Object.assign(asPoint(sim.sample(id,tr.start+tr.duration+.001)),{bank:a.at.bank}),'landing');
      }
      spawned++;
      if(guest){finish();return}
      check(a.at,'spawn');
      for(const p of a.spots)check(p,'candidate');
      const first=a.at;
      for(let i=0;i<6;i++){
        sim.depart(a,20*i+1);
        if(id===80&&a.trip){
          assert.equal(a.trip.type,'swim');
          assert.ok(Math.hypot(a.trip.from[0]-a.trip.to[0],a.trip.from[2]-a.trip.to[2])<=2.66);
          assert.ok(Math.hypot(first[0]-a.trip.to[0],first[2]-a.trip.to[2])<=5.41);
        }
        finish();
      }
      const [x,y,z]=a.at;
      sim.launch(id,130,{x:x-2,y:y+1,z:z+9});finish();
      sim.step(160,null,{x:a.at[0]+.15,y:a.at[1]+1.2,z:a.at[2],walked:3,mm:90});
      finish();
      if([2,3,6,7].includes(site)){
        const dest=points.at(-1);
        sim.surveyLake(200,{x:dest[0]+6,y:dest[1]+1.5,z:dest[2],mm:62});
        if(a.trip)finish();else check(a.at,'local fallback');
      }
      if(site===4&&id<30){
        sim.reset(4,false,1,trunks);sim.syncRoom(55);
        const shared=sim.main().get(id);
        if(shared)for(const p of shared.path)check(p,'room');
      }
    }
    if(['常驻','访客','轮换'].some(k=>sources.has(k))){
      run(false);if(site===0)run(true);
      if(trunks.length&&(id===11||name.includes('啄木鸟'))){
        sim.reset(site,false,-1,[]);
        for(const p of sim.territory(id))check(p,'no trunk fallback');
      }
    }
    for(const m of members.filter(a=>a.id===id)){
      check(m.home,'roost home');check(m.refuge,'roost refuge');anchors+=2;
    }
    const row=[site,place,id,name,habitat,[...sources].join('+'),anchors,spawned,flights,swims,bad.length?'FAIL':'PASS',bad[0]||''];
    rows.push(row);
    if(bad.length)faults.push(label+' '+[...new Set(bad)].slice(0,3).join(' / '));
  }
  console.log(site,place,roster.size,'failed',rows.filter(r=>r[0]===site&&r[10]==='FAIL').length);
  field?.dispose();
}
if(process.argv[2])fs.writeFileSync(process.argv[2],['site\tmap\tid\tspecies\thabitat\tpaths\tanchors\tspawn\tflight\tswim\tstatus\tfirst failure',...rows.map(r=>r.join('\t'))].join('\n')+'\n');
console.log('map/species pairs',rows.length,'species',new Set(rows.map(r=>r[2])).size,'failed',faults.length);
assert.equal(new Set(rows.map(r=>r[2])).size,Catalog.length);
for(const i of [2,3,6,7])assert.ok(rows.some(r=>r[0]===i&&r[9]>0),'missing swimmers at '+i);
// The first walkable half-metre sample can still be covered by the
// autumn lake's water mesh. Follow the same approach to dry ground.
sim.reset(3,false);
const rim=[17.758,0,161.32];
assert.ok(Trail.walkable(rim[0],rim[2],3)&&wet(3,rim));
const bank=sim.bankSeat({id:57,at:[rim[0],Trail.water,rim[2]-3],phase:Math.PI/2});
assert.ok(bank?.bank&&!wet(3,bank),'spot-billed duck must land beyond the water lip');
assert.ok(Math.abs(bank[2]-rim[2]-.5)<.001,'use the next dry step on the same approach');
if(faults.length){console.error(faults.join('\n'));process.exitCode=1}
