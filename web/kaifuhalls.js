// The Kaifu courtyard fits a short walk. +Z faces the entrance and the pond.
// Keep openings in the side walls and all three archways on the central axis.
const KaifuHalls=(()=>{
  const innerGate=-5.75;
  const wings=[[-30,12.6],[-14,13.8],[10,13.8]],twin=12.5;
  const pines=[[22,30,7.2],[17,34,4.3],[20,23,5],[24,20,7.9],[8,11,5],
    [11,6,7.3],[15,2,5.7],[10,-4,4],[12.8,-9,6.1],[13,-17,8],[16,-23,5.5]];
  function floor(x,z){
    if(Math.abs(x)<12.6&&Math.abs(z+30)<=8.5)return 1.42;
    if(Math.abs(x)<=4.5&&z> -21.5&&z< -17.7)return 1.42*(-z-17.7)/3.8;
    return 0;
  }
  function blocked(x,z){
    const a=Math.abs(x),d=Math.abs;
    if(a>28.1||d(z)>40.5)return false;
    if(d(a-27)<.65&&d(z)>1.72&&d(z)<39.45||d(z+39)<.65&&a<27.55||
       d(z-37)<.72&&a>=5.8&&a<27.5)return true;
    const nave=d(z+30);
    if(a<12.85&&nave<8.78){
      if(a>12.24||z< -37.92||z> -21.68&&a>4.19)return true;
      if(d(a-10)<.56&&nave<5.35||a<10&&z< -34.56||a>1.86&&a<10&&d(z+25)<.6)return true;
      if(a<3.76&&z< -31.42||d(a-5.3)<.5&&d(nave-2)<.54)return true;
      if(d(nave-6.1)<.55&&a<11.35&&d((a+10.85)/3.1-Math.round((a+10.85)/3.1))<.18)return true;
    }
    if(a>4.16&&a<4.87&&z> -21.6&&z< -17.5)return true;
    if(d(a-twin)<3.95&&d(z-21)<3.95||a>=7.45&&a<twin&&d(z-21)<.62)return true;
    if(a>=1.86&&a<=8.13&&d(z-21)<3.39||a>=1.54&&a<=6.46&&d(z-innerGate)<3.84||
       a>=1.54&&a<=6.46&&d(z-37)<2.28)return true;
    if(d(a-21)<4.1&&wings.some(([u,w])=>d(z-u)<w/2-.48))return true;
    return pines.some(([u,v])=>(a-u)**2+(z-v)**2<.24);
  }
  function build(T,winter,precinct,finish){
    const group=new T.Group();
    group.name='开福禅寺';
    const pos=[],col=[],uv=[],idx=[],color=new T.Color(),palette=new Map();
    const stone=0xd4d3ca,tile=0xbc4936,red=0xbf2e23,beam=0x582128,teal=0x25665e,
      gold=0xffc666,china=0xffefce,snow=0xf6fbff,basalt=0x616372;
    let x=0,z=0,cs=1,sn=0,level=0;
    function at(px,pz,turn=0,base=0){level=base;x=px;z=pz;cs=turn?0:1;sn=turn}
    const pt=(u,y,v)=>[x+cs*u+sn*v,y+level,z+cs*v-sn*u];
    function face(c,a,b,d,e,style=0,tex){
      if(!palette.has(c))palette.set(c,color.setHex(c).toArray());
      const rgb=palette.get(c),n=pos.length/3;
      pos.push(...a,...b,...d,...e);
      for(let i=0;i<4;i++){
        col.push(...rgb);
        uv.push(tex?tex[i*2]:i===1||i===2?1:0,tex?tex[i*2+1]:i>=2?1:0,style);
      }
      idx.push(n,n+1,n+2,n,n+2,n+3);
    }
    // Individual quads keep the masonry corners sharp. The entire precinct
    // shares one indexed batch; motifs on the roof and doors use local UVs.
    // Carry height above the plinth and distance below the eave in metres.
    // Original door lattice and stud coordinates remain normalised.
    const masonry=new Set([stone,basalt,0xb5b3aa,0xc2beb6,0xa9a59a,0x89887f,0x948e85,0xe4ded0]);
    const plaster=new Set([0x873323,0x7c2324,0xa52b26,0xa52b25,0xa4392a,0x9b3226,0xb3402c]);
    function vertical(c,a,b,d,e,kind,h){
      face(c,a,b,d,e,kind,kind>=7?[0,h,0,h,h,0,h,0]:undefined);
    }
    const cedar=0x66392a;
    function box(c,u,y,v,w,h,r,style=0){
      const l=u-w/2,b=u+w/2,o=v-r/2,f=v+r/2,t=y+h;
      const kind=c===cedar?11:masonry.has(c)?8:plaster.has(c)?7:c===red?(Math.max(w,r)>1?7:9):0;
      for(const j of [o,f])vertical(c,pt(l,y,j),pt(b,y,j),pt(b,t,j),pt(l,t,j),style||kind,h);
      for(const i of [l,b])vertical(c,pt(i,y,o),pt(i,y,f),pt(i,t,f),pt(i,t,o),kind,h);
      face(c,pt(l,t,f),pt(b,t,f),pt(b,t,o),pt(l,t,o),kind===8?10:0);
      if(y>.12)face(c,pt(l,y,f),pt(b,y,f),pt(b,y,o),pt(l,y,o));
    }
    function ring(c,u,y,v,r,h,r2,N=7,sway=0){
      const point=(i,top)=>{
        const a=i*2*Math.PI/N,b=top?r2:r;
        return pt(u+Math.cos(a)*b,y+(top?h:0)+(i%N%2)*sway,v+Math.sin(a)*b);
      };
      for(let i=0;i<N;i++)vertical(c,point(i,0),point(i+1,0),point(i+1,1),point(i,1),c===red?9:0,h);
    }
    function roof(w,d,y,h,crest=.61,col=tile){
      const W=w/2,D=d/2,H=h*.22,R=W*crest;
      const sample=(s,t,side,a)=>{
        const u=(R+t*(W-R))*s,v=D*t,
          lift=H*(.75*t**4+.25*(1-t)**4)*Math.abs(s)**6,
          b=y+h*((1-t)*.48+.52*(1-t)**2)+lift;
        return side?[a*(R+t*(W-R)),b-H*.25*(1-t)**4*(1-s*s),s*v]:[u,b,a*v];
      };
      // Arched eave, swept hips and a raised coping on each diagonal.
      for(const a of [-1,1])for(const side of [false,true]){
        const n=precinct?(side?3:5):side?4:8,rows=precinct?(h>3?4:2):h>1.9?5:3;
        for(let i=0;i<n;i++){
          const s0=2*i/n-1,s1=2*(i+1)/n-1;
          for(let j=0;j<rows;j++){
            const t0=j/rows,t1=(j+1)/rows;
            const A=sample(s0,t0,side,a),B=sample(s1,t0,side,a),
              C=sample(s1,t1,side,a),E=sample(s0,t1,side,a);
            const k=side?2:0;
            face(col,pt(...A),pt(...B),pt(...C),pt(...E),1,
              [A[k],t0,B[k],t0,C[k],t1,E[k],t1]);
            if(j===rows-1){
              const fascia=(c,b,t)=>face(c,pt(C[0],C[1]+b,C[2]),pt(E[0],E[1]+b,E[2]),
                pt(E[0],E[1]+t,E[2]),pt(C[0],C[1]+t,C[2]));
              fascia(beam,-.22,-.07);fascia(winter?snow:0xf79e53,-.07,.02);
            }
            if(!side&&(i===0||i===n-1)){
              const P=i?B:A,Q=i?C:E,k=i?1:-1;
              const edge=(p,r)=>pt(p[0]-k*r,p[1]+.095,p[2]-a*(.16-r));
              face(winter?snow:0xd97647,edge(P,0),edge(P,.16),edge(Q,.16),edge(Q,0));
            }
          }
        }
      }
      box(beam,0,y-.23,0,w-.35,.20,d-.35);
      box(0xaf4532,0,y+h-.06,0,2*R+.22,.22,.26);
      box(winter?snow:0xe99850,0,y+h+.15,0,2*R+.32,.085,.29);
      for(const a of [-1,1]){
        ring(0xc97939,a*R,y+h+.12,0,.23,.55,.045,5);
        for(const b of [-1,1])ring(winter?china:gold,a*(W-.1),y+.705*H,b*(D-.1),.12,.35,.025,5);
      }
    }
    function columns(w,d,y,h,n,r=.16){
      for(let i=0;i<=n;i++)for(const a of [-1,1]){
        const u=w*(i/n-.5),v=a*d*.5;
        box(stone,u,y,v,r*3,.26,r*3);
        ring(red,u,y+.25,v,r,h-.57,r*.91);
        box(gold,u,y+h-.33,v,r*2.65,.085,r*2.7);
        box(teal,u,y+h-.25,v,r*3.7,.25,r*4);
      }
    }
    function lintel(w,d,y){
      box(0x992921,0,y,0,w,.19,d);
      box(teal,0,y+.19,0,w+.34,.38,d+.31,3);
      box(gold,0,y+.57,0,w+.48,.065,d+.39);
    }
    function doors(w,d,y,h,n){
      box(0x7c2324,0,y,0,w,h,d);
      for(let i=0;i<n;i++){
        const u=((i+.5)/n-.5)*w;
        box(beam,u,y+.22,.015,w/n-.26,h-.42,d+.14,2);
        box(0x9b291e,u,y+.12,.05,w/n-.32,h*.28,d+.14,4);
      }
    }
    function balustrade(w,v,y,n){
      box(stone,0,y,v,w,.18,.31);
      box(china,0,y+.51,v,w,.12,.16);
      for(let i=0;i<=n;i++)box(stone,w*(i/n-.5),y,v,.14,.8,.18);
    }
    // The sign face sits proud of a timber back. Keep the old face position
    // in the compact park, whose hall dimensions are different. In the full
    // courtyard each pair of brackets meets the actual lintel or soffit.
    function label(text,y,v,w,seat){
      if(typeof document==='undefined')return;
      const canvas=document.createElement('canvas');
      canvas.width=512;canvas.height=128;
      Patina.sign(canvas.getContext('2d'),text,'temple','',0,seat?.paint);
      const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
      const mat=new T.MeshLambertMaterial({map:tex});
      const d=w*.026,h=w*.25,geo=Patina.board(T,w,h,d);
      // The rear has no writing. Sample plain wood inside the lower rim.
      const {normal,uv}=geo.attributes;
      for(let j=0;j<uv.count;j++)if(normal.getZ(j)<-.5)
        uv.setXY(j,.12+.76*uv.getX(j),.097+.032*uv.getY(j));
      const plaque=new T.Mesh(geo,mat);
      plaque.name='开福寺 · '+text;plaque.rotation.y=sn*Math.PI/2;
      plaque.position.set(...pt(0,y,v-d/2));group.add(plaque);
      if(!seat)return;
      const back=v-d,brass=0xb18a4c;
      for(const a of [-1,1]){
        const x=a*w*.341;
        box(cedar,x,y-h*.46,back-d*.39,d*1.32,h*.92,d*.82);
        for(const j of [-1,1])box(brass,x,y+j*h*.32-.036,back-d*.83,d*1.33,.072,d*.11);
        // Through-tenons reach back to the beam. The inner and tower
        // plaques hang below it on vertical straps instead.
        if(seat.top){
          box(cedar,x,y,back-.07,.135,seat.top-y,.15);
          box(brass,x,seat.top-.14,back-.07,.163,.08,.177);
        }else{
          const span=back-seat.v;
          box(cedar,x,seat.y-.11,back-span/2,.24,.22,span);
        }
        box(cedar,0,y+a*(h/2+.022)-.033,v-d*.55,w+.16,.066,d*1.28);
        box(0x955d2e,a*(w/2+.018),y-h/2,v-d*.52,.048,h,d*1.11);
      }
    }
    // Courtyard and axial paving. A pale border separates the walkway from
    // the winter snow cover, and remains visible when looking down from above.
    const pave=(c,u,v,w,d,y)=>face(c,pt(u-w/2,y,v-d/2),pt(u+w/2,y,v-d/2),
      pt(u+w/2,y,v+d/2),pt(u-w/2,y,v+d/2),5,[0,0,w,0,w,d,0,d]);
    if(precinct){
      precinct({at,pt,face,pave,box,ring,roof,columns,lintel,doors,balustrade,label,
        stone,red,beam,teal,gold,china,snow,basalt,cedar});
    }else compact();
    function compact(){
    pave(winter?0xd9e6f1:0xa6a298,0,-1,54,76,.025);
    pave(stone,0,10,5.4,60,.04);pave(0xb2aa9d,0,10,4.7,60,.05);
    pave(0xbcb8b0,0,0,54,3.5,.039);
    // Raised sanctuary with two roofs and a broad flight of granite steps.
    at(0,-30);
    box(basalt,0,0,0,25,1.19,16.8);box(stone,0,1.18,0,25.2,.24,17);
    for(let i=0;i<8;i++)box(i%2?stone:0xbabcc0,0,0,12.02-i*.48,9,(i+1)*.176,.51);
    for(const a of [-1,1]){
      at(a*8.52,-30);balustrade(7.5,8.18,1.42,5);
      at(a*12.18,-30,-a);balustrade(16.4,0,1.42,10);
    }
    at(0,-30);
    // Open sanctuary with a coffered underside and two side aisles.
    pave(0xb79d83,0,0,19.84,9.86,1.435);
    pave(0x8f352b,0,2.24,4.1,5.43,1.449);
    box(beam,0,1.42,-5,20,3.94,.33,2);
    // Gilded lotus screen behind the censer.
    box(0x432424,0,1.48,-4.69,7.3,3.8,.11);
    box(gold,0,1.60,-4.58,6.99,3.52,.12);
    box(0x78211a,0,1.67,-4.47,6.78,3.38,.12);
    for(const a of [-1,1]){
      const leaf=(u,y,v)=>pt(a*u,y,v);
      for(let i=a<0?1:0;i<6;i++){
        const theta=i*.449,sp=Math.sin(theta),cp=Math.cos(theta),u=1.6*sp,v=1.5*cp;
        face(i%2?0xc68331:gold,leaf(0,3.1,-4.36),leaf(u*.5+cp*.27,3.1+v*.5-sp*.27,-4.23),
          leaf(u,3.1+v,-4.33),leaf(u*.5-cp*.27,3.1+v*.5+sp*.27,-4.24));
      }
      for(const u of [2.44,5.98,8.1]){
        const v=u>4?-3.9:-4.04;
        ring(gold,a*u,4.25,v,.18,.86,.08);
        ring(0xea4125,a*u,3.99,v,.38,.33,.18,10);
        ring(0xec3b1b,a*u,3.64,v,.18,.35,.38,10);
        ring(gold,a*u,3.57,v,.2,.1,.2);
        ring(gold,a*u,3.24,v,.036,.34,.084);
      }
    }
    for(const a of [-1,1]){
      box(red,10*a,1.42,0,.35,3.95,10);
      box(beam,6*a,1.42,5,8,3.9,.38,2);
      box(red,6*a,1.42,5.12,8,1.16,.21,4);
      box(red,2.16*a,1.42,5,.28,3.96,.49);
      for(const v of [-2,2]){
        ring(red,5.3*a,1.42,v,.28,3.98,.26);
        box(gold,5.3*a,4.98,v,.69,.18,.67);
        box(teal,5.3*a,5.18,v,.92,.31,.83);
      }
      const u=4.34*a;
      for(let i=0;i<8;i++)box(china,u,0,12.02-i*.48,.32,.43+(i+1)*.176,.51);
      ring(gold,2.68*a,2.53,-2.72,.22,.54,.13);
      ring(gold,2.68*a,3.06,-2.72,.21,.06,.26);
      box(red,2.68*a,3.12,-2.72,.15,.51,.15);
      ring(gold,2.68*a,3.63,-2.72,.066,.18,.002);
    }
    box(0xa12b29,0,1.43,-2.99,6.6,1.04,2.37,4);
    box(0xe3b459,0,2.46,-2.99,6.9,.15,2.47);
    ring(0x7c7045,0,2.61,-2.9,.56,.57,.73,12);
    ring(gold,0,3.18,-2.9,.75,.12,.79,12);
    for(let i=-2;i<=2;i++)box(red,i*.095,3.27,-2.9,.038,.63,.035);
    for(let i=-3;i<=3;i++)box(0x9b3a2c,i*2.86,5.11,0,.31,.19,10.2);
    for(let i=-2;i<=2;i++)box(teal,0,4.93,i*2.04,19.91,.17,.22,3);
    columns(21.7,12.2,1.42,3.94,7,.24);
    lintel(22,12.5,5.27);roof(25.5,15.8,6.09,2.35,.66);
    doors(17.9,8.6,7.62,1.36,7);lintel(18.9,9.2,8.85);
    roof(21.2,11.9,9.68,3.72,.61,0xb63e32);
    label('大雄宝殿',5.43,6.74,3.55);
    // A through bay rather than a painted door at each of the three gates.
    function gate(v,w,d,h){
      at(0,v);
      for(const a of [-1,1]){
        const u=(w/2+2.1)/2;
        box(0xa52b26,a*(u+.025),0,0,w/2-2.15,h,d-.9);
        box(stone,a*u,0,0,w/2-2.02,.52,d-.77);
        box(beam,a*u,.54,0,w/2-2.64,h-.73,d-.78,2);
      }
      columns(w,d,0,h,3,.22);lintel(w+.24,d+.1,h-.09);
      roof(w+2.4,d+2.13,h+.73,d*.35+.25,.63);
      for(const a of [-1,1]){
        const u=w*.38,b=d/2+.1;
        ring(gold,a*u,h-.5,b,.24,.06,.24);
        ring(0xf5371e,a*u,h-.44,b,.24,.33,.36,9);
        ring(0xf5371e,a*u,h-.11,b,.36,.3,.19,9);
        ring(gold,a*u,h-.78,b,.055,.28,.12);
      }
    }
    gate(37,12,3.65,3.49);label('开福禅寺',3.61,2.26,3.18);
    gate(21,15.35,5.9,4.1);label('天王殿',4.17,3.39,3.05);
    gate(innerGate,12,6.8,4.37);
    function wall(w,h,style=0){
      box(0xa52b25,0,0,0,w,h,.44,style);
      box(basalt,0,0,0,w,.34,.63);
      box(china,0,h-.23,0,w,.16,.57);
      box(0x603637,0,h-.08,0,w+.11,.16,.8);
      for(const a of [-1,1])face(winter?snow:tile,pt(-w/2,h+.08,a*.53),pt(w/2,h+.08,a*.53),
        pt(w/2,h+.39,0),pt(-w/2,h+.39,0));
    }
    at(0,-39);wall(54,2.4);
    for(const a of [-1,1]){
      for(const v of [-1,1]){at(a*27,v*20.5,-a);wall(37,2.1)}
      at(a*27,0,-a);roof(5.6,2.58,3.08,1.18);
      at(a*16.5,37);wall(21,2.75,6);
      at(a*9,21);wall(3.4,3.26);
      // Paired belfries, each with a covered balcony and three receding eaves.
      at(a*twin,21);
      box(stone,0,0,0,7.3,.82,7.3);doors(5.7,5.7,.82,2.78,3);
      columns(6,6,.82,2.7,3);lintel(6.3,6.3,3.35);
      roof(8.52,8.52,4.16,1.52,.23);
      box(beam,0,4.93,0,5.68,.31,5.68);doors(3.85,3.85,5.22,2.11,3);
      balustrade(5.5,2.71,5.22,6);
      columns(4.6,4.6,5.22,2,3);lintel(4.79,4.79,7.08);
      roof(6.87,6.87,7.89,1.39,.23);
      box(0x9c3627,0,8.57,0,3.54,1.09,3.54);
      roof(5.65,5.65,9.74,1.79,.19);
      ring(gold,0,11.72,0,.23,.79,.01);
      for(const [v,w] of wings){
        at(a*21,v,-a);
        box(stone,0,0,0,w-1.5,.68,7.5);
        doors(w-3.3,5.55,.68,3.1,5);columns(w-2.5,6.24,.68,3,5);
        lintel(w-2,6.39,3.57);roof(w,8.84,4.37,2.43,.58,0xa9382c);
      }
    }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    geo.setAttribute('ornament',new T.Float32BufferAttribute(uv,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    pos.length=col.length=uv.length=idx.length=0;
    const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    m.customProgramCacheKey=()=> 'kaifu-'+Number(winter)+'-'+Number(!!precinct);
    m.extensions={derivatives:true};
    m.onBeforeCompile=s=>{
      s.uniforms.kWear={value:finish};
      s.vertexShader='attribute vec3 ornament; varying vec3 kStyle; varying vec2 kGround;\n'+s.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nkStyle=ornament;kGround=position.xz;');
      s.fragmentShader='uniform sampler2D kWear; varying vec3 kStyle; varying vec2 kGround;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec2 st=kStyle.xy;
          float kind=floor(kStyle.z+.5);
          vec3 gilt=vec3(.98,.56,.14);
          if(kind>=7.){
            vec2 wall=vec2(kGround.x+kGround.y,st.x);
            vec2 coord=kind==12.?st:kind==10.?kGround:wall;
            vec4 age=texture2D(kWear,coord*vec2(.093,.17));
            vec4 grit=texture2D(kWear,coord*mat2(.67,.21,-.21,.67));
            float patina=age.r-.5;
            float fleck=grit.g-.5;
            if(kind==11.){
              vec4 streak=texture2D(kWear,wall.yx*vec2(.81,.091));
              diffuseColor.rgb*=(.94+.68*(streak.b-.5)+.41*patina+.19*fleck)
                *(.69+.31*smoothstep(.0,.078,min(st.x,st.y)));
            }else if(kind==7.){
              float foot=1.-smoothstep(.04,1.42,st.x+patina*.98+fleck*.34);
              float drip=smoothstep(.48,.94,age.b)*(1.-smoothstep(.12,2.84,st.y+patina));
              float eave=1.-smoothstep(.035,1.44,st.y);
              float fade=smoothstep(.64,.85,age.r*.7+grit.r*.3+fleck*.19);
              vec3 paint=diffuseColor.rgb;
              paint*=.98+.45*patina+.25*fleck+.15*(age.g-.5)+.19*(grit.r-.5);
              paint=mix(paint,vec3(.71,.32,.18),.23*fade+.05*smoothstep(.87,1.,grit.a));
              paint*=1.-.29*eave-.17*drip-.38*foot;
              paint+=vec3(.021,.028,.012)*foot;
              // A narrow stone skirting, worn away unevenly at its top edge.
              float seam=abs(fract(wall.x*.86)-.5);
              vec3 plinth=vec3(.235,.204,.171)*(.84+patina*.52+fleck*.48-.27*smoothstep(.47,.5,seam));
              diffuseColor.rgb=mix(paint,plinth,1.-smoothstep(.29,.32,st.x+.035*fleck));
            }else if(kind==9.){
              float varnish=.91+.27*(age.b-.5)+.16*patina+.14*fleck;
              diffuseColor.rgb*=varnish*(.72+.28*smoothstep(0.,.67,min(st.x,st.y)));
            }else{
              diffuseColor.rgb*=.93+.32*patina+.32*fleck+.14*(grit.r-.5);
              if(kind==8.){
                vec2 joints=abs(fract(wall*vec2(.84,2.45)+vec2(.5*floor(st.x*2.45),0.))-.5);
                diffuseColor.rgb*=.78+.22*smoothstep(0.,.31,st.x)-.19*smoothstep(.47,.5,max(joints.x,joints.y));
              }
            }
          }else if(kind==1.){
            float rib=cos(st.x*35.);
            #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
            float f=1.-smoothstep(.35,1.9,fwidth(st.x)*5.6);
            #else
            float f=1.-smoothstep(12.,65.,length(vViewPosition));
            #endif
            vec4 clay=texture2D(kWear,kGround*.32);
            diffuseColor.rgb*=.98+.28*(clay.r-.5)+.14*(clay.g-.5);
            diffuseColor.rgb*=.87+f*(.21*rib+.11*sin(st.y*85.))+.13*st.y;
            ${winter?`
            vec2 drift=kGround+st;
            float ice=.11*sin(drift.x*2.9+drift.y*1.1)+.07*sin(6.1*st.x-st.y*12.)
              +.1*cos(drift.y*.83+drift.x*.76)+.065*rib*f;
            float shelf=smoothstep(.72,.92,st.y+ice)+smoothstep(.96,1.12,1.-st.y+ice);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.95,1.),min(1.,shelf));`:''}
          }else if(kind==2.){
            vec2 grid=abs(fract(st*vec2(9.,13.))-.5);
            diffuseColor.rgb=mix(vec3(.047,.019,.025),vec3(.44,.13,.048),
              .67*smoothstep(.34,.456,max(grid.x,grid.y)));
            if(abs(st.x-.5)<.035||st.y>.95)diffuseColor.rgb=vec3(.31,.022,.016);
          }else if(kind==3.){
            float motif=abs(sin(st.x*101.+st.y*2.))*sin(st.y*3.14);
            diffuseColor.rgb=mix(diffuseColor.rgb,gilt,.79*smoothstep(.63,.82,motif));
          }else if(kind==4.){
            vec2 stud=fract(st*vec2(6.,3.))-.5;
            diffuseColor.rgb=mix(diffuseColor.rgb,gilt,1.-smoothstep(.04,.115,length(stud)));
          }else if(kind==5.){
            vec4 dust=texture2D(kWear,kGround*.42);
            diffuseColor.rgb*=.96+.22*(dust.r-.5)+.23*(dust.g-.5);
            vec2 row=abs(fract(st*vec2(.81,1.22))-.5);
            diffuseColor.rgb*=1.-.24*smoothstep(.471,.499,max(row.x,row.y));
            ${precinct?`
            // The raised terraces use their own repeating stone courses.
            vec2 p=vec2(abs(kGround.x),-kGround.y);
            float gap=min(max(p.x-14.,abs(p.y)-6.),max(p.x-18.,abs(p.y-146.)-11.));
            gap=min(gap,max(p.x-15.,abs(p.y-80.)-8.));
            gap=min(gap,max(p.x-25.,abs(p.y-266.)-19.));
            gap=min(gap,max(p.x-24.,abs(p.y-326.)-10.));
            float mottling=.96+.04*sin(floor(st.x*.81)*7.+floor(st.y*1.22)*9.);
            diffuseColor.rgb*=mottling*(.49+.51*smoothstep(-.9,3.,gap));
            `:`
            // Soft contact around eaves where the summit shadow map ends.
            vec2 p=vec2(abs(kGround.x),kGround.y);
            float border=min(27.-p.x,37.-p.y);
            float nave=max(p.x-11.4,abs(p.y+30.)-7.6);
            float porch=max(p.x-6.7,abs(p.y-37.)-2.1);
            float middle=max(p.x-6.7,abs(p.y+5.75)-3.8);
            float belfry=max(p.x-16.,abs(p.y-21.)-3.65);
            float wings=max(abs(p.x-21.)-3.9,abs(p.y+9.)-25.);
            float clearance=min(min(min(border,porch),min(nave,middle)),min(wings,belfry));
            diffuseColor.rgb*=.53+.47*smoothstep(-.65,2.45,clearance);
          `}
          }else if(kind==6.){
            vec2 medal=vec2(fract(st.x*6.)-.5,st.y-.57);
            float disc=length(medal);
            if(abs(disc-.205)<.023||disc<.135)diffuseColor.rgb=gilt;
          }`);
    };
    const mesh=new T.Mesh(geo,m);
    mesh.receiveShadow=true;group.add(mesh);
    return group;
  }
  return {build,blocked,floor,pines};
})();
