// The web physics and vehicle meshes run locally on the two mountain maps.
const FieldDrive=window.FieldDrive=(()=>{
  const T=THREE,store={get:k=>getSettings()[k],set:(k,v)=>save({[k]:v})};
  const available=()=>mode==='field'&&(site===4||site===5)&&(!LiveRoom.active||LiveRoom.self)&&!BirdRace.running;
  function reset(){
    cancelInput();cam.ride=null;speed=orbit=tilt=localSeats=0;guide=null;
    for(const p of ai)if(p.kind)Object.assign(p,{kind:null,driver:null,seat:0});
    Object.assign(cam,{pitch:-.025,blocked:false,flushRadius:1.68,velocityX:0,velocityZ:0});
  }
  function brake(){speed=0;guide=null;cancelInput()}
  function walk(){if(LiveRoom.self){brake();LiveRoom.transport('walk')}else dismount()}
  function receive(p){
    if(p?.kind){
      if(cam.ride?.driver!==p.driver||cam.ride?.kind!==p.kind)mount(p);
    }else if(cam.ride)dismount(true);
  }
  function mount({kind,driver=0,seat=0}){
    if(!available())return;
    openPanel('');reset();autoFocusOff();setAim(false);FieldInsects.search(false);
    selected=kind;
    Object.assign(cam,{ride:{kind,driver,seat},thermal:false,crouched:false,stance:0,pitch:0,bob:0,sway:0,blocked:false});
    cam.y=Shushan.floor(cam.x,cam.z)+1.62;
    World.project();toast(seat?'已上车 · 右手滑屏环顾':'左摇杆驾驶 · 右手滑屏环顾');
  }
  function select(kind){
    if(LiveRoom.self)return LiveRoom.transport('drive',{kind});
    if(kind==='bike'){
      const {x,z}=parking();
      if(!rideBike()){
        openPanel('');const az=World.bearing(x,Shushan.floor(x,z)+.7,z).az;
        cam.yaw+=az;World.project();toast('电瓶车在前方 '+Math.ceil(bikeRange())+' 米，走近后点骑车');
      }
    }else if(safe(cam.x,cam.z,cam.yaw,kind))mount({kind});
    else toast('请到开阔的路面上车');
  }
  // Shared driving
  return {previews,walk,receive,stageCar,atPeak,kinds,surface,get fleet(){return container},select,available,nearbyBike,pickBike,pan,chase,brake,toPeak,dismount,step,update,dispose,blocks,
    get speed(){return Math.round(Math.abs(speed)*3.6)},get route(){return guide?'取消巡航':atPeak()?'到站下车':'沿路上山'}};
})();
