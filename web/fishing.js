// Feeding is a pose of a living bird. Maps supply water, perches and schools only.
const Fishing=(()=>{
  const T=THREE,{sin,cos,PI,hypot,min,max,atan2}=Math;
  const mix=(a,b,u)=>a+(b-a)*u;
  const ease=x=>(x=min(1,max(0,x)),x*x*(3-2*x));
  const fade=(s,a,b)=>ease((s-a)/(b-a));
  const pulse=(s,a,b,c,d)=>fade(s,a,b)*(1-fade(s,c,d));
  // In local coordinates +X points from the post to the catch. Key velocities
  // are in metres per second. A sideways loop keeps the return off the dive line.
  function plunge(perch,dive,d,rate,hit,hover,second){
    const h=perch[1],w=dive[1],drop=h-w;
    const lead=hover?2.04:.33+.095*d,climb=.49+.115*d;
    const hold=max(w+2.13,h+.38);
    const approach=hover?[
      [-1.43,d-.23,hold,.018, .16,.12,.08],
      [-1.05,d-.20,hold+.035,.052, .02,-.05,-.03],
      [-.63,d-.19,hold,-.016,.04,-.08,-.06],
      [-.43,d-.17,hold-.058,-.012,.14,-.83,.06]
    ]:[[-lead*.55,.43*d,h+.09-drop*.12,.044, 1.48*d/lead,-drop*.94/lead,.15]];
    const keys=[
      [-lead,0,h-.022,0, .65,1.4,0],
      ...approach,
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
      const spread=pulse(s,-lead-.028,-lead+.08,hover?-.39:-lead*.56,-.09)+pulse(s,.14,.273,end-.016,end+.115);
      // Lead with a downstroke as the wings clear the water. Settle
      // into a shallower beat on approach and hold the landing flare.
      const phase=PI*2*rate*(s-.224),power=1-.22*fade(s,.46,end-.19);
      const flap=(power*cos(phase-.19*sin(phase))+.1)*(1-flare)+.92*flare;
      // Let the feet settle before handling the catch. Raise the bill
      // slowly, snap down, then recoil. A second beat is optional.
      const age=s-end;
      const grip=hit&&pulse(age,.08,.31,1.22,1.53);
      const beat=hit&&age>.56&&age<1.19?
        pulse(age,.66,.749,.771,.895)+(second?.74*pulse(age,.956,1.037,1.059,1.18):0):0;
      const lift=hit?pulse(age,.555,.65,.666,.735)+.52*pulse(age,.792,.891,.918,1.012):0;
      const align=hit?fade(age,second?1.086:.934,1.351):0;
      const swallow=hit&&pulse(s,end+1.27,end+1.49,end+1.56,end+1.83);
      const nod=.045*sin(3*s)*(1-fade(Math.abs(s),3.6,4.4))-.48*pulse(s,-lead-1.16,-lead-.25,-lead,-lead+.08)
        -.19*grip+.054*sin(s*24)*grip+.44*lift-.84*beat+.71*swallow;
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
        stage=s<-.23?'离枝':s<.08?'扎水':s<.36?(hit?'叼鱼出水':'出水'):flare>.1?'收翼落桩':'回旋';
        if(hover){
          const lock=pulse(s,-1.65,-1.43,-.47,-.31);
          y+=lock*.019*flap;
          pitch=mix(pitch,-.21+.03*flap,lock);
          heading*=1-lock;
          if(lock>.95)stage='悬停寻鱼';
        }
      }else if(s>=end){
        const t=s-end,jump=pulse(t,.34,.45,.45,.56);
        heading=PI+atan2(.12,.23)+(PI-atan2(.12,.23))*fade(t,.34,.56);
        pitch=.41*flare-.11*sin(t*32)*Math.exp(-t*13);
        y+=.046*jump-.016*pulse(t,0,.044,.044,.15);
        stage=swallow>.2?'吞鱼':beat>.18?'甩鱼':align>.1&&t<1.48?'调鱼':hit&&t<1.5?'衔鱼':'守候';
      }else y-=.022*crouch;
      return {s,x,y,z,heading,pitch,flap,bank,spread,flare,nod,stage,phase,beat,lift,align,
        lead,end,prey:hit?pulse(s,.092,.132,end+1.43,end+1.6):0,hide:y<w-.125};
    };
  }
  function catchMesh(){
    // Tapered silver minnow, dorsal stripe, forked tail and dark eyes.
    const vertices=[],colors=[],indices=[],tint=new T.Color();
    const bands=[[-.39,.021],[-.22,.084],[0,.088],[.12,.105],[.29,.078],[.39,.014]];
    for(const [x,r] of bands)for(let j=0;j<8;j++){
      const angle=j*PI/4,i=vertices.length/3;
      vertices.push(x,r*sin(angle),r*.73*cos(angle));
      tint.setHex(j===2?0x325a66:j<4&&j?0x7eabaf:0xe3e3cd);
      colors.push(tint.r,tint.g,tint.b);
      const k=j===7?i-7:i+1;
      if(i>=8)indices.push(i-8,k-8,i,k-8,k,i);
    }
    for(const s of [-1,1]){
      const n=vertices.length/3;
      vertices.push(-.32,0,0,-.57,.13*s,0,-.53,0,0,.23,.07,.058*s,.31,.05,.058*s,.251,-.012,.077*s);
      colors.push(.19,.33,.31,.46,.51,.47,.23,.38,.42,0,0,0,0,0,0,0,0,0);
      indices.push(n,n+1,n+2,n+3,n+4,n+5);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
    const fish=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    // Anchor the grip at x=0. Only the free tail can bend, including its fins.
    const p=g.attributes.position;
    fish.userData.flex=(t,strength=1)=>{
      const wave=strength*(.115*sin(23*t)+.046*sin(34*t));
      for(let i=0;i<p.count;i++){
        const x=vertices[i*3],y=vertices[i*3+1];
        if(x>=0)continue;
        const a=wave*x*x*4;
        p.setXY(i,x*cos(a)-y*sin(a),x*sin(a)+y*cos(a));
      }
      p.needsUpdate=true;
    };
    return fish;
  }
  // One batch per lake. Use the same orbit for scouting a target and drawing it.
  function school(scene,fish,line){
    const g=new T.BufferGeometry(),vertices=[],colors=[],indices=[];
    const bands=[[-.54,.14,.45],[-.35,.039,.56],[-.12,.081,.72],[.14,.106,1],[.34,.075,.84],[.45,.018,.61]];
    for(const [x,r,tone] of bands){
      const k=vertices.length/3;
      vertices.push(x,0,-r,x+(k?0:.084),0,0,x,0,r);
      for(const v of [.56,1,.7])colors.push(v*tone,v*tone,v*tone);
      if(k)for(const i of [k,k+1])indices.push(i-3,i-2,i,i-2,i+1,i);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
    // Each fish is a flat silhouette with the same winding throughout.
    // Keep both faces visible without switching sides twice on every draw.
    const mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
      transparent:true,opacity:.58,depthWrite:false,forceSinglePass:true}),fish.length);
    const tint=new T.Color(),water=new T.Color(0x577e72),body=new T.Object3D();
    fish.forEach((f,i)=>mesh.setColorAt(i,tint.set(f.color).lerp(water,.48)));
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;scene.add(mesh);
    function update(t){
      for(let i=0;i<fish.length;i++){
        const f=fish[i],a=f.a+t*f.w,u=cos(a),v=sin(a),flat=f.flat*(f.fz??1);
        body.position.set(f.cx+u*f.r,(f.line??line)+.018+.005*sin(t*1.7+f.bob),f.cz+v*f.r*flat);
        body.rotation.y=atan2(-u*flat*f.w,-v*f.w);
        body.scale.setScalar(f.size);body.updateMatrix();mesh.setMatrixAt(i,body.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
    return {mesh,update};
  }
  // Only disturb the silhouettes close to a splash. Map tick rebuilt the
  // matrices from time this frame, so the reaction also works on a reshoot.
  function scatter(mesh,{age,x,z,king}){
    if(!mesh?.visible)return;
    const a=mesh.instanceMatrix.array,r=king?1.18:.69;
    for(let i=0;i<mesh.count;i++){
      const j=i*16+12,dx=a[j]-x,dz=a[j+2]-z,d2=dx*dx+dz*dz;
      if(d2>=r*r)continue;
      const d=Math.sqrt(d2)/r,panic=pulse(age-.09*d,0,.19,.41,1.25)*(1-ease(d));
      a[j+1]-=.16*panic;
      a[j]+=dx*panic;a[j+2]+=dz*panic;
    }
  }
  // Sample the return trajectory only once. The last twelve droplets
  // reuse the plume's particle slots after the initial splash subsides.
  function runoff(fly,distance,line,c,s){
    return Array.from({length:12},(_,i)=>{
      const release=.246+.028*i,m=fly(release),prev=fly(release-.016);
      const side=i%2?1:-1,offset=side*(.035+.097*m.spread);
      const dx=m.x-distance,dz=m.z+offset;
      const vx=(m.x-prev.x)*27,vz=(m.z-prev.z)*27+side*.43;
      return {start:release+.028,x:c*dx-s*dz,y:m.y-line-.048,z:s*dx+c*dz,
        vx:c*vx-s*vz,vy:(m.y-prev.y)*18-.34+.41*m.flap,vz:s*vx+c*vz};
    });
  }
  function effects(scene){
    const material=new T.MeshBasicMaterial({color:0xccf6fc,transparent:true,depthWrite:false,side:T.DoubleSide});
    const ring=new T.Mesh(new T.RingGeometry(.95,1,46),material);
    ring.rotation.x=-PI/2;
    const splash=new T.InstancedMesh(new T.SphereGeometry(1,5,4),material.clone(),30);
    splash.boundingSphere=new T.Sphere(new T.Vector3(),4.5);
    const particle=new T.Object3D();
    scene.add(ring,splash);
    ring.visible=splash.visible=false;
    function update(age,x,y,z,king,drops){
      splash.count=king?30:10;
      const power=king?1:.43;
      ring.visible=age>=0&&age<1.36;
      splash.visible=age>=0&&age<(drops?1.24:king?.77:.36);
      if(ring.visible){
        ring.position.set(x,y+.021,z);
        ring.scale.setScalar((.055+.64*age)*power);
        material.opacity=.74*(1-age/1.36)**2;
      }
      if(!splash.visible)return;
      splash.position.set(x,y+.015,z);
      for(let i=0;i<splash.count;i++){
        const drop=drops?.[i-18];
        if(drop&&age>=drop.start){
          const dt=age-drop.start,height=drop.y+dt*(drop.vy-4.905*dt);
          const scale=height>0?.007*(1-fade(dt,.34,.58)):0;
          particle.position.set(drop.x+drop.vx*dt,height,drop.z+drop.vz*dt);
          particle.scale.set(scale,scale*(1.47+dt*2.9),scale);
          particle.rotation.set(-drop.vz*.29,0,drop.vx*.29);
          particle.updateMatrix();splash.setMatrixAt(i,particle.matrix);
          continue;
        }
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
  // Grip and throat in the actual resting plates, measured in UV coordinates.
  // A shared silhouette or flight model alone never qualifies another species.
  const bills=new Map([
    [0,[.124,.187,.356,.201]],[178,[.887,.31,.75,.31]],[179,[.881,.218,.77,.21]],
    [180,[.887,.149,.76,.15]],[181,[.887,.166,.77,.16]],
    // Normalized fish grip and throat anchors on each species' own plate.
    [6,[.064,.121,.28,.083]],[29,[.94,.20,.785,.16]],
    [15,[.904,.118,.678,.077]],[65,[.904,.031,.696,.058]],
    [66,[.904,.034,.708,.069]],[70,[.931,.030,.765,.075]],
    [71,[.915,.031,.719,.062]],[72,[.910,.051,.720,.067]],
    [73,[.904,.075,.696,.083]],[74,[.911,.093,.703,.066]],
    [75,[.922,.066,.744,.048]],[76,[.896,.087,.688,.053]],
    [78,[.899,.038,.673,.049]],[403,[.915,.118,.713,.070]]
  ]);
  // The shoal gives us a direction, not the final contact point. A wader
  // takes several steps and its resting plate faces the lens. Solve the
  // strike about the planted feet, using the very same grip as the fish.
  const impacts=new WeakMap();
  const compression=.28,contactLead=.036;
  // The shoal and a returning patient use the same head motion, fish grip
  // and water contact. Feet and the approach path stay with the caller.
  function waderStrike(p,id,age,hit,walking){
    const strike=pulse(age,-.26,-contactLead,.085,.4);
    const swallow=hit?pulse(age,.72,.94,1,1.27):0;
    p.tilt=Wildlife.facing(id)*(-.91*strike+.24*swallow);
    p.poseY*=1-compression*strike;
    p.water.strike=strike;
    p.water.swallow=swallow;
    p.water.ready=pulse(age,-1.8,-.81,-.29,-.17);
    p.fish=hit?pulse(age,.04,.093,.91,1.08):0;
    p.action={stage:strike>.3?'探颈啄鱼':swallow?'吞鱼':p.fish?'衔鱼':walking?'涉水':'守候',feeding:true,swallow:hit?fade(age,.73,1.08):0};
  }
  function alignStrike(p,profile,width,height,[u,v],m){
    const {strike,contact,landed,compress=compression}=p.water;
    let point=contact&&impacts.get(contact);
    if(point&&point.landed!==landed)point=null;
    if(strike||!point){
      const x=(u-profile.fx)*width,y=(profile.fy-v)*height*(1-compress)/(1-compress*strike);
      const reach=hypot(x,y);
      if(!reach)return;
      const up=max(-reach,min(reach,(p.water.line-p.y)/max(.01,m[5])));
      if(strike)p.tilt=Math.sign(x)*(Math.asin(up/reach)-atan2(y,Math.abs(x)))*strike;
      if(!point&&contact){
        const right=(p.flip?-1:1)*Math.sign(x)*Math.sqrt(max(0,reach*reach-up*up));
        point={landed,x:p.x+right*m[0]+up*m[4],z:p.z+right*m[2]+up*m[6]};
        // The ring stays in the lake after the head rises or the lens pans.
        impacts.set(contact,point);
      }
    }
    if(!point)return;
    if(p.spray){p.spray.x=point.x;p.spray.z=point.z}
    else p.water.impact=point;
  }
  const kind=id=>!bills.has(id)?null:id===0||id>=178&&id<=181?'posts':'shoals';
  const roll=x=>{const v=sin(x*12.9898+78.233)*43758.5453;return v-Math.floor(v)};
  // A fish orbit isn't a place to stand. Make the bottom and the wading
  // contacts together, starting at the *actual* outline of the lake. A
  // gently exposed lip gives way to 2.5 cm of water across the entire
  // four-step feeding lane. All these banks share one static draw.
  function shallows(scene,line,edges){
    const pos=[],indices=[],colors=[],seats=[];
    for(const [x,z,u,v] of edges){
      const d=hypot(u-x,v-z),dx=(u-x)/d,dz=(v-z)/d;
      if(!(d>.55&&d<3))continue;
      const angle=x*.817+z*1.34;
      const half=1.42+.34*sin(angle);
      for(let i=0;i<5;i++){
        const a=i===0?-.36:i===1?d*.27:i===2?d-.48:i===3?d+.52:d+1.24;
        for(let j=-3;j<=3;j++){
          const t=j/3,lip=sin(angle+i*4.53+j*1.74),end=j===3||j===-3;
          const b=t*half*(1.18-.078*i+.13*lip);
          const r=a+(i<2?.18:i===4?.23:.026)*lip;
          const h=i===0?.082:i===1?.014+.047*lip:i===4?-.74:-.025;
          pos.push(x+dx*r-dz*b,line+(end?min(-.24,h):h),z+dz*r+dx*b);
          const k=.81+.14*lip-.067*i;
          colors.push(.26*k,.222*k,.147*k);
          const n=pos.length/3-1;
          if(i&&j>-3)indices.push(n-8,n-7,n,n-8,n,n-1);
        }
      }
      seats.push([u,line-.025,v]);
    }
    if(seats.length){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);geometry.computeVertexNormals();
      const shelf=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
      shelf.name='岸缘 · 涉禽浅滩';scene.add(shelf);
    }
    return seats;
  }
  // Small basins have a continuous, irregular radial outline. Search once
  // when building the map, leaving piers clear and the open centre for ducks.
  function margins(scene,lake,line,radius,wet,sectors){
    const edges=[];
    for(const sector of sectors)for(let j=0;j<13;j++){
      const a=sector+(j%2?1:-1)*Math.ceil(j/2)*.094,c=cos(a),s=sin(a);
      let lo=0,hi=lake.radial?max(...lake.radial)+1:2*max(lake.rx,lake.rz);
      for(let t=0;t<15;t++){
        const m=(lo+hi)/2;
        if(radius(lake.x+c*m,lake.z+s*m)<1)lo=m;else hi=m;
      }
      const x=lake.x+c*lo,z=lake.z+s*lo;
      const distance=min(2.52,max(1.08,lo*.048)),u=x-c*distance,v=z-s*distance;
      if(!wet(u,v)||!wet(u+.41,v)||!wet(u-.41,v)||!wet(u,v-.41)||!wet(u,v+.41))continue;
      if(edges.some(p=>hypot(u-p[2],v-p[3])<2.4))continue;
      edges.push([x,z,u,v]);break;
    }
    return shallows(scene,line,edges);
  }
  // Predict the positions from the same orbits as the lake's instanced fish.
  // Small prey may approach the post from either side of a passing school.
  function target(at,life,time,seed,king){
    const [x,,z]=at,{wet,line}=life.feeding;
    let best=Infinity,point;
    for(const f of life.fish){
      if(Math.abs(f.cx-x)>24||Math.abs(f.cz-z)>24)continue;
      const a=f.a+time*f.w,dx=f.cx+f.r*cos(a)-x,dz=f.cz+f.r*f.flat*(f.fz??1)*sin(a)-z;
      const range=hypot(dx,dz);
      if(range>19||range<.4)continue;
      const d=king?min(3.55,max(1.45,range)):.64;
      // Prefer a fish on a reachable orbit. If only a distant shoal is
      // present, show a small surface fish ahead of it, on the tested
      // wet segment. Do not pull a whole school across a bank.
      const score=(range===d?0:1)+Math.abs(range-d)+.85*roll(seed+f.bob);
      if(score>=best)continue;
      const u=x+dx*d/range,v=z+dz*d/range;
      if(!wet(u,v)||!wet(u+dx*.21/range,v+dz*.21/range))continue;
      best=score;point=[u,line,v];point.follower=range!==d;
    }
    return point;
  }
  function grounds(life,seed=Math.random()){
    // A map may contain several lakes at different elevations. A perch
    // belongs to one waterline and only that lake's school can attract it.
    const seats=new Map(),plans=new WeakMap(),posts=[];
    for(const pool of [life,...(life.basins||[])]){
      for(const p of [...pool.feeding.posts,...pool.feeding.shoals])seats.set(p,pool);
      posts.push(...pool.feeding.posts);
    }
    // Only plan on landing or after a long watch. Rendering and AF can sample
    // any instant repeatedly without consuming randomness or moving the bird.
    function plan(a,t){
      if(a.trip)return;
      const pool=seats.get(a.at),group=kind(a.id);
      if(!pool||!group||!pool.feeding[group].includes(a.at))return;
      const shared=a.path!=null;
      const phase=(shared?0:seed*29)+a.id*3.7+a.phase+a.landed*.83;
      const span=10.4+5*roll(phase+5),cycle=Math.floor((t-a.landed)/span);
      if(cycle<0)return;
      const previous=plans.get(a);
      if(previous?.at===a.at&&previous.phase===phase&&previous.cycle===cycle)return previous.event;
      const key=phase+cycle*7.43,king=group==='posts';
      const time=a.landed+cycle*span+2.6+roll(key+1)*3.3;
      const dive=roll(key+2)<.83&&target(a.at,pool,time,key,king);
      let event;
      if(dive){
        const dx=dive[0]-a.at[0],dz=dive[2]-a.at[2],distance=hypot(dx,dz);
        const hit=roll(key+3)<.67;
        const hover=a.id===179&&roll(key+4)<.8;
        const fly=king&&plunge(a.at,dive,distance,Wildlife.frequency(a.id),hit,hover,roll(key+6)<.46);
        event={time,hit,dive,fly,hover,c:dx/distance,s:dz/distance,distance,bearing:atan2(dz,dx)};
        if(fly)event.drops=runoff(fly,distance,dive[1],event.c,event.s);
      }
      plans.set(a,{at:a.at,phase,cycle,event});
      return event;
    }
    function busy(a,t){
      const event=plan(a,t);
      if(!event)return false;
      const age=t-event.time;
      return event.fly?age>(event.hover?-2.25:-.7)&&age<(event.hit?3:1.25):age>-.3&&age<1.21;
    }
    function pose(a,t,p){
      const basin=seats.get(a.at);
      if(basin&&!p.water&&basin.feeding.shoals.includes(a.at))
        p.water={wading:true,line:basin.feeding.line,feed:0,landed:-Infinity};
      const event=plan(a,t);
      // Hold the bearing through the wait and retreat. The camera may
      // circle the bird while the foot contacts and fish stay in place.
      if(p.water?.wading){
        p.water.watch=event?.bearing??a.phase;
        p.water.remaining=event?.distance;
      }
      if(!event)return;
      const {time,hit,dive,fly,c,s}=event,age=t-time;
      if(age<(event.hover?-2.25:-2)||age>3.15)return;
      const [x,line,z]=dive;
      p.dx=c;p.dz=s;
      if(fly){
        const m=fly(age);
        p.x+=m.x*c-m.z*s;p.z+=m.x*s+m.z*c;p.y=m.y;
        p.fish=m.prey;
        const flapping=age> -m.lead&&age<m.end;
        p.action={stage:m.stage,feeding:true,swallow:hit?fade(age,m.end+1.27,m.end+1.6):0};
        if(dive.follower&&age>-.98&&age<.055){
          const r=.2*fade(-age,0,.98);
          p.action.minnow={x:x+c*r,y:line+.012,z:z+s*r,yaw:atan2(s,-c),
            size:.13*pulse(age,-.98,-.65,-.02,.055)};
        }
        if(flapping){
          const enter=fade(age,-m.lead,-m.lead+.095),leave=1-fade(age,m.end-.115,m.end);
          p.mode='flight';p.air=max(0,m.y-line);
          p.dx=cos(m.heading)*c-sin(m.heading)*s;
          p.dz=sin(m.heading)*c+cos(m.heading)*s;
          p.wing=m.flap>.32?0:m.flap<-.32?2:1;
          Object.assign(p.action,{wing:p.wing,enter,leave,bank:m.bank,pitch:m.pitch,
            shoulder:m.flap,tip:m.flap*.7+.3*cos(m.phase-.49),pull:.31*max(0,-sin(m.phase)),
            spread:m.spread,brake:m.flare,plunge:true});
          p.submerged=m.hide;
        }else{
          p.tilt=Wildlife.facing(a.id)*m.nod*.58;
          if(hit&&age>=m.end){
            p.poseY*=1-.125*m.beat+.042*m.lift+.047*pulse(age-m.end,1.36,1.53,1.62,1.84);
            p.action.beat=m.beat;p.action.align=m.align;
            p.action.twitch=1-.76*fade(age-m.end,.69,1.22);
          }
          if(age>=m.end&&age<m.end+.45){p.dx=-c;p.dz=-s}
        }
      }else{
        // Keep the feet on the shoal. Egrets use the same stepped legs as
        // their river visitors. Night herons retain their own shorter legs.
        const walk=4*fade(age,-1.9,-.54),back=4*fade(age,1.31,2.86);
        const travel=walk-back,step=a.id===6?.093:0;
        p.x+=travel*step*c;p.z+=travel*step*s;
        if(back>0&&back<4){p.dx=-c;p.dz=-s}
        waderStrike(p,a.id,age,hit,travel*step>0);
        p.water.remaining-=4*step;
        if(step){
          function foot(progress,i){
            const {at,lift}=Wildlife.stride(progress,i),side=i?.043:-.043;
            return {x:a.at[0]+c*at*step-s*side,y:a.at[1]+.105*lift,z:a.at[2]+s*at*step+c*side,lift};
          }
          p.water.feet=[foot(travel,0),foot(travel,1)];
          // Invert the four-step smoothstep once per contact. The footprint
          // stays in the water as the next foot swings past it.
          const returning=back>0,n=Math.floor((returning?back:walk)+.055);
          if(n){
            const f=.5-sin(Math.asin(1-(n-.055)*.5)/3);
            const elapsed=age-(returning?1.31+1.55*f:-1.9+1.36*f);
            if(elapsed>=0&&elapsed<.39){
              const mark=foot(returning?4-n:n,returning?n&1:1-(n&1));
              if(basin.feeding.wet(mark.x,mark.z)){
                p.water.impact=mark;p.water.wavePhase=elapsed/.39;
              }
            }
          }
        }
      }
      const splash=age+(fly?.028:contactLead);
      if(splash>=0&&splash<1.36){
        p.spray={age:splash,x,y:line,z,king:!!fly,drops:event.drops};
        if(!fly)p.water.contact=dive;
      }
    }
    return {pose,busy,spots:id=>id===179?posts:life.feeding[kind(id)],visitor:(id,viewer)=>{
      if(id===178)for(const pool of life.basins||[]){
        if(pool.visitor?.some(p=>hypot(p[0]-viewer.x,p[2]-viewer.z)<31))return pool.visitor;
      }
    },sheltered:a=>roll(seed*29+a.phase)<.38};
  }
  // Two strips joined at the hip. Keep the lower legs planted, bow the
  // breast forward, and solve the last part of the stroke from bill
  // length. Adult and juvenile avocets have different ankle positions.
  function billReach(id,fx,aspect,side){
    const stilt=id===16,hip=stilt?.47:fx<.35?.57:.53,tip=stilt?.175:.158;
    const angle=stilt?1.32:1.14;
    return .052*side+(1-.31*side*side)*((.986-fx)*cos(angle)+(hip-tip)*aspect*sin(angle));
  }
  function probe(id,fx,fy,[ex,ey],aspect){
    const stilt=id===16,hip=stilt?.47:fx<.35?.57:.53,tip=stilt?.175:.158;
    const angle=stilt?1.32:1.14;
    const uv=[0,1,1,1,0,1-hip,1,1-hip,0,1-hip,1,1-hip,0,0,1,0];
    const indices=[0,2,1,1,2,3,4,6,5,5,6,7];
    const pos=new Float32Array(24),eye=[ex,ey];
    let c,s,xScale,down,shift,hipX,hipY;
    function project(amount,side){
      const pitch=amount*angle;
      c=cos(pitch);s=sin(pitch);xScale=1-.31*side*side;
      shift=.052*side;
      const reach=(.986-fx)*sin(angle)/aspect+(tip-hip)*cos(angle);
      down=amount*(fy-hip-reach);
      hipX=shift+.072*amount;
      hipY=down-.022*amount;
      for(let i=0;i<9;i++){
        const u=i===8?ex:uv[2*i],v=i===8?ey:1-uv[2*i+1];
        const body=i<4||i===8,k=(1-v)/(1-hip);
        const x=body?fx+shift+xScale*((u-fx)*c-(v-hip)*aspect*s):u+k*hipX;
        const y=body?hip+down+(u-fx)*s/aspect+(v-hip)*c:v+k*hipY;
        if(i===8){eye[0]=x;eye[1]=y}
        else{pos[3*i]=x-.5;pos[3*i+1]=.5-y}
      }
    }
    function source(u,v){
      const x=(u-fx-shift)/xScale,y=(v-hip-down)*aspect;
      const a=fx+x*c+y*s,b=hip+(y*c-x*s)/aspect;
      if(a>=0&&a<=1&&b>=0&&b<=hip)return [a,b];
      const k=(1-v)/(1-hip-hipY);
      return k>1?[-1,-1]:[u-hipX*k,v-hipY*k];
    }
    return {uv,indices,pos,edge:1,project,source,eye};
  }
  // Build each feather as a tapered curved strip. Both fans sample
  // the real shoulder and folded primaries and share one draw call.
  function dryingWings(map){
    const uv=[],indices=[],colors=[],feathers=[];
    for(const side of [-1,1])for(let j=0;j<19;j++){
      const k=j/18,base=feathers.length;
      for(let i=0;i<=5;i++)for(const edge of [-1,1]){
        const f=i/5,across=k+.039*edge*(i===5?.62:1);
        const tone=(i===5?.58:1-.27*f)*(edge<0?.79:1)*(side<0?1:.82);
        uv.push(.61-.376*f+.082*(across-.5),.60-.33*f-.092*(across-.5));
        colors.push(tone,tone,tone);
        feathers.push({across,f,side});
        if(edge===1&&i){
          const n=base+2*i;
          indices.push(n-2,n,n-1,n,n+1,n-1);
        }
      }
    }
    const g=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(feathers.length*3),3);
    g.setAttribute('position',p.setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
    const fan=new T.Mesh(g,new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,alphaTest:.2}));
    fan.frustumCulled=false;
    fan.userData.pose=(spread,flutter)=>{
      for(let i=0;i<feathers.length;i++){
        const {across:k,f,side}=feathers[i],span=(.59+.48*k+.084*sin(PI*k))*f;
        const out=side*span*spread;
        const lift=f*(.04+.29*k+.035*flutter)*spread-.26*f*(1-spread);
        p.setXYZ(i,.072+out-.27*f*(1-spread)-.08*f*f,
          .071+lift-.19*f*(1-k)-.14*f*f,-side*.04*spread-.027*f*f-.002);
      }
      p.needsUpdate=true;
    };
    return fan;
  }
  function dry(mesh,action){
    let fan=mesh.userData.fan;
    if(!(action?.spread>.035)){if(fan)fan.visible=false;return}
    if(!fan){fan=mesh.userData.fan=dryingWings(mesh.material.map);mesh.add(fan)}
    fan.visible=true;fan.userData.pose(action.spread,action.flutter);
  }
  function minnow(scene){
    const fish=catchMesh();
    fish.material.transparent=true;fish.material.opacity=.59;
    fish.material.depthWrite=false;scene.add(fish);
    return fish;
  }
  return {grounds,shallows,margins,effects,bills,waderStrike,contactLead,alignStrike,catchMesh,school,scatter,probe,billReach,dry,minnow};
})();
