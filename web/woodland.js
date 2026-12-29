// Project the far environment onto a distant shell and the trail floor.
// Real parallax at close range comes from the foreground Gaussian layer.
const Woodland=(()=>{
  const T=THREE;
  function unpack(string){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(string).buffer;
    const text=atob(string),arr=new Uint8Array(text.length);
    for(let i=0;i<text.length;i++)arr[i]=text.charCodeAt(i);
    return arr.buffer;
  }
  function shape(i){
    const g=new T.BufferGeometry(),[verts,indices]=GREEN[i];
    const compressed=new Int16Array(unpack(verts)),values=new Float32Array(compressed.length);
    for(let j=0;j<values.length;j++){
      const c=j%8;
      values[j]=compressed[c*(values.length/8)+(j>>3)]/(c<3?2048:c<6?32767:4096);
    }
    const buffer=new T.InterleavedBuffer(values,8);
    g.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
    g.setAttribute('normal',new T.InterleavedBufferAttribute(buffer,3,3));
    g.setAttribute('uv',new T.InterleavedBufferAttribute(buffer,2,6));
    g.setIndex(new T.BufferAttribute(new Uint16Array(unpack(indices)),1));return g;
  }
  // All trail trees reuse one static, double-sided bark mesh. The authoring
  // order keeps neighbouring triangles together. Share one set of small
  // local boxes, instead of raycasting 21k faces on each tree every frame.
  function trailSight(bark,trees,occluders){
    const pos=bark.attributes.position,ids=bark.index.array;
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3();
    const local=new T.Ray(),inverse=new T.Matrix4(),blocks=[],hits=[];
    const stride=64*3;
    bark.computeBoundingBox();
    for(let start=0;start<ids.length;start+=stride){
      const end=Math.min(ids.length,start+stride),box=new T.Box3();
      for(let i=start;i<end;i++)box.expandByPoint(a.fromBufferAttribute(pos,ids[i]));
      blocks.push({box:box.expandByScalar(1e-7),start,end});
    }
    return probe=>{
      const {ray,near,far}=probe;
      for(const tree of trees){
        if(!probe.layers.test(tree.layers))continue;
        local.copy(ray).applyMatrix4(inverse.copy(tree.matrixWorld).invert());
        if(!local.intersectsBox(bark.boundingBox))continue;
        for(const {box,start,end} of blocks){
          if(!local.intersectsBox(box))continue;
          for(let i=start;i<end;i+=3){
            a.fromBufferAttribute(pos,ids[i]);
            b.fromBufferAttribute(pos,ids[i+1]);
            c.fromBufferAttribute(pos,ids[i+2]);
            if(!local.intersectTriangle(a,b,c,false,hit))continue;
            // The trunks have non-uniform scales. Compare in world metres.
            const d=hit.applyMatrix4(tree.matrixWorld).distanceTo(ray.origin);
            if(d>=near&&d<=far)return true;
          }
        }
      }
      // Keep the actual splat cores and perch tubes in the autofocus test.
      for(let i=trees.length;i<occluders.length;i++){
        hits.length=0;
        if(probe.intersectObject(occluders[i],false,hits).length)return true;
      }
      return false;
    };
  }
  // Intersect the same indexed triangles used by autofocus at 2.5 cm
  // intervals. In this part of the local scan the two stems are separated
  // along X. Also index just the triangles within 2 cm of each grip layer
  // for a final contact correction when a foot stops moving.
  function barkSkins(g){
    const pos=g.attributes.position,I=g.index.array;
    const rows=Array.from({length:37},()=>[[],[]]);
    const bands=Array.from({length:37},()=>[[],[]]);
    function cross(row,h,u,v){
      const y=pos.getY(u),dy=pos.getY(v);
      if((y<h)===(dy<h))return;
      const f=(h-y)/(dy-y),x=pos.getX(u),z=pos.getZ(u);
      row.push(x+f*(pos.getX(v)-x),z+f*(pos.getZ(v)-z));
    }
    for(let i=0;i<I.length;i+=3){
      const a=I[i],b=I[i+1],c=I[i+2],u=pos.getY(a),v=pos.getY(b),w=pos.getY(c);
      const lo=Math.floor(40*Math.min(u,v,w))-62,hi=Math.floor(40*Math.max(u,v,w))-63;
      if(lo>37||hi< -1)continue;
      const side=pos.getX(a)<.24?0:1;
      for(let j=Math.max(0,lo-1);j<=Math.min(36,hi+1);j++)bands[j][side].push(i);
      for(let j=Math.max(0,lo);j<=Math.min(36,hi);j++){
        const row=rows[j][side],h=(63+j)/40;
        cross(row,h,a,b);cross(row,h,b,c);cross(row,h,c,a);
      }
    }
    const rays=new Float32Array(192);
    for(let i=0;i<96;i++){
      rays[2*i]=Math.cos(i*Math.PI/48);rays[2*i+1]=Math.sin(i*Math.PI/48);
    }
    return [0,1].map(side=>{
      const axis=new Float32Array(74),rims=new Float32Array(37*96);
      let radius=0;
      for(let j=0;j<rows.length;j++){
        const row=rows[j][side];
        let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity;
        for(let i=0;i<row.length;i+=2){
          left=Math.min(left,row[i]);right=Math.max(right,row[i]);
          near=Math.min(near,row[i+1]);far=Math.max(far,row[i+1]);
        }
        const u=axis[2*j]=(left+right)*.5,v=axis[2*j+1]=(near+far)*.5;
        for(let m=0;m<96;m++){
          const dx=rays[2*m],dz=rays[2*m+1];
          let r=0;
          for(let i=0;i<row.length;i+=4){
            const x=row[i]-u,z=row[i+1]-v,w=row[i+2]-u,h=row[i+3]-v;
            if((x*dz<z*dx)===(w*dz<h*dx))continue;
            r=Math.max(r,(x*h-z*w)/(dx*(h-z)-dz*(w-x)));
          }
          rims[j*96+m]=r||Math.min(right-left,far-near)*.5;
          if(j===9)radius+=rims[j*96+m]/96;
        }
      }
      const ray=new T.Ray(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3();
      function snap(x,y,z,dx,dy,dz){
        const ids=bands[Math.round(y*40)-63]?.[side];
        if(!ids)return 0;
        ray.direction.set(dx,dy,dz);
        ray.origin.set(x,y,z).addScaledVector(ray.direction,-.018);
        let distance=.036;
        for(let j=0;j<ids.length;j++){
          const i=ids[j];
          a.fromBufferAttribute(pos,I[i]);b.fromBufferAttribute(pos,I[i+1]);c.fromBufferAttribute(pos,I[i+2]);
          if(!ray.intersectTriangle(a,b,c,false,hit))continue;
          const d=hit.sub(ray.origin).dot(ray.direction)/ray.direction.lengthSq();
          if(d<distance)distance=d;
        }
        return distance<.036?distance-.018:0;
      }
      return {axis,rims,radius,snap};
    });
  }
  function create(scene,images,canvas){
    const source=k=>images[k]?.naturalWidth?images[k]:images[k+'-small'];
    const textureImage=source('woods'),owned=[];
    function texture(key){
      const t=new T.Texture(source(key));t.wrapT=t.wrapS=T.RepeatWrapping;
      t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;t.needsUpdate=true;owned.push(t);return t;
    }
    const soil=texture('soil'),moss=texture('moss'),trunk=texture('trunk'),leaves=texture('leaves');
    const small=matchMedia('(pointer:coarse)').matches;
    let seed=81603;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const bark=shape(0),barkMat=new T.MeshLambertMaterial({map:trunk,side:T.DoubleSide});
    const light=new T.HemisphereLight(0xfffbed,0xb9c999,2.7);scene.add(light);
    const sun=new T.DirectionalLight(0xffe1ab,2.28);
    sun.position.set(5,8,-3);scene.add(sun);
    const vegetation=[[],[]];
    function brush(x,z,s){
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),rnd()*Math.PI*2);
      // Lower the ferns around the low mossy landings. A fern textured
      // with cut-out leaves is not a solid occluder in the AF ray test.
      for(const [px,py,pz] of GROVE.perches){
        if(py>.7)continue;
        const d=Math.hypot(x-px,z-pz);
        if(d<2)s=Math.min(s,.59+1.24*Math.max(0,d-.46));
      }
      vegetation[s<1.32?1:0].push(new T.Matrix4().compose(new T.Vector3(x,-.025,z),q,new T.Vector3(s,s,s)));
    }
    const trunks=[];
    for(const [x,z,angle,s] of GROVE.trees){
      const tree=new T.Mesh(bark,barkMat);
      tree.position.set(x,-.1,z);tree.rotation.y=angle;tree.scale.set(.69*s,s,.69*s);scene.add(tree);
      trunks.push(tree);
    }
    for(const [x,z,rx,rz] of GROVE.shadows){
      for(let i=0;i<(small?3:5);i++){
        const a=rnd()*6.283,dist=.42+.5*rnd();
        const sx=x+Math.cos(a)*dist*rx,sz=z+Math.sin(a)*dist*rz;
        if(Math.abs(sx)<1.08)continue;
        brush(sx,sz,.86+rnd()*1.64);
      }
    }
    for(let i=0;i<(small?55:99);i++){
      const x=(1.56+rnd()*4)*(i%2?1:-1),z=-3+rnd()*22;
      brush(x,z,1+rnd()*2.25);
    }
    const plantMat=new T.MeshLambertMaterial({map:leaves,side:T.DoubleSide,alphaTest:.46,color:0xcddeab});
    plantMat.onBeforeCompile=s=>gladeBranches(s,scene,'fern');
    vegetation.forEach((list,i)=>{
      const ferns=new T.InstancedMesh(shape(i+1),plantMat,list.length);
      list.forEach((matrix,j)=>ferns.setMatrixAt(j,matrix));
      scene.add(ferns);
    });
    let panorama=textureImage;
    if(small&&textureImage.width>2048){
      // Cap the mobile background texture at 8 MiB before mipmaps.
      panorama=document.createElement('canvas');
      panorama.width=2048;panorama.height=1024;
      panorama.getContext('2d').drawImage(textureImage,0,0,2048,1024);
    }
    const env=new T.Texture(panorama);env.colorSpace=T.SRGBColorSpace;
    env.wrapS=T.RepeatWrapping;env.anisotropy=small?1:4;env.needsUpdate=true;
    const shadows=new Uint8Array(256*512);
    for(const [cx,cz,rx,rz,a] of GROVE.shadows){
      const px=(cx+8)*16,pz=(cz+6)*16;
      for(let z=Math.max(0,Math.floor(pz-2*rz*16));z<Math.min(512,pz+2*rz*16);z++){
        for(let x=Math.max(0,Math.floor(px-2*rx*16));x<Math.min(256,px+2*rx*16);x++){
          const d=((x-px)/(16*rx))**2+((z-pz)/(16*rz))**2;
          shadows[z*256+x]=Math.max(shadows[z*256+x],255*a*Math.exp(-2.4*d));
        }
      }
    }
    const shade=new T.DataTexture(shadows,256,512,T.RedFormat);
    shade.magFilter=shade.minFilter=T.LinearFilter;shade.needsUpdate=true;
    const bg=new T.ShaderMaterial({
      uniforms:{soil:{value:soil},moss:{value:moss},sky:{value:env},shadowMapXY:{value:shade}},
      side:T.BackSide,depthWrite:false,
      vertexShader:`
        varying vec3 ray;
        void main(){
          ray=position;
          gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D sky,shadowMapXY,soil,moss;
        varying vec3 ray;
        void main(){
          vec3 d=normalize(ray);
          float t=cameraPosition.y/max(-d.y,.001);
          vec2 ground=cameraPosition.xz+t*d.xz;
          vec3 p=normalize(d+(cameraPosition-vec3(0.,1.62,10.35))*.009);
          vec2 uv=vec2(.394+atan(p.x,-p.z)*.15915494,.5+asin(clamp(p.y,-1.,1.))*.31830989);
          vec3 col=texture2D(sky,uv).rgb;
          if(t<15.){
            float z=ground.y;
            vec3 dirt=texture2D(soil,ground*.369).rgb;
            vec3 green=texture2D(moss,ground*.29).rgb;
            float margin=abs(ground.x+.125*sin(z*.84)-.12*cos(z*.6));
            float edge=smoothstep(.67,1.75,margin+green.g*.45+.14*sin(z*3.2)+.05*sin(z*9.3));
            float sunlight=sin(ground.x*4.+z*.8)*.34+sin(z*2.-ground.x)*.2+sin(ground.x*8.+z*4.)*.16;
            float shafts=sin(dot(ground,vec2(1.5,.96))+sin(z*1.4)*.26);
            float light=1.16+smoothstep(.19,.85,sunlight+.32*shafts)*1.6;
            vec3 floorColor=mix(dirt*vec3(.85,.79,.68),green*vec3(.54,.78,.5),edge)*light;
            float shadow=texture2D(shadowMapXY,(ground+vec2(8.,6.))/vec2(16.,32.)).r;
            floorColor*=1.-shadow;
            float blend=smoothstep(4.3+2.5*abs(d.z),9.2+5.8*abs(d.z),t);
            col=mix(floorColor,col,blend);
          }
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    });
    const sky=new T.Mesh(new T.BoxGeometry(4,4,4),bg);
    sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
    const gs=TrailGS.attach(scene);
    // The scan has two separate stems below the higher forks. Work in
    // tree-local coordinates, once for all scales and rotations, so a
    // small tree never puts the top grip in a gap between branches.
    const skins=barkSkins(bark);
    function barkSlice(tree){
      const {x,z}=tree.position,k=tree.scale.x,dy=tree.scale.y;
      const y=tree.position.y+1.8*dy,yaw=tree.rotation.y,c=Math.cos(yaw),s=Math.sin(yaw);
      let best=Infinity,profile;
      for(const {axis,rims,radius,snap} of skins){
        const hx=x+k*(axis[18]*c+axis[19]*s),hz=z+k*(axis[19]*c-axis[18]*s);
        const d=hx*hx+(hz-11.6)**2;
        if(d>=best)continue;
        best=d;
        const centres=new Float32Array(axis.length);
        for(let j=0;j<axis.length;j+=2){
          centres[j]=x+k*(axis[j]*c+axis[j+1]*s);
          centres[j+1]=z+k*(axis[j+1]*c-axis[j]*s);
        }
        profile=[centres[18],y,centres[19],radius*k];
        profile.skin={centres,rims,k,yaw,perMetre:40/dy,
          contact(px,py,pz,axis){
            const u=px-x,v=pz-z;
            return snap((u*c-v*s)/k,(py-tree.position.y)/dy,(v*c+u*s)/k,
              (axis.x*c-axis.z*s)/k,axis.y/dy,(axis.z*c+axis.x*s)/k);
          }};
      }
      return profile;
    }
    const obstacles=GROVE.obstacles.map(([x,z,r],i)=>({x,z,r,
      bark:i<8&&trunks[i]?barkSlice(trunks[i]):null})),occluders=trunks.slice();
    const proxyMaterial=new T.MeshBasicMaterial({colorWrite:false,transparent:true,depthWrite:true});
    const unit=new T.SphereGeometry(1,12,8);
    for(const [x,y,z,sx,sy,sz] of GROVE.masks){
      const proxy=new T.Mesh(unit,proxyMaterial);proxy.position.set(x,y,z);
      proxy.scale.set(sx,sy,sz);proxy.renderOrder=-5;scene.add(proxy);occluders.push(proxy);
    }
    // Use one continuous, recessed core per branch for wide-view depth
    // and AF. The lens also records the depth of the outer splats. A narrow
    // core avoids clipping a tail or feet where the stem changes direction.
    for(let j=0;j<GROVE.stems.length;j+=10){
      const stems=GROVE.stems.slice(j,j+10);
      const path=stems.map(([x,y,z])=>new T.Vector3(x,y,z));
      path.push(new T.Vector3(...stems[9].slice(3,6)));
      const tube=new T.TubeGeometry(new T.CatmullRomCurve3(path),40,stems[0][6]*.72,7);
      const p=tube.attributes.position;
      for(let k=0;k<p.count;k++)p.setY(k,p.getY(k)+TrailGS.liftAt(j/10,p.getX(k),p.getZ(k)));
      const proxy=new T.Mesh(tube,proxyMaterial);
      proxy.renderOrder=-5;scene.add(proxy);occluders.push(proxy);
    }
    function tick(t,cam,reduce,group,output){
      const size=output||canvas;
      gs.tick(cam,size.width,size.height,cam.zoom>1+2/62);
    }
    function dispose(){gs.dispose();env.dispose();shade.dispose();owned.forEach(tex=>tex.dispose())}
    function refine(key){
      const tex={woods:env,soil,moss,trunk,leaves}[key];
      if(tex&&images[key]?.naturalWidth&&tex.image!==images[key]){
        tex.dispose();tex.image=images[key];tex.needsUpdate=true;
      }
    }
    const blockedRay=trailSight(bark,trunks,occluders);
    return {tick,obstacles,occluders,blockedRay,dispose,refine,setSplats:()=>gs.stats().count};
  }
  return {create,shape};
})();
