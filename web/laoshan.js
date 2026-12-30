// Chaohu. This game island has a continuous coast, two landings
// and a walkable spine. World units are metres, the waterline is zero.
const Laoshan=(()=>{
  const T=THREE,V=T.Vector3,{PI,cos,sin,abs,max,min,sqrt,hypot}=Math;
  const resources=['mountsky','shushan-detail','bough','moss-small'];
  const mix=(a,b,k)=>a+(b-a)*k;
  const fade=t=>(t=min(1,max(0,t)),t*t*(3-2*t));
  // Local coordinates in metres. The harbour stays at its legacy spawn.
  // Forest rings in local metres, outer then clearing. © OpenStreetMap
  // contributors, relations 7241720 / 7241721 (ODbL, see SOURCES.md).
  const forestRings=[[[[-223,-562],[-219,-550],[-221,-539],[-224,-491],[-237,-467],[-275,-381],[-257,-279],[-211,-246],[-163,-255],[-146,-233],[-147,-229],[-162,-215],[-165,-206],[-164,-192],[-180,-179],[-182,-66],[-200,-30],[-231,14],[-221,12],[-212,19],[-198,51],[-189,78],[-184,87],[-178,111],[-176,122],[-162,128],[-141,127],[-135,118],[-127,115],[-121,113],[-117,112],[-113,100],[-116,82],[-149,52],[-162,36],[-113,-27],[-103,-37],[-100,-38],[-93,-39],[-86,-36],[-54,-8],[-49,40],[-30,41],[-29,51],[-29,57],[-16,65],[-7,74],[-4,85],[2,94],[16,102],[28,110],[51,108],[76,97],[86,82],[102,75],[129,53],[139,40],[154,41],[160,31],[179,-29],[206,-57],[227,-72],[237,-68],[239,-80],[254,-99],[278,-111],[297,-110],[317,-125],[341,-122],[352,-120],[382,-159],[397,-176],[409,-181],[438,-193],[458,-196],[481,-183],[493,-207],[523,-249],[535,-280],[538,-309],[548,-322],[567,-335],[582,-371],[619,-425],[650,-456],[685,-461],[704,-472],[721,-493],[737,-508],[757,-515],[764,-505],[774,-485],[782,-486],[791,-491],[798,-501],[814,-539],[834,-602],[837,-659],[822,-705],[816,-745],[786,-777],[734,-755],[702,-773],[636,-798],[580,-799],[575,-835],[565,-869],[523,-903],[483,-899],[423,-875],[421,-857],[379,-842],[340,-870],[311,-879],[282,-872],[226,-850],[196,-859],[164,-885],[109,-893],[62,-885],[42,-865],[-5,-864],[-61,-852],[-117,-823],[-147,-801],[-163,-807],[-189,-793],[-201,-761],[-246,-711],[-247,-689],[-263,-665],[-265,-606]],[[-219,-458],[-210,-455],[-197,-439],[-196,-428],[-197,-423],[-201,-419],[-210,-415],[-219,-414],[-228,-433],[-228,-452],[-224,-456]]],
    [[[-522,-110],[-512,-85],[-488,-34],[-488,-17],[-480,-2],[-472,3],[-464,18],[-449,18],[-419,17],[-372,1],[-352,-22],[-342,-40],[-330,-43],[-323,-82],[-320,-101],[-328,-122],[-338,-134],[-359,-158],[-423,-204],[-443,-212],[-466,-221],[-484,-215],[-527,-219],[-537,-209],[-545,-188],[-545,-146]],[[-384,-25],[-381,-81],[-384,-124],[-386,-129],[-388,-132],[-391,-134],[-440,-139],[-450,-135],[-459,-130],[-464,-121],[-466,-111],[-462,-92],[-443,-54],[-426,-18],[-422,-15],[-417,-13],[-411,-12],[-405,-13],[-399,-14],[-395,-16],[-391,-18],[-389,-20],[-386,-23]]]];
  const gap=3395,centre=-458,towerX=230,towerY=103;
  const worldZ=z=>z<144?z-gap:z;
  const islandZ=centre-gap;
  // One morning bearing for shadow casting, cloud edges and the sun path.
  const sunDirection=()=>new V(152,86,-264).normalize();
  const shore=[
    [785.66,-777.27],
    [734.12,-754.8],
    [701.53,-772.58],
    [636.22,-798.22],
    [580.04,-798.77],
    [575.42,-835.39],
    [564.61,-868.51],
    [523.47,-902.94],
    [482.55,-899.16],
    [422.93,-874.99],
    [420.79,-856.93],
    [379.06,-841.73],
    [340.3,-869.63],
    [310.87,-878.69],
    [282.22,-871.96],
    [225.5,-850.09],
    [196.08,-859.14],
    [164.4,-884.66],
    [109.13,-892.96],
    [62.42,-884.61],
    [42.22,-864.9],
    [-4.68,-863.89],
    [-61.28,-851.94],
    [-116.72,-823.11],
    [-146.78,-801.08],
    [-163.25,-807.41],
    [-189.12,-793.06],
    [-201.25,-761.46],
    [-246.16,-710.53],
    [-247.1,-689.19],
    [-278.47,-672.83],
    [-325.23,-637.28],
    [-365.25,-583.18],
    [-386.55,-563.08],
    [-394.88,-541.52],
    [-389.1,-532.5],
    [-399.9,-521.16],
    [-419.16,-522.8],
    [-423.39,-500.26],
    [-434.52,-472.74],
    [-422.7,-443.68],
    [-389.57,-345.81],
    [-382.75,-309.99],
    [-385.6,-295.43],
    [-388.64,-291.9],
    [-398.38,-295.61],
    [-418.85,-293.81],
    [-427.94,-284.58],
    [-423.93,-281.74],
    [-412.08,-283.37],
    [-403.38,-283.31],
    [-410.37,-273.51],
    [-405.64,-264.21],
    [-418.52,-239.35],
    [-442.85,-212.48],
    [-465.99,-221.0],
    [-484.48,-214.54],
    [-527.02,-218.79],
    [-537.19,-209.45],
    [-545.34,-188.35],
    [-544.75,-145.83],
    [-521.8,-109.55],
    [-512.42,-85.27],
    [-487.96,-33.69],
    [-488.28,-17.45],
    [-480.49,-2.0],
    [-472.08,3.28],
    [-463.89,18.31],
    [-449.02,18.27],
    [-419.14,17.06],
    [-372.26,0.81],
    [-352.02,-22.41],
    [-342.33,-40.45],
    [-329.78,-43.14],
    [-285.11,-31.98],
    [-251.22,-11.78],
    [-247.3,-2.46],
    [-260.39,10.63],
    [-262.56,17.34],
    [-259.98,23.66],
    [-246.47,10.94],
    [-243.86,6.23],
    [-234.99,3.81],
    [-240.85,10.78],
    [-231.43,14.35],
    [-220.72,11.79],
    [-212.32,19.22],
    [-198.01,51.11],
    [-188.73,78.1],
    [-184.32,87.25],
    [-178.26,110.58],
    [-176.2,122.2],
    [-162.05,128.34],
    [-141.33,127.26],
    [-135.12,118.27],
    [-127.32,115.17],
    [-120.63,113.09],
    [-117.35,112.07],
    [-112.91,99.7],
    [-116.18,81.81],
    [-90.17,68.02],
    [-67.33,110.03],
    [-79.74,119.64],
    [-70.79,127.91],
    [-57.3,120.86],
    [-46.12,117.33],
    [-45.56,103.65],
    [-54.04,105.41],
    [-60.44,107.99],
    [-80.98,63.14],
    [-74.15,55.93],
    [-48.51,39.73],
    [-29.88,40.72],
    [-29.05,51.17],
    [-29.24,56.62],
    [-16.16,65.03],
    [-6.68,73.94],
    [-4.32,84.92],
    [2.03,94.16],
    [16.45,101.81],
    [27.74,109.8],
    [50.53,107.69],
    [76.31,96.7],
    [85.59,82.02],
    [101.66,74.83],
    [129.34,53.47],
    [139.29,39.9],
    [154.45,41.37],
    [159.75,31.38],
    [179.3,-28.7],
    [205.86,-56.91],
    [226.79,-71.52],
    [237.25,-68.07],
    [239.3,-79.57],
    [254.02,-98.63],
    [278.3,-111.5],
    [297.41,-109.59],
    [316.63,-125.18],
    [340.84,-121.9],
    [352.01,-119.51],
    [381.81,-158.86],
    [396.98,-175.94],
    [408.82,-181.32],
    [437.5,-192.56],
    [457.92,-195.97],
    [480.76,-183.04],
    [493.18,-206.92],
    [522.76,-249.13],
    [535.18,-279.73],
    [537.58,-308.84],
    [548.03,-321.78],
    [567.17,-334.66],
    [581.7,-370.6],
    [618.92,-425.27],
    [649.58,-456.32],
    [684.77,-460.8],
    [703.71,-472.0],
    [721.11,-493.38],
    [736.73,-508.47],
    [756.74,-515.23],
    [763.59,-505.34],
    [774.32,-484.79],
    [781.53,-485.81],
    [790.88,-491.35],
    [798.03,-501.05],
    [813.83,-539.23],
    [834.41,-602.31],
    [837.41,-658.99],
    [821.84,-705.2],
    [816.03,-745.08]
  ];
  const lengths=[0];
  for(let i=0;i<shore.length;i++){
    const [x,z]=shore[i],[u,v]=shore[(i+1)%shore.length];
    lengths.push(lengths[i]+hypot(x-u,z-v));
  }
  function islandPoint(a,offset=0){
    const d=((a/(2*PI))%1+1)%1*lengths.at(-1);
    let i=0;
    while(i+2<lengths.length&&lengths[i+1]<d)i++;
    const [x,z]=shore[i],[u,v]=shore[(i+1)%shore.length],l=lengths[i+1]-lengths[i];
    return [mix(x,u,(d-lengths[i])/l)-(v-z)*offset/l,mix(z,v,(d-lengths[i])/l)+(u-x)*offset/l];
  }
  // Signed shore distance. Pre-bin segments by row for height / wildlife
  // lookups; cache a 2 m grid lazily. No island grid on other maps.
  let field;
  function distances(){
    const w=704,h=552,n=w*h,d=new Float32Array(n).fill(9999),inside=new Uint8Array(n);
    for(let j=0;j<h;j++){
      const z=j*2-970,cuts=[];
      for(let k=0;k<shore.length;k++){
        const [x,a]=shore[k],[u,b]=shore[(k+1)%shore.length];
        if((a>z)!==(b>z))cuts.push(x+(u-x)*(z-a)/(b-a));
        if(z<min(a,b)-4||z>max(a,b)+4)continue;
        for(let i=Math.floor((min(x,u)+556)/2);i<=(max(x,u)+564)/2;i++){
          const t=i+j*w;
          d[t]=min(d[t],seg(i*2-560,z,x,a,u,b));
        }
      }
      cuts.sort((a,b)=>a-b);
      for(let k=0;k<cuts.length;k+=2)inside.fill(1,j*w+Math.ceil((cuts[k]+560)/2),j*w+Math.ceil((cuts[k+1]+560)/2));
    }
    const q=2*Math.SQRT2;
    for(let i=w+1;i<n-1;i++)d[i]=min(d[i],d[i-1]+2,d[i-w]+2,d[i-w-1]+q,d[i-w+1]+q);
    for(let i=n-w-2;i>=1;i--)d[i]=min(d[i],d[i+1]+2,d[i+w]+2,d[i+w-1]+q,d[i+w+1]+q);
    for(let i=0;i<n;i++)if(!inside[i])d[i]=-d[i];
    return d;
  }
  function radius(x,z){
    if(x< -555||z< -965||x>840||z>131)return 2;
    const d=field??=distances(),u=(x+560)/2,v=(z+970)/2,i=(u|0)+(v|0)*704;
    return 1-mix(mix(d[i],d[i+1],u%1),mix(d[i+704],d[i+705],u%1),v%1)/438;
  }
  // 1:1 DEM sampled from Tilezen Terrarium (see laoshanheight.js), in the
  // same game coordinates as the OSM shoreline (m340 + z-150).
  function demAt(x,z){
    const g=LaoshanHeight,s=g.step;
    let u=(x-g.x0)/s,v=(z-g.z0)/s;
    u=max(0,min(g.cols-1.001,u));v=max(0,min(g.rows-1.001,v));
    const i=u|0,j=v|0,fx=u-i,fy=v-j,a=g.data[j],b=g.data[j+1];
    return (a[i]*(1-fx)+a[i+1]*fx)*(1-fy)+(b[i]*(1-fx)+b[i+1]*fx)*fy;
  }
  // Swing outside the hotel retaining wall and its parapet on the north coast.
  function roadDepth(x,z){
    if(z< -849)return 13-5.4*fade((-849-z)/10)*fade((56-abs(x-94))/34);
    if(z>32)return 13+7*fade((z-32)/24)*fade((51-abs(x-12))/28);
    return 13+7.5*fade((37-abs(z+329))/26)*fade((-338-x)/22);
  }
  // Follow the inland contour rather than offsetting each individual
  // coast segment. Narrow spits cannot carry two lanes. At the fishing
  // cove follow the back of the sandy beach and leave the harbour open.
  function verge(x,z){
    const d=(1-radius(x,z))*438-roadDepth(x,z);
    if(x< -365||x> -140||z> -570)return d;
    const u=max(0,abs(x+255)-48),v=max(0,z+646);
    return min(d,sqrt(u*u+v*v)-15);
  }
  function shoreRoad(){
    // March the two-metre distance grid. Each crossing belongs to two
    // adjoining cells. Use the longest closed loop, skipping isolated coves.
    const sides=new Map(),nodes=new Map(),values=new Float32Array(704*552);
    values.set(field??=distances());
    for(let j=0;j<552;j++)for(let i=0;i<704;i++){
      const raw=values[j*704+i];
      if(raw<5||raw>22&&(i<90||i>211||j>190)){values[j*704+i]=raw-13;continue}
      const d=verge(i*2-560,j*2-970);
      values[j*704+i]=abs(d)<.001?.001:d;
    }
    function edge(k,step){
      const id=k*2+(step===704?1:0);
      if(!nodes.has(id)){
        const t=values[k]/(values[k]-values[k+step]);
        nodes.set(id,[2*(k%704+(step===1?t:0))-560,2*(Math.floor(k/704)+(step===704?t:0))-970]);
        sides.set(id,[]);
      }
      return id;
    }
    function join(a,b){sides.get(a).push(b);sides.get(b).push(a)}
    for(let j=0;j<551;j++)for(let i=0;i<703;i++){
      const k=j*704+i,a=values[k]>0,b=values[k+1]>0,c=values[k+705]>0,d=values[k+704]>0;
      if(a===b&&b===c&&c===d)continue;
      const ends=[];
      if(a!==b)ends.push(edge(k,1));
      if(b!==c)ends.push(edge(k+1,704));
      if(c!==d)ends.push(edge(k+704,1));
      if(d!==a)ends.push(edge(k,704));
      if(ends.length===4&&a)ends.unshift(ends.pop());
      join(ends[0],ends[1]);if(ends.length===4)join(ends[2],ends[3]);
    }
    let loop=[];
    for(const start of sides.keys()){
      let i=start;
      const part=[];
      while(sides.has(i)){
        part.push(nodes.get(i));const links=sides.get(i);sides.delete(i);
        i=sides.has(links[0])?links[0]:links[1];
      }
      if(part.length>loop.length)loop=part;
    }
    // About one sample per 3 m, clockwise for the outer guard rail.
    const out=[];
    for(const p of loop){
      const a=out.at(-1);
      if(!a||hypot(p[0]-a[0],p[1]-a[1])>2.28)out.push(p);
    }
    if(hypot(out[0][0]-out.at(-1)[0],out[0][1]-out.at(-1)[1])<1.5)out.pop();
    if(out.reduce((s,[x,z],i)=>s+(out[(i+1)%out.length][0]-x)*z,0)<0)out.reverse();
    const path=[];
    for(let j=0;j<out.length;j++){
      const [x,z]=out[j],[u,v]=out[(j+1)%out.length];
      path.push(out[j]);
      const a=(x+u)/2,b=(z+v)/2;
      if(abs(verge(a,b))>.38){
        let near=loop[0],best=Infinity;
        for(const p of loop){
          const d=(a-p[0])**2+(b-p[1])**2;
          if(d<best){best=d;near=p}
        }
        if(near!==out[j]&&near!==out[(j+1)%out.length])path.push(near);
      }
    }
    return [...path,path[0]];
  }
  const ringRoad=shoreRoad();
  const walkKm=(ringRoad.slice(1).reduce((sum,[x,z],i)=>
    sum+hypot(x-ringRoad[i][0],z-ringRoad[i][1]),0)/1000).toFixed(1);
  const hotel={x:-297,z:-475,w:211,d:127.23};
  const hotelBase=8.5;
  // Rounded lake terrace and the apron seen below the abandoned wings.
  const terrace=(x,z)=>hypot((x-hotel.x+37)/33,(z-hotel.z+47)/25);
  // Long axis measured from the z17 satellite: ~128.7° in game x/z.
  // The court and rounded lake terrace are on the lake (south-west) side,
  // as on the image, so d points towards the water.
  const hotelYaw=.8956,hotelC=cos(hotelYaw),hotelS=sin(hotelYaw);
  // In the hotel frame, r measures distance across the entrance from
  // its centreline, d points out towards the lake. Both approaches are
  // quarter circles tangent to one level, drive-through portico.
  const court={axis:-22,half:17,bend:71,radius:20.5,width:4.35,base:hotelBase-.58,top:hotelBase+3.78};
  function courtPlan(x,z){
    const dx=x-hotel.x,dz=z-hotel.z;
    return [dx*hotelC-dz*hotelS-court.axis,-dx*hotelS-dz*hotelC];
  }
  const courtRim=r=>76+6.8*sqrt(max(0,1-(r/42)**2));
  const courtPoint=(r,d)=>[hotel.x+(r+court.axis)*hotelC-d*hotelS,
    hotel.z-(r+court.axis)*hotelS-d*hotelC];
  const courtView=courtPoint(0,79);
  const inCourt=(x,z)=>{
    if(abs(x-hotel.x)>100||abs(z-hotel.z)>107)return false;
    const [r,d]=courtPlan(x,z);
    return d>=42&&d<88&&abs(r)<47;
  };
  function laneHeight(t){
    // Short vertical easements flatten both ends without a steep middle.
    t=min(1,max(0,t));
    const ease=t<.12?t*t/.24:t>.88?.88-(1-t)**2/.24:t-.06;
    return mix(court.top,court.base,ease/.88);
  }
  // Driven from the same section as the visible steps. Smooth the camera
  // between tread centres, keeping the intermediate landing level.
  const lobby={back:26,run:5.5,landing:2,steps:12,half:4};
  const lowerEnd=lobby.back+lobby.run,upperStart=lowerEnd+lobby.landing;
  const lobbyTop=upperStart+lobby.run;
  function stairHeight(d){
    const run=start=>max(0,min(1,(d-start)/lobby.run));
    return mix(hotelBase,court.top,(run(lobby.back)+run(upperStart))/2);
  }
  function hotelFloor(x,z,fallback=bed){
    const [r,d]=courtPlan(x,z),a=abs(r),u=a-court.half,v=court.bend-d;
    if(u<=0&&d>=lobby.back&&d<=56.35)
      return a<lobby.half&&d<lobbyTop?stairHeight(d):court.top;
    if(u>=0&&v>=0&&abs(hypot(u,v)-court.radius)<=court.width)
      return laneHeight(Math.atan2(u,v)*2/PI);
    if(a<=(d<71?33.3:42)&&d>=55&&d<=courtRim(r))return court.base;
    return fallback(x,z);
  }
  // [first bay, count, offset, depth, floors, stair end] in local metres.
  // OSM relation 20586674. Fit the six-metre guest bays around its three
  // inner rings. The lake wing, entry and drive use one common frame.
  const guestWings=[
    [-53,15,-14,23,5,-1],
    [-89,6,-2,47,4,-1],
    [37,13,-16,21,5,1],
    [-55,6,27,21,4,-1],
    [35,10,23,19,5,1],
    [-19,10,49,13,3,-1],
    [8,5,-32.75,14.5,4,1]
  ];
  function foundationDistance(x,z){
    const [u,distance]=hotelPlan(x,z),v=-distance;
    let closest=max(abs(u-court.axis)-court.half,abs(distance-41)-16);
    for(const [start,n,offset,d] of guestWings)
      closest=min(closest,max(abs(u-start-n*3)-n*3,abs(v-offset)-d/2));
    return closest;
  }
  // The hotel is rotated 128.7°, so its footprint and the levelled plot
  // must be measured in the same (r,d) frame as the court, not in world x/z.
  const hotelPlan=(x,z)=>{const dx=x-hotel.x,dz=z-hotel.z;return [dx*hotelC-dz*hotelS,-dx*hotelS-dz*hotelC];};
  const inHotelBox=(x,z)=>{const [r,d]=hotelPlan(x,z);return abs(r)<hotel.w/2&&abs(d)<hotel.d/2;};
  const inPlot=(x,z)=>inHotelBox(x,z)||terrace(x,z)<1.15||inCourt(x,z);
  // 姥山水库 (small reservoir west of the village in the satellite image).
  const pond={x:-161,z:-234,rx:10,rz:6.5};
  // The 1:1 DEM puts this shelf at ~20 m. The old 1.0-era code carved the
  // pond down to the lake datum (0 m), leaving a 21 m crater in the village.
  // Keep its surface a metre below the local ring path instead.
  const pondWater=19.1;
  const pondD=(x,z)=>hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz);
  const pondLoop=(x,z)=>abs(hypot((x-pond.x)/16,(z-pond.z)/11.5)-1)*13;
  // Old sea-level cutouts at 52 and 76 m made sheer pits after the DEM
  // upgrade. Keep one perched pond beside the actual trail, and let the
  // western ridge follow its natural contour.
  const tiger={x:78,z:-383,rx:21,rz:19,water:55.2};
  const pools=[tiger,pond].map(p=>[p.x,p.z,p.rx,p.rz]);
  function tigerD(x,z){
    const u=(x-tiger.x)/tiger.rx,v=(z-tiger.z)/tiger.rz;
    return hypot(u,v)*(1+.064*sin(4*u+v)*cos(5*v));
  }
  const tigerBank=(x,z)=>abs(x-tiger.x)<32&&abs(z-tiger.z)<30&&tigerD(x,z)<1.28;
  const waterAt=(x,z)=>tigerBank(x,z)?tiger.water:
    abs(x-pond.x)<14&&abs(z-pond.z)<10&&pondD(x,z)<1.3?pondWater:0;
  // © OpenStreetMap contributors, 26 Dec 2026. Local x/z after the same
  // reflection and rotation as osmRoutes. Keep posts clear of passing lanes.
  const moon={x:-247.09,z:-285.45};
  const visitor=(x,z)=>abs(x+120.65)<12&&abs(z-23.6)<10;
  const moonD=(x,z)=>hypot(x-moon.x,z-moon.z);
  // A low shoulder just inside the eastern hairpin, above the waterline.
  const lakeRest={x:780,z:-516,y:10.47};
  const rests=[
    [moon.x,moon.z,21.48,3.46,'月 亮 亭','渔 村    /    北 船 塘',1],
    [471.41,-567.64,82.1,3.45,'望 姑 亭','山 脊    /    文 峰 塔',2],
    [40.22,-150.19,55.41,3.18,'状 元 亭','北 门    /    登 山 径',1],
    [-8.1,-806.8,15,2.92,'组 合 亭','南 岸    /    环 岛 路',1]
  ];
  function inRest(x,z,r=6){
    if(x>488)return abs(x-lakeRest.x)<r&&abs(z-lakeRest.z)<r;
    if(x< -265||z< -825||z> -134)return false;
    return rests.some(([u,v])=>abs(x-u)<r&&abs(z-v)<r);
  }
  const lanes=[
    [[0,79],[0,-48],[27,-158],[26,-457],[15,-533],[35,-612],[87,-634],[106,-700]],
    [[27,-158],[132,-160],[266,-224],[372,-269],[470,-309],[520,-340],[524.1,-337]],
    [[towerX-14,centre+8.7],[356,-403],[534,-512],[508,-687],[408,-762],[244,-826],[247.9,-822.4]],
    [[87,-634],[184,-543],[277,-492],[241,-473],[221,-465],[towerX-14,centre+8.7],[266,-224]],
    [[356,-403],[470,-309]],
    [[-42,-89],[-88,-204],[-80,-333],[-96,-462],[-76,-600],[-42,-693],[-28,-681],[0,-669],[28,-677],[56,-696],[106,-700]],
    [[27,-158],[-88,-204],[-104,-210],[-160,-274],[-216,-386],[-297,-410],[-305.69,-409.91],[-319.69,-406.91],[-326.69,-404.91],[-341,-404],[-354,-403],[-367.6,-406.6],[-372.8,-407.6]],
    [[26,-457],[-96,-462],[-170,-488],[-229,-564],[-234,-565],[-250,-568.8]],
    [[-80,-333],[-178,-352],[-216,-386],[-199,-469],[-170,-488]],
    [[-42,-693],[-184,-596],[-234,-565]],[[78,-348],[26,-353]],
    [[78,-348],[135,-358],[134,-448],[26,-457]],
    [[15,-533],[-16,-625],[-42,-693]],
    // Driveway: the surveyed service road ends north of the hotel; the
    // lane turns down the hillside to the court's west arc, which sweeps
    // round to the lake-side drop-off view.
    [[-372.8,-407.6],[-384,-406.3],[-394.3,-409.5],[-402.1,-415.7],[-407.4,-425.1],[-408.5,-434.9],[-404,-445.4],[-394.2,-452.9],[-384.8,-458.2]],
    [courtPoint(-46,58),courtPoint(-45,71),courtPoint(-40,73),courtPoint(-28,75),courtView],
    [[-185,-418],[-193,-404],[-198,-397],[-206,-387],[-228,-369]]
  ];
  // OpenStreetMap village streets, summit steps and footways (Overpass,
  // 2026-12-24), converted with the same 1:1 transform as the shoreline.
  // Keeps the real village lanes and hill trails under the player's feet.
  // Adjust survey traces to the playable shoreline. Keep the jetty on
  // its deck and turn inland at the two inlets cut by the relief mesh.
  const osmRoutes=[
    [[-373.2,-406.6],[-360.5,-377],[-355.1,-362.7],[-353.7,-356.4],[-353.3,-349.8],[-353.4,-331.7],[-354.9,-314.4],[-359.5,-285.9],[-357.9,-279.5],[-370,-265],[-379,-256],[-378,-255],[-361,-254],[-353.9,-253.3],[-353.4,-250.9],[-353.4,-247.4],[-354.3,-244.9],[-356.5,-241.9],[-372.1,-225.2],[-363,-214.4],[-357.5,-209.8],[-345.3,-204.1],[-330.8,-196.4],[-320.2,-190.6],[-291.8,-172.3],[-270.8,-159.2],[-265.6,-139.2],[-263.3,-128],[-258.2,-101.3],[-258.2,-79.9],[-263.1,-45.2],[-264,-38.4],[-263.7,-35.2],[-262.3,-32.1],[-257,-27.66],[-245.11,-20.66],[-241.7,-17.5],[-238.5,-13.5],[-234.9,-8.8]],
    [[-164.4,-102.6],[-180.6,-105.7],[-187.7,-108.3],[-194.3,-110.1],[-197.4,-109.7],[-199.7,-108.8],[-207.3,-103.8],[-210.8,-101.3],[-215.3,-100.5],[-258.2,-101.3]],
    [[157.4,-329.1],[90.8,-307],[68.1,-301.5],[49,-301.8],[-32.2,-318.1],[-61.2,-322.2],[-127.6,-321.3],[-186.1,-312.9],[-244.4,-293.1]],
    [[-194,-209],[-193,-198],[-198,-192],[-205,-192],[-220.2,-198.1],[-233.8,-198],[-238.7,-196.1],[-241.7,-193.8],[-251.6,-184.8],[-270.8,-159.2]],
    [[-357.5,-209.8],[-387.9,-131.8],[-397.8,-119.5],[-400,-118.1],[-402.1,-117.1],[-404.4,-116.4],[-406.9,-116.2],[-428.6,-115.7],[-440.3,-115]],
    [[-372.1,-225.2],[-380.6,-234.1],[-387.2,-239.3],[-401.5064780083535,-244]],
    [[-359.5,-285.9],[-390.6,-289],[-394,-292]],
    [[-190.4,-3.6],[-203.1,-3.2],[-216.1,-8.8],[-225,-9.3],[-234.9,-8.8]],
    [[-63,-9.4],[-53,2],[-32,22.7],[0,57],[0,79],[3,80],[9,79],[37,79],[37,80.6]],
    [[248.4,-821.8],[242.8,-821.4],[237.1,-822.4],[228.8,-824.8],[223.2,-828.1],[183.3,-858.4],[163.3,-867.5],[144.3,-870.3],[89.7,-871.8],[65.1,-866.3],[62.6,-865.4],[45.6,-853.1],[39.8,-852],[34.4,-851.5],[4.2,-850.1],[-25.5,-844.9],[-68.4,-829.2],[-93.4,-814.1],[-137.3,-783],[-185.3,-741.3],[-193.8,-731],[-204.8,-714.1],[-195,-696],[-195,-680],[-200,-670],[-205,-640],[-212,-631],[-207.3,-629.8],[-203.1,-628.9],[-200.9,-628.2],[-198.9,-625.9],[-197.8,-622.4],[-198.1,-617.9],[-209.7,-597.2],[-219.4,-578.7],[-220.3,-573.9],[-219.6,-569],[-218.2,-566.1],[-216.9,-563.7],[-213.3,-560.7],[-209.1,-559.5],[-197.2,-557.5],[-194.1,-555.8],[-191.7,-553.4],[-189.1,-548.7],[-187.4,-543.5],[-184.2,-498.2],[-177.9,-458.2],[-176.7,-451.1],[-176.5,-444.7],[-177.7,-438.2],[-185.1,-418.2],[-192.9,-404],[-197.5,-396.7],[-205.5,-387.3],[-227.6,-369.4],[-244.8,-343.9],[-247.9,-337.3],[-252.8,-325.9],[-253.6,-319.9],[-253,-313.4],[-251,-306.6],[-244.4,-293.1],[-242.3,-289.6],[-239.1,-283.8],[-206.8,-224.2],[-194,-209],[-193,-198],[-181,-154],[-165.2,-108.6],[-164.4,-102.6],[-164.1,-100.8],[-162.4,-78],[-162.9,-73.9],[-164,-67.6],[-166.7,-59.5],[-189.6,-16.4],[-190.8,-10.7],[-190.4,-3.6],[-189.5,0.9],[-187.8,5.5],[-159,36],[-149,37],[-148,43],[-139.9,56.3],[-138.2,57.8],[-136.1,59],[-134.5,59.6],[-132.5,59.8],[-130.5,59.4],[-127.9,57.8],[-123.5,54.5],[-116.5,48.3],[-102.8,34],[-100.2,31.4],[-63,-9.4]],
    [[248.4,-821.8],[264,-828.2],[291.9,-839.4],[307,-845.4],[323.2,-848.9],[329.8,-849.2],[336,-846.4],[372.9,-820.6],[382.6,-816.7],[405,-817],[422,-838],[445.9,-850],[447.6,-863.7],[451.6,-871.3],[458.6,-879.9],[461.2,-882.1],[464.8,-883.2],[474.4,-884.1],[503,-885.2],[518.6,-884.7],[533.6,-882],[538.7,-880.4],[543.6,-877.4],[551.4,-868],[557.9,-859.2],[563,-850.6],[565.9,-844.4],[566.9,-840.8],[567.1,-837.6],[566.4,-834],[565.1,-830.6],[562.1,-824.9],[558.9,-820],[557.4,-816.1],[557,-812.9],[558.1,-806.9],[560.6,-801.3],[564.5,-796.4],[567.5,-793.6],[570.7,-791.7],[572.8,-791.2],[602.8,-791.8],[616.2,-789.4],[627.4,-786.7],[655,-777.7],[664.2,-773.2],[673.3,-768.2],[696.2,-754.2],[708.2,-749.7],[729.9,-743.8],[735.9,-743.1],[740.8,-742.6],[744.2,-742.8],[748.6,-743.3],[762.8,-747.1],[768.1,-747.6],[782.1,-749.1],[786.8,-748.9],[790.3,-748.2],[795.7,-746.4],[798.6,-745],[801.2,-743.3],[804.3,-739.8],[806.8,-736.2],[808.8,-732.9],[810.1,-729.5],[811.2,-725.9],[812.3,-720.5],[812.6,-716.9],[811.6,-705.1],[811.6,-703.8],[811.8,-702.2],[817.7,-693.2],[821.7,-684.9],[822.9,-680.5],[822.3,-674.3],[820.3,-669.5],[817.2,-661.5],[820.9,-633.9],[821.8,-622.1],[822.4,-606.6],[822.1,-605.4],[821.6,-604.3],[820.6,-602.7],[818.9,-600.5],[817.6,-599.3],[816.4,-598.6],[809.6,-595.6],[807.4,-594.3],[805.4,-592.4],[803.3,-590.1],[802.3,-588.3],[800.9,-585],[800.3,-582.1],[802.7,-567.5],[802.6,-560.5],[801.6,-554.1],[798.1,-539.2],[797.2,-537.1],[796.4,-535.3],[793.8,-532.5],[790.6,-530.7],[788.4,-530],[786.7,-530.2],[783.3,-530.7],[775.1,-534],[754.3,-542.2],[747.6,-543],[739,-543.7],[731.6,-544.1],[727.6,-543.6],[724.2,-542.5],[718.4,-539.9],[715.5,-538.1],[713.1,-535.5],[708.8,-526.4],[700.7,-507.8],[695.3,-498.1],[687.8,-492.6],[681.4,-490.3],[672.6,-489.4],[644.9,-488],[638.2,-487],[629.1,-483.9],[622,-480.4],[616.6,-476.8],[612.1,-473.7],[608.7,-469.6],[594.5,-446],[582.5,-427.3],[554.9,-391.3],[551.4,-383.8],[550.2,-374.8],[549.7,-352.8],[547.4,-342.3],[546.3,-339.8],[543.9,-336.6],[542.3,-335.6],[539.8,-334.7],[537.7,-334.7],[536.2,-335.1],[528.7,-338.7],[527.7,-338.8],[525.8,-338.4],[524.7,-337.8],[524.1,-337],[518.4,-323.6],[517.6,-322.1],[516.3,-320.2],[514.2,-318.2],[512,-316.7],[510,-315.7],[508.3,-315.1],[507.1,-314.8],[506.2,-314.8],[504,-315.1],[501.6,-315.7],[497.9,-317.2],[484.6,-323],[482.9,-323.4],[481.6,-323.6],[480,-323.4],[478.7,-323],[476.2,-321.6],[474.9,-320.6],[474.2,-319.8],[473.5,-318.3],[473.3,-316.6],[472.4,-307.8],[471.6,-305.7],[469.7,-303.4],[464.6,-299.2],[455.6,-288.8],[451.4,-285],[446.9,-282.5],[433,-275.5],[388.7,-256.2],[383.7,-252.6],[380.8,-249.5],[378.1,-245.7],[377.2,-242.4],[376.7,-239.1],[376.7,-236.3],[377.1,-234.7],[379.4,-226.8],[381,-220.8],[381.5,-218],[381.7,-216.4],[381.4,-214.3],[380.7,-211.4],[378.9,-206.6],[374.3,-197.1],[360.2,-177],[353.7,-165.9],[346.7,-153],[344.3,-151],[341.1,-149.4],[333.8,-148.4],[321,-148.6],[301.3,-150.6],[278.9,-150.5],[268.6,-150.7],[264.9,-150.5],[260.1,-149.4],[222,-133.5],[213,-128.5],[207.6,-124.1],[202.8,-119],[191.7,-104.8],[166.1,-69.5],[139.9,-34.4],[129.5,-9],[83.1,66.2],[74.7,74.5],[69.1,78.3],[65.9,80.2],[62,81.7],[55.3,83.3],[51.8,84],[47.5,84.2],[43.8,83.6],[43.28,83.38],[35.28,82.38],[35.28,81.38],[37,80.6]],
    [[91.5,-201.6],[71.3,-140.2],[-4.6,-148.7],[-21.5,-149.8],[-30.2,-150.1],[-36.7,-149.1],[-44.5,-145.6],[-64.8,-125.5],[-74,-117],[-79.8,-112.5],[-82.9,-111],[-87.2,-109.4],[-164.1,-100.8]],
    [[471.4,-567.6],[445.4,-559.9],[391.7,-546.3],[375.8,-541],[307.6,-505.7],[263.3,-479.7],[229.9,-447.3],[174.2,-361.7],[161.9,-339.4],[157.4,-329.1],[144.3,-296.2],[111.6,-244.4],[91.5,-201.6]],
    [[291.9,-839.4],[325.7,-812.3],[369.3,-771.7],[388.1,-745.4],[394.1,-736.3],[395.3,-732.8],[395.2,-729.4],[395.8,-725.4],[397.4,-720.5],[401.2,-715.7],[407,-710.2],[407.6,-706.4],[406.9,-702.7],[405.5,-698.2],[405.4,-694.9],[406.2,-692],[409.8,-687],[424.3,-671.3],[444.7,-651.3],[457.3,-635.4],[469.9,-609.4],[477,-596.4],[471.4,-567.6]],
    [[-25.5,-844.9],[-29.6,-828.2],[-34.6,-818.1],[-34.1,-814.2],[-32.7,-811.6],[-21,-806.1],[-16.8,-807.7],[-8.3,-811.9],[-5.5,-812.9],[-2.3,-812.5],[-1.1,-810.4],[-1.3,-807.2],[-7.7,-798.3],[-23,-778],[-39,-744],[-37,-727],[-15,-718],[13,-707],[20,-699],[-7,-686],[12.3,-672.3],[36.3,-642.7],[53.2,-620.3],[70.6,-580.6],[80,-568.1],[86,-561.5],[109.3,-547.7],[229.9,-447.3]],
    [[71.3,-140.2],[68.4,-102.8],[62.1,-69.8],[57.6,-57.2],[49.5,-43.6],[32,-23.7],[28.7,-20.4],[27.6,-19.6],[26.2,-18.8],[25.5,-18.7],[25,-18.8],[24.4,-18.9],[23.9,-19],[21.9,-20],[12,-18],[0,-13],[-10,-7],[-17.78,-9.89],[-22,-15],[-31,-20],[-43,-29.1],[-49.2,-24.8],[-63,-9.4]],
    [[-36.7,-149.1],[-19.6,-175.6],[11.8,-206.6],[35.4,-232.3],[65.4,-257.3],[113.3,-283.3],[144.3,-296.2]],
    [[-239.1,-283.8],[-260.2,-272.1],[-267.2,-266.8],[-303.5,-236.7],[-325.1,-220.1],[-345.3,-204.1]],
    [[471.4,-567.6],[490.1,-569.2],[516,-571.7],[569.1,-571],[588.7,-565.9],[610.9,-567.7],[633,-582.4],[645.7,-593.9],[657.8,-614.2],[670.1,-632.5],[693.4,-665],[716.1,-680],[753.5,-695.3],[760.8,-700.4],[763.8,-704.3],[765.5,-713],[770,-721],[792.4,-689]],
    [[0,57],[-31,37],[-49,37],[-77,49],[-102.8,34]],
    [[-63,-9.4],[-87.4,-31.2],[-90.3,-32.3],[-94.5,-33.1],[-97.1,-32.9],[-99.8,-32.3],[-102.5,-30.2],[-159,36]],
    [[810.4,-669.4],[813.8,-667.6],[820.3,-669.5],[822,-670.2],[822,-678.4],[820,-686],[813.9,-702.3],[811.6,-703.8],[811.1,-704],[808.5,-705.1],[806.4,-704.5],[804.9,-703.7],[798.6,-698.8],[794.6,-695.7],[793.2,-693.2],[792.6,-690.9],[792.4,-689],[793,-687.3],[797.1,-682.8],[797.9,-681.8],[810.4,-669.4]],
    [[-426.1,-53.9],[-419,-38],[-413,-6],[-429,-1],[-434,-2.1],[-451.74,-2.13],[-460,-13],[-466,-17.46],[-476.4,-38]],
    [[-440.3,-115],[-443,-113.5],[-443.9,-112.7],[-444.9,-111.3],[-445.4,-109.5],[-445.4,-107.9],[-426.1,-53.9]],
    [[-428.6,-115.7],[-447.9,-132.1]]
  ];
  for(const line of osmRoutes)lanes.push(line);
  // Temple approach: join the OSM footway to the 华藏净寺 courtyard.
  const templeApproach=[[-400,-118],[-405,-104],[-410,-92],[-412,-79],[-427,-73.4],[-432.63,-72.17]];
  lanes.push(templeApproach);
  const restPaths=[
    [[-239.1,-283.8],[-241.6,-285.45],[moon.x,moon.z]],
    [[27,-158],[40.22,-158],[40.22,-150.19]],
    [[-8.3,-811.9],[-8.1,-806.8]],
    [[-447.9,-132.1],[-450.57,-131.22]],
    [[-102.8,34],[-111,34],[-120.65,30.1]],
    [[20,79],[20,88]]
  ];
  // A footpath through the last yards leads to a separate fishing pier.
  // Keep it out of the through-road list used to seed trees and house lots.
  const quay=[[-160,-274],[-148,-240],[-148,-213],[-154,-190],[-169,-155],[-169,-97],[-164.1,-100.8]];
  // The old pond is inland. A separate low, hooked stone arm shelters
  // the working southern harbour. Share its spine with collision and chart.
  const southArm=[[-300,-636],[-301,-646],[-298,-657],[-291,-666],[-280,-672],[-266,-675],[-250,-675],[-234,-672]];
  // Keep the approach on the spit. The old straight continuation past
  // x=-395 ran into a shallow inlet, short of the contour walk.
  const northLane=[[-393.11,-276],[-394,-280],[-394,-292],[-399,-292],[-431,-292]];
  const northGrade=z=>1.1+min(9,max(0,z+290))*.21;
  const southLane=[[-234,-565],[-230,-586],[-238,-599],[-267,-604],[-300,-626],...southArm];
  // Skirt the outside of the last hotel column, then pass the nets
  // on the west. This spur is too narrow for automatic roadside trees.
  const boatWalk=[[-250,-568.8],[-259,-572.6],[-268,-578],[-267,-583],[-262,-586],[-261,-603]];
  const beachLane=[southLane[1],[-234,-603],[-233,-623],[-235,-632]];
  // On the 1:1 terrain the old eastern row straddled a steep bank,
  // right across the marked footpath. Keep the twelve homes together
  // on the two lower terraces, with a clear lane between the rows.
  // x, z, frontage, depth, floors, rotation from the lake, roof.
  const strandHomes=[
    [-312,-608,10,7,1,.13,6],[-300,-600,12,8,2,.27,7],[-288,-596,9,7,1,.32,2],
    [-270,-616,10,7,1,.09,7],[-256,-618,12,8,1,.15,3],[-241,-618,10,7,2,-.07,6],
    [-225,-615,9,7,1,-.15,0],[-270,-593,12,8,2,-.06,8],[-252,-593,10,7,1,.08,6],
    [-223,-595,10,8,2,.09,6],[-289,-578,11,7,1,-.09,3],[-305,-583,8,6,1,.24,2]
  ];
  // A DEM cell of height zero underneath the lower row also cut the
  // path in two. Share the street grades between the mesh and walking,
  // tapering back into the old hotel shelf, hillside and ring road.
  function strandBed(x,z,y){
    const edge=min((x+323)/5,(-202-x)/13,(z+628)/5,(-564-z)/8);
    const west=2.67+.78*fade((z+622)/8)+.6*fade((z+592)/4);
    const east=2.14+4.18*min(1,max(0,(z+610.4)/10))+2.18*fade((z+589)/8);
    return mix(y,mix(west,east,fade((x+282)/6)),fade(edge));
  }
  function along(x,z,line){
    let d=Infinity;
    for(let i=1;i<line.length;i++)d=min(d,seg(x,z,...line[i-1],...line[i]));
    return d;
  }
  const onArm=(x,z)=>z< -634&&z> -677&&x> -303&&x< -232&&along(x,z,southArm)<=1.58;
  const moles=[[[-386,-184],[-363,-119],[-320,-74],[-279,-37]],
    [[-252,-17],[-208,17],[-150,53]],
    [[-397,-303],[-411,-306],[-424,-304],[-434,-298]],
    [[-431,-278],[-438,-285],[-437,-294]]];
  function quayDist(x,z){
    if(x< -188||x> -133||z< -294||z> -90)return Infinity;
    let d=Infinity;
    for(let i=1;i<quay.length;i++)d=min(d,seg(x,z,...quay[i-1],...quay[i]));
    return d;
  }
  lanes.push([[-42,-89],[-53,-112],[-64.8,-125.5]], [courtView,[-342.42,-538.21],[-345.42,-540.21],[-372.42,-530.21],[-384.96,-518]]);
  const mainStreet=lanes[5].slice(1,3).map(([x,z],i)=>[x,z,...lanes[5][i+2]]);
  const streetDist=(x,z)=>min(...mainStreet.map(line=>seg(x,z,...line)));
  const laneSegments=lanes.concat(restPaths).flatMap(line=>line.slice(1).map(([x,z],i)=>[...line[i],x,z]));
  // Terrain paint and vegetation only use path distances below 10 m.
  // Index whole segments with that margin, including both ends. Keep the
  // unrestricted path query for navigation and other callers.
  const laneGrid=new Map(),laneCell=(x,z)=>Math.floor(x/32)*4096+Math.floor(z/32);
  for(const line of laneSegments){
    const [x,z,u,v]=line;
    for(let i=Math.floor((min(x,u)-10)/32);i<=Math.floor((max(x,u)+10)/32);i++)
      for(let j=Math.floor((min(z,v)-10)/32);j<=Math.floor((max(z,v)+10)/32);j++){
        const k=i*4096+j;
        if(!laneGrid.has(k))laneGrid.set(k,[]);
        laneGrid.get(k).push(line);
      }
  }
  const westLoop=(x,z)=>abs(hypot((x+178)/34,(z-246)/28)-1)*28;
  const ridgeLoop=(x,z)=>abs(hypot(x/50,(z-300)/11)-1)*11;
  const templeCourt=(x,z)=>x> -377.4&&x< -356.6&&z> -429.8&&z< -409.4;
  const zhongCourt=(x,z)=>x>-187&&x<-153&&z>230&&z<254;
  const ridgeCourt=(x,z)=>hypot(x,(z-304))<13;
  function seg(x,z,ax,az,bx,bz){
    const dx=bx-ax,dz=bz-az,t=min(1,max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return hypot(x-ax-dx*t,z-az-dz*t);
  }
  // The lakeside street climbs onto the town embankment. Only the
  // side stairs at the western jetty descend to the floating galleries.
  const rampFoot=3.95,squareY=rampFoot+3;
  const squareWeight=x=>fade((x+118)/32);
  const landingY=z=>rampFoot+3*min(1,max(0,(z-140)/10));
  const jettyY=x=>mix(squareY,1.1,min(1,max(0,(x+48)/12)));
  function coast(x){
    const natural=203.85+fade((abs(x)-22)/34)*(5.2*sin(.078*x)+2.5*cos(.142*x)-.84*sin(.28*x));
    return mix(natural,201,fade((x+98)/12)*fade((-32-x)/4));
  }
  const promenade=x=>coast(x)+4.5, ridge=x=>372+12*sin(x*.024);
  const shoreAxes=[-344,-260,-88,0,88,260,293];
  function shoreRoutes(){
    const lines=shoreAxes.map(x=>[[x,promenade(x)],[x,ridge(x)]]);
    for(const f of [promenade,()=>225,x=>259+5*cos(x*.041),ridge])
      lines.push(Array.from({length:320},(_,j)=>{const x=-344+637*j/319;return [x,f(x)]}));
    for(const [x,z,w,h] of [[-178,246,34,28],[0,300,50,11]])
      lines.push(Array.from({length:101},(_,j)=>{
        const v=z+h*sin(j*PI/50);
        return [x+w*cos(j*PI/50),v];
      }));
    return lines;
  }
  function path(x,z,throughOnly=false,nearby=false){
    if(board(x,z)||harbourSteps(x,z))return 0;
    if(z>=205&&z<=225&&x>=-86&&x<=-48)return min(abs(z-205),abs(z-225),abs(x-promenadeX(z)));
    if(z>144)return min(
      max(promenade(x)-z,z-ridge(x),min(abs(x),abs(abs(x)-260),abs(abs(x)-88),abs(x+344),abs(x-293))),
      max(-344-x,x-293,min(abs(z-ridge(x)),abs(z-promenade(x)),abs(z-225),abs(z-259-5*cos(x*.041)))),
      westLoop(x,z),ridgeLoop(x,z),seg(x,z,-170,259,-170,248.6),
      seg(x,z,-207,coast(-207)+4.5,-207,coast(-207)+10.8),seg(x,z,-212,246,-207,246));
    let best=min(abs(verge(x,z)),pondLoop(x,z),seg(x,z,-367.6,-406.6,-367.6,-410.6));
    const lines=nearby?laneGrid.get(laneCell(x,z)):laneSegments;
    if(lines)for(let i=0;i<lines.length;i++){
      const line=lines[i],u=line[0],v=line[1],a=line[2],b=line[3];
      if(x<min(u,a)-best||x>max(u,a)+best||z<min(v,b)-best||z>max(v,b)+best)continue;
      best=min(best,seg(x,z,u,v,a,b));
    }
    if(throughOnly)return best;
    if(x< -387&&x> -406&&z> -298&&z< -272)best=min(best,along(x,z,northLane));
    if(z< -555&&z> -645&&x< -219&&x> -312){
      best=min(best,along(x,z,southLane),along(x,z,beachLane));
      if(x< -240&&x> -279&&z> -614)best=min(best,along(x,z,boatWalk));
    }
    return min(best,quayDist(x,z));
  }
  // Grade the actual roadbed (mesh, walking and tyres share this surface).
  // Follow the low western saddle into the hotel rather than plunging
  // straight over its retaining wall. The plaza remains on its own shelf.
  const grades=new Map();
  function gradeRoad(points){
    for(let i=1;i<points.length;i++){
      const [x,z,y]=points[i-1],[u,v,h]=points[i],dx=u-x,dz=v-z;
      const start=points[i-1][3],end=points[i][3];
      if(!(start||end))continue;
      if(!dx&&!dz)continue;
      const section={x,z,y,dx,dz,dh:h-y,inv:1/(dx*dx+dz*dz),low:min(y,h),start,end};
      for(let a=Math.floor((min(x,u)-25)/24);a<=Math.floor((max(x,u)+25)/24);a++)
        for(let b=Math.floor((min(z,v)-25)/24);b<=Math.floor((max(z,v)+25)/24);b++){
          const key=a*128+b;
          if(!grades.has(key))grades.set(key,[]);
          grades.get(key).push(section);
        }
    }
  }
  function roadBed(x,z,y){
    const nearby=grades.get(Math.floor(x/24)*128+Math.floor(z/24));
    if(!nearby)return y;
    let height=y;
    for(const s of nearby){
      if(height<=s.low)continue;
      const a=x-s.x,b=z-s.z,t=min(1,max(0,(a*s.dx+b*s.dz)*s.inv));
      const d=(a-s.dx*t)**2+(b-s.dz*t)**2;
      if(d<625){
        const grade=s.y+s.dh*t,delta=height-grade;
        if(delta<=0||.2025*d>=delta*delta)continue;
        const offset=sqrt(d);
        height=min(height,mix(y,grade+.45*offset,mix(s.start,s.end,t)*fade((25-offset)/12)));
      }
    }
    return height;
  }
  function bed(x,z){
    if(z>144){
      const shore=coast(x),d=z-shore;
      const bank=max(-5,min(1.1,d*.95));
      const foot=fade((z-214)/12);
      const hills=fade((z-226)/44)*(17.5+2.7*sin(x*.092)+2.1*sin(.11*z-.057*x)+cos(.23*z+.154*x));
      const bluff=fade((z-274)/33)*(8+4*cos(x*.085))+fade((abs(x)-118)/40)*fade((d-4)/16)*11;
      let y=bank+fade((d-6)/9)*(.92+.55*cos(.086*x)+.36*cos(.29*z))+
        foot*(.55*sin(.18*x+.08*z)+.66*cos(.118*x-.15*z))+hills+bluff;
      // A graded shelf for 昭忠祠 on 红石矶, and the small level clearing on
      // the back-hill ridge where 望姥亭 looks over the lake.
      if(x<-140&&x>-200&&z>228&&z<256){
        const k=fade((1.35-hypot((x+170)/13,(z-241)/9.5))/.45);
        y=mix(y,16.4+.42*(z-238),k);
      }
      // Keep the gateway and the stone lions on a common landing. The
      // old hillside rose through the panels and buried half the masonry.
      if(abs(x+170)<19&&z>245&&z<278){
        const k=fade((19-abs(x+170))/7)*fade((z-245)/4)*fade((278-z)/15);
        const grade=21.02+.16*(z-249)+.38*max(0,z-251);
        y=mix(y,min(y,grade),k);
      }
      if(abs(x)<20&&z>290&&z<318){
        const k=fade((1.4-hypot(x/14,(z-304)/7))/.5);
        y=mix(y,33.0,k);
      }
      y=mix(y,1.1,fade((d-.12)/1.5)*(1-fade((z-208)/4))*(1-fade((abs(x)-57)/6)));
      // The old beach meanders behind the new embankment. Join its
      // last paving row to the foot of the hill across the full entrance.
      if(z>=199&&z<227&&x>=-351&&x<=-118){
        const shelf=mix(1.1,max(1.1,y),fade((z-205)/14));
        y=mix(y,shelf,fade((z-199)/6)*fade((x+351)/9));
      }
      // Carry the upper square through the join to the old town. The
      // mainland grid has a row at 205 and columns at -48 and -36.
      if(x> -118&&x< -36&&z>=199&&z<248){
        const level=mix(1.1,jettyY(x),squareWeight(x));
        const shelf=mix(level,max(level,y),fade((z-205)/7));
        y=mix(y,shelf,fade((z-199)/6)*(1-fade((z-241)/7)));
      }
      // The bend on the east side of the pavilion is the level entrance.
      if(abs(x-3)<13&&abs(z-313)<9)
        y=mix(y,33,fade((9-abs(z-313))/6)*fade((13-abs(x-3))/8));
      y+=fade((z-313)/97)*(10+9*sin(x*.026)+6*cos(z*.054+x*.041));
      const keepSquare=fade((x+98)/9)*fade((-36-x)/10)*fade((235-z)/10);
      return d>2?mix(roadBed(x,z,y),y,keepSquare):y;
    }
    // Island terrain: 1:1 OSM shoreline (171 pts) + Terrarium DEM. No more
    // hand-placed seamounts; the three summits, saddle and coves come from
    // the surveyed height field (lake = 0, summit ~110 m).
    const r0=radius(x,z),sd=max(0,(1-r0)*438);
    let y=demAt(x,z)*fade(sd/9);
    // Level the north-west shoulder for 文峰塔 (DEM 102.9 m).
    y=mix(y,towerY,fade((32-hypot(x-towerX,z-centre))/17));
    // The abandoned hotel keeps its own shelf and drive court above the cove.
    const [hotelR,hotelD]=hotelPlan(x,z);
    const plot=min(max(abs(hotelR)/(hotel.w/2),abs(hotelD)/(hotel.d/2)),terrace(x,z)*.82,
      max(abs(hotelR-12)/112,abs(hotelD)/64));
    y=mix(y,hotelBase,fade((1.21-plot)/.28)*fade((1-r0)*23));
    if(abs(x-hotel.x)<100&&abs(z-hotel.z)<105){
      const [across,d]=courtPlan(x,z);
      if(d>44&&abs(across)<57){
        const edge=max(abs(across)-46,d-courtRim(across)-1);
        const shelf=mix(hotelBase,court.base-.12,fade((d-44)/10));
        y=mix(y,shelf,fade((9-edge)/9)*fade((1-r0)*28));
      }
    }
    // 姥山水库: the small reservoir west of the village (from the satellite).
    if(abs(x-pond.x)<20&&abs(z-pond.z)<16)y=mix(y,pondWater-1.05,fade((1.5-pondD(x,z))/.9));
    if(abs(x-tiger.x)<56&&abs(z-tiger.z)<51){
      const d=tigerD(x,z);
      const shelf=tiger.water-1.05+1.62*fade((d-.7)/.46);
      y=mix(shelf,y,fade((d-1.15)/1.19));
    }
    // Blend a level stone apron into each trail rather than burying the
    // uphill posts. Keep the old bamboo walk on its existing grade.
    if(abs(x+41)<16&&abs(z+453)<16)y=mix(40.2,y,fade((hypot(x+41,z+453)-5)/11));
    if(z< -124&&x> -274&&x<498)for(const rest of rests){
      const dx=x-rest[0],dz=z-rest[1];
      if(abs(dx)<24&&abs(dz)<24)y=mix(rest[2],y,min(1,max(0,(hypot(dx,dz)-4)/20)));
    }
    if(abs(x+120.65)<22&&abs(z-23.6)<20){
      const edge=max(abs(x+120.65)-9,abs(z-23.6)-7);
      y=mix(y,15.62,fade((11-edge)/11));
    }
    if(abs(x+444)<8&&abs(z+131.22)<9)
      y=mix(y,1.1,fade((8-abs(x+444))/5)*fade((9-abs(z+131.22))/6));
    // Open the sheltered cove to the lake. The breakwater supplies its
    // own board height. Grade a slip from the last dry bend to the cap.
    if(x> -329&&x< -183&&z< -620&&z> -735){
      const edge=-641+2.1*sin(.14*x)+.055*(x+280);
      const cut=fade((edge+16-z)/21)*fade((x+329)/21)*fade((-183-x)/32)*fade((z+735)/38);
      y=mix(y,-1.55,cut);
      const slip=fade((7-abs(x+300))/4)*fade((z+641)/5)*fade((-623-z)/11);
      y=mix(y,1.1,slip);
    }
    // The 1:1 DEM dips to 0.75 m right inside the landing apron, but the
    // planks are 1.1 m. Bring the first few metres of the village trail up
    // to the deck so walking off the board has no .35 m ledge (ParkRoute
    // reads a >.288 m step as a wall).
    if(z>62&&z<78&&abs(x)<10)
      y=mix(y,1.1,fade((78-z)/3)*fade((z-62)/4)*fade((10-abs(x))/5));
    // Lake pixels in the height raster frequently read as zero under
    // the footway. Raise just the existing land corridor and feather
    // the berm back down before the waterline.
    if(y<1.1&&sd>1){
      const t=fade((9-abs(verge(x,z)))/4)*fade((sd-1)/5);
      y+=t*(1.1-y);
    }
    if(x> -323&&x< -202&&z> -628&&z< -564)y=strandBed(x,z,y);
    if(sd>1&&y>0)y=mix(y,roadBed(x,z,y),fade((sd-1)/2));
    // East Ridge stop. The DEM falls 5 m across the width of this path.
    // Ease the crossfall at the bend, following the centreline elevation.
    // Use the same landing for the visible stones, walkers and scooter.
    if(abs(x-372)<14&&abs(z+269)<16){
      const dx=x-372,across=z+269+dx*(dx<0?45/106:40/98);
      const landing=fade((14-abs(dx))/8)*fade((10-abs(across))/7);
      y=mix(y,61.44+dx*.06,.84*landing);
    }
    // The sand spit rises through the landward half of the timber deck.
    // Seat its bearers without moving the shoreline, and join the old lane
    // on the inside of the bend. The ground grid here is sampled every 2 m.
    if(x< -388&&x> -430&&z> -298&&z< -275){
      const channel=fade((x+430)/6)*fade((-398-x)/2)*fade((5-abs(z+292))/3);
      y=mix(y,min(y,.71),channel);
      const apron=fade((x+401)/2)*fade((-388-x)/4)*fade((z+297)/3)*fade((-275-z)/5);
      y=mix(y,northGrade(z),apron);
    }
    if(abs(x-lakeRest.x)<6&&abs(z-lakeRest.z)<6)
      y=mix(y,lakeRest.y,fade((6-hypot(x-lakeRest.x,z-lakeRest.z))/2.2));
    return y;
  }
  // Pre-graded profiles are computed in scripts/laoshan-grades.cjs.
  // Preserve the deck edges, which have their own walking surface below.
  for(const row of LaoshanHeight.grades){
    const points=[];
    for(let j=0;j<row.length;j+=4)
      points.push([row[j]/100,row[j+1]/100,row[j+2]/1000,row[j+3]/27]);
    gradeRoad(points);
  }
  // Quays and fingers are shared by the visible deck and movement checks.
  // The 1:1 DEM lifts the shore into a 15 m hill at z=9, but the old 67 m
  // landing deck (z 9.5..76.5) stayed at 1.1 m: walkers sank under the
  // terrain and the 14 m jump at z=9 read as a ParkRoute.passage wall.
  // Keep the board only to the foot of the hill (z 64..76.5); the village
  // trail climbs the real grade above it.
  const decks=[[0,70.25,7,12.5]];
  decks.push([10.5,204,93,3],[0,79,86,5]);
  for(const side of [-1,1])decks.push([side*32,183.5,9,38],[side*32,162.5,24,4]);
  const harbourSteps=(x,z)=>x>=-48&&x< -36&&z>=201&&z<=205;
  const shrineDeck=(x,z)=>abs(z+131.22)<=3.38&&x>=-454&&x<=-444;
  const lakeDeck=(x,z)=>z>=80.5&&z<=91.2&&abs(x-20)<=(z>=84.8?4.2:1.32);
  const board=(x,z)=>shrineDeck(x,z)||lakeDeck(x,z)||onArm(x,z)||abs(z+292)<=1.75&&x<=-399&&x>=-431.25||abs(x)<=1.5&&(z>=79&&z<=94||z>=193&&z<=206)||
    (z>=9&&z<=208&&abs(x)<=57&&decks.some(([u,v,w,d])=>abs(x-u)<=w/2&&abs(z-v)<=d/2));
  const floor=(x,z)=>harbourSteps(x,z)?jettyY(x):board(x,z)?1.1:
    abs(x-hotel.x)<100&&abs(z-hotel.z)<105?hotelFloor(x,z):bed(x,z);
  function walkable(x,z){
    if(board(x,z)||harbourSteps(x,z))return true;
    // The rounded head of the small inlet clips the outer edge of the
    // paved turn. Permit the apron, keeping water outside it off limits.
    if(x>=-399&&x<=-392&&abs(z+292)<=1.99)return true;
    if(abs(x-pond.x)<20&&abs(z-pond.z)<16&&pondD(x,z)<1.03)return false;
    if(abs(x-tiger.x)<25&&abs(z-tiger.z)<23&&tigerD(x,z)<1.04)return false;
    if(z>=205&&z<=214&&x>=-342&&x<=-48)return true;
    if(z>144)return z>coast(x)+.45&&z<=430&&x>-353&&x<300;
    const r=radius(x,z);
    return r<.995&&bed(x,z)>.16;
  }
  // The first perches are framed by the departure pier. Further out there
  // are landing groups on both banks and along the route around the island.
  // The cormorant stays within the 29 m survey radius of the forward
  // observation deck on boarding, still ahead when the boat first stops.
  const posts=[[-6.85,1.05,190.05],[8.5,1.1,186],[-5,1.04,147.9],[9,1.08,157],
    [-6,1.03,170],[12,.73,138],[-8,1.1,125],[9,.78,113],[-6.8,.83,98],[11,.74,91]];
  // Real perches clear of the hulls, with matching caps and lake reflections.
  const covePosts=[[-182.3,1.14,-95],[-199,.94,-114],[-187,1.32,-83],[-212,1.05,-153],[-289,.89,-101],
    [-291,1.06,-649],[-278,1.32,-664],[-251,1.14,-667],[-239,.87,-656]];
  const low=[[-7.2,1.31,186.7],[9.45,1.35,194.3],[-6,.79,198.7],[8.9,.8,95.2],
    [4.8,1.43,86],[-7.6,.78,85.8],[-11,1.12,88.7]];
  const ducks=[[-7.4,0,191.1],[-8.65,0,187.8],[7.7,0,191.4],[7.8,0,178.5],
    [-8.45,0,177],[-7.73,0,164.2],[-7.42,0,155.1],[10,0,160],[-9.36,0,123],
    [11.38,0,121.5],[8,0,109],[10,0,99],[-6.7,0,93],[-8,0,105],[9,0,141]];
  const flats=[[-8.25,.03,195.2],[-12.2,.03,198.15],[13.2,.03,194.45],[-10,.03,89.8],
    [-15,.03,87.7],[10.3,.03,90.2],[15.6,.03,88.4]];
  for(let j=0;j<90;j++){
    const a=(j+.36)*PI/45;
    if(abs(a-PI/2)<.088)continue;
    for(const [group,angle,d,h] of [[posts,a,8.4,.83+.3*cos(j)],[low,a-.06,2.35,.76+.22*sin(j)],[ducks,a+.055,11.1,0],[flats,a+.027,4.7,.03]]){
      const [x,z]=islandPoint(angle,d);
      group.push([x,h,z]);
    }
  }
  for(let x=-121;x<=121;x+=22){
    if(abs(x)<18)continue;
    posts.push([x,.95,coast(x)-8.5]);
    low.push([x-5,1.22,coast(x-5)-2.9]);
    ducks.push([x+4,0,coast(x+4)-6.9],[x-7,0,coast(x-7)-10.2]);
    flats.push([x+7,.03,coast(x+7)-3.1]);
  }
  // 红石矶 west shore.
  for(const x of [-146,-168,-190,-212]){
    posts.push([x,.96,coast(x)-8.3]);
    low.push([x-5,1.22,coast(x-5)-2.9]);
    ducks.push([x+4,0,coast(x+4)-6.9],[x-7,0,coast(x-7)-10.2]);
    flats.push([x+7,.03,coast(x+7)-3.1]);
  }
  ducks.push([78,tiger.water,-389],[89,tiger.water,-386],[-275,0,-655]);
  const branches=[[1.83,72,1.97],[-2.44,61,2.6],[2.02,48,1.96],[-2.2,33,2.5],
    [2.45,20,1.83],[-2.12,11,2.04],[2.5,-5,2.2],[-2.2,-21,2.4],[2.25,-34,2.15],
    [-2,-48,1.95],[2.4,-63,2.3],[-2,-74.2,2.32],
    [-3.8,207.5,2.34],[3.5,208.4,1.92],[2.55,219,2.1],[-2.41,232,1.89],
    [2.35,247,2.4],[-2.11,256,2.7],[2.4,273,1.96],[-2.28,285,2.42]];
  for(let j=0;j<18;j++){
    const [x,z]=islandPoint((j+.2)*PI/9,-19);
    if(abs(x)>7)branches.push([x,z,1.91+.44*(1+sin(j))]);
  }
  for(const s of [-1,1]){
    for(const d of [16,36,55,69,86,96])branches.push([s*d,-1.45,2.25]);
    for(const d of [28,52,72,97,115]){
      const x=s*d;
      branches.push([x,coast(x)+8,2.1],[x,222.5,1.94],[x,261+5*cos(x*.041),2.46]);
    }
    for(const z of [234,244,269,282])branches.push([85.6*s,z,2.31]);
    for(const d of [25,49,69,107])branches.push([d*s,281,2.2],[(d+6)*s,275,2.56]);
    for(const z of [-39,38])branches.push([28*s,z,2.45],[43*s,z+5,2.08],[54*s,z-12,2.4]);
  }
  // Perches at the 2.0 landmarks: the old 槐荫 tree at 圣妃庙, willows round
  // 南塘, the pines at 昭忠祠/听涛台 and the ridge trees at 望姥亭.
  for(const b of [
    [30.4,44.6,2.7],[56.6,43.2,2.8],[47.2,27.6,2.6],[36.4,28,2.5],[57,33,2.4],[29.2,36.2,2.5],[57.4,52.6,2.4],[34.6,52.8,2.4],[50.5,45.4,6.6],
    [-71,44,2.6],[-55,44,2.5],[-59,49,2.5],[-87,48,2.4],[-93,64,2.4],[-78,67,2.5],[-56,24,2.4],
    [-187.4,234.6,2.6],[-155.6,233.8,2.5],[-189.6,247.2,2.6],[-151.8,246.4,2.5],[-191,258,2.6],[-158,263,2.6],[-183,266.4,2.5],
    [-193.6,212.6,2.5],[-212.8,214,2.6],[-206.2,224.4,2.5],[-189.6,221,2.4],[-215,229,2.5],
    [-10,298,2.6],[14,298,2.5],[-16,309.2,2.7],[16,309.4,2.6],[-28,296.2,2.4],[28,296.2,2.4],[-36,305.2,2.5],[36,305.2,2.5],[-22,301.4,2.3],[23,303.4,2.3]
  ])branches.push(b[1]>144?b:b[0]>0?[b[0]-410,b[1]-460,b[2]]:[b[0]-188,b[1]-630,b[2]]);
  for(const group of [posts,low,ducks,flats]){
    for(const p of group)if(board(p[0],p[2]))p[0]+=Math.sign(p[0])*13;
  }
  for(let x=-330;x<298;x+=24){
    if(x>=-218&&x<=124)continue;
    posts.push([x,1,coast(x)-9]);ducks.push([x+2,0,coast(x+2)-12]);
    flats.push([x-4,.03,coast(x-4)-4]);low.push([x-6,1,coast(x-6)-6]);
  }
  for(let x=-332;x<296;x+=28){
    branches.push([x,376+12*sin(x*.024),2.3]);
    if(x< -220||x>130)branches.push([x,229,2.4],[x,264+5*cos(x*.041),2.5]);
  }
  for(let x=-557;x<=557;x+=45)for(const z of [-350,-586,-157]){
    if(radius(x,z)<.94&&!inPlot(x,z)&&abs(x)>18)branches.push([x,z,2.6]);
  }
  for(let z=-755;z< -80;z+=25)if(abs(z-centre)>20)branches.push([3,z,2.3],[-4,z+7,2.6]);
  const villageLot=(x,z)=>(x<4&&x> -231&&z< -128&&z> -682)||(x< -250&&x> -430&&z< -78&&z> -310);
  const trees=branches.filter(([x,z])=>!visitor(x,z)&&!inRest(x,z)&&!villageLot(x,z)&&!inPlot(x,z)&&!board(x,z)&&!tigerBank(x,z)&&bed(x,z)>.55)
    .map(([x,z,h])=>[x,bed(x,z)+h,z]);
  for(const line of lanes)for(const [x,z] of line)for(const k of [-7,7]){
    const y=bed(x+k,z+4);
    if(y>1&&!visitor(x+k,z+4)&&!inRest(x+k,z+4)&&!tigerBank(x+k,z+4)&&!inPlot(x+k,z+4)&&!templeCourt(x+k,z+4)&&hypot(x-towerX,z-centre)>22)
      trees.push([x+k,y+2.6,z+4]);
  }
  for(const [x,z] of [[towerX-22,-401],[towerX-18,-380],[towerX-13,-377],[towerX-10,-413]])
    trees.push([x,bed(x,z)+2.9,z]);
  for(const x of [62,82,132,150])trees.push([x,bed(x,-707)+2.4,-707]);
  function spots(id,wet=[0,6,7,8,15,16,17,24,25,26,29].includes(id)){
    // Both the low group and the drying posts are rooted in open water.
    // Visitors can share those birds' models while requiring a dry branch.
    if(!wet)return trees;
    if(id===7||id===8)return ducks;
    if(id===6||id===15||id===26||id===29)return posts;
    if([16,17,24,25].includes(id))return flats;
    if(id<=2||id===9)return low;
    return trees;
  }

  // Phoenix promontory is in mainland world coordinates even where
  // its seawall projects past the open-water boundary of the old port.
  // Phoenix Rock. Mirrored metre offsets from the common vertices of
  // OSM ways 416999151 / 684317476 (© OpenStreetMap contributors, ODbL).
  // The west wall of the library turns into the paved square. Follow the
  // short return seen from the lake, not the building's inland outline.
  const sections=[
    [-159.3,-132.7,-122.7],[-157.5,-140.3,-116.3],[-156.3,-142.1,-112],
    [-153.4,-146.5,-105.7],[-152.4,-147.4,-103.5],[-142.2,-156.3,-103.4],
    [-139.2,-158.9,-103.4],[-124.8,-156.6,-103.6],[-120,-161,-103.6],
    [-114.3,-161,-103.7],[-104,-159,-103.4],[-95.5,-159,-103.1],
    [-85.4,-159,-103.7],[-82.2,-159,-104.6],[-81,-159,-104.98],
    [-80.2,-159,-105.1],[-77,-159,-104.65],[-73,-160,-101.8],[-70,-166,-98.2],[-66,-170,-94],
    [-58,-179,-92],[-23,-205,-85],[55,-262,-69],[118,-309,-57],
    [140,-325,-53],[150,-332,-51],[162,-341,-45.5],[185,-350,-45.5],[201,-350.8,-48],[205,-351,-48]
  ];
  const capeOutline=sections.map(([z,x])=>[x,z]).reverse().concat(sections.map(([z,,x])=>[x,z]));
  function edge(z,side){
    let i=1;
    while(i<sections.length-1&&sections[i][0]<z)i++;
    const a=sections[i-1],b=sections[i];
    return mix(a[side],b[side],(z-a[0])/(b[0]-a[0]));
  }
  const cape=(x,z)=>z<=205&&z>=sections[0][0]&&x>=-351&&x<=-45.5&&x>=edge(z,1)&&x<=edge(z,2);
  // Side pier runs east from the lakeside road, clear of both ferry tracks.
  const sidePier=(x,z)=>x>=-77&&x<=-2&&abs(z-27)<=(x>=-41?4.5:1.85);
  const pierY=x=>3.95-2.75*min(1,max(0,(x+75)/34));
  const capeY=(z,x=-131)=>z<=140?rampFoot:
    mix(1.1+2.85*fade((162-z)/22),landingY(z),squareWeight(x));
  const promenadeX=z=>-64.9+.194*(z-140);
  for(const group of [posts,low,ducks,flats]){
    for(let i=group.length-1;i>=0;i--){
      // Shift wildlife, including solid mooring posts, clear of the
      // wider west berth and the two approaches. Retain all species.
      const site=group[i];
      if(site[2]>=82&&site[2]<=202&&site[0]<0&&site[0]> -11.5)site[0]-=6.9;
      const [x,,z]=site;
      if(cape(x,worldZ(z))||board(x,z)||bed(x,z)>waterAt(x,z)+.01||z<144&&z>82&&abs(x)<5.9)group.splice(i,1);
    }
  }
  const all=[...posts,...low,...trees];
  const coordinates=new Map([trees,posts,low,ducks,flats,all].map(group=>
    [group,group.map(([x,y,z])=>[x,y,worldZ(z)])]));
  for(const group of [posts,all])for(const [x,y,z] of covePosts)coordinates.get(group).push([x,y,worldZ(z)]);
  // Use real branch tips at the pavilion. These trees render with the
  // village so changing their number cannot reseed the island forest.
  const pavilionTrees=[[-254,-289,1.58,-.35],[-255,-281,1.32,-.73],[-250,-294,-1.43,.66],
    [-239,-296,1.47,.28],[-246,-277,.88,-1.31],[-242,-276,1.35,-.55]].map(([x,z,a,b])=>
      [x,z,[x+a,bed(x,z)+2.7,z+b]]);
  for(const list of [trees,all])for(const [,,[x,y,z]] of pavilionTrees)
    coordinates.get(list).push([x,y,worldZ(z)]);
  // The market approach has two shaded bays with a path between them.
  const carParks=[[-181,179],[-233,179]];
  // Store the new district in world coordinates. Negative Z on the
  // peninsula belongs to the mainland, not the far side of the crossing.
  const cords=[-5,46,71,104,159];
  const cordHeight=(z,j)=>capeY(z)+5.36-1.14*sin(PI*j/12);
  const lookouts=carParks.map(([x,z])=>[x+19,4.15,z+12]);
  for(const z of cords)for(const j of [3,9])
    lookouts.push([-136.7+j*.95,cordHeight(z,j)+.025,z]);
  // Lamppost crossarms along both shop fronts and the lakeside court.
  const lamps=[];
  for(const z of [-39,-8,22,53,87,121,153,180])for(const side of [1,2]){
    if(side===2&&z>=140)continue;
    const x=edge(z,side)+(side===1?5.2:-4),sign=side===1?1:-1;
    lamps.push([x,z,sign]);
    lookouts.push([x+sign*.78,capeY(z)+3.65,z]);
  }
  for(const z of [158,174,191]){
    const x=edge(z,2)-1.6;
    lamps.push([x,z,-1]);lookouts.push([x-.78,squareY+3.65,z]);
  }
  // Two lamp arms mark the foot of the stairs. Birds can land on either.
  for(const sign of [-1,1]){
    const x=promenadeX(136)-sign*7.7;
    lamps.push([x,136,sign]);lookouts.push([x+sign*.78,capeY(136)+3.65,136]);
  }
  // Land on the raised ridge tiles at the gate facing the square.
  for(const x of [-145.1,-140.9])lookouts.push([x,capeY(-102)+10.12+.277,-102]);
  for(const x of [-144,-115.05])lookouts.push([x,5.03,-149]);
  // Weathered mooring stakes stay out of the passenger fairway and
  // have actual caps at the same elevations used by the shore birds.
  const moorings=[];
  for(const z of [-138,-114,-94,-73,-35,7,39,63,105,141]){
    for(const side of [1,2]){
      const x=edge(z,side)+(side===1?-9:z>=-127&&z<=-90?14:8),y=.92+.15*cos(z*.2);
      const p=[x,y,z];
      moorings.push(p);coordinates.get(posts).push(p);coordinates.get(all).push(p);
    }
  }
  const hotelPosts=[[-10,54],[11,46],[16,54],[-12,40],[-31,56],[24,38]];
  for(const r of [-27,-12,12,27]){
    const [x,z]=courtPoint(r,courtRim(r)-.83);
    hotelPosts.push([x-hotel.x,z-hotel.z]);
  }
  for(const [dx,dz] of hotelPosts){
    const x=hotel.x+dx,z=hotel.z+dz;
    lookouts.push([x,floor(x,z)+1.92,worldZ(z)]);
  }
  for(const list of [trees,all])coordinates.get(list).push(...lookouts);
  // The two harbour frames must never repeat halfway across open water.
  const surface=(fn,water,extension,pier=extension)=>(x,z)=>cape(x,z)?extension(x,z):
    sidePier(x,z)?pier(x,z):
    z>=144?fn(x,z):z<144-gap?fn(x,z+gap):water;
  const lakeDoor={x:-119,z:-144.3,half:3.45,width:4.12,step:.13,depth:.42,steps:5};
  function paved(x,z){
    const a=lakeDoor;
    if(abs(x-a.x)>a.width*.5||abs(z-a.z)>a.half+a.depth*a.steps)return capeY(z,x);
    return rampFoot+a.step*(a.steps-max(0,Math.ceil((abs(z-a.z)-a.half)/a.depth)));
  }
  // Scattered rest sites alongside the channel support real photographable
  // birds in addition to the overflying flock. Leave both routes clear.
  const channel=[];
  for(let i=-1;i<23;i++){
    const x=(i%2?10:-17)+3*sin(i*2.3),z=i===-1?106:45-i*124;
    if(i===0)continue;
    const point=[x,1.08,z];
    channel.push(point);coordinates.get(posts).push(point);coordinates.get(all).push(point);
    coordinates.get(ducks).push([x+2.8,0,z-4],[x-2.4,0,z+3]);
  }
  // Working pier, open sight lines on each side of the fairway.
  const landingPosts=[[7,1.22,37.2],[16,1.08,38.8],[-48,1.1,12],[-18,1.14,3]];
  channel.push(...landingPosts);
  for(const list of [posts,all])coordinates.get(list).unshift(...landingPosts);
  coordinates.get(ducks).unshift([5,0,44],[-18,0,5],[-43,0,15]);
  // The whole headland is walkable and its generic path distance is zero.
  // Cars use the actual market streets, ramp, harbour approach and parking
  // aisles. Keep the courtyard steps, planters and inland slope off limits.
  function capeLane(x,z){
    return z>=-66&&z<=205&&abs(x+131)<=3.68||
      z>=-66&&z<=205&&abs(x-promenadeX(z))<=(z>=140&&z<=150?2.14:5.85)||
      abs(z-27)<=1.85&&x>=-131||abs(z-195)<=3.85&&x>=-262.5&&x<=-50||
      abs(z-205)<=1.83&&x>=-131&&x<=-48||
      carParks.some(([u,v])=>abs(x-u)<=20.5&&abs(z-v)<=12.7||abs(x-u)<=3.7&&z>v&&z<=v+15.55);
  }
  function landLane(x,z){
    if(harbourSteps(x,z))return false;
    if(z<144&&abs(x-hotel.x)<100&&abs(z-hotel.z)<107){
      const [r,d]=courtPlan(x,z),u=abs(r)-court.half,v=court.bend-d;
      if(u<=0&&d>=lobby.back&&d<lobbyTop)return false;
      if(u<=0&&abs(d-court.bend+court.radius)<=court.width||
        u>=0&&v>=0&&abs(hypot(u,v)-court.radius)<=court.width)return true;
    }
    return path(x,z,false,true)<=1.83;
  }
  const driveLane=surface(landLane,false,capeLane,()=>true);
  const surfaceWalk=surface(walkable,false,()=>true);

  // Snapshot a fixed set of footprints. Later plantings must not affect
  // the placement rules of earlier passes. Use the same test for walking.
  function footprints(list){
    const grid=new Map(),key=(i,j)=>i*8192+j;
    for(const o of list){
      for(let i=Math.floor((o.x-o.r)/12);i<=Math.floor((o.x+o.r)/12);i++)
        for(let j=Math.floor((o.z-o.r)/12);j<=Math.floor((o.z+o.r)/12);j++){
          const k=key(i,j);
          if(!grid.has(k))grid.set(k,[]);
          grid.get(k).push(o);
        }
    }
    return (x,z,r)=>{
      for(let i=Math.floor((x-r)/12);i<=Math.floor((x+r)/12);i++)
        for(let j=Math.floor((z-r)/12);j<=Math.floor((z+r)/12);j++){
          const bucket=grid.get(key(i,j));
          if(bucket)for(const o of bucket)if((o.x-x)**2+(o.z-z)**2<(o.r+r)**2)return true;
        }
      return false;
    };
  }
  function create(scene,images){
    let seed=76453;
    const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const mobile=matchMedia('(pointer:coarse)').matches;
    const obstacles=[],occluders=[],maps=[];
    const shoreline={halls:[],boats:[]};
    function texture(source){
      const t=new T.Texture(source);maps.push(t);t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.anisotropy=mobile?2:4;t.needsUpdate=true;return t;
    }
    function canvas(w,h){
      const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d');
    }
    function swatch(x,y){
      const detail=images['shushan-detail'],n=detail.width/2,g=canvas(n-6,n-6);
      g.drawImage(detail,-n*x-3,-n*y-3);return texture(g.canvas);
    }
    const rock=swatch(1,0),oak=swatch(0,0),soil=swatch(1,1),leaf=texture(images.bough);
    const sun=new T.DirectionalLight(0xffe8bf,3.42);
    const solar=sunDirection(),rippleTime={value:0};
    sun.target.position.set(-90,0,32);
    sun.position.copy(sun.target.position).addScaledVector(solar,365);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1024:2048);
    Object.assign(sun.shadow.camera,{left:-260,right:260,top:192,bottom:-192,near:10,far:695});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00017;sun.shadow.normalBias=.025;
    scene.add(sun,sun.target,new T.HemisphereLight(0xcceaff,0x8ca7a6,2.08));
    scene.fog=new T.FogExp2(0x8cc5d4,.000177);

    // Keep the sky and distant hills at infinity. Only the upper, clouded
    // portion of the panorama is used. The coast below comes from this map.
    const sky=new T.Mesh(new T.SphereGeometry(120,36,18),new T.ShaderMaterial({
      uniforms:{pan:{value:texture(images.mountsky)},cloudField:{value:Patina.texture(T,maps)},
        sun:{value:solar},clock:rippleTime},
      side:T.BackSide,depthWrite:false,
      vertexShader:`
        varying vec3 ray;
        void main(){
          ray=position;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position.z=gl_Position.w;
        }
      `,
      fragmentShader:`
        varying vec3 ray;
        uniform sampler2D pan;
        uniform vec3 sun;
        uniform float clock;
        ${Patina.daylight(1)}
        void main(){
          vec3 d=normalize(ray);
          float angle=atan(d.x,-d.z),elevation=asin(d.y);
          float h=elevation+cameraPosition.y*.000084;
          float a=length(d-sun);
          vec2 uv=vec2(.864+.19*sin(angle),clamp(.60+.73*elevation,.6,.998));
          vec3 c=texture2D(pan,uv).rgb;
          c=daylight(c,d,sun,clock);
          // A cooler tract of sky over the western shore; the warm light
          // is strongest around the sun, not a stripe around the horizon.
          float warm=exp(-2.74*a);
          vec3 air=mix(vec3(.53,.812,.847),vec3(1.,.786,.442),min(1.,warm*2.04));
          c=mix(c,air,.98*(1.-smoothstep(.002,.136,elevation)));
          c=mix(c,vec3(1.,.926,.715),.76*exp(-9.*a));
          c+=vec3(.33,.231,.115)*exp(-28.*a)+vec3(1.,.969,.891)*(1.-smoothstep(.011,.013,a));
          if(h<.088){
            vec3 glow=vec3(.347,.176,.045)*warm;
            for(int i=0;i<4;++i){
              float j=float(i);
              float s=angle+j*1.91;
              float crest=.056-j*.015+.013*sin(s*8.)+.008*cos(s*17.)+
                .005*sin(s*29.)+.003*sin(s*46.)+.0015*sin(s*108.);
              crest*=.39+.49*smoothstep(-.3,.9,d.z);
              vec3 tint=mix(vec3(.413,.656,.752),vec3(.125,.361,.464),j/3.);
              // Leave luminous lake mist between the foothills.
              float mist=smoothstep(.002,.037,crest-h);
              c=mix(c,mix(tint+glow,air,.39*mist),.82*(1.-smoothstep(crest-.001,crest+.0008,h)));
            }
          }
          c=mix(c,vec3(.341,.622,.714)+vec3(.197,.1,.026)*warm,.76*(1.-smoothstep(-.005,.013,h)));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }
      `
    }));
    // Draw at the far plane after land and the opaque lake surface.
    sky.frustumCulled=false;sky.renderOrder=3;scene.add(sky);

    // Dense, low lake air fades the opposite bank before the distant
    // mountains. Reuse the vertex fog varying so the arch, trees and land
    // agree at both levels of detail. The first 60 metres stay untouched.
    function lakeAir(shader){
      shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',`#include <fog_vertex>
        #ifdef USE_FOG
          float shoreMist=.8*vFogDepth+clamp(5.*vFogDepth-300.,0.,1620.);
          vFogDepth=max(vFogDepth,min(2630.,shoreMist));
        #endif`);
    }
    // Static meshes are batched by material instead of uploading a draw for
    // each plank, roof tile or twig. Keep aiming raycasts off the decoration.
    function geometry(b){
      const g=new T.BufferGeometry();
      for(const [name,values] of [['position',b.p],['normal',b.n],['uv',b.u],['color',b.c]])
        if(values?.length)g.setAttribute(name,new T.Float32BufferAttribute(values,name==='uv'?2:3));
      if(b.flex)g.setAttribute('flex',new T.Uint8BufferAttribute(b.flex,1,true));
      g.setIndex(b.i);if(!b.n?.length)g.computeVertexNormals();
      g.computeBoundingSphere();
      return g;
    }
    const batches=[];
    function batch(map,block=false,cast=true,light=0){
      const b={p:[],n:[],c:[],u:[],i:[],map,block,cast,light};batches.push(b);return b;
    }
    const solids=batch(null,true),trim=batch(),glow=batch(null,false,false,0x653010);
    const stones=batch(rock,true),wood=batch(oak,true),stems=batch(oak),plaster=batch(null,true);
    const up=new V(0,1,0),tmp=new V(),rgb=new T.Color(),dummy=new T.Object3D();
    const cube=new T.BoxGeometry(),cone=new T.CylinderGeometry(.61,1,1,6,1,true);
    const tube=new T.CylinderGeometry(1,1,1,5,1,true);
    const cyl=new T.CylinderGeometry(1,1,1,7),leafcard=new T.PlaneGeometry(1,1);
    const stone=new T.DodecahedronGeometry(.5,0);
    // Separate material batches on opposite shores so the renderer can
    // cull each district and the raycaster can skip the other shore.
    let onCape=false;
    function stamp(b,g,tint,k=1){
      if(!onCape&&(g.userData?.roofZ??dummy.position.z)<144){
        if(!b.island){
          b.island=batch(b.map,b.block,b.cast,b.light);
          b.island.source=b;
          if(b.flex)b.island.flex=[];
        }
        b=b.island;
      }
      const {position:p,normal:n,uv}=g.attributes,base=b.p.length/3;
      rgb.set(tint).multiplyScalar(k);
      dummy.updateMatrix();
      for(let j=0;j<p.count;j++){
        tmp.fromBufferAttribute(p,j).applyMatrix4(dummy.matrix);
        b.p.push(tmp.x,tmp.y,tmp.z);
        tmp.fromBufferAttribute(n,j).divide(dummy.scale).normalize().applyQuaternion(dummy.quaternion);
        b.n.push(tmp.x,tmp.y,tmp.z);
        b.c.push(rgb.r,rgb.g,rgb.b);
        if(b.flex)b.flex.push(p.count===3?min(255,Math.round(119*p.getY(j)*dummy.scale.y)):119);
        if(b.map)b.u.push(uv.getX(j),uv.getY(j));
      }
      if(g.index)for(const i of g.index.array)b.i.push(base+i);
      else for(let i=0;i<p.count;i++)b.i.push(base+i);
    }
    function put(b,g,x,y,z,w,h,d,tint,angle=0,k=1,pitch=0){
      dummy.position.set(x,y,z);dummy.rotation.set(pitch,angle,0,'YXZ');dummy.scale.set(w,h,d);
      stamp(b,g,tint,k);
    }
    const box=(b,...args)=>put(b,cube,...args);
    function bar(b,a,c,r,tint,taper=false){
      const v=new V(...a),w=new V(...c);
      dummy.position.lerpVectors(v,w,.5);
      dummy.scale.set(r,v.distanceTo(w),r);
      dummy.quaternion.setFromUnitVectors(up,w.sub(v).normalize());
      stamp(b,taper?cone:tube,tint);
    }
    function install(g,m,cast=true,block=true){
      const mesh=new T.Mesh(g,m);
      mesh.castShadow=cast;mesh.receiveShadow=true;
      if(block)occluders.push(mesh);
      scene.add(mesh);
      return mesh;
    }
    // Only short distances are needed to paint paths and clear vegetation.
    const nearPath=(x,z,throughOnly)=>min(10,path(x,z,throughOnly,true));
    // Moss, mineral shore, stone paths and a small switchback ring trail.
    const groundMap=texture(images['moss-small']),duff=groundLitter(1,texture);
    // Red holds mapped woodland, green the shade of actual trees. One
    // static lookup spans the island, with no shadow cameras or tile seams.
    const cover=canvas(1024,768);
    cover.fillStyle='#000';cover.fillRect(0,0,1024,768);
    cover.setTransform(1024/1440,0,0,768/1120,560*1024/1440,970*768/1120);
    for(const rings of forestRings){
      cover.beginPath();
      for(const ring of rings){
        cover.moveTo(...ring[0]);
        for(const p of ring)cover.lineTo(...p);
        cover.closePath();
      }
      cover.fillStyle='#ff0000';cover.fill('evenodd');
      cover.lineWidth=5;cover.strokeStyle='#800000';cover.stroke();
    }
    const penumbra=canvas(32,32),shadeFall=penumbra.createRadialGradient(16,16,0,16,16,16);
    shadeFall.addColorStop(0,'#00ff00');shadeFall.addColorStop(.5,'#009000');shadeFall.addColorStop(1,'#000000');
    penumbra.fillStyle=shadeFall;penumbra.fillRect(0,0,32,32);
    cover.globalCompositeOperation='lighter';
    const stampCanopy=(x,z,h)=>{
      if(z<144)cover.drawImage(penumbra.canvas,x-.8*h,z-.4*h,h*1.25,h*1.31);
    };
    const islandCover=texture(cover.canvas);
    islandCover.colorSpace=T.NoColorSpace;islandCover.flipY=false;islandCover.anisotropy=1;
    islandCover.wrapS=islandCover.wrapT=T.ClampToEdgeWrapping;
    // A skirt of wooded ridges continues beyond the two walking boundaries.
    // Only the region outside the navigable strip is lifted past bed(x,z).
    function relief(x,z){
      if(z<180)return bed(x,z);
      const hills=fade((z-395)/160)*(18+14*cos(x*.013)+11*sin(.028*z+.024*x));
      const inland=bed(x,z)+hills;
      const coastFade=fade((abs(x+20)-370)/840);
      const outcrop=coast(x)+56*sin(x*.012)+65*cos(x*.0063)+39;
      const high=fade((z-outcrop)/210)*(45+23*sin(x*.005+z*.012)+14*cos(x*.021-z*.006));
      return mix(inland,high+min(2,max(-6,(z-outcrop)*.13)),coastFade);
    }
    // The Terrarium lake is stored as height 0, the same elevation as the
    // water plane. It is not underwater depth. Keep those cells (and the
    // zero-height ring just outside the island coast) just below the
    // surface, otherwise the rectangular terrain tiles z-fight with the
    // lake and flash as a grid during motion.
    function terrainRelief(x,z){
      const y=relief(x,z);
      return y<=0?min(y,-.8):y;
    }
    const inlandMeshes=[],isletMeshes=[],patches=[];
    // Horizontal cuts through the actual, continuous island terrain. A 20 m
    // interval stores the lowest vertex on that edge (including both ends).
    const ridges=[-138,-258,-378,-498,-618].map(z=>({
      z:worldZ(z),low:new Float32Array(70).fill(-Infinity)
    }));
    // Each yard is painted on the same relief as the walking surface.
    // Red blends in paving, green carries contact shade. Only the terrain
    // tiles around the village sample it, even on a full-lake view.
    const yards=canvas(640,1024),yardMap=texture(yards.canvas);
    yardMap.flipY=false;yardMap.colorSpace=T.NoColorSpace;
    yardMap.wrapS=yardMap.wrapT=T.ClampToEdgeWrapping;yardMap.anisotropy=1;
    yards.fillStyle='#000';yards.fillRect(0,0,640,1024);
    // The western houses extend to x=-397. Clamping at -344 smeared
    // one column of paving and wall shade across the rest of the cove.
    const yardLeft=424,yardWidth=yardLeft+56;
    yards.setTransform(640/yardWidth,0,0,1.6,yardLeft*640/yardWidth,710*1.6);
    yards.lineCap=yards.lineJoin='round';
    function paintLane(line,width,color){
      yards.strokeStyle=color;yards.lineWidth=width;yards.beginPath();
      for(const [x,z] of line)yards.lineTo(x,z);
      yards.stroke();
    }
    const villageShader=`
      vec2 m=vMapUv/.28;
      vec3 lot=texture2D(yardMap,(m+vec2(${yardLeft}.,710.))/vec2(${yardWidth}.,640.)).rgb;
      // Leave a worn dirt tread where the old boat track narrows over
      // the spit. Paving the whole strand made an abrupt white dead end.
      lot.r*=1.-(1.-smoothstep(-408.,-392.,m.x))*(1.-smoothstep(4.,11.,abs(m.y+288.)));
      vec3 stone=texture2D(flagging,vMapUv*.54).rgb*vec3(.87,.95,1.);
      stone*=.72+.56*mottling+.35*grit.g;
      stone=mix(stone,gravel,.34*(1.-lot.r));
      if(lot.b>.01){
        float w=m.x+80.-(m.y+333.)*(m.y< -333.?16./129.:-8./129.);
        vec2 at=vec2((m.y+.125*w)*.117,w*.147);
        vec3 slate=texture2D(flagging,at).rgb*vec3(.51,.56,.61);
        stone=mix(stone,slate*(1.-.24*smoothstep(1.68,1.77,abs(w))),lot.b);
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,stone*(.76+.32*vColor.b),lot.r)*(1.-lot.g*.74);
    `;
    // Wet sand follows the water. Keep the paved slip clear without
    // laying a second surface over the bank or sampling another map.
    const sandShader=`
      float depth=edge+13.;
      float grain=dot(path,vec3(.24,.55,.21));
      float dry=smoothstep(.3,3.6,depth+2.6*(grain-.32)+.29*sin(m.x*.83));
      float upper=7.1+1.25*sin(m.x*.217)+.42*sin(m.x*.54)+4.3*(grain-.3);
      float lobe=1.-smoothstep(7.,24.,abs(m.x+273.));
      float beach=smoothstep(-324.,-301.,m.x)*(1.-smoothstep(-205.,-173.,m.x))
        *(1.-smoothstep(upper-1.5,upper+1.1,depth-1.4*lobe))*smoothstep(-4.,0.,depth)
        *(1.-smoothstep(.04,.86,lot.r));
      vec3 sand=mix(vec3(.168,.104,.056),vec3(.565,.397,.246),dry);
      sand*=.59+.96*grain+.4*grit.r;
      diffuseColor.rgb=mix(diffuseColor.rgb,sand*(.69+.39*vColor.b)*(1.-.73*lot.g),beach);
    `;
    const southBay=(x,z)=>z===-738&&(x===-420||x===-280);
    const fineBank=(x,z)=>southBay(x,z)||
      x===-280&&z===-258||x===-140&&z===-498||x===0&&(z===-378||z===-498||z===-978);
    // The ring road is painted directly on the terrain. Follow the
    // rendered SW–NE triangle split, including welded 2 m / 4 m seams.
    const walkTiles=new Map();
    function terrainBed(x,local){
      const z=worldZ(local);
      const group=walkTiles.get(Math.floor(x/128)*1024+Math.floor(z/128));
      if(group)for(const {p,x0,z0,nx,nz,dx,dz} of group){
        const u=(x-x0)/dx,v=(z-z0)/dz;
        if(u<0||v<0||u>nx||v>nz)continue;
        const i=min(nx-1,Math.floor(u)),j=min(nz-1,Math.floor(v)),a=u-i,b=v-j;
        const k=(j*(nx+1)+i)*3+1,h=p[k],east=p[k+3],south=p[k+3*(nx+1)];
        const y=a+b<=1?h*(1-a-b)+east*a+south*b:
          east*(1-b)+south*(1-a)+p[k+3*(nx+2)]*(a+b-1);
        // Retain the narrow dry edge at the waterline.
        return y<=0?max(y,bed(x,local)):y;
      }
      return bed(x,local);
    }
    const terrainAt=surface((x,z)=>harbourSteps(x,z)?jettyY(x):board(x,z)?1.1:
      abs(x-hotel.x)<100&&abs(z-hotel.z)<105?hotelFloor(x,z,terrainBed):terrainBed(x,z),-5,paved,pierY);
    function terrain(x0,z0,nx,nz,dx,dz){
      const bay=southBay(x0,z0),fine=fineBank(x0,z0);
      const b={p:[],u:[],c:[],i:[]},stride=nx+1,roadUV=[];
      for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
        const x=x0+dx*i,z=z0+dz*j,idx=j*stride+i;
        let y=terrainRelief(x,z);
        // Match the outer 4 m grid along a fine tile's boundary.
        if(z0<144&&dx===2){
          if((i===0||i===nx)&&j%2)y=(terrainRelief(x,z-2)+terrainRelief(x,z+2))/2;
          if((j===0||j===nz)&&i%2)y=(terrainRelief(x-2,z)+terrainRelief(x+2,z))/2;
        }
        if(z0<144)roadUV.push(verge(x,z));
        const p=nearPath(x,z);
        // The finer quay grid must not reseed the cottages or the forest.
        const extra=fine&&(i%2||j%2)||x0===-280&&z0===102;
        const wear=extra?.5+.5*cos(idx*41):random();
        let trail=max(fade((2.45-p-.19*wear)/1.36),fade((5.3-hypot(x-towerX,z-centre))/1.44));
        let meadow=fade((1.99-y)/1.35)*(1-trail);
        let tone=.68+(extra?.5+.5*sin(idx*29):random())*.22+.12*cos(.58*x+.68*z)+.09*sin(.17*x-.22*z);
        // Baked contact and broken ground under the old hotel. This also
        // works when the real-time shadow camera is on the opposite shore.
        if(abs(x-hotel.x)<117&&abs(z-hotel.z)<75){
          const dist=foundationDistance(x,z),wear=.19*cos(1.14*x+z)+.12*sin(x-z*.68);
          const approach=abs(x-hotel.x-2)+max(0,hotel.z+24-z);
          const apron=fade((10-dist+wear*9)/9);
          tone*=.42+.58*fade((dist+2)/8);
          meadow=max(meadow,apron*(.58+wear),.93*fade((1.08-terrace(x,z))/.18));
          trail=max(trail,.58*fade((8-approach+wear*4)/5));
        }
        if(abs(x-hotel.x)<115&&abs(z-hotel.z)<106){
          const [r,d]=courtPlan(x,z);
          if(d>39&&abs(r)<80){
            const dry=fade((d-39)/9)*fade((81-abs(r))/15)*fade((y-2)/5);
            meadow=max(meadow,dry*(.5+.16*sin(x*.56+z*.28)));
            tone*=1-dry*(.14+.08*sin(x*.61-z*.4));
          }
        }
        b.p.push(x,y,z);b.u.push(x*.28,z*.28);b.c.push(trail,meadow,tone);
        if(i<nx&&j<nz)b.i.push(idx,idx+stride,idx+1,idx+1,idx+stride,idx+stride+1);
      }
      const ridge=ridges.find(r=>r.z===z0-gap);
      if(ridge)for(let i=0;i<nx;i+=20/dx){
        let low=Infinity;
        for(let j=i;j<=i+20/dx;j++)low=min(low,b.p[3*j+1]);
        ridge.low[(x0+dx*i+560)/20]=low;
      }
      const village=x0<56&&(x0>=-280||x0===-420)&&z0< -70&&z0+nz*dz> -710;
      const road=roadUV.some(d=>abs(d)<8);
      const island=z0<144;
      const m=new T.MeshLambertMaterial({vertexColors:true,map:groundMap});
      m.customProgramCacheKey=()=>'chaohu-relief-'+island+'-'+village+'-'+road+'-'+bay;
      m.onBeforeCompile=shader=>{
        lakeAir(shader);
        shader.uniforms.earth={value:soil};shader.uniforms.basalt={value:rock};
        shader.fragmentShader='uniform sampler2D earth,basalt;\n'+shader.fragmentShader
          .replace('#include <map_fragment>',`
            vec3 base=texture2D(map,vMapUv).rgb*vec3(.54,1.50,.86);
            vec3 grit=texture2D(basalt,vMapUv*1.43).rgb*vec3(1.72,1.54,1.33);
            vec3 path=texture2D(earth,vMapUv*1.7).rgb*vec3(1.71,1.56,1.46);
            diffuseColor.rgb=vColor.b*mix(mix(base,grit,vColor.g),path,vColor.r);
          `).replace('#include <color_fragment>','');
        if(island){
          shader.uniforms.islandCover={value:islandCover};
          shader.uniforms.duff={value:duff};
          shader.vertexShader='varying vec2 bankSlope;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            bankSlope=vec2(position.y,1.-abs(normal.y));`);
          shader.fragmentShader='varying vec2 bankSlope; uniform sampler2D islandCover,duff;\n'+shader.fragmentShader
            .replace('#include <lights_lambert_fragment>',`
              vec2 land=vMapUv/.28;
              vec2 woods=texture2D(islandCover,(land+vec2(560.,970.))/vec2(1440.,1120.)).rg;
              float mottling=texture2D(map,mat2(.049,.017,-.017,.049)*land).g;
              float stand=woods.r*.38+woods.g*.62;
              float steep=smoothstep(.026,.19,bankSlope.y+.08*(mottling-.16));
              float strand=1.-smoothstep(.31,2.95,bankSlope.x+grit.r*1.34);
              vec3 leafbed=mix(base*vec3(.57,.94,.92),path*vec3(.51,.56,.57),.28+.32*woods.g);
              vec3 soilColor=mix(base*vec3(.89,.92,.73),leafbed,stand);
              vec3 gravel=grit*vec3(.76,.79,.74)+path*.12;
              soilColor=mix(soilColor,gravel,steep*.82);
              soilColor=mix(soilColor,mix(gravel,path*.62,.35),max(strand,vColor.g));
              float tread=smoothstep(.075,.89,vColor.r+(grit.g-.22)*.32);
              diffuseColor.rgb=vColor.b*mix(soilColor,path*vec3(.70,.68,.59)+grit*.16,tread);
              diffuseColor.rgb*=.82+.66*mottling;
              #include <lights_lambert_fragment>`);
        }
        if(village||road){
          shader.uniforms.flagging={value:paving.map};
          shader.fragmentShader='uniform sampler2D flagging;\n'+shader.fragmentShader;
        }
        if(village){
          shader.uniforms.yardMap={value:yardMap};
          shader.fragmentShader='uniform sampler2D yardMap;\n'+shader.fragmentShader
            .replace('#include <lights_lambert_fragment>',villageShader+(bay?sandShader:'')+'\n#include <lights_lambert_fragment>');
        }
        // The same terrain triangles carry the paving and its brick edge
        // inlay, so no separate road mesh can float or flicker on slopes.
        if(road){
          shader.vertexShader='attribute float setback; varying float edge;\n'+shader.vertexShader
            .replace('#include <begin_vertex>','#include <begin_vertex>\nedge=setback;');
          shader.fragmentShader='varying float edge;\n'+shader.fragmentShader
            .replace('#include <lights_lambert_fragment>',`
              if(abs(edge)<3.32){
                vec3 brick=texture2D(flagging,vMapUv*.69).rgb*vec3(.91,.94,.94);
                float shoulder=smoothstep(1.78,3.4,abs(edge)+mottling*.69+grit.r*.28);
                brick*=.59+grit.r*.46+.72*mottling;
                brick=mix(brick,gravel*vec3(.58,.62,.44),shoulder*.72);
                float band=1.-smoothstep(.082,.15,abs(abs(edge)-2.42)+.046*grit.g);
                brick*=mix(vec3(1.),vec3(.56,.45,.35),band)*(.65+.44*vColor.b);
                ${village?'brick*=1.-lot.g*.74;':''}
                diffuseColor.rgb=mix(diffuseColor.rgb,brick,1.-smoothstep(3.,3.3,abs(edge)));
              }
              #include <lights_lambert_fragment>
            `);
        }
        if(island)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_lambert_fragment>',`
          vec4 litter=texture2D(duff,mat2(.193,.102,-.102,.193)*land);
          float leaves=.18+stand*.89+.8*mottling;
          ${road?'leaves*=.13+1.28*smoothstep(1.18,2.78,abs(edge));':''}
          ${village?'leaves*=1.-lot.r*.65;':''}
          diffuseColor.rgb=mix(diffuseColor.rgb,litter.rgb,min(.88,litter.a*leaves)*(1.-strand));
          float sun=1.-woods.g*(.67-.34*smoothstep(.064,.35,mottling+grit.r*.42));
          diffuseColor.rgb*=sun;
          #include <lights_lambert_fragment>`);
      };
      const mesh=install(geometry(b),m,false);
      if(road)mesh.geometry.setAttribute('setback',new T.Float32BufferAttribute(roadUV,1));
      if(z0<144)mesh.geometry.translate(0,0,-gap);
      const p=mesh.geometry.attributes.position.array,tile={p,x0,z0:p[2],nx,nz,dx,dz};
      for(let i=Math.floor(x0/128);i<=Math.floor((x0+nx*dx)/128);i++)
        for(let j=Math.floor(tile.z0/128);j<=Math.floor((tile.z0+nz*dz)/128);j++){
          const key=i*1024+j;
          if(!walkTiles.has(key))walkTiles.set(key,[]);
          walkTiles.get(key).push(tile);
        }
      (z0<144?isletMeshes:inlandMeshes).push(mesh);
      patch(mesh);
    }
    // Shared grid edges avoid cracks. Retain 2 m samples along paths.
    for(let x=-560;x<840;x+=140)for(let z=-978;z<102;z+=120){
      if(radius(x+70,z+60)>1.34)continue;
      const dense=fineBank(x,z)||(z===-858&&x>=-140&&x<=140)||(x===-280&&z===-618)||(x===-420&&z===-498)||(x===0&&z===-18)||
        ((x===-420||x===-560)&&(z===-378||z===-258))||(x===-420&&z===-138)||(x===-280&&z===-138);
      terrain(x,z,dense?70:35,dense?60:30,dense?2:4,dense?2:4);
    }
    // The two headlands extend past z=102 on both sides of the pier.
    terrain(-280,102,70,10,4,4);
    terrain(0,102,105,10,4,4);
    for(let x=-420;x<380;x+=160)for(let z=181;z<481;z+=150)terrain(x,z,80,75,2,2);
    // Continue the distant mainland on either side of the harbour.
    for(const x of [-2020,380])terrain(x,181,100,20,16,16);
    terrain(-2020,501,200,20,20,28);
    // Each distant shore takes one draw. Keep the pagoda as a separate
    // silhouette and restore the detailed coast for telephoto photography.
    function skyline(isle){
      const w=isle?82:156,h=isle?65:35;
      const g=new T.PlaneGeometry(isle?1340:4000,isle?1070:860,w,h);
      g.rotateX(-PI/2);g.translate(isle?130:-20,0,isle?centre:608);
      const a=g.attributes.position;
      for(let i=0;i<a.count;i++){
        const x=a.getX(i),z=a.getZ(i),y=terrainRelief(x,z);
        const canopy=y>2?6.5+1.9*sin(13*x+z*7):0;
        a.setY(i,y+canopy);
      }
      if(isle)g.translate(0,0,-gap);
      g.computeVertexNormals();
      // Bake the light and fog gradient into the existing low-detail coast.
      // At 3 km this reads as a wooded ridge rising out of a pale waterline.
      const tint=new T.Uint8BufferAttribute(a.count*3,3,true);
      const normals=g.attributes.normal;
      for(let i=0;i<a.count;i++){
        const facing=max(0,normals.getX(i)*solar.x+normals.getY(i)*solar.y+normals.getZ(i)*solar.z);
        const light=.04+.56*facing,mist=.085*(1-fade(a.getY(i)/39));
        tint.setXYZ(i,.022+light*.129+mist,.113+light*.189+mist,.135+light*.055+mist*.94);
      }
      g.setAttribute('color',tint);
      return install(g,new T.MeshBasicMaterial({vertexColors:true}),false,false);
    }
    const farIsland=skyline(true),farMainland=skyline(false);
    const farTower=install(new T.CylinderGeometry(3.1,7.3,50,8),new T.MeshLambertMaterial({color:0x4c4341}),false,false);
    farTower.position.set(towerX,128,islandZ);
    for(const mesh of [farTower,farIsland,farMainland])mesh.material.onBeforeCompile=lakeAir;
    // Trace the *actual* island margin including coves. Keep the pier
    // approaches exposed from both the lake and the long lens.
    const boulder=new T.IcosahedronGeometry(.5,0);
    for(let i=0;i<678;i++){
      const [x,z]=i<444?islandPoint(2*PI*i/444):[i-561,coast(i-561)];
      if(abs(x)<58&&z>65||board(x,z))continue;
      const d=.86+random()**2*3.34,angle=random()*3,light=.77+random()*.43,tilt=.3*random();
      if(z< -620&&x> -315&&x< -175)continue;
      put(stones,boulder,x,bed(x,z)-.25,z,d*1.31,d*.61,d,0xdfd5cc,angle,light,tilt);
    }
    for(let i=0;i<120;i++){
      const x=-222+random()*100,z=coast(x)+.2+random()*1.7,d=.86+random()**2*3.34;
      const angle=random()*3,light=.77+random()*.43,tilt=.3*random();
      if(z>205&&abs(x+207)>5&&abs(x+131)>6)
        put(stones,boulder,x,bed(x,z)-.25,z,d*1.31,d*.61,d,0xdfd5cc,angle,light,tilt);
    }
    // Stone risers follow the winding spine up to Wenfeng.
    for(const [i,[x,z]] of lanes[1].entries()){
      if(!i)continue;
      const [u,v]=lanes[1][i-1],n=Math.ceil(hypot(x-u,z-v)/.53);
      for(let j=0;j<n;j++){
        const a=mix(u,x,j/n),b=mix(v,z,j/n);
        if(hypot(a-towerX,b-centre)>9)
          box(stones,a,bed(a,b)-.23,b,2.7,.66,.54,0xebcfad,Math.atan2(x-u,z-v),1.4+random()*.32);
      }
    }
    const ring=new T.CylinderGeometry(1,1,1,8,1,false,PI/8);
    const grain=canvas(512,128),timber=batch(texture(grain.canvas),true);
    // Use the existing harbour flagstones at metre scale. The treads
    // and plinths have normals already, unlike the continuous quay mesh.
    const flag=canvas(512,512),dressed=batch(texture(flag.canvas),true);
    dressed.map.name='巢湖 · 青石板';
    dressed.map.wrapS=dressed.map.wrapT=T.RepeatWrapping;
    function dressedStone(g,x,y,z,w,h,d,tint,angle=0,k=1,pitch=0){
      put(dressed,g,x,y,z,w,h,d,tint,angle,k,pitch);
      const b=!onCape&&z<144?dressed.island:dressed;
      const start=b.p.length/3-g.attributes.position.count;
      for(let i=start;i<b.p.length/3;i++){
        const j=i*3;
        if(abs(b.n[j+1])>.5){
          b.u[i*2]=b.p[j]/5.6;
          b.u[i*2+1]=b.p[j+2]/5.6;
        }else{
          b.u[i*2]*=g===ring?4:(abs(g.attributes.normal.getX(i-start))>.5?d:w)/5.6;
          b.u[i*2+1]=b.p[j+1]/5.6;
        }
      }
    }
    // Fishing cove. Keep hulls in the island batches. Only the ropes,
    // motors, crates and floats use the small close-range detail batch.
    const tackle=batch(null,false,false);
    {
      let seed=813;
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const choose=colors=>colors[Math.floor(rand()*colors.length)];
      for(const line of moles)for(let i=1;i<line.length;i++){
        const [a,b]=line[i-1],[u,v]=line[i],len=hypot(u-a,v-b);
        const angle=Math.atan2(u-a,v-b),n=Math.ceil(len/2.25);
        for(let j=0;j<n;j++){
          const x=mix(a,u,j/n),z=mix(b,v,j/n);
          box(stones,x,-.01,z,3.1,.88,2.6,0xc5bdb2,angle);
          for(const side of [-1,0,1]){
            const d=side*(1.02+rand()*.8);
            put(stones,boulder,x+d*cos(angle),side?.14+rand()*.24:.52+rand()*.27,z-d*sin(angle),
              1.8+rand(),1+rand()*.61,1.8+rand(),0xf4ede1,rand()*PI,1.8+rand()*1.4,rand()*.7);
          }
        }
      }
      // The original quay now lies 20 m under the inland village.
      // The landing at 南船塘 has its own visible deck and walking surface.
      for(const [x,y,z] of covePosts){
        put(wood,cyl,x,0,z,.139,2*y,.139,0x7d6955);
        put(trim,cyl,x,y-.16,z,.151,.07,.151,0xd7c9ad);
      }
      // Form the flare, sheer and rolled gunwales from a single set of
      // transverse sections. Reuse the strip geometry for every boat.
      const ribs=[[-5.9,.08,1.24],[-4.7,.78,.93],[-3.1,1.11,.75],
        [-.7,1.21,.69],[2.4,1.16,.72],[4.6,.97,.84]];
      // Port and starboard need opposite winding. The dry hull uses a
      // single-sided wood material, so an inverted deck sees through it.
      function strip(left,right,reverse=false){
        const b={p:[],i:[],u:[]};
        for(const [i,rib] of ribs.entries()){
          const u=(rib[0]+5.9)/6;
          b.u.push(u,0,u,1);
          b.p.push(...left(...rib),...right(...rib));
          const a=2*i;
          if(i){
            if(reverse)b.i.push(a-2,a,a-1,a,a+1,a-1);
            else b.i.push(a-2,a-1,a,a,a-1,a+1);
          }
        }
        return geometry(b);
      }
      const strakes=[];
      for(const s of [-1,1]){
        const rail=(z,w,h)=>[s*w,h,z],line=(z,w,h)=>[s*(w-.03),h-.135,z];
        const side=(a,b)=>strip(a,b,s<0);
        strakes.push([side((z,w)=>[s*w*.77,-.12,z*.945],line),'paint'],
          [side(line,rail),'edge'],[side(rail,(z,w,h)=>[s*(w-.125),h+.008,z]),'wood'],
          [side((z,w,h)=>[s*(w-.125),h+.008,z],(z,w)=>[s*w*.68,.21,z*.945]),'inside']);
      }
      strakes.push([strip((z,w)=>[-w*.70,.211,z*.945],(z,w)=>[w*.70,.211,z*.945],true),'floor']);
      const sunshade=new T.CylinderGeometry(.09,1,.43,10);
      function skiff(x,z,yaw,size,style){
        const c=cos(yaw),s=sin(yaw);
        const cradle=style==='cradle';
        if(!cradle&&style!=='ashore')shoreline.boats.push([x,worldZ(z),yaw,size,style==='cabin'||style==='awning']);
        const base=cradle?bed(x,z)+.54:style==='ashore'?bed(x,z):0;
        const paint=choose([0x20474a,0x265564,0x3b413d,0x17605f,0x36454d,0x523f34]);
        const colors={paint,edge:choose([0x91b7af,0x427f84,0xae6541,0x357373]),wood:0x997c5a,inside:0x443e33,floor:0x493a2d};
        const canopy=choose([0x286f88,0x27746b,0x435e64,0x526f81,0x976245,0xb8aa88,0x285684]);
        const at=(a,h,b)=>[x+size*(c*a+s*b),base+size*h,z+size*(-s*a+c*b)];
        const part=(batch,a,h,b,w,t,d,tint,turn=0,pitch=0)=>
          box(batch,...at(a,h,b),w*size,t*size,d*size,tint,yaw+turn,1,pitch);
        const skin=cradle?timber:solids;
        if(cradle)Object.assign(colors,{paint:0x74a7b4,edge:0xd7d8bc,wood:0xe4c79e,inside:0xaa8b6b,floor:0x9a8668});
        for(const [panel,key] of strakes)put(skin,panel,x,base,z,size,size,size,colors[key],yaw);
        part(skin,0,.39,4.48,1.88,.87,.2,colors.paint);
        part(skin,0,.56,-5.745,.18,1.37,.128,colors.paint,0,-.235);
        part(skin,0,.53,-3.77,1.53,.14,.84,cradle?0xe6be83:0x887153);
        for(const b of [-2.36,1.02,3.71])part(cradle?timber:tackle,0,.54,b,cradle?1.84:2,.105,.42,cradle?0xe7bf92:0xa18763);
        if(style==='cabin'||style==='awning'){
          const h=1.84+rand()*.42;
          for(const side of [-1,1]){
            for(const b of [-1.85,2.79])part(solids,side, h*.5+.3,b,.08,h-.49,.08,0x3c3932);
            part(solids,side*.614,h,.46,1.31,.106,5.24,canopy);
            part(tackle,side*1.24,h-.09,.46,.06,.21,5.26,canopy);
            if(style==='cabin')part(solids,side*.99,1.12,.89,.08,1,3.64,0x8e826a);
          }
          part(solids,0,h+.062,.46,.14,.046,5.29,0xaaa588);
          if(style==='cabin')part(solids,0,1.17,2.7,2.05,1.26,.13,0x675c4e);
        }else if(style==='shade'){
          bar(tackle,at(.41,.29,1.85),at(.41,2.41,1.85),.029,0xc0b39a);
          put(solids,sunshade,...at(.41,2.48,1.85),1.44*size,size,1.44*size,0xc83933,yaw,1,.16);
        }
        if(cradle){
          // Close the normally submerged keel and lay the boat on two
          // crosspieces. Local shore height varies under all four feet.
          const keel=strip((z,w)=>[-w*.77,-.12,z*.945],(z,w)=>[w*.77,-.12,z*.945]);
          put(timber,keel,x,base,z,size,size,size,0x816043,yaw);
          keel.dispose();
          part(timber,0,-.15,0,.18,.13,8.5,0x785b48);
          for(const a of [-1,1])for(let j=1;j<ribs.length;j++){
            const [z0,w0,h0]=ribs[j-1],[z1,w1,h1]=ribs[j];
            bar(tackle,at(a*w0,h0,z0),at(a*w1,h1,z1),.038,0x99744d);
          }
          for(const b of [-2.5,2.6]){
            part(timber,0,-.29,b,3.33,.26,.35,0x927556);
            for(const a of [-1.25,1.25]){
              const [u,top,v]=at(a,-.35,b),bottom=bed(u,v)-.18;
              paintedPost(cube,u,(top+bottom)/2,v,.156,top-bottom,0x9e815e,yaw);
            }
          }
        }
        if(style==='ashore'||cradle){
          for(let j=-4;j<=4;j+=1.6){
            const [u,,v]=at(0,0,j);
            obstacles.push({x:u,z:v,r:size*1.03});
          }
          bar(tackle,at(-.84,.64,3.4),at(.87,.83,-3.9),.046,0x926646);
          return;
        }
        // Stern outboard, fuel can and stacked fish boxes.
        part(tackle,0,.4,4.84,.31,1.18,.26,0x2c3233);
        part(tackle,0,1.04,4.82,.57,.53,.69,0x253338);
        part(tackle,0,1.31,4.82,.48,.07,.58,0x384549);
        part(tackle,0,.95,4.26,.094,.095,.68,0x1f2527);
        part(tackle,0,1.01,4.82,.59,.08,.71,0xabc5c4);
        part(tackle,-.47,.52,3.03,.51,.58,.69,0xad4528);
        const tint=choose([0x44878a,0x496988,0xa3754c,0x396454]);
        for(let j=0;j<2;j++){
          part(tackle,.31,.41+.36*j,-.59,.91,.34,1.24,tint);
          part(tackle,.31,.57+.36*j,-.59,.97,.065,1.3,0x95b2a2);
        }
        bar(tackle,at(-.98,.64,3.5),at(-1.16,1.02,-3.82),.045,0xb49567);
      }
      // Sterns turn into the shelter of each arm. Leave the gap between
      // them open; working boats at the steps lie across the outer rafts.
      for(const [x,z,n,yaw] of [[-332,-108,8,.74],[-316,-91,6,.86],
        [-230,-30,9,1.01],[-213,-16,7,.91]]){
        for(let i=0;i<n;i++){
          const a=3.47*i,b=rand()*4.6;
          skiff(x+a*cos(yaw)+b*sin(yaw),z-a*sin(yaw)+b*cos(yaw),
            yaw+.17*(rand()-.5),.94+.33*rand(),choose(['open','awning','cabin','awning']));
        }
      }
      for(const boat of [[-176.8,-120,1.46,.86,'open'],[-177.3,-111,1.34,1,'awning'],
          [-176.6,-106,1.72,.88,'open'],[-176,-90,.09,.81,'open'],
          [-183,-101,.31,1.08,'shade'],[-189,-105,.42,1.15,'awning'],
          [-193,-107,.37,.95,'open'],[-202,-134,.78,.9,'open'],
          [-208,-137,.94,1.22,'cabin'],[-216,-140,.99,1.08,'awning']])skiff(...boat);
      // Smaller boats moor inside the south arm. Leave a clear mouth
      // toward the open stretch of shore and the passenger route outside.
      for(const boat of [[-292,-657,-.57,.88,'open'],[-287,-660,-.59,.94,'awning'],
        [-269,-666,.13,.91,'cabin'],[-264,-664,.22,1,'open'],[-260,-664,.24,.89,'awning'],
        [-244,-663,.29,.85,'open']])skiff(...boat);
      for(let i=1;i<southArm.length;i++){
        const [a,b]=southArm[i-1],[u,v]=southArm[i];
        const yaw=Math.atan2(u-a,v-b),d=hypot(u-a,v-b);
        box(stones,(a+u)/2,.08,(b+v)/2,3.92,1.86,d+1.24,0xb4a995,yaw);
        const n=Math.ceil(d/1.55);
        for(let j=0;j<n;j++){
          const x=mix(a,u,(j+.5)/n),z=mix(b,v,(j+.5)/n);
          box(stones,x,1.04,z,3.46,.12,d/n-.01,0xdfd7c3,yaw,1.28+.22*rand());
          for(const sign of [-1,1]){
            const q=sign*(2.05+.45*rand());
            put(stones,boulder,x+cos(yaw)*q,.22,z-sin(yaw)*q,1.47+rand(),1+rand()*.51,2.21,0xdccab5,rand()*PI,1.64+rand());
          }
        }
        put(wood,cyl,u+1.78*cos(yaw),1.16,v-1.78*sin(yaw),.122,1.38,.122,0x6d6356);
      }
      // Short kerbstones follow the grade down to the pier. Both sides
      // stay low enough to step onto the sand from anywhere on the slip.
      for(const x of [-302,-298])for(let z=-636;z< -630;z++){
        const a=bed(x,z),b=bed(x,z+1);
        box(stones,x,(a+b)/2-.046,z+.5,.25,.25,hypot(1,b-a)-.02,
          0xd8ceb7,0,1.5,-Math.atan(b-a));
      }
      skiff(-266,-638.36,1.87,.71,'ashore');
      skiff(-217,-636.15,1.31,.54,'ashore');
      skiff(-258.7,-582,1.37,.68,'cradle');
      for(const [part] of strakes)part.dispose();
      sunshade.dispose();
      // Two sagging mooring ropes and short strings of seine floats.
      for(const [a,b] of [[[-176.69,1.35,-95.32],[-176.47,.63,-94.62]],
          [[-176.69,1.35,-99.68],[-181.54,.78,-96.37]]]){
        const mid=[mix(a[0],b[0],.5),.59,mix(a[2],b[2],.5)];
        bar(tackle,a,mid,.029,0xb69c71);bar(tackle,mid,b,.029,0xb69c71);
      }
      for(const [x,z,dx,dz,n] of [[-180,-88,-2.25,.45,13],[-201,-104,-2.1,-1.26,14],
          [-237,-73,-.89,1.97,10],[-324,-126,2.45,.7,22]]){
        for(let j=0;j<n;j++){
          const r=.22+.3*rand();
          put(tackle,boulder,x+j*dx+rand(),r*.14,z+j*dz+.97*sin(.44*j)+rand(),
            r,r*1.08,r,choose([0xc1412e,0x2176a5,0xe6c565,0xd7d9c4,0x346893]),rand()*PI);
        }
      }
      // ── 1:1 village harbour (停船小弯): a working jetty runs from the
      // surveyed shore at (-399,-292) out into the bay, with a landing
      // crosspiece, bollards and moored boats inside the new breakwaters.
      // One course of boards. The wider outer landing used to overlap
      // the last eight planks at precisely the same elevation.
      const planks=67,span=32/planks;
      const boardPlank=new T.BoxGeometry(),uv=boardPlank.attributes.uv;
      for(let i=0;i<planks;i++){
        const x=-399-(i+.5)*span,beam=i<59?3.54:4.46;
        // Keep the grain across the deck. Vary the cut instead of mapping
        // the whole wood swatch to every half-metre plank.
        const v=(i*37%69)/83,u=(i*.37)%1;
        for(let j=8;j<12;j++)uv.setXY(j,u+(j%2)*beam*.31,v+(j>=10?.57:0));
        put(timber,boardPlank,x,1.01,-292,beam,.18,span-.016,0xc2cfcf,PI/2,.69+rand()*.42);
        // Dark end grain, and a flush iron pin above each bearer.
        const colors=timber.island.c,start=colors.length-72;
        for(let j=0;j<72;j++)if(j<24||j>=36)colors[start+j]*=.48;
        for(const side of [-1,1])put(tackle,leafcard,x,1.104,-292+side*1.38,.046,.046,1,0x534534,0,1,-PI/2);
      }
      boardPlank.dispose();
      for(const side of [-1,1]){
        box(timber,-415,.806,-292+side*1.38,32,.235,.21,0x776352);
        box(timber,-413.06,1.115,-292+side*1.68,28.12,.075,.11,0x9c9880);
      }
      const piers=[-400.5,-405.3,-410,-414.9,-419.6,-424.4,-427.6,-430.45];
      const cord=new T.CylinderGeometry(1,1,1,7,1,true);
      const tyre=new T.TorusGeometry(.248,.078,5,10);
      for(const [i,x] of piers.entries()){
        const reach=i>=6?2.29:1.83;
        box(timber,x,.59,-292,reach*2+.28,.24,.31,0x81695a,PI/2);
        for(const side of [-1,1]){
          const z=-292+side*reach;
          paintedPost(cyl,x,.53,z,.145,2.76,0x997d67);
          put(timber,cyl,x,1.919,z,.144,.026,.144,0xb69f8c);
          put(trim,cord,x,1.76,z,.151,.058,.151,0x373932);
          for(const y of [1.44,1.487,1.534])put(tackle,cord,x,y,z,.161,.043,.161,0xb59363);
          if(side<0&&i<7){
            const fender=z-.225;
            put(tackle,tyre,x,.59,fender,1,1,1,0x292b28);
            for(const sign of [-1,1])
              bar(tackle,[x+sign*.065,1.49,z-.131],[x+sign*.087,.83,fender],.02,0xb5976c);
          }
        }
      }
      cord.dispose();tyre.dispose();
      // Parallel berths inside the north arm. Leave clearance at both
      // ends of each skiff for the projecting stem and outboard.
      for(const [i,boat] of [[-405.8,-296.24,-PI/2,.78,'awning'],[-414.9,-296.65,-PI/2,.8,'open'],
        [-424.4,-296.32,-PI/2,.78,'cabin'],[-431.83,-286.85,.04,.73,'awning'],
        [-445,-291,.55,.95,'open'],[-419.5,-278.25,1.57,.86,'cabin'],
        [-406,-312.7,1.57,.8,'open']].entries()){
        skiff(...boat);
        if(i>=3)continue;
        const [x,z,,size]=boat;
        for(const [sign,beam,along] of [[1,-.38,5.2],[-1,-1.04,-3.36]]){
          const a=[piers[i*2+1-sign],1.47,i===2&&sign<0?-294.29:-293.83],b=[x+along*size,(sign>0?1.04:.76)*size,z-beam*size];
          const mid=[(a[0]+b[0])/2,(a[1]+b[1])*.5-.18,(a[2]+b[2])/2];
          bar(tackle,a,mid,.022,0xbda27b);bar(tackle,mid,b,.022,0xbda27b);
        }
      }
      // Cork floats on a line beside the moorings, low on the water.
      for(const x of [-402,-411.7,-421.2,-428.8]){
        const z=-294.47;
        bar(tackle,[x-.82,.065,z],[x+.82,.065,z],.025,0x847158);
        for(let k=-1;k<=1;k++)put(tackle,boulder,x+.48*k,.075,z,.34,.33,.33,k?0xdac7a5:0xbc5431);
      }
      // Perimeter stones break up the exposed lip of the quay, clear
      // of the two nearby low perches and the path to the contour walk.
      for(let i=0;i<16;i++){
        const x=-399.9+i*.59,z=-294.93+.21*cos(i*2);
        put(stones,boulder,x,bed(x,z)-.12,z,1.33,.8+.41*cos(i*4),1.59,0xc9bfa7,i*.7,1.94,.2);
      }
      // A flush stone elbow follows the playable grade around the inlet.
      for(let i=0;i<7;i++)
        dressedStone(cube,-398.5+i,.897,-292,.998,.466,3.99,0xd3cec5,0,1+.06*cos(i));
      for(let i=0;i<12;i++){
        const z=-289.5+i,slope=i<9?.21:0,tilt=-Math.atan(slope);
        dressedStone(cube,-394,northGrade(z)-.18,z,3,.44,.997*hypot(1,slope),0xd3cec5,0,1+.04*cos(i),tilt);
        for(const side of [-1,1])
          dressedStone(cube,-394+side*1.55,northGrade(z)-.075,z,.19,.32,.994*hypot(1,slope),0x9f9b8e,0,1,tilt);
      }
    }
    // Waterbird resting points, small shell beds and clusters of reeds.
    for(const [x,y,z] of posts){
      const r=.115+.058*random();
      put(wood,cyl,x,(y-1)/2,z,r,y+1,r,0x977663);
      put(trim,cyl,x,y-.007,z,r*.99,.013,r*.99,0xad9676);
      for(const h of [.125,.165,.205])put(trim,cyl,x,y-h,z,r+.015,.035,r+.015,0xb69c6a);
    }
    for(const [x,y,z] of low){
      const side=Math.sign(x),arm=[x+side*.93,y-.36,z-.12];
      bar(wood,[x+side*1.35,-.52,z-.08],arm,.124,0xc3a892,true);
      bar(wood,arm,[x,y-.039,z],.066,0xc8b5a7,true);
      bar(wood,[x,y-.039,z],[x-side*.41,y-.022,z-.06],.04,0xd6c6bb,true);
      bar(stems,arm,[arm[0]+side*.08,y+.48,z-.33],.044,0xd5baa1,true);
      put(stones,stone,x+side*1.4,-.08,z,1.35,.85,.97,0xf5e0cb);
    }
    for(const [x,y,z] of flats){
      put(stones,cyl,x,-.132,z,1.25,.32,.62,0xffe0bb,random());
      for(let i=0;i<5;i++)put(stones,stone,x+1.44*(random()-.5),0,z+.71+random()*.5,
        .65,.2+.48*random(),.65,0xffebc4,random());
    }

    grain.fillStyle='#bd9167';grain.fillRect(0,0,512,128);
    for(let i=0;i<380;i++){
      grain.strokeStyle=i%2?'#401b0b32':'#ffdfa72e';grain.lineWidth=.5+random()*1.3;
      const y=random()*128;grain.beginPath();
      for(let x=0;x<=522;x+=12)grain.lineTo(x,y+sin(x*.02+y)*1.47+random());
      grain.stroke();
    }
    for(let i=0;i<3800;i++){
      grain.fillStyle=i%2?'#f5e7c537':'#28171641';grain.fillRect(random()*512,random()*128,random()*18,random()*1.3);
    }
    function plaque(text,sub,x,y,z,angle,w,h,post=true,finish='lake'){
      // Match each face to its physical aspect. The long harbour titles
      // otherwise stretch the lettering horizontally by almost a factor of two.
      const g=canvas(768,min(304,Math.round(768*h/w))),c=cos(angle),s=sin(angle);
      const stone=finish==='stone',iron=finish==='iron';
      const style=iron?{bg:'#33444a',fg:'#f0e8ca',bd:'#b6b4a1',enamel:true}:
        finish==='village'?{bg:'#603b29',bd:'#d8aa70'}:{};
      Patina.sign(g,text,stone?'stone':'lake',sub,0,style);
      const m=texture(g.canvas);
      if(stone)dressedStone(cube,x,y,z,w+.095,h+.097,.165,0x89867d,angle);
      else box(iron?trim:timber,x,y,z,w+.066,h+.06,.098,iron?0x513d32:0x826557,angle);
      const label=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshLambertMaterial({map:m,emissiveMap:m,emissive:0x979797}));
      const faceZ=stone?.086:.052;
      label.name='姥山岛 · '+text;label.rotation.y=angle;label.position.set(x+s*faceZ,y,(onCape?z:worldZ(z))+c*faceZ);scene.add(label);
      if(post){
        const rail=finish==='rail',deck=board(x,z),base=rail?2.1:floor(x,z);
        if(stone){
          // A compact stepped socket stays clear of the climbing path.
          dressedStone(cube,x,base-.085,z,.69,.55,.49,0x888478,angle);
          dressedStone(cube,x,(base+y-h/2)/2,z,.39,y-h/2-base,.29,0xc0b7a2,angle);
          dressedStone(cube,x,y-h/2-.099,z,w*.72,.13,.29,0xa69c8b,angle);
          obstacles.push({x,z,r:.32});
          return;
        }
        // Use the same batches for flanges, bolts and wooden brackets.
        // On the piers the fixing belongs on the deck, not on the lake bed.
        const u=x-s*.14,v=z-c*.14,top=y+h*.39;
        if(!deck)dressedStone(cube,u,base-.102,v,.32,.51,.32,0xaea596,angle);
        paintedPost(cube,u,(top+base)/2,v,.133,top-base,iron?0x695c50:0x987255,angle);
        const foot=base+(deck?.018:.157);
        box(trim,u,foot,v,rail?.18:.273,.042,rail?.18:.273,0x4f4c42,angle);
        box(trim,u,foot+.098,v,.161,.18,.161,0x394040,angle);
        for(const dy of [-.27,.25]){
          box(trim,x-s*.063,y+dy*h,z-c*.063,w*.74,.055,.033,0x564635,angle);
          box(trim,u,y+dy*h,v,.16,.06,.167,0x775f46,angle);
        }
        for(const side of [-1,1]){
          const end=w*.31*side;
          bar(trim,[u,y-h*.5-.163,v],[x+c*end-s*.078,y-h*.28,z-s*end-c*.078],.028,0x534d41);
          if(!rail)put(trim,cyl,u+c*side*.106,foot+.027,v-s*side*.106,.016,.016,.016,0xb89867);
        }
        obstacles.push({x:u,z:v,r:.115});
      }
    }
    function lantern(x,y,z){
      put(glow,boulder,x,y,z,.334,.438,.334,0xd33b1a);
      for(const sign of [-1,1])put(trim,cyl,x,y+sign*.18,z,.086,.065,.086,0xb16921);
      put(glow,cyl,x,y-.29,z,.026,.19,.026,0xd34314);
    }
    function jetty(start,end,title,sub,index,y,angle,w,h){
      const length=end-start,count=Math.round(length/.24);
      box(solids,0,.955,(start+end)*.5,2.97,.12,length,0x4d3629);
      for(let i=0;i<count;i++){
        const z=start+(i+.5)*length/count;
        box(timber,0,1.063,z,3,.074,length/count-.006,0xf0deb9,0,.69+.45*random());
        for(const x of [-1.24,1.24])box(trim,x,1.10,z,.029,.004,.029,0x5a4a40);
      }
      for(let side of [-1,1]){
        const x=side*1.415;
        box(timber,x,.87,(start+end)/2,.136,.24,length,0xa99681);
        for(let j=0;j<=6;j++){
          const z=start+.136+j*(length-.272)/6;
          put(wood,cyl,x,.262,z,.092,2.02,.092,0xb28d69);
          if(side===1&&((z>=193&&z<=200)||(z>=87&&z<=94)))continue;
          put(wood,cyl,x,1.64,z,.091,.842,.091,0xbeb4a9);
          put(trim,cyl,x,2.061,z,.103,.071,.103,0x5f4932);
          put(trim,cyl,x,2.10,z,.081,.019,.081,0xc6a257);
          // Socket the sign directly onto the rope post. A separate foot
          // here clipped the bollard and projected over the edge of the deck.
          if(side<0&&j===index)
            plaque(title,sub,x+.14*sin(angle),y,z+.14*cos(angle),angle,w,h,true,'rail');
          for(let i=-2;i<=2;i++)put(trim,cyl,x,1.84+i*.034,z,.103,.032,.103,0xd2b578);
          if(j===6||side>0&&z>83&&z<94)continue;
          let prev=[x,1.843,z];
          for(let k=1;k<=8;k++){
            const point=[x,1.843-.22*sin(PI*k/8),z+(length-.272)*k/48];
            bar(trim,prev,point,.023,0xb9a370);prev=point;
          }
          if(j===2||j===5){
            const hoop=new T.TorusGeometry(.315,.071,7,26);
            put(trim,hoop,x-.084*side,1.556,z,1,1,1,0xe95121,PI/2+.26*side);hoop.dispose();
            for(let i=0;i<4;i++){
              const ribbon=new T.TorusGeometry(.315,.073,6,3,.328);ribbon.rotateZ(.58+i*PI*.5);
              put(trim,ribbon,x-.084*side,1.556,z,1,1,1,0xfff4c8,PI/2+.26*side);ribbon.dispose();
            }
          }
        }
      }
    }
    // Keep the original passenger gangways centred on the captain.
    jetty(193,202.5,'中 庙 码 头','巢 湖    /    Z H O N G M I A O',2,3.04,.46,1.15,.451);
    jetty(81.5,94,'姥 山 岛','巢 湖    /    L A O S H A N',3,2.90,.41,1.27,.49);
    for(const [x,z,w,d] of decks){
      box(solids,x,.76,z,w,.53,d,0x635f54);
      const along=d>w, count=Math.ceil((along?d:w)/.52);
      for(let i=0;i<count;i++){
        const t=(i+.5)/count-.5;
        // Local X follows the long grain. Offset successive courses so
        // the same knot does not line up all the way across the landing.
        const span=along?w:d;
        box(timber,x+(along?0:t*w),1.06,z+(along?t*d:0),span,.08,(along?d:w)/count-.008,
          0xd4b68f,along?0:PI/2,.86+random()*.3);
        const b=z<144?timber.island:timber;
        for(let j=b.u.length-cube.attributes.uv.count*2;j<b.u.length;j+=2){
          b.u[j]=b.u[j]*span/3.3+(i*.618)%2;
          b.u[j+1]=b.u[j+1]*.64+(i*.37)%1;
        }
      }
      for(const side of [-1,1])for(let k=-.47;k<.5;k+=4/(along?d:w)){
        const u=x+(along?side*(w/2-.24):w*k),v=z+(along?k*d:side*(d/2-.24));
        put(wood,cyl,u,.16,v,.17,2.4,.17,0x826447);
        put(trim,cyl,u,1.4,v,.206,.14,.206,0x3d5053);
        put(trim,cyl,u,1.3,v,.181,.06,.181,0xffbc53);
      }
    }
    // Open-sided covered waiting galleries, benches and moored lake boats.
    // The 1:1 DEM turned the old z=37 site into a 9 m hillside, so the
    // island gallery moved down to the flat boardwalk at z=70.
    for(const [base,dir] of [[204,-1],[59,1]])for(const side of [-1,1]){
      const x=dir<0?32*side:0,z=dir<0?base+dir*16:70;
      if(dir>0&&side<0)continue;
      for(const sign of [-1,1]){
        const u=x+sign*3.15;
        for(let j=-9;j<=9;j+=4.5){
          put(wood,cyl,u,2.86,z+j,.16,3.52,.16,0xa84429);
          put(stones,cyl,u,1.29,z+j,.25,.4,.25,0xfff5d9);
          box(trim,u,4.45,z+j,.55,.26,.65,0xd7a543);
          obstacles.push({x:u,z:z+j,r:.18});
          if(j!==9){
            for(const offset of [-.155,.155])
              box(timber,u+offset,1.59,z+j+2.25,3.75,.14,.299,0xc59976,PI/2);
            for(const k of [.8,3.7])paintedPost(cube,u,1.31,z+j+k,.32,.43,0x9c6547);
            for(let k=1;k<=3.6;k+=.8)obstacles.push({x:u,z:z+j+k,r:.31});
          }
        }
        bar(wood,[u,4.42,z-10],[u,4.42,z+10],.16,0x913b27);
        box(solids,x+sign*2.1,5.16,z,21,.28,4.53,0x394f58,PI/2,1,sign*.34);
        for(let j=-10.3;j<=10.3;j+=.49)
          bar(trim,[x,6.05,z+j],[x+sign*4.24,4.56,z+j],.078,0x577078);
        for(const j of [-9,0,9]){
          const a=x+sign*3.85;
          bar(trim,[a,4.19,z+j],[a,4.74,z+j],.018,0x593817);
          lantern(a,4.02,z+j);
        }
        // Twin-hull launches lie alongside, outside the walking footprint.
        for(const n of (dir<0?[-7,7]:[21])){
          const bx=x+sign*7.1,bz=z+n;
          for(const h of [-1,1]){
            box(solids,bx+h*1.24,.18,bz,.78,.98,10.6,0x12656c);
            box(trim,bx+h*1.65,.58,bz,.09,.17,10.5,0xec7835);
            for(let j=-4;j<=4;j+=2)box(trim,bx+h*1.4,1.97,bz+j,.11,2.26,.115,0xe3d7bd);
          }
          box(plaster,bx,.86,bz,3.48,.45,10.85,0xfff8df);
          box(solids,bx,1.68,bz,2.76,1.5,7.97,0x244654);
          box(plaster,bx,1.34,bz,2.89,.54,8.05,0xfff7df);
          box(trim,bx,2.56,bz,3.28,.25,8.78,side<0?0xbc4e27:0x147c82);
          box(trim,bx,2.76,bz,1.02,.2,2.4,0xffe9be);
        }
      }
      const lintel=z-dir*9.54;
      box(timber,x,4.69,lintel,6.56,.23,.21,0x834e37);
      for(const a of [-1.63,1.63]){
        paintedPost(cube,x+a,4.36,lintel,.14,.88,0x93563d);
        box(trim,x+a,4.47,lintel,.154,.09,.16,0x806445);
      }
      plaque(dir<0?'中 庙 游 船':'姥 山 客 渡','巢 湖    /    湖 上 观 鸟',x,4.12,z-dir*9.66,dir<0?0:PI,4.4,.96,false);
    }
    plaque('文 峰 塔','沿石径登高    /    ↑',-2.35,2.55,76,.24,1.28,.49);

    // One atlas on both shores. A strip of limewash, eight folding screens
    // and two rows of octagonal tower faces, all baked at scene creation.
    const craft=canvas(1024,1024),heritage=batch(texture(craft.canvas),true);
    heritage.map.name='巢湖 · 彩窗与塔砖';
    const panTiles=canvas(256,256),slates=batch(texture(panTiles.canvas),true);
    // Keep surface noise separate from the placement of trees and cottages.
    let pigmentSeed=893120;
    function pigment(){
      return ((pigmentSeed=(Math.imul(pigmentSeed,1664525)+1013904223)>>>0)/4294967296);
    }
    function grainOverlay(g,stone,x,y,w,h,strength){
      const tile=Patina.grainMap(stone);
      if(!tile)return;
      g.save();
      g.globalCompositeOperation='overlay';g.globalAlpha=strength;
      g.drawImage(tile,x,y,w,h);g.restore();
    }
    function toneWash(g,x,y,w,h,stops){
      const grad=g.createLinearGradient(x,y,x,y+h);
      for(const [at,tone] of stops)grad.addColorStop(at,tone);
      g.fillStyle=grad;g.fillRect(x,y,w,h);
    }
    function paintScreens(g){
      const lime=canvas(1024,128);
      Patina.limewash(lime);
      g.drawImage(lime.canvas,0,0,1024,192);
      grainOverlay(g,true,0,0,1024,192,.66);
      toneWash(g,0,0,1024,192,[[0,'#2a160bbc'],[.35,'#71362300'],[.66,'#59280900'],[1,'#3c30246d']]);
      for(let i=0;i<920;i++){
        g.fillStyle=i%3?'#3d221418':'#ffedb823';
        g.fillRect(pigment()*1024,183-pigment()**2*38,1+pigment()*6,1+pigment()*3);
      }
      // Rebated, lacquered wood. The two vertical rails line up with the
      // timber uprights in the model. Each leaf has its own worn highlights.
      const fill=(color,...args)=>{g.fillStyle=color;g.fillRect(...args)};
      const frame=(x,y,w,h,tone)=>{
        fill('#230f0b',x,y,w,h);fill('#c4864b',x+2,y+1,w-4,h-4);
        fill('#6d2818',x+4,y+3,w-8,h-7);fill(tone,x+8,y+8,w-16,h-16);
      };
      for(let i=0;i<8;i++){
        g.save();g.translate(i*128,192);
        fill('#361912',0,0,128,320);fill(i%3?'#934429':'#81351f',4,0,120,320);
        frame(9,9,110,49,'#28504c');
        frame(9,60,110,156,i%3?'#263331':'#352622');
        frame(9,219,110,89,'#6a281b');
        for(let k=0;k<4;k++){
          const x=22+21*k;
          fill('#a17037',x,22,15,21);fill('#24403b',x+3,25,9,15);
          fill('#ca9b55',x+5,30,5,5);
        }
        for(let k=0;k<5;k++){
          const x=16+23*k;
          fill('#271810',x-1,68,6,140);fill('#ae6a39',x,68,3,140);
        }
        for(let j=0;j<7;j++){
          const y=68+j*23;
          fill('#341611',16,y,96,5);fill('#bc7848',16,y,96,2);
          if(j===6)break;
          for(let k=j%2;k<4;k+=2){
            const x=22+23*k;
            fill('#ca9155',x,y+6,14,14);fill('#36241c',x+3,y+9,8,8);
          }
        }
        g.strokeStyle='#c18248';g.lineWidth=2;g.strokeRect(24,233,80,59);
        g.translate(64,263);g.rotate(PI/4);
        g.fillStyle='#3b190e';g.fillRect(-18,-18,36,36);g.strokeRect(-18,-18,36,36);
        g.fillStyle='#c8914f';g.fillRect(-8,-8,16,16);
        g.restore();
      }
      grainOverlay(g,false,0,192,1024,320,.53);
      toneWash(g,0,192,1024,320,[[0,'#190c07ba'],[.24,'#00000000'],[.72,'#00000000'],[1,'#1f130e82']]);
    }
    paintScreens(craft);
    // Reuse a single UV template. Inset all borders to protect mip levels.
    const decorated=cube.clone();
    function templeBox(x,y,z,w,h,d,tint,yaw=0,leaves=0){
      const {normal,uv}=decorated.attributes,src=cube.attributes.uv;
      const offset=leaves?0:pigment();
      for(let i=0;i<uv.count;i++){
        const width=abs(normal.getX(i))>.5?d:w;
        const panel=leaves&&abs(normal.getZ(i))>.5;
        if(leaves&&!panel){
          // Return the recess in dark wood too, rather than sampling the white lime strip.
          uv.setXY(i,128/1024,1-(200+src.getY(i)*300)/1024);
          continue;
        }
        const span=panel?leaves*128:min(1024,64*width);
        const left=panel?0:(1024-span)*offset;
        uv.setXY(i,(left+3+src.getX(i)*(span-6))/1024,1-((panel?195:3)+(1-src.getY(i))*(panel?314:186))/1024);
      }
      put(heritage,decorated,x,y,z,w,h,d,tint,yaw);
    }

    // Sample both long eaves and both hips with the same spring curve.
    // The lower storeys meet the next wall above their balcony, while
    // the final roof tapers to a long horizontal ridge.
    function hip(x,y,z,w,d,rise,colour,deck=false){
      const x1=deck?w*.67:w*.48,z1=deck?d*.65:.1;
      const points=[],tri=[],uv=[],steps=w>8?10:6,lift=min(1.83,d*.211);
      const corners=[[-1,1],[1,1],[1,-1],[-1,-1]];
      for(let j=0;j<4;j++){
        const [u,v]=corners[j],[a,b]=corners[(j+1)%4];
        let last;
        for(let i=0;i<=steps;i++){
          const t=i/steps,s=mix(u,a,t),q=mix(v,b,t),f=lift*abs(t*2-1)**4;
          const p=[x+w*s,y+f,z+d*q],k=points.length/3;
          const span=(j%2?d:w)/2.5;
          uv.push(t*span,0,t*span,.67,t*span,1.72);
          points.push(...p,x+mix(w,x1,.52)*s,y+rise*.34+f*.43,z+mix(d,z1,.52)*q,
            x+x1*s,y+rise,z+z1*q);
          if(last){
            for(const n of [k,k+1])tri.push(n-3,n,n+1,n-3,n+1,n-2);
            bar(trim,last,p,.108,0x566057);
          }else{
            const mid=points.slice(-6,-3);
            bar(trim,p,mid,.125,0x68706a);
            bar(trim,mid,points.slice(-3),.115,0x68706a);
            bar(trim,p,[p[0]+u*.43,p[1]+lift*.66,p[2]+v*.52],.12,0x475054,true);
            if(w>7)put(glow,cone,p[0],p[1]-.22,p[2],.109,.25,.109,0xc39642);
          }
          last=p;
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(tri);g.computeVertexNormals();
      g.userData.roofZ=z;put(slates,g,0,0,0,1,1,1,colour===0x374443?0xc7d9cb:0xafbfc2);g.dispose();
      if(!deck){
        box(trim,x,y+rise,z,x1*2+.46,.35,.44,0x6f7569);
        for(const a of [-1,1])bar(trim,[x+a*x1,y+rise,z],[x+a*(x1+.38),y+rise+.74,z],.19,0x545750,true);
      }
    }

    // Brick courses keep the original random stream, so the village
    // scatter that follows this block remains stable across map updates.
    const facade=canvas(384,512);
    facade.fillStyle='#625e56';facade.fillRect(0,0,384,512);
    for(let i=0;i<32;i++)for(let j=0;j<11;j++){
      const l=132+Math.round(random()*51);
      facade.fillStyle='rgb('+(l+3)+','+l+','+(l-5)+')';
      const x=j*39-(i%2)*19,y=i*16;
      facade.fillRect(x,y,38,15);
      facade.fillStyle='#fdf9dc4a';facade.fillRect(x+1,y,36,1.45);
      facade.fillStyle='#292b2869';facade.fillRect(x,y+13,38,1.6);
    }
    for(let i=0;i<3600;i++){
      facade.fillStyle=i%2?'#ffeed737':'#543c3238';facade.fillRect(random()*384,random()*512,random()*5,random()*5);
    }
    function towerFace(g,index,title){
      g.save();g.translate(index%4*256,512+(index>>2)*256);
      g.beginPath();g.rect(0,0,256,256);g.clip();
      const shift=index*37%256;
      g.drawImage(facade.canvas,shift-256,0,256,256);g.drawImage(facade.canvas,shift,0,256,256);
      for(let i=0;i<86;i++){
        const x=pigment()*256,h=pigment()**2*146;
        g.fillStyle=i%3?'#302e231a':'#e8d8ae1f';g.fillRect(x,0,1+pigment()*9,h);
        g.fillStyle='#4d4c2a21';g.fillRect(x,260-h*.28,2+pigment()*14,h);
      }
      const door=index===0,blind=index===7;
      const y=door?124:132,end=door?250:209,r=door?57:42;
      function arch(radius,bottom,tone){
        g.fillStyle=tone;g.beginPath();g.arc(128,y,radius,PI,2*PI);
        g.lineTo(128+radius,bottom);g.lineTo(128-radius,bottom);g.closePath();g.fill();
      }
      if(!blind){
        arch(r+14,end+4,'#52483c');arch(r+12,end,'#d7c6aa');
        for(let i=0;i<=14;i++){
          const a=PI+i*PI/14;
          g.strokeStyle='#665d4e';g.lineWidth=1.4;g.beginPath();
          g.moveTo(128+r*cos(a),y+r*sin(a));g.lineTo(128+(r+13)*cos(a),y+(r+13)*sin(a));g.stroke();
        }
        for(let j=y+17;j<end;j+=18){
          g.fillStyle='#84715a';g.fillRect(116-r,j,24+r*2,1);
        }
        arch(r+2,end,'#796957');arch(r-2,end,'#42382b');arch(r-8,end,'#181714');
        g.save();g.clip();
        if(door){
          for(let j=-4;j<4;j++){
            const x=129+j*13;
            g.fillStyle=j%2?'#6e2b1a':'#813521';g.fillRect(x,68,12,182);
            g.fillStyle='#b95d2e';g.fillRect(x,68,1,182);
            for(let v=112;v<241;v+=27){
              g.fillStyle='#3a1e17';g.fillRect(x+3,v,6,5);
              g.fillStyle='#c09253';g.fillRect(x+4,v,4,3);
            }
          }
          g.fillStyle='#281510';g.fillRect(126,70,4,188);
          for(const x of [113,143]){
            g.fillStyle='#3e2519';g.fillRect(x-9,154,18,20);
            g.strokeStyle='#d4a153';g.lineWidth=2;g.beginPath();g.arc(x,166,6,0,PI*2);g.stroke();
          }
        }else{
          for(let j=-2;j<=2;j++){
            g.fillStyle='#783d26';g.fillRect(126+j*13,90,5,120);
            g.fillStyle='#c08153';g.fillRect(126+j*13,90,1,120);
          }
          for(const v of [135,185]){g.fillStyle='#925537';g.fillRect(88,v,80,4)}
        }
        toneWash(g,64,68,128,185,[[0,'#100f0bea'],[.31,'#100f0b55'],[.77,'#100f0b00'],[1,'#100f0b77']]);
        g.restore();
        g.fillStyle='#332e25a6';g.fillRect(106-r,end,44+r*2,10);
        g.fillStyle='#c4b596';g.fillRect(108-r,end,40+r*2,6);
      }
      toneWash(g,0,0,256,256,[[0,'#171714'],[.11,'#1f1f1dd6'],[.23,'#312c2200'],[.78,'#00000000'],[1,'#393327a6']]);
      if(title){
        const w=title.length*24+16,t=door?33:45;
        g.fillStyle='#403e34';g.fillRect(126-w/2,t-2,w+4,31);
        g.fillStyle='#d4c6ab';g.fillRect(128-w/2,t,w,26);
        g.strokeStyle='#8e8068';g.lineWidth=1;g.strokeRect(130-w/2,t+2,w-4,22);
        g.font='bold 20px "Kaiti SC","Songti SC",serif';g.textAlign='center';
        g.fillStyle='#403a2e';g.fillText(title,128,t+20);
      }
      grainOverlay(g,true,0,0,256,256,.59);g.restore();
    }
    ['梯云','文光射斗','擎天一柱','中流一柱','秀挺湖山','奎光映斗','',''].forEach((t,i)=>towerFace(craft,i,t));
    const towerMasonry=batch(heritage.map,true);
    const oct=new T.CylinderGeometry(1,1,1,8,1,true,PI/8).toNonIndexed();
    const towerUv=oct.attributes.uv.clone();
    function towerStage(level){
      // Each pair of triangles needs independent UVs at the octagon seams.
      for(let i=0;i<towerUv.count;i++){
        const face=Math.floor(i/6),side=(face+1)%8;
        const tile=level===0?(side===0?0:side%2?7:6):
          (side+level)%2?6:1+(level+(side>>1))%5;
        const u=towerUv.getX(i)*8-face,v=towerUv.getY(i);
        oct.attributes.uv.setXY(i,(256*(tile%4)+3+250*u)/1024,1-(515+256*(tile>>2)+250*(1-v))/1024);
      }
    }
    const verdigris=0xd2e4dc,cream=0xe0d7bf;
    function roof(x,y,z,r,high,top,n,shade,details=false){
      // Shaped corner ridges curl upwards to the copper bells.
      const corner=(i,d,h)=>{
        const a=2*PI*(i+.5)/n;
        return new V(x+d*sin(a),y+h,z+d*cos(a));
      };
      for(let i=0;i<n;i++){
        const a=corner(i,r,0),b=corner(i+1,r,0);
        const c=corner(i,top,high),d=corner(i+1,top,high);
        const pieces=details?6:4;
        let last,base;
        for(let j=0;j<=pieces;j++){
          const k=j/pieces,lift=.135*r*Math.pow(abs(k*2-1),3.4);
          const bot=a.clone().lerp(b,k);bot.y+=lift;
          const apex=c.clone().lerp(d,k);
          if(last){
            const p=new T.BufferGeometry();
            p.setAttribute('position',new T.Float32BufferAttribute([...last,...bot,...apex,...base],3));
            const span=a.distanceTo(b)/3.1,u0=(k-1/pieces)*span,u1=k*span,v=(r-top)/2.9;
            p.setAttribute('uv',new T.Float32BufferAttribute([u0,0,u1,0,u1,v,u0,v],2));
            p.setIndex([0,1,2,0,2,3]);p.computeVertexNormals();
            p.userData.roofZ=z;put(slates,p,0,0,0,1,1,1,shade,0,.86+.23*random());p.dispose();
            if(r<3.1)bar(trim,[...last],[...bot],.043,0x636156);
          }
          if(j===0){
            bar(trim,[...bot],[...apex],.074,0x656559);
            const tip=bot.clone().lerp(apex,-.14);tip.y+=r*.157;
            bar(trim,[...bot],[...tip],.056,0x4d504a,true);
            if(details){
              put(trim,cyl,bot.x,bot.y-.12,bot.z,.014,.24,.014,0x54442e);
              put(glow,cone,bot.x,bot.y-.277,bot.z,.073,.103,.073,0xad772a);
            }
          }
          last=bot;base=apex;
        }
      }
    }
    // Seven octagonal tiers. The spire ends 51 m above the plaza.
    for(let j=0;j<3;j++)dressedStone(ring,towerX,towerY+.12+.24*j,centre,7.1-.3*j,.24,7.1-.3*j,0xd5cfc1);
    obstacles.push({x:towerX,z:centre,r:6.35});
    let top=towerY+.72;
    for(let j=0;j<7;j++){
      const r=6.1-j*.36,h=7.32-j*.25;
      towerStage(j);
      put(towerMasonry,oct,towerX,top+h*.46,centre,r,h*.93,r,0xf6eee5,0,1.17);
      for(const [offset,dr,tint] of [[.18,.22,0xbab09a],[h-1.12,.38,0x746b5d],[h-.83,.62,cream]])
        dressedStone(ring,towerX,top+offset,centre,r+dr,.34,r+dr,tint,0,1.48);
      // Recessed timber drum in the shadow under the upturned hips.
      put(timber,ring,towerX,top+h-.26,centre,r+.11,.82,r+.11,0x613c29);
      roof(towerX,top+h-.88,centre,r+1.44,j===6?2.58:1.08,j===6?.35:r-.42,8,verdigris,true);
      top+=h;
    }
    put(trim,cone,towerX,top+3,centre,.32,3.4,.32,0x594224);
    for(let j=0;j<5;j++)put(glow,stone,towerX,top+1.83+j*.62,centre,.96-.13*j,.54,.96-.13*j,0xba8949);
    // A rectangular village roof has two sloped planes and raised clay ribs.
    function house(x,z,w,d,h,temple=false){
      const y=bed(x,z)-.05;
      const tint=temple?0xb33c21:0xf1e7cd;
      box(plaster,x,y+h/2-.62,z,w,h+1.24,d,tint);
      box(stones,x,y-1.75,z,w+.23,4.06,d+.26,0xe2caa9);
      box(trim,x,y+.21,z,w+.35,.21,d+.39,0xab9e83);
      box(trim,x,y+h*.86,z,w+.14,.14,d+.16,0x5d3525);
      box(trim,x,y+h-.05,z,w+.25,.24,d+.24,0x4e3525);
      const span=d*.5+.49,rise=1.19,slant=hypot(span,rise);
      for(const side of [-1,1]){
        const sz=z+side*(d*.5+.016);
        box(solids,x,y+h+rise*.5,z+side*span*.5,w+1,.21,slant,0x434347,0,1.02,side*Math.atan2(rise,span));
        for(let i=0;i<=12;i++){
          const sx=x+(i/12-.5)*(w+1);
          bar(trim,[sx,y+h+rise+.11,z],[sx,y+h+.11,z+side*span],.057,0x55565a);
        }
        for(const u of [-.32,0,.32]){
          const sx=x+u*w,door=u===0;
          box(trim,sx,y+h*(door?.463:.531),sz,w*.19,h*(door?.758:.57),.08,0x663d2b);
          box(trim,sx,y+h*(door?.454:.53),sz+side*.06,w*.15,h*(door?.706:.475),.035,0x282524);
          for(let i=0;i<4;i++)box(trim,sx,y+h*(.305+i*.15),sz+side*.097,w*.191,.052,.045,0x744332);
          if(door) {
            box(trim,x,y+h*.843,sz+side*.21,w*.273,.153,.66,0x3c4444,0,1,side*.26);
            box(trim,x,y+h*.201,sz+side*.1,w*.151,h*.235,.044,0x814331);
            for(let k=-1;k<=1;k+=2)lantern(x+k*w*.159,y+h*.67,sz+side*.27);
          }
          for(let i=-2;i<=2;i++)box(trim,sx+i*.026*w,y+h*.53,sz+side*.09,.031,h*.54,.064,0x92513b);
        }
        for(let s of [-1,1]){
          const sx=x+s*w*.462;
          put(trim,cyl,sx,y+h*.48,sz+side*.16,.109,h*1.04,.109,0x952e1b);
          lantern(sx*.98,y+h-.33,sz+side*.448);
        }
        // Dark profile edges make the tiled gables visible from the lake.
        box(trim,x+side*w*.5,y+h*.48,z,.15,h*1.05,d+.14,0xd8cdbc);
        for(let i=0;i<3;i++){
          const span=d+1-i*d*.34,at=y+h+.066+i*.51;
          box(plaster,x+side*w*.50,at,z,.176,.606,span,0xe6dac2);
          box(trim,x+side*w*.50,at+.344,z,.269,.106,span+.113,0x373938);
        }
      }
      box(trim,x,y+h+rise+.17,z,w+1.19,.19,.24,0x55575a);
      if(d>w*1.5){
        // Deep village houses: chain short discs down the long axis instead
        // of three d*.49 discs. The old radius (17.64 m for the 13×36 house
        // at the island landing) spilled 10+ m past the walls and closed the
        // whole main trail from the pier (z=-10..-72).
        const r=w*.49,span=d/2-r,n=max(1,Math.ceil(span/(r*.75)));
        for(let i=0;i<=n;i++)obstacles.push({x,z:z+(n?i/n*2-1:0)*span,r});
      }else for(let i=-1;i<=1;i++)obstacles.push({x:x+i*w*.318,z,r:max(.98,d*.49)});
    }
    house(-11,-27,13,36,6);house(-11,-66,12,29,4.8);
    house(13,-32,9,15,5,true);
    house(-7.6,211.7,6,4.45,3.81,true);house(-15,211.9,7,4.6,4.6,true);
    house(15.1,211.8,6.17,3.66,3.32);house(8.65,211.7,5.11,4.2,3.6);
    // Repeat glazed windows and wooden lattice in a single draw. The
    // coloured storefronts are a local canvas atlas, not network images.
    const front=canvas(1024,768),names=['中庙茶社','巢湖鱼庄','观鸟驿站','水岸书屋'];
    const shops=batch(texture(front.canvas),true);
    const windows=names.map((name,n)=>{
      const u=n%2,v=Math.floor(n/2),g=front;
      g.save();g.translate(512*u,384*v);
      g.fillStyle=['#f5edd7','#d9d5c6','#d6aa77','#edeada'][n];g.fillRect(0,0,512,384);
      g.fillStyle='#56382c';
      for(const top of [0,142,176,367])g.fillRect(0,top,512,15);
      for(let i=0;i<7;i++){
        const left=14+i*70;
        g.fillStyle='#6b3928';g.fillRect(left,18,61,114);g.fillRect(left,191,61,171);
        g.fillStyle=i%3?'#272727':'#85745f';
        g.fillRect(left+4,22,53,106);g.fillRect(left+4,195,53,104);
        g.fillStyle='#794636';
        for(let k=1;k<4;k++){
          g.fillRect(left+13*k,21,4,108);g.fillRect(left+13*k,194,4,106);
          g.fillRect(left,21+k*24,57,5);g.fillRect(left,194+k*24,57,5);
        }
      }
      g.fillStyle='#291f19';g.fillRect(216,190,82,177);
      g.fillStyle=n===0?'#174038':'#64322c';g.fillRect(171,133,170,51);
      g.strokeStyle='#edce86';g.strokeRect(175,136,162,45);
      g.font='bold 30px "Songti SC",serif';g.textAlign='center';g.fillStyle='#ffe4a2';
      g.fillText(name,256,169);
      g.restore();
      const pane=new T.PlaneGeometry(),uv=pane.attributes.uv;
      for(let i=0;i<4;i++)uv.setXY(i,(u+.01+uv.getX(i)*.98)/2,(1-v+.01+uv.getY(i)*.98)/2);
      return pane;
    });
    function rowHouse(x,z,w,h,n){
      const d=4.7,y=bed(x,z),shade=n%2?0xf3e8d3:0xeadcca;
      box(stones,x,y-1.55,z,w+.26,3.46,d+.31,0xffffff,0,1.67);
      box(plaster,x,y+h/2,z,w,h,d,shade);
      for(const sign of [-1,1]){
        const side=x+sign*(w*.5-.08);
        box(solids,x,y+h+.46,z+sign*1.32,w+.32,.22,2.96,0x424845,0,1,sign*.37);
        box(trim,side,y+h+.26,z,.198,1.05,d+.42,shade);
        box(trim,side,y+h+.84,z,.246,.13,d+.51,0x353a3b);
        box(trim,side,y+h+.98,z,.197,.54,d*.65,shade);
        box(trim,side,y+h+1.31,z,.251,.12,d*.67,0x474944);
        const a=z+sign*(d*.5+.023);
        put(shops,windows[n],x,y+h*.52,a,w-.18,h*.96,1,0xffffff,sign>0?0:PI);
        box(trim,x,y+h*.59,a+sign*.32,w+.19,.114,.93,0x354547,0,1,sign*.15);
        if(abs(x)<50)lantern(x+sign*w*.31,y+h*.59-.45,a+sign*.5);
      }
      box(trim,x,y+h+1.06,z,w+.17,.16,.21,0x535256);
      for(const k of [-1,0,1])obstacles.push({x:x+k*w*.314,z,r:2.37});
    }
    for(let i=0;i<8;i++){
      for(const s of [-1,1]){
        const x=s*(9.66+i*7.42);
        if(i!==3&&i!==6&&(s>0||i<4||i===7))rowHouse(x,218.9,6.77,4.54+cos(i)*.42,i%4);
        if(i!==4&&(s>0||i<4||i>=6))rowHouse(x+.47,230.2,6.87,5.15+.44*sin(x),(i+2)%4);
        if(i<3)rowHouse(s*(26.61+7.64*i),60-i*2,6.32,3.97+.56*i,(i+3)%4);
      }
    }
    // Cords of lanterns hang above the old street without blocking it.
    for(const x of [-41,-18,-7,7,18,41]){
      const h=bed(x,225)+4.38;
      let prev=[x,h,221];
      for(let j=1;j<=8;j++){
        const p=[x,h-.7*sin(PI*j/8),221+j];
        bar(trim,prev,p,.02,0x6d4432);if(j%2)lantern(x,p[1]-.235,p[2]);prev=p;
      }
    }
    plaque('中 庙 古 街','巢 湖    /    Z H O N G M I A O',-3.42,bed(-3.42,221.94)+1.93,221.94,.47,1.68,.625);
    for(const g of windows)g.dispose();
    // Turn the grain along the post, with the end grain hidden under
    // the beam and the stone shoe. Keep the existing timber draw.
    function paintedPost(g,x,y,z,w,h,tint,turn=0){
      put(timber,g,x,y,z,w,h,w,tint,turn);
      const b=z<144?timber.island:timber;
      for(let i=b.u.length-g.attributes.uv.count*2;i<b.u.length;i+=2){
        const u=b.u[i];
        b.u[i]=b.u[i+1];b.u[i+1]=u;
      }
    }
    function pavilion(x,z,r,tiers,y=bed(x,z)){
      const lakeside=x===lakeRest.x&&z===lakeRest.z;
      if(lakeside)dressedStone(ring,x,y-.86,z,r,1.96,r,0xe1e1da);
      else put(stones,ring,x,y-.78,z,r,1.96,r,0xf0e6d3,0,1.45);
      for(let i=0;i<8;i++){
        // The ridge switchback passes directly through this shelter.
        const a=x===471.41?PI*[.071,.25,.5,.75,1,1.23,1.39,1.7][i]:
          PI*.25*(i+.5)-(x===-450.57?.27:0);
        const u=x+r*.78*cos(a),v=z+r*.78*sin(a);
        if(lakeside){
          put(stones,ring,u,y+.205,v,.235,.18,.235,0xdad1bb);
          put(trim,ring,u,y+.317,v,.193,.058,.193,0x846e57);
          paintedPost(cyl,u,y+1.61,v,.134,3.05,0xe98161);
        }else put(solids,cyl,u,y+1.61,v,.134,3.05,.134,0xb8371c);
        put(trim,cyl,u,y+2.87,v,.172,.24,.172,0xe8b64f);
        obstacles.push({x:u,z:v,r:.16});
        if(i%2===0){
          bar(trim,[u,y+2.73,v+.3],[u,y+2.96,v+.3],.013,0x593817);
          lantern(u,y+2.53,v+.3);
        }
      }
      for(let i=0;i<tiers;i++){
        const final=i===tiers-1,rad=r*(1-i*.24);
        put(trim,ring,x,y+3.04+i*1.46,z,.926*rad,.25,.926*rad,0x743824);
        roof(x,y+3.02+i*1.46,z,rad*1.28,1.54,final?.08:rad*.488,8,0xb9cfce,true);
        if(!final)put(plaster,ring,x,y+4.28+i*1.46,z,.55*rad,.74,.55*rad,0xb9532a);
      }
      put(glow,cone,x,y+3.35+tiers*1.46,z,.163,.81,.163,0xcd9653);
    }
    for(const [x,z,title] of [[-268,230,'西 湾 亭'],[268,237,'芦 湾 亭'],[-254,367,'松 涛 亭'],
      [180,365,'东 岭 亭'],[355,-410,'望 塔 亭'],[137,-174,'观 澜 亭'],[515.5,-675,'听 风 亭'],
      [-371,-328,'落 日 亭'],[lakeRest.x,lakeRest.z,'临 湖 亭']]){
      pavilion(x,z,3.68,2);
      // The lakeside board faces the turn, clear of both the road
      // and the diagonal approach between the pavilion columns.
      const lakeside=x===lakeRest.x&&z===lakeRest.z;
      const px=x===-268?x-6.9:z===-675?x-2.5:x-4.6,pz=z+(lakeside?-1.35:4.5);
      plaque(title,'巢 湖    /    观 景 步 道',px,bed(px,pz)+1.5,pz,lakeside?-.98:.24,1.65,.56);
    }
    for(const side of [-1,1]){
      for(let j=0;j<7;j++){
        const x=side*(155+j*13),z=235+3*sin(j);
        if(westLoop(x,z)>6)house(x,z,9,7,4+j%2);
      }
    }
    // Compact fishing village: staggered runs of blue, slate, red and
    // concrete roofs. Lanes and drainage ponds remain clear of foundations.
    const roofColors=[0x547690,0x476074,0x2b5263,0x994a42,0x858679,0x547eba,0x383e44,0x62666a,0x424953,0x535853];
    const crowns=batch(leaf,false,true),shrubs=batch(leaf,false,false);
    // Four aged wall finishes, door surrounds and recessed wood windows.
    // One small atlas replaces individual window boxes on hundreds of houses.
    const walls=canvas(1024,512),villageWalls=batch(texture(walls.canvas),false);
    const wallPanels=[];
    // Right jamb, left jamb, lintel. The wall atlas also carries a
    // low-resolution impression for houses beyond the fishing cove.
    const blessings=[
      ['一帆风顺年年好','万事如意步步高','一帆风顺'],
      ['春风送暖千帆竞','渔火迎归万户明','满载而归'],
      ['门迎湖上千重浪','窗纳山中四季春','湖山入画'],
      ['平安二字值千金','和顺一门添百福','出入平安']
    ];
    for(let n=0;n<8;n++){
      const left=(n%2)*512,top=(n>>1)*128;
      walls.save();walls.translate(left,top);walls.beginPath();walls.rect(0,0,512,128);walls.clip();
      const rect=(color,x,y,w,h)=>{walls.fillStyle=color;walls.fillRect(x,y,w,h)};
      const tint=['#eeeadd','#dddbcf','#e5e1d3','#fbf7ea'][n>>1];
      rect(tint,0,0,512,128);
      const brick=(n===2||n===3);
      if(brick)for(let j=0;j<12;j++)for(let k=-1;k<22;k++){
        const l=156+Math.floor(23*cos(k*93+j*3));
        rect('rgb('+l+','+(l-3)+','+(l-16)+')',k*24+j%2*12,11*j,23,10);
      }
      // Rain tracks at the eaves and a tide mark just above the footing.
      // Vary by panel without advancing the island's vegetation seed.
      const stoneWash=Patina.grainMap(true);
      if(stoneWash){
        walls.save();walls.globalCompositeOperation='multiply';walls.globalAlpha=brick?.19:.14;
        walls.drawImage(stoneWash,0,(n*7)%31,512,128,0,0,512,128);walls.restore();
      }
      for(let j=0;j<19;j++)rect('#3b393212',0,0,512,1+j);
      for(let j=0;j<56;j++){
        const u=256+257*cos(j*19.43+n);
        rect('#534d420b',u,0,2+j%4,23+17*cos(j*5.1+n));
        rect('#5147370e',u,104-7*sin(j+n),16+j%11,16);
      }
      for(let k=0;k<260;k++)
        rect('#574f4214',256+255*sin(k*7.31+n),87+31*cos(k*11.36+n),1+k%6,1+k%9);
      rect('#736e63',0,113,512,15);rect('#444944',0,112,512,2);
      for(let i=0;i<512;i+=29)rect('#aea393',i,114,1,14);
      for(const x of [49,210,371]){
        const door=n%2===0&&x===210,frame=brick?'#533a30':'#4a4640';
        const bottom=door?127:91;
        rect('#44362846',x-3,26,101,bottom-18);
        rect(frame,x,23,92,bottom-22);rect('#877460',x+2,24,88,bottom-26);
        rect(door?'#281d18':'#344046',x+4,26,84,bottom-30);
        const pane=walls.createLinearGradient(0,32,0,84);
        pane.addColorStop(0,'#243439');pane.addColorStop(.53,n%3?'#697c7c':'#7a8682');
        pane.addColorStop(1,'#364140');
        for(let i=0;i<4;i++){
          const u=x+6+20*i;
          rect(door?['#72432f','#744b39','#533528','#623e2b'][n>>1]:pane,u,32,17,door?38:49);
          if(!door){
            rect('#c9ddd632',u,32,2,49);
            rect('#141c1e45',u,58+9*cos(n+i+.8*x),17,32);
            rect('#a5bbc220',u,39+i*3,17,5);
          }
          if(door){
            rect('#473228',u,76,17,46);rect('#5e4034',u+3,79,11,38);
          }
          rect(frame,u+8,32,1,door?42:49);
        }
        for(const y of [41,58,66])rect(frame,x+4,y,84,2);
        rect('#423b35',x-8,20,108,5);rect('#b9a17b',x-8,20,108,1);
        rect('#221d1c',x-4,25,100,2);rect('#16141366',x-4,27,100,2);
        rect('#38261655',x-2,bottom+3,103,3);
        rect('#a9a290',x-6,bottom,104,4);
        if(door){
          for(const u of [x+40,x+51]){
            rect('#281d15',u-2,72,6,13);
            rect('#b1915d',u-1,73,3,10);rect('#e7d19c',u-1,73,1,8);
          }
          const words=blessings[n>>1];
          walls.textAlign='center';walls.textBaseline='middle';walls.font='bold 8px serif';
          for(const side of [-1,1]){
            const u=x+46+side*52;
            rect('#982823',u-4,31,8,79);
            walls.fillStyle='#edbd78';
            [...words[side>0?0:1]].forEach((ch,j)=>walls.fillText(ch,u,38+j*11,8));
          }
          rect('#93221c',x+22,10,48,13);
          walls.fillStyle='#edbd78';walls.font='bold 10px serif';walls.fillText(words[2],x+46,17,44);
        }
      }
      if(stoneWash){
        walls.globalCompositeOperation='overlay';walls.globalAlpha=.28;
        walls.drawImage(stoneWash,0,(n*11)%31,512,128,0,0,512,128);
      }
      walls.restore();
      const pane=new T.PlaneGeometry(),uv=pane.attributes.uv;
      for(let i=0;i<4;i++)
        uv.setXY(i,(left+1+510*uv.getX(i))/1024,1-(top+127-126*uv.getY(i))/512);
      wallPanels.push(pane);
    }
    const gable=new T.BufferGeometry();
    gable.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,0,1,0],3));
    // The strip of limewash left of the first window in the wall
    // atlas also fits the narrow triangle under a pitched roof.
    gable.setAttribute('uv',new T.Float32BufferAttribute([
      3/1024,1-6/512,3/1024,1-109/512,34/1024,1-58/512
    ],2));
    gable.computeVertexNormals();
    const cottages=[];
    for(let row=0;row<15;row++)for(let j=0;j<35;j++){
      const x=-5-row*15.5+12*sin(.42*j+row*.17)+3*random(),z=-658+j*15.3+12*cos(row*.58)+random()*4;
      if(cottages.some(([u,v])=>hypot(x-u,z-v)<13.4))continue;
      if(!villageLot(x,z)||radius(x,z)>.954||nearPath(x,z,true)<8.5||pondD(x,z)<2||x< -185&&z< -564||
         x< -180&&z> -260||inPlot(x,z)||trees.some(([u,,v])=>hypot(u-x,v-z)<9))continue;
      const front=z> -270&&x< -74;
      const w=9+random()*3.8,d=(8.6+random()*4.1)*(front?.82:1);
      const h=front?3.04+.12*((j+row)%5):(row+j)%3===0?6.6:3.72;
      cottages.push([x,z]);
      const y=bed(x,z),yaw=.45*sin(.036*z)+.24*cos(row*.49)+.13*random(),c=cos(yaw),s=sin(yaw);
      const pick=Math.floor(random()*roofColors.length);
      // The old scatter also put houses on near-vertical walls above
      // the southern harbour. Keep plots that need at most one storey
      // of retaining wall, without changing the random layout.
      if([-1,1].some(i=>[-1,1].some(j=>abs(bed(x+i*c*w/2+j*s*d/2,z-i*s*w/2+j*c*d/2)-y)>3.25)))continue;
      if(quayDist(x,z)<9.1||streetDist(x,z)<17||x< -107&&z< -543&&z> -612||
        z< -544&&x< -42&&(radius(x,z)>.89||abs(bed(x-6,z)-bed(x+6,z))>2.1)||
        inRest(x,z,14))continue;
      const roofTint=front?[0x595855,0x525965,0x69665e,0x464d52,0x494d51][pick%5]:roofColors[pick];
      const metal=(j+row*5)%5===0;
      const enamel=[0x316998,0x28639e,0x6d98b8,0xb45852,0x396c7c][(row+2*j)%5];
      if((j*3+row)%7===0&&quayDist(x+7.6*c,z-7.6*s)>3){
        const u=x+7.6*c,v=z-7.6*s;
        put(wood,cyl,u,y+1.9,v,.17,4.4,.17,0x75533e);
        obstacles.push({x:u,z:v,r:.19});
        for(let k=0;k<3;k++)put(crowns,leafcard,u,y+4.39,v,8.4,7.9,1,0x91a769,k*PI/3);
      }
      cottage(x,y,z,w,d,h,yaw,roofTint,metal?enamel:null,(row+j*3)%4,(j+row)%3===0,j%4===0);
    }
    // 1:1 cove village: houses set back from the surveyed village lanes
    // (OSM 405675200 / 1503289824 / 405675205 after the same transform).
    // Doors face the lane. The 4 m site scan located the centres, but the
    // stepped plots above the cove can drop 9 m from eave to eave.
    {
      const sites=[[-293,-266],[-341,-262],[-301,-254],[-381,-246],[-365,-246],[-345,-246],[-321,-238],[-297,-230],[-333,-226],[-309,-222],[-345,-218],[-321,-210],[-309,-194],[-353,-194],[-337,-190],[-293,-190],[-325,-178],[-381,-178],[-353,-178],[-313,-170],[-297,-166],[-361,-158],[-397,-150],[-373,-130],[-381,-118],[-393,-106]];
      for(const [i,[x,z]] of sites.entries()){
        let qx=x,qz=z,bd=Infinity;
        for(const line of lanes)for(let k=1;k<line.length;k++){
          const [ax,az]=line[k-1],[bx,bz]=line[k],dx=bx-ax,dz=bz-az;
          const t=min(1,max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
          const px=ax+dx*t,pz=az+dz*t,d=hypot(x-px,z-pz);
          if(d<bd){bd=d;qx=px;qz=pz}
        }
        const yaw=Math.atan2(qx-x,qz-z),c=cos(yaw),st=sin(yaw);
        const w=8.6+random()*3.1,d=8.3+random()*3.2;
        // Anchor the doorstep at the road-facing edge. On a cut slope
        // the upper storey must also clear the uphill ground at the back.
        const grade=(a,b)=>bed(x+c*a+st*b,z-st*a+c*b);
        const y=max(grade(-.94,d/2),grade(.94,d/2),grade(0,d/2+.47))+.16;
        let crest=y;
        for(const a of [-.5,0,.5])for(const b of [-.5,0,.5])
          crest=max(crest,grade(a*(w+.7),b*(d+1.1)));
        const h=max(i%3===0?6.6:3.72,3.24*Math.ceil((crest-y+1.04)/3.24));
        const pick=Math.floor(random()*roofColors.length);
        const roofTint=roofColors[pick],metal=i%5===0;
        const enamel=[0x316998,0x28639e,0x6d98b8,0xb45852,0x396c7c][i%5];
        const variant=i%4,lit=i%3===1,laundry=i%4===0;
        if(i%6===2){
          const u=x+7.6*c,v=z-7.6*st;
          if(villageLot(u,v)&&bed(u,v)>.6){
            put(wood,cyl,u,bed(u,v)+1.9,v,.17,4.4,.17,0x75533e);obstacles.push({x:u,z:v,r:.19});
          }
        }
        cottage(x,y,z,w,d,h,yaw,roofTint,metal?enamel:null,variant,lit,laundry);
        const run=d/2+.37;
        const low=min(grade(-1.52,run+.4),grade(0,run+.4),grade(1.52,run+.4),y)-.5;
        dressedStone(cube,x+run*st,(y+low)/2,z+run*c,3.04,y-low,.86,0xccc3b4,yaw);
        if(y-grade(0,run+.59)>.29)
          dressedStone(cube,x+(run+.59)*st,(y+low-.2)/2,z+(run+.59)*c,2.54,y-low-.2,.36,0xb9b1a6,yaw);
      }
    }
    // A fixed skirt cannot reach the downhill corners of a rotated
    // building. Sample its perimeter against the same terrain as the road.
    function footing(x,y,z,w,d,yaw){
      const c=cos(yaw),s=sin(yaw);
      let base=y;
      for(const a of [-.5,0,.5])for(const b of [-.5,0,.5])
        base=min(base,bed(x+c*a*w+s*b*d,z-s*a*w+c*b*d));
      if(y-base<.45)return;
      const height=y-base+1.15;
      dressedStone(cube,x,y-.22-height/2,z,w+.05,height,d+.05,0x99968e,yaw);
    }
    function cottage(x,y,z,w,d,h,yaw,roofTint,enamel,variant,lit,laundry){
      footing(x,y,z,w,d,yaw);
      const c=cos(yaw),s=sin(yaw),metal=enamel!==null;
      // Build up to the underside of both eaves, including the gable
      // ends that used to leave a strip of sky between roof and wall.
      box(plaster,x,y+h/2-.58,z,w,h+1.16,d,0xd7d3c6,yaw);
      const pitch=.29,rise=d*.5*Math.tan(pitch);
      const hillside=x< -280&&z>=-270||x< -210&&z< -570;
      const grade=(a,b)=>bed(x+c*a+s*b,z-s*a+c*b);
      for(const a of [-1,1]){
        const span=d*.5+.52;
        box(metal?solids:slates,x+s*a*span/2,y+h+rise*.5+.03,z+c*a*span/2,w+.62,.22,
          span/cos(pitch)+.05,metal?enamel:roofTint,yaw,metal?1.2:2.52,a*pitch);
        put(villageWalls,gable,x+c*a*w/2,y+h,z-s*a*w/2,d,rise,1,0xcac7bf,yaw+a*PI/2);
        const stories=Math.round(h/3.3),story=h/stories;
        // Never run a bank through window glass. Where a storey steps
        // into the hillside, expose a stone retaining wall instead.
        const flank=hillside?max(grade(a*w/2,-d/2),grade(a*w/2,0),grade(a*w/2,d/2)):-Infinity;
        const rear=hillside&&a<0?max(grade(-w/2,-d/2),grade(0,-d/2),grade(w/2,-d/2)):-Infinity;
        if(hillside){
          box(timber,x+s*a*(d/2+.32),y+h-.18,z+c*a*(d/2+.32),w+.56,.147,.17,0x796454,yaw);
          box(timber,x+c*a*(w/2+.04),y+h-.073,z-s*a*(w/2+.04),d+.68,.163,.152,0x896e58,yaw+PI/2);
        }
        for(let level=0;level<stories;level++){
          const at=y+story*(level+.5);
          const panel=wallPanels[2*variant+(level||a<0?1:0)];
          if(rear>at-story*.27)
            dressedStone(cube,x-s*d/2,at,z-c*d/2,w,story,.098,0xbcb7a8,yaw);
          else put(villageWalls,panel,x+s*a*(d/2+.021),at,z+c*a*(d/2+.021),w,story,1,0xffffff,yaw+(a<0?PI:0));
          if(flank>at-story*.27)
            dressedStone(cube,x+c*a*w/2,at,z-s*a*w/2,d,story,.1,0xc1bdad,yaw+a*PI/2);
          else put(villageWalls,wallPanels[variant*2+1],x+c*a*(w/2+.021),at,z-s*a*(w/2+.021),
            d,story,1,0xf0f0ee,yaw+a*PI/2);
        }
      }
      box(trim,x,y+h+rise+.12,z,w+.86,.19,.3,0x444645,yaw);
      box(timber,x+s*(d/2+.48),y+2.86,z+c*(d/2+.48),3.12,.14,1.17,0x936f54,yaw,1,.17);
      if(lit)lantern(x+1.37*c+s*(d/2+.74),y+2.51,z-1.37*s+c*(d/2+.74));
      yards.save();yards.translate(x,z);yards.rotate(-yaw);
      yards.fillStyle='#ae0000';yards.fillRect(-w/2-2,-d/2-2,w+4,d+6);
      for(let k=0;k<5;k++){
        const r=.41*k;
        yards.fillStyle='#13210731';yards.fillRect(-w/2-r,-d/2-r,w+2*r,d+2*r);
      }
      yards.restore();
      for(const dx of [-.28,.28])for(const dz of [-.28,.28])
        obstacles.push({x:x+c*dx*w+s*dz*d,z:z-s*dx*w+c*dz*d,r:min(w,d)*.30});
      // A clothesline behind the eaves, anchored at both ends.
      if(laundry){
        const v=-d/2-1.42;
        const line=max(...[-2.27,0,2.27].map(u=>bed(x+c*u+s*v,z-s*u+c*v)))+2.08;
        for(const end of [-1,1]){
          const a=x+c*end*2.27+s*v,b=z-s*end*2.27+c*v,bottom=bed(a,b)-.48;
          paintedPost(cube,a,(bottom+line+.1)/2,b,.074,line+.1-bottom,0x906f5c,yaw);
          obstacles.push({x:a,z:b,r:.075});
        }
        box(trim,x+s*v,line,z+c*v,4.56,.027,.032,0x544e42,yaw);
        for(let k=-1;k<=1;k++)box(trim,x+c*1.13*k+s*v,line-.54,z-s*1.13*k+c*v,
          .89,1.1,.038,[0xb76641,0x26545b,0xeee4cb][k+1],yaw);
      }
    }
    // One small atlas for the whole street. Four pairs of handbills
    // share the bottom half with their lintels. Upper rows hold enamel
    // house numbers (in-game order, not real addresses).
    const ink=canvas(512,512),doorSigns=batch(texture(ink.canvas),false,false,0x24201c);
    const signFace=(x,y,w,h)=>{
      const g=new T.PlaneGeometry(),uv=g.attributes.uv;
      for(let j=0;j<4;j++)uv.setXY(j,(x+2+(w-4)*uv.getX(j))/512,1-(y+h-2-(h-4)*uv.getY(j))/512);
      return g;
    };
    ink.textAlign='center';ink.textBaseline='middle';
    const print=blessings.map((row,i)=>row.map((words,j)=>{
      const lintel=j===2,x=lintel?256:(i*2+j)*32,y=lintel?256+i*64:256,w=lintel?256:32,h=lintel?64:256;
      ink.fillStyle=['#91251e','#9c3423','#83211d','#a53729'][i];ink.fillRect(x,y,w,h);
      ink.strokeStyle='#e8a653';ink.lineWidth=1;ink.strokeRect(x+4,y+5,w-8,h-10);
      ink.font='bold '+(lintel?46:24)+'px "Kaiti SC","STKaiti","Songti SC",serif';
      [...words].forEach((ch,k)=>{
        const u=x+(lintel?44+56*k:16),v=y+(lintel?32:26+34*k);
        ink.fillStyle='#572117';ink.fillText(ch,u+1,v+1);
        ink.fillStyle='#ffe09d';ink.fillText(ch,u,v);
      });
      return signFace(x,y,w,h);
    }));
    for(const [i,[x,z,w,d,floors,turn,roof]] of strandHomes.entries()){
      const yaw=PI+turn,c=cos(yaw),s=sin(yaw),y=bed(x,z)+.18;
      const pos=(u,h,v)=>[x+c*u+s*v,y+h,z-s*u+c*v];
      cottage(x,y,z,w,d,floors*3.23,yaw,roofColors[roof],roof===0?0x376782:null,i%4,i%3===2,i===4||i===7);
      const l=i%4*128,t=(i>>2)*84;
      ink.save();ink.translate(l,t);
      ink.fillStyle='#353432';ink.fillRect(0,0,128,84);
      const blue=ink.createLinearGradient(0,0,22,82);
      blue.addColorStop(0,'#245975');blue.addColorStop(.42,i%3?'#174466':'#1a515e');blue.addColorStop(1,'#132f46');
      ink.fillStyle=blue;ink.fillRect(3,3,122,78);
      ink.strokeStyle='#eae6d2';ink.lineWidth=2;ink.strokeRect(6,6,116,72);
      ink.fillStyle='#fffbea';ink.font='bold 19px "PingFang SC",sans-serif';ink.fillText('南船塘',64,20);
      ink.font='bold 48px sans-serif';ink.fillText(String(i+1).padStart(2,'0'),64,55);
      for(const u of [13,115]){
        ink.fillStyle='#281f1b';ink.fillRect(u-3,40,6,6);
        ink.fillStyle='#b69e78';ink.fillRect(u-2,40,4,4);
        ink.fillStyle='#74401f94';ink.fillRect(u,45,2,4+(u+i)%9);
      }
      for(let j=0;j<53;j++){
        ink.fillStyle=j%3?'#be91685e':'#683e2287';
        ink.fillRect(62+57*sin(j*28+i),j%2?77-4*sin(j+i):5+3*cos(j-i),1+j%4,1+j%3);
      }
      ink.restore();
      const number=signFace(l,t,128,84),face=d/2;
      box(trim,...pos(w*.153,1.79,face+.037),.49,.325,.052,0x45423e,yaw);
      put(doorSigns,number,...pos(w*.153,1.79,face+.066),.48,.314,1,0xffffff,yaw);
      number.dispose();
      const pair=print[i%4];
      for(const side of [-1,1])put(doorSigns,pair[side>0?0:1],...pos(side*w*.102,1.46,face+.037),
        .221,2.06,1,0xffffff,yaw);
      put(doorSigns,pair[2],...pos(0,2.703,face+.037),1.24,.321,1,0xffffff,yaw);
      dressedStone(cube,x,y-.95,z,w+.22,1.9,d+.2,0x9e9380,yaw,1.25);
      obstacles.push({x,z,r:d*.49});
      const run=i>=3&&i<=6?(-631-z)/c:9;
      paintLane([[x+s*d*.5,z+c*d*.5],[x+s*run,z+c*run]],1.76,'#ac0000');
      dressedStone(cube,...pos(0,-.31,d*.5+.53),w*.46,.56,1.14,0xcfc6b7,yaw,1.18);
      if(i%3===1||i===3){
        // Canvas over a shallow porch with a timber lintel and drying poles.
        const span=w*.78,front=d*.5+1.96;
        const cloth=i===4?0xa96348:0x518d98;
        box(solids,...pos(0,2.72,front-1),span,.075,2.34,cloth,yaw,1,.19);
        box(timber,...pos(0,2.47,front+.145),span,.135,.086,cloth,yaw);
        for(let j=-3;j<=3;j++)box(trim,...pos(j*span*.144,2.69,front-1),.031,.16,2.32,0x797264,yaw,1,.19);
        box(timber,...pos(0,2.45,front),span,.14,.14,0x996d52,yaw);
        for(const side of [-1,1]){
          const post=pos((span*.5-.22)*side,.96,front);
          paintedPost(cyl,...post,.085,3.04,0x9b7357);
          obstacles.push({x:post[0],z:post[2],r:.1});
        }
      }
    }
    for(const row of print)for(const g of row)g.dispose();
    const wash=Patina.grainMap(false);
    if(wash){
      ink.globalCompositeOperation='multiply';ink.globalAlpha=.18;
      ink.drawImage(wash,0,0,512,512);
    }
    // West and east lake bends. Sample the grade under the post itself;
    // leave frequent gaps, and no guardrail across the pier and shore paths.
    // Only the movement grid needs the rail samples. Keep the bird
    // line-of-sight test on trunks and buildings, as for other low railings.
    const railFeet=[];
    {
      let prev;
      for(let i=1;i<ringRoad.length-1;i++){
        const [x,z]=ringRoad[i];
        const waterfront=(z> -245&&x< -274||z> -65&&x>145&&x<448||
          x>687&&z< -297&&z> -510||x< -450&&z< -305&&z> -560||
          x< -127&&z> -89&&z<41);
        if(!waterfront||i%32<2){prev=null;continue}
        const [a,b]=ringRoad[i-1],[u,v]=ringRoad[i+1],len=hypot(u-a,v-b);
        const px=x-(v-b)*3.04/len,pz=z+(u-a)*3.04/len;
        const y=bed(px,pz);
        if(y<.5||quayDist(px,pz)<6){prev=null;continue}
        put(trim,tube,px,y+.22,pz,.116,1.43,.116,0x41423a);
        if(i%6===1)put(trim,tube,px,y+.67,pz,.12,.17,.12,0xe9ac34);
        const cap=[px,y+.86,pz];
        if(prev){
          bar(trim,prev,cap,.136,0x292e29);
          const n=Math.ceil(hypot(px-prev[0],pz-prev[2])/.56);
          for(let j=1;j<n;j++)railFeet.push({x:mix(prev[0],px,j/n),z:worldZ(mix(prev[2],pz,j/n)),r:.13});
        }
        railFeet.push({x:px,z:worldZ(pz),r:.13});prev=cap;
      }
    }
    // The tree-lined arrival side of the harbour road. Local u is
    // positive towards the water, v follows the road towards the pier.
    {
      const yaw=Math.atan2(.768,.64),s=sin(yaw),c=cos(yaw);
      const X=(u,v)=>-223.4-c*u+s*v,Z=(u,v)=>-207.2+s*u+c*v;
      const grade=(u,v)=>bed(X(u,v),Z(u,v));
      for(const [i,v] of [-44,-33,-22,-11,1,12,23].entries()){
        const h=3.45+(i%3)*.23,y=grade(-6,v),turn=yaw-PI/2;
        const house=(b,u,t,l,w,d,tint,tilt=0)=>box(b,X(u,v),y+t,Z(u,v),l,w,d,tint,turn,1,tilt);
        footing(X(-8.1,v),y,Z(-8.1,v),10.1,7.4,turn);
        house(plaster,-8.1,h*.5-1.03,10.1,h+2.06,7.4,0xe8e7dc);
        house(trim,-8.1,-.04,10.18,1.24,7.48,0x565451);
        put(villageWalls,wallPanels[i%3===2?4:0],X(-4.33,v),y+h*.5,Z(-4.33,v),10.05,h,1,0xffffff,turn);
        for(const side of [-1,1]){
          house(slates,-8.1+side*2.06,h+.53,10.67,.2,4.34,0xafb5b5,side*.285);
          put(villageWalls,gable,X(-8.1,v+side*5.05),y+h,Z(-8.1,v+side*5.05),7.4,1.1,1,0xe0dfdb,yaw+(side<0?PI:0));
        }
        put(villageWalls,wallPanels[i%2?3:5],X(-11.84,v),y+h*.5,Z(-11.84,v),10.05,h,1,0xebe6dd,turn+PI);
        house(trim,-8.1,h+1.19,10.76,.16,.26,0x555653);
        house(wood,-3.95,2.91,5.18,.14,1.54,i%2?0x557174:0xa74e35,.11);
        for(let k=0;k<3;k++)house(trim,-4.3+k*.31,-.22-.12*k,3.2,1-.1*k,.64,0xb0aaa0);
        for(const a of [-5.7,-8.1,-10.5])for(let d=-4;d<5;d+=2)
          obstacles.push({x:X(a,v+d),z:Z(a,v+d),r:1.4});
      }
      // Parked island shuttle. Keep its wheels and body off the through lane.
      const U=2.26,V=-9.5,base=grade(U,V)-.055;
      yards.save();yards.globalCompositeOperation='lighter';
      yards.translate(X(U,V),Z(U,V));yards.rotate(-yaw);
      for(let j=0;j<3;j++){
        yards.fillStyle='#00910073';
        yards.fillRect(-1.03-.21*j,-2.1-.18*j,2.06+.42*j,4.2+.36*j);
      }
      yards.restore();
      const at=(a,h,b)=>[X(U+a,V+b),base+h,Z(U+a,V+b)];
      const part=(a,h,b,w,t,l,tint,pitch=0)=>box(tackle,...at(a,h,b),w,t,l,tint,yaw,1,pitch);
      part(0,.38,0,1.56,.22,3.94,0x323637);
      part(0,.62,0,1.61,.28,4.04,0xe2e9dd);
      part(0,.86,-1.86,1.64,.49,.36,0xeeeade);
      part(0,.88,-2.06,1.65,.11,.045,0x348194);
      part(0,.72,-2.08,.49,.16,.028,0x316d78);
      part(0,1.12,-2.04,1.67,.115,.088,0x272d30);
      part(0,2.05,0,1.84,.19,4.36,0xecefe5);
      part(0,1.94,0,1.82,.067,4.3,0x343c3d);
      for(const side of [-1,1]){
        part(side*.59,.8,-2.084,.28,.15,.05,0xffeac3);
        part(side*.89,1.43,-1.81,.17,.29,.11,0x3b4240);
        for(const b of [-1.83,.12,1.83])part(side*.773,1.37,b,.069,1.36,.077,0x2e3739);
        for(const b of [-1.39,1.41]){
          const pos=at(side*.744,.255,b);
          put(tackle,cyl,...pos,.32,.24,.32,0x23272a,yaw+PI/2,1,PI/2);
          put(tackle,cyl,...pos,.166,.255,.166,0xbfc1ba,yaw+PI/2,1,PI/2);
        }
      }
      for(const b of [-1,.24,1.34]){
        part(0,.85,b,1.42,.13,.53,0x556263);
        part(0,1.08,b+.22,1.41,.56,.13,0x3d4c51,.12);
      }
      for(let b=-1.6;b<=1.6;b+=.8)obstacles.push({x:X(U,V+b),z:Z(U,V+b),r:.88});
      for(const v of [-34,-26,-18,-2,6,17,26,31]){
        const x=X(4.23,v),z=Z(4.23,v),y=bed(x,z);
        yards.save();yards.globalCompositeOperation='lighter';
        for(let n=0;n<6;n++){
          yards.fillStyle='#0060005f';yards.beginPath();
          yards.arc(x+1.8+2*cos(n*2.2),z-1+sin(n*2.4)*1.9,2.45,0,2*PI);yards.fill();
        }
        yards.restore();
        const tip=[x+1.66,y+6.14,z-.81];
        bar(wood,[x,y-.52,z],tip,.32,0x927960,true);
        bar(wood,[x+.84,y+3,z-.43],[x-1,y+6.2,z+1],.18,0x81664f,true);
        obstacles.push({x,z,r:.27});
        for(let k=0;k<4;k++)put(crowns,leafcard,...tip,13,10,1,k%2?0x8fa24e:0x8ca766,k*PI/4,.91,k*.25);
        for(let k=0;k<3;k++)put(shrubs,leafcard,x,y+.78,z,3.1,2.35,1,0x6a954a,k*PI/3);
      }
      const x=X(3.53,2),z=Z(3.53,2),y=bed(x,z);
      plaque('渔 村 码 头  ↑','沿 湖 步 道    /    船 塘 湖 湾',x,y+1.89,z,yaw-PI,1.6,.66);
    }
    // Small groves between the last village houses and the fishing cove.
    for(let j=0;j<92;j++){
      const x=-301+151*(.5+.5*sin(j*13.824)),z=-246+143*(.5+.5*cos(j*5.81));
      if(radius(x,z)>.978||bed(x,z)<1.3||nearPath(x,z)<4||pondD(x,z)<2||
         cottages.some(([u,v])=>hypot(x-u,z-v)<9))continue;
      const y=bed(x,z),h=5.6+2.2*sin(j);
      put(wood,cyl,x,y+h*.34,z,.16,h*.81,.16,0x69533d);
      obstacles.push({x,z,r:.18});
      for(let k=0;k<3;k++)put(crowns,leafcard,x,y+h*.78,z,h*1.5,h*1.38,1,k?0x8aa655:0x9eb764,k*PI/3+j);
    }

    // Hand-laid paths link doorsteps to the road. Keep them within the
    // village, clear of the old boat pond and the shore.
    for(const [a,b,x,z] of laneSegments){
      const inVillage=(x,z)=>x>=-216&&x<=27&&z>=-634&&z<=-89;
      const inCove=(x,z)=>x>=-420&&x<=-250&&z>=-310&&z<=-78;
      if(inVillage(a,b)&&inVillage(x,z)||inCove(a,b)&&inCove(x,z)){
        const line=[[a,b],[x,z]];
        // The steep eastern spur has a worn gravel tread on the
        // terrain itself. Do not stretch courtyard slabs up its face.
        if(b< -564&&z< -564&&min(a,x)< -185&&abs(bed(a,b)-bed(x,z))>.55*hypot(a-x,b-z))continue;
        paintLane(line,6.1,'#750000');
        paintLane(line,4.6,'#fa0000');
      }
    }
    paintLane(southLane.slice(0,6),3.9,'#d00000');
    paintLane(boatWalk,2.6,'#ad0000');
    paintLane(beachLane,2.25,'#a20000');
    paintLane(quay,4.9,'#6d0000');
    paintLane(quay,3.25,'#d00000');
    for(const [x,z,a,b] of mainStreet)paintLane([[x,z],[a,b]],7.6,'#fc00ff');
    // The lane follows both legs either side of the village junction.
    // The outer envelopes double as collision footprints, leaving the
    // stone centreline and the mouths of the side lanes unobstructed.
    const laneInk=canvas(512,512),shopSigns=batch(texture(laneInk.canvas),false,false,0x18130e);
    const shopNames=['文峰酒家','巢湖银鱼','湖畔茶舍','渔家小馆','姥山客栈','三鲜食堂','渔村小卖部','手工虾饼'];
    // The old 64 × 512 strip stretched each character over twice as
    // wide as high. Draw on a physical 78:248 panel and pack four by two,
    // compensating for that packing in UVs on both faces of every sign.
    const boardFace=canvas(248,78);
    const blades=shopNames.map((name,i)=>{
      const x=i%4*128,y=(i>>2)*256;
      const bg=['#522e20','#893e2b','#274344','#533629','#293c31','#76372c','#273f43','#624028'][i];
      Patina.panel(boardFace,name,'lake',{bg,bd:'#c99e62'});
      laneInk.save();laneInk.translate(x,y);
      laneInk.fillStyle='#352216';laneInk.fillRect(0,0,128,256);
      laneInk.translate(4,4);laneInk.scale(120/78,1);
      laneInk.save();laneInk.translate(78,0);laneInk.rotate(PI/2);
      laneInk.drawImage(boardFace.canvas,0,0);laneInk.restore();
      laneInk.textAlign='center';laneInk.textBaseline='middle';
      laneInk.font='bold '+(name.length===5?41:50)+'px "Kaiti SC","STKaiti","Songti SC","Noto Serif CJK SC",serif';
      const ink=laneInk.createLinearGradient(0,10,0,238);
      ink.addColorStop(0,'#fff0c5');ink.addColorStop(.62,'#eac788');ink.addColorStop(1,'#d6a96c');
      [...name].forEach((a,j)=>{
        const cy=15+(j+.5)*219/name.length;
        laneInk.fillStyle='#241508';laneInk.fillText(a,40,cy+1.7,57);
        laneInk.fillStyle=ink;laneInk.fillText(a,39,cy,57);
      });
      laneInk.restore();
      const g=new T.PlaneGeometry(),uv=g.attributes.uv;
      for(let j=0;j<4;j++)uv.setXY(j,(x+4+120*uv.getX(j))/512,1-(y+252-248*uv.getY(j))/512);
      return g;
    });
    for(const [k,[ax,az,bx,bz]] of mainStreet.entries()){
      const len=hypot(bx-ax,bz-az),c=(az-bz)/len,s=(bx-ax)/len;
      const yaw=Math.atan2(-s,c);
      const X=(u,v)=>ax+c*u+s*v,Z=(u,v)=>az+s*u-c*v;
      for(const side of [-1,1])for(let j=0;j<10;j++){
        const i=(k*5+j+(side>0?1:0))%8;
        const shop=side===-1?j%4!==3:j%4===2;
        const v=12+j*10.9+(side>0?.9:0);
        if(j===5&&side>0||j===7&&side<0)continue;
        const span=10.45-(j%4===1?1.1:0);
        const edge=2.94+.18*cos(j*1.72+side),u=side*edge;
        const road=(a,d)=>bed(X(u+side*a,v+d),Z(u+side*a,v+d));
        const curb=road(0,0);
        // Raise the uphill end just enough to keep the landing above
        // the street. Let the foundation, not thin treads, meet the slope.
        const base=shop?max(curb,road(0,span/2)-.51,road(0,-span/2)-.51):curb;
        const depth=shop?5.6:7.3,step=shop?1.84:0,h=shop?3.68:3.18+.26*(j%3);
        const panel=wallPanels[shop?(i%2)*4:2*(i%4)];
        const turn=yaw-side*PI/2;
        const pos=(a,b,d)=>[X(u+side*a,v+d),base+b,Z(u+side*a,v+d)];
        const block=(m,a,b,d,w,t,l,tint,tilt=0)=>
          box(m,...pos(a,b,d),w,t,l,tint,turn,1,tilt);
        const masonry=(a,b,d,w,t,l,tint)=>dressedStone(cube,...pos(a,b,d),w,t,l,tint,turn);
        const threshold=shop?.6:.14;
        // A header and two window sills catch the low sun without
        // spanning the doorway or adding individual window draw calls.
        for(const end of [-1,1]){
          const d=end*span*.315;
          block(timber,step-.11,threshold+.265*(h-threshold),d,span*.206,.094,.134,0x886d56);
        }
        block(timber,step-.102,threshold+.82*(h-threshold),0,span*.215,.138,.144,0x875f43);
        // Whitewashed end walls and a darker, brick-height plinth.
        const mid=step+depth/2;
        footing(...pos(mid,0,0),span,depth,turn);
        block(plaster,mid,h/2-.35,0,span,h+.7,depth,0xe4e1d9);
        masonry(mid,-.14,0,span+.035,1.31,depth+.068,0x868785);
        put(villageWalls,panel,...pos(step-.052,(h+threshold)*.5,0),span,h-threshold,1,
          shop?0xd4cbbb:0xf4f5f5,turn);
        const angle=.28,rise=depth*.5*Math.tan(angle);
        for(const a of [-1,1]){
          const half=depth*.5+(a<0?step:0)+.43;
          block(slates,mid+a*half/2,h+rise-half/2*Math.tan(angle),0,span+.25,.16,half/cos(angle)+.07,0xa1a5a3,-a*angle);
          block(timber,mid+a*half,h+rise-half*Math.tan(angle)-.10,0,span+.3,.15,.15,0x8d7f74);
          put(villageWalls,gable,...pos(mid,h,a*span/2),depth,rise,1,0xe1dfd5,yaw+(a>0?PI:0));
        }
        block(trim,mid,h+rise+.06,0,span+.42,.16,.23,0x3c4042);
        for(const a of [-1,1])put(villageWalls,wallPanels[1+2*(i%4)],...pos(mid,h*.5,a*(span*.5+.026)),depth,h,1,
          0xf0efeb,yaw+(a>0?PI:0));
        if(shop){
          // Carry the porch and each tread down to a real footing even
          // on the steep leg. The central opening lines up with the door.
          const seat=(a,b,d,w,l,tint)=>{
            let foot=-.25;
            for(const sign of [-1,0,1]){
              const [x,,z]=pos(a-l*.5,0,d+sign*w*.5);
              foot=min(foot,bed(x,z)-base-.46);
            }
            masonry(a,(b+foot)/2,d,w,b-foot,l,tint);
          };
          seat(.892,.517,0,span,1.977,0x989487);
          masonry(.85,.566,0,span+.045,.108,2.01,0xdfdbcb);
          const flight=base+.62-road(-1.04,0);
          const steps=max(2,min(6,Math.ceil(flight/.225))),tread=.958/steps;
          for(let n=1;n<=steps;n++)
            seat(-.096-tread*(n-.5),.62-flight*n/(steps+1),0,1.94,tread-.002,n%2?0xd5cec0:0xc8c1b4);
          for(const end of [-1,1]){
            const wing=end*(span/4+.55);
            masonry(0,.779,wing,span/2-1.11,.32,.192,0xb0a897);
            masonry(0,.973,wing,span/2-1.08,.072,.228,0xe5dcca);
            for(const d of [1.24,span/2-.21]){
              paintedPost(cube,...pos(.04,2.035,end*d),.125,2.08,0x896a53,turn);
              masonry(.04,1.068,end*d,.186,.136,.188,0xa5a094);
            }
            block(timber,.555,3.039,end*(span/2-.21),.16,.149,2.68,0x937458);
          }
          block(timber,.046,3.101,0,span-.17,.19,.152,0x936d52);
          // Two bronze straps hang the sign below the projecting beam.
          // Keep both faces off the post, fascia and the corner planting.
          const corner=span/2-.21;
          const end=road(-.424,corner)-curb>.55?1.24:corner;
          if(end!==corner)block(timber,.555,3.039,end,.16,.149,2.68,0x937458);
          for(const a of [-1,1])block(trim,-.424+a*.19,2.896,end,.068,.186,.053,0x977245);
          block(timber,-.424,1.964,end,.128,1.776,.587,0x805c43);
          for(const a of [-1,1])
            put(shopSigns,blades[i],...pos(-.424,1.964,end+a*.069),.545,1.732,1,0xffffff,yaw+(a>0?PI:0));
          if(i%2){
            block(timber,.9,3.066,-3.45,.09,.117,2.04,0x87674d);
            block(trim,.38,2.948,-3.45,.027,.16,.027,0x674b30);
            lantern(...pos(.38,2.69,-3.45));
          }
        }else{
          masonry(-.195,-.17,0,2.19,.63,.38,0xc9c4b7);
          if(i%2===0){
            block(trim,-.3,2.59,3.49,.95,.62,.44,0xc8c8bb);
            for(let n=0;n<8;n++)block(trim,-.527,2.39+.057*n,3.49,.7,.03,.02,0x65645e);
            block(trim,-.19,1.57,4.04,.044,2.89,.04,0x756958);
          }
          if(i%3===0)block(trim,mid-.6,h+1,2,.66,2.05,.57,0x666057);
        }
        // Shoulder-height pots, dark under-eave shade and a broad cast
        // shadow on just one side of the lane, baked into the yard atlas.
        if((i+j*2)%3!==1){
          const [px,,pz]=pos(-.41,0,shop?-2.66:j%3?-3.9:3.16),py=bed(px,pz);
          put(timber,cone,px,py+.185,pz,.37,.63,.37,0xcf7555,0,1.18,PI);
          put(trim,cyl,px,py+.5,pz,.39,.085,.39,0x995538);
          for(let n=0;n<3;n++)put(shrubs,leafcard,px,py+.83,pz,1.42,1.24,1,0x91a95b,yaw+n*PI/3);
          obstacles.push({x:px,z:pz,r:.33});
        }
        for(let a=.83;a<step+depth;a+=1.58)for(let d=-span/2+.78;d<span/2;d+=1.56){
          const [x,,z]=pos(a,0,d);
          obstacles.push({x,z,r:.94});
        }
        yards.save();yards.translate(X(u,v),Z(u,v));yards.rotate(yaw*-1);yards.scale(side,1);
        for(let n=0;n<3;n++){
          yards.fillStyle='#0098005e';yards.globalCompositeOperation='lighter';
          yards.fillRect((side>0?-3.38:-.78)-.22*n,-span/2-.13*n,5,span+.26*n);
        }
        yards.restore();
      }
    }
    for(const blade of blades)blade.dispose();
    gable.dispose();
    for(const pane of wallPanels)pane.dispose();
    // Tea terraces above the village, following the western fold.
    for(let j=0;j<18;j++)for(let i=0;i<14;i++){
      const x=217+4*j+6*cos(i*.24),z=-655+10*i+2.1*j;
      if(nearPath(x,z)>4)box(solids,x,bed(x,z)+.18,z,2.3,1.8,10.1,0x446d39,.08*sin(i*.24));
    }
    // The abandoned hotel follows the skew axis of the lake edge. Five
    // storeys above grade, open portico, and lower links between the wings.
    {
      const {x,z}=hotel,angle=hotelYaw,c=hotelC,s=hotelS;
      const site=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
      let state=803231;
      const pick=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      // Seed at the end of the original construction phase so a change in
      // window count cannot move randomised props in other districts.
      for(let i=0;i<1800;i++)random();
      // Reuse one tile of rain stains, patched cement and formwork seams.
      const wall=canvas(256,256);
      wall.fillStyle='#d2d0c8';wall.fillRect(0,0,256,256);
      for(let i=0;i<1100;i++){
        wall.fillStyle=i%3?'#37382112':'#fff7cb22';
        wall.fillRect(pick()*256,pick()*256,1+pick()*8,1+pick()*4);
      }
      for(let i=0;i<120;i++){
        wall.fillStyle=i%4?'#38372b0b':'#63442b12';
        wall.fillRect(pick()*256,(i*67)%231,1+pick()*3,7+pick()**3*66);
      }
      wall.fillStyle='#32343333';
      for(let j=0;j<256;j+=64)wall.fillRect(0,j,256,1);
      for(let j=0;j<256;j+=128)wall.fillRect(j,0,1,256);
      // Chipped patches and old runoff stains on the exposed masonry.
      for(let j=0;j<23;j++){
        const x=128+123*cos(j*1.48),y=127+123*sin(j*2.28);
        for(let i=0;i<35;i++){
          wall.fillStyle=i%4?'#5e44270d':'#28261812';
          wall.fillRect(x+15*sin(i*42+j),y+9*cos(i*2.71),2+4*cos(i),1+i%4);
        }
      }
      for(let i=0;i<17;i++){
        wall.fillStyle='#4c381e17';wall.fillRect(123+118*sin(i*21.2),0,1+i%3,17+6*i);
      }
      const concrete=batch(texture(wall.canvas),true);
      const slab=(u,y,v,w,h,d,color=0xbbb8ac,turn=0,pitch=0)=>{
        const [a,b]=site(u,v);
        box(concrete,a,y,b,w,h,d,color,angle+turn,1,pitch);
      };
      const block=(u,v,r)=>{
        const [a,b]=site(u,v);
        obstacles.push({x:a,z:b,r});
      };
      // The hotel was authored on the old 14 m terrace; the 1:1 DEM puts
      // the shelf at hotelBase (8.5 m). Set the storey stack to the shelf
      // and shift the absolute podium/entrance heights by the same 5.5 m
      // (they were all still on the old 14 m datum and hung in the air).
      const ground=hotelBase,storey=3.6;
      // Keep gallery, column collisions and the entrance on the same grid.
      {
        function wing(start,n,v,depth,levels,core){
          const w=n*6,mid=start+w/2,roofY=ground+levels*storey;
          const edge=depth/2-.52;
          slab(mid,ground-.42,v,w,.89,depth,0x8d8b81);
          slab(mid,ground+storey*(levels+1)/2,v,w-.6,storey*(levels-1),.42,0x393931);
          // Long cast columns pass through all floor slabs. Set back the
          // unfinished masonry to cast the openings into deep shadow.
          for(const side of [-1,1]){
            const face=v+side*edge;
            for(let k=0;k<=n;k++){
              const u=start+6*k;
              // Span the lobby exit and the opening onto the first court.
              // Carry the upper pier on a lintel, clear of the walking line.
              const portal=v===-14&&abs(u-court.axis)<lobby.half;
              const first=portal?1:0;
              slab(u,ground+storey*(levels+first)/2,face,.62,(levels-first)*storey,.72);
              if(portal)slab(u,ground+storey-.39,face,12.6,.49,.86,0x797367);
              else block(u,face,.45);
              if(k===n)break;
              for(let j=1;j<levels;j++){
                const y=ground+j*storey;
                const open=pick();
                if(v===-14&&side<0&&abs(u+3-court.axis)<court.half&&j<=3){
                  // Missing window units facing the atrium. A low course of
                  // uneven infill, snapped mullions and rust drips survive.
                  slab(u+3,y+.37,face,5.4,.44,.38,0x867668);
                  for(let k=0;k<6;k++){
                    const h=.19*(1+Math.floor(6*pick()**2));
                    slab(u+.77+.89*k,y+.59+h/2,face,.868,h,.29,k%3?0x935a40:0x784938);
                  }
                  slab(u+2,y+2.77,face-.24,.084,1.1,.11,0x51453c,0,.3);
                  if(open>.42)slab(u+4,y+1.77,face-.25,.096,3.31,.09,0x5d5346);
                  slab(u+1,y+2.35,face-.28,1.87,.11,.09,0x695f4f);
                  continue;
                }
                if(levels===5&&side<0&&(v===-16||v===-14)&&open>.17){
                  // Recessed blue glazing interrupted by empty bays.
                  slab(u+3,y+1.75,face-.39,5.36,3.17,.09,open>.61?0x365768:0x203544);
                  for(const dx of [.36,3,5.64])slab(u+dx,y+1.76,face-.49,.17,3.53,.29,0xe4cfa4);
                  continue;
                }
                if(open>.14)slab(u+3,y+.63,face-side*.16,5.39,1,.33,0xb2aea4);
                if(open>.56)slab(u+1.51,y+2.17,face-side*.41,2.36,2.4,.42,
                  pick()<.58?0xa97259:0x918b7c);
                if(open<.25)slab(u+4.3,y+1.91,face-side*2.2,3.33,3.31,.32,0x6f6356);
                if(pick()<.17)slab(u+.38,y+3.07,face+side*.54,.15+pick()*.24,1.08,.06,0x675b44);
              }
              if(k%2===0){
                slab(u,roofY+.53,face,.49,.95,.59,0x918a7f);
                for(const dx of [-.14,.14])slab(u+dx,roofY+1.12,face,.048,.86,.046,0x79482d);
              }
            }
            slab(mid,roofY+.39,face,w,.56,.22,0x979588);
          }
          for(let j=1;j<=levels;j++){
            const y=ground+j*storey;
            slab(mid,y,v,w+.68,.35,depth+.62,j===levels?0xd0ccc2:0x99958c);
            if(j<levels)for(const side of [-1,1])
              slab(mid,y-.26,v+side*edge,w+.55,.33,.43,0x77766f);
          }
          // A broken grid of tar seams, discoloured concrete and unsurfaced
          // repair panels helps the individual bays read from the hillside.
          for(let j=0;j<n;j++){
            const a=start+6*j;
            slab(a+.08,roofY+.185,v,.07,.024,depth-.52,0x75746c);
            if(j%3!==1)slab(a+2.95,roofY+.188,v+sin(a)*depth*.21,
              4.66+.81*cos(a),.019,depth*.35,j%2?0xaca99c:0x969385);
          }
          // Open stairwells are visible behind the broken end walls. Leave
          // the ground-floor colonnade open and block the first flight only.
          const u=core>0?start+w-3:start+3;
          slab(u,roofY+1.36,v,6.3,2.7,7.1,0xaaa69a);
          slab(u,roofY+2.85,v,6.84,.31,7.64,0xc1bcb4);
          slab(u,roofY+1.26,v+3.58,1.45,2.25,.08,0x363631);
          // Uncapped service ducts, rain-blackened vents and patchy roof screed.
          for(let i=1;i<n;i+=3){
            const a=start+i*6,b=v+sin(i*13)*3;
            if(abs(a-u)<5)continue;
            slab(a,roofY+.036,b,6.3,.09,3.6,0x8d897c);
            slab(a,roofY+.47,b,2,.9,1.47,0xa29888);
            slab(a,roofY+.93,b,1.68,.05,1.14,0x363934);
          }
          for(let j=0;j<levels;j++){
            const y=ground+j*storey;
            for(const side of [-1,1])
              slab(u+side*1.27,y+1.8-side*.9,v,2.47,.23,5.48,0x999587,0,-side*.34);
            slab(u,y+1.8,v+3.22,5.03,.22,1.75,0x989586);
          }
          for(const dx of [-1.25,1.25])for(const dz of [-1.4,1.2,3.2])block(u+dx,v+dz,1.4);
        }
        // Stepped lake front, two guest wings, and an open courtyard on
        // the village side. The entrance axis points back up the tea path.
        for(const args of guestWings)wing(...args);
        // Recessed central lobby and drop-off. The first floor is clear so
        // walkers can see through to the court and the lake behind it.
        for(const [u,v,w,d,h] of [[-45,7,16,19,4],[-2.5,7,23,19,3],[33.5,6,7,17,4],
          [17,14.5,36,12,3],[-10,24,18,15,2],[-13,37,12,11,2],[38,37.5,6,10,3]]){
          for(let j=1;j<=h;j++)slab(u,ground+j*storey-.16,v,w,.32,d,0xacaa9f);
          for(const a of [-1,1])for(const b of [-1,1]){
            const px=u+a*(w/2-1),pz=v+b*(d/2-1);
            slab(px,ground+h*storey/2,pz,.75,h*storey,.75);
            block(px,pz,.5);
          }
        }
        // Retain strips of bare paving and shadows along the broken edges.
        // Each open court has its own ground cover and a clear route across it.
        for(const [u,v,w,d] of [[15,32,37,18],[19.5,3,19,9],[-25,8,20,13]]){
          for(const sign of [-1,1]){
            slab(u,ground+.018,v+sign*(d/2-.9),w,.05,1.72,0x958e7e);
            for(let j=0;j<7;j++){
              const [a,b]=site(u+sign*(w/2-1.35)+.49*sin(j),v+(j-3)*d/8);
              const h=.6+.89*(.5+.5*sin(2*j+u));
              put(shrubs,leafcard,a,ground+h*.4,b,1.8,h,1,j%2?0x868649:0xaa995d,j*.74);
              if(j%2===0)put(stones,boulder,a+.21,ground+.16,b,.91,.58,.61,0x968f80,j);
            }
          }
          const [a,b]=site(u+w*.36,v-d*.28);
          for(const sign of [-1,1]){
            bar(wood,[a,ground,b],[a+sign*.36,ground+3.6,b+.18],.12,0x63523d,true);
            bar(wood,[a,ground+1.75,b],[a+sign*1.6,ground+2.7,b+.67],.074,0x655343,true);
            put(shrubs,leafcard,a+sign*.81,ground+3,b+.18,2.6,2.9,1,0x8a914a,sign*.85);
          }
          obstacles.push({x:a,z:b,r:.27});
        }
      }
      // Two rising drives, a covered drop-off at the first guest floor,
      // and a lower lake-facing forecourt. Reuse the concrete draw call.
      const {axis,half,bend,radius:turn,width,base,top}=court;
      const here=(r,d,h)=>{const [a,b]=site(axis+r,-d);return [a,h,b]};
      const face=(r,d,y,w,l,h,color)=>slab(axis+r,y,-d,w,h,l,color);
      function barrier(a,b,r=.28){
        const count=Math.ceil(hypot(b[0]-a[0],b[2]-a[2])/(r*2));
        for(let j=0;j<count;j++)obstacles.push({
          x:mix(a[0],b[0],j/count),z:mix(a[2],b[2],j/count),r
        });
      }
      // Quads match the crossfall. The final masonry pass projects all
      // slabs and curved sections into the same building coordinates.
      function strip(a,b,c,d,tint,upward=false){
        const mesh=concrete.island,idx=mesh.p.length/3;
        const normal=new V().subVectors(new V(...b),new V(...a))
          .cross(new V().subVectors(new V(...c),new V(...a))).normalize();
        const reverse=upward&&normal.y<0;
        if(reverse)normal.negate();
        rgb.set(tint);
        for(const p of [a,b,c,d]){
          mesh.p.push(...p);mesh.n.push(normal.x,normal.y,normal.z);
          mesh.c.push(rgb.r,rgb.g,rgb.b);
          mesh.u.push(0,0);
        }
        for(const i of reverse?[0,2,1,0,3,2]:[0,1,2,0,2,3])mesh.i.push(idx+i);
      }
      // The curved plaza terminates on a low, capped retaining wall.
      face(0,63,base-.18,66.6,16,.36,0xbcb8ae);
      face(0,73.5,base-.18,84,5,.36,0xbcb8ae);
      for(let j=0;j<64;j++){
        const r=42*cos(PI*j/64),q=42*cos(PI*(j+1)/64);
        const u=courtRim(r),v=courtRim(q);
        strip(here(r,76,base),here(q,76,base),here(q,v,base),here(r,u,base),
          j%9===0?0xc1bdb5:0xbcb8ae,true);
        const a=here(r,u,base+.39),b=here(q,v,base+.39);
        const len=hypot(u-v,q-r),yaw=Math.atan2(b[0]-a[0],b[2]-a[2]);
        box(concrete,(a[0]+b[0])/2,base-3.8,(a[2]+b[2])/2,.54,8.42,len+.05,0x978e81,yaw);
        box(concrete,(a[0]+b[0])/2,base+.45,(a[2]+b[2])/2,.68,.14,len+.05,0xc8beab,yaw);
        barrier(a,b);
      }
      for(const side of [-1,1]){
        // Parametric radial offsets keep the left and right wheel paths
        // parallel. Closing both sides prevents stepping through a wall
        // and snapping from plaza height to the upper floor.
        const at=(t,off,h)=>here(side*(half+(turn+off)*sin(PI*t/2)),
          bend-(turn+off)*cos(PI*t/2),h);
        for(let j=0;j<40;j++){
          const a=j/40,b=(j+1)/40,y=laneHeight(a),h=laneHeight(b);
          strip(at(a,-width,y),at(a,width,y),at(b,width,h),at(b,-width,h),
            j%8?0xaca799:0xa29e94,true);
          for(const edge of [-1,1]){
            const off=edge*width;
            const p=at(a,off,y),q=at(b,off,h),l=at(a,off,12),m=at(b,off,12);
            const wall=(a,b,c,d,col)=>side*edge<0?strip(a,b,c,d,col):strip(b,a,d,c,col);
            wall(p,q,m,l,0x897d6a);
            // Join the masonry and coping at shared heights, including
            // the low ends where the ramp meets the plaza.
            const crest=(t,y)=>y+.19+.64*fade((1-t)*4);
            const ya=crest(a,y),yb=crest(b,h);
            for(const sign of [-1,1]){
              const band=(w,bottom,lo,hi,color)=>{
                const r=off+sign*w;
                const A=at(a,r,ya+lo),B=at(b,r,yb+lo);
                const C=at(b,r,bottom?h-.02:yb+hi),D=at(a,r,bottom?y-.02:ya+hi);
                if(sign===edge)wall(A,B,C,D,color);
                else wall(B,A,D,C,color);
              };
              band(.19,true,.01,0,j%7?0xa25d43:0x96533e);
              band(.245,false,.105,0,0xd0c0a5);
            }
            strip(at(a,off-.245,ya+.105),at(a,off+.245,ya+.105),
              at(b,off+.245,yb+.105),at(b,off-.245,yb+.105),0xe2d2b7,true);
            if(j===39){
              const w=.245*side;
              strip(at(b,off+w,h-.03),at(b,off-w,h-.03),
                at(b,off-w,yb+.105),at(b,off+w,yb+.105),0xb0a08d);
            }
            barrier(p,q);
          }
        }
      }
      // The disused hotel has its own windblown scrub. A local seed keeps
      // the village, other trees and bird perches stable between revisions.
      let seed=119049;
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const brush=canvas(384,192);
      for(let i=0;i<680;i++){
        const a=(rand()+rand())*150+42,lean=106*(rand()-.5);
        const h=27+rand()**2*148,tip=192-h;
        brush.beginPath();brush.moveTo(a,194);
        brush.quadraticCurveTo(a+lean*.28,tip+h*.23,a+lean,tip);
        brush.lineTo(a+lean*.47,tip+h*.35);
        brush.lineTo(a+rand()*4+1,194);brush.closePath();
        brush.fillStyle=['#947045','#735839','#baa064','#cabe83','#796635','#aaa467'][i%6];
        brush.fill();
        if(h>124&&i%3===0){
          brush.strokeStyle='#d7bd81';brush.lineWidth=2;
          brush.beginPath();brush.moveTo(a+lean,tip);
          brush.lineTo(a+lean*1.18,tip-10);brush.stroke();
        }
      }
      const dry=batch(texture(brush.canvas),false,false);
      dry.cutout=true;
      function tuft(r,d,h,green=false){
        const [a,b]=courtPoint(r,d),y=hotelFloor(a,b),yaw=PI*rand();
        for(let j=0;j<2;j++)
          put(green?shrubs:dry,leafcard,a,y+h*(green?.29:.35),b,
            h*(green?1.62:2.23),h,1,green?0xa0ad64:0xffefd2,yaw+PI*j/2,.71+.47*rand());
      }
      // Forked snags mixed with uneven live crowns. Only the trunk
      // blocks walking. Fine limbs and leaf cards reuse the island batches.
      function snag(r,d,height,live){
        const [a,b]=courtPoint(r,d),y=bed(a,b);
        const lean=(rand()-.5)*1.63,wide=height*.028;
        const foot=[a,y-.48,b],joint=[a+lean*.5,y+.36*height,b+.22];
        bar(wood,foot,joint,wide,0x92755b,true);
        obstacles.push({x:a,z:b,r:wide});
        for(let j=0;j<5;j++){
          const az=j*2.4+r,reach=(.13+.21*rand())*height;
          const fork=[joint[0]+cos(az)*reach*.56,y+height*(.48+.055*j),joint[2]+sin(az)*reach*.56];
          const tip=[a+cos(az)*reach+lean,y+height*(.66+.088*j),b+sin(az)*reach];
          bar(stems,joint,fork,wide*.48,0x967861,true);
          bar(stems,fork,tip,wide*.28,0x967861,true);
          for(let k=0;k<(live?1:3);k++){
            const t=.32+.26*k,dir=az+(k%2?1.12:-1.17);
            const root=fork.map((n,i)=>mix(n,tip[i],t));
            const end=[root[0]+cos(dir)*.16*height,root[1]+height*(.08+.19*rand()),root[2]+sin(dir)*.18*height];
            bar(stems,root,end,wide*.139,0xaa937f,true);
            if(!live){
              const p=end.map((n,i)=>mix(root[i],n,.68));
              bar(stems,p,[p[0]+.07*height*cos(az),p[1]+height*.14,p[2]+.07*height*sin(az)],wide*.068,0xb8a188,true);
            }
          }
          if(live||j===1&&rand()<.62){
            const w=height*(live?.54+rand()*.27:.24);
            for(let k=0;k<3;k++)put(crowns,leafcard,...tip,w,w*.93,1,
              live?[0x9da350,0x697a40,0xaabc6b][j%3]:0xab8144,az+k*PI/3);
          }
        }
      }
      for(const [r,d,h,live] of [
        [-69,56,10,1],[-61,62,8,0],[-53,51,12,1],[-46,55,8.6,0],[-39,48,10,1],
        [-33,46,6,0],[-44.3,62,4.7,0],[-43,76,5,1],[-35,81,4.3,0],
        [31,46,7,0],[39,48,11,1],[46.3,52,11.6,1],[48,57,8,0],[45.7,61.5,4.8,0],
        [52,46,10,1],[57,54,9,1],[64,59,6,0],[76,43,14,1],[86,51,11,1],
        [42,78,4.1,0],[31,82,5.1,0],[21,85,4,0]
      ])snag(r,d,h,live);
      for(const side of [-1,1]){
        for(let i=0;i<245;i++){
          const r=24+rand()*45,d=45+rand()*29;
          if(d>67&&r<49||hypot(r-half,bend-d)<turn+width+.9)continue;
          const [a,b]=courtPoint(side*r,d);
          if(nearPath(a,b)<2||bed(a,b)<2)continue;
          tuft(side*r,d,.45+rand()**2*1.96,i%4===0);
        }
        for(let i=0;i<80;i++){
          const r=side*(6+rand()*36),d=courtRim(r);
          tuft(r,d-.22-rand()*.43,.22+rand()**3*1.24,i%5===1);
          if(i%2===0)tuft(r,d+rand()*2+.53,.9+rand()*1.26,i%3===0);
        }
        for(let i=0;i<32;i++){
          const r=side*(5+rand()*13);
          tuft(r,57.7+rand()*.79,.25+rand()**3*1.42,i%6===0);
        }
        for(let j=0;j<38;j++){
          const t=rand()*PI*.5,R=turn-width-.54-rand()*.72;
          const r=side*(half+R*sin(t)),d=bend-R*cos(t);
          tuft(r,d,.32+rand()*.93,j%6===0);
          if(j%3===0){
            const [a,b]=courtPoint(r,d);
            box(concrete,a,base+.09,b,.35+rand()*.42,.23,.28,0xab9483,t,1,.26*rand());
          }
        }
      }

      // Tufts pushing through joints where the asphalt has broken up.
      for(const [r,d,h] of [[-31,69,.86],[-22,73,.58],[-10,63,.82],[7,65,.51],
        [19,70,.82],[25,75,1.26],[29,67,.63],[-19,61,.5],[15,77,.27]]){
        for(let i=0;i<8;i++)tuft(r+rand()*1.7,d+.48*rand(),h*(.24+rand()),i===3);
      }
      // Clad the central podium; the vehicle enters through a shallow
      // segmental side arch, crosses under the roof and exits opposite.
      const sand=0xebcda2,stoneTrim=0xf7dcb4;
      face(0,50.85,(top+base)/2-.19,34,12.8,top-base+.32,0xb9b1a0);
      face(0,57.4,base+.28,34.28,.48,.62,0x9e968a);
      for(const y of [8.92,10.42,10.72,11.31])
        face(0,57.32,y,34.12,.24,.14,y>11?0xd3cbbb:0x9d9487);
      for(let j=-8;j<=8;j++)face(j*1.95,57.26,9.65,.035,.04,1.4,0x958a79);
      face(0,50.5,top-.13,34,8.72,.26,0xaaa494);
      // The covered drive runs across the front of the abandoned hall.
      // No glazing across the centre bay. The rear flight reaches the
      // open ground storey just before the first guest-room floor slab.
      barrier(here(-half,56.35,0),here(half,56.35,0),.68);
      const jamb=4.1,lintel=16.85,roof=22.6;
      face(0,44.61,(roof+lintel)/2,34,.74,roof-lintel,0x746955);
      face(0,45,lintel,8.9,.46,.33,0xb4a58b);
      face(0,42.6,top-.19,34,7.2,.38,0x8f8a7d);
      const stair=lobby.half;
      for(const side of [-1,1]){
        const centre=side*(half+stair)/2;
        face(centre,44.6,(lintel+top)/2,half-jamb,.68,lintel-top,0x8e7e67);
        barrier(here(side*jamb,44.6,0),here(side*half,44.6,0),.48);
        for(const r of [4.36,10,15.3]){
          face(side*r,45,14.6,.58,.54,4.62,0xcaaf85);
          if(r>5)face(side*(r-2.64),44.98,14.75,4.42,.12,3.53,0x373938);
        }
        // Raised side galleries overlook the stairs. Broken brick infill,
        // unglazed openings and a high transom leave the ruin open to light.
        face(centre,32.5,(ground+top)/2,half-stair,13,top-ground,0x837967);
        barrier(here(side*stair,26,0),here(side*half,26,0),.48);
        barrier(here(side*stair,26,0),here(side*stair,39,0),.32);
        barrier(here(side*16.76,26,0),here(side*16.76,44.65,0),.45);
        face(side*16.76,35,(roof+17)/2,.48,19,roof-17,0xafa38d);
        face(side*16.76,35,top+.42,.48,19,.84,0x877260);
        for(const d of [26,30.6,35.2,39.8,44.4]){
          face(side*16.7,d,14.65,.6,.64,4.85,0xb6aa92);
          if(d<44)face(side*stair,min(d,lobbyTop),top+.47,.3,.33,.94,0x978770);
          if(d>40)continue;
          face(side*16.73,d+2.3,16.8,.56,4.1,.3,0x726353);
          if((d===26)===(side<0))face(side*16.64,d+1.7,top+1.52,.32,2.85,1.53,0x905f47);
        }
        // Rusted curtain rails and remnants of shuttering on the flanks.
        for(const d of [28,33,37.4]){
          const r=side*3.986,y=stairHeight(d);
          if(top-y<.7)continue;
          for(let i=0;i<12;i++){
            const h=(top-y-.2)*(.16+.83*pick());
            face(r,d+pick()*2,top-h/2,.034,.046+pick()*.18,h,i%3?0x746250:0x604c38);
          }
        }
        for(const h of [.42,.91])
          bar(trim,here(side*stair,26,top+h),here(side*stair,39,top+h),.047,0x764e39);
        for(const d of [28.5,37.6]){
          const r=side*7;
          face(r,d,17.42,.82,.87,10.32,0x9e927d);
          face(r,d,top+.56,1.06,1.12,1.12,0x625d50);
          block(axis+r,-d,.7);
        }
        // A daylight slot with the remains of a steel skylight.
        face(side*11,35,roof,12,19.4,.44,0x9a978b);
        for(const r of [5.12,16.86])face(side*r,35,roof+.49,.25,19.3,.61,0x968a77);
        for(const r of [5,7,16.6])face(side*r,35,roof-.49,.52,19.1,.61,0x716857);
        for(const d of [26.8,31,35.2,39.4,43.6]){
          face(side*10.92,d,roof+.236,11.3,.084,.035,0x6e6a61);
          face(side*11,d,roof-.46,11.78,.42,.62,0x7a7569);
        }
      }
      for(const d of [27.75,42.25])face(0,d,roof,10,5,.44,0x958e81);
      for(let i=0;i<6;i++){
        const d=30.3+i*1.88;
        bar(trim,here(-5,d,roof),here(5,d,roof),.094,0x674838);
        if(i%2)bar(trim,here(4.81,d,roof),here(4.33,d+.38,roof-1.8),.033,0x5b3729);
      }
      const tread=lobby.run/lobby.steps;
      for(const start of [lobby.back,upperStart])for(let i=0;i<lobby.steps;i++){
        const d=start+(i+.5)*tread,y=stairHeight(d);
        face(0,d,y-.13,2*stair,tread,.26,i%4?0x9c998f:0x918d83);
        face(0,d-tread*.5+.04,y-.019,2*stair,.08,.043,0xc3bba6);
      }
      face(0,lowerEnd+1,stairHeight(lowerEnd)-.18,8,lobby.landing,.36,0x837e71);
      face(0,25.65,ground-.15,8,.7,.31,0x918a7b);
      // Windblown fragments collect against the side walls rather than
      // filling the walking lane. Branching fissures run across the slab.
      for(const [r,d,y] of [[-2,44,top],[.4,42,top],[2.9,41.7,top],[-3.7,33.28,stairHeight(32.5)],
        [-3,21,ground+.025],[1,17,ground+.025],[-1,12,ground+.025]]){
        let a=r,b=d;
        for(let i=0;i<9;i++){
          const x=a+.19+.33*pick(),z=b-(.12+.24*pick())*(d<34&&d>31?.5:1);
          strip(here(a,b,y+.012),here(x,z,y+.012),here(x,z+.027,y+.012),
            here(a,b+.044,y+.012),0x52473b,true);
          a=x;b=z;
        }
      }
      for(const side of [-1,1]){
        for(let i=0;i<34;i++){
          const r=side*(2.5+2.6*pick()),d=i%2?39.4+4.7*pick():18+6.1*pick();
          const y=d>39?top:ground+.025;
          const size=.11+.35*pick()**2;
          slab(axis+r,y+.044,-d,size,.092,size*.56,i%3?0x834e37:0x9b9789,pick()*PI,.38*pick());
          if(i%7===0)tuft(r,d,.25+pick()*.49,i%3===0);
        }
        for(let i=0;i<6;i++){
          const r=side*(2.3+pick()*1.6),d=25.65;
          const h=.39+pick()*.52;
          bar(trim,here(r,d,11.64),here(r+.15,d+.08,11.64-h),.028,0x53372b);
        }
      }
      // Abandoned fit-out. Torn counter, missing tiles, exposed hanging
      // conduit and masonry stay off the line from the drive to the court.
      face(-10,37,top+.47,5.5,1.05,.94,0x4e3a2c);
      // Broken wood facing exposes the mounting rails. Keep the open
      // end inside the footprint of the old desk beside the lobby stair.
      const [deskX,deskZ]=courtPoint(-10,37.54);
      for(const h of [.19,.76])box(timber,deskX,top+h,deskZ,5.42,.093,.06,0x90715c,angle);
      for(let i=0;i<17;i++){
        if(i===5||i===15)continue;
        const [a,b]=courtPoint(-10+(i-8)*.318,37.586),h=i===6?.57:.818;
        box(timber,a,top+.079+h/2,b,.29,h,.048,i%3?0xab7950:0x906348,angle);
      }
      face(-10,37.61,top+.089,5.46,.082,.16,0x423d35);
      slab(axis-10.22,top+.98,-37,5.22,.105,1.3,0xb5ac9b,.037);
      barrier(here(-12.7,37,0),here(-7.3,37,0),.62);
      for(const r of [-11.9,-8.4,8.6,12.6]){
        const h=15+pick()*2;
        bar(trim,here(r,39.4,roof-.53),here(r+.32,39.4,h),.031,0x302820);
        bar(trim,here(r+.32,39.4,h),here(r+.79,39.2,h-.54),.03,0x34281f);
      }
      for(let i=0;i<88;i++){
        const side=i%2?1:-1,r=side*(9.5+6.8*pick()),d=27+16*pick();
        const size=.14+pick()**3*.65;
        slab(axis+r,top+.09,-d,size,.16,size*.64,i%3?0x866654:0xbab09a,pick()*PI,.47*pick());
        if(i%8<2){
          const [a,b]=courtPoint(r,d);
          put(shrubs,leafcard,a,top+.24,b,1.2,.88,1,0x89844b,pick()*PI);
        }
      }
      for(const side of [-1,1])for(const d of [44.7,56.6]){
        barrier(here(half*side,d-1.07,0),here(half*side,d+1.07,0),.51);
      }
      // The five clerestory windows and stepped cornice sit above a
      // wider central bay. The arch soffits stay open against the sky.
      const arch=(r,d,span,side=0)=>{
        const depth=1.36,peak=18.35,rise=1.06;
        const point=(u,h,f)=>side?here(r+side*f,d+u,h):here(r+u,d+f,h);
        for(let j=0;j<18;j++){
          const a=j/9-1,b=(j+1)/9-1,ha=peak-rise*a*a,hb=peak-rise*b*b;
          const x=a*span,z=b*span;
          const panel=(p,q,s,t,col)=>side>0?strip(q,p,t,s,col):strip(p,q,s,t,col);
          panel(point(x,ha,0),point(x,19.13,0),point(z,19.13,0),point(z,hb,0),sand);
          panel(point(x,ha+.31,.09),point(z,hb+.31,.09),point(z,hb,.09),point(x,ha,.09),stoneTrim);
          panel(point(x,ha,-depth),point(x,ha,0),point(z,hb,0),point(z,hb,-depth),0xbb9f81);
          panel(point(z,hb,-depth),point(z,19.13,-depth),point(x,19.13,-depth),point(x,ha,-depth),0xbba283);
        }
      };
      for(const [r,w] of [[-9.2,2.78],[0,3.98],[9.2,2.78]])arch(r,57.22,w);
      for(const side of [-1,1]){
        arch(side*17,50.5,4.3,side);
        for(const d of [45.35,55.99])face(16.22*side,d,15.71,1.56,d<50?1.73:2.42,6.88,sand);
        for(const [r,w] of [[5.2,2.46],[14.48,5.06]]){
          face(r*side,56.52,15.68,w,1.38,6.94,sand);
          const col=side*(r>10?13.1:r);
          face(col,57.27,14.83,1.83,.22,5.1,stoneTrim);
          for(const y of [12.5,17.18,17.44])face(col,57.3,y,2.4,.56,.24,0xe3c59e);
        }
        face(15.6*side,57.25,20,1.66,.27,8.92,stoneTrim);
        face(15.5*side,57.28,13.5,2.9,.28,2.43,0xb0aca1);
      }
      face(0,56.42,12.63,32,1.35,.9,0xaaa497);
      face(0,50.27,21.95,34,13.96,5.72,sand);
      for(const [y,w,d,h,tint] of [
        [11.62,34.6,13.21,.27,0x85776a],[11.89,35.12,13.69,.31,0xd0c4b1],
        [19.06,34.68,14.55,.48,0xb69779],[19.45,35,14.72,.25,stoneTrim],
        [21.77,34.4,14.51,.22,0xb59a76],[23.96,34.68,14.63,.31,0xc09b75],
        [24.38,35.1,14.91,.32,stoneTrim],[24.83,35.62,15.21,.39,0xcaa67f]
      ])face(0,50.28,y,w,d,h,tint);
      for(let i=-2;i<=2;i++){
        const w=abs(i)===2?4.3:2.92;
        face(i*4.18,57.31,20.76,w,.18,1.1,0x343831);
        face(i*4.18,57.42,20.72,w-.21,.07,.74,0x47616a);
      }
      for(const y of [20.01,21.44])face(0,57.48,y,23.12,.59,.21,stoneTrim);

      // Unfinished entrance hall. Leave the line from the village into
      // the courtyard walkable between paired square stone columns.
      slab(-3,8.49,18,21,.19,27,0xc1b5a5);
      slab(-6,11.89,19,15,.48,10,0x756b60);
      for(const u of [-12,-7.5,-3,1.5,6])slab(u,11.56,18,.32,.21,27,0xeee1ca);
      for(let v=5;v<=30;v+=4)slab(-3,11.53,v,20.8,.28,.35,0xebe0d2);
      for(const u of [-12,6])for(const v of [13,21,29]){
        slab(u,10.08,v,.91,3.28,.91,0xe8d4b0);
        for(const y of [8.78,9.07,11.09,11.32])slab(u,y,v,1.19,.2,1.19,0xd2bda0);
        for(const side of [-1,1])for(const dx of [-.26,0,.26])
          slab(u+dx,10.09,v+side*.46,.078,1.93,.063,0xffedca);
        block(u,v,.65);
      }
      for(const [u,v] of [[-5,18],[3,23],[-9,12]]){
        const [a,b]=site(u,v);
        bar(trim,[a,11.69,b],[a+.13,10.85,b],.018,0x24201c);
        bar(trim,[a+.13,10.85,b],[a+.23,10.69,b-.22],.018,0x30221b);
      }
      for(const u of [-10,-7.2])for(const v of [19,20])slab(u,9.03,v,.14,.92,.14,0x816143);
      slab(-8.6,9.5,19.5,3.54,.17,1.35,0xb28c57);
      for(const u of [-9.7,-8.1])block(u,19.5,.88);
      for(let i=0;i<7;i++)slab(4+i*.19,9.67,16+i*.39,.15,.16,2.86,0xbb9361,0,1.07);
      block(4.5,17.4,1.33);
      for(let j=0;j<6;j++)slab(2,8.7+j*.17,25,2.18,.15,1.14,0xb0875d);
      block(2,25,1.22);
      // Gaps between the wings fill with windblown grass, volunteer
      // saplings and pieces of fallen masonry. Keep the approach legible.
      for(const [u,v,w,d] of [[-52,14,6,32],[-4,-10,17,10],[17,0,9,8],[48,43,32,9],[-16,51,24,5]]){
        for(let k=0;k<27;k++){
          const [a,b]=site(u+(2*pick()-1)*w,v+(2*pick()-1)*d);
          const [r,distance]=courtPlan(a,b);
          if(abs(a-x)<5&&b>z+3||abs(r)<4.6&&distance> -9&&distance<45)continue;
          const y=bed(a,b);
          if(k%4===0)put(stones,boulder,a,y+.02,b,.43+pick(),.44,.67+pick(),0xd2c7ad,pick()*3);
          const height=k===1?4.6:.64+1.2*pick(),yaw=pick()*PI;
          for(let l=0;l<2;l++)put(shrubs,leafcard,a,y+.37*height,b,height*1.43,height,1,
            k%3?0x829045:0xb8a15e,yaw+l*PI/2);
        }
      }
      // Broken hardstanding, tufts and small self-seeded trees grow in
      // strips rather than over the entire lawn. Keep the entrance open.
      for(let i=0;i<450;i++){
        const a=x+(pick()-.5)*195,b=z+(pick()-.5)*120;
        const d=foundationDistance(a,b);
        const [r,depth]=courtPlan(a,b);
        if(depth>42&&abs(r)<44||d<.5||abs(a-x-2)<5||nearPath(a,b)<2.8||d>9&&pick()>.27)continue;
        const y=bed(a,b),h=pick()<.13?3.6+pick()*2.1:1.24+pick()*1.44;
        for(let k=0;k<2;k++)
          put(shrubs,leafcard,a,y+h*.38,b,h*1.22,h,1,k?0x829454:0xa89451,pick()*PI);
        if(d<3&&i%3===0)put(stones,boulder,a,y+.22,b,.8+pick(),.65,1.2,0xbeb6a4,pick()*3);
      }
      for(let j=0;j<10;j++){
        const u=x+2+sin(j*.68),v=z+33+j*4;
        for(const k of [-1,1]){
          const cx=u+k*1.8,cy=bed(cx,v);
          if(abs(cy-ground)<.02)box(concrete,cx,ground-.061,v,3.47,.15,3.84,0xaea999,(pick()-.5)*.037);
        }
      }
      for(const [dx,dz] of hotelPosts){
        const a=x+dx,b=z+dz;
        put(concrete,cyl,a,floor(a,b)+.94,b,.14,1.96,.14,0x938475);
        obstacles.push({x:a,z:b,r:.14});
      }
      // The visitor approaches from the low court. The two side ramps
      // are easy to miss when the only sign sits behind the guest wing.
      const [px,pz]=courtPoint(0,57.376);
      face(0,57.282,9.67,4.57,.077,1.227,0x564941);
      for(const side of [-1,1]){
        face(side*2.2,57.326,9.67,.083,.067,1.2,0x655247);
        for(const y of [9.23,10.11])face(side*2.2,57.364,y,.044,.037,.044,0xb39a6e);
      }
      plaque('酒 店 前 广 场','←   两侧坡道通往大堂   →',px,9.67,pz,angle+PI,4.18,1.08,false,'iron');
      plaque('旧 酒 店','巢 湖    /    林 间 遗 迹',x-6,10.2,z+49,0,2.25,.7,true,'iron');
      plaque('小 渔 村','巢 湖    /    南 塘 巷',-85,bed(-85,-208)+1.75,-208,0,2.2,.73,true,'village');

      // One 4.8 metre tile across the whole hotel. Stretching one tile
      // over each box used to produce metre-wide drips on the portico
      // and tiny identical patches on every stair. Do this once at load.
      const {p,n,u}=concrete.island;
      for(let j=0,k=0;j<p.length;j+=3,k+=2){
        const dx=p[j]-x,dz=p[j+2]-z,r=dx*c-dz*s,v=dx*s+dz*c;
        const flat=abs(n[j+1])>.7,side=abs(n[j]*c-n[j+2]*s)>.7071;
        u[k]=(flat||!side?r:v)/4.8;
        u[k+1]=(flat?v:p[j+1]-ground)/4.8;
      }
    }

    pavilion(-23,212.9,4.52,2);
    pavilion(11,270,4.1,2);
    pavilion(-94,coast(-94)+11.42,3.35,1);
    pavilion(461,-332,3.25,1);
    plaque('望 湖 亭','环 岛 步 道    /    亭 边 观 湖',455.6,bed(455.6,-327)+1.53,-327,PI-.5,1.47,.56);

    // A modest wayside hall at the crest beside the present approach.
    // Keep the old hotel terrace clear. Only the plinth spans the grade.
    {
      const x=-416.5,z=-94.5,y=bed(x,z)+.92;
      footing(x,y,z,8.4,6.4,0);
      dressedStone(cube,x,y-.53,z,8.4,1.06,6.4,0xbbb5a3);
      dressedStone(cube,x,y+.05,z,8.55,.19,6.55,0xe4d7bf);
      templeBox(x,y+2.04,z,7.8,3.84,5.6,0xd04a31);
      for(const side of [-1,1]){
        templeBox(x+side*2.39,y+1.98,z+2.84,1.84,1.98,.12,0xffefcc,0,2);
        templeBox(x+side*3.91,y+2.08,z,3.04,1.86,.12,0xffefcc,PI/2,4);
        for(const u of [1.21,3.71]){
          box(timber,x+u*side,y+1.99,z+3,.22,3.9,.25,0xb14221);
          dressedStone(cube,x+u*side,y+.28,z+3,.33,.35,.35,0xeee2c7);
        }
        lantern(x+side*1.44,y+3.18,z+3.58);
        box(trim,x+side*1.44,y+3.58,z+3.58,.021,.45,.021,0x6b3722);
      }
      templeBox(x,y+1.6,z+2.86,2.24,2.94,.15,0xffddac,0,2);
      box(timber,x,y+3.71,z,8.61,.4,6.34,0x793520);
      box(trim,x,y+3.55,z,8.65,.061,6.42,0xcf9d52);
      hip(x,y+3.9,z,5.14,4.19,2.12,0x374443);
      for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++)
        obstacles.push({x:x+i*1.17,z:z+j*1.24,r:.84});
      yards.fillStyle='#007000';yards.fillRect(x-4.6,z-3.6,9.2,7.2);
    }
    plaque('华 藏 净 寺','圣 妃 庙    /    羊 子 峰',-413.5,bed(-413.5,-82.5)+1.35,-82.5,0,2.34,.86,true,'stone');
    // The old south pond is now dry on the surveyed terrain. Keep its
    // signs out in the light with the boat instead of under the hotel.
    for(const [x,z,a,w,h,name,note] of [
      [-254.2,-579.5,-.6,2.06,.78,'南 塘 遗 址','古 船 塘    /    元 末 水 师 屯 寨'],
      [-235.2,-590,.46,1.87,.7,'环 岛 步 道','环 线 '+walkKm+' km    /    南 船 塘 ↑']
    ]){
      const c=cos(a),s=sin(a),base=bed(x,z),y=base+1.43;
      for(const side of [-1,1]){
        const u=x+side*c*w*.32-.111*s,v=z-side*s*w*.32-.111*c,bottom=bed(u,v);
        const top=y+h*.42;
        dressedStone(cube,u,bottom-.07,v,.32,.56,.32,0xbeb5a4,a);
        paintedPost(cube,u,(top+bottom)/2,v,.13,top-bottom,0xa48262,a);
        box(trim,u,bottom+.225,v,.155,.115,.155,0x41413d,a);
        obstacles.push({x:u,z:v,r:.163});
      }
      box(timber,x,y+h*.5+.061,z,w+.22,.1,.34,0x826a51,a,1,.16);
      plaque(name,note,x,y,z,a,w,h,false);
    }
    // 昭忠祠：红石矶上的淮军总祠，石阶、山门、享堂与配殿。
    {
      const x=-170,by=21.19;
      house(x,237.4,10.5,5.8,4.6,true);
      house(-179.5,238.2,4.6,4.2,3.4,true);
      house(-160.5,238.2,4.6,4.2,3.4,true);
      // 按实际坡度分级铺设青石台阶
      for(let i=0;i<18;i++){
        const cz=241.4+i*.4;
        dressedStone(cube,x,bed(x,cz+.2)-.115,cz,18.6,.29,.4,0xe7dfcf,0,.97+.03*cos(i*3));
      }
      const lime=canvas(1024,128);
      Patina.limewash(lime);
      const ochre=batch(texture(lime.canvas),true);
      function wall(x,y,z,w,d,side){
        const start=ochre.u.length;
        box(ochre,x,y,z,w,2.2,d,0xbf513b);
        // Use a different run of plaster on each side of the arch.
        const u=side<0?0:.5,span=max(w,d)/13.6;
        for(let i=start;i<ochre.u.length;i+=2)ochre.u[i]=u+ochre.u[i]*span;
      }
      // 院墙：北低南高，下砌条石
      for(const s of [-1,1]){
        const wx=x+s*11.4;
        for(const [cz,gy] of [[242.9,18.5],[247.3,20.3]]){
          box(stones,wx,gy-.2,cz,.58,2.2,cz<245?4.2:4.4,0xdfd3bd);
          wall(wx,gy+1.05,cz,.27,cz<245?4.0:4.2,cz<245?s:-s);
          box(trim,wx,gy+2.18,cz,.56,.18,cz<245?4.4:4.6,0x3c4243);
        }
        dressedStone(cube,x+s*8,by-.84,249.4,6.9,2.1,.54,0xbdb2a4);
        wall(x+s*8,by+1.07,249.4,6.8,.27,s);
        box(trim,x+s*8,by+2.26,249.4,7.0,.18,.56,0x3c4243);
        // 山门朱柱、石础与瓦顶
        dressedStone(cube,x+s*4.6,by+.38,249.4,.98,.91,.98,0xc9c4b6);
        paintedPost(cube,x+s*4.6,by+2.12,249.4,.54,4.12,0xe7795d);
        box(trim,x+s*4.6,by+4.16,249.4,.72,.2,.72,0x3c4243);
        const post=x+s*4.6;
        box(timber,post,by+3.71,249.88,.084,.084,.64,0x8e6540);
        bar(trim,[post,by+3.71,250.1],[post,by+3.2,250.1],.014,0x54371c);
        lantern(post,by+3,250.1);
        obstacles.push({x:x+s*4.6,z:249.4,r:.38});
        // 山门石狮
        const lx=x+s*4.8,lz=250.9,ly=bed(lx,lz);
        dressedStone(cube,lx,ly+.25,lz,.86,.88,.86,0xb0ada2);
        box(trim,lx,ly+.72,lz,.96,.12,.96,0x8e887a);
        // A seated pair facing down the approach, paws on the capstones.
        function carve(u,v,w,a,b,c,tone){
          put(plaster,stone,lx+u,ly+v,lz+w,a,b,c,tone);
        }
        carve(0,1.09,-.06,.65,.82,.69,0x8d8b7f);
        carve(0,1.49,.04,.81,.77,.65,0x747569);
        for(let j=0;j<12;j++){
          const a=j*PI/6;
          put(plaster,boulder,lx+.335*cos(a),ly+1.51+.37*sin(a),lz+.14,.205,.22,.22,j%2?0x858578:0x959388);
        }
        carve(0,1.53,.19,.62,.58,.51,0xa6a297);
        carve(0,1.33,.37,.44,.18,.23,0x919183);
        carve(0,1.388,.401,.37,.077,.18,0x505248);
        carve(0,1.51,.47,.195,.1,.08,0x67685e);
        put(trim,cyl,lx,ly+1.19,lz,.326,.067,.31,0x787567);
        carve(0,1.14,.325,.16,.166,.1,0x938f80);
        for(const a of [-1,1]){
          carve(a*.103,1.456,.388,.285,.146,.222,0xa7a698);
          carve(a*.135,1.596,.386,.064,.052,.055,0x4b4c42);
          const u=lx+a*.134;
          bar(trim,[u-a*.11,ly+1.625,lz+.411],[u+a*.085,ly+1.689,lz+.35],.047,0x939184);
          carve(a*.18,1.06,.2,.2,.55,.21,0x969288);
          carve(a*.18,.87,.29,.235,.24,.32,0xa7a18f);
        }
        obstacles.push({x:lx,z:lz,r:.44});
      }
      box(timber,x,by+4.16,249.4,9.9,.36,.58,0xc7674d);
      box(timber,x,by+4.43,249.4,9.85,.21,.56,0x95634c);
      box(timber,x,by+4.83,249.4,10.35,.57,1.33,0x79483b);
      box(trim,x,by+4.52,249.4,10.4,.16,.68,0x3c4243);
      for(const s of [-1,1]){
        const start=slates.u.length;
        box(slates,x,by+5.06,249.4+s*.72,11.2,.22,1.68,0xd4d9db,0,1,s*.36);
        for(let i=start;i<slates.u.length;i+=2){
          slates.u[i]*=4;
          if(abs(slates.n[i/2*3+1])<.5)slates.u[i+1]*=.105;
        }
      }
      box(trim,x,by+5.46,249.4,11.4,.14,.24,0x55575a);
      plaque('昭 忠 祠','淮 军 总 祠    /    红 石 矶',x,by+3.86,249.738,0,2.56,.94,false);
      // 香炉、旗杆与碑
      const cy=19.34;
      put(trim,cyl,x,cy+.8,245.2,.64,.92,.64,0x665437);
      put(trim,cyl,x,cy+1.3,245.2,.76,.14,.76,0x8a7146);
      put(trim,cyl,x,cy+1.38,245.2,.52,.06,.52,0x9a8153);
      put(glow,cyl,x,cy+1.42,245.2,.28,.025,.28,0xe85b26);
      for(let i=0;i<3;i++){
        const a=i*2.09+.5;
        put(trim,cyl,x+cos(a)*.46,cy+.18,245.2+sin(a)*.46,.075,.58,.075,0x57472f);
        bar(trim,[x+.1*cos(a),cy+1.38,245.2+.1*sin(a)],[x+.16*cos(a),cy+2.04+i*.04,245.2+.16*sin(a)],.013,0xa25e2e);
      }
      obstacles.push({x,z:245.2,r:.84});
      for(const s of [-1,1]){
        const fx=x+s*7.2,fz=248.2,fy=bed(fx,fz);
        put(wood,cyl,fx,fy+2.9,fz,.06,5.8,.06,0x8a7454);
        put(trim,cyl,fx,fy+5.82,fz,.1,.1,.1,0x5d4a37);
        box(trim,fx,fy+5.1,fz,.035,1.3,.72,0xc23a28,s*.06);
        obstacles.push({x:fx,z:fz,r:.12});
      }
      plaque('淮 军 忠 魂','光 绪 十 八 年    /    一 八 九 二',x-8,by+1.31,249.588,0,2.17,.8,false);
      // 石阶从山门直至中庙后山林道
      for(let i=0;i<4;i++){
        const sz=248.56+i*.32;
        dressedStone(cube,x,bed(x,sz+.16)-.1,sz,8.2,.26,.32,0xd8d1c4);
      }
      for(let i=0;i<28;i++){
        const sz=249.86+i*.35,sy=bed(x,sz+.175);
        dressedStone(cube,x,sy-.10,sz,3.8,.26,.35,0xeee7db,0,.95+.04*cos(i*5));
      }
      for(const s of [-1,1])for(const zz of [241.6,243.4,245.2,247,248.8])obstacles.push({x:x+s*11.4,z:zz,r:.24});
      for(const s of [-1,1])for(const xx of s<0?[-180.6,-179.2,-177.8,-176.4,-175.2]:[-164.8,-163.6,-162.2,-160.8,-159.4])obstacles.push({x:xx,z:249.4,r:.22});
    }
    // 听涛台：红石矶西端的临湖小亭，面向巢湖与姥山岛。
    {
      pavilion(-207,216.1,3.35,1);
      plaque('听 涛 台','临 湖 栈 道    /    红 石 矶',-202.8,bed(-202.8,215.8)+1.36,215.8,PI+.34,1.46,.56);
      const sy=bed(-211.2,218.6);
      box(stones,-211.2,sy+.42,218.6,1.9,.17,.5,0xe6d8bf,2.6);
      box(stones,-210.7,sy+.2,218.1,.22,.42,.46,0xd8c9ae,2.6);
      box(stones,-211.7,sy+.2,219.1,.22,.42,.46,0xd8c9ae,2.6);
      obstacles.push({x:-211.2,z:218.6,r:.66});
    }
    // 望姥亭：中庙后山松岭的小亭，回望湖心的姥山岛与文峰塔。
    {
      pavilion(9.4,304.4,3.6,2);
      plaque('望 姥 亭','中 庙 后 山    /    回 望 姥 山',-4.4,bed(-4.4,306.2)+1.36,306.2,.55,1.5,.58);
      for(const bx of [-6.8,6.8]){
        const bz=bx<0?302.6:300.8,gy=bed(bx,bz);
        box(stones,bx,gy+.42,bz,1.9,.17,.5,0xe6d8bf,.08);
        box(stones,bx-.72,gy+.2,bz,.22,.42,.46,0xd8c9ae,.08);
        box(stones,bx+.72,gy+.2,bz,.22,.42,.46,0xd8c9ae,.08);
        obstacles.push({x:bx,z:bz,r:.66});
      }
      // 亭前指路石
      put(stones,cyl,5.4,33.26,308.2,.5,.38,.5,0xe6dac3);
      plaque('望 姥 亭','环 岛 步 道    /    后 山 松 岭',5.4,34.1,308.2,PI-.35,1.42,.52);
    }

    // Three boughs arranged around a fork retain parallax as the player
    // walks under the crowns. Gaps on the central trail frame the tower.

    const bud=new T.OctahedronGeometry(.5);
    function clump(b,x,y,z,w,h,tint,rotation){
      const n=b===crowns?3:2;
      for(let j=0;j<n;j++){
        const angle=rotation+j*PI/n;
        put(b,leafcard,x+cos(angle)*.28,y+.24*(j%2),z+sin(angle)*.28,
          w,h,1,tint,angle,.75+random()*.51,(random()-.5)*.58);
      }
    }
    function tree(x,z,h,r,tip){
      stampCanopy(x,z,h);
      h*=.71+.29*fade((hypot(x-towerX,z-centre)-7)/13);
      const y=bed(x,z),mid=[x+.14,y+h*.55,z-.04],high=[x-.22,y+h*.81,z+.27];
      bar(wood,[x,y-.45,z],mid,r,0xb69d8a,true);
      bar(wood,mid,high,r*.64,0xcfb6a2,true);
      if(tip){
        const [u,v,w]=tip,s=Math.sign(u-x)||1;
        const elbow=[mix(x,u,.56),v-.29,mix(z,w,.77)],end=[u+s*.48,v-.032,w+.013];
        bar(wood,[x+.06,v-.72,z],elbow,.113,0xae9373,true);
        bar(wood,elbow,[u,v-.046,w],.074,0xb5ab91,true);
        bar(wood,[u,v-.046,w],end,.046,0xcfc2a4,true);
        for(let j=0;j<4;j++){
          const twig=[end[0]+s*.062*j,end[1]+.087*j,end[2]+.18*j];
          if(j)bar(stems,end,twig,.013,0xb79c70,true);
          for(const k of [-1,1])put(trim,bud,twig[0]+k*.041,twig[1],twig[2],.136,.036,.07,0x76962b,k*.3);
        }
      }
      const shade=[0x9bad66,0xa8bc62,0x678c60,0x8eaa56,0xc7c974,0x73965c][Math.floor(random()*6)];
      const longitude=random()*6.28;
      clump(crowns,...high,h*1.06,h*.88,shade,longitude);
      for(let k=0;k<2;k++){
        const az=longitude+2.095*k,aim=[x+.221*h*sin(az),y+(.68+.058*k)*h,z+.221*h*cos(az)];
        bar(stems,[x+.14,y+h*(.42+k*.067),z],aim,r*.45,0xd2bba2,true);
        put(crowns,leafcard,...aim,h*.64,h*.64,1,shade,az+1.23,.83,-.12);
      }
      obstacles.push({x,z,r,top:y+h*.73});
    }
    // Keep tree stems away from waypoints and bird-foot positions. Put
    // the trunk on the uphill side if either side would cross the trail.
    const built=footprints(obstacles);
    const blocked=(list,x,z,r)=>list.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+r)**2);
    for(const tip of trees){
      const [x,y,z]=tip;
      let best=-Infinity,root;
      for(let j=0;j<12;j++){
        const angle=PI*j/6,dx=1.67*cos(angle),dz=1.67*sin(angle);
        const a=x+dx,b=z+dz;
        const score=min(nearPath(a,b),3.5)-.34*abs(bed(a,b)-y+2)
          +dx*Math.sign(x)*.25-(blocked(obstacles,a,b,.36)?8:0);
        if(score>best){best=score;root=[a,b]}
      }
      tree(...root,5.33+1.88*random(),.209,tip);
    }
    function plantingSite(x,z,r){
      if(x< -212&&x> -322&&z< -568&&z> -629&&strandHomes.some(([u,v,w,d])=>
        abs(x-u)<w/2+1.4&&z>v-d/2-3.7&&z<v+d/2+1.3))return false;
      // Keep the two signs facing the arrival path, and keep trunks
      // and lower boughs clear of the display boat and gate columns.
      if(x> -269&&x< -231&&z> -594&&z< -561&&
         (hypot(x+235,z+590)<5||x< -251&&z< -571||foundationDistance(x,z)<2))return false;
      if(board(x,z)||nearPath(x,z)<r+1.23||hypot(x-towerX,z-centre)<5.3)return false;
      if(z<144){
        if(hypot(x-towerX,z-centre)<18||bed(x,z)<.6||inPlot(x,z)||villageLot(x,z)||radius(x,z)>.962||z>61&&abs(x)<3)return false;
        if(templeCourt(x,z)||pondD(x,z)<1.34||tigerBank(x,z)||visitor(x,z)||inRest(x,z,7)||abs(x-tiger.x)<5&&z>tiger.z&&z< -346)return false;
      }else{
        if(z<coast(x)+1.24||x> -86&&x< -36&&z<226)return false;
        if(zhongCourt(x,z)||(x>-180&&x<-160&&z>=254&&z<270)||ridgeCourt(x,z)||
          hypot(x+207,z-216.1)<6.4)return false;
      }
      if(z>206&&z<268&&abs(x)<3+(264-z)*.115)return false;
      if(z<81&&z>-5&&abs(x+2)<3.6)return false;
      return true;
    }
    const clear=(x,z,r)=>plantingSite(x,z,r)&&!built(x,z,r);
    // A sparse lattice keeps the enlarged forests out of the O(n²)
    // collision loop. A grove's spacing already separates its own trunks.
    const roots=footprints(obstacles);
    // More distant canopy uses simple tapered trunks and crossed boughs.
    // A sparse grid separates stems at source, so tree count does not
    // turn the placement pass into a quadratic search.
    const copse=batch(oak,true),smallTrunk=new T.CylinderGeometry(.42,1,1,4,1,true);
    const canopies=[0x96ac78,0x778769,0xc3be6f,0xacbd73,0x679370,0x7c9b56];
    function grove(x0,z0,w,d,spacing){
      for(let a=0;a<w;a+=spacing)for(let b=0;b<d;b+=spacing){
        const x=x0+a+random()*spacing*.67,z=z0+b+random()*spacing*.67;
        if(!clear(x,z,1.65)||roots(x,z,.85))continue;
        const y=relief(x,z);
        const edge=z>144&&(z>430||x>300||x<-353);
        if(z<144&&radius(x,z)>.88&&random()<.52)continue;
        if(z>144&&z<coast(x)+21&&x>61)continue;
        let h=(edge?11:6.6)+5.65*random();
        if(z<144&&abs(x)<20&&z>0)h*=.67;
        if(z>195&&z<235)h*=.7;
        const w=h*(1.50+random()*.58),r=.122+h*.014;
        const color=canopies[Math.floor(random()*canopies.length)],angle=random()*PI;
        stampCanopy(x,z,h);
        put(copse,smallTrunk,x,y+.307*h,z,r,.828*h,r,0xc0ae98,angle);
        for(let j=0;j<3;j++)put(crowns,leafcard,x,y+h*(.659+.08*j),z,w,h,1,
          color,angle+PI*j/3,.81+random()*.45,(random()-.5)*.63);
        if(!edge)obstacles.push({x,z,r,top:y+h*.72});
      }
    }
    grove(-520,-923,1308,1032,11.4);
    grove(-370,195,702,265,8.7);
    // Follow the contours around 茶园坡. Keep the path, plots, temple,
    // pier and lookout openings clear. These low shrubs are decoration.
    {
      let seedling=71532;
      const draw=()=>((seedling=(Math.imul(1664525,seedling)+1013904223)>>>0)/4294967296);
      const hedge=(x,z,h,color)=>{
        const y=bed(x,z);
        for(let i=0;i<2;i++)put(shrubs,leafcard,x,y+.34*h,z,1.83*h,h*1.28,1,color,i*1.53+draw()*.68);
        stampCanopy(x,z,h*1.56);
      };
      for(let j=-5;j<=5;j++)for(let k=-25;k<=25;k++){
        const x=191+k*1.26,z=-543+3.65*j+2.5*sin(x*.068)+k*.19;
        if(.0012*(k*k)+.036*(j*j)>1||path(x,z,false,true)<2.32||roots(x,z,.85))continue;
        hedge(x,z,1.12+draw()*.25,j%2?0x78954e:0x8ca45b);
      }
      for(let i=0;i<1150;i++){
        const x=-530+draw()*1360,z=-910+draw()*1020;
        if(!clear(x,z,.45)||roots(x,z,.48)||hypot(x-189,z+543)<39)continue;
        let inside=false;
        for(const rings of forestRings)for(const ring of rings){
          for(let a=0,b=ring.length-1;a<ring.length;b=a++){
            const [u,v]=ring[a],[m,n]=ring[b];
            if((v>z)!==(n>z)&&x<u+(z-v)*(m-u)/(n-v))inside=!inside;
          }
        }
        if(!inside)continue;
        for(let j=0;j<3;j++){
          const a=x+draw()*4-2,b=z+draw()*3-1.5;
          if(nearPath(a,b)>1.63)hedge(a,b,.58+draw()*.92,j?0x758c57:0x92a255);
        }
      }
    }
    // Cover the ridgelines with several rows of wind-bent trees. Leave
    // a broad gap in front of the lookout facing the island.
    for(let i=0;i<270;i++){
      const x=i<180?random()*683-365:(i%2?321+24*random():-366-14*random());
      const z=i<180?438+26*random():211+210*random();
      const y=relief(x,z),h=10+random()*11;
      put(crowns,leafcard,x,y+h*.32,z,h*1.6,h,1,0x758862,i<180?0:PI/2,.86);
    }
    for(let i=0;i<(mobile?3500:5200);i++){
      const x=(random()-.5)*(i%2?1310:690)+(i%2?123:0),z=i%2?random()*1014-912:random()*230+196;
      if(!clear(x,z,.19))continue;
      const d=2+random()*3.89;
      if(nearPath(x,z)<d*.42+.74||z>144&&z<coast(x)+14&&x>61||z>217&&z<234&&abs(x)<63||
         z>60&&z<83&&abs(x)<9||abs(x)<5&&z<-65)continue;
      clump(shrubs,x,relief(x,z)+d*.152,z,d,d*.79,0x87ab51,random()*5);
    }
    const grass=batch(null,false,false);
    grass.flex=[];
    const blade=new T.BufferGeometry();
    blade.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.17,1,.45],3));blade.computeVertexNormals();
    for(let i=0;i<(mobile?5200:8600);i++){
      const x=(random()-.5)*(i%2?1310:690)+(i%2?123:0),z=i%2?random()*1014-912:random()*230+198;
      if(abs(x)<1.58||nearPath(x,z)<1.06)continue;
      if(board(x,z)||templeCourt(x,z)||zhongCourt(x,z)||ridgeCourt(x,z)||pondD(x,z)<1.34||hypot(x+207,z-216.1)<5)continue;
      const y=bed(x,z);
      if(y<-.26||tigerBank(x,z))continue;
      const wet=y<.68,h=wet?.64+.75*random():.17+.53*random();
      const tint=wet?0xd4b267:0x849344;
      for(let k=0;k<3;k++)put(grass,blade,x+.09*random(),y-.084,z+.05*random(),.038+h*.08,h*(.57+.64*random()),h*.86,tint,random()*6.28,.62+.89*random());
    }
    // Amber reed heads suggest an east-shore marsh. Leave several bays
    // open along the promenade so the birds can be framed on the lake.
    for(let i=0;i<(mobile?1250:1830);i++){
      const x=i<780?60+random()*65:random()*350-220;
      if(abs(x)<6||x< -36&&x> -118||abs(x-88)<3.7||cos(x*.51)<-.69)continue;
      const z=coast(x)+random()*2.4-.6,y=bed(x,z),h=.72+random()*1.57;
      for(let j=0;j<5;j++)
        put(grass,blade,x+random()*.16,y-.2,z+.11*random(),.061,h*(.79+.42*random()),.51,0xbdad5c,random()*PI*2,.55+random()*.81);
      if(i%3===0)put(grass,bud,x,y+h-.15,z,.145,.49,.132,0xe4b968);
    }
    // Follow the elevated reservoir shoreline without reseeding the village.
    const reedSeed=seed;
    for(let i=0;i<(mobile?170:260);i++){
      const a=random()*6.283,k=.84+random()*.3,sx=pond.x+cos(a)*10*k,sz=pond.z+sin(a)*6.5*k,sy=bed(sx,sz);
      if(sy>pondWater+.72||sy<pondWater-.5)continue;
      const h=.6+random()*1.35;
      for(let j=0;j<5;j++)
        put(grass,blade,sx+random()*.16,sy-.14,sz+.11*random(),.061,h*(.79+.42*random()),.51,i%3?0x9a9c5c:0xbdad5c,random()*PI*2,.55+random()*.81);
      if(i%3===0)put(grass,bud,sx,sy+h-.15,sz,.145,.49,.132,0xe4b968);
    }
    seed=reedSeed;
    // ── 湖中生态：鱼群、睡莲与捕鱼的翠鸟、白鹭 ─────────────────────────
    const lakeLife=(()=>{
      const W=0;
      let fishSeed=48197;
      const fr=()=>((fishSeed=(Math.imul(fishSeed,1664525)+1013904223)>>>0)/4294967296);
      const fish=[];
      // [cx, cz, count, spread, palette, minSize, maxSize, flatZ]
      const schools=[
        [pond.x,pond.z,10,4.6,['#e88122','#f0c14b','#b74a19'],.22,.36,.55],
        [tiger.x,tiger.z+6,12,5.6,['#e88122','#f0c14b','#d97c2d'],.26,.44,1],
        [86,199,12,6,['#c9d5d2','#8ea3a3','#e88122'],.24,.4,1],
        [-166,-232,12,5.5,['#e88122','#f0c14b','#b74a19'],.26,.44,.55],
        [-359,184,11,6,['#e88122','#f0c14b','#5e7777'],.24,.4,1],
        [3,185,10,5.2,['#c9d5d2','#8ea3a3','#e88122'],.23,.4,1]
      ];
      for(const s of schools)s[1]=worldZ(s[1]);
      const pondZ=worldZ(pond.z),tigerZ=worldZ(tiger.z);
      for(const [cx,cz,n,spread,palette,s0,s1,fz] of schools){
        const line=Laoshan.waterAt(cx,cz)||undefined;
        for(let i=0;i<n;i++){
          const a=fr()*6.283,r=1.1+fr()*spread;
          fish.push({cx,cz,r,flat:.55+fr()*.35,a,w:(fr()<.5?-1:1)*(.09+fr()*.17),
            size:s0+fr()*(s1-s0),bob:fr()*6.283,color:palette[i%palette.length],fz,line});
        }
      }
      const school=Fishing.school(scene,fish,W),fishMesh=school.mesh;
      const fishTint=new T.Color();
      // 睡莲：南塘水面为主，芦湾和岛北的浅水湾各有一小片。
      const padShape=new T.CircleGeometry(1,14,.32,5.82);padShape.rotateX(-Math.PI/2);
      const pads=[];
      for(const [cx,cz,rx,rz,count] of [[pond.x,pond.z,8.2,5.1,34],[88,200,7,5,12],[64,-379,4,6,18],[91,-375,3,4,16],[pond.x-3,pond.z+2,5.5,3.6,8]]){
        const level=waterAt(cx,cz);
        for(let i=0;i<count;i++){
          const a=fr()*6.283,k=.22+fr()*.68;
          pads.push({x:cx+cos(a)*rx*k,y:level+.014,z:worldZ(cz+sin(a)*rz*k),s:.24+fr()*.42,rot:fr()*6.283,
            c:fr()<.14?'#e9c7ce':fr()<.3?'#7cab57':'#4c8748'});
        }
      }
      const padMesh=new T.InstancedMesh(padShape,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),pads.length);
      padMesh.frustumCulled=false;
      const padDummy=new T.Object3D();
      pads.forEach((p,i)=>{
        padDummy.position.set(p.x,p.y,p.z);padDummy.rotation.set(0,p.rot,0);
        padDummy.scale.setScalar(p.s);padDummy.updateMatrix();padMesh.setMatrixAt(i,padDummy.matrix);
        padMesh.setColorAt(i,fishTint.set(p.c));
      });
      padMesh.instanceColor.needsUpdate=true;scene.add(padMesh);
      // The elevated reservoir needs its own still-water disc; the main
      // Chaohu plane is 19 m below this shelf.
      const pondSurface=new T.Mesh(new T.CircleGeometry(1,48),
        new T.MeshBasicMaterial({color:0x1d5e68,transparent:true,opacity:.93,side:T.DoubleSide}));
      pondSurface.geometry.rotateX(-PI/2);pondSurface.name='姥山水库 · 水面';
      pondSurface.position.set(pond.x,pondWater+.008,pondZ);
      pondSurface.scale.set(9.95,1,6.45);scene.add(pondSurface);
      // A short broken highlight with cross ripples, no second scene
      // render or reflection target. Freeze it with the reduced-motion clock.
      const pondFinish=shader=>{
        shader.uniforms.pondTime=rippleTime;
        shader.vertexShader='varying vec2 pondUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\npondUV=position.xz;');
        shader.fragmentShader='uniform float pondTime; varying vec2 pondUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          float u=pondUV.x,v=pondUV.y;
          float breeze=sin(19.*u+6.*v+pondTime*.84)+.6*sin(9.*u-11.*v);
          float wave=sin(148.*v+4.*breeze+pondTime*1.75)*sin(95.*v+34.*u-pondTime*.83);
          float glitter=smoothstep(.59,1.,wave)*(.64+.36*breeze);
          outgoingLight+=vec3(.084,.11,.10)*(glitter+.084*wave);
          #include <opaque_fragment>
        `);
      };
      pondSurface.material.onBeforeCompile=pondFinish;
      // Let the cut bank clip the water, including the two lobes of
      // the inlet. Vertex colours deepen towards the open centre.
      const disc=new T.CircleGeometry(1,64);
      disc.rotateX(-PI/2);
      const colours=[.025,.116,.145];
      for(let i=1;i<disc.attributes.position.count;i++)colours.push(.137,.304,.247);
      disc.setAttribute('color',new T.Float32BufferAttribute(colours,3));
      const pool=new T.Mesh(disc,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.88}));
      pool.material.onBeforeCompile=pondFinish;
      pool.name='老虎塘 · 山塘水面';pool.position.set(tiger.x,tiger.water,tigerZ);
      pool.scale.set(tiger.rx*1.13,1,tiger.rz*1.13);scene.add(pool);
      // Small irregular banks of sedges, warm stones and cattails. Keep
      // the middle of the approach open and reuse the terrain batches.
      for(let i=0;i<156;i++){
        const a=i*2.399,dx=tiger.rx*cos(a),dz=tiger.rz*sin(a);
        if(dz>0&&abs(dx)<6||sin(7*a)<-.62)continue;
        const r=(.974+.128*fr())/tigerD(tiger.x+dx,tiger.z+dz);
        const x=tiger.x+dx*r,z=tiger.z+dz*r,y=bed(x,z)-.2,h=.63+.6*fr();
        if(i%4===0)put(stones,stone,x,y,z,1.4,.8,1.1,0xb5ac91,a,1.4);
        else for(let j=0;j<6;j++)
          put(grass,blade,x+.23*fr(),y,z+.18*fr(),.12,h*(.65+.45*fr()),.52,j%2?0x9ea651:0x667f43,j*2.4+a);
        if(i%5===0){
          put(grass,cyl,x,y+h*.5,z,.021,h,.021,0x888345);
          put(grass,cyl,x,y+h,z,.048,.26,.048,0x794024);
        }
      }
      // 翠鸟停在塘中旧木桩上，俯冲到水面叼鱼；白鹭在浅水里低头啄鱼。
      const postMat=new T.MeshLambertMaterial({color:0x6f5a44});
      const postX=pond.x-2,postZ=worldZ(pond.z+2),postTop=pondWater+1.76;
      const post=new T.Mesh(new T.CylinderGeometry(.075,.11,2.3,7),postMat);
      post.position.set(postX,postTop-1.15,postZ);post.castShadow=true;scene.add(post);
      const postCap=new T.Mesh(new T.SphereGeometry(.09,7,5),postMat);
      postCap.position.set(postX,postTop,postZ);postCap.scale.y=.5;scene.add(postCap);
      const nearPond=(x,z)=>hypot(x-pond.x,z-pondZ)<12;
      const shorePosts=coordinates.get(low).filter(([x,,z])=>
        schools.some(([cx,cz])=>hypot(x-cx,z-cz)<12));
      const pondPosts=shorePosts.filter(([x,,z])=>nearPond(x,z));
      const feeding={line:W,posts:shorePosts.filter(([x,,z])=>!nearPond(x,z)),shoals:[],
        wet:(x,z)=>Laoshan.floor(x,z)<-.05};
      // The reservoir is ~19 m above the lake, so its fishing ground must
      // have its own waterline. Fishing.grounds() already supports basins.
      const pondWet=(x,z)=>Laoshan.pondD(x,z)<1.02&&Laoshan.floor(x,z)<pondWater+.05;
      const pondFeeding={line:pondWater,posts:[[postX,postTop+.045,postZ],...pondPosts],wet:pondWet,
        shoals:Fishing.margins(scene,Laoshan.pond,pondWater,Laoshan.pondD,pondWet,[2.67,-.25])};
      const stake=[tiger.x-2,tiger.water+1.24,tigerZ+8];
      put(stems,cyl,stake[0],stake[1]-1.32,tiger.z+8,.106,2.64,.106,0x796349);
      const tigerRadius=(x,z)=>tigerD(x,z+gap);
      const tigerWet=(x,z)=>tigerRadius(x,z)<.98&&Laoshan.bed(x,z)<tiger.water-.04;
      const tigerFeeding={line:tiger.water,posts:[stake],wet:tigerWet,
        shoals:Fishing.margins(scene,{...tiger,z:tigerZ},tiger.water,tigerRadius,tigerWet,[.93])};
      return {update(t,camera){rippleTime.value=t;school.update(t,camera)},feeding,basins:[{feeding:pondFeeding,fish},{feeding:tigerFeeding,fish}],fish,fishMesh,pads,padMesh,schools};
    })();
    for(let j=0;j<86;j++){
      const x=hotel.x+(random()-.5)*165,z=hotel.z+random()*52+12;
      if(abs(x-hotel.x)>8&&nearPath(x,z)>4)clump(shrubs,x,bed(x,z)+.61,z,3+random()*4,2.1,0x799354,random()*PI);
    }
    // Irregular thickets close the gaps between the tile roofs and both
    // wooded headlands. Use a local seed so the rest of the island stays put.
    {
      let seed=427;
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const colors=[0x758f4b,0x738c55,0xa1b469,0x90a85d,0x5e8354,0x74985b];
      const occupied=obstacles.filter(o=>o.x<20&&o.x> -470&&o.z> -558&&o.z<87);
      for(let j=0;j<1280;j++){
        const x=-448+411*rand(),z=-335+403*rand();
        if(z> -100&&x> -93||z< -280&&x< -267||x> -70&&z< -170)continue;
        const y=bed(x,z),p=nearPath(x,z),bush=j%3===0;
        if(visitor(x,z)||moonD(x,z)<9||y<.72||p<(bush?4.26:5.15)||streetDist(x,z)<12||pondD(x,z)<2)continue;
        if(occupied.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+(bush?1.47:3.15))**2))continue;
        const h=bush?1.33+rand()*2.83:6.3+rand()*6.7;
        const tint=colors[Math.floor(rand()*colors.length)];
        if(!bush){
          const o={x,z,r:.17};
          obstacles.push(o);occupied.push(o);
          put(wood,cone,x,y+.27*h,z,.195,.83*h,.195,0x795e46);
        }
        for(let k=0;k<3;k++)put(bush?shrubs:crowns,leafcard,x,y+h*(bush?.31:.73),z,
          h*(bush?1.96:1.58),h*1.17,1,tint,j+k*PI/3,.81+rand()*.41,k*.43-.15);
        if(x> -253&&z< -81){
          yards.save();yards.globalCompositeOperation='lighter';yards.fillStyle='#00740049';
          for(let k=1;k<4;k++){
            yards.beginPath();yards.arc(x-1,z+1,h*(.27+.11*k),0,PI*2);yards.fill();
          }
          yards.restore();
        }
      }
    }
    // Village spring at the junction before the first shop. The rim is
    // hollow, with a recessed dark surface, a bucket and a weathered lip.
    {
      const x=-92.3,z=-201.1,y=bed(x,z);
      put(stones,ring,x,y-.14,z,1.64,.42,1.64,0xc8b89d,0,1.62);
      put(trim,ring,x,y+.21,z,.79,.04,.79,0x254542);
      for(let k=0;k<12;k++){
        const a=k*PI/6;
        box(stones,x+.83*sin(a),y+.41,z+.83*cos(a),.45,.76,.29,0x948471,a,1.3+.23*cos(k));
        box(stones,x+.82*sin(a),y+.84,z+.82*cos(a),.45,.16,.41,0xc2b79f,a,1.64+.17*sin(k));
      }
      put(wood,cyl,x+1.21,y+.28,z,.21,.42,.21,0x997654);
      for(const dy of [.17,.44])put(trim,cyl,x+1.21,y+dy,z,.218,.028,.218,0x46433b);
      put(trim,cyl,x+1.21,y+.49,z,.17,.01,.17,0x382e23);
      bar(trim,[x+1.04,y+.45,z],[x+1.21,y+.71,z],.018,0x6c655b);
      bar(trim,[x+1.38,y+.45,z],[x+1.21,y+.71,z],.018,0x6c655b);
      obstacles.push({x,z,r:1.23});
      plaque('姥山村古井','姥 山 岛    /    渔 村',x-1.28,y+1.26,z-.92,1.51,1.73,.68);
    }
    // Visitor information beside the north gate, OSM node 13758099105.
    // A shaded open arcade faces the arrival path.
    {
      const x=-120.65,z=23.6,y=15.62;
      box(stones,x,y-.55,z+1,16.2,1.18,10.6,0xd1c8b1);
      box(plaster,x,y+1.83,z,14.8,3.64,6.7,0xeee4ce);
      for(const side of [-1,1]){
        box(trim,x,y+4.22,z+side*2.4,16.42,.21,5.34,0x364447,0,1,side*.28);
        box(plaster,x+side*7.33,y+3.78,z,.32,1.2,5.2,0xeae1c9);
        box(plaster,x+side*7.33,y+4.42,z,.34,.8,2.62,0xeae1c9);
        for(let j=-5;j<=5;j++){
          box(wood,x+j*1.25,y+1.92,z+side*3.37,1.19,2.48,.085,0x263f42);
          box(trim,x+j*1.25,y+2.5,z+side*3.43,1.22,.06,.05,0x927049);
        }
        for(let j=-7;j<=7;j++)obstacles.push({x:x+j,z:z+side*3.02,r:.59});
        for(let j=-2;j<=2;j++)obstacles.push({x:x+side*7,z:z+j,r:.59});
      }
      // Timber double doors, glazed transom and stone sill below the arcade.
      box(trim,x,y+1.42,z+3.53,3.93,2.84,.18,0x584235);
      for(const side of [-1,1]){
        const u=x+side*.88;
        box(solids,u,y+1.46,z+3.65,1.61,2.49,.09,0x496466);
        box(wood,u,y+.37,z+3.71,1.66,.36,.08,0x624331);
        box(trim,x+side*.18,y+1.25,z+3.79,.061,.74,.08,0xc5a267);
        for(let i=0;i<3;i++)box(wood,x+side*(2.43+i*1.25),y+1.86,z+3.48,.08,2.75,.12,0x80593e);
        box(stones,x+side*4.77,y+.33,z+3.53,5.28,.47,.34,0xb5ab95);
        for(const dx of [2.86,6.38])lantern(x+side*dx,y+2.84,z+4.9);
      }
      box(trim,x,y+5,z,16.87,.21,.31,0x334141);
      box(wood,x,y+3.37,z+4.82,15.8,.32,.32,0x744732);
      for(const dx of [-7,-3.5,3.5,7]){
        put(wood,cyl,x+dx,y+1.7,z+4.82,.17,3.38,.17,0x73462d);
        put(stones,cyl,x+dx,y+.25,z+4.82,.28,.42,.28,0x877f73);
        obstacles.push({x:x+dx,z:z+4.82,r:.28});
      }
      plaque('姥 山 岛 游 客 中 心','北 门    /    环 岛 步 道',x,y+3.07,z+5.04,0,4.38,.86,false);
    }
    // Three old shade trees at the switchback, then bamboo where the
    // little lane leading to the pavilion turns uphill towards the pond.
    for(const [x,z,h] of [[-48,-94,11],[-51,-91,9.6],[-52,-96,12.3]]){
      const y=bed(x,z);
      put(wood,cone,x,y+h*.24,z,.52,h*.61,.52,0x62503c);
      for(let k=0;k<4;k++){
        const a=k*PI/2+x,u=x+2.38*cos(a),v=z+2.38*sin(a);
        bar(wood,[x,y+h*.24,z],[u,y+h*.57,v],.225,0x594432,true);
        put(crowns,leafcard,u,y+h*.71,v,h*.84,h*.87,1,k%2?0x6f913b:0x92a54c,a);
      }
      obstacles.push({x,z,r:.52});
    }
    {
      const saved=seed;
      for(const [x,z,tip] of pavilionTrees)tree(x,z,6.4+.73*cos(x),.18,tip);
      seed=saved;
      // Open on all four axes, with short bench seats in the diagonal bays.
      for(const [x,z,y,r,label,sub,levels] of [...rests,[-450.57,-131.22,1.1,2.86,'观 音 亭','湖 岸    /    华 藏 净 寺',1]]){
        // The lakeside pavilion has a rotated post ring. Centre the plaque
        // on its actual bay, beyond the lantern on the first column.
        const a=x===moon.x?PI/2:x===-450.57?PI/2+.27:PI;
        const lip=r*(x===-450.57?.88:.75);
        pavilion(x,z,r,levels,y);
        plaque(label,sub,x+sin(a)*lip,y+2.5,z+cos(a)*lip,a,1.66,.57,false);
        for(let j=0;j<4;j++){
          if(x===471.41)continue;
          const t=PI*(.25+j*.5),u=x+r*.676*sin(t),v=z+r*.676*cos(t);
          box(wood,u,y+.59,v,r*.49,.115,.37,0x865234,t);
          for(const k of [-1,1])box(trim,u+k*r*.171*cos(t),y+.38,v-k*r*.171*sin(t),.12,.36,.24,0x612e22,t);
          obstacles.push({x:u,z:v,r:.33});
        }
      }
      // Board edges and collision extents share the same bounds.
      function landing(x,z,w,d){
        const count=Math.ceil(d/.24);
        for(let i=0;i<count;i++)box(wood,x,1.02,z-d/2+(i+.5)*d/count,w,.16,d/count-.008,i%3?0x967751:0xa78a61);
        for(const side of [-1,1])for(const k of [-1,0,1])
          box(wood,x+side*(w/2-.28),-.66,z+k*(d/2-.35),.22,3.31,.22,0x47372a);
      }
      landing(-449,-131.22,10,6.76);
      landing(20,83.15,2.64,3.3);
      landing(20,88,8.4,6.4);
      for(const [x,z,len,a] of [[20,91.1,8.2,0],[15.91,88,6.2,PI/2],[24.09,88,6.2,PI/2],
        [-453.9,-131.22,6.56,PI/2],[-449,-134.47,9.8,0],[-449,-127.97,9.8,0]]){
        for(const h of [1.55,2.08])box(wood,x,h,z,len,.086,.098,0x654731,a);
        const n=Math.ceil(len/.46);
        for(let j=0;j<=n;j++){
          const u=x+cos(a)*len*(j/n-.5),v=z-sin(a)*len*(j/n-.5);
          if(j%3===0||j===n)box(wood,u,1.59,v,.12,1.15,.12,0x705538);
          obstacles.push({x:u,z:v,r:.11});
        }
      }
      plaque('露 天 观 湖 台','巢 湖    /    北 门',16.75,2.03,85.38,PI-.32,1.42,.48);
      for(let k=0;k<64;k++){
        const u=26+(k%2?1:-1)*(5+8*sin(k*7.71)**2),v=-442+k*1.36;
        if(nearPath(u,v)<3||!clear(u,v,.16))continue;
        const y=bed(u,v),h=7.38+2*sin(k*1.4),a=k*2.42;
        const tip=[u+cos(a)*1.5,y+h,v+sin(a)*1.5];
        bar(stems,[u,y-.31,v],tip,.08,k%3?0x96a64e:0x6d883a,true);
        for(let j=0;j<3;j++)put(shrubs,leafcard,tip[0],y+h*(.68+j*.15),tip[2],
          2.7+j*.74,2.62,1,j?0x92b747:0x74933b,a+j,-.21*cos(k+j)+1);
      }
    }
    // Three long parallel work sheds on the uphill terrace. Leave a gap
    // behind the last houses and a footway between the gables.
    for(const [i,z] of [-561,-578,-595].entries()){
      const x=-136+i*3,y=bed(x,z),w=34-i*3;
      box(plaster,x,y+.82,z,w,6.3,8.1,0xd3cdbc);
      for(const side of [-1,1]){
        box(slates,x,y+4.65,z+side*2.18,w+1.2,.29,4.86,
          i===1?0x566363:0x45484a,0,1,side*.317);
        for(let j=-2;j<=2;j++){
          const u=x+j*5.35;
          box(trim,u,y+2.33,z+side*4.09,2.67,1.44,.12,0x394d52);
          box(trim,u,y+2.33,z+side*4.17,.12,1.44,.1,0x858883);
        }
        box(trim,x+side*(w/2+.04),y+1.58,z,.15,3.48,4,0x5b6e6f);
      }
      box(trim,x,y+5.42,z,w+1,.23,.43,0x3e4546);
      for(let j=0;j<5;j++)obstacles.push({x:x+(w-8)*(.25*j-.5),z,r:4.16});
    }
    // Two working patches at the high-water mark. Keep the middle of
    // the beach and both sides of the landing open to walkers.
    {
      let seed=639;
      const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      yards.save();
      yards.globalCompositeOperation='lighter';
      function shade(x,z,a,b,angle=0){
        yards.fillStyle='#00470061';
        for(let i=1;i<=3;i++){
          const k=.4+i*.25;
          yards.beginPath();yards.ellipse(x,z,a*k,b*k,angle,0,2*PI);yards.fill();
        }
      }
      shade(-258.7,-582,4.26,1.4,-.2);
      shade(-258.7,-582,3.6,.93,-.2);
      shade(-258.7,-582,3.6,.86,-.2);
      shade(-254.2,-579.5,1.64,.44,.6);
      shade(-266,-638.36,4.2,1.22,-.29);shade(-217,-636.15,3.28,1.04,.26);
      for(const [x,z,yaw] of [[-278,-632.6,.15],[-228,-636,-.31],[-263.35,-580.16,-.6]]){
        const c=cos(yaw),s=sin(yaw),y=bed(x,z);
        const at=(u,h,v=0)=>[x+c*u+s*v,y+h,z-s*u+c*v];
        for(const side of [-1,1]){
          const [a,,b]=at(side*2.6,0);
          put(wood,cyl,a,y+.76,b,.076,2.6,.076,0x836246);
          const [u,,v]=at(side*3.17,0);
          obstacles.push({x:u,z:v,r:.34});
          const foot=bed(u,v);
          for(let j=0;j<3;j++){
            const h=foot+.116+j*.258,turn=yaw+.064*sin(2*j+x);
            const tint=j===2?0xc08c4c:side>0?0x497a80:0x4b7594;
            box(tackle,u,h,v,.65,.245,.445,tint,turn);
            box(tackle,u,h+.115,v,.696,.049,.474,0x9d896d,turn);
            for(const t of [-1,1])
              box(tackle,u+.224*t*sin(turn),h+.03,v+.224*t*cos(turn),.176,.05,.01,0x252e30,turn);
          }
          shade(u,v,.77,.59,-yaw);
        }
        for(let i=-5;i<=5;i++){
          const [u,,v]=at(i*.52,0);
          obstacles.push({x:u,z:v,r:.14});
        }
        bar(wood,at(-2.87,1.84),at(2.87,1.84),.043,0x876344);
        // A loose seine with scalloped folds and cork floats. The fine
        // mesh shares the boats' near-only batch, with no alpha sorting.
        let last;
        for(let i=0;i<=26;i++){
          const u=-2.34+i*.18,drop=.71+.56*cos(1.29*u)**2;
          const foot=at(u,1.82-drop,.13*cos(u*3));
          bar(tackle,at(u,1.82),foot,.009,0x4a5b50);
          if(i%3===0)put(tackle,boulder,...at(u,1.85),.19,.14,.15,i%2?0xc37239:0xdbbc80);
          if(last){
            bar(tackle,last,foot,.018,0x43544b);
            bar(tackle,at(u,1.82),last,.008,0x4e6557);
          }
          last=foot;
        }
        shade(x,z,3.8,.93,-yaw);
      }
      // Small pockets of shingle at the ends, tufts of grass just below
      // the road. Use local scatter to keep the rest of the forest stable.
      for(const [a,b] of [[-308,-634],[-291,-637],[-253,-644],[-242,-644],[-201,-638],[-187,-642]]){
        for(let i=0;i<21;i++){
          const x=a+(rand()-.5)*10,z=b+(rand()-.5)*3,y=bed(x,z),d=.08+.49*rand()**3;
          if(y<-.12||y>.54||onArm(x,z))continue;
          put(stones,boulder,x,y,z,d*1.36,d*.56,d,0xc7b096,rand()*PI,1.22+rand()*.7,.44*rand());
        }
      }
      for(let i=0;i<128;i++){
        const x=-311+rand()*125;
        if(abs(x+300)<5||abs(x+277)<4||abs(x+232)<4||cos(x*.29)<-.47)continue;
        let z=-653;
        const depth=7.4+rand()*2.27;
        while(z< -619&&(1-radius(x,z))*438<depth)z+=.47;
        const y=bed(x,z);
        for(let j=0;j<6;j++){
          const h=.18+rand()*.46;
          put(grass,blade,x+.64*rand(),y-.09,z+.47*rand(),.13,h,h*1.15,j%2?0xb4a264:0x77884a,rand()*PI);
        }
      }
      for(const [x,z,h] of [[-292,-618,7.6],[-282,-618,6.4],[-263,-624,8.1],[-248,-623,6.7],
          [-235,-618,5.3],[-217,-621,7.8],[-207,-614,8.2],[-187,-623,6.1]]){
        const y=bed(x,z);
        bar(wood,[x,y-.4,z],[x+.62,y+h*.81,z],.21,0x715538,true);
        obstacles.push({x,z,r:.24});
        for(let k=0;k<4;k++){
          const u=x+cos(k*1.62)*1.73,v=z+sin(k*1.62)*1.55;
          bar(wood,[x+.3,y+h*.35,z],[u,y+h*.72,v],.095,0x65533b,true);
          put(crowns,leafcard,u,y+h*(.7+.14*rand()),v,h*.95,h*.83,1,k%2?0x819d56:0x739049,k*.99);
        }
        shade(x,z,4,3.45);
      }
      for(const [x,z,w,d,,yaw] of strandHomes){
        shade(x+1,z+1.3,w*.73,d*.95,-yaw);
        for(const side of [-1,1]){
          const u=x+side*w*.41,v=z-d/2-.86-sin(yaw)*(u-x);
          if(nearPath(u,v)<3.6||abs(u+234)<1.8)continue;
          for(let k=0;k<3;k++)put(shrubs,leafcard,u,bed(u,v)+.5,v,2.45,1.65,1,
            k===0?0x9aab52:0x6b9247,k*PI/3+rand()*.37);
        }
      }
      // Ground-hugging scrub on the cut above the old house sites.
      // Keep the walking lines, actual trunks and view of the bay clear.
      const beforeScrub=seed;
      for(let i=0;i<220;i++){
        const x=-218+rand()*38,z=-641+rand()*62;
        if(nearPath(x,z)<3.85||x< -215&&z> -603)continue;
        const y=bed(x,z);
        if(y<3.8||y>34)continue;
        const size=2.3+rand()*3.2;
        shade(x,z,1.14*size,.82*size,.43*cos(i));
        for(let k=0;k<3;k++)put(shrubs,leafcard,x,y+.2,z,size*1.36,size,1,
          [0x819556,0x6d8546,0x657849][i%3],i*.81+k*PI/3,.8+.39*rand(),.45*rand()-.25);
        if(i%5===1)put(stones,boulder,x,y-.3,z,2.6,1.94,2.1,0xc2b6a2,.3*i,1.47);
      }
      seed=beforeScrub;
      // Wooded headland above the last roofs. Leave the ridge footpath
      // and the cross-lane from the pond clear all the way to the shore.
      const hillside=obstacles.filter(o=>o.x> -200&&o.x< -78&&o.z< -581&&o.z> -727);
      for(let i=0;i<150;i++){
        const x=-186+rand()*92,z=-718+rand()*118;
        if(radius(x,z)>.955||nearPath(x,z)<4.6||blocked(hillside,x,z,4.9))continue;
        const y=bed(x,z),h=5.7+rand()*6.2;
        if(y<3)continue;
        const trunk={x,z,r:.2};
        hillside.push(trunk);obstacles.push(trunk);
        put(wood,cone,x,y+h*.21,z,.23,h*.9,.23,0x624937);
        for(let k=0;k<3;k++)put(crowns,leafcard,x,y+h*.65,z,h*1.65,h*1.3,1,
          [0x6c8949,0x87a655,0x5d7c48,0x85994d][i%4],i+k*PI/3,.9+.33*rand(),rand()*.5-.25);
      }
      yards.restore();
    }
    // Shelter belts follow the breaks between the sheds. Keep the lake
    // visible from the dike, and avoid growing trunks through the lane.
    {
      const occupied=obstacles.filter(o=>o.z< -490&&o.z> -728&&o.x<0&&o.x> -331);
      for(let j=0;j<460;j++){
        const x=-318+258*(.5+.5*sin(j*13.17)),z=-696+171*(.5+.5*sin(j*29.11));
        if(radius(x,z)>.961||nearPath(x,z)<5||pondD(x,z)<2||blocked(occupied,x,z,3.8))continue;
        const y=bed(x,z),h=7.78+2.78*cos(j*2.17);
        if(y<.6||foundationDistance(x,z)<2.6)continue;
        put(wood,cone,x,y+.21*h,z,.24,h*.79,.24,0x644735);
        const o={x,z,r:.22};
        occupied.push(o);obstacles.push(o);
        for(let k=0;k<3;k++)put(crowns,leafcard,x,y+h*.69,z,h*1.48,h*1.42,1,
          [0x709843,0x9ba853,0x608547,0x849d61][j%4],k*PI/3+j);
      }
    }
    for(const o of obstacles)o.z=worldZ(o.z);
    // 中庙 stretches down a stone embankment into the lake. Keep the
    // passenger fairway to its east and a clear promenade on either side.
    onCape=true;
    for(const [x,y,z] of [...channel,...moorings]){
      put(wood,cyl,x,0,z,.134,2*y,.134,0x655949);
      put(trim,cyl,x,y-.28,z,.14,.18,.14,0xe6652a);
      put(trim,cyl,x,y-.065,z,.145,.13,.145,0xffeddc);
    }
    const tiles=0x294246;
    function rowBlock(x,z,w,d,h){
      const y=capeY(z,x);
      box(plaster,x,y+h/2-.65,z,w,h+1.3,d,[0xe8ddce,0xc6b59e,0xd5cfc1,0xe4d2be][Math.floor(random()*4)]);
      const tile=[tiles,0x515356,0x434342,0x323939][Math.floor(random()*4)];
      for(const a of [-1,1]){
        box(solids,x,y+h+1.07,z+a*d*.25,w+.9,.31,d*.56,tile,0,1,a*.34);
        for(let k=0;k<3;k++)
          box(trim,x+a*(w*.5+.02),y+h*.57,z+(k-1)*3.4,.11,h*.54,1.8,0x455566);
        box(trim,x,y+2.08,z+a*d*.5,w*.85,2.7,.25,0x674138);
        for(let t=4.8;t<h;t+=2.55){
          box(trim,x,y+t,z+a*d*.5,w*.85,1.37,.19,0x48565d);
          box(trim,x,y+t-.84,z+a*d*.5,w+.32,.22,.85,0xe6d7c4);
        }
      }
      for(let k=-1;k<=1;k++)obstacles.push({x,z:z+4*k,r:w*.44});
    }
    // Continuous sloped paving. Side walls follow the very same vertices
    // instead of stacking rectangular slabs along the shore.
    // Shared tiled surfaces and twelve illustrated shop fronts. No network
    // textures or per-shop materials. The front normal points along local +Z.
    let streetSeed=185372;
    function variation(){
      streetSeed=(Math.imul(streetSeed,1664525)+1013904223)>>>0;
      return streetSeed/4294967296;
    }
    // Stagger the joints and break corners. Draw the stone crossing the
    // tile boundary twice with the same chips, so it wraps without a seam.
    flag.fillStyle='#595c57';flag.fillRect(0,0,512,512);
    for(let j=0;j<16;j++){
      const start=-Math.floor(11+pigment()*39),y=j*32;
      let x=start;
      for(let i=0;i<9;i++){
        const end=i===8?start+512:Math.round(start+(i+1)*512/9+pigment()*30-15);
        const w=end-x,l=144+Math.floor(variation()*35),warm=Math.floor(pigment()*12)-6;
        const a=1+pigment()**2*7,b=1+pigment()**2*4,cut=pigment()<.064;
        for(const u of x<0?[x,x+512]:[x]){
          flag.save();flag.translate(u,y);
          flag.fillStyle='rgb('+(l+warm)+','+(l+1)+','+(l-3-warm)+')';
          flag.beginPath();flag.moveTo(.6,a);flag.lineTo(1+a,.6);flag.lineTo(w-b,.6);
          flag.lineTo(w-.6,b);flag.lineTo(w-.6,30);flag.lineTo(w-2,31.5);
          flag.lineTo(b,31.5);flag.lineTo(.6,32-b);flag.closePath();flag.fill();
          flag.fillStyle='#fff9d85b';flag.fillRect(a,1,w-a-b,1.3);flag.fillRect(1,a,1,28-a);
          flag.fillStyle='#38382f69';flag.fillRect(b,30,w-b-2,1.2);flag.fillRect(w-1.8,b,1,29-b);
          if(cut){
            flag.strokeStyle='#292d2ab0';flag.lineWidth=.83;flag.beginPath();
            flag.moveTo(w*.31,0);flag.lineTo(w*.47,a+6);flag.lineTo(w*.41,12);
            flag.lineTo(w*.55,17+b);flag.lineTo(w*.53,24);flag.lineTo(w*.65,32);flag.stroke();
          }
          flag.restore();
        }
        x=end;
      }
    }
    for(let i=0;i<19000;i++){
      flag.fillStyle=i%2?'#3039362a':'#fff9e334';
      flag.fillRect(variation()*512,variation()*512,1+variation()*3,1);
    }
    grainOverlay(flag,true,0,0,512,512,.32);
    // Shade the round cover tiles across their width and where the next
    // course overlaps. Same 256 px map on the gates, pagoda and village.
    for(let i=0;i<16;i++)for(let j=0;j<8;j++){
      const x=16*i,y=32*j;
      panTiles.fillStyle=variation()<.5?'#636a69':'#515c5b';panTiles.fillRect(x,y,16,32);
      panTiles.fillStyle='#303637';panTiles.fillRect(x,y,3,32);
      panTiles.fillStyle='#8b9187';panTiles.fillRect(x+3,y,2.5,32);
      panTiles.fillStyle='#3a4442';panTiles.fillRect(x+6,y,2,32);
      panTiles.fillStyle='#80847a';panTiles.fillRect(x+8,y+29,8,2);
    }
    for(let j=0;j<8;j++)toneWash(panTiles,0,j*32,256,32,
      [[0,'#0e1919c9'],[.32,'#171e210e'],[.85,'#00000000'],[1,'#f8ecd02d']]);
    grainOverlay(panTiles,true,0,0,256,256,.43);

    const market=canvas(1536,1152),storefront=batch(texture(market.canvas),false,false,0x35312c);
    const signs=['巢湖鱼庄','手作锅巴','银鱼小馆','中庙茶社','虾饼铺','湖畔客栈',
      '湖鲜干货','米酒坊','古巷茶点','渔家小灶','巢湖三珍','临湖书舍'];
    const panels=signs.map((name,i)=>{
      const g=market,u=i%4,v=Math.floor(i/4);
      const lacquer=['#743222','#443324','#6b362a','#312e26'][i%4];
      const boardColor=['#772b22','#323b32','#703820','#194338','#8a3723','#363643'][i%6];
      function fill(color,x,y,w,h){g.fillStyle=color;g.fillRect(x,y,w,h)}
      g.save();g.translate(u*384,v*384);
      fill(i%3?'#dbd4bf':'#eee6d9',0,0,384,384);
      fill('#3f322b',0,164,384,208);
      for(let k=0;k<3;k++){
        const left=14+121*k;
        fill(lacquer,left,29,113,114);
        for(let m=0;m<4;m++){
          const x=left+4+26*m;
          fill(m===k?'#4b5959':'#2c383a',x,35,23,92);
          fill('#8ba7a33a',x,36,23,22+variation()*40);
          for(const a of [5,81])fill('#9a714d',x,35+a,23,2);
          for(const a of [4,17])fill('#946e46',x+a,35,2,92);
          fill('#8c6644',x,130,23,8);
        }
        fill('#38251e',left-2,143,117,4);
      }
      for(const x of [0,129,250,376])fill(lacquer,x,12,7,148);
      fill('#2a1d19',0,213,384,155);
      for(const left of [6,241]){
        fill('#604532',left,223,137,134);
        fill('#222622',left+5,228,127,80);
        for(let k=0;k<3;k++){
          const y=252+k*25;
          fill('#9c6939',left+6,y,125,3);
          for(let m=0;m<8;m++){
            const x=left+9+15*m,h=9+variation()*12;
            fill(['#b38444','#87502c','#d6b179','#a24029','#8b9271'][(i+k+m)%5],x,y-h,11,h);
            fill('#e6bf7a',x+1,y-h+3,9,3);
          }
        }
        fill('#a3b5af2b',left+6,229,126,78);
        for(let k=0;k<4;k++){
          fill(lacquer,left+32*k,224,4,93);fill('#8f5e39',left+8+32*k,317,26,34);
          fill('#543628',left+10+32*k,320,22,28);
        }
      }
      for(const x of [149,194]){
        fill(lacquer,x,217,40,151);fill('#232b2c',x+3,224,34,107);
        for(let j=0;j<8;j++)fill('#593e2e',x+3,224+13*j,34,2);
        for(let j=1;j<4;j++)fill('#79563e',x+9*j,224,2,107);
      }
      fill('#37241e',0,163,384,9);fill('#544338',0,367,384,17);
      fill('#150e09a0',0,0,384,21);fill('#573923',0,154,384,8);
      fill(boardColor,56,166,272,51);
      g.strokeStyle='#e0af60';g.lineWidth=1.6;g.strokeRect(60,170,264,43);
      g.fillStyle='#ffe0a2';g.font='bold 33px "Songti SC","Noto Serif CJK SC",serif';
      g.textAlign='center';g.textBaseline='middle';g.fillText(Array.from(name).join(' '),192,192,245);
      g.restore();
      const pane=new T.PlaneGeometry(),uv=pane.attributes.uv;
      for(let j=0;j<4;j++)uv.setXY(j,(u+.006+uv.getX(j)*.988)/4,(2-v+.006+uv.getY(j)*.988)/3);
      return pane;
    });
    // Separate decorative ledges and stall furniture from the solid shells.
    const joinery=batch(null,false,false),goods=batch(null,false,false);
    // Cloth banners share a small atlas with painted roundels at the lane
    // mouths. Give each vendor a recognisable silhouette from the quay.
    const textile=canvas(1024,768),lettering=batch(texture(textile.canvas),false,false,0x29251e);
    const glyphs=['湖鲜','锅巴','银鱼','茶','虾饼','客栈','干货','酒','茶点','鱼','三珍','书'];
    function sprite(x,y,w,h){
      const geom=new T.PlaneGeometry(),uv=geom.attributes.uv;
      for(let k=0;k<4;k++)uv.setXY(k,(x+1+uv.getX(k)*(w-2))/1024,
        1-(y+1+(1-uv.getY(k))*(h-2))/768);
      return geom;
    }
    const pennants=glyphs.map((name,j)=>{
      const x=(j%8)*128,y=Math.floor(j/8)*384,g=textile;
      const dark=j%3!==1;
      g.fillStyle=dark?['#8a3021','#184745','#344051'][j%5%3]:'#e9d3aa';
      g.fillRect(x,y,128,384);
      g.strokeStyle=dark?'#e7b668':'#93432d';g.lineWidth=3;g.strokeRect(x+8,y+8,112,368);
      g.fillStyle=dark?'#ffebbe':'#4a3022';g.textAlign='center';g.textBaseline='middle';
      g.font='bold 80px "Songti SC","Noto Serif CJK SC",serif';
      Array.from(name).forEach((char,k)=>g.fillText(char,x+64,y+193+(k-(name.length-1)/2)*103));
      g.fillStyle='#b65339';g.fillRect(x+53,y+309,22,23);
      return sprite(x,y,128,384);
    });
    {
      const g=textile;
      g.save();g.translate(512,384);g.fillStyle='#dddbc9';g.fillRect(0,0,512,384);
      g.fillStyle='#ba6748';g.beginPath();g.arc(372,113,40,0,PI*2);g.fill();
      for(let j=0;j<3;j++){
        g.fillStyle=['#b0b3a5','#809590','#425e60'][j];g.beginPath();g.moveTo(0,273);
        for(let i=0;i<=512;i+=4){
          const b=sin(i*.019+j*4)*18+sin(i*.045)*5+cos(i*.061+j*2)*4;
          g.lineTo(i,187+30*j+b);
        }
        g.lineTo(512,273);g.fill();
      }
      g.fillStyle='#3d5755';
      for(let i=0;i<7;i++)g.fillRect(161+i,229-9*i,22-2*i,7);
      for(let i=0;i<19;i++)g.fillRect(121+sin(i*4.7)*96,282+4*i,86+42*cos(i*5.2),1.5);
      g.font='bold 63px "Songti SC","Noto Serif CJK SC",serif';
      g.fillText('巢 湖',129,80);g.restore();
    }
    const mural=sprite(512,384,512,384);
    function shopHouse(x,z,a,w,d,n,high=false,endWall=0){
      const s=sin(a),c=cos(a),grade=capeY(z,x),h=6.12+variation()*1.09;
      const X=(u,v)=>x+u*c+v*s,Z=(u,v)=>z-u*s+v*c;
      const wallTone=[0xf2ede3,0xdbd4c9,0xe6dfd4,0xebe5d8][n%4];
      const beam=[0x682e20,0x58382a,0x5b3425,0x754330][n%4];
      const front=d/2,half=w/2,roofY=h+(high?2.88:0);
      function part(b,u,y,v,bw,bh,bd,tint,pitch=0){
        box(b,X(u,v),grade+y,Z(u,v),bw,bh,bd,tint,a,1,pitch);
      }
      part(plaster,0,roofY/2-.5,0,w,roofY+1,d,wallTone);
      part(stones,0,-.19,0,w+.22,.82,d+.24,0xb2a999);
      part(trim,0,.13,front+.25,w,.26,.48,0x948980);
      put(storefront,panels[n],x+s*(front+.024),grade+h/2+.08,z+c*(front+.024),w-.19,h-.12,1,0xffffff,a);
      const rise=d*.183;
      for(const side of [-1,1]){
        // Back windows, slate roof slopes, stepped white fire walls.
        part(slates,0,roofY+rise*.5,side*(d*.25+.16),w+.21,.19,(d*.5+.42)*1.066,0xe2e6e5,side*.35);
        for(let k=0;k<3;k++){
          const span=d+.28-k*d*.293,y=roofY+.25+k*rise*.42;
          part(plaster,side*half,y,0,.21,rise*.48+.14,span,wallTone);
          part(trim,side*half,y+rise*.24+.12,0,.31,.14,span+.18,0x464542);
        }
        for(const level of [1.9,4.95]){
          part(trim,w*side*.225,level,-front-.028,w*.32,1.58,.11,0x42494a);
          part(joinery,w*side*.225,level-.85,-front-.08,w*.35,.14,.28,0x766858);
        }
        part(joinery,side*(half-.21),h*.266,front+.17,.24,h*.53,.28,beam);
      }
      part(trim,0,roofY+rise+.14,0,w+.37,.24,.27,0x373937);
      if(high){
        part(trim,0,h+1.39,front+.04,w*.79,1.63,.1,0x485559);
        for(let j=-2;j<=2;j++)part(joinery,j*w*.14,h+1.39,front+.11,.12,1.7,.12,beam);
      }
      part(trim,0,h*.59,front+.36,w+.18,.17,1.15,0x43372a);
      part(slates,0,h*.64,front+.63,w+.25,.15,1.68,0xc6cac6,.26);
      if(n%3!==1){
        part(joinery,0,h*.68,front+.78,w,.1,.11,beam);
        for(let j=-5;j<=5;j++)part(joinery,j*w*.094,h*.64,front+.78,.074,.55,.084,beam);
      }
      if(n%3!==2){
        const tint=[0x993c26,0x315b52,0xcd9755,0x9c5635,0x3e5056][n%5];
        part(joinery,0,h*.424,front+.9,w-.4,.094,1.91,tint,.23);
        part(joinery,0,h*.424-.31,front+1.81,w-.38,.26,.08,tint);
        for(const side of [-1,1])part(joinery,side*(half-.37),h*.435-.13,front+.55,.06,.08,1.51,0x3f3022,.32);
      }
      lantern(X(half-.44,front+.67),grade+h*.465,Z(half-.44,front+.67));
      if(endWall){
        const side=half*endWall,rot=a+endWall*PI/2;
        part(stones,side,.41,0,.1,1.22,d,0xb9b3a5);
        for(const sign of [-1,1]){
          part(trim,side,3.09,sign*3.53,.18,4.67,1,0x544b42);
          part(joinery,side+endWall*.12,3.08,sign*3.53,.06,4.73,.09,0x99805c);
        }
        part(joinery,side+endWall*.08,3.26,0,.2,4.12,5.46,0x514837);
        const u=side+endWall*.2;
        if(x> -116&&a>1.6){
          put(storefront,panels[(n+4)%12],X(u,0),grade+3.27,Z(u,0),d-.34,6.33,1,0xffffff,rot);
          part(joinery,side+endWall*.68,3.76,0,1.2,.22,d-.12,0x822d23);
        }else put(lettering,mural,X(u,0),grade+3.26,Z(u,0),5.21,3.9,1,0xffffff,rot);
      }
      if(n%4!==2){
        const u=.47-half,v=front+1.31;
        part(joinery,u,h*.63,v,.077,.074,2.45,0x603b26);
        for(const sign of [-1,1])put(lettering,pennants[n],
          X(u+sign*.016,v+.68),grade+h*.63-1.11,Z(u+sign*.016,v+.68),.74,2.22,1,0xffffff,a+sign*PI/2);
      }
      if(n%2===0||endWall){
        const u=half-.7,v=front+.89;
        put(goods,cone,X(u,v),grade+.44,Z(u,v),.42,.76,.42,0x8a5839,0,1,PI);
        for(let k=0;k<3;k++)
          put(shrubs,leafcard,X(u,v),grade+1.07,Z(u,v),1.75,1.44,1,0x84a655,k*PI/3);
        obstacles.push({x:X(u,v),z:Z(u,v),r:.38});
      }
      // Overlapping disks fill the whole footprint with no gaps between
      // party walls, while the arcade remains walkable.
      const nx=Math.ceil(w/2),nz=Math.ceil(d/2);
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
        const u=w*((i+.5)/nx-.5),v=d*((j+.5)/nz-.5);
        obstacles.push({x:X(u,v),z:Z(u,v),r:Math.hypot(w/nx,d/nz)*.5-.17});
      }
      if(n%3===1||n%4===0){
        const v=front+.98;
        part(goods,-1,.64,v,2.47,.74,.92,0x8c5936);
        part(goods,-1,1.05,v,2.61,.1,1,0xd4ab78);
        for(let k=0;k<3;k++){
          const u=-1.81+.81*k;
          put(goods,cyl,X(u,v),grade+1.2,Z(u,v),.37,.24,.37,0xc49964);
          put(goods,boulder,X(u,v),grade+1.34,Z(u,v),.64,.29,.64,[0xe3b467,0x864729,0xc47d3d][k]);
          obstacles.push({x:X(u,v),z:Z(u,v),r:.52});
        }
      }
    }

    const paving=batch(dressed.map,true);
    // Bake only the small shade patches on the paving. This keeps contact
    // shadows on phones without adding any geometry or extra shadow passes.
    const shade=canvas(512,1024);
    shade.fillStyle='#fff';shade.fillRect(0,0,512,1024);
    shade.setTransform(2.5,0,0,2.5,512,416);
    // Worn kerbs and paired dark stone lines along the two market streets.
    // Bake in world coordinates, so the pattern stops at the plazas.
    function streetEdges(x,z,len,dx){
      shade.save();shade.transform(1,0,dx,1,x,z);
      for(const s of [-1,1]){
        shade.save();shade.scale(s,1);
        shade.fillStyle='#3a383235';shade.fillRect(3.68,0,2.7,len);
        shade.fillStyle='#2728225e';shade.fillRect(2.85,0,.93,len);
        for(const edge of [2.82,3.57]){
          shade.fillStyle='#272822c2';shade.fillRect(edge,0,.24,len);
        }
        for(let j=0;j<len;j+=1.5){
          shade.fillStyle=j%3?'#221b1655':'#201e1980';
          shade.fillRect(2.85,j,.91,.25);
          shade.fillStyle='#201e1924';
          shade.fillRect(3.2,j,.38,.5+pigment());
        }
        shade.restore();
      }
      shade.restore();
    }
    streetEdges(-131,-66,205,0);
    streetEdges(promenadeX(23),23,117,.194);
    function stain(x,z,rx,rz,alpha){
      if(x< -204)return;
      shade.fillStyle='rgba(17,25,34,'+alpha+')';
      shade.beginPath();shade.ellipse(x,z,rx,rz,0,0,PI*2);shade.fill();
    }
    const shadeMap=texture(shade.canvas);
    shadeMap.colorSpace=T.NoColorSpace;
    shadeMap.flipY=false;shadeMap.anisotropy=1;
    shadeMap.wrapS=shadeMap.wrapT=T.ClampToEdgeWrapping;
    const banks=[[],[]];
    for(let i=0;i<sections.length-1;i++){
      const z0=sections[i][0],z1=sections[i+1][0],n=Math.ceil((z1-z0)/3);
      for(let j=0;j<n;j++){
        const z=mix(z0,z1,j/n);
        for(let k=0;k<2;k++)banks[k].push([edge(z,k+1),z]);
      }
    }
    for(let k=0;k<2;k++)banks[k].push([edge(205,k+1),205]);
    function pavement(u,v,z){
      for(let i=0;i<=64;i++){
        // Break exactly at the start and end of the cross grade. Keep
        // the full width of the stairs and the square on the same plane.
        const a=z<55?mix(u,v,i/64):i<40?mix(u,-118,i/40):
          i<56?mix(-118,-86,(i-40)/16):mix(-86,v,(i-56)/8);
        const y=capeY(z,a);
        const inside=z> -24&&z<184&&min(abs(z-27),abs(z-84),abs(z-136))>6;
        const dist=min(abs(abs(a+131)-11),abs(a-u-22),z<140?abs(a-v+26):Infinity);
        const rowShade=z< -9||z>140?1:.72+.28*fade((min(abs(a-v+5.8),abs(a-v+16.4)))/5);
        const ao=rowShade*(inside?.38+.62*fade((dist-3)/6):1);
        const weather=.98+.087*sin(z*.36+a*.81)+.06*cos(z*.85-a*.26)+.085*pigment();
        const color=rgb.set(z< -71?0xd5cebf:0xd9dcdd).multiplyScalar(ao*weather);

        paving.p.push(a,y,z);paving.c.push(color.r,color.g,color.b);paving.u.push(a/6,z/6);
      }
    }
    for(let i=0;i<banks[0].length;i++){
      const [x,z]=banks[0][i];
      pavement(x,banks[1][i][0],z);
      if(i)for(let k=0;k<64;k++){
        const a=65*(i-1)+k;
        paving.i.push(a,a+65,a+1,a+1,a+65,a+66);
      }
    }
    // Shore approach, in the same sloping street frame as promenadeX.
    // A central ramp flanked by two real stone stair flights. Each tread
    // has a riser; the continuous walk surface keeps the camera steady.
    {
      const rail=0xe4dfcd,base=rampFoot,light=0xd7d0ba,span=7.4,divider=2.22;
      const at=(u,z,lift=0)=>[promenadeX(z)+u,landingY(z)+lift,z];
      const panel=(b,a,c,d,e,tint)=>{
        const n=b.p.length/3,rgb=new T.Color(tint);
        const normal=new V(...c).sub(new V(...a)).cross(new V(...d).sub(new V(...a))).normalize();
        for(const p of [a,c,d,e]){
          b.p.push(...p);
          b.n.push(normal.x,normal.y,normal.z);
          b.c.push(rgb.r,rgb.g,rgb.b);
          if(b.map)b.u.push((p[0]-promenadeX(p[2]))/5.6,(abs(normal.y)>.5?p[2]:p[1])/5.6);
        }
        b.i.push(n,n+1,n+2,n,n+2,n+3);
      };
      function course(l,r,z,v,y,h,tint,b=dressed){
        panel(b,[promenadeX(z)+l,y,z],[promenadeX(v)+l,h,v],
          [promenadeX(v)+r,h,v],[promenadeX(z)+r,y,z],tint);
      }
      course(-divider,divider,140,150,base+.022,base+3.022,0xafaead);

      for(const side of [-1,1]){
        const l=side<0?-span:divider,r=side<0?-divider:span;
        for(let i=0;i<18;i++){
          const z=140+i*10/18,v=z+10/18,y=base+(i+1)/6+.02;
          course(l,r,z,v,y,y,i%2?0xf7ecd8:0xfff6e4);
          course(l,r,z,z,y-1/6-.01,y,0xafa797);
          course(l,r,z,z+.06,y+.006,y+.006,0xd1c9b9,solids);
        }
        for(const u of [side*divider,side*span]){
          for(let j=0;j<=6;j++){
            const a=140+j*10/6,b=140+(j+1)*10/6,[x,y,z]=at(u,a);
            box(trim,x,y+.55,z,.31,1.21,.31,rail);
            box(trim,x,y+.17,z,.44,.36,.44,light);
            box(trim,x,y+1.11,z,.39,.12,.39,light);
            put(trim,stone,x,y+1.31,z,.34,.32,.34,rail);
            obstacles.push({x,z,r:.21});
            if(j===6)break;
            for(const h of [.19,.87])bar(trim,at(u,a,h),at(u,b,h),.108,rail);
            for(const k of [.25,.5,.75]){
              const m=mix(a,b,k);
              bar(trim,at(u,m,.18),at(u,m,.86),.082,rail);
              put(trim,stone,...at(u,m,.52),.35,.35,.35,light);
              obstacles.push({x:promenadeX(m)+u,z:m,r:.19});
            }
          }
        }
        for(let j=0;j<7;j++){
          const z=140.6+j*1.44,x=promenadeX(z)+side*(span+.72),y=landingY(z);
          put(solids,boulder,x,y+.26,z,1.76,1.24,2.34,j%3?0x667c35:0x7a8c40);
          box(stones,x,y-.14,z,1.26,.67,1.5,0x958871);
          obstacles.push({x,z,r:.81});
        }
      }
      // Transverse stone steps, fully supported, between the upper
      // plaza and the low timber pier. Leave the through route level.
      for(let j=0;j<36;j++){
        const x=-48+j/3,h=jettyY(x);
        box(stones,x+1/6,(h-.5)/2,203,.334,h+.5,4,0xa39b88);
        dressedStone(cube,x+1/6,h+.006,203,.334,.035,4,0xfef6e4);
        if(j%4===0){
          box(trim,x,h+.41,201.1,.14,.94,.14,rail);
          bar(trim,[x,h+.84,201.1],[x+4/3,jettyY(x+4/3)+.84,201.1],.068,rail);
        }
      }
    }
    function shadeTree(x,z,h){
      const y=capeY(z,x);
      put(wood,cyl,x,y+h*.27,z,.21,h*.56,.21,0x705339);
      const curb=x> -95&&z> -60;
      if(curb){
        box(stones,x,y-.08,z,1.6,.39,1.61,0xaca694,.193,1.38);
        box(solids,x,y+.12,z,1.37,.03,1.38,0x514537,.193);
        for(const side of [-1,1])
          bar(stems,[x,y+h*.29,z],[x+side*1.54,y+h*.53,z+.58],.126,0x655139,true);
      }
      stain(x,z,.89,.82,.65);
      for(let j=0;j<70;j++){
        const t=j*2.4,r=h*.49*sqrt((j+.5)/70);
        stain(x-h*.26+r*sin(t),z+h*.35+r*cos(t),.89+.6*cos(5*j),.91+.42*sin(7*j),.2);
      }
      const turn=sin(7*x+z),tint=[0x88aa52,0x779759,0x87a65b,0x96a756][Math.floor(abs(z))%4];
      for(let k=0;k<3;k++)put(crowns,leafcard,x,y+h*.69,z,h*(1.32+.11*turn),h,1,
        tint,k*PI/3+turn,.91+.11*cos(k+z));
      if(curb)for(const side of [-1,1]){
        const u=x+side*h*.19;
        put(crowns,leafcard,u,y+h*(.62+side*.06*turn),z+side*turn,h*.84,h*.68,1,
          side>0?0x99a454:0x638d51,turn+side*.67);
      }
      obstacles.push({x,z,r:curb?.82:.27});
    }
    // Keep the view out to the boats open. The stalls and seating
    // are on the inland fringe, leaving transverse aisles to the wall.
    for(const z of [156,164,181,189,198]){
      shadeTree(-74,z,6.8+cos(z));
      if(z===164||z===189)continue;
      const x=-72;
      for(const k of [-1,0,1]){
        box(joinery,x+k*.19,squareY+.45,z,.16,.09,2.53,0x986849);
        box(joinery,x-.3,squareY+.78+k*.14,z,.08,.11,2.53,0x815339);
        obstacles.push({x,z:z+k*.87,r:.44});
      }
      for(const side of [-1,1])box(joinery,x,squareY+.21,z+side*.94,.56,.42,.11,0x374547);
      stain(x,z,.74,1.55,.46);
    }
    for(const [index,z] of [154,158,162,182,186,190,194].entries()){
      const x=-82,y=squareY,tint=[0x30796f,0x327f79,0x327f79,0xb34d36][index%4];
      for(const side of [-1,1]){
        box(goods,x,y+2.69,z+side*.93,3.6,.09,2.15,tint,0,1,side*.38);
        box(goods,x,y+2.13,z+side*1.93,3.58,.34,.06,tint);
        for(const end of [-1,1])box(joinery,x+side*1.5,y+1.14,z+end*1.66,.065,2.28,.065,0x564d40);
      }
      box(goods,x+1,y+.47,z,1,.94,3.22,0x87613b);
      box(goods,x+1,y+.98,z,1.08,.09,3.37,0xeed29b);
      for(let k=-1;k<=1;k++){
        put(goods,cyl,x+1,y+1.12,z+k*.94,.4,.22,.4,0xc09558);
        put(goods,boulder,x+1,y+1.26,z+k*.94,.71,.36,.71,k?0xdc972f:0x8aab4e);
        for(const dx of [-.84,.84])obstacles.push({x:x+dx,z:z+k*1.09,r:1.02});
      }
      stain(x,z,2.6,2.1,.61);
    }
    // Flush stone bands break up the paving without poles or rails
    // through the square. The canopy shadows are in the same atlas.
    for(const z of [153,167,178,193,200]){
      for(const dz of [-.2,.2])box(joinery,-66,squareY+.006,z+dz,35,.012,.14,0x847f71);
    }
    const seaWall=banks[0].slice().reverse().concat(banks[1]);
    // Keep the masonry and parapet continuous through the west bend.
    // Both wall builders switch at the same vertex on each bank.
    const westTurnEnd=-66;
    const templeBank=(x,z,a,b)=>max(z,b)<=(min(x,a)>-120?westTurnEnd:-77);
    for(let i=1;i<seaWall.length;i++){
      const [u,v]=seaWall[i-1],[a,b]=seaWall[i],x=(u+a)/2,z=(v+b)/2;
      if(templeBank(u,v,a,b))continue;
      const angle=Math.atan2(a-u,b-v),d=hypot(a-u,b-v),y=capeY(z,x);
      const segment=(batch,level,w,h,color,scale=1)=>
        box(batch,x,level,z,w,h,d+.05,color,angle,scale);
      const rise=capeY(b,a)-capeY(v,u);
      segment(stones,(y-1)/2-.09,.65,y+.82+abs(rise),0xa29b88,1.32);
      segment(trim,.28,.74,.52,0x635e50);
      if(z>=201||x> -90&&abs(z-27)<3.4)continue;
      box(trim,x,y,z,.85,.42,hypot(d,rise)+.05,0xdbd1b9,angle,1,-Math.atan2(rise,d));
      const rail=0xe5dbc5;
      box(trim,u,capeY(v,u)+.52,v,.24,1.12,.24,rail);
      for(const r of [.44,.91])bar(trim,[u,capeY(v,u)+r,v],[a,capeY(b,a)+r,b],.077,rail);
    }
    for(let z=-55;z<194;z+=9){
      shadeTree(edge(z,1)+9,z,6+random()*3);
      if(z<133&&abs(z-27)>5){
        shadeTree(edge(z,2)-5.8,z,7.6+random()*3.4);
        if(z> -12&&abs(z-84)>5)shadeTree(edge(z+3,2)-16.4,z+3,7.8+random()*2.6);
      }
    }
    // The promenade pier faces east. The public walk stays clear down
    // the middle, including the step from the approach to the pontoon.
    const red=0x9b2718,rail=0x814333;
    for(let i=0;i<75;i++){
      const x=i-76.5,y=pierY(x),d=x>=-41?9:3.7;
      box(timber,x,y-.17,27,1.005,.34,d,0xe2d6c6,0,.74+.16*sin(i*8.6),0);
      if(x< -41&&i%3===0)for(const side of [-1,1]){
        const z=27+side*(d*.5-.12);
        put(trim,cyl,x,y*.5,z,.115,y+2,.115,rail);
        put(trim,cyl,x,y+1.01,z,.121,.09,.121,0xcc9347);
      }
    }
    // A compact lantern silhouette with rolled gold rims. All of these
    // use the existing material batches and disappear outside town.
    function amberLamp(x,y,z,r){
      put(goods,cyl,x,y,z,r,r*1.83,r,0xffbb39);
      for(const sign of [-1,1])
        put(joinery,cyl,x,y+sign*r*.96,z,r*.78,r*.17,r*.78,0xa3451c);
      box(joinery,x,y-r*1.37,z,.037,r*.74,.037,red);
    }
    function railLine(x0,x1,z){
      const count=Math.ceil((x1-x0)/.42);
      for(const h of [.22,.97])
        bar(joinery,[x0,pierY(x0)+h,z],[x1,pierY(x1)+h,z],.069,rail);
      for(let j=0;j<=count;j++){
        const x=mix(x0,x1,j/count);
        box(joinery,x,pierY(x)+.59,z,.055,.75,.054,rail);
      }
    }
    for(const side of [-1,1]){
      const z=27+side*1.73,q=27+side*4.43;
      railLine(-76,-41,z);
      box(solids,-21.5,.54,27+side*3.4,39,.87,2.2,0x235468);
      box(joinery,-21.5,1.12,q,39,.16,.15,0x668986);
      // Openings in the rails line up with the launch and liner boarding bays.
      for(const [a,b] of (side<0?[[-41,-16],[-12,-2]]:[[-41,-39],[-16,-11],[-6,-2]]))
        railLine(a,b,q);
      for(let x=-40;x<=-3;x+=2.8)put(joinery,cyl,x,.74,q+.1*side,.3,.74,.3,0x242b32);
      // Lanterns mark the gangway entrance, leaving the floating deck open.
      for(let j=0;j<6;j++){
        const u=-68+4*j;
        box(joinery,u,pierY(u)+1.13,z,.082,2.35,.082,red);
        amberLamp(u,pierY(u)+2.47,z,.237);
      }
      const post=27+side*1.65;
      box(solids,-43,3.59,post,.24,4.55,.24,red);
      box(trim,-43,1.6,post,.47,.54,.45,0x754133);
      bar(joinery,[-43,4.08,post],[-43,4.62,27+side*.98],.083,red);
      obstacles.push({x:-43,z:post,r:.24});
      for(const x of [-8,-3]){
        box(joinery,x,2.73,27+side*2,.14,3.12,.14,0x4b7465);
        obstacles.push({x,z:27+side*2,r:.16});
      }
    }
    box(solids,-43,4.96,27,.31,1.11,4.26,red);
    for(const [y,w] of [[4.39,4.85],[5.52,5.15],[6.06,3.76]]){
      box(joinery,-43,y,27,.49,.103,w,0x7d2010);
      box(joinery,-43,y+.06,27,.47,.025,w,0xe29d4b);
    }
    box(solids,-5.5,4.36,27,6.5,.22,5.33,0x69936c);
    plaque('中庙客运码头','姥 山 岛 航 线',-43.17,4.96,27,-PI/2,3.84,.93,false);
    plaque('中庙码头','大游船  ·  小快艇',-77.7,5.54,24.1,-1.15,1.81,.68,false);
    box(joinery,-77.62,4.83,24.1,.12,1.89,.12,rail);
    obstacles.push({x:-77.62,z:24.1,r:.14});
    // Open fan-shaped square, with two planted islands and an avenue.
    for(const x of [-156,-111]){
      put(trim,cyl,x,4,-33,13,.16,19,0x788443);
      for(let i=-1;i<=1;i++)shadeTree(x+random()*5-2.5,-36+8*i,7+random()*3);
    }
    // Buildings on the east side back onto town, with the full tree-lined
    // promenade between their front doors and the lake. Breaks
    // between blocks keep sightlines from the pedestrian street to the water.
    let shopIndex=0;
    function marketRun(start,end,side,central){
      const a=central?-side*PI/2:side===1?-2.204:1.766;
      const run=(end-start)/abs(sin(a)),count=Math.max(1,Math.round(run/9));
      for(let k=0;k<count;k++){
        const z=mix(start,end,(k+.5)/count);
        const x=central?-131+side*(10.15+variation()*1.1):
          edge(z,side)+(side===1?21.6:-26.4)+(variation()-.5)*.24;
        shopHouse(x,z,a,run/count-.32,9+variation()*.52,(shopIndex++*5+k*2)%12,z>61&&k%3===1,k===0?Math.sign(sin(a)):k===count-1?-Math.sign(sin(a)):0);
      }
    }
    for(const side of [-1,1]){
      for(const [start,end] of [[-18,20],[34,78],[91,129],[144,181]])marketRun(start,end,side,true);
    }
    for(const [start,end] of [[-24,18],[36,78],[91,127],[145,182]])marketRun(start,end,1,false);
    for(const [start,end] of [[-8,22],[32,79],[89,130]])marketRun(start,end,2,false);
    for(const pane of [...panels,...pennants,mural])pane.dispose();
    // Courtyard housing on the inside, down to the single-storey tea stalls
    // at the square. No built frontage across the cross-streets.
    for(const [j,z] of [0,14,42,57,71,99,114,152,169,185].entries()){
      for(let x=-163;x>edge(z-10,1)+42;x-=16.8){
        if(z>=169&&x>=-265||z>=99&&z<=114&&x<=-190)continue;
        if(j%4===2&&x< -177||variation()<.13)shadeTree(x,z,8+variation()*4);
        else rowBlock(x+variation()*2,z+variation()*1.7,12.1+variation()*2.9,11.6+variation(),
          5.7+Math.floor(variation()*(j>6?4:2))*2.7);
      }
      // Courtyard infill joins the inland shops, leaving cross-lanes
      // at the landing and square. No detached houses in the walking lane.
      if(z>=42&&z<140){
        const back=edge(z,2)-33,depth=back+113;
        if(depth>5)rowBlock(-113+depth/2,z,depth,11,6.6+variation()*3.8);
      }
    }
    // A planted court between the two transverse lanes. A low stone
    // coping encloses a still pond, with a reed bed at its narrow end.
    {
      const x=-215,z=110,y=capeY(z,x);
      const pads=[[x-8,z+1,8.8],[x+2,z-1,10],[x+11,z+1,6.9]];
      for(const [u,v,r] of pads){
        put(trim,ring,u,y+.017,v,r+5,.034,r+3,0x80934d);
        put(stones,ring,u,y+.13,v,r+.73,.28,r+.73,0xd9ccad,0,1.5);
        put(trim,ring,u,y+.164,v,r,.32,r,0x466a60);
        obstacles.push({x:u,z:v,r:r+.54});
      }
      put(trim,ring,x+4,y+.27,z,5.65,.43,2.8,0x768843);
      for(let j=0;j<28;j++){
        const a=j*2.399,r=.47+2.2*(j%9)/9,u=x+4+1.97*r*cos(a),v=z+r*sin(a);
        put(shrubs,leafcard,u,y+.92,v,1.92,1.4,1,j%2?0x96b75d:0x708746,a);
        if(j<16)put(trim,cyl,x-9+4*cos(a),y+.34,z+4*sin(a),.31,.03,.29,0x709349);
      }
      for(const [u,v] of [[-231,102],[-225,120],[-214,97],[-207,121],[-197,101],[-194,117]]){
        shadeTree(u,v,7.7+1.27*cos(v));
        for(let k=0;k<4;k++)put(shrubs,leafcard,u+1.6*cos(k*1.57),y+.52,v+1.6*sin(k*1.57),3.28,2.2,1,0x879e56,k);
      }
    }
    // A belt of shade behind the shops leads to the public garden.
    // Leave both cross streets and the lane down to the ferry unobstructed.
    for(const [a,b,z] of [[-250,-157,130],[-246,-196,92],[-212,-160,35],
      [-256,-240,108],[-252,-236,120],[-257,-162,163]]){
      const n=Math.ceil((b-a)/9),y=capeY(z,a);
      box(trim,(a+b)/2,y+.035,z,b-a+5,.15,5.7,0x718348);
      for(let k=0;k<=n;k++){
        const x=mix(a,b,k/n);
        shadeTree(x,z+sin(k*4.8),9.8+1.46*sin(x));
        for(const sign of [-1,1])
          put(shrubs,leafcard,x+2.32*sign,y+.74,z-sign,3.46,2.14,1,0x84a057,k*1.1+sign*.69);
      }
    }
    // Tree-lined visitor parking at the landward end of the seafood
    // street. Both bays meet the same transverse footway to the gate.
    {
      const y=capeY(179,-181);
      const stripe=(x,z,w,d)=>box(joinery,x,y+.057,z,w,.024,d,0xdedccd);
      box(trim,-200,y-.012,195,125,.1,7.7,0x7b7e7a);
      for(let j=0;j<8;j++)stripe(-141,192.1+j*.82,4.7,.38);
      for(const [lot,[x,z]] of carParks.entries()){
        box(trim,x,y-.01,z,41,.1,25.4,0x787b76);
        box(trim,x,y-.01,z+13,7.4,.1,5.1,0x787b76);
        for(const side of [-1,1]){
          for(let j=-5;j<=5;j++)stripe(x+j*3,z+side*6.74,.087,5.65);
          stripe(x,z+side*9.53,30,.094);
          for(let j=0;j<10;j++){
            if(j===4||j===5||(j*7+lot+side)%3===0)continue;
            const u=x+(j-4.5)*3,v=z+side*6.6;
            const tint=[0xd1d4ce,0x364355,0xe7e2cf,0x78888b,0x8c5144,0x35434a][(j+lot+side+1)%6];
            const h=(lot+j)%4?.53:.78;
            box(joinery,u,y+.24,v,1.72,.17,3.97,0x343939);
            for(const sx of [-1,1])for(const dz of [-1.46,1.46]){
              put(joinery,cyl,u+.875*sx,y+.324,v+dz,.29,.23,.29,0x262e2e,PI/2,1,PI/2);
              put(joinery,cyl,u+.997*sx,y+.324,v+dz,.16,.024,.16,0x9ea2a3,PI/2,1,PI/2);
            }
            box(goods,u,y+.62,v,1.86,.72,4.68,tint);
            box(goods,u,y+1+h/2,v+.14*side,1.62,h,2.86,0x3d505a);
            box(goods,u,y+1+h,v+.14*side,1.57,.13,2.65,tint);
            for(const s of [-1,1]){
              box(joinery,u+s*.64,y+.69,v-2.35*side,.46,.16,.055,0xeae4ce);
              box(joinery,u+s*.64,y+.74,v+2.35*side,.4,.16,.055,0xa54430);
              obstacles.push({x:u,z:v+1.07*s,r:1.18});
            }
          }
          for(const dx of [-18,-10,10,18]){
            box(stones,x+dx,y+.14,z+side*11.28,3.1,.34,2.45,0xc8b796);
            box(trim,x+dx,y+.31,z+side*11.28,2.75,.1,2.09,0x627445);
            shadeTree(x+dx,z+side*11.28,6.9+cos(dx+lot));
          }
        }
        put(wood,cyl,x+19,2.58,z+12,.079,3.14,.079,0x485055);
        obstacles.push({x:x+19,z:z+12,r:.1});
        plaque('P  停车场','中 庙 步 行 街   →',x+19,3.64,z+12.09,0,2.32,.91,false);
      }
      for(let j=0;j<6;j++)shadeTree(-253+j*17,201,7.7+sin(j));
    }
    // Street furniture sits in the tree strips, leaving a clear stone
    // walking lane from the stairs to the square and along the parapet.
    for(const z of [3,37,64,80,128]){
      const x=edge(z,2)-5.5,y=capeY(z);
      for(const s of [-1,1]){
        box(joinery,x+s*.2,y+.44,z,.18,.14,2.38,0x895432,.194);
        box(joinery,x-.35,y+.8+s*.104,z,.09,.15,2.4,0x885331,.194);
        box(joinery,x+s*.17,y+.2,z+s*.85,.57,.43,.13,0x343833,.194);
        obstacles.push({x:x+s*.11,z:z+s*.55,r:.62});
      }
      stain(x,z,.88,1.6,.4);
    }
    // Awning stalls face the lane from the shop side. Display trays,
    // handcarts and parasols share the existing near-view material batches.
    const cloth=[0xb6352a,0xd2a252,0x2c6363,0xbb3b24];
    for(const [i,z] of [-48,-32,-14,1,16,42,66,76,94,122,130].entries()){
      const x=edge(z,2)-(z< -8?5.2:18.5),y=capeY(z);
      stain(x,z,1.49,1.8,.4);
      box(goods,x,y+.66,z,1.02,.73,2.33,0x835135,.194);
      box(goods,x,y+1.05,z,1.19,.1,2.46,0xbca17b,.194);
      for(const side of [-1,1]){
        box(joinery,x+.18*side,y+1.97,z+side*1.03,.068,1.96,.068,0x5f4029);
        put(goods,cyl,x+.48,y+.35,z+.71*side,.33,.15,.33,0x342d29,0,1,PI/2);
        obstacles.push({x,z:z+side*.52,r:.71});
      }
      for(let k=-1;k<=1;k++){
        const a=x+.14*k,b=z+.74*k;
        put(goods,cyl,a,y+1.2,b,.335,.23,.335,0xc49457);
        for(let f=0;f<4;f++)put(goods,boulder,a+.15*cos(f*2),y+1.34,b+.135*sin(f*2),
          .24,.19,.23,[0xd79126,0xb24b18,0x809434][k+1]);
      }
      const tint=cloth[i%4];
      put(goods,cone,x,y+2.75,z,1.76,.58,1.76,tint);
      put(goods,cyl,x,y+3.05,z,1.09,.09,1.09,tint);
      put(goods,cyl,x,y+2.47,z,1.79,.16,1.79,tint);
      put(goods,cyl,x,y+2.35,z,1.77,.08,1.77,0xe2c898);
    }
    // Drained stone paving and warm lanterns mark the route to the halls.
    for(const [x,z,side] of lamps){
      const y=capeY(z,x);
      put(joinery,cyl,x,y+1.95,z,.089,3.9,.089,0x393b37);
      put(joinery,cyl,x,y+.33,z,.21,.66,.21,0x49473e);
      box(joinery,x+side*.46,y+3.59,z,1.23,.12,.13,0x37392f);
      if(x> -100){
        const steel=0x343c3c;
        box(joinery,x,y+3.82,z,.085,1.5,.085,steel);
        box(joinery,x+side*.72,y+3.59,z,1.69,.096,.1,steel);
        box(joinery,x+side*1.33,y+3.4,z,.04,.36,.04,steel);
        put(joinery,cone,x+side*1.33,y+3.2,z,.29,.19,.29,steel);
        put(glow,stone,x+side*1.33,y+3.055,z,.32,.18,.32,0xffdda3);
      }else lantern(x+side*.73,y+3.28,z);
      obstacles.push({x,z,r:.2});
    }
    for(const z of cords){
      let prev=[-136.7,capeY(z)+5.36,z];
      for(let j=1;j<=12;j++){
        const x=-136.7+j*.95,y=cordHeight(z,j);
        bar(joinery,prev,[x,y,z],.026,0x533c29);
        if(j%2===0&&j<12)lantern(x,y-.23,z);
        prev=[x,y,z];
      }
    }
    // A three-opening gate at the landward entry. Preserve the centre lane.
    {
      const x=-131,z=187,y=capeY(z);
      for(const s of [-1,1])for(const dx of [4.65,9.43]){
        const h=dx<5?8.76:6.36,u=x+s*dx;
        box(plaster,u,y+h/2,z,.82,h,.82,0xe7e2cf);
        box(stones,u,y+.74,z,1.37,1.52,1.37,0xbdb4a8,0,1.6);
        box(trim,u,y+h-.61,z,1.16,.38,1.16,0x8d8274);
        obstacles.push({x:u,z,r:.76});
      }
      for(const i of [-1,0,1]){
        const u=x+i*7.1,h=i?5.63:7.92,w=i?5.48:10.6;
        box(plaster,u,y+h-.73,z,w,1.73,.73,0xe5e1d6);
        box(trim,u,y+h-1.72,z,w+.18,.24,1.04,0x786e5e);
        for(const side of [-1,1]){
          box(slates,u,y+h+.44,z+side*.72,w+.56,.25,1.93,0x8aafa6,0,1,side*.45);
          for(const k of [-1,1])
            bar(trim,[u+k*(w/2-.83),y+h+.13,z+1.5*side],[u+k*(w/2+.61),y+h+.75,z+1.5*side],.16,0x405949,true);
        }
        box(trim,u,y+h+.98,z,w+.58,.24,.29,0x39574e);
      }
      plaque('湖 天 第 一 胜 境','中 庙    /    巢 湖',x,y+7.21,z+.44,0,7.7,1.59,false);
    }
    // Umbrellas, low tea tables and benches along the open edge of the court.
    for(const [x,z] of [[-163,-52],[-153,-55],[-151,-23],[-112,-49],[-105,-43],[-113,-27]]){
      const y=capeY(z);
      put(timber,cyl,x,y+1.43,z,.057,2.84,.057,0x684526);
      put(goods,cyl,x,y+.82,z,.84,.13,.84,0xaa6946);
      put(goods,cyl,x,y+.42,z,.23,.84,.23,0x574432);
      obstacles.push({x,z,r:.86});
      put(goods,cone,x,y+2.72,z,2.07,.45,2.07,variation()<.5?0x9c3c25:0xcd9258);
      put(goods,cyl,x,y+2.94,z,1.27,.07,1.27,0xe5bf7c);
      for(const sign of [-1,1]){
        box(goods,x+sign*1.32,y+.36,z,.41,.7,1.4,0x865035);
        obstacles.push({x:x+sign*1.32,z,r:.55});
      }
    }

    // Short flights of stone steps down the outside of the western quay.
    for(const z of [-30,12,54,96]){
      for(let i=0;i<13;i++){
        const h=capeY(z)*(1-i/13);
        box(stones,edge(z,1)-.29*i,h/2-.18,z-.21*i,.64,h+.32,3.9,0xe1d1ad,-.63,1.42);
      }
    }
    // The glazed apron on piers ends at the rock face. The west bank has
    // a sandstone toe and light masonry courses rising clear of the water.
    for(let i=1;i<seaWall.length;i++){
      const [x,z]=seaWall[i-1],[a,b]=seaWall[i];
      if(!templeBank(x,z,a,b))continue;
      const angle=Math.atan2(a-x,b-z),d=hypot(a-x,b-z),u=(x+a)/2,v=(z+b)/2;
      const westTurn=u> -120&&v> -82.2;
      const dx=cos(angle),dz=-sin(angle);
      const strip=(batch,out,y,w,h,len,tint,k=1)=>
        box(batch,u+dx*out,y,v+dz*out,w,h,len,tint,angle,k);
      if(u< -141&&v< -125){
        strip(trim,.71,1.92,.13,2.5,d+.04,0x213e42);
        strip(plaster,.9,1.16,.39,.87,d+.12,0xb6a992);
        strip(plaster,.9,3.32,.43,.28,d+.1,0xb8b09a);
        strip(trim,.86,2.57,.16,.077,d+.08,0x97aaa9);
        for(const s of [-1,1])
          box(trim,u+.85*dx+s*(a-x)*.25,2.44,v+.85*dz+s*(b-z)*.25,.13,1.81,.083,0x91a4a5,angle);
        box(plaster,x+.91*dx,1.91,z+.91*dz,.43,3.93,.42,0xc3b9a3,angle);
      }else{
        strip(stones,.21,1.84,1.13,4.04,d+.12,0xd79c78,1.5);
        const foot=westTurn?.48:1.18+.43*sin(u*.42+v*.26);
        dressedStone(cube,u+.46*dx,1.96+foot*.5,v+.46*dz,.77,3.92-foot,d+.12,0xd5cfc2,angle,1.21);
        strip(stones,.36,.19,1.24,.52,d+.12,0x63523f);
        if(v< -144||u> -109&&!westTurn){
          // Exposed bands of red conglomerate, tapered to the waterline.
          const count=Math.ceil(d/3.5);
          for(let k=0;k<count;k++){
            const f=(k+.5)/count,drift=sin(k*1.73+u),h=1.43+.54*drift;
            for(let j=0;j<3;j++){
              const pad=.84-j*.14;
              put(stones,stone,mix(x,a,f)+dx*pad,(.1+j*.41)*h,mix(z,b,f)+dz*pad,
                2.95-j*.44,h*(.98-.07*j),d/count*1.72,j===0?0x805249:j===1?0xd59986:0xe6ac96,angle,1.32,.12*drift);
            }
          }
        }
        if(v< -121||u> -108&&!westTurn){
          for(let j=0;j<Math.ceil(d/2);j++){
            const f=(j+.5)/Math.ceil(d/2),s=sin(14*i+j*4.3);
            const reach=.7+.37*s;
            put(stones,stone,mix(x,a,f)+reach*dx,.29+s*.31,mix(z,b,f)+reach*dz,
              1.59+.52*s,1.96+.84*cos(3.4*i+j),2.84,0xb5806a,angle+.3*s,1.24,.16*s);
          }
        }
      }
      strip(plaster,.49,3.78,1.44,.37,d+.14,0xbcb3a4);
      const n=Math.ceil(d/2.68);
      for(let j=0;j<n;j++){
        const t=j/n;
        box(plaster,mix(x,a,t),4.45,mix(z,b,t),.22,1.15,.21,0xd7d2c0,angle);
      }
      if(westTurn){
        dressedStone(cube,u,4.35,v,.17,.81,d+.12,0xd3cec0,angle);
        strip(plaster,0,4.77,.24,.095,d+.1,0xd7d2c0);
      }else strip(plaster,0,4.36,.17,.83,d+.12,0xb9b6a9);
      if(b===westTurnEnd){
        // A capped end pier closes the angle against the thinner quay rail.
        dressedStone(cube,a+.14,1.93,b-.11,1.46,4.1,1.48,0xb6afa1,angle);
        box(plaster,a,4.46,b,.48,1.12,.48,0xc5bcaa,angle);
        box(plaster,a,5.06,b,.59,.14,.59,0xd7d2c0,angle);
      }
    }
    // Three courts of Zhongmiao, on the pier side of Phoenix Rock. Leave
    // the stone forecourt to the east open all the way to the lake steps.
    {
      const base=capeY(-110),cinnabar=0xe44132,umber=0x592718,slate=0x374443;
      // Small overlapping footprints seal the corners without projecting
      // a single oversized obstacle across a gate or side lane.
      function perimeter(x,z,w,d){
        // Bake the contact shadow on the existing plaza shade map.
        for(const pad of [.9,.52,.22]){
          shade.fillStyle='#150f0c39';
          shade.fillRect(x-w/2-pad,z-d/2-pad,w+2*pad,d+2*pad);
        }
        const nx=Math.ceil(w/1.3),nz=Math.ceil(d/1.3);
        for(const a of [-1,1]){
          for(let i=0;i<nx;i++)obstacles.push({x:x+w*((i+.5)/nx-.5),z:z+a*(d/2-.45),r:.67});
          for(let j=0;j<nz;j++)obstacles.push({x:x+a*(w/2-.45),z:z+d*((j+.5)/nz-.5),r:.67});
        }
      }
      // The square and the lake see opposite ends of the complex. Work in
      // half spans. A lower skirt runs into the next floor, a 歇山 roof turns
      // up to a ridge above two exposed gables. Don't change the island shrine.
      const lamp=new T.SphereGeometry(.5,10,5);
      const ink=0x343234,clay=0xb93729;
      function surfaceMesh(batch,p,ix,tint,uv){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(ix);g.computeVertexNormals();
        put(batch,g,0,0,0,1,1,1,tint);g.dispose();
      }
      function gableRoof(x,y,z,w,d,rise,gable=clay,skirt=false){
        const lift=min(d*.279,1.52),cut=skirt?min(3.7,d*.61):min(w*.34,d*.49);
        const r=w-cut,t=skirt?d-cut:d*.53;
        const p=[],uv=[],ix=[],corners=[[-1,1],[1,1],[1,-1],[-1,-1]];
        const levels=skirt?[[0,0,1],[.44,.24,.37],[1,1,0]]:
          [[0,0,1],[.44,.135,.46],[1,.337,0]];
        for(let j=0;j<4;j++){
          const [a,b]=corners[j],[A,B]=corners[(j+1)%4],end=j%2;
          const span=end?d:w,n=span>=6?12:8;
          let last;
          for(let i=0;i<=n;i++){
            const f=i/n,u=mix(a,A,f),v=mix(b,B,f),turn=lift*(f*2-1)**6;
            const row=levels.map(([l,m,k])=>[x+mix(w,r,l)*u,y+rise*m+turn*k,z+mix(d,t,l)*v]);
            if(!skirt&&!end)row.push([x+u*(r+.24),y+rise+.14*turn,z]);
            const prev=p.length/3;
            row.forEach((q,k)=>{
              const h=p.length/3;
              p.push(...q);uv.push(f*span*.54,[0,.43,.99,1.04+t*.35][k]);
              if(i&&k)ix.push(last+k-1,h-1,h,last+k-1,h,last+k);
            });
            // Carved eave board follows the curve, with a pale tile lip.
            const e=row[0],q=p.length/3;
            p.push(e[0],e[1]-.21,e[2]);uv.push(f*span*.54,-.06);
            if(i)ix.push(last,prev,last+row.length,prev,q,last+row.length);
            if(!i){
              bar(trim,e,row[1],.115,0x63605c);
              bar(trim,row[1],row[2],.115,0x545350);
              bar(trim,e,[e[0]+a*.27,e[1]+lift*.49,e[2]+b*.27],.105,ink,true);
              if(!skirt){
                const apex=[x+(r+.24)*a,y+rise+lift*.14,z];
                bar(trim,row[2],apex,.135,ink);
              }
            }
            last=prev;
          }
        }
        surfaceMesh(slates,p,ix,0xc8c3c9,uv);
        if(skirt)return;
        box(trim,x,y+rise+.08,z,2*r+.61,.36,.38,ink);
        box(trim,x,y+rise+.232,z,2*r+.68,.089,.41,0x89847a);
        for(const s of [-1,1]){
          const u=x+s*(r-.095);
          surfaceMesh(solids,[u,y+rise*.29,z-t,u,y+rise*.29,z+t,u,y+rise,z],
            s>0?[0,2,1]:[0,1,2],gable);
          box(trim,u,y+rise*.325,z,.23,.19,t*2,umber);
          if(w>5){
            box(trim,u,y+rise*.62,z,.21,rise*.56,.103,umber);
            for(const a of [-1,1])box(trim,u,y+rise*.49,z+a*t*.48,.21,rise*.31,.092,umber);
          }
          for(const a of [-1,1]){
            bar(trim,[u,y+rise*.33,z+a*t],[u,y+rise,z],.104,0x47231a);
          }
          bar(trim,[x+s*(r+.22),y+rise,z],[x+s*(r+.48),y+rise+.76,z],.15,ink,true);
          if(w>6)for(const k of [0,1,2]){
            const v=x+s*(r-.37-k*.53);
            put(trim,cone,v,y+rise+.42,z,.102,.4,.11,ink);
          }
        }
      }
      // Set the red screen wall well behind the pillars. The walkaround
      // galleries are open at all four corners, including the landward face.
      function chamber(x,z,w,d,h,levels){
        const tower=levels>1,rise=tower?3.92:6.71;
        shoreline.halls.push([x,z,w*2,d*2,base+h*levels+rise]);
        perimeter(x,z,w*2+1.3,d*2+1.3);
        dressedStone(cube,x,base+.24,z,2*w+1.4,.53,2*d+1.4,0xdbd0b6);
        for(let floor=0;floor<levels;floor++){
          const y=base+h*floor,r=w-1.22*floor,t=d-1.05*floor;
          const left=tower?1.36:.4,front=tower?1.61:1.01;
          const lower=floor+1<levels;
          templeBox(x,y+h/2,z,2*(r-left),h,2*(t-front),tower?0xd53930:0xe9dcd1);
          if(floor)box(trim,x,y+.5,z,2*r+.86,.43,2*t+.86,0x65342a);
          box(trim,x,y+h-.38,z,2*r+.72,.56,2*t+.68,0x48211b);
          box(trim,x,y+h-.07,z,2*r+1.63,.19,2*t+1.63,0x301d19);
          for(let j=0;j<4;j++){
            const angle=j*PI/2,side=j%2?t:r,out=j%2?r:t,n=j%2?4:5;
            const border=(u,a,b,width,height,depth,colour)=>
              box(trim,x+u*cos(angle)+b*sin(angle),y+a,z-u*sin(angle)+b*cos(angle),width,height,depth,colour,angle);
            if(j===2||(!tower&&!j)){
              for(const sign of [-1,1])
                templeBox(x+sign*(r-left)*.47,y+h*.45,z+(j?-1:1)*(t-front+.09),
                  (r-left)*.94,h*.68,.19,0xe5c4b2,angle,6);
            }
            const inset=j%2?left:front;
            border(0,h-.96,out-inset,2*(side-(j%2?front:left)),.14,.23,umber);
            border(0,.86,out-inset,2*(side-(j%2?front:left)),.27,.17,0x822922);
            for(let i=0;i<n;i++){
              const u=(2*i/n-1)*side;
              border(u,h*.5,out,.29,h,.29,tower?0xc0392c:0x67211b);
              border(u,.69,out,.42,.37,.42,0xb29e89);
              border(u,h-.84,out,.52,.33,.53,umber);
              border(u,h-.64,out,.88,.15,.85,0x97402a);
              if(floor){
                const len=2*side/n;
                border(u+len/2,1.18,out,len,.104,.154,0xbe492d);
                border(u+len/2,.89,out,len,.074,.08,0x842e20);
              }
            }
          }
          gableRoof(x,y+h,z,r+1.43,t+1.41,lower?1.27:rise,tower?clay:0xd9bba7,lower);
        }
      }
      chamber(-117.7,-91.75,9.88,7.32,5.28,3);
      chamber(-118.7,-120.2,8.75,6.08,6.67,1);
      // Long clay-tiled ranges. Continue the slopes all the way down to
      // the return walls; keep the whitewashed inner faces in the courts.
      function rangeRoof(x,z,y,w,d,rise,axis,colour){
        const c=cos(axis),s=sin(axis),length=hypot(d,rise),slope=Math.atan2(rise,d);
        for(const a of [-1,1]){
          const start=slates.u.length;
          box(slates,x+a*s*d*.5,y+rise*.5,z+a*c*d*.5,2*w,.21,length+.05,0xc2bfc6,axis,1,a*slope);
          for(let k=start;k<slates.u.length;k+=2){slates.u[k]*=w*.54;slates.u[k+1]*=length*.37;}
          const u=x+a*c*(w-.31),v=z-a*s*(w-.31);
          surfaceMesh(solids,[u-s*d,y-.06,v-c*d,u+s*d,y-.06,v+c*d,u,y+rise,v],a>0?[0,2,1]:[0,1,2],colour);
          box(trim,x+a*s*d,y-.15,z+a*c*d,2*w,.22,.16,ink,axis);
        }
        box(trim,x,y+rise+.11,z,2*w+.32,.34,.39,ink,axis);
      }
      function wing(x,z,length,h,inner,outer){
        const w=5.12;
        shoreline.halls.push([x,z,w,length,base+h+1.8]);
        perimeter(x,z,w,length);
        templeBox(x,base+h*.5,z,w,h,length,cinnabar);
        dressedStone(cube,x,base+.31,z,w+.18,.66,length+.16,0xb9ab9b);
        rangeRoof(x,z,base+h,length*.5+.39,3.15,1.8,PI/2,clay);
        for(const sign of [-1,1]){
          const inside=inner===sign;
          const u=x+sign*2.57;
          if(inside)templeBox(u,base+h*.53,z,length-.13,h*.9,.12,0xe7dfd3,PI/2);
          for(let j=2;j<length-1;j+=3.68){
            const v=z+j-length/2,door=inside||outer;
            const a=door?1.92:h*.7,b=door?2.81:1.01;
            templeBox(u+sign*.09,base+a,v,door?1.97:.88,b,.16,0xc7a398,PI/2,door?3:2);
            box(trim,u+sign*.17,base+a+b*.5+.07,v,.45,.15,door?2.13:1.11,door?umber:0x8f3423);
            if(door)box(trim,u+sign*.35,base+h*.5,v+1.5,.16,h,.16,0x52291f);
          }
          box(trim,u,base+h-.24,z,.43,.27,length+.05,umber);
        }
      }
      wing(-106.98,-120.3,43,5.14,-1,false);
      wing(-130.35,-120.8,42,5.53,1,false);
      wing(-154.22,-120,29.3,4.56,0,true);
      // The stone door and the timber gatehouse both have an actual vault.
      // Fill the spandrels, leaving the centre entirely clear for the camera.
      function vault(x,z,r,d,spring,rise,top,tint){
        const p=[],ix=[];
        for(let j=0;j<=16;j++){
          const a=j*PI/16,u=x+r*cos(a),y=base+spring+rise*sin(a),k=p.length/3;
          for(const s of [-1,1])p.push(u,y,z+s*d,u,base+top,z+s*d);
          if(j)ix.push(k-4,k-3,k,k,k-3,k+1,k-2,k+2,k-1,k+2,k+3,k-1,k-4,k,k-2,k,k+2,k-2);
        }
        surfaceMesh(solids,p,ix,tint);
      }
      function drumLantern(x,y,z,h){
        put(trim,cyl,x,y+h*.5,z,.024,h,.024,umber);
        put(glow,lamp,x,y,z,.84,.9,.84,0xce331c);
        for(const a of [-1,1])put(trim,cyl,x,y+a*.4,z,.17,.075,.17,0xcb913c);
        put(glow,cone,x,y-.63,z,.044,.41,.044,0xc88927);
      }
      // Eastern entrance from the square. A continuous lower eave, smaller
      // return bays and a raised, screened centre instead of a solid pyramid.
      function entrance(x,z){
        shoreline.halls.push([x,z,23,6.4,base+10.12]);
        for(const side of [-1,1]){
          const u=x+side*6.73;
          perimeter(u,z,9.6,6.4);
          templeBox(u,base+2.79,z,9.6,5.58,6.4,0xc64531);
          dressedStone(cube,u,base+.21,z,9.68,.47,6.47,0xb9aa98);
          templeBox(u,base+4.4,z+3.24,8.78,1.52,.17,0xbc9586,0,8);
          templeBox(u,base+4.4,z-3.24,8.78,1.52,.17,0xbc9586,0,8);
          templeBox(u,base+1.57,z-3.23,3.17,2.79,.18,0xb29682,0,4);
          drumLantern(x+side*2.42,base+3.32,z-3.86,1.96);
          templeBox(u,base+1.57,z+3.23,3.17,2.79,.18,0xa68a7d,0,4);
          for(const v of [2.14,4.53,9.06,11.22])box(trim,x+side*v,base+4.25,z+3.39,.23,2.34,.29,0x832e22);
          box(trim,u,base+3.51,z+3.33,9.49,.16,.25,0x612d1a);
          drumLantern(x+side*2.42,base+3.32,z+3.9,1.96);
          drumLantern(x+side*8.79,base+3.76,z+3.78,1.52);
        }
        vault(x,z,1.94,3.2,1.53,1.72,5.59,0x9c3024);
        box(trim,x,base+5.31,z,23.64,.39,7.08,umber);
        for(const [w,d,y,h] of [[12.61,4.43,5.6,1.74],[9.16,3.78,7.21,1.66],[5.58,3.01,8.43,1.69]]){
          if(y>6){
            templeBox(x,base+y-.8,z,(w-1.2)*2,1.51,(d-.76)*2,0xb13821);
            for(const s of [-1,1]){
              templeBox(x+s*(w-1.48)*.5,base+y-.49,z+d-.74,w-1.49,.77,.12,0xb69183,0,6);
              box(trim,x,base+y-.14,z+s*(d-.62),2*w-1.63,.21,.44,umber);
            }
          }
          gableRoof(x,base+y,z,w,d,h);
        }
        for(const s of [-1,1])for(const [dx,y] of [[9.45,6.54],[5.47,8.17]]){
          gableRoof(x+s*dx,base+y,z,2.75,2.4,1.31);
          templeBox(x+s*dx,base+y-.47,z,4.47,.93,3.46,0x9b311e);
        }
      }
      entrance(-143,-102);
      // Lake-facing 天王殿. Its roof runs through the stepped gables of
      // the two returns. The grey masonry front is offset from the red wall.
      const {x:gate,z,half,step,depth,steps}=lakeDoor,face=z-half;
      const landing=base+steps*step;
      shoreline.halls.push([gate,z,28,2*half,base+11.5]);
      for(let i=0;i<=steps;i++){
        const l=half+(steps-i)*depth;
        dressedStone(cube,gate,base+(i*step-.09)/2,z,lakeDoor.width,i*step+.09,2*l,0xcec8b8);
      }
      for(const s of [-1,1]){
        const x=gate+s*7.91;
        perimeter(x,z,12.29,2*half);
        templeBox(x,base+2.97,z,12.29,5.94,2*half,cinnabar);
        dressedStone(cube,x,base+.53,z,12.32,1.12,2*half+.07,0xcfc6b3);
        // The shoulders step down toward the two outside gables.
        rangeRoof(gate+s*11.92,z,base+5.94,2.48,half+.49,2.27,0,clay);
        templeBox(gate+s*8.03,base+6.25,z,3.82,.68,half*2,0xc84331);
        rangeRoof(gate+s*8.03,z,base+6.58,2.24,half+.55,2.64,0,clay);
        templeBox(gate+s*14.08,base+4.36,z,1.03,1.05,.19,0xb2846d,PI/2,2);
        const u=gate+s*3.3;
        dressedStone(cube,u,base+3.9,face,3.1,7.8,1.1,0xa89f8d);
        for(const a of [1.96,4.72]){
          const b=gate+s*a;
          dressedStone(cube,b,base+3.94,face-.51,.49,7.91,.63,0xbeb7a6);
          dressedStone(cube,b,base+1.04,face-.55,.76,2.1,.85,0x968e82);
          for(const h of [2.16,5.95,7.13])dressedStone(cube,b,base+h,face-.55,.68,.18,.91,0xcac2b1);
        }
        for(const h of [2.25,5.89,7.23]){
          dressedStone(cube,u,base+h,face-.58,2.84,.26,.38,0xcfc4ac);
          box(trim,u,base+h-.17,face-.63,2.64,.086,.26,0x665f51);
        }
        // Diamond panels stand proud of the side piers. Leave the
        // inscriptions and the opening independent of these small reliefs.
        for(const h of [3.01,4.03,5.05,6.58]){
          const pt=i=>[u+.82*cos(i*PI/2),base+h+.46*sin(i*PI/2),face-.57];
          for(let i=0;i<4;i++)bar(trim,pt(i),pt(i+1),.049,0x958772);
          put(plaster,lamp,u,base+h,face-.59,.38,.29,.13,0x8d806b);
        }
        // Carved round drum and sloping cheek of the stone flight.
        const a=gate+s*2.48;
        dressedStone(cube,a,landing-.23,face-1.08,.81,.57,2.42,0x989186,0,1,-.29);
        dressedStone(cube,a,landing+.24,face-1.32,1.05,.5,1.01,0xaca292);
        const drum=new T.CylinderGeometry(1,1,1,20);
        for(const [r,l,tint] of [[.68,.59,0xb7ac9b],[.59,.62,0xc7bdaf],[.53,.66,0x978e80],[.48,.69,0xb5ad9d]])
          dressedStone(drum,a,landing+1.08,face-1.32,r,l,r,tint,0,1,PI/2);
        drum.dispose();
        for(let j=0;j<8;j++){
          const phi=j*PI/4;
          put(plaster,lamp,a+.24*cos(phi),landing+1.08+.24*sin(phi),face-1.67,.17,.19,.089,0xcac4b4);
        }
        put(plaster,lamp,a,landing+1.08,face-1.69,.25,.25,.097,0x9b9184);
        obstacles.push({x:a,z:face-1.32,r:.61});
        const pole=gate+s*5.29;
        put(stones,cyl,pole,base+.63,face-1.7,.49,1.27,.49,0xe5d9c3,0,2);
        bar(wood,[pole,base,face-1.7],[pole,base+12.67,face-1.7],.084,0x63321b);
        for(const h of [8.89,11.58])box(trim,pole,base+h,face-1.7,.91,.16,.94,0x583626);
        put(glow,cyl,pole,base+12.72,face-1.7,.11,.28,.11,0xba9554);
        obstacles.push({x:pole,z:face-1.7,r:.5});
      }
      vault(gate,z,1.76,half,3.44,1.78,7.94,0x786956);
      vault(gate,face-.31,1.76,.32,3.44,1.78,5.6,0xa49782);
      dressedStone(cube,gate,base+6.69,face,3.58,2.52,1.3,0xbeb59f);
      for(let j=0;j<18;j++){
        const pt=a=>[gate+1.81*cos(a),base+3.44+1.82*sin(a),face-.72];
        bar(trim,pt(PI*j/18),pt(PI*(j+1)/18),.17,j%3?0xb9b1a0:0x978e7e);
      }
      for(const [y,w,h] of [[7.63,10.44,.37],[8.12,7.72,.66],[8.9,6.36,1.82],[10.84,6.97,.27]]){
        dressedStone(cube,gate,base+y+h/2,face,w,h,1.29,0xb6ab95);
        box(trim,gate,base+y+h+.04,face,w+.37,.15,1.59,0x514d42);
        box(trim,gate,base+y+h+.14,face,w+.54,.08,1.76,0x797668);
      }
      dressedStone(cube,gate,base+8.31,face-.75,1.36,3.92,.37,0x756954);
      box(plaster,gate,base+8.31,face-.96,1.08,3.66,.07,0xe7d8ba);
      templeBox(gate,base+6.79,z,13.64,1.83,6.04,clay);
      gableRoof(gate,base+7.24,z+.52,8.02,3.93,4.26);
      // Keep the balustrade on the water side, with a darker plinth
      // and a row of small stone finials defining the gallery edge.
      for(const x of [-127.7,-124.4,-121.1,-117.8,-114.5,-111.2,-107.9]){
        dressedStone(cube,x,base+.64,-83.94,.27,1.32,.27,0xc6beb1);
        put(plaster,lamp,x,base+1.37,-83.94,.32,.35,.32,0xccc4b4);
      }
      dressedStone(cube,-117.8,base+.88,-83.94,19.92,.3,.16,0xc9c0b1);
      dressedStone(cube,-117.8,base+1.16,-83.94,19.92,.11,.23,0xbeb29f);
      // Court incense pagoda leaves the central passage open.
      const bronze=0x433b2c;
      for(const [x,v,k] of [[-121.64,-132.21,1],[-118.81,-106.32,.87]]){
        dressedStone(cube,x,base+.15,v,1.89,.33,1.89,0xb4ab9a);
        for(const [a,b,h] of [[.48,.7,.32],[.9,.51,.77],[1.22,.83,.18],[1.58,.57,.68],[2.68,.27,1.57],[3.76,.09,.86]]){
          put(trim,cyl,x,base+a*k,v,b*k,h*k,b*k,bronze);
        }
        for(let j=0;j<3;j++){
          const r=k*(1-.19*j),y=base+(2+.66*j)*k;
          put(trim,cone,x,y,v,r,.35*k,r,0x534636);
          put(trim,cyl,x,y-.13,v,r*1.05,.057,r*1.05,0xb49a5b);
          for(const s of [-1,1])bar(trim,[x+s*r,y-.12,v],[x+s*r*1.15,y+.14,v],.063,bronze);
        }
        obstacles.push({x,z:v,r:.88*k});
      }
      // Glazed pots against the east wall, clear of the open apron.
      for(let j=0;j<11;j++){
        const x=-133.86,v=-142+j*3.56;
        put(trim,cone,x,base+.36,v,.43,.69,.43,0x704539);
        put(trim,cyl,x,base+.67,v,.46,.09,.46,0x9c6444);
        put(plaster,stone,x,base+1.07,v,1.08,1.12,1.12,j%2?0x496233:0x67703b);
        obstacles.push({x,z:v,r:.4});
      }
      for(const s of [-1,1]){
        drumLantern(-118.7+s*4.34,base+4.25,-126.78,1.76);
        drumLantern(-118.7+s*4.34,base+4.25,-113.62,1.76);
      }
      // Pale stone figure and lotus base on the east court. The burner
      // sits on the same axis; keep the route beside it open.
      {
        const x=-146.22,z=-132.7,tint=0xeae7d9;
        dressedStone(cube,x,base+.48,z,1.87,.98,1.87,0x928e84);
        for(const [h,r,thick] of [[1.03,1.13,.2],[1.39,.79,.59],[1.78,1.01,.24],[1.99,.77,.21]])
          put(plaster,ring,x,base+h,z,r,thick,r,tint);
        const robe=new T.LatheGeometry([[.73,0],[.59,.16],[.51,1.02],[.37,1.73],[.48,2.34],[.26,2.49]]
          .map(([r,h])=>new T.Vector2(r,h-1.21)),16);
        put(plaster,robe,x,base+3.21,z,1,1,.89,tint);
        robe.dispose();
        put(plaster,lamp,x,base+4.52,z,.79,1.09,.73,tint);
        put(plaster,lamp,x,base+5.21,z-.09,.57,.78,.65,0xfffbed);
        for(let k=0;k<12;k++){
          const a=k*PI/6;
          put(plaster,lamp,x+.86*sin(a),base+1.9,z+.86*cos(a),.45,.48,.25,tint,a,1,-.4);
          bar(plaster,[x+.69*sin(a),base+2.04,z+.56*cos(a)],[x+.34*sin(a),base+3.87,z+.3*cos(a)],.06,tint);
        }
        put(plaster,lamp,x,base+5.61,z,.41,.63,.52,tint);
        for(const side of [-1,1]){
          bar(plaster,[x+side*.29,base+4.76,z],[x+side*.48,base+3.64,z-.22],.23,tint);
          bar(plaster,[x+side*.42,base+3.69,z-.23],[x+side*.11,base+4.24,z-.59],.16,0xf9f4e8);
        }
        obstacles.push({x,z,r:1.16});
        for(const [h,r,t] of [[.26,.48,.51],[.69,.79,.58],[1.04,.88,.16],[1.46,.08,.79]])
          put(trim,cyl,x,base+h,z-3,r,t,r,0x705633);
        obstacles.push({x,z:z-3,r:.9});
      }
      lamp.dispose();
      // Tapered evergreens mark the corner of the square. Keep the
      // established western route between the stone curb and the library.
      for(const [x,v,h] of [[-129.05,-81.39,3.43],[-104.12,-74.95,2.83],[-154.41,-94.06,3.95]]){
        stain(x,v,1.21,1.34,.76);
        put(stones,cyl,x,base+.34,v,.65,.75,.65,0x938775);
        put(wood,cyl,x,base+.92,v,.11,1.07,.11,0x604028);
        for(let i=0;i<4;i++){
          const r=1.42-.26*i;
          put(plaster,stone,x,base+1.24+h*i*.22,v,r,h*.56,r,i%2?0x394e26:0x4a6434,i);
        }
        obstacles.push({x,z:v,r:.64});
      }
      // One alpha-tested atlas and one draw call, even from the side court.
      const words=canvas(1024,512),letters=[],indices=[],uv=[];
      function textRun(text,row,x,y,z,w,h,yaw,fg,bg,outline,vertical=false){
        const count=[...text].length;
        const col=row%2*512,line=Math.floor(row/2)*128;
        words.textAlign='center';words.textBaseline='middle';
        words.font='bold 102px "Kaiti SC","STKaiti","KaiTi","Songti SC",serif';
        words.fillStyle=bg;words.fillRect(col+2,line+2,508,124);
        for(const [i,ch] of [...text].entries()){
          const a=col+(i+.5)*512/count,b=line+68;
          words.strokeStyle=outline;words.lineWidth=7;words.lineJoin='round';
          words.strokeText(ch,a,b,468/count);words.fillStyle=fg;words.fillText(ch,a,b,468/count);
        }
        // Map individual glyphs onto spaced wall lettering and the vertical tablet.
        const parts=vertical||bg==='transparent'?count:1;
        const span=vertical?w:min(w/parts,h*1.3*(parts===1?count:1));
        const dx=cos(yaw)*span*.5,dz=-sin(yaw)*span*.5;
        for(let j=0;j<parts;j++){
          const k=letters.length/3,offset=(j+.5)/parts-.5;
          const a=x+(vertical?0:cos(yaw)*w*offset),b=z-(vertical?0:sin(yaw)*w*offset);
          const mid=base+y-(vertical?h*offset:0),r=h*.5/(vertical?parts:1);
          letters.push(a-dx,mid-r,b-dz,a+dx,mid-r,b+dz,a+dx,mid+r,b+dz,a-dx,mid+r,b-dz);
          indices.push(k,k+1,k+2,k,k+2,k+3);
          const u=col/1024+.002+j*.5/parts,v=1-line/512-.004,l=.5/parts-.004;
          uv.push(u,v-.242,u+l,v-.242,u+l,v,u,v);
        }
      }
      const gold='#ffe59a',dark='#412415',empty='transparent';
      textRun('岸是頭回',0,gate+9.36,3.33,face-.074,7.52,2,PI,dark,empty,gold);
      textRun('邊無海苦',1,gate-9.36,3.33,face-.074,7.52,2,PI,dark,empty,gold);
      textRun('南無阿彌陀佛',2,-132.99,1.91,-122.15,31.21,1.69,-PI/2,gold,empty,dark);
      textRun('中廟寺',3,-143,4.42,-98.55,3.53,1.28,0,gold,'#34261f','#9b6a29');
      textRun('巢湖勝境',4,-146.4,4.37,-98.39,2.91,.89,0,'#7e2213','#edbe52','#f7d368');
      textRun('鳳凰磯',7,-139.6,4.37,-98.39,2.91,.89,0,'#7e2213','#edbe52','#f7d368');
      textRun('巢湖中廟',5,gate,8.31,face-1.013,.97,3.57,PI,dark,empty,'#91764e',true);
      textRun('大雄寶殿',6,-118.7,5.29,-126.61,4.11,1.11,PI,gold,'#4d211b',dark);

      const letterShape=new T.BufferGeometry();
      letterShape.setAttribute('position',new T.Float32BufferAttribute(letters,3));
      letterShape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      letterShape.setIndex(indices);
      const inscription=new T.Mesh(letterShape,new T.MeshBasicMaterial({map:texture(words.canvas),alphaTest:.45}));
      inscription.name='凤凰矶 · 临湖题字';scene.add(inscription);
      for(const x of [-144,-115.05]){
        put(stones,cyl,x,base+.52,-149,.21,1.12,.21,0xf2ddc2);
        obstacles.push({x,z:-149,r:.21});
      }
      // Leave the waterfront route through the east court unobstructed.
      for(const [x,z] of [[-112,-131],[-151,-128.3],[-149,-111],[-135,-109],[-124,-108],[-112,-108]])
        shadeTree(x,z,5.23+random()*2.9);
      // Water-side trees grow out of the revetment below the parapet.
      for(const [z,h] of [[-146,6.4],[-140,7.1],[-128,4.6],[-120,6.8],[-115,6.3],[-101,3.7]]){
        const x=edge(z,2)+.61;
        bar(wood,[x,1.72,z],[x+1.92,.71*h,z+.54],.27,0x68523a,true);
        for(let i=0;i<4;i++){
          const u=x+2.15+1.02*cos(i*2.4),v=z+1.51*sin(i*2.4);
          put(crowns,leafcard,u,h*.72+.29*i,v,h*1.32,h*1.07,1,
            i%2?0x719355:0x648248,i*1.9+z,.87);
        }
      }
    }

    // Distant lakeside neighbourhoods soften the edge of the playable
    // forest. Just silhouettes and roof lines, no extra navigation cells.
    for(let j=0;j<150;j++){
      const x=random()*1530-790,z=640+random()*330;
      const y=relief(x,z),h=(j%7===0?31:7)+random()*21,w=15+random()*16;
      box(plaster,x,y+h/2-4,z,w,h+8,16,0xa0adb1);
      box(solids,x,y+h,z,w+.5,1.4,17,0x70797e);
      for(let k=5;k<h;k+=8)box(trim,x,y+h-k,z-8,w*.91,2,.28,0x657b86);
    }
    for(let j=0;j<410;j++){
      const x=(j%2?1:-1)*(370+random()*470),z=248+random()*188;
      const y=relief(x,z),h=11+random()*15;
      if(y>.2)put(crowns,leafcard,x,y+.18*h,z,h*1.35,h,1,0x729257,random()*.85);
    }
    // Small fishing craft lie at loose moorings east of both routes.
    // Use the existing mainland batches, without reflection passes.
    for(let j=0;j<18;j++){
      const x=68+(j%6)*32+13*sin(j*7),z=115-54*Math.floor(j/6)+18*sin(j*4);
      const yaw=.21+.33*sin(j*9),c=cos(yaw),s=sin(yaw);
      shoreline.boats.push([x,z,yaw-PI/2,1.24,true]);
      const hull=[0x524638,0x344c53,0x585147][j%3];
      const shade=[0x547772,0x456787,0x9d653b,0x6d7778][j%4];
      const part=(u,y,v,w,h,d,tint,turn=0)=>box(solids,x+u*c+v*s,y,z-u*s+v*c,w,h,d,tint,yaw+turn);
      part(0,.18,0,11.8,.56,2.65,hull);
      for(const side of [-1,1]){
        part(0,.56,1.28*side,11.8,.34,.14,hull);
        part(6.92,.44,side*.77,2.41,.6,.16,hull,.46*side);
        for(const end of [-1,1])part(-.95+end*2.63,1.18,side*1.14,.1,1.44,.1,0x433830);
      }
      part(6.48,.25,0,1.72,.44,1.26,hull);
      part(-.95,1.94,0,6.17,.24,2.79,shade);
      part(-3.4,1.12,0,.35,1.32,2.28,0xceb893);
      if(j%3===1)part(-4.75,1.59,0,.12,3.32,.12,0x4f453a);
    }
    // Small workboats anchor off the shipping lane, breaking up the horizon.
    for(const [x,z] of [[212,-120],[126,-313],[-282,-740],[142,-1370],[-73,-2060],[186,-2490],[-324,-2870]]){
      box(solids,x,.32,z,34,1.91,6.4,0x364b4d);
      box(trim,x,1.38,z,34,.4,6.44,0xaa5730);
      box(plaster,x+10,2.8,z,7,3.2,5.64,0xf2e6d0);
      box(trim,x+10,3.33,z,7.18,1,5.82,0x294655);
      box(trim,x+10,4.53,z,7.4,.38,6,0x116673);
    }
    // Preserve index order and share the existing vertex buffers. Neighbouring
    // visible ranges can still be submitted in a single draw.
    function patch(mesh,split=false,ridgeTest=true,landGap=45000){
      const g=mesh.geometry;
      g.computeBoundingBox();
      if(!split){patches.push({mesh,ridgeTest});return}
      const ids=g.index.array,positions=g.attributes.position,point=new V(),runs=[];
      for(let i=0;i<ids.length;){
        const start=i,box=new T.Box3();
        // Inspect blocks of 96 triangles and stop at a neighbourhood boundary.
        do{
          for(const end=min(i+288,ids.length);i<end;i++)box.expandByPoint(point.fromBufferAttribute(positions,ids[i]));
        }while(i<ids.length&&box.max.x-box.min.x<80&&box.max.z-box.min.z<80);
        runs.push({start,count:i-start,box});
      }
      patches.push({mesh,ridgeTest,runs,landGap,materials:[mesh.material],groups:[],original:g.groups});
    }
    const details=[],streetDetails=[];
    let fishingGear;
    for(const b of batches){
      if(!b.i.length)continue;
      const foliage=b.map===leaf||(b.source||b).cutout;
      const material=foliage?
        new T.MeshBasicMaterial({vertexColors:true,map:b.map,alphaTest:.402,side:T.DoubleSide}):
        new T.MeshLambertMaterial({vertexColors:true,map:b.map||null,emissive:b.light,
          side:(b.source||b)===grass||(b.source||b)===solids||(b.source||b)===slates?T.DoubleSide:T.FrontSide});
      // The bough atlas is used by unlit cutouts. Keep boats, signage and
      // the other cutout materials out of the foliage colour adjustment.
      material.onBeforeCompile=lakeAir;
      if(b.flex)material.onBeforeCompile=shader=>{
        gladeStems(shader,scene);
        lakeAir(shader);
      };
      if(b.map===leaf)material.onBeforeCompile=shader=>{
        gladeBranches(shader,scene,'merged');
        lakeAir(shader);
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          vec4 branch=texture2D(map,vMapUv);
          float glow=smoothstep(.025,.24,branch.g+.09*(vMapUv.y-.5));
          branch.rgb=branch.rgb*mix(vec3(.532,1.21,1.97),vec3(1.37,1.59,1.21),glow)
            +mix(vec3(.004,.025,.063),vec3(.04,.039,.012),glow);
          diffuseColor*=branch;`);
      };
      if(b===paving){
        material.onBeforeCompile=shader=>{
          lakeAir(shader);
          shader.uniforms.treeShade={value:shadeMap};
          shader.fragmentShader='uniform sampler2D treeShade;\n'+shader.fragmentShader
            .replace('#include <map_fragment>',`#include <map_fragment>
              vec2 groundUv=(vMapUv*15.+vec2(512.,416.))/vec2(512.,1024.);
              diffuseColor.rgb*=.18+.82*texture2D(treeShade,groundUv).r;
            `);
        };
      }
      const mesh=install(geometry(b),material,b.cast,b.block);
      if(b.source){
        mesh.geometry.translate(0,0,-gap);
        isletMeshes.push(mesh);
      }
      if(b.source===towerMasonry)mesh.name='文峰塔 · 七层八面';
      if((b.source||b)===heritage)mesh.name=b.source?'圣妃庙 · 红墙':'中庙 · 红墙';
      if(b.source===doorSigns)mesh.name='南船塘 · 搪瓷门牌和春联';
      if(b.source===shopSigns)mesh.name='姥山岛渔村 · 双面店招';
      if(b.source===tackle)fishingGear=mesh;
      // Low shoreline stones can still contribute silhouettes from the
      // far end of the crossing. Clip those by the lens frustum only.
      // The eastern pavilion shares its wood and plaster with distant
      // villages. A view of its posts need not submit every house. Keep
      // the dense trim runs separate across longer out-of-view intervals.
      const split=b.i.length>=27000||b.source===timber||b.source===plaster;
      patch(mesh,split,(b.source||b)!==stones,b.source===trim?22500:45000);
      // Three has copied these arrays into typed attributes. Live scene
      // callbacks can retain the batch records for the whole visit.
      b.p=b.n=b.c=b.u=b.i=null;
      if([joinery,goods,storefront,lettering].includes(b))streetDetails.push(mesh);
      if([grass,trim,shrubs,stems,copse,glow].includes(b.source||b))
        details.push([mesh,b.source?islandZ:141]);
    }
    // Filter static batches on the island and through the long lens on
    // both the boat and the mainland pier. Keep walking on the pier cheap.
    // Keep full buffers for focus rays, shadow updates and other cameras.
    const frustum=new T.Frustum(),projection=new T.Matrix4(),view=new T.Matrix4();
    const eye=new V(),rotation=new T.Quaternion(),hidden=[],grouped=[];
    let sailing=false,cached=false;
    // Project an entire box onto each nearer ridge, including the camera
    // movement allowed before refreshing. Never discard a skyline crossing.
    function behindRidge({min:lo,max:hi}){
      if(hi.z>=ridges[0].z||eye.z< -3200||eye.y<1||eye.x< -520||eye.x>800)return false;
      for(const ridge of ridges){
        if(hi.z>=ridge.z)break;
        const near=(eye.z+2-ridge.z)/(eye.z+2-hi.z),far=(eye.z-2-ridge.z)/(eye.z-2-lo.z);
        const x0=eye.x+(lo.x-eye.x)*(lo.x<eye.x?near:far)-2;
        const x1=eye.x+(hi.x-eye.x)*(hi.x>eye.x?near:far)+2;
        const top=eye.y+max(0,hi.y-eye.y)*near+1.5;
        if(x0< -560||x1>=840)continue;
        const end=Math.floor((x1+560)/20);
        let i=Math.floor((x0+560)/20);
        while(i<=end&&ridge.low[i]>top)i++;
        if(i>end)return true;
      }
      return false;
    }
    function outside(box,ridgeTest){
      // Reuse the frustum over a 2 m step or .004 radians of pan. Bound
      // the resulting shift using the farthest corner of this particular
      // box. A constant 26 m skirt drew whole streets behind the camera.
      const {min:a,max:b}=box;
      const dx=max(eye.x-a.x,b.x-eye.x),dy=max(eye.y-a.y,b.y-eye.y),dz=max(eye.z-a.z,b.z-eye.z);
      // Include the half metre of wind travel of bent grass at the edge.
      const margin=2.51+.004*sqrt(dx*dx+dy*dy+dz*dz);
      for(const plane of frustum.planes){
        const {x,y,z}=plane.normal;
        if(x*(x>0?b.x:a.x)+y*(y>0?b.y:a.y)+z*(z>0?b.z:a.z)+plane.constant< -margin)return true;
      }
      return sailing&&ridgeTest&&behindRidge(box);
    }
    function refresh(camera){
      projection.copy(camera.projectionMatrix);
      eye.copy(camera.position);rotation.copy(camera.quaternion);
      frustum.setFromProjectionMatrix(view.multiplyMatrices(projection,camera.matrixWorldInverse));
      // Wide views from the island intersect many small runs. Coalesce
      // them aggressively there, keeping finer runs for shots across the lake.
      const across=sailing||eye.z> -3200;
      for(const patch of patches){
        const {mesh,runs,groups,ridgeTest}=patch;
        patch.skip=outside(mesh.geometry.boundingBox,ridgeTest);
        if(patch.skip||!runs)continue;
        const splitGap=across?2700:patch.landGap;
        let last=null;
        groups.length=0;
        for(const {start,count,box} of runs){
          if(outside(box,ridgeTest))continue;
          if(last&&start-last.start-last.count<splitGap)last.count=start+count-last.start;
          else{
            last={start,count,materialIndex:0};groups.push(last);
          }
        }
        patch.skip=!last;
      }
      cached=true;
    }
    scene.onBeforeRender=(renderer,scene,camera)=>{
      if((camera.zoom<3.5&&(sailing||camera.position.z> -3200))||renderer.shadowMap.needsUpdate||renderer.shadowMap.autoUpdate)return;
      if(!cached||!projection.equals(camera.projectionMatrix)||eye.distanceToSquared(camera.position)>4||
          abs(eye.y-camera.position.y)>.4||rotation.angleTo(camera.quaternion)>.004)refresh(camera);
      for(const patch of patches){
        const {mesh,skip,groups}=patch;
        if(!mesh.visible)continue;
        if(skip){mesh.visible=false;hidden.push(mesh)}
        else if(groups){
          mesh.geometry.groups=groups;mesh.material=patch.materials;
          grouped.push(patch);
        }
      }
    };
    scene.onAfterRender=()=>{
      for(const mesh of hidden)mesh.visible=true;
      hidden.length=0;
      for(const {mesh,original,materials} of grouped){
        mesh.material=materials[0];mesh.geometry.groups=original;
      }
      grouped.length=0;
    };
    for(const g of [cube,decorated,cone,cyl,tube,leafcard,stone,boulder,oct,ring,blade,bud,smallTrunk])g.dispose();
    if(typeof World!=='undefined'&&World.preload)setTimeout(()=>World.preload([0,6]).catch(()=>{}),0);
    const occupiedGround=footprints([...obstacles,...railFeet]);
    function openGround(x,z,r){
      if(!surfaceWalk(x,z))return false;
      // At the concave shore/jetty join a diagonal can just graze the water.
      // Reserve the outside corner of the wider route-planning footprint
      // so normal axis-by-axis movement can follow the turn onto the boards.
      const pierZ=z+gap;
      if(r>.24&&abs(x)<8&&pierZ>9&&pierZ<32&&
          !walkable(x+(x<0?-r:r),pierZ+r))return false;
      return !occupiedGround(x,z,r);
    }

    // Match the same two local frames and exclusions as the tree pass.
    // Do not retain the construction-time footprint index just for grass.
    const meadowAt=surface((x,z)=>plantingSite(x,z,1.23),false,()=>false);
    return {terrainAt,meadowAt,obstacles,occluders,lakeLife,openGround,shoreline,setSplats:()=>0,
      tick(t,camera,reduce,aboard=false){
        if(sailing!==aboard)cached=false;
        sailing=aboard;
        const z=camera.position.z,zoom=camera.zoom||1;
        const distantIsland=z-islandZ>1680&&zoom<3.5;
        const distantMainland=141-z>1680&&zoom<3.5;
        for(const m of isletMeshes)m.visible=!distantIsland;
        for(const m of inlandMeshes)m.visible=!distantMainland;
        if(fishingGear)fishingGear.visible=!distantIsland&&
          (hypot(camera.position.x+244,z+gap+94)<190+zoom*145||
           hypot(camera.position.x+268,z+gap+661)<82+zoom*75);
        farIsland.visible=farTower.visible=distantIsland;
        farMainland.visible=distantMainland;
        for(const [mesh,bank] of details)mesh.visible=zoom>=3.5||abs(z-bank)<1380;
        for(const m of streetDetails)m.visible=abs(z-50)<370+zoom*120;
        lakeLife.update(reduce?0:t,camera);
      },
      dispose(){for(const t of maps)t.dispose()}};
  }
  return {create,driveLane,shoreRoutes,sunDirection,towerX,promenadeX,courtView:[courtView[0],worldZ(courtView[1])],moon,rests,lanes:[...lanes,boatWalk,beachLane,southLane,quay,northLane,...restPaths],moles,southArm,strandHomes,carParks,ringRoad,pools,shore,capeOutline,hotel:{...hotel,z:worldZ(hotel.z),yaw:hotelYaw},gap,islandZ,worldZ,coast,resources,
    bed:surface(bed,-5,paved,()=>-5),floor:surface(floor,-5,paved,pierY),board:surface(board,false,()=>false,()=>true),walkable:surfaceWalk,
    path:surface(path,Infinity,()=>0),radius:(x,z)=>radius(x,z+gap),
    islandPoint:(a,d)=>{const [x,z]=islandPoint(a,d);return [x,z-gap]},
    spots:(...args)=>coordinates.get(spots(...args)),perches:()=>coordinates.get(all),
    waterAt:surface(waterAt,0,()=>0),
    tiger:{...tiger,z:worldZ(tiger.z)},
    pond:{...pond,z:worldZ(pond.z),water:pondWater},pondD:(x,z)=>pondD(x,z+gap)};
})();
