// The captain follows one of two fixed courses. The player controls only
// the camera. A separate state from cam.ride lets the bird camera work at sea.
const Ferry=(()=>{
  const T=THREE, by=id=>document.getElementById(id);
  const {PI,sin,cos,min,max,hypot,atan2}=Math;
  const root=by('camera'),button=by('ferryOpen'),hud=by('ferryHud'),pause=by('ferryPause');
  const tag=document.createElement('button');
  tag.id='captainTag';tag.type='button';tag.hidden=true;tag.setAttribute('aria-label','和周船长对话');
  tag.innerHTML='<svg viewBox="0 0 32 32"><path d="M27 14a11 10 0 0 1-14 10l-6 3 1-6C-2 8 18-3 26 10Z" fill="currentColor"/><path stroke="#18372f" stroke-linecap="round" stroke-width="2.8" d="M11 14h.1m4.5 0h.1m4.5 0h.1"/></svg><span>周船长</span>';
  root.append(tag);
  const docks=[{name:'中庙码头',z:84},{name:'姥山岛码头',z:35}];
  const stops=[['岛上码头',35,0,.13],['渔村小径',21,0,.26],['文峰塔下',5.4,-.53,.76],['岛北林缘',-22,PI,.24]];
  const paths=[
    [[3.4,84],[3.4,77],[2.9,65],[3.4,49],[3.4,35]],
    [[3.4,84],[3.4,70],[3.4,57],[-5,47],[-21,42],[-41,28],[-49,6],[-45,-17],[-27,-36],
      [0,-43],[26,-37],[44,-20],[49,3],[43,25],[26,42],[12,46],[5,43],[3.4,39],[3.4,35]]
  ];
  const routes=paths.map((path,i)=>{
    const curve=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)));
    curve.arcLengthDivisions=800;
    return {curve,length:curve.getLength(),speed:i?6.4:4.25};
  });
  let service=null,port=0,voyage=null,mapLayer,last='',marker=new T.Vector3();
  const near=()=>hypot(cam.x,cam.z-docks[port].z)<8.5;
  const heading=(x,z)=>atan2(x,-z);
  function hint(id){
    const model=Wildlife.model(id);
    if(model===7||model===8)return '湖湾 · 水面';
    if([6,15,26,29].includes(model))return '航道 · 木桩';
    if(model<=2||[9,16,17,24,25].includes(model))return '码头 · 浅滩';
    return '塔下 · 林间';
  }
  function create(scene,images){
    const land=Laoshan.create(scene,images),craft=ChaohuBoat.create(scene,images);
    service=craft;
    return {...land,tick(t,lens,reduce,group){
      land.tick(t,lens,reduce,group);
      craft.tick(t,lens,reduce,voyage?.speed||0);
      if(!voyage&&!hold&&near()&&!dialog.open){
        const pilot=craft.boat.userData.captain;
        if(pilot)pilot.getWorldPosition(marker);
        else marker.set(0,2.36,1.25).applyMatrix4(craft.boat.matrixWorld);
        marker.y+=.32;
        marker.project(lens);
        const show=marker.z<1&&marker.z>0&&Math.abs(marker.x)<.88&&marker.y<.54&&marker.y>-.56;
        tag.hidden=!show;
        if(show){tag.style.left=((marker.x+1)*50)+'%';tag.style.top=((1-marker.y)*50)+'%'}
      }else tag.hidden=true;
    },dispose(){
      land.dispose();craft.dispose();
      if(service===craft)service=null;
    }};
  }
  function status(){
    const on=!!voyage;
    if(service)service.boat.userData.aboard=on;
    cam.aboard=on;root.classList.toggle('onFerry',on);
    hud.hidden=!on;tag.hidden=true;
    if(on){
      by('ferryLeg').textContent=voyage.done?'船已靠岸':(voyage.index?'环岛 · ':'直达 · ')+docks[1-port].name;
      pause.textContent=voyage.done?'下船':voyage.wait?'请继续航行':'请停船';
      pause.classList.toggle('land',voyage.done);
    }
    last='';
  }
  function visit(id){
    voyage=null;port=0;status();button.hidden=id!==6;
    root.classList.toggle('atIsland',id===6);
    by('minimap').setAttribute('aria-label',id===6?'巢湖游船航线图':'大蜀山地图');
    by('minimap').title=id===6?'游船航线图 (N)':'大蜀山地图 (N)';
  }
  function home(view){
    // Reset to the current shore. Only a conversation can start a crossing.
    voyage=null;status();
    service.boat.position.set(3.4,0,docks[port].z);service.boat.rotation.y=0;
    if(port){
      Object.assign(view,{x:0,z:35,y:Laoshan.floor(0,35)+1.62,yaw:0,pitch:.15});
      return;
    }
    Object.assign(view,{x:-.35,z:87.9,y:2.72,yaw:.13,pitch:-.06});
  }
  function settle(z,yaw,pitch){
    releaseAll();stopScan();clearFocus();PanGyro.reset();hideTips();
    Object.assign(cam,{x:0,z,yaw,pitch,y:Laoshan.floor(0,z)+1.62,blocked:false,
      velocityX:0,velocityZ:0,sway:0,bob:0,crouched:false,stance:0,flushRadius:1.68});
    World.project();paint(true);
  }
  function depart(index){
    if(voyage||!near()||!service)return;
    dialog.close();releaseAll();stopScan();hideTips();clearFocus();PanGyro.reset();
    const route=routes[index],yaw=port?PI:0;
    voyage={...route,index,done:false,wait:false,speed:0,distance:0,yaw};
    Object.assign(cam,{pitch:-.098,yaw,blocked:false,sway:0,bob:0,velocityX:0,velocityZ:0,
      crouched:false,stance:0,y:2.4,flushRadius:1.8});
    status();step(0);paint(true);
    toast('周船长 · 开船喽！想拍水鸟就叫我停船。',2650);
  }
  function toggle(){
    if(!voyage||dialog.open||hold||travel)return;
    if(voyage.done){
      port=1-port;voyage=null;status();
      settle(port?35:86,0,port?.15:-.03);
      toast(port?'已登岛 · 沿石路上山，或点小地图去文峰塔':'回到中庙 · 码头两旁还有水鸟',3100);
      return;
    }
    voyage.wait=!voyage.wait;voyage.speed=0;status();paint(true);
    toast(voyage.wait?'周船长 · 船停稳了，慢慢拍。':'周船长 · 坐好，咱们继续。',1700);
  }
  function look(){
    if(!voyage||hold||travel)return;
    stopScan();PanGyro.reset();cam.yaw=voyage.yaw;cam.pitch=-.098;World.project();
  }
  function step(dt){
    const v=voyage;
    if(!v)return 0;
    const oldX=cam.x,oldZ=cam.z;
    if(!v.wait&&!v.done&&dt>0){
      v.speed=min(v.speed+dt*3.6,routes[v.index].speed,
        max(.48,Math.sqrt((v.length-v.distance)*5.2)));
      v.distance=min(v.length,v.distance+v.speed*dt);
      if(v.distance>=v.length){
        v.done=true;v.speed=0;status();
        toast('周船长 · '+docks[1-port].name+'到了，可以下船啦。',3600);
      }
    }
    const f=v.distance/v.length,u=port?1-f:f,dir=port?-1:1;
    const p=v.curve.getPointAt(u),tangent=v.curve.getTangentAt(u);
    const yaw=heading(tangent.x*dir,tangent.z*dir);
    if(!hold&&!travel)cam.yaw=World.angle(cam.yaw+World.angle(yaw-v.yaw));
    v.yaw=yaw;
    service.boat.position.copy(p);service.boat.rotation.y=-yaw;
    // Stand ahead of the helm so the captain stays out of a side-on shot.
    const bowSeat=1.74;
    cam.x=p.x+bowSeat*sin(yaw);cam.z=p.z-bowSeat*cos(yaw);cam.y=2.4;
    cam.velocityX=dt?(cam.x-oldX)/dt:0;cam.velocityZ=dt?(cam.z-oldZ)/dt:0;
    cam.flushRadius=1.75+v.speed*.19;
    const left=v.done?docks[1-port].name:v.wait?'已停船':Math.ceil(v.length-v.distance)+' m';
    if(by('ferryLeft').textContent!==left)by('ferryLeft').textContent=left;
    by('ferryProgress').style.transform='scaleX('+f+')';
    World.project();
    return 0;
  }
  function move(i){
    if(voyage)return;
    dialog.close();
    if(!port)settle(87.5,.12,-.055);
    else settle(...stops[i].slice(1));
  }
  function open(){
    if(!ready||dialog.open||hold||travel||cam.place!==6)return;
    const onboard=!!voyage,from=docks[port].name,to=docks[1-port].name;
    let intro,actions;
    if(onboard){
      intro=voyage.done?'已经靠稳了。您先下船，想回来随时找我。':
        voyage.wait?'等您拍好了再走，慢慢来。':'我来掌舵。您看水面，白鹭常从船头飞过。';
      actions='<button id="voyageAction" class="sailPrime">'+pause.textContent+'</button>';
    }else if(near()){
      intro=port?'回中庙吗？赶时间走直线，想看水鸟就绕岛一圈。':'去姥山岛吧？我来掌舵。您想直达，还是绕岛看鸟？';
      actions=routes.map((r,i)=>'<button class="routeChoice" data-sail="'+i+'"><span>'+(i?'绕岛观鸟':'直达'+(port?'中庙':'姥山岛'))+'</span><small>'+Math.round(r.length)+' 米　约 '+Math.ceil(r.length/r.speed+1)+' 秒</small><b>›</b></button>').join('');
    }else{
      intro='游船停在'+from+'。回到码头，和周船长说一声就能开船。';
      actions='<button class="sailPrime" data-wharf="0">回到'+from+'</button>';
    }
    const trail=port&&!onboard?'<div class="isleStops">'+stops.map(([name],i)=>'<button data-wharf="'+i+'">'+name+'</button>').join('')+'</div>':'';
    panel(onboard?'游船航线':near()?'周船长':'姥山岛导览',from+'　→　'+to,
      '<div class="ferryPanel"><canvas id="passage" width="600" height="600" aria-label="湖上航线和当前位置"></canvas>'+
      '<div class="ferryText"><div class="fleetByline">'+(onboard||near()?'寻羽 07　/　周船长':'岛上步道　/　自由拍摄')+'</div><p>'+intro+'</p>'+actions+trail+
      '<div class="ferryNote">'+(onboard?'可以转身拍鸟，点「看船头」回正视角。':'两条航线均由船长驾驶，途中可以请他停船。')+'</div></div></div>','ferryDialog');
    map(by('passage'),true);
    for(const el of dialog.querySelectorAll('[data-sail]'))el.onclick=()=>depart(+el.dataset.sail);
    for(const el of dialog.querySelectorAll('[data-wharf]'))el.onclick=()=>move(+el.dataset.wharf);
    if(onboard)by('voyageAction').onclick=()=>{dialog.close();toggle()};
  }
  button.onclick=tag.onclick=open;
  pause.onclick=toggle;by('ferryLook').onclick=look;
  // Egrets stay airborne at both ends of the crossing. Follow the tangent
  // of a narrow oval, banking most where the bird turns back over the water.
  const trips=[[-16,3,63,17,1.3,54],[-30,1.5,38,-5,3.3,44],[21,2.7,38,45,2,20],
    [34,3,-29,7,1.4,-44],[-41,2,-23,-43,3,10]];
  function flock(group,t,pose,birds){
    for(let i=0;i<trips.length;i++){
      const [x,y,z,X,Y,Z]=trips[i];
      if(hypot((X+x)*.5-cam.x,(Z+z)*.5-cam.z)>65)continue;
      const phase=i*1.74,angle=PI*(t/(11.7+i*1.18)+.36+.44*i);
      const c=cos(angle),s=sin(angle),u=(1-c)*.5;
      const vx=X-x,vz=Z-z,dx=vx*s*.5-vz*c*.135,dz=vz*s*.5+vx*c*.135;
      const beat=t*2*PI*(1.9+.042*i)+phase;
      const flap=max(0,min(1,.56+1.25*sin(2*angle+phase)));
      const shoulder=flap*cos(beat),tip=flap*cos(beat-.6),reach=.42*shoulder+.58*tip;
      const action={shoulder,tip,pull:max(0,-sin(beat))*flap,glide:1-flap,
        bank:-.48/(1+8*s*s),pitch:atan2((Y-y)*s*.5+2.9*s*c,hypot(dx,dz))*.52,
        stage:flap>.38?'振翅':'滑翔'};
      const a={x:x+vx*u-vz*s*.135,y:y+(Y-y)*u+1.45*s*s-.016*shoulder,z:z+vz*u+vx*s*.135,
        dx,dz,mode:'flight',air:1,action,wing:reach>.24?0:reach<-.35?2:1,size:.92};
      const b=pose(birds[6],t,a,'chaohu-wing-'+i);
      if(b.visible)group.push(b);
    }
  }
  const px=x=>300+x*3.47,pz=z=>204+z*3.47;
  for(const route of routes)route.line=route.curve.getPoints(140).map(p=>[p.x,p.z]);
  function outline(g,points){
    g.beginPath();for(const [x,z] of points)g.lineTo(px(x),pz(z));g.stroke();
  }
  function baseMap(){
    const page=document.createElement('canvas');page.width=page.height=600;
    const g=page.getContext('2d');
    const sky=g.createLinearGradient(0,0,520,580);sky.addColorStop(0,'#36666b');sky.addColorStop(1,'#12343b');
    g.fillStyle=sky;g.fillRect(0,0,600,600);
    g.lineWidth=1.5;g.strokeStyle='#f5f1cb29';
    for(let j=0;j<32;j++){
      const x=(j*83)%591,y=34+(j*137)%550;
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+9,y-8,x+16,y+7,x+30,y);g.stroke();
    }
    g.fillStyle='#5e794d';g.fillRect(0,pz(92),600,120);
    for(let k=0;k<6;k++){
      g.fillStyle=['#e8cd96','#87a466','#73925c','#66834e','#587a4e','#496e46'][k];
      g.beginPath();
      for(let a=0;a<2*PI;a+=.04){
        const r=1-k*.15+.024*sin(a*7.2)+.021*cos(a*9);
        g.lineTo(px(35*r*cos(a)),pz(28*r*sin(a)));
      }
      g.fill();
    }
    g.lineWidth=7;g.strokeStyle='#f2ecd2';
    outline(g,[[0,36],[0,25],[1,17],[-1,10],[0,0],[0,-22]]);
    outline(g,[[0,94],[0,82]]);
    return page;
  }
  function map(canvas,big){
    if(!mapLayer)mapLayer=baseMap();
    const g=canvas.getContext('2d'),s=canvas.width/600;
    g.setTransform(s,0,0,s,0,0);g.drawImage(mapLayer,0,0);
    for(const i of [1,0]){
      if(!big&&voyage&&voyage.index!==i)continue;
      g.strokeStyle=i?'#86e2d1':'#ffcf6f';g.lineWidth=big?6:10;
      if(i===1)g.setLineDash([13,9]);
      outline(g,routes[i].line);
      g.setLineDash([]);
    }
    if(big){
      const label=(x,y,text,align='left',color='#fff4d5')=>{
        g.textAlign=align;g.lineJoin='round';g.strokeStyle='#163331';g.lineWidth=7;
        g.font='600 25px "PingFang SC",sans-serif';g.strokeText(text,x,y);g.fillStyle=color;g.fillText(text,x,y);
      };
      label(35,55,'N ↑');label(310,58,'环岛航线','center','#b2ffeb');
      label(318,205,'文峰塔');label(316,284,'渔村');label(265,343,'姥山岛码头','right');
      label(339,426,'直达','left','#ffdc8a');label(267,504,'中庙码头','right');
      label(300,577,'巢 湖','center');
    }
    g.save();g.translate(px(cam.x),pz(cam.z));g.rotate(cam.yaw);
    const r=big?17:45;
    g.beginPath();g.moveTo(0,-r);g.lineTo(-.76*r,r);g.lineTo(0,.6*r);g.lineTo(.76*r,r);g.closePath();
    g.lineWidth=big?5:11;g.strokeStyle='#0f322d';g.stroke();g.fillStyle='#fff3b4';g.fill();g.restore();
  }
  function paint(force=false){
    const key=[Math.round(cam.x),Math.round(cam.z),Math.round(cam.yaw*28),port,!!voyage].join('/');
    if(!force&&last===key)return;
    last=key;
    const name=voyage?'航线图':near()?'和船长对话':port?'岛上导览':'回码头';
    button.querySelector('span').textContent=name;
    const mini=by('minimap');
    mini.querySelector('span').textContent=voyage?'巢湖航线':near()?docks[port].name:port?'姥山岛':'中庙';
    map(mini.querySelector('canvas'),false);
  }
  return {visit,create,home,step,paint,open,toggle,flock,hint,get voyage(){return voyage},get port(){return port}};
})();
