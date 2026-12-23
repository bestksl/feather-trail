// CHROME_CHANNEL=chrome python3 tests/loopback.py tests/dashu-water.cjs
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const site=new URL(process.argv[2]);
assert.equal(site.hostname,'127.0.0.1');
async function check(browser,night){
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion:night?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/i.test(m.text()))errors.push(m.text())});
  try{
    await page.goto(new URL(night?'?map=night&season=winter':'?map=shushan&season=summer',site).href);
    await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:75000});
    const data=await page.evaluate(()=>{
      FramePace.frame=()=>false;
      PeerDemo.mode('off');lower(true);clearFocus();hideTips();
      const x=1100,z=-562;
      Object.assign(cam,{x,z,y:Shushan.floor(x,z)+1.52,yaw:1.21,pitch:-.16,mm:32,frame:1,sway:0,bob:0});
      const c=document.createElement('canvas'),ctx=c.getContext('2d');
      c.width=320;c.height=160;
      function frame(t){
        World.project();World.draw(t,World.flock(t),null);
        ctx.drawImage(canvas,0,0,320,160);
        return ctx.getImageData(60,99,200,45).data;
      }
      const first=frame(9),next=frame(9.33);
      let luma=0,delta=0,hot=0;
      for(let i=0;i<first.length;i+=4){
        luma+=first[i+1];delta+=Math.abs(first[i+1]-next[i+1]);
        if(first[i]>210&&first[i+1]>210&&first[i+2]>210)hot++;
      }
      const count=first.length/4,materials=new Set();
      World.field.scene.traverse(o=>{if(o.name==='水岸')materials.add(o.material)});
      return {map:cam.place,mean:luma/count,change:delta/count,hot:hot/count,materials:materials.size};
    });
    assert.deepEqual(errors,[]);
    assert.equal(data.map,night?5:4);
    assert.equal(data.materials,1);
    assert.ok(data.mean>12&&data.mean<200);
    assert.ok(data.hot<.02);
    if(night)assert.ok(data.change<.25,'reduced motion must keep the lake still');
    else assert.ok(data.change>.3,'wind must move the reflection');
    console.log('PASS lake',data);
    return data.mean;
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const day=await check(browser,false),night=await check(browser,true);
    assert.ok(night<day*.75);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
