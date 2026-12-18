// Standalone WebGL visibility vs autofocus. Use deterministic poses of a
// kingfisher to obtain replicated rays through and around a scanned trunk.
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
 try{
  const ctx=await browser.newContext({offline:true,viewport:{width:920,height:544},reducedMotion:'reduce'});
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  const input=process.argv[2]||'旷野之翼.html';
  const url=/^file:/i.test(input)?new URL(input):pathToFileURL(path.resolve(input));
  url.searchParams.set('map','woods');
  await page.goto(url.href);await page.waitForFunction(()=>typeof ready!=='undefined'&&ready);
  const r=await page.evaluate(()=>{
    const gl=$('scene').getContext('webgl2');
    const original=Wildlife.sample,model=original(0,0);
    const fixture={...model,wing:-1,flip:false,mode:'rest',guest:false,size:1};
    Wildlife.sample=(id,t)=>id===0?fixture:original(id,t);
    lift('button');if(travel)animateLift(travel.start+travel.duration+1);moveRate=0;
    const test=(mm,x,z)=>{
      if(!World.clear(x,z))throw Error('Test outside path');
      setZoom(mm);Object.assign(cam,{x,z,yaw:Math.atan2(fixture.x-x,z-fixture.z),pitch:0});
      for(let i=0;i<4;i++){
        const b=World.flock(0).find(o=>o.id===0);
        const [yaw,pitch]=World.point(b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]);
        Object.assign(cam,{yaw,pitch});
      }
      group=World.flock(0).filter(o=>o.id===0);clearFocus();
      for(let i=0;i<12;i++)track(.08);
      const pixels=birds=>{
        World.draw(0,birds,0,1);
        const px=new Uint8Array(36);
        // Probe the optical centre in backing pixels, independent of preview DPR.
        gl.readPixels(Math.floor(gl.drawingBufferWidth/2)-1,Math.floor(gl.drawingBufferHeight/2)-1,3,3,gl.RGBA,gl.UNSIGNED_BYTE,px);
        return px;
      };
      const before=pixels([{...group[0],visible:false}]),after=pixels(group);
      return [lock===0,after.reduce((s,v,i)=>s+Math.abs(v-before[i]),0)];
    };
    const pairs=[],tele=[];
    for(const mm of [200,380,800]){
      for(let i=0;i<7;i++){
        const x=1.23-.038*i,z=8.75+i*.46;
        fixture.x=x+1.79*(1.93-x);fixture.z=z+1.79*(5.24-z);fixture.y=1.81+.04*i;
        const hidden=test(mm,x,z),clear=test(mm,-1.28,z);
        pairs.push({mm,x,z,hidden,clear});
      }
      [fixture.x,fixture.y,fixture.z]=GROVE.perches[1];
      tele.push({mm,rays:[-.92,-.5,0,.52,1.04].map(x=>test(mm,x,12.9))});
    }
    Wildlife.sample=original;
    return {pairs,tele,glError:gl.getError()};
  });
  const ok=r.pairs.filter(({hidden,clear})=>!hidden[0]&&!hidden[1]&&clear[0]&&clear[1]>10);
  console.log(JSON.stringify({...r,ok:ok.length,errors}));
  assert.equal(r.glError,0);assert.equal(ok.length,21);
  assert.ok(r.tele.every(s=>s.rays.every(v=>v[0]&&v[1]>10)));assert.deepEqual(errors,[]);
  await ctx.close();
  const page2=await browser.newPage({offline:true});
  url.searchParams.set('classic','1');
  await page2.goto(url.href);await page2.waitForFunction(()=>typeof ready!=='undefined'&&ready&&group.length===6);
  const fallback=await page2.evaluate(()=>[cam.place,group.length,TrailGS.active,$('placeName').textContent]);
  assert.deepEqual(fallback,[0,6,false,'翡翠溪谷']);
  console.error('21/21 occlusion pairs, 15/15 focus checks, classic fallback passed');
  await page2.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
