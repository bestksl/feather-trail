// Small remote cameras. Authored in mm, emitted in metres with the nose along -Z.
// Batch per moving part and instance the four rotors for the mobile renderer.
const BioModel=(()=>{
  const T=THREE,{sin,cos,PI,abs,min}=Math;
  const ink=0x172731,black=0x091722,slate=0x395266,steel=0x87a1ab,white=0xe7eadd,
    cream=0xfff2cf,orange=0xf49a29,brass=0xb36828,blue=0x67e5ed,sides=[-1,1];
  function batch(){
    const p=[],tint=[],indices=[],color=new T.Color();
    function point(x,y,z,c){
      p.push(x*.001,y*.001,z*.001);
      color.setHex(c);
      tint.push(Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255));
      return p.length/3-1;
    }
    // A loft starts and ends either on a pole or inside another part.
    function loft(rows,n,at){
      let prev;
      for(const row of rows){
        const ring=[];
        const count=row[2]===0?1:n;
        for(let i=0;i<count;i++){
          const a=i*PI*2/n;
          ring.push(point(...at(row,cos(a),sin(a),i)));
        }
        if(prev)for(let i=0;i<n;i++){
          const j=(i+1)%n;
          if(prev.length>1)indices.push(prev[i],prev[j],ring[i%count]);
          if(count>1)indices.push(ring[i],prev[j%prev.length],ring[j]);
        }
        prev=ring;
      }
    }
    // [longitudinal position, height, half width, half depth, finish]
    function shell(rows,n=14,x=0,upright=false){
      loft(rows,n,([z,y,w,h,c],a,b)=>upright?[x+w*a,z,y-h*b,c]:[x+w*a,y+h*b,z,c]);
    }
    function ball(c,x,y,z,w,h,d,n=10){
      shell([-1,-.76,-.32,.32,.76,1].map(f=>{
        const k=Math.sqrt(1-f*f);return [z+d*f,y,w*k,h*k,c];
      }),n,x);
    }
    function rod(c,from,to,r,t=r,n=8){
      const a=new T.Vector3(...from),z=new T.Vector3(...to).sub(a);
      const x=new T.Vector3(0,1,0);
      if(abs(z.y)>.9*z.length())x.set(1,0,0);
      x.cross(z).normalize();
      const y=new T.Vector3().crossVectors(z,x).normalize();
      loft([[0,0,0],[0,0,r],[1,0,t],[1,0,0]],n,([f,_,w],u,v)=>{
        const q=a.clone().addScaledVector(z,f).addScaledVector(x,u*w).addScaledVector(y,v*w);
        return [q.x,q.y,q.z,c];
      });
    }
    function geometry(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('color',new T.Uint8BufferAttribute(tint,3,true));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
      return g;
    }
    return {loft,shell,ball,rod,geometry};
  }
  // The objective's stepped bezel, recessed glass and glints share the shell draw.
  function optics(b,y,z,r){
    b.shell([[-.4,0,0,blue],[-.39,.24,.24,0x12788f],[-.31,.55,.55,black],
      [-.43,.69,.69,ink],[-.43,.79,.79,steel],[-.4,.82,.82,black],[-.33,.94,.94,ink],
      [-.27,.96,.96,orange],[-.16,.96,.96,orange],[-.14,1,1,slate],[.25,1,1,black],
      [.35,1.12,1.12,steel],[1,1.12,1.12,ink]].map(([d,w,h,c])=>[z+d*r,y,w*r,h*r,c]),20);
    b.ball(white,-.23*r,y+.27*r,z-.4*r,.13*r,.084*r,.06*r,6);
    b.ball(blue,.34*r,y-.2*r,z-.4*r,.067*r,.067*r,.05*r,5);
  }
  // The feathered fairings sit BETWEEN the four arms. Keep the rotors
  // well clear of them, even when viewed straight down in a bank.
  const motors=[[-405,-281],[405,-281],[-440,257],[440,257]];
  const snow=0xf5f3e9,pearl=0xc6d1d0,amber=0xff990f,teal=0x30ddca;
  function airframe(){
    const b=batch();
    // Carbon chassis, battery cover and the white crown of the decoy.
    b.shell([[-262,25,0,0,ink],[-240,18,48,37,ink],[-176,-4,83,54,ink],[-54,-5,115,66,slate],
      [82,-4,110,57,ink],[167,0,78,38,black],[193,3,56,23,ink],[196,4,0,0,ink]],16);
    b.shell([[-270,47,0,0,snow],[-252,49,54,33,snow],[-202,58,84,62,snow],
      [-155,61,91,65,snow],[-104,51,99,55,pearl],[-93,50,102,54,ink],
      [-81,51,103,52,snow],[8,45,114,49,snow],[111,35,103,41,pearl],
      [149,28,89,32,amber],[157,26,86,31,amber],[173,25,74,25,ink],[175,24,0,0,ink]],18);
    b.shell([[-332,8,0,0,brass],[-313,25,21,17,amber],[-279,34,36,19,amber],
      [-259,36,39,22,orange],[-241,40,38,19,brass]],12);
    b.shell([[-81,89,0,0,black],[-52,91,36,8,slate],[57,80,45,11,slate],
      [88,74,39,7,ink],[98,71,0,0,ink]],10);
    for(let i=0;i<4;i++)b.ball(ink,0,99-i*2.3,-24+i*21,31,3,7,8);
    // Stabilized camera below the beak. The visible hinge and deck lights
    // are baked into the hull, so they carry no per-frame object cost.
    b.rod(ink,[0,-23,-181],[0,-74,-181],37,30,10);
    b.ball(ink,0,-89,-185,67,57,65,14);
    optics(b,-87,-246,46);
    for(const s of sides){
      b.rod(slate,[s*58,-12,-164],[s*66,-85,-180],18,16);
      b.rod(steel,[s*48,-85,-180],[s*74,-85,-180],19,19);
      b.rod(ink,[s*74,-85,-180],[s*78,-85,-180],14,14);
      b.ball(black,s*70,59,-217,15,24,43,12);
      b.ball(amber,s*80,60,-225,9,15,15);
      b.ball(black,s*86,62,-228,7,10,11);
      b.ball(snow,s*90,68,-231,3,4,4,6);
      b.rod(ink,[s*73,-18,-81],[s*126,-149,-108],13,7);
      b.rod(ink,[s*68,-17,94],[s*126,-149,112],13,7);
      b.rod(black,[s*126,-149,-136],[s*126,-149,130],9);
      b.rod(amber,[s*126,-149,110],[s*126,-149,134],10);
      // Kingfisher-like broken bar down each mantle. The mirrored wing
      // sections are in this same world-space batch (a right-handed basis).
      const vane=rows=>b.loft(rows,8,([x,y,d,h,z,c],u,v)=>[s*x,y+h*v,z-s*d*u,c]);
      vane([[52,10,0,0,7,slate],[93,27,122,18,8,snow],[149,28,107,15,14,snow],
        [181,32,89,16,21,pearl],[208,33,75,12,27,amber],[225,33,63,10,30,amber],
        [236,32,60,8,36,ink],[302,29,37,6,67,ink],[349,32,0,0,93,steel]]);
      for(let i=0;i<6;i++){
        const end=330-i*29,back=129+i*10;
        vane([[98,13,0,0,-42+i*24,slate],[130,16,27,9,-30+i*24,slate],
          [end-50,15,26,6,back-46,i%2?0x536577:0x364758],[end-21,17,19,4,back-25,black],
          [end,19,0,0,back,i<2?amber:ink]]);
      }
      b.ball(black,54*s,12,168,26,13,20);
      b.ball(teal,54*s,12,185,19,7,5,8);
    }
    // Splayed tail, kept narrow enough to leave the rear motors exposed.
    for(let i=-3;i<=3;i++){
      const tip=388-abs(i)*22;
      b.loft([[112,-3,0,0,ink],[159,1,23,8,slate],[tip-64,7,29,6,i%2?ink:slate],
        [tip-57,9,30,6,pearl],[tip-38,12,29,5,snow],[tip-32,13,27,4,ink],[tip-10,18,24,4,ink],
        [tip,19,0,0,ink]],8,([z,y,w,h,c],u,v)=>[i*(z-85)*.178+u*w,y+h*v,z,c]);
    }
    for(const [x,z] of motors){
      // Flat, chamfered booms with high-visibility cuffs and struts.
      const s=Math.sign(x),f=Math.sign(z);
      b.loft([[.13,0,0,0,ink],[.21,1,56,25,ink],[.53,33,35,20,slate],[.64,41,33,23,ink],
        [.65,42,33,23,snow],[.76,55,32,22,snow],[.78,56,32,22,amber],[.85,66,30,21,amber],
        [.86,67,30,21,black],[1,86,26,18,ink],[1.02,86,0,0,ink]],8,
        ([t,y,r,h,c],u,v)=>[x*t+f*r*u*.55,y+h*v,z*t-s*r*u*.83,c]);
      b.rod(ink,[s*80,-21,z*.2],[x*.76,42,z*.76],10,7,6);
      b.shell([[32,z,0,0,black],[36,z,33,33,ink],[58,z,39,39,slate],[79,z,40,40,black],
        [87,z,44,44,amber],[98,z,44,44,orange],[105,z,44,44,black],[124,z,39,39,slate],
        [130,z,21,21,ink],[150,z,15,15,black],[154,z,0,0,ink]],12,x,true);
      b.ball(f<0?amber:s<0?0xff5e45:teal,x,66,z+35,24,10,8);
      // Circular prop guards let a 150 px rear silhouette read as a quad.
      b.shell([[91,z,209,209,ink],[92,z,219,219,ink],[109,z,219,219,slate],
        [115,z,214,214,steel],[112,z,208,208,ink],[91,z,209,209,ink]],28,x,true);
      for(let j=0;j<3;j++){
        const a=Math.atan2(-z,-x)+2*PI*j/3;
        b.rod(ink,[x,66,z],[x+211*cos(a),98,z+211*sin(a)],8,5,5);
      }
    }
    return b.geometry();
  }
  // All four rotors share one transparent draw. Radially faded slip discs
  // approximate a shutter exposure. The darker blade pairs counter-rotate.
  function rotors(){
    const pos=[],tint=[],idx=[],color=new T.Color();
    function vertex(x,z,c,a){
      color.setHex(c);tint.push(color.r,color.g,color.b,a);
      pos.push(x*.001,0,z*.001);return pos.length/3-1;
    }
    for(let j=0;j<32;j++){
      const a=2*PI*j/32,d=2*PI*(j+1)/32;
      const v=(r,f,c,alpha)=>vertex(r*cos(f),r*sin(f),c,alpha);
      let p=v(22,a,ink,.07),q=v(22,d,ink,.07);
      for(const [r,c,opacity] of [[165,slate,.17],[184,white,.32],[198,ink,.10]]){
        const u=v(r,a,c,opacity),w=v(r,d,c,opacity);
        idx.push(p,u,q,q,u,w);p=u;q=w;
      }
    }
    for(const s of sides){
      let prev;
      for(const [x,z,w,c] of [[8,0,10,black],[52,-10,17,ink],[121,-11,20,slate],
        [160,-2,15,ink],[165,0,14,orange],[180,6,11,amber],[196,9,4,black]]){
        const v=vertex(s*x,s*(z-w),c,.95),w2=vertex(s*x,s*(z+w),c,.95);
        if(prev!=null)idx.push(prev,v,w2,prev,w2,prev+1);
        prev=v;
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(tint,4));g.setIndex(idx);
    const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false});
    m.forceSinglePass=true;
    const rotors=new T.InstancedMesh(g,m,4),matrix=new T.Matrix4();
    rotors.instanceMatrix.setUsage(T.DynamicDrawUsage);
    rotors.userData.spin=(t,preview=false)=>{
      m.opacity=preview?1:.43;
      for(let i=0;i<4;i++){
        const [x,z]=motors[i];
        matrix.makeRotationY((i===0||i===3?1:-1)*t+i*1.28);
        rotors.setMatrixAt(i,matrix.setPosition(x*.001,.136,z*.001));
      }
      rotors.instanceMatrix.needsUpdate=true;
    };
    rotors.userData.spin(.65,true);
    return rotors;
  }
  // A small, plain decoy. The dark eyes are the two camera windows.
  // Nothing sticks out of the forehead or on top of the duckling.
  const down=0xffce44,lemon=0xffe079,honey=0xef9d1d,belly=0xffedac;
  function duckBoat(){
    const b=batch();
    b.shell([[-238,55,0,0,down],[-231,53,44,49,down],[-197,53,89,84,lemon],
      [-147,51,116,99,lemon],[-80,45,131,110,down],[-15,43,132,113,down],
      [63,43,122,103,down],[125,46,106,89,down],[178,59,84,65,honey],
      [202,65,59,47,honey],[222,62,33,28,honey],[233,64,0,0,honey]],20);
    b.shell([[93,-122,84,84,down],[145,-129,73,72,belly],[181,-130,64,66,down]],16,0,true);
    // Upturned, three-lobed tail and rounded folded wings.
    for(const s of [-1,0,1]){
      b.shell([[100,72,0,0,honey],[155,86,41,36,down],[205,107,33,32,lemon],
        [235,132-abs(s)*12,19,14,down],[250,162-abs(s)*24,0,0,down]],10,s*34);
    }
    for(const s of sides){
      b.shell([[-110,74,0,0,honey],[-93,76,24,36,honey],[-57,79,31,54,lemon],
        [12,84,35,50,lemon],[74,94,31,34,down],[115,107,17,19,honey],[146,126,0,0,honey]],14,s*111);
      for(let i=0;i<2;i++)b.ball(i?down:belly,s*(125-7*i),66-17*i,35,19,19,65,10);
      b.ball(ink,s*64,21,158,28,17,35,8);
      b.rod(slate,[s*64,21,170],[s*64,21,198],18,14);
      b.rod(black,[s*64,21,197],[s*64,21,201],10,10);
    }
    // Recessed status lamp flush with the buoyant back.
    b.ball(honey,0,151,1,26,7,33);
    b.ball(ink,0,155,1,18,6,24);
    b.ball(blue,0,160,1,11,3,11);
    return b.geometry();
  }
  function duckHead(){
    const b=batch(),eye=0x271f18;
    b.shell([[-89,0,0,0,belly],[-82,0,57,61,belly],[-64,0,86,84,lemon],
      [-34,-2,104,101,lemon],[-6,-2,109,107,lemon],[26,0,105,102,down],
      [53,3,94,91,down],[77,9,74,71,down],[94,12,47,46,down],
      [100,13,21,21,lemon],[102,14,0,0,lemon]],20,0,true);
    // Two soft curls on the crown make the silhouette readable from behind.
    for(const s of sides){
      b.shell([[79,10,16,18,down],[95,12,19,23,down],[110,21,14,18,lemon],
        [122,42,8,12,lemon],[123,62,0,0,down]].map(([h,...rest])=>[h*(s<0?1:.927),...rest]),10,s*14,true);
    }
    // A flattened orange bill, with separate upper and lower curves.
    b.shell([[-174,-24,0,0,honey],[-167,-24,26,8,orange],[-148,-21,46,12,orange],
      [-115,-21,45,18,0xf9891f],[-89,-23,43,17,orange],[-72,-23,0,0,orange]],16);
    b.shell([[-173,-24,0,0,brass],[-166,-23,27,4,brass],[-148,-22,46,5,0xb44a15],
      [-110,-21,46,3,0xb44a15],[-86,-26,44,2,0xb44a15]],14);
    b.shell([[-174,-19,0,0,0xffae34],[-168,-18,28,8,0xffad2a],[-150,-16,48,10,0xff9724],
      [-125,-13,43,16,0xff9c21],[-95,-10,48,19,0xff9413],[-70,-15,0,0,0xf78a0d]],16);
    for(const s of sides){
      b.ball(brass,s*17,2,-126,4,3,7,8);
      b.ball(0xffa15a,s*89,-20,-57,10,9,17);
      b.ball(eye,s*75,11,-74,15,18,15,14);
      b.ball(0x131e23,s*78,13,-77,13,15,13,12);
      b.ball(0xffffff,s*84-2,19,-86,5,5,5,8);
      b.ball(cream,s*87,9,-82,2.6,2.6,2.6,6);
    }
    return b.geometry();
  }
  // Two narrow Kelvin-wave crests plus the bow line. Vertex alpha fades
  // the trailing edge without textures, particles or per-frame buffer writes.
  function wake(){
    const pos=[],colors=[],idx=[];
    // Even at rest a little broken glint and contact shadow anchor the
    // decoy to the water. Store them at the start of the same wake draw.
    for(let i=0;i<=36;i++){
      const a=2*PI*i/36,k=pos.length/3;
      const light=.32+.16*cos(3*a)+.15*sin(5*a);
      for(const [r,c,alpha] of [[.48,0,.8],[.86,0,.62],[1.19,0,0],[1.24,1,light],[1.3,1,0]]){
        pos.push(.146*r*cos(a),.006,.225*r*sin(a));
        colors.push(.02+.8*c,.07+.88*c,.08+.92*c,alpha);
      }
      if(i)for(let j=k;j<k+4;j++)idx.push(j-5,j-4,j,j-4,j+1,j);
    }
    const atRest=idx.length;
    function strip(n,at){
      for(let i=0;i<=n;i++){
        const [x,z,width,alpha]=at(i/n),k=pos.length/3;
        for(let j=-1;j<=1;j++){
          pos.push(x+j*width,.007,z);colors.push(.8,.98,1,j===0?alpha:0);
        }
        if(i)idx.push(k-3,k-2,k,k-2,k+1,k,k-2,k-1,k+1,k-1,k+2,k+1);
      }
    }
    for(const s of sides){
      strip(18,t=>[s*(.02+.14*Math.sqrt(t)+.09*t),-.228+.73*t,.024,Math.sin(PI*t)**.5]);
      for(let i=0;i<2;i++)strip(16,t=>[s*(.084+.24*t+.02*i),.11+.15*i+.74*t,.034,.72*sin(PI*t)]);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,4));g.setIndex(idx);
    const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false});
    m.forceSinglePass=true;
    const mesh=new T.Mesh(g,m);mesh.userData.atRest=atRest;mesh.visible=false;
    return mesh;
  }
  function create(kind){
    const root=new T.Group(),bird=kind==='bird';
    root.name='BioModel-'+kind;
    const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:bird?30:16,specular:bird?0x27292b:0x151313});
    const hull=new T.Mesh(bird?airframe():duckBoat(),mat);
    root.add(hull);
    if(bird){
      hull.add(rotors());
    }else{
      const head=new T.Mesh(duckHead(),mat);
      head.position.set(0,.235,-.132);
      hull.add(head);root.add(wake());
    }
    return root;
  }
  function update(group,time,speed,turn,still=false){
    const hull=group.children[0];
    if(group.children.length===1){
      // Keep the quad level at rest. Tilt the chassis and the motors
      // together in flight. The stabilized sensor is independent of roll.
      hull.position.y=still?0:.008*sin(time*3);
      hull.rotation.x=-min(.15,.014*speed);
      if(group.visible&&!still)hull.children[0].userData.spin(time*17);
    }else{
      hull.position.y=still?0:.004*sin(time*3.4);
      hull.rotation.x=(still?0:.022*sin(time*2.2))+min(.06,.022*speed);
      hull.rotation.z=(still?0:.018*sin(time*3.4-.7))-turn*.05;
      // Look over a shoulder while drifting, then face the bow under power.
      const head=hull.children[0],idle=1-min(1,speed/1.05);
      const glance=still?0:Math.pow(Math.max(0,cos((time-.82)*.92)),4)*idle;
      head.rotation.y=turn*-.55+glance*1.91+(still?0:.13*sin(time*2.2));
      head.rotation.z=glance*.11;
      const spray=group.children[1],flow=min(1,speed/1.8);
      spray.visible=true;
      spray.geometry.setDrawRange(0,flow>.018?Infinity:spray.userData.atRest);
      spray.rotation.y=-turn*.22*flow;
      spray.scale.x=1+(still?0:.025*sin(time*5));
      spray.material.opacity=.32+.28*flow;
    }
  }
  function dispose(group){
    const resources=new Set();
    group.traverse(part=>{
      if(part.isMesh){resources.add(part.geometry);resources.add(part.material)}
      if(part.isInstancedMesh)resources.add(part);
    });
    for(const r of resources)r.dispose();
    group.clear();
  }
  return {create,update,dispose};
})();
