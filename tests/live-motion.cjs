// Run with node tests/live-motion.cjs. Exercise real room callbacks with a
// deterministic clock and a socket stand-in. No browser or backend required.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../web/live.js'),'utf8');
const near=(a,b,e=1e-4)=>assert.ok(Math.abs(a-b)<=e,a+' expected near '+b);
function client(){
  let now=10000,ws,peer;
  const sent=[],button={form:{}},dialog={open:false,querySelectorAll:()=>[],close(){this.open=false}};
  const box={hidden:true,dataset:{},querySelector:()=>({}),classList:{toggle(){}},blur(){},setAttribute(){}};
  class WebSocket{
    static OPEN=1;
    constructor(){ws=this;this.readyState=1;this.bufferedAmount=0}
    send(s){sent.push(JSON.parse(s))}
  }
  const window={};
  vm.runInNewContext(source,{
    window,WebSocket,dialog,document:{documentElement:{hasAttribute:()=>false},
      getElementById:id=>id==='liveJoin'?button:id==='parkPlan'?null:box},
    performance:{now:()=>now},setTimeout(){},clearTimeout(){},fetch:async()=>({}),
    panel(){dialog.open=true},location:{protocol:'https:'},FieldAccount:{},sessionStorage:{getItem:()=>'拍鸟',setItem(){}},
    BirdRace:{},Waypoint:{clear(){}},FieldDrive:{receive(){}},Scouting:{state(){},step(){}},
    PeerDemo:{realtime(a){peer=a[0]},online(){},equipment:()=>({})},
    ready:true,cam:{season:1,place:4},raised:0,Shushan:{floor:()=>0},FieldMap:{paint(){}},toast(){},
    World:{clear:()=>true,project(){},angle:a=>Math.atan2(Math.sin(a),Math.cos(a))}
  });
  const room=window.LiveRoom;
  room.show();button.form.onsubmit({preventDefault(){}});
  const receive=m=>ws.onmessage({data:JSON.stringify(m)});
  receive({type:'welcome',roomTicks:0,id:1,name:'拍鸟',team:0,x:0,z:0});
  return {
    put(t,q,delay=0){
      now=10000+t+delay;
      const other={id:2,name:'山雀',team:0,x:0,z:0,yaw:0,pitch:0,lift:0,...q};
      receive({type:'state',roomTicks:t,players:q===null?[room.self]:[room.self,other]});
    },
    frame(t){now=10000+t;room.step();return peer},
    get raw(){return room.players[1]},get peer(){return peer},sent
  };
}
function walk(hz,jitter){
  const sim=client(),speeds=[],lags=[];
  let seq=0,prev=0,p;
  for(let frame=0;frame<=hz*4;frame++){
    const ms=frame*1000/hz;
    while(seq<=30&&seq*100+jitter[seq%jitter.length]<=ms){
      sim.put(seq*100,{z:-seq*.3},jitter[seq%jitter.length]);seq++;
    }
    p=sim.frame(ms);
    if(ms>=600&&ms<3000){
      speeds.push((prev-p.z)*hz);
      lags.push(ms+p.z*1000/3);
    }
    assert.ok(p.z<=prev+1e-6&&p.z>=-9.00001,'movement reversed or overshot');
    prev=p.z;
  }
  const rms=Math.sqrt(speeds.reduce((v,s)=>v+(s-3)**2,0)/speeds.length);
  assert.ok(rms<.17,'uneven speed '+rms);
  assert.ok(Math.max(...lags)<210&&Math.min(...lags)>125);
  near(p.z,-9);near(p.step,9*4.6);near(p.gait,0);near(p.forward,1);near(p.strafe,0);
  assert.equal(sim.sent.length,1,'observer should send once while stationary');
  console.log(hz+' fps, peak jitter '+Math.max(...jitter)+' ms, speed RMS error '+rms.toFixed(3)+' m/s, max lag '+Math.round(Math.max(...lags))+' ms');
}
for(const hz of [30,60,120]){
  walk(hz,[0]);
  walk(hz,[0,25,4,40,9,18,57]);
}
// Coalesced updates from a slow socket must catch up without a speed spike.
const burst=client();
let before=0;
for(let n=0;n<=120;n++){
  if(n%6===0&&n!==42&&n!==48)burst.put(n*1000/60,{z:-n*.05});
  const {z}=burst.frame(n*1000/60);
  assert.ok(z<=before&&before-z<=5/60+1e-6);
  before=z;
}
near(before,-5.47,.03);
const s=client();
s.put(0,{yaw:3.13});s.frame(0);
s.put(100,{yaw:-3.13,x:.3,lift:1,crouched:true});
near(s.raw.x,.3);
for(let t=100;t<=1000;t+=10)assert.ok(Math.abs(s.frame(t).yaw)>3);
near(s.peer.strafe,-1,.01);near(s.peer.stance,1);near(s.peer.lift,1);
s.put(1100,{x:22,z:0,skin:'pine'}); // teleport
near(s.peer.x,22);near(s.peer.gait,0);near(s.peer.step,0);
s.put(1200,{x:22,z:.3,skin:'pine'});
for(let t=1200;t<1700;t+=10)s.frame(t);
near(s.peer.forward,-1);near(s.peer.strafe,0);
s.put(1700,{x:22,z:.6,skin:'pine'});
s.put(1800,{x:22,z:.6,skin:'polar'});
s.frame(2600); // resumed from a suspended tab
near(s.peer.z,.6);near(s.peer.gait,0);assert.equal(s.peer.skin,'polar');
s.put(2700,{x:22,z:.6,kind:'bike',driver:2,seat:0});
s.put(2800,{x:22,z:1.5,kind:'bike',driver:2,seat:0});
for(let t=2800;t<3140;t+=10)s.frame(t);
near(s.peer.gait,0);assert.equal(s.peer.kind,'bike');
s.put(3200,null);assert.equal(s.peer,undefined);
s.put(3400,{x:21});near(s.peer.x,21);near(s.peer.forward,1);
console.log('Remote stop, turn, strafe, backstep, teleport, resume, vehicle and slot reuse passed');
