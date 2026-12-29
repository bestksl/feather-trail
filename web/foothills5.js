// 大蜀山 5.0 · zoo. The north street, summit and gates have their own
// 5.0 builders. Do not build their obsolete 4.0 copies into this group:
// grouped faces could be hidden but lights, trees and birds still leaked.
const Foothills5=(()=>{
  const {abs,hypot,sin,cos,PI,min,max}=Math;
  // The model is authored at y=37 in a frame rooted at the zoo entrance.
  // Every exhibit gets one rigid transform for meshes, signs, shrub cards,
  // tree roots and collision. Keep the surveyed footways fixed.
  const zoo=[-285,604],birdOrigin=[-486,810],monkeyOrigin=[-400,801];
  const zooPoint=(x,z)=>[x+zoo[0],z+zoo[1]];
  const birdC=[birdOrigin[0]-554,birdOrigin[1]+508];
  const primate=(x,z)=>[x+monkeyOrigin[0],z+monkeyOrigin[1]];
  const [mx,mz]=primate(-520,507);
  const deerYaw=.81,c=cos(deerYaw),s=sin(deerYaw);
  // Align the viewing rail with the diagonal service road, with the
  // visitor five metres outside it at station 42 (local -612,543).
  const deerX=-962,deerZ=1134;
  const giraffeOrigin=[deerX+612*c+543*s,deerZ+612*s-543*c];
  const savanna=(x,z)=>[giraffeOrigin[0]+c*x-s*z,giraffeOrigin[1]+s*x+c*z];
  const [gx,gz]=savanna(-612,515);
  const du=(x,z)=>c*(x-deerX)+s*(z-deerZ);
  const dv=(x,z)=>c*(z-deerZ)-s*(x-deerX);
  function reserved(x,z){
    if(x< -1100||x> -815||z<1030||z>1375)return false;
    return abs(du(x,z))<20&&abs(dv(x,z)+28)<27||
      abs(x-mx)<19&&abs(z-mz)<18||abs(x-mx+15)<6&&z>mz-44&&z<mz||
      abs(x-birdC[0])<39&&abs(z-birdC[1])<34||
      x>zoo[0]-701&&x<zoo[0]-539&&z>zoo[1]+592&&z<zoo[1]+651||
      abs(x+855)<22&&z>1159&&z<=1196;
  }
  const inLot=(x,z)=>abs(x-zoo[0]+661)<35.2&&abs(z-zoo[1]-621)<20.2;
  function blocked(x,z){
    if(x< -1060||x> -880||z<1050||z>1340)return false;
    return MonkeyPark.inside(x-monkeyOrigin[0],z-monkeyOrigin[1])||
      abs(du(x,z)+.5)<14.5&&abs(dv(x,z)+28)<23||
      hypot((x-birdC[0])/17.2,(z-birdC[1])/15.2)<1.015;
  }
  // Ease each platform back into the slope before reaching the next one.
  // Terrain, feet and vegetation all call this before the pond is carved.
  function grade(x,z,h,stations){
    const pad=(i,dx,dz,r)=>{
      const t=max(0,1-hypot(max(0,dx),max(0,dz))/r);
      h+=(stations[i].H-h)*t*t*(3-2*t);
    };
    // The service road wraps around the southwest corner of the deck.
    // End the fill parallel to the road so the ramp doesn't cut across it.
    if(abs(x-mx)<40&&abs(z-mz)<42){
      const setback=(z-mz)-(x-mx)*(18.6/35.86);
      pad(43,max(abs(x-mx+2)-19,(setback-20)*4),abs(z-mz)-16,17);
    }
    if(abs(x-gx)<57&&abs(z-gz)<57)pad(42,abs(du(x,z))-17,abs(dv(x,z)+25)-29,17);
    if(abs(x-birdC[0])<59&&abs(z-birdC[1])<55)pad(41,abs(x-birdC[0])-30.8,abs(z-birdC[1])-27,23);
    return h;
  }
  // Bake a single small hide atlas. Seeded, clipped cells follow the neck
  // and legs in bind space, so patches never lift off or swim as heads bend.
  function* hideMap(T){
    const size=512,n=23,step=size/n;
    const page=document.createElement('canvas');page.width=page.height=size;
    const g=page.getContext('2d');
    let seed=8273;
    const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    g.fillStyle='#f4d49a';g.fillRect(0,0,size,size);
    const sites=[];
    for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)
      sites.push([(i+next()*.82-.41)*step,(j+next()*.82-.41)*step]);
    const tones=['#9d522a','#a75f35','#aa5c27','#95532e','#b56832','#874425','#995126'];
    for(let i=0;i<=n;i++){
      if(i%4===0)yield;
      for(let j=0;j<=n;j++){
        const [x,y]=sites[i*(n+1)+j];
        let shape=[[-36,-36],[36,-36],[36,36],[-36,36]];
        // Only sites within 65 pixels can touch the clipped cell.
        for(let u0=max(0,i-3);u0<=min(n,i+3);u0++)for(let v0=max(0,j-3);v0<=min(n,j+3);v0++){
          const [a,b]=sites[u0*(n+1)+v0];
          const u=a-x,v=b-y,k=(u*u+v*v)*.5;
          if(!k||k>2116)continue;
          const clipped=[];
          let p=shape.at(-1),from=p[0]*u+p[1]*v-k;
          for(const q of shape){
            const to=q[0]*u+q[1]*v-k;
            if((to>0)!==(from>0)){
              const w=from/(from-to);
              clipped.push([p[0]+(q[0]-p[0])*w,p[1]+(q[1]-p[1])*w]);
            }
            if(to<=0)clipped.push(q);
            p=q;from=to;
          }
          shape=clipped;
        }
        const inset=.828+next()*.07,ink=tones[Math.floor(next()*tones.length)];
        g.lineJoin='round';g.fillStyle=g.strokeStyle=ink;g.lineWidth=1.6;g.beginPath();
        for(const [a,b] of shape)g.lineTo(x+inset*a,y+inset*b);
        g.closePath();g.fill();g.stroke();
      }
    }
    // Unpatterned skin, eyes, and hooves sample only the neutral corner.
    g.fillStyle='white';g.fillRect(0,size-40,40,40);
    const map=new T.CanvasTexture(page);map.colorSpace=T.SRGBColorSpace;
    return map;
  }

  function herd(T,scene,night){
    return ZooRig.exhibit(T,scene,'长颈鹿园 · 草食区',-612,521,98,function*(group){
      const {bone,oval,loft,finish}=ZooRig.build(T),moves=[];
      const tan=0xd09a59,light=0xf2ce93,cream=0xf8e1b8,mane=0x613c26,hoof=0x45352d,eye=0x1d1713;
      function giraffe(x,z,k,yaw,phase,shade){
        const root=bone(null),neck=bone(root,.53,2.53),upper=bone(neck,1.02,3.81);
        const head=bone(upper,1.34,4.72),jaw=bone(head,1.49,4.61);
        const ears=[],lids=[];
        const spots=(tone,uv,u,v,w)=>{
          const side=w<0?-1:1;
          // A shoulder and a belly gradient break up the uniform fill.
          tone.set(shade).multiplyScalar(.84+.16*Math.min(1,Math.max(0,(v-1.72)*1.65)));
          uv.push(.47+(u+.64*w)*.176+.045*sin(phase+v),.092+v*.163+.04*w+.024*sin(phase*4+u*2+side*.14));
        };
        // High withers, a deep chest and a shorter croup.
        loft('x',[
          [-1.03,2.19,.064,.086,root],[-.96,2.18,.29,.258,root],[-.78,2.18,.397,.355,root],
          [-.59,2.15,.409,.386,root],[-.32,2.14,.407,.406,root],[.04,2.19,.455,.446,root],
          [.39,2.27,.511,.421,root],[.64,2.32,.527,.372,root],[.84,2.38,.43,.323,root],
          [1.01,2.39,.235,.19,root],[1.045,2.42,.08,.075,root]
        ],spots,18);
        oval(root,-.1,1.888,0,.682,.18,.329,cream,12);
        for(const side of [-1,1])for(const f of [-1,1]){
          const a=f*.67,b=.205*side,hind=f<0,t=side*(hind?.13:-.105),toe=a+t+(hind?-.09:.02);
          loft('y',[[.025,toe+.048,.134,.098,root,b],[.113,toe+.046,.112,.091,root,b],[.173,toe,.067,.071,root,b]],hoof,9);
          loft('y',[[.115,toe,.064,.067,root,b],[.217,toe-.032,.077,.084,root,b],
            [.315,toe-.021,.061,.057,root,b],[.82,toe-.022,.055,.055,root,b],
            [1.025,toe+(hind?-.069:.024),.079,.071,root,b],[1.19,toe+(hind?-.085:.029),.089,.087,root,b]],light,10);
          loft('y',[[.94,toe+(hind?-.06:.02),.061,.067,root,b],
            [1.106,toe+(hind?-.103:.049),.093,.087,root,b],[1.22,toe+(hind?-.09:.052),.101,.085,root,b],
            [1.34,toe+(hind?-.051:.036),.086,.081,root,b],[1.66,a+(hind?.039:-.041),.14,.12,root,b],
            [1.89,a+(hind?.065:-.031),.222,.163,root,b],[2.163,a,.271,.186,root,b],[2.414,a,.196,.136,root,b],
            [2.52,a,.038,.035,root,b]],spots,12);
        }
        const tail=bone(root,-.971,2.34),tip=bone(tail,-1.13,1.58);
        loft('y',[[1.33,-1.124,.024,.02,tip],[1.62,-1.13,.028,.026,tip],[2.045,-1.107,.035,.029,tail],[2.32,-.96,.061,.046,tail]],tan,7);
        loft('y',[[.98,-1.162,.008,.008,tip],[1.115,-1.142,.059,.046,tip],[1.28,-1.128,.073,.051,tip],
          [1.49,-1.123,.028,.032,tip]],mane,8);
        // Weighted transition rings keep the neck joined to the shoulder.
        loft('y',[[2.34,.53,.427,.349,root],[2.57,.62,.392,.325,root,0,neck,.44],
          [2.91,.72,.337,.268,neck],[3.24,.86,.291,.228,neck],[3.54,.955,.245,.193,neck],
          [3.82,1.044,.204,.168,neck,0,upper,.53],[4.16,1.168,.175,.145,upper],
          [4.44,1.25,.156,.139,upper],[4.72,1.335,.158,.149,upper],[4.84,1.36,.119,.138,head]],spots,16);
        const ridge=[[2.63,.24,.049,.067,neck],[2.91,.37,.065,.065,neck],[3.24,.535,.06,.054,neck],
          [3.54,.688,.058,.053,neck],[3.82,.81,.057,.049,neck,0,upper,.54],
          [4.16,.97,.055,.044,upper],[4.44,1.07,.05,.04,upper],[4.78,1.156,.042,.031,upper]];
        loft('y',ridge,mane,7);
        for(let j=0;j<7;j++){
          const [h,u,,,joint]=ridge[j];
          for(let l=0;l<4;l++){
            const v=l/4,a=u+(ridge[j+1][1]-u)*v,b=h+(ridge[j+1][0]-h)*v;
            loft('y',[[b,a,.035,.036,joint],[b+.088,a-.027-.011*sin(j*3+l),.014,.014,joint]],mane,5);
          }
        }
        // Forehead, tapering nose, soft upper lip and chewing lower jaw.
        loft('x',[[1.149,4.77,.093,.109,head],[1.244,4.796,.192,.185,head],[1.395,4.806,.235,.204,head],
          [1.55,4.785,.203,.173,head],[1.69,4.739,.145,.137,head],[1.863,4.68,.106,.126,head]],tan,14);
        loft('x',[[1.37,4.625,.087,.13,jaw],[1.56,4.572,.056,.116,jaw],[1.82,4.537,.048,.099,jaw],
          [1.95,4.537,.043,.092,jaw],[1.992,4.546,.026,.067,jaw]],light,12);
        oval(head,1.85,4.586,0,.17,.026,.119,0x684331);
        loft('x',[[1.628,4.699,.087,.132,head],[1.808,4.668,.116,.14,head],[1.943,4.66,.09,.15,head],
          [2.008,4.637,.052,.132,head],[2.034,4.63,.019,.082,head]],light,14);
        oval(head,1.6,4.943,0,.084,.064,.088,0xbc7943);
        for(const s of [-1,1]){
          const ear=bone(head,1.253,4.886,.136*s);ears.push(ear);
          for(const [off,rad,col] of [[0,1,tan],[.025,.72,0xeaac86]]){
            const rows=[[.131,1.263,.033,.034,ear,4.9],[.218,1.21,.054,.065,ear,4.942],
              [.335,1.149,.062,.081,ear,4.994],[.453,1.099,.013,.012,ear,5.036]];
            const strip=rows.map(([d,u,rx,ry,j,v])=>[d*s,u+off,rx*rad,ry*rad,j,v]);
            loft('z',s<0?strip.reverse():strip,col,9);
          }
          loft('y',[[4.914,1.323,.052,.046,head,s*.087],[5.079,1.278,.033,.033,head,s*.112],
            [5.162,1.25,.043,.04,head,s*.119]],tan,9);
          oval(head,1.248,5.169,s*.119,.058,.054,.051,mane,10);
          oval(head,1.516,4.834,.175*s,.085,.062,.037,0xb67844,11);
          const lid=bone(head,1.533,4.839,.202*s);lids.push(lid);
          oval(lid,1.533,4.838,.202*s,.055,.043,.034,0x583622,12);
          oval(lid,1.548,4.841,.22*s,.034,.034,.021,eye,11);
          oval(lid,1.563,4.856,.24*s,.009,.008,.004,0xfff8e7,7);
          oval(head,1.514,4.88,.185*s,.072,.011,.038,mane);
          oval(head,1.931,4.69,.136*s,.046,.021,.01,0x634530);
          for(const [a,h,r] of [[1.292,4.746,.067],[1.37,4.68,.047],[1.42,4.948,.042],[1.63,4.758,.033]])
            oval(head,a,h,(a>1.57?.137:.161)*s,r,r*.78,.031,0xa36134,8);
        }
        moves.push(t=>{
          const u=(night?t*.14:t)+phase;
          const feed=night?.21:Math.pow(.5+.5*sin(u*.59),2);
          root.position.set(x,37,z);root.scale.setScalar(k);root.rotation.y=yaw;
          neck.rotation.z=-(.016+.206*feed)+.014*sin(u*1.68);
          upper.rotation.z=-.112*feed+.035*sin(u*.67);
          neck.rotation.x=.061*(1-feed)*sin(u*.76);
          head.rotation.set(.049*sin(u*1.1),(.4*sin(u*.58)+.167*cos(u*1.21))*(1-feed),.073+.056*sin(2*u)-.043*feed,'YXZ');
          jaw.rotation.z=-.062*(.5+.5*sin(6.1*u));jaw.rotation.y=.031*sin(3.05*u);
          tail.rotation.x=.38*sin(u*1.78)*(.7+.52*cos(u*.72));
          tip.rotation.x=.61*cos(u*1.78)*(.66+.32*sin(u*.67));tail.rotation.z=-.114-.12*cos(u*1.7);
          for(let f=0;f<2;f++){
            ears[f].rotation.y=.26*sin(u*1.38+f*3)+.31*Math.pow(.5+.5*sin(u*3.57+f*2),8);
            lids[f].scale.y=1-.94*Math.pow(.5+.5*cos(1.55*u),340);
          }
        });
      }
      // Two alpacas graze in a separate, lower paddock at the west rail.
      function alpaca(x,z,k,yaw,tint,phase){
        const base=bone(null),neck=bone(base,.322,.896),head=bone(neck,.46,1.369);
        const ears=[],pale=0xfff0d3,nose=0x50392e;
        for(const f of [-1,1])for(const s of [-1,1]){
          const a=.3*f+s*.031,b=.108*s;
          loft('y',[[.013,a+.026,.062,.046,base,b],[.065,a+.018,.05,.042,base,b],
            [.115,a,.031,.037,base,b]],hoof,8);
          loft('y',[[.062,a,.038,.036,base,b],[.215,a-.018,.046,.041,base,b],
            [.325,a+(f<0?-.057:.009),.063,.059,base,b],[.43,a,.064,.066,base,b],
            [.586,a,.082,.081,base,b],[.805,a,.117,.102,base,b]],tint,9);
        }
        loft('x',[[-.528,.75,.09,.091,base],[-.47,.776,.216,.165,base],
          [-.335,.76,.262,.236,base],[-.07,.745,.258,.244,base],[.187,.761,.263,.252,base],
          [.337,.799,.244,.214,base],[.446,.805,.186,.172,base],[.485,.836,.082,.095,base]],tint,16);
        // Low, overlapping tufts break the silhouette at the forehead,
        // throat and fleece without transparent hair cards.
        for(let j=0;j<17;j++){
          const u=j*.047-.415;
          oval(base,u,.936+.009*sin(j*.95),.078*sin(j*1.46),.127,.081+.009*cos(4*j),.105,tint,9);
        }
        oval(base,-.485,.745,0,.116,.15,.087,tint);
        loft('y',[[.714,.304,.155,.167,base],[.889,.337,.172,.161,base,0,neck,.55],
          [1.04,.387,.136,.119,neck],[1.25,.453,.102,.096,neck],[1.38,.46,.111,.103,neck]],tint,14);
        oval(head,.476,1.385,0,.15,.139,.124,tint,12);
        oval(head,.588,1.352,0,.108,.082,.092,pale,12);
        oval(head,.654,1.346,0,.066,.046,.072,0xc9ae8d,10);
        oval(head,.638,1.301,0,.055,.009,.062,nose,9);
        oval(head,.616,1.282,0,.069,.023,.073,pale,9);
        for(const s of [-1,1]){
          const ear=bone(head,.415,1.466,s*.071);ears.push(ear);
          loft('y',[[1.446,.415,.035,.032,ear,.072*s],[1.551,.4,.049,.039,ear,.091*s],
            [1.649,.401,.017,.016,ear,.135*s],[1.67,.403,.003,.004,ear,.145*s]],tint,8);
          oval(ear,.439,1.547,.097*s,.012,.066,.025,0xb68565,8);
          oval(head,.572,1.39,.097*s,.041,.04,.027,0xb49774,10);
          oval(head,.577,1.396,.113*s,.027,.028,.019,eye,10);
          oval(head,.591,1.406,.129*s,.007,.006,.004,0xffffff,6);
          oval(head,.708,1.351,.032*s,.012,.011,.015,nose,7);
          for(let j=0;j<4;j++)oval(head,.534+.041*sin(j),1.485+.011*cos(j*4),.029*s*j,.064,.062,.047,tint,8);
        }
        moves.push(t=>{
          const u=(night?0:t)+phase,down=Math.pow(.5+.5*cos(u*.71),3);
          base.position.set(x,37,z);base.rotation.y=yaw;base.scale.setScalar(k);
          neck.rotation.z=-.079-1.89*down;
          head.rotation.set(.065*sin(3.9*u),.58*sin(u*.9)*(1-down),.12+1.055*down+.04*sin(u*5),'YXZ');
          for(let i=0;i<2;i++)ears[i].rotation.x=(i?1:-1)*(.05+.42*Math.pow(.5+.5*sin(4*u+2*i),9));
        });
      }
      alpaca(-619.67,534.45,1,-.87,0xf1e2c3,1.47);yield;
      alpaca(-617.35,533.73,.87,-2.14,0xb47a48,3.8);yield;

      const browse=(x,z,k,t,color)=>giraffe(x,z,k,Math.atan2(z-529,-607.45-x),t,color);
      browse(-610.46,529.89,1,.25,0xfff7ee);yield;
      browse(-604.83,528.26,.86,5.4,0xffedda);yield;
      giraffe(-615.24,519.3,.949,2.83,2.82,0xecc798);yield;
      const coat=yield* hideMap(T);
      const herd=finish('长颈鹿园 · 长颈鹿与羊驼',[-612,39.5,527,13.8],coat);
      group.add(herd);
      return t=>{for(const step of moves)step(t)};
    });
  }

  function build({T,scene,texture,finish,canopy,duff,grow:tree,bush:shrub,twig,singer,water,obstacles,occluders,seats,night,winter,season,worldS:S}){
    const world=scene;
    let dx,dz,lift,yaw,C,D;
    function place(offset,i){
      [dx,dz]=offset;lift=S.lift(i);yaw=i===42?-deerYaw:0;C=cos(yaw);D=sin(yaw);
      scene=new T.Group();scene.position.set(dx,lift,dz);scene.rotation.y=yaw;
      world.add(scene);scene.updateWorldMatrix(true,false);
    }
    const X=(x,z)=>dx+C*x+D*z,Z=(x,z)=>dz-D*x+C*z;
    const ground=(x,z)=>S.ground(X(x,z),Z(x,z))-lift,trail=(x,z,margin)=>S.trail(X(x,z),Z(x,z),margin);
    const grow=(x,z,...args)=>tree(X(x,z),Z(x,z),...args);
    const bush=(x,y,z,...args)=>shrub(X(x,z),y+lift,Z(x,z),...args);
    let seed=3108;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const boxG=new T.BoxGeometry(),ballG=new T.SphereGeometry(1,10,7),
      poleG=new T.CylinderGeometry(1,1,1,8),rockG=new T.DodecahedronGeometry(1,0);
    const wall=new T.MeshLambertMaterial(),lit=new T.MeshBasicMaterial(),tile=winter?0xd8e2ef:0x323e47;
    // One shared pigment map, in metres. Use the existing canopy and
    // litter only on flat paving. No new texture fetches on the animals.
    const coat=new T.MeshLambertMaterial();
    function weather(material,course){
      const path=course==='paving';
      material.customProgramCacheKey=()=> 'zoo-'+course+'-'+season;
      material.extensions={derivatives:true};
      material.onBeforeCompile=shader=>{
        shader.uniforms.aggregate={value:finish};
        if(path)Object.assign(shader.uniforms,{shadeSheet:{value:canopy},leaves:{value:duff}});
        const vary='varying vec3 wallUV; varying vec2 gardenXZ;\n';
        shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
          gardenXZ=(modelMatrix*vec4(p,1.)).xz;
          vec2 face=abs(normal.y)>.6?p.xz:vec2(abs(normal.z)>.6?p.x:p.z,p.y);
          wallUV=vec3(face,p.y-37.);
        `);
        shader.fragmentShader=vary+'uniform sampler2D aggregate,shadeSheet,leaves;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec4 grit=texture2D(aggregate,wallUV.xy*.39);
          vec4 wash=texture2D(aggregate,wallUV.xy*mat2(.123,.051,-.051,.123));
          float foot=1.-smoothstep(-.06,.45+.38*wash.r,wallUV.z);
          ${course==='wall'?`
          // Timber follows the long edge of each rail. Stone picks up
          // streaks of rainwater and moss at the foot of the rockwork.
          float timber=smoothstep(.052,.084,diffuseColor.r-diffuseColor.g*1.65);
          float vein=texture2D(aggregate,wallUV.yx*vec2(.39,.14)).b;
          float rain=(grit.b-.5)*.26+(wash.r-.5)*.48;
          float grain=mix(rain,.55*(vein-.5)+.25*(grit.b-.5),timber);
          diffuseColor.rgb*=1.+grain+.52*(grit.r-.5)+.38*(grit.g-.5);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.64,.44),foot*(1.-timber)*.92);
          `:`
          vec2 q=wallUV.xy/vec2(${path?'1.02,.54':'.41,.17'});
          #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
          float footprint=max(fwidth(q.x),fwidth(q.y));
          #else
          float footprint=clamp(length(vViewPosition)*.005,0.,1.);
          #endif
          q.x+=.5*mod(floor(q.y),2.);
          vec2 dist=.5-abs(fract(q)-.5);
          float shade=fract(dot(floor(q),vec2(.6321,.3415)));
          float edge=1.-smoothstep(.005,.023+footprint,min(dist.x,dist.y));
          diffuseColor.rgb*=1.+(.16*(shade-.5)-.45*edge)*(1.-smoothstep(.04,.55,footprint))
            +.36*(grit.g-.5)+.27*(grit.r-.5)+.43*(wash.r-.5);
          ${path?`
          float cover=1.-texture2D(shadeSheet,(gardenXZ*vec2(1.,-1.)+vec2(2480.,2000.))/4000.).r;
          vec4 leaf=texture2D(leaves,gardenXZ*mat2(.198,.117,-.117,.198));
          float litter=leaf.a*(.21+.73*cover+.45*wash.r)*${winter?'.2':season===2?'1.5':'.84'};
          diffuseColor.rgb=mix(diffuseColor.rgb,leaf.rgb,min(.89,litter));
          diffuseColor.rgb*=1.-cover*(.28+.4*grit.r);
          `:'diffuseColor.rgb*=1.-.26*foot;'}
          `}
        `);
      };
      return material;
    }
    weather(wall,'wall');
    const brick=weather(new T.MeshLambertMaterial(),'brick');
    const pavers=weather(new T.MeshLambertMaterial(),'paving');
    const groups=[],obj=new T.Object3D(),ink=new T.Color();
    let bins=new Map(),location;
    function begin(name,x,z,r){location={name,x:X(x,z),z:Z(x,z),r,parts:[]};groups.push(location);bins=new Map()}
    function put(geo,mat,x,y,z,w,h,d,color,ry=0,rx=0,rz=0){
      if(mat===wall&&(geo===ballG||geo===poleG))mat=coat;
      const key=geo.id+':'+mat.id;
      if(!bins.has(key))bins.set(key,{geo,mat,items:[]});
      obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz,'YXZ');obj.updateMatrix();
      bins.get(key).items.push([obj.matrix.clone(),color]);
    }
    const box=(...a)=>put(boxG,wall,...a),glow=(...a)=>put(boxG,lit,...a),ball=(...a)=>put(ballG,wall,...a);
    const masonry=(...a)=>put(boxG,brick,...a),pave=(...a)=>put(boxG,pavers,...a);
    const solid=(x,z,r)=>obstacles.push({x:X(x,z),z:Z(x,z),r});
    function rod(a,b,r,color){
      const v=new T.Vector3(...a),u=new T.Vector3(...b),len=u.distanceTo(v);
      const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize()),'YXZ');
      put(poleG,wall,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,color,rot.y,rot.x,rot.z);
    }
    function end(){
      for(const batch of bins.values()){
        const {geo,mat,items}=batch;
        const part=new T.InstancedMesh(geo,mat,items.length);
        items.forEach(([m,color],i)=>{part.setMatrixAt(i,m);part.setColorAt(i,ink.set(color))});
        batch.part=part;part.name=location.name;scene.add(part);location.parts.push(part);
        if((mat===wall||mat===brick)&&geo!==ballG&&geo!==poleG)occluders.push(part);
      }
    }
    // Bake in physical proportions before packing into a single draw.
    // Two cells for the long gate inscription. Pad the other cells to
    // prevent neighbouring lettering bleeding into distant mip levels.
    const paint=document.createElement('canvas');paint.width=2048;paint.height=512;
    const ctx=paint.getContext('2d'),vertices=[],uv=[],indices=[],atlas=texture(paint);
    const face=document.createElement('canvas'),plates=[];
    let count=0;
    function sign(label,x,y,z,width,height,angle=0,fg='#ffdfa2',bg='#49291d'){
      const stone=!bg,slots=stone?2:1;
      if(count+slots>16||count%4+slots>4)throw new RangeError('Zoo sign atlas full');
      const a=count%4*512,b=Math.floor(count/4)*128,w=slots*512;
      count+=slots;
      face.height=stone?180:144;face.width=Math.round(face.height*width/height);
      const g=face.getContext('2d');
      if(stone){
        // Raised red characters on dressed sandstone. Keep the light lip
        // above the paint, with a narrow dark return below each stroke.
        g.fillStyle='#b39975';g.fillRect(0,0,face.width,face.height);
        const tile=Patina.grainMap(true);
        if(tile){
          g.globalCompositeOperation='overlay';g.globalAlpha=.88;
          g.drawImage(tile,0,0,face.width,face.height);
          g.globalCompositeOperation='source-over';g.globalAlpha=1;
        }
        const shade=g.createLinearGradient(0,0,0,180);
        for(const [y,color] of [[0,'#3418069c'],[.18,'#53362115'],[.7,'#f0d79a0a'],[1,'#493324a5']])shade.addColorStop(y,color);
        g.fillStyle=shade;g.fillRect(0,0,face.width,180);
        g.font='bold 138px "Kaiti SC","STKaiti","Songti SC","Noto Serif CJK SC",serif';
        g.textAlign='center';g.textBaseline='middle';
        for(const [u,v,color] of [[2,7,'#3b211887'],[1,4,'#521911'],[0,-2,'#f79b61'],[0,0,fg]]){
          g.fillStyle=color;
          g.fillText(label,face.width/2+u,90+v,face.width-44);
        }
      }else{
        const park=bg==='#245782';
        Patina.sign(g,label,park?'stone':'trail','',label.includes('投喂')?80:90,
          {fg:park?'#fff4d4':fg,bg,bd:park?'#d9dfda':'#d1b880'});
      }
      ctx.drawImage(face,a,b,w,128);
      const ca=cos(angle),sa=sin(angle),depth=stone?1.04:.22;
      box(x-sa*(depth*.5+.003),y,z-ca*(depth*.5+.003),width+.058,height+.05,depth,stone?0x8b6d4e:0x513929,angle);
      if(location.start===undefined)location.start=indices.length;
      location.length=(location.length||0)+6;
      const i=vertices.length/3;
      plates.push(label);
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        const px=x+(u-.5)*width*ca,pz=z-(u-.5)*width*sa;
        vertices.push(X(px,pz),lift+y+(v-.5)*height,Z(px,pz));
        uv.push((a+2+u*(w-4))/2048,1-(b+2+(1-v)*124)/512);
      }
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    const ebony=0x44281c,brass=0xe1ae52;
    function roof(x,y,z,w,d,dir=0){
      for(const f of [-1,1]){
        const off=d*.25*f;
        box(x+sin(dir)*off,y,z+cos(dir)*off,w,.24,d*.54,tile,dir,f*.32);
        box(x+sin(dir)*off*2,y-d*.077,z+cos(dir)*off*2,w+.1,.21,.23,0x283037,dir);
      }
      box(x,y+d*.085+.09,z,w+.46,.27,.3,0x394047,dir);
      for(const f of [-1,1])box(x+f*cos(dir)*w*.49,y+d*.085+.27,z-f*sin(dir)*w*.49,1.1,.16,.28,0x3c4246,dir,0,f*.42);
    }
    function bench(x,y,z){
      for(let j=0;j<4;j++)box(x+j*.13,y+.47,z,.12,.08,2,0xa87148);
      for(const f of [-1,1])box(x+.2,y+.22,z+f*.77,.48,.45,.12,0x353d3c);
      for(let j=-1;j<=1;j++)solid(x+.18,z+j*.65,.34);
    }
    place(zoo,36);
    begin('合肥野生动物园 · 藤蔓石门',-570,577,275);
    function rock(x,y,z,w,h,d){
      put(rockG,wall,x,y,z,w,h,d,[0x826957,0xa2886e,0xa99a82,0x776858][floorRand(4)],rand(),rand()*.4,rand()*.25);
    }
    function floorRand(n){return Math.floor(rand()*n)}
    // Keep the sight lines from the arch and the two public paths open.
    for(let j=0;j<360;j++){
      const x=-644+rand()*140,z=472+rand()*128;
      if(z>592||trail(x,z,true)<2.65||abs(x+570)<19&&z>554||hypot(x+554,z-508)<20||
        abs(du(X(x,z),Z(x,z)))<19&&abs(dv(X(x,z),Z(x,z))+28)<31)continue;
      grow(x,z,7+rand()*9,.15+rand()*.16);
      if(j%3!==1)bush(x,ground(x,z),z,1.7+rand()*2.1);
    }
    function bed(x,z,length){
      masonry(x,37.23,z,1.56,.46,length,0x81786b);
      box(x,37.46,z,1.67,.1,length+.1,0xb9af99);
      box(x,37.52,z,1.44,.08,length-.18,0x443a2a);
      for(let i=0;i<length;i++){
        const v=z-length*.5+i+.5;
        bush(x,37.5,v,1.35,3,season===0);solid(x,v,.8);
        if(!winter)for(let j=0;j<5;j++)
          put(rockG,wall,x+rand()*1.2-.6,38.055+rand()*.35,v+rand()-.5,.088,.076,.105,j%2?0xe2b445:0xe28762);
      }
    }
    for(const side of [-1,1]){
      bed(-570+side*9,587,8);
      bed(-570+side*6.8,568.5,7);
      const forks=[];
      for(const z of [566,571,589]){
        const x=-570+side*(z>580?9:6.8);
        const t=grow(x,z,8.7+rand()*2,.18);
        if(!night)forks.push(twig(t,side*1.24,.55,cos(z)*.48));
        box(x-side*1.2,38.55,z,.11,3.1,.11,0x304439);
        put(ballG,lit,x-side*1.2,40.2,z,.23,.32,.23,0xffe8af);
      }
      if(!night)singer(36,forks);
      bench(-570+side*5.2,37,568);
      for(let i=0;i<8;i++)bush(-570+side*(11+i*1.9),37,579,2.1);
    }
    for(const [x,z] of [[-579,561],[-562,562],[-572,549],[-568,551],[-575,548],[-566,547]]){
      if(trail(x,z,true)>2.4){grow(x,z,9+rand()*3,.22);bush(x,37,z,2.7)}
    }
    for(const f of [-1,1]){
      const x=-570+f*7;
      for(let i=0;i<17;i++){
        const y=i*.47;
        rock(x+f*(rand()*2.2-y*.29),37.45+y,577+rand()*1.1,1.45+rand(),1.76,2.3);
      }
      solid(x,577,3.5);solid(x+f*3,577,2.25);
      for(let i=0;i<11;i++){
        const u=x+rand()*3-1.3,y=37+rand()*6;
        bush(u,y,579.63,1.28+rand()*.88,3);
      }
      for(let j=0;j<16;j++){
        const u=-570+f*(10+j*1.22);
        box(u,38.06,577,.17,2.12,.17,ebony);
        // Cover the span between posts, including the last half rail.
        for(const offset of [-.39,0,.39])solid(u+offset,577,.235);
        for(const y of [37.44,38.32,38.96])box(u,y,577,1.23,.12,.14,0x554833);
      }
      const desk=x+f*7;
      masonry(desk,38.75,582,6.1,3.5,3.3,0xb7ab91);
      masonry(desk,37.42,582,6.21,.86,3.42,0x817968);
      box(desk,40.4,582,6.4,.14,3.92,0x534330);
      for(const side of [-1,1]){
        box(desk+side*3.03,38.87,583.62,.22,3.1,.22,0x705338);
        box(desk+side*2.98,37.36,583.61,.39,.7,.38,0x6d685c);
        box(desk+side*3.075,38.77,582,.08,1.46,1.75,0x374e4d);
        box(desk+side*3.13,38.77,582,.08,1.58,.075,0x917358);
        for(const y of [38.03,39.52])box(desk+side*3.13,y,582,.22,.08,1.93,0x735337);
      }
      box(desk,40.65,582,7.15,.4,4.7,0x40584a);
      for(let j=-1;j<=1;j++){
        const px=desk+j*1.8;
        box(px,38.74,583.72,1.59,1.66,.1,0x304645);
        box(px,39.373,583.773,1.51,.32,.025,0x506561);
        for(const y of [39.17,39.56])box(px,y,583.8,1.66,.065,.095,0x705236);
        for(const side of [-1,1])box(px+side*.79,38.76,583.8,.068,1.7,.11,0x735438);
        box(px,38.136,583.79,.57,.245,.048,0x1e2521);
        box(px,38.276,583.8,.67,.054,.072,0xb79f6c);
        for(const side of [-1,1])box(px+side*.306,38.14,583.8,.046,.24,.072,0xb79f6c);
        box(px,38.045,583.95,.79,.047,.52,0x85775e);
        solid(desk+j*1.8,582,1.92);
      }
      box(desk,37.93,583.91,5.9,.18,.52,0x69513e);
      sign(f===1?'游客服务':'售票处',desk,40.05,583.84,4.3,.79,0,'#fde6a3','#284033');
    }
    for(let i=-8;i<=8;i++){
      rock(-570+i,44.77-.018*i*i,577,1.85,1.85+rand()*.77,2.47);
      bush(-570+i,46.03-.017*i*i,578,2.1+rand()*.9);
    }
    // Red lettering follows a broad dressed face in the rock, beneath hanging vines.
    for(let i=-7;i<=7;i++){
      const y=44.5-.015*i*i;
      put(rockG,wall,-570+i,y,577.98,1.86,1.94,1.54,0xb89e7d,i*.35);
      if(abs(i)>4||i%2===0){
        for(let j=0;j<(abs(i)>4?8:3);j++){
          const u=-570+i+.27*sin(j+i);
          bush(u,46.55-.32*j-.012*i*i,abs(i)>5?579.68:579.36,.78);
        }
      }
    }
    sign('合肥野生动物园',-570,44.58,580.01,11.32,1.96,0,'#ab2a1b',null);
    for(const f of [-1,1]){
      const x=-570+f*14;
      for(let i=-3;i<=3;i++){
        box(x+i,40.58,584.23,.999,.14,1.64,i%2?0xf0deac:0x546b57,0,.25);
        box(x+i,40.22,585.01,.999,.28,.072,i%2?0xf0deac:0x546b57);
      }
      for(const u of [-2.8,2.8]){
        box(x+u,38.68,584.86,.11,3.4,.11,0x3c4d42);solid(x+u,584.86,.12);
      }
      for(let i=0;i<=3;i++){
        const u=-570+f*3.2,z=581+i*1.75;
        rod([u,37,z],[u,37.91,z],.065,0x454447);
        ball(u,37.95,z,.1,.1,.1,brass);solid(u,z,.12);
        if(i<3){
          for(let j=1;j<4;j++)solid(u,z+1.75*j/4,.12);
          rod([u,37.84,z],[u,37.67,z+.875],.035,0xa94c31);
          rod([u,37.67,z+.875],[u,37.84,z+1.75],.035,0xa94c31);
        }
      }
    }
    // One level threshold and two reading bays in place of 195 loose
    // square plates. Dark bands run from the queue to the service booths.
    const granite=winter?0xced6d3:0xaaa493;
    pave(-570,36.95,583,12.8,.22,40,granite);
    for(const side of [-1,1]){
      pave(-570+side*12.58,36.934,593,12.36,.22,20,granite);
      pave(-570+side*12.58,36.93,580,12.36,.22,6,0x958d7d);
      for(const x of [3.65,5.98]){
        box(-570+x*side,37.024,583,x>5?.24:.13,.057,40,0x736e63);
      }
      for(const z of [582.78,588.7,599.43])box(-570+side*12.5,37.024,z,12.18,.062,.24,0x676a63);
      for(const z of [577.7,592.5])box(-570+side*4.82,37.027,z,2.25,.058,.24,0x736e63);
      for(const z of [581,582.75,584.5,586.25])put(poleG,wall,-570+side*3.2,37.084,z,.17,.08,.17,0x343e3b);
    }
    for(const f of [-1,1])for(let k=0;k<3;k++){
      const x=-570+f*(2.8+k*.69);
      box(x,37.59,576,.21,1.18,1.2,0x3d514c);solid(x,576,.25);
      box(x,37.16,576,.29,.25,1.29,0x293333);
      box(x,38.16,576,.25,.071,1.22,0x8c9187);
      box(x,38,576.606,.15,.23,.03,0x243333);
      glow(x,38.04,576.627,.076,.037,.02,0x9bdb98);
      glow(x,38.19,576.25,.19,.06,.3,0x85df9e);
    }
    const green='#1f4d40';
    // Forecourt and west car park use the entrance's local coordinate frame.
    // Keep small details in the same instanced batches as the ticket booths.
    pave(-570,36.914,625.5,56,.21,45,winter?0xcdd4d5:0xaca492);
    for(const side of [-1,1]){
      const x=-570+side*20;
      for(const z of [611,622,633,644]){
        pave(x,37.044,z,3.4,.09,3.4,0x817d70);
        grow(x,z,7.6+1.1*cos(z),.19);
        for(const a of [-1,1])bush(x+a,37.1,z,1.55,3,season===0);
      }
      for(const z of [616,628,639]){
        bench(x-.2,37,z);
        const u=x+side*3;
        box(u,39,z,.13,4,.13,0x324d43);
        glow(u,41,z,.43,.63,.43,night?0xffda95:0xe5ebdf);
        box(u,41.36,z,.58,.12,.58,0x324d43);solid(u,z,.14);
      }
      for(const z of [615,630,642]){
        const u=-570+side*8;
        box(u,38.83,z,.085,3.64,.085,0x424948);solid(u,z,.1);
        box(u+.5*side,39.81,z,.95,1.36,.07,side===1?0xb26040:0x266d62);
        ball(u+.5*side,39.98,z+.045,.24,.24,.02,0xefdba3);
      }
    }
    // A low, planted traffic island leaves the stone arch visible from the street.
    put(poleG,wall,-570,37.23,624,4.25,.44,4.25,0xa59a83);
    put(poleG,wall,-570,37.47,624,4.32,.11,4.32,0xe3d6b9);
    solid(-570,624,4.28);
    for(let j=0;j<28;j++){
      const a=j*PI/14;
      bush(-570+3.36*cos(a),37.5,624+3.36*sin(a),1.32,2,season===0);
      if(!winter)ball(-570+3.56*cos(a),38.24,624+3.56*sin(a),.31,.2,.34,j%3?0xffc554:0xd65d36);
    }
    rock(-570,38.17,624,2.9,1.18,1.34);
    // Set the small roundabout plaque on two steel stubs in the rock.
    for(const x of [-571.56,-568.44])box(x,38.46,625.04,.19,1.52,.41,0x454a43);
    sign('合肥野生动物园',-570,39.18,625.42,4.78,.78,0,'#fff5c9',green);
    // Shaded wayfinding boards face the arriving visitors.
    for(const [x,label] of [[-594,'← 停车场'],[-546,'游客服务  ↑']]){
      for(const f of [-1,1]){
        box(x+f*1.54,38.31,606,.17,2.62,.17,ebony);solid(x+f*1.54,606,.16);
      }
      box(x,38.82,606,3.6,1.14,.15,ebony);
      sign(label,x,38.82,606.256,3.44,1,0,'#f9edc9',green);
      roof(x,39.64,606,4.13,1.47);
    }
    for(const x of [-621,-613,-605])for(const z of [605,615]){
      grow(x,z,8+sin(x+z),.2);
      bush(x,37,z,2.9);
    }
    const lot=winter?0xa6aaac:0x696a67;
    // Replace the dirt tracks with a continuous paver surface. Keep
    // the original service aisle open between the marked parking bays.
    pave(-661,36.96,621,72,.22,42,lot);
    const paintLine=(x,z,w,d,angle=0)=>put(boxG,coat,x,37.078,z,w,.012,d,0xd2cbb9,angle);
    for(let j=0;j<8;j++){
      const z=609+j*4.3;
      paintLine(-648.9+(z-605.3)*.2,z,.105,1.7,.197);
    }
    for(let j=-3;j<=3;j++)paintLine(-643.65+j*.57,631-j*.114,.29,2.14,.197);
    // The service lane cuts diagonally across the original rectangular
    // lot. Keep the markings, planting and parked vehicles off it.
    function bay(x,z){
      return abs(x+656)>2.6&&trail(x,z,true)>3;
    }
    for(const z of [603,625,637]){
      for(let j=0;j<20;j++){
        const x=-688.55+j*2.9;
        if(!bay(x,z))continue;
        paintLine(x-1.45,z,.097,5.3);
        paintLine(x,z+2.61,2.82,.09);
        if(j===19||!bay(x+2.9,z))paintLine(x+1.45,z,.097,5.3);
      }
    }
    for(const z of [598,620,644])for(let j=0;j<8;j++){
      if(j===4||z===644&&j===5)continue;
      const x=-693+j*9;
      if(trail(x,z,true)<1.1)continue;
      grow(x,z,6.5+sin(j*2+z),.17);bush(x,ground(x,z),z,1.6);
      if(z===620){
        masonry(x,37.115,z,2.6,.16,1.76,0x887b6b);
        box(x,37.19,z,2.37,.05,1.52,0x544233);
      }
    }
    const carPaint=[0xe1e0db,0x395066,0x862e29,0xadb6b8,0x27303b];
    for(let i=0;i<4;i++)for(let j=0;j<20;j++){
      // Keep the accessible 3 m walkway and its cross aisle clear.
      if((j*13+i*7)%17>5||i===1)continue;
      const x=-688.55+j*2.9,z=[603,615,625,637][i],color=carPaint[(j+2*i)%5];
      if(!bay(x,z))continue;
      const trim=(a,b,c,w,h,d,paint,tilt=0)=>put(boxG,coat,x+a,37+b,z+c,w,h,d,paint,0,tilt);
      const hatch=(j+i)%3===0;
      trim(0,.265,0,1.66,.24,3.72,0x22272b);
      trim(0,.65,0,1.84,.68,4.35,color);
      trim(0,1.24,.1,1.62,.5,2.16,0x35454e);
      trim(0,1.53,.1,1.66,.096,2.22,color);
      trim(0,1.23,-1.25,1.6,.79,.08,0x455967,.81);
      trim(0,1.23,hatch?1.33:1.41,1.6,hatch?.65:.75,.08,0x34444e,hatch?-.53:-.69);
      trim(0,.5,2.18,1.73,.13,.07,0x34393c);
      trim(0,.71,2.185,.41,.16,.025,0x314557);
      for(const f of [-1,1]){
        solid(x,z+f*1.13,1.11);
        trim(f*.82,1.235,-1.25,.067,.79,.093,color,.81);
        trim(f*.82,1.235,hatch?1.33:1.41,.067,hatch?.65:.75,.093,color,hatch?-.53:-.69);
        trim(f*.82,1.24,.06,.05,.54,.095,0x25292c);
        trim(f*.91,1.07,-.85,.24,.12,.17,color);
        for(const k of [-1,1]){
          rod([x+f*.8,37.39,z+k*1.39],[x+f*.98,37.39,z+k*1.39],.32,0x22282d);
          trim(f*.985,.39,k*1.39,.024,.255,.255,0x9da3a1);
        }
        trim(f*.62,.818,2.185,.47,.15,.04,0xae3932);
        trim(f*.6,.83,-2.185,.49,.15,.05,0xf2e6c3);
      }
    }
    const parkingX=-656,parkingZ=640.65;
    box(parkingX,38.62,parkingZ,.14,3.61,.14,0x3a4547);solid(parkingX,parkingZ,.15);
    masonry(parkingX,37.13,parkingZ,.37,.38,.39,0x968e7e);
    sign('P  停车场',parkingX,39.8,parkingZ+.265,3.6,1.16,0,'#ffffff','#245782');
    // All three exhibits lie west of the arch. The old arrows sent
    // visitors east towards the boundary and posts went through the text.
    sign('← 长颈鹿与羊驼',-572.7,39.85,561.23,4.35,.84,0,'#fff1c8',green);
    sign('← 百鸟园',-567.3,39.85,561.23,4.35,.84,0,'#fff1c8',green);
    sign('← 松鼠猴园',-567.3,38.85,561.23,4.35,.84,0,'#fff1c8',green);
    for(const f of [-1,1]){
      box(-570+3*f,38.71,560.9,.21,3.58,.25,ebony);
      masonry(-570+3*f,37.16,560.9,.42,.45,.46,0x887e70);
      box(-570+3*f,40.52,560.9,.33,.12,.37,0x897859);
      solid(-570+3*f,560.9,.19);
    }
    end();
    place(birdOrigin,41);
    begin('百鸟园 · 水禽池',-554,508,175);
    // Ribbed aviary with an open lower gallery and a fine transparent net.
    const roofMat=new T.MeshBasicMaterial({wireframe:true,color:night?0x476457:0x293b36,transparent:true,opacity:.25,depthWrite:false});
    const cage=new T.Mesh(new T.SphereGeometry(1,48,16,0,PI*2,0,PI/2),roofMat);
    cage.position.set(-554,41,508);cage.scale.set(30,18,26);scene.add(cage);location.parts.push(cage);
    const point=(a,b)=>[-554+30*cos(a)*cos(b),41+18*sin(b),508+26*sin(a)*cos(b)];
    for(let i=0;i<24;i++){
      const a=(i+.5)*PI/12,p=point(a,0);
      rod([p[0],37,p[2]],p,.115,0x364d46);if(trail(p[0],p[2],true)>.45)solid(p[0],p[2],.14);
      for(let j=0;j<10;j++)rod(point(a,j*PI/20),point(a,(j+1)*PI/20),.076,0x455950);
      for(const b of [0,.62,1.18])rod(point(a,b),point(a+PI/12,b),.085,0x344a42);
    }
    // Hang the title at the entrance rib, clear of the visitor's head.
    for(const x of [-557,-551]){
      box(x,38.98,534.18,.18,4.07,.24,0x304b40);
      masonry(x,37.21,534.18,.45,.53,.44,0x8e8371);
      solid(x,534.18,.21);
    }
    box(-554,40.58,534.18,6.56,.44,.39,0x385243);
    box(-554,41.16,534.23,6.82,.14,.78,0x485449);
    sign('百鸟园',-554,40.53,534.57,4.32,1.11,0,'#f6da9b',green);
    const pond=new T.Mesh(new T.CircleGeometry(1,52),water);
    pond.position.set(-554,36.77,508);pond.scale.set(17.2,15.2,1);pond.rotation.x=-PI/2;scene.add(pond);location.parts.push(pond);
    for(let i=0;i<68;i++){
      const a=i*2.4;
      rock(-554+16.6*cos(a),36.74,508+14.8*sin(a),.37+rand(),.45+rand()*.49,.66);
    }
    for(const [x,z] of [[-566,507],[-548,497],[-560,518]]){
      const tree=grow(x,z,6.1,.145);
      const home=twig(tree,.95,.87,-.75),refuge=twig(tree,-1.25,.65,-.14);
      if(!night||x===-566)seats.push({stop:41,id:night?29:x===-560?0:10,home,refuge,face:1,size:1});
    }
    if(!night)for(const f of [-1,1]){
      const [x,y,z]=S.world(X(-554,508),36.77+lift,Z(-554,508)+f*2);
      seats.push({stop:41,id:f>0?57:60,home:[x+3,y,z],refuge:[x-3,y,z],pond:[x,z,3,1.8,.14*f,0],size:1,face:f});
    }
    // Reeds, willow branches and small resting logs on the north side of the pool.
    for(let i=0;i<38;i++){
      const a=i*.111+2.88;
      const x=-554+17.4*cos(a),z=508+15.4*sin(a);
      if(i%3===0)bush(x,36.91,z,1.5+rand(),3,season===0);
      for(let j=0;j<6;j++){
        const u=x+rand()-.5,v=z+rand()-.5;
        rod([u,36.65,v],[u+.21*rand(),37.33+rand()*.85,v+.2],.025,winter?0xc8ac71:0x849c41);
      }
    }
    for(const [x,z] of [[-561,502],[-559,502],[-549,501]]){
      rod([x,36.6,z],[x+.13,37.73,z],.145,0x6a5034);
      rod([x-1,37.79,z-.3],[x+.48,37.84,z+.1],.087,0x675242);
    }
    for(let i=0;i<9;i++)bush(-563+rand()*17,37,496+rand()*2,1.4+rand());
    end();
    place(giraffeOrigin,42);
    begin('长颈鹿园 · 木栈栏',-612,521,185);
    for(let i=0;i<=14;i++){
      const x=-626+i*2;
      const h=x< -616?1:1.38;
      box(x,37+h/2,538,.19,h,.18,ebony);
      if(i<14)for(const y of [37.4,37+h-.14])box(x+1,y,538,2,.144,.15,0x99643c);
    }
    for(const x of [-626,-598]){
      for(let i=0;i<=23;i++)box(x,37.65,492+i*2,.18,1.3,.18,ebony);
      for(const y of [37.46,38.24])box(x,y,515,.17,.16,46,0x99643c);
    }
    for(const y of [37.46,38.24])box(-612,y,492,28,.18,.16,0x99643c);
    sign('长颈鹿园',-606,38.09,538.29,3.14,.76,0,'#ffe6b3',green);
    for(const x of [-623,-614])for(const z of [498,504])box(x,40.6,z,.47,7.2,.47,0x684b35);
    roof(-618.5,44.9,501,12,9);
    for(let i=0;i<9;i++)bush(-624+rand()*24,37,495+rand()*3,1.4+rand()*2);
    for(const [x,z] of [[-623,512],[-620,515],[-602,499],[-601,506],[-621,531],[-610,495],[-608,508]]){
      grow(x,z,8+rand()*4,.24);bush(x,37,z,2.7);
    }
    for(let j=0;j<42;j++){
      const x=-624+rand()*24,z=498+rand()*37;
      if(x< -617||z<517||x> -601){
        bush(x,37,z,1.23+rand());
        if(j%2===0)rock(x,37,z,1.2,.87,.9);
      }
    }
    // A raised feeding rack between the adult and calf.
    const rack=-607.45;
    for(const f of [-1,1]){
      box(rack+f*.86,39,529,.15,4,.17,0x63452e);
      box(rack,40.96,529+f*.47,2.1,.19,.16,0x8d643c);
      for(let j=-4;j<=4;j++)box(rack+j*.23,40.6,529+f*.36,.08,.8,.09,0x8b6039,0,f*.31);
    }
    box(rack,40.25,529,1.99,.16,.57,0x795133);
    for(let j=0;j<12;j++)put(rockG,wall,rack+rand()*1.6-.8,40.99+rand()*.16,529+rand()*.53-.26,.43,.32,.33,j%2?0x7c9e41:0x537c37);
    // Secondary, lower feed and a separate leafy bough for the rear animal.
    box(rack+.78,40.27,528.84,.94,.15,.88,0x68432b);
    rod([-617.6,37,518.6],[-617.6,40.92,518.6],.139,0x694936);
    for(const [x,y,z] of [[rack+.97,40.44,528.71],[-617.4,40.95,518.6],[rack-.66,41.11,529.22]]){
      for(let j=0;j<9;j++){
        const u=x+.36*cos(j*2.4),v=z+.36*sin(j*2.4),h=y+.16*sin(j*3.1);
        rod([x,y-.21,z],[u,h+.09,v],.019,0x786130);
        for(let f=-1;f<=1;f++)put(ballG,coat,u+.11*f,h+.079*f,v-.064*f,.148,.034,.074,
          [0x617c35,0x99a343,0x83933a][1+f],j*1.38,0,f*.48);
      }
    }
    const shadow=new T.MeshBasicMaterial({color:0x1d2417,transparent:true,opacity:.31,depthWrite:false});
    const ovalShade=new T.CircleGeometry(1,18);
    for(const [x,z,k,yaw] of [[-610.46,529.89,1,.29],[-604.83,528.26,.86,-2.87],[-615.24,519.3,.949,2.83]]){
      put(ovalShade,shadow,x-.27*k,37.012,z+.17*k,1.54*k,.59*k,1,0xffffff,yaw,-PI/2);
      for(const f of [-1,1])for(const side of [-1,1]){
        const a=f*.67+side*(f<0?.13:-.105)+(f<0?-.09:.02),b=.205*side;
        put(ovalShade,shadow,x+k*(a*cos(yaw)+b*sin(yaw)),37.016,z+k*(b*cos(yaw)-a*sin(yaw)),.208*k,.131*k,1,0xffffff,yaw,-PI/2);
      }
    }
    // Low split-rail pen behind the same public fence. The hay sits at
    // muzzle height when either alpaca lowers its head.
    for(let j=0;j<=5;j++){
      box(-615.4,37.52,538-2*j,.146,1.06,.146,ebony);
      box(-615.4-j*2,37.52,528,.146,1.06,.146,ebony);
    }
    for(const h of [37.38,37.87]){
      box(-615.4,h,533,.117,.132,10,0x98703e);
      box(-620.7,h,528,10.6,.132,.117,0x98703e);
    }
    for(const [x,z,k] of [[-619.67,534.45,1],[-617.35,533.73,.87]]){
      put(ovalShade,shadow,x-.06,37.016,z,.78*k,.38*k,1,0xffffff,x< -619?-.87:-2.14,-PI/2);
      const a=x+(x< -619?.51:-.38),b=z+.57;
      box(a,37.16,b,.94,.28,.63,0x764d2d);
      for(const f of [-1,1])box(a,37.3,b+f*.31,1.06,.107,.06,0xad8053);
      for(let j=0;j<15;j++)put(rockG,wall,a+.32*cos(j*4),37.322,b+.164*sin(j),.132,.069,.091,j%2?0xb7a35d:0xcbaf53,j*.9);
    }
    const graze=herd(T,scene,night);
    end();
    place(monkeyOrigin,43);
    begin('松鼠猴园 · 林间索桥',-520,507,139);
    const monkeys=MonkeyPark.create({T,scene,box,rod,ball,rock,pave,grow,bush,sign,solid,water,night,winter,parts:location.parts});
    // The short feeding advisory needs its own cross rail between uprights.
    box(-533.295,38.36,512.25,.15,.124,2.86,0x74553b);
    for(const z of [510.9,513.6]){
      box(-533.4,38.36,z,.18,.16,.19,0x94734e);
      masonry(-533.4,37.12,z,.28,.29,.31,0x867b6c);
    }
    // From the mapped stop the enclosure is still hidden around the bend.
    const postY=ground(-532.2,478);
    box(-532.2,postY+1,478,.17,2.39,.18,ebony);solid(-532.2,478,.16);
    masonry(-532.2,postY+.08,478,.35,.41,.35,0x948676);
    box(-532.2,postY+2.22,478,.25,.09,.25,0x93704c);
    sign('松鼠猴园  ↑',-532.2,postY+1.76,477.72,3.06,.83,PI,'#fff1c8',green);
    end();
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    atlas.needsUpdate=true;atlas.anisotropy=2;
    const plaques=new T.Mesh(geo,new T.MeshBasicMaterial({map:atlas,alphaTest:.36,color:night?0xffd19c:0xffffff}));
    plaques.name='山麓牌匾';plaques.userData.labels=plates;world.add(plaques);
    const visibleSigns=new Uint16Array(indices.length);
    geo.setIndex(new T.BufferAttribute(visibleSigns,1));
    return (x,z,t)=>{
      let refresh=false;
      for(const g of groups){
        const show=(x-g.x)**2+(z-g.z)**2<g.r*g.r;
        if(show===g.show)continue;
        g.show=show;
        if(g.length)refresh=true;
        for(const part of g.parts)part.visible=show;
      }
      if(refresh){
        let n=0;
        for(const g of groups)if(g.show&&g.length){
          for(let i=0;i<g.length;i++)visibleSigns[n++]=indices[g.start+i];
        }
        geo.setDrawRange(0,n);geo.index.needsUpdate=true;plaques.visible=n>0;
      }
      monkeys(x-monkeyOrigin[0],z-monkeyOrigin[1],t);
      graze(du(x,z)-612,dv(x,z)+543,t);
    };
  }
  return {build,grade,zooPoint,primate,savanna,deerYaw,blocked,reserved,inLot};
})();
