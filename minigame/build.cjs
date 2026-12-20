'use strict';
// Read-only projection of the game engine. No changes to web/, offline html or release scripts.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const sync=require('./sync.cjs'),baseline=sync.inspect();
const { Script } = require('node:vm');
const web = path.resolve(__dirname, '../web');
const dest = path.resolve(__dirname, '../dist/wechat');
const src = name => fs.readFileSync(path.join(__dirname,'src',name+'.js'),'utf8');
const read = name => fs.readFileSync(path.join(web,name+'.js'),'utf8');
const appid = process.env.WX_APPID || 'touristappid';
const endpoint = process.env.WX_ROOM || '';
const cloud = endpoint || !process.env.WX_CLOUD_ENV || process.env.WX_CLOUD_SERVICE==='off' ? null : {
  service:process.env.WX_CLOUD_SERVICE||'feather-room',env:process.env.WX_CLOUD_ENV||''
};
if(cloud&&(!/^[a-z][a-z0-9-]{0,47}$/.test(cloud.service)||!/^[-a-z0-9_]*$/i.test(cloud.env)))throw Error('微信云托管配置格式不正确');
if (appid !== 'touristappid' && !/^wx[a-f0-9]{16}$/.test(appid)) throw Error('WX_APPID 格式错误');
if (endpoint && !/^wss:\/\/[a-z0-9.-]+(:\d+)?\/[a-z0-9/_-]+$/i.test(endpoint)) throw Error('WX_ROOM 需要合法的 wss 地址');
const budget = 3900000;
const main = ['catalog','wildlife','hearing','equipment','rig','recordings','grove','gaussian','green',
  'woodland','lakebench','laketrees','lake','ridge','shushan','laoshan','chaohuboat','trail','lowlands','heng',
  'canopy','habitat','soaring','flight','occlusion','cadence','world','encounters','wardrobe','peerbody','peerphoto','endurance',
  'aiflock','power','vehiclemodel','handling','handheld','gyro','insects','microflora','macrodata','microflight','microtrack','insectsites','insectmotion','macroscene','fieldinsects'];
