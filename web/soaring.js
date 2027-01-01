// Flight keys identify individuals, while album species and shared textures
// stay the same across the lower ridge, tower and random encounters.
const Soaring=(()=>{
  const {sin,cos,PI,hypot}=Math,turn=2*PI;
  const seasonal=[175,166,162,170]; // spring and autumn passage, summer, winter
  let routes=[],schools=[],crossings;

  function visit(place,season,preload,life,airspace){
    routes=[];schools=[];crossings=null;
    // World.trim also protects these IDs while their masks are still loading.
    // Never let a previous visit's late completion enable the new scene.
    const load=async keys=>{
      try{await preload(keys,'low');return true}catch{return false}
    };
    const pending=[];
    // Existing summit and dam routes remain independent of daylight traffic.
    // The night walk and previews without the navigation grid have neither.
    if(airspace&&place!==5){
      crossings=traffic(place,airspace);
      for(const bird of crossings.members)pending.push(load([bird.id]).then(ok=>{bird.ready=ok}));
    }
    if(place!==4&&place!==7)return Promise.all(pending);
    // At the expanded summit, draw once per outing. Never stack two
    // scarce raptors, or repeat one on three simultaneous flight paths.
    let pair=[164,seasonal[season]??166];
    if(place===4&&Shushan.big){
      pair=[166,[175,168,163,169][season]??169];
      if(Math.random()<.06)pair[0]=season>=2&&Math.random()<.5?seasonal[season]:164;
      // Both expanded maps have moved their lakes. Follow the actual
      // schools, once per outing, and keep one route per stretch of shore.
      for(const f of life?.fish||[]){
        const school=schools.find(s=>(f.cx-s.x)**2+(f.cz-s.z)**2<65**2);
        if(school){
          if(f.cx===school.x&&f.cz===school.z)school.fish.push(f);
          continue;
        }
        const lake=Shushan.basin(f.cx,f.cz);
        if(lake&&lake.y===f.line)schools.push({x:f.cx,z:f.cz,lake,fish:[f],
          offset:Math.random()*24,period:39+Math.random()*14});
      }
    }
    routes=(place===7?[174,160]:[...pair,160]).map(id=>({id,key:'soar-'+id,ready:false}));
    for(const bird of routes)pending.push(load([bird.id]).then(ok=>{bird.ready=ok}));
    return Promise.all(pending);
  }

  // A few real visitors in the open sky, not a panorama layer. Reuse each
  // species' plate and a fixed set of AF/mesh keys across successive passes.
  // Beiyan alternates doves with its already loaded egrets and mallards.
  function traffic(place,space){
    // The itinerary must not advance the encounter RNG when rendering a frame.
    let seed=Math.floor(Math.random()*4294967296);
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const lake=place===8,dove=random()<.55?149:151;
    const flock=place<2?[dove]:place===4?[23]:lake?[dove,6,8]:[6,8];
    const kite=lake||place===3||place===6?174:place===2&&random()<.3?161:null;
    const members=(kite?[...flock,kite]:flock).map(id=>({id,ready:false}));
    const gap=(lake?43:54)+random()*10,first=6+7*random();
    const highFirst=kite&&random()<.45;
    const lanes=[{high:false,first:first+(highFirst?gap*.5:0),period:gap,paths:[]}];
    if(kite)lanes.push({high:true,first:first+(highFirst?0:gap*.5),period:gap*2,paths:[]});
    const visitors=members.map(b=>b.id).filter(id=>id>=30);
    return {place,space,members,lanes,flock,kite,random,visitors};
  }

  // The thermal drifts downwind for one turn, tangent to the arrival and
  // departure legs. The smaller birds take parallel, gently weaving lines.
  function course(p,t,i=0){
    const {x,z,c,s,dir,speed,high,phase}=p;
    let run=t*speed,side,dr=speed,ds,bank;
    if(high){
      const u=Math.max(-8,Math.min(8,t)),w=PI/8,a=u*w,r=p.radius;
      run=p.drift*t+r*(w*(t-u)-sin(a));
      side=r*cos(a);
      dr=p.drift-r*w*cos(a);
      ds=-r*w*sin(a);
      const bend=r*w*w*(r*w-p.drift*cos(a))/hypot(dr,ds);
      bank=-dir*Math.atan(bend/9.81)*Math.min(1,(8-Math.abs(u))*2);
    }else{
      const a=t*.44+phase,b=t*.92+i*2.3+phase;
      side=(i===0?0:i===1?2.6:-2.4)+3*sin(a)+.54*sin(b);
      ds=1.32*cos(a)+.4968*cos(b);
      bank=dir*(.058*sin(a)+.045*sin(b));
    }
    run*=dir;dr*=dir;
    return {x:x+c*run+s*side,z:z+s*run-c*side,dx:c*dr+s*ds,dz:s*dr-c*ds,bank};
  }

  // Survey the swept corridor once, never on each frame/AF retry. Propagate
  // the climb both ways so a high tree or a ridge causes no vertical jump.
  function clearance(p,{floor,someInBox},place,start,end,height=-Infinity){
    const line=[],pad=p.high?2.5:5;
    let previous=course(p,start-1),top,trees;
    const scan=o=>{
      if(o.top>top)top=o.top;
      if(o.bark)trees=true;
      return false;
    };
    for(let t=start;t<=end;t++){
      const next=course(p,t),{x,z}=next;
      top=-Infinity;trees=false;
      someInBox(Math.min(previous.x,x)-pad,Math.min(previous.z,z)-pad,
        Math.max(previous.x,x)+pad,Math.max(previous.z,z)+pad,scan);
      const base=Math.max(floor(x,z,place),floor((x+previous.x)/2,(z+previous.z)/2,place));
      // Let low parties fly close enough to read against the sky without
      // enlarging the models. Climb early on approaching the wooded shore.
      const water=place===8&&!p.high&&!trees&&Beiyan.swimmingWater(x,z);
      height=Math.max(base+p.altitude-(water?6:0),top+6,height-2.2);
      line.push(height);
      previous=next;
    }
    for(let i=line.length-2;i>=0;i--)line[i]=Math.max(line[i],line[i+1]-2.2);
    return {line,start,end};
  }

  function planCrossing(day,high,lap,cam,group){
    const {place,members,kite,flock,random}=day,lake=place===8;
    // Keep quiet intervals. A busy harbour already has whole parties of gulls.
    if(random()<(lake?.09:.21)||group.filter(b=>b.flight&&b.visible).length>=4)return;
    const id=high?kite:lake&&random()<.42?flock[0]:flock[Math.floor(random()*flock.length)];
    const yaw=cam.yaw+(random()-.5)*(lap?2.6:1.32),c=cos(yaw),s=sin(yaw);
    const distance=(high?47:lake?28:place<2?32:42)+random()*(high?14:lake?8:13);
    const p={high,member:members.find(b=>b.id===id),c,s,x:cam.x+s*distance,z:cam.z-c*distance,
      dir:random()<.5?-1:1,phase:random()*turn,
      radius:17+random()*6,drift:2.2+random(),
      speed:(id===6?9.1:id===8?12.8:10.8)+random()*1.6,
      altitude:(high?21:lake?16:place<2?13:15)+random()*(high?6:3),
      birds:[]};
    const depth=high?31:23;
    p.path=clearance(p,day.space,place,-depth,depth);
    const count=high?1:random()<.55?2:3;
    for(let i=0;i<count;i++){
      const phase=random()*turn,rate=Wildlife.routePace(id)*(.96+.08*random());
      p.birds.push({id,key:'sky-'+id+'-'+i,phase,lag:i*(.31+.06*random()),
        size:.97+random()*.06,trip:{duration:52,rate,glide:id===6}});
    }
    return p;
  }

  function overhead(day,t,cam,group,pose,birds){
    for(const lane of day.lanes){
      // Retain an actively tracked individual beyond the ordinary cull
      // window. Never recycle its key under a player following by vehicle.
      const held=lane.lock&&lane.lock.key===cam.focusKey&&t>=lane.lock.since;
      if(!held)lane.lock=null;
      const lap=held?lane.lock.lap:Math.floor((t-lane.first)/lane.period+.5);
      if(lap<0)continue;
      const dt=t-lane.first-lap*lane.period;
      const ended=Math.abs(dt)>(lane.high?29:20);
      if(ended&&!held)continue;
      // Choose one world-space path when the flight enters the district.
      // Panning, zooming or walking after this point cannot drag a bird.
      // Replay a recent exposure without re-rolling that passage.
      const slot=lap%4;
      if(lane.paths[slot]?.lap!==lap){
        lane.paths[slot]={lap,path:planCrossing(day,lane.high,lap,cam,group)};
      }
      const p=lane.paths[slot].path;
      if(!p?.member.ready)continue;
      for(const [i,b] of p.birds.entries()){
        if(ended&&b.key!==cam.focusKey)continue;
        if(b.key===cam.focusKey&&!held)lane.lock={lap,key:b.key,since:t};
        const sec=dt-b.lag,q=course(p,sec,i);
        if((q.x-cam.x)**2+(q.z-cam.z)**2>175**2&&cam.focusKey!==b.key)continue;
        // Quadratic interpolation shares the slope at every join. A steady
        // climb must not repeatedly level off at terrain sample boundaries.
        const k=Math.floor(sec),u=sec-k;
        let path=p.path;
        // A vehicle can follow a bird into the next valley. Keep one rolling
        // survey ahead of the locked bird without altering prior exposures.
        if(cam.focusKey===b.key&&k>=path.end-12){
          if(lane.lock.next&&k>=lane.lock.next.start+1)path=lane.lock.next;
          if(k>=path.end-12){
            const start=k-3;
            path=lane.lock.next=clearance(p,day.space,day.place,start,k+31,path.line[start-path.start-1]);
          }
        }
        const {line,start}=path,j=k-start,h=line[j];
        const up=line[j+1]-h,down=h-line[j-1];
        const freq=p.high?.23:.62,lift=p.high?2.6:.57,a=sec*freq+b.phase;
        const y=h+.5*(up*u*u-down*(1-u)*(1-u))+lift*sin(a);
        const dy=down*(1-u)+up*u+freq*lift*cos(a);
        let state;
        if(p.high){
          state=glide(sec+p.phase,false,false,sec*PI/8,q.x,y,q.z,q.dx,q.dz,dy);
          if(Math.abs(sec)<7&&state.action.glide>.5)state.action.stage='盘旋';
        }else{
          const elapsed=sec+24+b.phase*.38;
          b.trip.duration=Math.max(52,elapsed+3);
          const action=Wildlife.stroke(b,b.trip,elapsed/b.trip.duration,
            Wildlife.flightModel(b.id),Math.atan2(dy,hypot(q.dx,q.dz)),0);
          state={x:q.x,y:y+action.bob,z:q.z,dx:q.dx,dz:q.dz,mode:'flight',wing:action.wing,
            action,guest:false,air:1,face:1};
        }
        state.action.bank=q.bank;state.size=b.size;
        state.action.aboveHaze=day.place<2;
        const actor=pose(birds[b.id],t,state,b.key);
        if(actor.visible)group.push(actor);
      }
    }
  }

  function sample(t,high,shared,river){
    // Different orbits and wingbeats prevent synchronous crossings. Tangents
    // drive both the body heading and the climb angle used by AF.
    const w=turn/(river?(high?-28:36):(high?-11.8:13.2)),phase=w*t+(high?1.95:-.42);
    const a=river?phase:phase+.34*sin(phase+.16*t),omega=river?w:w+.34*(w+.16)*cos(phase+.16*t);
    const c=cos(a),s=sin(a),rx=river?15:high?9:8.8,rz=river?16:high?7.7:9.2;
    // The river thermal drifts between laps. Include the moving centre in
    // the heading so neither a telephoto pan nor a repeat shot sees a skid.
    const kite=river&&!high;
    const x=(river?(high?-4:3):high?-5:-10.2)-rx*c+(kite?3.1*sin(.078*t):0);
    const z=(river?(high?-17:-6):high?1:-.55)+rz*s+(kite?2.4*cos(.123*t):0);
    const dx=omega*rx*s+(kite?3.1*.078*cos(.078*t):0);
    const dz=omega*rz*c-(kite?2.4*.123*sin(.123*t):0);
    const swell=t*.25+(high?1.5:0);
    const y=(river?(high?24:17):Shushan.peak+(Shushan.big?18:0)+(high?.95:-3.45))+1.13*s+.66*sin(swell);
    const climb=1.13*omega*c+.165*cos(swell);
    const bird=glide(t,high,shared,a,x,y,z,dx,dz,climb);
    if(kite){
      const gust=.5+.5*cos(t*.63+.82*sin(t*.21));
      bird.action.bank-=.18*gust;
      bird.action.brake=.32*gust;
      bird.action.sweep=.09*(1-gust);
    }
    // The near eagle crosses directly over the lower lookout. Keep the
    // extended primaries in a handheld frame throughout this route.
    if(!river&&!high)bird.size=.886;
    return bird;
  }

  // The original routes are for photographs looking into the valley. Two
  // independent updrafts put a second pair in the sky east of the gallery.
  // Ground-relative heights and room time keep the same flight visible
  // throughout the climb. A change of camera height never displaces a bird.
  function towerPass(t,mast,shared,tower){
    const w=turn/(mast?-11.6:10.7),phase=t*w+(mast?.65:2.63);
    const a=phase+.38*sin(phase+.13*t),omega=w+.38*(w+.13)*cos(phase+.13*t);
    const rx=mast?10:7.8,rz=mast?12:5.8;
    const c=cos(a),s=sin(a);
    const x=tower.x+(mast?51:31)-rx*c,z=tower.z+(mast?7:-9)+rz*s;
    const dx=omega*rx*s,dz=omega*rz*c;
    // Combine a gentle climb on the windward arc with a slower swell.
    const rate=mast?.082:.106,slow=t*rate+(mast?0:2),rise=mast?2.1:1.35;
    const y=(mast?tower.perch+7:tower.top+15)+rise*s+1.68*sin(slow);
    const climb=rise*omega*c+1.68*rate*cos(slow);
    const bird=glide(t+(mast?9:17),mast,shared,a,x,y,z,dx,dz,climb);
    bird.action.aboveHaze=true;
    return bird;
  }

  // A passage bird makes a long, wind-assisted traverse instead of
  // following the tight thermal. Both ends are beyond the forest draw range.
  function passage(t,shared,tower){
    const cycle=Math.floor(t/51),u=t-cycle*51-15;
    if(Math.abs(u)>14.8)return;
    const direction=cycle%2?1:-1;
    const tau=u*.36+cycle;
    const b=glide(t,false,shared,tau,tower.x+31+5*sin(tau),tower.top+32+3*cos(tau),
      tower.z+direction*(u*14+4*sin(u*.42)),1.8*cos(tau),direction*(14+1.68*cos(u*.42)),-1.08*sin(tau));
    b.action.bank=.05*sin(tau)*direction;
    b.action.stage='过境';
    return b;
  }

  // Time, along-shore distance, height above water, offshore drift and
  // their velocities. Cubic Hermite tangents join the hover, plunge and
  // lift without stopping horizontal travel at impact.
  const hunt=[
    [0,-228,43,14,15,-1,0],[10,-43,27,7,13,-2,-1],
    [14,-9,21,1,2.4,-.6,-.6],[15,-7.6,20.5,.6,1,-1,0],
    [16.65,-2,3,.1,5.7,-13,-.35],[17,0,0,0,4.9,0,0],
    [17.43,1.63,.54,.04,4,1.55,.2],[19,10,4,.9,7,3,1],
    [22,39,17,6,12,4,2],[33,225,53,23,15,2,0]
  ];
  // A miss allows a banking turn back across the pool. The lateral
  // offset and its first two derivatives vanish at both ends.
  function huntPath(s,bend){
    const i=hunt.findIndex(k=>k[0]>s),a=hunt[i-1],b=hunt[i],dt=b[0]-a[0],f=(s-a[0])/dt;
    const h=f*f*(3-2*f),g=f*(1-f),dh=6*g/dt;
    const v=k=>a[k]+(b[k]-a[k])*h+dt*g*((1-f)*a[k+3]-f*b[k+3]);
    const d=k=>(b[k]-a[k])*dh+(1-f)*(1-3*f)*a[k+3]+f*(3*f-2)*b[k+3];
    let side=v(3),cross=d(3),roll=0;
    if(bend&&s>18.1&&s<21.1){
      const w=PI/3,u=(s-18.1)*w,k=sin(u),c=cos(u);
      side+=bend*k*k*k;
      cross+=3*w*bend*k*k*c;
      roll=Math.atan(3*w*w*bend*k*(2*c*c-k*k)/9.81);
    }
    return {run:v(1),height:v(2),side,speed:d(1),rise:d(2),cross,roll};
  }
  // Commit to a fish's position at expected contact. Favour a long run
  // out over water. A narrow or obstructed channel can lose a whole pass.
  function strike(school,time,lap){
    if(school.lap===lap)return school.plan;
    school.lap=lap;school.plan=null;
    const {fish,lake}=school;
    const wet=(x,z)=>Shushan.basin(x,z)===lake&&!Shushan.pierAt(x,z)&&Shushan.floor(x,z)<lake.y;
    const phase=school.offset+lap*2.4;
    const f=fish[Math.floor(fish.length*(.5+.499*sin(phase*3.81)))];
    const a=f.a+time*f.w,x=f.cx+cos(a)*f.r,z=f.cz+sin(a)*f.r*f.flat*(f.fz??1);
    if(!wet(x,z))return;
    let best=0;
    for(let i=0;i<10;i++){
      const heading=phase+i*turn/10,c=cos(heading),s=sin(heading);
      if(!wet(x-2*c,z-2*s)||!wet(x+5*c,z+5*s))continue;
      let d=8;
      while(d<32&&wet(x+d*c,z+d*s))d+=4;
      if(d<=best)continue;
      // The first grip follows the swimming fish's actual tangent. Rotate
      // the head forward only once the catch has cleared the surface.
      const fx=-sin(a)*f.w,fz=cos(a)*f.flat*(f.fz??1)*f.w;
      const yaw=Math.atan2(s*fx-c*fz,c*fx+s*fz);
      best=d;school.plan={x,z,c,s,yaw,caught:sin(phase*13.73)<.54,length:f.size};
      if(d>=32)break;
    }
    // Probe only once per missed strike. Keep the original climb where
    // a pier or a narrow inlet blocks the turn.
    const plan=school.plan;
    if(plan&&!plan.caught){
      const side=plan.yaw>0?1:-1;
      for(const bend of [3.65*side,-3.65*side]){
        let clear=true;
        for(let i=0;i<=12;i++){
          const p=huntPath(18.1+i*.25,bend);
          const px=x+p.run*plan.c-p.side*plan.s,pz=z+p.run*plan.s+p.side*plan.c;
          if(!wet(px,pz)||!wet(px-plan.s,pz+plan.c)||!wet(px+plan.s,pz-plan.c)){
            clear=false;break;
          }
        }
        if(clear){plan.bend=bend;break}
      }
    }
    return plan;
  }
  function fishing(t,bay,shared,school){
    const period=school?.period??(bay?41:37),offset=school?.offset??(bay?6:10);
    const clock=t+offset,lap=Math.floor(clock/period),s=clock-lap*period;
    if(s>=33)return;
    const target=school&&strike(school,lap*period+17-offset,lap);
    if(school&&!target)return;
    const path=huntPath(s,target?.bend);
    const dir=lap%2?1:-1,drift=1.6*sin(lap*4.13);
    const cx=target?.x??(bay?24+drift:-27),cz=target?.z??(bay?2:103+drift);
    const surface=school?.lake.y??-.24;
    const ux=target?.c??(bay?0:dir),uz=target?.s??(bay?dir:0);
    const vx=target?-uz:bay?1:0,vz=target?ux:bay?0:1;
    const x=cx+ux*path.run+vx*path.side,z=cz+uz*path.run+vz*path.side;
    const da=ux*path.speed+vx*path.cross,dc=uz*path.speed+vz*path.cross;
    const age=s-17,caught=(target?.caught??lap%3!==1)&&age>=0;
    const p=glide(t,true,shared,s,x,path.height+surface,z,da,dc,path.rise);
    const ramp=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)};
    const tuck=ramp((s-15)/.62)*ramp((16.94-s)/.52);
    const flare=ramp((s-16.56)/.41)*ramp((17.59-s)/.53);
    const beat=turn*(s-17)*2.55+.4;
    const power=ramp((s-12)/1.4)*ramp((15.35-s)/.4)+ramp(age/.24)*ramp((23-s)/2);
    const m=p.action;
    const reach=ramp((s-16.47)/.35)*ramp((17.46-s)/.49);
    m.reach=reach;
    m.bank=.12*cos(s*.32)*(1-flare)-.29*tuck+.115*flare;
    m.sweep=.25*tuck+.29*reach;
    m.pitch=Math.atan2(path.rise,hypot(da,dc))*.93*(1-flare)+.14*flare;
    m.shoulder=.83*power*cos(beat)+flare*.69+.35*reach;
    m.tip=.99*power*cos(beat-.55)+flare*.66+.075*reach;
    m.tuck=tuck;m.brake=flare;m.glide=1-power;m.pull=.4*tuck+power*Math.max(0,-sin(beat));
    m.grip=Math.max(reach,flare,caught?.91:0);m.catchFish=caught;m.impact=age;
    m.hitX=cx;m.hitZ=cz;
    if(target){
      m.talons=true;
      m.leadFoot=target.yaw>0?-1:1;
      m.ankleYaw=-m.leadFoot*PI/2+(target.yaw+m.leadFoot*PI/2)*ramp((age+.31)/.31);
      m.closeGrip=ramp((age+.25)/.25);
      const check=ramp((s-12.2)/.9)*ramp((15.25-s)/.53);
      m.brake+=check*(.58+.08*cos(beat));
      m.bank+=check*.063*sin(s*6+lap);
      m.sweep-=.082*check;
      // Drop the feet to brake, sight down the approach, then fold the
      // legs against the belly before committing to the plunge.
      const aim=ramp((age+3.85)/.62)*ramp((-1.89-age)/.59);
      m.pitch-=.24*aim;
      m.grip=Math.max(m.grip,.75*aim);
      m.foldLeg=-.72*aim;
      if(!caught&&age>=0){
        // Toes reopen after closing on water. Staggered empty kicks
        // trail the body before the legs tuck away for the next patrol.
        const open=ramp((age-.13)/.23),fold=ramp((age-.95)/.49);
        const kick=open*(1-fold);
        m.closeGrip=1-kick;
        m.ankleYaw+=(-m.leadFoot*PI/2-m.ankleYaw)*open;
        m.grip=Math.max(m.grip,(.87+.083*sin(age*17))*(1-fold));
        m.foldLeg=-open*(.53+.26*cos(17*age)+.47*fold);
        m.kick=.081*kick*sin(17*age)*m.leadFoot;
        m.bank+=path.roll;
        m.brake+=.35*Math.abs(path.roll);
        m.sweep+=.19*Math.abs(path.roll);
      }
      if(age>0&&age<1.6){
        const shake=ramp((age-.34)/.26)*ramp((1.6-age)/.65);
        m.bank+=shake*(.121*sin(21*age)+.042*sin(32*age));
        m.sweep+=shake*.071*cos(beat);
      }
      if(age>=0&&age<1.36)p.spray={x:cx,y:surface,z:cz,age,king:true};
      if(caught){
        p.fish=target.length;
        const settle=ramp((age-.33)/1.02);
        m.struggle=Math.exp(-age*1.32);
        m.ankleYaw=target.yaw*(1-settle)+.20*sin(19*age)*m.struggle;
        m.grip+=.068*sin(18*age)*m.struggle-.11*settle;
      }
    }
    m.stage=age>=0?(caught?'携鱼爬升':'拉起'):s>15?'俯冲':s>13?'悬停':'巡水';
    if(target&&!caught&&age>.45)m.stage=age<1.44?'空爪甩水':target.bend&&age<4.1?'回旋巡水':'巡水';
    p.y=path.height+surface+.024*power*sin(beat);p.size=1.1;
    p.wing=m.wing=m.tip>.28?0:m.tip<-.32?2:1;
    return p;
  }

  // A short train of water released by the talons, distinct from the
  // rings at impact. A single lazy batch, sampled analytically for reshoots.
  function runoff(mesh,b,feet){
    const t=b.action.impact;
    let drops=mesh.userData.runoff;
    if(!(t>.14&&t<1.42)){
      if(drops)drops.visible=false;
      return;
    }
    if(!drops){
      drops=mesh.userData.runoff=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1),
        new THREE.MeshBasicMaterial({color:0xd6f4ff,transparent:true,opacity:.84,depthWrite:false}),32);
      drops.frustumCulled=false;
      mesh.add(drops);
    }
    const {dummy,down,inv}=feet.userData;
    down.set(0,-1,0).applyQuaternion(inv.copy(b.rig?.q??mesh.quaternion).invert());
    let count=0;
    for(let i=0;i<32;i++){
      const age=t-.14-.86*(i/32)**1.6,span=.24+.15*sin(i*3.8)**2;
      if(age<=0||age>=span)continue;
      const side=sin(i*2.4),r=(.004+.006*cos(i*4.28)**2)*(1-(age/span)**2);
      dummy.position.set(.058*side,-.207*feet.scale.y,.04*cos(i*2.4))
        .applyQuaternion(feet.quaternion).add(feet.position)
        .addScaledVector(down,age*(.48+4.905*age)/b.length);
      dummy.position.x-=age*(.48+2.8*age+.32*cos(i*3.4));
      dummy.position.z+=age*side*.85;
      dummy.scale.set(r,r*(1.25+3*age),r);
      dummy.rotation.set(.18*side,0,-.51);dummy.updateMatrix();
      drops.setMatrixAt(count++,dummy.matrix);
    }
    drops.count=count;drops.visible=count>0;
    drops.instanceMatrix.needsUpdate=true;
  }
  // The expanded maps reuse the water effects and prey mesh pool. Attach
  // the catch to the feet in the flight rig, including on repeat exposures.
  function grip(mesh,b){
    const {grip,reach,pitch,impact}=b.action;
    let feet=mesh.userData.feet,fish=mesh.userData.prey;
    if(grip<.01){
      if(feet)feet.visible=false;
      if(fish)fish.visible=false;
      if(mesh.userData.runoff)mesh.userData.runoff.visible=false;
      return;
    }
    if(!feet){
      const T=THREE,color=new T.Color();
      feet=mesh.userData.feet=new T.InstancedMesh(new T.CylinderGeometry(1,.72,1,7),
        new T.MeshBasicMaterial(),10);
      feet.userData={dummy:new T.Object3D(),down:new T.Vector3(),inv:new T.Quaternion(),
        up:new T.Vector3(0,1,0),along:new T.Vector3(),across:new T.Vector3()};
      const tint=[0xafa68e,0x998c6b,0x242522,0x998c6b,0x242522];
      for(let i=0;i<10;i++)feet.setColorAt(i,color.set(tint[i%5]));
      feet.frustumCulled=false;
      mesh.add(feet);
    }
    feet.visible=true;feet.scale.y=grip;
    feet.position.set(-.325,-.128,0);
    feet.rotation.z=reach*(1.01-Math.min(0,pitch)*.68)+b.action.foldLeg;
    const {dummy,down,up,inv,along,across}=feet.userData;
    const yaw=b.action.ankleYaw;
    if(b.fish){
      if(!fish){fish=mesh.userData.prey=Fishing.catchMesh();mesh.add(fish)}
      fish.visible=true;fish.scale.setScalar(b.fish/b.length);
      fish.position.set(0,-.213*grip,0).applyQuaternion(feet.quaternion).add(feet.position);
      fish.rotation.set(.31*sin(25*impact)*b.action.struggle,yaw,-.11+.18*sin(15*impact)*b.action.struggle);
      fish.userData.flex(impact,.17+1.36*b.action.struggle);
      inv.copy(feet.quaternion).invert().multiply(fish.quaternion);
    }else{
      if(fish)fish.visible=false;
      inv.setFromAxisAngle(up,yaw);
    }
    // One foot slides ahead of the other as the fish turns. Each shank
    // runs from a fixed hip to its own grasp, including on a missed pass.
    // Compute contacts in metres on the fish, then transform them into
    // the rotating and extending leg frame. Plate width plays no role.
    const size=(b.fish??0)/b.length;
    along.set(b.fish?.18*size:.042,0,0).applyQuaternion(inv).multiplyScalar(b.action.leadFoot);
    across.set(0,0,b.fish?.095*size:.035+.024*(1-b.action.closeGrip)).applyQuaternion(inv);
    if(b.fish){along.y/=grip;across.y/=grip}
    let index=0;
    function bone(x,y,z,u,v,w,r){
      down.set(u-x,v-y,w-z);
      dummy.scale.set(r,down.length(),r);
      dummy.quaternion.setFromUnitVectors(up,down.normalize());
      dummy.position.set((x+u)*.5,(y+v)*.5,(z+w)*.5);
      dummy.updateMatrix();feet.setMatrixAt(index++,dummy.matrix);
    }
    for(const side of [-1,1]){
      const kick=side*(b.action.kick||0);
      const x=side*along.x+kick,y=side*along.y-.213+Math.abs(kick)*.24,z=side*along.z;
      const pad=b.fish?.081*size:.027;
      bone(0,0,.042*side,x,y+pad,z,.018);
      for(const toe of [-1,1]){
        const u=x+toe*across.x,v=y+toe*across.y,w=z+toe*across.z;
        bone(x,y+pad,z,u,v+.008,w,.01);
        bone(u,v+.008,w,u-.24*toe*across.x,v-.83*pad,w-.24*toe*across.z,.006);
      }
    }
    feet.instanceMatrix.needsUpdate=true;
    runoff(mesh,b,feet);
  }
  // A single small mesh closes the last metre to the moving bill. No
  // ambient insect system or independent frame clock in the bird camera.
  function gnat(mesh,b){
    let prey=mesh.userData.prey;
    if(!prey){
      const T=THREE,g=new T.BufferGeometry();
      // A tapered body and a pair of beating, silver-edged wings.
      g.setAttribute('position',new T.Float32BufferAttribute([
        1,0,0,-.7,.38,0,-1,-.3,0, 1,0,0,-.8,0,.3,-.8,0,-.3,
        .21,0,0,-.42,0,0,-.71,0,1.38, .21,0,0,-.42,0,0,-.71,0,-1.38
      ],3));
      const color=new T.Color(),colors=[];
      for(let i=0;i<12;i++)colors.push(...color.set(i===8||i===11?0xd4ddc4:0x30271a).toArray());
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      prey=mesh.userData.prey=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
      mesh.add(prey);
    }
    const {cx,cy}=b.rig.bill,u=b.action.gnat,d=Math.max(u,0)/b.length;
    const wing=prey.geometry.attributes.position,beat=.95*sin(u*128);
    wing.setY(8,beat);wing.setY(11,beat);wing.needsUpdate=true;
    prey.visible=true;
    prey.position.set(cx+d*(b.id===222?5.6:3.2),cy+d*.28*sin(u*42),d*.44*sin(u*31));
    prey.scale.setScalar(Math.min(.014/b.length,.061)*Math.min(1,(.29-u)*21,(u+.033)*37));
    prey.rotation.y=.54*sin(29*u);
  }
  function glide(t,high,shared,a,x,y,z,dx,dz,climb){
    const c=cos(a),s=sin(a);
    // A short bout of flapping between long glides, with the wingtips lagging
    // the shoulders.
    const lift=cos(t*(high?.93:.78)+(high?2.1:.24));
    const u=Math.min(1,Math.max(0,(lift-.27)/.57)),flap=u*u*(3-2*u);
    const beat=t*turn*(high?2.52:2.20)+.25*sin(2*a);
    const shoulder=flap*cos(beat),tip=flap*cos(beat-.48);
    const reach=.42*shoulder+.58*tip;
    const wing=reach>.24?0:reach<-.35?2:1;
    const bank=(high?1:-1)*Math.min(.62,.075+.008*hypot(dx,dz)**2+.036*s),bob=-.017*flap*cos(beat-.35);
    const pitch=.56*Math.atan2(climb,hypot(dx,dz))+.028*shoulder;
    const action={wing,stroke:Math.abs(reach),pull:Math.max(0,-sin(beat))*flap,
      shoulder,tip,bank,pitch,bob,enter:1,leave:1,glide:1-flap,
      stage:flap>.38?'振翅':Math.abs(c)<.35?'盘旋':'滑翔'};
    return {x,y:y+bob,z,dx,dz,mode:'flight',air:1,wing,action,shared,guest:false,
      face:1,flip:false,size:1.14};
  }

  function append(group,t,cam,pose,birds){
    if(crossings?.place===cam.place&&Wildlife.roomTime==null)overhead(crossings,t,cam,group,pose,birds);
    const river=cam.place===7;
    if(!routes.length||(!river&&cam.place!==4))return;
    const ridge=river||hypot(cam.x+48,cam.z)<=24;
    const tower=river?null:Shushan.tower;
    const nearTower=tower&&hypot(cam.x-tower.x,cam.z-tower.z)<=34;
    const expanded=!river&&Shushan.big;
    const bay=!river&&!expanded&&hypot(cam.x-24,cam.z-2)<43;
    const lake=!river&&!expanded&&hypot(cam.x+27,cam.z-103)<48;
    let school;
    if(expanded)for(const s of schools){
      if((cam.x-s.x)**2+(cam.z-s.z)**2<60**2){school=s;break}
    }
    if(!ridge&&!nearTower&&!bay&&!lake&&!school)return;
    const clock=Wildlife.roomTime,now=clock??t,shared=clock!=null;
    for(let i=0;i<routes.length;i++){
      const {ready,id,key}=routes[i];
      if(!ready)continue;
      if(!river&&id===160){
        if(bay||lake||school){
          const dive=fishing(now,bay,shared,school);
          if(dive){
            if(dive.action.impact>=0&&dive.action.impact<2.6)group.wake=dive.action;
            const b=pose(birds[id],t,dive,'hunt-'+id);
            if(b.visible)group.push(b);
          }
        }
        continue;
      }
      if(expanded&&birds[id].tier>=2&&nearTower){
        const crossing=passage(now,shared,tower);
        if(crossing){
          const b=pose(birds[id],t,crossing,'pass-'+id);
          if(b.visible)group.push(b);
        }
        continue;
      }
      if(nearTower&&i===1){
        const crossing=passage(now,shared,tower);
        if(crossing){
          const b=pose(birds[id],t,crossing,'pass-'+id);
          if(b.visible)group.push(b);
        }
      }
      if(ridge){
        const b=pose(birds[id],t,sample(now,i===1,shared,river),key);
        if(b.visible)group.push(b);
      }
      if(nearTower){
        const b=pose(birds[id],t,towerPass(now,i===0,shared,tower),'tower-'+key);
        if(b.visible)group.push(b);
      }
    }
  }
  return {visit,append,ids:()=>routes.map(b=>b.id).concat(crossings?.visitors??[]),grip,gnat};
})();
