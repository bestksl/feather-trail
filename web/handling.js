// Camera input is in CSS pixels. Movement below is in fractions of walking
// speed; keep changes to foot controls separate from steering a vehicle.
const Handling=(()=>{
  function stick(radius){
    const u=Math.min(1,Math.max(0,(radius-.09)/.91));
    // Keep a quiet centre, then recover the original 40% pace at half throw.
    return u*(.78+.22*u);
  }
  function walk(rig,x,y,dt,instant){
    const length=Math.hypot(x,y);
    if(length>1){x/=length;y/=length}
    const {vx,vy}=rig;
    const brake=!length||x*vx+y*vy<0;
    const rate=brake?46:26;
    // Integrate the whole step instead of using only the end velocity.
    // A key release then travels the same few centimetres at 30 and 120 Hz.
    const a=instant?1:-Math.expm1(-rate*dt);
    const mean=instant?0:dt?a/(rate*dt):1;
    rig.vx=vx+(x-vx)*a;rig.vy=vy+(y-vy)*a;
    if(Math.abs(rig.vx)<.002)rig.vx=0;
    if(Math.abs(rig.vy)<.002)rig.vy=0;
    return [x+(vx-x)*mean,y+(vy-y)*mean];
  }
  function drag(distance,ms,mm=380){
    // Slow finger motion is for the eye, a deliberate sweep for reframing.
    // Use event time, never the number of events in a display frame.
    const speed=distance/Math.max(1,ms);
    const curve=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
    // Extra travel for a fast swipe with a long lens. Crossing a moving
    // subject never changes the gain or accelerates an eye adjustment.
    const reach=Math.min(.82,Math.max(0,(mm-300)/650));
    // Keep the original slow drag ratio even after pausing on the glass.
    return .84+.12*curve((speed-.08)/.35)+reach*curve((speed-.45)/1.05);
  }
  // Integrate lens motion over a fixed time window. An identical sweep
  // should give the same AF and sharpness at different display refresh rates.
  function motion(value,travel,dt){
    const weight=-Math.expm1(-14*dt);
    return value*(1-weight)+travel*(dt?weight/(14*dt):1);
  }
  const focusSeconds=mm=>.29+.00027*Math.min(900,mm);
  return {stick,walk,drag,motion,focusSeconds};
})();
