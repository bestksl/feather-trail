'use strict';
const assert=require('node:assert/strict');
const sharp=require('sharp');
module.exports=async function check({p,tap,state,wait,shot,errors}){
  async function visible(name){
    const data=await p.screenshot();
    assert.equal(await p.evaluate(()=>app.glError()),0,name+' WebGL error');
    const stats=await sharp(data).stats();
    const peak=Math.max(...stats.channels.slice(0,3).map(c=>c.max));
    console.log(name,'max RGB',peak);
    await shot('recovery-'+name);
    assert(peak>110&&stats.channels[1].stdev>10,name+' left a blank frame');
    assert.equal(await p.evaluate(()=>app.glError()),0,name+' WebGL error');
  }
  async function erase(){
    // Emulate a host which discarded the surface while keeping the JS VM.
    await p.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2');gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.flush()});
    await p.waitForTimeout(700);
  }
  await visible('home');
  await erase();await visible('idle');
  await tap('start');await erase();await visible('menu');
  await p.evaluate(()=>events.Hide());await erase();
  await p.evaluate(()=>events.Show());await p.waitForTimeout(300);await visible('menu-return');
  await p.evaluate(()=>{
    const load=wx.loadSubpackage;
    wx.loadSubpackage=opts=>{setTimeout(()=>load(opts),1800)};
  });
  await tap('go');await wait(()=>app.state().mode==='loading');
  await erase();await visible('loading');
  await tap('cancel');await p.waitForTimeout(1500);
  assert.equal((await state()).mode,'home');
  await tap('start');await tap('go');await wait(()=>app.state().mode==='field');
  await p.waitForTimeout(500);
  await visible('field');
  await tap('more');
  const paused=(await state()).clock;await visible('settings-before');
  await erase();await visible('settings');
  assert.equal((await state()).clock,paused);
  await p.evaluate(()=>events.Hide());await erase();await p.evaluate(()=>events.Show());
  await p.waitForTimeout(420);await visible('settings-return');assert.equal((await state()).clock,paused);
  await tap('close');
  await p.evaluate(()=>{
    events.Hide();
    window.lose=document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
    lose.loseContext();
  });
  await p.waitForTimeout(350);
  await p.evaluate(()=>{events.Show();lose.restoreContext()});
  await p.waitForTimeout(1200);
  await visible('restored');assert.equal((await state()).mode,'field');
  const t=(await state()).clock;
  await p.waitForFunction(t=>app.state().clock>t+.1,t,{timeout:15000});
  assert.deepEqual(errors,[]);
};
