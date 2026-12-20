// Advance the game's actual navigation and collision steps after picking a
// map location. No test writes to camera position or to the planned path.
module.exports=async function finishWalk(page,point){
  const end=await page.evaluate(point=>{
    const p=typeof point==='number'?(cam.place===6?Ferry.station(point):Trail.parks[cam.place].stations[point]):point;
    const error=why=>{throw Error([p.name,why,cam.x,cam.z,$('toast').textContent].join(' '))};
    if(Waypoint.goal&&!Waypoint.walking)$('navAuto').click();
    let steps=0;
    while(Waypoint.walking&&++steps<15000){
      const [side,back]=Waypoint.steer(.05,0,0)||[0,0];
      const moved=World.walk(side,-back,.05,false);
      if(moved>.155||!World.clear(cam.x,cam.z))error('invalid walking step');
      Waypoint.tick();
    }
    if(Waypoint.goal||Math.hypot(cam.x-p.x,cam.z-p.z)>.14)error('failed to reach stop');
    return [p.name,steps];
  },point);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  return end;
};
