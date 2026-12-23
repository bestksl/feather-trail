// Flight keys identify individuals, while album species and shared textures
// stay the same across the lower ridge, tower and random encounters.
const Soaring=(()=>{
  const {sin,cos,PI,hypot}=Math,turn=2*PI;
  const seasonal=[175,166,162,170]; // spring and autumn passage, summer, winter
  let routes=[];

  function visit(place,season,preload){
    routes=[];
    if(place!==4&&place!==7)return;
    // World.trim also protects these IDs while their masks are still loading.
    // Never let a previous visit's late completion enable the new scene.
    const load=async keys=>{
      try{await preload(keys,'low');return true}catch{return false}
    };
    // At the expanded summit, draw once per outing. Never stack two
    // scarce raptors, or repeat one on three simultaneous flight paths.
    let pair=[164,seasonal[season]??166];
    if(place===4&&Shushan.big){
      pair=[166,[175,168,163,169][season]??169];
      if(Math.random()<.06)pair[0]=season>=2&&Math.random()<.5?seasonal[season]:164;
    }
    routes=(place===7?[174,160]:[...pair,160]).map(id=>({id,key:'soar-'+id,ready:false}));
    return Promise.all(routes.map(async bird=>{
      bird.ready=await load([bird.id]);
    }));
  }

  function sample(t,high,shared,river){
    // Different orbits and wingbeats prevent synchronous crossings. Tangents
    // drive both the body heading and the climb angle used by AF.
    const w=turn/(river?(high?-28:36):(high?-11.8:13.2)),phase=w*t+(high?1.95:-.42);
    const a=river?phase:phase+.34*sin(phase+.16*t),omega=river?w:w+.34*(w+.16)*cos(phase+.16*t);
    const c=cos(a),s=sin(a),rx=river?15:high?9:8.8,rz=river?16:high?7.7:9.2;
    const x=(river?(high?-4:3):high?-5:-10.2)-rx*c,z=(river?(high?-17:-6):high?1:-.55)+rz*s;
    const dx=omega*rx*s,dz=omega*rz*c;
    const swell=t*.25+(high?1.5:0);
    const y=(river?(high?24:17):Shushan.peak+(Shushan.big?18:0)+(high?.95:-3.45))+1.13*s+.66*sin(swell);
    const climb=1.13*omega*c+.165*cos(swell);
    const bird=glide(t,high,shared,a,x,y,z,dx,dz,climb);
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
  function fishing(t,bay,shared,expanded=false){
    const period=bay?41:37,clock=t+(bay?6:10),lap=Math.floor(clock/period),s=clock-lap*period;
    if(s>=33)return;
    const i=hunt.findIndex(k=>k[0]>s),a=hunt[i-1],b=hunt[i],dt=b[0]-a[0],f=(s-a[0])/dt;
    const h=f*f*(3-2*f),g=f*(1-f),dh=6*g/dt;
    const v=k=>a[k]+(b[k]-a[k])*h+dt*g*((1-f)*a[k+3]-f*b[k+3]);
    const d=k=>(b[k]-a[k])*dh+(1-f)*(1-3*f)*a[k+3]+f*(3*f-2)*b[k+3];
    const dir=lap%2?1:-1,along=v(1)*dir,across=v(3)+1.6*sin(lap*4.13),da=d(1)*dir,dc=d(3);
    const cx=expanded?(bay?755:-395):(bay?24:-27),cz=expanded?(bay?8:675):(bay?2:103);
    const surface=expanded?(bay?13:15):-.24;
    const x=cx+(bay?across:along),z=cz+(bay?along:across);
    const age=s-17,caught=lap%3!==1&&age>=0;
    const p=glide(t,true,shared,s,x,v(2)+surface,z,bay?dc:da,bay?da:dc,d(2));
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
    m.pitch=Math.atan2(d(2),hypot(da,dc))*.93*(1-flare)+.14*flare;
    m.shoulder=.83*power*cos(beat)+flare*.69+.35*reach;
    m.tip=.99*power*cos(beat-.55)+flare*.66+.075*reach;
    m.tuck=tuck;m.brake=flare;m.glide=1-power;m.pull=.4*tuck+power*Math.max(0,-sin(beat));
    m.grip=Math.max(reach,flare,caught?.91:0);m.catchFish=caught;m.impact=age;
    m.hitX=cx+(bay?1.6*sin(lap*4.13):0);m.hitZ=cz+(bay?0:1.6*sin(lap*4.13));
    m.stage=age>=0?(caught?'携鱼爬升':'拉起'):s>15?'俯冲':s>13?'悬停':'巡水';
    p.y=v(2)+surface+.024*power*sin(beat);p.size=1.1;
    p.wing=m.wing=m.tip>.28?0:m.tip<-.32?2:1;
    return p;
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
    const river=cam.place===7;
    if(!routes.length||(!river&&cam.place!==4))return;
    const ridge=river||hypot(cam.x+48,cam.z)<=24;
    const tower=river?null:Shushan.tower;
    const nearTower=tower&&hypot(cam.x-tower.x,cam.z-tower.z)<=34;
    const expanded=!river&&Shushan.big;
    const bay=!river&&(expanded?hypot(cam.x-755,cam.z-8):hypot(cam.x-24,cam.z-2))<43;
    const lake=!river&&(expanded?hypot(cam.x+395,cam.z-675):hypot(cam.x+27,cam.z-103))<48;
    if(!ridge&&!nearTower&&!bay&&!lake)return;
    const clock=Wildlife.roomTime,now=clock??t,shared=clock!=null;
    for(let i=0;i<routes.length;i++){
      const {ready,id,key}=routes[i];
      if(!ready)continue;
      if(!river&&id===160){
        if(bay||lake){
          const dive=fishing(now,bay,shared,expanded);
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
  return {visit,append,ids:()=>routes.map(b=>b.id)};
})();
