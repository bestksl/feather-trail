// Sound selection follows the actual singer. It never controls the lens.
const CallTrail=(()=>{
  const SPAN=20000;
  let trail=null,until=0,recent=[],showUntil=0;
  const same=(a,b)=>a&&b&&a.id===b.id&&a.key===b.key;
  function clear(){trail=null;until=showUntil=0}
  function reset(){clear();recent=[]}
  function active(){
    if(trail&&Date.now()>=until)clear();
    return trail;
  }
  function start(b){
    const now=Date.now();
    trail={id:b.id,key:b.key};until=now+SPAN;
    showUntil=now+7500;
  }
  // Only recordings that actually started are eligible. A nearby bird
  // whose clip was skipped while another played does not get a label.
  function heard(id,key,duration){
    const now=Date.now(),s={id,key:key??id,expires:now+SPAN};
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
  function cue(group){
    if(!active())return null;
    const b=group.find(o=>same(o,trail));
    if(!b){clear();return null}
    const {az,el,range}=World.bearing(b.x,b.y,b.z);
    const f=World.scale();
    const dx=az/Math.atan(.5*cam.w/f),dy=-el/Math.atan(.5*cam.h/f);
    return {id:b.id,az,range,theta:Math.atan2(dy,dx),centered:Math.hypot(dx,dy)<.13};
  }
  return {clear,reset,start,active,heard,options,cue,same,get label(){return active()?'停止':'听声'}};
})();
