// The cue follows one caller, independently of autofocus and species goals.
// Coordinates are fractions of the viewport so both HUDs share one projection.
const CallTrail=(()=>{
  let candidate=null,locked=null,until=0;
  function clear(){candidate=locked=null;until=0}
  function expire(){if(Date.now()>=until)clear()}
  function offer(b){
    expire();
    if(!b||locked)return;
    candidate={id:b.id,key:b.key};until=Date.now()+7000;
  }
  function fromSong(id,group){
    if(CallTrail.label!=='听声')return '';
    const b=group.find(o=>o.id===id&&o.key===id);
    if(!b)return '鸟已离开';
    offer(b);return toggle();
  }
  function toggle(){
    expire();
    if(locked){clear();return '已取消追踪'}
    if(!candidate)return '';
    locked=candidate;candidate=null;until=Date.now()+45000;
    return '正在追踪'+birds[locked.id].name+' · 再点取消';
  }
  function cue(group){
    expire();
    const ref=locked||candidate;
    if(!ref)return null;
    const b=group.find(o=>o.id===ref.id&&o.key===ref.key);
    if(!b){clear();return null}
    if(!locked)return null;
    const {az,el}=World.bearing(b.x,b.y,b.z);
    const f=World.scale();
    const dx=az/Math.atan(.5*cam.w/f),dy=-el/Math.atan(.5*cam.h/f);
    const d=Math.max(Math.abs(dx),Math.abs(dy));
    if(d<.32)return null;
    // Keep the center clear. Fade when the subject enters the frame.
    const k=Math.min(1,1/d);
    return {x:.5+.435*dx*k,y:.5+.36*dy*k,opacity:.62*Math.min(1,(d-.32)/.73)};
  }
  return {clear,offer,toggle,fromSong,cue,get label(){expire();return locked?'取消':candidate?'锁定':'听声'}};
})();
