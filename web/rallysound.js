// One engine per local driver, mixed into the same output as the field and
// the recorder. All continuous voices run on the audio clock, not the UI tick.
const RallySound=(()=>{
  // Keep the first half of the mix linear. A soft knee catches the brief
  // overlap between the ignition cut, exhaust and intake on a small speaker.
  const curve=Float32Array.from({length:1025},(_,i)=>{
    const v=i/256-2,x=Math.abs(v);
    return Math.sign(v)*(x<.62?x:.62+.38*Math.tanh((x-.62)/.38));
  });
  let pulse;
  // One short pressure pulse with a double reflection from the tailpipe.
  // Generate once on first ignition, never on the animation thread per frame.
  function exhaust(ctx){
    if(pulse?.sampleRate===ctx.sampleRate)return pulse;
    const hz=ctx.sampleRate;
    pulse=ctx.createBuffer(1,Math.ceil(hz*.182),hz);
    const a=pulse.getChannelData(0);
    let seed=771,low=0;
    for(let i=0;i<a.length;i++){
      const t=i/hz,noise=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1;
      low+=(noise-low)*.36;
      const body=Math.sin(6.283*(87*t+1.9*(1-Math.exp(-137*t))));
      a[i]=Math.min(1,t*1350)*(.72*body*Math.exp(-34*t)+
        (low*1.61+.32*noise)*Math.exp(-59*t));
      if(t>.017)a[i]+=.25*a[i-Math.round(.017*hz)];
      if(t>.038)a[i]+=.13*a[i-Math.round(.038*hz)];
    }
    return pulse;
  }
  function create(ctx,bus,white,ignite=true){
    const born=ctx.currentTime,voices=[],beds=[];
    const type=typeof RallyPaint==='undefined'?'a3':RallyPaint.active.car.id;
    const triple=type==='yaris',deep=type==='c3';
    const pitch=triple?1.04:deep?.918:1;
    const blast=exhaust(ctx);
    let closed=false,bank,next=born,lastShift=null,throttle=0,dump=0,cutUntil=0,rejoin=0,below=0,blip=0;
    let charged=false,lastDump=-1,pops=0;
    function gain(level,to){
      const g=ctx.createGain();g.gain.value=level;g.connect(to);return g;
    }
    function filter(kind,f,q,to){
      const n=ctx.createBiquadFilter();
      n.type=kind;n.frequency.value=f;n.Q.value=q;n.connect(to);return n;
    }
    const ceiling=ctx.createWaveShaper();ceiling.curve=curve;ceiling.connect(bus);
    const output=gain(.426,ceiling),engine=gain(0,output);
    // The airbox reinforces the midrange under load. This part of the
    // sweep stays audible on phones that roll off the low firing orders.
    const airbox=filter('peaking',420,1.48,engine);
    const intake=filter('lowpass',800,.68,airbox);
    const motor=gain(0,intake),source=ctx.createOscillator();
    // A four-stroke cycle spans two revolutions. Irregular low orders give
    // the exhaust weight between the main firing pulses at 3x or 4x.
    const wave=new Float32Array(57);
    wave[1]=.11;
    const order=triple?3:4;
    for(let i=order,j=1;i<wave.length-1;i+=order,j++){
      wave[i]=j===1?1:(j%3===0?.89:.56)/Math.pow(j,.72);
      wave[i-1]=.18/j;wave[i+1]=.13/j;
    }
    wave[2]=deep?.78:triple?.44:.63;
    source.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(wave.length),wave));
    source.frequency.value=12.33;source.connect(motor);source.start();voices.push(source);
    // Straight-cut gears rise with shaft speed, lagging brief RPM cuts.
    const box=gain(0,engine),whine=ctx.createOscillator();
    whine.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.48,.091,.085,.042])));
    whine.frequency.value=300;whine.connect(box);whine.start();voices.push(whine);
    const rush=gain(0,output),rub=gain(0,output),spool=gain(0,output);
    const road=filter('bandpass',700,.52,rush),tyre=filter('bandpass',1250,4.5,rub);
    const turbo=filter('bandpass',2250,2.65,spool);
    const noise=ctx.createBufferSource();
    noise.buffer=white;noise.loop=true;
    noise.connect(road);noise.connect(tyre);noise.connect(turbo);
    noise.start();voices.push(noise);
    const impacts=gain(1,output);
    let parked=false;
    function shot(buffer,offset,length,volume,rate,t,fast=false){
      const s=ctx.createBufferSource(),v=gain(0,impacts);
      s.buffer=buffer;s.playbackRate.value=rate;
      const end=t+length/rate;
      v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(volume,t+(fast?.00065:.005));
      v.gain.setValueAtTime(volume,end-Math.min(length*.3,.21));
      v.gain.exponentialRampToValueAtTime(.0001,end);
      s.connect(v);s.start(t,offset,length);s.stop(end+.008);
    }
    function pop(t,level,tune){
      shot(blast,0,blast.duration,level,tune*pitch,t,true);
    }
    function vent(t,level){
      // Schedule on the audio clock so even a dropped frame leaves a short
      // descending compressor flutter, not a sustained hiss.
      const levelParam=spool.gain;
      levelParam.cancelScheduledValues(t);
      for(let i=0;i<3;i++){
        const a=t+.059*i;
        levelParam.setTargetAtTime(level*(1-i*.29),a,.004);
        levelParam.setTargetAtTime(.009,a+.015,.016);
      }
      dump=t+.18;
    }
    if(ignite)shot(white,.43,.058,.095,.7,born);
    function samples(buffer){
      if(!buffer||bank||closed)return;
      bank=buffer;
      const t=ctx.currentTime;
      if(ignite&&t-born<.32)shot(bank,.02,1.425,.97,1.045*pitch,t);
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
      if(parked&&load>.04){
        parked=false;impacts.gain.setTargetAtTime(1,t,.013);
      }
      const start=ignite&&age<1.42&&speed<2;
      const bark=start?Math.sin(Math.min(1,age/1.42)*Math.PI)**2:0;
      let rpm=Math.max(r.rpm,1480+2550*bark)+Math.sin(age*18)*23;
      if(shifting){
        lastShift=r.shifts;
        const hard=r.up&&load>.38;
        cutUntil=t+(hard?.091:r.up?.064:.048);
        rejoin=cutUntil+(hard?.098:.042);
        const hit=hard?load:0;
        blip=r.up?0:Math.min(1,speed/17)*Math.max(0,1-load);
        below=hard?Math.max(0,(6-r.gear)*.009+.062)*load:0;
        // Cut the drive for the dog-box, then catch it again in the next gear.
        engine.gain.cancelScheduledValues(t);
        engine.gain.setTargetAtTime(hard?.018:r.up?.07:.55,t,.004);
        engine.gain.setTargetAtTime(1+.22*hit,cutUntil,.006);
        engine.gain.setTargetAtTime(1,rejoin,.023);
        if(bank&&hard)shot(bank,5.116,.231,.82+.11*load,.991+(lastShift%3)*.057,t+.008);
        else if(speed>4)shot(white,1.8,.022,r.up?.059:.024,.48,t);
        if(hard){
          pop(t+.018,.68*hit,.91+.061*(lastShift%4));
          if(lastShift%3!==1)pop(t+.063,.34*hit,1.38);
          vent(t,.29*hit);
        }else if(!r.up&&blip>.42)pop(t+.077,.29*blip,1.29);
      }
      // The drive unloads for a fraction of a second, then catches. Let the
      // gearbox pitch dip during the cut, independently of frame cadence.
      if(t<rejoin&&below)rpm*=1-below*Math.min(1,(rejoin-t)/.101);
      const revMatch=blip*Math.max(0,1-Math.abs(t-cutUntil)/.081);
      rpm+=revMatch*1480;
      if(load>.73&&rpm>4100)charged=true;
      if(charged&&load<.45){
        charged=false;
        if(speed>6&&rpm>3300&&t-lastDump>.58){
          const strength=Math.min(1,rpm/6300);
          lastDump=t;pops++;
          vent(t,.64*strength);
          pop(t+.017,.66*strength,1.13);
          pop(t+.106,.4*strength,.81+.07*(pops%3));
          if(pops%2)pop(t+.181,.24*strength,1.53);
        }
      }
      const kick=Math.max(0,load-throttle);
      throttle=load;
      const wet=bank?1:0;
      const rev=Math.min(1,rpm/7800);
      const power=load*(.62+.38*rev)+.58*revMatch;
      const level=(.46+.103*speed/(speed+5)+power*.645+.29*kick)*(start&&bank?.42+.4*age:1);
      if(t>=rejoin)engine.gain.setTargetAtTime(r.limiting?.38+.71*Math.abs(Math.sin(age*48)):1,t,.009);
      motor.gain.setTargetAtTime((wet?.093+.195*power:.2+.36*power+.14*bark)*level,t,.012);
      source.frequency.setTargetAtTime(rpm/120,t,t<rejoin?.008:.014);
      intake.frequency.setTargetAtTime(920+rpm*.26+load*5800+bark*2600+revMatch*3100,t,.023);
      airbox.frequency.setTargetAtTime((280+rev*465)*pitch,t,.033);
      airbox.gain.setTargetAtTime(4.25*power+2*kick+1.9*bark,t,.019);
      whine.frequency.setTargetAtTime((310+rpm*.102+speed*7.3)*pitch,t,.048);
      box.gain.setTargetAtTime(Math.min(1,speed/18)*(.008+.038*power+.016*r.braking),t,.035);
      if(bank){
        const lo=Math.max(0,Math.min(1,(rpm-1840)/1320));
        const hi=Math.max(0,Math.min(1,(rpm-3510)/1480));
        for(let i=0;i<beds.length;i++){
          const b=beds[i],weight=i===0?1-lo:i===1?lo-hi:hi;
          b.rate.setTargetAtTime(Math.max(.55,Math.min(1.79,rpm/b.rpm*pitch*(i===2?1+.118*power:1))),t,t<rejoin?.009:.015);
          b.gain.setTargetAtTime(Math.sqrt(weight)*level*(i===2?.87:.98),t,.018);
        }
      }
      const slip=Math.min(1,r.slide+Math.max(0,r.braking-.62)*Math.min(1,speed/10));
      const loose=r.rumble;
      road.frequency.setTargetAtTime(460+speed*18+loose*450,t,.06);
      rush.gain.setTargetAtTime(Math.min(1,speed/31)*.134+loose*(.145+slip*.11),t,.042);
      tyre.frequency.setTargetAtTime(760+speed*11+slip*216+Math.sin(age*23)*54,t,.037);
      rub.gain.setTargetAtTime(slip*(.44-.28*loose),t,.04);
      turbo.frequency.setTargetAtTime(1080+rpm*.26+810*load,t,.066);
      if(t>=dump)spool.gain.setTargetAtTime(.086*power*rev,t,.021);
    }
    // A modal can freeze the very next animation frame. Finish the throttle
    // release on the audio clock, even during the cut after a hard shift.
    function park(r){
      if(closed)return;
      const t=ctx.currentTime;
      ignite=false;lastShift=r.shifts;
      next=throttle=dump=cutUntil=rejoin=below=blip=0;
      charged=false;parked=true;lastDump=t;
      engine.gain.cancelScheduledValues(t);
      impacts.gain.cancelScheduledValues(t);
      impacts.gain.setTargetAtTime(0,t,.009);
      spool.gain.cancelScheduledValues(t);
      spool.gain.setTargetAtTime(0,t,.009);
      update(r,t);
    }
    function stop(){
      if(closed)return;
      closed=true;
      const t=ctx.currentTime;
      output.gain.setTargetAtTime(0,t,.009);
      for(const v of voices)v.stop(t+.065);
      setTimeout(()=>{output.disconnect();ceiling.disconnect()},85);
    }
    return {samples,update,park,stop};
  }
  return {create};
})();
