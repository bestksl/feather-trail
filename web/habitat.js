// A seeded reserve in metres. Batch repeated solids so a stand of trees, flowers
// or planks costs one draw per kind. Only nearby solid props block the player.
const Habitat=(()=>{
  const T=THREE, V=T.Vector3, C=T.Color;
  const {sin,cos,abs,min,max,hypot,PI}=Math;
  const palettes=[
    {sky:0x63afcf,haze:0xfff2ce,fog:0xc0dfd5,light:0xffedbf,grass:0x719e4e,path:0xceac75,
      water:0x298a89,leaves:[0x2b7654,0x478740,0x619c40,0x92b945,0x3e915c],hill:0x54867a},
    {sky:0x43a7eb,haze:0xffeddb,fog:0xdfdeeb,light:0xffefd9,grass:0x83c067,path:0xdeb184,
      water:0x37b5b4,leaves:[0xf67c9f,0xffabc3,0xffd6cc,0xffacab,0xf596aa],hill:0x7e9bb9},
    {sky:0x918db5,haze:0xffc372,fog:0xf7c595,light:0xffd794,grass:0xada63e,path:0xb59773,
      water:0x548797,leaves:[0x8b7932,0x99a04c,0xd88034,0xdfad43,0x62936a],hill:0x856883}
  ];
  function create(scene,place,images){
    const p=palettes[place],cherry=place===1,marsh=place===2;
    const bridges=marsh?Trail.bridgesAt(place).concat(Trail.outerBridges):Trail.bridgesAt(place),
      touch=matchMedia('(pointer:coarse)').matches;
    let seed=1237+place*3533;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const r=(a,b)=>a+(b-a)*rand(),pick=v=>v[Math.floor(rand()*v.length)];
    const color=(c,k=1)=>(c?.isColor?c.clone():new C(c)).multiplyScalar(k);
    const ground=(x,z)=>Trail.elevation(x,z,place),path=Trail.path;
    const bank=Trail.shore,far=z=>Trail.far(z,place);
    const obstacles=[],occluders=[],batch={},clouds=[],distant=[],up=new V(0,1,0);
    const mat=new T.MeshLambertMaterial({flatShading:true});
    const rotations=new T.Quaternion(),identity=new T.Quaternion(),m=new T.Matrix4();
    const shapes={spray:new T.IcosahedronGeometry(1),rock:new T.DodecahedronGeometry(1,marsh&&!touch?1:0),leaf:new T.IcosahedronGeometry(1),
      twig:new T.CylinderGeometry(.62,1,1,7),log:new T.CylinderGeometry(.91,1,1,9),
      block:new T.BoxGeometry(1,1,1),pine:new T.ConeGeometry(1,1,8),far:new T.IcosahedronGeometry(1)};
    const add=(kind,x,y,z,w,h,d,c,q=identity)=>{
      // Keep distant silhouettes together. The dense, near-field objects
      // otherwise submit the whole park even at the narrowest focal length.
      const cells=batch[kind]??=new Map();
      const split=marsh?kind==='rock':kind==='leaf'||kind==='twig'||kind==='spray';
      const span=marsh?18:10;
      const key=split?Math.floor(x/span)+65536*Math.floor(z/span):0;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push([m.compose(new V(x,y,z),q,new V(w,h,d)).clone(),c?.isColor?c:new C(c)]);
    };
    const rod=(a,b,radius,c,kind='twig')=>{
      const mid=a.clone().lerp(b,.5),v=b.clone().sub(a),h=v.length();
      add(kind,mid.x,mid.y,mid.z,radius,h,radius,c,rotations.setFromUnitVectors(up,v.normalize()));
    };
    const ball=(x,y,z,w,h,d,c,kind='rock')=>{
      rotations.setFromEuler(new T.Euler(r(-.17,.17),r(0,PI),r(-.22,.22)));
      add(kind,x,y,z,w,h,d,c,rotations);
    };
    const block=(x,y,z,w,h,d,c)=>add('block',x,y,z,w,h,d,c);
    const solid=(x,z,r)=>obstacles.push({x,z,r});
    scene.fog=new T.FogExp2(p.fog,marsh?.0115:.032);
    const sunDir=new V(.49,marsh?.135:.47,-.8).normalize();
    // The polders have a low tree line. Reflect the same panorama in the
    // channels, with the moving waves kept in world rather than screen space.
    const panorama=marsh&&images?.poldersky?new T.Texture(images.poldersky):null;
    scene.userData.skyAxis=panorama?new V(.385,.24,-.95).normalize():sunDir;
    if(panorama){
      panorama.colorSpace=T.SRGBColorSpace;
      panorama.wrapS=T.RepeatWrapping;panorama.needsUpdate=true;
    }
    const panoGLSL=`
      uniform sampler2D horizon;
      vec3 dusk(vec3 dir){
        float u=.5+.159154943*atan(dir.x,-dir.z);
        float v=.272+.654*asin(clamp(dir.y,-1.,1.));
        vec3 col=texture2D(horizon,vec2(u,v)).rgb;
        // Cross-fade the seam behind the entrance.
        col=mix(col,texture2D(horizon,vec2(1.-u,v)).rgb,smoothstep(.986,1.,u));
        return mix(col,vec3(.055,.157,.35),smoothstep(.87,1.16,v));
      }`;
    const skyFragment=panoGLSL+`
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        float sun=distance(dir,normalize(vec3(.385,.24,-.95)));
        vec3 c=dusk(dir)+vec3(.49,.27,.123)*exp(-13.*sun);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`;
    const waterFragment=panoGLSL+`
      varying vec3 wp;
      uniform float tick;
      void main(){
        vec3 v=wp-cameraPosition;
        vec3 dir=normalize(v);
        vec2 p=wp.xz;
        float a=sin(11.5*p.y+sin(2.*p.x+.73*tick)+2.3*tick);
        float b=sin(21.4*p.y-3.4*p.x+sin(1.73*p.x-tick)+1.87*tick);
        float f=a+b+sin(49.*p.y+1.3*p.x+.81*b+2.9*tick);
        float falloff=1.-smoothstep(9.,37.,length(v));
        vec3 refl=normalize(vec3(dir.x+a*.009*falloff,-dir.y+.023*f*falloff,dir.z));
        float sun=distance(refl,normalize(vec3(.385,.24,-.95)));
        vec3 c=mix(dusk(refl),vec3(.014,.148,.161),.27-dir.y*.59);
        float cover=100.;
        ${bridges.map(b=>'cover=min(cover,abs(p.y-('+b.toFixed(1)+')-.9));').join('\n')}
        float nearSide=3.25+sin(p.y*.28)*.72+sin(p.y*.56)*.24;
        float edge=min(p.x-nearSide,nearSide+9.+.8*cos(p.y*.34)-p.x);
        edge=max(edge,10.-length((p-vec2(36.,-7.))*vec2(1.,.68)));
        float shelter=smoothstep(1.,2.3,cover+.13*f)*smoothstep(.18,1.57,edge+.06*f);
        // 横城湖: the new closed lake reflects the same panorama as the river.
        float lakeEdge=1.-length((p-vec2(0.,138.))/vec2(46.,26.));
        shelter=max(shelter,smoothstep(.02,.18,lakeEdge+.07*f));
        // The Pai reach is open sky. End the canal's false bank shadow
        // south of the dike, keeping a narrow contact band at the edge.
        shelter=max(shelter,smoothstep(210.4,213.5,p.y+.12*f));
        c=mix(c*.32+vec3(.012,.04,.049),c,shelter);
        c+=vec3(1.,.83,.48)*shelter*exp(-sun*7.)*(.26+smoothstep(1.,2.3,f)*falloff);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`;
    const sky=new T.Mesh(new T.SphereGeometry(130,40,18),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{horizon:{value:panorama},zenith:{value:new C(p.sky)},haze:{value:new C(p.haze)},sun:{value:sunDir}},
      vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:panorama?skyFragment:`varying vec3 ray;uniform vec3 zenith,haze,sun;
      void main(){
        vec3 d=normalize(ray);float f=smoothstep(-.04,.61,d.y),glow=max(0.,dot(d,sun));
        vec3 c=mix(haze,zenith,f)+vec3(.62,.42,.18)*pow(glow,18.);
        c+=vec3(1.,.82,.46)*pow(glow,320.)*.62;
        c=mix(c,vec3(1.,.98,.85),smoothstep(.99912,.99925,glow));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
    }));sky.renderOrder=-100;scene.add(sky);
    const light=new T.DirectionalLight(p.light,marsh?4.29:2.1);
    if(marsh)light.position.set(18,15,-46);else light.position.set(18,28,-13);light.castShadow=true;
    Object.assign(light.shadow.camera,{left:-29,right:29,bottom:-28,top:28,near:.1,far:92});
    if(marsh){
      light.position.set(18,15,1);light.target.position.set(0,0,47);scene.add(light.target);
      Object.assign(light.shadow.camera,{left:-128,right:128,bottom:-132,top:132,near:.1,far:240});
    }
    light.shadow.camera.updateProjectionMatrix();const mapSize=touch?1024:2048;
    light.shadow.mapSize.set(mapSize,mapSize);
    light.shadow.bias=-.00023;light.shadow.normalBias=.026;
    scene.add(new T.HemisphereLight(0xddecff,0x9bb4ac,marsh?1.35:2.03),light);
    // Ridge silhouettes stay visible above the fog.
    if(!marsh)for(let layer=0;layer<2;layer++){
      const pos=[],cols=[],n=108,rr=layer?52:77;
      const h=a=>(layer?6:13)+sin(a*5+layer)*2.5+sin(a*11)*1.4+sin(a*17)*1.7+sin(a*4)*2.7;
      const point=(i,top)=>{const a=i*PI*2/n;
        const rad=rr+(top?sin(a*7)*4:0);
        pos.push(rad*sin(a),top?h(a):-8,rad*cos(a));
        const c=color(p.hill,top?1:.7).lerp(new C(p.fog),layer?.32:.61);cols.push(c.r,c.g,c.b);
      };
      for(let i=0;i<n;i++){point(i,0);point(i+1,0);point(i,1);point(i,1);point(i+1,0);point(i+1,1)}
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
      scene.add(new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide})));
    }
    // The trail and riverbed are cut into the same continuous mesh.
    function trailDistance(x,z){
      if(marsh)return Trail.dike(x,z);
      return Trail.creekPath(x,z,cherry?1:0);
    }
    const terrain=new T.PlaneGeometry(marsh?264:88,marsh?330*292/236:88,marsh?330:412,marsh?292:236).rotateX(-PI/2);
    if(marsh)terrain.translate(0,0,47+330*28/236);
    const pts=terrain.attributes.position,colors=[];
    for(let i=0;i<pts.count;i++){
      let x=pts.getX(i),z=pts.getZ(i);
      const height=ground(x,z);
      pts.setY(i,height);
      const edge=marsh&&z>164?210-z:min(max(bank(z)-x,x-far(z)),marsh?Math.min(Trail.pond(x,z),(Trail.lake2D(x,z)-.9)*40):Infinity);
      const road=trailDistance(x,z);
      const mix=min(1,max(0,(road-1.04+r(-.23,.23))/.45));
      let c=color(p.path).lerp(new C(p.grass),mix);
      if(edge<.97)c.lerp(new C(0x978a70),min(1,(.97-edge)*1.52));
      c.multiplyScalar(r(.92,1.04)+.074*cos(x*.64+z*.5)+.054*sin(z*1.86));
      colors.push(c.r,c.g,c.b);
    }
    terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
    const soil=marsh&&images?.['soil-small']?new T.Texture(images['soil-small']):null;
    if(soil){
      soil.wrapS=soil.wrapT=T.RepeatWrapping;
      soil.anisotropy=touch?2:4;
      soil.needsUpdate=true;
      // Stretch the grain along each timber's own length; color and wear
      // remain stable when turning, walking or switching to a longer lens.
      mat.onBeforeCompile=shader=>{
        shader.uniforms.soil={value:soil};
        shader.vertexShader='varying vec2 grain;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 axis=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vec2 scale=vec2(max(axis.x,axis.z)*1.7,axis.y*.38);
          if(axis.y<.22&&max(axis.x,axis.z)>1.)scale=vec2(.63,.28);
          grain=uv*scale+instanceMatrix[3].xy*.76;
        `);
        shader.fragmentShader='uniform sampler2D soil; varying vec2 grain;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          float grainValue=texture2D(soil,grain).r;
          diffuseColor.rgb*=.35+2.2*grainValue;
        `);
      };
    }
    const groundMaterial=new T.MeshLambertMaterial({vertexColors:true});
    if(soil)groundMaterial.onBeforeCompile=shader=>{
      shader.uniforms.soil={value:soil};
      shader.vertexShader='varying vec2 field;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfield=position.xz;');
      shader.fragmentShader='uniform sampler2D soil; varying vec2 field;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float line=sin(field.x*.91+field.y*.72+sin(field.x*1.31));
        vec2 uv=field*.38+.044*sin(field.yx);
        float sand=mix(texture2D(soil,uv).r,texture2D(soil,uv.yx*.76).r,smoothstep(-.76,.91,line));
        float shadow=.87+.22*sin(field.y*1.1+field.x*1.63+line)*sin(field.x*.91+line);
        diffuseColor.rgb*=shadow*(.18+2.8*sand);
      `);
    };
    // The two small trails share the park's seeded grain and litter.
    // Sample in metres, with no network assets or extra ground passes.
    const groundMaps=[];
    if(!marsh){
      const grit=Patina.texture(T,groundMaps);
      const leaves=groundLitter(cherry?0:1,tile=>new T.CanvasTexture(tile),cherry);
      leaves.wrapS=leaves.wrapT=T.RepeatWrapping;
      groundMaps.push(leaves);
      groundMaterial.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,{grit:{value:grit},duff:{value:leaves}});
        shader.vertexShader='varying vec2 trailXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          trailXZ=position.xz;`);
        shader.fragmentShader='varying vec2 trailXZ; uniform sampler2D grit,duff;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec4 grain=texture2D(grit,trailXZ*.31);
          vec4 leaf=texture2D(duff,trailXZ*mat2(.132,.087,-.087,.132));
          diffuseColor.rgb*=.59+dot(grain,vec4(.36,.29,.13,.03));
          diffuseColor.rgb=mix(diffuseColor.rgb,leaf.rgb,leaf.a*(.46+.48*grain.g));`);
      };
    }
    Lowlands.ground(scene,terrain,groundMaterial,null,marsh?5:6,marsh?7:6);
    const waterGeo=(marsh?new T.PlaneGeometry(340,474):new T.PlaneGeometry(78,84)).rotateX(-PI/2);
    if(marsh)waterGeo.translate(0,0,114);
    const water=new T.Mesh(waterGeo,new T.ShaderMaterial({
      uniforms:{tick:{value:0},horizon:{value:panorama},deep:{value:new C(p.water)},mist:{value:new C(p.fog)},gold:{value:new C(p.haze)}},
      vertexShader:'varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}',
      fragmentShader:panorama?waterFragment:`varying vec3 wp;uniform vec3 deep,mist,gold;uniform float tick;
        float hash(vec2 a){vec3 q=fract(a.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
        float noise(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
        void main(){
          vec3 v=cameraPosition-wp;float dist=length(v);v/=dist;
          vec2 uv=wp.xz;
          float ripple=noise(uv*vec2(1.9,3.8)+vec2(.09,-.31)*tick);
          float wave=noise(uv*vec2(3.,15.)+vec2(1.3*ripple,tick*1.08));
          float f=(wave-.5)*3.6+(ripple-.5)*1.78+.64*sin(uv.y*21.+tick*1.38+ripple*17.);
          float a=sin(wp.x*2.+3.*sin(wp.z*.81)+.16*f);
          vec3 c=mix(deep,mist,.15+.11*f+.08*a+.24*pow(1.-v.y,5.));
          c=mix(c,gold,.43*pow(max(0.,dot(v,normalize(vec3(-.52,.19,.8)))),14.)*(1.+.26*f));
          c+=smoothstep(1.52,2.37,f)*vec3(.63,.68,.52);
          gl_FragColor=vec4(mix(c,mist,smoothstep(12.,44.,dist)),1.);
          #include <colorspace_fragment>
        }`
    }));water.position.y=Trail.water;scene.add(water);
    // Narrow boardwalks and ropes. Plank edges show motion even when looking straight ahead.
    for(const z of bridges){
      if(marsh&&Trail.archAt(z))continue;
      const a=bank(z)-1.56,b=far(z)+1.55;
      for(let x=a;x<b;x+=.26){
        block(x,.053,z,.251,.12,2.48,color(0x9c704a,r(.75,1.18)));
        for(const side of [-1,1])block(x,.116,z+side*.985,.033,.008,.039,0x433a30);
      }
      for(const side of [-1,1]){
        const edge=z+side*1.18;
        block((a+b)/2,-.065,edge,b-a+.21,.28,.12,0x684934);
        const n=Math.ceil((b-a)/2);
        for(let j=0;j<=n;j++){
          const x=a+(b-a)*j/n;
          block(x,.17,edge,.152,1.5,.15,0x734f32);
          block(x,.87,edge,.17,.12,.17,0xe1b882);
          if(j){
            const mid=new V(x-(b-a)/(2*n),.61,edge);
            rod(new V(x-(b-a)/n,.75,edge),mid,.023,0xba8c53,'log');
            rod(mid,new V(x,.75,edge),.023,0xbc995e,'log');
          }
        }
      }
    }
    // Crown clusters and smaller leaf sprays break up the outline.
    function crown(x,y,z,size,palette,detail){
      const base=pick(palette),n=detail?10:5;
      for(let j=0;j<n;j++){
        const a=r(0,6.28),rad=r(.08,1.08)*size,w=r(.49,.95)*size;
        const xx=x+cos(a)*rad,zz=z+sin(a)*rad,yy=y+(size-rad)*.66+r(-.33,.38)*size;
        const c=color(rand()<.72?base:pick(palette),r(.78,1.19));
        if(detail){
          ball(xx,yy,zz,w,w*.721,w*.95,c,'leaf');
          for(let t=0;t<5;t++){
            const a=r(0,6.28),s=r(.16,.51)*w;
            ball(xx+cos(a)*w*.82,yy+r(-.32,.48)*w,zz+sin(a)*w*.82,s,s*.7,s,color(c,r(.71,1.37)),'leaf');
          }
        }else{
          clouds.push({x:xx,y:yy,z:zz,rx:w,ry:w*.79,rz:w,color:c});
          ball(xx,yy,zz,w,w*.79,w,c,'far');
        }
      }
    }
    function leaves(tip,amount=7){
      for(let j=0;j<amount;j++){
        const a=r(0,6.28),rad=r(.074,.235),w=r(.064,.178);
        const c=cherry?pick([0xffd2df,0xffb8c5,0xf697ac,0xe97e92]):pick(p.leaves);
        const end=new V(tip.x+cos(a)*rad,tip.y+r(-.09,.095),tip.z+sin(a)*rad);
        rod(tip,end,.009,0x5e6e36);
        ball(end.x,end.y,end.z,w,cherry?.077:.039,w*.68,c,'spray');
      }
    }
    function tree(x,z,h,detail,perch){
      const y=ground(x,z),rad=h*r(.031,.057),bark=color(cherry?0x623e37:0x624736,r(.73,1.12));
      const foot=new V(x,y-.11,z),mid=new V(x+r(-.35,.35),y+h*.46,z+r(-.24,.24));
      const head=new V(x+r(-.8,.8),y+h*.93,z+r(-.65,.65));
      rod(foot,mid,rad,bark);rod(mid,head,rad*.68,bark);
      if(detail){
        solid(x,z,rad+.102);
        obstacles[obstacles.length-1].isTree=true;
        if(perch){
          const b=foot.clone().lerp(mid,.54);
          const dy=mid.y-foot.y;
          obstacles[obstacles.length-1].bark=[b.x,b.y,b.z,rad*(1-.38*.54),
            (mid.x-foot.x)/dy,(mid.z-foot.z)/dy,-.38*rad/dy,7];
        }
        for(let k=0;k<5;k++){
          const a=k*1.26;
          rod(new V(x,y+.48,z),new V(x+cos(a)*rad*2.4,y-.04,z+sin(a)*rad*2.4),.48*rad,bark);
        }
      }
      if(perch){
        const tip=new V(...perch),base=foot.clone().lerp(mid,(tip.y-y)*.59/(mid.y-y));
        const elbow=base.clone().lerp(tip,.53);elbow.y=tip.y-.15;
        const anchor=tip.clone();anchor.y-=.044;
        // A single tapered span under both feet, rising just enough to
        // keep its upper edge level where the bird lands.
        const axis=tip.clone().sub(elbow);axis.y=0;axis.normalize();
        const heel=tip.clone().addScaledVector(axis,-.15);heel.y-=.0495;
        const toe=tip.clone().addScaledVector(axis,.15);toe.y-=.031;
        rod(base,elbow,.118,bark);rod(elbow,heel,.078,bark);
        rod(heel,toe,.052,bark);
        const extension=anchor.clone().lerp(elbow,-.57);extension.y+=.078;
        rod(toe,extension,.032,bark);leaves(extension);
        if(tip.y<1.79){
          const n=Math.ceil(base.distanceTo(extension)*3);
          for(let j=1;j<=n;j++){
            const q=base.clone().lerp(extension,j/n);
            if(Math.abs(q.x)>.52)solid(q.x,q.z,.096);
          }
        }
        for(let i=0;i<3;i++){
          const sprig=elbow.clone().add(new V(r(-.4,.37),r(.18,.59),r(-.34,.28)));
          sprig.y-=.067;
          rod(elbow,sprig,.027,bark);leaves(sprig,9);
        }
      }
      const palette=cherry&&rand()<.19?[0x69934e,0x87ae61]:p.leaves;
      if(detail){
        for(let i=0;i<3;i++){
          const a=2.094*i+x, fork=mid.clone().add(new V(cos(a)*h*.24,h*r(.13,.34),sin(a)*h*.25));
          rod(mid,fork,rad*.48,bark);
          const tip=fork.clone().add(new V(cos(a)*.32,h*.122,sin(a)*.38));
          rod(fork,tip,rad*.27,bark);
          crown(tip.x,tip.y,tip.z,h*.169,palette,true);
        }
      }
      crown(head.x,head.y,head.z,h*(detail?.258:.355),palette,detail);
    }
    // Subdivided rocks reach a different height on desktop. Calibrate
    // against the actual mesh so mobile and desktop use the same foot plane.
    shapes.rock.computeBoundingBox();
    const rockTop=shapes.rock.boundingBox.max.y;
    if(!marsh)for(const [x,z,tx,ty,tz] of Trail.limbs)tree(x,z,r(5.4,8.1),true,[tx,ty,tz]);
    else for(const [x,h,z] of Trail.perches(place)){
      if(h<0){
        // A gently sloping mudflat just above the water line.
        add('rock',x,h-.22,z,1.12,.22/rockTop,1.44,0x6f5645);
        for(let j=0;j<15;j++){
          const a=r(0,6.28),s=r(.018,.115);
          ball(x+.76*cos(a),h-.08,z+sin(a),s,.72*s,s,0x8d7963);
        }
        continue;
      }
      if(h>.65){
        // Old mooring posts with weathered rope around the top.
        add('log',x,h*.5-.28,z,.15,h+.56,.15,0x644636);
        for(let i=0;i<4;i++)add('log',x,h-.18-.033*i,z,.166,.031,.166,0xbb9050);
        add('log',x,h-.022,z,.147,.042,.147,0x976f49);
        solid(x,z,.15);continue;
      }
      const y=ground(x,z),c=color(0x897766,r(.8,1.25));
      add('rock',x,y+(h-y)*.12,z,.71,(h-y)*.86/rockTop,.63,c);
      add('rock',x,h-.072,z,.38,.072/rockTop,.32,color(c,1.11));
      ball(x+.54,y+.05,z+.27,.38,.26,.29,color(c,.84));
      solid(x,z,.65);
    }
    // A denser ring of distant trees encloses the expanded polders.
    if(marsh)for(let i=0;i<210;i++){
      const x=i%2?r(-124,124):pick([-1,1])*r(120,128);
      const z=i%2?(pick([-1,1])>0?r(194,196):r(-114,-109)):r(-112,208);
      if(z>190&&(abs(x+49)<4||abs(x-80)<4))continue;
      if(x>bank(z)-2&&x<far(z)+2)continue;
      if(Trail.lake2D(x,z)<1.16)continue;
      const h=r(1.2,2.5);
      crown(x,h*.3,z,h*.82,[0x805228,0x7a6826,0x947129,0xa8641b],false);
    }
    if(!marsh)for(let j=0;j<260;j++){
      const a=r(0,6.28),d=r(19,40),x=sin(a)*d,z=cos(a)*d;
      if(abs(x)<18.2&&abs(z)<22)continue;
      if(x>bank(z)-.61&&x<far(z)+.41)continue;
      const h=r(4,11.6);
      if(!cherry&&rand()<.45){
        const y=ground(x,z);
        add('log',x,y+h*.27,z,h*.023,h*.61,h*.023,0x564734);
        for(let k=0;k<3;k++){
          const s=h*(.227-.038*k);
          add('pine',x,y+h*(.43+.19*k),z,s,h*.49,s,color(pick([0x296854,0x427551,0x38675c]),.78+.12*k));
        }
      }else tree(x,z,h,false);
    }
    if(!marsh)for(let j=0;j<84;j++){
      const x=r(-18,17),z=r(-22,22);
      if(x>-5.3&&x<14.6||trailDistance(x,z)<1.85||bridges.some(b=>abs(b-z)<1.74))continue;
      if(obstacles.some(o=>o.r>.1&&hypot(o.x-x,o.z-z)<3.04))continue;
      tree(x,z,r(4.5,9.2),true);
    }
    // Bank stones, meadow flowers, coarse grass blades and river reeds.
    // Group vegetation into cells so the long lens only submits nearby patches
    // in its field of view.
    const patches=[];
    function patch(x,z){
      const cell=Math.floor((x+32)/12)+8*Math.floor((z+44)/12);
      return patches[cell]??={blades:[],tints:[],flex:[]};
    }
    function tuft(x,y,z,h,n,c,reed=false){
      const {blades,tints,flex}=patch(x,z);
      for(let j=0;j<n;j++){
        const a=r(0,6.28),w=marsh?r(.008,.022):r(.018,.053),hh=r(.49,1.3)*h;
        const bx=x+r(-.078,.078),bz=z+r(-.073,.073),ex=bx+hh*cos(a)*.39,ez=bz+hh*sin(a)*.39;
        blades.push(bx-w*sin(a),y,bz+w*cos(a),bx+w*sin(a),y,bz-w*cos(a),ex,y+hh,ez);
        flex.push(0,0,Math.round(145*hh));
        const dark=color(c,.58),bright=color(c,r(1,1.65));
        tints.push(dark.r,dark.g,dark.b,dark.r,dark.g,dark.b,bright.r,bright.g,bright.b);
        if(reed&&j===1){
          const mid=new V(ex,y+hh,ez);rod(new V(bx,y,bz),mid,.012,0x9a994d);
          rod(mid,mid.clone().add(new V(.031,.19,.02)),.036,0x955c2c,'log');
        }
      }
    }
    if(marsh){
      // Wheat-coloured plumes and rice panicles use the same wind field as
      // their stems. Each blade is a pair of tapered triangles.
      function blade(a,b,angle,w,c,rootY=0){
        const {blades,tints,flex}=patch(a.x,a.z);
        const dx=w*cos(angle),dz=w*sin(angle);
        const dark=color(c,.54),light=color(c,1.26);
        blades.push(a.x-dx,a.y,a.z-dz,a.x+dx,a.y,a.z+dz,b.x,b.y,b.z);
        const base=min(255,Math.round(119*abs(a.y-rootY)));
        flex.push(base,base,min(255,Math.round(119*abs(b.y-rootY))));
        tints.push(dark.r,dark.g,dark.b,dark.r,dark.g,dark.b,light.r,light.g,light.b);
      }
      function reed(x,z,h,rice){
        const angle=r(0,6.28),root=new V(x,rice?-.04:Math.max(-.32,ground(x,z))-.03,z);
        const tip=root.clone().add(new V(.11+h*.095*cos(angle),h,h*.14*sin(angle)));
        const base=pick(rice?[0x989631,0xd7ac40,0xc6a347]:[0x807229,0xa98334,0xaf9a48]);
        blade(root,tip,angle,.013,base,root.y);blade(tip,root,angle+1.57,.009,base,root.y);
        for(let i=0;i<(rice?3:6);i++){
          const a=angle+2.4*i, t=r(.1,.65);
          const mid=root.clone().lerp(tip,t),len=h*r(.16,.27);
          const end=mid.clone().add(new V(cos(a)*len,len*.52,sin(a)*len));
          const apex=mid.clone().lerp(end,.5);apex.y+=len*.37;
          blade(apex,mid,a+1.5,.022,base,root.y);blade(apex,end,a+1.5,.022,base,root.y);
        }
        const grain=pick(rice?[0xe2ab43,0xffcb51,0xdaa24c]:[0xecc797,0xffefdb,0xffd5a3]);
        const plume=tip.clone().add(new V(.095,rice?-.048:.165,.031));
        for(let i=0;i<(rice?2:7);i++){
          const end=plume.clone().add(new V(r(-.027,.06),r(-.056,.08),r(-.034,.042)));
          blade(tip,end,angle+i,.015,grain,root.y);
        }
      }
      const anchors=Trail.perches(place);
      for(let j=0;j<(touch?1050:1750);j++){
        const z=r(-67,67),x=rand()<.5?bank(z)+r(-.64,.46):far(z)+r(-.54,.58);
        if(bridges.some(b=>abs(z-b)<1.42)||anchors.some(([u,,v])=>hypot(x-u,z-v)<1.08))continue;
        if(z>6&&z<8.7&&x<5)continue;
        const s=r(.046,.24);
        if(j%4===0)ball(x,max(-.38,ground(x,z))-.03,z,s,.87*s,s*1.3,pick([0x8a7963,0x69503e,0xa59073]));
        // Leave gaps in the reeds to see the swimmers and mudflats.
        const d=.5+.31*sin(z*1.57+x*.74)+.19*cos(z*2.8);
        if(d>.45)reed(x,z,r(1.04,1.79)*d,false);
        else tuft(x,max(-.34,ground(x,z))-.036,z,r(.21,.58),5,0x977b33);
      }
      // Dense bands of high reeds stand beyond the outer polder circuits.
      for(let i=0;i<(touch?1500:2800);i++){
        const x=i%2?r(-120,120):pick([-1,1])*r(118.5,126);
        const z=i%2?pick([-1,1])*r(198,207):r(-111,207);
        if(x>bank(z)&&x<far(z))continue;
        if(Trail.lake2D(x,z)<1.08)continue;
        const h=.73+.36*sin(x*1.17+z*.56)+.4*rand();
        if(i%4===0)reed(x,z,h,false);
        else tuft(x,-.021,z,h*.87,5,pick([0x865528,0x907126,0x9f6c31]));
      }
      const spacing=touch?.285:.22;
      for(let x=-19; x<-5.4; x+=spacing){
        for(let z=-31; z<31; z+=spacing){
          if(bridges.some(b=>abs(z-b)<1.4)||abs(x+13.9)<.64)continue;
          const height=.72+.061*sin(z*2.2+x*.92)+r(-.074,.087);
          if(z<-7&&z>-23&&x>-13.4){
            const d=hypot(x+8.8,z+17.7);
            if(d<2.6)continue;
            tuft(x,-.019,z,height*.71,5,0x788333);
            if(rand()<.47){
              const tip=new V(x+.06,height*.77,z);
              blade(new V(x,0,z),tip,rand()*6,.011,0x6e7f36);
              const c=pick([0xff96ac,0xffb39c,0xffbc6e,0xf58466,0xffefe1]);
              for(let k=0;k<6;k++){
                const a=k*PI/3,end=tip.clone().add(new V(.069*cos(a),.034,.069*sin(a)));
                blade(end,tip,a+1.57,.029,c);
              }
            }
            continue;
          }
          reed(x+r(-.065,.065),z+r(-.07,.07),height,true);
        }
      }
      // A windmill in the mixed flower beds acts as a landmark from both banks.
      const x=-8.8,z=-17.7;
      solid(x,z,2.17);
      const paint=0xffefd3,wood=0x583524;
      add('twig',x,3.23,z,2.12,6.58,2.12,0xa14f36);
      for(let i=0;i<29;i++){
        const y=.21+.213*i,w=2.18-y*.117;
        add('twig',x,y,z,w,.023,w,i%3?0x643525:wood);
      }
      add('pine',x,7.2,z,1.84,1.84,1.84,0x423537);
      for(const [y,w] of [[.21,2.19],[4.2,1.72],[4.4,1.71],[6.41,1.49]])add('log',x,y,z,w,.16,w,paint);
      block(x,1.19,z+2.04,1.07,2.36,.28,wood);
      for(const side of [-1,1])block(x+side*.59,1.19,z+2.05,.12,2.36,.35,paint);
      for(const y of [.25,1.94])block(x,y,z+2.18,1,.053,.047,paint);
      block(x,2.41,z+2.05,1.37,.13,.32,paint);
      ball(x+.36,1.03,z+2.21,.055,.057,.074,0xc28c4d);
      for(const a of [0,PI/2,PI,PI*1.5]){
        const sx=cos(a),sz=sin(a);
        const q=new T.Quaternion().setFromAxisAngle(up,a);
        for(const [w,h,d,c] of [[.66,1.15,1.75,paint],[.51,.97,1.84,0x393d42]])
          add('block',x+sz*d,3.05,z+sx*d,w,h,.25,c,q);
      }
      const hub=new V(x,5.76,z+2.38);
      rod(new V(x,5.76,z),hub,.23,wood,'log');
      ball(hub.x,hub.y,hub.z,.32,.32,.3,wood);
      // Willows frame long sight lines instead of enclosing the fields.
      for(const [x,z,h] of [[-4.6,9.3,5.7],[-4.4,-23.2,5.8],[-4.9,21,5.7],
        [17.3,-16,6.1],[18.9,1,6.9],[18.7,13,5.4],[18,23,6.8],[-23,-8,7.9],[-23,11,6.9]]){
        solid(x,z,.36);
        const base=new V(x,-.1,z),mid=new V(x-.12,h*.19,z+.13),fork=new V(x+.13,h*.42,z+.06);
        rod(base,mid,.35,0x584332);rod(mid,fork,.26,0x584332);
        for(let k=0;k<6;k++){
          const a=k*1.047;
          rod(new V(x,.59,z),new V(x+.46*cos(a),-.11,z+.46*sin(a)),.15,wood);
        }
        for(let i=0;i<10;i++){
          const a=i*2.4,rad=r(.64,2.66);
          const top=new V(x+rad*cos(a),h*r(.75,1.09),z+rad*sin(a));
          const elbow=fork.clone().lerp(top,.57);elbow.y+=r(-.44,.36);
          const mid=fork.clone().lerp(elbow,.48);
          mid.x+=.15*sin(a);mid.z+=.19*cos(a);
          rod(fork,mid,.12,wood);rod(mid,elbow,.08,wood);rod(elbow,top,.054,wood);
          for(let j=0;j<(touch?18:29);j++){
            const b=r(0,6.28),d=r(.31,1.17);
            const start=top.clone().add(new V(cos(b)*d,r(-.41,.26),sin(b)*d));
            const end=start.clone().add(new V(.14+cos(b)*.21,-r(.77,2.76),sin(b)*.23));
            const c=pick([0x936e29,0x94933c,0xb8943a,0x6f762f]);
            blade(top,start,b,.054,c,top.y);blade(start,end,b,.023,c,top.y);
            for(let k=0;k<9;k++){
              const pos=start.clone().lerp(end,k*.11);
              const tip=pos.clone().add(new V(.21*cos(k*3.+b),-.22,.21*sin(k*3.+b)));
              blade(pos,tip,b+k,.036,c,top.y);
            }
          }
        }
      }
    }
    if(!marsh)for(let j=0;j<380;j++){
      const z=r(-28,28),side=rand()<.5,x=side?bank(z)+r(-.36,.65):far(z)+r(-.74,.34);
      if(bridges.some(b=>abs(b-z)<1.39))continue;
      const sz=r(.086,.42),c=pick([0x8a8a75,0x6e7970,0xb7ac8a,0xa9a493]);
      ball(x,max(-.4,ground(x,z))-.051,z,sz*1.19,sz*.81,sz,c);
      if(j%2===0)tuft(x,-.31,z,r(.46,.86),8,pick([0x8caa42,0x93a141,0xb5b64c]),true);
    }
    for(let j=0;j<(marsh?(touch?9500:17800):8100);j++){
      const x=marsh?r(-26,26):r(-17,17),z=marsh?r(-37,37):r(-23,23),y=ground(x,z);
      if(marsh&&x<-5.4&&x>-19.2&&abs(z)<31)continue;
      if(y<-.03)continue;
      const road=trailDistance(x,z);
      if(road<r(1.15,1.66)){
        if(rand()<(marsh?.12:.27)){
          const s=r(.015,.075);
          ball(x,y+.007,z,s,.013,s*.64,color(cherry&&rand()<.67?0xf7bbbd:p.path,r(.56,1.26)),'leaf');
        }
        continue;
      }
      const c=pick(marsh?[0xb59839,0xd4a641,0xb38526,0x859638]:[0x659240,0x8db13c,0x77a232,0x97b743,0x548449]);
      const h=r(.09,.29);tuft(x,y-.019,z,h,marsh?8:5,c);
      if(rand()<(marsh?.011:.073)){
        const tip=new V(x+.025,y+h+.069,z);
        rod(new V(x,y,z),tip,.01,0x6c963a);
        const flower=pick([0xfffae6,0xffcb40,0xfff9d8,cherry?0xe08cba:0xb792ee]);
        for(let k=0;k<4;k++)ball(tip.x+cos(k*1.571)*.041,tip.y,tip.z+sin(k*1.571)*.041,.041,.022,.039,flower,'leaf');
        ball(tip.x,tip.y+.016,tip.z,.034,.024,.034,0xff9d1c,'leaf');
      }else if(!marsh&&j%201===0)ball(x,y+.14,z,.57,.44,.47,color(c,.74),'leaf');
    }
    const grassMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    grassMaterial.onBeforeCompile=shader=>gladeStems(shader,scene);
    patches.forEach(({blades,tints,flex})=>{
      const grass=new T.BufferGeometry();
      grass.setAttribute('position',new T.Float32BufferAttribute(blades,3));
      grass.setAttribute('color',new T.Float32BufferAttribute(tints,3));
      grass.setAttribute('flex',new T.Uint8BufferAttribute(flex,1,true));
      // Allow the full wind excursion in gladeStems at the edge of a cell.
      grass.computeBoundingSphere();grass.boundingSphere.radius+=.5;
      const meadow=new T.Mesh(grass,grassMaterial);meadow.castShadow=marsh;
      meadow.matrixAutoUpdate=meadow.matrixWorldAutoUpdate=false;
      scene.add(meadow);
    });
    patches.length=0;
    const leavesMat=mat.clone();
    leavesMat.onBeforeCompile=shader=>{
      mat.onBeforeCompile(shader);
      gladeBranches(shader,scene,'cluster');
    };
    for(const [kind,cells] of Object.entries(batch))for(const objs of cells.values()){
      const foliage=kind==='leaf'||kind==='spray';
      const mesh=new T.InstancedMesh(shapes[kind],foliage?leavesMat:mat,objs.length);
      for(let i=0;i<objs.length;i++){mesh.setMatrixAt(i,objs[i][0]);mesh.setColorAt(i,objs[i][1])}
      mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;
      mesh.computeBoundingBox();mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere());
      if(foliage)mesh.boundingSphere.radius+=.3; // gladeBranches, cluster bend
      mesh.receiveShadow=true;mesh.castShadow=!['pine','far'].includes(kind);
      if(kind==='far')distant.push(mesh);
      scene.add(mesh);
      if(['twig','log','block','rock','spray'].includes(kind)){
        mesh.userData.fixedOccluder=true;occluders.push(mesh);
      }
    }
    let splats;
    function setSplats(enabled){
      if(enabled&&!splats){
        splats=CanopySplats.build(T,clouds,311+place);
        splats.mesh.renderOrder=-2;scene.add(splats.mesh);
      }
      if(splats)splats.mesh.visible=enabled;
      for(const mesh of distant)mesh.visible=!enabled;
      return splats?.count||0;
    }
    const expansion=marsh&&Lowlands.build(scene,place,obstacles,occluders,images);
    function tick(t,camera,low,birds){
      if(expansion)expansion.tick(camera,t,low);

      water.material.uniforms.tick.value=low?0:t;
      sky.position.copy(camera.position);
      if(splats?.mesh.visible)splats.update(camera);
    }
    return {tick,obstacles,occluders,lakeLife:expansion?.lakeLife,setSplats,
      dispose(){if(expansion)expansion.dispose();panorama?.dispose();soil?.dispose();for(const t of groundMaps)t.dispose()}};
  }
  return {create};
})();
