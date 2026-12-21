// Game balance values only. The pack includes one spare battery. Fixed-lens
// cameras already carry the weight of the body in their lens record.
const Endurance=(()=>{
  'use strict';
  // Body mass (g), relative AF speed, simulated maximum photos/s.
  // Compress real-world drive speeds for full-size JPEG saves on phones.
  const bodies={
    nikon:[1340,1.09,6],z8:[910,1.06,6],z70:[525,.95,5],
    canon:[745,1.05,6],r1:[1120,1.11,7],r7:[612,1.04,5],r10:[429,.99,5],r6ii:[670,1.06,5],r8:[461,1.02,5],
    sony:[745,1.09,7],a1:[740,1.04,6],a7v:[695,1.01,5],a9iii:[710,1.12,8],
    om:[600,1.03,6],rx10:[0,.96,5],p1000:[0,.89,5],p1100:[0,.91,5]
  };
  // Relative motor response for the game, independent of the chosen focal
  // length. Changing magnification on the same zoom never changes its motor.
  const motors=new Map();
  for(const [speed,ids] of [
    [1.13,'640 z400f28 z120-300f28 z70-200f28ii rf400f28l rf100300f28l rf70200f28lz sel400f28gm sel300f28gm sel70200gm2 m3004 m5020028'],
    [1.06,'663 863 z400f45 z100-400f45 z70-200f28 z135f18 rf1200f8l rf800f56l rf100500f4571l rf70200f28l rf70200f4l sel400800g sel400f45gm sel100400gm sel100400mc sel70200gm sel70200g2 m4015028 m401504 macro60'],
    [.91,'dx50-250f45 dx18-140f35 rf800f11 rf600f11 rf75300f456 rfs55210f571 sel55210 sel18200 sel18200le selp18200 m753004867 m7530048672 m401504056 m401504056r macro180']
  ])for(const id of ids.split(' '))motors.set(id,speed);
  function drive(b,l){
    const [,bodyAF,fps]=bodies[b.id]||[0,1,5];
    const motor=b.fixed&&b.family==='nikon' ? .91 : motors.get(l.id)??1;
    return {af:bodyAF*motor,motor,fps,interval:1000/fps};
  }
  function motorLabel(speed){
    return speed>1.1?'极速':speed>1?'快速':speed<1?'较慢':'标准';
  }
  const limit=n=>Math.min(100,Math.max(0,n));
  function profile(b,l,mode){
    const [grams]=bodies[b.id]||[760];
    const kg=((b.fixed?0:grams)+l.weight+110+(mode==='dot'?90:0))/1000;
    // Slower f-numbers and long zoom ratios require steadier hands.
    const optical=Math.max(.84,1-Math.max(0,l.endF-4)*.016-Math.max(0,l.far/l.near-2)*.004);
    const drain=.85+.49*kg+.054*kg*kg;
    return {kg,drain,...drive(b,l),stability:optical,hold:Math.round(100/drain)};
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
    // Body and motor speed are applied once by the camera, in all modes.
    focusFactor=p.stability/(1+weak*.76);
    blur=weak*Math.min(1.5,tele/500)*cam.swayFactor/p.stability;
    if(hold&&blur>.005&&!reduced.matches){
      cam.bob+=.0045*blur*Math.sin(clock*14)*(-Math.expm1(-18*dt));
      World.project();
    }
    if(s.slot&&now-savedAt>1700){save();savedAt=now}
    paint();
  }
  return {drive,motorLabel,profile,brief,tick,canAim,pause(){lastFrame=0},
    get locked(){return !!match()},get focus(){return focusFactor},get blur(){return blur}};
})();
