// Check that the native finder, photo metadata and panning integration
// all change together, including a direct switch between two flying birds.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const web=name=>fs.readFileSync(require.resolve('../web/'+name+'.js'),'utf8');
const game=web('game');
const part=(start,end)=>game.slice(game.indexOf(start),game.indexOf(end,game.indexOf(start)));
const bird={visible:true,flight:true,left:310,sy:120,sw:180,sh:160,cx:400,cy:200,eye:[.5,.5]};
const cam={yaw:0,pitch:0,w:800,h:400,mm:800,frame:1,place:0};
const nodes={mm:{firstChild:{data:'280'}}};
let rays=0;
const env={
 cam,hold:true,travel:false,group:[bird],tele:800,lock:null,
 $:key=>nodes[key]??={style:{setProperty(){}}},
 document:{querySelector:()=>({style:{setProperty(){}}})},camera:{classList:{toggle(){}}},
 World:{scale:()=>1000,sight:()=>[400,200],angle:x=>x,focusPoint:b=>{rays++;return b.focusAnchor=b.eye}},
 CameraKit:{aperture:()=>9,optic:{near:100,far:800}},Finder:{update(){}},
 Endurance:{blur:0},PanGyro:{active:false},distance:()=>0,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),
 habitats:[['','','','1/2000',500]]
};
const src=[web('catalog'),web('wildlife'),web('pursuit'),part('const fstop=','function toast('),
 part('function setLine(','function setBearing('),
 part('function lens(){','let raised=0;'),part('function evaluateShot(','function dismissReceipt('),
 '({Pursuit,speed,iso,evaluateShot})'].join('\n');
const {Pursuit:p,speed,iso,evaluateShot}=vm.runInNewContext(src,env);
function follow(id,rate,expectedISO){
  env.lock=bird.id=bird.key=id;
  p.observe(true,id);
  assert.equal(speed(),'1/'+rate);assert.equal(iso(),expectedISO);
  assert.equal(nodes.mm.firstChild.data,'800');
  assert.equal(nodes.speed.textContent,speed());assert.equal(nodes.iso.textContent,'ISO '+iso());
  const dt=1/60;
  const before=rays;
  assert.equal(p.choose(p.step(dt)),bird);cam.yaw+=dt;
  assert.equal(p.choose(p.step(dt)),bird);
  assert.equal(rays-before,2,'only one visibility check per tracked flight frame');
  assert.equal(p.choose(),bird);
  assert.equal(rays-before,3,'independent AF must not inherit an earlier crop');
  assert.ok(Math.abs(cam.streak[0]-(1-Math.exp(-dt*10))*1000/rate)<1e-9);
  const shot=evaluateShot(bird);
  assert.equal(shot.pan,rate===80);assert.equal(shot.flight,true);
}
for(const id of [222,223,341,347,348,349,354,355,356]){
  follow(18,80,100);
  follow(id,3200,2000);
  p.observe(false);
  assert.equal(speed(),'1/2000');assert.equal(nodes.speed.textContent,speed());
  assert.equal(iso(),1250);assert.equal(cam.streak,null);
}
console.log('PASS flight shutter, ISO, pan smear, HUD and photo type for all nine swallows and swifts');
