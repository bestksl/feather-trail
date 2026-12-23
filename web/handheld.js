// The shoe and eyepiece are measured on the rear-view art, in fractions
// of each frame. The lift pivots about the actual eyepiece for that body.
const Handheld=(()=>{
  // Eyecup and shoe centres relative to the crop. All views look along
  // the barrel from the photographer's side, just above the eyepiece.
  const points={
    camera:[.501,.779,.501,.599],canonbig:[.5,.78,.5,.605],canonshort:[.502,.757,.502,.573],r1:[.49,.703,.49,.506],
    nikon:[.515,.73,.515,.57],nikonbig:[.514,.73,.514,.58],z8:[.507,.73,.507,.59],z70:[.509,.73,.509,.59],
    sony:[.5,.8,.5,.66],sonybig:[.5,.8,.5,.66],a7v:[.5,.8,.5,.66],a9iii:[.5,.8,.5,.66],
    ommid:[.5,.812,.5,.632],omlong:[.5,.817,.5,.65],p1000:[.5,.747,.5,.519],rx10:[.5,.813,.5,.59],
    p1100:[.5,.766,.5,.58],nikonshort:[.5,.747,.5,.558],z8big:[.5,.83,.5,.65],z70big:[.515,.84,.515,.65],
    canonmid:[.498,.81,.498,.6],canonblack:[.5,.817,.5,.624],r1short:[.497,.727,.497,.51],omshort:[.5,.763,.5,.577],
    a1:[.501,.832,.501,.642],sonyshort:[.501,.832,.501,.642],a7vbig:[.5,.83,.5,.64],a9iiibig:[.5,.83,.5,.64]
  };
  const T=THREE;
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(53.130102,1,.035,4);
  const holder=new T.Group();
  scene.add(holder);
  let asset,point,skin,reflex,shoeBase,load=0,installation=null,heavy=1;
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
  // Shared by the foreground, optical zoom and HUD. The return trip reads
  // the same curve backwards, including a reversal partway through the lift.
  const phase=(lift,dot)=>dot?{
    pan:smooth(.025,.575,lift),zoom:smooth(.33,.76,lift),seat:smooth(.71,.82,lift),iris:1,hud:smooth(.77,.95,lift)
  }:{
    pan:smooth(.025,.575,lift),zoom:smooth(.55,.67,lift),seat:smooth(.49,.66,lift),
    iris:smooth(.65,.94,lift),hud:smooth(.78,.96,lift)
  };
  const motion={x:0,y:0,vx:0,vy:0,peek:0,speed:0};
  // A damped spring follows angular velocity, independent of the cursor or
  // the last touch point. A heavier lens needs longer to settle.
  function spring(axis,target,dt){
    const speed='v'+axis,w=17/heavy,offset=motion[axis]-target;
    const e=Math.exp(-w*dt),b=motion[speed]+w*offset;
    motion[axis]=target+(offset+b*dt)*e;
    motion[speed]=(motion[speed]-w*b*dt)*e;
  }
  function reset(){
    Object.assign(motion,{x:0,y:0,vx:0,vy:0,peek:0,speed:0,yaw:cam.yaw,pitch:cam.pitch});
    installation=null;
  }
  function step(dt,stride,duck){
    if(reduced.matches||!dt){reset();return}
    const velocity=(now,last)=>clamp(World.angle(now-(last??now))/dt,-2.8,2.8);
    const yaw=velocity(cam.yaw,motion.yaw),pitch=velocity(cam.pitch,motion.pitch);
    motion.yaw=cam.yaw;motion.pitch=cam.pitch;
    spring('x',hold||travel?0:yaw,dt);spring('y',hold||travel?0:pitch,dt);
    motion.peek+=(Number(duck)-motion.peek)*(-Math.expm1(-dt*8));
    motion.speed+=(stride-motion.speed)*(-Math.expm1(-dt*10));
  }
  // The source is photographed from behind the eyepiece. Its perspective
  // is already baked in. A single rigid projection preserves the barrel.
  // Each row gives the visible fabric sections in a 200 x 135 rear view.
  // Arc centres and widths are measured independently of the zoom setting.
  const panels={
    z8:[[0,14,17],[20,30,16]],z70:[[0,12,16],[18,27,16]],
    nikonshort:[[0,12,16],[17,24,15]],omshort:[[0,14,16],[18,28,15]],
    canonmid:[[0,15,19],[20,34,18]],a1:[[0,19,20],[26,34,19]],a9iii:[[0,14,16],[21,30,15]],
    p1000:[[0,12,18],[17,25,16]],p1100:[[0,13,18],[17,26,16]],rx10:[[0,12,17],[18,28,16]],
    canonbig:[[0,16,27],[19,41,26],[51,60,19]],camera:[[0,15,20],[18,34,19],[51,59,18]],
    nikonbig:[[0,19,26],[25,39,25]],nikon:[[0,12,15],[24,32,16]],
    sonybig:[[0,26,29],[52,61,23]],sony:[[0,18,17],[23,29,17],[45,51,18]],
    a7vbig:[[0,20,20],[26,32,20],[53,62,23]],a9iiibig:[[0,19,19],[25,31,19],[51,61,23]],
    z70big:[[0,12,20],[17,26,19]],z8big:[[0,10,25],[16,24,24]],
    r1:[[0,15,20],[31,36,20],[51,60,20]],omlong:[[0,14,24],[26,32,25],[45,53,26]],
    canonblack:[[0,11,17],[29,45,18]],a7v:[[0,13,15],[20,28,15]],
    sonyshort:[[0,19,21],[28,42,20]],r1short:[[0,14,23],[23,35,24]],
    ommid:[[0,12,21],[21,34,20]],canonshort:[[0,15,20],[23,34,20]]
  };
  let mounted;
  function raster(img,body,optic,pixels=document.createElement('canvas')){
    pixels.width=img.naturalWidth;pixels.height=img.naturalHeight;
    const g=pixels.getContext('2d');
    g.drawImage(img,0,0);
    if(typeof Wardrobe==='undefined'||!panels[asset]||!Wardrobe.wrap||!Wardrobe.supportsWrap(body,optic))return pixels;
    // Composite once on mount or selection. The foreground keeps a single texture.
    const sample=Wardrobe.fabric();
    g.save();g.scale(pixels.width/200,pixels.height/135);
    g.globalCompositeOperation='source-atop';
    for(const [top,bottom,r] of panels[asset]){
      g.save();g.beginPath();
      g.moveTo(100-r,top+r);
      g.bezierCurveTo(100-r,top-r*.28,100+r,top-r*.28,100+r,top+r);
      g.lineTo(100+r,bottom+r);
      g.bezierCurveTo(100+r,bottom-r*.28,100-r,bottom-r*.28,100-r,bottom+r);
      g.closePath();g.clip();
      g.globalAlpha=.92;
      g.drawImage(sample,0,top*2,216,(bottom-top+r)*3,100-r,top,2*r,bottom-top+r);
      const shadow=g.createLinearGradient(100-r,0,100+r,0);
      for(const [u,a] of [[0,.68],[.28,.11],[.45,0],[.73,.12],[1,.72]])shadow.addColorStop(u,'rgba(9,13,14,'+a+')');
      g.fillStyle=shadow;g.fillRect(100-r,top,2*r,bottom-top+r);
      g.restore();
    }
    g.restore();
    return pixels;
  }
  function refreshWrap(){
    if(!skin||!mounted)return;
    const {img,body,optic}=mounted,photo=skin.material.uniforms.photo.value;
    if(Wardrobe.supportsWrap(body,optic)){
      raster(img,body,optic,photo.image);photo.needsUpdate=true;
    }
  }
  function model(img,body,optic,scale){
    const [ex,ey,sx,sy]=point;
    const span=.735+(scale-.975)*.48;
    const height=span*img.naturalHeight/img.naturalWidth;
    const radius=clamp(optic.diameter/740,.104,.222);
    // Use the native pixel aspect and a common eyepiece pivot for every
    // point. Never displace the front element, rings or grip independently.
    const geometry=new T.PlaneGeometry(span,height);
    geometry.translate((.5-ex)*span,(ey-.5)*height,0);
    shoeBase=new T.Vector3((sx-ex)*span,(ey-sy)*height,0);
    // The DOM fallback has a responsive CSS width. WebGL must allocate
    // from the decoded dimensions even on rotated, high-DPI screens.
    const photo=new T.CanvasTexture(raster(img,body,optic));
    const uniforms={photo:{value:photo},shade:{value:new T.Vector3()},sun:{value:0},body:{value:1},fade:{value:1},focus:{value:0},leaf:{value:new T.Vector3()},radius:{value:radius}};
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`varying vec2 st;
        void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;
        uniform sampler2D photo;
        uniform vec3 shade,leaf;
        uniform float sun,body,fade,focus,radius;
        void main(){
          // Looking into the distance leaves the closer hands softer than
          // the front of the hood, especially just before eye contact.
          vec4 pix=texture2D(photo,st,focus+.48*(1.-st.y));
          float x=st.x-.5, v=1.-max(st.y,0.);
          float sleeve=1.-smoothstep(.488,.504,abs(x)+.24*(1.-v));
          if(pix.a*sleeve<.015)discard;
          float side=clamp(x/radius,-1.,1.);
          float tube=smoothstep(.38,.65,st.y)*(1.-smoothstep(.85,1.1,abs(x)/radius));
          // Patches of light move over the kit as it crosses the canopy.
          vec2 p=vec2(x,v)+leaf.xy;
          float canopy=sin(9.*p.x+5.*p.y)+sin(14.*p.y-5.*p.x)+.45*sin(22.*p.x-13.*p.y);
          float gap=smoothstep(-.5,1.6,canopy)*leaf.z;
          float light=.80+.10*sun*side+.14*st.y+.19*gap;
          float rim=pow(abs(side),4.)*tube;
          light-=.12*rim;
          vec3 spec=vec3(.065,.055,.038)*tube*pow(max(0.,1.-abs(side-.66*sun)),6.);
          float cuff=smoothstep(.0,.18,st.y);
          vec3 color=(pix.rgb*light+spec)*shade*(.72+.28*cuff)*mix(vec3(.97,1.,1.),vec3(1.07,1.02,.93),gap);
          float housing=mix(fade,body,smoothstep(.52,.65,v));
          gl_FragColor=vec4(color,pix.a*housing*sleeve);
        }`
    });
    const mesh=new T.Mesh(geometry,material);
    mesh.userData.bottom=height*(1-ey);
    mesh.userData.edge=span*Math.max(ex,1-ex);
    mesh.frustumCulled=false;
    mesh.renderOrder=1;holder.add(mesh);
    return mesh;
  }
  const glass=.134;
  function sight(){
    if(reflex)return;
    // The exact same optical window is used in hand and at eye level.
    const svg=$('finderHud').querySelector('.fvSight').cloneNode(true);
    svg.removeAttribute('class');
    svg.setAttribute('width',512);svg.setAttribute('height',512);
    const image=new Image();
    const map=new T.Texture(image);map.colorSpace=T.SRGBColorSpace;
    image.onload=()=>{map.needsUpdate=true};
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    reflex=new T.Mesh(new T.PlaneGeometry(glass,glass),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:false}));
    reflex.renderOrder=2;holder.add(reflex);
  }
  function mount(body,optic,mode,install){
    const key=Shelf.asset(body,optic),root=$('carried'),shoe=$('shoe');
    const id=++load,changed=asset!==key;
    asset=key;point=points[key];
    const img=$('gear'),scale=clamp(.66+Math.min(550,optic.length)*.00083+optic.diameter*.00065,.72,1.24);
    heavy=clamp(.8+optic.weight/5400,.86,1.5);
    root.style.setProperty('--kit-scale',scale);
    root.style.setProperty('--axis',point[0]);
    root.style.setProperty('--pivot',point[0]*100+'% '+point[1]*100+'%');
    root.dataset.rig=key;img.dataset.brand=body.id;
    shoe.style.left=point[2]*100+'%';shoe.style.top=point[3]*100+'%';
    shoe.style.opacity=mode==='dot'?1:0;
    reset();
    if(skin){
      holder.remove(skin);skin.material.uniforms.photo.value.dispose();
      skin.material.dispose();skin.geometry.dispose();skin=null;
    }
    root.classList.remove('depth');
    if(changed)img.src=file(key);
    const show=()=>{
      if(id!==load||!img.naturalWidth)return;
      mounted={img,body,optic};skin=model(img,body,optic,scale);sight();
      if(install&&!reduced.matches&&!hold)installation={start:performance.now(),enter:mode==='dot',click:false};
    };
    if(img.complete)show();else img.decode().then(show,()=>{});
  }
  function paint(renderer,t,lift,dip=0){
    if(!skin||lift>=.83)return;
    const mobile=touchDisplay.matches;
    const dot=CameraKit.mode==='dot';
    let dock=dot?1:0,reach=0;
    if(lift>0)installation=null;
    if(installation){
      const a=clamp((performance.now()-installation.start)/1040,0,1);
      const u=installation.enter?a:1-a;
      reach=smooth(0,.3,u)*(1-smooth(.7,1,u));
      dock=smooth(.23,.59,u);
      if(!installation.click&&a>(installation.enter?.59:.41)){audio.zoom();installation.click=true}
      if(a>=1)installation=null;
    }
    const m=motion,pace=cam.stride-.37;
    const walk=m.speed,stepX=walk*Math.sin(pace),stepY=walk*Math.cos(pace*2);
    const breath=reduced.matches?0:.0033*Math.sin(t*1.61)+.00075*Math.sin(3*t+.26);
    // The projected eye relief is set by the available photo below the
    // eyepiece. Approaching that plane enlarges the kit without exposing
    // a cut-off sleeve. The reflex sight has its own eye and longer relief.
    const {bottom,edge}=skin.userData;
    const end=dot?.71:.66;
    const low=1-smooth(.015,end-.035,lift);
    const elbow=smooth(.00,.51,lift),draw=smooth(.29,end,lift);
    const sightScale=Math.min(.87,cam.w/cam.h*(mobile?.5:.56));
    const close=dot?glass/sightScale:Math.min(.162,bottom/.535);
    const z=1-.39*elbow-(.61-close)*draw-.22*reach;
    const shoulder=clamp((bottom-.016)/edge,.13,.215);
    const roll=low*(shoulder+.028*m.x+.014*stepX+.8*breath)-.045*reach;
    const sway=low*(.139+.014*stepX-.022*m.x+.7*breath);
    const bounce=low*(.009*stepY+breath-.014*m.y-.052*m.peek-.013*walk);
    const level=.453*(1-.18*elbow-.82*draw)-.036*reach;
    const align=dot?draw:0;
    const dotHeight=shoeBase.y+glass*.61;
    holder.position.set((sway-.045*reach)*z-align*shoeBase.x,
      (-level+bounce)*z-align*dotHeight,-z);
    holder.rotation.set(0,0,roll);
    const limit=bottom*Math.cos(roll)-edge*Math.abs(Math.sin(roll))-.504*z;
    holder.position.y=Math.min(holder.position.y,limit)-dip*.62*z;
    const u=skin.material.uniforms;
    const fade=dot?1-phase(lift,true).seat:1-smooth(.635,end,lift);
    const proximity=dot?0:smooth(.44,.66,lift);
    const sun=Math.sin(.91-cam.yaw);
    const daylight=.98+.065*Math.cos(.91-cam.yaw)+.035*Math.sin(.68*cam.x+.74*cam.z)+cam.pitch*.04;
    if(cam.place===5)u.shade.value.set(.42,.53,.65);
    else u.shade.value.set(daylight*1.02,daylight,daylight*(cam.place===3?.895:.954));
    u.shade.value.multiplyScalar(1-.56*proximity);
    u.leaf.value.set(.36*cam.x+.28*Math.sin(cam.yaw)+sway,.38*cam.z+.29*cam.pitch+.14*draw,
      cam.place===4||cam.place<2?1:cam.place===5?0:.28);
    u.sun.value=sun;
    // As the line of sight rises above the lens hood, expose the world
    // through the sight glass before the stationary reticle lights up.
    u.fade.value=dot?1-smooth(.46,.67,lift):fade;
    u.body.value=fade;
    u.focus.value=(mobile?.38:.28)+2.75*smooth(.31,end,lift);
    if(!fade)return;
    reflex.visible=dock>0;
    if(reflex.visible){
      reflex.position.copy(shoeBase);
      reflex.position.x+=.095*(1-dock);reflex.position.y+=glass*.47+.153*(1-dock);
      reflex.rotation.z=-.15*(1-dock);
      reflex.material.opacity=fade*smooth(0,.4,dock);
      reflex.material.color.setScalar(cam.place===5?.38:.93);
    }
    if(eye.aspect!==cam.w/cam.h){eye.aspect=cam.w/cam.h;eye.updateProjectionMatrix()}
    const auto=renderer.autoClear;
    try{
      renderer.autoClear=false;
      renderer.render(scene,eye);
      $('carried').classList.add('depth');
    }finally{renderer.autoClear=auto}
  }
  return {mount,step,reset,paint,phase,refreshWrap};
})();
