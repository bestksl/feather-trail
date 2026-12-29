// Run after build:online through tests/isolated.cjs. No external traffic.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'../dist/online'),{build}=require(base+'/version.json');
async function lakeTour(p){
  // A stationary camera should never need another reflection pass, even
  // while birds and ripples move. A new bearing must rebuild it once.
  const passes=await p.evaluate(()=>{
    const {scene,renderer,camera,prepare}=World.field;
    const before=renderer.getRenderTarget(),set=renderer.setRenderTarget;
    const lens=camera.clone(),counts=[];
    let updates=0;
    renderer.setRenderTarget=function(rt,...args){
      if(rt?.texture.name==='北雁湖 · 静态倒影')updates++;
      return set.call(this,rt,...args);
    };
    try{
      for(const name of ['入口景石','城市道路','行道林带','林下缓坡','needle']){
        if(!scene.getObjectByName('北雁湖 · '+name))throw Error('Missing '+name);
      }
      // Sample inside every rendered terrain triangle, including the second
      // half-cell diagonal. An invisible bump would otherwise block a route.
      const mesh=scene.getObjectByName('北雁湖 · 林下缓坡').geometry;
      const pts=mesh.attributes.position,idx=mesh.index.array;
      if(!idx.length)throw Error('Empty meadow');
      for(let i=0;i<idx.length;i+=3){
        const a=idx[i],b=idx[i+1],c=idx[i+2];
        const x=(pts.getX(a)+pts.getX(b)+pts.getX(c))/3;
        const y=(pts.getY(a)+pts.getY(b)+pts.getY(c))/3;
        const z=(pts.getZ(a)+pts.getZ(b)+pts.getZ(c))/3;
        if(!Beiyan.walkable(x,z)||Math.abs(Beiyan.floor(x,z)-y)>.0001)throw Error('Terrain mismatch '+[x,y,z]);
      }
      for(let i=0;i<10;i++){
        if(i===0||i===5)lens.rotation.y+=1.35;
        lens.updateMatrixWorld();
        prepare(i/60,[],lens);
        if(renderer.getRenderTarget()!==before)throw Error('Leaked offscreen target');
        counts.push(updates);
      }
    }finally{renderer.setRenderTarget=set}
    return counts;
  });
  assert.deepEqual(passes,[1,1,1,1,1,2,2,2,2,2]);
  await p.tap('#minimap');
  await p.tap('#mapStops');
  await p.fill('#findStop','三桥湿地');
  assert.equal(await p.locator('[data-stop]:visible').count(),1);
  await p.tap('[data-stop="8"]');
  assert.equal(await p.evaluate(()=>Waypoint.goal?.name),'三桥湿地');
  await p.evaluate(()=>{FieldMap.close();Waypoint.clear()});
  const result=await p.evaluate(()=>{
    const stops=Beiyan.plan.stations;
    const reached=[];
    for(const i of [13,14,1,2,3,4,5,6,7,8,9,10,11,12,0]){
      const s=stops[i];
      FieldDrive.navigate(i);
      for(let j=0;j<1000&&Waypoint.planning;j++)Waypoint.plan(0,0);
      if(!FieldDrive.trip||cam.ride?.approach)throw Error('No bike route to '+s.name);
      for(let j=0;j<20000&&FieldDrive.cruise;j++)FieldDrive.step(0,0,.1);
      if(cam.blocked||cam.steep||!cam.ride||Math.hypot(s.x-cam.x,s.z-cam.z)>.05)throw Error('Failed to ride to '+s.name);
      reached.push(i);
    }
    return reached;
  });
  assert.equal(result.length,15);
}
(async()=>{
  // Fresh island visits don't load the mountain bundle. Both need these materials.
  const world=fs.readFileSync(path.join(base,'boot-world.js'),'utf8');
  assert.match(world,/\bconst Patina\s*=/);
  assert.match(world,/\bfunction groundLitter\s*\(/);
  const browser=await chromium.launch();
  try{
    const sites=['woods','orchard','niujiao','autumn','shushan','night','laoshan','hengpaitou','beiyanhu'];
    for(const [id,site] of sites.entries()){
      const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'});
      const errors=[],parts=[],pings=[],plates=[];
      p.on('pageerror',e=>errors.push(e.message));
      // WebGL compilation failures can leave just one material black while
      // the map still loads, player input works and no pageerror fires.
      p.on('console',m=>{
        if(/Shader Error|VALIDATE_STATUS|GL_INVALID|CONTEXT_LOST|Sunlight unavailable/.test(m.text()))errors.push(m.text().slice(-600));
      });
      await p.route('**/*',r=>{
        const q=r.request(),url=new URL(q.url()),f=url.pathname;
        if(url.origin!=='https://wild.test')return r.abort();
        if(f==='/assets/18.webp')plates.push(f);
        if(f==='/api/me')return site==='shushan'?r.fulfill({status:503,json:{error:'busy'}}):
          r.fulfill({json:{enabled:true,user:null,birds:[]}});
        if(f==='/api/activity'){
          pings.push(q.headers());
          return r.fulfill({status:204,body:''});
        }
        if(f.startsWith('/api/'))return r.fulfill({json:{enabled:true}});
        if(f==='/web-update.js'){
          const js=fs.readFileSync(base+f,'utf8').replace('navigator.webdriver||','');
          return r.fulfill({contentType:'text/javascript',body:js});
        }
        if(['/boot-mountain.js','/boot-island.js','/heng.js','/boot-beiyan.js'].includes(f))parts.push(f);
        return r.fulfill({path:path.join(base,f==='/'?'index.html':f)});
      });
      await p.goto('https://wild.test/?map='+site+'&season=summer&v='+build,{waitUntil:'domcontentloaded'});
      if(site==='shushan')await p.tap('#continueGuest');
      await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open).catch(e=>{
        if(errors.length)throw Error(site+' failed to load: '+errors.join(', '));
        throw e;
      });
      assert.equal(await p.evaluate(()=>cam.place),id);
      // No duplicate batches or duplicate scene clocks in any split bundle.
      // Autumn leaves use the verge atlas. At night the fireflies take over.
      const air=await p.evaluate(()=>{
        const layers=World.field.scene.children.filter(m=>m.name.startsWith('FieldAir · '));
        const names=layers.map(m=>m.name.split(' · ')[1]).sort();
        const moving=layers.filter(m=>m.geometry.isInstancedBufferGeometry);
        for(const m of moving){
          if(m.material.uniforms.seconds.value!==clock)throw Error('Stale field clock '+m.name);
          const attr=m.geometry.attributes.origin||m.geometry.attributes.anchor;
          if(m.geometry.instanceCount>attr.count||attr.count>(m.geometry.attributes.origin?361:2250))
            throw Error('Unbounded field batch '+m.name);
        }
        return {names,batches:moving.length};
      });
      const drift=site!=='autumn'&&site!=='night';
      assert.deepEqual(air,{names:drift?['drift','light','verge']:site==='night'?['verge']:['light','verge'],
        batches:drift?2:1},site+' field layers');
      // Exercise each split bundle inside trees, including scenes whose
      // normal spawn is an exposed pier or a paved entrance.
      const woodland=await p.evaluate(id=>{
        const [x,z]=[[0,11.6],[0,11.6],[65.48,-2.88],[0,13.9],[-699,-60],[-699,-60],
          [-76.77,278.64],[117.75,-557.49],[-513,-721]][id];
        const {renderer,scene}=World.field,render=renderer.render,density=scene.fog?.density;
        const saved={x:cam.x,y:cam.y,z:cam.z};
        let rays=0;
        renderer.render=function(obj,eye){
          if(obj.name==='林间散射')rays=obj.material.uniforms.forest.value;
          return render.call(this,obj,eye);
        };
        try{
          Object.assign(cam,{x,z,y:World.footing(x,z)+1.62});
          World.project();World.draw(clock,World.flock(clock),null);
          return rays>0&&scene.fog?.density===density&&renderer.getRenderTarget()===null;
        }finally{
          renderer.render=render;Object.assign(cam,saved);World.project();
        }
      },id);
      assert.ok(woodland,site+' wooded light pass and state restoration');
      if(site==='shushan'||site==='night'){
        const plantedOnPaving=await p.evaluate(()=>{
          const g=World.field.scene.getObjectByName('FieldAir · verge').geometry;
          const a=g.attributes.anchor;
          for(let i=0;i<g.instanceCount;i++){
            if(a.getW(i)<4||a.getW(i)>=8)continue;
            const x=a.getX(i),z=a.getZ(i);
            for(const gate of Shushan.gateSites){
              const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
              const u=(x-gate.x)*c+(z-gate.z)*s,d=(z-gate.z)*c-(x-gate.x)*s;
              if(Math.abs(u)<gate.halfW&&d>gate.d0&&d<gate.d1)return {x,z};
            }
          }
          return null;
        });
        assert.equal(plantedOnPaving,null,site+' gate paving');
      }
      const expected=[];
      if([4,5,7].includes(id))expected.push('/boot-mountain.js');
      if(id===8)expected.push('/boot-beiyan.js');
      if(id===6)expected.push('/boot-island.js');
      if(id===2||id===7)expected.push('/heng.js');
      assert.deepEqual(parts.sort(),expected);
      assert.ok(pings.every(h=>h['x-activity-mode']==='progress'));
      if(site==='shushan')assert.equal(plates.length,0);
      if(site==='beiyanhu'){
        await lakeTour(p);
        // A fresh outing tests the normal photo path with no vehicle attached.
        await p.reload({waitUntil:'domcontentloaded'});
        await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open);
      }
      await p.tap('#af');
      await p.waitForFunction(()=>hold&&!travel);
      if(site==='beiyanhu'){
        await p.tap('#shutter');
        await p.waitForFunction(()=>photos.some(shot=>shot.place===8));
      }
      if(site==='shushan'){
        await p.tap('#shutter');
        await p.waitForFunction(()=>photos.length);
        await p.waitForTimeout(3500);
        assert.ok(pings.some(h=>h['x-activity-mode']==='local'));
        assert.equal(pings.reduce((bits,h)=>bits|Number(h['x-flow']),0),63);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',site,parts,site==='shushan'?'local guest first photo':'');
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
