// Keep a single nearby animal in the walking scene. A long trail has several
// possible encounters, but they are never a line of pins across the view.
const FieldInsects=(()=>{
  const T=THREE,near=3.2,show=9;
  let site,scene,sites=[],current=null,seeking=null,searching=false;
  const range=(p,cam)=>Math.hypot(p.x-cam.x,p.z-cam.z);
  const projected=new T.Vector3();
  // The walking scene stays clean until the macro kit is selected.
  let cue;
  function guide(cam){
    if(!searching)return;
    const s=current;
    if(!s?.root.visible||cam.ride||cam.aboard||cam.binocular||World.screened(s.point.x,s.point.z)){
      cue.hidden=true;return;
    }
    s.bug.root.getWorldPosition(projected).project(World.field.camera);
    const {x,y,z}=projected;
    if(Math.abs(z)>=1||Math.abs(x)>.96||Math.abs(y)>.94){cue.hidden=true;return}
    const d=range(s.point,cam),close=d<=near;
    const u=Math.round(cam.w*(1+x)*.5),v=Math.round(cam.h*(1-y)*.5);
    const text=close?'点昆虫进特写':'靠近 · '+World.metres(d).toFixed(1)+' 米';
    if(cue.dataset.tip!==text)cue.dataset.tip=text;
    if(cue.hidden)cue.hidden=false;
    if(cue.u!==u||cue.v!==v){
      cue.u=u;cue.v=v;
      cue.style.transform='translate('+u+'px,'+v+'px)';
    }
  }
  function fieldAppearance(s,d){
    const size=Insects.sizes[s.id];
    const moving=s.airborne||s.phase==='爬行';
    const gain=(moving?.14:0)+(searching?.22:0);
    const zoom=Math.max(1,World.cam.mm/World.wide);
    // Give small subjects a readable silhouette against litter. Keep this
    // aid independent of zoom so the insect grows naturally on lifting.
    const extra=searching?Math.min(6,185/size):Math.min(2.5,50/size)/(zoom*zoom);
    const k=1+extra*Math.min(1,d/2.5);
    const leaf=searching?Math.min(2.35,k):1;
    s.plant.scale.set(leaf,1,leaf);
    s.bug.root.scale.setScalar(k);
    for(const [material,base] of s.reflectors)material.color.copy(base).multiplyScalar(1+gain);
  }
  function restore(s){
    s.bug.root.scale.setScalar(1);
    s.plant.scale.setScalar(1);
    for(const [material,base] of s.reflectors)material.color.copy(base);
    s.bug.root.updateMatrixWorld(true);
  }
  function search(on){
    if(on!==searching&&(hold||travel))releaseAll();
    searching=on;
    CameraKit.fieldMacro(on);
    AutoShot.suspend(on);
    if(!on)seeking=null;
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
      if(World.cam.pitch>-.34){World.cam.pitch=-.42;World.project()}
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
    clear();scene=null;sites=[];seeking=null;
  }
  function visit(place,map){
    dispose();site=place;scene=map;
    sites=InsectSites.layout(place);
  }
  function place(p){
    clear();
    const root=new T.Group();
    // Stems are 280 mm long. Keep a section in the soil on sloping banks.
    root.position.set(p.x,p.y+p.height,p.z);
    root.scale.setScalar(.001);root.rotation.y=p.yaw;
    root.name='field-insect';root.userData.id=p.id;
    scene.add(root);
    const index=MacroField.routes[site].indexOf(p.id);
    current=MacroStage.makeSpot(root,site,p.id,new T.Vector3(),.23*Math.sin([2,1,3,0,4][index]*4.5+site));
    Object.assign(current,{root,point:p,start:p.start??null,depart:p.depart});
    current.reflectors=new Map();
    current.bug.root.traverse(o=>{
      for(const m of [].concat(o.material||[]))if(m.color&&!current.reflectors.has(m))current.reflectors.set(m,m.color.clone());
    });
    root.updateMatrixWorld(true);
  }
  function nearest(cam){
    if(seeking&&range(seeking,cam)<=near)return seeking;
    let closest;
    for(const p of sites)if(!closest||range(p,cam)<range(closest,cam))closest=p;
    if(!closest)return;
    // A short hysteresis avoids swapping animals on every footstep at a boundary.
    const old=current?.point;
    if(!old)return closest;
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
      toast(MacroField.species[id].name+' · '+dir+' '+World.metres(d).toFixed(1)+' 米 · '+(d>near?'走近后点昆虫进特写':'对准后点昆虫进特写'),4000);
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
  function target(x=World.cam.w/2,y=World.cam.h/2){
    if(!current?.root.visible||range(current.point,World.cam)>near)return false;
    current.bug.root.getWorldPosition(projected).project(World.field.camera);
    const {w,h}=World.cam;
    return Math.abs(projected.z)<1&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1&&
      Math.hypot((projected.x+1)*w/2-x,(1-projected.y)*h/2-y)<h*.23&&
      !World.screened(current.point.x,current.point.z);
  }
  function step(cam,t){
    if(!scene)return;
    if(searching&&(cam.ride||cam.aboard||LiveRoom.self))search(false);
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
  return {visit,dispose,step,seek,nearby,restore,next,search,target,focusDistance,get searching(){return searching},
    get current(){return current},get seeking(){return seeking}};
})();
