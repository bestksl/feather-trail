// Playable compression of the Pi River headworks. North (-Z) is downstream.
// All spot heights are the surface under the feet, in game metres.
// The map now reaches the memorial park and the long dike to the north and
// the walkable 丰源湖 ring lake to the south. The old reach (|x|<69, |z|<68)
// keeps its exact shoreline, floor and landmarks.
const Heng=(()=>{
  const {sin,cos,abs,min,max,hypot,PI,exp}=Math,T=THREE;
  const station=(name,x,z,yaw,pitch,day,dx,dy)=>({name,x,z,yaw,pitch,day,offset:[dx,dy]});
  const plan={title:'横排头',cz:0,note:'南边是丰源湖，北边是淠河。沿千米长堤可到苏家埠纪念园和淠史杭展览馆；丰源湖有环湖步道、观湖亭和木栈桥，可看鱼群、睡莲和捕鱼的翠鸟。',stations:[
    station('听瀑滩',24,-15,-2.48,.093,'迎着水声看向闸孔下方，白鹭常在乱石间落脚。',69,25),
    station('横排头大坝',-6,20,.24,.39,'向北看河谷上空。先用短焦跟住黑鸢，再拉近焦距。',-86,-31),
    station('分流闸',28,20,-1.32,.18,'顺着闸楼下的长廊向西，留意掠过飞檐的猛禽。',63,46),
    station('丰源湖',-35,49,1.16,-.07,'从湖畔的亭子向东看，水鸭会游过近岸。',-64,49),
    station('西岸人家',-54,-21,2.86,.035,'沿着白墙黛瓦的小巷散步，听树麻雀的叫声。',-78,-17),
    station('白鹭洲',-23,-34,1.67,-.09,'在河心的砾石洲找白鹭、苍鹭和鸬鹚。',-61,-24),
    station('淠河木桥',0,-48,PI,.035,'站在桥上望向大坝，等水鸟沿河道飞来。',20,-36),
    station('东岸村口',51,-44,-.71,.025,'从村口穿过水杉林，沿河步道可回到听瀑滩。',25,-36),
    station('丰源湖栈桥',-12,86.5,PI,-.07,'沿木栈桥走进湖心，看鱼群、睡莲和俯冲叼鱼的普通翠鸟。',8,50),
    station('丰源湖南堤',-12,135.3,0,-.05,'在观湖亭前回望湖心，小白鹭常在浅水里低头啄鱼。',-107,-12),
    station('千米长堤',38,-104,-PI/2,.02,'站在长堤上看芦苇和河面，等苍鹭、鸬鹚在对岸落脚。',-19,50),
    station('苏家埠纪念园',-52,-92.8,0,.05,'穿过牌坊走进纪念园，瞻仰徐向前雕像和纪念碑。',-68,53),
    station('淠史杭展览馆',58,-111.5,0,.06,'在展览馆前回望千米长堤，了解淠史杭工程的故事。',8,-25)
  ]};
  // Enlarged playable bounds: 250 m × 295 m. Old map was 138 m × 136 m.
  const bounds={x0:-125,x1:125,z0:-145,z1:150};
  const blend=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
  const bank0=z=>z<7?19.7+sin(z*.16)*1.2+cos(z*.27)*.62:z<=22?21:21+min(10,(z-22)*.42)+2*sin((z-22)*.19);
  // The reach opens into a broad reed bay in front of 苏家埠纪念园.
  const bank=z=>z<-68?bank0(z)+8*exp(-(((z+118)/16)**2)):bank0(z);
  // 丰源湖: a closed basin south of the old reach, fed by a reed inlet.
  const lake={x:-12,z:108,rx:44,rz:28};
  const lakeD=(x,z)=>hypot((x-lake.x)/lake.rx,(z-lake.z)/lake.rz);
  const PIER_Y=6.45;
  const pierAt=(x,z)=>abs(x+12)<=1.3&&z>=79.35&&z<=91.8;
  const inletBridgeAt=(x,z)=>x>=-17.6&&x<=-6.4&&abs(z-80.8)<=1.45;
  const deckAt=(x,z)=>pierAt(x,z)||inletBridgeAt(x,z);
  const oldFloor=(x,z)=>abs(z+48)<1.8&&abs(x)<23?1.36*min(1,(23-abs(x))/4):6*max(0,min(1,(z-2)/16));
  function floor(x,z){
    if(z<68){
      let y=oldFloor(x,z);
      // 千米长堤：东岸一条高出河滩的土石堤。
      if(z<-68&&x>22)y+=1.25*exp(-(((x-38)/6.5)**2))*blend((-z-68)/8);
      return y;
    }
    if(deckAt(x,z))return PIER_Y;
    const base=6+.75*blend((z-68)/9)+.35*blend((z-96)/25);
    let y=base-7.4*blend((1-lakeD(x,z))/.22);
    // 入湖浅滩：旧河道在 z=68 收窄成一条入湖水道，穿过木桥汇入丰源湖。
    if(z<81){
      const s=blend((z-68)/10),cx=-12*s,w=32.5*(1-s)+5.5*s;
      y=min(y,base-7.4*blend((w-abs(x-cx))/2.4)*blend((81-z)/1.8));
    }
    // Soft meadow swells away from the ring footpath.
    if(z>68)y+=.32*blend((lakeD(x,z)-1.11)/.22)*sin(x*.13+.6)*cos(z*.1-.2);
    return y;
  }
  const walkable=(x,z)=>{
    if(!(x>bounds.x0&&x<bounds.x1&&z>bounds.z0&&z<bounds.z1))return false;
    if(z<68)return abs(x)>bank(z)+.55||abs(z-20)<1.53||abs(z+48)<1.53;
    return floor(x,z)>5.70||deckAt(x,z);
  };
  const segDist=(x,z,ax,az,bx,bz)=>{
    const dx=bx-ax,dz=bz-az,t=min(1,max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return hypot(x-ax-dx*t,z-az-dz*t);
  };
  const rectDist=(x,z,x0,x1,z0,z1)=>max(0,max(x0-x,x-x1,z0-z,z-z1));
  const lakeRing=(x,z)=>abs(lakeD(x,z)-.975)*27;
  // Footpaths added outside the old map: lake ring + connectors, the dike,
  // the memorial loop and the exhibition forecourt.
  const SOUTH_PATHS=[
    [-36.6,68,-38.8,75],[-38.8,75,-39.4,83],[-39.4,83,-38.4,86.4],
    [36.6,68,39.4,80],[39.4,80,37.4,94],[37.4,94,32.2,103.6],[32.2,103.6,30.7,107.6],
    [20.9,125.4,22,134.4]
  ];
  const NORTH_PATHS=[
    [25.4,-68,31,-72],[31,-72,38,-77],
    [-25.4,-68,-38,-73],[-38,-73,-50,-80],[-50,-80,-52,-84],
    [-52,-84,-76,-87],[-76,-87,-84,-100],[-84,-100,-76,-112],[-76,-112,-52,-114],
    [38,-112,52,-114]
  ];
  function road(x,z){
    if(z>=-68&&z<=68)return min(abs(abs(x)-bank(z)-4),abs(abs(x)-52),abs(z+48),abs(z-20),abs(z+9),abs(z-50));
    if(z>68){
      let d=min(lakeRing(x,z),segDist(x,z,-12,135.3,-12,140.2));
      for(const [ax,az,bx,bz] of SOUTH_PATHS)d=min(d,segDist(x,z,ax,az,bx,bz));
      return d;
    }
    let d=min(abs(x-38),abs(x+52)+max(0,max(-114-z,z+84)),
      rectDist(x,z,-68,-36,-112,-88),rectDist(x,z,38,78,-126,-110));
    for(const [ax,az,bx,bz] of NORTH_PATHS)d=min(d,segDist(x,z,ax,az,bx,bz));
    return d;
  }
  // Old bird and fishing anchors: unchanged so the original core behaves as before.
  const rocks=[],posts=[],pools=[];
  for(const z of [-3,-24,-38,-59,34,57])for(const s of [-1,1]){
    const x=s*(bank0(z)-2.3),y=z>20?6:0;
    rocks.push([x,y+.17,z],[x-s*2.2,y+.09,z+2]);
    posts.push([x+s*.8,y+1.13,z-4]);
    pools.push([x-s*5,y-.27,z+2],[x-s*8,y-.27,z-3]);
  }
  for(let i=0;i<14;i++)rocks.push([-11+i*.93,.08+.1*cos(i*3),-32+1.53*sin(i*1.5)]);
  for(const s of [-1,1])for(const z of [-54,-36,-19,-5,32,57])posts.push([s*(z<0?31:39),floor(0,z)+1.4,z]);
  const wetOld=posts.filter(p=>abs(p[0])<bank(p[2]));
  // ── New anchors around 丰源湖, the reed bay and the memorial park ──
  // Stakes stand in the lake; their tops are kingfisher / cormorant perches.
  const lakeStakes=[[-4,6.72,91],[-29,6.78,97],[-6,6.7,123],[-41,6.74,120],[-47,6.8,96],[-19,6.72,126]];
  const lakePools=[[-24,100],[-4,101],[-30,110],[-14,116],[-44,108],[-6,130],[-22,128],[-38,94],[-2,93],[-34,120]]
    .map(([x,z])=>[x,5.73,z]);
  const lakeRocks=[];
  for(const a of [-150,-125,-65,-50,-25,0,25,50,75,105,130,155,180]){
    const r=a*PI/180,x=lake.x+cos(r)*lake.rx*1.02,z=lake.z+sin(r)*lake.rz*1.02;
    lakeRocks.push([x,floor(x,z)+.17,z]);
  }
  // Shore rocks along the new banks plus garden boulders in the two plazas.
  const bayRocks=[];
  for(let z=-74;z>=-138;z-=8)for(const s of [-1,1]){
    const x=s*(bank(z)-1.9);bayRocks.push([x,floor(x,z)+.17,z]);
  }
  const plazaRocks=[[-44,-91],[-64,-92],[-80,-97],[-78,-113],[-62,-120],[-82,-116],[-45,-111],
    [47,-114],[69,-115],[42,-120],[58,-112],[43,-99],[-17,84.5],[10.5,82.8]].map(([x,z])=>[x,floor(x,z)+.17,z]);
  const wetPosts=wetOld.concat(lakeStakes);
  const birds=id=>id===7||id===8?pools.concat(lakePools):id===26?wetPosts:
    id===0||id===1||id===4||id===13?posts.concat(lakeStakes):
    rocks.concat(lakeRocks,bayRocks,plazaRocks);
  const hint=id=>id===174||id===160?'坝顶与千米长堤上空 · 河谷上空':id===7||id===8?'丰源湖湖心与木桥水面':
    id===26?'丰源湖木桩与白鹭洲':id===0||id===1||id===4||id===13?'丰源湖栈桥与两岸木桩':'丰源湖浅滩与白鹭洲';
  // New farmhouses around the southern fields and lakeside.
  const newHouses=[[82,126],[97,112],[79,96],[103,136],[68,141],[87,145],[-98,96],[-107,118],[-96,136],[56,140]];
  function chart({g,line,route,samples,px,pz}){
    const sx=abs(px(1)-px(0)),sz=abs(pz(1)-pz(0));
    const rect=(x0,x1,z0,z1,c)=>{g.fillStyle=c;g.fillRect(px(x0),pz(z0),px(x1)-px(x0),pz(z1)-pz(z0))};
    // Fields and tree belts across the whole new map.
    for(const s of [-1,1])for(let i=0;i<40;i++){
      const x=s*(35+i*2.25);
      line([[x,-146],[x,152]],5,i%2?'#6b7a42':'#647941');
    }
    // The old reach, the reed inlet throat and 丰源湖.
    const river=samples(-145,68,z=>[-bank(z),z]).concat(samples(-145,68,z=>[bank(z),z]).reverse());
    g.beginPath();for(const [x,z] of river)g.lineTo(px(x),pz(z));g.fillStyle='#226374';g.fill();
    const funnel=[];
    for(let z=68;z<=81;z+=1){const s=blend((z-68)/10),cx=-12*s,w=32.5*(1-s)+5.5*s;funnel.push([cx-w,z])}
    for(let z=81;z>=68;z-=1){const s=blend((z-68)/10),cx=-12*s,w=32.5*(1-s)+5.5*s;funnel.push([cx+w,z])}
    g.beginPath();for(const [x,z] of funnel)g.lineTo(px(x),pz(z));g.fillStyle='#226374';g.fill();
    g.beginPath();g.ellipse(px(lake.x),pz(lake.z),lake.rx*sx,lake.rz*sz,0,0,2*PI);g.fillStyle='#226374';g.fill();
    // Ring footpath, connectors, bridge and pier.
    const ring=[];for(let i=0;i<=96;i++){const a=i*PI/48;ring.push([lake.x+cos(a)*lake.rx*.975,lake.z+sin(a)*lake.rz*.975])}
    route(ring);
    for(const [ax,az,bx,bz] of SOUTH_PATHS)route([[ax,az],[bx,bz]]);
    route([[-12,135.3],[-12,140.2]]);
    route([[-17.6,80.8],[-6.4,80.8]]);route([[-12,80.8],[-12,91.8]]);
    // Old bank walks, river crossings and the dam.
    for(const s of [-1,1]){
      route(samples(-68,68,z=>[s*(bank(z)+4),z]));route([[52*s,-68],[52*s,68]]);
      for(const z of [-9,50])route([[s*24,z],[s*65,z]]);
    }
    for(let z=10;z<19;z++)line([[-21,z],[21,z]],5,z%2?'#92ccd5':'#63a6b3');
    line([[-10,-32],[2,-32]],17,'#a9a177');
    for(const z of [-48,20])route([[-68,z],[68,z]]);
    line([[-21,20],[21,20]],14,'#e59d52');line([[1,20],[21,20]],20,'#b6492c');
    // 北岸：千米长堤、苏家埠战役纪念园、淠史杭工程展览馆。
    route(samples(-114,-68,z=>[38,z]));
    for(const [ax,az,bx,bz] of NORTH_PATHS)route([[ax,az],[bx,bz]]);
    route(samples(-114,-84,z=>[-52,z]));
    rect(-68,-36,-112,-88,'#b6ad90');
    rect(38,78,-126,-110,'#b6ad90');
    rect(46,70,-140,-126,'#8a7a62');
    rect(-67,-41,-112,-110.5,'#d0c6ae');
    rect(16,28,133,142,'#a58d6a');
    // Houses, then station dots.
    for(const s of [-1,1])for(const [x,z] of houses)if(x*s>0)line([[x-3,z],[x+3,z]],22,'#b67b52');
    for(const [x,z] of newHouses)line([[x-3,z],[x+3,z]],22,'#b67b52');
    for(const s of plan.stations){
      g.beginPath();g.arc(px(s.x),pz(s.z),13,0,2*PI);g.fillStyle='#26312c';g.fill();
      g.lineWidth=4;g.strokeStyle='#ffdc91';g.stroke();
    }
  }
  const houses=[[-60,-12],[-45,-14],[-39,-23],[-63,-29],[-44,-32],[42,-53],[60,-55],[39,-37],[56,-31],[65,-38],[48,39],[-60,56]];
  function furnish({box,add,post,lodge,tree,shelter,sign,obstacles,rand,random,level}){
    const brick=0xa6452b,stone=0xbeb8a6,trim=0xe2cc9d,iron=0x35454a,tile=0x344047,gold=0xd2a94e;
    for(const [x,z] of houses){level(floor(x,z));lodge(x,z,rand(6,9),random()<.5?0xfff6dc:0xe6dec9)}
    level(6);shelter(-39,48,6,5);shelter(36,30,5,5);
    // Old planting and reeds are kept in the original random order so the
    // original core keeps the same trees, rocks and bank reeds as before.
    const oldRoad=(x,z)=>min(abs(abs(x)-bank0(z)-4),abs(abs(x)-52),abs(z+48),abs(z-20),abs(z+9),abs(z-50));
    for(let i=0;i<470;i++){
      const x=rand(-79,79),z=rand(-79,79);
      if(abs(x)<bank0(z)+7||oldRoad(x,z)<2.4||z>1&&z<22||obstacles.some(o=>hypot(o.x-x,o.z-z)<4.25))continue;
      level(floor(x,z));tree(x,z,rand(4.2,10.2),[0x708841,0x9ba945,0x507342,0x8caa58][i%4]);
    }
    for(const [x,y,z] of posts){level(y>5?6:0);post(x,z,y-(y>5?6:0),.148)}
    level(0);
    for(const [x,y,z] of rocks)add('petal',x,y-.63,z,.98,.63,.81,0x8b867c,rand(0,6));
    for(let j=0;j<530;j++){
      const z=rand(-70,70),x=(j%2?1:-1)*(bank0(z)-rand(.1,2.3));
      if(z>0&&z<26||abs(z+48)<2)continue;
      const y=z>20?6:0;
      add('petal',x,y-.39,z,rand(.1,.51),rand(.12,.42),rand(.17,.65),j%3?0x726e60:0xa99e83);
      for(let i=0;i<3;i++)add('grass',x+i*.06,y+.13,z,.062,rand(.54,1.23),.06,j%3?0x9c993a:0x71862b,rand(0,6),rand(-.42,.42));
    }
    // Sluice hall and overflow crest share the same visitor walkway.
    box(0,2.72,20,43,6.54,4.4,stone);
    for(let i=0;i<5;i++){
      const x=2+i*4.04;
      box(x,2.6,17.55,3.9,6.3,.46,iron);
      for(let k=0;k<9;k++)box(x,1+k*.55,17.28,3.86,.13,.16,0x678680);
      for(const z of [17.94,22.07])box(x,10.67,z,3.84,2.55,.32,0xf0e6ce);
      for(const z of [17.74,22.27])for(let j=-1;j<=1;j++)box(x+j*.94,10.68,z,.8,1.52,.17,0x294954);
    }
    for(let i=0;i<=5;i++){
      const x=i*4.04;
      box(x,2.6,16.45,.69,6.8,4.18,stone);
      for(const z of [17.94,22.07]){box(x,8.94,z,.55,6.13,.54,brick);box(x,8.98,z,1.03,.56,.87,trim)}
    }
    box(10.1,9.38,20,21.52,.45,5.22,brick);
    for(const s of [-1,1]){
      box(10.1,12.64,20+s*1.59,22.9,.28,3.54,iron,0,s*.39);
      box(10.1,12,20+s*3.16,23.25,.2,.18,brick);
      for(let j=-1;j<=21;j++)box(j,12.78,20+s*1.59,.1,.08,3.54,0x687077,0,s*.39);
      for(let i=-21;i<=21;i+=2)box(i,6.49,20+s*1.83,.19,1,.19,stone);
      for(const y of [6.52,6.97])box(0,y,20+s*1.83,42,.1,.11,stone);
    }
    box(10.1,13.38,20,23.3,.29,.31,iron);
    for(let i=-21;i<=0;i+=3)box(i,2.81,14,.34,.37,10.28,stone,0,-.656);
    for(const s of [-1,1]){
      box(s*20.94,2.6,14,.59,7,8.8,stone);
      box(s*20.94,6.19,14,.78,.21,9,trim);
    }
    for(let i=-46;i<=46;i++){
      const x=i*.49,h=floor(x,-48),angle=abs(x)>19?Math.sign(x)*-.328:0;
      box(x,h-.096,-48,.5,.17,3.8,i%2?0x965e37:0xb67c46,0,0,angle);
      for(const s of [-1,1]){
        if(i%4===0)box(x,h-.27,-48+s*1.78,.17,2.63,.17,iron);
        box(x,h+.9,-48+s*1.78,.54,.086,.11,0x7c4627,0,0,angle);
      }
    }
    for(const [x,z,i] of [[26,-5,0],[-27,53,3],[-57,-17,4],[-26,-31,5],[55,-40,7]]){
      level(floor(x,z));sign(x,z,plan.stations[i].name,Math.PI);
    }
    level(0);
    // ── 扩建：丰源湖环湖步道、入水口木桥与湖心栈桥 ───────────────
    const wood=0x8c6038,wood2=0x9a6c40,woodDark=0x6b4528;
    const bench=(x,z,face=1)=>{
      const y=floor(x,z);
      box(x,y+.46,z,1.9,.09,.5,wood2);
      box(x,y+.78,z+face*.26,1.9,.44,.07,woodDark);
      for(const u of [-.78,.78])box(x+u,y+.23,z,.1,.46,.46,woodDark);
    };
    level(PIER_Y);
    // 入水口木桥 (ring path crosses the inlet here)
    for(let i=0;i<25;i++)box(-17.4+i*.45,-.07,80.8,.44,.14,2.9,i%2?wood2:wood);
    for(const [x0,x1] of [[-17.6,-13.65],[-10.35,-6.4]]){
      const mid=(x0+x1)/2,w=x1-x0;
      box(mid,.52,82.18,w,.1,.11,woodDark);box(mid,.2,82.18,w,.08,.09,0x855a35);
      for(let x=x0+.1;x<x1;x+=1.45)post(x,82.18,.92,.075,woodDark);
    }
    box(-12,.52,79.42,11.2,.1,.11,woodDark);box(-12,.2,79.42,11.2,.08,.09,0x855a35);
    for(let x=-17.5;x<=-6.5;x+=1.56)post(x,79.42,.92,.075,woodDark);
    for(const x of [-16,-12,-8])for(const dz of [-1.02,1.02])add('pole',x,-1.8,80.8+dz,.16,3.7,.16,0x654129);
    // 湖心栈桥：从木桥中段伸入湖面，floorAt 与 walkable 共用 pierAt。
    for(let i=0;i<22;i++)box(-12,-.07,82.25+i*.44,2.6,.14,.42,i%2?wood2:wood);
    for(const s of [-1,1]){
      box(-12+s*1.27,.52,87,.1,.11,9.4,woodDark);box(-12+s*1.27,.2,87,.08,.09,9.4,0x855a35);
      for(let z=82.5;z<=91.6;z+=1.58)post(-12+s*1.27,z,.92,.075,woodDark);
      for(const z of [84.6,87.6,90.6])add('pole',-12+s*1.02,-1.8,z,.16,3.7,.16,0x654129);
    }
    level(floor(-12,139.4));shelter(-12,139.4,6.2,5);         // 观湖亭
    level(floor(-16.4,136.6));sign(-16.4,136.6,'丰源湖南堤',0);
    level(floor(-19.9,79.9));sign(-19.9,79.9,'丰源湖栈桥',0);
    bench(-27.5,138.4,1);bench(4.5,138.4,1);
    // 清源楼：南岸的两层观湖楼阁。
    {
      const tx=22,tz=137.8,ty=floor(tx,tz);level(ty);
      box(tx,.25,tz,5.8,.5,5.8,0x9e9785);
      for(const a of [-1,1])for(const b of [-1,1])post(tx+a*2,tz+b*2,4.3,.2,0x7a3b26);
      box(tx,4.35,tz,5.4,.28,5.4,0x7a3b26);
      for(const s of [-1,1])box(tx,4.95,tz+s*1.55,7,.24,3.5,tile,0,s*.42);
      box(tx,5.72,tz,7.3,.3,.6,tile);
      for(const a of [-1,1])for(const b of [-1,1])post(tx+a*1.25,tz+b*1.25,2.2,.14,0x7a3b26);
      box(tx,7.05,tz,3.2,.24,3.2,tile);
      for(const s of [-1,1])box(tx,7.45,tz+s*1.05,4.7,.22,2.5,tile,0,s*.44);
      box(tx,8.1,tz,4.9,.28,.54,tile);
      add('pole',tx,8.55,tz,.045,1.2,.045,0xcaa24e);
      add('petal',tx,9.15,tz,.22,.34,.22,0xd8ae4e);
      obstacles.push({x:tx,z:tz,r:2.7});
      level(floor(25.2,134.6));sign(25.2,134.6,'清源楼',0);
    }
    // ── 苏家埠战役纪念园 ─────────────────────────────────────────
    level(0);
    {
      const gz=-86.5;
      for(const [x,h] of [[-60,5.1],[-55.6,6],[-48.4,6],[-44,5.1]]){
        box(x,.35,gz,1.05,.7,1.05,0x9e9785);
        box(x,h/2+.35,gz,.66,h,.66,stone);
        box(x,h+.22,gz,.92,.26,.92,trim);
        obstacles.push({x,z:gz,r:.5});
      }
      box(-52,5.7,gz,17.2,.5,.6,0xb1492f);
      box(-52,5.2,gz,16.6,.16,.46,0x8e3b28);
      for(const [cx,w] of [[-52,18.6],[-58.2,4.6],[-45.8,4.6]])box(cx,6.34,gz,w,.28,1.5,tile);
      box(-52,6.85,gz,8.8,.3,1.8,tile);
      box(-52,7.2,gz,7.8,.22,.5,0x2b3a40);
      for(const x of [-61.2,-42.8])box(x,6.72,gz,.42,.9,.42,tile);
      // Paved plaza (防滑石铺装)
      box(-52,.035,-100,33,.07,25,0xb5ab8d);
      // 纪念墙
      box(-54,1.55,-111.3,26,3.1,.6,0xcfc7b3);
      box(-54,3.24,-111.3,26.8,.26,.86,trim);
      box(-54,.24,-111.3,27,.46,.95,0x9b9482);
      for(let x=-64;x<=-44;x+=4.2){
        box(x,1.65,-110.94,3.3,2.1,.08,0x3d4c4b);
        for(let i=0;i<5;i++)box(x-.9+i*.45,1.65,-110.85,.12,.86,.03,0xc9a65a);
      }
      for(let x=-66;x<=-42;x+=1.5)obstacles.push({x,z:-111.3,r:.62});
      // 徐向前雕像（抽象铜像）：碑座 + 大衣身影 + 前伸的手臂
      box(-52,.28,-101.2,3.4,.56,3.4,0xa9a291);
      box(-52,.84,-101.2,2.4,.56,2.4,stone);
      box(-52,1.16,-101.2,2.6,.12,2.6,trim);
      add('pole',-52,1.8,-101.22,.46,.95,.4,0x7e5c34);
      add('pole',-52,2.62,-101.24,.42,1.5,.36,0x7e5c34);
      add('petal',-52,3.62,-101.18,.26,.3,.26,0x8f6a3c);
      add('petal',-52,3.84,-101.18,.25,.12,.25,0x6d5130);
      add('pole',-52.42,2.75,-101.14,.13,1.35,.13,0x7e5c34,0,0,.18);
      add('pole',-51.58,2.75,-101.14,.13,1.35,.13,0x7e5c34,0,0,-.18);
      add('pole',-51.5,3.02,-100.55,.12,1.1,.12,0x7e5c34,0,.95,0);
      obstacles.push({x:-52,z:-101.2,r:2.05});
      // 苏家埠战役纪念碑
      box(-74,.36,-102.4,5.2,.72,5.2,0x9b9482);
      box(-74,1.06,-102.4,3.5,.74,3.5,stone);
      box(-74,5.7,-102.4,1.75,8.5,1.75,0xded8c7);
      box(-74,10.05,-102.4,2.1,.34,2.1,trim);
      add('petal',-74,10.55,-102.4,.34,.44,.34,gold);
      box(-74,4.6,-101.5,1.1,2.4,.08,0x35474a);
      obstacles.push({x:-74,z:-102.4,r:3});
      shelter(-28.5,-105,5.2,4.6);                        // 将军亭
      bench(-42,-91.6,1);bench(-62,-91.6,1);
    }
    // ── 千米长堤 ─────────────────────────────────────────────────
    for(let z=-112;z<=-76;z+=4){
      const y=floor(33.2,z+2);level(y);
      post(33.2,z+2,.68,.14,0xb0a891);
      box(33.2,.76,z+2,.13,.13,4.02,0xa8a28b);
    }
    for(const z of [-92,-108]){
      const x=35.1,y=floor(x,z);level(y);
      box(x,y+.45,z,.5,.09,1.9,wood2);
      box(x+.28,y+.78,z,.07,.44,1.9,woodDark);
      for(const u of [-.78,.78])box(x,y+.23,z+u,.46,.46,.1,woodDark);
    }
    level(floor(40.8,-101.5));sign(40.8,-101.5,'千米长堤',0);
    for(const [x,z,h,c] of [[30.3,-76,8.2,0x8aa653],[30.4,-85,8.8,0x8aa653],[30.2,-92,8.4,0x8aa653],[30.2,-118,8.9,0x8aa653],[45,-82,7.2,0x7a9b4a],[45,-100,7.6,0x7a9b4a],[45,-112,7.4,0x7a9b4a]]){
      level(floor(x,z));tree(x,z,h,c);
    }
    // ── 淠史杭工程展览馆 ─────────────────────────────────────────
    level(0);
    {
      box(58,.3,-133,27.4,.6,16.4,0xb5ad98);
      box(58,3.1,-133,24.4,5.2,12.4,0xe9e1cd);
      box(58,6.1,-133,25.2,.9,13.2,0xb1492f);
      box(58,6.6,-133,25.8,.14,13.8,trim);
      box(58,3,-126.7,19.4,3.9,.22,0x2f5160);
      for(let i=0;i<8;i++)box(49.2+i*2.5,3,-126.55,.1,3.95,.1,0xcfc7b3);
      box(58,1.86,-126.45,3.4,3.12,.18,0x223c47);
      box(58,3.5,-126.4,3.4,.1,.1,0xd8c48d);
      for(const x of [47.5,51.5,64.5,68.5]){box(x,2.65,-125.2,.42,5.3,.42,0xd5cdb9);obstacles.push({x,z:-125.2,r:.42})}
      for(const s of [-1,1])box(58,8.2,-133+s*3.4,25.8,.3,7.7,tile,0,s*.44);
      box(58,9.72,-133,26.4,.4,.72,0x2b3a40);
      for(let i=0;i<3;i++)box(58,.45-i*.15,-124.7-i*.36,7.6,.32-i*.1,.4,0xb5ad98);
      box(58,.035,-118.2,40,.07,16.4,0xc7c0a9);
      for(const x of [41.6,44.2,46.8]){add('pole',x,2.5,-122.5,.055,5,.055,0xd0d0c8);box(x+.48,4.35,-122.5,.92,.58,.05,0xc3442c);obstacles.push({x,z:-122.5,r:.12})}
      for(const x of [45.5,70.5]){box(x,.36,-115.4,3.8,.72,1.3,0x8a8471);box(x,.79,-115.4,3.4,.18,.95,0x5f7d3e)}
      bench(41.5,-117.2,1);bench(74.5,-117.2,1);
      level(floor(53.5,-115.6));sign(53.5,-115.6,'淠史杭展览馆',0);
    }
    level(0);
    // 新民居
    for(const [x,z] of newHouses){level(floor(x,z));lodge(x,z,rand(6.6,9),random()<.5?0xfff6dc:0xe6dec9)}
    level(0);
    // ── 新区域的植被：环湖柳、纪念园林、湖滩芦苇与花田 ──────────
    for(const [x,z,h,c] of [[-32,-90,8.2,0x8a9c51],[-33,-112,8.8,0x8a9c51],[-30,-124,8.4,0x7d954d],[-34,-136,8,0x7d954d],
      [-44,-136,9,0x94a45a],[-72,-136,8.6,0x4b7048],[-92,-124,8,0x4b7048],[-94,-92,8.2,0x4b7048],
      [-90,-80,8.6,0x6b8b4c],[-76,-78,8,0x6b8b4c],[-64,-124,8.4,0x4b7048],[-60,-132,8,0x4b7048],
      [-66,-92,7.2,0x446c48],[-66,-98,7.8,0x446c48],[-66,-104,7.4,0x446c48],[-66,-110,7.6,0x446c48],
      [-38,-92,7.2,0x446c48],[-38,-98,7.4,0x446c48],[-38,-104,7,0x446c48],[-38,-110,7.6,0x446c48],
      [37.5,-128,8.6,0x7d984c],[78,-132,8.4,0x6f8d49],[84,-120,7.8,0x8aa653],[80,-142,8.2,0x6f8d49],[42,-142,8.4,0x7d984c],
      [14,138,7.6,0x7d984c],[28,140,8.2,0x94a45a],[33,132,7.4,0x7d984c]]){
      level(floor(x,z));tree(x,z,h,c);
    }
    for(const [a,h,c] of [[-160,7.6,0x7f9b4b],[-142,7.2,0x94a650],[-120,7.8,0x6d8c49],[-58,7.4,0x7f9b4b],[-34,7.2,0x94a650],
      [-12,7.6,0x6d8c49],[18,7.4,0x7f9b4b],[68,7.2,0x94a650],[116,7.8,0x6d8c49],[138,7.4,0x7f9b4b],[158,7.2,0x94a650]]){
      const r=a*PI/180,x=lake.x+cos(r)*lake.rx*1.13,z=lake.z+sin(r)*lake.rz*1.13;
      level(floor(x,z));tree(x,z,h,c);
    }
    level(0);
    // 湖岸与入水口芦苇
    for(let i=0;i<230;i++){
      const a=rand(0,2*PI),k=rand(.925,1.02);
      const x=lake.x+cos(a)*lake.rx*k,z=lake.z+sin(a)*lake.rz*k;
      if(abs(x+12)<3.8&&z<89)continue;
      const h=rand(.45,.95);
      add('grass',x,5.76+h*.42,z,.075,h,.06,i%3?0x99983d:0x74882c,rand(0,6),rand(-.2,.2));
      if(i%4===0)add('petal',x,5.76+h*.92,z,.05,.2,.045,0xb68e56,i*1.3);
    }
    for(let i=0;i<120;i++){
      const z=rand(63,68.6),x=rand(-bank0(z)+2,bank0(z)-2);
      const h=rand(.5,1);
      add('grass',x,5.76+h*.42,z,.08,h,.06,i%3?0x99983d:0x74882c,rand(0,6),rand(-.2,.2));
    }
    for(let i=0;i<130;i++){
      const z=rand(68,81),s=blend((z-68)/10),cx=-12*s,w=32.5*(1-s)+5.5*s;
      const side=random()<.5?-1:1,x=cx+side*(w+rand(.2,2.6));
      const h=rand(.5,1.05);
      add('grass',x,5.76+h*.42,z,.08,h,.06,i%3?0x99983d:0x74882c,rand(0,6),rand(-.2,.2));
    }
    // 花田与湖滨草甸
    for(let i=0;i<620;i++){
      const x=rand(34,122),z=rand(86,147);
      if(lakeD(x,z)<1.08||road(x,z)<1.8||z>134&&x<14)continue;
      const y=floor(x,z),h=rand(.15,.52);
      add('grass',x,y+h*.3,z,.07,h,.05,i%2?0x89933a:0x70882c,i,.3);
      if(i%2)add('petal',x,y+h*.72,z,.055,.025,.055,i%3?0xf0cf54:0xe9e2c4,i);
    }
    for(let i=0;i<330;i++){
      const x=rand(-122,-62),z=rand(86,147);
      if(lakeD(x,z)<1.08||road(x,z)<1.8)continue;
      const y=floor(x,z),h=rand(.15,.5);
      add('grass',x,y+h*.3,z,.07,h,.05,i%2?0x89933a:0x70882c,i,.3);
      if(i%2)add('petal',x,y+h*.72,z,.055,.025,.055,i%3?0xf0cf54:0xe9e2c4,i);
    }
    // 新区域的林带：避开老图核心的 470 棵树，只在新增土地上补种。
    for(let i=0;i<540;i++){
      const x=rand(-121,121),z=rand(-142,146);
      if(z>-70&&z<70&&abs(x)<80)continue;
      let skip=road(x,z)<2.4||obstacles.some(o=>hypot(o.x-x,o.z-z)<4.25);
      if(!skip){
        if(z<=68)skip=abs(x)<bank(z)+7||(z>1&&z<22)||(z<-82&&z>-142&&x>-88&&x<-20)||(z<-98&&z>-118&&x>44&&x<72)||(x>43&&x<73&&z>-142&&z<-123);
        else skip=lakeD(x,z)<1.13||(z<84&&abs(x+12)<17);
      }
      if(skip)continue;
      level(floor(x,z));tree(x,z,rand(4.2,10.2),[0x708841,0x9ba945,0x507342,0x8caa58][i%4]);
    }
    // 新增湖岸、堤脚和广场的景石
    for(const [x,y,z] of lakeRocks.concat(bayRocks,plazaRocks))add('petal',x,y-.63,z,.72+random()*.45,.48+random()*.26,.6+random()*.3,0x8b867c,random()*6);
    level(0);
  }
  function create(scene,images){
    const obstacles=[],occluders=[],textures=[];
    const tex=(source,n=1,m=n)=>{
      const t=new T.Texture(source);t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(n,m);t.needsUpdate=true;textures.push(t);return t;
    };
    scene.fog=new T.FogExp2(0xcadbd4,.0096);
    scene.add(new T.HemisphereLight(0xe4f4ff,0xc6a970,1.62));
    const sun=new T.DirectionalLight(0xffe5b2,2.32);sun.position.set(-83,97,-46);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?1024:2048);
    Object.assign(sun.shadow.camera,{left:-128,right:128,top:148,bottom:-148,near:1,far:400});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00022;sun.shadow.normalBias=.038;scene.add(sun);
    const pan=tex(images.mountsky),time={value:0};
    const sky=new T.Mesh(new T.SphereGeometry(148,32,16),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{pan:{value:pan}},
      vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:`uniform sampler2D pan;varying vec3 ray;
        void main(){
          vec3 v=normalize(ray);float a=atan(v.x,-v.z),h=v.y;
          vec3 c=texture2D(pan,vec2(.65+.3*sin(a),clamp(.616+h*.69,.61,.993))).rgb;
          c=mix(c,vec3(.13,.34,.59),.79*smoothstep(.04,.62,h));
          c=mix(vec3(.79,.84,.78),c,smoothstep(.01,.29,h));
          for(int i=0;i<4;i++){
            float k=float(i),u=a+.63*k;
            float ridge=.126-.029*k+.023*sin(6.*u)+.009*sin(15.*u)+.004*cos(47.*u)+.002*sin(u*156.);
            c=mix(c,vec3(.45,.56,.56)-vec3(.108,.106,.116)*k,1.-smoothstep(ridge-.003,ridge+.002,h));
          }
          float r=length(v-normalize(vec3(-.8,.32,-.48)));
          c+=vec3(1.,.68,.31)*(.62*exp(-r*6.)+1.-smoothstep(.016,.017,r));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.frustumCulled=false;sky.renderOrder=4;scene.add(sky);
    const soil=tex(images['soil-small'],28,32);
    soil.colorSpace=T.NoColorSpace;
    const plaque=document.createElement('canvas');plaque.width=768;plaque.height=208;
    const g=plaque.getContext('2d');
    g.fillStyle='#1c3b3b';g.fillRect(0,0,768,208);g.lineWidth=6;g.strokeStyle='#ddbc76';
    g.strokeRect(9,9,750,190);g.font='bold 147px serif';g.fillStyle='#f9dc91';g.textAlign='center';
    g.fillText('横 排 头',384,154);
    for(const s of [-1,1]){
      const board=new T.Mesh(new T.PlaneGeometry(6.66,1.8),new T.MeshBasicMaterial({map:tex(plaque)}));
      board.position.set(10.1,10.61,20+2.48*s);board.rotation.y=s<0?PI:0;scene.add(board);
    }
    // 新地标的题字牌。
    const nameplate=(text,w,h,px_,py,pz,ry=0,font=118)=>{
      const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
      const q=c.getContext('2d');
      q.fillStyle='#1f3838';q.fillRect(0,0,c.width,c.height);
      q.lineWidth=8;q.strokeStyle='#dcb977';q.strokeRect(9,9,c.width-18,c.height-18);
      q.font='bold '+font+'px serif';q.fillStyle='#f8df9c';q.textAlign='center';q.textBaseline='middle';
      q.fillText(text,c.width/2,c.height/2+font*.03);
      const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex(c),side:T.DoubleSide}));
      m.position.set(px_,py,pz);m.rotation.y=ry;scene.add(m);occluders.push(m);return m;
    };
    nameplate('苏家埠战役纪念园',6.4,1.48,-52,4.7,-86.12,0,104);
    nameplate('淠史杭工程展览馆',11,1.72,58,6.08,-126.36,0,112);
    nameplate('清源楼',2.5,.8,22,4.02,135.74,PI,150);
    // Build the ground from the same shoreline and path functions as the chart.
    const XMAX=126,ZMIN=-146,ZMAX=151;
    const groundColor=(c,x,z)=>{
      if(c==='bank')return 0xb3a484;
      const d=road(x,z),out=new T.Color(0x9dae54).lerp(new T.Color(0xf5d193),max(0,min(1,2.25-d)));
      out.multiplyScalar(1.33+.18*cos(.96*x+sin(z*.44))+.09*sin(x*.6-z*2.21));return out;
    };
    {
      // River banks: the old shoreline formula, now reaching to the new bounds.
      const cols=82,rows=214;
      for(const s of [-1,1]){
        const geo=new T.PlaneGeometry(1,1,cols,rows),p=geo.attributes.position,colors=[];
        for(let i=0;i<p.count;i++){
          const row=Math.floor(i/(cols+1)),u=i%(cols+1),z=ZMIN+row;
          const edge=bank(z)-1,x=s*(edge+(u/cols)*(XMAX-edge));
          let y;
          if(z===68)y=floor(x,z);
          else if(z<-68)y=floor(x,z);
          else y=u===0?-.95:6*max(0,min(1,(z-2)/16));
          p.setXYZ(i,x,y,z);
          const c=u===0?new T.Color(0xb3a484):groundColor('',x,z);
          colors.push(c.r,c.g,c.b);
        }
        geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
        const ground=new T.Mesh(geo,new T.MeshLambertMaterial({map:soil,vertexColors:true,side:T.DoubleSide}));
        ground.receiveShadow=true;scene.add(ground);occluders.push(ground);
      }
      // South of the old bound: full-width meadow, 丰源湖 basin and its inlet.
      const sc=120,sr=83;
      const geo=new T.PlaneGeometry(1,1,sc,sr),p=geo.attributes.position,colors=[];
      for(let i=0;i<p.count;i++){
        const row=Math.floor(i/(sc+1)),u=i%(sc+1),z=68+row,x=-XMAX+(u/sc)*(2*XMAX);
        const y=floor(x,z),d=lakeD(x,z);
        p.setXYZ(i,x,y,z);
        let c;
        if(y<5.72)c=new T.Color(0x6f7358);
        else if(d<1.025)c=new T.Color(0xb3a484);
        else c=groundColor('',x,z);
        colors.push(c.r,c.g,c.b);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
      const ground=new T.Mesh(geo,new T.MeshLambertMaterial({map:soil,vertexColors:true,side:T.DoubleSide}));
      ground.receiveShadow=true;scene.add(ground);occluders.push(ground);
    }
    function water(w,d,x,y,z,slope){
      const mat=new T.ShaderMaterial({uniforms:{t:time,rush:{value:slope?1:0}},
        vertexShader:`varying vec3 p;void main(){vec4 a=modelMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,
        fragmentShader:`uniform float t,rush;varying vec3 p;
          float rnd(vec2 v){return fract(sin(dot(v,vec2(41.31,78.21)))*43758.54);}
          float noise(vec2 v){
            vec2 q=floor(v),f=fract(v);f=f*f*(3.-2.*f);
            return mix(mix(rnd(q),rnd(q+vec2(1,0)),f.x),mix(rnd(q+vec2(0,1)),rnd(q+1.),f.x),f.y);
          }
          void main(){
            vec3 v=normalize(cameraPosition-p);
            float w=noise(vec2(p.x*1.4,p.z*7.+t*2.))+noise(vec2(p.x*3.+t*.42,p.z*13.-t*1.6))*.55;
            float r=clamp(1.-abs(v.y)+.17*(w-.75),0.,1.);
            vec3 col=mix(vec3(.025,.137,.13),vec3(.48,.68,.74),r*r*r);
            col+=vec3(1.,.86,.53)*smoothstep(1.1,1.46,w)*(.14+1.5*pow(max(dot(v.xz,vec2(.85,.52)),0.),32.));
            float foam=noise(vec2(p.x*3.,p.z*.9+t*5.))+.43*noise(vec2(p.x*12.,p.z*2.+t*8.));
            float edge=smoothstep(5.6,10.3,p.z+w*1.4)*(1.-step(19.,p.z));
            float streak=noise(vec2(p.x*6.,p.z*.4+t*2.4));
            float stream=clamp(rush*(.05+.39*foam+.29*streak)+edge*(.21+.48*foam),0.,1.);
            col=mix(col,vec3(.68,.85,.9)*(.66+.34*w),stream);
            col=mix(col,vec3(.54,.69,.69),smoothstep(58.,132.,length(cameraPosition-p)));
            gl_FragColor=vec4(col,1.);
            #include <colorspace_fragment>
          }`});
      const mesh=new T.Mesh(new T.PlaneGeometry(w,d),mat);
      mesh.rotation.x=-PI/2-(slope?Math.atan2(6.15,8):0);mesh.position.set(x,y,z);scene.add(mesh);
    }
    water(76,171,0,-.27,-68,false);            // downstream reach, now to z=-153
    water(220,129,0,5.73,86.5,false);          // 丰源湖 basin (hidden under land except the lake)
    water(21,hypot(8,6.15),-10.5,2.805,14,true);
    for(let i=0;i<5;i++)water(3.44,hypot(8,6.15)*.56,2+i*4.04,1.45,12.24,true);
    let seed=774;
    const unit=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const froth=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshLambertMaterial({color:0xe4f9ff,transparent:true,opacity:.48,depthWrite:false}),450);
    const o=new T.Object3D();
    for(let i=0;i<froth.count;i++){
      o.position.set(unit()*41-20.5,-.28,10.1-unit()**2*3);
      o.scale.set(.23+unit()*.65,.11+unit()*.28,.19+unit()*.41);
      o.updateMatrix();froth.setMatrixAt(i,o.matrix);
    }
    scene.add(froth);
    // ── 湖中生态：鱼群、睡莲与俯冲捕鱼的翠鸟和白鹭 ─────────────
    const lakeLife=(()=>{
      const W=5.73;
      const fishShape=(()=>{
        const s=new T.Shape();
        s.moveTo(.5,0);s.lineTo(.22,.21);s.lineTo(-.12,.19);s.lineTo(-.3,.07);
        s.lineTo(-.56,.32);s.lineTo(-.43,0);s.lineTo(-.56,-.32);s.lineTo(-.3,-.07);
        s.lineTo(-.12,-.19);s.lineTo(.22,-.21);s.closePath();
        const g=new T.ShapeGeometry(s);g.rotateX(-Math.PI/2);return g;
      })();
      let fishSeed=31977;
      const fr=()=>((fishSeed=(Math.imul(fishSeed,1664525)+1013904223)>>>0)/4294967296);
      const fish=[];
      const schools=[
        [-38,103,12,4.5,['#e88122','#f0c14b','#b74a19','#8e2f16'],.28,.48],
        [-16,116,10,4,['#e88122','#f0c14b','#b74a19'],.24,.4],
        [-28,92,8,3.5,['#c9d5d2','#8ea3a3','#5e7777'],.22,.36],
        [2,106,10,4,['#e88122','#f0c14b','#d97c2d'],.26,.42],
        [-44,114,8,3.2,['#c9d5d2','#8ea3a3','#e88122'],.22,.36],
        [6,123,6,3,['#e88122','#d97c2d','#5e7777'],.22,.36],
        [-20,99,8,3.2,['#e88122','#f0c14b','#b74a19'],.24,.4],
        [-32,124,7,3,['#e88122','#f0c14b','#d97c2d'],.22,.36]
      ];
      for(const [cx,cz,n,spread,palette,s0,s1] of schools)for(let i=0;i<n;i++){
        const a=fr()*6.283,r=1.1+fr()*spread;
        fish.push({cx,cz,r,flat:.55+fr()*.35,a,w:(fr()<.5?-1:1)*(.09+fr()*.17),
          size:s0+fr()*(s1-s0),bob:fr()*6.283,color:palette[i%palette.length]});
      }
      const fishMesh=new T.InstancedMesh(fishShape,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),fish.length);
      fishMesh.frustumCulled=false;
      const tint=new T.Color();
      fish.forEach((f,i)=>{fishMesh.setColorAt(i,tint.set(f.color))});
      fishMesh.instanceColor.needsUpdate=true;
      fishMesh.name='heng-fish';
      scene.add(fishMesh);
      // Lily pads gather in the shallows where the water edge is visible.
      const padShape=new T.CircleGeometry(1,14,.32,5.82);padShape.rotateX(-Math.PI/2);
      const pads=[];
      for(let i=0;i<58;i++){
        const a=fr()*6.283,k=.48+fr()*.4;
        pads.push({x:lake.x+cos(a)*lake.rx*k,z:lake.z+sin(a)*lake.rz*k,
          s:.26+fr()*.43,rot:fr()*6.283,c:fr()<.14?'#e9c7ce':fr()<.3?'#7cab57':'#4c8748'});
      }
      const padMesh=new T.InstancedMesh(padShape,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),pads.length);
      padMesh.frustumCulled=false;padMesh.name='heng-pads';
      const padDummy=new T.Object3D();
      pads.forEach((p,i)=>{
        padDummy.position.set(p.x,W+.012,p.z);padDummy.rotation.set(0,p.rot,0);
        padDummy.scale.setScalar(p.s);padDummy.updateMatrix();padMesh.setMatrixAt(i,padDummy.matrix);
        padMesh.setColorAt(i,tint.set(p.c));
      });
      padMesh.instanceColor.needsUpdate=true;scene.add(padMesh);
      // Stakes in the lake for the kingfisher and cormorants.
      const postMat=new T.MeshLambertMaterial({color:0x6f5a44});
      for(const [x,y,z] of lakeStakes){
        const stake=new T.Mesh(new T.CylinderGeometry(.075,.11,2.4,7),postMat);
        stake.position.set(x,y-1.3,z);stake.castShadow=true;scene.add(stake);
        const cap=new T.Mesh(new T.SphereGeometry(.09,7,5),postMat);
        cap.position.set(x,y,z);cap.scale.y=.5;scene.add(cap);
      }
      const fishers=[];
      function addFisher(id,perch,dive,period,offset,fishOn){
        const mat=new T.MeshBasicMaterial({transparent:true,alphaTest:.06,side:T.DoubleSide});
        const mesh=new T.Mesh(new T.PlaneGeometry(1,1),mat);mesh.visible=false;scene.add(mesh);
        const ringMat=new T.MeshBasicMaterial({color:0xd4eee2,transparent:true,opacity:.6,depthWrite:false,side:T.DoubleSide});
        const ring=new T.Mesh(new T.RingGeometry(.2,.3,22),ringMat);ring.rotation.x=-Math.PI/2;ring.visible=false;scene.add(ring);
        fishers.push({id,perch,dive,period,offset,mesh,mat,ring,ringMat,fishOn,
          beak:fishOn?new T.Mesh(fishShape,new T.MeshBasicMaterial({color:0xddaa55,side:T.DoubleSide})):null});
        if(fishOn){fishers.at(-1).beak.visible=false;scene.add(fishers.at(-1).beak)}
      }
      // 翠鸟：停在湖中木桩上，俯冲到水面叼鱼。白鹭：在浅水里低头啄鱼。
      addFisher(0,[-4,6.72,91],[-3.1,W,92.2],12,0,true);
      addFisher(6,[10.4,6.95,83.2],[7.6,W,86.3],17,5,false);
      function update(t,camera){
        const dummy=new T.Object3D();
        for(let i=0;i<fish.length;i++){
          const f=fish[i],a=f.a+t*f.w;
          dummy.position.set(f.cx+cos(a)*f.r,W+.018+.005*sin(t*1.7+f.bob),f.cz+sin(a)*f.r*f.flat);
          dummy.rotation.set(0,Math.atan2(-cos(a)*f.flat*f.w,-sin(a)*f.w),0);
          dummy.scale.setScalar(f.size);dummy.updateMatrix();fishMesh.setMatrixAt(i,dummy.matrix);
        }
        fishMesh.instanceMatrix.needsUpdate=true;
        for(const f of fishers){
          const img=images[f.id];
          if(!img?.naturalWidth){f.mesh.visible=false;if(f.beak)f.beak.visible=false;f.ring.visible=false;continue}
          if(!f.mat.map){
            const tx=new T.Texture(img);tx.colorSpace=T.SRGBColorSpace;tx.needsUpdate=true;
            f.mat.map=tx;f.mat.needsUpdate=true;textures.push(tx);
          }
          const aspect=img.height/img.width;
          const ph=((t+f.offset)%f.period+f.period)%f.period,P=f.period;
          const A=P*.55,B=A+P*.065,C=B+P*.035,D=C+P*.065,E=D+P*.25;
          const smooth=u=>{u=min(1,max(0,u));return u*u*(3-2*u)};
          let x=f.perch[0],y=f.perch[1],z=f.perch[2],vis=true;
          if(ph<A||ph>=E){y+=.012*sin(t*2.1+f.offset)}
          else if(ph<B){const u=smooth((ph-A)/(B-A));x+=(f.dive[0]-x)*u;z+=(f.dive[2]-z)*u;y+=(f.dive[1]-y)*u*u}
          else if(ph<C){vis=false}
          else if(ph<D){const u=smooth((ph-C)/(D-C));x=f.dive[0]+(x-f.dive[0])*u;z=f.dive[2]+(z-f.dive[2])*u;y=f.dive[1]+(f.perch[1]-f.dive[1])*u}
          else{y+=.012*sin(t*2.5+f.offset)}
          const w=f.id===6?.84:f.id===0?.46:.5;
          f.mesh.visible=vis;
          f.mesh.scale.set(w,w*aspect,1);
          f.mesh.position.set(x,y+(f.id===6?.46:.2*w),z);
          f.mesh.quaternion.copy(camera.quaternion);
          if(ph>B&&ph<D){const u=(ph-B)/(D-B);f.ring.visible=true;f.ring.position.set(f.dive[0],W+.015,f.dive[2]);f.ring.scale.setScalar(.5+u*2.4);f.ringMat.opacity=.62*(1-u)}
          else f.ring.visible=false;
          if(f.beak){const show=ph>D&&ph<E;f.beak.visible=show;
            if(show){const eat=max(0,(ph-D-(E-D)*.68)/((E-D)*.32));f.beak.scale.setScalar(.1*(1-eat));
              f.beak.position.set(x+.08,y+(f.id===0?.13:.25),z+.05)}}
        }
      }
      return {update,fishers,fish,fishMesh,pads,padMesh};
    })();
    if(typeof World!=='undefined'&&World.preload)setTimeout(()=>World.preload([0,6]).catch(()=>{}),0);
    const town=Lowlands.build(scene,7,obstacles,occluders);
    return {obstacles,occluders,lakeLife,setSplats:()=>0,
      tick(t,camera,reduce){time.value=t;froth.position.y=.044*sin(7*t);lakeLife.update(reduce?0:t,camera);town.tick(camera)},
      dispose(){town.dispose();textures.forEach(t=>t.dispose())}};
  }
  return {plan,chart,create,bank,walkable,floor,road,bounds,lake,lakeD,pierAt,inletBridgeAt,deckAt,lakeRing,birds,hint,furnish,
    spots:[...rocks,...posts,...lakeRocks,...bayRocks,...plazaRocks,...lakeStakes,...lakePools]};
})();
