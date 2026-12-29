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
  const supported=place=>place===8||place===4&&typeof Shushan!=='undefined'&&Shushan.big;
  const vertexShader=`varying vec2 uv0;
    void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  const shared=`
    varying vec2 uv0;
    uniform sampler2D colour,zScene,zSun,air,grain;
    uniform mat4 inverseClip,shadowClip;
    uniform vec3 eye,sun;
    uniform vec2 pixel,stepUV,subPixel;
    uniform float seconds,power,winter;
    vec3 pointAt(vec2 uv){
      vec4 w=inverseClip*vec4(uv*2.-1.,texture2D(zScene,uv).r*2.-1.,1.);
      return w.xyz/w.w;
    }
    float lightAt(vec3 q){
      float dep=texture2D(zSun,q.xy).r;
      return smoothstep(-.00035,.00047,dep-q.z+.00062);
    }
    float gaps(vec2 uv){
      vec2 wind=vec2(seconds*.00023,0.);
      // Subtract the atlas translation so the pattern stays on the same
      // patch of earth as the shadow camera recentres along a path.
      vec2 g=texture2D(grain,(uv-.5*shadowClip[3].xy+wind)*.51).rg;
      return smoothstep(.23,.76,.6*g.x+.4*g.y);
    }
  `;
  // Integrate only the first 32 metres. The low resolution buffer carries
  // a depth guide to keep bright shafts behind close leaves and tree trunks.
  const scatter=shared+`
    uniform int samples;
    void main(){
      vec3 delta=pointAt(uv0)-eye;
      float d=min(length(delta),32.);
      vec3 from=(shadowClip*vec4(eye,1.)).xyz*.5+.5;
      vec3 inc=(shadowClip*vec4(normalize(delta),0.)).xyz*.5*d/float(samples);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      vec3 q=from+inc*jitter;
      float sum=0.,reach=0.;
      for(int i=0;i<24;i++){
        if(i>=samples)break;
        float t=(float(i)+jitter)*d/float(samples);
        float f=smoothstep(.25,2.,t)*exp2(-.091*t);
        float lit=lightAt(q);
        float edge=1.-smoothstep(.39,.50,max(abs(q.x-.5),abs(q.y-.5)));
        sum+=f*edge*lit*(.08+.92*gaps(q.xy));
        reach+=f*edge*lit;
        q+=inc;
      }
      gl_FragColor=vec4(vec2(sum,reach)*d*(.073/float(samples)),d/32.,1.);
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
        c=mix(c,.25*aa,.57);
      }
      vec3 warm=mix(vec3(1.,.764,.435),vec3(1.,.9,.78),winter);
      float facing=max(0.,dot(ray,sun));
      vec3 q=(shadowClip*vec4(p,1.)).xyz*.5+.5;
      float reach=1.-smoothstep(11.,27.,d);
      if(reach>.0){
        vec2 off=stepUV;
        float lit=.36*lightAt(q);
        lit+=.16*(lightAt(q+vec3(off,0.))+lightAt(q-vec3(off,0.))+
                  lightAt(q+vec3(off.x,-off.y,0.))+lightAt(q+vec3(-off.x,off.y,0.)));
        lit*=gaps(q.xy);
        c*=mix(vec3(1.),vec3(.54,.59,.68)+lit*warm,reach*min(1.,power));
      }
      float limit=min(1.,d/32.);
      vec2 beam=vec2(0.);
      for(int j=0;j<4;j++){
        vec2 v=vec2(float(j-2*(j/2)),float(j/2))-.5;
        vec3 sampleAir=texture2D(air,uv0+v*pixel).rgb;
        float w=1./(.07+abs(sampleAir.b-limit));
        beam+=vec2(sampleAir.r+.029*sampleAir.g,1.)*w;
      }
      float haze=power*(.165+1.34*pow(facing,5.))*beam.x/max(.001,beam.y);
      c*=exp(-power*.016*min(d,19.));
      c+=warm*haze*.62+vec3(.37,.49,.53)*power*.04*smoothstep(0.,22.,d);
      c+=warm*pow(facing,55.)*(.059+.23*dot(c,vec3(.23,.67,.10)))*power*smoothstep(4.,25.,d);
      float y=dot(c,vec3(.23,.67,.10));
      c=mix(vec3(y),c,.91);
      c*=mix(vec3(.948,1.005,1.025),vec3(1.059,1.01,.959),smoothstep(.037,.57,y));
      c=1.24*c/(1.+.335*c);
      c=pow(max(c,vec3(0.)),vec3(1.047));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`;
  function create(renderer,scene,camera,cam,mobile,reduce){
    const T=THREE,park=cam.place===8,cold=cam.season===3;
    const res=mobile?768:1024;
    const shade=new T.WebGLRenderTarget(res,res);
    shade.depthTexture=new T.DepthTexture(res,res);
    const fog=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
    const reflected=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace});
    const sunCamera=new T.OrthographicCamera(-40,40,40,-40,.15,125);
    const mirrorCamera=camera.clone(false);
    const centre=new T.Vector3(),anchor=new T.Vector3(),facing=new T.Vector3(),dir=new T.Vector3();
    const pools=[];
    let surface;
    if(!park)scene.traverse(o=>{
      if(o.material?.userData?.shoreLight){pools.push(o);surface=o.material.userData.shoreLight}
    });
    const sun=park?new T.Vector3(-.66,.52,-.59):new T.Vector3(.45,cold?.37:.45,-1);
    sun.normalize();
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
    noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;
    noise.generateMipmaps=true;noise.needsUpdate=true;
    const u={};
    for(const [name,value] of Object.entries({
      colour:null,zScene:null,zSun:shade.depthTexture,air:fog.texture,grain:noise,
      inverseClip:new T.Matrix4(),shadowClip:new T.Matrix4(),eye:camera.position,
      sun,pixel:new T.Vector2(),subPixel:new T.Vector2(),stepUV:new T.Vector2(.66/res,.66/res),seconds:0,samples:16,
      power:1,winter:cold?1:0,economy:false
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
    const bounds=park?[]:Shushan.lakes.map(l=>({lake:l,limit:85+Math.max(...l.radial)}));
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
    function draw(t,source,reduced,dynamic){
      const pos=camera.position;
      // Anchored in the world, independent of yaw. A turn in place costs
      // no extra shadow pass, and the active volume fits inside the atlas.
      visible.length=0;
      try{
        if(!loaded||centre.distanceToSquared(pos)>64){
          hideFlock(dynamic);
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
        // The depth and colour attachment is also the preview lens buffer.
        // Restore mip generation before the optical blur reads it again.
        source.texture.generateMipmaps=false;
        renderer.setRenderTarget(source);
        renderer.render(scene,camera);
        u.colour.value=source.texture;u.zScene.value=source.depthTexture;
        u.inverseClip.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
        u.seconds.value=reduce?0:t;
        u.samples.value=mobile?(reduced?10:16):(reduced?16:24);
        u.economy.value=mobile&&reduced;
        const limit=mobile?(reduced?240:336):(reduced?384:512);
        const ratio=Math.min(.32,limit/Math.max(source.width,source.height));
        fog.setSize(Math.max(1,Math.round(source.width*ratio)),Math.max(1,Math.round(source.height*ratio)));
        u.pixel.value.set(1/fog.width,1/fog.height);
        u.subPixel.value.set(.43/source.width,.43/source.height);
        u.power.value=cold?1.18:1.43;
        renderer.setRenderTarget(fog);renderer.render(shafts,lens);
        renderer.setRenderTarget(null);renderer.render(finish,lens);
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
  return {create,supported,set,get enabled(){return enabled}};
})();
