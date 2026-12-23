// Squirrel monkeys alongside the aviary. X increases away from the visitor rail.
// Coordinates are shared by the viewing strip, the moat and the climbing frames.
const MonkeyPark=(()=>{
  const {sin,cos,PI,hypot,max,abs}=Math;
  const inside=(x,z,pad=0)=>x>=-533-pad&&x<=-507+pad&&abs(z-507)<=13+pad;
  const cable=z=>39.32+.043*(z-507)**2;
  function create({T,scene,box,rod,ball,rock,pave,grow,bush,sign,solid,water,night,winter,parts}){
    const timber=0x744629,dark=0x423629,steel=0x404944,stone=0x948d7b;
    // A continuous low stone parapet lets a crouching photographer see the ropes.
    pave(-534.5,36.93,507,3,.18,22,0xaca595);
    box(-533,37.22,507,.36,.46,26,stone);
    for(let j=0;j<=13;j++){
      const z=494+2*j;
      box(-533,37.55,z,.22,1.11,.22,dark);
      box(-533,38.12,z,.31,.08,.31,0xb09057);
    }
    for(const y of [37.61,37.79,37.97])box(-533,y,507,.12,.08,26,y>37.9?timber:steel);
    for(const f of [-1,1]){
      const z=507+13*f;
      box(-520,37.31,z,26,.63,.27,stone);
      for(let i=0;i<=13;i++)box(-533+i*2,37.62,z,.16,1.25,.16,dark);
      for(const y of [37.8,38.15])box(-520,y,z,26,.11,.1,timber);
      for(let i=0;i<10;i++){
        const x=-531+2.46*i;
        if(i>2)grow(x,z-f*1.4,7+3*sin(i*1.64),.17);
        bush(x,37,z-f,2.1);
      }
    }
    for(let i=0;i<11;i++){
      const z=495+i*2.4;
      rock(-508,37.3,z,1.6,2.1+sin(i),2);
      grow(-509,z,9+3*cos(i*1.74),.23);bush(-508,37.89,z,2.64);
    }
    // Timber identification panel at the approach from the south.
    for(const z of [510.9,513.6]){
      box(-533.4,38.25,z,.16,2.5,.17,dark);solid(-533.4,z,.16);
    }
    box(-533.4,39.11,512.25,.18,.98,3.33,dark);
    box(-533.4,39.66,512.25,.77,.16,3.58,0x36534b);
    sign('松鼠猴园',-533.51,39.12,512.25,3.25,.84,-PI/2,'#ffe2a4','#285244');
    sign('请勿投喂',-533.51,38.36,512.25,2.25,.5,-PI/2,'#fff1d6','#92472c');
    // Bank, island and sloping rock shelves sit above a shallow water line.
    const pool=new T.Mesh(new T.CircleGeometry(1,54),water);
    pool.position.set(-523,37.049,507);pool.scale.set(9.7,11.6,1);pool.rotation.x=-PI/2;
    scene.add(pool);parts.push(pool);
    for(let i=0;i<53;i++){
      const a=i*2*PI/53,x=-523+9.57*cos(a),z=507+11.45*sin(a);
      rock(x,36.92,z,.53+.21*cos(i),.36+.19*cos(i*4),.98);
      if(x> -531.7)bush(x,37,z,1+sin(i*1.72)*.43);
    }
    for(let i=0;i<17;i++){
      const a=2*PI*i/17;
      rock(-521+4.3*cos(a),37.18,507+6*sin(a),2.26,.98+.39*sin(i),2.65);
      if(i%3===1)bush(-521+4.5*cos(a),37.75,507+6*sin(a),2.02);
    }
    for(let j=0;j<8;j++)rock(-521+1.31*cos(j),37.7,507+2*sin(j),2.3,2.68+.65*cos(j*3),2.53);
    for(const z of [501,513])grow(-519,z,10,.29);
    function post(x,z,y){
      rod([x,36.93,z],[x,y,z],.185,timber);
      for(const h of [y-.43,y-.33,y-.23])rod([x,h,z],[x,h+.06,z],.195,0xb09268);
      box(x,y+.04,z,.93,.08,1.14,0x95643d);
    }
    function rope(a,b,sag,r=.037){
      const pt=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t];
      for(let j=0;j<16;j++)rod(pt(j/16),pt((j+1)/16),r,dark);
    }
    for(const f of [-1,1]){
      const z=507+f*4.55;
      post(-529.6,z,cable(z)+.48);
      post(-524,z,42.1);
      rope([-529.6,cable(z),z],[-524,42,z],.43);
      rod([-524,37,z],[-521,41.7,z-f*3],.124,timber);
      for(let j=0;j<13;j++){
        const u=-528.95+j*.39;
        box(u,39.24+j*.118,z,.32,.08,.8,0x97734d,0,0,.28);
      }
    }
    rope([-529.6,cable(502.45),502.45],[-529.6,cable(511.55),511.55],.043*4.55**2,.043);
    rope([-524,42.04,502.45],[-524,42.04,511.55],.65);
    post(-530.9,505.27,38.58);post(-531,509.63,38.28);
    rod([-530.9,38.55,505.27],[-529.6,40.08,502.45],.088,timber);
    rod([-531,38.27,509.63],[-529.6,40.08,511.55],.088,timber);
    // Rings and a sheltered resting platform further back.
    for(const z of [505.7,508.6]){
      rope([-524,41.43,z],[-524,40.68,z],0);
      for(let j=0;j<14;j++){
        const at=i=>[-524,40.35+.33*cos(i*PI/7),z+.33*sin(i*PI/7)];
        rod(at(j),at(j+1),.051,steel);
      }
    }
    for(const f of [-1,1]){
      box(-518.9,42.62,507+f*1.26,3.6,.16,2.75,winter?0xe2e5ec:0x5a4331,0,.29*f);
      for(const x of [-520,-517.8])rod([x,37,507+f*1.72],[x,42.45,507+f*1.72],.13,timber);
    }
    box(-518.9,40.7,507,3.1,.19,4.8,timber);
    return troop(T,scene,night);
  }

  // One dynamic draw call. Local +X faces forward and +Z runs along the cable.
  function troop(T,scene,night){
    const mesh=new T.InstancedMesh(new T.SphereGeometry(1,12,9),new T.MeshLambertMaterial(),196);
    mesh.name='松鼠猴园 · 松鼠猴群';mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const ink=new T.Color(),pose=new T.Object3D(),m=new T.Matrix4(),frame=new T.Matrix4();
    const slope=new T.Matrix4(),limbAxis=new T.Vector3(),up=new T.Vector3(0,1,0),head=new T.Matrix4();
    const fur=0x81735a,limb=0xe29b38,belly=0xe6d9b4,mask=0xfff0c9,brown=0x37281e,eye=0x140e09;
    let n=0,last=-10,paint=true;
    function emit(color,space){
      pose.updateMatrix();mesh.setMatrixAt(n,m.multiplyMatrices(space,pose.matrix));
      if(paint)mesh.setColorAt(n,ink.set(color));
      n++;
    }
    function oval(x,y,z,a,b,c,color,angle=0,space=frame){
      pose.position.set(x,y,z);pose.scale.set(a,b,c);pose.rotation.set(0,0,angle);emit(color,space);
    }
    function link(x,y,z,u,v,w,r,color){
      limbAxis.set(u-x,v-y,w-z);
      pose.position.set((x+u)/2,(y+v)/2,(z+w)/2);
      pose.scale.set(r,limbAxis.length()/2+r*.51,r);
      pose.quaternion.setFromUnitVectors(up,limbAxis.normalize());emit(color,frame);
    }
    function monkey(x,y,z,size,yaw,t,walking){
      frame.makeRotationY(walking?yaw:PI+yaw);
      if(walking)frame.premultiply(slope.makeRotationX(-Math.atan(.086*(z-507))));
      frame.scale(limbAxis.set(size,size,size)).setPosition(x,y,z);
      const bob=.013*sin(2.2*t),chew=.5+.5*sin(t*2.5),stretch=walking?.27:.1;
      const neck=(walking?.38:.55)+bob,hip=walking?.269:.167;
      oval(-.035,hip,0,.178,.152,.154,fur);
      link(-.065,hip,0,stretch,neck-.12,0,.144,fur);
      oval(stretch*.65+.075,neck-.205,0,.106,.158,.126,belly,walking?-1.15:-.34);
      for(const f of [-1,1]){
        const phase=f*sin(t*9.9),step=walking?.115*f*cos(t*9.9):0;
        const knee=.123+step*.6,lift=walking?.05*max(0,phase):0;
        link(-.053,hip,.089*f,knee,.209,.14*f,.078,fur);
        link(knee,.209,.14*f,step-.03,.04+lift,.038*f,.046,limb);
        oval(step,.046+lift,(walking?.031:.077)*f,.089,.034,.046,brown);
        const elbow=stretch+.025,hand=stretch+(walking?.025-step:.151),height=walking?.055+.05*max(0,-phase):.29+.14*chew;
        link(stretch-.03,neck-.117,.112*f,elbow,neck-.257,.169*f,.052,fur);
        link(elbow,neck-.257,.169*f,hand,height,(walking?.027:.054)*f,.046,limb);
        oval(hand,height,(walking?.027:.049)*f,.048,.044,.039,brown);
      }
      if(!walking)oval(stretch+.155,.31+.14*chew,0,.047,.052,.05,0xf1891b);
      const turn=walking?-.52*Math.sign(yaw)*(.8+sin(.93*t)):.68*sin(.93*t),tilt=walking?-.05:-.11-.22*chew;
      pose.position.set(stretch,neck,0);pose.rotation.set(0,turn,tilt,'YXZ');pose.scale.setScalar(1);pose.updateMatrix();
      head.multiplyMatrices(frame,pose.matrix);
      oval(0,.029,0,.15,.149,.159,0x59493a,0,head);
      for(const f of [-1,1]){
        oval(.015,0,.154*f,.041,.063,.041,mask,0,head);
        oval(.044,0,.168*f,.019,.041,.028,0xa16348,0,head);
        oval(.097,.014,.056*f,.072,.096,.081,mask,0,head);
        oval(.161,.034,.062*f,.024,.027,.023,eye,0,head);
        oval(.183,.044,.059*f,.006,.006,.006,0xffffff,0,head);
      }
      oval(.153,-.048,0,.059,.061,.072,brown,0,head);
      oval(.197,-.028,0,.027,.02,.038,eye,0,head);
      let a=-.132,b=hip,c=0;
      for(let j=1;j<=15;j++){
        const d=j/15,u=-.132-.65*sin(1.92*d),v=hip-.76*d*d+.055*d*sin(t*2+d*5),w=.25*d*sin(t+3*d);
        link(a,b,c,u,v,w,.043-.01*d,j>10?brown:fur);a=u;b=v;c=w;
      }
    }
    return (x,z,t)=>{
      mesh.visible=hypot(x+526,z-507)<65;
      if(!mesh.visible||abs(t-last)<1/30)return;
      last=t;n=0;
      const time=night?0:t;
      monkey(-530.9,38.66,505.27,1.02,-.36,time,false);
      monkey(-531,38.36,509.63,.84,.27,time+2,false);
      monkey(-524,42.18,511.55,.99,.4,time+4,false);
      if(!night){
        const phase=t*.43,z=507+3.45*sin(phase);
        const yaw=-Math.atan2(cos(phase),-.09);
        monkey(-529.6,cable(z)+.047,z,1,yaw,t,true);
      }
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
      if(paint)mesh.instanceColor.needsUpdate=true;
      paint=false;
    };
  }
  return {inside,create};
})();
