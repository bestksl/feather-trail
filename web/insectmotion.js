// One actor per perch, in millimetres. Both lenses sample the same world clock.
const InsectMotion=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,floor}=Math;
  const states=new WeakMap(),feetByRoot=new WeakMap();
  const rest={x:0,y:0,z:0,yaw:0,roll:0,pitch:0,beat:0,stage:'停栖'};
  const ease=v=>{const t=min(1,max(0,v));return t*t*(3-2*t)};

  // Offset in a 104 s cycle. Species sharing a habitat use distinct windows
  // about nine seconds apart. Zero means a walker unless disturbed.
  const first=[0,19,28,10,46,28,10,19,19,0,0,0,37,28,37,28,10,0,
    55,64,73,55,64,55,55,64,73,82,55,82, 64,55,73,64,82,91, 0,0,0,0,0,0,91,73,0,91,91,0];
  function nextFlight(id,t){
    if(!first[id])return Infinity;
    const cycle=104;
    const n=max(0,floor((t-first[id])/cycle));
    const due=k=>first[id]+k*cycle+.65*sin(k*2.71+id);
    return due(n)>=t?due(n):due(n+1);
  }

  // The six legs in Insects.create share a single mesh below the thorax.
  // Bind once, in model units (100 per body length), before the first step.
  // The fore and hind legs form a tripod with the opposite middle leg.
  function bindFeet(root){
    const base=root.children[0];
    const legs=base?.children.find(n=>n.children[0]?.userData.claws);
    if(!legs)return null;
    const mesh=legs.children[0],pos=mesh.geometry.attributes.position,rest=pos.array.slice();
    const weight=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++){
      // Pin the hip, flex the lower leg and lift the entire claw together.
      weight[i]=ease(-pos.getY(i)/legs.position.y);
    }
    return {pos,rest,weight,claws:mesh.userData.claws};
  }
  function stride(feet,distance,strength,s,x,z,yaw,ground,landed){
    if(!feet||feet.last===distance&&feet.strength===strength&&feet.landed===landed)return;
    feet.last=distance;feet.strength=strength;feet.landed=landed;
    const {pos,weight,rest,claws}=feet;
    const unit=Insects.sizes[s.id]/100,c=cos(yaw)*unit,d=sin(yaw)*unit;
    const phase=distance/12;
    for(const tip of claws){
      const u=(phase+(tip.side===1?.5:0))%1;
      // Planted feet counter the body's forward motion. The airborne
      // tripod passes the planted one and settles before weight transfers.
      const dz=12*(.25-u+ease(2*u-1))*strength;
      const lift=u>.5?1.85*sin(2*PI*u)**2*strength:0;
      const tipY=landed&&s.support?s.support(x+c*tip.x+d*(tip.z+dz),z-d*tip.x+c*(tip.z+dz)):ground;
      const dy=lift+landed*min(12,max(-16,(tipY-ground)/unit));
      for(let i=tip.start;i<tip.end;i++){
        const w=weight[i];
        if(w>0)pos.setXYZ(i,rest[i*3],rest[i*3+1]+w*dy,rest[i*3+2]+w*dz);
      }
    }
    pos.needsUpdate=true;
    // Drape the small contact shadow over the same curved surface.
    if(s.support&&landed&&feet.shadow!==distance){
      const {contact,support}=s,attr=contact.geometry.attributes.position;
      for(let i=0;i<attr.count;i++)
        attr.setZ(i,support(x+attr.getX(i)*contact.scale.x,z-attr.getY(i)*contact.scale.y));
      attr.needsUpdate=true;feet.shadow=distance;
    }
  }

  // Short advances along a vein or ridge, separated by long feeding pauses.
  // Distances in hundredths of body length keep the feet on the landing.
  const reach=[126,0,0,0,0,0,0,0,35,19,23,24,29,20,0,0,52,64,
    0,0,0,0,0,0,0,0,0,0,0,0, 0,0,0,0,0,0, 128,143,22,18,56,53,25,23,31,0,0,27];
  function tick(s,t,close){
    const {id,bug,foot,contact}=s,size=Insects.sizes[id];
    // A site may unload a distant model. Keep its timing on the point,
    // never its geometry, so revisiting does not change the flight arc.
    const point=s.point||s;
    let state=states.get(point);
    if(!state){
      state={last:t,walk:0,heading:bug.root.rotation.y};
      states.set(point,state);
    }
    s.depart??=nextFlight(id,t);
    const dt=max(0,t-state.last);
    state.last=t;
    // Keep the scale of a trip fixed, even when the photographer changes
    // lenses in mid-air. A manual start uses the original close flight.
    if(s.start==null&&t>=s.depart){
      s.start=s.depart;
      state.start=s.start;
      state.range=close?1:min(15,276/size);
    }
    let pose=rest;
    if(s.start!=null){
      if(state.start!==s.start){state.start=s.start;state.range=1}
      pose=MicroFlight.pose(id,t-s.start);
      if(pose.done){
        s.start=state.start=null;
        s.depart=nextFlight(id,t+8);
        pose=rest;
      }
    }
    const range=pose===rest?1:state.range;
    const height=pose.y*range;
    let x=foot.x,z=foot.z,yaw=state.heading,distance=0,movement=0;
    s.flight=pose.beat;s.phase=pose.stage;s.airborne=height>.035*size;
    if(reach[id]){
      // Slow down at the current spot in a close view. Never snap the
      // insect back to the centre of its leaf when focus is acquired.
      if(pose===rest)state.walk+=dt*(close?.045:1);
      const u=state.walk%(13+(id*5)%7)-1-(id%4)*.73;
      const progress=ease(u/2.8)-ease((u-6.1)/2.4);
      const turn=.21*progress;
      distance=progress*reach[id];
      x+=sin(yaw+turn*.5)*distance*size/100;
      z+=cos(yaw+turn*.5)*distance*size/100;
      yaw+=turn;
      movement=min(1,8*progress,8*(1-progress))*(1-pose.beat);
      if(movement>.02&&pose===rest)s.phase='爬行';
    }
    const ground=s.support?.(x-foot.x,z-foot.z)??0;
    if(reach[id]||s.support){
      if(!feetByRoot.has(bug.root))feetByRoot.set(bug.root,bindFeet(bug.root));
      stride(feetByRoot.get(bug.root),distance,movement,s,x-foot.x,z-foot.z,yaw,ground,1-ease(height/(size*.12)));
    }
    bug.root.position.set(x+pose.x*range,foot.y+ground+height,z+pose.z*range);
    bug.root.rotation.set(pose.pitch,yaw+pose.yaw,pose.roll,'YXZ');
    bug.tick(t+id*.82,pose.beat);
    contact.position.set(x,foot.y+.15,z);
    contact.material.opacity=max(0,1-height/(size*.25));
    bug.root.updateMatrixWorld(true);
  }
  return {tick};
})();
