// A quiet bearing around the reticle: one listen points to a bird for a while
// and shows its distance, without taking over the lens, autofocus or target.
const CallTrail=(()=>{
  const SPAN=20000;
  let trail=null,until=0;
  function clear(){trail=null;until=0}
  function expire(){if(trail&&Date.now()>=until)clear()}
  function active(){expire();return trail}
  function start(b){trail={id:b.id,key:b.key};until=Date.now()+SPAN}
  function fromSong(id,group,key=null){
    const b=group.find(o=>o.id===id&&o.key===(key??id));
    if(!b)return '';
    start(b);
    return '正在追踪'+birds[b.id].name+' · 淡金色箭头指方向';
  }
  function cue(group){
    expire();
    if(!trail)return null;
    const b=group.find(o=>o.id===trail.id&&o.key===trail.key);
    if(!b){clear();return null}
    const {az,el,range}=World.bearing(b.x,b.y,b.z);
    const f=World.scale();
    const dx=az/Math.atan(.5*cam.w/f),dy=-el/Math.atan(.5*cam.h/f);
    const d=Math.max(Math.abs(dx),Math.abs(dy));
    if(d<.32)return null;
    // The arrow orbits the reticle. Its angle is the screen direction and the
    // label carries the range; nothing is drawn while the bird is centered.
    return {az,range,theta:Math.atan2(dy,dx),remain:Math.max(0,until-Date.now()),
      opacity:.7*Math.min(1,(d-.32)/.73)};
  }
  return {clear,start,active,fromSong,cue,get label(){return active()?'停止':'听声'}};
})();
