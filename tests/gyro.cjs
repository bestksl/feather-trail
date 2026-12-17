// node tests/gyro.cjs — W3C deviceorientation samples, no hardware or network.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../web/gyro.js'),'utf8');
const rad=Math.PI/180;
function phone(requestPermission){
  let time=0;
  const timers=new Map(),messages=[];
  const win=new EventTarget(),doc=new EventTarget(),screen=new EventTarget();
  Object.assign(win,{DeviceOrientationEvent:{requestPermission},isSecureContext:true,screen:{orientation:screen}});
  const gyro=vm.runInNewContext(source+'\nPanGyro',{
    window:win,document:doc,performance:{now:()=>time},
    setTimeout:(fn,ms)=>{timers.set(fn,time+ms);return fn},
    clearTimeout:fn=>timers.delete(fn)
  });
  function advance(ms){
    time+=ms;
    for(const [fn,end] of timers)if(time>=end){timers.delete(fn);fn()}
  }
  function sample(alpha,beta=90,gamma=0){
    win.dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha,beta,gamma}));
  }
  function move(frames=1,rotated=false,hz=60){
    let x=0,y=0;
    for(let i=0;i<frames;i++){
      advance(1000/hz);
      const {yaw,pitch}=gyro.read(1/hz,rotated);
      x+=yaw/rad;y+=pitch/rad;
    }
    return [x,y];
  }
  const hide=value=>{doc.hidden=value;doc.dispatchEvent(new Event('visibilitychange'))};
  return {win,gyro,timers,sample,advance,screen,move,hide,messages,toggle:()=>gyro.toggle(s=>messages.push(s))};
}
function near([x,y],a,b){
  assert.ok(Math.hypot(x-a,y-b)<.05,'expected '+[a,b]+' degrees, got '+[x,y]);
}
(async()=>{
  for(const state of ['denied','error','insecure','unsupported']){
    const p=phone(async()=>{if(state==='error')throw new Error();return 'denied'});
    if(state==='insecure')p.win.isSecureContext=false;
    if(state==='unsupported')delete p.win.DeviceOrientationEvent;
    await p.toggle();p.sample(10);
    assert.ok(!p.gyro.pending&&!p.gyro.active&&p.messages.length===1&&!p.timers.size);
  }
  let authorize;
  const pending=phone(()=>new Promise(done=>{authorize=done}));
  const prompt=pending.toggle();
  assert.ok(authorize&&pending.gyro.pending,'permission was requested during the tap');
  pending.advance(6000);
  assert.ok(pending.gyro.pending,'do not time out during system prompt');
  await pending.toggle();authorize('granted');await prompt;
  pending.sample(10);
  assert.ok(!pending.gyro.pending&&!pending.gyro.active&&!pending.timers.size,'cancelled grant ignored');
  const p=phone(async()=>'granted');
  await p.toggle();p.sample(null);p.sample(0,null);p.sample(0,0,NaN);
  p.hide(true);p.advance(4000);p.sample(0);
  assert.ok(p.gyro.pending&&!p.gyro.active,'ignore missing axes and background events');
  p.hide(false);p.advance(3100);
  assert.ok(!p.gyro.pending&&!p.gyro.active);
  assert.match(p.messages.at(-1),/未收到/);
  await p.toggle();p.sample(2);
  assert.ok(p.gyro.active&&!p.gyro.pending&&!p.timers.size);
  assert.deepEqual(p.move(),[0,0]);
  p.sample(354,94);near(p.move(35),8,4);
  p.gyro.reset();p.sample(0,80);p.sample(90,0,-80);
  near(p.move(),0,0); // Same rear axis, rolled 90 degrees.
  p.gyro.reset();p.sample(15,0,1);p.sample(0,0,1);
  near(p.move(),0,0); // Heading degenerates when pointed straight down.
  p.gyro.reset();p.sample(0);p.sample(180,0,0);
  near(p.move(),0,0); // Abrupt sensor recalibration.
  for(const reset of [()=>p.screen.dispatchEvent(new Event('change')),
      ()=>p.win.dispatchEvent(new Event('orientationchange')),
      ()=>{p.hide(true);p.sample(20);p.hide(false)}]){
    p.sample(30);p.sample(20);reset();p.sample(0);
    assert.deepEqual(p.move(),[0,0]);
  }
  p.sample(9);assert.deepEqual(p.move(1,true),[0,0]);
  p.sample(5);p.sample(4);p.advance(600);assert.deepEqual(p.move(1,true),[0,0]);
  p.sample(15);p.advance(400);p.sample(11);near(p.move(30,true),4,0);
  await p.toggle();p.sample(1);p.sample(359);assert.deepEqual(p.move(),[0,0]);
  assert.ok(!p.gyro.pending&&!p.gyro.active);

  for(const [alpha,side,rotated] of [[90,-1,false],[270,1,false],[90,-1,true]]){
    for(const hz of [30,60,120]){
      const q=phone();
      await q.toggle();q.sample(alpha,0,80*side);
      q.move(1,rotated,hz);
      // Lift from 10 degrees down to 6 degrees up, passing through the
      // landscape Euler branch cut, and pan 6 degrees right.
      q.sample(alpha-6,-180,84*side);
      const [right,up]=q.move(hz/2,rotated,hz);
      near([right,up],6,16);
      q.sample(alpha,0,80*side);
      const [left,down]=q.move(hz/2,rotated,hz);
      near([right+left,up+down],0,0);
    }
  }
  const q=phone();
  await q.toggle();q.sample(50);
  for(let i=0;i<40;i++){
    q.sample(50+(i%2?.03:-.03));
    assert.deepEqual(q.move(),[0,0]);
  }
  let slow=0;
  for(let i=1;i<=100;i++){
    q.sample(50-i*.01);
    slow+=q.move()[0];
  }
  near([slow+q.move(30)[0],0],1,0);
  assert.deepEqual(q.move(),[0,0],'no drift or lingering pan after settling');
  console.log('Gyro permissions, timeout, landscape grips, CSS rotation, wrapping, stabilisation and resets passed');
})().catch(e=>{console.error(e);process.exitCode=1});
