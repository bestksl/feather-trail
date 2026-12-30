// Ground coordinates are local survey units. Steering radii, speed envelopes
// and the odometer use metres. Heading zero faces -Z, positive turns right.
const RoadGuide=(()=>{
  const {abs,atan2,ceil,cos,hypot,max,min,PI,sin,sqrt,tan}=Math;
  const gap=(a,b)=>hypot(b[0]-a[0],b[1]-a[1]);
  const yaw=(a,b)=>atan2(b[0]-a[0],a[1]-b[1]);
  const shift=(a,t,d)=>[a[0]+sin(t)*d,a[1]-cos(t)*d];
  const angle=a=>atan2(sin(a),cos(a));

  // Eight-neighbour searches produce repeated 45° doglegs. Only replace an
  // interval if the chord stays within the lane and the full shortcut is open.
  function* simplify(raw,car,sliced=car){
    let until=performance.now()+3;
    const src=[];
    for(const p of raw){
      const n=src.length;
      if(n&&gap(src[n-1],p)<.001)continue;
      if(n>1&&abs(angle(yaw(src[n-1],p)-yaw(src[n-2],src[n-1])))<.00001)src.pop();
      src.push(p);
    }
    // Two datasets may meet at the tip of a spur and immediately double
    // back, e.g. the northern lake approach. Join the overlapping legs at
    // their first common cross-section when the short connector is legal.
    for(let i=1;i+1<src.length;i++){
      const a=src[i-1],b=src[i],c=src[i+1],t=yaw(b,a),u=yaw(b,c);
      const trim=min(gap(a,b),gap(b,c),32);
      if(trim<1||abs(angle(t-u))>.46)continue;
      const p=shift(b,t,trim),q=shift(b,u,trim);
      if(gap(p,q)>5||!lane(p,q,car))continue;
      const via=[];
      if(gap(a,p)>.05)via.push(p);
      if(gap(c,q)>.05&&gap(q,via[0]||a)>.05)via.push(q);
      src.splice(i,1,...via);
    }
    if(src.length<3)return src;
    const out=[src[0]];
    for(let i=0;i<src.length-1;){
      if(sliced&&performance.now()>until){yield;until=performance.now()+3}
      let k=i+1;
      if(gap(src[i],src[k])<10){
        while(k+1<src.length&&k<i+24&&gap(src[i],src[k+1])<23)k++;
        for(;k>i+1;k--){
          const a=src[i],b=src[k],d=gap(a,b);
          if(d<.05)continue;
          const dx=(b[0]-a[0])/d,dz=(b[1]-a[1])/d;
          let ok=true;
          for(let j=i+1;j<k;j++){
            const x=src[j][0]-a[0],z=src[j][1]-a[1],t=x*dx+z*dz;
            if(t<-.02||t>d+.02||abs(x*dz-z*dx)>(car?1.85:1.14)){ok=false;break}
          }
          if(ok&&lane(a,b,car))break;
        }
      }
      out.push(src[k]);i=k;
    }
    return out;
  }
  function lane(a,b,car=false){
    const d=gap(a,b),n=ceil(d/(car?.55:.065)),t=yaw(a,b);
    if(!car&&!ParkRoute.bikeLane(a[0],a[1],b[0],b[1],cam.place))return false;
    for(let j=1;j<=n;j++){
      const f=j/n,x=a[0]+(b[0]-a[0])*f,z=a[1]+(b[1]-a[1])*f;
      if(car?!RallyField.clear(x,z,t):!World.clear(x,z,.3)||cam.place===7&&!Heng.rideLane(x,z))return false;
    }
    return true;
  }
  // Circular fillets tangent to both incoming and outgoing segments. Try
  // smaller radii near obstacles. A tight car bend gets replanned below.
  function curve(a,b,c,car){
    const t=yaw(a,b),u=yaw(b,c),turn=angle(u-t),k=tan(abs(turn)/2);
    if(abs(turn)<(car?.004:.09)||abs(turn)>2.98)return null;
    const reach=min(gap(a,b),gap(b,c))*.48;
    for(let trim=min(reach,k*(car?28:3.6));trim>.08;trim*=.55){
      const r=trim/k,steps=ceil(abs(turn)*r/(car?.58:.38));
      const first=shift(b,t,-trim),part=[first],side=Math.sign(turn);
      for(let j=1;j<steps;j++){
        const h=t+turn*j/steps;
        part.push([first[0]+side*r*(cos(t)-cos(h)),first[1]+side*r*(sin(t)-sin(h))]);
      }
      part.push(shift(b,u,trim));
      if((car||World.clear(...first,.3)&& (cam.place!==7||Heng.rideLane(...first)))&&
        part.every((p,j)=>!j||lane(part[j-1],p,car)))return part;
    }
    return null;
  }
  function* round(src,car){
    const out=[src[0]];
    let until=performance.now()+3;
    for(let j=1;j+1<src.length;j++){
      if(car&&performance.now()>until){yield;until=performance.now()+3}
      const part=curve(src[j-1],src[j],src[j+1],car);
      if(part)out.push(...part);
      else out.push(src[j]);
    }
    if(src.length>1)out.push(src.at(-1));
    return out;
  }
  function* bikePath(raw,sliced=true){
    const src=yield* simplify(raw,false,sliced);
    // Long survey roads are already curved. Preserve their calibrated
    // distance. The heading filter also works on unmodified routes.
    return cam.place===4||cam.place===5||cam.place===8?src:round(src,false).next().value;
  }
  function bike(raw){return bikePath(raw,false).next().value}
  // Sample the tangent at a distance on either side of the rider. Do not
  // change heading abruptly when crossing the next grid vertex.
  function heading(trip,speed){
    const {path,remaining,index,distance}=trip;
    function at(s){
      let i=index;
      while(i>1&&remaining[i-1]<s)i--;
      while(i+1<path.length&&remaining[i]>s)i++;
      const a=path[i-1],b=path[i],span=remaining[i-1]-remaining[i];
      const f=span>0?max(0,min(1,(remaining[i-1]-s)/span)):1;
      return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
    }
    const span=max(2.4,min(5.8,speed*.5));
    const front=at(distance-span),back=at(distance+span*.68);
    if(gap(front,back)<.5)return yaw(path[index-1],path[index]);
    return yaw(back,front);
  }

  // Build a forward reference. We later retain only sections that are
  // drivable by a real car, including the chassis at interpolated headings.
  function reference(src){
    const path=[[...src[0]]];
    for(let i=1;i<src.length;i++){
      const a=src[i-1],b=src[i],n=ceil(gap(a,b)/1.15);
      for(let j=1;j<=n;j++)path.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
    }
    for(let i=0;i<path.length;i++){
      const a=path[i-1],p=path[i],b=path[i+1];
      const t=a?yaw(a,p):yaw(p,b);
      p[2]=b?t+angle(yaw(p,b)-t)*.5:t;p[3]=1;
    }
    return path;
  }
  const radius=3.55;
  // On narrow decks the wheel test is not monotone in track width. An
  // offset tyre can miss a thin railing the actual tyre would hit.
  const clear=(x,z,t)=>RallyField.clear(x,z,t,.03)&&
    (cam.place===4||cam.place===5||cam.place===8||RallyField.clear(x,z,t));
  const room=p=>clear(p[0],p[1],p[2]);
  function safe(a,b){
    const d=gap(a,b),da=angle(b[2]-a[2]);
    if(abs(da)*radius>d+1e-5||abs(angle(yaw(a,b)-a[2]-(b[3]<0?PI:0)))>.55*d/radius+.012)return false;
    const n=max(1,ceil(d/.18));
    for(let i=n;i>0;i--){
      const f=i/n;
      if(!clear(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+da*f))return false;
    }
    return true;
  }
  // Cubic connection with fixed start and end tangents. Sample the
  // derivative as well as the position so the car keeps its heading even
  // on a reverse manoeuvre. Discard loops and turns below the steering limit.
  function join(a,b,dir=1){
    const len=gap(a,b);
    if(len<.01)return abs(angle(b[2]-a[2]))<.0001?[]:null;
    const aim=yaw(a,b)+(dir<0?PI:0);
    if(abs(angle(a[2]-aim))>1.72||abs(angle(b[2]-aim))>1.72)return null;
    const arm=dir*len*(.34+.12*min(1,abs(angle(b[2]-a[2]))));
    const c=shift(a,a[2],arm),d=shift(b,b[2],-arm),n=ceil(len/.42);
    const out=[];
    for(let i=1;i<=n;i++){
      const t=i/n,f=1-t;
      const axis=j=>f*f*f*a[j]+3*f*f*t*c[j]+3*f*t*t*d[j]+t*t*t*b[j];
      const delta=j=>dir*(f*f*(c[j]-a[j])+2*f*t*(d[j]-c[j])+t*t*(b[j]-d[j]));
      const p=[axis(0),axis(1),atan2(delta(0),-delta(1)),dir];
      if(!safe(out.at(-1)||a,p))return null;
      out.push(p);
    }
    return out;
  }
  function arcPoint(p,turn,dir,f,step){
    const h=turn*f,half=h*.5;
    const d=half?dir*step*f*sin(half)/half:dir*step*f;
    return [p[0]+d*sin(p[2]+half),p[1]-d*cos(p[2]+half),angle(p[2]+h),dir];
  }
  // Local hybrid A* around a blocked link, acute corner or a car pointing
  // away from the route. Nodes include heading and gear. Each edge is a
  // swept, steerable arc, never a free rotation or a jump to another lane.
  function* bypass(a,b,budget,fine){
    const step=fine?.82:1.68,grid=fine?4.2:1.6,heads=fine?12:5;
    const direct=join(a,b);
    if(direct)return direct;
    const todo=ParkRoute.heap(),best=new Map();
    // A near U-turn costs at least the signed change of heading times
    // the turning radius. A distance-only search backs straight down a
    // narrow road and runs out of room to turn at the destination.
    const cost=p=>{
      const d=gap(p,b),arc=radius*abs(angle(b[2]-p[2]));
      return max(d,arc)+.72*min(d,arc);
    };
    todo.push({p:a,g:0,f:0});
    const span=gap(a,b);
    let until=performance.now()+3;
    for(let node=todo.pop(),loops=0;node&&loops<(fine?1350:820)&&budget.left>0;node=todo.pop()){
      if(performance.now()>=until){yield;until=performance.now()+3}
      const {p}=node;
      if(node.prev){
        if(best.get(node.key)<=node.g)continue;
        // Only the most promising arcs get expanded. Validate their swept
        // interiors before closing a cell or trying to join the next road.
        // A failed arc leaves the same cell available via another approach.
        const arc=[];
        for(let i=1;i<10;i++){
          const v=arcPoint(node.prev.p,node.turn,p[3],i/10,step);
          if(!room(v))break;
          if(!(i%2))arc.push(v);
          if(i===9)arc.push(p);
        }
        if(arc.length!==5)continue;
        node.arc=arc;
        best.set(node.key,node.g);
      }
      loops++;budget.left--;
      const end=join(p,b)||gap(p,b)<9&&join(p,b,-1);
      if(end){
        const parts=[end];
        for(let it=node;it.prev;it=it.prev)parts.push(it.arc);
        return parts.reverse().flat();
      }
      for(const dir of [1,-1])for(const steer of [0,-1,1,-.5,.5]){
        const da=dir*steer*step/(radius+.12);
        const q=arcPoint(p,da,dir,1,step);
        if(gap(q,b)>span+10||gap(q,a)>span+12)continue;
        const key=[Math.round(q[0]*grid),Math.round(q[1]*grid),Math.round(q[2]*heads),dir].join(',');
        const g=node.g+step*(dir>0?1:1.55)+abs(steer)*.24+(p[3]!==dir?3:0);
        if(best.get(key)<=g||!room(q))continue;
        todo.push({p:q,key,g,f:g+1.5*cost(q),prev:node,turn:da});
      }
    }
    return null;
  }
  // A foot/bike grid may hug either handrail. Use the surveyed bridge
  // axis for the car, with straight lead-ins, then check every wheel.
  function decks(raw){
    const site=cam.place;
    if(site!==2&&site!==7)return raw;
    const spans=site===2?Trail.bridgesAt(2).map(z=>[Trail.shore(z),Trail.far(z,2),z]):
      [[49,70.5,50],[48.5,70.8,72],[48.5,70.8,104],[-27.5,3.5,81.2],[44.8,64,33.5]];
    return raw.map(([x,z],i)=>{
      if(!i||i===raw.length-1)return raw[i];
      const span=spans.find(([lo,hi,h])=>x>=lo-1.5&&x<=hi+1.5&&abs(z-h)<1.14);
      return span?[x,span[2]]:raw[i];
    });
  }
  // A tight S made of two valid arcs can still demand instant steering
  // reversal. Replace it with a longer tangent-matched curve when the full
  // swept body fits. Keep the original path on narrow bridges and at stops.
  function* easeTurns(path){
    const out=[path[0]];
    let until=performance.now()+3;
    for(let i=1;i<path.length;i++){
      if(performance.now()>until){yield;until=performance.now()+3}
      const a=out.at(-1),b=path[i],c=path[i+1];
      if(!c||c[3]!==b[3]||gap(a,b)<.001||gap(b,c)<.001){out.push(b);continue}
      const left=angle(b[2]-a[2])/gap(a,b),right=angle(c[2]-b[2])/gap(b,c);
      if(abs(left-right)<.13){out.push(b);continue}
      let lo=out.length-1,hi=i+1;
      while(lo>0&&out[lo][3]===b[3]&&gap(b,out[lo-1])<3.4&&lo>out.length-12)lo--;
      while(hi+1<path.length&&path[hi+1][3]===b[3]&&gap(b,path[hi+1])<3.4&&hi<i+12)hi++;
      const end=path[hi],len=gap(out[lo],end);
      if(len<2.2||len>7){out.push(b);continue}
      const curve=join(out[lo],end,b[3]);
      if(!curve||!curve.some(p=>gap(b,p)<.54)){out.push(b);continue}
      out.length=lo+1;out.push(...curve);i=hi;
    }
    return out;
  }
  // The bike planner allows a final shortcut across open ground. When that
  // occurs, find a road connection through nearby surveyed segments instead.
  // Sample lazily so a 4 km route does not scan every forest path at boot.
  function* mountainLanes(raw){
    const goal=raw.at(-1),origin=raw[0];
    const todo=ParkRoute.heap(),cost=new Map();
    let until=performance.now()+3;
    const start={p:origin,g:0,f:gap(origin,goal)};
    let near=start,closest=start.f;
    todo.push(start);
    for(let node=todo.pop();node&&cost.size<52000;node=todo.pop()){
      if(performance.now()>=until){yield;until=performance.now()+3}
      if(node.g>cost.get(node.key))continue;
      const [x,z]=node.p,dist=gap(node.p,goal);
      if(dist<closest){near=node;closest=dist}
      if(dist<1.45)break;
      const list=Shushan.driveEdges(x,z);
      if(!list)continue;
      for(const e of list){
        if(e.stairs||e.road.raised)continue;
        const t=min(1,max(0,((x-e.x)*e.a+(z-e.z)*e.b)/e.d));
        const offset=(x-e.x-t*e.a)**2+(z-e.z-t*e.b)**2;
        if(offset>(node===start?max(2,e.width/2):1.43)**2)continue;
        const n=ceil(sqrt(e.d)/1.32),at=Math.round(n*t);
        for(let k=max(0,at-1);k<=min(n,at+1);k++){
          const u=e.x+e.a*k/n,v=e.z+e.b*k/n,d=hypot(u-x,v-z);
          if(d<.01)continue;
          const key=Math.round(u*100)*1048576+Math.round(v*100);
          const g=node.g+d*(e.width>=3.3?1:1.65);
          if(cost.get(key)<=g||!World.clear(u,v,.9))continue;
          cost.set(key,g);
          todo.push({p:[u,v],key,prev:node,g,f:g+hypot(u-goal[0],v-goal[1])});
        }
      }
    }
    const route=[];
    if(closest<=1.45&&closest>.01)route.push(goal);
    for(let p=near;p;p=p.prev)route.push(p.p);
    return route.reverse();
  }
  function* rally(raw){
    const start=[cam.x,cam.z,cam.yaw,1],result=[start];
    if(!RallyField.clear(start[0],start[1],start[2]))return result;
    if((cam.place===4||cam.place===5)&&Shushan.driveEdges&&raw.some(p=>!RallyField.road(p[0],p[1])))
      raw=yield* mountainLanes(raw);
    const src=yield* simplify(decks(raw),true);
    if(src.length<2)return result;
    const ref=reference(yield* round(src,true)),last=ref.length-1;
    // Back the start of a repair up a few metres to give the vehicle enough
    // room to turn before the obstacle. Avoid a global car grid on long trips.
    ref[0]=start;
    const bad=new Uint8Array(ref.length);
    yield;
    let until=performance.now()+3;
    for(let i=1;i<=last;i++){
      if(!safe(ref[i-1],ref[i]))bad[i]=1;
      if(performance.now()>until){yield;until=performance.now()+3}
    }
    // The smallest polder and maple paths need finer steering samples.
    // Keep the long-road search coarse on wider routes.
    const narrow=cam.place===2||cam.place===3;
    const attempts=narrow?[[5,6],[9,10],[22,18],[3,4],[34,28]]:[[9,10],[22,18],[3,4],[34,28]];
    const budget={left:6400};
    for(let i=1;i<=last;){
      if(!bad[i]){result.push(ref[i++]);continue}
      let j=i;
      while(j<last&&(bad[j+1]||bad[j+2]||bad[j+3]))j++;
      let patch;
      for(const [extra,margin] of attempts){
        const back=min(margin,result.length-1);
        const a=result[result.length-1-back];
        let k=min(last,j+extra);
        while(k<last&&(bad[k+1]||!room(ref[k])))k++;
        if(!room(ref[k]))continue;
        patch=yield* bypass(a,ref[k],budget,narrow&&(extra===3||extra===9));
        if(patch){
          result.length-=back;
          for(const p of patch)result.push(p);
          i=k+1;break;
        }
        if(!budget.left)break;
      }
      if(!patch)break;
    }
    return yield* easeTurns(result);
  }
  // Speed limits along the entire route. Lateral acceleration and steering
  // rate both constrain curves. Propagate braking backwards through straights
  // so the vehicle never has to rotate at straight-line speed.
  function limits(path,remaining,car,care){
    const n=path.length,cap=new Float32Array(n);
    cap.fill(car?46:13.5);
    if(car&&care)care(path,remaining,cap);
    for(let i=1;i<n;i++){
      const a=path[i-1],b=path[i],d=remaining[i-1]-remaining[i];
      if(car){
        const bend=angle(b[2]-a[2])/max(.001,d),k=abs(bend);
        const v=min(b[3]<0?4:46,sqrt(7.4/max(k,.001)),1.32/max(k,.001));
        cap[i-1]=min(cap[i-1],v);cap[i]=min(cap[i],v);
        if(i>1&&a[3]!==b[3])cap[i-1]=0;
        else if(i>1){
          const span=remaining[i-2]-remaining[i-1];
          const last=angle(a[2]-path[i-2][2])/max(.001,span);
          // Brake ahead of a hairpin where there isn't enough lateral
          // room for a wider arc. Bound the change in yaw rate per metre.
          const dk=abs(bend-last);
          if(dk>.025)cap[i-1]=min(cap[i-1],sqrt(5.6*(span+d)*.5/dk));
        }
      }else if(i+1<n){
        const delta=abs(angle(yaw(b,path[i+1])-yaw(a,b)));
        const span=min(d,remaining[i]-remaining[i+1]);
        cap[i]=min(cap[i],max(3.8,sqrt(7.5*min(3.6,span)/max(delta,.001))));
      }
    }
    cap[n-1]=0;
    const brake=car?8.8:12;
    for(let i=n-2;i>=0;i--)cap[i]=min(cap[i],sqrt(cap[i+1]**2+2*brake*(remaining[i]-remaining[i+1])));
    return cap;
  }
  return {bike,bikePath,rally,heading,limits};
})();
