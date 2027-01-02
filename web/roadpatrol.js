// The driving pledge is enforced before ignition and at region hand-offs.
// There is no speed camera on a bike, a passenger seat, or a ferry.
const RoadPatrol=(()=>{
  const rule=ForestPass,by=id=>document.getElementById(id);
  const time=ms=>new Date(ms).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const line='仅限沿路驾驶，保护草木和鸟类。观鸟点限速 30 km/h。';
  const badge='<svg viewBox="0 0 52 58" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">'+
    '<path d="M26 2 49 10v17q0 19-23 29Q3 46 3 27V10Z"/><path d="M26 8 43 14v13q0 14-17 22Q9 41 9 27V14Z" opacity=".42"/>'+
    '<path d="M26 15 16 28h5l-7 9h24l-7-9h5ZM26 35v8M12 18l4 1m20 0 4-1"/></svg>';
  let trip=null,stop=null,receiptTimer=null,external=false;
  // A local sandbox for one player in this tab. Keep the signed permit,
  // any active receipt and all server timestamps completely separate.
  let modeKey=null,freeDrive=false;
  function evil(){
    const key=FieldAccount.key('wrc-evil-v1');
    if(modeKey!==key){
      modeKey=key;freeDrive=false;
      try{freeDrive=sessionStorage.getItem(key)==='on'}catch{}
    }
    return freeDrive&&!LiveRoom.self&&!BirdRace.running;
  }
  function setEvil(on){
    if(on===evil()||on&&(LiveRoom.self||BirdRace.running))return;
    freeDrive=on;
    try{if(on)sessionStorage.setItem(modeKey,'on');else sessionStorage.removeItem(modeKey)}catch{}
    if(!FieldDrive.rally)return;
    // Never transfer a pending four-second timer, a too-fast cruise,
    // a loose pedal or an unsigned drive into the other rule set.
    FieldDrive.brake();
    if(on){
      reset();
      RallyField.setTerrain(FieldDrive.rally,true);
    }else{
      FieldDrive.endFreeDrive();
      Waypoint.pause();
    }
  }
  function describe(){
    if(evil())return {label:'自由驾驶',note:'邪恶模式 · 可驶离道路，护林员不拦车。自动导航仍沿道路行驶。',held:false};
    const p=rule.read(),held=rule.left(p);
    return held?{label:'查看扣车单',note:'护林站暂扣全部 WRC，'+time(rule.until(p))+' 自动归还。可改骑小电驴。',held:true}:
      {label:p.signed?'上车点火':'查看并签署',note:p.signed?line:'首次点火请签护林协议。仅限沿路驾驶，观鸟点限速 30 km/h。',held:false};
  }
  function receipt(p,back){
    const exact=rule.until(p);
    panel('车辆暂扣单','护林站 · 许川',
      '<div class="pledgeSheet depot"><div class="passSeal">'+badge+'</div><div><small>全部 WRC 车型 · 暂扣 24 小时</small>'+
      '<h3 id="depotTime"></h3><p>归还时间　'+time(exact)+'</p></div></div>'+
      '<p class="permitLine">静护区内持续超速。换地图和换车型不会重置时间。可以步行、骑车或搭乘观光车，巡护进度和勋章照常保留。</p>'+
      '<button class="primary" id="toGarage">返回车库</button>','permitPanel',back);
    const clock=by('depotTime'),button=by('toGarage');
    button.onclick=back;
    clearTimeout(receiptTimer);
    function update(){
      if(!dialog.open||!clock.isConnected)return;
      const ms=rule.left(p);
      clock.textContent=ms?'剩余 '+rule.label(ms):'车辆已归还';
      if(!ms){button.textContent='回车库取车';return}
      receiptTimer=setTimeout(update,Math.min(1000,ms));
    }
    update();
  }
  function pledge(accept,back){
    const shared=rule.shared();
    panel('林区行车协议','护林员 · 许川',
      '<div class="pledgeSheet"><div class="passSeal">'+badge+'</div><div><small>山湖护林站　/　WRC</small><h3>把路留给车，把林子留给鸟</h3>'+
      '<p>只在道路上行驶，礼让行人，不压草、不追鸟。</p></div></div>'+
      '<p class="permitLine">观鸟点周围 48 米内限速 <b>30 km/h</b>。提示出现后仍连续超速 <b>4 秒</b>，护林员将拦停并暂扣全部 WRC <b>24 小时</b>。减速至限速内即可解除预警。</p>'+
      '<label class="passAgree"><input type="checkbox" id="ecoAgree"><span>我已阅读，承诺文明驾驶、爱护环境</span></label>'+
      '<div class="passSignature"><div><small>'+(shared?'随账号保存':'保存在本机')+' · 游戏内签署</small><b id="ecoDriver"></b></div>'+
      '<button class="primary" id="ecoSign" disabled>签署并点火</button></div><span id="passError" role="status"></span>',
      'permitPanel',back);
    const yes=by('ecoAgree'),sign=by('ecoSign');
    by('ecoDriver').textContent=FieldAccount.user?.name||'游客巡护员';
    yes.onchange=()=>sign.disabled=!yes.checked;
    sign.onclick=()=>{if(yes.checked&&!sign.disabled)accept(sign)};
  }
  function request(start,back,door=null){
    if(evil()){
      if(cam.ride||cam.aboard||cam.bio||door&&!door.current())return;
      if(!start()){
        const note='这里放不下赛车，请移到开阔的平地。';
        if(door)toast(note);else by('driveGuide').textContent=note;
      }
      return;
    }
    const identity=rule.slot();
    const run=async(button,action)=>{
      const original=button.textContent;
      const selected=()=>action==='sign'||dialog.querySelector('[data-car=wrc]')?.getAttribute('aria-pressed')==='true';
      const direct=door&&action==='check';
      const current=()=>button.isConnected&&(direct?!dialog.open&&door.current():dialog.open&&selected())&&
        rule.slot()===identity&&!cam.ride&&!cam.aboard&&!cam.bio&&!LiveRoom.self&&!BirdRace.running;
      if(button.disabled||!current())return;
      button.disabled=true;
      if(!direct&&rule.shared())button.textContent='核对中…';
      try{
        const p=rule.shared()?await rule.sync(action):action==='sign'?rule.sign():rule.read();
        if(!current())return;
        if(rule.left(p)){receipt(p,back);return}
        if(!p.signed){pledge(b=>run(b,'sign'),back);return}
        if(!start()){
          back();
          dialog.querySelector('[data-car=wrc]')?.click();
          by('driveGuide').textContent='WRC 仅限道路行驶。请在较宽的路段上车，协议已保存。';
        }
      }catch{
        if(current()){
          const message='护林站暂时无法核对，请重试。其他载具可照常使用。';
          if(direct)toast(message);else (by('passError')||by('driveGuide')).textContent=message;
        }
      }finally{
        if(button.isConnected){
          // The player may have switched to a camera while the permit was checked.
          if(!direct&&selected())button.textContent=original;
          button.disabled=action==='sign'&&!by('ecoAgree')?.checked;
        }
      }
    };
    const p=rule.read();
    if(rule.left(p)){
      receipt(p,back);
      if(p.pending&&rule.shared())rule.sync().catch(()=>{});
      return;
    }
    run(door?.button||by('mountCar'),'check');
  }
  // Cross-region transitions are a continuation of an authorized drive.
  // They must not mount an unsigned or impounded vehicle on a new map.
  function allowed(){
    if(LiveRoom.self||BirdRace.running)return false;
    if(evil())return true;
    const p=rule.read();
    return !!p.signed&&!rule.left(p);
  }
  function enter(){
    reset();
    if(evil())return;
    const id=cam.place;
    const pins=id===4||id===5?Shushan.stations:id===6?Ferry.stops[Ferry.port].map((_,i)=>Ferry.station(i)):Trail.parks[id]?.stations||[];
    trip={near:rule.reserve(pins,ParkRoute.units(id)),over:0,peak:0,caption:null,identity:rule.slot()};
    external=false;
    if(rule.shared())trip.refresh=setInterval(checkDriver,90000);
    by('ecoLimit').hidden=true;
  }
  function reset(){
    if(trip?.refresh!=null)clearInterval(trip.refresh);
    trip=null;by('ecoLimit').hidden=true;
  }
  // A second signed-in device may have been stopped while this one was
  // already driving. Check only during that drive, never in a render frame.
  function checkDriver(){
    const run=trip;
    if(!run||run.checking||!rule.shared()||document.hidden)return;
    if(rule.slot()!==run.identity){external=true;return}
    run.checking=true;
    rule.sync().then(p=>{
      if(run===trip&&(!p.signed||rule.left(p)))external=true;
    }).catch(()=>{}).finally(()=>{run.checking=false});
  }
  // Apply the quiet zone caps *before* the route's braking pass. Skip dense
  // intermediate knots when checking station limits on long approaches.
  function limitRoute(path,remaining,caps){
    if(!trip)return;
    let first=0,last=false;
    for(let i=0;i<path.length;i++){
      if(i!==path.length-1&&first!==i&&remaining[first]-remaining[i]<1.6)continue;
      const [x,z]=path[i],quiet=trip.near(x,z);
      if(quiet||last)for(let j=first;j<=i;j++)caps[j]=Math.min(caps[j],rule.limit/3.6);
      last=quiet;first=i;
    }
  }
  function warn(q,auto,edge){
    const el=by('ecoLimit'),f=trip;
    const text=edge?(edge>0?'已到路沿 · 请倒车':'已到路沿 · 请前进'):f.over?'减速 · '+Math.max(1,Math.ceil(rule.grace-f.over))+' 秒后拦停':
      q?(auto?'自动缓行':'观鸟点 · 慢行'):'';
    if(text===f.caption)return;
    f.caption=text;el.hidden=!text;
    el.classList.toggle('caution',f.over>0);
    el.classList.toggle('edge',edge);
    el.lastChild.textContent=text;
  }
  function drive(dt,metres,auto,r){
    if(!trip)return;
    if(external){
      external=false;
      const p=rule.read();
      if(rule.slot()!==trip.identity||!p.signed||rule.left(p))return {receipt:p,remote:true};
    }
    const kmh=Math.round(Math.abs(r.speed)*3.6),manual=!auto&&!cam.blocked&&!document.hidden;
    const q=trip.near(cam.x,cam.z)?1:0;
    if(rule.tick(trip,dt,q,kmh,metres,manual))return {receipt:rule.intercept(q,trip.peak),zone:q};
    warn(q,auto,cam.blocked&&r.edge);
    return null;
  }
  function reconnect(){
    if(!rule.shared())return;
    const p=rule.read();
    if(p.pending&&rule.left(p))rule.sync().catch(()=>{});
  }
  window.addEventListener('online',()=>{if(trip)checkDriver();else reconnect()});
  document.addEventListener('visibilitychange',()=>{if(trip&&!document.hidden)checkDriver()});
  function changed(e){
    if(!trip||e?.key&&e.key!==trip.identity)return;
    external=true;
  }
  window.addEventListener('storage',changed);
  window.addEventListener('pageshow',e=>{changed(e);if(e.persisted)checkDriver()});
  document.addEventListener('visibilitychange',changed);
  // The ranger and stationary car are a short staged view of the exact
  // stopping point. No traffic agents are simulated during ordinary play.
  function stage(){
    const root=new THREE.Group();
    const {x,z,yaw}=cam,base=World.footing(x,z);
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    const point=(u,v)=>({x:x+sin*u+cos*v,z:z-cos*u+sin*v});
    const ground=p=>World.footing(p.x,p.z);
    let actor,eye,quality=-Infinity;
    for(const side of [1,-1])for(const forward of [1,-1])for(const span of [3.75,3.2,2.85]){
      const p=point(span*forward,side*.84),e=point(forward*.64,side*3.25);
      if(!World.clear(p.x,p.z,.27))continue;
      const score=(World.clear(e.x,e.z,.22)?4:0)+(forward>0?2:0)-Math.abs(ground(p)-base)*4-Math.abs(ground(e)-base)+span*.2;
      if(score>quality){quality=score;actor=p;eye=e}
    }
    actor??=point(2.8,.7);eye??=point(.6,3.05);
    const target={...actor,id:4,pose:4,lod:2,skin:'pine',duty:'warden',gait:0,signal:0,step:0,look:0,pitch:0,
      yaw:Math.atan2(eye.x-actor.x,actor.z-eye.z)};
    const mesh=VehicleModel.create('wrc',0);
    mesh.rotation.y=-yaw;mesh.position.set(x,FieldDrive.surface(x,z)+.018,z);root.add(mesh);
    const body=PeerBody.create(root,1);
    World.field.scene.add(root);
    const focus={x:actor.x*.78+x*.22,z:actor.z*.78+z*.22};
    return {root,mesh,body,target,eye,focus,base:ground(actor),eyeY:Math.max(ground(eye)+1.47,base+1.48),start:performance.now(),last:-1};
  }
  function end(){
    if(!stop)return;
    const f=stop;stop=null;
    camera.classList.remove('parkInspection');
    if(f.root){
      f.root.removeFromParent();f.mesh.removeFromParent();f.mesh.userData.dispose();
      f.root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
    }
    World.project();
  }
  function frame(view){
    const {eye,eyeY,focus,base}=stop;
    view.position.set(eye.x,eyeY,eye.z);
    view.fov=cam.w<cam.h?67:47;view.zoom=1;
    view.lookAt(focus.x,base+.63,focus.z);
  }
  function animate(t){
    if(!stop)return false;
    if(!dialog.open||!dialog.classList.contains('parkStop')){end();return false}
    const age=Math.max(0,t-stop.start)/1000;
    if(stop.last>=0&&(t-stop.last<50||stop.finished))return false;
    const actor=stop.target;
    actor.step=age*3;actor.look=.05*Math.sin(age*3);
    actor.signal=reduced.matches?1:Math.min(1,.34+age*1.65);
    stop.body.update([actor],World.footing);
    stop.last=t;stop.finished=age>=1.35||reduced.matches;
    World.project();
    return true;
  }
  function halt(info){
    const r=info.receipt;
    if(!rule.left(r)){toast('行车状态已变更，请从车库重新出发。');return}
    if(info.remote||dialog.open){toast('护林站暂扣中 · '+time(rule.until(r))+' 归还');return}
    panel('护林员 · 许川','静护区',
      '<section class="stopNotice"><div><small>观鸟点附近连续超速 4 秒 · 限速 30 km/h</small><h3>请停车，让鸟儿安心栖息。</h3>'+
      '<p>全部 WRC 暂扣 24 小时，'+time(rule.until(r))+' 自动归还。还可以骑车游览。</p></div>'+
      '<button class="primary" id="parkAcknowledge">下车步行</button></section>','parkStop');
    by('parkAcknowledge').onclick=()=>dialog.close();
    stop=stage();camera.classList.add('parkInspection');
    dialog.addEventListener('close',end,{once:true});
    animate(performance.now());
  }
  return {get evil(){return evil()},setEvil,describe,reconnect,request,allowed,enter,reset,limitRoute,drive,halt,frame,animate,end,
    get inspecting(){return !!stop},get speeding(){return !!trip?.over},get locked(){return !evil()&&!!rule.left(rule.read())}};
})();
