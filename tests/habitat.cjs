// Run via python3 tests/loopback.py tests/habitat.cjs. Optional XY_CAPTURE
// exports the actual saved JPEGs from the album without touching the pixels.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const url=new URL(process.argv[2]||require('node:url').pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');

async function run(browser,mobile){
  const ctx=await browser.newContext({viewport:mobile?{width:844,height:390}:{width:1366,height:768},
    isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,reducedMotion:mobile?'no-preference':'reduce'});
  try{
    const p=await ctx.newPage(),errors=[],tap=s=>mobile?p.tap(s):p.click(s);
    p.setDefaultTimeout(15000);
    p.on('pageerror',err=>errors.push(err.message));
    p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/i.test(m.text()))errors.push(m.text().slice(0,200))});
    await p.addInitScript(()=>{localStorage.setItem('xy:body','canon');localStorage.setItem('xy:optic','zoom')});
    await p.goto(url.href);
    await tap(mobile?'[data-season=summer]':'[data-season=autumn]');
    await tap('#enterSite');await tap('#startGame');
    await p.waitForFunction(()=>ready&&cam.place===4&&group.length>=3);
    assert.equal(await p.evaluate(()=>group.filter(b=>String(b.key).startsWith('lake-')).length),0);
    await tap('#minimap');await tap('#mapStops');await tap('[data-stop="3"]');
    await require('./finish-ride.cjs')(p,3);
    // Riding up to the grove can flush the flock. Back up half a metre,
    // crouch and let the birds settle at their original perches.
    if(mobile)await tap('#crouch');else await p.keyboard.press('Control');
    await p.waitForFunction(()=>cam.stance===1);
    await p.evaluate(()=>{for(let i=0;i<10;i++)World.walk(0,-1,.03,false)});
    const settled=await p.evaluate(()=>clock+1.2);
    await p.waitForFunction(after=>{
      const flock=group.filter(b=>String(b.key).startsWith('lake-'));
      return clock>after&&!dialog.open&&flock.length>=10&&flock.every(b=>!b.flight)&&
        flock.some(b=>b.key==='lake-1'&&Math.abs(b.z-Shushan.stations[3].z)<1);
    },settled,{timeout:45000});
    const flock=await p.evaluate(()=>{
      const members=group.filter(b=>String(b.key).startsWith('lake-'));
      return {species:[...new Set(members.map(b=>b.id))],individuals:new Set(members.map(b=>b.key)).size,
        depths:new Set(members.map(b=>Math.floor(b.depth))).size,clear:World.clear(cam.x,cam.z)};
    });
    assert.deepEqual(flock.species,[19]);
    assert.ok(flock.individuals>=10&&flock.depths>=3&&flock.clear);
    async function photograph(lens,mm,mode,n){
      await tap('#kitBtn');await tap('[data-optic="'+lens+'"]');
      await tap('[data-sight='+mode+']');await tap('#kitSave');
      await p.evaluate(()=>{
        const b=group.find(b=>b.key==='lake-1');
        [cam.yaw,cam.pitch]=World.point(b.left+b.eye[0]*b.sw,b.sy+b.eye[1]*b.sh);
        World.project();
      });
      if(mobile)await tap('#af');else await p.keyboard.down('f');
      await p.waitForFunction(()=>hold&&!travel);
      await p.locator('#zoomSlider').evaluate((el,mm)=>{
        el.value=mm;el.dispatchEvent(new Event('input',{bubbles:true}));
      },mm);
      await p.waitForFunction(mm=>tele===mm&&lock==='lake-1',mm);
      if(mobile)await tap('#shutter');else await p.keyboard.press('Space');
      await p.waitForFunction(n=>!shooting&&photos.length===n,n);
      if(mobile)await tap('#af');else await p.keyboard.up('f');
      await p.waitForFunction(()=>!hold&&!travel);
      const photo=await p.evaluate(async mm=>{
        const shot=photos.find(o=>o.mm===mm),image=new Image();
        image.src=shot.src;await image.decode();
        const {sharp,compose,size,score,habitat,note,bird,sight}=shot;
        return {sharp,compose,size,score,habitat,note,bird,sight,guide:Object.keys(journal),width:image.naturalWidth};
      },mm);
      assert.equal(photo.habitat,mm===140,JSON.stringify(photo));
      assert.equal(photo.bird,19);assert.equal(photo.sight,mode);
      assert.deepEqual(photo.guide,['19']);
      assert.ok(photo.score>90&&photo.score<=100&&photo.width>=(mobile?2047:2559));
      assert.equal(photo.score,photo.sharp+photo.compose+photo.size);
      if(photo.habitat)assert.match(photo.note,/只同框/);
      if(process.env.XY_CAPTURE){
        fs.mkdirSync(process.env.XY_CAPTURE,{recursive:true});
        const src=await p.evaluate(mm=>photos.find(o=>o.mm===mm).src,mm);
        const file='habitat-'+(mobile?'mobile-':'')+mode+'-'+mm+'.jpg';
        fs.writeFileSync(path.join(process.env.XY_CAPTURE,file),Buffer.from(src.split(',')[1],'base64'));
      }
      console.log(mode,mm,photo.score,photo.note);
    }
    await photograph('rf70200f28l',140,mobile?'dot':'evf',1);
    await photograph('zoom',600,'evf',2);
    await tap('#album');await tap('[data-shot="1"]');
    assert.match(await p.textContent('#panelMeta'),/生境摄影/);
    assert.match(await p.textContent('#critique'),/只同框/);
    await tap('#close');
    // For deterministic timing, sample the existing simulation at the
    // beginning, middle and end of the alarm rather than relying on FPS.
    const result=await p.evaluate(()=>{
      const t=clock,here=group.find(o=>o.key==='lake-1');
      const at=dt=>World.flock(t+dt).filter(b=>String(b.key).startsWith('lake-'));
      const members=at(0);
      const grade=evaluateShot(here,members);
      const blocked=evaluateShot(here,[...members,{...here,key:'foreground',depth:here.depth/2}]);
      const target=members.find(o=>o.key==='lake-5');
      const launched=World.launch(target,t);
      const flight=at(.44).filter(o=>o.flight).map(o=>o.key);
      // Close the gap using real crouched steps and the current alarm radius.
      for(let i=0;i<7;i++)World.walk(0,1,.08,false);
      at(.5);
      const first=at(.8).filter(o=>o.flight).length,second=at(1.6).filter(o=>o.flight).length;
      return {grade:grade.score,blocked:blocked.score,launched,flight,first,second};
    });
    assert.ok(result.blocked<60&&result.grade>result.blocked);
    assert.ok(result.launched);assert.deepEqual(result.flight,['lake-5']);
    assert.ok(result.first>1&&result.second>result.first,JSON.stringify(result));
    assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{await run(browser,false);await run(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
