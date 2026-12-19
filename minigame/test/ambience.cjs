'use strict';
// Render nine seconds of the actual mix offline. Check every tenth of a
// second, including both loop boundaries, and ensure calls cannot stop it.
module.exports=async({p,tap,state,wait,shot,errors})=>{
  const assert=require('node:assert/strict');
  await p.evaluate(()=>{
    window.ctxList=[];
    wx.createWebAudioContext=()=>{
      const context=new OfflineAudioContext(2,44100*9,44100);
      ctxList.push(context);
      return context;
    };
  });
  await tap('start');await tap('go');await wait(()=>app.state().mode==='field');
  await tap('listen');await wait(()=>!!window.played);
  const values=await p.evaluate(async()=>{
    const buffer=await ctxList[0].startRendering();
    const samples=buffer.getChannelData(0),levels=[];
    for(let start=0;start<samples.length;start+=4410){
      let sum=0;
      for(let i=start;i<start+4410;i++)sum+=samples[i]*samples[i];
      levels.push(Math.sqrt(sum/4410));
    }
    return [Math.min(...levels),Math.max(...levels),ctxList.length];
  });
  assert(values[0]>.0001&&values[1]<.25&&values[2]===1,values.toString());
  assert.equal(errors.length,0);
  console.log('PASS 90 continuous 100 ms audio windows, RMS min/max',...values.slice(0,2));
};
