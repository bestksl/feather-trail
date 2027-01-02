// Vehicles share the photographer's map coordinates. A separate chase view
// keeps all movement, flock distances and network poses on the road surface.
window.FieldDrive=(()=>{
  const T=THREE, by=id=>document.getElementById(id), button=by('motor'), hud=by('motorHud');
  const kinds={bike:{name:'小电驴',speed:10.5},wrc:{get name(){return RallyPaint.active.car.name},speed:60}};
  // Live rooms retain their server-approved vehicles and older room poses.
  const types={...kinds,cycle:{name:'共享单车',speed:8.4},trike:{name:'山野三蹦子',speed:7.5},jeep:{name:'林地越野车',speed:10.5}};
  const specs=VehicleModel.specs;
  let selected='bike',speed=0,orbit=0,tilt=0,resetAt=0,guide=null;
  let rally=null,trailFX=null;
  let cars=new Map(),container,riders,lastTick=-1,localSeats=0,portraits=null;
  // The eastern railing is on the same viewing deck as the road terminus.
  const mountain=()=>cam.place===4||cam.place===5;
  const units=()=>ParkRoute.units(cam.place);
  const walkOnly=(x,z)=>mountain()&&ParkRoute.walkOnly(x,z);
  const atPeak=()=>mountain()&&Shushan.summitDeck(cam.x,cam.z);
  function surface(x,z){
    const grade=World.footing(x,z);
    if(cam.place===8&&Beiyan.district(x,z))return grade+ShuLink.pavement(x,z);
    if(!mountain())return grade;
    return grade+(Shushan.summitDeck(x,z) ? .04 : Shushan.crossingPaving?.(x,z,grade)??0);
  }
  function nearest(){
    let distance=Infinity,index=0;
    Shushan.route.forEach(([x,z],i)=>{
      const d=(x-cam.x)**2+(z-cam.z)**2;
      if(d<distance){distance=d;index=i}
    });
    return {index,distance:Math.sqrt(distance)};
  }
  let paintKey;
  function previews(renderer){
    const allowRally=!LiveRoom.self&&!BirdRace.running;
    if(portraits&&(!allowRally||paintKey===RallyPaint.active.key))return portraits;
    const scene=new T.Scene(),lens=new T.OrthographicCamera(-2.5,2.5,1.45,-1.45,.01,30);
    const old=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio();
    const sun=new T.DirectionalLight(0xfff5db,2.5);
    sun.position.set(-3,6,-4);
    scene.background=new T.Color(0xe7eddc);
    scene.add(new T.HemisphereLight(0xfaffff,0xaeb5bd,2),sun);
    const images=portraits||{};
    try{
      renderer.setDrawingBufferSize(390,226,1);
      for(const kind of [...Object.keys(kinds),...(allowRally?['bird','duck']:[])]){
        const remote=kind==='bird'||kind==='duck';
        if(kind==='wrc'?!allowRally:images[kind])continue;
        const vehicle=remote?BioModel.create(kind):VehicleModel.create(kind);
        scene.add(vehicle);
        try{
          const spec=specs[kind],y=remote?(kind==='bird' ? .058 : .098):spec.height*.48;
          if(kind==='wrc')lens.position.set(4,y+1.44,-5.14);
          else if(remote)lens.position.set(kind==='duck'?3.3:4.4,y+(kind==='duck'?1.24:3.6),-5.3);
          else lens.position.set(5,y+2.6,-3.7);
          lens.lookAt(0,y,0);lens.zoom=remote?(kind==='bird'?2.55:5.85):Math.min(1.8,4.6/(.88*spec.length+.61*spec.width));lens.updateProjectionMatrix();
          renderer.render(scene,lens);
          images[kind]=renderer.domElement.toDataURL('image/jpeg',.93);
          if(kind==='wrc')paintKey=RallyPaint.active.key;
        }finally{scene.remove(vehicle);if(remote)BioModel.dispose(vehicle);else vehicle.userData.dispose()}
      }
    }finally{renderer.setDrawingBufferSize(old.x,old.y,ratio)}
    portraits=images;
    return portraits;
  }
  // A personal e-bike stays in the mountain scene. Live rooms keep their
  // authoritative driver/passenger state and never use the local parking slot.
  let parked=null;
  // A single location for the player's rally car, including when the mesh
  // is culled or the player visits a different map. Keep no scene resources.
  let stoppedCar=null,nearCar=false;
  const ownCar=()=>stoppedCar&&stoppedCar.owner===ForestPass.slot()?stoppedCar:null;
  const here=()=>stoppedCar?.place===cam.place&&!BirdRace.running&&!LiveRoom.self&&ownCar();
  const reach=4.3;
  function leaveCar({x,z,yaw}){
    stoppedCar={x,z,yaw,place:cam.place,owner:ForestPass.slot(),finish:RallyPaint.active,
      kind:'wrc',driver:0,team:0,parked:true,offRoad:!RallyField.clear(x,z,yaw),s:Math.sin(yaw),c:Math.cos(yaw)};
  }
  function besideCar(){
    return here()&&(!stoppedCar.offRoad||RoadPatrol.evil)&&distanceTo(stoppedCar)<=reach&&RallyField.reachable(stoppedCar.x,stoppedCar.z);
  }
  function atCar(x,z,pad=0){
    const p=stoppedCar;
    if(!p||Math.abs(p.x-x)>2.5||Math.abs(p.z-z)>2.5||!here())return false;
    // A thin oriented footprint for walking only. Don't add the vehicle to
    // the road graph or let it obstruct its own re-entry / recall checks.
    const u=x-p.x,v=z-p.z;
    return Math.abs(u*p.c+v*p.s)<1.06+pad&&Math.abs(u*p.s-v*p.c)<2.14+pad;
  }
  const blocksStep=(x,z)=>atCar(x,z)&&!atCar(cam.x,cam.z);
  function freeBay(x,z,s,c){
    const clear=p=>{
      const dx=p.x-x,dz=p.z-z;
      return Math.abs(dx*c+dz*s)>1.57||Math.abs(dx*s-dz*c)>2.95;
    };
    return (!parked||clear(parked))&&(!cycles||cycles.every(clear));
  }
  function takeCar(point){
    const {x,z,yaw}=point;
    if(!RoadPatrol.allowed()||!RallyField.clear(x,z,yaw,0,RoadPatrol.evil))return false;
    if(point.finish&&RallyPaint.active.key!==point.finish.key){
      RallyPaint.select(point.finish.car.id,point.finish.color.id);
      store.set('rallyFinish',point.finish.key);
    }
    Object.assign(cam,{x,z,yaw});
    mount({kind:'wrc',driver:0,seat:0});
    return !!cam.ride;
  }
  function openDoor(){
    const car=stoppedCar;
    if(car?.offRoad&&!RoadPatrol.evil){toast('赛车停在路外，请回到道路后召唤');return}
    if(!besideCar()){toast('请靠近车门，或从载具里召唤赛车');return}
    BirdSound.prepareMotor();
    const current=()=>car===stoppedCar&&eligible()&&besideCar();
    RoadPatrol.request(()=>current()&&takeCar(car),()=>{dialog.close();menu()},{button:ride,current});
  }
  const bikeRange=()=>parked?Math.hypot(cam.x-parked.x,cam.z-parked.z):Infinity;
  function saveParking(){
    const value=Shushan.big?{...parked,layout:3}:parked;
    store.set(Shushan.big?'dashuBike':'shushanBike',JSON.stringify(value));
  }
  function parking(){
    if(!parked){
      let saved;
      try{saved=JSON.parse(store.get(Shushan.big?'dashuBike':'shushanBike','null'))}catch{}
      if(Shushan.big&&saved&&(!saved.layout||saved.layout===2))saved=Shushan.relocateBike(saved);
      const valid=saved&&[saved.x,saved.z,saved.yaw].every(Number.isFinite)&&safe(saved.x,saved.z,saved.yaw,'bike');
      parked=valid?{x:saved.x,z:saved.z,yaw:saved.yaw}:Shushan.v5?Shushan.defaultBike():Shushan.big?{x:145,z:-1254,yaw:Math.PI}:{x:-4.05,z:11.9,yaw:.52};
    }
    return parked;
  }
  // Each shared bicycle has one physical parking position for this outing.
  // Park them beside paths, with the first few metres clear of tree trunks.
  let cycles=null,borrowed=null,nearCycle=null;
  function placeCycles(){
    const list=[];
    for(const index of [22,23,24,25,26,28,0,4,6,9,13,14,15,16,17,18,19,21,36]){
      const stop=Shushan.stations[index];
      if(!stop)continue; // The compact room has no zoo.
      const gate=index>=22&&index<=24||index===36;
      const yaw=stop.yaw,s=Math.sin(yaw),c=Math.cos(yaw);
      const slots=gate?[1,-1]:[index%2?1:-1];
      for(const side of slots){
        const candidates=gate?[[0,0]]:
          [[3.6,3.28],[5.5,3.6],[2.4,3.75],[-2.3,3.64],[-4,4.2],[6.8,4.34],[2.7,4.8]];
        for(const [d,w] of candidates){
          const {x,z}=gate?Shushan.cycleBay(index,side):
            {x:stop.x+s*d+c*side*w,z:stop.z-c*d+s*side*w};
          const turn=yaw-side*.075,dx=Math.sin(turn),dz=-Math.cos(turn);
          if(ParkRoute.walkOnly(x,z)||Shushan.board(x,z)||!ParkRoute.clear(x,z,.64))continue;
          // Both wheels and the handlebar must clear the lane. Plazas
          // have a wide paved apron, so allow parking on their outside edge.
          if(!gate&&index!==25&&[-.87,0,.87].some(k=>{
            const u=x+dx*k,v=z+dz*k;
            return Shushan.trail(u,v)<1.14||Shushan.road(u,v)<2.54;
          }))continue;
          if(Math.hypot(x+4.05,z-11.9)<2.1)continue;
          const y=Shushan.floor(x,z);
          if(Shushan.big&&!gate&&[-.85,.85].some(k=>
            Math.abs(Shushan.floor(x+dz*k,z-dx*k)-y)>.31))continue;
          if(![-.87,.78,1.48].every(k=>ParkRoute.clear(x+dx*k,z+dz*k,.41)&&
            Math.abs(Shushan.floor(x+dx*k,z+dz*k)-y)<.17+.11*Math.abs(k)))continue;
          list.push({x,z,yaw:turn,station:index,kind:'cycle',driver:'cycle'+list.length,team:0,parked:true});
          break;
        }
      }
    }
    return list;
  }
  const ride=by('rideBike');
  function eligible(){
    return ready&&!hold&&!travel&&!cam.ride&&!cam.aboard&&!cam.bio&&!LiveRoom.self;
  }
  const distanceTo=point=>Math.hypot(cam.x-point.x,cam.z-point.z);
  function rideBike(point=parked){
    if(!point||distanceTo(point)>(point===parked?2.6:3.2))return false;
    if(cam.aboard||walkOnly(cam.x,cam.z))return false;
    point.releaseBird?.();
    borrowed=point===parked?null:point;
    cam.x=point.x;cam.z=point.z;cam.yaw=point.yaw;
    mount({kind:borrowed?'cycle':'bike',driver:0,seat:0});
    return true;
  }
  ride.onclick=()=>{if(eligible()&&!dialog.open)nearCar?openDoor():rideBike(nearCycle||parked)};
  function pickBike(x,y){
    if(!eligible()||!container?.visible)return false;
    const car=here()&&distanceTo(stoppedCar)<=reach&&cars.get('0/wrc/0');
    if(!car&&!nearCycle&&bikeRange()>2.6)return false;
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(x*2/cam.w-1,1-y*2/cam.h),World.field.camera);
    if(car&&ray.intersectObject(car.children[0],false).length){openDoor();return true}
    for(const point of [parked,...(cycles||[])]){
      if(!point||distanceTo(point)>3.2)continue;
      const model=cars.get(point===parked?'park/bike/0':point.driver+'/cycle/0');
      if(model&&ray.intersectObject(model,true).length&&rideBike(point))return true;
    }
    return false;
  }
  function carOptions(){
    const {cars,colors,hex}=RallyPaint;
    return '<div id="rallyOptions" hidden>'+
      '<div role="group" aria-label="车型">'+cars.map(({id,name})=>
        '<button type="button" data-rally="'+id+'" aria-label="'+name+'">'+name.split(' ')[1]+'</button>').join('')+'</div>'+
      '<div role="group" aria-label="涂装">'+colors.map(({id,name,body})=>
        '<button type="button" data-paint="'+id+'" aria-label="'+name+'" title="'+name+'" style="--paint:'+hex(body)+'"></button>').join('')+'</div></div>';
  }
  function setupRally(card,images,changed){
    const options=by('rallyOptions'),buttons=options.querySelectorAll('button');
    function update(){
      const {car,color}=RallyPaint.active;
      card.firstChild.src=images.wrc;
      card.firstChild.alt=color.name+' · '+car.name;
      card.querySelector('b').textContent=car.name;
      card.setAttribute('aria-label',car.name+'，'+color.name+'，四驱拉力赛车');
      for(const b of buttons){
        b.setAttribute('aria-pressed',String(b.dataset.rally===car.id||b.dataset.paint===color.id));
      }
    }
    update();
    for(const b of buttons)b.onclick=()=>{
      const {car,key}=RallyPaint.active;
      const next=b.dataset.rally?(b.dataset.rally===car.id?RallyPaint.active:RallyPaint.select(b.dataset.rally)):
        RallyPaint.select(car.id,b.dataset.paint);
      if(next.key===key)return;
      store.set('rallyFinish',next.key);
      World.garage();update();changed();
    };
  }
  function menu(){
    if(cam.bio){BioCam.recall();return}
    if(!ready||hold||travel||dialog.open)return;
    if(cam.ride){walk();return}
    if(cam.aboard)return;
    const self=LiveRoom.self;
    if(!self&&mountain())parking();
    const collect=!self&&walkOnly(cam.x,cam.z);
    const far=!self&&!collect&&bikeRange()>2.6;
    const guide=self?'左摇杆或 WASD 驾驶。队友可在 8 米内搭乘。':
      collect?'这里需要步行。召唤后自动走到附近可骑行处上车，途中可随时停下。':
      !parked?'点「地图导航」选目的地，再点「沿路骑行」。也可以召唤小电驴自己骑。':
      (far?'停在 '+Math.round(bikeRange()/units())+' 米外，召唤后原地上车。':'车就在身边，骑上后可带一位队友。')+'点地图选站，再点「沿路骑行」可骑到目的地。';
    const allowRally=!self&&!BirdRace.running;
    if(allowRally){
      const saved=store.get('rallyFinish','a3-pearl').split('-');
      RallyPaint.select(saved[0],saved[1]);
    }
    let choice='bike';
    const permission=allowRally?RoadPatrol.describe():null;
    const bikeLabel=collect?'召唤并步行接车':far?'召唤并骑上':'骑上小电驴';
    const savedCar=allowRally&&ownCar(),closeBy=savedCar&&besideCar();
    function garageStatus(){
      if(choice!=='wrc')return;
      const canRecall=savedCar&&!permission.held&&(!closeBy||savedCar.finish.key!==RallyPaint.active.key);
      by('recallRally').hidden=!canRecall;
      by('mountCar').textContent=canRecall?'召唤并上车':permission.label;
      const where=savedCar?.place===cam.place?Math.round(distanceTo(savedCar)/units())+' 米外':
        savedCar?habitats[savedCar.place][0]:'';
      const rule=RoadPatrol.evil?'邪恶模式 · 可越野，护林员不拦车。':'观鸟点限速 30 km/h。';
      by('driveGuide').textContent=canRecall?'赛车停在'+where+'。可单独召车，也可直接上车。'+rule:
        closeBy&&!permission.held?'赛车就在身边，也可以直接点车上车。'+rule:permission.note;
    }
    panel('选择载具',atPeak()?'蜀山之巅':habitats[cam.place][0],
      '<div id="motorChoices"><button data-car="bike" aria-pressed="true" aria-label="小电驴，双人座"><img alt="青绿色双座小电驴"><div><b>小电驴</b><span>双人座</span></div></button>'+
      (allowRally?'<button data-car="wrc" aria-pressed="false" aria-label="拉力赛车"><img alt="宽体拉力赛车"><div><b>WRC</b><span>四驱 · 6 挡</span></div></button>':'')+
      (allowRally?BioCam.cards():'')+'</div>'+(allowRally?carOptions():'')+'<p id="driveGuide">'+guide+'</p>'+
      '<div id="rideOptions"></div>'+
      '<div class="garageBtns"><button class="secondary" id="groupCar">'+(atPeak()?'山顶合影':'车旁合影')+'</button>'+
        (self?'':'<button class="secondary" id="rideMap">地图导航</button>')+
        (allowRally?'<button class="secondary" id="recallRally" hidden>召到身边</button>':'')+
        '<button class="primary" id="mountCar">'+
        bikeLabel+'</button></div>','garagePanel');
    const images=World.garage(),cards=dialog.querySelectorAll('[data-car]');
    for(const card of cards){
      if(card.dataset.car==='wrc')setupRally(card,images,garageStatus);
      else card.firstChild.src=images[card.dataset.car];
      if(card.dataset.car==='wrc'&&permission.held)card.querySelector('span').textContent='护林站暂扣';
      card.onclick=()=>{
        choice=card.dataset.car;
        for(const option of cards)option.setAttribute('aria-pressed',String(card===option));
        if(allowRally)by('rallyOptions').hidden=choice!=='wrc';
        if(choice==='wrc')BirdSound.prepareMotor();
        const remote=choice==='bird'||choice==='duck';
        by('groupCar').disabled=choice==='wrc'&&permission.held;
        by('groupCar').hidden=remote;
        if(!self)by('rideMap').hidden=remote;
        if(allowRally)by('recallRally').hidden=true;
        if(choice==='wrc')garageStatus();
        else{
          by('mountCar').textContent=remote?BioCam.control[choice]:bikeLabel;
          by('driveGuide').textContent=remote?BioCam.help(choice):guide;
        }
        by('mountCar').focus({preventScroll:true});
      };
    }
    by('groupCar').onclick=()=>{selected=choice;portrait()};
    if(!self)by('rideMap').onclick=()=>{dialog.close();by('minimap').click()};
    const requestCar=beside=>{
      if(choice!=='wrc'||!allowRally)return;
      const back=()=>{dialog.close();menu()};
      RoadPatrol.request(()=>{
        if(choice!=='wrc'||!RoadPatrol.allowed())return false;
        const same=besideCar()&&stoppedCar.finish.key===RallyPaint.active.key;
        const spot=same?stoppedCar:RallyField.startPoint(beside,stoppedCar?freeBay:null,RoadPatrol.evil);
        if(!spot&&savedCar){
          if(!by('driveGuide')){back();dialog.querySelector('[data-car=wrc]')?.click()}
          by('driveGuide').textContent=RoadPatrol.evil?'车还在原处，请换到开阔的平地再召唤。':'这里没有足够的路面，车还在原处。请到宽一点的路段再召唤。';
          return true;
        }
        if(!spot)return false;
        if(!beside)return takeCar(spot);
        leaveCar(spot);
        dialog.close();
        cam.yaw=Math.atan2(spot.x-cam.x,cam.z-spot.z);
        cam.pitch=Math.atan2(World.footing(spot.x,spot.z)+.8-cam.y,distanceTo(spot));
        PanGyro.reset();World.project();
        toast('赛车已到身边 · 点车或「上车」即可驾驶');
        return true;
      },back);
    };
    if(allowRally)by('recallRally').onclick=()=>requestCar(true);
    by('mountCar').onclick=()=>{
      if(choice==='bird'||choice==='duck'){BioCam.start(choice);return}
      if(choice==='wrc')return requestCar(false);
      if(!self){if(!rideBike())summon();return}
      if(!safe(cam.x,cam.z,cam.yaw,'bike')){
        by('driveGuide').textContent='这里空间不足，走到开阔的环山路上再上车。';return;
      }
      send('drive',{kind:'bike'});
    };
    if(self)options(LiveRoom.players,self);
  }
  function options(players,self){
    const box=by('rideOptions');
    if(!box||!dialog.open)return;
    const nearby=players.filter(p=>p.team===self.team&&p.id!==self.id&&p.kind&&p.driver===p.id);
    const rows=nearby.map(p=>{
      const dist=World.metres(Math.hypot(cam.x-p.x,cam.z-p.z));
      const full=players.filter(q=>q.driver===p.id).length>=specs[p.kind].seats.length;
      const text='搭乘 '+p.name+' 的'+types[p.kind].name+'　'+(full?'满座':dist>=8?'请靠近至 8 米内':Math.round(dist)+' m');
      return {id:p.id,off:full||dist>=8,text};
    });
    const key=JSON.stringify(rows);if(box.dataset.key===key)return;
    box.dataset.key=key;box.replaceChildren();
    for(const r of rows){
      const b=document.createElement('button');
      b.textContent=r.text;b.dataset.ride=r.id;b.disabled=r.off;b.onclick=()=>send('ride',{driver:r.id});
      box.append(b);
    }
  }
  function send(type,data){
    if(LiveRoom.transport(type,data)){
      if(dialog.open)dialog.close();
    }else toast('暂时无法连接车队，请稍后重试');
  }
  function mount(p,silent=false){
    if(p.kind==='wrc'&&!RoadPatrol.allowed())return;
    if(!silent){
      if(dialog.open)dialog.close();
      releaseAll();stopScan();hideTips();clearFocus();PanGyro.reset();
      if(FieldInsects.searching)FieldInsects.search(false);
    }
    ride.hidden=true;selected=p.kind;
    speed=orbit=tilt=rig.vx=rig.vy=0;
    guide=null;
    cam.ride={kind:p.kind,driver:p.driver,seat:p.seat};
    Object.assign(cam,{crouched:false,stance:0,pitch:0,bob:0,sway:0,blocked:false});
    if(p.seat)Object.assign(cam,{x:p.x,z:p.z,yaw:p.yaw});
    cam.y=World.footing(cam.x,cam.z)+1.62;
    camera.classList.add('riding');
    camera.classList.toggle('rallying',p.kind==='wrc');
    if(p.kind==='wrc'){
      stoppedCar=null;nearCar=false;
      RoadPatrol.enter();
      rally=RallyField.create(RoadPatrol.evil);RallyField.hud(rally);
      by('rallySpeed').textContent='0';BirdSound.motorStart(rally,!silent);
    }
    hud.hidden=false;button.hidden=true;
    by('tripBrake').hidden=!!p.seat;by('summitRide').hidden=!!p.seat||!!rally||!mountain();
    by('stick').setAttribute('aria-label','驾驶摇杆');
    camera.classList.toggle('passenger',!!p.seat);
    if(!silent&&rally)toast(touchDisplay.matches?'按住油门 · 左摇杆转向 · 大弯自动漂移':'W 加速 · A / D 转向 · S 刹车倒车 · 空格手刹',2400);
    else if(!silent)toast(p.seat?'搭乘中 · 拖动画面环顾':touchDisplay.matches?'左摇杆驾驶 · 右手滑屏环顾':'W / S 前进倒车 · A / D 转弯 · 空格停车',2000);
    World.project();
  }
  // The region change has already placed the rider on the new road. Do
  // not summon a second vehicle, teleport to parking or overwrite a save.
  function resume(kind){
    if(cam.ride||cam.aboard||LiveRoom.self||(kind!=='bike'&&kind!=='cycle'&&kind!=='wrc'))return false;
    if(kind==='wrc'&&(!RoadPatrol.allowed()||!RallyField.clear(cam.x,cam.z,cam.yaw,0,RoadPatrol.evil)))return false;
    if(kind==='cycle'){
      cycles??=mountain()?placeCycles():[];
      borrowed={x:cam.x,z:cam.z,yaw:cam.yaw,kind,driver:'cycle'+cycles.length,team:0,parked:true};
      cycles.push(borrowed);
    }
    mount({kind,driver:0,seat:0},true);
    return true;
  }
  function walk(){
    if(!cam.ride)return;
    brake();
    if(LiveRoom.self)send('walk');
    else{
      const stop=cam.ride.arrived;
      dismount(false,!!stop,stop?.yaw??cam.yaw);
      if(stop?.yaw!=null){cam.yaw=stop.yaw;cam.pitch=stop.pitch??0;World.project()}
    }
  }
  function park(facing){
    const point={x:cam.x,z:cam.z,yaw:cam.yaw};
    // Keep the view clear on arrival. Leave the rider on the exact
    // marker. On mountain paths prefer the clearest reachable shoulder.
    if(facing!=null||mountain()){
      facing??=cam.yaw;
      let best=-Infinity;
      const y=surface(cam.x,cam.z);
      const angles=mountain()?[1.53,-1.53,1.18,-1.18,.8,-.8,0]:[0,.8,-.8,1.55,-1.55];
      for(const side of angles){
        const x=cam.x-1.83*Math.sin(facing+side),z=cam.z+1.83*Math.cos(facing+side);
        if(Math.abs(surface(x,z)-y)>.49||walkOnly(x,z)||!safe(x,z,facing,cam.ride.kind))continue;
        if(!mountain()){Object.assign(point,{x,z,yaw:facing});break}
        if(cycles?.some(b=>b!==borrowed&&Math.hypot(x-b.x,z-b.z)<1.66))continue;
        const score=Math.min(...[-.77,0,.77].map(k=>Shushan.trail(x+k*Math.sin(facing),z-k*Math.cos(facing))));
        if(score>best){best=score;Object.assign(point,{x,z,yaw:facing})}
      }
    }
    if(borrowed){Object.assign(borrowed,point);return}
    parked=point;
    if(mountain())saveParking();
  }
  function dismount(silent=false,stay=false,parkingYaw=cam.yaw,keepCar=false){
    if(!cam.ride)return;
    const rider=cam.ride;
    const exit=rally&&(!silent||keepCar)?RallyField.exitPoint():null;
    if(rally&&!silent&&!exit){toast('附近没有安全的落脚点，请挪一下车再下车');return}
    if(exit)leaveCar(cam);
    if(rider.seat&&LiveRoom.self){
      const d=LiveRoom.players.find(q=>q.id===LiveRoom.self.id);
      if(d)Object.assign(cam,{x:d.x,z:d.z,yaw:d.yaw});
    }
    const stop=!LiveRoom.self&&(rider.kind==='bike'||borrowed)&&!rider.seat&&!rider.approach;
    if(stop)park(stay?parkingYaw:null);
    const stepAside=stop&&!stay&&distanceTo(borrowed||parked)<.72;
    reset();
    if(exit)Object.assign(cam,exit,{y:World.footing(exit.x,exit.z)+1.62});
    if(stepAside){
      for(const a of [Math.PI/2,-Math.PI/2,Math.PI,0]){
        const x=cam.x+1.18*Math.sin(cam.yaw+a),z=cam.z-1.18*Math.cos(cam.yaw+a);
        if(!World.clear(x,z)||Math.abs(World.footing(x,z)+1.62-cam.y)>.4||
            ParkRoute.passage(cam.x,cam.z,x,z,cam.place)===ParkRoute.BLOCKED)continue;
        Object.assign(cam,{x,z,y:1.62+World.footing(x,z)});break;
      }
    }
    if(atPeak()&&!exit){cam.yaw=Math.PI/2;cam.pitch=-.16}
    World.project();
    if(!silent)toast(exit?'赛车已停好 · 走远后可在载具里召唤':atPeak()&&cam.place===4?'蜀山之巅 · 看向湖面上空，留意盘旋的猛禽':'已下车 · 可以举镜拍鸟了',2900);
  }
  function visit(){ride.hidden=true;nearCar=false;reset();parked=null;button.hidden=false;RoadPatrol.reconnect()}
  function reset(){
    if(!cam.ride)return;
    if(rally){
      RoadPatrol.reset();BirdSound.motorStop();RallyField.release();
      trailFX?.dispose();trailFX=rally=null;
    }
    borrowed=nearCycle=null;
    cam.ride=null;speed=tilt=orbit=0;guide=null;localSeats=0;
    releaseAll();stopScan();PanGyro.reset();
    cam.y=World.footing(cam.x,cam.z)+1.62;
    Object.assign(cam,{pitch:-.025,blocked:false,flushRadius:5.2,velocityX:0,velocityZ:0});
    camera.classList.remove('riding','passenger','rallying');
    by('stick').setAttribute('aria-label','步行摇杆');
    hud.hidden=true;button.hidden=false;
  }
  function receive(players,self){
    const p=players.find(a=>a.id===self.id);
    if(!p||!mountain())return;
    if(p.kind&&types[p.kind]){
      if(!cam.ride||cam.ride.driver!==p.driver||cam.ride.kind!==p.kind)mount(p);
    }else if(cam.ride)dismount();
    options(players,self);
  }
  function pan(dx,dy){
    orbit=World.angle(orbit-dx/World.scale());
    tilt=clamp(tilt+dy/World.scale(),-.36,.28);
    resetAt=performance.now()+1200;
  }
  function chase(view){
    const kind=cam.ride.kind,yaw=cam.yaw+orbit;
    if(kind==='wrc'&&rally)return RallyField.chase(view,rally,orbit,tilt);
    if(cam.ride.approach){
      view.position.set(cam.x,cam.y,cam.z);
      view.rotation.set(-.05-tilt,-yaw,0,'YXZ');
      return;
    }
    const distance=kind==='jeep'?6.15:kind==='trike'?5.2:4.25;
    const y=cam.y+(kind==='jeep'?.06:-.18);
    const x=cam.x-Math.sin(yaw)*distance,z=cam.z+Math.cos(yaw)*distance;
    // On the long, open approach keep the horizon and overhead signs
    // in frame. Ease back to the park camera before both junctions.
    const open=cam.place===8?clamp(Math.min((-cam.z-940)/80,(2250-cam.x)/80),0,1):0;
    const h=Math.max(surface(x,z)+1.3,y+distance*(.42-.18*open-tilt));
    view.position.set(x,h,z);
    view.lookAt(cam.x,y+.24*open,cam.z);
  }
  function rallyClear(x,z,yaw){return RallyField.clear(x,z,yaw)}
  function safe(x,z,yaw,kind){
    if(kind==='wrc')return rallyClear(x,z,yaw);
    const spec=specs[kind],r=spec.width*.45,d=spec.length*.5-r;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    for(const a of [0,-d,d]){
      const u=x+s*a,v=z-c*a;
      if(!World.clear(u,v,r))return false;
      if(mountain()&&(u+r>Shushan.bank(v)-.6||v+r>=Shushan.limit||v-r<=(Shushan.north??-Shushan.limit)||u-r<=Shushan.westBound()))return false;
    }
    return true;
  }
  // Substeps are at most 16 cm. Permit deck lips (up to 18 cm), but
  // never step from the deck to the riverbed, even on a stale route.
  function continuous(x,z){
    // Only the roadway below the footbridge accepts vehicles.
    if(mountain()&&Shushan.underpass?.(x,z))
      return Math.abs(Shushan.ground(x,z)-Shushan.ground(cam.x,cam.z))<=.20;
    // Navigation works on the road grade, independent of decorative paving.
    return Math.abs(Trail.floor(x,z,cam.place)-Trail.floor(cam.x,cam.z,cam.place))<=.20;
  }
  function rideable(x,z){
    return continuous(x,z)&&ParkRoute.bikeLane(cam.x,cam.z,x,z,cam.place);
  }
  function brake(){
    if(Waypoint.planning)Waypoint.pause();
    if(rally){
      rally.edge=0;RallyDrive.stop(rally);RallyField.release();rig.vx=rig.vy=0;
      BirdSound.motorPark(rally);
      by('rallySpeed').textContent='0';rally.hudAt=-1;RallyField.hud(rally);
    }
    speed=0;guide=null;resetStick();clearFieldKeys();stopScan();
  }
  // On local outings the rider can call their one bike at the current
  // position. Never move the photographer to an old parking coordinate.
  function summon(){
    if(!eligible())return;
    const yaw=cam.yaw;
    if(!walkOnly(cam.x,cam.z))for(const angle of [0,.45,-.45,.9,-.9,1.57,-1.57]){
      if(!safe(cam.x,cam.z,yaw+angle,'bike'))continue;
      cam.yaw=yaw+angle;
      mount({kind:'bike',driver:0,seat:0});
      toast('小电驴已到 · 点地图选站或自己骑行');
      return;
    }
    // A photographer can also call from the tower, the courtyard or a
    // tight gap. Walk the actual exit path to the first rideable stretch.
    if(!mountain()){
      by('driveGuide').textContent='这里空间不足。请往路中间走几步，或点「地图导航」选站骑行。';
      return;
    }
    const exits=Shushan.stations.map((s,i)=>({i,d:distanceTo(s)})).sort((a,b)=>a.d-b.d);
    for(const {i} of exits.slice(0,4)){
      const path=ParkRoute.plan(cam.x,cam.z,i);
      if(!path)continue;
      for(let j=1;j<path.length;j++){
        const [x,z]=path[j],[u,v]=path[j-1];
        if(ParkRoute.walkOnly(x,z))continue;
        const yaw=Math.atan2(x-u,v-z);
        if(!safe(x,z,yaw,'bike'))continue;
        parked={x,z,yaw};
        saveParking();
        startRoute(path.slice(0,j+1),{name:'小电驴',x,z,yaw},true);
        return;
      }
    }
    by('driveGuide').textContent='这里暂时找不到接车路线，试试在地图上选站导航。';
  }
  function navigate(destination,prepared){
    if(!ready||LiveRoom.self||cam.aboard||cam.bio||hold||travel)return;
    if(!mountain()||cam.ride?.kind==='wrc'){
      const point=typeof destination!=='number'?destination:
        mountain()?Shushan.stations[destination]:cam.place===6?Ferry.station(destination):Trail.parks[cam.place].stations[destination];
      if(!point)return;
      if(Waypoint.goal!==point)Waypoint.mark(point);
      if(Waypoint.goal!==point)return;
      // Off-road dam pickups stay on foot while finding a way to the road.
      if(!cam.ride&&(cam.place!==7||Heng.rideLane(cam.x,cam.z)))mount({kind:'bike',driver:0,seat:0});
      Waypoint.detour(point);
      return;
    }
    const index=typeof destination==='number'?destination:destination?.crossTo?23:Shushan.stations.indexOf(destination);
    const station=typeof destination==='number'?Shushan.stations[index]:destination;
    if(!station)return;
    const goal=[station.x,station.z];
    const path=prepared===undefined?ParkRoute.rideTo(cam.x,cam.z,goal,index<0?undefined:index):prepared;
    if(path)return startRoute(path,station,false,null,prepared!==undefined);
    // A photographer starting inside the tower can request a pickup.
    // Once mounted, the rest of the journey is exclusively on wheels.
    if(!cam.ride&&ParkRoute.walkOnly(cam.x,cam.z)){
      const access=ParkRoute.planTo(cam.x,cam.z,goal);
      if(access)for(let i=1;i<access.length;i++){
        const [x,z]=access[i];
        if(ParkRoute.walkOnly(x,z))continue;
        const ride=ParkRoute.rideTo(x,z,goal,index<0?undefined:index);
        if(ride)return startRoute(access.slice(0,i+1),{name:'接车点',x,z},true,{ride,station});
        break;
      }
    }
    Waypoint.detour(station);
  }
  function rideTrail(station,points){
    if(!ready||LiveRoom.self||cam.aboard||cam.bio||hold||travel)return;
    if(points.road){
      if(cam.ride?.kind!=='wrc')return;
      if(points.road.length<2){toast('没有足够的转向空间，请先移到宽处或下车步行');return}
      return startRoute(points.road,station);
    }
    const path=[[cam.x,cam.z],...points.map(p=>[p.x,p.z])];
    if(cam.place===7&&!Heng.rideLane(cam.x,cam.z)){
      if(!points[0]?.walk){
        toast('附近没有可达的接车点，请先走到路边');return;
      }
      let split=1;
      while(points[split]?.walk)split++;
      const [x,z]=path[split];
      return startRoute(path.slice(0,split+1),{name:'路边接车点',x,z},true,{ride:path.slice(split),station});
    }
    startRoute(path,station);
  }
  function startRoute(path,station,pickup=false,transfer=null,smoothed=false){
    // Path vertices stay in the local survey grid. Remaining lengths,
    // braking distance, odometer and speeds are all in metres or m/s.
    const scale=units(),car=cam.ride?.kind==='wrc';
    if(!pickup&&!car&&!smoothed)path=RoadGuide.bike(path);
    if(path.length===1){
      if(cam.ride)brake();
      if(station.crossTo&&typeof ShuRegion!=='undefined'&&ShuRegion.arrive(station,true))return;
      Waypoint.clear();
      const gap=Math.hypot(cam.x-station.x,cam.z-station.z)/scale;
      toast(gap>.01?'已到可骑行边缘 · 距'+station.name+' '+Math.ceil(gap)+' 米':'已到'+station.name);return;
    }
    const remaining=new Float64Array(path.length);
    for(let i=path.length-2;i>=0;i--){
      remaining[i]=remaining[i+1]+Math.hypot(path[i+1][0]-path[i][0],path[i+1][1]-path[i][1])/scale;
    }
    if(cam.ride)brake();
    if(!cam.ride)mount({kind:'bike',driver:0,seat:0});
    rig.vx=rig.vy=0;
    const [x,z]=path[path.length-1];
    const gap=Math.hypot(x-station.x,z-station.z)/scale;
    const caps=RoadGuide.limits(path,remaining,car,car?RoadPatrol.limitRoute:null);
    guide={path,remaining,caps,index:1,station,gap,pickup,transfer,distance:remaining[0]};
    cam.ride.arrived=null;cam.ride.approach=pickup;
    if(!car)cam.yaw=RoadGuide.heading(guide,0);
    orbit=tilt=0;
    World.project();
    toast((pickup?'先步行接车':car?'赛车导航':'沿路骑行')+' · '+station.name+(gap>.01?'附近停车':'')+'　摇杆接管',2100);
  }
  function toPeak(){
    if(!cam.ride||cam.ride.seat)return;
    if(guide){brake();Waypoint.clear();return}
    if(!mountain())return;
    if(atPeak()){brake();walk();return}
    if(!LiveRoom.self){Waypoint.mark(Shushan.stations[5]);navigate(5);return}
    // The compact live-room alignment has server-side vehicle authority.
    const {index,distance}=nearest();
    if(distance>2.65){toast('请先驶上环山路');return}
    brake();
    const route=Shushan.route,finish=route.findIndex(([x,z])=>x===-48&&z===0);
    const n=route.length,sign=(finish-index+n)%n<n*.5?1:-1;
    guide={index,finish,sign};
    toast('沿路上山 · 推摇杆或按方向键随时接管',1700);
  }
  function arrive(){
    const {station,gap,pickup,transfer}=guide;
    brake();
    if(pickup){
      cam.ride.approach=false;
      if(transfer)return startRoute(transfer.ride,transfer.station);
      cam.yaw=station.yaw;
      toast('已骑上小电驴 · 拖动摇杆出发');
      return;
    }
    if(cam.ride.kind==='wrc'&&gap>1.8){
      toast('前方不适合通车，已停车 · 距'+station.name+' '+Math.ceil(gap)+' 米，可下车步行',3600);
      return;
    }
    if(station.crossTo&&typeof ShuRegion!=='undefined'&&ShuRegion.arrive(station,true))return;
    Waypoint.clear();
    cam.ride.arrived=station;
    const edge=gap>.01&&cam.ride.kind!=='wrc';
    if(edge)cam.yaw=Math.atan2(station.x-cam.x,cam.z-station.z);
    const clue=cam.place===5?station.night:station.day;
    toast(edge?'已到'+station.name+'可骑行边缘 · 距目标 '+Math.ceil(gap)+' 米':
      '已到'+station.name+(clue?' · '+clue:' · 已停车'),3600);
  }
  // Follow the path by arc length, including short turns and irregular frames.
  // A look-ahead target rounds the heading without cutting across obstacles.
  function followPath(dt,scale){
    const {path,remaining}=guide;
    const clear=World.clear;
    let left=dt*Math.max(0,speed)*scale,travelled=0;
    while(left>0){
      const i=guide.index,[x,z]=path[i],dx=x-cam.x,dz=z-cam.z,d=Math.hypot(dx,dz);
      const step=Math.min(d,left,.16),f=d>0?step/d:1;
      const u=cam.x+dx*f,v=cam.z+dz*f;
      if(!clear(u,v)||!continuous(u,v)||cam.place===7&&!guide.pickup&&!Heng.rideLane(u,v,.09)){
        brake();cam.blocked=true;toast('前方被挡，已停车。请换个位置再选站');return travelled/scale;
      }
      cam.x=u;cam.z=v;left-=step;travelled+=step;
      guide.distance=remaining[i]+(d-step)/scale;
      if(step===d&&++guide.index===path.length){arrive();return travelled/scale}
    }
    const heading=RoadGuide.heading(guide,speed);
    const change=World.angle(heading-cam.yaw)*-Math.expm1(-dt*8);
    cam.yaw=World.angle(cam.yaw+clamp(change,-dt*2.6,dt*2.6));
    return travelled/scale;
  }
  function guided(dt){
    const route=Shushan.route,n=route.length;
    let left=dt*Math.max(speed,0),actual=0;
    for(let i=0;i<4&&guide;i++){
      const [x,z]=route[guide.index],dx=x-cam.x,dz=z-cam.z,d=Math.hypot(dx,dz);
      if(d<.002){
        if(guide.index===guide.finish){brake();toast('已到蜀山之巅 · 点合影，或下车找猛禽',3900);break}
        guide.index=(guide.index+n+guide.sign)%n;
        continue;
      }
      const amount=Math.min(left,d),u=cam.x+dx*amount/d,v=cam.z+dz*amount/d;
      const yaw=Math.atan2(dx,-dz);
      if(!rideable(u,v)||!safe(u,v,yaw,selected)){brake();cam.blocked=true;toast('前方有障碍，请手动绕行');break}
      cam.yaw=World.angle(cam.yaw+World.angle(yaw-cam.yaw)*Math.min(1,dt*10));
      cam.x=u;cam.z=v;left-=amount;actual+=amount;
      if(left<.001)break;
    }
    return actual;
  }
  function driveRally(side,forward,dt,scale){
    RallyField.drive(rally,side,forward,dt,scale);
  }
  // Integrate along the validated centre line. Re-check the moving chassis
  // even when a low refresh rate carries us through several knots per frame.
  function followRally(dt,scale){
    const {path,remaining,caps}=guide;
    let time=dt,metres=0;
    if(guide.wait>0){guide.wait-=dt;return 0}
    while(time>1e-7){
      const i=guide.index,a=path[i-1],b=path[i],dir=b[3];
      const rest=Math.max(0,guide.distance-remaining[i]);
      const span=remaining[i-1]-remaining[i];
      const prev=Math.abs(speed),h=Math.min(time,.016,.15/(prev+.12)/scale);
      // Brake for the limit ahead. Compute the exact time at the next
      // knot so dense parts of a curve do not slow down or pulse at 30 Hz.
      const ceiling=Math.max(caps[i-1],caps[i]);
      const half=4.4*h;
      // v1² <= vEnd² + 2b(rest - (v0+v1)h/2), b = 8.8 m/s².
      const safeNext=Math.sqrt(Math.max(0,caps[i]**2+17.6*rest-2*half*prev+half*half))-half;
      const cap=Math.min(dir<0?4:46,ceiling||4,Math.max(0,safeNext));
      // Solve the final braking arc in distance, including short reverse
      // manoeuvres. Chasing a per-frame speed cap left a jolt at zero.
      const stop=prev>0&&caps[i]===0&&2*rest<=prev*h;
      const accel=stop&&rest>1e-7?-prev*prev/(2*rest):clamp((cap-prev)/h,-10.5,dir<0?3.8:7.6);
      const step=stop||rest<1e-7?rest:Math.min(rest,(prev+.5*accel*h)*h);
      const elapsed=step===rest?2*step/Math.max(.00001,prev+Math.sqrt(Math.max(0,prev*prev+2*accel*step))):h;
      const v=prev+accel*elapsed;
      const f=span>0?1-(rest-step)/span:1;
      const u=a[0]+(b[0]-a[0])*f,w=a[1]+(b[1]-a[1])*f;
      const yaw=World.angle(a[2]+World.angle(b[2]-a[2])*f);
      if(!rallyClear(u,w,yaw)){
        brake();cam.blocked=true;toast('前路受阻，已安全停车 · 可换路或下车步行');
        break;
      }
      cam.x=u;cam.z=w;cam.yaw=yaw;speed=v*dir;
      metres+=step;time-=elapsed;guide.distance=remaining[i]+rest-step;
      if(step===rest){
        if(++guide.index===path.length){arrive();break}
        if(path[guide.index][3]!==dir){speed=0;guide.wait=.32;break}
      }
    }
    return metres;
  }
  function step(side,forward,dt){
    if(!(dt>0))return 0;
    const {kind,seat,driver}=cam.ride;
    const x=cam.x,z=cam.z,scale=units();
    let routeMetres,assisted=false;
    cam.blocked=cam.steep=false;
    if(seat){
      const p=LiveRoom.players.find(a=>a.id===driver);
      if(p){
        const k=Math.hypot(p.x-x,p.z-z)>4?1:-Math.expm1(-dt*17);
        cam.x+=(p.x-x)*k;cam.z+=(p.z-z)*k;
        cam.yaw=World.angle(cam.yaw+World.angle(p.yaw-cam.yaw)*k);
        speed+=(Math.hypot(cam.x-x,cam.z-z)/scale/dt-speed)*Math.min(1,dt*3);
      }
    }else if(kind==='wrc'){
      if(Math.abs(side)>.09||Math.abs(forward)>.09||RallyField.engaged){guide=null;cam.ride.arrived=null}
      if(guide?.path){
        assisted=true;
        const yaw=cam.yaw;
        routeMetres=followRally(dt,scale);
        if(!rally||!cam.ride)return routeMetres;
        rally.dirt=false;
        RallyDrive.follow(rally,speed,World.angle(cam.yaw-yaw)/dt,false,dt);
      }else driveRally(side,forward,dt,scale);
      speed=rally.speed;
    }else{
      if(Math.abs(side)>.09||Math.abs(forward)>.09){guide=null;cam.ride.arrived=null}
      if(!guide&&cam.ride.approach){dismount(true,true);return 0}
      let max=types[kind].speed;
      if(guide?.path){
        const limit=cam.ride.approach?3.05:kind==='cycle'?10.5:13.5;
        const {caps,index,distance,remaining}=guide;
        max=Math.min(limit,Math.sqrt(caps[index]**2+24*Math.max(0,distance-remaining[index]))+.3);
      }
      const throttle=guide?.index!=null?1:clamp(forward,-1,1);
      const goal=(throttle<0?.45:1)*throttle*max*(keys.has('slow')?.38:1);
      const accel=(goal*speed<0||!throttle||guide&&speed>goal?16:8)*dt;
      speed+=clamp(goal-speed,-accel,accel);
      if(guide?.path)routeMetres=followPath(dt,scale);
      else if(guide)guided(dt);
      else{
        const next=World.angle(cam.yaw+side*dt*(speed<-.12?-1:1)*(1.84-Math.abs(speed)*.061));
        if(safe(x,z,next,kind))cam.yaw=next;
        const run=speed*dt*scale,steps=Math.max(1,Math.ceil(Math.abs(run)/.12));
        const dx=run*Math.sin(cam.yaw)/steps,dz=-run*Math.cos(cam.yaw)/steps;
        for(let i=0;i<steps;i++){
          if(!rideable(cam.x+dx,cam.z+dz)){
            speed=0;cam.blocked=cam.steep=true;break;
          }
          if(!safe(cam.x+dx,cam.z+dz,cam.yaw,kind)){
            speed=0;cam.blocked=true;break;
          }
          cam.x+=dx;cam.z+=dz;
        }
      }
    }
    const distance=routeMetres??Math.hypot(cam.x-x,cam.z-z)/scale;
    if(!cam.ride)return distance;
    if(rally){
      const stopped=RoadPatrol.drive(dt,distance,assisted,rally);
      if(stopped){
        brake();Waypoint.clear();dismount(true,true);selected='bike';
        RoadPatrol.halt(stopped);return distance;
      }
    }
    if(Math.abs(speed)>.5&&performance.now()>resetAt){
      const k=-Math.expm1(-dt*3);orbit*=1-k;tilt*=1-k;
    }
    cam.y=World.footing(cam.x,cam.z)+1.62;cam.walked+=distance;
    cam.velocityX=(cam.x-x)/dt;cam.velocityZ=(cam.z-z)/dt;
    cam.flushRadius=5.2+Math.min(4,Math.abs(speed)*.45);
    const count=LiveRoom.self?LiveRoom.players.filter(p=>p.driver===driver).length:1+localSeats;
    const put=(id,t)=>{if(by(id).textContent!==t)by(id).textContent=t};
    put('tripSpeed',String(Math.round(Math.abs(speed)*3.6)));
    if(rally){
      RallyField.update(rally,dt);RallyField.hud(rally);
      put('rallySpeed',String(Math.round(Math.abs(speed)*3.6)));
      hud.classList.toggle('navigating',!!guide||!!Waypoint.planning);
    }
    if(Waypoint.planning)put('tripDetail','正在寻路 · '+Waypoint.goal.name);
    else if(guide?.path){
      const {station,gap,distance}=guide;
      const range=distance>=1000?(distance/1000).toFixed(1)+' km':Math.ceil(distance)+' m';
      // Only the leg to the interchange is loaded in the current scene.
      put('tripDetail',station.crossTo&&station.name!=='南门'?'沿路至南门 '+range+' → '+station.name:
        (cam.ride.approach?'步行 · ':'')+station.name+(gap>.01?'附近':'')+'　'+range);
    }else put('tripDetail',(cam.steep?'前方禁骑 · 可选沿路骑行绕路':cam.blocked?'请绕行':seat?'乘客':types[kind].name)+' · '+count+'/'+specs[kind].seats.length+' 人');
    by('summitRide').hidden=!!seat||(!mountain()&&!guide)||!!rally&&!guide;
    put('summitRide',guide?.path?'取消导航':guide?'取消巡航':atPeak()?'到站下车':'自动上山');
    put('tripWalk',cam.ride.approach?'停止带路':'下车');
    by('tripPortrait').hidden=!!cam.ride.approach;
    by('summitRide').setAttribute('aria-pressed',String(!!guide));
    World.project();return distance;
  }
  function dispose(){
    trailFX?.dispose();trailFX=null;
    for(const car of cars.values()){car.removeFromParent();car.userData.dispose()}
    cycles=borrowed=nearCycle=null;
    ride.hidden=true;cars.clear();lastTick=-1;container=null;riders=null;
  }
  function update(scene,t,people,online,quality){
    if(mountain()&&!online&&!parked&&(!cam.ride||cam.ride.approach))parking();
    const showBike=parked&&!online&&(cam.ride?.kind!=='bike'||!!cam.ride?.approach);
    if(mountain()&&!online&&!cycles)cycles=placeCycles();
    let closest=showBike&&bikeRange()<=2.6?bikeRange():Infinity;
    nearCycle=null;
    if(!online&&!cam.ride&&cycles)for(const point of cycles){
      const d=distanceTo(point);
      if(d<=3.2&&d<closest){nearCycle=point;closest=d}
    }
    const carDistance=!online&&here()?distanceTo(stoppedCar):Infinity;
    nearCar=carDistance<=reach&&carDistance<=closest&&(!stoppedCar.offRoad||RoadPatrol.evil);
    const near=!online&&eligible()&&(nearCar||Number.isFinite(closest)&&!walkOnly(cam.x,cam.z));
    if(ride.hidden===near)ride.hidden=!near;
    if(near){
      const text=nearCar?'上车':nearCycle?'骑单车':'骑车';
      if(ride.lastChild.nodeValue!==text)ride.lastChild.nodeValue=text;
    }
    if(!showBike&&carDistance>45&&!cam.ride&&!cars.size&&!people.some(p=>p.kind))return;
    if(!online){
      localSeats=0;
      for(const p of people){
        if(cam.ride&&!cam.ride.approach&&!p.team&&localSeats<specs[selected].seats.length-1){
          Object.assign(p,{kind:selected,driver:0,seat:++localSeats,x:cam.x,z:cam.z,yaw:cam.yaw,lift:0,stance:0,activity:'搭乘'});
        }else if(p.kind){
          Object.assign(p,{kind:null,driver:null,seat:0,lastX:cam.x+100});
        }
      }
    }
    const traveling=people.filter(p=>p.kind&&(quality!=='off'||!cam.ride));
    if(cam.ride&&!cam.ride.approach)traveling.push({...cam.ride,x:cam.x,z:cam.z,yaw:cam.yaw,team:LiveRoom.self?.team??0,mine:true,pose:0,skin:PeerDemo.skin});
    if(showBike&&bikeRange()<40)traveling.push({...parked,kind:'bike',team:0,driver:'park',parked:true});
    if(carDistance<=45)traveling.push(stoppedCar);
    if(!online&&cycles)for(const point of cycles){
      if(point===borrowed&&!cam.ride?.approach)continue;
      if(distanceTo(point)<27)traveling.push(point);
    }
    if(!container&&!traveling.length)return;
    if(!container){container=new T.Group();scene.add(container)}
    const live=new Set(),packed=[];
    for(const driver of traveling){
      if(driver.seat)continue;
      const {kind,team}=driver,own=!driver.parked&&cam.ride?.driver===driver.driver;
      const body=own?cam:driver;
      const {x,z,yaw}=body,dist=Math.hypot(x-cam.x,z-cam.z);
      if(dist>45)continue;
      const key=[driver.driver,kind,team].join('/');
      let vehicle=cars.get(key);
      if(vehicle&&kind==='wrc'&&(vehicle.userData.low!==RallyPaint.low()||vehicle.userData.rallyFinish!==(driver.finish||RallyPaint.active).key)){
        vehicle.removeFromParent();vehicle.userData.dispose();vehicle=null;
        trailFX?.dispose();trailFX=null;
      }
      if(!vehicle){
        vehicle=driver.finish?RallyPaint.withFinish(driver.finish,()=>VehicleModel.create(kind,team)):VehicleModel.create(kind,team);
        container.add(vehicle);cars.set(key,vehicle);
      }else if(kind!=='wrc'){
        const {x:lx,z:lz}=vehicle.position;
        vehicle.userData.roll((x-lx)*Math.sin(yaw)-(z-lz)*Math.cos(yaw));
      }
      live.add(key);
      if(kind==='wrc'&&driver.parked){
        if(vehicle.userData.atRest!==driver){
          const rest=RallyDrive.create();
          RallyField.ground(rest,driver,World.footing(x,z));
          vehicle.position.set(x,surface(x,z)+.018+rest.lift,z);
          vehicle.rotation.set(rest.slope,-yaw,rest.bank,'YXZ');
          vehicle.userData.drive(rest,0,true);
          vehicle.userData.atRest=driver;
        }
        continue;
      }
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const base=surface(x,z);
      if(kind==='wrc'&&rally){
        vehicle.userData.atRest=null;
        const run=(x-rally.lastX)*s-(z-rally.lastZ)*c;
        vehicle.position.set(x,base+.018+rally.lift,z);
        vehicle.rotation.set(rally.slope||0,-yaw,rally.bank||0,'YXZ');
        vehicle.userData.drive(rally,run);
        trailFX??=RallyTrail.create(scene,SceneQuality.level==='low',reduced.matches);
        trailFX.update(rally,x,vehicle.position.y,z,yaw);
        rally.lastX=x;rally.lastZ=z;
        continue; // The closed cockpit contains both helmets and the roll cage.
      }
      // A feeler beyond the rail samples the river below. Use the
      // supported side of the wheelbase instead of pitching into it.
      const slope=(dx,dz)=>{
        const a=surface(x+dx,z+dz)-base,b=base-surface(x-dx,z-dz);
        const front=Math.abs(a)<=.48,back=Math.abs(b)<=.48;
        return Math.atan(front&&back?(a+b)*.5:front?a:back?b:0);
      };
      vehicle.position.set(x,base+.018,z);
      vehicle.rotation.set(slope(s,-c),-yaw,slope(c,s),'YXZ');
      if(kind==='cycle'&&driver.parked&&!driver.checkedSeat&&cam.place===4&&Shushan.big){
        driver.checkedSeat=true;
        const seat=new THREE.Vector3(0,.837,.194).applyQuaternion(vehicle.quaternion).add(vehicle.position);
        driver.releaseBird=World.cycleSeat?.(driver,seat.toArray());
      }
      if(driver.parked)continue;
      for(const p of traveling){
        if(p.driver!==driver.driver)continue;
        const seat=specs[kind].seats[p.seat];if(!seat)continue;
        const pos=new T.Vector3(...seat).applyQuaternion(vehicle.quaternion).add(vehicle.position);
        packed.push({...p,x:pos.x,z:pos.z,yaw,pitch:0,lift:0,stance:0,gait:0,
          lod:dist<10?2:1,rider:{base:pos.y-seat[1],height:seat[1],pilot:!p.seat,bike:kind==='bike'||kind==='cycle',pedalPhase:vehicle.userData.pedalPhase}});
      }
    }
    for(const [id,car] of cars)if(!live.has(id)){container.remove(car);car.userData.dispose();cars.delete(id)}
    container.visible=live.size>0;
    if(!container.visible||!packed.length){riders?.hide();return}
    if(!riders)riders=PeerBody.create(container);
    if(t!==lastTick){riders.update(packed,surface);lastTick=t}
  }
  function blocks(ray){
    if(!container?.visible)return false;
    if(riders?.blocks(ray))return true;
    for(const car of cars.values()){
      for(const part of car.children){
        if(part.material.depthWrite&&ray.intersectObject(part,false).length)return true;
      }
    }
    return false;
  }
  function portrait(){
    if(cam.ride)brake();
    PeerDemo.portrait(true);
  }
  function stageCar(root,shot,list,kind,spot){
    const high=atPeak(),count=list.length;
    if(!spot&&!mountain())spot=cam;
    const {x:cx,z:cz,yaw:angle}=spot||{x:high?-44.6:.12,z:high?0:12.6,yaw:high?Math.PI/2:.04};
    const c=Math.cos(angle),s=Math.sin(angle);
    const order=[...list].sort((a,b)=>a.team-b.team);
    const lane=2.02;
    const width=Math.max(4.62,lane+.823*count+.87);
    const h=Math.max(2.77,width/(count>4?2.12:1.78)),d=Math.max(5.1,width*1.04);
    const look=surface(cx,cz)+(high?1.14:1.03);
    shot.aspect=width/h;shot.zoom=1;shot.fov=Math.atan(h/(2*d))*360/Math.PI;
    shot.position.set(cx-d*s,look+d*(high?.232:.095),cz+d*c);
    shot.lookAt(cx,look,cz);
    const local=(u,v)=>[cx+c*u+s*v,cz+s*u-c*v];
    const [x,z]=local(-count*.398,.08);
    const car=VehicleModel.create(kind,list[0].team);
    car.position.set(x,surface(x,z)+.008,z);
    car.rotation.y=Math.PI-1.1-angle;
    root.add(car);
    return order.map((p,i)=>{
      const [x,z]=local(lane*.5+.81*(i-(count-1)*.5),-.13+.05*Math.abs(i-count/2));
      return {...p,x,z,yaw:Math.atan2(shot.position.x-x,z-shot.position.z),pitch:0,lift:0,gait:0,stance:0,posed:true};
    });
  }
  function key(code){
    if(rally&&['q','e','m'].includes(code))RallyField.shift(rally,code==='e'?1:code==='q'?-1:0);
    else if(code===' ')brake();
    else if(code==='n')document.getElementById('minimap').click();
    else if(code==='p')portrait();
    else if(code==='g')toPeak();
  }
  RallyField.controls(()=>rally,dir=>RallyField.shift(rally,dir));
  button.onclick=menu;
  by('tripWalk').onclick=walk;by('tripBrake').onclick=brake;
  by('summitRide').onclick=toPeak;by('tripPortrait').onclick=portrait;
  // An off-road car can stay in the scene, but normal ignition will
  // require recalling it on a road first. Never strand the driver if all
  // door exits have become blocked while the settings panel was open.
  function endFreeDrive(){if(rally)dismount(true,true,cam.yaw,true)}
  return {blocks,menu,endFreeDrive,parkForShuttle(){if(rally)leaveCar(cam);dismount(true,true)},resume,navigate,rideTrail,get viewYaw(){return cam.ride?(rally?.viewYaw??cam.yaw)+orbit:cam.yaw},get trip(){return guide?.path?guide:null},pickBike,visit,step,key,reset,brake,dispose,update,receive,chase,pan,previews,stageCar,atPeak,kinds,
    surface,blocksStep,atCar,get rally(){return rally},get chosen(){return borrowed?'cycle':selected==='wrc'?'wrc':'bike'},get parked(){return !!parked||stoppedCar?.place===cam.place},get fleet(){return container},get cruise(){return !!guide}};
})();
