// Feeding is a pose of a living bird. Maps supply water, perches and schools only.
const Fishing=(()=>{
  const T=THREE,{sin,cos,PI,hypot,min,max,atan2}=Math;
  const mix=(a,b,u)=>a+(b-a)*u;
  const ease=x=>(x=min(1,max(0,x)),x*x*(3-2*x));
  const fade=(s,a,b)=>ease((s-a)/(b-a));
  const pulse=(s,a,b,c,d)=>fade(s,a,b)*(1-fade(s,c,d));
  // In local coordinates +X points from the post to the catch. Key velocities
  // are in metres per second. A sideways loop keeps the return off the dive line.
  function plunge(perch,dive,d,rate,hit){
    const h=perch[1],w=dive[1],drop=h-w;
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
      const spread=pulse(s,-lead-.028,-lead+.08,-lead*.56,-.09)+pulse(s,.14,.273,end-.016,end+.115);
      // Lead with a downstroke as the wings clear the water. Settle
      // into a shallower beat on approach and hold the landing flare.
      const phase=PI*2*rate*(s-.224),power=1-.22*fade(s,.46,end-.19);
      const flap=(power*cos(phase-.19*sin(phase))+.1)*(1-flare)+.92*flare;
      const wiggle=hit&&pulse(s,end+.08,end+.31,end+1.22,end+1.53);
      const swallow=hit&&pulse(s,end+1.27,end+1.49,end+1.56,end+1.83);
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
        stage=s<-.23?'离枝':s<.08?'扎水':s<.36?(hit?'叼鱼出水':'出水'):flare>.1?'收翼落桩':'回旋';
      }else if(s>=end){
        const t=s-end,jump=pulse(t,.34,.45,.45,.56);
        heading=PI+atan2(.12,.23)+(PI-atan2(.12,.23))*fade(t,.34,.56);
        pitch=.41*flare-.11*sin(t*32)*Math.exp(-t*13);
        y+=.046*jump-.016*pulse(t,0,.044,.044,.15);
        stage=swallow>.2?'吞鱼':hit&&t<1.5?'衔鱼':'守候';
      }else y-=.022*crouch;
      return {s,x,y,z,heading,pitch,flap,bank,spread,flare,nod,stage,phase,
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
    const mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
      transparent:true,opacity:.58,depthWrite:false}),fish.length);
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
  function effects(scene){
    const material=new T.MeshBasicMaterial({color:0xccf6fc,transparent:true,depthWrite:false,side:T.DoubleSide});
    const ring=new T.Mesh(new T.RingGeometry(.95,1,46),material);
    ring.rotation.x=-PI/2;
    const splash=new T.InstancedMesh(new T.SphereGeometry(1,5,4),material.clone(),30);
    splash.boundingSphere=new T.Sphere(new T.Vector3(),1.35);
    const particle=new T.Object3D();
    scene.add(ring,splash);
    ring.visible=splash.visible=false;
    function update(age,x,y,z,king){
      splash.count=king?30:10;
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
  const kind=id=>!bills.has(id)?null:id===0||id>=178&&id<=181?'posts':'shoals';
  const roll=x=>{const v=sin(x*12.9898+78.233)*43758.5453;return v-Math.floor(v)};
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
      const d=king?min(2.4+roll(seed)*1.15,max(1.45,range)):.64;
      const score=Math.abs(range-d)+.85*roll(seed+f.bob);
      if(score>=best)continue;
      const u=x+dx*d/range,v=z+dz*d/range;
      if(!wet(u,v)||!wet(u+dx*.21/range,v+dz*.21/range))continue;
      best=score;point=[u,line,v];
    }
    return point;
  }
  function grounds(life,seed=Math.random()){
    // A map may contain several lakes at different elevations. A perch
    // belongs to one waterline and only that lake's school can attract it.
    const seats=new Map(),plans=new WeakMap();
    for(const pool of [life,...(life.basins||[])]){
      for(const p of [...pool.feeding.posts,...pool.feeding.shoals])seats.set(p,pool);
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
        const fly=king&&plunge(a.at,dive,distance,Wildlife.frequency(a.id),hit);
        event={time,hit,dive,fly,c:dx/distance,s:dz/distance};
      }
      plans.set(a,{at:a.at,phase,cycle,event});
      return event;
    }
    function busy(a,t){
      const event=plan(a,t);
      if(!event)return false;
      const age=t-event.time;
      return event.fly?age>-.7&&age<(event.hit?3:1.25):age>-.3&&age<1.21;
    }
    function pose(a,t,p){
      const basin=seats.get(a.at);
      if(basin?.feeding.shoals.includes(a.at)&&kind(a.id)==='shoals')p.water={wading:true,line:basin.feeding.line,feed:0,landed:-Infinity};
      const event=plan(a,t);
      if(!event)return;
      const {time,hit,dive,fly,c,s}=event,age=t-time;
      if(age< -2||age>3.15)return;
      const [x,line,z]=dive;
      p.dx=c;p.dz=s;
      if(fly){
        const m=fly(age);
        p.x+=m.x*c-m.z*s;p.z+=m.x*s+m.z*c;p.y=m.y;
        p.fish=m.prey;
        const flapping=age> -m.lead&&age<m.end;
        p.action={stage:m.stage,feeding:true,swallow:hit?fade(age,m.end+1.27,m.end+1.6):0};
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
          if(age>=m.end&&age<m.end+.45){p.dx=-c;p.dz=-s}
        }
      }else{
        // Keep the feet on the shoal. Egrets use the same stepped legs as
        // their river visitors. Night herons retain their own shorter legs.
        const strike=pulse(age,-.26,.012,.085,.4);
        const swallow=hit?pulse(age,.72,.94,1,1.27):0;
        const walk=4*fade(age,-1.9,-.54),back=4*fade(age,1.31,2.86);
        const travel=walk-back,step=a.id===6?.093:0;
        p.x+=travel*step*c;p.z+=travel*step*s;
        if(back>0&&back<4){p.dx=-c;p.dz=-s}
        p.tilt=Wildlife.facing(a.id)*(-.91*strike+.24*swallow);
        p.poseY*=1-.28*strike;
        if(step)p.water.feet=[0,1].map(i=>{
          const {at,lift}=Wildlife.stride(travel,i),side=i?.043:-.043;
          return {x:a.at[0]+c*at*step-s*side,y:a.at[1]+.105*lift,z:a.at[2]+s*at*step+c*side,lift};
        });
        p.fish=hit?pulse(age,.04,.093,.91,1.08):0;
        p.action={stage:strike>.3?'探颈啄鱼':swallow?'吞鱼':p.fish?'衔鱼':travel>0?'涉水':'守候',feeding:true,swallow:hit?fade(age,.73,1.08):0};
      }
      const splash=age+(fly?.028:.036);
      if(splash>=0&&splash<1.36)p.spray={age:splash,x,y:line,z,king:!!fly};
    }
    return {pose,busy,spots:id=>life.feeding[kind(id)],visitor:(id,viewer)=>{
      if(id===178)for(const pool of life.basins||[]){
        if(pool.visitor?.some(p=>hypot(p[0]-viewer.x,p[2]-viewer.z)<31))return pool.visitor;
      }
    },sheltered:a=>roll(seed*29+a.phase)<.38};
  }
  return {grounds,effects,bills,catchMesh,school,scatter};
})();
