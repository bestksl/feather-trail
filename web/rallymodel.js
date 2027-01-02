// Shared rally floorpan and three separate sets of bodywork. Coordinates
// in metres. Front faces -Z. Generate only the currently selected template.
const RallyModel=(()=>{
  const T=THREE,black=0x10151a,coal=0x262c33,carbon=0x343a41,rubber=0x101217,
    white=0xfbfaf5,alum=0xb7c5cf,chrome=0xe1e7e8,amber=0xf8a632,
    lens=0xe4f5ff,hot=0xff3b26,shade=0x070c11,sides=[-1,1];
  const {PI,sin,cos,abs}=Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  const point=p=>new T.Vector3(...p);
  function painter(b,marks,normals){
    const light=RallyPaint.low();
    function face(color,...pts){
      if(typeof color==='string'){marks.push([b.vertices,color]);color=white}
      b.polygon(pts.map(point),color);
    }
    // Adjacent patches keep hard crease lines. Within a panel share the
    // tangent frame, even on its decal UV seams, for a curved clear coat.
    function patch(color,cols,rows,at){
      if(light){
        if(cols>=7)cols=Math.ceil(cols*.58);
        if(rows>=4)rows=Math.ceil(rows*.6);
      }
      const stride=cols+1,points=[],vectors=[];
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)points.push(point(at(i/cols,j/rows)));
      for(let j=0,k=0;j<=rows;j++)for(let i=0;i<=cols;i++,k++){
        const a=points[i<cols?k+1:k].clone().sub(points[i?k-1:k]);
        const z=points[j<rows?k+stride:k].clone().sub(points[j?k-stride:k]);
        vectors.push(a.cross(z).normalize());
      }
      const decal=typeof color==='string';
      const start=b.vertices;
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const k=i+stride*j;
        if(decal)marks.push([b.vertices,color,i/cols,j/rows,(i+1)/cols,(j+1)/rows]);
        b.polygon([points[k],points[k+1],points[k+stride+1],points[k+stride]],decal?white:color);
        normals.push(vectors[k],vectors[k+1],vectors[k+stride+1],vectors[k+stride]);
      }
      normals.offsets.push([start,cols*rows*4]);
    }
    function panel(color,z,top,bottom,half,base=half){
      const x=z<0?half:-half,v=z<0?base:-base;
      face(color,[x,top,z],[-x,top,z],[-v,bottom,z],[v,bottom,z]);
    }
    function pipe(color,points,r,n=6){
      for(let i=1;i<points.length;i++)b.rod(color,points[i-1],points[i],r,n);
    }
    // Rounded bumper with lip and horizontal return into the wheel well.
    function bumper(color,end,w,z,base,top,depth,round){
      const profile=(u,v)=>{
        const a=(u-.5)*PI,k=sin(v*PI*.5),l=cos(v*PI*.5);
        return [(w-.036*(1-l))*sin(a),top-.071*(1-k),
          end*(z-round*(1-cos(a))-.036*(1-l))];
      };
      patch(color,20,3,profile);
      patch(color,20,2,(u,v)=>{
        const [x,y,a]=profile(u,0);
        return [x*(1-.021*v),mix(y,base,v),a-end*.021*v*v];
      });
      patch(color,20,1,(u,v)=>{
        const [x,y,a]=profile(u,1);
        return [x,y,mix(a,end*(z-depth),v)];
      });
    }
    return {...b,vertices:()=>b.vertices,face,panel,pipe,patch,bumper,marks,
      // A fastening or vent slat occupies only a couple of pixels behind
      // the car. Save the heavy bevels for the larger stamped panels.
      box:(c,x,y,z,w,h,d,corner,bevel,...turn)=>{
        const small=Math.min(w,h,d)<(light?.048:.026);
        b.box(c,x,y,z,w,h,d,small?0:corner,small?0:bevel,...turn);
      },
      bubble:(c,x,y,z,w,h,d,tilt=0,n=14,p=.8)=>b.bubble(c,x,y,z,w,h,d,tilt,
        Math.max(6,Math.round(n*(light?.5:Math.max(w,h,d)<.18?.68:.92))),p)};
  }
  function wrap(geo,paint){
    const {normals}=paint;
    const attr=geo.attributes.normal;
    let k=0;
    for(const [start,n] of normals.offsets)for(let j=0;j<n;j++){
      const v=normals[k++];
      attr.setXYZ(start+j,v.x,v.y,v.z);
    }
    RallyPaint.wrap(geo,paint);
  }
  function body(batch){
    const marks=[],normals=[];normals.offsets=[];
    const b=painter(batch,marks,normals),s=RallyPaint.active;
    const {box,patch,face,rod}=b,{audi,citroen}=s,{body:paint,accent,trim}=s.color;
    // Recess the doors relative to the outboard wings, not the wheel track.
    box(shade,0,.389,0,1.35,.46,3.77,.145,.055);
    box(paint,0,.734,.405,1.452,.307,2.591,.145,.051);
    const sideX=audi?.78:citroen?.819:.797;
    const aero=audi?.952:citroen?.933:.941;
    const noseY=audi?.68:citroen?.721:.73;
    const bonnet=(u,v,lift=0)=>{
      const x=2*u-1;
      const fold=.026*Math.exp(-((abs(x)-.69)**2)/.022)*sin(v*PI);
      return [x*(.804-.026*v),mix(.942,noseY,v)-.043*x*x+.049*sin(v*PI)+.079*x*x*v*v+fold+lift,
        -.86-v*1.152+.128*x*x*v];
    };
    patch(paint,24,6,bonnet);
    // Wrap the nose under the bonnet so even the swept lamp corners
    // have a continuous painted surround when seen from above.
    patch(paint,22,4,(u,v)=>{
      const [x,y,z]=bonnet(u,1),k=2*u-1;
      return [mix(x,.889*k,v),mix(y,.146,v),mix(z,-1.989+.137*k*k,v)-.016*sin(v*PI)];
    });
    if(audi){
      patch('hood',8,5,(u,v)=>bonnet(.74-.48*u,.27+.57*v,.007));
    }else{
      patch('total',14,3,(u,v)=>bonnet(.867-.734*u,.683+.235*v,.009));
      patch('hood',10,4,(u,v)=>bonnet(.76-.52*u,.095+.572*v,.008));
    }
    for(const side of sides){
      const wingX=(z,h)=>side*(sideX+.018*sin(h*PI*1.6)+.005*cos(z*3.7)+.006*sin(h*PI*4));
      // Dark arch liners sit inside a genuine cut-out, visible on opposite lock.
      for(const axle of [-1.27,1.27]){
        const front=axle<0,shell=audi?.426:.417,raise=front?.864:audi?.925:.947;
        const arch=(u,v)=>{
          const a=u*PI,dx=-cos(a),h=sin(a);
          return [side*mix(.686,aero,v),.33+.397*h,axle+.394*dx];
        };
        patch(shade,22,1,arch);
        face(rubber,[side*.737,.764,axle-.403],[side*.737,.764,axle+.403],
          [side*.737,.152,axle+.403],[side*.737,.152,axle-.403]);
        patch(trim,22,2,(u,v)=>{
          const a=u*PI;
          return [side*(aero+.003*sin(PI*v)),.33+(.397+.029*v)*sin(a),axle-(.394+.022*v)*cos(a)];
        });
        // Wide radial flare. A3 has a box shoulder and a flat-topped sill,
        // C3 a continuous round arch, Yaris a deeper swept extraction duct.
        const flare=(u,v)=>{
          const h=sin(PI*u),dx=-cos(PI*u),edge=.33+.426*h;
          const sideFall=front?.069*dx:-.059*dx;
          const wide=raise+sideFall-(audi?.022:.062)*(1-h);
          return [side*(aero-.053*v*v+.018*h*sin(v*PI)+.01*h),mix(edge,wide,v),
            axle+dx*mix(.416,shell+.057,v)];
        };
        patch(paint,20,4,flare);
        const shoulder=(u,v)=>{
          const [x,y,z]=flare(u,1);
          const a=v*PI*.5;
          return [mix(x,side*.697,1-cos(a)),y+sin(a)*(audi?.024:.046),z];
        };
        patch(paint,20,3,shoulder);
        patch(paint,20,1,(u,v)=>{
          const [x,y,z]=shoulder(u,1);
          return [x,mix(y,.552,v),z];
        });
        for(const dir of sides){
          const z=axle+dir*.41;
          const [x0,y0,z0]=flare(dir>0?1:0,1);
          const outside=dir===(front?-1:1);
          const end=outside?(front?-1.906:1.796):z+dir*.163;
          patch(outside?paint:trim,4,3,(u,v)=>[
            mix(mix(x0,side*aero,v),side*(outside?.812:sideX),u)+side*.023*sin(u*PI),
            mix(mix(y0,outside?(front?.606:.78):.84,u),.19,v),
            mix(mix(z0,z,v),end,u)
          ]);
          if(outside){
            patch(trim,4,1,(u,v)=>[side*(mix(aero,.812,u)+.023*sin(u*PI)),
              .197-.067*v,mix(z,end,u)]);
            if(!front)patch(paint,6,4,(u,v)=>[side*mix(.747,.918,u),.269+.48*v-.038*u,
              mix(1.876,1.702,u)+.035*sin(PI*u)+.006*sin(PI*v)]);
          }
          patch(outside?paint:trim,2,2,(u,v)=>[side*mix(aero,.723,u),.33-.165*v,z-dir*.003+dir*.007*v]);
        }
        box(rubber,side*.842,.195,axle+.42,.208,.239,.023,.008);
        if(audi&&front){
          patch(accent,4,4,(u,v)=>{
            const p=shoulder(.291+.121*u,v);p[0]+=.002*side;p[1]+=.003;return p;
          });
        }
        if(!audi||!front){
          for(let j=0;j<3;j++){
            const z=axle-.107+j*.073;
            box(black,side*.864,raise+.014,z,.115,.02,.031,.006,0,0,0,-side*.25);
          }
        }
      }
      // Door panels bow outward slightly. Decals and dirt follow the skin.
      const door=(u,v)=>{
        const z=(side>0?1-u:u)*1.706-.853;
        return [wingX(z,v),mix(.912+.035*z,.174,v),z];
      };
      patch('door',10,8,door);
      // Deep shut line, pressing at the belt line, and a raked carbon sill.
      patch(coal,10,1,(u,v)=>{
        const p=door(u,.035+.009*v);p[0]+=.003*side;return p;
      });
      patch(black,6,2,(u,v)=>{
        const p=door(u,.825+.16*v);p[0]+=.006*side;return p;
      });
      patch(black,8,2,(u,v)=>[side*(.783+.151*v),.284-.08*v+.037*(u*2-1)**2,
        -.864+1.721*u]);
      for(const z of [-.754,.328,.786]){
        const x=wingX(z,.5)+side*.005;
        rod(coal,[x,.236,z],[x,.937+.02*z,z+.015],.005,5);
      }
      box(black,side*(sideX+.019),.857,.207,.037,.033,.143,.015,.009);
      box(chrome,side*(sideX+.038),.865,.211,.007,.012,.1,.002);
      box(carbon,side*.841,.175,-.012,.174,.104,1.84,.03,.019);
      box(black,side*.924,.169,-.028,.04,.084,1.747,.009,.009);
      box(accent,side*.946,.193,-.014,.009,.015,1.707);
      for(const dir of sides){
        const z=.701*dir;
        const vane=(u,v)=>[side*(.866+.034*v),.34+.377*v,dir*(.689+.136*u+.019*v)];
        patch(shade,1,1,vane);
        for(let j=0;j<4;j++)patch(carbon,1,1,(u,v)=>{
          const p=vane(u,.104+.218*j+.077*v);p[0]+=side*(.007+.024*(1-v));return p;
        });
      }
      // Belt and gap between the pillar and the rear wing.
      patch(paint,12,2,(u,v)=>{
        const top=.919+.041*u+.065*Math.min(1,4*u,4*(1-u));
        return [side*mix(.687,sideX+.005,v),mix(top,.861+.041*u,v),-.91+2.586*u];
      });

      rod(coal,[side*.749,.953,-.605],[side*.863,1.026,-.573],.021,7);
      rod(black,[side*.736,.923,-.611],[side*.879,1.032,-.573],.029,6,.019);
      if(audi){
        b.bubble(black,side*.896,1.05,-.568,.167,.102,.132,-.099,12,.66);
        box(alum,side*.899,1.047,-.512,.121,.059,.013,.006);
        box(accent,side*.903,1.066,-.624,.104,.013,.01);
      }else{
        b.bubble(black,side*.89,1.049,-.519,.191,.108,.136,0,14);
        box(alum,side*.895,1.048,-.466,.162,.064,.014,.005);
        b.bubble(paint,side*.89,1.069,-.525,.178,.076,.12,0,14);
      }
      for(const i of (audi?[0,1]:[0])){
        const w=audi?.139:.202,u=side*(audi?.349+i*.226:.544);
        const z=audi?-1.183-i*.139:-1.251,y=.928+(z+.992)*.114-u*u*.029;
        box(trim,u,y,z,w+.032,.032,.275,.024,.009,-.159,0,side*-.04);
        box(shade,u,y+.011,z,w,.028,.245,.013,.008,-.159,0,side*-.04);
        for(let j=0;j<5;j++)box(carbon,u,y+.016+j*.007,z-.103+j*.042,w,.019,.016,0,0,.26);
      }
      const pin=bonnet(.5+side*.31,.606,.006);
      b.bubble(coal,...pin,.067,.021,.085,0,8);
      rod(alum,pin,[pin[0],pin[1]+.018,pin[2]],.009,7);
      patch(0x35383b,1,10,(u,v)=>bonnet(.5+side*(.422+.029*v+.004*u),v,.004));
      // Small diagonal flashes carry the door livery over the shoulder.
      patch(accent,2,7,(u,v)=>bonnet(.5+side*(.321+.047*v+.012*u),.082+.833*v,.006));
      patch(trim,1,6,(u,v)=>bonnet(.5+side*(.351+.042*v+.006*u),.163+.714*v,.006));
    }
    const hatch=cabin(b,s,sideX);
    if(audi)audiNose(b,s);
    else if(citroen)citroenNose(b,s);
    else toyotaNose(b,s);
    spoiler(b,s,hatch);
    const lamps=tail(b,s);
    return {marks,normals,...lamps,key:s.key,low:RallyPaint.low()};
  }

  function cabin(b,{audi,citroen,color},sideX){
    const {patch,rod,box,face}=b;
    const {body:paint,accent,trim}=color;
    const roofTone=citroen?white:paint,top=audi?1.351:citroen?1.414:1.444;
    const front=audi?-.089:-.202,rear=audi?1.143:citroen?1.31:1.264;
    const rearFoot=audi?1.731:1.797;
    const cap=(u,v)=>{
      const t=u*2-1;
      return [t*(.613+.038*sin(v*PI)),top+.062*sin(v*PI)-.039*t*t,front+(rear-front)*v];
    };
    patch(roofTone,16,9,cap);
    const wind=(u,v)=>{
      const t=1-2*u;
      return [t*mix(.613,.751,v),mix(top-.039*t*t,.941-.032*t*t,v)+.016*sin(v*PI),
        mix(front,-.926,v)-(.045+.028*v)*(1-t*t)*Math.min(1,v*4)];
    };
    const back=(u,v)=>{
      const t=u*2-1;
      return [t*mix(.613,.721,v),mix(top-.039*t*t,.976-.016*t*t,v)+.012*sin(v*PI),
        mix(rear,rearFoot,v)+.058*(1-t*t)*v];
    };
    patch('screen',14,6,wind);patch('hatch',14,5,back);
    const roofMark=(u,v)=>{
      const p=cap(.285+.43*u,.48+.345*v);p[1]+=.006;return p;
    };
    patch('roof',6,5,roofMark);
    const scoopZ=front+.306;
    box(black,0,top+.058,scoopZ,.42,.051,.42,.039,.015,-.072);
    b.bubble(audi?carbon:paint,0,top+.101,scoopZ,.399,.096,.438,.068,18,.49);
    box(shade,0,top+.084,scoopZ-.211,.356,.062,.043,.012);
    for(let i=-1;i<=1;i++)box(carbon,i*.103,top+.083,scoopZ-.235,.009,.061,.005);
    rod(black,[-.198,top+.056,.629],[-.198,top+.275,.713],.007,7,.003);
    rod(coal,[.22,top+.041,.892],[.22,top+.21,1.018],.006,7,.002);
    for(const s of sides){
      function frame(u,v){
        const roof=cap(s>0?1:0,u);
        const line=mix(-.916,rearFoot,u);
        return [s*mix(abs(roof[0]),sideX,v),mix(roof[1],.913+.047*u,v),mix(roof[2],line,v)];
      }
      patch(black,12,4,frame);
      // Frame strips overlap the glass by a few millimetres, so the top seal
      // stays continuous around the windscreen as the cabin shape changes.
      patch(roofTone,4,7,(u,v)=>{
        const a=wind(s===1?.004:.996,v),d=frame(.055,v);
        const p=lerp(a,d,u);p[0]+=s*.016*sin(u*PI);p[1]+=.009;return p;
      });
      patch(paint,6,5,(u,v)=>{
        const a=back(s===1?.993:.007,v),d=frame(audi?.911:.855,v);
        const p=lerp(a,d,u);p[0]+=s*(.008+.027*sin(u*PI));p[1]+=.006;return p;
      });
      patch(roofTone,12,2,(u,v)=>{
        const p=frame(u,.048*v);p[0]+=s*.009;p[1]+=.006;return p;
      });
      const windowPane=(id,left,right,low,high)=>{
        patch(id,6,4,(u,v)=>{
          const w=s>0?1-u:u;
          const p=frame(mix(mix(left,low,v),mix(right,high,v),w),.084+.861*v);
          p[0]+=s*(.008+.013*sin(PI*w)*sin(PI*v));
          return p;
        });
      };
      windowPane('side',.068,.437,.075,.474);
      windowPane('number',.475,audi?.903:.85,.499,audi?.887:.842);
      const p=frame(.476,.096),q=frame(.489,.957);
      rod(black,p,q,.021,7);
      const bottom=frame(0,1),end=frame(1,1);
      rod(coal,bottom,end,.012,7);
      const seat=s*.17;
      rod(black,[seat,.955,-.982],[seat+.298,.972,-.984],.008,6);
      if(audi){
        patch(accent,3,5,(u,v)=>{
          const p=cap(s>0?.902+.07*u:.028+.07*u,.72+.28*v);
          p[1]+=.008;return p;
        });
      }
      face(paint,[s*.702,.977,rearFoot],[s*.727,.998,1.609],[s*.81,.845,1.825],[s*.684,.846,1.901]);
    }
    // Through the upper gap in the wing, the glass still ends in a real lip.
    patch(black,14,1,(u,v)=>{
      const p=back(u,1);p[2]+=.128*v;p[1]-=.062*v;return p;
    });
    return back;
  }

  // The nose and sill follow the same outer radius as the sides of the arch.
  function fascia(b,color,top){
    b.bumper(color,-1,.903,1.975,.154,top,.407,.245);
    b.bumper(black,-1,.928,2.037,.102,.179,.411,.231);
    b.box(color,0,.423,-1.798,1.557,.472,.221,.085,.033);
    for(const s of sides){
      // Unbroken return around the front of the arch, just behind the lights.
      b.patch(color,7,4,(u,v)=>{
        const t=u*PI*.5;
        const x=.694+.224*sin(t),z=-1.735-.168*cos(t);
        return [x*s,.708+.048*(1-cos(t))-.528*v-.022*v*v,z+.015*v];
      });
      b.patch(color,7,1,(u,v)=>[s*(.694+.224*sin(u*PI*.5)),.708+.048*(1-cos(u*PI*.5))+.043*v,
        -1.735-.168*cos(u*PI*.5)+.24*v]);
    }
  }
  // Curved grille with a rolled lip and a recessed, textured central mesh.
  function grille(b,profiles,edge,lip=.018){
    for(let j=0;j<profiles.length-1;j++){
      const [w,h,z,t]=profiles[j],[W,H,Z,T]=profiles[j+1];
      const rows=8;
      for(let i=0;i<rows;i++){
        const u=i/rows,U=(i+1)/rows;
        const at=(u,w,h,z)=>[(1-2*u)*w,h,z+(1-2*u)**2*.023];
        b.face('grille',at(u,w,h,z),at(U,w,h,z),at(U,W,H,Z),at(u,W,H,Z));
        const mark=b.marks[b.marks.length-1];
        mark.push(u,t,U,T);
      }
      for(const s of sides)b.rod(edge,[w*s,h,z+.017],[W*s,H,Z+.017],lip,7);
    }
    for(const index of [0,profiles.length-1]){
      const [w,h,z]=profiles[index];
      const line=Array.from({length:9},(_,j)=>[(j/4-1)*w,h,z-.004+(j/4-1)**2*.021]);
      b.pipe(edge,line,lip,6);
    }
  }
  function rings(b,y,z,size,back=1){
    for(let i=0;i<4;i++){
      const x=(i-1.5)*size*1.62;
      b.patch(black,16,1,(u,v)=>{
        const angle=u*2*PI,r=size*(.62+.48*v);
        return [x+r*cos(angle),y+r*sin(angle),z-back*.002];
      });
      b.patch(chrome,20,2,(u,v)=>{
        const angle=u*2*PI,r=size*(.75+.25*v);
        return [x+r*cos(angle),y+r*sin(angle),z+back*(.002*sin(v*PI)+i%2*.0005)];
      });
    }
  }
  function audiNose(b,{color}){
    const {body:paint,accent}=color,{box,patch,face,rod}=b;
    fascia(b,paint,.644);
    grille(b,[[.394,.625,-2.028,0],[.544,.553,-2.036,.16],[.507,.349,-2.042,.61],
      [.45,.238,-2.035,.894],[.387,.211,-2.027,1]],coal,.022);
    // The top bar follows the curvature of the grille and tucks under the rings.
    patch(alum,16,1,(u,v)=>{
      const k=2*u-1;
      return [.41*k,.675-.019*v+.004*k*k,-2.017+.013*k*k];
    });
    rings(b,.609,-2.053,.047,-1);
    box(black,0,.164,-2.026,.973,.087,.044,.019,.008);
    patch(black,14,2,(u,v)=>{
      const k=u*2-1;
      return [.961*k,.102+.006*k*k+.026*v,-2.068+.127*k**4+.26*v];
    });
    patch(coal,14,1,(u,v)=>{
      const k=u*2-1;
      return [.961*k,.102+.006*k*k-.024*v,-2.068+.127*k**4];
    });
    for(let i=-3;i<=3;i++){
      const x=i*.132;
      face('grille',[x+.058,.18,-2.052],[x-.058,.18,-2.052],[x-.058,.148,-2.052],[x+.058,.148,-2.052]);
      b.marks[b.marks.length-1].push(0,.26,.17,.46);
    }
    for(const s of sides){
      // Splitter, twin intake throats and small red return vanes.
      const rim=[[.565,.465,-2.024],[.847,.5,-1.926],[.921,.229,-1.906],
        [.846,.165,-1.96],[.497,.178,-2.051]];
      const surround=rim.map(([x,y,z])=>[x*s,y,z]);
      face(accent,...surround);
      const inner=surround.map(p=>lerp(p,[s*.847,.399,-2.002],.284));
      for(const p of inner)p[2]-=.021;
      face(shade,...inner);
      b.pipe(coal,[...surround,surround[0]],.015,6);
      for(let i=0;i<3;i++){
        const y=.236+i*.07;
        patch(carbon,4,1,(u,v)=>[s*(.584+.293*u+.018*i),y+.03*u+.019*v,
          -2.057+.117*u+.012*i+.011*v]);
      }
      patch(black,6,2,(u,v)=>{
        const x=.457+.491*u;
        return [s*x,.167-.063*v,-2.046+.099*u*u-.011*v];
      });
      patch(accent,6,1,(u,v)=>{
        const x=.466+.472*u;
        return [s*x,.105-.017*v,-2.071+.124*(x/.961)**4];
      });
      for(let j=0;j<2;j++){
        const h=.216+j*.104;
        face(black,[s*.815,h,-1.992],[s*.892,h+.042,-1.839],[s*.963,h+.026,-1.827],[s*.958,h-.013,-1.965]);
        face(coal,[s*.958,h-.013,-1.965],[s*.963,h+.026,-1.827],[s*.963,h+.007,-1.827],[s*.958,h-.029,-1.965]);
      }
      rod(coal,[s*.632,.449,-2.035],[s*.592,.268,-2.047],.014,6);
      // Wrap the leading edge of the wing over the bumper, from the hood
      // cut line to the outer shoulder. Keep the arch opening unobstructed.
      patch(paint,8,4,(u,v)=>{
        const t=u*PI*.5;
        return [s*(.677+.261*sin(t)),mix(.717+.033*u,.793,v)+.014*sin(v*PI),
          mix(-1.925+.157*(1-cos(t)),-1.712,v)];
      });
      patch(paint,8,2,(u,v)=>{
        const t=u*PI*.5;
        return [s*(.677+.261*sin(t)-.022*v),.717+.033*u-.155*v,
          -1.925+.157*(1-cos(t))+.019*v];
      });
      // A tapered headlamp, a recessed lower projector and a continuous
      // luminous eyebrow. Each strip lies on the same curved lens.
      const strip=(u,v,dz=0)=>{
        const x=.393+.436*u+.142*v*(1-u);
        const y=.676+.082*u-(.077+.048*u)*v-.014*sin(PI*u)*(1-.78*v);
        return [s*x,y,-2.041+.129*u*u+.008*v+dz];
      };
      patch(black,12,3,strip);
      patch(0x465863,12,1,(u,v)=>strip(.032+.932*u,.093+.296*v,-.005));
      patch(lens,12,1,(u,v)=>strip(.028+.928*u,.087+.165*v,-.009));
      patch(alum,12,1,(u,v)=>strip(.028+.925*u,.865+.074*v,-.006));
      for(let i=0;i<8;i++){
        const u=.094+.09*i;
        patch(0x8296a1,1,1,(x,y)=>strip(u+.063*x,.367+.207*y,-.008));
      }
      patch(black,5,2,(u,v)=>{
        const p=strip(.56+.44*u,.945);
        return [p[0]-s*.021*v,p[1]-(.093-.016*u)*v,p[2]+.016*v];
      });
      patch(0x465863,4,2,(u,v)=>{
        const p=strip(.605+.349*u,.973);
        return [p[0]-s*.017*v,p[1]-.018-.033*v,p[2]-.005+.011*v];
      });
      rod(lens,strip(.939,.154,-.012),strip(.919,.847,-.013),.012,7);
      rod(0x95a8b3,strip(.881,.33,-.013),strip(.864,.781,-.014),.009,6);
      const p1=[s*.907,.569,-1.824],p2=[s*.955,.58,-1.672];
      const tag=(p,dy)=>[p[0],p[1]+dy,p[2]];
      face('tyre',...(s>0?[p2,p1,tag(p1,-.046),tag(p2,-.046)]:[p1,p2,tag(p2,-.046),tag(p1,-.046)]));
    }
  }

  function citroenNose(b,{color}){
    const {body:paint}=color,{patch,box,rod,panel}=b;
    fascia(b,paint,.69);
    grille(b,[[.421,.505,-2.022,0],[.502,.436,-2.034,.23],[.427,.165,-2.039,1]],black,.017);
    panel('front',-2.048,.484,.371,.396);
    b.bubble(black,0,.612,-1.974,1.03,.116,.105,0,20,.46);
    panel('total',-2.053,.165,.108,.182);
    for(const s of sides){
      const line=(u,y)=>[s*(.112+u*.682),y+.057*u*u,-2.053+.131*u*u];
      for(const y of [.587,.643]){
        rod(chrome,[0,y+.04,-2.057],line(0,y),.012,8);
        b.pipe(alum,Array.from({length:11},(_,i)=>line(i/10,y)),.012,6);
      }
      b.bubble(black,s*.677,.459,-1.948,.337,.195,.155,0,18,.51);
      b.bubble(coal,s*.68,.457,-1.995,.293,.158,.116,0,16,.57);
      for(const d of sides){
        const x=s*(.674+.067*d),z=-2.049+d*.01;
        rod(alum,[x,.456,z+.032],[x,.456,z],.058,14);
        rod(shade,[x,.456,z+.019],[x,.456,z-.005],.047,14);
        b.bubble(0x9bafbc,x,.467,z-.008,.065,.064,.025,0,12);
        rod(lens,[x,.49,z-.01],[x,.49,z-.02],.013,8);
      }
      patch(black,7,2,(u,v)=>line(.444+.566*u,.682-.104*v));
      patch(lens,7,2,(u,v)=>{const p=line(.466+.51*u,.661-.034*v);p[2]-=.009;return p});
      b.bubble(amber,s*.79,.679,-1.926,.036,.033,.044,0,10);
      for(let j=0;j<2;j++)box(black,s*.811,.178+j*.085,-1.902,.212,.026,.234,.022,0,.051,s*.28);
      rod(alum,[s*.47,.191,-2.027],[s*.523,.359,-2.013],.014,7);
      const l=s>0?.789:-.548,r=s>0?.548:-.789;
      b.face('tyre',[l,.184,-2.044],[r,.184,-2.044],[r,.123,-2.044],[l,.123,-2.044]);
    }
  }

  function toyotaNose(b,{color}){
    const {body:paint,accent}=color;
    fascia(b,paint,.689);
    grille(b,[[.301,.583,-2.028,0],[.456,.481,-2.036,.21],[.681,.205,-2.042,.89],
      [.588,.151,-2.037,1]],coal,.024);
    for(const s of sides){
      const lamp=(u,v)=>[s*(.206+.614*u),.646+.12*u-.126*v,-2.051+.157*u*u];
      b.patch(black,10,3,lamp);
      b.patch(lens,9,1,(u,v)=>{
        const p=lamp(.061+.899*u,.214+.223*v);p[2]-=.007;return p;
      });
      b.bubble(alum,s*.62,.647,-1.982,.136,.105,.063,0,14);
      b.bubble(0x172634,s*.62,.64,-2.016,.087,.072,.045,0,12);
      b.face(shade,[s*.606,.477,-2.019],[s*.84,.58,-1.89],[s*.887,.19,-1.905],[s*.718,.214,-2.014]);
      b.rod(accent,[s*.607,.475,-2.039],[s*.713,.224,-2.036],.017,6);
      for(let j=0;j<3;j++)b.box(black,s*.84,.231+j*.098,-1.915,.184,.023,.223,.009,0,.16,s*.32);
    }
    b.panel('front',-2.054,.491,.369,.373);
    b.bubble(shade,0,.635,-2.016,.264,.141,.081,0,16);
    for(const [w,h,d] of [[.112,.058,0],[.033,.057,0],[.081,.022,.023]]){
      b.patch(chrome,24,2,(u,v)=>[w*(.846+.154*v)*cos(u*PI*2),.634+d+h*(.831+.169*v)*sin(u*PI*2),-2.062-.002*v]);
    }
  }

  function spoiler(b,{audi,toyota,color},hatch){
    const {box,patch,panel}=b,{body:paint,accent}=color;
    const high=audi?1.606:toyota?1.651:1.536,width=audi?.955:toyota?.936:.894;
    box(black,0,high-.182,1.478,1.29,.068,.369,.063,.015,.077);
    const wing=(u,v)=>{
      const k=2*u-1;
      return [width*k,high-.062*sin(PI*v)-.047*(1-v)+.014*k*k,1.624+.419*v-.017*k*k];
    };
    patch(carbon,14,6,wing);
    patch(black,14,5,(u,v)=>{
      const p=wing(u,v);p[1]-=.024+.015*sin(v*PI);return p;
    });
    for(const v of [0,1])patch(black,14,1,(u,t)=>{
      const p=wing(u,v);p[1]-=.025*t;return p;
    });
    box(black,0,high+.007,2.012,2*width,.054,.081,.019,.009,-.213);
    panel('wing',2.055,high+.031,high-.018,.409);
    for(const s of sides){
      // Finite-thickness end caps and a contrasting trailing edge.
      b.face(accent,[s*.45,high+.031,2.056],[s*(width-.028),high+.031,2.056],
        [s*(width-.07),high+.014,2.056],[s*.53,high+.014,2.056]);
      patch(carbon,5,2,(u,v)=>{
        const h=high-.085+.062*v;
        return [s*(.295+u*(width-.35)),h+.027*u,1.688-.062*v+.132*u];
      });
      const x=s*(audi?.48:.363);
      // The hatches have different rakes. Seat both legs of each pylon on
      // the actual glass instead of assuming a common mounting height.
      const mount=(dx,v)=>hatch(.5+.5*(x+dx)/mix(.613,.721,v),v);
      const foot=audi?.58:.44;
      patch(coal,2,3,(u,v)=>{
        const p=mount((u-.5)*.087,mix(foot-.045,.935,v));
        p[1]+=.014;p[2]+=.008;return p;
      });
      b.face(black,[x,high-.041,1.618],[x,high-.062,1.917],mount(0,.911),mount(0,foot));
      b.rod(coal,mount(0,foot),[x,high-.037,1.624],.024,6);
      b.rod(black,mount(0,.898),[x,high-.061,1.9],.017,6);
      if(audi){
        // Rolled endplates and three fences give the wide wing its silhouette.
        patch(black,7,6,(u,v)=>[s*(width-.069+.074*sin(v*PI*.5)),high+.039-.288*(1-cos(v*PI*.5))-.037*sin(PI*u),1.596+.453*u]);
        box(coal,s*.339,high-.038,1.842,.016,.132,.376,.016,.004,-.137);
      }else{
        box(black,s*width,high-.067,1.834,.033,.237,.435,.014,.007,-.058);
        box(accent,s*(width-.012),high+.046,1.826,.057,.021,.42,.009,.005,-.062);
      }
      if(toyota){
        box(black,s*.774,high-.201,1.719,.348,.046,.388,.022,.01,-.16);
        b.rod(paint,[s*.646,1.328,1.583],[s*.927,high-.093,1.785],.031,7);
      }
      const u=s*(width+.013);
      b.face('stripe',[u,high-.029,1.685],[u,high-.029,1.981],[u,high-.149,1.981],[u,high-.149,1.685]);
    }
  }

  function tail(b,{audi,citroen,color}){
    const {box,rod,patch,panel,face}=b,{body:paint,accent,trim}=color;
    b.bumper(paint,1,.906,1.915,.231,.932,.516,.227);
    b.bumper(black,1,.929,1.969,.111,.337,.374,.249);
    patch(paint,22,7,(u,v)=>{
      const k=u*2-1;
      return [.89*k,.335+.589*v,1.916-.123*k**4+.015*sin(v*PI)+.01*sin(v*PI*4)];
    });
    // Fold the tailgate over the number plate and carry the dark lamp
    // surround across the hatch. Keep the contours readable in chase view.
    patch(black,14,2,(u,v)=>{
      const k=2*u-1;
      return [.789*k,.92+.014*k*k-v*(.106+.038*k*k),1.949-.086*k**4+.004*sin(v*PI)];
    });
    patch(coal,16,2,(u,v)=>{
      const k=2*u-1;
      return [.745*k,.946+.011*k*k-.028*v,1.968-.074*k**4-.043*(1-v)];
    });
    panel('rear',1.948,.796,.665,.264);
    if(audi)rings(b,.863,1.962,.033);
    box(coal,0,.574,1.945,.385,.128,.03,.029,.012);
    panel('plate',1.962,.62,.53,.158);
    for(const s of sides){
      const p=(u,v)=>[s*mix(.182,.643,u),.652-.038*u-v*(.156-.126*u),1.951-.016*u+.016*v];
      patch(paint,5,2,p);
      patch(trim,5,1,(u,v)=>{
        const a=p(u,.941+.059*v);a[2]+=.003;return a;
      });
      patch(black,1,5,(u,v)=>[s*(.663-.094*v+.008*u),.785-.31*v,1.912+.012*v]);
    }
    // A recessed vent and a continuous kick-up at the diffuser. Taper
    // each strake so it joins the undertray instead of floating below it.
    patch(black,18,4,(u,v)=>{
      const k=2*u-1;
      return [.875*k,.412-.217*v-.062*k*k,1.981-.136*k**4-.042*v];
    });
    patch(accent,18,1,(u,v)=>{
      const k=2*u-1;
      return [.875*k,.414-.018*v-.062*k*k,1.985-.136*k**4-.002*v];
    });
    panel('grille',1.989,.366,.259,.564,.485);
    for(let i=-3;i<=3;i++)if(i){
      const x=i*.195;
      const t=(u,v)=>[x*(1+v*.082),.292-.151*v+.025*u-.041*Math.abs(i)*.3,1.73+.303*u-.027*v];
      patch(carbon,2,1,t);
      patch(0x62686a,1,1,(u,v)=>{
        const a=t(1,v);a[0]+=(u-.5)*.017;return a;
      });
    }
    box(carbon,0,.233,1.969,.299,.174,.112,.044,.023);
    const exhaust=(x,r)=>{
      patch(0x748797,18,1,(u,v)=>[x+r*cos(2*PI*u),.231+r*sin(2*PI*u),2.023+.032*v]);
      patch(chrome,18,1,(u,v)=>[x+(r-.01*v)*cos(2*PI*u),.231+(r-.01*v)*sin(2*PI*u),2.056+.003*v]);
      rod(shade,[x,.231,2.038],[x,.231,2.053],r-.008,14);
    };
    if(audi)for(const s of sides)exhaust(s*.06,.053);
    else exhaust(0,.078);
    const line=(s,u,v)=>[s*(.343+.487*u),.881+.048*u-.137*v-.036*sin(u*PI)*(1-v),1.964-.121*u*u];
    for(const s of sides){
      const x=s*.613;
      face(paint,[s*.76,.798,1.806],[s*.891,.756,1.727],[s*.907,.276,1.691],[s*.767,.313,1.875]);
      const vent=(u,v)=>[s*(.699+.158*u-.022*v),.402+.225*v+.041*u,1.952-.113*u+.007*v];
      patch(black,5,3,vent);
      for(const edge of [0,1])patch(coal,1,1,(u,v)=>{
        const p=vent(edge,v);p[2]-=.091*u;return p;
      });
      for(let i=0;i<3;i++)patch(carbon,4,2,(u,v)=>{
        const p=vent(.021+.958*u,.16+i*.256+.085*v);
        p[2]+=.017-.013*v;return p;
      });
      b.bubble(accent,s*.79,.388,1.844,.109,.052,.081,0,10);
      if(citroen){
        b.bubble(black,x,.805,1.896,.436,.214,.147,0,16,.59);
        b.bubble(0x82111d,x,.805,1.927,.379,.175,.129,0,16,.51);
      }else{
        patch(black,12,3,(u,v)=>line(s,u,v));
        patch(0x681123,12,2,(u,v)=>{
          const p=line(s,.021+.959*u,.115+.771*v);p[2]+=.005;return p;
        });
      }
      const l=s<0?-.596:.332,r=s<0?-.332:.596;
      face('tyre',[l,.50,1.961],[r,.50,1.961],[r,.438,1.961],[l,.438,1.961]);
    }
    const start=b.vertices();
    for(const s of sides){
      if(citroen){
        patch(hot,24,2,(u,v)=>{
          const x=cos(u*PI*2),y=sin(u*PI*2),rounded=t=>Math.sign(t)*Math.pow(abs(t),.53);
          return [s*(.613+(.129+.025*v)*rounded(x)),.806+(.043+.018*v)*rounded(y),1.996];
        });
      }else{
        patch(hot,11,2,(u,v)=>{
          const p=line(s,.068+.87*u,.301+.169*v);p[2]+=.012;return p;
        });
        for(let j=0;j<5;j++){
          const u=.59+j*.069;
          patch(hot,1,1,(x,y)=>{
            const p=line(s,u+x*.036-.026*y,.529+.265*y);p[2]+=.012;return p;
          });
        }
      }
    }
    box(hot,0,.956,1.963,.446,.02,.024);
    const stop=b.vertices();
    for(const s of sides)box(lens,s*.479,.779,citroen?2.003:1.971,.123,.027,.022,.008,0,s*.151);
    return {brake:[start,stop],reverse:[stop,b.vertices()]};
  }
  function suspension(hull,{brake,reverse}){
    let lit=-1;
    const attr=hull.geometry.attributes.color;
    const pose=(r,parked=false)=>{
      hull.material.userData.vacant.value=parked?1:0;
      hull.rotation.set(r.pitch,0,r.roll);
      hull.position.y=r.rumble*.007*Math.sin(r.elapsed*47);
      const on=r.braking>.12,back=r.gear===0,mode=(back?2:0)+(on?1:0);
      if(lit===mode)return;
      lit=mode;
      for(let i=brake[0];i<brake[1];i++)attr.setXYZ(i,on?1:.58,on?.148:.012,on?.05:.009);
      for(let i=reverse[0];i<reverse[1];i++)attr.setXYZ(i,back?.95:.185,back?1:.18,back?1:.17);
      attr.addUpdateRange?.(brake[0]*3,3*(reverse[1]-brake[0]));attr.needsUpdate=true;
    };
    pose({pitch:0,roll:0,elapsed:0,rumble:0,gear:1,braking:0},true);
    return pose;
  }
  // The inside of each wheel is a dark brake shield. Turn the left instances
  // outwards instead of drawing a detailed second set of spokes inside the car.
  function wheel(b){
    const {annulus,rod,box}=b;
    const {audi,toyota}=RallyPaint.active,light=RallyPaint.low();
    const alloy=audi?0x262932:toyota?0x736b5a:0xe3dfce;
    const edge=audi?0x595b64:toyota?0xbba26e:0xe9ece8;
    const rings=[
      [-.105,.035,black],[-.105,.294,rubber],[-.082,.332,0x26241f],
      [-.061,.335,0x282621],[.063,.335,0x252421],[.087,.33,0x383329],
      [.106,.295,0x18191c],[.105,.269,0x343336],
      [.104,.246,black],[.11,.24,edge],[.108,.224,alloy],[.052,.212,black],
      [.044,.18,0x595a58],[.044,.165,0x848486],[.044,.069,0x383d40]
    ];
    for(let j=1;j<rings.length;j++){
      const [x,r]=rings[j-1],[u,q,c]=rings[j];annulus(c,1,x,u,r,q,light?18:26);
    }
    const spokes=audi?10:toyota?8:12;
    for(let i=0;i<spokes;i++){
      const a=i*2*PI/spokes;
      const count=audi?2:1;
      for(let j=0;j<count;j++){
        const offset=audi?(j?.114:-.06):.086;
        const spoke=(r,t,x)=>[x,r*cos(a+t),r*sin(a+t)];
        const w=audi?.043:.071;
        const top=[spoke(.064,-.095,.082),spoke(.23,offset-w,.102),spoke(.233,offset+w,.102),spoke(.067,.108,.082)];
        b.polygon(top.map(point),alloy);
        for(const k of [0,2]){
          const p=top[k],q=top[k+1];
          b.polygon([p,q,[q[0]-.023,q[1],q[2]],[p[0]-.023,p[1],p[2]]].map(point),k?coal:edge);
        }
      }
    }
    if(!light)for(let j=0;j<6;j++){
      const a=j*PI/3,y=.051*cos(a),z=.051*sin(a);
      box(alum,.091,y,z,.018,.014,.014,0,0,a);
    }
    rod(alloy,[.034,0,0],[.089,0,0],.077,light?8:14);
    rod(alum,[.089,0,0],[.096,0,0],.037,light?7:12);
    rod(0x9d2b21,[.096,0,0],[.099,0,0],.028,light?7:10);
    return b.geometry();
  }
  return {body,wrap,wheel,suspension};
})();
