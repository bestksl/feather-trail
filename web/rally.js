// SI units, positive steering to the right. Integrate the path separately
// from the shell: the tail can step out and come back without spinning the view.
const RallyDrive=(()=>{
  const limiter=7950,redline=7710,idle=1480;
  // Road speeds at the shift light. Short first, close-ratio upper gears.
  const tops=[34,54,82,111,144,177,211].map(v=>v/3.6);
  const clip=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
  const damp=(x,to,k,dt)=>x+(to-x)*-Math.expm1(-k*dt);
  function create(){
    return {gear:1,auto:true,speed:0,rpm:idle,load:0,braking:0,steer:0,slip:0,slide:0,
      turn:0,delta:0,axle:0,roll:0,pitch:0,cut:0,cool:0,shifts:0,up:false,limiting:false,
      reverseHold:0,elapsed:0,rumble:0,jerk:0};
  }
  function stop(r){
    Object.assign(r,{gear:1,speed:0,rpm:idle,load:0,braking:0,steer:0,turn:0,slip:0,slide:0,
      delta:0,axle:0,cut:0,cool:0,limiting:false,reverseHold:0,jerk:0,rumble:0,pitch:0,roll:0});
  }
  function shift(r,dir){
    const g=r.gear+dir;
    if(!r.gear||g<1||g>6||r.cool>0||r.speed>tops[g]*1.01)return false;
    r.gear=g;r.shifts++;r.up=dir>0;
    r.cut=r.up?.085:.115;r.cool=.235;
    r.jerk=r.up?1:-.55;
    return true;
  }
  function tick(r,side,forward,handbrake,dirt,dt){
    r.elapsed+=dt;
    const speed=Math.abs(r.speed),prev=r.speed;
    side=clip(side,-1,1);forward=clip(forward,-1,1);
    // A diagonal thumb gesture should still be enough for a power slide.
    const raw=clip((Math.abs(forward)-.055)*1.28);
    const pedal=clip(raw*(1+.48*Math.abs(side)));
    const backing=forward<0&&pedal>0;
    if(backing&&r.gear&&r.speed<=.08){
      r.reverseHold+=dt;
      if(r.reverseHold>.16){r.gear=0;r.cut=0;r.cool=.14}
    }else r.reverseHold=0;
    if(r.gear===0&&forward>.055&&r.speed>=-.08){r.gear=1;r.cut=0;r.cool=.14}
    const brake=backing===!!r.gear?pedal:0;
    const gas=brake||handbrake?0:pedal;
    r.load=damp(r.load,gas,gas>r.load?21:13,dt);
    r.braking=handbrake?1:brake;
    r.cut=Math.max(0,r.cut-dt);
    r.cool=Math.max(0,r.cool-dt);
    r.jerk=damp(r.jerk,0,11,dt);
    const roadRPM=redline*speed/tops[r.gear];
    if(r.gear&&r.auto&&!r.cool){
      // The stick recentres over several frames. As its load falls so
      // does the shift threshold, which must not trigger an upshift on lift.
      if(gas>.14&&gas+.01>=r.load&&roadRPM>=5300+2410*gas)shift(r,1);
      else if(r.gear>1&&roadRPM<2650+1550*r.load)shift(r,-1);
    }
    if(r.gear>1&&speed<1.5&&!r.cut)r.gear=1;
    const coupled=redline*speed/tops[r.gear];
    const launch=idle+r.load*(r.gear===1?2350:r.gear===0?1550:720);
    const rpm=Math.max(launch,coupled*(1+.057*r.slide));
    r.limiting=!r.cut&&rpm>limiter-(r.limiting?156:38)&&r.load>.65;
    r.rpm=damp(r.rpm,Math.min(limiter,rpm)+(r.limiting?-170*(1+Math.sin(r.elapsed*112)):0),
      r.cut?32:r.rpm<rpm?13:8,dt);

    r.steer=damp(r.steer,side,Math.abs(side)>.06?14:17,dt);
    const turn=Math.abs(r.steer);
    const sharp=clip((turn-.49)/.42);
    const loose=clip((speed-5)/6);
    const slide=r.gear?loose*sharp*(handbrake?1:.48+.52*r.load):0;
    r.slide=damp(r.slide,slide,slide>r.slide?8:5.2,dt);
    const grip=dirt?.89:1;
    // Slow-speed steering lock, speed-sensitive at pace. Soft scrubbing
    // sheds speed in a sustained hard turn so a held stick tightens the arc.
    const lock=Math.min(speed*.276,2.05/(1+speed*.038));
    const turnRate=lock*r.steer*(.84+.16*turn)*(1+.32*r.slide)*(r.gear?1:-1);
    r.turn=damp(r.turn,turnRate,12,dt);
    const oldSlip=r.slip;
    const angle=r.steer*r.slide*(handbrake?.72:dirt?.56:.48);
    r.slip=damp(oldSlip,angle,Math.abs(angle)>Math.abs(oldSlip)?8:6,dt);
    r.delta=r.turn*dt+r.slip-oldSlip;
    r.axle=r.steer*(.55/(1+speed*.105))-.84*r.slip;
    const torque=.72+.28*clip((r.rpm-1400)/3000)-.14*clip((r.rpm-6150)/1750);
    const traction=Math.min(8.8,185/Math.max(speed,1))*torque*grip;
    const power=r.cut||r.limiting&&Math.sin(r.elapsed*112)>.05?0:gas*traction*(r.gear?1:.54);
    const rolling=.46+.00067*speed*speed+(dirt?.52:0)+(1-r.load)*1.45;
    const scrub=turn*turn*speed*(.045+.014*speed)+r.slide*speed*.19;
    const sign=r.gear?1:-1;
    const grade=sign*Math.sin(r.slope||0)*5.6;
    const decel=Math.max(.35,rolling+grade)+scrub+brake*12.8+(handbrake?8.4:0);
    r.speed=sign*clip(speed+(power-decel)*dt,0,tops[r.gear]*limiter/redline);
    const accel=(r.speed-prev)/dt;
    r.pitch=damp(r.pitch,clip(accel*.0032,-.047,.028)-r.jerk*.015,11,dt);
    r.roll=damp(r.roll,clip(r.turn*speed*.0034,-.054,.054),9,dt);
    r.rumble=dirt?Math.min(1,speed*.12):0;
  }
  // Navigation owns the centreline and speed. Run the same transmission and
  // suspension without integrating its already collision-tested path twice.
  function follow(r,speed,yawRate,dirt,dt){
    const prev=r.speed,back=speed<0,sign=back?-1:1;
    const accel=(Math.abs(speed)-Math.abs(prev))/Math.max(dt,.001);
    // A backwards approach does not rotate the body by half a turn. The
    // front wheels steer the opposite way for a given signed yaw rate.
    const input=Math.abs(speed)<.05?0:clip(.42+accel*.109,.06,1);
    r.speed=speed;r.gear=back?0:Math.max(1,r.gear);
    tick(r,clip(sign*yawRate*(1+Math.abs(speed)*.038)/2.05,-1,1),input*sign,false,dirt,dt);
    r.speed=speed;r.slip=r.delta=0;r.turn=yawRate;
    r.braking=clip(-accel/8);
    r.axle=sign*Math.atan(2.54*yawRate/Math.max(4,Math.abs(speed)));
    r.pitch=damp(r.pitch,clip((speed-prev)/Math.max(dt,.001)*.003,-.047,.028),13,dt);
  }
  return {create,stop,shift,tick,follow,redline,limiter,idle};
})();
