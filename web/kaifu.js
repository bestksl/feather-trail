// The temple and lookout share the south slope's walk surface. The local
// coordinates of the architecture are metres before park-scale compression.
const Kaifu=(()=>{
  const {min,max,abs,hypot,sin,cos}=Math;
  const cx=-74.8,cz=202,scale=.606,depth=.724,heightScale=.742,base=19.53;
  // Preserve headroom through the gates and shorten the cross-axis to
  // show both bell towers between the trees on the south approach.
  const yaw=.12,c=cos(yaw),s=sin(yaw);
  const local=(u,v)=>[cx+c*scale*u-s*depth*v,cz+s*scale*u+c*depth*v];
  const layout=(x,z)=>[((x-cx)*c+(z-cz)*s)/scale,((z-cz)*c-(x-cx)*s)/depth];
  const [gx,gz]=local(0,51);
  const lookout={name:'开福寺观景台',x:-61,z:292,yaw:.031,pitch:.05,offset:[-96,-3],
    day:'用「生境」拍山寺同框，沿左侧步道下坡入寺。',night:'向北看塔灯与寺院夜色。'};
  const gate={name:'开福寺山门',x:gx,z:gz,yaw,pitch:.083,offset:[-90,6],
    day:'直走上石阶进殿，也可出西门，沿南湖西坡接环山路登顶。',night:'从山门沿中轴进院，或出西门沿林道上山。'};
  // The west gate feeds into the existing south trail. At the lake fork
  // a short climb joins the winding summit road on its southern arm.
  const climb=[[-100,155],[-89,145],[-81,134],[-82,121],[-84,109],[-89,99],[-94,89]];
  const paths=[
    [[-140,170],[-125,181],[-112,197],[-103,199],local(-24,0),local(0,0)],
    [local(0,0),local(0,60),[-83,255],[-87,264],[-86,276],[-78,285],[-68,291],[lookout.x,lookout.z]],
    climb
  ];
  const blend=v=>{v=min(1,max(0,v));return v*v*(3-2*v)};
  const pond=(x,z)=>hypot((x+48+.075*(z-218))/9.4,(z-218)/8.6)+.076*sin(.6*x+.22*z)+.04*cos(.61*z);
  const near=(x,z)=>x< -5&&x> -148&&z>81;
  const yard=(x,z)=>{
    if(z<169||z>235||abs(x-cx)>22)return false;
    const [u,v]=layout(x,z);
    return abs(u)<29&&abs(v)<41;
  };
  // The temple terrace has a dedicated grove. Suppress the old random
  // trees there and keep a clear sightline down the spur.
  const clear=(x,z)=>z>145&&z<263&&x> -108&&x< -23||
    z>245&&abs(x-lookout.x)<6+.68*(292-z)||hypot(x-lookout.x,z-lookout.z)<7;
  function grade(x,z,y,junctionY){
    if(z<156){
      if(z<=89||z>=130||x< -101||x> -74)return y;
      // The last bend meets the level carriageway. Keep its existing
      // crossfall and limit grading to a narrow strip west of the lake.
      const center=z<109?-94+.5*(z-89):-84+(z-109)/6;
      const lateral=blend((7-abs(x-center))/5);
      if(!lateral)return y;
      const join=z<100?blend((Shushan.road(x,z)-2.35)/1.2):1;
      const slope=junctionY-(junctionY-7.8)*max(0,z-92)/29;
      return y+(slope-y)*lateral*join*blend((130-z)/11);
    }
    const apron=max(abs(x-cx)-23,abs(z-cz)-35);
    const weight=blend(1-apron/22)*blend((z-156+min(0,(x+100)*.375))/11);
    y+=(base-y)*weight;
    const d=pond(x,z);
    if(d<2&&x> -60)y+=(base+.45-2.6*blend((1.12-d)/.34)+.09*sin(.5*x)-y)*blend((2-d)/.49);
    // A low, walkable terrace above the temple forecourt. Keep the
    // ground below the main roof and blend the path into both landings.
    const shoulder=blend((z-230)/9)*blend((58-abs(x-lookout.x))/30);
    const ridge=base+6.3*blend((z-239)/48);
    y+=(ridge-y)*shoulder;
    return y;
  }
  const localY=(x,z)=>KaifuHalls.floor(...layout(x,z));
  const board=(x,z)=>abs(x-lookout.x)<4.1&&abs(z-lookout.z)<3;
  const blocked=(x,z)=>pond(x,z)<1.045||yard(x,z)&&KaifuHalls.blocked(...layout(x,z))||
    abs(x-lookout.x)<4.22&&abs(z-lookout.z+2.87)<.19;
  function terrace(T,scene,occluders,winter){
    const pieces=[];
    const add=(x,y,z,w,h,d,color)=>pieces.push([x,y,z,w,h,d,color]);
    for(let i=0;i<30;i++)add(0,-.017,i*.2-2.9,8.2,.12,.192,
      (winter?[0x927e70,0x998472,0xab9586]:[0x886441,0x906d45,0x936c49])[i%3]);
    for(let i=-2;i<=2;i++){
      add(i*2,.51,-2.87,.15,1,.15,0x5c3924);
      add(i*2,1.02,-2.87,.21,.085,.21,winter?0xe5eef6:0xad8344);
    }
    for(let i=-15;i<=15;i++)if(i%8)add(i/4,.6,-2.87,.045,.6,.045,0x563621);
    for(const h of [.28,.92])add(0,h,-2.87,8.12,.093,.14,0x744c30);
    if(winter)add(0,.976,-2.87,8.1,.027,.14,0xe5eef6);
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length);
    const matrix=new T.Matrix4(),tint=new T.Color();
    pieces.forEach(([x,y,z,w,h,d,color],i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,tint.setHex(color));
    });
    mesh.position.set(lookout.x,base+6.3,lookout.z);
    mesh.name=lookout.name;scene.add(mesh);occluders.push(mesh);
  }
  const range=(x,z)=>blend((z-162)/75)*blend((160-abs(x+65))/78);
  function create(scene,season,night,texture,soilY,obstacles,occluders,owned,mobile,trail){
    const T=THREE,winter=season===3;
    const halls=KaifuHalls.build(T,winter,undefined,Patina.texture(T,owned));
    halls.name='Kaifu Temple';halls.position.set(cx,base,cz);halls.rotation.y=-yaw;halls.scale.set(scale,heightScale,depth);
    scene.add(halls);halls.updateMatrixWorld(true);
    halls.traverse(o=>{
      if(!o.isMesh)return;
      if(!o.material.transparent)occluders.push(o);
      if(o.material.map)owned.push(o.material.map);
    });
    terrace(T,scene,occluders,winter);
    // A small still pond, set into the same basin used for collision.
    const pool=new T.Mesh(new T.CircleGeometry(1,52),new T.ShaderMaterial({
      vertexShader:`varying vec2 st;void main(){
        st=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      uniforms:{time:{value:0},tint:{value:new T.Color(night?0x14273d:winter?0x24446b:0x285447)}},
      fragmentShader:`varying vec2 st;uniform float time;uniform vec3 tint;
        void main(){
          float waves=sin(171.*st.y+3.*sin(st.x*18.+time)+cos(st.y*21.-.7*time));
          vec3 c=tint*(1.27-.48*length(st)+.11*waves+.12*cos(st.x*21.+waves*.34));
          float bank=length(st*vec2(1.03,1.05))+.088*sin(st.x*19.)+.035*sin(36.*st.x+waves);
          c*=1.-.6*smoothstep(.49,.91,bank);
          c+=.048*smoothstep(.89,1.,waves)*smoothstep(.19,.82,bank);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    pool.scale.set(11.5,10.7,1);pool.position.set(-48,base-.24,218);
    pool.rotation.x=-Math.PI/2;scene.add(pool);
    const bough=texture('bough');
    const trees=KaifuForest.grove(T,season,night,bough,soilY,obstacles,occluders,pond,mobile,trail);
    scene.add(trees);
    // Distant canopy replaces the high-detail terrain beyond the park's
    // 165 m draw distance. Keep the peak on the bearing of the real mast.
    let distant,valley;
    function update(camera,k,t){
      pool.material.uniforms.time.value=t;
      const pos=camera.position;
      const strength=blend((pos.y-47)/25)*blend((90-pos.z)/50)*blend((160-abs(pos.x+72))/66);
      const towardsTemple=camera.matrixWorld.elements[10]<.2;
      if(strength>0&&towardsTemple&&!valley){
        valley=KaifuForest.build(T,season,night,bough,mobile,halls);
        scene.add(valley);
      }
      if(valley){
        valley.visible=strength>0&&towardsTemple;
        valley.userData.haze.value=strength;
      }
      // All of the distant relief is north of the temple. Reject it
      // before generating buffers if looking back over the south spur.
      const lookingNorth=camera.matrixWorld.elements[10]>-.92;
      if(k>0&&lookingNorth&&!distant){
        distant=KaifuForest.build(T,season,night,bough,mobile);
        scene.add(distant);
      }
      if(distant){
        distant.visible=k>0&&lookingNorth;
        if(k>0)distant.userData.haze.value=k;
      }
    }
    return {update};
  }
  return {cx,cz,scale,depth,heightScale,local,layout,base,gate,lookout,paths,near,yard,clear,grade,localY,board,blocked,range,create};
})();

// Expanded single-player/AI map. Coordinates are in metres, with q increasing
// from the avenue towards the summit. Keep the compact room layout unchanged.
const KaifuPark=(()=>{
  const {sin,cos,PI,abs,hypot,min,max}=Math;
  const unit=t=>min(1,max(0,t));
  const ease=t=>unit(t)**2*(3-2*unit(t));
  // Heights above the avenue, in metres: 5, 11, 26 and 33.
  // The road has a local datum of 20. The main plinth rises in two flights.
  const rises=[[59,71,5],[120,132,6],[200,214,6.8],[218,234,8.2],[295,311,7]];
  function level(q){
    let h=20;
    for(const [a,b,d] of rises){if(q<=a)break;h+=d*unit((q-a)/(b-a))}
    return h;
  }
  const clear=(u,q,r=0)=>abs(u)<142+r&&q> -90-r&&q<356+r;
  const inside=(u,q)=>q> -4&&q<351&&u> -124&&u<137;
  const deck=(u,q)=>abs(u)<6&&q< -65&&q> -78;
  const pools=[[-42,28,36,18],[44,28,38,18],[105,32,18,36]];
  const bridgeStart=8,bridgeEnd=48,parapet=4.6;
  // Bend the banks away from the causeway. Use the same deformation
  // for their water mesh, collision test and the ground under the water.
  const bend=(x,t)=>x===105?4.6*sin(3.2*t):0;
  const wave=(x,t)=>x===105?0:(x<0?2.1:2.7)*sin(3.65*t);
  function radius([x,z,w,d],u,q){
    const a=(u-x-bend(x,(q-z)/d))/w;
    return (a**4+((q-z-wave(x,a))/d)**4)**.25;
  }
  function grade(u,q,h){
    if(q< -99||q>461||abs(u)>242)return h;
    if(q< -42){
      const rise=-ease((-q-44)/23)*ease((99+q)/20)*ease((34-abs(u))/23);
      return h+rise;
    }
    let y=level(q);
    if(q<76&&q> -10){
      for(const p of pools)y-=1.56*ease((1.135-radius(p,u,q))/.24);
    }
    // Keep the annex foundations level, but let the flanking roads
    // climb continuously rather than copying the steps in the nave.
    if(q>54&&abs(u)>92){
      const bypass=20+33*unit((q-54)/272);
      y+=(bypass-y)*ease((abs(u)-92)/42);
    }
    if(q>346)y+=(q-346)*.09;
    const blend=ease((440-q)/88)*ease((242-abs(u))/104)*ease((q+42)/32);
    return h+(y-h)*blend;
  }
  // Leave clearance below tiled treads and pond margins on the triangulated bed.
  function bed(u,q){
    if(abs(u)<32)for(const [a,b] of rises)if(q>a-2&&q<b+2)return .32;
    return 0;
  }
  const paths=[[[0,-20],[0,0],[0,54],[0,88],[0,100],[5,104],[5,116],[0,119],[0,146],
    [0,160],[5,169],[5,193],[18,197],[18,216],[9,216],[9,235],[0,236],[0,266]],
    // Loop behind the parked cars, outside both ponds and back over
    // the head of the causeway. The west gallery rejoins this circuit.
    [[0,-15],[-30,-16],[-51,-14],[-124,-14],[-137,0],[-137,60],[-78,55],[0,54],
      [79,54],[83,73],[132,73],[133,48],[133,4],[124,-13],[43,-13],[30,-15],[0,-15]],
    [[0,236],[-31,236],[-85,236],[-137,212],[-137,166],[-137,60]]];
  for(const a of [-1,1]){
    paths.push([[0,100],[a*18,100],[a*18,116],[0,119]],
      [[0,157],[a*20,157],[a*20,166],[a*20,196],[a*19,200],[a*19,216],[a*9,216],[a*9,235],[0,236]],
      [[0,236],[a*31,236],[a*31,291],[0,291],[0,315]]);
  }
  // u, q, frontage, depth, quarter turn. Render and test the same footprints.
  const wings=[],walls=[];
  for(const a of [-1,1]){
    const t=-a;
    wings.push([a*41,105,24,14,t],[a*77,106,27,9,t],
      [a*59,89,29,9,0],[a*59,143,31,10,0],
      [a*40,167,57,16,t],[a*67,184,23,23,t],
      [a*60,260,46,14,t],[a*51,327,47,15,0]);
    walls.push([a*23.75,0,19.6,4.7,0],[a*30,80,27,6,0],
      [a*61,115,30,2.9,0],[a*63,234.6,36,3.5,0],
      [a*78,267,48,3,t],[a*80,327,32,3,t]);
  }
  wings.push([-105,185,42,16,0],[116,292,28,18,0]);
  walls.push([0,346,160,3.5,0],[116,245,44,3,0],[94,271,52,3,-1],[138,271,52,3,1]);
  const solids=[];
  function rect(x,q,w,d,turn=0){
    if(turn)[w,d]=[d,w];
    solids.push([x-w/2-.2,x+w/2+.2,q-d/2-.2,q+d/2+.2]);
  }
  for(const [u,q,w,d,t] of wings)rect(u,q,w-3,d-3,t);
  for(const [u,q,w,h,t] of walls)rect(u,q,w,.82,t);
  for(const a of [-1,1]){
    rect(-105+a*16,158,42,8.2,-1);
    rect(a*44,80,12,12);
    rect(a*22,80,15,6);
    rect(a*10.9,0,6.2,6);
    rect(a*11,146,12,13);
    rect(a*14,266,14,26);
    rect(a*14,326,16,16);
  }
  for(const a of [-1,1])rect(a*41,0,15,1.2);
  rect(0,278,42,1);rect(0,272,14,8);rect(0,331,12,2);
  rect(0,108,2.7,2.7);rect(0,184,3,3);rect(116,264,7,7);
  function blocked(u,q){
    if(!inside(u,q)&&!(u>90&&u<143&&q>240&&q<310))return false;
    if(q>bridgeStart-.2&&q<bridgeEnd+.2&&abs(abs(u)-parapet)<.42)return true;
    // Solid edges of retaining terraces. Their treads remain accessible
    // from the centre, with a passage on the far side of either wall.
    if(q>199.45&&q<214.4&&abs(u)<13.5)return true;
    if(abs(u)<64.5)for(const [a,b] of rises){
      if(q>a-.66&&q<b+.3&&abs(u)>(a===200?22.5:a===218?13.5:10.5))return true;
    }
    if(q<75)for(const pool of pools)if(radius(pool,u,q)<1.025)return true;
    for(const [a,b,c,d] of solids)if(u>a&&u<b&&q>c&&q<d)return true;
    return false;
  }
  function chart(g,s){
    g.scale(s,s);
    g.fillStyle='#cfbd96';g.fillRect(-34,-344,68,346);
    g.fillStyle='#328094';for(const [u,q,w,d] of pools)g.fillRect(u-w,-q-d,2*w,2*d);
    g.fillStyle='#aa4836';
    for(const [u,q,w,d,t] of [...wings,[0,0,48,9],[0,80,99,14],[0,146,37,21],[0,266,52,40],[0,326,45,20]]){
      const a=t?d:w,b=t?w:d;g.fillRect(u-a/2,-q-b/2,a,b);
    }
  }
  function create({T,scene,S,season,night,water,obstacles,occluders,owned,grow,bush,gateTrees,finish=Patina.texture(T,owned)}){
    const winter=season===3,group=new T.Group(),[x,z]=S.axis(0,0);
    group.position.set(x,0,z);group.rotation.y=S.bearing;
    group.name='开福寺 · 五进院落';scene.add(group);
    const hit=(u,q,r)=>{const [x,z]=S.axis(u,q);obstacles.push({x,z,r})};
    const banks=[];
    for(const [u,q,w,d] of pools){
      const rim=[],p=[u,19.55,-q],ix=[];
      for(let i=0;i<80;i++){
        const a=2*PI*i/80,c=cos(a),s=sin(a),k=1/(c**4+s**4)**.25;
        const dx=c*w*k+bend(u,s*k),dq=s*d*k+wave(u,c*k);
        rim.push([u+dx,q+dq,u+1.025*dx,q+1.025*dq]);
        p.push(u+dx,19.55,-q-dq);ix.push(0,i+1,1+(i+1)%80);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
      const m=new T.Mesh(g,water);m.name='开福寺 · 池水';group.add(m);banks.push(rim);
    }
    // The two building batches share the hall builder. Keep the distant
    // silhouette cheap and turn off ornament and interior work on other trails.
    function build(far){
      return KaifuHalls.build(T,winter,parts=>{
        const {at,pt,face,pave,box,ring,roof,columns,lintel,doors,balustrade,label,
          stone,red,beam,teal,gold,china,snow,basalt,cedar}=parts;
        const tile=0xd46b39,shade=0x873323,rail=winter?snow:0xe4ded0,granite=0x948e85;
        const here=(u,q,t=0,y=level(q))=>at(u,-q,t,y);
        const cap=(w,d,y,h,k=.63,col=tile)=>roof(w,d,y,h,k,col);
        const lantern=(u,y,v,r,ceiling)=>{
          const brass=0xb78b49;
          ring(0x4a3424,u,y,v,.036,ceiling-y+.035,.042,5);
          ring(brass,u,y-.15*r,v,.31*r,.16*r,.19*r);
          ring(0xab2020,u,y-.64*r,v,.54*r,.5*r,.31*r,12);
          ring(0xd33017,u,y-1.06*r,v,.29*r,.42*r,.54*r,12);
          ring(brass,u,y-1.15*r,v,.22*r,.1*r,.29*r);
          ring(0x8c4123,u,y-1.21*r,v,.068*r,.064*r,.22*r);
          ring(0xa91e12,u,y-1.55*r,v,.095*r,.35*r,.059*r);
        };
        // Gate halls with three open bays and narrow passing aisles.
        function portal(q,w,d,h,tiers,title){
          here(0,q);
          const span=w*.46;
          if(q===0)for(const a of [-1,1]){
            box(red,a*10.9,0,0,6.2,h,6);
            box(stone,a*10.9,0,0,6.32,.68,6.15);
            box(beam,a*10.9,1,3.06,3.96,h-1.45,.15,2);
          }
          if(q===146)for(const a of [-1,1]){
            box(red,a*11,0,0,12,h,13);
            doorsAt(a*11,6.6,10.8,h);
          }
          if(!far){
            for(const a of [-1,1])for(const side of [-1,1])for(const u of [3.1,7.5,span]){
              const v=side*(d/2-1.3);
              box(stone,a*u,0,v,1,.52,1);
              ring(red,a*u,.45,v,.41,h-.42,.37,10);
              box(teal,a*u,h-.68,v,1.65,.7,1.8);
              box(gold,a*u,h-.7,v,1.45,.11,1.8);
              hit(a*u,q-v,.41);
            }
            for(const u of [-5.35,0,5.35])lantern(u,h-.48,d*.47,1.37,h);
            label(title,h+.38,d/2+1.78,6.6,{v:d/2-.04,y:h+.38});
          }
          lintel(w,d,h);cap(w+3,d+3,h+.9,tiers===2?4.3:5);
          if(tiers===2){
            doors(w*.75,d*.68,h+3.45,2.4,7);lintel(w*.8,d*.72,h+5.62);
            cap(w*.87,d*.85,h+6.42,q===146?7:5);
          }
        }
        function doorsAt(u,v,w,h){
          box(beam,u,.48,v,w,h-.6,.3,2);
          box(red,u,.46,v+.15,w,h*.26,.12,4);
        }
        portal(0,28,10,5.9,2,'开福禅寺');
        portal(80,29,15,7.5,2,'山门殿');
        portal(146,36,21,8,2,'天王殿');
        for(const a of [-1,1]){
          here(a*44,80);
          box(stone,0,0,0,15,.8,15);
          for(let j=0;j<3;j++){
            const w=13-j*1.9,y=.8+j*5;
            doors(w-2,w-2,y,4.8,3);
            if(!far){columns(w,w,y,4.65,3,.26);if(j)balustrade(w+1,w/2+.46,y,10)}
            lintel(w+.5,w+.5,y+4.3);
            cap(w+4,w+4,y+5.1,j===2?5:3,.19);
          }
          ring(gold,0,20.65,0,.43,1.9,.06);
          if(!far)label(a>0?'钟楼':'鼓楼',4.18,6.86,3.5,{top:5.24,paint:{bg:'#273d38',bd:'#d5a759'}});
        }
        // The two lateral ranges and outlying courts have distinct spans.
        for(const [u,q,w,d,t] of wings){
          here(u,q,t);
          const high=d>15?7.2:4.8;
          const footing=abs(u)>92?4:0;
          box(stone,0,-footing,0,w-1,.65+footing,d-1);
          doors(w-3,d-3,.64,high-.7,max(3,Math.round(w/4)));
          if(!far)columns(w-1.8,d-1,.55,high-.48,Math.ceil(w/4),.22);
          lintel(w-.8,d-.9,high);
          cap(w+1,d+1,high+.79,d*.37,.69,u<0?0xc96036:tile);
          if(!far&&abs(u)===41)label(u<0?'弥陀殿':'药师殿',high+.2,d/2+.65,4,
            {v:d/2-.51,y:high+.25,paint:{bg:'#462522'}});
        }
        // Stone podium, three roofs and a deep colonnade facing the lower court.
        here(0,266);
        for(const a of [-1,1]){
          box(shade,14*a,0,0,14,11.2,26);
          doorsAt(14*a,13.08,13.5,11);
        }
        box(beam,0,0,-12,42,11,.54,2);
        if(!far){
          columns(45,33,0,10.3,9,.52);
          for(const a of [-1,1])for(let j=-2;j<=2;j++){
            ring(red,22.5*a,0,j*5.4,.51,10.6,.46);
            hit(22.5*a,266-j*5.4,.52);
          }
          for(const a of [-1,1])for(let j=-4.5;j<=4.5;j++){
            hit(j*5,266-a*16.5,.52);
          }
          for(let j=-4;j<=4;j++)if(j)lantern(5*j,9.65,17.18,1.62,10.17);
          // The three seated figures are visible from the open central bay.
          box(shade,0,0,-6.5,15,1.6,5,4);box(gold,0,1.6,-6.5,15.4,.18,5.4);
          for(const u of [-5,0,5]){
            const bronze=0xe4a63d;
            ring(gold,u,1.8,-6.8,2.15,.54,1.78,16);
            ring(bronze,u,2.27,-6.8,1.83,.62,1.12,16);
            ring(bronze,u,2.86,-6.8,1.1,2.34,1.35,12);
            ring(bronze,u,5.18,-6.8,1.35,.5,.52,12);
            ring(gold,u,5.6,-6.8,.47,.7,.87,16);
            ring(gold,u,6.28,-6.8,.87,.9,.74,16);
            ring(0x4b3733,u,7.13,-6.8,.8,.54,.58,16);
            ring(0x4b3733,u,7.67,-6.8,.38,.38,.13,12);
            for(const a of [-1,1]){
              ring(bronze,u+a*1.21,3.04,-6.32,.47,1.95,.29,10);
              ring(gold,u+a*.31,6.58,-6.041,.105,.08,.115,8);
            }
          }
          box(0x943721,0,0,-2.9,11,1.35,1.05,4);
          box(gold,0,1.35,-2.9,11.3,.14,1.24);
          for(let i=-3;i<=3;i++)box(beam,0,9.57,i*4.9,46,.68,.5,3);
          label('大雄宝殿',10.71,20.37,9,{v:17.16,y:10.46,paint:{bg:'#352123',fg:'#fbd783'}});
          label('万德庄严',8.5,13.45,6.6,{top:10.22});
        }
        lintel(46.4,34.5,10.17);cap(52,40,11,5.25,.64);
        doors(42,30,14,3.5,11);lintel(43,31,17);
        cap(48,35,17.85,5.35,.64);
        doors(38,26,20.5,3.4,9);lintel(39,27,23.45);
        cap(44,31,24.2,9.2,.68);
        here(0,326);
        for(const a of [-1,1])box(red,14*a,0,0,16,6,16,2);
        box(beam,0,0,-5,13,6,.6,2);
        for(let j=0;j<3;j++){
          const y=j*6.25,w=46-j*4,d=20-j*2;
          if(j)doors(w-2,d-3,y,6,9);
          if(!far){
            columns(w,d,y,5.8,9,.32);
            if(j)balustrade(w+1,d/2+.48,y,23);
          }
          lintel(w,d,y+5.55);cap(w+4,d+4,y+6.3,j===2?6.6:3.6);
        }
        if(!far)label('藏经楼',5.89,12.28,6.6,{v:9.96,y:5.87});
        for(const [u,q,w,h,t] of walls){
          here(u,q,t);
          if(abs(u)>90)box(shade,0,-6,0,w,6,.82);
          box(shade,0,-.15,0,w,h,.82);
          box(stone,0,-.04,0,w,.44,.89);
          if(h>4)cap(w+.7,7.2,h,2.4,.82);
          else box(tile,0,h-.18,0,w+.4,.4,1.24);
        }
        // The lower returns share their footing and coping between LODs.
        // The previous high wall and two roofs overlapped these end panels.
        for(const a of [-1,1]){
          here(a*41,0);
          box(shade,0,0,0,15,3.6,1.2);cap(16,3.4,3.6,1.26,.88);
          box(granite,0,0,0,15,.44,1.32);
          if(far)continue;
          box(cedar,0,3.15,0,15,.21,1.41);
          box(stone,0,.43,0,15,.09,1.42);
          // Shallow octagonal lattice panels. The raised stone moulding
          // catches side light, leaving the red plaster visible between bays.
          for(let j=-2;j<=2;j++){
            const u=j*2.72,y=1.86;
            const node=(i,r,z)=>pt(u+r*cos((i+.5)*PI/4),y+r*sin((i+.5)*PI/4),z);
            for(let i=0;i<8;i++){
              const band=(c,r,z,s,v)=>face(c,node(i,r,z),node(i+1,r,z),node(i+1,s,v),node(i,s,v));
              band(granite,.94,.59,.92,.72);
              band(stone,.92,.72,.785,.73);
              band(basalt,.785,.73,.76,.636);
              band(0x292421,.76,.636,0,.636);
            }
            for(let k=-1;k<=1;k++){
              const l=k?1.36:1.45;
              box(cedar,u+k*.35,y-l/2,.657,.063,l,.056);
              box(cedar,u,y+k*.35-.032,.67,l,.064,.051);
            }
            box(granite,u,.92,.68,1.39,.12,.32);
          }
        }
        // Roofed galleries are open underneath, with clear cross passages.
        function gallery(u,q,w,t=0){
          here(u,q,t);
          if(!far){
            box(stone,0,.015,0,w,.1,4.6);
            for(let i=0,n=Math.ceil(w/4.8);i<=n;i++)for(const a of [-1,1]){
              const dx=w*(i/n-.5),v=1.83*a;
              box(red,dx,0,v,.28,4.15,.28);
              const [x,,z]=pt(dx,0,v);
              hit(x,-z,.17);
            }
          }
          box(teal,0,4,0,w,.38,4.45,3);cap(w+1.6,5.7,4.43,1.64,.91);
        }
        for(const a of [-1,1]){
          gallery(a*24,146,17);gallery(a*28,91,27);
          gallery(a*31,266,56,-a);gallery(a*38,285,20);
          gallery(a*57,314,39);gallery(a*56,193,24);
          gallery(a*79,167,43,-a);
        }
        for(const side of [-1,1]){
          here(-105+side*16,158,-1);
          box(0xb3402c,0,0,0,42,4,8.2,2);box(0xdbc8a4,0,4,0,43,.78,9);
        }
        for(const a of [-1,1]){
          // Return wings enclose the front courtyards.
          gallery(a*62,81,32);
          gallery(a*77,137,9,-a);
          gallery(a*60,151,33);
          gallery(a*80,268,49,-a);
        }
        here(116,264);
        box(stone,0,0,0,8,1.3,8);
        for(let i=0;i<6;i++)ring(rail,0,1.3+1.34*i,0,3.2-i*.31,1.4,1.73-i*.19,8);
        ring(rail,0,9.33,0,1,4,.05,8);
        if(far)return;
        // Paving is kept level in every court. Broad flights join the
        // landings with the same rise and run as the avatar's walk surface.
        function slab(u,a,b,w,color,y=level((a+b)/2)+.055){
          here(u,(a+b)/2,0,y);pave(winter?0xd2dde3:color,0,0,w,b-a,0);
        }
        for(const [a,b,w] of [[-21,8,73],[8,48,9],[48,59,146],[71,120,62],[132,200,62],[214,218,59],[234,295,60],[311,343,70]]){
          slab(0,a,b,w,0xb2ada4);
          slab(0,a,b,6,0xd1cabb,level(a)+.077);
          for(const j of [-1,1]){
            slab(j*3.28,a,b,.36,0x7e7975,level(a)+.082);
            if(w>20)slab(j*(w/2-1.3),a,b,2.6,0x95887b,level(a)+.086);
          }
        }
        // Carve the lotus petals in the plane of the retaining wall.
        // Each folded petal returns to the slab at the perimeter.
        function lotus(u,y,v,r){
          const relief=(color,...points)=>face(color,...points,12,points.flatMap(([x,y])=>[x,y]));
          for(let j=0;j<8;j++){
            const t=j*PI/4;
            const p=(a,s,z)=>pt(u+r*s*cos(t+a),y+r*s*sin(t+a),v+r*z);
            const tip=p(0,1,-.01),fold=p(0,.62,.16),base=p(0,.12,.035);
            for(const a of [-1,1]){
              const shoulder=p(a*.31,.66,.018);
              relief(0xbfb7a4,fold,base,shoulder,tip);
              relief(granite,base,shoulder,tip,p(a*.32,.6,-.025));
            }
            // Eight facets of the central boss, with a darker bronze patina.
            face(0xae8547,p(-PI/8,.21,.01),p(PI/8,.21,.01),p(PI/8,.095,.165),p(-PI/8,.095,.165));
            face(0xc39c56,p(-PI/8,.095,.165),p(PI/8,.095,.165),p(0,0,.175),p(0,0,.175));
          }
        }
        for(const [a,b,h] of rises){
          const n=Math.round(h/.16),d=(b-a)/n,bottom=level(a),main=a===200,w=main?46:a===218?28:22;
          if(main){
            here(0,a,0,bottom);
            box(shade,0,0,-(b-a)/2,26,h,b-a);
            box(rail,0,h-.38,-(b-a)/2,26.5,.44,b-a+.5);
            box(0x756e64,0,.2,.16,25,.7,.46);
            box(0xa9a59a,0,.86,.16,25,h-1.66,.46);
            // Carved stone panels on the face between the two stair flights.
            for(let k=-4;k<=4;k++){
              const x=k*2.7;
              box(0x89887f,x,.98,.43,2.52,h-2,.17);
              lotus(x,h*.5,.515,1.04);
            }
            balustrade(26,0,h+.06,14);
          }
          for(let j=0;j<n;j++){
            const y=h*(j+1)/n;
            here(0,a+d*(j+.5),0,bottom);
            if(main){
              for(const k of [-1,1])box(j%2?0xb5b3aa:0xc2beb6,18*k,y-.32,0,10,.392,d+.015);
            }else box(j%2?0xb5b3aa:0xc2beb6,0,y-.32,0,w,.392,d+.015);
            for(const k of [-1,1]){
              box(rail,k*w/2,y-.28,0,.64,.59,d+.02);
              if(j%5===0)box(rail,k*w/2,y,0,.26,1.18,.26);
            }
          }
          for(const k of [-1,1]){
            // One inclined stone handrail instead of a disconnected stack
            // of short horizontal blocks, with a support at the top landing.
            here(k*w/2,a,0,bottom);
            box(rail,0,h,a-b,.26,1.18,.26);
            const railPoint=(i,end)=>pt(i<2?-.11:.11,(end?h:0)+(i===0||i===3?.94:1.13),end?a-b:0);
            for(let i=0;i<4;i++){
              const j=(i+1)%4;
              face(rail,railPoint(i,0),railPoint(j,0),railPoint(j,1),railPoint(i,1));
            }
            const span=64-w*.5;
            here(k*(w*.5+span/2),a,0,bottom);
            box(0xa4392a,0,-.16,0,span,h,.86);
            box(rail,0,h-.3,0,span,.36,1.04);
            balustrade(span,0,h,Math.ceil(span/1.9));
            // Cap the side plinths all the way back to the upper court.
            box(0x9b3226,0,0,-(b-a)/2,span,h-.1,b-a);
            box(granite,0,h-.1,-(b-a)/2,span,.15,b-a);
            if(main){
              box(basalt,0,.38,.45,span-1.4,h-1.12,.3);
              for(let j=-3;j<=3;j++)lotus(j*5.2,h*.5,.6,1.18);
            }
          }
        }
        // Planting beds border the central processional walk.
        for(const a of [-1,1])for(const [q,d] of [[106,20],[178,28]]){
          here(a*15,q);
          box(granite,0,.06,0,9,.17,d);
          box(winter?snow:0x647333,0,.23,0,8.6,.04,d-.46);
        }
        // Pond revetments and the white stone causeway.
        here(0,0,0,20);
        for(const rim of banks)for(let i=0;i<rim.length;i++){
          const [x,q,u,v]=rim[i],[b,c,d,e]=rim[(i+1)%rim.length];
          face(granite,pt(x,-1.5,-q),pt(b,-1.5,-c),pt(b,.2,-c),pt(x,.2,-q),8,[0,1.7,0,1.7,1.7,0,1.7,0]);
          face(stone,pt(x,.2,-q),pt(b,.2,-c),pt(d,.2,-e),pt(u,.2,-v),10);
          // Close the backs of the coping where the ground falls towards the pond.
          face(granite,pt(u,-.84,-v),pt(d,-.84,-e),pt(d,.2,-e),pt(u,.2,-v),8,[0,1.04,0,1.04,1.04,0,1.04,0]);
        }
        // Small courtyard pavilion on the eastern pool, with a planted island.
        here(106,22);
        ring(0x756c57,0,-2.5,0,10,2.65,8.5,18);
        ring(0x70884b,0,.14,0,8.7,.34,8.1,18);
        for(let j=0;j<6;j++)ring(red,3.6*cos(j*PI/3),.46,3.6*sin(j*PI/3),.24,4.5,.21);
        cap(10,10,4.83,4.6,.1,0x55453b);
        ring(gold,0,9.6,0,.32,1.1,.04);
        here(116,149);
        for(let j=0;j<4;j++)ring(red,3*cos(j*PI/2),0,3*sin(j*PI/2),.26,4.6,.21);
        cap(9,9,4.51,4.1,.12);
        for(const a of [-1,1]){
          const span=bridgeEnd-bridgeStart,bays=18;
          here(a*parapet,(bridgeStart+bridgeEnd)/2,a);
          box(granite,0,-1.4,0,span,1.55,.65);
          box(stone,0,.14,0,span,.17,.4);
          box(stone,0,.78,0,span,.13,.21);
          for(let j=0;j<=bays;j++){
            const x=span*(j/bays-.5);
            box(granite,x,.295,0,.36,.105,.37);
            box(stone,x,.38,0,.245,.66,.245);
            box(stone,x,1.02,0,.33,.09,.33);
            box(stone,x,1.1,0,.238,.07,.238);
            if(j===bays)continue;
            const mid=x+span/bays*.5;
            // Preserve the view of the water for crouching photographers.
            box(granite,mid,.31,0,span/bays-.22,.135,.176);
            box(stone,mid,.435,0,.141,.356,.158);
          }
          here(a*31,35,a);
          for(let j=0;j<48;j++){
            const f=j*2.4,r=1.2+Math.sqrt(j)*.93;
            const u=cos(f)*r,v=sin(f)*r;
            ring(j%3?0x658748:0x94a84a,u,-.44,v,.57,.026,.61,8);
            face(0x779548,pt(u-.42,-.404,v-.4),pt(u+.42,-.404,v-.4),pt(u+.42,-.404,v+.4),pt(u-.42,-.404,v+.4));
          }
        }
        for(const q of [108,184]){
          here(0,q);
          box(basalt,0,0,0,3.8,.22,3.8);
          ring(0x514d40,0,.2,0,.82,.56,.77,8);
          ring(0x65604b,0,.76,0,.94,.81,1.36,12);
          ring(0x928155,0,1.57,0,1.44,.16,1.45,16);
          for(let j=0;j<4;j++)ring(0x574f43,cos(j*PI/2)*.9,1.62,sin(j*PI/2)*.9,.084,1.51,.078);
          ring(0x49483b,0,3.13,0,1.94,.6,.73,8);
          ring(0x49483b,0,3.73,0,.95,.46,.52,8);
          ring(gold,0,4.18,0,.29,.81,.035,8);
        }
        // Roadside parking court, stone planters and painted bays.
        for(const a of [-1,1])for(let j=0;j<=7;j++){
          here(a*(9+j*3.1),-10);
          box(0xe6cf97,0,.095,0,.095,.026,5.4);
          if(j<7)box(0xe6cf97,1.55*a,.095,-2.7,3.1,.026,.1);
        }
        // Parked cars frame the entrance. Keep the central pavement and
        // shared bike bays clear, even when the player calls the scooter.
        for(const a of [-1,1])for(const j of [0,1,3,6]){
          const u=a*(10.55+j*3.1),coat=[0xeeeeec,0x344350,0xddddde,0x882f29][(j+(a+1))%4];
          here(u,-10);
          box(0x706c63,0,.105,0,2.07,.02,4.64);
          box(coat,0,.29,0,1.85,.78,4.42);box(0x293745,0,1.06,-.19,1.72,.51,2.72);
          box(coat,0,1.54,-.19,1.73,.12,2.55);
          for(const side of [-1,1]){
            box(0xffebc9,side*.59,.71,2.22,.48,.17,.035);
            box(0xc73327,side*.61,.68,-2.22,.52,.19,.035);
            for(const v of [-1.35,1.35])box(0x28292c,side*.86,.1,v,.23,.61,.61);
            hit(u,-10+side,1.18);
          }
        }
        // The lookout follows the lower bank opposite the gate. Keep the central
        // approach open for the marked crossing and the scooter pickup.
        here(0,-72,0,S.floor(...S.axis(0,-72))-(S.templeLift||0));
        box(0x725039,0,-.1,0,12,.28,9);
        for(const a of [-1,1]){
          for(let j=3;j<=5;j++)box(0x604333,a*j,.52,-4,.12,1,.12);
          box(0x795334,a*4,1,-4,2.25,.09,.14);
        }
      },finish);
    }
    const near=build(false),far=build(true);
    for(const m of [near,far]){
      group.add(m);
      m.traverse(o=>{if(o.isMesh&&o.material.map)owned.push(o.material.map)});
    }
    near.traverse(o=>{if(o.isMesh)occluders.push(o)});
    group.updateMatrixWorld(true);
    // Derive the near/far LOD centre from the actual 5.0 temple bounds.
    // The old hard-coded 4.0 centre (485, 908) is ~700 m from the 5.0
    // compound, so approaching through the gate switched to the far shell.
    const lodBox=new T.Box3().setFromObject(near);
    const lodCentre=lodBox.getCenter(new T.Vector3());
    function plant(u,q,h,r=.24){
      const [a,b]=S.axis(u,q);
      if(S.trail(a,b,true)<1.6||blocked(u,q))return;
      for(const line of paths)for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],dx=line[i][0]-x,dz=line[i][1]-z;
        const f=unit(((u-x)*dx+(q-z)*dz)/(dx*dx+dz*dz));
        if((x+dx*f-u)**2+(z+dz*f-q)**2<4)return;
      }
      // The entrance returns overhang their walls by several metres. Keep
      // both gate perches, but remove trunks passing through the tiles.
      // grow(skip) consumes the same forest seed as a full-size planting.
      if(abs(u)<51&&abs(q)<(abs(u)<35?6:4)){
        grow(a,b,h,r,true);
        return;
      }
      const tree=grow(a,b,h,r);
      if(q===6&&abs(u)===13)gateTrees.push(tree);
      bush(a,S.ground(a,b),b,2.3);
    }
    for(const a of [-1,1]){
      for(let j=0;j<8;j++){
        plant(a*(21+j%2*3),94+3*j,7+j%4);
        plant(a*(20+3*sin(j)),160+j*5.1,8+3*cos(j));
        plant(a*(41+j%2*3),238+7*j,10+2*sin(j));
        plant(a*(57+j%2*5),95+3*j,8+2*cos(j));
      }
      for(let j=0;j<7;j++)plant(a*(15+j*8),6,6+j%3);
      for(let j=0;j<9;j++)plant(a*(26+j*6),52,7+j%4);
      for(let j=0;j<14;j++)plant(a*(85+3*sin(j)),60+13*j,9+3*cos(j));
    }
    for(let j=0;j<65;j++){
      const u=96+39*(.5+.5*sin(2.7*j)),q=74+j*2.5;
      plant(u,q,7+3*sin(j));
    }
    for(let j=0;j<24;j++)plant((j%2?1:-1)*(8+j*2.8),302+11*sin(j),7+1.6*cos(j));
    // Azaleas and pines divide the forecourt into a processional path
    // and two planted squares, leaving the main stair entrances open.
    for(const a of [-1,1]){
      for(let j=0;j<10;j++){
        plant(a*(14+6*(j%2)),96+4*(j>>1),7+1.2*cos(j));
        plant(a*(13+5*(j%2)),167+5*(j>>1),7+2*cos(j));
        plant(a*(26+2*sin(j)),241+5*j,9+sin(j));
      }
      for(let j=0;j<42;j++){
        const u=a*(54+66*((j*7)%43)/43),q=3+j*1.2;
        plant(u,q,8+4*sin(j+2));
      }
    }
    // Grove edges follow the walls, leaving a window over the bridge.
    for(const a of [-1,1]){
      for(let j=0;j<32;j++){
        plant(a*(129+sin(j*1.61)*9),j*10+6,12+4*cos(j));
        plant(a*(86+sin(j)*4),j*10+76,11+3.4*cos(j*2.7));
        if(j<14)plant(a*(32+7*j),-5+4*sin(j*.65),9+3*cos(j*.78));
        if(j<12)plant(a*(6+6*j),50+cos(j),9+2.3*sin(j*2));
      }
      for(let j=0;j<12;j++){
        plant(a*(13+6*j),3+3*cos(j*1.1),7+2*cos(j));
        plant(a*(24+3*sin(j)),152+4*j,9+3*sin(j*1.7));
        plant(a*(8+5*j),340,10+3*cos(j));
      }
      for(let j=0;j<41;j++){
        const u=a*(41+100*((j*53)%41)/41),q=8+((j*83)%41)*1.53;
        plant(u,q,8+4*sin(j*2.6));
      }
    }
    // Low clipped hedges soften the paving, especially beside the forecourt.
    for(const a of [-1,1])for(let j=0;j<16;j++){
      for(const [u,q] of [[10+j*3,7],[27,94+j*1.35],[25,161+j*2.32],[10+j*2.9,47]]){
        const [x,z]=S.axis(u*a,q);
        bush(x,S.ground(x,z),z,2.35,3,season===0&&j%4===0);
      }
    }
    return (x,z)=>{
      const dx=x-lodCentre.x,dz=z-lodCentre.z;
      const close=dx*dx+dz*dz<520*520;
      near.visible=close;far.visible=!close;
    };
  }
  return {inside,clear,deck,paths,grade,bed,blocked,chart,create};
})();
