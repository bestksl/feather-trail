// Every visible browser callback draws once. Only adjust the live preview,
// never the original photo, and never use movement as a signal to slow down.
const FramePace=(()=>{
  const standard=[1,.85,.7],sharp=[1,.9,.8];
  let scales=standard;
  let last=0,tier=0,auto=false,changed=false;
  let elapsed=0,count=0,slow=0,good=0,rest=0;
  let since=null,callbacks=0,peak=0,rate=0,trial=null,limited=false;
  let raisedAt=-Infinity,restoreAfter=0;
  function browserFrame(now){
    if(since===null||now<=since||now-since>1000){since=now;callbacks=0;return}
    if(++callbacks<32)return;
    rate=Math.round(callbacks*1000/(now-since));
    if(rate>=85&&rate<=250){
      peak=Math.max(peak,rate);
      if(rate>=Math.min(peak,120)*.94)limited=false;
    }
    since=now;callbacks=0;
  }
  // The normal render loop starts after map selection and loading. Sample
  // the lightweight picker too, without starting a second animation loop
  // in the field or leaving one running on an unattended home screen.
  function sampleMenu(){
    let n=0,id=requestAnimationFrame(sample);
    function sample(now){
      if(!document.hidden)browserFrame(now);
      if(++n<97)id=requestAnimationFrame(sample);
    }
    return ()=>{cancelAnimationFrame(id);since=null;callbacks=0};
  }
  function clear(){elapsed=count=slow=0}
  function pause(){
    last=good=0;
    clear();
  }
  function configure(enabled,high=false){
    const next=high?sharp:standard;
    if(trial)tier=trial.from;
    trial=null;limited=false;raisedAt=-Infinity;restoreAfter=0;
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
  function frame(now,settled){
    if(now<last||now-last>250)pause();
    if(!last)last=now;
    const dt=now-last;last=now;changed=false;
    if(!auto||!settled||dt<=0||dt>145)return true;
    if(rest>0){rest-=dt;return true}
    elapsed+=dt;count++;
    if(dt>30)slow++;
    if(elapsed<1100)return true;
    const average=elapsed/count;
    // Aim for the fastest sustained browser rate up to 120. This is a
    // quality budget, not a cap: a faster display still gets every frame.
    const target=Math.min(120,peak);
    if(trial){
      if(average>trial.ms*.92){tier=trial.from;changed=true;limited=true}
      trial=null;good=0;rest=1300;
    }else if(average>21.5||slow>count*.2){
      if(tier<scales.length-1){tier++;changed=true;rest=1300}
      good=0;
    }else if(target&&average>1120/target&&!limited&&tier<scales.length-1){
      // At half refresh a small step can still miss the next vsync.
      // Test the full available preview range once, then roll back if
      // the browser is capped or reducing pixel load did not help.
      // If trying a sharper tier immediately lost high refresh, leave the
      // working preview alone for a minute instead of resizing every 10 s.
      if(now-raisedAt<5000)restoreAfter=now+60000;
      trial={from:tier,ms:average};
      tier=average>=1550/target?scales.length-1:tier+1;
      changed=true;rest=350;good=0;
    }else if(average<(target?1040/target:17.7)&&slow<=count*.04){
      if(tier>0&&now>=restoreAfter&&++good>=7){tier--;changed=true;good=0;rest=1900;raisedAt=now}
    }else good=0;
    clear();
    return true;
  }
  return {configure,frame,pause,measure,resetRate,browserFrame,sampleMenu,get rate(){return rate},get peak(){return peak},get hz(){return hz},get scale(){return scales[tier]},get changed(){return changed}};
})();
