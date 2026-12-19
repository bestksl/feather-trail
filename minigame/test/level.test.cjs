'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const code=require('node:fs').readFileSync(require('node:path').join(__dirname,'../../dist/wechat/field.js'),'utf8');
function emulator(){
  let time=1000,rate,attitude;
  const settings={gyroGain:'off'},cam={pitch:0,yaw:0};
  const env={document:{hidden:false},idle(){},ready:true,mode:'field',panel:'',hold:false,travel:null,tele:400,dirty:false,
    performance:{now:()=>time},Date:{now:()=>time},setTimeout(){},clearTimeout(){},
    wx:{
      onGyroscopeChange:fn=>rate=fn,startGyroscope(){},
      onDeviceMotionChange:fn=>attitude=fn,startDeviceMotionListening(){}
    },
    getSettings:()=>settings,save:patch=>Object.assign(settings,patch),cam,World:{scale:()=>1},
    clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),nudge:(x,y)=>{cam.yaw-=x;cam.pitch+=y}
  };
  const filter=code.slice(code.indexOf('const PanGyro=(()=>'),code.indexOf('})();',code.indexOf('const PanGyro=(()=>'))+5);
  const adapter=code.slice(code.indexOf('let gyroIssue='),code.indexOf('const touches=new Map()',code.indexOf('let gyroIssue=')));
  const api=vm.runInNewContext(filter+'\n'+adapter+'\nstartSensor();({motionInput,flipAxis,resetMotion})',env);
  assert.equal(typeof rate,'function');assert.equal(attitude,undefined);
  function feed(x,y,n=1){
    for(let i=0;i<n;i++){time+=20;rate({x,y,z:0});api.motionInput(.02)}
  }
  feed(0,0);
  return {feed,api,cam,env};
}
test('角速度在平视、俯拍、抬回平视下保持相同转向，轴开关独立',()=>{
  const {feed,cam,api}=emulator();
  for(const pitch of [0,-.9,0]){
    cam.pitch=pitch;api.resetMotion();feed(0,0);
    const start=cam.yaw;
    feed(-.6,0,12);feed(0,0,18);
    assert(Math.abs(cam.yaw-start-.144)<.002);assert.equal(cam.pitch,pitch);
  }
  const prev=cam.yaw;
  api.flipAxis('X');feed(0,0);feed(-.6,-.6,12);feed(0,0,18);
  assert(cam.yaw<prev-.12&&cam.pitch>.12);
  const y=cam.pitch;
  api.flipAxis('Y');feed(0,0);feed(0,-.6,12);feed(0,0,18);assert(cam.pitch<y-.12);
});
test('连续抬头后水平转向不衰减，举镜、收镜均可反向微调',()=>{
  const {feed,cam,env}=emulator();
  feed(0,-2,40);feed(0,0,20);feed(-.5,0,10);assert(cam.yaw>.08);
  feed(0,2,40);feed(0,0,20);assert(Math.abs(cam.pitch)<.005);
  env.hold=true;const x=cam.yaw;feed(.5,0,10);assert(cam.yaw<x-.03);
  env.hold=false;feed(-.5,0,10);assert(cam.yaw>x);
});
