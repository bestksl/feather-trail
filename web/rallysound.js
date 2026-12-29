// One engine per local driver, mixed into the same output as the field and
// the recorder. All continuous voices run on the audio clock, not the UI tick.
const RallySound=(()=>{
  function create(ctx,bus,white,ignite=true){
    const born=ctx.currentTime,voices=[],beds=[];
    let closed=false,bank,next=born,lastShift=null,throttle=0,dump=0,cutUntil=0,rejoin=0,below=0,blip=0;
    function gain(level,to){
      const g=ctx.createGain();g.gain.value=level;g.connect(to);return g;
    }
    function filter(kind,f,q,to){
      const n=ctx.createBiquadFilter();
      n.type=kind;n.frequency.value=f;n.Q.value=q;n.connect(to);return n;
    }
    const output=gain(.79,bus),engine=gain(0,output);
    const intake=filter('lowpass',800,.6,engine);
    const motor=gain(0,intake),source=ctx.createOscillator();
    // Uneven cylinder pairs underneath the close exhaust. The strongest
    // partial fires twice per crank revolution, with some grit at full load.
    const wave=new Float32Array([0,.19,1,.097,.43,.1,.36,.075,.29,.081,.35,.069,.11,.06,.13,.057,.21,.05,.08,.04,.1]);
    source.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(wave.length),wave));
    source.frequency.value=25;source.connect(motor);source.start();voices.push(source);
    const rush=gain(0,output),rub=gain(0,output),spool=gain(0,output);
    const road=filter('bandpass',700,.52,rush),tyre=filter('bandpass',1250,4.5,rub);
    const turbo=filter('bandpass',2250,1.42,spool);
    const noise=ctx.createBufferSource();
    noise.buffer=white;noise.loop=true;
    noise.connect(road);noise.connect(tyre);noise.connect(turbo);
    noise.start();voices.push(noise);
    function shot(buffer,offset,length,volume,rate,t){
      const s=ctx.createBufferSource(),v=gain(0,output);
      s.buffer=buffer;s.playbackRate.value=rate;
      const end=t+length/rate;
      v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(volume,t+.005);
      v.gain.setValueAtTime(volume,end-Math.min(length*.3,.21));
      v.gain.exponentialRampToValueAtTime(.0001,end);
      s.connect(v);s.start(t,offset,length);s.stop(end+.008);
    }
    if(ignite)shot(white,.43,.058,.095,.7,born);
    function samples(buffer){
      if(!buffer||bank||closed)return;
      bank=buffer;
      const t=ctx.currentTime;
      if(ignite&&t-born<.32)shot(bank,.02,1.425,.99,1.045,t);
      // Each loop has cyclic padding on both ends for AAC decoder delay.
      for(const [start,end,rpm] of [[1.62,2.62,1500],[2.86,3.74,3350],[3.98,4.98,5460]]){
        const s=ctx.createBufferSource(),v=gain(0,intake);
        s.buffer=bank;s.loop=true;s.loopStart=start;s.loopEnd=end;
        s.connect(v);s.start(t,start);
        voices.push(s);beds.push({rate:s.playbackRate,gain:v.gain,rpm});
      }
    }
    function update(r,t=ctx.currentTime){
      if(closed)return;
      if(lastShift===null)lastShift=r.shifts;
      const shifting=lastShift!==r.shifts;
      if(!shifting&&t<next)return;
      next=t+.031;
      const age=t-born,load=r.load,speed=Math.abs(r.speed);
      const start=ignite&&age<1.42&&speed<2;
      const bark=start?Math.sin(Math.min(1,age/1.42)*Math.PI)**2:0;
      let rpm=Math.max(r.rpm,1480+2550*bark)+Math.sin(age*18)*23;
      if(shifting){
        lastShift=r.shifts;
        const hard=r.up&&load>.38;
        cutUntil=t+(hard?.083:r.up?.064:.048);
        rejoin=cutUntil+(hard?.089:.042);
        const hit=hard?load:0;
        blip=r.up?0:Math.min(1,speed/17)*Math.max(0,1-load);
        below=hard?Math.max(0,(6-r.gear)*.009+.062)*load:0;
        // Cut the drive for the dog-box, then catch it again in the next gear.
        engine.gain.cancelScheduledValues(t);
        engine.gain.setTargetAtTime(hard?.018:r.up?.07:.55,t,.004);
        engine.gain.setTargetAtTime(1+.135*hit,cutUntil,.006);
        engine.gain.setTargetAtTime(1,rejoin,.023);
        if(bank&&hard)shot(bank,5.116,.231,.86+.14*load,1.04+(lastShift%3)*.052,t+.012);
        else if(speed>4)shot(white,1.8,.022,r.up?.059:.024,.48,t);
        dump=hard?.052:0;
      }
      // The drive unloads for a fraction of a second, then catches. Let the
      // gearbox pitch dip during the cut, independently of frame cadence.
      if(t<rejoin&&below)rpm*=1-below*Math.min(1,(rejoin-t)/.101);
      const revMatch=blip*Math.max(0,1-Math.abs(t-cutUntil)/.081);
      rpm+=revMatch*1160;
      if(throttle-load>.11&&rpm>3500)dump=Math.max(.15,dump);
      throttle=load;
      const wet=bank?1:0;
      const power=load*(.65+.35*Math.min(1,rpm/6650))+.41*revMatch;
      const level=(.51+.13*speed/(speed+5)+power*.61)*(start&&bank?.42+.4*age:1);
      if(t>=rejoin)engine.gain.setTargetAtTime(r.limiting?.41+.54*Math.abs(Math.sin(age*59)):1,t,.014);
      motor.gain.setTargetAtTime((wet?.066+.068*power:.134+.178*power+.14*bark)*level,t,.021);
      source.frequency.setTargetAtTime(rpm/60,t,t<rejoin?.009:.018);
      intake.frequency.setTargetAtTime(930+rpm*.31+load*6450+bark*2800+revMatch*2900,t,.04);
      if(bank){
        const lo=Math.max(0,Math.min(1,(rpm-1840)/1320));
        const hi=Math.max(0,Math.min(1,(rpm-3510)/1480));
        for(let i=0;i<beds.length;i++){
          const b=beds[i],weight=i===0?1-lo:i===1?lo-hi:hi;
          b.rate.setTargetAtTime(Math.max(.55,Math.min(1.79,rpm/b.rpm*(i===2?1+.097*power:1))),t,t<rejoin?.010:.017);
          b.gain.setTargetAtTime(Math.sqrt(weight)*level*.94,t,.023);
        }
      }
      const slip=Math.min(1,r.slide+Math.max(0,r.braking-.62)*Math.min(1,speed/10));
      const loose=r.rumble;
      road.frequency.setTargetAtTime(460+speed*18+loose*450,t,.06);
      rush.gain.setTargetAtTime(Math.min(1,speed/31)*.134+loose*(.145+slip*.11),t,.042);
      tyre.frequency.setTargetAtTime(760+speed*11+slip*216+Math.sin(age*23)*54,t,.037);
      rub.gain.setTargetAtTime(slip*(.44-.28*loose),t,.04);
      turbo.frequency.setTargetAtTime(1450+rpm*.28,t,.07);
      spool.gain.setTargetAtTime(.048*power+dump,t,.027);dump*=.58;
    }
    // A modal can freeze the very next animation frame. Finish the throttle
    // release on the audio clock, even during the cut after a hard shift.
    function park(r){
      if(closed)return;
      const t=ctx.currentTime;
      ignite=false;lastShift=r.shifts;
      next=throttle=dump=cutUntil=rejoin=below=blip=0;
      engine.gain.cancelScheduledValues(t);
      update(r,t);
    }
    function stop(){
      if(closed)return;
      closed=true;
      const t=ctx.currentTime;
      output.gain.setTargetAtTime(0,t,.009);
      for(const v of voices)v.stop(t+.065);
      setTimeout(()=>output.disconnect(),85);
    }
    return {samples,update,park,stop};
  }
  return {create};
})();
