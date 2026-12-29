// /usr/bin/python3 tests/loopback.py tests/chaohu-gull-browser.cjs
// GULL_PROOF=1 also prints small JPEG previews, without writing any files.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
  const url=new URL(process.argv[2]);
  assert.equal(url.hostname,'127.0.0.1');
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(0,200))});
    await page.addInitScript(()=>{
      let seed=16204;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      localStorage.setItem('xy:aiSquad','');
    });
    await page.goto(url.origin+'/?map=laoshan&season=summer',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===6&&!dialog.open,null,{timeout:90000});
    // Let the normal map loader supply the textures. No test-only preload.
    await page.waitForFunction(()=>{
      const seen=new Set();
      for(const b of group)if(String(b.key).startsWith('chaohu-gull-'))seen.add(b.id);
      return seen.has(136)&&seen.has(138);
    },null,{timeout:12000});
    const result=await page.evaluate(async proof=>{
      FramePace.frame=()=>false;PeerDemo.mode('off');lower(true);hideTips();World.home();
      const {x,y,z,yaw,pitch}=cam,{renderer}=World.field;
      const gull=b=>String(b.key).startsWith('chaohu-gull-')&&b.visible&&b.flight;
      const canSee=b=>gull(b)&&World.eyeVisible(b,group);
      const summary=a=>[Math.min(...a),+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2),Math.max(...a)];
      const proofs=[],canvas=document.createElement('canvas');
      canvas.width=cam.w;canvas.height=cam.h;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      function preview(img){
        if(!proof)return;
        ctx.drawImage(img,0,0,cam.w,cam.h);
        proofs.push(canvas.toDataURL('image/jpeg',.94).split(',')[1]);
      }
      function cost(list){
        const info=renderer.info,auto=info.autoReset;
        try{
          info.autoReset=false;info.reset();
          World.draw(clock,list,null);
          ctx.drawImage(renderer.domElement,0,0,cam.w,cam.h);
          return {cost:{calls:info.render.calls,triangles:info.render.triangles},pixels:ctx.getImageData(0,0,cam.w,cam.h).data};
        }finally{info.autoReset=auto}
      }
      // Compare pixels in each projected box with/without the bird to catch
      // targets hidden by the ferry or canopy despite a positive AF ray.
      function countPixels(b,before,after){
        let n=0;
        for(let j=Math.max(0,Math.floor(b.sy));j<Math.min(cam.h,b.sy+b.sh);j++)
          for(let i=Math.max(0,Math.floor(b.left));i<Math.min(cam.w,b.left+b.sw);i++){
            const k=(j*cam.w+i)*4;
            if(Math.abs(before[k]-after[k])+Math.abs(before[k+1]-after[k+1])+Math.abs(before[k+2]-after[k+2])>36)n++;
          }
        return n;
      }
      function scan(a,p){
        cam.yaw=a;cam.pitch=p;
        const visible=[],clear=[],bySpecies={136:0,138:0};
        // Measure both passes at identical time and camera orientation.
        for(let i=0;i<40;i++){
          clock+=.5;group=World.flock(clock);
          visible.push(group.filter(gull).length);
          const seen=group.filter(canSee);
          clear.push(seen.length);
          for(const b of seen)bySpecies[b.id]++;
        }
        cost(group);
        const {cost:base,pixels:before}=cost(group.filter(b=>!gull(b))),{cost:full,pixels:after}=cost(group);
        const pixels=group.filter(gull).map(b=>countPixels(b,before,after));
        preview(renderer.domElement);
        return {projected:summary(visible),eyeRay:summary(clear),eyeSamples:bySpecies,pixels,
          last:visible.at(-1),full,extra:{calls:full.calls-base.calls,triangles:full.triangles-base.triangles}};
      }
      const dock=scan(yaw,pitch),ferry=scan(0,.09),lake=scan(1.19,.12);
      const eye=b=>[b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]];
      // Move only the camera. Both positive and negative cases use the
      // same pan and AF pipeline without assigning a target or lock.
      function follow(bird){
        const key=bird.key;
        lift('touch',...eye(bird));
        if(travel)animateLift(travel.start+travel.duration+1);
        if(!hold)throw Error('camera did not lift');
        setZoom(Math.round(bird.depth*24));
        let b,eyeFrames=0;
        for(let j=0;j<12;j++){
          clock+=1/30;group=World.flock(clock);
          b=group.find(b=>b.key===key);
          if(!b)break;
          // A receding gull can cross ten metres during the pan. Reframe
          // once at mid-pan using its new range, then reacquire normally.
          if(j===6)setZoom(Math.round(b.depth*24));
          [cam.yaw,cam.pitch]=World.point(...eye(b));
          group=World.flock(clock);
          b=group.find(b=>b.key===key);
          if(!b)break;
          Pursuit.step(1/30);track(1/30);
          eyeFrames=lock===key&&$('reticle').dataset.phase==='eye'?eyeFrames+1:0;
        }
        return {b,eyeFrames};
      }
      function checkFerry(){
        const hidden=[];
        for(let i=0;i<16&&hidden.length<2;i++){
          lower(true);cam.yaw=0;cam.pitch=.09;
          clock+=.5;group=World.flock(clock);
          // Pick by geometry only, never by the result of the AF test.
          const bird=group.find(b=>gull(b)&&b.depth>25&&Math.abs(b.cx/cam.w-.5)<.35&&
            Math.abs(b.cy/cam.h-.5)<.23&&!hidden.includes(b.key));
          if(!bird)continue;
          const {b,eyeFrames}=follow(bird);
          if(!b||Math.max(b.sw,b.sh)<24)continue;
          const before=cost(group.filter(o=>o.key!==b.key)).pixels,after=cost(group).pixels;
          if(countPixels(b,before,after)!==0)continue; // Gaps between decks are valid sightlines.
          if(canSee(b)||eyeFrames||World.onBird(b,...eye(b)))throw Error('eye AF through ferry: '+b.key);
          hidden.push(b.key);
        }
        return hidden;
      }
      async function catchGull(id){
        for(let i=0;i<60;i++){
          lower(true);
          cam.yaw=[yaw,0,Math.PI,-Math.PI/2][i%4];cam.pitch=.1;
          clock+=.5;group=World.flock(clock);
          const bird=group.findLast(b=>b.id===id&&canSee(b));
          if(!bird)continue;
          const key=bird.key,{b,eyeFrames}=follow(bird);
          if(!b||eyeFrames<2||b.bodyFocus||!canSee(b))continue;
          if(b.rig?.geometry?.userData?.species!==id)throw Error('wrong flight model for '+key);
          const count=countPixels(b,cost(group.filter(o=>o.key!==key)).pixels,cost(group).pixels);
          if(count<40)continue;
          World.draw(clock,group,lock,progress,false,true);
          const span=Math.round(Math.max(b.sw,b.sh)),depth=Math.round(b.depth);
          if(!await shoot())throw Error('shutter or storage failed for '+key);
          const photo=photos[0],record=await BirdAlbum.record(id);
          const original=await BirdAlbum.original(photo.id);
          if(!original?.src||record?.id!==photo.id||journal[id]?.id!==photo.id||
             !(await BirdAlbum.directory()).some(p=>p.id===photo.id&&p.bird===id))throw Error('missing album entry for '+id);
          const img=new Image();
          img.src=original.src;await img.decode();preview(img);
          return {key,depth,span,count,eyeFrames,width:img.width,id:original.bird,flight:original.flight,place:original.place,
            trigger:original.trigger,moment:original.moment,sharp:original.sharp,mm:original.mm};
        }
        throw Error('no eye AF on '+id+' '+JSON.stringify({dock,lake}));
      }
      const shots=[await catchGull(136),await catchGull(138)];
      ferry.hidden=checkFerry();
      return {station:[x,y,z],stationary:x===cam.x&&y===cam.y&&z===cam.z,dock,ferry,lake,shots,proofs};
    },!!process.env.GULL_PROOF);
    await page.waitForLoadState('networkidle',{timeout:5000}).catch(()=>{});
    const {proofs,...report}=result;
    console.log(JSON.stringify(report));
    for(const proof of proofs)console.log('PROOF '+proof);
    assert.deepEqual(errors,[]);
    assert.equal(report.station[0],-14.5);assert.equal(report.station[2],27);assert.ok(report.stationary);
    assert.ok(report.ferry.hidden.length>0,'no fully occluded gull tested behind the ferry');
    for(const view of [report.dock,report.lake]){
      assert.ok(view.eyeRay[1]>0);
      if(view.last)assert.ok(view.extra.calls>0&&view.extra.triangles>0);
    }
    assert.deepEqual(report.shots.map(p=>p.id),[136,138]);
    for(const p of report.shots){
      assert.ok(p.flight&&p.place===6&&p.trigger==='manual');
      assert.ok(['振翅','滑翔'].includes(p.moment));
      assert.ok(p.sharp>=35&&p.span>=24&&p.width>=1200,'unreadable gull '+p.key);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
