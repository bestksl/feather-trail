// python3 tests/loopback.py tests/planar-materials.cjs
// Compare the actual geometry and textures before the JPEG encoder, including
// transparent overlaps and a view through the back of each flat surface.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL('?map=night&season=summer',process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.XY_ENTERED&&ready&&cam.place===5);
    const samples=await page.evaluate(()=>{
      const T=THREE,{scene,renderer,prepare}=World.field;
      const sign=scene.getObjectByName('北门牌坊题字');
      const splash={id:7,visible:false,depth:3,inFrame:true,x:0,z:0,dx:1,dz:0,water:{line:0,settle:.2}};
      prepare(clock,group.concat(splash));
      const wake=scene.children.find(m=>m.visible&&m.geometry?.type==='RingGeometry'&&m.material.color?.getHex()===0xfff6db);
      const shoal=Fishing.school(new T.Scene(),[0x58392a,0xb3a155,0x5a769d].map((color,i)=>({
        color,cx:i*.09-.09,cz:i*.025,a:i*.25,w:.03,r:.08,flat:.6,size:1,bob:i
      })),0);
      shoal.update(1);
      const w=480,h=320,target=new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace});
      const save=renderer.getRenderTarget(),rows=[];
      function compare(name,obj,scale,flat){
        if(!obj||!obj.material.forceSinglePass||obj.material.side!==T.DoubleSide)throw Error(name+' missing');
        const stage=new T.Scene(),mesh=obj.clone();
        stage.background=new T.Color(0x35658c);
        mesh.material=obj.material.clone();
        stage.add(mesh);
        mesh.position.set(0,0,0);mesh.scale.setScalar(scale);
        mesh.rotation.set(flat?Math.PI/2:0,0,0);
        mesh.matrixAutoUpdate=true;mesh.updateMatrix();
        const camera=new T.OrthographicCamera(-1.5,1.5,1,-1,.01,20);
        function render(single){
          mesh.material.forceSinglePass=single;
          mesh.material.needsUpdate=true;
          renderer.render(stage,camera);
          const data=new Uint8Array(w*h*4);
          renderer.readRenderTargetPixels(target,0,0,w,h,data);
          return {data,calls:renderer.info.render.calls};
        }
        for(const z of [4,-4,.75,-.75]){
          camera.position.set(2,.32,z);camera.lookAt(0,0,0);
          const a=render(false),b=render(true);
          let visible=0,changed=0;
          for(let i=0;i<a.data.length;i+=4){
            if(a.data[i]!==a.data[0]||a.data[i+1]!==a.data[1]||a.data[i+2]!==a.data[2])visible++;
            for(let c=i;c<i+4;c++)if(a.data[c]!==b.data[c])changed++;
          }
          rows.push({name,z,visible,changed,calls:[a.calls,b.calls],pixels:w*h});
        }
        mesh.material.dispose();
        if(mesh.isInstancedMesh)mesh.dispose();
      }
      try{
        renderer.setRenderTarget(target);
        compare('school',shoal.mesh,2,true);
        compare('wake',wake,.87,true);
        compare('letters',sign,.68,false);
      }finally{
        renderer.setRenderTarget(save);target.dispose();
        shoal.mesh.dispose();shoal.mesh.material.dispose();shoal.mesh.geometry.dispose();
      }
      if(renderer.getContext().getError())throw Error('WebGL error');
      return rows;
    });
    assert.deepEqual(errors,[]);
    assert.equal(samples.length,12);
    for(const row of samples){
      assert.ok(row.visible>100,JSON.stringify(row));
      assert.deepEqual(row.calls,[2,1],JSON.stringify(row));
      assert.equal(row.changed,0,JSON.stringify(row));
    }
    console.log('PASS flat materials',samples.length,'views',samples.reduce((n,s)=>n+s.pixels,0),'pixels, 0 changes');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