// Guard integration points against silent upstream changes.
function adapt(code, from, to) {
  if (code.split(from).length !== 2) throw Error('引擎接口已变化，请核对微信适配 ' + from);
  return code.replace(from, () => to);
}
// Keep the same place names, copy, art, card order and local race logic as web.
function segment(code,start,end){
  const a=code.indexOf(start),b=code.indexOf(end,a);
  if(a<0||b<a)throw Error('微信共享接口已变化 '+start);
  return code.slice(a,b);
}
function atlas(){
  const atlas=read('atlas');
  const data=segment(read('atlas'),'  const data=[','  const seasons=');
  return 'const places=(()=>{'+data+
    segment(atlas,'  const cover=(i,season)', '  function description(i)')+
    'function banner(i,draft){const fields={featureBird:{},aboutSite:{}},el=k=>fields[k];'+
    segment(atlas,"    el('featureBird').textContent=", '  function follow(id)').replace('      return;', '      return fields;').replace(/}\s*$/, 'return fields;}')+
    'return {data,ids,cover,banner}})();\n'+
    segment(read('game'),'const belongsHere=', 'const count=');
}
function race(){
  const code=read('birdrace');
  return [
    'const BirdRace=window.BirdRace=(()=>{',
    segment(code,'  let phase=', '  const who='),
    '  const who=team=>ai.filter(p=>p.team===team);',
    segment(code,'  const time=', '  function display()'),
    '  function display(){dirty=true}',
    segment(code,'  function start(duration)', '  function setup()')
      .replace('    if(!who(1).length)PeerDemo.addOpponents();','')
      .replace('PeerDemo.poses()', 'ai')
      .replace('hideTips();dialog.close();',''),
    '  return {start,tick,shot,seen,observe,get running(){return phase==="running"},',
    '    get status(){return phase==="idle"?"":"蓝 "+teams[0].size+"   红 "+teams[1].size+"   "+(phase==="running"?time(left):outcome())},',
    '    get number(){return number},get race(){return phase==="idle"?null:{phase,seconds,remaining:left,teams:teams.map(t=>Array.from(t.values()))}},',
    '    reset(){phase="idle";clear()}};',
    '})();'
  ].join('\n');
}
function canvasChart(code){
  return code.replaceAll('g.ellipse(', 'canvasEllipse(g,')
    .replaceAll('g.setLineDash(', 'g.setLineDash?.(')
    .replaceAll('g.strokeText(', 'g.strokeText?.(')
    .replace('g.createRadialGradient(138,-12,10,145,-20,690)',
      'g.createRadialGradient?.(138,-12,10,145,-20,690)||g.createLinearGradient(0,0,720,720)');
}
function fieldMap(){
  const code=read('fieldmap'),tags=read('nametags');
  const layers=[
    'const size=720;',
    segment(code,'  let layer=', '  function paint(cam,force)'),
    '  function region(){const stations=stops(cam.place);',
    segment(code,'    const dist=s=>', '    if(force||lastZone'),
    '    return name;\n  }',
    segment(code,'  function open(cam,target,move)', '    panel(title,'),
    '    return {where,clue,stations};\n  }',
    '  function nearest(x,y){ const stations=stops(cam.place);',
    segment(code,'      let stop=-1,closest=51;', '      if(stop>=0)'),
    '    return stop;\n  }',
    segment(code,'    const levels=', '    let level='),
    '  const LiveTags=(()=>{const '+segment(tags,'overlap=(a,b)', ';')+';',
    segment(tags,'  function map(g,players,px,pz)', '  return {frame,map,hide}'),
    '    return {map};})();',
    segment(read('peers'),'  function map(g,px,pz,big)', '  function equipment(')
      .replace("    if(!active||quality==='off')return;", "    const live=!!LiveRoom.self,people=live?LiveRoom.peers:ai;"),
    '  window.PeerDemo.map=map;Object.defineProperty(window.PeerDemo,"nearby",{get:()=>!!(LiveRoom.peers.length||ai.length)});'
  ].join('\n');
  return adapt(src('fieldmap'),'// Shared charts',canvasChart(layers));
}
function ferry(){
  const d=read('ferry');
  const parts=[
    segment(d,'  const docks=', 'let service='),
    segment(d,'  const near=', '  function create(scene,images)'),
    segment(d,'  function step(dt)', '    const left=v.done?'),
    '    World.project();return 0;\n  }',
    segment(d,'  const trips=', '  function paint(force=false)'),
    segment(d,'  function overview(canvas)', '  return {visit,create')
  ].join('\n');
  return adapt(src('ferry'),'// Shared navigation',canvasChart(parts));
}
function driving(){
  const d=read('driving');
  const shared=[
    segment(d,'  const kinds=', '  function previews('),
    segment(d,'  function previews(', '  // A personal e-bike')
      .replace('renderer.setDrawingBufferSize(390,226,1);','')
      .replace('renderer.setDrawingBufferSize(old.x,old.y,ratio)','')
      .replace("renderer.render(scene,lens);","const thumb=makeCanvas(390,226);previewOutfit(renderer,scene,lens,thumb.getContext('2d'),390,226);")
      .replace("renderer.domElement.toDataURL('image/jpeg',.91)","thumb"),
    segment(d,'  let parked=null', "  const ride=by("),
    segment(d,'  function nearbyBike()', '  ride.onclick='),
    segment(d,'  function rideBike()', '  function menu()'),
    segment(d,'  function dismount(', '  function visit('),
    segment(d,'  function pan(dx,dy)', '  function brake()'),
    segment(d,'  function toPeak()', '    const count=LiveRoom.self?')+'    World.project();return distance;\n  }',
    segment(d,'  function dispose()', '  function portrait()'),segment(d,'  function stageCar(', '  function key(')
  ].join('\n').replaceAll('PeerDemo.skin','getSettings().skin||Wardrobe.skins[0].id')
    .replace("*(keys.has('slow')?.38:1)",'').replace('ride.hidden=true;','')
    .replace("toast('已到蜀山之巅 · 点合影，或下车找猛禽',3900)","toast('已到蜀山之巅 · 下车找猛禽',3900)")
    .replace('    const near=showBike&&nearbyBike();','').replace('    if(ride.hidden===near)ride.hidden=!near;','');
  return adapt(src('drive'),'// Shared driving',shared);
}
// Share the exact scoring, flight tracking, focus delay and camera movement
// with the phone build. Replace browser feedback with native canvas state.
function observation(){
  const game=read('game'),guide=read('guide');
  const rules=[
    'const Guide=(()=>{',segment(guide,'  const rarity=', '  const sizeLabel='),
    'return {clue,localHint,tier,seasonText};})();',
    segment(game,'const sectors=', 'function showCall('),
    segment(game,'function lakeClue(', 'async function locationChange('),
    'const {lakeRecords,mountainRecords,islandRecords}=album;',
    segment(game,'const recorded=', 'const belongsHere=')
  ].join('\n');
  return adapt(adapt(src('observation'),'// Shared guide and listening rules',rules),
    '// Shared directional clue',segment(game,'  const dir=sectors[(Math.round(az*4/Math.PI)+8)%8];\n  const tip=', '  const message=direction'));
}
function sound(){
  const source=read('sound');
  const core=segment(source,'  let ctx, white,','  function unlock()')+
    segment(source,'  function voice(', '  function shutter()');
  const adapted=adapt(adapt(core,'ctx.resume().catch','ctx.resume()?.catch?.'), 'ctx.suspend().catch','ctx.suspend()?.catch?.');
  const events=adapt(segment(read('game'),'function environmentalSound(', '  else if(ready&&!dialog.open)'), 'audio.takeoff(', 'BirdSound.takeoff(');
  return adapt(src('sound'),'// Shared sound engine',adapted)+'\n'+events+
    '  else if(ready&&!panel&&ambient)hear(id,true,"",loudness*.35);\n}\n';
}
function photography(){
  const game=read('game'),pursuit=read('pursuit'),scout=read('scouting');
  return [
    segment(pursuit,'const Pursuit=', '  // A held shutter')
      .replace(segment(pursuit,"    camera.classList.toggle('pursuit'",'    if(!active)'),"    dirty=true;\n")
      .replace('    lens();',''),
    '  return {observe,reset,choose,step,frame,status,get lost(){return clock<lostUntil},get flying(){return flying},get slip(){return slip}};})();',
    segment(game,'function distance(b)', 'const reticleBox='),
    'let focusTime=0,progress=0,panDistance=0,moveRate=0,pendingShutter=null;',
    'function clearFocus(){pendingShutter=focus=lock=acquire=null;focusTime=progress=0}',
    segment(game,'function track(dt)', '  const locked=lock!=null;')
      .replace('function track(dt)', 'function focusTick(dt)')
      .replace("  const el=$('reticle'), meter=$('focusMeter');",'')
      .replace('audio.focus()','dirty=true'),
    '  focus=lock!=null?eyeXY(subject):null;\n}',
    segment(game,'function evaluateShot(', 'function dismissReceipt()'),
    segment(game,'function nudge(dx,dy)', 'let blockedAt='),
    segment(scout,'  function sight()', '  function scan()').replace('function sight()', 'function scopeBird()')
  ].join('\n');
}
function optics(){
  const finder=read('finder'),kit=read('kit'),swap=read('kitswap');
  return [
    segment(finder,'  const styles=', '  const icon='),
    adapt(src('optics'),'// Shared swap timing',segment(swap,'  const down=', '  let current=')),
    'function finderZoom(){const mode=sightMode,field=teleKit;',
    segment(kit,'  const view=', '  let iris='),'return view()}'
  ].join('\n');
}
function liftLogic(){
  const web=read('game');
  return segment(web,'const iso=()=>{','\n};').replace('Pursuit.flying','flightSubject()')+'\n};\n'+segment(web,'function travelTo(mm,yaw,pitch)',"  camera.classList.toggle('lifting'")
    .replace('reduced.matches||KitSwap.busy','reduced.matches')+
    '  if(t>=1){travel=null;cam.mm=hold?CameraKit.view():World.wide;World.project()}\n}\n';
}
function shared(name) {
  let code=read(name);
  if(name==='power'){
    // The pack lives for this outing, shared between both cameras.
    code=adapt(code,segment(code,'  function persist()', '  function canShoot()'),
      '  function persist(){}\n  function init(){}\n  function paint(){dirty=true;if(!left())autoFocusOff()}\n');
    code=adapt(code,'changing||dialog.open','changing||panel||!ready');
    code=adapt(code,'get bars(){return bars()}','get changing(){return changing},get bars(){return bars()}');
  }
  if(name==='gyro'){
    // Use the same optical axis, heading unwrap, filtering and clutch as Web.
    // Send radian deltas directly into the web gain/filter, without the
    // Euler projection or its vertical singularity on a level handset.
    const movement=segment(code,'      dx+=delta;', '    }\n    prior={yaw,pitch,at:now};');
    code=adapt(code,movement,'      accumulate(delta,y,now);\n');
    code=adapt(code,'  function sample({alpha,beta,gamma}){',`
  function accumulate(delta,y,now){
${movement}
  }
  function rate(x,y){
    if(clutched||document.hidden||!Number.isFinite(x)||!Number.isFinite(y))return;
    const now=performance.now();
    if(prior)accumulate(Math.abs(x)<36*rad?x:0,y,now);
    prior={at:now};
    active=true;pending=false;
  }
  function sample({alpha,beta,gamma}){`);
    code=adapt(code,segment(code,'  function visibility()', '})();'),
      '  return {reset,read,clutch,sample,rate,get active(){return active},arm(){active=clutched=false;reset();pending=true;notify=idle}};\n');
  }
  if(name==='handheld'){
    code=adapt(code,"      $('carried').classList.add('depth');",'');
    code=adapt(code,segment(code,'    const svg=$(', '    reflex=new T.Mesh'),       "    const map=new T.Texture();map.colorSpace=T.SRGBColorSpace;assets.image('reflex.png').then(image=>{map.image=image;map.needsUpdate=true}).catch(idle);\n");
    code=adapt(code,segment(code,'  function mount(body,optic,mode,install)', '  function paint('),src('mount')+'\n');
    code=code.replaceAll('img.naturalWidth','img.width').replaceAll('img.naturalHeight','img.height');
  }
  if(name==='endurance'){
    code=adapt(code,segment(code,'  let round=null','  function canAim()'),`
  let round=null,kit=null,active=null,focusFactor=1,blur=0,savedAt=0,lastFrame=0;
  function match(){
    const r=LiveRoom.self?LiveRoom.race:BirdRace.race;
    return r?.phase==='running'&&r.seconds===600?(r.match||BirdRace.number):null;
  }
  function reset(){active=round=null;blur=lastFrame=0;focusFactor=1}
  function sync(){
    const key=match();
    if(!key){reset();return false}
    if(key!==active){
      active=key;round=fresh();
      kit=profile(CameraKit.body,CameraKit.optic);
    }
    return true;
  }
  function lower(){setAim(false)}
  function paint(){}
  function save(){}
`);
    code=adapt(code,'return {profile,brief,','return {reset,get energy(){return round?.strength},profile,brief,');
  }
  if(name==='wardrobe'){
    code=adapt(code,segment(code,'    const renderer=new T.WebGLRenderer','    return {scene,camera,renderer,body};'),'    const renderer=display;\n');
    code=adapt(code,segment(code,'    renderer.dispose();','  }\n  function create()'),'');
    code=adapt(code,segment(code,'      if(renderer.domElement.width','      camera.aspect='),'');
    code=adapt(code,segment(code,'      const gear=typeof PeerDemo','      body.update('),'      const equipment=gear();\n');
    code=adapt(code,'...gear}', '...equipment}');
    code=adapt(code,segment(code,'      renderer.render(scene,camera);','      clearTimeout(timer);'),
       '      previewOutfit(renderer,scene,camera,ctx,width,height);\n');
  }
  if(name==='peerphoto'){
    code=code.slice(0,code.indexOf('  function open(all,'))+'  return {render};\n})();';
    code=adapt(code,"renderer.domElement.toDataURL('image/jpeg',.96)","canvas.toTempFilePathSync({fileType:'jpg',quality:.96})");
  }
  if(name==='world'||name==='macroscene'){
    // The camera and macro passes must return to the paused menu's backdrop.
    code=adapt(code,'renderer.setRenderTarget(target);','const previousTarget=renderer.getRenderTarget();renderer.setRenderTarget(target);');
    code=adapt(code,'finally{renderer.setRenderTarget(null)}','finally{renderer.setRenderTarget(previousTarget)}');
  }
  if(name==='world'){
    code=adapt(code,segment(code,'  async function snapshot()', '  // Excluded from exposure'),
      "  function snapshot(){return canvas.toTempFilePathSync({fileType:'jpg',quality:.955})}\n");
    code=adapt(code,'function preload(keys,priority=\'auto\'){',
      'async function preload(keys,priority="auto"){ await assets.ready(keys.map(file));');
    // Clear stalled image promises as well as failed subpackage requests.
    code=adapt(code,'      images[k]=im;\n      return im.ready;',
      `      images[k]=im;
      const pending=im.ready;
      im.ready=new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('图片加载超时，请重试')),20000);
        pending.then(resolve,reject).finally(()=>clearTimeout(timer));
      }).catch(e=>{
        if(images[k]===im)delete images[k];
        im.onload=im.onerror=im.cancel=null;
        throw e;
      });
      return im.ready;`);
    code=adapt(code,'cam.w=canvas.clientWidth;cam.h=canvas.clientHeight;', 'cam.w=viewport.w;cam.h=viewport.h;');
    code=adapt(code,'get field(){return {scene,renderer,camera,prepare}}','portraitImage:id=>images[id],get field(){return {scene,renderer,camera,prepare}}');
    code=adapt(code,'renderer=new T.WebGLRenderer({canvas,context,antialias:true});','renderer=display;');
    code=adapt(code,'const context=canvas.getContext(\'webgl2\',{antialias:true,alpha:false,preserveDrawingBuffer:false})||\n      canvas.getContext(\'webgl\',{antialias:true,alpha:false,preserveDrawingBuffer:false});','const context=gl;');
  }
  if(name==='encounters')code=adapt(code,'items.at(-1)','items[items.length-1]');
  if(name==='insects'){
    code=adapt(code,segment(code,'      const p=new Path2D(d);','    function oval('),`      traceWing(c,d);
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
    }
`);
    for(const args of ['rim,grad','front,grad','edge,gloss,vein,1.16']){
      code=adapt(code,'c.clip(path('+args+'));','path('+args+');c.clip();');
    }
  }
  if(name==='fieldinsects'){
    // Keep the exact habitats, field scale, movement and focus calculations.
    // Substitute only browser HUD interactions with native canvas hooks.
    const native=src('insecthud').split('// Search controls');
    for(const [i,from,to] of [[0,'  let cue;', '  function fieldAppearance'],[1,'  function search(on)', '  function clear()']]){
      const a=code.indexOf(from),b=code.indexOf(to,a);
      if(a<0||b<a||!native[i])throw Error('微距交互接口已变化');
      code=adapt(code,code.slice(a,b),native[i]);
    }
    code=adapt(code,'get searching()', 'get cue(){return cue},get searching()');
  }
  if(name==='macroscene'){
    code=adapt(code,"const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});","const renderer=display;");
    code=adapt(code,'renderer.dispose();renderer.forceContextLoss();','// The display belongs to the game.');
  }
  if(name==='woodland'||name==='world')code=code.replaceAll('?.naturalWidth','?.width');
  code=code.replace(/\b(g|ctx|rings|c)\.ellipse\(/g,'canvasEllipse($1,');
  return '\n// web/'+name+'.js\n'+code;
}
const smallCovers=new Set(['marsh.webp','shushan.webp','orchard.webp','night.webp','hengpaitou.webp']);
async function encode(name) {
  const file=path.join(web,'assets',name);
  if(!name.endsWith('.webp')){
    return {filename:name.replace(/\.gs$/,'.bin'),data:fs.readFileSync(file)};
  }
  // WeChat CI silently omits WebP. Retain the web keys, but point each at
  // an actual PNG (alpha cutouts) or JPEG (opaque scene) in the package.
  const image=sharp(file);
  const {hasAlpha}=await image.metadata();
  const bird=/^\d+\./.test(name);
  const foliage=/^(blossom|bough|leaves-small)\./.test(name);
  const edge=bird?(parseInt(name,10)<30?448:248):!hasAlpha?1600:foliage?740:400;
  const limit=smallCovers.has(name)?1280:edge;
  image.resize({width:limit,height:limit,fit:'inside',withoutEnlargement:true});
  const data=await (hasAlpha
    ?image.png({palette:true,colours:128,dither:.1,effort:4,compressionLevel:9})
    :image.jpeg({quality:78,mozjpeg:true})).toBuffer();
  return {filename:name.replace(/\.webp$/,hasAlpha?'.png':'.jpg'),data};
}
async function build(){
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  const dir=fs.mkdtempSync(path.join(path.dirname(dest),'.wx-build-'));
  const files={}, groups=[], sizes={main:0};
  function emit(name, data) {
    const group=name.includes('/')?name.split('/')[0]:'main';
    sizes[group]=(sizes[group]||0)+Buffer.byteLength(data);
    const target=path.join(dir,name);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.writeFileSync(target,data);
  }
  const icons=Object.fromEntries([...read('icons').matchAll(/(\w+):'([Mm][^']+)'/g)].map(m=>[m[1],m[2]]));
  icons.settings='M9 2h6l.5 3 2 1 3-1 2 5-2.5 2 0 1 2.5 2-2 5-3-1-2 1-.5 2H9l-.5-2-2-1-3 1-2-5 2.5-2v-1L1.5 10l2-5 3 1 2-1Z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0';
  const names=fs.readdirSync(path.join(web,'assets')).filter(x=>/\.(webp|m4a|gs)$/.test(x));
  const omit=/^(?:grove3|flight\d+|woods|moss|leaves|soil|trunk)\.(webp|gs)$/;
  const type=n=>n.startsWith('call')?'sounds':n.endsWith('.gs')?'forest':/^\d/.test(n)?'birds':'land';
  const menu=/^(menu\w+|shushan|night|autumn|hengpaitou|laoshan|marsh|orchard|woods-small)\.webp$/;
  const list=names.filter(x=>!omit.test(x)).sort((a,b)=>type(a).localeCompare(type(b))||parseInt(a)-parseInt(b)||a.localeCompare(b,'en',{numeric:true}));
  let pack='';
  try{
    const glyphs=['gyro','book','audio','silent','help','settings','swap','pin','camera','image','waves','next','down','drag','focus','wing','butterfly'];
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+glyphs.length*48+'" height="144" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+
      ['#fffdf2','#ffdf89','#102e25'].map((color,j)=>glyphs.map((key,i)=>{
        if(!icons[key])throw Error(key);
        return '<path transform="translate('+i*48+' '+j*48+') scale(2)" stroke="'+color+'" d="'+icons[key]+'"/>';
      }).join('')).join('')+'</svg>';
    emit(files['symbols.png']='symbols.png',await sharp(Buffer.from(svg)).png({palette:true}).toBuffer());
    const sight=segment(read('finder'),'<svg class="fvSight"', '</svg>'+String.fromCharCode(96))+'</svg>';
    emit(files['reflex.png']='reflex.png',await sharp(Buffer.from(sight)).resize(512,512).png({palette:true,colours:192}).toBuffer());
    emit(files['eyecup.png']='eyecup.png',fs.readFileSync(path.join(__dirname,'src/eyecup.png')));
    for(let i=0;i<list.length;i+=6){
      const batch=list.slice(i,i+6);
      const buffers=await Promise.all(batch.map(encode));
      for(const [j,name] of batch.entries()){
        const {filename,data}=buffers[j],kind=type(name);
        let prefix='';
        if(!menu.test(name)){
          if(!pack.startsWith(kind)||sizes[pack]+data.length>budget){
            pack=kind+(groups.length+1);
            groups.push({name:pack,root:pack+'/'});
            emit(pack+'/game.js',"'use strict';\n");
          }
          prefix=pack+'/';
        }
        files[name]=prefix+filename;
        emit(files[name],data);
      }
    }
    const {af}=JSON.parse(read('files').split('window.XY_FILES=')[1].split(';')[0]);
    const three=adapt(read('three'),'"undefined"!=typeof WebGL2RenderingContext&&"WebGL2RenderingContext"===t.constructor.name','isGL2');
    emit('three.js',"module.exports=function(document,isGL2){const exports={};\n"+three+'\nreturn exports;};\n');
    for(const file of ['storage','assets','room','base64'])emit(file+'.js',src(file));
    const field=["'use strict';\nmodule.exports=function create(wx,config){",src('platform'),src('paths'),
      ...main.map(shared),ferry(),src('field'),src('update'),sound(),segment(read('peers'),'  function inFrame(', '  // Only test occlusion'),driving(),liftLogic(),atlas(),race(),photography(),fieldMap(),observation(),src('ui'),optics(),src('controls'),src('atlas'),src('menus'),src('sensors'),src('input'),src('loop'),'};'].join('\n');
    if(/\bPath2D\b/.test(field))throw Error('微信小游戏不能依赖 Path2D');
    new Script(field,{filename:'field.js'});
    emit('cloudsave.js',read('cloudsave'));
    emit('cloud.js',src('cloud'));
    emit('field.js',field);
    emit('data.js','module.exports='+JSON.stringify({files,af,endpoint,cloud,cloudSave:process.env.WX_CLOUD_SAVE==='1'?cloud:null,glyphs,version:require('./package.json').version})+';');
    emit('game.js',src('game'));
    emit('game.json',JSON.stringify({deviceOrientation:'landscape',subpackages:groups,showStatusBar:false},null,2));
    const total=Object.values(sizes).reduce((sum,n)=>sum+n,0);
    console.log('微信包体（字节）',sizes,{total});
    if(Math.max(...Object.values(sizes))>budget||total>29_900_000)throw Error('超过项目的微信分包预算');
    emit('project.config.json',JSON.stringify({
      appid,projectname:'feather-trail',compileType:'game',setting:{es6:true,minified:true,urlCheck:true}
    },null,2));
    // Preserve DevTools private settings, never clean an unrelated directory.
    if(fs.existsSync(dest)){
      const cfg=JSON.parse(fs.readFileSync(path.join(dest,'project.config.json')));
      if(cfg.projectname!=='feather-trail'||cfg.compileType!=='game')throw Error('已有其他工程，已停止');
      const priv='project.private.config.json';
      if(fs.existsSync(path.join(dest,priv)))fs.copyFileSync(path.join(dest,priv),path.join(dir,priv));
      fs.renameSync(dest,dir+'.old');
    }
    try{fs.renameSync(dir,dest)}catch(e){
      if(fs.existsSync(dir+'.old'))fs.renameSync(dir+'.old',dest);
      throw e;
    }
    fs.rmSync(dir+'.old',{recursive:true,force:true});
    sync.record(baseline);
    console.log('微信开发者工具导入',dest,appid==='touristappid'?'(游客模式)':'(已设置 AppID)');
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
build().catch(e=>{console.error(e);process.exitCode=1});
