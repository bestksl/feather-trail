'use strict';
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const path=require('node:path');
module.exports=async({p,tap,state,wait,shot,errors,server})=>{
  const dir=path.resolve(__dirname,'../../work/wechat-sync-025'),children=[];
  const start=(file,args,env)=>new Promise((resolve,reject)=>{
    const child=spawn(path.join(dir,file),args,{env:{...process.env,...env}});
    children.push(child);child.stderr.pipe(process.stderr);
    child.stdout.on('data',b=>{const host=b.toString().match(/127\.0\.0\.1:\d+/);if(host)resolve(host[0])});
    child.on('error',reject);child.on('exit',n=>reject(Error('Server exit '+n)));
  });
  try{
    p.on('console',m=>{if(m.type()==='warning'&&/合影|服装/.test(m.text()))console.log(m.text())});
    await tap('start');await tap('skinPick');
    for(let i=0;i<9;i++){
      await tap('skin'+i);assert((await state()).skinOK);if([0,6,8].includes(i))await shot('wardrobe'+i);
    }
    await tap('skinDone');assert.equal((await state()).skin,'plush');
    await tap('go');await wait(()=>app.state().mode==='field'&&app.state().meter>0);
    await tap('more');const f=(await state()).meter;
    const frozen=(await state()).clock;
    await p.waitForTimeout(1100);assert((await state()).meter>0&&f>0);assert.equal((await state()).clock,frozen);
    await tap('item5');await shot('preferences');await tap('help');await tap('nextHelp');await tap('close');await tap('close');
    await tap('peers');await tap('preset4');await shot('squad');await tap('peerPhoto');
    for(const i of [0,1,2,3,4]){
      await tap('pose'+i);await wait(()=>app.state().portrait);await shot('portrait'+i);
    }
    await tap('savePortrait');await p.waitForTimeout(250);await shot('photoGrid');assert.equal((await state()).photos.length,1);
    await tap('close');await tap('home');await tap('race');await tap('duration');await tap('go');
    await wait(()=>app.state().energy===100);await tap('kit');assert.equal((await state()).panel,'');
    await tap('score');await shot('raceScore');await tap('resume');await tap('home');
    console.log('PASS nine outfits, settings, FPS live with clock paused, team, five portraits, tactical');
    const room=await start('room',['-listen','127.0.0.1:0','-static','web']);
    const relay=await start('relaytest',['-test.run=TestLocalPair'],{TEST_LOOPBACK:room,TEST_CLIENT:'127.0.0.1:'+server.address().port});
    await p.evaluate(relay=>{
      window.cloudPath=[];
      wx.cloud={init:({env})=>cloudPath.push(env),async connectContainer({service,path}){
        cloudPath.push(service,path);
        const s=new WebSocket('ws://'+relay+path);
        return {socketTask:{close:()=>s.close(),send:({data})=>s.send(data),
          onError:f=>s.onerror=f,onClose:f=>s.onclose=f,onOpen:f=>s.onopen=f,onMessage:f=>s.onmessage=f}};
      }};
    },relay);
    await tap('race');await tap('live');await tap('side1');await shot('joinRoom');await tap('connect');
    await wait(()=>app.state().live.length===1);
    assert.equal((await state()).live[0].skin,'plush');
    const web=await p.context().browser().newPage();
    await web.goto('http://'+room+'/live/status');
    await web.evaluate(async()=>{
      window.join=team=>new Promise(resolve=>{
        const s=new WebSocket('ws://'+location.host+'/live');
        s.onopen=()=>s.send(JSON.stringify({type:'join',team,name:team?'红杉':'蓝鲸',skin:'polar',uid:0}));
        s.onmessage=e=>{const packet=JSON.parse(e.data);if(packet.type==='state')window.latest=packet;if(packet.type==='welcome')resolve(s)};
      });
      window.ally=await join(0);window.rival=await join(1);
    });
    await wait(()=>app.state().live.length===3);await shot('liveRoom');
    await tap('skinPick');await tap('skin7');await tap('skinDone');await tap('resume');
    await web.waitForFunction(()=>latest.players.some(p=>p.skin==='puffer'),null,{timeout:15000});
    await tap('stations');await shot('roomMap');await tap('mapStops');
    const snapshot=await state(),peer=snapshot.live.find(o=>o.id!==snapshot.local);
    await tap('locate'+peer.id);await tap('motor');await shot('motors');await tap('item2');await wait(()=>app.state().ride==='jeep');
    await web.evaluate(id=>ally.send(JSON.stringify({type:'ride',driver:id})),(await state()).local);
    await wait(()=>app.state().live.some(p=>p.seat===1));
    await tap('leaveRide');await wait(()=>!app.state().ride);await p.waitForTimeout(300);
    await tap('peers');await tap('score');await tap('startRace');await wait(()=>app.state().round?.phase==='running');
    await tap('scopeOpen');assert((await state()).scopeOn);await shot('binocular');await tap('scopeExit');
    await tap('intelOpen');await shot('intel');await tap('close');
    await web.evaluate(()=>rival.send(JSON.stringify({type:'shot',bird:18,match:latest.race.match})));
    await wait(()=>app.state().round?.teams[1]?.length===1);
    await tap('peers');await tap('leave');await tap('peers');await tap('live');await tap('connect');
    await wait(()=>app.state().live.length===3);await tap('leave');
    console.log('PASS cloud socket mock, real Go proxy + room, web clients, skins, shared jeep, race, rejoin',await p.evaluate(()=>cloudPath));
    assert.deepEqual(errors,[]);
  }catch(e){const s=await state();console.log(s.mode,s.panel,s.notice,s.zones.map(z=>z.id),s.live,s.round);throw e}
  finally{for(const child of children)child.kill()}
};
