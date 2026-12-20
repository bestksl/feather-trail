// Golden-hour bank. Only distant scenery uses a sky texture. The walkable
// shore, bench, birds and trees remain in world space as the camera moves.
const LakePark=(()=>{
  const T=THREE;
  const stones=[[-10,-1.92,.31],[-5.8,-2.22,.45],[-1.2,-1.94,.34],[2.35,-2.18,.26],[7.7,-1.89,.48],[11.9,-2.38,.27]];
  const stoneBase=-.085;
  const bankSpots=()=>stones.map(([x,z,r])=>[x,r+stoneBase,z]);
  function create(scene,images){
    const obstacles=[],occluders=[],owned=[];
    const touch=matchMedia('(pointer:coarse)').matches;
    let seed=529;
    const rnd=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
    function texture(key){
      const t=new T.Texture(images[key]);t.colorSpace=T.SRGBColorSpace;
      t.wrapS=T.RepeatWrapping;t.needsUpdate=true;owned.push(t);return t;
    }
    const sky=texture('lakesky'),floor=texture('goldfloor');
    floor.wrapS=floor.wrapT=T.MirroredRepeatWrapping;
    floor.anisotropy=touch?2:4;
    const sun=new T.DirectionalLight(0xffdb97,3.15);
    sun.position.set(14,9,82);
    sun.target.position.set(0,0,100);
    sun.castShadow=true;
    sun.shadow.mapSize.setScalar(touch?1024:2048);
    Object.assign(sun.shadow.camera,{left:-150,right:150,top:150,bottom:-150,near:.2,far:360});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00023;sun.shadow.normalBias=.016;
    scene.add(sun,sun.target,new T.HemisphereLight(0xffefde,0x8c775f,2.05));
    scene.fog=new T.FogExp2(0xe3c699,.0125);
    const uniforms={sky:{value:sky},time:{value:0}};
    const horizon=`
      uniform sampler2D sky;
      varying vec3 ray;
      vec2 angleUV(vec3 dir){
        float u=atan(dir.x,-dir.z);
        return vec2(.5+u*.159154943+.062*sin(u),.40+.61*asin(clamp(dir.y,-1.,1.)));
      }
    `;
    const background=new T.Mesh(new T.BoxGeometry(4,4,4),new T.ShaderMaterial({
      side:T.BackSide,uniforms,depthWrite:false,
      vertexShader:`varying vec3 ray;
        void main(){
          ray=position;
          gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        }`,
      fragmentShader:horizon+`
        void main(){
          vec3 d=normalize(ray);
          vec2 uv=angleUV(d);
          // Use continuous derivatives across atan's back seam. Without
          // this the two pixels at due south sample the smallest mip.
          vec2 dx=dFdx(uv),dy=dFdy(uv);
          dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
          vec3 col=textureGrad(sky,uv,dx,dy).rgb;
          col=mix(col,vec3(.185,.383,.558),smoothstep(.79,1.21,uv.y));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }));
    background.frustumCulled=false;background.renderOrder=-99;scene.add(background);
    // Forward scattering around the sun in the panorama. Use a world-space
    // direction so it leaves the frame when the player turns away.
    const rays=new T.Mesh(background.geometry,new T.ShaderMaterial({
      side:T.BackSide,transparent:true,depthWrite:false,depthTest:false,
      uniforms:{light:{value:1}},
      vertexShader:background.material.vertexShader,
      fragmentShader:`varying vec3 ray;
        uniform float light;
        void main(){
          vec3 d=normalize(ray);
          vec3 axis=normalize(vec3(.601,.308,-.799));
          float r=distance(d,axis);
          if(r>.63)discard;
          vec2 delta=vec2(dot(d,vec3(.799,0.,.601)),d.y-axis.y);
          float haze=.24*exp(-r*5.5)+.52*exp(-r*24.)+.50*exp(-r*86.);
          float a=atan(delta.y,delta.x);
          float shaft=pow(.5+.5*sin(a*33.+sin(a*17.)*2.1),4.)+.56*pow(.5+.5*sin(a*57.),7.);
          haze+=.085*shaft*(1.-smoothstep(.02,.55,r))*(1.-smoothstep(-.25,.03,delta.y));
          float amount=haze*(1.-smoothstep(.41,.63,r))*light;
          gl_FragColor=vec4(vec3(1.,.61,.225)+vec3(0.,.31,.61)*exp(-r*15.),min(1.,amount));
          #include <colorspace_fragment>
        }`
    }));
    rays.frustumCulled=false;rays.renderOrder=10;scene.add(rays);
    const water=new T.Mesh(new T.PlaneGeometry(340,170),new T.ShaderMaterial({
      uniforms,vertexShader:`varying vec3 ray;
        void main(){
          vec4 w=modelMatrix*vec4(position,1.);
          ray=w.xyz-cameraPosition;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader:horizon+`
        uniform float time;
        void main(){
          vec3 d=normalize(ray);
          vec2 p=ray.xz+cameraPosition.xz;
          vec2 uv=angleUV(d);
          float a=sin(p.y*12.9+sin(p.x*3.+time*.53)+time*1.26);
          float b=sin(p.y*21.+p.x*.31+sin(p.x*2.7-time)+time*1.52);
          float c=sin(p.y*36.+sin(p.x*2.+b*.9)+time*1.12);
          float f=1.-smoothstep(10.,42.,length(ray));
          uv.y+=f*(a+b+c)*.0023;
          uv.x+=f*.0011*b;
          vec3 col=texture2D(sky,uv).rgb;
          float highlight=pow(max(0.,1.-abs(uv.x-.638)*6.),6.);
          col+=vec3(1.,.73,.36)*smoothstep(1.6,2.56,a+b+c)*highlight*f;
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }));
    water.rotation.x=-Math.PI/2;water.position.set(0,Trail.water,Trail.lakeWaterEdge-85);scene.add(water);
    // 镜秋湖: the new southern lake sits in a hollow cut from the same ground.
    const lakeWater=new T.Mesh(new T.CircleGeometry(1,96).rotateX(-Math.PI/2),water.material);
    lakeWater.scale.set(Trail.lake3.rx*Trail.lakeWaterScale,1,Trail.lake3.rz*Trail.lakeWaterScale);
    lakeWater.position.set(Trail.lake3.x,Trail.water,Trail.lake3.z);scene.add(lakeWater);
    // A ring of bank from the ground rim down below the waterline hides the seam.
    {
      const pos=[],ix=[],N=128,rows=[[1.004,0],[.95,-.12],[.855,-.42]];
      for(let i=0;i<=N;i++){
        const a=i/N*2*Math.PI,c=Math.cos(a),s=Math.sin(a);
        for(const [k,y] of rows)pos.push(Trail.lake3.x+k*Trail.lake3.rx*c,y,Trail.lake3.z+k*Trail.lake3.rz*s);
      }
      for(let i=0;i<N;i++)for(let j=0;j<2;j++){
        const a=i*3+j,b=(i+1)*3+j;ix.push(a,b,a+1,b,b+1,a+1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();
      const bank=new T.Mesh(g,new T.MeshLambertMaterial({color:0x5e4a36,side:T.DoubleSide}));
      bank.receiveShadow=true;scene.add(bank);
    }
    // Sample Trail.parkPath once into a mask so the expanded park's paths,
    // ring and red-maple trail agree with collision and the minimap.
    const maskW=768,maskH=560,maskX0=-150,maskZ0=-2.5,maskX1=150,maskZ1=222;
    const maskData=new Uint8Array(maskW*maskH*4);
    for(let j=0;j<maskH;j++){
      const z=maskZ0+(j+.5)*(maskZ1-maskZ0)/maskH;
      for(let i=0;i<maskW;i++){
        const x=maskX0+(i+.5)*(maskX1-maskX0)/maskW,d=Math.min(2,Trail.parkPath(x,z));
        const v=Math.round(d/2*255),k=(j*maskW+i)*4;
        maskData[k]=v;maskData[k+1]=v;maskData[k+2]=v;maskData[k+3]=255;
      }
    }
    const maskTex=new T.DataTexture(maskData,maskW,maskH,T.RGBAFormat);
    maskTex.minFilter=maskTex.magFilter=T.LinearFilter;maskTex.needsUpdate=true;owned.push(maskTex);
    const groundMat=new T.MeshLambertMaterial({map:floor,color:0xf3dcba});
    groundMat.onBeforeCompile=shader=>{
      shader.uniforms.pathMask={value:maskTex};
      shader.vertexShader='varying vec2 landXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nlandXZ=(modelMatrix*vec4(position,1.)).xz;');
      shader.fragmentShader='varying vec2 landXZ;\nuniform sampler2D pathMask;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 p=landXZ;
        vec2 st=p/3.4+vec2(sin(p.y*1.37),sin(p.x*.93))*.024;
        vec3 albedo=texture2D(map,st).rgb;
        float m=.5+.24*sin(p.x*.83+p.y*.36)+.23*sin(p.y*1.6-p.x*.13);
        vec3 cover=texture2D(map,st.yx*.852+vec2(1.4,3.9)).rgb;
        vec3 base=mix(albedo,cover,smoothstep(.19,.87,m));
        vec2 mp=clamp((p-vec2(${maskX0.toFixed(1)},${maskZ0.toFixed(1)}))/vec2(${(maskX1-maskX0).toFixed(1)},${(maskZ1-maskZ0).toFixed(1)}),0.,1.);
        float path=texture2D(pathMask,mp).r*2.;
        float edge=smoothstep(.79,1.16,path+.088*sin(31.*p.x)+base.r*.54);
        vec3 gravel=vec3(.38,.295,.215)*(.89+.36*albedo.g);
        float sun=.98+.24*sin(1.43*p.x+.8*p.y+sin(p.y*1.46));
        float beam=sin(.76*p.x+.66*p.y+sin(p.x*1.47+p.y*.9)*.58);
        sun+=.87*smoothstep(.0,.97,beam);
        diffuseColor.rgb*=mix(gravel,base*1.48,edge)*sun;
      `);
    };
    const outline=new T.Shape();
    outline.moveTo(-150,-222);outline.lineTo(150,-222);outline.lineTo(150,2.5);outline.lineTo(-150,2.5);outline.closePath();
    const hollow=new T.Path();
    hollow.absellipse(Trail.lake3.x,-Trail.lake3.z,Trail.lake3.rx,Trail.lake3.rz,0,Math.PI*2,true,0);
    outline.holes.push(hollow);
    const ground=new T.Mesh(new T.ShapeGeometry(outline),groundMat);
    ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
    const lip=new T.Mesh(new T.BoxGeometry(300,.36,.17),new T.MeshLambertMaterial({map:floor,color:0x68422c}));
    lip.position.set(0,-.18,-2.48);scene.add(lip);
    const rockMat=new T.MeshLambertMaterial({color:0x917558,flatShading:true});
    const stone=new T.DodecahedronGeometry(1,1);
    for(const [x,z,r] of stones){
      const mesh=new T.Mesh(stone,rockMat);
      mesh.scale.set(1.65*r,r,1.13*r);mesh.position.set(x,stoneBase,z);
      mesh.rotation.y=rnd()*6.28;mesh.castShadow=mesh.receiveShadow=true;
      scene.add(mesh);occluders.push(mesh);obstacles.push({x,z,r:r*1.25});
    }
    const bench=LakeBench.create(scene,images,obstacles,occluders);
    const trees=LakeTrees.create(scene,images,[],obstacles,occluders);
    // Loose leaf litter, curved blades along the waterline and a few windblown leaves.
    const shape=new T.BufferGeometry(),pos=[0,0,-.5,-.32,0,0,0,.09,.5,.31,0,0];
    shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));shape.setIndex([0,1,2,2,3,0]);shape.computeVertexNormals();
    const palette=[0xae5917,0xec9113,0xffc834,0xd37818,0xe1aa42,0xffdb68].map(c=>new T.Color(c));
    const dummy=new T.Object3D();
    function instances(count,geometry,material,place){
      const mesh=new T.InstancedMesh(geometry,material,count);
      for(let i=0;i<count;i++){
        place(dummy,i);
        dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
        mesh.setColorAt(i,palette[Math.floor(rnd()*palette.length)]);
      }
      mesh.receiveShadow=true;scene.add(mesh);return mesh;
    }
    const litterMat=new T.MeshLambertMaterial({side:T.DoubleSide,color:0xffdda8});
    instances(touch?2100:4500,shape,litterMat,o=>{
      const x=(rnd()-.5)*36,z=rnd()*23-2.45;
      o.position.set(x,.009,z);
      o.scale.setScalar(.038+rnd()*.12);o.rotation.set(rnd()*.12,6.28*rnd(),.24*rnd());
    });
    const reed=new T.ConeGeometry(.011,1,3,1,true);
    instances(touch?1350:2600,reed,new T.MeshLambertMaterial({color:0xaf985a,side:T.DoubleSide}),o=>{
      const x=(rnd()-.5)*48,z=-2.52+rnd()*.53;
      const h=.12+rnd()*.63*(.56+.44*Math.sin(x*1.84));
      o.position.set(x,h*.37,z);o.scale.set(1,h,1);
      o.rotation.set(.25-rnd()*.5,0,.44-rnd()*.91);
    });
    // Low shrubs between the path and the bank. Twigs and individually
    // angled blades catch the low light at the right of the bench.
    const shoots=[],canopy=[];
    const V=T.Vector3;
    for(const [x,z,h] of [[5.9,3.7,1.74],[-8.6,1.1,1.15],[11.6,6.4,1.63],[-8.8,16.1,1.56]]){
      obstacles.push({x,z,r:.45});
      for(let i=0;i<16;i++){
        const a=rnd()*Math.PI*2,r=.23+rnd()*.64;
        const root=new V(x+.1*rnd(),-.04,z+.1*rnd());
        const tip=new V(x+r*Math.sin(a),h*(.62+rnd()*.59),z+r*Math.cos(a));
        shoots.push([root,tip]);
        for(let k=0;k<4;k++){
          const s=root.clone().lerp(tip,.26+rnd()*.71),ang=a+rnd()*3.-1.5;
          const t=s.clone().add(new V(.34*Math.sin(ang),.19+.23*rnd(),.33*Math.cos(ang)));
          shoots.push([s,t]);
          for(let j=0;j<5;j++)canopy.push(s.clone().lerp(t,.32+rnd()*.8));
        }
      }
    }
    const bushes=new T.InstancedMesh(new T.CylinderGeometry(.003,.009,1,4,1,true),
      new T.MeshLambertMaterial({color:0x714121}),shoots.length);
    const up=new V(0,1,0);
    shoots.forEach(([s,t],i)=>{
      dummy.position.copy(s).lerp(t,.5);dummy.scale.set(1,s.distanceTo(t),1);
      dummy.quaternion.setFromUnitVectors(up,t.clone().sub(s).normalize());
      dummy.updateMatrix();bushes.setMatrixAt(i,dummy.matrix);
    });
    bushes.castShadow=true;scene.add(bushes);
    const shrub=instances(canopy.length,shape,new T.MeshBasicMaterial({color:0xffe7aa,side:T.DoubleSide}),(o,i)=>{
      o.position.copy(canopy[i]);o.rotation.set(rnd()*3,rnd()*3,rnd()*6);
      o.scale.setScalar(.05+.074*rnd());
    });
    shrub.castShadow=true;
    const drifting=instances(touch?42:92,shape,new T.MeshBasicMaterial({side:T.DoubleSide}),o=>o.scale.setScalar(.06));
    drifting.frustumCulled=false;
    const expansion=Lowlands.build(scene,3,obstacles,occluders,images);
    const seeds=Array.from({length:drifting.count},()=>[rnd()*29-14.5,rnd()*8,rnd()*21-2,rnd()*7]);
    const ripples=[];
    const wave=new T.RingGeometry(.965,1,56);
    for(let n=0;n<6;n++){
      const mesh=new T.Mesh(wave,new T.MeshBasicMaterial({color:0xffdda0,transparent:true,depthWrite:false,side:T.DoubleSide}));
      mesh.rotation.x=-Math.PI/2;mesh.visible=false;scene.add(mesh);ripples.push(mesh);
    }
    function tick(time,camera,reduce,group){
      expansion.tick(camera,time,reduce);
      uniforms.time.value=reduce?0:time;
      rays.material.uniforms.light.value=camera.zoom>1.1?.32:1;
      drifting.visible=!reduce;
      if(!reduce){
        for(let i=0;i<seeds.length;i++){
          const [x,y,z,f]=seeds[i],a=f+time*.82;
          dummy.position.set(x+1.3*Math.sin(a*.65),8-(y+time*(.26+.05*f))%8,z+.45*Math.cos(a));
          dummy.rotation.set(a*1.2,Math.cos(a),a*.6);dummy.scale.setScalar(.048+f*.003);
          dummy.updateMatrix();drifting.setMatrixAt(i,dummy.matrix);
        }
        drifting.instanceMatrix.needsUpdate=true;
      }
      ripples.forEach((ring,i)=>{
        const duck=group.find(b=>b.id===7+Math.floor(i/3)&&!b.flight);
        ring.visible=!!duck;
        if(!duck)return;
        const k=((reduce?0:time*.32)+i/3)%1,s=.24+k*.75;
        ring.position.set(duck.x,Trail.water+.009,duck.z);
        ring.scale.set(s,s*.66,1);ring.material.opacity=.24*(1-k);
      });
    }
    function dispose(){expansion.dispose();trees?.dispose?.();bench?.dispose?.();owned.forEach(tex=>tex.dispose())}
    return {tick,obstacles,occluders,lakeLife:expansion.lakeLife,dispose,setSplats:()=>0};
  }
  return {create,bankSpots};
})();
