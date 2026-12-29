// Only shipped in the Beiyan scene. World metres, +Y up, local +Z forward.
// All motion is sampled from the same clock as the birds, including stills.
const BeiyanLife=(()=>{
  const {sin,cos,PI,hypot,atan2,min,max}=Math,tau=2*PI;
  // Dry spots along the ring, in station order. The second pair points
  // across the gravel lip into clear water, away from reeds and boardwalks.
  const banks=[
    [-298.72,367.04,.60927,-.79297],[-359.57,-162.2,.95959,.28138],
    [-320.05,-483.3,.99961,-.02796],[-487.34,-709.68,.0995,-.99504],
    [-183.27,-925.33,-.19612,.98058],[-18.51,-709.19,-.92724,-.37446],
    [-5.58,-414.87,-.99421,-.10748],[-17.39,201.18,-.35522,.93478],
    [410.6,-83.12,.7348,.67828],[542.07,-67.26,-.8403,.54213],
    [368.42,275.29,-.87098,-.49132],[-13.41,551.34,.25559,-.96679],
    [-232.11,418.22,.60927,-.79297],[-420.94,272.41,.57346,-.81923],
    [-446.58,-29.27,.47059,.88235]
  ];
  // Local axes are right and ahead as seen from 望蜀台. The inner lane
  // clears the kingfisher posts and lilies. Rounded ends keep speed and
  // heading continuous even when a player watches through a long lens.
  function course(out,origin,r,f,dr,df){
    const x=cos(origin.yaw),z=sin(origin.yaw);
    out.x=origin.x+x*r+z*f;out.z=origin.z+z*r-x*f;
    out.yaw=atan2(x*dr+z*df,z*dr-x*df);
    return out;
  }
  const turn=1.12,straight=25,leg=straight+PI*turn,speed=.85;
  function swim(out,origin,t){
    const s=(5+t*speed)%(2*leg),side=s<leg?1:-1,d=s<leg?s:s-leg;
    const a=max(0,d-straight)/turn;
    return course(out,origin,side*(min(d,straight)-straight/2+turn*sin(a)),
      30.15+side*turn*cos(a),side*cos(a),-side*sin(a));
  }
  function paddle(out,origin,t){
    const a=.4+.047*t;
    return course(out,origin,41*sin(a),76-35*cos(a),41*cos(a),35*sin(a));
  }

  // One continuous chine, rub rail and crowned deck from stern to bow.
  function shell(T){
    const pos=[],colors=[],faces=[],c=new T.Color();
    const stations=[[-1.57,0,.148],[-1.28,.196,.046],[-.85,.312,.012],
      [-.34,.363,0],[.27,.36,0],[.81,.295,.018],[1.21,.179,.082],[1.63,0,.164]];
    const profile=[[0,-.145],[.72,-.088],[.965,.048],[1,.108],[1,.134],[.89,.175],[.48,.212],[0,.226]];
    const paint=[0x833620,0xc2431e,0xe95920,0x323e43,0xffae28,0xf58116,0xf99a20];
    for(const s of [-1,1]){
      for(let j=0;j<profile.length-1;j++){
        const start=pos.length/3;
        for(let i=0;i<stations.length;i++){
          const [z,w,rise]=stations[i];
          for(const [x,y] of [profile[j],profile[j+1]]){
            const tip=Math.sign(z)*max(0,Math.abs(z)-1.13);
            pos.push(s*x*w,y+rise*(y<0?1:.61),z+tip*min(0,y-.17)*1.44);
            c.setHex(paint[j]).multiplyScalar((s>0?.99:.87)*(i===0?.73:1));
            colors.push(c.r,c.g,c.b);
          }
          if(i===0)continue;
          const k=start+(i-1)*2;
          if(s>0)faces.push(k,k+1,k+2,k+2,k+1,k+3);
          else faces.push(k,k+2,k+1,k+2,k+3,k+1);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(faces);g.computeVertexNormals();
    return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));
  }

  function create(T,scene,plan,floor,season,obstacles){
    const root=new T.Group();
    root.name='北雁湖 · 湖畔人家';scene.add(root);
    const shore=banks.map(([x,z,dx,dz])=>{
      obstacles.push({x,z,r:.41});
      return {x,z,y:floor(x,z),yaw:atan2(dx,dz)};
    });
    const swimmer={},boat={},buoy={};
    const skin=0xc88b62,tan=0xa8664b,ink=0x253037,steel=0x939e9f,ivory=0xf6e8ca;
    const material=new T.MeshLambertMaterial(),batches=[];
    const matrix=new T.Matrix4(),base=new T.Matrix4(),local=new T.Matrix4();
    const a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(0,1,0);
    const q=new T.Quaternion(),e=new T.Euler(),paint=new T.Color();
    const frustum=new T.Frustum(),bounds=new T.Sphere();
    // One instance stream per shape across all visible people. Never
    // rebuild geometry or recompile a shader when crossing a cull radius.
    function pool(geo,capacity,name){
      const m=new T.InstancedMesh(geo,material,capacity);
      m.name='北雁湖 · '+name;
      m.frustumCulled=false;m.visible=false;m.count=0;
      m.setColorAt(0,paint);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.instanceColor.setUsage(T.DynamicDrawUsage);
      root.add(m);batches.push(m);
      return m;
    }
    const oval=pool(new T.SphereGeometry(1,10,7),100+40*shore.length,'衣帽和浪花');
    const post=pool(new T.CylinderGeometry(.78,1,1,9),30+36*shore.length,'划桨和鱼竿');
    const box=pool(new T.BoxGeometry(),12+9*shore.length,'湖边装备');
    // Shallow eight-panel umbrella, one coloured canopy every few stops.
    const canopy=new T.BufferGeometry(),panels=[],fabric=[];
    for(let i=0;i<8;i++){
      const u=i*PI/4,v=u+PI/4,h=(u+v)/2;
      const rim=[cos(u),0,sin(u)],tip=[cos(v),0,sin(v)];
      const mid=[.68*cos(h),.212,.68*sin(h)],crown=[0,.37,0];
      panels.push(...rim,...mid,...crown,...tip,...mid,...rim,...crown,...mid,...tip);
      const shade=i%2?.46:1;
      for(let k=0;k<9;k++)fabric.push(shade,shade,shade);
    }
    canopy.setAttribute('position',new T.Float32BufferAttribute(panels,3));
    canopy.setAttribute('color',new T.Float32BufferAttribute(fabric,3));
    canopy.computeVertexNormals();
    const parasol=pool(canopy,5,'钓伞');
    parasol.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const hull=shell(T);hull.name='北雁湖 · 单人艇';hull.visible=false;
    hull.matrixAutoUpdate=false;root.add(hull);
    function put(m,color,x,y,z,w,h,d){
      local.makeRotationFromQuaternion(q).scale(a.set(w,h,d)).setPosition(x,y,z);
      m.setMatrixAt(m.count,matrix.multiplyMatrices(base,local));
      m.setColorAt(m.count++,paint.setHex(color));
    }
    function shape(m,color,x,y,z,w,h,d,pitch=0,yaw=0,roll=0){
      q.setFromEuler(e.set(pitch,yaw,roll,'YXZ'));
      put(m,color,x,y,z,w,h,d);
    }
    function bar(color,x,y,z,u,v,w,r,mesh=post,depth=r){
      b.set(u-x,v-y,w-z);
      const length=b.length();
      q.setFromUnitVectors(up,b.divideScalar(length||1));
      put(mesh,color,(x+u)/2,(y+v)/2,(z+w)/2,r,length/(mesh===oval?2:1),depth);
    }
    const bodyFrame=new T.Matrix4();
    function frame(actor,y){
      base.makeRotationY(actor.yaw).setPosition(actor.x,y,actor.z);
    }
    function orient(x,y,z,yaw,pitch,roll=0){
      bodyFrame.copy(base);
      base.multiply(local.makeRotationFromEuler(e.set(pitch,yaw,roll,'YXZ')).setPosition(x,y,z));
    }

    // Broken wake crests, wet shadows and rings share one translucent draw.
    const water=new T.BufferGeometry(),capacity=6144;
    const coords=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
    const tint=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
    const index=[];
    for(let i=0;i<capacity-2;i+=2)index.push(i,i+1,i+2,i+2,i+1,i+3);
    water.setAttribute('position',coords);water.setAttribute('color',tint);water.setIndex(index);
    const ripples=new T.Mesh(water,new T.MeshBasicMaterial({vertexColors:true,
      transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}));
    ripples.name='北雁湖 · 桨纹';ripples.frustumCulled=false;
    ripples.visible=false;ripples.material.forceSinglePass=true;root.add(ripples);
    let vertices=0,eye,detail;
    function vertex(x,y,z,alpha){
      coords.setXYZ(vertices,x,y,z);
      tint.setXYZW(vertices++,paint.r,paint.g,paint.b,alpha);
    }
    function edge(x,y,z,alpha){
      a.set(x,y,z).applyMatrix4(base);
      vertex(a.x,a.y,a.z,alpha);
    }
    // Project narrow horizontal slices of a mirrored silhouette onto
    // y=0. Ripple the edges and interrupt the colour with glints. No
    // additional camera pass, and no changes to the cached shore atlas.
    function mirror(t,x,z,w,d,low,high,color,opacity){
      a.set(x,0,z).applyMatrix4(base);
      const dx=a.x-eye.x,dz=a.z-eye.z,r=hypot(dx,dz)||1;
      const sx=dz/r,sz=-dx/r,m=base.elements;
      const radius=hypot(w*(m[0]*sx+m[2]*sz),d*(m[8]*sx+m[10]*sz));
      paint.setHex(color);
      const n=detail?31:9;
      for(let i=-1;i<=n+1;i++){
        const f=max(0,min(1,i/n)),h=low+(high-low)*f;
        const k=(eye.y-.003)/(eye.y+h);
        const wave=sin(h*93-t*6+z*3)+.59*cos(h*179+t*3+x*11);
        const shift=(.013+.1*h)*wave;
        const end=i<0||i>n;
        const half=radius*(1-.38*f+.065*wave)*k;
        const alpha=end?0:opacity*(1-.94*f)*(.52+.42*sin(i*2.34+4*t+wave));
        for(const s of [-1,1]){
          const offset=shift+(end?-1:s)*half;
          vertex(eye.x+dx*k+offset*sx,.003,eye.z+dz*k+offset*sz,alpha);
        }
      }
    }
    function ring(x,y,z,w,d,color,opacity,thickness=1,start=0,arc=tau){
      paint.setHex(color);
      // Collapse both ends so triangles between strips have zero area.
      const full=thickness===1;
      const n=detail?(full?14:18):7;
      for(let i=-1;i<=n+1;i++){
        const f=max(0,min(1,i/n)),angle=start+f*arc;
        const strength=i<0||i>n?0:opacity*(full?1:sin(PI*f)*(.78+.22*cos(angle*9)));
        const u=w*cos(angle),v=d*sin(angle);
        edge(x+u,y,z+v,0);
        const inner=i<0||i>n?1:1-thickness;
        edge(x+u*inner,y,z+v*inner,strength);
      }
    }
    function wake(t,width,stern,length){
      const n=detail?6:3;
      for(let i=0;i<n;i++){
        const age=(t*.58+i/n)%1;
        const r=width+age*length*.43;
        for(const s of [-1,1]){
          const z=stern-age*length;
          ring(0,.007,z,r,r*1.55,0xe1f6ee,.91*(1-age),.07+.105*(1-age),s>0?-.15:PI-1.05,1.2);
        }
      }
    }

    // Brim, silver temples and a shaded jaw keep the face legible in profile.
    function head(y,z,yaw,pitch,hat,wide,glasses,detail){
      orient(0,y,z,yaw,pitch);
      shape(oval,skin,0,.008,0,.091,.116,.095);
      shape(oval,tan,0,-.045,.025,.079,.077,.076);
      shape(oval,skin,0,-.048,.041,.074,.069,.069);
      shape(oval,0x87847b,0,.023,-.033,.098,.104,.082);
      shape(oval,hat,0,.077,-.006,.106,.078,.119);
      shape(oval,hat,0,.054,wide?0:.085,wide?.184:.103,.016,wide?.184:.103,wide?0:.12);
      if(detail){
        shape(oval,0xba7652,0,-.012,.102,.016,.027,.021);
        shape(oval,0x723e30,0,-.068,.107,.027,.003,.004);
        shape(oval,0xbcb7a5,0,-.049,.11,.033,.009,.007);
        if(wide)shape(oval,0x524b40,0,.077,-.005,.109,.019,.121);
        for(const s of [-1,1]){
          shape(oval,skin,s*.093,-.012,-.007,.016,.029,.019);
          shape(oval,0x5a4436,s*.04,.02,.091,.025,.006,.006,0,s*.28);
          shape(oval,glasses?0x263c43:0x4b332a,s*.04,.006,.094,
            glasses?.039:.013,glasses?.025:.004,.009,0,s*.29);
          if(glasses)bar(ink,s*.075,.016,.079,s*.097,.014,-.01,.004);
        }
        if(glasses)bar(ink,-.019,.01,.098,.019,.01,.098,.005);
      }
      base.copy(bodyFrame);
    }
    function coat(y,z,lean,turn,color){
      orient(0,y,z,turn,lean);
      shape(oval,color,0,-.076,0,.184,.21,.147);
      shape(oval,color,0,.058,0,.207,.207,.145);
      shape(oval,color,0,.149,0,.219,.112,.134);
      shape(oval,skin,0,.274,0,.068,.092,.066);
      shape(oval,color,0,.226,0,.117,.058,.097);
      base.copy(bodyFrame);
    }
    // Fold the arm down and out from the shoulder-to-hand segment.
    function arm(s,x,y,z,hx,hy,hz,color,sleeve){
      const dx=hx-x,dy=hy-y,dz=hz-z,d=hypot(dx,dy,dz);
      // Project the preferred elbow direction onto the plane normal to
      // the shoulder-wrist axis. Both arm segments keep their length.
      const dot=(s*.43*dx-.85*dy-.38*dz)/(d*d);
      const nx=s*.43-dot*dx,ny=-.85-dot*dy,nz=-.38-dot*dz;
      const drop=Math.sqrt(max(0,.316**2-.25*d*d))/hypot(nx,ny,nz);
      const ex=x+.5*dx+nx*drop,ey=y+.5*dy+ny*drop,ez=z+.5*dz+nz*drop;
      shape(oval,color,x,y,z,.083,.091,.084);
      bar(color,x,y,z,ex,ey,ez,.083);
      shape(oval,color,ex,ey,ez,.061,.062,.061);
      bar(sleeve?color:skin,ex,ey,ez,hx,hy,hz,sleeve?.058:.046);
      shape(oval,skin,hx,hy,hz,.043,.047,.056);
    }
    const coats=[0x427080,0xa15d35,0x556442,0x364a63,0xb3a586,0x604f43,0x76887b];
    const hats=[0xd1ae6e,0x2c3944,0xaaa288,0x76483b,0xc2c0a8];
    function angler(p,i,t){
      const color=coats[i%coats.length],hat=hats[i%hats.length],pants=i%3?0x353f44:0x5a594d;
      const phase=t+i*5.73,cycle=phase%(17+i%7);
      const bite=Math.exp(-(((cycle-5)*1.57)**2));
      const tug=bite*(.88+.12*cos(10*cycle));
      const lift=.158+.19*tug+.011*cos(phase*1.36);
      const lean=.165+.044*(i%3)-.134*tug+.012*cos(phase*1.9);
      const shift=.02+.24*lean,hand=.767+.125*tug;
      frame(p,p.y);
      ring(.09,.014,.13,.87,.74,0x111d1e,.88);
      if(i%3===0&&season!==3){
        const shade=i%2?0xd9b585:0x6694ac;
        shape(parasol,shade,-.27,1.78,-.032,.959,.94,.959,-.128,0,.109);
        bar(steel,-.56,0,-.24,-.31,2.14,-.081,.021);
        shape(oval,ink,-.31,2.125,-.081,.045,.064,.044);
        ring(.12,.009,.16,1.31,1.15,0x142028,.75);
      }
      shape(box,ink,0,.4,0,.405,.048,.34);
      shape(oval,pants,0,.493,.032,.191,.124,.189);
      for(const side of [-1,1]){
        const x=side*.146,k=x*1.27;
        // Folding stool, splayed knees, shoes planted just behind the lip.
        for(const dir of [-1,1])bar(steel,x,.02,.193*dir,x,.39,-.15*dir,.019);
        bar(pants,x*.7,.495,.01,k,.446,.38,.102);
        shape(oval,pants,k,.446,.38,.078,.082,.079);
        bar(pants,k,.446,.38,k,.105,.445,.081);
        shape(oval,ink,k,.066,.49,.076,.068,.146,0,.13*side);
        if(detail){
          shape(oval,0x757575,k,.031,.49,.077,.029,.149,0,.13*side);
          ring(k,.009,.48,.154,.22,0x111820,.83);
        }
      }
      coat(.737,shift,lean,0,color);
      if(i%3===1){
        orient(0,.738,shift,0,lean);
        shape(oval,0x414b40,0,.002,0,.206,.301,.162);
        for(const s of [-1,1])shape(box,0x727460,s*.087,-.027,.139,.103,.091,.038);
        shape(box,ink,0,.076,-.141,.132,.034,.033);
        base.copy(bodyFrame);
      }
      head(1.132,shift+.32*lean,.14*sin(.47*phase)+.21*sin(.18*phase),.068-.062*tug,
        hat,i%3!==1,i%2===0,detail);
      const long=season>1||i%3!==1;
      arm(1,.19,.88,shift+.035,.121,hand,.485,color,long);
      arm(-1,-.19,.88,shift+.035,-.134,.553+.025*sin(phase*.79),.405,color,long);

      const red=i%2?0x216480:0xb1412b;
      const length=4.05+(i%4)*.27;
      const rod=dist=>hand+dist*lift-.022*dist*dist;
      bar(ink,.121,rod(-.34),.145,.121,rod(.31),.795,.025);
      for(let k=0;k<5;k++){
        const u=.31+(length-.31)*k/5,v=.31+(length-.31)*(k+1)/5;
        bar(k===4?red:0x2b3b42,.121,rod(u),.485+u,.121,rod(v),.485+v,.014-.0019*k);
      }
      const floatZ=length+1.47-.27*tug;
      const drift=.12+.08*sin(phase*.74);
      const bob=.022*sin(phase*3.1)-.061*bite+.014;
      bar(0xf04b19,drift,-p.y+bob-.044,floatZ,drift,-p.y+bob+.091,floatZ,.015);
      if(!detail)return;
      bar(0xc9d1c7,.121,rod(length),length+.485,drift,-p.y+bob,floatZ,.0016);
      shape(oval,0xf6c64a,drift,-p.y+bob,floatZ,.024,.037,.024);
      ring(drift,.007-p.y,floatZ,.13+.22*bite,.13+.22*bite,ivory,.42,.095);
      for(let k=0;k<3;k++)bar(red,.121,rod(.13+.04*k),.615+.04*k,.121,rod(.15+.04*k),.635+.04*k,.025);
      // Tackle cooler or a lidded pail and a rod rest.
      if(i%2){
        shape(box,red,.433,.156,.058,.32,.303,.41);
        shape(box,ivory,.433,.314,.058,.333,.056,.421);
        shape(box,ink,.43,.253,.269,.088,.061,.024);
      }else{
        shape(post,red,.459,.149,.061,.18,.298,.18,PI);
        shape(post,ivory,.459,.312,.061,.193,.035,.193);
        shape(box,ink,.459,.314,.061,.108,.025,.023);
      }
      bar(steel,.122,.005,1,.122,.831,1,.011);
      bar(ink,.082,.836,1,.162,.836,1,.012);
      bar(ink,.12,rod(.12),.605,.12,hand-.067,.602,.011);
      shape(post,0x384346,.12,hand-.072,.602,.041,.061,.041,PI/2);
      shape(post,steel,.12,hand-.072,.635,.037,.023,.037,PI/2);
    }

    // A crawl recovery runs elbow first. The underwater pull returns
    // beneath the chest instead of rewinding the same arc in the air.
    const stroke=[
      [.204,.005,.638,.25,.044,.319],[.186,-.26,.464,.27,-.055,.263],
      [.18,-.426,.068,.29,-.165,.026],[.26,-.274,-.363,.282,-.072,-.24],
      [.325,.01,-.486,.33,.116,-.254],[.48,.087,-.195,.35,.238,-.135],
      [.468,.128,.163,.399,.256,.031],[.297,.136,.496,.321,.161,.246]
    ];
    function crawl(p,t){
      const phase=t*.49,beat=tau*phase;
      const breath=max(0,sin(beat*.5+.86))**6;
      const bob=.016*sin(2*beat);
      frame(p,0);
      mirror(t,0,-.137,.209,.421,0,.124,0x854634,.67);
      mirror(t,0,.228,.104,.12,.01,.216+breath*.06,0xc64e15,.64);
      ring(0,.008,-.22,.52,1.12,0x113538,.72);
      wake(t,.36,-.58,1.9);
      const suit=season===3;
      const back=suit?0x20475d:tan;
      shape(oval,back,0,-.09+bob,-.211,.205,.144,.38,-.11,0,.22*sin(beat));
      shape(oval,back,0,-.035+bob,0,.238,.116,.176,-.04,0,.32*sin(beat));
      shape(oval,tan,0,.014+bob,.112,.089,.093,.118);
      orient(.042*breath,.066+bob+.054*breath,.228,.95*breath,.73-.52*breath,.4*breath);
      shape(oval,skin,0,-.014,.022,.094,.124,.102);
      shape(oval,0xd94a18,0,.042,-.012,.107,.112,.126);
      shape(oval,0xff8728,0,.061,-.013,.103,.098,.121);
      shape(oval,ivory,0,.076,-.014,.028,.085,.123);
      shape(oval,ink,0,.006,-.006,.111,.017,.121);
      for(const s of [-1,1]){
        shape(oval,0x263745,s*.043,-.008,.113,.046,.031,.023);
        if(detail){
          shape(oval,0x477b88,s*.043,-.005,.125,.036,.022,.017);
          shape(oval,skin,s*.095,-.029,0,.02,.03,.019);
        }
      }
      shape(oval,tan,0,-.035,.121,.017,.021,.024);
      shape(oval,0x5b332d,0,-.072,.105,.025,.01,.008);
      base.copy(bodyFrame);
      for(const s of [-1,1]){
        const u=(phase+(s>0?.5:0))%1,k=Math.floor(u*8),f=u*8-k;
        const l=stroke[(k+7)%8],m=stroke[k],n=stroke[(k+1)%8],o=stroke[(k+2)%8];
        const joint=i=>m[i]+.5*f*(n[i]-l[i]+f*(2*l[i]-5*m[i]+4*n[i]-o[i]+f*(3*(m[i]-n[i])+o[i]-l[i])));
        const x=joint(0)*s,y=joint(1)+bob,z=joint(2);
        const ex=s*joint(3),ey=joint(4)+bob,ez=joint(5);
        const sy=.014+.07*sin(tau*(u-.4))+bob;
        if(ey>.05)mirror(t,ex,ez,.095,.136,0,ey,0x86553c,.54);
        shape(oval,back,.167*s,sy,0,.095,.085,.106);
        bar(back,.165*s,sy,0,ex,ey,ez,.08);
        shape(oval,back,ex,ey,ez,.056,.057,.056);
        bar(suit?back:skin,ex,ey,ez,x,y,z,.059);
        shape(oval,skin,x,y,z+.024,.049,.032,.088,.32*cos(tau*u));
        const entry=(u+.05)%1;
        if(entry<.48){
          const age=entry/.48;
          ring(s*.25,.009,.62-.79*age,.116+.29*age,.093+.21*age,ivory,.93*(1-age),.31);
          for(let j=0;j<(detail?10:3);j++){
            const u=(j*.618)%1,life=min(1,age*(1.36+u));
            const h=(.055+.068*u)*4*life*(1-life);
            const r=(.009+.017*(1-u))*(1-age);
            shape(oval,0xd6f3f1,s*(.23+.09*cos(j*7)+.21*life),h,.62-.76*age+.13*sin(j+age),
              r,1.38*r,r,1.2*life-.6,0,s*life);
          }
        }
        const kick=sin(beat*3+s*PI/2);
        ring(s*.117,.008,-1.15+.11*kick,.17,.31,0xd2e8e5,.42+.19*kick,.29);
      }
      // The safety float follows the previous path around both turns.
      swim(buoy,plan.spawn,t+2*leg/speed-1.73);
      frame(buoy,.048+.014*cos(beat));
      mirror(t,0,0,.128,.25,0,.16,0xf55216,.64);
      shape(oval,0xfd5614,0,0,0,.127,.114,.26,.052*cos(beat));
      shape(oval,0x232d34,0,.01,0,.131,.112,.04);
      ring(0,-.021,-.021,.165,.32,0xd8e6df,.56,.13);
    }

    function kayak(p,t){
      const beat=t*2.91,lift=sin(beat),reach=cos(beat);
      frame(p,0);
      mirror(t,0,0,.357,1.58,0,.29,0x7f351c,.91);
      mirror(t,0,-.108,.253,.192,.19,.86,0x953524,.69);
      mirror(t,0,-.076,.137,.137,.72,1.061,0x67503d,.46);
      ring(0,.006,0,.76,2.13,0x0e3435,.76);
      wake(t,.43,-1.02,3.98);
      for(const s of [-1,1]){
        ring(0,.009,0,.43,1.42,0xdfede5,.88,.185,s>0?.077:PI-1.45,1.373);
        const age=((beat+(s<0?PI:0))/tau)%1;
        ring(s*.797,.009,.61-3.58*age,.091+.55*age,.18+.62*age,0xe0f0e7,.8*(1-age),.23);
        for(let j=0;j<(detail?9:0);j++){
          const u=(t*1.11+j*.167)%1;
          shape(oval,0xc2dad7,s*(.138+.265*u),.006+.011*sin(j*4+beat),1.157-u*1.09,
            .019,.021*(1-u),.084);
        }
      }
      const y=.012*sin(t*2.16),roll=.032*lift;
      base.multiply(local.makeRotationFromEuler(e.set(.012*cos(t*1.92),0,-roll)).setPosition(0,y,0));
      hull.matrix.copy(base);hull.matrixWorldNeedsUpdate=true;hull.visible=true;
      shape(oval,ink,0,.204,-.029,.272,.073,.625);
      shape(oval,0x131e25,0,.239,-.026,.235,.055,.576);
      shape(oval,ink,0,.345,-.367,.206,.152,.073,-.24);
      for(const s of [-1,1]){
        shape(oval,0x384249,s*.099,.294,.161,.102,.095,.277,-.06);
        if(detail){
          bar(ink,s*.178,.222,.704,-s*.102,.252,1.139,.011);
          bar(ink,s*.195,.221,-.736,-s*.122,.233,-1.056,.011);
          bar(ivory,s*.288,.172,.785,s*.179,.206,1.165,.014);
        }
      }
      shape(oval,ink,0,.241,-1.13,.149,.025,.18);
      shape(oval,0x465154,0,.261,-1.13,.121,.014,.144);
      // Shoulder turn drives the high hand across the cockpit. Both
      // hands and the blades use the same axis, pivot and stroke clock.
      const body=0x235369,twist=-.32*reach,vest=0xd34421;
      const cx=.123*lift,cy=.696+.046*sin(beat*2),cz=.155+.045*cos(beat*2);
      const px=cos(.82*lift)*cos(.48*reach),py=-sin(.82*lift),pz=cos(.82*lift)*sin(.48*reach);
      coat(.522,-.111,.09,twist,body);
      orient(0,.53,-.102,twist,.09);
      shape(oval,vest,0,.032,0,.211,.26,.173);
      for(const s of [-1,1]){
        shape(box,vest,s*.094,.102,0,.104,.234,.261);
        shape(box,ivory,s*.115,.133,.128,.061,.037,.023);
      }
      shape(oval,ink,0,-.047,0,.217,.035,.166);
      shape(oval,ink,0,.057,0,.22,.03,.175);
      shape(box,0x632a21,0,.088,.162,.018,.211,.021);
      base.copy(bodyFrame);
      head(.92,-.064,.152*sin(beat*.3),.008,0xece2ca,false,true,detail);
      bar(0x252d32,cx-.85*px,cy-.85*py,cz-.85*pz,cx+.85*px,cy+.85*py,cz+.85*pz,.022);
      for(const s of [-1,1]){
        const k=.351*s;
        arm(s,s*.184,.668,-.09-s*.18*sin(twist),cx+k*px,cy+k*py,cz+k*pz,body,true);
        // Broad blade faces across the pull, edge-on through recovery.
        orient(cx,cy,cz,0,0);
        base.multiply(local.makeRotationY(-.48*reach)).multiply(local.makeRotationZ(-.82*lift));
        shape(oval,0xf1ba30,s*.975,0,0,.238,.094,.022,s*.46+.33*Math.abs(reach));
        shape(oval,0xb3701c,s*.916,0,0,.19,.022,.026);
        shape(oval,ink,s*.713,0,0,.02,.034,.034);
        base.copy(bodyFrame);
        if(lift*s>.62){
          const x=cx+s*px*1.01,z=cz+s*pz*1.01;
          ring(x,.014-y+roll*x,z,.236,.21,ivory,.86,.42);
          for(let j=0;j<(detail?7:2);j++){
            const f=(j*.42+beat*.82)%1;
            shape(oval,0xd1ecea,x+s*(.05+.077*sin(4*j)),.03+f*(1-f)*.43,z-.048*j+.17*f,
              .009,.018,.013,.71);
          }
        }
      }
    }

    function stream(attr,count){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,count*attr.itemSize);
      attr.needsUpdate=true;
    }
    // Moving visitors cannot be baked into the static shore sight index.
    // Reject whole actors first. Only refresh instance bounds when a
    // focus ray really reaches one of them. Ripples never obscure a bird.
    const targets=Array.from({length:shore.length+2},()=>new T.Sphere()),hits=[];
    let active=0,dirty=false;
    function blocks(probe){
      for(let i=0;i<active;i++){
        const s=targets[i];
        if(probe.ray.origin.distanceToSquared(s.center)>(probe.far+s.radius)**2||
            !probe.ray.intersectsSphere(s))continue;
        if(dirty){
          for(const m of batches)if(m.visible)m.computeBoundingSphere();
          if(hull.visible)hull.updateMatrixWorld(true);
          dirty=false;
        }
        hits.length=0;
        if(hull.visible)hull.raycast(probe,hits);
        for(const m of batches)if(m.visible&&!hits.length)m.raycast(probe,hits);
        return hits.length>0;
      }
      return false;
    }
    function tick(t,camera){
      eye=camera.position;
      // Use the actual view (including crop and print cameras). A long
      // lens can pick out a fisherman on the opposite shore.
      const zoom=camera.projectionMatrix.elements[5];
      const reach=min(450,145+zoom*14),fine=min(226,14+zoom*5);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      function visible(p,r,seat){
        const d2=(p.x-eye.x)**2+(p.z-eye.z)**2;
        if(d2>reach*reach)return false;
        detail=d2<fine*fine;
        bounds.center.set(p.x,1,p.z);bounds.radius=r;
        const inFrame=frustum.intersectsSphere(bounds);
        if(!seat){
          if(inFrame){
            const target=targets[active++];
            target.center.set(p.x,.4,p.z);target.radius=2.1;
          }
          return inFrame;
        }
        // The float can enter the finder before the angler does.
        bounds.center.set(p.x+3.58*sin(p.yaw),1,p.z+3.58*cos(p.yaw));
        bounds.radius=3.5;
        if(!inFrame&&!frustum.intersectsSphere(bounds))return false;
        const target=targets[active++];
        target.center.set(p.x+2.8*sin(p.yaw),1,p.z+2.8*cos(p.yaw));
        target.radius=4.25;
        return true;
      }
      active=0;dirty=true;
      for(const m of batches)m.count=0;
      hull.visible=false;vertices=0;
      swim(swimmer,plan.spawn,t);paddle(boat,plan.spawn,t);
      if(visible(swimmer,3.4))crawl(swimmer,t);
      if(visible(boat,7))kayak(boat,t);
      for(let i=0;i<shore.length;i++){
        if(visible(shore[i],2.1,true))angler(shore[i],i,t);
      }
      for(const m of batches){
        m.visible=m.count>0;
        if(m.visible){
          stream(m.instanceMatrix,m.count);
          stream(m.instanceColor,m.count);
        }
      }
      ripples.visible=vertices>0;
      if(vertices){
        stream(coords,vertices);stream(tint,vertices);
        water.setDrawRange(0,3*(vertices-2));
      }
    }
    // All meshes belong to the main scene and share its disposal pass.
    return {tick,blocks};
  }
  return {create,banks,swim,paddle};
})();
