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
  function dike(x,z){
    let d=min(abs(x-path(z)),abs(x-far(z,2)-2.45)*1.28,abs(x+20.4),abs(x-21.4),abs(abs(x)-49));
    for(const b of wetlandBridges){
      const end=b===-5?21.4:49;
      d=min(d,abs(b-z)*1.15+max(0,-49-x,x-end));
    }
    return d;
  }
  const pier=(x,z)=>z<.8&&z>=-18&&abs(abs(x)-48)<(z<-12?3.6:1.65);
  const lakeRoad=x=>9.7+.36*sin(x*.37);
  const parkRoad=x=>40+3.8*sin(x*.13);
  const avenue=z=>55+3*sin(z*.15);
  const inland=x=>68+2*sin(x*.11);
  function parkPath(x,z){
    return min(abs(z-lakeRoad(x)),abs(z-parkRoad(x)),abs(z-inland(x)),
      max(0,9.7-z,z-68,abs(abs(x)-avenue(z))),
      max(0,9.7-z,z-68,abs(abs(x)-26)),max(0,20-z,z-68,abs(x)),
      max(0,z-10,abs(abs(x)-48)));
  }
  const station=(name,x,z,yaw,pitch,day,dx,dy)=>({name,x,z,yaw,pitch,day,offset:[dx,dy]});
  const parks={
    get 7(){return Heng.plan},
    2:{title:'牛角大圩',note:'六桥连通东西两岸。金色小路通往稻田、荷塘和芦苇滩。',cz:0,stations:[
      station('水湾入口',0,11.6,.27,-.13,'从近岸的石头开始，沿水面找游动的野鸭。',-79,33),
      station('风车花田',-13.9,-9,.5,.12,'花丛里有昆虫，风车旁的木桩常有鸟停脚。',-67,-37),
      station('稻香村',-38,-51,-.13,.06,'绕过白墙黛瓦的农舍，留意田埂和晾架。',0,53),
      station('北汊观鸟屋',0,-51,-.25,.025,'穿过木桥或进观鸟屋，从木窗看浅滩。',32,-47),
      station('莲塘',36,11,0,-.14,'沿荷塘边缘慢走，找荷叶与泥滩间的涉禽。',52,46),
      station('柳堤水车',21.4,43,-.63,.035,'沿堤向北看水车，留心对岸的系船桩。',72,45),
      station('芦花渡',-17,51,1.37,-.08,'顺着芦苇间的路走到南桥，等水鸟穿过河湾。',-55,46)
    ]},
    3:{title:'金秋湖畔',note:'滨水步道串联东西两座栈桥。沿林间小径向南，可绕行整片秋林。',cz:30,stations:[
      station('湖畔长椅',0,13.9,0,.145,'寻找长椅靠背和斜伸到湖边的细枝。',0,50),
      station('西湾栈桥',-48,-9,.23,-.09,'走到栈桥尽头，留意水面上成对的波纹。',4,-45),
      station('望湖亭',48,8,0,.03,'沿栈桥走入亭中，从廊柱间拍摄湖面。',0,-47),
      station('枫林驿',-54,40,.29,.04,'沿红枫林走向木屋，在低枝上找小鸟。',0,48),
      station('银杏长廊',0,40,Math.PI,.07,'顺着金色林荫道向南，留心枝头的动静。',0,48),
      station('落叶草甸',54,40,-1.57,-.04,'穿过草甸，观察花上的蝴蝶和林缘小鸟。',0,48),
      station('南林曲径',-26,68,1.58,.035,'从林下小径向东，可走回银杏长廊。',-5,47)
    ]}
  };
  const lakeBranches=[[-60,5],[-37,6],[-23,1],[24,3],[37,5],[62,4],
    [-56,28],[-32,34],[-12,43],[9,35],[30,28],[46,44],[59,51],
    [-44,62],[-22,63],[-7,57],[15,71],[34,62],[53,72],[2.9,52],[-32,18],[34,18]]
    .map(([x,z],i)=>[x,1.35+(i%4)*.37,z]);
  const lakePosts=[-62,-39,-28,-17,19,31,39,60].map((x,i)=>[x,.65+.23*(i%3),-3.3-i%2]);
  const marshOuter=[];
  for(const z of [-63,-58,-45,-39,37,42,48,56,62]){
    marshOuter.push([shore(z)-.7,.41,z],[far(z,2)+.25,1.15,z-1.3],[shore(z)+.43,-.17,z+1.4]);
  }
  for(const [x,z] of [[-44,-56],[-33,-48],[-32,-28],[-47,-11],[-35,8],[-45,22],[-32,36],[-24,49],[-9,43],
      [37,-56],[29,-44],[39,-32],[44,16],[30,32],[41,48],[24,56]]){
    marshOuter.push([x,1.17,z],[x+4,.39,z+2]);
  }
  for(let n=0;n<12;n++){
    const a=n*Math.PI/6,d=n%3===0?9.2:10.8;
    marshOuter.push([36+d*cos(a),n%3===0?-.17:n%2?.43:1.26,-7+d*sin(a)/.68]);
  }
  const board=(x,z,p)=>p===3?pier(x,z):p<3&&!(p===0&&TrailGS.active)&&bridgesAt(p).some(b=>abs(b-z)<halfBridge)&&x>shore(z)-1.55&&x<far(z,p)+1.55;
  const walkable=(x,z,p)=>{
    if(p===7)return Heng.walkable(x,z);
    if(p===6)return Laoshan.walkable(x,z);
    if(p>=4)return Shushan.walkable(x,z);
    if(p===3)return (abs(x)<70&&z>-1.7&&z<78)||(pier(x,z)&&abs(abs(x)-48)<(z<-12.3?3.28:1.38)&&z>-17.7);
    if(p===0&&TrailGS.active)return abs(x)<1.48&&z>2.35&&z<14.1;
    if(p===2?abs(x)>55||abs(z)>66||pond(x,z)<.52:abs(x)>17||abs(z)>21)return false;
    if(x>shore(z)-.59&&x<far(z,p)+.59)
      return bridgesAt(p).some(b=>abs(z-b)<halfBridge-.18);
    return true;
  };
  function elevation(x,z,p){
    const d=max(shore(z)-x,x-far(z,p));
    const bank=min(0,max(-1,d-.49))*.55;
    if(p===2)return min(bank,.55*max(-1,min(0,pond(x,z)-.49)));
    return bank+max(0,-x-6,x-14)*.044*(1+sin(z*.34)*.53);
  }
  function floor(x,z,p){
    if(p===7)return Heng.floor(x,z);
    if(p===6)return Laoshan.floor(x,z);
    if(p>=4)return Shushan.floor(x,z);
    if(p===3)return pier(x,z)?.13:0;
    if(p===0&&TrailGS.active)return 0;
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
    [-5.83,-2.56,-3.62,2.5,-1.85],[1.08,-8.75,-.63,1.67,-8.14],
    [-4.89,-12,-2.98,2.19,-11.35],[1.94,-15.6,.21,1.22,-15.33],
    [-9.16,5.41,-7.64,1.94,4.34],[-8,15.5,-5.83,2.75,14.53],
    [-3.09,18.5,-1.35,1.56,17.65],[1.66,13.8,.12,1.21,13.93],
    [14.69,8.7,13.52,1.71,7.73],[14.42,-.08,13.26,2.1,-.68],
    [15.46,-11.77,13.71,1.33,-11.38],[-12,-8.7,-10.24,1.39,-7.55]
  ];
  function perches(place){
    if(place===7)return Heng.spots;
    if(place===6)return Laoshan.perches();
    if(place>=4)return Shushan.perches();
    if(place===3)return [...LakeBench.perches(),...LakeTrees.perches(),...LakePark.bankSpots(),...lakeBranches,...lakePosts];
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
      ...[-31,-21,-9,6,22,25].map((z,i)=>bank(z,.75+.26*(i%3),i%2===0,.2)),...marshOuter
    ];
  }
  function pools(lane,place){
    if(place===3)return [-68,-62,-57,-41,-34,-25,-19,-11,-8,-5,-2,1,4,7,10,13,23,30,36,42,54,59,66].map((x,i)=>
      [x+lane*.65,water+.019,-4.35-lane*2.35-.67*sin(i*2)]);
    if(place===2)return [-64,-60,-56,-48,-44,-39,-34,-32,-29,-26,-21,-18,-14,-10,-7,-2,1,4,7,10,13,19,22,25,30,33,38,43,48,54,59,64].map((z,i)=>
      [shore(z)+(lane?5.85:2.6)+sin(1.74*i)*.52,water+.019,z]);
    return [-16,-12,-8,-2,1,4,7,10,13,19].map((z,i)=>
      [shore(z)+(lane?5.8:2.2)+sin(1.74*i)*.88,water+.019,z]);
  }
  return {parks,dike,pond,pier,lakeRoad,parkRoad,avenue,inland,parkPath,lakeBranches,lakePosts,shore,far,path,water,board,walkable,elevation,floor,limbs,perches,pools,bridges,bridgesAt,halfBridge};
})();
