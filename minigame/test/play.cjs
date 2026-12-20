'use strict';
// Run the actual generated entry on WebGL with only the wx APIs stubbed.
// The test host owns DOM and file access. The game does not get those globals.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../dist/wechat');
const out=path.resolve(__dirname,'../../work/wechat-check');
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<body style="margin:0"></body>')}
  const file=path.resolve(root,'.'+req.url);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end()}
  fs.createReadStream(file).pipe(res);
});
function device(){
  // Browser globals can mask missing WeChat canvas APIs.
  delete window.Path2D;
  delete CanvasRenderingContext2D.prototype.ellipse;
  const events=window.events={},store=new Map(),disk=new Map(),loaded=new Set();
  const c=document.createElement('canvas');
  document.body.append(c);
  c.style.width='100vw';c.style.height='100vh';
  c.toTempFilePathSync=()=>{disk.set('temp',c.toDataURL('image/jpeg',.92));return 'temp'};
  const wx=window.wx={
    onNeedPrivacyAuthorization:fn=>events.privacy=fn,
    createCanvas:()=>c,
    createOffscreenCanvas:()=>document.createElement('canvas'),
    createImage:()=>{
      const im=new Image(),setter=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src').set;
      Object.defineProperty(im,'src',{set(name){
        if(name.includes('/')&&!disk.has(name)&&!loaded.has(name.split('/')[0]))throw Error('Unloaded '+name);
        setter.call(im,disk.get(name)||name);
      }});
      return im;
    },
    getWindowInfo:()=>({windowWidth:innerWidth,windowHeight:innerHeight,pixelRatio:1.5,safeArea:window.insets}),
    getMenuButtonBoundingClientRect:()=>({bottom:44,left:Math.floor(innerWidth*.66)}),
    getStorageSync:key=>store.get(key),
    setStorageSync:(key,value)=>store.set(key,structuredClone(value)),
    getFileSystemManager:()=>({
      copyFileSync(a,b){disk.set(b,disk.get(a))},unlinkSync(key){disk.delete(key)},
      readFileSync(name){
        if(!loaded.has(name.split('/')[0]))throw Error('Package not loaded');
        const xhr=new XMLHttpRequest();xhr.open('GET',name,false);
        xhr.overrideMimeType('text/plain; charset=x-user-defined');xhr.send();
        return Uint8Array.from(xhr.responseText,v=>v.charCodeAt(0)&255).buffer;
      }
    }),
    env:{USER_DATA_PATH:'wxfile://usr'},
    loadSubpackage({name,success}){if(!/^[a-z0-9_-]+$/i.test(name))throw Error('Invalid package '+name);loaded.add(name);setTimeout(success,15)},
    createInnerAudioContext(){return {play(){window.played=this.src},destroy(){},onError(){}}},
    showModal({content}){console.error(content)}
  };
  for(const type of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize'])wx['on'+type]=cb=>events[type]=cb;
  window.touch=(type,x,y,identifier=1)=>events['Touch'+type]({changedTouches:[{identifier,clientX:x,clientY:y}]});
  window.tap=id=>{
    const {scale,zones}=app.state(),z=zones.find(z=>z.id===id);
    if(!z)throw Error('Missing '+id+' in '+zones.map(t=>t.id));
    const x=(z.x+z.w/2)*scale,y=(z.y+z.h/2)*scale;
    touch('Start',x,y);touch('End',x,y);
  };
  window.temp=()=>disk.get('temp');
}
function source(){
  let code='(function(wx){const factories={},cache={};const self=undefined,window=undefined,document=undefined,Image=undefined,matchMedia=undefined,fetch=undefined,WebGL2RenderingContext=undefined,localStorage=undefined,location=undefined; function require(name){if(!cache[name]){const m={exports:{}};cache[name]=m;factories[name](m,m.exports,require)}return cache[name].exports}\n';
  for(const file of ['three','assets','base64','room','storage','cloudsave','cloud','data','field','game']){
    let script=fs.readFileSync(path.join(root,file+'.js'),'utf8');
    if(file==='field')script=script.replace(/\};\s*$/, 'globalThis.app={checkInsects:()=>{for(let id=0;id<MacroField.species.length;id++){const bug=Insects.create(id);try{bug.tick(0,0);bug.tick(.5,1)}finally{bug.dispose()}}return MacroField.species.length},glError:()=>gl.getError(),state:()=>({tracking:CallTrail.label,pack:CameraPower.summary(),scopeOn:!!cam.binocular,sight:CameraKit.mode,swapping:!!swap,mapLevel:FieldMap.level,following:FieldMap.following,port:Ferry.port,arrived:Ferry.voyage?.done,route:Ferry.voyage?.index,meter:fps,hz:FramePace.hz,skin:outfit().id,skinOK:outfitPreview?.ok,portrait:!!portrait?.im,live:LiveRoom.players,local:LiveRoom.self?.id,round:LiveRoom.race,energy:Endurance.energy,gyro,connecting,travel:!!travel,hold,pitch:cam.pitch,ride:cam.ride?.kind,site,mode,panel,race:BirdRace.running,score:BirdRace.status,quality:SceneQuality.level,fps:!!getSettings().fps,cue:FieldInsects.cue,insect:FieldInsects.current?.id,subject:spot?.id,stations:stations()?.length,soaring:Soaring.ids(),jump:cam.jumpTime,scope:cam.mm,x:cam.x,z:cam.z,yaw:cam.yaw,clock,notice,lock,scale,zones,ai:ai.length,preview:!!preview,photos:album.state.photos,guide:album.state.guide,gs:TrailGS.active,boat:Ferry.aboard,flying:spot?.airborne,visible:group.filter(b=>b.visible&&World.eyeVisible(b,group)).sort((a,b)=>a.depth-b.depth).map(b=>[...eyeXY(b),b.id,b.depth,b.sh,!!b.flight]),error:document.hidden})};};');
    code+="factories['./"+file+".js']=function(module,exports,require){\n"+script+"\n};\n";
  }
  return code+"require('./game.js')})(wx);";
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:['--enable-unsafe-swiftshader']});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390}});
    const errors=[];
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    p.on('console',m=>{if(m.type()==='error'||m.text().includes('林地')){console.error(m.text().slice(0,600));if(m.type()==='error')errors.push(m.text())}});
    await p.goto('http://127.0.0.1:'+server.address().port);
    await p.evaluate(device);
    await p.addScriptTag({content:source()});
    // Software-rendered/loaded hosts can take longer than 7 s to finish
    // entering the field. Wait for the actual state instead of a short
    // fixed deadline; assertions below stay unchanged.
    const wait=async fn=>{await p.waitForFunction(fn,null,{timeout:45000})};
    const state=()=>p.evaluate(()=>app.state());
    const shot=async name=>p.screenshot({path:path.join(out,name+'.png')});
    const tap=async id=>{
      await p.evaluate(id=>tap(id),id);
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      assert.equal(errors.length,0);
    };
    // A newly spawned fly-by or a bird under a control is not a stable touch target.
    async function aimPerched(){
      await wait(()=>app.state().zones.some(z=>z.id==='shutter')&&app.state().visible.length);
      await p.evaluate(()=>{
        const {visible,zones,scale}=app.state();
        const candidates=visible.filter(([x,y,id,d,h,flight])=>!flight&&x>0&&x<innerWidth&&y>0&&y<innerHeight&&
          !zones.some(z=>x/scale>=z.x&&x/scale<=z.x+z.w&&y/scale>=z.y&&y/scale<=z.y+z.h));
        if(!candidates.length)throw Error('No accessible perched bird '+JSON.stringify(visible));
        const [x,y]=candidates.find(b=>b[2]===18)||candidates[0];
        touch('Start',x,y);touch('End',x,y);
      });
    }
    await wait(()=>globalThis.app?.state().zones.length>0);
    await p.waitForTimeout(350);
    if(process.argv.includes('--ambience')){await require('./ambience.cjs')({p,tap,state,wait,shot,errors});return}
    if(process.argv.includes('--maps')){await require('./maps.cjs')({p,tap,state,wait,shot,errors});return}
    if(process.argv.includes('--parity')){
      await require('./parity.cjs')({p,tap,state,wait,shot,errors,server});return;
    }
    if(process.argv.includes('--controls')){
      await require('./controls.cjs')({p,tap,state,wait,shot,errors});return;
    }
    if(process.argv.includes('--recovery')){
      await require('./recovery.cjs')({p,tap,state,wait,shot,errors});return;
    }
    assert.equal(await p.evaluate(()=>app.checkInsects()),18);
    console.log('18 种昆虫创建和动画通过，无 Path2D、ellipse');
    await shot('home');
    for(const [width,height,inset] of [[792,353,34],[667,375,0],[844,390,0]]){
      await p.setViewportSize({width,height});
      await p.evaluate(inset=>{
        window.insets={left:inset,right:innerWidth-inset,top:0,bottom:innerHeight-(inset?18:0)};
        events.WindowResize();
      },inset);
      await p.waitForTimeout(150);
      const {scale,zones}=await state();
      for(const z of zones){
        assert(z.x*scale>=inset-1&&(z.x+z.w)*scale<=width-inset+1,z.id);
        assert(z.y*scale>=44||(z.x+z.w)*scale<=width*.66,z.id);
      }
      assert.equal(await p.evaluate(()=>app.glError()),0,'resize WebGL '+width);
      await shot('home'+width);await tap('start');await tap('close');
    }
    await tap('guide');await tap('item0');await tap('sound');await tap('close');await tap('tabi');await tap('item1');await tap('close');await tap('close');
    await tap('start');await shot('single');await tap('versus');await tap('count3');await shot('team');await tap('solo');await tap('count0');await tap('go');await wait(()=>app.state().mode==='field');await p.waitForTimeout(400);
    await shot('field');await tap('loadout');await shot('loadout');await tap('long');
    console.log('大蜀山', (await state()).visible.map(v=>v.map(Math.round)));
    await tap('loadout');await tap('heat');await tap('loadout');await tap('long');
    await tap('peers');await tap('preset4');await tap('done');assert.equal((await state()).ai,5);await shot('peers');await tap('peers');await tap('preset0');await tap('done');
    await tap('track');await shot('targets');await tap('siteGuide');await shot('localGuide');await tap('close');await tap('listen');await wait(()=>globalThis.played);
    assert.equal((await state()).tracking,'停止');
    await tap('listen');assert.equal((await state()).tracking,'听声');
    await tap('kit');await tap('body');await tap('item0');await tap('item0');
    await wait(()=>app.state().visible.length>0);
    await aimPerched();
    await wait(()=>app.state().lock!=null&&app.state().scope>62);
    console.log('对焦',(await state()).visible.map(v=>v.map(Math.round)));await shot('focus');assert.equal((await state()).pack.card,400);await tap('shutter');await wait(()=>app.state().photos.length>0);
    const first=(await state()).photos[0];
    assert.match(first.key,/^b\d+$/);assert(first.score>0&&first.score<=100);assert.equal(first.score,first.sharp+first.compose+first.size);
    fs.writeFileSync(path.join(out,'photo.jpg'),Buffer.from((await p.evaluate(()=>temp())).split(',')[1],'base64'));
    assert.equal((await state()).pack.card,399);assert.equal((await state()).pack.first,199);await shot('powerAfter');console.log('拍摄',first.name,first.body);
    await tap('recent');await wait(()=>app.state().preview);await tap('close');
    assert(!(await state()).panel);
    await tap('lower');
    const before=await state();
    await p.evaluate(()=>{
      const {scale,zones}=app.state();const zone=zones.find(z=>z.id==='stick');
      touch('Start',(zone.x+64)*scale,(zone.y+20)*scale);
      touch('Start',460,170,2);touch('Move',500,180,2);
    });
    await p.waitForTimeout(320);
    const moved=await p.evaluate(()=>{events.Hide();return app.state()});assert.notEqual(moved.z,before.z);assert.notEqual(moved.yaw,before.yaw);
    await p.waitForTimeout(240);assert.equal((await state()).clock,moved.clock);
    await p.evaluate(()=>events.Show());await p.waitForTimeout(200);assert.equal((await state()).z,moved.z);
    await tap('more');await tap('item3');
    await tap('jump');assert((await state()).jump>0);await wait(()=>!app.state().jump);
    const initial=await state();
    assert.equal(initial.quality,'high');assert(initial.insect!=null);assert.equal(initial.cue,null);
    await tap('loadout');await tap('macro');await wait(()=>app.state().cue?.close);await shot('fieldmacro');
    await p.evaluate(()=>{const {x,y}=app.state().cue;touch('Start',x,y);touch('End',x,y)});
    await wait(()=>app.state().mode==='macro');
    assert.equal((await state()).subject,initial.insect);
    await shot('macro');await tap('kit');await tap('item2');await tap('shutter');
    assert.match((await state()).photos[0].key,/^i\d+$/);
    await tap('fly');await wait(()=>app.state().flying);
    await p.evaluate(()=>{
      const {scale,zones}=app.state(),z=zones.find(t=>t.id==='shutter');
      touch('Start',(z.x+z.w/2)*scale,(z.y+z.h/2)*scale);
    });
    await wait(()=>app.state().photos.length===5);
    await p.evaluate(()=>events.TouchCancel());
    assert((await state()).photos.slice(0,3).every(p=>p.flying));
    await tap('loadout');await tap('long');assert.equal((await state()).mode,'field');
    assert.equal((await state()).z,initial.z);
    await tap('more');await tap('item5');await tap('close');assert((await state()).fps);
    await tap('more');await tap('item6');await tap('exitConfirm');assert.equal((await state()).mode,'home');
    await tap('album');await tap('item0');await wait(()=>app.state().preview);await tap('close');await tap('close');
    await tap('quality');
    for(const id of [7,0,1,2,3,5,6,4]){
      await tap('site'+(id===5?4:id));if(id===5)await tap('map5');
      if(id===7)await shot('riverhome');
      await tap('start');await tap('go');
      await wait(()=>app.state().mode==='field');await p.waitForTimeout(290);
      const s=await state();
      console.log('地图',id,s.mode,s.gs,s.visible.length);assert.equal(s.site,id);assert.equal(s.mode,'field');
      if(id===0)assert(s.gs);
      if(id===6){await tap('boat');await shot('captain');await tap('sail1');await p.waitForTimeout(300);assert((await state()).boat)}
      await shot('site'+id);
      if([7,2,3,4,5].includes(id)){
        assert(s.stations>=6);
        if(id===7)assert.deepEqual(s.soaring,[174,160]);
        await tap('stations');await shot('walk'+id);await tap('mapStops');await shot('plan'+id);await tap('item'+(id===7?1:Math.min(s.stations-1,7)));
        assert((await state()).x!==s.x||(await state()).z!==s.z,'station did not move the camera');
        await shot('station'+id);
        await tap('peers');await tap('preset1');await tap('done');assert.equal((await state()).ai,2);await tap('peers');await tap('preset0');await tap('done');
      }
      await tap('home');
    }
    // New module instance, same on-device storage.
    await p.evaluate(()=>events.Hide());
    await p.addScriptTag({content:source()});
    await wait(()=>app.state().zones.length>0);
    assert((await state()).guide[first.key]);
    assert.equal((await state()).photos.length,5);
    await tap('album');await tap('item4');await wait(()=>app.state().preview);
    await shot('restored');
    await tap('close');await tap('close');await tap('start');await tap('go');await wait(()=>app.state().mode==='field');
    await aimPerched();
    await wait(()=>app.state().lock!=null);await tap('auto');await wait(()=>app.state().photos.length===8);
    await p.waitForTimeout(420);assert.equal((await state()).photos.length,8);
    await tap('auto');
    await p.evaluate(()=>{
      const {scale,zones}=app.state(),z=zones.find(t=>t.id==='shutter');
      touch('Start',(z.x+z.w/2)*scale,(z.y+z.h/2)*scale);
    });
    await wait(()=>app.state().photos.length>=13);
    await p.evaluate(()=>events.TouchCancel());
    const stopped=(await state()).photos.length;
    await p.waitForTimeout(550);assert.equal((await state()).photos.length,stopped);
    await tap('lower');await tap('home');
    await tap('race');await tap('count3');await tap('go');await wait(()=>app.state().race);
    assert.equal((await state()).ai,5);await shot('race');await tap('home');assert(!(await state()).race);
    assert.equal(errors.length,0);
    console.log('通过，验证截图',out);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
