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
    routes=(place===7?[174,160]:[164,seasonal[season]??166]).map(id=>({id,key:'soar-'+id,ready:false}));
    return Promise.all(routes.map(async bird=>{
      bird.ready=await load([bird.id]);
    }));
  }

  function sample(t,high,shared,river){
    // Different orbits and wingbeats prevent synchronous crossings. Tangents
    // drive both the body heading and the climb angle used by AF.
    const omega=turn/(high?-28:36),a=t*omega+(high?1.95:-.42);
    const c=cos(a),s=sin(a),rx=river?15:high?9:8.8,rz=river?16:high?7.7:9.2;
    const x=(river?(high?-4:3):high?-5:-10.2)-rx*c,z=(river?(high?-17:-6):high?1:-.55)+rz*s;
    const dx=omega*rx*s,dz=omega*rz*c;
    const swell=t*.25+(high?1.5:0);
    const y=(river?(high?24:17):Shushan.peak+(high?.95:-3.45))+1.13*s+.66*sin(swell);
    const climb=1.13*omega*c+.165*cos(swell);
    return glide(t,high,shared,a,x,y,z,dx,dz,climb);
  }

  // The original routes are for photographs looking into the valley. Two
  // independent updrafts put a second pair in the sky east of the gallery.
  // Ground-relative heights and room time keep the same flight visible
  // throughout the climb. A change of camera height never displaces a bird.
  function towerPass(t,mast,shared,tower){
    const omega=turn/(mast?-44:32),a=t*omega+(mast?.65:2.63);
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
    const bank=(high?1:-1)*(.115+.074*s),bob=-.017*flap*cos(beat-.35);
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
    if(!ridge&&!nearTower)return;
    const clock=Wildlife.roomTime,now=clock??t,shared=clock!=null;
    for(let i=0;i<routes.length;i++){
      const {ready,id,key}=routes[i];
      if(!ready)continue;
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
