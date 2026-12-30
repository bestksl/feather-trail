// One nearby field worker and the bird in the current case. The ordinary
// wildlife population, call tracker and multiplayer room stay independent.
const RescueScene=(()=>{
  const T=THREE,pi=Math.PI,quiet=matchMedia('(prefers-reduced-motion: reduce)');
  let scene,body,crate,line,bin,staff,visitor,subject,home,key,showBird=false,flight=null;
  let stamp=-1,token=0,hasImage=false,loadError=false;
  const ledges=new Map();
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const ease=n=>(n=Math.max(0,Math.min(1,n)),n*n*(3-2*n));
  function detach(){
    // World owns disposal of the objects still attached to its scene.
    ledges.clear();
    bin?.material.map.dispose();bin=null;
    scene=body=crate=line=staff=visitor=subject=home=key=flight=null;
    token++;hasImage=showBird=loadError=false;stamp=-1;
  }
  function hide(){
    body?.hide();
    for(const obj of [crate,line,bin])if(obj)obj.visible=false;
    for(const mesh of ledges.values())mesh.visible=false;
    staff=visitor=subject=home=key=flight=null;
    hasImage=showBird=loadError=false;stamp=-1;token++;
  }
  // Prefer an open patch beside the path, out of the approach line. Probe
  // once per case, never raycast the terrain for a distant, idle actor.
  function nearby(p,r,heading,height){
    for(const m of [1,.8,.6]){
      for(const a of [0,.34,-.34,.75,-.75,1.18,-1.18,1.65,-1.65,2.3,-2.3,pi]){
        const x=p.x+r*m*Math.sin(heading+a),z=p.z-r*m*Math.cos(heading+a);
        if(!World.clear(x,z,.32))continue;
        const y=World.footing(x,z);
        if(Math.abs(y-World.footing(p.x,p.z))<.8&&World.peerSight(p,{x,y:y+height,z}))return {x,y,z};
      }
    }
    return {x:p.x,y:World.footing(p.x,p.z),z:p.z};
  }
  // Use one rig for both journals. Visiting a field station temporarily
  // shows its contact without discarding the current rescue or its bird.
  function dispatch(p,role,person){
    if(scene!==World.field.scene){detach();scene=World.field.scene}
    if(visitor?.station===p&&visitor.role===role)return;
    const at=nearby(p,2.95,(p.yaw??0)-.75,1.45);
    visitor={...at,role,person,station:p,id:person.pose,skin:person.skin,pose:person.pose,
      duty:role,lod:2,yaw:Math.atan2(p.x-at.x,at.z-p.z),pitch:0,step:0,signal:0,look:0};
  }
  function withdraw(){
    if(visitor){visitor=null;body?.hide();stamp=-1}
  }
  function setup(s,base,worker,target,caseKey){
    if(scene!==World.field.scene){detach();scene=World.field.scene}
    if(key===caseKey)return;
    hide();key=caseKey;home=base;
    const c=RescueBook.list(s);
    const here=target||home;
    const tit=c.bird===10,readyToFly=s.phase==='release'||s.phase==='recover';
    if(worker){
      const at=nearby(here,3.25,(here.yaw??0)+(c.bird===6?.44:tit&&readyToFly?.56:-.56),1.45);
      const person=RescueBook.people[worker];
      staff={...at,role:worker,person,id:person.pose,skin:person.skin,pose:person.pose,
        duty:worker,lod:2,yaw:Math.atan2(here.x-at.x,at.z-here.z),pitch:0,step:0,signal:0,look:0};
    }
    if(s.phase==='gather'||s.phase==='clean')return;
    // A long prime needs room for the entire bird, down to its feet.
    // Waders stand on a shallow shelf beyond the rail.
    const lake=c.bird===6,shore=(home.yaw??0)-.23;
    const branch=tit&&readyToFly;
    const height=branch?.47:c.bird===22?.325:0;
    const at=lake?{x:home.x+22.3*Math.sin(shore),y:-.018,z:home.z-22.3*Math.cos(shore)}:
      nearby(home,branch?8:tit?3.35:4,home.yaw+(branch?-2*pi/9:tit?.33:0),height+.125);
    at.y+=height;
    const bearing=lake?shore+.12:Math.atan2(at.x-home.x,home.z-at.z)+.11;
    subject={...at,id:c.bird,key:'rescue'+c.bird,phase:1.13,bearing,dx:Math.cos(bearing),dz:Math.sin(bearing),
      ledge:height>0,soil:height?()=>at.y:World.footing,
      ring:lake&&(c.method==='cleanup'||worker==='doctor'),followup:c.method==='cleanup'};
    showBird=['observe','report','recover','release'].includes(s.phase);
    if(!showBird)return;
    const ticket=token;
    World.preload([c.bird],'auto').then(()=>{if(ticket===token)hasImage=true},()=>{if(ticket===token)loadError=true});
  }
  // The handle, vents and lid share one instanced draw call.
  function carrier(){
    const parts=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),28);
    const node=new T.Object3D(),color=new T.Color();let i=0;
    function panel(x,y,z,w,h,d,c){
      node.scale.set(w,h,d);node.position.set(x,y,z);node.updateMatrix();
      parts.setMatrixAt(i,node.matrix);parts.setColorAt(i++,color.setHex(c));
    }
    panel(0,.122,0,.69,.24,.44,0x295e59);
    panel(0,.296,0,.672,.124,.43,0xe2d5b2);
    panel(0,.37,0,.716,.047,.47,0xb2c4ad);
    for(const side of [-1,1]){
      for(let j=-4;j<5;j++)panel(j*.063,.298,side*.217,.022,.064,.008,0x2e3c36);
      panel(side*.112,.415,0,.023,.056,.026,0x52574c);
    }
    panel(0,.45,0,.248,.022,.028,0x343d39);
    panel(0,.148,-.224,.206,.094,.009,0xefd79b);
    parts.count=i;parts.name='巡护 · 通风周转箱';parts.receiveShadow=true;scene.add(parts);
    return parts;
  }
  // One persistent change at Zhou's stool after the last visit. A single
  // lathed shell includes the foot, painted label, folded rim and dark slot.
  function makeBin(bank){
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=384;
    const g=canvas.getContext('2d');
    g.fillStyle='#246658';g.fillRect(0,0,512,384);
    for(const [y,h,tint] of [[0,35,'#152524'],[35,26,'#f3d589'],[61,10,'#203c31'],
      [79,4,'#f4d893'],[316,4,'#f4d893'],[340,44,'#193f3a']]){
      g.fillStyle=tint;g.fillRect(0,y,512,h);
    }
    g.textAlign='center';g.fillStyle=g.strokeStyle='#f9f4d9';g.lineWidth=7;
    for(const x of [0,256,512]){
      g.beginPath();g.arc(x,149,31,-2.8,2.8);g.arc(x,149,14,2.8,8);
      g.lineTo(x+20,163);g.stroke();
      g.font='700 40px sans-serif';g.fillText('废 线',x,239);g.fillText('回 收',x,286);
    }
    const profile=[[.001,0,0],[.135,0,.02],[.144,.013,.05],[.144,.045,.084],[.128,.062,.105],
      [.128,.528,.79],[.146,.548,.816],[.146,.584,.847],[.139,.598,.875],
      [.065,.598,.901],[.058,.591,.919],[.058,.532,.945],[.001,.52,1]];
    const tube=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24);
    const uv=tube.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,profile[i%profile.length][2]);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const bin=new T.Mesh(tube,new T.MeshLambertMaterial({map}));
    bin.name='望蜀台 · 废线回收筒';
    // Same stool footprint, lake side of the existing lidded pail.
    const [x,z,dx,dz]=bank,bx=x+.44*dz+.43*dx,bz=z-.44*dx+.43*dz;
    bin.position.set(bx,World.footing(bx,bz)-.006,bz);
    bin.rotation.y=Math.atan2(dx,dz)-.54;
    bin.receiveShadow=true;scene.add(bin);return bin;
  }
  function revisit(){
    if(scene!==World.field.scene){detach();scene=World.field.scene}
    const bank=BeiyanLife.banks[0];
    const d=Math.hypot(cam.x-bank[0],cam.z-bank[1]);
    if(d<28)bin??=makeBin(bank);
    if(bin)bin.visible=d<28;
    return d<5.2;
  }
  function makeLine(){
    const points=[];
    for(let i=0;i<=42;i++){
      const u=i/42;
      points.push(new T.Vector3(.47*u+.035*Math.sin(15*u),.005+.109*(1-u)**6,.093*Math.sin(12*u)));
    }
    const mesh=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),42,.004,4,false),
      new T.MeshLambertMaterial({color:0xd1d5b5}));
    mesh.name='巡护 · 断线';scene.add(mesh);return mesh;
  }
  // A broken branch in the verge and a leaf-covered basalt shelf. Both
  // supply the real contact plane for standing, reaching and taking off.
  // Build one small mesh per visited site, shared by every shot and retry.
  function landing(tit){
    let seed=tit?2208:1042;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const points=[],colours=[],colour=new T.Color();
    const v=(x,y,z)=>new T.Vector3(x,y,z);
    function tri(a,b,c,hex,shade=1){
      colour.setHex(hex).multiplyScalar(shade);
      for(const t of [a,b,c]){
        points.push(t.x,t.y,t.z);colours.push(colour.r,colour.g,colour.b);
      }
    }
    function join(a,b,hex){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length,tone=.69+rand()*.42;
        tri(a[i],b[i],a[j],hex,tone);tri(b[i],b[j],a[j],hex,tone*.91);
      }
    }
    function twig(a,b,r,R,wood=0x644736){
      const axis=b.clone().sub(a).normalize();
      const u=v(0,0,1).cross(axis).normalize(),w=axis.clone().cross(u);
      const rim=(p,d)=>Array.from({length:8},(_,i)=>{
        const t=pi*i/4;
        return p.clone().addScaledVector(u,d*Math.cos(t)).addScaledVector(w,d*Math.sin(t));
      });
      const end=rim(b,R);join(rim(a,r),end,wood);
      for(let i=0;i<8;i++)tri(end[i],end[(i+1)%8],b,0xab8b62,.85);
    }
    function leaf(a,angle,len,lift,hex){
      const dx=Math.cos(angle)*len,dz=Math.sin(angle)*len;
      const b=a.clone().add(v(dx,lift,dz));
      const c=a.clone().lerp(b,.49),fold=c.clone();fold.y+=len*.092;
      for(const side of [-1,1]){
        const m=c.clone().add(v(-dz*.22*side,.006*side,dx*.22*side));
        tri(a,m,fold,hex,.78);tri(fold,m,b,hex,side===1?.95:1.21);
      }
    }
    const winter=cam.season===3,autumn=cam.season===2;
    const coloursOfLeaf=winter?[0x916847,0x826049]:autumn?[0xb26a38,0xc8964d,0x998142]:
      [0x699141,0x567d33,0x7c9948,0x8caa4a];
    const tint=()=>coloursOfLeaf[Math.floor(rand()*coloursOfLeaf.length)];
    if(tit){
      // Continuous taper through the fork, with an irregular fluted rim.
      // The crest at x=0 is just below the toes.
      const b=v(-.39,-.091,.016),c=v(.36,-.066,0);
      const rings=[
        [-.77,-.84,-.12,.119],[-.63,-.42,-.06,.103],[-.53,-.23,-.03,.096],
        [b.x,b.y,b.z,.094],[-.23,-.077,.026,.078],[-.075,-.061,.012,.066],
        [.073,-.059,-.004,.064],[.195,-.071,-.016,.057],[c.x,c.y,c.z,.054],
        [.48,-.104,-.062,.043],[.69,-.16,-.147,.027]
      ];
      let prev;
      const ridges=Array.from({length:18},(_,i)=>i===0?1:.85+rand()*.26);
      for(let k=0;k<rings.length;k++){
        const [x,y,z,r]=rings[k],next=rings[Math.min(k+1,rings.length-1)],last=rings[Math.max(0,k-1)];
        const a=Math.atan2(next[1]-last[1],next[0]-last[0]);
        const edge=ridges.map((ridge,i)=>{
          const u=(i/9)*pi+Math.sin(k*.7)*.07;
          const h=r*ridge*Math.cos(u);
          return v(x-h*Math.sin(a),y+h*Math.cos(a),z+r*ridge*Math.sin(u));
        });
        if(prev){
          for(let i=0;i<edge.length;i++){
            const j=(i+1)%edge.length;
            const tint=[0x725846,0x634832,0x54402e,0x65513b,0x594633][i%5];
            tri(edge[i],prev[i],edge[j],tint,.79+rand()*.32);
            tri(edge[j],prev[i],prev[j],tint,.81+rand()*.26);
          }
        }
        if(k===rings.length-1)for(let i=0;i<edge.length;i++)
          tri(edge[i],edge[(i+1)%edge.length],v(x,y,z),0xae8654,.84);
        prev=edge;
      }
      twig(b,v(-.58,.17,-.16),.032,.009);
      for(let i=0;i<11;i++){
        const k=i%2?rand()*.31:.72+rand()*.28,p=b.clone().lerp(c,k),side=k<.5?-1:1;
        const q=p.clone().add(v(side*(.08+rand()*.18),rand()*.18-.02,-.07-rand()*.15));
        twig(p,q,.011,.003);
        const n=winter?1:6;
        for(let j=0;j<n;j++)leaf(p.clone().lerp(q,.45+.55*j/n),rand()*2*pi,.09+rand()*.072,rand()*.095-.024,tint());
      }
      leaf(v(.032,.006,0),-.12,.082,.007,tint());
    }else{
      function shelf(x,z,l,w,h,stone){
        const n=10,top=[],mid=[],foot=[];
        for(let i=0;i<n;i++){
          const u=i*(2*pi/n),a=Math.cos(u)*l,b=Math.sin(u)*w,k=.59+rand()*.22;
          top.push(v(x+k*a,h-.018*rand(),z+k*b));
          mid.push(v(x+a,h-.1-rand()*.06,z+b));
          foot.push(v(x+a*1.08,h-.65,z+1.12*b));
        }
        for(let i=0;i<n;i++)tri(v(x,h,z),top[i],top[(i+1)%n],stone,.98-rand()*.09);
        join(top,mid,stone);join(mid,foot,stone);
      }
      shelf(0,0,.63,.4,0,0x554e44);
      shelf(.74,-.13,.37,.36,-.1,0x464744);shelf(-.66,.05,.29,.27,-.16,0x55534e);
      for(let i=0;i<64;i++){
        const u=2*pi*rand(),r=Math.sqrt(rand()),x=.38*r*Math.cos(u),z=.236*r*Math.sin(u);
        leaf(v(x,.003-.009*r,z),rand()*2*pi,.049+rand()*.094,.006+rand()*.012,
          [0x996137,0x865832,0x614735,0x937344,0x645231][i%5]);
      }
      twig(v(-.33,.011,-.07),v(.05,.006,-.18),.009,.004);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.computeVertexNormals();
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.name=tit?'巡护 · 林缘折枝':'巡护 · 火山岩落叶台';mesh.receiveShadow=true;
    scene.add(mesh);return mesh;
  }
  const contact=()=>visitor??staff;
  function tick(t,s){
    if(!home&&!visitor)return;
    const staff=contact();
    const rangeToStaff=staff?dist(cam,staff):Infinity,close=rangeToStaff<26;
    if(close){
      if(!body)body=PeerBody.create(scene,1);
      if(stamp<0||t<stamp||t-stamp>=(rangeToStaff<8?1/19:1/8)){
        const age=stamp<0?.5:Math.min(.25,t-stamp);
        stamp=t;
        const turn=World.angle(Math.atan2(cam.x-staff.x,staff.z-cam.z)-staff.yaw);
        staff.yaw+=Math.sign(turn)*Math.min(Math.abs(turn),age*2.6);
        staff.lod=rangeToStaff<10?2:1;
        // Greet a visitor once on approach, then go back to the field book.
        if(rangeToStaff>11)staff.greeting=null;
        if(rangeToStaff<7.2)staff.greeting??=t;
        const since=staff.greeting==null?4:t-staff.greeting;
        staff.step=t*2.3;
        staff.signal=quiet.matches?0:ease(since/.45)*(1-ease((since-1.12)/.54));
        staff.look=.19*Math.sin(.87*t);
        staff.pitch=-.22*(1-staff.signal)*(.68+.32*Math.cos(t*.94));
        body.update([staff],World.footing);
      }
    }else if(stamp>=0){body.hide();stamp=-1;if(staff)staff.greeting=null}
    if(!subject)return;
    const range=dist(cam,subject);
    if(subject.ledge&&showBird){
      let perch=ledges.get(subject.id);
      if(range<46&&!perch){
        perch=landing(subject.id===10);
        perch.position.set(subject.x,subject.y,subject.z);
        perch.rotation.y=-subject.bearing;
        ledges.set(subject.id,perch);
      }
      if(perch)perch.visible=range<46;
    }
    const clinic=staff?.role==='doctor';
    if(clinic&&close){
      crate??=carrier();crate.visible=true;
      const x=staff.x+.65*Math.cos(staff.yaw),z=staff.z+.65*Math.sin(staff.yaw);
      if(crate.userData.staff!==staff){
        crate.userData.staff=staff;
        crate.position.set(x,World.footing(x,z),z);crate.rotation.y=-staff.yaw;
      }
    }else if(crate)crate.visible=false;
    const view=range<36&&hasImage&&showBird&&!flight;
    if(view&&subject.id===6&&!subject.ring&&['observe','report'].includes(s.phase)){
      line??=makeLine();line.visible=true;line.position.set(subject.x,.005,subject.z);
      line.rotation.y=-subject.bearing;
    }else if(line)line.visible=false;
  }
  function wade(p,t){
    // The same individual initially favours the tangled foot. On the
    // return visit the blue-ringed egret can take several full strides.
    const moving=p.followup&&!quiet.matches;
    const elapsed=moving?Math.max(0,t-(subject.arrived??=t)):0;
    const walk=4*ease(elapsed/2.45);
    const weight=p.ring||quiet.matches?0:.5+.5*Math.sin(t*2.7);
    const stride=.078,feet=[];
    for(let i=0;i<2;i++){
      const {at,lift}=Wildlife.stride(walk,i),side=i?.042:-.042;
      const raise=i?lift:lift+weight*.78;
      feet.push({x:p.x+p.dx*at*stride-p.dz*side,y:p.y+.10*raise,
        z:p.z+p.dz*at*stride+p.dx*side,lift:raise});
    }
    p.x+=p.dx*walk*stride;p.z+=p.dz*walk*stride;
    p.water={wading:true,line:0,feed:0,landed:-Infinity,feet,ring:p.ring};
    p.poseY=1-.024*weight;
    if(moving)fish(p,elapsed%8.3-3.22,subject,walk>0&&walk<4);
  }
  function fish(p,age,contact,walking=false){
    Fishing.waderStrike(p,6,age,true,walking);
    const splash=age+Fishing.contactLead;
    if(splash>=0&&splash<1.36){
      p.water.contact=contact;
      p.spray={age:splash,x:p.x,y:p.water.line,z:p.z,king:false};
    }
  }
  // The last observation is an actual bout of foraging, without touching
  // the bird. Its feet stay put as the neck, bill and morsel move together.
  function forage(p,u){
    const pulse=(a,b,c,d)=>ease((u-a)/(b-a))*(1-ease((u-c)/(d-c)));
    if(p.id===6){
      fish(p,u-1.42,flight);
    }else if(p.id===22){
      const dip=pulse(1.06,1.34,1.52,1.94);
      p.gait={clock:p.time,heading:p.bearing,soil:p.soil,hop:0,dip,
        cock:pulse(.47,.63,.88,1.07),pull:pulse(1.37,1.51,1.64,1.93),
        swallow:pulse(2.02,2.21,2.29,2.57),bite:(u-1.43)/.92};
      p.action={stage:dip>.55?'翻叶捉虫':p.gait.swallow?'吞咽':'侧耳倾听'};
    }else{
      const dip=.38*pulse(.52,.66,.71,.84)+pulse(1.01,1.2,1.29,1.56);
      const swallow=pulse(1.8,1.96,2.06,2.24);
      p.footwork={soil:p.soil,dip,lean:dip*.41,cock:pulse(.72,.85,.94,1.07),
        heading:p.bearing,bite:(u-1.26)/.82};
      p.notice={amount:swallow,pitch:.23*swallow,yaw:0};
      p.action={stage:dip>.55?'啄取幼虫':swallow?'吞咽':'侧头寻找'};
    }
  }
  // Release uses the same wing stroke, per-species mesh, feather plates,
  // autofocus key and exposure path as a wild bird. Bank out over open space.
  function release(t){
    if(!subject||!hasImage||flight)return false;
    const lake=subject.id===6;
    const heading=lake?home.yaw-pi/2+.71:subject.bearing-pi/2+.56;
    flight={start:t,lead:quiet.matches?.55:lake?3.17:2.9,duration:lake?5.7:4.8,heading,speed:lake?7.2:5.2,
      bend:lake?-.36:-.45,height:lake?.32:subject.id===10?.067:.104,
      rate:Wildlife.frequency(subject.id),glide:true};
    return true;
  }
  function path(f,age){
    const a=subject,u=Math.min(1,age/f.duration);
    const mid=f.heading+.5*f.bend*u;
    const run=age*f.speed*(.62+.38*ease(age/1.35));
    const lift=(1-Math.exp(-age*1.18))*2.9+.53*age;
    return {x:a.x+run*Math.cos(mid),y:a.y+f.height+lift,z:a.z+run*Math.sin(mid),lift};
  }
  function sample(t){
    if(!subject||!hasImage||!showBird||!flight&&dist(cam,subject)>46)return null;
    const a=subject,face=Math.cos(a.bearing-cam.yaw)>0?1:-1;
    const p={...a,y:a.y+.009,time:t,wing:-1,mode:'rest',air:0,size:1,poseX:1,poseY:1,
      tilt:0,face,flip:face!==Wildlife.facing(a.id)};
    if(!flight){if(a.id===6)wade(p,t);return p}
    const f=flight,age=t-f.start-f.lead;
    if(age<0){
      if(a.id===6)wade(p,t);
      if(!quiet.matches)forage(p,t-f.start);
      p.untilFlight=-age;return p;
    }
    const u=Math.min(1,age/f.duration),dir=f.heading+f.bend*u;
    const pos=path(f,age);
    const slope=.65*Math.exp(-age/1.42)+.07;
    const action=Wildlife.stroke(a,f,u*.84,Wildlife.flightModel(a.id),slope,f.bend);
    Object.assign(p,{mode:'flight',air:pos.lift,x:pos.x,y:pos.y+action.bob,z:pos.z,
      action,wing:action.wing,dx:Math.cos(dir),dz:Math.sin(dir)});
    return p;
  }
  return {setup,hide,detach,revisit,dispatch,withdraw,get dispatched(){return !!visitor},tick,sample,path,release,blocks:ray=>body?.blocks(ray)??false,
    get active(){return showBird&&hasImage},get person(){return contact()},get bird(){return subject},
    get failed(){return loadError},get leaving(){return flight},
    finished:t=>flight&&t-flight.start>=flight.duration+flight.lead};
})();
