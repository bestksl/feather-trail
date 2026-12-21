// Export real JPEGs from the album on loopback or from the offline game.
// Reproducible scene and camera position. No image edits or simulated capture.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright'),sharp=require('sharp');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
const out=process.env.XY_CAPTURE||'work';
fs.mkdirSync(out,{recursive:true});
async function capture(browser,name,map,id,mm,side,steps){
 const ctx=await browser.newContext({offline:url.protocol==='file:',acceptDownloads:true,viewport:{width:1440,height:900},reducedMotion:'reduce'});
 try{
  const p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  p.setDefaultTimeout(18000);
  await p.addInitScript(()=>{
   let seed=10871;
   Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  });
  url.search='?map='+map+'&season=summer&spot=ring';
  await p.goto(url.href,{waitUntil:'domcontentloaded'});
  if(map==='night'){
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===5);
    await require('./finish-ride.cjs').visit(p,13);
  }
  await p.waitForFunction(id=>typeof ready!=='undefined'&&ready&&group.some(b=>b.id===id),id);
  await p.keyboard.down('f');
  await p.waitForFunction(()=>hold&&!travel);
  for(let i=0;i<side;i++)await p.keyboard.press('c');
  for(let i=0;i<steps;i++)await p.keyboard.press('i');
  const state=await p.evaluate(([id,mm])=>{
    setZoom(mm);
    const b0=group.find(b=>b.id===id);
    Object.assign(cam,{yaw:Math.atan2(b0.x-cam.x,cam.z-b0.z),pitch:0});
    cam.pitch=World.bearing(b0.x,b0.y,b0.z).el;
    for(let step=0;step<6;step++){
      group=World.flock(clock);
      const b=group.find(b=>b.id===id),[x,y]=World.sight();
      World.pan(x-(b.left+b.sw*b.eye[0]),y-(b.sy+b.sh*b.eye[1]));
    }
    clearFocus();
    return [cam.focusThird||0,fstop(),tele];
  },[id,mm]);
  console.log(name,state);
  assert.equal(state[0],[0,-1,1][side]);assert.equal(state[2],mm);
  try{await p.waitForFunction(id=>lock===id,id,{timeout:6000})}
  finally{await p.screenshot({path:path.join(out,name+'-finder.jpg'),quality:92})}
  await p.keyboard.press('Space');
  await p.waitForFunction(()=>!shooting&&photos.length);
  await p.keyboard.up('f');
  const data=await p.evaluate(()=>[photos[0].bird,photos[0].score,photos[0].mm,photos[0].fstop]);
  assert.equal(data[0],id);assert.equal(data[2],mm);assert.equal(data[3],state[1]);
  await p.click('#album');await p.click('[data-shot="0"]');
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#download')]);
  const file=path.join(out,name+'.jpg');
  await dl.saveAs(file);
  const {width,height,format}=await sharp(file).metadata();
  console.log(dl.suggestedFilename(),data,width,height,format);
  assert.ok(width>=2559&&height>=1599&&format==='jpeg');
  assert.deepEqual(errors,[]);
 }finally{await ctx.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try{
  for(const spec of [['pitta','shushan',18,470,2,2],['tit','shushan',19,740,2,2],['owl','night',27,640,2,0]]){
   try{await capture(browser,...spec)}catch(e){console.error(e);process.exitCode=1}
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
