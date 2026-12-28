// North is -Z. Each landmark has a persistent station index shared by saves,
// the compass, the roost catalogue and the walking and riding graphs.
const Dashu=(()=>{
  const {abs,hypot,cos,sin,min,max,PI}=Math;
  const clamp=t=>max(0,min(1,t));
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const westEdge=-1860,east=1620,north=-1740,limit=1440,peak=262;
  const K=Kaifu,W=WestPark,wx=-1254,wz=-214;
  const angle=-Math.atan2(603,1035)-K.gate.yaw,c=cos(angle),s=sin(angle);
  const temple=([x,z])=>[555+c*(x-K.cx)-s*(z-K.cz),1035+s*(x-K.cx)+c*(z-K.cz)];
  const local=(x,z)=>[K.cx+c*(x-555)+s*(z-1035),K.cz-s*(x-555)+c*(z-1035)];
  const court=(x,z)=>x>108&&x<858&&z>510&&z<1295;
  // Metres east along the street and outwards from the temple axis.
  const bearing=-(angle+K.gate.yaw),ca=cos(bearing),sa=sin(bearing);
  const frontage=(along,out=58)=>[555+ca*along+sa*out,1035-sa*along+ca*out];
  // q runs uphill from the outer gate. The view axis meets the summit mast.
  const axis=(u,q)=>frontage(u,25-q);
  const lookout=axis(0,-173);
  // The stone river runs down the eastern shoulder between the stair
  // and the ring. The same centreline drives rock bands and canopy gaps.
  const lavaZ=x=>-404-.74*(x-457)+6*sin((x-457)/36);
  const campus=(x,z)=>[(x-555)*ca-(z-1035)*sa,25-(x-555)*sa-(z-1035)*ca];
  const yard=(x,z)=>court(x,z)&&KaifuPark.inside(...campus(x,z));
  const wet=(x,z)=>W.near(x-wx,z-wz);
  const lakes=[
    {x:-593,z:1065,rx:126,rz:89,y:15},
    {x:1300.5,z:12,rx:195,rz:352.5,y:13},
    {x:1254,z:-571.5,rx:153,rz:159,y:13},
    {x:-1597.5,z:-502.5,rx:133.5,rz:205.5,y:15},
    {x:-1462.5,z:577.5,rx:184.5,rz:130.5,y:15}
  ];
  // Shore setbacks, clockwise from the east. Keep the pier on the
  // north shore and the western fishing posts of Shufeng Bay in water.
  // The inset profiles leave the existing outer roads on dry ground.
  const shores=[
    [.89,.98,.94,.84,.71,.78,.9,.98,.95,.76,.73,.92,.97,.93,.77,.79,.89,.98,1,1,.94,.82,.7,.82],
    [.82,.69,.75,.97,.99,.86,.78,.86,.96,.83,.92,.99,1,1,.92,.79,.86,.94,.98,.96,.77,.71,.91,.96],
    [.96,.87,.67,.69,.87,.99,.98,.95,.82,.89,.99,1,1,.97,.95,.72,.82,.99,.95,.81,.72,.84,.93,.97],
    [.83,.92,.94,.81,.76,.89,.99,.95,.85,.71,.69,.89,1,1,.95,.83,.93,.98,.91,.74,.66,.78,.87,.81],
    [.98,1,.91,.81,.97,.9,.82,.92,.98,.95,.83,.98,1,.95,.92,.81,.7,.81,.95,.98,.87,.74,.79,.94]
  ];
  lakes.forEach((l,i)=>{
    const values=shores[i],n=values.length;
    l.edge=a=>{
      const f=(a/(2*PI)+1)*n,k=f|0,t=f-k;
      return values[k%n]+(values[(k+1)%n]-values[k%n])*t;
    };
    l.outline=Array.from({length:96},(_,j)=>{
      const a=j*PI/48,r=l.edge(a);
      return [l.x+cos(a)*l.rx*r,l.z+sin(a)*l.rz*r];
    });
  });
  function radius(l,x,z){
    const u=(x-l.x)/l.rx,v=(z-l.z)/l.rz;
    return hypot(u,v)/l.edge(Math.atan2(v,u));
  }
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
    h+=max(0,h-24)*(250-202)/178;
    // A gentle crown lift ends inside the ring. Keep the foot of the hill,
    // temple terraces, water and all entry roads at their surveyed levels.
    if(abs(x+48)<610&&abs(z)<610){
      const d=hypot(x+48,z);
      h+=(peak-250)*smooth((610-d)/565);
      if(d<30)h+=(peak-h)*smooth((30-d)/9);
    }
    return h;
  }
  // Southeast profile from the uncropped Terrarium tiles. Start at
  // q=480, every 40 game metres. Relative corrections keep the transverse
  // ridges of the baked grid, and taper away before the summit structures.
  const shoulder=[-8,-9,-12,-15,-19,-22,-26,-29,-31,-33,-35,-35,-33,-28,-25,-20,-14.5,-7.25,0];
  function southFace(u,q,h){
    if(q<=346||q>=1200)return h;
    const width=min(475,140+(1200-q)*.68);
    if(abs(u)>=width)return h;
    const i=max(0,(q-480)/40),k=i|0;
    const delta=shoulder[k]+(shoulder[k+1]-shoulder[k])*(i-k);
    // The legacy flat temple pad ended in a steep ridge. Join the
    // rear terrace to the woodland over its entire 134 m transition.
    const blend=smooth((480-q)/115);
    const line=53+(q-346)*.09;
    const adjusted=h+delta+(line-h-delta)*blend;
    return h+(adjusted-h)*smooth((width-abs(u))/(width*.8))*smooth((q-346)/35);
  }
  // 望江西路 runs west to east, south of the zoo, lake and forest.
  // Ease the difference in height along the street, not across the lanes.
  const {zooPoint:zoo,primate,savanna}=Foothills,roadZ=zoo(-570,659)[1];
  const boulevard=[[-1859,1340,16],[-1510,1290,16],[-1310,roadZ,16],
    [-1000,roadZ,37],[-941,roadZ,37],[-855,roadZ,37],[-786,roadZ,37],[-480,roadZ,16],
    [-308,roadZ,16],[-140,roadZ,16],[215,roadZ,20],[350,roadZ,20],[east-1,roadZ,20]];
  function streetGrade(x,z,h){
    if(z<roadZ-68||z>1408)return h;
    for(let i=1;i<boulevard.length;i++){
      const [u,v,b]=boulevard[i];
      if(x>u&&i<boulevard.length-1)continue;
      const [p,q,a]=boulevard[i-1],t=clamp((x-p)/(u-p));
      const d=abs(z-q-(v-q)*t);
      return h+(a+(b-a)*smooth(t)-h)*smooth((68-d)/46);
    }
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
    // Grade the lookout on the far side of the street. The oval shelf
    // blends back down before either road, leaving a level viewing area.
    if(z>1140&&z<1256&&x>590&&x<720){
      const d=hypot(x-lookout[0],z-lookout[1]);
      if(d<49)h+=(31-h)*smooth((49-d)/46);
    }
    if(abs(x+252)<47&&abs(z-213)<47){
      const d=hypot(x+252,z-213);
      const rise=max(0,d-4)*.37;
      h=min(205+rise,max(205-rise,h));
    }
    if(wet(x,z))return W.grade(x-wx,z-wz,h);
    if(x> -400&&x<940&&z> -110&&z<1300){
      const [u,q]=campus(x,z);
      h=southFace(u,q,h);
      if(court(x,z))h=KaifuPark.grade(u,q,h);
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
    h=streetGrade(x,z,h);
    const l=basin(x,z,1.25);
    if(l){
      const r=radius(l,x,z);
      h+=(l.y+1-2.2*smooth((1.095-r)/.19)-h)*smooth((1.25-r)/.14);
    }
    return h;
  }
  // Legacy parking is stored in map metres. Keep the local offset at
  // fixed-size landmarks and let the driving code validate the new footprint.
  function relocateBike({x,z,yaw,layout}){
    if(![x,z,yaw].every(Number.isFinite))return null;
    if(layout===2){
      if(x> -933&&x< -787&&z>766&&z<900)[x,z]=zoo(x+285,z-298);
      return {x,z,yaw};
    }
    if(x>107&&x<186&&z< -785)z-=416;
    else if(x> -648&&x< -502&&z>468&&z<602)[x,z]=zoo(x,z);
    else if(x< -840&&z>=-172&&z<=110){x-=590;z-=54}
    else if(abs(x-390)<130&&abs(z-710)<126){x+=185;z+=345}
    else if(hypot(x+48,z)>35){x*=1.5;z*=1.5}
    return {x,z,yaw};
  }
  function expand(base){
    const tower={...base.tower,base:peak,top:peak+18,perch:peak+96,
      station:{x:base.tower.x-13.5,z:base.tower.z,halfX:5.5,halfZ:12},
      stairY:a=>base.tower.stairY(a)+peak-base.peak};
    const nearTower=(x,z)=>abs(x+62)<8&&abs(z+9)<8&&hypot(x+62,z+9)<7.62;
    const board=(x,z)=>Foothills.board(x,z)||base.summitDeck(x,z)||pierAt(x,z)||wet(x,z)&&W.board(x-wx,z-wz)||court(x,z)&&KaifuPark.deck(...campus(x,z));
    function floor(x,z){
      if(Foothills.board(x,z))return z< -800?24.05:98.01;
      if(nearTower(x,z))return base.floor(x,z)+peak-base.peak;
      if(wet(x,z))return W.floor(x-wx,z-wz)??ground(x,z);
      if(pierAt(x,z))return 16.04;
      return pathFloor(x,z);
    }
    function walkable(x,z){
      if(!(x>westEdge&&x<east&&z>north&&z<limit))return false;
      if(Foothills.blocked(x,z))return false;
      const b=tower.station;
      if(abs(x-b.x)<b.halfX+.3&&abs(z-b.z)<b.halfZ+.3)return false;
      if(nearTower(x,z))return base.walkable(x,z);
      if(wet(x,z)&&W.blocked(x-wx,z-wz)||court(x,z)&&KaifuPark.blocked(...campus(x,z)))return false;
      return pierAt(x,z)||!basin(x,z,1.012);
    }
    const pts=[
      [426,-733.5],[457.5,-382.5],[1096.5,12],[1087.5,-544.5],[145,-957],[-38.56,1.03],[96,742.5],[-593,966],
      [-619.5,-102],[-84,-702],[-252,213],[-50,-6.5],[-859.5,-253.5],[-295.5,-397.5],[-550.5,-862.5],[-307.5,832.5],
      [-741,165],[-966,57],[-1156.5,-117],[-822,492],
      lookout,axis(0,-20),
      [145,-1248],[-308,roadZ-18],[-1770,-162],...W.stations.map(a=>[a.x+wx,a.z+wz]),
      [145,-1528],[-818,-360],[1009.5,427.5],[-975,-434],[-1200,-477],[-1737,-510],[-1260,621],
      zoo(-570,596),[634.5,-87],[-1057.5,807],[262.5,-180],[1360,357],zoo(-554,534),savanna(-604,543),primate(-537,507)
    ];
    const names=['半边街','龙王桥','蜀峰湾南岸','丰碑园外','枫林路','西扩北塘','西扩南塘','合肥野生动物园','东麓林道','西南山口','登山石阶','湾畔观景台','百鸟园','长颈鹿园','松鼠猴园'];
    const stations=pts.map(([x,z],i)=>{
      const t=base.stations[i],name=t?.name||names[i-29];
      const yaw=i===20?Math.atan2(-48-x,z):i===21?K.gate.yaw+angle:i===7?PI:t?.yaw??Math.atan2(-48-x,z);
      return {...t,x,z,name,yaw,pitch:i===20?.045:i===21?.22:i===11?.45:i===5?-.13:.045,offset:[0,i%2?-21:38],
        day:t?.day||name+'附近放慢脚步，留意林缘与水岸的鸟群。',night:t?.night||'沿路入山，半山云径和西峰云台附近可以听到鸮鸣。'};
    });
    for(const [i,yaw,pitch,day,night] of [
      [1,.075,.07,'沿木栏看玄武岩石流，留意岩缝上方的灰翅鸫。','沿护栏旁的小径上行，经过石阶到半山。'],
      [29,PI,.09,'穿过街口牌楼，左边是园林，右边是沿街铺面。沿石板路往南到北门。','沿灯笼和水渠往南走，到达北门。'],
      [2,PI/2,-.03,'面朝蜀峰湾，沿湖岸寻找游禽。','向东看湖对岸的灯光。'],
      [40,-.24,-.045,'沿南岸向北看湖面，西边是大蜀山。','沿湖岸向西回到玉兰大道。'],
      [30,1.92,-.04,'西坡龙王桥，沿林道往西到丰碑园外。','沿西侧林径接西峰云台。'],
      [32,-1.3,.12,'沿西坡林道可到龙王桥和枫林路。','沿路向东走进山林。'],
      [36,0,.13,'穿过石门，左往长颈鹿园，右往百鸟园和松鼠猴园。出园沿望江西路向东可到南门和开福寺。','出园沿望江西路向东，经过南门可到开福寺。'],
      [41,0,.12,'网棚下可拍翠鸟，沿东侧步道可到松鼠猴园。','水岸有夜鹭，放慢脚步。'],
      [43,PI/2,.045,'站在木栏前，对准两座高台间的绳索，等松鼠猴经过。','松鼠猴已经歇息，沿西侧网棚去百鸟园听夜鹭。'],
      [42,-.36,.09,'在木栏外观察长颈鹿，向东接百鸟园。','向东经过百鸟园，沿步道回到石门。']
    ])Object.assign(stations[i],{yaw,pitch,day,night});
    stations[24].day='向东进山，沿西坡樟树林走到龙王桥。想绕远可先走北塘、丰碑园。';
    stations[12].day='向北到龙王桥，向东沿林间小径，在半山接北门登山道。';
    stations[36].offset=[-16,44];
    stations[42].offset=[-100,3];
    stations[43].offset=[-84,-38];
    stations[41].offset=[50,-11];
    stations[11].yaw=-2.05;
    stations[11].day='从左侧外梯登上塔廊，向东看蜀峰湾和合肥天际线。';
    stations[20].day='朝山顶发射塔下坡，沿斑马线过玉兰大道，穿过大山门，沿石桥进入开福寺。';
    stations[21].night='沿石桥穿过山门殿，过天王殿后，从左右石阶登上大雄宝殿。';
    stations[21].day='穿过大山门，沿双池间的石桥进寺。过钟鼓楼看天王殿，西侧步道可上山。';
    stations[0].day='沿环山路绕行，想登顶可向西接盘山路。';
    const network=[],roads=[];
    function add(width,...list){
      const points=list.map(p=>typeof p==='number'?pts[p]:p);
      network.push(points);roads.push({width,points});
    }
    // Surveyed junctions stay fixed. The shorter paths turn with the spurs,
    // crossing the long carriage road on their way up to the mast.
    function climb(name,...line){
      // Short doglegs at the uphill ends of flights let the next rise
      // appear through the canopy. Preserve every existing junction.
      const turns=[line[0]];
      for(let j=1;j<line.length;j++){
        const [x,z]=Number.isInteger(line[j-1])?pts[line[j-1]]:line[j-1];
        const [a,b]=Number.isInteger(line[j])?pts[line[j]]:line[j];
        const dx=a-x,dz=b-z,len=hypot(dx,dz);
        if(len>35){
          const n=len>65?3:2;
          for(let i=1;i<n;i++){
            const t=i/n,offset=(j%2?1:-1)*(n===3&&i===2?-.085:.108);
            turns.push([x+dx*t-dz*offset,z+dz*t+dx*offset]);
          }
        }
        turns.push(line[j]);
      }
      add(2.55,...turns);
      Object.assign(roads.at(-1),{kind:'steps',name});
    }
    // Lower forest circuit, long summit ascent, secondary woodland paths.
    add(5,4,[321,-856.5],0,[600,-585],[723,-354],37,[646.5,129],[589.5,294],[411,535.5],6,[-120,780],15,[-531,702],19,[-978,367.5],17,18,[-1083,-379.5],[-882,-651],14,[-211.5,-991.5],4);
    roads.at(-1).kind='ring';
    add(4,0,[256.5,-661.5],9,[-357,-654],[-607.5,-550.5],12,[-808.5,-73.5],16,[-568.5,342],[-310.5,523.5],[-109.5,541.5],[145.5,436.5],[345,279],[423,60],[357,-178.5],1,[324,-463.5],[91.5,-552],13,[-459,-240],8,[-430.5,6],[-286.5,174],[-252,201],10,[-252,225],[-79.5,301.5],[127.5,249],[235.5,67.5],39,[94.5,-292.5],[-100.5,-256.5],[-273,-129],[-298.5,7.5],[-193.5,124.5],[-27,147],[100.5,48],[46.5,-63],[-9,-79.5],[-19,-9],[-31,0],5,[-48,0],11);
    roads.at(-1).kind='summit';
    climb('北坡登山道',4,[122,-925],[89,-898],[69,-853],[35,-813],
      [6,-801],[-21,-765],9,[-113,-632],[-171,-576],[-198,-513],[-258,-474],13,
      [-260,-357],[-208,-344],[-159,-297],[-100.5,-256.5],[-90,-206],
      [-58,-155],[-60,-112],[-35,-74],[-19,-9]);
    climb('东坡登山道',37,[566,-174],[511.5,-289.5],[454.5,-349.5],1,
      [420,-344],[375,-321],[349,-270],[299,-233],39,
      [194,-161],[143,-128],[73.5,-127.5],[24,-89],[-19,-9]);
    add(3,0,[452,-680],[492,-624],[501,-560],[477,-511],[441,-457],[434,-422],1);
    roads.at(-1).name='火山瀑林径';
    climb('南坡登山道',6,[35,695],[-5,623],[-67,598],[-109.5,541.5],
      [-87,487],[-99,419],[-70,365],[-79.5,301.5],[-44,242],[-45,194],[-27,147],
      [-42,102],[-23,69],[-31,0]);
    add(2,18,12,8,16,17);
    add(5,22,[145,-1201],[151,-1156],[167,-1104],[165,-1050],[150,-1004],4);
    roads.at(-1).kind='north';
    add(4,22,[302,-1196],[453,-1170],[811.5,-967.5],[958.5,-742.5],3,[945,-255],2,31,[1300,389],40,[1468,303],[1521,198],[1531.5,-171],[1434,-396],[1441.5,-702],[1261.5,-802.5],[958.5,-742.5]);
    add(3,[945,-255],[952.5,-249],[723,-354]);
    add(4,31,[769.5,496.5],[589.5,294]);
    add(3,31,[687,736.5],[411,535.5]);
    add(4,23,[-307.5,1173],15);
    roads.at(-1).kind='approach';
    add(3,23,[-195,1197],[-48,1065],[202.5,1101],[400.5,1162.5],20);
    add(3,[-48,1065],6);
    add(3,23,[-544.5,1219.5],[-724.5,1162.5],[-754.5,1021.5],[-702,958.5],[-593,965],[-469.5,948],[-412.5,1062],[-450,1162.5],[-544.5,1219.5]);
    add(2,[-593,965],7,[-593,983]);
    add(3,36,zoo(-603,596),zoo(-617,572),[-1020,1030],38,[-978,367.5]);
    add(2.5,[-1020,1030],[-917,984],[-844,1001],[-754.5,1021.5]);
    add(2.7,36,[-820,1188],[-803,1147],[-774,1105],[-754.5,1021.5]);
    roads.at(-1).name='动物园湖滨步道';
    add(4,36,zoo(-570,557));
    roads.at(-1).kind='paving';
    add(3.5,zoo(-570,557),zoo(-587,547),[-898,1147],[-925,1131],[-966,1124],42);
    add(3,42,[-1059,1118],[-1066,1080],[-1020,1030]);
    add(3,zoo(-570,557),zoo(-551,547),41,zoo(-537,520),zoo(-537,497),zoo(-554,485),zoo(-580,485),zoo(-587,510),zoo(-587,547));
    add(2.5,[-898,1147],zoo(-590,531),zoo(-570,524),41);
    add(3,zoo(-537,497),[-817,1064],[-839,1035],[-844,1001],[-837,965],43);
    add(2.7,43,[-858,901],[-898,905],[-929,944],[-917,984]);
    roads.at(-1).name='西南麓林间环线';
    const bridgeWest=[-825,-362.55],bridgeEast=[-811,-357.45];
    add(3.2,33,32,bridgeWest,30,bridgeEast,[-810,-348],12);
    roads.at(-1).name='龙王桥步道';
    // Connect the west slope to the ascent from Banbian Street at the
    // existing bend. Keep the meandering footpath off the road to the peak.
    add(2.2,12,[-779,-280],[-700,-261],[-646,-306],[-556,-293],[-515,-349],[-427,-371],13);
    Object.assign(roads.at(-1),{name:'西坡登山步道',kind:'steps'});
    add(2.4,bridgeEast,[-807,-363],[-607.5,-550.5]);
    add(7,29,22);
    add(2,[145,-1456],[167,-1456],[172,-1415],[170,-1381],[145,-1381]);
    add(2,[170,-1381],[170,-1313],[145,-1313]);
    add(3,[-469.5,948],15);
    const crossing=frontage(0);
    add(3,6,[258,906],axis(-137,166),axis(-137,60),axis(-111,-20),21);
    add(6,21,frontage(0,47),crossing,frontage(0,69),frontage(0,88),axis(0,-72),axis(0,-125),20);
    roads.at(-1).kind='paving';
    add(3,[687,736.5],axis(163,141),axis(154,49),axis(139,-13),axis(102,-20),21);
    // Walking links meet the riding circuit outside the precinct.
    for(const route of KaifuPark.paths)network.push(route.map(([u,q])=>axis(u,q)));
    const westRoad=boulevard.map(([x,z])=>[x,z]);
    const avenue=[[921,-1739],[921,-255],[921,490],[912,611],[886,726],[839,822],
      [784,899],[753,942],[722,977],[689,1010],[665,1032],frontage(60),crossing,frontage(-149),[405,1191],[376,1215],[357,1238],westRoad.find(([x])=>x===350)];
    // Shared nodes keep the drawn crosswalks and both route planners in sync.
    for(const [name,points] of [['玉兰大道',avenue],['望江西路',westRoad],
      ['玉兰大道南段',[westRoad.find(([x])=>x===-140),[-140,1439]]]]){
      roads.push({name,points,width:22,kind:'avenue'});
      network.push(points);
    }
    network.push([[945,-255],avenue[1]]);
    function paved(width,...line){
      add(width,...line);
      roads.at(-1).kind='paving';
      return roads.at(-1);
    }
    paved(6,23,westRoad.find(([x])=>x===pts[23][0])).gate=23;
    const fork=zoo(-570,605),island=zoo(-570,640);
    paved(5,36,fork);
    for(const side of [-1,1]){
      const bend=[];
      for(let j=0;j<7;j++){
        const a=j*PI/12;
        bend.push(zoo(-570+side*13*cos(a),627+13*sin(a)));
      }
      bend[6]=island;
      paved(5.5,fork,zoo(-570+side*9,606),zoo(-570+side*13,610),...bend);
    }
    paved(6,island,westRoad.find(([x])=>x===pts[36][0])).gate=36;
    paved(3,zoo(-570-13,610),zoo(-656,610),zoo(-656,630),westRoad.find(([x])=>x===-941));
    add(2.5,[769.5,496.5],avenue[2]);
    add(4,24,[-1747,-162],[-1691,-191],[-1466,-169],18);
    roads.at(-1).kind='approach';
    for(const line of W.paths)add(2.6,...line.map(([x,z])=>[x+wx,z+wz]));
    add(3,[-1440,-12],17);
    add(3,24,34,[-1696.5,-795],[-1428,-861],33,18);
    add(3,33,[-1083,-379.5]);
    add(3,28,[-1734,376.5],[-1711.5,688.5],[-1504.5,796.5],35,38);
    add(3,35,[-1249.5,390],[-1440,-12]);
    const climbs=roads.filter(r=>r.kind==='steps');
    const bikePaths=network.filter(line=>!climbs.some(r=>r.points===line));
    for(const route of climbs){
      const p=route.points;
      for(const [i,[x,z]] of p.entries()){
        if(!p[i+1])break;
        const st=stations.find(a=>a.x===x&&a.z===z);
        if(!st||![4,6,9,12,13,39].includes(stations.indexOf(st)))continue;
        const [u,v]=p[i+1];
        st.yaw=Math.atan2(u-x,z-v);
        st.pitch=.15;
        st.ascent=route.name;
      }
    }
    stations[4].day='前方走北坡石阶，经北岭松风、半山云径登顶。骑行走环山路。';
    stations[39].day='沿东坡石阶往上，林隙里可以回望蜀峰湾。';
    const grid=new Map();
    for(const {points,width,kind} of roads)for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i],a=u-x,b=v-z,d=a*a+b*b;
      if(!d)continue;
      const edge={x,z,a,b,d,width,stairs:kind==='steps'};
      if(edge.stairs){
        const u=x+a*.5,v=z+b*.5,k=5/Math.sqrt(d);
        edge.high=ground(u-b*k,v+a*k)>ground(u+b*k,v-a*k)?1:-1;
      }
      for(let r=(min(x,u)-12)>>5;r<=((max(x,u)+12)>>5);r++)
        for(let k=(min(z,v)-12)>>5;k<=((max(z,v)+12)>>5);k++){
          const id=r*256+k;if(!grid.has(id))grid.set(id,[]);grid.get(id).push(edge);
        }
    }
    function trail(x,z,margin=false,stepsOnly=false){
      const list=grid.get((x>>5)*256+(z>>5));if(!list)return 100;
      let d=100;
      for(const e of list){
        const a=x-e.x,b=z-e.z,t=clamp((a*e.a+b*e.b)/e.d);
        if(!stepsOnly||e.stairs)d=min(d,hypot(a-t*e.a,b-t*e.b)-(margin?e.width*.5:0));
      }
      return d;
    }
    function roadClearance(list,x,z){
      let gap=10;
      for(const e of list){
        if(e.stairs)continue;
        const a=x-e.x,b=z-e.z,t=clamp((a*e.a+b*e.b)/e.d);
        gap=min(gap,hypot(a-t*e.a,b-t*e.b)-e.width*.5);
      }
      return gap;
    }
    // Cut narrow steps across the hillside. Return to the original profile
    // near junctions and blend both shoulders back into the natural slope.
    function pathFloor(x,z){
      const h=ground(x,z),list=grid.get((x>>5)*256+(z>>5));
      if(!list)return h;
      let edge,dist=81,t;
      for(const e of list){
        if(!e.stairs)continue;
        const a=x-e.x,b=z-e.z,f=clamp((a*e.a+b*e.b)/e.d);
        const offset=(a-e.a*f)**2+(b-e.b*f)**2;
        if(offset<dist){dist=offset;edge=e;t=f}
      }
      if(edge&&t>0&&t<1){
        const e=edge,d=Math.sqrt(dist),length=Math.sqrt(e.d);
        const fade=smooth(roadClearance(list,x,z)/3)*smooth(min(t,1-t)*length/5);
        if(!fade)return h;
        const bed=ground(e.x+t*e.a,e.z+t*e.b);
        // Form a cut bank and a falling outside shoulder, never raise the
        // travel lane. The camera, rocks and foot contacts use this surface.
        const high=(e.a*(z-e.z)-e.b*(x-e.x))*e.high>0;
        const bank=smooth((d-e.width*.5-.22)/3.2)*smooth((9-d)/4);
        const ridge=(high?1.43:-.83)*(1+.26*sin(.34*x-.18*z)+.19*cos(.6*z+.23*x));
        return h+((bed-h)*smooth((4-d)/2.73)+bank*ridge)*fade;
      }
      return h;
    }
    function zone(x,z){
      let k=0,d=Infinity;
      for(let i=0;i<pts.length;i++){const a=(x-pts[i][0])**2+(z-pts[i][1])**2;if(a<d){d=a;k=i}}
      return k;
    }
    // A room can release its compact map before the next render tick.
    // Until the mountain is ready, there are no valid landing sites.
    const anchors={},empty=Object.freeze([]);
    const forest=()=>anchors.deep??empty;
    const spots=(id,stop)=>(stop!=null?anchors[stop]:[0,1,29].includes(id)?anchors.water:[20,22].includes(id)?anchors.rock:id===18?anchors.low:anchors.tree)??empty;
    const big={big:true,relocateBike,peak,westEdge,westBound:()=>westEdge,north,limit,bank:()=>east,carriageGap:(x,z)=>roadClearance(grid.get((x>>5)*256+(z>>5))||empty,x,z),naturalGround:ground,ground:pathFloor,walkable,floor,board,stations,network,bikePaths,roads,trail,road:trail,route:network[1],tower,
      pavilion:{x:-252,z:213},lake:lakes[0],lakes,lakeD,basin,pierAt,yard,zone,spots,anchors,wx,wz,frontage,bearing,axis,campus,temple,local,court,angle,
      perches:()=>anchors.tree??empty,forest,lavaZ,upland:forest,nests:()=>anchors.nests??empty,
      cycleBay(i,side){const {x,z,yaw}=stations[i],d=i===22?2.4:-1;return {x:x+sin(yaw)*d+5.5*side*cos(yaw),z:z-cos(yaw)*d+5.5*side*sin(yaw)}},
      get roadMetres(){return this.route.reduce((n,[x,z],i,p)=>i?n+hypot(x-p[i-1][0],z-p[i-1][1]):0,0)}};
    // Networked rooms retain the server's original compact coordinate system.
    return new Proxy(base,{get(target,key){
      return key in big&&!(typeof LiveRoom!=='undefined'&&LiveRoom.self)?big[key]:target[key];
    }});
  }
  return {expand};
})();
