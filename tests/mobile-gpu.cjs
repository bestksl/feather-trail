// CHROME_CHANNEL=chrome python3 tests/loopback.py tests/mobile-gpu.cjs
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL('?map=shushan&v=4&season=summer',process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
async function check(browser,mode,mobile=true){
  const page=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1440,height:900},deviceScaleFactor:mobile?3:2,
    isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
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
    const expected=!mobile||mode==='low'?[]:[['webgl2','high-performance']];
    if(!mobile||mode!=='high')expected.push(['webgl2','default']);
    assert.deepEqual(attempts.slice(0,expected.length),expected);
    if(mode==='high'||mode==='low'){
      if(mobile)await page.tap('#af');
      else await page.evaluate(()=>lift('button'));
      await page.waitForFunction(()=>hold&&!travel);
      const stats=await page.evaluate(()=>{
        const r=World.field.renderer,gl=r.getContext(),w=canvas.width,h=canvas.height;
        const render=r.render,generate=gl.generateMipmap;
        let sceneY,screenY,mips,taps,panel,ortho;
        r.render=function(scene,lens){
          const target=r.getRenderTarget();
          if(target)sceneY=target.scissorTest?target.scissor.y:0;
          else if(scene.children[0]?.material?.uniforms?.hiddenRows){
            panel=scene;ortho=lens;
            const {hiddenRows,taps:count}=scene.children[0].material.uniforms;
            screenY=hiddenRows.value;taps=count.value;
          }
          return render.call(r,scene,lens);
        };
        gl.generateMipmap=function(...args){mips++;return generate.apply(this,args)};
        const before=r.getScissor(new THREE.Vector4());
        function draw(mode,subject=null){
          camera.dataset.finder=mode==='dot'?'dot':'evf';
          cam.thermal=mode==='heat';
          sceneY=screenY=taps=-1;mips=0;
          World.draw(20,group,subject,0,mode==='photo',mode!=='travel');
          if(r.getScissorTest()||!r.getScissor(new THREE.Vector4()).equals(before)||r.getRenderTarget())
            throw Error('Leaked clipping or target after '+mode);
          if(gl.getError()!==gl.NO_ERROR)throw Error('GL error during '+mode);
          return {sceneY,screenY,mips,taps,variable:panel.children[0].material.defines.VARIABLE_TAPS};
        }
        const pixels=(y=Math.floor(h*.18))=>{
          const out=new Uint8Array(4*w*(h-y));
          gl.readPixels(0,y,w,h-y,gl.RGBA,gl.UNSIGNED_BYTE,out);
          return out;
        };
        // Draw both loops from the exact same colour and depth textures.
        // Moving the clock even one frame would change wings and shadows.
        function compareDisk(){
          const material=panel.children[0].material;
          if(material.defines.VARIABLE_TAPS)return null;
          const a=pixels(0);
          try{
            material.defines.VARIABLE_TAPS=1;material.needsUpdate=true;
            render.call(r,panel,ortho);
            const b=pixels(0);
            let changed=0,total=0;
            for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
              changed++;total+=Math.abs(a[i]-b[i]);
            }
            return {changed,mean:total/a.length};
          }finally{
            material.defines.VARIABLE_TAPS=0;material.needsUpdate=true;
          }
        }
        try{
          draw('evf');
          const dot=draw('dot'),full=pixels();
          const evf=draw('evf'),cropped=pixels();
          const disk=compareDisk();
          const diff=full.reduce((n,v,i)=>n+(v!==cropped[i]),0);
          // A vertical streak can sample below the visible bottom row.
          // Apply the maximum trail to the same frozen pose in both views.
          const bird=group.find(b=>b.eye&&b.depth>0);
          const original=bird.flight,streak=cam.streak;
          let sweep,sweepDiff;
          try{
            bird.flight=true;cam.streak=[0,cam.h];
            draw('dot',bird.key);
            const all=pixels();
            sweep=draw('evf',bird.key);
            sweepDiff=pixels().reduce((n,v,i)=>n+(v!==all[i]),0);
          }finally{bird.flight=original;cam.streak=streak}
          const travel=draw('travel'),photo=draw('photo');
          const originalDisk=compareDisk();
          const busy=Object.getOwnPropertyDescriptor(FieldMedia,'busy');
          let video;
          try{
            Object.defineProperty(FieldMedia,'busy',{get:()=>true});
            video=draw('video');
          }finally{Object.defineProperty(FieldMedia,'busy',busy)}
          draw('heat');
          const heat=draw('heat'),again=draw('evf');
          return {w,h,diff,sweepDiff,sweep,evf,dot,travel,photo,video,heat,again,disk,originalDisk};
        }finally{r.render=render;gl.generateMipmap=generate;cam.thermal=false;camera.dataset.finder='evf'}
      });
      console.log(mobile?'touch':'desktop',mode,stats);
      assert.equal(stats.diff,0);
      assert.equal(stats.sweepDiff,0);
      assert.equal(stats.sweep.sceneY,stats.evf.sceneY-Math.ceil(stats.h*.026));
      assert.equal(stats.evf.sceneY,Math.floor(stats.h*.18)-24);
      assert.equal(stats.evf.screenY,Math.floor(stats.h*.18));
      assert.ok(stats.evf.mips>0);
      assert.equal(stats.photo.taps,16);
      assert.equal(stats.evf.variable,Number(mobile));
      if(!mobile){
        assert.equal(stats.evf.taps,16);
        for(const image of [stats.disk,stats.originalDisk]){
          // Some drivers round fused operations differently when unrolling.
          assert.ok(image.mean<.001,'Both 16-tap programs must agree at native resolution');
        }
      }
      for(const f of [stats.dot,stats.travel,stats.photo,stats.video,stats.heat]){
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
  try{
    for(const mode of ['high','low','throw','null'])await check(browser,mode);
    await check(browser,'high',false);
  }
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
