// Two thermals over the eastern slope of Shushan. Flight keys are deliberately
// separate from the same species resting in the random encounter system.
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
    if(!routes.length||(!river&&(cam.place!==4||hypot(cam.x+48,cam.z)>24)))return;
    const clock=Wildlife.roomTime;
    for(let i=0;i<routes.length;i++){
      const {ready,id,key}=routes[i];
      if(!ready)continue;
      const b=pose(birds[id],t,sample(clock??t,i===1,clock!=null,river),key);
      if(b.visible)group.push(b);
    }
  }
  return {visit,append,ids:()=>routes.map(b=>b.id)};
})();
