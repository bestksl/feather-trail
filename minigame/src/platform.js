// Local scope only. Leave the host, its globals and all other game clients alone.
const canvas=wx.createCanvas();
const makeCanvas=(width=1,height=1)=>{
  const c=wx.createOffscreenCanvas?wx.createOffscreenCanvas({type:'2d',width,height}):wx.createCanvas();
  c.width=width;c.height=height;
  return c;
};
const idle=()=>{};
if(!canvas.addEventListener)canvas.addEventListener=idle;
if(!canvas.removeEventListener)canvas.removeEventListener=idle;
if(!canvas.setAttribute)canvas.setAttribute=idle;
if(!canvas.style)canvas.style={};
const document={
  hidden:false,
  getElementById:id=>id==='scene'?canvas:null,
  createElement:()=>makeCanvas(),
  createElementNS:()=>makeCanvas()
};
const options={alpha:false,antialias:true,preserveDrawingBuffer:false};
let context2;
try{context2=canvas.getContext('webgl2',options)}catch{}
const gl=context2||canvas.getContext('webgl',options);
if(!gl)throw Error('当前设备无法创建 WebGL 画布，请更新微信后重试。');
const isGL2=!!context2&&typeof gl.texImage3D==='function';
const THREE=require('./three.js')(document,isGL2);
const display=new THREE.WebGLRenderer({canvas,context:gl,antialias:true});
const assets=require('./assets.js')(wx,config.files);
const makeAlbum=require('./storage.js');
const sharedCloud=require('./cloudsave.js');
const guestAlbum=makeAlbum(wx);
const cloudSave=require('./cloud.js')(wx,config.cloudSave,()=>{
  refreshCloudAlbum();
  if(mode==='home')refreshCloudKit();
  dirty=true;
});
let activeAlbum=guestAlbum, albumAccount=null;
function refreshCloudAlbum(){
  const scope=cloudSave.current()||null;
  if(scope!==albumAccount){
    activeAlbum=scope?makeAlbum(wx,36,scope):guestAlbum;
    albumAccount=scope;
  }
  if(typeof journal!=='undefined'){
    for(const key of Object.keys(journal))delete journal[key];
    for(const [key,n] of Object.entries(album.state.guide))if(key[0]==='b')journal[key.slice(1)]=n;
    for(const row of cloudSave.snapshot?.journal||[])journal[row.bird]=Math.max(1,journal[row.bird]||0);
  }
}
function photoLibrary(id){
  if(activeAlbum.state.photos.some(item=>item.id===id))return activeAlbum;
  if(cloudSave.ownsLegacy()&&guestAlbum.state.photos.some(item=>item.id===id))return guestAlbum;
  return null;
}
function syncAlbum(payload){
  if(!cloudSave.current())return;
  try{cloudSave.enqueue(payload);cloudSave.run(cloudSave.flush)}
  catch{toast('本机档已保存，未能加入同步队列')}
}
if(cloudSave.current()){
  albumAccount=cloudSave.current();
  activeAlbum=makeAlbum(wx,36,albumAccount);
}
const album={
  limit:36,
  get state(){
    const local=activeAlbum.state, remote=cloudSave.snapshot;
    if(!remote)return local;
    const guide={...local.guide};
    for(const [key,value] of Object.entries(remote.album?.guide||{}))guide[key]=Math.max(guide[key]||0,value);
    for(const {bird} of remote.journal||[])guide['b'+bird]=Math.max(1,guide['b'+bird]||0);
    const photos=sharedCloud.visiblePhotos(local.photos,remote);
    const remotePrefs=remote.preferences||{}, settings={...local.settings};
    if(remotePrefs.skin)settings.skin=remotePrefs.skin;
    if(remotePrefs.body&&remotePrefs.optic&&remotePrefs.sight){
      Object.assign(settings,{body:remotePrefs.body,lens:remotePrefs.optic,sight:remotePrefs.sight});
    }
    const pending=cloudSave.pendingPreferences();
    if(pending.skin)settings.skin=pending.skin;
    if(pending.body)Object.assign(settings,{body:pending.body,lens:pending.optic,sight:pending.sight});
    return {...local,settings,guide,photos};
  },
  ...Object.fromEntries(Object.entries(sharedCloud.sites).map(([key,flag])=>[key,{has(id){
    const remote=cloudSave.snapshot;
    return activeAlbum[key].has(id)||remote?.album?.[key]?.includes(id)||
      !!remote?.journal?.some(row=>row.bird===id&&(row.site&flag));
  }}])),
  file:id=>(photoLibrary(id)||activeAlbum).file(id),
  hasFile:id=>!!photoLibrary(id),
  settings(patch){
    activeAlbum.settings(patch);
    const data=sharedCloud.preferences(activeAlbum.state.settings), preferences={};
    if(patch.skin&&data.skin)preferences.skin=data.skin;
    if((patch.body||patch.lens||patch.sight)&&data.body)Object.assign(preferences,{body:data.body,optic:data.optic,sight:data.sight});
    if(Object.keys(preferences).length)syncAlbum({preferences});
  },
  record(meta,temp){
    const saved=activeAlbum.record(meta,temp,cloudSave.snapshot?.album?.guide);
    if(cloudSave.current()){
      const state=activeAlbum.state, slice={...state,photos:saved?state.photos.slice(0,1):[]};
      const data=sharedCloud.legacy(slice);
      delete data.preferences;
      syncAlbum(data);
    }
    return saved;
  },
  erase(id){
    activeAlbum.erase(id);
    syncAlbum({album:{deletedPhotos:[id]}});
  }
};
const window={XY_FILES:{af:config.af},XY_BOOT:{urls:{},path:assets.path},
  WebGL2RenderingContext:isGL2,addEventListener:idle,dispatchEvent:idle};
const viewport={};
let devicePixelRatio=1;
function measure(){
  const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();
  const w=info.windowWidth,h=info.windowHeight,safe=info.safeArea;
  const menu=wx.getMenuButtonBoundingClientRect?.();
  Object.assign(viewport,{w,h,left:Math.max(12,safe?.left||0),right:Math.min(w-12,safe?.right||w),
    top:Math.max(10,safe?.top||0),bottom:Math.min(h-10,safe?.bottom||h),capsule:menu?.bottom||48,menuLeft:menu?.left||w-110});
  devicePixelRatio=Math.min(info.pixelRatio||1,3);
}
measure();
const touchDisplay={matches:true};
const matchMedia=query=>({matches:query.includes('coarse')});
const location={protocol:'wx:'},performance={now:()=>Date.now()};
function Image(){return wx.createImage()}
const atob=require('./base64.js');
const SceneQuality={level:album.state.settings.quality==='low'?'low':'high',set(level){SceneQuality.level=level}};
const Atlas={season:album.state.settings.season??1};
const afterLift=()=>Promise.resolve();

