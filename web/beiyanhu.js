// WGS84 origin 31.814 N 117.147 E. X east, -Z north. One unit is a metre.
// Survey data is split out so it can be regenerated without moving gameplay code.
const Beiyan=(()=>{
  const G=BeiyanGeo,{hypot,sin,cos,atan2,PI}=Math;
  const grade=.78,edges=[...G.pools,...G.islands],ring=G.paths[0];
  // Access spurs and viewing decks are reconstructions, separate from surveyed ways.
  const spurs=[
    [[-319,365],[-306,348]],
    [ring[164],[-428,-163],[-379,-156],[-356,-140]],
    [ring[179],[-386,-495],[-310,-495]],
    [ring[51],[21,175],[-6,199],[-6,218]],
    [ring[8],[28,-769],[4,-770]],
    [ring[127],[46,558],[32,548]],
    [[-175,-950],[-168,-926]],
    [ring[138],[-569,374],[-523,514],[-388,626],[-146,728],[82,738],[108,632],ring[124]]
  ];
  const roads=G.paths.concat(spurs);
  const decks=spurs.slice(0,7).map(p=>p.at(-1));
  // Peak node 2720857095 projected into the lake survey (not a separate backdrop).
  const peak=[(117.1707934-117.147)*94686,(31.814-31.840586)*110880];
  const link=typeof ShuLink!=='undefined'&&ShuLink.supported?ShuLink:null;
  const district=(x,z,r=0)=>z< -949&&!!link&&link.contains(x,z,r);
  const stops=[
    ['望蜀台',decks[0],peak],['西岸芦湾',decks[1],peak],['观鸟小屋',decks[2],[-140,-510]],
    ['睡莲塘',G.paths[3][24],[-452,-764]],['北入口景观桥',decks[6],[-172,-550]],
    ['东岸栈桥',decks[4],[-130,-650]],['林间花径',ring[22],[5,-444]],
    ['半岛观景台',decks[3],[-108,333]],['三桥湿地',G.paths[8][0],[505,-101]],
    ['苇岛',G.paths[11][4],[486,30]],['东湾浅滩',ring[114],[318,234]],
    ['落日栈桥',decks[5],[-245,349]],['南岸草坪',spurs[7][3],peak],
    ['斑鸠堰河坝',ring[132],peak],['西门营地',G.paths[1][0],[-414,-62]]
  ];
  const notes=[
    '向东北看大蜀山，近处木桩等翠鸟','芦苇丛旁找小白鹭','借木窗观察湖面','走西侧杉林石径，透过苇丛找黑水鸡',
    '沿步道下到北湾','向西看湖面','在树梢听鸟声','向西南看开阔水面','从三座桥穿过两座小岛',
    '看湿地浅滩','沿岸找涉禽','向西看落日','在草帽棚旁看花田、找戴胜和乌鸫','向东北看电视塔','树荫下找林鸟'
  ];
  const offsets=[[-69,61],[-135,-6],[-136,1],[-90,7],[161,13],[99,31],[95,4],[-87,-24],
    [-55,-60],[81,53],[88,22],[71,57],[-92,57],[-115,-15],[-72,46]];
  const stations=stops.map(([name,[x,z],[u,v]],i)=>({
    name,x,z,yaw:atan2(u-x,z-v),pitch:0,day:notes[i],offset:offsets[i]
  }));
  const plan={title:'北雁湖',note:'沿湖骑行约 5.6 公里，西南岸向东北可远望大蜀山。',stations,spawn:stations[0],
    bounds:{x0:-765,z0:-1030,x1:765,z1:1010}};
  // Row buckets keep water tests cheap even for a large flock.
  function polygon(poly){
    const rows=new Map();
    for(let i=1;i<poly.length;i++){
      const [x,z]=poly[i-1],[u,v]=poly[i];
      for(let k=Math.floor(Math.min(z,v)/32);k<=Math.floor(Math.max(z,v)/32);k++){
        if(!rows.has(k))rows.set(k,[]);
        rows.get(k).push([x,z,u,v]);
      }
    }
    return (x,z)=>{
      let odd=false;
      const segments=rows.get(Math.floor(z/32));
      if(segments)for(const [a,b,c,d] of segments)
        if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))odd=!odd;
      return odd;
    };
  }
  const lakes=G.pools.map(polygon),islets=G.islands.map(polygon),inPark=polygon(G.park);
  const wet=(x,z)=>lakes.some(test=>test(x,z))&&!islets.some(test=>test(x,z));
  const timber=(id,i)=>G.bridges.includes(id)||id>=G.paths.length&&id<G.paths.length+7&&i===roads[id].length-1;
  function index(lines,radius){
    const bins=new Map(),key=(x,z)=>x*256+z;
    lines.forEach((l,id)=>{
      for(let i=1;i<l.length;i++){
        const [x,z]=l[i-1],[u,v]=l[i],dx=u-x,dz=v-z;
        const wood=lines===roads&&timber(id,i);
        const edge={x,z,dx,dz,k:1/(dx*dx+dz*dz||1),wood,half:wood?1.9:id===0||id===15?2.7:1.85};
        for(let a=Math.floor((Math.min(x,u)-radius)/32);a<=Math.floor((Math.max(x,u)+radius)/32);a++)
          for(let b=Math.floor((Math.min(z,v)-radius)/32);b<=Math.floor((Math.max(z,v)+radius)/32);b++){
            const n=key(a,b);
            if(!bins.has(n))bins.set(n,[]);
            bins.get(n).push(edge);
          }
      }
    });
    return (x,z,wood=false,lane=false)=>{
      let best=radius*radius;
      const list=bins.get(key(Math.floor(x/32),Math.floor(z/32)));
      if(list)for(const e of list){
        if(wood&&!e.wood)continue;
        const a=x-e.x,b=z-e.z,t=Math.max(0,Math.min(1,(a*e.dx+b*e.dz)*e.k));
        const d=(a-t*e.dx)**2+(b-t*e.dz)**2;
        if(lane){if(d<=e.half*e.half)return true}
        else best=Math.min(best,d);
      }
      return lane?false:Math.sqrt(best);
    };
  }
  const road=index(roads,24),shore=index(edges,55);
  // Twin pavilions project from the dam. Keep the deck and its walkable outline in the same frame.
  const [damX,damZ]=ring[132],damAngle=atan2(damZ-ring[131][1],ring[131][0]-damX);
  const dx=cos(damAngle),dz=-sin(damAngle);
  function platform(x,z,r=0){
    if(decks.some(([u,v])=>Math.abs(u-x)<5+r&&Math.abs(v-z)<3.6+r))return true;
    const a=x-damX,b=z-damZ;
    return Math.abs(a*dx+b*dz-12)<7.9+r&&Math.abs(a*dz-b*dx-5.9)<4.35+r;
  }
  const driveLane=(x,z)=>district(x,z)||road(x,z,false,true)||platform(x,z);
  const board=(x,z)=>road(x,z,true)<1.67||platform(x,z);
  const walkable=(x,z,r=0)=>district(x,z,r)||board(x,z)||road(x,z)<1.65||inPark(x,z)&&!wet(x,z)&&shore(x,z)>.35;
  const swimmingWater=(x,z)=>wet(x,z)&&shore(x,z)>1.7&&road(x,z)>2.8&&!platform(x,z,1);
  // Below the dam, keep the open sightline from the straw hat across
  // the reservoir. The side margins lead gradually back into woodland.
  function farmland(x,z){
    const a=x+378,b=z-637;
    return hypot((a*.6-b*.8-75)/237,(a*.8+b*.6)/124);
  }
  // Terrain tiles include rooftops and tree crowns. Preserve the broad rise
  // away from the reservoir, pin the surveyed lake and path alignments and
  // limit adjacent samples, so no single high return creates a steep bank.
  const step=10,nx=145,nz=197,mx=(nx-1)/2,mz=(nz-1)/2;
  let knolls;
  function groundGrid(){
    if(knolls)return knolls;
    const a=new Float32Array(nx*nz),rows=G.terrain,[x0,z0]=G.corner;
    const path=index(roads,54),bounds=index([G.park],38);
    for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){
      const x=(i-mx)*step,z=(j-mz)*step;
      if(!inPark(x,z)||wet(x,z)||platform(x,z,16))continue;
      const d=Math.min(path(x,z)-17,shore(x,z)-15,bounds(x,z)-12,
        hypot(x+550,z-12)-58,hypot(x+378,z-637)-20,hypot(x+184,z+943)-25);
      if(d<=0)continue;
      const u=(x-x0)*2/G.step[0],v=(z-z0)*2/G.step[1],p=Math.floor(u),q=Math.floor(v);
      const sample=row=>row[p]+(row[p+1]-row[p])*(u-p);
      const dem=sample(rows[q])*(1-(v-q))+sample(rows[q+1])*(v-q);
      const s=Math.min(1,d/37);
      const meadow=Math.min(1,.22+Math.max(0,farmland(x,z)-.99)*2.75);
      a[j*nx+i]=s*s*(3-2*s)*meadow*(.65+.34*sin(x*.049+z*.034)+Math.min(4,Math.max(0,dem-30)*.48));
    }
    for(let i=nx;i<a.length;i++)a[i]=Math.min(a[i],1.1+Math.min(a[i-nx],a[i-1]));
    for(let i=a.length-nx-1;i>=0;i--)a[i]=Math.min(a[i],1.1+Math.min(a[i+nx],a[i+1]));
    return knolls=a;
  }
  function rise(x,z){
    const u=x/step+mx,v=z/step+mz,i=Math.floor(u),j=Math.floor(v);
    if(i<0||i>=nx-1||j<0||j>=nz-1)return 0;
    const a=groundGrid(),k=j*nx+i,f=u-i,g=v-j;
    // Interpolate on precisely the same diagonal as the rendered mesh.
    return f+g<1?a[k]*(1-f-g)+a[k+1]*f+a[k+nx]*g:
      a[k+nx+1]*(f+g-1)+a[k+1]*(1-g)+a[k+nx]*(1-f);
  }
  const floor=(x,z)=>z< -960&&link?link.floor(x,z):board(x,z)?grade+.045:grade+rise(x,z);
  const waterDist=(x,z)=>wet(x,z)?0:shore(x,z);
  // Split long embankments at access junctions. Preserve every turn on the
  // islands so the drive controller never interpolates across open water.
  let network;
  function graph(){
    const nodes=new Map(),tips=roads.flatMap(l=>[l[0],l.at(-1)]);
    function node(x,z){
      const key=x+','+z;
      if(!nodes.has(key))nodes.set(key,{x,z,links:new Map()});
      return nodes.get(key);
    }
    function join(a,b){
      const d=hypot(a.x-b.x,a.z-b.z);
      if(d){a.links.set(b,d);b.links.set(a,d)}
    }
    for(const line of roads){
      let last=node(...line[0]);
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[u,v]=line[i],dx=u-x,dz=v-z,n=Math.ceil(hypot(dx,dz)/14);
        const steps=Array.from({length:n},(_,j)=>node(x+dx*((j+1)/n),z+dz*((j+1)/n)));
        for(const [a,b] of tips){
          const t=((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz);
          if(t>0&&t<1&&hypot(x+t*dx-a,z+t*dz-b)<1.5)steps.push(node(a,b));
        }
        steps.sort((a,b)=>(a.x-b.x)*dx+(a.z-b.z)*dz);
        for(const p of steps){join(last,p);last=p}
      }
    }
    return [...nodes.values()];
  }
  const portal={x:-175,z:-950};
  function route(start,end){
    // In the older world, never snap a missing connector to a park path.
    if(!link&&(start.z<portal.z&&!walkable(start.x,start.z)||end.z<portal.z&&!walkable(end.x,end.z)))return [];
    const from=district(start.x,start.z),to=district(end.x,end.z);
    if(!from&&!to)return parkRoute(start,end);
    const section=link.rideLane(link.route(from?start:portal,to?end:portal)).map(([x,z])=>({x,z}));
    if(!section.length||from&&to)return section;
    const park=from?parkRoute(portal,end):parkRoute(start,portal);
    if(!park.length)return [];
    return from?section.concat(park.slice(1)):park.concat(section.slice(1));
  }
  function parkRoute(start,end){
    network??=graph();
    const nearest=p=>network.reduce((a,b)=>hypot(p.x-b.x,p.z-b.z)<hypot(p.x-a.x,p.z-a.z)?b:a);
    const from=nearest(start),to=nearest(end),cost=new Map([[from,0]]),prev=new Map(),open=new Set([from]);
    while(open.size){
      let p;
      for(const q of open)if(!p||cost.get(q)<cost.get(p))p=q;
      open.delete(p);
      if(p===to){
        const path=[];
        for(;p;p=prev.get(p))path.push({x:p.x,z:p.z});
        return path.reverse();
      }
      for(const [q,d] of p.links){
        const c=cost.get(p)+d;
        if(c<(cost.get(q)??Infinity)){cost.set(q,c);prev.set(q,p);open.add(q)}
      }
    }
    return [];
  }
  // Keep the survey in the same north-up coordinates as the station hit tests.
  // Cache paths once so moving the zoomed map never repeats polygon queries.
  let chartInk,chartScale;
  function chart({g,px,pz,factor=1,titlesOnly=false}){
    g.save();g.lineJoin='round';g.lineCap='round';
    const fill=(path,color)=>{g.fillStyle=color;g.fill(path,'evenodd')};
    const stroke=(path,color,width)=>{g.strokeStyle=color;g.lineWidth=width;g.stroke(path)};
    if(titlesOnly){
      // Keep the lake name and the off-map landmark out of the moving minimap.
      g.textAlign='center';g.textBaseline='middle';g.font='bold 22px sans-serif';
      g.fillStyle='#c1e5e8';g.fillText('北雁湖',px(-164),pz(-282));
      if(link&&pz(-2000)>0){
        g.font='bold 22px sans-serif';g.lineWidth=6;g.strokeStyle='#20332b';g.fillStyle='#ffe9be';
        for(const [label,x,z] of [['望江西路',1190,-2320],['浮山路',123,-1450],[link.open()?'大蜀山南门':'南门接驳暂停',1970,-1975]]){
          g.strokeText(label,px(x),pz(z));g.fillText(label,px(x),pz(z));
        }
        g.restore();return;
      }
      const ridge=new Path2D();
      g.translate(px(664),pz(-522));
      ridge.moveTo(-59,0);ridge.quadraticCurveTo(-20,-6,-6,-20);
      ridge.quadraticCurveTo(1,-24,9,-19);ridge.quadraticCurveTo(32,-3,59,0);
      ridge.moveTo(0,-22);ridge.lineTo(0,-35);ridge.moveTo(-3,-26);ridge.lineTo(3,-26);
      stroke(ridge,'#94beb0',2.3);
      g.fillStyle='#bcd8ca';g.font='bold 20px sans-serif';g.fillText(link?.open()?'大蜀山 ↗':'远眺大蜀山',0,19);
      g.restore();return;
    }
    if(!chartInk||chartScale!==px(0)){
      chartScale=px(0);
      const path=()=>new Path2D();
      function trace(p,points){
        points.forEach(([x,z],i)=>i?p.lineTo(px(x),pz(z)):p.moveTo(px(x),pz(z)));
        return p;
      }
      const park=trace(path(),G.park),water=path(),islands=path(),city=path(),wood=path(),grove=path();
      const meadow=path(),dam=trace(path(),G.dam);
      const grass=path(),ripples=path(),main=path(),minor=path(),bridges=path(),boards=path(),ends=path();
      for(const l of edges)trace(water,l);
      for(const l of G.islands)trace(islands,l);
      // Retain the measured bearing and extent of the neighbourhood blocks.
      for(const [x,z,u,v,w] of G.buildings){
        if(Math.abs(x)>1100||Math.abs(z)>1100)continue;
        const k=w/hypot(u,v);
        trace(city,[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
          [x+(a*u-b*v*k)/2,z+(a*v+b*u*k)/2]));
        city.closePath();
      }
      let seed=295672;
      const rnd=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
      // Broad wood belts follow the banks. Leave clearings at the camp and
      // southern meadow. The water clip below cuts the exact shoreline.
      for(let i=0;i<1250;i++){
        const x=rnd()*1360-690,z=rnd()*1910-960;
        if(!inPark(x,z)||wet(x,z))continue;
        const clump=cos(x*.024+z*.008)+sin(z*.023)+.6*cos(z*.053-x*.02);
        if(z>570){
          const a=px(x),b=pz(z);
          meadow.moveTo(a-1.7,b);meadow.lineTo(a,b-2.5);meadow.lineTo(a+1.5,b);
          continue;
        }
        if(hypot(x+550,z-12)<75||clump<-.38)continue;
        const a=px(x),b=pz(z),r=4+rnd()*12;
        wood.moveTo(a+r,b);wood.arc(a,b,r,0,PI*2);
        grove.moveTo(a+r*.63,b-2);grove.arc(a,b-2,r*.63,0,PI*2);
      }
      for(let i=0;i<340;i++){
        const x=rnd()*1070-460,z=rnd()*1510-940;
        if(!wet(x,z)||shore(x,z)<19)continue;
        const a=px(x),b=pz(z),r=1+rnd()*4;
        ripples.moveTo(a-r,b);ripples.lineTo(a+r,b);
      }
      for(const l of edges)for(const [x,z] of l){
        if(x<0&&z>200||sin(x*.025)+cos(z*.018)<.25)continue;
        for(let j=0;j<10;j++){
          const a=px(x)+rnd()*9-4.5,b=pz(z)+rnd()*8-4;
          grass.moveTo(a,b);grass.lineTo(a+rnd()*2-1,b-1.2-rnd()*2.5);
        }
      }
      for(const [i,l] of roads.entries()){
        if(G.bridges.includes(i)){
          trace(bridges,l);
          for(let j=1;j<l.length;j++){
            const [x,z]=l[j-1],[u,v]=l[j],d=hypot(u-x,v-z),k=4.6/d;
            for(let m=0;m<=d;m+=4){
              const a=x+(u-x)*m/d,b=z+(v-z)*m/d;
              trace(boards,[[a-k*(v-z),b+k*(u-x)],[a+k*(v-z),b-k*(u-x)]]);
            }
          }
        }else trace(!i||i===G.paths.length-1?main:minor,l);
      }
      for(const [x,z] of decks)ends.rect(px(x)-2.4,pz(z)-1.9,4.8,3.8);
      chartInk={park,water,islands,city,wood,grove,meadow,dam,grass,ripples,main,minor,bridges,boards,ends};
    }
    const {park,water,islands,city,wood,grove,meadow,dam,grass,ripples,main,minor,bridges,boards,ends}=chartInk;
    const t=Math.sqrt(factor),wash=(a,b)=>{
      const shade=g.createLinearGradient(0,0,140,720);
      shade.addColorStop(0,a);shade.addColorStop(1,b);return shade;
    };
    g.fillStyle='#233b38';g.fillRect(0,0,720,720);fill(city,'#324b46');
    stroke(park,'#142e2e',6/t);stroke(park,'#799574',2/t);
    fill(park,wash('#587951','#839156'));
    g.save();g.clip(park);
    g.fillStyle='#2958448c';g.fill(wood);g.fillStyle='#457553b0';g.fill(grove);
    stroke(meadow,'#d2d9876e',1/t);fill(dam,'#acac87');
    g.restore();
    fill(islands,'#8ba15e');
    // Nested washes suggest shallow banks without inventing depth contours.
    fill(water,wash('#285e75','#207887'));
    g.save();g.clip(water,'evenodd');
    stroke(water,'#59b6aa3b',32);stroke(water,'#81c9b24a',14);
    stroke(water,'#b2d8b780',5);stroke(ripples,'#bef3f244',1);
    g.restore();
    stroke(water,'#add1ad',1.25/t);stroke(grass,'#cfce8494',1/t);
    stroke(main,'#22352f',7.8/t);stroke(minor,'#273d31',4.7/t);
    stroke(main,'#f6d899',4.4/t);stroke(minor,'#e5d5ac',2.5/t);
    g.lineCap='butt';stroke(bridges,'#21362d',8.2/t);stroke(bridges,'#ffae5e',5.2/t);
    if(factor>=2.25)stroke(boards,'#79401dbd',.65/t);
    stroke(ends,'#22352f',1.3/t);fill(ends,'#ffb86c');
    if(link)link.chart(g,px,pz,factor);
    g.restore();
  }
  // Treeless meadow margins cannot inherit a seat from a nearby branch.
  // Scatter possible feeding points on both verges, never on the path or
  // the shelter. The wildlife system chooses the occupants each visit.
  function meadowSeats(){
    const points=[],walk=spurs[7];
    for(let i=3;i<=4;i++){
      const [x,z]=walk[i-1],[u,v]=walk[i],d=hypot(x-u,z-v);
      for(let j=0;j<12;j++){
        const s=i===3?d-11-6.8*j:11+6.8*j;
        const w=(j%2?1:-1)*(3.7+1.6*(1+sin(8*i+2.68*j)));
        const a=x+((u-x)*s-(v-z)*w)/d,b=z+((v-z)*s+(u-x)*w)/d;
        if(road(a,b)>3.4&&hypot(a+378,b-637)>7&&inPark(a,b)&&!wet(a,b))points.push([a,b]);
      }
    }
    return points;
  }
  const spots=[],posts=[],pools=[],flats=[];
  const birds=(id,water)=>!water?spots:id===7||id===8?pools:id===26||id===0?posts:flats;

  // A single distant relief mesh, with independent aerial perspective. No
  // Shushan scene, buildings, physics, terrain textures or actors are loaded.
  function skyline(scene,T,pigment,crown,season){
    // The summit is beyond the local fog range. Resolve deciduous and
    // evergreen stands in world space, then add a light, season-tinted veil.
    // Vertex colours are shared by the terrain, skyline and lake reflection.
    const [evergreen,canopyLight,veil]=[
      [0x366648,0x7fa55a,0x9bbdc0],
      [0x184b39,0x518236,0x83acba],
      [0x405a38,0xc3772e,0xc3b198],
      [0x3e5651,0x866959,0x98adb9]
    ][season].map(rgb=>new T.Color(rgb));
    const shade=new T.Color();
    const unit=x=>Math.max(0,Math.min(1,x));
    const [dx,dz]=G.step,[x0,z0]=G.origin,rows=G.relief,w=rows[0].length;
    const pos=[],colors=[],faces=[],visible=[];
    let top=0;
    rows.forEach((row,j)=>row.forEach((h,i)=>{
      const k=j*w+i,edge=Math.min(i,j,w-1-i,rows.length-1-j);
      // Sink the low DEM apron beneath the district, leaving the
      // residential blocks and streets on a continuous ground plane.
      const dist=hypot(x0+i*dx-peak[0],z0+j*dz-peak[1]);
      const toe=unit((1610-dist)/620);
      let y=Math.max(-8,(h-20)*toe*unit(edge/5)-8);
      if(link&&y>0){
        // A DEM triangle can span 81 m. Clear a full cell either side of
        // the road so a steep hillside cannot cut across the dual carriageway.
        const X=x0+i*dx,Z=z0+j*dz,t=unit((link.distance(X,Z)-82)/83);
        y-=Math.max(0,y-link.ground(X,Z)+3)*(1-t*t*(3-2*t));
      }
      if(h>top)top=h;
      pos.push(x0+i*dx,y,z0+j*dz);
      // Light the surveyed facets from the same north-west sun as the
      // lakeshore. A coarser sample keeps the broad folds legible in haze.
      const sx=((row[i+1]??h)-(row[i-1]??h))/(2*dx);
      const sz=((rows[j+1]?.[i]??h)-(rows[j-1]?.[i]??h))/(2*dz);
      const slope=(sx*.66+sz*.59)/hypot(1,sx,sz);
      const valley=((row[i+3]??h)+(row[i-3]??h)+(rows[j+3]?.[i]??h)+(rows[j-3]?.[i]??h))*.25-h;
      const gradient=Math.max(-.48,Math.min(.42,1.54*slope-.009*valley));
      const patches=.46+.22*sin(i*.71+cos(j*.77))+.19*cos(j*1.21-i*.45)+.13*sin(i*2.3+j*1.83);
      const growth=unit(patches-.14*unit((y-135)/89)+gradient*.36);
      shade.copy(evergreen).lerp(canopyLight,growth*growth*(3-2*growth));
      shade.multiplyScalar(Math.max(.48,1.+gradient+.066*sin(i*2.3+j*8.1)));
      shade.lerp(veil,.082+.21*unit(1-y/160)+.085*unit((peak[1]-z0-j*dz)/695));
      // Approach the colour of the distant park belt near ground level.
      shade.lerp(veil,.32*unit(1-y/85));
      colors.push(shade.r,shade.g,shade.b);
      // Keep triangles crossing the ground, omit the buried apron.
      visible.push(y>0);
      if(i&&j&&(visible[k]||visible[k-w]||visible[k-1]||visible[k-w-1]))
        faces.push(k-w-1,k-1,k,k,k-w,k-w-1);
    }));
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(faces);
    // Only the low toe is translucent. Keep a continuous approach from
    // the urban tree belt to the surveyed relief without a cut-out edge.
    const mat=new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide,transparent:true});
    mat.forceSinglePass=true;
    mat.onBeforeCompile=s=>{
      s.uniforms.pigment={value:pigment};
      s.vertexShader='varying vec3 hillside;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n hillside=position;');
      s.fragmentShader='uniform sampler2D pigment;varying vec3 hillside;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvh=vec2(hillside.x*.79+hillside.z*.62,hillside.y*.85+.058*hillside.x-.075*hillside.z);
        vec2 groves=texture2D(pigment,uvh*vec2(.0026,.0038)).rg-.5;
        vec2 speck=texture2D(pigment,uvh*vec2(.014,.017)+groves.x*.024).rg-.5;
        vec2 leaf=texture2D(pigment,mat2(.034,.011,-.01,.036)*uvh).rg-.5;
        diffuseColor.a*=smoothstep(.78,23.+groves.x*9.,hillside.y);
        float textureScale=mix(.42,1.,smoothstep(8.,102.,hillside.y));
        float trail=1.-smoothstep(.15,1.95,abs(hillside.y-119.-7.*sin(uvh.x*.009)-6.*groves.x));
        // The far ridge keeps broad stands; break up the finer crowns
        // when zoomed in without adding a separate texture or pass.
        float glade=smoothstep(.405,.685,.51+groves.x+.48*speck.x+.32*leaf.x);
        diffuseColor.rgb*=1.+(groves.x*.37+groves.y*.17+speck.x*.50+speck.y*.29+leaf.x*.54+leaf.y*.36)*textureScale;
        diffuseColor.rgb+=vec3(.032,.021,-.007)*(glade-.5)*textureScale;
        diffuseColor.rgb+=vec3(.039,.035,.024)*trail*(1.-smoothstep(-340.,30.,uvh.x));`);
    };
    const hill=new T.Mesh(geo,mat);hill.name='大蜀山 · 东北远眺';scene.add(hill);
    // The crest breaks into small tree crowns against the sky. The main
    // terrain still carries the broad, surveyed silhouette in every view.
    const canopy=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
      map:crown,transparent:false,alphaTest:.41,side:T.DoubleSide,fog:false
    }),2100);
    // Use just the silhouette alpha. The local, sunlit bough texture would
    // otherwise paint isolated green spots through four kilometres of air.
    canopy.material.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n gl_Position=projectionMatrix*vec4(mvPosition.xyz*1.16,1.);');
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor.a*=texture2D(map,vMapUv).a;');
    };
    const obj=new T.Object3D(),col=new T.Color();
    const nextTint=new T.Color();
    let count=0;
    for(let j=1;j<rows.length-1;j++)for(let i=1;i<w-1;i++){
      const k=j*w+i,h=pos[k*3+1];
      if(h<80)continue;
      const next=pos[(k+1)*3+1],n=7;
      for(let l=0;l<n&&count<canopy.instanceMatrix.count;l++){
        const u=(l+.34*sin(k*2+l))/n,tint=sin(k*83.3+l*12.9),v=9+tint*2.6+2.3*cos(i*1.37+j*5.1);
        const x=pos[k*3]+u*dx,z=pos[k*3+2];
        if(h>228&&hypot(x-peak[0],z-peak[1])<38)continue;
        obj.position.set(x,h+(next-h)*u-1.35,z);
        obj.rotation.set(.08,-.69+.23*tint,.16*tint);obj.scale.set(v*1.35,v,1);obj.updateMatrix();
        canopy.setMatrixAt(count,obj.matrix);
        col.fromArray(colors,k*3).lerp(nextTint.fromArray(colors,(k+1)*3),u).multiplyScalar(.96+.12*tint);
        canopy.setColorAt(count++,col);
      }
    }
    canopy.count=count;canopy.computeBoundingSphere();scene.add(canopy);
    // One instanced lattice instead of a stack of solid cylinders.
    const pieces=[],up=new T.Vector3(0,1,0);
    function bar(x,y,z,w,h,d,tint,end){
      obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(0,0,0);
      if(end){
        const axis=new T.Vector3(...end).sub(obj.position);
        obj.scale.y=axis.length();
        obj.position.addScaledVector(axis,.5);
        obj.quaternion.setFromUnitVectors(up,axis.normalize());
      }
      obj.updateMatrix();pieces.push([obj.matrix.clone(),tint]);
    }
    for(const [x,z,w,h,d] of [[-21,3,20,9,12],[11,-5,19,8,19],[26,0,12,6,10],[-4,15,17,5,8]]){
      bar(x,h/2-3,z,w,h,d,0xb6c7c9);
      bar(x,h-3,z,w+1,.92,d+1,0x657a84);
    }
    const steel=0x4c6277;
    for(let i=0;i<4;i++){
      const a=i*PI/2,b=a+PI/2;
      for(let j=0;j<7;j++){
        const r=4.4-.43*j,s=r-.43,h=j*6.4;
        bar(r*sin(a),h,r*cos(a),.62,1,.62,steel,[s*sin(a),h+6.4,s*cos(a)]);
        bar(r*sin(a),h,r*cos(a),.35,1,.35,steel,[s*sin(b),h+6.4,s*cos(b)]);
      }
    }
    for(const y of [13,26,44])bar(0,y,0,y===13?10:6,1.7,y===13?10:6,steel);
    for(let i=0;i<5;i++)bar(0,46+i*4.5,0,1.1,4.5,1.1,i%2?0xcad1cf:0x885760);
    const tower=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({fog:false}),pieces.length);
    pieces.forEach(([matrix,tint],i)=>{tower.setMatrixAt(i,matrix);tower.setColorAt(i,col.setHex(tint))});
    tower.position.set(peak[0],top-29,peak[1]);tower.name='蜀山电视塔';scene.add(tower);
    return hill;
  }
  // A sparse view of the opposite shore. Reproject a padded image until
  // the viewer actually leaves it. Waves never require a new scene render.
  function shoreView(T,renderer,batches,forms,hill,fog,uniforms){
    const scene=new T.Scene(),eye=new T.PerspectiveCamera(60,2,.12,8000);
    const atlas=new T.WebGLRenderTarget(512,256,{depthBuffer:true});
    atlas.texture.name='北雁湖 · 静态倒影';
    const direction=new T.Vector3(),saved=new T.Vector3(),point=new T.Vector3();
    const prevColor=new T.Color(),tint=new T.Color();
    const projection=uniforms.mirrorView.value;
    const keep=[];
    scene.fog=fog;
    scene.add(new T.Mesh(hill.geometry,hill.material));
    // Only large silhouettes participate, with a single batch per material.
    const blocks=[],leaves=[],piles=[];
    for(const {k,items} of batches.values()){
      if(k==='leaf')for(let i=0;i<items.length;i+=3)leaves.push(items[i]);
      if(k==='block'||k==='city')for(const item of items){
        const m=item[0].elements;
        if(k==='city'&&(m[5]<8||Math.abs(m[13]-m[5]*.5)>.03))continue;
        if(m[5]>.4||Math.abs(m[0])+Math.abs(m[2])+Math.abs(m[8])+Math.abs(m[10])>2)blocks.push(item);
      }
      if(k==='trunk')for(const item of items)if(item[0].elements[13]<1.2)piles.push(item);
    }
    function add(items,kind,scale,map=null){
      if(!items.length)return;
      const mat=new T.MeshBasicMaterial({map,alphaTest:map ? .38 : 0,side:map?T.DoubleSide:T.FrontSide});
      const mesh=new T.InstancedMesh(forms[kind][0],mat,items.length);
      items.forEach(([m,c],i)=>{
        mesh.setMatrixAt(i,m);mesh.setColorAt(i,tint.setHex(c).multiplyScalar(scale));
      });
      mesh.computeBoundingSphere();scene.add(mesh);keep.push(mesh);
    }
    add(blocks,'block',.52);add(leaves,'leaf',.95,forms.leaf[1].map);add(piles,'trunk',.64);
    uniforms.mirror.value=atlas.texture;
    let ready=false;
    return {
      update(camera){
        camera.getWorldDirection(direction);
        direction.y*=-1;
        const {x,y,z}=camera.position;
        point.set(x,-y,z);
        const fov=Math.min(106,Math.max(22,camera.getEffectiveFOV()*Math.max(1,camera.aspect/2)*1.52+8));
        if(ready&&saved.dot(direction)>Math.cos(eye.fov*.0028)&&
           point.distanceToSquared(eye.position)<4&&fov<=eye.fov*1.08&&fov>eye.fov*.52){
          // Keep the reflected skyline at a consistent bearing while the
          // camera bobs between snapshots. Only the nearest piles need parallax.
          uniforms.mirrorOffset.value.copy(eye.position).sub(point).multiplyScalar(.78);
          return;
        }
        uniforms.mirrorOffset.value.set(0,0,0);
        eye.position.copy(point);eye.lookAt(point.add(direction));
        eye.fov=fov;eye.updateProjectionMatrix();eye.updateMatrixWorld();
        projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
        saved.copy(direction);
        const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
        renderer.getClearColor(prevColor);
        try{
          renderer.setRenderTarget(atlas);
          renderer.setClearColor(0,0);
          if(!renderer.autoClear)renderer.clear();
          renderer.render(scene,eye);ready=true;
        }finally{
          renderer.setRenderTarget(previous);renderer.setClearColor(prevColor,alpha);
        }
      },
      dispose(){
        for(const mesh of keep){mesh.material.dispose();mesh.dispose()}
        atlas.dispose();
      }
    };
  }
  function create(scene,images,season,renderer){
    const T=THREE,obstacles=[],occluders=[],textures=[],pads=[];
    for(const a of [spots,posts,pools,flats])a.length=0;
    let seed=875295672;
    const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
    const pick=l=>l[Math.floor(random()*l.length)];
    function texture(img){
      const t=new T.Texture(img);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;
      t.needsUpdate=true;textures.push(t);return t;
    }
    const time={value:0},winter=season===3,autumn=season===2;
    const air=new T.Color([0xc6e0e4,0xa6cfe4,0xf1d3ad,0xc9d8e6][season]);
    scene.fog=new T.FogExp2(air,[.00054,.00048,.00051,.00059][season]);
    scene.add(new T.HemisphereLight(0xfff9ec,0xb2cabf,1.74));
    const sun=new T.DirectionalLight(autumn?0xffdda1:0xfff3d8,1.83);
    sun.position.set(-.66,.52,-.59).normalize();scene.add(sun);
    const pigment=Patina.texture(T,textures);
    const uniforms={grain:{value:pigment},t:time,pan:{value:texture(images.mountsky)},air:{value:air},sun:{value:sun.position}};
    const sky=new T.Mesh(new T.SphereGeometry(10,24,12),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms,
      vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position.z=gl_Position.w;}',
      fragmentShader:`uniform sampler2D pan,grain;uniform float t;uniform vec3 air,sun;varying vec3 ray;
        void main(){
          vec3 d=normalize(ray);
          float high=clamp(d.y,0.,1.);
          vec2 uv=vec2(.45+.31*d.x+.15*d.z,.623+.361*pow(high,.68));
          vec3 c=texture2D(pan,uv).rgb;
          vec2 cloud=d.xz/(.57+high);
          float thin=texture2D(grain,cloud*.89).r+.17*texture2D(grain,cloud*2.93).r;
          vec3 blue=mix(vec3(.30,.53,.79),vec3(.06,.25,.52),smoothstep(.01,.64,high));
          c=mix(air,blue*.56+c*vec3(.33,.41,.51),smoothstep(.004,.20,high));
          vec2 wisp=vec2(d.x*.71+d.z*.51,high*2.45)/(.35+high);
          float stratus=texture2D(grain,.53*wisp+.14*thin).r;
          c=mix(c,vec3(.97,.954,.925),.46*smoothstep(.45,.765,thin*.38+.64*stratus)*smoothstep(.013,.155,high));
          float r=length(d-sun);
          c+=vec3(1.,.78,.47)*(.47*exp(-r*4.)+.68*exp(-r*30.)+1.-smoothstep(.011,.013,r));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.frustumCulled=false;sky.renderOrder=6;scene.add(sky);
    const bough=texture(images.bough),hill=skyline(scene,T,pigment,bough,season);
    // A shared, stationary shore mask covers the park, not the whole city.
    // R = bank, G = shade, B = verge, A = inverse flower cover. The lake
    // and turf share this single lookup without a per-frame shadow map.
    function parkMask(){
      const c=document.createElement('canvas');c.width=960;c.height=1200;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height);
      ctx.setTransform(.6,0,0,.6,480,600);ctx.lineCap='round';ctx.lineJoin='round';
      function bands(lines,layers,color){
        ctx.beginPath();
        for(const line of lines){
          ctx.moveTo(...line[0]);
          for(let i=1;i<line.length;i++)ctx.lineTo(...line[i]);
        }
        for(const [width,amount] of layers){
          ctx.lineWidth=width;ctx.strokeStyle=color(amount);ctx.stroke();
        }
      }
      bands(edges,[[54,10],[40,28],[31,49],[24,74],[18,105],[13,135],[9,173],[6,208],[3,251]],
        r=>'rgb('+r+',0,0)');
      ctx.globalCompositeOperation='lighter';
      bands(roads,[[11,38],[8,66],[6,87],[4,56]],b=>'rgb(0,0,'+b+')');
      const brush=document.createElement('canvas');brush.width=brush.height=32;
      const g=brush.getContext('2d'),shade=g.createRadialGradient(16,16,0,16,16,16);
      shade.addColorStop(0,winter?'#006900':'#00a800');
      shade.addColorStop(.54,winter?'#003100':'#005d00');shade.addColorStop(1,'#000000');
      g.fillStyle=shade;g.fillRect(0,0,32,32);
      for(const o of obstacles)if(o.bark){
        // Cast along the sunlight, with a smaller patch at the trunk.
        const r=Math.max(3,Math.min(10,o.r*44));
        ctx.drawImage(brush,o.x-r*.41,o.z-r*.43,2*r,1.95*r);
        ctx.drawImage(brush,o.x-r*.43,o.z-r*.43,r*.86,r*.86);
      }
      // Retain the actual drifts of cosmos after the individual flower
      // cards leave the near-detail cells. Card depth encodes tile + 1.
      if(summer||autumn){
        const flower=g.createRadialGradient(16,16,0,16,16,16);
        flower.addColorStop(0,'#0009');flower.addColorStop(1,'#0000');
        g.clearRect(0,0,32,32);g.fillStyle=flower;g.fillRect(0,0,32,32);
        ctx.globalCompositeOperation='destination-out';
        for(const {k,items} of batches.values())if(k==='reed')for(const [matrix] of items){
          const m=matrix.elements;
          if(Math.abs(m[8]*m[8]+m[10]*m[10]-49)<.01)
            ctx.drawImage(brush,m[12]-2,m[14]-2,4,4);
        }
      }
      const t=new T.CanvasTexture(c);
      t.flipY=false;t.name='北雁湖 · 水际与林荫';textures.push(t);return t;
    }
    const parkLight={value:null};
    // Two wind scales break up reflected silhouettes; derivatives suppress
    // sparkle at the horizon. Wave coordinates stay fixed while zooming.
    const lakeSurface=new T.ShaderMaterial({
      uniforms:{...uniforms,parkLight,deep:{value:new T.Color([0x396762,0x326765,0x526d6b,0x396780][season])},
        mirrorView:{value:new T.Matrix4()},mirrorOffset:{value:new T.Vector3()},mirror:{value:null}},
      vertexShader:`varying vec3 p; varying vec4 uvMirror;uniform mat4 mirrorView;uniform vec3 mirrorOffset;
        void main(){
          p=(modelMatrix*vec4(position,1.)).xyz;
          uvMirror=mirrorView*vec4(p+mirrorOffset,1.);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec3 p; varying vec4 uvMirror;
        uniform sampler2D grain,mirror,parkLight;uniform float t;uniform vec3 air,sun,deep;
        void main(){
          vec3 view=cameraPosition-p;
          float r=length(view);
          vec3 d=view/r;
          vec2 q=vec2(p.x+.26*p.z,p.z-.26*p.x);
          vec2 wind=texture2D(grain,q*.006+vec2(.0009,.0018)*t).rg-.5;
          vec2 swell=texture2D(grain,q*vec2(.020,.042)+.08*wind.x+vec2(-.003,.012)*t).rg-.5;
          vec2 chop=texture2D(grain,q*vec2(.056,.13)+.041*swell.x+vec2(.008,-.042)*t).rg-.5;
          vec2 fleck=texture2D(grain,q*vec2(.127,.24)+.083*chop.x+vec2(-.022,.063)*t).rg-.5;
          float footprint=length(fwidth(q));
          float detail=1.-smoothstep(.22,3.4,footprint);
          vec2 rills=texture2D(grain,q.yx*vec2(.063,.016)+.035*swell.y+vec2(.012,-.002)*t,-1.28).rg-.5;
          vec2 nxy=.056*swell.yx+.071*chop+.043*fleck.yx+.031*wind+.092*rills;
          vec2 bed=texture2D(parkLight,.5+(p.xz+.72*wind+1.8*swell)/vec2(1600.,2000.)).rg;
          float shallows=smoothstep(.03,.93,bed.r+.16*wind.y);
          nxy*=vec2(1.,1.59)*(1.-.32*shallows);
          vec3 n=normalize(vec3(nxy.x,1.,nxy.y));
          float incidence=clamp(dot(n,d),0.,1.);
          vec3 reflected=reflect(-d,n);
          float face=clamp(.24+reflected.y*2.7,0.,1.);
          vec3 sky=mix(vec3(.175,.335,.50),vec3(.45,.656,.886),face);
          vec2 uv=.5+.5*uvMirror.xy/max(.01,uvMirror.w);
          float weight=smoothstep(0.,.087,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
          vec4 shore=texture2D(mirror,uv+nxy*vec2(.24,.57)*(.28+.72*detail));
          vec3 tint=deep*(1.+.44*wind.x+.20*swell.x);
          // Submerged silt and weeds become visible at steep viewing angles.
          vec3 shallowsTint=mix(vec3(.043,.135,.087),vec3(.205,.239,.108),
            smoothstep(-.22,.23,wind.x+.34*chop.y+.39*swell.y));
          tint=mix(tint,shallowsTint,shallows*(.24+.74*incidence));
          vec3 water=mix(tint,sky,.102+.61*pow(1.-incidence,3.6));
          water=mix(water,vec3(.041,.158,.184)+.057*wind.x,.59*smoothstep(48.,460.,r)*(1.-shallows));
          float sheen=weight*(.19+.61*pow(1.-incidence,2.15));
          water=water*(1.-sheen*shore.a)+sheen*shore.rgb;
          water*=1.-.18*bed.g-.16*smoothstep(.73,1.,bed.r);
          water*=.97+(.16*chop.x+.19*fleck.x+.19*wind.y+.28*rills.y)*detail;
          float sunspot=max(0.,dot(reflected,sun));
          water+=vec3(1.,.86,.62)*(.43*pow(sunspot,14.)+1.45*pow(sunspot,265.));
          water+=vec3(.59,.74,.91)*smoothstep(.045,.092,nxy.y+.32*nxy.x)*detail*.37;
          gl_FragColor=vec4(mix(water,air,.16*smoothstep(220.,1500.,r)),1.);
          #include <colorspace_fragment>
        }`
    });
    const soil=texture(images['soil-small']);
    const summer=season===1;
    // Shade, new growth and sun-cured tips change independently. Pick the
    // palette once per scene, keeping the fragment shader shared year-round.
    const [grassRoot,grassTip,leafLitter,dampBank]=[
      [0x53833f,0xb2c965,0x867248,0x60783a],
      [0x316b40,0x93ab4f,0x776442,0x416539],
      [0x66733c,0xc6a750,0xaf6935,0x79733d],
      [0x776847,0xbfa675,0x89603c,0x766943]
    ][season].map(color=>({value:new T.Color(color)}));
    // Match roads and verges to the ground. At several kilometres a
    // separate white fog layer otherwise cuts straight across the skyline.
    const districtFog=`
        #ifdef FOG_EXP2
          float d=fogDensity*vFogDepth;
          float haze=(1.-exp(-d*d))*mix(.53,1.,smoothstep(3350.,5700.,vFogDepth));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze);
        #else
          #include <fog_fragment>
        #endif`;
    const grass=new T.MeshLambertMaterial({map:soil});
    grass.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{grain:{value:pigment},parkLight,grassRoot,grassTip,leafLitter,dampBank});
      s.fragmentShader='uniform vec3 grassRoot,grassTip,leafLitter,dampBank;uniform sampler2D grain,parkLight;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        vec2 landXZ=vMapUv*7.;
        vec4 mask=texture2D(parkLight,.5+landXZ/vec2(1600.,2000.));
        // Rotate each frequency away from the square UV grid. Warp the
        // finer layers by broader ones to break up repeating motifs.
        vec2 field=texture2D(grain,mat2(.0019,.0011,-.0011,.0019)*landXZ).rg-.5;
        vec2 tuft=texture2D(grain,mat2(.013,-.009,.009,.013)*landXZ+.46*field.r).rg-.5;
        vec3 matting=texture2D(grain,mat2(.082,.052,-.052,.082)*landXZ+.24*tuft.r).rgb-.5;
        vec2 blade=texture2D(grain,mat2(.32,-.19,.19,.32)*landXZ+.18*matting.r).gb-.5;
        vec3 soil=texture2D(map,vMapUv*2.16+matting.r*.17).rgb;
        float sunlit=smoothstep(-.23,.26,.65*field.r+.64*tuft.r+.44*field.g+.49*matting.r);
        vec3 turf=mix(grassRoot,grassTip,.13+.72*sunlit);
        turf=mix(turf,dampBank,.78*mask.r);
        float dry=tuft.g*.47+matting.r*.53+matting.g*.36+blade.y*.21;
        float verge=smoothstep(.09,.85,mask.b+dry*.43);
        float fallen=smoothstep(.32,.87,mask.g+dry*1.07);
        turf=mix(turf,leafLitter*(.54+soil*2.9),fallen*.72);
        turf=mix(turf,vec3(.295,.211,.112)+soil*.84,verge*.69);
        float bloom=(1.-mask.a)*(1.-verge);
        turf=mix(turf,vec3(.91,.33,.038),bloom*clamp(.55+dry,.17,1.));
        float dapple=mask.g*(.44+.6*matting.r+.39*tuft.g);
        float relief=1.+.43*tuft.g+.41*matting.g+.28*matting.b+.39*blade.x+.6*blade.y;
        diffuseColor.rgb*=(turf*max(.36,relief)+soil*.14)*(1.-dapple);`).replace('#include <fog_fragment>',districtFog);
    };
    // Cut holes in one continuous ground surface, then restore the three islands.
    function surface(ring,holes,water=false){
      const vec=l=>l.slice(0,-1).map(([x,z])=>new T.Vector2(x,z));
      const a=vec(ring),h=holes.map(vec),tri=T.ShapeUtils.triangulateShape(a,h);
      const pts=a.concat(...h),g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(p=>[p.x,water?0:grade,p.y]),3));
      g.setAttribute('uv',new T.Float32BufferAttribute(pts.flatMap(p=>[p.x/7,p.y/7]),2));
      g.setIndex(tri.flatMap(([i,j,k])=>[k,j,i]));g.computeVertexNormals();
      const m=new T.Mesh(g,water?lakeSurface:grass);
      m.name=water?'北雁湖 · 风纹':'北雁湖 · 草甸';scene.add(m);
    }
    surface([[-6600,-6600],[6600,-6600],[6600,6600],[-6600,6600],[-6600,-6600]],G.pools);
    for(const island of G.islands)surface(island,[]);
    G.pools.forEach((l,i)=>surface(l,i?[]:G.islands,true));


    // Only non-flat triangles need to be drawn over the original shoreline cut.
    {
      const heights=groundGrid(),pos=[],uv=[],tri=[],vertices=new Map();
      function vertex(k){
        if(vertices.has(k))return vertices.get(k);
        const x=(k%nx-mx)*step,z=(Math.floor(k/nx)-mz)*step,i=pos.length/3;
        pos.push(x,grade+heights[k],z);uv.push(x/7,z/7);vertices.set(k,i);
        return i;
      }
      for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){
        const k=j*nx+i;
        if(heights[k]||heights[k+nx]||heights[k+1])tri.push(vertex(k),vertex(k+nx),vertex(k+1));
        if(heights[k+nx]||heights[k+nx+1]||heights[k+1])tri.push(vertex(k+nx),vertex(k+nx+1),vertex(k+1));
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(tri);g.computeVertexNormals();
      const berms=new T.Mesh(g,grass);berms.name='北雁湖 · 林下缓坡';scene.add(berms);
    }

    // Batch by material. Detailed trim, branches and piles live only in
    // nearby cells, with permanent silhouettes on the opposite bank.
    const solid=new T.MeshLambertMaterial(),cube=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(.5,0);
    const pole=new T.CylinderGeometry(.27,.56,1,6),card=new T.PlaneGeometry();
    // Bend the low forks and narrow their tips in the shared geometry.
    // An open, two-stage limb uses 16 triangles; the old pole used 24.
    const limb=new T.CylinderGeometry(.14,.67,1,4,2,true);
    const limbP=limb.attributes.position;
    for(let i=0;i<limbP.count;i++)if(Math.abs(limbP.getY(i))<.01){
      limbP.setXYZ(i,limbP.getX(i)-.43,.008,limbP.getZ(i)+.38);
    }
    limb.computeVertexNormals();
    // The local -Z edge faces up when a limb is tilted out from the trunk.
    // Interpolate along that edge between the tip and the bent middle ring.
    const tip=new T.Vector3().fromBufferAttribute(limbP,2);
    const fork=new T.Vector3().fromBufferAttribute(limbP,7);
    const perchPoint=tip.lerp(fork,(tip.y-.27)/(tip.y-fork.y));
    // A folded fan in close foliage catches light on two faces. Keep
    // the two-triangle silhouette for the distant and reflected canopy.
    const fan=new T.PlaneGeometry(1,1,2,1);
    const fanP=fan.attributes.position;
    for(let i=0;i<fanP.count;i++){
      const u=fanP.getX(i),v=fanP.getY(i);
      // The bough joins its parent at (0.456,0.203) in this texture.
      fanP.setXYZ(i,u+.044,v+.304-.16*Math.abs(u),Math.abs(u)*.68-.03);
    }
    fan.computeVertexNormals();
    const leaves=new T.MeshLambertMaterial({map:bough,side:T.DoubleSide,alphaTest:.4});
    leaves.onBeforeCompile=s=>{
      gladeBranches(s,scene,'crown',false,season);
      if(!winter)return;
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        vec4 foliage=texture2D(map,vMapUv);
        // Red-biased instance colours denote deciduous crowns. Preserve
        // cooler evergreen groups, let more daylight through bare branches.
        float dry=step(vColor.g+.03,vColor.r);
        float wood=dot(foliage.rgb,vec3(.23,.68,.09));
        diffuseColor.rgb*=mix(foliage.rgb,vec3(wood*1.27,wood*.94,wood*.74),dry);
        diffuseColor.a*=foliage.a*(1.-.22*dry);`);
    };
    const brush=document.createElement('canvas');brush.width=brush.height=64;
    const ctx=brush.getContext('2d'),fade=ctx.createRadialGradient(32,32,2,32,32,32);
    fade.addColorStop(0,'#1423109c');fade.addColorStop(1,'#14231000');ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
    const shade=new T.MeshBasicMaterial({map:texture(brush),transparent:true,depthWrite:false});
    const batches=new Map(),dummy=new T.Object3D(),near=[],lensSamples=[];
    // Preserve narrow silhouettes against the water even in telephoto frames.
    // The distant crossed planes use just four triangles per bole.
    const farPole=new T.BufferGeometry();
    farPole.setAttribute('position',new T.Float32BufferAttribute([
      -.54,-.5,0,.54,-.5,0,.35,.5,0,-.35,.5,0,
      0,-.5,-.54,0,-.5,.54,0,.5,.35,0,.5,-.35
    ],3));
    farPole.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);farPole.computeVertexNormals();
    const stem=new T.MeshLambertMaterial({side:T.DoubleSide});
    stem.onBeforeCompile=s=>{
      s.uniforms.grain={value:pigment};
      s.vertexShader='varying vec3 stemPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        stemPos=(instanceMatrix*vec4(position,1.)).xyz;`);
      s.fragmentShader='uniform sampler2D grain;varying vec3 stemPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvBark=stemPos.xz*1.54+stemPos.y*.066;
        vec2 grooves=texture2D(grain,uvBark).rg;
        diffuseColor.rgb*=(.47+.67*grooves.r+.42*grooves.g)*(.49+.51*smoothstep(.7,2.1,stemPos.y));`);
    };
    // A leaf mask across the paved path is cheaper than a shadow map
    // covering kilometres of shoreline. Keep it in the near detail cells.
    const dapple=new T.MeshBasicMaterial({map:bough,opacity:.46,color:0x344044,transparent:true,depthWrite:false});
    dapple.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor.a*=texture2D(map,vMapUv).a;');
    };
    const forms={dapple:[card,dapple],block:[cube,solid],stone:[rock,solid],trunk:[pole,solid],leaf:[card,leaves],shadow:[card,shade],
      detail:[cube,solid],branch:[pole,stem],limb:[limb,stem],bud:[fan,leaves],reed:[card,bankSprays(T,season,texture)],
      ...(winter?{}:lilies(T,texture))};
    function put(k,x,y,z,w,h,d,color,yaw=0,tilt=0,roll=0,local=false){
      if(k==='trunk'||k==='leaf'||k==='bud'||k==='limb'||k==='needle'||k==='reed')y+=rise(x,z);
      // Soft ground shadows on slopes come from the baked tree mask.
      if((k==='dapple'||k==='shadow')&&rise(x,z)>.005)return;
      const span=local?160:k==='city'?960:k==='leaf'||k==='block'?448:288;
      const i=Math.floor(x/span),j=Math.floor(z/span),key=k+i+'/'+j;
      if(!batches.has(key))batches.set(key,{k,local,x:(i+.5)*span,z:(j+.5)*span,items:[]});
      dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
      // A cypress spray banks around the branch's long axis before its
      // elevation and bearing are set, so the midrib follows the wood.
      dummy.rotation.set(tilt,yaw,roll,k==='needle'?'YZX':'YXZ');dummy.updateMatrix();
      batches.get(key).items.push([dummy.matrix.clone(),color]);
    }
    function box(x,y,z,w,h,d,tint,ry=0,tilt=0,local=false){
      put(local?'detail':'block',x,y,z,w,h,d,tint,ry,tilt,0,local);
    }
    function shadow(x,z,w,h=w,y=grade+.03){
      put('shadow',x,y,z,w,h,1,0xffffff,0,-PI/2,0,true);
    }
    // Keep the bank lip fixed to the water polygon. Break the sloping
    // face into a grassy shoulder, damp earth and a submerged gravel toe.
    const gravel=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    gravel.onBeforeCompile=s=>{
      s.uniforms.grain={value:pigment};
      s.vertexShader='varying vec3 bank;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n bank=position;');
      s.fragmentShader='varying vec3 bank;uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 dry=texture2D(grain,bank.xz*.086).rg-.5;
        diffuseColor.rgb*=(.79+.48*dry.x+.38*dry.y)*(.55+.45*smoothstep(.04,.41,bank.y+dry.x*.26));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.079,.122,.038),smoothstep(.46,.85,bank.y+.82*dry.x));`);
    };
    for(const line of edges){
      const pos=[],col=[],idx=[];
      const border=[];
      for(let j=1;j<line.length;j++){
        const [x,z]=line[j-1],[u,v]=line[j],n=Math.ceil(hypot(u-x,v-z)/4.8);
        for(let k=0;k<n;k++)border.push([x+(u-x)*k/n,z+(v-z)*k/n]);
      }
      const count=border.length;
      for(let j=0;j<count;j++){
        const [x,z]=border[j],prev=border[(j+count-1)%count],next=border[(j+1)%count];
        let a=atan2(next[1]-prev[1],next[0]-prev[0]);
        if(!wet(x-sin(a)*.65,z+cos(a)*.65))a+=PI;
        const wave=.5*sin(x*.41+z*.11)+.5*cos(z*.53-x*.28);
        const w=1.41+.39*wave,ex=-sin(a)*w,ez=cos(a)*w;
        const dry=.5+.26*sin(x*.153+z*.06)+.24*cos(z*.24-x*.14);
        pos.push(x,grade,z,x+.45*ex,.51+.125*wave,z+.45*ez,x+ex,.086+.054*wave,z+ez,x+1.09*ex,-.12,z+1.09*ez);
        col.push(.125,.165,.059,.118+dry*.15,.122+.116*dry,.048+.086*dry,
          .105+dry*.08,.096+dry*.073,.059+dry*.053,.07,.072,.053);
        const k=j*4,l=(j+1)%count*4;
        for(let s=0;s<3;s++)idx.push(k+s,k+s+1,l+s,l+s,k+s+1,l+s+1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);
      scene.add(new T.Mesh(geo,gravel));
    }
    // Draw a fine aggregate on the greenway and grain on the timber runs.
    solid.onBeforeCompile=s=>{
      s.uniforms.grain={value:pigment};
      s.vertexShader='varying vec3 metres;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        metres=position;
        #ifdef USE_INSTANCING
          metres=(instanceMatrix*vec4(position,1.)).xyz;
        #endif`);
      s.fragmentShader='varying vec3 metres;uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 pos=metres.xz+metres.y*.38;
        vec3 speck=texture2D(grain,pos*.32).rgb-.5;
        diffuseColor.rgb*=1.+dot(speck,vec3(.19,.38,.11));`);
    };
    const iron=0x394345,cedar=0x825337,pale=0xad835e,limestone=0xbab6ad;
    // A single mipmapped plank surface. Thin geometric seams shimmer at a distance.
    const boards=document.createElement('canvas');boards.width=512;boards.height=256;
    const planks=boards.getContext('2d');
    planks.fillStyle='#49392e';planks.fillRect(0,0,512,256);
    for(let i=0;i<8;i++){
      const y=i*32;
      planks.fillStyle=['#a8815e','#98775a','#ab8969','#9e795b','#ad8763'][i%5];
      planks.fillRect(0,y+1,512,31);planks.fillStyle='#ffe6c24b';planks.fillRect(0,y+1,512,1);
      for(let j=0;j<80;j++){
        planks.fillStyle=j%2?'#48231718':'#fffcd410';
        planks.fillRect((31*j+37*i)%512,y+2+(17*j)%28,13+(43*j)%137,.6);
      }
      for(const x of [18,494])for(const b of [9,23]){
        planks.fillStyle='#674e3b';planks.fillRect(x,y+b,3,3);
        planks.fillStyle='#e4dbc2';planks.fillRect(x,y+b,2,1);
      }
    }
    const boardTex=texture(boards);boardTex.anisotropy=4;
    const timberPos=[],timberUV=[],timberIndex=[];
    function timberTop(x,z,w,d,a,y){
      const i=timberPos.length/3;
      for(const v of [-.5,.5])for(const u of [-.5,.5]){
        timberPos.push(x+u*w*cos(a)+v*d*sin(a),y,z-u*w*sin(a)+v*d*cos(a));
        timberUV.push(u+.5,(v+.5)*d/1.84);
      }
      timberIndex.push(i,i+2,i+1,i+1,i+2,i+3);
    }
    function rail(x,z,u,v,y=grade,bridge=false){
      const d=hypot(u-x,v-z),a=atan2(u-x,v-z),n=Math.ceil(d/2.1);
      const p=(x+u)/2,q=(z+v)/2;
      box(p,y+1.1,q,.15,.093,d+.1,bridge?pale:cedar,a);
      box(p,y+.116,q,.132,.128,d,iron,a,0,true);
      for(const b of [.37,.66,.94])box(p,y+b,q,.046,.04,d,iron,a,0,true);
      for(let i=0;i<=n;i++){
        const s=x+(u-x)*i/n,t=z+(v-z)*i/n;
        box(s,y+.545,t,.096,1.03,.106,iron,a,0,true);
        box(s,y+.115,t,.187,.12,.177,iron,a,0,true);
        if(i%2===0||i===n)box(s,.18,t,.235,1.22,.235,0x49423b,a);
        if(bridge&&(!i||i===n)){
          box(s,y+.62,t,.23,1.22,.23,cedar,a);
          box(s,y+1.23,t,.25,.07,.25,iron,a,0,true);
          box(s,y+1.15,t,.24,.06,.24,0xe6d4b0,a,0,true);
        }
      }
    }
    // Build one continuous cross-section through each turn, including the
    // transition from the dam to the two-colour northern greenway.
    const ways=[],tints=[],stoneUV=[],pig=new T.Color(),pavers=[],paverUV=[];
    function pave(line,main,id,closed=main){
      const n=line.length-(closed?1:0),smooth=[];
      const dir=([x,z],[u,v])=>{const d=hypot(u-x,v-z);return [(u-x)/d,(v-z)/d,d]};
      for(let i=0;i<n;i++){
        const [x,z]=line[i];
        const point=(x,z)=>smooth.push([x,z,i]);
        if(!closed&&(!i||i===n-1)){point(x,z);continue}
        const [a,b,m]=dir(line[(i+n-1)%n],line[i]),[c,d,l]=dir(line[i],line[(i+1)%n]);
        const trim=Math.min(m*.38,l*.38,main?6:3.2,2.9/(hypot(a-c,b-d)||1));
        const turn=a*c+b*d;
        // Preserve short kinks when an arc would fold its inside kerb over itself.
        if(turn>.973||trim*(1+turn)<(main?5.6:3.9)*Math.sqrt((1-turn)/2)){point(x,z);continue}
        for(let j=0;j<=4;j++){
          const t=j*.25;
          point(x+trim*(c*t*t-a*(1-t)**2),z+trim*(d*t*t-b*(1-t)**2));
        }
      }
      const count=smooth.length;
      const rows=smooth.map(([x,z],i)=>{
        const prev=(closed||i?smooth[(i+count-1)%count]:null);
        const next=(closed||i+1<count?smooth[(i+1)%count]:null);
        const [a,b]=prev?dir(prev,[x,z]):dir([x,z],next);
        const [c,d]=next?dir([x,z],next):[a,b];
        const k=1/Math.max(1,1+a*c+b*d);
        return [x,z,(b+d)*k,-(a+c)*k];
      });
      const width=main?2.7:1.85,y=grade+(closed?.025:.009+.0004*id);
      let metres=0;
      for(let i=0;i<count-(closed?0:1);i++){
        const a=rows[i],b=rows[(i+1)%count],run=main&&smooth[i][2]>=132;
        const span=hypot(b[0]-a[0],b[1]-a[1]);
        const strip=(lo,hi,color)=>{
          pig.setHex(color);
          for(const j of [0,1,2,1,3,2]){
            const [x,z,s,t]=j%2?b:a,u=j<2?lo:hi;
            const arc=metres+(j%2?span:0);
            if(id===3){
              pavers.push(x+s*u,y,z+t*u);paverUV.push(u,arc);
            }else{
              ways.push(x+s*u,y,z+t*u);tints.push(pig.r,pig.g,pig.b);
              // Keep width and joint spacing constant across every triangle.
              stoneUV.push(u,arc,width,color===limestone?.96:run?0:main?3.6:1.48);
            }
          }
        };
        if(id===3){
          strip(-width,width,0xffffff);metres+=span;
          continue;
        }
        const edge=width-.143;
        strip(-width,-edge,limestone);
        if(run){
          strip(-edge,-.895,0x9e483f);strip(-.895,-.835,0xeee2cd);strip(-.835,edge,0x5c5e60);
        }else strip(-edge,edge,main?0xa5a298:0xc3b59d);
        strip(edge,width,limestone);
        metres+=span;
      }
    }
    // The two surveyed approaches at the northwest gate share one paved entrance.
    pave([ring.at(-1),[-401,-946]],true,15,false);
    pave(ring.slice(0,-1).concat(G.paths[15].slice(1)),true,0);
    roads.forEach((l,id)=>{
      const bridge=G.bridges.includes(id);
      if(!id||id===15)return;
      const deck=timber(id,l.length-1);
      if(!bridge&&l.length>(deck?2:1))pave(deck?l.slice(0,-1):l,false,id);
      if(!deck)return;
      const [x,z]=bridge?l[0]:l.at(-2),[u,v]=l.at(-1);
      const d=hypot(u-x,v-z),a=atan2(u-x,v-z),m=(x+u)/2,n=(z+v)/2;
      box(m,grade-.086,n,3.8,.25,d+.34,cedar,a);
      timberTop(m,n,3.8,d+.34,a,grade+.045);
      for(const sign of [-1,1]){
        const f=sign*1.81*cos(a),g=-sign*1.81*sin(a);
        // Clip each handrail at its actual point of entry on the rectangular deck.
        const end=bridge?0:Math.min((5+Math.sign(u-x)*f)/Math.abs(sin(a)),(3.6+Math.sign(v-z)*g)/Math.abs(cos(a)));
        box(m+f,.565,n+g,.16,.34,d,iron,a);
        rail(x+f,z+g,u+f-end*sin(a),v+g-end*cos(a),grade,bridge);
      }
      if(bridge){
        for(let k=1;k<d;k+=4.12)box(x+k*sin(a),.46,z+k*cos(a),4.05,.24,.34,0x6f726d,a);
        for(const [p,q] of [[x,z],[u,v]])box(p,.32,q,4.15,.94,.85,0x938f80,a);
      }
    });
    const paving=new T.BufferGeometry();
    paving.setAttribute('position',new T.Float32BufferAttribute(ways,3));
    paving.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    paving.setAttribute('laneData',new T.Float32BufferAttribute(stoneUV,4));
    paving.computeVertexNormals();
    const asphalt=new T.MeshLambertMaterial({vertexColors:true});
    asphalt.onBeforeCompile=s=>{
      s.uniforms.grain={value:pigment};
      s.vertexShader='attribute vec4 laneData; varying vec4 lane; varying vec2 groundPos;\n'+
        s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n lane=laneData; groundPos=position.xz;');
      s.fragmentShader='uniform sampler2D grain; varying vec4 lane; varying vec2 groundPos;\n'+
        s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec4 grit=texture2D(grain,groundPos*.64)-.5;
        vec2 dust=texture2D(grain,lane.xy*vec2(.21,.073)).rg-.5;
        float edge=lane.z-abs(lane.x);
        float shoulder=1.-smoothstep(.1,.56,edge+.15*dust.x);
        float kerb=step(.5,lane.w)-step(1.,lane.w);
        float apron=1.-smoothstep(.002,.026,abs(edge-.143));
        // Narrow joints across the kerb and promenade, never the rubber track.
        // Fade the recess and bevel when their width falls below one pixel.
        float spacing=max(lane.w,.96);
        float joint=abs(fract(lane.y/spacing+.5)-.5)*spacing;
        float aa=min(.25,fwidth(lane.y));
        float cut=(1.-smoothstep(.005,.015+aa,joint))*.027/(.027+aa)*step(.5,lane.w);
        float wear=dot(grit.ga,vec2(.54,.31))+.22*grit.r+.28*dust.x+.16*dust.y;
        diffuseColor.rgb*=1.+wear-.34*cut-.23*apron+shoulder*(.39*kerb-.21);
      `);
    };
    scene.add(new T.Mesh(paving,asphalt));
    // The cypress loop beside the lily pond uses broken flagstones. Bake one
    // seamless tile at creation so the fragment shader never searches for cells.
    function stonePath(){
      const slab=document.createElement('canvas');slab.width=slab.height=512;
      const pen=slab.getContext('2d'),size=9,scale=slab.width/size;
      let state=1510411869;
      const rnd=()=>(state=Math.imul(1664525,state)+1013904223>>>0)/4294967296;
      const sites=Array.from({length:size*size},(_,i)=>
        [i%size+.06+.88*rnd(),Math.floor(i/size)+.06+.88*rnd()]).filter(()=>rnd()>.095);
      const earth=['#505936','#485131','#5b4b32','#564d43'][season];
      pen.fillStyle=earth;pen.fillRect(0,0,512,512);
      pen.lineJoin='round';
      for(const [x,z] of sites){
        let shape=[[-2,-2],[2,-2],[2,2],[-2,2]];
        for(const [u,v] of sites){
          const a=u-x-size*Math.round((u-x)/size),b=v-z-size*Math.round((v-z)/size);
          const half=(a*a+b*b)*.5;
          if(!half||half>5)continue;
          const clip=[];
          for(let i=0;i<shape.length;i++){
            const [s,t]=shape[i],[p,q]=shape[(i+1)%shape.length];
            const h=a*s+b*t-half,k=a*p+b*q-half;
            if(h<=0)clip.push([s,t]);
            if((h<0)!==(k<0))clip.push([s+(p-s)*h/(h-k),t+(q-t)*h/(h-k)]);
          }
          shape=clip;
        }
        const grey=138+Math.floor(39*rnd()),warm=Math.floor(16*rnd())-6;
        const shade=k=>'rgb('+(grey+warm+k)+','+(grey+k)+','+(grey-4-warm+k)+')';
        const grout=.66+1.14*rnd(),tilt=18*rnd()-9;
        for(const i of [-size,0,size])for(const j of [-size,0,size]){
          if(x+i< -1.6||x+i>size+1.6||z+j< -1.6||z+j>size+1.6)continue;
          const cx=(x+i)*scale,cy=(z+j)*scale;
          const face=pen.createLinearGradient(cx-26,cy-17,cx+28,cy+24);
          face.addColorStop(0,shade(-tilt));face.addColorStop(.7,shade(tilt));
          face.addColorStop(1,shade(tilt-11));
          pen.beginPath();
          for(const [s,t] of shape)pen.lineTo(cx+.986*s*scale,cy+.986*t*scale);
          pen.closePath();pen.fillStyle=face;pen.fill();
          pen.lineWidth=grout+4.4;pen.strokeStyle='#38312938';pen.stroke();
          pen.lineWidth=grout+1.5;pen.strokeStyle='#eadbc86b';pen.stroke();
          pen.lineWidth=grout;pen.strokeStyle=earth;pen.stroke();
        }
      }
      // Fallen cypress sprays occupy the tile's spare alpha channel. The
      // shader collects them at the verges without another pass or sampler.
      if(autumn||winter){
        pen.globalCompositeOperation='destination-out';
        pen.strokeStyle='#000c';
        for(let i=0;i<(autumn?81:37);i++){
          const x=rnd()*512,y=rnd()*512;
          for(let j=0;j<4;j++){
            const u=(x+24*rnd())%512,v=(y+24*rnd())%512;
            const a=rnd()*PI*2,l=5+8*rnd(),p=cos(a),q=sin(a);
            pen.lineWidth=1.2;pen.beginPath();pen.moveTo(u,v);pen.lineTo(u+l*p,v+l*q);
            for(let n=1;n<l-1;n+=1.5){
              const w=n*(l-n)*.093;
              pen.moveTo(u+n*p,v+n*q);pen.lineTo(u+(n+2)*p-w*q,v+(n+2)*q+w*p);
              pen.moveTo(u+n*p,v+n*q);pen.lineTo(u+(n+2)*p+w*q,v+(n+2)*q-w*p);
            }
            pen.stroke();
          }
        }
      }
      const stones=texture(slab);stones.anisotropy=4;
      const m=new T.MeshLambertMaterial({map:stones});
      m.onBeforeCompile=s=>{
        s.uniforms.dust={value:pigment};
        s.uniforms.jointTint={value:new T.Color(earth)};
        s.uniforms.needleTint={value:new T.Color(winter?0x956341:0xc56b2d)};
        s.vertexShader='varying vec2 stonePos;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n stonePos=position.xz;');
        s.fragmentShader='uniform sampler2D dust;uniform vec3 jointTint,needleTint;varying vec2 stonePos;\n'+s.fragmentShader.replace('#include <map_fragment>',`
          vec4 grit=texture2D(dust,stonePos*.58)-.5;
          vec3 wear=texture2D(dust,stonePos*.094).rgb-.5;
          float side=abs(vMapUv.x)+.47*wear.r+.17*grit.g;
          vec2 tc=mat2(.122,-.065,.052,.168)*stonePos+.018*wear.rb+.003*grit.rg;
          vec4 slab=texture2D(map,tc);
          if(side>1.52)discard;
          float verge=smoothstep(.78,1.58,side);
          float soil=(1.-smoothstep(.064,.18,slab.g))*.66+verge*.43;
          vec3 flag=mix(slab.rgb,jointTint,min(1.,soil)*smoothstep(-.28,.18,wear.g+grit.r));
          float litter=(1.-slab.a)*(.36+.93*verge);
          flag=mix(flag,needleTint*(1.+wear.r),min(1.,litter));
          diffuseColor.rgb*=flag*(.96+grit.g*.44+grit.a*.13+wear.r*.37+.24*grit.r);
          diffuseColor.rgb*=1.-.35*verge;
        `);
      };
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pavers,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(paverUV,2));g.computeVertexNormals();
      const mesh=new T.Mesh(g,m);mesh.name='北雁湖 · 杉林石径';scene.add(mesh);
    }
    stonePath();
    for(const [i,[x,z]] of decks.entries()){
      box(x,grade-.114,z,10,.31,7.2,cedar);
      timberTop(x,z,10,7.2,0,grade+.052);
      const [u,v]=spurs[i].at(-2),length=hypot(x-u,z-v),sx=(u-x)/length,sz=(v-z)/length;
      // On oblique approaches the opening can span two adjoining sides.
      function edgeRail(px,pz,qx,qz,front){
        const p=px*sz-pz*sx,q=qx*sz-qz*sx;
        if(!front||Math.min(p,q)>1.81||Math.max(p,q)<-1.81){rail(x+px,z+pz,x+qx,z+qz);return}
        for(const [a,b,k] of [[px,pz,p],[qx,qz,q]]){
          if(Math.abs(k)<=1.81)continue;
          const t=(Math.sign(k)*1.81-p)/(q-p);
          rail(x+a,z+b,x+px+t*(qx-px),z+pz+t*(qz-pz));
        }
      }
      for(const sign of [-1,1]){
        edgeRail(5*sign,-3.6,5*sign,3.6,sx*sign>0);
        edgeRail(-5,3.6*sign,5,3.6*sign,sz*sign>0);
        box(x,.49,z+sign*3.1,10,.25,.32,iron);
      }
      for(const side of [-1,1])for(const a of [-4,0,4])box(x+a,.18,z+side*3.1,.32,1.28,.32,iron);
      if(i===2||i===3||i===6){
        // Timber shelter, deep eaves, braced columns and slatted viewing screens.
        box(x,4.61,z,10.82,.14,.25,iron);
        for(const sign of [-1,1]){
          for(const end of [-1,1]){
            const cx=x+4*end,cz=z+sign*2.6;
            box(cx,2.31,cz,.24,3.06,.24,cedar);
            box(cx,1,cz,.34,.42,.34,iron,0,0,true);
            put('detail',cx-.48*end,3.31,cz,.147,1.3,.147,pale,0,0,end*.82,true);
            obstacles.push({x:cx,z:cz,r:.18});
          }
          box(x,4.16,z+sign*1.8,10.61,.2,3.77,0x3e4c4e,0,sign*.22);
          box(x,3.74,z+sign*3.61,10.7,.158,.13,iron);
          for(let k=-6;k<=6;k++){
            box(x+k*.812,3.98,z+sign*1.79,.12,.18,3.7,cedar,0,sign*.22,true);
            box(x+k*.812,4.267,z+sign*1.8,.037,.04,3.75,0x637171,0,sign*.22,true);
          }
          box(x,3.69,z+sign*2.6,9.65,.23,.22,pale);
          for(let k=-7;k<=7;k++)if(i===2||Math.abs(k)>=5)box(x+k*.503,2.98,z+sign*2.6,.095,1.34,.14,cedar,0,0,true);
          // Bench setback leaves the centre and both approach axes clear.
          if(i!==2&&sign<0)continue;
          for(const b of [-1,1])box(x+b*1.17,1.04,z+sign*2.31,.12,.5,.46,iron,0,0,true);
          for(let b=-1;b<=1;b++)box(x,1.31,z+sign*(2.31+b*.16),3.35,.068,.145,pale,0,0,true);
          for(const b of [-1.4,-.7,0,.7,1.4])obstacles.push({x:x+b,z:z+sign*2.31,r:.245});
        }
        if(i===2){
          // East-facing hide. Keep the wide eye-level slit clear in both poses.
          for(const sign of [-1,1])for(let k=0;k<6;k++)
            box(x+4,2.3,z+sign*(1.8+k*.12),.115,2.91,.094,cedar,0,0,true);
          for(let k=0;k<6;k++)for(const y of [1.01,3.014])
            box(x+4,y+.15*k,z,.12,.136,3.56,pale,0,0,true);
          box(x+3.9,1.84,z,.36,.081,3.64,cedar);
          for(let k=-3;k<=3;k++)obstacles.push({x:x+4,z:z+.61*k,r:.21});
        }
        shadow(x,z,13,9,grade+.066);
      }
    }
    const planking=new T.BufferGeometry();
    planking.setAttribute('position',new T.Float32BufferAttribute(timberPos,3));
    planking.setAttribute('uv',new T.Float32BufferAttribute(timberUV,2));
    planking.setIndex(timberIndex);planking.computeVertexNormals();
    scene.add(new T.Mesh(planking,new T.MeshLambertMaterial({map:boardTex})));
    // A low, split granite outcrop at the north gate. The characters face
    // people arriving from the street, framed by the orange flower beds.
    function marker(){
      const x=-184,z=-943,ledge=new T.Shape();
      const outline=[[-3.48,0],[-3.39,.86],[-3.18,1.44],[-2.55,1.65],[-1.05,2.07],
        [-.25,2.08],[.22,1.93],[1.02,1.9],[1.83,1.64],[2.62,1.48],[3.18,.92],[3.42,.08]];
      ledge.moveTo(...outline[0]);for(const p of outline.slice(1))ledge.lineTo(...p);ledge.closePath();
      const block=new T.ExtrudeGeometry(ledge,{depth:1.36,bevelSize:.19,bevelThickness:.25,bevelSegments:2});
      const granite=new T.MeshLambertMaterial({color:0xb6ad99});
      granite.onBeforeCompile=s=>{
        s.uniforms.rock={value:pigment};
        s.vertexShader='varying vec3 rest;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          rest=position;`);
        s.fragmentShader='varying vec3 rest;uniform sampler2D rock;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 p=vec2(rest.x+.38*rest.z,rest.y+.2*rest.x+rest.z);
          vec3 grit=texture2D(rock,p*.29).rgb-.5;
          float lichen=texture2D(rock,p*.065).r;
          diffuseColor.rgb*=(.7+.51*lichen+dot(grit,vec3(.34,.72,.08)))*(.56+.44*smoothstep(-.1,.51,rest.y));`);
      };
      const rock=new T.Mesh(block,granite);
      rock.position.set(x,grade,z-.68);rock.name='北雁湖 · 入口景石';scene.add(rock);
      occluders.push(rock);
      const tablet=document.createElement('canvas');tablet.width=768;tablet.height=224;
      const g=tablet.getContext('2d');
      g.textAlign='center';g.textBaseline='middle';
      g.font='bold 164px "Kaiti SC",KaiTi,STKaiti,"Noto Serif CJK SC",serif';
      for(const [i,word] of Array.from('北雁湖').entries()){
        const u=384+(i-1)*246;
        g.fillStyle='#f6e8cf';g.fillText(word,u+1,118);
        g.fillStyle='#59382d';g.fillText(word,u-2,112);
        g.fillStyle='#b33022';g.fillText(word,u,115);
      }
      const sign=new T.Mesh(new T.PlaneGeometry(4.3,1.26),
        new T.MeshBasicMaterial({map:texture(tablet),transparent:true,depthWrite:false}));
      sign.rotation.y=PI;sign.position.set(x,grade+1.04,z-.944);scene.add(sign);
      for(let i=-3;i<=3;i++)obstacles.push({x:x+i,z,r:1.03});
      for(const s of [-1,1]){
        put('stone',x+s*3.65,grade+.21,z+.2,1.57,.96,1.92,0x99927f,.24*s);
        shadow(x+s*1.55,z,7.1,3.6);
      }
      for(let i=0;i<35;i++)put('leaf',x-8+.47*i,grade+.56,z+2+.36*sin(4.7*i),2.6,2.18,1,
        i%2?0x78905b:0x6c965c,i*2.1);
    }
    marker();
    // One texture atlas for all wayfinding posts.
    const signs=document.createElement('canvas');signs.width=512;signs.height=2048;
    const ink=signs.getContext('2d'),signTex=texture(signs);
    const labels=[],labelUV=[];
    signTex.anisotropy=4;
    const stopsToMark=[[0,-319,359,.64],[1,-424,-167,.93],[2,-342,-499,-1.48],
      [3,-476,-829,.5],[5,37,-769,.6],[6,80,-412,2.9],
      [7,25,176,-.13],[8,420,-108,-1.34],[9,530,-15,-.75],[10,401,310,-2],
      [11,51,562,.2],[12,-383,624,-.65],[13,-433,283,1.4],[14,-587,-25,.1]];
    for(const [i,x,z,a] of stopsToMark){
      if(wet(x,z)||road(x,z)<2.72)continue;
      ink.fillStyle='#264943';ink.fillRect(0,i*128,512,128);
      ink.fillStyle='#e5b870';ink.fillRect(11,i*128+15,7,98);
      ink.font='bold 49px sans-serif';ink.fillStyle='#fcf1d8';ink.fillText(stations[i].name,40,i*128+68);
      ink.font='22px sans-serif';ink.fillStyle='#b9d8cb';ink.fillText('北雁湖   /   环湖绿道',42,i*128+105);
      ink.fillStyle='#e5b870';ink.font='bold 38px sans-serif';ink.fillText(String(i+1).padStart(2,'0'),434,i*128+69);
      // Two outward-facing, readable sides on one shared draw call.
      for(const r of [a,a+PI])for(const k of [0,1,2,1,3,2]){
        const d=(k%2-.5)*1.94,t=k<2?0:1;
        labels.push(x+.064*sin(r)+d*cos(r),2.06+.46*t,z+.064*cos(r)-d*sin(r));
        labelUV.push(k%2,(15-i+t)/16);
      }
      box(x,2.29,z,2,.52,.11,cedar,a);
      box(x,2.57,z,2.11,.06,.165,iron,a,0,true);
      for(const side of [-.81,.81]){
        const p=x+side*cos(a),q=z-side*sin(a);
        box(p,1.43,q,.093,1.44,.095,iron,a);
        box(p,grade+.06,q,.215,.15,.215,limestone,a,0,true);
        obstacles.push({x:p,z:q,r:.12});
      }
      obstacles.push({x,z,r:.32});shadow(x,z,2.4);
    }
    const directionSigns=new T.BufferGeometry();
    directionSigns.setAttribute('position',new T.Float32BufferAttribute(labels,3));
    directionSigns.setAttribute('uv',new T.Float32BufferAttribute(labelUV,2));
    scene.add(new T.Mesh(directionSigns,new T.MeshBasicMaterial({map:signTex})));
    // Occasional seats and low-cutoff lights give the long water-edge runs scale.
    // The same setback avoids the 2.7 m road edge and the start of the tree belt.
    function restStop(l,i,t,side,bench){
      const [p,q]=l[i-1],[u,v]=l[i],a=atan2(u-p,v-q);
      const x=p+(u-p)*t+side*3.42*cos(a),z=q+(v-q)*t-side*3.42*sin(a);
      if(wet(x,z)||road(x,z)<3.25||platform(x,z,2)||shore(x,z)<1.5||
        obstacles.some(o=>hypot(o.x-x,o.z-z)<2.4))return;
      if(bench){
        box(x,grade+.018,z,1.08,.064,2.54,0xb9b5aa,a,0,true);
        for(const k of [-1,1]){
          const r=x+k*.77*sin(a),s=z+k*.77*cos(a);
          box(r,grade+.25,s,.48,.44,.072,iron,a,0,true);
          box(r+side*.22*cos(a),grade+.67,s-side*.22*sin(a),.059,.52,.057,iron,a,0,true);
        }
        for(const k of [-1,0,1]){
          box(x+k*.157*cos(a),grade+.49,z-k*.157*sin(a),.142,.06,2.02,pale,a,0,true);
          box(x+side*.175*cos(a),grade+.755+k*.117,z-side*.175*sin(a),.05,.096,2.02,cedar,a,0,true);
          obstacles.push({x:x+k*.75*sin(a),z:z+k*.75*cos(a),r:.287});
        }
        shadow(x,z,2.52,2.52,grade+.062);
      }else{
        box(x,grade+1.805,z,.092,3.61,.092,iron,a);
        box(x,grade+.128,z,.21,.26,.21,iron,a,0,true);
        box(x-side*.32*cos(a),grade+3.66,z+side*.32*sin(a),.77,.1,.164,iron,a);
        box(x-side*.5*cos(a),grade+3.59,z+side*.5*sin(a),.364,.05,.138,0xf2e8cc,a,0,true);
        obstacles.push({x,z,r:.11});shadow(x,z,1.3);
      }
    }
    for(const i of [6,15,21,28,45,59,68,81,98,107,114,121,128,139,145,151,156,164,172,180,191,202,209]){
      restStop(ring,i,.48,1,false);
      if(i%3)restStop(ring,i,.2,-1,true);
    }
    for(let i=2;i<=4;i++){
      restStop(G.paths[15],i,.35,1,false);restStop(G.paths[15],i,.67,-1,true);
    }
    for(let i=3;i<8;i++)restStop(spurs[7],i,.48,-1,i%2===1);
    // The southwest dam has a stone parapet and a pair of white pavilions over the water.
    // Local s follows the dyke towards the southeast. Positive t points into the lake.
    const white=0xe3e0d5,slate=0x36444f;
    function along(s,t){
      return [damX+s*dx+t*dz,damZ+s*dz-t*dx];
    }
    function masonry(s,t,y,w,h,d,c,local=false){
      const [x,z]=along(s,t);
      box(x,y,z,w,h,d,c,damAngle,0,local);
    }
    function parapet(s0,s1,t){
      const n=Math.ceil((s1-s0)/3.85);
      masonry((s0+s1)/2,t,.815,s1-s0,.17,.34,limestone);
      for(const y of [1.13,1.45])masonry((s0+s1)/2,t,y,s1-s0,.064,.062,iron);
      for(let j=0;j<=n;j++){
        const s=s0+(s1-s0)*j/n;
        masonry(s,t,1.253,.247,.923,.247,white);
        masonry(s,t,1.729,.292,.09,.292,limestone,true);
        const [x,z]=along(s,t);
        obstacles.push({x,z,r:.15});
      }
    }
    parapet(23,125,3.15);parapet(143,353,3.15);
    parapet(4,10.1,10.23);parapet(13.9,20,10.23);
    masonry(12,5.96,.142,16.1,.92,8.95,0x827d72);
    masonry(12,5.96,.048,16.2,.237,9.05,0x575954);
    masonry(12,5.96,.548,16.25,.55,9,0xb5b0a1);
    masonry(12,5.96,.697,16.5,.16,9.23,white);
    for(let k=0;k<6;k++)masonry(12,10.6+k*.365,.69-k*.14,3.88,.19,.38,limestone);
    const tiles=[],tileUV=[];
    for(const s of [8,16]){
      for(const sign of [-1,1]){
        for(const t of [3.51,8.38]){
          masonry(s+sign*2.53,t,.14,.76,1.26,.76,0x878579);
          masonry(s+sign*2.53,t,1.03,.56,.46,.56,limestone);
          masonry(s+sign*2.53,t,2.38,.365,2.52,.365,white);
          masonry(s+sign*2.53,t,3.5,.645,.32,.645,white);
          const [x,z]=along(s+sign*2.53,t);obstacles.push({x,z,r:.29});
        }
        masonry(s+sign*2.53,5.96,3.664,.34,.32,5.91,white);
        masonry(s,5.96+sign*2.43,3.664,6.1,.32,.34,white);
      }
      masonry(s,5.96,3.84,6.65,.16,6.43,white);
      // Two roof pitches and a modest corner lift keep the eaves legible across the lake.
      const loop=(r,h,lift)=>Array.from({length:8},(_,k)=>{
        const a=k*PI/4,[x,z]=along(s+r*Math.round(sin(a)),5.96+r*.96*Math.round(cos(a)));
        return [x,h+(k%2)*lift,z];
      });
      const layers=[loop(3.92,3.73,.36),loop(3.92,3.86,.36),loop(2.51,4.24,.16),loop(.01,5.52,0)];
      for(let i=1;i<layers.length;i++)for(let k=0;k<8;k++){
        const r=layers[i-1],q=layers[i],j=(k+1)%8;
        tiles.push(...r[k],...r[j],...q[j],...r[k],...q[j],...q[k]);
        const edge=[0,.29,3.4,8.1],y=edge[i-1],v=edge[i];
        tileUV.push(k,y,k+1,y,k+1,v,k,y,k+1,v,k,v);
      }
      masonry(s,5.96,5.5,.235,.55,.235,slate);
      const [x,z]=along(s,5.96);shadow(x,z,9.55,9.55,.842);
    }
    const roof=document.createElement('canvas');roof.width=256;roof.height=48;
    const glaze=roof.getContext('2d');
    glaze.fillStyle='#3c4954';glaze.fillRect(0,0,256,48);
    for(let i=0;i<16;i++){
      const x=i*16;
      glaze.fillStyle='#242d3a';glaze.fillRect(x,0,6,48);
      glaze.fillStyle='#62717b';glaze.fillRect(x+1,0,2,46);
      glaze.fillStyle='#48586a';glaze.fillRect(x+3,0,2,48);
      glaze.fillStyle='#252c33';glaze.fillRect(x+6,0,10,3);
      glaze.fillStyle='#748088';glaze.fillRect(x+6,3,10,1);
    }
    const hip=new T.BufferGeometry();
    hip.setAttribute('position',new T.Float32BufferAttribute(tiles,3));
    hip.setAttribute('uv',new T.Float32BufferAttribute(tileUV,2));hip.computeVertexNormals();
    scene.add(new T.Mesh(hip,new T.MeshLambertMaterial({map:texture(roof),side:T.DoubleSide})));
    // Low flood-control piers behind the running path.
    // Flush tie-in at the dyke. Share its axis so there is no grass wedge in the apron.
    masonry(14.6,-20.08,.769,29.2,.05,35.0,limestone);
    for(let j=1;j<=13;j++)masonry(j*2.1,-20.1,.795,.019,.003,34.88,0x8a887d,true);
    for(let j=1;j<=16;j++)masonry(14.6,-2.62-j*2.08,.796,29.18,.003,.019,0x948e81,true);
    for(const s of [1.1,28.1]){
      masonry(s,-9.8,grade+.211,1.36,.44,9.6,0x88877c);
      masonry(s,-9.8,grade+.462,1.46,.101,9.7,limestone);
      for(let j=0;j<9;j++){
        const [x,z]=along(s,-5.5-j*1.08);
        put('leaf',x,grade+.884,z,1.84,1.29,1,0x799460,j*1.3);
        obstacles.push({x,z,r:.719});
      }
    }
    for(let j=-2;j<=2;j++){
      const x=-425+j*4.3,z=308+j*2.8;
      box(x,2.27,z,.74,3.4,7.3,0xaaa89e,-.58);
      box(x,4.1,z,4.94,.53,4.1,slate,-.58);
      box(x,4.42,z,5,.12,4.29,white,-.58);
      for(let i=-3;i<=3;i++)obstacles.push({x:x-i*.548,z:z+i*.836,r:.53});
    }

    // Tilted woven sun hat in the agricultural garden. The repeating open weave
    // uses cutouts on one curved surface, keeping the number of struts small.
    function sunHat(x,z){
      const weave=document.createElement('canvas');weave.width=weave.height=32;
      const painter=weave.getContext('2d');
      painter.fillStyle='#79502b';painter.fillRect(0,0,17,32);
      painter.fillStyle='#b58148';painter.fillRect(0,1,32,16);
      painter.fillStyle='#ce9b60';painter.fillRect(0,1,32,4);
      painter.fillStyle='#926331';painter.fillRect(0,16,32,3);
      const straw=texture(weave);straw.repeat.set(168,34);
      const profile=[[.012,1.63],[1.02,1.58],[1.36,1.42],[1.54,1.06],[1.7,.18],[1.86,.08],
        [2.26,.17],[2.92,.11],[3.53,-.09],[3.54,-.235],[3.46,-.25]];
      const skin=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),44);
      const hat=new T.Mesh(skin,new T.MeshLambertMaterial({map:straw,alphaTest:.43,side:T.DoubleSide}));
      hat.position.set(x,3.01,z);hat.rotation.set(.54,.81,0,'YXZ');
      for(const [r,h,w] of [[3.5,-.16,.09],[1.72,.22,.105],[1.65,.44,.051],[1.53,1.04,.039]]){
        const band=new T.Mesh(new T.TorusGeometry(r,w,4,40),new T.MeshLambertMaterial({color:0x60432c}));
        band.position.y=h;band.rotation.x=PI/2;hat.add(band);
      }
      scene.add(hat);
      const ground=new T.Mesh(new T.CylinderGeometry(3.86,3.91,.151,36),new T.MeshLambertMaterial({color:white}));
      ground.position.set(x,.745,z);scene.add(ground);
      for(const side of [-1,1])for(const end of [-1,1]){
        const p=hat.localToWorld(new T.Vector3(side*1.37,.24,end*1.04));
        box(p.x,(p.y+grade)/2,p.z,.103,p.y-grade,.103,iron,.81);
        obstacles.push({x:p.x,z:p.z,r:.095});
      }
      for(const b of [-1,1]){
        box(x+b*1.72,1.26,z-b*1.81,.48,.12,1.63,cedar,.81);
        for(const t of [-1,1])box(x+b*1.72+t*.49,1,z-b*1.81+t*.46,.36,.46,.099,iron,.81);
      }
      // Cast the straw canopy's elliptical shadow on the round plinth.
      const cast=new T.Mesh(new T.CircleGeometry(1,36),new T.MeshBasicMaterial({
        color:0x322816,transparent:true,opacity:.31,depthWrite:false
      }));
      cast.position.set(x+.42,.832,z+.4);cast.rotation.set(-PI/2,.81,0,'YXZ');
      cast.scale.set(3.42,2.72,1);scene.add(cast);
      shadow(x,z,8.3,7,.837);
    }
    sunHat(-378,637);
    // West lawn. Twin canvas panels, a dark triangular fly and short guy posts.
    const canvas=[0xdbbd87,0xe9ddc3,0xb9b790,0xb8c9c5];
    const fly=new T.BufferGeometry();
    fly.setAttribute('position',new T.Float32BufferAttribute([0,0,-1.88,0,0,1.88,0,1.86,0],3));
    fly.computeVertexNormals();
    forms.fly=[fly,new T.MeshLambertMaterial({color:0xeee4cd,side:T.DoubleSide})];
    const camp=[];
    for(let j=0;j<8;j++){
      const x=-578+random()*61,z=-12+random()*49;
      if(road(x,z)<7||camp.some(p=>hypot(x-p[0],z-p[1])<8))continue;
      camp.push([x,z]);
      const a=sin(j*27.4)*.74,tint=canvas[j%4];
      for(const s of [-1,1]){
        box(x+s*.95*sin(a),1.77,z+s*.95*cos(a),4.65,.068,2.68,tint,a,s*.77);
        const u=x+s*2.15*cos(a),v=z-s*2.15*sin(a);
        put('fly',u,.86,v,1,1,1,s===1?0x4a4844:tint,a);
        box(u,1.83,v,.055,1.99,.055,iron,a,0,true);
        for(const b of [-1,1])box(u+b*1.99*sin(a),1,v+b*1.99*cos(a),.07,.38,.07,cedar,a,0,true);
      }
      box(x,2.71,z,4.77,.06,.06,cedar,a);
      box(x,.811,z,4.7,.125,4.2,0x82775d,a);obstacles.push({x,z,r:2.38});shadow(x,z,8);
      if(camp.length%2===1){
        // Folding seats, a low camp table, thermos and enamel cup outside the fly.
        const cx=x+3.63*cos(a),cz=z-3.63*sin(a);
        if(road(cx,cz)<4.65||wet(cx,cz))continue;
        const at=(s,t,y,w,h,d,c,tilt=0)=>box(cx+s*cos(a)+t*sin(a),grade+y,
          cz-s*sin(a)+t*cos(a),w,h,d,c,a,tilt,true);
        for(const s of [-1,1]){
          for(const leg of [-1,1]){
            at(s*.41,leg*.237,.296,.044,.576,.044,iron,leg*.26);
            for(const t of [-1,1])at(leg*.246,s*.918,.198,.037,.54,.039,iron,t*.685);
          }
          at(0,s*.918,.412,.576,.049,.433,tint);
          at(0,s*1.143,.632,.58,.51,.045,tint,s*.23);
          obstacles.push({x:cx+s*.92*sin(a),z:cz+s*.92*cos(a),r:.37});
        }
        for(let t=-2;t<=2;t++)at(0,t*.123,.572,1.027,.055,.114,pale);
        at(-.297,.059,.782,.114,.37,.114,0x576967);
        at(-.297,.059,.981,.119,.036,.119,white);
        at(.231,-.12,.652,.104,.112,.104,white);
        shadow(cx,cz,3.4);obstacles.push({x:cx,z:cz,r:.485});
      }
    }
    // Off-site roads never enter the routing or collision grids. Paint the
    // surveyed street and kerb footprints together, without stacked decals.
    function cityStreets({surface,kerbs,trees}){
      const vertices=[],colors=[],triangles=[],color=new T.Color();
      for(const [surfaces,tint] of [[surface,0x636e73],[kerbs,0xb5b8aa]]){
        color.setHex(tint);
        for(const rings of surfaces){
          const [outer,...holes]=rings.map(l=>l.map(([x,z])=>new T.Vector2(x,z)));
          const base=vertices.length/3;
          for(const [a,b,c] of T.ShapeUtils.triangulateShape(outer,holes)){
            triangles.push(base+c,base+b,base+a);
          }
          for(const ring of rings)for(const [x,z] of ring){
            vertices.push(x,grade+.022,z);colors.push(color.r,color.g,color.b);
          }
        }
      }
      const mesh=new T.BufferGeometry();
      mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3));mesh.setIndex(triangles);
      const street=new T.Mesh(mesh,new T.MeshBasicMaterial({
        vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
      }));
      street.material.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',districtFog);
      };
      street.name='北雁湖 · 城市道路';scene.add(street);
      // One instance batch for all distant crowns. A position hash keeps
      // the canopy varied without touching the encounter seed.
      const row=[];
      for(const line of trees){
        let next=6;
        for(let i=1;i<line.length;i++){
          const [x,z]=line[i-1],[u,v]=line[i],d=hypot(u-x,v-z);
          for(;next<d;next+=15){
            const X=x+(u-x)*next/d,Z=z+(v-z)*next/d;
            if(link&&Z< -920&&link.distance(X,Z)<22)continue;
            row.push([X,Z,atan2(z-v,u-x)]);
          }
          next-=d;
        }
      }
      const avenue=leaves.clone();
      avenue.onBeforeCompile=s=>{
        leaves.onBeforeCompile(s);
        s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',districtFog);
      };
      const crowns=new T.InstancedMesh(card,avenue,row.length);
      row.forEach(([x,z,yaw],i)=>{
        const f=sin(x*.423+z*.874),h=8.3+1.8*f;
        dummy.position.set(x,(link&&z< -1010?link.ground(x,z):grade)+h*.31,z);dummy.scale.set(13.2+f,h,1);
        dummy.rotation.set(-.58+.11*f,yaw+.31*f,.08*f,'YXZ');dummy.updateMatrix();
        crowns.setMatrixAt(i,dummy.matrix);
        crowns.setColorAt(i,color.setHex(winter?0xc5aca1:autumn?0xe4b277:0x91af8c).multiplyScalar(1+.18*f));
      });
      crowns.name='北雁湖 · 行道林带';scene.add(crowns);
    }
    cityStreets(G.streets);
    // Group residential blocks by neighbourhood so adjacent flats share a
    // cornice line. The few surveyed heights override the visual estimate.
    const city=new T.MeshLambertMaterial({fog:false});
    city.onBeforeCompile=s=>{
      s.uniforms.air={value:air};
      s.vertexShader='varying vec2 building;varying vec3 facade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        float along=abs(normal.z)>.5?position.x*size.x:position.z*size.z;
        facade=vec3(along,(position.y+.5)*size.y,abs(normal.y));
        building=vec2(size.y,fract(dot(floor(instanceMatrix[3].xz/86.),vec2(.478,.277))));`);
      s.fragmentShader='varying vec2 building;varying vec3 facade;uniform vec3 air;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        // Narrow vertical apartment bays, broad glass loggias and low
        // units have different rhythms. Fade fine mullions before aliasing.
        float loggia=smoothstep(.39,.54,building.y)*step(16.,building.x);
        vec2 grid=facade.xy*vec2(mix(.32,.228,loggia),.317);
        vec2 border=abs(fract(grid)-.5),aa=min(vec2(.45),.5*fwidth(grid));
        vec2 size=mix(vec2(.297,.326),vec2(.455,.38),loggia);
        vec2 lite=1.-smoothstep(size-aa-.02,size+aa+.02,border);
        float fade=smoothstep(.24,.435,max(aa.x,aa.y));
        float r=fract(dot(floor(grid),vec2(.376,.613))+building.y);
        float mid=1.-smoothstep(.0,.045+aa.x,border.x);
        float panes=mix(lite.x*lite.y*(1.-.43*mid),.34+.294*loggia,fade);
        float bay=abs(fract((grid.x+.5)/3.)-.5);
        float rib=mix(smoothstep(.32,.414,bay),.32,fade);
        float shade=(.61+.39*smoothstep(.0,17.,facade.y))*(1.-.22*rib);
        shade*=mix(.69+.31*smoothstep(.0,.135,fract(grid.y+.42)),.976,fade);
        vec3 glass=mix(vec3(.033,.065,.105),vec3(.184,.289,.39),
          .45*r+.55*smoothstep(1.,52.,facade.y));
        glass=mix(glass,vec3(.51,.429,.34),smoothstep(.88,.97,r)*(1.-fade));
        vec3 wall=mix(diffuseColor.rgb*shade,glass,panes);
        float lintel=smoothstep(building.x-.9,building.x-.52,facade.y);
        wall=mix(wall,diffuseColor.rgb*.85,max(lintel,1.-step(2.9,building.x)));
        diffuseColor.rgb=mix(wall,diffuseColor.rgb*.52,facade.z);`)
      .replace('#include <opaque_fragment>',`
        float dist=length(vViewPosition);
        float haze=1.-exp(-dist*(.00022+.000000019*dist));
        outgoingLight=mix(outgoingLight,air,haze);
        #include <opaque_fragment>`);
    };
    forms.city=[cube,city];
    for(const [x,z,dx,dz,w,kind,metres] of G.buildings){
      const d=hypot(dx,dz),a=atan2(dx,dz),key=Math.floor(x/226)*73+Math.floor(z/205)*17;
      if(link&&z< -900&&link.distance(x,z)<18+.5*hypot(w,d))continue;
      const base=link&&z< -1010?link.ground(x,z)-grade:0;
      const group=.5+.5*sin(key);
      const flat=kind===1&&Math.min(w,d)>=9&&Math.max(w,d)>=19;
      // Dense west and south estates frame the view. The northern lakefront
      // has rows of much lower roofs, with lifts and taller flats behind them.
      const north=z< -969&&z> -1400&&x> -500&&x<620;
      const foothills=z< -1390&&x>660&&x<1770;
      const lowRise=x>80&&x<680&&z< -80&&z> -990||north&&Math.min(w,d)<16;
      const high=x< -770||x>620&&z>0||z>700||z< -1400&&!foothills;
      const floors=lowRise?(Math.min(w,d)<12?3:4+Math.round(group)):flat?
        (high?14:foothills?4:north?6:8)+Math.round(group*(high?11:5)+sin(x+z)*1.44):
        kind===2?3:Math.min(w,d)<10?2:3+Math.round(3*group);
      const h=metres||floors*3.15;
      const tint=flat?[0xeeeae2,0xd5d8d8,0xe7d2bd,0xe8e8e2][Math.round(group*3)]:kind===2?0xa8b6be:0xd3c8b6;
      put('city',x,base+h/2,z,w,h,d,tint,a);
      if(lowRise){
        put('city',x,base+h+.25,z,w+.43,.8,d+.45,0x515d68,a);
        continue;
      }
      if(!flat)continue;
      // Raised stair cores and a pair of slightly recessed, darker bays.
      put('city',x,base+h+1.1,z,w*(.27+group*.32),2.2,d*.54,0xb2b4ae,a);
      for(const side of [-1,1]){
        const across=w>d?side*w*.28:0,along=w>d?0:side*d*.28;
        put('city',x+across*cos(a)+along*sin(a),base+h*.5,z+along*cos(a)-across*sin(a),
          w>d?w*.13:w+1.35,h+.74,w>d?d+1.35:d*.13,group<.6?0x777e84:0x988372,a);
      }
    }

    // Eight short meadow sprays and four tall reed clusters share one cutout
    // atlas and a single wind shader. The unused depth scale encodes the tile.
    function bankSprays(T,season,texture){
      const canvas=document.createElement('canvas');
      canvas.width=1024;canvas.height=512;
      const g=canvas.getContext('2d'),dry=season>=2;
      let state=2221;
      const rnd=()=>(state=Math.imul(1664525,state)+1013904223>>>0)/4294967296;
      // Thin folded blades, grouped by root. A deep lower layer disappears
      // into the lawn and keeps the tufts grounded when the lens is low.
      for(let k=0;k<8;k++){
        g.save();g.translate(k%4*256,(k>>2)*128);
        g.beginPath();g.rect(4,3,248,122);g.clip();
        const bend=rnd()*29-10,heights=k<3?68:86;
        const roots=dry?'#594c32':'#283a20';
        for(let n=0;n<16;n++){
          const base=24+rnd()*208,thick=rnd();
          const h=(.54+.52*thick)*heights*sin(base*PI/256)**.65;
          const light=dry?['#b59a61','#d1ba81','#e5cb87']:['#829454','#a4b368','#b4c278'];
          for(let j=0;j<8;j++){
            const x=base+(rnd()-.5)*18,y=122-rnd()*8,lean=rnd()*2-1;
            const dx=lean*(18+.42*h)+bend,w=.62+1.62*rnd(),tall=h*(.62+.48*rnd());
            const endY=y-tall*(1.13-.62*Math.abs(lean));
            const hue=g.createLinearGradient(x,y,x,y-tall);
            hue.addColorStop(0,roots);hue.addColorStop(.56,dry?'#947440':'#526731');
            hue.addColorStop(1,light[j%3]);
            g.fillStyle=hue;g.beginPath();g.moveTo(x-w,y);
            g.quadraticCurveTo(x+dx*.12-w,y-tall,x+dx,endY);
            g.quadraticCurveTo(x+dx*.15+w,y-.95*tall,x+w,y);g.fill();
          }
          if(season!==3&&(k===5||k===7)){
            const x=base+bend+rnd()*11,y=109-h*(.99+.13*thick);
            g.strokeStyle=dry?'#937545':'#778141';g.lineWidth=1.4;
            g.beginPath();g.moveTo(base,120);g.quadraticCurveTo(base,y+12,x,y);g.stroke();
            g.fillStyle=dry?'#e9cf95':k===5?'#c4c67b':'#ffebbf';
            for(let j=0;j<5;j++){
              const a=j*1.2566;
              g.beginPath();g.ellipse(x+sin(a)*2,y+cos(a)*1.4,1.6,2.3,-a,0,PI*2);g.fill();
            }
          }
        }
        g.restore();
      }
      state=2221;
      // One of the flowering tiles carries the orange entrance beds.
      if(season!==3)for(let i=0;i<24;i++){
        const x=536+rnd()*207,y=146+rnd()*51;
        g.strokeStyle='#83904b';g.lineWidth=1.7;
        g.beginPath();g.moveTo(x+10,241);g.quadraticCurveTo(x-3,y+28,x,y);g.stroke();
        g.save();g.translate(x,y);g.scale(.58+.43*rnd(),.41+rnd()*.43);g.rotate((rnd()-.5)*.69);
        g.fillStyle=(season===0?['#fff3d1','#fff5d9','#f9e499','#ffdfd0','#fbefcc']:
          ['#da701c','#ffbd32','#ffd343','#ef8e2c','#ffa538'])[i%5];
        for(let j=0;j<7;j++){
          g.rotate(2*PI/7);g.beginPath();g.ellipse(0,4,2.5,4.4,0,0,2*PI);g.fill();
        }
        g.fillStyle='#9b5319';g.beginPath();g.arc(0,0,2.9,0,2*PI);g.fill();g.restore();
        g.fillStyle=dry?'#6a692e':'#486026';
        for(let j=0;j<8;j++){
          const v=y+11+j*(219-y)/9;
          g.beginPath();g.ellipse(x+.11*(v-y)+(j%2?4:-5),v,1.65,10,j%2?.72:-.72,0,2*PI);g.fill();
        }
      }
      for(let k=0;k<4;k++){
        g.save();g.translate(k*256,256);g.beginPath();g.rect(4,5,248,246);g.clip();
        for(let j=0;j<35;j++){
          const x=37+rnd()*170,y=48+122*rnd(),bend=15+rnd()*29;
          const hue=g.createLinearGradient(0,250,0,y);
          hue.addColorStop(0,dry?'#695031':'#344333');
          hue.addColorStop(.65,dry?'#caa266':j%2?'#637b43':'#849256');
          hue.addColorStop(1,dry?'#efd69d':j%4?'#a7ad71':'#d6c28e');
          g.strokeStyle=hue;g.lineWidth=1.57;g.beginPath();g.moveTo(x,251);
          g.quadraticCurveTo(x,130,x+bend,y);g.stroke();
          for(let i=0;i<6;i++){
            const t=.2+i*.138,u=x+bend*t*t,v=251-242*t+(y-9)*t*t;
            const dx=(i%2?-1:1)*(19+40*rnd()),h=12+53*rnd();
            g.fillStyle=hue;g.beginPath();g.moveTo(u,v+2);
            g.quadraticCurveTo(u+.48*dx,v-h,u+dx,v-.63*h);
            g.quadraticCurveTo(u+.45*dx,v-h-4,u,v-3);g.fill();
          }
          if(dry&&j%2===0&&k!==0){
            g.save();g.translate(x+bend,y);g.rotate(.24+rnd()*.88);
            for(let i=0;i<32;i++){
              g.strokeStyle=i%3?'#e0bd78':'#ffefc3';g.lineWidth=1.7;
              g.beginPath();g.moveTo(0,-i);
              g.quadraticCurveTo((i%2?-1:1)*rnd()*13,-i-10,(rnd()-.5)*13,-i-11-rnd()*7);g.stroke();
            }
            g.restore();
          }
        }
        g.restore();
      }
      const mat=new T.MeshBasicMaterial({map:texture(canvas),side:T.DoubleSide,alphaTest:.39});
      mat.onBeforeCompile=s=>{
        gladeBranches(s,scene,'reed');
        s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
          #include <uv_vertex>
          float tile=floor(length(instanceMatrix[2].xyz)-.5);
          vec2 tileSize=vec2(.25,tile<8.?.25:.5);
          vMapUv=uv*tileSize+vec2(mod(tile,4.)*.25,tile<8.?.75-.25*floor(tile*.25):0.);
        `).replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float local=fract(dot(instanceMatrix[3].xz,vec2(.521,.36)));
          transformed.x+=uv.y*.13*(local-.5);
          transformed.z+=(uv.x-.5)*uv.y*.035;
          if(tile==6.){
            transformed.y-=.109*abs(uv.x-.5)+.026*local;
            transformed.x+=(local-.5)*.14*uv.y;
          }
          vColor.rgb*=mix(.58,.86+.34*local,uv.y);
        `);
      };
      return mat;
    }
    // A curled, notched rim, radial veins and two whorls of overlapping
    // petals. Both meshes are instanced only at the wetland viewing points.
    function lilies(T,texture){
      const leaf=new T.CircleGeometry(1,32,.18,2*PI-.36);
      leaf.rotateX(-PI/2);
      const p=leaf.attributes.position;
      for(let i=1;i<p.count;i++){
        const r=1+.018*sin(3*i);
        p.setXYZ(i,p.getX(i)*r,.055+.021*sin(1.2*i)+.028*cos(.52*i),p.getZ(i)*r);
      }
      leaf.computeVertexNormals();
      const c=document.createElement('canvas');c.width=c.height=256;
      const g=c.getContext('2d'),tint=g.createRadialGradient(128,128,4,128,128,127);
      tint.addColorStop(0,'#ccd988');tint.addColorStop(.25,'#aabe85');tint.addColorStop(.95,'#f6ffdb');
      tint.addColorStop(1,'#c4b690');g.fillStyle=tint;g.fillRect(0,0,256,256);
      g.translate(128,128);g.strokeStyle='#ffffdc84';
      for(let i=0;i<24;i++){
        g.rotate(PI/12);g.lineWidth=1.4;g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(84,6,125,0);g.stroke();
        g.lineWidth=.65;g.beginPath();
        for(let x=32;x<111;x+=12){g.moveTo(x,2);g.lineTo(x+22,x*.12)}
        g.stroke();
      }
      const points=[],colors=[],indices=[];
      for(let i=0;i<18;i++){
        const a=i*2.4,r=i<10?1:.63,h=i<10?.62:1.06;
        const base=points.length/3;
        for(const [x,y,z] of [[0,0,0],[-.23,.26,.53],[0,.15,.62],[.23,.26,.53],[0,h,r]]){
          points.push(x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a));
          colors.push(1,.28+.53*z,.35+.48*z);
        }
        for(const j of [0,1,2,0,2,3,1,4,2,2,4,3])indices.push(base+j);
      }
      for(let i=0;i<10;i++){
        const k=points.length/3;
        points.push(0,.42,0,.23*sin(i*PI/5),.26,.23*cos(i*PI/5),.23*sin((i+1)*PI/5),.26,.23*cos((i+1)*PI/5));
        colors.push(1,.85,.08,1,.42,.02,1,.42,.02);indices.push(k,k+1,k+2);
      }
      const bloom=new T.BufferGeometry();bloom.setIndex(indices);
      bloom.setAttribute('position',new T.Float32BufferAttribute(points,3));
      bloom.setAttribute('color',new T.Float32BufferAttribute(colors,3));bloom.computeVertexNormals();
      return {pad:[leaf,new T.MeshLambertMaterial({map:texture(c),side:T.DoubleSide})],
        bloom:[bloom,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})]};
    }
    // Keep permanent crowns inexpensive. Individual forks, undergrowth,
    // grass seed heads and dappled contact shadows are culled in cells.
    const palette=[
      [0xd4eea6,0xe6f2a5,0xb3e3b5,0xb1dbad],
      [0xadcb9b,0xcad88f,0x83b09d,0x9cc4ae],
      [0xffb96d,0xeac778,0xff966b,0xadbd8f],
      [0xbb9d86,0xb69983,0x8a705c,0x8da597]
    ][season];
    const damClearance=index([[ring[132],ring[131]]],12);
    const occupied=(x,z)=>hypot(x+184,z+943)<6||damClearance(x,z)<11||hypot(x+378,z-637)<7||hypot(x+550,z-12)<13;
    // Leave the exposed path, tents and birding decks clear of tall growth.
    const grassTint=winter?0xc4c0b2:autumn?0xf7e5bd:0xd6e2c6;
    function spray(x,z,w,h,yaw,tile,tint,y=grade){
      put('reed',x,y+(tile<8?.361:.43)*h,z,w,h,tile+1,tint,yaw,0,0,true);
    }
    function tree(x,z,h,perch){
      const lane=road(x,z);
      if(!inPark(x,z)||lane<4.45||platform(x,z,4)||wet(x,z)||occupied(x,z))return;
      const bank=shore(x,z);
      if(bank<2.3)return;
      const r=.06+.012*h,angle=random()*PI;
      // Narrow, clustered bald cypress among the wider deciduous crowns.
      const cypress=!perch&&sin(x*.033+z*.021)+cos(z*.049)>.91&&z<370;
      const tint=cypress&&winter?pick([0xa48976,0xc5a882,0x987b69]):cypress&&autumn?pick([0xf69b55,0xf17339,0xe9835f]):pick(palette);
      const taper=-.58*r/(.624*h);
      obstacles.push({x,z,r,bark:[x,grade+rise(x,z)+h*.32,z,1.12*r+taper*h*.331,0,0,taper,6,angle]});
      put('trunk',x,grade+.301*h,z,2*r,.624*h,2*r,0x695744,angle);
      const breadth=cypress?.54:.88+random()*.46;
      for(let i=0;i<3;i++){
        const a=angle+i*PI/3;
        const width=h*breadth*(.87+random()*.26);
        // Pitch one spray outwards to close the crown from high viewpoints.
        const q=i===2?.57:i===1?-.29:.15;
        put('leaf',x+.065*h*sin(a),grade+h*(.56+random()*.18),z+.065*h*cos(a),
          width,h*(.82+.22*random()),1,tint,a,q+.31*(random()-.5),.42*(random()-.5));
        if(cypress)put('leaf',x,grade+h*(.94+.034*i),z,width*(.63+.051*i),h*.72,1,tint,a,.12*sin(a),.066*cos(a));
      }
      if(sin(x*.21)+cos(z*.226)>.03){
        const h0=Math.min(lane-2.9,bank,1.2+random()*2.2);
        for(const a of [angle,angle+PI/2])
          put('leaf',x,grade+h0*.28,z,h0*2,h0*1.55,1,tint,a,.23);
      }
      if(lane>23&&!perch)return;
      // Trim the shadow to dry ground. Overhanging crowns can still
      // be seen in the lake's reflection without a floating dark disc.
      const cover=Math.min(h*breadth,bank-1.25);
      shadow(x+1.2,z+.9,cover*1.6,cover*1.22,grade+.047);
      if(bank>h*1.67){
        const dx=h*.58,dz=h*.50;
        put('dapple',x+dx,grade+.069,z+dz,h*breadth*1.2,h*1.42,1,0xffffff,.88,-PI/2,0,true);
        shadow(x+dx,z+dz,h*1.4,h*1.45,grade+.059);
      }
      shadow(x,z,r*10,r*9);
      // Clusters at a tree's foot form a gradual transition from bare
      // trunk to lawn. Derive variation here without reseeding bird sites.
      if(lane>5.2&&bank>2.5){
        const lush=sin(.073*x)+cos(.129*z),height=.29+.14*angle;
        if(lush>-.66){
          spray(x+.53*sin(angle),z+.53*cos(angle),1.67,height,angle,1,grassTint);
          spray(x-.38*cos(angle),z+.38*sin(angle),1.45,.79*height,angle+1.37,2,grassTint);
        }
        if(lush>.91)put('bud',x+.19,grade-.16,z,2.42,1.81,2.1,tint,angle+.77,.56,.27,true);
      }
      for(let j=0;j<3;j++){
        const a=angle+j*2.1,len=(cypress?.92:1.22)+random()*(cypress?.89:1.59);
        const u=len*sin(a),v=len*cos(a),y=grade+Math.max(2.2,h*(.27+.078*j)),rise=.61+random()*1.19;
        put('limb',x+u/2,y+rise*.5,z+v/2,r*.83,hypot(len,rise),r*.83,0x644f3e,a,atan2(len,rise),0,true);
        if(j===0&&spots.length<460)spots.push(perchPoint.clone().applyMatrix4(dummy.matrix).toArray());
        const lateral=2.43+random();
        put('bud',x+u,y+rise,z+v,lateral,2.69,lateral*.81,tint,a,.31+.17*j,.23*cos(a),true);
        if(lane<13)put('bud',x+u,y+rise,z+v,3.03,3.11,2.16,tint,a+1.52,-.47,.17*sin(a),true);
      }
    }
    for(const [x,z] of [[-327,346],[-307,367],[-323,366],[-302,376],[-362,-155],[-332,-505],[-24,190],[26,-784]])
      tree(x,z,7.6,true);
    for(const [x,z] of ring)tree(x-6,z-3,6+random()*6,true);
    for(let i=0;i<17400;i++){
      const x=random()*1400-710,z=random()*1900-956;
      if(farmland(x,z)<1.02+.11*sin(.041*x+.017*z))continue;
      if(z>400&&x<10&&x> -520&&sin(.017*x)+cos(.024*z)>.05)continue;
      if(sin(x*.036+z*.018)+sin(z*.046)<-.82&&shore(x,z)>22)continue;
      tree(x,z,5+random()*10,false);
    }
    // Irregular ground cover breaks up the broad lawn and filters distant streets.
    for(let i=0;i<9200;i++){
      const x=random()*1340-690,z=random()*1880-954;
      if(!inPark(x,z)||wet(x,z)||road(x,z)<5.4||platform(x,z,4)||occupied(x,z))continue;
      const bank=shore(x,z);
      const h=Math.min((road(x,z)-2.8)/1.5,bank*.66,.6+random()*(bank<18?2.6:1.35))*
        (farmland(x,z)<1?.18:1);
      const tint=pick(palette),angle=random()*PI;
      if(h>.18)put('leaf',x,grade+h*.42,z,h*3,h*1.75,1,tint,angle,.39);
    }
    for(const line of [ring,...spurs])for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i],a=atan2(u-x,v-z),d=hypot(u-x,v-z);
      for(let j=0;j<d;j+=1.6+random()*2){
        for(const side of [-1,1]){
          const k=side*(3.9+random()*1.9);
          const cx=x+sin(a)*j+k*cos(a),cz=z+cos(a)*j-k*sin(a);
          if(shore(cx,cz)<1.2||wet(cx,cz)||platform(cx,cz,1.8)||occupied(cx,cz)||road(cx,cz)<3.85)continue;
          const h=.33+random()*.64;
          if(sin(cx*.37)+cos(cz*.23)>.52){
            for(const t of [0,PI/2])put('bud',cx,grade-h*.19,cz,h*1.73,h*1.46,h*1.3,pick(palette),a+t,.35,0,true);
            shadow(cx,cz,2.7*h);
          }
          const flower=!winter&&sin(cx*.27+cz*.14)>.78;
          const tile=flower?5+Math.floor(random()*3):Math.floor(random()*5);
          // Keep grass untidy, with smaller tufts toward the walking edge.
          const patch=sin(cx*.17)*cos(cz*.12),height=(.32+h*.36)*(.84+.26*patch);
          spray(cx,cz,1.81,height,-a+patch*.42,tile,grassTint);
          spray(cx+.24*sin(a),cz+.24*cos(a),1.43,height*.78,-a+1.5,Math.floor(random()*5),grassTint);
          if(patch>.13){
            spray(cx-.52*sin(a),cz-.52*cos(a),1.12,height*.63,-a-.25,2,grassTint);
            shadow(cx,cz,2.14,1.17,grade+.033);
          }
        }
      }
    }
    for(const [x,z] of [ring[22],ring[23],ring[24],ring[138],ring[150],[-388,626],[-426,-163],[-320,364]]){
      for(let j=0;j<142;j++){
        const u=x+random()*28-14,v=z+random()*37-18;
        if(road(u,v)<3.6||wet(u,v)||platform(u,v,2)||occupied(u,v))continue;
        const w=Math.min(.89+random()*.55,1.92*shore(u,v)),h=.21+random()*.54,a=random()*PI;
        // Winter changes the grass atlas, not the seed for the entire bank.
        const tile=j%4===0?6+Math.floor(random()*2):j%5;
        if(w>.28)spray(u,v,w,h,a,winter?j%5:tile,grassTint);
      }
    }
    // Scatter reed beds by arclength on both shores of each surveyed bay.
    const reedTints=[
      [0xe0efb7,0xcedda4,0xe3e8bb,0xfff5cc],
      [0xc8e496,0xbfd68e,0xdef9ac,0xd7edbe],
      [0xffda9f,0xe9c889,0xe3d5aa,0xfff6dc],
      [0xc9bda8,0xcebfa8,0xd4c7ac,0xe6dac2]
    ][season];
    function reeds(x,z){
      if(road(x,z)<4.1||platform(x,z,2))return;
      const h=1.22+random()*1.47,angle=random()*PI;
      const tint=pick(reedTints);
      const base=wet(x,z)?0:grade,w=Math.min(2.42,1.92*shore(x,z));
      for(let i=0;i<3;i++){
        const height=h*(.67+random()*.49),tile=8+Math.floor(random()*4);
        if(w>.27)spray(x,z,w,height,angle+i*1.05,tile,tint,base);
      }
    }
    const sandBanks=[];
    for(const l of edges)for(let j=1;j<l.length;j++){
      const [x,z]=l[j-1],[u,v]=l[j],d=hypot(u-x,v-z);
      const a=atan2(v-z,u-x);
      for(let k=0;k<d;k+=2.1+random()*2.7){
        const cx=x+k*cos(a),cz=z+k*sin(a),s=wet(cx-sin(a),cz+cos(a))?1:-1;
        const ex=-s*sin(a),ez=s*cos(a);
        if(road(cx,cz)<3||platform(cx,cz,3))continue;
        const fringe=sin(cx*.116)+cos(cz*.057);
        if(fringe>.12){
          reeds(cx+ex*1.6,cz+ez*1.6);
          if(fringe>.84)reeds(cx+ex*2.15+cos(a)*1.5,cz+ez*2.15+sin(a)*1.5);
          const gx=cx-ex*1.4,gz=cz-ez*1.4;
          if(road(gx,gz)>4.5&&!platform(gx,gz,2)&&!occupied(gx,gz)){
            const width=Math.min(2.75,1.95*shore(gx,gz)),height=.5+random()*.72,tile=Math.floor(random()*6);
            if(width>.34&&!wet(gx,gz))spray(gx,gz,width,height,-a,tile,grassTint);
          }
        }
        const w=1+random()*2,h=.58+random()*.71,tint=pick([0x75634c,0x898574,0xb2a998]);
        // Leave stretches of soft shoreline between outcrops.
        if(fringe<.21||w>2.6){
          put('stone',cx+ex*.74,.21,cz+ez*.74,w,h*.86,1.31,tint,-a,.16*sin(cx),.14*cos(cz));
          if(fringe<-.72)put('stone',cx+ex*1.29+cos(a)*.86,.084,cz+ez*1.29+sin(a)*.86,
            w*.57,h*.59,.74,0x797766,.38-a,.27,0,true);
        }
        // Follow the surveyed edge, including small islands. Offshore
        // lookouts and fish schools are never standing places for herons.
        if(k<1||hypot(cx+300,cz-337)<36){
          const u=cx+ex*2.34,v=cz+ez*2.34;
          if(swimmingWater(u,v)&&shore(u,v)>2.16&&
            !sandBanks.some(p=>Math.abs(u-p[2])<14&&hypot(u-p[2],v-p[3])<14))
            sandBanks.push([cx,cz,u,v]);
        }
        if(j%3===0&&k<1){
          const bx=cx+ex*3.2,bz=cz+ez*3.2;
          if(swimmingWater(bx+ex*8,bz+ez*8))pools.push([bx+ex*8,.018,bz+ez*8]);
        }
      }
    }
    const lookouts=[[-297,334],[-310,331],[-348,-150],[-295,-489],[-19,223],[-12,-769],
      [-153,-914],[27,536],[439,-93],[504,-31],[474,22],[-456,-761]];
    for(const [x,z] of lookouts){
      if(!swimmingWater(x,z))continue;
      const h=.81+random()*.39;
      posts.push([x,h,z]);put('trunk',x,h/2,z,.23,h,.23,0x675444);
      put('branch',x,.131,z,.235,.27,.235,0x382f25,0,0,0,true);
      put('branch',x,h-.018,z,.143,.035,.143,0x978264,0,0,.05,true);
      for(let i=0;i<6;i++){
        const a=i*1.047;
        put('branch',x+.071*sin(a),h*.41,z+.071*cos(a),.014,h*.53,.014,i%2?0x836747:0x4b3928,a,.044,0,true);
      }
      for(let j=0;j<10;j++){
        const a=2.4*j,u=x+7*sin(a),v=z+7*cos(a);
        if(swimmingWater(u,v))pools.push([u,.018,v]);
      }
      // Keep the same draws for the next perch, reeds and fish in winter.
      // Only the visible pads and their feeding anchors are seasonal.
      const clusters=z< -700?13:6;
      for(let i=0;i<clusters;i++){
        const a=i*2.4,d=2.4+random()*(z< -700?8:2.7),cx=x+d*sin(a),cz=z+d*cos(a);
        for(let j=0;j<9;j++){
          const k=.31*Math.sqrt(j),u=cx+k*sin(j*2.4),v=cz+k*cos(j*2.4);
          // Smaller new leaves around each flower; broader leaves toward the rim.
          const s=j===0?.15+.044*random():.12+Math.min(.2,.061*j)*random();
          if(!swimmingWater(u,v)||hypot(u-x,v-z)<1.7||hypot(u+300,v-337)<.8)continue;
          const y=.008+random()*.016,rot=random()*2*PI;
          const tint=autumn?pick([0x9d9149,0x859257,0x8d8250]):pick([0x5a884f,0x839b53,0x548566,0x75a460]);
          if(winter)continue;
          pads.push({x:u,y,z:v,s,rot});
          put('pad',u,y,v,s,s,s*.94,tint,rot,0,0,true);
          if(summer&&j===0)put('bloom',u,y,v,.123,.14,.123,i%2?0xffc3ea:0xfff5f8,rot,0,0,true);
        }
      }
    }
    for(const [x,z] of [[-316,342],[-315,344],[-313,344],[-311,340],[-296,345],[-294,343],
      [463,-96],[457,-100],[473,-95],[458,-98],[444,-112],[443,-111],[438,-109]]){
      for(let i=0;i<5;i++)reeds(x+random()*3.5-1.7,z+random()*4-2);
    }
    // Low flower beds around the entrance stone, and tufts of grass between
    // the trees on the islands. Keep scenery independent of the fish seed.
    const fishSeed=seed;
    for(const [x,z,w,d] of [[-193,-943,6,2.6],[-180,-942,1.8,2.1],[-163,-943,6,2.4]]){
      for(let i=0;i<77;i++){
        const a=i*2.4,r=Math.sqrt(random()),u=x+w*r*sin(a),v=z+d*r*cos(a);
        if(road(u,v)<3.8||platform(u,v,1.2)||wet(u,v))continue;
        spray(u,v,1.45,.6+random()*.42,random()*PI,winter?3:6,winter?grassTint:0xffeee1);
      }
    }
    for(const island of G.islands){
      const xs=island.map(p=>p[0]),zs=island.map(p=>p[1]);
      const x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,d=Math.max(...zs)-z;
      const inside=polygon(island);
      for(let i=0;i<220;i++){
        const u=x+random()*w,v=z+random()*d;
        if(!inside(u,v)||shore(u,v)<1||road(u,v)<3.9)continue;
        const a=random()*PI,h=.33+random()*.53;
        spray(u,v,1.93,h,a,i%6,grassTint);
        spray(u,v,1.89,h*.92,a+1.53,i%4,grassTint);
      }
    }
    // West bend of the water-lily pond. The radial sprays have a narrow
    // woody midrib and feathery lateral twigs. Bake a single neutral cutout
    // and vary the autumn and early-winter colours across the stand.
    function cypressWalk(){
      const c=document.createElement('canvas');c.width=512;c.height=256;
      const g=c.getContext('2d');
      const grey=v=>'rgb('+v+','+v+','+v+')';
      for(let j=0;j<43;j++){
        const x=34+j*10.15+6*random(),y=132+5*sin(j*.27),side=j%2?1:-1;
        const len=(.56+.44*random())*Math.sqrt(1-j/44);
        const dx=(23+29*random())*len,dy=(69+45*random())*len*side;
        g.strokeStyle=grey(82);g.lineWidth=2.3;g.beginPath();
        g.moveTo(x,y);g.quadraticCurveTo(x+dx*.23,y+dy*.85,x+dx,y+dy);g.stroke();
        for(let k=0;k<16;k++){
          const t=k/16,u=x+dx*(.46*t+.54*t*t),v=y+dy*(1.7*t-.7*t*t);
          const l=(11+16*random())*(1-.66*t),sign=k%2?1:-1;
          g.strokeStyle=grey(Math.floor(115+70*t+62*random()));
          g.lineWidth=(winter?1.49:2.7)+random()*1.8;
          g.beginPath();g.moveTo(u,v);g.lineTo(u+l*sign,v+side*(8+l*.42));g.stroke();
          for(let n=0;n<6;n++){
            const a=u+n*l*sign/6,b=v+side*n*(8+l*.42)/6;
            // Let sky through after needle drop. Consume the same random
            // values so the curve and tree spacing do not change by season.
            g.lineWidth=winter?.88:1.76;g.beginPath();g.moveTo(a,b);
            g.lineTo(a+sign*(3+random()*6),b+side*(n%2?6:-4+random()*3));
            if(!winter||n===4)g.stroke();
          }
        }
      }
      g.fillStyle='#473c34';g.beginPath();g.moveTo(0,125);
      g.quadraticCurveTo(132,135,508,130);g.quadraticCurveTo(186,128,0,140);g.fill();
      const sprayGeo=new T.PlaneGeometry(1,1,1,2),v=sprayGeo.attributes.position;
      for(let i=0;i<v.count;i++){
        const x=v.getX(i)+.5,y=v.getY(i);
        v.setXYZ(i,x,y,.30*Math.abs(y));
      }
      forms.needle=[sprayGeo,new T.MeshBasicMaterial({map:texture(c),side:T.DoubleSide,alphaTest:.32})];
      const dyes=[
        [0x9bbc60,0x91b951,0xb5ca68],
        [0x79a24b,0x668f49,0x8baa43],
        [0xec943e,0xc56335,0xdcb362,0xb25428],
        [0xa0846e,0xb19577,0x886955,0xa69082]
      ][season],line=G.paths[3];
      const next=[0,2.23];
      for(let i=8;i<23;i++){
        const [x,z]=line[i],[u,v]=line[i+1],d=hypot(u-x,v-z),nx=(z-v)/d,nz=(u-x)/d;
        for(let row=0;row<2;row++){
          const side=row?1:-1;
          for(;next[row]<d;next[row]+=4.25+random()*2.05){
            const t=next[row]/d,lateral=side*(2.47+.42*random());
            const a=x+t*(u-x)+nx*lateral,b=z+t*(v-z)+nz*lateral;
            if(road(a,b)<2.38||platform(a,b,1.3)||wet(a,b))continue;
            const h=12+random()*5.5,r=.14+h*.0035,angle=atan2(-side*nx,-side*nz);
            const dye=pick(dyes),wood=pick([0x443832,0x493f38,0x5c493a]);
            const base=3.9+random()*1.94,bearing=angle+random()*1.35-.68;
            put('trunk',a,grade+h*.496,b,r*2,h*1.01,r*2,wood,angle);
            const taper=-.58*r/(1.01*h);
            obstacles.push({x:a,z:b,r,bark:[a,grade+rise(a,b)+h*.32,b,1.12*r+taper*h*.329,0,0,taper,6,angle]});
            shadow(a,b,2.9,2.3);
            for(let n=0;n<3;n++){
              const k=n*.74-.76;
              spray(a+k*nz,b-k*nx,.92,.33+.28*random(),angle+.62*n,n+1,grassTint);
            }
            put('dapple',a+1.62,grade+.069,b+1.9,8,7.1,1,0xffffff,angle,-PI/2,0,true);
            // Wide lower limbs reach over the path. Keep at least 3 m of
            // clearance. The upper, rising spirals taper toward the leader.
            for(let j=0;j<26;j++){
              const p=j/25,y=grade+base+p*(h-base-.38);
              const az=bearing+j*2.4+.38*random(),pitch=.22+.35*p+.22*random();
              const w=(4.2+random()*1.27)*(1-.80*p*p);
              const length=w*cos(pitch),up=w*sin(pitch);
              if(j<5)put('limb',a+length*.37*sin(az),y+up*.37,b+length*.37*cos(az),
                .081,w*.74,.081,wood,az,atan2(length,up),0,true);
              put('needle',a,y,b,w,w*.57,w*.42,j%5?dye:pick(dyes),az-PI/2,(j%2?1:-1)*(.57+random()*.64),pitch, true);
              // Softer interior foliage fills in the gaps between the long sprays.
              if(!winter&&j%6===3)put('leaf',a+.28*length*sin(az),y,b+.28*length*cos(az),
                w*1.32,w*1.17,1,dye,az,.46*sin(j));
            }
          }
          next[row]-=d;
        }
        // Gaps between tussocks reveal the pond and waterbirds on the right.
        for(let p=0;p<d;p+=.97+random()*.61){
          const verge=2.61+random()*.57,vx=x+nz*p,vz=z-nx*p;
          for(const side of [-1,1]){
            const a=vx+side*nx*verge,b=vz+side*nz*verge;
            if(road(a,b)<2.59)continue;
            spray(a,b,1.42,.31+.33*random(),atan2(nx,nz),i%5,grassTint);
            if(side>0)put('bud',a+nx*1.78,grade-.16,b+nz*1.78,1.79,.72+.93*random(),1.25,
              pick(palette),atan2(nx,nz),.45,0,true);
          }
          if(sin(vx)*.36+cos(vz*.28)<-.65)continue;
          const offset=4.1+random()*1.38,a=x+nz*p-nx*offset,b=z-nx*p-nz*offset;
          if(road(a,b)<3.54||wet(a,b)||shore(a,b)<1.1)continue;
          const h=1.42+random()*1.08;
          for(const q of [0,1.33])spray(a,b,1.81,h*(1-.16*q),atan2(nx,nz)+q,9+i%3,pick(reedTints));
          spray(a+nx*.85,b+nz*.85,1.41,.74,atan2(nx,nz),i%4,grassTint);
        }
      }
    }
    seed=257101;
    cypressWalk();
    // Drifts of sulfur cosmos on the open ground below the dam. Follow the
    // path in staggered swathes, leaving gaps for access to the meadow.
    if(summer||autumn){
      seed=83022;
      // Smaller drifts fill the near foreground; the land mask takes over
      // beyond the detail cells. Keep the seat and surrounding path open.
      for(let j=0;j<2000;j++){
        const t=2.4*j,r=62*Math.sqrt(random()),x=-395+r*cos(t),z=656+.72*r*sin(t);
        if(road(x,z)<3.65||occupied(x,z)||sin(x*.19)+cos(z*.16)<-.77)continue;
        const tint=pick([0xffe789,0xffb873,0xffeac5,0xfff4c8]);
        const a=random()*PI,h=.52+random()*.42;
        spray(x,z,1.66+random()*.76,h,a,j%7?6:3,tint);
        spray(x+.13,z-.2,1.85,h*.84,a+1.44,j%3?4:6,grassTint);
        if(j%4===0)shadow(x,z,4.5,3.45);
      }
      const route=spurs[7];
      for(let i=3;i<=4;i++){
        const [x,z]=route[i-1],[u,v]=route[i],d=hypot(u-x,v-z),a=atan2(u-x,v-z);
        for(let t=8;t<d-12;t+=1.07){
          const cover=.52+.31*sin(t*.136)+.18*sin(t*.363+1.8);
          const breakLine=1.64+1.19*sin(t*.075)+.41*cos(t*.54);
          for(let row=0;row<14;row++){
            if(cover<.22||row>5+9*cover||random()<.097)continue;
            const side=i===3?-1:1;
            const k=side*(3.45+breakLine+row*.87+1.25*random()+.77*cos(t*.19)),s=t+random();
            const cx=x+s*sin(a)+k*cos(a),cz=z+s*cos(a)-k*sin(a);
            if(!inPark(cx,cz)||road(cx,cz)<3.48||occupied(cx,cz))continue;
            const h=(autumn?1.16:.88)*(.65+.54*random()+.1*sin(cx*.9+cz));
            const color=pick([0xf6dc92,0xffefba,0xfff4c9,0xe6ad75]);
            const meadow=sin(cx*.31+cz*.42)+.56*sin(cx*1.67-cz*.7);
            spray(cx,cz,1.92,h,a+1.81*random()-.91,meadow<-.91?5:6,color);
            if(row<5)spray(cx,cz,1.58,h*.84,a+1.56,random()<.48?3:6,grassTint);
            if(row===0){
              const verge=side*(3.71+.35*cos(t*.42));
              const gx=x+s*sin(a)+verge*cos(a),gz=z+s*cos(a)-verge*sin(a);
              if(road(gx,gz)>3.4&&!occupied(gx,gz))spray(gx,gz,1.29,h*.6,a,meadow<.45?3:7,grassTint);
              shadow(cx,cz,4.2,3.2);
            }
          }
        }
      }
    }
    seed=fishSeed;
    parkLight.value=parkMask();
    // Keep the first wetland encounter in the approach to the observation deck.
    pools.unshift([-293,.018,336],[-295,.018,333]);
    const approach=p=>hypot(p[2]+300,p[3]-337);
    sandBanks.sort((a,b)=>approach(a)-approach(b));
    flats.push(...Fishing.shallows(scene,0,sandBanks));
    for(const {k,items,local,x,z} of batches.values()){
      const mesh=new T.InstancedMesh(...forms[k],items.length);
      const c=new T.Color();
      items.forEach(([m,tint],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.setHex(tint))});
      // Root transforms are fixed. Culling swaps only geometry or visibility.
      mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;
      mesh.name='北雁湖 · '+k;mesh.computeBoundingSphere();scene.add(mesh);
      if(k==='fly'&&!lensSamples.length)lensSamples.push(mesh);
      // Tree trunks switch geometry with distance. Only the buildings
      // and fixed details have immutable autofocus bounds.
      if(k==='block'||k==='detail')mesh.userData.fixedOccluder=true;
      if(k==='trunk'||mesh.userData.fixedOccluder)occluders.push(mesh);
      if(k==='trunk'){
        mesh.material=stem;
        near.push({mesh,x,z,bark:true});
      }else if(local||k==='stone')near.push({mesh,x,z,radius:local?238:445});
    }
    // Only schools beside the observer need live transforms. Feeding and
    // photographed prey use the same orbits, including the return to the post.
    const fish=[];
    for(const [cx,,cz] of posts)for(let j=0;j<7;j++){
      const r=1.1+random()*2.7;
      if(shore(cx,cz)<r+1.8||road(cx,cz)<r+3)continue;
      fish.push({cx,cz,r,flat:.6+random()*.28,a:random()*6.28,w:(j%2?1:-1)*(.14+.06*random()),
        size:.13+random()*.17,bob:random()*6.28,color:pick(['#93ab88','#adab7d','#7e876a'])});
    }
    const reflection=shoreView(T,renderer,batches,forms,hill,scene.fog,lakeSurface.uniforms);
    const school=Fishing.school(scene,fish,0);
    const visitors=BeiyanLife.create(T,scene,plan,floor,season,obstacles);
    const feeding={line:0,wet:swimmingWater,posts,shoals:flats};
    const lakeLife={pads,feeding,fish,fishMesh:school.mesh};
    // Project the actual, current bird plate onto the water plane. It is
    // parented to that bird, so leaving the frame also removes the image.
    const birdPlane=new T.PlaneGeometry();
    function waterBird(body,b){
      let mesh=body.userData.onLake;
      if(!b.water||!b.inFrame||b.depth>36||b.y>1.1){
        if(mesh)mesh.visible=false;
        return;
      }
      if(!mesh){
        const material=new T.ShaderMaterial({
          transparent:true,depthWrite:false,side:T.DoubleSide,
          uniforms:{plate:{value:null},t:time,grain:{value:pigment}},
          vertexShader:`varying vec2 tex;varying float above;
            void main(){
              tex=uv;
              vec3 p=(modelMatrix*vec4(position,1.)).xyz;
              above=p.y;
              vec3 eye=cameraPosition;
              p.y=-p.y;
              vec3 landing=mix(eye,p,(eye.y-.005)/max(.08,eye.y-p.y));
              gl_Position=projectionMatrix*viewMatrix*vec4(landing,1.);
            }`,
          fragmentShader:`uniform sampler2D plate,grain;uniform float t;
            varying vec2 tex;varying float above;
            void main(){
              if(above<0.)discard;
              vec2 ripple=texture2D(grain,tex*vec2(.04,.57)+vec2(.015,.18)*t).rg-.5;
              vec2 p=tex+vec2(.14*ripple.x+.083*ripple.y,ripple.y*.022)*(.52+.86*above);
              vec4 a=texture2D(plate,p);
              a.rgb=mix(a.rgb,vec3(.058,.16,.205),.35);
              gl_FragColor=vec4(a.rgb,a.a*clamp(.56-.38*above+.4*ripple.x,.08,.54));
              #include <colorspace_fragment>
            }`
        });
        material.forceSinglePass=true;
        mesh=new T.Mesh(birdPlane,material);
        mesh.frustumCulled=false;body.userData.onLake=mesh;body.add(mesh);
      }
      mesh.visible=true;
      mesh.material.uniforms.plate.value=body.material.map;
    }
    // Keep the full road geometry out of the lake spawn draw list. Build
    // once as we reach the north shore, not while panning over the water.
    let connector,warmup;
    function buildApproach(){
      warmup=null;
      if(!connector)connector=link.create(streetGroup,T,season,leaves,city,grass);
    }
    const streetGroup=new T.Group();
    scene.add(streetGroup);
    let lastX=Infinity,lastZ=Infinity;
    return {obstacles,occluders,lakeLife,waterBird,lensSamples,blocksBoat:visitors.blocks,setSplats:()=>0,
      tick(t,camera,reduce){
        time.value=reduce?0:t;
        visitors.tick(time.value,camera);
        reflection.update(camera);
        const {x,z}=camera.position;
        if(school.mesh.visible)school.update(time.value);
        // A race can finish while the player is stopped at the gate.
        if(z< -555)connector?.updateSigns?.();
        if(Math.abs(x-lastX)+Math.abs(z-lastZ)<4)return;
        lastX=x;lastZ=z;
        if(link&&!connector&&z< -445){
          if(z< -640){
            if(warmup!=null)cancelIdleCallback(warmup);
            buildApproach();
          }else if(warmup==null&&typeof requestIdleCallback==='function'){
            warmup=requestIdleCallback(buildApproach,{timeout:1800});
          }
        }
        streetGroup.visible=z< -555;
        school.mesh.visible=posts.some(([a,,b])=>(a-x)**2+(b-z)**2<66**2);
        for(const cell of near){
          const d2=(x-cell.x)**2+(z-cell.z)**2;
          // A small hysteresis band prevents whole batches from oscillating
          // between two detail levels while turning near a tile boundary.
          const limit=(cell.bark?365:cell.radius)+(cell.active===undefined?0:cell.active?6:-6);
          cell.active=d2<limit*limit;
          if(cell.bark)cell.mesh.geometry=cell.active?pole:farPole;
          else cell.mesh.visible=cell.active;
        }
      },
      dispose(){if(warmup!=null)cancelIdleCallback(warmup);connector?.dispose();birdPlane.dispose();reflection.dispose();textures.forEach(t=>t.dispose());farPole.dispose()}};
  }
  return {plan,chart,board,driveLane,walkable,floor,road,district,waterDist,swimmingWater,spots,birds,meadowSeats,route,create};
})();
