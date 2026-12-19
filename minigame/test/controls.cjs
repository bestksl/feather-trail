'use strict';
const assert=require('node:assert/strict');
module.exports=async({p,tap,state,wait,shot,errors})=>{
  await p.evaluate(()=>{
    wx.onDeviceMotionChange=fn=>events.attitude=fn;
    wx.offDeviceMotionChange=fn=>{if(events.attitude===fn)events.attitude=null};
    wx.startDeviceMotionListening=()=>{
      events.pose={alpha:0,beta:Math.PI/2,gamma:0};
      events.attitude(events.pose);
      events.sensorTicks=setInterval(()=>events.attitude?.(events.pose),20);
    };
    wx.stopDeviceMotionListening=()=>clearInterval(events.sensorTicks);
    window.keyTouch=(key,type,dx=0,dy=0)=>{
      const {scale,zones}=app.state(),z=zones.find(v=>v.id===key);
      touch(type,(z.x+z.w/2+dx)*scale,(z.y+z.h/2+dy)*scale,11);
    };
  });
  await tap('start');await tap('go');await wait(()=>app.state().gyro&&app.state().mode==='field');
  await p.waitForTimeout(400);await shot('gyro-enabled');
  for(const [width,height,inset] of [[792,353,34],[667,375,0],[844,390,0]]){
    await p.setViewportSize({width,height});
    await p.evaluate(inset=>{
      window.insets={left:inset,right:innerWidth-inset,top:0,bottom:innerHeight-(inset?18:0)};
      events.WindowResize();
    },inset);
    await p.waitForTimeout(220);
    for(const aiming of [false,true]){
      if(aiming){await tap('shutter');await wait(()=>app.state().hold&&!app.state().travel)}
      const {zones,scale}=await state();
      const trigger=zones.find(z=>z.id==='shutter'),rail=zones.find(z=>z.id==='loadout');
      assert(!zones.some(z=>z.id==='gyroRest'));
      assert(trigger.w>=100&&trigger.h>=100);
      assert(rail.y+rail.h+14<=trigger.y&&rail.x>trigger.x+trigger.w/2);
      for(const z of zones){
        if(z!==trigger)assert(z.x+z.w<=trigger.x||z.x>=trigger.x+trigger.w||z.y+z.h<=trigger.y||z.y>=trigger.y+trigger.h,'shutter overlap '+z.id);
        assert(z.x*scale>=inset-1&&(z.x+z.w)*scale<=width-inset+1,z.id);
        assert(z.y*scale>=44||(z.x+z.w)*scale<=width*.66,z.id);
        assert(z.y>=0&&(z.y+z.h)*scale<=height+1,z.id);
        assert.equal(zones.find(t=>z.x+z.w/2>=t.x&&z.x+z.w/2<=t.x+t.w&&z.y+z.h/2>=t.y&&z.y+z.h/2<=t.y+t.h).id,z.id);
      }
      await shot('controls-'+width+(aiming?'-evf':''));
      if(aiming){await tap('lower');await wait(()=>!app.state().travel)}
    }
  }
  const sample=(a,b=0)=>p.evaluate(([alpha,pitch])=>events.attitude(events.pose={alpha,beta:Math.PI/2+pitch,gamma:0}),[a,b]);
  await sample(0);await sample(-.12,.04);await wait(()=>app.state().yaw>.10&&app.state().pitch>.016);
  const press=(...args)=>p.evaluate(a=>keyTouch(...a),args);
  await sample(-.19);await wait(()=>app.state().yaw>.15);
  await tap('more');const paused=await state();await sample(1.1);await tap('close');
  await sample(1.1);await p.waitForTimeout(140);assert(Math.abs((await state()).yaw-paused.yaw)<1e-9);
  await p.evaluate(()=>{events.Hide();events.Show()});await wait(()=>app.state().gyro);
  await tap('more');await tap('flipX');await tap('flipY');await tap('close');
  const base=await state();
  await sample(0);await sample(-.12,.04);
  await p.waitForTimeout(250);const flipped=await state();assert(flipped.yaw<base.yaw-.09&&flipped.pitch<base.pitch-.02);
  await tap('more');await tap('flipX');await tap('flipY');await tap('close');
  await tap('gyro');assert.equal((await state()).gyro,false);
  await p.evaluate(()=>{events.Hide();events.Show()});await p.waitForTimeout(160);
  assert.equal((await state()).gyro,false);
  await tap('more');await tap('item3');await p.waitForTimeout(300);
  const start=await state();
  await p.evaluate(()=>{touch('Start',478,173);touch('Move',518,189);touch('End',518,189)});
  const end=await state();
  assert(Math.abs(end.yaw-start.yaw-.17624185)<.0001&&Math.abs(end.pitch-start.pitch+.07049674)<.0001);
  await tap('shutter');await wait(()=>app.state().hold&&!app.state().travel);await shot('sensor-finder');
  await tap('auto');const orig=await state();
  await press('shutter','Start');await press('shutter','Move',23,-9);await p.waitForTimeout(310);
  const moved=await state();assert(moved.yaw>orig.yaw&&moved.pitch>orig.pitch);
  const released=await p.evaluate(()=>{keyTouch('shutter','End');return app.state().yaw});
  await p.waitForTimeout(180);assert(Math.abs((await state()).yaw-released)<1e-9);
  await tap('lower');await wait(()=>!app.state().travel);
  await p.evaluate(()=>touch('Start',455,164));await wait(()=>app.state().hold);
  await p.evaluate(()=>touch('End',455,164));await wait(()=>!app.state().hold&&!app.state().travel);
  await tap('loadout');await tap('macro');await tap('shutter');
  await wait(()=>app.state().hold&&!app.state().travel);assert.equal((await state()).scope,100);
  await tap('lower');await wait(()=>!app.state().travel);await tap('loadout');await tap('long');
  await tap('shutter');await wait(()=>app.state().hold&&!app.state().travel);assert.equal((await state()).scope,380);
  await tap('lower');await wait(()=>!app.state().travel);
  await tap('motor');await tap('item2');await wait(()=>app.state().ride==='jeep');
  await press('stick','Start',0,-45);await p.waitForTimeout(520);await press('stick','End');
  assert((await state()).z<orig.z);await shot('drive');await tap('brake');await tap('leaveRide');
  await p.evaluate(()=>{
    wx.startDeviceMotionListening=({fail})=>fail();
    wx.onGyroscopeChange=fn=>events.rate=fn;
    wx.offGyroscopeChange=()=>events.rate=null;
    wx.startGyroscope=()=>events.rate({x:0,y:0});
  });
  await tap('gyro');await wait(()=>app.state().gyro);const a=await state();
  await p.evaluate(async()=>{
    for(let i=0;i<5;i++){await new Promise(r=>setTimeout(r,22));events.rate({x:-.8,y:-.45})}
  });
  await p.waitForTimeout(180);
  const d=await state();assert(d.yaw>a.yaw&&d.pitch>a.pitch);
  await tap('home');assert.equal((await state()).gyro,false);
  await p.evaluate(()=>{
    wx.startDeviceMotionListening=()=>events.attitude({alpha:0,beta:Math.PI/2,gamma:0});
    wx.startGyroscope=()=>{
      events.rate({x:0,y:0});
      events.rateLoop=setInterval(()=>events.rate?.({x:0,y:0}),20);
    };
    wx.stopGyroscope=()=>clearInterval(events.rateLoop);
  });
  await tap('start');await tap('go');await wait(()=>app.state().gyro);
  await wait(()=>!!events.rate&&!events.attitude&&app.state().gyro);
  await tap('more');await tap('switchSensor');await wait(()=>!!events.attitude);
  await wait(()=>!!events.rate&&!events.attitude&&app.state().gyro);
  await tap('close');
  await tap('more');await p.waitForTimeout(900);await shot('gyro-fallback');
  await tap('switchSensor');await wait(()=>!!events.attitude&&!events.rate);
  await p.evaluate(()=>{events.Hide();events.Show()});
  await wait(()=>app.state().gyro);
  await tap('close');await tap('home');
  await p.evaluate(()=>{wx.startDeviceMotionListening=()=>events.attitude({alpha:0,beta:0,gamma:0})});
  await tap('start');await tap('go');await wait(()=>!!events.rate&&!events.attitude&&app.state().gyro);
  await tap('home');assert(!(await state()).gyro);
  await p.evaluate(()=>{
    window.choices=[];
    wx.getPrivacySetting=({success})=>success({needAuthorization:true});
    wx.startDeviceMotionListening=({fail})=>events.privacy(({event})=>{
      choices.push(event);
      if(event==='agree')events.attitude({alpha:0,beta:Math.PI/2,gamma:0});
      if(event==='disagree')fail({errno:104});
    });
  });
  await tap('start');await tap('go');await wait(()=>app.state().mode==='field');
  assert(!(await state()).gyro);
  await tap('gyro');await wait(()=>app.state().panel==='privacy');await shot('gyro-permission');
  await tap('decline');assert(!(await state()).gyro);
  await tap('gyro');await tap('consent');await wait(()=>app.state().gyro);
  assert.deepEqual(await p.evaluate(()=>choices),['exposureAuthorization','disagree','exposureAuthorization','agree']);
  await tap('home');
  assert.equal(errors.length,0);
  console.log('PASS: gesture angles, hold, attitude, shutter clearance, idle, opt out, pan stick, vehicle, angular rate fallback');
}
