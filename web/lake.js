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
    scene.add(sun,sun.target,new T.HemisphereLight(0xe1edff,0x8897a5,2.05));
    scene.fog=new T.FogExp2(0xf5c888,.0117);
    scene.userData.skyAxis=new T.Vector3(.601,.308,-.799).normalize();
    const uniforms={light:{value:1},sky:{value:sky},time:{value:0}};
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
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position.z=gl_Position.w;
        }`,
      fragmentShader:horizon+`
        uniform float light;
        void main(){
          vec3 d=normalize(ray);
          vec2 uv=angleUV(d);
          #if __VERSION__ >= 300
          // Use continuous derivatives across atan's back seam. Without
          // this the two pixels at due south sample the smallest mip.
          vec2 dx=dFdx(uv),dy=dFdy(uv);
          dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
          vec3 col=textureGrad(sky,uv,dx,dy).rgb;
          #else
          // WebGL 1 has no core textureGrad. Shift the seam by half a turn
          // for the southern view and let RepeatWrapping handle negative U.
          float back=atan(-d.x,d.z);
          vec2 south=vec2(back*.159154943-.062*sin(back),uv.y);
          vec3 col=mix(texture2D(sky,uv).rgb,texture2D(sky,south).rgb,smoothstep(.1,.5,d.z));
          #endif
          col=mix(col,vec3(.056,.338,.642),smoothstep(.79,1.21,uv.y));
          // Keep scattering on clear sky pixels behind all scene geometry.
          float r=distance(d,normalize(vec3(.601,.308,-.799)));
          float air=smoothstep(.095,.24,d.y)*smoothstep(.13,.48,dot(col,vec3(.3,.6,.1)));
          col+=vec3(1.,.65,.29)*light*air*(.23*exp(-r*6.)+.52*exp(-r*28.));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }));
    background.frustumCulled=false;background.renderOrder=99;scene.add(background);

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
          col=mix(col,vec3(.024,.157,.185),.31*(1.-highlight)*smoothstep(.02,.5,-d.y));
          col+=vec3(1.,.73,.36)*smoothstep(1.6,2.56,a+b+c)*highlight*f;
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }));
    water.rotation.x=-Math.PI/2;water.position.set(0,Trail.water,Trail.lakeWaterEdge-85);scene.add(water);
    // 镜秋湖: the new southern lake sits in a hollow cut from the same ground.
    const lakeWater=new T.Mesh(new T.CircleGeometry(1,96).rotateX(-Math.PI/2),water.material);
    const rim=lakeWater.geometry.attributes.position;
    for(let i=1;i<rim.count;i++){
      const x=rim.getX(i),z=rim.getZ(i),r=Trail.lake3.edge(Math.atan2(z,x));
      rim.setXYZ(i,x*r,0,z*r);
    }
    lakeWater.scale.set(Trail.lake3.rx*Trail.lakeWaterScale,1,Trail.lake3.rz*Trail.lakeWaterScale);
    lakeWater.position.set(Trail.lake3.x,Trail.water,Trail.lake3.z);scene.add(lakeWater);
    // A ring of bank from the ground rim down below the waterline hides the seam.
    {
      const pos=[],ix=[],N=128,rows=[[1.004,0],[.95,-.12],[.855,-.42]];
      for(let i=0;i<=N;i++){
        const a=i/N*2*Math.PI;
        for(const [k,y] of rows){
          const [x,z]=Trail.lake3.point(a,k);
          pos.push(x,y,z);
        }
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
    hollow.setFromPoints(Trail.lake3.outline(1).map(([x,z])=>new T.Vector2(x,-z)));hollow.closePath();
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
    // Use the same rock as the north bank. Its top vertex is at +1, so
    // changing the shoreline depth never moves a bird's landing point.
    const outcrops=new T.InstancedMesh(stone,rockMat,Trail.lake3Bank.length),rock=new T.Object3D();
    outcrops.name='镜秋湖 · 岸石';
    Trail.lake3Bank.forEach(([x,y,z],i)=>{
      const r=(y-Trail.water)*.76;
      rock.position.set(x,y-r,z);rock.scale.set(r*(1.27+.24*Math.cos(i)),r,r*1.12);
      rock.rotation.y=i*2.4;rock.updateMatrix();outcrops.setMatrixAt(i,rock.matrix);
      outcrops.setColorAt(i,new T.Color(i%3===0?0xc2ccd0:0xf4efde));
    });
    outcrops.castShadow=outcrops.receiveShadow=true;
    scene.add(outcrops);occluders.push(outcrops);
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
    const straw=new T.MeshLambertMaterial({color:0xaf985a,side:T.DoubleSide});
    straw.onBeforeCompile=s=>gladeBranches(s,scene,'reed');
    instances(touch?1350:2600,reed,straw,o=>{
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
    let leafTime;
    function tick(time,camera,reduce,group){
      expansion.tick(camera,time,reduce);
      uniforms.time.value=reduce?0:time;
      uniforms.light.value=camera.zoom>1.1?.32:1;
      drifting.visible=!reduce;
      // The shutter and the finder share an instant. Wind moves these
      // leaves in world space, so a different lens needs no second upload.
      if(!reduce&&leafTime!==time){
        for(let i=0;i<seeds.length;i++){
          const [x,y,z,f]=seeds[i],a=f+time*.82;
          dummy.position.set(x+1.3*Math.sin(a*.65),8-(y+time*(.26+.05*f))%8,z+.45*Math.cos(a));
          dummy.rotation.set(a*1.2,Math.cos(a),a*.6);dummy.scale.setScalar(.048+f*.003);
          dummy.updateMatrix();drifting.setMatrixAt(i,dummy.matrix);
        }
        drifting.instanceMatrix.needsUpdate=true;
        leafTime=time;
      }

    }
    function dispose(){expansion.dispose();trees?.dispose?.();bench?.dispose?.();owned.forEach(tex=>tex.dispose())}
    return {tick,obstacles,occluders,lakeLife:expansion.lakeLife,dispose,setSplats:()=>0};
  }
  return {create,bankSpots};
})();
