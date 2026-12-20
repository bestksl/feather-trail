// The captain follows one of two fixed courses. The player controls only
// the camera. A separate state from cam.ride lets the bird camera work at sea.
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
  const docks=[{name:'中庙码头',z:196},{name:'姥山岛码头',z:91}];
  // Rows are [name, x, z, yaw, pitch, field note]. Navigation never takes
  // a visitor across the water. Both piers require a chat with the skipper.
  const stops=[
    [
      ['中庙码头',-.35,199.9,.13,-.04,'去船长身边，或回头逛中庙老街。'],
      ['中庙老街',0,225,PI/2,.08,'沿街穿过屋檐和树荫，听听枝头的鸟声。'],
      ['西岸浅滩',-88,Laoshan.coast(-88)+4.5,.15,-.12,'沿着水线慢慢走，找在浅滩觅食的水鸟。'],
      ['东岸芦湾',88,Laoshan.coast(88)+4.5,0,-.14,'压低机位，在芦苇与木桩间寻找翠鸟。'],
      ['后山远眺',0,264,0,-.14,'沿山路俯瞰巢湖，看看林缘的枝头。'],
      ['昭忠祠',-170,261.8,0,-.26,'红石矶上，沿石阶走进淮军总祠，听松间鸟鸣。'],
      ['红石矶',-200,Laoshan.coast(-200)+5.6,.5,-.08,'临湖栈道尽头听涛，看红石矶外的鱼群与水鸟。'],
      ['望姥亭',0,309.6,0,-.06,'后山松岭的望姥亭，回望湖心姥山岛与文峰塔。']
    ],[
      ['岛上码头',0,91,0,.14,'往前走到渔村，上山可到文峰塔。'],
      ['渔村小径',0,69,0,.23,'沿着村边的石路上山，找树杈间的林鸟。'],
      ['文峰塔下',0,5.4,-.53,.76,'抬头看塔，转身可沿着石阶下山。'],
      ['岛北林缘',0,-72,0,-.12,'穿过林缘，在北面水湾等飞过的白鹭。'],
      ['西山观景',-78,-4,-1.45,-.19,'沿环山步道向西，看看湖面上的水鸟。'],
      ['东岸山径',78,-4,1.46,-.19,'沿山径走近湖岸，在迎光的树梢找鸟。'],
      ['圣妃庙',42.4,53.4,0,.34,'羊子峰腰的红墙小院，圣妃庙与古槐上挂着祈愿红绸。'],
      ['南塘遗址',-62,61.2,0,-.15,'沿环岛步道走进古船塘，看芦苇、旧渔船与水面捕鱼的翠鸟。']
    ]
  ];
  const paths=[
    [[3.4,196],[3.4,183],[2.9,160],[3.4,124],[3.4,103],[3.4,91]],
    [[3.4,196],[3.4,177],[2,152],[-8,130],[-34,111],[-78,91],[-115,56],
      [-131,6],[-121,-45],[-85,-87],[-40,-106],[9,-111],[59,-100],
      [99,-75],[126,-32],[129,19],[109,62],[74,93],[40,108],[13,112],
      [5,106],[3.4,99],[3.4,91]]
  ];
  const routes=paths.map((path,i)=>{
    const curve=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)));
    curve.arcLengthDivisions=800;
    return {curve,length:curve.getLength(),speed:i?10.5:6.5};
  });
  let service=null,port=0,voyage=null,last='',marker=new T.Vector3();
  let tagX,tagY,lastPaint=-Infinity,lastProgress=-1;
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
    mini.setAttribute('aria-label',id===6?'巢湖游船航线图':'大蜀山地图');
    mini.title=id===6?'游船航线图 (N)':'大蜀山地图 (N)';
  }
  function home(view){
    // Reset to the current shore. Only a conversation can start a crossing.
    voyage=null;status();
    service.boat.position.set(3.4,0,docks[port].z);service.boat.rotation.y=0;
    const [,x,z,yaw,pitch]=stops[port][0];
    Object.assign(view,{x,z,y:Laoshan.floor(x,z)+1.62,yaw,pitch});
  }
  function settle(x,z,yaw,pitch){
    releaseAll();stopScan();clearFocus();PanGyro.reset();hideTips();
    Object.assign(cam,{x,z,yaw,pitch,y:Laoshan.floor(x,z)+1.62,blocked:false,
      velocityX:0,velocityZ:0,sway:0,bob:0,crouched:false,stance:0,flushRadius:5.2});
    World.project();paint(true);
  }
  function depart(index){
    if(voyage||!near()||!service)return;
    Waypoint.clear();dialog.close();releaseAll();stopScan();hideTips();clearFocus();PanGyro.reset();
    const route=routes[index],yaw=port?PI:0;
    voyage={...route,index,done:false,wait:false,speed:0,distance:0,yaw};
    Object.assign(cam,{pitch:-.098,yaw,blocked:false,sway:0,bob:0,velocityX:0,velocityZ:0,
      crouched:false,stance:0,y:2.4,flushRadius:5.2});
    status();step(0);paint(true);
    toast('周船长 · 开船喽！想拍水鸟就叫我停船。',2650);
  }
  function toggle(){
    if(!voyage||dialog.open||hold||travel)return;
    if(voyage.done){
      port=1-port;voyage=null;status();
      settle(...stops[port][0].slice(1,5));
      toast(port?'已登岛 · 沿石路上山，或点小地图去文峰塔、圣妃庙':'回到中庙 · 点小地图逛老街、昭忠祠和红石矶',3100);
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
    cam.flushRadius=5.2+v.speed*.19;
    const left=v.done?docks[1-port].name:v.wait?'已停船':Math.ceil(v.length-v.distance)+' m';
    if(remaining.textContent!==left)remaining.textContent=left;
    const fraction=Math.round(f*1000);
    if(fraction!==lastProgress){
      progress.style.transform='scaleX('+(fraction/1000)+')';
      lastProgress=fraction;
    }
    World.project();
    return 0;
  }
  const onShore=z=>port?z<144:z>144;
  function station(i){
    const [name,x,z,yaw,pitch]=stops[port][i];
    return {name,x,z,yaw,pitch};
  }
  const labelOffset=i=>port?[42,-21,-27,-30,-24,-24,-24,-24][i]:[-27,35,-24,-24,40,-24,-26,44][i];
  function pick(u,v,tolerance){
    if(voyage)return false;
    const {X,Z,scale}=chart(port);
    let nearest=-1,named=-1,best=tolerance*600/720;
    stops[port].forEach(([name,x,z],i)=>{
      const dx=X(x)-u*600,dz=Z(z)-v*600;
      const d=Math.hypot(dx,dz);
      if(tolerance&&Math.abs(dx)<=name.length*12.5&&Math.abs(dz+labelOffset(i)-9)<=14)named=i;
      if(d<best){nearest=i;best=d}
    });
    if(named>=0&&(nearest<0||best>8))nearest=named;
    if(nearest>=0)return Waypoint.mark(station(nearest));
    return Waypoint.pin((u*600-X(0))/scale,(v*600-Z(0))/scale);
  }
  function open(guide=false){
    if(!ready||dialog.open||hold||travel||cam.place!==6)return;
    show(guide===true);
  }
  function show(guide){
    const onboard=!!voyage,from=docks[port].name,to=docks[1-port].name;
    const area=port?'姥山岛':'中庙',local=!onboard&&(guide||!near());
    let intro,actions,note;
    if(onboard){
      intro=voyage.done?'已经靠稳了。您先下船，想回来随时找我。':
        voyage.wait?'等您拍好了再走，慢慢来。':'我来掌舵。您看水面，白鹭常从船头飞过。';
      actions='<button id="voyageAction" class="sailPrime">'+pause.textContent+'</button>';
      note='可以转身拍鸟，点「看船头」回正视角。';
    }else if(local){
      intro=port?'穿过渔村登塔，或沿环岛步道去圣妃庙、南塘遗址与北岸找鸟。':'从码头回头，穿过老街去昭忠祠；沿湖步道通往红石矶与后山望姥亭。';
      actions='<div class="isleStops">'+stops[port].map(([name,x,z],i)=>{
        const d=Math.round(hypot(cam.x-x,cam.z-z));
        return '<button data-wharf="'+i+'"><span>'+name+'</span><small>'+(d<4?'附近':d+' m')+'</small></button>';
      }).join('')+'</div>'+(near()?'<button id="askSkipper" class="sailPrime">和周船长对话</button>':'');
      note='点地图或地名标记目的地，沿箭头走。去对岸请在码头乘船。';
    }else{
      intro=port?'回中庙吗？赶时间走直线，想看水鸟就绕岛一圈。':'去姥山岛吧？我来掌舵。您想直达，还是绕岛看鸟？';
      actions=routes.map((r,i)=>'<button class="routeChoice" data-sail="'+i+'"><span>'+(i?'绕岛观鸟':'直达'+(port?'中庙':'姥山岛'))+'</span><small>'+Math.round(r.length)+' 米　约 '+Math.round(r.length/r.speed+r.speed*.33)+' 秒</small><b>›</b></button>').join('')+
        '<button id="guideShore">先逛逛'+area+'　·　'+stops[port].length+' 处鸟点</button>';
      note='两条航线均由船长驾驶，途中可以请他停船。';
    }
    panel(local?area+'导览':onboard?'游船航线':'周船长',local?'步行探索　/　'+stops[port].length+' 处鸟点':from+'　→　'+to,
      '<div class="ferryPanel"><canvas id="passage" width="600" height="600" aria-label="湖上航线和当前位置"></canvas>'+
      '<div class="ferryText"><div class="fleetByline">'+(local?(port?'环山步道　/　岛岸':'中庙老街　/　湖岸'):'旷野之翼 07　/　周船长')+'</div><p>'+intro+'</p>'+actions+
      '<div class="ferryNote">'+note+'</div></div></div>','ferryDialog');
    const passage=by('passage');
    map(passage,true,local);
    if(local)passage.onclick=e=>{
      if(pick(e.offsetX/passage.clientWidth,e.offsetY/passage.clientHeight,23))FieldMap.confirmSelection();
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
  const trips=[[-16,3,175,17,1.3,166],[-42,1.5,135,4,3.3,147],[-15,2.8,106,24,2,116],
    [72,3,76,105,1.4,50],[-104,2,38,-73,3,79],[119,2,-25,118,3,11],[-124,3,-14,-111,1.9,28],
    [-78,2,-71,-47,4,-91],[-12,2,-102,24,1.6,-96],[96,2,-62,71,2.5,-81],
    [-106,2,174,-68,1.7,190],[66,3.5,187,105,1.3,188]];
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
  for(const route of routes)route.line=route.curve.getPoints(200).map(p=>[p.x,p.z]);
  const charts=new Map();
  // The route chart shows the whole crossing, the two walking charts
  // enlarge the current bank, and the corner compass follows the player.
  function chart(kind){
    if(charts.has(kind))return charts.get(kind);
    const [zc,scale,xc]=kind===0?[239,1.62,-42]:kind===1?[0,2.4,0]:[91,1.33,0];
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
    const hill=(v)=>series(140,t=>Laoshan.islandPoint(t*PI*2).map(n=>n*v));
    for(let k=0;k<6;k++){
      g.fillStyle=['#efce8b','#a3b670','#769c61','#66844f','#537547','#42653f'][k];
      if(kind!==0){trace(hill([1,.974,.86,.67,.44,.23][k]));g.fill()}
      trace(series(150,t=>{const x=460*t-230;return [x,Laoshan.coast(x)+[0,2,16,41,65,82][k]+k*sin(x*.054)]}));
      g.lineTo(X(230),Z(450));g.lineTo(X(-230),Z(450));g.fill();
    }
    const track='#eae1aaad';
    if(kind!==0){
      for(const k of [.754,.92])line(hill(k),track,2.8);
      line([[-95,-4],[95,-4]],track,3);line([[-41,69],[41,69]],track,3);
      line([[0,-79],[0,93]],'#fff4cf',4);
      // 2.0: 南塘 loop and the path to 圣妃庙.
      line(series(70,t=>[-62+16*cos(t*2*PI),50+11.5*sin(t*2*PI)]),track,3.2);
      line([[42.4,53.4],[42.4,49.4]],track,3);
    }else{
      // 2.0: 红石矶 loop, 望姥亭 ridge loop and their spurs.
      line(series(70,t=>[-178+34*cos(t*2*PI),246+28*sin(t*2*PI)]),track,3.2);
      line(series(50,t=>[50*cos(t*2*PI),300+11*sin(t*2*PI)]),track,3.2);
      line([[-170,262.9],[-170,248.6]],track,3);
      line([[-207,Laoshan.coast(-207)+4.5],[-207,Laoshan.coast(-207)+10.8]],track,3);
    }
    line([[0,193],[0,312]],'#fff4cf',4);
    for(const x of [-88,88])line([[x,Laoshan.coast(x)+4.5],[x,289]],track,3);
    for(const f of [x=>Laoshan.coast(x)+4.5,x=>225,x=>259+5*cos(x*.041)]){
      line(series(100,t=>{const x=-226+358*t;return [x,f(x)]}),track,3.4);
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
      g.beginPath();for(const [x,z] of routes[i].line)g.lineTo(X(x),Z(z));g.stroke();g.setLineDash([]);
    }
    function label(x,y,text,align='center',color='#fff4d5'){
      g.textAlign=align;g.lineJoin='round';g.strokeStyle='#173532';g.lineWidth=7;
      g.font='600 25px "PingFang SC",sans-serif';g.strokeText(text,x,y);g.fillStyle=color;g.fillText(text,x,y);
    }
    if(big){
      label(30,48,'N ↑','left');
      if(kind===2){
        label(300,34,'环岛航线','center','#b2ffeb');
        label(300,Z(0)+7,'文峰塔');label(300,Z(67)-6,'渔村');
        label(274,Z(96)+9,'姥山岛码头','right');
        label(329,Z(152)+6,'直达','left','#ffdc8a');
        label(275,Z(198)+5,'中庙码头','right');label(300,Z(264)+6,'中庙后山');
        label(X(-170),Z(246)+2,'昭忠祠');
        label(12,Z(216)+2,'红石矶','left');
        label(X(42.4)+10,Z(49.4)+6,'圣妃庙','left');
        label(X(-62)-16,Z(61.2)+16,'南塘遗址','right');
        label(300,Z(309.6)-4,'望姥亭');
      }else{
        label(300,52,port?'姥 山 岛':'巢   湖');
        const length=scale*50;
        g.fillStyle='#ffefc0';g.fillRect(564-length,560,length,4);
        label(564,547,'50 m','right');
      }
    }
    if(kind!==2)for(const [i,[name,x,z]] of stops[port].entries()){
      g.beginPath();g.arc(X(x),Z(z),big?8:6,0,PI*2);g.fillStyle='#ffe59e';g.fill();
      g.lineWidth=2;g.strokeStyle='#172f24';g.stroke();
      if(big){
        const dy=labelOffset(i);
        label(X(x),Z(z)+dy,name);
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
