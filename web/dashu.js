// North is -Z. Each landmark has a persistent station index shared by saves,
// the compass, the roost catalogue and the walking and riding graphs.
const Dashu=(()=>{
  const {abs,hypot,cos,sin,min,max,PI}=Math;
  const clamp=t=>max(0,min(1,t));
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const westEdge=-1860,east=1620,north=-1740,limit=1440,peak=250;
  const K=Kaifu,W=WestPark,wx=-1254,wz=-214;
  const angle=-.58,c=cos(angle),s=sin(angle);
  const temple=([x,z])=>[555+c*(x-K.cx)-s*(z-K.cz),1035+s*(x-K.cx)+c*(z-K.cz)];
  const local=(x,z)=>[K.cx+c*(x-555)+s*(z-1035),K.cz-s*(x-555)+c*(z-1035)];
  const court=(x,z)=>abs(x-575)<130&&abs(z-1055)<126;
  // Metres east along the street and outwards from the temple axis.
  const bearing=-(angle+K.gate.yaw),ca=cos(bearing),sa=sin(bearing);
  const frontage=(along,out=58)=>[555+ca*along+sa*out,1035-sa*along+ca*out];
  const yard=(x,z)=>court(x,z)&&K.yard(...local(x,z));
  const wet=(x,z)=>W.near(x-wx,z-wz);
  const lakes=[
    {x:-593,z:1065,rx:126,rz:89,y:15},
    {x:1300.5,z:12,rx:195,rz:352.5,y:13},
    {x:1254,z:-571.5,rx:153,rz:159,y:13},
    {x:-1597.5,z:-502.5,rx:133.5,rz:205.5,y:15},
    {x:-1462.5,z:577.5,rx:184.5,rz:130.5,y:15}
  ];
  const radius=(l,x,z)=>hypot((x-l.x)/l.rx,(z-l.z)/l.rz);
  const lakeD=(x,z)=>radius(lakes[0],x,z);
  const pierAt=(x,z)=>abs(x+593)<1.6&&z>=966&&z<=984;
  function basin(x,z,outer=1){
    if(x<970&&x>-1200&&z<900)return;
    for(const l of lakes)if(abs(l.x-x)<l.rx*outer&&abs(l.z-z)<l.rz*outer&&radius(l,x,z)<outer)return l;
  }
  // Interpolate the baked elevation grid. Keep the natural shoulder to
  // the north-west, grading only platforms, shorelines and building pads.
  function elevation(x,z){
    const u=clamp((x/1.5+1280)/2400)*60,v=clamp((z/1.5+1000)/2000)*50;
    const i=min(59,u|0),j=min(49,v|0),a=DashuHeight[j],b=DashuHeight[j+1];
    let h=(a[i]+(a[i+1]-a[i])*(u-i))*(1-v+j)+(b[i]+(b[i+1]-b[i])*(u-i))*(v-j);
    // Stretch horizontal sample spacing by 1.5 while keeping the lake datum and summit fittings.
    h+=max(0,h-24)*(peak-202)/178;
    if(abs(x+48)<30&&abs(z)<30)h+=(peak-h)*smooth((30-hypot(x+48,z))/9);
    return h;
  }
  function ground(x,z){
    let h=elevation(x,z);
    // The coarse DEM includes a flat pad wider than the summit itself.
    // Roll its eastern lip down to the lake, keeping the deck and tower level.
    if(x> -38&&x<612){
      const d=x+38,blend=smooth((650-d)/240)*smooth((95+d*.92-abs(z))/(72+d*.42));
      h-=max(0,h-peak+.252*d)*blend;
    }
    // Flatten plazas after the DEM slope pass so the portals, cycle
    // stands and avatar all sit on the same plane.
    if(z< -200){
      const d=hypot(x-145,z+1236);
      const run=max(0,d-24);
      const rise=run<20?run*run*.006:2.4+(run-20)*.24;
      h=min(24+rise,max(24-rise,h));
    }
    if(z>200)h=min(h,16+max(0,hypot(x+308,z-1234)-24)*.38);
    if(x< -1680&&abs(z+162)<75)h+=(16-h)*smooth((75-hypot(x+1759,z+162))/50);
    h=Foothills.grade(x,z,h);
    // Rock lip at 火山瀑. The outer shelf is walkable, the cut itself
    // stops both bikes and pedestrians. Neither interrupts the signed road.
    if(abs(x-484.5)<20&&abs(z+384)<24){
      const rim=smooth((484.5-x)/12+.5)*smooth((x-464.5)/11);
      h+=9*rim*smooth((16-abs(z+384))/8);
    }
    if(abs(x+252)<47&&abs(z-213)<47){
      const d=hypot(x+252,z-213);
      const rise=max(0,d-4)*.37;
      h=min(205+rise,max(205-rise,h));
    }
    if(wet(x,z))return W.grade(x-wx,z-wz,h);
    if(court(x,z)){
      const [p,q]=local(x,z);
      if(q>155&&q<333&&abs(p+70)<90){
        const weight=smooth((333-q)/34)*smooth((90-abs(p+70))/24);
        h+=(K.grade(p,q,h,20)-h)*weight;
      }
    }
    // Level the avenue across the east slope. Keep the lookout on its
    // own bank above the far pavement and the temple court on the near side.
    if(abs(x-921)<106&&z<600){
      const offset=x-921;
      const shift=min(12,max(-12,offset))*smooth((106-abs(offset))/94);
      h+=(elevation(x-shift,z)-h)*smooth((600-z)/118);
    }
    if(z>970&&z<1240&&x>385&&x<770){
      const a=(x-555)*ca-(z-1035)*sa,d=(x-555)*sa+(z-1035)*ca;
      if(d>40&&d<93){
        const street=smooth((d-40)/7)*smooth((180-abs(a))/45);
        const rise=max(0,d-69)*.36;
        h+=(min(20+rise,max(20-rise,h))-h)*street;
      }
    }
    const l=basin(x,z,1.25);
    if(l){
      const r=radius(l,x,z);
      h+=(l.y+1-2.2*smooth((1.095-r)/.19)-h)*smooth((1.25-r)/.14);
    }
    return h;
  }
  // Legacy parking is stored in map metres. Keep the local offset at
  // fixed-size landmarks and let the driving code validate the new footprint.
  function relocateBike({x,z,yaw}){
    if(![x,z,yaw].every(Number.isFinite))return null;
    if(x>107&&x<186&&z< -785)z-=416;
    else if(x> -648&&x< -502&&z>468&&z<602){x-=285;z+=298}
    else if(x< -840&&z>=-172&&z<=110){x-=590;z-=54}
    else if(abs(x-390)<130&&abs(z-710)<126){x+=185;z+=345}
    else if(hypot(x+48,z)>35){x*=1.5;z*=1.5}
    return {x,z,yaw};
  }
  function expand(base){
    const tower={...base.tower,base:peak,top:peak+18,perch:peak+66,stairY:a=>base.tower.stairY(a)+peak-base.peak};
    const nearTower=(x,z)=>abs(x+62)<8&&abs(z+9)<8&&hypot(x+62,z+9)<7.62;
    const board=(x,z)=>Foothills.board(x,z)||base.summitDeck(x,z)||pierAt(x,z)||wet(x,z)&&W.board(x-wx,z-wz)||court(x,z)&&K.board(...local(x,z));
    function floor(x,z){
      if(Foothills.board(x,z))return z< -800?24.05:98.01;
      if(nearTower(x,z))return base.floor(x,z)+peak-base.peak;
      if(yard(x,z))return K.base+K.heightScale*K.localY(...local(x,z));
      if(wet(x,z))return W.floor(x-wx,z-wz)??ground(x,z);
      if(pierAt(x,z))return 16.04;
      return ground(x,z);
    }
    function walkable(x,z){
      if(!(x>westEdge&&x<east&&z>north&&z<limit))return false;
      if(Foothills.blocked(x,z))return false;
      if(nearTower(x,z))return base.walkable(x,z);
      if(wet(x,z)&&W.blocked(x-wx,z-wz)||court(x,z)&&K.blocked(...local(x,z)))return false;
      return pierAt(x,z)||!basin(x,z,1.012);
    }
    const pts=[
      [426,-733.5],[457.5,-382.5],[1096.5,12],[1087.5,-544.5],[145,-957],[-38.56,1.03],[96,742.5],[-593,966],
      [-619.5,-102],[-84,-702],[-252,213],[-50,-6.5],[-859.5,-253.5],[-295.5,-397.5],[-550.5,-862.5],[-307.5,832.5],
      [-741,165],[-966,57],[-1156.5,-117],[-822,492],
      ...[K.lookout,K.gate].map(a=>temple([a.x,a.z])),
      [145,-1248],[-308,1245],[-1770,-162],...W.stations.map(a=>[a.x+wx,a.z+wz]),
      [145,-1528],[-818,-360],[1009.5,427.5],[-975,-434],[-1200,-477],[-1737,-510],[-1260,621],
      [-855,894],[634.5,-87],[-1057.5,807],[262.5,-180],[1360,357],[-839,832],[-889,841],[-822,805]
    ];
    const names=['半边街','龙王桥','蜀峰湾南岸','丰碑园外','枫林路','西扩北塘','西扩南塘','合肥野生动物园','东麓林道','西南山口','登山石阶','湾畔观景台','百鸟园','长颈鹿园','松鼠猴园'];
    const stations=pts.map(([x,z],i)=>{
      const t=base.stations[i],name=t?.name||names[i-29];
      const yaw=i===20?Math.atan2(-48-x,z):i===21?K.gate.yaw+angle:i===7?PI:t?.yaw??Math.atan2(-48-x,z);
      return {...t,x,z,name,yaw,pitch:i===20?.12:i===11?.53:i===5?-.13:.045,offset:[0,i%2?-21:38],
        day:t?.day||name+'附近放慢脚步，留意林缘与水岸的鸟群。',night:t?.night||'沿路入山，半山云径和西峰云台附近可以听到鸮鸣。'};
    });
    for(const [i,yaw,pitch,day,night] of [
      [29,PI,.09,'穿过街口牌楼，左边是园林，右边是沿街铺面。沿石板路往南到北门。','沿灯笼和水渠往南走，到达北门。'],
      [2,PI/2,-.03,'面朝蜀峰湾，沿湖岸寻找游禽。','向东看湖对岸的灯光。'],
      [40,-.24,-.045,'沿南岸向北看湖面，西边是大蜀山。','沿湖岸向西回到玉兰大道。'],
      [30,1.92,-.04,'西坡龙王桥，沿林道往西到丰碑园外。','沿西侧林径接西峰云台。'],
      [32,-.77,.08,'沿西坡林道可到龙王桥和枫林路。','沿路向东走进山林。'],
      [36,0,.13,'穿过石门，左往长颈鹿园，右往百鸟园和松鼠猴园。','沿主路回南门或往西南山口。'],
      [41,0,.12,'网棚下可拍翠鸟，沿东侧步道可到松鼠猴园。','水岸有夜鹭，放慢脚步。'],
      [43,PI/2,.045,'站在木栏前，对准两座高台间的绳索，等松鼠猴经过。','松鼠猴已经歇息，沿西侧网棚去百鸟园听夜鹭。'],
      [42,-.36,.09,'在木栏外观察长颈鹿，向东接百鸟园。','向东经过百鸟园，沿步道回到石门。']
    ])Object.assign(stations[i],{yaw,pitch,day,night});
    stations[21].day='背后是玉兰大道，向前进寺，出西门接南环山路。';
    stations[0].day='沿环山路绕行，想登顶可向西接盘山路。';
    const network=[],roads=[];
    function add(width,...list){
      const points=list.map(p=>typeof p==='number'?pts[p]:p);
      network.push(points);roads.push({width,points});
    }
    // Lower forest circuit, long summit ascent, secondary woodland paths.
    add(5,4,[321,-856.5],0,[600,-585],[723,-354],37,[646.5,129],[589.5,294],[411,535.5],6,[-120,780],15,[-531,702],19,[-978,367.5],17,18,[-1083,-379.5],[-882,-651],14,[-211.5,-991.5],4);
    add(4,0,[256.5,-661.5],9,[-357,-654],[-607.5,-550.5],12,[-808.5,-73.5],16,[-568.5,342],[-310.5,523.5],[-109.5,541.5],[145.5,436.5],[345,279],[423,60],[357,-178.5],1,[324,-463.5],[91.5,-552],13,[-459,-240],8,[-430.5,6],[-286.5,174],[-252,201],10,[-252,225],[-79.5,301.5],[127.5,249],[235.5,67.5],39,[94.5,-292.5],[-100.5,-256.5],[-273,-129],[-298.5,7.5],[-193.5,124.5],[-27,147],[100.5,48],[46.5,-63],[-9,-79.5],[-19,-9],[-31,0],5,[-48,0],11);
    add(2.2,4,9,13,[-100.5,-256.5],[-19,-9]);
    add(2,37,[511.5,-289.5],[454.5,-349.5],1,39,[73.5,-127.5],[-19,-9]);
    add(2,6,[-109.5,541.5],[-79.5,301.5],[-27,147],[-31,0]);
    add(2,18,12,8,16,17);
    add(5,22,[145,-1201],[151,-1156],[167,-1104],[165,-1050],[150,-1004],4);
    add(4,22,[302,-1196],[453,-1170],[811.5,-967.5],[958.5,-742.5],3,[945,-255],2,31,[1300,389],40,[1468,303],[1521,198],[1531.5,-171],[1434,-396],[1441.5,-702],[1261.5,-802.5],[958.5,-742.5]);
    add(3,[945,-255],[952.5,-249],[723,-354]);
    add(4,31,[769.5,496.5],[589.5,294]);
    add(3,31,[687,736.5],[411,535.5]);
    add(4,23,[-307.5,1173],15);
    add(3,23,[-307.5,1279.5],[-195,1197],[-48,1065],[202.5,1101],[400.5,1162.5],20);
    add(3,[-48,1065],6);
    add(3,[-307.5,1279.5],[-544.5,1219.5],[-724.5,1162.5],[-754.5,1021.5],[-702,958.5],[-593,965],[-469.5,948],[-412.5,1062],[-450,1162.5],[-544.5,1219.5]);
    add(2,[-593,965],7,[-593,983]);
    add(3,[-702,958.5],36,38,[-978,367.5]);
    add(4,36,[-855,855],[-872,845],42,[-918,843],[-994.5,772.5],38);
    add(3,[-855,855],[-836,845],41,[-822,818],43,[-822,795],[-839,783],[-865,783],[-872,808],[-872,845]);
    add(2.5,42,[-879,841],[-875,829],[-855,822],41);
    const bridgeWest=[-825,-362.55],bridgeEast=[-811,-357.45];
    add(3.2,33,32,bridgeWest,30,bridgeEast,[-810,-348],12);
    add(2.4,bridgeEast,[-807,-363],[-607.5,-550.5]);
    add(7,29,22);
    add(2,[145,-1456],[167,-1456],[172,-1415],[170,-1381],[145,-1381]);
    add(2,[170,-1381],[170,-1313],[145,-1313]);
    add(3,[-469.5,948],15);
    const kt=(u,v)=>temple(K.local(u,v));
    const crossing=frontage(0),landing=temple(K.paths[1].at(-2));
    add(3,6,[267,919.5],kt(-38,0),kt(-38,51),21);
    add(6,21,kt(0,60),frontage(0,47),crossing,frontage(0,69),frontage(6,72),frontage(14,81),landing,20);
    roads.at(-1).kind='paving';
    roads.push({points:[kt(0,39),pts[21]],width:12,kind:'paving'});
    add(3,[687,736.5],[672,921],frontage(88,43),kt(0,60));
    const avenue=[[921,-1739],[921,-255],[921,490],[912,611],[886,726],[839,822],
      [784,899],[736,954],[697,994],[667,1021],frontage(66),crossing,frontage(-140),[337,1210],[206,1295],[35,1439]];
    roads.push({points:avenue,width:22,kind:'avenue'});
    network.push(avenue,[[945,-255],avenue[1]],[[769.5,496.5],avenue[2]]);
    network.push([kt(-38,0),kt(0,0),kt(28,0)],[kt(0,-30),kt(0,0),pts[21]]);
    add(4,24,[-1747,-162],[-1691,-191],[-1466,-169],18);
    for(const line of W.paths)add(2.6,...line.map(([x,z])=>[x+wx,z+wz]));
    add(3,[-1440,-12],17);
    add(3,24,34,[-1696.5,-795],[-1428,-861],33,18);
    add(3,33,[-1083,-379.5]);
    add(3,28,[-1734,376.5],[-1711.5,688.5],[-1504.5,796.5],35,38);
    add(3,35,[-1249.5,390],[-1440,-12]);
    const grid=new Map();
    for(const {points,width} of roads)for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i],a=u-x,b=v-z,d=a*a+b*b;
      if(!d)continue;
      const edge={x,z,a,b,d,width};
      for(let r=(min(x,u)-12)>>5;r<=((max(x,u)+12)>>5);r++)
        for(let k=(min(z,v)-12)>>5;k<=((max(z,v)+12)>>5);k++){
          const id=r*256+k;if(!grid.has(id))grid.set(id,[]);grid.get(id).push(edge);
        }
    }
    function trail(x,z,margin=false){
      const list=grid.get((x>>5)*256+(z>>5));if(!list)return 100;
      let d=100;
      for(const e of list){
        const a=x-e.x,b=z-e.z,t=clamp((a*e.a+b*e.b)/e.d);
        d=min(d,hypot(a-t*e.a,b-t*e.b)-(margin?e.width*.5:0));
      }
      return d;
    }
    function zone(x,z){
      let k=0,d=Infinity;
      for(let i=0;i<pts.length;i++){const a=(x-pts[i][0])**2+(z-pts[i][1])**2;if(a<d){d=a;k=i}}
      return k;
    }
    const anchors={};
    const spots=(id,stop)=>stop!=null?anchors[stop]:[0,1,29].includes(id)?anchors.water:[20,22].includes(id)?anchors.rock:id===18?anchors.low:anchors.tree;
    const big={big:true,relocateBike,peak,westEdge,westBound:()=>westEdge,north,limit,bank:()=>east,ground,walkable,floor,board,stations,network,roads,trail,road:trail,route:network[1],tower,
      pavilion:{x:-252,z:213},lake:lakes[0],lakes,lakeD,basin,pierAt,yard,zone,spots,anchors,wx,wz,frontage,bearing,temple,local,court,angle,
      perches:()=>anchors.tree,forest:()=>anchors.deep,upland:()=>anchors.deep,nests:()=>[],
      cycleBay(i,side){const {x,z,yaw}=stations[i],d=i===22?2.4:-1;return {x:x+sin(yaw)*d+5.5*side*cos(yaw),z:z-cos(yaw)*d+5.5*side*sin(yaw)}},
      get roadMetres(){return this.route.reduce((n,[x,z],i,p)=>i?n+hypot(x-p[i-1][0],z-p[i-1][1]):0,0)}};
    // Networked rooms retain the server's original compact coordinate system.
    return new Proxy(base,{get(target,key){
      return key in big&&!(typeof LiveRoom!=='undefined'&&LiveRoom.self)?big[key]:target[key];
    }});
  }
  return {expand};
})();
