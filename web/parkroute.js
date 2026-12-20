// The park's main loop, signed trails and short access paths are one
// network. Off-road search is local to the access leg, never a shortcut
// between bends of the summit road.
const ParkRoute=(()=>{
  const S=Shushan,{hypot,min,max,abs,ceil,floor,cos,sin,PI}=Math;
  const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const station=i=>[S.stations[i].x,S.stations[i].z];
  let obstacles=[],bins,network;
  const cell=(x,z)=>floor(x/4)*1024+floor(z/4);
  function reset(list){
    obstacles=list||[];
    bins=network=null;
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
  function clear(x,z,r=.24){
    if(!S.walkable(x,z))return false;
    if(!bins)index();
    const list=r>.65?obstacles:bins.get(cell(x,z));
    if(list)for(const o of list)if((x-o.x)**2+(z-o.z)**2<(o.r+r)**2)return false;
    return true;
  }
  function walkOnly(x,z){
    const t=S.tower;
    return hypot(x-t.x,z-t.z)<t.stairOut+.5||S.pierAt(x,z)||
      (typeof Kaifu!=='undefined'&&Kaifu.yard(x,z));
  }
  // Check the swept footprint, not just waypoint centres. The circular
  // tree and fence collisions are exact. Terrain and doorways use the
  // actual walk surface. Unmarked links must also pass a grade check.
  function open(a,b,r=.24,grade=0){
    const [x,z]=a,dx=b[0]-x,dz=b[1]-z,d2=dx*dx+dz*dz;
    if(!d2)return clear(x,z,r);
    const temple=typeof Kaifu!=='undefined'&&(Kaifu.yard(x,z)||Kaifu.yard(...b));
    const d=Math.sqrt(d2),n=ceil(d/(temple?.035:grade?.1:.25));
    let y=grade?S.floor(x,z):0;
    for(let i=0;i<=n;i++){
      const u=x+dx*i/n,v=z+dz*i/n;
      if(!S.walkable(u,v))return false;
      // Keep grid diagonals from shaving a wall corner at the gate.
      if(temple&&i&&i<n&&(!S.walkable(u+dz*.025/d,v-dx*.025/d)||
          !S.walkable(u-dz*.025/d,v+dx*.025/d)))return false;
      const list=bins.get(cell(u,v));
      if(list)for(const o of list){
        const ox=o.x-x,oz=o.z-z,t=max(0,min(1,(ox*dx+oz*dz)/d2));
        if((ox-dx*t)**2+(oz-dz*t)**2<(o.r+r)**2)return false;
      }
      if(grade&&i){
        const h=S.floor(u,v);
        if(abs(h-y)>.04+grade*d/n)return false;
        y=h;
      }
    }
    return true;
  }
  function lines(){
    const steps=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n)),l=S.lake,t=S.tower;
    const polar=(a,r=t.mid)=>[t.x+r*cos(t.start+a),t.z+r*sin(t.start+a)];
    const result=[
      [...S.route,S.route[0]],...S.mapTrails,
      steps(427,f=>[-48-f*427,S.ridgePath(-48-f*427)]),
      // The dry, outer edge of the lake circuit meets both the south fork
      // and the north jetty without climbing the steep face of the bank.
      steps(160,f=>[l.x+l.rx*.99*cos(f*PI*2),l.z+l.rz*.99*sin(f*PI*2)]),
      [[-30,128],[l.x,l.z+l.rz*.99]],
      [station(4),[-25,-59],[-42,-89],station(9),[-52,-103]],
      [station(6),[-18,54],station(7),[-20,89.8]],
      [station(0),...steps(40,f=>[-20*f,S.spur(-20*f)])],
      [station(0),[0,11],station(2),[11.75,-4],station(3)],
      [station(5),[-48,0],station(11)],
      // A walker on the gallery exits through its bridge, then follows
      // the stair turns. A direct chord could drop through the deck.
      [station(11),polar(-.09,t.stairOut+.5),...steps(58,f=>polar(t.turn*f)),
        ...steps(56,f=>polar(t.turn+.02+f*PI*2,3.65))]
    ];
    if(typeof Kaifu!=='undefined'){
      // Ride along the outside of the west wall to the front gate.
      result.push([Kaifu.local(-32.5,0),Kaifu.local(-32.5,42),Kaifu.local(0,42)]);
      result.push([Kaifu.local(0,-30),Kaifu.local(0,0),Kaifu.local(28,0)]);
    }
    return result;
  }
  function build(){
    if(!bins)index();
    const nodes=[],grid=new Map();
    function link(i,j,d,cross){
      const a=nodes[i],b=nodes[j];
      if(!open(a.p,b.p,.24,cross?.65:0))return;
      const weight=d*(a.walk||b.walk?3:1);
      a.edges.push([j,weight]);b.edges.push([i,weight]);
    }
    lines().forEach((line,id)=>{
      let previous;
      function add(p){
        const [x,z]=p,k=cell(x,z),i=nodes.length;
        nodes.push({p,id,edges:[],walk:walkOnly(x,z)});
        if(previous!==undefined)link(previous,i,distance(nodes[previous].p,p),false);
        previous=i;
        // Edges from different lines join at a crossing even if the
        // underlying polylines do not have exactly coincident samples.
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
          const neighbours=grid.get(k+a*1024+b);
          if(neighbours)for(const j of neighbours){
            if(nodes[j].id===id)continue;
            const q=nodes[j].p,d2=(x-q[0])**2+(z-q[1])**2;
            if(d2<1.45**2)link(i,j,Math.sqrt(d2),true);
          }
        }
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(i);
      }
      add(line[0]);
      for(let i=1;i<line.length;i++){
        const a=line[i-1],b=line[i],n=ceil(distance(a,b)/1.35);
        for(let j=1;j<=n;j++)add(j===n?b:[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
      }
    });
    const pending=[0],road=[];
    while(pending.length){
      const i=pending.pop(),node=nodes[i];
      if(node.main)continue;
      node.main=true;road.push(i);
      for(const [j] of node.edges)if(!nodes[j].main)pending.push(j);
    }
    return {nodes,road,grid,stops:new Map()};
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
  function approach(start,candidates,step,r,grade,limit){
    if(!clear(...start,r))return;
    const queue=heap(),seen=new Map(),goal=candidates?.[0].p;
    const key=(i,j)=>i*16384+j;
    const origin={p:start,i:0,j:0,g:0,f:0};
    queue.push(origin);seen.set(0,0);
    for(let k=0;k<limit;k++){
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
          if(distance(cur.p,end.p)>step*2.5||!open(cur.p,end.p,r,grade))continue;
          const path=[end.p];
          for(let a=cur;a;a=a.prev)path.push(a.p);
          return {index:end.index,path:path.reverse()};
        }
      }
      for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
        if(!di&&!dj)continue;
        const i=cur.i+di,j=cur.j+dj,id=key(i,j),g=cur.g+step*(di&&dj?Math.SQRT2:1);
        if((seen.get(id)??Infinity)<=g)continue;
        const p=[start[0]+i*step,start[1]+j*step];
        if(!open(cur.p,p,r,grade))continue;
        seen.set(id,g);queue.push({i,j,g,p,prev:cur,f:goal?g+1.18*distance(p,goal):g});
      }
    }
  }
  function entry(p){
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
        if(open(p,end.p,r,.69))return {index:end.index,path:[p,end.p]};
      }
    }
    const step=nearest>40?2.5:nearest>15?1.2:.58;
    const connector=approach(p,nearby,step,.35,.7,170);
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
      if(open(p,end.p,.24,.74))return {index:end.index,path:[p,end.p]};
      const alternate=approach(p,[end],max(step,1.2),.24,.76,110);
      if(alternate)return alternate;
    }
    // A hillside between two cuts can require following the contour to
    // a much more distant fork. Search outwards for any accessible road.
    if(abs(p[1])<115&&p[0]< -8&&p[0]> -190){
      const contour=approach(p,null,1.6,.24,1.3,1700);
      if(contour)return contour;
    }
    return approach(p,nearby,min(1,step),.24,1.25,1200)||
      approach(p,nearby,.32,.24,2.4,1500);
  }
  // A* on the road graph. Distances along the drawn curves, with a
  // penalty for walking-only links, keep through traffic out of temples.
  function plan(x,z,index){
    if(!Number.isInteger(index)||!S.stations[index])return null;
    return planTo(x,z,station(index),index);
  }
  function planTo(x,z,goal,index){
    if(![x,z,...goal].every(Number.isFinite)||S.westBound()===-64||!clear(x,z))return null;
    const start=[x,z];
    if(distance(start,goal)<1e-7)return [start];
    if(!clear(...goal))return null;
    if(distance(start,goal)<2&&open(start,goal,.24,.7))return [start,goal];
    if(!network)network=build();
    const {nodes,stops}=network;
    // Free pins are transient. Cache only the fixed park stops.
    if(index!=null&&!stops.has(index))stops.set(index,entry(goal));
    const origin=S.stations.findIndex(s=>s.x===x&&s.z===z);
    if(origin>=0&&!stops.has(origin))stops.set(origin,entry(start));
    const from=origin<0?entry(start):stops.get(origin),to=index==null?entry(goal):stops.get(index);
    if(!from||!to)return null;
    const queue=heap(),cost=new Float64Array(nodes.length).fill(Infinity),prev=new Int32Array(nodes.length).fill(-1);
    queue.push({i:from.index,g:0,f:0});cost[from.index]=0;
    for(let cur=queue.pop();cur;cur=queue.pop()){
      const {i,g}=cur;
      if(g>cost[i])continue;
      if(i===to.index){
        const middle=[];
        for(let j=i;j!==from.index;j=prev[j])middle.push(nodes[j].p);
        const full=from.path.concat(middle.reverse(),to.path.slice(0,-1).reverse());
        const path=full.filter((p,k)=>!k||distance(p,full[k-1])>1e-6);
        path[path.length-1]=goal;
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
  return {reset,clear,walkOnly,plan,planTo,heap};
})();
