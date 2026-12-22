// Advance the game's actual navigation and collision steps after picking a
// map location. No test writes to camera position or to the planned path.
module.exports=async function finishWalk(page,point){
  const end=await page.evaluate(point=>{
    const p=typeof point==='number'?(cam.place===6?Ferry.station(point):Trail.parks[cam.place].stations[point]):point;
    const error=why=>{throw Error([p.name,why,cam.x,cam.z,$('toast').textContent].join(' '))};
    if(Waypoint.goal&&!Waypoint.planning&&!FieldDrive.cruise)$('navAuto').click();
    let steps=0,riding=FieldDrive.cruise;
    while((Waypoint.planning||FieldDrive.cruise)&&++steps<15000){
      Waypoint.plan(0,0);
      if(FieldDrive.cruise){
        riding=true;
        if(cam.ride?.kind!=='bike'||cam.ride.approach)error('missing scooter');
        const moved=FieldDrive.step(0,0,.05);
        if(moved>.676||cam.blocked||!World.clear(cam.x,cam.z))error('invalid riding step');
      }
      Waypoint.tick();
    }
    if(riding&&(!cam.ride||cam.ride.approach))error('unexpected dismount');
    if(cam.ride)$('tripWalk').click();
    if(cam.ride||Waypoint.goal||Math.hypot(cam.x-p.x,cam.z-p.z)>.14)error('failed to reach stop');
    return [p.name,steps];
  },point);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  return end;
};
