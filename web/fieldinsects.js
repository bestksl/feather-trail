// Keep a single nearby animal in the walking scene. A long trail has several
// possible encounters, but they are never a line of pins across the view.
const FieldInsects=(()=>{
  const T=THREE,near=3.2,show=5.8;
  let site,scene,sites=[],current=null,seeking=null;
  let hint,marker,seen=null,until=0,lastHint=-Infinity,previous=null;
  const range=(p,cam)=>Math.hypot(p.x-cam.x,p.z-cam.z);
  const projected=new T.Vector3();
  const directions=['前方','右前方','右侧','右后方','身后','左后方','左侧','左前方'];
  function clear(){
    if(!current)return;
    current.root.removeFromParent();
    current.bug.root.removeFromParent();
    current.bug.dispose();
    MacroStage.free(current.root);
    current=null;
  }
  function dispose(){
    clear();scene=null;sites=[];seeking=seen=previous=null;
    if(hint)hint.hidden=true;
  }
  function visit(place,map){
    dispose();site=place;scene=map;lastHint=-Infinity;
    sites=InsectSites.layout(place);
    if(!hint){
      hint=document.createElement('button');
      hint.id='insectHint';hint.type='button';hint.hidden=true;
      hint.innerHTML=icon('butterfly')+'<span></span><small></small>';
      hint.onclick=()=>{
        if(seeking&&range(seeking,World.cam)>near){cancel();return}
        Macro.switchToMacro();
      };
      marker=document.createElement('span');marker.id='insectMark';marker.hidden=true;
      marker.setAttribute('aria-hidden','true');
      document.getElementById('camera').append(hint,marker);
    }
  }
  function place(p){
    clear();
    const root=new T.Group();
    // Stems are 280 mm long. Keep a section in the soil on sloping banks.
    root.position.set(p.x,p.y+(MacroField.species[p.id].kind==='bark'?.105:.235),p.z);
    root.scale.setScalar(.001);root.rotation.y=p.yaw;
    root.name='field-insect';root.userData.id=p.id;
    scene.add(root);
    const index=MacroField.routes[site].indexOf(p.id);
    current=MacroStage.makeSpot(root,site,p.id,new T.Vector3(),.23*Math.sin([2,1,3,0,4][index]*4.5+site));
    Object.assign(current,{root,point:p,start:p.start??null,depart:p.depart});
    root.updateMatrixWorld(true);
  }
  function nearest(cam){
    let closest;
    for(const p of sites)if(!closest||range(p,cam)<range(closest,cam))closest=p;
    if(!closest)return;
    if(seeking&&range(seeking,cam)<=near)return seeking;
    // A short hysteresis avoids swapping animals on every footstep at a boundary.
    const old=current?.point;
    if(!old)return closest;
    const limit=range(closest,cam)<=near?near:show;
    return range(old,cam)<range(closest,cam)+.55&&range(old,cam)<=limit?old:closest;
  }
  function cancel(){
    seeking=null;
    if(hint)hint.hidden=true;
  }
  function seek(id){
    seeking=sites.find(s=>s.id===id)||nearest(World.cam);
    if(seeking)indicate(seeking,World.cam,true);
  }
  function indicate(p,cam,explicit){
    const distance=range(p,cam),az=World.angle(Math.atan2(p.x-cam.x,cam.z-p.z)-cam.yaw);
    const side=distance<.35?'脚边':directions[(Math.round(az*4/Math.PI)+8)%8];
    const reachable=distance<=near;
    const name=explicit?MacroField.species[p.id].name:
      current?.airborne?'有虫低飞':({bark:'树皮上有动静',leaf:'叶间有动静',reed:'苇叶间有动静'}[MacroField.species[p.id].kind]||'花间有动静');
    const text=name+' · '+side+' '+(distance<10?distance.toFixed(1):Math.round(distance))+' m';
    const action=reachable?'微距':'取消';
    const label=hint.querySelector('span'),key=hint.querySelector('small');
    if(label.textContent!==text)label.textContent=text;
    if(key.textContent!==action)key.textContent=action;
    hint.hidden=false;
    // One small ring when the actual animal is in view. Keep it out of
    // the image buffer, and never pin off-screen subjects to an edge.
    marker.hidden=true;
    if(!reachable||current?.point!==p)return;
    current.bug.root.getWorldPosition(projected).project(World.field.camera);
    if(Math.abs(projected.z)>1||Math.abs(projected.x)>.94||Math.abs(projected.y)>.9)return;
    marker.style.left=(50+50*projected.x)+'%';
    marker.style.top=(50-50*projected.y)+'%';
    marker.hidden=false;
  }
  function updateHint(cam,t){
    if(!hint)return;
    const busy=!ready||hold||travel||cam.ride||cam.aboard||LiveRoom.self||dialog.open||
      KitSwap.busy||glance||Scouting.active||!$('atlas').hidden;
    if(busy){hint.hidden=true;return}
    if(seeking){indicate(seeking,cam,true);return}
    if(seen&&range(seen,cam)>show)seen=null;
    const p=current?.point;
    if(!p||range(p,cam)>near){hint.hidden=true;return}
    const az=World.angle(Math.atan2(p.x-cam.x,cam.z-p.z)-cam.yaw);
    if(Math.abs(az)>1.25||cam.pitch>.29){hint.hidden=true;return}
    if(seen!==p&&t>1.2&&t-lastHint>18){
      seen=p;lastHint=t;until=t+6;
    }
    if(p===seen&&t<until)indicate(p,cam,false);
    else hint.hidden=true;
  }
  function step(cam,t){
    if(!scene)return;
    const p=nearest(cam);
    if(p&&range(p,cam)<show&&current?.point!==p){
      if(current)remember();
      place(p);
    }
    if(current){
      current.root.visible=range(current.point,cam)<show;
      if(current.root.visible)InsectMotion.tick(current,t,false);
    }
    updateHint(cam,t);
  }
  function remember(){
    const p=current.point;
    p.start=current.start;p.depart=current.depart;
  }
  function nearby(){
    const p=seeking||nearest(World.cam);
    if(!p||range(p,World.cam)>near)return null;
    if(current?.point!==p){
      if(current)remember();
      place(p);
    }
    seen=p;until=0;previous=p;cancel();
    return current;
  }
  function next(d){
    const route=MacroField.routes[site];
    const i=route.indexOf((previous||current?.point)?.id);
    return route[(i+d+route.length)%route.length];
  }
  return {visit,dispose,step,seek,nearby,cancel,next,get current(){return current},get seeking(){return seeking}};
})();
