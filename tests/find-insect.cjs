// Point the actual walking camera at the insect. No synthetic focus hits.
module.exports=async function notice(p){
  // Offline single-file startup can take >10 s on a loaded machine. This
  // wait is only for the field to be ready; all later checks keep their
  // normal interaction timeouts and assertions.
  await p.waitForFunction(()=>ready&&!KitSwap.busy&&FieldInsects.current?.root.visible,null,{timeout:60000});
  await p.evaluate(()=>{
    const pos=FieldInsects.current.bug.root.getWorldPosition(new THREE.Vector3());
    cam.yaw=Math.atan2(pos.x-cam.x,cam.z-pos.z);
    cam.pitch=Math.atan2(pos.y-cam.y,Math.hypot(pos.x-cam.x,pos.z-cam.z));
    World.project();
  });
  await p.waitForFunction(()=>FieldInsects.target());
};
