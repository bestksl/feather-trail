// node tests/isolated.cjs tests/forest-lod.cjs [optional capture directory]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),server=require('../preview/server.cjs').createServer();
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL,args:['--mute-audio']});
  const out=process.argv[2];
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,
      isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(-600))});
    await page.addInitScript(()=>{
      localStorage.setItem('xy:quality','high');
      let seed=10871;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
    await page.goto('http://127.0.0.1:'+server.address().port+'/?map=shushan&season=summer&v=5',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open,null,{timeout:60000});
    const result=await page.evaluate(async()=>{
      FramePace.frame=()=>false;
      const {scene,renderer,camera,prepare}=World.field;
      const parts=scene.children.filter(m=>m.name.startsWith('近林 · '));
      const roots=scene.getObjectByName('近林 · 根与枝'),branches=scene.children.filter(m=>m.name==='栖枝');
      const move=(s,yaw=s.yaw)=>Object.assign(cam,{x:s.x,z:s.z,y:Shushan.floor(s.x,s.z)+1.62,
        pitch:.05,yaw,frame:1,mm:World.wide});
      const version=()=>parts.map(o=>o.instanceMatrix.version).join('-');
      const check=(value,msg)=>{if(!value)throw Error(msg)};
      check(parts.length===3&&roots&&branches.length,'missing forest batches');
      const axis=new THREE.Vector3(),offset=new THREE.Vector3(),point=new THREE.Vector3();
      for(const m of branches){
        const {position,trunkXZ,branchOffset}=m.geometry.attributes;
        check(trunkXZ.count===position.count&&branchOffset?.count===position.count,'detached branch');
        for(let i=0;i<position.count;i++){
          point.fromBufferAttribute(position,i).sub(offset.fromBufferAttribute(branchOffset,i));
          if(i%6===0)axis.copy(point);
          else check(point.distanceToSquared(axis)<1e-6,'branch ring has no common centre');
        }
      }
      const grass=scene.getObjectByName('林缘 · 风草');
      check(grass?.geometry.isInstancedBufferGeometry&&grass.geometry.instanceCount<=39*39,'unbounded meadow');
      const {anchor,shape}=grass.geometry.attributes;
      const pond=Shushan.stations.find(s=>s.name==='西扩北塘');
      move(pond);prepare(0,World.flock(0));
      const patch=anchor.array.slice(),rev=anchor.version;
      let tufts=0,outer=0;
      for(let i=0;i<anchor.count;i++)if(anchor.getW(i)>=0){
        const gap=Shushan.trail(anchor.getX(i),anchor.getZ(i),true);
        check(gap>Math.hypot(shape.getX(i),shape.getY(i))+.12,'meadow crosses path');
        if(anchor.getW(i)>=8&&Math.hypot(anchor.getX(i)-cam.x,anchor.getZ(i)-cam.z)>16)outer++;
        tufts++;
      }
      check(grass.visible&&tufts>20&&patch.every(Number.isFinite),'empty meadow');
      check(outer>20,'missing mid-distance meadow');
      cam.yaw+=1;prepare(0,World.flock(0));
      check(anchor.version===rev,'turning regenerated grass');
      cam.x+=1;prepare(0,World.flock(0));
      const changed=patch.reduce((n,v,i)=>n+(i%4===0&&v!==anchor.array[i]?1:0),0);
      check(anchor.version>rev&&changed<=78,'grass moved outside leading columns');
      move(pond);prepare(0,World.flock(0));
      check(patch.every((v,i)=>anchor.array[i]===v||anchor.getW(i>>2)<0),'grass shifted on return');
      const square=Shushan.stations.find(s=>s.name==='祥云广场');
      move(square);prepare(0,World.flock(0));
      const radius=scene.getObjectByName('祥云广场 · 台阶').geometry.parameters.radiusBottom;
      for(let i=0;i<anchor.count;i++)if(anchor.getW(i)>=0){
        const gap=Math.hypot(anchor.getX(i)-square.x,anchor.getZ(i)-square.z)-radius;
        check(gap>Math.hypot(shape.getX(i),shape.getY(i))+.12,'grass on plaza');
      }
      // An adaptive resolution probe at a fixed viewpoint used to remove
      // up to half of the fine branches even before the player moved.
      const scale=Object.getOwnPropertyDescriptor(FramePace,'scale');
      let tier=1,views=0;
      Object.defineProperty(FramePace,'scale',{configurable:true,get:()=>tier});
      try{
        for(const s of Shushan.stations)for(let i=0;i<24;i++){
          move(s,i*Math.PI/12);World.project();prepare(0,[]);
          const v=version();
          tier=.8;prepare(0,[]);
          check(version()===v,'preview tier changed trees at '+s.name+' '+i);
          tier=1;views++;
        }
      }finally{Object.defineProperty(FramePace,'scale',scale)}
      let peak=0;
      for(const s of Shushan.stations.filter(s=>/环山路|登山石阶|桃花岛|野生动物园|蜀山之巅/.test(s.name))){
        for(let i=0;i<8;i++){
          move(s,s.yaw+Math.PI*i/4);
          const g=World.flock(0);prepare(0,g);renderer.render(scene,camera);
          const v=version();prepare(0,g);
          check(v===version(),'stationary rebuild');
          for(const m of parts)check(m.count<=m.instanceMatrix.count&&m.instanceMatrix.array.every(Number.isFinite),'bad buffer');
          check(roots.count<=6*27+24*4,'unbounded near forest');
          peak=Math.max(peak,roots.count);
        }
      }
      check(peak>0,'no near detail');
      cam.y+=120;cam.pitch=-1;prepare(0,World.flock(0));renderer.render(scene,camera);
      check(parts.every(m=>!m.visible)&&branches.every(m=>!m.visible),'aerial close geometry');
      check(!grass.visible,'grass drawn from above');
      check(scene.children.some(m=>m.name==='远林'&&m.visible),'missing distant stands');
      // Roll the same camera with a single far crown in an offscreen
      // buffer. Its mask must rotate exactly with the landscape. A quad
      // tied to screen axes stays upright and fails this comparison.
      const source=scene.getObjectByName('远林');
      const testScene=new THREE.Scene(),lens=new THREE.PerspectiveCamera(9,1,.1,400);
      testScene.background=new THREE.Color(0xff00ff);
      const stand=new THREE.InstancedMesh(source.geometry,source.material,1);
      stand.setMatrixAt(0,new THREE.Matrix4().makeScale(12,21,1).setPosition(0,0,-170));
      stand.setColorAt(0,new THREE.Color('white'));testScene.add(stand);
      const size=128,rt=new THREE.WebGLRenderTarget(size,size);
      const prev=renderer.getRenderTarget();
      function mask(angle){
        const rgba=new Uint8Array(size*size*4);
        lens.rotation.z=angle;
        renderer.setRenderTarget(rt);renderer.render(testScene,lens);
        renderer.readRenderTargetPixels(rt,0,0,size,size,rgba);
        return (x,y)=>rgba[4*(x+size*y)+1]>0;
      }
      let ink=0,drift=0,widths;
      try{
        const first=mask(0),turned=mask(Math.PI/2);
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
          if(first(x,y))ink++;
          if(first(x,y)!==turned(y,size-1-x))drift++;
        }
        check(ink>400&&drift<ink*.015,'unstable distant silhouette '+drift+'/'+ink);
        // At (0,0) the mobile LOD band runs from 84 to 96 m. Isolate a
        // horizontal strip so the measured thickness excludes foliage.
        testScene.remove(stand);
        const bark=new THREE.MeshBasicMaterial(),strip=new THREE.PlaneGeometry(2,.2);
        const forest=ForestLOD.create({scene:testScene,clusters:new Map(),perchRoots:new Map(),
          mobile:true,wood:bark,fronds:bark,canopy:bark});
        forest.install(bark,'limb');
        strip.setAttribute('trunkXZ',new THREE.BufferAttribute(new Float32Array(8),2));
        strip.setAttribute('branchOffset',new THREE.Int16BufferAttribute([0,3277,0,0,3277,0,0,-3277,0,0,-3277,0],3,true));
        testScene.add(new THREE.Mesh(strip,bark));
        lens.fov=2;lens.updateProjectionMatrix();lens.rotation.z=0;
        widths=[84,93,94.5,96].map(distance=>{
          lens.position.z=distance;lens.updateMatrixWorld(true);
          forest.update(lens,1.6,null,false);
          const inside=mask(0);
          let width=0;
          for(let y=0;y<size;y++)if(inside(size/2,y))width++;
          return width;
        });
        for(const part of testScene.children){part.geometry.dispose();part.dispose?.()}
        bark.dispose();
        check(widths[0]>widths[1]&&widths[1]>widths[2]&&widths[2]>0&&widths[3]===0,
          'abrupt branch cutoff '+widths);
      }finally{renderer.setRenderTarget(prev);rt.dispose();stand.dispose()}
      // Find a real resident rather than assuming a particular bird or perch.
      let shot,subject;
      for(const s of Shushan.stations){
        for(let i=0;i<4&&!subject;i++){
          move(s,s.yaw+i*Math.PI/2);
          const g=World.flock(0);
          for(const candidate of g){
            if(!candidate.visible||candidate.tree==null||candidate.flight||candidate.depth<5||candidate.depth>45)continue;
            const dx=candidate.x-cam.x,dz=candidate.z-cam.z;
            cam.yaw=Math.atan2(dx,-dz);
            cam.pitch=Math.atan2(candidate.y+.4*(candidate.height||.3)-cam.y,Math.hypot(dx,dz));
            cam.mm=400;
            const birds=World.flock(0),b=birds.find(o=>o.key===candidate.key);
            if(!b||!World.eyeVisible(b,birds))continue;
            World.draw(0,birds,b.key,1,false,true);
            check(World.eyeVisible(b,birds),'lost eye during detail pass');
            subject=b;break;
          }
        }
        if(subject)break;
      }
      check(subject,'no visible bird on a real perch');
      const v=version(),start=performance.now();
      let n=0;
      for(;n<25;n++){
        const exposure=World.expose(0,subject.key,400,false,()=>({}),n>0);
        check(exposure,'failed exposure '+n);
        const frame=await exposure.image;
        check(frame.src&&frame.thumb&&version()===v,'changed detail or missing frame '+n);
        if(!n)shot=frame.src;
        await new Promise(resolve=>setTimeout(resolve,Math.max(0,start+(n+1)*200-performance.now())));
      }
      const ms=Math.round(performance.now()-start);
      // The same seed produces a changing set of ground feeders. Find a
      // real patch away from paving without assuming a species or station.
      let short=0;
      for(const s of Shushan.stations){
        move(s);
        const b=World.flock(0).find(o=>String(o.key).startsWith('feed-')&&!o.flight&&
          Math.abs(o.y-World.footing(o.x,o.z))<.2&&Shushan.trail(o.x,o.z,true)>2);
        if(!b)continue;
        move(b,0);prepare(0,World.flock(0));
        for(let i=0;i<anchor.count;i++)if(anchor.getW(i)>=0){
          const d=Math.hypot(anchor.getX(i)-b.x,anchor.getZ(i)-b.z);
          if(d>1+Math.hypot(shape.getX(i),shape.getY(i)))continue;
          check(shape.getZ(i)<.13,'tall grass at feeding patch');
          short++;
        }
        if(short)break;
      }
      check(short>0,'no feeding patch tested');
      return {views,ink,drift,widths,peak,n,ms,short,bird:subject.id,depth:subject.depth,shot};
    });
    const {shot,...stats}=result;
    assert.deepEqual(errors,[]);
    if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'tele.jpg'),Buffer.from(shot.split(',')[1],'base64'))}
    console.log('PASS Dashu 5.0 forest, aerial culling, eye focus and stable burst',stats);
  }finally{server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
