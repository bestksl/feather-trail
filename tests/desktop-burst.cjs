// python3 tests/loopback.py tests/desktop-burst.cjs
// Test shared exposure/finder work independently of the refresh rate.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL('?map=autumn',process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
async function check(browser,touch){
  const p=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1440,height:900},
    deviceScaleFactor:touch?3:2,isMobile:touch,hasTouch:touch,reducedMotion:'no-preference'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.addInitScript(()=>{
      localStorage.setItem('xy:quality','high');
      localStorage.setItem('xy:fieldLight','on');
    });
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready);
    await p.evaluate(()=>lift('button',cam.w/2,cam.h/2));
    await p.waitForFunction(()=>hold&&!travel);
    const stats=await p.evaluate(async touch=>{
      const {renderer,scene}=World.field,t=clock+3;
      const leaves=scene.children.find(m=>m.isInstancedMesh&&!m.frustumCulled&&
        m.count===(touch?42:92)&&m.material.isMeshBasicMaterial);
      const buffer=leaves.instanceMatrix,start=buffer.version;
      const preview=time=>World.draw(time,World.flock(time),null,1,false,true);
      preview(t);
      const transform=buffer.array.slice(),same=()=>buffer.array.every((v,i)=>v===transform[i]);
      const shot=World.expose(t,null,800,false,null,true,true);
      preview(t);
      const shared=same()&&buffer.version===start+1;
      preview(t+.05);
      const moving=!same()&&buffer.version===start+2;
      preview(t);
      const restored=same()&&buffer.version===start+3;
      const image=new Image();
      image.src=(await shot.image).src;
      await image.decode();
      // Hybrid devices can switch the primary pointer without a new context.
      const media=window.matchMedia,render=renderer.render,profiles=[];
      try{
        renderer.render=function(s,c,...args){
          const m=s.children[0]?.material;
          if(!this.getRenderTarget()&&c.isOrthographicCamera&&m?.uniforms?.glass)
            profiles.push([m.defines.VARIABLE_TAPS,m.uniforms.taps.value]);
          return render.call(this,s,c,...args);
        };
        for(const coarse of [touch,!touch,touch]){
          window.matchMedia=q=>q==='(pointer:coarse)'?{matches:coarse}:media.call(window,q);
          World.resize();
          World.draw(t,World.flock(t),null,1,false,true,.7);
        }
      }finally{renderer.render=render;window.matchMedia=media;World.resize()}
      return {shared,moving,restored,profiles,photo:[image.naturalWidth,image.naturalHeight],
        gl:renderer.getContext().getError()};
    },touch);
    assert.deepEqual(stats,{shared:true,moving:true,restored:true,
      profiles:[touch,!touch,touch].map(coarse=>coarse?[1,6]:[0,16]),
      photo:touch?[2048,946]:[2560,1600],gl:0});
    assert.deepEqual(errors,[]);
    console.log('PASS',touch?'touch':'desktop',stats);
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const touch of [false,true])await check(browser,touch)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
