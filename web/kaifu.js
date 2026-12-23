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
    const halls=KaifuHalls.build(T,winter);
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
