// Simulate the audio clock, with no output device, timers or downloads.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../web/sound.js'),'utf8');
let ctx,probes=0,nodes=0,starts=0;
const param=()=>({updates:0,setTargetAtTime(value,t,decay){
  assert.ok(Number.isFinite(value)&&decay>0);this.value=value;this.updates++;
},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
function node(){
  nodes++;
  return {connect(){},disconnect(){},start(){starts++},stop(){},gain:param(),frequency:param(),Q:param(),pan:param()};
}
class Audio {
  constructor(){ctx=this;this.currentTime=0;this.state='running';this.sampleRate=8000}
  createBuffer(c,n){return {getChannelData:()=>new Float32Array(n)}}
  createGain=node;createStereoPanner=node;createBufferSource=node;createOscillator=node;createBiquadFilter=node;
}
const window={AudioContext:Audio},document={hidden:false,addEventListener(){}};
vm.runInNewContext(source.replace('window.BirdSound =','window.read=()=>({water,waterPan,rapids});window.BirdSound ='),{
  window,document,Heng:{waterDist(x,z){probes++;return 10-x}},clearTimeout(){},setTimeout(){},
  Trail:{shore:()=>5,far:()=>8,lake2D:()=>3,lake3D:()=>2},Shushan:{lakes:[{x:0,z:0,radial:true,edge:()=>36}]},
  Laoshan:{gap:3000,coast:()=>210}
});
const sound=window.BirdSound,cam={place:7,x:8,y:2,z:-400,yaw:0};
sound.scene(7);sound.unlock();
const initial=nodes;
function frame(t){ctx.currentTime=t;sound.updateField(cam)}
frame(0);
const {water,waterPan,rapids}=window.read(),near=water.gain.value;
assert.ok(waterPan.pan.value>0);
cam.yaw=Math.PI;
for(let i=1;i<=1200;i++)frame(i/120);
assert.equal(probes,5);assert.equal(nodes,initial);
assert.ok(waterPan.pan.value<0&&waterPan.pan.updates<=72);
cam.x=-110;frame(11);
assert.ok(water.gain.value<near*.15&&rapids.gain.value<.001);
cam.z=12;frame(12);
assert.ok(rapids.gain.value>.05);
const event={x:cam.x+3,y:0,z:12,age:.01,king:true};
const before=starts;
for(let i=0;i<7;i++)sound.splash(cam,event);
assert.equal(starts,before+1);
frame(13);sound.splash(cam,{...event,x:120});assert.equal(starts,before+1);
sound.enable(false);frame(14);sound.splash(cam,event);
assert.equal(starts,before+1);
ctx.createStereoPanner=undefined;
sound.enable(true);
for(let i=0;i<8;i++){
  cam.place=i;sound.scene(i);frame(i+16);
  assert.ok(window.read().water.gain.value>=0);
}
console.log('PASS eight habitats, 120Hz view, bank proximity, pan, crest, splash deduplication, mute and mono fallback');
