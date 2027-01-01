// Up to eight photographers including the host in group shots. One shared
// vertex buffer for the entire group. No GLTF, extra images or skeletons.
const PeerBody=(()=>{
  const T=THREE,maxPeers=8,portraitVerts=4096;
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
  // Chamfered cross section for the magnesium body, display and finder.
  const housing=[[1,.73],[.85,1],[-.85,1],[-1,.73],[-1,-.73],[-.85,-1],[.85,-1],[1,-.73]];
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
  const ease=u=>u*u*(3-2*u);
  // A half step is heel strike to toe-off. Match the distance clock in
  // AiFlock and LiveRoom through mid-stance, easing only at the two ends.
  const halfStride=.2941,rollSpan=Math.PI-2*halfStride*4.6;
  function stride(t){
    if(t>0)return halfStride*(1-2*ease(t)); // swing
    const a=(t+.5)*Math.PI,edge=Math.max(0,Math.abs(a)+rollSpan-Math.PI*.5);
    return (a-Math.sign(a)*edge*edge/(2*rollSpan))/4.6;
  }
  // One optional wire number, independent of catalogue ordering. Four
  // 2-bit classes: body, accent, physical length and diameter. Zero means
  // a legacy peer (or local AI) with only the white/long flags.
  function rig(body,optic){
    const shape=body.fixed?(body.id==='rx10'?2:3):body.id==='nikon'||body.id==='r1'?1:0;
    const trim=body.family==='canon'?1:body.family==='sony'?3:body.family==='nikon'&&!body.fixed?2:0;
    const length=optic.length<150?0:optic.length<265?1:optic.length<355?2:3;
    const diameter=optic.diameter<87?0:optic.diameter<105?1:optic.diameter<130?2:3;
    return 1+(shape<<6)+(trim<<4)+(length<<2)+diameter;
  }
  const designs=new Map();
  function optics(p){
    const legacy=p.white?(p.long?31:21):(p.long?42:0);
    const code=Number.isInteger(p.rig)&&p.rig>=1&&p.rig<=256?p.rig-1:legacy;
    const key=code+(p.white?256:0);
    if(!designs.has(key)){
      const shape=['standard','vertical','compact','bridge'][code>>6];
      const L=[.254,.356,.493,.657][(code>>2)&3],R=[.047,.055,.068,.09][code&3];
      const ring=[0xc5cacf,0xf32819,0xf4b93e,0xfd7326][(code>>4)&3];
      const scale=shape==='compact'?.82:shape==='vertical'?1.06:shape==='bridge'?.94:1;
      const mount=.097*scale;
      designs.set(key,{key,L,R,barrel:p.white?0xe7e3d7:0x34373a,ring,shape,scale,mount,
        hood:L-(L-mount)*.253,support:mount+(L-mount)*.423});
    }
    return designs.get(key);
  }
  function create(scene,slotsNeeded=maxPeers){
    const cap=Math.min(maxPeers,Math.max(1,slotsNeeded|0));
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
    let at=0,count=0,C=1,S=0,X=0,Y=0,Z=0,H=1,lean=0,waist=0;
    const ax=v(0,0,0),right=v(0,0,0),out=v(0,0,0);
    // A tapered solid with elliptical rings and capped ends. The silhouette
    // is articulated in metres even at the lowest level of detail.
    function solid(a,b,shape,hex,n,open=false,c=circle(n)){
      const tone=paint(hex);
      ax.subVectors(b,a);
      const len=ax.length();if(len<.0001){degenerate=true;return}
      ax.multiplyScalar(1/len);
      right.set(1,0,0).addScaledVector(ax,-ax.x);
      if(right.lengthSq()<.002)right.set(0,0,1);
      right.normalize();out.crossVectors(right,ax).normalize();
      const start=at;
      for(let i=0;i<shape.length;i++){
        // Per-ring baked occlusion and fabric panels share the existing colour buffer.
        const ring=shape[i],u=ring[0],rx=ring[1],rz=ring[2]??rx,row=at;
        const tint=ring[4]===undefined?tone:paint(ring[4]),gain=ring[3]??1;
        const aspect=rz/rx,red=Math.round(tint.r*255*gain),green=Math.round(tint.g*255*gain),blue=Math.round(tint.b*255*gain);
        const prev=shape[Math.max(i-1,0)],next=shape[Math.min(i+1,shape.length-1)];
        const slope=(prev[1]-next[1])/(len*(next[0]-prev[0]));
        const bx=a.x+u*len*ax.x,by=a.y+u*len*ax.y,bz=a.z+u*len*ax.z;
        for(let j=0;j<n;j++){
          const cs=c[j][0],sn=c[j][1],s=cs*rx,t=sn*rz;
          const x=bx+s*right.x+t*out.x,y=by+s*right.y+t*out.y,z=bz+s*right.z+t*out.z-lean*(y-waist);
          const k=at++*3;
          pos[k]=X+C*x-S*z;pos[k+1]=Y+H*y;pos[k+2]=Z+S*x+C*z;
          const side=cs*aspect;
          const nx=side*right.x+sn*out.x+slope*ax.x,ny=side*right.y+sn*out.y+slope*ax.y,nz=side*right.z+sn*out.z+slope*ax.z;
          norm[k]=C*nx-S*nz;norm[k+1]=ny;norm[k+2]=S*nx+C*nz;
          colors[k]=red;colors[k+1]=green;colors[k+2]=blue;
          if(i){
            const h=row+j,l=row+(j+1)%n;
            ix[count++]=h-n;ix[count++]=h;ix[count++]=l-n;
            ix[count++]=l-n;ix[count++]=h;ix[count++]=l;
          }
        }
      }
      if(open)return;
      for(let j=1;j<n-1;j++){
        ix[count++]=start;ix[count++]=start+j;ix[count++]=start+j+1;
        ix[count++]=at-n;ix[count++]=at-n+j+1;ix[count++]=at-n+j;
      }
    }
    function tube(a,b,r,s,color,n=5){solid(a,b,[[0,r],[1,s]],color,n)}
    // Three distinctive hoods keep their silhouette at every range. Trim,
    // catchlights and stitching only exist at portrait distance.
    function winterHat(f,kit,detail){
      const {hat,crown,trim,accent,collar}=kit,n=detail?16:7;
      if(hat==='hood'){
        solid(f(0,-.157,-.06),f(0,.19,-.074),
          [[0,.11,.12],[.35,.171,.152],[.64,.176,.168],[.91,.122,.14],[1,.071,.098]],crown,n);
        // Fur around an open oval, rather than a solid covering the face.
        const count=detail?20:10;
        const edge=i=>{
          const t=i*2*Math.PI/count;
          return f(.139*Math.cos(t),.009+.143*Math.sin(t),.083-.017*Math.cos(t)**2);
        };
        for(let i=0;i<count;i++){
          const r=.045+(i%2)*.006;
          if(detail)solid(edge(i),edge(i+1),[[0,.043],[.5,r],[1,.043]],i%3?collar:0xfffaf1,7);
          else tube(edge(i),edge(i+1),.045,.045,collar,4);
        }
        solid(f(0,-.036,.116),f(0,.044,.116),
          [[0,.078,.034],[.31,.107,.046],[.86,.106,.047],[1,.086,.034]],0x15283f,n);
        solid(f(0,-.027,.127),f(0,.034,.127),
          [[0,.074,.035],[.44,.099,.046],[.88,.098,.045],[1,.084,.038]],0x0788cd,n);
        if(detail){
          solid(f(0,.008,.128),f(0,.031,.128),[[0,.099,.046],[1,.093,.045]],0x40dfed,n);
          tube(f(-.067,.023,.163),f(-.042,-.008,.173),.005,.002,0xdfffff,5);
          tube(f(-.047,.024,.17),f(-.032,.006,.174),.003,.002,0xdfffff,5);
          for(const s of [-1,1])tube(f(s*.101,.018,.119),f(s*.105,-.014,.119),.013,.014,accent,6);
        }
      }else if(hat==='beanie'){
        solid(f(0,.038,0),f(0,.205,-.04),
          [[0,.112,.135],[.32,.118,.134],[.68,.101,.105],[.92,.063,.073],[1,.035,.04]],crown,n);
        solid(f(0,.034,0),f(0,.104,0),[[0,.124,.144],[.83,.125,.145],[1,.117,.14]],trim,n);
        if(detail){
          for(const [x,z] of circle(16))
            tube(f(.122*x,.039,.142*z),f(.122*x,.098,.142*z),.004,.004,crown,4);
          solid(f(0,.046,.143),f(0,.089,.143),[[0,.03,.008],[1,.03,.008]],accent,8);
          tube(f(-.015,.058,.152),f(.001,.076,.152),.004,.004,trim,5);
          tube(f(.001,.076,.152),f(.015,.058,.152),.004,.004,trim,5);
        }
      }else{
        // A lime-crowned white-eye hood. Its beak and eyes sit above the
        // opening so the photographer can still put the EVF to their eye.
        solid(f(0,-.134,-.069),f(0,.267,-.055),
          [[0,.107,.112],[.21,.184,.151],[.53,.206,.171],[.76,.189,.173],[.92,.133,.12],[1,.061,.068]],crown,n);
        solid(f(0,.047,.074),f(0,.246,.048),
          [[0,.122,.093],[.24,.165,.114],[.55,.168,.111],[.87,.133,.084],[1,.083,.064]],crown,n);
        for(const s of [-1,1]){
          solid(f(s*.127,-.115,.032),f(s*.129,.071,.034),
            [[0,.034,.049],[.45,.062,.088],[.86,.067,.088],[1,.059,.07]],crown,detail?10:6);
          const eye=d=>f(s*(.08+(d-.15)*.32),.147,d);
          if(detail)tube(eye(.097),eye(.164),.068,.066,trim,16);
          tube(eye(.128),eye(.17),.066,.062,0xfffdf5,n);
          tube(eye(.167),eye(.183),.046,.043,0x18221b,n);
          if(detail){
            tube(f(s*.09-.013,.164,.182),f(s*.09-.013,.164,.19),.013,.012,0xffffff,8);
            tube(f(s*.09+.014,.132,.182),f(s*.09+.014,.132,.188),.005,.005,collar,6);
            tube(f(s*.136,.077,.121),f(s*.144,.077,.136),.018,.013,0xffb269,8);
          }
        }
        solid(f(0,.086,.151),f(0,.072,.244),
          [[0,.047,.026],[.44,.049,.03],[1,.005,.003]],accent,detail?10:5);
        if(detail){
          tube(f(-.037,.069,.205),f(.037,.069,.205),.004,.004,0xce5714,6);
          for(const s of [-1,1])solid(f(0,.249,-.047),f(s*.057,.293+.013*s,-.082),
            [[0,.019],[.61,.031],[1,.005]],s<0?trim:crown,7);
        }
      }
    }
    function headwear(f,kit,team){
      const {hat,crown,trim,accent}=kit;
      if(kit.signature)return winterHat(f,kit,true);
      const rim=(a,b,x,z,c,off=0)=>solid(f(0,a,off),f(0,b,off),[[0,x,z],[1,x*.99,z*.99]],c,16);
      const knitted=hat==='knit'||hat==='lamp';
      if(knitted){
        solid(f(0,.039,0),f(0,.179,-.024),
          [[0,.113,.133],[.42,.117,.125],[.74,.091,.095],[.94,.063,.065],[1,.031,.038]],crown,16);
        rim(.037,.09,.12,.142,trim);
        rim(.042,.05,.122,.144,team);
        if(hat==='lamp'){
          // Dark elastic wraps all the way round. The reflector is a solid
          // facet, not a new light or per-player texture.
          rim(.067,.102,.122,.14,0x171e25);
          solid(f(0,.085,.129),f(0,.085,.163),[[0,.059,.034],[1,.054,.032]],0x253543,8);
          tube(f(0,.085,.161),f(0,.085,.172),.031,.031,accent,12);
          tube(f(0,.085,.172),f(0,.085,.176),.024,.023,0xfff4c5,12);
          tube(f(-.041,.085,.16),f(-.041,.085,.166),.005,.005,0xe87648,6);
        }else{
          for(let i=0;i<12;i++){
            const a=i*Math.PI/6,x=Math.cos(a),z=Math.sin(a);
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
        rim(.071,.079,.128,.146,accent);
        if(broad)for(const s of [-1,1]){
          const knot=f(s*.125,-.061,.048);
          tube(f(.133*s,.049,.012),knot,.0034,.0034,trim,6);
          tube(knot,f(0,-.161,.141),.0034,.0034,trim,6);
          tube(f(0,-.155,.143),f(0,-.173,.142),.008,.008,accent,6);
        }
      }else{
        const sport=hat==='visor';
        solid(f(0,.04,0),f(0,.145,-.009),[[0,.111,.131,.69],[.54,.106,.118],[.84,.079,.091],[1,.038,.053]],crown,16);
        rim(.041,.057,.117,.137,trim);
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
    function face(p,hy,hz,team,skin,hair,kit,tilt){
      const k=(p.pose??p.id+1)&7;
      const ct=Math.cos(tilt),st=Math.sin(tilt),width=1+((k*3)%5-2)*.023;
      const f=(x,y,d)=>v(x*width,hy+y*ct+d*st,hz-d*ct+y*st);
      const shades=kit?!!kit.glasses:k===1||k===4||k===7;
      const pony=kit?kit.cut==='pony':k===2||k===5;
      const rim=0x27282b,cream=0xffedc2;
      const jaw=.068+(k%3)*.004;
      solid(f(0,-.119,.015),f(0,.101,.002),
        [[0,.033,.057,.62],[.082,.052,.083,.85],[.23,jaw,.096],[.405,.089,.106],
         [.55,.09,.105,.94],[.68,.091,.11,.82],[1,.082,.09,.55]],skin,16);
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
        // The panoramic snow visor is part of the hood.
        if(shades&&kit?.hat!=='hood'){
          // Wrap the glasses toward the temples, with a separate bridge and tint.
          const tint=kit?kit.glasses:k===1?0x855f39:k===7?0x326275:0x344955;
          const glass=(y,d)=>a(.042,y,d);
          solid(glass(-.026,.112),glass(.022,.112),
            [[0,.021,.012],[.31,.034,.015],[.84,.037,.016],[1,.031,.013]],rim,8);
          solid(glass(-.021,.122),glass(.017,.122),
            [[0,.019,.008],[.34,.03,.011],[.91,.033,.011],[1,.029,.01]],tint,8);
          tube(a(.05,.011,.133),a(.058,.002,.131),.0028,.002,0xadd3d5,5);
          tube(a(.071,.011,.11),a(.099,.008,.004),.005,.004,rim,5);
        }else if(!shades){
          const arch=.021+(k%3)*.002;
          solid(a(.03,.001,.097),a(.032,.001,.114),
            [[0,.015,.005],[.78,.014,.005],[1,.009,.004]],0xe5c6a9,8);
          tube(a(.017,.004,.115),a(.049,.005,.101),.0017,.0025,hair,5);
          tube(a(.032,.001,.111),a(.032,.001,.116),.0058,.005,0x35271f,7);
          tube(a(.03,.003,.116),a(.03,.003,.117),.0016,.0015,cream,4);
          tube(a(.016,.018,.117),a(.038,arch,.109),.0028,.0037,hair,5);
          tube(a(.038,arch,.109),a(.056,.016,.096),.0037,.001,hair,5);
        }
        const lip=-.064+(k%4)*.001;
        tube(f(0,lip,.112),a(.012,lip,.111),.0023,.0026,0x894b40,5);
        tube(a(.012,lip,.111),a(.024,lip+.003,.106),.0026,.0011,0x894b40,5);
      }
      solid(f(0,-.042,.119),f(0,.022,.106),
        [[0,.009,.007,.58],[.14,.014,.015,.86],[.27,.011,.017],[.67,.007,.01],[1,.005,.006]],skin,8);
      if(shades)tube(f(-.014,.008,.121),f(.014,.008,.121),.004,.004,rim,6);
      if(kit){
        locks(f,kit);headwear(f,kit,team);
        return;
      }
      // Two-tone curved peak and embroidered mountain badge.
      solid(f(0,.043,0),f(0,.144,-.007),[[0,.112,.134],[.54,.106,.119],[.84,.082,.095],[1,.041,.052]],team,12);
      solid(f(0,.045,.116),f(0,.057,.116),[[0,.105,.108],[1,.103,.107]],team,12);
      tube(f(0,.142,-.006),f(0,.151,-.006),.016,.012,team,8);
      tube(f(-.023,.072,.126),f(0,.1,.12),.004,.004,cream,5);
      tube(f(0,.1,.12),f(.023,.072,.126),.004,.004,cream,5);
      tube(f(.005,.082,.125),f(.014,.089,.124),.003,.003,cream,5);
    }
    const sunset=[0x863a2e,0x9c422e,0xaf4b2d,0xc05c35,0xd07142,0xdb864f];
    function winterCoat(at,kit,team,detail){
      const {gear,coat,sleeve,collar,trim,accent,strap}=kit,n=detail?14:7;
      if(gear==='polar'){
        solid(at(0,.677,.053),at(0,1.376,-.045),
          [[0,.224,.165],[.17,.238,.184],[.59,.209,.16],[1,.232,.152]],coat,n);
        solid(at(0,1.234,-.041),at(0,1.466,-.071),
          [[0,.217,.167],[.44,.252,.166],[.75,.236,.146],[1,.132,.115]],sleeve,n);
        if(detail){
          solid(at(0,.68,.053),at(0,.714,.048),[[0,.229,.169],[1,.234,.173]],trim,n);
          for(const s of [-1,1]){
            const pocket=(y,d)=>at(s*.129,y,d);
            solid(pocket(.767,-.108),pocket(.962,-.117),[[0,.062,.021],[.26,.082,.031],[1,.081,.036]],sleeve,8);
            tube(pocket(.938,-.154),pocket(.919,-.153),.014,.013,accent,5);
            tube(at(s*.18,1.23,-.137),at(s*.029,1.248,-.211),.011,.01,trim,6);
          }
          tube(at(0,.691,-.128),at(0,1.418,-.235),.012,.012,trim,6);
          tube(at(0,1.386,-.244),at(.004,1.323,-.242),.012,.007,accent,6);
        }
      }else if(gear==='puffer'){
        solid(at(0,.774,.044),at(0,1.433,-.051),
          [[0,.185,.15],[.12,.222,.18],[.59,.216,.156],[.87,.238,.171],[1,.183,.131]],coat,n);
        const sections=detail?6:3;
        for(let i=0;i<sections;i++){
          const u=i/sections,y=.794+.657*u,z=.037-.099*u,rx=.211+Math.abs(u-.36)*.052;
          solid(at(0,y,z),at(0,y+.667/sections,z-.095/sections),
            [[0,rx-.017,.151,.48],[.24,rx+.006,.174,.82],[.59,rx+.015,.183],[.87,rx+.006,.177,.92],[1,rx-.018,.154,.55]],sunset[detail?i:i*2+1],n);
        }
        if(detail){
          tube(at(0,.789,-.152),at(0,1.412,-.251),.014,.014,trim,7);
          tube(at(.005,1.397,-.261),at(.015,1.328,-.254),.014,.008,accent,6);
          for(const s of [-1,1]){
            tube(at(s*.184,1.038,-.099),at(s*.094,.884,-.16),.014,.012,trim,6);
            tube(at(s*.177,1.04,-.105),at(s*.162,1.01,-.123),.012,.011,accent,6);
          }
        }
      }else{
        solid(at(0,.757,.013),at(0,1.47,-.034),
          [[0,.123,.112],[.12,.227,.188],[.42,.249,.212],[.81,.23,.156],[1,.154,.126]],coat,n);
        solid(at(0,.787,-.118),at(0,1.414,-.138),
          [[0,.084,.067],[.21,.151,.121],[.43,.164,.132],[.76,.148,.108],[1,.079,.081]],collar,n);
        if(detail){
          for(const s of [-1,1]){
            // Feather-shaped side panels follow the round belly.
            solid(at(s*.158,.84,-.014),at(s*.188,1.246,-.061),
              [[0,.015,.021],[.58,.083,.153],[.86,.079,.133],[1,.02,.015]],trim,9);
            tube(at(s*.067,1.424,-.197),at(s*.078,1.292,-.229),.006,.006,trim,6);
            solid(at(s*.078,1.263,-.232),at(s*.078,1.307,-.23),
              [[0,.013],[.51,.022],[1,.011]],accent,7);
          }
        }
      }
      if(!detail)return;
      const neck=gear==='plush'?collar:gear==='puffer'?trim:sleeve;
      solid(at(0,1.369,-.054),at(0,1.51,-.071),
        [[0,.14,.142],[.42,.172,.168],[.89,.155,.14],[1,.129,.125]],neck,14);
      for(const s of [-1,1]){
        const strapPath=[at(s*.127,1.416,.081),at(s*.161,1.456,-.112),
          at(s*.165,1.366,-.181),at(s*.151,1.197,-.16),at(s*.205,1.051,-.074)];
        for(let i=1;i<strapPath.length;i++)solid(strapPath[i-1],strapPath[i],[[0,.024,.014],[1,.024,.015]],strap,6,true);
        tube(at(s*.16,1.321,-.178),at(s*.158,1.278,-.175),.028,.029,team,8);
        tube(at(s*.158,1.286,-.175),at(s*.157,1.274,-.174),.03,.03,accent,7);
      }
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
      if(kit?.signature)return winterCoat(at,kit,team,true);
      const lining=kit?kit.collar:k===2||k===5?0xb95d42:0x384947;
      if(kit)layers(at,kit);
      solid(at(0,1.388,-.047),at(0,1.494,-.047),
        [[0,.132,.115],[.67,.12,.104],[1,.11,.103]],lining,12);
      // Collar folds, offset breast pocket, webbing and zip pull.
      for(const s of [-1,1]){
        tube(at(s*.014,1.347,-.176),at(s*.095,1.46,-.13),.021,.038,light,7);
        if(kit){
          const strap=[at(s*.116,1.405,.082),at(s*.121,1.448,-.103),at(s*.125,1.37,-.172),
            at(s*.12,1.276,-.167),at(s*.149,1.087,-.107)];
          for(let i=1;i<strap.length;i++)solid(strap[i-1],strap[i],[[0,.024,.014],[1,.024,.015]],bag,6,true);
          tube(at(s*.122,1.305,-.169),at(s*.122,1.277,-.168),.024,.024,kit.trim,6);
          tube(at(s*.122,1.297,-.169),at(s*.122,1.289,-.168),.025,.025,kit.accent,6);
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
      solid(at(0,.794,.038),at(0,.856,.032),[[0,.202,.157,.68],[.28,.209,.16],[1,.203,.154]],jacket,12,true);
    }
    function straps(point,h,lift,kit,shoulderZ){
      for(const s of [-1,1]){
        const loop=v(s*.097,h+.064,shoulderZ-.093),end=point(.031,s*.096,.031);
        const joint=toward(loop,end,.62),strap=kit?.trim??0x242529;
        joint.y-=.038+.224*lift;joint.z-=.038+.064*lift;
        const mid=toward(loop,joint,.68),pull=toward(joint,end,.27);
        mid.z-=.026;mid.x+=.01*s;pull.z-=.028*lift;
        solid(loop,mid,[[0,.013],[1,.011]],strap,5,true);
        solid(mid,joint,[[0,.011],[1,.01]],strap,5,true);
        solid(joint,pull,[[0,.011],[1,.009]],strap,5,true);
        tube(pull,end,.009,.007,strap,5);
        if(kit)tube(mid,toward(mid,joint,.25),.013,.012,kit.accent,6);
        tube(end,point(.038,s*.101,.025),.009,.008,0x898782,5);
      }
    }
    function chassis(point,gear,detail){
      const box=(a,b,x,y,w,h,color)=>solid(point(a,x,y),point(b,x,y),
        [[0,w,h],[1,w,h]],color,8,false,housing);
      const metal=0x3b4146,rubber=0x171a1f;
      solid(point(0),point(.097),detail?
        [[0,.086,.051,.62],[.09,.097,.059],[.84,.097,.059],[1,.079,.049,.83]]:
        [[0,.092,.055],[1,.087,.052]],0x292d31,8,false,housing);
      box(-.019,.078,0,.062,.036,.024,rubber);
      tube(point(.06,.079,-.056),point(.06,.079,.057),.032,.034,rubber,detail?8:5);
      if(gear.shape==='vertical'){
        box(.002,.094,0,-.079,.094,.031,0x1e2023);
        if(detail)tube(point(.07,.078,-.078),point(.084,.078,-.078),.011,.012,metal,6);
      }else if(gear.shape==='bridge'){
        tube(point(.092),point(.129),.059,.052,rubber,8);
      }
      if(!detail)return;
      box(-.023,-.018,0,.062,.03,.019,0x0e1319);
      box(-.024,-.022,0,.062,.018,.011,0x36454e);
      box(.017,.056,0,.087,.016,.002,0x8e979b);
      box(-.005,.001,-.018,-.004,.059,.042,0x15191e);
      box(-.006,-.004,-.018,-.004,.053,.035,0x354b53);
      tube(point(.036,-.06,.056),point(.036,-.06,.071),.024,.022,metal,10);
      tube(point(.076,.077,.055),point(.076,.077,.066),.013,.012,0xb1b5b0,8);
      tube(point(-.006,.066,-.013),point(.004,.066,-.013),.016,.016,metal,8);
      for(const x of [.052,.078])tube(point(-.006,x,.027),point(.002,x,.027),.006,.006,0x858987,5);
    }
    // The lip rolls inwards. The rear of the shade and the glass are
    // physically recessed, so the reflection disappears from grazing angles.
    function frontGlass(point,gear,detail){
      const {L,R,hood}=gear,n=detail?12:7,depth=Math.min(.64*(L-hood),R*.56);
      const glass=L-depth;
      solid(point(L-.011),point(L+.002),[[0,R*1.124],[.84,R*1.128],[1,R*1.092]],0x1c2126,n,true);
      // Reverse the winding on the interior of the shade.
      const first=count;
      solid(point(glass-.002),point(L+.002),[[0,R*.92],[.94,R*.99],[1,R*1.092]],0x10161d,n,true);
      for(let i=first;i<count;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}
      for(let i=3*(at-n*3);i<at*3;i++)norm[i]=-norm[i];
      solid(point(glass),point(glass+.008),detail?
        [[0,R*.99],[.2,R*.85,R*.85,1,0x34444b],[.4,R*.795,R*.795,1,0x111d2e],
          [.56,R*.72,R*.72,1,0x28626a],[.75,R*.57,R*.57,1,0x253856],[1,R*.40,R*.40,1,0x101629]]:
        [[0,R*.99],[.6,R*.77,R*.77,1,0x375e6a],[1,R*.45,R*.45,1,0x101a2c]],0x191e26,n);
      if(!detail)return;
      for(const [x,y,r,col] of [[-.29,.38,.10,0xb3d8d9],[-.09,.48,.041,0x87aebf],[.35,-.32,.055,0x527395]]){
        solid(point(glass+.007,R*x,R*y),point(glass+.009,R*x,R*y),
          [[0,r*R,r*.68*R],[1,r*R,r*.68*R]],col,6);
      }
    }
    function lensDetail(point,gear){
      const {mount,hood,L,R}=gear,span=hood-mount;
      tube(point(mount),point(mount+.009),R*.85,R*.86,0xa5a7a6,12);
      for(const f of [.285,.335,.385,.435]){
        const d=mount+f*span;
        solid(point(d),point(d+.003),[[0,R*.946],[1,R*.946]],0x44484a,12,true);
      }
      if(L>.48){
        const d=mount+span*.154;
        solid(point(d-.015),point(d+.016),[[0,R*.87],[1,R*.89]],gear.barrel,12,true);
        tube(point(d,0,-R*.71),point(d,0,-R*1.38),.016,.019,gear.barrel,7);
        solid(point(d-.054,0,-R*1.38),point(d+.023,0,-R*1.38),[[0,.023,.009],[1,.023,.011]],gear.barrel,8,false,housing);
        // AF switch panel ahead of the supporting hand.
        const x=-R*.919,z=mount+span*.675;
        solid(point(z-.024,x),point(z+.024,x),[[0,.008,.022],[1,.008,.022]],0x252a2f,8,false,housing);
        for(const y of [-.009,.009])tube(point(z-.013,x-.008,y),point(z+.006,x-.008,y),.004,.004,0xaaaeb0,5);
      }
    }
    function fingers(s,point,d,R,skin){
      if(s===1){
        // Index finger on the shutter; lower fingers wrap the camera grip.
        solid(point(.012,.109,-.021),point(.057,.112,.029),
          [[0,.023,.018],[.46,.032,.025],[1,.022,.017]],skin,7);
        tube(point(.024,.109,.014),point(-.003,.073,.026),.016,.012,skin,6);
        const knuckle=point(.074,.11,.058);
        tube(point(.045,.117,.022),knuckle,.014,.011,skin,6);
        tube(knuckle,point(.078,.08,.072),.012,.01,skin,6);
        for(let i=0;i<3;i++){
          const y=.022-i*.021;
          tube(point(.049,.117,y),point(.092,.099,y-.003),.0125,.011,skin,6);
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
    // A step can reach a kerb or stair, but never the lake bed beside a pier.
    const maxStep=.20;
    function plant(foot,floor,base){
      const dx=C*foot.x-S*foot.z,dz=S*foot.x+C*foot.z;
      const ground=floor(X+dx,Z+dz)-base;
      if(Math.abs(ground)<=maxStep)return ground/H;
      // Slide along the lip if possible, otherwise tuck back under the hip.
      const alongX=floor(X+dx,Z)-base;
      if(Math.abs(alongX)<=maxStep){
        foot.x=C*dx;foot.z=-S*dx;
        return alongX/H;
      }
      const alongZ=floor(X,Z+dz)-base;
      if(Math.abs(alongZ)<=maxStep){
        foot.x=S*dz;foot.z=C*dz;
        return alongZ/H;
      }
      foot.x=foot.z=0;
      return 0;
    }
    // A planted ankle alone leaves the toe inside uphill paths. Fit the
    // visible boot to its footprint, ignoring drops over a pier or a kerb.
    function bootSupport(foot,tx,floor,ankle){
      const x=X+C*foot.x-S*foot.z,z=Z+S*foot.x+C*foot.z;
      function height(u,v){
        const d=floor(x+C*u-S*v,z+S*u+C*v)-ankle;
        return Math.abs(d)<=maxStep?d:0;
      }
      const left=height(-.068,0),right=height(.068,0);
      const heel=height(0,.07),tip=height(tx,-.186);
      let dx=Math.max(-.9,Math.min(.9,(right-left)/.136));
      let dz=Math.max(-.9,Math.min(.9,(heel-tip+dx*tx)/.256));
      // A discontinuous kerb is not a steep ramp. Put the whole foot
      // on the upper tread, lifting the ankle and knee with the shoe.
      if(Math.abs(left+right)>.05||Math.abs(heel-.07*dz)>.025)dx=dz=0;
      const lift=Math.max(0,left+.068*dx,right-.068*dx,heel-.07*dz,tip-tx*dx+.186*dz);
      return {x,z,sx:C*dx-S*dz,sz:S*dx+C*dz,lift:lift/H};
    }
    function fitBoot(start,foot,{x,z,sx,sz},hasSole,sn,cs){
      const sole=Y+H*(foot.y-.079),offset=hasSole?0:.019*H;
      for(let i=start*3+1;i<at*3;i+=3){
        let y=Math.max(sole,pos[i]-offset);
        // Roll the whole boot about the ankle before conforming it to
        // the ground. This also carries the sole, laces and their normals.
        if(sn){
          const dy=(y-sole)/H-.079,dz=C*(pos[i+1]-z)-S*(pos[i-1]-x);
          const shift=dz*(cs-1)-dy*sn;
          pos[i-1]-=S*shift;pos[i+1]+=C*shift;
          y+=H*(dy*(cs-1)+dz*sn);
          const nz=C*norm[i+1]-S*norm[i-1],dn=nz*(cs-1)-norm[i]*sn;
          norm[i-1]-=S*dn;norm[i+1]+=C*dn;norm[i]=norm[i]*cs+nz*sn;
        }
        pos[i]=y+sx*(pos[i-1]-x)+sz*(pos[i+1]-z);
      }
    }
    function tilt(a,b,base){
      return Math.abs(a-base)<=maxStep&&Math.abs(b-base)<=maxStep?Math.atan2(a-b,.30):0;
    }
    const patterns=new Map();
    function pattern(first,baseVertex,sides,offset){
      const id=sides*4+offset;
      if(patterns.has(id))return patterns.get(id);
      const indices=[],inks=[],sources=[],copies=new Map();
      let next=at-baseVertex;
      for(let i=0;i<count-first;i++){
        const hash=Math.imul(Math.floor(i/6)+offset+27,0x9e3779b1)>>>0;
        const ink=((hash>>>19)+(i%6>=3&&(hash&1)?1:0))%5;
        const src=ix[first+i]-baseVertex,key=src*5+ink;
        if(!copies.has(key)){
          const dst=inks[src]===undefined?src:next++;
          sources[dst]=src;inks[dst]=ink;copies.set(key,dst);
        }
        indices.push(copies.get(key));
      }
      const layout={indices,inks,sources};
      patterns.set(id,layout);
      return layout;
    }
    const cameras=new Map();
    function camera(gear,fabric,near,side,up,axis,rear,wrap){
      const key=gear.key*16+(near?8:0)+(fabric?Number(wrap):0);
      let part=cameras.get(key);
      if(!part){
        // Assemble once in the shared scratch space. Store only rigid parts.
        const start=at,firstIndex=count;
        const ox=X,oy=Y,oz=Z,c=C,s=S,height=H;
        X=Y=Z=S=0;C=H=1;
        const {mount,hood,ring,L,R,scale}=gear,sides=near?12:7;
        const barrel=fabric?fabric[0]:gear.barrel,ink=0x202329;
        const point=(d,x=0,y=0)=>v(x,y,-d),lens=d=>point(d);
        chassis((d,x=0,y=0)=>point(d*scale,x*scale,y*scale),gear,near);
        const span=hood-mount;
        // Dye only exposed sections. Vertex colours follow the optic, including in photos.
        function sleeve(a,b,ra,rb,offset){
          const first=count,baseVertex=at;
          const radius=u=>ra+(rb-ra)*u;
          const cuts=offset?[0,.4,.68,1]:[0,.17,.48,.6,.75,.86,1];
          solid(lens(a),lens(b),cuts.map(u=>[u,radius(u)]),barrel,sides,true);
          // Split only colour seams. Reuse the same index layout on every frame.
          const layout=pattern(first,baseVertex,sides,offset);
          for(let i=0;i<layout.indices.length;i++)ix[first+i]=baseVertex+layout.indices[i];
          for(let i=0;i<layout.inks.length;i++){
            const a=(baseVertex+layout.sources[i])*3,b=(baseVertex+i)*3;
            if(a!==b){
              pos[b]=pos[a];pos[b+1]=pos[a+1];pos[b+2]=pos[a+2];
              norm[b]=norm[a];norm[b+1]=norm[a+1];norm[b+2]=norm[a+2];
            }
            const c=paint(fabric[layout.inks[i]]);
            colors[b]=c.r*255;colors[b+1]=c.g*255;colors[b+2]=c.b*255;
          }
          at=baseVertex+layout.inks.length;
        }
        if(fabric&&near)sleeve(mount,hood,R*.73,R,0);
        else solid(lens(mount),lens(hood),[[0,R*.73],[.42,R*.87],[1,R]],barrel,sides,true);
        tube(lens(mount+.24*span),lens(mount+.48*span),R*.93,R*.93,ink,sides);
        tube(lens(hood-.11*span),lens(hood+.003),R*1.02,R*1.04,ink,sides);
        if(fabric&&near)sleeve(hood,L,R*1.055,R*1.11,2);
        else solid(lens(hood),lens(L),[[0,R*1.055],[1,R*1.11]],barrel,sides,true);
        const band=hood+.105*(L-hood);
        solid(lens(band),lens(band+Math.min(.011,(L-hood)*.15)),[[0,R*1.082],[1,R*1.09]],ring,sides,true);
        frontGlass(point,gear,near);
        if(near)lensDetail(point,gear);
        part={xyz:pos.slice(3*start,3*at),normal:norm.slice(3*start,3*at),
          color:colors.slice(3*start,3*at),indices:ix.slice(firstIndex,count)};
        for(let i=0;i<part.indices.length;i++)part.indices[i]-=start;
        if(cameras.size>=16)cameras.delete(cameras.keys().next().value);
        cameras.set(key,part);
        X=ox;Y=oy;Z=oz;C=c;S=s;H=height;at=start;count=firstIndex;
      }
      const {xyz,normal,color,indices}=part;
      const x0=X+C*rear.x-S*rear.z,y0=Y+H*rear.y,z0=Z+S*rear.x+C*rear.z;
      const xx=C*side.x-S*side.z,xz=S*side.x+C*side.z;
      const yx=C*up.x-S*up.z,yz=S*up.x+C*up.z;
      const zx=S*axis.z-C*axis.x,zz=-S*axis.x-C*axis.z;
      for(let i=0,j=at*3;i<xyz.length;i+=3,j+=3){
        let x=xyz[i],y=xyz[i+1],z=xyz[i+2];
        pos[j]=x0+xx*x+yx*y+zx*z;
        pos[j+1]=y0+H*(up.y*y-axis.y*z);
        pos[j+2]=z0+xz*x+yz*y+zz*z;
        x=normal[i];y=normal[i+1];z=normal[i+2];
        norm[j]=xx*x+yx*y+zx*z;
        norm[j+1]=up.y*y-axis.y*z;
        norm[j+2]=xz*x+yz*y+zz*z;
      }
      colors.set(color,3*at);
      for(let i=0;i<indices.length;i++)ix[count++]=at+indices[i];
      at+=xyz.length/3;
    }
    // Match the run and tread spacing in Dashu5Scene.flight. Index only
    // stair segments, once, and sample the actual rendered surface for height.
    const ramp=u=>ease(Math.max(0,Math.min(1,u)));
    // First land on the heel, then roll through the toes and recover.
    // Backwards travel reverses the same arc. Angles meet at both ends.
    function bootPitch(t){
      return t<=0?.21*ramp((t+.23)/.23)-.117*(1-ramp((t+1)/.2)):
        .21+.18*ramp(t/.18)-.507*ramp((t-.18)/.61);
    }
    let flights;
    function stairPose(p,floor,base){
      if(!p.gait||typeof Shushan==='undefined'||!Shushan.v5||!Shushan.roads)return;
      // The v5 dataset can stay loaded when changing maps.
      const place=typeof World==='undefined'?null:World.cam?.place;
      if(place!=null&&place!==4&&place!==5)return;
      if(!flights){
        flights=[];
        for(const road of Shushan.roads){
          if(road.kind!=='steps'||road.raised)continue;
          for(let i=1;i<road.points.length;i++){
            const [x,z]=road.points[i-1],[u,v]=road.points[i],length=Math.hypot(u-x,v-z),run=length-5;
            if(run<4)continue;
            const dx=(u-x)/length,dz=(v-z)/length;
            flights.push({x:x+dx*2.5,z:z+dz*2.5,dx,dz,half:road.width/2,run,span:run/Math.ceil(run/.46)});
          }
        }
      }
      for(const {x,z,dx,dz,half,run,span} of flights){
        const side=(Z-z)*dx-(X-x)*dz;
        if(Math.abs(side)>half-.25)continue;
        const d=(X-x)*dx+(Z-z)*dz;
        if(d<-.75||d>run+.75)continue;
        const along=S*dx-C*dz,dir=along<0?-1:1;
        const blend=ramp((Math.abs(along)-.65)/.24)*ramp((half-.25-Math.abs(side))/.24)*
          ramp((Math.min(d,run-d)+.75)/.68)*ramp((p.gait||0)/.38);
        if(!blend)continue;
        // An ankle sits just behind the middle of a boot. Alternate support
        // by tread number, not by the flat-ground stride clock.
        const q=(d+.056*dir)/span-.5,k=Math.round(q),u=q-k+.5;
        const tread=i=>{
          const c=(i+.5)*span-d;
          const a=floor(X+dx*(c-.14),Z+dz*(c-.14)),b=floor(X+dx*(c+.14),Z+dz*(c+.14));
          const grade=(b-a)/.28,h=(a+b)/2;
          return {y:h-.056*dir*grade,grade,h};
        };
        const back=tread(k-1),support=tread(k),front=tread(k+1);
        if(!(Math.abs(support.h-base)<.37&&Math.abs(front.h-back.h)<.78&&Math.abs(front.h-back.h)>.025))continue;
        const height=support.h+(u-.5)*(u<.5?support.h-back.h:front.h-support.h);
        return {dx,dz,dir,span,u,blend,back,front,support,base:base+blend*(height-base),
          leg:k%2?-1:1,phase:q*dir*Math.PI};
      }
    }
    function climb(st,s,foot,knee,hip,contact,walk){
      const {leg,dx,dz,dir,span,back,front,support,u,blend,base}=st;
      const swing=leg!==s;
      // Lift before passing the first riser, settle after passing the last.
      // Reverse the same motion downhill. The supporting sole stays planted.
      const travel=ramp((u-.107)/.786),lift=front.y>=back.y?ramp(u/.57):1-ramp((1-u)/.57);
      const arc=swing?(.068+.077*Math.abs(front.y-back.y))*Math.sin(u*Math.PI)**2:0;
      const h=swing?back.y+(front.y-back.y)*lift+arc:support.y;
      const grade=swing?back.grade+(front.grade-back.grade)*travel:support.grade;
      const a=(.5-u+(swing?2*travel-1:0))*span,r=s*.126*dir;
      const wx=a*dx-r*dz,wz=a*dz+r*dx;
      foot.lerp(v(C*wx+S*wz,.081+h-base,-S*wx+C*wz),blend);
      if(contact){
        contact.x=X+C*foot.x-S*foot.z;contact.z=Z+S*foot.x+C*foot.z;
        contact.sx+=(dx*grade-contact.sx)*blend;contact.sz+=(dz*grade-contact.sz)*blend;
      }
      // Solve the two links in the sagittal plane; never stretch the shin
      // by the full height of a newly crossed riser.
      const y=foot.y-hip.y,z=foot.z-hip.z,d=Math.max(.05,Math.hypot(y,z));
      const bend=Math.sqrt(Math.max(.004,.44*.44-d*d*.25))/d;
      knee.lerp(v(s*.122,hip.y+y*.5-z*bend,hip.z+z*.5+y*bend),blend*walk);
    }
    function body(p,lod,floor,base,style,kit,gear){
      const near=lod===2,mid=lod>0;
      const sides=style?12:near?8:mid?6:4,limb=near?7:mid?5:4;
      const posed=style&&p.posed,k=(p.pose??p.id+1)&7;
      const rider=p.rider,stairs=posed||rider?null:stairPose(p,floor,base);
      if(stairs)Y+=stairs.base-base;
      const stridePhase=(p.step||0)-(p.strideOffset||0)+(p.footLead||0);
      const phase=stairs?(stairs.blend===1?stairs.phase:stridePhase+stairs.blend*
        Math.atan2(Math.sin(stairs.phase-stridePhase),Math.cos(stairs.phase-stridePhase))):stridePhase;
      const active=!posed&&!rider,walk=active?p.gait||0:0,step=Math.sin(phase),contactPhase=Math.cos(phase);
      const lift=active?ease(p.lift||0):0,low=active?ease(p.stance||0):0;
      // The run is a continuous blend. Keep both hands on the camera
      // except for a deliberate signal with the support hand.
      const run=walk*(p.sprint||0)*(1-lift)*(1-low)*(1-(stairs?.blend||0));
      const signal=active?(p.signal||0)*(1-lift):0;
      const rest=(1-lift)*(1-walk),look=active?(p.look||0)*(1-lift):0;
      const review=active?ease(p.review||0)*rest:0;
      const weight=active?rest*((k%2?1:-1)*.024+.032*look):0;
      // Bend at the hips on low shots. Keep the sole on its terrain sample
      // and let the elbows settle towards the knees as the pelvis moves back.
      const seat=.175*low;
      const flat=1-(stairs?.blend||0),travel=walk*(1-low)*flat;
      const facing=p.forward??1,sideways=p.strafe||0;
      // The hips settle a moment after landing. Keep the tread-locked
      // height and existing stair contacts when blending onto a staircase.
      const settle=step-.15*contactPhase*flat;
      const b=rider?rider.height-.813:-.041*lift-(.016+.021*flat)*(walk-run)*settle*settle+
        run*(.076*settle*settle-.034)-.542*low-.012*review;
      const balance=travel*(contactPhase+.14*step),pivot=travel*step*facing;
      const cycle=phase/Math.PI+.5;
      const team=p.team?0xbc4838:0x3576a3;
      const jacket=p.duty==='warden'?0x42705a:kit?kit.coat:style?style[0]:p.team?0x756050:0x485e59;
      const light=kit?kit.sleeve:style?style[1]:p.team?0x987d60:0x63847b;
      const pant=kit?kit.pants:style?style[2]:0x41443b,boot=kit?.gear==='plush'?kit.accent:0x27251e,bag=kit?kit.strap:0x2a3229;
      const skin=style?style[3]:kit?styles[k][3]:0xb78361,ink=0x24262a;
      // The ankle follows the floor at each foot, not just the hip height.
      for(const s of [-1,1]){
        const q=cycle+(s<0?1:0),t=q-2*Math.floor(q/2)-1;
        const reach=(walk-run)*stride(t)+run*s*step/2.55;
        // A side step opens the stance, but never crosses the ankles.
        const across=sideways*reach,spread=.126-.027*travel*Math.abs(facing);
        const x=posed?s*(.128+(k%4)*.011):s*spread-across*(s*across>0?.125:.44);
        const z=posed?s*style[6]*.32:s*(k%2?-.08:.093)*(1-walk)+reach*facing;
        const swing=Math.max(0,-s*contactPhase);
        // Short contact and a folded trailing leg on recovery. Both
        // feet briefly leave the road between alternating footfalls.
        const airborne=Math.max(0,.59-s*contactPhase);
        const rise=(.071+.024*s*step*facing)*swing*swing*(walk-run)+run*airborne*(.15+.091*s*step);
        const roll=facing<0?(t>0?1-t:-1-t):t;
        const angle=mid&&travel?travel*Math.abs(facing)*bootPitch(roll)+.23*run*swing:0;
        const sn=Math.sin(angle),cs=Math.cos(angle);
        const foot=v(x,.081+rise,z);
        const aligned=stairs?.blend===1;
        const ankle=rider||aligned?0:plant(foot,floor,base),tx=(posed?.034:.016)*s;
        const contact=mid&&!rider?(aligned?{sx:0,sz:0,lift:0}:bootSupport(foot,tx,floor,base+H*ankle)):null;
        const ground=ankle+(contact?.lift??0);
        const paw=near&&kit?.gear==='plush',tip=paw?.235:.166;
        foot.y+=ground+Math.max(0,sn*tip,-sn*.076);
        const knee=v(s*(.122+.05*low)-across*.16,.476+b*.24+rise*.42+ground*.5,foot.z*.55-.068-rise*.5-.21*low);
        const hip=v(s*.083+weight+.023*balance,.877+b+s*.008*balance,.03+seat+s*.022*pivot);
        if(travel){
          // Bend the two links as the heel recovers. The knee travels
          // ahead of the swinging ankle, even in a walking shuffle.
          const dy=hip.y-foot.y,dz=hip.z-foot.z;
          const d2=Math.max(.001,dy*dy+dz*dz),link=.406+.009*run;
          const bend=Math.sqrt(Math.max(.002,link*link/d2-.25));
          knee.x+=travel*((hip.x+foot.x)*.5+.012*s-knee.x);
          knee.y+=travel*((hip.y+foot.y)*.5+dz*bend-knee.y);
          knee.z+=travel*((hip.z+foot.z)*.5-dy*bend-knee.z);
        }
        if(stairs)climb(stairs,s,foot,knee,hip,contact,walk);
        if(rider?.pedalPhase!=null){
          // The ankle tracks the crank. Bend the knee forwards in the
          // sagittal plane so both legs keep their length on each stroke.
          const phase=rider.pedalPhase;
          foot.set(s*.15,.41-s*.165*Math.sin(phase),-.10-s*.165*Math.cos(phase));
          const dy=foot.y-hip.y,dz=foot.z-hip.z,d=Math.hypot(dy,dz);
          const bend=Math.sqrt(Math.max(0,.39**2-d*d/4))/d;
          knee.set(s*.15,hip.y+dy*.5-dz*bend,hip.z+dz*.5+dy*bend);
        }else if(rider){
          const spread=rider.bike?(rider.pilot?.15:.225):.136;
          knee.set(s*spread,.847+b,-.335);
          foot.set(s*spread,rider.bike?(rider.pilot?.325:.419):.469+b,rider.bike?(rider.pilot?-.23:-.12):-.288);
        }
        if(mid){
          // Knee reinforcement and ankle gathers are part of the trouser leg.
          const panel=kit?.trim??pant;
          solid(knee,hip,near?[[0,.071,.078,.75],[.13,.078,.084],[.19,.082,.087,.82],
            [.43,.087,.095],[.75,.092,.099],[1,.083,.094,.57]]:
            [[0,.073],[.48,.088],[1,.106,.106,.68]],pant,limb);
          solid(foot,knee,near?[[0,.055,.058,.59],[.14,.073,.068],[.21,.061,.064,.78],
            [.31,.07,.073],[.63,.077,.083],[.85,.071,.076,.8],[1,.075,.079]]:
            [[0,.059],[.55,.077],[1,.074,.078,.8]],pant,limb);
          if(kit?.gear==='plush'){
            solid(toward(foot,knee,.11),toward(foot,knee,.37),
              [[0,.076],[.26,.089],[.81,.09],[1,.076]],kit.collar,limb);
          }else if(near){
            const pocket=t=>toward(knee,hip,t).add(v(.083*s,0,-.005));
            solid(pocket(.29),pocket(.61),[[0,.012,.055,.55],[.16,.021,.069],[1,.021,.067]],pant,6);
            solid(pocket(.54),pocket(.62),[[0,.026,.069,.77],[1,.025,.068]],panel,6);
          }
          const bootStart=at;
          const back=foot.clone().add(v(0,-.023,.07)),toe=foot.clone().add(v(tx,-.037,-.186));
          solid(back,toe,[[0,.051,.036],[.34,.069,.053],[.82,.065,.029],[1,.047,.018]],boot,limb);
          for(let i=bootStart*3+1;i<at*3;i+=3)pos[i]=Math.max(Y+H*(foot.y-.057),pos[i]);
          if(paw){
            for(const side of [-1,0,1]){
              const tip=toe.clone().add(v(side*.039,0,.017));
              tube(tip,tip.clone().add(v(0,-.009,side?-.044:-.062)),.026,.016,kit.accent,6);
            }
          }
          if(near&&!paw){
            const heel=back.clone().add(v(0,-.044,0)),tip=toe.clone().add(v(0,-.024,0));
            solid(heel,tip,[[0,.056,.013],[.4,.074,.014],[.84,.069,.014],[1,.049,.012]],0x796b56,8);
            tube(toward(foot,knee,.03),toward(foot,knee,.1),.065,.067,boot,7);
            for(const u of [.53,.61]){
              const pt=toward(back,toe,u).add(v(0,.05-(u-.53)*.14,0));
              tube(pt.clone().add(v(-.046,-.006,.008)),pt.add(v(.046,-.006,-.008)),.004,.004,0x90846c,4);
            }
          }
          if(contact)fitBoot(bootStart,foot,contact,near&&!paw,sn,cs);
        }else{
          foot.y-=.081;
          const start=at;
          solid(foot,hip,[[0,.065],[.5,.08],[1,.11]],pant,4);
          // Reuse the middle ring for a bent knee in the distant silhouette.
          if(walk&&at===start+12){
            const bend=ramp(walk/.45);
            const dx=(knee.x-(foot.x+hip.x)*.5)*bend,dz=(knee.z-(foot.z+hip.z)*.5)*bend;
            const dy=(knee.y-(foot.y+hip.y)*.5)*bend;
            for(let i=(start+4)*3;i<(start+8)*3;i+=3){
              pos[i]+=C*dx-S*dz;pos[i+1]+=H*dy;pos[i+2]+=S*dx+C*dz;
            }
          }
        }
      }
      // Transfer weight to the planted foot, then counter-rotate the torso.
      // Feet and contact shadows stay in the original frame.
      const sway=.019*walk*(contactPhase+.27*step)*(1-low)+weight;
      const armSwing=walk*(step-.21*contactPhase)*facing*(1-lift);
      const twist=-(.127+.043*run)*armSwing+.21*lift+.20*look;
      X+=C*sway-S*seat;Z+=S*sway+C*seat;
      const slope=active ? .054*walk+.184*run+.126*lift+.237*low+.055*review+.013*armSwing*contactPhase : 0;
      waist=.877+b;
      lean=slope;
      if(twist){
        const c=C,ct=Math.cos(twist),st=Math.sin(twist);
        C=c*ct-S*st;S=S*ct+c*st;
      }
      const h=1.39+b;
      // Insulated coats already supply a full torso, including their lining.
      if(!kit?.signature)solid(v(0,.818+b,.038),v(0,h+.095,-.058),
        near?[[0,.179,.131,.63],[.052,.195,.146],[.11,.203,.153],[.21,.183,.135,.82],
          [.29,.189,.138],[.42,.173,.136,.89],[.72,.21,.149],[.83,.219,.142],
          [.85,.221,.14,.95,light],[.91,.209,.128,1,light],[1,.105,.09,.62,light]]:
        mid?[[0,.187,.139,.78],[.13,.201,.15],[.41,.176,.13],[.78,.216,.15],[.92,.21,.124,1,light],[1,.108,.09,.7,light]]:
        [[0,.185,.14],[.8,.223,.15],[1,.11,.1]],jacket,sides);
      // Fitted pack with a fabric lid and an inset front organiser.
      const trim=kit?.trim??team;
      solid(v(0,.953+b,.181),v(0,h+.026,.093),
        mid?[[0,.117,.062,.62],[.1,.154,.101],[.65,.158,.106],[.69,.162,.112,.65,trim],
          [.9,.149,.095,1,trim],[1,.104,.069,.66,trim]]:[[0,.128,.073],[1,.151,.096]],bag,near?10:mid?6:4);
      if(near){
        solid(v(0,1+b,.254),v(0,1.217+b,.216),
          [[0,.095,.023,.65],[.12,.121,.048],[.82,.12,.047],[1,.099,.033,.58]],trim,8);
        tube(v(-.093,1.166+b,.265),v(.093,1.166+b,.265),.005,.005,bag,5);
        tube(v(-.085,1.166+b,.267),v(-.092,1.137+b,.278),.005,.004,kit?.accent??team,5);
        for(const s of [-1,1]){
          const start=v(s*.074,1.197+b,.255),end=v(s*.074,1.358+b,.207);
          solid(start,end,[[0,.016,.007],[1,.015,.007]],bag,5);
          solid(toward(start,end,.18),toward(start,end,.35),[[0,.021,.012],[1,.021,.012]],0x111b1e,5);
        }
        if(!kit)for(const s of [-1,1]){
          tube(v(.14*s,h+.04,.097),v(.146*s,h+.047,-.138),.033,.037,bag,5);
          tube(v(.146*s,h+.047,-.138),v(.114*s,1.047+b,-.123),.036,.029,bag,5);
        }
      }
      const hy=1.605+b+.015*(travel-2*run)*settle*settle*(1-lift),hz=-.064-slope*(hy-waist)-.023*lift;
      const aimPitch=Math.max(-.78,Math.min(.78,p.pitch||0));
      const tilt=active?aimPitch*(.67+.17*lift)-.055*walk-.50*review:0;
      // Clothing follows the spine. Keep the head and all camera parts rigid.
      if(style)clothing(b,jacket,light,team,bag,k,kit);
      lean=0;
      const shoulderZ=-.047-slope*(h-waist);
      if(mid)tube(v(0,h+.03,shoulderZ),v(0,hy-.042,hz),.077,.067,skin,7);
      const oldX=X,oldZ=Z,oldC=C,oldS=S;
      const faceYaw=p.yaw+look-.026*armSwing;
      C=Math.cos(faceYaw);S=Math.sin(faceYaw);
      X+=(S-oldS)*hz;Z+=(oldC-C)*hz;
      if(style){
        face(p,hy,hz,team,skin,kit?kit.hair:style[4],kit,tilt);
      }else{
        const ct=Math.cos(tilt),st=Math.sin(tilt);
        const f=(x,y,d)=>v(x,hy+y*ct+d*st,hz-d*ct+y*st);
        solid(f(0,-.117,.018),f(0,.105,0),
          mid?[[0,.054,.063],[.29,.094,.108],[.75,.098,.115],[1,.077,.075]]:[[0,.075],[1,.12]],skin,sides);
        if(mid){
          solid(f(0,-.071,-.045),f(0,.08,-.05),[[0,.09,.052],[.53,.104,.081],[1,.077,.064]],kit?.hair??0x2c261e,sides);
          tube(f(0,-.028,.113),f(0,-.022,.144),.021,.012,skin,4);
        }
        if(kit?.signature){
          winterHat(f,kit,false);
        }else{
          const wide=kit?.hat==='safari'||kit?.hat==='bucket',crown=kit?.crown??team;
          solid(f(0,.04,0),f(0,.146,-.007),mid?[[0,.112,.135],[.7,.104,.116],[1,.065,.079]]:[[0,.12],[1,.076]],crown,sides);
          if(wide||mid&&kit?.hat!=='knit'){
            const r=wide?(kit.hat==='safari'?.206:.165):.099,d=wide?0:.11;
            solid(f(0,.04,d),f(0,.057,d),[[0,r,r,.65],[1,r*.95,r]],crown,mid?8:5);
          }else tube(f(0,.052,.063),f(0,.047,.16),.024,.014,crown,4);
          if(mid&&kit){
            for(const s of [-1,1])
              tube(f(.015*s,0,.109),f(.052*s,.003,.095),.006,.004,kit.hair,4);
          }
        }
      }
      X=oldX;Z=oldZ;C=oldC;S=oldS;
      if(!style&&kit){
        lean=slope;
        if(kit.signature)winterCoat((x,y,z)=>v(x,y+b,z),kit,team,false);
        else if(mid){
          tube(v(0,h-.015,-.052),v(0,h+.102,-.052),.149,.109,kit.collar,6);
          for(const s of [-1,1]){
            tube(v(.12*s,h+.053,.093),v(.136*s,h+.064,-.145),.028,.027,kit.strap,5);
            tube(v(.136*s,h+.064,-.145),v(.118*s,h-.255,-.153),.027,.018,kit.strap,5);
          }
        }
        lean=0;
      }
      if(p.duty){
        // The patrol carries a waterproof field book in place of a lens.
        // Hands and book share one local frame, including the greeting.
        const rise=.012*Math.sin(phase),y=1.11+b+rise;
        const page=(x,y,z,w,d,l,color)=>solid(v(x,y,z),v(x,y+d,z),[[0,w,l],[1,w,l]],color,8,false,housing);
        const tint=p.duty==='warden'?0xf7aa42:p.duty==='doctor'?0x2d796e:p.duty==='ranger'?0xe1a357:0xb96337;
        page(-.035,y-.108,-.326,.14,.223,.021,tint);
        page(-.035,y-.092,-.35,.12,.192,.006,0xf6ecd7);
        page(-.035,y+.08,-.358,.045,.027,.006,0x46595b);
        for(let i=0;i<3;i++)page(-.041,y+.035-i*.036,-.357,.082,.004,.003,0x8a958b);
        for(const s of [-1,1]){
          const wave=s===1?signal:0;
          const hand=v(s*.119-.035+.235*wave,y-.018+.443*wave,-.345+.09*wave);
          if(s===1&&p.duty==='warden'){
            const x=.084+.235*wave,z=-.345+.09*wave;
            tube(hand,v(x,y+.22+.443*wave,z),.015,.015,0x293d37,7);
            const center=y+.292+.443*wave;
            tube(v(x,center,z+.012),v(x,center,z-.009),.148,.148,0xfff2db,12);
            tube(v(x,center,z-.009),v(x,center,z-.02),.129,.129,0xb93029,12);
            page(x,center-.024,z-.023,.092,.048,.004,0xfff8ee);
            for(const side of [-1,1]){
              tube(v(.109*side,h+.051,-.115),v(.116*side,h-.214,-.16),.026,.023,0xf6bd50,6);
              tube(v(.114*side,h-.076,-.16),v(.115*side,h-.123,-.165),.028,.028,0xf9eed0,6);
            }
          }
          const elbow=v(s*(.235+.08*wave),y-.078+.178*wave,-.071);
          const shoulder=v(s*.188,h,-.05);
          tube(shoulder,elbow,.088,.068,jacket,limb);
          tube(toward(shoulder,elbow,.32),toward(shoulder,elbow,.48),.09,.087,tint,limb);
          tube(elbow,hand,.071,.037,light,limb);
          tube(toward(elbow,hand,.82),hand,.046,.042,skin,limb);
          solid(hand,hand.clone().add(v(.013,.043+.05*wave,-.026)),[[0,.039],[1,.031]],skin,limb);
        }
        return;
      }
      if(rider){
        // Seated observers stow gear. The driver's hands meet the controls.
        for(const s of [-1,1]){
          const shoulder=v(s*.188,h,-.05);
          const hand=rider.pilot?v(s*(rider.bike?.28:.181),rider.bike?1.06:1.265+b,rider.bike?-.44:-.48):v(s*.165,.99+b,-.292);
          const elbow=v(s*.263,rider.pilot?1.11+b:1.115+b,rider.pilot?-.209:-.03);
          tube(shoulder,elbow,.092,.078,jacket,limb);
          tube(elbow,hand,.076,.044,light,limb);
          tube(toward(elbow,hand,.84),hand,.052,.046,skin,limb);
          tube(toward(shoulder,elbow,.28),toward(shoulder,elbow,.52),.097,.092,team,limb);
        }
        return;
      }
      // A single optic axis. Both hands follow the body and the support
      // point on the lens. Long lenses change length and support position.
      const {L,R,scale,mount,support}=gear;
      const carry=styles[k],arc=4*lift*(1-lift);
      const dip=.042*walk*Math.sin(phase*2-.7)+run*(.14+.035*Math.sin(phase*2))-.22*signal;
      const pitch=(carry[8]+dip)*(1-lift)+lift*aimPitch-(.31+carry[8])*review+.095*arc;
      const aim=posed?style[7]:(.051*armSwing+carry[7]*.68*(1-lift))*(1-review)-twist*lift;
      const ca=Math.cos(aim),sa=Math.sin(aim),cp=Math.cos(pitch),sp=Math.sin(pitch);
      const axis=v(sa*cp,sp,-ca*cp),up=v(-sa*sp,cp,ca*sp);
      // Seat the eyecup on the right eye, not the optical axis on the nose.
      // The lift arcs out past the jacket before the last pull to the face.
      const rear=v(posed?-.09*aim:.032-aim*.107+.016*step*walk,
        1.137+b+.085*run+.017*walk*Math.cos(phase*2-.63)+((k%3)-1)*.044+.135*review,
        -.308-slope*.29-.108*arc-.154*review);
      if(lift){
        const relief=kit?.hat==='hood' ? .174 : kit?.glasses ? .136 : .119;
        const d=relief*Math.cos(tilt),sn=Math.sin(twist),cs=Math.cos(twist);
        const eye=v(.032*cs-d*sn,hy+relief*Math.sin(tilt),hz-d*cs-.032*sn);
        eye.addScaledVector(axis,.021*scale).addScaledVector(up,-.061*scale);
        rear.lerp(eye,lift);
      }
      const lens=d=>rear.clone().addScaledVector(axis,d);
      const fabric=p.wrap&&typeof Wardrobe!=='undefined'?Wardrobe.wraps?.[p.wrap]?.tones:null;
      const barrel=fabric?fabric[0]:gear.barrel;
      const side=mid?v(ca,0,sa):null;
      const point=mid?((d,x=0,y=0)=>lens(d).addScaledVector(side,x).addScaledVector(up,y)):null;
      const grip=mid&&scale!==1?((d,x=0,y=0)=>point(d*scale,x*scale,y*scale)):point;
      if(mid){
        camera(gear,fabric,near,side,up,axis,rear,p.wrap);
        if(style)straps(grip,h,lift,kit,shoulderZ);
      }else{
        tube(rear,lens(mount),.106*scale,.098*scale,ink,sides);
        tube(lens(mount),lens(L),R*.75,R*1.1,barrel,5);
      }
      for(const s of [-1,1]){
        const shoulder=v(s*.196,h+.036*lift+s*.015*balance,shoulderZ-.023*lift-s*.023*armSwing);
        const hand=mid?(s===1?grip(.048,.096,0):point(support,-.044,-R)):
          s===1?lens(.047).add(v(.09*scale,0,0)):lens(support).addScaledVector(up,-R).add(v(-.046,0,0));
        const pointUp=s===-1&&signal;
        let palm=point;
        if(pointUp){
          const delta=v(-.36,h+.35,shoulderZ-.439).sub(hand).multiplyScalar(signal);
          delta.x-=.165*signal*(1-signal)*4;
          hand.add(delta);
          if(style)palm=(d,x,y)=>{
            const aim=point(d,x,y).add(delta);
            // Extend the index and fold the other three fingers.
            return aim.lerp(v(hand.x+(d-support)-.018,hand.y+(x+.044)*.69+(y+R)*.42,
              hand.z-(x+.044)*.77-(d>support+.022?.064:0)),signal);
          };
        }
        const dir=hand.clone().sub(shoulder),d=dir.length();dir.normalize();
        const bend=v(s*(.42+.17*arc+.12*walk-(s<0?.17:.08)*lift),-1,.08+.13*lift-s*.20*armSwing);
        bend.addScaledVector(dir,-dir.dot(bend)).normalize();
        const elbow=toward(shoulder,hand,.52).addScaledVector(bend,Math.sqrt(Math.max(.002,.307**2-d*d*.25)));
        const padded=kit?.gear==='puffer';
        if(padded&&mid){
          solid(shoulder,elbow,[[0,.088],[.17,.111],[.43,.098],[.52,.087],[.7,.104],[.95,.09],[1,.078]],light,limb);
          solid(elbow,hand,[[0,.078],[.14,.092],[.28,.077],[.45,.085],[.58,.071],[.72,.078],[.85,.055],[1,.041]],jacket,limb);
        }else if(mid){
          // Shape the shoulder, elbow and sleeve folds as continuous sections.
          const seam=kit?.signature?jacket:light;
          solid(v(s*.163,shoulder.y+.069,shoulder.z+.004),toward(shoulder,elbow,1.04),
            near?[[0,.038,.043,.82,seam],[.13,.075,.082,1,seam],[.29,.09,.094,1,seam],
              [.41,.089,.09,.83,seam],[.43,.088,.087],[.72,.078,.079],
              [.84,.071,.075,.76],[.9,.077,.078],[1,.059,.066,.7]]:
              [[0,.049],[.28,.093],[.77,.079],[1,.065,.065,.78]],jacket,limb);
          solid(toward(elbow,hand,-.1),toward(elbow,hand,.94),
            near?[[0,.05,.051,.73],[.105,.075,.077],[.26,.073,.074],[.39,.064,.066,.79],
              [.48,.069,.069],[.71,.06,.062,.88],[.8,.063,.061],[1,.044,.046,.7]]:
              [[0,.058],[.21,.074],[1,.045,.046,.72]],jacket,limb);
        }else{
          tube(shoulder,elbow,.084,.069,jacket,limb);
          tube(elbow,hand,.072,.042,light,limb);
        }
        if(mid){
          // One woven team band; keep the opposite sleeve free for the shoulder panel.
          if(s<0){
            const a=padded?shoulder:v(s*.163,shoulder.y+.069,shoulder.z+.004);
            const stop=toward(shoulder,elbow,1.04);
            const r=padded?.109:near?.092:.097;
            solid(toward(a,stop,.46),toward(a,stop,.59),
              [[0,r,r,1,team],[.79,r-.004,r-.004,1,team],[.81,r-.004,r-.004],[1,r-.005,r-.005]],
              kit?.collar??light,limb,true);
          }
          tube(toward(elbow,hand,.845),toward(elbow,hand,.919),.052,.048,bag,limb);
          solid(toward(elbow,hand,.90),hand.clone().addScaledVector(dir,.026),
            [[0,.042],[.69,.041],[1,.026]],skin,limb);
          if(style){
            tube(toward(elbow,hand,.79),toward(elbow,hand,.867),.058,.053,trim,7);
            fingers(s,s===1?grip:palm,support,R,skin);
            if(kit&&s<0){
              solid(palm(support-.05,-.046,-R),palm(support+.054,-.044,-R),
                [[0,.02],[.28,.046],[.85,.04],[1,.019]],skin,8);
              tube(palm(support,-R-.005,-.034),palm(support+.014,-R-.002,-.003),.015,.011,skin,7);
            }
          }
        }
      }
      return stairs;
    }
    function upload(attribute,used){
      attribute.clearUpdateRanges();attribute.addUpdateRange(0,used);attribute.needsUpdate=true;
    }
    // Bound each moving body and lens in world units. Avoid rescanning
    // every vertex in the eight-person buffer for each autofocus test.
    const bounds=new T.Sphere();
    // Vertex colours and indices stay on the GPU during motion. Re-upload
    // them only when a slot changes appearance, detail level or topology.
    const slots=Array.from({length:cap},()=>({box:new T.Box3(),sphere:new T.Sphere(new T.Vector3(),1.65)}));
    let degenerate=false,previous=-1,topology=0;
    function update(list,floor){
      let changed=previous!==list.length||degenerate,slot=0;
      degenerate=false;
      bounds.makeEmpty();
      count=at=0;shadow.count=0;
      if(list.length>cap)throw new RangeError('At most eight photographers per frame');
      // Expand only for a close view or a photo. Every capped solid has 2V-4
      // triangles and all eight slots together fit a Uint16 index buffer.
      if(pos.length<cap*portraitVerts*3&&list.some(p=>p.portrait||(p.mine&&p.skin)||p.lod===2))
        mesh.geometry=buffers(portraitVerts,portraitVerts*2);
      for(const p of list){
        const selected=p.skin&&typeof Wardrobe!=='undefined'?Wardrobe.skins.find(s=>s.id===p.skin):null;
        const style=(p.portrait||selected&&(p.mine||p.lod===2))?styles[(p.pose??p.id+1)&7]:null;
        const kit=selected;
        const entry=slots[slot++],lod=style?2:p.lod,pose=(p.pose??p.id+1)&7;
        const gear=optics(p),seated=!!p.rider;
        if(entry.kit!==kit||entry.lod!==lod||entry.pose!==pose||entry.style!==style||
           entry.gear!==gear||entry.wrap!==p.wrap||entry.team!==p.team||entry.seated!==seated||entry.duty!==p.duty){
          changed=true;
          Object.assign(entry,{kit,lod,pose,style,gear,wrap:p.wrap,team:p.team,seated,duty:p.duty});
        }
        const turn=p.yaw+(style&&p.posed?style[6]:0);
        H=style&&p.posed?style[5]:1;
        X=p.x;Z=p.z;Y=p.rider?.base??floor(X,Z);C=Math.cos(turn);S=Math.sin(turn);
        if(p.rider&&!p.rider.bike){
          H=kit?.gear==='polar'||kit?.gear==='plush'?.74:.83;
          Y+=(1-H)*p.rider.height;
        }
        const base=Y;
        Y+=p.hop||0;
        entry.sphere.center.set(X,Y+1,Z);
        bounds.union(entry.sphere);
        entry.first=at*3;entry.start=count;
        const stairs=body(p,lod,floor,base,style,kit,gear);
        entry.end=at*3;entry.stop=count;
        entry.box.makeEmpty();
        Y=base;
        if(p.rider)continue;
        if(stairs){
          // A single smooth contact plane spans the local grade. Sampling
          // four neighbouring risers independently made the shadow flicker.
          const slope=(stairs.front.h-stairs.back.h)/(2*stairs.span);
          stamp.position.set(p.x,stairs.base+.022,p.z);
          stamp.rotation.set(Math.atan(slope*stairs.dz)-Math.PI/2,0,Math.atan(slope*stairs.dx),'ZXY');
        }else{
          stamp.position.set(X,Y+.022,Z);
          stamp.rotation.set(tilt(floor(X,Z+.15),floor(X,Z-.15),base)-Math.PI/2,0,
            tilt(floor(X+.15,Z),floor(X-.15,Z),base),'ZXY');
        }
        stamp.updateMatrix();
        shadow.setMatrixAt(shadow.count++,stamp.matrix);
      }
      if(at*3>pos.length||count>ix.length)throw new Error('Photographer geometry capacity exceeded');
      mesh.visible=shadow.visible=!!at;geo.setDrawRange(0,count);
      geo.boundingSphere=bounds;
      previous=list.length;
      if(at){
        upload(geo.attributes.position,at*3);
        upload(geo.attributes.normal,at*3);
        if(changed||degenerate){
          upload(geo.attributes.color,at*3);
          upload(geo.index,count);
          topology++;
        }
        shadow.instanceMatrix.needsUpdate=true;
      }
      return count/3+shadow.count*2;
    }
    function hide(){mesh.visible=shadow.visible=false}
    // Photographers share a draw call. A ray through the gap between two
    // players can hit the batch sphere even when both are metres away.
    // Bound the posed vertices (including gear) once on the first such ray.
    const hit=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    const identity=new T.Matrix4();
    // Scan only the active float range, without creating subarrays or
    // calling expandByPoint for each vertex of the detailed outfits.
    function fit(box,first,end){
      let x=Infinity,y=x,z=x,X=-Infinity,Y=X,Z=X;
      for(let i=first;i<end;i+=3){
        const u=pos[i],v=pos[i+1],w=pos[i+2];
        if(u<x)x=u;if(u>X)X=u;
        if(v<y)y=v;if(v>Y)Y=v;
        if(w<z)z=w;if(w>Z)Z=w;
      }
      box.min.set(x,y,z);box.max.set(X,Y,Z);box.expandByScalar(1e-7);
    }
    function reaches(ray,box,far){
      return box.containsPoint(ray.origin)||
        ray.intersectBox(box,hit)&&hit.distanceToSquared(ray.origin)<=far*far;
    }
    // Indices for each solid are consecutive, including the camera and
    // lens. Cache only the index spans. Refit the actual posed positions
    // lazily on the first ray to reach each group after movement.
    const span=48*3;
    function blocks(probe){
      if(!mesh.visible||!probe.layers.test(mesh.layers))return false;
      if(!mesh.matrixWorld.equals(identity)||mesh.material!==mat||mat.side!==T.FrontSide)
        return probe.intersectObject(mesh,false).length>0;
      const {ray,near,far}=probe;
      if(!ray.intersectsSphere(bounds))return false;
      for(let i=0;i<previous;i++){
        const entry=slots[i],{box,first,end,start,stop}=entry;
        if(first===end||previous>1&&!ray.intersectsSphere(entry.sphere))continue;
        if(box.isEmpty()){fit(box,first,end);entry.fitted=0}
        if(!reaches(ray,box,far))continue;
        const parts=entry.parts??=[];
        for(let j=0,offset=start;offset<stop;j++,offset+=span){
          const part=parts[j]??={box:new T.Box3()},limit=Math.min(stop,offset+span);
          if(j>=entry.fitted){
            if(part.version!==topology){
              let lo=Infinity,hi=-1;
              for(let k=offset;k<limit;k++){
                const v=ix[k];
                if(v<lo)lo=v;if(v>hi)hi=v;
              }
              part.first=lo*3;part.end=(hi+1)*3;part.version=topology;
            }
            fit(part.box,part.first,part.end);entry.fitted++;
          }
          if(!reaches(ray,part.box,far))continue;
          // Preserve the exact front faces and near/far limits of Mesh.raycast.
          for(let k=offset;k<limit;k+=3){
            a.fromArray(pos,ix[k]*3);b.fromArray(pos,ix[k+1]*3);c.fromArray(pos,ix[k+2]*3);
            if(!ray.intersectTriangle(a,b,c,true,hit))continue;
            const distance=hit.distanceTo(ray.origin);
            if(distance>=near&&distance<=far)return true;
          }
        }
      }
      return false;
    }
    return {update,hide,blocks};
  }
  return {create,rig,optics};
})();
