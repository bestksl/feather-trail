// Shared by the lowland paths, island and mountain. The split build
// loads this portion with World, before any optional scenery.
const FieldFlock=(()=>{
  const {abs,min,max,sin,cos,hypot}=Math;
  const blend=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
  const hopLength=.56,hopSway=.092;
  // Pick one encounter per entrance and outing. Each bird owns a strip of
  // pavement and its own set of take-off points, even while it is in flight.
  function entranceFlock(stop,station,contacts,paving,valid,other=22,rng=Math.random){
    if(rng()<.045)return [];
    const {x,z,yaw}=station,c=cos(yaw),s=sin(yaw),rand=(a,b)=>a+(b-a)*rng();
    const flock=rng()<.88,count=flock?4+Math.floor(rng()*5):1;
    const patch={side:0,next:0},seats=[],reserved=[];
    const offset=rand(-.75,.75),centre=offset+(station.halfW>10?Math.sign(offset)*1.82:0);
    const depth=station.depth!=null?station.depth+rand(-.65,.32):rand(9.2,11.6);
    const places=contacts.slice();
    for(let i=places.length-1;i>0;i--){
      const j=Math.floor(rng()*(i+1));
      [places[i],places[j]]=[places[j],places[i]];
    }
    // Sampling in camera space keeps the first patch in the arrival view.
    // Reserve the entire hopping lane, not just the first foot position.
    // Urban sparrows will also feed along the near edges of a broad
    // approach. Keep the middle free for feet. Prefer a side-on view of
    // the hopping lane, with the same actual scale as the distant birds.
    const edge=s*c>0?-1:1;
    function strip(row,col,near=0){
      const d=(near===1?3.89+.38*row:near===2?6.44+1.08*row:depth+row*1.85)+rand(-.29,.29);
      let r=centre+col*1.29+rand(-.12,.12);
      if(near===1){
        const side=seats.length===0?edge:col<0?-1:1;
        r=side*(1.43+.68*abs(col))+.18*offset;
      }else if(near===2)r*=.81;
      if(!near&&station.depth!=null&&d<8.65)return;
      if(station.halfW>10&&row<2){
        // Leave a clear viewing angle between parallel feeding strips on
        // broad forecourts. Test the adjusted strip against the paving too.
        const clear=q=>seats.every(a=>{
          const dx=a.home[0]+.28-x,dz=a.home[2]-z;
          return abs(q-d*(dx*c+dz*s)/(dx*s-dz*c))>.58;
        });
        if(!clear(r)){
          const open=[.72,-.72,1.44,-1.44,2.16,-2.16].map(v=>r+v)
            .find(v=>abs(v)<(near===1?2.86:4.7)&&(!(near===1)||abs(v)>1)&&clear(v));
          if(open==null)return;
          r=open;
        }
      }
      return lane(d,r);
    }
    function lane(d,r,replace){
      const u=x+d*s+r*c-.28,v=z-d*c+r*s;
      for(const dx of [-.12,.28,.72]){
        if(!valid(u+dx,v)||abs(paving(u+dx,v)-paving(u,v))>.14)return;
      }
      // A trail can end partway across the strip. Each return can use
      // either offset and face either way at the widest part of a hop.
      const offsets=[-.07,.07];
      if(station.trail)for(const k of offsets){
        const x=u+k,z=v+k;
        if(!valid(x,z)||!valid(x+hopLength,z)||
          !valid(x+hopLength/2,z-hopSway)||!valid(x+hopLength/2,z+hopSway))return;
      }
      if(reserved.some(([a,b,owner])=>owner!==replace&&abs(u-a)<1.04&&abs(v-b)<.69))return;
      const spots=offsets.map(k=>Object.assign([u+k,paving(u+k,v+k)+.013,v+k],{soil:paving,groundClear:valid}));
      if(replace)reserved.splice(reserved.findIndex(q=>q[2]===replace),1);
      reserved.push([u,v,spots]);
      return spots;
    }
    // Scatter a loose group rather than lining up on a grid. A narrow
    // gate may reject several candidates along the edge of the path.
    for(let i=0;i<64&&seats.length<count&&seats.length<places.length;i++){
      const row=rand(-.5,1.95),col=rand(-1.86,1.86);
      const near=flock&&i<26?(seats.length<min(3,count-1)&&i<13?1:2):0;
      const spots=strip(row,col,near);
      if(!spots)continue;
      const alt=strip(row+3,-col)??strip(row+3,col);
      const id=flock?4:other;
      seats.push({id,stop,flock:flock?'sparrow':'forager',feeding:true,
        tolerance:near?.395+.061*abs(offset):1,spots,fields:alt?[spots,alt]:null,patch:alt?patch:null,home:spots[0],
        startHigh:seats.length>0&&rng()<.26,phase:rand(0,6.28),size:rand(.94,1.06),face:rng()<.5?-1:1});
    }
    // Keep the encounter roll, population and individual clocks intact.
    // Where the ground flock would be behind the handheld lens or thumb
    // controls, try the gaps on either side. Use the same paving,
    // dry-foot checks and reserved lanes as the original food patch.
    const first=seats[0];
    if(!first)return seats;
    const pitch=station.pitch||0;
    if(flock){
      let left=false,right=false;
      const hidden=[];
      // A pair feeding at the edge can present a recognisable flank.
      // Resolve the lane once against the original path, independently
      // of camera pans, zoom and shutter. Never scale up a sparrow.
      function edgeLane(a,slope){
        const angle=yaw+Math.atan(slope)+.23*sin(a.phase*1.93+offset);
        const axis=Math.atan(Math.tan(angle));
        for(const point of a.spots)point.groundBearing=axis;
      }
      for(const a of seats){
        if(a.startHigh)continue;
        const dx=a.home[0]+.28-x,dz=a.home[2]-z,d=dx*s-dz*c;
        const slope=(dx*c+dz*s)/d,range=hypot(dx,dz);
        if(!left&&d>4.68+6*pitch&&range<5.98&&abs(slope+.18)<.087){
          left=true;edgeLane(a,slope);
        }else if(!right&&d>4.72+6*pitch&&range<5.98&&abs(slope-.41)<.085){
          right=true;edgeLane(a,slope);
        }else if(d<7.4)hidden.push(a);
      }
      for(const side of first.face>0?[-1,1]:[1,-1]){
        if(!hidden.length||(side<0?left:right))continue;
        const slope=side<0?-.181+.046*offset:.409+.066*offset;
        // A narrow lane may be occupied by another member of the
        // same flock. Try its owner next, leaving all other lanes intact.
        for(let i=0;i<hidden.length;i++){
          const a=hidden[i];
          // Leave the nearest toe clear of the phone's camera body when
          // the view tips up. Preserve each bird's true size and bearing.
          const d=(side<0?4.70:4.78)+6*max(0,pitch)+a.phase*.075;
          const spots=lane(d,d*slope,a.spots);
          if(!spots)continue;
          hidden.splice(i,1);
          a.spots=spots;a.home=spots[0];
          if(a.fields)a.fields[0]=spots;
          edgeLane(a,slope);
          break;
        }
      }
    }
    // Let elevated starters pick first from the shuffled real supports.
    // Give each just one reservation before distributing spare refuges.
    const eye=first.home[1]+1.62;
    for(const bird of seats)if(bird.startHigh){
      const j=places.findIndex(([u,h,v])=>{
        const d=(u-x)*s-(v-z)*c;
        return d>4&&d<19&&abs((u-x)*c+(v-z)*s)<.58*d&&abs(h-eye-pitch*d)<.26*d;
      });
      if(j>=0)bird.refuge=places.splice(j,1)[0];
    }
    for(const bird of seats)bird.rests=[bird.refuge??=places.pop()];
    for(const bird of seats)if(places.length)bird.rests.push(places.pop());
    return seats;
  }
  // Small parks supply branch coordinates, not a dedicated gate model.
  // Select a dry approach facing a cluster of actual nearby supports.
  function trailFlock(starts,points,soil,clear,rng=Math.random){
    if(!starts.length||rng()>.63)return [];
    const candidates=starts.slice(),dist=(s,p)=>hypot(s.x-p[0],s.z-p[2]);
    while(candidates.length){
      const st=candidates.splice(Math.floor(rng()*candidates.length),1)[0];
      const local=points.filter(p=>dist(st,p)<22&&dist(st,p)>4&&p[1]-soil(p[0],p[2])>.68);
      if(local.length<3)continue;
      for(let i=0;i<5;i++){
        const yaw=st.yaw+(i===0?0:(rng()-.5)*Math.PI);
        const origin={...st,yaw,depth:9.15,trail:true};
        const u=st.x+9.15*sin(yaw),v=st.z-9.15*cos(yaw);
        if(!clear(u,v))continue;
        const contacts=local.filter(p=>hypot(u-p[0],v-p[2])<16)
          .sort((a,b)=>dist(st,b)-dist(st,a)).slice(0,4);
        if(contacts.length<2)continue;
        const group=entranceFlock(0,origin,contacts,soil,clear,4,rng);
        if(group.length<2)return [];
        for(const a of group){a.west=true;a.flock='sparrow'}
        return group;
      }
    }
    return [];
  }
  function dayFlock(seats,soilY){
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const members=seats.map(({home,refuge,tolerance=1,size,face,id=19,stop=3,west=false,pond,feeding,towerSeat,roam,waterside,canopy,flock,spots,fields,patch,phase,branches,rests,stones,startHigh},i)=>({
      rests,stones,startHigh,tolerance,twigHops:id===19&&stop===3&&!canopy&&!feeding&&!roam,
      wave:i%8,id,stop,west,pond,feeding,towerSeat,roam,waterside,canopy,flock,spots,fields,patch,branches,stay:roam?.stay(false),key:roam?'bank-'+id+'-'+i:feeding?'feed-'+i:towerSeat?'rail-'+i:pond?'pond-'+i:stop===3?'lake-'+i:'loop-'+i,home,refuge,size,face,at:home,phase:phase??roam?.phase??i*2.39,landed:0,
      look:1.7+i*.47,span:1.1,stretch:-.055,away:false,depart:null
    }));
    let last=-1,lastViewer;
    const startled=new Set(),flush=new Set(),guarded=new Set();
    // Watch the first ground bird that notices an approach. Its neighbours
    // look up in a ripple before a stronger approach causes a flight.
    const parties=new Map(),sparrows=[];
    for(const a of members)if(a.flock==='sparrow'){
      if(!parties.has(a.stop))parties.set(a.stop,{signal:null,until:0,clear:-Infinity});
      a.party=parties.get(a.stop);sparrows.push(a);
    }
    function warn(a,t){
      if(!(t<a.alertUntil)){
        a.warned=t;
        // Only standing birds stop instantly. A bird mid-hop lands first.
        a.pauseAt=t+Wildlife.seedLanding(a,t);
      }
      a.alertUntil=t+.72;
    }
    // A first view, reframe or retreat is not an approach. The close
    // group in a narrow gate can be inside the full walking radius.
    function proximity(a,cam,screened){
      if(a.arrival){
        const gap=(cam.x-a.at[0])**2+(cam.z-a.at[2])**2;
        if(gap>100||gap<(a.arrival-.08)**2)a.arrival=0;
        else return 0;
      }
      return alarmAt(a,a.at,cam,screened,true);
    }
    // Called for both current and potential perches every frame. Avoid
    // constructing argument arrays for each bird in a large flock.
    function alarmAt(a,point,cam,screened,feeding){
      return Wildlife.alarm(a.id,point[0],point[1],point[2],cam,screened,feeding,feeding?a.tolerance:1);
    }
    function watching(a,cam){
      return cam?.focusKey===a.key||a.rests&&cam?.aiming&&cam.focusKey==null||
        typeof CallTrail!=='undefined'&&CallTrail.singing?.(a.id,a.key);
    }
    // Keep the current feet fixed. Only reassign the *next* branch, avoiding
    // an immediate return unless all other contacts are unsafe.
    function chooseBranch(a,cam,screened){
      const field=a.away?'home':'refuge';
      const safe=b=>b!==a.at&&(!cam||!Wildlife.alarm(a.id,...b,cam,screened));
      const choices=a.branches.filter(b=>b!==a[field]&&safe(b));
      if(!choices.length)return safe(a[field]);
      const fresh=choices.filter(p=>!a.recent?.includes(p));
      const pool=fresh.length?fresh:choices;
      const other=pool.filter(p=>p.tree!=null&&p.tree!==a.at.tree);
      const list=other.length?other:pool;
      a[field]=Wildlife.chooseSeat?.(a.id,list)??list[Math.floor(Math.random()*list.length)];
      return true;
    }
    function depart(a,t,practice){
      if(a.spots&&!a.away){
        // Stagger the return. The timer restarts while the food is guarded.
        a.stay=a.flock==='sparrow'?1.1+Math.random()*3.6:4+Math.random()*7;
        a.depart=null;
      }
      // A bird may have hopped to the other side of its twig. Start the
      // trip at its current feet, not the original landing coordinate.
      if(!a.away&&a.rests){
        const safe=b=>(!b.cycle||b.active)&&(!lastViewer||!Wildlife.alarm(a.id,...b,lastViewer));
        if(a.voluntary&&(a.firstVisit||!safe(a.refuge))){
          // Prefer a short first trip, then rotate through the other
          // reserved supports. Compare once, when ready to leave.
          let best,dist=Infinity;
          for(const b of a.rests)if(safe(b)){
            const d=(b[0]-a.at[0])**2+(b[1]-a.at[1])**2+(b[2]-a.at[2])**2;
            if(d<dist){best=b;dist=d}
          }
          if(!best)return;
          a.refuge=best;
        }else if(!safe(a.refuge))a.refuge=a.rests.find(safe)||a.rests[0];
      }
      let to=a.away?a.home:a.refuge;
      const p=sample(a,t);
      const from=p.water?Wildlife.takeoffPoint(a,p,t):[p.x,p.y,p.z];
      const trip={from,to,start:t,type:'flight',duration:practice?5.45:a.branches? .65+hypot(to[0]-p.x,to[2]-p.z)/9:a.roam?1.1+hypot(to[0]-p.x,to[2]-p.z)/8:a.spots?Math.max(.74,hypot(to[0]-p.x,to[2]-p.z)/(a.away?8:11)):a.feeding&&!a.away?1.14:2.6+.35*sin(a.phase),
        rate:Wildlife.routePace(a.id)*(1+.073*sin(a.phase)),height:a.roam?3.3:practice?.78:1.09+.26*cos(a.phase),
        bend:.09*cos(a.phase),glide:true,departFace:p.flip?-1:1};
      if(a.rests){
        // Clear the front edge of an eave when arriving or departing.
        const rise=abs(from[1]-to[1]);
        trip.height=max(trip.height,.45*rise+.72);
        trip.duration=max(trip.duration,rise/5+.55);
      }
      a.depart=null;
      if(!practice&&lastViewer&&(p.x-lastViewer.x)**2+(p.z-lastViewer.z)**2<80**2&&
         Wildlife.flightAllowed?.(a,trip)===false){
        // A kiosk can obstruct one side of a narrow gate. Test only
        // this bird's other reserved contacts, never a neighbour's.
        const fallback=!a.away&&a.rests?.find(q=>{
          if(q===to||q.cycle&&!q.active||a.voluntary&&alarmAt(a,q,lastViewer))return false;
          trip.to=q;
          const rise=abs(from[1]-q[1]);
          trip.height=1.28+.46*rise;
          trip.duration=max(.74,rise/5+.55,hypot(q[0]-p.x,q[2]-p.z)/11);
          return Wildlife.flightAllowed(a,trip);
        });
        if(!fallback){
          a.retryAfter=t+2.6;
          if(a.branches)chooseBranch(a,lastViewer);
          return;
        }
        to=a.refuge=fallback;
      }
      if(a.branches)a.recent=[a.at,...(a.recent||[]).slice(0,2)];
      a.at=from;a.trip=trip;
      a.face=Math.sign(to[2]-a.at[2]||to[0]-a.at[0])||1;
    }
    function launch(key,t,emit){
      const a=members.find(b=>b.key===key);
      if(!a||a.trip||Wildlife.hunting(a,t))return false;
      a.voluntary=false;
      depart(a,t,true);
      emit?.('wings',a.id,...a.at);
      return true;
    }
    function step(t,cam,screened,notify,owlAlarm){
      if(t===last)return;
      if(last<0||t<last)for(const a of members){
        if(a.party){
          a.party.signal=null;a.party.until=0;a.party.clear=-Infinity;
          a.party.nextRest=0;a.party.tick=null;a.voluntary=false;
          a.paused=0;a.pauseAt=null;a.warned=-Infinity;
        }
        a.notice=null;a.inPatch=false;a.alertUntil=a.arrival=0;a.away=!!a.startHigh||!!a.waterside&&Wildlife.sheltered(a);
        a.at=a.away?a.refuge:a.home;a.trip=a.depart=null;a.landed=a.retryAfter=0;
      }
      last=t;lastViewer=cam;
      startled.clear();flush.clear();guarded.clear();
      // One feeding sparrow flushing alerts neighbours in the same patch.
      if(cam)for(const a of sparrows){
        if(a.party.tick!==t){a.party.tick=t;a.party.ground=0}
        if(!a.trip&&!a.away&&a.depart==null)a.party.ground++;
        if(a.pauseAt!=null&&t>=a.alertUntil){
          a.paused+=max(0,a.alertUntil-a.pauseAt);a.pauseAt=null;
        }
        const gap=(cam.x-a.home[0])**2+(cam.z-a.home[2])**2;
        // The extra approach margin should not hold up the entire flock
        // when an observer has stopped outside the actual feeding radius.
        const margin=a.rests&&!cam.velocityX&&!cam.velocityZ?1.4:2.3;
        if(gap<(((cam.flushRadius??5.2)+margin)*a.tolerance)**2){
          guarded.add(a.stop);a.party.clear=t;
        }
        if(a.away||a.trip||a.depart!=null&&!a.voluntary||t<a.retryAfter||
          Math.abs(cam.x-a.at[0])>11||Math.abs(cam.z-a.at[2])>11)continue;
        if(!a.inPatch&&cam.walked===0)a.arrival=hypot(cam.x-a.at[0],cam.z-a.at[2]);
        const level=proximity(a,cam,screened);
        if(level){
          const party=a.party;
          if(t>=party.until||!party.signal){
            party.signal=a.at;party.onset=t;
          }
          party.until=t+.46;
          warn(a,t);
          if(!reduce)Wildlife.notice(a,t,cam);
          if(level===2)flush.add(a.stop);
        }
      }
      for(const a of members){
        if(t<a.retryAfter)continue;
        if(a.flock&&cam&&!a.trip){
          const d2=(cam.x-a.home[0])**2+(cam.z-a.home[2])**2;
          if(d2>48**2&&!a.inSight){a.inPatch=false;continue}
          if(!a.inPatch){
            a.inPatch=true;a.firstVisit=true;a.landed=t;
            if(a.party)a.paused=0;
            if(a.rests)a.stay=a.away?3+Math.random()*10:a.party?6+Math.random()*16:9+Math.random()*21;
            if(a.patch&&!a.patch.next)a.patch.next=t+22+Math.random()*13;
            // Give the photographer standing at an entrance time to look.
            a.arrival=d2<81&&d2>1&&cam.walked===0?Math.sqrt(d2):0;
          }
          if(a.arrival&&(d2<(a.arrival-.08)**2||d2>100))a.arrival=0;
        }
        if(a.trip){
          if(t<a.trip.start+a.trip.duration)continue;
          a.touchdown=a.trip.type==='flight'?t:undefined;
          a.at=a.trip.to;a.trip=null;a.away=a.at===a.refuge;a.landed=t;a.firstVisit=false;
          a.alertUntil=a.arrival=0;
          if(a.party){a.pauseAt=null;a.paused=0;a.warned=-Infinity}
          if(a.spots){
            if(a.away){
              if(a.patch){
                if(a.patch.next&&t>=a.patch.next){
                  a.patch.side=1-a.patch.side;
                  a.patch.next=t+25+Math.random()*16;
                }
                a.spots=a.fields[a.patch.side];
              }
              const others=a.spots.filter(p=>p!==a.home);
              if(others.length)a.home=others[Math.floor(Math.random()*others.length)];
            }else{
              a.stay=21+Math.random()*36;
              if(a.rests){
                const next=a.rests.filter(b=>b!==a.refuge&&(!b.cycle||b.active));
                if(next.length)a.refuge=next[Math.floor(Math.random()*next.length)];
              }
            }
          }
          if(a.branches){
            chooseBranch(a,cam,screened);
            a.stay=(10+Math.random()*22)*(Wildlife.habit?.(a.id)?.[1]??1);
          }
          if(a.roam){
            if(a.away)a.home=a.roam.land();
            a.stay=a.roam.stay(a.away);
          }
        }
        if(t>a.look+a.span){
          a.look=t+2.8+1.2*sin(t+a.phase);
          a.span=.95+.32*cos(t+a.phase);
          a.stretch=.085*sin(1.9*t+a.phase);
        }
        if(a.pond&&!a.away)a.at=Wildlife.pondPosition(a,t);
        if(a.waterside&&Wildlife.hunting(a,t))continue;
        // A second owl at the station has its own key and own glance.
        if(owlAlarm&&Wildlife.owlStop(a.id)!=null){
          const watch=owlAlarm(a,t);
          if(watch===2){
            const to=a.away?a.home:a.refuge;
            if(alarmAt(a,to,cam,screened)!==2){
              depart(a,t,false);
              if(a.trip)notify?.(2,a.id);
              continue;
            }
          }else if(watch===1&&hypot(a.at[0]-cam.x,a.at[2]-cam.z)>2.6)continue;
        }
        // A selected foreground singer can still forage, hop and swim.
        // Don't send it across the park with an unrelated flock alarm.
        if(typeof CallTrail!=='undefined'&&CallTrail.tracks(a.id,a.key)){a.depart=null;a.voluntary=false;continue}
        const alarm=a.arrival?0:alarmAt(a,a.at,cam,screened,a.feeding&&!a.away);
        if(alarm===1&&!reduce)Wildlife.notice(a,t,cam);
        if(a.feeding||a.towerSeat||a.waterside||a.canopy){
          const to=a.away?a.home:a.refuge;
          let safe=alarmAt(a,to,cam,screened,a.feeding&&a.away)===0;
          const due=a.stay??(a.flock==='sparrow'?(a.away?14:32)+7*sin(a.landed+a.phase):a.flock?(a.away?23:14)+7*sin(a.landed+a.phase):a.canopy?15+6*sin(a.phase+a.landed):a.waterside?(a.away?9:16)+4*sin(a.phase+a.landed):a.away?13+4*cos(a.phase):a.towerSeat?24+5*cos(a.phase):32+7*sin(a.phase));
          // Do not restart the perched animation every frame while the
          // player stays on the feeding patch. Count quiet time separately.
          if(a.spots&&a.away&&!safe){
            if(a.party)a.party.clear=t;
            else a.landed=t;
            continue;
          }
          if(a.flock==='sparrow'){
            // The first bird also waits a beat. A close approach used to
            // bypass every timer and launch the whole patch in one frame.
            if(!a.away){
              const {signal,onset,until}=a.party;
              const distance=signal&&t<until?hypot(a.at[0]-signal[0],a.at[2]-signal[2]):Infinity;
              if(distance<8&&t>=onset+.055+.048*distance)warn(a,t);
              if(a.voluntary&&(flush.has(a.stop)||alarm||watching(a,cam))){
                a.voluntary=false;a.depart=null;
              }
              if(flush.has(a.stop)&&a.depart==null){
                if(!(t<a.alertUntil))warn(a,t);
                a.depart=t+.094+min(.14,.029*distance)+.019*a.wave+Math.random()*.021;
                a.alertUntil=a.depart+.1;
                notify?.(1,a.id);
              }
              if(a.depart!=null){
                if(t>=a.depart){
                  depart(a,t,false);
                  if(a.trip&&!a.voluntary)notify?.(2,a.id);
                  a.voluntary=false;
                }
                continue;
              }
              if(a.rests&&cam&&alarm!==2&&t-a.landed>due){
                // Let a single bird finish its hop, look up and push off.
                // Stagger voluntary rests, but never delay a real flush.
                if(alarm===1)notify?.(1,a.id);
                if(!alarm&&a.party.ground>1&&t>=a.party.nextRest&&t>=a.alertUntil&&
                  !guarded.has(a.stop)&&!watching(a,cam)){
                  warn(a,t);a.voluntary=true;a.depart=a.pauseAt+.21;
                  a.party.nextRest=t+6.5+1.8*sin(t+a.phase);
                }
                continue;
              }
            }else if(t-max(a.landed,a.party.clear)<due||alarm||guarded.has(a.stop))continue;
          }
          if(alarm===1)notify?.(1,a.id);
          if(a.branches&&!safe){
            if(alarm!==2&&t-a.landed<=due)continue;
            if(!chooseBranch(a,cam,screened))continue;
            safe=true;
          }
          if((a.roam||a.waterside||a.flock)&&a.away&&!safe)continue;
          if(alarm===2||safe&&t-a.landed>due&&!watching(a,cam)){
            if(alarm===2)notify?.(2,a.id);
            depart(a,t,false);
          }
          continue;
        }
        if(alarm===1)notify?.(1,a.id);
        if(!a.away&&alarm===2)startled.add(a.stop);
        if(a.away&&(alarm===2||t-a.landed>8+3*sin(a.phase))&&alarmAt(a,a.home,cam,screened)!==2){
          a.depart=t;
          if(alarm===2)notify?.(2,a.id);
        }
      }
      members.forEach((a,i)=>{
        if(a.trip||t<a.retryAfter)return;
        // One alarm, several waves. Avoid flying straight back at the player.
        if(a.feeding||a.towerSeat||a.waterside||a.canopy||typeof CallTrail!=='undefined'&&CallTrail.tracks(a.id,a.key))return;
        if(startled.has(a.stop)&&!a.away&&a.depart==null&&alarmAt(a,a.refuge,cam,screened)!==2)
          a.depart=t+.05+.24*(i%4)+.08*(1+cos(a.phase));
        if(a.depart!=null&&t>=a.depart){
          if(!a.away)notify?.(2,a.id);
          depart(a,t,false);
        }
      });
    }
    function sample(a,t,viewer){
      const p=pose(a,t,viewer);
      if(a.notice&&(a.feeding||a.twigHops))Wildlife.lookBack(a,p,t);
      return p;
    }
    function pose(a,t,viewer){
      const p=Wildlife.sample(a.id,t,a);
      if(a.party&&a.away&&!a.trip&&!reduce){
        const age=t-a.landed;
        const settle=a.firstVisit?0:blend(age/.072)*blend((.28-age)/.208);
        const look=(age+.38*a.phase)%(1.44+.27*cos(a.phase)),guard=age<2.4||t-a.party.clear<.8;
        const flick=blend((look-.27)/.09)*blend((.59-look)/.23);
        p.poseY*=1-.16*settle+(guard?.067:0);
        p.feeding=false;
        p.tilt=Wildlife.facing(4)*.11*settle;
        p.action={stage:settle>.1?'落枝缓冲':guard?'高处回望':'歇脚',scan:flick};
        return p;
      }
      if(a.feeding&&!a.trip&&a.at===a.home){
        const soil=a.home.soil||soilY,liftY=.013;
        if(a.id===4){
          Wildlife.seedHops(a,p,t,soil,a.roam?.275:hopLength,a.roam?.044:hopSway,reduce);
          return p;
        }
        if(a.stones&&!reduce){
          const span=3.2+.33*sin(a.phase),elapsed=t-a.landed;
          const cycle=Math.floor(elapsed/span),u=Math.max(0,elapsed-cycle*span);
          const launch=blend((u-.61)/.37),k=cycle%2?1-launch:launch;
          const [first,second]=a.stones,dx=second[0]-first[0],dz=second[2]-first[2];
          const dip=abs(u-1.23)<.15?cos((u-1.23)*Math.PI/.3)**2:0;
          const lift=4*k*(1-k);
          p.x=first[0]+dx*k;p.z=first[2]+dz*k;
          p.y=first[1]+(second[1]-first[1])*k+.34*lift;
          p.dx=cycle%2?-dx:dx;p.dz=cycle%2?-dz:dz;
          const load=blend((u-.44)/.13)*blend((.69-u)/.12)+blend((u-.95)/.095)*blend((1.19-u)/.14);
          p.gait={heading:Math.atan2(p.dz,p.dx),hop:lift,rise:.34*lift,dip,load,
            jump:launch,clock:elapsed+a.phase,
            feet:[{x:-.016,y:0,lift:0},{x:.016,y:0,lift:0}]};
          p.action={stage:lift>.02?'跨石短跳':dip>.1?'啄虫':u<1.24?'急停':'摆尾',tail:Wildlife.tailBeat(elapsed,a.phase)*(1-.78*lift)+.29*load};
          Wildlife.chaseFly(a,p,u-1.23,cycle);
          Wildlife.turnOnFoot(p.gait,u,span,cycle);
          p.dx=cos(p.gait.heading);p.dz=sin(p.gait.heading);
          return p;
        }
        if(a.id===9||a.id===1){
          if(!reduce)Wildlife.onFoot(a,p,t,soil,true);
          return p;
        }
        // Thrushes take two short steps before probing, then hop and turn.
        const span=3.9+.54*cos(a.phase);
        const elapsed=reduce?0:(t-a.landed+(a.roam?a.phase*.38:0))*(a.id===22?1:min(1.55,max(.78,Wildlife.frequency(a.id)/4.4)));
        const cycle=Math.floor(elapsed/span),u=Math.max(0,elapsed-cycle*span);
        const peck=c=>abs(u-c)<.225?cos((u-c)*Math.PI/.45)**2:0;
        const lean=reduce?0:peck(.86)+peck(1.39)+.82*peck(2.46);
        // Compress, push off, then settle. Change direction only on the
        // short turning hop, never while probing the soil.
        const one=blend((u-1.76)/.32),two=blend((u-span+.47)/.36);
        const walk=a.id===22?2*blend(u/.62):0;
        const stride=a.id===22?.065*walk+.09*one+.055*two:.16*one+.115*two;
        const side=cycle%2?.275-stride:stride;
        const lift=reduce?0:4*(one*(1-one)+two*(1-two));
        if(reduce&&a.id!==22)return p;
        const heading=Wildlife.groundTrack(a,p,soil,side,cycle%2?-1:1,two,true,.275,a.id===22?0:.044);
        const ground=soil(p.x,p.z);
        p.y=ground+liftY+.084*lift;
        if(a.id===22){
          const feet=[0,1].map(i=>{
            const f=Wildlife.stride(walk,i);
            const x=.065*(f.at-walk)*(1-lift);
            const dy=soil(p.x+p.dx*x,p.z+p.dz*x)-ground;
            return {x,y:dy+(reduce?.01:.027)*f.lift,lift:f.lift};
          });
          p.gait={feet,soil,clearance:liftY,rise:.084*lift,dip:lean,hop:lift,heading,
            stride:walk,stepSize:.065,steps:2,jump:(one+two)%1,clock:reduce?null:elapsed+a.phase};
          p.action={stage:lift>.04?'跳跃':walk>0&&walk<2?'行走':lean>.22?'啄食':'警戒'};
          if(!reduce)Wildlife.listen(a,p,u,1.39,cycle);
        }else{
          p.action={stage:lift>.04?'跳跃':lean>.22?'啄食':'警戒'};
          Wildlife.groundHop(a,p,t,soil,heading,.084*lift,lean,
            Wildlife.branchHop((u-1.76)/.32)||Wildlife.branchHop((u-span+.47)/.36));
          p.tilt=-Wildlife.facing(a.id)*(a.roam?1.045:.24)*lean;
          p.poseY*=1-(a.roam?.19:.11)*lean;
          if(a.roam)p.poseX*=1+.035*lean;
        }
        return p;
      }
      if(!a.trip&&a.twigHops){
        const aspect=sin(a.phase-2.39),lean=cos(a.phase)*aspect;
        p.tilt=.26*lean;
        p.poseX*=1-.17*aspect**2;
        if(reduce&&!p.shared)return p;
        const nod=max(0,min(1,(t-a.look)/a.span));
        p.tilt-=.25*sin(Math.PI*nod)**2*abs(aspect);
        // Short hops between two contacts on the same landing. Only turn
        // while airborne, with a separate clock for every bird.
        const tempo=min(1.63,max(.77,Wildlife.frequency(a.id)/5));
        const span=(8.3+2*cos(a.phase))/tempo,phase=(t-a.landed)/span+(a.landed?0:a.phase);
        const width=span*tempo/.32,f=1-(1-phase%1)*width,hop=max(0,f);
        const back=Math.floor(phase)%2,side=back?1-hop:hop;
        const crouch=Wildlife.branchHop(f)||Wildlife.branchHop(f+width);
        p.z+=.094*side*a.face;
        p.y+=.092*4*hop*(1-hop);
        // Both home and refuge have a short, real Z-aligned grip.
        // Complete the turn during the bound and preload the next one.
        const yaw=(back?-.5:.5)+blend((hop-.19)/.66);
        p.bearing=Math.PI*yaw*a.face;
        p.dx=cos(p.bearing);p.dz=sin(p.bearing);
        if(crouch)p.action={stage:hop?'跳跃':f> -1?'蓄力':'落枝缓冲',hop:crouch};
        if(side>.5)p.flip=!p.flip;
      }
      return p;
    }
    // Parked bikes may be borrowed. Never leave a bird on the old saddle
    // or change its position abruptly when the rider mounts mid-flight.
    function cycleSeat(point,contact){
      const a=members.find(b=>b.rests&&b.stop===point.station&&b.id===4&&!b.cycle);
      if(!a||Math.random()>.48)return;
      const seat=Object.assign(contact,{cycle:true,active:true,layer:'cycle'});
      a.rests.push(seat);a.cycle=seat;
      if(!a.away&&!a.trip)a.refuge=seat;
      return ()=>{
        seat.active=false;
        if(a.at===seat||a.trip?.to===seat){
          a.refuge=a.rests[0];
          a.away=false;
          depart(a,last,false);
        }else if(a.refuge===seat)a.refuge=a.rests[0];
        a.rests.pop();a.cycle=null;
      };
    }
    return {step,launch,members,sample,cycleSeat};
  }
  return {entranceFlock,trailFlock,dayFlock};
})();

