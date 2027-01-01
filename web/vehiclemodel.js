// Field vehicles. All dimensions in metres, ground at Y=0, nose along -Z.
// One indexed hull, one set of instanced wheels and one batch of contacts.
// No image loads. Only the shared cycle adds a fourth draw for its drivetrain.
const VehicleModel=(()=>{
  const T=THREE,PI=Math.PI,TAU=2*PI,V=(...a)=>new T.Vector3(...a);
  const specs={
    bike:{width:.74,length:1.80,height:1.35,seats:[[0,.74,.06],[0,.75,.39]]},
    cycle:{width:.72,length:1.84,height:1.14,seats:[[0,.83,.17]]},
    trike:{width:1.52,length:2.94,height:1.90,seats:[[0,.85,-.4],[-.32,.85,.46],[.32,.85,.46]]},
    jeep:{width:2.12,length:4.10,height:2.14,seats:[[-.42,.87,-.35],[.42,.87,-.35],[-.42,.87,.63],[.42,.87,.63]]},
    wrc:{width:1.875,length:4.128,height:1.58,seats:[[-.35,.52,.035],[.35,.52,.035]]}
  };
  const ink=0x192329,iron=0x37464c,steel=0x8e9ca1,chrome=0xd2d9d6,coal=0x10171b,
    ivory=0xfff2cf,amber=0xff9a2c,ruby=0xef3227,seat=0x543a32,tan=0xa5643c,
    sides=[-1,1],palette=new Map();
  function rgb(color){
    if(!palette.has(color))palette.set(color,new T.Color(color));
    return palette.get(color);
  }
  function batch(){
    const pos=[],norm=[],tint=[],idx=[],n=V(),dir=V();
    // Winding is defined by ordered cross-sections from bottom to top.
    function polygon(vertices,color){
      const offset=pos.length/3,c=rgb(color),v=vertices[0];
      n.subVectors(vertices[1],v).cross(dir.subVectors(vertices[2],v)).normalize();
      for(const p of vertices){
        pos.push(p.x,p.y,p.z);
        norm.push(Math.round(n.x*127),Math.round(n.y*127),Math.round(n.z*127));
        tint.push(Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255));
      }
      for(let i=2;i<vertices.length;i++)idx.push(offset,offset+i-1,offset+i);
    }
    function loft(rings,color){
      const count=rings[0].length;
      for(let k=1;k<rings.length;k++){
        const a=rings[k-1],b=rings[k];
        for(let i=0;i<count;i++){
          const j=(i+1)%count;
          polygon([a[i],a[j],b[j],b[i]],color);
        }
      }
      polygon(rings[0].reverse(),color);polygon(rings[rings.length-1],color);
    }
    // Octagonal coachwork. A small top bevel highlights metal panel edges.
    function box(c,x,y,z,w,h,d,corner=0,bevel=0,rx=0,ry=0,rz=0){
      const turn=(rx||ry||rz)?new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)):null;
      function ring(dy,inset){
        const a=w*.5-inset,b=d*.5-inset,s=Math.min(a*.92,b*.92,corner);
        const xy=s?[[-a+s,-b],[-a,-b+s],[-a,b-s],[-a+s,b],[a-s,b],[a,b-s],[a,-b+s],[a-s,-b]]:
          [[-a,-b],[-a,b],[a,b],[a,-b]];
        return xy.map(([u,v])=>{
          const point=V(u,dy,v);
          if(turn)point.applyQuaternion(turn);
          point.x+=x;point.y+=y;point.z+=z;
          return point;
        });
      }
      const rings=[ring(-h*.5,0)];
      if(bevel)rings.push(ring(h*.5-bevel,0));
      rings.push(ring(h*.5,bevel));loft(rings,c);
    }
    function rod(c,a,b,r,steps=8,end=r){
      const origin=V(...a),target=V(...b);
      const axis=V().subVectors(target,origin).normalize();
      const right=V().crossVectors(axis,Math.abs(axis.x)<.85?V(1,0,0):V(0,1,0)).normalize();
      const up=V().crossVectors(axis,right);
      const circle=(center,radius)=>Array.from({length:steps},(_,i)=>{
        const t=(i+.5)*TAU/steps;
        return center.clone().addScaledVector(right,Math.cos(t)*radius).addScaledVector(up,Math.sin(t)*radius);
      });
      loft([circle(origin,r),circle(target,end)],c);
    }
    // A rounded stamped panel, shaped by elliptical horizontal sections.
    function bubble(color,x,y,z,w,h,d,tilt=0,edges=14,power=.8){
      const cs=Math.cos(tilt),sn=Math.sin(tilt);
      const smooth=t=>Math.sign(t)*Math.pow(Math.abs(t),power);
      const offset=pos.length/3,c=rgb(color);
      const gradient=t=>Math.sign(t)*Math.pow(Math.abs(t),2-power);
      const levels=[-.998,-.858,-.54,0,.54,.858,.998];
      levels.forEach((v,k)=>{
        const r=Math.sqrt(1-v*v),dy=smooth(v)*h*.5;
        for(let i=0;i<edges;i++){
          const a=TAU*i/edges,u=r*Math.cos(a),q=-r*Math.sin(a),dz=smooth(q)*d*.5;
          pos.push(x+w*.5*smooth(u),y+dy*cs-dz*sn,z+dy*sn+dz*cs);
          n.set(gradient(u)/w,gradient(v)/h,gradient(q)/d).normalize();
          norm.push(Math.round(127*n.x),Math.round(127*(n.y*cs-n.z*sn)),Math.round(127*(n.y*sn+n.z*cs)));
          tint.push(Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255));
          const start=offset+k*edges,j=start+(i+1)%edges;
          if(k)idx.push(start+i-edges,j-edges,j,start+i-edges,j,start+i);
          if(i>1&&k===0)idx.push(start,start+i,start+i-1);
          if(i>1&&k===levels.length-1)idx.push(start,start+i-1,start+i);
        }
      });
    }
    // Visible annular strips only. Adjacent wheel rings never need end caps.
    function annulus(c,s,x1,x2,r1,r2,steps=20){
      const ring=(x,r,i)=>V(s*x,r*Math.cos(i*TAU/steps),s*r*Math.sin(i*TAU/steps));
      for(let i=0;i<steps;i++){
        polygon([ring(x1,r1,i),ring(x1,r1,i+1),ring(x2,r2,i+1),ring(x2,r2,i)],c);
      }
    }
    function geometry(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('normal',new T.Int8BufferAttribute(norm,3,true));
      geo.setAttribute('color',new T.Uint8BufferAttribute(tint,3,true));
      geo.setIndex(idx);geo.computeBoundingSphere();
      return geo;
    }
    return {box,rod,bubble,annulus,geometry,polygon,get vertices(){return pos.length/3}};
  }
  // Tyres, cast rims, brake discs and tread share the same axle.
  function wheel(radius,width,hub,bike){
    const {box,rod,annulus,geometry}=batch(),r=radius,h=width*.5;
    const rim=bike?0xffefc4:steel;
    annulus(ink,1,-h*.74,h*.74,r*(bike?.995:.955),r*(bike?.995:.955));
    if(!bike)for(let i=0;i<20;i++){
      const a=i*TAU/20;
      box(0x22292c,0,r*.957*Math.cos(a),r*.957*Math.sin(a),h*1.74,r*.083,r*.195,0,0,a);
    }
    for(const s of sides){
      let x=h*.74,y=bike?.995:.955;
      function step(c,u,v){
        annulus(c,s,x,u,r*y,r*v);
        x=u;y=v;
      }
      step(0x22282b,h,.845);
      step(ink,h+.005,bike?.771:.595);
      step(rim,h+.011,bike?.608:.533);
      step(iron,h+.012,.481);
      step(coal,h+.014,.3);
      step(steel,h+.016,.209);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        box(bike?chrome:0x768890,s*(h+.018),r*.34*Math.cos(a),r*.34*Math.sin(a),
          .017,r*(bike?.418:.47),r*(bike?.134:.126),0,0,a+.14);
      }
      step(ink,h+.032,.212);
      step(hub,h+.039,.146);
      rod(chrome,[s*(h+.037),0,0],[s*(h+.046),0,0],r*.143,10,r*.081);
    }
    return geometry();
  }
  function equipment({box,rod},mark){
    function lamp(x,y,z,r,face=-1,glass=0xfff8d1){
      const lens=(c,a,b,w)=>rod(c,[x,y,z+a*r*face],[x,y,z+b*r*face],r*w,12);
      lens(ink,0,.52,1.16);lens(steel,.52,.63,1);lens(glass,.63,.71,.84);
      box(0xffffff,x-.19*r,y+.26*r,z+.72*r*face,r*.92,.14*r,.004);
    }
    function roll(x,y,z,w,r,color){
      rod(color,[x-w*.5,y,z],[x+w*.5,y,z],r,12);
      for(const s of sides){
        const u=x+s*w*.5;
        rod(tan,[u,y,z],[u+s*.012,y,z],r*.74,12);
        rod(color,[u+s*.012,y,z],[u+s*.018,y,z],r*.46,12);
        rod(ink,[x+s*w*.28,y,z],[x+s*w*.35,y,z],r+.008,12);
      }
    }
    function crate(x,y,z,w,h,d,color){
      box(color,x,y,z,w,h,d,.03,.01);box(iron,x,y+h*.33,z,w+.02,h*.19,d+.02,.03);
      for(const s of sides){
        box(ink,x+s*w*.29,y,z,.037,h+.016,d+.023);
        box(steel,x+s*w*.29,y+h*.19,z+d*.5+.017,.043,.045,.013);
      }
    }
    function chair(x,y,z,w,head){
      box(ink,x,y-.086,z,w+.04,.15,.48,.065,.018);
      box(tan,x,y-.041,z,w,.086,.49,.056,.018);
      const back=z+.208;
      box(seat,x,y+.201,back,w,.566,.116,.031,.02,-.107);
      box(tan,x,y+.221,back-.056,w-.056,.433,.05,.013,.01,-.107);
      box(mark,x,y+.36,back+.095,w-.073,.064,.018);
      if(head){
        rod(steel,[x,y+.44,back+.026],[x,y+.586,back+.026],.027);
        box(seat,x,y+.572,back+.026,w*.69,.14,.14,.028,.011);
      }
    }
    function mirror(s,x,y,z){
      rod(steel,[s*x*.7,y-.129,z-.054],[s*x,y,z],.016);
      box(ink,s*x,y,z,.135,.1,.058,.014,.006,0,s*.16);
      box(0x9bc1c9,s*x,y,z+.03,.114,.083,.015,0,0,0,s*.16);
    }
    function grips(w,y,z){
      for(const s of sides){
        rod(steel,[0,y-.10,z-.11],[s*w,y,z],.021);
        rod(ink,[s*w,y,z],[s*(w+.126),y,z],.029);
      }
    }
    return {lamp,roll,crate,chair,mirror,grips};
  }
  function bike(parts,mark){
    const {box,rod,bubble}=parts;
    const mint=0x4edcbe,green=0x19aa96,cream=0xffefd3,hide=0xbb7043,gold=0xe69d3d,
      white=0xfff9de;
    // Low step-through platform and curved electric battery fairing.
    box(green,0,.211,.061,.407,.101,.932,.084,.016);
    box(cream,0,.252,-.119,.415,.064,.513,.083,.014);
    box(0x787361,0,.282,-.178,.345,.016,.287,.048);
    for(const s of sides){
      rod(iron,[s*.09,.227,.628],[s*.09,.292,.066],.045);
      rod(steel,[s*.088,.225,-.616],[s*.088,.639,-.503],.022);
      rod(green,[s*.088,.225,-.616],[s*.088,.353,-.581],.034);
      rod(steel,[s*.168,.327,.256],[s*.261,.327,.256],.022);
      box(ink,s*.244,.344,.256,.096,.032,.087,.014);
    }
    bubble(green,0,.392,.183,.367,.317,.528,-.068,12,.58);
    for(const s of sides){
      box(cream,.181*s,.403,.125,.014,.041,.154,.002,0,-.123);
    }
    bubble(mint,0,.572,.29,.454,.314,.898,-.028);
    // Rounded wings over the motor; the central inset carries a little
    // white-eye on a branch. Team ribbons run underneath the seat.
    for(const s of sides){
      const x=s*.189;
      bubble(green,x,.48,.433,.184,.319,.665,-.073);
      bubble(mint,s*.209,.497,.435,.184,.295,.658,-.073);
      bubble(cream,s*.275,.517,.44,.082,.187,.429,-.072,12);
      const dot=(c,u,v,w,r,n=12)=>rod(c,[s*u,v,w],[s*(u+.006),v,w],r,n);
      dot(0x8ba32a,.315,.52,.43,.069);
      dot(white,.321,.533,.41,.034);
      dot(ink,.327,.534,.41,.023);
      dot(white,.333,.542,.403,.008,7);
      box(gold,s*.321,.517,.355,.014,.029,.047,0,0,.12);
      for(let k=0;k<2;k++)box(mark,s*.315,.52-k*.028,.545,.014,.014,.06,0,0,-.142);
    }
    bubble(cream,0,.652,.27,.443,.095,.801,-.025,16,.58);
    bubble(hide,0,.691,.261,.432,.115,.789,-.036,16,.57);
    box(0x814e38,0,.694,.248,.434,.112,.035,.014,0,-.033);
    // Passenger handle, tail light, reflector and small luggage rack.
    for(const s of sides){
      rod(steel,[s*.161,.592,.529],[s*.194,.731,.677],.023);
      rod(steel,[s*.194,.731,.677],[s*.13,.729,.753],.023);
      rod(iron,[s*.133,.477,.653],[s*.063,.427,.816],.016);
    }
    rod(steel,[-.13,.729,.753],[.13,.729,.753],.023);
    bubble(iron,0,.568,.732,.268,.15,.127,0,10);
    bubble(ruby,0,.575,.777,.22,.109,.077,0,10);
    box(cream,0,.421,.821,.198,.112,.019,0,0,.257);
    box(mark,0,.421,.834,.158,.061,.017,0,0,.257);
    // Scooped apron, front mudguard and vestigial running light.
    bubble(mint,0,.456,-.648,.26,.141,.488,.052,14);
    bubble(cream,0,.478,-.674,.094,.122,.429,.064,12);
    bubble(green,0,.516,-.41,.474,.668,.167,-.297,14,.59);
    bubble(mint,0,.537,-.428,.482,.662,.161,-.295,16,.61);
    bubble(cream,0,.682,-.548,.224,.583,.125,.176,12);
    for(const s of sides){
      rod(gold,[s*.186,.734,-.53],[s*.186,.734,-.565],.039,10);
      rod(0xffcb4a,[s*.186,.734,-.564],[s*.186,.734,-.578],.031,10);
    }
    rod(steel,[0,.811,-.494],[0,1.064,-.453],.042);
    bubble(mint,0,1.065,-.452,.48,.21,.184,.06,14);
    // Brass-rimmed headlamp, milky lens and domed instrument binnacle.
    rod(green,[0,1.083,-.459],[0,1.083,-.592],.131,20,.151);
    rod(gold,[0,1.083,-.59],[0,1.083,-.628],.15,20,.14);
    rod(0x956434,[0,1.083,-.628],[0,1.083,-.635],.121,20);
    bubble(0xffe79c,0,1.083,-.629,.23,.231,.073,0,16,1);
    bubble(white,-.024,1.113,-.655,.097,.076,.03,0,10);
    bubble(iron,0,1.103,-.375,.189,.103,.084,.35,10);
    bubble(0x9aeadd,0,1.118,-.351,.134,.067,.067,.35,10);
    for(const s of sides){
      rod(steel,[s*.132,1.051,-.446],[s*.279,1.058,-.377],.021);
      rod(hide,[s*.234,1.056,-.397],[s*.342,1.06,-.355],.027,10);
      rod(gold,[s*.327,1.059,-.36],[s*.344,1.06,-.354],.028,10);
      rod(iron,[s*.196,1.062,-.451],[s*.318,1.063,-.43],.009);
      rod(steel,[s*.217,1.039,-.414],[s*.265,1.177,-.431],.012);
      rod(steel,[s*.265,1.177,-.431],[s*.304,1.228,-.446],.012);
      bubble(mint,s*.306,1.251,-.445,.121,.126,.07,0,12);
      rod(steel,[s*.306,1.251,-.43],[s*.306,1.251,-.406],.058,14);
      rod(0xb8e1ed,[s*.306,1.251,-.406],[s*.306,1.251,-.399],.048,14);
    }
    // Slatted front basket, leather tabs and two pieces of rolled canvas.
    for(const s of sides){
      rod(iron,[s*.101,.748,-.482],[s*.117,.622,-.753],.013);
      rod(iron,[s*.116,.821,-.485],[s*.116,.804,-.715],.012);
    }
    box(0x9f6639,0,.73,-.729,.337,.21,.236,.041,.012);
    for(let i=0;i<5;i++)box(0xd99a58,0,.644+.042*i,-.729,.352,.025,.254,.042,.003);
    box(0xf2c986,0,.837,-.73,.365,.036,.27,.042);
    for(const s of sides){
      box(hide,s*.103,.742,-.859,.038,.21,.022);
      box(gold,s*.103,.784,-.874,.025,.04,.011);
    }
    rod(cream,[-.101,.829,-.697],[.143,.909,-.683],.039,10);
    bubble(mark,-.073,.849,-.743,.16,.085,.121,-.21,10);
  }
  // Shared pedal cycle. Both wheels reuse a single open, cross-laced rim.
  const gold=0xffbe0c,ochre=0xe88b0b,cycleRadius=.345,crank=.165;
  function cycleWheel(){
    const {box,rod,annulus,geometry}=batch();
    const strip=(c,x,u,r,v)=>annulus(c,1,x,u,r,v,28);
    const r=cycleRadius;
    strip(coal,-.014,.014,r,r);
    for(const s of sides){
      const edge=(c,x,u,y,v)=>annulus(c,s,x,u,y,v,28);
      edge(ink,.014,.024,r,.334);
      edge(ink,.024,.022,.334,.311);
      edge(chrome,.022,.022,.311,.306);
      edge(gold,.022,.018,.306,.296);
      edge(ochre,.018,.014,.296,.291);
      rod(iron,[s*.024,0,0],[s*.046,0,0],.035,10,.024);
    }
    strip(steel,.014,-.014,.291,.291);
    rod(steel,[-.033,0,0],[.033,0,0],.027,12);
    for(let i=0;i<20;i++){
      const t=i*TAU/20,s=i%2?-1:1,a=t+(i%4<2?.83:-.83);
      rod(steel,[s*.024,.024*Math.cos(a),.024*Math.sin(a)],
        [s*.007,.295*Math.cos(t),.295*Math.sin(t)],.0032,3);
    }
    // Split amber prisms are visible from either side as the wheels turn.
    for(const s of sides)box(amber,0,s*.21,0,.021,.034,.076,.008);
    return geometry();
  }
  function cycle(parts,mark){
    const {box,rod,bubble}=parts,{lamp}=equipment(parts);
    const tube=(a,b,r,c=gold)=>rod(c,a,b,r,r<.01?4:7);
    // Low, swept step-through tubes; no motor or passenger compartment.
    const hub=[0,.30,0],head=[0,.761,-.411];
    tube(hub,[0,.687,.126],.035);
    tube(hub,[0,.426,-.125],.039);
    tube([0,.402,-.11],[0,.634,-.217],.039);
    tube([0,.607,-.19],[0,.724,-.312],.039);
    tube([0,.701,-.287],head,.039);
    tube([0,.512,.069],[0,.573,-.082],.017);
    tube([0,.566,-.072],[0,.666,-.233],.017);
    tube([0,.728,-.422],[0,.873,-.38],.04);
    tube([0,.853,-.385],[0,.887,-.376],.043,iron);
    tube([0,.876,-.381],[0,1.017,-.346],.022,ink);
    // Seat post, clamp, sprung saddle with a narrower nose.
    tube([0,.652,.114],[0,.797,.164],.022,steel);
    tube([0,.659,.116],[0,.696,.129],.039,ink);
    bubble(ink,0,.798,.194,.223,.078,.206,.04,10,.72);
    bubble(ink,0,.798,.095,.103,.06,.178,-.01,10);
    bubble(iron,0,.776,.187,.184,.06,.195,0,8);
    // Closely fitted guards, with a small gap to the rolling tyres.
    function guard(z,start,end,n,c){
      const r=.374,step=(end-start)/n;
      for(let i=0;i<n;i++){
        const a=start+(i+.5)*step;
        box(c,0,.345+r*Math.cos(a),z+r*Math.sin(a),.081,.018,2*r*Math.tan(step/2)+.003,0,0,a);
      }
    }
    guard(-.55,-.86,1.19,9,ink);
    guard(.55,-1.38,1.26,11,gold);
    for(const s of sides){
      const rear=[s*.055,.345,.55],front=[s*.055,.345,-.55];
      tube([s*.046,.3,0],rear,.017);
      tube([0,.645,.115],[s*.057,.589,.194],.016);
      tube([s*.057,.589,.194],rear,.016);
      tube(front,[s*.046,.48,-.493],.021);
      tube([s*.049,.475,-.495],[s*.052,.742,-.42],.023);
      tube([s*.052,.742,-.42],head,.023);
      for(const z of [-.55,.55]){
        rod(ink,[s*.041,.345,z],[s*.067,.345,z],.022,8);
        rod(chrome,[s*.067,.345,z],[s*.073,.345,z],.014,6);
      }
      // Ring lock and solar-powered return panel on the rear mudguard.
      tube([s*.061,.537,.304],[s*.061,.647,.281],.031,ink);
      tube(rear,[s*.042,.497,.891],.006,iron);
      tube(front,[s*.044,.526,-.22],.006,iron);
      tube(front,[s*.061,.786,-.654],.008,iron);
      tube([s*.038,.828,-.392],[s*.104,.782,-.609],.012,ink);
    }
    box(ink,0,.638,.283,.174,.077,.089,.021,.013);
    box(mark,0,.678,.283,.129,.011,.053,.008);
    box(ink,0,.724,.658,.116,.042,.184,.012,.008,-.29);
    box(0x415269,0,.744,.646,.096,.009,.119,.004,0,-.29);
    box(ruby,0,.694,.746,.097,.037,.018,.006,0,-.29);
    // Enclosed chain line and round, two-tone chaincase.
    const ring=(c,x,y,z,r,d)=>rod(c,[x,y,z],[x+d,y,z],r,16);
    box(ochre,.047,.322,.274,.046,.103,.577,.015,.004,-.082);
    box(gold,.071,.326,.305,.012,.071,.473,0,0,-.082);
    box(ivory,.078,.34,.329,.003,.011,.357,0,0,-.082);
    ring(gold,.018,.3,0,.112,.062);
    ring(ink,.08,.3,0,.081,.004);
    ring(ochre,.084,.3,0,.054,.003);
    ring(iron,-.095,.3,0,.031,.19);
    ring(gold,.03,.345,.55,.05,.04);
    ring(steel,.07,.345,.55,.019,.009);
    // Swept-back grips match the pilot's hands. Separate brake levers,
    // bundled brake cable and bell stay below the rider's line of sight.
    for(const s of sides){
      tube([0,1.009,-.348],[s*.14,1.024,-.375],.018,ink);
      tube([s*.134,1.024,-.376],[s*.226,1.06,-.303],.017,ink);
      tube([s*.215,1.056,-.31],[s*.345,1.06,-.252],.024,coal);
      tube([s*.215,1.056,-.31],[s*.231,1.056,-.303],.026,gold);
      tube([s*.202,1.049,-.316],[s*.223,1.041,-.372],.009,iron);
      tube([s*.223,1.041,-.372],[s*.32,1.035,-.33],.009,steel);
      tube([s*.189,1.045,-.327],[s*.122,.936,-.418],.005,ink);
      tube([s*.122,.936,-.418],[0,.792,-.405],.005,ink);
    }
    box(iron,0,1.022,-.352,.084,.035,.074,.009,.005);
    box(mark,0,1.042,-.352,.061,.008,.053,.005);
    tube([.166,1.033,-.351],[.166,1.073,-.351],.009,ink);
    bubble(chrome,.166,1.075,-.351,.068,.039,.068,0,8);
    // Flared wire basket. Three continuous hoops, open sides and top.
    box(ink,0,.794,-.612,.306,.025,.224,.024);
    const point=(i,j,t)=>[i*(.15+.049*t),.8+.214*t,-.612+j*(.108+.047*t)];
    for(const t of [0,.43,1])for(const s of sides){
      const r=t===1?.013:.007;
      tube(point(s,-1,t),point(s,1,t),r,ink);
      tube(point(-1,s,t),point(1,s,t),r,ink);
    }
    for(const s of sides){
      for(let i=-4;i<=4;i++)tube(point(i/4,s,0),point(i/4,s,1),.006,ink);
      for(let j=-2;j<=2;j++)tube(point(s,j/3,0),point(s,j/3,1),.006,ink);
    }
    box(ink,0,.792,-.728,.065,.033,.085,.006);
    lamp(0,.78,-.759,.038);
    // A flying swift on a yellow medallion facing the path.
    rod(gold,[0,.916,-.733],[0,.916,-.771],.065,16);
    for(const s of sides)box(ink,s*.023,.921,-.774,.053,.014,.009,0,0,0,0,s*.46);
    box(ink,0,.907,-.774,.017,.032,.009,0,0,0,0,-.36);
  }
  // Both crank arms rotate, but both tread surfaces stay level underfoot.
  // Keep all moving hardware in one small buffer, separate from the frame.
  function transmission(){
    const parts=batch(),{box,rod}=parts;
    for(const s of sides){
      rod(iron,[s*.097,.3,0],[s*.097,.3,-s*crank],.019,6,.014);
      rod(chrome,[s*.085,.3,0],[s*.116,.3,0],.016,8);
    }
    const firstTread=parts.vertices*3;
    for(const s of sides){
      rod(steel,[s*.096,.3,-s*crank],[s*.16,.3,-s*crank],.011,6);
      box(ink,s*.15,.3,-s*crank,.103,.031,.089,.008);
      for(const d of sides)box(amber,s*.15,.30,-s*crank+d*.045,.067,.015,.004);
    }
    return {geometry:parts.geometry(),firstTread};
  }
  function trike(parts,mark){
    const {box,rod}=parts,{lamp,roll,mirror,grips}=equipment(parts,mark);
    const mint=0x32b7a1,pine=0x136a65,canvas=0xffe9ba;
    // Narrow step-through cab on twin ladder rails and an open rear bench.
    box(iron,0,.412,.271,1.16,.152,1.947,.065,.018);
    rod(iron,[-.662,.332,.819],[.662,.332,.819],.084);
    box(pine,0,.45,-.537,.816,.114,.685,.086,.028);
    box(mint,0,.625,-.393,.687,.325,.475,.053,.021);
    box(seat,0,.802,-.393,.54,.114,.414,.062,.025);
    box(tan,0,.846,-.393,.514,.031,.388,.047,.01);
    box(pine,0,.642,.725,1.372,.303,1.213,.064,.016);
    box(ink,0,.764,.487,1.223,.143,.511,.036,.016);
    box(tan,0,.803,.501,1.223,.098,.493,.04,.012);
    box(seat,0,.954,.762,1.206,.413,.169,.035,.013,-.166);
    box(tan,0,.946,.686,1.168,.339,.061,.02,.009,-.166);
    box(mint,0,.856,1.282,1.46,.69,.128,.027);
    box(ivory,0,1.109,1.291,1.467,.135,.123,.02);
    box(ink,0,.46,1.366,1.466,.091,.111,.033);
    for(const s of sides){
      const u=.681*s;
      box(mint,u,.932,.753,.101,.459,1.093,.032,.009);
      box(ivory,u,1.109,.754,.104,.118,1.092,.022);
      box(ink,u,1.164,.743,.115,.043,1.141,.021);
      box(mark,u*1.078,.939,.598,.012,.099,.356);
      for(let k=0;k<3;k++)box(pine,u*1.08,.942,.967+k*.079,.012,.153,.034);
      box(iron,s*.636,.692,.815,.247,.074,.855,.034,.012);
      for(const f of sides)box(iron,s*.636,.611,.816+.45*f,.244,.064,.218,.021,.008,.925*f);
      lamp(s*.587,.857,1.349,.066,1,ruby);
      lamp(s*.417,.857,1.349,.054,1,amber);
      box(ink,s*.476,.386,-.127,.281,.072,.691,.043);
      rod(steel,[u,1.11,1.205],[u,1.78,1.221],.028);
      rod(pine,[u,.477,.069],[u,1.784,.022],.041);
      rod(pine,[s*.327,.516,-.865],[s*.567,1.762,-.753],.037);
      rod(iron,[s*.608,1.739,-.784],[u,1.739,1.221],.03);
      rod(steel,[s*.39,1.17,-.87],[s*.39,1.206,-.87],.017);
      mirror(s,.556,1.329,-.816);
      rod(steel,[s*.092,.321,-1.106],[s*.092,1.112,-.847],.035);
      box(ivory,s*.093,.472,-1.042,.092,.294,.074,.011,0,.32);
    }
    // Painted fairing, offset main lamp and small indicators.
    box(mint,0,.686,-1.098,.221,.093,.602,.062,.016,.072);
    box(mint,0,.866,-.902,.792,.534,.183,.084,.035,.234);
    box(ivory,0,.969,-.944,.801,.146,.178,.063,.017,.234);
    box(pine,0,1.09,-.848,.887,.122,.294,.038,.02);
    lamp(0,1.035,-1.02,.135);
    for(const s of sides)lamp(s*.297,.941,-1.046,.055,-1,amber);
    grips(.245,1.084,-.697);
    // Fabric roof, stitched edge and wraparound rain trim.
    box(pine,0,1.754,.218,1.484,.086,2.181,.083);
    box(pine,0,1.768,-.883,.582,.14,.048,.019);
    for(const s of sides){
      box(amber,s*.212,1.769,-.917,.093,.066,.029,.01);
      box(ivory,s*.051,1.774,-.917,.138,.026,.024,0,0,0,0,-.394*s);
    }
    box(iron,0,.839,1.354,.453,.202,.026,.01);
    box(ivory,0,.841,1.372,.423,.162,.018);
    for(const s of sides)box(mark,s*.063,.863,1.384,.17,.041,.017,0,0,0,0,.39*s);
    box(canvas,0,1.816,.217,1.506,.146,2.207,.073,.046);
    for(const s of sides){
      box(ivory,s*.728,1.697,.215,.041,.126,1.98);
      for(let k=0;k<9;k++)box(k===1?mark:mint,s*.749,1.694,-.641+k*.217,.009,.126,.104);
    }
    roll(0,.945,1.012,.952,.144,0xee8b39);
  }
  function jeep(parts,mark){
    const {box,rod}=parts,{lamp,roll,crate,chair}=equipment(parts,mark);
    const ochre=0xf3ab36,mustard=0xbe7227,top=0xe5d6af;
    // Protection from below and a low centre tunnel between the seats.
    box(iron,0,.452,-.052,1.347,.228,3.572,.104,.041);
    box(ink,0,.611,-.048,1.718,.176,3.694,.091,.028);
    box(ochre,0,.729,-.075,1.762,.174,3.69,.067,.018);
    box(ink,0,.756,.075,1.59,.128,2.073,.056);
    box(iron,0,.835,.117,.18,.121,2.008,.045);
    box(ochre,0,.971,1.401,1.773,.504,.748,.057,.032);
    box(mustard,0,.891,-1.334,1.616,.448,1.125,.068,.061);
    box(ochre,0,1.115,-1.337,1.591,.191,1.176,.085,.061);
    box(ink,0,1.216,-1.33,.656,.019,.913,.066);
    for(let k=0;k<4;k++)box(iron,0,1.229,-1.111-.064*k,.491,.018,.038);
    for(const side of sides){
      rod(iron,[-.89,.411,side*1.239-.022],[.89,.411,side*1.239-.022],.088);
      // Rubber wheel arches stand proud of the shoulders.
      const z=side*1.239-.022;
      for(const s of sides){
        const x=s*.842;
        box(ink,x,.886,z,.346,.086,.658,.036,.014);
        box(ochre,x,.922,z,.327,.073,.646,.031,.016);
        for(const f of sides){
          box(ink,x,.733,z+f*.419,.348,.089,.377,.022,.013,f*1.006);
          box(ochre,x,.771,z+f*.44,.321,.067,.371,.016,.009,f*1.006);
          box(ink,x,.501,z+f*.555,.328,.211,.092,.029);
        }
        box(iron,s*.922,.427,side*.319,.228,.092,.765,.035,.01);
        for(let k=0;k<6;k++)box(ink,s*.922,.474,side*.319-.237+k*.092,.183,.01,.036);
      }
    }
    // Open safari doors keep the seated players visible. Canvas grab straps
    // and a colour patch identify team mates from either side.
    for(const s of sides){
      for(const z of [-.35,.63])chair(s*.42,.87,z,.556,true);
      box(ochre,s*.824,.908,.129,.129,.352,1.974,.027,.018);
      box(ink,s*.823,1.084,.129,.141,.049,1.986,.013);
      for(const z of [-.391,.567]){
        box(mustard,s*.889,.886,z,.017,.356,.873,.005);
        box(ochre,s*.9,.893,z,.017,.329,.841,.004);
        box(ink,s*.918,.997,z+.259,.031,.04,.15);
        for(const dy of [-.108,.108])box(iron,s*.915,.896+dy,z-.35,.037,.058,.07);
        box(mark,s*.911,.918,z-.091,.018,.092,.321);
        // Flying chevron on the unit plate.
        for(const f of sides)box(ivory,s*.924,.92,z-.089+f*.044,.012,.018,.11,0,0,-f*s*.378);
      }
      box(ink,s*.823,1.414,.117,.086,.701,.094,.015);
      rod(iron,[s*.817,1.132,1.66],[s*.757,1.769,1.385],.052);
      rod(ink,[s*.806,1.122,-.851],[s*.752,1.761,-.632],.053);
      rod(ink,[s*.749,1.756,-.66],[s*.756,1.756,1.429],.052);
      rod(iron,[s*.791,1.213,-.823],[s*.966,1.239,-.893],.026);
      box(ink,s*.971,1.287,-.876,.177,.163,.087,.026,.014,0,s*.208);
      box(0x95a9b2,s*.971,1.286,-.83,.15,.126,.015,0,0,0,s*.208);
      box(iron,s*.724,1.136,-1.475,.028,.204,.08);
      box(ochre,s*.768,.988,-1.35,.175,.168,.921,.032);
      lamp(s*.792,1.008,-1.808,.071,-1,amber);
      rod(steel,[s*.71,1.155,-.862],[s*.238,1.216,-.83],.014);
    }
    box(iron,0,1.054,-.81,1.532,.304,.26,.051,.048);
    box(ink,0,1.19,-.797,1.412,.067,.271,.026,.017);
    rod(iron,[-.425,1.091,-.678],[-.425,1.144,-.632],.051);
    for(let i=0;i<10;i++){
      const p=t=>[-.425+.165*Math.cos(t),1.144+.136*Math.sin(t),-.632-.079*Math.sin(t)];
      rod(ink,p(TAU*i/10),p(TAU*(i+1)/10),.019,6);
    }
    // Wide slatted intake, perimeter lights, tow hooks, skid plate and winch.
    box(ochre,0,.944,-1.882,1.502,.448,.121,.047,.029);
    box(ink,0,.94,-1.947,.795,.307,.043);
    for(let i=0;i<4;i++)box(iron,0,.837+i*.068,-1.969,.786,.023,.026);
    box(steel,0,.94,-1.994,.164,.094,.019);
    box(mark,0,.94,-2.007,.13,.068,.014);
    for(const s of sides){
      lamp(s*.572,.951,-1.924,.134);
      box(0xf9bf46,s*.821,.983,-1.839,.16,.058,.023);
      rod(iron,[s*.447,.651,-1.971],[s*.438,.849,-1.982],.024);
      box(ruby,s*.565,.511,-1.96,.09,.104,.09,.012);
      lamp(s*.695,.642,-1.977,.064,-1,ivory);
    }
    rod(iron,[-.441,.849,-1.982],[.441,.849,-1.982],.024);
    box(ink,0,.634,-1.931,1.908,.168,.194,.068,.023);
    box(steel,0,.488,-1.93,.823,.146,.151,.036,.014,.32);
    for(let i=-3;i<=3;i++)box(iron,.089*i,.49,-2.011,.039,.074,.009,0,0,.32);
    box(iron,0,.664,-2.022,.447,.092,.052,.015);
    // Tail lights, spare can and cargo rack.
    box(ink,0,.599,1.827,1.887,.149,.167,.05,.021);
    for(const s of sides){
      box(ink,s*.751,.932,1.782,.184,.324,.082,.017);
      lamp(s*.751,1.002,1.827,.07,1,ruby);
      lamp(s*.751,.859,1.827,.055,1,amber);
      rod(ink,[s*.598,.679,1.851],[s*.598,1.221,1.829],.035);
    }
    box(iron,0,.72,1.889,1.212,.129,.296,.044);
    crate(-.203,.994,1.885,.718,.419,.247,0x899384);
    box(0xa53423,.383,1.007,1.884,.334,.478,.243,.029,.027);
    box(ink,.383,1.258,1.884,.186,.055,.068,.018);
    for(const s of sides)box(ruby,.383,1.012,2.012,.044,.431,.022,0,0,0,0,.633*s);
    // Two-tone canopy, miniature flood lights, hard case and bed roll.
    box(ink,0,1.772,.369,1.698,.065,2.22,.061);
    box(top,0,1.821,.369,1.724,.096,2.251,.062,.034);
    for(const s of sides){
      rod(ink,[s*.691,1.95,-.57],[s*.691,1.95,1.413],.027);
      for(const z of [-.534,.465,1.36])box(iron,s*.689,1.914,z,.044,.135,.088);
    }
    for(const z of [-.534,.465,1.36])rod(ink,[-.704,1.956,z],[.704,1.956,z],.024);
    for(const x of [-.521,-.211,.211,.521]){
      box(iron,x,1.91,-.753,.082,.115,.097);
      lamp(x,1.98,-.787,.081);
    }
    crate(-.317,2.015,.799,.579,.187,1.093,0x73876a);
    crate(.322,2.015,.799,.53,.191,1.093,0xad754c);
    roll(0,2.008,-.179,1.235,.128,0xd38a34);
  }

  const makers={bike,cycle,trike,jeep,wrc:parts=>RallyModel.body(parts)};
  function create(kind,team=0){
    if(!Object.hasOwn(makers,kind))throw new RangeError('Unknown vehicle');
    const group=new T.Group(),dim=specs[kind],single=kind==='bike',big=kind==='jeep',pedals=kind==='cycle';
    group.name='Vehicle-'+kind;
    const rally=kind==='wrc',mark=team===1?0xef4934:0x318ed5,key=rally?kind:kind+'-'+mark;
    const radius=rally?.335:pedals?cycleRadius:big?.412:single?.226:.332,width=rally?.205:pedals?.048:big?.286:single?.127:.152;
    // Retain CPU-only templates. Copies own their GPU resources,
    // so removing a portrait or a remote rider cannot invalidate another car.
    const last=templates.get(key);
    if(!last||rally&&(last.paint.key!==RallyPaint.active.key||last.paint.low!==RallyPaint.low())){
      const parts=batch();
      const paint=makers[kind](parts,mark);
      const hull=parts.geometry();
      if(rally){
        RallyModel.wrap(hull,paint);
        delete paint.marks;delete paint.normals;
      }
      templates.set(key,{hull,
        wheel:rally?RallyModel.wheel(batch()):pedals?cycleWheel():wheel(radius,width,big?0xfbaf39:mark,single),
        drive:pedals?transmission():null,paint});
    }
    const source=templates.get(key);
    const material=new T.MeshLambertMaterial({vertexColors:true});
    const hull=new T.Mesh(source.hull.clone(),rally?RallyPaint.paint():material);
    hull.name='Coachwork';hull.receiveShadow=true;group.add(hull);
    const axles=rally?[[-.835,-1.27],[.835,-1.27],[-.835,1.27],[.835,1.27]]:
      big?[[-.826,-1.261],[.826,-1.261],[-.826,1.217],[.826,1.217]]:
      single?[[0,-.616],[0,.628]]:pedals?[[0,-.55],[0,.55]]:[[0,-1.106],[-.638,.819],[.638,.819]];
    const tyres=new T.InstancedMesh(source.wheel.clone(),material,axles.length);
    tyres.name='Tyres';tyres.receiveShadow=true;group.add(tyres);
    const transfer=new T.Matrix4(),spin=rally?new T.Matrix4():null;
    let angle=0,drive,steer=0;
    if(pedals){
      group.userData.pedalPhase=0;
      drive=source.drive.geometry.clone();
      drive.boundingSphere=new T.Sphere(V(0,.30,0),.31);
      drive.attributes.position.setUsage(T.DynamicDrawUsage);
      drive.attributes.normal.setUsage(T.DynamicDrawUsage);
      const chain=new T.Mesh(drive,material);
      chain.name='Crankset';chain.receiveShadow=true;group.add(chain);
    }
    function pedal(distance){
      const motion=source.drive,rest=motion.geometry.attributes;
      const p=rest.position.array,n=rest.normal.array;
      const {position,normal}=drive.attributes,a=position.array,b=normal.array;
      // 42:18 city gearing. Phase zero puts the right foot forward.
      const phase=(group.userData.pedalPhase+distance/radius*18/42)%TAU;
      group.userData.pedalPhase=phase;
      const c=Math.cos(phase),s=Math.sin(phase);
      for(let i=0;i<motion.firstTread;i+=3){
        a[i+1]=.3+c*(p[i+1]-.3)+s*p[i+2];
        a[i+2]=c*p[i+2]-s*(p[i+1]-.3);
        b[i+1]=Math.round(c*n[i+1]+s*n[i+2]);
        b[i+2]=Math.round(c*n[i+2]-s*n[i+1]);
      }
      for(let i=motion.firstTread;i<p.length;i+=3){
        const side=p[i]>0?crank:-crank;
        a[i+1]=p[i+1]-s*side;
        a[i+2]=p[i+2]+(1-c)*side;
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
    function roll(distance){
      if(distance&&pedals)pedal(distance);
      angle=(angle-distance/radius)%TAU;
      for(let i=0;i<axles.length;i++){
        const [x,z]=axles[i];
        if(rally)transfer.makeRotationY((z<0?-steer:0)+(x<0?PI:0)).multiply(spin.makeRotationX(x<0?-angle:angle));
        else transfer.makeRotationX(angle);
        transfer.setPosition(x,radius,z);
        tyres.setMatrixAt(i,transfer);
      }
      tyres.instanceMatrix.needsUpdate=true;
    }
    roll(0);
    const shade=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 st;void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      // A low, rectangular body screens more light between the axles.
      // Reuse the five existing contact instances, including the tyres.
      fragmentShader:rally
        ?'varying vec2 st;void main(){vec2 p=st*st;float a=max(0.,1.-1.5*dot(p,p));gl_FragColor=vec4(.012,.016,.018,.8*a*a);}'
        :'varying vec2 st;void main(){float a=max(0.,1.-dot(st,st));gl_FragColor=vec4(.012,.016,.018,.65*a*a);}'
    }),axles.length+1);
    const stamp=new T.Object3D();
    stamp.rotation.x=-PI/2;
    function contact(i,x,z,w,d){
      stamp.position.set(x,.024,z);stamp.scale.set(w,d,1);stamp.updateMatrix();shade.setMatrixAt(i,stamp.matrix);
    }
    contact(0,0,0,dim.width*(rally?1.53:1.69),dim.length*(rally?1.46:1.66));
    axles.forEach(([x,z],i)=>contact(i+1,x,z,width*(rally?2.3:3),radius*(rally?1.6:2)));
    shade.name='Ground contacts';group.add(shade);
    // A row of parked cycles receives zero-distance updates from the scene.
    // The axle transforms are already uploaded by roll(0) at construction.
    group.userData.roll=pedals?distance=>{if(distance)roll(distance)}:roll;
    if(rally){
      group.userData.rallyFinish=source.paint.key;
      group.userData.low=source.paint.low;
      const pose=RallyModel.suspension(hull,source.paint);
      group.userData.drive=(r,distance,parked=false)=>{steer=r.axle;roll(distance);pose(r,parked)};
    }
    group.userData.dispose=()=>{
      if(rally)hull.material.dispose();
      tyres.dispose();shade.dispose();material.dispose();shade.material.dispose();
      hull.geometry.dispose();tyres.geometry.dispose();shade.geometry.dispose();drive?.dispose();
    };
    return group;
  }
  const templates=new Map();
  return {create,specs};
})();
