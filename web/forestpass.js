// An impound belongs to the player, not the paint, spawn point or a vehicle
// instance. No per-frame storage reads. The web server only keeps two dates.
const ForestPass=(()=>{
  const version=1,day=86400000,limit=30,grace=4,key='wrc-forest-v1';
  const empty=()=>({v:version,signed:0,stop:0,previous:0,pending:false});
  const instant=t=>Number.isSafeInteger(t)&&t>=0&&t<8640000000000000-day;
  const valid=p=>p?.v===version&&instant(p.signed)&&instant(p.stop)&&instant(p.previous)&&
    typeof p.pending==='boolean'&&(!p.pending||p.stop>0&&p.previous<p.stop);
  const until=p=>p.stop?p.stop+day:0;
  const left=(p,t=now())=>Math.max(0,until(p)-t);
  const label=ms=>{
    const s=Math.max(0,Math.ceil(ms/1000));
    return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');
  };
  const slot=()=>FieldAccount.key(key);
  const shared=()=>FieldAccount.user?.roadPermit===version;
  const memory=new Map();
  let offset=0,anchor=null;
  const now=()=>Date.now()+(anchor&&anchor===slot()?offset:0);
  function read(){
    const id=slot();
    let best=memory.get(id);
    // Never replace a longer live receipt with a stale signature in a
    // second tab. sessionStorage also covers a full localStorage quota.
    for(const area of ['localStorage','sessionStorage']){
      try{
        const p=JSON.parse(window[area].getItem(id));
        if(valid(p)&&(!best||p.stop>best.stop||p.stop===best.stop&&
          (best.pending&&!p.pending||!best.signed&&p.signed)))best=p;
      }catch{}
    }
    return best||empty();
  }
  function write(p){
    const id=slot();
    memory.set(id,p);
    try{localStorage.setItem(id,JSON.stringify(p));try{sessionStorage.removeItem(id)}catch{}}
    catch{try{sessionStorage.setItem(id,JSON.stringify(p))}catch{}}
    return p;
  }
  function sign(){
    const p=read();
    if(!shared()&&!left(p)&&!p.signed)return write({...p,signed:now()});
    return p;
  }
  function intercept(zone,speed){
    const p=read();
    if(left(p))return p;
    const receipt=write({...p,previous:p.stop,stop:now(),pending:shared(),zone,speed});
    if(receipt.pending)sync('stop').catch(()=>{});
    return receipt;
  }
  async function sync(action='check'){
    const id=slot(),uid=FieldAccount.user?.id,p=read();
    if(!shared())return action==='sign'?sign():p;
    if(action==='check'&&p.pending&&left(p))action='retry';
    const reply=await FieldAccount.driving(action==='retry'?'stop':action,p.previous,action==='retry'?p.stop:0);
    if(slot()!==id||uid!==reply.uid||reply.version!==version||!instant(reply.now)||
       !instant(reply.signed)||!instant(reply.stop)||reply.until!==until(reply))throw Error('请重新打开车库。');
    anchor=id;offset=reply.now-Date.now();
    const current=read();
    // An overlapping stop always takes precedence over a slower garage read.
    if(current.stop>p.stop&&current.stop>reply.stop&&left(current))return current;
    if(current.stop>reply.stop&&left(current)&&!current.pending)return current;
    if(current.pending&&current.stop===p.stop&&action==='check'&&!reply.stop&&left(current))return current;
    return write({...empty(),signed:reply.signed,stop:reply.stop,
      ...(reply.stop&&(action==='stop'||action==='retry'||reply.stop===p.stop)?{zone:p.zone,speed:p.speed}:{})});
  }
  // Use the displayed km/h. Four continuous seconds are required. A park
  // crossing, paused tab, collision, or assisted drive must not accrue time.
  function tick(run,dt,zone,kmh,moved,manual){
    const speeding=manual&&zone&&kmh>limit&&moved>0&&dt>0;
    if(!speeding){run.over=run.peak=0;return false}
    run.over+=Math.min(dt,.08);run.peak=Math.max(kmh,run.peak);
    return run.over>=grace-1e-8;
  }
  // Index signed viewpoints once on entry, in map coordinates. Never run a
  // linear scan of the entire station catalogue from a driving frame.
  function reserve(points,scale){
    const r=48*scale,tiles=new Map();
    const hash=(x,z)=>x*65536+z;
    for(const p of points){
      if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z))continue;
      const i=Math.floor(p.x/r),j=Math.floor(p.z/r);
      for(let x=i-1;x<=i+1;x++)for(let z=j-1;z<=j+1;z++){
        const k=hash(x,z);
        if(!tiles.has(k))tiles.set(k,[]);
        tiles.get(k).push(p);
      }
    }
    return (x,z)=>{
      const bin=tiles.get(hash(Math.floor(x/r),Math.floor(z/r)));
      if(bin)for(const p of bin)if((x-p.x)**2+(z-p.z)**2<=r*r)return true;
      return false;
    };
  }
  return {read,sign,intercept,shared,sync,now,until,left,label,slot,valid,day,limit,grace,tick,reserve};
})();
