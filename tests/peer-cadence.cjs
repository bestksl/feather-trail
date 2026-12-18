// Count actual geometry submissions, including on repeated exposure passes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),THREE=require('../web/three.js');
const element=()=>({dataset:{},querySelector:()=>({}),setAttribute(){}});
const cam={w:844,h:390,x:0,y:1.6,z:0,yaw:0,pitch:0,place:4};
const env={window:{},THREE,document:{getElementById:element},$:element,store:{get:()=>''},
  Wardrobe:{skins:[{id:'field'}]},World:{cam,scale:()=>390},cam,raised:0,hold:null,
  FieldDrive:{update(){}},LiveTags:{hide(){},frame(){}},LiveRoom:{step(){}},
  Trail:{floor:()=>0},habitats:[[],[],[],[],['大蜀山'],['夜观']],Atlas:{modeLabel(){}}};
vm.runInNewContext(['peerbody','peers'].map(f=>fs.readFileSync('web/'+f+'.js','utf8')).join('\n'),env);
const demo=env.window.PeerDemo;
demo.init();demo.online(true);
for(const hz of [30,60,120])for(const mode of ['lite','field']){
  const scene=new THREE.Scene();
  const p={id:1,live:true,x:0,z:-4,yaw:Math.PI/2,pitch:0,team:0,gait:1,lift:0,step:0,forward:1,strafe:0};
  demo.mode(mode);demo.realtime([p]);
  const frame=t=>demo.update(scene,cam,t,[]);
  frame(0);
  const mesh=scene.getObjectByName('Photographers'),pos=mesh.geometry.attributes.position;
  assert.equal(demo.stats().draws,2);
  assert.equal(demo.moving,true);
  let previous=pos.version;
  for(let i=1;i<=hz;i++){
    p.x=i*2/hz;p.step=p.x*4.6;
    frame(i/hz);
    assert.equal(pos.version,++previous,mode+' at '+hz+' Hz frame '+i);
    frame(i/hz);
    assert.equal(pos.version,previous);
  }
  p.gait=0;frame(2);
  assert.equal(demo.moving,false);
  frame(3);assert.equal(pos.version,previous+1);
  env.raised=1;env.hold={};frame(4);assert.equal(mesh.visible,true);
  const probe=new THREE.Raycaster(new THREE.Vector3(p.x,1,0),new THREE.Vector3(0,0,-1),.01,5);
  assert.ok(demo.blocks(probe));
  probe.far=2;assert.ok(!demo.blocks(probe));
  env.hold=null;
  env.raised=0;frame(5);assert.equal(mesh.visible,true);
  demo.realtime([]);frame(6);assert.equal(mesh.visible,false);
}
console.log('PASS field and lite gait at 30, 60 and 120 Hz, still pose reuse and camera transitions');
