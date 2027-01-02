// Use the same perspective camera for drawing, AF hit testing and photographs.
const World = (() => {
  const habitats = [
    ['林荫步道','林间晨光','woods','1/1600',400],
    ['春樱花径','午后','orchard','1/1250',320],
    ['牛角大圩','黄昏','marsh','1/1000',640],
    ['金秋湖畔','落日时分','autumn','1/1250',500],
    ['大蜀山','晨光','shushan','1/1250',640],
    ['大蜀山夜观','月下','night','1/250',3200],
    ['巢湖姥山岛','湖上斜阳','laoshan','1/1600',500],
    ['横排头','淠河晨曦','hengpaitou','1/2000',500],
    ['北雁湖','芦湾望蜀','beiyanhu','1/1600',500]
  ];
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
    ["领角鸮","走到山腰林径，听林子里的低鸣。留意斜坡横枝上竖起的耳羽。",0.5954,0.9216],
    ["斑头鸺鹠","从西峰云台沿山脊慢走，在林间横枝上找圆头和浅色横斑。",0.5855,0.9224],
    ["夜鹭","去蜀峰湾栈道，沿木栏和岸边的石头寻找黑冠与白颊。",0.4448,0.9367]
  ].map(([name,clue,fx,fy],id)=>{
    return {id,name,clue,fx,fy,...(id===18?{tier:3,base:18}:{}),place:Wildlife.residents.findIndex(ids=>ids.includes(id))};
  });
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
  // One outline per species, shared by the perched sprite and flight mesh.
  async function masksFor(key,image){
    const encoded=window.XY_FILES?.af?.[image.form?.key??key];
    if(encoded){
      // Bundled masks bypass the canvas path below. Let the browser decode
      // core residents off-thread while the rest of the map is loading.
      if(key<30)image.decode?.().catch(()=>{});
      const runs=atob(encoded),alpha=new Uint8Array(96*96);
      let offset=0;
      for(let j=0;j<runs.length;j++){
        const end=offset+runs.charCodeAt(j);
        if(j%2)alpha.fill(255,offset,end);
        offset=end;
      }
      masks[key]=alpha;
      return;
    }
    // Builds without sharp obtain the same silhouette on first load.
    try{await image.decode()}catch{/* onload already succeeded */}
    await afterLift();
    const c=document.createElement('canvas'),size=96;
    c.width=c.height=size;
    const g=c.getContext('2d',{willReadFrequently:true});
    g.drawImage(image,0,0,size,size);
    try{masks[key]=g.getImageData(0,0,size,size).data}catch{/* Raw file URL */}
  }
  function insideMask(b,x,y){
    if(b.water&&y>b.water.cut)return false;
    if(b.rig)return BirdFlight.hit(b,x,y);
    const fx=(x-b.left)/b.sw;
    let v=(y-b.sy)/b.sh,u=b.flip?1-fx:fx;
    if(b.tilt){
      const {fx,fy}=images[b.plate??b.id]?.profile??birds[b.id],c=Math.cos(b.tilt),s=Math.sin(b.tilt);
      const dx=u-fx,dy=(fy-v)*b.sh/b.sw;
      u=fx+dx*c+dy*s;v=fy-(dy*c-dx*s)*b.sw/b.sh;
    }
    if(b.glance)[u,v]=b.glance.source(u,v);
    if(b.water?.feet&&!BirdFlight.egretBody(u,v,b.egretRight))return false;
    const pixels=masks[b.plate??b.id];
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
  // Choose once per outing. The image, silhouette and flight rig always
  // come from the same plate. The menu continues to use the guide image.
  let plumageSeason=-1,companionRequested=false;
  function beginOuting(season){
    plumageSeason=season;
    companionRequested=false;
    images.mate7?.cancel?.();
    spriteTex.get('mate7')?.dispose();spriteTex.delete('mate7');
    delete images.mate7;delete masks.mate7;
    for(const bird of birds){
      if(!bird.forms)continue;
      const id=bird.id;
      if(images[id]?.cancel)images[id].cancel();
      spriteTex.get(id)?.dispose();spriteTex.delete(id);
      delete images[id];delete masks[id];
    }
  }
  function chooseForm(b,season,r=Math.random()){
    const variants=b?.forms;
    if(!variants)return;
    const eligible=variants.filter(f=>season<0||(
      b.id===22&&f.label==='幼鸟'?season>=2:f.label==='繁殖羽'?season<2:f.label==='非繁殖羽'?season>=2:true));
    if(!eligible.length)return;
    if(b.id===136)return eligible[Math.floor(r*eligible.length)];
    return eligible[Math.floor(r*(eligible.length+1))];
  }
  function cachedBird(id){
    if(images[id])return true;
    const local=key=>/^(blob:|data:)/.test(file(key));
    return local(id)&&(birds[id]?.forms||[]).every(form=>local(form.key));
  }
  function preload(keys,priority='auto'){
    // Only load the extra plumage with the two night residents. If an
    // atlas is unavailable, let that bird use its ordinary perching pose.
    function load(k){
      if(k===27||k===28)return Promise.all([image(k),image('owl'+k).catch(()=>{})]);
      return image(k);
    }
    function image(k){
      if (images[k]) return images[k].ready;
      const im=new Image();
      if(k==='mate7'&&!images[7]?.form)im.form=birds[7].forms[0];
      if(Number.isInteger(k)&&birds[k]?.forms)im.form=chooseForm(birds[k],plumageSeason);
      im.fetchPriority=priority;
      im.ready=new Promise((done,fail)=>{
        im.cancel=()=>{
          im.onload=im.onerror=im.cancel=null;
          delete images[k];im.removeAttribute('src');
          fail(new DOMException('切换观鸟地','AbortError'));
        };
        im.onload=()=>{
          im.cancel=null;
          if(Number.isInteger(k)||k==='mate7')done(masksFor(k,im));
          else done();
        };
        im.onerror=()=>{ delete images[k]; fail(new Error('资源载入失败')); };
        im.src=file(im.form?.key??(k==='mate7'?7:k));
      });
      images[k]=im;
      return im.ready;
    }
    return Promise.all(keys.map(load));
  }

  const T=THREE, canvas=document.getElementById('scene');
  const wide=62, reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  // The EVF and the sensor use the same optical centre. Only the live
  // projection includes the extra field on all four sides.
  const finderFrame=.60;
  const cam={frame:1,x:0,y:1.62,z:11.6,yaw:0,pitch:0,mm:wide,place:0,w:0,h:0,dpr:1,
    crouched:false,stance:0,flushRadius:5.2,velocityX:0,velocityZ:0,
    tint:[1,1,1],streak:null,swayFactor:1,bob:0,stride:0,sway:0,walked:0,blocked:false};
  let renderer,scene,land,air,enabled=false,splatCount=0,flockMeshes=new Map();
  const camera=new T.PerspectiveCamera(58,1,.046,165);
  const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  // Projection, AF and saved poses stay in scene units. Player-facing
  // distances use the current survey, including after a region change.
  const unitsPerMetre=()=>typeof ParkRoute==='undefined'?1:ParkRoute.units?.(cam.place)??1;
  const metres=length=>length/unitsPerMetre();
  const occlusion=new T.Raycaster(),centerRay=new T.Vector2(0,0);
  const spriteTex=new Map(),rigs=new Map();
  function init(){
    const options={antialias:true,alpha:false,preserveDrawingBuffer:false};
    let context;
    // A preference applies only at context creation. Keep the default path
    // for power-saving quality and browsers that reject the optional hint.
    if(matchMedia('(pointer:coarse)').matches&&SceneQuality.level==='high'){
      try{context=canvas.getContext('webgl2',{...options,powerPreference:'high-performance'})}
      catch{/* Older embedded browsers may reject context attributes. */}
    }
    context=context||canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
    if(!context)throw new Error('请在浏览器中启用 WebGL 或硬件加速，再重新载入。');
    renderer=new T.WebGLRenderer({canvas,context,antialias:true});
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    canvas.addEventListener('webglcontextrestored',()=>{
      dropLight();warmed=programsReady=false;
      if(optics)optics.printReady=false;
      renderer.shadowMap.needsUpdate=true;
    });
  }
  let mobilePreview=false,highPreview=false,previewRatio=1;
  function tune(){
    // Budget only live pixels. Keep the original ratio for stills and bursts.
    const base=mobilePreview&&!highPreview?Math.min(previewRatio,Math.sqrt(960000/(cam.w*cam.h))):previewRatio;
    const dpr=Math.max(Math.min(1,base),base*FramePace.scale);
    if(cam.dpr===dpr&&canvas.width===Math.floor(cam.w*dpr)&&canvas.height===Math.floor(cam.h*dpr))return;
    cam.dpr=dpr;
    // Set size and pixel ratio together, avoiding two backing store resets.
    renderer.setDrawingBufferSize(cam.w,cam.h,dpr);
    // The lens render target is sized on its next pass. Any viewport resize,
    // fullscreen transition or adaptive preview change therefore used to
    // recreate its textures during the player's next lift. Re-warm behind the
    // normal observing draw instead, so lifting the camera stays allocation-free.
    warmed=false;
  }
  function resize(){
    if(!renderer)init();
    cam.w=canvas.clientWidth;cam.h=canvas.clientHeight;
    const edge=Math.max(cam.w,cam.h),dpr=devicePixelRatio||1;
    const mobile=location.protocol!=='feather:'&&matchMedia('(pointer:coarse)').matches;
    if(optics&&mobile!==mobilePreview){
      // A convertible can switch its primary input without a page reload.
      optics.material.defines.VARIABLE_TAPS=Number(mobile);
      optics.material.needsUpdate=true;
      optics.printReady=warmed=false;
    }
    mobilePreview=mobile;
    if(air&&highPreview!==(SceneQuality.level==='high'))startAir();
    highPreview=SceneQuality.level==='high';
    // Allow the desktop HD preview to shed supersampling on slow frames.
    // Original photo exports still use previewRatio, independent of this tier.
    FramePace.configure(mobilePreview||highPreview,highPreview,mobilePreview);
    previewRatio=highPreview
      ?Math.min(Math.max(dpr,1.15),2.25,2400/edge)
      :Math.min(dpr,1.5,1650/edge);
    tune();project();
  }
  function project(){
    cam.pitch=clamp(cam.pitch,cam.bio?.kind==='bird'?-Math.PI/2:-1.30,1.27);cam.yaw=angle(cam.yaw);
    // Preserve depth precision when surveying the lake from above.
    camera.near=cam.bio?.kind==='bird' ? .1 : cam.place===8?Math.max(.09,(cam.y-8)*.024):cam.place===6?Math.max(.16,(cam.y-165)*.02):.046;
    camera.far=cam.place===8?8100:cam.place===6?14000:cam.place===7?790:cam.place>=4&&Shushan.big?4000:165;
    camera.aspect=cam.w/cam.h;
    camera.fov=cam.w<cam.h?71:58;
    camera.zoom=cam.mm*cam.frame/wide;
    camera.position.set(cam.x+cam.sway*Math.cos(cam.yaw),cam.y+cam.bob,cam.z+cam.sway*Math.sin(cam.yaw));
    camera.rotation.set(cam.pitch,-cam.yaw,0,'YXZ');
    if(cam.ride)FieldDrive.chase(camera);
    else if(cam.bio)BioCam.chase(camera);
    else if(typeof RoadPatrol!=='undefined'&&RoadPatrol.inspecting)RoadPatrol.frame(camera);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  const scale=()=>cam.h*camera.projectionMatrix.elements[5]*.5;
  const sight=()=>[cam.w*(.5+(cam.focusThird||0)*cam.frame/6),cam.h/2];
  function point(px,py){
    const v=new T.Vector3(2*px/cam.w-1,1-2*py/cam.h,.5).unproject(camera).sub(camera.position).normalize();
    return [Math.atan2(v.x,-v.z),Math.asin(v.y)];
  }
  function pan(dx,dy){
    cam.yaw-=dx/scale();cam.pitch+=dy/scale();project();
  }
  // Longer sightlines on the mountain and riverbanks. Keep the walking
  // speed bonus and crouch multiplier identical for both input methods.
  const flushBase=()=>cam.place===4||cam.place===5||cam.place===7?6.2:5.2;
  // The route graph keeps its smooth design grade. Render people and
  // their contact shadows on the actual layer beneath their feet.
  // In the north underpass, keep the current level until clear of the
  // span. The street is recessed enough to separate even a jumping walker.
  function belowBridge(x,z){
    return (cam.place===4||cam.place===5)&&Shushan.underpass?.(x,z)&&cam.y<33;
  }
  function footing(x,z){return surfaceHeight(x,z)}
  function surfaceHeight(x,z,contact){
    const h=belowBridge(x,z)?Shushan.ground(x,z):land?.terrainAt?.(x,z)??Trail.floor(x,z,cam.place);
    if(!contact)return land?.pathAt?land.pathAt(x,z,h):h;
    // An apron or a wide path can extend well past its mapped centreline.
    // Reuse the walking query to distinguish paving from the soil below.
    const slab=land?.pathAt?.(x,z,-Infinity)??-Infinity;
    contact.paved=slab>=h-.01;
    return Math.max(h,slab);
  }
  // Use the same surfaces for footsteps and planting. Give plants a wider
  // margin than feet on paths where the cart travels next to the walker.
  function groundKind(x,z,verge=false){
    const place=cam.place;
    if(place===8)return Beiyan.board(x,z)?'wood':(Beiyan.district?.(x,z)||Beiyan.road(x,z)<2)?'gravel':'grass';
    if(place===7)return Heng.woodAt(x,z)?'wood':Heng.road(x,z)<(verge?4.5:1.5)?'gravel':'grass';
    if(place===6)return Laoshan.board(x,z)?'wood':
      verge&&SceneQuality.level!=='low'&&land?.meadowAt?.(x,z)?'grass':'gravel';
    if(place>=4){
      const t=Shushan.tower;
      if(t&&(x-t.x)**2+(z-t.z)**2<(t.stairOut+.7)**2)return 'gravel';
      if(Shushan.board(x,z))return 'wood';
      return Shushan.trail(x,z,verge)<1.4||verge&&Shushan.yard?.(x,z)?'gravel':'grass';
    }
    if(Trail.board(x,z,place))return 'wood';
    const d=place===3?Trail.parkPath(x,z):place===2?Trail.dike(x,z):Trail.creekPath(x,z,place);
    return d<(verge?1.86:1.37)?'gravel':'grass';
  }
  function home(){
    attention?.clear();
    Object.assign(cam,{x:0,z:cam.place===3?13.9:11.6,y:1.62,pitch:cam.place===3?.145:cam.place===2?-.13:-.027,yaw:cam.place===2?.27:0,
      frame:1,mm:wide,walked:0,bob:0,sway:0,stride:0,blocked:false,crouched:false,stance:0,flushRadius:flushBase(),velocityX:0,velocityZ:0});
    if(cam.place===7||cam.place===8){
      const park=Trail.parks[cam.place];
      const {x,z,yaw,pitch}=cam.place===8?park.stations[cam.entrance]??park.spawn:park.spawn;
      Object.assign(cam,{x,z,yaw,pitch,y:1.62+footing(x,z)});
    }else if(cam.place===6){
      Ferry.home(cam);
    }else if(cam.place>=4){
      const entry=Shushan.big?Shushan.stations[cam.entrance||22]:cam.entrance&&Shushan.stations[cam.entrance];
      const spawn=Shushan.big&&Shushan.entranceSpawn?.(cam.entrance||22);
      const {x,z,pitch,yaw}=spawn||entry||{x:0,z:16,pitch:cam.place===5?.079:-.012,yaw:0};
      Object.assign(cam,{x,z,yaw,pitch,y:1.62+footing(x,z)});
    }
    project();
  }
  function dispose(){
    if(!scene)return;
    programsReady=false;
    // Three r160 keeps the last instanced raycast's geometry and material
    // on a shared scratch mesh. Its shader callbacks can retain a whole
    // retired forest even after dispose(). Leave only an empty batch there.
    new T.InstancedMesh(undefined,undefined,0).raycast(occlusion,[]);
    dropLight();dropStill();dropPrint();dropCopy();
    air?.dispose();air=null;
    if(typeof FieldInsects!=='undefined')FieldInsects.dispose();
    if(typeof RescueScene!=='undefined')RescueScene.detach();
    window.FieldDrive?.dispose();
    if(typeof ParkRoute!=='undefined')ParkRoute.reset();
    land?.dispose?.();
    const materials=new Set(),geometries=new Set();
    scene.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry)geometries.add(o.geometry);
      if(o.material)materials.add(o.material);
      if(o.shadow)o.shadow.dispose();
    });
    for(const g of ringShapes)if(g)geometries.add(g);
    ringShapes.length=0;
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    spriteTex.forEach(tex=>tex.dispose());spriteTex.clear();
    for(const r of rigs.values())if(!geometries.has(r.geometry))r.geometry.dispose();
    if(restSample){
      restSample.traverse(o=>{
        if(o.isInstancedMesh)o.dispose();
        o.geometry.dispose();o.material.dispose();
      });
      restSample.material.map.dispose();restSample=null;
    }
    for(const copy of warmBirds.children)copy.material.dispose();
    warmBirds.clear();
    feathers.clear();rigs.clear();flockMeshes.clear();wakes.length=sprays.length=minnows.length=footfalls.length=0;scene.clear();
  }
  // Only stage the first mountain. Later switches retain the atomic path
  // because changing maps mid-build would invalidate global perch anchors.
  async function stageMountain(place,onProgress){
    const keys=Shushan.resources.concat(Atlas.season===0?['blossom']:[]);
    try{await preload(keys,'high')}catch{return null} // Normal entry owns retry UI.
    const next=new T.Scene(),job=Shushan.assemble(next,images,place===5,Atlas.season);
    let slice=performance.now();
    for(;;){
      const stage=job.next();
      if(stage.done)return {scene:next,land:stage.value};
      if(performance.now()-slice<16)continue;
      onProgress(stage.value);
      await new Promise(resolve=>setTimeout(resolve,0));
      slice=performance.now();
    }
  }
  function center(place,staged,newOuting=false){
    // Some hosts supply only Atlas.season and use -1 for an unset choice.
    const seasonal=place===4||place===5||place===7||place===8;
    const season=seasonal&&Atlas.season>=0&&Atlas.season<=3?Atlas.season:1;
    // Leaving for the title and starting the same season is a fresh outing.
    // Returning from a map, a photo or the guide keeps the existing branches.
    const refreshForest=newOuting&&(place===4||place===5)&&Shushan.big;
    if(!scene||refreshForest||place!==cam.place||(seasonal&&cam.season!==season)||
      ((place===4||place===5)&&land.compact!==(Shushan.westBound()===-64))){
      dispose();warmed=false;scene=staged?.scene??new T.Scene();if(place===0&&World.useGrove&&renderer.capabilities.isWebGL2){
        try{land=Woodland.create(scene,images,canvas)}
        catch(error){
          console.warn('林地载入失败',error.message);
          scene=new T.Scene();land=Habitat.create(scene,place,images);
        }
      }else if(place===8){
        cam.season=season;land=Beiyan.create(scene,images,cam.season,renderer);
      }else if(place===7){
        cam.season=season;land=Heng.create(scene,images,cam.season);
      }else if(place===6){
        cam.season=-1;
        land=Ferry.create(scene,images);
      }else if(place>=4){
        cam.season=Atlas.season;
        land=staged?.land??Shushan.create(scene,images,place===5,cam.season);
        if(Shushan.big)preload(land.localBirds,'low').catch(()=>{});
      }
      else if(place===3)land=LakePark.create(scene,images);
      else land=Habitat.create(scene,place,images);
      if(typeof ParkRoute!=='undefined')ParkRoute.reset(land.obstacles,true);
      // The world origin never moves. Re-composing it on every render also
      // forces Three to rebuild every descendant, even fixed terrain tiles.
      // Moving children still update normally, including on auxiliary passes.
      scene.matrixAutoUpdate=false;
      scene.updateMatrixWorld(true);
      if(land.walkPaths&&!land.pathAt)land.pathAt=Trail.pathIndex(T,land.walkPaths);
      // Include the orchard branches and lakeside thickets in the AF index.
      if(place!==0&&land.occluders?.length)land.blockedRay=SightIndex.build(land.occluders);
      renderer.shadowMap.needsUpdate=true;
      splatCount=land.setSplats(enabled);
    }
    if(!seasonal)cam.season=-1;
    cam.place=place;home();
    if(place===2){
      land.fishers=[Heng.apronVisit(Math.random,{key:'pai-egret',x:-11,z:247}),
        Heng.apronVisit(Math.random,{key:'reed-egret',x:39,z:245})];
      preload([6],'low').catch(()=>{});
    }
    if(typeof FieldFlock!=='undefined'&&(place<4||place===6||place===8)){
      const island=place===6,lake=place===8;
      // The lake spawn is over water with no nearby escape branches.
      // Vary each search centre once per outing. trailFlock still rolls
      // just once and only uses real branches and clear feeding strips.
      const starts=island?Ferry.stops[0].map(([,x,z,yaw])=>({x,z,yaw})):
        lake?Beiyan.plan.stations.map(({x,z,yaw})=>{
          const angle=Math.random()*2*Math.PI,d=2+Math.random()*6;
          return {x:x+d*Math.cos(angle),z:z+d*Math.sin(angle),yaw};
        }):[cam];
      const dry=(x,z)=>clear(x,z,.38)&&!(island?Laoshan.board(x,z):Trail.board(x,z,place))&&
        (!lake||Beiyan.waterDist(x,z)>.5);
      const supports=island?Laoshan.spots(4,false):Trail.perches(place);
      const seats=FieldFlock.trailFlock(starts,supports,footing,dry);
      land.roost=seats.length?FieldFlock.dayFlock(seats,footing):null;
      if(seats.length)preload([4],'low').catch(()=>{});
    }
    if(place===6){
      land.localBirds=[...new Set([...(land.localBirds||[]),136,138])];
      preload([136,138],'low').catch(()=>{});
    }
    if(place===7){
      const seats=Heng.foragers(land.obstacles).concat(Heng.barVisitors(),Heng.entryBirds(),Heng.rockVisitors());
      land.roost=Shushan.dayFlock(seats,Heng.feedingY);
      land.apron.reset();
      land.fishers=[Heng.sluiceVisit(),Heng.apronVisit()].filter(Boolean);
      land.localBirds=[...new Set(seats.map(a=>a.id))];
      preload(land.localBirds,'low').catch(()=>{});
    }
    const airspace=typeof ParkRoute==='undefined'?null:
      {birds,floor:place===7?Heng.flightFloor:Trail.floor,someInBox:ParkRoute.someInBox};
    Wildlife.reset(place,reduce,cam.season,(land.obstacles||[]).filter(o=>o.bark).map(o=>o.bark),land.lakeLife,land.roost?.members,airspace);
    if(typeof FieldInsects!=='undefined')FieldInsects.visit(place,scene);
    if(typeof Soaring!=='undefined')Soaring.visit(place,cam.season,preload,land.lakeLife,airspace);
    if(!air)startAir();
  }
  function startAir(){
    if(typeof FieldAir==='undefined')return;
    const place=cam.place;
    air?.dispose();
    air=FieldAir.create({T,scene,floorAt:surfaceHeight,reduced:reduce,
      shadedGround:place===8||place===4&&Shushan.big,
      feeding:place===8?Beiyan.meadowSeats():[],
      treeTops:place===4||place===5||place===6,
      meadow:place===1||place===2||place===3||place===6||place===7||place===8,
      season:cam.season>=0?cam.season:place===1?0:place===3?2:1,night:place===5,
      low:SceneQuality.level==='low',
      walkable:(x,z)=>Trail.walkable(x,z,place,.08),
      surface:(x,z)=>groundKind(x,z,true),
      bank:(x,z)=>window.BirdSound?.bankDistance?.(x,z,place)??Infinity,
      nearby:typeof ParkRoute==='undefined'?null:ParkRoute.someInBox});
  }
  function setSplats(on){
    enabled=!!on;if(land)splatCount=land.setSplats(enabled);
    return splatCount;
  }
  // Resolve each component separately so a diagonal step slides along a bank.
  // Substeps prevent tunnelling through trunks after a long animation frame.
  function clear(x,z,radius=.24){
    // The first foraging route can be sampled while terrain is loading.
    // Stay on its reserved strip until there is a map to check against.
    if(!land)return false;
    if(land.openGround)return land.openGround(x,z,radius);
    if(!Trail.walkable(x,z,cam.place,radius))return false;
    if(typeof ParkRoute!=='undefined')return ParkRoute.clearOfObstacles(x,z,radius,belowBridge(x,z));
    return !land.obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+radius)**2);
  }
  // Check the short segment to a nearby perch against trunk footprints.
  // This uses the same solids as walking and doesn't raycast the canopy.
  function screened(x,z){
    const dx=x-cam.x,dz=z-cam.z,d2=dx*dx+dz*dz;
    if(!d2)return false;
    function blocks(o){
      const ox=o.x-cam.x,oz=o.z-cam.z,t=(ox*dx+oz*dz)/d2;
      return t>0&&t<1&&(ox-dx*t)**2+(oz-dz*t)**2<o.r*o.r;
    }
    return typeof ParkRoute==='undefined'||land.obstacles.length<64
      ?land.obstacles.some(blocks):ParkRoute.someInBox(cam.x,cam.z,x,z,blocks);
  }
  let lastFoot=0,vault;
  function advance(dx,dz){
    const x=cam.x+dx,z=cam.z+dz;
    if(!clear(x,z)||typeof FieldDrive!=='undefined'&&FieldDrive.blocksStep?.(x,z))return false;
    if(ParkRoute.passage(cam.x,cam.z,x,z,cam.place,false,belowBridge(x,z))===ParkRoute.BLOCKED){
      cam.steep=true;
      return false;
    }
    cam.x=x;cam.z=z;
    return true;
  }
  // Slide against a curved rail in its local tangent. Try the intended
  // step first, so the gallery door and east entrance stay open.
  function railSlide(dx,dz){
    if(cam.place!==4&&cam.place!==5)return false;
    const t=Shushan.tower;
    if(!t)return false;
    const x=cam.x-t.x,z=cam.z-t.z,r=Math.hypot(x,z);
    if(r<t.deckIn||r>t.stairOut+.42)return false;
    const want=Math.hypot(x+dx,z+dz);
    if(!(r<=t.deckOut&&(want<t.deckIn||want>t.deckOut)||
        r>=t.stairIn&&r<=t.stairOut&&(want<t.stairIn||want>t.stairOut)||
        r>t.stairOut&&want<t.stairOut+.32))return false;
    const a=(x*dz-z*dx)/(r*r);
    if(Math.abs(a)*r<.12*Math.hypot(dx,dz))return false;
    const c=Math.cos(a)-1,s=Math.sin(a);
    return advance(x*c-z*s,z*c+x*s);
  }
  function walk(side,forward,dt,aim,slow=false){
    cam.steep=false;
    const target=Number(cam.crouched);
    cam.stance+=(target-cam.stance)*(reduce?1:-Math.expm1(-dt*12));
    if(Math.abs(cam.stance-target)<.001)cam.stance=target;
    const effort=Math.hypot(side,forward);
    const strideSpeed=TrailGS.active?1.94:3.05,stanceSpeed=1-.44*cam.stance;
    const speed=(aim?(TrailGS.active?.61:.85):strideSpeed)*(slow?.39:1)*stanceSpeed;
    // Mountain meshes store 75 map units per 100 metres. Keep physical
    // speed, gait, stamina and the trip meter independent of scene units.
    const units=unitsPerMetre();
    const step=speed*dt*units/Math.max(1,effort);
    const dx=(side*Math.cos(cam.yaw)+forward*Math.sin(cam.yaw))*step;
    const dz=(side*Math.sin(cam.yaw)-forward*Math.cos(cam.yaw))*step;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));
    const oldX=cam.x,oldZ=cam.z;
    // Only the bay rail supplies a pre-checked vault. Ordinary jumps still
    // obey every footprint. A station change must cancel an in-flight vault.
    if(cam.jumpTime===.62){
      const heading=effort>.1?dx/Math.hypot(dx,dz):Math.sin(cam.yaw);
      vault=land.vault?.(cam.x,cam.z,heading);
    }else if(vault&&(!cam.jumpTime||cam.z!==vault.z||cam.x!==vault.lastX))vault=null;
    if(vault){
      const t=1-Math.max(0,cam.jumpTime-dt)/.62;
      cam.x=vault.lastX=vault.from+(vault.to-vault.from)*t*t*(3-2*t);
    }else for(let i=0;i<n&&effort>0;i++){
      // Test the intended direction first. Slide along solid obstacles,
      // but never split a blocked climb into two easier axis steps.
      if(advance(dx/n,dz/n))continue;
      if(!cam.steep&&railSlide(dx/n,dz/n))continue;
      if(cam.steep||!dx||!dz)break;
      if(!advance(dx/n,0)&&!advance(0,dz/n))break;
    }
    const moved=Math.hypot(cam.x-oldX,cam.z-oldZ)/units;
    cam.blocked=!vault&&effort>.53&&moved*units<step*.1;
    cam.walked+=moved;cam.stride+=moved*3.98;
    cam.y=1.62-.62*cam.stance+footing(cam.x,cam.z);
    if(cam.jumpTime>0){
      cam.jumpTime=Math.max(0,cam.jumpTime-dt);
      const arc=vault?4*vault.height/(.62*.62):4.905;
      cam.y+=arc*cam.jumpTime*(.62-cam.jumpTime);
    }
    // Use actual ground speed for both keyboard and analogue stick movement.
    const pace=Math.min(1,moved/Math.max(dt,.001)/2.75);
    cam.velocityX=(cam.x-oldX)/Math.max(dt,.001);
    cam.velocityZ=(cam.z-oldZ)/Math.max(dt,.001);
    // Compare equivalent stick positions. Crouching already slows the
    // stride, so remove that factor before halving the alarm distance.
    const effortRate=Math.min(1,moved/Math.max(dt,.001)/(strideSpeed*stanceSpeed));
    cam.flushRadius=(flushBase()+.8*effortRate)*(1-.5*cam.stance);
    const w=reduce?0:pace*(1-.35*cam.stance)*(aim?.21*cam.swayFactor*Math.min(1,380/cam.mm):1);
    const k=1-Math.exp(-dt*18);
    cam.sway+=(Math.sin(cam.stride)*.036*w-cam.sway)*k;
    cam.bob+=(-Math.cos(cam.stride*2)*.033*w-cam.bob)*k;
    if(cam.walked<lastFoot)lastFoot=0;
    if(cam.jumpTime>0)lastFoot=cam.walked;
    if(cam.walked-lastFoot>=.79){
      lastFoot=cam.walked;
      const material=groundKind(cam.x,cam.z);
      if(!cam.ride)air?.stir(cam.x,cam.y-1.62+.62*cam.stance,cam.z);
      BirdSound.footstep(material,(aim?.39:.81)*(.4+.6*pace)*(1-.3*cam.stance));
    }
    project();return moved;
  }
  function bearing(x,y,z){
    const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z;
    return {az:angle(Math.atan2(dx,-dz)-(cam.ride?FieldDrive.viewYaw:cam.yaw)),el:Math.atan2(dy,Math.hypot(dx,dz))-cam.pitch,
      range:metres(Math.hypot(dx,dy,dz))};
  }
  // Legacy movement weights, also used by minimal previews without a catalog.
  const motionScale=[.46,.47,.39,.36,.41,.77,.84,.68,.73, .56,.38,.48,.48,.46,.39,1.06,.71,.94,
    .37,.39,.49,.52,.49,.79,.94,.57,.69,.42,.39,.69];
  const lengths=motionScale.slice();
  if(typeof Catalog!=='undefined')Catalog.forEach((entry,id)=>{
    lengths[id]=entry.plateMm/1000;
    if(id<30){Object.assign(birds[id],entry,{motionScale:motionScale[id]});return}
    const [fx,fy]=entry.foot;
    birds.push({...entry,id,fx,fy});
    eyes.push(entry.eye);
  });
  // Drop inactive visitor textures and alpha masks, even on long outings.
  function trim(){
    const live=new Set(Wildlife.ids());
    for(const id of land?.localBirds||[])live.add(id);
    if(typeof Soaring!=='undefined')for(const id of Soaring.ids())live.add(id);
    for(const key of Object.keys(images)){
      const id=Number(key);
      if(!(id>=30)||live.has(id)||images[id].cancel)continue;
      attention?.forget(id);feathers.delete(id);
      const mesh=flockMeshes.get(id);
      if(mesh){
        mesh.traverse(o=>{o.geometry.dispose();o.material.dispose()});
        mesh.removeFromParent();flockMeshes.delete(id);
      }
      for(const [key,r] of rigs){
        if(r.geometry.userData.species!==id)continue;
        const flying=flockMeshes.get(key);
        if(flying){
          const prey=flying.userData.prey;
          if(prey){prey.geometry.dispose();prey.material.dispose()}
          flying.material.dispose();flying.removeFromParent();flockMeshes.delete(key);
        }
        r.geometry.dispose();rigs.delete(key);
      }
      spriteTex.get(id)?.dispose();spriteTex.delete(id);
      delete masks[id];delete images[id];
    }
  }
  const feathers=new Map();
  let flightCenter,attention;
  let restCenter;
  function foldedRig(key,b,im,plate,eye,facing,water,compact){
    const k='folded:'+(im.form?.key??plate)+':'+key+(water?':float':'')+(compact?':small':'');
    if(!rigs.has(k)){
      const rig=BirdFlight.folded(b,im,masks[plate],eye,facing>0,water,compact);
      if(!rig)return null;
      rig.key=k;rigs.set(k,rig);
    }
    return rigs.get(k);
  }
  function owlAlarm(a,t){return attention?.owlAlarm(a,t,cam,screened)??0}
  function pose(b,t,a=Wildlife.sample(b.id,t),key=b.id){
    const id=b.id,model=Wildlife.flightModel(id);
    const plate=key==='mate7'?key:id,im=images[plate];
    const form=im?.form,egretRight=id===6&&!!form?.right;
    const eye=form?.eye??eyes[id], facing=form?1:Wildlife.facing(id);
    if(form){
      b=im.profile??(im.profile={...b,fx:form.foot[0],fy:form.foot[1],eye,right:true});
      // Heng projects the walking direction onto the camera before pose().
      // Keep that projection, reversing the left-facing base art's flip and
      // lean together when the right-facing breeding plate is selected.
      if(egretRight&&a.water?.wading){
        a.flip=!a.flip;
        a.tilt=-a.tilt;
      }else{
        a.flip=a.face!==1;
        if((a.water?.feed||a.water?.shake)&&Wildlife.facing(id)<0)a.tilt=-a.tilt;
      }
    }
    // Secondary actors are dropped from the render list out of frame.
    // Supply their world position without rendering any additional birds.
    if(key!==id&&typeof CallTrail!=='undefined'&&CallTrail.tracks(id,key))CallTrail.locate(a,t);
    const {x,z,wing,air,mode}=a,flight=wing>=0;
    if(a.action?.feeding){
      const side=a.dx*Math.cos(cam.yaw)+a.dz*Math.sin(cam.yaw);
      a.face=side>=0?1:-1;
      a.flip=a.face!==facing;
      a.departFace=a.face;
    }
    // Each perch already describes its contact surface, including GS branches.
    let y=a.y;
    // The image width includes padding, a bent neck and a sloping tail.
    // The articulated rig instead has a unit bill-to-tail axis. Both use
    // the same individual's size, independent of distance or lens.
    const base=(form?form.plateMm/1000:lengths[id])*a.size;
    const body=(form?.length??b.length??lengths[id])*a.size;
    const restH=base*im.height/im.width;
    if(flight||a.gait)attention?.forget(key);
    // Keep off-screen actors in the simulation and the sound field. A phone
    // also skips the resident's mesh outside the view, unless it still owns
    // AF or has a separate effect (a splash can stay behind the bird).
    if((flight||a.gait)&&(key!==id||mobilePreview&&key!==cam.focusKey&&
        !a.spray&&!a.fish&&!a.fromRear&&!a.rear)){
      const p=(flightCenter??=new T.Vector3()).set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
      const d=-p.z,r=4*Math.max(base,body,restH);
      const tx=cam.w/(2*scale()),ty=cam.h/(2*scale());
      if(d+r<.08||Math.abs(p.x)>d*tx+r*Math.hypot(1,tx)||Math.abs(p.y)>d*ty+r*Math.hypot(1,ty)){
        if(key!==id)return {id,key,x,y,z,mode,flight,visible:false,inFrame:false,depth:d};
        return {id,key,x,y,z,mode,flight,air,wing,visible:false,inFrame:false,depth:d,
          guest:a.guest,shared:a.shared,wait:a.wait,gait:a.gait,action:a.action,stage:a.action?.stage};
      }
    }
    if(a.gait){
      const rigKey='ground:'+(form?.key??id)+':'+key;
      let rig=rigs.get(rigKey);
      if(!rig){rig=id===22?BirdFlight.thrush(form):BirdFlight.forager(id,form,base/body);rigs.set(rigKey,rig)}
      const frame=rig.project(a,camera,cam,scale(),body);
      return {id,key,x,y,z,mode,air:0,wing:-1,flight:false,rig,rigKey,length:body,
        guest:false,gait:a.gait,shared:a.shared,wait:a.wait,maskKey:id,action:a.action,stage:a.action?.stage,
        flip:Math.cos(a.gait.heading-cam.yaw)<0,...frame};
    }
    if(flight){
      if(a.fromRear&&images['owl'+id]?.naturalWidth){
        const rigKey='owl-flight:'+key;
        let rig=rigs.get(rigKey);
        if(!rig){rig=BirdFlight.rearOwl(id,true);rigs.set(rigKey,rig)}
        const perch=rigs.get('owl:'+key);
        const frame=rig.project(a,camera,cam,scale(),base,{perchYaw:perch?.perchYaw});
        return {id,key,x,y,z,mode,air,wing,flight,rig,rigKey,length:base,maskKey:id,
          guest:a.guest,shared:a.shared,wait:a.wait,action:a.action,stage:a.action?.stage,...frame};
      }
      const axis=b.plateMm?body:base*flightWidth[model];
      const rigKey='flight:'+(form?.key??id)+':'+key;
      let rig=rigs.get(rigKey);
      const right=facing>0;
      if(!rig){
        rig=BirdFlight.make(b,im,masks[plate],eye,right);
        rigs.set(rigKey,rig);
      }
      const {enter=1}=a.action||{};
      const sign=enter<1?(a.departFace??a.face):a.face;
      const restX=(eye[0]-b.fx)*base*((sign>0)===right?1:-1);
      const restY=(b.fy-eye[1])*restH;
      const length=axis*rig.bodyScale;
      let contact;
      if(a.bearing!=null&&masks[plate]){
        const seat=foldedRig(key,b,im,plate,eye,facing,a.floating);
        if(seat)contact=seat.pose(a,camera,cam,scale(),base,0,false,true);
      }
      const frame=BirdFlight.project(rig,a,camera,cam,scale(),length,restX,restY,restH,contact);
      if(a.submerged)frame.visible=false;
      return {id,key,x,y,z,mode,air,guest:a.guest,wing,flight,rig,rigKey,length,fish:a.fish,spray:a.spray,
        flip:a.dx*Math.cos(cam.yaw)+a.dz*Math.sin(cam.yaw)<0,
        action:a.action,stage:a.action?.stage,shared:a.shared,wait:a.wait,
        maskKey:birds.length+id*3+wing,plate,...frame};
    }
    // Face the bark from either side of the trail, keeping both claws
    // anchored. The same tilt feeds the texture, eye, and inverse AF mask.
    if(a.trunk){
      const side=(a.trunk[0]-x)*Math.cos(cam.yaw)+(a.trunk[1]-z)*Math.sin(cam.yaw);
      a.flip=(side>=0)!==(facing>0);
    }
    const water=a.water,belly=water&&BirdFlight.swimBelly(id);
    if(water&&!water.wading){
      // Project the local path tangent, not the end-to-end chord. Including
      // the depth derivative keeps the sign correct at the edges of the FOV.
      const p=(restCenter??=new T.Vector3()).set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
      const m=camera.matrixWorldInverse.elements;
      const side=(a.dx*m[0]+a.dz*m[8])*(-p.z)+p.x*(a.dx*m[2]+a.dz*m[10]);
      const speed=Math.hypot(a.dx,a.dz);
      if(speed>0){
        a.flip=(side>=0)!==(facing>0);
        a.poseX*=.64+.36*Math.min(1,Math.abs(side)/(speed*Math.max(.01,-p.z)*.54));
      }
      y-=water.feed*(water.dive?restH+base*.58:base*.125);
      // Match the submerged leg length of the close rig even below the
      // articulation threshold, so distant rails do not stand on water.
      if(belly)y-=(b.fy-belly)*restH+base*BirdFlight.swimDepth(water.run);
    }
    const plumage=a.action?.tail!=null||a.action?.crest!=null;
    if((plumage||a.footwork)&&(a.dx||a.dz))a.flip=((a.dx||0)*Math.cos(cam.yaw)+(a.dz||0)*Math.sin(cam.yaw)>0)!==(facing>0);
    const flip=a.flip,w=base*a.poseX,h=restH*a.poseY;
    if(a.rear&&!images['owl'+id]?.naturalWidth)a.rear=false;
    // A bird that fills the finder needs the same joints at 25 m as at
    // 5 m. Cull before posing and ease the extra motion in over 10–41 px.
    const local=(restCenter??=new T.Vector3()).set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    const depth=-local.z,s=scale()/Math.max(.01,depth);
    const sw=s*w,sh=s*h;
    const pivotX=flip?1-b.fx:b.fx,pivotY=b.fy;
    const left=cam.w/2+s*local.x-pivotX*sw,sy=cam.h/2-s*local.y-pivotY*sh;
    const inFrame=depth>.08&&left+sw>0&&left<cam.w&&sy+sh>0&&sy<cam.h;
    const visible=inFrame&&!(water?.dive&&water.feed>=.99);
    let glance=null,tilt=a.tilt;
    if(a.reach&&masks[plate]&&depth>.08){
      const size=s*Math.max(base,restH);
      if(size>10&&Math.abs(s*local.x)<cam.w*.5+size*1.6&&Math.abs(s*local.y)<cam.h*.5+size){
        const compact=size<78,rigKey='bank:'+(form?.key??id)+':'+key+(compact?':small':'');
        let rig=rigs.get(rigKey);
        if(rig===undefined){
          rig=BirdFlight.folded(b,im,masks[plate],eye,facing>0,false,compact,true);
          if(rig)rigs.set(rigKey,rig);
        }
        if(rig){
          const frame=rig.pose(a,camera,cam,scale(),base,reduce?0:Math.min(1,(size-10)/34));
          if(water)water.cut=cam.h/2-s*(local.y+(water.line-y)/Math.max(.01,camera.matrixWorld.elements[5]));
          return {id,key,x,y,z,mode,air,wing,flight:false,rig,rigKey,length:base,plate,water,dx:a.dx,dz:a.dz,
            inFrame:frame.visible,maskKey:id,tree:a.tree,guest:a.guest,shared:a.shared,wait:a.wait,
            fish:a.fish,spray:a.spray,action:a.action,stage:a.action?.stage,flip,...frame};
        }
      }
    }
    if(water?.wading&&(water.strike||water.contact)){
      Fishing.alignStrike(a,b,w,h,gripFor(id,egretRight),camera.matrixWorld.elements);
      tilt=a.tilt;
    }
    if(a.climb&&masks[plate]&&depth>.08){
      const size=s*body;
      if(size>7&&Math.abs(s*local.x)<cam.w*.5+size&&Math.abs(s*local.y)<cam.h*.5+size){
        const compact=size<74,rigKey='bark:'+plate+':'+key+(compact?':small':'');
        let rig=rigs.get(rigKey);
        if(!rig){rig=BirdFlight.climber(b,im,masks[plate],eye,compact);rigs.set(rigKey,rig)}
        const frame=rig.pose(a,camera,cam,scale(),body);
        return {id,key,x,y,z,mode,air,wing,flight:false,clinging:true,rig,rigKey,length:body,plate,
          inFrame:frame.visible,maskKey:id,tree:a.tree,guest:a.guest,shared:a.shared,wait:a.wait,
          action:a.action,stage:a.action?.stage,flip,...frame};
      }
    }
    // The same world-space heading is used at wide angle and in the
    // finder. Keep a cheap silhouette for dots, never skin off-screen.
    if(a.bearing!=null&&!a.reach&&masks[plate]&&!a.rear&&!water?.wading&&!a.action?.feeding&&!a.fish&&
        a.action?.crest==null&&a.action?.probe==null){
      const size=s*Math.max(base,restH);
      if(depth>.08&&size>(water?.run?4:10)&&Math.abs(s*local.x)<cam.w*.5+size&&Math.abs(s*local.y)<cam.h*.5+size){
        const rig=foldedRig(key,b,im,plate,eye,facing,a.floating,size<72);
        if(rig){
          const d=reduce?0:Math.max(0,Math.min(1,(size-10)/31));
          const calling=typeof CallTrail!=='undefined'&&CallTrail.singing?.(id,key);
          const frame=rig.pose(a,camera,cam,scale(),base,d*d*(3-2*d),calling);
          const inFrame=frame.visible;
          if(water){
            const anchor=belly?y:a.y;
            water.cut=cam.h/2-s*(local.y+(water.line-anchor)/Math.max(.01,camera.matrixWorld.elements[5]));
            if(water.dive&&water.feed>=.99)frame.visible=false;
          }
          return {id,key,x,y:a.y,z,mode,air,wing,flight:false,rig,rigKey:rig.key,length:base,plate,
            heading:a.bearing,water,dx:a.dx,dz:a.dz,inFrame,maskKey:id,tree:a.tree,guest:a.guest,
            nibble:a.footwork?.bite!=null?a.footwork:undefined,
            shared:a.shared,wait:a.wait,action:a.action,stage:a.action?.stage,flip,...frame};
        }
      }
    }else if(!reduce&&!water&&!a.action?.feeding&&(
        (x-cam.x)**2+(z-cam.z)**2<169||a.owlPhase!=null&&inFrame&&Math.max(sw,sh)>12)){
      const owl=Wildlife.owlStop(id)!=null;
      if(owl||b.motionScale<=.6&&!/(鹭|鹳|鹬|鸥|鸭|鹤|雁|鸬鹚|䴙䴘)$/.test(b.name)){
        attention??=BirdFlight.attention();
        glance=attention.look(key,id,a,t,cam,eye,restH/base,facing,owl,screened,(b.fy-eye[1])*restH,b);
      }
    }else attention?.forget(key);
    if(a.rear&&!reduce){
      const rigKey='owl:'+key;
      let rig=rigs.get(rigKey);
      if(!rig){rig=BirdFlight.rearOwl(id);rigs.set(rigKey,rig)}
      const frame=rig.project(a,camera,cam,scale(),base,glance);
      return {id,key,x,y,z,mode,air,wing,flight:false,guest:a.guest,shared:a.shared,wait:a.wait,
        rig,rigKey,length:base,maskKey:id,glance,stage:glance?.stage,tree:a.tree,...frame};
    }
    if(a.action?.sunning!=null&&inFrame&&!reduce&&Math.max(sw,sh)>12){
      // The darter turns above its outstretched wings without tilting the feet.
      glance=feathers.get(key);
      if(!glance||!glance.sunning)feathers.set(key,glance=BirdFlight.darter(eye,restH/base));
      const n=a.action.sunning;
      glance.project(.38*n,.12*n,.17*n,.029*n,null,.034*n);
    }
    if(plumage){
      if((x-cam.x)**2+(z-cam.z)**2<32**2||cam.aiming){
        glance=feathers.get(key);
        if(!glance||glance.eye!==eye)feathers.set(key,glance=BirdFlight.plumage(id,eye));
        glance.project(a.action);
      }
    }
    if(a.action?.probe>0){
      const rig=im.probe??=Fishing.probe(id,b.fx,b.fy,eye,restH/base);
      rig.project(a.action.probe,a.action.side);
      glance=rig;
    }
    let [ex,ey]=glance?.eye||eye;
    // A bird leans about its feet. Use the same transform for the texture,
    // the eye and the inverse AF mask so it never slides off the perch.
    if(tilt){
      const c=Math.cos(tilt),s=Math.sin(tilt),dx=ex-b.fx,dy=(b.fy-ey)*h/w;
      ex=b.fx+dx*c-dy*s;ey=b.fy-(dx*s+dy*c)*w/h;
    }
    const primary=[flip?1-ex:ex,ey];
    const other=glance?.far||BirdFlight.otherPupil(id);
    // Mirroring swaps the physical eyes. Order them in finder space.
    const pair=other?(flip?[[1-other[0],other[1]],primary]:[primary,[...other]]):null;
    // The billboard's up vector is the lens up axis. Intersect it with
    // the actual water plane, so AF and the rendered silhouette agree.
    if(water)water.cut=cam.h/2-s*(local.y+(water.line-y)/Math.max(.01,camera.matrixWorld.elements[5]));
    return {id,key,x,y,z,mode,air,visible,water,egretRight,glance,fish:a.fish,spray:a.spray,inFrame,dx:a.dx,dz:a.dz,depth,guest:a.guest,wing,flight,flip,width:w,height:h,pivotX,pivotY,
      action:a.action,stage:a.action?.stage??glance?.stage,tree:a.tree,clinging:!!a.trunk,tilt,shared:a.shared,wait:a.wait,
      left,sy,sw,sh,cx:left+sw*.5,cy:sy+sh*.5,maskKey:id,plate,pair,eye:pair?pair[0]:primary};
  }
  // Independent routes (family flocks, shared rooms, swimmers) can
  // intersect between seats. Resolve real 3D conflicts once for drawing,
  // focus, photos and sound. A distant bird behind another is still real.
  function separate(group){
    const all=group.offscreen?group.concat(group.offscreen):group;
    const priority=b=>b.caseBird?5:b.key===cam.focusKey?4:
      typeof CallTrail!=='undefined'&&CallTrail.tracks(b.id,b.key)?3:b.flight?0:1;
    // Compare the projected bodies of close neighbours only. Birds on
    // separate depth planes, passing flights and small edge contacts remain.
    function stacked(a,b){
      if(!a.visible||!b.visible||a.flight||b.flight||a.depth<=0||b.depth<=0||
        Math.abs(a.depth-b.depth)>Math.min(4,.24*Math.min(a.depth,b.depth)))return false;
      const w=Math.min(a.left+a.sw,b.left+b.sw)-Math.max(a.left,b.left);
      if(!(w>0))return false;
      const h=Math.min(a.sy+a.sh,b.sy+b.sh)-Math.max(a.sy,b.sy);
      const area=a.sw*a.sh,other=b.sw*b.sh;
      return h>0&&w*h>Math.max(.58*Math.min(area,other),.29*Math.max(area,other));
    }
    let excluded;
    for(let i=0;i<all.length;i++){
      const a=all[i];
      if(excluded?.has(a))continue;
      for(let j=0;j<i;j++){
        const b=all[j],dx=a.x-b.x,dz=a.z-b.z,dy=a.y-b.y;
        if(Math.abs(dx)>5||Math.abs(dz)>5||Math.abs(dy)>5||excluded?.has(b))continue;
        const r=Math.min(1.6,.49*((a.width||lengths[a.id]||.45)+(b.width||lengths[b.id]||.45)));
        if(dx*dx+dz*dz+4*dy*dy>=r*r&&!stacked(a,b))continue;
        excluded??=new Set();
        const diff=priority(a)-priority(b);
        const lose=diff>0||diff===0&&a.visible&&(!b.visible||a.depth<b.depth)?b:a;
        excluded.add(lose);
        if(lose===a)break;
      }
    }
    if(!excluded)return group;
    const keep=b=>!excluded.has(b),out=group.filter(keep);
    if(group.offscreen)out.offscreen=group.offscreen.filter(keep);
    return out;
  }
  function flock(t,notify){
    project();
    // Exclude remote owls from the finder, thermal view, AI and call picker.
    const group=[];
    for(const id of Wildlife.ids())if(Wildlife.nearby(id,cam))group.push(pose(birds[id],t));
    if(Wildlife.paired&&images[7]?.naturalWidth){
      if(!companionRequested){
        companionRequested=true;
        preload(['mate7'],'low').catch(()=>{});
      }
      if(masks.mate7){
        const b=pose(birds[7],t,Wildlife.mate(t),'mate7');
        if(b.visible)group.push(b);
      }
    }
    const roost=land?.roost;
    if(roost){
      if(!Wildlife.shared)roost.step(t,cam,screened,notify,cam.place===5?owlAlarm:null);
      for(let i=0;i<roost.members.length;i++){
        const perch=roost.members[i],local=perch.west||perch.roam;
        const stop=local?null:Shushan.stations[perch.stop];
        // The station selects a local flock, never the lifetime of a bird
        // already in the viewfinder. Include both ends of the actual flight.
        const radius=60,r2=radius*radius;
        if(!images[perch.id]?.naturalWidth)continue;
        if((local||(cam.x-stop.x)**2+(cam.z-stop.z)**2>r2)&&
          (cam.x-perch.home[0])**2+(cam.z-perch.home[2])**2>r2&&
          (cam.x-perch.refuge[0])**2+(cam.z-perch.refuge[2])**2>r2&&
          (!perch.inSight||perch.flock&&!perch.trip)&&cam.focusKey!==perch.key&&
          !(typeof CallTrail!=='undefined'&&(CallTrail.tracks(perch.id,perch.key)||CallTrail.singing?.(perch.id,perch.key))))continue;
        const a=Wildlife.roomMember(perch,i);
        // Local foraging trips can start quietly, without a wings audio cue.
        if(!Wildlife.shared&&a.trip?.start===t&&a.trip.from){
          const from=a.trip.from;
          air?.stir(from[0],from[1],from[2],t,true);
        }
        // Only the simulation tick can send a request. Rendering a photo
        // or rechecking focus must never trigger another shared flight.
        if(notify&&Wildlife.shared)Wildlife.checkShared(a,cam,screened,notify,LiveRoom.launch);
        const b=pose(birds[a.id],t,roost.sample(a,Wildlife.roomTime??t,cam),a.key);
        perch.inSight=b.inFrame||b.visible||!!b.spray;
        if(b.visible||b.spray||b.water&&b.inFrame)group.push(b);
        // Keep the already sampled perch within earshot when turning away.
        // It must not enter the AF, photographer AI or drawing lists.
        else if(b.id!=null)(group.offscreen??=[]).push(b);
      }
    }
    if(land?.fishers&&images[6]?.naturalWidth)for(const fisher of land.fishers){
      fisher.step(t,cam);
      const sample=fisher.sample(t,cam,Wildlife,reduce);
      if(sample){
        const b=pose(birds[6],t,sample,fisher.key);
        if(b.visible)group.push(b);
        else if(b.id!=null)(group.offscreen??=[]).push(b);
      }
    }
    if(land?.parents&&images[22]?.naturalWidth)land.parents(Wildlife.roomTime??t,cam,(a,key)=>{
      const b=pose(birds[22],t,a,key);
      if(b.visible)group.push(b);
      else if(b.id!=null)(group.offscreen??=[]).push(b);
    });
    land?.thicket?.(Wildlife.roomTime??t,cam,(id,a,key)=>{
      if(!images[id]?.naturalWidth)return;
      const b=pose(birds[id],t,a,key);
      // Keep a bearing for listening even outside the flight frustum.
      if(b.id==null)Object.assign(b,{id,key,x:a.x,y:a.y,z:a.z,flight:true,depth:-1});
      b.grove=true;
      group.push(b);
    });
    if(cam.place===6)Ferry.flock(group,t,pose,birds,id=>images[id]?.naturalWidth&&masks[id]);
    if(typeof RescueScene!=='undefined'&&RescueScene.active){
      const a=RescueScene.sample(t);
      if(a&&images[a.id]?.naturalWidth&&masks[a.id]){
        const b=pose(birds[a.id],t,a,a.key);
        if(b.visible){b.caseBird=true;group.push(b)}
      }
    }
    if(typeof Soaring!=='undefined')Soaring.append(group,t,cam,pose,birds);
    if(notify)for(const b of group)if(b.spray&&b.spray.age<=.13)BirdSound.splash?.(cam,b.spray);
    return separate(group).sort((a,b)=>b.depth-a.depth);
  }
  function launch(b,t,emit){
    if(b.key==='mate7')return Wildlife.launch(7,t,cam,emit);
    if(land.fishers)for(const visitor of land.fishers)if(b.key===visitor.key)return visitor.launch(t,emit);
    if(b.grove)return land?.flushSmall?.(b.key,t,emit);
    if(b.shared)return !b.wait&&LiveRoom.launch(b.id);
    return b.key===b.id?Wildlife.launch(b.id,t,cam,emit):land.roost?.launch(b.key,t,emit);
  }
  function blocked(probe){
    if(land.blocksBoat?.(probe))return true;
    return land.blockedRay?land.blockedRay(probe):land.occluders.some(o=>probe.intersectObject(o,false).length);
  }
  function peerSight(p,b){
    const eye=new T.Vector3(p.x,footing(p.x,p.z)+1.6-.56*(p.stance||0),p.z);
    const ray=new T.Vector3(b.x,b.y,b.z).sub(eye),limit=ray.length()-.06;
    const probe=new T.Raycaster(eye,ray.normalize(),.02,limit);
    return !blocked(probe);
  }
  function onBird(b,x,y){
    if(!b.visible||!insideMask(b,x,y))return false;
    centerRay.set(2*x/cam.w-1,1-2*y/cam.h);
    occlusion.setFromCamera(centerRay,camera);
    occlusion.far=b.depth*Math.hypot(1,(x-cam.w/2)/scale(),(y-cam.h/2)/scale())-.035;
    // Only test moving foreground geometry after a bird mask hit. Never
    // focus through a photographer or a vehicle, including in a saved JPEG.
    return !blocked(occlusion)&&!(typeof RescueScene!=='undefined'&&RescueScene.blocks(occlusion))&&!window.PeerDemo?.blocks(occlusion)&&!window.FieldDrive?.blocks(occlusion);
  }
  function eyeVisible(b,frame,crop=1){
    if(b.eyeHidden)return false;
    if(!b.pair)return clearEye(b,b.eye,frame,crop);
    for(const point of b.pair){
      if(!clearEye(b,point,frame,crop))continue;
      b.eye=point;b.bodyFocus=false;
      return true;
    }
    if(b.body&&clearEye(b,b.body,frame,crop)){
      b.eye=b.body;b.bodyFocus=true;
      return true;
    }
    return false;
  }
  // Probe the real silhouette after a blocked eye. Keep the anatomical eye
  // intact so turning birds can reacquire it, even within the same frame.
  const torsoPoints=[[.5,.5],[.42,.54],[.58,.54],[.5,.39],[.5,.64]];
  function focusPoint(b,frame,crop=1){
    if(!b.visible)return false;
    if(eyeVisible(b,frame,crop)){
      b.focusAnchor=b.eye;
      b.bodyFocus=!!b.body&&b.eye===b.body;
      return true;
    }
    let point=torsoPoints.find(p=>clearEye(b,p,frame,crop));
    if(!point){
      const [sx,sy]=sight();
      if(Math.abs(sx-b.cx)>=b.sw*.5||Math.abs(sy-b.cy)>=b.sh*.5)return false;
      point=[(sx-b.left)/b.sw,(sy-b.sy)/b.sh];
      if(!clearEye(b,point,frame,crop))return false;
    }
    b.focusAnchor=point;b.bodyFocus=true;
    return true;
  }
  function clearEye(b,point,frame,crop){
    const x=b.left+b.sw*point[0],y=b.sy+b.sh*point[1];
    if(Math.abs(x-cam.w/2)>=cam.w*crop*.5||Math.abs(y-cam.h/2)>=cam.h*crop*.5||!onBird(b,x,y))return false;
    return !frame.some(o=>o.visible&&o.depth<b.depth&&insideMask(o,x,y));
  }
  function texture(b){
    const key=b.rig?.plumage??b.plate??b.id;
    if(spriteTex.has(key))return spriteTex.get(key);
    const im=images[key];
    const tex=new T.Texture(im);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
    spriteTex.set(key,tex);return tex;
  }
  // The depth buffer keeps the focus plane sharp. Aperture samples in the
  // background are rejected at depth discontinuities to avoid halos on birds.
  let optics,warmed=false,programsReady=false,still,releaseStill;
  function dropStill(){
    if(!still)return;
    clearTimeout(releaseStill);
    if(optics.target===still)selectLens(optics.preview);
    still.dispose();still=null;
  }
  function makeTarget({width,height}){
    // Mip levels integrate the gaps between samples on large discs.
    const target=new T.WebGLRenderTarget(width,height,{
      colorSpace:T.SRGBColorSpace,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    });
    target.depthTexture=new T.DepthTexture(width,height);
    return target;
  }
  function selectLens(target){
    optics.target=target;
    optics.uniforms.picture.value=target.texture;
    optics.uniforms.depth.value=target.depthTexture;
  }
  function lensPass(capture,size){
    if(!optics){
      const target=makeTarget(canvas);
      const uniforms={
        invert:{value:false},hiddenRows:{value:0},thermal:{value:false},quick:{value:false},picture:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:new T.Vector2()},
        flow:{value:new T.Vector2()},cap:{value:1},taps:{value:16},glass:{value:new T.Vector2(1,1)},
        eye:{value:new T.Vector4()},plume:{value:false},
        limits:{value:new T.Vector2(camera.near,camera.far)},spot:{value:new T.Vector2()},focus:{value:0},aperture:{value:0},tint:{value:new T.Vector3(1,1,1)}
      };
      const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
        // Desktop always uses the complete disk. Keep its loop bound and
        // tap spacing constant so the GPU can schedule depth reads ahead.
        defines:{VARIABLE_TAPS:Number(mobilePreview)},
        // WebGL reads from the bottom row. Flip UVs only for the photo
        // target so the JPEG encoder gets upright rows without a CPU copy.
        vertexShader:'uniform bool invert;varying vec2 tex;void main(){tex=vec2(uv.x,invert?1.-uv.y:uv.y);gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:`
          varying vec2 tex;
          uniform bool thermal,plume,quick;
          uniform sampler2D picture,depth;
          uniform vec2 pixel,limits,flow;
          uniform float focus,aperture,cap,hiddenRows;
          uniform vec2 spot;
          #if VARIABLE_TAPS
          uniform int taps;
          #else
          const int taps=16;
          #endif
          uniform vec2 glass;
          uniform vec3 tint;
          uniform vec4 eye;
          float distanceAt(vec2 p){
            float d=texture2D(depth,p).r;
            return limits.x*limits.y/(limits.y-d*(limits.y-limits.x));
          }
          void main(){
            // Leave the canvas clear full-size for tile-based GPUs.
            if(gl_FragCoord.y<hiddenRows){gl_FragColor=vec4(0.,0.,0.,1.);return;}
            if(quick){
              gl_FragColor=vec4(textureLod(picture,tex,0.).rgb,1.);
              #include <colorspace_fragment>
              return;
            }
            if(thermal){
              vec3 base=textureLod(picture,tex,0.).rgb;
              float grey=sqrt(dot(base,vec3(.21,.72,.07)));
              float nearField=1./(1.+.065*distanceAt(tex));
              float value=clamp(.62*grey+.3*nearField,0.,1.);
              vec3 cold=mix(vec3(.003,.006,.024),vec3(.046,.079,.21),smoothstep(0.,.56,value));
              cold=mix(cold,vec3(.32,.49,.62),smoothstep(.4,1.,value));
              gl_FragColor=vec4(cold*(1.-.75*dot(tex-.5,tex-.5)),1.);
              #include <colorspace_fragment>
              return;
            }
            // When no eye is tracked, focus at the actual depth under the
            // selected AF point, including transparent foliage and splats.
            float plane=focus>0.?focus:max(.35,distanceAt(spot));
            float pupil=aperture/plane;
            // A single projection keeps the wings continuous across the frame.
            // Sample the existing mip chain instead of another camera or blur pass.
            vec2 edge=abs(tex*2.-1.);
            if(any(greaterThan(edge,glass))){
              float k=smoothstep(glass.x,1.,max(edge.x,edge.y));
              float defocus=smoothstep(.02,.33,abs(distanceAt(tex)-plane)/max(.1,plane));
              vec3 side=textureLod(picture,tex,.78+1.05*k+1.14*defocus).rgb*tint;
              gl_FragColor=vec4(side*(.86-.28*k),1.);
              #include <colorspace_fragment>
              return;
            }
            float z=distanceAt(tex);
            // A common physical focus plane for meshes, splat depths and
            // plumage. Ignore tiny surface / depth quantisation differences.
            float delta=abs(z-plane);
            float coc=pupil*max(delta-.022,0.)/max(z,.05);
            float radius=coc*inversesqrt(1.+coc*coc/(cap*cap));
            vec2 smear=flow*smoothstep(.008,.038,delta);
            // Estimate the relief of the distant wing and trailing tail on
            // the photographed plane. Both eye and grip stay at focal depth.
            if(eye.z>0. && delta<.006){
              vec2 q=(tex-eye.xy)*eye.zw;
              float tissue=smoothstep(.27,.82,abs(q.x))*(.74+.26*smoothstep(.05,.6,abs(q.y)));
              float soft=min(1.9,pupil*.078/z)*tissue;
              radius=max(radius,soft);
            }
            vec3 c=textureLod(picture,tex,0.).rgb;
            float lengthPx=length(smear);
            if(radius>.55||lengthPx>1.){
              vec2 dir=vec2(1.,0.);float weight=1.;
              mat2 rot=mat2(-.73737,.67549,-.67549,-.73737);
              float lod=clamp(log2(max(1.,radius*(taps<16 ? .48 : .36)+lengthPx*.045)),0.,2.5);
              // A coarse background mip can include the brighter feathers
              // at the silhouette even when the depth tap is behind them.
              if(plume&&z>plane&&length((tex-eye.xy)*eye.zw)<1.3)lod=0.;
              for(int i=0;i<16;i++){
                #if VARIABLE_TAPS
                if(i>=taps)break;
                #endif
                float t=(float(i)+.5)/float(taps);
                vec2 uv=tex+pixel*(dir*radius*sqrt(t)+smear*(fract(t*7.)-.5));
                float sampleZ=distanceAt(uv);
                // Refuse *in-focus* silhouettes on either side of the
                // subject, even for a foreground grass blade in front of it.
                float keep=smoothstep(.15,.67,abs(sampleZ-plane)/max(.025,min(delta,plane*.4)));
                if(delta<.006)keep=1.-smoothstep(.007,.022,abs(sampleZ-plane));
                float level=lod*smoothstep(.02,.12,abs(sampleZ-plane)/plane);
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
      optics={screen,target,preview:target,uniforms,material,ortho:new T.OrthographicCamera(-1,1,1,-1,0,1)};
    }
    // Reuse one full-size target for a burst, leaving the preview's
    // colour, depth and framebuffer intact. Give it back after the press.
    const {preview}=optics;
    if(capture&&(preview.width!==size.width||preview.height!==size.height)){
      still??=makeTarget(size);
      selectLens(still);
      clearTimeout(releaseStill);
      releaseStill=setTimeout(dropStill,650);
    }else selectLens(preview);
    optics.target.setSize(size.width,size.height);
    return optics;
  }
  // Simulated false colour. Reuse the live lens depth, including foliage and
  // terrain. Only the actual bird geometry gets a warm pass, never its box.
  const warmBirds=new T.Scene();
  function heatMap(target){
    let count=0;
    for(const mesh of flockMeshes.values()){
      if(!mesh.visible)continue;
      let copy=warmBirds.children[count++];
      if(!copy){
        const material=new T.ShaderMaterial({
          uniforms:{line:{value:-1000},plumage:{value:null},depth:{value:target.depthTexture},size:{value:new T.Vector2()}},
          side:T.DoubleSide,depthTest:false,depthWrite:false,
          vertexShader:`
            varying vec2 tex;
            varying float altitude;
            void main(){
              altitude=(modelMatrix*vec4(position,1.)).y;
              tex=uv;
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
          fragmentShader:`
            varying vec2 tex;
            varying float altitude;
            uniform float line;
            uniform sampler2D plumage,depth;
            uniform vec2 size;
            void main(){
              vec4 bird=texture2D(plumage,tex);
              if(altitude<line || bird.a<.105 || gl_FragCoord.z>texture2D(depth,gl_FragCoord.xy/size).r+.000001)discard;
              float heat=clamp(.22+sqrt(dot(bird.rgb,vec3(.3,.55,.15)))*1.32,0.,1.);
              vec3 colour=mix(vec3(1.,.065,.006),vec3(1.,.69,.055),smoothstep(.1,.75,heat));
              gl_FragColor=vec4(mix(colour,vec3(1.,.97,.69),smoothstep(.65,1.,heat)),1.);
              #include <colorspace_fragment>
            }`
        });
        copy=new T.Mesh(mesh.geometry,material);
        copy.matrixAutoUpdate=false;copy.frustumCulled=false;
        warmBirds.add(copy);
      }
      copy.visible=true;copy.geometry=mesh.geometry;copy.matrix.copy(mesh.matrixWorld);
      copy.matrixWorldNeedsUpdate=true;
      const u=copy.material.uniforms;
      u.line.value=mesh.userData.line?.value??-1000;
      u.plumage.value=mesh.material.map;u.size.value.set(target.width,target.height);
    }
    for(let i=count;i<warmBirds.children.length;i++)warmBirds.children[i].visible=false;
    const clear=renderer.autoClear;
    renderer.autoClear=false;
    try{renderer.render(warmBirds,camera)}finally{renderer.autoClear=clear}
  }
  let daylight,lightError=false;
  function dropLight(){
    daylight?.dispose();daylight=null;lightError=false;
  }
  function wideView(output){
    if(output)copyFrame(output,scene,camera);
    else renderer.render(scene,camera);
  }
  function daylightView(t,capture,output){
    try{
      daylight??=FieldLight.create(renderer,scene,camera,cam,mobilePreview,reduce);
      daylight.draw(t,lensPass(capture,output||canvas).target,FramePace.atMinimum&&!capture,flockMeshes,air?.woodland||0,
        output?(screen,lens)=>copyFrame(output,screen,lens):null);
    }catch(error){
      renderer.setRenderTarget(null);
      dropLight();lightError=true;
      console.warn('Sunlight unavailable',error);
      wideView(output);
    }
  }
  // Both framebuffer variants are needed. Resizing a warmed target or
  // changing the adaptive pixel ratio doesn't invalidate shader programs.
  function compileLens(){
    if(!restSample){
      // Some birds fly into the frustum only after the terrain is ready.
      // Compile their articulated, perched, shadow and food materials too.
      restSample=new T.Mesh(new T.PlaneGeometry(1,1),restMaterial(new T.Texture()));
      restSample.add(footShadow());
      const map=restSample.material.map,side=T.DoubleSide;
      const sample=material=>{
        const mesh=new T.Mesh(new T.PlaneGeometry(),material);
        restSample.add(mesh);
        return mesh;
      };
      sample(rigMaterial(map));
      // Include both the articulated and resting waterline shaders.
      if(land.lakeLife){
        clipWater(sample(rigMaterial(map)));
        clipWater(sample(restMaterial(map)));
      }
      sample(new T.MeshBasicMaterial());
      sample(new T.MeshBasicMaterial({side}));
      sample(new T.MeshBasicMaterial({side,vertexColors:true}));
      // A new insect replaces the previous one as the player walks.
      // Retain just their common shader variants, not the old models.
      if(typeof FieldInsects!=='undefined'){
        sample(new T.MeshPhongMaterial({side,vertexColors:true}));
        sample(new T.MeshPhongMaterial({side,vertexColors:true,map,bumpMap:map}));
        sample(new T.MeshPhongMaterial({map,side,transparent:true,alphaTest:.06,forceSinglePass:true}));
        sample(new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
        const trace=new T.MeshBasicMaterial({map,side,transparent:true,depthWrite:false,forceSinglePass:true});
        restSample.add(new T.InstancedMesh(new T.PlaneGeometry(),trace,1));
      }
    }
    renderer.compile(restSample,camera,scene);
    for(const sample of land.lensSamples||[])renderer.compile(sample,camera,scene);
    if(land.lakeLife?.feeding){
      const {ring,splash}=sprays[0]??=Fishing.effects(scene);
      renderer.compile(ring,camera,scene);
      renderer.compile(splash,camera,scene);
    }
  }
  function viewfinder(t,group,locked,settling,capture,eyecup,lift,output){
    const observe=cam.mm<=wide+2||cam.binocular;
    const thermal=!!cam.thermal&&!capture;
    const enabled=highPreview&&renderer.capabilities.isWebGL2&&typeof FieldLight!=='undefined'&&
      FieldLight.enabled&&FieldLight.supported(cam.place);
    if(!enabled&&(daylight||lightError))dropLight();
    // Only the original two landscape views need a full pass in the open.
    // Keep the light cache alive across gaps in the trees.
    const lit=enabled&&!lightError&&!cam.aboard&&(FieldLight.landscape(cam.place)||air?.woodland>0);
    const landscape=lit&&observe&&!thermal&&!cam.binocular&&lift==null&&!eyecup;
    if(landscape&&(warmed||capture)){daylightView(t,capture,output);return}
    // Before the eyecup opens the moving camera body covers the centre.
    // Keep the real perspective changing, deferring depth blur until visible.
    const moving=mobilePreview&&!capture&&lift!=null;
    // A lit walk already uses the lens framebuffer. During the lift, stay
    // on its warm shader variants and show just one unfiltered colour tap.
    const quick=lit&&!thermal&&!capture&&lift!=null&&(observe||moving&&lift<.65);
    if(!renderer.capabilities.isWebGL2||(!quick&&(observe||moving&&lift<.65)&&(warmed||capture)&&!thermal)){
      wideView(output);return;
    }
    // Offscreen lighting and the depth pass generate different WebGL programs
    // from the wide view. Execute both once behind the map cover. Merely
    // compiling still leaves lazy linking, buffer creation and the first
    // texture binds until the player's first lift on some drivers.
    const {screen,target,uniforms,ortho}=lensPass(capture,output||canvas);
    uniforms.invert.value=!!output?.isWebGLRenderTarget;
    uniforms.thermal.value=thermal;
    uniforms.quick.value=quick;
    // The live depth pass can use fewer samples. Still images and flying
    // bursts use the complete aperture, even on the lightest preview tier.
    const live=mobilePreview&&!capture;
    const reduced=FramePace.scale<1;
    uniforms.taps.value=!live?16:moving&&lift<.92?6:highPreview?(reduced?12:16):(reduced?8:10);
    uniforms.glass.value.setScalar(eyecup&&!capture?cam.frame:1);
    uniforms.limits.value.set(camera.near,camera.far);
    uniforms.pixel.value.set(1/target.width,1/target.height);
    const [sx,sy]=sight();
    // A tracked pupil can lie past the crop during a pan. Retain its
    // depth and streak when projected, skip only unprojected sound cues.
    let subject=group.find(o=>o.eye&&(o.key===locked||locked==null&&o.afSubject));
    for(let i=group.length-1;!subject&&i>=0;i--){
      if(onBird(group[i],sx,sy))subject=group[i];
    }
    const progress=locked===null?settling:1;
    uniforms.spot.value.set(sx/cam.w,1-sy/cam.h);
    uniforms.focus.value=subject?(subject.focusAnchor?.plane??subject.eye.plane??subject.depth)*(.64+.36*progress):0;
    if(!subject&&locked==null&&!observe&&typeof FieldInsects!=='undefined'){
      const near=FieldInsects.focusDistance(sx,sy,8.6);
      if(near<8.6)uniforms.focus.value=near;
    }
    uniforms.tint.value.fromArray(cam.tint);
    // Project the entrance pupil (metres) at the focused range. The
    // gradual cap keeps the sample budget constant even at 800 mm.
    const f=CameraKit.aperture(cam.mm);
    const pupil=cam.mm/(1000*f*(CameraKit.optic?.factor||1));
    uniforms.aperture.value=scale()*cam.dpr*pupil*.5*
      clamp((cam.mm-wide)/138,0,1);
    uniforms.cap.value=clamp(target.height*.016,6,16);
    uniforms.plume.value=!!subject?.rig?.plumage;
    const eye=uniforms.eye.value;
    if(subject&&locked!=null&&!subject.bodyFocus){
      eye.set((subject.left+subject.sw*subject.eye[0])/cam.w,1-(subject.sy+subject.sh*subject.eye[1])/cam.h,
        cam.w/subject.sw,cam.h/subject.sh);
    }else eye.set(0,0,0,0);
    const flow=uniforms.flow.value;
    if(cam.streak&&subject?.flight&&locked!=null){
      flow.set(...cam.streak).multiplyScalar(cam.dpr).clampLength(0,target.height*.052);
    }else flow.set(0,0);
    // The opaque finder deck covers the bottom 19% on both layouts. Keep
    // the full frame for photos, video, transitions, dot sights and thermal.
    const housing=!capture&&eyecup&&!observe&&!thermal&&!window.FieldMedia?.busy&&
      canvas.parentElement.dataset.finder==='evf';
    const hiddenRows=housing?Math.floor(target.height*.18):0;
    uniforms.hiddenRows.value=hiddenRows;
    // Leave the blur kernel and the full vertical pan trail in the source.
    const bottom=Math.max(0,hiddenRows-24-Math.ceil(Math.abs(flow.y)*.5));
    target.scissorTest=bottom>0;
    if(bottom)target.scissor.set(0,bottom,target.width,target.height-bottom);
    renderer.setRenderTarget(target);
    // Thermal only samples level 0. Allocate the full chain as usual, but
    // skip rebuilding it until the next optical frame.
    if(thermal||quick)target.texture.generateMipmaps=false;
    try{
      if(!programsReady)compileLens();
      renderer.render(scene,camera)
    }finally{
      if(thermal||quick)target.texture.generateMipmaps=true;
      renderer.setRenderTarget(null);
      if(bottom){target.scissorTest=false;target.scissor.set(0,0,target.width,target.height)}
    }
    if(!programsReady){
      compileLens();
      // Three r160 defers uniform and attribute queries to the first draw.
      // Resolve ready programs under the cover, without waiting for a link.
      if(renderer.extensions.has('KHR_parallel_shader_compile')){
        for(const program of renderer.info.programs)if(program.isReady())program.getUniforms();
      }
      programsReady=true;
    }
    // Offscreen sRGB conversion uses a different fragment program. Warm
    // it once under the loading cover, using only a few pixels.
    if(!warmed&&!optics.printReady){
      const sample=new T.WebGLRenderTarget(4,4,{colorSpace:T.SRGBColorSpace,depthBuffer:false});
      renderer.setRenderTarget(sample);
      try{renderer.render(screen,ortho);optics.printReady=true}
      finally{renderer.setRenderTarget(null);sample.dispose()}
    }
    if(output&&!output.isWebGLRenderTarget)copyFrame(output,screen,ortho);
    else{
      if(output)renderer.setRenderTarget(output);
      try{renderer.render(screen,ortho)}finally{if(output)renderer.setRenderTarget(null)}
    }
    warmed=true;
    // Keep the actual observation image, including the direct splat pass.
    if(thermal)heatMap(target);
    else if(landscape)daylightView(t,capture);
    else if(observe&&!quick)renderer.render(scene,camera);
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
  const light=[0xf1f4e9,0xfff6f0,0xffefda,0xffe6ce,0xfff5dd,0xb2c6ef,0xfff5e5,0xfffcf1,0xfff9eb];
  // Pool water rings across species and sites. A dive leaves a faint
  // expanding disturbance even while the subject is entirely out of sight.
  const wakes=[],sprays=[],minnows=[],footfalls=[],ringShapes=[];
  // A running bird leaves separate footprints in the water. Pack the rings
  // and ballistic droplets into one lazy draw, rebuilt from contact ages so
  // a second exposure never emits another splash or moves the previous one.
  function stepFoam(){
    const g=new T.BufferGeometry(),sides=24,drops=7,limit=6;
    const n=limit*(sides*2+drops*6);
    const pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
    const tint=new T.BufferAttribute(new Uint8Array(n*4),4,true).setUsage(T.DynamicDrawUsage);
    const idx=new Uint16Array(limit*(sides*6+drops*24));
    g.setAttribute('position',pos);g.setAttribute('color',tint);
    g.setIndex(new T.BufferAttribute(idx,1).setUsage(T.DynamicDrawUsage));
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:0xdaf5fc,transparent:true,
      vertexColors:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));
    mesh.name='踏水 · 足迹';mesh.frustumCulled=false;scene.add(mesh);
    const rim=Array.from({length:sides},(_,i)=>[Math.cos(i*2*Math.PI/sides),Math.sin(i*2*Math.PI/sides)]);
    let count,used;
    function point(x,y,z,alpha){
      pos.setXYZ(count,x,y,z);tint.setXYZW(count++,1,1,1,alpha);
    }
    function quad(a,b,c,d){
      idx[used++]=a;idx[used++]=b;idx[used++]=c;
      idx[used++]=c;idx[used++]=d;idx[used++]=a;
    }
    function update(steps,close){
      used=count=0;
      const origin=mesh.position;
      origin.set(steps[0].x,steps[0].y,steps[0].z);
      for(let j=0;j<Math.min(steps.length,limit);j++){
        const {x,y,z,age,dx,dz,side,power}=steps[j];
        if(age<0||age>=.58)continue;
        const px=x-origin.x,py=y-origin.y+.012,pz=z-origin.z;
        const r=.024+age*(.24+.19*power),width=.011-.012*age;
        const alpha=(reduce?.27:.71)*(.6+.4*power)*(1-age/.58)**1.4;
        const start=count,stride=close?1:2;
        for(let i=0;i<sides;i+=stride){
          const u=rim[i][0],v=rim[i][1]*.83,rx=dx*u-dz*v,rz=dz*u+dx*v;
          const k=count,next=i+stride<sides?k+2:start;
          point(px+rx*r,py,pz+rz*r,alpha);
          point(px+rx*(r-width),py,pz+rz*(r-width),alpha*.2);
          quad(k,k+1,next+1,next);
        }
        if(!close||age>.32)continue;
        for(let i=0;i<drops;i++){
          const t=age-.004*i;
          const vy=(.77+.125*((i*3)%drops))*(.74+.26*power),h=t*(vy-4.905*t);
          if(t<=0||h<=0)continue;
          // The toes kick backward and outward. Tilt the long axis of each
          // droplet along its velocity, including on the return to water.
          const back=(.44+.16*i)*(.54+.46*power),out=side*(.18*((i*5)%drops)-.33);
          const vx=-dx*back-dz*out,vz=-dz*back+dx*out;
          const cx=px+vx*t,cy=py+h,cz=pz+vz*t,rad=.0035+.0013*(i%3);
          const f=.87*Math.min(1,h/.026),k=count,d=Math.sqrt(vx*vx+vz*vz);
          const ax=vx/d,az=vz/d,dy=vy-9.81*t,s=rad/Math.sqrt(d*d+dy*dy),span=s+.85*rad;
          point(cx-az*rad,cy,cz+ax*rad,f);point(cx+ax*dy*s,cy-d*s,cz+az*dy*s,f);
          point(cx+az*rad,cy,cz-ax*rad,f);point(cx-ax*dy*s,cy+d*s,cz-az*dy*s,f);
          point(cx+vx*span,cy+dy*span,cz+vz*span,f);
          point(cx-vx*span,cy-dy*span,cz-vz*span,f*.54);
          for(let a=0;a<4;a++)quad(k+a,k+4,k+(a+1)%4,k+5);
        }
      }
      mesh.visible=used>0;
      g.setDrawRange(0,used);
      pos.needsUpdate=tint.needsUpdate=g.index.needsUpdate=true;
    }
    return {mesh,update};
  }
  function surface(t,group){
    let used=0,hits=0,fry=0,runners=0;
    for(const b of group){
      if(b.action?.minnow&&b.depth>0&&b.depth<50&&b.visible){
        const fish=minnows[fry++]??=Fishing.minnow(scene);
        const {x,y,z,yaw,size}=b.action.minnow;
        fish.visible=true;fish.position.set(x,y,z);fish.rotation.set(Math.PI/2,yaw,0,'YXZ');
        fish.scale.setScalar(size);fish.userData.flex(t,.52);
      }
      if(b.spray&&b.depth>0&&b.depth<65){
        const {age,x,y,z,king}=b.spray;
        const splash=sprays[hits++]??=Fishing.effects(scene);
        splash.update(age,x,y,z,king,b.depth<25?b.spray.drops:null);
        Fishing.scatter(land.lakeLife?.fishMesh,b.spray);
      }
      if(!b.water||!b.inFrame||b.depth>50)continue;
      const {line,feed,landed,rippleAge,wavePhase,skim,run,steps,settle}=b.water;
      if(run||steps?.length){
        if(steps?.length){
          const foam=footfalls[runners++]??=stepFoam();
          foam.update(steps,!reduce&&b.depth<25&&Math.max(b.sw,b.sh)>10);
        }
        if(run)continue;
      }
      // A rail makes one soft landing ring, not a sudden replacement of
      // all its footprints by the generic swimming wake.
      const rail=b.id===80||b.id===81;
      if(rail&&!b.water.path&&settle==null&&b.mode!=='swim'&&rippleAge==null&&!feed){
        continue;
      }
      if(rippleAge>=1.4)continue;
      const d=Math.hypot(b.dx,b.dz)||1;
      const splash=reduce?0:Math.max(0,1-(t-landed)/1.3);
      // A stationary egret leaves no permanent halo. A strike or touchdown
      // sends out a single short-lived ripple on the upstream side.
      const wading=b.water.wading,spin=b.water.spin;
      if(wading&&(reduce||!splash&&wavePhase==null))continue;
      const stroke=b.water.path;
      // Resting birds leave a short landing ring. Continuous, expanding
      // circles are reserved for actual contact or feeding.
      const idle=!wading&&!stroke&&!spin&&settle==null&&rippleAge==null&&wavePhase==null&&!feed&&b.mode!=='swim';
      if(idle&&(!splash||!b.water.landing))continue;
      const count=wading||idle||wavePhase!=null||settle!=null?1:rail||spin?2:3;
      // Broader, dimmer rings stay legible at a grazing camera angle.
      // All visible individuals share just these two geometries.
      const broad=stroke||b.water.bank;
      const shape=ringShapes[broad?1:0]??=new T.RingGeometry(broad?.824:.955,1,40).rotateX(-Math.PI/2);
      for(let j=0;j<count;j++){
        let ring=wakes[used++];
        if(!ring){
          ring=new T.Mesh(shape,
            new T.MeshBasicMaterial({color:0xfff6db,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));
          wakes.push(ring);scene.add(ring);
        }else ring.geometry=shape;
        if(stroke){
          const mark=ring.userData;
          if(!Wildlife.wakeAt(b.water,j,mark)){ring.visible=false;used--;break}
          const f=mark.age,r=(.6+3.2*f)*stroke.width+.029+.13*f;
          ring.visible=true;
          ring.position.set(mark.x,mark.y+.009,mark.z);
          ring.rotation.y=mark.angle;
          ring.scale.set(r,1,r*.79);
          ring.material.opacity=.25*(1-f)**1.5;
          continue;
        }
        if(settle!=null){
          const f=settle/.78,r=.089+.376*f;
          ring.visible=true;
          ring.position.set(b.x,line+.009,b.z);
          ring.rotation.y=Math.atan2(-b.dz,b.dx);
          ring.scale.set(r,1,.76*r);
          ring.material.opacity=.39*(1-f)**2;
          continue;
        }
        if(spin){
          // The vortex remains centred on the feeding patch. The bird
          // turns around it instead of dragging the water in a circle.
          const f=(spin.phase+j*.5)%1;
          ring.visible=true;
          ring.position.set(spin.x,line+.006,spin.z);
          ring.rotation.y=0;ring.scale.setScalar(.075+.226*f);
          ring.material.opacity=.24*(1-f)*spin.strength;
          continue;
        }
        const f=wavePhase??(rippleAge!=null?Math.min(1,(rippleAge+.19*j)/1.4):wading||idle?1-splash:((reduce?0:t*.57)+j/3+b.id*.371)%1);
        const r=(rail?.092+.28*f:.15+.74*f)*(1+.42*splash+.2*feed),lag=b.mode==='swim'?f*(rail?.4:.78):0;
        ring.visible=true;
        const foot=b.water.impact;
        if(skim!=null){
          // Use the same mirrored, foreshortened plate as the feeding
          // pose, so the wave meets the bill from either shore.
          const fx=b.flip?1-b.pivotX:b.pivotX;
          const offset=Fishing.billReach(b.id,fx,b.height/b.width,skim)*(b.flip?-b.width:b.width);
          ring.position.set(b.x+offset*Math.cos(cam.yaw),line+.013,b.z+offset*Math.sin(cam.yaw));
        }else if(foot)ring.position.set(foot.x,line+(b.water.bank||b.water.watch!=null||b.water.lower!=null?.0015:.019),foot.z);
        else ring.position.set(b.x-lag*b.dx/d,line+.019,b.z-lag*b.dz/d);
        ring.rotation.y=Math.atan2(-b.dz,b.dx);
        const radius=b.water.bank?Math.min(1,Math.max(.39,(b.length??.28)*2))*(.016+.205*f):
          wavePhase!=null?.022+(skim!=null?.225:.146)*wavePhase:rippleAge!=null?r*.81:foot?r*.44:r;
        ring.scale.set(radius,1,radius*.8);
        ring.material.opacity=(b.water.bank?.43:wavePhase!=null?.69:wading?.37:.34+.28*feed+.38*splash)*(1-f);
      }
    }
    for(;used<wakes.length;used++)wakes[used].visible=false;
    for(;hits<sprays.length;hits++)sprays[hits].update(-1);
    for(;fry<minnows.length;fry++)minnows[fry].visible=false;
    for(;runners<footfalls.length;runners++)footfalls[runners].mesh.visible=false;
  }
  // Both the flight rig and the resting plate carry the same catch in
  // bill space. The parent's transform handles bank, mirroring and pitch.
  const breedingBill=[.936,.129,.79,.091];
  const youngHeronBill=[.928,.164,.765,.116];
  function gripFor(id,egretRight){
    return egretRight?breedingBill:
      id===29&&images[29].form?.label==='幼鸟'?youngHeronBill:Fishing.bills.get(id);
  }
  function catchInBill(mesh,b,t){
    if(b.action?.talons)return Soaring.grip(mesh,b);
    if(b.action?.gnat!=null)return Soaring.gnat(mesh,b);
    let prey=mesh.userData.prey;
    if(!b.fish){if(prey)prey.visible=false;return}
    if(!prey){prey=mesh.userData.prey=Fishing.catchMesh();mesh.add(prey)}
    const swallow=b.action?.swallow??0;
    prey.visible=true;prey.userData.flex(t,(1-swallow)*(b.action?.twitch??1));
    if(b.rig?.grip){
      prey.position.copy(b.rig.grip);
      prey.rotation.set(.09,.94-.83*swallow,-.56+2.96*swallow+.052*Math.sin(t*9));
      prey.scale.setScalar(.202*b.fish);
    }else if(b.rig){
      const bill=b.rig.bill;
      prey.position.set(bill.cx,bill.cy,0);
      prey.rotation.set(.12,1.16,-.54+.036*Math.sin(9*t));
      prey.scale.setScalar(.22*b.fish);
    }else{
      const [u,v,throatX,throatY]=gripFor(b.id,b.egretRight);
      // Turn the minnow head first, then draw it behind the opaque bill.
      // Use the plate's aspect ratio and facing, including mirrored egrets.
      const {align=0,beat=0}=b.action||{};
      const slide=Math.max(0,(swallow-.38)/.62),turn=align?.57*align+.43*swallow:Math.min(1,swallow/.58);
      const k=slide+(1-slide)*(.14*align+.035*beat);
      const direction=throatX>u?1:-1;
      const angle=Math.atan2((v-throatY)*b.height/b.width,Math.abs(throatX-u));
      const size=(Wildlife.behavior(b.id).key==='stalk'?.18:.235)*(swallow?1:b.fish);
      prey.position.set(u+(throatX-u)*k-.5,.5-v-(throatY-v)*k,-.11*size*b.width);
      const pitch=(-1.12+.035*Math.sin(t*9)-.65*beat)*(1-turn)+angle*turn;
      prey.rotation.set(0,0,direction>0?pitch:Math.PI-pitch);
      prey.scale.set(size,size*b.width/b.height,size*b.width);
    }
  }
  let restSample;
  function rigMaterial(map,aboveHaze=false){
    return new T.MeshBasicMaterial({map,side:T.DoubleSide,color:light[cam.place],
      fog:!aboveHaze,vertexColors:true,alphaTest:.08});
  }
  function restMaterial(map){
    return new T.MeshBasicMaterial({map,side:T.DoubleSide,color:light[cam.place],
      alphaTest:.105,transparent:true,depthWrite:true,forceSinglePass:true});
  }
  function clipWater(mesh){
    const line=mesh.userData.line={value:-1000};
    mesh.material.onBeforeCompile=shader=>{
      shader.uniforms.waterLine=line;
      shader.vertexShader='varying float altitude;\n'+shader.vertexShader.replace('#include <project_vertex>',
        'altitude=(modelMatrix*vec4(position,1.)).y;\n#include <project_vertex>');
      shader.fragmentShader='varying float altitude; uniform float waterLine;\n'+shader.fragmentShader.replace('#include <map_fragment>',
        'if(altitude<waterLine)discard;\n#include <map_fragment>');
    };
  }
  function prepare(t,group,lens=camera,output=null,locked=cam.focusKey,capture=false){
    for(const o of flockMeshes.values())o.visible=false;
    for(const b of group){
      if(!b.visible)continue;
      if(b.rig){
        let mesh=flockMeshes.get(b.rigKey);
        if(!mesh){
          // A thermal permanently above the ridge stays out of the valley
          // fog, including in the telephoto view and the exported photo.
          mesh=new T.Mesh(b.rig.geometry,rigMaterial(texture(b),b.action?.aboveHaze));
          // The deformed bounds were already projected for AF and culling.
          mesh.frustumCulled=false;
          if(b.water||b.rig.grip)clipWater(mesh);
          if(b.gait&&!b.gait.nurse){
            const shade=footShadow();shade.rotation.x=-Math.PI/2;mesh.add(shade);
          }
          flockMeshes.set(b.rigKey,mesh);scene.add(mesh);
        }
        mesh.visible=true;mesh.material.map=texture(b);mesh.scale.setScalar(b.length);
        catchInBill(mesh,b,t);
        if(mesh.userData.line)mesh.userData.line.value=b.water?.line??-1000;
        mesh.position.copy(b.rig.origin);mesh.quaternion.copy(b.rig.q);
        if(b.gait&&mesh.children.length){
          const shadow=mesh.children[0];
          shadow.position.y=(.003-(b.gait.rise||0))/b.length;
          // Keep the shadow broader than the planted toes, including
          // during a short hop. It shares the existing contact pass.
          if(b.id===4)shadow.scale.set(.91,.57,1);
          else shadow.scale.set(.63,.38,1);
        }
        // Both the ground and the folded rig can lift food at the bill.
        if(b.gait||b.nibble||mesh.userData.food){
          const bite=(b.gait??b.nibble)?.bite;
          let food=mesh.userData.food;
          const close=b.depth<26&&(b.sw>22||capture);
          if(bite>=0&&bite<1&&close){
            if(!food){food=mesh.userData.food=BirdFlight.morsel(b.id);mesh.add(food)}
            food.userData.hold(b,bite);
          }else if(food)food.visible=false;
          if(!b.gait)continue;
          const {rake,midge,shell}=b.gait;
          let trace=mesh.userData.trace;
          if(close&&(rake>-.49&&rake<1||midge!=null||shell>=0)){
            if(!trace){trace=mesh.userData.trace=BirdFlight.forageTrace(b.id);mesh.add(trace)}
            trace.userData.pose(b);
          }else if(trace)trace.visible=false;
        }
        continue;
      }
      const key=b.water?.feet?(b.egretRight?'wadingR:':'wading:')+b.key:b.key;
      let mesh=flockMeshes.get(key);
      if(!mesh){
        mesh=new T.Mesh(b.water?.feet?BirdFlight.waderBody(b.egretRight):new T.PlaneGeometry(1,1),restMaterial(texture(b)));
        if(Wildlife.duck(b.id))clipWater(mesh);
        mesh.add(footShadow());
        if(b.water?.feet)mesh.userData.stepLegs=BirdFlight.waderLegs(mesh);
        flockMeshes.set(key,mesh);scene.add(mesh);
      }
      mesh.visible=true;mesh.material.map=texture(b);
      if(b.glance||mesh.geometry.userData.head)BirdFlight.poseHead(mesh,b.glance);
      if(b.id===26||b.id===418)Fishing.dry(mesh,b.action);
      const shadow=mesh.children[0];
      catchInBill(mesh,b,t);
      if(mesh.userData.line)mesh.userData.line.value=b.water?.line??-1000;
      shadow.visible=!b.flight&&!b.clinging&&!b.water&&!b.action?.hop?.tuck&&!b.action?.hop?.reach;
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
      mesh.userData.stepLegs?.(b);
      land.waterBird?.(mesh,b);
    }
    window.PeerDemo?.update(scene,cam,t,group);
    land.tick(t,lens,reduce,group,output,locked,capture,cam.frame);
    air?.tick(cam,t,capture,window.BirdSound,FramePace.atMinimum,land.lakeLife?.fishMesh);
    surface(t,group);
  }
  function draw(t,group,locked,settling=0,capture=false,eyecup=false,lift=null,output=null){
    if(!warmed&&!capture&&renderer.capabilities.isWebGL2){
      // Only the three entry birds are guaranteed to be loaded. Include
      // those just outside the initial frustum, without uploading the atlas.
      for(const id of Wildlife.starters(cam.place,cam.season)){
        if(!spriteTex.has(id)&&images[id]?.naturalWidth&&Wildlife.nearby(id,cam))
          renderer.initTexture(texture({id}));
      }
    }
    prepare(t,group,camera,output,locked,capture);
    if(typeof FieldInsects!=='undefined')FieldInsects.step(cam,t);
    viewfinder(t,group,locked,settling,capture,eyecup,lift,output);
  }
  // Copy the completed lens image directly between GPU-backed canvases.
  // Resolve disjoint rectangles of the same full-size sensor, keeping the
  // original UVs, mip chain and blur across their edges. Direct wide-angle
  // views keep the canvas's own multisample antialiasing and depth buffer.
  // The live preview replaces the last rectangle before the browser paints.
  function copyFrame(copy,screen,lens){
    const {width:w,height:h}=copy,cw=canvas.width,ch=canvas.height;
    const ctx=copy.getContext('2d');
    const previous=renderer.getViewport(new T.Vector4()),clear=renderer.autoClear;
    const dpr=renderer.getPixelRatio();
    // Three floors logical viewport coordinates after multiplying by DPR.
    // Stay inside the requested integer pixel even with a fractional DPR.
    const logical=pixel=>(pixel+.25)/dpr;
    try{
      // Only a full-screen composite can skip clearing depth and colour.
      if(screen!==scene)renderer.autoClear=false;
      for(let y=0;y<h;y+=ch)for(let x=0;x<w;x+=cw){
        const width=Math.min(cw,w-x),height=Math.min(ch,h-y);
        renderer.setViewport(logical(-x),logical(ch-h+y),logical(w),logical(h));
        renderer.render(screen,lens);
        ctx.drawImage(canvas,0,0,width,height,x,y,width,height);
      }
    }finally{
      renderer.setViewport(previous);renderer.autoClear=clear;
    }
  }
  // Small windows can require many tiles. For the depth-of-field pass
  // retain the single offscreen GPU print and the asynchronous fence.
  const sparePrints=[];
  let releasePrint;
  function dropPrint(){
    if(!sparePrints.length)return;
    clearTimeout(releasePrint);
    for(const output of sparePrints)output.dispose();
    sparePrints.length=0;
  }
  function printTarget(ratio,direct){
    const w=Math.floor(cam.w*ratio),h=Math.floor(cam.h*ratio);
    if(w<=canvas.width*2&&h<=canvas.height*2)return photoCanvas(w,h);
    if(direct)return null;
    const output=sparePrints.pop()||new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace,depthBuffer:false});
    output.setSize(w,h);
    return output;
  }
  async function readPrint(output,worker,quality){
    const gl=renderer.getContext(),{width,height}=output;
    let sync;
    const bytes=width*height*4;
    try{
      sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(sync){
        gl.flush();
        const until=performance.now()+350;
        do{
          await new Promise(resolve=>setTimeout(resolve,4));
        }while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED&&performance.now()<until);
      }
      const data=new Uint8Array(bytes);
      renderer.readRenderTargetPixels(output,0,0,width,height,data);
      if(data[3]!==255)throw Error('Photo read failed');
      if(worker&&worker===encoder){
        // Transfer ownership, keeping the GPU image intact until the JPEG
        // is acknowledged. A failed worker can still recover this exposure.
        const photo=await backgroundPhoto(worker,{width,height,pixels:data},quality);
        if(photo)return photo;
      }
      const pixels=data.byteLength?data:new Uint8Array(bytes);
      if(!data.byteLength)renderer.readRenderTargetPixels(output,0,0,width,height,pixels);
      if(pixels[3]!==255)throw Error('Photo unavailable');
      const copy=document.createElement('canvas');
      copy.width=width;copy.height=height;
      copy.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),width,height),0,0);
      return encodeCanvas(copy,quality);
    }finally{
      if(sync)gl.deleteSync(sync);
      // Two reusable slots at most, released together once the burst ends.
      if(sparePrints.length>=2)output.dispose();
      else{
        sparePrints.push(output);clearTimeout(releasePrint);
        releasePrint=setTimeout(dropPrint,650);
      }
    }
  }
  function expose(t,id,mm,flight,grade,continuous=false,previewDue=false){
    const previous={mm:cam.mm,frame:cam.frame,dpr:cam.dpr,streak:cam.streak,onboardShot:cam.onboardShot};
    const mobile=matchMedia('(pointer:coarse)').matches;
    const edge=flight?(mobile?1440:1920):(mobile?2048:2560);
    const ratio=Math.max(previewRatio,Math.min(edge,renderer.capabilities.maxTextureSize)/Math.max(cam.w,cam.h));
    let output,handedOff=false;
    try{
      cam.frame=1;cam.mm=mm;cam.onboardShot=!!cam.bio;
      if(cam.streak)cam.streak=cam.streak.map(x=>x*mm/(previous.mm*previous.frame));
      const birds=flock(t),subject=birds.find(b=>b.key===id);
      if(id!=null&&!subject?.visible)return null;
      if(id!=null&&!focusPoint(subject,birds))return null;
      if(renderer.capabilities.isWebGL2&&!cam.binocular)output=printTarget(ratio,mm<=wide+2);
      if(!output&&ratio!==cam.dpr)renderer.setPixelRatio(ratio);
      cam.dpr=ratio;
      draw(t,birds,id,1,true,false,null,output);
      const shot={...(id==null?{}:grade(subject,birds)),
        plumage:subject&&images[subject.plate??subject.id]?.form?.label,
        moment:subject&&(subject.stage||(subject.water?.feed>.4?'觅食':subject.flight?'飞行':subject.water?'水面':'停栖')),
        image:World.snapshot(continuous,output)};
      handedOff=true;
      return shot;
    }finally{
      if(output&&!handedOff)output.dispose?.();
      if(!output&&cam.dpr!==previous.dpr)renderer.setPixelRatio(previous.dpr);
      Object.assign(cam,previous);
      if(mm!==previous.mm||ratio!==previous.dpr||previous.frame<1){
        // flock() restores the projection before updating the preview poses.
        const preview=flock(t);
        if(!output?.isWebGLRenderTarget&&!previewDue)draw(t,preview,id,1,false,previous.frame<1);
      }else project();
    }
  }
  // The same three-exposure limit also bounds pending frozen pixels.
  // Retain the source until encoding succeeds so a worker failure or a
  // backgrounded tab cannot substitute a later view for the shutter frame.
  let encoder,serial=0;
  const pendingPhotos=new Map();
  function stopEncoder(){
    encoder?.terminate();encoder=null;
    for(const finish of pendingPhotos.values())finish(null);
  }
  function photoEncoder(){
    if(encoder!==undefined)return encoder;
    encoder=null;
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||
       !OffscreenCanvas.prototype.convertToBlob||typeof createImageBitmap!=='function')return null;
    let local;
    try{
      const build=document.documentElement.dataset.build;
      if(window.XY_JPEG_WORKER)local=URL.createObjectURL(new Blob([window.XY_JPEG_WORKER],{type:'text/javascript'}));
      else if(location.protocol!=='https:'&&location.protocol!=='http:')return null;
      encoder=new Worker(local||window.XY_FILES?.workers?.photo||'photo-worker.js'+(build?'?v='+build:''));
      encoder.onerror=e=>{e.preventDefault();stopEncoder()};
      encoder.onmessageerror=stopEncoder;
      encoder.onmessage=({data})=>{
        if(data.failed){stopEncoder();return}
        pendingPhotos.get(data.id)?.({src:data.src,thumb:data.thumb});
      };
    }catch{stopEncoder()}
    finally{if(local)URL.revokeObjectURL(local)}
    return encoder;
  }
  function backgroundPhoto(worker,source,quality){
    return new Promise(resolve=>{
      const id=++serial,timer=setTimeout(stopEncoder,1800);
      pendingPhotos.set(id,result=>{
        clearTimeout(timer);pendingPhotos.delete(id);resolve(result);
      });
      if(source.pixels){
        try{worker.postMessage({id,frame:source,quality},[source.pixels.buffer])}
        catch{stopEncoder()}
        return;
      }
      Promise.resolve().then(()=>createImageBitmap(source)).then(frame=>{
        if(!pendingPhotos.has(id)){frame.close();return}
        try{worker.postMessage({id,frame,quality},[frame])}
        catch{frame.close();stopEncoder()}
      },stopEncoder);
    });
  }
  // Cache one free backing store between presses. A frame still owned by
  // the encoder cannot be reused, even if the next exposure is already due.
  let spareCopy,releaseCopy;
  function dropCopy(){
    if(!spareCopy)return;
    clearTimeout(releaseCopy);
    spareCopy.width=spareCopy.height=0;spareCopy=null;
  }
  function photoCanvas(width,height){
    const copy=spareCopy||document.createElement('canvas');
    spareCopy=null;clearTimeout(releaseCopy);
    if(copy.width!==width)copy.width=width;
    if(copy.height!==height)copy.height=height;
    copy.getContext('2d',{alpha:false});
    return copy;
  }
  async function snapshot(continuous=false,output=null){
    const quality=continuous ? .89 : .955;
    const worker=photoEncoder();
    if(output?.isWebGLRenderTarget)return readPrint(output,worker,quality);
    if(!output&&!worker)return encodeCanvas(canvas,quality);
    const source=output||photoCanvas(canvas.width,canvas.height);
    try{
      if(!output)source.getContext('2d').drawImage(canvas,0,0);
      const photo=worker&&await backgroundPhoto(worker,source,quality);
      return photo||await encodeCanvas(source,quality);
    }finally{
      if(spareCopy)source.width=source.height=0;
      else{spareCopy=source;releaseCopy=setTimeout(dropCopy,650)}
    }
  }
  async function encodeCanvas(source,quality){
    // Legacy browsers and worker failures use the same frozen exposure.
    const save=(max,q)=>{
      const c=document.createElement('canvas'),ratio=Math.min(1,max/Math.max(source.width,source.height));
      c.width=Math.round(source.width*ratio);c.height=Math.round(source.height*ratio);
      const c2=c.getContext('2d');
      c2.imageSmoothingQuality='high';c2.drawImage(source,0,0,c.width,c.height);
      // WebKit can leave an encode/read pending after a tab switch. Fall
      // back to the same frozen pixels, never to the current viewfinder.
      return new Promise((resolve,reject)=>{
        let done=false;
        const finish=value=>{
          if(done)return;
          done=true;clearTimeout(timer);
          try{
            const data=value||c.toDataURL('image/jpeg',q);
            if(!data.startsWith('data:image/jpeg;base64,'))throw Error('JPEG encoding failed');
            resolve(data);
          }catch(error){reject(error)}
          finally{c.width=c.height=0}
        };
        const timer=setTimeout(()=>finish(),1500);
        if(!c.toBlob){finish();return}
        try{
          c.toBlob(blob=>{
            if(done)return;
            if(!blob){finish();return}
            try{
              const reader=new FileReader();
              reader.onerror=reader.onabort=()=>finish();
              reader.onload=()=>finish(reader.result);
              reader.readAsDataURL(blob);
            }catch{finish()}
          },'image/jpeg',q);
        }catch{finish()}
      });
    };
    // Keep original dimensions and first-shot quality. Compress only the
    // following frames to limit album growth on sustained presses.
    const copies=[save(2560,quality),save(360,.78)];
    if(source!==canvas)source.width=source.height=0;
    const [src,thumb]=await Promise.all(copies);
    return {src,thumb};
  }
  // Excluded from exposure and depth-of-field passes, including red-dot JPEGs.
  function foreground(t,lift,dip){Handheld.paint(renderer,t,lift,dip)}
  function portrait(list,mode,kind){
    return PeerPhoto.render(scene,camera,renderer,flockMeshes,list,mode,kind);
  }
  return {footing,groundKind,belowBridge,stir:(x,y,z,t,wing)=>air?.stir(x,y,z,t,wing),
    cycleSeat:(bike,p)=>land?.roost?.cycleSeat?.(bike,p),get field(){return {scene,renderer,camera,prepare}},
    releaseWater:t=>land?.apron?.open(t),
    get trailFlock(){return !!land?.roost?.members.some(a=>a.flock==='sparrow'&&a.id===4)},
    get foragingVisitors(){return cam.place===7?land.localBirds.filter(id=>id>=30):[]},peerSight,portrait,garage:()=>FieldDrive.previews(renderer),foreground,expose,trim,stopRefinement,refine:key=>land?.refine?.(key),birds,habitats,eyes,onBird,eyeVisible,focusPoint,cam,wide,finderFrame,resize,scale,point,project,sight,pan,home,angle,center,stageMountain,flock,draw,launch,
    metres,bearing,walk,clear,screened,owlAlarm,preload,cachedBird,beginOuting,chooseForm,file,snapshot,clamp,setSplats,tune,get splats(){return enabled},get splatCount(){return splatCount}};
})();
