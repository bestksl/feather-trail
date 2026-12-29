// node tests/shu-entry.cjs — gate and session state without loading WebGL.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('../web/three.js');
const read=name=>fs.readFileSync(__dirname+'/../web/'+name+'.js','utf8');
const Shushan=vm.runInNewContext(['kaifu','foothills5','dashu5data','dashu5'].map(read).join('\n')+
  '\nDashu5.expand({tower:{},resources:[]})');
const source=['shulink','beiyangeo','beiyanhu','shuregion','waypoint'].map(read).join('\n');
function visit(search){
  const cam={place:8,walked:31},LiveRoom={},BirdRace={},controls={},signs=[],crossings=[];
  const draw={fillRect(){},strokeRect(){},fillText(text){signs.push(text)}};
  const document={addEventListener(){},createElement:()=>({getContext:()=>draw}),
    getElementById:id=>controls[id]??={style:{},setAttribute(){},removeAttribute(){}}};
  const FieldDrive={viewYaw:0,cruise:false,brake(){this.cruise=false}};
  const ctx={location:{search},URLSearchParams,document,window:{addEventListener(){}},
    Shushan,cam,LiveRoom,BirdRace,FieldDrive,ready:true,toast(){},hold:false,travel:false,
    dialog:{},FieldMap:{close(){}},World:{footing:()=>0,project(){},preload:async()=>{}},
    queueMicrotask,locationChange:(site,goal,staged,trip)=>crossings.push(trip),
    ParkRoute:{units:id=>id===8?1:.75}};
  const api=vm.runInNewContext(source+'\nconst Trail={parks:{8:Beiyan.plan}};({ShuLink,Beiyan,ShuRegion,Waypoint})',ctx);
  return {...api,cam,LiveRoom,BirdRace,FieldDrive,controls,signs,crossings};
}
const {cam,ShuLink,Beiyan,ShuRegion,Waypoint,BirdRace,LiveRoom,FieldDrive,signs}=visit('?map=beiyanhu&v=20261229');
function homeAt(p){
  Waypoint.home();assert.equal(Waypoint.goal,null);
  cam.x+=12;
  Waypoint.home();assert.equal(Waypoint.goal.x,p.x);assert.equal(Waypoint.goal.z,p.z);
  Waypoint.clear();
}
for(const place of [4,5])for(const entrance of [22,23,24,36]){
  const p=Shushan.entranceSpawn(entrance)||Shushan.stations[entrance];
  Object.assign(cam,{place,entrance,x:p.x,z:p.z});
  Waypoint.rememberStart();
  assert.equal(ShuRegion.enabled(),place===4);
  homeAt(p);
}
const gate={x:ShuLink.gate[0],z:ShuLink.gate[1]},trip={site:8,pitch:.07,walked:31};
cam.place=8;ShuRegion.enter(trip);Waypoint.rememberStart(trip);homeAt(gate);
Object.assign(cam,Beiyan.plan.spawn);Waypoint.rememberStart();homeAt(Beiyan.plan.spawn);
assert.ok(Waypoint.mark(ShuRegion.remote(4,23)));
const road=ShuLink.create(new T.Scene(),T);
assert.ok(signs.includes('← 大蜀山南门'));
FieldDrive.cruise=true;BirdRace.running=true;Waypoint.tick();road.updateSigns();
assert.equal(Waypoint.goal,null);assert.equal(FieldDrive.cruise,false);
assert.equal(ShuRegion.enabled(),false);
assert.equal(signs.filter(t=>t==='南门接驳暂停').length,3);
assert.ok(Beiyan.route(gate,Beiyan.plan.spawn).length>1);
const count=signs.length;
road.updateSigns();assert.equal(signs.length,count);
BirdRace.running=false;road.updateSigns();assert.ok(ShuRegion.enabled());
assert.ok(signs.slice(count).includes('← 大蜀山南门'));
LiveRoom.self={};assert.equal(ShuRegion.enabled(),false);
road.dispose();
const legacy=visit('?map=beiyanhu&v=4');
assert.equal(legacy.ShuRegion.enabled(),false);
assert.equal(legacy.Beiyan.walkable(gate.x,gate.z),false);
assert.equal(legacy.Beiyan.route(legacy.Beiyan.plan.spawn,gate).length,0);
const [x,z]=ShuLink.path(true)[1];
assert.equal(legacy.Beiyan.route(legacy.Beiyan.plan.spawn,{x,z}).length,0);
assert.ok(legacy.Beiyan.route(legacy.Beiyan.plan.spawn,legacy.Beiyan.plan.stations[4]).length>1);
const manual=visit('?map=beiyanhu&v=5');
manual.ShuRegion.enter(trip);
manual.Waypoint.mark(manual.ShuRegion.remote(4,23));
assert.equal(manual.controls.navDistance.textContent,'已到南门');
queueMicrotask(()=>{
  assert.equal(manual.crossings.length,0);
  manual.controls.navManual.onclick();
  queueMicrotask(()=>{
    assert.equal(manual.crossings.length,1);
    const {site,index,walked,auto}=manual.crossings[0];
    assert.deepEqual([site,index,walked,auto],[4,23,31,false]);
    console.log('PASS entrances, stationary return, race interruption, signage, live room and legacy lake');
  });
});
