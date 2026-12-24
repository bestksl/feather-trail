// Three short approaches link the park entrances to the existing road network.
// North: grey stone arch at 雪霁山庄 beside 半边街. South: 望江西路. West:
// a tree-lined approach inspired by 祥云广场. Distances are in game metres.
const ShushanGates=(()=>{
  const {sin,cos,PI,min,max,hypot}=Math;
  const blend=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
  const stations=[
    {name:'北门',x:-37,z:-188,yaw:PI,pitch:.12,offset:[-44,-30],
      day:'从半边街旁的石牌坊进山，沿林荫道接北环山路。',night:'穿过雪霁山庄旁的牌坊，沿北山路深入山林。'},
    {name:'南门',x:-186,z:226,yaw:0,pitch:.069,offset:[-84,32],
      day:'从望江西路方向进山，穿过南麓花坡进入南环山路。',night:'沿花坡方向慢行，留意路灯外的枝头。'},
    {name:'西入口',x:-516,z:52,yaw:PI/2,pitch:.069,offset:[62,24],
      day:'走过林荫道，沿西岭古道向东登顶。',night:'穿过林荫道到西岭，远眺山顶塔灯。'}
  ];
  const paths=[
    [[-37,-188],[-37,-170],[-37,-152],[-37,-133],[-38,-118],[-46.75,-104],[-50,-96],[-55,-90]],
    [[-186,226],[-186,211],[-186,202],[-180,190],[-170,180],[-167,171],
      [-167,166],[-174,159],[-175,155],[-172,150],[-153,142],[-147,136],[-147,130],[-150,124]],
    [[-516,52],[-502,52],[-493,52],[-488,49],[-485,45],[-480,22],[-477,7],[-470,3],[-466,0]]
  ];
  const heights=[4.3,15.1,16.3],segments=[];
  function connect(north,south,west){
    paths[2].at(-1)[1]=west;
    const levels=[
      [4.3,4.3,4.3,6.2,8.5,10.9,12.68,north],
      [15.1,15.1,15.1,13,10.55,12.5,14,16.6,17.6,18.9,23.6,25.5,26.9,south],
      [16.3,16.3,16.3,17.55,18.55,20.9,22.5,24,24.9]
    ];
    paths.forEach((points,k)=>{
      const h=levels[k],pieces=segments[k]=[];
      let run=0;
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[u,v]=points[i],dx=u-x,dz=v-z,L=hypot(dx,dz);
        pieces.push({x,z,c:dx/L,s:dz/L,L,h:h[i-1],slope:(h[i]-h[i-1])/L,run,join:k!==2&&i===points.length-1});
        run+=L;
      }
    });
  }
  const region=(x,z)=>x< -454?2:z<0?0:1;
  const near=(x,z)=>z< -85&&z> -210&&x> -68&&x< -14||
    z>115&&z<246&&x> -209&&x< -134||x< -459&&z> -8&&z<74;
  // Signed cross-track distance and stationing drive both the visible paving
  // and its earthworks. Continue straight behind the arrival point.
  function sample(x,z){
    const k=region(x,z),path=segments[k];
    let dist=900,side=0,d=0,y=0;
    for(const seg of path){
      const a=x-seg.x,b=z-seg.z,t=a*seg.c+b*seg.s;
      const along=min(seg.L,max(seg.run?0:-7,t));
      const gap=(a-along*seg.c)**2+(b-along*seg.s)**2;
      if(gap>=dist)continue;
      dist=gap;side=b*seg.c-a*seg.s;d=seg.run+along;y=seg.h+seg.slope*(seg.join?min(seg.L,along*seg.L/(seg.L-2.6)):along);
    }
    const plaza=blend((k===0?35-d:29-d)/6)*blend((d+7)/4);
    return {d,side,y,gap:Math.sqrt(dist),plaza};
  }
  function trail(x,z){
    const p=sample(x,z);
    return max(0,p.gap-1.5-4.4*p.plaza);
  }
  function clear(x,z){
    const p=sample(x,z);
    return x< -470&&x> -484&&z> -8&&z<21||p.gap<3.35+9.4*p.plaza;
  }
  function grade(x,z,y,road){
    const p=sample(x,z);
    if(p.gap>22)return y;
    const w=blend((13+8*p.plaza-p.gap)/8)*blend((road-2.35)/.91);
    const join=x< -458?blend((z-7)/8):1;
    return y+(p.y-y)*w*join;
  }
  function pave(x,z,uv,i){
    const p=sample(x,z);
    if(p.gap>=5.5+7*p.plaza||p.d<=-7)return;
    uv[i]=p.d;uv[i+1]=p.side;uv[i+2]=-1-p.plaza;
  }
  // Existing terrain shader, no additional plane over the path or floating
  // kerbs on the bends. Distant mortar joints fade below one pixel.
  const pavingShader=`
    if(way.z<-.97){
      float plaza=clamp(-1.-way.z,0.,1.);
      float width=2.47+5.6*plaza;
      vec2 tile=way.xy/vec2(.76,.53);
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 joint=.5-abs(fract(tile)-.5);
      float seam=1.-smoothstep(.006,.021+footprint,min(joint.x,joint.y));
      vec3 granite=vec3(.24,.265,.286)*(.85+.18*fract(dot(floor(tile),vec2(.342,.775)))+.23*mossy.r+.08*grain);
      granite*=1.-.47*seam*(1.-smoothstep(.03,.17,footprint));
      float stripe=abs(verge-width+.38);
      granite*=.65+.35*smoothstep(.08,.13,stripe);
      float wet=season==3?.22:0.;
      granite=mix(granite,vec3(.53,.65,.79),wet);
      floorColor=mix(floorColor,granite,(1.-smoothstep(width-.04,width+.05,verge))*smoothstep(-7.,-3.,way.x));
      // The shadow camera is centred on the summit. Ground the outlying
      // gate piers, side galleries and planters directly in the paving.
      if(plaza>.02){
        bool west=coord.x< -400.;
        float at=way.x-(west?14.:(coord.y<0.?18.:15.));
        float post=abs(verge-(west?3.95:4.68));
        float baseShade=1.-smoothstep(.3,1.58,length(vec2(post,at)));
        float rim=max(abs(at+9.31)-2.62,abs(verge-5.47)-1.2);
        float roof=1.-smoothstep(.53,1.86,abs(at-.93-way.y*.19));
        if(west)roof=max(roof,(1.-smoothstep(1.45,2.1,abs(verge-5.19)))*(1.-smoothstep(3.66,4.75,abs(at-3.5))));
        light*=1.-plaza*(.33*roof+.44*baseShade+.4*(1.-smoothstep(-.13,.44,rim)));
      }
    }`;
  // One shared page of lettering for the wayfinding signs. All relief,
  // lintels, stone courses, rails and slats are batched by entrance.
  function create({T,scene,night,season,owned,obstacles,occluders,grow,bush,soilY,entries,landing}){
    const ctx=document.createElement('canvas').getContext('2d');
    const canvas=ctx.canvas;canvas.width=1536;canvas.height=1024;
    const paper=0xebe2cd,ash=0xaeb8bb,light=0xcad1d1,tile=0x4a5354,
      iron=0x303d42,oak=0x92492b,teak=0x65371f,gold=0xeabe67,glass=0x48606a;
    const winter=season===3,cap=winter?0xf1f6fb:0x67716d;
    const labels=new T.CanvasTexture(canvas);
    labels.colorSpace=T.SRGBColorSpace;labels.anisotropy=4;owned.push(labels);
    const ink=new T.MeshBasicMaterial({map:labels,alphaTest:.37,side:T.DoubleSide,color:night?0xb09f7c:0xffffff});
    const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    solid.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 gatePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ngatePos=position;');
      shader.fragmentShader='varying vec3 gatePos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 grain=gatePos.xz+vec2(-.27,.67)*gatePos.y;
        float mottling=sin(grain.x*2.17+cos(grain.y*1.8))*cos(grain.y*2.2);
        float sand=fract(52.982*fract(dot(floor(grain*44.),vec2(.06711,.00583))));
        diffuseColor.rgb*=.92+.11*mottling+.12*(sand-.5);`);
    };
    const letters=new Map();
    function script(text,color){
      const key=text+color;
      if(!letters.has(key)){
        const row=letters.size,x=row%2*768,y=Math.floor(row/2)*128;
        ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='bold 110px "Kaiti SC","STKaiti","Songti SC","Noto Serif CJK SC",serif';
        const n=[...text].length;
        [...text].forEach((ch,i)=>ctx.fillText(ch,x+(i+.5)*128,y+65,122));
        letters.set(key,[x/1536,1-(y+128)/1024,(x+128*n)/1536,1-y/1024]);
      }
      return letters.get(key);
    }
    const batch=()=>({p:[],c:[],uv:[],ix:[]}),rgb=new T.Color();
    let walls,signs,point,ground;
    function face(col,a,b,c,d,uv){
      const m=uv?signs:walls,n=m.p.length/3;
      m.p.push(...a,...b,...c,...d);m.ix.push(n,n+1,n+2,n,n+2,n+3);
      if(uv){
        const [x,y,u,v]=uv;m.uv.push(x,y,u,y,u,v,x,v);
      }else{
        rgb.setHex(col);
        for(let i=0;i<4;i++)m.c.push(rgb.r,rgb.g,rgb.b);
      }
    }
    function slab(col,u,y,v,w,h,d,top=w){
      const a=u-w/2,b=u+w/2,A=u-top/2,B=u+top/2,o=v-d/2,f=v+d/2,t=y+h;
      for(const z of [o,f])face(col,point(a,y,z),point(b,y,z),point(B,t,z),point(A,t,z));
      for(const [x,X] of [[a,A],[b,B]])face(col,point(x,y,o),point(x,y,f),point(X,t,f),point(X,t,o));
      face(col,point(A,t,o),point(B,t,o),point(B,t,f),point(A,t,f));
      if(y>.02)face(col,point(a,y,f),point(b,y,f),point(b,y,o),point(a,y,o));
    }
    function label(text,u,y,v,w,h,color='#ffe8a6',back=false){
      const a=u-(back?-1:1)*w/2,b=u+(back?-1:1)*w/2;
      face(0,point(a,y,v),point(b,y,v),point(b,y+h,v),point(a,y+h,v),script(text,color));
    }
    function stop(u,v,r){
      const [x,,z]=point(u,0,v);
      obstacles.push({x,z,r});
    }
    function build(data,material,name){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(data.p,3));
      if(data.c.length)g.setAttribute('color',new T.Float32BufferAttribute(data.c,3));
      if(data.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
      g.setIndex(data.ix);if(data.c.length)g.computeVertexNormals();
      const m=new T.Mesh(g,material);m.name=name;
      if(data.c.length)occluders.push(m);
      scene.add(m);
    }
    function stonePost(u,h,w){
      stop(u,0,w*.82);
      slab(0x6e7370,u,-.12,0,w*1.68,.38,w*1.78);
      slab(0x93999a,u,.26,0,w*1.5,.73,w*1.41,w*1.3);
      slab(light,u,.99,0,w*1.49,.16,w*1.49);
      slab(ash,u,1.15,0,w,h-1.15,w);
      for(const s of [-1,1]){
        slab(light,u+s*w*.394,1.25,-w*.5,.064,h-1.52,.044);
        slab(0x87887d,u+s*w*.317,1.32,-w*.5,.038,h-1.69,.029);
      }
      for(const y of [1.4,3.18,5.14]){
        slab(0x879194,u,y,-w*.5,w*.55,.073,.046);
        slab(light,u,y+.065,-w*.5,w*.3,.28,.048,.11);
      }
      slab(light,u,h-.12,0,w*1.19,.18,w*1.2);
      slab(0x797e7b,u,h+.06,0,w*1.03,.11,w*1.08);
      slab(light,u,h+.17,0,w*1.35,.17,w*1.34);
      slab(cap,u,h+.34,0,w*1.12,.46,w*1.06,w*.25);
    }
    function north(){
      // Three granite bays with a deep carved inscription frieze. Keep the
      // yellow folding barriers parked in the side bays for a clear carriageway.
      for(const s of [-1,1]){
        stonePost(s*4.68,8.04,.97);stonePost(s*8.85,5.91,.79);
        const x=s*6.84;
        slab(ash,x,3.74,0,4.2,.28,.59);
        slab(light,x,4.05,0,4.2,.85,.34);
        slab(0x777d78,x,4.92,0,4.8,.19,.62);
        slab(light,x,5.11,0,5.52,.33,.93,5.75);
        slab(cap,x,5.44,0,5.81,.12,1.02);
        for(let i=-3;i<=3;i++)slab(0xa09f95,x+i*.4,4.13,-.2,.23,.68,.07);
        for(const u of [5.54,7.74]){
          slab(iron,s*u,0,-.36,.23,1,.26);slab(0xf2aa2e,s*u,.16,-.36,.24,.64,.28);
          stop(s*u,-.36,.18);
        }
        for(let i=0;i<8;i++)slab(0xebac2b,s*(5.63+i*.29),.21,-.36,.043,.61,.055);
        for(const y of [.23,.79])slab(0xf5b832,s*6.64,y,-.36,2.21,.06,.12);
      }
      slab(ash,0,4.89,0,10.42,.5,.78);
      slab(0x787973,0,5.37,0,10.33,.14,.87);
      slab(light,0,5.5,0,9.32,1.47,.53);
      slab(0x868783,0,6.95,0,10.63,.17,.78);
      slab(light,0,7.12,0,10.91,.36,1.01,11.64);
      slab(cap,0,7.48,0,11.72,.14,1.21);
      for(const y of [5.59,6.82])slab(ash,0,y,-.285,8.4,.053,.051);
      for(const s of [-1,1]){
        slab(ash,s*3.82,4.43,0,.73,.46,.51,1.56);
        slab(light,s*3.98,4.22,0,.47,.22,.52,.82);
        for(let i=0;i<4;i++)slab(0x787a72,s*(3.1+i*.22),5.14,-.394,.105,.125,.02);
      }
      label('蜀山森林公园',0,5.65,-.32,7.56,1.17,'#ab271d');
      label('蜀山森林公园',0,5.65,.32,7.56,1.17,'#ab271d',true);
      if(entries){
        // Carved, stepped clouds and recessed panels frame the red inscription.
        for(const s of [-1,1]){
          for(const z of [-.54,.54]){
            for(let j=0;j<7;j++){
              const u=s*(4.68+.21*sin(j*1.36));
              slab(0x7e8982,u,1.74+j*.41,z,.24,.12,.085,.13);
              slab(light,u,1.86+j*.41,z,.14,.09,.09,.28);
            }
            for(let i=0;i<4;i++){
              slab(0x87928f,s*(3.45+i*.29),4.77-i*.17,z,.41,.15,.19);
              slab(light,s*(3.45+i*.29),4.91-i*.17,z,.46,.093,.24);
            }
          }
          for(let j=0;j<5;j++){
            const u=6.83*s;
            slab(0x737c76,u,4.17+j*.13,-.25,1.08-.16*Math.abs(2-j),.08,.076);
            slab(light,u,4.22+j*.13,-.29,.62-.16*Math.abs(2-j),.057,.06);
          }
          for(let j=0;j<6;j++)slab(0x67706d,s*(5.14+j*.69),5.017,-.382,.29,.16,.09);
        }
        for(let j=-10;j<=10;j++)slab(0x7f8884,j*.51,7,-.48,.24,.15,.15);
        const u=-3.74,v=13.2,h=ground(u,v)[1]-point(u,0,v)[1];
        slab(teak,u,h-.15,v+.22,.23,2.84,.23);
        slab(0x61412b,u,h+2.02,v,2.9,.62,.14);
        slab(0x61412b,u,h+1.31,v,2.9,.62,.14);
        label('北环山路',u,h+2.12,v-.079,2.24,.42);
        label('严防森林火灾',u,h+1.41,v-.079,2.62,.42,'#ffcb8d');
        stop(u,v,.17);
      }
      // A short grey-brick shopfront at the end of 半边街.
      const x=12.48,v=-4.38;
      slab(0x81827c,x,-.32,v,6.6,4.13,4.52);
      slab(tile,x,.02,v,6.73,.48,4.56);
      slab(teak,x-3.35,1.05,v-.12,.17,1.86,2.95);
      slab(glass,x-3.45,1.16,v-.12,.09,1.63,2.8);
      for(let j=-4;j<=4;j++)slab(teak,x-3.51,1.16,v-.12+j*.31,.073,1.64,.051);
      for(const y of [1.42,2.53])slab(teak,x-3.51,y,v-.12,.079,.047,2.83);
      slab(light,x-3.43,.91,v-.12,.44,.17,3.16);
      slab(tile,x-3.43,2.98,v-.12,.44,.19,3.16);
      for(let i=-2;i<=2;i++){
        slab(teak,x+i*1.16,.13,v-2.27,1.09,3.16,.09);
        slab(glass,x+i*1.16,.53,v-2.34,.95,2.32,.08);
        for(const u of [-.23,.23])slab(teak,x+i*1.16+u,.54,v-2.4,.045,2.36,.05);
        for(const y of [1.02,2.42])slab(teak,x+i*1.16,y,v-2.4,.95,.051,.05);
      }
      for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++)stop(x+i,v+j,.6);
      for(const s of [-1,1]){
        for(const y of [0,1,2]){
          slab(light,x+s*3.21,3.75+y*.47,v,.41,.53,4.62-y*1.25);
          slab(tile,x+s*3.21,4.28+y*.47,v,.51,.1,4.95-y*1.25);
        }
        face(tile,point(x-3.21,4.9,v),point(x+3.21,4.9,v),
          point(x+3.21,3.72,v+s*2.86),point(x-3.21,3.72,v+s*2.86));
        slab(0x9f2017,x+s*2.39,2.66,v-2.72,.51,.68,.53,.41);
        slab(gold,x+s*2.39,2.62,v-2.72,.27,.06,.36);
      }
      slab(tile,x,3.59,v-2.84,6.58,.14,.15);
      slab(0x442113,x,2.68,v-2.5,2.96,.87,.15);
      label('半边街',x,2.78,v-2.595,2.39,.67);
    }
    function south(){
      // Open timber canopy with split eaves and repeated soffit ribs.
      for(const s of [-1,1]){
        for(const v of [-.88,.88]){
          slab(0x5f6460,4.67*s,-.12,v,.88,1.09,.92);
          slab(teak,4.67*s,.97,v,.56,3.58,.57);
          slab(oak,4.67*s,3.62,v,.69,.91,.62,1.95);
          stop(4.67*s,v,.61);
        }
        slab(ash,5.85*s,-.23,0,2.04,1.1,1.34);
        slab(oak,5.85*s,.87,0,2.04,2.06,.37);
        for(let i=1;i<7;i++)slab(teak,s*(4.99+i*.25),.88,-.26,.072,2.06,.21);
        stop(5.97*s,0,.93);
        slab(tile,5.86*s,2.92,0,2.34,.2,.97);
      }
      for(let i=-17;i<=17;i++)slab(oak,i*.35,4.51,0,.143,.28,3.4);
      slab(teak,0,4.27,0,11.5,.29,2.51);
      slab(tile,0,4.79,0,12.92,.21,3.66);
      slab(cap,0,5,0,13.13,.083,3.81);
      slab(0x214032,0,3.8,-1.39,6.97,1.07,.18);
      label('大蜀山南门',0,3.93,-1.5,4.31,.75);
      slab(0x214032,0,3.8,1.39,6.97,1.07,.18);
      label('望江西路',0,3.96,1.50,3.31,.65,'#fff0bb',true);
    }
    function west(){
      // Open slatted arcade. The covered sides frame the west avenue.
      for(const s of [-1,1]){
        for(let j=0;j<4;j++){
          for(const d of [3.95,6.54]){
            const v=j*2.18;
            slab(tile,d*s,-.1,v,.51,.68,.51);
            slab(oak,d*s,.58,v,.32,3.39,.32);
            stop(d*s,v,.36);
          }
          slab(teak,5.23*s,3.75,j*2.18,3.75,.32,.33);
        }
        for(const d of [3.95,6.54])slab(teak,d*s,3.92,3.12,.29,.32,8.48);
        for(let j=-1;j<18;j++)slab(winter?paper:oak,5.23*s,4.24,j*.43,3.94,.16,.15);
        for(let i=0;i<4;i++)slab(oak,6.54*s,.53+i*.13,3.25,.16,.065,6.56);
      }
      slab(teak,0,4.03,0,9.85,.31,.62);
      slab(oak,0,4.36,0,10.78,.21,.8);
      slab(cap,0,4.57,0,11.17,.085,.92);
      slab(0x15392e,0,3.59,-.44,5.12,.95,.16);
      label('大蜀山西',0,3.67,-.54,3.82,.75);
      slab(0x15392e,0,3.59,.44,5.12,.95,.16);
      label('祥云广场',0,3.76,.54,3.56,.61,'#e5d9ab',true);
    }
    function board(d,caption,clue){
      for(const s of [-1,1]){
        slab(iron,d+s*1.37,-.09,-5,.16,2.72,.2);
        slab(paper,d+s*1.37,.05,-5,.27,.47,.33);
        stop(d+s*1.37,-5,.22);
      }
      slab(0x234438,d,.55,-5,2.8,1.96,.12);
      slab(tile,d,2.53,-5,3.33,.1,.65);
      slab(cap,d,2.63,-5,3.33,.14,.45,2.95);
      label(caption,d,1.74,-5.078,caption.length*.57,.5,'#ffedbe');
      slab(0x89aa83,d,1.56,-5.08,2.32,.028,.02);
      label(clue,d,1.01,-5.078,1.83,.32,'#cadebd');
      stop(d,-5,.71);
    }
    function lantern(u,v){
      stop(u,v,.16);
      slab(iron,u,-.09,v,.22,1.03,.22);
      slab(night?0xffbe4c:paper,u,.94,v,.18,.33,.18);
      slab(iron,u,1.27,v,.28,.08,.28);
    }
    for(const [k,station] of stations.entries()){
      const a=station.yaw,c=cos(a),s=sin(a),[ox,oz]=paths[k][1];
      const x=entries?ox+entries[k].x-station.x:ox,z=entries?oz+entries[k].z-station.z:oz;
      const base=entries?soilY(x,z):heights[k];
      point=(u,h,v)=>[x+u*c+v*s,base+h,z+u*s-v*c];
      ground=(u,v)=>{
        const [i,,j]=point(u,0,v);return [i,soilY(i,j),j];
      };
      walls=batch();signs=batch();
      [north,south,west][k]();
      if(landing){
        const rest=(layer,u,h,v)=>landing(k+22,Object.assign(point(u,h,v),{layer}));
        for(const side of [-1,1]){
          rest('sign',-6.52+side*.98,2.77,-5.14);
          rest('lamp',side*3.84,1.35,-7.25);
          rest('lamp',side*3.84,1.35,-11.78);
          if(k===0){
            rest('cornice',side*6.7,5.56,-.45);
            rest('shop',12.48+side*2.03,3.73,-7.22);
          }else if(k===1)rest('wall',side*5.85,3.12,-.4);
          else rest('rail',side*6.54,.985,2.65);
        }
        for(let i=-2;i<=2;i++)rest('portal',i*1.29,[7.62,5.083,4.655][k],[-.55,-1.86,-.42][k]);
      }
      board(-6.52,['北门','南门','西入口'][k],['雪霁山庄','望江西路','林荫古道'][k]);
      for(const side of [-1,1]){
        // Low granite planters mark a broad, unobstructed walking lane.
        const u=side*5.47;
        slab(0x83857f,u,-.14,-9.31,2.21,.49,5.17);
        slab(ash,u,.35,-9.31,2.34,.095,5.25);
        slab(0x433d23,u,.45,-9.31,2.1,.031,5.03);
        for(let j=0;j<3;j++)stop(u,-11+j*1.7,1.1);
        for(let i=0;i<15;i++){
          const [x,y,z]=point(u+.55*sin(i*4.3),.53,-11.42+.31*i);
          bush(x,y,z,.85+.2*cos(i),4,season===0&&i%3===0);
        }
        for(const v of [-11.78,-7.25])lantern(side*3.84,v);
        for(let j=0;j<7;j++){
          const u=side*(j===0?8.9:10.2+.72*sin(j*14.2));
          const v=-13.4+4.25*j;
          if(k===0&&side>0&&v> -10&&v<4)continue;
          const [x,y,z]=ground(u,v);
          if(Shushan.trail(x,z)<1.6||obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(1.4+o.r)**2))continue;
          grow(x,z,9.7+3.4*sin(2.51*j+side),.22+.06*cos(j));
          bush(x,y,z,2.64,4);
        }
        // Stagger the two rows beyond the gate to frame the climbing road.
        for(let j=0;j<7;j++){
          const path=segments[k],d=path[0].L+7+j*3.9+side*.43;
          const seg=path.find(b=>b.run+b.L>=d);
          const r=side*(4.2+.49*sin(j*2.32));
          const a=entries?x+s*(d-path[0].L)+c*r:seg.x+seg.c*(d-seg.run)-seg.s*r,b=entries?z-c*(d-path[0].L)+s*r:seg.z+seg.s*(d-seg.run)+seg.c*r;
          if(Shushan.trail(a,b)<1.63||obstacles.some(o=>(o.x-a)**2+(o.z-b)**2<(1.91+o.r)**2))continue;
          grow(a,b,10.9+2.55*cos(j*.87+side),.24+.034*sin(j*2));
          bush(a,soilY(a,b),b,2.3,4);
        }
        // Bamboo clumps at the north gate echo the forest park entrance.
        if(k===0)for(let j=0;j<11;j++){
          const u=side*(8.21+1.61*sin(j*2.11)),v=3.26+j*.68;
          const [x,y,z]=ground(u,v);
          const h=3.8+2.45*(1+sin(j*2.43));
          const bottom=y-base;
          slab(0x778348,u,bottom-.31,v,.073,h+.4,.069,.042);
          for(let i=1;i<7;i++)slab(0x5d6730,u,bottom+i*h/7,v,.091,.04,.087);
          bush(x,y+h*.57,z,1.79,3);bush(x,y+h*.83,z,2.19,3);
          stop(u,v,.07);
        }
      }
      build(walls,solid,'Shushan · '+station.name);
      build(signs,ink,'Shushan · '+station.name+' · signs');
    }
  }
  return {stations,paths,connect,near,trail,clear,grade,pave,pavingShader,create};
})();
