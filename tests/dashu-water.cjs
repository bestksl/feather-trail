// CHROME_CHANNEL=chrome python3 tests/loopback.py tests/dashu-water.cjs
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const site=new URL(process.argv[2]);
assert.equal(site.hostname,'127.0.0.1');
async function check(browser,night,version){
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion:night?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/i.test(m.text()))errors.push(m.text())});
  try{
    const url=new URL(site);
    url.search=new URLSearchParams({map:night?'night':'shushan',v:version,season:night?'winter':'summer'});
    await page.goto(url.href);
    await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:75000});
    const data=await page.evaluate(version=>{
      FramePace.frame=()=>false;
      PeerDemo.mode('off');lower(true);clearFocus();hideTips();
      const {x,y,z}=Shushan.lakes[0];
      const view=version===5?{x,z,y:y+1.62,yaw:.416,pitch:-.06}:
        {x:1100,z:-562,y:Shushan.floor(1100,-562)+1.52,yaw:1.21,pitch:-.16};
      Object.assign(cam,{...view,mm:32,frame:1,sway:0,bob:0});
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
    },version);
    assert.deepEqual(errors,[]);
    assert.equal(data.map,night?5:4);
    assert.equal(data.materials,1);
    assert.ok(data.mean>12&&data.mean<200);
    assert.ok(data.hot<.02);
    if(night)assert.ok(data.change<.25,'reduced motion must keep the lake still');
    else assert.ok(data.change>.3,'wind must move the reflection');
    console.log('PASS lake',version,data);
    return data.mean;
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    for(const version of [4,5]){
      const day=await check(browser,false,version),night=await check(browser,true,version);
      assert.ok(night<day*.75);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
