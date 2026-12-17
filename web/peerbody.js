// Up to eight photographers including the host in group shots. One shared
// vertex buffer for the entire group. No GLTF, extra images or skeletons.
const PeerBody=(()=>{
  const T=THREE,cap=8,portraitVerts=3200;
  // Keep a recognisable kit for each slot while the cap and armband show team.
  // coat, sleeve, trousers, skin, hair, height scale, shoulder turn, lens yaw, carry pitch
  const styles=[
    [0x456b60,0x789981,0x384639,0xe2ab80,0x33291f,1.014,.18,.44,-.53],
    [0xbd8050,0xd9a66f,0x363f45,0xc89570,0x32251e,.98,-.26,-.35,-.62],
    [0x5b7891,0x8ea8b6,0x394b56,0xf3c098,0x563829,.948,.24,.23,-.49],
    [0x918565,0xb4aa85,0x3c403b,0xc18f6d,0x26211f,1.044,-.13,-.47,-.71],
    [0x384d5e,0x628396,0x626353,0xd7a27c,0x49443c,1.026,.09,.28,-.68],
    [0x8c5946,0xb57f60,0x414846,0xf0ba91,0x472820,.958,-.19,-.31,-.45],
    [0x667341,0x909d6d,0x47453b,0xd79c72,0x312926,.99,.29,.41,-.61],
    [0x526773,0x87a1a8,0x465457,0xeabb94,0x674d37,1.036,-.24,-.41,-.55]
  ];
  const palette=new Map(),rings=new Map();
  function paint(hex){
    if(!palette.has(hex))palette.set(hex,new T.Color(hex));
    return palette.get(hex);
  }
  function circle(n){
    if(!rings.has(n))rings.set(n,Array.from({length:n},(_,i)=>[Math.cos(i*2*Math.PI/n),Math.sin(i*2*Math.PI/n)]));
    return rings.get(n);
  }
  // Local coordinates are metres. +Y up, -Z ahead and +X on the right.
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const toward=(a,b,u)=>a.clone().lerp(b,u);
  function create(scene){
    let geo,pos,norm,colors,ix;
    const attr=(raw,step,normalized=false)=>new T.BufferAttribute(raw,step,normalized).setUsage(T.DynamicDrawUsage);
    function buffers(vertices,triangles){
      geo?.dispose();
      geo=new T.BufferGeometry();
      const size=cap*vertices*3;
      pos=new Float32Array(size);norm=new Float32Array(size);colors=new Uint8Array(size);
      ix=new Uint16Array(cap*triangles*3);
      geo.setAttribute('position',attr(pos,3));geo.setAttribute('normal',attr(norm,3));
      geo.setAttribute('color',attr(colors,3,true));geo.setIndex(attr(ix,1));geo.setDrawRange(0,0);
      return geo;
    }
    const mat=new T.MeshLambertMaterial({vertexColors:true});
    const mesh=new T.Mesh(buffers(1250,1750),mat);
    mesh.name='Photographers';mesh.frustumCulled=false;mesh.receiveShadow=true;
    mesh.visible=false;scene.add(mesh);
    // A single instanced draw for the soft contacts. Never invalidate the
    // cached shadow map for a footstep.
    const shadow=new T.InstancedMesh(new T.PlaneGeometry(1.07,.72),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 st;void main(){float a=max(0.,1.-dot(st,st));gl_FragColor=vec4(.026,.023,.016,.57*a*a);}'
    }),cap);
    shadow.frustumCulled=false;shadow.count=0;shadow.visible=false;scene.add(shadow);
    const stamp=new T.Object3D();
    let at=0,count=0,C=1,S=0,X=0,Y=0,Z=0,H=1;
    const ax=v(0,0,0),right=v(0,0,0),out=v(0,0,0);
    // A tapered solid with elliptical rings and capped ends. The silhouette
    // is articulated in metres even at the lowest level of detail.
    function solid(a,b,shape,hex,n){
      const tone=paint(hex),c=circle(n);
      ax.subVectors(b,a);
      const len=ax.length();if(len<.0001)return;
      ax.multiplyScalar(1/len);
      right.set(1,0,0).addScaledVector(ax,-ax.x);
      if(right.lengthSq()<.002)right.set(0,0,1);
      right.normalize();out.crossVectors(right,ax).normalize();
      const start=at;
      for(let i=0;i<shape.length;i++){
        const [u,rx,rz=rx]=shape[i],row=at;
        const prev=shape[Math.max(i-1,0)],next=shape[Math.min(i+1,shape.length-1)];
        const slope=(prev[1]-next[1])/(len*(next[0]-prev[0]));
        const bx=a.x+u*len*ax.x,by=a.y+u*len*ax.y,bz=a.z+u*len*ax.z;
        for(let j=0;j<n;j++){
          const [cs,sn]=c[j],s=cs*rx,t=sn*rz;
          const x=bx+s*right.x+t*out.x,y=by+s*right.y+t*out.y,z=bz+s*right.z+t*out.z;
          const k=at++*3;
          pos[k]=X+C*x-S*z;pos[k+1]=Y+H*y;pos[k+2]=Z+S*x+C*z;
          const nx=cs*right.x+sn*out.x+slope*ax.x,ny=cs*right.y+sn*out.y+slope*ax.y,nz=cs*right.z+sn*out.z+slope*ax.z;
          norm[k]=C*nx-S*nz;norm[k+1]=ny;norm[k+2]=S*nx+C*nz;
          colors[k]=Math.round(tone.r*255);colors[k+1]=Math.round(tone.g*255);colors[k+2]=Math.round(tone.b*255);
          if(i){
            const h=row+j,l=row+(j+1)%n;
            ix[count++]=h-n;ix[count++]=h;ix[count++]=l-n;
            ix[count++]=l-n;ix[count++]=h;ix[count++]=l;
          }
        }
      }
      for(let j=1;j<n-1;j++){
        ix[count++]=start;ix[count++]=start+j;ix[count++]=start+j+1;
        ix[count++]=at-n;ix[count++]=at-n+j+1;ix[count++]=at-n+j;
      }
    }
    function tube(a,b,r,s,color,n=5){solid(a,b,[[0,r],[1,s]],color,n)}
    function headwear(f,kit,team){
      const {hat,crown,trim,accent}=kit;
      const rim=(a,b,x,z,c,off=0)=>solid(f(0,a,off),f(0,b,off),[[0,x,z],[1,x*.99,z*.99]],c,16);
      const knitted=hat==='knit'||hat==='lamp';
      if(knitted){
        solid(f(0,.039,0),f(0,.179,-.024),
          [[0,.113,.133],[.42,.117,.125],[.74,.091,.095],[.94,.063,.065],[1,.031,.038]],crown,16);
        rim(.037,.09,.12,.142,trim);
        rim(.042,.061,.122,.144,team);
        if(hat==='lamp'){
          // Dark elastic wraps all the way round. The reflector is a solid
          // facet, not a new light or per-player texture.
          rim(.067,.102,.122,.14,0x171e25);
          solid(f(0,.085,.129),f(0,.085,.163),[[0,.059,.034],[1,.054,.032]],0x253543,8);
          tube(f(0,.085,.161),f(0,.085,.172),.031,.031,accent,12);
          tube(f(0,.085,.172),f(0,.085,.176),.024,.023,0xfff4c5,12);
          tube(f(-.041,.085,.16),f(-.041,.085,.166),.005,.005,0xe87648,6);
        }else{
          for(let i=0;i<16;i++){
            const a=i*Math.PI/8,x=Math.cos(a),z=Math.sin(a);
            const fold=f(.117*x,.098,.126*z-.01);
            tube(f(.117*x,.089,.127*z-.009),fold,.0025,.0025,trim,4);
            tube(fold,f(.091*x,.143,.095*z-.018),.0025,.0018,trim,4);
          }
          rim(.078,.083,.121,.142,accent);
        }
        return;
      }
      if(hat==='safari'||hat==='bucket'){
        const broad=hat==='safari',rx=broad ? .218 : .164,rz=broad ? .221 : .184;
        solid(f(0,.042,0),f(0,.158,-.009),
          [[0,.127,.146],[.75,.11,.122],[.94,.104,.113],[1,.089,.095]],crown,16);
        const low=broad ? .031 : .032;
        solid(f(0,low,0),f(0,.068,0),[[0,rx,rz],[.17,rx,rz],[1,.121,.141]],crown,20);
        rim(low-.004,low+.003,rx,rz,trim);
        rim(.066,.103,.126,.145,trim);
        rim(.071,.094,.128,.146,team);
        if(broad)for(const s of [-1,1]){
          const knot=f(s*.125,-.061,.048);
          tube(f(.133*s,.049,.012),knot,.0034,.0034,trim,6);
          tube(knot,f(0,-.161,.141),.0034,.0034,trim,6);
          tube(f(0,-.155,.143),f(0,-.173,.142),.008,.008,accent,6);
        }
      }else{
        const sport=hat==='visor';
        solid(f(0,.04,0),f(0,.145,-.009),[[0,.114,.135],[.54,.107,.12],[.84,.081,.093],[1,.04,.053]],crown,16);
        rim(.041,.065,.117,.137,team);
        rim(.036,.045,.108,.108,trim,.121);
        rim(.045,.05,.107,.107,sport?accent:crown,.121);
        tube(f(0,.141,-.007),f(0,.151,-.007),.016,.012,trim,8);
        for(const s of [-1,1]){
          tube(f(.102*s,.071,.055),f(.08*s,.114,.055),.003,.002,trim,5);
          tube(f(.08*s,.114,.055),f(.009*s,.146,0),.002,.002,trim,5);
        }
        tube(f(-.023,.075,.129),f(0,.103,.119),.004,.004,sport?trim:accent,6);
        tube(f(0,.103,.119),f(.023,.075,.129),.004,.004,sport?trim:accent,6);
      }
    }
    function locks(f,kit){
      const {hair,cut,accent}=kit;
      if(cut==='braid'){
        for(const s of [-1,1]){
          solid(f(s*.09,.043,-.026),f(s*.118,-.154,s<0?.111:-.039),
            [[0,.024],[.54,.038],[1,.028]],hair,7);
          if(s>0)continue;
          // The plait falls over the shoulder opposite the scarf.
          for(let i=0;i<5;i++){
            const side=i%2 ? .011 : -.011,r=.029-i*.002,y=-.14-i*.036;
            solid(f(s*(.137+side),y,.109+i*.018),f(s*(.137-side),y-.053,.127+i*.018),
              [[0,r*.69],[.52,r],[1,r*.72]],hair,6);
          }
          tube(f(s*.138,-.315,.196),f(s*.138,-.33,.198),.021,.021,accent,6);
          tube(f(s*.138,-.329,.197),f(s*.148,-.375,.202),.013,.024,hair,6);
        }
      }else if(cut==='wavy'){
        for(const s of [-1,1])for(let i=0;i<3;i++){
          solid(f(s*.092,.031,.026-.036*i),f(s*.106,-.115-i*.02,-.015-.023*i),
            [[0,.021],[.6,.03],[1,.012]],hair,6);
        }
      }else if(cut==='pony'){
        tube(f(0,-.114,-.145),f(-.066,-.266,-.174),.039,.025,hair,8);
        for(const s of [-1,1])tube(f(s*.092,.045,.039),f(s*.091,-.083,.052),.015,.005,hair,6);
      }
    }
    // Face and cap use the same local pivot. A posed photographer can turn
    // their shoulders but still look at the group camera.
    function face(p,hy,hz,team,skin,hair,kit){
      const k=p.pose&7,oldX=X,oldZ=Z,oldC=C,oldS=S;
      if(p.posed){
        C=Math.cos(p.yaw);S=Math.sin(p.yaw);
        X+=(S-oldS)*hz;Z+=(oldC-C)*hz;
      }
      const f=(x,y,d)=>v(x,hy+y,hz-d);
      const shades=kit?!!kit.glasses:k===1||k===4||k===7;
      const pony=kit?kit.cut==='pony':k===2||k===5;
      const rim=0x27282b,cream=0xffedc2;
      solid(f(0,-.118,.006),f(0,.10,.006),
        [[0,.037,.054],[.10,.061,.088],[.23,.08,.10],[.45,.094,.109],[.7,.096,.111],[1,.082,.09]],skin,16);
      solid(f(0,pony?-.105:-.072,-.051),f(0,.074,-.05),
        [[0,.074,.055],[.38,.099,.08],[.83,.106,.082],[1,.084,.066]],hair,12);
      if(pony){
        solid(f(0,.009,-.116),f(.031,-.21,-.155),[[0,.035],[.26,.052],[.75,.046],[1,.022]],hair,8);
        tube(f(.003,-.006,-.119),f(.006,-.022,-.122),.046,.047,team,8);
      }
      for(const s of [-1,1]){
        const a=(x,y,d)=>f(x*s,y,d);
        solid(a(.09,-.054,.001),a(.094,.01,.011),[[0,.009],[.4,.017],[.78,.017],[1,.008]],skin,7);
        tube(a(.092,-.022,.027),a(.091,.059,.028),.009,.021,hair,6);
        if(shades){
          // Wrap the glasses toward the temples, with a separate bridge and tint.
          const tint=kit?kit.glasses:k===1?0x855f39:k===7?0x326275:0x344955;
          const glass=(y,d)=>a(.042,y,d);
          solid(glass(-.026,.112),glass(.022,.112),
            [[0,.021,.012],[.31,.034,.015],[.84,.037,.016],[1,.031,.013]],rim,8);
          solid(glass(-.021,.122),glass(.017,.122),
            [[0,.019,.008],[.34,.03,.011],[.91,.033,.011],[1,.029,.01]],tint,8);
          tube(a(.05,.011,.133),a(.058,.002,.131),.0028,.002,0xadd3d5,5);
          tube(a(.071,.011,.11),a(.099,.008,.004),.005,.004,rim,5);
        }else{
          // Raised outer corners and a small catchlight keep eyes readable.
          if(kit){
            solid(a(.031,.001,.103),a(.035,.001,.114),
              [[0,.017,.007],[.82,.016,.007],[1,.011,.006]],0xf5dec1,10);
            tube(a(.017,.005,.116),a(.05,.007,.107),.002,.003,hair,6);
            tube(a(.034,.001,.11),a(.035,.001,.117),.008,.007,0x30201e,8);
            tube(a(.033,.004,.116),a(.033,.004,.119),.0024,.0022,cream,5);
          }else{
            tube(a(.017,.001,.117),a(.051,.003,.103),.0047,.0043,hair,6);
            tube(a(.034,.001,.102),a(.034,.001,.113),.009,.007,0x2f211f,8);
            tube(a(.032,.004,.112),a(.032,.004,.115),.0022,.0021,cream,5);
          }
          tube(a(.017,.022,.116),a(.039,.026,.109),.0038,.005,hair,6);
          tube(a(.039,.026,.109),a(.058,.02,.093),.005,.002,hair,5);
        }
        tube(f(0,-.065,.108),a(.016,-.063,.107),.0028,.003,0x8a4838,5);
        tube(a(.016,-.063,.107),a(.029,-.056,.104),.003,.0017,0x8a4838,5);
      }
      solid(f(0,.006,.11),f(0,-.036,.137),[[0,.007],[.76,.016],[1,.009]],skin,7);
      if(shades)tube(f(-.014,.008,.121),f(.014,.008,.121),.004,.004,rim,6);
      if(kit){
        locks(f,kit);headwear(f,kit,team);
        X=oldX;Z=oldZ;C=oldC;S=oldS;
        return;
      }
      // Two-tone curved peak and embroidered mountain badge.
      solid(f(0,.043,0),f(0,.144,-.007),[[0,.112,.134],[.54,.106,.119],[.84,.082,.095],[1,.041,.052]],team,12);
      solid(f(0,.045,.116),f(0,.057,.116),[[0,.105,.108],[1,.103,.107]],team,12);
      tube(f(0,.142,-.006),f(0,.151,-.006),.016,.012,team,8);
      tube(f(-.023,.072,.126),f(0,.1,.12),.004,.004,cream,5);
      tube(f(0,.1,.12),f(.023,.072,.126),.004,.004,cream,5);
      tube(f(.005,.082,.125),f(.014,.089,.124),.003,.003,cream,5);
      X=oldX;Z=oldZ;C=oldC;S=oldS;
    }
    function layers(at,kit){
      const {gear,coat,sleeve,trim,accent,collar,strap}=kit;
      if(gear==='field'){
        for(const s of [-1,1]){
          const pocket=y=>at(s*.068,y,-.167-(y-1.246)*.163);
          solid(pocket(1.186),pocket(1.313),[[0,.049,.021],[.16,.057,.026],[1,.054,.021]],sleeve,8);
          solid(pocket(1.276),pocket(1.312),[[0,.055,.036],[1,.058,.034]],coat,8);
          tube(at(s*.068,1.289,-.209),at(s*.068,1.289,-.217),.008,.008,accent,6);
        }
      }else if(gear==='quilt'||gear==='scarf'){
        const scarf=gear==='scarf';
        solid(at(0,1.387,-.057),at(0,1.501,-.054),
          [[0,.12,.126],[.34,.148,.147],[.68,.151,.125],[1,.113,.108]],collar,14);
        tube(at(-.101,1.46,-.144),at(.088,1.394,-.164),.038,.029,collar,8);
        if(scarf){
          tube(at(.073,1.408,-.181),at(.087,1.19,-.232),.042,.034,collar,8);
          tube(at(.086,1.228,-.224),at(.087,1.216,-.228),.036,.036,accent,8);
        }else{
          for(let i=0;i<4;i++){
            const y=1.032+i*.086,z=.007-i*.013,rx=.186+Math.max(0,i-1)*.016;
            solid(at(0,y,z),at(0,y+.091,z-.012),
              [[0,rx,.14],[.44,rx+.01,.15],[1,rx,.139]],coat,12);
          }
        }
      }else{
        solid(at(0,1.346,-.035),at(0,1.494,-.052),
          [[0,.223,.158],[.42,.238,.143],[1,.117,.112]],gear==='night'?trim:collar,12);
        for(const s of [-1,1]){
          tube(at(s*.018,1.323,-.19),at(s*.147,1.364,-.161),.009,.011,accent,6);
          tube(at(s*.109,1.301,-.175),at(s*.108,1.214,-.157),.007,.007,strap,5);
        }
      }
    }
    function clothing(b,jacket,light,team,bag,k,kit){
      const at=(x,y,z)=>v(x,y+b,z);
      const lining=kit?kit.collar:k===2||k===5?0xb95d42:0x384947;
      if(kit)layers(at,kit);
      solid(at(0,1.388,-.047),at(0,1.494,-.047),
        [[0,.132,.115],[.67,.12,.104],[1,.11,.103]],lining,12);
      // Collar folds, offset breast pocket, webbing and zip pull.
      for(const s of [-1,1]){
        tube(at(s*.014,1.347,-.176),at(s*.095,1.46,-.13),.021,.038,light,7);
        if(kit){
          const strap=[at(s*.14,1.432,.105),at(s*.144,1.442,-.103),at(s*.139,1.37,-.172),
            at(s*.137,1.276,-.167),at(s*.153,1.087,-.11)];
          for(let i=1;i<strap.length;i++)tube(strap[i-1],strap[i],.03,.031,bag,8);
          tube(at(s*.137,1.305,-.169),at(s*.137,1.277,-.168),.034,.034,kit.trim,8);
          tube(at(s*.137,1.297,-.169),at(s*.137,1.289,-.168),.035,.035,kit.accent,8);
        }else{
          tube(at(s*.146,1.43,-.102),at(s*.135,1.366,-.165),.031,.03,bag,7);
          tube(at(s*.135,1.366,-.165),at(s*.128,1.228,-.148),.031,.026,bag,7);
          tube(at(s*.131,1.295,-.156),at(s*.13,1.268,-.153),.034,.034,0x747872,7);
        }
        tube(at(s*.119,.929,-.1),at(s*.148,1.045,-.073),.01,.009,light,5);
      }
      tube(at(0,.858,kit?-.13:-.115),at(0,1.083,kit?-.149:-.135),.008,.008,bag,6);
      tube(at(0,1.083,kit?-.149:-.135),at(0,1.358,kit?-.196:-.188),.009,.009,bag,6);
      tube(at(0,1.352,-.193),at(.009,1.319,-.195),.009,.007,0xe7cc8b,6);
      tube(at(-.101,1.31,-.173),at(-.032,1.31,-.181),.009,.009,light,5);
      tube(at(-.09,1.278,-.177),at(-.055,1.284,-.186),.007,.005,team,5);
      solid(at(0,.825,.038),at(0,.857,.032),[[0,.197,.137],[1,.204,.153]],jacket,12);
    }
    function cameraDetail(point,h,lift,R,L,ink,kit){
      // Grip, raised viewfinder, hot shoe and two controls. Local offsets
      // follow the lens axis from waist carry all the way to eye level.
      solid(point(0),point(.105),[[0,.086,.053],[.18,.099,.069],[.86,.101,.068],[1,.089,.056]],ink,10);
      tube(point(.056,.079,-.067),point(.056,.079,.062),.036,.038,0x171a1f,8);
      solid(point(-.009,0,.06),point(.084,0,.06),
        [[0,.037,.024],[.25,.042,.035],[.75,.042,.033],[1,.036,.018]],0x17191d,8);
      tube(point(.025,0,.095),point(.054,0,.095),.012,.012,0x8e979b,6);
      tube(point(.04,-.06,.052),point(.04,-.06,.067),.024,.024,0x474a4c,10);
      tube(point(.063,.077,.06),point(.063,.077,.069),.014,.014,0xa9aba9,8);
      for(const s of [-1,1]){
        const loop=v(s*.097,h+.064,-.139);
        const joint=v(s*.11,h-.124-.056*lift,-.225-.058*lift);
        const strap=kit?kit.trim:0x242529;
        tube(loop,joint,.013,.011,strap,6);
        tube(joint,point(.031,s*.096,.031),.011,.009,strap,6);
        if(kit)tube(toward(loop,joint,.65),toward(loop,joint,.76),.014,.014,kit.accent,8);
        tube(point(.031,s*.096,.031),point(.038,s*.101,.025),.011,.009,0x898782,6);
      }
      // Rubber zoom/focus fluting and a recessed front element.
      tube(point(.126),point(.134),R*.903,R*.909,0xc6a869,12);
      for(const d of [.155,.17,.185])tube(point(d),point(d+.004),R*.96,R*.96,0x484a48,12);
      tube(point(L-.09),point(L-.076),R*1.094,R*1.096,0x444546,12);
      tube(point(L+.002),point(L+.006),R*.89,R*.87,0x273d46,12);
      tube(point(L+.006),point(L+.008),R*.72,R*.7,0x121924,12);
      tube(point(L+.008,-R*.33,R*.36),point(L+.01,-R*.33,R*.36),R*.137,R*.124,0x6d999b,8);
    }
    function fingers(s,point,d,R,skin){
      if(s===1){
        // Index finger on the shutter; lower fingers wrap the camera grip.
        tube(point(.029,.108,.024),point(.065,.081,.071),.014,.011,skin,6);
        for(let i=0;i<3;i++){
          const y=.019-i*.021;
          tube(point(.063,.107,y),point(.094,.078,y-.003),.013,.011,skin,6);
        }
      }else{
        tube(point(d,-.046,-R),point(d,-R-.003,-.013),.018,.013,skin,6);
        for(let i=0;i<4;i++){
          const t=d-.028+i*.019;
          tube(point(t,-.041,-R),point(t,.025,-R-.006),.013,.012,skin,6);
          tube(point(t,.025,-R-.006),point(t,.047,-R*.69),.012,.009,skin,6);
        }
      }
    }
    function body(p,lod,floor,style,kit){
      const near=lod===2,mid=lod>0;
      const sides=style?12:near?8:mid?6:4,limb=style?8:near?6:4;
      const posed=style&&p.posed,k=p.pose&7;
      const lift=posed?0:p.lift||0,walk=posed?0:p.gait||0,step=Math.sin(p.step||0)*walk;
      const b=-.033*lift-.024*walk*Math.abs(step);
      const team=style?(p.team?0xe95842:0x458fcb):(p.team?0xc5523c:0x4280a4);
      const jacket=kit?kit.coat:style?style[0]:p.team?0x756050:0x485e59;
      const light=kit?kit.sleeve:style?style[1]:p.team?0x987d60:0x63847b;
      const pant=kit?kit.pants:style?style[2]:0x41443b,boot=0x27251e,bag=kit?kit.strap:0x2a3229;
      const skin=style?style[3]:0xb78361,ink=0x24262a;
      // The ankle follows the floor at each foot, not just the hip height.
      for(const s of [-1,1]){
        const x=s*(posed ? .128+(k%4)*.011 : .15),z=s*(posed?style[6]*.32:.089+.265*step);
        const ground=(floor(X+C*x-S*z,Z+S*x+C*z)-Y)/H;
        const rise=.104*Math.max(0,s*Math.cos(p.step||0))*walk;
        const foot=v(x,.081+ground+rise,z);
        const knee=v(s*.122,.476+b*.45+rise*.42,z*.55-.068-rise*.5);
        const hip=v(s*.091,.90+b,.03);
        if(mid){
          solid(knee,hip,[[0,.077],[.42,.097],[.9,.112],[1,.096]],pant,limb);
          solid(foot,knee,[[0,.064],[.25,.07],[.72,.083],[1,.079]],style?pant:0x363b34,limb);
          const back=foot.clone().add(v(0,-.018,.074)),toe=foot.clone().add(v(posed ? .034*s : 0,-.028,-.185));
          solid(back,toe,[[0,.054,.057],[.34,.076,.078],[.84,.068,.048],[1,.047,.033]],boot,limb);
          if(near)tube(toward(foot,knee,.38),toward(foot,knee,.42),.078,.079,0x505143,limb);
          if(style){
            const heel=back.clone().add(v(0,-.04,0)),tip=toe.clone().add(v(0,-.035,0));
            solid(heel,tip,[[0,.061,.02],[.4,.078,.023],[.84,.072,.021],[1,.05,.017]],0x73604b,8);
            tube(toward(foot,knee,.07),toward(foot,knee,.14),.077,.076,0x574634,8);
          }
        }else solid(v(x,ground+rise,z),hip,[[0,.065],[.5,.08],[1,.11]],pant,4);
      }
      const h=1.39+b;
      solid(v(0,.818+b,.038),v(0,h+.095,-.058),
        mid?[[0,.191,.129],[.13,.21,.16],[.41,.172,.128],[.78,.218,.15],[.91,.237,.128],[1,.109,.09]]:
        [[0,.195,.143],[.8,.25,.17],[1,.129,.105]],jacket,sides);
      // Trail pack, coloured top panel and shoulder straps.
      solid(v(0,.908+b,.19),v(0,h+.016,.093),
        mid?[[0,.138,.072],[.19,.176,.106],[.79,.177,.108],[1,.127,.072]]:[[0,.143,.1],[1,.165,.125]],bag,mid?6:4);
      tube(v(0,1.237+b,.141),v(0,1.353+b,.113),.188,.177,kit?kit.trim:team,mid?7:4);
      if(near){
        solid(v(0,1.018+b,.273),v(0,1.201+b,.245),[[0,.094,.035],[.8,.12,.061],[1,.098,.05]],0x514e3c,6);
        tube(v(0,1.164+b,.296),v(0,1.18+b,.296),.093,.095,0x80785d,5);
        if(!kit)for(const s of [-1,1]){
          tube(v(.14*s,h+.04,.097),v(.146*s,h+.047,-.138),.033,.037,bag,5);
          tube(v(.146*s,h+.047,-.138),v(.114*s,1.047+b,-.123),.036,.029,bag,5);
        }
      }
      const hy=1.605+b,hz=-.064-.05*lift;
      if(mid)tube(v(0,h+.03,-.038),v(0,hy-.042,hz),.09,.082,skin,6);
      if(style){
        clothing(b,jacket,light,team,bag,k,kit);
        face(p,hy,hz,team,skin,kit?kit.hair:style[4],kit);
      }else{
        solid(v(0,hy-.117,hz-.018),v(0,hy+.105,hz),
          mid?[[0,.054,.063],[.29,.094,.108],[.75,.098,.115],[1,.077,.075]]:[[0,.075],[1,.12]],skin,sides);
        if(mid){
          solid(v(0,hy-.071,hz+.045),v(0,hy+.08,hz+.05),[[0,.09,.052],[.53,.104,.081],[1,.077,.064]],0x2c261e,sides);
          tube(v(0,hy-.028,hz-.113),v(0,hy-.022,hz-.144),.021,.012,skin,4);
        }
        solid(v(0,hy+.046,hz),v(0,hy+.145,hz+.007),mid?[[0,.113,.134],[.7,.105,.116],[1,.065,.079]]:[[0,.13],[1,.078]],team,sides);
        tube(v(0,hy+.058,hz-.074),v(0,hy+.038,hz-.205),.027,.018,team,4);
        if(mid)solid(v(0,hy+.044,hz-.115),v(0,hy+.056,hz-.115),[[0,.099,.105],[1,.097,.102]],team,sides);
      }
      // A single optic axis. Both hands follow the body and the support
      // point on the lens. Long lenses change length and support position.
      const pitch=(posed?style[8]:-.52)*(1-lift)+lift*Math.max(-.78,Math.min(.78,p.pitch||0));
      const aim=posed?style[7]:0,ca=aim?Math.cos(aim):1,sa=aim?Math.sin(aim):0;
      const axis=v(sa*Math.cos(pitch),Math.sin(pitch),-ca*Math.cos(pitch)),up=v(-sa*Math.sin(pitch),Math.cos(pitch),ca*Math.sin(pitch));
      const rear=v(posed?-.09*aim:.036,1.137+b+.468*lift+(posed?((k%3)-1)*.044:0),-.308+(style ? .045 : .097)*lift);
      const lens=d=>rear.clone().addScaledVector(axis,d);
      const L=p.long?.545:.328,R=p.long?.075:.053,barrel=p.white?0xddd9c8:0x383a36;
      const side=style?v(ca,0,sa):null;
      const point=style?((d,x=0,y=0)=>lens(d).addScaledVector(side,x).addScaledVector(up,y)):null;
      if(style)cameraDetail(point,h,lift,R,L,ink,kit);
      else tube(rear,lens(.113),.116,.108,ink,sides);
      if(mid){
        tube(lens(.08),lens(.119),R*.86,R*.95,0x15171b,sides);
        tube(lens(.11),lens(L-.098),R*.83,R,barrel,sides);
        tube(lens(L-.10),lens(L),R*1.08,R*1.1,barrel,sides);
        tube(lens(.151),lens(.195),R*.94,R*.94,ink,sides);
        tube(lens(L-.119),lens(L-.091),R*1.05,R*1.05,ink,sides);
        tube(lens(L),lens(L+.003),R,R*.97,0x181e25,sides);
        if(near)tube(lens(L-.013),lens(L+.001),R*1.124,R*1.125,0x323636,sides);
      }else tube(lens(.09),lens(L),.067,R*1.1,barrel,5);
      for(const s of [-1,1]){
        const shoulder=v(s*.196,h,-.047);
        const support=p.long?.269:.191;
        const hand=style?(s===1?point(.048,.096,0):point(support,-.044,-R)):
          s===1?lens(.047).add(v(.09,0,0)):lens(support).addScaledVector(up,-R).add(v(-.046,0,0));
        const dir=hand.clone().sub(shoulder),d=dir.length();dir.normalize();
        const bend=v(.47*s,-1,.028);
        bend.addScaledVector(dir,-dir.dot(bend)).normalize();
        const elbow=toward(shoulder,hand,.52).addScaledVector(bend,Math.sqrt(Math.max(.002,.307**2-d*d*.25)));
        tube(shoulder,elbow,.091,.071,jacket,limb);
        if(kit){
          solid(v(s*.187,h+.067,-.048),toward(shoulder,elbow,.25),
            [[0,.039],[.18,.066],[.52,.093],[1,.09]],jacket,8);
        }
        tube(elbow,hand,.074,.043,light,limb);
        if(mid){
          tube(toward(shoulder,elbow,.23),toward(shoulder,elbow,.5),.093,.089,team,limb);
          if(kit){
            tube(toward(shoulder,elbow,.49),toward(shoulder,elbow,.53),.09,.089,kit.collar,limb);
            tube(toward(elbow,hand,.85),toward(elbow,hand,.89),.056,.054,kit.accent,limb);
          }
          tube(toward(elbow,hand,.86),toward(elbow,hand,.96),.052,.049,bag,limb);
          tube(toward(elbow,hand,.93),hand.clone().addScaledVector(dir,.044),.048,.04,skin,limb);
          if(style){
            tube(toward(elbow,hand,.812),toward(elbow,hand,.852),.056,.054,light,8);
            fingers(s,point,support,R,skin);
            if(kit&&s<0){
              solid(point(support-.05,-.046,-R),point(support+.054,-.044,-R),
                [[0,.02],[.28,.046],[.85,.04],[1,.019]],skin,8);
              tube(point(support,-R-.005,-.034),point(support+.014,-R-.002,-.003),.015,.011,skin,7);
            }
          }
        }
      }
    }
    function upload(attribute,used){
      attribute.clearUpdateRanges();attribute.addUpdateRange(0,used);attribute.needsUpdate=true;
    }
    function update(list,floor){
      count=at=0;shadow.count=0;
      if(list.length>cap)throw new RangeError('At most eight photographers per frame');
      // Expand only when a photo needs it. Every capped solid has 2V-4
      // triangles and all eight slots together fit a Uint16 index buffer.
      if(pos.length<cap*portraitVerts*3&&list.some(p=>p.portrait||(p.mine&&p.skin)||(p.live&&p.lod===2)))
        mesh.geometry=buffers(portraitVerts,portraitVerts*2);
      for(const p of list){
        const kit=(p.mine||p.live&&(p.portrait||p.lod===2))&&p.skin&&typeof Wardrobe!=='undefined'?Wardrobe.skins.find(s=>s.id===p.skin):null;
        const style=(p.portrait||kit)?styles[p.pose&7]:null;
        const turn=p.yaw+(style&&p.posed?style[6]:0);
        H=style&&p.posed?style[5]:1;
        X=p.x;Z=p.z;Y=floor(X,Z);C=Math.cos(turn);S=Math.sin(turn);
        body(p,style?2:p.lod,floor,style,kit);
        stamp.position.set(X,Y+.022,Z);
        stamp.rotation.set(Math.atan2(floor(X,Z+.15)-floor(X,Z-.15),.30)-Math.PI/2,0,
          Math.atan2(floor(X+.15,Z)-floor(X-.15,Z),.30),'ZXY');
        stamp.updateMatrix();
        shadow.setMatrixAt(shadow.count++,stamp.matrix);
      }
      if(at*3>pos.length||count>ix.length)throw new Error('Photographer geometry capacity exceeded');
      mesh.visible=shadow.visible=!!at;geo.setDrawRange(0,count);
      if(at){
        for(const a of Object.values(geo.attributes))upload(a,at*3);
        upload(geo.index,count);shadow.instanceMatrix.needsUpdate=true;
      }
      return count/3+shadow.count*2;
    }
    function hide(){mesh.visible=shadow.visible=false}
    return {update,hide};
  }
  return {create};
})();
