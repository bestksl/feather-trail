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
const album=require('./storage.js')(wx);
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

