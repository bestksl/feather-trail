// The two lowland parks share timber construction and vegetation rendering.
// Keep planting independent of screen density so collisions agree across devices.
const Lowlands=(()=>{
  const T=THREE,V=T.Vector3,{sin,cos,abs,hypot,min,max,PI}=Math;
  const wood=0x714428,trim=0xbc854b,tile=0x344047;
  // Split only the indices of a finished heightfield. UVs, vertex colours
  // and smooth normals on a seam still refer to the very same vertices.
  function ground(scene,geo,material,occluders){
    const {widthSegments:nx,heightSegments:nz}=geo.parameters;
    const source=geo.index.array,p=geo.attributes.position,v=new V();
    // Both parks are about 265 x 330 metres. Keep patches near 50 m wide.
    const cols=5,rows=7;
    let root;
    for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){
      const x0=Math.floor(nx*x/cols),x1=Math.floor(nx*(x+1)/cols);
      const z0=Math.floor(nz*z/rows),z1=Math.floor(nz*(z+1)/rows);
      const indices=new source.constructor((x1-x0)*(z1-z0)*6),bounds=new T.Box3();
      for(let row=z0;row<=z1;row++){
        if(row<z1)indices.set(source.subarray((row*nx+x0)*6,(row*nx+x1)*6),(row-z0)*(x1-x0)*6);
        for(let col=x0;col<=x1;col++)bounds.expandByPoint(v.fromBufferAttribute(p,row*(nx+1)+col));
      }
      const cell=root?new T.BufferGeometry():geo;
      if(root)for(const [key,attr] of Object.entries(geo.attributes))cell.setAttribute(key,attr);
      cell.setIndex(new T.BufferAttribute(indices,1));
      cell.boundingBox=bounds;cell.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      const mesh=new T.Mesh(cell,material);
      mesh.receiveShadow=true;
      // Keep one terrain root for recursive raycasts, but index each patch
      // exactly once for non-recursive AF and Three's per-mesh culling.
      if(root)root.add(mesh);
      else{root=mesh;scene.add(root)}
      if(occluders)occluders.push(mesh);
    }
  }
  function build(scene,id,obstacles,occluders,images,season=1){
    const lake=id===3,touch=matchMedia('(pointer:coarse)').matches;
    let seed=39247+id;
    const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const rand=(a,b)=>a+random()*(b-a);
    const obj=new T.Object3D(),up=new V(0,1,0);
    const batches={},assets=[];
    let base=0;
    function add(kind,x,y,z,w,h,d,c,ry=0,rx=0,rz=0,dx=0){
      obj.position.set(x,y+base,z);obj.scale.set(w,h,d);
      if(ry?.isQuaternion)obj.quaternion.copy(ry);
      else obj.rotation.set(rx,ry,rz,'YXZ');
      obj.updateMatrix();
      // Offset the two Z ends of a unit box by ±dx/2 for joined road bends.
      if(dx)obj.matrix.elements[8]+=dx;
      (batches[kind]??=[]).push([obj.matrix.clone(),new T.Color(c)]);
    }
    const box=(...a)=>add('beam',...a);
    function stick(a,b,r,c=wood){
      const v=b.clone().sub(a),mid=b.clone().lerp(a,.5);
      add('pole',mid.x,mid.y,mid.z,r,v.length(),r,c,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
    }
    function post(x,z,h,r=.105,c=wood){
      add('pole',x,h*.5-.15,z,r,h+.3,r,c);
      obstacles.push({x,z,r});
    }
    function roof(x,z,y,w,d,c){
      const rise=w*.21;
      for(const s of [-1,1]){
        box(x,y+rise/2,z+s*d*.25,w,.15,hypot(d/2,rise),c,0,s*Math.atan2(rise,d/2));
        box(x,y,z+s*d*.5,w,.17,.16,wood);
        for(const u of [-1,1])stick(new V(x+u*w*.42,y,z+s*d/2),new V(x+u*w*.42,y+rise,z),.096);
      }
      box(x,y+rise+.06,z,w+.4,.19,.23,c);
      for(let k=-w/2;k<w/2;k+=.26)for(const s of [-1,1])
        stick(new V(x+k,y+.064,z+s*d*.5),new V(x+k,y+rise+.08,z),.043,0x515456);
    }
    function shelter(x,z,w=6,d=5){
      for(const u of [-1,1])for(const v of [-1,1]){
        const a=x+u*(w/2-.67),b=z+v*(d/2-.63);
        post(a,b,3,.14,0x773724);
        for(const y of [.3,2.57])add('pole',a,y,b,.175,.13,.175,trim);
        stick(new V(a,2.14,b),new V(a-u*.86,2.96,b),.09);
        stick(new V(a,2.14,b),new V(a,2.96,b-v*.82),.09);
      }
      for(const v of [-1,1]){
        box(x,2.85,z+v*(d/2-.63),w-.28,.24,.22,0x843825);
        box(x+v*(w/2-.67),2.86,z,.2,.25,d-.32,trim);
      }
      roof(x,z,3,w,d,tile);
    }
    function lodge(x,z,w,c){
      box(x,1.55,z,w,3.1,4,c);
      roof(x,z,3.1,w+1,5,tile);
      for(const s of [-1,1]){
        box(x,.25,z+s*2,w,.5,.14,0x766d59);
        box(x,1.13,z+s*2.04,1.18,2.26,.16,wood);
        for(const side of [-1,1]){
          const a=x+side*w*.31;
          box(a,1.67,z+s*2.065,1.26,1.3,.1,0x212b2d);
          for(let k=-2;k<=2;k++)box(a+k*.29,1.67,z+s*2.14,.05,1.31,.06,trim);
          for(let k=-1;k<=1;k++)box(a,1.67+k*.61,z+s*2.14,1.27,.06,.06,trim);
        }
      }
      for(let i=-w/2+.38;i<w/2;i+=.67)for(const v of [-1.68,-.56,.56,1.68])obstacles.push({x:x+i,z:z+v,r:.56});
    }
    function sign(x,z,text,angle){
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=144;
      const g=canvas.getContext('2d');
      g.fillStyle=lake?'#533120':'#214033';g.fillRect(0,0,512,144);
      g.strokeStyle='#d9ad66';g.lineWidth=4;g.strokeRect(7,7,498,130);
      g.fillStyle='#fff3c6';g.font='bold '+Math.min(68,Math.floor(430/text.length))+'px sans-serif';g.textAlign='center';g.fillText(text,256,96);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;assets.push(map);
      const mesh=new T.Mesh(new T.BoxGeometry(1.88,.53,.085),new T.MeshBasicMaterial({map}));
      mesh.position.set(x,1.51+base,z);mesh.rotation.y=angle;scene.add(mesh);occluders.push(mesh);
      post(x,z,1.31,.08);
    }
    function bench(x,z,ry=0){
      const C=cos(ry),S=sin(ry),at=(u,v)=>[x+u*C+v*S,z-u*S+v*C];
      let q=at(0,0);box(q[0],.44,q[1],1.8,.1,.54,0xb78351,ry);
      q=at(0,-.27);box(q[0],.74,q[1],1.8,.45,.09,0xa16f43,ry);
      for(const u of [-.68,.68]){
        q=at(u,0);box(q[0],.22,q[1],.09,.44,.46,0x6e4a2d,ry);
        q=at(u,-.28);box(q[0],.62,q[1],.08,.7,.08,0x6e4a2d,ry);
      }
      obstacles.push({x,z,r:.42});
    }
    const nearStop=(x,z,r)=>Trail.parks[id].stations.some(s=>hypot(s.x-x,s.z-z)<r);
    // Lakeside life for both lowland parks: fish schools under the surface,
    // lily pads in the shallows, and a kingfisher and egret that watch the
    // water, dive to catch a fish and return to their perch with a splash.
    function ecology(cfg){
      const W=Trail.water;
      const fishShape=(()=>{
        const s=new T.Shape();
        s.moveTo(.5,0);s.lineTo(.22,.21);s.lineTo(-.12,.19);s.lineTo(-.3,.07);
        s.lineTo(-.56,.32);s.lineTo(-.43,0);s.lineTo(-.56,-.32);s.lineTo(-.3,-.07);
        s.lineTo(-.12,-.19);s.lineTo(.22,-.21);s.closePath();
        const g=new T.ShapeGeometry(s);g.rotateX(-Math.PI/2);return g;
      })();
      let fishSeed=cfg.seed;
      const fr=()=>((fishSeed=(Math.imul(fishSeed,1664525)+1013904223)>>>0)/4294967296);
      const fish=[];
      for(const [cx,cz,n,spread,palette,s0,s1] of cfg.schools)for(let i=0;i<n;i++){
        const a=fr()*6.283,r=1.1+fr()*spread;
        fish.push({cx,cz,r,flat:.55+fr()*.35,a,w:(fr()<.5?-1:1)*(.09+fr()*.17),
          size:s0+fr()*(s1-s0),bob:fr()*6.283,color:palette[i%palette.length]});
      }
      const fishMesh=new T.InstancedMesh(fishShape,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),fish.length);
      fishMesh.frustumCulled=false;
      const tint=new T.Color();
      fish.forEach((f,i)=>fishMesh.setColorAt(i,tint.set(f.color)));
      fishMesh.instanceColor.needsUpdate=true;scene.add(fishMesh);
      const padShape=new T.CircleGeometry(1,14,.32,5.82);padShape.rotateX(-Math.PI/2);
      const pads=[],L=cfg.lake;
      for(let i=0;i<cfg.pads;i++){
        const a=fr()*6.283,k=cfg.padK+fr()*cfg.padSpread;
        pads.push({x:L.x+cos(a)*L.rx*k,z:L.z+sin(a)*L.rz*k,
          s:.26+fr()*.43,rot:fr()*6.283,c:fr()<.14?'#e9c7ce':fr()<.3?'#7cab57':'#4c8748'});
      }
      const padMesh=new T.InstancedMesh(padShape,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),pads.length);
      padMesh.frustumCulled=false;const pd=new T.Object3D();
      pads.forEach((p,i)=>{
        pd.position.set(p.x,W+.012,p.z);pd.rotation.set(0,p.rot,0);pd.scale.setScalar(p.s);
        pd.updateMatrix();padMesh.setMatrixAt(i,pd.matrix);padMesh.setColorAt(i,tint.set(p.c));
      });
      padMesh.instanceColor.needsUpdate=true;scene.add(padMesh);
      const fishers=[];
      function addFisher(id,perch,dive,period,offset,fishOn){
        const mat=new T.MeshBasicMaterial({transparent:true,alphaTest:.06,side:T.DoubleSide});
        const mesh=new T.Mesh(new T.PlaneGeometry(1,1),mat);mesh.visible=false;scene.add(mesh);
        const ringMat=new T.MeshBasicMaterial({color:0xd4eee2,transparent:true,opacity:.6,depthWrite:false,side:T.DoubleSide});
        const ring=new T.Mesh(new T.RingGeometry(.2,.3,22),ringMat);ring.rotation.x=-Math.PI/2;ring.visible=false;scene.add(ring);
        const f={id,perch,dive,period,offset,mesh,mat,ring,ringMat,fishOn,
          beak:fishOn?new T.Mesh(fishShape,new T.MeshBasicMaterial({color:0xddaa55,side:T.DoubleSide})):null};
        if(fishOn){f.beak.visible=false;scene.add(f.beak)}
        fishers.push(f);
      }
      for(const f of cfg.fishers)addFisher(...f);
      function update(t,camera){
        const dummy=new T.Object3D();
        for(let i=0;i<fish.length;i++){
          const f=fish[i],a=f.a+t*f.w;
          dummy.position.set(f.cx+cos(a)*f.r,W+.018+.005*sin(t*1.7+f.bob),f.cz+sin(a)*f.r*f.flat);
          dummy.rotation.set(0,Math.atan2(-cos(a)*f.flat*f.w,-sin(a)*f.w),0);
          dummy.scale.setScalar(f.size);dummy.updateMatrix();fishMesh.setMatrixAt(i,dummy.matrix);
        }
        fishMesh.instanceMatrix.needsUpdate=true;
        for(const f of fishers){
          const img=images?.[f.id];
          if(!img?.naturalWidth){f.mesh.visible=false;if(f.beak)f.beak.visible=false;f.ring.visible=false;continue}
          if(!f.mat.map){
            const tex=new T.Texture(img);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
            f.mat.map=tex;f.mat.needsUpdate=true;assets.push(tex);
          }
          const aspect=img.height/img.width;
          const ph=((t+f.offset)%f.period+f.period)%f.period,P=f.period;
          const A=P*.55,B=A+P*.065,C=B+P*.035,D=C+P*.065,E=D+P*.25;
          const smooth=u=>{u=min(1,max(0,u));return u*u*(3-2*u)};
          let x=f.perch[0],y=f.perch[1],z=f.perch[2],vis=true;
          if(ph<A||ph>=E){y+=.012*sin(t*2.1+f.offset)}
          else if(ph<B){const u=smooth((ph-A)/(B-A));x+=(f.dive[0]-x)*u;z+=(f.dive[2]-z)*u;y+=(f.dive[1]-y)*u*u}
          else if(ph<C){vis=false}
          else if(ph<D){const u=smooth((ph-C)/(D-C));x=f.dive[0]+(x-f.dive[0])*u;z=f.dive[2]+(z-f.dive[2])*u;y=f.dive[1]+(f.perch[1]-f.dive[1])*u}
          else{y+=.012*sin(t*2.5+f.offset)}
          const w=f.id===6?.84:f.id===0?.46:.5;
          f.mesh.visible=vis;
          f.mesh.scale.set(w,w*aspect,1);
          f.mesh.position.set(x,y+(f.id===6?.46:.2*w),z);
          if(camera)f.mesh.quaternion.copy(camera.quaternion);
          if(ph>B&&ph<D){const u=(ph-B)/(D-B);f.ring.visible=true;f.ring.position.set(f.dive[0],W+.015,f.dive[2]);f.ring.scale.setScalar(.5+u*2.4);f.ringMat.opacity=.62*(1-u)}
          else f.ring.visible=false;
          if(f.beak){const show=ph>D&&ph<E;f.beak.visible=show;
            if(show){const eat=max(0,(ph-D-(E-D)*.68)/((E-D)*.32));f.beak.scale.setScalar(.1*(1-eat));
              f.beak.position.set(x+.08,y+(f.id===0?.13:.25),z+.05)}}
        }
      }
      return {update,fishers,fish,fishMesh,padMesh};
    }
    // Each card is a cutout of a branched spray with individually lit leaves.
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const g=canvas.getContext('2d');
    for(let i=0;i<46;i++){
      const a=i*2.4,l=rand(26,106),x=128+cos(a)*l,y=128+sin(a)*l;
      g.strokeStyle='#71523c';g.lineWidth=1.6;g.beginPath();g.moveTo(128,128);g.lineTo(x,y);g.stroke();
      for(let j=0;j<26;j++){
        const u=rand(.31,1.06),light=Math.floor(rand(123,255));
        g.fillStyle='rgb('+light+','+light+','+light+')';
        g.beginPath();g.ellipse(128+(x-128)*u+rand(-12,12),128+(y-128)*u+rand(-12,12),rand(3,8),rand(1.3,3.4),a+rand(-1.2,1.2),0,2*PI);g.fill();
      }
    }
    const leaves=new T.CanvasTexture(canvas);leaves.colorSpace=T.SRGBColorSpace;assets.push(leaves);
    const crowns=[];
    function tree(x,z,h,tint){
      // Bake seasonal colour into the existing leaf instances. Keep some
      // evergreens on the slopes and preserve the layout across seasons.
      if(id===7&&season!==1){
        const n=Math.floor(abs(sin(x*4.1+z*2.7))*13)%5;
        tint=[[0x789b51,0x95ac5e,0x7f9c49,0x639355,0x517448],null,
          [0xb37c3e,0xd9a348,0xae5e35,0x9f9544,0x537045],
          [0x8f8872,0x96917c,0x878068,0x738273,0x456350]][season][n];
      }
      const r=.023*h+.037;
      const foot=new V(x,-.06,z),fork=new V(x+.22,h*.43,z-.19);
      stick(foot,fork,r,0x5a3927);obstacles.push({x,z,r,bark:[x+.14,h*.28+base,z-.12,r*.92]});
      for(let j=0;j<7;j++){
        const a=j*2.4+x,k=h*(j===0?.04:.19+.13*sin(a*1.3));
        const tip=new V(x+k*cos(a),h*(j===0?1:.67+.22*cos(a)),z+k*sin(a));
        stick(fork,tip,.058,0x5c412c);
        tip.y+=base;crowns.push([tip,tint,h*.48,a]);
      }
    }
    const color=x=>lake?(x<-20?0xe6571b:x>32?0xf39725:0xffcc2e):0x9eaa43;
    if(id===7)Heng.furnish({box,add,post,lodge,tree,shelter,sign,obstacles,rand,random,level:y=>base=y});
    else if(lake){
      for(const [x,y,z] of Trail.lakeBranches){
        const s=x>0?1:-1;
        tree(x+1.62*s,z,6.2+random()*3,color(x));
        stick(new V(x+1.71*s,y-.38,z-.08),new V(x+.28*s,y-.063,z),.064);
        box(x,y-.044,z,.67,.088,.126,0x684730);
      }
      for(const [x,h,z] of Trail.lakePosts)post(x,z,h,.16);
      for(const x of [-48,48]){
        for(let j=0;j<76;j++){
          const z=.7-j*.246;
          box(x,.053,z,z<-12?7.2:3.3,.154,.237,j%3?0xba8150:0xb6753e);
        }
        for(const s of [-1,1]){
          for(let k=0;k<=6;k++)post(x+s*1.57,-.3-1.91*k,1.01);
          for(const h of [.45,.94])box(x+1.57*s,h,-6,.083,.085,11.55,wood);
          box(x+s*3.5,.1,-15,.16,.19,6,wood);
          for(const v of [-12.3,-17.72])post(x+s*3.48,v,.68);
        }
      }
      shelter(48,-15,6.2,5.75);lodge(-48,27,6.8,0xcc9e64);
      for(let z=28;z<75;z+=5.6)for(const x of [-4.3,4.3])tree(x,z,rand(7,11),0xffd531);
      for(let i=0;i<330;i++){
        const x=rand(-77,77),z=rand(.65,86);
        if((abs(x)<19&&z<26)||abs(x)<6||abs(abs(x)-48)<5&&z<12||
          (x>31&&x<57&&z>29&&z<49)||Trail.parkPath(x,z)<2.7||hypot(x+48,z-27)<7||
          obstacles.some(o=>hypot(x-o.x,z-o.z)<4.2))continue;
        tree(x,z,rand(5,10.8),random()<.3?0xdf8a1c:color(x));
      }
      for(const [x,z,i] of [[-51,35,3],[4,46,4],[50,37,5],[-28,65,6],[-45,-.5,1],[44,3,2]]){
        sign(x,z,Trail.parks[id].stations[i].name,i===4?PI:0);
      }
      // ── 金秋湖畔扩建：银杏林道、红枫岗、芦苇湾与镜秋湖 ─────────────────
      // 荷风栈道：从环湖步道北端伸进镜秋湖的木栈道（pier3At / floor .13）。
      for(let i=0,z=115.2;z<132.6;z+=.25,i++)box(0,.058,z,3.46,.125,.238,i%3?0xba8150:0xb6753e);
      for(const s of [-1,1]){
        for(let z=116.3;z<132.8;z+=3.3)post(s*1.68,z,1.02,.1);
        for(const h of [.42,.9])box(s*1.68,h,123.9,.07,.075,16.9,wood);
        box(s*1.66,.14,123.9,.1,.16,17,trim);
      }
      // 红枫岗观景亭、四个新站点木牌。
      shelter(-119,146,5.6,4.6);
      for(const [sx,sz,i] of [[3.5,88.2,7],[-108.2,135.4,8],[42.4,124.3,9],[-3.8,113.8,10]])
        sign(sx,sz,Trail.parks[id].stations[i].name,0);
      // 银杏林道：两排银杏沿中轴向南接到镜秋湖，湖南岸再续一段。
      for(let z=80;z<113;z+=5.6)for(const x of [-4.3,4.3])tree(x,z,rand(7,11),0xffd531);
      for(let z=172;z<193;z+=5.6)for(const x of [-4.3,4.3])tree(x,z,rand(7,11),0xffd531);
      // 红枫岗：西南片区的红枫林，以及东侧的金色秋林。
      const maples=[0xd8431b,0xe56a1f,0xc22e19,0xe8a13a,0xb5301c];
      for(let n=0;n<(touch?46:86);n++){
        const x=rand(-132,-74),z=rand(106,191);
        if(Trail.parkPath(x,z)<2.9||Trail.lake3D(x,z)<1.2||hypot(x+109.3,z-140)<4.6||
           obstacles.some(o=>hypot(o.x-x,o.z-z)<4.2))continue;
        tree(x,z,rand(5.4,9.6),maples[n%maples.length]);
      }
      for(let n=0;n<(touch?40:72);n++){
        const x=rand(56,132),z=rand(106,191);
        if(Trail.parkPath(x,z)<2.9||Trail.lake3D(x,z)<1.2||hypot(x-36.7,z-127.2)<4.6||
           obstacles.some(o=>hypot(o.x-x,o.z-z)<4.2))continue;
        tree(x,z,rand(5.2,9.4),n%3?0xf3a52f:n%2?0xffcc2e:0xd77a1e);
      }
      // 环湖外侧的秋树，给镜秋湖一圈疏朗的树冠线。
      for(let n=0;n<20;n++){
        const a=(n+.5)*Math.PI/10,D=1.27+(n%3)*.05,x=40*D*cos(a),z=142+23*D*sin(a);
        if(Trail.parkPath(x,z)<2.5||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.2))continue;
        tree(x,z,rand(5,8.8),color(x));
      }
      // 外圈疏林：填补新堤、新径与田边。
      for(let n=0;n<(touch?46:86);n++){
        const x=rand(-132,132),z=rand(2,206);
        if(abs(x)<72&&z<80)continue;
        if(x<-72&&z>104||x>54&&z>104||z<12)continue;
        if(Trail.parkPath(x,z)<2.9||Trail.lake3D(x,z)<1.18||obstacles.some(o=>hypot(o.x-x,o.z-z)<4.2))continue;
        if(nearStop(x,z,5))continue;
        tree(x,z,rand(4.8,8.6),color(x));
      }
      // 芦苇湾的芦苇和南岸香蒲：沿镜秋湖浅水边缘成丛。
      for(let n=0;n<(touch?420:760);n++){
        const a=(n%3===0?-0.75:0.4)+rand(0,3.4),D=rand(.86,1.02);
        const x=40*D*cos(a)+rand(-.3,.3),z=142+23*D*sin(a)+rand(-.3,.3);
        if(Trail.parkPath(x,z)<1.45||Trail.lake3D(x,z)>1.04)continue;
        const h=rand(.62,1.55);
        add('grass',x,h*.32,z,rand(.026,.06),h,rand(.025,.05),n%3?0xcfa961:0x9a9149,rand(0,6),.42);
        if(n%5===0)add('pad',x,h*.85,z,.04,.11,.04,0x8d6b3c,rand(0,6));
      }
      // 落叶与新草坪：让新扩展的秋林与环湖路铺满落叶色。
      for(let i=0;i<(touch?1500:3000);i++){
        const x=rand(-134,134),z=rand(1,208);
        if(abs(x)<72&&z<80||Trail.parkPath(x,z)<1.9||Trail.lake3D(x,z)<1)continue;
        if(i%4===0)add('grass',x,rand(.13,.38)*.33,z,.066,rand(.3,.7),.045,0x8b8a3a,i,.35);
        add('petal',x,.014,z,rand(.045,.09),.012,rand(.07,.12),i%4?0xf29a24:0xd7641b,i);
      }
      // 环湖长椅：镜秋湖南岸、东岸、西岸和芦苇湾。
      bench(3.6,170.9,0);bench(48.4,138,-PI/2);bench(-48.4,142,PI/2);bench(40,125.9,-1.95);
    }else{
      lodge(-40,-61,7,0xfff6de);lodge(-30,-58,6,0xe9dcc3);lodge(-42,-44,6,0xf0e6d1);
      shelter(-4,-57,6.6,5);
      for(const s of [-1,1]){
        for(let i=0;i<8;i++)box(-4+s*2.61,.16+i*.18,-57,.13,.17,3.8,i%2?wood:trim);
        box(-4+s*2.61,2.44,-57,.12,.66,3.8,wood);
      }
      for(let i=0;i<7;i++)box(-4,.1+i*.15,-58.87,5.2,.14,.12,wood);
      for(let i=-2;i<=2;i++)obstacles.push({x:-4+i,z:-58.87,r:.49});
      for(const x of [-6.61,-1.39])for(let i=-1.5;i<=1.5;i+=.75)obstacles.push({x,z:-57+i,r:.34});
      // The wheel dips into the side of the channel.
      const x=Trail.far(34,2)-.95,z=34,y=2.1;
      for(let j=0;j<24;j++){
        const a=j*PI/12,b=(j+1)*PI/12;
        for(const dx of [-.62,.62]){
          const point=t=>new V(x+dx,y+2.58*cos(t),z+2.58*sin(t));
          stick(point(a),point(b),.108);
          if(j%3===0)stick(new V(x+dx,y,z),point(a),.081,trim);
        }
        box(x,y+2.48*cos(a),z+2.48*sin(a),1.5,.55,.12,trim,0,a);
      }
      box(x+1.35,y,z,4.5,.21,.24,wood);post(x+3.36,z,2.25,.19);
      for(const [sx,sz,i] of [[-42,-56,2],[-.6,-55.8,3],[39,9,4],[21,39,5],[-15,49,6]])sign(sx,sz,Trail.parks[id].stations[i].name,0);
      for(let n=0;n<112;n++){
        const x=rand(-56,56),z=rand(-70,70);
        if(abs(x)<24&&abs(z)<35||abs(x)<17||Trail.pond(x,z)<2.8||x<-23&&z<-36||
           Trail.dike(x,z)<2.5||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.8))continue;
        tree(x,z,rand(4.7,8.3),color(x));
      }
      for(let j=0;j<280;j++){
        const a=j*2.4,r=rand(.8,9.6),x=36+r*cos(a),z=-7+r*sin(a)/.68;
        const radius=rand(.16,.51);
        add('pad',x,-.234+random()*.05,z,radius,.03,radius,0x5e933b,a,rand(-.22,.22));
        if(j%6)continue;
        const h=rand(.18,.63);add('pad',x,h/2-.13,z,.017,h+.3,.017,0x719543);
        for(let k=0;k<7;k++)add('petal',x+.067*cos(k*.9),h,z+.067*sin(k*.9),.064,.133,.053,k%2?0xffb2a6:0xff6487,-k*.9,0,.78);
      }
      // ── 牛角大圩扩建：横城湖、四季花海、葡萄长廊与稻浪亭 ──────────────
      // 横城湖栈桥：跨过湖岸伸向湖心（pier2At / floor .13）。
      for(let i=0,z=100.2;z<118.4;z+=.25,i++)box(0,.058,z,3.46,.125,.238,i%3?0xba8150:0xb6753e);
      for(const s of [-1,1]){
        for(let z=101;z<118.6;z+=3.36)post(s*1.68,z,1.02,.1);
        for(const h of [.42,.9])box(s*1.68,h,109.3,.07,.075,18.1,wood);
        box(s*1.66,.14,109.3,.1,.16,18.2,trim);
      }
      // 横城湖观景亭与稻浪亭。
      shelter(-11,95.8,5.8,4.6);
      shelter(-88,152,5.6,4.6);
      for(const [sx,sz,i] of [[-4,97.6,7],[-76.2,22.8,8],[83.8,22.6,9],[-76.4,151.2,10]])
        sign(sx,sz,Trail.parks[id].stations[i].name,0);
      // 四季花海：西堤外侧的五色花带。
      {
        const pal=[[0xffd34d,0xffb63d],[0xff9d5c,0xff7d6e],[0xff7a9c,0xffb0c4],[0xc68ee8,0xd9b5f2],[0xfff4d8,0xffe7a8]];
        for(let i=0;i<(touch?2600:5200);i++){
          const x=rand(-103,-57),z=rand(-84,92);
          if(Trail.dike(x,z)<1.7||Trail.elevation(x,z,2)<-.03||hypot(x+80,z-20)<3.4||hypot(x+91,z-7)<4.6)continue;
          const band=Math.floor((Math.sin(x*.11+z*.07)+1)*2.49)%5,c=pal[band][i%2],h=.2+random()*.5;
          add('grass',x,h*.33,z,.085,h,.058,0x8a8d3b,i*.7,.36);
          add('petal',x-.055,h*.82,z,.105,.062,.095,c,i,.2);
          add('petal',x+.055,h*.86,z+.02,.09,.052,.082,pal[band][1],i+.7);
          if(i%3===0)add('petal',x+.06,h*.62,z+.12,.075,.05,.07,c,i);
        }
      }
      // 花海风车：一座四面木帆的大风车。
      {
        const wx=-91,wz=7;
        obstacles.push({x:wx,z:wz,r:2.1});
        for(let i=0;i<25;i++){
          const y=.2+i*.27,w=2.3-y*.105;
          box(wx,y,wz,w,.038,w,i%3?0x643525:0x583524);
        }
        box(wx,3.3,wz,1.15,5.6,.2,0x593a24);
        box(wx,5.7,wz,1.5,1.3,1.5,0x423537);
        box(wx,6.45,wz,1.1,.6,1.1,0x35343a);
        box(wx,1.25,wz+1.17,1.05,2.3,.2,0x4e3121);
        const hubY=5.95,hz=wz+1.38;
        for(let k=0;k<4;k++){
          const a=k*PI/2+.62;
          box(wx+cos(a)*2.15,hubY+sin(a)*2.15,hz,4.5,.3,.1,0xffefd3,0,0,a);
          for(let j=1;j<=3;j++){
            const d=.95+j*.98;
            box(wx+cos(a)*d-sin(a)*.32,hubY+sin(a)*d+cos(a)*.32,hz,1.02,.07,.08,0x8a6a45,0,0,a);
          }
        }
        add('pole',wx,hubY,hz,.26,.5,.26,0x583524,0,PI/2,0);
      }
      // 葡萄长廊：沿东堤葡萄架的一列藤荫。
      {
        for(let z=8;z<=34;z+=4.33){
          post(78.58,z,2.62,.105,0x773724);post(81.42,z,2.62,.105,0x773724);
          box(80,2.68,z,3.35,.13,.17,wood);
        }
        for(let z=8.5;z<=34;z+=.83)box(80,2.79,z,3.5,.055,.085,trim);
        for(let i=0;i<(touch?170:320);i++){
          const z=rand(8,34),side=random()<.5?-1:1,x=80+side*rand(.3,1.62),y=2.58+rand(0,.36);
          add('petal',x,y,z,rand(.14,.34),rand(.1,.2),rand(.14,.32),i%3?0x6d8b3a:0x9aa84a,rand(0,6));
          if(i%3===0)add('petal',x-.12,y-.24,z+.1,rand(.08,.14),rand(.13,.2),rand(.08,.14),0x6c3b78);
        }
      }
      // 稻浪：四片金色稻田。
      {
        const plots=[[-100,-60,106,182],[60,100,106,182],[-100,-58,-96,-70],[58,100,-96,-70]];
        const per=touch?900:1700;
        for(const [x0,x1,z0,z1] of plots)for(let i=0;i<per;i++){
          const x=rand(x0,x1),z=rand(z0,z1);
          if(Trail.dike(x,z)<1.8||Trail.elevation(x,z,2)<-.03||hypot(x+88,z-152)<4.6)continue;
          const h=.52+random()*.4;
          add('grass',x,h*.33,z,.1,h,.065,i%3?0xd9b44b:0xc9a23a,rand(0,6),.36);
        }
      }
      // 蓝莓、葡萄采摘园：东堤内的果树。
      for(let z=-74;z<0;z+=5.2)for(let x=63;x<99;x+=5.4){
        if(Trail.dike(x,z)<2.6||nearStop(x,z,6)||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.1))continue;
        tree(x+rand(-.7,.7),z+rand(-.6,.6),rand(2.6,3.7),random()<.28?0xd77b7b:random()<.5?0xa7b34a:0xcf9b4a);
      }
      // 环湖柳树与外围林带。
      for(let n=0;n<20;n++){
        const a=(n+.5)*PI/10,D=1.24+(n%2)*.06,x=46*D*cos(a),z=138+26*D*sin(a);
        if(Trail.dike(x,z)<2.4||Trail.elevation(x,z,2)<-.04||Trail.pier2At(x,z)||
           nearStop(x,z,3.6)||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.2))continue;
        tree(x,z,rand(4.8,7.8),n%4?0xb7ab45:0xd59a35);
      }
      for(let n=0;n<(touch?90:165);n++){
        const x=rand(-113,113),z=rand(-100,192);
        if(abs(x)<57&&abs(z)<68)continue;
        if(x<-58&&z>-88&&z<96||x>58&&z>-80&&z<2||x>54&&z>104||x<-58&&z>104||z>188||z<-84)continue;
        if(Trail.dike(x,z)<2.8||Trail.elevation(x,z,2)<-.04||nearStop(x,z,5)||
           obstacles.some(o=>hypot(o.x-x,o.z-z)<3.8))continue;
        tree(x,z,rand(4.7,8.4),n%5===0?0xc99b3d:color(x));
      }
      // 湖岸芦苇、河口水草和新草地。
      for(let n=0;n<(touch?420:760);n++){
        const a=rand(0,6.283),D=rand(.87,1.02),x=46*D*cos(a),z=138+26*D*sin(a);
        if(Trail.dike(x,z)<1.5||Trail.pier2At(x,z)||Trail.elevation(x,z,2)<-.6)continue;
        const h=rand(.55,1.35);
        add('grass',x,h*.33,z,rand(.03,.06),h,rand(.03,.05),n%3?0xc7a35b:0x9f984c,rand(0,6),.42);
      }
      for(let n=0;n<(touch?240:450);n++){
        const z=rand(-100,102);if(z>-62&&z<64)continue;
        const side=random()<.5,x=side?Trail.shore(z)+rand(-1.1,.5):Trail.far(z,2)+rand(-.5,1.1);
        const h=rand(.55,1.3);
        add('grass',x,h*.33,z,rand(.03,.06),h,rand(.03,.05),n%3?0xc7a35b:0x9f984c,rand(0,6),.42);
      }
      for(let i=0;i<(touch?2000:4000);i++){
        const x=rand(-113,113),z=rand(-100,192);
        if(abs(x)<57&&abs(z)<68||Trail.dike(x,z)<1.55||Trail.elevation(x,z,2)<-.04)continue;
        if(x<-57&&z>-86&&z<94||x>58&&z>-82&&z<4||x>54&&z>104||x<-58&&z>104||z>186||z<-82)continue;
        if(i%3===0)add('petal',x,.014,z,.055,.012,.085,i%3?0xf6a02b:0xe5c34d,i);
        const h=.18+.55*random();
        add('grass',x,h*.33,z,.085,h,.055,x<0?0xc69320:0x909239,i,.36);
      }
      bench(53.4,138,-PI/2);bench(3.6,171,0);
    }
    // Soft ground shadows and flowers are decoration only. Generate them
    // after the trunk positions, never changing the walkable route on mobile.
    const shade=document.createElement('canvas');shade.width=shade.height=128;
    const ctx=shade.getContext('2d'),fade=ctx.createRadialGradient(64,64,1,64,64,63);
    fade.addColorStop(0,'#241b11ad');fade.addColorStop(1,'#25130600');
    ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
    const shadow=new T.CanvasTexture(shade);assets.push(shadow);
    for(const o of obstacles)if(o.bark)add('shade',o.x-1,(id===7?Heng.floor(o.x,o.z):0)+.013,o.z+1,6.6,8,1,0xffffff,0,-PI/2);
    for(const [v,tint,w,a] of crowns){
      add('spray',v.x,v.y,v.z,w,w*.81,1,tint,a,-.42);
      add('spray',v.x,v.y-.37,v.z,w,w*.77,1,tint,a+1.6,.69);
      if(!touch)add('spray',v.x,v.y-.56,v.z,w,w,1,tint,a,-1.48);
    }
    for(let i=0;i<(touch?3100:6200);i++){
      const x=rand(lake?-73:id===7?-127:-58,lake?73:id===7?127:58),z=lake?rand(-1,80):id===7?rand(-177,147):rand(-68,68);
      if(id===7){
        // The widened river, the 总干渠 and the lake are excluded by dry().
        if(Heng.road(x,z)>1.65&&Heng.dry(x,z,.85))
          add('grass',x,Heng.floor(x,z)+.12,z,.075,rand(.23,.61),.064,0x8c983d,i,.3);
      }else if(lake){
        if(abs(x)<17&&z<20)continue;
        const flower=x>31&&x<55&&z>29&&z<49;
        if(flower&&Trail.parkPath(x,z)>1.55){
          const h=rand(.16,.63);add('pad',x,h*.49,z,.014,h,.014,0x797519);
          add('petal',x,h,z,.095,.047,.095,i%2?0xffb845:0xffeed4);
        }else add('petal',x,.014,z,.05,.012,.094,i%3?0xfdb017:0xbb490b,i);
      }else{
        if(abs(x)<24&&abs(z)<34||Trail.dike(x,z)<1.47||Trail.elevation(x,z,id)<-.04)continue;
        const h=.18+.58*random();
        add('grass',x,h*.33,z,.09,h,.057,x<0?0xc69320:0x909239,i,.36);
        if(x< -27&&z> -22&&z<22)add('petal',x,h*.79,z,.086,.066,.077,i%3?0xf78777:0xfff1be);
      }
    }
    // A pocket of late flowers between the two paths, clear of the trail.
    if(lake)for(let j=0;j<(touch?740:1350);j++){
      const x=rand(31,55),z=rand(30,49);
      if(Trail.parkPath(x,z)<1.42)continue;
      const ang=rand(0,6.28),h=rand(.22,.7);
      add('grass',x,h*.34,z,.071,h*.7,.04,0x878327,ang,.36);
      if(j%4)continue;
      add('pad',x,h*.5,z,.009,h,.009,0x6e7419);
      const c=j%12?0xffb916:0xfff1d0;
      for(let i=0;i<6;i++)add('petal',x+.053*cos(i*1.047),h,z+.053*sin(i*1.047),.072,.019,.038,c,-i*1.047);
      add('petal',x,h+.02,z,.045,.035,.045,0x713018);
    }
    const basic=new T.MeshLambertMaterial(),leaf=new T.MeshLambertMaterial({map:leaves,alphaTest:.39,side:T.DoubleSide}),
      shadowMat=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false});
    const kinds={beam:new T.BoxGeometry(),pole:new T.CylinderGeometry(.82,1,1,id===7&&touch?6:9),
      spray:new T.PlaneGeometry(),shade:new T.PlaneGeometry(),pad:new T.CylinderGeometry(1,1,1,9),
      petal:new T.IcosahedronGeometry(1),grass:new T.ConeGeometry(1,1,4)};
    const cells=[];
    for(const [kind,list] of Object.entries(batches)){
      const solid=kind==='beam'||kind==='pole',groups=new Map();
      // At the canal bridge entire trees are seen in silhouette. Batch
      // their leaves like the trunks and let the same frustum cull both.
      const canopy=id===7&&kind==='spray';
      // Poles cost three times as many triangles as beams. Use coarser
      // cells for beams to limit draw calls, even across the entire dam.
      const span=kind==='beam'?92:46;
      for(const item of list){
        const m=item[0].elements;
        const k=solid||canopy?Math.round(m[12]/span)+65536*Math.round(m[14]/span):
          Math.floor(m[12]/32)+10*Math.floor(m[14]/32);
        if(!groups.has(k))groups.set(k,[]);
        groups.get(k).push(item);
      }
      for(const items of groups.values()){
        const mesh=new T.InstancedMesh(kinds[kind],kind==='spray'?leaf:kind==='shade'?shadowMat:basic,items.length);
        items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
        mesh.receiveShadow=kind!=='shade';
        if(solid){
          // Enclose the full transformed beams, including ends crossing a
          // cell boundary. Never distance-hide a blocker or shadow caster.
          mesh.computeBoundingBox();mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere());
          mesh.castShadow=true;occluders.push(mesh);
        }
        else if(canopy)mesh.castShadow=true; // cached once on map entry
        else{mesh.computeBoundingSphere();cells.push(mesh)}
        scene.add(mesh);
      }
    }
    const W=Trail.water;
    const lakeLife=(lake||id===2)?ecology(lake?{
      seed:68421,lake:Trail.lake3,pads:56,padK:.6,padSpread:.27,
      schools:[
        [0,140,14,11,['#e88122','#f0c14b','#b74a19','#8e2f16'],.28,.48],
        [-16,134,10,7,['#e88122','#f0c14b','#b74a19'],.24,.4],
        [16,148,10,7,['#c9d5d2','#8ea3a3','#5e7777'],.22,.36],
        [-12,150,8,6,['#e88122','#f0c14b','#d97c2d'],.26,.42],
        [24,134,8,5,['#c9d5d2','#8ea3a3','#e88122'],.22,.36],
        [-24,145,8,5,['#e88122','#d97c2d','#5e7777'],.22,.36]
      ],
      fishers:[[0,[8,1.45,131.5],[9.4,W,133.4],13,0,true],[6,[-11,.08,124.3],[-12.3,W,125.8],17,5,false]]
    }:{
      seed:31977,lake:Trail.lake2,pads:56,padK:.6,padSpread:.27,
      schools:[
        [0,140,14,11,['#e88122','#f0c14b','#b74a19','#8e2f16'],.28,.48],
        [-18,133,10,7,['#e88122','#f0c14b','#b74a19'],.24,.4],
        [16,146,10,7,['#c9d5d2','#8ea3a3','#5e7777'],.22,.36],
        [-12,150,8,6,['#e88122','#f0c14b','#d97c2d'],.26,.42],
        [27,136,8,5,['#c9d5d2','#8ea3a3','#e88122'],.22,.36],
        [-28,143,8,5,['#e88122','#d97c2d','#5e7777'],.22,.36]
      ],
      fishers:[[0,[8.57,1.5,119.93],[9.9,W,121.7],13,0,true],[6,[-16,.08,120],[-17.2,W,121.4],17,5,false]]
    }):null;
    return {tick(camera,time,reduce){
      const reach=id===7?touch?93:168:touch?44:61;
      for(const m of cells)m.visible=m.boundingSphere.center.distanceTo(camera.position)<reach+m.boundingSphere.radius;
      if(lakeLife)lakeLife.update(reduce?0:time||0,camera);
    },dispose(){assets.forEach(t=>t.dispose())},lakeLife};
  }
  return {build,ground};
})();
