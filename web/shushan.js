// A walkable interpretation of the mountain, not a georeferenced hiking map.
// Metres, +X east and -Z north. Routes, terrain, plants and map use one surface.
const Shushan=(()=>{
  const T=THREE,V=T.Vector3,{abs,min,max,sin,cos,hypot,exp}=Math;
  const path=z=>1.72*sin((z-12)*.129);
  const bank=z=>15.5+1.12*sin(z*.21)+.67*cos(z*.34);
  const bayRail={x:13.06,north:-7,south:15};
  const blend=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
  const peak=56;
  // The room protocol still shares a 64 m boundary. The western footpath
  // extends beyond it only on local outings (including AI races).
  const westEdge=-532;
  const westBound=()=>typeof LiveRoom!=='undefined'&&LiveRoom.self?-64:westEdge;
  // Level the ridge path across each lookout, and give the tower's
  // widened stair a full lane of clearance on the south side.
  const westDecks=[[-380,-2.30],[-455,1.67]];
  const westStop=x=>westDecks[x< -417?1:0];
  function ridgePath(x){
    const raw=2.8*sin((x+48)*.23);
    if(x> -370)return raw+1.5*blend((8-abs(x+59))/5);
    const [cx,cz]=westStop(x);
    return cz+(raw-cz)*blend((abs(x-cx)-3.1)/5);
  }
  const westDeck=(x,z)=>x< -375&&abs(x-westStop(x)[0])<=3.1&&abs(z-westStop(x)[1])<=2.3;
  const ridgeDistance=(x,z)=>hypot(max(0,x+48,-475-x),z-ridgePath(x));
  // South lake, west of the old bay. It is a closed basin you can walk
  // around, unlike the open 蜀峰湾 reach to the east.
  const lake={x:-30,z:103,rx:35,rz:24};
  // 蜀峰亭 is now a real mid-slope rest stop, clear of 西峰云台 and the summit.
  const pavilion={x:-96,z:26};
  const pavilionY=48;
  const lakeD=(x,z)=>hypot((x-lake.x)/lake.rx,(z-lake.z)/lake.rz);
  // A timber jetty reaches from the north shore onto the water.
  const pierAt=(x,z)=>x>=-21.3&&x<=-18.7&&z>=81.7&&z<=90.2;
  // The summit broadcast tower. floor() maps its outer stair ring to a
  // continuous helical walk, the inner ring to the top viewing gallery.
  const tower={x:-62,z:-9,deckIn:2.55,deckOut:4.74,stairIn:5.28,stairOut:7.30,
    start:.52,turn:5.50,rise:18,entry:.22,landing:.18,flights:6,steps:17,rest:.164,base:0,top:0};
  tower.mid=(tower.stairIn+tower.stairOut)/2;
  tower.run=(tower.turn-2*tower.landing-(tower.flights-1)*tower.rest)/tower.flights;
  const towerTurn=(x,z)=>{
    const a=Math.atan2(z-tower.z,x-tower.x)-tower.start;
    return (a%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
  };
  function coreFloor(x,z){
    const a=abs(z),base=.095*max(0,8-x)*.72+.0228*min(42,max(0,8-x))*cos(.1*z)
      +.156*max(0,-z-5)*min(1,max(0,(11-x)/12))-.57*max(0,x-bank(z)+.49);
    // A broad volcanic shoulder rather than a cone: the east foot starts
    // near the old ring road, the crest runs much farther north and south,
    // and two lower spurs (SW / NW) break the silhouette.
    const rim=blend((a-22)/28);
    const rise=blend((-x-10+rim*24)/(36+rim*14));
    const crown=blend((84-a)/84);
    const shoulder=blend((-x-52)/31);
    const crest=26+(peak-26)*crown-.32*max(0,a-6)-.19*max(0,-x-52)
      +shoulder*(1.42*cos(.18*z+.15*x)+.63*sin(.32*x-.24*z))-.22*max(0,-x-75)
      +5.3*exp(-(((x+79)/24)**2+((z-38)/29)**2))
      +4.7*exp(-(((x+86)/26)**2+((z+43)/31)**2));
    return base+(crest-base)*rise;
  }
  // Retain the original outer ridge, lake bed and wet shoreline as boundary data.
  function originalFloor(x,z){
    if(summitDeck(x,z))return peak;
    let y=coreFloor(x,z);
    // Blend the two road approaches into the level deck. The former hard
    // ellipse cut left a vertical lip of almost 3 m across the south gate.
    if(abs(x+45.5)<14&&abs(z)<18){
      const edge=hypot((x+45.5)/7.4,z/10.5)-1;
      y+=(peak-y)*blend(1-edge/.55);
    }
    if(x<-80){
      const w=blend((-x-80)/24);
      const tgt=28.5-.006*z*z+7*exp(-(((x+132)/34)**2+(z/44)**2))-.035*max(0,-x-80);
      y=y*(1-w)+tgt*w;
    }
    if(z>64&&x<bank(z)){
      const s=blend((z-64)/20);
      let tgt=2.2+.85*sin((x+55)*.06)*cos((z-64)*.035)+.7*cos(x*.045+1.3);
      const d=lakeD(x,z);
      tgt-=18*blend((1-d)/.3);
      tgt*=blend((bank(z)-x)/5);
      y=y*(1-s)+tgt*s;
      // The lake circuit crosses the head of the jetty. Grade its landward
      // approach without filling the water beneath the rest of the pier.
      if(z>79&&z<84&&abs(x+20)<4){
        const d=hypot(max(0,abs(x+20)-1.3),max(0,81.7-z,z-82));
        y+=(2-y)*blend(1-d/2);
      }
    }
    if(z<-64&&x<bank(z)){
      const s=blend((-z-64)/20);
      let tgt=2.1+.7*cos(x*.05+.8)*cos((z+64)*.04)+17*exp(-(((x+52)/44)**2+((z+103)/28)**2));
      tgt*=blend((bank(z)-x)/5);
      y=y*(1-s)+tgt*s;
    }
    y=outerFloor(x,z,y);
    if(abs(x+455)<8&&abs(z-1.67)<7){
      const d=max(0,abs(x+455)-3.1,abs(z-1.67)-2.3);
      y+=(outerFloor(-455,1.67,0)-y)*blend(1-d/4);
    }
    // Cover the full square deck, then ease back to the hillside outside
    // the posts. The old 1 m flat radius left the slope inside the shelter.
    const pd=max(abs(x-pavilion.x),abs(z-pavilion.z));
    if(pd<10)y=pavilionY+(y-pavilionY)*blend((pd-3.3)/6.7);
    // The large-scale slopes were only defined near the old rim; lift the
    // low dry folds west of the ridge so they read as wooded hollows.
    if(lakeD(x,z)>=1){
      // The dry-land minimum must taper off before the boardwalk. It used
      // to bury the planks and carry a flat shelf out over the bay water.
      const shore=bank(z)-.49-x;
      y=shore<0?.57*shore:max(y,.6*blend((10-x)/4));
    }
    return y;
  }
  // Beyond the old 5× park: a broad western shoulder, a northern draw and a
  // southern spur. Each rises from the old boundary so the enlarged massif
  // stays one walkable surface, and all stay below the main summit.
  function outerFloor(x,z,y){
    const dx=max(0,-x-210),dz=max(0,abs(z)-140);
    if(!dx&&!dz)return y;
    const w=blend(hypot(dx,dz)/80);
    const t=7
      +30*exp(-(((x+345)/105)**2+(z/150)**2))
      +10*exp(-(((x+470)/80)**2+((z-40)/120)**2))
      +12*exp(-(((x+240)/70)**2+((z+230)/80)**2))
      +18*exp(-(((x+150)/85)**2+((z-235)/85)**2))
      +2.2*sin(x*.031+1.6)*cos(z*.026-.7);
    return y*(1-w)+t*w;
  }
  // Six flights share one profile with Ridge's tread mesh. Interpolate
  // between nosings for the camera and stay level across each landing.
  tower.stairY=t=>{
    const stride=tower.run+tower.rest,offset=max(0,t-tower.landing);
    const flight=min(tower.flights-1,Math.floor(offset/stride));
    const f=min(1,(offset-flight*stride)/tower.run);
    return tower.base+tower.rise*(flight+f)/tower.flights;
  };
  function towerFloor(x,z){
    const dx=x-tower.x,dz=z-tower.z,r=hypot(dx,dz);
    if(r<tower.deckIn||r>tower.stairOut)return undefined;
    if(r<=tower.deckOut)return tower.top;
    const t=towerTurn(x,z);
    // The gap between rings is bridged only at the gallery door. Angles
    // just before the first tread wrap to 2π, on the ground side of the gate.
    if(r<tower.stairIn)return abs(t-tower.turn)<tower.landing?tower.top:undefined;
    if(t<=tower.turn)return tower.stairY(t);
    if(t<tower.turn+tower.landing)return tower.top;
    if(t>2*Math.PI-tower.entry)return tower.base;
    return undefined;
  }
  function floor(x,z){
    if(pierAt(x,z))return 2.05;
    // Roll the final centimetres onto both open ends of the timber deck.
    if(x< -375&&abs(z-westStop(x)[1])<=2.3&&abs(x-westStop(x)[0])<4.2)
      return landFloor(x,z)+.095*blend((4.2-abs(x-westStop(x)[0]))/1.1);
    if(abs(x-12)<1.19&&abs(z-4)<9)return .045;
    const top=towerFloor(x,z);
    return top===undefined?landFloor(x,z):top;
  }
  const limit=300;
  const zBound=()=>typeof LiveRoom!=='undefined'&&LiveRoom.self?64:limit;
  // Leave room for the west ridge walk just outside the stair railing.
  const inTower=(x,z)=>hypot(x-tower.x,z-tower.z)<tower.stairOut+.32;
  const walkable=(x,z)=>{
    if(!(x>westBound()&&x<bank(z)-.6&&abs(z)<zBound()))return false;
    if(inTower(x,z)){
      if(towerFloor(x,z)!==undefined)return true;
      // Only the east gate opens onto the stair; the rest of the rim is a rail.
      const r=hypot(x-tower.x,z-tower.z);
      if(r>tower.stairOut){
        const t=towerTurn(x,z);
        return t<tower.landing||t>Math.PI*2-tower.entry;
      }
      return false;
    }
    // Steep cut banks are not a connection between neighbouring bends.
    // Keep this test local to the shoulders, away from signed crossings.
    if(!compact&&x< -8&&x> -190&&abs(z)<115&&road(x,z)<6&&trail(x,z)>1.35&&
      hypot(landFloor(x+.5,z)-landFloor(x-.5,z),landFloor(x,z+.5)-landFloor(x,z-.5))>1)return false;
    return lakeD(x,z)>=1||floor(x,z)>-.2||pierAt(x,z);
  };
  // A jump towards the wood rail can carry the walker across even from
  // rest. Validate the whole swept footprint, including both solid returns.
  function bayVault(x,z,heading,obstacles){
    const dx=bayRail.x-x,d=abs(dx),side=Math.sign(dx);
    if(d>1.36||side*heading<.4||z<bayRail.north||z>bayRail.south)return;
    const end=bayRail.x+side*min(.6,1.89-d);
    if(!walkable(end,z))return;
    const left=min(x,end),right=max(x,end);
    if(obstacles.some(o=>!o.bayRail&&max(left-o.x,0,o.x-right)**2+(o.z-z)**2<(o.r+.24)**2))return;
    return {from:x,to:end,z,height:1.32};
  }
  // Two winding climbs wrap the volcanic shoulders and meet on the summit.
  // Sample a C1 spline once. Wheel guidance, map and earthworks share its XZ.
  // A room still has a 64 m authority boundary. Keep a compact alignment
  // inside that boundary for the lifetime of that scene.
  const route=[],cells=new Map();
  const cell=(x,z)=>(x>>3)*1024+(z>>3);
  function alignment(compact){
    const north=[[0,16],[0,7],[-1.5,-4],[.3,-14],[1.7,-25],[0,-38],[-6,-47],[-18,-50]];
    const south=[[0,16],[1.7,25],[0,39],[-6,47],[-18,50]];
    const arms=compact?[
      [...north,[-37,-50],[-48,-39],[-48,-19],[-48,-10],[-48,0]],
      [...south,[-37,50],[-48,39],[-48,19],[-48,10],[-48,0]]
    ]:[
      [...north,[-31,-61],[-55,-86],[-89,-101],[-124,-97],[-155,-80],
        [-170,-55],[-166,-31],[-145,-18],[-122,-20],[-106,-22],[-91,-31],
        [-77,-44],[-59,-46],[-44,-39],[-43,-29],[-48,-17],[-48,-10],[-48,0]],
      [...south,[-38,63],[-68,71],[-94,89],[-129,104],[-161,95],
        [-178,73],[-173,46],[-154,25],[-129,17],[-115,25],[-103,35],
        [-85,38],[-65,35],[-51,28],[-48,17],[-48,10],[-48,0]]
    ];
    cells.clear();route.length=0;
    for(const [side,points] of arms.entries()){
      const line=[points[0]],run=[0];
      for(let i=1;i<points.length;i++){
        const a=points[i-2]||points[0],b=points[i-1],c=points[i],d=points[i+1]||c;
        const count=Math.ceil(hypot(c[0]-b[0],c[1]-b[1]));
        for(let j=1;j<=count;j++){
          const t=j/count,k=blend(t);
          const p=b.map((v,m)=>v+(c[m]-v)*k+.5*t*(1-t)*((1-t)*(c[m]-a[m])-t*(d[m]-v)));
          const q=line.at(-1);
          // Ease into both ends. Give the sharpest bends less rise per metre.
          const l=hypot(p[0]-q[0],p[1]-q[1]);
          const r=line.at(-2)||q;
          const turn=abs((q[0]-r[0])*(p[1]-q[1])-(q[1]-r[1])*(p[0]-q[0]))/(l*l);
          const weight=blend(hypot(p[0],p[1]-16)/20)*blend((hypot(p[0]+48,p[1])-11)/14);
          run.push(run.at(-1)+l*weight*(1-min(.36,turn*2.2)));
          line.push(p);
        }
      }
      let metres=0;
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],dx=line[i][0]-x,dz=line[i][1]-z;
        const k=(peak-.6)/run.at(-1);
        const seg={x,z,dx,dz,inv:1/(dx*dx+dz*dz),y:.6+run[i-1]*k,dy:(run[i]-run[i-1])*k};
        seg.at=metres;seg.length=hypot(dx,dz);metres+=seg.length;
        const key=cell(x,z);
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
          const id=key+a*1024+b;
          if(!cells.has(id))cells.set(id,[]);
          cells.get(id).push(seg);
        }
      }
      route.push(...(side?line.slice(1,-1).reverse():line));
    }
  }
  // Orthogonal projection keeps a level cross section. Outside the gravel
  // shoulder the cut and fill taper into the same mesh as the forest.
  function section(x,z,paving,index){
    const list=cells.get(cell(x,z));
    if(!list)return;
    let best=36,y;
    for(const p of list){
      const a=x-p.x,b=z-p.z,t=max(0,min(1,(a*p.dx+b*p.dz)*p.inv));
      const d=(a-p.dx*t)**2+(b-p.dz*t)**2;
      if(d<best){
        best=d;y=p.y+t*p.dy;
        if(paving){
          paving[index]=p.at+t*p.length;
          paving[index+1]=(a*p.dz-b*p.dx)/p.length;
          paving[index+2]=d<16?1:0;
        }
      }
    }
    if(y!==undefined)return {y,d:Math.sqrt(best)};
  }
  const road=(x,z)=>section(x,z)?.d??100;
  // Interpolate between surveyed elevations on a coarse 2 m lattice once,
  // not on every walk step. Fixed edges preserve both shores and west ridge.
  // Relaxing the intervening soil avoids a succession of ledges on a cone.
  const spur=x=>3+x*.92+1.65*sin(x*.35);
  function relief(){
    const w=139,h=153,soil=new Float32Array(w*h),free=[];
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=2*i-260,z=2*j-152,id=j*w+i,s=section(x,z);
      if(!i||!j||i===w-1||j===h-1||x>=6||lakeD(x,z)<1.19||z>75&&x>-34)
        soil[id]=originalFloor(x,z);
      else if(s&&s.d<=2.6)soil[id]=s.y;
      else if(summitDeck(x,z,2)||hypot(x+62,z+9)<9)soil[id]=peak;
      else if(max(abs(x-pavilion.x),abs(z-pavilion.z))<=4)soil[id]=pavilionY;
      else if(abs(z)<=2&&x<=-68&&x>=-238)soil[id]=ridgeHeight(x);
      else if(x>=-22&&x<0&&abs(z-spur(x))<2.3)soil[id]=1-.29*x;
      else if(x===-20&&z>=50&&z<=74)soil[id]=2.02+.112*(81-z);
      else if(x>=-6&&x<=-2&&z>=6&&z<=18)soil[id]=.77;
      else{
        soil[id]=2+51*exp(-(((x+70)/100)**2+(z/84)**2));
        free.push(id);
      }
    }
    for(let pass=0;pass<85;pass++)for(let k=0;k<free.length;k++){
      const i=free[k];
      soil[i]+=.46*(soil[i-1]+soil[i+1]+soil[i-w]+soil[i+w]-4*soil[i]);
    }
    return (x,z)=>{
      const u=(x+260)/2,v=(z+152)/2,i=Math.floor(u),j=Math.floor(v),k=j*w+i;
      const a=u-i,b=v-j;
      return (1-b)*((1-a)*soil[k]+a*soil[k+1])+b*((1-a)*soil[k+w]+a*soil[k+w+1]);
    };
  }
  // Integrate a constant grade with short ramps at either end. The level
  // spans are the footprints of the western viewpoints and the tea pavilion.
  // Flattening them after generating the slope used to leave steep lips.
  function grade(d,span,ease){
    if(d<=0)return 0;
    if(d>=span)return 1;
    const ramp=u=>u*u/(2*ease);
    return (d<ease?ramp(d):span-d<ease?span-ease-ramp(span-d):d-ease*.5)/(span-ease);
  }
  function ridgeHeight(x){
    const d=-x;
    if(d<151)return peak-16*grade(d-68,74,6);
    if(d<234)return 40-14.6*grade(d-151,76,6);
    if(d<384)return 25.4+12.5*grade(d-234,140,18);
    if(d<459)return 37.9-12*grade(d-384,67,8);
    return 25.9-12.8*grade(d-459,63,5);
  }
  function landFloor(x,z){
    // Tie the last dry metres to the timber head. Never fill under the pier.
    if(!compact&&z>=52&&z<82&&abs(x+20)<7){
      const k=blend((road(x,z)-2.35)/2)*blend((z-52)/3)*blend((82-z)/.38)*blend((5-abs(x+18+(z-50)/16))/3.6);
      const ramp=2.02+.112*max(0,81-z);
      return hillside(x,z)*(1-k)+ramp*k;
    }
    let y=hillside(x,z);
    if(x< -68&&abs(z)<32){
      const loop=blend((-x-458)/12);
      const across=(1-loop)*abs(z-ridgePath(x))+loop*max(0,abs(z)-12);
      const width=12+14*blend((-x-160)/35)-7*loop;
      const weight=blend((width-across)/(width-2))*blend((-x-68)/12)*blend((road(x,z)-2.4)/6);
      y+=(ridgeHeight(x)-y)*weight;
    }
    return !compact&&x< -20&&x> -261?trailBed(x,z,y):y;
  }
  function hillside(x,z){
    if(x<=-260||x>=6||abs(z)>=152||lakeD(x,z)<=1.1)return originalFloor(x,z);
    const s=section(x,z);
    if(s&&s.d<=2.35)return s.y;
    if(summitDeck(x,z)||hypot(x+62,z+9)<8.2)return peak;
    const pd=max(abs(x-pavilion.x),abs(z-pavilion.z));
    if(pd<3.4)return pavilionY;
    const fade=blend(min((x+260)/26,(6-x)/5,(152-abs(z))/21,(lakeD(x,z)-1.1)/.18));
    let y=surface(x,z);
    if(fade<1)y=y*fade+originalFloor(x,z)*(1-fade);
    const ridge=x< -65?blend((x+220)/40)*blend((-x-65)/5)*blend((8-ridgeDistance(x,z))/6):0;
    const folds=.65*sin(.19*x+.04*z)*cos(.126*z)+.37*sin(.24*x-.17*z);
    y+=folds*fade*blend((peak-y)/7)*blend((y-2)/6)*blend((pd-3.4)/4);
    if(x< -3&&x> -26&&abs(z-spur(x))<6){
      const k=blend((6-abs(z-spur(x)))/4)*blend((-x-3)/4)*blend((x+26)/5);
      y+=(1-.29*x-y)*k;
    }
    // Level pads for the parked bike, pass shelter and ridge lookout.
    if(x< -1&&x> -10&&abs(z-12)<8)y+=(.78-y)*blend((5-abs(x+4))/3.4)*blend((8-abs(z-12))/4);
    if(abs(x+11)<6&&abs(z+56)<5)y+=(surface(-11,-56)-y)*blend((6-abs(x+11))/3.8)*blend((5-abs(z+56))/3.3);
    if(ridge)y+=(ridgeHeight(x)-y)*ridge;
    if(abs(x+146.4)<8&&abs(z-1.46)<8){
      const d=max(0,abs(x+146.4)-3.65,abs(z-1.46)-2.5);
      y+=(ridgeHeight(-146.4)-y)*blend(1-d/4);
    }
    if(s)y+=(s.y-y)*blend((6-s.d)/3.65);
    return y;
  }
  // The rebuilt summit terrace: a broad oval instead of the old sliver.
  const summitDeck=(x,z,margin=0)=>((x+45.5)/(7.4+margin))**2+(z/(10.5+margin))**2<1;
  // Tree pits cut into the summit planks. Shared with the deck geometry.
  const summitPits=[[-50.9,4.6],[-45,-4.35],[-42,-6.3],[-41.5,5],[-44.5,-7.8]];
  let compact=false;
  alignment(false);
  let surface=relief();
  tower.base=peak;
  tower.top=tower.base+tower.rise;
  tower.perch=tower.base+66;
  const board=(x,z)=>westDeck(x,z)||summitDeck(x,z)||(abs(x-12)<1.19&&abs(z-4)<9);
  const oldTrail=(x,z)=>min(abs(x-path(z)),x<12&&x>-20?abs(z-spur(x))*.95+.36:100);
  function trailSegment(x,z,ax,az,bx,bz){
    const dx=bx-ax,dz=bz-az,t=min(1,max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return hypot(x-ax-dx*t,z-az-dz*t);
  }
  const lakeRing=(x,z)=>abs(lakeD(x,z)-.94)*27;
  const northTrail=(x,z)=>min(trailSegment(x,z,-18,-50,-42,-89),trailSegment(x,z,-42,-89,-52,-103))*1.1;
  const southSpur=(x,z)=>trailSegment(x,z,-18,50,-20,82)*1.1;
  const towerPath=(x,z)=>trailSegment(x,z,-50,-6.5,-57,-6.14)*1.1;
  const polyDistance=(x,z,pts)=>{let d=100;for(let i=1;i<pts.length;i++)d=min(d,trailSegment(x,z,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]));return d};
  // The west ridge joins the two climbs through the pavilion’s open ends.
  const midPath=[[-106,-22],[-107,-6],[-104,10],[-96,21],[-96,26],[-96,30],[-95,37]];
  // Outer loop: 北岭松风 → 北麓杉谷 → 西岭茶亭 → 西谷驿站 → 南麓花坡 → 南湖.
  const northOuterPath=[[-50,-96],[-85,-125],[-120,-150],[-150,-175],[-180,-150],[-210,-130],[-240,-90],[-250,-50],[-240,-20],[-230,2.38]];
  const southOuterPath=[[-30,128],[-60,135],[-100,155],[-140,170],[-170,180],[-210,170],[-230,150],[-210,130],[-210,100],[-200,95],[-200,70],[-200,40],[-230,5.6],[-230,2.38]];
  // Elevations by horizontal distance along the three side trails. Keep
  // level stops at the shelters, with both outer paths meeting the ridge
  // at 25.4 m. A coarse spatial index keeps this out of unrelated terrain.
  const beds=new Map();
  function shapePath(path,levels){
    let s=0;
    const height=d=>{
      for(let i=1;i<levels.length;i++){
        const [b,h]=levels[i];
        if(d>b)continue;
        const [a,g]=levels[i-1];
        return g+(h-g)*grade(d-a,b-a,min((b-a)*.12,5));
      }
      return levels.at(-1)[1];
    };
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z,len=hypot(dx,dz);
      const strip={x,z,ux:dx/len,uz:dz/len,len,s,height};
      for(let a=Math.floor((min(x,u)-10)/16);a<=Math.floor((max(x,u)+10)/16);a++)
        for(let b=Math.floor((min(z,v)-10)/16);b<=Math.floor((max(z,v)+10)/16);b++){
          const key=a*64+b;
          if(!beds.has(key))beds.set(key,[]);
          beds.get(key).push(strip);
        }
      s+=len;
    }
  }
  shapePath(midPath,[[0,44.45],[3,44.45],[19,47.7],[46,48],[55,48],[62,48.3]]);
  shapePath(northOuterPath,[[0,12.68],[24,14],[92,2.6],[127.8,4.63],[167,2.8],[247,13.1],[270,13.6],[346,25.4]]);
  shapePath(southOuterPath,[[0,2.38],[75,3.03],[150,10.55],[216,4.7],[285,17.6],[292,17.6],[341,27.5],[387,25.4]]);
  function trailBed(x,z,y){
    const strips=beds.get(Math.floor(x/16)*64+Math.floor(z/16));
    if(!strips)return y;
    let near=100,total=0,weight=0;
    for(const p of strips){
      const a=x-p.x,b=z-p.z,t=min(p.len,max(0,a*p.ux+b*p.uz));
      const d=(a-t*p.ux)**2+(b-t*p.uz)**2;
      if(d>=100)continue;
      near=min(near,d);
      const w=(1-d/100)**2/(.25+d);
      total+=p.height(p.s+t)*w;weight+=w;
    }
    if(!weight)return y;
    const pd=max(abs(x-pavilion.x),abs(z-pavilion.z));
    if(pd<3.4)return pavilionY;
    const k=blend((10-Math.sqrt(near))/8.25)*blend((road(x,z)-2.4)/1.5)
      *blend((pd-3.4)/2)*blend((ridgeDistance(x,z)-.3)/2.2)*blend((lakeD(x,z)-1)/.16);
    return y+(total/weight-y)*k;
  }
  // A short shaded circuit extends the west entrance. Both ends join
  // the existing ridge, which crosses 半山云径 and reaches the tower road.
  const westLoop=[[-475,ridgePath(-475)],[-481,1],[-488,-4],[-497,-8],[-508,-10],
    [-516,-7],[-522,0],[-518,6],[-509,11],[-498,12],[-486,10],[-477,7],[-470,3],[-466,ridgePath(-466)]];
  const westTrail=(x,z)=>x< -463&&abs(z)<16?polyDistance(x,z,westLoop):100;
  const midTrail=(x,z)=>polyDistance(x,z,midPath)*1.12;
  const northOuter=(x,z)=>polyDistance(x,z,northOuterPath)*1.12;
  const southOuter=(x,z)=>polyDistance(x,z,southOuterPath)*1.12;
  const oldPaths=(x,z)=>min(.57*road(x,z),abs(z)<33?oldTrail(x,z):100,ridgeDistance(x,z)*1.26,lakeRing(x,z),northTrail(x,z),southSpur(x,z),towerPath(x,z),midTrail(x,z),northOuter(x,z),southOuter(x,z));
  const trail=(x,z)=>min(oldPaths(x,z),westTrail(x,z));
  const stations=[
    {name:'环山路',x:0,z:16,yaw:0,pitch:-.012,day:'沿倒木找仙八色鸫，枝梢上有银喉长尾山雀。',night:'顺着低沉的叫声，在路旁横枝上寻找领角鸮。'},
    {name:'火山瀑',x:-13,z:spur(-13),yaw:-.66,pitch:.14,day:'在玄武岩缝隙和林下落叶间找灰翅鸫。',night:'留心岩坡旁的矮枝，寻找圆头的斑头鸺鹠。'},
    {name:'蜀峰湾',x:11.75,z:11,yaw:.43,pitch:-.09,day:'沿栈道向东看斑嘴鸭和小䴙䴘，再找木桩上的翠鸟。',night:'从木栏望向浅水区，留意夜鹭的白色脸颊。'},
    {name:'湖畔疏林',x:10.5,z:-22,yaw:Math.PI/2,pitch:0,day:'用 70–200 mm 拍枝头的银喉长尾山雀群，拉近拍单只。',night:'山雀已歇息。沿湖往南走，到蜀峰湾找夜鹭。'},
    {name:'北山口',x:-18,z:-50,yaw:0,pitch:-.18,day:'山口向北，找横枝上白脸的远东山雀。',night:'望向山口北侧的树杈，找领角鸮。'},
    {name:'蜀山之巅',x:-38.56,z:1.03,yaw:Math.PI/2,pitch:-.32,day:'东看湖城与盘旋的猛禽，背后小径通往西脊。',night:'俯看湖畔灯火，沿崖边树枝找斑头鸺鹠。'},
    {name:'南坡花谷',x:-18,z:50,yaw:3.09,pitch:-.40,day:'面向南坡，找花谷枝间的银喉长尾山雀。',night:'转向南坡的开阔处，留意低枝上的领角鸮。'},
    {name:'南湖栈桥',x:-20,z:82,yaw:Math.PI,pitch:-.10,day:'走到栈桥前端朝南看游鸭，近岸木桩有翠鸟。',night:'月光下的湖面仍有涟漪，留意岸边夜鹭的剪影。'},
    {name:'西峰云台',x:-146,z:ridgePath(-146),yaw:Math.PI/2,pitch:-.06,day:'沿西脊林道走到观景台，回望主峰与山下的湖城。',night:'西峰高出林梢，可沿栈台看山脊月光。'},
    {name:'北岭松风',x:-50,z:-96,yaw:0,pitch:-.02,day:'穿过北岭松林听风，寻找枝头的远东山雀。',night:'北岭的松梢间偶有斑头鸺鹠的回应。'},
    {name:'蜀峰亭',x:pavilion.x,z:pavilion.z,yaw:Math.PI,pitch:-.14,day:'半山亭里歇脚，听松风穿过林梢；沿半山云径可绕到主峰背后。',night:'亭檐下听风，留意松枝间的斑头鸺鹠。'},
    {name:'大蜀山电视塔',x:-50,z:-6.5,yaw:-1.37,pitch:.55,day:'仰望电视塔的钢架与天线，沿螺旋梯可登顶看湖城。',night:'塔顶的红色航标灯和城市的灯火一起亮起。'},
    {name:'西岭远眺',x:-380,z:ridgePath(-380),yaw:Math.PI/2,pitch:.08,day:'沿新修的山脊走到西岭尽头，看主峰、林海与远处的湖城。',night:'西岭的灯影以外很安静，可等夜行的鸺鹠。'},
    {name:'半山云径',x:-106,z:-22,yaw:1.56,pitch:.12,day:'向南接西脊、蜀峰亭，沿宽路向东北绕行到塔下。',night:'夜色里沿半山小路听松涛，枝头偶有斑头鸺鹠回应。'},
    {name:'北麓杉谷',x:-150,z:-175,yaw:2.37,pitch:-.06,day:'穿过北麓杉谷，白头鹎和灰喜鹊在杉枝间来回。',night:'杉谷入夜很安静，留意低枝上的领角鸮。'},
    {name:'南麓花坡',x:-170,z:180,yaw:.78,pitch:-.13,day:'南坡花丛开到脚下，花间有蝴蝶，也有成群的山雀。',night:'月光照着花坡，领角鸮在坡边树影里低鸣。'},
    {name:'西岭茶亭',x:-230,z:2.38,yaw:Math.PI/2,pitch:.12,day:'半山茶亭歇脚，回望主峰与层叠林海。',night:'茶亭灯火之外是黑黝黝的山脊，等一声鸺鹠。'},
    {name:'杉岭古道',x:-300,z:-2.76,yaw:Math.PI/2,pitch:-.10,day:'沿杉岭古道走上山脊，看两侧林海一直铺到湖边。',night:'夜色中的古道通向山脊，林间传来领角鸮的回应。'},
    {name:'林海尽头',x:-455,z:1.67,yaw:Math.PI/2,pitch:.22,day:'向西走林荫环道，向东沿西脊林道到半山云径，再上主峰看电视塔。',night:'林海尽头只剩风声，偶尔有夜行的鸺鹠掠过。'},
    {name:'西谷驿站',x:-200,z:95,yaw:-.01,pitch:.05,day:'西谷驿站歇脚，看山谷两侧的树冠和飞过的山雀。',night:'山谷入夜后万籁俱寂，仔细听，有领角鸮在远处。'}
  ];
  const zone=(x,z)=>x<-80?8:z<-64?9:z>64?7:z<-36?4:z>36?6:x<-35?5:x>8?(z<-12?3:2):x<-9&&z<1?1:0;
  let anchors;
  function spots(id){
    if(id===18)return anchors.low;
    if(id===20||id===22)return anchors.rock;
    if(id===0||id===1||id===29)return anchors.bank;
    if(id===28||id===11)return anchors.hill;
    return anchors.tree;
  }
  const resources=['mountsky','bough','shushan-detail','leaves-small','moss-small'];
  // Each individual has its own foot anchors, plus a refuge on another
  // shrub. A photo samples the same trip as the preview, including the wings.
  function dayFlock(seats){
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const members=seats.map(({home,refuge,size,face,id=19,stop=3,west=false,pond},i)=>({
      id,stop,west,pond,key:pond?'pond-'+i:stop===3?'lake-'+i:'loop-'+i,home,refuge,size,face,at:home,phase:i*2.39,landed:0,
      look:1.7+i*.47,span:1.1,stretch:-.055,away:false,depart:null
    }));
    // Waterfowl follow independent closed circuits. At landing the clock
    // restarts at the home contact, with no discontinuity in the photo pose.
    function glide(a,t){
      const [x,z,rx,rz,rate,offset]=a.pond;
      // Short feeding pauses between strokes give a photographer time to
      // track the eye. The phase is continuous, including through each turn.
      const phase=(t-a.landed)*rate+(a.landed?0:offset);
      const u=phase-.105*sin(8*phase);
      return [x+rx*cos(u),-.24,z+rz*sin(u)];
    }
    let last=-1;
    function depart(a,t,practice){
      const to=a.away?a.home:a.refuge;
      // A bird may have hopped to the other side of its twig. Start the
      // trip at its current feet, not the original landing coordinate.
      const p=sample(a,t);
      a.at=[p.x,p.y,p.z];
      a.trip={from:a.at,to,start:t,type:'flight',duration:practice?5.45:2.6+.35*sin(a.phase),
        rate:6.25+.47*sin(a.phase),height:practice?.78:1.09+.26*cos(a.phase),
        bend:.09*cos(a.phase),glide:true,departFace:p.flip?-1:1};
      a.face=Math.sign(to[2]-a.at[2]||to[0]-a.at[0])||1;
      a.depart=null;
    }
    function launch(key,t,emit){
      const a=members.find(b=>b.key===key);
      if(!a||a.trip)return false;
      depart(a,t,true);
      emit?.('wings',a.id,...a.at);
      return true;
    }
    function step(t,cam,screened,notify){
      if(t===last)return;
      if(t<last)for(const a of members){
        a.at=a.home;a.trip=a.depart=null;a.away=false;a.landed=0;
      }
      last=t;
      const startled=new Set();
      for(const a of members){
        if(a.trip){
          if(t<a.trip.start+a.trip.duration)continue;
          a.at=a.trip.to;a.trip=null;a.away=a.at===a.refuge;a.landed=t;
        }
        if(t>a.look+a.span){
          a.look=t+2.8+1.2*sin(t+a.phase);
          a.span=.95+.32*cos(t+a.phase);
          a.stretch=.085*sin(1.9*t+a.phase);
        }
        if(a.pond&&!a.away)a.at=glide(a,t);
        const alarm=Wildlife.alarm(a.id,...a.at,cam,screened);
        if(alarm===1)notify?.(1,a.id);
        if(!a.away&&alarm===2)startled.add(a.stop);
        if(a.away&&(alarm===2||t-a.landed>8+3*sin(a.phase))&&Wildlife.alarm(a.id,...a.home,cam,screened)!==2){
          a.depart=t;
          if(alarm===2)notify?.(2,a.id);
        }
      }
      members.forEach((a,i)=>{
        if(a.trip)return;
        // One alarm, several waves. Avoid flying straight back at the player.
        if(startled.has(a.stop)&&!a.away&&a.depart==null&&Wildlife.alarm(a.id,...a.refuge,cam,screened)!==2)
          a.depart=t+.05+.24*(i%4)+.08*(1+cos(a.phase));
        if(a.depart!=null&&t>=a.depart){
          if(!a.away)notify?.(2,a.id);
          depart(a,t,false);
        }
      });
    }
    function sample(a,t,viewer){
      const p=Wildlife.sample(a.id,t,a);
      if(a.pond&&!a.trip&&!a.away){
        const point=glide(a,t),next=glide(a,t+.04);
        p.x=point[0];p.z=point[2];p.mode='swim';
        p.dx=next[0]-p.x;p.dz=next[2]-p.z;
        const yaw=viewer?.yaw||0;
        p.flip=(p.dx*cos(yaw)+p.dz*sin(yaw)>0)!==(Wildlife.facing(a.id)>0);
        return p;
      }
      if(!a.trip&&a.key.startsWith('lake-')){
        const aspect=sin(a.phase-2.39),lean=cos(a.phase)*aspect;
        p.tilt=.26*lean;
        p.poseX*=1-.17*aspect**2;
        if(reduce&&!p.shared)return p;
        const nod=max(0,min(1,(t-a.look)/a.span));
        p.tilt-=.25*sin(Math.PI*nod)**2*abs(aspect);
        // Short hops between two contacts on the same landing. Only turn
        // while airborne, with a separate clock for every bird.
        const span=8.3+2*cos(a.phase),phase=(t-a.landed)/span+(a.landed?0:a.phase);
        const hop=max(0,1-(1-phase%1)*span/.32);
        const side=Math.floor(phase)%2?1-hop:hop;
        p.z+=.094*side*a.face;
        p.y+=.092*4*hop*(1-hop);
        if(side>.5)p.flip=!p.flip;
      }
      return p;
    }
    return {step,launch,members,sample};
  }
  function create(scene,images,night,season=1){
    if(compact!==(westBound()===-64)){
      compact=!compact;alignment(compact);surface=relief();
    }
    const spring=season===0,summer=season===1,autumn=season===2,winter=season===3;
    const obstacles=[],occluders=[],owned=[],mobile=matchMedia('(pointer:coarse)').matches;
    let seed=428171;
    const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    function texture(key){
      const tex=new T.Texture(typeof key==='string'?images[key]:key);tex.colorSpace=T.SRGBColorSpace;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=mobile?2:4;tex.needsUpdate=true;owned.push(tex);return tex;
    }
    // Keep the four photographic materials in one small transfer. Isolate each
    // quadrant before making mipmaps, so distant stone never bleeds into bark.
    const atlas=images['shushan-detail'];
    function swatch(x,y){
      const sheet=document.createElement('canvas'),n=atlas.width/2;
      sheet.width=sheet.height=n-6;
      sheet.getContext('2d').drawImage(atlas,x*n+3,y*n+3,n-6,n-6,0,0,n-6,n-6);
      const map=texture(sheet);
      map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
      return map;
    }
    const bark=swatch(0,0),basalt=swatch(1,0),litter=swatch(0,1),soil=swatch(1,1);
    const sky=texture('mountsky'),moss=texture('moss-small');
    sky.wrapS=sky.wrapT=T.ClampToEdgeWrapping;
    const sun=new T.DirectionalLight(night?0xbad8ff:[0xffeed6,0xffe6a8,0xffc276,0xfff3e6][season],night?1.22:winter?2.25:3.6);
    sun.position.set(-56,32,-28);sun.target.position.set(-90,0,0);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1024:2048);
    Object.assign(sun.shadow.camera,{left:-115,right:115,top:115,bottom:-115,near:1,far:260});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.028;
    scene.add(sun,sun.target,new T.HemisphereLight(night?0x92b0e4:0xe2efff,night?0x384862:0x9d956d,night?1.16:winter?1.9:1.72));
    scene.fog=new T.FogExp2(night?0x213b58:[0xa0b9b3,0x90aba7,0xd3ae88,0xb6cfe4][season],night?.018:winter?.016:.011);
    const groundHaze=scene.fog.density;
    const uniforms={season:{value:season},sky:{value:sky},time:{value:0},night:{value:night},strength:{value:1}};
    const common=`
      varying vec3 ray;
      uniform int season;
      uniform sampler2D sky;
      uniform bool night;
      uniform float time;
      // The sunset and cool ends of this landscape do not tile. Overlap
      // just the southern sector, with continuous coordinates across +/-pi
      // so the texture filter never treats a pixel as a whole panorama.
      vec3 panorama(vec2 uv){
        float s=fract(uv.x+.5)-.5;
        // A narrower blend near the tree line keeps the buildings sharp.
        float width=mix(.026,.075,smoothstep(.02,.15,abs(uv.y-.36)));
        float edge=abs(s);
        float tail=max(width-edge,0.);
        float inset=.25*tail*tail/width;
        // Keep both lookups continuous at north too. Sampling inside a
        // varying branch can leave one-pixel mip lines at either boundary.
        float opposite=edge*smoothstep(.1,.48,edge);
        float west=1.-max(-s,opposite)-inset;
        float east=max(s,opposite)+inset;
        vec3 dusk=texture2D(sky,vec2(west,uv.y)).rgb;
        vec3 haze=texture2D(sky,vec2(east,uv.y)).rgb;
        return mix(dusk,haze,smoothstep(-width,width,s));
      }
      vec3 sampleSky(vec3 d,vec2 wave){
        float a=atan(d.x,-d.z);
        vec2 uv=vec2(.5+.159154943*a,.36+.79*asin(clamp(d.y,-1.,1.)))+wave;
        uv.y+=.17*smoothstep(5.,25.,cameraPosition.y);
        vec3 c=panorama(vec2(uv.x,clamp(uv.y,.03,.998)));
        float elevation=smoothstep(5.,25.,cameraPosition.y);
        float valley=(1.-smoothstep(-.13,.0,d.y))*elevation;
        c=mix(c,mix(vec3(.45,.54,.65),vec3(.96,.63,.4),.5+.5*sin(a*1.3)),valley*.86);
        c=mix(c,vec3(.125,.34,.57),smoothstep(.78,1.19,uv.y));
        if(season>=2){
          float y=dot(c,vec3(.28,.58,.14));
          // Apply the same palette to the far foliage and its reflection.
          float woods=(1.-smoothstep(.48,.62,uv.y))*smoothstep(-.036,.025,c.g-c.b);
          vec3 ochre=vec3(1.88,.77,.21)*y;
          vec3 frost=vec3(.79,.89,1.)*pow(y,.62);
          c=mix(c,season==2?ochre:frost,woods*.91);
        }
        if(!night){
          // The far side of the bay recedes into blue air, including its
          // reflection. Keep the pink sky where it meets the treetops.
          float fog=1.-smoothstep(.38,.64,uv.y);
          c=mix(c,season==2?vec3(.47,.37,.27):vec3(.31,.41,.47),.19*fog);
        }
        if(night){
          float h=max(0.,d.y);
          c=vec3(.035,.092,.202)*dot(c,vec3(.24,.6,.16))*(1.-smoothstep(.11,.8,h)*.8);
          vec3 axis=normalize(vec3(.44,.31,-1.));
          float m=distance(d,axis);
          // A moon path on the water, broken up by capillary waves.
          if(d.y<0.){
            vec2 q=vec2(d.x-axis.x+wave.y*2.,d.y+axis.y);
            c+=vec3(.17,.25,.34)*exp(-abs(q.x)*63.-abs(q.y)*9.);
          }
          c+=vec3(.18,.29,.41)*exp(-m*14.)+vec3(1.,.96,.8)*(1.-smoothstep(.029,.031,m));
          vec2 p=floor(vec2(a,h)*360.);
          float s=fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);
          c+=smoothstep(.996,1.,s)*smoothstep(.14,.5,h)*.55;
        }
        return c;
      }`;
    const box=new T.BoxGeometry(4,4,4);
    function shell(shader,order){
      // On phones, let opaque surfaces reject the panorama before its
      // trigonometry and texture lookups. The transparent sun stays on top.
      const behind=mobile&&order<0;
      const vertexShader='varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);'+
        (behind?'gl_Position.z=gl_Position.w;':'')+'}';
      const mesh=new T.Mesh(box,new T.ShaderMaterial({side:T.BackSide,uniforms,vertexShader,
        transparent:order>0,depthWrite:false,depthTest:behind,fragmentShader:common+shader}));
      mesh.renderOrder=behind?99:order;mesh.frustumCulled=false;scene.add(mesh);
    }
    shell(`void main(){gl_FragColor=vec4(sampleSky(normalize(ray),vec2(0.)),1.);
       #include <colorspace_fragment>
    }`,-99);
    if(!night)shell(`
      uniform float strength;
      void main(){
        vec3 d=normalize(ray);
        vec3 axis=normalize(vec3(.45,.411,-1.));
        vec2 p=vec2(dot(d,vec3(.912,0.,.41)),d.y-axis.y);
        float r=distance(d,axis);
        if(r>.81)discard;
        float a=atan(p.y,p.x);
        float bands=pow(.5+.5*sin(a*17.+sin(a*9.)*1.7),4.)+.36*pow(.5+.5*sin(a*56.),5.);
        float glare=.38*exp(-r*5.5)+.46*exp(-r*24.)+.65*exp(-r*66.);
        float shaft=bands*.116*(1.-smoothstep(.0,.77,r))*(1.-smoothstep(-.24,.08,p.y));
        gl_FragColor=vec4(1.,.78,.36,min(.91,strength*(glare+shaft)));
        #include <colorspace_fragment>
      }`,10);
    // Keep forest and fern culling at 165 m. Only the bay and its backdrop
    // share this depth curve. Subdivide the large surfaces so interpolation
    // follows the curve and a distant roof cannot sink behind the water.
    const bayDepth=`
      float d=gl_Position.w;
      if(d>120.){
        float depth=120.+45.*(d-120.)/(d-120.+45.);
        gl_Position.z=(-projectionMatrix[2].z+projectionMatrix[3].z/depth)*d;
      }`;
    const water=new T.Mesh(new T.PlaneGeometry(128,560,12,56),new T.ShaderMaterial({
      uniforms,vertexShader:`varying vec3 ray;void main(){vec4 p=modelMatrix*vec4(position,1.);ray=p.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*p;
        ${bayDepth}
      }`,
      fragmentShader:common+`
        uniform sampler2D cityMap;
        void main(){
          vec2 p=ray.xz+cameraPosition.xz;
          float a=sin(8.*p.x+sin(p.y*5.+time)+time*.82);
          float b=sin(p.x*16.2+sin(p.y*2.54+time*.79+a*.8));
          float c=sin(p.x*23.+b*1.31+p.y*.34+time*1.56);
          vec3 d=normalize(ray);
          vec2 wave=vec2(.001*b,.004*(a+b+c))*(1.-smoothstep(8.,39.,length(ray)));
          vec3 skyColor=sampleSky(d,wave);
          vec3 color=skyColor;
          color=mix(color,night?vec3(.01,.046,.068):vec3(.065,.21,.17),smoothstep(.05,.54,-d.y)*.71);
          if(cameraPosition.y>8.&&d.x>.05&&p.x<120.){
            // Trace the reflected ray to the same skyline as the direct
            // view. Break up the reflected windows with capillary waves.
            float s=(120.-p.x)/d.x;
            vec2 uv=vec2(.5+(p.y+s*d.z)/440.,(.06-s*d.y)/160.);
            uv+=wave*vec2(2.,1.25);
            vec4 towers=texture2D(cityMap,uv);
            color=mix(color,towers.rgb,step(0.,uv.x)*step(uv.x,1.)*towers.a*
              smoothstep(8.,20.,cameraPosition.y)*(night?.77:.59));
          }
          color+=smoothstep(1.98,2.87,a+b+c)*(night?.026:.068)*vec3(1.,.9,.67);
          // Fade into the surrounding panorama beyond both ends of the bay.
          float distant=max(smoothstep(136.,276.,abs(p.y)),smoothstep(116.,135.,p.x));
          gl_FragColor=vec4(mix(color,skyColor,distant),1.);
          #include <colorspace_fragment>
        }`}));
    water.name='Shufeng Bay';
    water.rotation.x=-Math.PI/2;water.position.set(72,-.24,0);scene.add(water);
    // The closed south lake shares the water shader, so its ripples and sky
    // reflection stay in step with the older bay. The surrounding ground is
    // above the waterline, leaving only the carved basin visible.
    const lakeWater=new T.Mesh(new T.PlaneGeometry(74,52),water.material);
    lakeWater.rotation.x=-Math.PI/2;lakeWater.position.set(lake.x,-.24,lake.z);scene.add(lakeWater);

    // A distant, layered skyline on the far bank. Its scale and horizon
    // are fixed in world space. Draw it once, without downloading a city
    // model or submitting a draw call for each facade and window.
    function skyline(){
      const sheet=document.createElement('canvas');
      sheet.width=mobile?3072:4096;sheet.height=sheet.width/4;
      const c=sheet.getContext('2d');
      c.scale(sheet.width/2460,sheet.height/615);
      let state=78256;
      const noise=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      function hills(y,color,phase,w){
        c.fillStyle=color;c.beginPath();c.moveTo(0,615);
        for(let x=0;x<=2460;x+=2){
          const h=cos(x*.013+phase)+sin(.041*x-phase)*.22+cos(x*.096+phase)*.11+noise()*.18;
          c.lineTo(x,y+w*h);
        }
        c.lineTo(2460,615);c.fill();
      }
      hills(457,night?'#203655':'#bbaea2',1.3,26);
      hills(476,night?'#1c324a':'#a5a4a0',4.3,29);
      hills(513,night?'#1a2b41':'#88989c',.45,18);
      // Distant suburbs, two office clusters, then the lower courtyard
      // blocks along the water. Depth is baked into the same reflection map.
      const paint=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
      function face(color,...pts){
        c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1]);
        for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
        c.closePath();c.fill();
      }
      const zones=[[310,112,1],[784,96,.73],[1110,140,.58],[1418,102,1.2],[1738,78,.72],[2094,155,1]];
      const density=x=>zones.reduce((n,[at,width,k])=>n+k*Math.exp(-(((x-at)/width)**2)),0);
      function building(x,base,w,h,layer,type=0){
        const top=base-h,side=w*.28,d=side*.5;
        const glass=type>0,step=layer===0?2:layer===1?3:4;
        const bright=night?['#283d58','#1a3249','#23354a']:['#b8b4a6','#a9aeaa','#cfc5b1'];
        const shade=night?['#1a2e49','#11243f','#101e2d']:['#7b8582','#65777c','#766c60'];
        const facade=c.createLinearGradient(0,top,0,base);
        facade.addColorStop(0,glass?(night?'#315174':'#8faab2'):bright[layer]);
        facade.addColorStop(.48,glass?(night?'#152941':'#5e7f8c'):bright[layer]);
        facade.addColorStop(1,shade[layer]);
        paint(facade,x,top,w-side,h);
        face(shade[layer],x+w-side,top,x+w,top-d,x+w,base-d,x+w-side,base);
        face(night?'#405069':'#e9d8c8',x,top,x+side,top-d,x+w,top-d,x+w-side,top);
        const front=w-side,light=noise();
        if(glass){
          for(let u=0;u<front;u+=3.2)paint(u<front*.38?'#ffead842':'#16334842',x+u,top,.92,h);
          paint(night?'#6995b9':'#ffebd0',x,top,1.3,h);
        }
        for(let y=top+step;y<base-1;y+=step){
          if(!night){
            paint(glass?'#25466440':'#45576f73',x+1,y,front-1.3,glass?.85:1.48);
            if(!glass&&layer>0)for(let u=3;u<front-1;u+=4)paint('#ffe3cb74',x+u,y,1,1.5);
          }else{
            const row=noise();
            for(let u=1;u<front-1;u+=step)if(noise()<.08+row*.49)
              paint(noise()<.68?light>.32?'#ffd78f':'#d6ecfc':'#7398c2',x+u,y,step*.6,step*.46);
            if(row>.84)paint('#ffe1a345',x+w-side,y-1,side,1);
          }
        }
        if(type===2){
          // Set-back crowns with lit parapets and a maintenance mast.
          paint(shade[1],x+3,top-13,w-6,12);
          paint(night?'#ffd683':'#efd8ba',x+3,top-13,w-6,2);
          paint(shade[1],x+w*.52,top-32,1.15,20);
          if(night)paint('#ff6942',x+w*.52-.6,top-33,2.3,2.2);
        }else if(type===3){
          face(night?'#304868':'#849faf',x,top,x+front,top-23,x+w,top-d,x+front,top+2);
          paint(night?'#a1deff':'#ffe6cd',x+front-1,top-23,1.5,h+23);
        }else if(noise()>.36){
          paint(shade[layer],x+side,top-4,w*.42,3.6);
        }
      }
      for(let layer=0;layer<2;layer++){
        for(let x=0;x<2450;){
          const w=layer?(noise()>.7?24+noise()*22:12+noise()*18):6+noise()*10;
          const h=(layer?14:8)+noise()*(layer?24:15)+density(x)*(6+noise()*24);
          building(x,layer?563:531,w,h,layer,layer&&noise()>.82?1:0);
          x+=w*(.62+noise()*.94);
        }
        c.globalCompositeOperation='source-atop';
        paint(night?'#27446544':layer?'#e3c8b32a':'#f3dbbf5e',0,390,2460,185);
        c.globalCompositeOperation='source-over';
      }
      for(const [x,w,h,k] of [[287,34,90,2],[748,32,84,3],[1035,28,73,1],
        [1084,29,89,2],[1118,25,78,1],[1320,31,83,1],[1376,40,118,3],
        [1434,31,96,2],[1482,24,74,1],[1733,27,78,3],[2092,37,100,2]])
        building(x,561,w,h,1,k);
      hills(534,night?'#112d39':'#637c76',2.5,7);
      for(let x=0;x<2450;){
        const count=2+Math.floor(noise()*4),w=16+noise()*14,h=22+noise()**2*76;
        for(let j=0;j<count;j++){
          building(x,576+sin(x*.043)*6,w,h+(j%2)*4,2);
          x+=w+4+noise()*8;
        }
        x+=12+noise()*62;
      }
      hills(568,night?'#132934':'#566f60',5.9,7);
      // The curved shoreline road tracks the park belt. Vary tree tops,
      // streetlamps, lanes and reflected headlights independently.
      for(let x=0;x<2460;x+=2){
        const y=582+5*sin(x*.016)+2*cos(x*.031);
        paint(night?'#142236':'#9a968b',x,y,2.2,10);
        paint(night?'#b68952':'#dccdb4',x,y+5,2,.9);
        if(night&&noise()<.28)paint(noise()<.5?'#ffb74d':'#f4eacf',x,y+noise()*7,2.6,1.5);
      }
      // Broken clusters and small highlights in the distant tree line.
      const canopy=night?['#0c2130','#102635','#132d39']:
        autumn?['#705c46','#8d7856','#a68a58']:winter?['#697570','#7f8783','#abb0ad']:
          ['#485f53','#586e5b','#6f835f'];
      for(let x=0;x<2460;x+=3+noise()*7){
        const y=581+5*sin(x*.016)+2*cos(x*.031),r=2+noise()**2*8+3*(1+sin(x*.093));
        const base=y-r*(.4+noise()*.6);
        c.fillStyle=canopy[Math.floor(noise()*2)];
        c.beginPath();c.arc(x,base,r,0,Math.PI*2);c.fill();
        for(let i=0;i<5;i++){
          c.fillStyle=canopy[Math.floor(noise()*3)];
          c.beginPath();c.arc(x+(noise()-.5)*r*2,base-r*noise(),1+noise()*.41*r,0,Math.PI*2);c.fill();
        }
      }
      hills(594,night?'#0b1e2a':'#3b584c',.1,3);
      const haze=c.createLinearGradient(0,360,0,612);
      haze.addColorStop(0,night?'#19375818':'#fff6de1e');
      haze.addColorStop(.65,night?'#25466717':'#e9ddc72a');
      haze.addColorStop(1,night?'#25466437':'#839b963c');
      c.globalCompositeOperation='source-atop';c.fillStyle=haze;c.fillRect(0,360,2460,255);
      c.globalCompositeOperation='source-over';
      // Feather the distant ridges into the atmospheric gradient.
      const veil=c.createLinearGradient(0,206,0,345);
      veil.addColorStop(0,'rgba(255,255,255,0)');veil.addColorStop(1,'white');
      c.globalCompositeOperation='destination-in';c.fillStyle=veil;c.fillRect(0,0,2460,615);
      c.globalCompositeOperation='source-over';
      if(night)for(let i=0;i<285;i++){
        c.fillStyle=i%4?'#ffc778':'#81d4ed';c.fillRect(noise()*2460,591+noise()*9,2.7,1.5);
      }
      // Blend the north/south ends into the panorama instead of leaving a
      // visible vertical cut through the last buildings in an oblique view.
      const ends=c.createLinearGradient(0,0,2460,0);
      ends.addColorStop(0,'transparent');ends.addColorStop(.14,'white');
      ends.addColorStop(.86,'white');ends.addColorStop(1,'transparent');
      c.globalCompositeOperation='destination-in';c.fillStyle=ends;c.fillRect(0,0,2460,615);
      const map=texture(sheet);map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
      // Meet the waterfront at y=0. The old 30 m gap below the tree belt
      // showed through as a straight band of sky when looking down from above.
      const mesh=new T.Mesh(new T.PlaneGeometry(440,160,40,12),
        new T.MeshBasicMaterial({map,fog:false,transparent:true,depthWrite:false}));
      mesh.name='Shufeng Bay skyline';
      mesh.rotation.y=-Math.PI/2;mesh.position.set(120,80,0);
      mesh.renderOrder=-1;scene.add(mesh);
      return mesh;
    }
    const city=skyline();
    // Nearer districts need parallax as the player moves along the ridge.
    // One instanced draw shares a facade strip across the waterfront.
    function waterfront(){
      const sheet=document.createElement('canvas');
      sheet.width=256;sheet.height=512;
      const c=sheet.getContext('2d');
      let state=35747;
      const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      c.fillStyle=night?'#233449':'#ddddcf';c.fillRect(0,0,256,512);
      for(let i=0;i<16;i++){
        const y=6+i*31;
        c.fillStyle=night?'#16273a':'#b0b6b1';c.fillRect(0,y,256,4);
        for(let j=0;j<8;j++){
          const x=8+j*30;
          c.fillStyle=night?(rand()<.76?'#152339':rand()<.62?'#ffd387':'#c6e1f7'):(rand()<.22?'#e9ded0':'#688188');
          c.fillRect(x,y+6,j%3===1?23:18,16);
        }
      }
      const map=texture(sheet);
      map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
      const solid=new T.BoxGeometry(),uv=solid.attributes.uv;
      const shading=[];
      for(let i=0;i<uv.count;i++){
        const face=Math.floor(i/4);
        if(face===2||face===3)uv.setXY(i,.002,.002);
        const tone=face===2?1.10:(face===1?.79:.48)*(.74+.26*solid.attributes.position.getY(i));
        shading.push(tone,tone,tone);
      }
      solid.setAttribute('color',new T.Float32BufferAttribute(shading,3));
      const matrix=new T.Matrix4(),buildings=[];
      // Paint streets and contact shadows onto a small shared ground map.
      // Coordinates cover x=30..158 and z=-180..180 on the opposite bank.
      const roads=document.createElement('canvas');
      roads.width=256;roads.height=768;
      const grid=roads.getContext('2d');
      grid.fillStyle='white';grid.fillRect(0,0,roads.width,roads.height);
      grid.scale(2,roads.height/360);grid.translate(-30,180);
      grid.fillStyle=night?'#70899a':'#96978c';
      for(const x of [83,100,116])grid.fillRect(x,-162,2.3,324);
      for(let z=-160;z<=160;z+=32)grid.fillRect(65,z,53,1.4);
      const block=(x,y,z,w,h,d,color)=>{
        matrix.makeScale(w,h,d).setPosition(x,y+h/2,z);
        buildings.push([matrix.clone(),color]);
      };
      for(let z=-154;z<156;z+=8){
        for(const lane of [77,93,109]){
          if(rand()<.21)continue;
          const length=3.8+rand()*2.5,w=3.8+rand()*5.2,x=lane+rand()*4-2;
          const hh=3.8+rand()*6+(rand()<.15?6:0);
          const tint=night?0xffe6c1:[0xd7c6ab,0xb0c1c0,0xcac9bd,0xa4b3ac][Math.floor(rand()*4)];
          block(x,0,z,w,hh,length,tint);
          if(rand()<.76)block(x,hh-.3,z,w*.42,.8+rand()*.95,length*.56,night?0xd9c7af:0x9eaaa6);
          // Light on the roof, cool shade towards the lake.
          grid.fillStyle='#0b231d82';
          grid.fillRect(x-w/2-hh*.42,z-length/2+hh*.12,w+hh*.42,length+hh*.19);
          if(night){
            grid.fillStyle='#ffd892';grid.fillRect(lane+5,z,.91,.68);
          }
        }
      }
      const material=new T.MeshBasicMaterial({map,vertexColors:true,fog:false,transparent:true});
      const blockMesh=new T.InstancedMesh(solid,material,buildings.length);
      buildings.forEach(([pose,col],i)=>{blockMesh.setMatrixAt(i,pose);blockMesh.setColorAt(i,new T.Color(col))});
      blockMesh.name='Shufeng Bay waterfront';
      const shore=new T.Group();shore.add(blockMesh);
      // A tree belt and the far bank hide the foundations, not the water.
      const green=night?0x112933:[0x627d64,0x476852,0x846047,0x637175][season];
      const coast=z=>48+4*sin(.078*z)+1.7*cos(.142*z)+6*sin(.029*z);
      // A curved beach, wooded park and promenade lead into the blocks.
      // The strips share vertices, including the fade at the two headlands.
      const lanes=[0,.8,1.1,5,8,8.2,8.4,10,10.2,10.4,14,24,42,65,88];
      const park=new T.PlaneGeometry(1,1,lanes.length-1,112),shade=[];
      const turf=new T.Color(green),stone=new T.Color(night?0x415469:0xb9ab91);
      const avenue=texture(roads);avenue.wrapS=avenue.wrapT=T.ClampToEdgeWrapping;
      for(let j=0;j<=112;j++){
        const z=4.5*j-252,x=coast(z);
        for(let i=0;i<lanes.length;i++){
          const lane=lanes[i],road=i>=5&&i<=8;
          const color=(i<=1||road?stone:turf).clone().multiplyScalar(
            road?(i===6||i===7?.52:1):.91+.26*rand());
          shade.push(color.r,color.g,color.b,1-blend((abs(z)-152)/96));
          const at=j*lanes.length+i;
          park.attributes.position.setXYZ(at,x+lane,i===0?-.25:i<=2?.24:.5,z);
          park.attributes.uv.setXY(at,(x+lane-30)/128,.5-z/360);
        }
      }
      park.setAttribute('color',new T.Float32BufferAttribute(shade,4));
      const land=new T.Mesh(park,new T.MeshBasicMaterial({map:avenue,vertexColors:true,fog:false,transparent:true}));
      land.name='Shufeng Bay park';shore.add(land);
      const trees=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
        new T.MeshBasicMaterial({color:green,transparent:true,fog:false}),640);
      for(let i=0;i<trees.count;i++){
        const z=(rand()-.5)*320,r=.46+rand()*1.38;
        matrix.makeScale(r,r*(.66+rand()),r).setPosition(coast(z)+2+rand()*5,.8,z);
        trees.setMatrixAt(i,matrix);trees.setColorAt(i,new T.Color().setScalar(.64+rand()*.83));
      }
      shore.add(trees);
      const rows=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
        new T.MeshBasicMaterial({color:green,transparent:true,fog:false}),420);
      for(let i=0;i<rows.count;i++){
        const z=(rand()-.5)*312,r=1.05+rand()*1.77;
        const x=i%3===0?68+rand()*42:coast(z)+12+rand()*12;
        matrix.makeScale(r,r*(.78+rand()),r).setPosition(x,.76+rand()*.58,z);
        rows.setMatrixAt(i,matrix);rows.setColorAt(i,new T.Color().setScalar(.6+rand()*.8));
      }
      shore.add(rows);scene.add(shore);
      return shore;
    }
    const district=waterfront();
    for(const part of [city,...district.children]){
      part.frustumCulled=false;
      part.material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n'+bayDepth);
        // The scene fog stops with the forest at 165 m. Give the skyline a
        // gentler distance falloff based on the original camera-space depth.
        shader.uniforms.bayHaze={value:new T.Color(night?0x344865:0xa0aeac)};
        shader.fragmentShader='uniform vec3 bayHaze;\n'+shader.fragmentShader.replace(
          '#include <opaque_fragment>',`
            outgoingLight=mix(outgoingLight,bayHaze,.18*smoothstep(52.,210.,1./gl_FragCoord.w));
            #include <opaque_fragment>
          `);
      };
    }

    uniforms.cityMap={value:city.material.map};
    // A soft bank of mist follows the valley bottom below the lookout.
    const mist=new T.Mesh(new T.PlaneGeometry(138,22),new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,
      vertexShader:'varying vec2 mistUV; void main(){mistUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 mistUV; uniform float time; uniform bool night;
        void main(){
          float x=mistUV.x*23.+.047*time;
          float rise=.058*sin(1.42*x)+.066*sin(2.8*x)+.019*sin(x*9.);
          float y=mistUV.y-.48-rise;
          float haze=exp(-55.*y*y)*(.19+.072*sin(x+sin(4.*x))+.035*cos(7.*x));
          float fade=smoothstep(10.,23.,cameraPosition.y)*smoothstep(0.,.18,min(mistUV.x,1.-mistUV.x));
          gl_FragColor=vec4(night?vec3(.11,.19,.28):vec3(.87,.85,.73),fade*haze);
          #include <colorspace_fragment>
        }`
    }));
    mist.rotation.y=-Math.PI/2;mist.position.set(-5,12,0);scene.add(mist);

    // Sample the rolling slope and path in metres. The shoreline shares the
    // collision function, so the ground dips below water only outside the path.
    // Increase the sample spacing off the original trail to cover a larger
    // forest without doubling the mesh. Match the shore and route bends.
    // Non-uniform grid: keep the original 0.67 m cells over the old core so
    // every old measurement and insect anchor stays exact; the new outer
    // slopes use 1.5 m cells to hold the triangle count down.
    const xs=[],zs=[];
    // Preserve all previous vertices. Refine only the shaded west trail
    // and lookout, where the original 4 m cells swallowed the path colour.
    for(let x=westEdge;x<-211;x+=4){
      xs.push(x);
      if(x<=-448)xs.push(x+1,x+2,x+3);
    }
    for(let x=-211;x<-88;x+=1.5)xs.push(x);
    for(let i=0;i<=162;i++)xs.push(-88+108*i/162);
    for(let x=21.5;x<=25;x+=1.5)xs.push(x);
    for(let z=-300;z<-143;z+=4)zs.push(z);
    for(let z=-143;z<-84;z+=1.5)zs.push(z);
    for(let i=0;i<=252;i++)zs.push(-84+168*i/252);
    for(let i=1;i<=66;i++)zs.push(84+66*i/66);
    for(let z=152;z<=300;z+=2)zs.push(z);
    const gw=xs.length-1,gh=zs.length-1,gn=xs.length*zs.length;
    const positions=new Float32Array(gn*3),colors=new Float32Array(gn*3);
    // Project paving onto the actual terrain, including the bends. A separate
    // plane would float above the camber or flicker through the coarse cells.
    const paving=new Float32Array(gn*3);
    const gridIndex=new Uint32Array(gw*gh*6);
    for(let iz=0;iz<=gh;iz++)for(let ix=0;ix<=gw;ix++){
      const x=xs[ix],z=zs[iz],k=(iz*(gw+1)+ix)*3;
      positions[k]=x;positions[k+1]=landFloor(x,z);positions[k+2]=z;
      const margin=section(x,z,paving,k)?.d??100;
      colors[k]=min(1,trail(x,z)/2.8,(margin-1.17)/2.8);colors[k+1]=min(1,max(0,bank(z)-x)/2);
      // Smooth low-frequency variation: per-vertex white noise made the
      // coarse outer grid read as triangular patches.
      colors[k+2]=.5+.22*sin(x*.31+z*.47)+.15*sin(x*.83-z*.37)+.1*cos(z*.91+x*.43);
    }
    for(let iz=0,ii=0;iz<gh;iz++)for(let ix=0;ix<gw;ix++){
      const a=iz*(gw+1)+ix,b=a+gw+1,c=b+1,d=a+1;
      gridIndex[ii++]=a;gridIndex[ii++]=b;gridIndex[ii++]=d;
      gridIndex[ii++]=b;gridIndex[ii++]=c;gridIndex[ii++]=d;
    }
    const g=new T.BufferGeometry();
    g.parameters={width:25-westEdge,height:600,widthSegments:gw,heightSegments:gh};
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('trailUV',new T.BufferAttribute(paving,3));
    g.setIndex(new T.BufferAttribute(gridIndex,1));
    // Preserve the original trees and perches independent of grid resolution.
    seed=2351202774;
    g.computeVertexNormals();
    const pos=g.attributes.position;
    const mat=new T.MeshLambertMaterial({map:soil,vertexColors:true});
    mat.onBeforeCompile=s=>{
      s.uniforms.moss={value:moss};s.uniforms.duff={value:litter};s.uniforms.season=uniforms.season;
      s.vertexShader='attribute vec3 trailUV;varying vec3 way;varying vec2 coord;attribute float shade;varying float contact;varying float steep;varying float worldY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nway=trailUV;coord=position.xz;contact=shade;steep=1.-smoothstep(.70,1.,normal.y);worldY=position.y;');
      s.fragmentShader='varying vec3 way;varying vec2 coord;varying float contact;varying float steep;varying float worldY;uniform sampler2D moss,duff;uniform int season;\n'+s.fragmentShader.replace('#include <color_fragment>','').replace('#include <map_fragment>',`
        vec2 p=coord;
        vec2 uv=p*.46+.034*vec2(sin(p.y*1.6),cos(p.x*1.7));
        vec3 soil=texture2D(map,uv).rgb;
        vec3 leaf=texture2D(duff,mat2(.81,-.59,.59,.81)*uv).rgb;
        vec3 mossy=texture2D(moss,p.yx*.24).rgb;
        float grain=vColor.b*.23+.085*sin(p.x*4.4+p.y*2.7)+.075*cos(p.y*5.);
        float green=smoothstep(.13,.29,mossy.g*1.4-.47*mossy.r+grain*.46);
        float shore=smoothstep(.04,.71,vColor.g);
        float edge=smoothstep(.42,.71,vColor.r+grain*.72+leaf.r*.35)*shore;
        float shaftLight=.5+.2*sin(p.x*.95+p.y*1.2)+.24*sin(p.y*.68+sin(p.x*1.03)*4.);
        float sun=smoothstep(.34,.81,shaftLight+.14*grain+.55*(mossy.g-.17));
        vec3 earth=soil*vec3(.64,.74,.80)*(.58+.45*shore);
        vec3 floorColor=mix(earth,mix(leaf*vec3(.82,.99,.82),mossy*vec3(.48,.9,.42),green*.88),edge);
        // A flat xz texture stretches into vertical streaks on a cut bank.
        // Steep faces get a height-mixed moss/earth sample and read as a
        // soft cut slope instead of a striped wall.
        vec3 cutMoss=texture2D(moss,p.yx*.21+vec2(worldY*.12,worldY*.29)).rgb;
        vec3 cut=soil*vec3(.55,.67,.55)*(.46+.42*cutMoss.g)+cutMoss*vec3(.25,.32,.2);
        float sm=smoothstep(.22,.68,steep);
        floorColor=mix(floorColor,cut,sm*edge);
        // Compacted grey aggregate and a narrow, warm gravel verge.
        vec3 gravel=soil*vec3(.76,.87,.98)+vec3(.033,.032,.029);
        floorColor=mix(gravel,floorColor,smoothstep(.12,.24,vColor.r+.09*grain));
        // Running bond on the two climbs, bordered by narrow granite kerbs.
        // Filter joints at distance to avoid shimmer in a moving viewfinder.
        vec2 slab=way.xy+vec2(.011*grain,.014*mossy.g);
        float verge=abs(slab.y);
        float footprint=max(fwidth(slab.x),fwidth(slab.y));
        if(way.z>.99 && verge<1.76 && worldY>1.4 && worldY<55.99){
          float row=floor(slab.x/.53);
          float border=smoothstep(1.45,1.48,verge);
          vec2 tile=mix(vec2(slab.x/.53,slab.y/.97+.5*mod(row,2.)+.5),
            vec2(slab.x/.84,(verge-1.46)/.25),border);
          vec2 joint=(.5-abs(fract(tile)-.5))*mix(vec2(.53,.97),vec2(.84,.25),border);
          float seam=min(joint.x,joint.y);
          float grout=(1.-smoothstep(.006,.022+.5*footprint,seam))*(1.-smoothstep(.02,.13,footprint));
          float variation=fract(dot(floor(tile),vec2(.382,.728)));
          vec3 stone=vec3(.149,.137,.109)*(.78+.36*variation)+soil*vec3(.34,.43,.54)+.064*mossy.g;
          stone*=1.-.64*grout+.19*border;
          float blendIn=smoothstep(1.4,2.3,worldY)*(1.-smoothstep(55.6,55.99,worldY));
          floorColor=mix(floorColor,stone,blendIn*(1.-smoothstep(1.69,1.76,verge)));
        }
        float light=(.61+sun*.66)*contact;
        light=mix(light,(.72+.13*mossy.g)*contact,sm);
        if(season==2){
          vec3 fallen=leaf*vec3(1.34,.87,.31)+vec3(.031,.009,.001);
          floorColor=mix(floorColor,fallen,edge*.89);
        }
        if(season==3){
          vec3 snow=vec3(.61,.74,.88)*(.74+.18*vColor.b+.31*mossy.g+.17*leaf.r);
          float snowLine=vColor.r+.16*vColor.b+.12*sin(1.3*p.y+.4*p.x)+.22*leaf.r+.1*grain;
          float amount=smoothstep(.244,.75,snowLine);
          floorColor=mix(floorColor*vec3(.92,.96,1.14),snow,amount);
          light=(.78+.23*shaftLight)*(.66+.34*contact);
        }
        diffuseColor.rgb*=floorColor*light;
      `);
    };
    const ambient=new Float32Array(pos.count).fill(1);
    g.setAttribute('shade',new T.BufferAttribute(ambient,1));
    function ground(geometry){
      const mesh=new T.Mesh(geometry,mat);
      mesh.receiveShadow=true;scene.add(mesh);
    }
    if(!mobile)ground(g);
    else{
      // Partition indices only. Normals and all five vertex attributes are
      // shared across patches to keep the slopes and contact shade seamless.
      const w=gw,h=gh;
      const side=winter?56:72,point=new V();
      for(let z=0;z<h;z+=side)for(let x=0;x<w;x+=side){
        const right=min(w,x+side),bottom=min(h,z+side);
        const cell=new T.BufferGeometry(),bounds=new T.Box3();
        for(const key in g.attributes)cell.setAttribute(key,g.attributes[key]);
        const indices=new Uint32Array((right-x)*(bottom-z)*6);
        for(let row=z;row<=bottom;row++){
          for(let col=x;col<=right;col++)bounds.expandByPoint(point.fromBufferAttribute(pos,row*(w+1)+col));
          if(row===bottom)break;
          const start=(row*w+x)*6,length=(right-x)*6;
          indices.set(g.index.array.subarray(start,start+length),(row-z)*length);
        }
        cell.setIndex(new T.BufferAttribute(indices,1));
        cell.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
        ground(cell);
      }
    }
    const ridge=Ridge.build(scene,images,night,obstacles,occluders,{basalt,bark,season});
    const tree=[],hill=[];
    anchors={...ridge,tree,hill};
    const trunks=[],crowns=[],blooms=[],ferns=[],reeds=[],flowers=[];
    // Decorative growth has its own stream, separate from bird anchors.
    let detailSeed=55321;
    const detail=()=>((detailSeed=(Math.imul(1664525,detailSeed)+1013904223)>>>0)/4294967296);
    const twigs=[],leaves=[];
    const dummy=new T.Object3D(),up=new V(0,1,0);
    function add(list,x,y,z,w,h,d,pitch,yaw,roll,tone=1){
      if(!list||((list===reeds||list===flowers)&&summitDeck(x,z,.34)))return;
      dummy.position.set(x,y,z);dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.scale.set(w,h,d);
      dummy.updateMatrix();list.push([dummy.matrix.clone(),tone]);
    }
    // Match the two triangles in each rendered terrain cell. On steep
    // slopes the analytic height at a trunk can differ from the drawn soil.
    const lower=(list,value)=>{let lo=0,hi=list.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(list[mid]<=value)lo=mid;else hi=mid}return lo};
    const soilY=(x,z)=>{
      const i=lower(xs,x),j=lower(zs,z),u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
      const a=j*(gw+1)+i,b=a+gw+1;
      return pos.getY(b)*v+pos.getY(a+1)*u+(u+v<=1?pos.getY(a)*(1-u-v):
        (pos.getY(b+1)-pos.getY(b)-pos.getY(a+1))*(u+v-1));
    };
    // The cylinder is open at the bottom. Measure the lowest soil around
    // its whole rim, including the downhill vertices on sparse 4 m cells.
    // Only extend the buried end, keeping the visible branches in place.
    function plantStem(base,r){
      const {x,z}=base;
      let low=base.y;
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        low=min(low,soilY(x+1.1*r*cos(a),z+1.1*r*sin(a))-.08);
      }
      base.y=low;
      if(x< -80||abs(z)>64)shadeBase(x,z,r+.25);
    }
    function rootFlare(x,z,r){
      if(x< -119||x> -86||z< -38||z> -5)return;
      const y=soilY(x,z),stem=new V(x,y+2.15*r,z);
      // Sink the downhill side below the mesh. Taper exposed lateral roots
      // into the slope without shifting the trunk, crown or perch anchors.
      let low=y;
      for(let k=0;k<6;k++){
        const a=x+z+k*Math.PI/3,dx=cos(a)*r,dz=sin(a)*r;
        const reach=2.9+.55*sin(k*7+x);
        const contact=(d,h)=>new V(x+dx*d,soilY(x+dx*d,z+dz*d)+h*r,z+dz*d);
        const knee=contact(1.24,.26),tip=contact(reach,-.26);
        low=min(low,knee.y-r*.45);
        branch(stem,knee,.41*r,.68);
        branch(knee,tip,.28*r,.61);
      }
      branch(new V(x,low-r,z),stem,1.4*r,.78);
      shadeBase(x,z,r+.23);
    }
    function branch(a,b,r,tone=.65+rnd()*.48,target=trunks){
      dummy.position.copy(a).lerp(b,.5);
      dummy.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
      dummy.scale.set(r,a.distanceTo(b)+.01,r);dummy.updateMatrix();target.push([dummy.matrix.clone(),tone]);
    }
    function bush(x,y,z,r,n,flowering=false,bare=false){
      for(let k=0;k<n;k++){
        const a=rnd()*6.283;
        add(bare?null:flowering?blooms:crowns,x+r*.16*cos(a),y-.18*r,z+r*.16*sin(a),r*(.91+rnd()*.55),r*(.62+.44*rnd()),1,-.33-rnd()*.93,a,rnd()*.7-.35,.51+rnd()*.76);
      }
    }
    // The horizontal tangent at each landing keeps both feet on the same
    // continuous surface. A tapered ring mesh avoids a seam exactly at the
    // feet when the rest of the tree is made from instanced cylinders.
    const limbs={p:[],uv:[],ix:[]};
    function perchLimb(pivot,knot,seat,tip){
      const axis=seat.clone().sub(knot);axis.y=0;axis.normalize();
      const heel=seat.clone().addScaledVector(axis,-.19);heel.y-=.004;
      const toe=seat.clone().addScaledVector(axis,.18);toe.y+=.003;
      limb([pivot,knot,heel,seat,toe,tip],[.113,.073,.043,.039,.036,.014]);
    }
    function limb(nodes,sizes,random=rnd,sides=12){
      const path=new T.CatmullRomCurve3(nodes).getPoints((nodes.length-1)*4);
      // Consume the same three seed values as the former three cylinders.
      const phase=random()*6.28,roll=random()*6.28;let drift=random();
      for(let i=0;i<path.length;i++){
        const p=path[i],prev=path[max(0,i-1)],next=path[min(path.length-1,i+1)];
        const forward=next.clone().sub(prev).normalize();
        const side=new V().crossVectors(up,forward).normalize();
        const crown=new V().crossVectors(forward,side);
        const n=min(sizes.length-2,i>>2),r=sizes[n]+(sizes[n+1]-sizes[n])*(i/4-n);
        drift+=p.distanceTo(prev)*2.25;
        for(let j=0;j<=sides;j++){
          const a=Math.PI*2*j/sides;
          const radius=r*(1+.029*sin(phase+5*a+.16*i)+.018*cos(roll+3*a-.11*i));
          const v=p.clone().addScaledVector(side,radius*cos(a)).addScaledVector(crown,radius*sin(a));
          const k=limbs.p.length/3;
          limbs.p.push(v.x,v.y,v.z);limbs.uv.push(j/sides,drift);
          if(i&&j)limbs.ix.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1);
        }
      }
    }
    // Two small sprays leave a clear landing area either side of the feet.
    // Slim, folded blades pick up sky light even in a close side view.
    function spray(start,axis,direction){
      const off=new V(axis.z,0,-axis.x);
      const side=detail()<.5?-1:1;
      let fork=start;
      for(let n=0;n<4;n++){
        const next=fork.clone().addScaledVector(axis,.061+.055*detail()).addScaledVector(off,side*(.035+detail()*.06));
        next.y+=direction*(.034+detail()*.058);
        branch(fork,next,.012-.002*n,.86,twigs);
        const wing=side*(n%2?1:-1);
        const tip=next.clone().addScaledVector(off,.095*wing).addScaledVector(axis,.035);
        tip.y+=.04*direction;
        branch(next,tip,.004,.78,twigs);
        if(!winter)for(let i=0;i<4;i++){
          const p=i===1?next:tip,size=.085+detail()*.105;
          add(leaves,p.x,p.y,p.z,size*(.32+.2*detail()),size,size,
            -.26-detail()*1.65,2.39*i+n,.25-detail()*.5,.65+.93*detail());
        }
        fork=next;
      }
    }
    function grow(x,z,h,r,seat){
      // A dip in the canopy opens a long, descending sightline to the bay.
      if(!seat&&x>-32&&x<10)h*=.65+.35*blend((abs(z)-3)/15);
      // Keep the east-facing view from the upper gallery open without
      // removing trees or moving any of the fixed bird perches.
      if(!seat&&x>-56&&x<-30)h*=.35+.65*blend((abs(z-tower.z)-4)/10);
      // A glade frames the tower from the north pass and the upper bend.
      if(!seat&&x< -13&&x> -76&&z< -17&&z> -55){
        const d=min(trailSegment(x,z,-18,-50,-62,-9),trailSegment(x,z,-59,-46,-62,-9));
        h*=.27+.73*blend((d-2.3)/4);
      }
      const y=floor(x,z),base=new V(x,y-.22,z);
      const mid=new V(x+(rnd()-.5)*.48,y+h*.45,z+(rnd()-.5)*.5);
      const top=new V(mid.x+rnd()-.5,y+h*.87,mid.z+rnd()-.5);
      const deep=hypot(x,z)>38;
      const deciduous=sin(x*1.67+z*3.9)>.08||!!seat;
      const flowering=spring&&deciduous&&(abs(x)>4&&x<0||cos(x*1.5+z)>.15);
      const bole=base.clone().lerp(mid,.49);
      plantStem(base,r);
      branch(base,mid,r);branch(mid,top,r*.63);rootFlare(x,z,r);
      obstacles.push({x,z,r:r*1.14,bark:seat?[bole.x,bole.y,bole.z,r*.81]:null});
      for(let j=0;j<(deep?3:6);j++){
        const a=j*2.39+x+z,s=h*(.13+.16*rnd()),p=mid.clone().lerp(top,rnd()*.88);
        const q=p.clone().add(new V(cos(a)*s,h*(.1+.2*rnd()),sin(a)*s));
        const joint=p.clone().lerp(q,.57);joint.y-=.25;
        branch(p,joint,r*.46);branch(joint,q,r*.27);
        // Sample every crown before suppressing winter leaves. This keeps
        // tree placement and the route clearances the same in every season.
        bush(q.x,q.y,q.z,h*(.31+.14*rnd()),deep?2:3,flowering,winter&&deciduous);
        if(winter&&deciduous){
          // Fine winter branching is geometry, extending the exposed limbs.
          const tip=q.clone().add(new V(.5*cos(a),h*.078,.56*sin(a)));
          branch(q,tip,.026,.8);
          branch(q,tip.clone().add(new V(.45,.09,.36)),.019,.8);
          branch(joint,q.clone().add(new V(-.68,.22,.54)),.02,.8);
        }
      }
      if(!winter||!deciduous)bush(top.x,top.y,top.z,h*.46,4,flowering);
      if(seat){
        const [px,pz,height,slope]=seat;
        const end=new V(px,floor(px,pz)+height-.039,pz);
        const pivot=base.clone().lerp(mid,.42);pivot.y=end.y-.47;
        const knot=pivot.clone().lerp(end,.4);knot.y+=.17;
        const tip=end.clone().add(end.clone().sub(knot).multiplyScalar(.5));tip.y+=.18;
        perchLimb(pivot,knot,end,tip);
        const axis=tip.clone().sub(end).normalize();
        spray(tip,axis,1);
        spray(knot.clone().lerp(end,.15),axis.clone().negate(),-1);
        // Keep the seed progression, replacing the tiny flat crown at each tip.
        bush(tip.x,tip.y+.06,tip.z,.55,2,false,true);
        (slope?hill:tree).push([px,end.y+.039,pz]);
      }
    }
    // Strong silhouettes on either side of the first sightline. Branch ends
    // are permanent anchors, independent of device-dependent foliage density.
    for(const [x,z,px,pz,h,m] of [
      [5.5,5.6,2.5,5.95,2.39],[-5.9,3,-3.25,3.3,2.02],
      [-5.4,12.4,-3.81,11.6,2.78],[5.7,17.2,3.9,16.4,2.66],
      [-4.9,-4,-2.32,-3.7,1.92],[4.4,-9,2.1,-8.2,2.62],
      [-7,23,-4.4,22,3.3],[6.65,-20,4.22,-19.2,2.53],
      [-8.5,-14,-6.3,-13,2.68],[5.2,27.2,3.97,26.3,1.8],
      [-11,7,-9.25,7.51,2.31],[-15,21,-13.3,19.46,2.8],
      [-14.84,-16.6,-16.7,-16,1.9,1],[-25,-13,-22.9,-12.6,2.5,1],
      [-11.9,-5.1,-10.5,-3.7,1.71,1],[-15.2,-24,-17.38,-23,2.5,1],
      [-26,-25,-24.3,-24.6,2.2,1],[-28,-4,-25.4,-5,2.5,1],
      [-8.4,-22.4,-10.9,-21.4,2.54,1]
    ])grow(x,z,8+rnd()*4,.22+.21*rnd(),[px,pz,h,m]);
    // Leave shoulders and the view from each pull-off open.
    function turnout(x,z){
      return (x>-25&&x<-11&&abs(z)>46&&abs(z)<61)||(x>-58&&x<-26&&abs(z)<11||ridgeDistance(x,z)<2.4||hypot(x+62,z+9)<8.5||summitDeck(x,z,.45));
    }
    const noPlant=(x,z)=>summitDeck(x,z,.2)||hypot(x+62,z+9)<8.5;
    for(let j=0;j<435;j++){
      const x=rnd()*56-44,z=rnd()*88-44;
      if(oldTrail(x,z)<2.38||road(x,z)<2.31||turnout(x,z)||x>9||abs(x-1)<4.8&&z<18||abs(x)<7&&abs(z-10)<7||
        abs(x+20)<5&&abs(z+19)<10||obstacles.some(o=>hypot(o.x-x,o.z-z)<2.6+o.r))continue;
      grow(x,z,6.6+rnd()*8.2,.14+.29*rnd());
    }
    // Hide the far terrain edge behind a broken line of forest, including
    // the opposite banks. Keep the summit tower visible over the low crowns.
    for(let j=0;j<105;j++){
      const x=-73+rnd()*87,z=j%2?68+rnd()*14:-68-rnd()*14;
      if(x>bank(z)-1||road(x,z)<5.9)continue;
      const k=4.6+rnd()*6;
      bush(x,floor(x,z)-.36,z,k,4);
    }
    for(let j=0;j<55;j++){
      const z=-76+rnd()*152;
      const x=-82-rnd()*5;
      if(road(x,z)>5.8)bush(x,floor(x,z)-.24,z,5+rnd()*6,3);
    }
    // A separate outer woodland. Sparse taller stands frame the high pass,
    // while the sunny south meadow is open enough for a long approach.
    for(let j=0;j<370;j++){
      const x=rnd()*78-66,z=rnd()*134-67;
      if(x>-42&&abs(z)<43||x>10||road(x,z)<3.46||turnout(x,z)||midTrail(x,z)<1.5)continue;
      if(z>42&&x>-34&&z<60||obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<15))continue;
      grow(x,z,6.6+rnd()*7.7,.19+rnd()*.24);
    }
    for(let j=0;j<1400;j++){
      const x=rnd()*79-65,z=rnd()*132-66;
      if((x>-38&&abs(z)<37)||road(x,z)<2.56||turnout(x,z))continue;
      if(z>41&&x>-36&&z<61){
        if(!winter&&j%2)bush(x,floor(x,z)-.12,z,1.4+rnd()*1.5,3,spring);
      }else if(j%4===1)bush(x,floor(x,z)-.22,z,1.3+rnd()*2.8,2);
      else if(j%4===0)add(ferns,x,floor(x,z)-.05,z,1.36,1.36,1.36,0,rnd()*6.28,0);
    }
    for(let j=0;j<(mobile?900:1530);j++){
      const x=rnd()*52-38,z=rnd()*78-39;
      if(x>10||trail(x,z)<1.51||noPlant(x,z)||abs(x-3)<1.4&&abs(z-10)<1.6||
          abs(x+2.6)<2.28&&abs(z-8)<1.8||abs(x+20)<4&&abs(z+19)<9)continue;
      const size=.64+rnd()**2*1.5;
      if(size>1.65&&abs(x)>5)bush(x,floor(x,z),z,size,3);
      else add(ferns,x,floor(x,z)-.02,z,size,size,size,0,rnd()*6.28,0,.61+rnd()*.65);
    }
    for(let j=0;j<(mobile?182:320);j++){
      const z=-36+rnd()*72,x=path(z)+(j%2?-1:1)*(1.8+rnd()*2.8);
      if(trail(x,z)<1.49||noPlant(x,z)||abs(z-8)<1.1&&x<0||abs(z-10)<.9&&x>0)continue;
      const sz=1.09+rnd()*1.35;
      add(ferns,x,floor(x,z)-.02,z,sz,sz,sz,0,rnd()*6.28,0,.8+rnd()*.45);
    }
    // Narrow riparian bands follow the bends of the bay. Keep a break
    // around the pier so reeds never cover a bird on the rail.
    for(let j=0;j<130;j++){
      const z=rnd()*78-39;
      if(z>-7&&z<16)continue;
      const x=bank(z)-.9-rnd()*1.48;
      if(rnd()<.22)bush(x,floor(x,z),z,1+rnd(),3);
      else add(ferns,x,floor(x,z),z,2,2,2,0,rnd()*6.28,0,.8);
    }
    for(let j=0;j<(mobile?5600:13900);j++){
      const z=rnd()*80-40,shore=j%3===0;
      const x=shore?bank(z)+rnd()*.85-.59:rnd()*46-36;
      if(!shore&&(trail(x,z)<1.24+rnd()*.53||noPlant(x,z)))continue;
      const h=shore?.22+(.53+.38*cos(z*1.45))*rnd():.06+.26*rnd();
      add(reeds,x,floor(x,z)+h*.37,z,.008+rnd()*.013,h,.012,rnd()*.86-.43,rnd()*6.,rnd()-.5,.64+rnd()*.72);
      if(!shore&&rnd()<.052)add(flowers,x,floor(x,z)+h*.84,z,.018,.013,.018,0,rnd()*6,0);
    }
    // Low blades and clusters of wildflowers fill in the road margins.
    // The sparse edge tufts are sufficient even on coarse-pointer devices.
    for(let j=0;j<(mobile?2400:5700);j++){
      const x=rnd()*80-65,z=rnd()*130-65;
      if(ridgeDistance(x,z)<1.65||(abs(z)<38&&x>-35)||road(x,z)<2.47||x>bank(z)-.2||noPlant(x,z))continue;
      const h=.13+.28*rnd(),y=floor(x,z);
      add(reeds,x,y+h*.36,z,.023,h,.018,.23,rnd()*6.,rnd()-.5,.69+.53*rnd());
      if(z>42&&x>-36&&j%3===0){
        for(let i=0;i<4;i++)
          add(flowers,x+.14*cos(i*2),y+h*.74+.06*sin(i*5),z+.16*sin(i*2),.045,.028,.045,0,rnd()*6,0,.78+.41*rnd());
      }
    }
    // Broken, layered shrubs beyond the path. Each card is anchored at the
    // woody base of the cutout. Keep the waterfall, rail and perches clear.
    const protectedSeats=[...tree,...hill,...ridge.low,...ridge.bank,...ridge.rock];
    const lines=stations.flatMap(p=>protectedSeats.map(([x,,z])=>{
      const dx=x-p.x,dz=z-p.z;
      return {p,dx,dz,l:dx*dx+dz*dz};
    }).filter(line=>line.l<16*16));
    function clearSight(x,z,r){
      for(const {p,dx,dz,l} of lines){
        const a=x-p.x,b=z-p.z,t=max(0,min(1,(a*dx+b*dz)/l));
        if((a-t*dx)**2+(b-t*dz)**2<r*r)return false;
      }
      return true;
    }
    for(let i=0;i<(mobile?225:366);i++){
      const x=detail()*48-38,z=detail()*82-41;
      if(trail(x,z)<3||noPlant(x,z)||abs(x-1)<6&&z>-25&&z<18||abs(x+20)<5&&abs(z+19)<11)continue;
      if(protectedSeats.some(([a,,b])=>(a-x)**2+(b-z)**2<6.25))continue;
      const size=(.85+detail()**2*3.3)*(winter?.66:1);
      if(!clearSight(x,z,size*.92+.55))continue;
      for(let j=0;j<2;j++)
        add(crowns,x,floor(x,z)-.2*size,z,size*1.26,size,1,-.13-detail()*.21,detail()*3+j*1.5,detail()*.42-.21,.64+.55*detail());
    }
    // Use a mixture of fern rosettes and young woody plants. This also
    // avoids drawing 784 triangles per tiny fern in the background.
    const fronds=[];
    for(const item of ferns){
      const p=item[0].elements;
      if(detail()<(mobile?.52:.65)||!clearSight(p[12],p[14],1.12))fronds.push(item);
      else if(!winter)add(crowns,p[12],p[13]-.11,p[14],p[5]*.68,p[5]*.59,1,-.36,detail()*6.28,.2-detail()*.4,.7+detail()*.57);
    }
    function batch(data,geometry,material,cast=false){
      const mesh=new T.InstancedMesh(geometry,material,data.length);
      data.forEach(([m,f],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(f,f,f))});
      mesh.castShadow=cast;mesh.receiveShadow=true;scene.add(mesh);return mesh;
    }
    // Keep a shared mesh and texture per plant species, but let the
    // renderer and the AF ray reject entire cells beyond the current view.
    function tiles(list,span,geometry,material,cast=false){
      const cells=new Map();
      for(const item of list){
        const p=item[0].elements,key=100*Math.floor(p[12]/span)+Math.floor(p[14]/span);
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(item);
      }
      return Array.from(cells.values(),data=>batch(data,geometry,material,cast));
    }

    // Bake the soft contact from trees, the log, rocks and rail into the
    // terrain once. Evaluate only the tiny grid neighbourhood of each base.
    function shadeBase(x,z,r){
      const span=.39+r*2;
      // The grid is non-uniform (0.67 m core, 1–4 m outer). Search by real
      // metres so every cell the contact covers gets the same soft shade,
      // instead of leaving single dark vertices and triangle-shaped stripes.
      const ax0=max(0,lower(xs,x-span)),ax1=min(gw,lower(xs,x+span)+1);
      const az0=max(0,lower(zs,z-span)),az1=min(gh,lower(zs,z+span)+1);
      for(let b=az0;b<=az1;b++)for(let a=ax0;a<=ax1;a++){
        const u=b*(gw+1)+a,dx=pos.getX(u)-x,dz=pos.getZ(u)-z;
        ambient[u]=min(ambient[u],.38+.62*min(1,(dx*dx+dz*dz)/(span*span)));
      }
    }
    for(const {x,z,r} of obstacles)shadeBase(x,z,r);
    const cylinder=new T.CylinderGeometry(.62,1,1,8,1,true);
    cylinder.attributes.uv.array.forEach((v,i,a)=>{if(i%2)a[i]*=2.75});
    const wood=new T.MeshLambertMaterial({map:bark,color:0xd1c8b6});
    // A low stand on the lake margin. The points are physical contacts,
    // measured east, south (relative to the stop) and up. Signed scale
    // controls the first facing. Leave gaps through to the water behind.
    const roostSeats=[];
    if(!night){
      const shore=stations[3].z,stems=[];
      for(const list of [fronds,crowns]){
        for(let i=list.length-1;i>=0;i--){
          const m=list[i][0].elements;
          if(m[12]>9&&abs(m[14]-shore)<4)list.splice(i,1);
        }
      }
      function twig(at,direction){
        let start=at;
        if(at.x<16&&at.y<1.5&&abs(at.z-shore)<.46)direction=Math.sign(at.z-shore)||1;
        const length=.28+detail()*.48,angle=.09+detail()*1.18;
        const nodes=[at],radii=[.008];
        for(let k=0;k<3;k++){
          const end=start.clone().add(new V((detail()-.36)*.12,length*(sin(angle)*.31+detail()*.09),direction*length*(cos(angle)*.32+detail()*.08)));
          nodes.push(end);radii.push(.0057-k*.0019);
          const tip=end.clone().add(new V((detail()-.43)*.13,.017+.078*detail(),direction*(.03+.07*detail())));
          branch(end,tip,.0024,.9,stems);
          if(!winter&&detail()<.24){
            const h=.069+.09*detail();
            add(leaves,tip.x,tip.y,tip.z,h*.51,h,h,2.45+detail(),Math.PI/2,(detail()-.4)*1.61,.56+detail());
            add(leaves,end.x,end.y,end.z,h*.37,h*.78,h,2.78,1.14,direction*.87,.82);
          }
          start=end;
        }
        limb(nodes,radii,detail,6);
      }
      function shrub(rootX,rootZ,points,side){
        let stem=new V(rootX,-.08,shore+rootZ);
        const nodes=[stem],radii=[.037];
        for(const [x,z,y,scale] of points){
          const face=Math.sign(scale),r=.009+detail()*.006;
          const seat=new V(x,y-r,shore+z);
          const fork=new V(x+.16+detail()*.19,y-.06-detail()*.22,shore+z-side*(.17+detail()*.29));
          const knee=stem.clone().lerp(fork,.48).add(new V(.07,.02,side*(detail()-.61)*.24));
          nodes.push(knee,fork);radii.push(.032-.008*y,.029-.008*y);
          if(detail()<.63)twig(knee,-side);
          const heel=seat.clone(),toe=seat.clone();
          heel.z+=.047*face-.12*side;toe.z+=.047*face+.115*side;
          heel.y-=.005;toe.y+=.006;
          const end=toe.clone().add(new V((detail()-.45)*.24,.021+detail()*.17,side*(.065+detail()*.19)));
          limb([fork,heel,seat,toe,end],[r*1.31,r*1.08,r,r*.94,.006],detail,8);
          if(detail()<.77)twig(end,side);
          const home=[x,y,shore+z];
          // Additional perches farther along the bank for staggered flights.
          const j=roostSeats.length,sign=j%2?-1:1;
          const rz=shore+sign*(5.3+j*.187),rx=bank(rz)-1.28-.65*cos(j);
          const refuge=[rx,y+.3+.26*sin(j),rz];
          const foot=new V(rx,refuge[1]-.011,rz);
          const off=foot.clone().add(new V(0,0,-.19*sign));
          branch(new V(rx-.34,-.1,rz-sign*.75),off,.032,.74,stems);
          branch(off,foot.clone().add(new V(0,0,.19*sign)),.013,.74,stems);
          roostSeats.push({home,refuge,size:abs(scale),face});
          stem=fork;
        }
        limb(nodes,radii,detail,8);
        twig(stem,side);
      }
      // Shift the whole fork inland, including the actual grips used by the
      // long-tailed tits. Two were just beyond the visible waterline.
      shrub(15.3,-1.6,[[15.66,-.57,.87,.84],[16,-.047,1.556,.91],[16.03,.64,2.06,-.82],[16.17,1.4,2.72,.86]],1);
      shrub(15.95,1.04,[[15.82,.10,.83,-.79],[15.31,-.69,1.29,-.91],[15.26,-1.19,1.91,.81],[15.09,-2.27,2.65,-.92]],-1);
      shrub(14.86,.04,[[14.92,.49,1.12,.91],[14.89,.96,1.59,-.83],[15.12,1.85,2.16,.88]],1);
      shrub(13.34,-2.05,[[13.44,-1.18,1.22,-.85],[13.65,-.90,1.59,.89]],1);
      shrub(14.46,2.72,[[14.29,1.58,.91,-.87],[14.18,1.01,1.23,.85]],-1);
      occluders.push(batch(stems,cylinder,wood));
    }
    // At each new stop there are two independent landing pairs. The perch
    // meshes have a level grip at the feet and a separate branch farther
    // along the edge of the clearing for manual flight practice.
    function stopPerch(stop,distance,side,delta,height){
      // The pavilion opens downhill. Its established perches remain on
      // the uphill side, independent of the initial view through the posts.
      const st=stations[stop],yaw=stop===10?0:st.yaw;
      const dx=Math.round(sin(yaw)),dz=-Math.round(cos(yaw));
      const x=(stop===5?-48:st.x)+distance*dx-side*dz;
      let z=(stop===5?0:st.z)+distance*dz+side*dx;
      if(stop===7){
        // The pier faces open water. Root both ends of each perch on the
        // north bank instead of placing the branch and bird on the lake bed.
        const shore=u=>lake.z-lake.rz*Math.sqrt(1-((u-lake.x)/lake.rx)**2);
        z=min(shore(x),shore(x-dz*delta))-1.35;
      }
      const base=new V(x-dz*delta+dx*.3,0,z+dx*delta+dz*.3);
      // Keep the bird's landing point, moving only trunks that overlap the
      // winding western footpath outside the original summit clearing.
      if(stop===19&&abs(base.x+200)<1)base.x=-198.7;
      if(stop===8||stop===12||stop===16){
        const centre=ridgePath(base.x);
        if(abs(base.z-centre)<1.2)base.z=centre+(base.z<centre?-1.2:1.2);
      }
      base.y=floor(base.x,base.z)-.2;
      const seat=new V(x,floor(x,z)+height-.039,z);
      const stem=new V(base.x,seat.y-.34,base.z);
      const crown=stem.clone().add(new V(dx*.55,4+detail()*2.3,dz*.55));
      plantStem(base,.2);
      branch(base,stem,.20,.76);branch(stem,crown,.155,.87);rootFlare(base.x,base.z,.2);
      obstacles.push({x:base.x,z:base.z,r:.25});
      const knot=stem.clone().lerp(seat,.43);
      const axis=seat.clone().sub(knot).normalize();
      const end=seat.clone().addScaledVector(axis,.51);end.y+=.19;
      perchLimb(stem,knot,seat,end);
      spray(end,axis,1);spray(knot,axis.clone().negate(),-1);
      for(let i=0;i<5;i++){
        const tip=crown.clone().add(new V(2.25*cos(i*2.4),.7+.29*i,2.25*sin(i*2.4)));
        branch(crown,tip,.087,.8);
        if(!winter)bush(tip.x,tip.y,tip.z,3.54,3,spring&&stop===6);
      }
      // Stagger smaller boughs below the crown of the mid-slope pines.
      // Keep the horizontal perch and the rest of the planting stream fixed.
      if(stop===10||stop===13){
        const saved=seed;
        for(let i=0;i<8;i++){
          const a=x+z+i*2.4,r=1.85-.085*i;
          const fork=stem.clone().lerp(crown,.37+.071*i);
          const tip=fork.clone().add(new V(r*cos(a),.32+.18*sin(a),r*sin(a)));
          if(tip.y-floor(tip.x,tip.z)<2.7)continue;
          branch(fork,tip,.069,.75);
          bush(tip.x,tip.y,tip.z,r*1.65,3);
        }
        seed=saved;
      }
      if(stop===5&&distance>9&&distance<11&&!night){
        const p=base.clone().lerp(stem,.78);
        return Object.assign([p.x+.13,p.y,p.z+.18],{trunk:[p.x,p.z]});
      }
      return [x,seat.y+.039,z];
    }
    for(const stop of [4,5,6]){
      const id=night?[27,28,27][stop-4]:[10,23,19][stop-4];
      // The lookout moved to the east railing. Place its songbird on a
      // downhill tree's upper bough, level with the deck and left of the bay.
      const home=stop===5?stopPerch(5,14.4,-1.52,-2.42,peak+.62-floor(-33.6,-1.52)):
        stopPerch(stop,6.5,0,-2.04,stop===4?1.98:1.95);
      const refuge=stopPerch(stop,8.3,3.05,2.1,2.62);
      roostSeats.push({id,stop,home,refuge,size:1,face:1});
      if(!night){
        const home=stopPerch(stop,9.3,stop===5?6:-4.1,stop===5?1.8:-1.82,2.65);
        const refuge=stopPerch(stop,10.5,stop===5?-6:stop===6?.4:-.88,stop===5?-1.85:1.85,3.44);
        roostSeats.push({id:stop===5?11:stop===4?19:10,stop,home,refuge,size:.95,face:-1});
      }
    }
    // 新站的常驻鸟：南湖翠鸟/夜鹭、西峰山雀/斑头鸺鹠、北岭远东山雀/领角鸮。
    // Keep the shared detail stream where the old planting left it.
    const savedDetail=detailSeed,savedSeed=seed;
    for(const stop of [7,8,9]){
      const id=night?[29,28,27][stop-7]:[0,10,11][stop-7];
      const home=stop===7?stopPerch(7,3.4,8.2,-1.82,1.95):stopPerch(stop,5.2,2.2,2.02,1.95);
      const refuge=stop===7?stopPerch(7,5.4,-8.4,-1.9,2.62):stopPerch(stop,7.6,-2.5,-1.9,2.62);
      roostSeats.push({id,stop,home,refuge,size:1,face:1});
      if(!night){
        const home=stop===7?stopPerch(7,7.4,11.5,1.8,2.55):stopPerch(stop,8.4,stop===8?-3.4:3.1,-1.84,2.55);
        const refuge=stop===7?stopPerch(7,9.4,-11.5,-1.9,2.8):stopPerch(stop,10.4,stop===8?4.2:-1.7,1.9,3.0);
        roostSeats.push({id:stop===7?1:stop===8?23:19,stop,home,refuge,size:.95,face:-1});
      }
    }
    // The new mid-slope / outer stops also get a resident pair each, so the
    // spread-out viewpoints are alive instead of empty scenery.
    for(const stop of [10,12,13,14,15,16,17,18,19]){
      const ids=night?[28,27,28,27,28,27,28,27,28]:[10,19,23,10,19,23,10,19,10];
      const id=ids[stop===10?0:stop===12?1:stop-11];
      const home=stopPerch(stop,7.0,stop%2?2.4:-2.2,-1.9,2.05);
      const refuge=stopPerch(stop,9.2,stop%2?-2.8:2.9,2.0,2.55);
      roostSeats.push({id,stop,home,refuge,size:.96,face:1});
      if(!night){
        const second=stopPerch(stop,8.2,stop%2?-3.8:3.7,1.86,2.4);
        const secondRef=stopPerch(stop,10.6,stop%2?3.9:-3.9,-1.8,2.7);
        roostSeats.push({id:stop%2?19:10,stop,home:second,refuge:secondRef,size:.92,face:-1});
      }
    }
    detailSeed=savedDetail;seed=savedSeed;
    // Separate, physical ridge perches for visiting forest birds. Keep
    // them out of the indexed routes used by the synchronized flock.
    anchors.upland=[
      stopPerch(5,-5.8,1.55,2.18,2.65),stopPerch(5,-6.7,-8.9,-1.54,2.12),
      stopPerch(5,-11.7,3.84,1.87,2.34),stopPerch(5,-17.8,5.3,1.94,2.81)
    ];
    if(westBound()<-64)anchors.upland.push(
      stopPerch(5,-19.9,6.1,1.8,1.85),stopPerch(5,-25.2,-1.8,-1.93,2.28));
    // The top of the broadcast tower is a real landing place for visitors.
    anchors.upland.push([tower.x,tower.perch,tower.z]);
    anchors.tree.push([tower.x,tower.perch,tower.z]);
    // Two low forks beyond the summit. Reuse the roost animation so these
    // birds really land on the branch and can retreat when approached.
    if(westBound()<-64){
      const home=stopPerch(5,-15.8,2.1,2.35,1.74);
      const refuge=stopPerch(5,-22.7,-5.6,-1.9,2.63);
      roostSeats.push({id:night?27:10,stop:5,home,refuge,size:1,face:1,west:true});
    }
    // Break up the summit clearing with a continuous, lower woodland layer.
    // Use a separate stream so changing the density never moves a bird perch.
    {
      const saved=seed;seed=18477;
      const clearPath=(x,z,r)=>road(x,z)>2.18+r&&ridgeDistance(x,z)>1.06+r&&midTrail(x,z)>1+r&&
        !summitDeck(x,z,.38+r)&&hypot(x+62,z+9)>8.5+r&&hypot(x+74,z+1.51)>1.34+r;
      const safe=(x,z)=>!obstacles.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+2.15)**2);
      for(let j=0;j<760;j++){
        const x=-50.3-rnd()*34,z=(rnd()-.5)*(j<350?33:145);
        if(!clearPath(x,z,1.03)||!safe(x,z))continue;
        grow(x,z,5.9+rnd()*5.8,.14+rnd()*.16);
      }
      // Camphor and oak saplings, azaleas, short verdant shoots, then
      // tufts of grass and flowers. Leave a sight line below the thermals.
      for(let j=0;j<1400;j++){
        const x=-33-rnd()*51,z=(rnd()-.5)*(j<860?24:97);
        if(!clearPath(x,z,.3))continue;
        const y=floor(x,z),slope=x>-42&&abs(z)<8;
        const scale=.52+rnd()**2*(slope?.72:x<-52?2.05:1.41);
        const azalea=spring&&rnd()<.11;
        if(!winter||j%4===0)bush(x,y-.06,z,scale,3,azalea);
        if(j%7===0&&!winter){
          const size=.52+.5*rnd();
          add(fronds,x,y-.02,z,size,size,size,0,6.28*rnd(),0);
        }
      }
      for(let j=0;j<630;j++){
        const x=-38-rnd()*41,z=(rnd()-.5)*21;
        if(!clearPath(x,z,.08))continue;
        const h=.12+rnd()*.38;
        for(let i=0;i<6;i++){
          const a=i*2.4,px=x+.16*cos(a),pz=z+.16*sin(a),y=floor(px,pz);
          add(reeds,px,y+h*.34,pz,.025,h*(.71+.4*rnd()),.019,.21+.49*rnd(),a,.16,.65+.54*rnd());
          if(i<3&&j%8===0)add(flowers,px,y+h*.82,pz,.036,.023,.037,0,a,0);
        }
      }
      // Pines rise out of the tree pits on the summit plaza.
      {
        const savedPine=seed;seed=91731;
        for(const [px,pz] of summitPits)grow(px,pz,4.8+rnd()*2.3,.14+rnd()*.05);
        seed=savedPine;
      }
      // Extend the outer canopy below the edge of the playable terrain.
      // A single indexed surface closes the gaps looking down the slopes.
      const verts=[],rgb=[],ix=[];
      const tint=night?0x122637:[0x719255,0x527747,0x926137,0x91a19e][season];
      const base=new T.Color(tint);
      const halfWidth=(13-westEdge-1)/2,centre=13-halfWidth;
      let previousEast=false;
      for(let i=0;i<=160;i++){
        const angle=i*Math.PI/80,dx=cos(angle),dz=sin(angle);
        const radius=1/max(abs(dx)/halfWidth,abs(dz)/297);
        // The east edge of this rectangle runs through 蜀峰湾. Omit that
        // whole side, including quads joining it to the two corner spokes.
        const east=dx/halfWidth>=abs(dz)/297;
        for(let j=0;j<7;j++){
          const d=radius-4+j*6;
          const x=centre+dx*d,z=dz*d;
          const edge=floor(centre+dx*radius,dz*radius);
          const ripple=sin(x*.38+cos(z*.21))*.81+.65*cos(z*.49+x*.13);
          // The west loop reaches this rim at eye level. Let the foreground
          // fall away below the shrubs instead of putting a wall across it.
          const y=j===0?floor(x,z)-1.6:edge+3.2*blend((x+524)/17)+ripple-.62*j*j;
          verts.push(x,min(y,edge+4),z);
          const l=.55+.25*rnd()+.085*ripple;
          rgb.push(base.r*l,base.g*l,base.b*l);
          const n=i*7+j;
          if(i&&j&&!east&&!previousEast)ix.push(n-8,n-7,n,n,n-1,n-8);
          if(!east&&(j===1||j===2)&&x<bank(z)-2)
            bush(x,y-1.15,z,3.7+1.9*rnd(),3);
        }
        previousEast=east;
      }
      const forest=new T.BufferGeometry();
      forest.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      forest.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      forest.setIndex(ix);
      const rimUV=[];
      for(let i=0;i<verts.length;i+=3)rimUV.push(verts[i]/8,verts[i+2]/8);
      forest.setAttribute('uv',new T.Float32BufferAttribute(rimUV,2));
      const outer=new T.Mesh(forest,new T.MeshBasicMaterial({map:moss,vertexColors:true,side:T.DoubleSide}));
      outer.name='Shushan outer ridge';scene.add(outer);
      seed=saved;
    }
    const trees=tiles(trunks,18,cylinder,wood,true);
    trunks.length=0;
    const branches=new T.BufferGeometry();
    branches.setAttribute('position',new T.Float32BufferAttribute(limbs.p,3));
    branches.setAttribute('uv',new T.Float32BufferAttribute(limbs.uv,2));
    branches.setIndex(limbs.ix);branches.computeVertexNormals();
    const seats=new T.Mesh(branches,wood);
    seats.castShadow=seats.receiveShadow=true;
    scene.add(seats);occluders.push(...trees,seats);
    batch(twigs,cylinder,wood);
    if(leaves.length){
      const blade=new T.BufferGeometry();
      blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.4,.26,.03,0,.41,.075,.45,.26,.03,-.35,.65,-.04,.31,.65,-.04,0,1,-.13],3));
      const vein=[.35,.62,1.61,.73,.78,.9,1.47];
      blade.setAttribute('color',new T.Float32BufferAttribute(vein.flatMap(f=>[f,f,f*.78]),3));
      blade.setIndex([0,2,1,0,3,2,1,2,4,2,3,5,4,2,6,2,5,6]);
      blade.computeVertexNormals();
      batch(leaves,blade,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,color:autumn?0xd47d21:spring?0xa8bc54:0x799134,emissive:night?0:autumn?0x431800:0x192508}));
    }
    // ── 扩建区：西峰、北岭与南湖的植被 ─────────────────────────────
    // Keep the original seed stream untouched until this point so every old
    // perch, tree and clearing stays at exactly the same place.
    {
      const fresh=(x,z)=>x<-80||z>64||z<-64;
      const atNewStop=(x,z,r=4.8)=>stations.slice(7).some(s=>hypot(x-s.x,z-s.z)<r);
      const freshGround=(x,z,margin)=>fresh(x,z)&&x<bank(z)-margin&&x>-209&&abs(z)<138;
      for(let j=0;j<900;j++){
        const x=-208+rnd()*221,z=-137+rnd()*274;
        if(!freshGround(x,z,1.5)||trail(x,z)<2.6||lakeD(x,z)<1.04||atNewStop(x,z))continue;
        if(obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(1.8+o.r)**2))continue;
        grow(x,z,6.6+rnd()*7.8,.17+rnd()*.26);
      }
      for(let j=0;j<(mobile?240:480);j++){
        const z=-137+rnd()*274,x=j%2?-208+rnd()*5:bank(z)-1-rnd()*4;
        if(abs(z)<65||x>bank(z)-1)continue;
        bush(x,floor(x,z)-.24,z,4.6+rnd()*6,3);
      }
      for(let j=0;j<(mobile?720:1700);j++){
        const x=-208+rnd()*221,z=-137+rnd()*274;
        if(!freshGround(x,z,1.2)||trail(x,z)<2.4||lakeD(x,z)<1.04||atNewStop(x,z))continue;
        if(j%4===1)bush(x,floor(x,z)-.2,z,1.2+rnd()*2.6,2);
        else if(j%4===0){
          const s=1.15+rnd()*1.4;
          add(fronds,x,floor(x,z)-.03,z,s,s,s,0,rnd()*6.28,0,.7+rnd()*.5);
        }
      }
      for(let j=0;j<(mobile?2600:6200);j++){
        const x=-208+rnd()*221,z=-137+rnd()*274;
        if(!freshGround(x,z,.3)||trail(x,z)<.8||lakeD(x,z)<1.015||atNewStop(x,z,2.2))continue;
        const h=.13+.3*rnd(),y=floor(x,z);
        add(reeds,x,y+h*.36,z,.023,h,.018,.23,rnd()*6.,rnd()-.5,.69+.53*rnd());
        if(z>70&&j%2===0){
          for(let i=0;i<3;i++)
            add(flowers,x+.14*cos(i*2.1),y+h*.74+.05*sin(i*5),z+.16*sin(i*2.1),.043,.027,.043,0,rnd()*6,0,.78+.41*rnd());
        }
      }
      // The newest outer ring: keep the same woodland density as the 5× park.
      const outerGround=(x,z,margin)=>(x<-210||abs(z)>140)&&x<bank(z)-margin&&x>-498&&abs(z)<297;
      for(let j=0;j<(mobile?1300:3600);j++){
        const x=-497+rnd()*500,z=-297+rnd()*594;
        if(x>-211&&abs(z)<141)continue;
        if(!outerGround(x,z,1.5)||oldPaths(x,z)<2.6||lakeD(x,z)<1.04||atNewStop(x,z))continue;
        if(obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(1.8+o.r)**2))continue;
        // Keep the old random stream for trees outside the new strip.
        // A displaced trunk stays on the same side of the connector.
        let p=z;
        if(westTrail(x,p)<2.6){
          const s=westTrail(x,p+1)>westTrail(x,p-1)?1:-1;
          for(let i=0;i<12&&trail(x,p)<2.6;i++)p+=s;
        }
        grow(x,p,6.6+rnd()*7.8,.17+rnd()*.26);
      }
      for(let j=0;j<(mobile?1900:5600);j++){
        const x=-497+rnd()*500,z=-297+rnd()*594;
        if(x>-211&&abs(z)<141)continue;
        if(!outerGround(x,z,1.2)||trail(x,z)<2.4||lakeD(x,z)<1.04||atNewStop(x,z))continue;
        if(j%4===1)bush(x,floor(x,z)-.2,z,1.2+rnd()*2.6,2);
        else if(j%4===0){
          const s=1.15+rnd()*1.4;
          add(fronds,x,floor(x,z)-.03,z,s,s,s,0,rnd()*6.28,0,.7+rnd()*.5);
        }
      }
      for(let j=0;j<(mobile?6000:17000);j++){
        const x=-497+rnd()*500,z=-297+rnd()*594;
        if(x>-211&&abs(z)<141)continue;
        if(!outerGround(x,z,.3)||trail(x,z)<.8||lakeD(x,z)<1.015||atNewStop(x,z,2.2))continue;
        const h=.13+.3*rnd(),y=floor(x,z);
        add(reeds,x,y+h*.36,z,.023,h,.018,.23,rnd()*6.,rnd()-.5,.69+.53*rnd());
        if(j%2===0)for(let i=0;i<3;i++)
          add(flowers,x+.14*cos(i*2.1),y+h*.74+.05*sin(i*5),z+.16*sin(i*2.1),.043,.027,.043,0,rnd()*6,0,.78+.41*rnd());
      }
      // 南麓花坡: a dense wildflower drift on the outer south-facing meadow.
      for(let j=0;j<(mobile?260:620);j++){
        const a=rnd()*6.283,r=1.2+rnd()*20,x=-170+cos(a)*r*1.3,z=180+sin(a)*r*.72;
        if(!outerGround(x,z,.5)||trail(x,z)<1.1)continue;
        const h=.18+.42*rnd(),y=floor(x,z);
        for(let i=0;i<5;i++)
          add(flowers,x+.1*cos(i*1.26),y+h*(.72+.2*rnd()),z+.1*sin(i*1.26),.052,.03,.048,0,rnd()*6,0,.8+rnd()*.55);
      }
      // Reeds follow the closed lake's rim and sit below the ring footpath.
      for(let j=0;j<220;j++){
        const a=rnd()*6.283,k=.86+rnd()*.09;
        const x=lake.x+cos(a)*lake.rx*k,z=lake.z+sin(a)*lake.rz*k;
        if(trail(x,z)<.6)continue;
        const h=.24+.6*rnd();
        add(reeds,x,floor(x,z)+h*.34,z,.008+rnd()*.012,h,.012,rnd()*.8-.4,rnd()*6.,rnd()-.5,.68+rnd()*.7);
      }
      // Add the outer strip on a separate seed. Trees along both banks
      // of the footpath provide shade without growing into the corridor.
      const prior=seed;seed=160807;
      for(let i=0;i<420;i++){
        const x=westEdge+3+rnd()*(i<190?29:64),z=(rnd()-.5)*(i<190?590:43);
        if(trail(x,z)<2.75||obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(3.4+o.r)**2))continue;
        grow(x,z,6.2+4.6*rnd(),.16+.13*rnd());
        shadeBase(x,z,.28);
        if(!winter)bush(x,floor(x,z)-.15,z,1.15+1.1*rnd(),3);
      }
      // A layered understory softens the visible terrain rim on the west
      // loop. Reuse existing crown tiles and keep the path itself open.
      for(let i=0;i<108;i++){
        const x=westEdge+1.2+rnd()*8,z=rnd()*88-44;
        if(trail(x,z)<2.4)continue;
        bush(x,soilY(x,z)-.45,z,2.1+3.2*rnd(),3);
      }
      seed=prior;
      // Keep the 南湖栈桥 view open down to the water.
      for(const list of [crowns,fronds,blooms,reeds,flowers]){
        for(let i=list.length-1;i>=0;i--){
          const e=list[i][0].elements;
          if(e[12]>-30&&e[12]<-10&&e[14]>74&&e[14]<96)list.splice(i,1);
        }
      }
    }
    // The expansion above also calls grow(). Submit its trunks alongside
    // the new crowns so their collisions and autofocus silhouettes coincide.
    occluders.push(...tiles(trunks,32,cylinder,wood,true));
    const leafy=new T.PlaneGeometry(1,1).translate(0,.5,0);
    const leafyMat=new T.MeshLambertMaterial({map:texture('bough'),alphaTest:.41,side:T.DoubleSide,color:0xd3e4ad});
    if(autumn||winter){
      leafyMat.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          vec4 c=texture2D(map,vMapUv);
          float l=dot(c.rgb,vec3(.28,.61,.11));
          vec3 tint=${autumn?'vec3(2.88,.26+1.1*l,.066)*l':'mix(vec3(.22,.38,.31)*l,vec3(.71,.81,.89),smoothstep(.066,.39,l))'};
          diffuseColor*=vec4(tint,c.a);
        `);
      };
    }
    tiles(crowns,21,leafy,leafyMat,true);
    if(blooms.length){
      const blossom=new T.MeshLambertMaterial({map:texture('blossom'),alphaTest:.42,side:T.DoubleSide,emissive:night?0x100913:0x622634});
      blossom.emissiveMap=blossom.map;
      tiles(blooms,21,new T.PlaneGeometry(1.25,.81).translate(0,.405,0),blossom,true);
    }
    if(!winter){
      const fern=Woodland.shape(2);
      const foliage=new T.MeshLambertMaterial({map:texture('leaves-small'),side:T.DoubleSide,alphaTest:.46,color:autumn?0xffad50:0xd5e7ad});
      if(mobile)visibleFerns(fronds,fern,foliage);
      else tiles(fronds,10,fern,foliage);
    }
    // A fern costs 784 triangles. Keep every leaf of visible plants, but
    // avoid drawing whole 10 m groups at the edge of a long lens. Ferns
    // receive light without casting shadows or participating in AF probes.
    function visibleFerns(data,geometry,material){
      const plants=batch(data,geometry,material),tint=new T.Color();
      plants.frustumCulled=false;
      plants.instanceMatrix.setUsage(T.DynamicDrawUsage);
      plants.instanceColor.setUsage(T.DynamicDrawUsage);
      geometry.computeBoundingSphere();
      const bounds=data.map(([matrix])=>geometry.boundingSphere.clone().applyMatrix4(matrix));
      const ids=new Int32Array(data.length).fill(-1);
      const view=new T.Matrix4(),previous=new T.Matrix4(),frustum=new T.Frustum();
      // This also runs for a separate group-photo camera, before Three
      // uploads instance data. Skip the second pass of a stationary view.
      scene.onBeforeRender=(renderer,scene,camera)=>{
        view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        if(view.equals(previous))return;
        previous.copy(view);frustum.setFromProjectionMatrix(view);
        let n=0,start=data.length;
        for(let i=0;i<data.length;i++){
          if(!frustum.intersectsSphere(bounds[i]))continue;
          if(ids[n]!==i){
            start=min(start,n);ids[n]=i;
            plants.setMatrixAt(n,data[i][0]);plants.setColorAt(n,tint.setScalar(data[i][1]));
          }
          n++;
        }
        plants.visible=n>0;plants.count=n;
        if(start<n)for(const a of [plants.instanceMatrix,plants.instanceColor]){
          a.clearUpdateRanges();a.addUpdateRange(start*a.itemSize,(n-start)*a.itemSize);a.needsUpdate=true;
        }
      };
    }
    // Tapered grass tufts instead of single floating spikes. Shape follows
    // the previous pitch and yaw of each shoreline or forest-floor clump.
    const grass=new T.BufferGeometry(),bladePos=[],bladeColor=[];
    for(let i=0;i<5;i++){
      const angle=i*2.4,x=cos(angle),z=sin(angle),k=1+i*.49;
      bladePos.push(x*k-z*.4,-.62,z*k+x*.4,x*k+z*.4,-.62,z*k-x*.4,x*k*2.3,.63-.1*i,z*k*2.3);
      bladeColor.push(.41,.45,.29,.41,.45,.29,1.29,1.23,.94);
    }
    grass.setAttribute('position',new T.Float32BufferAttribute(bladePos,3));
    grass.setAttribute('color',new T.Float32BufferAttribute(bladeColor,3));grass.computeVertexNormals();
    tiles(reeds,18,grass,new T.MeshLambertMaterial({vertexColors:true,color:winter?0xb0b7b2:autumn?0xd8a159:0x899744,side:T.DoubleSide}));
    if(season<2)batch(flowers,new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xffe89d}));
    // Dust in the sun or slow, independently pulsing fireflies in the shade.
    const particles=new T.BufferGeometry(),dots=[];
    for(let i=0;i<(winter?3600:summer?340:1120);i++)dots.push(rnd()*47-32,rnd()*7+.22,rnd()*68-34);
    particles.setAttribute('position',new T.Float32BufferAttribute(dots,3));
    const lights=new T.Points(particles,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
      vertexShader:`uniform int season;uniform float time;uniform bool night;varying float k;
        void main(){float f=time*.72+position.x*6.;k=pow(.5+.5*sin(f),3.);
          vec3 p=position+vec3(cos(f)*.42,.3*sin(f),.42*sin(.73*f));
          if(season!=1){
            p.y=mod(position.y-time*(season==3?.69:.49),7.);
            p.x+=.5*sin(f*.93);k=.74+.24*sin(f*2.);
          }
          vec4 eye=modelViewMatrix*vec4(p,1.);
          gl_PointSize=clamp((season!=1?48.:night?96.:33.)/max(1.,-eye.z),1.,night?15.:6.);
          gl_Position=projectionMatrix*eye;}`,
      fragmentShader:`uniform int season;uniform bool night;varying float k;
        void main(){float d=distance(gl_PointCoord,vec2(.5));
          vec3 c=season==0?vec3(1.,.62,.69):season==2?vec3(.94,.38,.02):season==3?vec3(.87,.92,1.):night?vec3(.8,1.,.24):vec3(1.,.86,.49);
          gl_FragColor=vec4(c,season==1?k*exp(-d*8.):k*(night?.43:.71)*(1.-smoothstep(.07,.47,d)));}`
    }));scene.add(lights);
    // ── 湖中生态：鱼群、睡莲与捕鱼的鸟 ─────────────────────────────
    const lakeLife=(()=>{
      const W=-.24;
      const fishShape=(()=>{
        const s=new T.Shape();
        s.moveTo(.5,0);s.lineTo(.22,.21);s.lineTo(-.12,.19);s.lineTo(-.3,.07);
        s.lineTo(-.56,.32);s.lineTo(-.43,0);s.lineTo(-.56,-.32);s.lineTo(-.3,-.07);
        s.lineTo(-.12,-.19);s.lineTo(.22,-.21);s.closePath();
        const g=new T.ShapeGeometry(s);g.rotateX(-Math.PI/2);return g;
      })();
      let fishSeed=31977;
      const fr=()=>((fishSeed=(Math.imul(fishSeed,1664525)+1013904223)>>>0)/4294967296);
      const fish=[];
      const schools=[
        [-40,102,13,7,['#e88122','#f0c14b','#b74a19','#8e2f16'],.28,.48],
        [-18,104,11,6,['#e88122','#f0c14b','#b74a19'],.24,.4],
        [-44,116,9,5,['#c9d5d2','#8ea3a3','#5e7777'],.22,.36],
        [-15,93,11,5,['#e88122','#f0c14b','#d97c2d'],.26,.42],
        [21,10,7,3,['#c9d5d2','#8ea3a3','#e88122'],.22,.36],
        [20,-15,6,3,['#e88122','#d97c2d','#5e7777'],.22,.36]
      ];
      for(const [cx,cz,n,spread,palette,s0,s1] of schools)for(let i=0;i<n;i++){
        const a=fr()*6.283,r=1.1+fr()*spread;
        fish.push({cx,cz,r,flat:.55+fr()*.35,a,w:(fr()<.5?-1:1)*(.09+fr()*.17),
          size:s0+fr()*(s1-s0),bob:fr()*6.283,color:palette[i%palette.length]});
      }
      const fishMesh=new T.InstancedMesh(fishShape,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),fish.length);
      fishMesh.frustumCulled=false;
      const fishTint=new T.Color();
      fish.forEach((f,i)=>{fishMesh.setColorAt(i,fishTint.set(f.color))});
      fishMesh.instanceColor.needsUpdate=true;
      scene.add(fishMesh);
      // Lily pads gather in the shallows where the water edge is visible.
      const padShape=new T.CircleGeometry(1,14,.32,5.82);padShape.rotateX(-Math.PI/2);
      const pads=[];
      for(let i=0;i<54;i++){
        const a=fr()*6.283,k=.5+fr()*.32;
        pads.push({x:lake.x+cos(a)*lake.rx*k,z:lake.z+sin(a)*lake.rz*k,
          s:.26+fr()*.43,rot:fr()*6.283,c:fr()<.14?'#e9c7ce':fr()<.3?'#7cab57':'#4c8748'});
      }
      const padMesh=new T.InstancedMesh(padShape,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),pads.length);
      padMesh.frustumCulled=false;
      const padDummy=new T.Object3D();
      pads.forEach((p,i)=>{
        padDummy.position.set(p.x,W+.012,p.z);padDummy.rotation.set(0,p.rot,0);
        padDummy.scale.setScalar(p.s);padDummy.updateMatrix();padMesh.setMatrixAt(i,padDummy.matrix);
        padMesh.setColorAt(i,fishTint.set(p.c));
      });
      padMesh.instanceColor.needsUpdate=true;scene.add(padMesh);
      // A weathered stake out in the water for the kingfisher.
      const postMat=new T.MeshLambertMaterial({color:0x6f5a44});
      const post=new T.Mesh(new T.CylinderGeometry(.075,.11,2.6,7),postMat);
      post.position.set(-16,1.5-1.3,91);post.castShadow=true;scene.add(post);
      const postCap=new T.Mesh(new T.SphereGeometry(.09,7,5),postMat);
      postCap.position.set(-16,1.5,91);postCap.scale.y=.5;scene.add(postCap);

      const fishers=[];
      function addFisher(id,perch,dive,period,offset,fishOn){
        const mat=new T.MeshBasicMaterial({transparent:true,alphaTest:.06,side:T.DoubleSide});
        const mesh=new T.Mesh(new T.PlaneGeometry(1,1),mat);mesh.visible=false;scene.add(mesh);
        const ringMat=new T.MeshBasicMaterial({color:0xd4eee2,transparent:true,opacity:.6,depthWrite:false,side:T.DoubleSide});
        const ring=new T.Mesh(new T.RingGeometry(.2,.3,22),ringMat);ring.rotation.x=-Math.PI/2;ring.visible=false;scene.add(ring);
        fishers.push({id,perch,dive,period,offset,mesh,mat,ring,ringMat,fishOn,
          beak:fishOn?new T.Mesh(fishShape,new T.MeshBasicMaterial({color:0xddaa55,side:T.DoubleSide})):null});
        if(fishOn){fishers.at(-1).beak.visible=false;scene.add(fishers.at(-1).beak)}
      }
      // 翠鸟：停在湖中木桩上，俯冲到水面叼鱼。白鹭：在浅水里低头啄鱼。
      addFisher(night?29:0,[-16,1.5,91],[-17.6,W,93.2],13,0,true);
      // An exposed shoal beneath the egret's feet, clear of the swimming lanes.
      const shoal=new T.SphereGeometry(1,12,6).scale(1.55,.46,1.27).translate(-4,-.38,100);
      scene.add(new T.Mesh(shoal,new T.MeshLambertMaterial({color:0x686953})));
      addFisher(night?29:6,[-4,.08,100],[-5,W,101.4],17,5,false);
      function update(t,camera){
        const dummy=new T.Object3D();
        for(let i=0;i<fish.length;i++){
          const f=fish[i],a=f.a+t*f.w;
          dummy.position.set(f.cx+cos(a)*f.r,W+.018+.005*sin(t*1.7+f.bob),f.cz+sin(a)*f.r*f.flat);
          dummy.rotation.set(0,Math.atan2(-cos(a)*f.flat*f.w,-sin(a)*f.w),0);
          dummy.scale.setScalar(f.size);dummy.updateMatrix();fishMesh.setMatrixAt(i,dummy.matrix);
        }
        fishMesh.instanceMatrix.needsUpdate=true;
        for(const f of fishers){
          const img=images[f.id];
          if(!img?.naturalWidth){f.mesh.visible=false;if(f.beak)f.beak.visible=false;f.ring.visible=false;continue}
          if(!f.mat.map){
            const tex=new T.Texture(img);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
            f.mat.map=tex;f.mat.needsUpdate=true;owned.push(tex);
          }
          const aspect=img.height/img.width;
          const ph=((t+f.offset)%f.period+f.period)%f.period,P=f.period;
          const A=P*.55,B=A+P*.065,C=B+P*.035,D=C+P*.065,E=D+P*.25;
          const smooth=u=>{u=min(1,max(0,u));return u*u*(3-2*u)};
          let x=f.perch[0],y=f.perch[1],z=f.perch[2],vis=true,dy=0;
          if(ph<A||ph>=E){y+=.012*sin(t*2.1+f.offset)}
          else if(ph<B){const u=smooth((ph-A)/(B-A));x+=(f.dive[0]-x)*u;z+=(f.dive[2]-z)*u;y+=(f.dive[1]-y)*u*u}
          else if(ph<C){vis=false}
          else if(ph<D){const u=smooth((ph-C)/(D-C));x=f.dive[0]+(x-f.dive[0])*u;z=f.dive[2]+(z-f.dive[2])*u;y=f.dive[1]+(f.perch[1]-f.dive[1])*u}
          else{y+=.012*sin(t*2.5+f.offset)}
          const w=f.id===6?.84:f.id===29?.625:f.id===0?.46:.5;
          f.mesh.visible=vis;f.mesh.material.map&&(f.mesh.material.opacity=1);
          f.mesh.scale.set(w,w*aspect,1);
          const pivot=typeof World!=='undefined'&&World.birds?.[f.id];
          const offset=dummy.position.set((.5-(pivot?.fx??.5))*w,((pivot?.fy??.92)-.5)*w*aspect,0);
          f.mesh.position.set(x,y,z).add(offset.applyQuaternion(camera.quaternion));
          f.mesh.quaternion.copy(camera.quaternion);
          if(ph>B&&ph<D){const u=(ph-B)/(D-B);f.ring.visible=true;f.ring.position.set(f.dive[0],W+.015,f.dive[2]);f.ring.scale.setScalar(.5+u*2.4);f.ringMat.opacity=.62*(1-u)}
          else f.ring.visible=false;
          if(f.beak){const show=ph>D&&ph<E;f.beak.visible=show;
            if(show){const eat=max(0,(ph-D-(E-D)*.68)/((E-D)*.32));f.beak.scale.setScalar(.1*(1-eat));
              f.beak.position.set(x+.08,y+(f.id===0?.13:.25),z+.05)}}
        }
      }
      return {update,fishers,fish,fishMesh};
    })();
    // ── 新景点的木构件：栈桥、观景台和长椅 ─────────────────────────
    const plankMat=new T.MeshLambertMaterial({color:0x9a7a55});
    const beamMat=new T.MeshLambertMaterial({color:0x604a34});
    const slab=(x,y,z,w,h,d,material=plankMat)=>{
      const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);
      m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);return m;
    };
    {
      // 南湖栈桥：从北岸伸进水面的木栈桥。floorAt 与 walkable 共用 pierAt。
      slab(-20,2.0,85.95,2.6,.1,8.5);
      for(const side of [-1,1]){
        slab(-20+side*1.24,2.56,85.95,.06,.07,8.5);
        slab(-20+side*1.24,2.28,85.95,.06,.06,8.5,beamMat);
        for(let i=0;i<5;i++)slab(-20+side*1.24,2.31,82.3+i*1.82,.08,.5,.08,beamMat);
      }
      for(let i=0;i<3;i++)for(const side of [-1,1])slab(-20+side*1.24,1.05,82.6+i*3.4,.14,2.05,.14,beamMat);
    }
    {
      // 西峰云台：面向主峰的观景平台与护栏。
      const x=-146.4,z=1.46,y=floor(x,z);
      slab(x,y-.05,z,7,.1,4.8);
      for(const s of [-1,1])slab(x,y+.48,z+s*2.34,7,.78,.08,beamMat);
      for(const s of [-1,0,1])slab(x+s*2.2,y+.4,z+1.3,1.8,.08,.5);
      slab(x+2.2,y+.75,z+1.56,1.8,.42,.08,beamMat);
      for(const s of [-1,1])slab(x+s*2.2,y+.18,z+1.3,.12,.36,.4,beamMat);
    }
    {
      // 北岭松风：林下长椅，面向山口以北的松林。
      const x=-51.8,z=-95,y=floor(x,z);
      slab(x,y+.42,z,1.9,.1,.55);
      slab(x,y+.71,z-.3,1.9,.46,.09,beamMat);
      for(const s of [-1,1])slab(x+s*.78,y+.21,z,.1,.42,.5,beamMat);
    }
    // The two local outings use the normal focus masks, shutter, alarm
    // distances and flight rig. The shared room has its own species roster.
    const localBirds=night?[29]:[0,6];
    if(!night&&!compact){
      localBirds.push(57,60);
      for(const [stop,id,x,z,rx,rz,speed,farX,farZ] of [
        [2,57,20.6,10,2.5,3.3,.093,31,6],[2,60,24,4,1.65,3.2,-.111,32,1],
        [7,57,-22.8,100,3.45,1.95,.091,-28,106],[7,60,-16,101.4,2.15,1.8,-.122,-20,109]
      ]){
        const pond=[x,z,rx,rz,speed,Math.random()*Math.PI*2];
        roostSeats.push({id,stop,pond,home:[x+rx,-.24,z],refuge:[farX,-.24,farZ],size:1,face:1});
      }
    }
    if(typeof World!=='undefined'&&World.preload)setTimeout(()=>World.preload(localBirds).catch(()=>{}),0);
    return {obstacles,occluders,compact,localBirds,lakeLife,roost:dayFlock(roostSeats),setSplats:()=>0,
      vault:(x,z,heading)=>bayVault(x,z,heading,obstacles),
      tick(t,camera,reduce){
        const elevated=blend((camera.position.y-20)/36);
        scene.fog.density=groundHaze+((night?.0115:winter?.010:.009)-groundHaze)*elevated;
        city.material.opacity=blend((camera.position.y-8)/12);
        city.visible=city.material.opacity>.001;
        district.visible=city.visible;
        if(district.visible)for(const part of district.children)part.material.opacity=city.material.opacity;
        mist.visible=camera.position.y>10;
        lakeLife.update(reduce?0:t,camera);
        uniforms.time.value=reduce?0:t;lights.visible=!reduce;
        uniforms.strength.value=camera.zoom>1.2?.26:1.;
      },
      dispose(){ridge.dispose?.();owned.forEach(t=>t.dispose());anchors=null}};
  }
  const perches=()=>anchors.tree;
  return {create,path,spur,bank,bayRail,peak,upland:()=>anchors.upland,westBound,ridgePath,westDecks,board,summitDeck,summitPits,tower,trail,route,road,limit,floor,walkable,perches,spots,stations,zone,resources,lake,lakeD,pierAt,pavilion,westEdge,mapTrails:[midPath,northOuterPath,southOuterPath,westLoop]};
})();
