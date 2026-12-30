// Dashu 5.0 stores 0.75 map units per metre. Keep the survey coordinates
// intact for all geometry and routing, including saved bike positions.
// Stations, roads and lakes come from the 5.0 target; height is the calibrated
// real 30 m elevation grid scaled by the same 0.75.
const Dashu5=(()=>{
  function expand(base){
  const D=Dashu5Data,{abs,hypot,min,max,cos,sin,PI}=Math;
  const clamp=t=>max(0,min(1,t));
  const smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const {westEdge,east,north,limit}=D.bounds;
  const peak=D.peak;
  const H=D.height,COLS=H[0].length,ROWS=H.length;
  const x0=-2460,x1=1420,z0=-1160,z1=900;
  function elevation(x,z){
    const u=clamp((x-x0)/(x1-x0))*(COLS-1),v=clamp((z-z0)/(z1-z0))*(ROWS-1);
    const i=min(COLS-2,u|0),j=min(ROWS-2,v|0),a=u-i,b=v-j;
    const r=H[j],q=H[j+1];
    return r[i]*(1-a)*(1-b)+r[i+1]*a*(1-b)+q[i]*(1-a)*b+q[i+1]*a*b;
  }
  const lookouts=[[-7.21,-10.77,105],[-122.98,48.01,275]].map(([x,z,bearing])=>{
    const a=bearing*PI/180;
    return {x,z,bearing,dx:sin(a),dz:-cos(a),y:elevation(x,z)};
  });
  const stations=D.stations.map((s,i)=>{
    const down=Math.atan2(-38.56-s.x,s.z-1.03);
    return {...s,no:i+1,yaw:i===1?Math.atan2(1,.38):i===5?-.95:i===11?-.1:i===23?Math.PI:down,pitch:i===1?-.21:.045,
      offset:[0,i%2?-21:38],old:s.old||s.name};
  });
  const note={
    '环山路':'环山路的林荫与坡地交错，慢慢走，留意树梢和路肩的鸟。',
    '火山瀑':'沿火山瀑林径看玄武岩坡，岩缝和灌木间常有小鸟落脚。',
    '蜀峰湾':'沿湖岸走，水面、芦苇和树梢都会有鸟；向南接湖畔疏林。',
    '蜀山之巅':'主峰海拔 284 米。向东看蜀峰湾和合肥天际线，向南是电视塔观景层。',
    '北门':'从北门的山门进山，沿林荫路接环山路，向西可以登上主峰。',
    '南门':'沿斑马线过望江西路，向左转，经过岗亭沿山路入园。',
    '西入口':'从西入口进山，先走林荫道，再沿环山路向西坡的观景台。',
    '开福寺山门':'穿过山门进入寺院，回望玉兰大道和远处的主峰。',
    '开福寺观景台':'向西看主峰和电视塔，山下的道路与寺院的屋脊同框。',
    '合肥野生动物园':'动物园的山门广场接着望江西路，沿路向东可到南门和开福寺。',
    '松鼠猴园':'从路口沿石板步道往南走，到木栏边看松鼠猴在绳索间跳跃。',
    '大蜀山电视塔':'塔立在主峰南侧，沿塔外螺旋梯可上环形瞭望台；塔顶环廊外沿能看见整片森林和城市的屋顶。'
  };
  const ascentNames=new Set(['北山口','南坡花谷','西峰云台','大蜀山电视塔','西岭远眺','登山石阶']);
  // Entrance cameras and gate headings follow the actual first segment of
  // the trail network, not the straight line to the summit. North and west
  // approaches bend around the hill; south joins the avenue first.
  // 南门是望江西路边的窄道口，不设牌楼也不向园内退。原门位仍在 4 m
  // 服务路上：5.0 高程栅格此处为 57.5 m，与 southGate.y 一致。
  const southGate={x:-60.6,z:557.5,y:57.5,dir:-1.13};
  const southStop=stations[23],serviceEntry=D.roads.find(r=>r.id===266505015).pts[0];
  const southCrossing=[[southStop.x,southStop.z],serviceEntry];
  const gateYaw={22:-Math.PI/4,23:Math.atan2(serviceEntry[0]-southStop.x,southStop.z-serviceEntry[1]),24:2.6770152447639575,36:0,41:0,42:Foothills5.deerYaw,43:3.07};
  for(const s of stations){
    s.day=note[s.name]||('在'+s.name+'附近慢走，留意林缘和水岸的鸟群。');
    s.night='夜色里沿路慢走，林间有鸮鸣，水边也能听到夜鸟。';
    if(ascentNames.has(s.name))s.ascent=s.name==='登山石阶'?'登山石阶':'登山步道';
  }
  for(const i in gateYaw)stations[i].yaw=gateYaw[i];
  // Frame the stone arch above the ticket lane on wide phone screens.
  stations[36].pitch=.115;
  for(const i of [41,42,43])stations[i].pitch=-.015;
  // Three 5.0 entrances. All dimensions are in the local gate frame: u is
  // lateral metres, d is metres outside the gate (front). Only north has a
  // full forecourt; the south and west entries are the real narrow roadside
  // access lanes with a guard booth, barrier and signs.
  const gateSites=[
    {i:22,x:stations[22].x,z:stations[22].z,yaw:stations[22].yaw,halfW:15.5,d0:4.5,d1:30,spawn:27.5,yardHalfW:20,yard0:-7,yard1:62},
    {i:23,x:southGate.x,z:southGate.z,yaw:southGate.dir,halfW:7.0,d0:3.2,d1:8.4,spawn:11.0,yardHalfW:9.5,yard0:-6,yard1:14},
    {i:24,x:stations[24].x,z:stations[24].z,yaw:stations[24].yaw,halfW:7.0,d0:3.2,d1:8.8,spawn:13.5,yardHalfW:9.5,yard0:-6,yard1:16}
  ];
  const gateFrame=(g,x,z)=>{
    const dx=x-g.x,dz=z-g.z;
    return {u:dx*cos(g.yaw)+dz*sin(g.yaw),d:dx*(-sin(g.yaw))+dz*cos(g.yaw)};
  };
  function entranceYard(x,z){
    for(const g of gateSites){
      const q=gateFrame(g,x,z);
      if(abs(q.u)<g.yardHalfW&&q.d>g.yard0&&q.d<g.yard1)return true;
    }
    return false;
  }
  // After the gate is rebuilt the player arrives on the outside forecourt,
  // looking through the gate instead of spawning behind it.
  function entranceSpawn(i=22){
    const g=gateSites.find(g=>g.i===i);
    if(!g)return null;
    const x=g.x-sin(g.yaw)*g.spawn,z=g.z+cos(g.yaw)*g.spawn;
    return {x,z,yaw:g.yaw,pitch:.035};
  }
  // The generated entrance spur used to cut through the east ticket
  // window. Route only that connector under the arch. Join the fork to
  // the surveyed service road west of it, past the last flower bed.
  const plaza=stations[36],fork=[plaza.x,plaza.z-32.55];
  // Keep the survey intact. Resolve gaps here, before building the map,
  // walk graph, drive graph, planting clearance and road surfaces.
  const corrections=new Map([
    // Take the curve outside the pavilion posts, on the uphill side.
    [870616145,pts=>pts.flatMap(p=>p[0]===-274.04?[[-300,-193],[-290,-196.5],[-283,-196.8],p]:[p])],
    // Keep the east bank walk back from the water at the inside bend.
    [1528058092,pts=>[...pts.slice(0,-1),[1029,7],[1038,6],[1043,7.5],pts.at(-1)]],
    // Two sides of the missing landing between the north climb and ridge.
    [1461778352,pts=>[[-4.49,-267.77],[-19,-271],...pts]],
    // Bare earth between parallel paths in the eastern grove.
    [266277303,pts=>[...pts,[482.71,-165.26]]],
    [266277304,pts=>[...pts,[478.01,-30.7]]],
    [266277306,pts=>[...pts,[486.22,-36.95]]],
    // Go around the narrow northern inlet, keeping both sides on dry land.
    [266277302,pts=>[...pts.slice(0,3),[788,-83],[787,-90],[785,-95]]],
    [266277299,()=>[[785,-95],[780,-95.5],[775,-95],[772.56,-91.91]]],
    // Join the split western lake path and the two forest roads.
    [909023202,pts=>[...pts,[-1383,-682],[-1395.23,-685.15]]],
    [909019201,pts=>[...pts,[-1545.76,-61.6]]],
    [1505608746,pts=>[[-1962.19,-851.99],...pts]]
  ]);
  const rawRoads=D.roads.flatMap(r=>{
    // The obsolete drive lies inside both Kaifu ponds. The temple
    // supplies the actual east-west walk via the head of the causeway.
    if(r.id===437580097)return [];
    // The short apron opposite the arch meets this pedestrian loop.
    if(r.id===1468238747)return {...r,points:r.pts,kind:'paving',name:'北门林下小径'};
    const adjust=corrections.get(r.id);
    if(adjust)return {...r,points:adjust(r.pts)};
    // Use the opening in the north railing of the summit boardwalk.
    if(r.kind==='spur'&&hypot(r.pts[0][0]-stations[5].x,r.pts[0][1]-stations[5].z)<.2)
      return {...r,points:[r.pts[0],[-46,-5],[-48,-10],r.pts.at(-1)]};
    // The original direct line ran straight across the tower stairwell.
    if(r.kind==='spur'&&hypot(r.pts[0][0]-stations[11].x,r.pts[0][1]-stations[11].z)<.2)
      return {...r,points:[r.pts[0],[-63,26],[-65,22],[-71,19],r.pts.at(-1)]};
    const points=r.kind==='spur'&&hypot(r.pts[0][0]-plaza.x,r.pts[0][1]-plaza.z)<.2?
      [r.pts[0],[plaza.x,plaza.z-27],fork,[plaza.x+6,fork[1]],r.pts.at(-1)]:r.pts;
    return points===r.pts?{...r,points}:{...r,points,kind:'paving',name:'动物园门下石径'};
  });
  // The northern leg of the city loop runs under the pedestrian bridge.
  // Interpolate between the surveyed western and eastern road fragments.
  const northRoad=[
    [-2460,-1024],[-2226,-1028],[-1522,-1040],[-1170.62,-1039.52],
    [-815,-1050],[-310,-1059],[193,-1067],[400,-1073],[450,-1079],
    [490,-1087],[705,-1130],[852,-1160]
  ];
  rawRoads.push({name:'长江西路',kind:'avenue',width:22,points:northRoad});
  // Both layers occupy the same plan coordinates. Only the lower street
  // passes between the piers. Bridge walkers enter via the raised paths.
  const underpass=(x,z)=>x>186&&x<200&&z> -1080&&z< -1054;
  const ring0=rawRoads.find(r=>r.kind==='ring');
  // ParkRoute grows its main graph by walking out from node zero; the ring
  // must seed that BFS so the whole connected park joins it.
  const roads=ring0?[ring0,...rawRoads.filter(r=>r!==ring0)]:rawRoads;
  const network=roads.map(r=>r.points);
  const ring=ring0;
  const route=ring?ring.points.slice():network[0];
  const bikePaths=roads.filter(r=>['ring','avenue','service'].includes(r.kind)).map(r=>r.points);
  // Station 24 lies on the eastbound carriageway. Cross to the opposite
  // lane at the service road leading directly through the guard booth.
  // Reuse the avenue surface for the stripes, avoiding a second road deck.
  network.push(southCrossing);
  bikePaths.push(southCrossing);
  // 5.0 entrance roadworks. The old north approach is only 3.2 m wide and
  // starts at the gate; widen it to a proper entry drive and add a broad
  // outside avenue with a drop-off loop. South and west stay on their real
  // 4 m service roads and are not given invented forecourts.
  {
    const n=gateSites.find(g=>g.i===22);
    const ox=-sin(n.yaw),oz=cos(n.yaw),lx=cos(n.yaw),lz=sin(n.yaw);
    const P=(d,u=0)=>[n.x+ox*d+lx*u,n.z+oz*d+lz*u];
    for(const r of roads)if(r.kind==='approach'&&hypot(r.points[0][0]-n.x,r.points[0][1]-n.z)<1.5){
      // The avenue and the uphill service road meet under the arch.
      // Omitting this link makes short rides double back through the ring.
      r.width=6.4;bikePaths.push(r.points);
    }
    const avenue={name:'北门入口大道',kind:'paving',width:8.4,points:[0,10,22,34,46,62].map(d=>P(d))};
    const loop=[];
    for(let k=0;k<20;k++){const a=k/20*2*PI;loop.push(P(52+10.5*cos(a),19*sin(a)));}
    loop.push(loop[0]);
    const ringRoad={name:'北门入口环道',kind:'service',width:5.4,points:loop};
    roads.push(avenue,ringRoad);network.push(avenue.points,ringRoad.points);bikePaths.push(avenue.points,ringRoad.points);
  }
  const lakeData=D.lakes.map(l=>{const o={...l,radial:l.edge,outline:[]};o.edge=a=>edgeOf(o,a);return o});
  for(const l of lakeData){
    l.outline=l.radial.map((r,i)=>[l.x+r*cos(i*PI/48),l.z+r*sin(i*PI/48)]);
    // At a narrow inlet the bank runs almost parallel to a survey ray.
    // A radial margin alone can shrink to a few centimetres across it.
    l.inlets=[];
    for(let i=0;i<l.radial.length;i++){
      const j=(i+1)%l.radial.length;
      if(abs(l.radial[i]-l.radial[j])<8)continue;
      const [x,z]=l.outline[i],[u,v]=l.outline[j],a=u-x,b=v-z;
      l.inlets.push({x,z,a,b,inv:1/(a*a+b*b)});
    }
  }
  // On slender inlets a relative bank width can flood the path even
  // several metres inland. These shores use a short, metre-based toe.
  const trailLakes=new Set([[784,-54],[1036,41],[1080,-72],[-1482,-404],[-1346,-750]].map(
    ([x,z])=>lakeData.find(l=>hypot(l.x-x,l.z-z)<1)));
  const mainLakeStation=stations[2];
  const lake=(lakeData.slice().sort((a,b)=>hypot(a.x-mainLakeStation.x,a.z-mainLakeStation.z)-hypot(b.x-mainLakeStation.x,b.z-mainLakeStation.z))[0])||{x:0,z:0,rx:1,rz:1,radial:Array(96).fill(1),y:0};
  const peachLake=lakeData.find(l=>hypot(l.x-stations[27].x,l.z-stations[27].z)<45);
  function edgeOf(l,a){
    let f=((a/(2*PI))%1+1)%1*96,i=f|0,t=f-i;
    return l.radial[i]*(1-t)+l.radial[(i+1)%96]*t;
  }
  function radius(l,x,z){return hypot(x-l.x,z-l.z)/Math.max(.01,edgeOf(l,Math.atan2(z-l.z,x-l.x)));}
  function basin(x,z,outer=1){
    for(const l of lakeData){
      const r=radius(l,x,z);
      if(r<outer)return l;
    }
  }
  const lakeD=(x,z)=>radius(lake,x,z);
  // Flat pads and local cut banks give every station a clean landing without
  // moving it away from its target coordinate. Lake beds sit below the water.
  // Keep the west passage open between the service hall and the spiral.
  const transmitterHall={x:stations[11].x-24.1,z:stations[11].z-1,halfX:5.5,halfZ:12};
  function ground(x,z){
    let h=elevation(x,z);
    // Provide headroom for the chase camera as well as the rider.
    if(abs(x-193)<42&&abs(z+1067)<19)
      h-=2.32*smooth((42-abs(x-193))/31)*smooth((19-abs(z+1067))/7);
    // Blend the full union of the two decks into the approach. A hard
    // edge on the old oval left the east half of the circular pad in air.
    if(abs(x+45)<22&&abs(z)<19){
      const st=stations[5],d=min(hypot(x-st.x,z-st.z)-6.2,
        (hypot((x+45.5)/7.4,z/10.5)-1)*7.4);
      h+=(peak-h)*smooth((6-d)/4.8);
    }
    for(const l of lakeData){
      if(abs(x-l.x)>140||abs(z-l.z)>140)continue;
      const shore=max(.01,edgeOf(l,Math.atan2(z-l.z,x-l.x)));
      const d=hypot(x-l.x,z-l.z),r=d/shore,edge=d-shore;
      if(trailLakes.has(l)){
        if(r<1)h=l.y-.14-.81*smooth((1-r)*10);
        else if(r<1.5){
          h+=(l.y-.14-h)*smooth(1-edge/2);
        }
      }else if(l===peachLake&&r<1.5){
        // The lakeside path is only 5.6 m from the water. A percentage
        // of the long radius cut into the path on its long side. Measure
        // this bank in metres, with a shallow toe below the waterline.
        if(edge<4){
          const toe=l.y-.21-.74*smooth(-edge/2.6);
          h=toe+(h-toe)*smooth(edge/4);
        }
      }else if(r<1.25){
        // Keep the surveyed waterline at the foot of the bank. The old
        // flat bed extended past the water mesh, leaving a dry trench.
        const toe=l.y-.14-.81*smooth(-edge/1.45);
        h=toe+(h-toe)*smooth(edge/min(3.6,shore*.18));
      }
      // A low strand rises through the edge of the water on the flat,
      // wooded banks. Fade it into the original ground before the paths.
      if(h<l.y+.2&&l.inlets.length&&edge> -8){
        let d2=9;
        for(const e of l.inlets){
          const dx=x-e.x,dz=z-e.z,t=clamp((dx*e.a+dz*e.b)*e.inv);
          d2=min(d2,(dx-e.a*t)**2+(dz-e.b*t)**2);
        }
        // Keep the wet side submerged, including between the survey rays.
        const bank=l.y-.18+.38*smooth((edge+.12)/.48);
        h+=max(0,bank-h)*smooth((9-d2)/7)*smooth((edge+8)/4);
      }
      if(edge>=0&&edge<max(4,shore*.24)){
        const foot=l===peachLake?.21:.14;
        const lip=l.y-foot+(.2+foot)*smooth(edge/min(1.6,shore*.066));
        h+=max(0,lip-h)*smooth((max(4,shore*.24)-edge)/max(2,shore*.1));
      }
    }
    if(court(x,z)){
      const [u,q]=campus(x,z);
      const outside=h;
      h=KaifuPark.grade(u,q,h);
      const lift=smooth((440-q)/88)*smooth((242-abs(u))/104)*smooth((q+42)/32);
      // Both Wangjiang carriageways cross this cut. Blend out before
      // the edge of the temple patch instead of leaving a vertical lip.
      h=outside+(h+templeLift*lift-outside)*smooth((170-abs(u))/14)*smooth((q+90)/7)*smooth((390-q)/14);
      // The level parking slab extends 21 m in front of the gate.
      // Blend back to the DEM only beyond its edges.
      if(q<0&&q> -38&&abs(u)<49)
        h+=(kGate.H-h)*smooth((q+38)/14)*smooth((49-abs(u))/10);
    }
    // 5.0 target DEM already carries the real 0.75x relief; the 4.0 zoo
    // grade forced a fixed 37 m datum and no longer applies after relocation.
    // Restore that flat datum only for the old gate/forecourt/parking oval
    // (world rectangles from the 4.0 layout), but leave the relocated monkey
    // grove on its own 5.0 height. The circle mask blends back into the DEM.
    {
      const rd=(cx,cz,hx,hz)=>hypot(max(0,abs(x-cx)-hx),max(0,abs(z-cz)-hz));
      const dd=min(rd(-506.6,135,80,73),rd(-552.6,222,90,45));
      if(dd<26){
        const mdist=hypot(x+568.6,z-303);
        let leave=smooth((65-mdist)/20)*smooth((z-233)/23);
        // 松鼠猴园站在老停车场台地的南坎下：给入园步道留一条 20 m 的缓坡
        // 走廊（61.0 m 高处的站心到 241 m 处的台面），其余台地仍整平到 75.7 m.
        const d43=hypot(x-stations[43].x,z-stations[43].z);
        const ramp=clamp((stations[43].z-z)/20),corr=smooth((22-d43)/6);
        leave=max(leave,(1-ramp)*corr);
        h+=(75.7-h)*smooth((26-dd)/26)*(1-leave);
      }
    }
    // 南门落回望江西路边的原门位，高程与 5.0 栅格一致（57.5 m）。
    {
      const d=hypot(x-southGate.x,z-southGate.z);
      if(d<12)h+=(southGate.y-h)*smooth((12-d)/5);
    }
    // Make room for the full enclosures, not just their station pins.
    if(x> -760&&x< -426&&z>28&&z<386)
      h=Foothills5.grade(x-zooDx,z-zooDz,h,stations);
    // A single ramp replaces the two intersecting cut banks between the
    // parking apron and the monkey walk. Keep its ends on their own pads.
    if(x> -600&&x< -551&&z>237&&z<267){
      const across=smooth((24-abs(x+575))/9);
      const grade=75.7+(stations[43].H-75.7)*clamp((z-241)/20);
      h+=(grade-h)*across*smooth((z-237)/4)*smooth((267-z)/6);
    }
    // Cut the wet basin below the level rim after grading the aviary.
    {
      const pp=hypot((x-stations[41].x)/17.2,(z-(stations[41].z-26))/15.2);
      if(pp<1.1)h-=min(2.0,max(0,1.1-pp)*7);
    }
    for(const s of stations){
      if(s===stations[43])continue; // its natural height is already 65.77 (H=65.8)
      if(s===stations[20]){
        // The west lookout stands 5.3 m above the temple path. Ease its
        // landward slope out over 15 m, keeping the pond side undisturbed.
        if(abs(x-s.x)<15&&abs(z-s.z)<15){
          const d=hypot(x-s.x,z-s.z),[u,q]=campus(x,z);
          const run=7.2+7.8*smooth((q-40)/4)*smooth((-u-78)/4);
          if(d<run)h+=(s.H-h)*smooth((run-d)/(run-2.6));
        }
        continue;
      }
      if(s===stations[25]){
        // Cover the full visitor cabin, circular paving and their ground mesh vertices.
        if(abs(x-s.x)<20&&abs(z-s.z)<20)h+=(s.H-h)*smooth((20-hypot(x-s.x,z-s.z))/7);
        continue;
      }
      if(abs(x-s.x)>9||abs(z-s.z)>9)continue;
      const d=hypot(x-s.x,z-s.z);
      // Keep the landing on the stair grade. A level seven-metre
      // pad made both ends steeper than the walking limit.
      if(s===stations[39]){if(d<7.2)h+=(s.H-h)*smooth((7.2-d)/7.2);continue;}
      if(d<7.2)h+=(s.H-h)*smooth((7.2-d)/4.6);
    }
    // 4.0 电视塔的塔基在 262 m 山顶；5.0 DEM 在塔心与发射台大厅一带只有
    // 209–212 m。旧版直接用 peak=213 当塔基，大厅和塔脚离地约 2 m。
    // 在塔与发射台大厅下整出一块 211 m 坪台（贴合 5.0 的真实高程），
    // 塔基、楼梯起步与大厅台基都改用这同一基准。
    {
      const tx=stations[11].x-9,tz=stations[11].z-1;
      const b=transmitterHall;
      const rr=(cx,cz,hx,hz)=>{const dx=max(0,abs(x-cx)-hx),dz=max(0,abs(z-cz)-hz);return hypot(dx,dz)};
      const d=min(rr(b.x,b.z,b.halfX+1,b.halfZ+.2),max(0,hypot(x-tx,z-tz)-8.5));
      if(d<6)h+=(211-h)*smooth((6-d)/6);
    }
    if(x> -134&&x<4&&z> -22&&z<59)for(const p of lookouts){
      const d=hypot(x-p.x,z-p.z);
      if(d<11)h+=(p.y-h)*smooth((11-d)/7);
    }
    if(x>172&&x<215&&z> -1096&&z< -1040)for(const [u,v,y] of [[179.6,-1087.7,30.48],[207.59,-1087.91,30.02],[204.38,-1047.78,30.46]]){
      h+=(y-h)*smooth((6-hypot(x-u,z-v))/4);
    }
    return h;
  }
  const naturalGround=ground;
  function deckHeight(x,z){
    return crossingY(x,z)??towerFloor(x,z)??zooBridge?.heightAt(x,z);
  }
  function floor(x,z){return deckHeight(x,z)??ground(x,z)}
  function walkable(x,z,r=.24){
    if(!(x>westEdge&&x<east&&z>north&&z<limit))return false;
    const hall=tower.station;
    if(abs(x-hall.x)<hall.halfX+.1+r&&abs(z-hall.z)<hall.halfZ+.1+r)return false;
    if(fenced(x,z,r)||basin(x,z,1.012))return false;
    if(court(x,z)){
      const [u,q]=campus(x,z);
      // The mapped trail crosses both entrance ponds. Its footprint must
      // not punch holes through the causeway parapets or open the water.
      if(KaifuPark.blocked(u,q)&&(q<49||trail(x,z,true)>-.05))return false;
    }
    if(Foothills5.blocked(x-zooDx,z-zooDz)&&trail(x,z,true)>-.05)return false;
    if(hypot(x-tower.x,z-tower.z)<tower.stairOut+.32){
      if(towerFloor(x,z)!==undefined)return true;
      const r=hypot(x-tower.x,z-tower.z);
      // The stair gate at the east side is the only way into the tower.
      if(r>tower.stairOut){
        const t=towerTurn(x,z);
        return t<tower.landing||t>2*PI-tower.entry;
      }
      return false;
    }
    return true;
  }
  // The source marker for 开福寺山门 falls on the outer 玉兰大道 lane.
  // Set the model threshold (q=0) 45 m uphill from that marker.
  // The playable stop (q=-20) clears parking and both carriageways.
  // Keep the measured source coordinates unchanged.
  const kGate=stations.find(s=>s.name==='开福寺山门');
  const kSummit=stations.find(s=>s.name==='蜀山之巅');
  const kdx=kGate.x-kSummit.x,kdz=kGate.z-kSummit.z,kl=hypot(kdx,kdz);
  const tBx=kdx/kl,tBz=kdz/kl;
  const bearing=Math.atan2(tBx,tBz),tca=cos(bearing),tsa=sin(bearing);
  const setback=25;
  kGate.x-=setback*tBx;kGate.z-=setback*tBz;
  const tox=kGate.x-45*tBx,toz=kGate.z-45*tBz;
  const templeLift=kGate.H-20;
  const campus=(x,z)=>{const rx=x-tox,rz=z-toz;return [rx*tca-rz*tsa,25-(rx*tsa+rz*tca)];};
  const axis=(u,q)=>[tox+u*tca+(25-q)*tsa,toz-u*tsa+(25-q)*tca];
  const frontage=(along,out=58)=>[tox+tca*along+tsa*out,toz-tsa*along+tca*out];
  const court=(x,z)=>{const c=campus(x,z);return abs(c[0])<170&&c[1]>-90&&c[1]<390;};
  const yard=(x,z)=>court(x,z)&&KaifuPark.inside(...campus(x,z));
  const board=(x,z)=>court(x,z)&&KaifuPark.deck(...campus(x,z));
  for(const route of KaifuPark.paths){
    const points=route.map(([u,q])=>axis(u,q));
    network.push(points);bikePaths.push(points);
    // The halls have tiled floors. Only the two outdoor paths need
    // separate ribbons through the gardens and a line on the map.
    if(route===KaifuPark.paths[1]||route===KaifuPark.paths[2]){
      roads.push({name:route===KaifuPark.paths[1]?'开福寺绕池步道':'开福寺西廊步道',
        points,kind:'paving',width:2.4,templeRamp:true});
    }
  }
  // Short walk-in links, kept out of the bike graph. Approach the
  // pavilion between its posts and reach the lookout via the dry bank.
  for(const [i,name,end] of [[10,'蜀峰亭小径',[-286.6,-196.65]],[20,'开福寺观景坡道',axis(-84,55.51)]]){
    const points=[[stations[i].x,stations[i].z],end];
    roads.push({name,points,kind:'paving',width:i===20?3.2:2.3,templeRamp:i===20});
    network.push(points);
  }
  // Paved access to the central walk and the two parking aisles.
  // The existing avenue surface takes precedence across the crossing.
  for(const [u,end,width] of [[0,-68,6],[-30,-40,5.5],[30,-26,5.5]]){
    const points=[axis(u,u<0?-16:u>0?-15:-20),axis(u,end)];
    roads.push({name:'山门前场',kind:'paving',width,points});
    if(!u)network.push(points);
  }
  const pierAt=()=>false;
  const zooStation=stations.find(s=>s.name==='合肥野生动物园');
  const zooDx=zooStation.x+855,zooDz=zooStation.z-1200,zooLift=zooStation.H-37;
  // Give the gate a two-way connection to the south service road. The
  // forecourt is paved already. Skirt the planted island on the west and
  // start the visible connector at the outer edge of the paving.
  const exit=[[plaza.x,plaza.z],[plaza.x,212],[-509.25,220],[-509.25,231],[-514,238],[-516,246],
    [-517,254],[-523.6,265],[-519,276],[-518,283],[-518,289.24]];
  roads.push({name:'动物园南接道',kind:'paving',width:2.65,points:exit.slice(5)});
  network.push(exit);bikePaths.push(exit);
  const westLink=[fork,[plaza.x-8,fork[1]],[plaza.x-28,157],[-554,152],[-578,155],[-595.28,154]];
  roads.push({name:'园内石径',kind:'paving',width:2.55,points:westLink});
  network.push(westLink);
  // Continue from the surveyed monkey stop to the west visitor rail.
  const monkey=stations[43];
  const viewingPath=[[monkey.x,monkey.z],[monkey.x,monkey.z+14],[monkey.x-.4,monkey.z+24],[monkey.x,monkey.z+31]];
  roads.push({name:'松鼠猴园观赏步道',kind:'trail',width:2.4,points:viewingPath});
  network.push(viewingPath);
  const zone=(x,z)=>{
    let k=0,d=Infinity;
    for(let i=0;i<stations.length;i++){const a=(x-stations[i].x)**2+(z-stations[i].z)**2;if(a<d){d=a;k=i}}
    return k;
  };
  const valley=(x,z)=>-1;
  // Summit tower. Reuse the mature stair geometry from the local scene; only
  // translate it and seat it on the 211 m tower pad made in ground().
  const oldTower=base.tower;
  const towerBase=211;
  const tower={...oldTower,x:stations[11].x-9,z:stations[11].z-1,base:towerBase,top:towerBase+18,perch:towerBase+96,
    station:transmitterHall};
  tower.stairY=a=>oldTower.stairY(a)+towerBase-base.peak;
  // 电视塔的螺旋楼梯和塔顶环形瞭望廊（4.0 原版可走）在 5.0 搬家时被
  // walkable 挡掉了。恢复 towerFloor/towerTurn：沿外圈楼梯上塔顶环廊，
  // 从东侧入口可进，其余栏板不可翻越；层高用 5.0 的 towerBase=211 m。
  const towerTurn=(x,z)=>{
    const a=Math.atan2(z-tower.z,x-tower.x)-tower.start;
    return (a%(PI*2)+PI*2)%(PI*2);
  };
  function towerFloor(x,z){
    const dx=x-tower.x,dz=z-tower.z,r=hypot(dx,dz);
    if(r<tower.deckIn||r>tower.stairOut)return undefined;
    if(r<=tower.deckOut)return tower.top;
    const t=towerTurn(x,z);
    if(r<tower.stairIn)return abs(t-tower.turn)<tower.landing?tower.top:undefined;
    if(t<=tower.turn)return tower.stairY(t);
    if(t<tower.turn+tower.landing)return tower.top;
    if(t>PI*2-tower.entry)return tower.base;
    return undefined;
  }
  const pavilion={x:stations[10].x,z:stations[10].z};
  // Little paths that reach a station which the road survey placed a few
  // metres off the nearest track. They are part of the walk graph too.
  function segDist(x,z,ax,az,bx,bz){
    const dx=bx-ax,dz=bz-az,l=dx*dx+dz*dz,t=l?clamp(((x-ax)*dx+(z-az)*dz)/l):0;
    return hypot(x-ax-dx*t,z-az-dz*t);
  }
  // 诺亚方舟观景桥。引桥沿现有 S 形步道，牌面全长按游戏中的实际路线换算。
  // The centreline joins two real trail vertices: road54[11] and service134[33].
  const zooBridge=(()=>{
    const p0=[-786.3,232.66],p1=[-794.17,-104.99],N=60,AM=40;
    const dx=p1[0]-p0[0],dz=p1[1]-p0[1],L=hypot(dx,dz),nx=-dz/L,nz=dx/L;
    const h0=ground(p0[0],p0[1]),h1=ground(p1[0],p1[1]);
    const pts=[],distance=[0];let total=0;
    for(let i=0;i<=N;i++){
      const t=i/N,off=AM*sin(2*PI*t)*sin(PI*t),x=p0[0]+dx*t+nx*off,z=p0[1]+dz*t+nz*off;
      pts.push([x,z]);
      if(i){const [qx,qz]=pts[i-1];total+=hypot(x-qx,z-qz);distance.push(total)}
    }
    // Fig. 9, 我国独塔斜拉桥, https://ptmc.tongji.edu.cn/yyljs/article/pdf/200703002#page=7
    // The 20 + 72 + 40 m structure is only the central section. The deck
    // datum is an elevation, not a clearance over the local terrain.
    const mast=33,level=81.50*D.scale-.04,towerHeight=45*D.scale;
    const first=distance[mast]-92*D.scale,last=distance[mast]+40*D.scale;
    const ys=distance.map(d=>d<first?h0+(level-h0)*sin(PI*.5*d/first):
      d>last?h1+(level-h1)*sin(PI*.5*(total-d)/(total-last)):level);
    const metres=Math.round(total/D.scale);
    function heightAt(x,z){
      if(x<-850||x>-730||z<-125||z>255)return null;
      let best=Infinity,level=null;
      for(let i=1;i<=N;i++){
        const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
        const tt=l?clamp(((x-a[0])*dx+(z-a[1])*dz)/l):0;
        const d=hypot(x-a[0]-dx*tt,z-a[1]-dz*tt);
        if(d<best){best=d;level=ys[i-1]+(ys[i]-ys[i-1])*tt}
      }
      return best<=3.1*.5+.12?level:null;
    }
    return {pts,ys,width:3.1,total,distance,metres,mast,towerHeight,p0,p1,amplitude:AM,heightAt};
  })();
  roads.push({name:'诺亚方舟观景桥',kind:'bridge',raised:true,width:zooBridge.width,points:zooBridge.pts});
  network.push(zooBridge.pts);
  // © OpenStreetMap contributors, 2026-12-26. The northern crossing
  // connects three flights. Heights and the park connector are game grades.
  const crossing=[
    [1004660880,179.6,185.72,-1087.7,30.48,32.86,15],
    [1004660879,201.03,207.59,-1087.91,32.86,30.02,18],
    [1004660876,194.18,204.38,-1047.78,32.86,30.46,20]
  ].map(([id,x,u,z,start,end,count])=>({id,x,u,z,start,end,count}));
  function foot(id,points,width=2.4,kind='trail',raised=false){
    roads.push({id,name:'北麓林廊',kind,width,points,raised});
    network.push(points);
  }
  const hub=[192.57,-1087.79],turn=[193.01,-1047.78];
  for(const f of crossing)foot(f.id,[[f.x,f.z],[f.u,f.z]],2.4,'steps',true);
  foot(1004660874,[[185.72,-1087.7],hub,[201.03,-1087.91]],2.4,'trail',true);
  foot(1004660875,[hub,turn,[194.18,-1047.78]],2.4,'trail',true);
  foot(1004660877,[[179.6,-1087.7],[176.98,-1083.42],[168,-1060],[160,-1014],[168,-975],[171.4,-935.16]]);
  foot(1004660878,[[207.59,-1087.91],[209.92,-1083.64],[213,-1066],[207.81,-1052.21],[204.38,-1047.78]]);
  foot('north-link',[[204.38,-1047.78],[205.95,-1047.78],[205.95,-1044.6],[198,-1023],[201,-981],[190,-957],[171.4,-935.16]]);
  roads.push({name:'东眺台小径',kind:'trail',width:1.9,points:[[-5.04,-5.98],[-7.21,-10.77]]});
  network.push(roads[roads.length-1].points);
  // Game footpaths linking interrupted survey tracks. Include these before
  // building surface, planting, fence openings and walking indices.
  const links=[
    [[-48.5,65.31],[-39,74],[-23.9,91.94]],
    [[-706.96,-80.49],[-691.46,-88.71]],
    [[1036.69,376.48],[1017,373],[986,378],[973.02,381.85]],
    [[708.02,-1143.96],[710.63,-1131.15]],
    [[612.78,-1047.26],[614,-1072],[608,-1089],[600.42,-1109.08]],
    [[-1779.99,-948.03],[-1819.27,-947.25]],
    [[1211.5,-320.06],[1236,-323],[1268.3,-319.46]],
    [[1196.45,-319.93],[1165,-314],[1120,-303],[1094,-292],[1049.86,-283.74]],
    [[591.19,-124.98],[591.46,-117.24]],
    [[685.22,-1000.38],[683.11,-999.33]],
    [[-536.22,84.23],[-524,97],[-516.43,119.54]],
    [[-326.92,533.28],[-326.83,571.56]],
    [[-30.26,637.3],[-35.96,608.68]],
    [[-35.96,608.68],[-35.96,581.18]],
    [[31.88,609.08],[31.88,581.18]],
    [[51.75,639.69],[50,617],[31.88,609.08]],
    [[1006.98,105.77],[1006.02,91.21]],
    [[941.01,118.63],[920.55,105.12]],
    [[1108.93,83.19],[1097.44,97.03]],
    [[1049.86,-283.74],[1042.67,-259.45]],
    [[-1942.07,-759],[-1930,-776],[-1918.65,-797.91]],
    [[-1905.37,-211.74],[-1914.33,-218.65]],
    [[-1868.13,-193.88],[-1883,-199],[-1905.37,-211.74]],
    [[-1748.89,-31.05],[-1739.25,-34.07]],
    [[-1930.46,-954.55],[-1940.24,-927.02]],
    [[-1686.84,176.8],[-1667,179],[-1643.47,190.56]],
    [[-1845.49,131.63],[-1817,144],[-1790.36,147.32]],
    [[-1731.38,42.6],[-1706.81,46.06]],
    [[-1382.36,-284.81],[-1404.52,-301.14]],
    [[-1940.24,-927.02],[-1930.78,-911.54]],
    [[-1997.48,-140.61],[-2012,-169],[-1994,-195],[-1956,-216],[-1919.49,-224.83]],
    [[-1915.39,-290.45],[-1908.07,-310.5]],
    [[-1908.07,-310.5],[-1909.26,-314.58]],
    [[-1901.82,-312.93],[-1903.32,-316.45]],
    [[-583.6,292],[-590.49,283.87]],
    [[-7.21,-10.77],[-3.73,-7.3]]
  ];
  for(const points of links){
    roads.push({name:'林间连通步道',kind:'trail',width:2.35,points});
    network.push(points);
  }
  function crossingY(x,z){
    if(x<178||x>209||z< -1089.2||z> -1046.45)return;
    for(const f of crossing)if(abs(z-f.z)<=1.21&&x>=f.x&&x<=f.u)
      return f.start+(f.end-f.start)*(x-f.x)/(f.u-f.x);
    if(z>=-1089&&z<=-1086.59&&x>=185.72&&x<=201.03||
       z>=-1087.79&&z<=-1046.58&&abs(x-192.57-.011*(z+1087.79))<=1.21)return 32.86;
  }
  // The slab and planks in dashu5polish sit above the logical grade.
  // Only their top layer gets the offset, never the avenue underneath.
  function crossingPaving(x,z,grade){
    if(grade!==crossing[0].end||crossingY(x,z)!==grade)return 0;
    return z>=-1086.59 ? .054 : .03;
  }
  const trailGrid=new Map(),edges=[];
  const bucket=(x,z)=>(x>>5)*256+(z>>5);
  for(const r of roads)for(let i=1;i<r.points.length;i++){
    const [x,z]=r.points[i-1],[u,v]=r.points[i],a=u-x,b=v-z,d=a*a+b*b;
    if(!d)continue;
    const e={x,z,a,b,d,width:r.width,stairs:r.kind==='steps',road:r};
    edges.push(e);
    for(let k=(min(x,u)-14)>>5;k<=((max(x,u)+14)>>5);k++)for(let j=(min(z,v)-14)>>5;j<=((max(z,v)+14)>>5);j++){
      const id=k*256+j;if(!trailGrid.has(id))trailGrid.set(id,[]);trailGrid.get(id).push(e);
    }
  }
  function trail(x,z,margin=false,stepsOnly=false){
    const list=trailGrid.get(bucket(x,z));if(!list)return 100;
    let d=100;
    for(const e of list){
      if(stepsOnly&&!e.stairs)continue;
      let t=clamp(((x-e.x)*e.a+(z-e.z)*e.b)/e.d);
      let qx=x-(e.x+t*e.a),qz=z-(e.z+t*e.b);
      d=min(d,hypot(qx,qz)-(margin?e.width*.5:0));
    }
    return d;
  }
  // Called only at construction time, at the two kerbs of each strip.
  // A road joining another road opens the kerb on that side only.
  function joined(x,z,road){
    const list=trailGrid.get(bucket(x,z));
    if(!list)return false;
    for(const e of list){
      if(e.road===road||e.road.raised||e.road.kind==='trail'||e.road.kind==='spur')continue;
      const t=clamp(((x-e.x)*e.a+(z-e.z)*e.b)/e.d);
      if((x-e.x-e.a*t)**2+(z-e.z-e.b*t)**2<(e.width*.5+.55)**2)return true;
    }
    return false;
  }
  function roadClearance(list,x,z){
    let gap=10;
    for(const e of list){if(e.stairs)continue;let t=clamp(((x-e.x)*e.a+(z-e.z)*e.b)/e.d);gap=min(gap,hypot(x-(e.x+t*e.a),z-(e.z+t*e.b))-e.width*.5);}
    return gap;
  }
  function carriageGap(x,z){const l=trailGrid.get(bucket(x,z));return l?roadClearance(l,x,z):10;}
  // A trail can be loose soil even at zero centreline distance. Query the
  // same strip widths and road uses that the terrain renderer paints.
  function paved(x,z,vehicle=false){
    const list=trailGrid.get(bucket(x,z));
    if(!list)return false;
    for(const e of list){
      const kind=e.road.kind;
      if(vehicle?e.stairs||e.road.raised:kind==='trail'||kind==='spur')continue;
      const t=clamp(((x-e.x)*e.a+(z-e.z)*e.b)/e.d);
      if((x-e.x-t*e.a)**2+(z-e.z-t*e.b)**2<e.width*e.width*.25)return true;
    }
    return false;
  }
  // Include mapped gravel lanes, never a stair flight or a raised footbridge.
  const driveLane=(x,z)=>paved(x,z,true)||base.summitDeck(x,z);
  // Only navigation needs the neighbouring centrelines. Reuse the terrain
  // brush index; no second graph is built or retained on scene entry.
  const driveEdges=(x,z)=>trailGrid.get(bucket(x,z));
  // Park and western extension, separated by the open Fenglin corridor.
  // Adapted from the 5.0 map outline (OSM way 558931547, © OpenStreetMap
  // contributors, ODbL). These setbacks and gates are game design.
  function gateEnd(i,u,d){
    const g=gateSites[i];
    return [g.x+u*cos(g.yaw)-d*sin(g.yaw),g.z+u*sin(g.yaw)+d*cos(g.yaw)];
  }
  const margins=[
    // North forecourt to the eastern frontage, around Kaifu to the south gate.
    [gateEnd(0,28,44),[552,-755],[608,-733],[694,-662],[721,-648],[751,-642],
     [771,-545],[808,-401],[675,-378],[598,-337],[610,-227],[601,-215],[625,-139],
     [712,-155],[712,-124],[880,-139],[917,-3],[912,63],[896,95],[781,93],
     [758,237],[739,289],
     // Stay outside the Kaifu return walk and cross the three gate
     // aisles at right angles so they only open their actual width.
     axis(120,-21),axis(68,-16.5),axis(42,-16.5),axis(24,-17.85),axis(0,-19.65),axis(-27,-24),[604,513],[602,554],
     [307,555],[24,554],[-4,547],gateEnd(1,60,10.3)],
    // Wangjiang, Fenglin, north woods and the inner side of the ring road.
    [gateEnd(1,-26.4,-45),[-115,555],[-137,554],[-426,555],[-645,557],[-971,583],[-1104,594],
     [-1116,544],[-1132,490],[-1166,398],[-1208,319],[-1235,273],[-1276,219],
     [-1345,147],[-1390,92],[-1429,10],[-1443,-32],[-1453,-104],[-1451,-146],
     [-1436,-206],[-1383,-276],[-1279,-427],[-1245,-484],[-1217,-551],
     [-1199,-663],[-1148,-1012],[-699,-1022],[-697,-918],[-614,-916],
     [-597,-844],[-550,-883],[-488,-913],[-181,-990],[-125,-995],[-29,-990],
     [31,-979],[171,-922],[303,-855],[369,-829],[357,-787],[390,-752],[424,-738],gateEnd(0,-29,45)],
    // Western gate around the wooded bank, past the lakes, back to its other wing.
    [gateEnd(2,38,8),[-1858,-922],[-1916,-986],[-2014,-995],[-2210,-995],
     [-2104,-635],[-1998,-322],[-1922,-149],[-1755,192],[-1698,329],[-1482,625],
     [-1143,596],[-1153,544],[-1186,437],[-1238,337],[-1292,253],[-1376,169],
     [-1428,95],[-1439,63],[-1464,22],[-1486,-63],[-1487,-145],[-1477,-191],[-1449,-264],
     [-1408,-328],[-1310,-445],[-1278,-498],[-1252,-560],[-1188,-1010],
     [-1411,-1009],[-1501,-987],[-1537,-987],[-1662,-1006],[-1796,-1003],
     [-1795,-967],gateEnd(2,-39,8)]
  ];
  // Trim only at mapped paths. Keep the short shoulder joint to the south
  // retaining wall (the road mask extends past the edge of its asphalt).
  // Fragments end exactly at posts used by both the renderer and movement.
  function makePerimeter(){
    const grid=new Map(),runs=[];
    function add(x,z,u,v){
      const a=u-x,b=v-z,d=a*a+b*b;
      if(d<.0001)return;
      const e={x,z,a,b,d};
      runs.push(e);
      for(let k=(min(x,u)-2)>>5;k<=((max(x,u)+2)>>5);k++)
        for(let j=(min(z,v)-2)>>5;j<=((max(z,v)+2)>>5);j++){
          const id=k*256+j;
          if(!grid.has(id))grid.set(id,[]);
          grid.get(id).push(e);
        }
    }
    for(const line of margins)for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i],a=u-x,b=v-z;
      const n=Math.ceil(hypot(a,b)/.8);
      let start=0;
      for(let k=0;k<=n;k++){
        const f=k/n;
        if(!(line===margins[1]&&i===1)&&trail(x+a*f,z+b*f,true)<.7){
          const t=(k-1)/n;
          if(k-1>start)add(x+a*start/n,z+b*start/n,x+a*t,z+b*t);
          start=k+1;
        }
      }
      if(start<n)add(x+a*start/n,z+b*start/n,u,v);
    }
    return {grid,runs};
  }
  let perimeter;
  function fenced(x,z,r){
    const list=(perimeter??=makePerimeter()).grid.get(bucket(x,z));
    if(!list)return false;
    for(const e of list){
      const u=x-e.x,v=z-e.z,t=clamp((u*e.a+v*e.b)/e.d);
      if((u-t*e.a)**2+(v-t*e.b)**2<(.15+r)**2)return true;
    }
    return false;
  }
  const anchors={},empty=Object.freeze([]);
  const forest=()=>anchors.deep??empty;
  const spots=(id,stop)=>(stop!=null?anchors[stop]:[0,1,29].includes(id)?anchors.water:[20,22].includes(id)?anchors.rock:id===18?anchors.low:anchors.tree)??empty;
  function defaultBike(){
    const g=gateSites[0],c=cos(g.yaw),s=sin(g.yaw);
    // Left edge of the forecourt, clear of the central arrival lane.
    return {x:g.x-5.35*c-7.2*s,z:g.z-5.35*s+7.2*c,yaw:g.yaw};
  }
  function relocateBike({x,z,yaw,layout}={}){
    if(![x,z,yaw].every(Number.isFinite))return null;
    if(x<westEdge||x>east||z<north||z>limit)return defaultBike();
    return {x,z,yaw};
  }
  function cycleBay(i,side){const st=stations[i],d=i===22?2.4:-1;return {x:st.x+sin(st.yaw)*d+5.5*side*cos(st.yaw),z:st.z-cos(st.yaw)*d+5.5*side*sin(st.yaw)};}
  const big={big:true,v5:true,scale:D.scale,peak,templeLift,zooDx,zooDz,zooLift,westEdge,westBound:()=>westEdge,north,limit,bank:()=>east,
    lookouts,crossing,crossingPaving,northRoad,underpass,ground,deckHeight,floor,naturalGround,walkable,board,pierAt,yard,court,campus,axis,frontage,bearing,zooBridge,southGate,
    gateSites,entranceYard,entranceSpawn,southCrossing,
    get perimeter(){return (perimeter??=makePerimeter()).runs},
    stations,network,bikePaths,roads,route,trail,road:trail,joined,carriageGap,paved,driveLane,driveEdges,tower,pavilion,lake,lakes:lakeData,lakeD,basin,zone,
    spots,anchors,nests:()=>anchors.nests??empty,perches:()=>anchors.tree??empty,forest,upland:forest,defaultBike,relocateBike,cycleBay,
    lavaZ:x=>-256-(x-223)*.38,
    get roadMetres(){return this.route.reduce((n,[x,z],i,p)=>i?n+hypot(x-p[i-1][0],z-p[i-1][1]):0,0)}
  };
  return new Proxy(base,{get(target,key){
    return key in big&&!(typeof LiveRoom!=='undefined'&&LiveRoom.self)?big[key]:target[key];
  }});
  }
  return {expand};
})();
