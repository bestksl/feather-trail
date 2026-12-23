// North is -Z. Each landmark has a persistent station index shared by saves,
// the compass, the roost catalogue and the walking and riding graphs.
const Dashu=(()=>{
  const {abs,hypot,cos,sin,min,max,PI}=Math;
  const clamp=t=>max(0,min(1,t));
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const westEdge=-1240,east=1080,north=-1160,limit=960,peak=202;
  const K=Kaifu,W=WestPark,wx=-664,wz=-160;
  const angle=-.58,c=cos(angle),s=sin(angle);
  const temple=([x,z])=>[370+c*(x-K.cx)-s*(z-K.cz),690+s*(x-K.cx)+c*(z-K.cz)];
  const local=(x,z)=>[K.cx+c*(x-370)+s*(z-690),K.cz-s*(x-370)+c*(z-690)];
  const court=(x,z)=>abs(x-390)<130&&abs(z-710)<126;
  const yard=(x,z)=>court(x,z)&&K.yard(...local(x,z));
  const wet=(x,z)=>W.near(x-wx,z-wz);
  const lakes=[
    {x:-395,z:710,rx:84,rz:59,y:15},
    {x:867,z:8,rx:130,rz:235,y:13},
    {x:836,z:-381,rx:102,rz:106,y:13},
    {x:-1065,z:-335,rx:89,rz:137,y:15},
    {x:-975,z:385,rx:123,rz:87,y:15}
  ];
  const radius=(l,x,z)=>hypot((x-l.x)/l.rx,(z-l.z)/l.rz);
  const lakeD=(x,z)=>radius(lakes[0],x,z);
  const pierAt=(x,z)=>abs(x+395)<1.6&&z>=644&&z<=662;
  function basin(x,z,outer=1){
    if(x<650&&x>-800&&z<600)return;
    for(const l of lakes)if(abs(l.x-x)<l.rx*outer&&abs(l.z-z)<l.rz*outer&&radius(l,x,z)<outer)return l;
  }
  // Interpolate the baked elevation grid. Keep the natural shoulder to
  // the north-west, grading only platforms, shorelines and building pads.
  function ground(x,z){
    const u=clamp((x+1280)/2400)*60,v=clamp((z+1000)/2000)*50;
    const i=min(59,u|0),j=min(49,v|0),a=DashuHeight[j],b=DashuHeight[j+1];
    let h=(a[i]+(a[i+1]-a[i])*(u-i))*(1-v+j)+(b[i]+(b[i+1]-b[i])*(u-i))*(v-j);
    if(abs(x+48)<30&&abs(z)<30)h+=(peak-h)*smooth((30-hypot(x+48,z))/9);
    // Flatten plazas after the DEM slope pass so the portals, cycle
    // stands and avatar all sit on the same plane.
    if(z< -200){
      const d=hypot(x-145,z+820);
      const rise=max(0,d-24)*.38;
      h=min(24+rise,max(24-rise,h));
    }
    if(z>200)h=min(h,16+max(0,hypot(x+205,z-819)-24)*.38);
    if(x< -1090&&abs(z+108)<75)h+=(16-h)*smooth((75-hypot(x+1169,z+108))/50);
    h=Foothills.grade(x,z,h);
    // Rock lip at 火山瀑. The outer shelf is walkable, the cut itself
    // stops both bikes and pedestrians. Neither interrupts the signed road.
    if(abs(x-323)<20&&abs(z+256)<24){
      const rim=smooth((323-x)/12+.5)*smooth((x-303)/11);
      h+=9*rim*smooth((16-abs(z+256))/8);
    }
    if(abs(x+168)<18&&abs(z-142)<18){
      const d=hypot(x+168,z-142);
      h+=(166.45-h)*smooth((18-d)/14);
    }
    if(wet(x,z))return W.grade(x-wx,z-wz,h);
    if(court(x,z)){
      const [p,q]=local(x,z);
      if(q>155&&q<333&&abs(p+70)<90){
        const weight=smooth((333-q)/34)*smooth((90-abs(p+70))/24);
        h+=(K.grade(p,q,h,20)-h)*weight;
      }
    }
    const l=basin(x,z,1.25);
    if(l){
      const r=radius(l,x,z);
      h+=(l.y+1-2.2*smooth((1.095-r)/.19)-h)*smooth((1.25-r)/.14);
    }
    return h;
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
      [284,-489],[305,-255],[731,8],[725,-363],[145,-638],[-38.56,1.03],[64,495],[-395,644],
      [-413,-68],[-56,-468],[-168,142],[-50,-6.5],[-573,-169],[-197,-265],[-367,-575],[-205,555],
      [-494,110],[-644,38],[-771,-78],[-548,328],
      ...[K.lookout,K.gate].map(a=>temple([a.x,a.z])),
      [145,-832],[-205,830],[-1180,-108],...W.stations.map(a=>[a.x+wx,a.z+wz]),
      [145,-1112],[-545,-240],[673,285],[-702,-314],[-800,-318],[-1158,-340],[-840,414],
      [-570,596],[423,-58],[-705,538],[175,-120],[955,287],[-554,534],[-604,543]
    ];
    const names=['半边街','龙王桥','蜀峰湾南岸','丰碑园外','枫林路','西扩北塘','西扩南塘','合肥野生动物园','东麓林道','西南山口','登山石阶','湾畔观景台','百鸟园','长颈鹿园'];
    const stations=pts.map(([x,z],i)=>{
      const t=base.stations[i],name=t?.name||names[i-29];
      const yaw=i===20?Math.atan2(-48-x,z):i===21?K.gate.yaw+angle:i===7?PI:t?.yaw??Math.atan2(-48-x,z);
      return {...t,x,z,name,yaw,pitch:i===20?.12:i===11?.53:i===5?-.13:.045,offset:[0,i%2?-21:38],
        day:t?.day||name+'附近放慢脚步，留意林缘与水岸的鸟群。',night:t?.night||'沿路入山，半山云径和西峰云台附近可以听到鸮鸣。'};
    });
    for(const [i,yaw,pitch,day,night] of [
      [29,PI,.09,'穿过街口牌楼，左边是园林，右边是沿街铺面。沿石板路往南到北门。','沿灯笼和水渠往南走，到达北门。'],
      [30,-.3,.04,'西坡龙王桥，沿林道往西到丰碑园外。','沿西侧林径接西峰云台。'],
      [32,-.77,.08,'沿西坡林道可到龙王桥和枫林路。','沿路向东走进山林。'],
      [36,0,.13,'穿过石门，左往长颈鹿园，右往百鸟园。','沿主路回南门或往西南山口。'],
      [41,0,.12,'绕行网棚下的水岸，留意枝头的翠鸟。','水岸有夜鹭，放慢脚步。'],
      [42,-.36,.09,'在木栏外观察长颈鹿，向东接百鸟园。','向东经过百鸟园，沿步道回到石门。']
    ])Object.assign(stations[i],{yaw,pitch,day,night});
    stations[21].day='进山门沿中轴参观殿堂，出西门可接南环山路。';
    stations[0].day='沿环山路绕行，想登顶可向西接盘山路。';
    const network=[],roads=[];
    function add(width,...list){
      const points=list.map(p=>typeof p==='number'?pts[p]:p);
      network.push(points);roads.push({width,points});
    }
    // Lower forest circuit, long summit ascent, secondary woodland paths.
    add(5,4,[214,-571],0,[400,-390],[482,-236],37,[431,86],[393,196],[274,357],6,[-80,520],15,[-354,468],19,[-652,245],17,18,[-722,-253],[-588,-434],14,[-141,-661],4);
    add(4,0,[171,-441],9,[-238,-436],[-405,-367],12,[-539,-49],16,[-379,228],[-207,349],[-73,361],[97,291],[230,186],[282,40],[238,-119],1,[216,-309],[61,-368],13,[-306,-160],8,[-287,4],[-191,116],[-168,134],10,[-168,150],[-53,201],[85,166],[157,45],39,[63,-195],[-67,-171],[-182,-86],[-199,5],[-129,83],[-18,98],[67,32],[31,-42],[-6,-53],[-19,-9],[-31,0],5,[-48,0],11);
    add(2.2,4,9,13,[-67,-171],[-19,-9]);
    add(2,37,[341,-193],[303,-233],1,39,[49,-85],[-19,-9]);
    add(2,6,[-73,361],[-53,201],[-18,98],[-31,0]);
    add(2,18,12,8,16,17);
    add(3,22,[145,-785],4);
    add(4,22,[302,-780],[541,-645],[639,-495],3,[630,-170],2,31,40,[1014,132],[1021,-114],[956,-264],[961,-468],[841,-535],[639,-495]);
    add(3,[630,-170],[635,-166],[482,-236]);
    add(4,31,[513,331],[393,196]);
    add(3,31,[458,491],[274,357]);
    add(4,23,[-205,782],15);
    add(3,23,[-205,853],[-130,798],[-32,710],[135,734],[267,775],20);
    add(3,[-32,710],6);
    add(3,[-205,853],[-363,813],[-483,775],[-503,681],[-468,639],[-395,643],[-313,632],[-275,708],[-300,775],[-363,813]);
    add(2,[-395,643],7,[-395,661]);
    add(3,[-468,639],36,38,[-652,245]);
    add(4,36,[-570,557],[-587,547],42,[-633,545],[-663,515],38);
    add(3,[-570,557],[-551,547],41,[-537,520],[-537,497],[-554,485],[-580,485],[-587,510],[-587,547]);
    add(2.5,42,[-590,531],[-570,524],41);
    add(3.2,33,32,30,12);
    add(2.4,30,[-405,-367]);
    add(7,29,22);
    add(2,[145,-1040],[167,-1040],[172,-999],[170,-965],[145,-965]);
    add(2,[170,-965],[170,-897],[145,-897]);
    add(3,[-313,632],15);
    const kt=(u,v)=>temple(K.local(u,v));
    add(3,6,[178,613],kt(-38,0),kt(-38,51),21,kt(0,60),...K.paths[1].slice(2).map(temple));
    add(3,[458,491],[448,614],[471,702],kt(0,60));
    network.push([kt(-38,0),kt(0,0),kt(28,0)],[kt(0,-30),kt(0,0),21]);
    add(4,24,[-1157,-108],[-1101,-137],[-876,-115],18);
    for(const line of W.paths)add(2.6,...line.map(([x,z])=>[x+wx,z+wz]));
    add(3,[-850,42],17);
    add(3,24,34,[-1131,-530],[-952,-574],33,18);
    add(3,33,[-722,-253]);
    add(3,28,[-1156,251],[-1141,459],[-1003,531],35,38);
    add(3,35,[-833,260],[-850,42]);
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
    const big={big:true,peak,westEdge,westBound:()=>westEdge,north,limit,bank:()=>east,ground,walkable,floor,board,stations,network,roads,trail,road:trail,route:network[1],tower,
      pavilion:{x:-168,z:142},lake:lakes[0],lakes,lakeD,basin,pierAt,yard,zone,spots,anchors,wx,wz,temple,local,court,angle,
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
