// A duck boat floats on the rendered water, never the walking surface (which
// can be a deck or a submerged bed). Null is land; zero is a valid lake.
const BioWater=(()=>{
  const {abs,hypot,sin,cos,atan2,PI}=Math;
  const inside=(x,z,b)=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1;
  // Some fishing stakes and rocks are offshore, outside the walking index.
  function moorings(x,z,points,r=.55){
    for(const p of points)if(abs(p[0]-x)<r&&(p[0]-x)**2+(p[2]-z)**2<r*r)return true;
    return false;
  }
  function lowland(x,z,id){
    if(!inside(x,z,Trail.parks[id].bounds)||Trail.board(x,z,id))return null;
    if(id===3){
      if(z>=Trail.lakeWaterEdge-.53&&Trail.lake3D(x,z)>=.971)return null;
      if(moorings(x,z,z<0?Trail.lakePosts:Trail.lake3Posts)||z>0&&moorings(x,z,Trail.lake3Bank,.84))return null;
    }else if(id===2&&z>210){
      if(z<211||Trail.paiDistance(x,z)<1.93)return null;
      for(const [u,v,w,d] of Trail.islets)if(((x-u)/(w+.49))**2+((z-v)/(d+.49))**2<1)return null;
    }else{
      // The central river joins the southern lake. Use its actual bed as
      // well as its bank contour so that the boat cannot climb the dike.
      const pool=id===2&&(Trail.lake2D(x,z)<.97||Trail.pond(x,z)<-.56);
      if(!pool&&(x<Trail.shore(z)+.55||x>Trail.far(z,id)-.55||id===2&&z>=163.5))return null;
      if(Trail.elevation(x,z,id)>Trail.water-.06)return null;
    }
    return Trail.water;
  }
  function surface(x,z){
    switch(cam.place){
      case 8:
        return Beiyan.swimmingWater(x,z)&&!moorings(x,z,Beiyan.birds(0,true))?0:null;
      case 7:
        // A sloping weir is wet but never a navigable stretch of river.
        if(z>8.6&&z<20&&abs(x-Heng.mainFace.x)<Heng.mainFace.width*.5+.4)return null;
        if(!inside(x,z,Heng.bounds)||!Heng.swimmingWater(x,z)||
          moorings(x,z,Heng.birds(0,true))||moorings(x,z,Heng.birds(6,true),.85))return null;
        return Heng.waterAt(x,z);
      case 6:{
        if(abs(x)>1200||z>650||z<Laoshan.worldZ(-1220)||Laoshan.board(x,z))return null;
        const line=Laoshan.waterAt(x,z),floor=Laoshan.floor(x,z);
        // The island DEM encodes the open lake as zero. Use the same OSM
        // outline as the water shader where the DEM cannot give us depth.
        if(floor>line-.11&&!(line===0&&floor===0&&z<144-Laoshan.gap&&Laoshan.radius(x,z)>1.002))return null;
        if(moorings(x,z,Laoshan.spots(6,true)))return null;
        // The two passenger berths at Zhongmiao and the single shared
        // landing at the island must stay clear while the ferry is moored.
        if(z>0&&z<40){
          const large=ChaohuBoat.berth(0,false),fast=ChaohuBoat.berth(0,true);
          if(abs(x-large.x)<11&&abs(z-large.z)<3.6||abs(x-fast.x)<6&&abs(z-fast.z)<2.3)return null;
        }else if(z< -3200&&abs(x)<12){
          const island=ChaohuBoat.berth(1,false,Laoshan.worldZ(91));
          if(abs(x-island.x)<3.6&&abs(z-island.z)<11)return null;
        }
        return line;
      }
      case 4:case 5:{
        const S=Shushan;
        if(S.board(x,z)||S.pierAt(x,z))return null;
        if(!S.big)return S.lakeD(x,z)<.96?-.24:null;
        const lake=S.basin(x,z,.965);
        return lake&&S.floor(x,z)<lake.y-.06?lake.y:null;
      }
      case 0:case 1:case 2:case 3:
        return cam.place===0&&TrailGS.active?null:lowland(x,z,cam.place);
      default:return null;
    }
  }
  function level(x,z){
    if(!Number.isFinite(x+z))return null;
    const y=surface(x,z);
    return y!=null&&ParkRoute.clearOfObstacles(x,z,.37)?y:null;
  }
  // The picker only searches once, on deployment. Prefer a clear approach
  // to an actual swimming bird. Never manufacture a target for the boat.
  function launch(x,z,yaw){
    if(cam.place===0&&TrailGS.active)return null;
    const distance=b=>hypot(b.x-x,b.z-z);
    const birds=group.filter(b=>!b.flight&&b.water&&!b.water.wading&&Wildlife.duck(b.id))
      .sort((a,b)=>distance(a)-distance(b));
    function point(u,v,a){
      const y=level(u,v);
      if(y==null||birds.some(b=>(b.x-u)**2+(b.z-v)**2<25))return null;
      return {x:u,y,z:v,yaw:a};
    }
    for(const b of birds.slice(0,4)){
      const at=atan2(b.x-x,z-b.z);
      for(const da of [0,.64,-.64,1.28,-1.28,2,-2,PI]){
        const a=at+da,s=sin(a),c=cos(a),p=point(b.x-10*s,b.z+10*c,a);
        if(!p||abs(p.y-b.water.line)>.1)continue;
        let d=5;
        for(;d<10;d+=.32)if(level(b.x-d*s,b.z+d*c)!==p.y)break;
        if(d>=10)return p;
      }
    }
    // During flyovers or on a quiet lake, try a launch just off the shore.
    for(const r of [1.6,3.5,6,10,17,28,45]){
      for(let i=0;i<16;i++){
        const a=yaw+(i%2?1:-1)*Math.ceil(i/2)*PI/8,s=sin(a),c=cos(a);
        const p=point(x+r*s,z-r*c,a);
        if(p&&level(p.x+s,p.z-c)===p.y)return p;
      }
    }
    // A visitor high on the mountain can still deploy at a real reservoir.
    // Prefer the closest surveyed open water if the bank is out of sight.
    const id=cam.place;
    let best=null,d=Infinity;
    function tryAt(u,v){
      const gap=hypot(x-u,z-v);
      if(gap>=d)return;
      const p=point(u,v,yaw);
      if(p){best=p;d=gap}
    }
    if(id===4||id===5){
      for(const l of Shushan.lakes||[Shushan.lake])tryAt(l.x,l.z);
    }else if(id>=2){
      const pools=id===8?Beiyan.birds(7,true):id===7?Heng.birds(7,true):
        id===6?Laoshan.spots(7,true):Trail.pools(0,id);
      for(const [u,,v] of pools)tryAt(u,v);
      if(id===8)tryAt(-123,-421);
      if(id===7)tryAt(Heng.lake.x,Heng.lake.z);
      if(id===2||id===3)tryAt(0,id===2?138:142);
    }
    return best;
  }
  return {level,launch};
})();