// A walkable interpretation of the mountain, not a georeferenced hiking map.
// Metres, +X east and -Z north. Routes, terrain, plants and map use one surface.
const ShushanLocal=(()=>{
  const T=THREE,V=T.Vector3,{abs,min,max,sin,cos,hypot,exp}=Math;
  const path=z=>1.72*sin((z-12)*.129);
  const bank=z=>15.5+1.12*sin(z*.21)+.67*cos(z*.34);
  const bayRail={x:13.06,north:-7,south:15};
  const blend=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
  const peak=70;
  const temple=typeof Kaifu==='undefined'?null:Kaifu;
  const west=typeof WestPark==='undefined'?null:WestPark;
  const gates=typeof ShushanGates==='undefined'?null:ShushanGates;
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
  const pavilionY=59.4;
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
    if(!compact&&west?.near(x,z)){
      const deck=west.floor(x,z);
      if(deck!==undefined)return deck;
    }
    if(temple?.yard(x,z)&&!compact)return temple.base+temple.heightScale*temple.localY(x,z);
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
    if(!compact&&west?.near(x,z)&&west.blocked(x,z))return false;
    if(temple?.near(x,z)&&temple.blocked(x,z))return false;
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
  let roadMetres=0;
  const cell=(x,z)=>(x>>3)*1024+(z>>3);
  function alignment(compact){
    const north=[[0,16],[0,7],[-1.5,-4],[.3,-14],[1.7,-25],[0,-38],[-6,-47],[-18,-50]];
    const south=[[0,16],[1.7,25],[0,39],[-6,47],[-18,50]];
    const arms=compact?[
      [...north,[-37,-50],[-48,-39],[-48,-19],[-48,-10],[-48,0]],
      [...south,[-37,50],[-48,39],[-48,19],[-48,10],[-48,0]]
    ]:[
      [...north,[-31,-65],[-55,-90],[-89,-112],[-125,-125],[-166,-119],
        [-196,-98],[-210,-67],[-198,-37],[-171,-23],[-134,-30],[-106,-22],
        [-90,-40],[-83,-59],[-70,-69],[-56,-61],[-49,-36],
        [-48,-17],[-48,-10],[-48,0]],
      [...south,[-38,63],[-67,76],[-94,89],[-120,114],[-150,124],
        [-181,119],[-191,98],[-171,76],[-188,48],[-166,24],[-145,18],
        [-119,35],[-95,37],[-83,49],[-67,54],[-55,45],[-49,34],
        [-48,17],[-48,10],[-48,0]]
    ];
    cells.clear();route.length=0;roadMetres=0;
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
          // Ease the final northern hairpins so the earlier crossing lines
          // up with the ridge trail. The lower climb spreads out the rise.
          const ease=!compact&&!side?1-.205*blend((p[0]+132)/36):1;
          run.push(run.at(-1)+l*weight*ease*(1-min(.36,turn*2.2)));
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
      roadMetres+=metres;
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
        soil[id]=2+(peak-5)*exp(-(((x+79)/119)**2+(z/102)**2));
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
    if(d<151)return peak-18.7*grade(d-68,74,6);
    if(d<234)return 51.3-18.9*grade(d-151,76,6);
    if(d<384)return 32.4+5.5*grade(d-234,140,18);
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
    if(!compact&&x< -20&&x> -261)y=trailBed(x,z,y);
    if(!compact&&temple?.near(x,z))y=temple.grade(x,z,y,lakeJunction);
    if(!compact&&gates?.near(x,z))y=gates.grade(x,z,y,road(x,z));
    if(!compact&&west?.near(x,z))y=west.grade(x,z,y);
    return y;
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
  // The temple approach only exists in the full, local alignment.
  const lakeJunction=section(-94,89).y;
  gates?.connect(section(-55,-90).y,section(-150,124).y,ridgePath(-466));
  let surface=relief();
  tower.base=peak;
  tower.top=tower.base+tower.rise;
  tower.perch=tower.base+66;
  const board=(x,z)=>(!compact&&(west?.board(x,z)||temple?.board(x,z)))||westDeck(x,z)||summitDeck(x,z)||(abs(x-12)<1.19&&abs(z-4)<9);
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
  // at 32.4 m. A coarse spatial index keeps this out of unrelated terrain.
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
  const northCross=section(...midPath[0]).y;
  shapePath(midPath,[[0,northCross],[3,northCross],[19,60.27],[46,pavilionY],[62,pavilionY]]);
  shapePath(northOuterPath,[[0,12.68],[24,14],[92,2.6],[127.8,4.63],[167,2.8],[247,13.1],[270,14.6],[346,32.4]]);
  shapePath(southOuterPath,[[0,2.38],[75,3.03],[150,10.55],[216,4.7],[285,17.6],[292,17.6],[341,27.5],[387,32.4]]);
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
  function templeTrail(x,z){
    if(!temple||compact||z<=81||x<=-148||x>=-53)return 100;
    let d=100;
    for(const route of temple.paths)d=min(d,polyDistance(x,z,route));
    return d;
  }
  const trail=(x,z)=>min(oldPaths(x,z),westTrail(x,z),templeTrail(x,z),
    !compact&&gates?.near(x,z)?gates.trail(x,z):100,
    !compact&&west?.near(x,z)?west.trail(x,z):100);
  const stations=[
    {name:'环山路',x:0,z:16,yaw:0,pitch:-.012,day:'路边找低头觅食的乌鸫，蹲下慢慢靠近。抬头看看枝杈间的鸟巢。',night:'从环山路向西上山，到半山云径再留意低鸣。'},
    {name:'火山瀑',x:-13,z:spur(-13),yaw:-.66,pitch:.14,day:'在玄武岩缝隙和林下落叶间找灰翅鸫。',night:'循瀑声穿过岩坡，往西峰云台方向上山。'},
    {name:'蜀峰湾',x:11.75,z:11,yaw:.43,pitch:-.09,day:'沿栈道向东看斑嘴鸭和小䴙䴘，抬头等鹗俯冲捕鱼。',night:'从木栏望向浅水区，留意夜鹭的白色脸颊。'},
    {name:'湖畔疏林',x:10.5,z:-22,yaw:Math.PI/2,pitch:0,day:'用 70–200 mm 拍枝头的银喉长尾山雀群，拉近拍单只。',night:'山雀已歇息。沿湖往南走，到蜀峰湾找夜鹭。'},
    {name:'北山口',x:-18,z:-50,yaw:0,pitch:-.18,day:'山口向北，找横枝上白脸的远东山雀。',night:'从北山口转向西侧，沿山路走进深林。'},
    {name:'蜀山之巅',x:-38.56,z:1.03,yaw:Math.PI/2,pitch:-.32,day:'东看湖城与盘旋的猛禽，背后小径通往西脊。',night:'俯看湖畔灯火，沿西脊林道下行到西峰云台。'},
    {name:'南坡花谷',x:-18,z:50,yaw:3.09,pitch:-.40,day:'面向南坡，找花谷枝间的银喉长尾山雀。',night:'绕过花谷向西上坡，沿小路走到蜀峰亭。'},
    {name:'南湖栈桥',x:-20,z:82,yaw:Math.PI,pitch:-.10,day:'栈桥朝南找翠鸟和游鸭。鹗悬停时准备跟拍，沿水面追到它拉起。',night:'月光下的湖面仍有涟漪，留意岸边夜鹭的剪影。'},
    {name:'西峰云台',x:-146,z:ridgePath(-146),yaw:Math.PI/2,pitch:-.06,day:'沿西脊林道走到观景台，回望主峰与山下的湖城。',night:'背靠栈台，留意林间横枝上圆头的斑头鸺鹠。'},
    {name:'北岭松风',x:-50,z:-96,yaw:0,pitch:-.02,day:'穿过北岭松林听风，寻找枝头的远东山雀。',night:'沿松林往南走，越过北山口再向西上山。'},
    {name:'蜀峰亭',x:pavilion.x,z:pavilion.z,yaw:Math.PI,pitch:-.14,day:'半山亭里歇脚，听松风穿过林梢；沿半山云径可绕到主峰背后。',night:'亭檐下听风，留意松枝间的斑头鸺鹠。'},
    {name:'大蜀山电视塔',x:-50,z:-6.5,yaw:-1.37,pitch:.55,day:'登上观景台，沿北侧栏杆找灰喜鹊。向东抬头追拍过境猛禽。',night:'塔顶的红色航标灯和城市的灯火一起亮起。'},
    {name:'西岭远眺',x:-380,z:ridgePath(-380),yaw:Math.PI/2,pitch:.08,day:'沿新修的山脊走到西岭尽头，看主峰、林海与远处的湖城。',night:'向东走入杉岭古道，留意林间的斑头鸺鹠。'},
    {name:'半山云径',x:-106,z:-22,yaw:1.56,pitch:.12,day:'向南接西脊、蜀峰亭，沿宽路向东北绕行到塔下。',night:'沿半山小路放慢脚步，找横枝上竖着耳羽的领角鸮。'},
    {name:'北麓杉谷',x:-150,z:-175,yaw:2.37,pitch:-.06,day:'穿过北麓杉谷，白头鹎和灰喜鹊在杉枝间来回。',night:'穿过杉谷，沿山路向半山云径深处走。'},
    {name:'南麓花坡',x:-170,z:180,yaw:.78,pitch:-.13,day:'南坡花丛开到脚下，花间有蝴蝶，也有成群的山雀。',night:'穿过月下花坡，向北登上山脊。'},
    {name:'西岭茶亭',x:-230,z:2.38,yaw:Math.PI/2,pitch:.12,day:'半山茶亭歇脚，回望主峰与层叠林海。',night:'在茶亭背后的山脊林里等一声领角鸮的低鸣。'},
    {name:'杉岭古道',x:-300,z:-2.76,yaw:Math.PI/2,pitch:-.10,day:'沿杉岭古道走上山脊，看两侧林海一直铺到湖边。',night:'沿古道进入山脊深处，留意林间的斑头鸺鹠。'},
    {name:'林海尽头',x:-455,z:1.67,yaw:Math.PI/2,pitch:.22,day:'向西走林荫环道，向东沿西脊林道到半山云径，再上主峰看电视塔。',night:'沿山脊向东走，杉岭古道深处有夜鸟栖息。'},
    {name:'西谷驿站',x:-200,z:95,yaw:-.01,pitch:.05,day:'西谷驿站歇脚，看山谷两侧的树冠和飞过的山雀。',night:'从驿站向北上山，去西岭茶亭附近听夜鸟。'}
  ];
  if(temple)stations.push(temple.lookout,temple.gate);
  if(gates)stations.push(...gates.stations);
  if(west)stations.push(...west.stations);
  const zone=(x,z)=>x<-80?8:z<-64?9:z>64?7:z<-36?4:z>36?6:x<-35?5:x>8?(z<-12?3:2):x<-9&&z<1?1:0;
  let anchors;
  // A crossed leaf card can cut straight through a perched owl. Prune
  // only the cards touching the roost, once, before batching the forest.
  // Keep the treetop (or bush base) fixed and leave distant cover intact.
  function trimRoosts(clusters,roosts){
    let nearby;
    function clearPerch(card){
      const [x,,z,w,,,,yaw=0]=card;
      for(const [u,foot,v] of nearby){
        const dx=u-x,dz=v-z;
        if(abs(dx)>w*.5+1.25||abs(dz)>w*.5+1.25)continue;
        const lo=card[1]-card[4]*.5,hi=card[1]+card[4]*.5;
        if(lo>=foot+.82||hi<=foot-.35)continue;
        const t=max(-w*.5,min(w*.5,dx*cos(yaw)-dz*sin(yaw)));
        if(hypot(dx-t*cos(yaw),dz+t*sin(yaw))>1.25)continue;
        const crown=card[1]>foot+.24;
        card[4]=crown?hi-foot-.82:foot-.35-lo;
        if(card[4]<.35)return false;
        card[1]=crown?hi-card[4]*.5:lo+card[4]*.5;
      }
      return true;
    }
    for(const tile of clusters.values()){
      // Each 128 m cell stores crowns by the trunk, not the outer leaves.
      nearby=roosts.filter(([x,,z])=>abs(x-tile.x)<96&&abs(z-tile.z)<96);
      if(nearby.length)tile.leaves=tile.leaves.filter(clearPerch);
    }
  }
  function spots(id,owlStop){
    if(owlStop!=null)return anchors.owls[owlStop];
    if(id===18)return anchors.low;
    if(id===20||id===22)return anchors.rock;
    if(id===0||id===1||id===29)return anchors.bank;
    if(id===28||id===11)return anchors.hill;
    return anchors.tree;
  }
  const resources=['mountsky','bough','shushan-detail','leaves-small','moss-small'];
  // Each individual has its own foot anchors, plus a refuge on another
  // shrub. A photo samples the same trip as the preview, including the wings.
  // Keep the main walking lane open at all three gate plazas. These are
  // also possible feeding patches after a bicycle has been borrowed.
  function cycleBay(index,side){
    const st=stations[index],d=index===22?2.4:-1,w=index===22?5.56:5.45;
    return {x:st.x+sin(st.yaw)*d+cos(st.yaw)*side*w,
      z:st.z-cos(st.yaw)*d+sin(st.yaw)*side*w};
  }
  function sparrowFlocks(sites,forks,soilY,twig,obstacles,random=Math.random){
    // An outing can be quiet or busy. Roll once per patch, never on a
    // frame, change of lens or turn of the head. No guaranteed station.
    const activity=.26+.42*random(),groups=[],occupied=[];
    const clear=(x,z)=>walkable(x,z)&&!board(x,z)&&
      obstacles.every(o=>(o.x-x)**2+(o.z-z)**2>(o.r+.22)**2);
    for(const {kind,point} of sites){
      const [x,,z]=point,peach=kind==='peach';
      if(random()>activity*(peach?1.32:kind==='rail'?.67:1)||
        occupied.some(p=>(p[0]-x)**2+(p[2]-z)**2<22**2))continue;
      const trees=forks.filter(p=>{
        const d=(p.x-x)**2+(p.z-z)**2;
        return d>3.5**2&&d<14**2&&abs(soilY(x,z)-p.y)<8;
      });
      if(trees.length<2)continue;
      const n=min(trees.length,2+Math.floor(random()*4)),patch=[];
      const addBird=(home,feeding)=>{
        const index=Math.floor(random()*trees.length),stem=trees.splice(index,1)[0];
        const angle=random()*Math.PI*2;
        patch.push({id:4,stop:peach?27:0,west:true,flock:kind,feeding,canopy:!feeding,home,
          refuge:twig(stem,1.08*cos(angle),1.08*sin(angle),.18+random()*.32),
          phase:random()*6,size:.89+.14*random(),face:random()<.5?-1:1});
      };
      if(!peach&&kind!=='cycle'&&random()<.72)addBird(point,false);
      for(let i=0;i<32&&patch.length<n;i++){
        const u=x+(random()-.5)*(peach?2.1:3.8)-.28,v=z+(random()-.5)*(peach?1:3.2);
        if(!clear(u,v)||!clear(u+.28,v)||!clear(u+.56,v)||abs(soilY(u+.56,v)-soilY(u,v))>.19)continue;
        if(kind==='cycle'&&hypot(u+.28-x,v-z)<.59)continue;
        if(patch.some(b=>abs(b.home[0]-u)<.94&&abs(b.home[2]-v)<.49))continue;
        addBird([u,soilY(u,v)+.013,v],true);
      }
      if(patch.length>=2){groups.push(...patch);occupied.push(point)}
    }
    return groups;
  }
  const {entranceFlock,trailFlock,dayFlock}=FieldFlock;
  // Synchronous callers and staged mobile entry consume exactly the same
  // geometry operations, in the same order, including the seeded planting.
  function create(...args){
    const job=assemble(...args);
    for(;;){const stage=job.next();if(stage.done)return stage.value}
  }
  function* assemble(scene,images,night,season=1){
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
    // Fill the unlit sides of vertical trunks with skylight. Keep the
    // key light low so patches of moonlight still show across the trail.
    const sun=new T.DirectionalLight(night?0xe1ebef:[0xffebb5,0xffe0a6,0xffd59a,0xffefdc][season],night?1.06:winter?2.42:4.31);
    sun.position.set(-56,32,-28);sun.target.position.set(-90,0,0);
    if(night)sun.position.set(-68,15.5,-50);
    // Match the disc in the sky shader, independent of the local shadow rig.
    scene.userData.skyAxis=(night?new T.Vector3(.44,.31,-1):new T.Vector3(.45,winter?.37:.45,-1)).normalize();
    sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1024:2048);
    Object.assign(sun.shadow.camera,{left:-115,right:115,top:115,bottom:-115,near:1,far:260});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.028;
    scene.add(sun,sun.target,new T.HemisphereLight(night?0xa5bcd2:0xb0daff,night?0x978999:0x849bb3,night?.74:winter?1.96:1.8));
    scene.fog=new T.FogExp2(night?0x334955:[0xacc9cf,0x9bbbc5,0xedc399,0xb5d5f2][season],night?.018:winter?.016:.011);
    const groundHaze=scene.fog.density;
    const uniforms={season:{value:season},sky:{value:sky},time:{value:0},south:{value:0},night:{value:night},strength:{value:1}};
    const panorama=`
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
    `;
    const common=`
      varying vec3 ray;
      uniform int season;
      uniform sampler2D sky;
      uniform bool night;
      uniform float time,south;
      ${panorama}
      ${night?Patina.moonSky:''}
      vec3 sampleSky(vec3 d,vec2 wave,bool onWater){
        float a=atan(d.x,-d.z);
        vec2 uv=vec2(.5+.159154943*a,.36+.79*asin(clamp(d.y,-1.,1.)))+wave;
        float elevation=smoothstep(5.,40.,cameraPosition.y);
        // From high above the bay the horizon drops below eye level.
        // Compress distant woods into the mist instead of showing the
        // reflection in the panorama as a second lake above the valley.
        uv.y=mix(uv.y,.63+.69*asin(clamp(d.y,-1.,1.))+wave.y,elevation);
        vec3 c=panorama(vec2(uv.x,clamp(uv.y,.03,.998)));
        float valley=(1.-smoothstep(-.39,.015,d.y))*elevation;
        // Use a continuous 3D lighting direction. A non-periodic multiple
        // of the azimuth produced a sharp blue/orange cut at due south.
        vec3 horizon=mix(vec3(.28,.37,.46),vec3(.78,.6,.47),.5+dot(d,vec3(.39,0.,.31)));
        c=mix(c,horizon,valley*.97);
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
          ${night?'c=moonSky(c,d,time);':''}
          vec3 axis=normalize(vec3(.44,.31,-1.));
          // A moon path on the water, broken up by capillary waves.
          if(onWater&&d.y<0.){
            vec2 q=vec2(d.x-axis.x+wave.y*2.,d.y+axis.y);
            c+=vec3(.17,.25,.34)*exp(-abs(q.x)*63.-abs(q.y)*9.)*smoothstep(0.,.6,-d.z);
          }
        }
        if(!night && season==3 && south>0.){
          vec3 clearSky=mix(vec3(.236,.424,.72),vec3(.019,.243,.747),smoothstep(-.063,.154,d.y));
          c=mix(c,clearSky,south);
        }
        return c;
      }`;
    // Scatter light in the sky pass, never as an overlay on the forest,
    // lens or a bird. The panorama includes the far hills: mask those
    // by luminance and elevation before tinting the clear air above them.
    uniforms.cloudField={value:Patina.texture(T,owned)};
    uniforms.ridgeMap={value:Patina.skyline(T,owned)};
    uniforms.valleyAir={value:scene.fog.color};
    const skyMesh=new T.Mesh(new T.BoxGeometry(4,4,4),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms,
      vertexShader:`varying vec3 ray;
        void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
          gl_Position.z=gl_Position.w;}`,
      fragmentShader:common+`
        ${night?'':Patina.daylight(season)}
        ${Patina.distantHills}
        uniform float strength;
        void main(){
          vec3 d=normalize(ray),c=sampleSky(d,vec2(0.),false);
          if(!night){
            vec3 axis=normalize(vec3(.45,season==3?.37:.45,-1.));
            ${night?'':'c=daylight(c,d,axis,time);'}
            float r=distance(d,axis);
            float air=smoothstep(.13,.31,d.y)*smoothstep(.13,.54,dot(c,vec3(.3,.6,.1)));
            float glow=.33*exp(-r*5.5)+.58*exp(-r*19.)+.74*exp(-r*64.);
            c=mix(c,vec3(1.,.81,.396),min(.94,air*strength*glow));
            c=mix(c,vec3(1.,1.,.924),air*(1.-smoothstep(.022,.026,r)));
          }
          c=ridgeline(c,d,night);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    skyMesh.renderOrder=99;skyMesh.frustumCulled=false;scene.add(skyMesh);
    if(!compact&&Shushan.big){
      const park=yield* (SHUSHAN5&&typeof Dashu5Scene!=='undefined'?Dashu5Scene:DashuScene).assemble({scene,images,night,season,texture,owned,sun,uniforms,panorama,mobile,bark,basalt,soil,litter,moss});
      // Probe completed scenery, including trees planted after the low
      // forks. Do not keep a nest with a blocked arrival or departure.
      const nests=park.nests;
      for(let i=nests.length-1;i>=0;i--){
        const n=nests[i];
        const near=park.obstacles.filter(o=>abs(o.x-n.x)<12+o.r&&abs(o.z-n.z)<9+o.r);
        n.inward=nestPass(n,-1,near);
        n.outward=nestPass(n,1,near);
        if(n.inward==null||n.outward==null)nests.splice(i,1);
      }
      if(park.nests.length){
        if(!park.localBirds.includes(22))park.localBirds.push(22);
        Object.assign(park,nursery(park.nests,true));
      }
      return park;
    }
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
          vec3 skyColor=sampleSky(d,wave,true);
          vec3 color=skyColor;
          color=mix(color,night?vec3(.01,.046,.068):vec3(.065,.21,.17),smoothstep(.05,.54,-d.y)*.71);
          if(cameraPosition.y>8.&&d.x>.05&&p.x<120.){
            // Trace the reflected ray to the same skyline as the direct
            // view. Break up the reflected windows with capillary waves.
            float s=(236.-p.x)/d.x;
            vec2 uv=vec2(.5+(p.y+s*d.z)/530.,(3.76-s*d.y)/139.);
            uv+=wave*vec2(2.,1.25);
            vec4 towers=texture2D(cityMap,uv);
            color=mix(color,towers.rgb,step(0.,uv.x)*step(uv.x,1.)*towers.a*
              smoothstep(8.,20.,cameraPosition.y)*(night?.77:.59));
          }
          // Reflect the opposite park and the wind lanes without an
          // extra water render or a sharply cut straight shoreline.
          float shore=47.+4.*sin(.078*p.y)+1.7*cos(.142*p.y)+6.*sin(.029*p.y);
          float trees=1.-smoothstep(.5,5.8,shore-p.x+.6*a+.4*b);
          float above=smoothstep(10.,40.,cameraPosition.y);
          float band=.5+.1*sin(.83*p.x+.19*p.y+a*.4)+.07*cos(.18*p.y+.5*a);
          vec3 deep=night?vec3(.018,.042,.07):mix(vec3(.066,.131,.126),vec3(.12,.214,.221),band);
          color=mix(color,deep*(1.-.53*trees),above*(.33+.53*smoothstep(.06,.53,-d.y)));
          color+=smoothstep(1.98,2.87,a+b+c)*(night?.026:.068)*vec3(1.,.9,.67);
          // Fade into the surrounding panorama beyond both ends of the bay.
          float distant=max(smoothstep(136.,276.,abs(p.y)),smoothstep(116.,135.,p.x));
          distant=max(distant,(1.-smoothstep(8.,19.,p.x))*smoothstep(94.,140.,abs(p.y)));
          if(p.x< -270.)distant*=1.-smoothstep(.18,.55,-d.y);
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

    // A single texture covers the far suburbs. They sit behind real street
    // blocks, so that walking around the gallery changes the overlap.
    function skyline(){
      const sheet=document.createElement('canvas');
      sheet.width=mobile?2048:3072;sheet.height=sheet.width/4;
      const c=sheet.getContext('2d');
      c.scale(sheet.width/3072,sheet.height/768);
      let state=78256;
      const noise=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
      for(let row=0;row<4;row++){
        const base=621+row*49;
        const shadow=night?'#102338':'#657681';
        for(let x=0;x<3072;){
          const w=8+row*4+noise()*11,h=13+noise()*32+
            (21+noise()*32)*(.5+.5*sin(x*.013+row*1.7));
          const y=base-h;
          rect(shadow,x,y,w,768-y);
          rect(night?'#172b44':noise()<.44?'#a6b6b8':'#c2beb2',x,y,w*.65,768-y);
          rect(night?'#2a4057':'#eedcc9',x,y,w,2);
          if(noise()>.4)rect(shadow,x+w*.33,y-3,w*.38,3);
          for(let j=y+4;j<base;j+=3+row*.46){
            if(night){
              if(noise()<.74)rect(noise()<.65?'#ffce87':'#87c0dd',x+noise()*w,j,1+noise()*3,1.3);
            }else rect('#46545c72',x+.7,j,w*.62,1.65);
          }
          x+=w*(.48+noise()*.53);
        }
        c.globalCompositeOperation='source-atop';
        rect(night?'#21385568':'#dcd2c358',0,360,3072,408);
        c.globalCompositeOperation='source-over';
      }
      // Fade the high silhouettes into the same air as the panorama.
      const veil=c.createLinearGradient(0,440,0,767);
      veil.addColorStop(0,'transparent');veil.addColorStop(.77,'#ffffffd0');
      veil.addColorStop(.94,'#ffffffeb');veil.addColorStop(1,'transparent');
      const edges=c.createLinearGradient(0,0,3072,0);
      edges.addColorStop(.08,'transparent');edges.addColorStop(.22,'white');
      edges.addColorStop(.78,'white');edges.addColorStop(.92,'transparent');
      c.globalCompositeOperation='destination-in';
      for(const fade of [veil,edges]){c.fillStyle=fade;c.fillRect(0,0,3072,768)}
      const map=texture(sheet);map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
      const mesh=new T.Mesh(new T.PlaneGeometry(530,139,48,12),
        new T.MeshBasicMaterial({map,fog:false,transparent:true,depthWrite:false}));
      mesh.name='Shufeng Bay skyline';
      mesh.rotation.y=-Math.PI/2;mesh.position.set(236,65.5,0);
      mesh.renderOrder=-1;scene.add(mesh);
      return mesh;
    }
    const city=skyline();
    function waterfront(){
      let state=35747;
      const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      const shore=new T.Group();
      const coast=z=>47+4*sin(.078*z)+1.7*cos(.142*z)+6*sin(.029*z)+.7*sin(.53*z);
      const green=night?0x102335:[0x738451,0x536f48,0x996133,0x85928e][season];
      const turf=new T.Color(green),stone=new T.Color(night?0x435667:0xbaaf96);

      // Three facade strips and a roof strip. Windows keep their scale on
      // each elevation instead of stretching the same grid onto every roof.
      const sheet=document.createElement('canvas');
      sheet.width=512;sheet.height=512;
      const c=sheet.getContext('2d');
      const paint=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
      for(let style=0;style<3;style++){
        const u=128*style,office=style===2;
        paint(night?'#25334a':office?'#d8e6eb':'#ede8dd',u,0,128,512);
        for(let row=0;row<48;row++){
          const y=row*10.66;
          const lit=rand();
          paint(night?'#142334':'#4c535c82',u,y,128,1.3);
          for(let i=0;i<12;i++){
            const x=u+10.66*i;
            const light=night?(rand()<lit*.48?(rand()<.8?'#ffdc93':'#c8f2ff'):'#101e31'):
              office?(rand()<.7?'#799caf':'#92adbb'):rand()<.16?'#a7b8bc':'#566875';
            paint(light,x+1,y+2,office?10.3:6.5,office?8.2:5.8);
            if(!office&&i%3===style){
              paint(night?'#314357':'#f8f0e7',x+.5,y+6.5,9.7,2.2);
              paint('#16253c9c',x+.5,y+8.7,9.7,2);
            }
          }
        }
        if(office){
          const shine=c.createLinearGradient(u,0,u+128,0);
          shine.addColorStop(0,'#e0f7ff02');shine.addColorStop(.3,'#c8e4ff47');
          shine.addColorStop(.33,'#132e402a');shine.addColorStop(.8,'#163b511c');
          c.fillStyle=shine;c.fillRect(u,0,128,512);
        }
      }
      paint(night?'#354456':'#eedfcd',384,0,128,512);
      paint(night?'#253043':'#b4b5ad',389,18,118,476);
      for(let i=0;i<7;i++)paint('#4e576347',391,26+i*58,113,4);
      const map=texture(sheet);map.wrapS=map.wrapT=T.ClampToEdgeWrapping;

      // Bake the street network, gardens and cast shadows in plan view.
      const roads=document.createElement('canvas');
      roads.width=512;roads.height=1024;
      const grid=roads.getContext('2d');
      grid.scale(2,2);grid.translate(-24,256);
      grid.fillStyle='#dad7ce';grid.fillRect(24,-256,256,512);
      grid.fillStyle=night?'#1b2939':winter?'#a9b2af':'#52614f';grid.fillRect(68,-256,212,512);
      for(let i=0;i<1550;i++){
        grid.fillStyle=rand()<.55?'#162d302f':'#fff49e18';
        grid.fillRect(54+rand()*202,rand()*488-244,3+rand()*14,3+rand()*17);
      }
      function avenue(x,z,w,h){
        grid.fillStyle=night?'#354457':'#b8b5a7';grid.fillRect(x-.36,z-.36,w+.72,h+.72);
        grid.fillStyle=night?'#223042':'#616966';grid.fillRect(x,z,w,h);
        for(let i=0;i<max(w,h);i+=4){
          grid.fillStyle=night?(rand()<.52?'#ffce7b':'#e1ecf6'):(rand()<.4?'#c5c1b9':'#333e40');
          grid.fillRect(x+(w>h?i:rand()*w),z+(w>h?rand()*h:i),.65,.57);
        }
      }
      const lanes=[71,93,116,143,169,194,219,241];
      for(const x of lanes)avenue(x,-220,x===116?4:2,440);
      for(let z=-210;z<=210;z+=35)avenue(70,z,163,z===0?3.1:1.6);

      // Static boxes merged into one draw. Facades get separate UV ranges
      // for apartments and glass offices. Upper setbacks leave visible roofs.
      const vertices=[],colors=[],uvs=[],indices=[];
      const box=new T.BoxGeometry(),p=box.attributes.position,uv=box.attributes.uv;
      function block(x,y,z,w,h,d,tint,style){
        const base=vertices.length/3,shade=new T.Color(tint);
        for(let i=0;i<p.count;i++){
          const face=Math.floor(i/4),roof=face===2||face===3;
          const height=p.getY(i)+.5;
          vertices.push(x+w*p.getX(i),y+h*height,z+d*p.getZ(i));
          const sun=night?(roof?.83:.9):[1,.58,1.14,.4,.34,1.15][face];
          const light=sun*(y>1||roof?1:.46+.54*height);
          colors.push(shade.r*light,shade.g*light,shade.b*light);
          const span=roof?120:min(120,Math.round((face<2?d:w)*13));
          uvs.push(((roof?3:style)*128+4+uv.getX(i)*span)/512,
            .01+uv.getY(i)*(roof?.98:min(.98,h*(style===2?.017:.024))));
        }
        for(const id of box.index.array)indices.push(base+id);
      }
      // Match the same addresses at night regardless of how many windows are lit.
      state=37095;
      for(let lane=0;lane<7;lane++){
        const centre=(lanes[lane]+lanes[lane+1])/2+1;
        for(let j=-6;j<6;j++){
          const groupZ=j*35+18+1.8*sin(7*j+lane*2.2);
          const downtown=lane>=3&&abs(groupZ)<176;
          const cluster=.5+.33*cos((groupZ-17)*.051)+.17*cos(groupZ*.029+lane*.88);
          const office=downtown&&rand()<.06+.58*cluster;
          const high=office?8+rand()*15+cluster*19:2.2+lane*.68+rand()*(5+lane);
          const style=office?2:rand()<.45?1:0;
          const tint=Math.floor(rand()*4);
          const tone=night?0xffefd4:office?[0xe1f0fd,0xbad3dc,0xf5f0ef,0xdadbf9][tint]:
            [0xf7e8cf,0xbcd3d6,0xf7f4e8,0xb9ac9a][tint];
          const count=office?2:3;
          for(let i=0;i<count;i++){
            if(rand()<.13)continue;
            const x=centre+(rand()-.5)*(office?6:10),z=groupZ+(i-(count-1)*.5)*(office?14:10);
            const w=office?5+rand()*5:3+rand()*3,d=office?5+rand()*5:4+rand()*4;
            const h=high*(office?.43+rand()*.88:.55+rand()*.64);
            block(x,.35,z,w,h,d,tone,style);
            const design=(i*5+lane*2+j+36)%4;
            if(office){
              const head=design===1?.64:h*(.06+design*.03);
              block(x-.48,.4,z,w+2.4,h*.15,d+2.25,tone,1);
              // Recessed curtain wall or an off-centre core and mast.
              if(design===2||design===3){
                block(x-w*.45,.4,z+d*.38,w*.32,h*(design===3?1.24:.8),d*.32,0xeff2f1,2);
                block(x+w*.15,.37,z-d*.5,w*.38,h*.72,d*.29,0xeddcbc,1);
              }
              block(x,h+.28,z,w*.78,head,d*.82,tone,2);
              block(x,h+head+.26,z,w*.49,.82,d*.46,tone,0);
              if(h>31&&rand()>.4)block(x,h+head+.9,z,.19,3.4,.19,0xbbbbbb,0);
            }else{
              block(x-.3,h+.28,z-d*.16,w*.42,.52,d*.31,tone,style);
              const wing=design%2?1:-1;
              block(x+w*.5*wing,.36,z+d*.25,w*.32,h*.89,d*.39,tone,style);
              if(design!==2)block(x-w*.5*wing,.34,z-d*.21,w*.68,h*(.35+.12*design),d*.55,tone,style);
              if(design===2||design===1){
                const side=x>centre?-1:1;
                block(x+side*(w*.5+3.8),.4,z,4.5,1.48,d*1.09,0xc0c9d3,1);
              }
            }
            const dx=x-w*.5,dz=z-d*.5;
            grid.fillStyle='#0c21269c';grid.beginPath();grid.moveTo(dx,dz);
            grid.lineTo(dx-h*.56,dz+h*.32);grid.lineTo(dx-h*.56,dz+d+h*.32);
            grid.lineTo(dx+w-h*.56,dz+d+h*.32);grid.lineTo(dx+w,dz+d);grid.fill();
          }
        }
      }
      const blocks=new T.BufferGeometry();
      blocks.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      blocks.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      blocks.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));blocks.setIndex(indices);
      const material=new T.MeshBasicMaterial({map,vertexColors:true,fog:false,transparent:true});
      const blockMesh=new T.Mesh(blocks,material);
      blockMesh.name='Shufeng Bay waterfront';shore.add(blockMesh);

      // The first ten metres follow the shoreline. Inland grid lines
      // remain straight so that buildings sit squarely on the streets.
      const lanesX=[0,.8,1.1,4,5,5.2,5.5,6.9,7.1,7.4,9];
      const park=new T.PlaneGeometry(1,1,lanesX.length+19,124),shade=[];
      const ground=texture(roads);ground.wrapS=ground.wrapT=T.ClampToEdgeWrapping;
      for(let j=0;j<=124;j++){
        const z=4*j-248,offset=coast(z);
        for(let i=0;i<lanesX.length+20;i++){
          const x=i<lanesX.length?offset+lanesX[i]:i===lanesX.length?67:70+9*(i-lanesX.length-1);
          const edge=i<=1||i===5||i===8,path=i===6||i===7;
          const color=edge||path?stone.clone().multiplyScalar(path?.68:.92):
            i<=lanesX.length?turf.clone().multiplyScalar(.77+.34*rand()):new T.Color(0xffffff);
          shade.push(color.r,color.g,color.b,1-blend((abs(z)-189)/59));
          const at=j*(lanesX.length+20)+i;
          park.attributes.position.setXYZ(at,x,i===0?-.32:i<=2?.24:.48,z);
          park.attributes.uv.setXY(at,(x-24)/256,.5-z/512);
        }
      }
      park.setAttribute('color',new T.Float32BufferAttribute(shade,4));
      const land=new T.Mesh(park,new T.MeshBasicMaterial({map:ground,vertexColors:true,fog:false,transparent:true}));
      land.name='Shufeng Bay park';shore.add(land);

      // Bake one small crown sprite. Clustered lobes and a shaded base
      // replace polygonal balls across the lake at two triangles per tree.
      const leaf=document.createElement('canvas');leaf.width=leaf.height=128;
      const brush=leaf.getContext('2d');
      for(let i=0;i<420;i++){
        const a=rand()*Math.PI*2,r=Math.sqrt(rand())*49;
        const x=64+cos(a)*r,y=64+sin(a)*r;
        const l=Math.round((.66+rand()*.38)*(.65+.56*(1-y/128))*255);
        brush.fillStyle='rgb('+l+','+l+','+l+')';brush.beginPath();
        brush.arc(x,y,2+rand()*10,0,Math.PI*2);brush.fill();
      }
      const foliage=texture(leaf);
      const trees=new T.InstancedMesh(new T.PlaneGeometry(1,1),
        new T.MeshBasicMaterial({map:foliage,transparent:true,fog:false,alphaTest:.44}),2650);
      const matrix=new T.Matrix4();
      for(let i=0;i<trees.count;i++){
        const z=(rand()-.5)*399,r=i<585?.6+rand()*.98:.86+rand()*1.66;
        const x=i<585?coast(z)+1.4+rand()*3:i<1430?coast(z)+8+rand()*12:
          lanes[Math.floor(rand()*7)]+3+rand()*3.6;
        matrix.makeRotationY(-Math.PI/2-Math.atan2(z,x+57)*.7);
        matrix.scale(new V(2*r,r*(1.83+rand()),1)).setPosition(x,.5+r,z);
        trees.setMatrixAt(i,matrix);trees.setColorAt(i,turf.clone().multiplyScalar(.62+rand()*1.39));
        grid.fillStyle='#07211c52';grid.fillRect(x-1.55*r,z-r*.7,r*1.92,1.72*r);
      }
      shore.add(trees);scene.add(shore);
      return shore;
    }
    const district=waterfront();
    for(const part of [city,...district.children]){
      part.frustumCulled=false;
      part.material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 bayPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n bayPoint=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n'+bayDepth);
        // Radial atmospheric perspective, independent of which way the
        // camera is facing. More haze in the low streets than on the crowns.
        shader.uniforms.bayHaze={value:new T.Color(night?0x233855:winter?0xcad4df:0xc2bfb6)};
        shader.fragmentShader='uniform vec3 bayHaze; varying vec3 bayPoint;\n'+shader.fragmentShader.replace(
          '#include <opaque_fragment>',`
            float distanceHaze=smoothstep(90.,395.,length(bayPoint));
            float street=1.-smoothstep(1.,32.,cameraPosition.y+bayPoint.y);
            outgoingLight=mix(outgoingLight,bayHaze,
              .038+.44*distanceHaze+.134*street*distanceHaze);
            #include <opaque_fragment>
          `);
      };
    }

    uniforms.cityMap={value:city.material.map};
    yield 74;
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
      if(ix===0&&iz%32===0)yield 75;
      const x=xs[ix],z=zs[iz],k=(iz*(gw+1)+ix)*3;
      positions[k]=x;positions[k+1]=landFloor(x,z);positions[k+2]=z;
      const margin=section(x,z,paving,k)?.d??100;
      if(!compact&&gates?.near(x,z)&&margin>3.5)gates.pave(x,z,paving,k);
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
    yield 76;
    // Preserve the original trees and perches independent of grid resolution.
    seed=2351202774;
    g.computeVertexNormals();
    const pos=g.attributes.position;
    const mat=new T.MeshLambertMaterial({map:soil,vertexColors:true});
    mat.extensions={derivatives:true};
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
        // Displace the broken canopy shadows at landscape scale to avoid a
        // repeating diamond pattern on broad clearings and lakeside paths.
        vec2 fleck=p+vec2(3.2*sin(.22*p.y+.081*p.x),4.1*cos(.177*p.x-.13*p.y));
        float shaftLight=.49+.139*sin(fleck.x*.95+fleck.y*1.2)+.18*sin(fleck.y*.68+sin(fleck.x*1.03)*4.)+.11*sin(.21*p.x+.31*p.y);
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
        #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
        float footprint=max(fwidth(slab.x),fwidth(slab.y));
        #else
        float footprint=clamp(length(vViewPosition)*.002,0.,1.);
        #endif
        if(way.z>.99 && verge<1.76 && worldY>1.4 && worldY<${(peak-.01).toFixed(2)}){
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
          float blendIn=smoothstep(1.4,2.3,worldY)*(1.-smoothstep(${(peak-.4).toFixed(2)},${(peak-.01).toFixed(2)},worldY));
          floorColor=mix(floorColor,stone,blendIn*(1.-smoothstep(1.69,1.76,verge)));
        }
        float light=(.61+sun*.66)*contact;
        light=mix(light,(.72+.13*mossy.g)*contact,sm);
        if(season==2){
          vec3 fallen=leaf*vec3(1.34,.87,.31)+vec3(.031,.009,.001);
          floorColor=mix(floorColor,fallen,edge*(.89-.68*sm));
        }
        if(season==3){
          vec3 snow=vec3(.61,.74,.88)*(.74+.18*vColor.b+.31*mossy.g+.17*leaf.r);
          float snowLine=vColor.r+.16*vColor.b+.12*sin(1.3*p.y+.4*p.x)+.22*leaf.r+.1*grain;
          float amount=smoothstep(.244,.75,snowLine)*(1.-.27*sm);
          floorColor=mix(floorColor*vec3(.92,.96,1.14),snow,amount);
          light=(.78+.23*shaftLight)*(.66+.34*contact);
        }
        ${!compact&&gates?gates.pavingShader:''}
        diffuseColor.rgb*=floorColor*light;
      `);
    };
    const ambient=new Float32Array(pos.count).fill(1);
    g.setAttribute('shade',new T.BufferAttribute(ambient,1));
    // Static batches are authored directly in world coordinates. A long
    // footbridge or a flat patch of terrain fits its box much more tightly
    // than its sphere. Cache the result for unchanged views, including the
    // settings panel, and always use the actual render camera for portraits.
    const patches=[];
    function patch(mesh,bounds){
      if(!mobile)return;
      mesh.matrixAutoUpdate=false;
      mesh.matrixWorldAutoUpdate=false;
      patches.push({mesh,bounds});
    }
    function ground(geometry){
      const mesh=new T.Mesh(geometry,mat);
      mesh.receiveShadow=true;scene.add(mesh);patch(mesh,geometry.boundingBox);
    }
    if(!mobile)ground(g);
    else{
      // Partition indices only. Normals and all five vertex attributes are
      // shared across patches to keep the slopes and contact shade seamless.
      const w=gw,h=gh;
      const side=48,point=new V();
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
        cell.boundingBox=bounds;cell.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
        ground(cell);
      }
    }
    yield 77;
    const ridge=yield* Ridge.assemble(scene,images,night,obstacles,occluders,{basalt,bark,season,patch:mobile?patch:null});
    yield 78;
    const tree=[],hill=[];
    anchors={...ridge,tree,hill,owls:{},forest:[]};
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
    const mainLimbs={p:[],uv:[],ix:[]},forkTiles=new Map();
    // Draw hollow cups from interwoven stems in the existing wood batch.
    // Independent draws never move trees, photo contacts or plant colliders.
    // All cup details share one local scale. Keep the adult at its own
    // species length, with its feet on the rim and bill over the first gape.
    const nests=anchors.nests=[],cupScale=.62;
    let nestSeed=compact?70853:(Math.random()*4294967296)>>>0;
    const drawNest=()=>((nestSeed=(Math.imul(nestSeed,1664525)+1013904223)>>>0)/4294967296);
    let forks=0;
    function forkNest(knot,seat,pivot){
      forks++;
      const chance=winter?.09:autumn?.15:summer?.27:.34;
      // Keep a pair of low, observable forks on the spring/summer walk.
      const low=(spring||summer)&&nests.length<2;
      if(nests.length>=6||drawNest()>=chance&&!(low&&forks>=3+2*nests.length))return;
      const p=knot.clone().lerp(seat,.24);
      if(low){
        p.y=floor(p.x,p.z)+(nests.length?1.22:.99);
        const base=new V(pivot.x,p.y-.29,pivot.z);
        knot=new V(knot.x,p.y-.08,knot.z);
        branch(base,knot,.06,.78);
        branch(knot,p,.038,.83);
      }else p.y+=.052;
      p.brood=spring||summer?['eggs','young','empty','eggs','empty','young'][nests.length]:'empty';
      nests.push(p);
      const axis=seat.clone().sub(knot);axis.y=0;axis.normalize();
      const cross=new V(-axis.z,0,axis.x);
      for(const side of [-1,1]){
        const tip=p.clone().addScaledVector(axis,.29).addScaledVector(cross,.16*side);
        tip.y+=.085;
        branch(knot,tip,.025,.8);
      }
      const r=p.radius=.108+.014*drawNest();
      for(let row=0;row<9;row++){
        const phase=drawNest()*6.28;
        const rim=r*(.39+.61*Math.sqrt(row/8));
        for(let j=0;j<12;j++){
          const angle=phase+j*Math.PI/6;
          const end=(a,off)=>new V(p.x+cos(a)*rim+off*cupScale,p.y+cupScale*(.016*row+.043*drawNest()),p.z+sin(a)*rim);
          branch(end(angle-.045,0),end(angle+.61,(drawNest()-.48)*.037),cupScale*(.008+drawNest()*.01),1.25+2.65*drawNest());
        }
      }
      for(let i=0;i<16;i++){
        const a=i*2.4;
        branch(new V(p.x-r*.55*cos(a),p.y+.02*cupScale,p.z-r*.55*sin(a)),
          new V(p.x+r*.92*cos(a+.3),p.y+.037*cupScale,p.z+r*.92*sin(a+.3)),.012*cupScale,1.04);
      }
    }

    function perchLimb(pivot,knot,seat,tip,sides=12,batch=mainLimbs){
      if(knot.distanceTo(seat)>.85)forkNest(knot,seat,pivot);
      const axis=seat.clone().sub(knot);axis.y=0;axis.normalize();
      const heel=seat.clone().addScaledVector(axis,-.19);heel.y-=.004;
      const toe=seat.clone().addScaledVector(axis,.18);toe.y+=.003;
      limb([pivot,knot,heel,seat,toe,tip],[.113,.073,.043,.039,.036,.014],rnd,sides,batch);
    }
    function limb(nodes,sizes,random=rnd,sides=12,limbs=mainLimbs){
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
    let crownRoot;
    // Keep the stem positions until the day flock has picked its refuges.
    const groveForks=[];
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
      // Keep a narrow break in the canopy along the bearing of the
      // south temple. From below the tower the tree line still screens it.
      if(!seat&&z>8&&z<156&&Math.abs(x+62+.065*z)<15){
        const k=blend((15-abs(x+62+.065*z))/7);
        h+=k*(min(h,max(2.7,(84-.335*z-y)*.78))-h);
      }
      // A lower belt of trees on the exposed south bend keeps isolated
      // crowns from rising through the distant canopy above the temple.
      if(!seat&&z>108&&z<150&&x< -90&&x> -187){
        const k=blend((z-108)/10)*blend((150-z)/12)*blend((-x-90)/20)*blend((187+x)/16);
        h+=k*(min(h,max(3.5,25-y))-h);
      }
      const mid=new V(x+(rnd()-.5)*.48,y+h*.45,z+(rnd()-.5)*.5);
      if(!night&&!compact)groveForks.push(mid);
      const top=new V(mid.x+rnd()-.5,y+h*.87,mid.z+rnd()-.5);
      if(x===-5.9&&z===3)crownRoot=mid.clone().lerp(top,.12);
      const deep=hypot(x,z)>38;
      const deciduous=sin(x*1.67+z*3.9)>.08||!!seat;
      const flowering=spring&&deciduous&&(abs(x)>4&&x<0||cos(x*1.5+z)>.15);
      const bole=base.clone().lerp(mid,.49);
      plantStem(base,r);
      branch(base,mid,r);branch(mid,top,r*.63);rootFlare(x,z,r);
      const dy=mid.y-base.y;
      obstacles.push({x,z,r:r*1.14,top:top.y,bark:seat?[bole.x,bole.y,bole.z,r*(1-.49*.38),
        (mid.x-base.x)/dy,(mid.z-base.z)/dy,-.38*r/dy,8]:null});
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
      return mid;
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
    yield 78;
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
    // Feet and vegetation share anchors. Keep this stream independent of
    // the seeded trail, room actors and season-dependent foliage density.
    const small=[],plumes=[];
    function pair(id,key,points,phase,stay,beat,duration,size){
      small.push({id,key,points,phase,stay,beat,duration,size,advance:0});
    }
    if(!night){
      const y=floor(-5.9,3)+5.87;
      const joint=new V(-3.48,y-.22,3.23);
      branch(crownRoot,joint,.073,.83);
      const seats=[];
      for(let j=0;j<2;j++){
        const a=new V(-2.96,y+j*.36,3.36-j*.37),end=new V(-1.12,y+j*.36,3.36-j*.37);
        branch(joint,a,.04,.94);
        branch(a,end,.017,1.18);
        for(const k of [0,.49,1]){
          const p=a.clone().lerp(end,k),tip=p.clone().add(new V(.17,.16+.09*j,-.17));
          branch(p,tip,.008,1.3);
          if(!winter)for(let i=0;i<11;i++){
            const l=.1+.054*cos(i*1.7+k),v=tip.clone().lerp(p,i*.073);
            add(leaves,v.x,v.y,v.z,l*.51,l*1.41,l,1.2+i*.22,i*2.39+k,i-3,.95+.58*sin(i*4.8));
          }
        }
        seats.push([.27,.69,1.18,1.56].map(d=>[a.x+d,a.y+.015,a.z]));
      }
      pair(224,'crown-red',[...seats[0].slice(0,2),...seats[1].slice(0,2).reverse()],0,4.9,.122,.65,.97);
      pair(3,'crown-eye',[...seats[0].slice(2),...seats[1].slice(2).reverse()],.74,6.4,.136,.8,.98);
      const stalks=[];
      for(let j=0;j<12;j++){
        const z=16.85+.212*j+.042*sin(j*3.8),x=bank(z)-.22+.15*sin(j*2);
        const foot=new V(x,soilY(x,z)-.08,z-.12*cos(j*2));
        const fork=new V(x-.19,1.48+.19*sin(j*4.6)+.13*cos(j*2),z+.038);
        const plume=fork.clone().add(new V(-.137,.24+.096*cos(j*4),.104*sin(j*2)));
        branch(foot,fork,.009,2.4);branch(fork,plume,.006,3.1);
        for(let k=0;k<6;k++){
          const p=foot.clone().lerp(fork,.24+.135*k),sign=k%2?1:-1;
          add(leaves,p.x,p.y,p.z,.034,.32+.17*sin(k+j*1.6),.22,sign*(.91+.3*cos(j*2+k)),.28*cos(j),-.16,1.13);
        }
        for(let k=0;k<15;k++){
          const lean=.38*sin(j*2.8)+.31*cos(k*2.4);
          const p=plume.clone().lerp(fork,.02*k);
          add(plumes,p.x,p.y,p.z,.021,.21-.005*k+.034*cos(j+k),.044,lean,k*2.39,.36+.3*sin(k),1.38+.31*sin(k*5));
        }
        const end=fork.clone().add(new V(-.11,.012,.068));
        branch(fork,end,.008,2.8);
        add(leaves,end.x,end.y,end.z,.031,.23,.24,1.88,.3,-.36,1.24);
        stalks.push([fork.x-.078,fork.y+.009,fork.z+.048]);
      }
      pair(245,'reed-a',stalks.slice(2,6),0,5.3,.157,.85,1.02);
      pair(245,'reed-b',stalks.slice(7,11),1.6,7.3,.174,.87,.96);
    }
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function thicket(t,viewer,emit){
      for(const a of small){
        const {id,key,points,phase,stay,beat,duration,size}=a;
        const time=t+phase+a.advance,cycle=stay+duration,n=Math.floor(time/cycle),u=time-n*cycle;
        const start=n%2?2:0,dir=n%2?-1:1;
        // Two quick hops with a scanning pause, then a short flight.
        const quiet=calm&&!Wildlife.shared;
        const out=(u-.51)/beat,home=(u-stay*.65)/beat;
        const first=quiet?0:Math.min(1,Math.max(0,out)),back=quiet?0:Math.min(1,Math.max(0,home));
        const lift=4*(first*(1-first)+back*(1-back));
        const step=first-back,from=points[start],next=points[start+1],to=points[2-start];
        // Step sideways on the way back. Never mirror the bird at the apex.
        const face=-dir;
        let p;
        if(u>=stay){
          const trip={from,to,start:t-(u-stay),duration,type:'flight',rate:Wildlife.routePace(id),
            height:.36,bend:.17,departFace:-dir};
          p=Wildlife.sample(id,t,{id,at:from,phase,trip,size,face:dir});
        }else{
          const [x,y,z]=from.map((v,i)=>v+(next[i]-v)*step);
          // A short probe and a head turn in between the two real contacts.
          const rest=quiet?0:blend((u-.51-beat)/.17)*blend((stay*.65-u)/.17);
          const v=(u-.51-beat)%(beat*8);
          const tilt=rest&&v<beat*2?.24*rest*sin(Math.PI*v/(beat*2))**2:0;
          const scan=rest*blend((v/beat-3)/.9)*blend((6.45-v/beat)/1.1);
          p={x,y:y+.067*lift,z,mode:'rest',wing:-1,air:0,size,face,flip:face!==Wildlife.facing(id),
            poseX:1,poseY:1,tilt:-Wildlife.facing(id)*tilt,
            action:{stage:lift>.02?'跳枝':tilt>.1?'探啄':'停栖',scan,
              hop:quiet?null:Wildlife.branchHop(out)||Wildlife.branchHop(home)}};
        }
        emit(id,p,key);
      }
    }
    function flushSmall(key,t,emit){
      const a=small.find(b=>b.key===key);
      if(!a||Wildlife.shared)return false;
      const cycle=a.stay+a.duration,time=t+a.phase+a.advance,n=Math.floor(time/cycle),u=time-n*cycle;
      if(u>=a.stay)return false;
      // Finish any current hop before pushing off.
      if(u>.51&&u<.51+a.beat||u>a.stay*.65&&u<a.stay*.65+a.beat)return false;
      a.advance+=u>.51&&u<a.stay*.65?a.stay*.65-u:a.stay-u;
      emit?.('wings',a.id,...a.points[n%2?2:0]);
      return true;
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
    yield 79;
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
    function tiles(list,span,geometry,material,cast=false,offset=0){
      const cells=new Map();
      for(const item of list){
        const p=item[0].elements,key=100*Math.floor(p[12]/span+offset)+Math.floor(p[14]/span+offset);
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(item);
      }
      return Array.from(cells.values(),data=>{
        const mesh=batch(data,geometry,material,cast);
        // InstancedMesh's incremental sphere union depends on plant order.
        // Bound all transformed geometry, including tilted roots and leaves.
        mesh.matrixAutoUpdate=false;
        mesh.computeBoundingBox();
        mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere());
        patch(mesh,mesh.boundingBox);
        return mesh;
      });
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
    yield 79;
    for(const {x,z,r} of obstacles)shadeBase(x,z,r);
    const cylinder=new T.CylinderGeometry(.62,1,1,8,1,true);
    cylinder.attributes.uv.array.forEach((v,i,a)=>{if(i%2)a[i]*=2.75});
    const wood=new T.MeshLambertMaterial({map:bark,color:0xd1c8b6});
    // A low stand on the lake margin. The points are physical contacts,
    // measured east, south (relative to the stop) and up. Signed scale
    // controls the first facing. Leave gaps through to the water behind.
    const roostSeats=[];
    // Use the south lake flock's own escape branches and the actual cap and shoal.
    const stake=[-16,1.545,91],shallows=[-4.95,-.265,100.85];
    if(!night){
      const shore=stations[3].z,stems=[];
      for(const list of [fronds,crowns]){
        for(let i=list.length-1;i>=0;i--){
          const m=list[i][0].elements;
          // A low gap in the verge opens onto the thrush's feeding strip.
          // Thin only the understory, leaving the crown and seed sequence intact.
          const verge=m[14]>-5.8&&m[14]<3&&abs(m[12]-(1.53-.075*(m[14]+4.55)))<1.3&&
            m[13]<floor(m[12],m[14])+1.1;
          if(verge||m[12]>9&&abs(m[14]-shore)<4)list.splice(i,1);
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
    // Place extra forks without shifting the seeded planting stream.
    function perchFork(stem,dx,dz,rise){
      const end=stem.clone().add(new V(dx,rise,dz));
      const tip=end.clone().add(new V(dx*.33,.19,dz*.33));
      const saved=seed;
      // Nearby feeding flocks use the same culling as the surrounding grove.
      const cell=Math.floor(stem.x/110)*64+Math.floor(stem.z/110);
      if(mobile&&!forkTiles.has(cell))forkTiles.set(cell,{p:[],uv:[],ix:[]});
      perchLimb(stem,stem.clone().lerp(end,.52),end,tip,6,forkTiles.get(cell));
      seed=saved;
      return [end.x,end.y+.033,end.z];
    }
    // At each new stop there are two independent landing pairs. The perch
    // meshes have a level grip at the feet and a separate branch farther
    // along the edge of the clearing for manual flight practice.
    function stopPerch(stop,distance,side,delta,height,climb=false){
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
      // Clear the bends that were added after these landing pairs. The
      // whole tree including its roots moves, preserving the branch contact.
      if(stop===4&&road(base.x,base.z)<2.4)base.x+=.93;
      if(stop===9&&gates&&gates.trail(base.x,base.z)<1.3)base.x+=base.x< -47?-1.65:1.63;
      if(stop===23&&base.x< -190)base.x+=1.4;
      if(stop===8||stop===12||stop===16){
        const centre=ridgePath(base.x);
        if(abs(base.z-centre)<1.2)base.z=centre+(base.z<centre?-1.2:1.2);
      }
      base.y=floor(base.x,base.z)-.2;
      const seat=new V(x,floor(x,z)+height-.039,z);
      const stem=new V(base.x,seat.y-.34,base.z);
      if(!night&&!compact)groveForks.push(stem);
      const crown=stem.clone().add(new V(dx*.55,4+detail()*2.3,dz*.55));
      plantStem(base,.2);
      branch(base,stem,.20,.76);branch(stem,crown,.155,.87);rootFlare(base.x,base.z,.2);
      obstacles.push({x:base.x,z:base.z,r:.25});
      const knot=stem.clone().lerp(seat,.43);
      const axis=seat.clone().sub(knot).normalize();
      const end=seat.clone().addScaledVector(axis,.51);end.y+=.19;
      perchLimb(stem,knot,seat,end);
      // Outward forks on the established forest trees. No new trunks in
      // the footpath, and a separate route from the permanent local flock.
      if(!compact&&!night&&[8,9,12,13,14,16,17,18].includes(stop))
        anchors.forest.push(perchFork(stem,1.26*dx,1.26*dz,.68));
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
      if(climb||stop===5&&distance>9&&distance<11&&!night){
        const p=base.clone().lerp(stem,.74),r=.2*(1-.74*.38);
        const a=Math.atan2(st.z-p.z,st.x-p.x)+(side>0?.97:-.97);
        const profile=[p.x,p.y,p.z,r,0,0,-.076/(stem.y-base.y),8];
        return Object.assign([p.x+r*cos(a),p.y,p.z+r*sin(a)],{trunk:[p.x,p.z],bole:r,profile});
      }
      return [x,seat.y+.039,z];
    }
    for(const stop of [4,5,6]){
      const id=[10,23,19][stop-4];
      // The lookout moved to the east railing. Place its songbird on a
      // downhill tree's upper bough, level with the deck and left of the bay.
      const home=stop===5?stopPerch(5,14.4,-1.52,-2.42,peak+.62-floor(-33.6,-1.52)):
        stopPerch(stop,6.5,0,-2.04,stop===4?1.98:1.95);
      const refuge=stopPerch(stop,8.3,3.05,2.1,2.62);
      if(!night)roostSeats.push({id,stop,home,refuge,size:1,face:1});
      if(!night){
        const home=stopPerch(stop,9.3,stop===5?6:-4.1,stop===5?1.8:-1.82,2.65);
        const refuge=stopPerch(stop,10.5,stop===5?-6:stop===6?.4:-.88,stop===5?-1.85:1.85,3.44);
        roostSeats.push({id:stop===5?11:stop===4?19:10,stop,home,refuge,size:.95,face:-1});
      }
    }
    // A short flight stays within one stand. Each point is a physical
    // branch, including the unoccupied escape perches behind the first row.
    function owlStand(stop,home,refuge){
      anchors.owls[stop]=[home,refuge,
        stopPerch(stop,11.6,5.8,1.86,3.65),stopPerch(stop,12.2,-6.7,-1.78,3.22),
        stopPerch(stop,5.5,-7.1,-1.86,3.7),stopPerch(stop,3.8,7.6,1.92,2.89)];
    }
    // Keep the shared detail stream where the old planting left it.
    const savedDetail=detailSeed,savedSeed=seed;
    for(const stop of [7,8,9]){
      const id=night?29:[0,10,11][stop-7];
      const home=stop===7?stopPerch(7,3.4,8.2,-1.82,1.95):stopPerch(stop,5.2,2.2,2.02,1.95,id===11);
      const refuge=stop===7?stopPerch(7,5.4,-8.4,-1.9,2.62):stopPerch(stop,7.6,-2.5,-1.9,2.62,id===11);
      if(stop===7){
        roostSeats.push({id,stop,home:night?shallows:stake,refuge:home,size:1,face:-1,waterside:true});
        if(!night)roostSeats.push({id:6,stop,home:shallows,refuge,size:1,face:-1,waterside:true});
      }else if(!night)roostSeats.push({id,stop,home,refuge,size:1,face:1});
      if(night&&stop===8)owlStand(stop,home,refuge);
      if(!night){
        const home=stop===7?stopPerch(7,7.4,11.5,1.8,2.55):stopPerch(stop,8.4,stop===8?-3.4:3.1,-1.84,2.55);
        const refuge=stop===7?stopPerch(7,9.4,-11.5,-1.9,2.8):stopPerch(stop,10.4,stop===8?4.2:-1.7,1.9,3.0);
        roostSeats.push({id:stop===7?1:stop===8?23:19,stop,home,refuge,size:.95,face:-1});
      }
    }
    // At night only the upper pavilion and interior ridge hold fixed owls.
    for(const stop of [10,12,13,14,15,16,17,18,19]){
      const ids=[10,19,23,10,19,23,10,19,10];
      const id=ids[stop===10?0:stop===12?1:stop-11];
      const home=stopPerch(stop,7.0,stop%2?2.4:-2.2,-1.9,2.05);
      const refuge=stopPerch(stop,9.2,stop%2?-2.8:2.9,2.0,2.55);
      if(night&&stop===13)owlStand(stop,home,refuge);
      if(!night||[10,16,17].includes(stop))roostSeats.push({id:night?(stop===16?27:28):id,stop,home,refuge,size:.96,face:1});
      if(!night){
        const second=stopPerch(stop,8.2,stop%2?-3.8:3.7,1.86,2.4);
        const secondRef=stopPerch(stop,10.6,stop%2?3.9:-3.9,-1.8,2.7);
        roostSeats.push({id:stop%2?19:10,stop,home:second,refuge:secondRef,size:.92,face:-1});
      }
    }
    if(west&&!compact)west.birds({roostSeats,stopPerch,night});
    // Keep trunks clear of the gate opening and the approach to each arch.
    if(gates&&!compact)for(const stop of [22,23,24]){
      const home=stopPerch(stop,19.4,-3.9,-2,2.19);
      const refuge=stopPerch(stop,25.5,4.6,1.8,2.8);
      if(!night)roostSeats.push({id:[19,10,23][stop-22],stop,home,refuge,size:1,face:1});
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
    yield 80;
    if(westBound()<-64){
      const home=stopPerch(5,-15.8,2.1,2.35,1.74);
      const refuge=stopPerch(5,-22.7,-5.6,-1.9,2.63);
      if(!night)roostSeats.push({id:10,stop:5,home,refuge,size:1,face:1,west:true});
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
          const frost=winter&&z>285&&x> -140;
          verts.push(x,min(y,edge+4),z);
          const l=.55+.25*rnd()+.085*ripple;
          rgb.push(...(frost?[1.92*l,2.16*l,3.3*l]:[base.r*l,base.g*l,base.b*l]));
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
    // Center the inner forest grid on the trail, so the near trunks don't
    // split across four cells at the origin on the north-gate approach.
    const trees=mobile?tiles(trunks,28,cylinder,wood,true,.5):tiles(trunks,30,cylinder,wood,true);
    trunks.length=0;
    occluders.push(...trees);
    function submitLimbs(limbs=mainLimbs){
      if(!limbs.ix.length)return;
      const branches=new T.BufferGeometry();
      branches.setAttribute('position',new T.Float32BufferAttribute(limbs.p,3));
      branches.setAttribute('uv',new T.Float32BufferAttribute(limbs.uv,2));
      branches.setIndex(limbs.ix);branches.computeVertexNormals();
      const seats=new T.Mesh(branches,wood);
      if(limbs!==mainLimbs){branches.computeBoundingBox();patch(seats,branches.boundingBox)}
      seats.castShadow=seats.receiveShadow=true;
      scene.add(seats);occluders.push(seats);
      limbs.p.length=limbs.uv.length=limbs.ix.length=0;
    }
    submitLimbs();
    // A single batch sends the entire grove's small branches even from
    // the new entrances. Share the same geometry and cull by grove.
    if(mobile)tiles(twigs,60,cylinder,wood);
    else batch(twigs,cylinder,wood);
    if(leaves.length){
      const blade=new T.BufferGeometry();
      blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.4,.26,.03,0,.41,.075,.45,.26,.03,-.35,.65,-.04,.31,.65,-.04,0,1,-.13],3));
      const vein=[.35,.62,1.61,.73,.78,.9,1.47];
      blade.setAttribute('color',new T.Float32BufferAttribute(vein.flatMap(f=>[f,f,f*.78]),3));
      blade.setIndex([0,2,1,0,3,2,1,2,4,2,3,5,4,2,6,2,5,6]);
      blade.computeVertexNormals();
      if(plumes.length)batch(plumes,blade,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,color:0xe7bf8a,emissive:0x39220b}));
      batch(leaves,blade,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,color:autumn?0xd47d21:spring?0xa8bc54:0x799134,emissive:night?0:autumn?0x431800:0x192508}));
    }
    // ── 扩建区：西峰、北岭与南湖的植被 ─────────────────────────────
    // Keep the original seed stream untouched until this point so every old
    // perch, tree and clearing stays at exactly the same place.
    {
      const fresh=(x,z)=>x<-80||z>64||z<-64;
      const atNewStop=(x,z,r=4.8)=>stations.slice(7).some(s=>hypot(x-s.x,z-s.z)<r);
      const gateClear=(x,z)=>!compact&&(gates?.near(x,z)&&gates.clear(x,z)||west?.near(x,z)&&west.clear(x,z));
      const freshGround=(x,z,margin)=>fresh(x,z)&&x<bank(z)-margin&&x>-209&&abs(z)<138&&!gateClear(x,z);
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
      const outerGround=(x,z,margin)=>!gateClear(x,z)&&!(temple?.near(x,z)&&(temple.clear(x,z)||templeTrail(x,z)<2.5))&&
        (x<-210||abs(z)>140)&&x<bank(z)-margin&&x>-498&&abs(z)<297;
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
        if(gateClear(x,z)||trail(x,z)<2.75||obstacles.some(o=>(o.x-x)**2+(o.z-z)**2<(3.4+o.r)**2))continue;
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
    // Sun-facing banks above the falls and lake. Low woody growth fills
    // steep cuts without new trunk obstacles, textures or per-frame work.
    // Reuse the forest batches, leaving the tower and bird sightlines clear.
    if(!compact){
      const saved=seed;
      seed=231567;
      for(let j=0;j<2020;j++){
        const southBank=j>=1690;
        const x=southBank?-195+rnd()*95:-100+rnd()*87,z=southBank?112+rnd()*35:-96+rnd()*178;
        if(x< -51&&abs(z)<43||x> -22&&abs(z)<31||trail(x,z)<2.65||
          noPlant(x,z)||x< -34&&abs(z)<10||lakeD(x,z)<1.07)continue;
        const y=soilY(x,z);
        if(y<6||y>peak-2||!clearSight(x,z,3.4))continue;
        const dx=soilY(x+1,z)-soilY(x-1,z),dz=soilY(x,z+1)-soilY(x,z-1);
        const grade=hypot(dx,dz);
        if(grade<1.65)continue;
        const size=4.2+3.1*rnd(),face=Math.atan2(dx,dz);
        for(let a=0;a<3;a++)
          add(crowns,x,y-.16*size,z,size*(1.05+rnd()*.44),size,1,
            -.26-.45*rnd(),face+(a-1)*1.15,.36*rnd()-.18,.62+rnd()*.46);
      }
      seed=saved;
    }
    yield 80;
    const extraSeats=[],verges=[];
    let wetland;
    if(west&&!compact){
      const saved=seed;seed=812061;
      wetland=west.create({T,scene,water:water.material,night,season,owned,obstacles,occluders,
        grow,bush,soilY,mobile,twig:perchFork,extraSeats,verges});
      seed=saved;
    }
    if(gates&&!compact){
      const saved=seed;seed=648321;
      gates.create({T,scene,night,season,owned,obstacles,occluders,grow,bush,soilY});
      seed=saved;
    }
    if(!night&&!compact){
      if(gates)for(const index of [22,23,24]){
        const {x,z}=cycleBay(index,Math.random()<.5?-1:1);
        verges.push({kind:'cycle',point:[x,0,z]});
      }
      verges.push(...ridge.restPoints);
      extraSeats.push(...sparrowFlocks(verges,groveForks,soilY,perchFork,obstacles));
      groveForks.length=0;
    }
    // The expansion above also calls grow(). Submit its trunks alongside
    // the new crowns so their collisions and autofocus silhouettes coincide.
    occluders.push(...tiles(trunks,46,cylinder,wood,true));
    submitLimbs();
    yield 81;
    for(const tile of forkTiles.values())submitLimbs(tile);
    forkTiles.clear();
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
    // Low-poly cards are cheaper to draw in larger groups. Keep the
    // denser trunks and the AF index in their own, smaller cells.
    const plantSpan=60;
    tiles(crowns,plantSpan,leafy,leafyMat,true);
    if(blooms.length){
      const blossom=new T.MeshLambertMaterial({map:texture('blossom'),alphaTest:.42,side:T.DoubleSide,emissive:night?0x100913:0x622634});
      blossom.emissiveMap=blossom.map;
      tiles(blooms,plantSpan,new T.PlaneGeometry(1.25,.81).translate(0,.405,0),blossom,true);
    }
    let cullFerns;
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
      cullFerns=frustum=>{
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
    if(mobile){
      const view=new T.Matrix4(),previous=new T.Matrix4(),frustum=new T.Frustum();
      let shadowPass=false;
      scene.onBeforeRender=(renderer,scene,camera)=>{
        const shadow=!!(renderer?.shadowMap?.needsUpdate||renderer?.shadowMap?.autoUpdate);
        view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        if(shadow===shadowPass&&view.equals(previous))return;
        shadowPass=shadow;
        previous.copy(view);frustum.setFromProjectionMatrix(view);
        for(const {mesh,bounds} of patches){
          // Offscreen trunks can cast shadows into the camera's view.
          mesh.visible=(shadow&&mesh.castShadow)||frustum.intersectsBox(bounds);
        }
        cullFerns?.(frustum);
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
    const meadowSpan=mobile?54:plantSpan;
    tiles(reeds,meadowSpan,grass,new T.MeshLambertMaterial({vertexColors:true,color:winter?0xb0b7b2:autumn?0xd8a159:0x899744,side:T.DoubleSide}));
    if(season<2)tiles(flowers,meadowSpan,new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xffe89d}));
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
      const school=Fishing.school(scene,wetland?fish.concat(wetland.fish):fish,W),fishMesh=school.mesh;
      const fishTint=new T.Color();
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

      // Leave a shallow, unobstructed wading lane between the rock and the fish.
      const shoal=new T.SphereGeometry(1,12,6).scale(1.22,.42,.86).translate(-3.43,-.38,99.17);
      scene.add(new T.Mesh(shoal,new T.MeshLambertMaterial({color:0x686953})));
      const feeding={line:W,posts:[stake,...anchors.bank.slice(0,10)],shoals:[shallows],
        wet:(x,z)=>lakeD(x,z)<.97&&!pierAt(x,z)||x>bank(z)+.35};
      return {update:school.update,feeding,fish,fishMesh,pads,basins:wetland?[wetland]:[]};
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
    // Bake shared material and directional shading once per moving part.
    function detailMesh(parts){
      const vertices=[],colors=[],index=[];
      for(const [geo,color] of parts){
        const rgb=new T.Color(color),p=geo.attributes.position,norm=geo.attributes.normal,base=vertices.length/3;
        for(let i=0;i<p.count;i++){
          const shade=.69+.40*norm.getY(i)+.16*norm.getX(i);
          vertices.push(p.getX(i),p.getY(i),p.getZ(i));colors.push(rgb.r*shade,rgb.g*shade,rgb.b*shade);
        }
        if(geo.index)for(const i of geo.index.array)index.push(base+i);
        else for(let i=0;i<p.count;i++)index.push(base+i);
        geo.dispose();
      }
      const g=new T.BufferGeometry();g.setIndex(index);
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true}));
      m.visible=false;scene.add(m);return m;
    }
    function oval(x,y,z,w,h,d,c){return [new T.SphereGeometry(1,14,9).scale(w,h,d).translate(x,y,z),c]}
    // The nest clock is sampled by both the flock and the scenery. No
    // timers or mutable feeding counters: viewfinder and export agree.
    yield 81;
    const {parents,tend}=nursery(nests,false);
    function nursery(nests,pooled){
      // Expanded parks keep nests farther apart than twice the visibility
      // radius. Share one group of chicks and a single feeding rig.
      const broods=[],cupScale=.62;
      const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
      const gape=new V();
      // One delivery per trip, alternating siblings without a mutable
      // counter. Different nests start at different points in the order.
      function recipient(n,time){
        return pooled?(Math.floor(time/24)+Math.floor(n.offset/8)+3)%3:0;
      }
      function pulse(t,centre,half){
        return blend(1-abs(t-centre)/half);
      }
      function nearby(pos){
        for(let i=0;i<nests.length;i++){
          const n=nests[i];
          if((n.x-pos.x)**2+(n.z-pos.z)**2<22**2)return n;
        }
      }
      for(const [i,n] of nests.entries()){
        if(n.brood==='empty')continue;
        const bits=[],radius=n.radius/cupScale;
        if(pooled){
          // The compact park weaves its walls in the trunk batch.
          const fibre=[0x503529,0x725239,0x654b33,0x96683e,0x876446];
          for(let j=0;j<9;j++){
            const r=radius*(.42+.58*Math.sqrt(j/8));
            const rim=new T.TorusGeometry(r,.014,5,28).rotateX(1.57);
            const pos=rim.attributes.position;
            for(let k=0;k<pos.count;k++){
              const a=Math.atan2(pos.getZ(k),pos.getX(k));
              const f=1+.041*sin(5*a+j*.8)+.027*cos(8*a+j*.34);
              pos.setXYZ(k,pos.getX(k)*f,pos.getY(k)+.014+.017*j+.009*cos(6*a+j*.72),pos.getZ(k)*f);
            }
            rim.computeVertexNormals();
            bits.push([rim,fibre[j%3]]);
            // Crossed stalks break up the silhouette of the woven wall.
            for(let k=0;k<9;k++){
              const a=k*2.4+1.34*j;
              const twig=new T.CylinderGeometry(.002,.005,.083+.033*sin(7*a),4)
                .rotateX(1.44+.45*cos(2*a)).rotateY(-a+.19*sin(a*8))
                .translate((r+.012)*cos(a),.013+.017*j+.011*cos(7*a),(r+.012)*sin(a));
              bits.push([twig,fibre[(j*3+k)%5]]);
            }
          }
        }
        const bed=new T.SphereGeometry(1,20,10).scale(radius*.79,.045,radius*.79).translate(0,.047,0);
        bits.push([bed,0x493827]);
        // Crossed grass lines the cup between the outer twigs and the eggs.
        for(let j=0;j<138;j++){
          const a=j*2.4,r=radius*.69*Math.sqrt((j+.5)/138);
          bits.push([new T.CylinderGeometry(.0011,.002,.056,4).rotateX(1.56)
            .rotateY(-a+.61*cos(j*9)).translate(r*cos(a),.094-.014*r/radius+.003*cos(j),r*sin(a)),
            [0x785236,0x9a7650,0x533a25,0x886142][j%4]]);
        }
        for(let j=0;j<44;j++){
          const a=j*2.4,s=radius*(.5+.23*sin(j*37)),y=.085+.01*sin(j*2.3);
          bits.push([new T.CylinderGeometry(.001,.003,.088,4).rotateX(1.54).rotateY(-a+.34)
            .translate(cos(a)*s,y,sin(a)*s),[0xb08e61,0x7d603e,0xd4ab6b,0x916e43][j%4]]);
        }
        if(n.brood==='eggs')for(let j=0;j<4;j++){
          const a=j*1.63,x=.041*cos(a),z=.041*sin(a);
          const shell=new T.SphereGeometry(1,28,18),pos=shell.attributes.position;
          for(let k=0;k<pos.count;k++){
            const w=.033*(1-.16*pos.getY(k));
            pos.setXYZ(k,pos.getX(k)*w,.047*pos.getY(k),pos.getZ(k)*w);
          }
          const tilt=.7+.25*sin(j*4);
          shell.computeVertexNormals();shell.scale(.54,.54,.54).rotateZ(tilt).rotateY(-a).translate(x,.109,z);
          bits.push([shell,[0x9ccbbb,0xafd8c8,0x9ec7b9,0xb5d4ba][j]]);
          for(let k=0;k<87;k++){
            const t=1-2*(k+.5)/87,r=.033*(1-.16*t)*Math.sqrt(1-t*t),b=k*2.4;
            const v=new V(r*cos(b),.047*t,r*sin(b)).applyAxisAngle(new V(0,0,1),tilt).applyAxisAngle(new V(0,1,0),-a).multiplyScalar(.54);
            bits.push([new T.OctahedronGeometry(.00045+.0007*(1-t)*(.5+.5*sin(k*8.1)))
              .translate(x+v.x,.109+v.y,z+v.z),k%3?0x896748:0x583e32]);
          }
        }
        const young=n.brood==='young';
        // Down follows the contour of each chick. Keep the gape, dark eye
        // and facial stripe clear instead of putting quills through the beak.
        function down(parts,x,y,z,w,h,d){
          const fibres=pooled?36:205;
          for(let k=0;k<fibres;k++){
            const a=k*2.4,t=2*(k+.5)/fibres-1,r=Math.sqrt(1-t*t);
            if(cos(a)<-.41&&t<.64)continue;
            const tone=(t<-.45?[0x957453,0x917051,0x67422c]:[0x634832,0x836245,0x957551])[k%3];
            parts.push([new T.ConeGeometry(.00155,.015+.004*sin(k),4)
              .rotateZ(-1.07+.29*t).rotateY(-.26*sin(a))
              .translate(x+w*r*cos(a),y+h*t,z+d*r*sin(a)),tone]);
          }
        }
        const heads=[];
        if(young)for(let j=0;j<3;j++){
          // Keep the outside pair within neck reach of the turning adult.
          const x=j===0?.17/cupScale-.013-radius:pooled?.04:-.026;
          const lateral=pooled?.09:.065,z=j===0?0:j===1?-lateral:lateral;
          bits.push(oval(x+.012,.128,z,.052,.06,.043,0x735034),oval(x+.009,.16,z,.032,.044,.032,0x916448));
          down(bits,x+.012,.128,z,.052,.06,.043);
          const face=[oval(0,0,0,.041,.044,.039,0x705139),oval(-.009,-.028,0,.034,.023,.032,0xb48256)];
          down(face,0,0,0,.041,.044,.039);
          for(const s of [-1,1]){
            face.push(oval(-.019,.009,s*.031,.017,.009,.006,0x493526),
              oval(-.025,.009,s*.031,.0075,.008,.007,0x14100d),oval(-.028,.012,s*.037,.0016,.0016,.0016,0xfff7da));
          }
          const mouth=[oval(-.039,-.006,0,.014,.024,.026,0x722628)];
          for(const s of [-1,1]){
            mouth.push([new T.ConeGeometry(.029,.045,14).scale(1,.98,.34).rotateZ(1.57-s*.75)
              .translate(-.051,-.004+.017*s,0),0xf6b442]);
            mouth.push([new T.ConeGeometry(.025,.041,12).scale(1,.98,.34).rotateZ(1.57-s*.72)
              .translate(-.052,-.004+.013*s,0),0xce5940]);
          }
          const head=detailMesh(face),bill=detailMesh(mouth);head.add(bill);head.scale.setScalar(cupScale);bill.visible=true;
          head.name='乌鸫雏鸟';
          heads.push({x,z,head,bill});
        }
        const bowl=detailMesh(bits);
        bowl.position.copy(n);bowl.scale.setScalar(cupScale);
        const worm=young?detailMesh(Array.from({length:9},(_,j)=>oval(.008*sin(.8*j),-.004*j,0,.004,.004,.004,0xc88e61))):null;
        worm?.scale.setScalar(cupScale);if(worm)worm.name='亲鸟衔虫';
        broods.push({site:n,heads,bowl,worm,key:'brood-'+i,offset:(i-1)*4.71});
        if(pooled)break;
      }
      function parents(t,viewer,add){
        if(night)return;
        for(const {site,heads,key,offset} of broods){
          const n=pooled?nearby(viewer):site;
          if(!n||!heads.length||hypot(viewer.x-n.x,viewer.z-n.z)>21)continue;
          const time=t+(n.offset??offset),s=time%24;
          if(s>10)continue;
          const feeding=blend((s-3.34)/.67)*(1-blend((s-4.36)/.54));
          const chick=recipient(n,time),side=chick===0?0:chick===1?-1:1;
          // Turn on the rim towards the chosen mouth. The same skull bone
          // drives the pupil, the insect and the bill throughout each glance.
          // A fast closing footstep during the post-feed check makes the
          // adult stand tall and the brood fall silent. One window per visit,
          // clear of the handoff, and no local reactions on the shared clock.
          let guard=0,look=0;
          if(pooled&&!still&&s>5.28&&s<6.64){
            const dx=viewer.x-n.x,dz=viewer.z-n.z,d=max(.1,hypot(dx,dz));
            const closing=-(dx*(viewer.velocityX||0)+dz*(viewer.velocityZ||0))/d;
            const audible=blend(((viewer.flushRadius??5.2)-d)/1.6);
            guard=audible*blend((closing-.32)/.72)*blend((s-5.28)/.36)*blend((6.64-s)/.51);
            look=guard*dz/d;
          }
          const watch=still?0:.67*pulse(s,2.79,.33)-.72*pulse(s,5.53,.39)*(1-guard)+.5*pulse(s,6.6,.32)-.38*look;
          const heading=side*.34*blend((s-2.86)/.8)*(1-blend((s-4.72)/.61))+.55*look;
          const dip=feeding+(still?0:.14*pulse(s,3.08,.23)+.19*pulse(s,5.57,.38)*(1-guard)-.16*guard);
          const a={x:n.x-n.radius,y:n.y+.155*cupScale,z:n.z,size:1,wing:-1,mode:'rest',
            action:{stage:feeding>.5?'喂雏':guard>.4?'护巢警戒':'守巢',chick,guard},gait:{nurse:true,dip,hop:0,heading,cock:watch}};
          if(s<2.4||s>7.6){
            const incoming=s<2.4,dir=incoming?-1:1,u=incoming?2.4-s:s-7.6;
            const lift=blend(u/.31),beat=s*36;
            parentPath(a,n,dir,u,(incoming?n.inward:n.outward)??.63);
            a.wing=1;a.mode='flight';a.air=lift;a.face=1;delete a.gait;
            a.action={stage:incoming?'归巢':'离巢',enter:incoming?1:lift,leave:incoming?lift:1,
              shoulder:cos(beat),tip:cos(beat-.52),pitch:incoming?-.13:.3,bank:.09*sin(3*u)};
          }
          add(a,key);
        }
      }
      function tend(t,camera,group,reduce){
        for(const {site,bowl,heads,worm,key,offset} of broods){
          const n=pooled?nearby(camera.position):site;
          const near=!!n&&camera.position.distanceToSquared(n)<22*22;
          if(pooled&&near)bowl.position.copy(n);
          if(!near&&!bowl.visible)continue;
          bowl.visible=near;
          if(!heads.length)continue;
          if(!near){
            worm.visible=false;
            for(const row of heads)row.head.visible=false;
            continue;
          }
          const time=t+(n.offset??offset),s=time%24;
          const chosen=recipient(n,time);
          worm.visible=false;
          const parent=group?.find(b=>b.key===key);
          if(parent?.rig&&s<4.19){
            const rig=parent.rig;
            if(parent.flight)worm.position.set(rig.head,-.014,0).multiplyScalar(parent.length).applyQuaternion(rig.q).add(rig.origin);
            else worm.position.copy(rig.bill);
            worm.rotation.z=reduce?0:.14*sin(11*s)+.08*sin(18*s);
            worm.scale.setScalar(cupScale*(1-.83*blend((s-4.08)/.11)));
            worm.visible=true;
          }
          const quiet=reduce||night,guard=quiet?0:parent?.action?.guard||0;
          const tip=!quiet&&s>2.4&&s<5.8&&parent?.rig?.bill;
          for(const [j,{head,bill,x,z}] of heads.entries()){
            head.visible=true;
            const fed=j===chosen,rank=(j+3-chosen)%3;
            // The hungriest chick starts first. Its siblings keep calling
            // through the handoff while it tips up, swallows and tucks in.
            const rise=night?0:blend((s-1.56-.29*rank)/(.74+.09*j));
            const fall=fed?blend((s-4.59)/.74):blend((s-4.9-.38*rank)/1.02);
            const call=rise*(1-fall)*(1-guard);
            // Listen first with a closed gape. Between visits one chick
            // peeks out twice while its recently fed sibling nods off.
            const listen=quiet?0:pulse(s,1.22+.24*rank,.42);
            const peek=!quiet&&rank===1?pulse(s,11.9,.91)+.69*pulse(s,13.23,.59):0;
            const doze=!quiet&&fed?pulse(s,14.2,2.5)+.62*pulse(s,17.5,1.23):0;
            const swallow=fed&&!quiet?pulse(s,4.53,.27):0;
            const tuck=fed&&!quiet?pulse(s,5.13,.48)+.39*pulse(s,5.79,.31):0;
            const turn=quiet?0:sin((5.2+j)*s+j*2.7+rank);
            const bob=quiet?0:.003*sin(4*s+j)+.006*call*sin((8+j)*s+2*rank);
            const lift=.027*listen+.034*peek-.018*doze-.014*guard;
            head.position.set(x+.013+.005*turn*call,.153+call*(.042+.008*j)+bob+.017*swallow-.013*tuck+lift,z)
              .multiplyScalar(cupScale).add(n);
            const yaw=(j===1?.46:j===2?-.68:0)+.12*turn*call;
            head.rotation.set(.09*turn*call+.29*listen-.34*doze,yaw+.74*peek*sin(3*s)+.24*doze,
              -.23-(.63+.09*j)*call+bob*8-.34*swallow+.19*tuck-.31*listen-.37*peek+.52*doze+.24*guard);
            // Track the actual insect across the nest. Stop short of twisting
            // backwards when the tip reaches a sibling on the opposite side.
            if(!fed&&tip){
              const follow=.83*call*blend((s-2.4)/.52)*blend((5.8-s)/.6);
              const angle=Math.atan2(tip.z-head.position.z,max(.014,head.position.x-tip.x));
              head.rotation.y+=follow*(max(-1.1,min(1.1,angle))-yaw);
            }
            const close=fed?blend((s-4.19)/.18):0;
            const peep=quiet||fed?1:.68+.32*(.5+.5*sin((11+j)*s+rank));
            bill.scale.y=.27+.73*call*peep*(1-close);
            if(fed&&parent?.rig?.bill&&s>3.67&&s<4.39){
              const reach=blend((s-3.67)/.34)*(1-blend((s-4.19)/.2));
              // Transform the centre of the open mouth through the chick's
              // own yaw and roll. Align in depth as well as on the image.
              gape.set(-.039,-.006*bill.scale.y,0).multiplyScalar(cupScale).applyQuaternion(head.quaternion);
              gape.subVectors(parent.rig.bill,gape);
              head.position.lerp(gape,reach);
            }
          }
        }
      }

      return {parents,tend};
    }

    function riverFish(){
      // Cross sections narrow into the caudal peduncle. Forked tail,
      // operculum and fins share the same bending centreline.
      const p=[],rgb=[],indices=[];
      function vertex(x,y,z,color,k=1){
        p.push(x,y,z);rgb.push(color.r*k,color.g*k,color.b*k);
      }
      const col=c=>new T.Color(c);
      const back=col(0x435954),silver=col(0xc0d1c7),belly=col(0xfff3d9),tint=col(0);
      const girth=f=>.056*Math.pow(max(0,sin(Math.PI*f)),.62)*(1.34-f*.84)+.015*f**6;
      for(let i=0;i<=62;i++)for(let j=0;j<=32;j++){
        const f=i/62,a=j*Math.PI/16,u=cos(a),r=girth(f);
        tint.copy(silver).lerp(u>0?back:belly,blend(abs(u)*1.21));
        const scale=i>13&&i<53?1+.17*cos(Math.PI*(i+.5*j))+.08*sin(i*41+j*53):1;
        vertex(.185-f*.345,r*u,.61*r*sin(a),tint,scale*(.87+.14*sin(a)**2+.2*exp(-((u-.22)**2)*35)));
        const k=i*33+j;
        if(i<62&&j<32)indices.push(k,k+1,k+33,k+1,k+33,k+34);
      }
      function fin(x,y,z,tx,ty,tz,bx,by,bz,color){
        for(let j=0;j<=12;j++){
          const f=j/12,k=p.length/3,c=col(color);
          vertex(x,y,z,c,.72);vertex(tx+(bx-tx)*f,ty+(by-ty)*f,tz+(bz-tz)*f,c,j%2?1.15:.7);
          if(j)indices.push(k-2,k-1,k+1);
        }
      }
      for(const s of [-1,1]){
        fin(-.138,0,0,-.243,.063*s,0,-.204,0,0,0xbb8762);
        fin(.087,-.009,s*.031,.029,-.042,s*.053,.019,-.016,s*.045,0xcb9f70);
        fin(.013,-.048,s*.008,-.032,-.082,s*.014,-.059,-.038,s*.016,0xb17f54);
      }
      fin(.026,.041,0,-.019,.093,0,-.093,.026,0,0x6e776a);
      const g=new T.BufferGeometry();g.setIndex(indices);
      const attr=new T.Float32BufferAttribute(p,3);attr.setUsage(T.DynamicDrawUsage);
      g.setAttribute('position',attr);g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      const body=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));scene.add(body);
      const features=[oval(.178,-.006,0,.009,.002,.014,0x6d564a)];
      for(const side of [-1,1]){
        features.push(oval(.137,.012,side*.025,.012,.012,.005,0xe5cc8e),
          oval(.137,.012,side*.03,.007,.007,.003,0x141e20),
          oval(.139,.015,side*.033,.0026,.0026,.0012,0xffffff));
        for(let k=0;k<10;k++){
          const u=k*.16-.72;
          features.push(oval(.093+.029*u*u,.059*u,.037*side*Math.sqrt(1-u*u),.002,.006,.002,0x728178));
        }
      }
      const face=detailMesh(features);body.add(face);face.visible=true;
      body.userData.flex=t=>{
        for(let i=0;i<attr.count;i++){
          const x=p[3*i],w=blend((.035-x)/.27);
          if(w>0)attr.setXYZ(i,x,p[3*i+1]+.034*w*cos(23*t+9*x),p[3*i+2]+.076*w*sin(19*t+8*x));
        }
        attr.needsUpdate=true;
      };
      return body;
    }
    function fishingDetails(){
      const feet=[];
      for(const side of [-1,1]){
        const offset=.043*side;
        feet.push(oval(offset*.27,-.025,side*.043,.032,.069,.029,0x6f5944),
          [new T.CylinderGeometry(.017,.011,.155,10).rotateZ(.2*side).translate(offset*.65,-.118,side*.039),0xb1a483]);
        for(const k of [-1,0,1]){
          const x=offset+.018*k,z=side*(.029+.006*k);
          feet.push(oval(x,-.198,z,.008,.022,.019,0x9d946f),
            [new T.TorusGeometry(.020,.004,5,10,1.93).rotateY(1.57*side).rotateX(-1.53)
              .translate(x,-.217,side*.019),0x292622]);
        }
      }
      const claws=detailMesh(feet),fish=riverFish();
      const n=mobile?320:560,dummy=new T.Object3D();
      const spray=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.ShaderMaterial({
        transparent:true,depthWrite:false,
        vertexShader:`varying vec3 normalEye;
          void main(){
            normalEye=normalize(normalMatrix*mat3(instanceMatrix)*normal);
            gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
          }`,
        fragmentShader:`varying vec3 normalEye;
          void main(){
            vec3 n=normalize(normalEye);
            float spec=pow(max(0.,dot(n,vec3(-.37,.63,.68))),8.);
            float rim=pow(1.-abs(n.z),1.5);
            float glint=smoothstep(-.28,.83,n.y);
            vec3 tint=mix(vec3(.46,.64,.63),vec3(.99,1.,.98),glint);
            gl_FragColor=vec4(tint+spec+.34*rim,.27+.31*glint+.48*rim+.8*spec);
          }`
      }),n);
      spray.frustumCulled=false;scene.add(spray);
      const v=new V(),up=new V(0,1,0);
      const particles=Array.from({length:n},(_,i)=>{
        const a=i*2.4,foam=i%4===0,dust=i%3===1;
        const speed=.45+1.34*(.5+.5*cos(i*5.85));
        const lift=foam?.44+.41*sin(i*7.1):1.03+2.35*(.5+.5*sin(i*37.28));
        const w=foam?.016:dust?.003:.004+.007*(.5+.5*cos(i*38));
        return {dx:cos(a)*speed,dz:sin(a)*speed,lift,w,foam,delay:.095*(1+sin(i*5.1))};
      });
      // Irregular whitewater and concentric ripples, in the water plane.
      const wake=new T.Mesh(new T.PlaneGeometry(6,6),new T.ShaderMaterial({
        transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{age:{value:0}},
        vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`
          varying vec2 p;uniform float age;
          void main(){
            float r=length(p), a=atan(p.y,p.x);
            float edge=r+.017*sin(14.*a+4.*age)+.01*sin(31.*a);
            float d=edge-.12-age*1.18;
            float streak=pow(max(0.,cos(d*34.)),7.)*smoothstep(-.55,-.18,d)*(1.-smoothstep(0.,.08,d));
            float froth=(1.-smoothstep(.08,.26,abs(edge-.18-.37*age)))*(1.-smoothstep(.1,1.15,age));
            float grain=.63+.21*cos(a*42.+r*75.)+.16*sin(a*19.-r*94.);
            gl_FragColor=vec4(.86,.99,.97,grain*(streak*.77+froth)*max(0.,1.-age/2.6));
          }`}));
      wake.rotation.x=-Math.PI/2;scene.add(wake);
      return group=>{
        claws.visible=fish.visible=spray.visible=wake.visible=false;
        const b=group?.find(o=>o.key==='hunt-160'&&o.rig);
        const contact=b?.action||group?.wake;
        if(!contact)return;
        const {grip,impact,catchFish,hitX,hitZ,reach}=contact;
        if(b&&grip>.01){
          claws.visible=true;claws.quaternion.copy(b.rig.q);claws.rotateZ(reach*(1.01-min(0,contact.pitch)*.68));
          claws.scale.set(b.length,b.length*grip,b.length);
          claws.position.set(-.325,-.128,0).multiplyScalar(b.length).applyQuaternion(b.rig.q).add(b.rig.origin);
          if(catchFish){
            fish.visible=true;fish.quaternion.copy(b.rig.q);fish.scale.setScalar(b.length);
            fish.rotateY(.21*sin(impact*19)*exp(-impact));
            fish.rotateZ(-.13+.12*sin(impact*15));
            fish.position.set(0,-.213*grip*b.length,0).applyQuaternion(claws.quaternion).add(claws.position);
            fish.userData.flex(impact);
          }
        }
        if(impact>=0&&impact<2.6){
          const bay=hitX>0;
          wake.visible=true;wake.position.set(hitX,-.215,hitZ);
          wake.material.uniforms.age.value=impact;
          if(impact<.95){
            spray.position.copy(wake.position);
            let count=0;
            for(const o of particles){
              const t=impact-o.delay,y=t*(o.lift-4.905*t);
              if(t<0||y<0)continue;
              const wakeTravel=(bay?1:-1)*((o.delay-.05)*3.6+t*.37);
              dummy.position.set(o.dx*(.07+t)+(bay?0:wakeTravel),y,o.dz*(.07+t)+(bay?wakeTravel:0));
              v.set(o.dx,o.lift-9.81*t,o.dz);
              dummy.scale.set(o.w,o.w*(o.foam?.51:1+.57*v.length()),o.w);
              dummy.quaternion.setFromUnitVectors(up,v.normalize());dummy.updateMatrix();
              spray.setMatrixAt(count++,dummy.matrix);
            }
            spray.count=count;spray.visible=count>0;spray.instanceMatrix.needsUpdate=true;
          }
        }
      };
    }
    const strike=night?null:fishingDetails();

    const localBirds=night?[29]:[0,6,22,3,224,245];
    if(!night&&!compact){
      localBirds.push(57,60);
      const lanes=[
        [2,57,20.6,10,2.5,3.3,.093,31,6],[2,60,24,4,1.65,3.2,-.111,32,1],
        [7,57,-22.8,100,3.45,1.95,.091,-28,106],[7,60,-16,101.4,2.15,1.8,-.122,-20,109]
      ];
      if(west)lanes.push(
        [25,60,-414,134,2.05,1.5,-.15,-400,137,12.12],
        [26,57,-326,128,3.2,1.7,.126,-333,136,12.12],
        [26,60,-320,132,2.8,1.9,-.144,-314,139,12.12],
        [27,57,-378,165,3.7,2.1,.122,-391,158,12.12]
      );
      for(const [stop,id,x,z,rx,rz,speed,farX,farZ,y=-.24] of lanes){
        const pond=[x,z,rx,rz,speed,Math.random()*Math.PI*2];
        roostSeats.push({id,stop,pond,home:[x+rx,y,z],refuge:[farX,y,farZ],west:y>0,size:1,face:1});
      }
    }
    if(!night){
      // These feet coincide with the top caps made by Ridge.guard, and
      // the upper service rail made by its 16-sided inspection balcony.
      const rimSeat=i=>{
        const a=tower.start+tower.turn+tower.landing+i*(2*Math.PI-2*tower.landing)/27;
        return [tower.x+(tower.deckOut+.12)*cos(a),tower.top+1.064,tower.z+(tower.deckOut+.12)*sin(a)];
      };
      const service=i=>[tower.x+2.14*cos(i*Math.PI/8),tower.base+30.818,tower.z+2.14*sin(i*Math.PI/8)];
      roostSeats.push({id:23,stop:11,towerSeat:true,home:rimSeat(20),refuge:rimSeat(15),size:1,face:1},
        {id:10,stop:11,towerSeat:true,home:service(1),refuge:service(4),size:1,face:-1});
      // The dry verge is a feeding patch. The escape contact is on a
      // branch beyond it, outside the forest path and clear of the water.
      const ground=(id,x,z,treeIndex,stop=0)=>{
        const [tx,ty,tz]=tree[treeIndex];
        const y=soilY(x,z),home=[x,y+.013,z];
        // On the narrow practice verge follow the contour of the actual
        // terrain so the thrush walks and pecks on the same level.
        if(id===22){
          const dz=soilY(x,z+.2)-y;
          if(abs(dz)>.002)home.groundBearing=Math.atan((y-soilY(x+.2,z))/dz);
        }
        roostSeats.push({id,stop,feeding:true,home,refuge:[tx,ty,tz],
          size:.98,face:x<0?1:-1});
      };
      ground(22,-1.82,7.1,1);
      ground(spring||summer?18:20,1.42,-4.55,5,1);
      ground(23,-1.05,24,6);
      ground(1,3.24,-16.8,7,3);
    }

    // Append after the existing room routes so their indices stay stable.
    roostSeats.push(...extraSeats);
    if(extraSeats.some(a=>a.id===4))localBirds.push(4);
    yield 82;
    const south=!compact&&temple?.create(scene,season,night,texture,soilY,obstacles,occluders,owned,mobile);
    if(typeof World!=='undefined'&&World.preload)setTimeout(()=>World.preload(localBirds).catch(()=>{}),0);
    // The forest is static. Index the entire footprint of each solid once,
    // then test only cells intersecting the walker or vehicle's clearance.
    const solids=new Map(),solidCell=v=>Math.floor(v/8);
    for(const o of obstacles){
      for(let x=solidCell(o.x-o.r);x<=solidCell(o.x+o.r);x++)
        for(let z=solidCell(o.z-o.r);z<=solidCell(o.z+o.r);z++){
          const key=x*65536+z;
          if(!solids.has(key))solids.set(key,[]);
          solids.get(key).push(o);
        }
    }
    function openGround(x,z,r=.24){
      if(!walkable(x,z))return false;
      for(let u=solidCell(x-r);u<=solidCell(x+r);u++)
        for(let v=solidCell(z-r);v<=solidCell(z+r);v++){
          const nearby=solids.get(u*65536+v);
          if(nearby)for(const o of nearby)if((o.x-x)**2+(o.z-z)**2<(o.r+r)**2)return false;
        }
      return true;
    }
    return {obstacles,occluders,openGround,compact,localBirds,lakeLife,nests,parents,thicket,flushSmall,roost:dayFlock(roostSeats,soilY),setSplats:()=>0,
      vault:(x,z,heading)=>bayVault(x,z,heading,obstacles),
      tick(t,camera,reduce,group){
        strike?.(group);
        tend(typeof Wildlife==='undefined'?t:Wildlife.roomTime??t,camera,group,reduce);
        const elevated=blend((camera.position.y-20)/36);
        scene.fog.density=groundHaze+((night?.0115:winter?.010:.009)-groundHaze)*elevated;
        const sight=south?temple.range(camera.position.x,camera.position.z):0;
        uniforms.south.value=sight;
        if(south)south.update(camera,sight,reduce?0:t);
        scene.fog.density+=((night?.008:.0031)-scene.fog.density)*sight;
        city.material.opacity=blend((camera.position.y-8)/12);
        city.visible=city.material.opacity>.001;
        district.visible=city.visible;
        if(district.visible)for(const part of district.children)part.material.opacity=city.material.opacity;
        mist.visible=camera.position.y>10&&sight<.3;
        lakeLife.update(reduce?0:t,camera);
        uniforms.time.value=reduce?0:t;lights.visible=!reduce;
        uniforms.strength.value=(camera.zoom>1.2?.26:1.)*(1-(south?blend((camera.position.z-150)/23)*blend((148-abs(camera.position.x+65))/84):0));
      },
      dispose(){ridge.dispose?.();owned.forEach(t=>t.dispose());anchors=null}};
  }
  // Reserve a low saddle before the singers or ground flock choose
  // escape branches. The parent approaches from the +Z side, so keep
  // the supporting trunk behind the nest.
  function nestFork(nests,stop,tree,tip,season){
    if(season>1||nests.length>=7||tip[2]-tree[2]<.8||Math.random()>.36)return false;
    const [x,y,z]=tip,h=y-Shushan.ground(x,z);
    if(h<1.05||h>2.55||nests.some(n=>(n.x-x)**2+(n.z-z)**2<52**2))return false;
    const n=new V(x,y,z);
    Object.assign(n,{stop,radius:.174*.62,brood:'young',offset:24*Math.random()});
    nests.push(n);
    return true;
  }
  function parentPath(p,n,dir,u,bend){
    p.x=n.x-n.radius+dir*(1.18*u+1.29*u*u);
    p.z=n.z+bend*u*u;
    p.y=n.y+.155*.62+.24*u+.35*u*u+.32*sin(u*1.31);
    p.dx=1.18+2.58*u;p.dz=dir*2*bend*u;
  }
  function nestPass(n,dir,near){
    const p={};
    for(const bend of [.63,.12,1.04,-.38,1.42]){
      let clear=true;
      for(let j=0;j<=72;j++){
        parentPath(p,n,dir,j/30,bend);
        if(p.y<Shushan.ground(p.x,p.z)+.22||near.some(o=>
          (o.top??Infinity)>p.y-.12&&(p.x-o.x)**2+(p.z-o.z)**2<(o.r+.24)**2)){
          clear=false;break;
        }
      }
      if(clear)return bend;
    }
  }
  const perches=()=>anchors.tree;
  return {create,assemble,nestFork,trimRoosts,dayFlock,trailFlock,entranceFlock,cycleBay,sparrowFlocks,nests:()=>anchors?.nests||[],path,spur,bank,bayRail,peak,upland:()=>anchors.upland,forest:()=>anchors?.forest||[],westBound,ridgePath,westDecks,board,summitDeck,summitPits,tower,trail,route,road,get roadMetres(){return roadMetres},limit,floor,walkable,perches,spots,stations,zone,resources,lake,lakeD,pierAt,pavilion,westEdge,mapTrails:[midPath,northOuterPath,southOuterPath,westLoop,...(temple?.paths||[]),...(gates?.paths||[]),...(west?.paths||[])]};
})();

const SHUSHAN5=(()=>{try{
  if(typeof location==='undefined')return false;
  const q=new URLSearchParams(location.search),map=q.get('map'),v=q.get('v');
  // 5.0 is now the default mountain world. ?v=4 keeps the previous 4.0
  // build for comparison and regression. The production cache-buster also
  // uses v=<build>, so only an explicit v=4 opts out; other maps ignore
  // the mountain switch entirely.
  return v!=='4'&&(v!=='5'||!map||map==='shushan'||map==='night'||map==='beiyanhu');
}catch{return false}})();
const Shushan=typeof Dashu==='undefined'?ShushanLocal:SHUSHAN5&&typeof Dashu5!=='undefined'?Dashu5.expand(ShushanLocal):Dashu.expand(ShushanLocal);
