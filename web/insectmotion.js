// One actor per perch, in millimetres. Both lenses sample the same world clock.
const InsectMotion=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,floor}=Math;
  const states=new WeakMap(),feetByRoot=new WeakMap();
  const rest={x:0,y:0,z:0,yaw:0,roll:0,pitch:0,beat:0,stage:'停栖'};
  const ease=v=>{const t=min(1,max(0,v));return t*t*(3-2*t)};

  // Offset in a 52 s cycle. Species sharing a habitat use distinct windows
  // about nine seconds apart. Zero means a walker unless disturbed.
  const first=[0,19,28,10,46,28,10,19,19,0,0,0,37,28,37,28,10,0];
  function nextFlight(id,t){
    if(!first[id])return Infinity;
    const cycle=[8,12,13,16].includes(id)?104:52;
    const n=max(0,floor((t-first[id])/cycle));
    const due=k=>first[id]+k*cycle+.65*sin(k*2.71+id);
    return due(n)>=t?due(n):due(n+1);
  }

  // The six legs in Insects.create share a single mesh below the thorax.
  // Bind once, in model units (100 per body length), before the first step.
  // The fore and hind legs form a tripod with the opposite middle leg.
  function bindFeet(root){
    const base=root.children[0];
    const legs=base?.children.find(n=>n.children.length===1&&n.children[0].isMesh);
    if(!legs)return null;
    const pos=legs.children[0].geometry.attributes.position,rest=pos.array.slice();
    const weight=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++){
      const odd=(pos.getX(i)<0)!==(Math.abs(pos.getZ(i))>6);
      // Pin the hip, flex the lower leg and lift the entire claw together.
      weight[i]=(odd?1:-1)*ease(-pos.getY(i)/legs.position.y);
    }
    return {pos,rest,weight};
  }
  function stride(feet,distance,strength){
    if(!feet||feet.last===distance&&feet.strength===strength)return;
    feet.last=distance;feet.strength=strength;
    const {pos,weight,rest}=feet;
    const phase=distance/12;
    for(const side of [-1,1]){
      const u=(phase+(side===1?.5:0))%1;
      // Planted feet counter the body's forward motion. The airborne
      // tripod passes the planted one and settles before weight transfers.
      const z=12*(.25-u+ease(2*u-1))*strength;
      const y=u>.5?1.85*sin(2*PI*u)**2*strength:0;
      for(let i=0;i<weight.length;i++){
        const w=side*weight[i];
        if(w>0)pos.setXYZ(i,rest[i*3],rest[i*3+1]+w*y,rest[i*3+2]+w*z);
      }
    }
    pos.needsUpdate=true;
  }

  // Short advances along a vein or ridge, separated by long feeding pauses.
  // Distances in hundredths of body length keep the feet on the landing.
  const reach=[126,0,0,0,0,0,0,0,35,19,23,24,29,20,0,0,52,64];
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
    let x=foot.x,z=foot.z,yaw=state.heading;
    s.flight=pose.beat;s.phase=pose.stage;s.airborne=height>.035*size;
    if(reach[id]){
      // Slow down at the current spot in a close view. Never snap the
      // insect back to the centre of its leaf when focus is acquired.
      if(pose===rest)state.walk+=dt*(close?.045:1);
      const u=state.walk%(13+(id*5)%7)-1-(id%4)*.73;
      const progress=ease(u/2.8)-ease((u-6.1)/2.4);
      const distance=progress*reach[id],turn=.21*progress;
      x+=sin(yaw+turn*.5)*distance*size/100;
      z+=cos(yaw+turn*.5)*distance*size/100;
      yaw+=turn;
      const movement=min(1,8*progress,8*(1-progress))*(1-pose.beat);
      if(movement>.02&&pose===rest)s.phase='爬行';
      if(!feetByRoot.has(bug.root))feetByRoot.set(bug.root,bindFeet(bug.root));
      stride(feetByRoot.get(bug.root),distance,movement);
    }
    bug.root.position.set(x+pose.x*range,foot.y+height,z+pose.z*range);
    bug.root.rotation.set(pose.pitch,yaw+pose.yaw,pose.roll,'YXZ');
    bug.tick(t+id*.82,pose.beat);
    contact.position.set(x,foot.y+.15,z);
    contact.material.opacity=max(0,1-height/(size*.25));
    bug.root.updateMatrixWorld(true);
  }
  return {tick};
})();
