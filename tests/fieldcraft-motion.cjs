// Run with node tests/fieldcraft-motion.cjs. Uses the actual input filters,
// terrain, wildlife and camera logic without WebGL, a browser or a network.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'../web/'+name+'.js'),'utf8');
const near=(a,b,t=.1)=>assert.ok(Math.abs(a-b)<t,'expected '+b+', got '+a);

async function sensor(){
  const window=new EventTarget(),document=new EventTarget();
  window.DeviceOrientationEvent={};
  let now=0;
  const gyro=vm.runInNewContext(source('gyro')+'\nPanGyro',{
    window,document,performance:{now:()=>now},setTimeout,clearTimeout
  });
  await gyro.toggle(()=>{});
  function sample(x,y=0){
    window.dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha:(360-x)%360,beta:90+y,gamma:0}));
  }
  function sweep(x,y,seconds,hz,gain='standard',skip=1){
    const count=Math.round(seconds*hz);
    let yaw=0,pitch=0;
    const read=()=>{
      const p=gyro.read(skip/hz,false,gain);
      yaw+=p.yaw*180/Math.PI;pitch+=p.pitch*180/Math.PI;
    };
    gyro.reset();sample(0);
    for(let i=1;i<=count;i++){
      now+=1000/hz;sample(x*i/count,y*i/count);
      if(!(i%skip))read();
    }
    for(let i=0;i<hz/skip;i++){now+=skip*1000/hz;read()}
    const idle=gyro.read(1/hz,false,gain);
    assert.equal(idle.yaw,0);assert.equal(idle.pitch,0);
    near(pitch,y);
    return yaw;
  }
  for(const hz of [30,60,120]){
    near(sweep(5,0,1,hz),5);
    near(sweep(60,5,.3,hz,'off'),60);
    const fast=sweep(60,5,.3,hz);
    assert.ok(fast>=150&&fast<=180);
    near(sweep(-60,5,.3,hz,'standard',hz/15),-fast,.3);
    const normal=sweep(30,0,.5,hz);
    assert.ok(normal>30&&normal<sweep(30,0,.5,hz,'sensitive'));
  }
  gyro.clutch(true);sample(22);sample(7);
  assert.equal(gyro.read(.02,false,'standard').yaw,0);
  gyro.clutch(false);sample(-16);
  assert.equal(gyro.read(.02,false,'standard').yaw,0);
  now+=20;sample(-10);
  assert.ok(gyro.read(.02,false,'standard').yaw>0);
  await gyro.toggle(()=>{});
}

function field(reduce){
  const footsteps=[],eye={},obstacles=[];
  const THREE={
    PerspectiveCamera:class{
      position={set(x,y,z){Object.assign(eye,{x,y,z})}};
      rotation={set(){}};updateProjectionMatrix(){}updateMatrixWorld(){}
    },
    WebGLRenderer:class{shadowMap={};setSize(){}setPixelRatio(){}setDrawingBufferSize(){}},
    Scene:class{updateMatrixWorld(){}},Raycaster:class{},Vector2:class{},Vector3:class{}
  };
  const {World:w,Wildlife:sim,Trail:trail}=vm.runInNewContext(
    ['trail','wildlife','cadence','parkroute','world'].map(source).join('\n')+'\n({World,Wildlife,Trail})',{
      THREE,Shushan:{},TrailGS:{active:false},SceneQuality:{},location:{protocol:'file:'},devicePixelRatio:1,
      BirdSound:{footstep:(material,volume)=>footsteps.push(volume)},
      Habitat:{create:()=>({obstacles,setSplats:()=>0})},
      matchMedia:()=>({matches:reduce}),
      document:{getElementById:()=>({getContext:()=>({}),clientWidth:844,clientHeight:390,addEventListener(){}})}
    });
  w.resize();w.center(1);
  const {cam}=w;
  const walk=(forward,slow=false,n=120)=>{
    footsteps.length=0;
    for(let i=0;i<n;i++)w.walk(0,forward,1/60,false,slow);
    return {distance:cam.walked,loudest:Math.max(...footsteps),radius:cam.flushRadius};
  };
  const ordinary=walk(1);
  near(ordinary.distance,6.10,.001);near(ordinary.radius,6,.001);
  w.home();const slow=walk(1,true);
  w.home();const thumb=walk(.39);
  near(slow.distance,thumb.distance,.001);
  assert.ok(slow.distance<ordinary.distance&&slow.loudest<ordinary.loudest);
  w.home();cam.crouched=true;
  walk(0,false,1);
  if(reduce)assert.equal(cam.stance,1);
  else assert.ok(cam.stance>0&&cam.stance<1);
  walk(0);near(eye.y,trail.floor(cam.x,cam.z,1)+1,.0001);
  const crouching=walk(1,true);
  near(crouching.radius,slow.radius*.5,.001);
  near(walk(1).radius,ordinary.radius*.5,.001);
  assert.ok(crouching.distance<slow.distance&&crouching.loudest<slow.loudest);
  assert.ok(crouching.radius<slow.radius&&slow.radius<ordinary.radius);
  const id=sim.ids()[0],bird=sim.sample(id,0);
  obstacles.push({x:cam.x+.5,z:cam.z,r:.15});
  assert.ok(w.screened(cam.x+1,cam.z));
  assert.ok(!w.screened(cam.x-1,cam.z));
  assert.ok(!w.screened(cam.x+1,cam.z+1));
  const approach=(d,flushRadius,velocityX=0,covered=false)=>
    sim.step(.1,null,{x:bird.x+d,y:bird.y,z:bird.z,flushRadius,velocityX},()=>covered);
  approach(5.9,slow.radius);assert.equal(sim.sample(id,.12).mode,'rest');
  approach(5.9,ordinary.radius,3);assert.equal(sim.sample(id,.12).mode,'rest');
  approach(5.9,ordinary.radius,-3,true);assert.equal(sim.sample(id,.12).mode,'rest');
  approach(5.9,ordinary.radius);assert.equal(sim.sample(id,.12).mode,'flight');
  sim.reset(1,reduce);
  const next=sim.ids()[0],other=sim.sample(next,0);
  sim.step(.1,null,{x:other.x+.6,z:other.z,y:other.y,flushRadius:crouching.radius},()=>true);
  assert.equal(sim.sample(next,.12).mode,'flight');
  cam.crouched=false;walk(0);
  near(eye.y,trail.floor(cam.x,cam.z,1)+1.62,.0001);
  cam.crouched=true;walk(0);w.home();
  assert.equal(cam.crouched,false);assert.equal(cam.stance,0);
}
sensor().then(()=>{
  field(false);field(true);
  console.log('Gyro sweep, clutch, idle, crouch, quiet steps and bird approach passed');
}).catch(e=>{console.error(e);process.exitCode=1});
