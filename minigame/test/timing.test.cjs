'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const loop=fs.readFileSync(path.join(__dirname,'../src/loop.js'),'utf8');
const pace=fs.readFileSync(path.join(__dirname,'../../web/cadence.js'),'utf8');
function counter(){
  return vm.runInNewContext(pace+'\nlet dirty=false,panel=null;\n'+loop.slice(0,loop.indexOf('// The default framebuffer'))+
    '\n({sampleFps,beginPreview,resetFps,value:()=>fps,rate:()=>FramePace.hz})');
}
for(const rate of [24,30,60,90,120]){
  test('模拟 '+rate+' FPS，计数与回调频率分开，暂停不计入',()=>{
    const meter=counter();
    for(let i=0;i<=rate*2;i++){
      const ms=1e4+i*1000/rate;
      meter.sampleFps(Math.floor(ms),ms);
    }
    assert.equal(meter.value(),rate);
    assert.equal(meter.rate(),rate);
    meter.beginPreview();
    for(let i=0;i<=30;i++)meter.sampleFps(Math.floor(1e6+i*1000/30));
    assert.equal(meter.value(),30);
    meter.resetFps();assert.equal(meter.value(),0);
  });
}
