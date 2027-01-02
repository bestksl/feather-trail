// Keep a single nearby animal in the walking scene. A long trail has several
// possible encounters, but they are never a line of pins across the view.
const FieldInsects=(()=>{
  const T=THREE,near=3.2,show=9;
  let site,scene,sites=[],current=null,seeking=null,searching=false;
  const range=(p,cam)=>Math.hypot(p.x-cam.x,p.z-cam.z);
  const projected=new T.Vector3();
  // The walking scene stays clean until the macro kit is selected.
  let cue,lowerGaze;
  function label(text,u,v){
    if(cue.dataset.tip!==text)cue.dataset.tip=text;
    if(cue.hidden)cue.hidden=false;
    if(cue.u!==u||cue.v!==v){
      cue.u=u;cue.v=v;
      cue.style.transform='translate('+u+'px,'+v+'px)';
    }
  }
  function direction(cam){
    // Only an explicit field-guide selection should leave a bearing. Never
    // point at a different species just because it is closer to the trail.
    if(!seeking||hold||travel||!$('toast').hidden){cue.hidden=true;return}
    const d=World.metres(range(seeking,cam));
    const {az,el}=World.bearing(seeking.x,seeking.y+seeking.height,seeking.z);
    const turn=Math.round(az*4/Math.PI);
    const arrow=turn===0&&el<-.18?'向下看':turn===0&&el>.18?'向上看':
      ['前方','右前方','右侧','右后方','后方','左后方','左侧','左前方'][(turn+8)%8];
    const distance=d>1000?(d/1000).toFixed(1)+' 公里':(d<10?d.toFixed(1):Math.round(d))+' 米';
    if(!cue.classList.contains('bearing'))cue.classList.add('bearing');
    label(MacroField.species[seeking.id].name+' · '+arrow+' '+distance,Math.round(cam.w/2),Math.round(cam.h*.22));
  }
  function guide(cam){
    if(!searching)return;
    const s=current;
    if(cam.ride||cam.aboard||cam.binocular){cue.hidden=true;return}
    if(!s?.root.visible||seeking&&s.point!==seeking||World.screened(s.point.x,s.point.z))return direction(cam);
    s.bug.root.getWorldPosition(projected).project(World.field.camera);
    const {x,y,z}=projected;
    if(Math.abs(z)>=1||Math.abs(x)>.96||Math.abs(y)>.94)return direction(cam);
    const d=range(s.point,cam),close=d<=near;
    const u=Math.round(cam.w*(1+x)*.5),v=Math.round(cam.h*(1-y)*.5);
    const text=close?'点按举镜':'靠近 · '+World.metres(d).toFixed(1)+' 米';
    if(cue.classList.contains('bearing'))cue.classList.remove('bearing');
    label(text,u,v);
  }
  // Keep the same leaf, contact point, limbs and size at every focal length.
  // Only subpixel features (cornea, hairs, dew) are added as we approach.
  function refine(s){
    if(s!==current||s.bug.detailed)return;
    s.bug.refine();
    for(const mesh of s.plant.children)mesh.visible=true;
  }
  function fieldAppearance(s,d){
    if(s.bug.detailed||s.warming||!(searching||d<1.65||World.cam.mm>World.wide*1.35))return;
    s.warming=true;
    const work=()=>refine(s);
    if(window.requestIdleCallback)requestIdleCallback(work,{timeout:160});
    else requestAnimationFrame(work);
  }
  function gaze(cam){
    // The first drag, lift or gyro update takes precedence over the hint.
    if(hold||travel||pointers.size||cam.pitch!==lowerGaze.last){lowerGaze=null;return}
    const f=reduced.matches?1:Math.min(1,(performance.now()-lowerGaze.start)/230);
    cam.pitch=lowerGaze.from+(-.42-lowerGaze.from)*f*f*(3-2*f);
    World.project();lowerGaze.last=cam.pitch;
    if(f===1)lowerGaze=null;
  }
  function search(on,keepAim=false){
    if(on&&cam.bio){toast('收回设备后可寻找昆虫');return}
    if(on!==searching&&(hold||travel))releaseAll();
    searching=on;
    CameraKit.fieldMacro(on);
    AutoShot.suspend(on);
    if(!on)seeking=null;
    lowerGaze=null;
    const hud=document.getElementById('camera'),swap=document.getElementById('macroOpen');
    if(!cue){
      cue=document.createElement('span');cue.id='macroCue';
      cue.setAttribute('aria-hidden','true');hud.append(cue);
    }
    cue.hidden=true;
    hud.classList.toggle('searchingInsects',on);
    if(on&&World.cam.thermal)KitSwap.heat(false);
    if(on){
      Atlas.hideNote();hideTips();
      const from=World.cam.pitch;
      if(!keepAim&&from>-.34)lowerGaze={from,last:from,start:performance.now()};
      toast(touchDisplay.matches?'举镜取景 · 点昆虫拍特写':'右键或 F 举镜 · 点击昆虫拍特写',2400);
    }
    swap.title=on?'选择装备 · 当前为微距套装':'选择装备';
    gripState(false);
  }
  function clear(){
    if(!current)return;
    current.root.removeFromParent();
    current.bug.root.removeFromParent();
    current.bug.dispose();
    MacroStage.free(current.root);
    current=null;
  }
  function dispose(){
    if(searching)search(false);
    for(const point of sites)if(point.host){
      point.host.removeFromParent();MacroStage.free(point.host);point.host=null;
    }
    clear();scene=null;sites=[];seeking=null;
  }
  function visit(place,map){
    dispose();site=place;scene=map;
    sites=InsectSites.layout(place);
    sites.forEach((p,i)=>p.rotation=.23*Math.sin(([2,1,3,0,4][i]??i)*4.5+site));
  }
  function neighbouringPlants(cam){
    // Passing a different flower must not pull the first one out of the
    // ground. Build at most one lightweight neighbouring stem per frame.
    let next,closest=show+4;
    for(const p of sites){
      const d=range(p,cam),active=current?.point===p&&current.root.visible;
      if(p.host)p.host.visible=!active&&d<show+4;
      else if(!active&&d<closest){closest=d;next=p}
    }
    if(!next)return;
    const p=next,host=p.host=MacroStage.perch(site,p.id,p.rotation,p,true);
    host.position.set(p.x,p.y+p.height,p.z);
    host.scale.setScalar(.001);host.rotation.y=p.yaw+p.rotation;
    scene.add(host);
  }
  function place(p){
    clear();
    const root=new T.Group();
    // Model units are millimetres. The perch and insect share the same frame.
    root.position.set(p.x,p.y+p.height,p.z);
    root.scale.setScalar(.001);root.rotation.y=p.yaw;
    root.name='field-insect';root.userData.id=p.id;
    scene.add(root);
    current=MacroStage.makeSpot(root,site,p.id,new T.Vector3(),p.rotation,undefined,p);
    Object.assign(current,{root,point:p,start:p.start??null,depart:p.depart});
    root.updateMatrixWorld(true);
  }
  function nearest(cam){
    if(seeking&&range(seeking,cam)<show)return seeking;
    let closest;
    for(const p of sites)if(!closest||range(p,cam)<range(closest,cam))closest=p;
    if(!closest)return;
    // A short hysteresis avoids swapping animals on every footstep at a boundary.
    const old=current?.point;
    if(!old)return closest;
    if(old!==closest&&cam.mm>World.wide*1.35&&target(undefined,undefined,true))return old;
    const limit=range(closest,cam)<=near?near:show;
    return range(old,cam)<range(closest,cam)+.55&&range(old,cam)<=limit?old:closest;
  }
  function seek(id){
    seeking=sites.find(s=>s.id===id)||null;
    search(true);
    if(seeking){
      const cam=World.cam,d=range(seeking,cam);
      const angle=World.bearing(seeking.x,cam.y,seeking.z).az;
      const dir=['前方','右前方','右侧','右后方','后方','左后方','左侧','左前方'][(Math.round(angle*4/Math.PI)+8)%8];
      toast(MacroField.species[id].name+' · '+dir+' '+World.metres(d).toFixed(1)+' 米 · '+(d>near?'走近后点按举镜':'对准后点按举镜'),4000);
    }
  }
  // Only used on an empty long-lens focus point. Feather the transition
  // so a butterfly passing the edge cannot pull focus across the frame.
  function focusDistance(x,y,fallback){
    if(!current?.root.visible||World.cam.pitch>-.06)return fallback;
    const {camera}=World.field,{w,h}=World.cam;
    current.bug.root.getWorldPosition(projected).applyMatrix4(camera.matrixWorldInverse);
    const depth=-projected.z;
    if(depth<=0||depth>=fallback)return fallback;
    projected.applyMatrix4(camera.projectionMatrix);
    const d=Math.hypot((projected.x+1)*w/2-x,(1-projected.y)*h/2-y)/h;
    if(d>=.16||World.screened(current.point.x,current.point.z))return fallback;
    const u=Math.min(1,(.16-d)/.1);
    return fallback+(depth-fallback)*u*u*(3-2*u);
  }
  function target(x=World.cam.w/2,y=World.cam.h/2,allowDistant=false){
    if(!current?.root.visible||range(current.point,World.cam)>(allowDistant?show:near))return false;
    current.bug.root.getWorldPosition(projected).project(World.field.camera);
    const {w,h}=World.cam;
    return Math.abs(projected.z)<1&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1&&
      Math.hypot((projected.x+1)*w/2-x,(1-projected.y)*h/2-y)<h*.23&&
      !World.screened(current.point.x,current.point.z);
  }
  function step(cam,t){
    if(!scene)return;
    if(searching&&(cam.ride||cam.aboard||LiveRoom.self))search(false);
    if(lowerGaze)gaze(cam);
    const p=nearest(cam);
    if(p&&range(p,cam)<show&&current?.point!==p){
      if(current)remember();
      place(p);
    }
    if(current){
      current.root.visible=range(current.point,cam)<show;
      if(current.root.visible){
        InsectMotion.tick(current,t,false);
        fieldAppearance(current,range(current.point,cam));
      }
    }
    neighbouringPlants(cam);
    guide(cam);
  }
  function remember(){
    const p=current.point;
    p.start=current.start;p.depart=current.depart;
  }
  function nearby(x,y){
    if(!current||range(current.point,World.cam)>near||!target(x,y))return null;
    if(searching)search(false);
    seeking=null;
    return current;
  }
  function next(d){
    const route=MacroField.routes[site];
    return route[(route.indexOf(current.id)+d+route.length)%route.length];
  }
  return {visit,dispose,step,seek,nearby,refine,next,search,target,focusDistance,get searching(){return searching},
    get current(){return current},get seeking(){return seeking}};
})();
