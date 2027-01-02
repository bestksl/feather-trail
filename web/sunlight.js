// The walking camera shares the colour and depth buffers already reserved
// for the telephoto lens. Nothing here moves the sun with the player's gaze.
const FieldLight=(()=>{
  const key='xy:fieldLight';
  let enabled=true;
  try{enabled=localStorage.getItem(key)!=='off'}catch{}
  function set(on){
    enabled=!!on;
    try{localStorage.setItem(key,enabled?'on':'off')}catch{}
  }
  const supported=place=>place>=0&&place<=8;
  const landscape=place=>place===8||place===4&&typeof Shushan!=='undefined'&&Shushan.v5;
  const vertexShader=`varying vec2 uv0;
    void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  const shared=`
    varying vec2 uv0;
    uniform sampler2D colour,air,grain;
    uniform highp sampler2D zScene;
    uniform highp sampler2DShadow zSun;
    uniform mat4 inverseClip,shadowClip;
    uniform vec3 eye,sun,tint;
    uniform vec2 pixel,subPixel;
    uniform float seconds,power,forwardGain,forest,leafTurn;
    uniform bool trail;
    vec3 pointAt(vec2 uv){
      vec4 w=inverseClip*vec4(uv*2.-1.,texture2D(zScene,uv).r*2.-1.,1.);
      vec3 p=w.xyz/w.w;
      // The scanned trail paints the floor onto its panorama without
      // writing depth. Stop at the trail plane before it reaches our feet.
      if(trail&&p.y<0.)p=mix(eye,p,eye.y/(eye.y-p.y));
      return p;
    }
    float lightAt(vec3 q){
      // Compare four adjacent depths before filtering, in one hardware tap.
      // Interpolating depth itself leaks light around thin branches.
      return texture(zSun,vec3(q.xy,q.z-.00062));
    }
    vec2 gaps(vec2 uv){
      vec2 wind=vec2(seconds*.00023,0.);
      // Keep the gaps between shafts fixed as the sun camera recentres.
      vec4 g=texture2D(grain,(uv-.5*shadowClip[3].xy+wind)*.51);
      float gap=.58*g.x+.42*g.y;
      // The remaining two channels describe opposite edges of each
      // opening. Flutter changes their balance, not the sun's direction.
      float slit=gap+.17*(mix(g.b,g.a,leafTurn)-.5);
      return vec2(smoothstep(.31,.76,gap),smoothstep(.55,.735,slit));
    }
  `;
  // Integrate only the first 32 metres. The low resolution buffer carries
  // a depth guide to keep bright shafts behind close leaves and tree trunks.
  const scatter=shared+`
    uniform int samples;
    void main(){
      vec3 delta=pointAt(uv0)-eye;
      float d=min(length(delta),32.);
      // Keep the original forward scattering in RG. A uses the same sun
      // samples for narrower shafts under trees, even across the trail.
      vec3 ray=normalize(delta);
      float facing=dot(ray,sun);
      if(d<3.||(forest<=0.&&facing<.42)){
        gl_FragColor=vec4(0.,0.,d/32.,0.);return;
      }
      float stepUV=1./float(samples);
      float stride=d*stepUV;
      float span=16.+16.*smoothstep(.10,.42,facing);
      vec3 from=(shadowClip*vec4(eye,1.)).xyz*.5+.5;
      vec3 axis=(shadowClip*vec4(ray,0.)).xyz*.5;
      // Near the optical axis successive samples cover nearly the
      // same leaf. A shallower dither there avoids granular moving edges.
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      float jitter=.5+(noise-.5)*mix(1.,.53,smoothstep(.80,1.,facing));
      float sum=0.,reach=0.,total=0.,core=0.;
      for(int i=0;i<24;i++){
        if(i>=samples)break;
        // Spend more of the same sample budget near the viewer. The
        // derivative compensates for the widening intervals in the distance.
        float u=(float(i)+jitter)*stepUV;
        float t=d*u*(.56+.44*u);
        if(t>span)break;
        vec3 q=from+axis*t;
        float edge=1.-smoothstep(.39,.50,max(abs(q.x-.5),abs(q.y-.5)));
        float f=smoothstep(.25,2.,t)*exp2(-.091*t)*edge*(.56+.88*u);
        float lit=f*lightAt(q);
        vec2 gap=gaps(q.xy);
        sum+=lit*(.08+.92*gap.x);
        reach+=lit;
        total+=f;
        core+=lit*gap.y*smoothstep(1.25,4.65,t)*(1.-smoothstep(span-4.,span,t));
      }
      // A shaft needs both shade and light. Suppress unbroken sun over
      // clearings, then roll off the brightest cores instead of clipping.
      float broken=1.-smoothstep(.53,.97,reach/max(total,.001));
      float flux=max(0.,core-.086*reach)*stride*.67;
      float beam=broken*mix(.53,1.,smoothstep(-1.,.1,facing))*flux/(1.+flux);
      // Keep the gaps between neighbouring shafts dark. On the smaller
      // trails the painted sky already includes its own forward glow.
      beam*=.27+.73*smoothstep(.02,.30,beam);
      // Unbroken sunlight has almost no visible path. Keep a hint of
      // warm air in a clearing without laying haze over open water.
      float fill=.12+.88*broken;
      gl_FragColor=vec4(vec2(sum,reach)*stride*.073*fill,d/32.,beam);
    }`;
  const resolve=shared+`
    uniform bool economy;
    void main(){
      vec3 p=pointAt(uv0),delta=p-eye;
      float d=length(delta);
      vec3 ray=normalize(delta);
      vec3 c=texture2D(colour,uv0).rgb;
      // Offscreen previews have no hardware MSAA. Filter the four subpixel
      // corners together to soften hard alpha-tested leaves against the sky.
      // Save four full-resolution taps on a phone at its last preview tier.
      if(!economy){
        vec2 flip=vec2(subPixel.x,-subPixel.y);
        vec3 aa=texture2D(colour,uv0+subPixel).rgb+texture2D(colour,uv0-subPixel).rgb+
          texture2D(colour,uv0+flip).rgb+texture2D(colour,uv0-flip).rgb;
        vec3 residual=abs(c-.25*aa);
        float edge=max(residual.r,max(residual.g,residual.b));
        c=mix(c,.25*aa,.32*smoothstep(.016,.135,edge));
      }
      // Maps already shade the ground and fog the distance. The sun
      // depth atlas only lights air, never projects its texels on the path.
      float facing=dot(ray,sun);
      if((facing>.46||forest>0.)&&d>3.5){
        float limit=min(1.,d/32.);
        vec3 beam=vec3(0.);
        for(int j=0;j<4;j++){
          // In economy mode keep just the opposing depth samples.
          if(economy&&j>=2)break;
          vec2 v=economy?vec2(float(j)-.5):vec2(float(j-2*(j/2)),float(j/2))-.5;
          vec4 sampleAir=texture2D(air,uv0+v*pixel);
          float dz=abs(sampleAir.b-limit);
          float w=1./(.004+dz*dz);
          beam+=vec3(max(0.,sampleAir.r-.29*sampleAir.g),sampleAir.a,1.)*w;
        }
        float angle=smoothstep(.46,1.,facing);
        // The wide view keeps its distance fade. Light integrated in the
        // first few metres continues across distant leaves and sky gaps.
        // Applying the long-range fade to it outlines every leaf at night.
        float forward=forwardGain*angle*angle*beam.x*(1.-.80*smoothstep(45.,180.,d));
        float local=power*forest*beam.y*smoothstep(-.54,.02,ray.y);
        // A face-on shaft foreshortens to a bright opening, not a
        // luminous sheet. Keep the sun disc in the sky shader, separate
        // from the scattered light in front of foliage and wildlife.
        float crossLight=smoothstep(.0006,.043,1.-facing);
        float shaft=smoothstep(3.5,14.,d)*(forward+local)/max(.001,beam.z);
        shaft*=.38+.62*crossLight;
        float luminance=dot(c,vec3(.22,.71,.07));
        float contrast=.61+.39*smoothstep(.008,.095,luminance);
        float scatter=shaft/(1.+1.23*shaft);
        vec3 room=max(vec3(0.),vec3(1.)-c);
        c+=tint*room*contrast*scatter;
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`;
  function create(renderer,scene,camera,cam,mobile,reduce){
    const T=THREE,place=cam.place,cold=cam.season===3,night=place===5;
    const wide=landscape(place),splats=scene.userData.trailSplats;
    // Use the sky disc where it differs from a local shadow light. The
    // island, dam and lakeside already aim their key light at the disc.
    const light=scene.children.find(o=>o.isDirectionalLight);
    const sun=scene.userData.skyAxis||new T.Vector3().subVectors(light.position,light.target.position).normalize();
    const dusk=place===2||place===3||cam.season===2&&!wide;
    // Three blends stock fog after output conversion. A linear lens
    // target therefore lifts the black level much more on misty paths.
    const pathFog=!wide&&!night&&scene.fog?.isFogExp2?scene.fog:null;
    const tint=night?new T.Vector3(.74,.945,1):cold?new T.Vector3(1,.90,.78):
      dusk?new T.Vector3(1,.64,.30):place===1?new T.Vector3(1,.78,.65):new T.Vector3(1,.818,.39);
    const res=mobile?768:1024;
    const shade=new T.WebGLRenderTarget(res,res);
    shade.depthTexture=new T.DepthTexture(res,res);
    shade.depthTexture.compareFunction=T.LessEqualCompare;
    shade.depthTexture.minFilter=shade.depthTexture.magFilter=T.LinearFilter;
    const fog=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
    const reflected=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace});
    const sunCamera=new T.OrthographicCamera(-40,40,40,-40,.15,125);
    const mirrorCamera=camera.clone(false);
    const centre=new T.Vector3(),anchor=new T.Vector3(),facing=new T.Vector3(),dir=new T.Vector3();
    const pools=[];
    let surface;
    if(place===4&&wide)scene.traverse(o=>{
      if(o.material?.userData?.shoreLight){pools.push(o);surface=o.material.userData.shoreLight}
    });
    const quad=new T.PlaneGeometry(2,2),lens=new T.OrthographicCamera(-1,1,1,-1,0,1);
    // No random calls shared with wildlife, including when switching quality.
    const size=128,data=new Uint8Array(size*size*4);
    let seed=479;
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      data[i]=seed>>>24;
    }
    const noise=new T.DataTexture(data,size,size);
    noise.wrapS=noise.wrapT=T.RepeatWrapping;
    // Ray jitter is not a texture footprint. Implicit mip selection
    // would blur adjacent gaps together as the view pans.
    noise.magFilter=noise.minFilter=T.LinearFilter;
    noise.generateMipmaps=false;noise.needsUpdate=true;
    const u={};
    for(const [name,value] of Object.entries({
      colour:null,zScene:null,zSun:shade.depthTexture,air:fog.texture,grain:noise,
      inverseClip:new T.Matrix4(),shadowClip:new T.Matrix4(),eye:camera.position,
      sun,pixel:new T.Vector2(),subPixel:new T.Vector2(),seconds:0,samples:16,
      power:night?.16:cold?.52:(wide||place===6)?.76:.49,
      forwardGain:0,forest:0,leafTurn:.5,tint,trail:!!splats,economy:false
    }))u[name]={value};
    function pass(fragmentShader,name){
      const plane=new T.Mesh(quad,new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,
        depthTest:false,depthWrite:false}));
      plane.name=name;plane.frustumCulled=false;
      return plane;
    }
    const shafts=pass(scatter,'林间散射'),finish=pass(resolve,'山湖光影');
    let loaded=false,previous=null,lastMirror=-Infinity;
    const hidden=[],visible=[];
    // Most of the mountain lies far outside every pond. Reject those
    // bounding squares before any polar lookup in the shoreline survey.
    const bounds=surface?Shushan.lakes.map(l=>({lake:l,limit:85+Math.max(...l.radial)})):[];
    function bank(){
      const eye=camera.position;
      let pool=null,nearest=85;
      for(const {lake:s,limit} of bounds){
        if(eye.y<s.y+.06||eye.y>s.y+40)continue;
        const dx=eye.x-s.x,dz=eye.z-s.z;
        if(Math.abs(dx)>limit||Math.abs(dz)>limit)continue;
        const distance=Math.hypot(dx,dz)-s.edge(Math.atan2(dz,dx));
        if(distance<nearest){nearest=distance;pool=s}
      }
      return pool;
    }
    function hideFlock(dynamic){
      for(const o of dynamic.values())if(o.visible){o.visible=false;visible.push(o)}
    }
    function shore(t,throttle,dynamic){
      if(!surface)return;
      surface.shoreBlend.value=0;
      const pool=bank();
      if(!pool){previous=null;return}
      const pos=camera.position;
      camera.getWorldDirection(dir);
      const distance=pos.distanceToSquared(anchor),cos=dir.dot(facing);
      const aspect=camera.aspect;
      // Keep a slightly wider view of the shore. Reproject world coordinates
      // every frame, refreshing the cached image only as parallax demands.
      if(previous!==pool||Math.abs(mirrorCamera.aspect-aspect)>.001||
        cos<.964||distance>16||t<lastMirror||
        (t-lastMirror>(throttle?.30:.14)&&(distance>.36||cos<.996))){
        if(!visible.length)hideFlock(dynamic);
        const edge=mobile?448:800;
        reflected.setSize(Math.round(edge*Math.min(1,aspect)),Math.round(edge/Math.max(1,aspect)));
        mirrorCamera.copy(camera,false);
        mirrorCamera.position.y=2*pool.y-pos.y;
        mirrorCamera.rotation.x=-camera.rotation.x;
        mirrorCamera.zoom*=.74;
        mirrorCamera.updateProjectionMatrix();
        mirrorCamera.updateMatrixWorld(true);
        surface.shoreClip.value.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse);
        try{
          for(const o of pools)if(o.visible){hidden.push(o);o.visible=false}
          renderer.setRenderTarget(reflected);
          renderer.render(scene,mirrorCamera);
        }finally{
          for(const o of hidden)o.visible=true;
          hidden.length=0;
        }
        previous=pool;lastMirror=t;anchor.copy(pos);facing.copy(dir);
      }
      surface.shoreImage.value=reflected.texture;
      surface.shoreHeight.value=pool.y;
      surface.shoreBlend.value=Math.min(1,(40-pos.y+pool.y)/14);
    }
    function draw(t,source,reduced,dynamic,forest=0,present){
      u.forest.value=forest;
      u.forwardGain.value=wide?(cold?.45:.62):forest*(night?.067:cold?.22:.30);
      const pos=camera.position;
      // Anchored in the world, independent of yaw. A turn in place costs
      // no extra shadow pass, and the active volume fits inside the atlas.
      visible.length=0;
      try{
        if(!loaded||centre.distanceToSquared(pos)>64){
          hideFlock(dynamic);
          // The scanned trail has solid branch proxies. Its translucent
          // colour splats are sorted for the player, never for the sun.
          if(splats?.visible){splats.visible=false;visible.push(splats)}
          centre.copy(pos);
          sunCamera.position.copy(centre).addScaledVector(sun,64);
          sunCamera.lookAt(centre);sunCamera.updateMatrixWorld(true);
          // Quantise lateral motion to texels, keeping the shadow edge still.
          const view=sunCamera.matrixWorldInverse.elements;
          const projection=sunCamera.projectionMatrix.elements;
          for(const i of [12,13]){
            const offset=view[i]*res/80;
            projection[i]=2*(Math.round(offset)-offset)/res;
          }
          u.shadowClip.value.multiplyMatrices(sunCamera.projectionMatrix,sunCamera.matrixWorldInverse);
          renderer.setRenderTarget(shade);renderer.render(scene,sunCamera);loaded=true;
        }
        shore(t,reduced,dynamic);
      }finally{
        for(const o of visible)o.visible=true;
        if(renderer.getRenderTarget())renderer.setRenderTarget(null);
      }
      try{
        // Bind first. After resizing for a photo or rotating the phone,
        // WebGL must allocate the whole mip chain for the shared lens.
        // Only skip generating its contents during this wide render.
        renderer.setRenderTarget(source);
        source.texture.generateMipmaps=false;
        const density=pathFog?.density;
        if(pathFog)pathFog.density=density*.77;
        try{renderer.render(scene,camera)}
        finally{if(pathFog)pathFog.density=density}
        u.colour.value=source.texture;u.zScene.value=source.depthTexture;
        u.inverseClip.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
        u.seconds.value=reduce?0:t;
        u.leafTurn.value=.5+.21*Math.sin(.94*u.seconds.value)+.093*Math.sin(2.73*u.seconds.value);
        u.samples.value=mobile?(reduced?10:16):(reduced?16:24);
        u.economy.value=mobile&&reduced;
        const limit=mobile?(reduced?240:336):(reduced?384:512);
        const ratio=Math.min(.32,limit/Math.max(source.width,source.height));
        fog.setSize(Math.max(1,Math.round(source.width*ratio)),Math.max(1,Math.round(source.height*ratio)));
        u.pixel.value.set(1/fog.width,1/fog.height);
        u.subPixel.value.set(.43/source.width,.43/source.height);
        renderer.setRenderTarget(fog);renderer.render(shafts,lens);
        renderer.setRenderTarget(null);
        if(present)present(finish,lens);
        else renderer.render(finish,lens);
      }finally{
        renderer.setRenderTarget(null);
        source.texture.generateMipmaps=true;
        if(surface)surface.shoreBlend.value=0;
      }
    }
    return {draw,dispose(){
      if(surface){surface.shoreBlend.value=0;surface.shoreImage.value=null}
      quad.dispose();shafts.material.dispose();finish.material.dispose();
      fog.dispose();reflected.dispose();shade.dispose();noise.dispose();
    }};
  }
  return {create,supported,landscape,set,get enabled(){return enabled}};
})();
