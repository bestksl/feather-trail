// Private rooms provide a bearing only. Exercise the pin, then simulate
// the walk in small, collision-checked steps before testing the live flock.
module.exports=async function walkRoom(page,index){
  await page.evaluate(index=>{
    const s=Shushan.stations[index],remaining=()=>Math.hypot(cam.x-s.x,cam.z-s.z);
    if(!LiveRoom.self||cam.ride||!$('navAuto').hidden)throw Error('expected a manual room walk');
    if(remaining()>1.8&&Waypoint.goal!==s)throw Error('missing bearing for '+s.name);
    const route=Waypoint.pathTo(s);
    let result;
    do{result=route.next()}while(!result.done);
    if(!result.value)throw Error('no footpath to '+s.name);
    for(const p of result.value){
      for(let i=0;i<600;i++){
        const d=Math.hypot(p.x-cam.x,p.z-cam.z);
        if(d<.01)break;
        const yaw=Math.atan2(p.x-cam.x,cam.z-p.z)-cam.yaw;
        World.walk(Math.sin(yaw),Math.cos(yaw),Math.min(.04,d/3.05),false);
      }
    }
    if(remaining()>.1||!World.clear(cam.x,cam.z))throw Error('blocked walking to '+s.name);
    World.pan((cam.yaw-s.yaw)*World.scale(),(s.pitch-cam.pitch)*World.scale());
    Waypoint.tick();
  },index);
};
