// Metres in a right-handed coordinate system. North is -Z, east is +X.
// Collision, the terrain mesh and bird anchors share these numbers.
const Trail=(()=>{
  const {sin,cos,abs,min,max,hypot}=Math;
  const bridges=[-5,16], wetlandBridges=[-24,...bridges,28], halfBridge=1.22;
  const bridgesAt=p=>p===2?wetlandBridges:bridges;
  const shore=z=>3.25+sin(z*.28)*.72+sin(z*.56)*.24;
  const far=(z,place)=>shore(z)+(place===2?9:place===0?5:4)+cos(z*.34)*.8;
  const path=z=>-1.35+sin(z*.27-1.15)*1.33+cos(z*.51)*.29;
  const water=-.27;
  const board=(x,z,p)=>p<3&&!(p===0&&TrailGS.active)&&bridgesAt(p).some(b=>abs(b-z)<halfBridge)&&x>shore(z)-1.55&&x<far(z,p)+1.55;
  const walkable=(x,z,p)=>{
    if(p===6)return Laoshan.walkable(x,z);
    if(p>=4)return Shushan.walkable(x,z);
    if(p===3)return abs(x)<14&&z>-1.7&&z<20;
    if(p===0&&TrailGS.active)return abs(x)<1.48&&z>2.35&&z<14.1;
    if(p===2?abs(x)>25||abs(z)>34:abs(x)>17||abs(z)>21)return false;
    if(x>shore(z)-.59&&x<far(z,p)+.59)
      return bridgesAt(p).some(b=>abs(z-b)<halfBridge-.18);
    return true;
  };
  function elevation(x,z,p){
    const d=max(shore(z)-x,x-far(z,p));
    const bank=min(0,max(-1,d-.49))*.55;
    if(p===2)return bank;
    return bank+max(0,-x-6,x-14)*.044*(1+sin(z*.34)*.53);
  }
  function floor(x,z,p){
    if(p===6)return Laoshan.floor(x,z);
    if(p>=4)return Shushan.floor(x,z);
    if(p===3||(p===0&&TrailGS.active))return 0;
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
    if(place===6)return Laoshan.perches();
    if(place>=4)return Shushan.perches();
    if(place===3)return [...LakeBench.perches(),...LakeTrees.perches(),...LakePark.bankSpots()];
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
      ...[-31,-21,-9,6,22,25].map((z,i)=>bank(z,.75+.26*(i%3),i%2===0,.2))
    ];
  }
  function pools(lane,place){
    if(place===3)return [-11,-8,-5,-2,1,4,7,10,13].map((x,i)=>
      [x+lane*.65,water+.019,-4.35-lane*2.35-.67*sin(i*2)]);
    if(place===2)return [-32,-29,-26,-21,-18,-14,-10,-7,-2,1,4,7,10,13,19,22,25,30,33].map((z,i)=>
      [shore(z)+(lane?5.85:2.6)+sin(1.74*i)*.52,water+.019,z]);
    return [-16,-12,-8,-2,1,4,7,10,13,19].map((z,i)=>
      [shore(z)+(lane?5.8:2.2)+sin(1.74*i)*.88,water+.019,z]);
  }
  return {shore,far,path,water,board,walkable,elevation,floor,limbs,perches,pools,bridges,bridgesAt,halfBridge};
})();
