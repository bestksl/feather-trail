// Lens math and insect models use millimetres. A field perch transforms that
// optical frame to map metres without moving the walker or copying the animal.
const MacroStage=(()=>{
  'use strict';
  const T=THREE,V=T.Vector3,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const spread=id=>MacroField.species[id].unit==='翼展';
  const elevation=id=>spread(id)?1.03:[7,11,12].includes(Insects.form(id))?.48:.66;
  const heading=id=>spread(id)?-.27:[11,12,7].includes(Insects.form(id))?-1.23:-.89;
  const lift=id=>Insects.sizes[id]*(spread(id)?.057:[0,1,14,16,17].includes(Insects.form(id))?.25:.16);
  const colorSets=[
    ['#293718','#57702b','#a6984a'],['#255638','#8e9e40','#f7caaf'],
    ['#314f4b','#588c71','#c5d6ab'],['#663519','#b48b35','#f6d38f'],
    ['#1b4227','#547832','#dcbb57'],['#091425','#173041','#728479'],['#1d4b4c','#608e61','#ddd698']
  ];
  function backdrop(site){
    const c=document.createElement('canvas');c.width=1280;c.height=768;
    const g=c.getContext('2d'),colors=colorSets[site];
    const gradient=g.createLinearGradient(0,0,260,c.height);
    gradient.addColorStop(0,colors[2]);gradient.addColorStop(.37,colors[1]);gradient.addColorStop(1,colors[0]);
    g.fillStyle=gradient;g.fillRect(0,0,c.width,c.height);
    let seed=4917+site;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let i=0;i<440;i++){
      const x=rand()*1280,y=rand()*768,r=(i<270?50:6)*(1+rand()*2.2);
      const b=g.createRadialGradient(x,y,0,x,y,r);
      const color=i>269?(site===5?'#ffde8d':'#ffffde'):colors[i%3];
      b.addColorStop(0,color+'5a');b.addColorStop(.7,color+'4d');
      b.addColorStop(.9,color+'65');b.addColorStop(1,color+'00');
      g.fillStyle=b;g.fillRect(x-r,y-r,r*2,r*2);
    }
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
  }
  function lights(scene,night=false){
    const sky=new T.HemisphereLight(night?0xafcffe:0xfff9ee,0x938d65,night?1.05:1.72);
    const sun=new T.DirectionalLight(night?0xaccaff:0xfff2d4,night?1.1:2.05);
    sun.position.set(-2,4,1.8);
    const edge=new T.DirectionalLight(night?0xc4d2f6:0xffe7ac,1.2);edge.position.set(2,1,-3);
    scene.add(sky,sun,edge);
    if(night){
      const flash=new T.DirectionalLight(0xffedd5,1.52);flash.position.set(.5,1,3);scene.add(flash);
    }
  }
  function shade(){
    const c=document.createElement('canvas');c.width=c.height=96;
    const g=c.getContext('2d'),b=g.createRadialGradient(48,48,0,48,48,48);
    b.addColorStop(0,'#140c03bc');b.addColorStop(.5,'#140c034d');b.addColorStop(1,'#140c0300');
    g.fillStyle=b;g.fillRect(0,0,96,96);return new T.CanvasTexture(c);
  }
  function free(tree){
    const list=new Set();
    tree.traverse(o=>{
      if(o.geometry)list.add(o.geometry);
      for(const m of [].concat(o.material||[])){
        list.add(m);
        for(const prop of Object.values(m))if(prop?.isTexture)list.add(prop);
      }
    });
    for(const resource of list)resource.dispose();
  }
  // Thin-lens blur from view-space depth. Limit the kernel in live view;
  // a golden-angle disc avoids directional streaks around petals.
  const fragment=`
    varying vec2 uv0;
    uniform sampler2D photo,depth;
    uniform float focus,diameter,aspect,lens;
    uniform vec2 clip,streak;
    float distZ(vec2 p){
      float z=texture2D(depth,p).x;
      return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
    }
    void main(){
      float z=distZ(uv0);
      float radius=min(.027,diameter*abs(1.-focus/z));
      // Keep the plane of focus sharp. The pan direction is measured from
      // the camera between frames and expressed in exposure-length UV units.
      vec2 motion=streak*smoothstep(.008,.085,abs(1.-focus/z));
      vec3 col=texture2D(photo,uv0).rgb;
      if(radius>.00035||dot(motion,motion)>.000001){
        vec3 sum=col;float total=1.;
        vec2 d=vec2(1.,0.);
        for(int i=0;i<SAMPLES;i++){
          float r=sqrt((float(i)+.5)/float(SAMPLES));
          vec2 p=uv0+d*r*vec2(radius,aspect*radius)+motion*(fract(float(i)*.75487767)-.5);
          float z2=distZ(p);
          float w=z2<z?smoothstep(.0,.00065,diameter*abs(1.-focus/z2)-r*radius*.75):1.;
          vec3 c=texture2D(photo,p).rgb;
          w*=1.+1.5*smoothstep(.62,1.,max(c.r,max(c.g,c.b)));
          sum+=w*c;total+=w;
          d=mat2(-.73737,.67549,-.67549,-.73737)*d;
        }
        col=sum/total;
      }
      vec2 edge=uv0-.5;
      col*=mix(1.,1.04-.53*dot(edge,edge),lens);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`;
  function perch(site,id,rotation,point,coarse=false){
    const sp=MacroField.species[id];
    const width=sp.kind==='bark'?Math.max(54,sp.size*1.55):sp.kind==='reed'?40:clamp(sp.size*1.26,40,96);
    const angle=(point?.yaw||0)+rotation,c=Math.cos(angle)*.001,s=Math.sin(angle)*.001;
    const soil=point?(x,z)=>1000*(Trail.floor(point.x+c*x+s*z,point.z+c*z-s*x,site)-point.y-point.height):null;
    return Microflora.perch(sp.kind,width,37*site+MacroField.routes[site].indexOf(id)+1,soil,coarse);
  }
  function makeSpot(parent,site,id,foot,rotation,shadow=shade(),point=null){
    const sp=MacroField.species[id],bug=Insects.create(id,!point);
    const plant=perch(site,id,rotation,point);
    plant.position.copy(foot);plant.rotation.y=rotation;
    const contact=new T.Mesh(new T.PlaneGeometry(1,1,6,6),new T.MeshBasicMaterial({
      map:shadow,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
    contact.rotation.x=-Math.PI/2;contact.position.copy(foot);contact.position.y+=.15;
    const width0=sp.size*(spread(id)?.48:1);
    contact.scale.set(width0*1.05,width0*.58,1);
    bug.root.position.copy(foot);bug.root.rotation.y=heading(id);
    parent.add(plant,contact,bug.root);
    parent.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(plant);
    const cos=Math.cos(rotation),sin=Math.sin(rotation),height=plant.userData.support;
    const support=(x,z)=>height(x*cos-z*sin,z*cos+x*sin);
    return {id,bug,foot,contact,plant,bounds,support,center:foot.clone().add(new V(0,lift(id),0)),start:null,flight:0};
  }
  function standaloneRenderer(canvas){
    const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'});
    return renderer;
  }
  function create(canvas){
    const field=typeof FieldInsects==='undefined'?null:World.field;
    const renderer=field?.renderer||standaloneRenderer(canvas);
    const scene=field?.scene||new T.Scene(),camera=new T.PerspectiveCamera(36,1,1,3500);
    const anchor=field?FieldInsects.current.root:null;
    const unit=field ? .001 : 1;
    const worldPoint=p=>anchor?anchor.localToWorld(p.clone()):p;
    const ray=new T.Raycaster(),point=new T.Vector2(),screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const hasDepth=renderer.capabilities.isWebGL2||renderer.extensions.has('WEBGL_depth_texture');
    const target=new T.WebGLRenderTarget(1,1,{samples:renderer.capabilities.isWebGL2?Math.min(2,renderer.capabilities.maxSamples):0});
    target.depthTexture=new T.DepthTexture(1,1);
    const uniforms={photo:{value:target.texture},depth:{value:target.depthTexture},focus:{value:260},diameter:{value:.1},aspect:{value:1},clip:{value:new T.Vector2(1,3500)}};
    uniforms.streak={value:new T.Vector2()};
    uniforms.lens={value:1};
    const material=new T.ShaderMaterial({uniforms,defines:{SAMPLES:touchDisplay.matches?14:23},
      vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment,depthTest:false,depthWrite:false});
    screen.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
    const spots=field?[FieldInsects.current]:[];
    function clear(){
      if(field)return;
      for(const s of spots){scene.remove(s.bug.root);s.bug.dispose()}
      spots.length=0;
      scene.background?.dispose();scene.background=null;
      free(scene);scene.clear();
    }
    function load(site){
      if(field)return;
      clear();scene.background=backdrop(site);
      scene.fog=new T.FogExp2(site===5?0x172637:0x9ba467,site===5?.00043:.00019);
      lights(scene,site===5);
      scene.add(Microflora.garden(site,site*31+52));
      const shadow=shade();
      const ids=MacroField.routes[site];
      for(const [j,index] of [3,1,0,2,4].entries()){
        const foot=new V((j-2)*155,[20,8,27,1,19][j],[-21,29,0,-37,18][j]);
        spots.push(makeSpot(scene,site,ids[index],foot,.23*Math.sin(j*4.5+site),shadow));
      }
    }
    let state,glideDepth;
    const offset=new V();
    function setCamera(view){
      state=view;
      const {at,mm,ratio,tilt,az,aspect}=view;
      const distance=mm*(1+1/ratio);
      camera.position.set(Math.sin(az)*Math.cos(tilt),Math.sin(tilt),Math.cos(az)*Math.cos(tilt)).multiplyScalar(distance).add(at);
      camera.aspect=aspect;
      camera.fov=360/Math.PI*Math.atan((view.sensor||36)/(2*aspect*mm*(1+ratio)));
      if(anchor)anchor.localToWorld(camera.position);
      camera.near=Math.max(.5,Math.min(distance*.18,28))*unit;
      camera.far=field?field.camera.far:distance+2200;
      const aim=worldPoint(at);
      camera.lookAt(aim);glideDepth=0;
      const from=view.origin,u=view.mix??1;
      if(from&&u<1){
        // Interpolate image scale in stops. In camera space the subject
        // glides from the tapped pixel to the centre. A world-space lerp
        // would sweep it out of frame when starting on a long prime.
        offset.copy(aim).applyMatrix4(from.matrixWorldInverse);
        const depth=Math.max(.01,-offset.z),wide=1/from.projectionMatrix.elements[5];
        const tight=(view.sensor||36)/(2*aspect*mm*(1+ratio));
        const tan=wide*Math.pow(tight/wide,u);
        const z=depth*Math.pow(distance*unit/depth,u);
        const scale=-(1-u)*z*tan/(depth*wide);
        camera.fov=360/Math.PI*Math.atan(tan);
        camera.quaternion.slerp(from.quaternion,1-u);
        offset.set(offset.x*scale*aspect/from.aspect,offset.y*scale,z);
        camera.position.copy(aim).add(offset.applyQuaternion(camera.quaternion));
        camera.near=from.near+(camera.near-from.near)*u;
        glideDepth=z/unit;
      }
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
      uniforms.clip.value.set(camera.near/unit,camera.far/unit);
    }
    const rest={x:0,y:0,z:0,pitch:0,yaw:0,roll:0,beat:0,stage:'停栖'};
    function tick(t){
      if(field){InsectMotion.tick(spots[0],t,true);return}
      for(const s of spots){
        const {bug,foot}=s;
        let p=s.start==null?rest:MicroFlight.pose(s.id,t-s.start);
        if(p.done){s.start=null;p=rest}
        s.flight=p.beat;s.phase=p.stage;s.airborne=p.y>.035*Insects.sizes[s.id];
        bug.root.position.set(foot.x+p.x,foot.y+p.y,foot.z+p.z);
        bug.root.rotation.set(p.pitch,heading(s.id)+p.yaw,p.roll,'YXZ');
        bug.tick(t+s.id*.82,p.beat);
        s.contact.material.opacity=Math.max(0,1-p.y/(Insects.sizes[s.id]*.25));
        bug.root.updateMatrixWorld(true);
      }
    }
    function project(p){return projected(worldPoint(p))}
    function projected(p){
      const v=p.clone().project(camera);
      return {x:.5+v.x*.5,y:.5-v.y*.5,z:v.z};
    }
    function eye(s,side=0){
      const p=s.bug.root.localToWorld((side?s.bug.otherEye:s.bug.eye).clone());
      return {...projected(p),distance:p.distanceTo(camera.position)/unit};
    }
    function locate(x,y){
      point.set(x*2-1,1-y*2);ray.setFromCamera(point,camera);
      let nearest;
      for(const s of spots){
        const p=s.bug.root.position;
        if(ray.ray.distanceToPoint(worldPoint(p))>Insects.sizes[s.id]*1.5*unit)continue;
        const hit=ray.intersectObject(s.bug.root,true)[0];
        if(hit&&(!nearest||hit.distance<nearest.distance))nearest={
          spot:s,distance:hit.distance,point:hit.point,eye:!!hit.object.userData.compoundEye
        };
      }
      if(!nearest)return null;
      // A neighbouring flower can hide the active perch at grazing angles.
      for(const s of spots){
        if(!ray.ray.intersectsBox(s.bounds))continue;
        const obstruction=ray.intersectObject(s.plant,true)[0];
        if(obstruction&&obstruction.distance+.05*unit<nearest.distance)return null;
      }
      nearest.depth=-nearest.point.clone().applyMatrix4(camera.matrixWorldInverse).z/unit;
      nearest.distance/=unit;
      return nearest;
    }
    function draw(width,height,focus,aperture){
      const {ratio,mm,aspect}=state;
      if(field){
        if(canvas.width!==width||canvas.height!==height)renderer.setDrawingBufferSize(width,height,1);
        field.prepare(clock,group,camera);
      }else if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
      if(!hasDepth){renderer.render(scene,camera);return}
      target.setSize(width,height);
      const lens=state.mix??1;
      uniforms.focus.value=glideDepth||focus;uniforms.aspect.value=aspect;
      uniforms.lens.value=lens;
      if(state.streak)uniforms.streak.value.copy(state.streak);
      else uniforms.streak.value.set(0,0);
      uniforms.diameter.value=lens*lens*.32*mm*ratio/((state.sensor||36)*aperture);
      renderer.setRenderTarget(target);
      try{renderer.render(scene,camera)}finally{renderer.setRenderTarget(null)}
      renderer.render(screen,ortho);
    }
    function snapshot(width,height,focus,aperture,continuous=false){
      const w=canvas.width,h=canvas.height;
      try{
        draw(width,height,focus,aperture);
        const c=document.createElement('canvas');
        c.width=Math.round(360*Math.min(1,width/height));c.height=Math.round(360*Math.min(1,height/width));
        c.getContext('2d').drawImage(canvas,0,0,c.width,c.height);
        return {src:canvas.toDataURL('image/jpeg',continuous ? .89 : .95),thumb:c.toDataURL('image/jpeg',.82)};
      }finally{draw(w,h,focus,aperture)}
    }
    function dispose(){
      clear();target.dispose();screen.children[0].geometry.dispose();material.dispose();
      if(field)return;
      renderer.dispose();renderer.forceContextLoss();
    }
    return {load,spots,draw,snapshot,tick,eye,project,setCamera,locate,dispose};
  }
  let studio;
  const thumbs=new Map();
  function thumbnail(id){
    if(thumbs.has(id))return thumbs.get(id);
    if(!studio){
      studio=new T.WebGLRenderer({antialias:true,alpha:true});
      studio.setSize(400,300,false);
    }
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,4/3,.1,2000);
    lights(scene);
    const bug=Insects.create(id);bug.tick(.5,0);
    try{
      bug.root.rotation.y=heading(id);scene.add(bug.root);
      const box=new T.Box3().setFromObject(bug.root,true),at=box.getCenter(new V());
      const radius=box.getSize(new V()).length()*.5;
      cam.position.set(0,Math.sin(elevation(id)),Math.cos(elevation(id))).multiplyScalar(radius*3.9).add(at);
      cam.lookAt(at);studio.render(scene,cam);
      const image=studio.domElement.toDataURL('image/webp',.91);thumbs.set(id,image);return image;
    }finally{bug.dispose()}
  }
  return {create,elevation,thumbnail,makeSpot,perch,free};
})();
