// Game balance values only. The pack includes one spare battery. Fixed-lens
// cameras already carry the weight of the body in their lens record.
const Endurance=(()=>{
  'use strict';
  // Body mass (g), relative AF acquisition speed. Battery life is per shot.
  const bodies={
    nikon:[1340,1.09],z8:[910,1.06],z70:[525,.95],
    canon:[745,1.05],r1:[1120,1.11],r7:[612,1.04],r10:[429,.99],r6ii:[670,1.06],r8:[461,1.02],
    sony:[745,1.09],a1:[740,1.04],a7v:[695,1.01],a9iii:[710,1.12],
    om:[600,1.03],rx10:[0,.96],p1000:[0,.89],p1100:[0,.91]
  };
  const limit=n=>Math.min(100,Math.max(0,n));
  function profile(b,l,mode){
    const [grams,af]=bodies[b.id]||[b.fixed?0:760,1];
    const kg=((b.fixed?0:grams)+l.weight+110+(mode==='dot'?90:0))/1000;
    // Slower f-numbers and long zoom ratios require steadier hands.
    const optical=Math.max(.84,1-Math.max(0,l.endF-4)*.016-Math.max(0,l.far/l.near-2)*.004);
    const drain=.85+.49*kg+.054*kg*kg;
    return {kg,drain,af,stability:optical,hold:Math.round(100/drain)};
  }
  function brief(){
    const p=profile(CameraKit.body,CameraKit.optic,CameraKit.mode);
    return '战术赛 · 锁定器材 '+p.kg.toFixed(2)+' kg，举镜约 '+p.hold+' 秒。收镜静止恢复体力。';
  }
  const fresh=()=>({strength:100,rest:false});
  function advance(s,p,dt,speed,raised,crouch){
    const stride=Math.min(1,speed/2.7);
    const load=p.kg*(.18+.18*stride)*stride;
    if(raised){
      s.strength=limit(s.strength-dt*(p.drain*(1-.29*crouch)+load));
    }else{
      const recovery=speed<.05?5.3+.85*crouch:0;
      s.strength=limit(s.strength+dt*(recovery-load));
    }
    if(!s.strength)s.rest=true;
    if(s.strength>=22)s.rest=false;
  }
  let round=null,active=false,hud,energy,previous='',savedAt=0,lastFrame=0,kit;
  let focusFactor=1,blur=0;
  function match(){
    if(LiveRoom.self){
      const r=LiveRoom.race;
      return r?.phase==='running'&&r.seconds===600?r.match:null;
    }
    return BirdRace.tacticalId||null;
  }
  function sync(){
    const key=match();
    if(!key){
      if(active){
        save();hud.hidden=true;active=false;focusFactor=1;blur=lastFrame=0;
      }
      return false;
    }
    if(active&&round.key===key)return true;
    const live=!!LiveRoom.self;
    const slot=live?FieldAccount.key('endurance'):null;
    if(!round||round.key!==key||round.slot!==slot){
      round={key,slot,...fresh()};
      if(slot)try{
        const snap=JSON.parse(sessionStorage.getItem(slot));
        if(snap?.key===key&&Number.isFinite(snap.strength))
          Object.assign(round,{strength:limit(snap.strength),rest:!!snap.rest});
      }catch{}
    }
    if(!hud){
      camera.insertAdjacentHTML('beforeend','<div id="endurance" hidden><span>体力 <b id="strength"></b></span></div>');
      hud=$('endurance');energy=$('strength');
    }
    active=true;hud.hidden=false;previous='';focusFactor=1;blur=lastFrame=0;
    kit=profile(CameraKit.body,CameraKit.optic,CameraKit.mode);
    paint();return true;
  }
  // Keep a live match's stamina across same-tab reconnects. Solo rounds are
  // scoped to the local game clock. No photos or account data are stored.
  function save(){
    if(round?.slot)try{sessionStorage.setItem(round.slot,JSON.stringify(round))}catch{}
  }
  function paint(){
    const a=Math.ceil(round.strength);
    if(previous===a)return;
    previous=a;
    energy.textContent=a+'%';
    energy.parentNode.style.setProperty('--value',a+'%');
    energy.parentNode.classList.toggle('low',a<=25);
  }
  function canAim(){
    if(!sync()||!round.rest)return true;
    toast('体力不足，原地休息到 22% 即可举镜',1500);
    return false;
  }
  function tick(dt,now,speed){
    if(!sync())return;
    const p=kit,s=round;
    // The AI clock pauses in menus. Live games use wall time while the
    // controls are active, even when the browser is rendering slowly.
    if(s.slot&&lastFrame)dt=Math.max(0,Math.min(1,(now-lastFrame)/1000));
    lastFrame=now;
    advance(s,p,dt,speed,!!hold,cam.stance);
    if(hold&&s.rest){lower();canAim()}
    const weak=Math.max(0,1-s.strength/36)*(1-.42*cam.stance);
    focusFactor=p.af*p.stability/(1+weak*.76);
    blur=weak*Math.min(1.5,tele/500)*cam.swayFactor/p.stability;
    if(hold&&blur>.005&&!reduced.matches){
      cam.bob+=.0045*blur*Math.sin(clock*14)*(-Math.expm1(-18*dt));
      World.project();
    }
    if(s.slot&&now-savedAt>1700){save();savedAt=now}
    paint();
  }
  return {profile,brief,tick,canAim,pause(){lastFrame=0},
    get locked(){return !!match()},get focus(){return focusFactor},get blur(){return blur}};
})();
