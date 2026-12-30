// The captain follows a fixed course. Passengers can move on the large
// boat without changing its speed or bearing. A separate state from cam.ride lets the bird camera work at sea.
const Ferry=(()=>{
  const T=THREE, by=id=>document.getElementById(id);
  const {PI,sin,cos,min,max,hypot,atan2}=Math;
  const root=by('camera'),button=by('ferryOpen'),hud=by('ferryHud'),pause=by('ferryPause');
  const mini=by('minimap'),compass=mini.querySelector('canvas'),label=mini.querySelector('span');
  const action=button.querySelector('span'),remaining=by('ferryLeft'),progress=by('ferryProgress');
  const tag=document.createElement('button');
  tag.id='captainTag';tag.type='button';tag.hidden=true;tag.setAttribute('aria-label','和周船长对话');
  tag.style.left=tag.style.top='0';
  tag.innerHTML='<svg viewBox="0 0 32 32"><path d="M27 14a11 10 0 0 1-14 10l-6 3 1-6C-2 8 18-3 26 10Z" fill="currentColor"/><path stroke="#18372f" stroke-linecap="round" stroke-width="2.8" d="M11 14h.1m4.5 0h.1m4.5 0h.1"/></svg><span>周船长</span>';
  root.append(tag);
  const docks=[{name:'中庙码头',z:27},{name:'姥山岛码头',z:Laoshan.worldZ(91)}];
  // Rows are [name, x, z, yaw, pitch, field note]. Navigation never takes
  // a visitor across the water. Both piers require a chat with the skipper.
  const stops=[
    [
      ['中庙码头',-14.5,27,2.03,-.08,'沿浮码头向周船长问航线，或沿灯架回湖街。'],
      ['中庙老街',0,225,PI/2,.08,'沿街穿过屋檐和树荫，听听枝头的鸟声。'],
      ['西岸浅滩',-88,Laoshan.coast(-88)+4.5,.15,-.12,'沿着水线慢慢走，找在浅滩觅食的水鸟。'],
      ['东岸芦湾',88,Laoshan.coast(88)+4.5,0,-.14,'压低机位，在芦苇与木桩间寻找翠鸟。'],
      ['后山远眺',0,264,0,-.14,'沿山路俯瞰巢湖，看看林缘的枝头。'],
      ['昭忠祠',-170,261.8,0,-.26,'红石矶上，沿石阶走进淮军总祠，听松间鸟鸣。'],
      ['红石矶',-200,Laoshan.coast(-200)+5.6,.5,-.08,'临湖栈道尽头听涛，看红石矶外的鱼群与水鸟。'],
      ['望姥亭',0,309.6,0,-.06,'后山松岭的望姥亭，回望湖心姥山岛与文峰塔。'],
      ['西港栈桥',-32,162,0,-.06,'沿长廊走到港池外，看白鹭掠过水面。'],
      ['东港栈桥',32,162,0,-.06,'走到东侧栈桥，等水鸟掠过远处的浮标。'],
      ['西湾亭',-260,225,0,.02,'沿西边的湖岸走进临水的木亭。'],
      ['东湾村',260,225,0,0,'沿东湾村前的湖堤寻找水边的鹭群。'],
      ['松涛岭',-260,372+12*Math.sin(-260*.024),0,-.12,'登上后山的松林小径，回看中庙港湾。'],
      ['东岭茶坡',180,372+12*Math.sin(180*.024),0,-.12,'在后山坡地和林缘观察飞过的林鸟。'],
      ['凤凰矶',-131,-153,.1,.01,'沿中庙临湖石堤走到尽头，远眺湖心的文峰塔。'],
      ['中庙殿前',-131,-84,-.49,.21,'从街口穿过广场，抬头看红墙重檐。'],
      ['中庙步行街',-131,64,0,.06,'沿十八沓步行街往庙前广场走，横巷通往湖边的码头。'],
      ['临湖商街',-78.9,55,-.235,.016,'沿石阶下到树荫里，左手是老店，右手是巢湖。'],
      ['湖街石阶',Laoshan.promenadeX(152),152,-.192,-.245,'坡顶是临湖广场。下方通往中庙，沿广场往里走可到老街。'],
      ['中庙停车场',-207,195,1.46,.022,'沿树荫走到斑马线，穿过牌坊就是步行街。']
    ],[
      ['岛上码头',0,Laoshan.worldZ(91),0,.1,'穿过码头步道，沿村道上山看文峰塔。'],
      ['渔村小径',-42,Laoshan.worldZ(-89),-.44,.04,'从三友树旁走到古井，再沿石板街进村。'],
      ['文峰塔下',Laoshan.towerX-14,Laoshan.islandZ+8.7,1.03,.76,'抬头看七层古塔，沿山脊远眺巢湖。'],
      ['岛北林缘',520,Laoshan.worldZ(-340),PI/2,-.12,'穿过山脊，在临湖林缘等飞过的白鹭。'],
      ['西山观景',508,Laoshan.worldZ(-687),0,-.19,'沿山脊向西，看看湖面上的水鸟。'],
      ['东岸山径',132,Laoshan.worldZ(-160),2.46,-.19,'沿山径走近湖岸，在迎光的树梢找鸟。'],
      ['圣妃庙',-412,Laoshan.worldZ(-79),0,.34,'林间的红墙小院，古槐上挂着祈愿红绸。'],
      ['南塘遗址',-259,Laoshan.worldZ(-572.6),0,-.07,'旧船旁晾着渔网。绕过网架，沿渔舍之间的石径走到南船塘。'],
      ['旧酒店',-394.3,Laoshan.worldZ(-409.5),0,.16,'穿过中庭，留意旧酒店空窗和水泥梁间的动静。'],
      ['小渔村',-320,Laoshan.worldZ(-191),-.123,-.045,'沿青石板街走过渔家小店，听屋脊上的鸟声。'],
      ['西村巷',-76,Laoshan.worldZ(-600),-PI/2,0,'穿过晒网架和灰瓦屋，循鸟鸣走向林间。'],
      ['听风岭',534,Laoshan.worldZ(-512),0,.08,'在山脊背风处停步，观察远处的树冠。'],
      ['北船塘',-405,Laoshan.worldZ(-292),-1.35,-.105,'走上渔村木栈桥，沿着浮子找一找停在系船桩上的水鸟。'],
      ['茶园坡',184,Laoshan.worldZ(-543),1.57,.09,'沿茶园缓行，找林鸟在枝头跳跃的身影。'],
      ['东岭林缘',372,Laoshan.worldZ(-269),2,0,'从高处俯瞰东岸，留意林隙间的飞鸟。'],
      ['老虎塘',78,Laoshan.worldZ(-348),0,-.29,'穿过竹园到老虎塘，看看水面有没有野鸭。'],
      ['酒店前广场',...Laoshan.courtView,PI-Laoshan.hotel.yaw,.19,'沿两侧弧形车道登上门廊，从正中门洞进入废弃大堂，沿楼梯下到内院。'],
      ['姥山村古井',-88,Laoshan.worldZ(-204),-2.15,-.17,'井沿旁就是村口，顺着石板路往里走，两边是渔家小店。'],
      ['月亮亭',-239.1,Laoshan.worldZ(Laoshan.moon.z),-PI/2,-.105,'沿石径走进月亮亭，留意檐角和村边树梢。向北可到北船塘。'],
      ['南船塘',-280,Laoshan.worldZ(-672),2.35,-.115,'从弯堤回望渔村，沙滩上晾着渔网。留意浅水和系船桩上的水鸟。']
    ]
  ];
  // Straight lead-ins prevent spline overshoot by the channel stakes
  // and keep both stern corners parallel to the pier during approach.
  const paths=[
    [[3.4,-90],[3.4,-180],[3.4,-2410],[3.4,-2550],[3.4,-3000],[3.4,-3200],
      [3.4,-3230],[3.4,-3247],[0,Laoshan.worldZ(91)]],
    [[3.4,-90],[3.4,-180],[3.4,-2410],[3.4,-2550],[-67,-3090],[-319,-3165],
      [-321,-3311],
      [-539,-3334],
      [-617,-3491],
      [-600,-3664],
      [-505,-3808],
      [-491,-3966],
      [-392,-4089],
      [-278,-4201],
      [-140,-4306],
      [32,-4360],
      [216,-4348],
      [440,-4371],
      [649,-4281],
      [898,-4164],
      [890,-3894],
      [624,-3664],
      [550,-3526],
      [406,-3448],
      [298,-3399],
      [232,-3318],
      [145,-3243],
      [90,-3220],
      [60,-3218],
      [36,-3224],
      [20,-3232],
      [11,-3240],
      [5,-3246],
      [-1,-3251],
      [-4.6,-3256],
      [-4.6,-3263],
      [-4.6,-3270],
      [-5.72,-3280],
      [0,Laoshan.worldZ(91)]]
  ];
  // No speed control or skip while aboard. Only the skipper handles
  // departure, braking and low-speed approaches to the two piers.
  const mooring=(port,fast)=>ChaohuBoat.berth(port,fast,docks[1].z);
  const fleet=[{name:'游船',label:'大游船',duration:180,seat:11.99,height:5.59},
    {name:'快艇',label:'小快艇',duration:60,seat:1.74,height:2.4}];
  // Integrate a piecewise linear speed profile analytically. The scheduled
  // time includes backing and both harbour approaches, even on island loops.
  function passage(ship,length,back){
    const fast=ship===fleet[1],speed=fast?13:6,approach=fast?93:110;
    const ramp=fast?1.2:2,blend=fast?3:6;
    const reverse=back?back/2.7+1.8:0,shift=back?1.2:0;
    const harbor=approach/speed+ramp/2;
    const open=ship.duration-reverse-shift-2*harbor;
    const cruise=(length-back-2*approach-speed*blend)/(open-blend);
    const legs=[];
    let t=0,d=0;
    function leg(span,u,v){
      legs.push({t,d,end:t+span,u,a:(v-u)/span});
      t+=span;d+=(u+v)*.5*span;
    }
    if(back){
      leg(1.8,0,2.7);leg(reverse-3.6,2.7,2.7);leg(1.8,2.7,0);leg(shift,0,0);
    }
    leg(ramp,0,speed);leg(harbor-ramp,speed,speed);
    leg(blend,speed,cruise);leg(open-blend*2,cruise,cruise);leg(blend,cruise,speed);
    leg(harbor-ramp,speed,speed);leg(ramp,speed,0);
    return {ship:{...ship,speed:cruise},advance(v,elapsed){
      if(v.resume<1){
        const r=min(elapsed,1-v.resume);
        elapsed+=r*(v.resume+.5*r-1);v.resume+=r;
      }
      const time=v.time=min(ship.duration,v.time+elapsed);
      v.astern=time<reverse;
      v.dwell=v.astern?0:max(0,reverse+shift-time);
      if(time>=ship.duration-1e-8){v.distance=length;v.speed=0;v.done=true;return}
      if(v.dwell){v.distance=back;v.speed=0;return}
      const leg=legs.find(l=>l.end>time),u=time-leg.t;
      v.speed=(leg.u+leg.a*u)*v.resume;
      v.distance=leg.d+u*(leg.u+.5*leg.a*u);
    }};
  }
  let choice=1;
  function buildRoute(path,fast,returning){
    const start=mooring(0,fast),end=mooring(1,fast);
    // Astern to a full stop, then ahead and turn toward the island. Keep reverse
    // separate from the spline to avoid a 180° flip at zero velocity.
    const back=fast||returning?0:48;
    const lead=fast?[[12,33.6],[31,26],[39,5],[30,-23],[9,-51]]:
      returning?[[-2,18],[18,18],[32,18],[48,8],[45,-16],[6,-42],[-5.72,-68]]:
      [[14,18],[1,13],[-5,0],[-5.72,-24]];
    const points=[[start.x+back,start.z],...lead,
      ...path.slice(0,-1).map(([x,z])=>[x===3.4?-5.72:x,z]),[end.x,end.z]];
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)));
    curve.arcLengthDivisions=2400;
    const run=curve.getLength(),length=back+run;
    const line=[[start.x,start.z],...curve.getPoints(300).map(p=>[p.x,p.z])];
    function sample(distance){
      if(distance<back)return {x:start.x+distance,z:start.z,yaw:start.yaw};
      const u=min(1,max(0,returning?1-distance/run:(distance-back)/run));
      const p=curve.getPointAt(u),d=curve.getTangentAt(u),sign=returning?-1:1;
      return {x:p.x,z:p.z,yaw:atan2(sign*d.x,-sign*d.z)};
    }
    return {length,back,line,sample,...passage(fleet[Number(fast)],length,back)};
  }
  const routes=[false,true].map(returning=>[false,true].map(fast=>paths.map(path=>buildRoute(path,fast,returning))));
  let service=null,port=0,voyage=null,last='',marker=new T.Vector3();
  let tagX,tagY,lastPaint=-Infinity,lastProgress=-1;
  const near=()=>port?hypot(cam.x,cam.z-docks[1].z)<8.5:Laoshan.board(cam.x,cam.z)&&cam.x>=-41&&Math.abs(cam.z-27)<=4.5;
  const hint=id=>Wildlife.islandHint(id);
  function create(scene,images){
    const land=Laoshan.create(scene,images),craft=ChaohuBoat.create(scene,images,docks,land.shoreline);
    service=craft;service.select(choice===1);
    gulls=gullRoutes();
    return {...land,blocksBoat:craft.blocks,tick(t,lens,reduce){
      land.tick(t,lens,reduce,!!voyage);
      craft.tick(t,lens,reduce,voyage?.astern?-voyage.speed:voyage?.speed||0);
      if(!voyage&&!cam.ride&&!cam.bio&&!hold&&near()&&!dialog.open){
        const pilot=craft.boat.userData.captain;
        if(pilot)pilot.getWorldPosition(marker);
        else marker.set(0,2.36,1.25).applyMatrix4(craft.boat.matrixWorld);
        marker.y+=.32;
        marker.project(lens);
        const show=marker.z<1&&marker.z>0&&Math.abs(marker.x)<.88&&marker.y<.54&&marker.y>-.56;
        if(tag.hidden===show)tag.hidden=!show;
        if(show){
          // Move the label without laying out the HUD as the camera turns.
          const x=Math.round((marker.x+1)*cam.w*.5),y=Math.round((1-marker.y)*cam.h*.5);
          if(x!==tagX||y!==tagY){
            tag.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)';
            tagX=x;tagY=y;
          }
        }
      }else if(!tag.hidden)tag.hidden=true;
    },dispose(){
      land.dispose();craft.dispose();
      if(service===craft)service=null;
    }};
  }
  function legLabel(v){
    by('ferryLeg').textContent=v.done?'船已靠岸':(v.deck?.zone||v.ship.label)+' · '+(v.index?'环岛':docks[1-port].name);
  }
  function status(){
    const on=!!voyage;
    if(service)service.boat.userData.aboard=on;
    cam.aboard=on;root.classList.toggle('onFerry',on);root.classList.toggle('onDeck',!!voyage?.deck);
    hud.hidden=!on;tag.hidden=true;
    if(on){
      legLabel(voyage);
      pause.textContent=voyage.done?'下船':voyage.wait?'请继续航行':'请停船';
      pause.classList.toggle('land',voyage.done);
    }
    last='';
  }
  function visit(id){
    voyage=null;port=0;status();button.hidden=id!==6;
    root.classList.toggle('atIsland',id===6);
    mini.setAttribute('aria-label',id===6?'巢湖游船航线图':'大蜀山地图');
    mini.title=id===6?'游船航线图 (N)':'大蜀山地图 (N)';
  }
  function dockSelected(){
    service.select(choice===1);
    const {x,z,yaw}=mooring(port,choice===1);
    service.boat.position.set(x,0,z);service.boat.rotation.y=-yaw;
  }
  function home(view){
    // Reset to the current shore. Only a conversation can start a crossing.
    voyage=null;status();
    dockSelected();
    const [,x,z,yaw,pitch]=stops[port][0];
    Object.assign(view,{x,z,y:World.footing(x,z)+1.62,yaw,pitch});
  }
  function settle(x,z,yaw,pitch){
    releaseAll();stopScan();clearFocus();PanGyro.reset();hideTips();
    Object.assign(cam,{x,z,yaw,pitch,y:World.footing(x,z)+1.62,blocked:false,
      velocityX:0,velocityZ:0,sway:0,bob:0,crouched:false,stance:0,flushRadius:5.2});
    World.project();paint(true);
  }
  function depart(index){
    if(cam.ride){toast('请先下车再乘船');return}
    if(voyage||!near()||!service)return;
    Waypoint.clear();dialog.close();releaseAll();stopScan();hideTips();clearFocus();PanGyro.reset();
    const route=routes[port][choice][index],yaw=route.sample(0).yaw;
    service.select(choice===1);
    const deck=choice?null:{x:0,z:-route.ship.seat,level:2,zone:'二层船头'};
    voyage={...route,deck,index,astern:route.back>0,dwell:0,done:false,wait:false,speed:0,distance:0,time:0,resume:1,yaw};
    Object.assign(cam,{pitch:-.098,yaw,blocked:false,sway:0,bob:0,velocityX:0,velocityZ:0,
      crouched:false,stance:0,y:2.4,flushRadius:5.2});
    if(typeof Rescue!=='undefined')Rescue.ferry(port,true);
    status();step(0);paint(true);
    toast(deck?(route.back?'倒船离泊':'游船开航')+' · 沿两侧走到后甲板，下楼进客舱':'周船长 · 开船喽！想拍水鸟就叫我停船。',3200);
  }
  function toggle(){
    if(!voyage||dialog.open||hold||travel)return;
    if(voyage.done){
      port=1-port;voyage=null;dockSelected();status();
      if(typeof Rescue!=='undefined')Rescue.ferry(port,false);
      settle(...stops[port][0].slice(1,5));
      toast(port?'已登岛 · 沿石路上山，或点小地图去文峰塔、圣妃庙':'回到中庙 · 点小地图逛老街、昭忠祠和红石矶',3100);
      return;
    }
    voyage.wait=!voyage.wait;voyage.speed=0;voyage.resume=0;status();paint(true);
    toast(voyage.wait?'周船长 · 船停稳了，慢慢拍。':'周船长 · 坐好，咱们继续。',1700);
  }
  function look(){
    if(!voyage||hold||travel)return;
    stopScan();PanGyro.reset();cam.yaw=voyage.yaw;cam.pitch=-.098;World.project();
  }
  function step(dt,side=0,forward=0,elapsed=dt){
    const v=voyage;
    if(!v)return 0;
    const oldX=cam.x,oldZ=cam.z;
    if(!v.wait&&!v.done&&elapsed>0){
      v.advance(v,elapsed);
      if(v.done){
        status();
        toast('周船长 · '+docks[1-port].name+'到了，可以下船啦。',3600);
      }
    }
    const f=v.distance/v.length,p=v.sample(v.distance),yaw=p.yaw;
    if(!hold&&!travel)cam.yaw=World.angle(cam.yaw+World.angle(yaw-v.yaw));
    v.yaw=yaw;
    service.boat.position.set(p.x,0,p.z);service.boat.rotation.y=-yaw;
    let moved=0,x=0,z=-v.ship.seat;
    cam.y=v.ship.height;
    if(v.deck){
      const d=v.deck,zone=d.zone;
      moved=ChaohuBoat.walkDeck(d,side,forward,cam.yaw-yaw,dt,!!hold);
      if(d.zone!==zone)legLabel(v);
      x=d.x;z=d.z;cam.y=2.97+2.62*(d.level-1);
      cam.walked+=moved;cam.stride+=moved*3.98;
    }
    cam.x=p.x+x*cos(yaw)-z*sin(yaw);cam.z=p.z+x*sin(yaw)+z*cos(yaw);
    cam.velocityX=dt?(cam.x-oldX)/dt:0;cam.velocityZ=dt?(cam.z-oldZ)/dt:0;
    cam.flushRadius=5.2+min(26,v.speed)*.19;
    const left=v.done?docks[1-port].name:v.wait?'已停船':v.astern?'倒船 '+Math.ceil(v.back-v.distance)+' m':v.dwell?'换向中':Math.ceil(v.length-v.distance)+' m';
    if(remaining.textContent!==left)remaining.textContent=left;
    const fraction=Math.round(f*1000);
    if(fraction!==lastProgress){
      progress.style.transform='scaleX('+(fraction/1000)+')';
      lastProgress=fraction;
    }
    World.project();
    return moved;
  }
  const onShore=z=>port?z<144-Laoshan.gap:z>=-159;
  function station(i){
    const [name,x,z,yaw,pitch]=stops[port][i];
    const stop={name,x,z,yaw,pitch};
    // Approach the curved arm from dry land. A coarse search aimed
    // across the water can spend seconds exploring the entire shore.
    if(port&&i===19&&!Laoshan.board(cam.x,cam.z)){
      const arm=Laoshan.southArm;
      const end=arm.findIndex(([u,v])=>u===x&&Laoshan.worldZ(v)===z);
      if(end>0)stop.via=arm.slice(0,end).map(([u,v])=>({x:u,z:Laoshan.worldZ(v)}));
    }
    // Line up with the opening between the two flights of stairs.
    if(!port&&i===0&&cam.x< -76)stop.via=[{x:-78.8,z:27},{x:-44,z:27}];
    if(!port&&i===17&&cam.z>=150&&cam.x> -102){
      const turns=[156,152,138,95];
      if(cam.z<152&&Math.abs(cam.x-Laoshan.promenadeX(cam.z))>2)return stop;
      stop.via=turns.filter(t=>t<cam.z).map(t=>({x:Laoshan.promenadeX(t),z:t}));
    }
    return stop;
  }
  // Spread close-together landing labels. Hit regions follow their text.
  const offsets=[
    [[0,53],[0,65],[-22,23],[40,-15],[96,12],[-21,51],[-52,22],[0,48],[-21,-14],[62,-19],[-34,39],[0,48],[0,38],[0,34],[56,-10],[-63,25],[-72,3],[71,-5],[-94,5],[-91,-44]],
    [[0,0],[0,0],[0,0],[0,0],[0,0],[5,0],[0,0],[-5,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]
  ];
  function pick(u,v,tolerance){
    if(voyage)return false;
    const {X,Z,scale}=chart(port);
    let nearest=-1,named=-1,best=tolerance*600/720;
    stops[port].forEach(([name,x,z],i)=>{
      const dx=X(x)-u*600,dz=Z(z)-v*600;
      const d=Math.hypot(dx,dz);
      if(tolerance&&Math.abs(dx+offsets[port][i][0])<=name.length*10&&Math.abs(dz+offsets[port][i][1]-7)<=12)named=i;
      if(d<best){nearest=i;best=d}
    });
    if(named>=0&&(nearest<0||best>8))nearest=named;
    if(nearest>=0)return Waypoint.mark(station(nearest));
    return Waypoint.pin((u*600-X(0))/scale,(v*600-Z(0))/scale);
  }
  function open(guide=false){
    if(!ready||dialog.open||hold||travel||cam.bio||cam.place!==6)return;
    show(guide===true);
  }
  function show(guide){
    const onboard=!!voyage,from=docks[port].name,to=docks[1-port].name;
    const area=port?'姥山岛':'中庙',local=!onboard&&(cam.ride||guide||!near());
    let intro,actions,note;
    if(onboard){
      intro=voyage.done?'已经靠稳了。您先下船，想回来随时找我。':
        voyage.wait?'等您拍好了再走，慢慢来。':'我来掌舵。您看水面，白鹭常从船头飞过。';
      actions='<button id="voyageAction" class="sailPrime">'+pause.textContent+'</button>';
      note=voyage.deck?'沿船舷绕行。后甲板中央楼梯通往一层，点「看船头」回正视角。':'可以转身拍鸟，点「看船头」回正视角。';
    }else if(local){
      intro=port?'从北船塘穿过渔村，沿环岛路去南船塘看水鸟。':'从步行街逛到中庙，沿湖边的石堤走到凤凰矶。';
      actions='<div class="isleStops">'+stops[port].map(([name,x,z],i)=>{
        const d=Math.round(hypot(cam.x-x,cam.z-z));
        return '<button data-wharf="'+i+'"><span>'+name+'</span><small>'+(d<4?'附近':d+' m')+'</small></button>';
      }).join('')+'</div>'+(near()&&!cam.ride?'<button id="askSkipper" class="sailPrime">和周船长对话</button>':'');
      note=cam.ride?'点地图或地名更换目的地。去对岸请先下车，再找周船长。':'点地图或地名，跟箭头走或选「沿路骑行」。去对岸请在码头乘船。';
    }else{
      intro=port?'回中庙可以选大游船或小快艇。途中想拍鸟就叫我停船。':'大游船先倒出泊位，小快艇快速出发。两种船都能停船拍鸟。';
      const ship=fleet[choice];
      actions='<div class="vesselPick" role="group" aria-label="选择船型">'+fleet.map((s,i)=>
        '<button data-ship="'+i+'" aria-pressed="'+(choice===i)+'">'+s.label+(i?' · 快速':' · 定速')+'</button>').join('')+'</div>'+
        routes[port][choice].map((r,i)=>{
          const seconds=ship.duration;
          return '<button class="routeChoice" data-sail="'+i+'"><span>'+(i?'绕岛观鸟':'直达'+(port?'中庙':'姥山岛'))+'</span><small>'+(r.length/1000).toFixed(1)+' km　约 '+Math.floor(seconds/60)+'分'+String(seconds%60).padStart(2,'0')+'秒</small><b>›</b></button>';
        }).join('')+
        '<button id="guideShore">先逛逛'+area+'　·　'+stops[port].length+' 处鸟点</button>';
      note=choice?'快艇为固定座位。航程不含停船拍照时间。':'大游船可自由走动，后甲板楼梯通往一层客舱。航程不含停船。';
    }
    panel(local?area+'导览':onboard?'游船航线':'周船长',local?'岸上探索　/　'+stops[port].length+' 处鸟点':from+'　→　'+to,
      '<div class="ferryPanel"><canvas id="passage" width="600" height="600" aria-label="湖上航线和当前位置"></canvas>'+
      '<div class="ferryText"><div class="fleetByline">'+(local?(port?'环山步道　/　岛岸':'中庙老街　/　湖岸'):'旷野之翼 07　/　周船长')+'</div><p>'+intro+'</p>'+actions+
      '<div class="ferryNote">'+note+'</div></div></div>','ferryDialog');
    const passage=by('passage');
    map(passage,true,local);
    if(local)passage.onclick=e=>{
      if(pick(e.offsetX/passage.clientWidth,e.offsetY/passage.clientHeight,23))FieldMap.confirmSelection();
    };
    for(const el of dialog.querySelectorAll('[data-ship]'))el.onclick=()=>{
      choice=+el.dataset.ship;dockSelected();show(false);
    };
    for(const el of dialog.querySelectorAll('[data-sail]'))el.onclick=()=>depart(+el.dataset.sail);
    for(const el of dialog.querySelectorAll('[data-wharf]'))el.onclick=()=>{if(Waypoint.mark(station(+el.dataset.wharf)))FieldMap.confirmSelection()};
    if(by('guideShore'))by('guideShore').onclick=()=>show(true);
    if(by('askSkipper'))by('askSkipper').onclick=()=>show(false);
    if(onboard)by('voyageAction').onclick=()=>{dialog.close();toggle()};
  }
  button.onclick=tag.onclick=open;
  pause.onclick=toggle;by('ferryLook').onclick=look;
  // Egrets stay airborne at both ends of the crossing. Follow the tangent
  // of a narrow oval, banking most where the bird turns back over the water.
  const trips=[[-38,3.8,3,14,2.8,1],[5,2,45,27,4,54],[-16,3,175,17,1.3,166],[-42,1.5,135,4,3.3,147],
    [-80,2,174,-47,1.7,190],[66,3.5,187,105,1.3,188]];
  for(let j=0;j<2;j++){
    const r=routes[0][1][j];
    for(let d=j?2900:90;d<r.length-11;d+=82){
      const p=r.sample(d);
      trips.push([p.x-22,1.9,p.z-9,p.x+21,3.7,p.z+8]);
    }
  }
  // Loose parties over open water. Each circuit has a separate phase,
  // altitude, direction and irregular shoreline turn. Offsets stay bounded
  // so neighbouring birds never overtake one another on the same circuit.
  function gullRoutes(random=Math.random){
    const runs=[];
    function flight(cx,cz,rx,rz,high,n,side=1){
      const offset=random()*PI*2,pace=side*(6.8+random()*2.2)/Math.sqrt(rx*rz);
      const rows=[],count=n+Math.floor(random()*3);
      for(let j=0;j<count;j++){
        const phase=random()*2*PI,large=j===0||random()<.18;
        rows.push({id:large?138:136,key:'chaohu-gull-'+runs.length+'-'+j,
          angle:offset+(j+.3*(random()-.5))*2*PI/count,phase,
          height:high+random()*1.35,rate:(large?2.05:2.64)+random()*.51,
          size:.951+random()*.097});
      }
      runs.push({cx,cz,rx,rz,pace,rows});
    }
    // Float and harbour mouth. Keep the closest low passes outside
    // the roof of the launch. Only the high flock crosses the ship mast.
    flight(-8,48,31,7,3.1,6);
    flight(9,61,22,7,8.1,4,-1);
    flight(-19,19,37,14,14.3,5,-1);
    flight(-39,-16,26,12,3.4,4);
    const pier=docks[1].z;
    flight(16,pier+27,10,18,4,5,-1);
    flight(-27,pier+34,10,16,4.7,4);
    flight(-2,pier+18,41,12,14.2,5);
    // Scattered feeding parties along the crossing. The ferry passes
    // through them. Stopping or reversing it never moves any bird.
    for(let z=-520;z>-2600;z-=490){
      flight(15,z,10,31,4,3,-1);
      flight(-27,z+12,10,29,7.8,3);
      flight(-6,z+9,23,36,14.25,6,-1);
    }
    return runs;
  }
  let gulls=[];
  function gullFlock(runs,t,viewer,emit){
    for(const run of runs){
      const {cx,cz,rx,rz,pace,rows}=run;
      if(Math.abs(viewer.z-cz)>rz+175||Math.abs(viewer.x-cx)>rx+175){
        if(!viewer.focusKey||!rows.some(b=>b.key===viewer.focusKey))continue;
      }
      for(const bird of rows){
        const {phase,angle,rate,size,key,id,height}=bird;
        const wobble=.41*t+phase,a=angle+t*pace+.076*sin(wobble);
        const s=sin(a),c=cos(a),wave=2*a+.6;
        const x=cx+rx*c,z=cz+rz*(s+.1*sin(wave));
        const dx=-rx*s,dz=rz*(c+.2*cos(wave));
        const lift=.39*t+phase*2.1;
        const y=height+1.13*sin(lift)+.44*sin(a+phase);
        const flap=min(1,max(0,.43+1.51*sin(1.43*t+phase)+.39*cos(wave)));
        const beat=2*PI*rate*t+phase,shoulder=flap*cos(beat),tip=flap*cos(beat-.56);
        const reach=.42*shoulder+.58*tip,turn=pace+.03116*cos(wobble);
        const glide=1-flap;
        const action={shoulder,tip,pull:max(0,-sin(beat))*flap,glide,
          bank:-.57*Math.tanh(2.9*turn*rx*rz/(dx*dx+dz*dz)),
          pitch:atan2(.44*cos(lift)+.44*turn*cos(a+phase),Math.abs(turn)*hypot(dx,dz)),
          stage:flap>.38?'振翅':'滑翔'};
        emit(id,key,{x,y:y-.022*shoulder,z,dx:dx*turn,dz:dz*turn,mode:'flight',air:1,action,
          wing:reach>.24?0:reach<-.35?2:1,size});
      }
    }
  }
  function flock(group,t,pose,birds,ready){
    if(ready)gullFlock(gulls,t,cam,(id,key,a)=>{
      if(!ready(id))return;
      const b=pose(birds[id],t,a,key);
      if(b.visible)group.push(b);
    });
    for(let i=0;i<trips.length;i++){
      const [x,y,z,X,Y,Z]=trips[i];
      if(hypot((X+x)*.5-cam.x,(Z+z)*.5-cam.z)>65)continue;
      const phase=i*1.74,angle=PI*(t/(11.7+(i%6)*1.18)+.36+.44*i);
      const c=cos(angle),s=sin(angle),u=(1-c)*.5;
      const vx=X-x,vz=Z-z,dx=vx*s*.5-vz*c*.135,dz=vz*s*.5+vx*c*.135;
      const beat=t*2*PI*(1.9+.042*(i%6))+phase;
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

  const charts=new Map();
  // The route chart shows the whole crossing, the two walking charts
  // enlarge the current bank, and the corner compass follows the player.
  function chart(kind){
    if(charts.has(kind))return charts.get(kind);
    const [zc,scale,xc]=kind===0?[141,.73,-26]:kind===1?[Laoshan.islandZ,.401,136]:[-2020,.109,0];
    const X=x=>300+(x-xc)*scale,Z=z=>300+(z-zc)*scale;
    const page=document.createElement('canvas');page.width=page.height=600;
    const g=page.getContext('2d');
    const sky=g.createLinearGradient(0,0,520,580);sky.addColorStop(0,'#39717b');sky.addColorStop(1,'#15373e');
    g.fillStyle=sky;g.fillRect(0,0,600,600);
    g.lineWidth=1.5;g.strokeStyle='#f5f1cb29';g.lineCap='round';g.lineJoin='round';
    for(let j=0;j<65;j++){
      const x=(j*83)%591,y=34+(j*137)%550;
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+9,y-8,x+16,y+7,x+30,y);g.stroke();
    }
    const series=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n));
    function trace(pts){
      g.beginPath();
      for(const [x,z] of pts)g.lineTo(X(x),Z(z));
    }
    function line(pts,color,width){
      trace(pts);g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    const hill=v=>series(200,t=>{
      const [x,z]=Laoshan.islandPoint(t*PI*2);
      return [130+(x-130)*v,Laoshan.islandZ+(z-Laoshan.islandZ)*v];
    });
    for(let k=0;k<6;k++){
      g.fillStyle=['#efce8b','#a3b670','#769c61','#66844f','#537547','#42653f'][k];
      if(kind!==0){trace(hill([1,.974,.86,.67,.44,.23][k]));g.fill()}
      trace(series(150,t=>{const x=653*t-353;return [x,Laoshan.coast(x)+[0,2,16,41,65,82][k]+k*sin(x*.054)]}));
      g.lineTo(X(300),Z(430));g.lineTo(X(-353),Z(430));g.fill();
    }
    if(kind!==1){
      trace(Laoshan.capeOutline);
      g.fillStyle='#b8ab76';g.fill();
      line(Laoshan.capeOutline.map(([x,z])=>[x+(x<-131?4:-4),z+4]),'#fff1bf',2.2);
      line([[-78,27],[-41,27]],'#fff1bf',2.6);
      line([[-41,27],[-2,27]],'#fff1bf',6);
      trace([[-85,150],[-51,150],[-45.5,162],[-45.5,185],[-48,205],[-85,205]]);
      g.fillStyle='#e5cf9a';g.fill();
      line([[-76,173],[-49,173]],'#fff1bf',2.3);
      line([[-53,204],[-36,204]],'#fff1bf',2.6);
      g.beginPath();g.ellipse(X(-215),Z(110),18*scale,10*scale,0,0,2*PI);
      g.fillStyle='#497677';g.fill();
      for(const [x,z] of Laoshan.carParks){
        g.fillStyle='#617675';g.fillRect(X(x-20),Z(z-13),41*scale,26*scale);
        line([[x,z+12],[x,z+16],[-131,195]],'#fff1bf',2.2);
      }
      line([[-131,205],[-131,-74]],'#fff1bf',3.2);
      for(const z of [27,84,136])line([[-222-(z-1)*.73,z],[-80+z*.19,z]],'#e5ce8b',1.8);
      line([[-326,163],[-193,-21],[-157,-50],[-108,-50],[-93,-14],
        ...[55,140,152,188,205,225].map(z=>[Laoshan.promenadeX(z),z])],'#fff1bf',2.3);
    }
    const track='#eae1aaad';
    if(kind!==0){
      // Roof strips on either side of the stone lane, plus the three
      // longer roofs above the south shore. Leave the junctions readable.
      if(kind===1){
        const local=pts=>pts.map(([x,z])=>[x,Laoshan.worldZ(z)]);
        for(const s of [-1,1])for(const pts of [[[-87,-214],[-80,-324]],[[-81,-343],[-94,-452]]])
          line(local(pts.map(([x,z])=>[x+s*10,z])),'#b5a578',5);
        for(const z of [-561,-578,-595])line(local([[-151,z],[-119,z]]),'#9c9876',4);
        const strand=Laoshan.shore.filter(([x,z])=>x>=-300&&x<=-187&&z< -620);
        line(local(strand.map(([x,z])=>[x,z+4])),'#f5d396',3.6);
        for(const [x,z,w,,,turn] of Laoshan.strandHomes)
          line(local([-1,1].map(s=>[x+s*w*.36*Math.cos(turn),z-s*w*.36*Math.sin(turn)])),'#987863',2.6);
        line(local(Laoshan.southArm),'#bdb59e',3.6);
        g.beginPath();g.ellipse(X(-250),Z(Laoshan.worldZ(-580)),4,3,0,0,2*PI);
        g.fillStyle='#306878';g.fill();
      }
      line(Laoshan.ringRoad.map(([x,z])=>[x,Laoshan.worldZ(z)]),track,2.4);
      for(const mole of Laoshan.moles)line(mole.map(([x,z])=>[x,Laoshan.worldZ(z)]),'#bdb59e',2.1);
      for(const path of Laoshan.lanes)line(path.map(([x,z])=>[x,Laoshan.worldZ(z)]),track,2.8);
      line([[0,Laoshan.worldZ(92)],[0,Laoshan.worldZ(10)]],track,3);
      for(const [x,z,w,d] of Laoshan.pools){
        g.beginPath();g.ellipse(X(x),Z(Laoshan.worldZ(z)),w*scale,d*scale,0,0,2*PI);
        g.fillStyle='#306878';g.fill();
      }
    }
    if(kind!==1){
      for(const points of Laoshan.shoreRoutes())line(points,track,2.8);
    }
    for(const [z,dir,w] of [[204,-1,57],[79,1,43]]){
      const v=Laoshan.worldZ(z);
      line([[dir<0?-36:-w,v],[w,v]],track,4);
      for(const x of dir<0?[-32,0,32]:[0])line([[x,v],[x,v+dir*(x?(dir<0?42:32):12)]],track,x?5:3);
    }
    const result={page,X,Z,scale};charts.set(kind,result);return result;
  }
  function map(canvas,big,local=false){
    const kind=local||(!big&&!voyage)?port:2;
    const {page,X,Z,scale}=chart(kind);
    const g=canvas.getContext('2d'),s=canvas.width/600;
    g.setTransform(s,0,0,s,0,0);
    // Zoom into the walking map on the small compass without recaching
    // the contour map at every metre.
    const zoom=big||voyage?1:3.3;
    const u=zoom>1?max(300/zoom,min(600-300/zoom,X(cam.x))):300;
    const v=zoom>1?max(300/zoom,min(600-300/zoom,Z(cam.z))):300;
    g.translate(300,300);g.scale(zoom,zoom);g.translate(-u,-v);g.drawImage(page,0,0);
    if(kind===2)for(const i of [1,0]){
      if(voyage&&voyage.index!==i)continue;
      g.strokeStyle=i?'#86e2d1':'#ffcf6f';g.lineWidth=big?5:10;
      if(i===1)g.setLineDash([11,8]);
      g.beginPath();for(const [x,z] of routes[port][choice][i].line)g.lineTo(X(x),Z(z));g.stroke();g.setLineDash([]);
    }
    function label(x,y,text,align='center',color='#fff4d5'){
      g.textAlign=align;g.lineJoin='round';g.strokeStyle='#173532';g.lineWidth=7;
      g.font='600 19px "PingFang SC",sans-serif';g.strokeText(text,x,y);g.fillStyle=color;g.fillText(text,x,y);
    }
    if(big){
      label(30,48,'N ↑','left');
      if(kind===2){
        label(300,33,'巢 湖   /   固 定 航 线');
        label(407,Z(Laoshan.islandZ)+5,'姥山岛','left');
        label(196,Z(docks[1].z)+16,'环岛观鸟','right','#b2ffeb');
        label(330,325,'直达 '+(routes[port][choice][0].length/1000).toFixed(1)+' km','left','#ffdc8a');
        label(235,Z(docks[0].z)+6,'中庙码头','right');
      }else{
        label(300,52,port?'姥 山 岛':'中 庙 港');
        const length=scale*50;
        g.fillStyle='#ffefc0';g.fillRect(564-length,560,length,4);
        label(564,547,'50 m','right');
      }
    }
    if(kind!==2)for(const [i,[name,x,z]] of stops[port].entries()){
      g.beginPath();g.arc(X(x),Z(z),big?8:6,0,PI*2);g.fillStyle='#ffe59e';g.fill();
      g.lineWidth=2;g.strokeStyle='#172f24';g.stroke();
      if(big){
        const [dx,dy]=offsets[port][i];
        g.beginPath();g.moveTo(X(x),Z(z));g.lineTo(X(x)+dx,Z(z)+dy-7);
        g.strokeStyle='#ffe5a688';g.lineWidth=1.5;g.stroke();
        label(X(x)+dx,Z(z)+dy,name);
      }
    }
    if(kind!==2)Waypoint.draw(g,X,Z,big,zoom);
    g.save();g.translate(X(cam.x),Z(cam.z));g.rotate(cam.yaw);
    const r=(big?15:45)/zoom;
    g.beginPath();g.moveTo(0,-r);g.lineTo(-.76*r,r);g.lineTo(0,.6*r);g.lineTo(.76*r,r);g.closePath();
    g.lineWidth=big?4:10/zoom;g.strokeStyle='#0f322d';g.stroke();g.fillStyle='#fff3b4';g.fill();g.restore();
  }
  function paint(force=false){
    const now=performance.now();
    if(!force&&now-lastPaint<50)return;
    lastPaint=now;
    const key=[Math.round(cam.x),Math.round(cam.z),Math.round(cam.yaw*28),port,!!voyage,Waypoint.revision].join('/');
    if(!force&&last===key)return;
    last=key;
    const name=voyage?'航线图':near()?'和船长对话':port?'岛上导览':'中庙导览';
    if(action.textContent!==name)action.textContent=name;
    const nearby=stops[port].find(([,x,z])=>hypot(x-cam.x,z-cam.z)<24);
    const title=voyage?'巢湖航线':near()?docks[port].name:nearby?.[0]||(port?'姥山岛':'中庙');
    if(label.textContent!==title)label.textContent=title;
    map(compass,false);
  }
  function overview(canvas){
    map(canvas,true,!voyage);
    const {X,Z}=chart(voyage?2:port);
    return [X(cam.x)/600,Z(cam.z)/600];
  }
  return {visit,create,home,step,paint,open,toggle,flock,hint,overview,stops,station,pick,onShore,get voyage(){return voyage},get port(){return port}};
})();
