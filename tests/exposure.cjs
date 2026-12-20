'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const out=process.env.XY_CAPTURE;
const image=(p,name)=>out?p.screenshot({path:path.join(out,'shutter-'+name+'.png')}):undefined;
// Lifting and lowering the camera can finish synchronously in reduced-motion
// mode. Wait for the actual render before using the resulting pixel coordinates.
async function nextFrame(p){
  const previous=await p.evaluate(()=>clock);
  await p.waitForFunction(t=>clock>t,previous,{timeout:10000});
}
async function resident(p,id){
  // Shared Shushan roosts reuse a species id on several perches with string
  // keys. Exposures target the resident's own keyed bird, not a roost copy.
  return p.evaluate(id=>{
    const b=group.find(b=>b.key===id)||group.find(b=>b.id===id);
    if(!b)return {ok:false,running:LiveRoom.race?.phase==='running',remaining:LiveRoom.race?.remaining??0};
    return {ok:!b.flight,running:LiveRoom.race?.phase==='running',remaining:LiveRoom.race?.remaining??0,
      key:b.key};
  },id);
}
async function waitPerched(p,id){
  // A flying or departing bird is a transient schedule state, not a failed
  // exposure. Wait for the real rest state while the race clock allows it.
  const deadline=Date.now()+8500;
  while(Date.now()<deadline){
    const state=await resident(p,id);
    if(!state.running||state.remaining<=5||state.ok)return state;
    try{
      await p.waitForFunction(id=>{
        const b=group.find(b=>b.key===id)||group.find(b=>b.id===id);
        return LiveRoom.race?.phase!=='running'||(LiveRoom.race?.remaining??0)<=5||!!b&&!b.flight;
      },id,{timeout:Math.max(50,Math.min(1000,deadline-Date.now()))});
    }catch{}
  }
  return resident(p,id);
}
async function locateEye(p,id){
  // A visible bird can be targeted anywhere in frame. For off-screen birds,
  // use a short real mouse drag and remeasure after every render. A single
  // wheel delta does not have the same scale across displays and platforms.
  for(let attempt=0;attempt<6;attempt++){
    await nextFrame(p);
    const target=await p.evaluate(id=>{
      const b=group.find(b=>b.key===id)||group.find(b=>b.id===id);
      if(!b||b.flight||LiveRoom.race?.phase!=='running')return null;
      const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*(b.eye[1]+.035);
      const {az,el}=World.bearing(b.x,b.y,b.z);
      return {x,y,inside:b.visible&&x>45&&x<cam.w-45&&y>90&&y<cam.h-75,
        dx:-az*World.scale(),dy:el*World.scale()};
    },id);
    if(!target)return null;
    if(target.inside)return [target.x,target.y];
    const limit=(n,max)=>Math.max(-max,Math.min(max,n));
    await p.mouse.move(683,384);
    await p.mouse.down();
    try{await p.mouse.move(683+limit(target.dx,525),384+limit(target.dy,250),{steps:3})}
    finally{await p.mouse.up()}
  }
  return null;
}
async function expose(p,id,n,label){
  for(let attempt=0;attempt<4;attempt++){
    const state=await waitPerched(p,id);
    if(!state.running||state.remaining<=5)return false;
    if(!state.ok)continue;
    const saved=await tryExposure(p,id,n,label);
    if(saved)return true;
    if(!await p.evaluate(id=>LiveRoom.race?.phase==='running'&&(LiveRoom.race?.remaining??0)>5&&
      (group.some(b=>b.key===id&&!b.flight)||group.some(b=>b.id===id&&!b.flight)),id))break;
    await p.waitForTimeout(100);
  }
  return false;
}
async function tryExposure(p,id,n,label){
  const eye=await locateEye(p,id);
  if(!eye)return false;
  await p.mouse.move(...eye);
  await p.keyboard.down('f');
  try{
    await p.waitForFunction(()=>!!hold&&!travel&&raised===1,null,{timeout:10000});
    let [x,y]=eye;
    for(let i=0;i<8;i++){
      await nextFrame(p);
      const offset=await p.evaluate(id=>{
        const b=group.find(b=>b.key===id)||group.find(b=>b.id===id);
        if(!b||!b.visible||b.flight)return null;
        const [cx,cy]=World.sight();
        return [(b.left+b.sw*b.eye[0]-cx)/.94,(b.sy+b.sh*(b.eye[1]+.035)-cy)/.94];
      },id);
      if(!offset)return false;
      if(Math.hypot(...offset)<2)break;
      x+=offset[0];y+=offset[1];
      if(x<1||x>1365||y<1||y>767)return false;
      await p.mouse.move(x,y);
    }
    try{
      await p.waitForFunction(id=>{
        const b=group.find(b=>b.key===id)||group.find(b=>b.id===id);
        return (lock===id&&moveRate<.15&&performance.now()-lastCapture>460)||!b||!!b.flight;
      },id,{timeout:8000});
    }catch(e){if(e.name==='TimeoutError')return false;throw e}
    const focused=()=>p.evaluate(id=>lock===id&&LiveRoom.race?.phase==='running',id);
    if(!await focused())return false;
    if(out){await image(p,label);if(!await focused())return false}
    await p.keyboard.press('Space');
    await p.waitForFunction(n=>!shooting&&(photos.length>=n||lock===null),n,{timeout:15000});
    if(await p.evaluate(n=>photos.length<n,n))return false;
    const item=await p.evaluate(async()=>{
      const [p]=await BirdAlbum.list();
      return {id:p.bird,bird:birds[p.bird].name,time:p.time,mm:p.mm,score:p.score,place:p.place,
        season:p.season,jpeg:p.src.startsWith('data:image/jpeg;base64,')};
    });
    assert.equal(item.id,id);assert.equal(item.place,4);assert.equal(item.season,1);assert.ok(item.jpeg);
    console.log(label,item.bird,item.time,item.mm+' mm','personal score',item.score);
    return true;
  }finally{
    await p.keyboard.up('f');
    await p.waitForFunction(()=>!hold&&!travel,null,{timeout:10000});
  }
}
module.exports={expose};
