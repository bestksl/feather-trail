// Playable compression of the Pi River headworks. North (-Z) is downstream.
// The white headworks straddle the narrower right-bank channel. The low
// overflow crest spans the broad river. Retain the southern scenic loop.
// All spot heights are the surface under the feet, in game metres.
const Heng=(()=>{
  const {sin,cos,abs,min,max,hypot,PI,exp}=Math,T=THREE;
  const station=(name,x,z,yaw,pitch,day,dx,dy)=>({name,x,z,yaw,pitch,day,offset:[dx,dy]});
  // © OpenStreetMap contributors · ODbL. Reproject with scripts/heng-osm.mjs.
  const survey={
    weir:[[-497,20],[5,20]],
    riverBridge:[[-625,-979],[-42,-1000]],
    levee:[[-42,-1000],[-16,-924],[24,-797],[44,-763],[73,-733],[122,-713],[175,-698],[192,-692],[207,-683]],
    canalBridge:[[207,-683],[216,-678],[312,-621]],
    towpath:[[60,-112],[133,-477],[207,-683]],
    east:[[312,-621],[291,-576],[244,-413],[227,-335],[222,-300],[236,-236],[263,-166],[260,15],[252,136],[197,249]],
    downstream:[[5,-125],[24,-228],[45,-674],[-32,-723],[-87,-1073]],
    channel:[[10,-70],[-51,-274],[-16,-593],[-167,-1125]],
    canal:[[120,-74],[128,-139],[172,-289],[237,-526],[266,-623],[332,-739]]
  };
  // Local game elevations. The weir crest is 7.75 m above the tailwater.
  // Keep both title boards in the frame of the long, angled gallery.
  const intakeYaw=-Math.atan2(3.5,30);
  const intakeBoards=[
    {side:-1,text:'横排头水利枢纽',w:9.45,h:.91,font:88},
    {side:1,text:'进水闸',w:3.24,h:.76,font:192}
  ];
  // The intake feeds a separate, higher canal with a west service lane and a branching east road.
  const lowerWater=-.27,upperWater=5.73,canalWater=5.744,feedWater=4.24;
  const crest=lowerWater+7.75,crossZ=survey.canalBridge[0][1],eastZ=survey.east[0][1],entryZ=crossZ+9,archZ=entryZ+16;
  // The river-side road curves behind a wooded bank before meeting
  // the intake. Share its cross sections with the canal, curbs and rails.
  function xAt(line,z){
    for(let i=1;i<line.length;i++){
      const [a,u]=line[i-1],[b,v]=line[i];
      if(z<=v)return a+(b-a)*max(0,(z-u)/(v-u));
    }
    return line[line.length-1][0];
  }
  const tow=survey.towpath.slice().reverse(),shore=survey.downstream.slice().reverse(),channel=survey.channel.slice().reverse();
  const north=[[-1110,429],[-800,310],[-739,survey.canal.at(-1)[0]-53],[-707,226]];
  const bend=[...north,...[crossZ,-665,-643,eastZ,-576,-526,-477,-413,-335,-300,-235]
    .map(z=>[z,xAt(tow,z)]),[-194,84],[-160,89],[-128,89],[-116,86],[-107,81],
    [-100,74],[-95,68],[-88,61],[-83,57],[-78,55],[-75,54.77],[-73,54.77],[-70,54.99],[-67,55.64],[-64,56.72],
    [-60,58.62],[-54,61.94],[-50,63.55],[-47,64.43],[-44,64.98],[-41,65.12],
    [-38,64.92],[-35,64.29],[-32,63.28],[-29,62],[-22,58.5],[-14,54],
    [-9,51.45],[-4,49.4],[0,48],[4,47.4],[8,47.1],[12,47],[16,47]];
  // Precompute the road at the terrain grid spacing. Water, vegetation
  // and walking queries interpolate directly, including sub-metre steps.
  const roadStart=bend[0][0],roadX=new Float64Array(bend[bend.length-1][0]-roadStart+1);
  for(let i=1;i<bend.length;i++){
    const [start,a]=bend[i-1],[end,b]=bend[i];
    for(let z=start;z<=end;z++)roadX[z-roadStart]=a+(b-a)*(z-start)/(end-start);
  }
  function spine(z){
    const t=min(roadX.length-1,max(0,z-roadStart)),i=Math.floor(t);
    return roadX[i]+(roadX[Math.ceil(t)]-roadX[i])*(t-i);
  }
  // Locate a rider on the connecting road (including a mid-bridge stop).
  // Endpoints outside it belong to the village or the canal approach.
  function linkIndex(p){
    for(let i=1;i<link.length;i++){
      const [x,z]=link[i-1],[u,v]=link[i],dx=u-x,dz=v-z;
      const t=max(0,min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz)));
      if(hypot(p.x-x-dx*t,p.z-z-dz*t)<4)return i-1+t;
    }
    return p.x< -350?link.length:-1;
  }
  // Keep automatic rides through the gate on the same curves as the
  // walkable road. Each stop is still checked by the normal route planner.
  function approachRoute(from,to,car=false){
    const i=linkIndex(from),j=linkIndex(to);
    if(i!==j){
      const back=i>j,start=back?to:from;
      const via=link.filter((p,k)=>k>min(i,j)&&k<max(i,j)).map(([x,z])=>({x,z}));
      if(min(i,j)<0&&start.z>entryZ+5&&start.x<outlet(start.z))
        via.unshift(...approachRoute(start,approach),approach);
      return back?via.reverse():via;
    }
    const reverse=from.z>to.z,a=reverse?to:from,b=reverse?from:to;
    if(a.z> -10||abs(a.x-spine(a.z))>6||b.x< -350)return [];
    const onRoad=abs(b.x-spine(b.z))<6;
    // Take the graded access road instead of cutting down the bank.
    const apron=car&&!onRoad&&b.z<=-104&&b.x<72&&a.z< -96;
    const exit=apron?-94:!onRoad&&b.z< -68?-83:min(b.z,16);
    const turns=bend.filter(([z])=>z>a.z+1&&z<exit-1).map(([z,x])=>({x,z}));
    if(apron)turns.push(...apronLink.slice(1).map(([x,z])=>({x,z})),{x:58,z:-112});
    return reverse?turns.reverse():turns;
  }
  // Start on the west sidewalk with the gate opening centred in view.
  const entryX=spine(entryZ)-2.81;
  const approach=station('景区入口',entryX,entryZ,Math.atan2(spine(archZ)-entryX,entryZ-archZ),-.045,
    '身后是跨渠桥。穿过西岸大门，沿林荫道向南，看到白色闸楼后向右走到分流岛。',81,-12);
  const plan={title:'横排头',cz:0,spawn:approach,note:'从北侧跨渠桥南的西岸大门出发，沿着总干渠向南走约 730 米，到右侧小广场看溢流坝，闸楼另一端的广场通往清源楼。南边是丰源湖，北边是淠河。湖水越过低坝，沿沙洲两侧分汊北流。去西岸人家，沿北侧堤路骑到淠河桥过河。东岸进水闸把水引入淠河总干渠，沿渠走过思源桥、清渠桥、湖东桥，可登九公寨翠微亭俯瞰大坝。地图数据 © OpenStreetMap contributors · ODbL。',stations:[
    station('听瀑滩',37,-15,-2.23,-.21,'朝西南看分流岛内侧的小坝，浅水里有小白鹭追鱼。靠近后打开地图选站，点「小坝放水」。',72,6),
    station('横排头大坝',7.2,17.6,-1.27,-.21,'从分流岛西端看湖水漫过 500 米长的低坝。抬头找黑鸢和鹗，去西岸人家请沿北侧堤路骑到淠河桥。',-80,-23),
    station('分流闸',28,20,1.57,.155,'闸楼西侧沿闸桥向西走约 14 米，向南沿石坡步道可上分流堤凉亭。向北看内侧小坝放水。',64,10),
    station('丰源湖',-118,124,-1.36,-.03,'从湖畔的亭子向北看，水鸭会游过近岸，对岸是九公寨。',-64,14),
    station('西岸人家',-509,-21,2.86,.035,'沿着白墙黛瓦的小巷散步，听树麻雀的叫声。',-72,-11),
    station('白鹭洲',36,-177,-1.46,-.08,'在东岸朝西看浅滩，留意白鹭、苍鹭和鸬鹚。',-70,-14),
    station('芦苇浅湾',21,-280,-1.68,-.07,'在芦苇旁向西南望，沿着沙洲边缘找觅食的白鹡鸰。',-68,-16),
    station('东岸村口',51,-44,-2.76,.08,'顺着楼前的树影找鹊鸲，留意空地上跳着觅食的树麻雀。',60,8),
    station('丰源湖栈桥',-12,86.5,PI,-.07,'沿木栈桥走进湖心，看鱼群、睡莲和俯冲叼鱼的普通翠鸟。',8,48),
    station('丰源湖南堤',-12,135.3,0,-.05,'在观湖亭前回望湖心，小白鹭常在浅水里低头啄鱼。',-104,-12),
    station('千米长堤',38,-104,-PI/2,.02,'站在长堤上看加宽的河面，等苍鹭、鸬鹚在对岸落脚。',-16,48),
    station('淠河西滩',-481,-190,1.36,-.065,'从北侧淠河桥到西岸，沿岸向南。看水流绕过长滩，留意浅水里的鹭鸟。',68,-16),
    station('淠史杭展览馆',58,-111.5,0,.06,'在展览馆前回望千米长堤，了解淠史杭工程的故事。',4,-26),
    station('总干渠进水闸',55,33.5,.1,.14,'从上游看进水闸的另一面。过桥去东岸，沿渠向北就能走到闸楼下。',-86,22),
    station('思源桥',59.5,50,-.42,.02,'走到思源桥上，回望进水闸与溢流坝，再看渠水从桥下流向九公寨脚下。',72,18),
    station('九公寨',96,47.5,-1.28,-.06,'登上九公寨的翠微亭，俯瞰淠河、进水闸与丰源湖，再找林间的山雀和猛禽。',46,-22),
    station('东侧牌坊',132,20,-PI/2,.065,'从东边的林荫道走进广场，左转沿渠走到清渠桥就能看见清源楼。直走，穿过白色闸楼就到分流岛。',-72,-18),
    approach,
    station('分流堤凉亭',14,37,-.16,-.06,'从闸桥南面的石坡步道上亭，隔水眺望丰源湖和闸楼。',-62,43)
  ]};
  // The canal towpath runs south from the north canal bridge. The main river
  // crosses both map edges, with scenery continuing beyond the riding area.
  const bounds={x0:-675,x1:400,z0:-1060,z1:276};
  const blend=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
  // The east bank narrows around the museum and the levee.
  const oldBank0=z=>z<7?19.7+sin(z*.16)*1.2+cos(z*.27)*.62:z<=22?21:21+min(10,(z-22)*.42)+2*sin((z-22)*.19);
  const bayF=z=>z<-66?8*exp(-(((z+118)/18)**2)):0;
  const wideBank=z=>z<7?33.5+sin(z*.13)*2+cos(z*.22)*.9:z<=22?34.5:34.5+6.5*blend((z-22)/30)+1.8*sin((z-22)*.19);
  function bank(z){
    // The raised toes on both sides of the downstream channel meet the
    // natural bank at either end. Terrain, paths, wildlife and feet use it.
    if(z>=0&&z<8)return 34.4+5.6*blend(z/8);
    if(z>=8&&z<31)return max(33.8,wideBank(z))+5.5*blend((31-z)/8);
    if(z>=-68)return z>=-30&&z<=0?max(wideBank(z),33.8):wideBank(z);
    if(z< -300){
      const t=blend((-300-z)/200);
      return (14+2*sin((z+180)/62))*(1-t)+t*xAt(shore,z);
    }
    if(z< -180)return 31-17*blend((-180-z)/105)+2*sin((z+180)/62);
    const narrow=(oldBank0(z)+bayF(z))*1.12;
    if(z>=-94)return narrow+(wideBank(z)-narrow)*blend((z+94)/26);
    return narrow*(1+.42*blend((-146-z)/22));
  }
  // Hold the intake, entry and northern footbridge fixed. Only move the
  // opposite shore, blending back to the existing bay and lake mouth.
  // Keep the river crossings and the mouth of the lake fixed. Widen
  // only the west bank, leaving a 500 m active face beside the 16 m sluice.
  const westBank=z=>bank(z)+455*blend((z+67)/62)*blend((67-z)/42);
  // The west side of the reservoir opens behind the spillway. Cache
  // its irregular edge once for the chart, heightfield and riding grid.
  const reservoir=new Float64Array(496);
  for(let i=80;i<=495;i++){
    const broad=blend((i-80)/108)*blend((495-i)/93);
    reservoir[i]=westEdge(-i,true)+broad*(73+6*sin(i*.05)+3*cos(i*.12));
  }
  const rim=x=>{
    const i=min(494,max(80,Math.floor(-x)));
    return reservoir[i]+(reservoir[i+1]-reservoir[i])*(-x-i);
  };
  const backwater=(x,z)=>x<=-80&&x>=-495&&z>=25;
  // Downstream the broad reach joins the eastern channel at its centre.
  // The exposed sediment below is wildlife habitat, never a dry shortcut.
  const riverLeft=z=>z<0?-355-88*blend((-z-24)/80)+24*sin((z+25)/83)-143*blend((-z-600)/355)
    :-457+39*sin((z-25)/104);
  const riverRight=z=>z< -300?bank(z):z<0?0:-134+15*sin(z/64)+40*blend((z-140)/190);
  const reachD=(x,z)=>z>=-5&&z<25?Infinity:max(riverLeft(z)-x,x-riverRight(z));
  const bankRadius=(s,z)=>z< -300?-1:s<0?westBank(z):bank(z);
  const spanTo=east=>({x:(east-westBank(20))/2,width:east+westBank(20)});
  const spill=spanTo(bank(20)),mainFace=spanTo(5),tower={x:87,z:76,y:6.65,height:30,tiers:7};
  // Downstream the canal runs beside the river beyond the intake. Leave
  // a continuous public path on both banks, curving around the village.
  // South of the entrance bridge the canal bends around the museum.
  // Share a piecewise linear cross-section with the rendered sidewalls.
  // Both road centrelines fix the section. Blend the surveyed banks into
  // the more detailed intake model south of the last reliable canal bend.
  function halfAt(z){
    if(z<=-235){
      const east=z<eastZ?survey.east[0][0]+(eastZ-z)*.56:xAt(survey.east,z);
      const width=(east-spine(z)-11)/2;
      return width+(31.65-width)*blend((z+300)/106);
    }
    return 17.65-9.15*blend((z+50)/62)+14*blend((-z-98)/90);
  }
  const widths=new Float64Array(roadX.length);
  for(let i=1;i<bend.length;i++){
    const a=bend[i-1][0],b=bend[i][0],u=halfAt(a),v=halfAt(b);
    for(let z=a;z<=b;z++)widths[z-roadStart]=u+(v-u)*(z-a)/(b-a);
  }
  function half(z){
    const t=min(widths.length-1,max(0,z-roadStart)),i=Math.floor(t);
    return widths[i]+(widths[Math.ceil(t)]-widths[i])*(t-i);
  }
  const outlet=z=>spine(z)+half(z)+5.5;
  const canalEdge=(x,z)=>abs(x-outlet(z))-half(z);
  const edgePath=(s,z)=>outlet(z)+s*(half(z)+3.2);
  // V-shaped concrete banks leave a dry maintenance ledge part way down.
  // The waterline is inset from the railing, not at the edge of the road.
  const shelf=feedWater+1.25,run=3.65,court=5.72;
  const village=[[44.6,-53,2],[44.6,-43,3],[44.6,-33,2]];
  const numberPlate={x:2.814,y:1.795,z:-.984,w:.402,h:.278,depth:.036};
  const waterEdge=(x,z)=>canalEdge(x,z)+(z>=roadStart&&z<=16?run:0);
  function slopeY(d){
    if(d<1.55)return crest-(crest-shelf)*d/1.55;
    if(d<2.7)return shelf;
    return shelf-(shelf-feedWater)*(d-2.7)/(run-2.7);
  }
  function segment([x,z],[u,v]){
    const len=hypot(u-x,v-z);
    return {x,z,len,c:(u-x)/len,s:(v-z)/len,lo:min(z,v)-4,hi:max(z,v)+4};
  }
  const bridges=[survey.canalBridge,survey.riverBridge].map(line=>segment(line[0],line.at(-1)));
  function crossing(x,z,rail=false){
    if(z>eastZ+4)return false;
    for(const b of bridges){
      if(z<b.lo||z>b.hi)continue;
      const t=(x-b.x)*b.c+(z-b.z)*b.s,d=abs((z-b.z)*b.c-(x-b.x)*b.s);
      if(rail?t>7&&t<b.len-7&&abs(d-3.14)<.3:t>=0&&t<=b.len&&d<=3.25)return true;
    }
    return false;
  }
  const gateRise=(x,z)=>(crest-6)*max(0,1-max(0,(x-79)/7,(-82-x)/8))*blend((36.5-z)/5);
  const canalC=z=>z<=26?42:z>=36?(z>100?60+18*blend((z-100)/50):60):42+18*blend((z-26)/10);
  const canalW=z=>z>=34?5.8:5.8+7.5*blend((34-z)/9);
  // Wide river mouth between the upstream pool and 丰源湖 (z 68..82).
  const mouthW=z=>bank(68)*(1-blend((z-68)/13))+11*blend((z-68)/13);
  const mouthC=z=>-12*blend((z-68)/13);
  // 丰源湖: a closed basin south of the old reach, fed by that wide mouth.
  const lake={x:-12,z:108,rx:44,rz:28};
  // Keep the mouth and bridge straight. The east bay has two
  // headlands, the west bank follows the existing fishing shallows.
  lake.edge=a=>1-blend((sin(a)+.9)*4)*(Math.max(0,cos(a))**2*(.12+.095*sin(5*a))+.067*sin(2*a)**2);
  lake.point=(a,k=1)=>[lake.x+cos(a)*lake.rx*k*lake.edge(a),lake.z+sin(a)*lake.rz*k*lake.edge(a)];
  const lakeD=(x,z)=>{
    const u=(x-lake.x)/lake.rx,v=(z-lake.z)/lake.rz,d=hypot(u,v);
    return d>1.5?d:d/lake.edge(Math.atan2(v,u));
  };
  // ── 九公寨: a small forested knoll east of the 总干渠, with a flat summit.
  const HILL={x:97,z:47,rx:26,rz:22,h:8.6};
  const hillH=(x,z)=>{const d=hypot((x-HILL.x)/HILL.rx,(z-HILL.z)/HILL.rz);return d>=1?0:HILL.h*blend(min(1,(1-d)*1.6))};
  // ── Decks: analytic heights shared by floor(), walkable(), chart and scene.
  const PIER_Y=6.45,BRIDGE_Y=6.45,GATE_Y=6.6;
  const railZ=3.8;
  const faceWest=mainFace.x-mainFace.width/2,faceEast=faceWest+mainFace.width;
  // Keep perch generation and the two split handrails on the same extents.
  // The gaps lead onto the towpath and the footbridge to the pavilion.
  const damRails=[[faceEast,12.78,20+railZ],[15.22,70.4,20+railZ],
    [faceEast,40.8,20-railZ],[51.6,70.4,20-railZ]];
  const railHeight=1.08;
  const overfall=(x,z)=>x>faceWest&&x<faceEast&&z>=9&&z<=19.5;
  // Always overtopped. The pool rolls over a rounded lip and the sheet
  // runs down to the apron, separate from the small controllable sluice.
  const weirY=z=>{
    const u=max(0,min(1,(19.5-z)/10.5));
    return upperWater-(upperWater-lowerWater)*u*u*(2-u);
  };
  const damAt=(x,z)=>abs(z-20)<=3.94&&x>=faceWest-2&&x<=73.4&&(x<=faceWest||x>=faceEast);
  const gateAt=(x,z)=>z>=32.55&&z<=34.45&&x>=44.8&&x<=66.2;
  const cuiBridgeAt=(x,z)=>z>=48.8&&z<=51.2&&x>=49&&x<=70.5;
  const qingBridgeAt=(x,z)=>z>=70.8&&z<=73.2&&x>=48.5&&x<=70.8;
  const huBridgeAt=(x,z)=>z>=102.8&&z<=105.2&&x>=48.5&&x<=70.8;
  const pierAt=(x,z)=>abs(x+12)<=1.24&&z>=82.4&&z<=94.2;
  const inletBridgeAt=(x,z)=>x>=-27.5&&x<=3.5&&abs(z-81.2)<=1.35;
  const pavilionAt=(x,z)=>z>=23.85&&z<=40&&abs(x-14)<=(z<34?1.28:2.52);
  const pavilionY=z=>crest+min(1,max(0,(z-24)/10))*1.8;
  const deckAt=(x,z)=>pavilionAt(x,z)||damAt(x,z)||crossing(x,z)||gateAt(x,z)||cuiBridgeAt(x,z)||qingBridgeAt(x,z)||huBridgeAt(x,z)||pierAt(x,z)||inletBridgeAt(x,z);
  const woodAt=(x,z)=>inletBridgeAt(x,z)||pierAt(x,z)||cuiBridgeAt(x,z)||qingBridgeAt(x,z)||huBridgeAt(x,z);
  const toeRise=(x,z)=>1.05*blend((z+32)/10)*blend((18-z)/15)*blend((x<0?westBank(z)+7+x:41-x)/3);
  // Blend into the deck from dry land without raising the water bed.
  function abutment(x,z,y,x0,x1,zc,width,top){
    const dx=max(0,x0-x,x-x1),dz=max(0,abs(z-zc)-width);
    return y+(top-y)*blend(1-hypot(dx,dz)/2.6);
  }
  // Leave the flat bench under the surveyed road. Further inland the
  // wooded eastern slope and the low southern shoulder screen the horizon.
  function upland(x,z){
    if(x< -715)return 22*blend((-715-x)/160)*(1+.23*sin(z*.034));
    const south=z>294&&(x>104||x< -496)?blend((z-294)/175)*(20+9*sin(x*.025)+4*cos(z*.05)):0;
    if(x<145)return south;
    const toe=288+blend((-z-160)/315)*max(32,outlet(z)+half(z)-260);
    const rise=blend((x-toe)/184);
    // Keep the foreground profile smooth between terrain samples. The
    // distant ridgeline can carry the shorter, more irregular undulations.
    const rim=blend((x-418)/110)*(8*sin(z*.036)+6*cos(z*.053-x*.025));
    return south+rise*(41+7*sin(z*.012+x*.009)+4*cos(z*.016-x*.012)+rim);
  }
  // The exhibition square lies between the two high banks. Keep the
  // terrain under its paving separate from the height of the actual steps.
  const forecourt={x:58,half:13.7,front:-110,landing:-124.8,back:-141.2,
    paving:.065,rise:.135,tread:.4,steps:3,stairHalf:3.8};
  const onForecourt=(x,z)=>z<=forecourt.front&&z>=forecourt.back&&abs(x-forecourt.x)<=forecourt.half;
  // The lakeside pavilion has open bays. Use the same three stone courses
  // under the player as on the rendered plinth. Keep soil below the steps.
  // Keep treads wider than the 40 cm grade probe so a normal step
  // cannot be misread as the combined rise of two steps.
  const lookout={x:22,z:137.8,y:7.05,steps:[3.27,2.86,2.45],rise:.145};
  function floor(x,z){
    if(z>134&&z<142&&x>18&&x<26){
      const {x:u,z:v,y,steps,rise}=lookout,d=max(abs(x-u),abs(z-v));
      for(let i=steps.length-1;i>=0;i--)if(d<=steps[i])return y+(i+1)*rise;
    }
    const f=forecourt;
    if(onForecourt(x,z)){
      if(z<=f.landing)return f.paving+(f.steps+1)*f.rise;
      if(abs(x-f.x)<=f.stairHalf)
        return f.paving+max(0,f.steps-Math.floor((z-f.landing)/f.tread))*f.rise;
      return f.paving;
    }
    return terrainHeight(x,z);
  }
  function terrainHeight(x,z){
    if(overfall(x,z))return weirY(z)-.26;
    if(pavilionAt(x,z))return pavilionY(z);
    if(crossing(x,z))return crest;
    if(damAt(x,z))return crest;
    const reach=reachD(x,z);
    if(reach<0)return (z<0?lowerWater:upperWater)-min(1.8,-reach*.47);
    if(gateAt(x,z))return GATE_Y;
    if(cuiBridgeAt(x,z)||qingBridgeAt(x,z)||huBridgeAt(x,z)||pierAt(x,z)||inletBridgeAt(x,z))return PIER_Y;
    if(z<20){
      let y=6*blend((z-2)/14)+toeRise(x,z);
      // 千米长堤：东岸一条高出河滩的土石堤。
      if(z<-68&&x>22)y+=1.25*exp(-(((x-38)/6.5)**2))*blend((-z-68)/8);
      const b=bankRadius(x,z);
      if(x>77)y+=(6-y)*blend((x-77)/6)*blend((z+6)/14);
      if(abs(x)<b)return -1.5;
      const d=canalEdge(x,z);
      if(d<0)return z>=roadStart&&z<=16&&d>=-run?slopeY(-d):feedWater-1.5;
      // A broad crown under both lanes, with a grassed batter down to the
      // floodplain. The intake junction blends into the higher deck.
      const terrace=x>outlet(z)?blend((z+99)/12)*blend((-2-z)/11):0;
      // Between the levee junction and the exhibition forecourt the access
      // road crosses the batter diagonally. Ease the bank over a longer run
      // here, keeping the real canal lip, road crown and level court intact.
      const ramp=x<outlet(z)&&x>37&&z< -73&&z> -115?
        blend((x-37)/10)*blend((-z-73)/11)*blend((z+115)/11):0;
      const high=blend((21+9*blend((-z-160)/50)+19*terrace+11*ramp-d)/(10+15*ramp));
      if(z<crossZ+100)y=max(y,crest*blend(x< -350?(-875-z)/72:(crossZ+100-z)/95));
      y+=(crest-y)*high;
      // The bend undercut the back row of homes by up to six metres.
      // Carry the residential terrace to the far gables before falling
      // away to the fields. The canal section and OSM road stay put.
      if(x>98&&x<153&&z> -104&&z<3){
        const toe=136-10*blend((z+29)/15);
        const yard=blend((x-98)/9)*blend((toe+17-x)/17)*blend((z+104)/12)*blend((3-z)/13);
        y=max(y,crest*yard);
      }
      y+=(6+gateRise(x,z)-y)*blend((z+4)/20);
      // The little residential court sits on a terrace below the road.
      if(z>-64&&z< -23&&x>37&&x<spine(z)-4.65){
        const u=blend((x-37)/4)*blend((spine(z)-4.65-x)/4.5);
        y+=(court-y)*u*blend((z+64)/6)*blend((-23-z)/6);
      }
      // River lookout in the wedge between the bend and the spillway.
      // The terrace behind the waterside walk stays at road level.
      if(z>-28&&z< -6&&x>38&&x<spine(z))
        y+=(crest-y)*blend((x-38)/3.4)*blend((z+28)/5)*blend((-6-z)/4);
      if(z>=-27&&z<=16&&x>=b&&x<b+6){
        // Bring the towpath up to the cap, then blend back into the high
        // road. Keep the actual walking surface just below the coping.
        const shoulder=blend((-z-1)/10);
        const reach=1.15+2.3*shoulder;
        const end=5.9-2.42*blend((z+4)/10);
        const w=1-blend((x-b-reach)/(end-reach));
        y+=(bankCrest(z)-.08-y)*w*blend((z+27)/6);
      }
      // The listening beach is a storey below the junction. Spread the
      // descent along the path, keeping the river coping and the top road
      // intact. A short cross-slope here forced repeated hairpins.
      if(z> -17&&z<3&&x>b+.5&&x<46){
        const t=max(0,min(1,(z+15)/16));
        const offset=abs(x-(37+6*t));
        const weight=blend((2.9-offset)/1.45)*blend((x-b-.5)/1.3)*
          blend((z+17)/2)*blend((3-z)/2);
        const low=bankCrest(-15)-.08;
        y+=(low+(crest-low)*blend(t)-y)*weight;
      }
      if(z< -95)y=max(y,(feedWater+.6)*blend((13-d)/10));
      if(x>145&&x>outlet(z))y=max(y,eastGrade(z)*blend((x-145)/43));
      if(z< -104&&z> -148&&x>39&&x<76){
        // Retain the crest and canal road heights. Ease only the toe of
        // each slope onto a level pad, one terrain sample beyond the kerb.
        y*=1-blend((x-39)/4)*blend((76-x)/3)*blend((z+148)/5)*blend((-104-z)/4);
      }
      return y+upland(x,z);
    }
    let y=6+gateRise(x,z)+.75*blend((z-68)/9)+.35*blend((z-96)/25);
    if(z>68)y+=.32*blend((z-68)/4)*blend((lakeD(x,z)-1.11)/.22)*sin(x*.13+.6)*cos(z*.1-.2);
    if(z>68)y-=7.4*blend((1-lakeD(x,z))/.22);
    y+=hillH(x,z);
    if(x>145)y+=(6-y)*blend((x-145)/18);
    if(x>71&&z>61&&x<103&&z<90){
      const dx=abs(x-tower.x),dz=abs(z-tower.z);
      y+=(tower.y-y)*blend((14-dz)/4)*blend((16-dx)/3);
      // The four stone flights rise into the closed plinth. A continuous
      // walking slope keeps the camera steady across individual risers.
      if(min(dx,dz)<1.9&&max(dx,dz)<9.3)
        y+=min(1.39,(9.3-max(dx,dz))*.48)*blend((1.9-min(dx,dz))/.31);
    }
    if(z<=68){const d=abs(x),b=bankRadius(x,z);if(d<b)y=min(y,5.73-1.6*blend((b-d)/3));}
    if(backwater(x,z))y=min(y,upperWater+max(-1.6,(z-rim(x))*.48));
    if(z>68&&z<82){const md=abs(x-mouthC(z)),mw=mouthW(z);if(md<mw)y=min(y,5.73-1.6*blend((mw-md)/3));}
    // Connect the pool and the back of the intake without an intervening bank.
    if(z>=23.75&&z<33&&x>=37&&x<69.5-5*blend((z-24)/9))y=min(y,4.25);
    if(z>=24){
      const cd=abs(x-canalC(z)),cw=canalW(z);
      if(cd<cw+1.8){
        const cut=5.73-1.55*blend((cw-cd)/1.7)+max(0,y-5.73)*blend((cd-cw)/1.8);
        y=min(y,cut);
      }
    }
    if(z>132&&z<144&&x>16&&x<28){
      const d=max(abs(x-lookout.x),abs(z-lookout.z));
      y+=(lookout.y-y)*blend((5.3-d)/1.9);
    }
    if(y>5.7&&x>=-31&&x<=74){
      if(abs(z-33.5)<4)return abutment(x,z,y,44.8,66.2,33.5,.95,GATE_Y);
      if(abs(z-50)<4)return abutment(x,z,y,49,70.5,50,1.2,BRIDGE_Y);
      if(abs(z-72)<4)return abutment(x,z,y,48.5,70.8,72,1.2,BRIDGE_Y);
      if(abs(z-104)<4)return abutment(x,z,y,48.5,70.8,104,1.2,BRIDGE_Y);
      if(abs(z-81.2)<4)return abutment(x,z,y,-27.5,3.5,81.2,1.35,PIER_Y);
    }
    return y+upland(x,z);
  }
  const inCanalZone=(x,z)=>z>=24&&abs(x-canalC(z))<canalW(z)+.55;
  const inCanal=(x,z)=>z<20?waterEdge(x,z)<0:z>=24&&abs(x-canalC(z))<canalW(z);
  // Distance from the nearest open water (positive on land, negative in water).
  function waterDist(x,z){
    let d=reachD(x,z);
    if(z<68)d=min(d,abs(x)-bankRadius(x,z));
    if(z<20)d=min(d,waterEdge(x,z));
    if(z>=23.75&&z<33&&x>=37)d=min(d,x-69.5+5*blend((z-24)/9));
    if(z>=68&&z<82)d=min(d,abs(x-mouthC(z))-mouthW(z));
    if(z>=24)d=min(d,abs(x-canalC(z))-canalW(z));
    if(backwater(x,z))d=min(d,z-rim(x));
    if(z>66)d=min(d,(lakeD(x,z)-1)*28);
    if(d<0&&barY(x,z,1.5)!==null)return 0; // swimmers must go around gravel bars
    return d;
  }
  const dry=(x,z,m=.7)=>x>bounds.x0+1&&x<bounds.x1-1&&z>bounds.z0+1&&z<bounds.z1-1&&waterDist(x,z)>m&&!deckAt(x,z);
  // End rails on dry land before the longitudinal towpath. The
  // foundations and deck continue to the original bridgehead.
  const canalRailEnd=z=>canalC(z)+canalW(z)+1.65;
  const walkable=(x,z)=>{
    if(!(x>bounds.x0&&x<bounds.x1&&z>bounds.z0&&z<bounds.z1))return false;
    // The rails extend onto the banks. Reject walking through their
    // footprints even where the soil beside a bridge would be walkable.
    const rail=(zc,x0,x1,w)=>x>x0&&x<x1&&abs(abs(z-zc)-w)<.3;
    if(z>=23.48&&z<=40&&abs(x-14)<2.55){
      if(z<34.4)return abs(x-14)<.96;
      return z<39.47&&abs(x-14)<1.24;
    }
    if(z>8.4&&z<24.02&&x>faceWest-.72&&x<faceEast+.72)return false;
    if(crossing(x,z,true))return false;
    if(z< -126.06&&z> -139.59&&abs(x-forecourt.x)<12.54)return false;
    if(z>=-23.15&&z<=-10.05&&abs(x-41.47)<.29)return false;
    if(z<15&&z>roadStart&&!crossing(x,z)&&canalEdge(x,z)<1.04)return false;
    if(rail(33.5,44.8,64,1.08)||rail(50,49,canalRailEnd(50)+.25,1.36)||
       rail(72,48.5,canalRailEnd(72)+.25,1.36)||rail(104,48.5,canalRailEnd(104)+.25,1.36)||
       rail(20,faceWest-.8,40.8,railZ)||rail(20,51.6,70.4,railZ)||
       z>20&&rail(20,40.8,51.6,railZ)||rail(81.2,z<81.2?-27.5:-26.45,z<81.2?3.5:2.45,1.47)&&(z<81.2||abs(x+12)>1.02)||
       z>82.55&&z<94.45&&abs(abs(x+12)-1.33)<.3)return false;
    if(damAt(x,z)&&abs(abs(z-20)-2.32)<.49&&x>23.5&&x<70.5){
      const spacing=x<40?4:6;
      if(abs(x-40-spacing*Math.round((x-40)/spacing))<.47)return false;
    }
    if(deckAt(x,z))return true;
    if(reachD(x,z)<.75)return false;
    if(z>7.45&&z<16.06&&x>faceWest-1.35&&x<41.35)return false;
    if(z<20)return abs(x)>bankRadius(x,z)+.55&&canalEdge(x,z)>.7;
    if(z>=23.75&&z<33&&x>=37&&waterDist(x,z)<.55)return false;
    if(backwater(x,z)&&z<rim(x)+.65)return false;
    if(z<68)return abs(x)>bankRadius(x,z)+.55&&!inCanalZone(x,z);
    if(inCanalZone(x,z))return false;
    return floor(x,z)>5.70;
  };
  const segDist=(x,z,ax,az,bx,bz)=>{
    const dx=bx-ax,dz=bz-az,t=min(1,max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
    return hypot(x-ax-dx*t,z-az-dz*t);
  };
  const rectDist=(x,z,x0,x1,z0,z1)=>max(0,max(x0-x,x-x1,z0-z,z-z1));
  const lakeRing=(x,z)=>abs(lakeD(x,z)-.975)*27;
  // ── Footpaths: one list feeds the chart, the ground-colour mask and props.
  // OSM 563137254 diverges inland here. The south-east water edge is
  // an inferred footway, not a duplicate of the marked through-road.
  const eastRoad=survey.east.slice(4),forkZ=eastRoad[0][1];
  const towWidth=2.36;
  const eastGrade=z=>crest+(6-crest)*blend((z+90)/70);
  const ENTRY=[[260,15],[175,20],[135,20],[114,20],[94,20],[73,20]];
  const HILL_LOOP=[[70.5,51],[76,53.5],[84,58],[94,61],[104,58],[109,50],[107,41],[100,35],[90,34],[82,39],[80,46],[84.91,49.27],[82.91,53.27],[81.91,53.27],[81.91,54.27],[80.91,54.27],[80.91,55.27],[78.91,55.27],[74,62],[69,67]];
  const HILL_SPUR=[[86,50],[91,52],[96.5,49.9],[96.5,47.3]];
  const EAST_CANAL=[];
  for(let z=24;z<=148;z+=2){
    const x=canalC(z)+canalW(z)+3.3;
    // Go around the last gatehouse pier rather than through the gate rail.
    EAST_CANAL.push([z<34?72.7-(z-24)*.45:z===34?68.25:x,z]);
  }
  const EAST_LOW=[];for(let z=-68;z<=-34;z+=2)EAST_LOW.push([bank(z)+4,z]);
  EAST_LOW.push([39.82,-32.67],[37.8,-21.33],[37.8,-4],[38.8,1],[39.8,0],[41.2,4],[44,8],[44,17]);
  const farRoad=[survey.riverBridge[0],[-626,-921],[-586,-817],[-501,-600]];
  const link=survey.levee.slice().reverse().concat(farRoad);
  for(let z=-594;z<=-48;z+=6)farRoad.push([min(-501,riverLeft(z)-10),z]);
  // The road bends around the last three houses and returns via the village lane.
  farRoad.push([-495,-41],[-493,-30],[-493,-8],[-502,-6],[-510,-7],[-510,-19],[-509,-21]);
  const eastRim=[];
  for(let z=80;z<=240;z+=4)eastRim.push([riverRight(z)+6,z]);
  // The broad southern terrace connects the two banks without fording
  // the irrigation canal. Follow the inside of the east bank on the return.
  const southBank=[eastRim[0],[-96,78],[-70,73],[-46.1,68]];
  const southReturn=[eastRim.at(-1),[-83,249],[-46,238],[7,207],[25,165],[24.18,146],[27,143],[27,133],[22,134.4]];
  const canalReturn=[EAST_CANAL.at(-1),[88,157],[104,174],[109,194],[116,183],[136,182],[139,201],[138,218],[150,220],[154,253],[183,262],eastRoad.at(-1)];
  const STRIP=[[44.8,33.5],[42.26,37.67]];for(let z=39;z<=68;z+=2)STRIP.push([bank(z)+4,z]);
  const SOUTH_CONN=[
    [[-46.1,68],[-46.5,74],[-43,81],[-38.4,86.4]],
    [[46.1,68],[46,70],[44,76],[38,82],[29,85],[21,90.5]],
    [lake.point(-.13,.975),[30.6,104.2],[39,104.5],[48.5,104],[70.8,104],EAST_CANAL[40]],
    [lake.point(.55,.975),[20.9,125.4],[22,134.4]],[[-12,135.3],[-12,140.2],[2,142],[24.18,146]],
    southBank,southReturn,canalReturn,
    [[-38.4,86.4],[-54,96],[-60,108],[-54,120],[-40,130],[-29,135.3]]
  ];
  const NORTH_CONN=[
    [[35.7,-68],[36.5,-71],[38,-74]],
    [[38,-112],[52,-114]],
    [[36,-127],[35,-130],[31,-134],[28,-140],[27.5,-150],[31,-158],[32.5,-164],[34,-172],[36,-178]],
  ];
  const FOREDECK=[[47,16],[47,17],[73,17],[73,23],[72.7,25],[68.2,34]];
  const WANGHE=[[71.0,48.6],[71.6,46.6],[73.2,45.4]];
  // Mark the connections from the lower embankment up to the main
  // road, the two bridge exits and the lakeside pier on the same surface as the map.
  // Connect the existing graded ramp to the towpath on both the terrain
  // and the chart. The bank immediately east of the court is too steep.
  const apronLink=[[spine(-95),-95],[64,-94],[61,-95],[58,-100]];
  const access=[
    apronLink,
    [[-501,-195],[-481,-190]],[[-501,-113],[-509,-102],[-509,-21]],
    [[21,-280],[21,-239],[25,-220],[32,-190],[36,-177]],
    [[36,-177],[36,-126],[38,-104],[38,-93],[41.16,-83.53],[43.16,-82.53],[44.16,-79.53],[48.16,-82.53],[49.16,-79.53],[51.16,-79.53],[54.43,-82.14],[spine(-83),-83]],
    [[42,-81],[50,-90],[58,-100],[58,-112]],[[38,-93],[38,-74]],
    [[37,-15],[40,-7],[43,1],[47,4]],
    [[43,33.5],[44,36],[44,50],[45.9,56],[45.9,68],[46.1,68]],
    [[-27.5,81.2],[3.5,81.2],[21,90.5]],[[-12,81.2],[-12,94]],
    [[-29,135.3],[-34,137],[-87,137],[-92,132],[-100,130],[-118,124],[riverRight(124)+6,124]],
    [[100,35],[102,35],[115,28],[117,23],[123,20]],
    [[6,17],[6,23]],[[14,17],[14,23]],[[49,17],[49,13],[46,10],[44,8],[spine(8),8]],
    [[44,-16],[44,-13.33],[50,-15.33],[spine(-16),-16],[44,-16]],[[50,-54],[50,-44],[57.4,-44],[58.4,-45],[62.94,-44],[spine(-44),-44],[spine(-54),-54],[56.94,-49],[50,-54]],
    [[58,-112],[52,-114]],[[38,-112],[38,-114]],[[73.2,45.4],[70.2,49.4],[70.5,51]],
    [[21,-280],[32,-289],[48,-285],[58,-257],[51,-217],[36,-177]]
  ];
  const SEGS=[];
  const addPoly=pts=>{for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1];
    SEGS.push([a[0],a[1],b[0],b[1],min(a[0],b[0])-5,max(a[0],b[0])+5,min(a[1],b[1])-5,max(a[1],b[1])+5]);
  }};
  for(const p of [EAST_CANAL,EAST_LOW,eastRoad,survey.levee,farRoad,eastRim,STRIP,...SOUTH_CONN,...NORTH_CONN,HILL_LOOP,HILL_SPUR,FOREDECK,WANGHE,ENTRY,
    [[-63,-9],[63,-9]],[[43,50],[49,50]],[[70.5,50],[78,50]],[[70.8,72],[80,72]],
    [[52,20],[54.5,22],[58.6,24]]])addPoly(p);
  // Query only nearby segments. The planner samples every 16 cm.
  const bins=new Map();
  function putEdge(e){
    for(let x=e[4]>>4;x<=(e[5]>>4);x++)for(let z=e[6]>>4;z<=(e[7]>>4);z++){
      const key=x*128+z;
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(e);
    }
  }
  for(const line of access)addPoly(line);
  for(const edge of SEGS)putEdge(edge);
  const empty=[];
  const rideLane=(x,z,tolerance=0)=>!!deckAt(x,z)||road(x,z,true)<=2.25+tolerance;
  function road(x,z,riding=false){
    if(pavilionAt(x,z))return abs(x-14);
    let d=1e9;
    if(z>=-59&&z<=-28&&x>40&&x<spine(z))d=0;
    if(z>=-23&&z<=-10&&x>=41&&x<spine(z))d=0;
    if(z>=24&&z<=32&&x>=70&&x<=86)d=0;
    if(x>66&&z>60)d=min(d,rectDist(x,z,73,101,65,87));
    if(x>=73&&abs(z-20)<4.25)d=0;
    if(x>=72&&z>7&&z<=33){
      d=min(d,rectDist(x,z,86,109,8,15),rectDist(x,z,81,107,24,33));
    }
    if(z>=-68&&z<=25&&reachD(x,z)>0)d=min(d,abs(x+(westBank(z)+4)));
    if(x>0&&z>=-68&&z<=23)d=min(d,abs(x-(bank(z)+4)));
    if(x>0&&z>=33&&z<=68)d=min(d,abs(x-(bank(z)+4)));
    if(z<20&&(!riding||z>16||z<roadStart))d=min(d,abs(canalEdge(x,z)-3.2));
    if(z>=crossZ&&z<=16){
      d=min(d,abs(x-spine(z))-(riding?.85:2.9));
      if(z>=eastZ&&(!riding||z<=forkZ))d=min(d,abs(x-outlet(z)-half(z)-5.5)-(riding?.85:2.9));
    }
    if(crossing(x,z))d=-2.8;
    if(z>=20&&z<=34)d=min(d,segDist(x,z,72.7,24,68.2,34));
    if(z>60)d=min(d,lakeRing(x,z));
    // Dam and upstream bridge decks.
    if(damAt(x,z))d=0;
    if(abs(x-55.5)<11.4&&z>=31.8&&z<=35.2)d=min(d,abs(z-33.5));
    if(x>=48&&x<=70.8&&(abs(z-50)<1.7||abs(z-72)<1.7||abs(z-104)<1.7))d=min(d,abs(x-60.2));
    if(rectDist(x,z,38,78,-126,-110)<6)d=min(d,rectDist(x,z,38,78,-126,-110));
    for(const s of bins.get((x>>4)*128+(z>>4))||empty)if(x>=s[4]&&x<=s[5]&&z>=s[6]&&z<=s[7])d=min(d,segDist(x,z,s[0],s[1],s[2],s[3]));
    return d;
  }
  // Local layout read from the two aerial views. X grows towards the
  // canal. The low overflow face spans the main channel.
  const island=[[-4,12.4,15,3.22],[-2,9.1,15.9,3.64],[0,7.1,16.8,4],
    [4,5.5,18.6,4.58],[10,5,21.3,5.46],[16,5,24,6.31]];
  // Align the two sides of the flushing channel section by section.
  // The island's first row also sets the height at the sill and lookout.
  function bankCrest(z){
    if(z<island[0][0]){
      const apron=toeRise(bank(z),z)+.08;
      return apron+(island[0][3]-apron)*blend((z+27)/12);
    }
    for(let i=1;i<island.length;i++){
      const a=island[i-1],b=island[i];
      if(z<=b[0])return a[3]+(b[3]-a[3])*(z-a[0])/(b[0]-a[0]);
    }
    return island[island.length-1][3];
  }
  const spur=[[24,5,24,7.18],[29,6.2,23.7,6.99],[41,10.1,21.4,6.56],
    [53,13.8,19.1,6.14],[61,16.5,16.8,5.82]];
  const sill={left:15,right:33.65,toe:-4.25,lip:-2.5,head:16.16,pool:.48};
  const channelL=z=>15+.45*(z+4);
  const channelR=z=>min(40,bank(z))-.09;
  const sillY=z=>lowerWater+(sill.pool-lowerWater)*blend((z-sill.toe)/(sill.lip-sill.toe))+1.42*blend((z-12.7)/3.1);
  function discharge(t){
    const u=t%27;
    return blend(u/4)*(1-blend((u-10)/5));
  }
  // A clear run through the shoal. Keep the route out of the boulder beds.
  const shallows=x=>-6.48+.47*sin(x*.69)+.17*cos(x*1.68);
  function apronVisit(rng=Math.random,reach=null){
    const ox=reach?.x??24,oz=reach?.z??-4;
    const bank=reach?x=>oz+6.48+shallows(x):shallows;
    const a={id:6,key:reach?.key??'apron-egret',phase:rng()*6.28,size:1.04,face:-1,look:0,span:1,stretch:-.03,landed:0,trip:null};
    const left=reach?ox-4:sill.left+.82+rng()*1.2,right=reach?ox+4:sill.right-5+rng()*1.5;
    // Ease over one step at either end. Absolute foot stations along the
    // curved shoal work in both directions, even through the fishing pause.
    // A 55 cm standing egret takes shorter steps on the same shoal.
    // An even count keeps each foot planted through both turnarounds.
    const steps=reach?44:58,pace=(right-left)/steps,hz=reach?3.45:4.45,walk=(steps+1)/hz,legTime=walk+2.1;
    const billContact={},compress=.24;
    let start=null,last=-1,rest=0,run=0,strike=0,away=0,dx=-1,travel=steps;
    function foot(wildlife,i,reduce){
      const {at,lift}=wildlife.stride(travel,i),x=left+pace*at;
      return {x,z:bank(x)+(i?-.026:.026),y:lowerWater-.04+lift*(reduce?.055:.095),lift};
    }
    function launch(t,emit){
      if(!a.at||a.trip||t<away)return false;
      const [x,,z]=a.at;
      a.trip={from:a.at,to:[x-12,6,z-34],type:'flight',start:t,duration:5.1,
        rate:2.95,height:3.7,bend:.035,glide:true,departFace:a.face};
      a.face=-1;emit?.('wings',6,...a.at);return true;
    }
    function step(t,cam){
      if(t===last)return;
      last=t;
      if(a.trip){
        if(t-a.trip.start<a.trip.duration)return;
        a.at=a.trip.to;a.trip=null;
        if(start!==null){start=null;away=t+15+rng()*19;return}
      }
      if(start===null){
        if(t<away||hypot(cam.x-ox,cam.z-oz)>56)return;
        if(away){
          away=0;
          a.trip={from:a.at,to:[right,lowerWater-.04,bank(right)],type:'flight',start:t,
            duration:5.8,rate:2.7,height:4.3,bend:-.035,glide:true,departFace:-1};
          a.face=1;return;
        }
        start=t;
      }
      // Short bursts of pursuit followed by a still watch and a bill strike.
      const u=(t-start)%(2*legTime),half=u%legTime;
      dx=u<legTime?-1:1;
      const elapsed=min(steps+1,hz*half),end=steps+1-elapsed;
      const distance=elapsed<1?.5*elapsed*elapsed:end<1?steps-.5*end*end:elapsed-.5;
      travel=dx<0?steps-distance:distance;
      const x=left+pace*travel;
      run=min(1,elapsed,end);rest=half-walk;
      strike=blend((rest-.16)/.28)*(1-blend((rest-.53)/.4));
      a.at=[x,lowerWater-.04,bank(x)];
      a.face=dx;
      if(hypot(cam.x-x,cam.z-a.at[2],cam.y-a.at[1])<6.2)launch(t);
    }
    function sample(t,cam,wildlife,reduce=false){
      if(!a.at||(!a.trip&&start===null))return null;
      const p=wildlife.sample(6,t,a);
      if(a.trip)return p;
      const feet=[foot(wildlife,0,reduce),foot(wildlife,1,reduce)];
      const bob=reduce?0:feet[0].lift+feet[1].lift;
      const dip=reduce?0:strike;
      p.dx=dx;p.dz=dx*(.3243*cos(p.x*.69)-.2856*sin(p.x*1.68));
      p.flip=cos(cam.yaw)*dx+sin(cam.yaw)*p.dz>0;
      p.poseY*=1-compress*dip-.035*run+.026*bob;
      p.tilt=.095*run+.88*dip;
      const done=Math.floor(dx<0?steps-travel:travel);
      const lastStep=done===steps?walk:done?(done+.5)/hz:0;
      const contact=feet[dx<0?done%2:1-done%2];
      const leg=Math.floor((t-start)/legTime),stab=rest>=.44&&!reduce;
      p.water={wading:true,line:lowerWater,feet,feed:0,dive:false,strike:dip,compress,
        impact:stab?null:contact,contact:stab&&rest<1.74?billContact:null,
        landed:stab?start+leg*legTime+walk+.44:t-rest-walk+lastStep};
      p.fish=rest>.53&&sin(a.phase+leg*2.4)>.04?1-blend((rest-1.47)/.41):0;
      return p;
    }
    return {key:a.key,step,sample,launch};
  }
  // Staggered gravel bars follow the current, leaving a clear channel
  // between the pools. Each has a level core for small feeding birds.
  const bars=[
    [6,-14,1.75,4.1,.3],[-10,-9,4.8,10,.26],[-14,-18,2.35,5.4,.47],
    [3,-22,2.1,6,-.1],[19,-33,3.4,9.3,-.4],[-23,-31,3.9,6.8,.17],
    [-19,-37,1.75,4.3,-.16],[1,-48,4.5,9.4,-.17],[13,-44,1.75,4.6,.03],
    [-6,-55,2.36,5.7,.55],[-14,-63,2.2,6.8,.38],[9,-71,3.75,8.2,-.13],
    [-57,-17,8.5,14,-.87],[-83,-25,5.4,11,-.95],[-122,-8,10,9,-1.34],
    [-153,-6,6.1,8.4,-1.1],[-61,-34,4.7,10,-.59],[-44,-41,4.2,10,-.49],
    [-265,-29,6.8,5.2,-1.72],[-247,-24,8.2,6,-1.4],
    [-425,-10,13,7,-1.8],[-391,-15,14,8,-1.63],
    [-324,-19,11,7,-2.1],[-191,-31,17,6,-1.6],[-474,-3,7,4,-1.12],
    [-157,-71,8,18,-.31],[-178,-108,9,26,-.45],[-238,-207,27,83,.26],
    [-265,-338,41,73,.17],[-282,-441,32,62,.16],[-351,-482,9,39,.32],
    [-186,-367,8,22,-.37],[-210,-310,12,32,.26],[-307,-138,22,59,.3],
    [-3,-74,1.86,4.4,.23],[-10,-86,2.85,6.2,-.22],[8,-92,2.8,7.8,.28],
    // Narrow spits diverge below the apron and lengthen with the current.
    [-42,-82,12,27,.28],[-57,-139,17,38,.24],[-102,-117,9,26,.19],
    [-72,-214,23,53,.2],[-16,-187,6,23,.33],[-133,-234,11,32,.37],
    [-91,-351,37,87,.23],[-39,-309,8,42,.24],[-112,-493,47,71,.1],
    [-43,-509,8,43,-.09],[-169,-465,9,30,.36],[-145,-577,10,14,.2],
    // Leave the mapped channel open between the downstream tongues.
    ...[-637,-802,-933].map(z=>[xAt(channel,z)-78,z,34,67,.27]),
    [-295,-645,36,108,.25],[-377,-795,43,125,.29],[-450,-941,18,74,.36],
    [-233,-772,15,61,.12],[-362,-612,11,52,-.13]
  ];
  // The same broken outline drives the chart, shoreline wash and mesh.
  // Distortion increases towards the tips. Leave the feeding lane level.
  function barPoint([x,z,w,d,k],a,r){
    const t=sin(a),u=cos(a),seed=x*.38+z*.64;
    const wave=.115*sin(3*a+seed)+.075*cos(5*a+x)+.052*sin(8*a+z);
    const v=d*t*r*(1+r*(wave*.68-.075*t));
    const bend=.24*t*t*sin(seed+t*2.85)*r*r;
    return [x+k*v+w*(u*r*(1+r*(wave+.19*t))+bend),z+v];
  }
  function barY(x,z,r2=.39){
    if(z<bounds.z0||z>=0||x< -503||x>30)return null;
    for(const [cx,cz,w,d,skew] of bars){
      const v=z-cz,u=x-cx-skew*v;
      if(abs(v)<d&&u*u/(w*w)+v*v/(d*d)<r2)return .035;
    }
    return null;
  }
  const feedingY=(x,z)=>barY(x,z)??floor(x,z);
  function barVisitors(rng=Math.random){
    const seats=[];
    // One bird on each occupied patch, never a row of identical sprites.
    for(const [from,to] of [[0,3],[5,6],[4,8],[7,9],[11,12],[14,13],[18,19],[20,21],[22,18],[25,26],[34,35],[37,38],[41,40],[44,43]]){
      if(from!==0&&from!==5&&from!==18&&rng()<.32)continue;
      const contact=([x,z,w,d,k])=>{
        const dz=(rng()-.5)*d*.4;
        return [x+k*dz+(rng()-.5)*w*.32,.048,z+dz];
      };
      const land=()=>contact(bars[from]);
      seats.push({id:from>=12||rng()<.72?1:4,home:land(),refuge:contact(bars[to]),feeding:true,
        face:rng()<.5?-1:1,size:.92+.12*rng(),
        roam:{land,stay:away=>(away?10:18)+rng()*18,phase:rng()*6.28}});
    }
    return seats;
  }
  function buildApron(scene,occluders,time,field,rippleGLSL,season,soil){
    // One static batch for the retaining walls, grass shoulder, teeth
    // and flood-scoured stones. Keep the game's random bird stream intact.
    let seed=9182;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const pos=[],colors=[],v=new T.Vector3(),m=new T.Object3D(),color=new T.Color();
    const cube=new T.BoxGeometry(),stone=new T.IcosahedronGeometry(1);
    function piece(g,x,y,z,w,h,d,c,ry=0,rx=0,rz=0){
      m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz,'YXZ');m.updateMatrix();
      const a=g.attributes.position;
      color.setHex(c);
      for(let i=0;i<(g.index?.count||a.count);i++){
        v.fromBufferAttribute(a,g.index?g.index.getX(i):i).applyMatrix4(m.matrix);
        const k=g===stone ? .72+.43*rand() : .95;
        pos.push(v.x,v.y,v.z);
        const shade=k*(.52+.48*blend((v.y+.26)/.49));
        colors.push(color.r*shade,color.g*shade,color.b*shade);
      }
    }
    const box=(...a)=>piece(cube,...a);
    const {left,right,toe,lip,head}=sill;
    const turf=[0x819449,0x708535,0xaf924c,0x95946d][season];
    // Each section runs across the island, from the spillway to the
    // sluice. Triangulate the battered walls and cap as continuous strips.
    function panel(a,b,c,d,tint){
      color.setHex(tint);
      for(const pt of [a,b,c,a,c,d]){
        pos.push(...pt);
        const shade=.57+.43*blend((pt[1]+.26)/.91);
        colors.push(shade*color.r,shade*color.g,shade*color.b);
      }
    }
    function embankment(rows,bed,crown){
      let prev;
      for(const [z,l,r,y] of rows){
        const k=min(.46,(r-l)*.18);
        const row=[[l,bed,z],[l,y-.18,z],[l,y,z],[l+k,y,z],[l+k,y-.08,z],
          [r-k,y-.08,z],[r-k,y,z],[r,y,z],[r,y-.18,z],[r,bed,z]];
        if(prev)for(let j=0;j<row.length-1;j++)
          panel(prev[j],row[j],row[j+1],prev[j+1],j===0||j===8?0x77776f:j===4?crown:0xc4bda9);
        if(!prev)panel(row[0],row[2],row[7],row[9],0x797a71);
        prev=row;
      }
      panel(prev[0],prev[9],prev[7],prev[2],0x797a71);
    }
    // Share vertices between adjacent sections of the curved wall so the
    // lip stays continuous up to the gates, including the bend above z=0.
    let prior;
    for(let z=-27;z<=16;z++){
      const x=bank(z),y=bankCrest(z);
      const row=[[x-.27,-.76,z],[x-.27,y-.18,z],[x-.27,y,z],[x+.36,y,z],[x+.36,y-.075,z],[x+1.23,y-.075,z]];
      if(prior)for(let i=0;i<row.length-1;i++)
        panel(prior[i],row[i],row[i+1],prior[i+1],i===0?0x797971:i===4?turf:0xc4bda9);
      prior=row;
    }
    embankment(island,-.76,turf);
    embankment(spur,5.3,turf);
    // Taper the low training wall into the confluence past the sill.
    embankment([[-15,10.4,10.49,.04],[-8,12.3,13.55,1.16],[-4,12.4,15,2.12]],-.85,0xaaa99c);
    const rail=(x,y,z,x2,y2,z2,w,h,col)=>{
      const d=hypot(x2-x,z2-z);
      box((x+x2)/2,(y+y2)/2,(z+z2)/2,w,h,hypot(d,y2-y),col,Math.atan2(x2-x,z2-z),-Math.atan2(y2-y,d));
    };
    rail(8,6.06,14,22,6.06,14,.97,.09,0xd6bb91);
    rail(9,6.06,14,9,6.37,16,.97,.09,0xd6bb91);
    // Upstream: stone revetments rise to a narrow ridge leading to the
    // pavilion. Use the same axis and grade as floor() and the rail gap.
    const deck=pavilionY(37),sand=0xd8c6a1,ash=0x736c63;
    for(const side of [-1,1]){
      for(let j=0;j<14;j++){
        const z=24+j,z2=z+1;
        const cross=t=>[14+side*(t<34?1.18:2.38),pavilionY(t)-.09,t];
        const edge=t=>[side<0?5.5+(t-24)*.298:23.4-(t-24)*.13,7.2-.035*(t-24),t];
        const a=cross(z),b=cross(z2),c=edge(z2),d=edge(z);
        const pts=side<0?[a,b,c,d]:[d,c,b,a];
        panel(...pts,side<0?(j%4?0x716d68:0x797670):(j%3?0xb9a78d:0xc1b29a));
        if(j%3===0)rail(...a,...d,.055,.055,ash);
      }
    }
    // Continuous stone ramp and balustrade. Ends meet the road cap.
    const grade=(deck-crest)/10;
    rail(14,crest-.112,24,14,deck-.112,34,2.56,.22,sand);
    for(let j=0;j<20;j++)box(14,crest+.004+j*.5*grade,24+j*.5,2.45,.016,.027,ash);
    box(14,deck-.19,37,5.04,.38,6.04,0xb6a589);
    box(14,deck-.053,37,4.94,.106,5.95,0xeadabb);
    box(14,7.78,37,4.85,2.41,5.8,0x716d67);
    for(const side of [-1,1]){
      const x=14+1.21*side;
      for(let i=0;i<=10;i++){
        const z=24+i;
        box(x,pavilionY(z)+.41,z,.102,.88,.102,sand);
      }
      for(const y of [.38,.86])rail(x,crest+y,24,x,deck+y,34,.1,.103,sand);
      for(const v of [-1,1]){
        const px=14+side*1.64,pz=37+v*1.64;
        box(px,deck+.17,pz,.42,.34,.42,0x827e76);
        box(px,deck+1.58,pz,.239,2.92,.239,0x873b29);
        box(px,deck+2.81,pz,.397,.23,.397,0xc2803a);
        for(const u of [-1,1])
          box(px+u*.21,deck+2.98,pz,.38,.127,.36,0x88392a);
      }
      box(14,deck+3,37+side*1.64,4.36,.29,.22,0x682e22);
      box(14+side*1.64,deck+3,37,.22,.29,4.36,0x682e22);
      box(14+side*1.64,deck+.5,37,.37,.128,3.28,0x88432a);
      for(let j=-2;j<=2;j++){
        box(14+side*2.38,deck+.39,37+j*1.39,.138,.82,.138,ash);
        if(side>0)box(14+j*1.16,deck+.39,39.79,.138,.82,.138,ash);
      }
      for(const h of [.36,.82]){
        box(14+side*2.38,deck+h,37,.11,.102,5.76,sand);
        box(14+side*1.19,deck+h,39.79,2.39,.102,.11,sand);
        box(14+side*1.81,deck+h,34.11,1.26,.102,.11,sand);
      }
    }
    // Four concave tile faces, raised corners, clay verge tiles and finial.
    for(let i=0;i<4;i++){
      const dx=[1,0,-1,0][i],dz=[0,1,0,-1][i];
      const roof=(t,u)=>[14+2.83*t*(dx-dz*u),
        deck+3.2+1.65*(1-t)**2+.58*t*t*u**4,37+2.83*t*(dz+dx*u)];
      for(let j=0;j<6;j++){
        const a=j/6,b=(j+1)/6;
        for(let k=0;k<12;k++){
          const u=k/6-1,v=u+1/6;
          panel(roof(a,u),roof(a,v),roof(b,v),roof(b,u),k%2?0x3e5354:0x33494b);
          if(j===5)rail(...roof(1,u),...roof(1,v),.092,.12,0xc38945);
        }
        rail(...roof(a,1),...roof(b,1),.11,.14,0xc99345);
      }
    }
    box(14,deck+4.99,37,.1,.65,.1,0xaf772e);
    piece(stone,14,deck+5.08,37,.165,.215,.165,0xe2ad52);

    // Low clumps under the seasonal trees placed in furnish().
    for(let i=0;i<88;i++){
      const up=i>=53,z=up?41.1+rand()*16:rand()*14;
      const x=up?11+(z-41)*.295+rand()*max(.6,9.5-(z-41)*.51):9.2+rand()*(3.6+.49*z);
      const y=up?7.04-.035*(z-24):3.93+z*.144;
      const r=up ? .39+rand()*.67:.09+rand()*.29;
      piece(stone,x,y,z,r,r*.72,r,i%2?0x556c31:turf,i);
    }
    // The transverse sill sits inside the narrow outlet, with its own
    // head pond. Do not route the main spillway through this channel.
    const cx=(left+right)/2;
    box(cx,-.18,lip-.16,right-left,.91,.67,0x696b61);
    const teeth=Math.round((right-left)/.69);
    for(let j=0;j<teeth;j++){
      const x=left+(j+.5)*(right-left)/teeth;
      box(x,-.155,toe-.1,.24,.43,.44,0x93958b);
      box(x,.063,toe-.04,.27,.055,.51,0xbcbeb6);
    }
    for(let j=0;j<4;j++){
      const x=26+4*j;
      box(x,1.14,15.8,3.31,2.41,.45,0x2e4447);
      box(x,2.76,15.86,3.34,.91,.55,0x505a53);
    }
    for(let j=0;j<5;j++)box(24+4*j,1.46,15.51,.66,4.32,1.65,0x999784);

    // Leave the wading lane clear and vary stone size along the gravel bars.
    const palette=[0x725445,0x69574e,0x877461,0x594e47,0x8e7764,0x544f46];
    for(let i=0;i<201;i++){
      const x=left+rand()*(right-left-.9),z=-12.9+rand()*8.3;
      const r=(.13+rand()**3*.87)*(.62+.5*blend((3-z)/6));
      if(abs(z-shallows(x))<.69+r||hypot(x-29,z+11.6)<2.3||
        sin(x*.9+z*.7)+.57*cos(z*1.6-x*.4)<-.5)continue;
      piece(stone,x,lowerWater-.043-r*.12,z,r*1.26,r*(.32+rand()*.53),r*.79,palette[i%6],rand()*6.28,rand()*.3,.31*rand());
    }
    // Separate the gravel from the concrete so the bars can use the
    // existing ground texture and be culled independently from the dam.
    const barStart=pos.length;
    for(const bar of bars){
      const [x,z,w,d]=bar,sand=z< -70&&d>=17,n=sand?32:17;
      const vertex=(i,r,h)=>{
        const a=i*2*PI/n,[px,pz]=barPoint(bar,a,r);
        return [px,h,pz];
      };
      // Blend sand, silt and low vegetation across shared vertices so the
      // long bars have no visible radial triangle boundaries.
      const emit=pt=>{
        const [px,h,pz]=pt;
        const patch=sin(px*.17+z)+.68*cos(pz*.11+px*.05)+.36*cos(px*.53+pz*.08);
        color.setHex(h<0?0x8e7861:sand?0xf0d9a1:0xccac85);
        if(h>0){
          const veg=sand&&d>36&&h>.02?.67+.2*cos(px*.09+pz*.08):0;
          color.lerp(grassTone,max(veg,blend((patch+(sand?.1:.6))/1.6)));
        }
        pos.push(...pt);
        colors.push(color.r,color.g,color.b);
      };
      const grassTone=new T.Color([0x8bc865,0x6ab964,0xd8a450,0x918467][season]);
      const centre=[x,.035,z];
      for(let i=0;i<n;i++){
        const a=vertex(i,.63,.035),b=vertex(i+1,.63,.035);
        const c=vertex(i+1,1.05,-.39),e=vertex(i,1.05,-.39);
        if(sand&&d>36){
          const u=vertex(i,.82,.004),v=vertex(i+1,.82,.004);
          for(const point of [centre,a,b,a,u,v,a,v,b,u,e,c,u,c,v])emit(point);
        }else for(const point of [centre,a,b,a,e,c,a,c,b])emit(point);
      }
      // Small clusters at the dry edge, outside the central hopping lane.
      if(z> -145&&w>=3){
        const offset=rand()*6.28;
        for(let j=0;j<4;j++){
          const [u,v]=barPoint(bar,offset+j*.31,.59+rand()*.13);
          const r=.11+rand()*.27;
          piece(stone,u,-.065,v,r*1.4,r*.67,r*.85,palette[j],rand()*6.28);
        }
      }
    }
    cube.dispose();stone.dispose();
    function batch(name,start,end,map=null){
      const solid=new T.BufferGeometry(),vertices=pos.slice(start,end),rgb=colors.slice(start,end);
      if(map){
        const uv=[];
        for(let i=0;i<vertices.length;i+=3)uv.push(vertices[i]/148,vertices[i+2]/176);
        solid.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        for(let i=0;i<rgb.length;i++)rgb[i]*=2.1;
      }
      solid.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      solid.setIndex(Array.from({length:vertices.length/3},(_,i)=>i));
      solid.setAttribute('color',new T.Float32BufferAttribute(rgb,3));solid.computeVertexNormals();
      const mesh=new T.Mesh(solid,new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide}));
      mesh.name=name;scene.add(mesh);occluders.push(mesh);
    }
    batch('小坝 · 分水堤与乱石滩',0,barStart);
    batch('淠河 · 低草浅滩',barStart,pos.length,soil);

    // Curved transverse lip, fed from the last spillway bays. Ripple and
    // foam are evaluated on this finite patch only, not the whole river.
    const surface=new T.PlaneGeometry(1,1,1,40),p=surface.attributes.position;
    for(let i=0;i<=40;i++){
      const z=-12+i*(head+12)/40;
      const y=sillY(z)+.017;
      p.setXYZ(2*i,channelL(z),y,z);p.setXYZ(2*i+1,channelR(z),y,z);
    }
    const flow={value:0};
    const sheet=new T.Mesh(surface,new T.ShaderMaterial({
      uniforms:{t:time,field:{value:field},flow},
      side:T.DoubleSide,
      vertexShader:`varying vec3 p;
        void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float t,flow;varying vec3 p;
        ${rippleGLSL}
        void main(){
          float z=p.z,x=p.x;
          float streak=noise(vec2(x*6.,z*.85+t*4.7));
          float n=noise(vec2(x*2.7+.24*streak,z*3.4+t*6.5));
          float grain=noise(vec2(x*13.,z*11.+t*12.));
          float swash=noise(vec2(x*.86+.49*n,z*.89+t*1.76));
          float streams=smoothstep(.14,.7,noise(vec2(x*1.48,2.))+.35*flow);
          float sill=smoothstep(-4.5,-3.8,z)*(1.-smoothstep(-2.8,-2.23,z));
          float toe=1.-smoothstep(.18,1.1+flow,abs(z+4.36+.33*n));
          float bay=abs(fract(x*.25)-.5);
          float pool=smoothstep(9.,13.,z+n)*(1.-smoothstep(.3,.49,bay));
          float wake=smoothstep(-12.,-4.,z+swash*1.64);
          float edge=min(33.6-x,x-15.);
          vec3 v=normalize(cameraPosition-p);
          float sheen=pow(1.-abs(v.y),2.);
          vec3 water=mix(vec3(.032,.103,.093),vec3(.36,.53,.56),sheen);
          water*=.69+.37*n+.26*grain;
          vec3 rock=vec3(.094,.098,.089)*(.65+.39*streak+.31*grain);
          float white=pool*(.06+.32*n+.48*flow)+sill*streams*(.08+.44*flow+.36*streak)+toe*(.17+.66*flow);
          white+=wake*smoothstep(.76,1.17,swash+.24*n+.23*grain)*(.47+.49*flow);
          vec3 under=mix(water,rock,sill*(1.-streams*.64));
          vec3 foam=vec3(.84,.93,.91)*(.55+.29*grain+.24*n);
          float mixIn=smoothstep(-12.,-6.,z)*smoothstep(0.,.62,edge);
          if(z< -4.44&&white*mixIn<.11)discard;
          gl_FragColor=vec4(mix(under,foam,clamp(white*(.42+.59*n+.3*grain),0.,1.)),1.);
          #include <colorspace_fragment>
        }`
    }));
    sheet.name='小坝 · 溢流与回水';scene.add(sheet);
    // The automatic pulse and the player's local release share a single
    // timeline. The manual surge drains back to the normal cycle.
    let opened=-Infinity;
    return {
      reset(){opened=-Infinity},
      open(t){opened=t},
      tick(t,reduce){
        const age=t-opened;
        const pulse=reduce?0:discharge(t);
        const surge=blend(age/1.35)*(1-blend((age-9)/4));
        flow.value=pulse+(1.42-pulse)*surge;
      }
    };
  }
  function waterAt(x,z){
    if(overfall(x,z))return weirY(z);
    if(z>=sill.toe&&z<=sill.head&&x>=channelL(z)&&x<=channelR(z))return sillY(z);
    if(z<19.5)return inCanal(x,z)?feedWater:lowerWater;
    return inCanal(x,z)&&z>=34.9?canalWater:upperWater;
  }
  const rockSeat=(x,z)=>{
    const bed=floor(x,z),water=waterAt(x,z);
    return [x,(waterDist(x,z)>0?bed:max(bed,water))+.17,z];
  };
  // Keep shoreline contacts a few metres from the actual water line
  // even where the river bends almost parallel to the dam.
  function westEdge(x,upstream){
    let a=upstream?25:-67,b=upstream?67:-5;
    for(let i=0;i<15;i++){
      const z=(a+b)/2;
      if((westBank(z)>-x)===upstream)a=z;else b=z;
    }
    return (a+b)/2;
  }
  // Old bird and fishing anchors: follow the new shoreline.
  const rocks=[],posts=[],pools=[],canalStakes=[],canalPools=[],rimRocks=[];
  for(const z of [-3,-24,-38,-59,34,57])for(const s of [-1,1]){
    if(s<0&&z< -30)continue;
    const x=s*(bankRadius(s,z)-2.3),y=z>20?6:0;
    // Keep the two heron seats downstream of the raised channel pool
    // and clear of the egret's running lane.
    if(z===-3&&s>0)rocks.push([31.5,.17,-9.7],[29.62,.09,-11.6]);
    else rocks.push([x,y+.17,z],[s*(bankRadius(s,z+2)-4.5),y+.09,z+2]);
    posts.push([s*(bankRadius(s,z-4)-1.5),y+1.13,z-4]);
    if(z===-3&&s>0)pools.push([28,waterAt(28,-1),-1],[25,lowerWater,-15]);
    else pools.push([s*(bankRadius(s,z+2)-7.3),y-.27,z+2],[s*(bankRadius(s,z-3)-10.3),y-.27,z-3]);
  }
  for(let i=0;i<14;i++)rocks.push([-11+i*.93,.08+.1*cos(i*3),-32+1.53*sin(i*1.5)]);
  // Land posts at the edge of the widened banks (perches for kingfishers etc.).
  for(const s of [-1,1])for(const z of [-54,-36,-19,-5,32,57]){
    if(s<0&&z< -30)continue;
    const x=s*(bankRadius(s,z)+(s<0?11:2.6));
    posts.push([x,floor(x,z)+1.4,z]);
  }
  for(const [x,z] of [[-324,44],[26,44],[-427,-22],[30,-22],[-38,58],[34,58],[33,-60],[28,-88],[30,-132],[29,-152],[27,-170]])posts.push([x,floor(x,z)+1.4,z]);
  // Provide short flights along both sides of the mouth. A lone pair on
  // each bank used to leave no neighbour when the second post was occupied.
  for(const [x,z] of [[-38,75],[-32,77],[-35,80],[10,77],[15,78],[19,80],[20,86],
      [-72,42],[46,42],[-69,45],[45,45],[-49,62],[49,62],[-60,-23],[40,-23]]){
    posts.push([x,floor(x,z)+1.28,z]);
  }
  // The entrance is far from the original river perches. Put low lookout
  // posts in both verges so a waypoint change can find local songbirds.
  for(const [x,z] of [[126,15],[118,25],[105,15.8],[114,27],[100,25],[128,26]]){
    posts.push([x,floor(x,z)+1.28,z]);
  }
  for(const z of [-86,-69,-58,-25,-5]){
    const x=spine(z)-5.5;
    posts.push([x,floor(x,z)+1.34,z]);
  }
  for(const z of [-71,-52,-27])posts.push([outlet(z)-2.2,feedWater+1.12,z]);
  // Canal-side perches, stakes and duck pools (own water body, own bird spots).
  canalStakes.push([57.2,5.73,44],[62.6,5.73,56],[56.4,5.73,84],[62.8,5.73,89],[57.5,5.73,113],[66.2,5.73,132]);
  for(const [x,y,z] of canalStakes)posts.push([x,y+1.35,z]);
  for(const z of [-6,-14,-26,-40,-56,-72,-94,-106])for(const s of [-1,1])
    canalPools.push([outlet(z+s)+s*2.6,feedWater,z+s]);
  for(const z of [41,57,79,93,111,127,141])for(const k of [-2.6,2.4])canalPools.push([canalC(z)+k,5.73,z+((k<0)?1.2:-1.4)]);
  // Shoreline rocks along the widened reach (not on the dam, bridgeheads or canal).
  for(let z=-142;z<=66;z+=7)for(const s of [-1,1]){
    if(z>-58&&z<-38)continue;
    if(z>-3&&z<25)continue;
    if(s>0&&z>26&&z<68)continue;
    const x=s*(bankRadius(s,z)-1.7-((z*7+99)%5)*.3),y=z>20?6:0;
    rimRocks.push([x,y+.17,z]);
  }
  // ── New anchors around 丰源湖, the reed bay and the museum ──
  const lakeStakes=[[-4,6.72,91],[-29,6.78,97],[-6,6.7,123],[-41,6.74,120],[-47,6.8,96],[-19,6.72,126]];
  const lakePools=[[-24,100],[-4,101],[-30,110],[-14,116],[-44,108],[-6,130],[-22,128],[-38,94],[-2,93],[-34,120]]
    .map(([x,z])=>[x,5.73,z]);
  const lakeRocks=[];
  for(const a of [-150,-125,-65,-50,-25,0,25,50,75,105,130,155,180]){
    const r=a*PI/180,[x,z]=lake.point(r,.976);
    lakeRocks.push(rockSeat(x,z));
  }
  const bayRocks=[];
  for(let z=-74;z>=-138;z-=8)bayRocks.push(rockSeat(bank(z)-1.9,z));
  for(const z of [-166,-183,-191,-276,-291])bayRocks.push(rockSeat(bank(z)-3.4,z));
  for(const z of [-181,-192,-198])bayRocks.push(rockSeat(riverLeft(z)+4,z));
  const plazaRocks=[
    [47,-114],[69,-115],[42,-120],[58,-112],[43,-99],[74,43.5],[74.8,52.5],[104,64.6],[90.4,67.5],
    [123,28],[117,13],[109,29],[124,12],[72.1,31.7],[75.2,31.84],[62.4,109.6],[73.8,110.4],[33.6,112.4],[24,-158]].map(([x,z])=>rockSeat(x,z));
  // Some older "land" posts are now inside the widened river. The canal
  // stake bases sit at water level. Birds stand on the caps in posts.
  // Emergent stones and hunting perches along the tailwater. Reserve
  // the sheltered upstream coves for swimming birds, away from the lip.
  for(let x=-101;x>=-481;x-=19){
    const low=westEdge(x,false),high=rim(x);
    if(reachD(x,low)>0){
      rocks.push([x,.14,low+2.8]);
      posts.push([x,lowerWater+1.32,low+4.5]);
    }
    pools.push([x,upperWater,high-5.2]);
    for(const z of [low-6.8,high+8.5])if(dry(x,z))posts.push([x,floor(x,z)+1.36,z]);
  }
  for(const [x,z] of [[-517,-20],[-499,-29],[-508,-40],[-502,-7],[-520,-35],[-530,-26]])
    posts.push([x,floor(x,z)+1.4,z]);
  for(const x of [-28,-12,9,22])pools.push([x,lowerWater,-102]);
  for(const x of [-246,-222,-206]){
    const z=rim(x)-1.8;
    rocks.push(rockSeat(x,z));posts.push([x-2,upperWater+1.28,z-2]);
  }
  for(let z=-652;z< -168;z+=28){
    for(const side of [-1,1]){
      const x=outlet(z)+side*(half(z)+10.8);
      if(abs(z-(side<0?crossZ:eastZ))>10)posts.push([x,floor(x,z)+1.4,z]);
    }
    if(z>eastZ+10){
      const x=outlet(z)+sin(z)*15;
      posts.push([x,feedWater+1.2,z]);
      canalPools.push([x+6,feedWater,z+2]);
      rocks.push(rockSeat(bank(z)-3,z));
      pools.push([bank(z)-9,lowerWater,z]);
    }
  }
  const dryPosts=posts.filter(([x,,z])=>dry(x,z,.6));
  const wetPosts=posts.filter(([x,,z])=>waterDist(x,z)<=0).concat(lakeStakes);
  for(const p of wetPosts)if(p[1]<=waterAt(p[0],p[2]))p[1]=waterAt(p[0],p[2])+1.4;
  const swimmingWater=(x,z)=>!(x<5&&z>6&&z<25)&&!deckAt(x,z)&&waterDist(x,z)<-.6&&floor(x,z)<waterAt(x,z);
  const stillPools=pools.concat(canalPools,lakePools)
    .filter(([x,,z])=>swimmingWater(x,z))
    .map(([x,,z])=>[x,waterAt(x,z),z]);
  const waderRocks=rocks.concat(lakeRocks,bayRocks,rimRocks).filter(([x,,z])=>waterDist(x,z)<=0);
  // The irregular stone bar has close pairs. Use the very same cap
  // coordinates as the instanced rocks, and reserve both while hopping.
  function rockVisitors(rng=Math.random){
    if(rng()>.68)return [];
    const pairs=[];
    for(let i=0;i<waderRocks.length;i++){
      const a=waderRocks[i];
      for(let j=i+1;j<waderRocks.length;j++){
        const b=waderRocks[j];
        if(abs(a[0]-b[0])>1.68||abs(a[2]-b[2])>1.68||abs(a[1]-b[1])>.22)continue;
        const d=hypot(a[0]-b[0],a[2]-b[2]);
        if(d>1.02&&d<1.68&&a[1]>waterAt(a[0],a[2])&&b[1]>waterAt(b[0],b[2]))pairs.push([a,b]);
      }
    }
    if(!pairs.length)return [];
    const [home,next]=pairs[Math.floor(rng()*pairs.length)];
    const safe=waderRocks.filter(p=>{
      const d=hypot(p[0]-home[0],p[2]-home[2]);
      return d>6&&d<17&&abs(p[1]-home[1])<.65;
    });
    if(!safe.length)return [];
    const refuge=safe[Math.floor(rng()*safe.length)];
    return [{id:1,west:true,feeding:true,home,refuge,stones:[home,next],size:.96+.09*rng(),face:1,phase:rng()*6.28}];
  }
  const birds=(id,wet=[0,6,7,8,15,16,17,24,25,26,29].includes(id))=>!wet?dryPosts:
    id===7||id===8?stillPools:id===26||id===0?wetPosts:waderRocks;
  // A cross-sill and a broken apron just downstream of the sluice.
  // Water runs towards -Z. Reserve a clear flight corridor under the sky
  // and share the sill contacts with the geometry below.
  const shoals=[4.2,10.6].map(z=>({x:outlet(z),z,width:2*(half(z)-run)-.15}));
  function sluiceVisit(rng=Math.random){
    if(rng()>=.62)return null;
    const rand=(lo,hi)=>lo+(hi-lo)*rng();
    const a={id:6,key:'sluice-egret',phase:rand(0,6.28),size:rand(.95,1.06),
      face:-1,look:0,span:1,stretch:-.046,landed:0,trip:null};
    const channel=()=>{
      const s=shoals[rng()<.5?0:1];
      return [s.x+rand(-.42,.42)*s.width,feedWater+.015,s.z];
    };
    const rail=()=>[rand(24.8,38.2),crest+railHeight,damRails[2][2]];
    const far=()=>[rand(57,73),rand(17,23),rand(-124,-107)];
    const watch=rng()<.24;
    const billContact={},compress=.32;
    let seat=watch?rail():channel(),next=0,attempt=0,hit=false,state='waiting',last=-1;
    const initial=rng()<.58,delay=initial?0:rand(3,19);
    function settle(t){
      a.at=seat;a.trip=null;a.landed=t;a.look=t+rand(1,4);
      state=seat[1]>crest?'rail':'sill';
      next=t+(state==='rail'?rand(8,26):rand(22,62));
      attempt=t+rand(3,9);hit=rng()<.46;
    }
    function fly(t,to,leaving){
      const [x,,z]=a.at,dist=hypot(to[0]-x,to[2]-z);
      a.trip={from:a.at,to,start:t,type:'flight',duration:1+dist/10.8,rate:2.35,
        height:dist>65?12:6.8,bend:rand(-.035,.035),glide:true,departFace:a.face};
      a.face=Math.sign(to[0]-x)||1;
      next=t+a.trip.duration;state=leaving?'outbound':'inbound';
    }
    function launch(t,emit){
      if(state!=='sill'&&state!=='rail')return false;
      fly(t,far(),true);emit?.('wings',6,...a.at);return true;
    }
    function step(t,cam){
      if(last===t||state==='gone')return;
      last=t;
      if(state==='waiting'){
        if(hypot(cam.x-60,cam.z-8)>47)return;
        if(initial)settle(t);
        else{state='distant';next=t+delay}
      }
      if(state==='distant'&&t>=next){a.at=far();fly(t,seat,false)}
      if(state==='outbound'&&t>=next){state='gone';return}
      if(state==='inbound'&&t>=next)settle(t);
      if(state!=='sill'&&state!=='rail')return;
      if(hypot(cam.x-a.at[0],cam.y-a.at[1],cam.z-a.at[2])<4.8){launch(t);return}
      if(t>=next){
        if(state==='rail'||rng()<.28){
          seat=state==='rail'?channel():rail();fly(t,seat,false);
        }else launch(t);
      }else if(t>attempt+2.3){attempt=t+rand(4,13);hit=rng()<.46}
    }
    function sample(t,cam,wildlife,reduce=false){
      if(!a.at||state==='gone')return null;
      const p=wildlife.sample(6,t,a);
      if(a.trip)return p;
      // Keep the toes fixed on the apron. Project the upstream heading
      // onto the viewer's right axis, so crossing the canal reverses the
      // silhouette, never the direction of the current.
      const heading=sin(cam.yaw)+(a.at[0]-60)*.05*cos(cam.yaw);
      p.flip=(state==='sill'?heading:-heading)>0;
      if(state==='sill'){
        const dt=t-attempt;
        const dip=reduce?0:blend((dt+.43)/.43)*(1-blend((dt-.075)/.43));
        p.tilt=.907*dip;p.poseY*=1-compress*dip;
        p.water={line:feedWater,landed:dt>=0?attempt:a.landed,feed:0,dive:false,wading:true,
          strike:dip,compress,contact:dt>=0&&dt<1.3&&!reduce?billContact:null};
        p.fish=hit&&!reduce&&dt>.04&&dt<1.76?1-blend((dt-1.38)/.38):0;
        p.dx=0;p.dz=1;
      }
      return p;
    }
    return {key:a.key,step,sample,launch};
  }
  // Per outing, not per frame or station change. Both banks and the
  // housing court can be empty. Birds that do visit get independent
  // clocks, cover in real trees, and a new landing point after each flight.
  // Share the post spacing with the mesh. Keep each small flock on its
  // own span so a startled bird can never land inside another's perch.
  const canalTop=.93,railGauge=.095;
  const panelCount=(a,b)=>Math.ceil((b-a)/(a< -155?4.3:2.6));
  const vergeSeats=[];
  for(const start of [-643,-526,-413,-300,-235]){
    const end=bend[bend.findIndex(p=>p[0]===start)+1][0];
    const n=panelCount(start,end);
    vergeSeats.push(Array.from({length:n},(_,i)=>{
      const z=start+(i+.5)*(end-start)/n;
      return Object.assign([spine(z)+4.78,crest+canalTop+railGauge/2,z],{layer:'towpath'});
    }));
  }
  // Two fishing beats in the lower canal. Keep these stakes separate from
  // the free-ranging birds' random perches. One kingfisher owns both seats.
  const beats=[-570,-354].map(z=>[0,13].map((d,i)=>
    [spine(z+d)+14+i*2,feedWater+1.16+i*.19,z+d]));
  // Reuse the portal ridge tiles, canal rail and dam parapet dimensions.
  function entryBirds(rng=Math.random){
    const contacts=[],gx=spine(archZ);
    for(const k of [-1,0,1]){
      const h=crest+(k?4.77:6.76);
      for(let i=k?-1:-3;i<=(k?1:3);i++)
        contacts.push(Object.assign([gx+k*4.09+i*.89,h,archZ],{layer:'portal'}));
    }
    for(let j=0;j<6;j++){
      const z=archZ-9.5+1.38*j;
      contacts.push(Object.assign([outlet(z)-half(z)-.72,crest+.978,z],{layer:'rail'}));
    }
    const flock=Shushan.entranceFlock(plan.stations.indexOf(approach),approach,contacts,
      ()=>crest+.024,(x,z)=>abs(x-spine(z))<2.14&&walkable(x,z),1,rng);
    for(const a of flock)a.west=true;
    for(const [rail,start] of [[damRails[0],faceEast],[damRails[2],21],[damRails[1],49]]){
      if(rng()>.46)continue;
      const [left,right,z]=rail,lo=max(left+.48,start),hi=min(right-.48,lo+7.9);
      // Reserve a small margin for foot placement at either end, including
      // all alternate landing positions following a startle or a short hop.
      const branches=Array.from({length:5},(_,i)=>Object.assign(
        [lo+(hi-lo)*(i+rng()*.22)/4.22,crest+railHeight,z],{layer:'dam'}));
      const i=Math.floor(5*rng());
      flock.push({id:rng()<.58?1:4,stop:1,canopy:true,west:true,branches,
        home:branches[i],refuge:branches[(i+2)%5],size:1,face:1,phase:rng()*6.28});
    }
    for(const seats of vergeSeats){
      if(rng()>.74)continue;
      const count=seats.length>=8&&rng()<.67?2:1;
      for(let j=0;j<count;j++){
        const branches=seats.filter((_,i)=>i%count===j),k=Math.floor(rng()*branches.length);
        flock.push({id:rng()<.52?4:rng()<.77?1:273,stop:17,canopy:true,west:true,branches,
          home:branches[k],refuge:branches[(k+2)%branches.length],size:1,face:rng()<.5?-1:1,phase:rng()*6.28});
      }
    }
    for(const [home,refuge] of beats)if(rng()<.57)
      flock.push({id:0,stop:17,west:true,waterside:true,home,refuge,size:1,face:1,phase:rng()*6.28});
    return flock;
  }
  function foragers(obstacles,rng=Math.random){
    const seats=[],trees=obstacles.filter(o=>o.bark);
    const rand=(a,b)=>a+(b-a)*rng();
    let robin=false;
    function flock(side,centre,count){
      for(let i=0;i<count;i++){
        const z0=centre+(i-(count-1)/2)*2.45;
        const land=()=>{
          const z=z0+rand(-.78,.78);
          const x=side?outlet(z)+side*(half(z)-rand(1.91,2.33)):rand(49.15,51.85);
          return [x,floor(x,z)+.013,z];
        };
        const home=land();
        const cover=trees.filter(o=>side?
          (o.x-outlet(o.z))*side<0&&abs(o.z-z0)<11&&abs(canalEdge(o.x,o.z)-10)<1.3:
          o.x===53.6&&abs(o.z-z0)<9);
        if(!cover.length)continue;
        const tree=cover[Math.floor(rng()*cover.length)];
        const base=floor(tree.x,tree.z),h=(tree.bark[1]-base)/.28;
        const refuge=[tree.x+rand(-.75,.75),base+h*rand(.64,.82),tree.z+rand(-.65,.65)];
        const id=!robin&&rng()<(side?.18:.35)?273:side&&rng()<.31?1:4;
        if(id===273)robin=true;
        const roam={land,stay:away=>away?rand(22,74):rand(11,29),phase:rand(0,6.28)};
        seats.push({id,home,refuge,roam,size:rand(.93,1.05),face:rng()<.5?-1:1,feeding:true});
      }
    }
    if(rng()<.46)flock(1,rand(-69,-45),1+Math.floor(rng()*4));
    if(rng()<.4)flock(-1,rand(-55,-29),1+Math.floor(rng()*3));
    if(rng()<.52)flock(0,rand(-49,-38),1+Math.floor(rng()*3));
    return seats;
  }
  const hint=id=>Wildlife.riverHint(id);
  // Farmhouses around the southern fields, the canal and the hill.
  const newHouses=[[90,124],[97,112],[79,96],[103,136],[52,142],[104,146],[56,140],[-98,96],[-107,118],[-96,136],[116,128]];
  function chart({g,line,route,samples,px,pz,dots=true}){
    const sx=abs(px(1)-px(0)),sz=abs(pz(1)-pz(0));
    const rect=(x0,x1,z0,z1,c)=>{g.fillStyle=c;g.fillRect(px(x0),pz(z0),px(x1)-px(x0),pz(z1)-pz(z0))};
    // Fields and tree belts across the whole new map.
    for(const s of [-1,1])for(let i=0;i<(s<0?285:164);i++){
      const x=s*(35+i*2.25);
      line([[x,bounds.z0],[x,bounds.z1]],5,i%2?'#6b7a42':'#647941');
    }
    for(const {poly,crop} of fields){
      g.beginPath();for(const [x,z] of poly)g.lineTo(px(x),pz(z));
      g.fillStyle=['#737e49','#968853','#537040','#587842','#385b39','#8d874e','#607d64'][crop];
      g.fill();g.strokeStyle='#32432dcc';g.lineWidth=.8;g.stroke();
    }
    for(const [x,z] of hamlets)for(const s of [-1,1])for(const t of [-1,1]){
      const [u,v]=cottage(x,z,s,t);
      rect(u-6,u+6,v-3.5,v+3.5,'#c19673');
    }
    // 淠河: widened reach, broad lake mouth and 丰源湖.
    const river=samples(-300,68,z=>[-westBank(z),z]).concat(samples(-300,68,z=>[bank(z),z]).reverse());
    g.beginPath();for(const [x,z] of river)g.lineTo(px(x),pz(z));g.fillStyle='#226374';g.fill();
    const through=samples(bounds.z0,bounds.z1,z=>[riverLeft(z),z])
      .concat(samples(bounds.z0,bounds.z1,z=>[riverRight(z),z]).reverse());
    g.beginPath();for(const [x,z] of through)g.lineTo(px(x),pz(z));g.fillStyle='#226374';g.fill();
    const mouth=[];
    for(let z=68;z<=82;z+=1)mouth.push([mouthC(z)-mouthW(z),z]);
    for(let z=82;z>=68;z-=1)mouth.push([mouthC(z)+mouthW(z),z]);
    g.beginPath();for(const [x,z] of mouth)g.lineTo(px(x),pz(z));g.fillStyle='#226374';g.fill();
    // Long narrow cut, intake forebay and upstream park reach.
    g.beginPath();g.moveTo(px(-495),pz(25));
    for(let x=-495;x<=-80;x+=2)g.lineTo(px(x),pz(rim(x)));
    g.lineTo(px(-80),pz(25));g.fillStyle='#226374';g.fill();
    const cut=samples(bounds.z0,20,z=>[outlet(z)-half(z),z]).concat(samples(bounds.z0,20,z=>[outlet(z)+half(z),z]).reverse());
    g.beginPath();for(const [x,z] of cut)g.lineTo(px(x),pz(z));g.fillStyle='#255e69';g.fill();

    rect(37,66,20,33,'#2a7f84');
    const canal=[];
    for(let z=24;z<=bounds.z1;z+=1)canal.push([canalC(z)-canalW(z),z]);
    for(let z=bounds.z1;z>=24;z-=1)canal.push([canalC(z)+canalW(z),z]);
    g.beginPath();for(const [x,z] of canal)g.lineTo(px(x),pz(z));g.fillStyle='#2a7f84';g.fill();
    g.beginPath();for(let i=0;i<96;i++){const [x,z]=lake.point(i*PI/48);g.lineTo(px(x),pz(z))}g.fillStyle='#226374';g.fill();
    // 九公寨 contours.
    for(const k of [1,.72,.44]){
      g.beginPath();g.ellipse(px(HILL.x),pz(HILL.z),HILL.rx*k*sx,HILL.rz*k*sz,0,0,2*PI);
      g.fillStyle=k===1?'#5d7a4a':k===.72?'#6d8a51':'#7d9a59';g.fill();
    }
    // Ring footpath, connectors, bridges and pier.
    const ring=[];for(let i=0;i<=96;i++){const a=i*PI/48;ring.push(lake.point(a,.975))}
    route(ring);
    for(const pts of SOUTH_CONN)route(pts);
    route([[-27.5,81.2],[3.5,81.2]]);route([[-12,81.2],[-12,93.8]]);
    // Bank walks, street, canal promenade, forebay path and the hill trail.
    route(farRoad);route(eastRim);route(EAST_LOW);route(STRIP);route(EAST_CANAL);route(FOREDECK);
    route(samples(crossZ,16,z=>[spine(z),z]));
    const eastLane=z=>[outlet(z)+half(z)+5.5,z];
    route(samples(eastZ,forkZ,eastLane));
    line(samples(forkZ,16,eastLane),2.6,'#c4bb99');
    for(const [x,z] of courts)rect(x-6.5,x+6.5,z-4,z+4,'#d4b394');
    for(const [x,z] of eastHomes)rect(x-3.6,x+3.6,z-5.2,z+5.2,'#e4a18a');
    for(const [x,z] of village)rect(x-3,x+3,z-4,z+4,'#dfaa84');
    route(survey.levee);
    for(const bridge of [survey.riverBridge,survey.canalBridge]){
      route(bridge);line(bridge,5,'#f8b451');
    }
    rect(spine(archZ)-4,spine(archZ)+4,archZ-1,archZ+1,'#f1e5cb');
    rect(41,49,-23,-10,'#e1d5b4');
    rect(70,107,24,33,'#d0c6aa');
    rect(84,109,9,15,'#92999a');
    route(ENTRY);route(eastRoad);
    rect(112,114,13,27,'#f3e6c9');
    rect(74,100,66,86,'#d0c6aa');
    rect(tower.x-6,tower.x+6,tower.z-6,tower.z+6,'#925f48');
    route(HILL_LOOP);route(HILL_SPUR);route(WANGHE);
    for(const pts of NORTH_CONN)route(pts);
    for(const pts of access)route(pts);
    // The overview and minimap use the same skewed footprints as the
    // channel, grassy cores and exposed shoals in the scene.
    for(const bar of bars)for(const r of [.93,.53]){
      g.beginPath();
      for(let i=0;i<24;i++){
        const [x,z]=barPoint(bar,i*PI/12,r);
        g.lineTo(px(x),pz(z));
      }
      g.fillStyle=r>.6?'#c4ac82':bar[1]< -95?'#b8ac78':'#879452';g.fill();
    }
    const start=mainFace.x-mainFace.width/2,end=start+mainFace.width;
    rect(start,end,9,20,'#68abb5');
    rect(start,end,9.1,9.9,'#d5eeeb');
    for(let x=start+2;x<end;x+=6)line([[x,10],[x,19.5]],1,'#b0cfcd');
    g.beginPath();
    for(let z=sill.toe;z<=sill.head;z++)g.lineTo(px(channelL(z)),pz(z));
    for(let z=sill.head;z>=sill.toe;z--)g.lineTo(px(channelR(z)),pz(z));
    g.fillStyle='#357e86';g.fill();
    line(samples(-15,16,z=>[channelR(z),z]),2,'#dbd1b6');
    // Dam, 进水闸, the bridges and the long dike.
    rect(end,73.4,16.06,23.94,'#c3bca3');
    for(const z of [17,23])route([[end+1,z],[73,z]]);
    const wings=[[24,21.9],[40,18.4],[70,21.9]];
    line(wings,4*sz,'#fff8de');
    line(wings,1.6*sz,'#7e9ba1');
    for(const [x,z] of wings)rect(x-1.62,x+1.62,z-2,z+2,'#fcf9ed');
    for(const bank of [island,spur]){
      g.beginPath();
      for(const [z,l] of bank)g.lineTo(px(l),pz(z));
      for(const [z,,r] of [...bank].reverse())g.lineTo(px(r),pz(z));
      g.fillStyle='#899957';g.fill();
    }
    line([[13.7,-4],[10.4,-15]],2,'#d5d3c1');
    route([[14,23],[14,37]]);
    rect(11.5,16.5,34,40,'#90563a');
    rect(sill.left,sill.right,sill.toe,sill.lip,'#9bd7d7');
    rect(sill.left,sill.right,sill.toe-.7,sill.toe+.3,'#fbf1cf');
    route([[43,33.5],[68.4,33.5]]);
    for(const z of [50,72])route([[z===50?44:45.5,z],[EAST_CANAL[(z-24)/2][0],z]]);
    route([[38,-114],[38,-93],[38,-74],[bank(-68)+4,-68]]);
    rect(38,78,-126,-110,'#b6ad90');
    rect(46,70,-140,-126,'#8a7a62');
    rect(16,28,133,142,'#a58d6a');
    // Houses, then station dots.
    for(const s of [-1,1])for(const [x,z] of houses)if(x*s>0)line([[x-3,z],[x+3,z]],22,'#b67b52');
    for(const [x,z] of newHouses)line([[x-3,z],[x+3,z]],22,'#b67b52');
    if(dots)for(const s of plan.stations){
      g.beginPath();g.arc(px(s.x),pz(s.z),13,0,2*PI);g.fillStyle='#26312c';g.fill();
      g.lineWidth=4;g.strokeStyle='#ffdc91';g.stroke();
    }
  }
  const houses=[[-517,-12],[-505,-14],[-501,-24],[-519,-30],[-504,-34],[-533,-18],[-517,-40],
    [127,-62],[129,-52],[123,-74],[128,-85],[130,-34],[48,39],[129,-43],[124,-25],[118,-16]];
  // Separate courts leave gaps in the tree line facing the entrance road.
  const courts=[[94,-597],[107,-574],[72,-512],[79,-498],[58,-402],[52,-383],
    [257,-281],[268,-266],[231,-104],[227,-82]];
  const eastHomes=[[119,-86,2],[111,-71,3],[115,-57,3],[121,-43,4],[116,-28,3],[107,-16,2]];
  // Scenic planting and farm plots, in game coordinates. The same parcel
  // corners drive the overview, field texture and rows of orchard trees.
  const hamlets=[
    [-594,-534],[-552,-362],[-620,-188],[-578,-67],[-594,92],
    [73,-943],[177,-828],[300,-456],[197,-152],[201,83],[138,203]
  ];
  // A shared footprint keeps the roof, yard shade and chart together.
  // Vary the setbacks on each side of the lane without moving its centre.
  function cottage(x,z,s,t){
    const a=.054*x+.083*z+s*1.7+t*2.3;
    return [x+s*(12+2.4*sin(a)),z+t*(8.8+1.8*cos(a*3))];
  }
  function plots(){
    const out=[];
    // Each block follows a gently skewed pair of boundaries. Narrow paths
    // between blocks meet the local road; leave the centre of each yard open.
    function block(x,z,w,d,cols,rows,skew){
      const end=z+d;
      for(let j=0;j<rows;j++){
        const a=z+j*d/rows,b=min(end,a+d/rows);
        let left=x;
        for(let i=0;i<cols;i++){
          const right=x+(i+1)*w/cols+(i+1===cols?0:sin(a+i*17)*w/cols*.24);
          const point=(u,v)=>[u+(v-z)*skew,v];
          const poly=[point(left,a),point(right,a),point(right,b),point(left,b)];
          left=right;
          const cx=(poly[0][0]+poly[2][0])/2,cz=(a+b)/2;
          if(hamlets.some(([u,v])=>abs(u-cx)<(right-left)/2+23&&abs(v-cz)<(b-a)/2+22))continue;
          out.push({poly,cx,cz,crop:(i+j*3+out.length)%7,rows:i%3!==0});
        }
      }
    }
    block(-761,-748,144,130,4,4,.34);
    block(-756,-602,213,350,5,9,.035);
    block(-735,-238,190,224,5,6,-.09);
    block(-733,39,181,244,4,6,.15);
    block(18,-1060,215,131,5,4,.27);
    block(92,-919,135,111,4,4,.25);
    block(53,-691,86,72,3,3,.25);
    block(58,-561,66,44,3,2,.09);
    block(54,-485,48,61,2,3,.08);
    block(160,-260,65,81,3,4,.045);
    block(142,-127,94,109,4,5,.02);
    block(153,43,79,106,3,4,-.06);
    block(106,169,103,104,4,4,-.16);
    return out;
  }
  const fields=plots();
  const farmPaths=[
    [[-501,-511],[-559,-511],[-590,-520],[-683,-520]],
    [[-501,-340],[-555,-340],[-633,-332],[-681,-341]],
    [[-501,-164],[-600,-164],[-682,-157]],
    [[-509,-102],[-554,-101],[-584,-86],[-661,-82]],
    [[-509,-21],[-547,10],[-556,58],[-586,73],[-601,131],[-576,202]],
    [[-16,-924],[44,-924],[88,-923],[136,-911],[185,-854],[204,-767]],
    [[244,-413],[280,-431],[315,-434]],
    [[263,-166],[222,-174],[199,-172],[170,-142]],
    [[173,20],[185,49],[183,93],[159,136],[136,182],[109,194]],
    [[260,15],[273,42],[288,59],[323,60]],
    [[197,249],[183,262],[154,253],[150,220],[136,182]],
    [[70,145],[88,157],[104,174],[109,194]],
    [[96,-711],[111,-685],[140,-614],[121,-588],[spine(-591),-591]],
    [[79,-411],[spine(-413),-413]]
  ];
  // The three strips share one repeatable 14 m tile. Keep a dirt margin
  // either side of a strip so the mip levels don't bleed onto the next one.
  function paving(season){
    const c=document.createElement('canvas'),w=matchMedia('(pointer:coarse)').matches?512:1024;
    c.width=w;c.height=1024;
    const g=c.getContext('2d'),pixels=g.createImageData(w,1024),data=pixels.data;
    let seed=239567;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    // Fine aggregate, worn tyre tracks and darkening towards the gutter.
    if(data instanceof Uint8ClampedArray){
      const surface=Array.from({length:w},(_,i)=>{
        const u=i/w,path=u>=.5,paver=u>=.79;
        const r=abs(paver?(u-.895)/.105:path?(u-.645)/.145:(u-.25)/.25);
        const change=path?0:7*cos(r*10)+4*sin(r*19);
        return [path?(paver?143:162):107,change-28*blend((r-.68)/.32),
          path?(paver?-13:-6):1,path?(paver?-27:-15):0];
      });
      for(let i=0,k=0;i<1024;i++)for(let x=0;x<w;x++){
        const [base,shade,green,blue]=surface[x];
        const v=base+shade+(rand()+rand()-1)*33+(rand()<.046?(rand()-.5)*98:0);
        data[k++]=v;data[k++]=v+green;data[k++]=v+blue;data[k++]=255;
      }
      g.putImageData(pixels,0,0);
    }
    g.scale(w/1024,1);
    function line(a,b,u,v,color,width){
      g.beginPath();g.moveTo(a,b);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=color;g.stroke();
    }
    // Expansion joints, flagstones and small, branching cracks.
    for(let i=0;i<8;i++){
      line(512,i*128,809,i*128+1,'#3937317a',1.45);
      line(512,i*128+2,809,i*128+3,'#eee4ce52',1.05);
    }
    for(let j=0;j<32;j++)for(let i=0;i<4;i++){
      const x=809+i*54,y=j*32-16*(i%2);
      g.fillStyle=j%3?'#28251d24':'#e5d2ad25';
      g.fillRect(x+1,y+1,53,31);g.strokeStyle='#36261555';g.lineWidth=1;g.strokeRect(x,y,54,32);
    }
    for(let i=0;i<43;i++){
      let x=rand()*802,y=rand()*1024;
      for(let j=0;j<11;j++){
        const u=x+rand()*10-3,v=y+rand()*8-3;
        line(x,y,u,v,'#30292461',.38+rand()*.88);x=u;y=v;
      }
    }
    const litter=[
      ['#87713f','#66723b','#a78e50','#775437'],
      ['#977640','#646b37','#b59b5d','#765439'],
      ['#b95f28','#d89c3a','#915132','#d9af58'],
      ['#775537','#826347','#ab8d68','#716044']
    ][season];
    function fallen(x,y,r){
      g.save();g.translate(x,y);g.rotate(rand()*6.28);g.scale(r,r*(.32+rand()*.33));
      for(let layer=0;layer<2;layer++){
        const color=layer?litter[Math.floor(rand()*4)]:'#2823199e';
        g.translate(layer?-.09:.09,layer?-.28:.28);
        g.beginPath();g.moveTo(-1,0);g.quadraticCurveTo(-.16,-1.82,1,-.16);
        g.quadraticCurveTo(.24,1.74,-1,0);g.fillStyle=color;g.fill();
      }
      line(-1.28,0,.79,-.13,'#e4bc789c',.125);
      g.restore();
    }
    for(let i=0;i<[157,129,344,222][season];i++){
      const [a,b]=[[15,497],[522,799],[821,1012]][i%3];
      const x=rand()<.17?a+rand()*(b-a):(rand()<.5?a+rand()**2*67:b-rand()**2*67),y=rand()*1024;
      for(let j=0;j<1+rand()*5;j++){
        const u=x+rand()*32-16,v=y+rand()*44-22;
        if(u>a-4&&u<b+4)fallen(u,v,3.3+rand()*6);
      }
    }
    const t=new T.CanvasTexture(c);
    t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    return t;
  }
  // All solids retain the same instanced opaque pass. World-space weathering
  // continues across seams, while road markings follow local cross sections.
  function finishBanks(material,tiles,cover,field,soil,finishMap){
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{valleyCover:{value:cover},pavingMap:{value:tiles},gritMap:{value:field},vergeMap:{value:soil},finishMap:{value:finishMap}});
      const vars='varying vec3 vSite; varying vec3 vPave;\n';
      shader.vertexShader=vars+'attribute float finish;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vSite=(instanceMatrix*vec4(position,1.)).xyz;
        float across=finish==4.?position.z:position.x;
        float along=finish==4.?dot(vSite.xz,normalize(instanceMatrix[0].xz)):vSite.z;
        if(finish==3.&&abs(instanceMatrix[2].z)<.01)along=vSite.x;
        vPave=vec3(across,along/14.,finish);
        if(finish>=6.)vPave.xy=position.zy;
        if(finish==9.&&abs(instanceMatrix[2].z)<.5)vPave.x=position.x;
        if(finish>=10.)vPave.x=abs(normal.z)>.5?position.x:position.z;
        if(finish==10.&&abs(normal.y)>.5)vPave.y=1.;
        if(finish==15.)vPave.xy=abs(instanceMatrix[2].y)>.01?vSite.xz:vSite.zx;
        if(finish==16.&&abs(normal.x)*length(instanceMatrix[2].xyz)+abs(normal.z)*length(instanceMatrix[0].xyz)<.48)
          vPave.x=.5;
        if(finish==17.&&abs(normal.y)<.5)vPave.z=12.;
        if(finish==18.)vPave.xy=vec2(position.x,abs(normal.y)>.5?position.z:position.y);
        // One box per run, with local X along the grain. Preserve the
        // count and exact length of the boards at the T junction.
        if(finish==19.){
          if(normal.y>.5)vPave.xy=vec2(position.x,(position.z+.5)*floor(length(instanceMatrix[2].xyz)/.225+.5));
          else vPave.z=0.;
        }
        if(finish==12.&&abs(normal.y)>.5)
          vPave.x=length(instanceMatrix[0].xyz)<length(instanceMatrix[2].xyz)?position.x:position.z;`);
      shader.fragmentShader=vars+`uniform sampler2D valleyCover,pavingMap,gritMap,vergeMap,finishMap;
        `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 ground=vSite.xz;
        float patches=texture2D(gritMap,ground*.0025).r;
        float grit=texture2D(gritMap,(ground+vSite.y*vec2(.31,.94))*.071).r;
        diffuseColor.rgb*=.84+.18*grit+.14*patches;
        float kind=floor(vPave.z+.5);
        // Keep fine detail in the shared opaque pass. Bark, wet concrete
        // and recessed window frames use the existing instance coordinates.
        if(kind==6.){
          float grain=texture2D(gritMap,ground*.63+vSite.y*vec2(.003,.018)).r;
          float root=smoothstep(-.32,-.07,vPave.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.052,.041),.36)
            *(.36+.73*grain+.49*grit)*(.54+.46*root);
        }else if(kind==7.){
          float level=vSite.y-${feedWater.toFixed(2)};
          float moss=1.-smoothstep(.02,.76,level-.32*grit-.28*patches);
          float stain=texture2D(gritMap,vec2(ground.y*.053,level*.004)).r;
          float edge=abs(fract(ground.y/4.2)-.5);
          float seam=1.-smoothstep(.002,.006+fwidth(edge),edge);
          diffuseColor.rgb*=mix(vec3(.99,.98,.94),vec3(.32,.48,.37),moss)
            *(.72+.26*stain+.22*grit-.24*seam);
        }else if(kind==8.){
          vec4 chalk=texture2D(finishMap,vec2(ground.x+.91*ground.y,vSite.y)*.31);
          float lintel=smoothstep(.28,.50,vPave.y);
          float damp=1.-smoothstep(-.46,-.32,vPave.y+.056*chalk.r);
          diffuseColor.rgb*=.50+.07*grit+.46*chalk.r+.31*chalk.g+.12*chalk.a
            -(.23+.21*chalk.b)*lintel-(.12+.18*chalk.b)*damp;
        }else if(kind==9.){
          float frame=max(abs(vPave.x),abs(vPave.y));
          float bar=min(abs(vPave.y-.19),abs(vPave.x));
          float trim=max(smoothstep(.445,.47,frame),1.-smoothstep(.009,.026,bar));
          diffuseColor.rgb=mix(diffuseColor.rgb*(.64+.68*grit+.48*vPave.y),vec3(.32,.31,.26),trim);
        }else if(kind==10.){
          // Drip lines under copings and a darker splash zone at the pier
          // feet. World coordinates keep the grain continuous across bays.
          bool slab=vPave.y>.5;
          vec2 uv=slab?ground:vec2(ground.x+ground.y*.87,vSite.y);
          vec4 wash=texture2D(finishMap,uv*.25);
          float runoff=slab?0.:smoothstep(.03,.5,vPave.y)*(.1+.19*wash.b);
          float base=1.-smoothstep(-.49,-.31,vPave.y+.08*(wash.r-.5));
          float lichen=1.-smoothstep(5.72,6.95,vSite.y-.4*wash.r);
          diffuseColor.rgb*=vec3(.75+.29*wash.r+.18*wash.g+.106*wash.a-runoff-.21*base)
            *mix(vec3(1.),vec3(.48,.56,.43),lichen);
        }else if(kind==11.){
          // Window rebates, metal transoms and softly varying reflected sky.
          vec2 q=vPave.xy;
          float frame=max(abs(q.x),abs(q.y)),m=abs(q.y-.19);
          float w=min(.025,fwidth(q.y));
          float rim=max(smoothstep(.448,.469,frame),1.-smoothstep(.012,.019+w,m));
          vec4 haze=texture2D(finishMap,vec2(ground.x+ground.y,vSite.y)*.10);
          float sky=smoothstep(-.49,.32,q.y+.25*(haze.r-.5));
          vec3 pane=diffuseColor.rgb*(.57+.57*sky+.17*haze.b+.12*grit);
          pane+=vec3(.12,.127,.12)*smoothstep(.22,.43,q.y);
          diffuseColor.rgb=mix(pane,vec3(.077,.104,.116)*(.86+.26*haze.g),rim);
        }else if(kind==12.){
          vec2 q=vPave.y>.499?ground:vec2(ground.x+ground.y,vSite.y);
          vec4 stone=texture2D(finishMap,q*.64);
          float edge=smoothstep(.405,.5,abs(vPave.x));
          diffuseColor.rgb*=.52+.35*stone.r+.46*stone.g+.25*stone.a-.23*edge;
        }else if(kind==13.||kind==14.){
          vec4 chips=texture2D(finishMap,ground*.57);
          float sun=smoothstep(1.08,2.26,abs(ground.y-19.94))*.24+.76;
          sun=mix(1.,sun,smoothstep(21.,25.,ground.x));
          diffuseColor.rgb*=sun*(.44+.52*chips.g+.27*chips.r+.20*chips.a);
          if(kind==14.){
            vec2 q=ground*vec2(2.32,4.6);
            q.x+=.5*mod(floor(q.y),2.);
            vec2 d=abs(fract(q)-.5);
            vec2 aa=min(fwidth(ground*vec2(2.32,4.6)),vec2(.5));
            vec2 grout=smoothstep(vec2(.47)-aa*.5,vec2(.50)+aa*.5,d);
            diffuseColor.rgb*=1.-.31*max(grout.x,grout.y)*(1.-smoothstep(.12,.48,aa.y));
          }
        }else if(kind==15.){
          // Glazed tile channels aligned to the roof slope. Fade each
          // course before it becomes subpixel through the long lens.
          vec2 q=vPave.xy*vec2(5.4,3.25),aa=fwidth(q);
          vec2 d=abs(fract(q)-.5);
          vec2 seam=smoothstep(vec2(.36,.40),vec2(.5),d)*(1.-smoothstep(.15,.55,aa));
          diffuseColor.rgb*=(.71+.49*grit+.45*seam.x-.42*seam.y);
        }else if(kind==16.){
          vec2 q=abs(vPave.xy);
          vec4 grain=texture2D(finishMap,vec2(ground.x+ground.y,vSite.y)*vec2(.46,.28));
          float stile=max(smoothstep(.39,.43,q.x),1.-smoothstep(.025,.052,q.x));
          float rail=max(smoothstep(.41,.445,q.y),1.-smoothstep(.027,.05,abs(q.y-.13)));
          float seam=1.-smoothstep(.004,.016,q.x);
          float latch=1.-smoothstep(.018,.029,length((vec2(q.x,vPave.y)-vec2(.096,-.035))*vec2(.7,1.)));
          diffuseColor.rgb*=.12+.47*grain.r+.66*grain.b+.15*grain.g+.42*max(stile,rail)-.45*seam;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.38,.14),latch);
        }else if(kind==17.){
          vec2 q=ground*vec2(1.25,2.0);
          vec2 aa=fwidth(q);
          q.x+=.5*mod(floor(q.y),2.);
          vec2 d=abs(fract(q)-.5);
          vec2 seam=smoothstep(vec2(.477)-aa*.45,vec2(.50)+aa*.45,d)*(1.-smoothstep(.14,.52,aa));
          vec4 chips=texture2D(finishMap,ground*.42);
          diffuseColor.rgb*=.43+.46*chips.g+.36*chips.r+.19*chips.a-.34*max(seam.x,seam.y);
        }else if(kind==18.){
          vec2 uv=vPave.xy;
          vec4 wood=texture2D(finishMap,vec2(uv.y*.54,uv.x*.84)+vec2(vSite.y*.164,ground.x+ground.y)*.64);
          float screw=1.-smoothstep(.004,.009,length(vec2(abs(uv.x)-.378,uv.y*.087)));
          diffuseColor.rgb*=.29+.80*wood.b+.38*wood.r+.32*wood.a;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.066,.047),screw);
        }else if(kind==19.){
          // The same weathering texture as the bench slats, rotated so
          // fibres run across the path. Fade joints and nail heads first.
          vec2 q=vPave.xy,aa=fwidth(q);
          float row=floor(q.y),t=fract(q.y),u=abs(q.x);
          vec4 grain=texture2D(finishMap,vec2(.31*q.y,q.x*1.13+row*.173));
          float seam=smoothstep(.445-aa.y*.25,.5+aa.y*.25,abs(t-.5))*(1.-smoothstep(.15,.64,aa.y));
          float rim=smoothstep(.32,.5,u);
          float pin=1.-smoothstep(.003,.006,length(vec2(u-.364,(t-.5)*.076)));
          float timber=.49+.47*grain.b+.27*grain.r+.20*grain.a+.12*grit-.22*rim+.11*fract(row*.618);
          diffuseColor.rgb*=timber*(1.-.61*seam-.73*pin*(1.-smoothstep(.0015,.008,aa.x)));
        }else if(kind==20.){
          // Streaks on the lacquer follow the post. Exposed timber shows
          // chiefly near the stone shoes, sheltered paint stays darker.
          vec4 paint=texture2D(finishMap,vec2(ground.x+.82*ground.y,vSite.y)*vec2(.69,.36));
          float wear=smoothstep(.59,.78,paint.b*.48+paint.r*.31+paint.a*.21-.38*(vPave.y+.25));
          diffuseColor.rgb*=.53+.43*paint.b+.33*paint.g+.19*paint.r;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.143,.067,.028),wear*.67);
        }else if(kind>.5){
          float u=kind==2.?.645+.266*vPave.x:kind==3.?.895+.189*vPave.x:.25+.467*vPave.x;
          vec3 p=texture2D(pavingMap,vec2(u,vPave.y)).rgb;
          vec4 canopy=texture2D(valleyCover,(ground*vec2(1.,-1.)+vec2(900.,360.))/1536.);
          float shade=canopy.a*(1.-smoothstep(.19,.37,canopy.g));
          float sun=1.-shade*(.72-.33*smoothstep(.41,.73,grit*.63+patches*.37));
          if(kind<4.5)diffuseColor.rgb=p*p*.9;
          else {
            vec3 soil=texture2D(vergeMap,ground*.22).rgb;
            diffuseColor.rgb*=.32+soil*1.26+.32*grit;
          }
          if(kind==1.){
            // Offset drains on the two shoulders. Draw the recesses and
            // grate slots in the existing road pass, including on bends.
            float edge=abs(vPave.x);
            float run=abs(fract((vSite.z+sign(vPave.x)*6.)/31.)-.5)*31.;
            float dirt=smoothstep(.34,.5,edge)*smoothstep(.24,.66,patches+grit*.22);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.122,.092,.056),dirt*.52);
            if(edge>.427&&edge<.493&&run<.34){
              float slot=step(.438,edge)*step(edge,.481)*step(run,.28)*step(.52,fract(run*14.));
              diffuseColor.rgb*=.54-.33*slot;
            }
          }
          diffuseColor.rgb*=sun*(.71+.25*grit+.33*patches);
        }`);
    };
  }
  function landCover(season,obstacles,shrubShadows){
    const canvas=document.createElement('canvas');
    const n=matchMedia('(pointer:coarse)').matches?1024:1536;
    canvas.width=canvas.height=n;
    const g=canvas.getContext('2d');
    g.setTransform(n/1536,0,0,n/1536,900*n/1536,1176*n/1536);
    function line(chain,tint,width){
      g.beginPath();
      for(const [x,z] of chain)g.lineTo(x,z);
      g.strokeStyle=tint;g.lineWidth=width;g.stroke();
    }
    const cropColors=[
      ['#949e53','#a9a853','#859555','#ccb54e','#628053','#8da154','#8ea67f'],
      ['#909f4d','#b0a954','#708649','#629855','#527249','#bac47b','#81aa98'],
      ['#ce973d','#ac703e','#d8ae49','#abc14e','#648149','#cba573','#928569'],
      ['#8f7c61','#c6b490','#adb193','#747e5c','#537959','#96765e','#829080']
    ][season];
    g.lineJoin='round';
    for(const {poly,crop,rows} of fields){
      const [a,b,c,d]=poly;
      g.beginPath();
      for(const p of poly)g.lineTo(...p);
      g.closePath();g.fillStyle=cropColors[crop];g.fill();
      g.strokeStyle='#50583d';g.lineWidth=2.4;g.stroke();
      const count=Math.floor((rows?b[0]-a[0]:d[1]-a[1])/2.9);
      const lerp=(p,q,r)=>[p[0]+(q[0]-p[0])*r,p[1]+(q[1]-p[1])*r];
      for(let i=1;i<count;i++){
        const t=i/count;
        line(rows?[lerp(a,b,t),lerp(d,c,t)]:[lerp(a,d,t),lerp(b,c,t)],'#39462a40',.85);
      }
      line([a,b,c,d,a],'#c1a668',.85);
    }
    for(const p of farmPaths){
      line(p,'#796543',5.1);line(p,'#dfbe8f',3.65);
    }
    for(const [x,z] of hamlets){
      g.fillStyle='#cbbb9f';g.fillRect(x-21,z-14,42,28);
      for(const t of [-1,1])for(const s of [-1,1]){
        const [u,v]=cottage(x,z,s,t);
        g.fillStyle='#625a48';g.fillRect(u-5,v-2,14,8.5);
        g.fillStyle='#678447';g.fillRect(u-5,v+5*t-1,10,2);
      }
      line([[x,z-21],[x,z+22]],'#c4af88',4.5);
      line([[x-22,z],[x+22,z]],'#c4af88',4.2);
    }
    for(const [x,z] of courts){
      g.fillStyle='#a09072';g.fillRect(x-9,z-6,18,13);
      line([[x-9,z+6],[x+9,z+6]],'#c6b490',2.3);
    }
    for(const [x,z] of eastHomes){
      g.fillStyle='#514e40b8';g.fillRect(x-4.2,z-5.6,9,12);
    }
    // Bake dappled shade beneath outlying tree belts beyond the shadow map.
    const stain=document.createElement('canvas');stain.width=stain.height=32;
    const ctx=stain.getContext('2d'),fade=ctx.createRadialGradient(16,16,0,16,16,16);
    fade.addColorStop(0,'#182723c7');fade.addColorStop(.54,'#24392799');fade.addColorStop(1,'#26302200');
    ctx.fillStyle=fade;ctx.fillRect(0,0,32,32);
    for(const o of obstacles)if(o.crown||o.bark){
      const r=o.crown?o.crown*.83:max(2.4,(o.r-.037)*31);
      g.drawImage(stain,o.x-r*.75,o.z-r*.83,r*2,r*2);
    }
    for(const [x,z,r] of shrubShadows)g.drawImage(stain,x-r,z-r,2*r,2*r);
    return new T.CanvasTexture(canvas);
  }
  // Use an independent sequence. Neither season nor graphics quality may
  // move the collision footprints or re-roll existing birds and perches.
  function countryside({box,add,tree,obstacles,level},season){
    let seed=0x57ca;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const jitter=n=>n*(2*rand()-1);
    // Keep the two new belts, the village yards and the existing trees apart.
    const busy=new Set();
    const key=(x,z)=>Math.floor(x/4)*1024+Math.floor(z/4);
    for(const o of obstacles)busy.add(key(o.x,o.z));
    const hedges=[0x8bbf56,0x609957,0xd09c41,0x898052];
    const crowns=[0x427b53,0x265e4c,0x66923d,0x95ae4b,0x4b8b52];
    const shrubShadows=[];
    function hedge(x,y,z,h,tint=hedges[season]){
      const a=rand()*PI;
      if(y>0&&x>0&&z<16&&z> -675){
        if(eastHomes.some(([u,v])=>abs(z-v)<1.25&&x<u&&x>u-15))return;
        shrubShadows.push([x,z,max(1.45,h*1.24)]);
      }
      for(let i=0;i<3;i++)add('spray',x,y+h*.42,z,h*1.85,h*1.36,1,tint,a+i*PI/3,i*.54-.25);
    }
    function sapling(x,z,h,style=0){
      if(!dry(x,z,3)||road(x,z)<3.9||busy.has(key(x,z)))return;
      if(hamlets.some(([u,v])=>abs(x-u)<22&&abs(z-v)<13))return;
      if(farmPaths.some(p=>p.some(([u,v],i)=>i&&segDist(x,z,...p[i-1],u,v)<3)))return;
      // The intakes, staked pools, gate and lookout have bespoke sightlines.
      if(z> -180&&z<151&&x> -542&&x<143)return;
      if(hypot(x+497.5,z+290)<6||plan.stations.some(s=>(s.x-x)**2+(s.z-z)**2<64))return;
      const y=floor(x,z);
      busy.add(key(x,z));
      level(y);
      tree(x,z,h,crowns[Math.floor(rand()*crowns.length)],style===1?'orchard':'woods');
      level(0);
      if(style!==1&&rand()<.36)hedge(x+1.3,y-.18,z-.4,h*.23);
    }
    // White plaster homes, gable ends, tiled roof slopes and a common lane.
    // Room for a rider through the middle, courtyards open on the south.
    for(const [x,z] of hamlets){
      for(const s of [-1,1])for(const t of [-1,1]){
        const [u,v]=cottage(x,z,s,t),y=floor(u,v);
        const wall=rand()<.55?0xeee5d1:0xdac7a6,glass=rand()<.6?0x486674:0x374957;
        if(!dry(u,v,10)||road(u,v)<9)continue;
        const w=9.8+rand()*3,h=sin(u*1.62+v)>t*.46?6.2:3.5;
        const c=[0x434e58,0x5c6164,0xa24732,0x844438][Math.floor(rand()*4)];
        level(y);
        box(u,h*.5-.37,v,w,h+.74,6.4,wall);
        // The paired facades share a single through-beam for each window
        // band and pilaster.
        for(const side of [-1,1]){
          box(u,h+.59,v+side*1.78,w+1.14,.24,3.98,c,0,side*.35);
          box(u,1.16,v+side*3.32,1.65,2.32,.15,0x583932);
          box(u,2.51,v+side*3.61,2.14,.14,1.04,c,0,side*.16);
        }
        for(let j=1.72;j<h;j+=2.87){
          box(u,j,v,w-1.16,1.32,6.52,glass);
          box(u,j,v-.54,w+.12,1.32,2.18,glass);
        }
        for(const dx of [-.26,0,.26])box(u+dx*w,h*.5,v,.32,h,6.62,0xece1cd);
        box(u,.24,v,w+.16,.5,6.53,0x808277);
        add('gable',u,h,v,w-.06,2.34,6.4,wall);
        box(u,h*.5,v-.54,w+.16,h,.11,0xe9dfca);
        box(u,h+1.31,v,w+1.32,.23,.29,c);
        for(let i=0;i<4;i++)for(const side of [-1,1])
          obstacles.push({x:u+(i-1.5)*w*.25,z:v+side*1.64,r:1.74});
        level(0);
      }
      for(let j=0;j<17;j++){
        const s=j%2?1:-1;
        sapling(x+s*(24+rand()*8),z+jitter(22),6+rand()*6);
      }
    }
    // Orchard rows, stands of tall poplar and clumps behind the houses.
    for(const {poly,crop} of fields)if(crop===4){
      const [a,b,,d]=poly;
      for(let v=3;v<d[1]-a[1]-2;v+=7)for(let u=4;u<b[0]-a[0]-2;u+=7)
        sapling(a[0]+u+v*(d[0]-a[0])/(d[1]-a[1])+jitter(.65),a[1]+v+jitter(.6),4+rand()*2,1);
    }
    for(let i=0;i<360;i++){
      const z=-722+rand()*520,x=bank(z)+12+rand()*(spine(z)-bank(z)-27);
      if(courts.some(([u,v])=>abs(u-x)<10&&abs(v-z)<7))continue;
      if(sin(z*.086+x*.052)+.6*cos(x*.18+z*.021)>.13)sapling(x,z,6+rand()*8);
    }
    for(const [x,z] of courts)for(let i=0;i<14;i++){
      const a=i*.71,r=13+rand()*6;
      sapling(x+r*sin(a),z+r*cos(a),6+rand()*7);
    }
    for(let i=0;i<142;i++){
      const z=-1047+i*9.1;
      if(z< -230)sapling(bank(z)+16+jitter(5),z+jitter(3),10+rand()*8);
      if(z< -178)sapling(spine(z)-31+jitter(9),z+jitter(3),9+rand()*8);
      const west=z< -600?xAt(farRoad,z):-501;
      sapling(west-10+jitter(3),z,11+rand()*7);
      if(z> -688)sapling(west+11+jitter(3),z+2,8+rand()*5);
      if(z< -300)sapling(outlet(z)+half(z)+19+jitter(5),z,11+rand()*8);
      if(z< -724)sapling(xAt(survey.levee,z)+24+jitter(9),z,12+rand()*5);
    }
    // Uneven canopy on the east ridge, at the reservoir and the south end.
    // Gaps at the road bends keep long diagonal views into the valley.
    for(let i=0;i<1250;i++){
      const z=-735+rand()*1000,x=rand()>.27?281+rand()*125:137+rand()*140;
      if(x<281&&(z< -260||z>40)&&sin(x*.031+z*.024)<.5)continue;
      sapling(x,z,8+rand()*12);
    }
    for(let i=0;i<820;i++){
      const x=rand()<.58?-177+rand()*296:-674+rand()*219,z=rand()*168+106;
      sapling(x,z,7+rand()*11);
    }
    for(let i=0;i<510;i++){
      const x=-676+rand()*195,z=-1032+rand()*1020;
      if(x> -658&&sin(.056*x+.029*z)<.32)continue;
      sapling(x,z,6+rand()*10);
    }
    // Match the wooded slope in the aerial reference. A nearly closed
    // canopy on the hill side, broken lines by the cottages and occasional
    // gaps towards the water. Reserve the actual road and both bridgeheads.
    for(let k=0;k<1850;k++){
      const z=-674+rand()*729,ridge=xAt(survey.east,z),x=ridge+7+rand()*(405-ridge-7);
      if(sin(z*.047+x*.039)+cos(z*.092-x*.017)<-1.5)continue;
      sapling(x,z,11+rand()*10);
    }
    for(let k=0;k<520;k++){
      const z=-295+rand()*291,a=outlet(z)+half(z)+18,b=xAt(eastRoad,z)-9;
      if(a>=b)continue;
      const x=a+rand()*(b-a);
      if(x>164&&z>-133&&z<-25&&sin(x*.14-z*.083)<-.32)continue;
      sapling(x,z,8+rand()*9);
    }
    // A two-card forest silhouette beyond the playing area, without trunks.
    const distant=(x,z)=>{
      const y=floor(x,z),h=15+rand()*22;
      const tint=[0x53783c,0x2e5030,0x755930,0x5d6151][season];
      for(let i=0;i<2;i++)add('spray',x,y+h*.33,z,h*1.74,h*1.4,1,tint,i*1.57+rand()*.56,-.2+i*.51);
    };
    for(let j=0;j<5;j++){
      for(let z=-1030;z<550;z+=15){
        const x=424+j*33+jitter(13);
        if(x>outlet(z)+half(z)+12)distant(x,z+jitter(10));
        if(z<320)distant(-701-j*28+jitter(11),z+jitter(9));
      }
      for(let x=-711;x<449;x+=14){
        const z=301+j*53+jitter(23);
        if((x<riverLeft(z)-18||x>riverRight(z)+16)&&abs(x-canalC(z))>23)distant(x,z);
      }
    }
    // Tree cover follows the two different banks. The narrow green strip
    // by the footway has low groundcover, preserving a sightline over it.
    // Place this after all other trees to keep existing perches stable.
    const reserved=obstacles.slice();
    const belt=(x,z,h)=>{
      if(!dry(x,z,1.4)||plan.stations.some(p=>(p.x-x)**2+(p.z-z)**2<47))return;
      if(busy.has(key(x,z))||reserved.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+1.95)**2))return;
      if(road(x,z,true)<3.6||crossing(x,z))return;
      const y=floor(x,z);
      busy.add(key(x,z));
      level(y);tree(x,z,h,crowns[Math.floor(rand()*crowns.length)],'woods');level(0);
    };
    for(let z=-673;z< -9;z+=3.8+rand()*3.2){
      if(abs(z-eastZ)<12||abs(z-archZ)<8)continue;
      const x=outlet(z)+half(z),h=9+rand()*6;
      if(z< -93||cos(z*.27)>.3)belt(x+(z<forkZ?14:8.7)+jitter(1),z,h);
      if(z< -157){
        const u=spine(z)-7.6+jitter(1.1);
        if(sin(z*.092)>.02)belt(u,z,h);
        belt(u-3.5-rand()*5,z+1,h*.85);
      }
    }
    for(let z=-296;z< -5;z+=1.18+rand()*1.7){
      const x=outlet(z)+half(z);
      if(sin(z*.13)+.65*cos(z*.37)>-.14){
        const h=.42+rand()*.64;
        hedge(x+1.94+jitter(.52),crest+.01,z,h);
        hedge(x+2.95+jitter(.34),crest+.01,z-.31,h*.65);
      }
      if(z< -106||sin(z*.44)>.35)hedge(x+8.65+jitter(.42),crest-.07,z,.8+rand()*1.25);
    }
    // Keep the last pair flanking the access road, clear of its turning arc.
    for(const z of [-147,-139,-127,-115,-109,-101,-98.6,-89])belt(spine(z)-5.8,z,8.2+rand()*3.2);
    for(let z=-663;z< -79;z+=1.2+rand()*2.6){
      if(abs(z-archZ)<6||abs(z-eastZ)<10)continue;
      const x=spine(z)-5.01-jitter(.67);
      if(sin(z*.07)+sin(z*.4)>.05)hedge(x,floor(x,z),z,1+rand()*1.6);
    }
    // Garden shrubs and boundary hedges sit back from the central lanes.
    for(const [x,z] of hamlets)for(const s of [-1,1])for(const t of [-1,1]){
      const [u,v]=cottage(x,z,s,t);
      for(let j=0;j<6;j++){
        const a=u+(j-2.5)*1.74,b=v+5*t+jitter(.3);
        if(abs(a-u)>1.7)hedge(a,floor(a,b),b,.8+rand()*.63,j%2?0x617d3b:hedges[season]);
      }
      for(let j=0;j<4;j++){
        const a=u+7.6*s,b=v+1.7*j-2;
        hedge(a,floor(a,b)-.07,b,1.3+rand()*1.35);
      }
    }
    // Low reeds and a few willow clumps on the larger bars. Keep the
    // centre clear for the feeding and refuge positions used by barVisitors.
    for(const [x,z,w,d,k] of bars)if(d>=30){
      for(let i=0;i<42;i++){
        const a=i*2.4,r=.21+rand()*.48,dz=sin(a)*d*r;
        const u=x+k*dz+cos(a)*w*r,v=z+dz;
        if(!crossing(u,v))hedge(u,-.08,v,(i%6?1.65:3.85)*(.7+rand()*.8));
      }
    }
    // Only the higher shoulders of small bars retain sedge. Leave the
    // middle third open for the wagtails and vary the ends between bars.
    for(const bar of bars){
      const [x,z,w,d]=bar;
      if(d<6||d>=30||w<3||rand()<.27)continue;
      const a=(x< -40?1.5:-1.5)+rand()-.5;
      for(let i=0;i<7;i++){
        const [u,v]=barPoint(bar,a+i*.145,.41+rand()*.16);
        hedge(u,-.027,v,.33+rand()*.72,i%3?hedges[season]:0x92804c);
      }
    }
    // Broken bands of low growth catch leaf litter at the west kerb.
    // Keep the open fishing windows and the whole 1.69 m pavement clear.
    for(let start=-634;start< -153;start+=8+rand()*13){
      if(beats.some(pair=>abs(start-pair[0][2])<14))continue;
      const h=.22+rand()*.47;
      for(let j=0;j<6;j++){
        const z=start+j*(.51+rand()*.29),x=spine(z)-5.12-rand()*1.4;
        hedge(x,floor(x,z)-.055,z,h*(.61+rand()*.72),j%3?hedges[season]:0x716f42);
      }
    }
    // Break up the cut behind the exhibition building, leaving the path
    // and the uphill view from the centre of the square clear.
    for(let i=0;i<24;i++){
      const z=-110-i*.77,x=73.36+i*.13+rand()*.8;
      hedge(x,floor(x,z)-.35,z,1.26+rand()*1.5);
      if(i%4!==1)hedge(x+1.34,floor(x+1.34,z)-.3,z-.4,1.6+rand()*1.46);
    }
    level(0);
    return shrubShadows;
  }
  // A shared cutout of a tuft of reeds. Each crossing pair replaces
  // several independent cone stems and their geometry for the seed heads.
  function reedTexture(){
    const canvas=document.createElement('canvas');
    canvas.width=192;canvas.height=256;
    const g=canvas.getContext('2d');
    for(let i=0;i<24;i++){
      const u=67+58*sin(9*i),x=96+76*cos(i*2.4),y=21+132*((i*13)%24)/24;
      // Bake pale, sun-catching tips and cool stems into the same cutout.
      const c=156+Math.round(44*(1+sin(i*3.7)));
      const blade=g.createLinearGradient(0,y,0,256);
      blade.addColorStop(0,'#fffbdc');
      blade.addColorStop(.39,'rgb('+c+','+(c+11)+','+(c-18)+')');
      blade.addColorStop(1,'#617575');
      g.fillStyle=blade;
      g.beginPath();g.moveTo(u,256);
      g.quadraticCurveTo((u+x)*.5,y+13,x,y);
      g.quadraticCurveTo((u+x)*.5+9,y+25,u+7,256);
      g.fill();
      if(i%7===0){
        const v=55+i*4,h=23+18*sin(i*.7);
        g.strokeStyle='#fff8c8';g.lineWidth=2.5;
        g.beginPath();g.moveTo(v,256);g.quadraticCurveTo(v,h+31,v+9,h);g.stroke();
        g.fillStyle='#fff5d8';
        for(let j=0;j<13;j++){
          g.beginPath();g.ellipse(v+9+2*cos(j*5)-j*.28,h+j*1.3,2.1,5.9,.7*sin(j*4),0,2*PI);g.fill();
        }
      }
    }
    const t=new T.CanvasTexture(canvas);
    t.colorSpace=T.SRGBColorSpace;
    return t;
  }
  // Place the inscriptions on the two raised courts. Their masonry and
  // letter faces share a position so a change to the crest moves both.
  const markers=[
    ['溢流坝',41.68,-13.6,2.9,1],
    ['淠河总干渠',76.4,29.93,2.48,-1]
  ];
  function furnish({box,add,post,lodge,tree,shelter,sign,obstacles,rand,random,level,season}){
    const brick=0xa6452b,stone=0xbeb8a6,trim=0xe2cc9d,iron=0x35454a,tile=0x344047,gold=0xd2a94e;
    const conc=0xd3ccb6,conc2=0xc4bda8,dark=0x3f5f68;
    for(const [x,z] of houses){
      level(floor(x,z));
      const w=rand(6,9);
      lodge(x,z,w,random()<.5?0xfff6dc:0xe6dec9);
      // One shuttered gable toward the alley, one plain wall with a
      // high vent. Vary the side facing the yard without new RNG calls.
      const s=sin(z)>.2?1:-1;
      for(const side of [-1,1]){
        const end=x+side*(w/2+.033),front=side===s;
        add('pane',end,front?1.62:2.32,z,.105,front?1.16:.48,front?1.35:.78,0x405055);
        add('ashlar',end+side*.046,front?.985:2.041,z,.31,.091,front?1.58:.98,0xa49b87);
        box(end,1.53,z+side*1.8,.11,3.18,.11,0x676964);
        add('ashlar',x,.047,z+side*2.306,1.61,.186,.581,0x928b7c);
        box(x,2.34,z+side*2.137,1.56,.152,.32,0x573e2a);
      }
    }
    // The far bank has longer, canal-facing blocks, with tile ridges,
    // recessed stairs and window bays. Reuse the village instancing batches.
    for(const [x,z,levels] of eastHomes){
      level(crest);
      const h=levels*2.95,roof=levels===4?0x505e66:sin(z)>.12?0x814c3e:0x734037;
      add('plaster',x,h/2-.32,z,6.7,h+.64,10.5,sin(x)>.27?0xcac8ba:0xd8d3c0);
      add('ashlar',x,.22,z,6.85,.56,10.6,0x99978d);
      add('endWall',x,h,z,7.35,2.15,10.43,0xbdb4a5);
      for(const side of [-1,1]){
        add('pantile',x+side*1.85,h+.48,z,3.91,.22,11.25,roof,0,0,-side*.29);
        box(x+side*3.43,h-.1,z,.24,.2,11.17,0x584d44);
        for(let i=0;i<levels;i++){
          const y=1.59+i*2.95;
          for(let j=-2;j<=2;j++){
            const u=x+3.37*side,v=z+j*2.03;
            if(!i&&!j&&side<0)continue; // doorway
            add('pane',u,y,v,.09,1.55,1.31,j===0?0x34434d:sin(v+y)>.19?0x475563:0x59666a);
            box(u+side*.065,y,v,.065,1.58,.077,0xe7dfc9);
            if(j&&side===-1)box(u-.22,y-.84,v,.6,.11,1.62,0xd0c5ac);
          }
          for(const k of [-1,1])add('pane',x+k*1.52,y,z+side*5.29,1.37,1.55,.12,0x455d68);
        }
        for(let j=-4;j<=4;j++)obstacles.push({x:x+side*2.7,z:z+j*1.15,r:.84});
        for(let j=-1;j<=1;j++)obstacles.push({x:x+j*1.31,z:z+side*4.64,r:.8});
      }
      box(x,h+1.08,z,.34,.24,11.48,roof);
      add('joinery',x-3.49,1.22,z,.38,2.44,1.64,sin(x)>.05?0x73432c:0x354b43);
      add('pantile',x-3.92,2.67,z,1.44,.13,2.36,roof,0,0,.154);
      for(const s of [-1,1]){
        box(x-3.763,2.41,z+s*.87,.84,.09,.087,0x493831,0,0,-.485);
        box(x-3.63,1.29,z+s*.85,.19,2.51,.096,0x513827);
      }
      const door=x-3.67,entry=outlet(z)+half(z)+5.5;
      add('pavers',(entry+door)*.5,-.034,z,1.38,.12,door-entry,0x968b77,PI/2);
      box(door-.31,.067,z,.66,.13,1.91,0x989386);
    }
    // Three low walk-ups. The stairwell, open balconies and blue window
    // frames face the courtyard. Leave a path between homes and the hedge.
    level(court);
    for(const [x,z,floors] of village){
      const h=floors*2.86,wall=floors===3?0xeee2c9:0xe2e0cf;
      add('plaster',x,h/2-.12,z,5.6,h+.24,7.6,wall);
      add('ashlar',x,.133,z,5.69,.56,7.72,0x89887b);
      add('endWall',x,h+.081,z,6.11,1.51,7.56,0xbab3a0);
      box(x,h+.06,z,6.08,.23,8.16,tile);
      box(x,h+.904,z,.265,.187,8.32,0x2d363d);
      for(const s of [-1,1]){
        box(x+2.85,1.32,z+s*.685,.177,2.54,.12,0x574939);
        add('ashlar',x+3.099,.078,z+s*2.24,.96,.283,2.76,0x878476);
        box(x+2.919,h*.5,z+s*3.684,.117,h,.124,0x61685f);
      }
      add('ashlar',x+3.2,.061,z,1.04,.164,1.32,0xa39a88);
      add('flagstone',x+4.08,.001,z,.72,.082,1.24,0xbcaf97);
      add('pantile',x+3.26,2.585,z,1.34,.114,1.97,0x484a49,0,0,-.16);
      box(x+2.97,2.478,z,.27,.19,1.56,0x513b2b);
      const p=numberPlate;
      box(x+p.x,p.y,z+p.z,p.depth,p.h,p.w,0x303e49);
      for(let i=0;i<floors;i++){
        for(const k of [-1,1])add('pane',x-2.818,i*2.86+1.61,z+k*1.92,.103,1.52,1.48,0x44555d);
        box(x-2.87,i*2.86+.778,z,.23,.106,7.5,0xacaa9b);
      }
      for(const s of [-1,1]){
        add('pantile',x+s*1.53,h+.47,z,3.25,.16,8.12,0x535b61,0,0,-s*.24);
        for(let k=-1;k<=1;k++)for(let j=0;j<floors;j++)
          add('pane',x+k*1.65,j*2.86+1.67,z+s*3.82,1.12,1.39,.09,0x536977);
      }
      for(let j=0;j<floors;j++){
        const y=j*2.86;
        if(j)add('pane',x+2.85,y+1.52,z,.15,1.62,1.15,0x45575d);
        else add('joinery',x+2.85,1.241,z,.15,2.405,1.31,floors===3?0x794835:0x39564f);
        for(const s of [-1,1]){
          const u=z+s*2.27;
          add('glazing',x+2.84,y+1.53,u,.12,1.66,2.1,0x465e68);
          box(x+2.93,y+1.53,u,.07,1.68,.085,wall);
          box(x+3.21,y+.07,u,.95,.14,2.73,wall);
          add('plaster',x+3.63,y+.48,u,.13,.82,2.73,0xb5a692);
          add('ashlar',x+3.63,y+.93,u,.17,.10,2.78,wall);
          for(const v of [-1.314,1.314])box(x+3.2,y+.526,u+v,.833,.862,.093,0xac9e88);
          // Seat planters on the parapet instead of suspending them over the slab.
          const v=u+s*.55;
          box(x+3.617,y+1.092,v,.294,.234,.68,0xa36245);
          add('petal',x+3.612,y+1.264,v,.207,.216,.373,0x546f39);
          add('petal',x+3.72,y+1.403,v+.062,.108,.095,.159,(s+j)%2?0xc07d43:0x9e4436);
        }
      }
      for(let k=-3;k<=3;k++){
        for(const a of [-2.3,2.3,3.0])obstacles.push({x:x+a,z:z+k,r:.72});
        if(abs(k)===3)for(let a=-1;a<=1;a++)obstacles.push({x:x+a,z:z+k,r:.77});
      }
    }
    add('flagstone',49.38,-.099,-43,1.71,.25,28.4,0xb7ad9e);
    for(const z of [-55,-49,-39,-32])tree(53.6,z,6.7+.7*sin(z),0x749049);
    level(floor(-115,123));shelter(-115,123,6,5);
    level(floor(-492,40));shelter(-492,40,5,5);
    level(0);
    // Old planting and reeds keep the original random order so the core forest
    // reads the same, only pushed back from the wider shoreline.
    for(let i=0;i<470;i++){
      const x=rand(-79,79),z=rand(-79,79);
      if(!dry(x,z,1.3)||z<20&&canalEdge(x,z)<2||abs(x)<bankRadius(x,z)+7||road(x,z)<2.5||z>1&&z<23||hillH(x,z)>.4||hypot(x-HILL.x,z-HILL.z)<33||(z>=24&&inCanalZone(x,z))||plan.stations.some(s=>hypot(s.x-x,s.z-z)<7.5)||obstacles.some(o=>hypot(o.x-x,o.z-z)<4.25))continue;
      level(floor(x,z));tree(x,z,rand(4.2,10.2),[0x708841,0x9ba945,0x507342,0x8caa58][i%4]);
    }
    for(const [x,y,z] of posts.concat(...beats)){
      const base=min(y-.2,waterDist(x,z)<=0?waterAt(x,z):floor(x,z));
      level(base);post(x,z,y-base,.148);
    }
    level(0);
    // The stake IS the kingfisher's footing. Its old hemispherical cap
    // floated above the timber. Canal stakes already belong to posts.
    for(const [x,y,z] of lakeStakes)add('stem',x,y-1.2,z,.104,2.4,.104,0x80664e);
    // Lowlands' unit icosahedron has a flat upper edge through the axis.
    // Put it at the reserved foot height and extend its base into the bed.
    const crown=1/Math.sqrt(1+((Math.sqrt(5)-1)/2)**2);
    const rock=(x,y,z,w,h,d,angle)=>{
      const half=max(h*crown,(y-floor(x,z)+.08)/2);
      add('petal',x,y-half,z,w,half/crown,d,0x8b867c,angle);
    };
    for(const [x,y,z] of rocks)rock(x,y,z,.98,.63,.81,rand(0,6));
    for(let j=0;j<530;j++){
      const z=rand(-70,70),x=(j%2?1:-1)*(bankRadius(j%2?1:-1,z)-rand(.1,2.3));
      if(z>0&&z<26||x<0&&reachD(x,z)<0)continue;
      const y=z>20?6:0;
      add('petal',x,y-.39,z,rand(.1,.51),rand(.12,.42),rand(.17,.65),j%3?0x726e60:0xa99e83);
      for(let i=0;i<3;i++)add('grass',x+i*.06,y+.13,z,.062,rand(.54,1.23),.06,j%3?0x9c993a:0x71862b,rand(0,6),rand(-.42,.42));
    }
    // ── helpers for the 2.1 waterfront furniture ─────────────────────────
    const woodDark=0x6b4528;
    const lampAt=(x,z,h=2.7,ob=true,y=floor(x,z))=>{
      add('pole',x,y+h*.5,z,.085,h,.085,0x3a4a4c);
      add('pole',x,y+.18,z,.16,.36,.16,0x4c5c5c);
      add('petal',x,y+h+.12,z,.26,.3,.26,0xf3e7b8);
      add('petal',x,y+h+.34,z,.3,.11,.3,0x3a4a4c);
      add('petal',x,y+h+.44,z,.09,.16,.09,gold);
      if(ob)obstacles.push({x,z,r:.18,top:y+h+.5});
    };
    const benchR=(x,z,ry=0)=>{
      const y=floor(x,z),C=cos(ry),S=sin(ry),at=(u,v)=>[x+u*C+v*S,z-u*S+v*C];
      let q=at(0,0);box(q[0],y+.46,q[1],1.8,.1,.54,0xa47142,ry);
      q=at(0,-.27);box(q[0],y+.76,q[1],1.8,.45,.09,0x7a5230,ry);
      for(const u of [-.68,.68]){
        q=at(u,0);box(q[0],y+.24,q[1],.09,.46,.48,0x6b4528,ry);
        q=at(u,-.28);box(q[0],y+.64,q[1],.08,.7,.08,0x6b4528,ry);
      }
      obstacles.push({x,z,r:.46});
    };
    const bollard=(x,z,y=floor(x,z))=>{
      add('pole',x,y+.33,z,.17,.62,.17,0xc9c2ac);
      add('petal',x,y+.72,z,.2,.2,.2,0xded7c1);
    };
    // Timber bridge along X: deck top at y, planks plus rails/posts at ±railAt.
    const bridgeX=(x0,x1,z,w,railAt,top,railEnd=x1)=>{
      const n=Math.max(2,Math.round((x1-x0)/.46)),sw=(x1-x0)/n;
      for(let i=0;i<n;i++)box(x0+(i+.5)*sw,top-.08,z,sw,.16,w,i%2?0xa47142:0x94633a);
      for(const s of [-1,1]){
        box((x0+x1)/2,top-.27,z+s*(w/2-.14),x1-x0,.22,.18,0x6b4528);
        box((x0+railEnd)/2,top+.72,z+s*railAt,railEnd-x0,.09,.09,0x89603a);
        box((x0+railEnd)/2,top+.32,z+s*railAt,railEnd-x0,.06,.07,0x77502f);
      }
      const nPosts=Math.ceil((railEnd-x0-.24)/2);
      for(let i=0;i<=nPosts;i++)for(const s of [-1,1]){
        const x=x0+.12+i*(railEnd-x0-.24)/nPosts;
        add('pole',x,top+.46,z+s*railAt,.075,1.04,.075,0x6b4528);
        add('petal',x,top+1.02,z+s*railAt,.085,.09,.085,0xd0a85c);
      }
    };
    // Low overflow weir, separate towpaths and the two wings of the intake.
    // The spillway occupies the main span. The gallery above the narrow
    // channel is supported outside the centre line of the public crossing.
    {
      const white=0xf0eee3,band=0xcecfc6,glass=0x365566;
      // The white intake bridge stops at the divider. No elevated
      // roadway, piers or streetlights across the active overfall.
      level(crest-6);
      const length=73.4-faceEast,mid=faceEast+length/2;
      box(mid,5.78,20,length,.44,7.88,conc2);
      add('deckRoad',mid,6.002,20,length,.044,3.42,0x777a77);
      box(faceWest-1,5.78,20,2,.44,7.88,conc2);
      for(const s of [-1,1]){
        box(mid,6.029,20+s*1.68,length,.02,.105,0xe0dbc6);
        for(let i=0;i<23;i++){
          add('deckWalk',faceEast+(i+.5)*length/23,6.01,20+s*2.75,length/23-.012,.06,1.99,i%2?0xad846b:0xb98b70);
        }
        level(0);
        // The east wall is the continuous mesh in buildApron().
        if(s>0){level(crest-6);continue}
        box(faceWest-.55,(crest-1)/2,11.9,1.2,crest+1,8.35,0xc4bda8);
        box(faceWest-.55,crest+.12,11.9,1.34,.18,8.35,trim);
        for(let z=-27;z<0;z++){
          const a=bankRadius(s,z),b=bankRadius(s,z+1),x=(a+b)/2,y=floor(s*(x+.3),z+.5);
          box(s*(x-.16),y*.5-.54,z+.5,.86,y+1.3,hypot(1,b-a),conc2,s*Math.atan(b-a));
          box(s*(x-.14),y+.14,z+.5,.88,.15,hypot(1,b-a),trim,s*Math.atan(b-a));
        }
        level(crest-6);
      }
      level(0);
      // Retaining cheeks and end guards on dry land only.
      for(const x of [faceWest-.3,faceEast+.3]){
        box(x,3.42,20,.59,8.1,7.88,conc);
        box(x,crest+.09,20,.26,.18,7.88,band);
        for(let i=-3;i<=3;i++)box(x,crest+.52,20+i*1.26,.1,1.08,.1,white);
        for(const y of [.42,.74])box(x,crest+y,20,.09,.06,7.88,white);
        box(x,crest+1.08,20,.26,.11,7.9,glass);
      }
      box(mainFace.x,2.27,21.72,mainFace.width,6.48,4.5,conc);
      level(crest-6);
      // Two sidewalks. Break only at dry ground and the inter-channel dike.
      for(const [x0,x1,z] of damRails){
        const mid=(x0+x1)/2,w=x1-x0;
        box(mid,6.09,z,w,.17,.22,band);
        for(let x=x0+.14;x<x1;x+=2.32)box(x,6.51,z,.14,1.03,.14,white);
        for(const y of [6.49,6.97])box(mid,y,z,w,.085,.1,white);
        box(mid,6+railHeight-.04,z,w,.08,.14,0x526373);
      }
      for(const x of [16,34,48])lampAt(x,20+railZ,2.6,false,6);
      for(const x of [16,34])lampAt(x,20-railZ,2.6,false,6);
      // V-shaped white gatehouse. Rotate the full facade including window
      // reveals and parapets. The corner stair tower faces the downstream fork.
      const wing=(end,bays)=>{
        const run=end-40,rise=3.5,w=hypot(run,rise),c=run/w,s=rise/w,step=w/bays;
        const part=(u,y,v,l,h,d,color,kind='concrete')=>add(kind,40+c*u-s*v,y,18.4+s*u+c*v,l,h,d,color,-Math.atan2(s,c));
        part(w/2,9.24,0,w,.48,3.63,band);
        part(w/2,11.84,0,w,5.1,3.17,white);
        part(w/2,14.45,0,w,.22,3.82,band);
        part(w/2,14.63,0,w,.14,3.95,white);
        for(const side of [-1,1]){
          for(const y of [10.48,12.66]){
            part(w/2,y,side*1.6,w,1.54,.08,0x263d44,'beam');
            for(let i=0;i<bays*3;i++){
              const pane=[0x53737e,0x63818a,0x587680,0x486874][(i+(y>11?2:0))%4];
              part((i+.5)*step/3,y,side*1.654,step/3-.085,1.47,.04,pane,'glazing');
            }
            part(w/2,y-.81,side*1.67,w,.12,.24,band);
          }
          for(let i=0;i<=bays;i++)part(step*i,11.78,side*1.64,.29,5.04,.31,white);
          // Cast drip course above the two window bands.
          for(const y of [11.29,13.46])part(w/2,y,side*1.66,w,.086,.26,0x929694);
          if(end===70){
            const board=intakeBoards.find(b=>b.side===side);
            part(w/2,13.9,side*1.647,board.w+.16,board.h+.05,.15,0x716e66);
          }
        }
        for(let i=0;i<=bays;i++){
          const x=40+run*i/bays;
          // The two wings share their middle pier. Duplicate coplanar
          // surfaces there used to shimmer when seen along the crossing.
          if(i||end===24){
            add('concrete',x,2.6,20,.65,6.7,7.94,conc);
            for(const side of [-1,1]){
              const pz=20+side*2.32;
              add('concrete',x,7.56,pz,.43,3.13,.54,white);
              add('concrete',x,6.2,pz,.50,.34,.596,0x969990);
              box(x,8.696,pz,.56,.132,.68,band);
            }
          }
          if(i===bays)continue;
          const bx=x+run/(2*bays);
          box(bx,4.37,16.25,abs(run)/bays-.62,2.62,.2,0x364c51);
          for(let j=0;j<4;j++)box(bx,3.46+j*.6,16.1,abs(run)/bays-.6,.095,.16,0x78918f);
        }
      };
      wing(24,4);wing(70,5);
      for(const [x,z,h] of [[24,21.9,15.5],[40,18.4,17.2],[70,21.9,15.5]]){
        add('concrete',x,(9+h)/2,z,3.24,h-9,4.02,white);
        for(const s of [-1,1]){
          add('glazing',x,(9.6+h)/2,z+s*2.02,1.86,h-10.28,.09,glass);
          for(const y of [10.52,12.73]){
            add('glazing',x+s*1.632,y,z,.08,1.48,2.66,glass);
            for(const dz of [-.7,0,.7])box(x+s*1.69,y,z+dz,.08,1.5,.11,band);
            box(x+s*1.68,y-.78,z,.3,.14,2.8,white);
          }
          for(const k of [-1,0,1])box(x+.53*k,(9.6+h)/2,z+s*2.08,.09,h-10.28,.07,band);
          for(const y of [11.75,13.9])box(x,y,z+s*2.1,2.01,.3,.09,white);
        }
        box(x,h,z,3.75,.24,4.5,band);
        box(x,h+.28,z,2.74,.48,3.13,white);
        if(x===40){
          box(x,h+.75,z,2.23,.7,2.6,glass);
          box(x,h+1.18,z,3.83,.19,4.4,white);
          add('pole',x,h+2.5,z,.035,2.6,.035,0x879294);
        }
      }
      // High cross beams above the walking lane, not across the openings.
      for(const x of [24,28,32,36,40,46,52,58,64,70]){
        add('concrete',x,8.9,20,.54,.29,5.47,band);
        // Conduit brackets run along the covered crossing, above the rail.
        box(x,8.675,18.32,.12,.17,.32,0x505753);
        box(x,8.68,20,.25,.17,1.14,0x596363);
        box(x,8.582,20,.176,.042,.96,0xe3dfc8);
      }
      box(47,8.615,18.32,46.1,.094,.094,0x666d68);
      level(0);
    }
    // Keep each cross section perpendicular to Z so adjacent strips
    // share ends around the bend, even on the inside of the curve.
    {
      const stone=0x958e7e,cap=0xbab5a5,asphalt=0x656665,brickPath=0x948474;
      const along=(fn,z0,z1,y,w,h,color)=>{
        const a=fn(z0),b=fn(z1);
        box((a+b)/2,y,(z0+z1)/2,w,h,z1-z0,color,0,0,0,b-a);
      };
      const bankX=(s,z)=>outlet(z)+s*half(z);
      for(const side of [-1,1]){
        const verge=z=>bankX(side,z),lane=z=>verge(z)+side*5.5;
        for(let i=1;i<bend.length;i++){
          const z0=bend[i-1][0],z1=bend[i][0];
          const foot=side===1&&z0>=forkZ;
          const strip=(type,dx,y,w,h,c)=>add(type,(lane(z0)+lane(z1))/2+dx,crest+y,(z0+z1)/2,
            w,h,z1-z0,c,0,0,0,lane(z1)-lane(z0));
          if(foot){
            strip('walk',0,-.038,towWidth,.14,0xb3aa94);
            // Grassed bank between the towpath and the concrete coping.
            strip('verge',-2.89,-.05,3.42,.125,0x6b7446);
            for(const k of [-1,1])strip('beam',k*1.18,.025,.083,.065,0x8b8878);
          }else{
            strip('lane',0,-.024,4.64,.096,asphalt);
            for(const k of [-1,1]){
              strip('pavers',k*3.16,-.018,1.69,.135,brickPath);
              strip('beam',k*2.36,.043,.15,.05,stone);
            }
          }
          // Two sloping revetments and a narrow, continuous feeding ledge.
          // Offset each slab by its half-thickness along its local normal.
          const slab=(u,v,c)=>{
            const a=slopeY(u),b=slopeY(v),angle=Math.atan2(side*(a-b),v-u);
            const x=(verge(z0)+verge(z1)-side*(u+v))/2;
            add('revetment',x+.08*sin(angle),(a+b)/2-.08*cos(angle),(z0+z1)/2,
              hypot(v-u,a-b)+.015,.16,z1-z0,c,0,0,angle,verge(z1)-verge(z0));
          };
          slab(0,1.55,i%2?0x989589:0x969485);
          slab(1.55,2.7,0x8c8c79);
          slab(2.7,3.4,0x706f5e);
          slab(3.4,run+.13,0x69755d);
          const width=foot?1.43:2.98;
          along(z=>verge(z)+side*(width/2-.41),z0,z1,crest-.07,width,.15,stone);
        }
        // Tufts in the expansion joints, outside the birds' hopping lane.
        for(let i=0;i<43;i++){
          const z=-74+i*1.97+.41*sin(i),x=verge(z)-side*1.58;
          for(let k=-1;k<=1;k++)add('grass',x,shelf+.08,z+k*.11,.052,.18+.11*cos(z+k),.045,
            i%2?0x82944c:0x697638,0,k*.35);
          add('petal',x-side*.18,shelf+.02,z+.3,.095,.044,.13,0x8e876d,i);
        }
        // Only the public road north of the fork has a centre line.
        if(side===1)for(let z=eastZ+6;z<forkZ-2;z+=7)
          along(lane,z,z+1.8,crest+.034,.10,.016,0xc2b490);
        const join=side<0?crossZ:eastZ;
        const rails=[join-9,join+9,...bend.slice(0,-1).map(p=>p[0]),15.7].sort((a,b)=>a-b);
        for(let i=1;i<rails.length;i++){
          const z0=rails[i-1],z1=rails[i];
          if(abs((z0+z1)/2-join)<9)continue;
          const lip=z=>verge(z)+side*.72;
          along(lip,z0,z1,crest+.09,.32,.18,cap);
          for(const h of [.47,canalTop])along(lip,z0,z1,crest+h,railGauge,railGauge,0x41575a);
          const n=panelCount(z0,z1);
          for(let i=0;i<n;i++){
            const z=z0+(z1-z0)*i/n;
            box(lip(z),crest+.51,z,.19,1.05,.19,cap);
            if(z0> -155||abs(z-crossZ)<6)box(lip(z),crest+1.04,z,.24,.09,.24,stone);
          }
        }
      }
      // Surveyed bearings, shared with collision tests and the chart.
      function carriageway(b,bridge){
        const {x,z,c,s,len}=b,yaw=-Math.atan2(s,c);
        const beam=(t,h,d,w,a,r,color)=>box(x+t*c-d*s,crest+h,z+t*s+d*c,w,a,r,color,yaw);
        const mid=len/2;
        beam(mid,-.31,0,len+.7,.71,6.5,bridge?stone:brickPath);
        add('road',x+mid*c,crest+.045,z+mid*s,len+.54,.056,5.44,asphalt,yaw);
        for(const side of [-1,1]){
          beam(mid,.08,side*2.48,len,.014,.1,cap);
          if(!bridge)continue;
          beam(mid,.17,side*3.14,len-14,.29,.21,cap);
          beam(mid,.96,side*3.14,len-14,.11,.14,iron);
          beam(mid,.59,side*3.14,len-14,.065,.08,iron);
          const posts=Math.ceil((len-14)/4.5);
          for(let k=0;k<=posts;k++)beam(7+k*(len-14)/posts,.58,side*3.14,.14,1,.14,iron);
        }
        for(let t=2;t<len-1;t+=6)beam(t,.08,0,2,.015,.12,0xc9b986);
        if(!bridge)return;
        const bays=Math.ceil(len/29);
        for(let i=1;i<bays;i++){
          const t=i*len/bays;
          beam(t,-.99,0,2.1,.73,6.05,stone);
          for(const d of [-1.86,1.86])beam(t,-5.46,d,1.08,8.4,1.08,stone);
        }
      }
      for(const bridge of bridges)carriageway(bridge,true);
      survey.levee.slice(1).forEach((p,i)=>carriageway(segment(survey.levee[i],p),false));
      // Above the village the OSM road leaves the canal. Keep the
      // waterside walk as a separate route to the gatehouse.
      const westApproach=farRoad.slice(0,4).concat([[-501,-195],[-501,-113],[-509,-102]]);
      for(const line of [eastRoad,ENTRY.slice(0,3),westApproach]){
        const height=line===westApproach?z=>crest*blend((-875-z)/72):eastGrade;
        for(let i=1;i<line.length;i++){
          const {x,z,c,s,len}=segment(line[i-1],line[i]);
          const n=Math.ceil(len/(line===westApproach&&z< -875?7:18)),yaw=-Math.atan2(s,c);
          for(let j=0;j<n;j++){
            const t=len*(j+.5)/n,u=x+t*c,v=z+t*s,l=len/n;
            const h=height(v-l*s/2),k=height(v+l*s/2);
            add('road',u,(h+k)/2-.105,v,l+.41,.32,5.6,asphalt,yaw,0,Math.atan2(k-h,l));
            box(u,(h+k)/2+.066,v,2.3,.025,.1,cap,yaw,0,Math.atan2(k-h,l));
          }
        }
      }
      const gx=spine(archZ),gz=archZ;
      for(const side of [-1,1])for(const d of [3.15,5.04]){
        const x=gx+d*side,h=d<4?6.62:4.56;
        box(x,crest+h/2,gz,.49,h,.56,cap);
        box(x,crest+.48,gz,.79,.96,.88,stone);
        for(const t of [.2,1.01,h-.42,h])box(x,crest+t,gz,.78,.18,.82,stone);
        add('petal',x,crest+h+.36,gz,.24,.33,.24,cap);
        obstacles.push({x,z:gz,r:.43});
      }
      for(const k of [0,-1,1]){
        const x=gx+k*4.09,h=crest+(k?3.82:5.47),w=k?1.94:6.3;
        box(x,h,gz,w,k?.74:1.35,.44,cap);
        for(const s of [-1,1]){
          box(x,h+s*(k?.35:.66),gz,w+.48,.17,.7,stone);
          box(x,h+(k?.64:.98),gz+s*.37,w+1.06,.16,.93,tile,0,s*.43);
          box(x+s*(w/2+.31),h+(k?.68:1.02),gz,.7,.17,1.44,tile,0,0,s*.27);
        }
        box(x,h+(k?.88:1.22),gz,w+1.24,.14,.17,0x293b39);
        for(let t=-w*.44;t<w*.45;t+=.46)box(x+t,h+(k?.46:.8),gz,.16,.17,1.23,stone);
      }
      for(const s of [-1,1])for(let z=-90;z<12;z+=7){
        const x=bankX(s,z)+s*9.96;
        // Leave a window through the riverside trees after the turn.
        if(s<0&&(z>-24&&z<0||abs(z+44)<4))continue;
        if(abs(z-crossZ)<5||abs(z-gz)<3||obstacles.some(o=>hypot(x-o.x,z-o.z)<1.85))continue;
        level(floor(x,z));tree(x,z,9.2+sin(z*.44),z%2?0x4a743b:0x779649);level(0);
      }
      for(let z=-656;z< -110;z+=11){
        for(const s of [-1,1]){
          if(abs(z-crossZ)<9||abs(z-eastZ)<10||abs(z-archZ)<4)continue;
          const x=bankX(s,z)+s*(11.2+sin(z));
          if(z>-158&&s===-1)continue;
          level(floor(x,z));tree(x,z,8.4+sin(z*.46)*1.8,z%2?0x587130:0x3d662c);
        }
      }
      level(0);
      // Gate lodge and the small compounds along the west bank.
      level(crest);lodge(gx-8.7,gz+2.8,5.8,0xeee9d9);
      for(const z of [-558,-544,-499,-454,-391,-375,-304,-262,-205]){
        const x=spine(z)-16+2*sin(z);
        level(floor(x,z));lodge(x,z,7,z%3?0xe7e1d2:0xeee4c6);
        // The service lane faces the gable, not the front door. Weathered
        // plinth, downpipe and a small covered window instead of a blank end.
        const slate=sin(z)>.24?0x775648:0x4a5957;
        box(x+3.52,.21,z,.17,.54,4.1,0x756e60);
        add('pane',x+3.54,1.69,z,.12,1.15,1.45,0x425152);
        box(x+3.69,1.07,z,.42,.095,1.68,0xaea99b);
        box(x+3.93,2.41,z,1.04,.09,1.98,slate,0,0,-.18);
        box(x+3.61,1.55,z-1.81,.097,3.09,.11,0x969387);
        if(z%2){
          box(x+3.61,2.22,z+1.39,.36,.53,.84,0xafa993);
          for(let k=0;k<5;k++)box(x+3.796,2.07+k*.065,z+1.39,.026,.03,.61,0x555952);
        }
        // Broken runs of masonry, set back in the gardens. Leave a gap
        // into each yard, including from the lane at both ends.
        const fx=x+6.28;
        level(0);
        for(const side of [-1,1]){
          const fz=z+side*2.52,y=floor(fx,fz);
          box(fx,y+.24,fz,.28,.74,2.54,0x887461);
          box(fx,y+.64,fz,.35,.09,2.62,0x746e62);
          for(let i=-1;i<=1;i++){
            const v=fz+i*.87;
            obstacles.push({x:fx,z:v,r:.45});
            if(i!==0)box(fx,y+.39,v,.41,.94,.39,0xa19786);
          }
        }
        const tx=x-3;
        if(dry(tx,z+10,2)){
          level(floor(tx,z+10));tree(tx,z+10,10,0x36593a);
        }
      }
      level(0);
      // Courtyards below the upper towpath, set back from the river.
      for(const [x,z] of courts){
        level(floor(x,z));
        const roof=z%3?0x675f55:0x9e4936;
        box(x,2.85,z,13,5.7,7.8,0xe7dfcb);
        for(const s of [-1,1]){
          box(x,6.32,z+2*s,14,.28,4.52,roof,0,s*.32);
          for(const h of [1.7,4.38]){
            box(x,h,z+3.93*s,11.8,1.38,.11,0x435563);
            for(const t of [-4,-2,0,2,4])box(x+t,h,z+3.99*s,.28,1.46,.12,stone);
          }
        }
        for(let i=-5;i<=5;i+=2)for(const d of [-2.7,0,2.7])obstacles.push({x:x+i,z:z+d,r:1.62});
      }
      level(0);
      for(let z=-623;z< -115;z+=31)lampAt(spine(z)+4.31,z,3.38);
      for(let z=-64;z<=7;z+=14)lampAt(spine(z)+4.31,z,3.38);
      // Keep the towpath and bridges clear. Avoid changing the seeded layout
      // of the original bird perches when extending either end of the park.
      function grove(x,z,h){
        if(!dry(x,z,5)||abs(z-crossZ)<8||road(x,z)<3||
           obstacles.some(o=>(x-o.x)**2+(z-o.z)**2<8))return;
        level(floor(x,z));
        tree(x,z,h,sin(x*z)>.1?0x537639:0x345a34,true);
      }
      // Stagger willow belts along the levee and the channel. Use the
      // existing crossed crowns so even the distant groves share batches.
      for(let i=0;i<94;i++){
        const z=-1048+i*9.1;
        grove(riverLeft(z)-10-11*sin(i*3.7)**2,z,9+3*sin(i));
        grove(bank(z)+9+7*cos(i)**2,z,8+3*cos(i));
        if(z<-700){
          const x=xAt(survey.levee,z);
          grove(x+10+4*sin(i),z,10+2*cos(i));
          grove(x-11+3*cos(i),z,10+3*sin(i));
        }
        if(z< -630)grove(spine(z)-12+sin(i)*3,z,10+3*sin(i));
      }
      for(let i=0;i<68;i++){
        const z=-290+7.8*i,x=xAt(eastRoad,z);
        grove(x+9+4*sin(i),z,10+3*cos(i));
        grove(x+33+16*cos(i*4),z,15+4*sin(i));
      }
      for(let i=0;i<76;i++){
        const z=-661+i*8.6,x=bankX(1,z);
        grove(x+37+14*cos(5*i),z,13+4*sin(i));
        grove(x+62+14*sin(i),z,14+4*cos(i));
      }
      for(let i=0;i<120;i++){
        const z=-652+i*4+sin(i)*2;
        grove(outlet(z)+half(z)+23+sin(i*2.3)*10,z,10+3*sin(i));
        if(z< -248)grove(spine(z)-21+cos(i)*3,z,9+2*cos(i*1.3));
        if(i%3)grove(riverLeft(z)-24+9*cos(i),z,8+2*cos(z));
      }
      for(let i=0;i<33;i++){
        const z=156+3.4*i;
        grove(riverRight(z)+24+cos(i)*7,z,9+3*cos(z));
        grove(riverLeft(z)-28+sin(i)*9,z,11+3*sin(z));
      }
      level(0);
      // Taller trees between roofs and a lower second row behind them.
      for(const z of [-91,-78,-64,-50,-36,-22,-9]){
        const x=bankX(1,z)+11.6;
        if(abs(z-crossZ)>5){level(floor(x,z));tree(x,z,11.5+sin(z),0x396444)}
        level(floor(133,z));tree(133,z,12.8+cos(z),0x48673c);
      }
      level(0);
      // A staggered belt on the river side hides the spillway until the
      // player rounds the bend. Lower branches break up the sightline
      // between trunks. Leave the footpath and the last stretch open.
      for(let i=0;i<25;i++){
        const z=-85+i*2.42,x=spine(z)-6.15-.46*sin(i*2.7),y=floor(x,z);
        if(abs(z+44)<5.5)continue;
        const tint=[0x547437,0x425e32,0x647d3e,0x597943][i%4];
        if(i%2===0&&!obstacles.some(o=>hypot(o.x-x,o.z-z)<1.82)){
          level(y);tree(x,z,9.5+1.35*cos(i),tint);level(0);
        }
        const h=1.7+.38*sin(i*1.4);
        // The solid heart also occludes autofocus. Cover both flanks with
        // the same leaf cutouts as the trees, down to the grass line.
        box(x,y+h*.54,z,1.47,h*1.26,2.88,0x324923);
        add('spray',x+1.12,y+1,z+.35,2.9,2.3,1,tint,.33,-.18);
        for(let j=0;j<6;j++){
          const a=i*2.4+j*2;
          const side=j<3?1:-1;
          add('spray',x+side*(1.03+.18*sin(a)),y+h*(.45+.4*(j%3)),z+.74*cos(a),
            3.75,3.2,1,j%2?tint:0x658b40,side*PI/2+.36*sin(a),-.37);
        }
        if(!obstacles.some(o=>hypot(o.x-x,o.z-z)<.6))obstacles.push({x,z,r:.81});
      }
    }
    // Compact river lookout at the inside of the bend. Keep a clear
    // sightline between the seating, the garden and the spillway.
    {
      const y=crest,limestone=0xd8cdb5,seam=0xab9d85;
      box(44.95,y-.14,-16.6,7.1,.34,12.8,limestone);
      box(50.5,y-.14,-16.6,4,.34,3.12,limestone);
      for(let i=1;i<8;i++)box(44.95,y+.038,-23+i*1.6,7.08,.015,.048,seam);
      for(let i=1;i<5;i++)box(41.4+i*1.42,y+.038,-16.6,.048,.015,12.78,seam);
      // A low stone parapet at the river edge, open on the road side.
      box(41.47,y+.15,-16.6,.28,.36,12.8,stone);
      for(const h of [.49,.93])box(41.47,y+h,-16.6,.12,.09,12.8,trim);
      for(let i=0;i<=8;i++){
        const z=-23+i*1.6;
        box(41.47,y+.49,z,.22,1.12,.22,limestone);
        obstacles.push({x:41.47,z,r:.17});
      }
      for(const z of [-20.7,-12.6]){
        benchR(47.35,z,-PI/2);
        const x=z<-16?50.86:48.46;
        box(x,y+.095,z,1.27,.19,2.54,seam);
        add('petal',x,y+.26,z,.64,.41,1.33,0x678337);
        for(const t of [-.85,0,.85]){
          obstacles.push({x,z:z+t,r:.68});
          add('petal',x+.17,y+.57,z+t,.27,.16,.3,t?0xc45856:0xe39b44);
        }
      }
      lampAt(42.42,-22.25);lampAt(42.42,-10.94);
    }
    // East entrance. A clear centre lane and two footways lead from
    // the three bays to the plaza, then straight through the intake.
    {
      const ivory=0xe1ddcb,grey=0x989788;
      // The short east ramp meets the older plaza at its original height.
      const ramp=(x0,x1,z,w,y,c)=>{
        const a=gateRise(x0,20),b=gateRise(x1,20);
        box((x0+x1)/2,y+(a+b)/2,z,hypot(x1-x0,b-a),.05,w,c,0,0,Math.atan2(b-a,x1-x0));
      };
      for(const [a,b] of [[73.4,79],[79,86],[86,135.9]]){
        ramp(a,b,20,7.8,5.99,0x6c7373);
        for(const s of [-1,1]){
          ramp(a,b,20+s*3.04,1.68,6.023,0xc2896f);
          ramp(a,b,20+s*2.13,.095,6.024,ivory);
        }
      }
      for(const s of [-1,1]){
        for(const x of [81,87,103,109,120,127,134]){
          const z=20+s*5.4;
          level(floor(x,z));tree(x,z,7.6+sin(x*.7),s>0?0x728d42:0x647f41);level(0);
        }
      }
      for(let x=77;x<136;x+=4)ramp(x-.77,x+.77,20,.086,6.016,0xf0dd96);
      // The entrance is a compressed interpretation, not a measured replica.
      for(const s of [-1,1])for(const k of [4.34,7.42]){
        const z=20+k*s,H=k===4.34?8.6:6.5;
        box(113,6.46,z,1.54,.92,1.32,grey);
        box(113,7,z,1.19,.27,1.14,ivory);
        box(113,6+H/2,z,.8,H,.79,ivory);
        for(const h of [1.41,H-1.1,H-.31])box(113,6+h,z,1.06,.22,1.1,grey);
        box(113,6+H,z,1.21,.28,1.16,ivory);
        add('petal',113,6+H+.41,z,.36,.44,.36,ivory);
        obstacles.push({x:113,z,r:.82});
      }
      for(const s of [-1,0,1]){
        const z=20+5.65*s,h=s?11.22:13.09,w=s?3.72:7.86;
        box(113,h,z,.64,1.5,w,ivory);
        for(const d of [-.83,.8])box(113,h+d,z,1.02,.19,w+.14,grey);
        for(const d of [-1,1])box(113+d*.53,h+1.18,z,1.25,.18,w+1.27,tile,0,0,-d*.48);
        box(113,h+1.51,z,.24,.22,w+1.34,grey);
        for(let u=-w/2;u<w/2;u+=.49)box(113,h+.59,z+u,1.69,.15,.22,ivory);
      }
      // Visitor parking court beside the gate.
      box(97.5,6.004,11.5,23,.06,7.2,0x858781);
      for(let x=87;x<=108;x+=2.8)box(x,6.041,10.9,.1,.015,4.8,ivory);
      // Pale forecourt on the east end of the white intake. Face it
      // toward the upstream pool and join the path to 清源楼 by a ramp.
      box(74.62,crest-.077,27.68,8.76,.22,7.44,0xd9d3bc);
      for(let i=1;i<6;i++)box(70.24+i*1.46,crest+.036,27.68,.045,.01,7.4,0xb9ae99);
      for(let i=1;i<5;i++)box(74.62,crest+.036,23.96+i*1.49,8.74,.01,.045,0xb9ae99);
      ramp(79,86,27.68,7.44,6.002,0xcabea5);
      box(96,6.013,28.3,20,.085,8.5,0xc7bba7);
      for(const [,x,z,w] of markers){
        box(x,crest+.12,z,.62,.23,w+.4,0xaca694);
        box(x,crest+.91,z,.36,1.37,w+.22,0xd6ceb9);
        box(x,crest+1.64,z,.48,.12,w+.34,trim);
        for(let i=-2;i<=2;i++)obstacles.push({x,z:z+i*w/5,r:.42});
      }
      // Separate court on the far bank by 清渠桥. Keep the canal path open.
      const {x:tx,y:ty,z:tz}=tower;
      box(tx,ty-.09,tz,26,.21,20,0xc4bdb0);
      for(let i=-5;i<=5;i++)box(tx+i*2.4,ty+.02,tz,.034,.012,20,0xa59e91);
      for(let i=-4;i<=4;i++)box(tx,ty+.02,tz+i*2.4,26,.012,.034,0xa59e91);
      add('concrete',tx,ty+.69,tz,12.9,1.35,12.9,0xaaa698);
      for(let i=0;i<8;i++){
        const a=6.5+i*.37,h=1.39-i*.166;
        for(const side of [-1,1]){
          add('ashlar',tx+side*a,ty+h/2,tz,.4,h,3.8,i%2?0xd7d1c0:0xccc6b6);
          add('ashlar',tx,ty+h/2,tz+side*a,3.8,h,.4,i%2?0xd7d1c0:0xccc6b6);
        }
      }
      for(let i=-6;i<=6;i++)for(const s of [-1,1]){
        obstacles.push({x:tx+i,z:tz+6*s,r:.61},{x:tx+6*s,z:tz+i,r:.61});
      }
      // Low sill crests break the flow at the edge of the stilling basin.
      for(const {x,z,width} of shoals){
        box(x,feedWater-.101,z,width,.23,.54,0x857e6d);
        for(let i=0;i<18;i++){
          const u=(i+.5)/18-.5;
          box(x+u*width,feedWater-.04,z-.32,width/18-.012,.097,.24,0xaca994);
          if(i%3!==1)add('petal',x+u*width,feedWater-.049,z-.53-.24*sin(i*7),
            .14+.11*cos(i*3.4),.071,.15+.12*sin(i*5.2),0x706b54,i);
        }
      }
      // Short sedges cluster on the edges. Leave the flat centre bare
      // for the wagtails and reuse the vegetation batches on both banks.
      for(const [x,z,w,d,k] of bars){
        for(let i=0;i<21;i++){
          const a=i*2.4+z,r=.4+.125*sin(i*5+z)**2;
          const v=sin(a)*d*r,px=x+cos(a)*w*r+k*v,pz=z+v;
          for(let j=-1;j<=1;j++){
            const h=.09+.19*(.5+.5*cos(2*a+x+j));
            add('grass',px+.092*j,.022+h*.43,pz+.038*j,.037,h,.033,
              j===0?0x657934:i%3?0x8b994e:0xbfa562,a,.53*j);
          }
          if(i%3===0)add('petal',px,.018,pz,.12+.09*cos(a),.091,.16,0x827665,a);
        }
      }
    }
    // The existing upstream photo stop looks back across the forebay.
    bridgeX(44.8,66.2,33.5,2.48,1.08,GATE_Y,64);
    for(const x of [46,49.6,53.2,56.8,60.4,64]){
      box(x,5.1,33.5,.75,2.64,2.45,conc2);
      box(x,6.14,33.5,1.06,.28,2.52,trim);
    }
    // ── 三座小桥：思源桥、清渠桥、湖东桥；渠岸石砌与路灯 ───────────────
    {
      const canalBridge=(z,x0,x1,name,sx0,sx1)=>{
        bridgeX(x0,x1,z,2.9,1.36,BRIDGE_Y,canalRailEnd(z));
        box(x0+.7,5.75,z,1.3,.86,3.3,0xb8b19d);box(x1-.7,5.75,z,1.3,.86,3.3,0xb8b19d);
        box(x0+.7,6.21,z,1.5,.16,3.5,0xdcd5c0);box(x1-.7,6.21,z,1.5,.16,3.5,0xdcd5c0);
        const mc=canalC(z);
        box(mc,4.85,z,.95,2.7,3.0,0xa8a18e);box(mc,6.19,z,1.25,.2,3.3,0xd5ceb9);
        for(const x of [x0+.9,canalRailEnd(z)-.35])for(const s of [-1,1])bollard(x,z+s*1.5,6.45);
        level(floor(sx0,sx1));sign(sx0,sx1,name,0);level(0);
      };
      canalBridge(50,49,70.5,'思源桥',48.0,52.6);
      canalBridge(72,48.5,70.8,'清渠桥',47.4,74.4);
      canalBridge(104,48.5,70.8,'湖东桥',47.4,106.6);
      // Stone coping along both canal banks, with gaps at the gate and bridges.
      const gaps=[[31.6,35.9],[48.2,51.8],[70.2,73.8],[102.2,105.8]];
      const gap=z=>gaps.some(([a,b])=>z>a&&z<b);
      for(let z=36.7;z<=149;z+=1.55){
        if(gap(z))continue;
        const c=canalC(z),w=canalW(z);
        for(const s of [-1,1]){
          const x=c+s*(w+.02);
          box(x,5.79,z,.68,.54,1.62,(Math.round(z*2)+s)%3?0xc7c0ab:0xb8b09b);
          box(x,6.07,z,.78,.1,1.64,0xdcd5c0);
        }
      }
      for(let i=0;i<72;i++){
        const z=rand(37,148),c=canalC(z),w=canalW(z),s=(i%2?1:-1);
        if(gap(z))continue;
        const x=c+s*(w-rand(.25,1.1)),h=rand(.5,1.05);
        add('grass',x,5.74+h*.42,z,.07,h,.055,i%3?0x99983d:0x74882c,rand(0,6),rand(-.2,.2));
        if(i%5===0)add('petal',x,5.74+h*.92,z,.05,.2,.05,0xb68e56,i*1.3);
      }
      for(const [x,z] of [[54.4,41.8],[65.9,59.2],[54.8,79.3],[65.6,91.8],[56.2,119.4],[68.6,135.2],[68.6,29.4]])
        add('petal',x,5.9,z,.62,.42,.56,0x8b867c,rand(0,6));
      lampAt(73.5,25.26,2.7);
      for(const z of [38,58,78,94,110,126,142])lampAt(canalC(z)+canalW(z)+5.0,z,2.7);
      benchR(70.6,61.5,-PI/2);benchR(70.8,88.0,-PI/2);benchR(72.4,119.4,-PI/2);
    }
    // ── 九公寨：山径、山门石、望河台、翠微亭 ─────────────────────────────
    {
      // 山门石: 九公寨 stele just north of 思源桥's east landing.
      box(72.4,6.25,49.4,1.2,.5,3.8,0xb3ad9b);
      box(72.4,7.3,49.4,.5,2.1,3.2,0xd0cab6);
      box(72.4,8.4,49.4,.66,.2,3.4,0xe6dfc9);
      obstacles.push({x:72.4,z:49.4,r:1.25});
      // 望河台: a small flagstone terrace at the western foot of the hill.
      for(let i=0;i<8;i++)for(let j=0;j<6;j++){
        const x=71.4+i*.72,z=43.2+j*.62;
        if((i+j)%2&&i>0&&i<7&&j>0&&j<5)continue;
        box(x,floor(x,z)+.04,z,.68,.08,.58,(i+j)%2?0xc8c0ac:0xbdb5a2);
      }
      for(const [x,z] of [[71.2,43.0],[75.2,43.0],[75.2,46.5],[71.2,46.5],[71.2,44.8]]){
        add('pole',x,floor(x,z)+.5,z,.075,1.0,.075,0x6b4528);
        add('petal',x,floor(x,z)+1.03,z,.085,.09,.085,0xd0a85c);
      }
      for(const [x,z] of [[71.2,43.0],[75.2,43.0],[75.2,46.5]])
        box(x,floor(x,z)+.82,z,.1,.1,.6,0x89603a);
      box(73.2,floor(73.2,43.0)+.76,43.0,4.0,.1,.1,0x89603a);
      benchR(74.0,43.8,PI);
      level(floor(71,47));sign(71,47,'望河台',PI/2);level(0);
      // Trail furniture: posts on the outside of the bends, boulders and lamps.
      for(const [x,z] of [[77.4,54.4],[87.6,60.8],[105.8,54.2],[105.2,39.4],[86.4,35.6],[78.4,47.2],[94.4,62.4],[73.6,62.6]]){
        add('pole',x,floor(x,z)+.42,z,.09,.92,.09,0x6b4528);
        add('petal',x,floor(x,z)+.9,z,.1,.1,.1,0xd0a85c);
      }
      for(const [x,z,h] of [[84.6,59.2,.9],[109.9,50.4,1.05],[106.6,39.0,.8],[89.6,33.2,.7],[78.2,46.2,.75],[80.8,57.6,.65],[70.4,60.2,.7]])
        add('petal',x,floor(x,z)+.26,z,h*1.25,h*.72,h,0x8b867c,rand(0,6));
      lampAt(67.45,64.0,2.5);lampAt(87.0,37.2,2.3);lampAt(100.2,48.8,2.4,false);
      // Summit: 翠微亭 + a bench looking over the dam.
      const sy=floor(97,47);
      level(sy);shelter(97,47,5.8,4.8);
      box(97,-.15,47,6.6,.28,5.8,0xb9b29f);
      box(97,-.04,47,6.0,.14,5.2,0xcfc8b2);
      level(0);
      benchR(92.2,49.4,-PI/2);
      // Keep the board clear of the pavilion post and the sightline to the sluice.
      level(floor(92.5,43.4));sign(92.5,43.4,'九公寨',Math.atan2(3.5,4.1));level(0);
      // Hill forest: dense mixed trees on the slopes, clear of trail & summit.
      for(let i=0;i<340;i++){
        const a=rand(0,2*PI),r=rand(.16,1.04),x=HILL.x+cos(a)*HILL.rx*r,z=HILL.z+sin(a)*HILL.rz*r;
        const dx=x-96,dz=z-47.5,t=dx*-.958+dz*-.287,side=abs(dx*-.287-dz*-.958);
        if(hillH(x,z)<.25||road(x,z)<2.7||hypot(x-97,z-47)<5.6||abs(x-73.4)<4.2&&abs(z-44.6)<4.5||(t>4&&side<t*.46)||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.6)||plan.stations.some(s=>hypot(s.x-x,s.z-z)<7))continue;
        level(floor(x,z));tree(x,z,rand(4.8,10.2),[0x527342,0x6f8a43,0x8caa58,0x446c48][i%4]);
      }
      level(0);
      // Trail-side wildflowers and long grass.
      for(let i=0;i<620;i++){
        const a=rand(0,2*PI),r=rand(.12,1.02),x=HILL.x+cos(a)*HILL.rx*r,z=HILL.z+sin(a)*HILL.rz*r;
        if(road(x,z)<1.85||hypot(x-97,z-47)<4.6||abs(x-73.4)<3.6&&abs(z-44.6)<3.9||obstacles.some(o=>hypot(o.x-x,o.z-z)<1.6))continue;
        const y=floor(x,z),h=rand(.16,.52);
        add('grass',x,y+h*.3,z,.07,h,.05,i%2?0x89933a:0x70882c,i,.3);
        if(i%2)add('petal',x,y+h*.72,z,.058,.028,.058,i%3?0xf0cf54:0xe9e2c4,i);
        if(i%7===0)add('petal',x+.08,y+h*.5,z-.05,.07,.05,.07,0xd77f9c,i);
        if(i%9===0)add('petal',x,y+.42,z,.62+rand(0,.3),.46+rand(0,.2),.55+rand(0,.3),i%2?0x5d7a44:0x6f8a43,i*1.3);
      }
    }
    // Sparse reed beds follow the eastern waterline. Keep open windows
    // at both birding stops instead of growing stems across their views.
    level(0);
    for(let i=0;i<260;i++){
      const z=-174-i*.77;
      if(abs(z+177)<5||abs(z+280)<5||sin(z*.19)<-.3)continue;
      const x=bank(z)-1.1+.78*sin(i*2.4),h=.7+.45*cos(i*1.3);
      add('grass',x,lowerWater+h*.4,z,.09,h,.07,i%3?0x99983d:0x74882c,i,.22*sin(i));
      if(i%5===0)add('petal',x,lowerWater+h*.84,z,.05,.2,.05,0xb68e56,i*1.3);
    }
    // ── 扩建：丰源湖环湖步道、入水口木桥与湖心栈桥 ───────────────
    level(PIER_Y);
    // Build the two board runs flush, with stringers, keyed rails and
    // continuous bearings below them. Leave the sight line at the tip open.
    add('planking',-12,-.075,81.2,3.24,.15,31,0x987458,PI/2);
    add('planking',-12,-.075,88.63,2.6,.15,11.62,0x937055);
    const pierSignX=-19.9;
    const railRun=(a,b,z,alongZ=false)=>{
      const span=b-a,n=Math.ceil(span/1.92),mid=(a+b)*.5;
      const rail=(u,y,w,h,d,c,kind='beam')=>add(kind,alongZ?z:u,y,alongZ?u:z,w,h,d,c,alongZ?PI/2:0);
      rail(mid,.07,span,.14,.145,0x594735);
      rail(mid,.725,span,.09,.114,0x896248,'slat');
      rail(mid,.358,span,.067,.062,0x77573e);
      // The two corner posts at the T belong to the long rails.
      for(let i=0;i<=n;i++){
        if(!alongZ&&z>82&&((!i&&a===-10.67)||(i===n&&b===-13.33)))continue;
        const u=a+i*span/n;
        // The sign's centre upright doubles as the nearest rail post.
        if(!alongZ&&z<81.2&&abs(u-pierSignX)<.55)continue;
        rail(u,.388,.123,.87,.123,0x664a37);
        rail(u,.15,.16,.18,.16,iron);
        rail(u,.848,.158,.058,.158,0x9e8356);
      }
    };
    railRun(-27.42,3.42,79.73);railRun(-26.2,-13.33,82.67);railRun(-10.67,2.2,82.67);
    for(const s of [-1,1]){
      railRun(82.67,94.36,-12+s*1.33,true);
      box(-12,-.26,81.2+s*1.16,31,.23,.19,0x534135);
      box(-12+s*.95,-.265,88.63,.18,.24,11.62,0x554336);
      for(const z of [84.6,87.6,90.6,93.4])add('pole',-12+s*.95,-1.97,z,.135,3.2,.135,0x534033);
    }
    for(const x of [-26.9,-21,-12,-3,2.9]){
      add('concrete',x,-1.77,81.2,1,2.28,2.8,0x8f897a);
      add('ashlar',x,-.51,81.2,1.18,.28,3.1,0xb6af9b);
    }
    for(const x of [-27.81,3.81])
      add('flagstone',x,-.554,81.2,.62,1.1,3.47,0xada99a);
    // Fasten the pier name to the outside edge, off the walking line.
    sign(pierSignX,79.73,'丰源湖栈桥',0,{kind:'lake'});
    box(pierSignX,1.215,79.73,1.36,.079,.13,woodDark);
    box(pierSignX,.118,79.73,.174,.25,.18,iron);
    for(const s of [-1,1])box(pierSignX+s*.237,1.004,79.73,.66,.066,.076,woodDark,0,0,s*.76);
    level(floor(-12,139.4));shelter(-12,139.4,6.2,5);
    box(-12,2.588,137.405,1.956,.634,.108,0x492e23);
    for(const x of [-14.43,-9.57])for(const z of [137.53,141.27]){
      add('ashlar',x,.047,z,.44,.30,.44,0x9d9988);
      add('pole',x,.193,z,.216,.08,.216,0xbfb9a5);
    }
    level(floor(-16.4,136.6));sign(-16.4,136.6,'丰源湖南堤',0,{kind:'lake',shoe:true});
    // 望湖阁. A clear walk-through between the four pillars replaces the
    // old cylinder which blocked even the open bays. The upper gallery
    // and swept tile skirts share the same atlas as 清源楼.
    const {x:tx,z:tz,y:ty,rise,steps}=lookout;
    level(ty);
    steps.forEach((r,i)=>add('flagstone',tx,i*rise+(i?rise/2:0),tz,2*r,i?rise:rise*2,2*r,i===2?0xc9bfa9:0xaea996));
    for(const a of [-1,1])for(const b of [-1,1]){
      const x=tx+a*2,z=tz+b*2;
      post(x,z,4.16,.187,0x843e2a,'lacquer');
      add('ashlar',x,.56,z,.53,.27,.53,0x8c8879);
      add('pole',x,.696,z,.256,.12,.256,0xc1b9a4);
      for(const y of [.812,3.59])add('pole',x,y,z,.202,.11,.202,0xb08a51);
      box(x,3.86,z,.48,.29,.48,0x6b3829);
      box(x,4.04,z,.69,.12,.69,0x50716a);
      box(x-a*.43,3.61,z,1.24,.15,.155,0x653327,0,0,-a*.72);
      box(x,3.61,z-b*.43,.155,.15,1.24,0x653327,0,b*.72);
    }
    for(const s of [-1,1]){
      box(tx,3.971,tz+s*2,4.62,.275,.25,0x773628);
      box(tx+s*2,3.971,tz,.25,.275,4.45,0x773628);
    }
    box(tx,3.67,tz-2.127,2.54,.908,.178,0x492a1f);
    box(tx,4.147,tz,4.54,.14,4.54,0x533327);
    add('pole',tx,8.32,tz,.066,.86,.066,0x977741);
    add('petal',tx,8.72,tz,.172,.26,.172,0xc1984b);
    level(0);
    // 千米长堤. The top of the levee is level from -126 to -76.
    // Keep the continuous walking line open between the lamps and signs.
    add('pavers',38,1.178,-101,2.15,.172,50,0xb6a58f);
    for(let z=-112;z<=-76;z+=4){
      level(floor(33.2,z));
      post(33.2,z,.85,.12,0x989686);
      add('ashlar',33.2,.08,z,.37,.31,.34,0x87887b);
      if(z===-76)break;
      add('ashlar',33.2,.83,z+2,.155,.12,4,0xc0b69e);
      box(33.2,.43,z+2,.073,.075,4,0x545e57);
    }
    // Set local heights only once. Using floor() both here and in box()
    // used to lift the entire seat and its feet by a second metre.
    const furniture=[];
    function seat(x,z,angle){
      level(floor(x,z));
      const at=(u,v,y,w,h,d,c)=>add(w>1?'slat':'beam',x+u*cos(angle)+v*sin(angle),y,z-u*sin(angle)+v*cos(angle),w,h,d,c,angle);
      for(const u of [-.68,0,.68])furniture.push({x:x+u*cos(angle),z:z-u*sin(angle),r:.31,top:floor(x,z)+.96});
      for(const k of [-1,0,1])at(0,k*.174,.46,1.88,.078,.158,k?0x956643:0x835639);
      for(const k of [-1,1]){
        at(0,-.26,.79+k*.09,1.88,.148,.06,k<0?0x805037:0x966547);
        at(.71*k,0,.151,.116,.56,.405,0x454c47);
        at(.71*k,-.319,.645,.077,.626,.07,iron);
        at(.71*k,-.075,.39,.107,.08,.56,iron);
      }
      level(0);
    }
    for(const z of [-92,-108])seat(35.1,z,-PI/2);
    for(const x of [-27.5,4.5])seat(x,138.4,PI);
    level(floor(40.8,-101.5));sign(40.8,-101.5,'千米长堤',.84,{shoe:true,kind:'lake'});
    for(const [x,z,h,c] of [[31.49,-80.2,8.2,0x778f50],[30.4,-85,8.8,0x8aa653],[30.2,-92,8.4,0x8aa653],[32.98,-120,8.9,0x738747],[45,-82,7.2,0x7a9b4a],[45,-100,7.6,0x7a9b4a],[45,-112,7.4,0x7a9b4a]]){
      level(floor(x,z));tree(x,z,h,c);
    }
    level(0);
    lampAt(35.0,-82,2.5);lampAt(35.0,-97,2.5);lampAt(35.0,-111,2.5);
    // 淠史杭工程展览馆. The doors, bays, main beam and roof all meet
    // the same landing. The sign bears on the beam, clear of the eaves.
    {
      const f=forecourt,top=f.paving+(1+f.steps)*f.rise;
      const stone=0xb2ad9c,frame=0x656f6b,glass=0x45626a;
      const length=f.front-f.landing;
      add('flagstone',f.x,f.paving-.125,f.front-length/2,2*f.half,.25,length,0xbdb7a8);
      add('ashlar',f.x,top/2-.085,(f.landing+f.back)/2,2*f.half,top+.03,f.landing-f.back,stone);
      add('flagstone',f.x,top-.035,(f.landing+f.back)/2,2*f.half,.07,f.landing-f.back,0xc3bdac);
      for(let i=0;i<f.steps;i++){
        const h=f.rise*(f.steps-i),z=f.landing+(i+.5)*f.tread;
        add('ashlar',f.x,f.paving+h*.5,z,2*f.stairHalf,h,f.tread,0xb3b0a4);
        for(const s of [-1,1])add('ashlar',f.x+s*(f.stairHalf+.16),f.paving+h*.5+.08,z,.32,h+.16,f.tread,0x898b83);
      }
      add('plaster',58,3.06,-133,24.4,5.06,12.4,0xede6d4);
      add('ashlar',58,.875,-133,24.62,.57,12.58,0x98988f);
      add('plaster',58,5.95,-133,25,1.04,13.16,0x924734);
      add('ashlar',58,6.51,-133,25.68,.18,13.72,0xd7d0be);
      add('gable',58,6.50,-133,24.31,6.46,13.53,0xbfb59f);
      for(const s of [-1,1]){
        add('pantile',58,8.12,-133+s*3.48,26.1,.24,7.82,0x415059,0,s*.44);
        box(58,6.44,-133+s*7.04,26.16,.18,.19,0x2c3a41);
        for(let i=-1;i<=1;i++){
          add('glazing',58+s*12.22,3.16,-133+3.47*i,.14,2.85,2.04,glass);
          add('ashlar',58+s*12.32,1.705,-133+3.47*i,.38,.12,2.23,stone);
        }
        box(58+s*11.62,3.45,-126.69,.16,5.72,.24,frame);
      }
      box(58,9.78,-133,26.4,.31,.64,0x27373c);
      for(let i=-4;i<=4;i++){
        add('glazing',58+i*2.5,3.22,-139.23,1.73,2.74,.14,glass);
        add('ashlar',58+i*2.5,1.81,-139.32,1.97,.14,.36,stone);
      }
      // A deep, supported porch, with a dark shadow line above the glazing.
      add('ashlar',58,5.04,-125.96,23.58,.23,2.35,0xc9c1a6);
      box(58,5.23,-125.15,23.35,.18,.55,0x623b2e);
      add('plaster',58,5.86,-125.32,23.27,1.11,.94,0x8a3f32);
      add('ashlar',58,6.48,-125.69,23.78,.17,1.98,0xd6cab1);
      for(const x of [47.5,51.5,64.5,68.5]){
        add('ashlar',x,2.87,-125.26,.49,4.29,.49,0xe3dac4);
        add('ashlar',x,.85,-125.26,.68,.54,.68,0x8b8b80);
        add('ashlar',x,4.8,-125.26,.78,.31,.8,0xc1b295);
        obstacles.push({x,z:-125.26,r:.43});
      }
      for(const s of [-1,1]){
        for(let i=0;i<5;i++)
          add('glazing',58+s*(2.54+1.71*i),3.03,-126.72,1.67,3.55,.2,0x506e78);
        add('ashlar',58+s*5.97,1.195,-126.56,8.65,.145,.48,stone);
        add('glazing',58+s*.8,1.995,-126.54,1.58,2.76,.22,0x334b4e);
        box(58+s*1.61,2,-126.42,.098,2.81,.25,frame);
        box(58+s*.80,.855,-126.40,1.51,.41,.075,frame);
        box(58+s*.149,1.89,-126.38,.061,.66,.16,0xc09b61);
        box(58+s*4.3,4.845,-125.92,1.37,.17,.47,0xe6dfba);
      }
      add('glazing',58,4.15,-126.56,3.22,1.3,.18,glass);
      box(58,3.444,-126.435,3.52,.13,.36,0x9e8351);
      // Flags and garden beds sit on the paving, away from the batter
      // that previously covered their bases. Leave the route from the west open.
      for(const x of [45.3,47.53,49.76]){
        add('ashlar',x,.21,-122.5,.53,.3,.53,0x858786);
        add('pole',x,2.71,-122.5,.052,4.81,.052,0xb6b8b2);
        add('petal',x,5.12,-122.5,.09,.09,.09,gold);
        for(let j=0;j<3;j++){
          const t=(j===1?-1:1)*.19;
          box(x+.195+.31*j,4.64-.028*j,-122.53,.32,.61,.024,j===1?0xa52821:0xb73728,t,0,-.087);
        }
        obstacles.push({x,z:-122.5,r:.12});
      }
      for(const s of [-1,1]){
        const x=58+s*8.23;
        for(const u of [-1.29,-.43,.43,1.29])furniture.push({x:x+u,z:-115.4,r:.64,top:1.23});
        add('ashlar',x,.359,-115.4,3.63,.62,1.17,0x918c81);
        add('ashlar',x,.698,-115.4,3.78,.122,1.31,0xb6ad9b);
        box(x,.763,-115.4,3.49,.069,1.04,0x584436);
        for(let k=-3;k<=3;k++){
          const h=.32+.09*sin(11*k+s);
          add('petal',x+k*.46,.818,-115.4,.43,h,.56,k%2?0x617638:0x556d39,k*.7);
          add('petal',x+k*.46,.819+h*.82,-115.18,.103,.084,.11,k%3?0xc59749:0xa06139);
        }
        seat(58+s*8.23,-117.35,PI);
      }
      // Stone tree well and a low retaining course below the canal road.
      add('ashlar',45,.121,-112,1.12,.15,1.12,0x868578);
      box(45,.2,-112,.91,.027,.91,0x514435);
      for(let k=0;k<7;k++){
        const x=72+.29*k,z=-111.3-2.25*k,h=1.27-.107*k;
        add('ashlar',x,h*.5-.14,z,.74,h+.32,2.28,0x8e897b,-.128);
        add('ashlar',x,h+.039,z,.91,.12,2.28,0xbcb4a1,-.128);
      }
      level(floor(53.5,-115.6));
      sign(53.5,-115.6,'淠史杭展览馆',0,{shoe:true,bg:'#2a4540',bd:'#baa978'});
    }
    level(0);
    // 新民居
    for(const [x,z] of newHouses){level(floor(x,z));lodge(x,z,rand(6.6,9),random()<.5?0xfff6dc:0xe6dec9)}
    level(0);
    // Museum and lakeside vegetation.
    for(const [x,z,h,c] of [[39.5,-128,8.6,0x7d984c],[78,-132,8.4,0x6f8d49],[81.1,-120,7.8,0x8aa653],[80,-142,8.2,0x6f8d49],[42,-142,8.4,0x7d984c],
      [14,138,7.6,0x7d984c],[28,140,8.2,0x94a45a],[33,132,7.4,0x7d984c]]){
      level(floor(x,z));tree(x,z,h,c);
    }
    for(const [a,h,c] of [[-160,7.6,0x7f9b4b],[-142,7.2,0x94a650],[-120,7.8,0x6d8c49],[-58,7.4,0x7f9b4b],[-34,7.2,0x94a650],
      [-12,7.6,0x6d8c49],[18,7.4,0x7f9b4b],[68,7.2,0x94a650],[116,7.8,0x6d8c49],[138,7.4,0x7f9b4b],[158,7.2,0x94a650]]){
      const r=a*PI/180,[x,z]=lake.point(r,1.13);
      level(floor(x,z));tree(x,z,h,c);
    }
    level(0);
    // Broken strips of gravel and reeds at the natural margins. Leave the
    // fishing ledges, masonry walls, feeding rocks and trails open. Use the
    // existing instanced grasses and low rocks, with a local placement seed.
    {
      let state=37512;
      const pick=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
      const straw=[0xeaff9e,0xe8f19c,0xffcb86,0xe1cc9d][season];
      const stoneColors=[0x81796c,0x918778,0x737168,0x676860];
      function tuft(x,y,z,h){
        const a=pick()*PI,lean=.26*sin(z*2.6);
        for(const angle of [a,a+1.57])add('rush',x,y+h*.384,z,h*(.72+.32*sin(x*3)),h,1,straw,angle,lean);
      }
      function fringe(edge,z,side,depth){
        const x=edge+side*depth;
        if(road(x,z)<1.55||waterDist(x,z)<.05||deckAt(x,z))return;
        const stony=depth<1.15||pick()<.21;
        const size=.46+.56*pick();
        for(let j=0;j<(stony?4:3);j++){
          const u=x+1.31*(pick()-.5),v=z+2.18*(pick()-.5),d=waterDist(u,v);
          if(d<.08||d>7.6||road(u,v)<1.28||deckAt(u,v))continue;
          const y=floor(u,v),angle=pick()*PI*2;
          if(stony){
            const r=(.08+.37*pick())*size;
            add('petal',u,y-.05,v,r*1.5,r*.76,r,stoneColors[Math.floor(pick()*4)],angle,.28*pick());
          }else{
            const h=(.44+pick()*.81)*size;
            tuft(u,y,v,h*1.28);
          }
        }
      }
      // Below the reservoir bluff the bank drops over a metre. Seed the
      // toe in the water rather than suspending stems at footpath height.
      for(let j=0;j<87;j++){
        const z=106+pick()*42,x=riverRight(z)-.6-pick()*1.14;
        if(abs(z-125)<.8)continue;
        const r=.21+.48*pick();
        add('petal',x,upperWater-.07,z,r*.94,r*.72,r*1.65,stoneColors[j%4],j,.17);
        if(j%3)tuft(x+.1,upperWater,z,.84+pick()*.69);
      }
      for(const [center,side] of [[-280,1],[-177,1],[-104,1],[-190,-1],[124,1]]){
        for(let j=0;j<60;j++){
          const z=center+(pick()-.5)*48;
          if(center>0&&z<108)continue;
          const x=center>0?riverRight(z):side>0?bank(z):riverLeft(z);
          fringe(x,z,side,.38+pick()*(1.25+3.7*(.5+.5*sin(z*.61))));
        }
      }
      // Break up the exposed face below the south walk with short
      // clumps of rushes. Leave the sight line from the central shelter
      // and the water in front of each of the fishing stakes clear.
      for(const [angle,spread] of [[54,5],[73,9],[81,3],[100,4],[108,7],[125,4]]){
        for(let j=0;j<16;j++){
          const a=(angle+spread*(pick()-.5))*PI/180;
          const [x,z]=lake.point(a,.931+.018*pick());
          if(lakeStakes.some(([u,,v])=>hypot(x-u,z-v)<3.5))continue;
          const h=.74+.52*pick();
          if(j%3)tuft(x,upperWater,z,h);
          else add('petal',x,upperWater-.08,z,h*.56,h*.43,h*.42,stoneColors[j%4],a,.18);
        }
      }
    }
    // 湖岸与入水口芦苇
    for(let i=0;i<230;i++){
      const a=rand(0,2*PI),k=rand(.925,1.02);
      const [x,z]=lake.point(a,k);
      if(abs(x+12)<3.8&&z<96)continue;
      if(x>-30&&x<6&&abs(z-81.2)<2.7)continue;
      const h=rand(.45,.95);
      add('grass',x,5.76+h*.42,z,.075,h,.06,i%3?0x99983d:0x74882c,rand(0,6),rand(-.2,.2));
      if(i%4===0)add('petal',x,5.76+h*.92,z,.05,.2,.045,0xb68e56,i*1.3);
    }
    for(let i=0;i<150;i++){
      const z=rand(63,68.8),x=rand(-bank(z)+2,bank(z)-2);
      const h=rand(.5,1);
      add('grass',x,5.76+h*.42,z,.08,h,.06,i%3?0x99983d:0x74882c,rand(0,6),rand(-.2,.2));
    }
    for(let i=0;i<140;i++){
      const z=rand(68,83),s=random()<.5?-1:1,x=mouthC(z)+s*(mouthW(z)+rand(.2,2.6));
      if(x>-30&&x<6&&abs(z-81.2)<2.7)continue;
      const h=rand(.5,1.05);
      add('grass',x,5.76+h*.42,z,.08,h,.06,i%3?0x99983d:0x74882c,rand(0,6),rand(-.2,.2));
    }
    // 花田与湖滨草甸
    for(let i=0;i<680;i++){
      const x=rand(34,124),z=rand(86,147);
      if(lakeD(x,z)<1.08||road(x,z)<1.8||z>134&&x<14||!dry(x,z,.9))continue;
      const y=floor(x,z),h=rand(.15,.52);
      add('grass',x,y+h*.3,z,.07,h,.05,i%2?0x89933a:0x70882c,i,.3);
      if(i%2)add('petal',x,y+h*.72,z,.055,.025,.055,i%3?0xf0cf54:0xe9e2c4,i);
    }
    for(let i=0;i<330;i++){
      const x=rand(-122,-62),z=rand(86,147);
      if(lakeD(x,z)<1.08||road(x,z)<1.8||!dry(x,z,.9))continue;
      const y=floor(x,z),h=rand(.15,.5);
      add('grass',x,y+h*.3,z,.07,h,.05,i%2?0x89933a:0x70882c,i,.3);
      if(i%2)add('petal',x,y+h*.72,z,.055,.025,.055,i%3?0xf0cf54:0xe9e2c4,i);
    }
    // East-bank meadow between the canal and the hill (wildflowers).
    for(let i=0;i<330;i++){
      const x=rand(70,126),z=rand(30,86);
      if(!dry(x,z,1.0)||road(x,z)<1.8||hillH(x,z)>.5)continue;
      const y=floor(x,z),h=rand(.15,.5);
      add('grass',x,y+h*.3,z,.07,h,.05,i%2?0x89933a:0x70882c,i,.3);
      if(i%2)add('petal',x,y+h*.72,z,.055,.025,.055,i%3?0xf0cf54:0xe9e2c4,i);
    }
    // 新区域的林带：避开老图核心、总干渠、九公寨山径与湖面。
    const blocked=(x,z)=>{
      if(!dry(x,z,2.7))return true;
      if(road(x,z)<2.7)return true;
      if(hillH(x,z)>.15||hypot(x-HILL.x,z-HILL.z)<33)return true;
      if(rectDist(x,z,34,84,-144,-106)<2)return true;
      if(z>-86&&z<24&&abs(x)<72)return true;
      if(z>=68&&lakeD(x,z)<1.16)return true;
      if(plan.stations.some(s=>hypot(s.x-x,s.z-z)<7.5))return true;
      return obstacles.some(o=>hypot(o.x-x,o.z-z)<4.3);
    };
    for(let i=0;i<596;i++){
      const x=rand(bounds.x0+12,124),z=rand(-176,146);
      if(blocked(x,z))continue;
      level(floor(x,z));tree(x,z,rand(4.2,10.2),[0x708841,0x9ba945,0x507342,0x8caa58][i%4]);
    }
    // 新增湖岸、堤脚、广场与加宽河岸的景石
    level(0); // The last tree has a local offset. Every rock uses world Y.
    // The two planted banks frame the long view down the central towpath.
    for(let z=-33;z<=14;z+=3.7)for(const s of [-1,1]){
      if(s<0&&z>-23&&z<-2)continue;
      const x=s<0?bank(z)+6.25:outlet(z)-half(z)-1.14;
      if(!dry(x,z,.75)||road(x,z)<1.52||obstacles.some(o=>hypot(x-o.x,z-o.z)<1.95))continue;
      level(floor(x,z));tree(x,z,7+1.3*sin(z),s<0?0x5a813e:0x557341);
    }
    level(0);
    // Plant at the built crest, not the submerged terrain underneath.
    for(const [x,z,h] of [[12.5,42.6,4.6],[18,43.6,6.7],[15,46.5,5.2],[17.6,50.9,4.8],[15.6,54.5,3.9]]){
      level(7.1-.035*(z-24));tree(x,z,h,0x739348);
    }
    level(0);
    for(const [x,y,z] of lakeRocks.concat(bayRocks,plazaRocks,rimRocks))
      rock(x,y,z,.72+random()*.45,.48+random()*.26,.6+random()*.3,random()*6);
    const shrubs=countryside({box,add,tree,obstacles,level},season);
    obstacles.push(...furniture);
    return shrubs;
  }
  // Five small swatches in one texture. Keep the tower a single draw
  // and do not disturb the seed used by the forest and the birds.
  function galleryAtlas(tex,grain){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const g=canvas.getContext('2d');
    let seed=7351;
    const rng=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const fade=(x,y,a,b,...colors)=>{
      const grad=g.createLinearGradient(x,y,a,b);
      colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
      return grad;
    };
    // Long cedar fibres. Turn the same swatch through 90° on uprights.
    rect(0,0,256,128,'#f6f3ed');
    for(let i=0;i<475;i++){
      const y=rng()*122+3,x=rng()*310-100;
      g.strokeStyle=i%4?'#7843271d':'#ffffff5c';g.lineWidth=.38+rng()*1.56;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+89,y+rng()*5-2.5,x+180,y);g.stroke();
    }
    // The bottom half of this quadrant is cut stone. Reuse the bank
    // texture's dry aggregate, without the vertical water tracks.
    const slab=g.createImageData(256,128);
    if(slab?.data?.length){
      for(let k=0;k<slab.data.length;k+=4){
        const v=222+.24*(grain[k]-127)+.32*(grain[k+1]-127)+.09*(grain[k+3]-127);
        slab.data[k]=slab.data[k+1]=v;slab.data[k+2]=v-4;slab.data[k+3]=255;
      }
      g.putImageData(slab,0,128);
    }
    // Each eave segment has a run of overlapping pans and raised rolls.
    rect(256,0,256,256,'#85817c');
    for(let j=0;j<8;j++){
      const x=256+j*32;
      for(let k=0;k<8;k++){
        const y=k*32,b=197+Math.floor(rng()*50);
        rect(x,y,32,30,fade(x,y,x+32,y,'#989089','rgb('+b+','+(b-6)+','+(b-14)+')','#cfc7b9'));
        rect(x,y+28,32,1,'#fff6d1');
      }
      rect(x+12,0,8,256,fade(x+12,0,x+20,0,'#817972','#fff8ef','#b9ad9d'));
    }
    // Dark reflected sky behind the red lattice, deep transom above it.
    rect(0,256,256,256,fade(0,256,0,512,'#243238','#53696c','#354747','#283539'));
    for(let i=0;i<115;i++)rect(rng()*230,300+rng()*204,24,rng()*2,'#c9e3d508');
    for(let j=0;j<=8;j++){
      rect(j*32-2,256,5,256,'#552620');
      rect(j*32,256,2,254,'#a0553c');
    }
    for(const y of [264,285,308,418,454,497])rect(0,y,256,5,'#7c402e');
    for(let j=0;j<4;j++){
      const x=j*64+4;
      rect(x,459,56,38,'#603124');rect(x+3,462,50,32,'#8d5138');rect(x+6,465,44,26,'#63382e');
      rect(x+12,266,3,21,'#a76340');rect(x+47,289,3,21,'#a76340');
    }
    // Studded paired entrance doors and bronze ring pulls.
    rect(256,256,256,256,'#3a211a');
    for(const s of [0,1]){
      const x=260+125*s;
      rect(x,256,121,256,fade(x,256,x,512,'#471e1a','#a44a30','#843226','#502a22'));
      for(const y of [287,373,466]){
        rect(x,y,121,12,'#581e18');rect(x,y,121,2,'#b57042');
        for(let i=0;i<5;i++){
          const u=x+13+i*23;
          rect(u-3,y+4,6,6,'#4b2e20');rect(u-2,y+3,5,5,'#c19857');
        }
      }
      for(let i=0;i<190;i++)rect(x+rng()*118,261+rng()*202,rng()*1.65,15+rng()*30,'#40161121');
      const u=x+(s?20:101);
      rect(u-9,386,18,23,'#472a1f');rect(u-7,387,14,18,'#b18850');
      g.strokeStyle='#251612';g.lineWidth=5;g.beginPath();g.arc(u,410,10,0,PI*2);g.stroke();
      g.strokeStyle='#c49559';g.lineWidth=3;g.beginPath();g.arc(u,408,10,0,PI*2);g.stroke();
    }
    const map=tex(canvas);
    map.anisotropy=2;map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
    return map;
  }
  // 清源楼 and 望湖阁 share a texture but keep independent bounds for
  // frustum culling, bird occlusion and shadows. Local +Z faces the viewer.
  function galleries(scene,occluders,tex,grain){
    const pos=[],rgb=[],uv=[],tints=new Map();
    const beam=0,tile=1,pane=2,door=3,post=4,stone=5;
    function quad(a,b,c,d,hex,shade=1,top=shade,part=beam,low=0,high=1){
      if(!tints.has(hex))tints.set(hex,new T.Color(hex));
      const {r,g,b:blue}=tints.get(hex);
      for(const v of [a,b,c,a,c,d]){
        const f=v===a||v===b?shade:top;
        pos.push(...v);rgb.push(r*f,g*f,blue*f);
        const u=v===a||v===d?0:1,q=v===a||v===b?low:high;
        const col=part===tile||part===door?1:0,row=part===pane||part===door?1:0;
        const span=part===beam||part===post||part===stone?122:250;
        const y=row*256+(part===stone?128:0)+3+(part===post?u:1-q)*span;
        uv.push((col*256+3+(part===post?q:u)*250)/512,1-y/512);
      }
    }
    const wood=0x9f4e36,slate=0x414b4c,clay=0xa8674e,trim=0xb99768;
    for(let side=0;side<4;side++){
      const C=cos(side*PI/2),S=sin(side*PI/2);
      const point=(u,y,d)=>[C*u+S*d,y,C*d-S*u];
      const face=(a,b,y,h,d,c,f=1,t=f,part=beam)=>
        quad(point(a,y,d),point(b,y,d),point(b,y+h,d),point(a,y+h,d),c,f,t,part);
      // Close the exposed edges of the joists and brackets. A flat face
      // disappears when looking up from the stairs or along the rail.
      const member=(a,b,y,h,back,front,c,part=h>b-a?post:beam)=>{
        face(a,b,y,h,front,c,1,.85,part);
        if(part===stone)face(b,a,y,h,back,c,.84,.76,stone);
        for(const u of [a,b])
          quad(point(u,y,back),point(u,y,front),point(u,y+h,front),point(u,y+h,back),c,.74,.67,part===stone?stone:post);
        for(const v of [y,y+h])
          quad(point(a,v,back),point(b,v,back),point(b,v,front),point(a,v,front),c,v===y?.56:1.05,undefined,part===stone?stone:beam);
      };
      for(let i=0;i<tower.tiers;i++){
        const base=1.38+i*3.74,w=i===0?5.61:4.88-.15*i;
        const lip=w+(i===0?2.39:1.68),last=i===tower.tiers-1;
        face(-w,w,base,3.8,w,wood,.82,.42);
        face(-w-.12,w+.12,base,.25,w+.12,i?wood:0xd7d3c4,1,1,i?beam:stone);
        face(-w,w,base+2.6,.3,w+.12,slate,.83);
        face(-w,w,base+2.89,.065,w+.13,trim);
        const step=2*w/5;
        for(let j=0;j<5;j++){
          const a=-w+step*j;
          const entry=!i&&j===2;
          face(a+.115,a+step-.115,base+(i?.51:.045),i?1.98:2.45,w+.032,
            0xffffff,1.18-(j%3)*.07,.83,entry?door:pane);
          if(!entry)face(a+step/2-.033,a+step/2+.033,base+.31,2.2,w+.056,wood,1,.72,post);
          face(a+.11,a+step-.11,base+1.93,.055,w+.06,wood);
        }
        for(let j=0;j<=5;j++){
          const x=step*j-w;
          if(i===0){
            member(x-.12,x+.12,base,2.74,w-.1,w+.15,wood);
            member(x-.17,x+.17,base,.19,w-.1,w+.2,0x959284,stone);
            const behindSign=side===3&&(j===2||j===3);
            member(x-.22,x+.22,base+2.43,.19,w,w+(behindSign?.20:.44),0x584234);
            member(x-.32,x+.32,base+2.62,.12,w,w+(behindSign?.22:.63),0x63807a);
          }else face(x-.12,x+.12,base,2.74,w+.15,wood,1.22,.73,post);
          face(x-.2,x+.2,base+2.55,.18,w+.17,0x496060);
        }
        if(!i){
          face(-6.45,6.45,.17,.14,6.47,0xdfddd0,1,1,stone);
          if(side===3)member(-1.57,1.57,3.14,.86,w+.03,w+.233,0x533125);
          for(let j=0;j<12;j++){
            const u=-6.45+1.075*j;
            const a=u+.01,b=u+1.065;
            face(j%2?a:b,j%2?b:a,.315,1.025,6.466,j%3?0xbab9ae:0xc5c2b4,.75,1.09,stone);
          }
          for(const edge of [-1,1]){
            member(edge*4.27-2.16,edge*4.27+2.16,1.97,.12,6.33,6.47,0xe9e4d7,stone);
            // Each joint has only one corner post and one cap.
            for(let j=0;j<8;j++){
              const v=edge*(2.14+.53*j);
              member(v-.059,v+.059,1.36,.67,6.34,6.46,0xd8d4c9,stone);
              if(!j)member(v-.10,v+.10,2.075,.11,6.30,6.50,0xaca998,stone);
            }
            if(edge>0){
              member(6.33,6.47,1.36,.67,6.33,6.47,0xd8d4c9,stone);
              member(6.30,6.50,2.075,.11,6.30,6.50,0xaca998,stone);
            }
          }
        }
        if(i){
          for(const h of [.37,.83])face(-w,w,base+h,.105,w+.17,wood,1.25);
          for(let j=1;j<20;j++)face(w*(j/10-1)-.04,w*(j/10-1)+.04,base+.37,.46,w+.18,wood);
        }
        // Fine blue-green lintel with a light inner edge, as on the gallery.
        face(-w-.16,w+.16,base+2.61,.105,w+.18,0x6e918b);
        // Hip roofs: the corners lift and project beyond the fascia.
        const roof=(u,f)=>{
          const r=lip+(last?.1-lip:w-1.1-lip)*f;
          return point(r*u,base+2.94+(last?2.68:1.08)*f*f+(1-f)*(.88*u**6-.12),r);
        };
        for(let j=0;j<10;j++){
          const a=j/5-1,b=(j+1)/5-1;
          const A=roof(a,0),B=roof(b,0),D=roof(a,.56),E=roof(b,.56);
          const lower=([x,y,z])=>[x,y-.15,z];
          quad(A,B,E,D,clay,1.18,1.04,tile,0,.56);
          quad(D,E,roof(b,1),roof(a,1),clay,1.04,last?1.16:.57,tile,.56,1);
          quad(lower(A),lower(B),B,A,slate);
          quad(point(w*a,base+2.74,w),point(w*b,base+2.74,w),lower(B),lower(A),0x55372c);
        }
      }
      face(-.22,.22,tower.height-.64,.64,.21,0x866041);
    }
    const material=new T.MeshLambertMaterial({map:galleryAtlas(tex,grain),vertexColors:true,side:T.DoubleSide});
    function place(name,base){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      const mesh=new T.Mesh(geo,material);
      mesh.name=name;mesh.position.set(base.x,base.y,base.z);
      mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);occluders.push(mesh);
      pos.length=rgb.length=uv.length=0;
    }
    place('清源楼',tower);

    // Two hipped roofs. The lower four slopes meet the window apron,
    // rather than running straight through a second set of columns.
    for(let side=0;side<4;side++){
      const C=cos(side*PI/2),S=sin(side*PI/2);
      const at=(x,y,r)=>[x*C+r*S,y,r*C-x*S];
      const band=(w,y,h,r,c,p=beam)=>quad(at(-w,y,r),at(w,y,r),at(w,y+h,r),at(-w,y+h,r),c,1,.72,p);
      band(1.4,5.16,.27,1.4,0x843c2c);
      band(1.4,5.43,.098,1.4,0x41615b);
      band(1.4,5.528,.032,1.4,trim);
      band(1.4,5.56,.96,1.4,0xffffff,pane);
      for(const x of [-1.36,0,1.36]){
        const a=x-.067,b=x+.067;
        quad(at(a,5.55,1.427),at(b,5.55,1.427),at(b,6.57,1.427),at(a,6.57,1.427),wood,1,.72,post);
      }
      band(1.4,6.52,.17,1.4,0x843c2c);
      for(const [lip,neck,base,rise,seat] of [[3.68,1.34,4.28,1.11,2.24],[2.56,.04,6.8,1.32,1.40]]){
        const roof=(u,t,dy=0)=>{
          const r=lip+(neck-lip)*t;
          return at(r*u,base+rise*t*t+(.41*u**6)*(1-t)+dy,r);
        };
        for(let i=0;i<8;i++){
          const a=i/4-1,b=a+.25;
          for(const [s,t] of [[0,.42],[.42,.75],[.75,1]])
            quad(roof(a,s),roof(b,s),roof(b,t),roof(a,t),0x677578,1.26,1.02,tile,s,t);
          quad(roof(a,0,-.14),roof(b,0,-.14),roof(b,0,-.096),roof(a,0,-.096),0x45615c);
          quad(roof(a,0,-.096),roof(b,0,-.096),roof(b,0,-.073),roof(a,0,-.073),trim);
          quad(roof(a,0,-.073),roof(b,0,-.073),roof(b,0),roof(a,0),0x45615c);
          quad(at(a*seat,base-.17,seat),at(b*seat,base-.17,seat),roof(b,0,-.14),roof(a,0,-.14),0x733b2b,.59,.94);
        }
      }
    }
    place('望湖阁',lookout);
  }
  // A single static shore mask for all water surfaces. Red = shallow silt,
  // green = canopy, blue = masonry. Two offset samples approximate broken
  // reflections from the bank and treetops without another scene render.
  function waterMask(obstacles){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=512;
    const g=canvas.getContext('2d');
    g.fillStyle='#000';g.fillRect(0,0,512,512);
    g.setTransform(1/3,0,0,1/3,300,392);
    for(const bar of bars){
      for(const [r,color] of [[1.18,'#600000'],[1.025,'#fa0000']]){
        g.beginPath();
        for(let i=0;i<24;i++)g.lineTo(...barPoint(bar,i*PI/12,r));
        g.fillStyle=color;g.fill();
      }
    }
    g.lineJoin='round';
    for(const side of [-1,1]){
      g.beginPath();
      for(const [z] of bend)g.lineTo(outlet(z)+side*half(z),z);
      g.strokeStyle='#00009a';g.lineWidth=7;g.stroke();
    }
    g.fillStyle='#0000e0';g.fillRect(25,16,46,8);
    for(const [x,z] of eastHomes)g.fillRect(x-3.5,z-5.25,7,10.5);
    for(const o of obstacles){
      if(!(o.crown||o.bark)||o.x< -570||o.x>340||o.z>198)continue;
      const r=o.crown?o.crown*.48:max(2,(o.r-.037)*16);
      g.beginPath();g.arc(o.x,o.z,r,0,2*PI);g.fillStyle='#00d000';g.fill();
    }
    return new T.CanvasTexture(canvas);
  }
  // Local game numbers in order along the walk, not postal addresses.
  // One small enamel sheet for all three houses. Each face is inset
  // from the lip of its own metal backing in the ordinary solid batch.
  function houseNumbers(scene,tex){
    const c=document.createElement('canvas');c.width=256;c.height=512;
    const g=c.getContext('2d'),p=numberPlate,positions=[],uv=[],index=[];
    let state=819;
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    village.forEach(([x,z],i)=>{
      const offset=i*168;
      g.save();g.translate(0,offset);
      const blue=g.createLinearGradient(0,0,0,168);
      blue.addColorStop(0,'#142c3b');blue.addColorStop(.17,'#416783');
      blue.addColorStop(.72,'#234564');blue.addColorStop(1,'#122c39');
      g.fillStyle=blue;g.fillRect(0,0,256,168);
      for(let k=0;k<560;k++){
        g.fillStyle=k%2?'#ffffff19':'#061a1e32';
        g.fillRect(random()*255,random()*166,1+random()*2,1.5);
      }
      for(let k=0;k<26;k++){
        const v=random()*242+7;
        g.fillStyle='#8b582556';
        g.fillRect(v,k%3===0?9:153,random()*4+1,random()*8);
      }
      g.strokeStyle='#dedecb';g.lineWidth=3;g.strokeRect(14,11,228,146);
      g.fillStyle='#e5e6d7';g.textAlign='center';g.textBaseline='middle';
      g.font='bold 34px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillText('东岸村口',128,41,176);
      g.fillRect(38,65,180,2);
      g.font='bold 88px Arial,sans-serif';
      g.fillStyle='#142433';g.fillText('0'+(i+1),129,117);
      g.fillStyle='#f6f2dc';g.fillText('0'+(i+1),128,115);
      for(const a of [30,226]){
        for(const [r,dy,color] of [[7,1,'#0c202f'],[5,-1,'#a3a59b'],[2,-3,'#e9e5cb']]){
          g.fillStyle=color;g.beginPath();g.arc(a,85+dy,r,0,2*PI);g.fill();
        }
      }
      g.restore();
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        positions.push(x+p.x+p.depth/2+.002,court+p.y+(v-.5)*(p.h-.009),z+p.z-(u-.5)*(p.w-.009));
        uv.push((7+u*242)/256,1-(offset+4+(1-v)*160)/512);
      }
      const j=4*i;
      index.push(j,j+1,j+2,j,j+2,j+3);
    });
    const geo=new T.BufferGeometry(),map=tex(c);
    map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.anisotropy=2;
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map}));
    mesh.name='东岸村口 · 搪瓷门牌';scene.add(mesh);
  }
  function create(scene,images,season=1){
    const obstacles=[],occluders=[],textures=[];
    const tex=(source,n=1,m=n)=>{
      const t=new T.Texture(source);t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(n,m);t.needsUpdate=true;textures.push(t);return t;
    };
    // Spring haze, clear summer, amber autumn and cool winter air.
    const [air,skyTint,earth,light,alt,grass]=[
      [0xa3d3dc,0xcdeaff,0xa4ad94,0xffefca,.69,0x91bf65],
      [0xb6dcd9,0xc9eaff,0x8fa6ad,0xffefc7,.86,0x6aba78],
      [0xf2d3aa,0xdae8ff,0x9e9791,0xffd595,.54,0xba9851],
      [0xb1d0e6,0xe2efff,0xa4b2c0,0xffe3ba,.42,0xaca886]
    ][season];
    scene.fog=new T.FogExp2(air,season===3?.00335:.00217);
    scene.add(new T.HemisphereLight(skyTint,earth,1.79));
    const sun=new T.DirectionalLight(light,2.94);sun.position.set(-192,alt*240,-115.2);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?1024:2048);
    Object.assign(sun.shadow.camera,{left:-225,right:225,top:158,bottom:-158,near:1,far:560});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00022;sun.shadow.normalBias=.038;scene.add(sun);
    // A single 16 KiB repeatable field supplies both ribbons and the falls.
    // Linear filtering replaces four sine hashes per noise sample.
    let rippleSeed=412;
    const samples=new Uint8Array(128*128);
    for(let i=0;i<samples.length;i++)samples[i]=(rippleSeed=Math.imul(rippleSeed,1664525)+1013904223)>>>24;
    const field=new T.DataTexture(samples,128,128,T.RedFormat);
    field.minFilter=field.magFilter=T.LinearFilter;
    field.wrapS=field.wrapT=T.RepeatWrapping;field.needsUpdate=true;textures.push(field);
    const finishMap=Patina.texture(T,textures);
    // An 8 KiB circular profile holds all three ridges. The original
    // harmonics are evaluated once here instead of at every horizon pixel.
    // A fourth channel holds broad, irregular pockets of valley mist.
    const ridgeCount=2048,ridges=new Uint8Array(ridgeCount*4);
    for(let i=0;i<ridgeCount;i++){
      const a=((i+.5)/ridgeCount-.5)*2*PI;
      for(let k=0;k<3;k++){
        const u=a+k*1.27;
        const h=.105-.032*k+.028*sin((5+k)*u)+.011*cos(12*u)+.005*cos(31*u);
        ridges[4*i+k]=Math.round((h+.02)*1275);
      }
      ridges[4*i+3]=Math.round(128+62*sin(4*a)+36*cos(10*a)+16*cos(26*a));
    }
    const profile=new T.DataTexture(ridges,ridgeCount,1,T.RGBAFormat);
    profile.minFilter=profile.magFilter=T.LinearFilter;profile.wrapS=T.RepeatWrapping;
    profile.needsUpdate=true;textures.push(profile);
    const pan=tex(images.mountsky),time={value:0};
    const sky=new T.Mesh(new T.SphereGeometry(148,32,16),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{grain:{value:field},pan:{value:pan},cloudField:{value:finishMap},
        solar:{value:sun.position.clone().normalize()},air:{value:scene.fog.color},ridges:{value:profile},t:time},
      vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:`uniform sampler2D pan,grain,ridges;uniform float t;uniform vec3 solar,air;varying vec3 ray;
        ${Patina.daylight(season)}
        void main(){
          vec3 v=normalize(ray);float h=v.y;
          vec2 bearing=normalize(v.xz+vec2(.00001));
          vec3 c=texture2D(pan,vec2(.65+.3*bearing.x,clamp(.616+h*.69,.61,.993))).rgb;
          c=daylight(mix(air,c,smoothstep(.01,.29,h)),v,solar,t);
          // Paint light in the sky only. Opaque ridgelines and the terrain
          // depth buffer must be able to hide the entire disc and halo.
          float r=length(v-solar);
          c+=vec3(1.,.77,.46)*(.48*exp(-r*6.)+.64*exp(-r*35.)+1.-smoothstep(.011,.013,r));
          // Slant the pools of light down the flanks. The profile and
          // grain repeat at the same bearing on both sides of the seam.
          if(h<.206){
            float u=.5+.15915494*atan(bearing.x,-bearing.y);
            vec4 crests=texture2D(ridges,vec2(u,.5));
            vec4 folds=texture2D(ridges,vec2(u+.004-.018*h,.5));
            float bristle=texture2D(grain,vec2(u*17.,h*2.4)).r-.5;
            float warm=smoothstep(.3,1.,dot(bearing,vec2(-.85749,-.5145)));
            vec3 mist=mix(air,vec3(1.,.787,.483),.07+.53*warm);
            c=mix(c,mist,(1.-smoothstep(.021,.179,h))*(.38+.21*warm));
            for(int i=0;i<3;i++){
              float k=float(i);
              float below=crests[i]*.2-.02-h+(.002+.0016*k)*bristle;
              float light=clamp(.42+6.*(folds[i]-crests[i])+.14*bristle,0.,1.);
              vec3 stone=mix(vec3(.011,.071,.108),vec3(.067,.270,.201),light);
              vec3 land=mix(air,stone,.49+.235*k-.05*warm);
              float basin=smoothstep(.001,.054,below+.028*(folds.a-.5));
              float valley=(.076-.036*k)+(.47+.24*crests.a)*basin;
              land=mix(land,mist,valley);
              c=mix(c,land,smoothstep(-.0013,.0013,below));
            }
            c=mix(c,air,.52*(1.-smoothstep(-.01,.032,h)));
          }
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.frustumCulled=false;sky.renderOrder=4;scene.add(sky);
    const soil=tex(images['soil-small'],29,35);
    soil.colorSpace=T.NoColorSpace;
    const duff=groundLitter(season,tex);
    // ── sign plates (canvas text) ──────────────────────────────────────────
    const nameplate=(text,w,h,px_,py,pz,ry=0,font=118,style={})=>{
      const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
      const kind=style.kind||(style.bg?'stone':'trail');
      Patina.sign(c.getContext('2d'),text,kind,'',Math.min(font,c.height*.67),style);
      const plate=style.depth?new T.BoxGeometry(w,h,style.depth):new T.PlaneGeometry(w,h);
      const map=tex(c);
      if(style.depth){
        map.anisotropy=2;
        map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
        // Sample a strip just inside the frame. Compressing the whole
        // inscription onto the edge bleeds gold at oblique angles.
        const {uv,normal}=plate.attributes;
        const tint=new Float32Array(uv.count*3);
        for(let i=0;i<uv.count;i++){
          const front=normal.getZ(i)>.5;
          if(!front){
            const end=Math.abs(normal.getX(i))>.5;
            const x=uv.getX(i),y=uv.getY(i);
            uv.setXY(i,end?.32+.08*y:.11+.78*x,.098+.042*(end?x:y));
          }
          tint.fill(front?1:normal.getY(i)>.5?.86:.57,i*3,i*3+3);
        }
        plate.setAttribute('color',new T.BufferAttribute(tint,3));
      }
      const m=new T.Mesh(plate,new T.MeshBasicMaterial({map,vertexColors:!!style.depth,side:style.depth?T.FrontSide:T.DoubleSide}));
      m.name='横排头 · '+text;m.position.set(px_,py,pz);m.rotation.y=ry;scene.add(m);occluders.push(m);return m;
    };
    const stoneStyle={bg:'#d8d1bb',fg:'#353b33',bd:'#9d937a'};
    nameplate('淠史杭工程展览馆',10.8,1.45,58,5.765,-124.765,0,88,
      {kind:'stone',bg:'#dbd5c2',bd:'#887753',fg:'#772e20',depth:.18});
    nameplate('横排头',5.54,1.28,113.35,13.02,20,PI/2,188,{bg:'#dfd6b8',fg:'#783521',bd:'#96835b'});
    nameplate('横排头',5.54,1.28,112.65,13.02,20,-PI/2,188,stoneStyle);
    for(const side of [-1,1])nameplate('横排头',4.1,1.02,spine(archZ),crest+5.47,archZ+side*.231,
      side<0?PI:0,196,{bg:'#ded7bc',fg:'#8d3826',bd:'#a18e6a'});
    galleries(scene,occluders,tex,finishMap.image.data);
    houseNumbers(scene,tex);
    nameplate('清源楼',2.96,.75,tower.x-5.91,tower.y+3.57,tower.z,-PI/2,162,{kind:'temple',depth:.15});
    nameplate('观湖亭',1.86,.556,-12,floor(-12,139.4)+2.588,137.309,PI,188,
      {kind:'lake',bg:'#203d38',bd:'#c0aa80',fg:'#e1cf9f',depth:.084});
    nameplate('望湖阁',2.39,.774,lookout.x,lookout.y+3.67,lookout.z-2.27,PI,202,
      {kind:'temple',bg:'#39241d',bd:'#c19556',fg:'#efc983',depth:.108});
    for(const {side,text,w,h,font} of intakeBoards){
      const d=side*1.782;
      nameplate(text,w,h,55+d*sin(intakeYaw),crest+7.9,20.15+d*cos(intakeYaw),
        intakeYaw+(side<0?PI:0),font,{...stoneStyle,depth:.15});
    }
    for(const [name,x,z,w,s] of markers)
      nameplate(name,w,.92,x+s*.191,crest+1.01,z,s*PI/2,Math.min(174,826/name.length),stoneStyle);
    nameplate('九公寨',2.7,.84,72.14,7.36,49.4,-PI/2,134,stoneStyle);
    nameplate('翠微亭',2.3,.7,93.98,18.2,47.0,-PI/2,138);
    // ── unify the terrain: one heightfield built from floor() ────────────
    // Concentrate terrain samples on the canal, piers and winding intake.
    // Use wider cells in open water and beyond the playable banks.
    const GX0=-139,GX1=139;
    const columns=Array.from({length:165},(_,i)=>i).filter(i=>
      i>=92&&i<=126||i>=150||i>=56&&i<=58||
      [9,10,30,31,32,33,82,83,127,135,141].includes(i)||
      (i<33?i%2===0:i<92?i%5===0:i%3===0));
    // Sample both toes of the outer hills. Interpolating directly from
    // the valley to the far ridge buried houses and broke the eastern road.
    // The expanded west side used 29 m triangles right across the two
    // bird hides. Follow the west gravel bar and reservoir promontory.
    columns.push(5,5.5,6.5,7,7.5,28.5,29,29.5,30.5);
    // Refine the sloping toes below the village terraces.
    columns.push(116.5,117.5,130,131,133,134,136,137,139,140,142,143,145,146,148,149);
    columns.sort((a,b)=>a-b);
    columns.unshift(-24,-17,-11,-6);
    columns.push(164.5,165,165.5,166,166.5,167,168);
    // Re-use the southern grid. In the north pin the same columns to each
    // bank instead of extending a dense rectangular mesh across the valley.
    function northX(u,z){
      const w=riverLeft(z),e=bank(z),a=spine(z)+5.5,b=a+2*half(z);
      const knots=[[-24,-900],[-17,-795],[-11,-710],[0,w-75],[5,w-6],[6,w-1.5],[6.5,w+.8],[9,w+12],[82,e-21],[83,e-12],[92,e-.8],[93,e+2],
        [119,a-8],[124,a-1.5],[125,a],[127,a+3.8],[153,b-3.8],[155,b],
        [156,b+1.5],[158,b+8],[161,b+41],[164,max(288,b+69)],
        [165,max(328,b+101)],[166,max(384,b+152)],[167,b+270],[168,max(720,b+360)]];
      for(let i=1;i<knots.length;i++){
        const [j,x]=knots[i-1],[k,y]=knots[i];
        if(u<=k)return x+(y-x)*(u-j)/(k-j);
      }
    }
    const northRows=new Set([-1304,-947,-933,-921,-908,-895,-883,-875,...bend.map(p=>p[0]),...survey.levee.map(p=>p[1]),...shore.map(p=>p[1])]);
    for(let z=-1100;z< -184;z+=32)if(z< -947||z> -875)northRows.add(z);
    for(let z=-300;z< -260;z+=4)northRows.add(z);
    northRows.add(-194);
    const rows=[...northRows].filter(z=>z< -184).sort((a,b)=>a-b);
    for(let z=-184;z<=152;z+=2)
      if((z>=-92&&z<=94)||z===130||z%4===0||abs(z+112)<=16||abs(z+164)<=4)rows.push(z);
    // The last four-metre triangle across the south shore left the
    // waterline path as much as a metre above the visible bank.
    rows.push(-107,-105,-9,-7,79.54,82.86,134,135);
    rows.sort((a,b)=>a-b);
    rows.push(170,190,210,230,250,270,290,330,470,680,850);
    const nx=columns.length-1,nz=rows.length-1;
    // Rows stay horizontal but the columns bend with both banks. At this
    // Z, cut each trapezoid along PlaneGeometry's SW-to-NE diagonal.
    // Keep raised decks, stairs and the recessed towpath at their own level.
    let soilVertices;
    function terrainAt(x,z){
      let y=floor(x,z);
      const p=soilVertices,stride=3*(nx+1);
      if(z<p[2]||z>p[nz*stride+2])return y;
      let lo=0,hi=nz;
      while(hi-lo>1){
        const mid=(lo+hi)>>1;
        if(p[mid*stride+2]<=z)lo=mid;else hi=mid;
      }
      const start=lo*stride,t=(z-p[start+2])/(p[start+stride+2]-p[start+2]),s=1-t;
      for(let a=start;a<start+3*nx;a+=3){
        const b=a+stride;
        if(x<min(p[a],p[b],p[a+3],p[b+3])||x>max(p[a],p[b],p[a+3],p[b+3]))continue;
        const u=x-s*p[a+3]-t*p[b];
        const k=u<0?a:b,w=p[k+3]-p[k];
        if(!w)continue;
        const r=u/w;
        if(r>=-s&&r<=t)y=max(y,s*p[a+4]+t*p[b+1]+r*(p[k+4]-p[k+1]));
      }
      return y;
    }
    const groundMat=new T.MeshLambertMaterial({map:soil,vertexColors:true,side:T.DoubleSide});
    const groundColor=(x,z,wd)=>{
      if(wd<-.08)return new T.Color(0x5d6a58);
      if(x>74&&abs(z-20)<4)return new T.Color(0x898a79);
      if(z<16&&z>-68&&abs(abs(x)-bankRadius(x,z)-4)<2.2)
        return new T.Color(x<0?0xbbb7a7:wd<3.6?0xae6750:0x838884);
      if(x>41&&x<54&&z>=-57&&z<=-29)return new T.Color(0xbfb49c);
      if(z<16&&abs(canalEdge(x,z)-3.2)<1.8)
        return new T.Color(x>outlet(z)&&z>=forkZ?0x66714e:0x948d7a);
      const d=road(x,z),path=x>outlet(z)&&z>=forkZ&&z<15&&canalEdge(x,z)<10;
      const out=new T.Color(grass).lerp(new T.Color(0xc3a27a),path?0:max(0,min(1,2.25-d)));
      const hh=hillH(x,z);
      if(x>282||z>275||x< -676)
        out.lerp(new T.Color(0x456445),.75*blend((upland(x,z)+2)/17));
      if(hh>.4)out.lerp(new T.Color(0x8fa55b),min(1,hh/9)*.5);
      const wide=x< -139||x>185||z< -188||z>150;
      out.multiplyScalar(wide?1.43+.09*sin(x*.047+z*.027):1.33+.18*cos(.96*x+sin(z*.44))+.09*sin(x*.6-z*2.21));
      if(wd<1.7)out.lerp(new T.Color(0xb3a484),1-wd/1.7);
      return out;
    };
    {
      const geo=new T.PlaneGeometry(1,1,nx,nz),p=geo.attributes.position,colors=[],edgeDistance=[];
      // Run two grid columns behind the coping along the bend. An ordinary
      // rectangular cell would poke a triangle through the retaining wall.
      const dx=(GX1-GX0)/152,foot=Math.floor((33-GX0)/dx),join=Math.floor((46-GX0)/dx);
      for(let i=0;i<p.count;i++){
        const z=rows[Math.floor(i/(nx+1))],u=columns[i%(nx+1)];
        let x=u<=152?GX0+u*dx:GX1+(u-152)*5.5+max(0,u-163)*51+max(0,u-167)*265;
        // Keep full resolution at the bridges and intake. The extended
        // western floodplain uses coarser cells outside the central lake.
        if(x< -79)x+=(415/60)*(x+79);
        if(z<=-194)x=northX(u,z);
        else if(u<0)x=u===-24?-900:u===-17?-795:u===-11?-710:-638;
        // Pin the same two columns on either side of each bank. Joining
        // unrelated columns along a diagonal could cut a slit into dry land.
        if(z> -194&&z< -80&&u>=6&&u<=8){
          const edge=riverLeft(z);
          x=u===6?edge-1.5:edge+.8+(u-6.5)*3;
        }
        // Column 31 is the level ground sample for the macro site above the bank.
        if(z>=94&&z<=152&&u>=29&&u<=30.5){
          x=riverRight(z)+(u-30)*3.6+.7;
        }
        // Pin the dry bridgeheads. The old 9 m cells ran from the
        // submerged bed to the bank, leaving a gap at the last board.
        const landing=z>=79.54&&z<=82.86;
        if(landing){
          if(u===60)x=-27.55;
          if(u===65)x=-24.5;
          if(u===75)x=.5;
          if(u===80)x=3.55;
        }
        if(z>=132&&z<=136&&u===70)x=lake.x;
        const wall=z>=-27&&z<=16&&u>=foot&&u<join;
        if(wall){
          const lip=bank(z)+.81;
          x=u===foot?lip-.75:lip+(GX0+join*dx-lip)*(u-foot-1)/(join-foot-1);
        }
        // Never draw soil on the walking plane of a bridge. Expose the
        // submerged bed below its span and recess dry abutments below wood.
        const wd=waterDist(x,z),top=terrainHeight(x,z);
        let y=!deckAt(x,z)?top:wd<0?(z<19?-1.5:4.13):top-.18;
        // A sandbar masks swimming water but must never lift the terrain
        // up to the deck. Use the raw river bed under the crossing.
        if(crossing(x,z)&&reachD(x,z)<0)y=lowerWater-1.5;
        // Recess the coarse heightfield one cell behind the retaining walls.
        // Their coping carries the sidewalk all the way to the masonry lip.
        if(landing&&x>=-27.55&&x<=3.55)y=min(y,PIER_Y-.045);
        if(wall&&u===foot)y=-1.5;
        if(x>faceWest&&x<faceEast&&z>=8&&z<21)y=min(y,weirY(z)-.55);
        if(z>=roadStart&&z<=16&&canalEdge(x,z)<1.32)y=min(y,feedWater-.5);
        if(damAt(x,z)&&x>38&&x<70)y=min(y,feedWater-.25);
        if(abs(x-tower.x)<=13&&abs(z-tower.z)<=10)y=min(y,tower.y-.08);
        p.setXYZ(i,x,y,z);
        geo.attributes.uv.setXY(i,x/278,-z/336);
        edgeDistance.push(max(-6,min(14,wd)));
        const c=groundColor(x,z,wd);
        colors.push(c.r,c.g,c.b);
      }
      geo.setAttribute('bankDistance',new T.Float32BufferAttribute(edgeDistance,1));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
      soilVertices=p.array;
      Lowlands.ground(scene,geo,groundMat,occluders,3,4);
    }
    // ── water: downstream 淠河, upstream pool + 丰源湖, spillway sheets ────
    const rippleGLSL=`uniform sampler2D field;
      float noise(vec2 v){return texture2D(field,v/128.).r;}`;
    const reflectionMap={value:null};
    const reflected=`uniform sampler2D shore;
      vec3 bankLight(vec3 base,vec3 point,vec3 sight,float chop,float streak){
        vec2 uv=(point.xz*vec2(1.,-1.)+vec2(900.,360.))/1536.;
        vec2 along=sight.xz*vec2(-1.,1.)/max(.09,abs(sight.y));
        vec2 wave=vec2(chop-.76,streak-.5);
        vec3 nearBank=texture2D(shore,uv+(along*(2.8+wave.x)+wave*2.)/1536.).rgb;
        vec3 crowns=texture2D(shore,uv+(along*(12.+wave.y*4.)+wave*4.)/1536.).rgb;
        float reflectance=1.-smoothstep(.15,.83,abs(sight.y));
        vec3 shade=mix(vec3(.108,.142,.131),vec3(.033,.077,.051),crowns.g);
        base=mix(base,shade,reflectance*clamp(.55*nearBank.b+.84*crowns.g+.41*crowns.b,0.,.91));
        if(point.y<.1){
          float silt=texture2D(shore,uv+wave*.00057).r;
          base=mix(base,vec3(.18,.169,.109),silt*.66);
          base+=vec3(.12,.135,.12)*silt*smoothstep(.89,1.2,chop);
        }
        return base;
      }`;
    const apron=buildApron(scene,occluders,time,field,rippleGLSL,season,soil);
    function water(w,d,x,y,z,flow=0){
      const mat=new T.ShaderMaterial({uniforms:{t:time,shore:reflectionMap,field:{value:field},rush:{value:flow?1:0}},
        vertexShader:`varying vec3 p;void main(){vec4 a=modelMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,
        fragmentShader:`uniform float t,rush;varying vec3 p;
          ${rippleGLSL}
          ${reflected}
          void main(){
            vec3 v=normalize(cameraPosition-p);
            // Crest lines run across the sun path. Fade the finest
            // wavelets as their projected width drops below one pixel.
            vec2 wind=p.xz*mat2(.5145,-.85749,.85749,.5145);
            float chop=noise(wind*vec2(1.42,5.6)+vec2(0.,t*1.43));
            float fine=noise(wind*vec2(2.7,11.)+vec2(t*.3,-t*1.13));
            float spread=fwidth(wind.y);
            float detail=1.-smoothstep(.035,.37,spread);
            float w=.775+(chop-.5)*(.27+.73*detail)+(fine-.5)*(.55*detail);
            float r=clamp(1.-abs(v.y)+.14*(w-.775),0.,1.);
            float depth=noise(p.xz*.068+vec2(.0,t*.036));
            vec3 bed=mix(vec3(.005,.085,.096),vec3(.04,.26,.214),depth);
            float facing=max(0.,dot(v.xz,vec2(.85749,.5145)));
            float path=smoothstep(.943,1.,facing);
            vec3 sky=mix(vec3(.102,.382,.476),vec3(.41,.686,.702),depth);
            sky=mix(sky,vec3(.98,.72,.367),.36*path);
            vec3 col=mix(bed,sky,r*r*r);
            float edge=(1.-step(5.,p.x))*smoothstep(6.3,10.3,p.z+w*1.4)*(1.-step(19.,p.z))*(1.-smoothstep(.35,1.,p.y));
            float foam=0.,stream=0.;
            if(rush>.5||edge>0.)foam=noise(vec2(p.x*3.,p.z*.9+t*5.))+.43*noise(vec2(p.x*12.,p.z*2.+t*8.));
            if(rush<.5){
              // Use the same longer swells for reflections and the broken
              // path of sunlight beyond the finest ripples.
              float streak=noise(wind*vec2(.32,1.28)+vec2(t*.029,t*.54));
              float band=smoothstep(.718,.965,streak+.31*(w-.775)+.16*(depth-.5));
              float glint=smoothstep(.994,1.33,w)+.58*band*(1.-smoothstep(.45,2.,spread));
              col+=vec3(1.,.665,.246)*glint*(.045+1.32*path*path);
              col=bankLight(col,p,v,w,streak);
              stream=edge*(.21+.48*foam);
            }else{
              // Thin translucent lip, accelerating rivulets, then whitewater.
              float drop=19.5-p.z;
              float run=sqrt(.7+drop)*4.-t*4.;
              float volume=noise(vec2(p.x*.83,4.));
              float fall=noise(vec2(p.x*8.+.18*w,run*.66));
              float aeration=smoothstep(1.,10.,drop);
              float sheet=smoothstep(0.,1.5,drop);
              stream=sheet*clamp(.07+.26*volume+.38*fall+.28*aeration+.26*foam,0.,1.);
              col=mix(col,vec3(.1,.22,.225),sheet);
            }
            col=mix(col,vec3(.78,.852,.837)*(.66+.34*w),stream);
            // Keep the white spillway readable through a telephoto from the far bank.
            float haze=smoothstep(140.,625.,length(cameraPosition-p));
            col=mix(col,vec3(.417,.605,.60),haze*(1.-.72*max(rush,edge)));
            gl_FragColor=vec4(col,1.);
            #include <colorspace_fragment>
          }`});
      const geo=new T.PlaneGeometry(w,d,1,flow?28:1);
      geo.rotateX(-PI/2);
      if(flow){
        const pos=geo.attributes.position;
        for(let i=0;i<pos.count;i++)pos.setY(i,weirY(z+pos.getZ(i)));
        const body=geo.clone();
        body.translate(x,-.26,z);
        const bed=new T.Mesh(body,new T.MeshLambertMaterial({color:0x9d9c8e,side:T.DoubleSide}));
        scene.add(bed);occluders.push(bed);
      }
      const mesh=new T.Mesh(geo,mat);
      if(flow)mesh.name='主坝 · 常流溢洪面';
      mesh.position.set(x,y,z);scene.add(mesh);
    }
    water(940,1320,-200,lowerWater,-640.5,0);            // downstream reach to the north edge
    water(756,820,-176,upperWater,429.5,0);             // upstream pool, 丰源湖, canal base
    water(mainFace.width,10.5,mainFace.x,0,14.25,1); // continuous overflow face
    // Bounded canal surface above the river tailwater, under the approach
    // bridge. The two water bodies must not share a horizontal plane.
    // 总干渠 own water ribbon (calmer emerald canal, flows south).
    {
      const g=new T.PlaneGeometry(1,1,1,80),p=g.attributes.position,pos=[],uv=[];
      const z0=34.9,z1=840,n=81,idx=[];
      for(let i=0;i<=n;i++){
        const z=i===n?z1:z0+(151-z0)*i/80,c=canalC(z),w=canalW(z)+.2;
        pos.push(c-w,canalWater,z,c+w,canalWater,z);
        if(i<n){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
      }
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      for(let i=0;i<=n;i++)uv.push(0,0,1,0);
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();
      const mat=new T.ShaderMaterial({uniforms:{t:time,shore:reflectionMap,field:{value:field}},side:T.DoubleSide,
        vertexShader:`varying vec3 p;varying float bankUV;void main(){vec4 a=modelMatrix*vec4(position,1.);p=a.xyz;bankUV=uv.x;gl_Position=projectionMatrix*viewMatrix*a;}`,
        fragmentShader:`uniform float t;varying vec3 p;varying float bankUV;
          ${rippleGLSL}
          ${reflected}
          void main(){
            vec3 v=normalize(cameraPosition-p);
            float ripple=noise(vec2(p.x*1.7,p.z*.95+t*1.15))+noise(vec2(p.x*3.1+t*.35,p.z*2.8-t*.5))*.5;
            float streak=noise(vec2(p.x*7.2,p.z*.5+t*1.9));
            float fres=pow(1.-abs(v.y),2.2);
            float edge=1.-smoothstep(0.,.19,min(bankUV,1.-bankUV));
            float bands=noise(p.xz*.16+vec2(.0,t*.07));
            float sky=clamp(fres*.76+.14*(ripple-.51)+bands*.14,0.,1.);
            vec3 col=mix(vec3(.016,.15,.16),vec3(.23,.535,.68),sky);
            col=mix(col,vec3(.04,.067,.043),edge*(.29+.53*bands));
            col=bankLight(col,p,v,ripple,streak);
            col+=vec3(.86,.93,.72)*smoothstep(.92,1.42,ripple)*(.06+.23*streak);
            col+=vec3(.95,.99,.9)*smoothstep(.74,.95,streak)*.10;
            if(p.z>2.&&p.z<17.){
              float dist=min(abs(p.z-3.65),abs(p.z-10.05));
              float current=noise(vec2(p.x*8.+streak,p.z*13.+t*4.));
              float rapids=max(smoothstep(12.,17.,p.z),1.-smoothstep(.03,.67,dist));
              col=mix(col,vec3(.81,.87,.8),rapids*smoothstep(.48,1.26,current+.43*streak)*.72);
            }
            float farBank=smoothstep(64.,420.,length(cameraPosition-p));
            col=mix(col,vec3(.135,.207,.202)+.07*bands,farBank*.6);
            gl_FragColor=vec4(col,1.);
            #include <colorspace_fragment>
          }`});
      const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;scene.add(mesh);
      const slices=20-roadStart,feed=new T.PlaneGeometry(1,1,1,slices),attr=feed.attributes.position;
      for(let row=0;row<=slices;row++){
        const z=row===0?-1300:row+roadStart-1;
        for(let side=0;side<=1;side++)
          attr.setXYZ(row*2+side,outlet(z)+(side*2-1)*(half(z)+.19),feedWater,z);
      }
      scene.add(new T.Mesh(feed,mat));
    }
    let seed=774;
    const unit=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const froth=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshLambertMaterial({color:0xe4f9ff,transparent:true,opacity:.46,depthWrite:false}),360);
    const o=new T.Object3D();
    for(let i=0;i<froth.count;i++){
      o.position.set(mainFace.x+(unit()-.5)*(mainFace.width-.4),-.27,9.9-unit()**2*4.6);
      o.scale.set(.34+unit()*.95,.11+unit()*.3,.19+unit()*.44);
      o.updateMatrix();froth.setMatrixAt(i,o.matrix);
    }
    scene.add(froth);
    // ── 湖中生态：鱼群、睡莲与俯冲捕鱼的翠鸟和白鹭 ─────────────
    const lakeLife=(()=>{
      const W=5.73;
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
      const school=Fishing.school(scene,fish,W),fishMesh=school.mesh;
      const tint=new T.Color();
      fishMesh.name='heng-fish';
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
      const shoreline=(x,z)=>max(lakeD(x,z),1+(floor(x,z)-W)/7.4);
      const wet=(x,z)=>shoreline(x,z)<.997&&!deckAt(x,z);
      const feeding={line:W,posts:lakeStakes,wet,
        shoals:Fishing.margins(scene,lake,W,shoreline,wet,[-.837,-2.583])};
      const canal={line:feedWater,posts:beats.flat(),shoals:[],
        wet:(x,z)=>canalEdge(x,z)<-1&&waterAt(x,z)===feedWater};
      const minnows=[];
      for(const [cx,,cz] of canal.posts)for(let i=0;i<7;i++){
        minnows.push({cx,cz,r:1.65+fr()*1.8,flat:.71+fr()*.25,a:fr()*2*PI,
          w:(i%2?1:-1)*(.14+fr()*.29),size:.17+fr()*.1,bob:fr()*2*PI,color:i%3?0x8b9d96:0xafbbac});
      }
      const run=Fishing.school(scene,minnows,feedWater);
      run.mesh.name='heng-minnows';run.mesh.visible=false;
      function update(t,camera){
        const pos=camera.position;
        run.mesh.visible=canal.posts.some(([x,,z])=>(pos.x-x)**2+(pos.z-z)**2<60*60);
        if(run.mesh.visible)run.update(t);
        fishMesh.visible=padMesh.visible=(pos.x+12)**2+(pos.z-108)**2<128*128;
        if(fishMesh.visible)school.update(t);
      }
      return {update,feeding,fish,get fishMesh(){return run.mesh.visible?run.mesh:fishMesh},
        pads,padMesh,basins:[{feeding:canal,fish:minnows}]};
    })();
    if(typeof World!=='undefined'&&World.preload)setTimeout(()=>World.preload([0,6]).catch(()=>{}),0);
    const town=Lowlands.build(scene,7,obstacles,occluders,images,season);
    const cover=landCover(season,obstacles,town.shrubShadows);
    reflectionMap.value=waterMask(obstacles);textures.push(reflectionMap.value);
    const tiles=paving(season);
    textures.push(cover,tiles);
    finishBanks(town.basic,tiles,cover,field,soil,finishMap);
    // Share the baked understorey with the roads and shoulders.
    groundMat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{valleyCover:{value:cover},duff:{value:duff},grit:{value:field}});
      shader.vertexShader='attribute float bankDistance; varying float marginD;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        marginD=bankDistance;`);
      shader.fragmentShader='uniform sampler2D valleyCover,duff,grit; varying float marginD;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
        vec2 groundXZ=vMapUv*vec2(278./29.,336./35.);
        vec4 parcel=texture2D(valleyCover,(groundXZ+vec2(900.,360.))/1536.);
        vec2 turn=groundXZ*mat2(.13,.067,-.067,.13);
        float clumps=texture2D(grit,groundXZ*.003).r;
        float grain=texture2D(map,turn*.59).g;
        float edge=marginD+2.8*(clumps-.5)+1.3*(grain-.53);
        float damp=1.-smoothstep(-.4,2.1,edge);
        float strand=1.-smoothstep(.68,5.7,edge);
        vec3 base=diffuseColor.rgb;
        vec3 silt=mix(vec3(.27,.207,.129),vec3(.082,.076,.055),damp);
        vec3 bankMix=mix(base*vec3(.91,1.06,.89),silt*(.33+1.15*grain),strand*.91);
        vec4 dryLeaves=texture2D(duff,turn*1.48);
        vec3 surface=base*parcel.rgb*1.54+parcel.rgb*parcel.rgb*.29;
        vec3 land=mix(bankMix*(.73+.38*clumps+.18*grain),surface,parcel.a);
        float debris=dryLeaves.a*(1.-.82*parcel.a)*(1.-damp)*(.18+.73*clumps);
        diffuseColor.rgb=mix(land,dryLeaves.rgb,debris);`);
    };
    return {terrainAt,obstacles,occluders,lakeLife,apron,setSplats:()=>0,
      tick(t,camera,reduce){time.value=t;apron.tick(t,reduce);froth.position.y=.044*sin(7*t);lakeLife.update(reduce?0:t,camera);town.tick(camera)},
      dispose(){town.dispose();textures.forEach(t=>t.dispose())}};
  }
  // The overhead intake and tower must not block walkers on the road.
  function flightFloor(x,z){
    if(abs(x-tower.x)<5.6&&abs(z-tower.z)<5.6)return tower.y+tower.height;
    if(x>22&&x<72&&abs(z-18.4-abs(x-40)*3.5/(x<40?16:30))<2.12)
      return abs(x-40)<2?17.2:15.5;
    return max(floor(x,z),waterAt(x,z));
  }
  return {plan,chart,rideLane,flightFloor,reedTexture,survey,approachRoute,archZ,reachD,swimmingWater,bars,barVisitors,rockVisitors,feedingY,sill,island,spur,mainFace,apronVisit,sluiceVisit,foragers,entryBirds,spine,crossZ,crossing,waterAt,crest,create,bank,westBank,spill,tower,walkable,floor,onForecourt,road,bounds,lake,lakeD,pierAt,inletBridgeAt,deckAt,woodAt,
    lakeRing,birds,hint,furnish,outlet,half,edgePath,canalC,canalW,mouthC,mouthW,hillH,waterDist,dry,inCanal,atGate:gateAt,
    cuiBridgeAt,qingBridgeAt,huBridgeAt,damAt,oldBank0,
    spots:[...rocks,...posts,...lakeRocks,...bayRocks,...plazaRocks,...lakeStakes,...lakePools,...canalStakes]};
})();
