// Real walking and optical projections. The probe reads the game's draws,
// never supplies a focus hit, a pose, a texture or a substitute renderer.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=new URL(process.argv[2]||process.env.TEST_URL);
assert(base.protocol==='http:'&&base.hostname==='127.0.0.1');
async function check(browser,mobile){
  const viewport=mobile?{width:844,height:390}:{width:1280,height:720};
  const p=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/.test(m.text()))errors.push(m.text().slice(0,150))});
  const capture=async name=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:process.env.XY_CAPTURE+'/glide-'+viewport.width+'-'+name+'.jpg',quality:95});
  };
  const tap=selector=>mobile?p.tap(selector):p.click(selector);
  const swap=async into=>{
    if(!mobile)return p.keyboard.press('z');
    await tap(into?'#macroOpen':'#microTele');
    await tap(into?'[data-loadout=macro]':'[data-loadout=tele]');
  };
  try{
    await p.goto(base.href+'?map=orchard',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.XY_ENTERED&&ready&&FieldInsects.current?.root.visible);
    await require('./find-insect.cjs')(p);
    await p.evaluate(()=>{
      const site=FieldInsects.current,{root,bug,plant}=site;
      site.depart=clock+90; // The separate flight test covers take-off during tracking.
      const {scene,renderer}=World.field,canvas=$('scene'),surface=plant.children[0].geometry;
      const [x,z]=[cam.x,cam.z],world=root.matrixWorld.clone();
      const create=MacroStage.create;
      window.lensTrace=[];
      window.sameSubject=()=>site===FieldInsects.current&&root.parent===scene&&scene===World.field.scene&&
        renderer===World.field.renderer&&canvas===$('scene')&&site.bug===bug&&site.plant===plant&&
        plant.children[0].geometry===surface&&world.equals(root.matrixWorld)&&
        [bug.root,plant].every(o=>o.scale.toArray().every(v=>v===1));
      window.sameField=()=>sameSubject()&&cam.x===x&&cam.z===z;
      const matrix=plant.matrixWorld.clone();
      window.originalStem=()=>scene.children.some(o=>o!==root&&o.visible&&o.name===plant.name&&
        o.children.length===1&&o.matrixWorld.elements.every((v,i)=>Math.abs(v-matrix.elements[i])<1e-8));
      window.resources=()=>[renderer.info.memory.geometries,renderer.info.memory.textures];
      MacroStage.create=c=>{
        const stage=create(c),set=stage.setCamera,draw=stage.draw;
        let view;
        stage.setCamera=v=>{view=v;set(v)};
        stage.draw=(...args)=>{
          const before=root.localToWorld(view.at.clone()).project(view.origin);
          const at=stage.project(view.at),u=view.mix;
          const err=Math.hypot(at.x-.5-before.x*(1-u)*.5,at.y-.5+before.y*(1-u)*.5);
          const v=root.worldToLocal(view.origin.position.clone()).sub(view.at);
          lensTrace.push({u,err,ok:sameField()&&stage.spots[0]===site&&bug.detailed,
            yaw:World.angle(Math.atan2(v.x,v.z)-view.az),locked:$('microAf').className==='locked'});
          return draw(...args);
        };
        return stage;
      };
    });
    await capture('walk');
    let memory;
    for(const mode of ['walk','tele','reduced','again']){
      const reduced=mode==='reduced';
      await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
      if(mode==='tele'){
        if(mobile)await tap('#af');else await p.keyboard.down('f');
        await p.waitForFunction(()=>hold&&!travel&&FieldInsects.target());
        assert.equal(await p.evaluate(()=>tele),800);
        await capture('long');
      }
      await p.evaluate(()=>{lensTrace.length=0});
      await swap(true);
      await p.waitForFunction(()=>Macro.active&&!KitSwap.busy&&$('microAf').className==='locked');
      if(mode==='tele'&&!mobile)await p.keyboard.up('f');
      if(mode==='walk')await capture('macro');
      const frames=await p.evaluate(()=>lensTrace.slice());
      const initial=frames[0],last=frames.at(-1);
      assert.equal(initial.u,reduced?1:0);
      assert.equal(last.u,1);
      assert.ok(frames.every((f,i)=>f.ok&&f.err<1e-5&&Math.abs(f.yaw)<1e-4&&
        (!i||f.u>=frames[i-1].u)&&(f.u===1||!f.locked)),JSON.stringify(frames.slice(0,7)));
      if(!reduced)assert.ok(frames.filter(f=>f.u>0&&f.u<1).length>=2);
      await p.evaluate(()=>{lensTrace.length=0});
      await swap(false);
      await p.waitForFunction(()=>ready&&!KitSwap.busy&&!Macro.active&&!travel);
      const out=await p.evaluate(()=>({same:sameField(),lens:lensTrace.map(f=>f.u),held:!!hold,memory:resources()}));
      assert.ok(out.same);
      assert.equal(out.held,mode!=='walk');
      if(!reduced)assert(out.lens.some(t=>t<1)&&out.lens.every((v,i)=>!i||v<=out.lens[i-1]));
      if(mode==='tele')memory=out.memory;
      else if(memory)assert(out.memory.every((n,i)=>n<=memory[i]+2),'Growing GPU resources '+[memory,out.memory]);
      console.log('PASS',viewport.width,mode,'intermediate frames',frames.filter(f=>f.u>0&&f.u<1).length,
        'peak projection error',Math.max(...frames.map(f=>f.err)).toExponential(2),'resources',out.memory);
    }
    // Back away from the same flower, discover it through the 800 mm
    // finder, then switch to the B prime before coming within reach.
    if(mobile)await tap('#af');else await p.keyboard.press('f');
    await p.waitForFunction(()=>ready&&!travel&&!hold);
    await require('./find-insect.cjs')(p);
    const far=await p.evaluate(()=>{
      const {x,z}=FieldInsects.current.point,d=()=>Math.hypot(cam.x-x,cam.z-z);
      for(let n=0;n<32&&d()<4.4;n++)World.walk(0,-1,1/30,false);
      World.walk(0,0,0,false);
      return d();
    });
    assert(far>3.3&&far<8);
    const aim=()=>p.evaluate(()=>{
      const target=FieldInsects.current.bug.root.getWorldPosition(new THREE.Vector3());
      cam.yaw=Math.atan2(target.x-cam.x,cam.z-target.z);
      cam.pitch=Math.atan2(target.y-cam.y,Math.hypot(target.x-cam.x,target.z-cam.z));
      World.project();
    });
    await aim();
    if(mobile)await tap('#af');else await p.keyboard.down('f');
    await p.waitForFunction(()=>hold&&!travel&&FieldInsects.target(undefined,undefined,true));
    await swap(true);
    await p.waitForFunction(()=>FieldInsects.searching&&!KitSwap.busy&&hold&&!travel);
    if(!mobile)await p.keyboard.up('f');
    assert.deepEqual(await p.evaluate(()=>[tele,FieldInsects.target(),FieldInsects.target(undefined,undefined,true),sameSubject()]),
      [100,false,true,true]);
    await capture('approach');
    await p.evaluate(()=>{
      const {x,z}=FieldInsects.current.point;
      for(let i=0;i<110&&Math.hypot(cam.x-x,cam.z-z)>2.5;i++)World.walk(0,1,1/30,true);
      // Approach the same flower from a different side. An earlier saved
      // composition must not rotate us back to our original viewpoint.
      const oldX=cam.x,oldZ=cam.z;
      for(let i=0;i<36&&Math.hypot(cam.x-oldX,cam.z-oldZ)<.45;i++)World.walk(1,0,1/30,true);
      if(Math.hypot(cam.x-oldX,cam.z-oldZ)<.35)throw Error('side step was blocked');
      World.walk(0,0,0,true);
      lensTrace.length=0;
    });
    await aim();await p.waitForFunction(()=>FieldInsects.target());
    if(mobile)await tap('#shutter');else await p.keyboard.press('Space');
    await p.waitForFunction(()=>Macro.active&&$('microAf').className==='locked');
    const drift=await p.evaluate(()=>Math.max(...lensTrace.map(f=>Math.abs(f.yaw))));
    assert(drift<1e-4,'reopening changed our viewing angle by '+drift+' radians');
    assert.equal(await p.evaluate(()=>CameraPower.summary().used),0);
    await tap('#microNext');
    await p.waitForFunction(()=>ready&&FieldInsects.seeking);
    await p.evaluate(()=>{
      const {x,z}=FieldInsects.seeking;
      cam.yaw=World.angle(Math.atan2(x-cam.x,cam.z-z)+Math.PI);
      World.project();
    });
    await p.waitForFunction(()=>!$('macroCue').hidden&&$('macroCue').classList.contains('bearing'));
    assert.match(await p.getAttribute('#macroCue','data-tip'),/中华蜜蜂.*后方.*米/);
    assert(await p.evaluate(()=>FieldInsects.current.id===1&&originalStem()),'the previous flower vanished or changed pose');
    await capture('bearing');
    console.log('PASS',viewport.width,'800 mm discovery, 100 mm approach, same flower, no premature exposure, next clue');
    assert.deepEqual(errors,[]);
  }finally{await p.close()}
}
(async()=>{
  const browser=await chromium.launch();
  try{await check(browser,false);await check(browser,true)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
