// The remote owns the lens, not the photographer's walking position.
// Keep a single simulation, projection, depth test and shutter for both views.
const BioCam=(()=>{
  const {hypot,cos,sin,abs,min,max,atan2}=Math;
  const by=id=>document.getElementById(id);
  const hud=by('bioHud'),readout=by('bioReadout'),approach=by('bioFind');
  const feed=by('bioFeed'),focus=by('bioFocus'),factor=by('bioFactor'),presets=feed.querySelectorAll('[data-power]');
  const tape=by('bioTape'),course=by('bioCourse'),height=by('bioHeight'),range=by('bioRange'),velocity=by('bioSpeed'),tilt=by('bioTilt');
  const gimbal=by('bioGimbal'),vertical=-Math.PI/2;
  const pack=by('bioPack'),charge=by('bioCharge'),card=by('bioCard');
  const label={bird:'仿生鸟无人机',duck:'仿生鸭船'};
  const control={bird:'起飞',duck:'放船'};
  const damping=(dt,k)=>1-Math.exp(-dt*k);
  const heightKeys=new Set();
  let model,origin,altPointer=null,altPress=0,altTime=0;
  function help(kind){
    const how=touchDisplay.matches?'左摇杆移动，滑动画面转向':'WASD 移动，拖动画面转向';
    return kind==='bird'?how+'。'+(touchDisplay.matches?'按住升降键':'按 E 上升、C 下降')+'，松手悬停。点「图传」变焦拍照。':
      how+'。点「靠近水鸟」缓慢跟近，手动操作随时接管。点「图传」贴水拍照。';
  }
  function cards(){
    return Object.keys(label).map(id=>'<button data-car="'+id+'" aria-pressed="false"><img alt=""><div><b>'+
      label[id]+'</b><span>'+(id==='bird'?'空中摄影':'水面摄影')+'</span></div></button>').join('');
  }
  function bounds(){
    switch(cam.place){
      case 4:case 5:return {x0:Shushan.westBound(),x1:Shushan.bank(cam.z),z0:Shushan.north??-Shushan.limit,z1:Shushan.limit};
      case 6:return {x0:-1200,x1:1200,z0:Laoshan.worldZ(-1220),z1:650};
      case 7:return Heng.bounds;
      case 8:{
        const b=Beiyan.plan.bounds;
        return {x0:min(cam.x-80,b.x0),x1:max(cam.x+80,b.x1),z0:min(cam.z-80,b.z0),z1:max(cam.z+80,b.z1)};
      }
      default:return Trail.parks[cam.place].bounds;
    }
  }
  function openLake(x,z){
    return cam.place===8&&!Beiyan.board(x,z)&&Beiyan.waterDist(x,z)===0;
  }
  function ground(x,z){
    // The walking elevation at Beiyan continues over open water. Boat
    // clearance also excludes a wide margin near docks, unlike a camera ray.
    if(openLake(x,z))return 0;
    return max(World.footing(x,z),BioWater.level(x,z)??-Infinity);
  }
  // Reuse the walking collision bins instead of raycasting every tree.
  function safeHeight(x,z,base){
    let result=base+1.1;
    // Obstacles are already indexed with .65 m of padding. The extended
    // wingtips sweep a .98 m radius, including when turning on the spot.
    const span=1.04,pad=span-.65;
    ParkRoute.someInBox(x-pad,z-pad,x+pad,z+pad,o=>{
      if((o.x-x)**2+(o.z-z)**2<(o.r+span)**2){
        const top=o.top??(World.footing(o.x,o.z)+(o.bayRail?1.15:o.r>=1?5.5:o.r<.37?4.1:2.15));
        result=max(result,top+.65);
      }
      return false;
    });
    return result;
  }
  function clearInput(){
    heightKeys.clear();altPointer=null;altPress=0;
    if(cam.bio){
      Object.assign(cam.bio,{vx:0,vz:0,speed:0,turn:0,target:null,follow:null});
      cam.velocityX=cam.velocityZ=0;approach.textContent='靠近水鸟';
    }
  }
  function start(kind){
    if(!ready||!Object.hasOwn(label,kind)||LiveRoom.self||BirdRace.running||cam.aboard||cam.ride||cam.bio)return;
    const bird=kind==='bird';
    const pos=bird?{x:cam.x,z:cam.z,y:ground(cam.x,cam.z),yaw:cam.yaw}:BioWater.launch(cam.x,cam.z,cam.yaw);
    if(!pos||!Number.isFinite(pos.x+pos.y+pos.z+pos.yaw)){
      by('driveGuide').textContent='这里没有可下水的开阔水面。去湖畔或湿地试试。';return;
    }
    const home={};
    for(const f of ['x','y','z','yaw','pitch','stance','crouched','flushRadius','focusThird','swayFactor','tint'])home[f]=cam[f];
    if(cam.jumpTime)home.y=World.footing(cam.x,cam.z)+1.62-.62*home.stance;
    const size=bounds(),alt=bird?max(9,safeHeight(pos.x,pos.z,pos.y)-pos.y):.245;
    model=BioModel.create(kind);
    World.field.scene.add(model);
    origin=home;
    dialog.close();
    releaseAll();FieldMap.close();Waypoint.clear();dismissReceipt();CallTrail.clear();
    if(FieldInsects.searching)FieldInsects.search(false);
    if(cam.heatKit)KitSwap.heat(false);
    // The onboard camera uses its own zoom and burst rate, even if the
    // photographer left a prime lens or a reflex sight on the handheld body.
    const bio={kind,launched:clock,savedTele:tele,
      optic:{id:'onboard',near:World.wide,far:World.wide*12,weight:0,f:2.8,endF:2.8,factor:4},
      drive:{af:1,motor:1,fps:6,interval:1000/6},
      y:pos.y+alt,base:pos.y,bounds:size,height:alt,ceiling:cam.place<2?18:cam.place<4?38:100,
      vx:0,vz:0,speed:0,turn:0,target:null,follow:null,yaw:pos.yaw,lastHint:-10};
    tele=World.wide;
    Object.assign(cam,{bio,focusThird:0,swayFactor:.15,tint:[1,1,1],x:pos.x,z:pos.z,y:bio.y,yaw:pos.yaw,pitch:bird?-.26:-.03,
      velocityX:0,velocityZ:0,sway:0,bob:0,jumpTime:0,crouched:false,stance:0,blocked:false,steep:false,flushRadius:bird?4.5:1.3});
    syncStance();PanGyro.reset();clearInput();
    camera.dataset.remote=kind;
    camera.classList.add('bioActive');hud.hidden=false;
    by('bioName').textContent=bird?'空中图传':'小鸭视角';
    gripState(false);lens();
    hud.classList.toggle('flying',bird);approach.hidden=bird;
    by('stick').setAttribute('aria-label',label[kind]+'移动摇杆');
    pose(0);World.project();focusScene();
    toast(bird?'已起飞 · 点图传开镜':'小鸭已下水 · 可靠近水鸟',2100);
  }
  function recall(silent=false){
    if(!cam.bio)return;
    releaseAll();
    model.removeFromParent();BioModel.dispose(model);model=null;
    tele=cam.bio.savedTele;
    Object.assign(cam,origin,{bio:null,velocityX:0,velocityZ:0,bob:0,sway:0,blocked:false,steep:false});
    origin=null;hud.hidden=true;camera.classList.remove('bioActive');
    delete camera.dataset.remote;
    gripState(false);lens();
    syncStance();PanGyro.reset();World.project();CallTrail.clear();
    if(!silent){focusScene();toast('已收回设备，回到出发点',1400)}
  }
  function cancel(){
    if(cam.bio)cam.bio.tiltMove=null;
    if(cam.bio?.follow!=null){cam.bio.target=cam.bio.follow=null;approach.textContent='靠近水鸟'}
  }
  function waterBird(b){
    return !b.flight&&b.water&&!b.water.wading&&Wildlife.duck(b.id);
  }
  function find(){
    const d=cam.bio;
    if(!d||d.kind!=='duck'||hold||travel||dialog.open)return;
    if(d.follow!=null){cancel();return}
    let best=Infinity;
    for(const b of group){
      if(!waterBird(b))continue;
      const dist=hypot(b.x-cam.x,b.z-cam.z);
      if(dist<best&&dist<150){best=dist;d.target=b.key}
    }
    if(d.target==null){toast('附近还没看到游禽，沿水岸找找看');return}
    d.follow=d.target;approach.textContent='停止靠近';
  }
  function hint(d,msg){
    if(!hold&&clock>d.lastHint+3){toast(msg,1600);d.lastHint=clock}
  }
  // The follow camera is above and behind the actual lens. Intersect its
  // ray with the bird plane before lifting, especially for near waterbirds.
  const probe=new THREE.Vector3();
  function point(x,y,b){
    if(!b||!(b.depth>0))return World.point(x,y);
    const size=b.depth/World.scale();
    probe.set((x-cam.w/2)*size,(cam.h/2-y)*size,-b.depth).applyMatrix4(World.field.camera.matrixWorld);
    const dx=probe.x-cam.x,dz=probe.z-cam.z;
    return [atan2(dx,-dz),atan2(probe.y-cam.y,hypot(dx,dz))];
  }
  function aim(x,y,b){
    const d=cam.bio;
    // Start wide for navigation. When entering from a picked bird, give
    // it room in the frame. Never override a user-selected magnification.
    if(!d.manualZoom){
      const small=b&&d.kind==='bird'&&max(b.sw,b.sh)<cam.h*.03;
      tele=World.wide*(small?12:b||d.follow!=null?6:1);
    }
    zoom();
    instruments(d);
    if(d.follow!=null){
      if((!b||b.key===d.follow)&&hypot(x-cam.w/2,y-cam.h/2)<18)return [cam.yaw,cam.pitch];
      cancel();
    }
    return point(x,y,b);
  }
  function steer(d,dt,aiming){
    const b=group.find(b=>b.key===d.follow&&waterBird(b));
    if(!b){cancel();hint(d,'水鸟已离开，鸭船停在原地');return 0}
    const dx=b.x-cam.x,dz=b.z-cam.z,dist=hypot(dx,dz);
    if(d.target!=null&&(aiming||dist<=6.1)){
      d.target=null;approach.textContent='停止跟拍';
      hint(d,'已停船 · 点图传跟拍');
    }
    if(travel)return 0;
    const [yaw,pitch]=b.visible?point(b.cx+(b.eye[0]-.5)*b.sw*.44,b.cy+(b.eye[1]-.5)*b.sh*.44,b):
      [atan2(dx,-dz),atan2(b.water.line+.11-cam.y,dist)];
    const angle=World.angle(yaw-cam.yaw),k=damping(dt,16);
    cam.yaw+=clamp(angle*k,-1.75*dt,1.75*dt);
    cam.pitch+=(pitch-cam.pitch)*k;
    if(abs(angle)>.17||d.target==null)return 0;
    return min(1,(dist-5.45)*.26);
  }
  // Tilt only the stabilized camera. A second tap returns to the exact
  // framing angle. Manual panning interrupts the servo at its current pose.
  gimbal.onclick=e=>{
    const d=cam.bio;
    if(d?.kind!=='bird'||!hold||travel)return;
    if(e.detail)focusScene();
    const back=(d.tiltMove?.to??cam.pitch)<vertical+.01;
    if(!back)d.previousPitch=cam.pitch;
    d.tiltMove={from:cam.pitch,to:back?d.previousPitch??-.26:vertical,t:0};
    clearFocus();
  };
  function leave(pitch){
    const d=cam.bio;
    d.tiltMove=null;
    if(d.kind==='bird'&&pitch<-.94)return d.previousPitch>=-.94?d.previousPitch:-.26;
    return pitch;
  }
  function step(side,forward,dt,aiming){
    const d=cam.bio,air=d.kind==='bird';
    if((side||forward)&&!air)cancel();
    if(d.tiltMove&&hold&&!travel){
      const move=d.tiltMove;
      const t=move.t=reduced.matches?1:min(1,move.t+dt/.44);
      cam.pitch=move.from+(move.to-move.from)*t*t*(3-2*t);
      if(t===1)d.tiltMove=null;
      else panDistance+=80;
    }
    if(d.follow!=null)forward=steer(d,dt,aiming);
    const norm=max(1,hypot(side,forward)),u=ParkRoute.units(cam.place);
    const pace=(air?12:3.25)*(aiming||keys.has('slow') ? .23 : 1)*u/norm;
    const sx=sin(cam.yaw),cz=cos(cam.yaw);
    const k=damping(dt,air?6.5:5.2);
    d.vx+=((forward*sx+side*cz)*pace-d.vx)*k;
    d.vz+=((side*sx-forward*cz)*pace-d.vz)*k;
    if(hypot(d.vx,d.vz)<.012)d.vx=d.vz=0;
    const climb=clamp(altPress+Number(heightKeys.has('e'))-Number(heightKeys.has('c')),-1,1);
    if(air)d.height=clamp(d.height+climb*dt*(aiming?2:6),1.3,d.ceiling);
    const oldX=cam.x,oldZ=cam.z;
    const count=max(1,Math.ceil(dt*hypot(d.vx,d.vz)/(air ? .39 : .12)));
    const {x0,x1,z0,z1}=d.bounds;
    let floor=d.base,limit=d.minimum,blocked=false;
    for(let i=0;i<count;i++){
      const x=cam.x+dt*d.vx/count,z=cam.z+dt*d.vz/count;
      if(air){
        if(x===cam.x&&z===cam.z&&limit!=null)break;
        if(x<x0||x>x1||z<z0||z>z1){blocked=true;break}
        const base=ground(x,z);
        limit=safeHeight(x,z,base);
        if(!Number.isFinite(limit)||limit>d.y+.15){blocked=true;break}
        floor=base;
      }else if(x!==cam.x||z!==cam.z){
        const y=BioWater.level(x,z);
        if(y==null||abs(y-floor)>.08||group.some(b=>waterBird(b)&&
            (x-b.x)**2+(z-b.z)**2<.85**2&&(x-b.x)**2+(z-b.z)**2<(cam.x-b.x)**2+(cam.z-b.z)**2)){blocked=true;break}
        floor=y;
      }
      cam.x=x;cam.z=z;
    }
    if(blocked){
      d.vx=d.vz=0;cancel();
      hint(d,air?'前方有障碍或已到边界，升高或转向':'前方是岸边或障碍，请换个方向');
    }
    d.base=floor;
    if(air){
      if(blocked)limit=safeHeight(cam.x,cam.z,floor);
      d.minimum=limit;
      d.y=max(limit,d.y+clamp(floor+d.height-d.y,-dt*7,dt*7));
      if(d.y===limit)d.height=max(d.height,limit-floor);
      cam.y=d.y;
    }else{
      d.y=floor+.245;
      cam.y=d.y+(reduced.matches?0:.006*sin(clock*2.6));
    }
    d.speed=hypot(d.vx,d.vz)/u;
    cam.velocityX=d.vx;cam.velocityZ=d.vz;
    pose(dt);
    return hypot(cam.x-oldX,cam.z-oldZ)/u;
  }
  function pose(dt){
    const d=cam.bio,air=d.kind==='bird';
    const angle=World.angle(cam.yaw-d.yaw);
    d.yaw+=angle*damping(dt,8);
    d.turn=clamp(angle*1.4,-1,1);
    model.position.set(cam.x,air?d.y:d.base,cam.z);
    model.rotation.set(0,-d.yaw,air?-d.turn*.19:0,'YXZ');
    BioModel.update(model,clock-d.launched,d.speed,d.turn,reduced.matches);
    const text=air?'离地 '+(d.y-d.base).toFixed(1)+' m':d.speed<.08?'鸭船 · 停泊':'鸭船 '+(d.speed*3.6).toFixed(1)+' km/h';
    if(text!==d.text){readout.textContent=text;d.text=text}
    if(hold)instruments(d);
  }
  // Only the heading tape moves continuously. Keep the other readouts
  // legible and avoid invalidating text layout at the simulation rate.
  function instruments(d){
    if(d.charge!==CameraPower.left){
      d.charge=CameraPower.left;
      const pct=Math.ceil(100*d.charge/CameraPower.capacity);
      setLine(charge,pct+'%');
      const remaining=CameraPower.summary().card;
      setLine(card,remaining+' 张');
      pack.setAttribute('aria-label','电池剩余 '+pct+'%，可存 '+remaining+' 张');
      pack.style.setProperty('--charge',pct+'%');
      pack.classList.toggle('low',pct<=15);
    }
    if(d.kind!=='bird')return;
    const down=(d.tiltMove?.to??cam.pitch)<vertical+.01;
    if(d.down!==down){
      d.down=down;
      gimbal.setAttribute('aria-pressed',String(down));
      setLine(gimbal.lastElementChild,down?'复位':'俯拍');
    }
    const degrees=(Math.round(cam.yaw*180/Math.PI)+360)%360;
    if(d.degrees!==degrees){
      d.degrees=degrees;
      tape.style.transform='translateX('+(-degrees%15*3)+'px)';
      setLine(course,directions[Math.round(degrees/45)%8]+' '+String(degrees).padStart(3,'0')+'°');
    }
    if(clock<d.nextReadout)return;
    d.nextReadout=clock+.1;
    setLine(height,(d.y-d.base).toFixed(1));
    setLine(range,(hypot(cam.x-origin.x,cam.z-origin.z)/ParkRoute.units(cam.place)).toFixed(0));
    setLine(velocity,d.speed.toFixed(1));
    setLine(tilt,Math.round(cam.pitch*180/Math.PI)+'°');
  }
  function zoom(){
    const ratio=tele/World.wide;
    let preset=false;
    for(const b of presets){
      const active=Number(b.dataset.power)===ratio;
      if(active)preset=true;
      if(b.getAttribute('aria-pressed')!==String(active))b.setAttribute('aria-pressed',String(active));
    }
    if(factor.hidden!==preset)factor.hidden=preset;
    if(!preset)setLine(factor,ratio.toFixed(1)+'×');
  }
  function focusStatus(text,locked){
    if(focus.hidden===!!text)focus.hidden=!text;
    if(!text)return;
    focus.classList.toggle('locked',locked);
    setLine(focus,text);
  }
  for(const b of presets)b.onclick=e=>{
    if(!cam.bio||!hold)return;
    if(e.detail)focusScene();
    cam.bio.manualZoom=true;
    setZoom(World.wide*Number(b.dataset.power));
  };
  // A single chase camera slides into the onboard lens during the lift.
  // At the shutter the model is hidden and camera.position equals the AF origin.
  function chase(view){
    const d=cam.bio,air=d.kind==='bird';
    const k=cam.onboardShot?0:max(0,1-raised*2.5);
    // Keep both wings in frame on portrait screens, including the narrow
    // space left by split view. Hide the model before entering its hull.
    const aspect=cam.w/cam.h;
    model.visible=k>(air?min(.88,.74/aspect):.38)&&cam.pitch>-.98;
    if(!k)return;
    const reach=(air?max(2.32,1.64/aspect):1.28)*k;
    const dz=cos(cam.pitch)*reach;
    const x=cam.x-sin(cam.yaw)*dz,z=cam.z+cos(cam.yaw)*dz;
    const y=cam.y-reach*sin(cam.pitch)+(air?.65:.19)*k;
    if(y<d.base+.15||(y<World.footing(x,z)+.1&&!openLake(x,z))){
      model.visible=false;return;
    }
    view.position.set(x,y,z);
  }
  function altitude(e){
    if(!cam.bio||cam.bio.kind!=='bird'||e.button!==0||altPointer!=null)return;
    e.preventDefault();altPointer=e.pointerId;altTime=performance.now();
    altPress=Number(e.currentTarget.dataset.height??e.currentTarget.dataset.lift);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function release(e){
    if(altPointer!==e.pointerId)return;
    if(cam.bio&&e.type==='pointerup'&&performance.now()-altTime<115)
      cam.bio.height=clamp(cam.bio.height+altPress*.75,1.3,cam.bio.ceiling);
    altPointer=null;altPress=0;
  }
  for(const b of document.querySelectorAll('#bioHud [data-height],#bioFeed [data-lift]')){
    b.onpointerdown=altitude;b.onpointerup=b.onpointercancel=b.onlostpointercapture=release;
    b.onclick=e=>{
      if(!e.detail&&!e.pointerType&&cam.bio)cam.bio.height=clamp(cam.bio.height+Number(b.dataset.height??b.dataset.lift),1.3,cam.bio.ceiling);
    };
  }
  by('bioOpen').onclick=()=>{if(cam.bio)lift('toggle')};
  by('bioReturn').onclick=()=>{if(cam.bio&&hold)lower()};
  by('bioRecall').onclick=()=>recall();
  approach.onclick=find;
  function key(name,down){
    if(cam.bio?.kind!=='bird'||!['e','c'].includes(name))return false;
    if(down&&name==='e'&&!CameraPower.left)return false;
    if(down)heightKeys.add(name);else heightKeys.delete(name);
    return true;
  }
  return {cards,help,control,start,recall,clearInput,cancel,key,aim,step,chase,zoom,focusStatus,leave};
})();
