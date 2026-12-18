// Game balance values only. The pack includes one spare battery. Fixed-lens
// cameras already carry the weight of the body in their lens record.
const Endurance=(()=>{
  'use strict';
  // Body mass (g), EVF operating time (s), relative AF acquisition speed.
  const bodies={
    nikon:[1340,284,1.09],z8:[910,228,1.06],z70:[525,206,.95],
    canon:[745,218,1.05],r1:[1120,272,1.11],
    sony:[745,232,1.09],a1:[740,225,1.04],a7v:[695,241,1.01],a9iii:[710,219,1.12],
    om:[600,228,1.03],rx10:[0,210,.96],p1000:[0,194,.89],p1100:[0,203,.91]
  };
  const limit=n=>Math.min(100,Math.max(0,n));
  function profile(b,l,mode){
    const [grams,seconds,af]=bodies[b.id]||[b.fixed?0:760,220,1];
    const kg=((b.fixed?0:grams)+l.weight+110+(mode==='dot'?90:0))/1000;
    // Slower f-numbers and long zoom ratios require steadier hands.
    const optical=Math.max(.84,1-Math.max(0,l.endF-4)*.016-Math.max(0,l.far/l.near-2)*.004);
    const drain=.85+.49*kg+.054*kg*kg;
    return {kg,drain,af,stability:optical,hold:Math.round(100/drain),
      power:Math.round(seconds*(mode==='dot'?1.15:1))};
  }
  function brief(){
    const p=profile(CameraKit.body,CameraKit.optic,CameraKit.mode);
    return '战术赛 · 锁定器材 '+p.kg.toFixed(2)+' kg，举镜约 '+p.hold+' 秒，单电约 '+p.power+' 秒，备电 1 块。收镜静止恢复体力。';
  }
  const fresh=()=>({strength:100,battery:100,spare:1,change:0,rest:false});
  function advance(s,p,dt,speed,raised,crouch,focus){
    const stride=Math.min(1,speed/2.7);
    if(s.change>0){
      s.change=Math.max(0,s.change-dt);
      if(!s.change){
        // A slower emergency charge keeps the last minutes playable.
        s.battery=s.spare?100:24;s.spare=0;
      }
    }
    const load=p.kg*(.18+.18*stride)*stride;
    if(raised){
      s.strength=limit(s.strength-dt*(p.drain*(1-.29*crouch)+load));
      s.battery=limit(s.battery-dt*100/p.power*(focus?1.19:1));
    }else{
      const recovery=speed<.05?5.3+.85*crouch:0;
      s.strength=limit(s.strength+dt*(recovery-load));
    }
    if(!s.strength)s.rest=true;
    if(s.strength>=22)s.rest=false;
  }
  let round=null,active=false,hud,swap,energy,cell,previous='',savedAt=0,lastFrame=0,kit;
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
        camera.style.removeProperty('--pack-level');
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
        if(snap?.key===key&&[snap.strength,snap.battery,snap.change].every(v=>Number.isFinite(v)&&v>=0&&v<=100))
          Object.assign(round,{strength:snap.strength,battery:snap.battery,spare:snap.spare===1?1:0,
            change:Math.min(9,snap.change),rest:!!snap.rest});
      }catch{}
    }
    if(!hud){
      camera.insertAdjacentHTML('beforeend','<div id="endurance" hidden>'+
        '<span>体力 <b id="strength"></b></span><span>电量 <b id="charge"></b></span>'+
        '<button type="button" id="swapBattery" title="换电池 (E)"></button></div>');
      hud=$('endurance');energy=$('strength');cell=$('charge');swap=$('swapBattery');
      swap.onclick=change;
    }
    active=true;hud.hidden=false;previous='';focusFactor=1;blur=lastFrame=0;
    kit=profile(CameraKit.body,CameraKit.optic,CameraKit.mode);
    paint();return true;
  }
  // Keep a live match's pack across same-tab reconnects. Solo rounds are
  // scoped to the local game clock. No photos or account data are stored.
  function save(){
    if(round?.slot)try{sessionStorage.setItem(round.slot,JSON.stringify(round))}catch{}
  }
  function paint(){
    const s=round,a=Math.ceil(s.strength),b=Math.ceil(s.battery);
    const label=s.change?(s.spare?'换电 ':'补电 ')+Math.ceil(s.change)+'s':
      s.rest?'静止休息':!s.spare?(b?'无备电':'补电 9s'):'换电 ×1';
    const key=a+'/'+b+'/'+label;
    if(previous===key)return;
    previous=key;
    camera.style.setProperty('--pack-level',b+'%');
    for(const [el,value] of [[energy,a],[cell,b]]){
      el.textContent=value+'%';el.parentNode.style.setProperty('--value',value+'%');
      el.parentNode.classList.toggle('low',value<=25);
    }
    swap.textContent=label;
    swap.disabled=!!(s.change||s.rest||(!s.spare&&b));
    swap.classList.toggle('ready',!swap.disabled&&b<=25);
  }
  function change(){
    if(!sync()||dialog.open||!ready||round.change||round.rest)return;
    if(round.battery>50){toast('电量降到 50% 后可以换电');return}
    if(!round.spare&&round.battery)return;
    if(hold)lower();
    round.change=round.spare?3:9;
    save();paint();
  }
  function canAim(){
    if(!sync())return true;
    if(round.change)toast('正在'+(round.spare?'换电':'应急补电')+'，请稍候',1100);
    else if(round.rest)toast('体力不足，原地休息到 22% 即可举镜',1500);
    else if(!round.battery)toast(round.spare?'电量耗尽，点「换电」或按 E':'点「补电」或按 E，应急恢复 24% 电量',2200);
    else return true;
    return false;
  }
  function fire(){
    if(!active)return;
    round.battery=limit(round.battery-(Pursuit.enabled?.57:.32));
    save();paint();
  }
  function tick(dt,now,speed){
    if(!sync())return;
    const p=kit,s=round;
    // The AI clock pauses in menus. Live games use wall time while the
    // controls are active, even when the browser is rendering slowly.
    if(s.slot&&lastFrame)dt=Math.max(0,Math.min(1,(now-lastFrame)/1000));
    lastFrame=now;
    const charging=!!s.change;
    advance(s,p,dt,speed,!!hold,cam.stance,acquire!=null);
    if(hold&&(s.rest||!s.battery)){lower();canAim()}
    if(charging&&!s.change)toast('相机就绪 · 电量 '+s.battery+'%',1200);
    const weak=Math.max(0,1-s.strength/36)*(1-.42*cam.stance);
    focusFactor=p.af*p.stability/(1+weak*.76);
    blur=weak*Math.min(1.5,tele/500)*cam.swayFactor/p.stability;
    if(hold&&blur>.005&&!reduced.matches){
      cam.bob+=.0045*blur*Math.sin(clock*14)*(-Math.expm1(-18*dt));
      World.project();
    }
    if(s.slot&&(now-savedAt>1700||charging&&!s.change)){save();savedAt=now}
    paint();
  }
  return {profile,brief,tick,canAim,fire,change,pause(){lastFrame=0},
    get locked(){return !!match()},get focus(){return focusFactor},get blur(){return blur}};
})();
