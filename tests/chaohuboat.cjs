// Headless WebGL validation of the ferry. Run with tests/isolated.cjs.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:936,height:484},offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST|Shader Error/.test(m.text()))errors.push(m.text().slice(0,1200))});
    await page.setContent('<style>body{margin:0}</style>');
    await page.addScriptTag({path:path.resolve(__dirname,'../web/three.js')});
    await page.addScriptTag({path:path.resolve(__dirname,'../web/patina.js')});
    await page.addScriptTag({path:path.resolve(__dirname,'../web/groundcover.js')});
    await page.addScriptTag({path:path.resolve(__dirname,'../web/fishing.js')});
    await page.addScriptTag({path:path.resolve(__dirname,'../web/laoshanheight.js')});
    await page.addScriptTag({path:path.resolve(__dirname,'../web/laoshan.js')});
    await page.addScriptTag({path:path.resolve(__dirname,'../web/chaohuboat.js')});
    const debug=!!process.env.XY_FERRY_DEBUG;
    const images=debug?Object.fromEntries(['shushan-detail','mountsky','bough','moss-small'].map(k=>
      [k,require('node:fs').readFileSync(path.resolve(__dirname,'../web/assets/'+k+'.webp'),'base64')])):null;
    const {frames,stats}=await page.evaluate(async images=>{
      const T=THREE,renderer=new T.WebGLRenderer({antialias:true});
      renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
      const camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.046,14000),scene=new T.Scene();
      scene.background=new T.Color(0xf3d2ad);scene.fog=new T.FogExp2(0xe5ccb3,.008);
      const land=images?Laoshan.create(scene,Object.fromEntries(await Promise.all(Object.entries(images).map(async ([k,data])=>{
        const i=new Image();i.src='data:image/webp;base64,'+data;await i.decode();return [k,i];
      })))):null;
      const shoreline=land?.shoreline||{halls:[[-119,-120,17,13,14]],boats:[[-264,-4059,.22,1,true]]};
      const kit=ChaohuBoat.create(scene,{},null,shoreline),frames=[],statistics=[];
      let disposed=0;
      const arm=kit.boat.getObjectByName('Pilot right arm'),facing=kit.boat.userData.captain.parent;
      const lake=scene.getObjectByName('Chaohu lake');
      for(const t of [lake.material.uniforms.lake.value,kit.boat.getObjectByName('快艇').material.map])t.addEventListener('dispose',()=>disposed++);
      const box=new T.Box3().setFromObject(kit.boat.getObjectByName('快艇'));
      kit.select(false);
      const large=kit.boat.getObjectByName('观鸟游船');
      const size=new T.Box3().setFromObject(large).getSize(new T.Vector3());
      if(!large.visible||size.x<7.5||size.x>7.9||size.y<12||size.z<31.8||size.z>32.2)throw Error('ferry dimensions '+size.toArray());
      // Cast from passenger eye height against actual triangle faces. A
      // solid saloon wall or unsplit upper deck must fail even if the
      // navigation masks still let the player through.
      const ray=new T.Raycaster();
      function clear(a,b){
        const o=new T.Vector3(...a),delta=new T.Vector3(...b).sub(o);
        ray.far=delta.length();ray.set(o,delta.normalize());
        if(ray.intersectObject(large,false).length)throw Error('blocked passage '+a+' to '+b);
      }
      large.updateWorldMatrix(true,false);
      clear([0,2.97,-13],[0,2.97,3.28]);
      clear([0,2.97,3.28],[0,5.59,8.48]);
      clear([0,5.59,8.48],[0,5.59,12]);
      for(const sign of [-1,1]){
        clear([sign*3,5.59,-12],[sign*3,5.59,9.02]);
        clear([sign*3,5.59,9.02],[0,5.59,9.02]);
        clear([sign*1.45,5.59,-12],[sign*1.45,5.59,-9]);
        for(const y of [2.97,5.59])clear([sign*3.08,y,-2.7],[0,y,-2.7]);
      }
      for(let i=0;i<16;i++){
        const z=3.28+(i+.5)*5.2/16;
        ray.far=1.76;ray.set(new T.Vector3(0,2.97+(i+.5)*2.62/16,z),new T.Vector3(0,-1,0));
        const floor=ray.intersectObject(large,false)[0];
        if(!floor||floor.distance<1.48)throw Error('missing tread '+i);
      }
      kit.select(true);
      const head=kit.boat.userData.captain.getWorldPosition(new T.Vector3()).toArray();
      const visibleRadius=Math.hypot(1,Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,3.5))*camera.far;
      const bounds=new T.Box3().setFromObject(lake);
      for(const [x,z] of [[-560,-4400],[860,-4400],[-560,430],[860,430]]){
        for(const dx of [-visibleRadius,visibleRadius])for(const dz of [-visibleRadius,visibleRadius]){
          if(!bounds.containsPoint(new T.Vector3(x+dx,0,z+dz)))throw Error('Visible lake edge');
        }
      }
      const chart=lake.material.uniforms.lake.value.image;
      if(chart.width!==512||chart.height!==512||chart.data.length!==1048576)throw Error('lake chart budget');
      const cape=(x,z)=>chart.data[((z+240)*512+x+384)*4+3]/8-4;
      if(cape(-119,-120)<10||cape(-119,-152)<3||cape(-96,-119)>-3)throw Error('bad cape chart');
      const spray=kit.boat.getObjectByName('巢湖 · 舷侧水花');
      if(spray.visible||spray.geometry.instanceCount>600||spray.material.uniforms.lake!==lake.material.uniforms.lake)
        throw Error('spray must share the lake chart and stay off at rest');
      // Isolate the moving water. A fixed camera must see changing slopes,
      // and the reduced-motion clock must freeze both the texture and glare.
      {
        const gl=renderer.getContext(),w=136,h=80;
        camera.position.set(8,2.7,-1573);camera.rotation.set(-.46,1.57,0,'YXZ');
        lake.layers.set(2);camera.layers.set(2);
        function sample(time,reduce){
          kit.tick(time,camera,reduce,0);renderer.render(scene,camera);
          if(renderer.info.render.calls!==1)throw Error('extra lake draw');
          const pixels=new Uint8Array(w*h*4);
          gl.readPixels(420,210,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          return pixels;
        }
        const a=sample(1,false),b=sample(1.4,false),c=sample(2,true),d=sample(3,true);
        let change=0;
        for(let i=1;i<a.length;i+=4){
          change+=Math.abs(a[i]-b[i]);
          if(c[i]!==d[i])throw Error('moving lake with reduced motion');
        }
        if(change<w*h*1.3)throw Error('inactive wave field '+change);
        lake.layers.set(0);camera.layers.set(0);
      }
      for(const [x,z] of [[Laoshan.towerX,-394],[607,-394],[0,91],[0,196],[128,0],[-128,0],[0,-108],[0,261],[-121,176],[121,176]]){
        const px=Math.floor((x+630)*chart.width/1500),pz=Math.floor((z+970)*chart.height/1500);
        const h=chart.data[(px+pz*chart.width)*4+2]*108/255-4;
        let want=Math.max(-4,Laoshan.bed(x,Laoshan.worldZ(z)));
        // Open-lake cells are now encoded as real negative depths (the
        // 1:1 DEM only says 0 m); the old test expected 0 here.
        if(z<144&&want===0){
          const out=Laoshan.radius(x,Laoshan.worldZ(z));
          if(out>=1)want=-1.15-2.85*Math.min(1,(out-1)*438/46);
        }
        if(Math.abs(h-want)>1.1)throw Error('Bad bathymetry at '+x+','+z+' got '+h+' want '+want);
      }
      // A patch of open water off the pier. A spurious coast in the height
      // mip chain produces isolated dark streaks between smooth waves.
      {
        const gl=renderer.getContext(),w=220,h=92,pixels=new Uint8Array(w*h*4);
        camera.position.set(0,2.7,196);camera.rotation.set(-.08,.49,0,'YXZ');
        lake.layers.set(2);camera.layers.set(2);
        lake.material.uniforms.time.value=12;
        renderer.render(scene,camera);
        gl.readPixels(568,110,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        lake.layers.set(0);camera.layers.set(0);
        let dark=0;
        for(let i=w*4+1;i<pixels.length-w*4;i+=4){
          const d=(pixels[i-4*w]+pixels[i+4*w])*.5-pixels[i];
          if(d>12)dark++;
        }
        if(pixels[2]<=pixels[0]||dark>w*h*.01)throw Error('Broken water reflections at pier: '+dark);
      }
      kit.boat.position.set(3.4,0,196);
      for(const [x,h,z,yaw,pitch,speed,t,bx=3.4,bz=196] of [
        [-.35,2.72,199.9,.13,-.06,0,0],[.9,2.72,196.4,1.05,-.29,0,2],[0,2.72,194.2,2.12,-.25,0,3],
        [3.4,2.4,195.55,0,-.098,6.5,4],[3.4,2.4,195.55,-1.56,-.21,6.5,5],
        [-128,2.4,-.45,.5,-.14,10.5,6,-128,0],[7,3.7,-97,-.26,-.25,10.5,7,3.4,-108],
        [0,2.72,92,1.19,-.13,0,8,3.4,91],[128,2.4,-.45,1.3,-.125,10.5,9,128,0],
        [0,29,5,Math.PI,-.28,0,10,3.4,91]
      ]){
        kit.boat.position.set(bx,0,bz);
        camera.position.set(x,h,z);camera.rotation.set(pitch,-yaw,0,'YXZ');
        kit.boat.userData.aboard=speed!==0;
        kit.tick(t,camera,false,speed);renderer.render(scene,camera);
        if(t===0&&arm.rotation.x<1.5)throw Error('Captain must greet visitors on the jetty');
        if(speed>0&&(Math.abs(arm.rotation.x)>.01||Math.cos(facing.rotation.y)<.99))
          throw Error('Captain must be at the wheel during the voyage');
        if(speed>0&&!spray.visible)throw Error('missing bow spray');
        statistics.push([renderer.info.render.calls,renderer.info.render.triangles,spray.visible]);
        if(images)frames.push(renderer.domElement.toDataURL('image/jpeg',.88));
      }
      kit.boat.position.set(3.4,0,196);
      kit.boat.rotation.y=-Math.PI;
      kit.boat.userData.aboard=false;
      camera.position.set(0,2.72,198);
      kit.tick(5,camera,true,0);
      // Cabin and launch are on opposite sides of the jetty. The
      // character faces local -Z. Measure gaze toward the visitor,
      // including the fore/aft component, on both banks.
      for(const fast of [true,false])for(const port of [0,1]){
        const {x,z,yaw}=ChaohuBoat.berth(port,fast,-3304);
        kit.select(fast);
        kit.boat.rotation.y=-yaw;
        kit.boat.position.set(x,0,z);
        camera.position.set(port?0:-14.5,2.72,port?-3304:27);
        kit.tick(6,camera,true,0);
        const point=facing.getWorldPosition(new T.Vector3());
        if(port?Math.abs(point.x)>=Math.abs(x):Math.abs(point.z-27)>=Math.abs(z-27))throw Error('Captain hidden on outboard side');
        const gaze=facing.getWorldDirection(new T.Vector3()).negate();
        const target=camera.position.clone().sub(point);target.y=0;
        if(gaze.dot(target.normalize())<.999)throw Error('Captain should face the visitor');
      }
      for(const fast of [true,false]){
        kit.select(fast);
        kit.tick(12,camera,false,-2.7);
        const u=lake.material.uniforms;
        if(!spray.visible||u.astern.value<.95||u.throttle.value>.01)throw Error('reverse thrust');
        kit.tick(13,camera,false,22);
        if(!spray.visible||u.throttle.value<.95||u.astern.value>.01)throw Error('forward thrust');
        kit.tick(13.1,camera,false,0);
        if(u.throttle.value>=1||u.throttle.value<.1)throw Error('foam should fade on stop');
        kit.tick(16,camera,false,0);
        if(spray.visible||u.throttle.value>.001)throw Error('still spraying at rest');
        kit.tick(17,camera,true,20);
        if(spray.visible||u.time.value!==0)throw Error('spray under reduced motion');
        kit.tick(18,camera,true,0);
      }
      kit.dispose();land?.dispose();
      scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});renderer.dispose();
      return {frames,stats:{head,box:box.getSize(new T.Vector3()).toArray(),statistics,disposed,
        upright:kit.boat.children[0].rotation.x===0&&kit.boat.children[0].position.y===0}};
    },images);
    assert.deepEqual(errors,[]);
    assert.ok(stats.head.every((n,i)=>Math.abs(n-[-1.01,2.36,-.4][i])<.001));
    // Overall length includes the twin outboard motors aft of the 8.26 m hull.
    assert.ok(stats.box[0]<3.11&&stats.box[2]>8.7&&stats.box[2]<8.9,stats.box.join(' × '));
    assert.equal(stats.disposed,2);
    assert.ok(stats.upright);
    if(!debug)assert.ok(stats.statistics.every(([draw,tris,moving])=>draw<=6+Number(moving)&&tris<16000));
    console.log('PASS 14 km far plane, island/coast chart, ferry, captain, wake shader, reduced motion and texture disposal',stats);
    if(frames.length)for(const frame of frames)console.log(frame);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
