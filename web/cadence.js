// Draw every browser frame. Estimate observed cadence independently of
// throughput: a few missed callbacks shouldn't halve the refresh estimate.
const FramePace=(()=>{
  const standard=[1,.85,.7],sharp=[1,.9,.8];
  let scales=standard;
  let last=0,tier=0,auto=false,changed=false;
  let elapsed=0,count=0,slow=0,good=0,rest=0;
  function clear(){elapsed=count=slow=0}
  function pause(){
    last=good=0;
    clear();
  }
  function configure(enabled,high=false){
    const next=high?sharp:standard;
    if(auto!==enabled||next!==scales){auto=enabled;scales=next;tier=rest=0}
    changed=false;pause();
  }
  const samples=[];
  let prior=null,hz=0;
  function resetRate(){prior=null;hz=0;samples.length=0}
  function measure(now){
    if(prior!==null){
      const ms=now-prior;
      if(ms>250||ms<0)resetRate();
      else if(ms>0){
        samples.push(ms);
        if(samples.length>=32){
          samples.sort((a,b)=>a-b);
          const typical=samples[7];
          hz=Math.round(1000/typical);
          samples.length=0;
        }
      }
    }
    prior=now;
  }
  function frame(now,active,settled){
    if(now<last||now-last>250)pause();
    if(!last)last=now;
    const dt=now-last;last=now;changed=false;
    // Never count idle time, lens travel, a shutter readback,
    // or a long pause as evidence that the GPU is overloaded.
    if(!auto||!active||!settled||dt<=0||dt>145)return true;
    if(rest>0){rest-=dt;return true}
    elapsed+=dt;count++;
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
  return {configure,frame,pause,measure,resetRate,get hz(){return hz},get scale(){return scales[tier]},get changed(){return changed}};
})();
