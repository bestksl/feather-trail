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
        if(cam.ride?.kind!=='bike'||!!cam.ride.approach!==!!FieldDrive.trip.pickup)error('missing scooter');
        const pickup=cam.ride.approach,y=cam.y,moved=FieldDrive.step(0,0,.05);
        if(Math.abs(cam.y-Trail.floor(cam.x,cam.z,cam.place)-1.62)>.001||
          Math.abs(cam.y-y)>.48||cam.place===7&&!cam.ride.approach&&!Heng.rideLane(cam.x,cam.z,.09))error('left road surface');
        if(moved>(pickup?.153:.676)||cam.blocked||!World.clear(cam.x,cam.z))error('invalid riding step');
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
