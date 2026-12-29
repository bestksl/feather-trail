// The park's main loop, signed trails and short access paths are one
// network. Off-road search is local to the access leg, never a shortcut
// between bends of the summit road.
const ParkRoute=(()=>{
  const {hypot,min,max,abs,ceil,floor,cos,sin,PI}=Math;
  // Map coordinates per physical metre. Keep geometry, saves and live-room
  // poses in their native coordinates, converting only at the motion/UI edge.
  const units=place=>place===4||place===5?Shushan.scale??1:1;
  const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const station=i=>[Shushan.stations[i].x,Shushan.stations[i].z];
  let obstacles=[],bins,network,warming;
  const networks=new Map();
  const cell=(x,z)=>floor(x/4)*1024+floor(z/4);
  function reset(list,prepare=false){
    obstacles=list||[];
    bins=network=warming=null;networks.clear();
    if(prepare&&obstacles.length)index();
  }
  // Insert whole footprints, with room for a bicycle and for the space
  // between two probes. The normal walk test needs just one bucket.
  function index(){
    bins=new Map();
    for(const o of obstacles){
      const r=o.r+.65;
      for(let i=floor((o.x-r)/4);i<=floor((o.x+r)/4);i++)
        for(let j=floor((o.z-r)/4);j<=floor((o.z+r)/4);j++){
          const key=i*1024+j;
          if(!bins.has(key))bins.set(key,[]);
          bins.get(key).push(o);
        }
    }
  }
  // Footprints are indexed across their full radius. Any trunk crossing a
  // segment must therefore be in at least one cell of its bounding box.
  function someInBox(x,z,u,v,test){
    if(!bins)index();
    const x0=floor(min(x,u)/4),x1=floor(max(x,u)/4);
    const z0=floor(min(z,v)/4),z1=floor(max(z,v)/4);
    if((x1-x0+1)*(z1-z0+1)>obstacles.length)return obstacles.some(test);
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const bucket=bins.get(i*1024+j);
      if(bucket?.some(test))return true;
    }
    return false;
  }
  function clear(x,z,r=.24,below=false){
    return Shushan.walkable(x,z,r)&&clearOfObstacles(x,z,r,below);
  }
  // Other parks supply their own ground test. Share the obstacle buckets
  // so a long route does not scan every tree and railing on every sample.
  function clearOfObstacles(x,z,r,below=false){
    if(!bins)index();
    if(r>.65){
      // Wide bicycle / AI probes can straddle multiple obstacle cells.
      for(let i=floor((x-r)/4);i<=floor((x+r)/4);i++)
        for(let j=floor((z-r)/4);j<=floor((z+r)/4);j++){
          const bucket=bins.get(i*1024+j);
          if(bucket)for(const o of bucket)if(!(below&&o.overhead)&&(o.x-x)**2+(o.z-z)**2<(o.r+r)**2)return false;
        }
      return true;
    }
    const list=bins.get(cell(x,z));
    if(list)for(const o of list)if(!(below&&o.overhead)&&(x-o.x)**2+(z-o.z)**2<(o.r+r)**2)return false;
    return true;
  }
  const yard=(x,z)=>Shushan.yard?Shushan.yard(x,z):typeof Kaifu!=='undefined'&&Kaifu.yard(x,z);
  function walkOnly(x,z){
    const t=Shushan.tower;
    return hypot(x-t.x,z-t.z)<t.stairOut+.5||Shushan.pierAt(x,z)||
      yard(x,z);
  }
  // Classify the ground along the actual direction of travel. A fixed
  // 40 cm baseline ignores board seams and keeps the limits independent
  // of frame rate, speed, reversing and the spacing of route points.
  const RIDE=0,FOOT=1,BLOCKED=2;
  // Rise / horizontal run. The steepest signed road is just under 43%.
  const bikeGrade=.43,walkGrade=.72,towerGrade=.81,crossGrade=.9;
  function passage(x,z,u,v,place=4,riding=false,below=false){
    if(place===3)return RIDE; // Flat lake path and 13 cm pier lips.
    const dx=u-x,dz=v-z,d=Math.sqrt(dx*dx+dz*dz);
    if(d<1e-8)return RIDE;
    const mountain=place===4||place===5;
    const street=mountain&&(below||riding&&Shushan.underpass?.((x+u)/2,(z+v)/2));
    const ground=street?Shushan.ground:mountain?Shushan.floor:Trail.floor;
    // Check cross-slope on natural hills. The mainland quay has a
    // vertical side next to the riding surface, not a slanted road.
    const hillside=mountain||(place===6&&z<144-Laoshan.gap);
    const n=ceil(d/.14),a=.2*dx/d,b=.2*dz/d;
    let mode=RIDE;
    for(let i=0;i<n;i++){
      const f=(i+.5)/n,cx=x+dx*f,cz=z+dz*f;
      // Sideways travel must not turn a sheer bank into a bike path.
      if(riding&&hillside&&((mountain&&walkOnly(cx,cz))||
          abs(ground(cx-b,cz+a,place)-ground(cx+b,cz-a,place))>.4*crossGrade))return FOOT;
      const rise=abs(ground(cx+a,cz+b,place)-ground(cx-a,cz-b,place));
      if(rise<=.4*bikeGrade)continue;
      if(riding)return FOOT;
      if(rise>.4*walkGrade){
        // At a rail the +/-20 cm probe can be on the ground 18 m below
        // the gallery, even when stepping away from the edge. Check the
        // substep on the smooth helix (79% along the inner rail). The
        // swept footprint still enforces all rail and mast clearances.
        const t=mountain&&Shushan.tower;
        if(!t||hypot(cx-t.x,cz-t.z)>t.stairOut+.24)return BLOCKED;
        const h=ground(x+dx*i/n,z+dz*i/n,place);
        if(abs(ground(x+dx*(i+1)/n,z+dz*(i+1)/n,place)-h)>towerGrade*d/n+1e-7)return BLOCKED;
      }
      mode=FOOT;
    }
    return mode;
  }
  function bikeLane(x,z,u,v,place=4){
    return passage(x,z,u,v,place,true)===RIDE&&
      (!(place===4||place===5)||(!walkOnly(x,z)&&!walkOnly(u,v)));
  }
  // Check the swept footprint, not just waypoint centres. The circular
  // tree and fence collisions are exact. Terrain and doorways use the
  // actual walk surface. Every link must pass the same slope check.
  function open(a,b,r=.24,below=false,surveyed=false){
    const [x,z]=a,dx=b[0]-x,dz=b[1]-z,d2=dx*dx+dz*dz;
    if(network.riding&&Shushan.underpass?.(x+dx/2,z+dz/2))below=true;
    if(!d2)return clear(x,z,r,below)&&(!network.riding||!walkOnly(x,z));
    // Off-road access can have many nearly parallel candidates behind
    // the same rail. Reject a blocked chord before sampling its slopes.
    if(!surveyed&&d2>16&&someInBox(x,z,b[0],b[1],o=>{
      if(below&&o.overhead)return false;
      const ox=o.x-x,oz=o.z-z,t=max(0,min(1,(ox*dx+oz*dz)/d2));
      return (ox-dx*t)**2+(oz-dz*t)**2<(o.r+r)**2;
    }))return false;
    if(!surveyed&&(network.riding?!bikeLane(x,z,b[0],b[1]):passage(x,z,b[0],b[1],4,false,below)===BLOCKED))return false;
    const temple=!surveyed&&(yard(x,z)||yard(...b));
    const d=Math.sqrt(d2),n=ceil(d/(temple?.035:.1));
    for(let i=0;i<=n;i++){
      const u=x+dx*i/n,v=z+dz*i/n;
      if(!surveyed&&!Shushan.walkable(u,v,r))return false;
      // Keep grid diagonals from shaving a wall corner at the gate.
      if(temple&&i&&i<n&&(!Shushan.walkable(u+dz*.025/d,v-dx*.025/d)||
          !Shushan.walkable(u-dz*.025/d,v+dx*.025/d)))return false;
      const list=bins.get(cell(u,v));
      if(list)for(const o of list){
        if(below&&o.overhead)continue;
        const ox=o.x-x,oz=o.z-z,t=max(0,min(1,(ox*dx+oz*dz)/d2));
        if((ox-dx*t)**2+(oz-dz*t)**2<(o.r+r)**2)return false;
      }
    }
    return true;
  }
  function lines(){
    const steps=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n)),l=Shushan.lake,t=Shushan.tower;
    const polar=(a,r=t.mid)=>[t.x+r*cos(t.start+a),t.z+r*sin(t.start+a)];
    const stair=[station(11),polar(-.09,t.stairOut+.5),...steps(58,f=>polar(t.turn*f)),
      ...steps(56,f=>polar(t.turn+.02+f*PI*2,3.65))];
    // Keep the shortcut stairs for walkers. The road reaches every landing.
    if(Shushan.big)return network.riding?Shushan.bikePaths:[...Shushan.network,stair];
    const result=[
      [...Shushan.route,Shushan.route[0]],...Shushan.mapTrails,
      steps(427,f=>[-48-f*427,Shushan.ridgePath(-48-f*427)]),
      // The dry, outer edge of the lake circuit meets both the south fork
      // and the north jetty without climbing the steep face of the bank.
      steps(160,f=>[l.x+l.rx*.99*cos(f*PI*2),l.z+l.rz*.99*sin(f*PI*2)]),
      [[-30,128],[l.x,l.z+l.rz*.99]],
      [station(4),[-25,-59],[-42,-89],station(9),[-52,-103]],
      [station(6),[-18,54],station(7),[-20,89.8]],
      [station(0),...steps(40,f=>[-20*f,Shushan.spur(-20*f)])],
      [station(0),[0,11],station(2),[11.75,-4],station(3)],
      [station(5),[-48,0],station(11)],
      // A walker on the gallery exits through its bridge, then follows
      // the stair turns. A direct chord could drop through the deck.
      stair
    ];
    if(typeof Kaifu!=='undefined'){
      // Ride along the outside of the west wall to the front gate.
      result.push([Kaifu.local(-32.5,0),Kaifu.local(-32.5,42),Kaifu.local(0,42)]);
      result.push([Kaifu.local(0,-30),Kaifu.local(0,0),Kaifu.local(28,0)]);
    }
    return result;
  }
  function* build(sliced=false,record=null){
    if(!bins)index();
    const riding=network.riding;
    let until=sliced?performance.now()+4:Infinity;
    const nodes=[],grid=new Map();
    const routes=lines(),street=routes.indexOf(Shushan.northRoad);
    // Only the invariant terrain tests for signed connectors are baked.
    // Recheck the actual obstacle bins for this outing, including all
    // season-specific trees. Off-network pins always do the full test.
    const grades=riding&&Shushan.v5&&!record&&typeof Dashu5Grades!=='undefined'&&Dashu5Grades;
    const surveyed=grades&&grades.layout===JSON.stringify(routes.map(line=>line.length));
    const closed=surveyed&&atob(grades.closed);
    let cursor=0;
    if(record)record.layout=JSON.stringify(routes.map(line=>line.length));
    function link(i,j,d){
      const a=nodes[i],b=nodes[j];
      const below=(a.id===street||b.id===street)&&Shushan.underpass(...a.p);
      if(below&&a.id!==b.id)return; // no turn from road to bridge above
      const edge=cursor++;
      if(surveyed&&(closed.charCodeAt(edge>>3)&1<<(edge&7)))return;
      if(!open(a.p,b.p,.24,below,surveyed)){
        if(record)record.closed.push(edge);
        return;
      }
      const weight=d*(a.walk||b.walk?3:1);
      a.edges.push([j,weight]);b.edges.push([i,weight]);
    }
    for(const [id,line] of routes.entries()){
      let previous;
      function add(p){
        const [x,z]=p,k=cell(x,z),i=nodes.length;
        nodes.push({p,id,edges:[],walk:walkOnly(x,z)});
        if(previous!==undefined)link(previous,i,distance(nodes[previous].p,p));
        previous=i;
        // Edges from different lines join at a crossing even if the
        // underlying polylines do not have exactly coincident samples.
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
          const neighbours=grid.get(k+a*1024+b);
          if(neighbours)for(const j of neighbours){
            if(nodes[j].id===id)continue;
            const q=nodes[j].p,d2=(x-q[0])**2+(z-q[1])**2;
            if(d2<1.45**2)link(i,j,Math.sqrt(d2));
          }
        }
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(i);
      }
      add(line[0]);
      for(let i=1;i<line.length;i++){
        const a=line[i-1],b=line[i],n=ceil(distance(a,b)/1.35);
        for(let j=1;j<=n;j++){
          add(j===n?b:[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
          if(sliced&&performance.now()>=until){yield;until=performance.now()+4}
        }
      }
    }
    const pending=[0],road=[];
    while(pending.length){
      const i=pending.pop(),node=nodes[i];
      if(node.main)continue;
      node.main=true;road.push(i);
      for(const [j] of node.edges)if(!nodes[j].main)pending.push(j);
    }
    if(record)record.edges=cursor;
    return {nodes,road,grid,stops:new Map(),riding};
  }
  // Build tool entry point. Never derive a shared survey from a live scene.
  function survey(){
    if(obstacles.length||!Shushan.v5)throw Error('Need the unloaded 5.0 terrain');
    const profile={closed:[]};
    network={riding:true};
    build(false,profile).next();
    network=null;return profile;
  }
  // Checking the entire mountain's grades in a single input event can
  // freeze the HUD. Resume the same construction across animation frames.
  // A scene change invalidates all partial topology in reset().
  function prepareRide(){
    if(networks.has(true))return true;
    const saved=network;
    network={riding:true};
    try{
      warming??=build(true);
      const next=warming.next();
      if(next.done){networks.set(true,next.value);warming=null}
      return next.done;
    }finally{network=saved}
  }
  function heap(){
    const a=[];
    return {
      push(item){
        let k=a.length;
        while(k){
          const parent=(k-1)>>1;
          if(a[parent].f<=item.f)break;
          a[k]=a[parent];k=parent;
        }
        a[k]=item;
      },
      pop(){
        const first=a[0],tail=a.pop();
        if(a.length){
          let k=0;
          while(2*k+1<a.length){
            let child=2*k+1;
            if(child+1<a.length&&a[child+1].f<a[child].f)child++;
            if(tail.f<=a[child].f)break;
            a[k]=a[child];k=child;
          }
          a[k]=tail;
        }
        return first;
      }
    };
  }
  // Snap to the closest accessible part of the road, rather than routing
  // through the forest straight to the destination. Refine locally around
  // obstacles and use a smaller grid only for narrow gaps.
  function* approach(start,candidates,step,r,limit,slice){
    if(!clear(...start,r))return;
    const queue=heap(),seen=new Map(),goal=candidates?.[0].p;
    const key=(i,j)=>i*16384+j;
    const origin={p:start,i:0,j:0,g:0,f:0};
    queue.push(origin);seen.set(0,0);
    for(let k=0;k<limit;k++){
      if(slice&&performance.now()>=slice.until){yield;slice.until=performance.now()+3}
      const cur=queue.pop();
      if(!cur)return;
      if(cur.g>seen.get(key(cur.i,cur.j)))continue;
      if(!goal||distance(cur.p,goal)<16){
        let targets=candidates;
        if(!targets){
          targets=[];
          const k=cell(...cur.p);
          for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
            const near=network.grid.get(k+i*1024+j);
            if(near)for(const index of near){
              const node=network.nodes[index];
              if(node.main)targets.push({index,p:node.p});
            }
          }
        }
        for(const end of targets){
          if(slice&&performance.now()>=slice.until){yield;slice.until=performance.now()+3}
          if(distance(cur.p,end.p)>step*2.5||!open(cur.p,end.p,r))continue;
          const path=[end.p];
          for(let a=cur;a;a=a.prev)path.push(a.p);
          return {index:end.index,path:path.reverse()};
        }
      }
      // On a long contour add shallow 3:1 and 2:1 diagonals so that
      // trees can be skirted without relaxing the grade limit.
      const span=!goal?3:step<.4?2:1;
      for(let di=-span;di<=span;di++)for(let dj=-span;dj<=span;dj++){
        if(abs(di)!==1&&abs(dj)!==1)continue;
        const i=cur.i+di,j=cur.j+dj,id=key(i,j),g=cur.g+step*Math.sqrt(di*di+dj*dj);
        if((seen.get(id)??Infinity)<=g+1e-6)continue;
        const p=[start[0]+i*step,start[1]+j*step];
        if(!open(cur.p,p,r))continue;
        seen.set(id,g);queue.push({i,j,g,p,prev:cur,f:goal?g+1.18*distance(p,goal):g});
      }
    }
  }
  function* entry(p,slice){
    if(network.riding&&walkOnly(...p))return;
    const {nodes,road,grid}=network;
    const here=grid.get(cell(...p));
    if(here)for(const index of here){
      if(nodes[index].main&&distance(nodes[index].p,p)<1e-7)return {index,path:[p]};
    }
    let nearest=Infinity;
    const candidates=[];
    for(const index of road){
      const q=nodes[index].p,d2=(q[0]-p[0])**2+(q[1]-p[1])**2;
      if(d2>(nearest+9)**2)continue;
      const d=Math.sqrt(d2);
      if(d<nearest)nearest=d;
      candidates.push({p:q,index,d});
    }
    candidates.sort((a,b)=>a.d-b.d);
    const nearby=candidates.slice(0,14);
    for(const r of [.37,.24]){
      if(!clear(...p,r))continue;
      for(const end of nearby){
        if(end.d>nearest+2)break;
        if(slice&&performance.now()>=slice.until){yield;slice.until=performance.now()+3}
        if(open(p,end.p,r))return {index:end.index,path:[p,end.p]};
      }
    }
    const step=nearest>40?2.5:nearest>15?1.2:.58;
    const connector=yield* approach(p,nearby,step,.35,170,slice);
    if(connector)return connector;
    // A retaining bank can cut off the nearest bend completely. Try the
    // closest trail in other directions rather than climbing the bank.
    const sectors=[];
    for(const index of road){
      const q=nodes[index].p,dx=q[0]-p[0],dz=q[1]-p[1],d2=dx*dx+dz*dz;
      if(d2>(nearest+40)**2||d2<=(nearest+2)**2)continue;
      const sector=floor((Math.atan2(dz,dx)+PI)*2);
      if(!sectors[sector]||d2<sectors[sector].d2)sectors[sector]={p:q,index,d2};
    }
    for(const end of sectors.filter(Boolean).sort((a,b)=>a.d2-b.d2)){
      if(slice&&performance.now()>=slice.until){yield;slice.until=performance.now()+3}
      if(open(p,end.p))return {index:end.index,path:[p,end.p]};
      const alternate=yield* approach(p,[end],max(step,1.2),.24,110,slice);
      if(alternate)return alternate;
    }
    // A hillside between two cuts can require following the contour to
    // a much more distant fork. Search outwards for any accessible road.
    if(abs(p[1])<115&&p[0]< -8&&p[0]> -190){
      const contour=yield* approach(p,null,1.6,.24,3600,slice);
      if(contour)return contour;
    }
    return (yield* approach(p,nearby,min(1,step),.24,1200,slice))||
      (yield* approach(p,nearby,.32,.24,1500,slice));
  }
  // A* on the road graph. Distances along the drawn curves, with a
  // penalty for walking-only links, keep through traffic out of temples.
  function plan(x,z,index){
    if(!Number.isInteger(index)||!Shushan.stations[index])return null;
    return planTo(x,z,station(index),index);
  }
  // Start on the connected road network. Refine the final parking
  // position towards a pin until the next movement would be illegal.
  function parking(goal){
    const {nodes,road}=network;
    let best=Infinity,point;
    for(const index of road){
      const p=nodes[index].p,d=distance(p,goal);
      if(d>=best||walkOnly(...p))continue;
      best=d;point={index,path:[p]};
    }
    if(!point)return;
    const tail=refine(...point.path[0],...goal,(x,z,u,v)=>open([x,z],[u,v]));
    point.path=tail.reverse().concat(point.path);
    return point;
  }
  // Advance from a connected point in decreasing increments. A side
  // step is useful along a fence, but must always reduce the distance.
  function refine(x,z,u,v,canMove){
    const path=[];
    let best=hypot(u-x,v-z);
    for(let step=.8;step>.04;step*=.5){
      for(let i=0;i<128&&best>.01;i++){
        const angle=Math.atan2(v-z,u-x),d=min(step,best);
        let moved=false;
        for(const k of [0,1,-1,2,-2,3,-3]){
          const a=angle+PI*k/8,q=x+d*cos(a),r=z+d*sin(a),gap=hypot(u-q,v-r);
          if(gap>=best||!canMove(x,z,q,r))continue;
          path.push([q,r]);
          x=q;z=r;best=gap;moved=true;break;
        }
        if(!moved)break;
      }
    }
    return path;
  }
  function rideTo(x,z,goal,index){return planTo(x,z,goal,index,true)}
  function planTo(x,z,goal,index,riding=false){
    return solve(x,z,goal,index,riding,null).next().value;
  }
  // A pin separated from the road by water can require several local
  // searches. Yield between expansions, keeping input and rendering live.
  // Other park queries (including walking) may run in between slices.
  function* rideSearch(x,z,goal,index){
    while(!prepareRide())yield;
    const net=networks.get(true);
    const task=solve(x,z,goal,index,true,{until:performance.now()+3});
    while(networks.get(true)===net){
      const saved=network;
      try{
        network=net;
        const pending=task.next();
        if(pending.done)return pending.value;
      }finally{network=saved}
      yield;
    }
    return null;
  }
  function* solve(x,z,goal,index,riding,slice){
    if(![x,z,...goal].every(Number.isFinite)||Shushan.westBound()===-64||!clear(x,z,.24,riding&&Shushan.underpass?.(x,z)))return null;
    if(riding&&walkOnly(x,z))return null;
    const start=[x,z];
    if(distance(start,goal)<1e-7)return [start];
    if(!riding&&!clear(...goal))return null;
    network=networks.get(riding)||{riding};
    if(distance(start,goal)<2&&open(start,goal))return [start,goal];
    if(!network.nodes){
      if(riding&&warming){while(!prepareRide()){}network=networks.get(true)}
      else{network=build().next().value;networks.set(riding,network)}
    }
    const {nodes,stops}=network;
    // Only exact station connections are reversible. Projected parking
    // is a destination, never an origin on the other side of a barrier.
    function* cached(p,id){
      const stop=Shushan.stations[id];
      if(!stop||stop.x!==p[0]||stop.z!==p[1])return yield* entry(p,slice);
      if(!stops.has(id))stops.set(id,yield* entry(p,slice));
      return stops.get(id);
    }
    const origin=Shushan.stations.findIndex(s=>s.x===x&&s.z===z);
    const from=yield* cached(start,origin);
    if(!from)return null;
    const to=(yield* cached(goal,index))||(riding&&parking(goal));
    if(!to)return null;
    const queue=heap(),cost=new Float64Array(nodes.length).fill(Infinity),prev=new Int32Array(nodes.length).fill(-1);
    queue.push({i:from.index,g:0,f:0});cost[from.index]=0;
    for(let cur=queue.pop();cur;cur=queue.pop()){
      if(slice&&performance.now()>=slice.until){yield;slice.until=performance.now()+3}
      const {i,g}=cur;
      if(g>cost[i])continue;
      if(i===to.index){
        const middle=[];
        for(let j=i;j!==from.index;j=prev[j])middle.push(nodes[j].p);
        const full=from.path.concat(middle.reverse(),to.path.slice(0,-1).reverse());
        const path=full.filter((p,k)=>!k||distance(p,full[k-1])>1e-6);
        path[path.length-1]=to.path[0];
        return path.map(p=>p.slice());
      }
      for(const [j,w] of nodes[i].edges){
        const next=g+w;
        if(next>=cost[j])continue;
        cost[j]=next;prev[j]=i;
        queue.push({i:j,g:next,f:next+distance(nodes[j].p,nodes[to.index].p)});
      }
    }
    return null;
  }
  return {units,reset,clear,clearOfObstacles,someInBox,walkOnly,passage,bikeLane,prepareRide,survey,rideTo,rideSearch,refine,RIDE,FOOT,BLOCKED,plan,planTo,heap};
})();
