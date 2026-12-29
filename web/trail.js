// Metres in a right-handed coordinate system. North is -Z, east is +X.
// Collision, the terrain mesh and bird anchors share these numbers.
const Trail=(()=>{
  const {sin,cos,abs,min,max,hypot}=Math;
  const bridges=[-5,16], wetlandBridges=[-51,-24,...bridges,28,51], halfBridge=1.22;
  const bridgesAt=p=>p===2?wetlandBridges:bridges;
  const shore=z=>3.25+sin(z*.28)*.72+sin(z*.56)*.24;
  const far=(z,place)=>shore(z)+(place===2?9:place===0?5:4)+cos(z*.34)*.8;
  const path=z=>-1.35+sin(z*.27-1.15)*1.33+cos(z*.51)*.29;
  const water=-.27;
  // All dimensions are game metres. The map, walking surface and planting
  // all use these paths; the north shore remains at z=-2.5.
  const pond=(x,z)=>hypot(x-36,(z+7)*.68)-10;
  // ── 牛角大圩 expansion: 横城湖 and the outer polder dikes ──────────────
  // The old six-bridge core keeps its coordinates. South of it the river
  // opens into 横城湖; four new stations and three outer bridges extend the
  // dike network around the lake. Every distance below is in game metres.
  const bounds2={x0:-120,z0:-106,x1:120,z1:261};
  // The two ramps meet a continuous deck at the foot of the Pai River dike.
  const paiWalk=[[-49,208],[-49,225],[-26,238],[2,238],[22,254],[52,254],[68,231],[80,223],[80,208]];
  const paiDistance=(x,z)=>z<208?Infinity:polyDist(x,z,[paiWalk]);
  const islets=[[-69,229,15,6],[-38,242,8,3],[-18,226,14,4],[8,230,9,4],
    [7,255,11,3],[-21,256,10,5],[37,236,12,6],[62,259,8,4],[90,237,14,6],[105,218,9,3]];
  const archAt=z=>z===-24?1.18:z===16?.72:z===51?.94:0;
  function archY(x,z){
    const a=shore(z)-1.55,b=far(z,2)+1.55;
    return archAt(z)*max(0,1-((2*x-a-b)/(b-a))**2);
  }
  const lake2={x:0,z:138,rx:46,rz:26};
  // Recess the banks between the fixed crossings. Sample the very
  // same outline for the path, terrain cut, water mesh and map.
  function contour(l,edge){
    l.edge=edge;
    l.point=(a,k=1)=>[l.x+k*edge(a)*l.rx*cos(a),l.z+k*edge(a)*l.rz*sin(a)];
    l.outline=k=>Array.from({length:128},(_,i)=>l.point(i*Math.PI/64,k));
    return (x,z)=>{
      const u=(x-l.x)/l.rx,v=(z-l.z)/l.rz,d=hypot(u,v);
      return d>1.5?d:d/edge(Math.atan2(v,u));
    };
  }
  const lake2D=contour(lake2,a=>1-cos(a)**2*(.105+.084*sin(3*a+.6)+.055*cos(5*a)));
  const ring2=(x,z)=>abs(lake2D(x,z)-1.1)*36;
  const pier2At=(x,z)=>abs(x)<=1.75&&z>=100.2&&z<=118.4;
  // The promenade crosses the river at z=100; the lakeside ring crosses it
  // at z=110; the northern dike crosses it at z=-98.
  const outerBridges=[-98,100,110];
  const outerPaths2=[
    [[-108,-98],[108,-98]],[[-108,192],[108,192]],
    [[-108,-98],[-108,200]],[[108,-98],[108,200]],
    [[-80,-98],[-80,192]],[[80,-98],[80,192]],
    [[-49,-98],[-49,192]],[[49,-98],[49,192]],
    [[-108,100],[108,100]],
    [[-108,200],[108,200]],[[-49,192],[-49,208]],[[80,192],[80,208]],
    [[0,62],[0,100]],[[0,166],[0,192]],
    [[-108,-24],[-49,-24]],[[49,-24],[108,-24]],
    [[-108,40],[-49,40]],[[49,40],[108,40]]
  ];
  // ── 金秋湖畔 expansion: 镜秋湖, 红枫岗 and the outer autumn avenues ─────
  // z0 reaches into the old lake so the two existing piers stay on the chart.
  const bounds3={x0:-140,z0:-20,x1:140,z1:212};
  const lake3={x:0,z:142,rx:40,rz:23};
  // The water plane overlaps the ground lip slightly. Exclude its full
  // footprint for land birds, even when a raised bank stone spans both.
  const lakeWaterEdge=-2.38,lakeWaterScale=1.006;
  const lake3D=contour(lake3,a=>1-cos(a)**2*(.127-.083*sin(4*a)+.075*sin(2*a+.3)));
  const ring3=(x,z)=>abs(lake3D(x,z)-1.12)*32;
  const pier3At=(x,z)=>abs(x)<=1.75&&z>=115.2&&z<=132.6;
  const redTrail=x=>-102+10*sin((x-104)*.11);
  const outerPaths3=[
    [[-122,104],[122,104]],[[-122,176],[122,176]],[[-122,196],[122,196]],
    [[-122,9.7],[-122,196]],[[122,9.7],[122,196]],
    [[-84,9.7],[-84,196]],[[84,9.7],[84,196]]
  ];
  const segDist=(x,z,ax,az,bx,bz)=>{
    const dx=bx-ax,dz=bz-az,t=min(1,max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return hypot(x-ax-dx*t,z-az-dz*t);
  };
  const polyDist=(x,z,paths)=>{
    let d=Infinity;
    for(const pts of paths)for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],v=segDist(x,z,a[0],a[1],b[0],b[1]);
      if(v<d)d=v;
    }
    return d;
  };
  // Separate returns keep both banks open without inventing ford crossings.
  const creekLoops=[0,1].map(p=>[
    [[path(-19),-19],[-5,-18.6],[-7.6,-14],[-7.1,-7],[-8.7,-1],[-6.7,6],[-6.2,11],[-5.1,16],[path(16),16]],
    [[far(-19,p)+2.45,-19],[13.3,-18],[13.5,-14.3],[12,-8],[12.25,-5],[12.1,2],[11.5,9],[13.3,15],[12,18.5],[far(18.5,p)+2.45,18.5]]
  ]);
  function creekPath(x,z,p){
    const bank=far(z,p)+2.45;
    let d=min(max(-19-z,z-16,abs(x-path(z))),max(-19-z,z-18.5,abs(x-bank)*1.28));
    for(const b of bridges)d=min(d,abs(b-z)*1.2+max(0,path(z)-x,x-bank));
    return d<.8?d:min(d,polyDist(x,z,creekLoops[p]));
  }
  function creekLines(p,samples){
    return [...creekLoops[p],samples(-19,16,z=>[path(z),z]),samples(-19,18.5,z=>[far(z,p)+2.45,z]),
      ...bridges.map(z=>[[path(z),z],[far(z,p)+2.45,z]])];
  }
  function dike(x,z){
    // Old dikes remain exact in the core and continue through the north and
    // south polders; they stop at the outer loop and at the lake promenade.
    const cut=max(0,z-100)+max(0,-98-z);
    let d=min(abs(x-path(z)),abs(x-far(z,2)-2.45)*1.28,abs(x+20.4),abs(x-21.4),abs(abs(x)-49))+cut;
    for(const b of wetlandBridges){
      const end=b===-5?21.4:49;
      d=min(d,abs(b-z)*1.15+max(0,-49-x,x-end));
    }
    return min(d,ring2(x,z),polyDist(x,z,outerPaths2));
  }
  const pier=(x,z)=>z<.8&&z>=-18&&abs(abs(x)-48)<(z<-12?3.6:1.65);
  const lakeRoad=x=>9.7+.36*sin(x*.37);
  const parkRoad=x=>40+3.8*sin(x*.13);
  const avenue=z=>55+3*sin(z*.15);
  const inland=x=>68+2*sin(x*.11);
  function parkPath(x,z){
    return min(max(abs(x)-122,min(abs(z-lakeRoad(x)),abs(z-parkRoad(x)),abs(z-inland(x)))),
      max(0,9.7-z,z-196,abs(abs(x)-avenue(z))),
      max(0,9.7-z,z-104,abs(abs(x)-26)),
      max(0,9.7-z,z-116,abs(x)),
      max(0,167.5-z,z-196,abs(x)),
      max(0,z-10,abs(abs(x)-48)),
      max(0,9.7-z,z-196,abs(abs(x)-122)),
      max(0,abs(x)-122,abs(z-196)),
      max(0,9.7-z,z-196,abs(abs(x)-84)),
      max(0,abs(x)-122,abs(z-104)),
      max(0,abs(x)-122,abs(z-176)),
      ring3(x,z),
      max(0,104-z,z-196,abs(x-redTrail(z))));
  }
  const station=(name,x,z,yaw,pitch,day,dx,dy)=>({name,x,z,yaw,pitch,day,offset:[dx,dy]});
  const groveStops={title:'林荫步道',bounds:{x0:-3,z0:1,x1:3,z1:15},stations:[
    station('步道起点',0,11.6,0,-.027,'向北沿林下小径找鸟。',-94,8),
    station('林间深处',0,3.5,Math.PI,0,'回望两侧的林枝。',94,8),
    station('林荫中段',0,7.5,0,0,'留意步道旁的动静。',-94,8)
  ]};
  function creekStops(id){
    return {title:id?'春樱花径':'林间溪谷',bounds:{x0:-17,z0:-21,x1:17,z1:21},stations:[
      station('步道起点',0,11.6,0,-.027,'沿小路向北看。',-88,10),
      station('北木桥',(shore(-5)+far(-5,id))/2,-5,Math.PI/2,0,'面向东岸。',70,-30),
      station('南木桥',(shore(16)+far(16,id))/2,16,-Math.PI/2,0,'面向西岸。',70,36),
      station('北段林道',path(-16),-16,Math.PI,0,'回望林间小径。',-88,10)
    ]};
  }
  const creek=creekStops(0);
  const parks={
    get 0(){return typeof TrailGS!=='undefined'&&TrailGS.active?groveStops:creek},
    1:creekStops(1),
    get 8(){return Beiyan.plan},
    get 7(){return Heng.plan},
    2:{title:'牛角大圩',note:'沿丙子河穿过九座桥，西看风车花海，东逛果园。越过横城湖南侧的派河大堤，沿芦苇间的木栈道寻找白鹭。',cz:77.5,bounds:bounds2,stations:[
      station('水湾入口',0,11.6,.27,-.13,'从近岸的石头开始，沿水面找游动的野鸭。',-79,33),
      station('风车花田',-13.9,-9,.5,.12,'花丛里有昆虫，风车旁的木桩常有鸟停脚。',-20,-26),
      station('稻香村',-38,-51,-.13,.06,'绕过白墙黛瓦的农舍，留意田埂和晾架。',-18,-24),
      station('北汊观鸟屋',0,-51,-.25,.025,'穿过木桥或进观鸟屋，从木窗看浅滩。',32,-47),
      station('莲塘',36,11,0,-.14,'沿荷塘边缘慢走，找荷叶与泥滩间的涉禽。',52,46),
      station('柳堤水车',21.4,43,-.63,.035,'沿堤向北看水车，留心对岸的系船桩。',72,45),
      station('芦花渡',-17,51,1.37,-.08,'顺着芦苇间的路走到南桥，等水鸟穿过河湾。',-55,46),
      station('横城湖栈桥',0,101.4,Math.PI,-.08,'走上栈桥看鱼群在荷叶下穿行，等翠鸟从湖中木桩俯冲。',-64,38),
      station('四季花海',-80,20,-.72,.18,'站在花海的小径上，留意花间的昆虫和稻茬旁的小鸟。',0,46),
      station('葡萄长廊',80,20,0,.04,'穿过葡萄架往北望，听藤叶间的小鸟和远处的水车。',54,0),
      station('稻浪亭',-80,152,-Math.PI/2,-.02,'在亭边看金色稻浪，留意田埂木桩和芦苇边的水鸟。',-46,42),
      station('丙子河拱桥',-4,-24,1.57,.045,'顺着石栏上桥，看看桥下的河汊。',-80,-43),
      station('栾树大道',-80,-58,Math.PI,.12,'沿花海路向南走，望向金黄色的树冠。',-50,-32),
      station('采摘园',80,52,1.22,.04,'穿过果蔬摊和拱棚，留意葡萄架上的小鸟。',54,20),
      station('派河大堤',-49,200,Math.PI,-.09,'从堤顶俯瞰芦洲，沿坡道走到木栈道。',-54,-28),
      station('芦洲观鸟廊',-11,238,Math.PI,-.12,'透过木窗向南看，白鹭会沿浅滩涉水捕鱼。',-74,12),
      station('湿地水榭',37,254,0,-.06,'在水榭看芦花和倒影，沿东侧栈道返回堤顶。',68,-23)
    ]},
    3:{title:'金秋湖畔',note:'滨水步道串联东西两座栈桥。沿银杏林道向南，红枫岗、芦苇湾和镜秋湖环湖步道绕秋林整整一圈。',cz:104,bounds:bounds3,stations:[
      station('湖畔长椅',0,13.9,0,.145,'寻找长椅靠背和斜伸到湖边的细枝。',0,50),
      station('西湾栈桥',-48,-9,.23,-.09,'走到栈桥尽头，留意水面上成对的波纹。',4,-45),
      station('望湖亭',48,8,0,.03,'沿栈桥走入亭中，从廊柱间拍摄湖面。',0,-47),
      station('枫林驿',-54,40,.29,.04,'沿红枫林走向木屋，在低枝上找小鸟。',0,48),
      station('银杏长廊',0,40,Math.PI,.07,'顺着金色林荫道向南，留心枝头的动静。',0,48),
      station('落叶草甸',54,40,-1.57,-.04,'穿过草甸，观察花上的蝴蝶和林缘小鸟。',0,48),
      station('南林曲径',-26,68,1.58,.035,'从林下小径向东，可走回银杏长廊。',-5,47),
      station('银杏林道',0,92,Math.PI,.04,'顺着第二段银杏林荫道向南，在两排低枝上找小鸟，尽头就是镜秋湖。',0,44),
      station('红枫岗',redTrail(140),140,Math.PI/2,.02,'沿枫林小径向岗上走，在红叶低枝间找鸟，抬头能望见镜秋湖。',30,36),
      station('芦苇湾',44.8*cos(.611),142-25.76*sin(.611),-1.95,-.05,'从芦苇湾望向湖面，等白鹭和翠鸟掠过浅水。',46,40),
      station('荷风栈道',0,126.2,Math.PI,-.05,'沿栈道走到湖心，看鱼群、睡莲和俯冲的翠鸟。',0,46)
    ]}
  };
  // Branch tips and perches for the expanded lakes. New entries are appended
  // after the originals so every existing starting perch stays where it was.
  const lakeBranches=[[-60,5],[-37,6],[-23,1],[24,3],[37,5],[62,4],
    [-56,28],[-32,34],[-12,43],[9,35],[30,28],[46,44],[59,51],
    [-44,62],[-22,63],[-7,57],[15,71],[34,62],[53,72],[2.9,52],[-32,18],[34,18]]
    .map(([x,z],i)=>[x,1.35+(i%4)*.37,z]);
  const lakePosts=[-62,-39,-28,-17,19,31,39,60].map((x,i)=>[x,.65+.23*(i%3),-3.3-i%2]);
  // 金秋湖畔 · 镜秋湖: branch perches on the new groves around the ring.
  const lake3Branches=[
    [4.8,1.75,86.5],[-4.8,2,90.5],[4.8,1.55,96.5],[-5,2.25,99.5],[4.8,1.9,104.5],[-4.8,1.7,84.5],
    [5,2.2,109.8],[-4.8,1.95,109.5],
    [47.4,2.1,132.1],[32.4,1.85,119.8],[49.6,1.95,147],[-32.4,2.15,119.8],[-47.4,2.25,132.1],
    [-47.4,1.8,151.9],[-32.4,2.05,164.2],[-8.8,1.7,170.6],[17.2,2.2,169.3],[38.6,1.9,160.6],
    [-105,1.9,134.5],[-113.4,2.15,138.5],[-104.6,1.75,146],[-112,2.3,151.5],[-106.4,2,157.5],
    [-117,1.8,144],[-101.2,2.2,129.5],[-115.2,1.9,160.8],[-101.6,2.05,168.4],[-109.4,2.25,176.6]
  ];
  // Weathered stakes standing in the lake for kingfishers and cormorants.
  const lake3Posts=[
    [8,1.45,131.5],[-9,1.25,131],[14,1.1,137.5],[-15,1.5,139],[22,1.2,128.5],[-22,1.3,130],
    [30,1.15,141],[-30,1.4,143],[4,1.35,145],[-5,1.2,150],[16,1.3,152],[-18,1.15,156],
    [24,1.1,158],[-24,1.25,157.5],[0,1.25,160],[32,1.3,151]
  ];
  // Low shoreline stones of 镜秋湖 (h is the top of the stone above the bank).
  const lake3Bank=[
    [13.4,.42,120.8],[-13.4,.36,120.8],[25.2,.44,124.7],[-25.2,.38,124.7],
    [32.1,.34,129.1],[-32.1,.46,129.1],[37.9,.4,136.2],[-37.9,.36,136.2],
    [39.2,.44,142],[-39.2,.34,142],[35.5,.38,151.5],[-35.5,.42,151.5],
    [22.5,.36,160.5],[-22.5,.44,160.5],[7.1,.32,164.2],[-7.1,.38,164.2]
  ];
  // 牛角大圩 · 横城湖: field stakes, bank rocks and mudflat stones. Heights
  // follow the same 0..0.65 / >0.65 / <0 bands as the old marsh perches.
  const marsh2=[
    // Shore rocks around 横城湖 (D≈0.98), including a close group by the pier.
    ...[[-70,.44],[-55,.36],[-38,.5],[-20,.4],[-5,.34],[-110,.38],[-125,.5],[-142,.42],[-158,.36],[-174,.46],
      [44,.42],[52,.48],[125,.38],[142,.46],[160,.36],[20,.42]]
      .map(([deg,h])=>{const [x,z]=lake2.point(deg*Math.PI/180,.98);return [x,h,z]}),
    // Mudflat stones just above the water line at D≈0.86 (h<0).
    ...[-40,-65,-115,-140,40,65,115,140,0,180,25,205].map(a=>
      [46*.86*cos(a*Math.PI/180),-.15-(a>0?.02:0),138+26*.86*sin(a*Math.PI/180)]),
    // Mooring posts standing in the lake (h>.65).
    ...[[20,.95],[50,1.25],[100,1.1],[130,1.4],[160,1.05],[200,1.3],[230,1.15],[260,1.35],[300,1],[330,1.2]]
      .map(([a,h])=>[46*.72*cos(a*Math.PI/180),h,138+26*.72*sin(a*Math.PI/180)]),
    [8.57,1.5,119.93],
    // 四季花海 field rocks and stakes.
    [-74.6,.42,17],[-86,.36,22.6],[-77,.52,28.2],[-86.6,.5,15],[-73.8,.34,22],[-82.4,.48,12.6],
    [-75.8,1.08,25],[-85.2,.94,17.8],[-72.6,1.28,14.2],[-83.6,1.18,30.4],
    // 葡萄长廊 and the orchard edge.
    [74.6,.44,16.8],[86.4,.38,21.8],[75.2,.5,28.4],[85.4,.42,27],[86,.34,12.4],[74.2,.46,23.2],
    [75.2,1.06,24.6],[85.8,1.2,15.8],[88.4,1.3,27.6],[72.6,.92,20.4],
    // 稻浪亭 and the rice paddies.
    [-74.8,.44,147],[-85.4,.36,155.2],[-76.2,.5,158],[-82.6,.42,144.6],[-74.4,.38,154.6],[-86.8,.46,160.4],
    [-75.4,1.08,155.5],[-86.2,1.22,146.5],[-72.9,.9,150.2],[-84.8,1.32,162.8],
    // East rice paddies, west lake shore and the north polder.
    [74.8,.42,126],[85.2,.46,132.4],[76,.36,135.8],[84.2,1.05,124.6],[73.6,1.2,133.2],[87,1.28,138.4],
    [75.2,.4,162.4],[86,.46,168.8],[78.2,.36,172.4],[84,1.1,160.6],[75.4,1.3,170.2],
    [-86.2,.42,108.4],[-74.4,.5,105.8],[-88.6,1.1,111.8],[-72.8,.96,110.2],
    [-40,.42,-72.6],[-22,.36,-69.4],[24,.46,-72.2],[40,.4,-69.8],
    [-34,1.1,-70.2],[30,1.2,-69.6],[18,.95,-78.6],[-52,1.3,-74.4],
    // Append new sightings after the existing perches to preserve indices.
    [-85,.39,-48],[-75,.33,-52],[-86,.47,-58],[-74,.52,-64],[-85,.38,-68],[-73,.46,-44],
    [75,.46,46],[83,.47,56],[74,.42,61],[76,.37,65],[97,.42,42],[89,.32,44],
    [-58,.41,208],[-46,.32,209],[-43,.39,209],[-56,-.15,215],[-42,-.17,217],[-55,1.31,221],
    [-19,-.15,243],[-3,-.16,251],[-7,1.18,232],[-23,1.07,248],[-25,-.17,230],[-18,1.33,235],
    [29,-.16,245],[49,1.14,248],[40,-.15,241],[34,1.24,260],[28,1.03,259],[49,-.17,262]
  ].map(([x,h,z])=>[x,h,z]);
  const marshOuter=[];
  for(const z of [-63,-58,-45,-39,37,42,48,56,62]){
    marshOuter.push([shore(z)-.7,.41,z],[far(z,2)+.25,1.15,z-1.3],[shore(z)+.43,-.17,z+1.4]);
  }
  for(const [x,z] of [[-44,-56],[-33,-48],[-32,-28],[-47,-11],[-35,8],[-45,22],[-32,36],[-26,47],[-9,43],
      [37,-56],[29,-44],[39,-32],[42,10.5],[30,32],[41,48],[24,56]]){
    marshOuter.push([x,1.17,z],[x+4,.39,z+2]);
  }
  for(let n=0;n<12;n++){
    const a=n*Math.PI/6,d=n%3===0?9.2:10.8;
    marshOuter.push([36+d*cos(a),n%3===0?-.17:n%2?.43:1.26,-7+d*sin(a)/.68]);
  }
  const board=(x,z,p)=>{
    if(p===8)return Beiyan.board(x,z);
    if(p===3)return pier(x,z)||pier3At(x,z);
    if(p===2)return pier2At(x,z)||paiDistance(x,z)<=1.5||
      (x>shore(z)-1.55&&x<far(z,2)+1.55&&(bridgesAt(2).some(b=>abs(b-z)<halfBridge)||outerBridges.some(b=>abs(b-z)<halfBridge)));
    if(p<3&&!(p===0&&TrailGS.active))return bridgesAt(p).some(b=>abs(b-z)<halfBridge)&&x>shore(z)-1.55&&x<far(z,p)+1.55;
    return false;
  };
  const walkable=(x,z,p,r)=>{
    if(p===8)return Beiyan.walkable(x,z,r);
    if(p===7)return Heng.walkable(x,z);
    if(p===6)return Laoshan.walkable(x,z);
    if(p>=4)return Shushan.walkable(x,z,r);
    if(p===3)return pier(x,z)||pier3At(x,z)||(x>bounds3.x0&&x<bounds3.x1&&z>-1.7&&z<bounds3.z1&&lake3D(x,z)>=1.005);
    if(p===0&&TrailGS.active)return abs(x)<1.48&&z>2.35&&z<14.1;
    if(p===2){
      if(abs(x)<=55&&abs(z)<=66){
        if(pond(x,z)<.52)return false;
        if(x>shore(z)-.59&&x<far(z,2)+.59)return bridgesAt(2).some(b=>abs(z-b)<halfBridge-.18);
        return true;
      }
      if(x<=bounds2.x0||x>=bounds2.x1||z<=bounds2.z0||z>=bounds2.z1)return false;
      if(z>210)return paiDistance(x,z)<=1.2;
      if(z>53&&z<71){
        const row=min(abs(x-88),abs(x-97));
        if(row>.68&&row<3.49)return false;
      }
      if(pier2At(x,z))return true;
      if(lake2D(x,z)<1.005)return false;
      if(z<163.5&&x>shore(z)-.59&&x<far(z,2)+.59)
        return outerBridges.some(b=>abs(z-b)<halfBridge-.18);
      return true;
    }
    if(abs(x)>17||abs(z)>21)return false;
    if(x>shore(z)-.59&&x<far(z,p)+.59)
      return bridgesAt(p).some(b=>abs(z-b)<halfBridge-.18);
    return true;
  };
  function elevation(x,z,p){
    const d=max(shore(z)-x,x-far(z,p));
    const bank=min(0,max(-1,d-.49))*.55;
    if(p===2){
      if(z>=192){
        if(z>210)return -min(.87,(z-210)*.57);
        const rise=min(1,max(0,(8-abs(z-200))/6));
        return 1.65*rise*rise*(3-2*rise);
      }
      const old=min(bank,.55*max(-1,min(0,pond(x,z)-.49)));
      const t=min(1,max(0,(1-lake2D(x,z))/.3));
      let y=old-.95*t*t*(3-2*t);
      if(z>160)y*=max(0,min(1,(163.6-z)/3.6));
      return y;
    }
    return bank+max(0,-x-6,x-14)*.044*(1+sin(z*.34)*.53);
  }
  function floor(x,z,p){
    if(p===8)return Beiyan.floor(x,z);
    if(p===7)return Heng.floor(x,z);
    if(p===6)return Laoshan.floor(x,z);
    if(p>=4)return Shushan.floor(x,z);
    if(p===3)return (pier(x,z)||pier3At(x,z))?.13:0;
    if(p===0&&TrailGS.active)return 0;
    if(p===2){
      if(pier2At(x,z))return .13;
      if(paiDistance(x,z)<=1.5)return .18*min(1,max(0,z-208));
      if(z>-26&&z<53)for(const b of wetlandBridges)if(archAt(b)&&abs(z-b)<halfBridge)return archY(x,b);
    }
    if(p===3&&(pier(x,z)||pier3At(x,z)))return .13;
    if(board(x,z,p)){
      const ramp=min(x-shore(z)+1.55,far(z,p)+1.55-x);
      if(ramp>.06)return .115*min(1,ramp*1.6);
    }
    return elevation(x,z,p);
  }
  // [trunk X,Z, perch X,height,Z]. Branch tips stay in world space while walking.
  const limbs=[
    [2.52,4.82,.62,1.61,5.46],[-4.16,2.98,-.96,2.11,3.86],
    [1.54,.74,.94,1.46,-.51],[-4.84,9.2,-3.03,1.88,8.12],
    [-5.83,-2.56,-3.62,2.5,-1.85],[1.08,-8.75,-.63,2.17,-8.14],
    [-4.89,-12,-2.98,2.19,-11.35],[1.94,-15.6,.21,1.22,-15.33],
    [-9.16,5.41,-7.64,1.94,4.34],[-8,15.5,-5.83,2.75,14.53],
    [-3.69,18.9,-1.35,1.96,17.65],[1.66,13.8,.12,1.21,13.93],
    [14.69,8.7,13.52,1.71,7.73],[14.42,-.08,13.26,2.1,-.68],
    [15.46,-11.77,13.71,1.33,-11.38],[-12,-8.7,-10.24,1.39,-7.55]
  ];
  // Heights alone do not distinguish a field stake from a mooring post.
  // Use the same shoreline as the terrain, including both southern lakes.
  function dryPerch([x,y,z],place){
    if(place===3)return z>lakeWaterEdge&&lake3D(x,z)>lakeWaterScale;
    if(place===2)return z<=210&&y>=0&&pond(x,z)>0&&lake2D(x,z)>1&&
      (z>=163.5||x<shore(z)||x>far(z,2));
    return place===0&&typeof TrailGS!=='undefined'&&TrailGS.active||x<shore(z)||x>far(z,place);
  }
  function perches(place){
    if(place===8)return Beiyan.spots;
    if(place===7)return Heng.spots;
    if(place===6)return Laoshan.perches();
    if(place>=4)return Shushan.perches();
    if(place===3)return [...LakeBench.perches(),...LakeTrees.perches(),...LakePark.bankSpots(),...lakeBranches,...lakePosts,
      ...lake3Branches,...lake3Posts,...lake3Bank];
    if(place===0&&TrailGS.active)return GROVE.perches;
    if(place!==2)return limbs.map(a=>a.slice(2));
    // First two are visible from the entrance. Other sites follow the two
    // banks at predictable offsets: dry rocks, mudflats and old moorings.
    const bank=(z,height,east,offset)=>[(east?far(z,2):shore(z))+(east?-offset:offset),height,z];
    return [
      [1.24,.42,5.34],[3.42,.56,1.28],
      ...[-30,-18,-10,20,31].map((z,i)=>bank(z,.34+.05*i,false,-.57)),
      ...[-28,-14,-2,9,24].map((z,i)=>bank(z,.46-.04*i,true,-.53)),
      ...[-27,-15,-2,12,-19,4,20,31].map((z,i)=>bank(z,-.17,i>=4,.51)),
      ...[-31,-21,-9,6,22,25].map((z,i)=>bank(z,.75+.26*(i%3),i%2===0,.2)),...marshOuter,
      ...marsh2
    ];
  }
  function pools(lane,place){
    if(place===3)return [
      ...[-68,-62,-57,-41,-34,-25,-19,-11,-8,-5,-2,1,4,7,10,13,23,30,36,42,54,59,66].map((x,i)=>
        [x+lane*.65,water+.019,-4.35-lane*2.35-.67*sin(i*2)]),
      ...[[10.1,129.5],[18.4,133.1],[22.6,137.3],[23.6,144.4],[18.4,150.9],[8.2,155],[-15.4,152.6],[-22.6,146.7],
        [-23.6,139.6],[-18.4,133.1],[-8.2,129],[7,135],[14,142],[7,149],[-7,149],[-14,142],[-7,135]]
        .map(([x,z])=>[x+lane*.65,water+.019,z])];
    if(place===2)return [
      ...[-64,-60,-56,-48,-44,-39,-34,-32,-29,-26,-21,-18,-14,-10,-7,-2,1,4,7,10,13,19,22,25,30,33,38,43,48,54,59,64].map((z,i)=>
        [shore(z)+(lane?5.85:2.6)+sin(1.74*i)*.52,water+.019,z]),
      ...[[9.4,123.3],[19.5,127],[25.9,132.7],[27.2,140.7],[21.1,148],[9.4,152.7],[-17.7,150],[-25.9,143.3],
        [-27.2,135.3],[-21.1,128],[-9.4,123.3],[13.6,130.1],[-13.6,130.1],[17.5,142],[-17.5,142],[11.5,147.7],[-11.5,147.7],
          [-40,220],[-34,224],[-25,217],[-16,219],[-5,222],[8,220],
          [-26,244],[-16,251],[-9,253],[-3,255],[27,247],[33,249],[42,248],[47,245]]
        .map(([x,z])=>[x+lane*.65,water+.019,z])];
    return [-16,-12,-8,-2,1,4,7,10,13,19].map((z,i)=>
      [shore(z)+(lane?5.8:2.2)+sin(1.74*i)*.88,water+.019,z]);
  }
  // Only geometry explicitly marked as walkable belongs here. Roofs, cars,
  // shrubs and railings can occlude a bird without becoming a floor.
  function pathIndex(T,paths){
    const buckets=new Map(),point=new T.Vector3(),matrix=new T.Matrix4(),identity=new T.Matrix4();
    const key=(i,j)=>i*1024+j;
    function insert(p,ix){
      // Store contiguous index ranges in 8 m cells, reusing GPU buffers.
      // Long thin ribbons are usually only one or two ranges per bucket.
      for(let i=0;i<ix.length;i+=3){
        const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
        const x=p[a],z=p[a+2],u=p[b],v=p[b+2],s=p[c],t=p[c+2];
        if(abs((u-x)*(t-z)-(v-z)*(s-x))<1e-8)continue;
        const j0=Math.floor(min(x,u,s)/8),j1=Math.floor(max(x,u,s)/8);
        const k0=Math.floor(min(z,v,t)/8),k1=Math.floor(max(z,v,t)/8);
        for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++){
          const id=key(j,k);
          let batch=buckets.get(id);
          if(!batch)buckets.set(id,batch=[]);
          const last=batch[batch.length-1];
          if(last&&last.p===p&&last.end===i)last.end=i+3;
          else batch.push({p,ix,start:i,end:i+3});
        }
      }
    }
    for(const mesh of paths){
      const g=mesh.geometry,attr=g.attributes.position;
      mesh.updateWorldMatrix(true,false);
      if(!mesh.isInstancedMesh&&mesh.matrixWorld.equals(identity)){insert(attr.array,g.index.array);continue}
      for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
        if(mesh.isInstancedMesh){mesh.getMatrixAt(j,matrix);matrix.premultiply(mesh.matrixWorld)}
        else matrix.copy(mesh.matrixWorld);
        const p=new Float64Array(attr.count*3);
        for(let i=0;i<attr.count;i++)point.fromBufferAttribute(attr,i).applyMatrix4(matrix).toArray(p,i*3);
        insert(p,g.index.array);
      }
    }
    return (x,z,h)=>{
      const batch=buckets.get(key(Math.floor(x/8),Math.floor(z/8)));
      if(!batch)return h;
      for(const {p,ix,start,end} of batch)for(let i=start;i<end;i+=3){
        const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
        const u=x-p[a],v=z-p[a+2],bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2];
        const det=bx*cz-bz*cx,r=(u*cz-v*cx)/det;
        if(r< -1e-6||r>1.000001)continue;
        const s=(v*bx-u*bz)/det;
        if(s>=-1e-6&&s+r<=1.000001)h=max(h,p[a+1]*(1-s-r)+r*p[b+1]+s*p[c+1]);
      }
      return h;
    };
  }
  return {creekPath,creekLines,pathIndex,parks,dike,pond,pier,lakeRoad,parkRoad,avenue,inland,parkPath,lakeBranches,lakePosts,lake3Branches,lake3Posts,lake3Bank,
    redTrail,outerPaths2,outerPaths3,outerBridges,shore,far,path,water,board,walkable,elevation,floor,limbs,perches,dryPerch,pools,
    bridges,bridgesAt,halfBridge,paiWalk,paiDistance,islets,archAt,archY,bounds2,bounds3,lake2,lake2D,ring2,pier2At,lake3,lake3D,ring3,pier3At,lakeWaterEdge,lakeWaterScale};
})();
