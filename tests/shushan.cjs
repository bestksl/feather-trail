// Run with node tests/shushan.cjs or python3 tests/loopback.py tests/shushan.cjs.
// The page supplies eye and station coordinates. All state changes use real input.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
url.searchParams.set('v','4');
const local=url.protocol==='file:';
assert.ok(local||url.protocol==='http:'&&url.hostname==='127.0.0.1');

async function run(browser,width,height,mobile){
  const rotated=width<height,viewport={width,height};
  const ctx=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,
    offline:local,reducedMotion:'reduce',deviceScaleFactor:mobile?2:1,serviceWorkers:'block'});
  try{
    const p=await ctx.newPage(),errors=[];
    p.setDefaultTimeout(12000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|CONTEXT_LOST|Shader Error/i.test(m.text()))errors.push(m.text().slice(0,200))});
    const tap=s=>mobile?p.tap(s):p.click(s);
    const cdp=mobile?await ctx.newCDPSession(p):null;
    const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const shot=async key=>{
      if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'shushan-'+key+width+'.jpg'),quality:94,scale:'css'});
    };
    const seasons=['spring','summer','autumn','winter'];
    const enter=async id=>{
      if(id>=4)await tap('[data-season="'+seasons[id===5?3:rotated?2:mobile?0:1]+'"]');
      await tap('#enterSite');await tap('#startGame');
      await p.waitForFunction(id=>typeof ready!=='undefined'&&ready&&cam.place===id&&group.length>=(id===5?1:3)&&
        $('loading').hidden&&$('atlas').hidden,id);
      if(id>=4)assert.equal(await p.evaluate(()=>cam.season),id===5?3:rotated?2:mobile?0:1);
      assert.equal(await p.evaluate(()=>turned),rotated);
      assert.ok(await p.isVisible('#minimap'));
      assert.equal(await p.evaluate(()=>$('camera').classList.contains('atNight')),id===5);
    };
    const photograph=async(eye,site,n)=>{
      const {id}=eye;
      assert.equal(eye.element,'scene');
      const finger={id:1,x:eye.x,y:eye.y};
      if(mobile)await touch('touchStart',finger);
      else{await p.mouse.move(eye.x,eye.y);await p.mouse.down({button:'right'})}
      await p.waitForFunction(({key,type})=>hold?.type===type&&!travel&&lock===key&&
        $('focusState').classList.contains('locked')&&Number(getComputedStyle($('finderHud')).opacity)>.99,
        {key:eye.key,type:mobile?'touch':'right'});
      await shot(site===4?'finder':'night-finder');
      if(mobile){
        // The first finger stays on the eye while the other presses the shutter.
        const b=await p.locator('#shutter').boundingBox();
        assert.ok(b);
        await touch('touchStart',finger,{id:2,x:b.x+b.width/2,y:b.y+b.height/2});
        await touch('touchEnd'); // Release immediately, a held shutter starts a burst.
      }else{await p.mouse.down({button:'left'});await p.mouse.up({button:'left'})}
      await p.waitForFunction(n=>!shooting&&photos.length===n,n);
      if(!mobile)await p.mouse.up({button:'right'});
      await p.waitForFunction(()=>!hold&&!travel&&!pointers.size&&lock===null);
      const saved=await p.evaluate(async()=>{
        const [photo]=await BirdAlbum.list(),img=new Image();
        img.src=photo.src;await img.decode();
        return [photo.bird,photo.place,!!journal[photo.bird],count(photo.place),photo.score,
          photo.src.startsWith('data:image/jpeg;base64,'),img.naturalWidth,img.naturalHeight,photo.season===cam.season];
      });
      assert.deepEqual(saved.slice(0,4),[id,site,true,1]);
      assert.ok(saved[4]>0&&saved[4]<=100&&saved[5]&&saved[6]>saved[7]&&saved[8]);
      console.log(width,'captured',id,'score',saved[4]);
    };

    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});
    await p.waitForFunction(()=>!document.querySelector('#atlas').hidden&&
      [...document.querySelectorAll('#atlasView,.region img')].every(im=>im.complete&&im.naturalWidth));
    assert.equal(await p.textContent('#destination'),'超级大蜀山');
    assert.equal(await p.getAttribute('#sunrise','aria-pressed'),'true');
    assert.match(await p.textContent('#aboutSite'),/环山路|蜀峰湾|火山|电视塔/);
    assert.deepEqual(await p.locator('[data-scene]').evaluateAll(nodes=>nodes.map(n=>+n.dataset.scene)),[4,8,6,7,2,3,1]);
    assert.equal(await p.getAttribute('[data-season=random]','aria-pressed'),'true');
    await shot('menu');
    await enter(4);
    // Autumn and winter canopy flocks include the light-vented bulbul.
    assert.ok(await p.evaluate(()=>localBirds(4).some(b=>b.id===13)));
    assert.equal(await p.textContent('#minimap span'),'北门');
    await require('./finish-ride.cjs').visit(p,0,tap);
    assert.equal(await p.textContent('#minimap span'),'环山路');
    await shot('day');
    // Aim the test camera at an actual local bird. Perches and the
    // suggested target change with each outing, including in summer.
    const aim=async (desired=null)=>p.evaluate(id=>{
      const local=[...group,...(group.offscreen||[])].filter(b=>!b.flight&&b.eye&&b.id<30&&(id==null||b.id===id));
      local.sort((a,b)=>Math.hypot(a.x-cam.x,a.z-cam.z)-Math.hypot(b.x-cam.x,b.z-cam.z));
      for(const b of local){
        cam.yaw=Math.atan2(b.x-cam.x,cam.z-b.z);
        cam.pitch=Math.atan2(b.y-cam.y+.1,Math.hypot(b.x-cam.x,b.z-cam.z));
        World.project();group=World.flock(clock);
        const view=group.find(o=>o.key===b.key);
        if(view&&World.eyeVisible(view,group)&&World.onBird(view,view.left+view.eye[0]*view.sw,view.sy+view.eye[1]*view.sh)){
          const x=view.left+view.eye[0]*view.sw,y=view.sy+view.eye[1]*view.sh;
          const pos=turned?{x:innerWidth-y,y:x}:{x,y};
          const element=document.elementFromPoint(pos.x,pos.y)?.id;
          if(element!=='scene')continue;
          target=b.id;updateGoal();
          return {...pos,key:b.key,id:b.id,element};
        }
      }
      throw Error('No local resting subject '+id);
    },desired);
    const subject=await aim(),first=subject.id;
    await photograph(subject,4,1);

    // Check both ways to visit a station: click the actual map, then the list.
    for(const stop of [1,2]){
      await tap('#minimap');await tap('#mapStops');
      await p.locator('#parkPlan').waitFor();
      assert.equal(await p.locator('[data-stop]').count(),await p.evaluate(()=>Shushan.stations.length));
      assert.deepEqual(await p.locator('[data-stop] strong').allTextContents(),await p.evaluate(()=>Shushan.stations.map(s=>s.name)));
      if(stop===1){
        await shot('map');
        const point=await p.evaluate(()=>{
          const s=Shushan.stations[1],r=$('parkPlan').getBoundingClientRect();
          const u=FieldMap.px(s.x)/720,v=FieldMap.pz(s.z)/720;
          return [r.left+(turned?1-v:u)*r.width,r.top+(turned?u:v)*r.height];
        });
        if(mobile)await p.touchscreen.tap(...point);else await p.mouse.click(...point);
      }else await tap('[data-stop="2"]');
      await require('./finish-ride.cjs')(p,stop);
      await p.waitForFunction(i=>!dialog.open&&Math.hypot(cam.x-Shushan.stations[i].x,cam.z-Shushan.stations[i].z)<.01,stop);
      // Wait for a redraw at the new station before inspecting the compass and saving a screenshot.
      await p.waitForFunction(()=>$('heading').textContent.endsWith(String((Math.round(cam.yaw*180/Math.PI)+360)%360).padStart(3,'0')+'°'));
      assert.equal(await p.textContent('#minimap span'),stop===1?'火山瀑':'蜀峰湾');
      await shot(stop===1?'ridge':'bay');
    }

    await tap('#place');await tap('#moonlight');
    assert.equal(await p.getAttribute('#moonlight','aria-pressed'),'true');
    await enter(5);
    assert.equal(await p.textContent('#minimap span'),'北门');
    assert(await p.evaluate(()=>!group.some(b=>Wildlife.owlStop(b.id)!=null)));
    await tap('#task');await tap('[data-id="27"]');
    await require('./finish-ride.cjs').visit(p,13,tap);
    await shot('night');
    await photograph(await aim(27),5,2);
    await tap('#album');
    assert.equal(await p.locator('.gallery [data-shot]').count(),2);
    assert.match(await p.textContent('[data-shot="0"]'),/领角鸮/);
    assert.ok((await p.textContent('[data-shot="1"]')).includes(await p.evaluate(id=>birds[id].name,first)));
    await tap('[data-shot="0"]');
    assert.match(await p.textContent('#panelMeta'),/大蜀山.*夜观.*冬雪/);
    await tap('#close');await tap('#book');
    assert.ok(await p.locator('.birdCard').count()<=15);assert.equal(await p.textContent('#resultCount'),'共 420 种');
    assert.match(await p.textContent('#panelMeta'),/2\s*\/\s*420/);
    await tap('[data-state=lit]');
    for(const id of [first,27])assert.match(await p.textContent('[data-id="'+id+'"]'),/最佳/);
    await tap('#close');await tap('#place');await tap('[data-scene="2"]');
    assert.equal(await p.textContent('#destination'),'牛角大圩');
    assert.ok(await p.isHidden('#period'));
    await enter(2);
    await p.waitForFunction(()=>Wildlife.residents[2].every(id=>Wildlife.ids().includes(id)));
    await tap('#task');
    // The wetland also offers the tree sparrow when its feeding flock is
    // present. All nine original residents must still be selectable once.
    const wetland=await p.locator('.birdCard').evaluateAll(a=>a.map(b=>+b.dataset.id).filter(id=>id<30));
    const expected=[6,7,8,15,16,17,24,25,26];
    if(await p.evaluate(()=>!!World.trailFlock))expected.unshift(4);
    assert.deepEqual(wetland.sort((a,b)=>a-b),expected);
    assert.deepEqual(errors,[]);
    console.log(width,height,'day/night, map, album, guide and wetland passed');
    await p.goto('about:blank');
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  try{
    for(const profile of [[1366,768,false],[844,390,true],[320,568,true]])await run(browser,...profile);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
