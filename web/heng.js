// Playable compression of the Pi River headworks. North (-Z) is downstream.
// The white headworks straddle the narrower right-bank channel. The low
// overflow crest spans the broad river. Retain the southern scenic loop.
// All spot heights are the surface under the feet, in game metres.
const Heng=(()=>{
  const {sin,cos,abs,min,max,hypot,PI,exp}=Math,T=THREE;
  const station=(name,x,z,yaw,pitch,day,dx,dy)=>({name,x,z,yaw,pitch,day,offset:[dx,dy]});
  // Local game elevations. The dry bridge is 7.75 m above the tailwater.
  // The intake feeds a separate, higher canal with a road on each bank.
  const lowerWater=-.27,upperWater=5.73,canalWater=5.744,feedWater=4.24;
  const crest=lowerWater+7.75,crossZ=-600,entryZ=crossZ+9,archZ=entryZ+16;
  // The river-side road curves behind a wooded bank before meeting
  // the intake. Share its cross sections with the canal, curbs and rails.
  const bend=[[-680,54.77],[-560,54.77],[-516,52],[-468,47],[-408,46],[-350,50],
    [-295,61],[-240,75],[-194,84],[-160,89],[-128,89],[-116,86],[-107,81],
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
  // Keep automatic rides through the gate on the same curves as the
  // walkable road. Each stop is still checked by the normal route planner.
  function approachRoute(from,to){
    const reverse=from.z>to.z,a=reverse?to:from,b=reverse?from:to;
    if(a.z> -200||abs(a.x-spine(a.z))>6||b.z< -70||b.x<0)return [];
    const turns=bend.filter(([z])=>z>a.z+1&&z<min(b.z-1,0)).map(([z,x])=>({x,z}));
    return reverse?turns.reverse():turns;
  }
  const approach=station('景区入口',spine(entryZ)-1.55,entryZ,PI-Math.atan(1.55/16),-.045,
    '身后是 S330 跨渠桥。穿过西岸大门，沿渠走过林荫弯道，看到白色闸楼后向右走到分流岛。',81,-12);
  const woodZ=-112;
  const plan={title:'横排头',cz:0,spawn:approach,note:'从北侧跨渠桥南的西岸大门出发，沿着总干渠向南走约 600 米，到右侧小广场看溢流坝，闸楼另一端的广场通往清源楼。南边是丰源湖，北边是淠河。加宽的淠河从溢流坝奔涌而下，绕过低草砾滩，在千米长堤和展览馆附近可经淠河木桥过河；东岸进水闸把水引入淠河总干渠，沿渠走过思源桥、清渠桥、湖东桥，可登九公寨翠微亭俯瞰大坝；北边可过北湾栈桥，绕回苏家埠纪念园与淠史杭展览馆。',stations:[
    station('听瀑滩',37,-15,-2.23,-.21,'朝西南看分流岛内侧的小坝，浅水里有小白鹭追鱼。靠近后打开地图选站，点「小坝放水」。',72,6),
    station('横排头大坝',7.2,17.6,-1.27,-.21,'从分流岛西端看湖水漫过 500 米长的低坝。抬头找黑鸢和鹗，去西岸人家请走北侧 S330 桥。',-80,-23),
    station('分流闸',28,20,1.57,.155,'闸楼西侧沿闸桥向西走约 14 米，向南沿石坡步道可上分流堤凉亭。向北看内侧小坝放水。',64,10),
    station('丰源湖',-118,124,-1.36,-.03,'从湖畔的亭子向北看，水鸭会游过近岸，对岸是九公寨。',-64,14),
    station('西岸人家',-509,-21,2.86,.035,'沿着白墙黛瓦的小巷散步，听树麻雀的叫声。',-72,-11),
    station('白鹭洲',-113,-58,-1.67,-.09,'在河心的砾石洲找白鹭、苍鹭和鸬鹚。',-64,-10),
    station('淠河木桥',0,woodZ,PI,-.042,'在展览馆西侧的木桥向南望，沿河心草滩寻找觅食的白鹡鸰。',18,28),
    station('东岸村口',51,-44,-1.28,.06,'顺着楼前的树影找鹊鸲，留意空地上跳着觅食的树麻雀。',60,8),
    station('丰源湖栈桥',-12,86.5,PI,-.07,'沿木栈桥走进湖心，看鱼群、睡莲和俯冲叼鱼的普通翠鸟。',8,48),
    station('丰源湖南堤',-12,135.3,0,-.05,'在观湖亭前回望湖心，小白鹭常在浅水里低头啄鱼。',-104,-12),
    station('千米长堤',38,-104,-PI/2,.02,'站在长堤上看加宽的河面，等苍鹭、鸬鹚在对岸落脚。',-16,48),
    station('苏家埠纪念园',-52,-92.8,0,.05,'穿过牌坊走进纪念园，瞻仰徐向前雕像和纪念碑。',-70,48),
    station('淠史杭展览馆',58,-111.5,0,.06,'在展览馆前回望千米长堤，了解淠史杭工程的故事。',4,-26),
    station('总干渠进水闸',55,33.5,.1,.14,'从上游看进水闸的另一面。过桥去东岸，沿渠向北就能走到闸楼下。',-86,22),
    station('思源桥',59.5,50,-.42,.02,'走到思源桥上，回望进水闸与溢流坝，再看渠水从桥下流向九公寨脚下。',72,18),
    station('九公寨',96,47.5,-1.28,-.06,'登上九公寨的翠微亭，俯瞰淠河、进水闸与丰源湖，再找林间的山雀和猛禽。',46,-22),
    station('东侧牌坊',132,20,-PI/2,.065,'从东边的林荫道走进广场，左转沿渠走到清渠桥就能看见清源楼。直走，穿过白色闸楼就到分流岛。',-72,-18),
    approach,
    station('分流堤凉亭',14,37,-.16,-.06,'从闸桥南面的石坡步道上亭，隔水眺望丰源湖和闸楼。',-62,43)
  ]};
  // The canal towpath runs south from the S330 bridge. The main river
  // crosses both map edges, with scenery continuing beyond the riding area.
  const bounds={x0:-551,x1:194,z0:-664,z1:276};
  const blend=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
  // ── 淠河: widened main channel, a broad reed bay to the north, and a wide
  //    mouth into 丰源湖. Beyond the memorial the bank narrows back so the
  //    dike, 纪念园 and 展览馆 keep their dry ground, then opens into the
  //    northern bay (z < -146).
  const oldBank0=z=>z<7?19.7+sin(z*.16)*1.2+cos(z*.27)*.62:z<=22?21:21+min(10,(z-22)*.42)+2*sin((z-22)*.19);
  const bayF=z=>z<-66?8*exp(-(((z+118)/18)**2)):0;
  const wideBank=z=>z<7?33.5+sin(z*.13)*2+cos(z*.22)*.9:z<=22?34.5:34.5+6.5*blend((z-22)/30)+1.8*sin((z-22)*.19);
  function bank(z){
    // The raised toes on both sides of the downstream channel meet the
    // natural bank at either end. Terrain, paths, wildlife and feet use it.
    if(z>=0&&z<8)return 34.4+5.6*blend(z/8);
    if(z>=8&&z<31)return max(33.8,wideBank(z))+5.5*blend((31-z)/8);
    if(z>=-68)return z>=-30&&z<=0?max(wideBank(z),33.8):wideBank(z);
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
  // The old east arm still winds around the memorial. Carry the main
  // current through the former floodplain on the far side of that island.
  const riverLeft=z=>z<0?-355-88*blend((-z-24)/80)+24*sin((z+25)/83)
    :-457+39*sin((z-25)/104);
  const riverRight=z=>z<0?-133+56*blend((-z-190)/200)+10*sin(z/81)
    :-134+15*sin(z/64)+40*blend((z-140)/190);
  const reachD=(x,z)=>x>=-50||z>=-5&&z<25?Infinity:max(riverLeft(z)-x,x-riverRight(z));
  const bankRadius=(s,z)=>s<0?westBank(z):bank(z);
  const spanTo=east=>({x:(east-westBank(20))/2,width:east+westBank(20)});
  const spill=spanTo(bank(20)),mainFace=spanTo(5),tower={x:87,z:76,y:6.65,height:30,tiers:7};
  // Downstream the canal runs beside the river beyond the intake. Leave
  // a continuous public path on both banks, curving around the village.
  // South of the entrance bridge the canal bends around the museum.
  // Share a piecewise linear cross-section with the rendered sidewalls.
  const halfAt=z=>17.65-9.15*blend((z+50)/62)+14*blend((-z-98)/90);
  const half=z=>{
    if(z<=-194)return 31.65;
    if(z>=-75&&z<=-50)return 17.65;
    if(z>=12)return 8.5;
    for(let i=1;i<bend.length;i++)if(z<=bend[i][0]){
      const a=bend[i-1][0],b=bend[i][0];
      return halfAt(a)+(halfAt(b)-halfAt(a))*(z-a)/(b-a);
    }
  };
  const outlet=z=>spine(z)+half(z)+5.5;
  const canalEdge=(x,z)=>abs(x-outlet(z))-half(z);
  const edgePath=(s,z)=>outlet(z)+s*(half(z)+3.2);
  // V-shaped concrete banks leave a dry maintenance ledge part way down.
  // The waterline is inset from the railing, not at the edge of the road.
  const shelf=feedWater+1.25,run=3.65,court=5.72;
  const village=[[44.6,-53,2],[44.6,-43,3],[44.6,-33,2]];
  const waterEdge=(x,z)=>canalEdge(x,z)+(z>=roadStart&&z<=16?run:0);
  function slopeY(d){
    if(d<1.55)return crest-(crest-shelf)*d/1.55;
    if(d<2.7)return shelf;
    return shelf-(shelf-feedWater)*(d-2.7)/(run-2.7);
  }
  const crossingX=outlet(crossZ),span=half(crossZ),railHalf=span+1.08;
  const crossing=(x,z)=>abs(z-crossZ)<=3.25&&x>=-506&&x<=crossingX+span+5.5;
  const bridgeY=x=>crest*blend((x+506)/36);
  const gateRise=(x,z)=>(crest-6)*max(0,1-max(0,(x-79)/7,(-82-x)/8))*blend((36.5-z)/5);
  const canalC=z=>z<=26?42:z>=36?(z>100?60+18*blend((z-100)/50):60):42+18*blend((z-26)/10);
  const canalW=z=>z>=34?5.8:5.8+7.5*blend((34-z)/9);
  // Wide river mouth between the upstream pool and 丰源湖 (z 68..82).
  const mouthW=z=>bank(68)*(1-blend((z-68)/13))+11*blend((z-68)/13);
  const mouthC=z=>-12*blend((z-68)/13);
  // 丰源湖: a closed basin south of the old reach, fed by that wide mouth.
  const lake={x:-12,z:108,rx:44,rz:28};
  const lakeD=(x,z)=>hypot((x-lake.x)/lake.rx,(z-lake.z)/lake.rz);
  // ── 九公寨: a small forested knoll east of the 总干渠, with a flat summit.
  const HILL={x:97,z:47,rx:26,rz:22,h:8.6};
  const hillH=(x,z)=>{const d=hypot((x-HILL.x)/HILL.rx,(z-HILL.z)/HILL.rz);return d>=1?0:HILL.h*blend(min(1,(1-d)*1.6))};
  // ── Decks: analytic heights shared by floor(), walkable(), chart and scene.
  const PIER_Y=6.45,BRIDGE_Y=6.45,GATE_Y=6.6,WOOD_Y=1.36,NORTH_Y=.42;
  const railZ=3.8;
  const faceWest=mainFace.x-mainFace.width/2,faceEast=faceWest+mainFace.width;
  const overfall=(x,z)=>x>faceWest&&x<faceEast&&z>=9&&z<=19.5;
  // Always overtopped. The pool rolls over a rounded lip and the sheet
  // runs down to the apron, separate from the small controllable sluice.
  const weirY=z=>{
    const u=max(0,min(1,(19.5-z)/10.5));
    return upperWater-(upperWater-lowerWater)*u*u*(2-u);
  };
  const damAt=(x,z)=>abs(z-20)<=3.94&&x>=faceWest-2&&x<=73.4&&(x<=faceWest||x>=faceEast);
  const woodAt=(x,z)=>abs(z-woodZ)<1.53&&abs(x)<35.2;
  const gateAt=(x,z)=>z>=32.55&&z<=34.45&&x>=44.8&&x<=66.2;
  const cuiBridgeAt=(x,z)=>z>=48.8&&z<=51.2&&x>=49&&x<=70.5;
  const qingBridgeAt=(x,z)=>z>=70.8&&z<=73.2&&x>=48.5&&x<=70.8;
  const huBridgeAt=(x,z)=>z>=102.8&&z<=105.2&&x>=48.5&&x<=70.8;
  const northBridgeAt=(x,z)=>abs(z+164)<1.48&&abs(x)<bank(-164)+1.2;
  const pierAt=(x,z)=>abs(x+12)<=1.24&&z>=82.4&&z<=94.2;
  const inletBridgeAt=(x,z)=>x>=-27.5&&x<=3.5&&abs(z-81.2)<=1.35;
  const pavilionAt=(x,z)=>z>=23.85&&z<=40&&abs(x-14)<=(z<34?1.28:2.52);
  const pavilionY=z=>crest+min(1,max(0,(z-24)/10))*1.8;
  const deckAt=(x,z)=>pavilionAt(x,z)||damAt(x,z)||crossing(x,z)||woodAt(x,z)||gateAt(x,z)||cuiBridgeAt(x,z)||qingBridgeAt(x,z)||huBridgeAt(x,z)||northBridgeAt(x,z)||pierAt(x,z)||inletBridgeAt(x,z);
  const woodAt2=(x,z)=>woodAt(x,z)||inletBridgeAt(x,z)||pierAt(x,z)||cuiBridgeAt(x,z)||qingBridgeAt(x,z)||huBridgeAt(x,z)||northBridgeAt(x,z);
  // The east approach meets the top of the long levee, the west one
  // meets the floodplain. Match both ends to the receiving ground.
  const eastLanding=1.25*exp(-(((34.9-38)/6.5)**2));
  const woodHeight=x=>WOOD_Y+((x>0?eastLanding:0)-WOOD_Y)*min(1,max(0,(abs(x)-30.9)/4));
  const toeRise=(x,z)=>1.05*blend((z+32)/10)*blend((18-z)/15)*blend((x<0?westBank(z)+7+x:41-x)/3);
  // Blend into the deck from dry land without raising the water bed.
  function abutment(x,z,y,x0,x1,zc,width,top){
    const dx=max(0,x0-x,x-x1),dz=max(0,abs(z-zc)-width);
    return y+(top-y)*blend(1-hypot(dx,dz)/2.6);
  }
  function floor(x,z){
    if(overfall(x,z))return weirY(z)-.26;
    if(pavilionAt(x,z))return pavilionY(z);
    if(crossing(x,z))return bridgeY(x);
    if(damAt(x,z))return crest;
    const reach=reachD(x,z);
    if(reach<0)return (z<0?lowerWater:upperWater)-min(1.8,-reach*.47);
    if(woodAt(x,z))return woodHeight(x);
    if(gateAt(x,z))return GATE_Y;
    if(cuiBridgeAt(x,z)||qingBridgeAt(x,z)||huBridgeAt(x,z)||pierAt(x,z)||inletBridgeAt(x,z))return PIER_Y;
    if(northBridgeAt(x,z))return NORTH_Y;
    if(z<20){
      let y=6*blend((z-2)/14)+toeRise(x,z);
      // 千米长堤：东岸一条高出河滩的土石堤。
      if(z<-68&&x>22)y+=1.25*exp(-(((x-38)/6.5)**2))*blend((-z-68)/8);
      const b=bankRadius(x,z);
      if(z<-160&&z>-168&&abs(x)>=b)y=abutment(x,z,y,-bank(-164)-1.2,bank(-164)+1.2,-164,1.48,NORTH_Y);
      if(x>77)y+=(6-y)*blend((x-77)/6)*blend((z+6)/14);
      if(abs(x)<b)return -1.5;
      const d=canalEdge(x,z);
      if(d<0)return z>=roadStart&&z<=16&&d>=-run?slopeY(-d):feedWater-1.5;
      // A broad crown under both lanes, with a grassed batter down to the
      // floodplain. The intake junction blends into the higher deck.
      const terrace=x>outlet(z)?blend((z+99)/12)*blend((-2-z)/11):0;
      const high=blend((21+9*blend((-z-160)/50)+19*terrace-d)/10);
      if(z<crossZ+40&&x<spine(z))y=max(y,bridgeY(x)*blend((19-abs(z-crossZ))/15));
      y+=(crest-y)*high;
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
      if(z< -95)y=max(y,(feedWater+.6)*blend((13-d)/10));
      return y;
    }
    let y=6+gateRise(x,z)+.75*blend((z-68)/9)+.35*blend((z-96)/25);
    if(z>68)y+=.32*blend((z-68)/4)*blend((lakeD(x,z)-1.11)/.22)*sin(x*.13+.6)*cos(z*.1-.2);
    if(z>68)y-=7.4*blend((1-lakeD(x,z))/.22);
    y+=hillH(x,z);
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
    if(y>5.7){
      if(abs(z-33.5)<4)return abutment(x,z,y,44.8,66.2,33.5,.95,GATE_Y);
      if(abs(z-50)<4)return abutment(x,z,y,49,70.5,50,1.2,BRIDGE_Y);
      if(abs(z-72)<4)return abutment(x,z,y,48.5,70.8,72,1.2,BRIDGE_Y);
      if(abs(z-104)<4)return abutment(x,z,y,48.5,70.8,104,1.2,BRIDGE_Y);
      if(abs(z-81.2)<4)return abutment(x,z,y,-27.5,3.5,81.2,1.35,PIER_Y);
    }
    return y;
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
    if(rail(crossZ,crossingX-railHalf-.28,crossingX+railHalf+.28,3.14))return false;
    if(z>=-23.15&&z<=-10.05&&abs(x-41.47)<.29)return false;
    if(z<15&&z>roadStart&&abs(z-crossZ)>3.25&&canalEdge(x,z)<1.04)return false;
    if(rail(woodZ,-34.9,34.9,1.72)||rail(-164,-bank(-164)-1.3,bank(-164)+1.3,1.58)||
       rail(33.5,44.8,64,1.08)||rail(50,49,canalRailEnd(50)+.25,1.36)||
       rail(72,48.5,canalRailEnd(72)+.25,1.36)||rail(104,48.5,canalRailEnd(104)+.25,1.36)||
       rail(20,faceWest-.8,40.8,railZ)||rail(20,51.6,70.4,railZ)||
       z>20&&rail(20,40.8,51.6,railZ)||rail(81.2,z<81.2?-27.5:-26.45,z<81.2?3.5:2.45,1.47)&&(z<81.2||abs(x+12)>1.02)||
       z>82.55&&z<94.45&&abs(abs(x+12)-1.33)<.3)return false;
    if(damAt(x,z)&&abs(abs(z-20)-2.32)<.49&&x>23.5&&x<70.5){
      const spacing=x<40?4:6;
      if(abs(x-40-spacing*Math.round((x-40)/spacing))<.47)return false;
    }
    if(rail(crossZ,-470,spine(crossZ)-6,3.14))return false;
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
  const ENTRY=[[135,20],[114,20],[94,20],[73,20]];
  const HILL_LOOP=[[70.5,51],[76,53.5],[84,58],[94,61],[104,58],[109,50],[107,41],[100,35],[90,34],[82,39],[80,46],[86,50],[80,55],[74,62],[69,67]];
  const HILL_SPUR=[[86,50],[91,52],[96.5,49.9],[96.5,47.3]];
  const EAST_CANAL=[];
  for(let z=24;z<=148;z+=2){
    const x=canalC(z)+canalW(z)+3.3;
    // Go around the last gatehouse pier rather than through the gate rail.
    EAST_CANAL.push([z<34?72.7-(z-24)*.45:z===34?68.25:x,z]);
  }
  const EAST_LOW=[];for(let z=-68;z<=22.5;z+=2)EAST_LOW.push([bank(z)+4,z]);
  const WEST_LOW=[];
  for(let z=-68;z<=-57;z++)WEST_LOW.push([-westBank(z)-4,z]);
  WEST_LOW.push([-105,-57],[-119,-58]);
  const farRoad=[];
  for(let z=crossZ;z<=0;z+=6)farRoad.push([min(-501,riverLeft(z)-10),z]);
  const eastRim=[];
  for(let z=71;z<=bounds.z1;z+=4)eastRim.push([riverRight(z)+6,z]);
  const STRIP=[];for(let z=33;z<=68;z+=2)STRIP.push([bank(z)+4,z]);
  const SOUTH_CONN=[
    [[-46.1,68],[-46.5,74],[-43,81],[-38.4,86.4]],
    [[46.1,68],[46,70],[44,76],[38,82],[29,85],[21,90.5]],
    [[30.6,104.2],[39,104.5],[48.5,104],[70.8,104],[72.6,105]],
    [[20.9,125.4],[22,134.4]],[[-12,135.3],[-12,140.2]],
    [[-38.4,86.4],[-54,96],[-60,108],[-54,120],[-40,130],[-29,135.3]]
  ];
  const NORTH_CONN=[
    [[35.7,-68],[36.5,-71],[38,-74]],
    [[-35.7,-68],[-38.5,-73],[-48,-79],[-52,-84]],
    [[-52,-84],[-76,-87]],[[-76,-87],[-84,-100]],[[-84,-100],[-76,-112]],[[-76,-112],[-52,-114]],
    [[38,-112],[52,-114]],
    [[39,-127],[35,-130],[31,-134],[28,-140],[27.5,-150],[31,-158],[32.5,-164],[34,-172],[36,-178]],
    [[-84,-112],[-90,-120],[-96,-132],[-100,-146],[-98,-158],[-91,-168],[-78,-174],[-62,-176],[-48,-171],[-38,-165],[-33,-164]]
  ];
  const FOREDECK=[[42,22.6],[72.7,22.6],[72.7,25],[68.2,34]];
  const WANGHE=[[71.0,48.6],[71.6,46.6],[73.2,45.4]];
  const SEGS=[];
  const addPoly=pts=>{for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1];
    SEGS.push([a[0],a[1],b[0],b[1],min(a[0],b[0])-5,max(a[0],b[0])+5,min(a[1],b[1])-5,max(a[1],b[1])+5]);
  }};
  for(const p of [EAST_CANAL,EAST_LOW,WEST_LOW,farRoad,eastRim,STRIP,...SOUTH_CONN,...NORTH_CONN,HILL_LOOP,HILL_SPUR,FOREDECK,WANGHE,ENTRY,
    [[-63,-9],[63,-9]],[[43,50],[49,50]],[[70.5,50],[78,50]],[[70.8,72],[80,72]],
    [[52,20],[54.5,22],[58.6,24]]])addPoly(p);
  function road(x,z){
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
    if(z<20)d=min(d,abs(canalEdge(x,z)-3.2));
    if(z>=roadStart&&z<=16)d=min(d,abs(x-spine(z))-2.9,abs(x-outlet(z)-half(z)-5.5)-2.9);
    if(x>=-507&&x<=crossingX+span+7)d=min(d,abs(z-crossZ)-2.8);
    if(z>=20&&z<=34)d=min(d,segDist(x,z,72.7,24,68.2,34));
    if(z>60)d=min(d,lakeRing(x,z));
    // dam, bridges, gate deck, 木桥, 北湾栈桥: paved deck bands
    if(damAt(x,z))d=0;
    if(abs(z-woodZ)<1.9&&abs(x)<35.4)d=min(d,abs(z-woodZ));
    if(abs(x-55.5)<11.4&&z>=31.8&&z<=35.2)d=min(d,abs(z-33.5));
    if(x>=48&&x<=70.8&&(abs(z-50)<1.7||abs(z-72)<1.7||abs(z-104)<1.7))d=min(d,abs(x-60.2));
    if(abs(z+164)<1.7&&abs(x)<bank(-164)+1.5)d=min(d,abs(z+164));
    if(z>=-68&&z<=68&&abs(x)<125)d=min(d,rectDist(x,z,-68,-36,-112,-88)); // 纪念园铺装
    if(rectDist(x,z,38,78,-126,-110)<6)d=min(d,rectDist(x,z,38,78,-126,-110));
    for(const s of SEGS)if(x>=s[4]&&x<=s[5]&&z>=s[6]&&z<=s[7])d=min(d,segDist(x,z,s[0],s[1],s[2],s[3]));
    return d;
  }
  // Local layout read from the two aerial views. X grows towards the
  // canal. The long main span remains compressed to fit the walkable map.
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
    const steps=36,pace=(right-left)/steps,hz=3.6,walk=(steps+1)/hz,legTime=walk+2.1;
    let start=null,last=-1,rest=0,run=0,strike=0,away=0,dx=-1,travel=steps;
    function foot(wildlife,i,reduce){
      const {at,lift}=wildlife.stride(travel,i),x=left+pace*at;
      return {x,z:bank(x)+(i?-.042:.042),y:lowerWater-.04+lift*(reduce?.068:.137),lift};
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
      p.poseY*=1-.24*dip-.035*run+.026*bob;
      p.tilt=.095*run+.88*dip;
      const done=Math.floor(dx<0?steps-travel:travel);
      const lastStep=done===steps?walk:done?(done+.5)/hz:0;
      const contact=feet[dx<0?done%2:1-done%2];
      p.water={wading:true,line:lowerWater,feet,feed:0,dive:false,
        impact:rest>.43?null:contact,landed:rest>.43?t-rest+.43:t-rest-walk+lastStep};
      p.fish=rest>.53&&sin(a.phase+Math.floor((t-start)/legTime)*2.4)>.04?1-blend((rest-1.47)/.41):0;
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
    [-3,-74,1.86,4.4,.23],[-10,-86,2.85,6.2,-.22],[8,-92,2.8,7.8,.28]
  ];
  function barY(x,z,r2=.39){
    if(z<bounds.z0||z>=0||x< -490||x>30)return null;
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
    for(const [from,to] of [[0,3],[5,6],[4,8],[7,9],[11,12],[14,13],[18,19],[20,21],[22,18],[25,26],[34,35]]){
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
    for(const [x,z,w,d,k] of bars){
      const ring=(i,r,h)=>{
        const a=i*PI/6,v=d*sin(a)*r;
        return [x+w*cos(a)*r+k*v,h,z+v];
      };
      const centre=[x,.035,z];
      for(let i=0;i<12;i++){
        const edge=j=>ring(j,1.06+.24*sin(j*PI/2+z)+.14*cos(j*PI/3+x),-.39);
        const inner=j=>ring(j,.62+.08*sin(j*PI/3+x),.035);
        const a=inner(i),b=inner(i+1);
        panel(a,b,edge(i+1),edge(i),i%3?0x91816b:0x9e9076);
        if(i%2===0)panel(centre,a,b,inner(i+2),season===2?0x998650:cos(i+x)>.3?0x817e57:0x747447);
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
    const x=s*(bankRadius(s,z)+(s<0?11:2.6));
    posts.push([x,floor(x,z)+1.4,z]);
  }
  for(const [x,z] of [[-324,44],[26,44],[-427,-22],[30,-22],[-38,58],[34,58],[-34,-62],[33,-60],[-28,-88],[28,-88],[30,-132],[29,-152],[-31,-148],[27,-170]])posts.push([x,floor(x,z)+1.4,z]);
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
  // ── New anchors around 丰源湖, the reed bay and the memorial park ──
  const lakeStakes=[[-4,6.72,91],[-29,6.78,97],[-6,6.7,123],[-41,6.74,120],[-47,6.8,96],[-19,6.72,126]];
  const lakePools=[[-24,100],[-4,101],[-30,110],[-14,116],[-44,108],[-6,130],[-22,128],[-38,94],[-2,93],[-34,120]]
    .map(([x,z])=>[x,5.73,z]);
  const lakeRocks=[];
  for(const a of [-150,-125,-65,-50,-25,0,25,50,75,105,130,155,180]){
    const r=a*PI/180,x=lake.x+cos(r)*lake.rx*.976,z=lake.z+sin(r)*lake.rz*.976;
    lakeRocks.push(rockSeat(x,z));
  }
  const bayRocks=[];
  for(let z=-74;z>=-138;z-=8)for(const s of [-1,1]){
    const x=s*(bankRadius(s,z)-1.9);bayRocks.push(rockSeat(x,z));
  }
  const plazaRocks=[[-44,-91],[-64,-92],[-80,-97],[-78,-113],[-62,-120],[-82,-116],[-45,-111],
    [47,-114],[69,-115],[42,-120],[58,-112],[43,-99],[74,43.5],[74.8,52.5],[104,64.6],[90.4,67.5],
    [123,28],[117,13],[109,29],[124,12],[72.1,31.7],[75.2,31.84],[62.4,109.6],[73.8,110.4],[33.6,112.4],[-20,-152],[-24,-166],[24,-158]].map(([x,z])=>rockSeat(x,z));
  // Some older "land" posts are now inside the widened river. The canal
  // stake bases sit at water level. Birds stand on the caps in posts.
  // Emergent stones and hunting perches along the tailwater. Reserve
  // the sheltered upstream coves for swimming birds, away from the lip.
  for(let x=-101;x>=-481;x-=19){
    const low=westEdge(x,false),high=rim(x);
    rocks.push([x,.14,low+2.8]);
    posts.push([x,lowerWater+1.32,low+4.5]);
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
      if(abs(z-crossZ)>8)posts.push([x,floor(x,z)+1.4,z]);
    }
    if(abs(z-crossZ)>10){
      const x=outlet(z)+sin(z)*15;
      posts.push([x,feedWater+1.2,z]);
      canalPools.push([x+6,feedWater,z+2]);
      rocks.push(rockSeat(riverRight(z)-3,z));
      pools.push([riverRight(z)-9,lowerWater,z]);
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
    const rail=()=>[rand(24.8,38.2),crest+1.08,20-railZ];
    const far=()=>[rand(57,73),rand(17,23),rand(-124,-107)];
    const watch=rng()<.24;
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
        p.tilt=.907*dip;p.poseY*=1-.32*dip;
        p.water={line:feedWater,landed:dt>=0?attempt:a.landed,feed:0,dive:false,wading:true};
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
  const hint=id=>id===174||id===160?'分流岛与千米长堤上空 · 河谷上空':id===7||id===8?'丰源湖湖心、总干渠与木桥水面':
    id===6?'听瀑滩小坝下游 · 乱石浅滩追鱼，进水闸下也有小白鹭':id===26?'丰源湖木桩、总干渠木桩与白鹭洲':id===0?'丰源湖栈桥、总干渠木桩与两岸木桩':
    id===273||id===4?'渠坡和居民楼前偶有小鸟落地觅食':id===1?'白鹭洲和听瀑滩之间的低草浅滩，也看渠坡与河边木桩':id===13?'沿两岸的陆地木桩寻找':'丰源湖浅滩、加宽河岸与白鹭洲';
  // Farmhouses around the southern fields, the canal and the hill.
  const newHouses=[[90,124],[97,112],[79,96],[103,136],[52,142],[104,146],[56,140],[-98,96],[-107,118],[-96,136],[116,128]];
  function chart({g,line,route,samples,px,pz}){
    const sx=abs(px(1)-px(0)),sz=abs(pz(1)-pz(0));
    const rect=(x0,x1,z0,z1,c)=>{g.fillStyle=c;g.fillRect(px(x0),pz(z0),px(x1)-px(x0),pz(z1)-pz(z0))};
    // Fields and tree belts across the whole new map.
    for(const s of [-1,1])for(let i=0;i<(s<0?230:44);i++){
      const x=s*(35+i*2.25);
      line([[x,bounds.z0],[x,bounds.z1]],5,i%2?'#6b7a42':'#647941');
    }
    // 淠河: widened reach, broad lake mouth and 丰源湖.
    const river=samples(bounds.z0,68,z=>[-westBank(z),z]).concat(samples(bounds.z0,68,z=>[bank(z),z]).reverse());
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
    for(const s of [-1,1])route(samples(bounds.z0,20,z=>[edgePath(s,z),z]));
    rect(37,66,20,33,'#2a7f84');
    const canal=[];
    for(let z=24;z<=bounds.z1;z+=1)canal.push([canalC(z)-canalW(z),z]);
    for(let z=bounds.z1;z>=24;z-=1)canal.push([canalC(z)+canalW(z),z]);
    g.beginPath();for(const [x,z] of canal)g.lineTo(px(x),pz(z));g.fillStyle='#2a7f84';g.fill();
    g.beginPath();g.ellipse(px(lake.x),pz(lake.z),lake.rx*sx,lake.rz*sz,0,0,2*PI);g.fillStyle='#226374';g.fill();
    // 九公寨 contours.
    for(const k of [1,.72,.44]){
      g.beginPath();g.ellipse(px(HILL.x),pz(HILL.z),HILL.rx*k*sx,HILL.rz*k*sz,0,0,2*PI);
      g.fillStyle=k===1?'#5d7a4a':k===.72?'#6d8a51':'#7d9a59';g.fill();
    }
    // Ring footpath, connectors, bridges and pier.
    const ring=[];for(let i=0;i<=96;i++){const a=i*PI/48;ring.push([lake.x+cos(a)*lake.rx*.975,lake.z+sin(a)*lake.rz*.975])}
    route(ring);
    for(const pts of SOUTH_CONN)route(pts);
    route([[-27.5,81.2],[3.5,81.2]]);route([[-12,81.2],[-12,94.2]]);
    // Bank walks, street, canal promenade, forebay path and the hill trail.
    route(WEST_LOW);route(farRoad);route(eastRim);route(EAST_LOW);route(STRIP);route(EAST_CANAL);route(FOREDECK);
    route(samples(bounds.z0,16,z=>[spine(z),z]));
    route(samples(bounds.z0,16,z=>[outlet(z)+half(z)+5.5,z]));
    route([[50,-54],[50,-44],[spine(-44),-44]]);
    for(const [x,z] of eastHomes)rect(x-3.6,x+3.6,z-5.2,z+5.2,'#e4a18a');
    for(const [x,z] of village)rect(x-3,x+3,z-4,z+4,'#dfaa84');
    route([[-506,crossZ],[crossingX+span+5.5,crossZ]]);
    rect(spine(archZ)-4,spine(archZ)+4,archZ-1,archZ+1,'#f1e5cb');
    rect(41,49,-23,-10,'#e1d5b4');
    route([[44,-16],[spine(-16),-16]]);
    rect(70,107,24,33,'#d0c6aa');
    rect(84,109,9,15,'#92999a');
    route(ENTRY);
    rect(112,114,13,27,'#f3e6c9');
    rect(74,100,66,86,'#d0c6aa');
    rect(tower.x-6,tower.x+6,tower.z-6,tower.z+6,'#925f48');
    route(HILL_LOOP);route(HILL_SPUR);route(WANGHE);
    for(const pts of NORTH_CONN)route(pts);
    // The overview and minimap use the same skewed footprints as the
    // channel, grassy cores and exposed shoals in the scene.
    for(const [x,z,w,d,k] of bars)for(const r of [1,.62]){
      g.beginPath();
      for(let i=0;i<24;i++){
        const a=i*PI/12,v=r*d*sin(a);
        g.lineTo(px(x+r*w*cos(a)+k*v),pz(z+v));
      }
      g.fillStyle=r===1?'#b6a484':'#879452';g.fill();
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
    route([[14,20],[14,37]]);
    rect(11.5,16.5,34,40,'#90563a');
    rect(sill.left,sill.right,sill.toe,sill.lip,'#9bd7d7');
    rect(sill.left,sill.right,sill.toe-.7,sill.toe+.3,'#fbf1cf');
    route([[49,20],[49,13],[46,10],[42,8]]);
    route([[43,33.5],[66.5,33.5]]);route([[-36,woodZ],[38,woodZ]]);
    for(const z of [50,72,104])route([[48.5,z],[70.8,z]]);
    route([[-32,-164],[32,-164]]);
    route(samples(-114,-68,z=>[38,z]));
    route(samples(-114,-84,z=>[-52,z]));
    rect(-68,-36,-112,-88,'#b6ad90');
    rect(38,78,-126,-110,'#b6ad90');
    rect(46,70,-140,-126,'#8a7a62');
    rect(-67,-41,-112,-110.5,'#d0c6ae');
    rect(16,28,133,142,'#a58d6a');
    // Houses, then station dots.
    for(const s of [-1,1])for(const [x,z] of houses)if(x*s>0)line([[x-3,z],[x+3,z]],22,'#b67b52');
    for(const [x,z] of newHouses)line([[x-3,z],[x+3,z]],22,'#b67b52');
    for(const s of plan.stations){
      g.beginPath();g.arc(px(s.x),pz(s.z),13,0,2*PI);g.fillStyle='#26312c';g.fill();
      g.lineWidth=4;g.strokeStyle='#ffdc91';g.stroke();
    }
  }
  const houses=[[-517,-12],[-505,-14],[-501,-24],[-519,-30],[-504,-34],[-533,-18],[-517,-40],
    [127,-62],[129,-52],[123,-74],[128,-85],[130,-34],[48,39],[129,-43],[124,-25],[118,-16]];
  // Separate courts leave gaps in the tree line facing the entrance road.
  const eastHomes=[[119,-86,2],[111,-71,3],[115,-57,3],[121,-43,4],[116,-28,3],[107,-16,2]];
  function furnish({box,add,post,lodge,tree,shelter,sign,obstacles,rand,random,level}){
    const brick=0xa6452b,stone=0xbeb8a6,trim=0xe2cc9d,iron=0x35454a,tile=0x344047,gold=0xd2a94e;
    const conc=0xd3ccb6,conc2=0xc4bda8,dark=0x3f5f68;
    for(const [x,z] of houses){level(floor(x,z));lodge(x,z,rand(6,9),random()<.5?0xfff6dc:0xe6dec9)}
    // The far bank has longer, canal-facing blocks, with tile ridges,
    // recessed stairs and window bays. Reuse the village instancing batches.
    for(const [x,z,levels] of eastHomes){
      level(crest);
      const h=levels*2.95,roof=levels===4?0x4c667a:0x953f34;
      box(x,h/2-.32,z,6.7,h+.64,10.5,0xf2e9d5);
      box(x,.25,z,6.85,.5,10.6,0x99978d);
      for(const side of [-1,1]){
        box(x+side*1.85,h+.48,z,3.91,.22,11.25,roof,0,0,-side*.29);
        for(let i=0;i<levels;i++){
          const y=1.59+i*2.95;
          for(let j=-2;j<=2;j++){
            const u=x+3.37*side,v=z+j*2.03;
            box(u,y,v,.09,1.55,1.31,j===0?0x344856:0x486278);
            box(u+side*.065,y,v,.065,1.58,.077,0xe7dfc9);
            if(j&&side===-1)box(u-.22,y-.84,v,.6,.11,1.62,0xd0c5ac);
          }
          for(const k of [-1,1])box(x+k*1.52,y,z+side*5.29,1.37,1.55,.12,0x536c7a);
        }
        for(let j=-4;j<=4;j++)obstacles.push({x:x+side*2.7,z:z+j*1.15,r:.84});
        for(let j=-1;j<=1;j++)obstacles.push({x:x+j*1.31,z:z+side*4.64,r:.8});
      }
      box(x,h+1.08,z,.34,.24,11.48,roof);
      box(x-3.49,1.22,z,.38,2.44,1.64,0x3a4948);
      box(x-3.92,2.54,z,1.44,.13,2.36,roof);
    }
    // Three low walk-ups. The stairwell, open balconies and blue window
    // frames face the courtyard. Leave a path between homes and the hedge.
    level(court);
    for(const [x,z,floors] of village){
      const h=floors*2.86,wall=floors===3?0xeee2c9:0xe2e0cf;
      box(x,h/2-.12,z,5.6,h+.24,7.6,wall);
      box(x,h+.06,z,6.08,.23,8.16,tile);
      for(const s of [-1,1]){
        box(x+s*1.53,h+.47,z,3.25,.16,8.12,0x535b61,0,0,-s*.24);
        for(let k=-1;k<=1;k++)for(let j=0;j<floors;j++)
          box(x+k*1.65,j*2.86+1.67,z+s*3.82,1.12,1.39,.09,0x536977);
      }
      for(let j=0;j<floors;j++){
        const y=j*2.86;
        box(x+2.85,y+1.12,z,.15,2.24,1.15,j?0x536977:0x594438);
        for(const s of [-1,1]){
          const u=z+s*2.27;
          box(x+2.84,y+1.53,u,.12,1.66,2.1,0x465e68);
          box(x+2.93,y+1.53,u,.07,1.68,.085,wall);
          box(x+3.21,y+.07,u,.95,.14,2.73,wall);
          box(x+3.63,y+.47,u,.13,.78,2.73,0xbaa393);
          box(x+3.63,y+.93,u,.17,.08,2.78,wall);
          box(x+3.34,y+1.04,u+s*.55,.34,.23,.68,0xad6545);
          add('petal',x+3.34,y+1.27,u+s*.55,.21,.23,.39,0x5d823b);
        }
      }
      for(let k=-3;k<=3;k++){
        for(const a of [-2.3,2.3,3.0])obstacles.push({x:x+a,z:z+k,r:.72});
        if(abs(k)===3)for(let a=-1;a<=1;a++)obstacles.push({x:x+a,z:z+k,r:.77});
      }
    }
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
    for(const [x,y,z] of posts){
      const base=min(y-.2,waterDist(x,z)<=0?waterAt(x,z):floor(x,z));
      level(base);post(x,z,y-base,.148);
    }
    level(0);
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
      if(z>0&&z<26||abs(z+48)<2)continue; // keep a clear viewing gap at the former crossing
      const y=z>20?6:0;
      add('petal',x,y-.39,z,rand(.1,.51),rand(.12,.42),rand(.17,.65),j%3?0x726e60:0xa99e83);
      for(let i=0;i<3;i++)add('grass',x+i*.06,y+.13,z,.062,rand(.54,1.23),.06,j%3?0x9c993a:0x71862b,rand(0,6),rand(-.42,.42));
    }
    // ── helpers for the 2.1 waterfront furniture ─────────────────────────
    const wood=0x8c6038,wood2=0x9a6c40,woodDark=0x6b4528;
    const lampAt=(x,z,h=2.7,ob=true,y=floor(x,z))=>{
      add('pole',x,y+h*.5,z,.085,h,.085,0x3a4a4c);
      add('pole',x,y+.18,z,.16,.36,.16,0x4c5c5c);
      add('petal',x,y+h+.12,z,.26,.3,.26,0xf3e7b8);
      add('petal',x,y+h+.34,z,.3,.11,.3,0x3a4a4c);
      add('petal',x,y+h+.44,z,.09,.16,.09,gold);
      if(ob)obstacles.push({x,z,r:.18});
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
    const bench=(x,z,face=1)=>{
      const y=floor(x,z);
      box(x,y+.46,z,1.9,.09,.5,wood2);
      box(x,y+.78,z+face*.26,1.9,.44,.07,woodDark);
      for(const u of [-.78,.78])box(x+u,y+.23,z,.1,.46,.46,woodDark);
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
      box(mid,5.99,20,length,.035,3.42,0x848887);
      box(faceWest-1,5.78,20,2,.44,7.88,conc2);
      for(const s of [-1,1]){
        box(mid,6.005,20+s*1.68,length,.025,.105,0xf8f1d7);
        for(let i=0;i<23;i++){
          box(faceEast+(i+.5)*length/23,6,20+s*2.75,length/23-.012,.036,1.99,i%2?0xb8795a:0xc88b68);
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
      for(const [x0,x1,z] of [[faceEast,12.78,20+railZ],[15.22,70.4,20+railZ],[faceEast,40.8,20-railZ],[51.6,70.4,20-railZ]]){
        const mid=(x0+x1)/2,w=x1-x0;
        box(mid,6.09,z,w,.17,.22,band);
        for(let x=x0+.14;x<x1;x+=2.32)box(x,6.51,z,.14,1.03,.14,white);
        for(const y of [6.49,6.97])box(mid,y,z,w,.085,.1,white);
        box(mid,7.04,z,w,.08,.14,0x526373);
      }
      for(const x of [16,34,48])lampAt(x,20+railZ,2.6,false,6);
      for(const x of [16,34])lampAt(x,20-railZ,2.6,false,6);
      // V-shaped white gatehouse. Rotate the full facade including window
      // reveals and parapets. The corner stair tower faces the downstream fork.
      const wing=(end,bays)=>{
        const run=end-40,rise=3.5,w=hypot(run,rise),c=run/w,s=rise/w,step=w/bays;
        const part=(u,y,v,l,h,d,color)=>box(40+c*u-s*v,y,18.4+s*u+c*v,l,h,d,color,-Math.atan2(s,c));
        part(w/2,9.24,0,w,.48,3.63,band);
        part(w/2,11.84,0,w,5.1,3.17,white);
        part(w/2,14.45,0,w,.22,3.82,band);
        part(w/2,14.63,0,w,.14,3.95,white);
        for(const side of [-1,1]){
          for(const y of [10.48,12.66]){
            part(w/2,y,side*1.6,w,1.54,.08,glass);
            for(let i=0;i<bays*3;i++){
              part((i+.5)*step/3,y+.21,side*1.654,step/3-.13,.85,.04,0x638493);
            }
            part(w/2,y-.81,side*1.67,w,.12,.24,band);
          }
          for(let i=0;i<=bays;i++)part(step*i,11.78,side*1.64,.29,5.04,.31,white);
        }
        for(let i=0;i<=bays;i++){
          const x=40+run*i/bays;
          box(x,2.6,20,.65,6.7,7.94,conc);
          for(const side of [-1,1])box(x,7.56,20+side*2.32,.43,3.13,.54,white);
          if(i===bays)continue;
          const bx=x+run/(2*bays);
          box(bx,4.37,16.25,abs(run)/bays-.62,2.62,.2,0x364c51);
          for(let j=0;j<4;j++)box(bx,3.46+j*.6,16.1,abs(run)/bays-.6,.095,.16,0x78918f);
        }
      };
      wing(24,4);wing(70,5);
      for(const [x,z,h] of [[24,21.9,15.5],[40,18.4,17.2],[70,21.9,15.5]]){
        box(x,(9+h)/2,z,3.24,h-9,4.02,white);
        for(const s of [-1,1]){
          box(x,(9.6+h)/2,z+s*2.02,1.86,h-10.28,.09,glass);
          for(const y of [10.52,12.73]){
            box(x+s*1.632,y,z, .08,1.48,2.66,glass);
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
      for(const x of [24,28,32,36,40,46,52,58,64,70])
        box(x,8.9,20,.54,.29,5.47,band);
      level(0);
    }
    // Keep each cross section perpendicular to Z so adjacent strips
    // share ends around the bend, even on the inside of the curve.
    {
      const stone=0xbbb6a3,cap=0xeae5d1,asphalt=0x626a6c,brickPath=0xb67e5f;
      const along=(fn,z0,z1,y,w,h,color)=>{
        const a=fn(z0),b=fn(z1);
        box((a+b)/2,y,(z0+z1)/2,w,h,z1-z0,color,0,0,0,b-a);
      };
      const bankX=(s,z)=>outlet(z)+s*half(z);
      for(const side of [-1,1]){
        const verge=z=>bankX(side,z),lane=z=>verge(z)+side*5.5;
        for(let i=1;i<bend.length;i++){
          const z0=bend[i-1][0],z1=bend[i][0];
          const strip=(dx,y,w,h,c)=>along(z=>lane(z)+dx,z0,z1,crest+y,w,h,c);
          strip(0,-.024,4.64,.096,asphalt);
          for(const k of [-1,1]){
            strip(k*2.17,.03,.095,.018,cap);
            strip(k*3.16,-.018,1.69,.135,brickPath);
            strip(k*2.36,.054,.15,.066,stone);
          }
          // Two sloping revetments and a narrow, continuous feeding ledge.
          // Offset each slab by its half-thickness along its local normal.
          const slab=(u,v,c)=>{
            const a=slopeY(u),b=slopeY(v),angle=Math.atan2(side*(a-b),v-u);
            const x=(verge(z0)+verge(z1)-side*(u+v))/2;
            box(x+.08*sin(angle),(a+b)/2-.08*cos(angle),(z0+z1)/2,
              hypot(v-u,a-b)+.015,.16,z1-z0,c,0,0,angle,verge(z1)-verge(z0));
          };
          slab(0,1.55,i%2?0xb2aa97:0xb7b09f);
          slab(1.55,2.7,0xcabf9d);
          slab(2.7,3.4,0x978f7b);
          slab(3.4,run+.13,0x69755d);
          along(z=>verge(z)+side*1.08,z0,z1,crest-.06,2.98,.15,stone);
        }
        // Tufts in the expansion joints, outside the birds' hopping lane.
        for(let i=0;i<43;i++){
          const z=-74+i*1.97+.41*sin(i),x=verge(z)-side*1.58;
          for(let k=-1;k<=1;k++)add('grass',x,shelf+.08,z+k*.11,.052,.18+.11*cos(z+k),.045,
            i%2?0x82944c:0x697638,0,k*.35);
          add('petal',x-side*.18,shelf+.02,z+.3,.095,.044,.13,0x8e876d,i);
        }
        for(let z=roadStart;z<15;z+=z< -155?8:5){
          if(abs(z-crossZ)>4)along(lane,z,z+1.8,crest+.034,.10,.016,0xf2d78f);
        }
        const rails=[bend[0][0],crossZ-3.18,crossZ+3.18,...bend.slice(1,-1).map(p=>p[0]),15.7];
        for(let i=1;i<rails.length;i++){
          const z0=rails[i-1],z1=rails[i];
          if(z0<crossZ&&z1>crossZ)continue;
          const lip=z=>verge(z)+side*.72;
          along(lip,z0,z1,crest+.09,.32,.18,cap);
          for(const h of [.47,.93])along(lip,z0,z1,crest+h,.095,.095,0x41575a);
          const n=Math.ceil((z1-z0)/(z0< -155?4.3:2.6));
          for(let i=0;i<n;i++){
            const z=z0+(z1-z0)*i/n;
            box(lip(z),crest+.51,z,.19,1.05,.19,cap);
            if(z0> -155||abs(z-crossZ)<6)box(lip(z),crest+1.04,z,.24,.09,.24,stone);
          }
        }
      }
      // Bridge bearings stay on the embankments as the channel widens.
      box(crossingX,crest-.35,crossZ,2*span+10.6,.66,6.5,stone);
      box(crossingX,crest+.008,crossZ,2*span+6.6,.064,6.05,asphalt);
      for(const s of [-1,1]){
        const x=crossingX+s*span*.49,z=crossZ+s*3.14;
        box(x,5.19,crossZ,.74,3.64,5.9,stone);
        box(x,crest-.85,crossZ,1.4,.46,6.35,cap);
        for(const [y,h,d,c] of [[.09,.23,.32,cap],[.98,.13,.22,cap],[.54,.07,.1,iron]])
          box(crossingX,crest+y,z,railHalf*2,h,d,c);
        const n=Math.ceil(railHalf/1.68);
        for(let i=-n;i<=n;i++)box(crossingX+railHalf*i/n,crest+.54,z,.18,1.04,.18,cap);
        box(crossingX,crest+.048,crossZ+s*2.12,2*span+6.5,.02,.12,cap);
      }
      for(let k=-8;k<=8;k++)box(crossingX+k*3.8,crest+.048,crossZ,1.9,.02,.1,0xf3d788);
      // The west approach continues across the floodplain, separate from
      // the submerged weir. The central driving strip has no posts.
      const joinX=spine(crossZ)-4;
      for(let i=0;i<12;i++){
        const x=-506+3*i,dy=bridgeY(x+3)-bridgeY(x);
        box(x+1.5,bridgeY(x+1.5)-.23,crossZ,hypot(3,dy)+.05,.49,6.5,asphalt,0,0,Math.atan2(dy,3));
      }
      for(let a=-470;a<joinX;a+=24){
        const w=min(24,joinX-a),x=a+w/2;
        box(x,crest-.36,crossZ,w,.68,6.5,stone);
        box(x,crest,crossZ,w,.07,6.13,asphalt);
        box(a,3.12,crossZ,.95,7.5,4.9,stone);
        for(const s of [-1,1]){
          box(x,crest+.17,crossZ+s*3.14,w,.36,.2,cap);
          box(x,crest+.91,crossZ+s*3.14,w,.11,.14,iron);
          for(let k=0;k<w;k+=6)box(a+k,crest+.49,crossZ+s*3.14,.15,.96,.16,iron);
        }
        for(let k=1;k<w-1;k+=6)box(a+k,crest+.05,crossZ,2,.02,.1,cap);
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
          if(abs(z-crossZ)<9||abs(z-archZ)<4)continue;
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
        const tx=x-3;
        if(dry(tx,z+10,2)){
          level(floor(tx,z+10));tree(tx,z+10,10,0x36593a);
        }
      }
      level(0);
      for(let z=-561;z< -115;z+=31)lampAt(spine(z)+4.31,z,3.38);
      for(let z=-64;z<=7;z+=14)lampAt(spine(z)+4.31,z,3.38);
      // Keep the towpath and S330 clear. Avoid changing the seeded layout
      // of the original bird perches when extending either end of the park.
      function grove(x,z,h){
        if(!dry(x,z,5)||abs(z-crossZ)<8||road(x,z)<3||
           obstacles.some(o=>(x-o.x)**2+(z-o.z)**2<8))return;
        level(floor(x,z));
        tree(x,z,h,sin(x*z)>.1?0x537639:0x345a34,true);
      }
      for(let i=0;i<120;i++){
        const z=-652+i*4+sin(i)*2;
        grove(outlet(z)+half(z)+23+sin(i*2.3)*10,z,10+3*sin(i));
        if(z< -248)grove(spine(z)-21+cos(i)*3,z,9+2*cos(i*1.3));
        if(i%2)grove(riverRight(z)+22+8*sin(i),z,6+2*sin(z));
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
      // Separate court on the far bank by 清渠桥. Keep the canal path open.
      const {x:tx,y:ty,z:tz}=tower;
      box(tx,ty-.09,tz,26,.21,20,0xc4bdb0);
      for(let i=-5;i<=5;i++)box(tx+i*2.4,ty+.02,tz,.034,.012,20,0xa59e91);
      for(let i=-4;i<=4;i++)box(tx,ty+.02,tz+i*2.4,26,.012,.034,0xa59e91);
      box(tx,ty+.69,tz,12.9,1.35,12.9,0xb2afa1);
      for(let i=0;i<8;i++){
        const a=6.5+i*.37,h=1.39-i*.166;
        for(const side of [-1,1]){
          box(tx+side*a,ty+h/2,tz,.4,h,3.8,ivory);
          box(tx,ty+h/2,tz+side*a,3.8,h,.4,ivory);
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
    // ── 淠河木桥: timber bridge across the widened river near the museum ───────
    {
      // Split exactly at the two grade changes. The rotation is the
      // derivative of the walking profile, with a common top at each seam.
      for(const [a,b] of [[-34.9,-30.9],[-30.9,30.9],[30.9,34.9]]){
        const rise=woodHeight(b)-woodHeight(a),slope=Math.atan2(rise,b-a);
        const len=hypot(b-a,rise),n=Math.round(len/.49);
        for(let i=0;i<n;i++){
          const x=a+(i+.5)*(b-a)/n;
          box(x+.08*sin(slope),woodHeight(x)-.08*cos(slope),woodZ,len/n,.16,3.76,i%2?0xa47142:0x94633a,0,0,slope);
        }
        const mid=(a+b)/2;
        for(const s of [-1,1]){
          box(mid,woodHeight(mid)-.25,woodZ+s*1.72,len,.22,.18,0x6b4528,0,0,slope);
          box(mid,woodHeight(mid)+.89,woodZ+s*1.72,len,.1,.1,0x8b603a,0,0,slope);
          box(mid,woodHeight(mid)+.43,woodZ+s*1.72,len,.06,.07,0x7a5230,0,0,slope);
        }
      }
      for(let i=-18;i<=18;i++)for(const s of [-1,1]){
        const x=i*1.92,y=woodHeight(x);
        add('pole',x,y+.37,woodZ+s*1.72,.075,1.34,.075,0x6b4528);
        add('petal',x,y+1.08,woodZ+s*1.72,.085,.09,.085,0xd0a85c);
      }
      for(const px of [-24,-12,0,12,24]){
        box(px,-.42,woodZ,1.0,2.5,3.2,0x9e9785);
        box(px,.94,woodZ,1.3,.28,3.5,0xb6af9b);
        box(px,1.14,woodZ,1.5,.12,3.7,0xcec7b1);
      }
      for(const x of [-32.4,32.4])for(const s of [-1,1])lampAt(x,woodZ+s*1.72,2.4,false,woodHeight(x));
      sign(-36.0,woodZ-3.4,'淠河木桥',PI/2);sign(36.0,woodZ+3.4,'淠河木桥',-PI/2);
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
        sign(sx0,sx1,name,0);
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
      lampAt(73.5,29.25,2.7);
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
      sign(71.0,47.0,'望河台',PI/2);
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
      sign(93.2,43.4,'九公寨',0);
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
    // ── 北湾栈桥：加长河道尽头的木桥 (z = -164) ──────────────────────────
    {
      const half=bank(-164)+1.3,top=NORTH_Y;
      bridgeX(-half,half,-164,3.4,1.58,top);
      for(const px of [-22,-11,0,11,22]){
        box(px,-.82,-164,1.0,1.8,3.0,0x9e9785);box(px,.14,-164,1.3,.24,3.3,0xb6af9b);
      }
      lampAt(half+2.2,-162.2,2.4);lampAt(-half-2.2,-165.8,2.4);
      sign(38.2,-170.6,'北湾栈桥',0);sign(-40.4,-160.4,'北湾栈桥',0);
      // Reeds, rocks and benches along the northern bay.
      for(let i=0;i<90;i++){
        const z=rand(-179,-146),s=random()<.5?-1:1,x=s*(bankRadius(s,z)-rand(.1,2.4)),h=rand(.55,1.25);
        add('grass',x,.02+h*.42,z,.075,h,.06,i%3?0x99983d:0x74882c,rand(0,6),rand(-.2,.2));
        if(i%5===0)add('petal',x,.02+h*.92,z,.05,.2,.05,0xb68e56,i*1.3);
      }
      benchR(-42.0,-165.5,-PI/2);benchR(40.4,-172.4,PI/2);
    }
    // ── 扩建：丰源湖环湖步道、入水口木桥与湖心栈桥 ───────────────
    level(PIER_Y);
    // 入水口木桥 (ring path crosses the wide river mouth here)
    for(let i=0;i<69;i++)box(-27.5+(i+.5)*31/69,-.075,81.2,31/69,.15,3.24,i%2?wood2:wood);
    // Leave an opening into the pier. The T junction has one deck top.
    for(const [a,b,z] of [[-27.5,3.5,79.73],[-26.2,-13.33,82.67],[-10.67,2.2,82.67]]){
      box((a+b)/2,.1,z,b-a,.22,.16,woodDark);
      box((a+b)/2,.72,z,b-a,.09,.09,0x89603a);
      box((a+b)/2,.32,z,b-a,.06,.07,0x77502f);
      for(let x=a+.45;x<b;x+=1.95){add('pole',x,.44,z,.075,1.02,.075,woodDark);add('petal',x,1.0,z,.085,.09,.085,0xd0a85c);}
    }
    for(const x of [-21,-12,-3]){
      box(x,-1.8,81.2,1.0,2.6,2.8,0x8f897a);
      box(x,-.33,81.2,1.3,.36,3.1,0xb6af9b);
    }
    // 湖心栈桥：从木桥中段伸入湖面，floorAt 与 walkable 共用 pierAt。
    for(let i=0;i<26;i++)box(-12,-.075,82.82+(i+.5)*11.62/26,2.6,.15,11.62/26,i%2?wood2:wood);
    for(const s of [-1,1]){
      box(-12+s*1.33,.1,88.5,.16,.22,11.9,woodDark);box(-12+s*1.33,.72,88.5,.09,.09,11.9,0x89603a);
      box(-12+s*1.33,.32,88.5,.07,.06,11.9,0x77502f);
      for(let z=82.9;z<=94.1;z+=1.55){add('pole',-12+s*1.33,.44,z,.075,1.02,.075,woodDark);add('petal',-12+s*1.33,1.0,z,.085,.09,.085,0xd0a85c);}
      for(const z of [84.6,87.6,90.6,93.4])add('pole',-12+s*.95,-2.0,z,.13,3.8,.13,0x654129);
    }
    level(floor(-12,139.4));shelter(-12,139.4,6.2,5);         // 观湖亭
    level(floor(-16.4,136.6));sign(-16.4,136.6,'丰源湖南堤',0);
    level(floor(-19.9,79.9));sign(-19.9,79.9,'丰源湖栈桥',0);
    level(0); // bench() uses absolute heights, unlike shelter/sign.
    bench(-27.5,138.4,1);bench(4.5,138.4,1);
    // 南岸的两层观湖楼阁。
    {
      const tx=22,tz=137.8,ty=floor(tx,tz);level(ty);
      box(tx,.25,tz,5.8,.5,5.8,0x9e9785);
      for(const a of [-1,1])for(const b of [-1,1])post(tx+a*2,tz+b*2,4.3,.2,0x7a3b26);
      box(tx,4.35,tz,5.4,.28,5.4,0x7a3b26);
      for(const s of [-1,1])box(tx,4.95,tz+s*1.55,7,.24,3.5,tile,0,s*.42);
      box(tx,5.72,tz,7.3,.3,.6,tile);
      for(const a of [-1,1])for(const b of [-1,1])add('pole',tx+a*1.25,5.7,tz+b*1.25,.14,2.7,.14,0x7a3b26);
      box(tx,7.05,tz,3.2,.24,3.2,tile);
      for(const s of [-1,1])box(tx,7.45,tz+s*1.05,4.7,.22,2.5,tile,0,s*.44);
      box(tx,8.1,tz,4.9,.28,.54,tile);
      add('pole',tx,8.55,tz,.045,1.2,.045,0xcaa24e);
      add('petal',tx,9.15,tz,.22,.34,.22,0xd8ae4e);
      obstacles.push({x:tx,z:tz,r:2.7});
      level(floor(25.2,134.6));sign(25.2,134.6,'望湖阁',0);
    }
    // ── 苏家埠战役纪念园 ─────────────────────────────────────────
    level(0);
    {
      const gz=-86.5;
      for(const [x,h] of [[-60,5.1],[-55.6,6],[-48.4,6],[-44,5.1]]){
        box(x,.35,gz,1.05,.7,1.05,0x9e9785);
        box(x,h/2+.35,gz,.66,h,.66,stone);
        box(x,h+.22,gz,.92,.26,.92,trim);
        obstacles.push({x,z:gz,r:.5});
      }
      box(-52,5.7,gz,17.2,.5,.6,0xb1492f);
      box(-52,5.2,gz,16.6,.16,.46,0x8e3b28);
      for(const [cx,w] of [[-52,18.6],[-58.2,4.6],[-45.8,4.6]])box(cx,6.34,gz,w,.28,1.5,tile);
      box(-52,6.85,gz,8.8,.3,1.8,tile);
      box(-52,7.2,gz,7.8,.22,.5,0x2b3a40);
      for(const x of [-61.2,-42.8])box(x,6.72,gz,.42,.9,.42,tile);
      box(-52,.035,-100,33,.07,25,0xb5ab8d);
      box(-54,1.55,-111.3,26,3.1,.6,0xcfc7b3);
      box(-54,3.24,-111.3,26.8,.26,.86,trim);
      box(-54,.24,-111.3,27,.46,.95,0x9b9482);
      for(let x=-64;x<=-44;x+=4.2){
        box(x,1.65,-110.94,3.3,2.1,.08,0x3d4c4b);
        for(let i=0;i<5;i++)box(x-.9+i*.45,1.65,-110.85,.12,.86,.03,0xc9a65a);
      }
      for(let x=-66;x<=-42;x+=1.5)obstacles.push({x,z:-111.3,r:.62});
      box(-52,.28,-101.2,3.4,.56,3.4,0xa9a291);
      box(-52,.84,-101.2,2.4,.56,2.4,stone);
      box(-52,1.16,-101.2,2.6,.12,2.6,trim);
      add('pole',-52,1.8,-101.22,.46,.95,.4,0x7e5c34);
      add('pole',-52,2.62,-101.24,.42,1.5,.36,0x7e5c34);
      add('petal',-52,3.62,-101.18,.26,.3,.26,0x8f6a3c);
      add('petal',-52,3.84,-101.18,.25,.12,.25,0x6d5130);
      add('pole',-52.42,2.75,-101.14,.13,1.35,.13,0x7e5c34,0,0,.18);
      add('pole',-51.58,2.75,-101.14,.13,1.35,.13,0x7e5c34,0,0,-.18);
      add('pole',-51.5,3.02,-100.55,.12,1.1,.12,0x7e5c34,0,.95,0);
      obstacles.push({x:-52,z:-101.2,r:2.05});
      box(-74,.36,-102.4,5.2,.72,5.2,0x9b9482);
      box(-74,1.06,-102.4,3.5,.74,3.5,stone);
      box(-74,5.7,-102.4,1.75,8.5,1.75,0xded8c7);
      box(-74,10.05,-102.4,2.1,.34,2.1,trim);
      add('petal',-74,10.55,-102.4,.34,.44,.34,gold);
      box(-74,4.6,-101.5,1.1,2.4,.08,0x35474a);
      obstacles.push({x:-74,z:-102.4,r:3});
      shelter(-42,-105,5.2,4.6);                        // 将军亭 (moved back from the water)
      bench(-42,-91.6,1);bench(-62,-91.6,1);
    }
    // ── 千米长堤 ─────────────────────────────────────────────────
    for(let z=-112;z<=-76;z+=4){
      const y=floor(33.2,z+2);level(y);
      post(33.2,z+2,.68,.14,0xb0a891);
      box(33.2,.76,z+2,.13,.13,4.02,0xa8a28b);
    }
    for(const z of [-92,-108]){
      const x=35.1,y=floor(x,z);level(y);
      box(x,y+.45,z,.5,.09,1.9,wood2);
      box(x+.28,y+.78,z,.07,.44,1.9,woodDark);
      for(const u of [-.78,.78])box(x,y+.23,z+u,.46,.46,.1,woodDark);
    }
    level(floor(40.8,-101.5));sign(40.8,-101.5,'千米长堤',0);
    for(const [x,z,h,c] of [[30.3,-76,8.2,0x8aa653],[30.4,-85,8.8,0x8aa653],[30.2,-92,8.4,0x8aa653],[30.2,-118,8.9,0x8aa653],[45,-82,7.2,0x7a9b4a],[45,-100,7.6,0x7a9b4a],[45,-112,7.4,0x7a9b4a]]){
      level(floor(x,z));tree(x,z,h,c);
    }
    lampAt(35.0,-82,2.5);lampAt(35.0,-97,2.5);lampAt(35.0,-111,2.5);
    // ── 淠史杭工程展览馆 ─────────────────────────────────────────
    level(0);
    {
      box(58,.3,-133,27.4,.6,16.4,0xb5ad98);
      box(58,3.1,-133,24.4,5.2,12.4,0xe9e1cd);
      box(58,6.1,-133,25.2,.9,13.2,0xb1492f);
      box(58,6.6,-133,25.8,.14,13.8,trim);
      box(58,3,-126.7,19.4,3.9,.22,0x2f5160);
      for(let i=0;i<8;i++)box(49.2+i*2.5,3,-126.55,.1,3.95,.1,0xcfc7b3);
      box(58,1.86,-126.45,3.4,3.12,.18,0x223c47);
      box(58,3.5,-126.4,3.4,.1,.1,0xd8c48d);
      for(const x of [47.5,51.5,64.5,68.5]){box(x,2.65,-125.2,.42,5.3,.42,0xd5cdb9);obstacles.push({x,z:-125.2,r:.42})}
      for(const s of [-1,1])box(58,8.2,-133+s*3.4,25.8,.3,7.7,tile,0,s*.44);
      box(58,9.72,-133,26.4,.4,.72,0x2b3a40);
      for(let i=0;i<3;i++)box(58,.45-i*.15,-124.7-i*.36,7.6,.32-i*.1,.4,0xb5ad98);
      box(58,.035,-118.2,40,.07,16.4,0xc7c0a9);
      for(const x of [41.6,44.2,46.8]){add('pole',x,2.5,-122.5,.055,5,.055,0xd0d0c8);box(x+.48,4.35,-122.5,.92,.58,.05,0xc3442c);obstacles.push({x,z:-122.5,r:.12})}
      for(const x of [45.5,70.5]){box(x,.36,-115.4,3.8,.72,1.3,0x8a8471);box(x,.79,-115.4,3.4,.18,.95,0x5f7d3e)}
      bench(41.5,-117.2,1);bench(74.5,-117.2,1);
      level(floor(53.5,-115.6));sign(53.5,-115.6,'淠史杭展览馆',0);
    }
    level(0);
    // 新民居
    for(const [x,z] of newHouses){level(floor(x,z));lodge(x,z,rand(6.6,9),random()<.5?0xfff6dc:0xe6dec9)}
    level(0);
    // ── 新区域的植被：环湖柳、纪念园林、湖滩芦苇与花田 ──────────
    for(const [x,z,h,c] of [[-32,-90,8.2,0x8a9c51],[-33,-108,8.8,0x8a9c51],[-30,-124,8.4,0x7d954d],[-34,-136,8,0x7d954d],
      [-44,-136,9,0x94a45a],[-72,-136,8.6,0x4b7048],[-94.3,-124,8,0x4b7048],[-94,-92,8.2,0x4b7048],
      [-90,-80,8.6,0x6b8b4c],[-76,-78,8,0x6b8b4c],[-64,-124,8.4,0x4b7048],[-60,-132,8,0x4b7048],
      [-66,-92,7.2,0x446c48],[-66,-98,7.8,0x446c48],[-66,-104,7.4,0x446c48],[-66,-110,7.6,0x446c48],
      [-38,-92,7.2,0x446c48],[-38,-98,7.4,0x446c48],[-38,-104,7,0x446c48],[-38,-110,7.6,0x446c48],
      [39.5,-128,8.6,0x7d984c],[78,-132,8.4,0x6f8d49],[84,-120,7.8,0x8aa653],[80,-142,8.2,0x6f8d49],[42,-142,8.4,0x7d984c],
      [14,138,7.6,0x7d984c],[28,140,8.2,0x94a45a],[33,132,7.4,0x7d984c]]){
      level(floor(x,z));tree(x,z,h,c);
    }
    for(const [a,h,c] of [[-160,7.6,0x7f9b4b],[-142,7.2,0x94a650],[-120,7.8,0x6d8c49],[-58,7.4,0x7f9b4b],[-34,7.2,0x94a650],
      [-12,7.6,0x6d8c49],[18,7.4,0x7f9b4b],[68,7.2,0x94a650],[116,7.8,0x6d8c49],[138,7.4,0x7f9b4b],[158,7.2,0x94a650]]){
      const r=a*PI/180,x=lake.x+cos(r)*lake.rx*1.13,z=lake.z+sin(r)*lake.rz*1.13;
      level(floor(x,z));tree(x,z,h,c);
    }
    level(0);
    // 湖岸与入水口芦苇
    for(let i=0;i<230;i++){
      const a=rand(0,2*PI),k=rand(.925,1.02);
      const x=lake.x+cos(a)*lake.rx*k,z=lake.z+sin(a)*lake.rz*k;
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
      if(rectDist(x,z,-84,-30,-118,-82)<2)return true;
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
  }
  // 清源楼. One static mesh including tiled roofs, turned eaves, recessed
  // galleries and their shaded soffits. Local +Z faces the viewer.
  function qingyuan(scene,occluders){
    const pos=[],rgb=[],tints=new Map();
    function quad(a,b,c,d,hex,shade=1,top=shade){
      if(!tints.has(hex))tints.set(hex,new T.Color(hex));
      const {r,g,b:blue}=tints.get(hex);
      for(const v of [a,b,c,a,c,d]){
        const f=v===a||v===b?shade:top;
        pos.push(...v);rgb.push(r*f,g*f,blue*f);
      }
    }
    const wood=0x924430,slate=0x414b4c,clay=0xa8674e,trim=0xb99768;
    for(let side=0;side<4;side++){
      const C=cos(side*PI/2),S=sin(side*PI/2);
      const point=(u,y,d)=>[C*u+S*d,y,C*d-S*u];
      const face=(a,b,y,h,d,c,f=1,t=f)=>quad(point(a,y,d),point(b,y,d),point(b,y+h,d),point(a,y+h,d),c,f,t);
      for(let i=0;i<tower.tiers;i++){
        const base=1.38+i*3.74,w=i===0?5.61:4.88-.15*i;
        const lip=w+(i===0?2.39:1.68),last=i===tower.tiers-1;
        face(-w,w,base,3.8,w,wood,.82,.42);
        face(-w-.12,w+.12,base,.25,w+.12,i?wood:0xd7d3c4);
        face(-w,w,base+2.6,.3,w+.12,slate,.83);
        face(-w,w,base+2.89,.065,w+.13,trim);
        const step=2*w/5;
        for(let j=0;j<5;j++){
          const a=-w+step*j;
          face(a+.14,a+step-.14,base+(i?.51:.07),i?1.98:2.41,w+.022,0x28383c,1.13,.53);
          face(a+step/2-.034,a+step/2+.034,base+.31,2.2,w+.056,wood);
          face(a+.11,a+step-.11,base+1.93,.055,w+.06,wood);
        }
        for(let j=0;j<=5;j++){
          const x=step*j-w;
          face(x-.12,x+.12,base,2.74,w+.15,wood,1.22,.73);
          face(x-.2,x+.2,base+2.55,.18,w+.17,0x496060);
        }
        if(!i){
          face(-6.45,6.45,.17,.14,6.47,0xdfddd0);
          for(const edge of [-1,1]){
            face(edge*2.1,edge*6.46,1.97,.12,6.4,0xeee7d6);
            for(let j=0;j<9;j++){
              const v=edge*(2.14+.52*j);
              face(v-.059,v+.059,1.36,.67,6.4,0xd8d4c9);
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
          quad(A,B,E,D,clay,1,j%2?.81:.88);
          quad(D,E,roof(b,1),roof(a,1),clay,.84,last?1:.47);
          quad(lower(A),lower(B),B,A,slate);
          quad(point(w*a,base+2.74,w),point(w*b,base+2.74,w),lower(B),lower(A),0x55372c);
        }
      }
      face(-.22,.22,tower.height-.64,.64,.21,0x866041);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name='清源楼';mesh.position.set(tower.x,tower.y,tower.z);
    mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);occluders.push(mesh);
  }
  function create(scene,images,season=1){
    const obstacles=[],occluders=[],textures=[];
    const tex=(source,n=1,m=n)=>{
      const t=new T.Texture(source);t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(n,m);t.needsUpdate=true;textures.push(t);return t;
    };
    // Spring haze, clear summer, amber autumn and cool winter air.
    const [air,skyTint,earth,light,alt,grass]=[
      [0xc5d3c5,0xebf5ff,0xbeb691,0xffebc6,.69,0x9eb960],
      [0xbed2cd,0xe2f1ff,0xb4ab83,0xffedc8,.86,0x91a958],
      [0xdbcbb0,0xf0f3ff,0xbc9e7f,0xffdb9e,.54,0xb6a561],
      [0xcbd9e1,0xe2efff,0xb6b5b0,0xffe3ba,.42,0xaaa68c]
    ][season];
    scene.fog=new T.FogExp2(air,season===3?.0038:.00255);
    scene.add(new T.HemisphereLight(skyTint,earth,1.58));
    const sun=new T.DirectionalLight(light,2.64);sun.position.set(-192,alt*240,-115.2);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?1024:2048);
    Object.assign(sun.shadow.camera,{left:-225,right:225,top:158,bottom:-158,near:1,far:560});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00022;sun.shadow.normalBias=.038;scene.add(sun);
    const pan=tex(images.mountsky),time={value:0};
    const sky=new T.Mesh(new T.SphereGeometry(148,32,16),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{pan:{value:pan},solar:{value:sun.position.clone().normalize()},air:{value:scene.fog.color}},
      vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:`uniform sampler2D pan;uniform vec3 solar,air;varying vec3 ray;
        void main(){
          vec3 v=normalize(ray);float a=atan(v.x,-v.z),h=v.y;
          vec3 c=texture2D(pan,vec2(.65+.3*sin(a),clamp(.616+h*.69,.61,.993))).rgb;
          c=mix(c,vec3(.13,.34,.59),.79*smoothstep(.04,.62,h));
          c=mix(vec3(.79,.84,.78),c,smoothstep(.01,.29,h));
          // Paint light in the sky only. Opaque ridgelines and the terrain
          // depth buffer must be able to hide the entire disc and halo.
          float r=length(v-solar);
          c+=vec3(1.,.77,.46)*(.48*exp(-r*6.)+.64*exp(-r*35.)+1.-smoothstep(.011,.013,r));
          for(int i=0;i<4;i++){
            float k=float(i),u=a+.63*k;
            float ridge=.126-.029*k+.023*sin(6.*u)+.009*sin(15.*u)+.004*cos(47.*u)+.002*sin(u*156.);
            c=mix(c,mix(air,vec3(.07,.16,.16),.19+.235*k),1.-smoothstep(ridge-.003,ridge+.002,h));
          }
          c=mix(c,vec3(.36,.49,.43)+.009*cos(a*46.),1.-smoothstep(-.22,.03,h));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.frustumCulled=false;sky.renderOrder=4;scene.add(sky);
    const soil=tex(images['soil-small'],29,35);
    soil.colorSpace=T.NoColorSpace;
    // ── sign plates (canvas text) ──────────────────────────────────────────
    const nameplate=(text,w,h,px_,py,pz,ry=0,font=118,style={})=>{
      const bg=style.bg||'#1f3838',fg=style.fg||'#f8df9c',bd=style.bd||'#dcb977';
      const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
      const q=c.getContext('2d');
      q.fillStyle=bg;q.fillRect(0,0,c.width,c.height);
      q.lineWidth=8;q.strokeStyle=bd;q.strokeRect(9,9,c.width-18,c.height-18);
      q.font='bold '+font+'px serif';q.fillStyle=fg;q.textAlign='center';q.textBaseline='middle';
      q.fillText(text,c.width/2,c.height/2+font*.03);
      const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex(c),side:T.DoubleSide}));
      m.position.set(px_,py,pz);m.rotation.y=ry;scene.add(m);occluders.push(m);return m;
    };
    const stoneStyle={bg:'#d8d1bb',fg:'#353b33',bd:'#9d937a'};
    nameplate('苏家埠战役纪念园',6.4,1.48,-52,4.7,-86.12,0,104);
    nameplate('淠史杭工程展览馆',11,1.72,58,6.08,-126.36,0,112);
    nameplate('横排头',5.54,1.28,113.35,13.02,20,PI/2,188,{bg:'#dfd6b8',fg:'#783521',bd:'#96835b'});
    nameplate('横排头',5.54,1.28,112.65,13.02,20,-PI/2,188,stoneStyle);
    for(const side of [-1,1])nameplate('横排头',4.1,1.02,spine(archZ),crest+5.47,archZ+side*.231,
      side<0?PI:0,196,{bg:'#ded7bc',fg:'#8d3826',bd:'#a18e6a'});
    qingyuan(scene,occluders);
    nameplate('清源楼',2.96,.75,tower.x-5.64,tower.y+4.05,tower.z,-PI/2,162);
    nameplate('望湖阁',2.5,.8,22,floor(22,137.8)+4.02,135.74,PI,150);
    nameplate('横排头水利枢纽',9.45,.91,55.23,crest+7.93,18.13,PI-Math.atan2(3.5,30),88,stoneStyle);
    nameplate('进水闸',3.24,.76,54.77,crest+7.93,22.1,-Math.atan2(3.5,30),192,stoneStyle);
    nameplate('溢流坝',2.9,.92,40.71,bankCrest(-12.5)+.42,-12.5,-PI/2,116,stoneStyle);
    nameplate('淠河总干渠',3.3,.88,71.34,7.42,31.0,-PI/2,124,stoneStyle);
    nameplate('九公寨',2.7,.84,72.14,7.36,49.4,-PI/2,134,stoneStyle);
    nameplate('翠微亭',2.3,.7,93.98,18.2,47.0,-PI/2,138);
    // ── unify the terrain: one heightfield built from floor() ────────────
    // Concentrate terrain samples on the canal, piers and winding intake.
    // Use wider cells in open water and beyond the playable banks.
    const GX0=-139,GX1=139;
    const columns=Array.from({length:165},(_,i)=>i).filter(i=>
      i<=33||(i>=56&&i<=58)||(i>=92&&i<=152)||(i<92?i%3===0:i%3===2));
    columns.unshift(-24);
    const rows=[-1304,-900,-720,-680];
    for(let z=-660;z< -184;z+=20){rows.push(z);if(z===crossZ)rows.push(z+6,z+10);}
    for(let z=-184;z<=152;z+=2)
      if((z>=-92&&z<=94)||z===130||z%4===0||abs(z+112)<=4||abs(z+164)<=4)rows.push(z);
    rows.push(170,190,210,230,250,270,290,330,470,680,850);
    const nx=columns.length-1,nz=rows.length-1;
    const groundColor=(x,z,wd)=>{
      if(wd<-.08)return new T.Color(0x5d6a58);
      if(x>74&&abs(z-20)<4)return new T.Color(0x898a79);
      if(z<16&&z>-68&&abs(abs(x)-bankRadius(x,z)-4)<2.2)
        return new T.Color(x<0?0xbbb7a7:wd<3.6?0xae6750:0x838884);
      if(x>41&&x<54&&z>=-57&&z<=-29)return new T.Color(0xbfb49c);
      if(z<16&&abs(canalEdge(x,z)-3.2)<1.8)return new T.Color(0xccc4ad);
      const d=road(x,z),out=new T.Color(grass).lerp(new T.Color(0xf5d193),max(0,min(1,2.25-d)));
      const hh=hillH(x,z);
      if(hh>.4)out.lerp(new T.Color(0x8fa55b),min(1,hh/9)*.5);
      out.multiplyScalar(1.33+.18*cos(.96*x+sin(z*.44))+.09*sin(x*.6-z*2.21));
      if(wd<1.7)out.lerp(new T.Color(0xb3a484),1-wd/1.7);
      return out;
    };
    {
      const geo=new T.PlaneGeometry(1,1,nx,nz),p=geo.attributes.position,colors=[];
      // Run two grid columns behind the coping along the bend. An ordinary
      // rectangular cell would poke a triangle through the retaining wall.
      const dx=(GX1-GX0)/152,foot=Math.floor((33-GX0)/dx),join=Math.floor((46-GX0)/dx);
      for(let i=0;i<p.count;i++){
        const z=rows[Math.floor(i/(nx+1))],u=columns[i%(nx+1)];
        let x=u<=152?GX0+u*dx:GX1+(u-152)*5.5+max(0,u-163)*450;
        // Keep full resolution at the bridges and intake. The extended
        // western floodplain uses coarser cells outside the central lake.
        if(x< -79)x+=(415/60)*(x+79);
        const wall=z>=-27&&z<=16&&u>=foot&&u<join;
        if(wall){
          const lip=bank(z)+.81;
          x=u===foot?lip-.75:lip+(GX0+join*dx-lip)*(u-foot-1)/(join-foot-1);
        }
        // Never draw soil on the walking plane of a bridge. Expose the
        // submerged bed below its span and recess dry abutments below wood.
        const wd=waterDist(x,z),top=floor(x,z);
        let y=!deckAt(x,z)?top:wd<0?(z<19?-1.5:4.13):top-.18;
        // Recess the coarse heightfield one cell behind the retaining walls.
        // Their coping carries the sidewalk all the way to the masonry lip.
        if(wall&&u===foot)y=-1.5;
        if(x>faceWest&&x<faceEast&&z>=8&&z<21)y=min(y,weirY(z)-.55);
        if(z>=roadStart&&z<=16&&canalEdge(x,z)<1.32)y=min(y,feedWater-.5);
        if(damAt(x,z)&&x>38&&x<70)y=min(y,feedWater-.25);
        if(abs(x-tower.x)<=13&&abs(z-tower.z)<=10)y=min(y,tower.y-.08);
        p.setXYZ(i,x,y,z);
        const c=groundColor(x,z,wd);
        colors.push(c.r,c.g,c.b);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
      Lowlands.ground(scene,geo,new T.MeshLambertMaterial({map:soil,vertexColors:true,side:T.DoubleSide}),occluders,4,4);
    }
    // ── water: downstream 淠河, upstream pool + 丰源湖, spillway sheets ────
    // A single 16 KiB repeatable field supplies both ribbons and the falls.
    // Linear filtering replaces four sine hashes per noise sample.
    let rippleSeed=412;
    const samples=new Uint8Array(128*128);
    for(let i=0;i<samples.length;i++)samples[i]=(rippleSeed=Math.imul(rippleSeed,1664525)+1013904223)>>>24;
    const field=new T.DataTexture(samples,128,128,T.RedFormat);
    field.minFilter=field.magFilter=T.LinearFilter;
    field.wrapS=field.wrapT=T.RepeatWrapping;field.needsUpdate=true;textures.push(field);
    const rippleGLSL=`uniform sampler2D field;
      float noise(vec2 v){return texture2D(field,v/128.).r;}`;
    const apron=buildApron(scene,occluders,time,field,rippleGLSL,season,soil);
    function water(w,d,x,y,z,flow=0){
      const mat=new T.ShaderMaterial({uniforms:{t:time,field:{value:field},rush:{value:flow?1:0}},
        vertexShader:`varying vec3 p;void main(){vec4 a=modelMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,
        fragmentShader:`uniform float t,rush;varying vec3 p;
          ${rippleGLSL}
          void main(){
            vec3 v=normalize(cameraPosition-p);
            float w=noise(vec2(p.x*1.4,p.z*7.+t*2.))+noise(vec2(p.x*3.+t*.42,p.z*13.-t*1.6))*.55;
            float r=clamp(1.-abs(v.y)+.17*(w-.75),0.,1.);
            vec3 col=mix(vec3(.044,.122,.108),vec3(.43,.595,.645),r*r*r);
            col+=vec3(1.,.86,.53)*smoothstep(1.1,1.46,w)*(.14+1.5*pow(max(dot(v.xz,vec2(.85,.52)),0.),32.));
            float foam=noise(vec2(p.x*3.,p.z*.9+t*5.))+.43*noise(vec2(p.x*12.,p.z*2.+t*8.));
            float edge=(1.-step(5.,p.x))*smoothstep(6.3,10.3,p.z+w*1.4)*(1.-step(19.,p.z))*(1.-smoothstep(.35,1.,p.y));
            float streak=noise(vec2(p.x*6.,p.z*.4+t*2.4));
            float stream=clamp(rush*(.08+.44*foam+.32*streak)+edge*(.21+.48*foam),0.,1.);
            if(rush>.5){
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
            col=mix(col,vec3(.54,.69,.69),smoothstep(140.,625.,length(cameraPosition-p)));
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
    water(756,1320,-176,lowerWater,-640.5,0);            // downstream reach to the north edge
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
      g.setIndex(idx);g.computeVertexNormals();
      const mat=new T.ShaderMaterial({uniforms:{t:time,field:{value:field}},side:T.DoubleSide,
        vertexShader:`varying vec3 p;void main(){vec4 a=modelMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,
        fragmentShader:`uniform float t;varying vec3 p;
          ${rippleGLSL}
          void main(){
            vec3 v=normalize(cameraPosition-p);
            float ripple=noise(vec2(p.x*1.7,p.z*.95+t*1.15))+noise(vec2(p.x*3.1+t*.35,p.z*2.8-t*.5))*.5;
            float streak=noise(vec2(p.x*7.2,p.z*.5+t*1.9));
            float fres=pow(1.-abs(v.y),2.2);
            vec3 col=mix(vec3(.074,.147,.114),vec3(.455,.58,.51),fres*.85);
            col+=vec3(.86,.93,.72)*smoothstep(.92,1.42,ripple)*(.10+.36*streak);
            col+=vec3(.95,.99,.9)*smoothstep(.74,.95,streak)*.10;
            if(p.z>2.&&p.z<17.){
              float dist=min(abs(p.z-3.65),abs(p.z-10.05));
              float current=noise(vec2(p.x*8.+streak,p.z*13.+t*4.));
              float rapids=max(smoothstep(12.,17.,p.z),1.-smoothstep(.03,.67,dist));
              col=mix(col,vec3(.81,.87,.8),rapids*smoothstep(.48,1.26,current+.43*streak)*.72);
            }
            col=mix(col,vec3(.52,.63,.6),smoothstep(64.,150.,length(cameraPosition-p)));
            gl_FragColor=vec4(col,1.);
            #include <colorspace_fragment>
          }`});
      const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;scene.add(mesh);
      const feed=new T.PlaneGeometry(1,1,1,700),attr=feed.attributes.position;
      for(let row=0;row<=700;row++){
        const z=row===0?-1300:row-681;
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
      const postMat=new T.MeshLambertMaterial({color:0x6f5a44});
      for(const [x,y,z] of lakeStakes){
        const stake=new T.Mesh(new T.CylinderGeometry(.075,.11,2.4,7),postMat);
        stake.position.set(x,y-1.3,z);stake.castShadow=true;scene.add(stake);
        const cap=new T.Mesh(new T.SphereGeometry(.09,7,5),postMat);
        cap.position.set(x,y,z);cap.scale.y=.5;scene.add(cap);
      }
      for(const [x,y,z] of canalStakes){
        const stake=new T.Mesh(new T.CylinderGeometry(.07,.1,2.3,7),postMat);
        stake.position.set(x,y-1.35,z);stake.castShadow=true;scene.add(stake);
        const cap=new T.Mesh(new T.SphereGeometry(.085,7,5),postMat);
        cap.position.set(x,y-.05,z);cap.scale.y=.5;scene.add(cap);
      }
      const feeding={line:W,posts:lakeStakes,shoals:[[7.6,W-.025,86.3],[-36,W-.025,93]],
        wet:(x,z)=>lakeD(x,z)<.97&&!deckAt(x,z)};
      function update(t,camera){
        const pos=camera.position;
        fishMesh.visible=padMesh.visible=(pos.x+12)**2+(pos.z-108)**2<128*128;
        if(fishMesh.visible)school.update(t);
      }
      return {update,feeding,fish,fishMesh,pads,padMesh};
    })();
    if(typeof World!=='undefined'&&World.preload)setTimeout(()=>World.preload([0,6]).catch(()=>{}),0);
    const town=Lowlands.build(scene,7,obstacles,occluders,images,season);
    return {obstacles,occluders,lakeLife,apron,setSplats:()=>0,
      tick(t,camera,reduce){time.value=t;apron.tick(t,reduce);froth.position.y=.044*sin(7*t);lakeLife.update(reduce?0:t,camera);town.tick(camera)},
      dispose(){town.dispose();textures.forEach(t=>t.dispose())}};
  }
  return {plan,chart,approachRoute,archZ,reachD,swimmingWater,bars,barVisitors,feedingY,woodZ,sill,island,spur,mainFace,apronVisit,sluiceVisit,foragers,spine,crossZ,crossing,waterAt,crest,create,bank,westBank,spill,tower,walkable,floor,road,bounds,lake,lakeD,pierAt,inletBridgeAt,deckAt,woodAt:woodAt2,
    lakeRing,birds,hint,furnish,outlet,half,edgePath,canalC,canalW,mouthC,mouthW,hillH,waterDist,dry,inCanal,atWood:woodAt,atGate:gateAt,
    cuiBridgeAt,qingBridgeAt,huBridgeAt,northBridgeAt,damAt,oldBank0,
    spots:[...rocks,...posts,...lakeRocks,...bayRocks,...plazaRocks,...lakeStakes,...lakePools,...canalStakes]};
})();
