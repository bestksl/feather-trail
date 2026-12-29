'use strict';
// Fast-forward only the vehicle simulation after choosing a stop. The route,
// collisions, manual dismount and destination pose all belong to the game.
module.exports=async function finishRide(page,index,{dismount=true}={}){
  // The summit shortcut already starts navigation. A second click on the
  // fading route panel would cancel the very ride we want to exercise.
  if(!await page.evaluate(()=>FieldDrive.cruise||Waypoint.planning)&&await page.isVisible('#navAuto'))await page.click('#navAuto');
  // The first trip prepares terrain and the road graph in bounded slices.
  // Wait for the game's own animation loop, including a possible rejection.
  await page.waitForFunction(()=>!Waypoint.planning);
  await page.evaluate(({index,dismount})=>{
    const station=Shushan.stations[index];
    const fail=why=>{throw Error(why+' on the way to '+station.name+' at '+[cam.x,cam.z]+' · '+$('toast').textContent)};
    if(!FieldDrive.cruise||cam.ride?.kind!=='bike')fail('No automatic ride');
    let frames=0;
    while(FieldDrive.cruise&&++frames<=10000){
      FieldDrive.step(0,0,.06);
      if(cam.blocked)fail('Blocked');
    }
    if(!cam.ride||cam.ride.approach)fail('Unexpected auto-dismount');
    if(dismount)$('tripWalk').click();
    if(FieldDrive.cruise||!!cam.ride===dismount)fail('Unexpected ride state');
    if(Math.hypot(cam.x-station.x,cam.z-station.z)>(index===7?.35:.01)||!World.clear(cam.x,cam.z))fail('Missed destination');
  },{index,dismount});
  // Let the game update the HUD, flock and input state after the last step.
  await page.waitForFunction(()=>!dialog.open&&!FieldDrive.cruise);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
};

// Tests exercising the picker still need to reach a particular trailhead.
module.exports.visit=async function visit(page,index,tap=q=>page.click(q)){
  await tap('#minimap');
  await tap('#mapStops');
  await tap('[data-stop="'+index+'"]');
  await module.exports(page,index);
};
