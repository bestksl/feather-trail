// Poses are sampled without mutating the simulation. Rendering, AF and the
// shutter can all sample the same instant, even while new textures are loading.
const Wildlife=(()=>{
  const guestLists=[[3,4,5],[1,2],[0,1,2],[9,10,11],[3,4,5],[],[],[],[]];
  // The first three load first. Species can live at several sites
  // without duplicating their permanent guide IDs or textures.
  const residents=[[0,1,2,9,10,11],[3,4,5,12,13,14],[6,7,8,15,16,17,24,25,26],
    [0,1,2,6,7,8],[18,19,20,21,22,23,0,1,10,11],[27,28,29],[6,7,8,15,26,29,16,25,0,1,10,13,19,23],[6,15,26,7,8,16,0,1,4,13,29,25],
    [6,0,8,15,26,7,29,1,4,13,22,23,19,10,2,9]];
  // Guide IDs, not mesh IDs. Short-eared owl uses the ground-bird body,
  // and several daytime raptors share an owl mesh.
  const owlSites=new Map([
    [27,13],[157,13],[158,13],[370,13],[371,13],[402,13],
    [28,8],[155,8],[156,8],[159,8],[372,8],[373,8]
  ]);
  const owlStop=id=>owlSites.get(id);
  function nearby(id,viewer){
    if(site!==5||!viewer||!owlSites.has(id))return true;
    const centre=Shushan.stations[owlStop(id)];
    return Math.hypot(viewer.x-centre.x,viewer.z-centre.z)<=38;
  }
  // Secondary habitats keep one permanent ID, sound and journal entry.
  const additional=[
    [149,185,212,224,229,233,247,250,270,286],
    [151,213,226,230,239,248,254,255,259,316,406,408],
    [32,33,34,38,40,42,44,45,48,49,50,54,55,56,61,62,63,69,73,75,81,108,128,133,136,363,374,375,385],
    [35,36,41,46,47,52,53,57,58,59,74,76,77,131,132,360,376,394],
    [146,148,151,167,169,177,182,184,188,192,203,212,213,226,228,229,230,232,233,237,239,242,244,248,251,255,265,269,274,278,386,406,408],
    [66,71,72,80,82,96,105,106],
    [30,31,33,34,37,38,39,40,43,44,45,46,47,50,51,61,64,67,68,71,72,92,96,98,99,101,107,113,114,116,117,120,123,124,135,137,153,174,189,222,223,330,332,360,363,374,375,376,377,385,403,418],
    [32,33,34,35,36,37,38,39,40,41,42,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,62,63,64,67,68,71,72,73,74,75,76,77,78,80,81,90,91,92,95,96,97,98,99,105,106,108,110,111,112,113,114,115,120,125,127,128,131,133,136,179,180,181,196,219,220,222,273,303,330,332,354,360,361,362,374,376,385],
    [42,46,48,49,52,53,54,55,56,57,58,59,60,62,71,72,73,74,75,76,77,78,80,81,83,90,108,131,132,136,149,151,174,185,196,201,205,212,219,220,222,223,224,229,233,245,247,324]
  ].map(ids=>new Set(ids));
  // The retired grove used to be the only location for these 22 visitors.
  // Keep their original catalogue and album IDs (including old photos from
  // site 0). Share the existing encounter budget at each new habitat.
  for(const [site,ids] of [
    [1,[288,299,310,311]],                    // orchard and seed trees
    [2,[141,202,325,369]],                    // reeds, grass and farmland
    [3,[266,306,321]],                        // leaf litter and scrub
    [4,[285,300,337,351,358,412,413,417]],   // woodland slopes
    [8,[209,329,391]]                         // lake margins and thickets
  ])for(const id of ids)additional[site].add(id);
  const riverVisitor=id=>additional[7].has(id);
  // This island has its own roster. Keep the original home map for every
  // bird so pre-existing guides, saved photos and race eligibility are stable.
  const islandIDs=new Set([32,35,36,41,42,48,49,52,53,54,55,56,57,58,59,60,62,63,69,73,74,75,76,77,
    78,80,81,83,90,91,95,97,108,110,111,112,115,128,129,130,131,132,133,134,136,138,160,178,179,180,
    181,196,219,220,301,303,349,354]);
  const islandVisitor=id=>islandIDs.has(id)||additional[6].has(id);
  const visits=(site,id)=>id>=30&&(site===6?islandVisitor(id):additional[site].has(id)||Catalog[id]?.place===site);
  // Game seasons group late spring with summer and autumn with winter.
  // A negative season is the union, useful for guide data and simulation tests.
  const added=typeof Catalog==='undefined'?[]:Catalog.slice(30);
  const model=id=>id<30?id:Catalog[id].base;
  const seasons={all:null,warm:[0,1],cold:[2,3],pass:[0,2]};
  const periods=id=>id>=30?seasons[Catalog[id].season]:id===18||id===21?[0,1]:id===20?[2,3]:null;
  const present=(id,season)=>!(season>=0)||!periods(id)||periods(id).includes(season);
  // The first suggested night subject lives on the shore below the climb.
  // Keep the compact multiplayer roster and its numeric keys intact.
  // Both online mountain editions use the rotating pitta. The selection
  // screen and first texture batch can run before their code arrives.
  const rotatingPitta=(site,id)=>site===4&&id===18&&(typeof Shushan!=='undefined'?Shushan.big:
    typeof document!=='undefined'&&!!document.documentElement?.dataset?.scenes);
  function lineup(site,season){
    const ids=residents[site].filter(id=>present(id,season)&&!rotatingPitta(site,id));
    if(site===5)ids.sort((a,b)=>Number(owlSites.has(a))-Number(owlSites.has(b)));
    return ids;
  }
  const starters=(site,season)=>residents[site].slice(0,3).filter(id=>present(id,season)&&!rotatingPitta(site,id));
  // Direction in each source image: -1 looks left, +1 looks right.
  const restFace=[-1,1,-1,1,-1,1,-1,1,-1, 1,1,1,1,1,1,1,1,1, ...Array(12).fill(1)];
  const rates=[5.2,4.7,5.1,5.7,5.2,3.7,2.35,4.5,4.2, 4.1,5.6,4.5,4.8,4.7,5.1,2.05,3.6,2.45,
    5.1,6.3,4.8,4.7,4.2,3.6,1.95,3.68,3.4,3.72,4.2,2.58];
  rates.push(2.32,5.4,4.9);
  const flightModel=id=>id<30?id:(Catalog[id].flight??Catalog[id].base);
  const falcon=id=>id>=30&&Catalog[id].latin.startsWith('Falco ');
  // Historical route weights also control bends, approach speed, banks
  // and airspace clearance. Keep them independent of the wing clock.
  const tempo={0:8.3,1:5.6,3:9.1,6:2.45,9:4,10:7.7,11:5.4,15:1.93,19:8.2,22:4.45,
    178:7.2,179:6.8,222:6.4,224:9.8,245:7.6,247:8.7};
  function routePace(id){
    if(tempo[id])return tempo[id];
    const m=flightModel(id),b=id>=30?Catalog[id]:null;
    const style=behavior(id).key;
    const base=falcon(id)?3.7:style==='aerial'?5.6:style==='glean'?7:style==='raptor'?2.45:rates[m];
    if(!b?.motionScale)return base;
    const ratio=Math.min(1.39,Math.max(.8,Math.sqrt((base<3.2?.92:.56)/b.motionScale)));
    return base*ratio;
  }
  function grove(id){return id===224||id===3||id===4||id===9||id===13||id===245}
  for(const bird of added){
    restFace.push(bird.right?1:-1);
  }
  // A shared animation model does not confer a habitat. Several hawks and
  // swifts use the cormorant model, and rails may use a ground bird model.
  const duck=id=>id<30?id===7||id===8:Catalog[id].family==='游禽'||id===80||id===81||id===109;
  const diver=id=>id===81||behavior(id).key==='dive';
  const dabble=id=>behavior(id).key==='dabble';
  const wetFamilies=new Set(['游禽','鹤鹭鹈鹕','鸻鹬','秧鸡','鸥类']);
  // Kingfishers use raised fishing posts. Only swimmers get a water lane.
  const waterside=id=>id<30?[0,6,7,8,15,16,17,24,25,26,29].includes(id):
    wetFamilies.has(Catalog[id].family)||Catalog[id].family==='翠鸟佛法僧'&&model(id)===0;
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const range=(a,b)=>a+(b-a)*Math.random();
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
  const tracked=(id,key=id)=>typeof CallTrail!=='undefined'&&CallTrail.tracks(id,key);
  const singing=id=>typeof CallTrail!=='undefined'&&CallTrail.singing?.(id);
  // Pin the territory, not the pose. Bound every destination relative to
  // the original perch so consecutive short flights cannot drift away.
  const localMove=(a,p)=>!a.callHome||dist(p,a.callHome)<=4&&Math.abs(p[1]-a.callHome[1])<2;
  let site=-1,period,low,actors=[],visitors,spots,now,nextCall,lastEvent,nextVisit,lastGuest;
  // In the daytime room, permanent Shushan anchors are identical on all
  // devices. Keep species on disjoint circuits and stagger their takeoffs.
  // Each row: species, indices in its habitat, seconds per stop, initial offset.
  const routes=[
    [18,[0,1,0,2],24,0],[19,[0,1],17,4.1],[21,[2,10],16.6,9.3],
    [23,[3,6],18.7,7.4],[10,[4,5,8],20.1,3.2],[11,[0,1,3],16.4,6],
    [22,[0,1,2],22,8.3],[0,[6,8,9],16.7,2.9],[1,[0,2,4],14.8,8.6]
  ];
  let room=null,entry=null;
  function itinerary(id,path,interval,offset,phase){
    return {id,path,interval,offset,phase,face:1,landed:0,trip:null,size:.99+.05*Math.sin(phase),
      span:1.35,stretch:.027*Math.cos(phase),wait:0};
  }
  // Derive both endpoints and the wing beat directly from authoritative
  // seconds. No local timers to replay on late join or returning from a tab.
  // A shared launch advances this leg to the server's timestamp. The bird
  // waits on the next branch until its ordinary route catches up.
  function routeAt(a,t,command){
    const {id,path,interval,offset,phase}=a;
    const leg=Math.floor((t+offset)/interval),i=leg%path.length;
    const from=path[i],to=path[(i+1)%path.length],prev=path[(i+path.length-1)%path.length];
    const duration=Math.min(4.92,3.68+dist(from,to)*.17);
    const begin=interval*leg-offset,scheduled=begin+interval-duration;
    const start=command>=begin&&command<scheduled?command:scheduled;
    const direction=(p,q)=>Math.sign(q[0]-p[0]||q[2]-p[2])||1;
    const landed=t>=start+duration;
    a.at=landed?to:from;a.face=t>=start?direction(from,to):direction(prev,from);
    a.landed=landed?start+duration:begin;
    a.look=begin+2.1+((leg+phase)%4);
    a.wait=landed?Math.max(0,begin+interval-t):0;
    if(t<start||landed)a.trip=null;
    else if(a.trip?.start!==start){
      a.trip={from,to,type:'flight',start,duration,rate:routePace(id)*(.94+.07*Math.sin(phase+leg)),
        height:.91+Math.min(.85,dist(from,to)*.068),bend:.09*Math.cos(phase+leg),glide:true,departFace:direction(prev,from)};
    }
    return a;
  }
  function syncRoom(t,commands={},emit){
    if(site!==4||period!==1||!Number.isFinite(t)){
      room=null;return;
    }
    if(!room){
      const main=new Map();
      for(const [id,indices,interval,offset] of routes){
        const path=indices.map(i=>driller(id)&&bark.length?bark[i%bark.length]:Shushan.spots(id)[i]);
        main.set(id,itinerary(id,path,interval,offset,id*1.724));
      }
      room={main,members:[],requests:new Map(),reserved:new Set([...main.values()].flatMap(a=>a.path))};
    }
    room.time=Math.max(room.time||0,t);room.commands=commands;
    for(const a of room.main.values()){
      const last=a.trip;
      routeAt(a,room.time,commands[a.id]);
      if(a.trip&&last!==a.trip&&room.time-a.trip.start<.3)emit?.('wings',a.id,...a.at);
    }
  }
  function roomMember(a,i){
    if(!room)return a;
    if(!room.members[i]){
      const route=itinerary(a.id,[a.home,a.refuge],26,1.5+i*.83,a.phase);
      Object.assign(route,{key:a.key,home:a.home,refuge:a.refuge,size:a.size,feeding:a.feeding,towerSeat:a.towerSeat});
      room.members[i]=route;
    }
    const command=room.commands[a.id];
    return routeAt(room.members[i],room.time,command==null?undefined:command+(i%5)*.083);
  }
  // Local flocks and individual visitors used to book the same twig.
  // Index physical contacts once, including escape branches, even if
  // their occupant is temporarily outside the renderer's search range.
  const roostCells=new Map(),roostTrees=new Set();
  const cell=(x,z)=>Math.floor(x/4)*65536+Math.floor(z/4);
  let residentsAtStops=[];
  function reserveRoost(members){
    residentsAtStops=members;
    roostCells.clear();roostTrees.clear();
    for(const a of members)for(const p of new Set([a.home,a.refuge,...a.branches||[],...a.rests||[],...a.stones||[],...a.fields?.[1]||[]])){
      if(!p)continue;
      if(p.tree!=null)roostTrees.add(p.tree);
      const [x,,z]=p,k=cell(x,z);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const key=k+i*65536+j;
        if(!roostCells.has(key))roostCells.set(key,[]);
        roostCells.get(key).push(p);
      }
    }
  }
  // Avoid booking two contacts along the same sightline at a nearby stop.
  // Compare rays at the nearer bird, independently of focal length or yaw.
  function aligned(p,q){
    const x=p[0]-lakeView.x,y=p[1]-lakeView.y,z=p[2]-lakeView.z;
    const u=q[0]-lakeView.x,v=q[1]-lakeView.y,w=q[2]-lakeView.z;
    const aa=x*x+y*y+z*z,bb=u*u+v*v+w*w,dot=x*u+y*v+z*w;
    return dot>0&&Math.max(aa,bb)<45*45&&aa*bb-dot*dot<.55*.55*Math.max(aa,bb);
  }
  function available(a,p){
    // Never start a flight or swim through the dam or the gatehouse.
    // Changing between the two levels is allowed only out of view.
    if(site===7&&a?.at&&(a.at[2]-20)*(p[2]-20)<0)return false;
    // Reserve both endpoints until landing. A late load must not occupy a
    // departing bird's branch, or a destination already being approached.
    // A singer may switch levels on this trunk while a visitor is in flight.
    if(p.tree!=null&&roostTrees.has(p.tree))return false;
    const reserved=roostCells.get(cell(p[0],p[2]));
    if(reserved?.some(q=>Math.abs(q[1]-p[1])<1.35&&dist(q,p)<1.55))return false;
    let neighbours=0;
    const spread=widePark()&&site!==5;
    const sight=spread&&lakeView&&Math.abs(p[0]-lakeView.x)<45&&Math.abs(p[2]-lakeView.z)<45;
    if(sight)for(const b of lakeView.neighbours){
      if(aligned(p,b.trip?.to||b.at||b.home))return false;
    }
    for(const b of actors){
      if(b===a)continue;
      if(p.tree!=null&&(b.at.tree===p.tree||b.trip?.to.tree===p.tree))return false;
      if(sight&&aligned(p,b.trip?.to||b.at))return false;
      const d=dist(b.at,p),to=b.trip?dist(b.trip.to,p):Infinity;
      if(Math.min(d,to)<=1.52)return false;
      // Leave a patch for the next tree. This counts individuals with
      // independent territories, not the members of a social flock.
      if(spread&&Math.min(d,to)<5.5&&++neighbours>=2)return false;
    }
    return true;
  }
  const cadence=id=>Math.max(.7,Math.min(1.65,routePace(id)/5));
  function rest(a,t,delay){
    if(!low&&duck(a.id))delay=Math.min(delay,3.8+.95*Math.sin(a.phase+t));
    // A bird watching a school needs longer than an ordinary twig hop.
    else if(feeding?.spots(a.id)?.includes(a.at))delay=Math.max(delay,range(7,13));
    else if(!low&&lively(a.id))delay=Math.min(delay,range(1.2,3.2));
    if(!low&&!duck(a.id)&&!a.guest){
      delay*=habit(a.id)[1];
      if(a.at.layer==='ground')delay=Math.max(delay,5.2);
      if(behavior(a.id).key==='aerial')delay=.32+.18*Math.sin(t+a.phase);
    }
    // Each bird has a consistent margin during this encounter. Keep
    // the original radius for guided subjects and motion reduction.
    if(a.tolerance==null&&!low&&owlStop(a.id)==null&&!rail(a.id))
      a.tolerance=.991+.033*Math.sin(a.id*3.06+.79)+.022*Math.cos((a.phase||0)*3.41+a.id);
    a.landed=t;a.due=t+delay;a.look=t+range(1.3,3.8)/cadence(a.id);
    a.span=range(.75,1.55)/cadence(a.id);a.stretch=range(-.032,.024);
  }
  // Stable field-guide IDs, independent of sprite/flight shape. Ranges are
  // inclusive. Build once, so simulation and exposure use the same lookup.
  const ecology=[];
  function guild(key,label,layers,stay,near,ids){
    const profile={key,label,habit:[layers,stay,near]};
    for(const spec of ids){
      const [first,last]=Array.isArray(spec)?spec:[spec,spec];
      for(let id=first;id<=last;id++){
        if(ecology[id])throw Error('Duplicate field behaviour '+id);
        ecology[id]=profile;
      }
    }
  }
  guild('plunge','临水守望，俯冲捕鱼','water',1.12,.73,[0,178,179]);
  guild('pounce','低枝守望，突袭水边猎物','water low',1.05,.68,[180,181]);
  guild('dabble','浮游、倒立取食','water',1.1,.68,[7,8,30,41,42,[51,59],331,394]);
  guild('graze','结伴游弋，低头采食','water',1.5,.58,[[31,40],377,393]);
  guild('dive','潜水觅食，浮出换气','water',.92,.76,[[43,50],[60,63],330,[374,376],378,379,419]);
  guild('dry','水边停歇理羽','water rock',1.5,.51,[26,418]);
  guild('stalk','浅水静候，伸颈突刺','water',1.47,.77,[6,15,29,65,66,70,71,72,73,74,75,76,78,403]);
  guild('stride','穿行草滩，低头啄取','water ground',1.26,.69,[24,64,67,77,360,361,362]);
  guild('sweep','低头左右扫食','water',1.22,.77,[17,25,68]);
  guild('scoop','水面巡游，俯首兜鱼','water',1.36,.58,[69,363]);
  guild('rail','沿草丛边缘走停觅食','ground low',.89,.82,[79,[82,86],97,338,346]);
  guild('paddle','在浮叶间点头短游，受惊时扑翅踏水','water',1.05,.77,[80]);
  guild('coot','在水面游弋、潜水取食，受惊时蹬水疾走','water',1.1,.66,[81]);
  guild('spin','在水面旋游、啄取浮食','water',.98,.82,[109]);
  guild('plover','短跑、急停、啄食','ground rock',.84,.78,[[87,95],333]);
  guild('probe','泥滩连续探食','ground rock',1.05,.8,[16,96,[98,102],[104,108],[110,125],339,364,[380,385]]);
  guild('tern','水面巡飞，急降觅食','water',.51,.4,[128,129,133]);
  guild('gull','沿水面滑翔搜食','water',.74,.5,[[130,132],[134,138]]);
  guild('game','林地缓行，低头刨食','ground',1.4,.88,[126,139,140,343,390,392,404]);
  guild('walk','地面迈步啄食','ground low',1.05,.78,[[149,153],205,[206,210],214,215,[258,261],[304,309],359,413]);
  guild('seed','草籽间短跳啄食','ground low',.86,.86,[4,[297,299],310,[317,329]]);
  guild('thrush','林下短跑、跳跃翻找落叶','ground low',1.13,.82,[18,20,22,141,182,[248,252],[262,273],280,281,284,285,290,336,358,391,405,414]);
  guild('soil','在松土间探取昆虫','ground',1.13,.77,[9,103]);
  guild('wag','沿石岸快走，停步摆尾','rock ground',.79,.79,[1,282,283,[292,295],[300,303],388,389]);
  guild('bark','攀附树干，连续叩击','trunk',1.1,.72,[11,183,184,185,352]);
  guild('owl','隐蔽停栖，转头侦听','fork',1.64,.7,[27,28,[155,158],[370,373],402]);
  guild('quarter','低空往复巡猎','low fork',.78,.48,[159,[171,173]]);
  guild('raptor','高处观察，展翼巡猎','top crown',1.33,.39,[[160,170],[174,176],[186,189],332,340,350,351,[365,369],399,400,401]);
  guild('aerial','连续飞行，转向追虫','top',.38,.42,[127,154,222,223,341,[347,349],[354,356]]);
  guild('sally','离枝追虫，折返原枝','fork crown',.74,.73,[2,177,[193,202],[274,279],[286,289],291,296,335,337,386,387,395,411,416]);
  guild('reed','芦苇和高草之间短跳','low',.57,.92,[211,[216,221],245,344,353]);
  guild('scrub','低层灌丛间穿梭','low fork',.7,.9,[14,225,226,227,228,232,246,415]);
  guild('glean','在树冠细枝间跳动找虫','crown top',.56,.91,[3,10,19,[190,192],212,213,224,[229,231],[233,239],247,255,334,342,357,406,407,408]);
  guild('nectar','枝梢间探花取食','crown top',.63,.9,[396,397,398]);
  guild('fruit','高枝间取食果实','crown fork',.88,.81,[12,13,21,[240,244],253,254,256,257,[311,316],409,410,412]);
  guild('canopy','树冠间换枝、观察','top crown fork',1.02,.53,[5,23,[142,148],203,204,345,417]);
  const behavior=id=>ecology[id];
  const habit=id=>ecology[id].habit;

  // A guild chooses where a bird can feed. A field mark specifies what to
  // watch for there. Never infer it from a borrowed flight mesh or a name.
  // Flight parameters: beat rate scale, wrist lag (rad), downstroke bias,
  // bank response, coast length and beats per bounding/burst cycle.
  const wingStyles={
    dart:  [1.12,.26,.12,1.15,.47,0],
    bound: [1,.29,.17,1.03,.64,5.8],
    skip:  [1.03,.31,.16,1.12,.59,4.95],
    dash:  [1.12,.30,.16,1.08,.69,7.2],
    fan:   [1.05,.36,.19,1.19,.94,0],
    swift: [1.04,.21,.12,1.34,1.41,0],
    sail:  [.94,.48,.22,.88,1.43,0],
    glide: [.89,.62,.27,.86,1.54,0],
    hawk:  [1.29,.42,.17,1.13,1.06,5.2],
    falcon:[1.21,.32,.14,1.24,.98,0],
    quiet: [.96,.55,.23,.97,1.13,0],
    broad: [1,.67,.28,.79,.88,0],
    steady:[1.06,.45,.21,.89,.81,0],
    row:   [1.17,.36,.19,.93,.43,0],
    sprint:[1.27,.29,.14,1.06,.24,0],
    burst: [1.16,.42,.26,.98,.67,0],
    wave:  [1.07,.38,.18,.95,.69,4.2]
  };
  const marks=[];
  function mark(kind,flight,period,cue,ids){
    const [speed,lag,drive,bank,coast,run]=wingStyles[flight];
    const style={kind,flight,period,cue,speed,lag,drive,bank,coast,run};
    for(const group of ids){
      const [first,last]=Array.isArray(group)?group:[group,group];
      for(let id=first;id<=last;id++){
        if(marks[id])throw Error('Duplicate motion for bird '+id);
        marks[id]=style;
      }
    }
  }
  // Shorelines, mudflats and emergent vegetation.
  mark('sight','dart',3.15,'探身盯住水面，点头再出击',[0]);
  mark('sight','fan',3.68,'俯看水纹，抬冠换个角度',[178]);
  mark('sight','fan',2.75,'凝视水下，空中定点后下扎',[179]);
  mark('stake','dart',3.86,'高处守候，探身锁定猎物',[180,181,416]);
  mark('stir','broad',3.6,'抬脚扰水，缩颈后迅速刺鱼',[6,403]);
  mark('spear','broad',5.85,'长时间静候，折颈蓄力出击',[15,75,78]);
  mark('spear','steady',4.27,'伸颈跟踪，停一下再下嘴',[76,74]);
  mark('ambush','broad',5.41,'压低肩颈，忽然向前探击',[29,65,73]);
  mark('reedbill','steady',4.95,'收身仰喙，沿芦苇缝窥视',[66,71,72]);
  mark('reedbill','broad',6.13,'伸直颈部，喙尖朝天隐蔽',[70]);
  mark('step','steady',3.12,'跟步搜寻地面小虫',[77]);
  mark('step','glide',4.23,'缓步低头，长嘴向下探找',[24,360]);
  mark('crane','broad',5.01,'迈步俯探，直颈抬头远望',[64,67,361,362]);
  mark('stilt','steady',3.11,'长腿浅涉，连续点水取食',[16]);
  mark('scythe','steady',3.96,'低头入水，横向摆喙扫食',[17,68]);
  mark('scythe','steady',2.87,'反翘长喙贴水往复扫动',[25]);
  mark('wade','steady',3.13,'近水草停步，低头探泥',[96]);
  mark('deep','steady',3.85,'弯嘴探深泥，慢慢提起',[98,99,380,339,364]);
  mark('deep','row',3.39,'细长嘴反复探入泥中',[[100,102]]);
  mark('sew','burst',2.86,'压低重心，像缝纫一样连续探泥',[[104,106]]);
  mark('sew','steady',3.52,'在林下松土中连探几次',[103]);
  mark('chase','dart',2.47,'急走后侧身啄取',[107,114,115]);
  mark('teeter','dash',2.09,'停步时后身一起一伏',[108]);
  mark('wade','row',2.92,'停走交替，向前短探',[[110,113],381,385]);
  mark('lever','row',3.16,'探到石边，侧挑后回看',[116]);
  mark('sew','row',2.73,'向前快探，接连短啄',[117,118,119,124,382,384]);
  mark('peck','sprint',2.16,'短促连啄，间歇抬头',[120,121,122,125]);
  mark('chase','sprint',2.01,'碎步追水线，急停啄食',[123]);
  mark('sift','sprint',2.61,'扁嘴左右浅扫，间歇点啄',[383]);
  mark('spin','row',2.09,'旋游后向水面点啄',[109]);
  mark('plover','sprint',2.45,'快跑几步，停下看再啄',[87,88,89,90,[93,95],333]);
  mark('guard','fan',3.62,'挺胸警戒，走停之间俯啄',[91,92]);
  mark('sneak','burst',2.9,'沿苇边低身潜行，短促翘尾',[79,[82,86],338,346]);
  mark('lily','fan',3.61,'在浮叶间平衡身体，探取小虫',[97]);
  mark('lily','burst',2.33,'点头短游，摆尾钻入水草',[80]);
  mark('coot','row',3.1,'向前划水，沉身潜取水草',[81]);
  mark('dry','steady',5.76,'展开双翅晾羽，颈部转向一侧',[26]);
  mark('dry','glide',6.44,'展开双翅，蛇形长颈慢转',[418]);
  // Surface, diving and open-water birds.
  mark('pair','sprint',3.23,'点头整羽，结伴游弋',[7]);
  mark('upend','row',3.68,'前倾倒立，起身后甩水',[8]);
  mark('skim','sprint',2.35,'贴着浮叶啄取水面食物',[30,331]);
  mark('upend','steady',4.03,'低头探水，昂首换气',[41,42,394]);
  mark('skim','sprint',2.72,'浅浅入水，快速向左右找食',[51,52,59]);
  mark('filter','row',3.74,'宽嘴贴水，左右摆动滤食',[53]);
  mark('upend','row',3.54,'埋头取食，浮起后收拢尾羽',[54,55,57]);
  mark('crop','row',3.09,'短嘴连啄，低头采食嫩叶',[56]);
  mark('upend','sprint',4.35,'长颈下探，细尾高翘',[58]);
  mark('swan','broad',4.73,'长颈弯曲，向下伸入水中',[[31,33]]);
  mark('graze','steady',3.66,'伸颈采食，抬头咽下',[[34,36],40]);
  mark('graze','row',3.15,'低头啄取水草，抬头张望',[[37,39],377,393]);
  mark('pursuit','sprint',3.24,'低头窥水，潜下追鱼',[44,45,374,375]);
  mark('dabchick','sprint',2.8,'压低头颈，轻快潜入水中',[60,61,63]);
  mark('dabchick','row',3.59,'伸长颈部，向前潜游',[62]);
  mark('bottom','sprint',3.41,'收身扎入水下，出水后抬头',[43,[46,50],330,376]);
  mark('bottom','row',4.02,'沉身深潜，上浮时慢慢伸颈',[378,379,419]);
  mark('scoop','glide',5.42,'大嘴向前兜取，仰头吞咽',[69,363]);
  mark('dip','fan',2.38,'俯看水面，轻巧折返入水',[128,133]);
  mark('dip','sail',3.03,'长翼滑行，低头瞄准',[129]);
  mark('skim','fan',2.81,'低掠水面，探头向下啄取',[[130,132]]);
  mark('float','sail',3.26,'缓慢侧转，随水面起伏',[[134,137]]);
  mark('float','glide',4.24,'伸颈环视，平展双翼滑翔',[138]);
  // Understorey, leaf litter and open ground.
  mark('seed','bound',2.42,'跳两步啄几下，抬头剥壳',[4,299]);
  mark('husk','skip',2.11,'凑近草穗，低头处理种子',[297,298]);
  mark('husk','bound',2.72,'低头捡籽，短促合喙',[310,317,[321,329]]);
  mark('reed','bound',2.47,'侧攀草茎，低头啄穗',[[318,320]]);
  mark('probe','wave',3.26,'长嘴探土，抬头抛接昆虫',[9]);
  mark('listen','dash',3.24,'短跑急停，偏头看落叶下的动静',[20,22,265,[268,272],358]);
  mark('leaf','burst',2.85,'蹦跳落地，探身翻找落叶',[18,262,263,264,405]);
  mark('leaf','dash',3.39,'在地面跳走，侧身翻叶',[266,267,248,[249,252],414]);
  mark('brush','steady',4.07,'伏身穿过灌丛，拖尾保持平衡',[141,391]);
  mark('twist','wave',3.79,'伸颈侧转，扭头察看树皮缝隙',[182]);
  mark('cock','skip',2.45,'低枝落地，探头时向上挑尾',[273,280,281,284,285,290,336]);
  mark('scratch','burst',3.14,'在草下短促刨地，接着低头啄取',[126,140]);
  mark('scratch','burst',4.41,'单脚向后刨土，顿步啄食',[139,390,392]);
  mark('train','burst',4.83,'贴地刨食，长尾随重心缓摆',[343,404]);
  mark('bob','row',2.34,'迈步探头，停头后身体跟上',[[149,153],413]);
  mark('crow','steady',3.72,'偏头端详，探嘴翻找',[205,[206,210]]);
  mark('march','dash',2.78,'迈小步低头找籽，偶尔昂首',[214,215,359]);
  mark('march','bound',2.56,'在草间快走，停步轻摆尾',[[304,309]]);
  mark('pry','row',2.75,'向地面探嘴，侧头寻找昆虫',[[258,261]]);
  mark('wag','bound',1.86,'边走边停，上下摆尾',[1,[301,303]]);
  mark('swing','skip',2.13,'站定后左右摆尾',[300]);
  mark('fork','dash',2.46,'溪石间跳动，张合叉尾',[282,388,389]);
  mark('rock','dash',3.14,'立在岩石上，探身后翘尾',[283,294,295]);
  mark('cock','skip',2.31,'跃上溪石后抖尾，向水边俯看',[292,293]);
  // Bark, canopy, shrubs and reed stems.
  mark('drum','wave',4.6,'抵住树干，成串敲击后停听',[11]);
  mark('chip','wave',3.81,'短距离绕干，轻叩树皮',[183,185]);
  mark('chisel','wave',5.12,'慢慢回拉，再用力啄凿',[184,352]);
  mark('fruit','bound',3.05,'探啄果实，抬头吞咽',[12,13,240,[241,244],412]);
  mark('fruit','fan',3.64,'侧身探向枝梢，仰头咽果',[21]);
  mark('toss','row',3.21,'衔果后短促仰头抛接',[253,254]);
  mark('toss','steady',3.38,'侧头挑选，仰头吞果',[256,257]);
  mark('crack','bound',3.34,'稳住头部，反复咬开硬籽',[[311,313]]);
  mark('husk','bound',2.56,'低头取籽，短促抬喙',[314,409,410]);
  mark('hang','skip',2.09,'侧身悬探草穗，啄取细籽',[315,316]);
  mark('peek','skip',2.36,'藏在灌木中探头，快速换枝',[14,225,226,227,228,232,246,415]);
  mark('streamer','fan',3.46,'前倾换枝，长尾向另一侧平衡',[5,417]);
  mark('streamer','steady',3.06,'枝头短停，摆尾扫视周围',[23,203]);
  mark('crow','steady',3.96,'偏头巡视，缓慢贴枝俯看',[204]);
  mark('cuckoo','steady',4.28,'贴枝停候，抬胸扇尾',[142,143,144,145,146,147,148,345]);
  mark('reed','skip',2.24,'依附苇秆，探身啄取草籽',[211,245]);
  mark('cock','skip',2.15,'苇间短跳，高高挑起尾羽',[216,217,344,353]);
  mark('reed','dash',2.58,'攀停苇茎，伸颈窥探芦苇丛',[[218,221]]);
  mark('hang','skip',1.97,'细枝间侧身探向叶背',[3,247]);
  mark('hang','bound',2.19,'双脚抓枝，垂头查看枝下',[10,212,213,408]);
  mark('balance','skip',1.76,'枝尖跳转，长尾反向压低',[19,224]);
  mark('leaflet','wave',2.88,'沿枝条换位，侧头检查叶簇',[[190,192],334,406,407]);
  mark('leaflet','skip',1.89,'快跳后伸颈啄取叶间小虫',[[229,231],[233,239],342,357]);
  mark('twitch','skip',1.66,'碎跳、轻振双翅再探向细枝',[255]);
  mark('fruit','skip',2.28,'在果簇间快速探啄',[396]);
  mark('nectar','dash',2.01,'伸长颈部，弯嘴探花后抽回',[397,398]);
  mark('quiver','skip',2.14,'停枝后尾羽颤动，探身看地面',[2,291]);
  mark('stake','steady',3.75,'静立高枝，向下搜寻',[177,296]);
  mark('sally','dash',2.96,'侧头追踪，向前探身截虫',[193,274,275,276]);
  mark('sally','fan',2.58,'抬头追虫，弹翅离枝',[[277,279],[286,289],335,337,386,387]);
  mark('fork','fan',2.94,'转头看空中，叉尾张合',[[194,196]]);
  mark('streamer','fan',2.84,'轻振翅膀，长尾滞后摆动',[197,395]);
  mark('stake','dash',3.47,'站在显眼枝头，俯瞄后扑下',[[198,202]]);
  mark('flick','dart',2.99,'高枝候虫，侧甩长喙后抬头',[411]);
  // Aerial insectivores and diurnal raptors.
  mark('chase','fan',2.75,'向上追踪，急转追虫',[127]);
  mark('still','quiet',5.29,'贴伏枝头，起飞后柔翼滑翔',[154]);
  mark('air','fan',2.14,'低掠追虫，张开叉尾变向',[222,223]);
  mark('air','swift',2.47,'连拍几下，转入短滑翔',[341,[354,356]]);
  mark('air','swift',3.09,'窄翼疾振，长距离掠空',[[347,349]]);
  mark('sight','sail',4.23,'向下找鱼，展翼停顿后俯冲',[160]);
  mark('hover','fan',3.26,'俯视草地，展开尾羽悬停',[161,186,369]);
  mark('watch','sail',4.71,'林冠上方慢滑，转头搜索',[162,163,175,176,340]);
  mark('watch','glide',5.04,'长时展翼，低头环视地面',[164,165,366,367,400]);
  mark('watch','sail',4.17,'展翼转弯，在水面上方搜寻',[174,332,365,399]);
  mark('stake','hawk',3.64,'低头凝视，短促扑翼后滑行',[[166,170],350,351]);
  mark('quarter','sail',3.97,'翼尖微抬，低空交替倾斜',[[171,173]]);
  mark('track','falcon',3.26,'锁定方向，快速振翅截击',[187,188,368]);
  mark('track','falcon',4.09,'定向凝视，收翅后加速俯冲',[189,401]);
  // Each facial disc and listening sequence has its own joint track.
  mark('owl','quiet',5.1,'先偏头侧听，再缓缓回正',[27]);
  mark('owl','fan',3.3,'左右探看，短暂停顿后回望',[28]);
  mark('owl','hawk',4.4,'在高枝上快速转头远眺',[155]);
  mark('owl','fan',3.7,'探肩俯视，迅速收回',[156]);
  mark('owl','quiet',6.3,'竖起耳羽，拉长身形静伏',[157]);
  mark('owl','quiet',4.2,'目光沿上方移动，追踪飞虫',[158]);
  mark('owl','sail',4.8,'低头沿草丛扫视，缓振低飞',[159]);
  mark('owl','glide',7.6,'缓慢转头，停住后再低头',[370]);
  mark('owl','quiet',5.9,'伸颈竖起耳羽，长时间定住',[371]);
  mark('owl','wave',3.55,'连续两次上下探身，幅度不同',[372]);
  mark('owl','quiet',6.1,'侧耳停候，再俯看林下',[373]);
  mark('owl','quiet',4.9,'左右平移头部，再低头定位',[402]);
  const signature=id=>marks[id];

  // Animation rates (cycles/s), not measured frequencies. Wing shape and
  // flight style matter as well as size: https://doi.org/10.1093/icb/41.2.177
  // Long tails make length a poor proxy for the mass of some songbirds.
  const beats={0:10.4,1:8.1,3:10.9,4:9.3,5:4.1,6:2.25,9:4,10:9,15:1.8,
    19:10.2,22:4.6,23:4.5,178:7.2,179:6.8,222:6.4,224:11.6,245:9.9,247:10.7};
  // Streamers add a lot of measured length without adding much mass.
  // Use the body, not the full length of those rectrices, for the clock.
  Object.assign(beats,{2:8.6,27:3.82,28:4.33,53:4.2,155:4.12,156:5.4,157:3.9,158:4.58,159:3.52,
    197:6.85,300:8.73,365:1.98,366:1.87,370:2.38,371:3.16,372:4.26,373:3.2,
    395:6.71,397:11.3,402:3.57,406:6.58,407:6.18,417:4.25});
  // Separate a direct commuter's brisk recovery from a sustained float
  // or a heavy lift-off. These are playback rates for the game. No change
  // to the historical trip durations, encounter odds or movement network.
  Object.assign(beats,{
    35:3.09,36:2.87,48:5.76,50:5.37,90:8.45,95:8.13,128:5.78,131:4.73,133:4.67,
    139:5.21,141:4.22,151:5.56,153:5.83,163:2.24,174:2.11,196:5.74,203:4.39,
    214:8.92,229:11.44,230:11.57,236:10.89,238:10.72,248:5.57,250:4.72,255:11.78,
    261:5.26,266:5.14,267:4.91,280:8.26,286:10.13,287:9.77,288:10.28,289:10.49,
    297:10.55,298:10.82,310:8.46,317:8.71,318:9.36,321:9.11,322:8.67,324:8.91,
    326:8.32,327:8.05,328:8.57,331:6.85,343:4.31,354:8.21,355:8.46,359:8.64,
    361:1.82,362:1.96,363:1.8,367:2.09,374:4.87,375:5.35,376:5.72,377:3.97,
    378:4.94,379:4.53,384:6.04,385:5.65,388:6.3,389:6.16,390:4.89,392:5.19,
    393:4.23,400:1.94,404:4.79,409:8.28,410:7.8,413:6.37,414:5.11,418:2.61,419:4.84
  });
  const lightGuild={seed:1,glean:1.07,scrub:1.04,reed:1.03,nectar:1.1,
    sally:.94,thrush:.92,fruit:.93,wag:.94,walk:.92,bark:.88,plover:.92,probe:.94,aerial:.85};
  const rhythms=[];
  function rhythm(id){
    if(rhythms[id])return rhythms[id];
    const key=behavior(id).key,weight=lightGuild[key];
    const length=typeof Catalog!=='undefined'?Catalog[id]?.length:null;
    const short=weight&&length&&length<.24;
    const quick=short||id===0||id===3||id===4||id===10||id===19;
    const pace=routePace(id);
    const mark=signature(id);
    const hz=beats[id]??Math.min(11.72,(short?9.25*weight*(.14/length)**.62:pace*.82)*mark.speed);
    const bound=quick&&(key==='seed'||key==='glean'||key==='reed'||key==='scrub'||
      key==='nectar'||key==='wag'||key==='bark'||key==='fruit'||key==='thrush');
    // A kingfisher beats rapidly in flight but waits quietly for its prey.
    const activity=bound||key==='probe'||key==='plover'?Math.min(1.46,Math.max(1,hz/7.95)):1;
    const perch=bound||['thrush','fruit','canopy','sally','raptor','quarter','plunge','pounce','seed','glean',
      'reed','nectar','scrub','walk','wag','game','aerial'].includes(key);
    // Species-level posture and the individual landing phase are separate.
    // Neither the lens nor a second exposure should draw a random number.
    const watch=(quick?.127:key==='raptor'?.316:.212)*(1+.23*Math.sin(7.32*id+.65));
    const reach=(key==='game'?.61:key==='walk'?1.16:key==='graze'?1.32:1)*(.95+.18*Math.cos(id*3.86));
    const tempo=1+.081*Math.sin(id*1.84+.39);
    return rhythms[id]={mark,hz,ratio:hz/pace,bound,quick,activity,perch,glides:!quick||key==='aerial',watch,reach,tempo};
  }
  const frequency=id=>rhythm(id).hz;
  function chooseSeat(id,points){
    if(!points.length)return;
    const [layers]=habit(id);
    if(layers.includes('ground')){
      const soil=points.filter(p=>p.layer==='ground');
      if(soil.length&&Math.random()<(layers==='ground'?.94:.79))return pick(soil);
    }
    const preferred=points.filter(p=>p.layer&&layers.includes(p.layer));
    return pick(preferred.length&&Math.random()<.82?preferred:points);
  }
  function chooseSpot(id,points){
    if((id===16||id===25||id===17||id===68)&&points.length){
      const shoal=points.filter(p=>p.shore);
      if(shoal.length&&Math.random()<.76)return pick(shoal);
    }
    const water=feeding?.spots(id);
    if(water&&Math.random()<(model(id)===0?.81:.68)){
      const fishing=points.filter(p=>water.includes(p));
      if(fishing.length)return pick(fishing);
    }
    if(points.length&&points[0].layer)return chooseSeat(id,points);
    id=model(id);
    // Hoopoes favour lower branches. Tits and woodpeckers often move higher.
    if((id===9||id===10||id===11)&&Math.random()<.72){
      const favoured=points.filter(p=>id===9?p[1]<1.5:p[1]>1.5);
      if(favoured.length)return pick(favoured);
    }
    return pick(points);
  }
  let bark=[];
  const driller=id=>id===11||(id>=30&&Catalog[id]?.name?.includes('啄木鸟'));
  let feeding;
  const hunting=(a,t)=>!!feeding?.busy(a,t);
  const sheltered=a=>!!feeding?.sheltered(a);
  function territory(species){
    const choices=habitat(species);
    // Spoonbills can share mapped shallows, subject to the same
    // reservation and separation checks as any other feeding bird.
    if(feeding&&(species===17||species===68)&&!choices.some(p=>p.shore==='water')){
      const flats=feeding.spots(6);
      if(flats?.length)return choices.concat(flats.map(([x,y,z])=>Object.assign([x,y,z],{shore:'water'})));
    }
    if(feeding&&(species===16||species===25)){
      // Reuse the mapped egret shoals. On the river, also sample the
      // exposed margins of the same sediment bars drawn in the mesh.
      const shallow=feeding.spots(6).map(([x,y,z])=>Object.assign([x,y+.03,z],{shore:'water'}));
      if(site===7&&species===16&&Heng.bars){
        for(const [x,z,w] of Heng.bars)for(const side of [-1,1]){
          const u=x+side*w*.51,h=Heng.feedingY(u,z);
          if(h<Heng.waterAt(u,z)||Heng.deckAt(u,z)||Heng.waterDist(u,z)!==0)continue;
          shallow.push(Object.assign([u,h+.013,z],{shore:'bar'}));
        }
      }
      return choices.concat(shallow);
    }
    const water=feeding?.spots(species);
    // South lake birds belong to the local flock, separate from the
    // faraway bay. Keep the original order of the shared flight route.
    if(!water||site===4||site===5)return choices;
    return choices.concat(water.filter(point=>!choices.includes(point)));
  }
  // Older sites supply bare coordinates. Classify dry perches by relative
  // height and sample adjacent soil only once per map, never in the frame loop.
  let landSeats;
  function drySeats(id,points){
    if(room||typeof Trail==='undefined'||!Trail.floor||!points.length||
      (site===0&&typeof TrailGS==='undefined')||site===5||site===4&&!Shushan.big)return points;
    const layers=habit(id)[0];
    if(!landSeats){
      const place=site,soil=(x,z)=>Trail.floor(x,z,place);
      const dry=[],ground=[];
      const clear=(x,z)=>Trail.walkable(x,z,place)&&
        !(place===7?Heng.deckAt(x,z):place===6?Laoshan.board(x,z):Trail.board(x,z,place))&&
        (place>=4||Trail.dryPerch([x,soil(x,z),z],place))&&
        (typeof World==='undefined'||!World.clear||World.clear(x,z,.55));
      function groundSeat(u,v){
        if(!clear(u,v)||!clear(u-.53,v)||!clear(u+.53,v)||Math.abs(soil(u+.53,v)-soil(u-.53,v))>.29)return false;
        ground.push(Object.assign([u,soil(u,v)+.013,v],{soil,layer:'ground',groundClear:clear}));
        return true;
      }
      // Reserve part of the existing budget for open ground. Keep the
      // entry perches first for initial encounters and spawn selection.
      const meadow=site===8?Beiyan.meadowSeats():[];
      for(let i=0;i<points.length;i++){
        const p=points[i],[x,y,z]=p;
        if(!p.layer){
          const h=y-soil(x,z);
          p.layer=h<1.5?'low':h<3?'fork':h<5?'crown':'top';
        }
        dry.push(p);
        if(ground.length>=180-meadow.length)continue;
        for(let j=0;j<4;j++){
          const a=i*2.4+j*1.57,u=x+2.3*Math.cos(a),v=z+2.3*Math.sin(a);
          if(groundSeat(u,v))break;
        }
      }
      for(const [x,z] of meadow)groundSeat(x,z);
      landSeats={dry,ground};
    }
    const {dry,ground}=landSeats;
    if(layers.includes('ground')&&ground.length)return ground.concat(dry.filter(p=>p.layer==='low'||p.layer==='fork'));
    const high=layers.includes('crown')||layers==='top';
    if(high){
      const selected=dry.filter(p=>p.layer!=='low');
      if(selected.length>=3)return selected;
    }
    return dry;
  }
  let waterCover=[],marshSurface,mandarin;
  // A second individual shares the guide entry but keeps its own feet,
  // heading, feeding phase and flight. Test the route once per move.
  function openWater(x,y,z){
    if(site===8)return Beiyan.swimmingWater(x,z)&&Math.abs(y)<.05;
    if(site===7)return Heng.swimmingWater(x,z)&&Math.abs(Heng.waterAt(x,z)-y)<.05;
    if(site===6)return !Laoshan.board(x,z)&&Math.abs(Laoshan.waterAt(x,z)-y)<.05&&Laoshan.floor(x,z)<y;
    if(Trail.board(x,z,site))return false;
    if(site===3)return z< -2.9||Trail.lake3D(x,z)<.96;
    if(z>210)return !Trail.islets.some(([u,v,w,d])=>Math.hypot((x-u)/w,(z-v)/d)<1.08);
    return z>100?Trail.lake2D(x,z)<.96:x>Trail.shore(z)+.45&&x<Trail.far(z,2)-.45;
  }
  function partnerPoint(target,phase,from,leader,lag,mate){
    const [x,y,z]=target;
    for(let i=0;i<10;i++){
      const angle=phase+i*2.4,r=1.25+.23*Math.sin(i+phase);
      const to=[x+r*Math.cos(angle),y,z+r*Math.sin(angle)];
      if(!openWater(...to))continue;
      if(actors.some(b=>b.id!==7&&dist(b.trip?.to||b.at,to)<1.1))continue;
      if(from){
        const d=dist(from,to);
        if(d<.42)continue;
        // Paddle out a little before drawing alongside. Try the straight
        // line too in narrow channels. Compare both birds at the same
        // instant, including the follower's delayed first stroke.
        const cross=(to[0]-from[0])*(to[2]-z)-(to[2]-from[2])*(to[0]-x);
        const bow=Math.sign(cross)*Math.min(.105,.34/d);
        const n=Math.ceil(Math.max(d,dist(leader.from,target))*5);
        for(const arc of [bow,0]){
          const path={from,to,arc,start:leader.start+lag,duration:leader.duration-lag,
            turnAt:leader.start,turnFrom:mate.heading||[mate.face,0]};
          if(!low)paddling(mate,path);
          let clear=true;
          for(let j=1;j<n;j++){
            const t=leader.start+leader.duration*j/n,q=swimmer(path,t);
            if(!openWater(...q)||dist(q,swimmer(leader,t))<.96){clear=false;break}
          }
          if(clear)return path;
        }
        continue;
      }
      return to;
    }
  }
  function pairStep(t){
    const m=mandarin,a=m.leader,tr=a.trip;
    if(m.trip&&t>=m.trip.start+m.trip.duration){
      m.lastSwim=m.trip.hz?m.trip:null;
      m.touchdown=m.trip.type==='flight'?t:undefined;
      m.at=m.trip.to;m.trip=null;m.landed=t;m.due=t+3.2;
    }
    if(m.next===tr&&m.origin===a.at)return;
    const arrival=m.next?.to===a.at&&!tr;
    m.next=tr;m.origin=a.at;
    m.meet=null;
    if(!tr){
      // A survey only relocates the primary off camera. A shortened
      // swim after an audio lock instead stops both birds where they are.
      if(m.trip?.type==='swim')m.at=swimmer(m.trip,t);
      if(!arrival&&dist(m.at,a.at)>5)m.at=partnerPoint(a.at,a.phase+t)||m.at;
      m.trip=null;m.landed=t;m.due=t+3.2;
      // Occasionally pause to face one another instead of feeding. Both
      // birds use the same clock even when only one is in the viewfinder.
      const cue=Math.sin(a.phase*4.1+a.landed*.83);
      if(!a.at.bank&&dist(a.at,m.at)<1.85&&a.due-t>2.48&&cue>-.32){
        m.meet={start:t+.16,mateFirst:cue>.55,lag:.34+.12*Math.cos(a.phase+t)};
      }
      return;
    }
    if(m.trip?.type==='swim')m.at=swimmer(m.trip,t);
    m.trip=null;
    if(tr.to.bank)return;
    const swim=tr.type==='swim'&&dist(m.at,tr.from)<2.5;
    const phase=Math.atan2(m.at[2]-tr.from[2],m.at[0]-tr.from[0])+.32*Math.sin(t);
    const lag=Math.min(swim?.26+.08*Math.sin(a.phase+t):.18,tr.duration*.11);
    const path=swim&&partnerPoint(tr.to,phase,m.at,tr,lag,m);
    const flying=!path;
    const to=path?path.to:partnerPoint(tr.to,phase);
    if(!to||dist(m.at,to)<.42)return;
    const trip={from:m.at,to,start:t+lag,duration:tr.duration-lag,type:flying?'flight':'swim',
      height:flying?Math.max(1.2,tr.height*.88):0,rate:routePace(7),bend:0,departFace:m.face};
    if(flying&&!flightAllowed(m,trip))return;
    if(flying)trip.turnFrom=m.heading;
    if(!flying)Object.assign(trip,path);
    m.trip=trip;
    m.heading=flying?[to[0]-m.at[0],to[2]-m.at[2]]:swimTangent(trip,1);
    m.face=m.heading[0]>0?1:-1;
  }
  function mate(t){
    if(!mandarin)return;
    return sample(7,t,mandarin);
  }
  function faceWater(p,x,z,k){
    const start=Math.atan2(p.dz,p.dx),delta=Math.atan2(z,x)-start;
    const angle=start+k*Math.atan2(Math.sin(delta),Math.cos(delta));
    p.dx=Math.cos(angle);p.dz=Math.sin(angle);
  }
  function accompany(a,p,t){
    const m=mandarin,tr=a.trip;
    if(tr){
      if(tr.turnFrom&&t<tr.turnAt+.62){
        const {dx,dz}=p;
        [p.dx,p.dz]=tr.turnFrom;
        faceWater(p,dx,dz,ease((t-tr.turnAt)/(tr.turnSpan||.62)));
      }
      p.action={stage:'结伴游弋'};
      return;
    }
    if(!m.meet||t<m.meet.start||t>=m.meet.start+2.06)return;
    const other=a===m?m.leader:m;
    const age=t-m.meet.start,first=m.meet.mateFirst===(a===m);
    const glance=ease(age/.54)*ease((2.06-age)/.57);
    const f=age-.61-(first?0:m.meet.lag);
    const bow=ease(f/.14)*ease((.33-f)/.16);
    const lift=ease((f-.25)/.13)*ease((.67-f)/.25);
    if(!p.dx&&!p.dz)p.dx=p.face;
    faceWater(p,other.at[0]-p.x,other.at[2]-p.z,glance);
    p.tilt+=.115*lift-.247*bow;
    p.poseY*=1+.061*lift-.10*bow;
    p.y+=.009*lift-.008*bow;
    p.action={stage:bow>.09||lift>.1?(first?'向伴点头':'点头回应'):'伴侣对望',bow};
  }
  function leafEdges(life){
    if(!life?.pads?.length)return [];
    const surface=life.cover||life.feeding,points=[];
    for(const {x,y,z,s,rot} of life.pads){
      // Mountain ponds have their own food, water level and shoreline.
      const {line,wet}=life.basins?.find(b=>Math.abs(y-b.feeding.line)<.06)?.feeding||surface;
      for(let i=0;i<3;i++){
        const r=s+.22+i*.49,a=rot+2.1*i;
        const u=x+r*Math.cos(a),v=z+r*Math.sin(a);
        if(!wet(u,v)||site===6&&Laoshan.board(u,v))continue;
        if(life.pads.some(l=>(u-l.x)**2+(v-l.z)**2<(l.s+.08)**2))continue;
        points.push(Object.assign([u,line+.013,v],{cover:true,wet}));
      }
    }
    return points;
  }
  const rail=id=>id===80||id===81;
  // Many anchors are a few centimetres above the water. Resolve the
  // surface itself for both floating bodies and historical contacts.
  function swimLine(x,y,z){
    if(site===8)return 0;
    if(site===7)return Heng.waterAt(x,z);
    if(site===6)return Laoshan.waterAt(x,z);
    if(site===4||site===5)return marshSurface?.line??Shushan.lake?.y??-.24;
    return site===2||site===3?Trail.water:y;
  }
  // Validate the actual swimmer curve, including river bends and both foot lanes.
  function railPassage(from,to,run){
    if(Math.abs(from[1]-to[1])>.05)return false;
    const tr={from,to},d=dist(from,to),n=Math.ceil(d/.19);
    const dx=(to[0]-from[0])*.105/d,dz=(to[2]-from[2])*.105/d;
    const test=from.wet||to.wet||((site===4||site===5)&&marshSurface?.wet);
    for(let i=1;i<=n;i++){
      const [x,y,z]=swimPoint(tr,i/n);
      if(Math.abs(y-from[1])>.05)return false;
      for(let j=run?-1:0;j<=(run?1:0);j++){
        const u=x-dz*j,v=z+dx*j;
        if(test&&!test(u,v))return false;
        if(site===4||site===5){
          if(!test&&(Shushan.lakeD(u,v)>=1||Shushan.pierAt?.(u,v)))return false;
        }else if(!openWater(u,y,v))return false;
      }
    }
    return true;
  }
  function marshMove(a,t,viewer,run=false){
    const home=a.id===80?(a.marshHome??=a.at):a.at;
    const flee=!!viewer,[x,y,z]=a.at;
    const near=flee?Math.hypot(x-viewer.x,z-viewer.z):0;
    const limit=run&&flee?5.2:2.65;
    let best=-Infinity,to;
    function consider(p){
      const d=dist(a.at,p);
      if(d<(run?1.55:.52)||d>limit||dist(home,p)>5.4||!localMove(a,p))return;
      const gain=flee?Math.hypot(p[0]-viewer.x,p[2]-viewer.z)-near:0;
      if(flee&&gain<.18)return;
      const score=gain+Math.random()+(p.cover?.5:0)-(p===a.prev?.75:0)+(run?.45*d:0);
      if(score<=best||!available(a,p)||!railPassage(a.at,p,run))return;
      best=score;to=p;
    }
    for(const p of a.spots)consider(p);
    // Winter lanes may have no leaves, and the next permanent water
    // anchor can be tens of metres away. Try a fan of short local paths.
    if(!to||run&&flee&&best<3){
      const angle=flee?Math.atan2(z-viewer.z,x-viewer.x):a.phase+t;
      for(let i=0;i<18;i++){
        const u=angle+(i%2?1:-1)*Math.ceil((i%10)/2)*.61;
        const r=run&&flee&&i<10?range(3.45,4.92):range(run?1.65:.8,2.59);
        const p=[x+Math.cos(u)*r,y,z+Math.sin(u)*r];
        if(a.at.wet)p.wet=a.at.wet;
        consider(p);
      }
    }
    if(!to)return false;
    // Capture the instantaneous heading, including a half-finished
    // turn. a.heading already points along the old arrival tangent.
    const bearing=sample(a.id,t,a).bearing;
    // A marsh run supplies its own timing below. An ordinary coot
    // crossing enters via depart() and needs the shared paddle clock.
    start(a,to,t,'swim',false,true);
    const tr=a.trip,d=dist(a.at,to);
    tr.shelter=flee;
    tr.turnFrom=[Math.cos(bearing),Math.sin(bearing)];
    if(!run){
      tr.duration=d/range(.43,.68)+.2;
      if(!low){paddling(a,tr);tr.line=swimLine(x,y,z)}
      return true;
    }
    // Tuning values in game units. A short crouching turn precedes
    // acceleration, then alternating strikes, a glide and a soft landing.
    const coot=a.id===81,pace=coot?range(3.55,4.28):range(4.15,5.12);
    const count=Math.max(5,Math.round(d/(coot?.49:.43))+1);
    const lead=range(.105,.159),span=d/pace+.155;
    tr.duration=lead+span;
    const runData=tr.run={lead,span,count,side:Math.random()<.5?-1:1,hits:[]};
    for(let i=0;i<count;i++){
      const age=lead+span*(i+.5)/count;
      const k=swimProgress(tr,t+age),[u,line,v]=swimPoint(tr,k);
      const [vx,vz]=swimTangent(tr,k),len=Math.hypot(vx,vz)||1;
      const dx=vx/len,dz=vz/len,side=i%2?-runData.side:runData.side;
      const reach=(coot?.046:.038)*a.size;
      const px=u-dz*side*reach,pz=v+dx*side*reach;
      runData.hits.push({time:t+age,x:px,y:swimLine(px,line,pz),z:pz,dx,dz,side,
        power:(i===0?.64:i===count-1?.78:1)*(coot?1:.87)});
    }
    a.lastRun=runData;
    a.runAfter=t+tr.duration+range(9,15);
    return true;
  }
  function habitat(species){
    if(species===80&&waterCover.length)return waterCover;
    if(driller(species)&&bark.length)return bark;
    const id=[80,81,109].includes(species)?8:model(species),wet=waterside(species);
    if((site===4||site===5)&&duck(species)&&Shushan.lake){
      const {x,z,y=-.24,rx,rz}=Shushan.lake;
      return Array.from({length:20},(_,i)=>{
        const a=i*Math.PI/10,r=.48+.13*Math.cos(i*3);
        return [x+r*rx*Math.sin(a),y+.019,z+r*rz*Math.cos(a)];
      });
    }
    if(site===8)return wet?Beiyan.birds(id,true):drySeats(species,Beiyan.spots);
    if(site===7)return wet?Heng.birds(id,true):drySeats(species,Heng.birds(id,false));
    if(site===6)return wet?Laoshan.spots(id,true):drySeats(species,Laoshan.spots(id,false));
    if(site===4&&Shushan.big&&!wet&&!owlSites.has(species)){
      const a=Shushan.anchors,[layers]=habit(species);
      if(a?.litter?.length){
        if(species===18)return a.litter.filter(p=>p[1]>60);
        if(layers.includes('ground'))return a.litter.concat(a.tree.filter(p=>p.layer==='low'||p.layer==='fork'),a.rock);
        if(layers.includes('crown')||layers==='top')return a.tree.filter(p=>p.layer!=='low');
        if(layers==='low'||layers==='low fork')return a.tree.filter(p=>p.layer==='low'||p.layer==='fork');
      }
    }
    if(site>=4)return Shushan.spots(id,owlStop(species));
    if(duck(species))return Trail.pools(id-7,site);
    // Keep this list species-specific. Spawning, visitors, local replacement,
    // flight practice, escape and ordinary moves all draw from it.
    if(!wet)return drySeats(species,spots.filter(p=>Trail.dryPerch(p,site)));
    const candidates=spots;
    if(site===3&&id===6)return LakePark.bankSpots().concat(Trail.lakePosts,Trail.lake3Bank);
    if(site===2){
      // Stilts and avocets use the shallows. Keep the larger birds clear
      // of the cormorant's drying posts, even as the other birds move.
      if(id===25||id===16)return candidates.filter(p=>p[1]<0);
      if(id===26||id<3)return candidates.filter(p=>p[1]>.65);
      if(id===6||id===15)return candidates.filter(p=>p[1]>=0&&p[1]<=.65);
      return candidates.filter(p=>p[1]<=.65);
    }
    return candidates;
  }
  // A large lake has several groups of the same species. Keep one actor per
  // species for AF, field calls and the album, and reuse it for a local group
  // only after its old territory is well behind the observer.
  const widePark=()=>site===2||site===3||site===6||site===7||site===8||((site===4||site===5)&&Shushan.big);
  let lakeView=null,lastSurvey=0,lastArrival=0;
  const lakeDistance=p=>Math.hypot(p[0]-lakeView.x,p[2]-lakeView.z);
  function inView(p){
    const v=lakeView,dx=p[0]-v.x,dz=p[2]-v.z;
    const ahead=(dx*v.s-dz*v.c)*v.horizontal+(p[1]+.4-v.y)*v.vertical;
    // Include the whole wide view plus a margin for camera sway and wings.
    return ahead>-.75&&Math.abs(dx*v.c+dz*v.s)<ahead*v.span+1.5;
  }
  function localSpots(points,cut,actor){
    const near=[],outer=[];
    for(const p of points){
      const d=lakeDistance(p);
      if(d<5||d>38||(!cut&&inView(p))||(actor&&!available(site===7?null:actor,p)))continue;
      (d<24?near:outer).push(p);
    }
    return near.length?near:outer;
  }
  // Let a bird enter from the side when walking directly along an exposed
  // path. Its perch is visible but the start of its approach must not be.
  function arrive(a,t){
    const v=lakeView;
    const forward=p=>(p[0]-v.x)*v.s-(p[2]-v.z)*v.c;
    const choices=a.spots.filter(p=>{
      return forward(p)>13&&lakeDistance(p)<36&&inView(p)&&available(a,p);
    }).sort((p,q)=>forward(q)-forward(p));
    for(const p of choices){
      const side=(p[0]-v.x)*v.c+(p[2]-v.z)*v.s;
      const lateral=(side<0?-1:1)*range(15,19);
      const ahead=(Math.abs(lateral)-2)/v.span;
      const x=v.x+lateral*v.c+ahead*v.s,z=v.z+lateral*v.s-ahead*v.c;
      const ground=site===6?Laoshan.floor(x,z):Trail.floor(x,z,site);
      const from=[x,Math.max(p[1]+1.4,ground+3.2),z];
      if(inView(from)||dist(from,p)>30||dist(from,p)<5||!available(a,from))continue;
      a.at=from;
      start(a,p,t,'flight');
      lastArrival=t;
      return true;
    }
    return false;
  }
  function surveyLake(t,viewer){
    const {x,z,y=1.62,yaw=0,pitch=0,w=16,h=9}=viewer;
    const cut=!!lakeView&&Math.hypot(x-lakeView.x,z-lakeView.z)>10;
    if(!lakeView)lakeView={neighbours:[],scan:-Infinity};
    const v=lakeView;
    v.x=x;v.y=y;v.z=z;v.s=Math.sin(yaw);v.c=Math.cos(yaw);v.span=Math.max(1,w/h*.63);
    v.vertical=Math.sin(pitch);v.horizontal=Math.cos(pitch);
    // Keep references, so a local flock's landing targets stay current.
    if(cut||t-v.scan>=1){
      v.neighbours.length=0;v.scan=t;
      for(const b of residentsAtStops)if(lakeDistance(b.trip?.to||b.at||b.home)<54)v.neighbours.push(b);
    }
    // Waypoints change the entire view in one step. Walking and sailing
    // instead require both the old and new perch to be outside the frame.
    if(!cut&&(t<lastSurvey+1||viewer.aiming||viewer.mm>62||viewer.binocular))return;
    lastSurvey=t;
    const sparse=!cut&&t-lastArrival>(low?7:3)&&!actors.some(a=>{
      const p=a.trip?.to||a.at;
      return lakeDistance(p)<36&&inView(p)&&(p[0]-x)*v.s-(p[2]-z)*v.c>14;
    });
    let count=0;
    let local=0,close=0;
    for(const b of actors){
      const d=lakeDistance(b.trip?.to||b.at);
      if(d<38)local++;
      if(d<30)close++;
    }
    // A cut used to move every eligible species to the same camera patch.
    // Reserve room for nearby birds even when outer seats fill first.
    // Never move an in-frame bird on either end of an ordinary walk.
    for(const a of actors){
      if(local>=5&&(!cut||close>=2))break;
      const d=lakeDistance(a.at);
      if(a.trip||a.guest||tracked(a.id)||singing(a.id)||hunting(a,t)||(!cut&&inView(a.at)))continue;
      // A scarce visitor keeps its territory when the player changes stops.
      if(a.id===80||rotatingPitta(site,a.id)||a.id>=30&&Catalog[a.id]?.tier>=2)continue;
      if(sparse&&d>24&&arrive(a,t))break;
      if(d<(cut?38:49))continue;
      let free=localSpots(a.spots,cut,a);
      if(cut&&local>=3&&close<2)free=free.filter(p=>lakeDistance(p)<30);
      if(!free.length)continue;
      a.at=chooseSpot(a.id,free);a.prev=a.heading=null;
      rest(a,t,low?range(22,35):range(7,16));
      local++;
      if(lakeDistance(a.at)<30)close++;
      if(!cut&&++count===2)break;
    }
  }
  function resident(id,first,extra,viewer,companion){
    const mountain=viewer&&(id>=30||rotatingPitta(site,id))&&(site===4||site===5);
    let choices=territory(id);
    if(mountain&&!owlSites.has(id)){
      const fishery=feeding?.visitor(id,viewer);
      if(fishery)choices=fishery;
      else if(!(site===4&&Shushan.big&&habit(id)[0].includes('ground'))&&!driller(id)&&[5,10,12,13,14,21,23,27,28].includes(model(id))){
        const local=Shushan.forest?.().filter(p=>Math.hypot(viewer.x-p[0],viewer.z-p[2])<29);
        if(local?.length>=2&&local.some(p=>available(null,p)))choices=local;
        else if(viewer.x<-35&&Math.abs(viewer.z)<25){
          const ridge=Shushan.upland();
          if(ridge?.some(p=>available(null,p)))choices=ridge;
        }
      }
    }
    const free=choices.filter(p=>available(null,p)&&(id<30||!room?.reserved.has(p)));
    if(!free.length)return false;
    let preferred=free;
    // Mixed flocks share a patch, with independent feet and flight paths.
    if(viewer&&extra&&(site===6||site===7||site===8)){
      const near=free.filter(p=>Math.hypot(p[0]-viewer.x,p[2]-viewer.z)<60);
      if(near.length)preferred=near;
    }
    if(site===4&&Shushan.big&&!extra)preferred=free;
    else if(site>=4&&!extra)preferred=free.slice(0,first?1:2);
    else if(first)preferred=free.slice(0,2);
    else if(site===3&&duck(id))preferred=free.filter(p=>Math.abs(p[0])<7&&actors.every(b=>!duck(b.id)||Math.abs(p[0]-b.at[0])>3.2));
    else if(site===3&&id===6)preferred=free.filter(p=>Math.abs(p[0])<6);
    else if(site===3)preferred=free.filter(p=>p[2]>1&&p[2]<6&&Math.abs(p[0])<7);
    else if(duck(id))preferred=free.filter(p=>p[2]<10&&p[2]>=-2);
    else if(!extra)preferred=free.filter(p=>dist(p,actors[0].at)>4);
    // Space the first waterbirds along the route from the pier to open water.
    const post=site===6&&({15:1,26:2,29:3})[id];
    if(post&&free.includes(choices[post]))preferred=[choices[post]];
    else if(widePark()&&extra&&lakeView){
      const local=localSpots(free,false);
      if(local.length)preferred=local;
      else if(id>=30){
        preferred=free.filter(p=>!inView(p));
        if(!preferred.length)return false;
      }
    }
    if(mountain){
      // Stay outside flushing distance. Prefer nearby lateral perches to
      // popping a bird into the centre of a photograph in progress.
      const s=Math.sin(viewer.yaw),c=Math.cos(viewer.yaw);
      const nearby=[],side=[];
      for(const p of free){
        const x=p[0]-viewer.x,z=p[2]-viewer.z,d=Math.hypot(x,z);
        if(d<4||d>23)continue;
        nearby.push(p);
        if(x*s-z*c<d*.66)side.push(p);
      }
      if(nearby.length)preferred=side.length?side:nearby;
    }
    const leader=companion!=null&&actors.find(a=>a.id===companion&&!a.trip);
    if(leader){
      const near=free.filter(p=>dist(p,leader.at)<14&&(!lakeView||!inView(p)));
      if(near.length)preferred=near;
    }
    const at=chooseSpot(id,preferred.length?preferred:free);
    const a={id,at,spots:choices,phase:range(0,6),face:Math.random()<.5?1:-1,size:range(.91,1.07)};
    rest(a,now,low||post?range(22,36):first?range(13,18):extra?range(5,15):range(3,9));
    actors.push(a);
    if(id===7&&!low&&a.phase<4.5&&typeof Trail.board==='function'){
      const point=partnerPoint(at,a.phase);
      if(point)mandarin={...a,leader:a,at:point,origin:at,next:null,size:a.size*.94,phase:a.phase+2.17};
    }
    return true;
  }
  function reset(id,reduce,season=-1,trunks=[],life=null,members=[],space=null){
    airspace=space;plans=new WeakMap();tops=new WeakMap();
    reserveRoost(members);
    feeding=!reduce&&life?.feeding?Fishing.grounds(life):null;
    // Keep woodpeckers on the path-facing flank of an actual bole.
    // A bark profile is [x,y,z,r, leanX,leanZ, taper, sides,yaw].
    // Old and scanned trees provide a circular section at the grip.
    bark=trunks.map(profile=>{
      const [x,y,z,r]=profile;
      const a=Math.atan2((id>=4?16:11.6)-z,-x)+(x>0?-.98:.98);
      return Object.assign([x+r*Math.cos(a),y,z+r*Math.sin(a)],{trunk:[x,z],bole:r,profile});
    });
    room=null;entry=null;landSeats=null;
    lakeView=null;lastSurvey=lastArrival=0;
    period=id===6?-1:season;
    low=reduce;site=id;now=0;actors=[];visitors=[];lastGuest=-1;
    // Trail can also be used without loading the optional Gaussian renderer.
    mandarin=null;waterCover=leafEdges(life);marshSurface=life?.cover;
    spots=site===0&&typeof TrailGS==='undefined'?Trail.limbs.map(a=>a.slice(2)):Trail.perches(site);
    nextCall=range(2,4);lastEvent=-10;nextVisit=low?range(31,52):range(13,23);
    const start=site===2||site>=4?0:Math.floor(range(0,3));
    const first=starters(site,period);
    for(let i=0;i<first.length;i++)resident(first[(start+i)%first.length],i===0,false);
  }
  function populate(ids){
    const added=[];
    if(site<0)return added;
    for(const id of ids){
      if(!Number.isInteger(id)||!present(id,period)||!residents[site].slice(3).includes(id)||actors.some(b=>b.id===id))continue;
      if(resident(id,false,true))added.push(id);
    }
    return added;
  }
  // Only retire an earlier encounter when its replacement has a legal perch.
  // Snapshot the old list so a failed draw cannot remove a bird.
  function exchange(id,old,viewer,companion){
    if(!nearby(id,viewer))return false;
    if(!(rotatingPitta(site,id)||visits(site,id))||!present(id,period)||actors.some(a=>a.id===id))return false;
    const before=actors;
    if(old!=null){
      if(old<30&&!rotatingPitta(site,old)||tracked(old)||!actors.some(a=>a.id===old&&!a.trip&&(!lakeView||!inView(a.at))))return false;
      actors=actors.filter(a=>a.id!==old);
    }
    if(resident(id,false,true,viewer,companion))return true;
    actors=before;return false;
  }
  // Don't send a waterbird across the island or through a harbour pier.
  // Probe the crossing even when both endpoints happen to be open water.
  function islandPassage(a,b){
    const d=dist(a,b);
    if(d>30||Math.abs(a[1]-b[1])>.05)return false;
    for(let i=1;i<d;i++){
      const x=a[0]+(b[0]-a[0])*i/d,z=a[2]+(b[2]-a[2])*i/d;
      if(Math.abs(Laoshan.waterAt(x,z)-a[1])>.05||Laoshan.floor(x,z)>a[1]+.02||Laoshan.board(x,z))return false;
    }
    return true;
  }
  // Nearby water anchors can belong to different channels. Fly over the
  // strip of land or jetty instead of interpolating a swimmer through it.
  function openPassage(a,b){
    if(site===2&&a[2]<100&&b[2]<100)return true;
    const wetland=site===2&&a[2]>210&&b[2]>210;
    if(site!==2&&site!==3&&site!==7&&site!==8)return true;
    const n=Math.ceil(dist(a,b)*2);
    for(let i=1;i<n;i++){
      const x=a[0]+(b[0]-a[0])*i/n,z=a[2]+(b[2]-a[2])*i/n;
      if(wetland){
        if(Trail.board(x,z,site)||Trail.islets.some(([u,v,w,d])=>Math.hypot((x-u)/w,(z-v)/d)<1.05))return false;
        continue;
      }
      if(site===8?!Beiyan.swimmingWater(x,z):site===7?!Heng.swimmingWater(x,z)||Math.abs(Heng.waterAt(x,z)-a[1])>.05:
        Trail.board(x,z,site)||(site===2?Trail.lake2D(x,z)>=1:z>=-2.5&&Trail.lake3D(x,z)>=1))return false;
    }
    return true;
  }
  // The flight sampler keeps the surface swell until the bird clears the
  // water. Carry the interrupted paddle or head dip, but count swell once.
  const surfaceBob=(a,t)=>Math.sin(t*2.25+a.phase)*(rail(a.id)?.006:a.id===109?.003:.014);
  const takeoffPoint=(a,p,t)=>[p.x,p.y-(p.water&&!low?surfaceBob(a,t):0),p.z];
  function departurePoint(a,t,practice=false){
    if(low||a.trip&&a.trip.type!=='swim')return a.at;
    const moving=duck(a.id)?!a.at.bank:practice||a.at.soil||a.at.bole||a.at.tangent!=null;
    return moving?takeoffPoint(a,sample(a.id,t,a),t):a.at;
  }
  function start(a,to,t,type,optional=false,customStroke=false){
    const from=type==='flight'?departurePoint(a,t):a.at;
    const d=dist(from,to),swim=type==='swim';
    const pace=lively(a.id)?.8:Math.pow(cadence(a.id),-.44);
    const duration=swim?d/range(.6,1.14):(.94+d/range(3.15,4.28))*pace;
    a.trip={from,to,type,start:t,duration,height:swim?0:range(1.1,2.2)+Math.min(3,d*.14),
      bend:swim||!d?0:range(-1,1)*Math.min(.135,1.55/d),
      rate:routePace(a.id)*range(.90,1.10),glide:Math.random()<.66};
    // A blue magpie crosses gaps in a low, gliding arc. Set the curve
    // before probing the terrain, so obstructions can still lift it.
    if(!low&&a.id===5&&d>3){
      a.trip.height=.54+Math.min(.93,d*.068);
      a.trip.duration=.82+d/6.4;
      a.trip.glide=true;
    }
    if(optional&&!swim&&!flightAllowed(a,a.trip)){
      a.trip=null;a.due=t+range(1.4,3.2);return;
    }
    // Retain the arrival tangent while floating. The camera projects it
    // onto the screen for each view, including the saved photograph.
    if(duck(a.id)){
      if(a.heading)a.trip.turnFrom=a.heading;
      if(!low&&swim&&!customStroke)paddling(a,a.trip);
      a.heading=swim?swimTangent(a.trip,1):[to[0]-from[0],to[2]-from[2]];
      a.swims=swim?(a.swims||0)+1:0;
    }
    if(!swim){a.trip.departFace=a.face;a.face=to[0]>from[0]?1:-1}
    if(!swim)lastEvent=t;
  }
  // A flight practice request only changes a resting bird's next trip. Score
  // actual free landing points in camera space; a straight line in the world
  // can otherwise take a bird through the camera or straight down the lens.
  function launch(id,t,cam,emit){
    const a=actors.find(b=>b.id===id);
    if(!a||a.trip||!cam||!nearby(id,cam)||!Number.isFinite(t)||t<now||hunting(a,t))return false;
    const from=departurePoint(a,t,true);
    const [x,y,z]=from,rx=x-cam.x,rz=z-cam.z,r=Math.hypot(rx,rz);
    if(!(r>1))return false;
    const yaw=Math.atan2(rx,-rz);
    let to,sweep,end,best=Infinity;
    const options=a.guest
      // A visitor flies out of the scene as usual, without taking a new perch.
      ?[id===5&&a.exit?a.exit:[x+(rx*.72-rz*a.face)*21/r,4,z+(rz*.72+rx*a.face)*21/r]]
      :a.spots;
    for(const p of options){
      const d=dist(from,p);
      if(d<2.35||!available(a,p)||(widePark()&&d>30))continue;
      const px=p[0]-cam.x,pz=p[2]-cam.z,r1=Math.hypot(px,pz);
      const turn=Math.atan2(rx*pz-rz*px,rx*px+rz*pz);
      const pan=Math.abs(turn);
      if(r1<1.55||pan>1.45)continue;
      const score=Math.abs(pan-.47)+Math.max(0,.22-pan)*5+(pan<.15?.8:0)+Math.max(0,pan-.85)*1.4+
        .56*Math.abs(Math.log(r1/r))+.052*Math.abs(d-7)+.11*Math.abs(p[1]-y)+
        (p===a.prev?.16:0)+(turn*a.face<0?.14:0)+range(0,.13);
      if(score<best){best=score;to=p;sweep=turn;end=r1}
    }
    if(!to)return false;
    const d=dist(from,to);
    const duration=Math.min(10.65,3.6+d*.285+Math.abs(sweep)*2.85);
    // Freeze the camera centre now. Pan and range ease independently in
    // world space, so moving the phone afterwards cannot steer the bird.
    // Even two branches at equal depth can give a head-on approach and
    // a departing view. Bound the inward excursion by the nearer endpoint.
    // On a nearly radial route limit the bow so the tangent never stalls
    // or flips through 180 degrees just to reach the next perch.
    const near=Math.min(r,end),lateral=near*Math.abs(sweep);
    const depth=Math.min(.38*d,.28*near,.16*Math.abs(end-r)+.41*lateral,4.5);
    const bow=Math.sin(a.phase+t*1.37)>0&&near>2.3?-Math.min(depth,near-1.6):depth;
    const pass={cx:cam.x,cz:cam.z,yaw,sweep,r,end,bow};
    a.trip={from,to,type:'flight',start:t,duration,pass,departFace:a.face,
      height:.78+Math.min(1,d*.071)+Math.abs(to[1]-y)*.31,rate:routePace(id)*range(.90,1.08)};
    // An explicit panning exercise may move the caller's territory.
    if(a.callHome&&!a.guest)a.callHome=to;
    if(a.id===80)a.marshHome=to;
    a.leaving=!!a.guest;a.face=Math.sign(sweep)||a.face;lastEvent=t;
    emit?.('wings',id,x,y,z);
    return true;
  }
  // Prefer a clear route away from the observer. In a crowded territory the
  // previous perch is still a valid refuge, even if it is the only free one.
  function flee(a,t,viewer){
    const [x,y,z]=a.at,dx=x-viewer.x,dz=z-viewer.z,r=Math.hypot(dx,dz);
    const ux=r?dx/r:a.face||1,uz=r?dz/r:0;
    if(a.guest&&!a.callHome){
      a.leaving=true;
      start(a,[x+21*ux,y+3,z+21*uz],t,'flight');
      return;
    }
    let refuge,best=-Infinity;
    for(const p of a.spots){
      const d=dist(a.at,p);
      if(d<.5||!localMove(a,p)||(widePark()&&d>30)||room?.reserved.has(p)||!available(a,p))continue;
      if(site===6&&duck(a.id)&&!a.at.bank&&!islandPassage(a.at,p))continue;
      const range=Math.hypot(p[0]-viewer.x,p[2]-viewer.z);
      const away=((p[0]-x)*ux+(p[2]-z)*uz)/d;
      const score=(range>r?6:0)+(range>(viewer.flushRadius??5.2)+.4?3:0)+
        2*away+Math.min(1,d/5)-Math.abs(d-9)*.04;
      if(score>best){best=score;refuge=p}
    }
    if(refuge){start(a,refuge,t,'flight');return}
    // No free branch. Circle out over the same territory and land on the
    // reserved perch instead of disappearing or displacing another bird.
    const radius=a.callHome?1.4:2.3;
    const centre=a.callHome&&dist(a.at,a.callHome)>radius?[a.callHome[0],a.callHome[2]]:[x+radius*ux,z+radius*uz];
    const [cx,cz]=centre,rLoop=Math.hypot(x-cx,z-cz);
    start(a,a.at,t,'flight');
    a.trip.duration=4.6;
    a.trip.pass={cx,cz,yaw:Math.atan2(x-cx,cz-z),
      r:rLoop,end:rLoop,sweep:2*Math.PI,bow:0};
  }
  // Only shallow-feeding ducks come ashore to rest. Find the first dry
  // patch on a short open approach, away from piers, dams and steep banks.
  function bankSeat(a){
    const [x,y,z]=a.at,map=site===6?Laoshan:site===7?Heng:Trail;
    for(let n=0;n<12;n++){
      const angle=a.phase+n*2.4;
      for(let d=.5;d<14;d+=.5){
        const u=x+d*Math.cos(angle),v=z+d*Math.sin(angle);
        if(site===7?Heng.deckAt(u,v)||(z-20)*(v-20)<0:site===6?Laoshan.board(u,v):Trail.board(u,v,site))break;
        if(!map.walkable(u,v,site))continue;
        const h=map.floor(u,v,site),p=[u,h,v];
        // A walkable grade or exposed bar can still overlap open
        // water. Test the whole stance when choosing a landing, never
        // in the per-frame pose. Keep looking inland on this ray.
        if((site===2||site===3)&&!Trail.dryPerch(p,site))continue;
        if(site===8&&Beiyan.waterDist(u,v)<.22)continue;
        if(site===6&&h<Laoshan.waterAt(u,v)+.075)continue;
        if(site===7){
          if(Heng.waterDist(u,v)<.24||h<Heng.waterAt(u,v)+.075)continue;
          const toe=(i,j)=>!Heng.deckAt(i,j)&&Heng.waterDist(i,j)>0&&
            Math.abs(Heng.floor(i,j)-h)<.126;
          if(!toe(u-.17,v)||!toe(u+.17,v)||!toe(u,v-.17)||!toe(u,v+.17))continue;
        }
        if(d>2&&h>=y+.075&&h<y+.9&&available(a,p)&&
          (typeof World==='undefined'||!World.clear||World.clear(u,v,.4))){
          p.bank=true;
          return p;
        }
        break;
      }
    }
  }
  // A swallow can reach water only on an unobstructed sweep. Test the
  // trough and both shoulders once at take-off, never on a camera sample.
  function swallowPass(a,t){
    if(!airspace||site!==1&&site!==6&&site!==7&&site!==8)return false;
    const [x,y,z]=a.at,angle=range(0,Math.PI*2);
    const wet=(u,v)=>{
      if(site===8)return Beiyan.swimmingWater(u,v)?0:null;
      if(site===7)return Heng.swimmingWater(u,v)?Heng.waterAt(u,v):null;
      if(site===6)return !Laoshan.board(u,v)&&Laoshan.floor(u,v)<Laoshan.waterAt(u,v)?Laoshan.waterAt(u,v):null;
      return Math.abs(v)<20&&u>Trail.shore(v)+.3&&u<Trail.far(v,site)-.3&&!Trail.board(u,v,site)?Trail.water:null;
    };
    let attempts=0;
    for(let j=0;j<12;j++){
      // A narrow creek needs a downstream target, not a random circle
      // over a path. Lakes have multiple channels and independent levels.
      const angleJ=angle+j*2.4,d=site===1?10:range(9,20);
      const v=z+d*Math.cos(angleJ),u=site===1?(Trail.shore(v)+Trail.far(v,site))*.5:x-d*Math.sin(angleJ);
      const length=Math.hypot(u-x,v-z),r=length*.5;
      if(r<3.5||r>10)continue;
      const dx=(u-x)/length,dz=(v-z)/length,yaw=Math.atan2(-dx,dz),line=wet(u,v);
      if(line==null||y-line>6||wet(u-1.3*dz,v+1.3*dx)!==line||wet(u+1.3*dz,v-1.3*dx)!==line)continue;
      const sweep=Math.PI*2*(Math.random()<.5?1:-1);
      const tr={from:a.at,to:a.at,start:t,duration:r*Math.abs(sweep)/7.6,type:'flight',departFace:a.face,
        pass:{cx:x+dx*r,cz:z+dz*r,yaw,sweep,r,end:r,bow:0},hunt:'aerial',
        rate:routePace(a.id),height:1.9,skimLine:line};
      const route=planFlight(a,tr);
      if(route.lift>.085){if(++attempts>=2)return false;continue}
      plans.set(tr,route);
      a.trip=tr;
      return true;
    }
    return false;
  }
  // A flycatcher loops back to its launch point. A swift keeps pursuing
  // insects above the canopy. Use the same parametric flight and bank as AF.
  function huntLoop(a,t){
    const style=behavior(a.id).key;
    if(low||a.guest&&style!=='sally'||a.callHome||a.path||owlSites.has(a.id)||a.at.trunk||a.at.soil)return false;
    const aerial=style==='aerial',sally=style==='sally';
    if(a.id===222&&a.circuited&&Math.random()<.29)return false;
    if(a.id===222&&Math.random()<.83&&swallowPass(a,t))return true;
    const chance=aerial?1:sally?.68:style==='quarter'?.61:a.id===186?.73:style==='raptor'?.44:
      style==='tern'||style==='gull'?.56:0;
    if(!chance||Math.random()>chance||(!aerial&&a.circuited))return false;
    const [x,y,z]=a.at,r=sally?range(.78,1.55):aerial?range(6,10):range(4.4,7.7);
    const yaw=range(0,Math.PI*2),dir=Math.random()<.5?1:-1;
    const cx=x-r*Math.sin(yaw),cz=z+r*Math.cos(yaw);
    const sweep=dir*2*Math.PI*(aerial?2:1);
    const duration=r*Math.abs(sweep)/(sally?5.1:aerial?10:7.6);
    a.trip={from:a.at,to:a.at,start:t,duration,type:'flight',departFace:a.face,
      pass:{cx,cz,yaw,sweep,r,end:r,bow:0},hunt:style,
      rate:routePace(a.id),height:sally?1.15:style==='quarter'?2.1:aerial?7:style==='raptor'?9:3.8,
      glide:!sally};
    if(sally&&!flightAllowed(a,a.trip)){a.trip=null;return false}
    if(a.id===186){
      a.trip.windhover=true;
      a.trip.duration=duration/.67;
      if(!flightAllowed(a,a.trip)){a.trip=null;return false}
    }
    a.circuited=true;
    return true;
  }
  function depart(a,t){
    if(rail(a.id)&&!a.at.bank){
      // Most foraging legs stay quiet. An occasional dash is observable
      // across an inaccessible inlet, without requiring a player to wade.
      if(!low&&t>=(a.runAfter||0)&&Math.random()<(a.id===80?.22:.13)&&marshMove(a,t,null,true))return;
      if(a.id===80){if(!marshMove(a,t))a.due=t+1.7;return}
    }
    if(huntLoop(a,t))return;
    a.circuited=false;
    if(a.guest&&!a.callHome){a.leaving=true;start(a,a.exit||[a.at[0]<0?24:-24,4,range(-16,11)],t,'flight');return}
    const water=duck(a.id);
    if(!a.callHome&&water&&!a.at.bank&&dabble(a.id)&&a.swims>=2&&Math.random()<.4){
      const shore=bankSeat(a);
      if(shore){start(a,shore,t,'flight');return}
    }
    const free=a.spots.filter(p=>{
      const d=dist(a.at,p);
      return d>(a.callHome?1.1:2.65)&&localMove(a,p)&&(!widePark()||d<=30)&&!room?.reserved.has(p)&&available(a,p)
        &&(site!==6||!water||a.at.bank||islandPassage(a.at,p));
    });
    if(free.length>1){
      const prev=free.indexOf(a.prev);
      if(prev>=0)free.splice(prev,1);
    }
    // Avoid bouncing between the last two trees when alternatives exist.
    const fresh=free.filter(p=>!a.recent?.includes(p));
    const pool=fresh.length?fresh:free;
    const near=pool.filter(p=>dist(p,a.at)<14);
    const to=chooseSpot(a.id,near.length&&Math.random()<habit(a.id)[2]?near:pool);
    if(!to){
      // A lone cove may have only one reserved anchor. A short local
      // glide beats waiting forever for a neighbour to vacate a perch.
      if(water&&!a.at.bank&&widePark()&&site!==4&&site!==5){
        for(let i=0;i<8;i++){
          const angle=a.phase+i*Math.PI/4,[x,y,z]=a.at;
          const p=[x+2.2*Math.sin(angle),y,z+2.2*Math.cos(angle)];
          const [u,,v]=p;
          const wet=site===8?Beiyan.swimmingWater(u,v):site===7?Heng.swimmingWater(u,v)&&Math.abs(Heng.waterAt(u,v)-y)<.05:
            site===6?Math.abs(Laoshan.waterAt(u,v)-y)<.05&&Laoshan.floor(u,v)<y&&!Laoshan.board(u,v)&&islandPassage(a.at,p):
            site===3?(v<-3||Trail.lake3D(u,v)<.96)&&!Trail.board(u,v,site):
            Trail.lake2D(u,v)<.96&&!Trail.board(u,v,site);
          if(wet&&localMove(a,p)&&available(a,p)&&openPassage(a.at,p)){start(a,p,t,'swim');return}
        }
      }
      a.due=t+1;return
    }
    // Swim only when both endpoints lie on the same side of each bridge.
    const crossesPier=site===7?(a.at[2]+48)*(to[2]+48)<0:site===3&&[-48,48].some(x=>(a.at[0]-x)*(to[0]-x)<0);
    const swimming=water&&!a.at.bank&&!crossesPier&&(site>=3||!Trail.bridgesAt(site).some(b=>(a.at[2]-b)*(to[2]-b)<0))
      &&(!a.swims||a.swims<3&&Math.random()<.86)&&openPassage(a.at,to);
    start(a,to,t,swimming?'swim':'flight',true);
  }
  function visit(t){
    const choices=visitors.filter(i=>i!==lastGuest);
    const id=pick(choices.length?choices:visitors);
    const perches=territory(id);
    const free=perches.filter(p=>available(null,p)&&!room?.reserved.has(p));
    if(!free.length){nextVisit=t+3;return}
    const water=feeding?.spots(id);
    const local=water&&lakeView?free.filter(p=>water.includes(p)&&lakeDistance(p)<32):[];
    // Mountain coordinates span kilometres. Approach an available tree
    // from the edge of the local view instead of crossing the entire park.
    const magpie=id===5&&site===4&&Shushan.big&&lakeView;
    const woods=magpie?localSpots(free,true):null;
    if(magpie&&!woods.length){nextVisit=t+5;return}
    const to=woods?chooseSpot(id,woods):pick(local.length?local:free);
    const side=to[0]<0?1:-1;
    const fishing=water?.includes(to);
    const edge=direction=>{
      const x=lakeView.x+direction*16*lakeView.c,z=lakeView.z+direction*16*lakeView.s;
      return [x,Math.max(Shushan.ground(x,z)+3,to[1]+1),z];
    };
    const at=woods?edge(side):fishing?[to[0]+side*19,to[1]+2.1,to[2]+range(-8,8)]:[side*23,3.8,range(-14,14)];
    const exit=woods?edge(-side):fishing?[to[0]-side*22,to[1]+3,to[2]+range(-8,8)]:null;
    const a={id,spots:perches,at,exit,guest:true,phase:0,size:.91};
    start(a,to,t,'flight',!!woods);
    if(!a.trip){nextVisit=t+5;return}
    actors.push(a);lastGuest=id;nextVisit=Infinity;
  }
  const wary=new Set([15,16,18,24,25,29]);
  // Small songbirds flit between twigs much more often than the large/soaring birds.
  // Reduced-motion keeps the calm resting timings.
  const lively=id=>{
    // 鸺鹠 does not contain the character 鸮. Keep its full perch time
    // so a complete glance can finish without focus artificially holding it.
    if(low||owlStop(id)!=null)return false;
    const b=typeof World!=='undefined'&&World.birds?World.birds[id]:null;
    const weight=b?.motionScale??(typeof Catalog!=='undefined'?Catalog[id]?.motionScale:undefined);
    return weight!=null&&weight<=.42&&!/[鸮鹰隼鹗]/.test(b?.name||'');
  };
  // A remote camera has no footsteps at the ground point below it. Use the
  // physical craft's position even while its trailing view is above the water.
  function craftAlarm(id,x,y,z,viewer,screened,feeding,tolerance){
    const craft=viewer.bio,dx=x-viewer.x,dz=z-viewer.z,dy=y-craft.y;
    const d2=dx*dx+dy*dy+dz*dz;
    if(d2>100)return 0;
    const units=typeof ParkRoute==='undefined'?1:ParkRoute.units(viewer.place);
    const d=Math.sqrt(d2),boat=craft.kind==='duck',familiar=boat&&duck(id);
    // Low wake and a familiar silhouette buy a closer view of swimmers.
    // A fast pass, including one across the bird's line, still spooks it.
    const speed=Math.abs(craft.speed||0);
    const rush=boat?ease((speed-.9)/2.6):ease((speed-1)/6);
    let radius=(familiar?1.18+2.55*rush:boat?2.7+1.9*rush:2.45+2.65*rush);
    radius=(radius+(feeding?.55:0)+(wary.has(model(id))?.18:0))*units*tolerance;
    const watch=(familiar?1.15:1.8)*units;
    if(d>radius+watch)return 0;
    if(d<radius*.77)return 2;
    if(d<radius&&!screened?.(x,z))return 2;
    const closing=dx*(viewer.velocityX||0)+dz*(viewer.velocityZ||0);
    return closing>.05*d*units?1:0;
  }
  function alarm(id,x,y,z,viewer,screened,feeding=false,tolerance=1){
    if(!viewer)return 0;
    if(viewer.bio)return craftAlarm(id,x,y,z,viewer,screened,feeding,tolerance);
    // Footsteps are horizontal. Reconstruct standing eye height so crouching
    // never changes which low branches or waterbirds are within earshot.
    const stance=viewer.stance??(viewer.crouched?1:0),scale=1-.5*stance;
    const dx=x-viewer.x,dz=z-viewer.z,d=Math.hypot(dx,dz);
    const base=(viewer.flushRadius??5.2*scale)+(feeding?1.4*scale:0);
    if(d>base+2.4+.14+.2)return 0;
    const height=Math.abs((viewer.y??y)+.62*stance-y);
    if(height>=5)return 0;
    const closing=(dx*(viewer.velocityX||0)+dz*(viewer.velocityZ||0))/Math.max(.01,d);
    const pace=Math.max(-1,Math.min(1,closing/(3.05*(1-.44*stance))));
    let radius=(base+scale*((wary.has(model(id))?.14:0)+.2*pace))*tolerance*Math.min(1,(5-height)/2.5);
    if(d<radius*.77)return 2;
    if(d>=radius&&(closing<=.05||d>radius+2.4))return 0;
    if(screened?.(x,z))radius*=.77;
    if(d<radius)return 2;
    return closing>.05&&d<=radius+2.4?1:0;
  }
  // An approach has an audible/visible warning zone outside the flush
  // radius. Record a short look here, once, never while sampling a photo.
  function notice(a,t,viewer){
    if(low||a.path||a.trip||owlStop(a.id)!=null||!viewer)return;
    let n=a.notice;
    if(!n||n.landed!==a.landed||t>n.start+2.67){
      const lag=rhythm(a.id).watch*(.67+.28*Math.sin(a.phase*2.7+a.landed));
      const start=t+lag*.36;
      n=a.notice={start,landed:a.landed,lag,end:start+.58+.14*Math.cos(a.phase+5.7*t)};
    }
    if(t<n.end){
      n.x=viewer.x;n.z=viewer.z;n.y=viewer.y??a.at[1];
      n.end=Math.min(n.start+1.36,Math.max(n.end,t+.4));
    }
  }
  function lookBack(a,p,t){
    const n=a.notice;
    if(!n||a.trip||n.landed!==a.landed||t<=n.start||t>=n.end+.28||
       p.action?.feeding||p.gait?.nurse||p.water?.feed||p.water?.run||p.water?.spin||p.action?.probe)return;
    const heading=p.gait?.heading??p.bearing;
    if(heading==null&&!p.trunk)return;
    const k=ease((t-n.start)/n.lag)*ease((n.end+.28-t)/.28);
    const dx=n.x-p.x,dz=n.z-p.z;
    const offset=Math.atan2(dz,dx)-(heading??Math.atan2(p.trunk[1]-p.z,p.trunk[0]-p.x));
    const angle=Math.atan2(Math.sin(offset),Math.cos(offset));
    // Use the eye on the observer's side instead of pointing the bill
    // straight at the camera. Only owls have the separate long swivel.
    const side=angle<0?-1:1,behind=Math.abs(angle)>1.76;
    const watch=rhythm(a.id).watch,elapsed=t-n.start;
    // Fix the nearer eye, then make a small correction with the bill.
    const adjust=.093*ease((elapsed-1.83*watch)/.114)*ease((.59+2*watch-elapsed)/.18);
    const yaw=side*Math.min(1.79+.148*Math.sin(4.11*a.id+a.phase),
      Math.max(-.28,Math.abs(angle)-.69))+side*adjust;
    const pitch=Math.max(-.18,Math.min(.24,Math.atan2(n.y-p.y,Math.hypot(dx,dz))));
    p.notice={amount:k,yaw:yaw*k,pitch:pitch*k};
    if(p.gait){
      p.gait.alert=Math.max(k,p.gait.alert||0);
      p.gait.dip*=1-k;
      if(k>.28)p.gait.bite=-1;
    }
    if(p.footwork)p.footwork.dip*=1-k;
    if(p.reach){
      p.reach.amount*=1-k;p.reach.swallow*=1-k;
      p.reach.side*=1-k;p.reach.check*=1-k;
      if(k>.2&&p.water)p.water.wavePhase=undefined;
    }
    if(p.water?.lower){
      p.water.lower*=1-k;
      if(k>.15)p.water.wavePhase=undefined;
    }
    if(!p.trunk)p.tilt*=1-k;
    if(k>.24){
      p.action??={};
      p.action.stage=behind?'回头警戒':'抬头警戒';
    }
  }
  // Shared birds move on the room clock. Only request a departure and wait
  // for a confirmed flight before showing an alarm. A whole species shares
  // the server's five second cooldown, including the extra roost members.
  function checkShared(a,viewer,screened,notify,launch){
    if(!room||!viewer||viewer.ride||viewer.aboard)return;
    const {id}=a,request=room.requests.get(id),command=room.commands[id];
    if(a.trip){
      if(request?.actor===a&&command!=null&&command!==request.previous&&room.time-request.time<5){
        request.actor=null;
        notify?.(2,id);
      }
      return;
    }
    if(a.wait||hunting(a,room.time)||room.time-Math.max(request?.time??-Infinity,command??-Infinity)<5)return;
    const level=alarm(id,...a.at,viewer,screened,a.feeding&&a.at===a.home);
    if(level===1)notify?.(1,id);
    if(level===2&&launch){
      const sent=launch(id);
      room.requests.set(id,{time:room.time,actor:sent===false?null:a,previous:command});
    }
  }
  function swimPoint(tr,k){
    const [x,y,z]=tr.from;
    const dx=tr.to[0]-x,dz=tr.to[2]-z,arc=tr.arc?4*k*(1-k)*tr.arc:0;
    const px=x+dx*k-dz*arc,pz=z+dz*k+dx*arc;
    // The Heng spillway has a curved water profile, unlike the flat lake.
    if(site===8)return [px,0,pz];
    if(site===7)return [px,Heng.waterAt(px,pz),pz];
    // Keep a swimmer's lateral distance from the changing shoreline.
    const curve=site!==2||z>100?0:Trail.shore(pz)-Trail.shore(z)*(1-k)-Trail.shore(tr.to[2])*k;
    return [px+curve,y+(tr.to[1]-y)*k,pz];
  }
  // Continuous strokes, not frame events. Small divers turn over faster
  // than geese. The route and the landing time are still chosen by the
  // normal encounter. Body roll and the wake use this same phase.
  function paddling(a,tr){
    const id=a.id,large=behavior(id).key==='graze',dive=diver(id);
    const swan=id>=31&&id<=33,grebe=id>=60&&id<=63;
    const length=(typeof Catalog!=='undefined'&&Catalog[id]?.length||.46)*(a.size||1);
    const tempo=1+.075*Math.sin(a.phase*2.13+id*1.44+tr.start);
    const rate=(swan?.86:large?1.16:id===109?2.81:rail(id)?1.67:grebe?2.44:dive?2.09:1.64)*
      tempo*Math.min(1.12,Math.max(.91,(.51/length)**.16));
    tr.surge=swan?.081:large?.115:grebe?.224:rail(id)?.24:dive?.195:.161;
    tr.power=swan?.28:large?.52:grebe?.96:id===109?.81:dive?.73:.67;
    tr.firstSide=Math.sin(a.phase*1.7+id+tr.start)<0?-1:1;
    tr.width=Math.min(.154,.147*length);
    if(tr.pond){
      tr.hz=rate;
      tr.pause=dabble(id)?.55+.42*(1+Math.sin(a.phase)):0;
      return tr;
    }
    // Turn on the spot before a reversal. A companion can start its
    // turn while waiting for the leader, before taking its first stroke.
    let lead=0;
    if(tr.turnFrom){
      const [dx,dz]=swimTangent(tr,0);
      const r=Math.atan2(tr.turnFrom[1],tr.turnFrom[0])-Math.atan2(dz,dx);
      const delta=Math.abs(Math.atan2(Math.sin(r),Math.cos(r)));
      tr.turnSpan=Math.min(.14+.155*delta,tr.duration*.41);
      lead=Math.max(0,tr.turnSpan-.096-(tr.start-(tr.turnAt??tr.start)));
    }
    const span=tr.duration-lead;
    tr.lead=lead;
    tr.strokes=Math.max(1,Math.round(span*rate));
    tr.hz=tr.strokes/span;
    tr.ramp=Math.min(.42,(large?.63:.43)/span);
    return tr;
  }
  const circuits=new WeakMap();
  function pondTrack(a){
    // One light path per circuit, never a new path per EVF exposure.
    let tr=circuits.get(a);
    if(!tr||tr.start!==a.landed){
      tr=paddling(a,{start:a.landed,pond:a.pond,line:a.home[1]});
      circuits.set(a,tr);
    }
    return tr;
  }
  function pondPoint(tr,t){
    const [x,z,rx,rz,rate,offset]=tr.pond;
    const elapsed=Math.max(0,t-tr.start);
    let active=elapsed;
    if(tr.pause){
      // Integrate a deceleration, a stationary tip-up and a push-off.
      // The bird does not catch up by jumping along the ellipse.
      const u=Math.max(0,Math.min(1.48,elapsed%8.6-tr.pause));
      const held=u<.22?u*u/.44:u<1.26?u-.11:1.26-(1.48-u)**2/.44;
      active-=1.26*Math.floor(elapsed/8.6)+held;
    }
    const w=2*Math.PI*tr.hz;
    const angle=(active-tr.surge*Math.sin(active*w)/w)*rate+(tr.start?0:offset);
    return [x+rx*Math.cos(angle),tr.line,z+rz*Math.sin(angle)];
  }
  const pondPosition=(a,t)=>pondPoint(pondTrack(a),t);
  function pondTangent(tr,x,z){
    const [cx,cz,rx,rz,rate]=tr.pond;
    return [-(z-cz)*rx/rz*rate,(x-cx)*rz/rx*rate];
  }
  // Integrated velocity, sampled from the same clock by the renderer,
  // the approach test, autofocus, still exposures and the wake history.
  function swimProgress(tr,t){
    const age=t-tr.start;
    if(tr.run){
      const {lead,span,count}=tr.run;
      const u=Math.min(1,Math.max(0,(age-lead)/span));
      const ramp=.155/span;
      const d=u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)**2/(2*ramp):u-ramp*.5;
      const k=d/(1-ramp);
      return k-.081*Math.sin(2*Math.PI*k*count)/(2*Math.PI*count);
    }
    if(!tr.hz)return ease(age/tr.duration);
    const u=Math.min(1,Math.max(0,(age-tr.lead)/(tr.duration-tr.lead)));
    const w=2*Math.PI*tr.strokes,r=tr.ramp;
    const k=u-tr.surge*Math.sin(w*u)/w;
    const d=k<r?k*k/(2*r):k>1-r?1-r-(1-k)**2/(2*r):k-.5*r;
    return d/(1-r);
  }
  const swimmer=(tr,t)=>swimPoint(tr,swimProgress(tr,t));
  function swimTangent(tr,k){
    const a=swimPoint(tr,Math.max(0,k-.002)),b=swimPoint(tr,Math.min(1,k+.002));
    return [b[0]-a[0],b[2]-a[2]];
  }
  function paddlePose(p,t,tr){
    const w=p.water;
    if(!tr?.hz||!w||w.run||w.settle!=null||w.feed||w.rippleAge!=null)return;
    const age=t-tr.start-(tr.lead||0),phase=age*tr.hz;
    const effort=tr.pond?1:ease(age/.32)*ease((tr.start+tr.duration-t)/.34);
    const gain=tr.power*effort;
    w.path=tr;w.clock=t;w.stroke=phase;
    if(!effort)return;
    w.scull=Math.sin(Math.PI*phase)*tr.firstSide*gain;
    w.nod??=Math.sin(phase*2*Math.PI-.64)*gain;
    // The bill compensates for the small, alternating yaw of the body.
    if(p.bearing!=null)p.bearing+=.037*w.scull;
    p.y+=.035*tr.width*w.nod;
  }
  // Reuse the existing ring pool. Only resolve a new kick for an
  // on-screen swimmer, once. No history queue or frame-rate dependence.
  function wakeAt(w,j,out){
    const tr=w.path;
    const i=Math.min((tr.strokes??Infinity)-1,Math.floor(w.stroke-.5))-j;
    if(i<0)return false;
    const time=tr.start+(tr.lead||0)+(i+.5)/tr.hz;
    const f=(w.clock-time)/Math.min(1.32,2.45/tr.hz);
    if(f<0||f>=1)return false;
    if(out.track!==tr||out.i!==i){
      let x,y,z,dx,dz;
      if(tr.pond){
        [x,y,z]=pondPoint(tr,time);
        [dx,dz]=pondTangent(tr,x,z);
      }else{
        const k=swimProgress(tr,time);
        [x,y,z]=swimPoint(tr,k);[dx,dz]=swimTangent(tr,k);
      }
      const side=tr.firstSide*(i%2?-1:1),d=Math.hypot(dx,dz)||1;
      dx/=d;dz/=d;
      out.x=x-tr.width*(1.16*dx+side*dz);
      out.z=z-tr.width*(1.16*dz-side*dx);
      out.y=tr.line??y;out.angle=Math.atan2(-dz,dx);
      out.track=tr;out.i=i;out.side=side;
    }
    out.age=f;
    return true;
  }
  // Sampled in seconds, never accumulated per render. Diving ducks travel
  // below the surface during the middle of a swim. Dabblers rock forward
  // at a stop, leaving their backs and tails above the water.
  // Dabbling is not always a tip-up. Filter feeders work a shallow arc
  // with the bill, or nip vegetation, keeping the back on the surface.
  function surfaceFeed(a,t,water,mark){
    const elapsed=t-a.landed,cycle=Math.floor(elapsed/mark.period);
    const u=elapsed-cycle*mark.period-.26-.22*(1+Math.sin(a.phase+cycle*2.43));
    const sieve=mark.kind==='filter',crop=mark.kind==='crop';
    const span=sieve?2.55:crop?1.39:1.26;
    if(u<0||u>span+.4)return;
    const gate=ease(((a.due??Infinity)-t)/.31);
    const inWater=sieve?.39:.28,out=span-(sieve?.46:.3);
    const down=ease(u/inWater)*ease((span-u)/(span-out))*gate;
    const side=Math.sin(a.phase+cycle*1.71)>0?1:-1;
    const sweep=(u-inWater)/(out-inWater);
    const extent=sieve?.59:crop?.107:.28;
    const yaw=side*extent*Math.cos(sweep*Math.PI*(sieve?3:2));
    // Dwell on the leaf at each nip so even a 30 Hz exposure can
    // catch the bill on the surface before the next upward pull.
    const nibble=crop?.92*ease((.67-Math.cos(4*Math.PI*sweep))/1.67):0;
    water.lower=down*(1-(sweep>0&&sweep<1?nibble:0));
    water.sweep=yaw*water.lower;
    water.swallow=ease((u-span+.14)/.26)*ease((span+.4-u)/.27)*gate;
    water.surface=sieve?'摆喙滤食':crop?'啄取嫩叶':'浅水取食';
    if(!a.pond&&gate>.98&&sweep>=0){
      // Disturb the water at each reversal, with a fixed origin until
      // the next contact. The ripple never follows a moving bill.
      const n=sieve?3:2,pass=Math.min(n,Math.floor(sweep*n));
      const age=u-inWater-(out-inWater)*pass/n;
      if(age<.34){
        water.wavePhase=age/.34;water.mark=side*extent*(pass%2?-1:1);
      }
    }
  }
  function forage(a,t,water){
    if(low||a.at.bank||a.trip?.type==='flight')return 0;
    const dive=diver(a.id),tr=a.trip;
    if(!dive&&!dabble(a.id)||tr&&!dive)return 0;
    if(a.id===7&&mandarin?.meet&&(a===mandarin||a===mandarin.leader))return 0;
    const mark=signature(a.id);
    if(!dive&&(mark.kind==='filter'||mark.kind==='crop'||mark.kind==='skim')){
      if(water)surfaceFeed(a,t,water,mark);
      return 0;
    }
    const pursuit=mark.kind==='pursuit',grebe=mark.kind==='dabchick';
    const elapsed=t-(tr?tr.start:a.landed),offset=.55+.42*(1+Math.sin(a.phase));
    let u=elapsed-offset,span=dive?(grebe?2.46:pursuit?3.27:2.9):a.id===58?1.84:1.48;
    if(a.pond||a.path){
      u=elapsed%(dive?10.4:8.6)-offset;
    }else if(tr){
      if(tr.duration<3.4)return 0;
      span=Math.min(grebe?3.17:pursuit?4.86:4.2,tr.duration-1.3);
      u=elapsed-(tr.duration-span)*.5;
    }else{
      if(dive||Math.cos(a.phase+a.landed)<-.45)return 0;
      span=Math.min(span,a.due-a.landed-offset-.1);
    }
    if(water&&pursuit&&u>-.63&&u<.3)water.scout=ease((u+.63)/.36)*ease((.3-u)/.32);
    if(water&&dive&&u>0&&u<span+.8){
      // Leave a fixed expanding ring at the dive point. It should not
      // give away the swimmer's position under water. Start a second
      // disturbance and a head lift at the actual resurfacing point.
      const up=u>=span-.35,age=up?u-span+.35:u;
      water.rising=up;water.rippleAge=age;
      if(age<1.4&&(tr||a.pond&&!a.away)){
        const [x,,z]=tr?swimmer(tr,t-age):pondPosition(a,t-age);
        water.impact={x,z};
      }
    }
    if(water&&a.id===8&&u>=span&&u<span+.62&&span>1){
      const f=u-span;
      water.shake=ease(f/.12)*ease((.62-f)/.23)*ease(((a.due??Infinity)-t)/.15);
    }
    return u>0&&u<span?ease(Math.min(u,span-u)/(grebe?.53:pursuit?.64:dive?.72:.5)):0;
  }
  function step(t,emit,viewer,screened,notify,launch,selectSong,owlAlarm){
    now=t;
    // Some side perches are already close to the starting point. Let the
    // player look around while the rest of the local flock loads.
    if(viewer&&!entry)entry={x:viewer.x,z:viewer.z,exit:Math.max(4,(viewer.flushRadius??5.2)+1.4)};
    const entering=viewer?.walked===0&&!viewer.velocityX&&!viewer.velocityZ&&!viewer.ride&&!viewer.aboard&&!viewer.bio&&
      viewer.x===entry.x&&viewer.z===entry.z;
    if(widePark()&&viewer)surveyLake(t,viewer);
    if(t>=nextVisit&&visitors.length&&t-lastEvent>1.5)visit(t);
    for(const a of actors){
      const shared=room?.main.get(a.id);
      if(shared){
        if(!entering)checkShared(shared,viewer,screened,notify,launch);
        continue;
      }
      if(a.trip&&t>=a.trip.start+a.trip.duration){
        // A visitor may already have lifted off when its call was tapped.
        // Complete that arc, then return to the reserved take-off perch.
        if(a.leaving&&tracked(a.id)){
          const back=a.at;
          a.at=a.trip.to;a.leaving=false;a.callHome=back;
          start(a,back,t,'flight');continue;
        }
        if(a.leaving){actors=actors.filter(o=>o!==a);nextVisit=t+range(17,30);continue}
        a.recent=[a.at,...(a.recent||[]).slice(0,2)];
        if(a.trip.run)a.splashdown=a.trip.start+a.trip.duration;
        a.lastSwim=a.trip.hz?a.trip:null;
        a.touchdown=a.trip.type==='flight'?t:undefined;
        a.prev=a.at;a.at=a.trip.to;a.trip=null;a.entryGap=null;
        rest(a,t,a.guest?range(8,16):low?range(22,35):duck(a.id)?range(3,6):site===5?range(15,25):range(6,13));
        continue;
      }
      if(tracked(a.id)){
        // Let an existing flight finish on its real perch. A swimming bird
        // may be crossing a long reach, so start the local swim here.
        if(a.callToken!==CallTrail.active()){
          a.callToken=CallTrail.active();a.callAlarm=false;
          if(a.trip?.type==='swim'&&!a.trip.run&&dist(swimmer(a.trip,t),a.trip.to)>4){
            a.at=swimmer(a.trip,t);a.trip=null;rest(a,t,2);
          }
          a.callHome=a.trip?.to||a.at;
        }
      }else if(a.callToken){
        a.callToken=a.callHome=null;a.callAlarm=false;
      }
      if(a.trip&&(!viewer||a.trip.type!=='swim')||hunting(a,t))continue;
      let at=a.trip?swimmer(a.trip,t):a.at;
      if(a.id===109&&viewer&&!low&&!a.trip&&Math.hypot(at[0]-viewer.x,at[2]-viewer.z)<(viewer.flushRadius??5.2)+3){
        const p=sample(a.id,t,a);
        at=[p.x,p.water.line,p.z];
      }
      // For a bird beside the entrance, walking away or brushing past it
      // isn't a new approach. Arm it after a real approach or a clear exit.
      if(viewer&&(entering||a.entryGap!=null)){
        const gap=Math.hypot(at[0]-viewer.x,at[2]-viewer.z);
        // Release the arrival grace beyond the full walking alarm range.
        // Turning away from a nearby bird should never count as an approach.
        if(entering)a.entryGap=gap<entry.exit?gap:null;
        else if(gap>=entry.exit||gap<a.entryGap-.08||viewer.ride||viewer.aboard||viewer.bio)a.entryGap=null;
      }
      // An underwater bird has to surface before it can take off.
      if(diver(a.id)&&forage(a,t)>.12)continue;
      const margin=viewer?.walked>0&&!a.callHome?a.tolerance:1;
      let level=entering||a.entryGap!=null?0:alarm(a.id,...at,viewer,screened,false,margin);
      // A short refuge or a return to the only safe branch should not
      // trigger a fresh flight while the photographer stands still.
      if(viewer&&a.disturbed){
        const start=a.disturbed;
        if(Math.hypot(viewer.x-start.x,viewer.z-start.z)>1.36||a.callHome)a.disturbed=null;
        else if(level===2)level=0;
      }
      // A nearby owl can identify a stationary observer even when the
      // photographer hasn't walked far enough to trigger the usual alarm.
      // Keep the close-range safety response for someone rushing the tree.
      const watch=site===5&&owlSites.has(a.id)&&viewer&&owlAlarm?.(a,t);
      if(watch===1&&Math.hypot(at[0]-viewer.x,at[2]-viewer.z)>2.6)continue;
      if(watch===2)level=2;
      if(a.callHome&&viewer){
        // One flush per approach. Don't endlessly restart an escape at
        // each landing while the observer is standing by this perch.
        if(Math.hypot(viewer.x-a.callHome[0],viewer.z-a.callHome[2])>(viewer.flushRadius??5.2)+5)a.callAlarm=false;
        if(a.callAlarm)level=0;
        if(level===2)a.callAlarm=true;
      }
      if(rail(a.id)&&!a.at.bank){
        if(a.alarmOrigin&&viewer&&Math.hypot(viewer.x-a.alarmOrigin.x,viewer.z-a.alarmOrigin.z)>2.7)a.alarmOrigin=null;
        if(a.trip?.run)continue;
        if(level===2&&(a.alarmOrigin||t<(a.hideUntil||0)))level=0;
        if(level===2){
          const from=a.at;
          if(from.wet)at.wet=from.wet;
          a.at=at;
          const moved=marshMove(a,t,viewer,!low)||(a.id===80&&!low&&marshMove(a,t,viewer));
          if(!moved)a.at=from;
          if(moved||a.id===80){
            if(moved){
              notify?.(a.trip.run?2:1,a.id);
              a.alarmOrigin={x:viewer.x,z:viewer.z};
            }
            a.hideUntil=t+(a.trip?.duration||0)+3;
            continue;
          }
        }
      }
      if(level===2){
        a.at=at;
        flee(a,t,viewer);
        if(a.trip&&viewer&&!a.callHome&&a.tolerance!=null)a.disturbed={x:viewer.x,z:viewer.z};
        emit?.('wings',a.id,...at);
        notify?.(2,a.id);
        continue;
      }
      if(level===1){notice(a,t,viewer);notify?.(1,a.id)}
      if(a.trip)continue;
      // A small bird stays put while the photographer has it in focus, so
      // the shutter click is not racing a twitch. Real alarm still flushes it.
      const inFocus=viewer?.aiming&&((typeof lock!=='undefined'&&lock===a.id)||(typeof acquire!=='undefined'&&acquire===a.id));
      if(t>=a.due&&!singing(a.id)&&(!low&&(duck(a.id)||behavior(a.id).key==='aerial')||!inFocus&&t-lastEvent>(low?2.5:1.45))){
        depart(a,t);
        if(a.trip?.type==='flight'&&nearby(a.id,viewer))emit?.('wings',a.id,...a.at);
      }else if(!low&&t>a.look+a.span){
        a.look=t+range(1.5,4.5)/cadence(a.id);a.span=range(.72,1.55)/cadence(a.id);a.stretch=range(-.032,.024);
      }
    }
    if(mandarin)pairStep(t);
    if(t>=nextCall){
      // One timer for all perches. Renderers can include their secondary
      // actors and check voice availability before occupying the audio slot.
      if(selectSong){
        const b=selectSong();
        if(b)emit?.('song',b.id,b.x,b.y,b.z,b.key);
        nextCall=t+(b?range(4.5,8):1.25);
      }else{
        const a=pick(actors.map(a=>room?.main.get(a.id)||a).filter(a=>!a.trip&&!hunting(a,room?.time??t)&&nearby(a.id,viewer)&&
          (!viewer||Math.hypot(a.at[0]-viewer.x,a.at[1]-(viewer.y??a.at[1]),a.at[2]-viewer.z)<=60)));
        if(a)emit?.('song',a.id,...a.at);
        nextCall=t+range(4.5,8);
      }
    }
  }
  const ease=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v)};
  // The clock is independent of frame rate. Both shoulders share a beat.
  // The primaries lag the wrist and fold toward the tail on the recovery.
  function stroke(a,tr,u,m,slope,turn){
    const sec=tr.duration*u,left=tr.duration-sec;
    const water=duck(a.id),swift=m===31||m===32,soar=m===30||m===24;
    const broad=tr.rate<3.2,light=tr.rate>4.1;
    const mid=.49+.064*Math.sin(a.phase+tr.rate);
    const span=water?0:falcon(a.id)?.13:soar?.24:swift?.18:broad?.155:light?.057:.092;
    const motion=rhythm(a.id),style=motion.mark;
    const cruise=(tr.pass||tr.glide||soar||swift)&&motion.glides&&!tr.windhover;
    let glide=cruise&&span?ease((Math.min(.31,span*style.coast)-Math.abs(u-mid))*tr.duration/.19):0;
    // Integrate phase from elapsed simulation time. Leave a margin below
    // 15 Hz even at takeoff so a 30 fps finder can still read the strokes.
    const rate=Math.min(11.9,motion.ratio*tr.rate);
    const cycles=motion.quick?
      rate*(sec+.047*(1-Math.exp(-sec*2.3))+.01*(Math.sin(sec*4+a.phase)-Math.sin(a.phase))):
      rate*(tr.pass?.69/.82:1)*(sec+.13*(1-Math.exp(-sec*2.3))
        +.023*(Math.sin(sec*4+a.phase)-Math.sin(a.phase))+.08*ease((.72-left)/.72));
    const theta=2*Math.PI*cycles;
    // Small, fast wings open within one beat. On short hops the feet
    // reach forward only on final approach, leaving room for a full stroke.
    const open=Math.min(tr.duration*.26,broad?.34:Math.max(.105,.94/tr.rate));
    const approach=Math.min(tr.duration*.39,broad?.79:light?.36:.52);
    const brake=ease(1-left/approach);
    // A few powered strokes, a brief tucked bound, then another burst.
    // Ease both ends and leave takeoff, turns and landing fully powered.
    let tuck=0;
    if(style.run&&!tr.windhover&&sec>.26&&left>approach){
      const period=style.run+.7*Math.sin(a.phase);
      const gap=Math.abs(cycles%period-period*.69);
      const rest=ease((1.18-gap)/.82)*ease((sec-.26)/.16)*ease((left-approach)/.2);
      // Accipiters hold their wings out between short series of beats.
      // Finches and woodpeckers instead fold them against the flanks.
      if(style.flight==='hawk')glide=Math.max(glide,rest);
      else if(motion.bound||style.flight==='wave')tuck=rest;
    }
    const flap=(1-glide)*(1-brake*.88)*(1-.96*tuck);
    // Faster power stroke, then a folded, slower recovery. Large wings
    // flex longer at the tip. Flare into a high V before the feet touch.
    const angle=theta-style.drive*Math.cos(theta);
    const dihedral=style.kind==='quarter'||a.id===159?.18:style.flight==='glide'?.067:0;
    const shoulder=flap*Math.cos(angle)+.82*brake+dihedral*glide;
    const tip=flap*Math.cos(angle-style.lag)+.88*brake+1.25*dihedral*glide;
    const reach=.42*shoulder+.58*tip;
    const wing=reach>.24?0:reach<-.35?2:1;
    const stroke=Math.min(1,Math.abs(reach));
    const pull=Math.max(0,-Math.sin(angle))*flap;
    const enter=ease(sec/open),leave=ease(left/(approach*(broad?.43:.54)));
    const bank=Math.min(.72,(swift?.59:broad?.37:.48)*style.bank)*Math.tanh(turn)*enter*leave;
    const sweep=(style.flight==='swift'||style.flight==='falcon')?.082*glide:.043*pull*style.drive;
    const fan=(style.flight==='fan'||style.kind==='fork')?.26*Math.abs(bank)+.14*brake:0;
    const pitch=(broad?.36:.52)*slope*(1-brake)+.11*Math.exp(-sec*3)
      +(water?.21:.34)*brake+.026*shoulder;
    const bob=-flap*Math.cos(angle-.35)*Math.min(.018,.029/tr.rate)*enter*leave;
    const stage=sec<open*1.5?'起飞':left<approach?'收翼落地':glide>.68?'滑翔':tuck>.5?'收翅滑行':pull>.08?'收翼':'展翅';
    return {wing,stroke,pull,shoulder,tip,bank,pitch,bob,enter,leave,brake,stage,glide,tuck,sweep,fan};
  }
  // One plan per leg, shared by the display, autofocus and photo samples.
  // Sweep the actual curve through the walking grid. Never raycast the
  // render meshes or change a route as the observer turns.
  let airspace,plans,tops;
  // On voluntary hops wait for a better perch when all candidate
  // curves would require a near-vertical climb out of dense cover.
  function flightAllowed(a,tr){
    if(!airspace)return true;
    const route=planFlight(a,tr);
    if(route.lift>1.6+.42*dist(tr.from,tr.to))return false;
    plans.set(tr,route);
    return true;
  }
  function planFlight(a,tr){
    const {from=a.at,to,pass}=tr,vx=to[0]-from[0],vz=to[2]-from[2];
    const span=Math.hypot(vx,vz);
    const length=pass?Math.abs(pass.sweep)*Math.max(pass.r,pass.end)+Math.abs(pass.end-pass.r)+2*Math.abs(pass.bow):span;
    const steps=Math.min(64,Math.max(8,Math.ceil(length/.95)));
    const clearance=Math.min(.52,.13+.37*(airspace.birds?.[a.id]?.length||.28));
    const p={},last={},angle=pass?pass.yaw+pass.sweep*.5:Math.atan2(vz,vx);
    let dx,dz,k,need,shift,score=Infinity,best;
    function raise(t,y,top){
      const q=4*t*(1-t);
      // Ramp clearance in at contact. A trunk next to a low perch should
      // not turn a short hop into an enormous parabola.
      if(q>1e-5)need=Math.max(need,(top+(clearance+.08)*Math.min(1,q*4)-y)*(.24+.76*q)/q);
    }
    function hit(o){
      const r=o.r+clearance,ox=o.x-last.x,oz=o.z-last.z;
      const f=Math.max(0,Math.min(1,(ox*dx+oz*dz)/(dx*dx+dz*dz||1)));
      if((ox-dx*f)**2+(oz-dz*f)**2>=r*r)return false;
      // A takeoff or landing may itself touch the supporting trunk.
      // Permit contact only while moving out of / into that footprint.
      const t=k+(f-1)/steps;
      if(t<.5&&(o.x-from[0])**2+(o.z-from[2])**2<=r*r&&ox*dx+oz*dz<=0||
         t>=.5&&(o.x-to[0])**2+(o.z-to[2])**2<=r*r&&(ox-dx)*dx+(oz-dz)*dz>=0)return false;
      let top=o.top??tops.get(o);
      if(top==null){
        top=airspace.floor(o.x,o.z,site)+(o.bayRail?1.15:o.r>=1?5.5:o.r<.37?4.1:2.15);
        tops.set(o,top);
      }
      const dy=p.y-last.y;
      const margin=Math.sqrt(Math.max(0,r*r-(ox-dx*f)**2-(oz-dz*f)**2)/(dx*dx+dz*dz||1));
      const enter=Math.max(0,f-margin),exit=Math.min(1,f+margin);
      raise(k+(enter-1)/steps,last.y+enter*dy,top);
      raise(k+(exit-1)/steps,last.y+exit*dy,top);
      raise(t,last.y+f*dy,top);
      return false;
    }
    function check(side){
      shift={x:-Math.sin(angle)*side,z:Math.cos(angle)*side,lift:0};
      need=0;
      flightPath(a,tr,0,shift,last);
      for(let i=1;i<=steps;i++){
        k=i/steps;
        flightPath(a,tr,k,shift,p);
        if(i!==steps)raise(k,p.y,airspace.floor(p.x,p.z,site));
        dx=p.x-last.x;dz=p.z-last.z;
        // Shared rooms use common terrain only. Procedural tree locations
        // can differ between devices and must not desynchronise a flight.
        if(!a.path)airspace.someInBox(last.x,last.z,p.x,p.z,hit);
        if(need+Math.abs(side)*.52>=score)return;
        last.x=p.x;last.y=p.y;last.z=p.z;
      }
      score=need+Math.abs(side)*.52;
      best=shift;best.lift=need;
    }
    check(0);
    if(score>.4&&tr.skimLine==null){
      const side=Math.min(3.8,Math.max(.68,length*.19));
      check(side);check(-side);
      if(score>2&&length>7){check(1.75*side);check(-1.75*side)}
    }
    return best;
  }
  // One continuous curve supplies position, flight direction and roll.
  // Use derivatives rather than the last frame so AF, photos and late
  // joiners all see exactly the same turn at the same simulation time.
  function flightPath(a,tr,u,shift,probe){
    const m=flightModel(a.id),{from=a.at,to,duration,pass}=tr;
    // Hermite progress. Depart with a push, slow before touching down.
    // Practising a pan gets a gentler start for manual focus acquisition.
    // Owls push away from the branch before settling into a glide.
    // Keep a gentler lead-in for waterbirds and quick short-winged fliers.
    const push=pass?(m===27||m===28?.56:duck(a.id)?.16:tr.rate>6?.26:.2):duck(a.id)?.46:.86,land=.16;
    let k=probe?u:u*u*(3-2*u)+u*(1-u)*(push*(1-u)-land*u);
    let speed=(6*u*(1-u)+push*(1-u)*(1-3*u)+land*u*(3*u-2))/duration;
    if(tr.windhover&&!probe){
      // Brake to a stop into the wind, keeping the heading tangent even
      // while stationary. The plan sweeps the same path at uniform spacing.
      const f=Math.max(0,(Math.abs(u-.5)-.165)/.335);
      k=.5+Math.sign(u-.5)*.5*f*f*(3-2*f);
      speed=3*f*(1-f)/(.335*duration);
    }
    const q=4*k*(1-k),s=1-2*k;
    let x,z,dx,dz,ddx,ddz;
    if(pass){
      const {cx,cz,yaw,sweep,r,end,bow}=pass;
      const heading=yaw+sweep*k,radius=r+(end-r)*k+bow*q;
      const sin=Math.sin(heading),cos=Math.cos(heading);
      const dr=end-r+4*bow*s,radial=-8*bow-radius*sweep*sweep;
      x=cx+radius*sin;z=cz-radius*cos;
      dx=dr*sin+radius*sweep*cos;dz=-dr*cos+radius*sweep*sin;
      ddx=radial*sin+2*dr*sweep*cos;ddz=-radial*cos+2*dr*sweep*sin;
    }else{
      // A lateral bow plus a reverse bend changes heading through the
      // flight. The offset vanishes at both exact foot anchors.
      const vx=to[0]-from[0],vz=to[2]-from[2];
      const bow=tr.bend*(tr.rate<3.2?1.13:1.62);
      const twist=Math.sin(a.phase+tr.rate)*Math.min(m===31||m===32?.19:.097,1.3/Math.max(1,Math.hypot(vx,vz)));
      const bend=q*(bow+twist*s),d=4*s*(bow+twist*s)-2*q*twist,dd=-8*bow-24*twist*s;
      x=from[0]+vx*k-vz*bend;z=from[2]+vz*k+vx*bend;
      dx=vx-vz*d;dz=vz+vx*d;ddx=-vz*dd;ddz=vx*dd;
    }
    if(shift){
      x+=shift.x*q;z+=shift.z*q;
      dx+=4*shift.x*s;dz+=4*shift.z*s;ddx-=8*shift.x;ddz-=8*shift.z;
    }
    const run=Math.max(.01,Math.hypot(dx,dz));
    // Signed lateral acceleration. Account for the slowed practice clock.
    const turn=(dx*ddz-dz*ddx)/run*speed*speed/(pass?1.55:4.5);
    // Kingfishers skim low. Wagtails and woodpeckers fly in shallow
    // bounds, whereas waterbirds climb progressively off the water.
    const skim=a.id===0||m===31||m===32||a.id>=30&&/^(Alcedo|Ceryle|Megaceryle|Halcyon) /.test(Catalog[a.id].latin);
    const height=skim?Math.max(.84,tr.height*.62):tr.height;
    const lead=tr.skimLine!=null?0:duck(a.id)?-.22:tr.rate<3.2?.08:.27;
    const bounce=m===1||m===11?.128:tr.rate>4.1&&!skim?.044:0;
    const phase=4*Math.PI*k+a.phase,sine=bounce*Math.sin(phase);
    // Terns descend steeply mid-pass. Leave enough clearance at the
    // launch waterline even when the feeding shoal is very shallow.
    const plunge=tr.hunt==='tern'?.94*Math.exp(-(((k-.58)/.093)**2)):0;
    const lift=shift?.lift||0,profile=.24+.76*q;
    const drop=tr.skimLine==null?0:(height+from[1]-tr.skimLine-.43)*q**4;
    const arc=height*q*(1+lead*s+q*sine)*(1-plunge)+lift*q/profile-drop*q;
    if(probe){
      probe.x=x;probe.y=from[1]+(to[1]-from[1])*k+arc;probe.z=z;
      return;
    }
    const rise=height*(4*s*(1+lead*s+2*q*sine)+q*(4*Math.PI*bounce*q*Math.cos(phase)-2*lead))-20*s*drop;
    const slope=Math.atan2(to[1]-from[1]+4*s*lift*.24/(profile*profile)+rise*(1-plunge)+height*q*(1+lead*s+q*sine)*plunge*2*(k-.58)/.093**2,run);
    const action=stroke(a,tr,u,m,slope,turn),air=arc+action.bob;
    if(a.id===5&&!pass&&u>.17&&u<.83)action.stage='穿林';
    if(tr.hunt&&u>.13&&u<.88)action.stage=tr.hunt==='sally'?(u<.5?'扑虫':'折返'):tr.hunt==='aerial'?'追虫':
      tr.hunt==='tern'&&plunge>.22?'俯冲':tr.hunt==='quarter'?'低空巡猎':'盘旋';
    if(tr.windhover){
      const hold=ease((.232-Math.abs(u-.5))/.067);
      const sec=u*duration,wind=Math.sin(a.phase+sec*4.7+.53*Math.sin(sec*2.8));
      // Short corrections into a gust. Fan the tail and sweep the wrists
      // back before leaving, without drifting the locked hunting point.
      const release=ease((u-.64)/.06)*ease((.79-u)/.08);
      action.pitch+=hold*(.19-.04*Math.sin(sec*7))-.17*release;
      action.bank+=hold*(.095*wind+.024*Math.sin(sec*15.2));
      action.brake+=hold*(.73+.16*wind);
      action.sweep=hold*(.044-.065*wind)+.13*release;
      action.tuck=.24*release;
      if(hold===1)action.stage='定点悬停';
    }else if(tr.skimLine!=null&&Math.abs(k-.5)*tr.pass.r<.17){
      action.stage='贴水追虫';
    }
    if(tr.skimLine!=null||tr.hunt==='sally'&&a.id===2){
      const gap=(.5-u)*duration;
      if(gap>-.033&&gap<.29)action.gnat=gap;
    }
    return {x,y:from[1]+(to[1]-from[1])*k+air,z,air,dx,dz,action,wing:action.wing};
  }
  function railPose(a,p,t){
    const tr=a.trip,water=p.water,run=tr?.run,last=a.lastRun;
    if(!run&&a.splashdown!=null&&t-a.splashdown<.78){
      const age=t-a.splashdown;
      water.settle=age;
      p.y-=.014*Math.sin(age*19)*Math.exp(-age*7);
    }
    if(last&&t-last.hits.at(-1).time<.58){
      for(let j=last.count-1;j>=0;j--){
        const hit=last.hits[j],age=t-hit.time;
        if(age>=.58||water.steps?.length===6)break;
        if(age>=0)(water.steps??=[]).push({...hit,age});
      }
    }
    if(run){
      const {lead,span,count,side}=run,age=t-tr.start;
      const u=Math.min(1,Math.max(0,(age-lead)/span));
      const phase=u*count-.5,drive=ease(u*count/1.05)*ease((1-u)*count/1.24);
      const spring=.5-.5*Math.cos(phase*2*Math.PI);
      const crouch=Math.sin(Math.PI*ease(age/lead));
      const stroke=Math.sin(Math.PI*(phase+.18));
      water.run={phase,drive,side,spring,stroke,crouch};
      p.tilt=restFace[a.id]*(-.104*crouch-(.15+.048*stroke)*drive);
      p.y=water.line+.015*spring*drive-.009*crouch;
      p.action={stage:age<lead?'压身转向':phase>count-1?'收翅落水':'踏水疾跑'};
      return;
    }
    if(a.id!==80||water.feed>0)return;
    const u=t-a.landed,swimming=p.mode==='swim';
    // A short counterstroke also makes the head dip on a stationary
    // turn. Lead the first forward stroke with the bill.
    const age=swimming?t-tr.start:0,lead=tr?.lead||0;
    const turn=lead?Math.sin(Math.PI*ease(age/lead)):0;
    const bob=swimming?(.48*turn+Math.sin((age-lead)*(tr.hz||1)*2*Math.PI+.63)*
      ease((age-lead+.094)/.18))*ease(age/.088)*ease((tr.duration-age)/.22):Math.sin(u*5.1+a.phase);
    const dip=swimming||water.settle!=null?0:Math.max(0,Math.cos(4.1*u+a.phase))**6*ease((u-.78)/.32);
    p.tilt=restFace[a.id]*((swimming?.047:.081)*bob-.79*dip);
    p.poseY*=1-.19*dip+.031*bob;
    water.nod=swimming?bob:0;
    p.action={stage:water.settle<.26?'落水收势':tr?.shelter?'钻入水草':swimming?'短游':dip>.24?'啄取水草':'点头警戒'};
  }
  function sample(id,t,a=room?.main.get(id)||actors.find(b=>b.id===id)){
    if(a.path)t=room.time;
    const tr=a.trip;
    let action;
    let [x,y,z]=a.at,wing=-1,air=0,mode='rest',dx=0,dz=0,poseX=1,poseY=1;
    if(tr){
      mode=tr.type;
      const u=Math.max(0,Math.min(1,(t-tr.start)/tr.duration));
      if(mode==='flight'){
        let shift=airspace&&plans.get(tr);
        if(airspace&&!shift){shift=planFlight(a,tr);plans.set(tr,shift)}
        ({x,y,z,air,dx,dz,wing,action}=flightPath(a,tr,u,shift));
      }else{
        const k=swimProgress(tr,t);
        [dx,dz]=swimTangent(tr,k);
        [x,y,z]=swimPoint(tr,k);
      }
    }else if(!low||a.path){
      // Foreshorten briefly when looking around. Scale about the foot pivot,
      // never translate the perch or flip the whole silhouette between poses.
      const f=(t-a.look)/a.span,look=owlStop(id)==null&&f>0&&f<1?Math.sin(Math.PI*f)**2:0;
      const breath=.004*Math.sin(t*(2.1+a.phase*.16)+a.phase)*Math.min(1,(t-a.landed)*2);
      poseX=1-.023*look-breath*.35;
      poseY=1+a.stretch*look+breath;
    }
    let trunk=!tr&&driller(id)&&a.at.trunk;
    let tilt=0,climb;
    if(trunk){
      // A short wind-up, rapid strikes with recoil, then inspection. Sample
      // the same phase for every exposure, including synchronised rooms.
      const elapsed=Math.max(0,t-a.landed);
      const cycle=Math.floor(elapsed/4.6);
      const seed=Math.sin(a.phase*29.7+a.landed*1.7+cycle*37.1)*413.7;
      const roll=seed-Math.floor(seed);
      const u=elapsed%4.6-.84-roll*.7;
      const interval=(id===183?.162:id===184?.241:id===185?.186:id===352?.218:.225)*
        (1+.052*Math.sin(id*.77+cycle*1.37+a.phase));
      const style=signature(id).kind,hard=style==='chisel',small=style==='chip';
      const count=hard?2+Math.floor(roll*4):small?4+Math.floor(roll*6):3+Math.floor(roll*5);
      const tapIndex=Math.floor(u/interval);
      // A small piculet pauses within a series. The green woodpeckers
      // make fewer, longer draws. All strikes still contact the same bark.
      const strike=u>=0&&tapIndex<count&&!low&&roll<.78&&!(small&&tapIndex===2);
      const f=u/interval%1;
      const inspect=ease((u-interval*count)/.14)*ease((2.98-elapsed%4.6)/.24);
      // A fast push to the bark and a slower recoil, with a little less
      // swing on the second and following strikes. Pivot stays on the toes.
      const windup=hard?.265:small?.111:.18;
      const pulse=strike?ease((f-windup)/(.42-windup))*(1-ease((f-.42)/(hard?.49:small?.31:.41))):0;
      const tap=pulse*(.94+.06*Math.cos(Math.floor(u/interval)*2.3));
      const glance=Math.sin(t*2.7+a.phase);
      climb={profile:a.at.profile,strike:pulse,
        wind:strike?ease(f/windup)*ease((.42-f)/(.42-windup))*(hard?1.34:small?.7:1):0,
        scan:low?0:glance*(1-inspect)+inspect*(cycle%2?-1:1)*(hard?1.15:small?.97:.86),
        rise:0,reach:0,grip:0,angle:0,step:0};
      tilt=restFace[id]*(.409+.016*climb.scan-.15*tap);
      poseY=1-.018*tap;
      if(!low&&!a.path&&a.at.bole){
        // Hold each grip between short bounds. Spread the climb over
        // three separate pushes instead of skating or bobbing in place.
        // The first push follows even the longest possible volley.
        const local=elapsed%4.6;
        const t1=3.06+.16*roll,t2=3.53+.19*(1-roll),t3=4.01+.16*roll;
        const first=ease((local-t1)/.108),second=ease((local-t2)/.121),third=ease((local-t3)/.098);
        const along=.32*first+.4*second+.28*third,step=first+second+third;
        const offset=cycle%2?1-along:along;
        const u=x-trunk[0],v=z-trunk[1];
        // A large trunk must not turn one stride into a long lateral slide.
        const angle=offset*Math.min(1.04,.13/Math.hypot(u,v))*(a.face||1);
        const c=Math.cos(angle),s=Math.sin(angle);
        x=trunk[0]+u*c-v*s;z=trunk[1]+u*s+v*c;
        const reach=4*(first*(1-first)+second*(1-second)+third*(1-third));
        const grip=local<t1+.21?t1:local<t2+.23?t2:t3;
        const brace=ease((local-grip+.096)/.096)*(1-ease((local-grip)/.068));
        const gain=(local<t2?.32:local<t3?.4:.28)*(cycle%2?-1:1);
        climb.grip=step%1;climb.reach=reach;climb.brace=brace;
        climb.step=Math.floor(step)+3*cycle;
        climb.rise=gain*.166;
        climb.angle=gain*Math.min(1.04,.13/Math.hypot(u,v))*(a.face||1);
        y+=offset*.166+.008*reach;
        tilt+=restFace[id]*(.045*brace-.032*reach);
        poseY+=.025*reach-.048*brace;
        action={stage:strike?'叩击':step%1?'绕干':'贴干观察'};
      }
      const skin=climb.profile?.skin;
      if(skin){
        const row=9+(y-a.at[1])*skin.perMetre,i=Math.floor(row)*2,f=row%1,c=skin.centres;
        const u=c[i]*(1-f)+c[i+2]*f,v=c[i+1]*(1-f)+c[i+3]*f;
        x+=u-trunk[0];z+=v-trunk[1];trunk=[u,v];
      }
    }
    let water,circuit;
    if(duck(id)&&!a.at.bank){
      if(!tr&&a.pond&&!a.away){
        circuit=pondTrack(a);
        [x,y,z]=pondPoint(circuit,t);
        [dx,dz]=pondTangent(circuit,x,z);
        mode='swim';
      }else if(!tr&&a.heading)[dx,dz]=a.heading;
      if(mode!=='flight'){
        const dive=diver(id);
        if(rail(id)||id===109)y=swimLine(x,y,z);
        water={line:y,dive,landed:a.landed};
        const feed=water.feed=forage(a,t,water);
        tilt=restFace[id]*feed*(dive?-.68:id===7?-.93:-1.16);
        if(feed>0&&!dive){
          // Brief sculling corrections keep a tipped bird balanced.
          const scull=Math.sin((t-a.landed)*14.7+a.phase);
          tilt+=restFace[id]*feed*feed*(.047*scull-.055);
          poseY*=1+.025*feed*scull;
        }
        if(water.rising){
          const lift=Math.sin(Math.PI*water.rippleAge/1.15)**2;
          const shake=ease((water.rippleAge-.39)/.1)*ease((.83-water.rippleAge)/.15);
          tilt+=restFace[id]*(.21*lift+.081*shake*Math.sin(37*water.rippleAge));
          poseY+=.07*lift;
          action={stage:'浮出换气'};
        }else if(water.surface){
          tilt=-restFace[id]*.072*water.lower;
          action={stage:water.lower>.19?water.surface:water.swallow>.17?'抬喙吞咽':'游弋'};
        }else if(water.scout>.34)action={stage:'低头窥鱼'};
        else if(feed>.12)action={stage:dive?'潜水':'倒立取食'};
        else if(water.shake){
          // Lift the bill and shake water free after a long tip-up.
          const s=water.shake,wobble=Math.sin(31*(t-a.landed)+a.phase);
          tilt+=restFace[id]*s*(.16+.102*wobble);
          poseY+=s*(.067-.041*wobble);
          action={stage:'抖水抬喙'};
        }
      }
      if(!low)y+=surfaceBob(a,t)*Math.max(0,1-3*air);
    }
    // Stable throughout a landing, including repeated EVF and sensor reads.
    const rearPose=(id===27||id===28)&&!low&&Math.sin(a.phase*5.7+a.landed*2.19)>.48;
    const rear=rearPose&&!tr;
    const p={x,y,z,air,dx,dz,wing,mode,action,trunk,tilt,water,rear,fromRear:rearPose&&!!tr,tree:tr?undefined:a.at.tree,landed:a.landed,feeding:a.feeding,departFace:tr?.departFace,guest:!!a.guest,size:a.size,face:a.face,flip:a.face!==restFace[id],poseX,poseY,
      shared:!!a.path,wait:a.wait||0};
    if(climb)p.climb=climb;
    if(!low&&!tr&&owlStop(id)!=null)p.owlPhase=a.phase;
    if(!tr)feeding?.pose(a,t,p);
    if(!low&&!tr&&p.water?.watch!=null){
      // Reuse the shoal's timed catch or miss. Do not start an
      // unrelated foraging cycle while an actual fish is in reach.
      const w=p.water;
      p.reach={hunt:true,amount:w.strike||0,swallow:w.swallow||0,check:w.ready||0,
        settle:0,lead:0,side:0,lean:id===29?.156:.109,angle:id===29?1.17:1.265};
      p.bearing=w.watch;p.phase=a.phase;p.time=t;p.tempo=rhythm(id);
    }
    if(id===7&&water&&mandarin&&(a===mandarin||a===mandarin.leader))accompany(a,p,t);
    if(!low&&!a.path&&rail(id)&&water)railPose(a,p,t);
    if(!low&&!a.path&&id===109&&!tr&&water){
      // Complete whole turns about one fixed centre. Start and finish
      // tangent to the preceding swim, easing the angular speed at both ends.
      const u=Math.max(0,t-a.landed),span=Math.max(.3,a.due-a.landed);
      const start=a.heading?Math.atan2(a.heading[1],a.heading[0]):a.phase;
      const sign=Math.sin(a.phase+a.landed)>0?1:-1,r=.114*sign;
      const f=Math.min(1,u/span),phase=Math.max(1,Math.round(span*.84))*(f-.84*Math.sin(2*Math.PI*f)/(2*Math.PI));
      const angle=start+2*Math.PI*phase*sign;
      const cx=x-r*Math.sin(start),cz=z+r*Math.cos(start);
      p.dx=Math.cos(angle);p.dz=Math.sin(angle);
      p.x=cx+r*p.dz;p.z=cz-r*p.dx;
      const strength=ease(u/.28)*ease((span-u)/.28);
      water.spin={x:cx,z:cz,phase,strength};
      p.tilt=-restFace[id]*.62*Math.max(0,Math.sin(angle*2))**4*strength;
      p.action={stage:'旋游取食'};
    }
    if(!low&&!a.path&&!tr&&p.owlPhase==null&&!p.reach&&!p.action&&!a.feeding&&!a.pond&&!trunk&&!a.towerSeat){
      if(a.at.layer==='ground'&&a.at.soil)groundForage(a,p,t);
      else stationary(a,p,t);
    }
    // The lens decides how much articulation is worth drawing. This clock
    // is also sampled by autofocus and the second exposure at full size.
    if(!trunk&&!p.gait&&!p.footwork&&!p.reach&&!a.feeding&&!p.water?.wading&&!p.rear&&!p.fromRear&&owlStop(id)==null){
      const tempo=rhythm(id);
      if(p.water||tempo.perch||duck(id)){
        const depart=mode==='flight'&&action.enter<1;
        const at=mode==='flight'?(depart?tr.from:tr.to):a.at;
        const face=(depart?tr.departFace:a.face)||1;
        if(mode!=='flight'||depart||action.leave<1){
          const axis=at.tangent??(1.51*Math.sin(a.phase*3.72+id*.777));
          // A heading belongs to the animal, independently of the viewer.
          // A resting swimmer retains the last tangent until the next stroke.
          let bearing=axis+(Math.cos(axis)*face<0?Math.PI:0);
          if(duck(id)){
            if(mode==='flight'){
              if(depart&&tr.turnFrom)bearing=Math.atan2(tr.turnFrom[1],tr.turnFrom[0]);
              else if(!depart)bearing=Math.atan2(tr.to[2]-tr.from[2],tr.to[0]-tr.from[0]);
            }else if(p.dx||p.dz){
              bearing=Math.atan2(p.dz,p.dx);
              const turn=tr?.run?.lead??tr?.turnSpan??.45;
              if(tr?.turnFrom&&tr.turnAt==null&&t-tr.start<turn){
                const delta=Math.atan2(tr.turnFrom[1],tr.turnFrom[0])-bearing;
                bearing+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-ease((t-tr.start)/turn));
              }
            }
          }
          p.bearing=bearing+(p.pivot||0);p.floating=duck(id)&&!at.bank;
          if(!low){p.tempo=tempo;p.phase=a.phase;p.time=t}
        }
        if(!p.water&&!tr){
          if(a.touchdown===a.landed&&t-a.landed<.32)p.impact=t-a.landed;
          const launch=a.depart??a.due;
          if(!a.path&&launch>t&&launch-t<.26)p.untilFlight=launch-t;
        }
      }
    }
    if(!low&&!a.path&&water&&!water.wading){
      if(mode==='swim')paddlePose(p,t,circuit||tr);
      else if(!tr&&a.lastSwim?.to===a.at&&t-a.landed<1.32&&!water.spin)
        paddlePose(p,t,a.lastSwim);
      water.landing=a.touchdown===a.landed;
    }
    if(a.notice&&!a.feeding&&!a.twigHops)lookBack(a,p,t);
    return p;
  }
  // Feet stay on the twig during preload and recoil. Between those
  // contacts, use a ballistic arc independent of the screen refresh rate.
  function branchHop(f){
    if(f<=-.64||f>=1.58)return null;
    const load=ease((f+.64)/.37)*ease(-f/.27);
    const push=ease((f+.25)/.29)*ease((.34-f)/.30);
    const tuck=ease(f/.31)*ease((.83-f)/.31);
    const reach=ease((f-.54)/.27)*ease((1-f)/.19);
    const land=ease((f-1)/.16)*ease((1.58-f)/.42);
    return {load,push,tuck,reach,land};
  }
  const hopArc=f=>f>0&&f<1?4*f*(1-f):0;
  // Step through a prime-sized set of bouts in a different order at each
  // landing. Empty slots leave room for ordinary hopping and foraging.
  // Use the individual's existing random phase, never roll again for AF.
  const quietBouts=['抖松羽毛',null,'整理羽毛','侧头细听',null,'舒展翅膀',null,'整理羽毛',null,'仰头张望',null];
  function idleBout(a,p,elapsed,bout,round){
    const phase=a.phase||0,epoch=Math.abs(a.landed);
    const seed=Math.imul((phase*65536|0)+a.id+(epoch*1000|0),0x9e3779b1)>>>0;
    const slot=(Math.floor(phase*2.7+a.id+epoch*1.17)+round*(1+seed%10))%quietBouts.length;
    const display=quietBouts[slot];
    if(!display)return false;
    const bits=Math.imul(seed^Math.imul(round+1,0x45d9f3b),0x27d4eb2d)>>>0;
    const side=bits&1?1:-1,style=(bits>>>1)%3;
    const delay=.28+((bits>>>8)&255)*.0027;
    const pace=(rhythm(a.id).quick?1.21:.95)*(.87+.255*(bits>>>24)/255);
    const span=Math.min(bout-delay-.04,(slot===7?2.15:slot===2?1.32:1.48)/pace);
    if(span<.82||a.due-a.landed-round*bout<delay+span+.26)return false;
    const u=Math.min(1,Math.max(0,(elapsed-round*bout-delay)/span));
    p.action={stage:u>0&&u<1?display:'观察',display,progress:u,side,style};
    if(slot===2||slot===7){
      p.action.groomTime=u;
      p.action.strokes=slot===2?1:style===2?2:3;
    }
    return true;
  }
  // The head follows the prey while the supporting leg stays still.
  // This covers quiet banks, not the separate fish-capture trajectories,
  // spooning plate of the avocet, or the stilt's mapped mudflat.
  function bankForage(a,p,t,key,span){
    const id=a.id,rate=rhythm(id),elapsed=Math.max(0,t-a.landed);
    const kind=rate.mark.kind;
    const period=(.34*span+.66*rate.mark.period)/rate.tempo,cycle=Math.floor(elapsed/period);
    const u=elapsed/period-cycle,roll=Math.sin(id*1.71+a.phase*2.33+cycle*2.26);
    const beat=(c,inward,hold,outward)=>ease((u-c+inward)/inward)*ease((c+hold+outward-u)/outward);
    const shore=a.at.shore,here=a.at[1];
    const level=site>=2?swimLine(p.x,here,p.z):here;
    const wet=shore==='water'||site>=2&&here<=level+.005&&here>level-.14&&shore!=='bar';
    const perched=a.at.tree!=null||a.at.layer==='fork'||a.at.layer==='low'||a.at.tangent!=null;
    const stalk=key==='stalk',sweep=key==='sweep',probe=key==='probe',quick=key==='plover';
    // Exposed stone seats and timber tops are lookouts. A dry bill
    // may pick the edge of a bar, but spoonbills need open water.
    const still=perched||!wet&&(sweep||stalk||!shore&&!a.at.soil&&site>=2&&
      (here-level>.049||here<level-.14||probe));
    let amount=0,swallow=0,side=0,check=0,hit=Infinity;
    let pick=0,freeze=0,rock=0,stir=0;
    const sift=kind==='sift',shift=.041*roll;
    if(stalk){
      const at=.62+shift;
      check=beat(at-.28,.18,.14,.21);
      if(kind==='reedbill'){
        freeze=beat(.164,.118,.083,.15);
        check*=1-freeze;
      }else if(kind==='stir'){
        stir=beat(.322+shift,.075,.026,.067)+.72*beat(.477+shift,.055,.017,.049);
      }else if(kind==='ambush')check*=1.38;
      // A still wait, slow extension, then a single fast stab. Some
      // watches pass without a strike. Small bitterns recover faster.
      if(roll>-.76){
        hit=at;
        amount=beat(at,kind==='ambush'?.033:.047,.022,id===15||id===78?.108:.079);
        swallow=beat(at+.139,.047,.024,.078);
      }
    }else if(sweep){
      // A spoonbill sweeps an open bill across the surface.
      hit=.29+shift+.202*(u>=.694+shift?2:u>=.492+shift?1:0);
      amount=beat(.29+shift,.19,.416,.188);
      side=amount*Math.sin((u-.29-shift)*Math.PI*(id===17?6.85:8.15)+a.phase);
      swallow=beat(.886,.082,.02,.08);
    }else if(sift){
      // The broad bill skims side to side, with one separate dab.
      const at=.235+shift;
      hit=u>.746?.746:u>=at+.239?at+.239:at;
      amount=beat(at,.102,.325,.105)+beat(.746,.064,.031,.077);
      side=amount*.66*Math.sin((u-at)*8.4*Math.PI+a.phase);
      swallow=beat(.884,.074,.021,.078);
    }else if(kind==='lever'){
      // Wedge under the edge, then flick the bill sideways on the rise.
      const at=.397+shift;
      hit=at;
      check=beat(at-.128,.12,.037,.092)+.53*beat(.766,.079,.036,.11);
      amount=beat(at,.096,.082,.075);
      pick=beat(at+.183,.079,.028,.114);
      side=pick*(roll>0?.82:-.82);
      swallow=beat(.874,.049,.021,.098);
    }else if(kind==='sew'){
      // Probe in short, uneven runs. Pick the most recent true contact,
      // not the next one, when placing a ripple.
      const at=.214+shift;
      const last=roll>-.37?at+.472:Infinity;
      hit=u>=last?last:u>=at+.322?at+.322:u>=at+.155?at+.155:at;
      amount=beat(at,.081,.033,.08)+beat(at+.155,.042,.031,.074)+
        beat(at+.322,.047,.034,.067)+(last<Infinity?beat(last,.051,.029,.096):0);
      swallow=beat(.876,.063,.021,.083);
    }else if(probe){
      const deep=kind==='deep',fast=kind==='chase'||kind==='peck';
      const hold=deep?.081:fast?.019:.028;
      const at=.236+shift,second=fast?.421:.507,last=fast?.648-shift:.75-shift;
      const third=roll<.63&&!deep;
      hit=third&&u>=last?last:u>=second?second:at;
      amount=beat(at,deep?.12:.072,hold,deep?.118:.082)+beat(second,.067,hold,deep?.124:.081);
      if(third)amount+=beat(last,.055,hold,.092);
      if(kind==='teeter')rock=beat(.096,.066,.022,.081)+beat(.608,.051,.027,.074)+.62*beat(.889,.045,.024,.07);
      check=beat(deep?.73:.615,.067,.016,.073);
      side=.22*amount*Math.sin(u*11+a.phase);
      swallow=beat(.881,.068,.02,.08);
    }else{
      const at=.519+shift;
      check=beat(at-.22,.13,.04,.119);
      if(kind==='crane'||kind==='guard')freeze=.54*beat(.807,.078,.048,.104);
      if(kind==='lily'||kind==='sneak')rock=.49*beat(.24,.11,.026,.091);
      hit=quick&&roll>.18&&u>=at+.167?at+.167:at;
      amount=beat(at,quick?.055:.139,quick?.018:.061,quick?.063:.143);
      if(quick&&roll>.18)amount+=beat(at+.167,.048,.018,.053);
      swallow=beat(.8,.08,.021,.114);
    }
    const timeLeft=ease(((a.due??Infinity)-t)/.23);
    if(still){check+=.36*amount;amount=0;swallow=side=pick=rock=stir=0}
    let mark=0;
    if(wet&&!still){
      p.water={wading:true,bank:true,line:level,feed:0,landed:-Infinity};
      const age=(u-hit)*period;
      if(age>=0&&age<.39&&timeLeft>.85){
        p.water.wavePhase=age/.39;
        mark=sweep?Math.sin((hit-.29-shift)*Math.PI*(id===17?6.85:8.15)+a.phase):
          sift?.66*Math.sin((hit-.235-shift)*8.4*Math.PI+a.phase):
          probe&&kind!=='lever'&&kind!=='sew'?.22*Math.sin(hit*11+a.phase):0;
      }
    }
    amount*=timeLeft;
    // A deliberate weight transfer precedes the reach. On a branch,
    // or during a strike, both toes retain their existing contacts.
    const settle=still?0:(1-amount)*Math.max(stir,beat(.125+shift*.38,.071,.011,.066))*timeLeft;
    const lead=(cycle+(a.face>0?1:0))%2;
    const heading=a.at.tangent??(1.1*Math.sin(a.phase*1.93+id*.727)+(a.face<0?Math.PI:0));
    p.reach={amount,swallow:swallow*timeLeft,check:check*timeLeft,side:side*timeLeft,settle,lead,mark,
      pick:pick*timeLeft,freeze:freeze*timeLeft,rock:rock*timeLeft,stir:stir*timeLeft,
      lean:stalk?.124:quick?.302:sift?.249:probe?.332:sweep?.146:.204,
      angle:sift?.79:kind==='lever'?1.06:sweep?1.05:stalk?1.31:quick?1.19:probe?1.43:1.21};
    p.bearing=heading;p.time=t;p.phase=a.phase;p.tempo=rate;
    p.tilt=-restFace[id]*p.reach.lean*amount;
    p.action={stage:pick>.25?'侧挑翻石':freeze>.48?kind==='reedbill'?'仰喙隐蔽':'昂首警戒':
      rock>.45?'起伏摆尾':stir>.4?'抬足扰水':sift&&amount>.38?'浅扫滤食':amount>.31?sweep?'左右扫食':stalk?'探颈突刺':probe?'探泥':quick?'急啄':'探食':
      swallow>.29?'抬头吞咽':check>.38?'伸颈观察':stalk?'静候':'巡视'};
  }
  // Resting postures are analytic: sampling twice for the shutter cannot
  // advance a feeding cycle or draw a second random motion.
  function stationary(a,p,t){
    const id=a.id,key=behavior(id).key;
    // A gleaner inspects the new twig before settling into maintenance.
    // The different pauses also stagger flocks placed together at map load.
    const inspect=key==='glean'&&a.at.tangent!=null;
    const wait=inspect?.23*(1+Math.sin(3*a.phase+id+a.landed)):0;
    const elapsed=Math.max(0,t-a.landed-wait);
    const fast=key==='glean'||key==='reed'||key==='nectar'||key==='scrub';
    const busy=fast||key==='seed';
    const variation=Math.sin(a.phase+id);
    const pace=rhythm(id),method=pace.mark;
    const span=busy?(1.47+.16*variation)/pace.activity:
      ((key==='stalk'?5.1:3.27)+.38*variation)/(key==='probe'||key==='plover'?rhythm(id).activity:1);
    let u=elapsed%span/span,scan=0;
    // Reserve an entire quiet bout between hops. A hard deadline keeps
    // the bill out of the wing by the time the next flight starts.
    const bout=busy?2*span+.52+.18*Math.sin(2*a.phase+id):span;
    const round=Math.floor(elapsed/bout);
    const dabbling=p.water&&dabble(id)&&Math.cos(a.phase+a.landed)>=-.45&&round===0;
    if((!inspect||round>0)&&(rhythm(id).perch||p.water)&&!dabbling&&!p.water?.feed&&id!==9&&id!==1&&id!==26&&
        owlStop(id)==null&&idleBout(a,p,elapsed,bout,round))return;
    if(busy){
      // Two short visits to the twig tip, then wait with both feet planted.
      // Use landing time rather than a frame counter, including for the eyes.
      const pause=bout-2*span,cycle=Math.max(0,elapsed-round*bout);
      u=Math.min(1,(cycle>=span?cycle-span:cycle)/span);
      // Let one bird hold a lookout while a neighbour is foraging. Keep
      // the first bout after landing and every ballistic hop intact.
      if(round>0&&cycle<span&&Math.sin(round*2.41+a.phase*3.45+id)>.48)u=1;
      const rest=(cycle-2*span)/pause;
      scan=ease(rest*4)*ease((.89-rest)*3);
    }
    const pulse=(c,d)=>Math.abs(u-c)<d?Math.cos((u-c)*Math.PI/(2*d))**2:0;
    let stage,dip=0,hop;
    if(p.water&&!p.water.wading){
      if(p.water.feed>.12)stage=p.water.dive?'潜水':'倒立取食';
      else if(key==='graze'){
        // Swans hold a longer reach, geese crop and lift the bill.
        const swan=id>=31&&id<=33,hold=swan?.17:.068;
        const start=.144+.079*(1+Math.sin(id*3.2+a.phase+round*2.46));
        const down=start+(swan?.24:.181),up=down+hold;
        const reach=ease((u-start)/(down-start))*ease((up+.18-u)/.18);
        const swallow=pulse(up+.215,.089);
        const pulseAge=(u-down)*span;
        p.water.lower=reach;p.water.swallow=swallow;
        if(pulseAge>=0&&pulseAge<.55)p.water.wavePhase=pulseAge/.55;
        dip=.085*reach-.036*swallow;
        stage=swallow>.22?'仰头吞咽':reach>.21?'水面取食':'游弋';
      }else if(key==='paddle'||key==='scoop'){
        dip=(key==='paddle'?.43:.79)*pulse(.53,.21);
        stage=dip>.12?'水面取食':'游弋';
      }
    }else if(key==='dry'){
      const span=id===26?10.8:13.6,cycle=Math.floor(elapsed/span),s=elapsed%span*(10.8/span);
      if(Math.sin(a.phase+a.landed+cycle*4.8)>-.46){
        const spread=ease((s-.85)/.88)*ease((6.84-s)/.91)*ease(((a.due??Infinity)-t)/.72);
        if(spread>0){
          p.tilt+=.052*spread;
          p.action={stage:'展翅晾羽',spread,flutter:Math.sin(5.1*s)+.24*Math.sin(13*s)};
          if(id===418)p.action.sunning=Math.sin(s*1.91+a.phase)*spread;
          return;
        }
      }
      dip=.54*pulse(.53,.24);stage='理羽';
    }else if(id===16||id===25){
      const sweep=id===25,near=a.at.shore||site===2||
        (site===8?a.at[1]:site===7?a.at[1]-Heng.waterAt(p.x,p.z):site===6?a.at[1]-Laoshan.waterAt(p.x,p.z):1)<.2;
      const move=!near?0:sweep?ease((u-.12)/.14)*ease((.89-u)/.16):
        pulse(.24,.085)+pulse(.48,.082)+pulse(.75,.12);
      const side=sweep?move*Math.sin((u-.25)*Math.PI*5.8):0;
      if(a.at.shore==='water'){
        p.water={wading:true,line:p.y-.005,feed:0,landed:a.landed};
        // The bill reaches the surface on each peck or change of
        // direction. Dry bars and raised stones never make rings.
        const at=sweep?(u>=.72?.72:u>=.56?.56:u>=.39?.39:.26):
          u>=.75?.75:u>=.48?.48:.24;
        const age=(u-at)*span;
        if(age>=0&&age<.48){
          p.water.wavePhase=age/.48;
          p.water.skim=sweep?Math.sin((at-.25)*Math.PI*5.8):0;
        }
      }
      p.action={stage:move<.2?'巡视':sweep?'左右扫食':a.at.shore==='bar'||site===2?'泥滩啄食':'浅滩啄食',probe:move,side};
      return;
    }else if(key==='stalk'||key==='stride'||key==='sweep'||key==='probe'||key==='plover'||key==='rail'){
      if(!p.water?.wading)return bankForage(a,p,t,key,span);
    }else if(key==='scoop'){
      dip=.67*pulse(.54,.21);stage=dip>.18?'探食':'巡视';
    }else if(key==='glean'&&a.at.tangent!=null){
      // Two hops along the real saddle, the second back to the contact.
      // Compensate for the taper, then lean under the twig for insects.
      const first=(u-.104)/.146,second=(u-.57)/.15;
      const out=Math.max(0,Math.min(1,first)),back=Math.max(0,Math.min(1,second));
      hop=branchHop(first)||branchHop(second);
      const along=out-back,travel=.091*along;
      // Turn in the air and keep the new footing through inspection.
      p.pivot=1.19*Math.sin(a.phase*2.37+id+round*3.73)*(ease(first)-ease(second));
      const lift=hopArc(first)+hopArc(second);
      p.x+=Math.cos(a.at.tangent)*travel;p.z+=Math.sin(a.at.tangent)*travel;
      p.y+=.049*lift-(a.at.radius||0)*.15*travel/.1;
      // Stretched silhouettes counterbalance with the tail, while a
      // leaf warbler makes two shallow inspections under the same twig.
      dip=method.kind==='leaflet'?.53*pulse(.342,.076)+.42*pulse(.461,.064):
        (id===3?.67:method.kind==='balance'?.55:.91)*pulse(.39,.135);
      stage=lift>.08?'跳枝':dip>.24?'探枝觅虫':'观察';
    }else if(id===13){
      const reach=pulse(.49,.15),swallow=pulse(.71,.082);
      p.y+=.052*pulse(.18,.083);
      dip=.52*reach-.26*swallow;
      stage=swallow>.1?'仰头吞咽':reach>.15?'探啄':'观察';
    }else if(fast||key==='fruit'||key==='canopy'||key==='seed'||key==='thrush'||key==='wag'){
      const first=(u-.14)/.14,second=(u-.422)/.112;
      const lift=hopArc(first)+(busy?.72*hopArc(second):0);
      if(a.at.layer!=='ground')hop=branchHop(first)||(busy&&branchHop(second));
      if(busy&&a.at.layer!=='ground')
        p.pivot=1.42*Math.cos(a.phase*2.4+id+round*1.97)*(ease(first)-ease(second));
      // Only hop vertically at a narrow twig contact, never off its end.
      p.y+=lift*(fast?.043:.032);
      dip=(key==='nectar'?.56:key==='fruit'?.39:fast?.33:.18)*(busy?pulse(.671,.098):pulse(.75,.15));
      if(key==='wag')dip+=.047*Math.sin(4*Math.PI*u);
      stage=lift>.15?'跳跃':dip>.23?'探啄':'观察';
    }else if(key==='plunge'||key==='pounce'||key==='sally'||key==='raptor'||key==='quarter'){
      dip=.21*pulse(.54,.28);stage='瞭望';
    }
    if(id===1){
      p.action={stage:'摆尾',tail:tailBeat(elapsed,a.phase)};
      return;
    }
    if(stage){
      p.tilt-=restFace[id]*dip;p.poseY*=1-.18*dip;
      p.action={stage};
      if(hop)p.action.hop=hop;
      if(key==='wag')p.action.tail=streamTail(id,elapsed,a.phase,hop?.tuck||0);
      if(busy)p.action.scan=(scan-pulse(.88,.105))*(variation<0?-1:1);
    }
  }
  // Short bouts with the same sampled foot contacts for the live view,
  // shutter, saved photo and AF. Leave the landing anchor at both ends.
  // Local flocks and solitary residents share one footfall clock. A strip
  // has positive X extent, while a solitary bird can start either way.
  // Turn in two beats. At each beat the inside foot steps first. The
  // planted toes counter-rotate relative to the hip until their own lift.
  function turnOnFoot(g,u,span,cycle){
    const phase=(u-span+.52)/.46;
    if(phase<=0)return;
    const first=ease(phase*2.2),second=ease((phase-.53)*2.2);
    const angle=Math.PI*(cycle%2?-1:1),turn=.46*first+.54*second;
    g.heading+=angle*turn;
    g.load=1.48*(first*(1-first)+second*(1-second));
    if(!g.feet)return;
    for(let i=0;i<2;i++){
      const foot=g.feet[i],delay=(i+cycle)%2?.51:0;
      const a=ease((phase*2.2-delay)/.49),b=ease(((phase-.53)*2.2-delay)/.49);
      foot.pivot=angle*(.46*a+.54*b-turn);
      foot.lift=4*(a*(1-a)+b*(1-b));
      foot.y+=.014*foot.lift;
    }
  }
  // Choose a dry strip once per landing, independently of the camera.
  // Keep the original reserved strip available at a cliff or bank. A
  // tight entrance flock has less lateral space than an open clearing.
  const groundAxes=new WeakMap();
  function groundTrack(a,p,soil,distance,dir,turn,local,width,sway=0){
    const home=local?a.home:a.at,sign=local?1:a.face;
    let axis=groundAxes.get(a);
    if(!axis||axis.home!==home||axis.landed!==a.landed||axis.sign!==sign||axis.width!==width){
      const [x,,z]=home,valid=home.groundClear;
      const bearing=home.groundBearing??1.51*Math.sin(2.39*a.phase+.37*x+.63*z+.31*a.landed);
      const y=soil(x,z);
      // River bars support feeding birds but are closed to players.
      const gravel=a.roam&&site===7&&typeof Heng!=='undefined';
      for(const angle of [bearing,-bearing,0]){
        const dx=Math.cos(angle),dz=Math.sin(angle);
        // Do not turn a strip lengthwise into its neighbour's feet.
        const lateral=Math.abs(dz)*width+Math.abs(dx*sway);
        const scale=a.id===4&&local&&a.spots?Math.min(1,(valid?.18:.12)/Math.max(lateral,1e-6)):1;
        let clear=true,last=y;
        if(angle)for(let i=1;i<=5;i++){
          const d=sign*width*scale*i/5,bend=scale*sway*a.face*Math.sin(Math.PI*i/5);
          const u=x+d*dx-bend*dz,v=z+d*dz+bend*dx,h=soil(u,v);
          clear=Number.isFinite(h)&&Math.abs(h-last)<=.015+.32*width*scale/5;
          if(clear&&valid)clear=valid(u,v);
          else if(clear&&gravel)clear=h>Heng.waterAt(u,v);
          else if(clear&&typeof World!=='undefined'&&World.clear)clear=World.clear(u,v,.15);
          if(!clear)break;
          last=h;
        }
        if(clear){
          axis={home,landed:a.landed,sign,width,angle,dx,dz,scale};
          groundAxes.set(a,axis);break;
        }
      }
    }
    const bend=sway*a.face,theta=bend?Math.PI*distance/width:0;
    const lateral=bend?bend*Math.sin(theta):0;
    p.x+=axis.scale*(distance*axis.dx-lateral*axis.dz);
    p.z+=axis.scale*(distance*axis.dz+lateral*axis.dx);
    const tangent=bend?Math.atan(bend*Math.PI/width*Math.cos(theta)):0;
    const heading=axis.angle+tangent+Math.PI*((dir<0?1:0)+turn);
    p.dx=Math.cos(heading);p.dz=Math.sin(heading);
    p.flip=(p.dx<0?-1:1)!==restFace[a.id];
    return heading;
  }
  // A quick glance, a brief hold and a slower return, only in the pause
  // before turning. Key it to this bird and this pass, never the frame.
  function idleGlance(a,g,u,start,end,cycle){
    if(u<=start||u>=end||end-start<.21||g.dip||g.hop)return;
    const key=4.31*a.phase+2.67*cycle+.73*a.landed+g.heading;
    const roll=Math.sin(key),width=Math.min(end-start,.41+.12*Math.cos(key*2.6));
    const age=(u-start-(end-start-width)*(.5+.5*Math.sin(key*1.69)))/width;
    if(age<=0||age>=1)return;
    const look=ease(age/.21)*ease((1-age)/.37);
    const side=(roll>0?.53:-.53)+.57*roll;
    if(a.id===22)g.cock=.76*look*side;
    else {
      g.scan=(g.scan||0)+look*side;
      g.alert=Math.max(g.alert||0,(.41+.24*Math.abs(roll))*look);
    }
    g.tailFlick=ease((age-.23)/.24)*ease((.91-age)/.44);
  }
  function onFoot(a,p,t,soil,local=false){
    const hoopoe=a.id===9,span=(hoopoe?4.65:3.27)+.39*Math.sin(a.phase);
    const elapsed=Math.max(0,t-a.landed),cycle=Math.floor(elapsed/span),u=Math.max(0,elapsed-cycle*span);
    const back=cycle%2,sign=local?1:a.face;
    const pulse=(c,r)=>Math.abs(u-c)<r?Math.cos((u-c)*Math.PI/(2*r))**2:0;
    const walk=ease((u-.07)/(hoopoe?1.08:.51));
    const leap=hoopoe?0:ease((u-.62)/.24);
    const lift=4*leap*(1-leap),feet=Math.sin(walk*Math.PI*4);
    const distance=hoopoe?.45*walk:.32*walk+.19*leap;
    const width=hoopoe?.45:.51;
    const heading=groundTrack(a,p,soil,sign*(back?width-distance:distance),back?-sign:sign,0,local,width);
    const ground=soil(p.x,p.z);
    p.y=ground+.013+.091*lift;
    const steps=hoopoe?6:8,travel=steps*walk,pace=(hoopoe?.45:.32)/steps;
    p.gait={heading,soil,clearance:.013,hop:lift,rise:.091*lift,
      stride:travel,stepSize:pace,steps,jump:leap,clock:elapsed+a.phase,
      feet:[0,1].map(i=>{
        const f=stride(travel,i),x=(f.at-travel)*pace;
        return {x,y:soil(p.x+p.dx*x,p.z+p.dz*x)-ground+(hoopoe?.023:.017)*f.lift,lift:f.lift};
      })};
    if(hoopoe){
      const probe=c=>ease((u-c)/.24)*ease((c+.72-u)/.26);
      const twice=Math.cos(a.phase+cycle*7.3)>-.3;
      const dip=probe(1.24)+(twice?probe(2.18):0);
      const finish=twice?2.9:1.96;
      const swallow=pulse(finish+.21,.24)+.42*pulse(finish+.48,.105);
      const crest=Math.sin(a.phase*8.21+cycle*3.9+a.landed)>.36?pulse(finish+.67,.36):0;
      // Test the soil sideways while the tip is planted, then pull back.
      const success=Math.sin(a.phase*3.56+cycle*5.04)>-.74;
      const look=pulse(finish+.46,.25),shake=pulse(finish+.68,.23);
      // A failed probe is followed by a close side glance and a short
      // bill shake. Keep the crest attached even at full head yaw.
      p.gait.scan=.39*dip*Math.sin(24*u+a.phase)+(success?0:
        (cycle%2?-.92:.92)*look+.71*shake*Math.sin((u-finish)*51));
      p.gait.shake=success?0:shake;
      // The crest opens in a short wave, then folds back toward the nape.
      p.gait.fanLag=crest*(u-finish-.67);
      p.gait.cheek=(cycle%2?-1:1)*pulse(1.097,.128);
      p.gait.dip=dip;
      p.gait.swallow=success?swallow:0;
      p.gait.bite=success?(u-finish+.255)/.47:-1;
      idleGlance(a,p.gait,u,finish+.94,span-.52,cycle);
      p.action={stage:walk<1?'迈步':dip>.15?'探土':p.gait.swallow>.14?'仰头吞咽':crest>.08?'开冠':!success&&shake>.2?'甩喙':'观察',crest,feet};
    }else{
      const dip=pulse(1.09,.14)+(Math.sin(a.phase+cycle)>.12?pulse(1.53,.115):0);
      const last=Math.sin(a.phase+cycle)>.12?1.53:1.09;
      p.gait.load=.56*pulse(.605,.10)+.78*pulse(.91,.096);
      p.gait.dip=dip;
      p.action={stage:walk<1?'快跑':lift>.03?'短跳':dip>.12?'啄虫':u<1.09?'急停':'摆尾',
        tail:tailBeat(elapsed,a.phase)*(1-.75*dip),feet};
      chaseFly(a,p,u-last,cycle);
      if(p.gait.midge==null)p.gait.cheek=(cycle%2?-1:1)*pulse(last+.54,.16);
      idleGlance(a,p.gait,u,last+.72,span-.52,cycle);
    }
    turnOnFoot(p.gait,u,span,cycle);
    if(p.gait.heading!==heading){
      p.dx=Math.cos(p.gait.heading);p.dz=Math.sin(p.gait.heading);
      p.flip=(p.dx<0?-1:1)!==restFace[a.id];
    }
  }
  // Both shoreline runs and stone crossings end at a real food contact.
  // The midge can lift off a split second before the beak reaches it.
  function chaseFly(a,p,age,cycle){
    const g=p.gait,caught=Math.sin(a.phase*4.2+cycle*3.71)>-.66;
    g.bite=caught?age/.27:-1;
    const mid=(age-.27)/.16;
    g.swallow=caught&&Math.abs(mid)<1?.69*Math.cos(mid*Math.PI/2)**2:0;
    const side=Math.sin(a.phase+cycle*1.62)<0?-1:1;
    if(age>-.17&&age<(caught?0:.52)){
      g.midge=age;g.escape=caught?0:side;
    }
    if(!caught&&age>0&&age<.72){
      const follow=ease(age/.25)*ease((.72-age)/.32);
      g.scan=side*1.66*follow;g.alert=follow;
      p.action.tail*=1-.81*follow;
      if(follow>.22)p.action.stage='抬头追虫';
    }
  }
  // Forktails, water redstarts and rock thrushes visit the same stones
  // as wagtails. Hops and a short tail flick replace a constant pump.
  function streamTail(id,t,phase,lift){
    if(id===1||id>=300&&id<=303)return tailBeat(t*rhythm(id).tempo,phase);
    const fork=id===282||id===388||id===389,redstart=id===292||id===293;
    const span=fork?1.88:redstart?1.29:3.33;
    const u=(t*rhythm(id).tempo+.39*phase)%span;
    const pulse=(c,d)=>Math.abs(u-c)<d?Math.cos((u-c)*Math.PI/(2*d))**2:0;
    return (fork?1.37:redstart?.94:.52)*(pulse(.33,.162)-.45*pulse(.56,.134))-.51*lift;
  }
  function tailBeat(t,phase){
    return Math.sin(10.7*t+phase+1.7*(1-Math.exp(-4*t)))*(.62+.38*Math.cos(2.4*t+phase));
  }
  function listen(a,p,t,when,cycle){
    const pulse=(c,d)=>Math.abs(t-c)<d?Math.cos((t-c)*Math.PI/(2*d))**2:0;
    const cock=pulse(when-.335,.19),flick=pulse(when+.17,.107);
    const got=Math.sin(a.phase*2.3+cycle*4.39)>-.63;
    const retry=got?0:pulse(when+.31,.122);
    const side=Math.sin(a.phase*1.73+cycle*3.23)<0?-1:1;
    p.gait.cock=(cock-.9*retry)*side;p.gait.flick=flick*side;
    // Pause with one eye to the litter. A missed pull leads to a second
    // tilt from the opposite side, without twisting the planted toes.
    p.gait.inspect=(got?.48:.85)*cock-.36*retry;
    p.gait.rake=(t-when-.03)/.31;
    p.gait.swallow=got?pulse(when+.35,.14):0;
    p.gait.bite=got?(t-when)/.35:-1;
    p.gait.pull=got?pulse(when+.238,.105):0;
    if(t>2.57){
      // In the local flock there is one more probe at 2.46 s.
      if(when===1.39)idleGlance(a,p.gait,t,2.70,3.40+.54*Math.cos(a.phase),cycle);
      else idleGlance(a,p.gait,t,2.57,3.12,cycle);
    }
    if(retry>.26)p.action.stage='侧耳复听';
    if(cock>.16)p.action.stage='歪头听虫';
    if(flick>.2)p.action.stage='翻找落叶';
    else if(p.gait.pull>.5)p.action.stage='拔出蚯蚓';
  }
  // An alarm can interrupt a feeding pass anywhere. Stop on the next
  // actual toe contact, including a turning hop, then resume this pass.
  function seedClock(a,t){
    const hold=a.pauseAt==null?0:Math.max(0,Math.min(t,a.alertUntil)-a.pauseAt);
    return Math.max(0,t-a.landed+(a.firstVisit?a.phase*.74:0)-(a.paused||0)-hold);
  }
  const seedSpan=phase=>2.63+.18*Math.sin(phase*2.37);
  function seedLanding(a,t){
    const clock=seedClock(a,t),span=seedSpan(a.phase);
    const cycle=Math.floor(clock/span),u=Math.max(0,clock-cycle*span),jitter=Math.sin(a.phase*3.71+cycle*2.46);
    const end=(start,duration)=>u>start&&u<start+duration?start+duration-u:0;
    return end(.04+.022*jitter,.145)||end(.257+.04*jitter,.151)||
      end(.505-.042*jitter,.144)||end(span-.262,.186);
  }
  // Sample one foraging strip without integrating time or moving its
  // ends. The clock and each bird's phase are shared by the finder, AF
  // and export. Only change heading while the feet are off the ground.
  function seedHops(a,p,t,soil,lane,sway=0,quiet=false){
    const local=lane!=null,sign=local?1:a.face;
    const phase=a.phase,clock=seedClock(a,t);
    const tempo=a.id===4?1:Math.min(1.1,Math.max(.84,frequency(a.id)/9.3));
    const span=seedSpan(phase);
    const elapsed=clock*tempo,cycle=Math.floor(elapsed/span),u=Math.max(0,elapsed-cycle*span);
    const back=quiet?0:cycle%2,dir=sign*(back?-1:1);
    const alert=t<a.alertUntil,still=quiet||alert;
    const warning=alert?ease((t-(a.warned??-Infinity)+.018)/.12):
      a.alertUntil>0?ease(1-(t-a.alertUntil)/.15):0;
    const width=lane??(.27+.05*Math.sin(phase)**2);
    // Long strips take three hops. Shorter strips sometimes take two.
    // Vary the rest between hops, never the endpoints or the soil sample.
    const jitter=Math.sin(phase*3.71+cycle*2.46);
    const three=width>.4||jitter>.07;
    const h1=quiet?0:ease((u-.04-.022*jitter)/.145);
    const h2=quiet?0:ease((u-.257-.04*jitter)/.151);
    const h3=quiet||!three?0:ease((u-.505+.042*jitter)/.144);
    const turn=quiet?0:ease((u-span+.262)/.186);
    const step=three?.34*h1+.39*h2+.27*h3:.58*h1+.42*h2;
    const lift=4*(h1*(1-h1)+h2*(1-h2)+h3*(1-h3)+turn*(1-turn));
    const x=quiet?0:sign*width*(back?1-step:step);
    const rise=lift*(turn?.038:.052);
    const heading=groundTrack(a,p,soil,x,dir,turn,local,width,sway);
    p.y=soil(p.x,p.z)+.013+rise;
    const pulse=(c,d)=>Math.abs(u-c)<d?Math.cos((u-c)*Math.PI/(2*d))**2:0;
    const last=1.83+.085*jitter;
    const peck=quiet?0:(1-warning)*(pulse(.84+.039*jitter,.111)+pulse(1.14+.057*jitter,.124)
      +(jitter<-.18?0:pulse(1.465,.109))+pulse(last,.115));
    const watch=still?0:pulse(three?.695:.58,.088)+pulse(1.32,.066)+pulse(last+.32,.106);
    if(a.id===4){
      // A missed seed gets a second inspection. A firm seed is rolled
      // twice between the mandibles before the throat lifts.
      const choice=Math.sin(phase*5.7+cycle*2.38),meal=!still&&choice>-.62;
      const long=choice>.12,age=u-last,duration=long?Math.min(.45,span-.27-last):.237;
      const bite=meal?age/duration:-1;
      const husk=long&&bite>.23&&bite<.76?Math.sin((bite-.23)*Math.PI*2/.53)**2:0;
      const inspect=!meal&&!still?pulse(last+.21,.152):0;
      const look=Math.max(warning,watch*.8);
      // One empty hull per tough seed. Keep it on the feeding clock so a
      // second exposure cannot scatter another one.
      const shell=long&&meal?(age-duration*.51)/.173:-1;
      const load=a.depart==null?0:ease((t-a.depart+.079)/.073);
      p.gait={soil,clearance:.013,rise,dip:peck,hop:lift,heading,alert:look,load,husk,
        jump:(h1+h2+h3+turn)%1,clock:quiet?null:elapsed+phase,
        scan:look*Math.cos(phase+(alert?t:elapsed)*4.8)+.95*inspect*(back?-1:1),bite,inspect,
        shell:shell>=0&&shell<1?shell:-1,
        swallow:meal?pulse(last+duration*.88,.095):0};
      if(!still){
        const side=Math.cos(phase*3.31+cycle*2.74)>0?1:-1;
        p.gait.cheek=side*(watch*.58+inspect*.76);
        if(jitter<-.18)idleGlance(a,p.gait,u,1.39,last-.12,cycle);
      }
    }else{
      p.tilt=restFace[a.id]*(.1*watch-.62*peck);
      p.poseY*=1-.12*peck;
    }
    p.action={stage:alert?'抬头警戒':lift>.04?'跳跃':peck>.15?'啄食':
      p.gait?.inspect>.32?'找籽':p.gait?.swallow>.26?'吞籽':p.gait?.husk>.05?'嗑籽':'警戒'};
    if(a.id!==4){
      const hop=branchHop((u-.04-.022*jitter)/.145)||branchHop((u-.257-.04*jitter)/.151)||
        (three&&branchHop((u-.505+.042*jitter)/.144))||branchHop((u-span+.262)/.186);
      groundHop(a,p,t,soil,heading,rise,peck,hop);
    }
  }
  // Keep the bird's own plumage mesh and eye. Lift both feet only
  // between contacts, including the short hop that reverses direction.
  function groundHop(a,p,t,soil,heading,rise,dip,hop){
    p.bearing=heading;p.phase=a.phase;p.time=t;p.tempo=rhythm(a.id);
    p.footwork={soil,rise,dip};
    if(hop)p.action.hop=hop;
  }
  // A walking bout is measured in half strides. The two supports end
  // where they started relative to the body, even after an inspection stop.
  function walkGround(a,p,t,soil,style){
    const id=a.id,game=style==='game',wag=style==='wag',probe=style==='soil';
    const dove=id>=149&&id<=153||id===413,corvid=id>=205&&id<=210;
    const starling=id>=258&&id<=261;
    const length=(typeof Catalog!=='undefined'&&Catalog[id]?.length||.22)*(a.size||1);
    const span=(game?5.7:wag?3.28:4.5)+.39*Math.cos(a.phase);
    const time=Math.max(0,t-a.landed),cycle=Math.floor(time/span),u=Math.max(0,time-cycle*span);
    const roll=Math.sin(a.phase*3.47+cycle*2.73),dir=cycle%2?-a.face:a.face;
    const width=.35+.057*Math.sin(a.phase*3.81+a.landed);
    const count=2*Math.max(2,Math.min(5,Math.round(width/(.49*length))));
    const beat=(wag?.094:game?.178:corvid?.264:dove?.217:starling?.148:.16)*(1+.095*roll)/rhythm(id).tempo;
    const step=width/count;
    // A wagtail rushes to a halt. Starlings and larger walkers often
    // break stride to look down, then take a final pair of steps.
    const stop=wag?0:game?.37:roll>.18?.24:0;
    const load=.075+.047*(1+roll);
    const first=stop?count-2:count;
    const leg=(v,n)=>{
      const h=Math.max(0,Math.min(n,v/beat));
      const r=.48;
      return n*(h<r?h*h/(2*r):h>n-r?n-r-(n-h)**2/(2*r):h-.5*r)/(n-r);
    };
    const progress=leg(u-load,first)+(stop?leg(u-load-first*beat-stop,2):0);
    const travel=Math.min(count,Math.max(0,progress));
    const age=u-(load+count*beat+stop);
    const offset=step*(cycle%2?count-travel:travel);
    const heading=groundTrack(a,p,soil,a.face*offset,dir,0,false,width);
    const ground=soil(p.x,p.z);
    p.y=ground+.013;
    const f=travel%1;
    const pulse=(v,r)=>Math.abs(age-v)<r?Math.cos((age-v)*Math.PI/(2*r))**2:0;
    const jab=wag?.105:corvid?.204:starling?.168:.139;
    const firstPeck=game?.77:wag?.152:.346+.064*roll;
    const dip=probe?ease((age-.19)/.21)*ease((.97-age)/.28):
      pulse(firstPeck,jab)+(roll<-.51||wag?0:pulse(firstPeck+(game?.37:starling?.64:.46),jab));
    const foot=i=>{
      const q=stride(travel,i);
      return {x:(q.at-travel)*step,y:0,lift:q.lift};
    };
    const g=p.footwork={soil,heading,feet:[foot(0),foot(1)],dip,travel,
      // Pigeons hold their head fixed against the ground, then move
      // it forward quickly. Wagtails keep a steadier head in a sprint.
      reach:(ease((f-.305)/.39)-f)*step*(dove?1:wag?.11:corvid?.48:.29),
      beat:Math.sin(Math.PI*f),lean:wag?ease(travel)*ease(count-travel):0,
      cock:corvid?pulse(.86,.26)*(roll<0?-1:1):0};
    // Ground game birds rake backwards with one foot. The other stays
    // planted. The bill follows the rake, never the raised toes.
    let rake=0;
    if(game&&age>.046&&age<.578){
      const span=id===126?.43:id===140?.32:.525;
      const v=Math.min(1,(age-.046)/span),foot=g.feet[cycle%2];
      rake=ease(v/.32)*ease((1-v)/.68);
      foot.rake=v<1;
      foot.x+=length*(.125*rake-.13*ease((v-.31)/.26)*ease((1-v)/.36));
      foot.lift=.61*(ease(v/.13)*ease((.42-v)/.16)+ease((v-.63)/.15)*ease((1-v)/.13));
    }
    turnOnFoot(g,u,span,cycle);
    p.bearing=g.heading;p.phase=a.phase;p.time=t;p.tempo=rhythm(id);
    if(g.heading!==heading){p.dx=Math.cos(g.heading);p.dz=Math.sin(g.heading)}
    p.flip=(p.dx<0?-1:1)!==restFace[id];
    p.poseY*=1-.16*dip;
    p.tilt=-restFace[id]*((probe?.95:.74)*dip+.07*g.lean);
    const tail=wag?tailBeat(time,a.phase)*(1-.8*g.lean)+.32*pulse(.06,.15):0;
    p.action={stage:g.load?'转身':rake>.1?'刨食':dip>.16?probe?'探食':starling?'探啄':wag?'啄虫':'啄食':
      g.beat>.001?wag?'快跑':'行走':g.cock?'侧头观察':wag?'摆尾':'警戒'};
    if(wag)p.action.tail=tail;
  }
  function groundForage(a,p,t){
    if(a.id===9||a.id===1)return onFoot(a,p,t,a.at.soil);
    const black=a.id===22,soil=a.at.soil,sign=a.face;
    const style=behavior(a.id).key;
    if(style==='seed')return seedHops(a,p,t,soil);
    if(style==='walk'||style==='game'||style==='soil'||style==='wag'&&a.id>=300&&a.id<=303)
      return walkGround(a,p,t,soil,style);
    const span=4.5+.5*Math.cos(a.phase);
    const time=Math.max(0,t-a.landed),cycle=Math.floor(time/span),u=Math.max(0,time-cycle*span);
    const roll=.5+.5*Math.sin(a.phase*13+cycle*17.1);
    const step=(start,d)=>ease((u-start)/d);
    const dip=start=>Math.abs(u-start)<.19?Math.cos((u-start)*Math.PI/.38)**2:0;
    const walk=black?2*step(.18,.43):0,one=step(.86,.23),two=step(1.19,.2),turn=step(3.14,.31);
    const lift=4*(one*(1-one)+two*(1-two)+turn*(1-turn));
    const distance=.068*walk+(.16+.05*Math.sin(a.phase)**2)*one+.11*two;
    const offset=cycle%2?(.27+(black?.136:0)+.05*Math.sin(a.phase)**2)-distance:distance;
    const forward=sign*(cycle%2?-1:1);
    const kind=signature(a.id).kind;
    const peck=dip(1.83)+(roll>.25?dip(2.34):0)+
      (kind==='leaf'&&roll<.63?dip(2.81):0);
    const heading=groundTrack(a,p,soil,sign*offset,forward,turn,false,(black?.406:.27)+.05*Math.sin(a.phase)**2);
    const ground=soil(p.x,p.z);
    p.y=ground+.013+.082*lift;
    if(black){
      const feet=[0,1].map(i=>{
        const phase=stride(walk,i),x=.068*(phase.at-walk)*(1-lift);
        return {x,y:soil(p.x+p.dx*x,p.z+p.dz*x)-ground+.026*phase.lift,lift:phase.lift};
      });
      p.gait={feet,soil,clearance:.013,rise:.082*lift,dip:peck,hop:lift,heading,
        stride:walk,stepSize:.068,steps:2,jump:(one+two+turn)%1,clock:time+a.phase};
    }else{
      p.tilt=-restFace[a.id]*.62*peck;
      p.poseY*=1-.12*peck;
    }
    p.action={stage:lift>.04?'跳跃':walk>0&&walk<2?'行走':peck>.16?'啄食':'警戒'};
    if(style==='wag')p.action.tail=streamTail(a.id,time,a.phase,lift);
    if(black)listen(a,p,u,1.83,cycle);
    else groundHop(a,p,t,soil,heading,.082*lift,peck,
      branchHop((u-.86)/.23)||branchHop((u-1.19)/.2)||branchHop((u-3.14)/.31));
  }
  function invite(ids){visitors=ids.filter(id=>guestLists[site].includes(id))}
  // Travel is measured in steps, independent of frame rate. At each
  // half-cycle one foot passes the other while the support stays in place.
  function stride(travel,leg){
    const n=Math.floor(travel),u=travel-n;
    if((n&1)!==leg)return {at:n+.5,lift:0};
    const f=Math.max(0,Math.min(1,(u-.055)/.89));
    return {at:n-.5+2*f*f*(3-2*f),lift:4*f*(1-f)};
  }
  const fishingBank=viewer=>!!feeding?.spots(0)?.some(p=>Math.hypot(viewer.x-p[0],viewer.z-p[2])<31);
  // Clues are available before the player downloads the destination.
  function islandHint(id){
    if(id===136||id===138)return '中庙与姥山岛码头 · 留意游船两侧和航道上方';
    const model=Wildlife.model(id);
    if(model===7||model===8)return '湖湾 · 水面';
    if([6,15,26,29].includes(model))return '航道 · 木桩';
    if(model<=2||[9,16,17,24,25].includes(model))return '码头 · 浅滩';
    return '塔下 · 林间';
  }
  const riverHint=id=>id===174||id===160?'分流岛与千米长堤上空 · 河谷上空':id===7||id===8?'丰源湖湖心、总干渠与芦苇浅湾':
    id===6?'听瀑滩小坝下游 · 乱石浅滩追鱼，进水闸下也有小白鹭':id===26?'丰源湖木桩、总干渠木桩与白鹭洲':id===0?'丰源湖栈桥与总干渠木桩，沿西岸留意俯冲捕鱼':
    id===273||id===4?'西岸栏杆与居民楼前，留意渠坡觅食的小鸟':id===1?'白鹭洲和听瀑滩之间的低草浅滩，也看渠坡与河边木桩':id===13?'沿两岸的陆地木桩寻找':'丰源湖浅滩、加宽河岸与白鹭洲';
  return {stroke,waterside,notice,lookBack,groundTrack,groundHop,branchHop,turnOnFoot,chaseFly,signature,seedLanding,seedHops,onFoot,listen,tailBeat,islandHint,riverHint,stride,grove,behavior,flightAllowed,rotatingPitta,chooseSeat,habit,fishingBank,hunting,sheltered,owlStop,nearby,visits,riverVisitor,islandVisitor,residents,model,flightModel,routePace,frequency,facing:id=>restFace[id],exchange,duck,periods,present,lineup,starters,reset,populate,step,invite,launch,sample,ids:()=>actors.map(a=>a.id),guestLists,
    alarm,pondPosition,takeoffPoint,wakeAt,checkShared,syncRoom,roomMember,mate,get paired(){return !!mandarin},get shared(){return !!room},get roomTime(){return room?.time}};
})();
