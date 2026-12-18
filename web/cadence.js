// Render on a clock, not every Nth display refresh. In particular a 90 Hz
// panel needs alternating one- and two-refresh waits for a 60 Hz target.
const FramePace=(()=>{
  const standard=[1,.85,.7],sharp=[1,.9,.8];
  let scales=standard;
  let interval=0,due=0,last=0,tier=0,auto=false,changed=false;
  let elapsed=0,count=0,slow=0,good=0,rest=0;
  function clear(){elapsed=count=slow=0}
  function pause(){
    interval=due=last=good=0;
    clear();
  }
  function configure(enabled,high=false){
    const next=high?sharp:standard;
    if(auto!==enabled||next!==scales){auto=enabled;scales=next;tier=rest=0}
    changed=false;pause();
  }
  function frame(now,active,settled){
    const period=1000/(active?60:30);
    if(period!==interval||now<last||now-last>250){
      if(now<last||now-last>250)pause();
      due=now;interval=period;last=now;
    }
    if(now+1<due)return false;
    due=now-due>=period?now+period:due+period;
    const dt=now-last;last=now;changed=false;
    // Never count the intentional idle cap, lens travel, a shutter readback,
    // or a long pause as evidence that the GPU is overloaded.
    if(!auto||!active||!settled||dt<=0||dt>145)return true;
    if(rest>0){rest-=dt;return true}
    elapsed+=dt;count++;
    // A healthy 75 Hz panel has a 26.7 ms interval every four frames.
    if(dt>30)slow++;
    if(elapsed<1100)return true;
    const average=elapsed/count;
    if(average>21.5||slow>count*.2){
      if(tier<scales.length-1){tier++;changed=true;rest=1300}
      good=0;
    }else if(average<17.7&&slow<=count*.04){
      if(tier>0&&++good>=7){tier--;changed=true;good=0;rest=1900}
    }else good=0;
    clear();
    return true;
  }
  return {configure,frame,pause,get scale(){return scales[tier]},get changed(){return changed}};
})();
