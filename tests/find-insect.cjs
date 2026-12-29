// Point the actual walking camera at the insect. No synthetic focus hits.
module.exports=async function notice(p){
  // Offline single-file startup can take >10 s on a loaded machine. This
  // wait is only for the field to be ready; all later checks keep their
  // normal interaction timeouts and assertions.
  await p.waitForFunction(()=>ready&&!KitSwap.busy&&FieldInsects.current?.root.visible,null,{timeout:60000});
  await p.evaluate(()=>{
    // The 5.0 gate is separated from the flowers by a paved forecourt.
    // Walk off it using normal collision checks before aiming the finder.
    if((cam.place===4||cam.place===5)&&Shushan.v5&&!FieldInsects.searching){
      const {x,z}=FieldInsects.current.point;
      const distance=()=>Math.hypot(x-cam.x,z-cam.z);
      if(distance()>3.2){
        cam.yaw=Math.atan2(x-cam.x,cam.z-z);
        for(let i=0;i<180&&distance()>2.55;i++)World.walk(0,1,1/60,false);
        World.walk(0,0,1/60,false);
        if(distance()>2.55)throw Error('No route from the gate to the flower');
      }
    }
    const pos=FieldInsects.current.bug.root.getWorldPosition(new THREE.Vector3());
    cam.yaw=Math.atan2(pos.x-cam.x,cam.z-pos.z);
    cam.pitch=Math.atan2(pos.y-cam.y,Math.hypot(pos.x-cam.x,pos.z-cam.z));
    World.project();
  });
  await p.waitForFunction(()=>FieldInsects.target());
};
