// A lake visitor is one articulated mesh. The lens and the scene sample the
// same clock, even if a shutter exposure is rendered between animation ticks.
const Fishing=(()=>{
  const T=THREE,{sin,cos,PI,hypot,min,max,atan2}=Math;
  const mix=(a,b,u)=>a+(b-a)*u;
  const ease=x=>(x=min(1,max(0,x)),x*x*(3-2*x));
  const fade=(s,a,b)=>ease((s-a)/(b-a));
  const pulse=(s,a,b,c,d)=>fade(s,a,b)*(1-fade(s,c,d));
  const ball=new T.SphereGeometry(1,10,7),fine=new T.SphereGeometry(1,28,18);
  const cone=new T.ConeGeometry(1,1,10).rotateZ(-PI/2).translate(.5,0,0);
  function bone(parent,x=0,y=0,z=0){
    const o=new T.Object3D();o.position.set(x,y,z);parent.add(o);return o;
  }
  // Bake rigid pieces into a single indexed surface. Transform only the
  // positions at runtime. Feather shading and anatomy stay in joint space.
  function skeleton(scene){
    const root=new T.Object3D(),parts=[],vertices=[],colors=[],indices=[];
    function piece(parent,color,x,y,z,l,h,w,tilt=0,shape=ball){
      const geo=shape.attributes,at=vertices.length/3,paint=typeof color==='function',c=new T.Color(paint?0:color);
      const a=cos(tilt),b=sin(tilt),n=geo.position.count;
      for(let j=0;j<n;j++){
        const u=l*geo.position.getX(j),v=h*geo.position.getY(j);
        vertices.push(x+a*u-b*v,y+b*u+a*v,z+w*geo.position.getZ(j));
        if(paint)c.setHex(color(geo.normal.getX(j),geo.normal.getY(j)));
        const k=.75+.24*geo.normal.getY(j)+.065*geo.normal.getX(j);
        colors.push(c.r*k,c.g*k,c.b*k);
      }
      for(const i of shape.index.array)indices.push(i+at);
      parts.push({parent,at,end:at+n});
    }
    // Adjacent rings share triangles, so the stretched neck remains
    // continuous from the breast to the head during the strike.
    function neck(color){
      const rings=[],c=new T.Color(color);
      for(let i=0;i<=26;i++){
        const parent=bone(root),at=vertices.length/3,r=.06-.031*sin(i/26*2.56);
        for(let j=0;j<12;j++){
          const a=PI*j/6,k=.82+.14*cos(a);
          vertices.push(r*cos(a),0,r*sin(a));
          colors.push(c.r*k,c.g*k,c.b*k);
          const u=at+j,v=at+(j+1)%12;
          if(i)indices.push(u-12,v-12,u,v-12,v,u);
        }
        parts.push({parent,at,end:at+12});
        rings.push(parent);
      }
      return rings;
    }
    function finish(radius){
      const geometry=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(vertices,3);
      geometry.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);
      geometry.boundingSphere=new T.Sphere(new T.Vector3(),radius);
      const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
      const rig={geometry,origin:mesh.position,q:mesh.quaternion,screen:new Float32Array(pos.count*2)};
      scene.add(mesh);
      const point=new T.Vector3();
      function skin(){
        root.updateMatrixWorld(true);
        for(const {parent,at,end} of parts)for(let i=at;i<end;i++){
          point.fromArray(vertices,i*3).applyMatrix4(parent.matrixWorld);
          pos.setXYZ(i,point.x,point.y,point.z);
        }
        pos.needsUpdate=true;
      }
      mesh.visible=false;
      return {mesh,skin,rig};
    }
    return {root,piece,neck,finish};
  }
  function kingfisher(model){
    const {root,piece}=model,body=bone(root),head=bone(body,.076,.046),tail=bone(body,-.089,0);
    // Paint on one continuous skin to keep the white bib and orange
    // flanks clean at telephoto distances and at steep dive angles.
    piece(body,(x,y)=>y<-.05-.46*x?0xf6902c:0x08768d,0,-.003,0,.122,.067,.059,.04,fine);
    piece(body,0x16cfe4,-.046,.049,0,.073,.012,.025,.15);
    piece(head,(x,y)=>{
      if(y<-.52)return 0xfff5df;
      if(y<.09+.21*x&&x<.55)return x<-.33?0xfff9e1:0xe98227;
      if(y<.32&&x>-.41)return 0x053953;
      return y>.65?0x057e93:0x075b77;
    },.012,.017,0,.077,.061,.061,0,fine);
    piece(head,0x192431,.065,.017,0,.133,.014,.013,0,cone);
    piece(head,0x4a3940,.066,.008,0,.128,.008,.011,.044,cone);
    const wings=[],feet=[];
    for(const side of [-1,1]){
      piece(head,0x0b1117,.041,.026,side*.055,.011,.011,.007);
      piece(head,0xfffdf4,.045,.030,side*.061,.0029,.0029,.0019);
      for(let j=0;j<6;j++){
        const a=-.89+.327*j,r=cos(a)*.061;
        piece(head,0x44d3d9,.012+.077*sin(a),.017+r*.746,side*r*.666,.005,.002,.002,-a*.6);
      }
      const arm=bone(body,.015,.022,side*.034),hand=bone(arm,-.016,0,side*.133);
      piece(arm,0x087c99,-.026,0,side*.061,.071,.023,.093);
      for(let j=0;j<7;j++){
        const feather=bone(arm,-.082+.016*j,0,side*.093);
        feather.rotation.y=side*(-.26+.047*j);
        piece(feather,j%2?0x12465d:0x17536b,0,0,side*.024,.014,.007,.057);
        piece(arm,0x43c7cd,-.066+j*.014,.021,side*.05,.004,.003,.005);
      }
      for(let j=0;j<9;j++){
        const feather=bone(hand,-.064+.012*j,0,0);
        feather.rotation.y=side*(-.56+.071*j);
        const len=.103+.061*sin(.32*j);
        piece(feather,j%2?0x124769:0x196183,0,0,side*len*.45,.012,.005,len*.56);
      }
      wings.push({side,arm,hand});
      const foot=bone(body,-.011,-.048,.021*side);
      piece(foot,0xed6530,0,-.023,0,.006,.025,.005,-.18);
      for(const k of [-1,1])piece(foot,0xff702c,.012,-.047,.006*k,.024,.005,.004);
      feet.push(foot);
      for(let j=0;j<3;j++)piece(tail,j===0?0x0ca8cb:0x075b81,-.048,0,side*(.006+j*.009),.065,.007,.009);
    }
    return {head,eye:[.041,.026,.059],grip:.152,animate(p){
      const {s,spread,flap,bank,flare,pitch}=p;
      body.rotation.set(bank,0,pitch,'ZXY');
      head.rotation.z=p.nod;tail.rotation.z=-.18*flare-.05*flap;
      tail.scale.z=1+.41*flare;
      for(const {arm,hand,side} of wings){
        // Fold the wrists aft for entry. The primaries lag the shoulder
        // during the power stroke, and open into a braking fan on return.
        arm.rotation.set(-side*flap*spread,side*(-1.28*(1-spread)-.06),0,'XYZ');
        arm.scale.set(.58+.42*spread,1,.52+.48*spread);
        hand.rotation.set(-side*.39*cos((s-.224)*PI*23-.55)*spread*(1-flare),-side*(1-spread)*.39,0);
        hand.scale.z=.6+.4*spread;
      }
      for(const foot of feet){
        foot.rotation.z=-1.29*p.air;
        foot.scale.setScalar(1-.69*p.air);
      }
    }};
  }
  // In local coordinates +X points from the post to the catch. Key velocities
  // are in metres per second. A sideways loop keeps the return off the dive line.
  function plunge(perch,dive,d){
    const h=perch[1]+.095,w=dive[1],drop=h-w;
    const lead=.33+.095*d,climb=.49+.115*d;
    const keys=[
      [-lead,0,h-.022,0, .65,1.4,0],
      [-lead*.55,.43*d,h+.09-drop*.12,.044, 1.48*d/lead,-drop*.94/lead,.15],
      [0,d,w+.11,0, .93,-4.8,-.09],
      [.09,d+.05,w-.22,.014, 0,0,.32],
      [.20,d+.04,w+.03,.086, -.53,3.8,1.4],
      [.36,d-.19,w+.54,.36, -2.45,2.65,1.25],
      [.2+climb*.62,d*.44,h+.065,.51, -1.52*d/climb,.87,-.68],
      [.2+climb,0,h,0, -.23,-.42,-.12]
    ];
    const end=.2+climb;
    return s=>{
      let x=0,y=h,z=0,heading=0,pitch=0,bank=0;
      const k=keys.findIndex(p=>p[0]>s);
      const crouch=pulse(s,-lead-.18,-lead,-lead,-lead+.1);
      const flare=pulse(s,end-.23,end-.065,end,end+.13);
      const air=pulse(s,-lead,-lead+.1,end-.13,end);
      const spread=pulse(s,-lead-.028,-lead+.08,-lead*.56,-.09)+pulse(s,.14,.273,end-.016,end+.115);
      // Lead with a downstroke as the wings clear the water. Settle
      // into a shallower beat on approach and hold the landing flare.
      const phase=PI*23*(s-.224),power=1-.22*fade(s,.46,end-.19);
      const flap=(power*cos(phase-.19*sin(phase))+.1)*(1-flare)+.92*flare;
      const wiggle=pulse(s,end+.08,end+.31,end+1.22,end+1.53);
      const swallow=pulse(s,end+1.27,end+1.49,end+1.56,end+1.83);
      const nod=.045*sin(3*s)*(1-fade(Math.abs(s),3.6,4.4))-.48*pulse(s,-lead-1.16,-lead-.25,-lead,-lead+.08)
        -.24*wiggle+.087*sin(s*24)*wiggle+.68*swallow;
      let stage='守候';
      if(k>0){
        const a=keys[k-1],b=keys[k],dt=b[0]-a[0],u=(s-a[0])/dt;
        function component(i,velocity=false){
          const m=a[i+3]*dt,n=b[i+3]*dt,diff=b[i]-a[i];
          const c=3*diff-2*m-n,e=m+n-2*diff;
          return velocity?(m+2*c*u+3*e*u*u)/dt:a[i]+u*(m+u*(c+e*u));
        }
        x=component(1);y=component(2);z=component(3);
        const dx=component(1,true),dy=component(2,true),dz=component(3,true);
        heading=atan2(dz,dx);
        const slope=atan2(dy,hypot(dx,dz));
        pitch=mix(slope,.41,flare)*fade(s,-lead,-lead+.09);
        bank=-.47*pulse(s,.15,.32,.49,end-.08);
        stage=s<-.23?'离枝':s<.08?'扎水':s<.36?'叼鱼出水':flare>.1?'收翼落桩':'回旋';
      }else if(s>=end){
        const t=s-end,jump=pulse(t,.34,.45,.45,.56);
        heading=PI+atan2(.12,.23)+(PI-atan2(.12,.23))*fade(t,.34,.56);
        pitch=.41*flare-.11*sin(t*32)*Math.exp(-t*13);
        y+=.046*jump-.016*pulse(t,0,.044,.044,.15);
        stage=swallow>.2?'吞鱼':t<1.5?'衔鱼':'守候';
      }else y-=.022*crouch;
      return {s,x,y,z,heading,pitch,flap,bank,spread,air,flare,nod,stage,
        prey:pulse(s,.092,.132,end+1.43,end+1.6),hide:y<w-.175};
    };
  }
  function heron(model,night){
    const {root,piece}=model,body=bone(root),head=bone(root);
    const white=night?0xc2c7cd:0xf2f7f7,shadow=night?0x6a778e:0xd2dfeb;
    piece(body,white,0,0,0,.252,.117,.119,.12,fine);
    piece(body,night?0x243246:white,-.044,.056,0,.254,.076,.096,.14);
    const legs=[],up=new T.Vector3(0,1,0),target=new T.Vector3();
    for(const side of [-1,1]){
      piece(body,shadow,-.068,.016,side*.067,.235,.09,.065,.17);
      for(let i=0;i<7;i++)piece(body,night?0x8491a8:0xf6f8fb,-.202+.016*i,.008*i-.041,side*.097,.12,.014,.017,.14+i*.029);
      const foot=bone(root,0,0,.048*side),leg=bone(root,0,0,.048*side);
      const color=night?0xbdb162:0x363c41;
      for(const k of [-1,0,1]){
        const toe=bone(foot);toe.rotation.y=k*.43;
        piece(toe,0xb8b05b,.032,0,0,.055,.006,.006);
      }
      piece(leg,color,0,.5,0,.011,.53,.011);
      legs.push({foot,leg,side});
    }
    const neck=model.neck(white);
    piece(head,white,0,.004,0,.088,.052,.049,0,fine);
    piece(head,night?0x223344:white,-.02,.032,0,.087,.033,.046);
    piece(head,0xe1bf59,.066,.004,0,.065,.014,.016,0,cone);
    piece(head,0x282f37,.086,.003,0,.179,.011,.013,0,cone);
    for(const side of [-1,1]){
      piece(head,night?0xe75332:0xffce42,.034,.014,.045*side,.012,.012,.006);
      piece(head,0x14181b,.035,.014,.050*side,.0065,.0065,.003);
      piece(head,0xfefefe,-.127,.022,.016*side,.085,.004,.003,.24);
    }
    return {head,eye:[.035,.014,.051],grip:.226,animate(p){
      // Body travels half a stride at a time. Only the swinging foot
      // advances. The planted one retains its world-space contact.
      const {stride,strike,s}=p;
      for(const {foot,leg,side} of legs){
        const phase=stride+(side>0?1:0),u=phase%2;
        // Move between fixed contacts on the arc, then transform to the
        // rotating body frame. Even the inside foot stays put on turns.
        const start=stride-u-.5;
        const a=track(start),b=track(start+2),k=ease(u);
        const dx=mix(a.x-side*.048*sin(a.heading),b.x-side*.048*sin(b.heading),k)-p.x;
        const dz=mix(a.z+side*.048*cos(a.heading),b.z+side*.048*cos(b.heading),k)-p.z;
        const x=dx*cos(p.heading)+dz*sin(p.heading),z=dz*cos(p.heading)-dx*sin(p.heading);
        const lift=u<1?.113*sin(PI*u)**2:0;
        foot.position.set(x,lift,z);
        foot.rotation.y=p.heading-mix(a.heading,b.heading,k);
        leg.position.copy(foot.position);
        const length=hypot(x+.032,p.height-lift,z-side*.048);
        target.set(-.032-x,p.height-lift,side*.048-z).normalize();
        leg.quaternion.setFromUnitVectors(up,target);leg.scale.y=length;
      }
      body.position.y=p.height;body.rotation.z=.08-.35*strike;
      const watch=.5+.5*sin(s*PI*16/17);
      const x=mix(.24+.034*watch,.56,strike),y=mix(p.height+(night?.19:.32)-.057*watch,.192,strike);
      head.position.set(x,y,0);
      head.rotation.z=mix(-.2-.17*watch,-1.095,strike)+.78*p.swallow;
      for(let i=0;i<neck.length;i++){
        const u=i/(neck.length-1),v=1-u;
        neck[i].position.set(mix(.135,x,u)+(night?.034:.051)*sin(u*PI*2)*(1-strike),
          p.height*v+u*y+.033*sin(PI*u)-strike*.069*v,0);
      }
      for(let i=0;i<neck.length;i++){
        const a=neck[max(0,i-1)].position,b=neck[min(neck.length-1,i+1)].position;
        neck[i].rotation.z=atan2(a.x-b.x,b.y-a.y);
      }
    }};
  }
  // Four steps to the strike, then a small circuit in the shallows.
  function track(step){
    const turns=Math.floor(step/16);
    step-=16*turns;
    const length=.143,r=length*4/PI;
    const heading=(min(4,max(0,step-4))+min(4,max(0,step-12)))*PI/4;
    const x=step<4?step-4:step<8?0:step<12?8-step:-4;
    return {heading:heading+turns*2*PI,x:x*length+r*sin(heading),z:r*(1-cos(heading))};
  }
  function stalk(s,night){
    const stride=4*fade(s,-3.72,-.72)+12*fade(s,1.48,8.1);
    const strike=pulse(s,-.19,.014,.092,.38);
    const swallow=pulse(s,.74,.91,.98,1.24);
    const height=(night?.305:.39)-.08*pulse(s,-.63,-.14,.11,.41)+.014*sin(PI*stride)**2;
    return {s,...track(stride),y:0,stride,strike,swallow,height,
      stage:strike>.3?'探颈啄鱼':swallow?'吞鱼':stride>0&&stride<16&&stride!==4?'涉水':'守候',
      prey:pulse(s,.045,.092,.89,1.05)};
  }
  function effects(scene,king){
    const material=new T.MeshBasicMaterial({color:0xccf6fc,transparent:true,depthWrite:false,side:T.DoubleSide});
    const ring=new T.Mesh(new T.RingGeometry(.95,1,46),material);
    ring.rotation.x=-PI/2;
    const splash=new T.InstancedMesh(new T.SphereGeometry(1,5,4),material.clone(),king?30:10);
    splash.boundingSphere=new T.Sphere(new T.Vector3(),1.35);
    const particle=new T.Object3D();
    scene.add(ring,splash);
    ring.visible=splash.visible=false;
    function update(age,x,y,z){
      const power=king?1:.43;
      ring.visible=age>=0&&age<1.36;
      splash.visible=age>=0&&age<(king?.77:.36);
      if(ring.visible){
        ring.position.set(x,y+.021,z);
        ring.scale.setScalar((.055+.64*age)*power);
        material.opacity=.74*(1-age/1.36)**2;
      }
      if(!splash.visible)return;
      splash.position.set(x,y+.015,z);
      for(let i=0;i<splash.count;i++){
        const a=i*2.39996,second=king&&i%3===0;
        const t=age-(second?.17:0)-.005*(i%6);
        const speed=(.48+.45*sin(i*21)**2)*power;
        const vy=(1.13+1.22*cos(a*7)**2+(second?.42:0))*power;
        const h=t*(vy-4.905*t),r=.024+speed*t;
        particle.position.set(r*cos(a),h,r*sin(a));
        const size=t>0&&h>0?power*(.006+.007*sin(a*3)**2):0;
        particle.scale.set(size,size*(1+.8*Math.abs(vy-9.81*t)),size);
        particle.rotation.set(.32*sin(a),0,-.32*cos(a));
        particle.updateMatrix();splash.setMatrixAt(i,particle.matrix);
      }
      splash.instanceMatrix.needsUpdate=true;
    }
    return {ring,splash,update};
  }
  function create(scene,id,perch,dive,period,offset){
    const king=id===0,night=id===29;
    const dx=dive[0]-perch[0],dz=dive[2]-perch[2],d=hypot(dx,dz),angle=atan2(dz,dx);
    const model=skeleton(scene),bird=king?kingfisher(model):heron(model,night);
    const {mesh,skin,rig}=model.finish(king?.55:1.4);
    const water=effects(scene,king),flight=king&&plunge(perch,dive,d);
    // A crosswise catch is a child of the bill transform, not the camera.
    const prey=skeleton(scene),tail=bone(prey.root,-.041,0,0);
    prey.piece(prey.root,0xc8d8ce,0,0,0,.056,.015,.012);
    prey.piece(prey.root,0x488589,0,.007,0,.052,.009,.012);
    for(const k of [-1,1]){
      prey.piece(tail,0xb4c1ae,-.012,k*.006,0,.018,.005,.004,-k*.51);
      prey.piece(prey.root,0x1e3236,.035,.003,k*.009,.003,.003,.003);
    }
    const catchRig=prey.finish(.13),beak=catchRig.mesh;
    mesh.add(beak);
    const focus=new T.Vector3(),near=new T.Vector3(),q=new T.Quaternion(),inverseHead=new T.Matrix4();
    let last,pose,detailed;
    function update(t,camera){
      const eye=camera?.position;
      const detail=!eye||(eye.x-dive[0])**2+(eye.z-dive[2])**2<85**2;
      if(last===t&&detail===detailed)return;
      last=t;detailed=detail;
      mesh.material.visible=beak.material.visible=water.ring.material.visible=water.splash.material.visible=detail;
      const s=((t+offset)%period+period)%period-period*(king?.625:.51);
      const p=pose=king?flight(s):stalk(s,night);
      const along=king?p.x-d:p.x-.66;
      const x=dive[0]+along*cos(angle)-p.z*sin(angle),z=dive[2]+along*sin(angle)+p.z*cos(angle);
      mesh.position.set(x,king?p.y:dive[1]-.036,z);
      mesh.rotation.y=-angle-p.heading;
      mesh.visible=!p.hide;
      if(detail&&mesh.visible){bird.animate(p);skin()}
      beak.visible=mesh.visible&&p.prey>0;
      if(beak.visible&&detail){
        tail.rotation.z=.47*sin(s*43)*p.prey;
        catchRig.skin();
        beak.position.set(bird.grip*(s>.4?p.prey:1),.005,0).applyMatrix4(bird.head.matrixWorld);
        beak.quaternion.setFromRotationMatrix(bird.head.matrixWorld);
        beak.rotateY(1.22+.26*sin(31*s));beak.rotateZ(.28*sin(28*s));
        beak.scale.setScalar(p.prey*(king?.91:1.22));
      }
      // The bill breaks the surface before the centre of the body.
      water.update(s+(king?.028:.036),dive[0],dive[1],dive[2]);
    }
    function hide(){
      last=undefined;mesh.visible=beak.visible=water.ring.visible=water.splash.visible=false;
    }
    function project(t,camera,cam,scale,key){
      update(t);
      if(!mesh.visible)return;
      near.copy(camera.position).sub(mesh.position).applyQuaternion(q.copy(mesh.quaternion).invert());
      near.applyMatrix4(inverseHead.copy(bird.head.matrixWorld).invert());
      const [ex,ey,ez]=bird.eye;
      focus.set(ex,ey,near.z<0?-ez:ez).applyMatrix4(bird.head.matrixWorld);
      const frame=BirdFlight.projectMesh(rig,camera,cam,scale,1,focus.x,focus.y,focus.z);
      if(!frame.visible)return;
      const flight=king&&pose.air>.02;
      const {x,y,z}=mesh.position;
      return {id,key,x,y,z,rig,angler:true,length:1,mode:flight?'flight':'rest',flight,
        air:flight?y-dive[1]:0,wing:flight?(pose.flap>.32?0:pose.flap<-.32?2:1):-1,
        maskKey:id,stage:pose.stage,action:pose,fish:pose.prey,...frame};
    }
    return {id,perch,dive,period,offset,mesh,beak,ring:water.ring,splash:water.splash,update,hide,project};
  }
  return {create};
})();
