// Sound selection follows the actual singer. It never controls the lens.
const CallTrail=(()=>{
  // Unselected recordings expire. An explicit selection lasts until the
  // player stops, picks another subject or leaves this map.
  const RECENT=20000;
  let trail=null,recent=[],showUntil=0;
  const same=(a,b)=>a&&b&&a.id===b.id&&a.key===b.key;
  function clear(){trail=null;showUntil=0}
  function silence(){showUntil=0;recent=[]}
  function reset(){clear();silence()}
  const active=()=>trail;
  const tracks=(id,key=id)=>!!trail&&trail.id===id&&trail.key===key;
  function locate(b,t){
    trail.x=b.x;trail.y=b.y;trail.z=b.z;trail.seenAt=t;
  }
  function start(b){
    trail={id:b.id,key:b.key,x:b.x,y:b.y,z:b.z};
    showUntil=Date.now()+7500;
  }
  // Only recordings that actually started are eligible. A nearby bird
  // whose clip was skipped while another played does not get a label.
  function heard(id,key,duration){
    const now=Date.now(),s={id,key:key??id,expires:now+RECENT};
    recent=recent.filter(o=>o.expires>now&&!same(o,s));
    recent.push(s);
    if(recent.length>2)recent.shift();
    showUntil=now+Math.max(7500,duration*1000+600);
  }
  function options(group){
    const now=Date.now();
    if(now>=showUntil)return [];
    recent=recent.filter(o=>o.expires>now&&group.some(b=>same(b,o)));
    return recent.filter(o=>!same(o,trail)).slice(trail?-1:-2).reverse();
  }
  function cue(group,t){
    if(!active())return null;
    const b=group.find(o=>same(o,trail));
    // A turn or a distant flock being culled must not select a different
    // individual of the same species. Keep only the last world position.
    if(b)locate(b,t);
    if(!Number.isFinite(trail.x))return null;
    const {az,el,range}=World.bearing(trail.x,trail.y,trail.z);
    const f=World.scale();
    const dx=az/Math.atan(.5*cam.w/f),dy=-el/Math.atan(.5*cam.h/f);
    return {id:trail.id,lastSeen:!b&&(t==null||trail.seenAt!==t),az,range,theta:Math.atan2(dy,dx),centered:Math.hypot(dx,dy)<.13};
  }
  return {clear,reset,silence,start,active,tracks,locate,heard,options,cue,same,get label(){return active()?'停止':'听声'}};
})();
