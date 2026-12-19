const Ferry=(()=>{
  const T=THREE,{PI,sin,cos,min,max,hypot,atan2}=Math;
  let service,port=0,voyage=null;
  // Shared navigation
  function create(scene,images){
    const island=Laoshan.create(scene,images),craft=service=ChaohuBoat.create(scene,images);
    return {...island,tick(t,lens,reduce,frame){
      island.tick(t,lens,reduce,frame);
      craft.tick(t,lens,reduce,voyage?.speed||0);
    },dispose(){island.dispose?.();craft.dispose();if(service===craft)service=null}};
  }
  function status(){
    cam.aboard=!!voyage;
    if(service)service.boat.userData.aboard=!!voyage;
    dirty=true;
  }
  function home(view){
    voyage=null;status();
    service.boat.position.set(3.4,0,docks[port].z);service.boat.rotation.y=0;
    const [,x,z,yaw,pitch]=stops[port][0];
    Object.assign(view,{x,z,y:Laoshan.floor(x,z)+1.62,yaw,pitch});
  }
  function visit(){port=0;voyage=null;charts.clear();status()}
  function move(i){
    if(voyage||!stops[port][i])return;
    const [name,x,z,yaw,pitch,note]=stops[port][i];
    openPanel('');resetMotion();
    Object.assign(cam,{x,z,yaw,pitch,y:Laoshan.floor(x,z)+1.62,blocked:false,jumpTime:0,
      velocityX:0,velocityZ:0,sway:0,bob:0,crouched:false,stance:0,flushRadius:1.68});
    World.project();group=World.flock(clock);toast(name+' · '+note,3000);
  }
  function sail(index){
    if(!service||voyage||!near()||!routes[index])return;
    openPanel('');resetMotion();autoFocusOff();FieldInsects.search(false);
    const yaw=port?PI:0;
    voyage={...routes[index],index,done:false,wait:false,speed:0,distance:0,yaw};
    Object.assign(cam,{pitch:-.098,yaw,blocked:false,sway:0,bob:0,velocityX:0,velocityZ:0,jumpTime:0,
      crouched:false,stance:0,y:2.4,flushRadius:1.8});
    status();step(0);toast('周船长 · 开船喽！想拍水鸟就叫我停船。');
  }
  function toggle(){
    if(!voyage)return openPanel(near()?'sail':'stations');
    if(panel)openPanel('');
    if(voyage.done){port=1-port;voyage=null;status();move(0);return}
    voyage.wait=!voyage.wait;voyage.speed=0;status();
  }
  function look(){
    if(!voyage)return;
    resetMotion();cam.yaw=voyage.yaw;cam.pitch=-.098;World.project();
  }
  function pick(u,v){
    const {X,Z}=chart(port);
    const i=stops[port].findIndex(([,x,z])=>hypot(X(x)-600*u,Z(z)-600*v)<39);
    if(i>=0)move(i);
  }
  return {create,home,visit,flock,sail,toggle,look,step,map,overview,near,move,pick,routes,docks,hint,
    get points(){return stops[port]},get port(){return port},get voyage(){return voyage},get aboard(){return !!voyage},
    get action(){return voyage?(voyage.done?'下船':voyage.wait?'继续航行':'停船'):(near()?'周船长':'本岸导览')},
    get remaining(){return voyage.done?docks[1-port].name:(voyage.index?'环岛':'直达')+' · '+Math.ceil(voyage.length-voyage.distance)+' m'}};
})();
