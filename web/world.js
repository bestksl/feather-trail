// Use the same perspective camera for drawing, AF hit testing and photographs.
const World = (() => {
  const habitats = [
    ['林荫步道','林间晨光','woods','1/1600',400],
    ['春樱花径','午后','orchard','1/1250',320],
    ['牛角大圩','黄昏','marsh','1/1000',640],
    ['金秋湖畔','落日时分','autumn','1/1250',500],
    ['大蜀山','晨光','shushan','1/1250',640],
    ['大蜀山夜观','月下','night','1/250',3200]
  ];
  // Album IDs 0–8 are stable. Each atlas holds three birds from one site.
  const birds = [
    ["普通翠鸟","找亮蓝色的背影，常从枯枝低飞到苔石上。",0.5609,0.8731],
    ["白鹡鸰","看细长的黑白尾羽，留意苔石和横枝。",0.6833,0.917],
    ["北红尾鸲","找橘红色的腹部和白色翼斑，别漏了两侧的岩石。",0.3851,0.9115],
    ["暗绿绣眼鸟","在花间找一圈白色眼线，留意细枝之间的短飞。",0.5938,0.8815],
    ["树麻雀","褐色羽毛和树皮很像，留意树枝分叉的地方。",0.3447,0.8533],
    ["红嘴蓝鹊","长尾巴很显眼，从一根花枝飞向另一根时容易发现。",0.7145,0.5337],
    ["小白鹭","留意水面的横木和岸边岩石，找黑嘴、黄脚的白色身影。",0.5839,0.9175],
    ["鸳鸯","在水面找一对橙色的小帆，沿着波纹找。",0.504,0.9401],
    ["绿头鸭","留意水中墨绿色的脑袋，偶尔会掠过水面。",0.4881,0.9367],
    ["戴胜","沿路看低处的岩石和树桩，留意黑白横纹和扇形羽冠。",0.5466,0.9286],
    ["远东山雀","抬头看枝梢，黑色头顶下有一对白脸颊。",0.6314,0.9297],
    ["大斑啄木鸟","听连续的敲击声，在树干附近找黑白羽毛和一抹红色。",0.638,0.8059],
    ["红耳鹎","在花枝之间找高高的黑色羽冠，眼睛后面有一块红斑。",0.6299,0.9217],
    ["白头鹎","从侧面看后脑的白色羽毛，橄榄绿的背部很容易融入树叶。",0.6376,0.896],
    ["红嘴相思鸟","在花丛中找一抹鲜红的小嘴，飞过时翅膀上有黄红色条纹。",0.6386,0.9249],
    ["苍鹭","沿浅滩看横木和石头，留意高挑的灰色身影和黄色长嘴。",0.4698,0.9465],
    ["黑翅长脚鹬","在水岸找黑白相间的翅膀，细长的红腿很显眼。",0.4953,0.9537],
    ["白琵鹭","留意浅滩上的白色大鸟，举镜后看黑色长嘴的末端，像一把扁勺。",0.4492,0.9519],
    ["仙八色鸫","环山路旁有覆苔的倒木。放低镜头，找绿背下那一抹红色。",0.4654,0.9629],
    ["银喉长尾山雀","看环山路两侧伸出来的细枝，留意白脸和比身体还长的尾羽。",0.7513,0.7223],
    ["灰翅鸫","沿火山瀑岩坡扫过苔石。雄鸟全身暗黑，翅上有银灰色羽斑。",0.6889,0.9198],
    ["黑枕黄鹂","在环山路的高枝间找一片金黄，黑色眼纹一直连到后颈。",0.5986,0.9144],
    ["乌鸫","在火山瀑附近的岩石上找一只嘴巴橙黄的黑鸟。",0.6428,0.9381],
    ["灰喜鹊","看路边的树杈，辨认黑头、蓝灰色翅膀和长尾。",0.7214,0.7646],
    ["东方白鹳","沿浅水找高大的白色身影，留意黑色长嘴与红腿。",0.4586,0.9669],
    ["反嘴鹬","在浅水里找黑白相间的小鸟，细长的嘴尖向上翘。",0.3696,0.9574],
    ["普通鸬鹚","沿水道察看突出的木桩，暗色羽毛衬出嘴基的一抹黄。",0.599,0.9712],
    ["领角鸮","沿环山路听低沉的短鸣。在横枝上找一对竖起的耳羽。",0.5954,0.9216],
    ["斑头鸺鹠","火山瀑的斜坡旁有几根横枝，仔细找圆头和浅色横斑。",0.5855,0.9224],
    ["夜鹭","去蜀峰湾栈道，沿木栏和岸边的石头寻找黑冠与白颊。",0.4448,0.9367]
  ].map(([name,clue,fx,fy],id)=>{
    const atlas=Math.floor(id/3);
    return {id,name,clue,fx,fy,atlas,place:Wildlife.residents.findIndex(ids=>ids.includes(id))};
  });
  // Source rectangles followed by eye coordinates. Align the bodies, not
  // the centres of the changing wing silhouettes, while cycling the wings.
  const frames=[
    [[26,25,389,299,300,217],[428,172,407,160,718,210],[846,175,402,259,1125,217]],
    [[11,425,395,302,343,621],[416,581,411,149,766,618],[831,579,413,269,1182,617]],
    [[10,818,395,315,331,1024],[417,975,400,172,747,1021],[831,975,412,277,1166,1026]],
    [[33,43,368,278,331,222],[444,180,368,130,744,220],[849,177,382,243,1160,220]],
    [[34,431,366,291,348,611],[437,570,370,142,754,613],[842,567,380,275,1168,613]],
    [[8,833,397,304,348,1026],[409,984,411,136,763,1019],[832,987,412,251,1189,1021]],
    [[12,28,408,306,326,252],[427,180,404,155,740,250],[840,208,407,244,1156,250]],
    [[16,429,394,322,345,648],[426,604,394,148,758,647],[844,607,394,263,1172,648]],
    [[8,835,405,308,342,1040],[423,1010,408,137,756,1040],[842,1010,407,244,1178,1040]],
    [[0,0,424,313,307,179],[424,0,424,217,731,51],[848,0,424,292,1155,44]],
    [[0,313,395,297,322,487],[395,313,395,185,717,349],[790,313,395,258,1112,349]],
    [[0,610,418,298,335,779],[418,610,418,185,753,640],[836,610,418,264,1171,641]],
    [[0,0,412,297,340,184],[412,0,412,211,752,75],[824,0,412,302,1164,71]],
    [[0,302,419,298,349,476],[419,302,419,173,768,336],[838,302,419,273,1187,335]],
    [[0,600,415,289,333,762],[415,600,415,181,748,635],[830,600,415,281,1163,634]],
    [[0,0,418,292,311,227],[418,0,418,125,729,60],[836,0,418,231,1147,32]],
    [[0,292,406,302,320,523],[406,292,406,133,726,353],[812,292,406,218,1132,311]],
    [[0,594,407,289,304,818],[407,594,407,127,711,657],[814,594,407,225,1118,628]],
    [[0,0,421,302,283,199],[421,0,421,179,704,34],[842,0,421,271,1125,33]],
    [[0,302,433,284,328,492],[433,302,433,165,761,342],[866,302,433,249,1194,343]],
    [[0,586,427,310,323,787],[427,586,427,168,750,612],[854,586,427,265,1177,614]],
    [[0,0,413,275,315,182],[413,0,413,182,728,27],[826,0,413,253,1141,27]],
    [[0,275,417,288,314,452],[417,275,417,179,731,301],[834,275,417,270,1148,305]],
    [[0,563,430,317,335,736],[430,563,430,159,765,587],[860,563,430,255,1195,589]],
    [[0,0,410,312,331,231],[410,0,410,164,741,93],[820,0,410,208,1151,35]],
    [[0,312,411,295,317,536],[411,312,411,145,728,388],[822,312,411,208,1139,349]],
    [[0,607,413,307,351,834],[413,607,413,139,764,668],[826,607,413,207,1177,636]],
    [[0,0,417,309,296,212],[417,0,417,162,713,64],[834,0,417,283,1130,66]],
    [[0,309,440,321,309,517],[440,309,440,155,749,355],[880,309,440,268,1189,356]],
    [[0,630,436,327,312,852],[436,630,436,146,748,671],[872,630,436,260,1184,675]],
    [[0,0,424,330,321,252],[424,0,424,140,745,80],[848,0,424,279,1169,32]],
    [[0,330,428,306,316,545],[428,330,428,88,744,361],[856,330,428,253,1172,354]],
    [[0,636,444,306,312,862],[444,636,444,94,756,668],[888,636,444,284,1200,666]]
  ];
  const flightWidth=[1.22,1.09,1.22,1.20,1.19,1.16,1.56,1.18,1.17,
    1.41,1.32,1.56,1.34,1.32,1.24,1.63,1.52,1.52,
    1.30,1.12,1.20,1.22,1.20,1.14,1.76,1.52,1.60,1.57,1.50,1.58, 1.28,1.28,1.67];
  // Normalized anchors from art/rest-frames.json.
  const eyes=[[0.4451,0.145],[0.82,0.1055],[0.2702,0.1313],[0.7462,0.1615],[0.2143,0.1551],[0.8299,0.0633],[0.3339,0.0541],[0.8493,0.2005],[0.2286,0.1319],[0.6688,0.2143],[0.8214,0.1374],[0.7078,0.0922],[0.7979,0.2462],[0.8056,0.1471],[0.7921,0.1553],[0.6778,0.0765],[0.7297,0.0638],[0.7411,0.0777],
    [0.6924,0.1086],[0.8842,0.161],[0.8076,0.0787],[0.7859,0.0872],[0.8242,0.0739],[0.8218,0.086],[0.6835,0.0466],[0.7164,0.0675],[0.8003,0.0472],[0.7173,0.2231],[0.7484,0.1593],[0.7216,0.1171]];
  const file = key => {
    if(key==='woods'&&matchMedia('(pointer:coarse)').matches)key='woods2';
    return window.XUNYU_ASSETS?.[key] || window.XY_BOOT?.urls[key] ||
      window.XY_BOOT?.path(key+'.webp') || 'assets/'+key+'.webp';
  };
  const images = {};
  const masks=[];
  // Unpack the precomputed 96x96 alpha masks without querying the GPU.
  async function masksFor(key,image){
    const single=Number.isInteger(key),start=single?0:Number(key.slice(6))*3;
    const base=single?key:birds.length+start*3;
    const encoded=window.XY_FILES?.af?.[key];
    if(encoded){
      encoded.forEach((str,i)=>{
        const runs=atob(str),alpha=new Uint8Array(96*96);
        let offset=0;
        for(let j=0;j<runs.length;j++){
          const end=offset+runs.charCodeAt(j);
          if(j%2)alpha.fill(255,offset,end);
          offset=end;
        }
        masks[base+i]=alpha;
      });
      return;
    }
    // Guests also need their RGB channels for flight plumage.
    try{await image.decode()}catch{/* onload already succeeded */}
    await afterLift();
    const boxes=single?[null]:frames.slice(start,start+3).flat();
    const c=document.createElement('canvas'),size=96;
    c.width=size;c.height=size*boxes.length;
    const g=c.getContext('2d',{willReadFrequently:true});
    boxes.forEach((box,i)=>{
      if(box)g.drawImage(image,...box.slice(0,4),0,i*size,size,size);
      else g.drawImage(image,0,0,size,size);
    });
    const stride=size*size*4;
    try{
      const pixels=g.getImageData(0,0,c.width,c.height).data;
      boxes.forEach((_,i)=>{masks[base+i]=pixels.subarray(i*stride,(i+1)*stride)});
    }catch{/* Raw file URL */}
  }
  function insideMask(b,x,y){
    const fx=(x-b.left)/b.sw;
    let v=(y-b.sy)/b.sh,u=b.flip?1-fx:fx;
    if(b.tilt){
      const {fx,fy}=birds[b.id],c=Math.cos(b.tilt),s=Math.sin(b.tilt);
      const dx=u-fx,dy=(fy-v)*b.sh/b.sw;
      u=fx+dx*c+dy*s;v=fy-(dy*c-dx*s)*b.sw/b.sh;
    }
    if(b.action){
      const cs=Math.cos(b.action.pitch),sn=Math.sin(b.action.pitch);
      const ex=b.flip?1-b.eye[0]:b.eye[0],ey=b.eye[1],dx=u-ex,dy=(ey-v)*b.sh/b.sw;
      u=ex+dx*cs+dy*sn;v=ey-(dy*cs-dx*sn)*b.sw/b.sh;
    }
    // Shared wing poses outlive any one guest. Keep their model indices
    // independent of the transient per-species texture cache.
    const pixels=masks[b.flight?birds.length+Wildlife.flightModel(b.id)*3+b.wing:b.id];
    if(!pixels)return Math.hypot(u-.5,v-.5)<.4;
    const channels=pixels.length===96*96?1:4;
    const tolerance=clamp(Math.round(5*96/Math.min(b.sw,b.sh)),1,7);
    const ux=Math.floor(u*96),vy=Math.floor(v*96);
    for(let j=Math.max(0,vy-tolerance);j<=Math.min(95,vy+tolerance);j++)
      for(let i=Math.max(0,ux-tolerance);i<=Math.min(95,ux+tolerance);i++)
        if(pixels[(j*96+i+1)*channels-1]>135)return true;
    return false;
  }
  // Cut off only in-flight background textures, retaining finished assets
  // for the next visit and never rejecting a later request for the same key.
  function stopRefinement(){
    for(const k of ['woods','trunk','leaves','soil','moss'])images[k]?.cancel?.();
  }
  function preload(keys,priority='auto'){
    return Promise.all(keys.map(k=>{
      if (images[k]) return images[k].ready;
      const im=new Image();
      im.fetchPriority=priority;
      im.ready=new Promise((done,fail)=>{
        im.cancel=()=>{
          im.onload=im.onerror=im.cancel=null;
          delete images[k];im.removeAttribute('src');
          fail(new DOMException('切换观鸟地','AbortError'));
        };
        im.onload=()=>{
          im.cancel=null;
          if(Number.isInteger(k)||String(k).startsWith('flight'))done(masksFor(k,im));
          else done();
        };
        im.onerror=()=>{ delete images[k]; fail(new Error('资源载入失败')); };
        im.src=file(k);
      });
      images[k]=im;
      return im.ready;
    }));
  }

  const T=THREE, canvas=document.getElementById('scene');
  const wide=62, reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const cam={x:0,y:1.62,z:11.6,yaw:0,pitch:0,mm:wide,place:0,w:0,h:0,dpr:1,
    crouched:false,stance:0,flushRadius:1.68,velocityX:0,velocityZ:0,
    tint:[1,1,1],streak:null,swayFactor:1,bob:0,stride:0,sway:0,walked:0,blocked:false};
  let renderer,scene,land,enabled=false,splatCount=0,flockMeshes=new Map();
  const camera=new T.PerspectiveCamera(58,1,.046,165);
  const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const occlusion=new T.Raycaster(),centerRay=new T.Vector2(0,0);
  const spriteTex=new Map();
  function init(){
    const context=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:false})||
      canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:false});
    if(!context)throw new Error('请在浏览器中启用 WebGL 或硬件加速，再重新载入。');
    renderer=new T.WebGLRenderer({canvas,context,antialias:true});
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    canvas.addEventListener('webglcontextrestored',()=>{warmed=false;renderer.shadowMap.needsUpdate=true});
  }
  function resize(){
    if(!renderer)init();
    cam.w=canvas.clientWidth;cam.h=canvas.clientHeight;
    // Only the live view is scaled here. Still photos have their own capture pass.
    const edge=Math.max(cam.w,cam.h),dpr=devicePixelRatio||1;
    cam.dpr=SceneQuality.level==='high'
      ?Math.min(Math.max(dpr,1.15),2.25,2400/edge)
      :Math.min(dpr,1.5,1650/edge);
    renderer.setPixelRatio(cam.dpr);renderer.setSize(cam.w,cam.h,false);
    project();
  }
  function project(){
    cam.pitch=clamp(cam.pitch,-1.30,1.27);cam.yaw=angle(cam.yaw);
    camera.aspect=cam.w/cam.h;
    camera.fov=cam.w<cam.h?71:58;
    camera.zoom=cam.mm/wide;
    camera.position.set(cam.x+cam.sway*Math.cos(cam.yaw),cam.y+cam.bob,cam.z+cam.sway*Math.sin(cam.yaw));
    camera.rotation.set(cam.pitch,-cam.yaw,0,'YXZ');
    if(cam.ride)FieldDrive.chase(camera);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  const scale=()=>cam.h*camera.projectionMatrix.elements[5]*.5;
  const sight=()=>[cam.w*(.5+(cam.focusThird||0)/6),cam.h/2];
  function point(px,py){
    const v=new T.Vector3(2*px/cam.w-1,1-2*py/cam.h,.5).unproject(camera).sub(camera.position).normalize();
    return [Math.atan2(v.x,-v.z),Math.asin(v.y)];
  }
  function pan(dx,dy){
    cam.yaw-=dx/scale();cam.pitch+=dy/scale();project();
  }
  function home(){
    Object.assign(cam,{x:0,z:cam.place===3?13.9:11.6,y:1.62,pitch:cam.place===3?.145:cam.place===2?-.13:-.027,yaw:cam.place===2?.27:0,
      mm:wide,walked:0,bob:0,sway:0,stride:0,blocked:false,crouched:false,stance:0,flushRadius:1.68,velocityX:0,velocityZ:0});
    if(cam.place>=4){
      cam.z=16;cam.y=1.62+Shushan.floor(0,16);
      cam.pitch=cam.place===5?.079:-.012;
    }
    project();
  }
  function dispose(){
    if(!scene)return;
    window.FieldDrive?.dispose();
    land?.dispose?.();
    const materials=new Set(),geometries=new Set();
    scene.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry)geometries.add(o.geometry);
      if(o.material)materials.add(o.material);
      if(o.shadow)o.shadow.dispose();
    });
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    spriteTex.forEach(tex=>tex.dispose());spriteTex.clear();
    flockMeshes.clear();scene.clear();
  }
  function center(place){
    if(!scene||place!==cam.place||(place>=4&&cam.season!==Atlas.season)){
      dispose();warmed=false;scene=new T.Scene();if(place===0&&World.useGrove&&renderer.capabilities.isWebGL2){
        try{land=Woodland.create(scene,images,canvas)}
        catch(error){
          console.warn('林地载入失败',error.message);
          scene=new T.Scene();land=Habitat.create(scene,place,images);
        }
      }else if(place>=4){
        cam.season=Atlas.season;
        land=Shushan.create(scene,images,place===5,cam.season);
      }
      else if(place===3)land=LakePark.create(scene,images);
      else land=Habitat.create(scene,place,images);
      scene.updateMatrixWorld(true);
      renderer.shadowMap.needsUpdate=true;
      splatCount=land.setSplats(enabled);
    }
    cam.place=place;home();Wildlife.reset(place,reduce,cam.season);
    if(typeof Soaring!=='undefined')Soaring.visit(place,cam.season,preload);
  }
  function setSplats(on){
    enabled=!!on;if(land)splatCount=land.setSplats(enabled);
    return splatCount;
  }
  // Resolve each component separately so a diagonal step slides along a bank.
  // Substeps prevent tunnelling through trunks after a long animation frame.
  function clear(x,z,radius=.24){
    return Trail.walkable(x,z,cam.place)&&!land.obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+radius)**2);
  }
  // Check the short segment to a nearby perch against trunk footprints.
  // This uses the same solids as walking and doesn't raycast the canopy.
  function screened(x,z){
    const dx=x-cam.x,dz=z-cam.z,d2=dx*dx+dz*dz;
    if(!d2)return false;
    return land.obstacles.some(o=>{
      const ox=o.x-cam.x,oz=o.z-cam.z,t=(ox*dx+oz*dz)/d2;
      return t>0&&t<1&&(ox-dx*t)**2+(oz-dz*t)**2<o.r*o.r;
    });
  }
  let lastFoot=0;
  function walk(side,forward,dt,aim,slow=false){
    const target=Number(cam.crouched);
    cam.stance+=(target-cam.stance)*(reduce?1:-Math.expm1(-dt*12));
    if(Math.abs(cam.stance-target)<.001)cam.stance=target;
    const effort=Math.hypot(side,forward);
    const speed=(TrailGS.active?(aim?.61:1.94):(aim?.85:3.05))*(slow?.39:1)*(1-.44*cam.stance);
    const step=speed*dt/Math.max(1,effort);
    const dx=(side*Math.cos(cam.yaw)+forward*Math.sin(cam.yaw))*step;
    const dz=(side*Math.sin(cam.yaw)-forward*Math.cos(cam.yaw))*step;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));
    const oldX=cam.x,oldZ=cam.z;
    for(let i=0;i<n&&effort>0;i++){
      if(clear(cam.x+dx/n,cam.z))cam.x+=dx/n;
      if(clear(cam.x,cam.z+dz/n))cam.z+=dz/n;
    }
    const moved=Math.hypot(cam.x-oldX,cam.z-oldZ);
    cam.blocked=effort>.53&&moved<step*.1;
    cam.walked+=moved;cam.stride+=moved*3.98;
    cam.y=1.62-.62*cam.stance+Trail.floor(cam.x,cam.z,cam.place);
    // Use actual ground speed for both keyboard and analogue stick movement.
    const pace=Math.min(1,moved/Math.max(dt,.001)/2.75);
    cam.velocityX=(cam.x-oldX)/Math.max(dt,.001);
    cam.velocityZ=(cam.z-oldZ)/Math.max(dt,.001);
    cam.flushRadius=1.68-.32*cam.stance-.36*(1-pace);
    const w=reduce?0:pace*(1-.35*cam.stance)*(aim?.27*cam.swayFactor:1);
    const k=1-Math.exp(-dt*18);
    cam.sway+=(Math.sin(cam.stride)*.036*w-cam.sway)*k;
    cam.bob+=(-Math.cos(cam.stride*2)*.033*w-cam.bob)*k;
    if(cam.walked<lastFoot)lastFoot=0;
    if(cam.walked-lastFoot>=.79){
      lastFoot=cam.walked;
      const material=cam.place>=4?(Shushan.board(cam.x,cam.z)?'wood':Shushan.trail(cam.x,cam.z)<1.4?'gravel':'grass'):cam.place===3?(Math.abs(cam.z-9.7-.36*Math.sin(cam.x*.37))<1?'gravel':'grass'):Trail.board(cam.x,cam.z,cam.place)?'wood':Math.abs(cam.x-Trail.path(cam.z))<1.37?'gravel':'grass';
      BirdSound.footstep(material,(aim?.39:.81)*(.4+.6*pace)*(1-.3*cam.stance));
    }
    project();return moved;
  }
  function bearing(x,y,z){
    const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z;
    return {az:angle(Math.atan2(dx,-dz)-cam.yaw),el:Math.atan2(dy,Math.hypot(dx,dz))-cam.pitch,
      range:Math.hypot(dx,dy,dz)};
  }
  const lengths=[.46,.47,.39,.36,.41,.77,.84,.68,.73, .56,.38,.48,.48,.46,.39,1.06,.71,.94,
    .37,.39,.49,.52,.49,.79,.94,.57,.69,.42,.39,.69];
  if(typeof Catalog!=='undefined')Catalog.forEach((entry,id)=>{
    if(id<30){Object.assign(birds[id],entry);return}
    const [fx,fy]=entry.foot;
    birds.push({...entry,id,fx,fy,atlas:Math.floor(Wildlife.flightModel(id)/3)});
    eyes.push(entry.eye);lengths.push(entry.length);
  });
  // Drop inactive visitor textures and alpha masks, even on long outings.
  function trim(){
    const live=new Set(Wildlife.ids());
    if(typeof Soaring!=='undefined')for(const id of Soaring.ids())live.add(id);
    for(const key of Object.keys(images)){
      const id=Number(key);
      if(!(id>=30)||live.has(id)||images[id].cancel)continue;
      const mesh=flockMeshes.get(id);
      if(mesh){
        mesh.traverse(o=>{o.geometry.dispose();o.material.dispose()});
        mesh.removeFromParent();flockMeshes.delete(id);
      }
      for(const k of [id,...[0,1,2].map(w=>birds.length+id*3+w)]){
        spriteTex.get(k)?.dispose();spriteTex.delete(k);
      }
      delete masks[id];delete images[id];
    }
  }
  function pose(b,t,a=Wildlife.sample(b.id,t),key=b.id){
    const id=b.id,model=Wildlife.flightModel(id);
    const {x,z,wing,air,mode}=a,flight=wing>=0,box=flight?frames[model][wing]:null;
    // Each perch already describes its contact surface, including GS branches.
    const y=a.y;
    const flip=flight?(a.dx*Math.cos(cam.yaw)+a.dz*Math.sin(cam.yaw)<0):a.flip;
    let [ex,ey]=flight?[(box[4]-box[0])/box[2],(box[5]-box[1])/box[3]]:eyes[id];
    const base=lengths[id]*a.size,restH=base*images[id].height/images[id].width;
    const w=base*(flight?flightWidth[model]:a.poseX),h=flight?w*box[3]/box[2]:restH*a.poseY;
    let pivotX=flip?1-b.fx:b.fx,pivotY=b.fy;
    // A bird leans about its feet. Use the same transform for the texture,
    // the eye and the inverse AF mask so it never slides off the perch.
    if(a.tilt){
      const c=Math.cos(a.tilt),s=Math.sin(a.tilt),dx=ex-b.fx,dy=(b.fy-ey)*h/w;
      ex=b.fx+dx*c-dy*s;ey=b.fy-(dx*s+dy*c)*w/h;
    }
    if(flight){
      const middle=frames[model][1],offset=(middle[4]-middle[0])/middle[2]-.5;
      // Position the eye independently of which pose is visible, including
      // the transition from / to the exact resting foot anchor.
      const {enter=1,leave=1}=a.action||{};
      const mix=enter*leave;
      const restingSign=enter<1?a.departFace:a.face;
      const sourceSign=a.flip?-a.face:a.face;
      const restX=(eyes[id][0]-b.fx)*base*(restingSign===sourceSign?1:-1);
      const eyeX=restX*(1-mix)+(flip?-1:1)*offset*w*mix;
      const eyeY=(b.fy-eyes[id][1])*restH*(1-mix)+(w*.085+restH*.38)*mix;
      pivotX=(flip?1-ex:ex)-eyeX/w;
      pivotY=ey+eyeY/h;
    }
    const local=new T.Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    const depth=-local.z,s=scale()/Math.max(.01,depth);
    const sw=s*w,sh=s*h;
    const left=cam.w/2+s*local.x-pivotX*sw,sy=cam.h/2-s*local.y-pivotY*sh;
    const visible=depth>.08&&left+sw>0&&left<cam.w&&sy+sh>0&&sy<cam.h;
    return {id,key,x,y,z,mode,air,visible,depth,guest:a.guest,wing,flight,box,flip,width:w,height:h,pivotX,pivotY,
      action:a.action,stage:a.action?.stage,tilt:a.tilt,shared:a.shared,wait:a.wait,
      left,sy,sw,sh,cx:left+sw*.5,cy:sy+sh*.5,maskKey:flight?birds.length+id*3+wing:id,eye:[flip?1-ex:ex,ey]};
  }
  function flock(t){
    project();
    const group=Wildlife.ids().map(i=>pose(birds[i],t));
    const roost=land?.roost;
    if(roost){
      if(!Wildlife.shared)roost.step(t,cam);
      for(let i=0;i<roost.members.length;i++){
        const perch=roost.members[i],stop=Shushan.stations[perch.stop];
        if(Math.hypot(cam.x-stop.x,cam.z-stop.z)>26||!images[perch.id]?.naturalWidth||!images['flight'+birds[perch.id].atlas]?.naturalWidth)continue;
        const a=Wildlife.roomMember(perch,i);
        const b=pose(birds[a.id],t,roost.sample(a,Wildlife.roomTime??t),a.key);
        if(b.visible)group.push(b);
      }
    }
    if(typeof Soaring!=='undefined')Soaring.append(group,t,cam,pose,birds);
    return group.sort((a,b)=>b.depth-a.depth);
  }
  function launch(b,t,emit){
    if(b.shared)return !b.wait&&LiveRoom.launch(b.id);
    return b.key===b.id?Wildlife.launch(b.id,t,cam,emit):land.roost?.launch(b.key,t,emit);
  }
  function peerSight(p,b){
    const eye=new T.Vector3(p.x,Shushan.floor(p.x,p.z)+1.6,p.z);
    const ray=new T.Vector3(b.x,b.y,b.z).sub(eye),limit=ray.length()-.06;
    const probe=new T.Raycaster(eye,ray.normalize(),.02,limit);
    return !land.occluders.some(o=>probe.intersectObject(o,false).length);
  }
  function onBird(b,x,y){
    if(!b.visible||!insideMask(b,x,y))return false;
    centerRay.set(2*x/cam.w-1,1-2*y/cam.h);
    occlusion.setFromCamera(centerRay,camera);
    occlusion.far=b.depth*Math.hypot(1,(x-cam.w/2)/scale(),(y-cam.h/2)/scale())-.035;
    return !land.occluders.some(o=>occlusion.intersectObject(o,false).length);
  }
  function eyeVisible(b,frame){
    const x=b.left+b.sw*b.eye[0],y=b.sy+b.sh*b.eye[1];
    if(x<0||x>cam.w||y<0||y>cam.h||!onBird(b,x,y))return false;
    return !frame.some(o=>o.visible&&o.depth<b.depth&&insideMask(o,x,y));
  }
  function texture(b){
    if(spriteTex.has(b.maskKey))return spriteTex.get(b.maskKey);
    let im=images[b.id];
    if(b.flight){
      const c=document.createElement('canvas');c.width=b.box[2];c.height=b.box[3];
      c.getContext('2d').drawImage(images['flight'+birds[b.id].atlas],...b.box.slice(0,4),0,0,c.width,c.height);
      if(b.id>=30){
        // Transfer local plumage tones to the shared wing pose. Keep the
        // original feather lightness and alpha for contour and AF.
        const g=c.getContext('2d'),body=masks[b.id],data=g.getImageData(0,0,c.width,c.height);
        const pix=data.data,lookup=[];
        const bird=birds[b.id];
        for(let j=0;j<4;j++)for(let i=0;i<6;i++){
          let r=0,v=0,b=0,n=0;
          for(let y=24*j;y<24*(j+1);y++)for(let x=16*i;x<16*(i+1);x++){
            const p=4*(96*y+(bird.right?x:95-x));
            if(body?.[p+3]>155){r+=body[p];v+=body[p+1];b+=body[p+2];n++}
          }
          lookup.push(n?[r/n,v/n,b/n]:null);
        }
        const colors=lookup.map((v,i)=>v||lookup[i%6+6]||lookup[i%6+12]||lookup[8]||[126,121,115]);
        for(let j=0,k=0;j<c.height;j++)for(let i=0;i<c.width;i++,k+=4){
          if(!pix[k+3])continue;
          // Bilinear palette sampling avoids coloured rectangular seams.
          const x=clamp((i+.5)*6/c.width-.5,0,5),y=clamp((j+.5)*4/c.height-.5,0,3);
          const ix=Math.floor(x),iy=Math.floor(y),low=iy*6,high=Math.min(3,iy+1)*6;
          const nx=Math.min(5,ix+1),wx=x-ix,wy=y-iy;
          const lum=(pix[k]*.3+pix[k+1]*.59+pix[k+2]*.11);
          for(let v=0;v<3;v++){
            const a=colors[low+ix][v]*(1-wx)+colors[low+nx][v]*wx;
            const b=colors[high+ix][v]*(1-wx)+colors[high+nx][v]*wx;
            pix[k+v]=pix[k+v]*.12+lum*.37+(a+(b-a)*wy)*.59-10;
          }
        }
        g.putImageData(data,0,0);
      }
      im=c;
    }
    const tex=new T.Texture(im);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
    spriteTex.set(b.maskKey,tex);return tex;
  }
  // The depth buffer keeps the focus plane sharp. Aperture samples in the
  // background are rejected at depth discontinuities to avoid halos on birds.
  let optics,warmed=false;
  function lensPass(){
    if(!optics){
      // Keep shadow tones when the linear lens image is stored in an 8-bit
      // buffer. Mip levels integrate the gaps between samples on large discs.
      const target=new T.WebGLRenderTarget(canvas.width,canvas.height,{
        colorSpace:T.SRGBColorSpace,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
      });
      target.depthTexture=new T.DepthTexture(canvas.width,canvas.height);
      const uniforms={
        picture:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:new T.Vector2()},
        flow:{value:new T.Vector2()},cap:{value:1},
        eye:{value:new T.Vector4()},
        limits:{value:new T.Vector2(camera.near,camera.far)},focus:{value:0},aperture:{value:0},tint:{value:new T.Vector3(1,1,1)}
      };
      const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
        vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`
          varying vec2 tex;
          uniform sampler2D picture,depth;
          uniform vec2 pixel,limits,flow;
          uniform float focus,aperture,cap;
          uniform vec3 tint;
          uniform vec4 eye;
          float distanceAt(vec2 p){
            float d=texture2D(depth,p).r;
            return limits.x*limits.y/(limits.y-d*(limits.y-limits.x));
          }
          void main(){
            float z=distanceAt(tex);
            // A common physical focus plane for meshes, splat depths and
            // plumage. Ignore tiny surface / depth quantisation differences.
            float delta=abs(z-focus);
            float coc=aperture*max(delta-.022,0.)/max(z,.05);
            float radius=coc*inversesqrt(1.+coc*coc/(cap*cap));
            vec2 smear=flow*smoothstep(.008,.038,delta);
            // Estimate the relief of the distant wing and trailing tail on
            // the photographed plane. Both eye and grip stay at focal depth.
            if(eye.z>0. && delta<.006){
              vec2 q=(tex-eye.xy)*eye.zw;
              float tissue=smoothstep(.27,.82,abs(q.x))*(.74+.26*smoothstep(.05,.6,abs(q.y)));
              float soft=min(1.9,aperture*.078/z)*tissue;
              radius=max(radius,soft);
            }
            vec3 c=textureLod(picture,tex,0.).rgb;
            float lengthPx=length(smear);
            if(radius>.55||lengthPx>1.){
              vec2 dir=vec2(1.,0.);float weight=1.;
              mat2 rot=mat2(-.73737,.67549,-.67549,-.73737);
              float lod=clamp(log2(max(1.,radius*.36+lengthPx*.045)),0.,2.5);
              for(int i=0;i<16;i++){
                float t=(float(i)+.5)/16.;
                vec2 uv=tex+pixel*(dir*radius*sqrt(t)+smear*(fract(t*7.)-.5));
                float sampleZ=distanceAt(uv);
                // Refuse *in-focus* silhouettes on either side of the
                // subject, even for a foreground grass blade in front of it.
                float keep=smoothstep(.15,.67,abs(sampleZ-focus)/max(.025,min(delta,focus*.4)));
                if(delta<.006)keep=1.-smoothstep(.007,.022,abs(sampleZ-focus));
                float level=lod*smoothstep(.02,.12,abs(sampleZ-focus)/focus);
                c+=textureLod(picture,uv,level).rgb*keep;
                weight+=keep;dir=rot*dir;
              }
              c/=weight;
            }
            gl_FragColor=vec4(c*tint,1.);
            #include <colorspace_fragment>
          }`});
      const screen=new T.Scene();
      screen.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
      optics={screen,target,uniforms,ortho:new T.OrthographicCamera(-1,1,1,-1,0,1)};
    }
    optics.target.setSize(canvas.width,canvas.height);
    return optics;
  }
  function viewfinder(t,group,locked,settling){
    const observe=cam.mm<=wide+2||cam.binocular;
    if(!renderer.capabilities.isWebGL2||(observe&&warmed)){renderer.render(scene,camera);return}
    // Offscreen lighting and the depth pass generate different WebGL programs
    // from the wide view. Execute both once behind the map cover. Merely
    // compiling still leaves lazy linking, buffer creation and the first
    // texture binds until the player's first lift on some drivers.
    const {screen,target,uniforms,ortho}=lensPass();
    uniforms.pixel.value.set(1/canvas.width,1/canvas.height);
    const [sx,sy]=sight();
    let subject=group.find(o=>o.key===locked);
    for(let i=group.length-1;!subject&&i>=0;i--){
      if(group[i].visible&&insideMask(group[i],sx,sy))subject=group[i];
    }
    const progress=locked===null?settling:1;
    uniforms.focus.value=subject?subject.depth*(.64+.36*progress):8.6;
    uniforms.tint.value.fromArray(cam.tint);
    // Project the entrance pupil (metres) at the focused range. The
    // gradual cap keeps the sample budget constant even at 800 mm.
    const f=CameraKit.aperture(cam.mm);
    const pupil=cam.mm/(1000*f*(CameraKit.optic?.factor||1));
    uniforms.aperture.value=scale()*cam.dpr*pupil/(2*Math.max(.35,uniforms.focus.value))*
      clamp((cam.mm-wide)/138,0,1);
    uniforms.cap.value=clamp(canvas.height*.016,6,16);
    const eye=uniforms.eye.value;
    if(subject&&locked!=null){
      eye.set((subject.left+subject.sw*subject.eye[0])/cam.w,1-(subject.sy+subject.sh*subject.eye[1])/cam.h,
        cam.w/subject.sw,cam.h/subject.sh);
    }else eye.set(0,0,0,0);
    const flow=uniforms.flow.value;
    if(cam.streak&&subject?.flight&&locked!=null){
      flow.set(...cam.streak).multiplyScalar(cam.dpr).clampLength(0,canvas.height*.052);
    }else flow.set(0,0);
    renderer.setRenderTarget(target);
    try{renderer.render(scene,camera)}finally{renderer.setRenderTarget(null)}
    renderer.render(screen,ortho);
    warmed=true;
    // Keep the actual observation image, including the direct splat pass.
    if(observe)renderer.render(scene,camera);
  }
  // A soft contact shadow at the foot pivot, behind the bird and depth-tested
  // against the same perch as the plumage. No ground shadow follows a flight.
  function footShadow(){
    const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
      transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
      vertexShader:'varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p; void main(){float k=max(0.,1.-dot(p,p));gl_FragColor=vec4(.012,.013,.008,.43*k*k);}'
    }));
    shadow.renderOrder=-1;
    return shadow;
  }
  const light=[0xf1f4e9,0xfff6f0,0xffefda,0xffe6ce,0xfff5dd,0xb2c6ef];
  // Each flight pose supplies the feather colours. A persistent mesh folds
  // the two wings out of the image plane at the shoulder and wrist. The
  // leading edge and primaries travel different arcs. Head and feet stay
  // rigid. Vertex positions are always derived from UVs, never accumulated.
  function articulate(mesh,b){
    const {position,uv}=mesh.geometry.attributes;
    const flight=b.action;
    if(!flight&&!mesh.userData.airborne)return;
    mesh.userData.airborne=!!flight;
    const ex=b.flip?1-b.eye[0]:b.eye[0],ey=b.eye[1],aspect=b.height/b.width;
    const tilt=flight?.pitch||0;
    const cs=Math.cos(tilt),sn=Math.sin(tilt);
    const side=b.wing===0?1:b.wing===2?-1:0;
    const span=side===1?ey*aspect:(1-ey)*aspect;
    const hinge=side===1?.048:.128;
    const shoulder=ex-.22;
    const reach=flight?.stroke||0,bank=flight?.bank||0;
    const angle=1.16*(1-reach)+.12*(flight?.pull||0);
    const wrist=angle+(flight?.pull||0)*.36+.24*(reach-Math.abs(flight?.tip||0));
    const split=Math.max(.018,(span-hinge)*.47);
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      if(!flight){position.setXYZ(i,u-.5,v-.5,0);continue}
      let dx=u-ex,dy=(v-1+ey)*aspect,dz=0;
      // Blend through the axilla. Leave the head, beak and tail unaffected.
      const lateral=clamp((u-shoulder)*12,-1,1);
      const feather=clamp((ex+.045-u)*14,0,1)*clamp((u-.052)*8,0,1);
      const d=Math.max(0,side*dy-hinge);
      if(side&&d>0&&feather){
        const inner=Math.min(d,split),outer=d-inner;
        const a=angle+bank*lateral,h=wrist+bank*lateral;
        dy+=feather*side*(inner*Math.cos(a)+outer*Math.cos(h)-d);
        dz=-feather*lateral*(inner*Math.sin(a)+outer*Math.sin(h));
        dx-=feather*(.06*d+.22*outer)*flight.pull;
      }else if(!side){
        const tip=feather*clamp((-dy-.085)*6,0,1);
        dy+=tip*(bank*lateral*.3+.065*flight.tip);
        dz=-tip*lateral*.135;
      }
      position.setXYZ(i,ex-.5+dx*cs-dy*sn,.5-ey+(dx*sn+dy*cs)/aspect,dz*b.width);
    }
    position.needsUpdate=true;
  }
  function draw(t,group,locked,settling=0){
    for(const o of flockMeshes.values())o.visible=false;
    for(const b of group){
      if(!b.visible)continue;
      let mesh=flockMeshes.get(b.key);
      if(!mesh){
        mesh=new T.Mesh(new T.PlaneGeometry(1,1,18,18),new T.MeshBasicMaterial({map:texture(b),side:T.DoubleSide,
          color:light[cam.place],alphaTest:.105,transparent:true,depthWrite:true,forceSinglePass:true}));
        mesh.add(footShadow());
        flockMeshes.set(b.key,mesh);scene.add(mesh);
      }
      mesh.visible=true;mesh.material.map=texture(b);
      articulate(mesh,b);
      const shadow=mesh.children[0];
      shadow.visible=!b.flight;
      if(shadow.visible){
        const duck=Wildlife.duck(b.id);
        shadow.scale.set(duck?1.02:.46,duck?.19:.08,1);
        shadow.position.set(birds[b.id].fx-.5,.493-b.pivotY,0);
      }
      mesh.quaternion.copy(camera.quaternion);
      if(b.tilt)mesh.rotateZ(b.flip?-b.tilt:b.tilt);
      mesh.position.set((.5-b.pivotX)*b.width,(b.pivotY-.5)*b.height,0).applyQuaternion(mesh.quaternion);
      mesh.position.add(new T.Vector3(b.x,b.y,b.z));
      mesh.scale.set(b.flip?-b.width:b.width,b.height,1);
    }
    window.PeerDemo?.update(scene,cam,t,group);
    land.tick(t,camera,reduce,group);viewfinder(t,group,locked,settling);
  }
  function expose(t,id,mm,flight,grade){
    const previous={mm:cam.mm,dpr:cam.dpr,streak:cam.streak};
    const mobile=matchMedia('(pointer:coarse)').matches;
    const edge=flight?(mobile?1440:1920):(mobile?2048:2560);
    const ratio=Math.max(cam.dpr,Math.min(edge,renderer.capabilities.maxTextureSize)/Math.max(cam.w,cam.h));
    try{
      cam.mm=mm;
      if(cam.streak)cam.streak=cam.streak.map(x=>x*mm/previous.mm);
      const birds=flock(t),subject=birds.find(b=>b.key===id);
      if(!subject?.visible)return null;
      if(mm!==previous.mm&&!eyeVisible(subject,birds))return null;
      if(ratio!==cam.dpr){cam.dpr=ratio;renderer.setPixelRatio(ratio)}
      draw(t,birds,id,1);
      return {...grade(subject,birds),...World.snapshot()};
    }finally{
      if(cam.dpr!==previous.dpr)renderer.setPixelRatio(previous.dpr);
      Object.assign(cam,previous);
      project();
      if(mm!==previous.mm||ratio!==previous.dpr)draw(t,flock(t),id,1);
    }
  }
  function snapshot(){
    const save=(max,q)=>{
      const c=document.createElement('canvas'),ratio=Math.min(1,max/Math.max(canvas.width,canvas.height));
      c.width=Math.round(canvas.width*ratio);c.height=Math.round(canvas.height*ratio);
      const c2=c.getContext('2d');
      c2.imageSmoothingQuality='high';c2.drawImage(canvas,0,0,c.width,c.height);
      return c.toDataURL('image/jpeg',q);
    };
    return {src:save(2560,.955),thumb:save(360,.78)};
  }
  // Excluded from exposure and depth-of-field passes, including red-dot JPEGs.
  function foreground(t,lift){Handheld.paint(renderer,t,lift)}
  function portrait(list,mode,kind){
    return PeerPhoto.render(scene,camera,renderer,flockMeshes,list,mode,kind);
  }
  return {peerSight,portrait,garage:()=>FieldDrive.previews(renderer),foreground,expose,trim,stopRefinement,refine:key=>land?.refine?.(key),birds,habitats,eyes,onBird,eyeVisible,cam,wide,resize,scale,point,project,sight,pan,home,angle,center,flock,draw,launch,
    bearing,walk,clear,screened,preload,file,snapshot,clamp,setSplats,get splats(){return enabled},get splatCount(){return splatCount}};
})();
