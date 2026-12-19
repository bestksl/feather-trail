  let cue=null;
  function guide(cam){
    cue=null;
    const s=current;
    if(!searching||!s?.root.visible||cam.aboard||World.screened(s.point.x,s.point.z))return;
    s.bug.root.getWorldPosition(projected).project(World.field.camera);
    const {x,y,z}=projected;
    if(Math.abs(z)>=1||Math.abs(x)>.96||Math.abs(y)>.94)return;
    const d=range(s.point,cam);
    cue={x:cam.w*(1+x)*.5,y:cam.h*(1-y)*.5,close:d<=near,d};
  }
// Search controls
  function search(on){
    searching=on;cue=null;fieldMacro(on);
    if(!on){seeking=null;return}
    setAim(false);
    if(World.cam.pitch>-.34){World.cam.pitch=-.42;if(travel)travel.pitch=-.42;World.project()}
    toast('举镜取景 · 点昆虫拍特写',2000);
  }
