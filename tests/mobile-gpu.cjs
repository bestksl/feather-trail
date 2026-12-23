// CHROME_CHANNEL=chrome python3 tests/loopback.py tests/mobile-gpu.cjs
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL('?map=shushan&season=summer',process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
async function check(browser,mode){
  const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:3,
    isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.addInitScript(mode=>{
      localStorage.setItem('xy:quality',mode==='low'?'low':'high');
      const get=HTMLCanvasElement.prototype.getContext;
      window.attempts=[];
      HTMLCanvasElement.prototype.getContext=function(kind,options,...rest){
        if(this.id==='scene'&&kind.startsWith('webgl')){
          const pref=options?.powerPreference;
          attempts.push([kind,pref||'default']);
          if(pref&&mode==='throw')throw new TypeError('unsupported hint');
          if(pref&&mode==='null')return null;
        }
        return get.call(this,kind,options,...rest);
      };
    },mode);
    await page.goto(url.href);
    await page.waitForFunction(()=>window.XY_ENTERED&&ready,null,{timeout:60000});
    const attempts=await page.evaluate(()=>window.attempts);
    const expected=mode==='low'?[]:[['webgl2','high-performance']];
    if(mode!=='high')expected.push(['webgl2','default']);
    assert.deepEqual(attempts.slice(0,expected.length),expected);
    if(mode==='high'||mode==='low'){
      await page.tap('#af');
      await page.waitForFunction(()=>hold&&!travel);
      const stats=await page.evaluate(()=>{
        const r=World.field.renderer,gl=r.getContext(),w=canvas.width,h=canvas.height;
        const render=r.render,generate=gl.generateMipmap;
        let sceneY,screenY,mips;
        r.render=function(scene,lens){
          const target=r.getRenderTarget();
          if(target)sceneY=target.scissorTest?target.scissor.y:0;
          else if(scene.children[0]?.material?.uniforms?.hiddenRows)screenY=scene.children[0].material.uniforms.hiddenRows.value;
          return render.call(r,scene,lens);
        };
        gl.generateMipmap=function(...args){mips++;return generate.apply(this,args)};
        const before=r.getScissor(new THREE.Vector4());
        function draw(mode){
          camera.dataset.finder=mode==='dot'?'dot':'evf';
          cam.thermal=mode==='heat';
          sceneY=screenY=-1;mips=0;
          World.draw(20,group,null,0,mode==='photo',mode!=='travel');
          if(r.getScissorTest()||!r.getScissor(new THREE.Vector4()).equals(before)||r.getRenderTarget())
            throw Error('Leaked clipping or target after '+mode);
          if(gl.getError()!==gl.NO_ERROR)throw Error('GL error during '+mode);
          return {sceneY,screenY,mips};
        }
        const pixels=()=>{
          const y=Math.floor(h*.18),out=new Uint8Array(4*w*(h-y));
          gl.readPixels(0,y,w,h-y,gl.RGBA,gl.UNSIGNED_BYTE,out);
          return out;
        };
        try{
          draw('evf');
          const dot=draw('dot'),full=pixels();
          const evf=draw('evf'),cropped=pixels();
          const diff=full.reduce((n,v,i)=>n+(v!==cropped[i]),0);
          const travel=draw('travel'),photo=draw('photo');
          draw('heat');
          const heat=draw('heat'),again=draw('evf');
          return {w,h,diff,evf,dot,travel,photo,heat,again};
        }finally{r.render=render;gl.generateMipmap=generate;cam.thermal=false;camera.dataset.finder='evf'}
      });
      console.log(mode,stats);
      assert.equal(stats.diff,0);
      assert.equal(stats.evf.sceneY,Math.floor(stats.h*.18)-24);
      assert.equal(stats.evf.screenY,Math.floor(stats.h*.18));
      assert.ok(stats.evf.mips>0);
      for(const f of [stats.dot,stats.travel,stats.photo,stats.heat]){
        assert.equal(f.sceneY,0);assert.equal(f.screenY,0);
      }
      assert.equal(stats.heat.mips,0);
      assert.deepEqual(stats.again,stats.evf);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',mode,'context',attempts);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{for(const mode of ['high','low','throw','null'])await check(browser,mode)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
