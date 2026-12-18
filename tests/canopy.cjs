// A/B on the same camera path. readPixels waits for GPU completion and adds
// overhead, so this measures render cost in this browser, not an FPS promise.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
 try{
  const p=await b.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,185))});
  const url=new URL(process.argv[2]||pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href);
  url.searchParams.set('map','woods');
  if(!process.argv[2])url.searchParams.set('classic','1');
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:45000});
  for(let i=0;i<3;i++){
    const r=await p.evaluate(async id=>{
      await locationChange(id);
      const gl=canvas.getContext('webgl2'),pixel=new Uint8Array(4),result=[[],[]];
      const draw=(i,n=1)=>{
        cam.yaw=i*2*Math.PI/n;cam.pitch=.03+.13*Math.sin(3*cam.yaw);
        World.draw(0,World.flock(0),null);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      };
      function sample(on){
        World.setSplats(on);draw(0);
        const buf=new Uint8Array(canvas.width*canvas.height*4);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,buf);
        return buf;
      }
      const a=sample(false),b=sample(true);
      let changed=0,near=0;
      for(let j=0;j<a.length;j+=16){
        if(Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2])>18){
          changed++;if(j<a.length*.33)near++;
        }
      }
      for(const on of [0,1,1,0]){
        World.setSplats(!!on);draw(1,20);draw(2,20);
        for(let k=0;k<36;k++){
          const t0=performance.now();draw(k,36);result[on].push(performance.now()-t0);
        }
      }
      const times=result.map(v=>{v.sort((a,b)=>a-b);return {median:+v[36].toFixed(2),p95:+v[68].toFixed(2)}});
      cam.mm=800;World.setSplats(true);draw(0);World.home();
      return {site:id,count:World.splatCount,changedPercent:+(changed*1600/a.length).toFixed(2),near,
        normalMs:times[0],splatMs:times[1],gl:gl.getError()};
    },i);
    console.log(r);
    assert.ok(r.count>0&&r.gl===0&&r.changedPercent<50&&r.changedPercent>.01&&r.near<200);
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'gs'+i+'.jpg'),quality:90});
  }
  await p.keyboard.press('g');assert.equal(await p.evaluate(()=>World.splats),false);
  assert.deepEqual(errors,[]);await p.close();
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
