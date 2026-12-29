// python3 tests/loopback.py tests/ark-bridge.cjs
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const site=new URL(process.argv[2]);assert.equal(site.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST|VALIDATE_STATUS/.test(m.text()))errors.push(m.text().slice(-800))});
    await page.goto(new URL('/?map=shushan&season=winter&v=5',site).href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:120000});
    const result=await page.evaluate(()=>{
      const S=Shushan,b=S.zooBridge,{scene}=World.field,T=THREE,name='诺亚方舟观景桥';
      const deck=scene.getObjectByName(name+' · 桥面'),frame=scene.getObjectByName(name+' · 桥墩与上部结构');
      const road=scene.children.filter(o=>o.name==='山路'),ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
      const route=(a,z)=>ParkRoute.planTo(...a,z)?.length||0;
      const paths=[route(b.p0,b.p1),route(b.p1,b.p0)];
      let gap=0,depth=0,samples=0;
      const blocked=[],shadow=[],collision=[];
      scene.updateMatrixWorld(true);
      for(let i=1;i<b.pts.length;i++){
        const [x,z]=b.pts[i-1],[u,v]=b.pts[i],dx=u-x,dz=v-z,l=Math.hypot(dx,dz);
        if(ParkRoute.passage(x,z,u,v)===ParkRoute.BLOCKED)blocked.push(i);
        for(const offset of [-.95,0,.95])for(const t of [.05,.25,.5,.75,.95]){
          const a=x+t*dx-dz*offset/l,c=z+t*dz+dx*offset/l,h=World.footing(a,c);
          ray.set(new T.Vector3(a,h+2.15,c),down);
          const hits=ray.intersectObject(deck,false);
          if(!hits.length)throw Error('Missing deck at '+[i,t,offset]);
          gap=Math.max(gap,Math.abs(h-hits[0].point.y));samples++;
          if(i===33)depth=Math.max(depth,hits.at(-1).distance-hits[0].distance);
          if(offset===0&&!World.clear(a,c,.24))blocked.push(i);
          if(ray.intersectObject(frame,false).some(p=>p.distance<2.12))collision.push(i);
          if(i>=30&&i<=35&&offset===0&&t===.5&&ray.intersectObjects(road,false).length)shadow.push(i);
        }
      }
      const scale=ParkRoute.units(4),panels=[];
      scene.traverse(o=>{
        if(o.name!=='观景桥 · 解说牌框')return;
        const p=o.getWorldPosition(new T.Vector3());
        for(const x of [-.83,-.4,0,.4,.83]){
          const q=o.localToWorld(new T.Vector3(x,-.405,0));
          if(World.clear(q.x,q.z,.24))throw Error('sign reachable through rail');
          const h=b.heightAt(q.x,q.z);
          if(h!==null&&q.y-h<1.20)throw Error('rail crosses panel');
          const inside=o.localToWorld(new T.Vector3(x,0,.63));
          if(!World.clear(inside.x,inside.z,.24)||b.heightAt(inside.x,inside.z)===null)throw Error('lane obstructed');
        }
        panels.push(p.y);
      });
      if(panels.length!==3)throw Error('expected three interpretive panels');
      const deckY=b.ys[b.mast]+.04,beacon=scene.getObjectByName('观景桥 · 塔顶灯');
      const tower=(beacon.position.y-.3-deckY)/scale;
      if(Math.abs(deckY/scale-81.50)>.01||Math.abs(tower-45)>.01)throw Error('wrong pylon datum');
      if(b.metres!==Math.round(b.total/scale)||b.metres!==487)throw Error('route length in map units');
      const wire=scene.getObjectByName(name+' · 护索与斜拉索').geometry.attributes.position;
      let low=0;
      for(let i=0;i<wire.count;i+=2){
        const a=new T.Vector3().fromBufferAttribute(wire,i),p=new T.Vector3().fromBufferAttribute(wire,i+1);
        if(a.y-p.y<3)continue;
        for(let j=1;j<100;j++){
          const {x,y,z}=p.clone().lerp(a,j/100),h=b.heightAt(x,z);
          if(h!=null&&y-h<2.15)low++;
        }
      }
      // Render from walking height so the dedicated deck shader is actually exercised.
      const [x,z]=b.pts[23],[u,v]=b.pts[27];
      Object.assign(World.cam,{x,z,y:World.footing(x,z)+1.62,yaw:Math.atan2(u-x,z-v),pitch:.03,mm:62});
      World.project();
      World.draw(clock,World.flock(clock,approachHint),null);
      return {raised:S.roads.some(r=>r.name===name&&r.raised),paths,gap,depth,samples,blocked,shadow,collision,low,tower,panels:panels.length,metres:b.metres,
        roads:road.length,triangles:(deck.geometry.index.count+frame.geometry.index.count)/3};
    });
    console.log(result);
    assert.deepEqual(errors,[]);
    assert.ok(result.raised&&result.roads);
    assert.ok(result.paths.every(n=>n>100));
    assert.ok(result.depth>.4&&result.gap<.02);
    assert.deepEqual(result.blocked,[]);
    assert.deepEqual(result.shadow,[]);
    assert.deepEqual(result.collision,[]);
    assert.equal(result.low,0);
    assert.ok(result.triangles<4500);
    console.log('PASS winter Ark Bridge');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
