// Sound selection follows the actual singer. It never controls the lens.
const CallTrail=(()=>{
  const RECENT=20000,RADIUS=60,RELEASE=72;
  let trail=null,recent=[],showUntil=0;
  const same=(a,b)=>a&&b&&a.id===b.id&&a.key===b.key;
  const distance=b=>Math.hypot(b.x-cam.x,b.y-cam.y,b.z-cam.z);
  const local=b=>!!b&&distance(b)<=RADIUS;
  const find=(group,s)=>group.find(b=>same(b,s))||group.offscreen?.find(b=>same(b,s));
  const settled=b=>!b.flight&&!b.action?.feeding&&!b.fish&&!(b.water?.feed>.12);
  // Called only on a song opportunity or a manual search. Render depth
  // reverses as the player turns and is not the distance to either ear.
  function nearby(group){
    const all=group.offscreen?group.concat(group.offscreen):group;
    return all.filter(local).sort((a,b)=>distance(a)-distance(b));
  }
  function singer(group,record,last){
    const candidates=nearby(group).filter(b=>settled(b)&&record(b.id));
    if(!candidates.length)return;
    // Rotate among neighbours of the closest singer. A repeat nearby is
    // preferable to a new species across the water.
    const limit=distance(candidates[0])+10;
    const close=candidates.filter(b=>distance(b)<=limit);
    const fresh=close.filter(b=>!same(b,last));
    const pool=fresh.length?fresh:close;
    return pool[Math.floor(Math.random()*pool.length)];
  }
  function nearest(group,preferred){
    const list=nearby(group).filter(b=>preferred==null||b.id===preferred);
    return list.find(settled)||list[0];
  }
  function clear(){trail=null;showUntil=0}
  function silence(){showUntil=0;recent=[]}
  function reset(){clear();silence()}
  const active=()=>trail;
  const tracks=(id,key=id)=>!!trail&&trail.id===id&&trail.key===key;
  function activity(){
    if(trail)trail.idle=0;
  }
  function tick(elapsed,moving){
    if(!trail)return;
    if(moving)activity();
    else if((trail.idle+=elapsed)>=20)clear();
  }
  function locate(b,t){
    trail.x=b.x;trail.y=b.y;trail.z=b.z;trail.seenAt=t;trail.lost=null;
  }
  function start(b){
    trail={id:b.id,key:b.key,x:b.x,y:b.y,z:b.z,idle:0};
    showUntil=Date.now()+7500;
  }
  // Only recordings that actually started are eligible. A nearby bird
  // whose clip was skipped while another played does not get a label.
  function heard(id,key,duration){
    const now=Date.now(),s={id,key:key??id,expires:now+RECENT,ends:now+duration*1000+600};
    recent=recent.filter(o=>o.expires>now&&!same(o,s));
    recent.push(s);
    if(recent.length>2)recent.shift();
    showUntil=now+Math.max(7500,duration*1000+600);
  }
  // Keep this exact individual in the local scene until its clip ends.
  // It remains free to escape an approach or leave earshot.
  function singing(id,key=id){
    const s=recent[recent.length-1];
    return !!s&&s.id===id&&s.key===key&&Date.now()<s.ends;
  }
  function options(group){
    const now=Date.now();
    if(now>=showUntil)return [];
    const list=[];
    recent=recent.filter(o=>{
      if(o.expires<=now)return false;
      const b=find(group,o);
      if(!local(b))return false;
      if(!same(o,trail))list.push({source:o,b,range:distance(b)});
      return true;
    });
    return list.sort((a,b)=>a.range-b.range);
  }
  function cue(group,t){
    if(!active())return null;
    const b=find(group,trail);
    if(b)locate(b,t);
    const lastSeen=!b&&(t==null||trail.seenAt!==t);
    if(lastSeen&&t!=null)trail.lost??=t;
    const {az,el,range}=World.bearing(trail.x,trail.y,trail.z);
    // Allow a short hop beyond the listening radius. Never keep a stale
    // position alive just because the photographer is still walking.
    if(!(range<=RELEASE)||(trail.lost!=null&&t-trail.lost>=3)){
      trail=null;
      return null;
    }
    const f=World.scale();
    const dx=az/Math.atan(.5*cam.w/f),dy=-el/Math.atan(.5*cam.h/f);
    return {id:trail.id,lastSeen,az,range,theta:Math.atan2(dy,dx),centered:Math.hypot(dx,dy)<.13};
  }
  return {clear,reset,silence,start,active,activity,tick,tracks,singing,locate,heard,options,cue,same,local,find,settled,singer,nearest,get label(){return active()?'停止':'听声'}};
})();
