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
    return {loft,shell,ball,rod,geometry,get count(){return p.length/3}};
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
  // Compact ducted fans hang below the mantle. Keep the disc and its
  // guard on the same scale so banking never pushes a blade through a wing.
  const motors=[[-231,-195],[231,-195],[-276,209],[276,209]];
  const fanScale=.47,fanY=-97;
  const snow=0xf5f3e9,pearl=0xc6d1d0,amber=0xff990f,teal=0x30ddca;
  // A swept, cambered wing with separate primary fingers. Both surfaces
  // are closed lofts; all the flight feathers share the airframe's draw.
  function plumage(b,s){
    const mist=0xa2b0b3,ash=0x70838a,storm=0x3c515e,smoke=0x52636b;
    function feather(x,y,z,X,Y,Z,w,band,tip){
      const l=Math.hypot(X-x,Z-z),dx=(X-x)/l,dz=(Z-z)/l;
      const bars=[[0,0,storm],[.22,.73,smoke],[.50,1,band],[.62,1,band],
        [.66,.98,storm],[.83,.78,ink],[.93,.48,black],[.96,.35,tip],[1,0,tip]];
      b.loft(bars.map(([f,r,c])=>[f,c,w*r]),6,([f,c,r],a,h)=>{
        // Overlap the vanes like shingles, with a slight twist toward the tip.
        const bow=sin(PI*f),u=a*r+s*bow*7;
        return [s*(x+(X-x)*f)+dz*u,y+(Y-y)*f+bow*7+r*(h*.13+s*a*.105),
          z+(Z-z)*f-s*dx*u,h<0&&f<.63?pearl:c];
      });
    }
    // Inner secondaries hug the body and overlap the fan of outer primaries.
    for(let i=0;i<10;i++){
      const f=i/9;
      feather(66+357*f,29+47*f,-2-34*f,112+515*f,18+48*f,193+26*sin(f*PI)+15*f,
        38,i%3===1?mist:ash,pearl);
    }
    const fingers=[[881,172,-103],[951,180,-45],[971,166,31],[942,142,105],
      [890,117,166],[823,96,202],[751,80,221],[685,68,226],[631,64,215]];
    fingers.forEach(([X,Y,Z],i)=>{
      feather(460-i*4,99-i*3,-139+16*i,X,Y,Z,i<3?30:42,i<3?smoke:mist,i<5?snow:pearl);
    });
    // The leading edge rises at the wrist; a pale band breaks up the
    // slate mantle. Small overlapping coverts soften its trailing edge.
    const mantle=[[43,32,0,0,0],[86,43,103,37,5],[170,62,131,41,12],[285,88,151,39,8],
      [397,105,153,35,-11],[503,117,135,30,-47],[571,121,106,26,-65],
      [654,121,83,20,-71],[730,126,70,14,-69],[804,149,39,9,-77],[876,169,0,0,-78]];
    b.loft(mantle,16,([x,y,d,h,z],u,v)=>{
        const chord=-s*u;
        const c=v<0?(chord>.5?mist:snow):chord<-.84?snow:chord<-.56?pearl:
          chord<.3?(x<565?ash:smoke):chord<.7?storm:pearl;
        return [s*x,y+h*v-21*chord,z+d*chord,c];
      });
    // A second row follows the curved surface instead of sitting on a
    // flat plate. Offset each root toward the leading edge.
    for(let i=0;i<14;i++){
      const base=86+i*36,bar=i%3===0?0x819297:ash;
      b.loft([[0,0,0,bar],[.27,4,19,bar],[.57,6,24,smoke],[.81,6,22,storm],
        [.88,5,19,mist],[.95,3,12,pearl],[1,0,0,ash]],6,([t,y,r,c],u,v)=>{
          const x=base+85*t+s*u*r;
          let j=1;
          while(x>mantle[j][0])j++;
          const a=mantle[j-1],b=mantle[j],f=(x-a[0])/(b[0]-a[0]);
          const at=k=>a[k]+f*(b[k]-a[k]);
          const p=-.81+t*(1.28+.06*sin(i*17))-s*r*u*.005;
          return [s*x,at(1)+at(3)*Math.sqrt(1-p*p)-21*p+y+v*r*.2,at(4)+p*at(2),c];
        });
    }
    for(let i=0;i<12;i++){
      const f=i/11,x=72+f*447;
      const toX=126+f*527,toZ=146+sin(f*PI)*28-114*f**3;
      const fromY=55+f*112-f*f*43;
      const toY=27+f*70;
      b.loft([[0,0,0,storm],[.44,0,34,ash],[.7,0,37,i%2?smoke:storm],
        [.79,0,35,pearl],[.93,0,23,snow],[1,0,0,pearl]],6,([a,_,r,c],u,v)=>
        [s*(x+(toX-x)*a)+r*u,fromY+(toY-fromY)*a+sin(PI*a)*31+v*r*.18,
          -61+(toZ+61)*a-s*u*r*.51,c]);
    }
  }

  function airframe(){
    const b=batch();
    // Carbon chassis, battery cover and the white crown of the decoy.
    b.shell([[-262,25,0,0,ink],[-240,18,48,37,ink],[-176,-4,83,54,ink],[-54,-5,115,66,slate],
      [82,-4,110,57,ink],[167,0,78,38,black],[193,3,56,23,ink],[196,4,0,0,ink]],16);
    b.shell([[-270,47,0,0,snow],[-252,49,54,33,snow],[-202,58,84,62,snow],
      [-155,61,91,65,snow],[-104,51,99,55,pearl],[-93,50,102,54,ink],
      [-81,51,103,52,snow],[8,45,114,49,snow],[111,35,103,41,pearl],
      [149,28,89,32,amber],[157,26,86,31,amber],[173,25,74,25,ink],[175,24,0,0,ink]],18);
    // A hooked, dark-tipped bill and an osprey's swept eye stripe.
    b.shell([[-330,8,0,0,black],[-324,26,12,18,black],[-311,41,21,17,ink],
      [-287,46,27,18,ink],[-273,45,32,21,0xc09b56],[-250,45,38,21,0xe1ac39],
      [-239,45,0,0,brass]],14);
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
      b.loft([[-247,62,0,0,51],[-221,63,12,17,72],[-183,60,12,24,80],[-144,48,10,17,87],
        [-94,42,9,11,94],[-45,50,0,0,106]],10,([z,y,w,h,x],a,v)=>[s*x+w*a,y+h*v,z,ink]);
      b.ball(0xe7ac46,s*82,65,-215,8,13,14);
      b.ball(black,s*88,66,-217,5,9,10);
      b.ball(snow,s*91,70,-221,2,3,3,6);
      b.rod(ink,[s*73,-18,-81],[s*126,-149,-108],13,7);
      b.rod(ink,[s*68,-17,94],[s*126,-149,112],13,7);
      b.rod(black,[s*126,-149,-136],[s*126,-149,130],9);
      b.rod(amber,[s*126,-149,110],[s*126,-149,134],10);
      plumage(b,s);
      b.ball(black,54*s,12,168,26,13,20);
      b.ball(teal,54*s,12,185,19,7,5,8);
    }
    for(let i=-4;i<=4;i++){
      const tip=421-abs(i)**2*2.8;
      b.loft([[91,-3,0,0,ink],[156,1,23,10,slate],[tip-121,16,31,7,0x627984],
        [tip-92,16,33,6,pearl],[tip-69,18,33,6,snow],[tip-64,19,33,5,ink],
        [tip-17,23,25,4,ink],[tip-10,24,21,4,pearl],[tip,26,0,0,snow]],8,
        ([z,y,w,h,c],u,v)=>[i*(z-80)*.132+u*w,y-abs(i)*2+h*v,z,c]);
    }
    for(const [x,z] of motors){
      const s=Math.sign(x);
      const y=h=>fanY+h*fanScale,r=w=>w*fanScale;
      // Pylons attach below the rotor plane, never across the blade tips.
      b.rod(slate,[s*74,-46,z*.29],[x,y(58),z],15,9);
      b.rod(ink,[s*98,13,z*.28],[x*.63,y(67),z*.63],10,7);
      b.shell([[32,0,black],[36,33,ink],[58,39,slate],[79,40,black],
        [87,44,amber],[98,44,orange],[105,44,black],[124,39,slate],
        [130,21,ink],[150,15,black],[154,0,ink]].map(([h,w,c])=>[y(h),z,r(w),r(w),c]),12,x,true);
      b.shell([[80,209,ink],[85,219,ink],[115,219,slate],[127,214,pearl],
        [122,208,ink],[80,209,ink]].map(([h,w,c])=>[y(h),z,r(w),r(w),c]),28,x,true);
      b.ball(z<0?amber:s<0?0xff5e45:teal,x,y(97),z+Math.sign(z)*r(217),12,4,3,8);
      for(let j=0;j<3;j++){
        const a=Math.atan2(-z,-x)+2*PI*j/3;
        b.rod(ink,[x,y(66),z],[x+r(211)*cos(a),y(98),z+r(211)*sin(a)],4,3,5);
      }
    }
    // A single bend target softens the wingtips without animating the
    // fan mounts or attaching individual meshes to each feather.
    const g=b.geometry(),pos=g.attributes.position,delta=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){
      const span=Math.max(0,abs(pos.getX(i))-.38);
      delta[i*3+1]=-.24*span*span;
    }
    g.morphTargetsRelative=true;
    g.morphAttributes.position=[new T.BufferAttribute(delta,3)];
    return g;
  }
  // All four rotors share one transparent draw. Radially faded slip discs
  // approximate a shutter exposure. The darker blade pairs counter-rotate.
  function rotors(){
    const pos=[],tint=[],idx=[],color=new T.Color();
    function vertex(x,z,c,a){
      color.setHex(c);tint.push(color.r,color.g,color.b,a);
      pos.push(x*.001*fanScale,0,z*.001*fanScale);return pos.length/3-1;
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
        rotors.setMatrixAt(i,matrix.setPosition(x*.001,(fanY+136*fanScale)*.001,z*.001));
      }
      rotors.instanceMatrix.needsUpdate=true;
    };
    rotors.userData.spin(.65,true);
    return rotors;
  }
  // A young mallard decoy: cream breast, a broken saddle and two buff
  // flank flashes. Both light and dark areas follow the actual contours.
  const breast=0xffe7a2,flax=0xf6cf74,buff=0xd8a454,ochre=0xb47938,
    chestnut=0x87522d,walnut=0x5a3725,umber=0x39251d,coffee=0x271c18;
  function downTint(a,b,t){
    t=Math.max(0,min(1,t));
    const channel=k=>Math.round(((a>>k)&255)*(1-t)+((b>>k)&255)*t);
    return (channel(16)<<16)|(channel(8)<<8)|channel(0);
  }
  // The moving neck overlaps the breast. Give both surfaces the same
  // radial normals through the join, even when the head turns.
  function downGeometry(b,head,downCount=b.count){
    const g=b.geometry(),p=g.attributes.position,n=g.attributes.normal;
    const tangent=new T.Vector3(),normal=new T.Vector3();
    for(let i=0;i<downCount;i++){
      const y=p.getY(i)+(head ? .198 : 0),z=p.getZ(i)+(head ? 0 : .140);
      const mix=min(1,(y-.101)/.028,(.189-y)/.033,(.107-abs(z))/.033);
      if(mix<=0)continue;
      tangent.set(p.getX(i),.022,z).normalize();
      normal.fromBufferAttribute(n,i).lerp(tangent,mix).normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
    }
    // Stable object-space coordinates for fine down on both moving parts.
    const uv=new Float32Array(2*p.count);
    // The lens housing stays smooth by sampling one texel, even at close range.
    for(let i=0;i<downCount;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      uv[2*i]=(x+.76*z)*8;
      uv[2*i+1]=(y-.26*z+.21*x)*11;
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    return g;
  }
  // Small tile of short wisps. Its own seed keeps wildlife randomisation
  // independent of how often a player opens the vehicle picker.
  let downPixels;
  function downTexture(){
    const n=128;
    if(!downPixels){
      let seed=121;
      const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
      downPixels=new Uint8Array(n*n*4).fill(255);
      for(let j=0;j<6700;j++){
        const x=random()*n,y=random()*n,d=random()-.5,ink=50*random()+12;
        for(let k=0;k<5;k++){
          const index=4*(((y+k)&127)*n+((x+k*d)&127));
          const a=255-ink*sin((k+.5)*PI/5);
          downPixels[index]=a;
          downPixels[index+1]=a;
          downPixels[index+2]=a;
        }
      }
    }
    const map=new T.DataTexture(downPixels,n,n);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.generateMipmaps=true;
    map.minFilter=T.LinearMipmapLinearFilter;
    map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    return map;
  }
  // A short round port follows the breast, fixed to the bow as the head turns.
  function bowCamera(b){
    // Each ring is [depth, finish, radius]. Tilt the face to match the down.
    const y=80;
    b.loft([[-241,0x194454,0],[-240.5,0x295463,4],[-238.5,0x0f2832,8.5],
      [-238,black,10],[-240,ink,11],[-240,0x918064,12],[-239.5,0xb69668,13],
      [-238,walnut,13.5],[-236,ochre,14.5],[-234,buff,16],[-222,breast,18]],24,
      ([z,c,r],u,v)=>[r*u,y+r*v,z+.23*r*v,c]);
    b.ball(white,-3.5,y+3.5,-240,1.7,1.3,.9,8);
    b.ball(0x73c8c9,3.5,y-2.5,-241,.85,.8,.6,6);
  }
  function duckBoat(){
    const b=batch();
    // Cross-sections lift the neck directly out of the breast. The head
    // pivots inside the last few rings so a sideways glance has no collar.
    b.loft([[-239,59,0,0,0],[-237,59,19,19,0],[-232,59,39,39,0],[-222,60,62,61,0],
      [-201,65,83,81,0],[-177,73,96,99,0],[-148,75,106,105,0],
      [-118,73,114,103,0],[-97,65,119,95,0],[-78,56,123,87,0],
      [-62,51,126,82,.86],[-40,47,128,82,.72],[-20,45,128,82,.55],[0,43,129,84,.52],[26,42,128,85,.54],
      [51,42,125,85,.43],[104,40,111,84,.36],[151,43,94,75,.45],
      [181,49,77,65,.55],[207,60,54,48,.6],[229,71,29,26,.78],
      [244,77,0,0,.82]],32,([z,y,w,h,edge],u,v,i)=>{
        const top=v+.12*sin(i*9+z*.09)+.07*sin(i*13+z*.28),rise=y+h*v;
        const back=downTint(0x613721,0x99643d,(sin(i*7+z*.16)+cos(i*9-z*.07))*.28+.53);
        const wash=downTint(breast,flax,(1+.7*cos(i*9+z*.16)+.3*sin(i*6-z*.23))*.19*min(1,(z+235)/115));
        const under=downTint(0xb67941,wash,rise/38);
        const c=edge?downTint(under,back,.5+(top-edge)*2.1):under;
        const neck=min(1,Math.max(0,(rise-91)/64));
        return [w*u*(1-.13*neck),rise,z,c];
      });
    // Short fanned tail. Most of its length nests inside the rump.
    for(let j=-2;j<=2;j++){
      const end=253-abs(j)*13+j*2;
      b.loft([[127,80,0,0,walnut],[165,91,26,20,walnut],
        [190,101,22,13,chestnut],[end-28,111,20,10,walnut],
        [end-9,125,13,6,chestnut],[end,129,0,0,buff]],8,
        ([z,y,w,h,c],u,v)=>[j*(z-110)*.15+w*u,y-abs(j)*6+h*v,z,c]);
    }
    for(const s of sides){
      // Folded coverts with a lifted tip and a pair of warm shoulder bars.
      b.loft([[-96,68,0,0,89],[-69,70,21,24,95],[-45,73,31,37,101],
        [-12,74,35,43,102],[27,75,36,43,100],[67,77,35,40,97],
        [106,79,32,35,87],[139,85,28,29,76],[165,91,24,19,65],
        [189,101,14,11,58],[206,110,0,0,53]],20,([z,y,w,h,x],u,v)=>{
          const flash=Math.max(0,min(1,(-20-z)/46,(.65-v)*1.55),min(1,(z-68)/48,(175-z)/43,(.48-v)*1.7));
          const warm=downTint(umber,chestnut,v+.25+.23*sin(z*.23+v*7));
          const c=downTint(warm,flax,Math.max(flash,(-v-.46)*1.4));
          return [s*x+u*w,y+h*v,z,c];
        });
      // Arc the feathers over the folded wing, spreading toward the rear.
      for(let j=0;j<5;j++){
        const start=-58+5*j, end=[76,92,112,141,154][j];
        b.loft([[start,0,0,0,chestnut],[start+30,0,11,5,walnut],
          [end-49,0,13,6,j%2?0x64391f:0x794629],[end-20,0,12,5,walnut],
          [end-9,0,9,5,j%2?chestnut:ochre],[end,0,0,0,buff]],8,
          ([z,_,w,d,c],u,v)=>{
            const angle=.85-.235*j+.46*(z-start)/(end-start)+s*v*w*.024;
            const x=101-.0015*z*z+(35-.00042*z*z+u*d)*cos(angle)-Math.max(0,-19-z)*.28;
            const y=73+.057*z+(42-.00076*z*z+u*d)*sin(angle);
            return [s*x,y,z,c];
          });
      }
      // Small overlapping upper scapulars avoid a uniformly brown back.
      for(let j=0;j<3;j++){
        const start=-54+j*8,end=[88,107,139][j];
        b.loft([[start,0,0,0,chestnut],[start+30,0,15,5,chestnut],
          [end-54,0,20,6,j%2?0x835338:0x68432e],[end-27,0,17,5,walnut],
          [end-13,0,12,3,j===1?ochre:chestnut],[end,0,0,0,ochre]],8,
          ([z,_,w,h,c],u,v)=>{
            const x=32+j*19+12*sin((z+64)/55)+w*u;
            return [s*x,127-.0022*x*x-.00017*z*z+h*v*s-Math.max(0,-24-z)*.32-Math.max(0,z-end+18)*.28,z,c];
          });
      }
      // Dark stern outlets lie just above the water.
      b.rod(umber,[s*41,20,160],[s*41,20,196],13,11);
      b.rod(black,[s*41,20,196],[s*41,20,200],8,8);
    }
    b.ball(umber,0,126,44,13,4,21,12);
    b.ball(ink,0,129,44,8,3,14);
    b.ball(0x79ccc0,0,131,46,4,2,5);
    const downCount=b.count;
    bowCamera(b);
    return downGeometry(b,false,downCount);
  }
  function duckHead(){
    const b=batch();
    // A narrow dark eye stripe widens toward the nape. The intermediate
    // rings follow the stripe, allowing soft edges without extra textures.
    b.loft([[-99,0,0,0,breast],[-86,0,53,54,breast],[-75,0,62,63,breast],[-58,0,64,66,breast],
      [-41,0,72,77,breast],[-23,0,81,85,0xffdd89],[-12,0,83,89,0xffdb82],
      [0,0,83,90,buff],[5,0,83,90,walnut],[12,0,82,90,coffee],
      [19,.5,81,89,walnut],[23,1,80,88,buff],[29,1,78,86,breast],
      [38,2,74,82,flax],[44,3,70,78,ochre],[50,4,67,74,chestnut],
      [54,4,64,70,walnut],[63,5,54,61,walnut],[71,5,41,48,chestnut],
      [77,6,25,30,0x774625],[80,7,0,0,0x825336]],36,([y,z,w,d,c],u,v,i)=>{
        const nape=Math.max(0,-v),fleck=sin(i*18+y*.7);
        const shape=Math.max(0,min(1,(y+41)/34,(63-y)/25));
        const mask=12*(v-.5)-44*Math.max(0,v-.5)+2.1*sin(6*v-1);
        const shift=shape*(mask+1.42*fleck);
        if(y>=-41&&y<=54){
          const back=downTint(walnut,chestnut,.3+fleck*.19);
          c=downTint(c,back,(nape-.68)*3.6*min(1,(y+49)/19));
          if(v>.71&&y>=0&&y<=23)c=downTint(c,buff,(v-.71)*3.8);
          if(y===-12||y===-23)c=downTint(c,ochre,(-v+.06)*.92);
          if(y===-23)c=downTint(c,walnut,.86-abs(v+.31)*2.9);
          if(y>=44)c=downTint(c,umber,.10+fleck*.19);
        }
        const a=1-.000094*shift*(y+4);
        return [u*w*a,y+shift,z-d*v*a,c];
      });
    // Broad rounded spatula, dark nail at the tip and a thin mouth seam.
    b.shell([[-165,-20,0,0,0x553833],[-160,-21,19,6,0xc4784e],
      [-149,-20,31,8,0xdf9460],[-128,-20,34,9,0xe7a06c],
      [-104,-18,33,10,0xd78e5b],[-75,-18,41,10,ochre]],18);
    b.shell([[-170,-16,0,0,coffee],[-162,-16,24,4,umber],
      [-148,-15,34,4,walnut],[-128,-15,35,4,coffee],[-104,-15,35,4,coffee],
      [-85,-15,40,4,walnut],[-73,-15,40,3,ochre]],18);
    b.shell([[-172,-13,0,0,coffee],[-168,-12,17,5,0x46302c],
      [-157,-11,30,8,0x755146],[-146,-10,36,9,0xa56a51],[-130,-8,35,11,0x995c42],
      [-111,-6,33,14,0x785044],[-97,-3,36,18,0x664335],
      [-85,-2,41,19,0x604235],[-67,-3,44,21,walnut]],20);
    for(const s of sides){
      b.ball(umber,s*14,5,-115,3.7,2.5,6,8);
      // The eyes move with the head, independently of the fixed camera.
      b.loft([[-7,0,0,0,walnut],[-3,0,15,15,walnut],
        [-1,0,13.4,13,0x8d6037],[.7,0,12.7,12.5,0x221916],
        [2.7,0,10.5,10.5,0x0e1619],[4.9,0,6.3,6.3,0x11161a],[5.8,0,0,0,0x0d1114]],20,
        ([r,_,w,h,c],u,v)=>[s*(69.5+.84*r)-.54*w*u,12+h*v,-46-.54*r-s*.84*w*u,c]);
      b.ball(white,s*71,16,-53,2.9,2.9,2.9,8);
      b.ball(0xc5d6d7,s*74.8,11,-50.7,1.15,1.15,1.15,6);
    }
    return downGeometry(b,true);
  }
  // Use the same transparent draw for the water contact, broken reflection
  // and trailing waves. No reflection framebuffer or second scene pass.
  function wake(){
    const pos=[],colors=[],idx=[];
    function band(i,n){
      if(!i)return;
      const k=pos.length/3-n;
      for(let j=k;j<k+n-1;j++)idx.push(j-n,j-n+1,j,j-n+1,j+1,j);
    }
    // A low-resolution inverted silhouette. The vertex shader intersects
    // the sightline to each point with the lake and adds small wave offsets.
    // It needs no depth reads and covers just the water below this one boat.
    function echo(z,y,w,h,d){
      for(let i=0;i<=18;i++){
        const a=i*2*PI/18;
        for(let j=0;j<=12;j++){
          const v=j*PI/12,b=sin(v),q=cos(v),depth=y-h*q;
          pos.push(w*cos(a)*b,-depth,z+d*sin(a)*b);
          const top=q<-.48;
          colors.push(top ? .06 : .39,top ? .035 : .22,top ? .018 : .063,
            (.58-1.92*depth)*(.73+.24*cos(i+2*j)));
        }
        band(i,13);
      }
    }
    echo(-.14,.196,.082,.079,.083);
    echo(-.012,.061,.128,.059,.221);
    for(let i=0;i<=52;i++){
      const a=2*PI*i/52;
      const rip=.026*sin(4*a)+.022*sin(7*a),light=Math.max(0,.19+.30*cos(3*a)+.15*sin(5*a));
      for(const [r,c,alpha] of [[.4,0,.98],[.8,0,.96],[.96,0,.72],[1.11+rip,0,.17],
        [1.14+rip,1,light],[1.19+rip,1,0],[1.3-rip,1,0],[1.33-rip,1,.32*light],[1.38-rip,1,0]]){
        pos.push(.117*r*cos(a),.003,.192*r*sin(a)-.025);
        colors.push(.019+.69*c,.028+.72*c,.022+.66*c,alpha);
      }
      band(i,9);
    }
    const atRest=idx.length;
    function strip(n,at){
      for(let i=0;i<=n;i++){
        const [x,z,width,alpha]=at(i/n);
        for(let j=-1;j<=1;j++){
          pos.push(x+j*width,.005,z);colors.push(.74,.88,.87,j===0?alpha:0);
        }
        band(i,3);
      }
    }
    for(const s of sides){
      strip(18,t=>[s*(.02+.132*Math.sqrt(t)+.082*t),-.227+.73*t,.019,.68*sin(PI*t)**.5]);
      for(let i=0;i<2;i++)strip(16,t=>[s*(.061+.247*t+.017*i),.105+.15*i+.74*t,.034,.48*sin(PI*t)]);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,4));g.setIndex(idx);
    const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.6,side:T.DoubleSide,depthWrite:false});
    m.forceSinglePass=true;
    const phase={value:0},flow={value:0};
    m.onBeforeCompile=shader=>{
      shader.uniforms.rippleTime=phase;
      shader.uniforms.wakeSpeed=flow;
      shader.vertexShader='uniform float rippleTime, wakeSpeed;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 mvPosition=modelMatrix*vec4(transformed,1.);
        if(position.y<0.){
          float lake=modelMatrix[3].y;
          float depth=-position.y;
          vec3 ray=cameraPosition-mvPosition.xyz;
          float t=clamp(depth/max(.01,ray.y),0.,1.);
          mvPosition.xz+=t*ray.xz;
          float wave=sin(259.*depth+rippleTime*2.3+position.x*10.);
          mvPosition.xz+=vec2(wave,cos(wave*3.+rippleTime))*(.004+.18*depth);
          mvPosition.y=lake+.001;
          vColor.a*=max(0.,.46+.76*wave);
          vColor.a*=1.-.85*smoothstep(.12,.23,abs(position.z));
          // Light scattered from the flanks fades before the outline.
          vColor.a*=1.-.86*smoothstep(.07,.131,abs(position.x));
        }else if(position.y>.004){
          vColor.a*=wakeSpeed*(.79+.21*sin(position.z*36.-rippleTime*7.));
        }
        mvPosition=viewMatrix*mvPosition;
        gl_Position=projectionMatrix*mvPosition;`);
    };
    const mesh=new T.Mesh(g,m);
    mesh.userData={atRest,phase,flow};mesh.visible=false;
    return mesh;
  }

  function create(kind){
    const root=new T.Group(),bird=kind==='bird';
    root.name='BioModel-'+kind;
    const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:bird?24:8,specular:bird?0x27292b:0x0b0907});
    if(!bird)mat.map=downTexture();
    const hull=new T.Mesh(bird?airframe():duckBoat(),mat);
    root.add(hull);
    if(bird){
      hull.add(rotors());
    }else{
      const head=new T.Mesh(duckHead(),mat);
      head.position.set(0,.198,-.140);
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
      hull.morphTargetInfluences[0]=still?0:.31+.17*sin(time*2.7)+.12*sin(time*4.1)+.34*abs(turn);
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
      spray.scale.x=1+(still?0:.018*sin(time*3));
      spray.userData.phase.value=still?0:time;
      spray.userData.flow.value=flow;
    }
  }
  function dispose(group){
    const resources=new Set();
    group.traverse(part=>{
      if(part.isMesh){resources.add(part.geometry);resources.add(part.material)}
      if(part.material?.map)resources.add(part.material.map);
      if(part.isInstancedMesh)resources.add(part);
    });
    for(const r of resources)r.dispose();
    group.clear();
  }
  return {create,update,dispose};
})();
