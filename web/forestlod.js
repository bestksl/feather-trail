// Dashu 5.0. A sector is a submission batch only. All visual parts of one
// tree choose their LOD from the same root, including the off-centre sprays.
const ForestLOD=(()=>{
  const T=THREE,{sin,cos,abs,min,max,floor}=Math;
  // The middle of each bough remains on its branch. A shallow cup is
  // still visible edge-on, with no extra foliage instances or draws.
  function bough(){
    const g=new T.PlaneGeometry(1,1,2,2),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i);
      p.setXYZ(i,x*(1-.38*y*y),y-.14*x*x,-.51*x*x-.29*y*y);
    }
    g.computeVertexNormals();
    return g;
  }
  function create({scene,clusters,ground,mobile,wood,season,seasonKey=season,treeKey,perchRoots,fronds,canopy}){
    const radius=mobile?96:134,spread=18;
    const range={value:radius},focus={value:new T.Vector2(1e5,1e5)},origin={value:new T.Vector2()};
    function install(material,kind){
      const previous=material.onBeforeCompile;
      material.customProgramCacheKey=()=> 'forest-'+kind+'-'+seasonKey;
      material.onBeforeCompile=shader=>{
        previous.call(material,shader);
        shader.uniforms.treeRange=range;shader.uniforms.treeFocus=focus;shader.uniforms.treeOrigin=origin;
        const far=kind==='far',anchor=kind==='limb'||kind==='leaves'||kind==='orchard';
        const leaf=far||kind==='leaves'||kind==='orchard';
        // Overlap the crowns inside the existing submission radius. Erode
        // their silhouettes in texture space so the pattern stays attached
        // to the tree when the camera pans, including in a mirror pass.
        if(leaf)shader.fragmentShader='varying float treeFade;\n'+shader.fragmentShader
          .replace('#include <alphatest_fragment>',`
            vec2 edgeUv=vMapUv-.5;
            diffuseColor.a-=(1.-treeFade)*(.76+dot(edgeUv,edgeUv));
            #include <alphatest_fragment>`);
        shader.vertexShader=`
          uniform float treeRange;
          uniform vec2 treeFocus,treeOrigin;
          ${leaf?'varying float treeFade;':''}
          ${anchor?'attribute vec2 trunkXZ;':''}
          ${kind==='limb'?'attribute vec3 branchOffset;':''}
          float detailWeight(vec2 root){
            vec2 d=root-treeOrigin;
            float r=max(0.,treeRange-${spread}.0*fract(dot(root,vec2(.133,.219))));
            float gap=r*r-dot(d,d);
            float fade=clamp(gap/max(144.,24.*r-144.),0.,1.);
            return all(lessThan(abs(root-treeFocus),vec2(.004)))?1.:fade;
          }
        `+shader.vertexShader.replace('#include <project_vertex>',`
          float treeLevel=detailWeight(${anchor?'trunkXZ':'instanceMatrix[3].xz'});
          ${leaf?`treeFade=min(1.,${far?'(1.-treeLevel)':'treeLevel'}*1.65);`:''}
          ${kind==='trunk'?'transformed.xz*=min(1.,treeLevel*2.);':''}
          ${kind==='limb'?'transformed-=branchOffset*(1.-min(1.,treeLevel*2.));':''}
          ${far?`// Face the observer's position, so a pan or a tilted lens
            // cannot rotate a whole hillside of trees in world space.
            vec3 centre=instanceMatrix[3].xyz;
            vec3 eye=cameraPosition-centre;
            eye*=inversesqrt(max(.0001,dot(eye,eye)));
            vec3 across=dot(eye.xz,eye.xz)>.000001?
                normalize(vec3(eye.z,0.,-eye.x)):vec3(1.,0.,0.);
            vec3 rise=cross(eye,across);
            vec2 extent=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
            float above=eye.y*eye.y;
            extent.y=mix(extent.y,min(extent.y,extent.x),above);
            float lean=fract(dot(instanceMatrix[3].xz,vec2(.179,.317)))-.5;
            vec2 card=(position.xy+vec2(.23*lean*(position.y+.5),0.))*extent;
            vec4 mvPosition=modelViewMatrix*vec4(centre+across*card.x+rise*card.y,1.);
            #ifdef USE_MAP
              vMapUv.x=lean<0.?1.-vMapUv.x:vMapUv.x;
            #endif
            gl_Position=projectionMatrix*mvPosition;`:'#include <project_vertex>'}
          if(${leaf?'treeFade<=0.':'treeLevel<=0.'})gl_Position=vec4(2.,2.,2.,1.);`);
        // bough.webp has a transparent lower fifth. Extend the fork down
        // to its foot in that space so a far tree needs no extra geometry.
        if(far&&material.map)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
          float stem=1.-smoothstep(.27,.31,vMapUv.y);
          float edge=abs(vMapUv.x-.5+.19*vMapUv.y);
          stem*=1.-smoothstep(.009,.022,edge);
          float trunk=stem*(1.-diffuseColor.a);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.086,.068,.052),trunk);
          diffuseColor.a+=trunk;
          #include <color_fragment>`);
        if(kind==='trunk')shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
          '#include <uv_vertex>\nvMapUv.y*=max(1.,instanceMatrix[1].y*.45);');
      };
    }

    // Small reusable instance pools, independent of the size of the mountain.
    // No animated mesh creation, extra textures or secondary shadow pass.
    function pool(name,shape,material,capacity){
      const m=new T.InstancedMesh(shape,material,capacity);
      m.setColorAt(0,new T.Color());m.name=name;m.count=0;m.visible=false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor.setUsage(T.DynamicDrawUsage);
      m.frustumCulled=false;
      scene.add(m);return m;
    }
    // 6 detailed trees x (10 root pieces + 15 fork pieces + 2 shoots)
    // plus 24 middle-distance trees x 4. Each pool has spare headroom.
    const twigs=pool('近林 · 根与枝',new T.CylinderGeometry(.33,1,1,5,1,true),wood,288);
    const fans=pool('近林 · 透光枝梢',bough(),canopy,128);
    const ferns=pool('近林 · 根际',new T.PlaneGeometry(1,1),fronds,24);
    const pools=[twigs,fans,ferns],dummy=new T.Object3D(),ink=new T.Color();
    const up=new T.Vector3(0,1,0),dir=new T.Vector3(),axis=new T.Vector3();
    function put(m,tint){
      dummy.updateMatrix();m.setMatrixAt(m.count,dummy.matrix);m.setColorAt(m.count++,ink.setHex(tint));
    }
    function stem(x,y,z,u,v,w,r,tint){
      dir.set(u-x,v-y,w-z);
      dummy.position.set((x+u)*.5,(y+v)*.5,(z+w)*.5);
      dummy.scale.set(r,dir.length(),r);
      dummy.quaternion.setFromUnitVectors(up,dir.normalize());
      put(twigs,tint);
    }
    function fan(mesh,x,y,z,w,h,yaw,tilt,tint){
      dummy.position.set(x,y,z);dummy.scale.set(w,h,1);
      dummy.rotation.set(tilt,yaw,.22*sin(yaw),'YXZ');put(mesh,tint);
    }
    const winter=season===3;
    // Added detail is cosmetic, never an extra AF occluder. Reject entire
    // new forks (including their leaves) close to the sightline of a perched
    // bird. The original trunk, perch and natural occlusion remain intact.
    const sight=new T.Line3(),centre=new T.Vector3(),nearest=new T.Vector3();
    let protect=false;
    function overlaps(x,y,z,r){
      if(!protect)return false;
      centre.set(x,y,z);
      sight.closestPointToPoint(centre,true,nearest);
      return centre.distanceToSquared(nearest)<r*r;
    }
    // Never reroll on a camera turn, and never advance the wildlife RNG.
    function build(tree,fine,light){
      const {x,y,z,r,h,kind}=tree;
      const phase=sin(x*.91+z*1.73)*17,oak=kind===1,pine=kind===2;
      const tone=winter?0xcedce5:season===2?(phase>0?0xd79e54:0xbca252):pine?0x7caa91:0xb5ce79;
      if(fine){
        const n=light?3:5;
        for(let i=0;i<n;i++){
          const a=phase+i*6.283/n+.21*cos(phase*3+i),dx=cos(a),dz=sin(a);
          const reach=r*(2.6+.77*sin(i+phase)),u=x+dx*reach,w=z+dz*reach;
          const v=ground(u,w);
          if(abs(v-y)>reach*.87)continue; // bank wall or boardwalk edge
          if(overlaps(u,v,w,.65))continue;
          const lift=r*(1.1+.6*cos(phase-i))+max(0,v-y);
          const tint=winter?0xc4c2bc:dz>.3?0x889256:0xad9071;
          stem(x+dx*r*.6,y+lift,z+dz*r*.6,u,v-.018,w,r*.58,tint);
          if(!light){
            const endX=u+dz*r*.5+dx*r,endZ=w-dx*r*.5+dz*r;
            stem(u-dx*r*.36,v+.045,w-dz*r*.36,endX,ground(endX,endZ)-.06,endZ,r*.21,tint);
            if(!winter&&i%2===0)fan(ferns,u,v+.12,w,r*2.8,r*1.82,a+.43,-.24,season===2?0xe1bb7a:0xd1de87);
          }
        }
      }
      // The two shoots start on the real side spur, not the foot saddle.
      const root=fine&&!light&&perchRoots.get(tree.id);
      if(root){
        const [u,v,w]=root.bud;
        if(!overlaps(u,v,w,.49))for(const side of [-1,1]){
          const a=phase+side*.9;
          const xx=u+.22*cos(a),yy=v+.14+side*.06,zz=w+.22*sin(a);
          stem(u,v,w,xx,yy,zz,.009,0xc4aa7f);
          if(!winter)fan(fans,xx,yy+.045,zz,.26,.19,a,-.17,tone);
        }
      }
      // The peach orchard has its own flower clusters. Do not double them.
      if(kind===4||h<4.6)return;
      const n=fine&&!light?5:2;
      // Vary the origin and sweep of the decorative forks without moving
      // the real perches or changing the shape of a photographed tree.
      const habit=perchRoots.has(tree.id)?0:sin(phase+2.37);
      for(let j=0;j<n;j++){
        const f=sin(phase*2+j*4.2),sweep=habit*cos(j*2.7);
        const a=phase+2.39996*j+.47*sweep;
        const dx=cos(a),dz=sin(a),k=h*(pine?.17:oak?.23:.15)*(.93+.19*f+.15*sweep);
        const base=y+h*((pine?.34:.29)+j*.055+.033*f+.058*sweep+.042*abs(habit));
        const u=x+dx*k*.53,v=base+k*(pine?.11+.16*sweep:.43+.19*f-.21*sweep),w=z+dz*k*.53;
        const tipX=x+dx*k+dz*f*k*.21,tipY=v+k*(pine?.06:.32+.22*f),tipZ=z+dz*k-dx*f*k*.21;
        if(overlaps(u,v,w,k*1.4+.3))continue;
        const rad=r*(.43+.08*f);
        stem(x,base,z,u,v,w,rad,0xb69978);
        stem(u-dx*rad*.4,v,w-dz*rad*.4,tipX,tipY,tipZ,rad*.55,0xbfa88b);
        if(fine&&!light){
          const sx=u+(dx*.28+dz*.35)*k,sz=w+(dz*.28-dx*.35)*k;
          stem(u,v,w,sx,v+k*.48,sz,rad*.36,0xb2997e);
          if(!winter)fan(fans,sx,v+k*.54,sz,k*.72,k*.51,a+.7,-.45,tone);
        }
        if(!winter||pine)fan(fans,tipX,tipY+k*.13,tipZ,k*(pine?1.25:1.12),k*(pine?.46:.77),a,.45+.25*f-.34*sweep,tone);
      }
    }

    const selected=new Map(),near=[],middle=[];
    let lastX=Infinity,lastZ=Infinity,lastKey,lastBird,lastLight,lastZoom,lastHigh,lastBuiltLight;
    let focusCell=null;
    const active=[],frustum=new T.Frustum(),clip=new T.Matrix4();
    // A short walk covers at most 3 x 3 sectors on mobile. Test only these
    // and the tracked bird's sector. Cache bounds for steep banks and EVF.
    function show(id){
      const a=clusters.get(id);
      if(!a)return;
      for(const m of a.parts){
        const obj=m.isInstancedMesh?m:m.geometry;
        if(!obj.boundingBox)obj.computeBoundingBox();
        if(frustum.intersectsBox(obj.boundingBox)){m.visible=true;active.push(m)}
      }
    }
    function drawCells(camera){
      for(const m of active)m.visible=false;
      active.length=0;
      const {x,y:z}=origin.value,r=range.value+.01;
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if(focusCell!=null)show(focusCell);
      if(!range.value)return;
      for(let i=floor((x-r)/128);i<=floor((x+r)/128);i++)for(let j=floor((z-r)/128);j<=floor((z+r)/128);j++){
        if(i*256+j===focusCell)continue;
        const dx=max(0,abs(x-(i*128+64))-64),dz=max(0,abs(z-(j*128+64))-64);
        if(dx*dx+dz*dz<r*r)show(i*256+j);
      }
    }
    const facing=new T.Vector3(),previous=new T.Vector3();
    function update(camera,altitude,bird,freeze){
      // Past the canopy the crossed vertical fans read as an X. Retain
      // close detail on the 18 m deck and on the tracked bird at any height.
      const {x,z}=camera.position;
      // The main camera and water reflections use the same distance for LOD.
      origin.value.set(x,z);
      range.value=radius*min(1,max(0,(60-altitude)/36));
      choose(camera,altitude,bird,freeze);
      drawCells(camera);
    }
    function choose(camera,altitude,bird,freeze){
      const {x,y:z}=origin.value,key=bird?.tree,subject=bird&&!bird.flight?bird.key:null;
      // Varying ground height must not cycle all the fine branches at 25 m.
      const high=lastHigh===undefined?altitude>=25:lastHigh?altitude>24:altitude>=26;
      const moving=(x-lastX)**2+(z-lastZ)**2;
      facing.setFromMatrixColumn(camera.matrixWorld,2).negate();
      const turn=previous.dot(facing);
      const refocus=key!==lastKey||subject!==lastBird;
      if(freeze&&!refocus&&moving<4&&turn>.95&&high===lastHigh)return;
      // FramePace varies render resolution, sometimes several times while
      // standing still. Only an explicit quality change can prune a tree.
      const light=mobile&&typeof SceneQuality!=='undefined'&&SceneQuality.level==='low';
      if(moving<.36&&turn>.994&&!refocus&&light===lastLight&&abs(lastZoom-camera.zoom)<.2&&lastHigh===high)return;
      lastX=x;lastZ=z;previous.copy(facing);lastKey=key;lastLight=light;lastZoom=camera.zoom;lastHigh=high;
      lastBird=subject;
      const target=perchRoots.get(key);
      protect=subject!=null;
      if(protect){
        sight.start.copy(camera.position);
        sight.end.set(bird.x,bird.y+(bird.height||bird.length||.4)*.48,bird.z);
      }
      if(target)focus.value.set(target.x,target.z);else focus.value.set(1e5,1e5);
      near.length=middle.length=0;
      const limit=light?3:6,midLimit=light?10:24;
      const edge=cos(Math.atan(camera.aspect/camera.projectionMatrix.elements[5])+.24);
      axis.set(facing.x,0,facing.z).normalize();
      focusCell=target?floor(target.x/128)*256+floor(target.z/128):null;
      // Look up only nearby instance buffers and the target tree.
      function scan(cell,onlyTarget){
        const a=cell?.trunks?.instanceMatrix.array;
        if(!a)return;
        for(let i=0;i<a.length;i+=16){
          const u=a[i+12],w=a[i+14],dx=u-x,dz=w-z,d2=dx*dx+dz*dz;
          const priority=target&&abs(u-target.x)<.004&&abs(w-target.z)<.004;
          if(!priority&&(onlyTarget||d2>38*38))continue;
          const id=treeKey(u,w),old=selected.get(id),d=Math.sqrt(d2);
          const dot=(axis.x*dx+axis.z*dz)/max(.1,d);
          if(!priority&&(dot<edge-(old?.24:0)&&d>3||d>(old?38:35)))continue;
          const j=i/16*3,r=a[i],y=cell.forms[j],h=cell.forms[j+1],kind=cell.forms[j+2];
          const score=priority?1e5:r*(1+.36*dot)*(old===2?1.32:1)/max(d,1);
          const tree={id,x:u,y,z:w,r,h,kind,score};
          if(priority||d<=(old===2?16:12))near.push(tree);else middle.push(tree);
        }
      }
      if(!high){
        for(let a=floor((x-38)/128);a<=floor((x+38)/128);a++)
          for(let b=floor((z-38)/128);b<=floor((z+38)/128);b++){
            const id=a*256+b;
            if(id!==focusCell)scan(clusters.get(id),false);
          }
      }
      if(target)scan(clusters.get(focusCell),high);
      near.sort((a,b)=>b.score-a.score);
      if(near.length>limit)middle.push(...near.splice(limit));
      middle.sort((a,b)=>b.score-a.score);
      middle.length=min(midLimit,middle.length);
      if(!refocus&&!protect&&light===lastBuiltLight&&selected.size===near.length+middle.length&&
        near.every(o=>selected.get(o.id)===2)&&middle.every(o=>selected.get(o.id)===1))return;
      lastBuiltLight=light;selected.clear();
      for(const mesh of pools)mesh.count=0;
      for(const tree of near){selected.set(tree.id,2);build(tree,true,light)}
      for(const tree of middle){selected.set(tree.id,1);build(tree,false,light)}
      for(const mesh of pools){
        mesh.visible=mesh.count>0;
        if(mesh.visible){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
      }
    }
    return {install,update};
  }
  return {create,bough};
})();
