// Draw every browser frame. Estimate observed cadence independently of
// throughput: a few missed callbacks shouldn't halve the refresh estimate.
const FramePace=(()=>{
  const standard=[1,.85,.7],sharp=[1,.9,.8];
  let scales=standard;
  let last=0,tier=0,auto=false,changed=false;
  let elapsed=0,count=0,slow=0,good=0,rest=0;
  // Only the browser loop supplies this signal, including the light map
  // picker. Learn a fast cadence from sustained callbacks, never screen size
  // or the device name. A 60 Hz browser keeps the original budget.
  let since=0,callbacks=0,peak=0,trial=0,limited=false;
  function browserFrame(now){
    if(!since||now<=since||now-since>1000){since=now;callbacks=0;return}
    if(++callbacks<32)return;
    const rate=Math.round(callbacks*1000/(now-since));
    if(rate>=85&&rate<=250){
      peak=Math.max(peak,rate);
      if(rate>=peak*.9)limited=false;
    }
    since=now;callbacks=0;
  }
  function clear(){elapsed=count=slow=0}
  function pause(){
    last=good=0;
    clear();
  }
  function configure(enabled,high=false){
    const next=high?sharp:standard;
    if(trial)tier--;
    trial=0;limited=false;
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
    // An idle camera still draws the moving wildlife and the full map.
    // Do not charge lens travel, a shutter readback or a pause to the GPU.
    if(!auto||(!active&&!peak)||!settled||dt<=0||dt>145)return true;
    if(rest>0){rest-=dt;return true}
    elapsed+=dt;count++;
    if(dt>30)slow++;
    if(elapsed<1100)return true;
    const average=elapsed/count;
    // A sustained drop from 120 to 60 bypasses the old 21.5 ms threshold.
    // Try one lighter preview step. If the cadence barely changes, restore
    // the pixels and do not retry until fast callbacks return or a new map
    // is configured. A browser cap cannot be overcome by reducing quality.
    if(trial){
      if(average>trial*.9){tier--;changed=true;limited=true}
      trial=good=0;rest=1300;
    }else if(average>21.5||slow>count*.2){
      if(tier<scales.length-1){tier++;changed=true;rest=1300}
      good=0;
    }else if(peak&&average>1400/peak&&!limited&&tier<scales.length-1){
      trial=average;tier++;changed=true;rest=350;good=0;
    }else if(average<(peak?1120/peak:17.7)&&slow<=count*.04){
      if(tier>0&&++good>=7){tier--;changed=true;good=0;rest=1900}
    }else good=0;
    clear();
    return true;
  }
  return {configure,frame,pause,measure,resetRate,browserFrame,get peak(){return peak},get hz(){return hz},get scale(){return scales[tier]},get changed(){return changed}};
})();
