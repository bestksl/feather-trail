// Compare the live frame, the sensor and the actual pixels outside the frame.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const sharp=require('sharp'),path=require('node:path');
const url=new URL(process.env.TEST_URL||require('node:url').pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
url.search='?map=shushan&season=summer&spot=ring';
async function check(browser,width,height){
  const touch=width<1000;
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
    reducedMotion:'reduce',offline:url.protocol==='file:'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&group.some(b=>b.visible&&!b.flight&&World.eyeVisible(b,group)),null,{timeout:90000});
    const result=await p.evaluate(async()=>{
      // The ring trail now has several perches, sometimes behind the player.
      // Track one visible individual, including through the sensor crop.
      const flock=World.flock(clock);
      const b=flock.find(o=>o.visible&&!o.flight&&World.eyeVisible(o,flock));
      lift('button',b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]);
      const r=document.querySelector('.fvCup').getBoundingClientRect();
      const {renderer,camera:lens,scene}=World.field;
      const frame=cam.frame;
      const dims=[(turned?r.height:r.width)/cam.w,(turned?r.width:r.height)/cam.h];
      const preview=World.scale(),actual=cam.mm;
      const point=new THREE.Vector3(b.x,b.y,b.z);
      cam.yaw+=.025;cam.pitch+=.012;
      World.project();
      const a=point.clone().project(lens);
      const exposure=World.expose(clock,b.key,tele,false,()=>({
        uv:point.clone().project(lens).toArray(),scale:World.scale()
      }));
      if(!exposure)throw new Error('missing sensor image');
      const restored=World.scale();
      const ratio=exposure.scale/preview;
      cam.focusThird=1;
      const third=World.sight()[0]/cam.w;
      cam.focusThird=0;
      // Pan past the bird. Its perch must now be beyond the saved left edge,
      // yet still be projected, drawn and visible in the peripheral strip.
      for(let i=0;i<5;i++){
        const v=point.clone().project(lens);
        World.pan(-(v.x+(1+frame)/2)*cam.w/2,v.y*cam.h/2);
      }
      const v=point.clone().project(lens);
      const birds=World.flock(clock);
      let passes=0;
      const render=renderer.render;
      renderer.render=function(s,c){if(s===scene)passes++;return render.call(this,s,c)};
      try{World.draw(clock,birds,null,0,false,true)}finally{renderer.render=render}
      const result={frame,dims,ratio,preview,actual,restored,third,passes,
        delta:Math.hypot(a.x-frame*exposure.uv[0],a.y-frame*exposure.uv[1]),
        x:v.x,visible:!!birds.find(o=>o.key===b.key)?.visible};
      await exposure.image;
      return result;
    });
    const {frame,dims,ratio,preview,restored,third,passes,delta,x,visible}=result;
    assert.ok(Math.abs(frame-.6)<.001&&dims.every(n=>Math.abs(n-frame)<.001),JSON.stringify(result));
    assert.ok(Math.abs(ratio*frame-1)<1e-5&&delta<1e-5&&restored===preview,'EVF differs from saved crop');
    assert.ok(Math.abs(third-(.5+frame/6))<1e-5);
    assert.ok(x< -frame&&x> -1&&visible,JSON.stringify(result));
    assert.equal(passes,1);
    const image=await p.screenshot({type:'jpeg',quality:92,scale:'css',path:process.env.XY_CAPTURE&&path.join(process.env.XY_CAPTURE,'outside-'+width+'.jpg')});
    const pixels=await sharp(image).rotate(width<height?-90:0).removeAlpha().raw().toBuffer({resolveWithObject:true});
    const {width:w,height:h,channels:n}=pixels.info;
    // Check clear space above both shoulders as well as beside the cup.
    function lit(x0,x1,y0,y1){
      let bright=0,count=0;
      for(let y=Math.floor(h*y0);y<h*y1;y++)for(let i=Math.floor(w*x0);i<w*x1;i++){
        const j=(y*w+i)*n;
        if(pixels.data[j]+pixels.data[j+1]+pixels.data[j+2]>54)bright++;
        count++;
      }
      return bright/count;
    }
    assert.ok(lit(0,.022,.36,.57)>.2,'empty or black peripheral field');
    assert.ok(lit(0,.021,0,.086)>.5&&lit(.979,1,0,.086)>.5,'opaque upper corners');
    assert.ok(lit(.32,.68,.975,.99)<.05,'scenery leaks below the camera');
    const rim=await p.locator('.fvCup').evaluate(el=>parseFloat(getComputedStyle(el,'::before').top)*-1/el.clientHeight);
    assert.ok(Math.abs(rim-.15)<.005,'rubber rim thickness');
    await p.evaluate(()=>lower(true));
    assert.equal(await p.evaluate(()=>cam.frame),1);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,'live margins, one scene pass, thirds, sensor crop and restore');
  }finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch();
  try{for(const [w,h] of [[1366,768],[844,390],[320,568]])await check(b,w,h)}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
