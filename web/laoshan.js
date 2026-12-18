// Chaohu. This game island has a continuous coast, two landings
// and a walkable spine. World units are metres, the waterline is zero.
const Laoshan=(()=>{
  const T=THREE,V=T.Vector3,{PI,cos,sin,abs,max,min,sqrt,hypot}=Math;
  const resources=['mountsky','shushan-detail','bough','moss-small'];
  const mix=(a,b,k)=>a+(b-a)*k;
  const fade=t=>(t=min(1,max(0,t)),t*t*(3-2*t));
  // Boat, camera and architecture all stay in metres. The shoreline is a
  // polar curve used by both the walkable mesh and the navigation chart.
  const radii=[105,84];
  const edge=a=>1+.038*sin(5*a+.8)+.021*cos(9*a-.7)+.013*sin(14*a+.3);
  function rim(a){
    return 1+(edge(a)-1)*fade((abs(cos(a))-.055)/.31);
  }
  function islandPoint(a,offset=0){
    const r=rim(a);
    return [(radii[0]*r+offset)*cos(a),(radii[1]*r+offset)*sin(a)];
  }
  function radius(x,z){
    const dx=x/radii[0],dz=z/radii[1];
    return hypot(dx,dz)/rim(Math.atan2(dz,dx));
  }
  function coast(x){
    return 203.85+fade((abs(x)-22)/34)*(5.2*sin(.078*x)+2.5*cos(.142*x)-.84*sin(.28*x));
  }
  function path(x,z){
    if(z>144)return min(abs(x),abs(abs(x)-88),abs(z-coast(x)-4.5),abs(z-225),abs(z-259-5*cos(x*.041)));
    const r=radius(x,z);
    return min(abs(x),abs(z+4),abs(r-.754)*84,abs(r-.92)*84,abs(z-69)+max(0,abs(x)-41));
  }
  function bed(x,z){
    if(z>144){
      const shore=coast(x),d=z-shore;
      const bank=max(-5,min(1.1,d*.95));
      const foot=fade((z-214)/12);
      const hills=fade((z-226)/44)*(17.5+2.7*sin(x*.092)+2.1*sin(.11*z-.057*x)+cos(.23*z+.154*x));
      const bluff=fade((z-274)/33)*(8+4*cos(x*.085))+fade((abs(x)-118)/40)*fade((d-4)/16)*11;
      return bank+fade((d-6)/9)*(.92+.55*cos(.086*x)+.36*cos(.29*z))+
        foot*(.55*sin(.18*x+.08*z)+.66*cos(.118*x-.15*z))+hills+bluff;
    }
    const r=radius(x,z);
    let y=25.9*fade((1-r)*1.1)+max(-5,min(1.1,(1-r)*22));
    y+=fade((1-r)*7)*fade(abs(x)/20)*
      (1.82*sin(.082*x+.09*z)+1.61*cos(.104*z)+.74*cos(.155*x-.076*z));
    y=mix(y,27,fade((12-hypot(x+3,z+5))/6));
    if(z>68)y=mix(y,1.1,fade((z-69)/10)*(1-fade((z-81)/3))*(1-fade((abs(x)-2.85)/8)));
    return y;
  }
  const board=(x,z)=>abs(x)<=1.5&&(z>=79&&z<=94||z>=193&&z<=206);
  const floor=(x,z)=>board(x,z)?1.1:bed(x,z);
  function walkable(x,z){
    if(board(x,z)&&abs(x)<1.37&&z<=205.99&&(z<93.85||z>193.15))return true;
    return z>144?z>coast(x)+.45&&z<=294&&abs(x)<130:radius(x,z)<.985&&bed(x,z)>.16;
  }
  // The first perches are framed by the departure pier. Further out there
  // are landing groups on both banks and along the route around the island.
  const posts=[[-4.65,1.05,190.05],[8.5,1.1,186],[-3.5,.78,170],[9,1.08,157],
    [-6,1.03,148],[12,.73,138],[-8,1.1,125],[9,.78,113],[-5,.83,98],[11,.74,91]];
  const low=[[-3.2,1.31,186.7],[9.45,1.35,194.3],[-6,.79,198.7],[8.9,.8,95.2],
    [4.8,1.43,86],[-7.6,.78,85.8],[-11,1.12,88.7]];
  const ducks=[[-5,0,191.1],[-2.65,0,187.8],[7.7,0,191.4],[7.8,0,178.5],
    [-4.45,0,177],[-7.73,0,164.2],[-4.42,0,155.1],[10,0,160],[-9.36,0,123],
    [11.38,0,121.5],[8,0,109],[10,0,99],[-5,0,93],[-8,0,105],[9,0,141]];
  const flats=[[-8.25,.03,195.2],[-12.2,.03,198.15],[13.2,.03,194.45],[-10,.03,89.8],
    [-15,.03,87.7],[10.3,.03,90.2],[15.6,.03,88.4]];
  for(let j=0;j<24;j++){
    const a=(j+.36)*PI/12;
    if(abs(a-PI/2)<.18)continue;
    for(const [group,angle,d,h] of [[posts,a,8.4,.83+.3*cos(j)],[low,a-.06,2.35,.76+.22*sin(j)],[ducks,a+.055,11.1,0],[flats,a+.027,4.7,.03]]){
      const [x,z]=islandPoint(angle,d);
      group.push([x,h,z]);
    }
  }
  for(let x=-121;x<=121;x+=22){
    if(abs(x)<18)continue;
    posts.push([x,.95,coast(x)-8.5]);
    low.push([x-5,1.22,coast(x-5)-2.9]);
    ducks.push([x+4,0,coast(x+4)-6.9],[x-7,0,coast(x-7)-10.2]);
    flats.push([x+7,.03,coast(x+7)-3.1]);
  }
  const branches=[[1.83,72,1.97],[-2.44,61,2.6],[2.02,48,1.96],[-2.2,33,2.5],
    [2.45,20,1.83],[-2.12,11,2.04],[2.5,-5,2.2],[-2.2,-21,2.4],[2.25,-34,2.15],
    [-2,-48,1.95],[2.4,-63,2.3],[-2,-74.2,2.32],
    [-3.8,207.5,2.34],[3.5,208.4,1.92],[2.55,219,2.1],[-2.41,232,1.89],
    [2.35,247,2.4],[-2.11,256,2.7],[2.4,273,1.96],[-2.28,285,2.42]];
  for(let j=0;j<18;j++){
    const [x,z]=islandPoint((j+.2)*PI/9,-19);
    if(abs(x)>7)branches.push([x,z,1.91+.44*(1+sin(j))]);
  }
  for(const s of [-1,1]){
    for(const d of [16,36,55,69,86,96])branches.push([s*d,-1.45,2.25]);
    for(const d of [28,52,72,97,115]){
      const x=s*d;
      branches.push([x,coast(x)+8,2.1],[x,222.5,1.94],[x,261+5*cos(x*.041),2.46]);
    }
    for(const z of [234,244,269,282])branches.push([85.6*s,z,2.31]);
    for(const d of [25,49,69,107])branches.push([d*s,281,2.2],[(d+6)*s,275,2.56]);
    for(const z of [-39,38])branches.push([28*s,z,2.45],[43*s,z+5,2.08],[54*s,z-12,2.4]);
  }
  const trees=branches.map(([x,z,h])=>[x,bed(x,z)+h,z]);
  const all=[...posts,...low,...trees];
  function spots(id){
    if(id===7||id===8)return ducks;
    if(id===6||id===15||id===26||id===29)return posts;
    if([16,17,24,25].includes(id))return flats;
    if(id<=2||id===9)return low;
    return trees;
  }

  function create(scene,images){
    let seed=76453;
    const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const mobile=matchMedia('(pointer:coarse)').matches;
    const obstacles=[],occluders=[],maps=[];
    function texture(source){
      const t=new T.Texture(source);maps.push(t);t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=mobile?2:4;t.needsUpdate=true;return t;
    }
    function canvas(w,h){
      const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
    }
    function swatch(x,y){
      const detail=images['shushan-detail'],n=detail.width/2,g=canvas(n-6,n-6);
      g.drawImage(detail,-n*x-3,-n*y-3);return texture(g.canvas);
    }
    const rock=swatch(1,0),oak=swatch(0,0),soil=swatch(1,1),leaf=texture(images.bough);
    const sun=new T.DirectionalLight(0xffddb0,3.08);
    sun.position.set(151,167,-175);sun.target.position.set(0,0,99);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1024:2048);
    Object.assign(sun.shadow.camera,{left:-216,right:216,top:136,bottom:-136,near:18,far:625});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00017;sun.shadow.normalBias=.025;
    scene.add(sun,sun.target,new T.HemisphereLight(0xf0f6ff,0xb39571,1.99));
    scene.fog=new T.FogExp2(0xe5ccb3,.00345);

    // Keep the sky and distant hills at infinity. Only the upper, clouded
    // portion of the panorama is used. The coast below comes from this map.
    const sky=new T.Mesh(new T.SphereGeometry(120,36,18),new T.ShaderMaterial({
      uniforms:{pan:{value:texture(images.mountsky)}},
      side:T.BackSide,depthWrite:false,
      vertexShader:`
        varying vec3 ray;
        void main(){
          ray=position;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position.z=gl_Position.w;
        }
      `,
      fragmentShader:`
        varying vec3 ray;
        uniform sampler2D pan;
        void main(){
          vec3 d=normalize(ray),sun=normalize(vec3(.47,.25,-.85));
          float angle=atan(d.x,-d.z),elevation=asin(d.y);
          float h=elevation+cameraPosition.y*.00096;
          float a=length(d-sun);
          vec2 uv=vec2(.864+.19*sin(angle),clamp(.60+.73*elevation,.6,.998));
          vec3 c=texture2D(pan,uv).rgb;
          c=mix(c,vec3(.15,.34,.53),smoothstep(.13,.7,elevation)*.88);
          c=mix(c,vec3(.98,.74,.50),.66*(1.-smoothstep(-.05,.18,elevation)));
          c+=vec3(.31,.108,.014)*exp(-2.6*a);
          c+=vec3(1.23,.58,.31)*exp(-13.*a)+vec3(1.9,1.8,1.6)*(1.-smoothstep(.012,.014,a));
          // The highest possible crest including its soft edge is .0875.
          if(h<.088){
            vec3 glow=vec3(.3,.13,.03)*exp(-3.*a);
            for(int i=0;i<4;++i){
              float j=float(i);
              float s=angle+j*1.91;
              float crest=.056-j*.015+.013*sin(s*8.)+.008*cos(s*17.)+
                .005*sin(s*29.)+.003*sin(s*46.)+.0015*sin(s*108.);
              vec3 tint=mix(vec3(.62,.52,.47),vec3(.13,.22,.25),j/3.);
              c=mix(c,tint+glow,.82*(1.-smoothstep(crest-.002,crest+.001,h)));
            }
          }
          c=mix(c,vec3(.56,.58,.54),.67*(1.-smoothstep(-.02,.07,h)));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }
      `
    }));
    // Draw at the far plane after land and the opaque lake surface.
    sky.frustumCulled=false;sky.renderOrder=3;scene.add(sky);

    // Static meshes are batched by material instead of uploading a draw for
    // each plank, roof tile or twig. Keep aiming raycasts off the decoration.
    function geometry(b){
      const g=new T.BufferGeometry();
      for(const [name,values] of [['position',b.p],['normal',b.n],['uv',b.u],['color',b.c]])
        if(values?.length)g.setAttribute(name,new T.Float32BufferAttribute(values,name==='uv'?2:3));
      g.setIndex(b.i);if(!b.n?.length)g.computeVertexNormals();
      g.computeBoundingSphere();
      return g;
    }
    const batches=[];
    function batch(map,block=false,cast=true,light=0){
      const b={p:[],n:[],c:[],u:[],i:[],map,block,cast,light};batches.push(b);return b;
    }
    const solids=batch(null,true),trim=batch(),glow=batch(null,false,false,0x653010);
    const stones=batch(rock,true),wood=batch(oak,true),stems=batch(oak),plaster=batch(null,true);
    const up=new V(0,1,0),tmp=new V(),rgb=new T.Color(),dummy=new T.Object3D();
    const cube=new T.BoxGeometry(),cone=new T.CylinderGeometry(.61,1,1,6,1,true);
    const tube=new T.CylinderGeometry(1,1,1,5,1,true);
    const cyl=new T.CylinderGeometry(1,1,1,7),leafcard=new T.PlaneGeometry(1,1);
    const stone=new T.DodecahedronGeometry(.5,0);
    // A single sphere around both shores is always visible. Split only the
    // two heavy batches on mobile. Keep the central island steps together.
    if(mobile){
      trim.regions=[trim,batch(),batch(),batch()];
      stones.regions=[stones,batch(rock,true),batch(rock,true)];
    }
    function stamp(b,g,tint,k=1){
      if(b.regions){
        const {x,z}=dummy.position;
        b=b.regions[z>143?(x<0?1:2):b===trim&&x>0?3:0];
      }
      const {position:p,normal:n,uv}=g.attributes,base=b.p.length/3;
      rgb.set(tint).multiplyScalar(k);
      dummy.updateMatrix();
      for(let j=0;j<p.count;j++){
        tmp.fromBufferAttribute(p,j).applyMatrix4(dummy.matrix);
        b.p.push(tmp.x,tmp.y,tmp.z);
        tmp.fromBufferAttribute(n,j).divide(dummy.scale).normalize().applyQuaternion(dummy.quaternion);
        b.n.push(tmp.x,tmp.y,tmp.z);
        b.c.push(rgb.r,rgb.g,rgb.b);
        if(b.map)b.u.push(uv.getX(j),uv.getY(j));
      }
      if(g.index)for(const i of g.index.array)b.i.push(base+i);
      else for(let i=0;i<p.count;i++)b.i.push(base+i);
    }
    function put(b,g,x,y,z,w,h,d,tint,angle=0,k=1,pitch=0){
      dummy.position.set(x,y,z);dummy.rotation.set(pitch,angle,0,'YXZ');dummy.scale.set(w,h,d);
      stamp(b,g,tint,k);
    }
    const box=(b,...args)=>put(b,cube,...args);
    function bar(b,a,c,r,tint,taper=false){
      const v=new V(...a),w=new V(...c);
      dummy.position.lerpVectors(v,w,.5);
      dummy.scale.set(r,v.distanceTo(w),r);
      dummy.quaternion.setFromUnitVectors(up,w.sub(v).normalize());
      stamp(b,taper?cone:tube,tint);
    }
    function install(g,m,cast=true,block=true){
      const mesh=new T.Mesh(g,m);
      mesh.castShadow=cast;mesh.receiveShadow=true;
      if(block)occluders.push(mesh);
      scene.add(mesh);
      return mesh;
    }
    // Moss, mineral shore, stone paths and a small switchback ring trail.
    const groundMap=texture(images['moss-small']);
    // A skirt of wooded ridges continues beyond the two walking boundaries.
    // Only the region outside the navigable strip is lifted past bed(x,z).
    function relief(x,z){
      if(z<180)return bed(x,z);
      const wall=max(fade((abs(x)-133)/39)*fade((z-coast(x))/34),fade((z-295)/24));
      return bed(x,z)+wall*(26+6*cos(.105*x+.12*z)+5*sin(.193*z-.065*x));
    }
    function terrain(x0,z0,nx,nz,dx,dz){
      const b={p:[],u:[],c:[],i:[]},stride=nx+1;
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
        const x=x0+dx*i,z=z0+dz*j,idx=j*stride+i;
        const recess=z<79&&z>=-71?.075*(1-fade((abs(x)-.62)/.68)):0;
        const y=relief(x,z)-recess;
        const p=path(x,z);
        const trail=max(fade((2.45-p-.19*random())/1.36),fade((5.3-hypot(x+3,z+5))/1.44));
        const meadow=fade((1.99-y)/1.35)*(1-trail);
        const tone=.68+random()*.22+.12*cos(.58*x+.68*z)+.09*sin(.17*x-.22*z);
        b.p.push(x,y,z);b.u.push(x*.28,z*.28);b.c.push(trail,meadow,tone);
        if(i<nx&&j<nz)b.i.push(idx,idx+stride,idx+1,idx+1,idx+stride,idx+stride+1);
      }
      const m=new T.MeshLambertMaterial({vertexColors:true,map:groundMap});
      m.onBeforeCompile=shader=>{
        shader.uniforms.earth={value:soil};shader.uniforms.basalt={value:rock};
        shader.fragmentShader='uniform sampler2D earth,basalt;\n'+shader.fragmentShader
          .replace('#include <map_fragment>',`
            vec3 base=texture2D(map,vMapUv).rgb*vec3(.65,1.08,.54);
            vec3 grit=texture2D(basalt,vMapUv*1.43).rgb*vec3(1.72,1.54,1.33);
            vec3 path=texture2D(earth,vMapUv*1.7).rgb*vec3(1.71,1.56,1.46);
            diffuseColor.rgb=vColor.b*mix(mix(base,grit,vColor.g),path,vColor.r);
          `).replace('#include <color_fragment>','');
      };
      install(geometry(b),m,false);
    }
    terrain(-118,-98,118,98,2,2);
    terrain(-182,185,182,70,2,2);
    // Trace the *actual* island margin including coves. Keep the pier
    // approaches exposed from both the lake and the long lens.
    const boulder=new T.IcosahedronGeometry(.5,0);
    for(let i=0;i<678;i++){
      const [x,z]=i<444?islandPoint(2*PI*i/444):[i-561,coast(i-561)];
      if(abs(x)<4&&z>0)continue;
      const d=.86+random()**2*3.34;
      put(stones,boulder,x,bed(x,z)-.25,z,d*1.31,d*.61,d,0xdfd5cc,random()*3,.77+random()*.43,.3*random());
    }
    // Path stones on the central climb follow the smooth collision height.
    // The lip of each tread projects slightly past the one below.
    for(let j=0;j<333;j++){
      const z=78.75-j*.45,h=max(bed(0,z+.22),bed(0,z-.22))+.082;
      box(stones,0,h-.245,z,2.24,.49,.443,0xfff7ed,0,2.62+random()*.62);
    }
    // Waterbird resting points, small shell beds and clusters of reeds.
    for(const [x,y,z] of posts){
      const r=.115+.058*random();
      put(wood,cyl,x,(y-1)/2,z,r,y+1,r,0x977663);
      put(trim,cyl,x,y-.007,z,r*.99,.013,r*.99,0xad9676);
      for(const h of [.125,.165,.205])put(trim,cyl,x,y-h,z,r+.015,.035,r+.015,0xb69c6a);
    }
    for(const [x,y,z] of low){
      const side=Math.sign(x),arm=[x+side*.93,y-.36,z-.12];
      bar(wood,[x+side*1.35,-.52,z-.08],arm,.124,0xc3a892,true);
      bar(wood,arm,[x,y-.039,z],.066,0xc8b5a7,true);
      bar(wood,[x,y-.039,z],[x-side*.41,y-.022,z-.06],.04,0xd6c6bb,true);
      bar(stems,arm,[arm[0]+side*.08,y+.48,z-.33],.044,0xd5baa1,true);
      put(stones,stone,x+side*1.4,-.08,z,1.35,.85,.97,0xf5e0cb);
    }
    for(const [x,y,z] of flats){
      put(stones,cyl,x,-.132,z,1.25,.32,.62,0xffe0bb,random());
      for(let i=0;i<5;i++)put(stones,stone,x+1.44*(random()-.5),0,z+.71+random()*.5,
        .65,.2+.48*random(),.65,0xffebc4,random());
    }

    const grain=canvas(512,128);
    grain.fillStyle='#bd9167';grain.fillRect(0,0,512,128);
    for(let i=0;i<380;i++){
      grain.strokeStyle=i%2?'#401b0b32':'#ffdfa72e';grain.lineWidth=.5+random()*1.3;
      const y=random()*128;grain.beginPath();
      for(let x=0;x<=522;x+=12)grain.lineTo(x,y+sin(x*.02+y)*1.47+random());
      grain.stroke();
    }
    for(let i=0;i<3800;i++){
      grain.fillStyle=i%2?'#f5e7c537':'#28171641';grain.fillRect(random()*512,random()*128,random()*18,random()*1.3);
    }
    const timber=batch(texture(grain.canvas),true);
    function plaque(text,sub,x,y,z,angle,w,h){
      const g=canvas(768,288),c=cos(angle),s=sin(angle);
      g.drawImage(grain.canvas,0,0,768,288);
      g.fillStyle='#123b3beb';g.fillRect(0,0,768,288);
      g.lineWidth=4;g.strokeStyle='#e7c988';g.strokeRect(10,10,748,268);
      g.fillStyle='#ffeac1';g.textAlign='center';g.textBaseline='middle';
      g.font='bold 121px "Songti SC","SimSun","Noto Serif CJK SC",serif';
      g.fillText(text,384,110,694);
      g.font='600 34px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillStyle='#efcb8c';g.fillText(sub,384,219,710);
      const m=texture(g.canvas);
      box(timber,x,y,z,w+.066,h+.06,.098,0x826557,angle);
      const label=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map:m,emissiveMap:m,emissive:0x979797}));
      label.rotation.y=angle;label.position.set(x+s*.051,y,z+c*.051);scene.add(label);
      bar(wood,[x-s*.08,bed(x,z)<0?.04:bed(x,z)-.5,z-c*.08],[x-s*.08,y+h*.33,z-c*.08],.068,0xb49374);
      obstacles.push({x,z,r:.094});
    }
    function lantern(x,y,z){
      put(glow,boulder,x,y,z,.334,.438,.334,0xd33b1a);
      for(const sign of [-1,1])put(trim,cyl,x,y+sign*.18,z,.086,.065,.086,0xb16921);
      put(glow,cyl,x,y-.29,z,.026,.19,.026,0xd34314);
    }
    function jetty(start,end){
      const length=end-start,count=Math.round(length/.24);
      box(solids,0,.955,(start+end)*.5,2.97,.12,length,0x4d3629);
      for(let i=0;i<count;i++){
        const z=start+(i+.5)*length/count;
        box(timber,0,1.063,z,3,.074,length/count-.006,0xf0deb9,0,.69+.45*random());
        for(const x of [-1.24,1.24])box(trim,x,1.10,z,.029,.004,.029,0x5a4a40);
      }
      for(let side of [-1,1]){
        const x=side*1.415;
        box(timber,x,.87,(start+end)/2,.136,.24,length,0xa99681);
        for(let j=0;j<=6;j++){
          const z=start+.136+j*(length-.272)/6;
          put(wood,cyl,x,.262,z,.092,2.02,.092,0xb28d69);
          if(side===1&&((z>=193&&z<=200)||(z>=87&&z<=94)))continue;
          put(wood,cyl,x,1.64,z,.091,.842,.091,0xbeb4a9);
          put(trim,cyl,x,2.061,z,.103,.071,.103,0x5f4932);
          put(trim,cyl,x,2.10,z,.081,.019,.081,0xc6a257);
          for(let i=-2;i<=2;i++)put(trim,cyl,x,1.84+i*.034,z,.103,.032,.103,0xd2b578);
          if(j===6||side>0&&z>83&&z<94)continue;
          let prev=[x,1.843,z];
          for(let k=1;k<=8;k++){
            const point=[x,1.843-.22*sin(PI*k/8),z+(length-.272)*k/48];
            bar(trim,prev,point,.023,0xb9a370);prev=point;
          }
          if(j===2||j===5){
            const hoop=new T.TorusGeometry(.315,.071,7,26);
            put(trim,hoop,x-.084*side,1.556,z,1,1,1,0xe95121,PI/2+.26*side);hoop.dispose();
            for(let i=0;i<4;i++){
              const ribbon=new T.TorusGeometry(.315,.073,6,3,.328);ribbon.rotateZ(.58+i*PI*.5);
              put(trim,ribbon,x-.084*side,1.556,z,1,1,1,0xfff4c8,PI/2+.26*side);ribbon.dispose();
            }
          }
        }
      }
    }
    jetty(193,206);jetty(79,94);
    plaque('中 庙 码 头','巢 湖    /    Z H O N G M I A O',-1.485,3.04,196.1,.46,1.15,.451);
    plaque('姥 山 岛','巢 湖    /    L A O S H A N',-1.45,2.90,87.96,.41,1.27,.49);
    plaque('文 峰 塔','沿石径登高    /    ↑',-2.35,bed(-2.35,76)+1.45,76,.24,1.28,.49);

    // A small tiled village, and the seven octagonal stages of Wenfeng.
    // Window recesses and weathered bricks repeat once per face.
    const facade=canvas(384,512);
    facade.fillStyle='#8d857d';facade.fillRect(0,0,384,512);
    for(let i=0;i<32;i++)for(let j=0;j<11;j++){
      const shade=167+Math.round(random()*63);
      facade.fillStyle='rgb('+shade+','+(shade-4)+','+(shade-12)+')';
      facade.fillRect(j*39-(i%2)*19,i*16,38,15);
    }
    for(let i=0;i<3600;i++){
      facade.fillStyle=i%2?'#ffeed737':'#543c3238';facade.fillRect(random()*384,random()*512,random()*5,random()*5);
    }
    for(const [r,col] of [[83,'#8d806c'],[77,'#eee3ca'],[67,'#594132'],[58,'#201f1c']]){
      facade.fillStyle=col;facade.beginPath();facade.arc(192,274,r,PI,2*PI);
      facade.lineTo(192+r,430);facade.lineTo(192-r,430);facade.fill();
    }
    facade.fillStyle='#8e3c27';
    for(let i=-2;i<=2;i++)facade.fillRect(188+i*23,219+i*i*6,6,214-i*i*6);
    for(let y=271;y<=430;y+=36)facade.fillRect(133,y,118,6);
    facade.fillStyle='#d0c3a7';facade.fillRect(85,430,214,20);
    facade.fillStyle='#665f52';facade.fillRect(85,450,214,6);
    facade.fillStyle='#918377';facade.fillRect(127,105,130,56);
    facade.fillStyle='#d9cdb5';facade.fillRect(131,109,122,48);
    facade.fillStyle='#5f5441';facade.font='bold 34px "Songti SC",serif';facade.textAlign='center';
    facade.fillText('文峰塔',192,146);
    const masonry=texture(facade.canvas);masonry.wrapS=T.RepeatWrapping;masonry.repeat.set(8,1);
    const wall=batch(masonry,true),oct=new T.CylinderGeometry(1,1,1,8,1,true,PI/8);
    const ring=new T.CylinderGeometry(1,1,1,8,1,false,PI/8);
    const verdigris=0x4b5c59,cream=0xe0d7bf;
    function roof(x,y,z,r,high,top,n,shade,details=false){
      // Shaped corner ridges curl upwards to the copper bells.
      const corner=(i,d,h)=>{
        const a=2*PI*(i+.5)/n;
        return new V(x+d*sin(a),y+h,z+d*cos(a));
      };
      for(let i=0;i<n;i++){
        const a=corner(i,r,0),b=corner(i+1,r,0);
        const c=corner(i,top,high),d=corner(i+1,top,high);
        const pieces=details?6:4;
        let last,base;
        for(let j=0;j<=pieces;j++){
          const k=j/pieces,lift=.135*r*Math.pow(abs(k*2-1),3.4);
          const bot=a.clone().lerp(b,k);bot.y+=lift;
          const apex=c.clone().lerp(d,k);
          if(last){
            const p=new T.BufferGeometry();
            p.setAttribute('position',new T.Float32BufferAttribute([...last,...bot,...apex,...base],3));
            p.setIndex([0,1,2,0,2,3]);p.computeVertexNormals();
            put(solids,p,0,0,0,1,1,1,shade,0,.86+.23*random());p.dispose();
            if(r<3.1)bar(trim,[...last],[...bot],.043,0x636156);
          }
          if(j===0){
            bar(trim,[...bot],[...apex],.074,0x656559);
            const tip=bot.clone().lerp(apex,-.14);tip.y+=r*.157;
            bar(trim,[...bot],[...tip],.056,0x4d504a,true);
            if(details){
              put(trim,cyl,bot.x,bot.y-.12,bot.z,.014,.24,.014,0x54442e);
              put(glow,cone,bot.x,bot.y-.277,bot.z,.073,.103,.073,0xad772a);
            }
          }
          last=bot;base=apex;
        }
      }
    }
    for(let j=0;j<3;j++)put(stones,ring,-3,27.08+.157*j,-5,2.85-.18*j,.16,2.85-.18*j,0xffffff,0,2);
    obstacles.push({x:-3,z:-5,r:2.47});
    let top=27.48;
    for(let j=0;j<7;j++){
      const r=2.15-j*.134,h=2.622-j*.073;
      put(wall,oct,-3,top+h*.46,-5,r,h*.93,r,0xf6eee5,0,1.17);
      put(trim,ring,-3,top+.072,-5,r+.08,.144,r+.08,0xbab09a);
      put(trim,ring,-3,top+h-.425,-5,r+.13,.178,r+.13,0x746b5d);
      put(trim,ring,-3,top+h-.313,-5,r+.258,.125,r+.258,cream);
      roof(-3,top+h-.361,-5,r+.594,j===6?1.02:.394,j===6?.135:r-.185,8,verdigris,true);
      top+=h;
    }
    put(trim,cone,-3,top+1.12,-5,.12,1.45,.12,0x594224);
    for(let j=0;j<5;j++)put(glow,stone,-3,top+.66+j*.213,-5,.47-.063*j,.22,.47-.063*j,0xba8949);
    // A rectangular village roof has two sloped planes and raised clay ribs.
    function house(x,z,w,d,h,temple=false){
      const y=bed(x,z)-.05;
      const tint=temple?0xb33c21:0xf1e7cd;
      box(plaster,x,y+h/2-.62,z,w,h+1.24,d,tint);
      box(stones,x,y-1.75,z,w+.23,4.06,d+.26,0xe2caa9);
      box(trim,x,y+.21,z,w+.35,.21,d+.39,0xab9e83);
      box(trim,x,y+h*.86,z,w+.14,.14,d+.16,0x5d3525);
      box(trim,x,y+h-.05,z,w+.25,.24,d+.24,0x4e3525);
      const span=d*.5+.49,rise=1.19,slant=hypot(span,rise);
      for(const side of [-1,1]){
        const sz=z+side*(d*.5+.016);
        box(solids,x,y+h+rise*.5,z+side*span*.5,w+1,.21,slant,0x434347,0,1.02,side*Math.atan2(rise,span));
        for(let i=0;i<=12;i++){
          const sx=x+(i/12-.5)*(w+1);
          bar(trim,[sx,y+h+rise+.11,z],[sx,y+h+.11,z+side*span],.057,0x55565a);
        }
        for(const u of [-.32,0,.32]){
          const sx=x+u*w,door=u===0;
          box(trim,sx,y+h*(door?.463:.531),sz,w*.19,h*(door?.758:.57),.08,0x663d2b);
          box(trim,sx,y+h*(door?.454:.53),sz+side*.06,w*.15,h*(door?.706:.475),.035,0x282524);
          for(let i=0;i<4;i++)box(trim,sx,y+h*(.305+i*.15),sz+side*.097,w*.191,.052,.045,0x744332);
          if(door) {
            box(trim,x,y+h*.843,sz+side*.21,w*.273,.153,.66,0x3c4444,0,1,side*.26);
            box(trim,x,y+h*.201,sz+side*.1,w*.151,h*.235,.044,0x814331);
            for(let k=-1;k<=1;k+=2)lantern(x+k*w*.159,y+h*.67,sz+side*.27);
          }
          for(let i=-2;i<=2;i++)box(trim,sx+i*.026*w,y+h*.53,sz+side*.09,.031,h*.54,.064,0x92513b);
        }
        for(let s of [-1,1]){
          const sx=x+s*w*.462;
          put(trim,cyl,sx,y+h*.48,sz+side*.16,.109,h*1.04,.109,0x952e1b);
          lantern(sx*.98,y+h-.33,sz+side*.448);
        }
        // Dark profile edges make the tiled gables visible from the lake.
        box(trim,x+side*w*.5,y+h*.48,z,.15,h*1.05,d+.14,0xd8cdbc);
        for(let i=0;i<3;i++){
          const span=d+1-i*d*.34,at=y+h+.066+i*.51;
          box(plaster,x+side*w*.50,at,z,.176,.606,span,0xe6dac2);
          box(trim,x+side*w*.50,at+.344,z,.269,.106,span+.113,0x373938);
        }
      }
      box(trim,x,y+h+rise+.17,z,w+1.19,.19,.24,0x55575a);
      for(let i=-1;i<=1;i++)obstacles.push({x:x+i*w*.318,z,r:max(.98,d*.49)});
    }
    house(-8,64.5,5.8,3.9,3.27);house(-15,64.1,5.7,4.15,3.75);
    house(12.85,64.6,5.46,3.4,3.42);house(19,63.5,4.77,3.2,2.89);
    house(-7.6,211.7,6,4.45,3.81,true);house(-15,211.9,7,4.6,4.6,true);
    house(15.1,211.8,6.17,3.66,3.32);house(8.65,211.7,5.11,4.2,3.6);
    // Repeat glazed windows and wooden lattice in a single draw. The
    // coloured storefronts are a local canvas atlas, not network images.
    const front=canvas(1024,768),names=['中庙茶社','巢湖鱼庄','观鸟驿站','水岸书屋'];
    const shops=batch(texture(front.canvas),true);
    const windows=names.map((name,n)=>{
      const u=n%2,v=Math.floor(n/2),g=front;
      g.save();g.translate(512*u,384*v);
      g.fillStyle=['#f5edd7','#d9d5c6','#d6aa77','#edeada'][n];g.fillRect(0,0,512,384);
      g.fillStyle='#56382c';
      for(const top of [0,142,176,367])g.fillRect(0,top,512,15);
      for(let i=0;i<7;i++){
        const left=14+i*70;
        g.fillStyle='#6b3928';g.fillRect(left,18,61,114);g.fillRect(left,191,61,171);
        g.fillStyle=i%3?'#272727':'#85745f';
        g.fillRect(left+4,22,53,106);g.fillRect(left+4,195,53,104);
        g.fillStyle='#794636';
        for(let k=1;k<4;k++){
          g.fillRect(left+13*k,21,4,108);g.fillRect(left+13*k,194,4,106);
          g.fillRect(left,21+k*24,57,5);g.fillRect(left,194+k*24,57,5);
        }
      }
      g.fillStyle='#291f19';g.fillRect(216,190,82,177);
      g.fillStyle=n===0?'#174038':'#64322c';g.fillRect(171,133,170,51);
      g.strokeStyle='#edce86';g.strokeRect(175,136,162,45);
      g.font='bold 30px "Songti SC",serif';g.textAlign='center';g.fillStyle='#ffe4a2';
      g.fillText(name,256,169);
      g.restore();
      const pane=new T.PlaneGeometry(),uv=pane.attributes.uv;
      for(let i=0;i<4;i++)uv.setXY(i,(u+.01+uv.getX(i)*.98)/2,(1-v+.01+uv.getY(i)*.98)/2);
      return pane;
    });
    function rowHouse(x,z,w,h,n){
      const d=4.7,y=bed(x,z),shade=n%2?0xf3e8d3:0xeadcca;
      box(stones,x,y-1.55,z,w+.26,3.46,d+.31,0xffffff,0,1.67);
      box(plaster,x,y+h/2,z,w,h,d,shade);
      for(const sign of [-1,1]){
        const side=x+sign*(w*.5-.08);
        box(solids,x,y+h+.46,z+sign*1.32,w+.32,.22,2.96,0x424845,0,1,sign*.37);
        box(trim,side,y+h+.26,z,.198,1.05,d+.42,shade);
        box(trim,side,y+h+.84,z,.246,.13,d+.51,0x353a3b);
        box(trim,side,y+h+.98,z,.197,.54,d*.65,shade);
        box(trim,side,y+h+1.31,z,.251,.12,d*.67,0x474944);
        const a=z+sign*(d*.5+.023);
        put(shops,windows[n],x,y+h*.52,a,w-.18,h*.96,1,0xffffff,sign>0?0:PI);
        box(trim,x,y+h*.59,a+sign*.32,w+.19,.114,.93,0x354547,0,1,sign*.15);
        if(abs(x)<50)lantern(x+sign*w*.31,y+h*.59-.45,a+sign*.5);
      }
      box(trim,x,y+h+1.06,z,w+.17,.16,.21,0x535256);
      for(const k of [-1,0,1])obstacles.push({x:x+k*w*.314,z,r:2.37});
    }
    for(let i=0;i<8;i++){
      for(const s of [-1,1]){
        const x=s*(9.66+i*7.42);
        if(i!==3&&i!==6)rowHouse(x,218.9,6.77,4.54+cos(i)*.42,i%4);
        if(i!==4)rowHouse(x+.47,230.2,6.87,5.15+.44*sin(x),(i+2)%4);
        if(i<3)rowHouse(s*(26.61+7.64*i),60-i*2,6.32,3.97+.56*i,(i+3)%4);
      }
    }
    // Cords of lanterns hang above the old street without blocking it.
    for(const x of [-41,-18,-7,7,18,41]){
      const h=bed(x,225)+4.38;
      let prev=[x,h,221];
      for(let j=1;j<=8;j++){
        const p=[x,h-.7*sin(PI*j/8),221+j];
        bar(trim,prev,p,.02,0x6d4432);if(j%2)lantern(x,p[1]-.235,p[2]);prev=p;
      }
    }
    plaque('中 庙 古 街','巢 湖    /    Z H O N G M I A O',-3.42,bed(-3.42,221.94)+1.93,221.94,.47,1.68,.625);
    for(const g of windows)g.dispose();
    function pavilion(x,z,r,tiers){
      const y=bed(x,z);
      put(stones,ring,x,y-.78,z,r,1.96,r,0xf0e6d3,0,1.45);
      for(let i=0;i<8;i++){
        const a=PI*.25*(i+.5),u=x+r*.78*cos(a),v=z+r*.78*sin(a);
        put(solids,cyl,u,y+1.61,v,.134,3.05,.134,0xb8371c);
        put(trim,cyl,u,y+2.87,v,.172,.24,.172,0xe8b64f);
        obstacles.push({x:u,z:v,r:.16});
        if(i%2===0)lantern(u,y+2.53,v+.3);
      }
      for(let i=0;i<tiers;i++){
        const final=i===tiers-1,rad=r*(1-i*.24);
        put(trim,ring,x,y+3.04+i*1.46,z,.926*rad,.25,.926*rad,0x743824);
        roof(x,y+3.02+i*1.46,z,rad*1.28,1.54,final?.08:rad*.488,8,0x374849,true);
        if(!final)put(plaster,ring,x,y+4.28+i*1.46,z,.55*rad,.74,.55*rad,0xb9532a);
      }
      put(glow,cone,x,y+3.35+tiers*1.46,z,.163,.81,.163,0xcd9653);
    }
    pavilion(6.64,64.35,2.85,2);
    pavilion(-78,3.2,3.82,1);
    pavilion(-23,212.9,4.52,2);
    pavilion(11,270,4.1,2);
    pavilion(-94,coast(-94)+11.42,3.35,1);
    pavilion(45,-38,3.25,1);
    plaque('望 湖 亭','环岛西径    /    ←',-83.1,bed(-83.1,1.6)+1.53,1.6,PI-.5,1.47,.56);

    // Three boughs arranged around a fork retain parallax as the player
    // walks under the crowns. Gaps on the central trail frame the tower.
    const crowns=batch(leaf,false,true),shrubs=batch(leaf,false,false);
    const bud=new T.OctahedronGeometry(.5);
    function clump(b,x,y,z,w,h,tint,rotation){
      const n=b===crowns?3:2;
      for(let j=0;j<n;j++){
        const angle=rotation+j*PI/n;
        put(b,leafcard,x+cos(angle)*.28,y+.24*(j%2),z+sin(angle)*.28,
          w,h,1,tint,angle,.75+random()*.51,(random()-.5)*.58);
      }
    }
    function tree(x,z,h,r,tip){
      h*=.71+.29*fade((hypot(x+3,z+5)-7)/13);
      const y=bed(x,z),mid=[x+.14,y+h*.55,z-.04],high=[x-.22,y+h*.81,z+.27];
      bar(wood,[x,y-.45,z],mid,r,0xb69d8a,true);
      bar(wood,mid,high,r*.64,0xcfb6a2,true);
      if(tip){
        const [u,v,w]=tip,s=Math.sign(u-x)||1;
        const elbow=[mix(x,u,.56),v-.29,mix(z,w,.77)],end=[u+s*.48,v-.032,w+.013];
        bar(wood,[x+.06,v-.72,z],elbow,.113,0xae9373,true);
        bar(wood,elbow,[u,v-.046,w],.074,0xb5ab91,true);
        bar(wood,[u,v-.046,w],end,.046,0xcfc2a4,true);
        for(let j=0;j<4;j++){
          const twig=[end[0]+s*.062*j,end[1]+.087*j,end[2]+.18*j];
          if(j)bar(stems,end,twig,.013,0xb79c70,true);
          for(const k of [-1,1])put(trim,bud,twig[0]+k*.041,twig[1],twig[2],.136,.036,.07,0x76962b,k*.3);
        }
      }
      const shade=[0x9bad66,0xa8bc62,0x678c60,0x8eaa56,0xc7c974,0x73965c][Math.floor(random()*6)];
      const longitude=random()*6.28;
      clump(crowns,...high,h*1.06,h*.88,shade,longitude);
      for(let k=0;k<2;k++){
        const az=longitude+2.095*k,aim=[x+.221*h*sin(az),y+(.68+.058*k)*h,z+.221*h*cos(az)];
        bar(stems,[x+.14,y+h*(.42+k*.067),z],aim,r*.45,0xd2bba2,true);
        put(crowns,leafcard,...aim,h*.64,h*.64,1,shade,az+1.23,.83,-.12);
      }
      obstacles.push({x,z,r});
    }
    // Keep tree stems away from waypoints and bird-foot positions. Put
    // the trunk on the uphill side if either side would cross the trail.
    const built=obstacles.slice();
    const blocked=(list,x,z,r)=>list.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+r)**2);
    for(const tip of trees){
      const [x,y,z]=tip;
      let best=-Infinity,root;
      for(let j=0;j<12;j++){
        const angle=PI*j/6,dx=1.67*cos(angle),dz=1.67*sin(angle);
        const a=x+dx,b=z+dz;
        const score=min(path(a,b),3.5)-.34*abs(bed(a,b)-y+2)
          +dx*Math.sign(x)*.25-(blocked(obstacles,a,b,.36)?8:0);
        if(score>best){best=score;root=[a,b]}
      }
      tree(...root,5.33+1.88*random(),.209,tip);
    }
    function clear(x,z,r){
      if(path(x,z)<r+1.23||hypot(x+3,z+5)<5.3)return false;
      if(z<144&&(radius(x,z)>.962||z>61&&abs(x)<3))return false;
      if(z>=144&&z<coast(x)+1.24)return false;
      if(z>206&&z<268&&abs(x)<3+(264-z)*.115)return false;
      if(z<81&&z>-5&&abs(x+2)<3.6)return false;
      return !blocked(built,x,z,r);
    }
    // More distant canopy uses simple tapered trunks and crossed boughs.
    // A sparse grid separates stems at source, so tree count does not
    // turn the placement pass into a quadratic search.
    const copse=batch(oak,true),smallTrunk=new T.CylinderGeometry(.42,1,1,4,1,true);
    const canopies=[0x96ac78,0x778769,0xc3be6f,0xacbd73,0x679370,0x7c9b56];
    function grove(x0,z0,w,d,spacing){
      for(let a=0;a<w;a+=spacing)for(let b=0;b<d;b+=spacing){
        const x=x0+a+random()*spacing*.67,z=z0+b+random()*spacing*.67;
        if(!clear(x,z,1.65)||blocked(obstacles,x,z,.85))continue;
        const y=relief(x,z);
        const edge=z>294||abs(x)>132;
        if(z<144&&radius(x,z)>.88&&random()<.52)continue;
        if(z>144&&z<coast(x)+21&&x>61)continue;
        let h=(edge?11:6.6)+5.65*random();
        if(z<144&&abs(x)<20&&z>0)h*=.67;
        if(z>195&&z<235)h*=.7;
        const w=h*(1.1+random()*.58),r=.122+h*.014;
        const color=canopies[Math.floor(random()*canopies.length)],angle=random()*PI;
        put(copse,smallTrunk,x,y+.307*h,z,r,.828*h,r,0xc0ae98,angle);
        for(let j=0;j<3;j++)put(crowns,leafcard,x,y+h*(.659+.08*j),z,w,h,1,
          color,angle+PI*j/3,.81+random()*.45,(random()-.5)*.63);
        if(!edge)obstacles.push({x,z,r});
      }
    }
    grove(-105,-82,210,165,6.5);
    grove(-178,195,355,128,7.18);
    // Cover the ridgelines with several rows of wind-bent trees. Leave
    // a broad gap in front of the lookout facing the island.
    for(let i=0;i<270;i++){
      const x=i<180?random()*352-176:(i%2?1:-1)*(136+24*random());
      const z=i<180?296+26*random():211+88*random();
      const y=relief(x,z),h=10+random()*11;
      put(crowns,leafcard,x,y+h*.32,z,h*1.6,h,1,0x758862,i<180?0:PI/2,.86);
    }
    for(let i=0;i<(mobile?3100:4700);i++){
      const x=(random()-.5)*(i%2?213:284),z=i%2?random()*172-86:random()*98+202;
      if(!clear(x,z,.19))continue;
      const d=2+random()*3.89;
      if(path(x,z)<d*.42+.74||z>144&&z<coast(x)+14&&x>61||z>217&&z<234&&abs(x)<63||
         z>60&&z<83&&abs(x)<9||abs(x)<5&&z<-65)continue;
      clump(shrubs,x,relief(x,z)+d*.152,z,d,d*.79,0x87ab51,random()*5);
    }
    const grass=batch(null,false,false);
    const blade=new T.BufferGeometry();
    blade.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.17,1,.45],3));blade.computeVertexNormals();
    for(let i=0;i<(mobile?4410:7380);i++){
      const x=(random()-.5)*(i%2?211:274),z=i%2?random()*172-86:random()*96+202;
      if(abs(x)<1.58||path(x,z)<1.06)continue;
      const y=bed(x,z);
      if(y<-.26)continue;
      const wet=y<.68,h=wet?.64+.75*random():.17+.53*random();
      const tint=wet?0xd4b267:0x849344;
      for(let k=0;k<3;k++)put(grass,blade,x+.09*random(),y-.084,z+.05*random(),.038+h*.08,h*(.57+.64*random()),h*.86,tint,random()*6.28,.62+.89*random());
    }
    // Amber reed heads suggest an east-shore marsh. Leave several bays
    // open along the promenade so the birds can be framed on the lake.
    for(let i=0;i<(mobile?1050:1530);i++){
      const x=i<780?60+random()*65:random()*236-118;
      if(abs(x)<6||abs(x-88)<3.7||cos(x*.51)<-.69)continue;
      const z=coast(x)+random()*2.4-.6,y=bed(x,z),h=.72+random()*1.57;
      for(let j=0;j<5;j++)
        put(grass,blade,x+random()*.16,y-.2,z+.11*random(),.061,h*(.79+.42*random()),.51,0xbdad5c,random()*PI*2,.55+random()*.81);
      if(i%3===0)put(grass,bud,x,y+h-.15,z,.145,.49,.132,0xe4b968);
    }
    for(const b of batches){
      if(!b.i.length)continue;
      const foliage=b.map===leaf;
      const material=foliage?
        new T.MeshBasicMaterial({vertexColors:true,map:leaf,alphaTest:.402,side:T.DoubleSide}):
        new T.MeshLambertMaterial({vertexColors:true,map:b.map||null,emissive:b.light,
          side:b===grass||b===solids?T.DoubleSide:T.FrontSide});
      install(geometry(b),material,b.cast,b.block);
    }
    for(const g of [cube,cone,cyl,tube,leafcard,stone,boulder,oct,ring,blade,bud,smallTrunk])g.dispose();
    return {obstacles,occluders,setSplats:()=>0,tick(){},dispose(){for(const t of maps)t.dispose()}};
  }
  return {create,bed,floor,board,walkable,spots,coast,islandPoint,radius,path,perches:()=>all,resources};
})();
