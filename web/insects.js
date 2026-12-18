// Original millimetre-scale field models. +Y is dorsal, +Z faces forward.
// Each part is one indexed mesh, including all its small appendages. Wings,
// head and feelers are hinged separately. No downloads or extra renderer.
const Insects=(()=>{
  'use strict';
  const T=THREE,PI=Math.PI,tau=PI*2,{sin,cos,sqrt}=Math;
  // Adult length, except the open-wing butterflies and dragonflies (span).
  const sizes=[8,13,50,98,55,79,66,55,24,62,47,76,38,42,12,80,19,15];
  const ink=0x19171c,ivory=0xfff7d8,brass=0xc4853c;
  const sides=[-1,1];
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  const group=(parent,x=0,y=0,z=0)=>{
    const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
  };
  // Instantiating a second insect must not perturb encounters or flight paths.
  function generator(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function batch(parent,rnd,gloss=0){
    const pos=[],colors=[],index=[],swatches=new Map();
    function vertex(x,y,z,hex,light=1){
      let c=swatches.get(hex);
      if(!c){c=new T.Color(hex);swatches.set(hex,c)}
      colors.push(c.r*light,c.g*light,c.b*light);
      pos.push(x,y,z);
    }
    function join(base,n){
      for(let i=0;i<n;i++){
        const a=base+i,b=base+(i+1)%n;
        index.push(a,a+n,b+n,a,b+n,b);
      }
    }
    // Cross-sections ordered from tail to head: z, centre y, half-width,
    // half-height, optional colour and lateral offset.
    function loft(sections,hex,n=24,paint){
      for(let i=0;i<sections.length;i++){
        const [z,y,w,h,c=hex,x=0]=sections[i],base=pos.length/3;
        for(let j=0;j<n;j++){
          const a=j*tau/n,u=sin(a),v=cos(a);
          vertex(x+w*u,y+h*v,z,paint?paint(c,u,v,z,i):c,(.83+.17*v)*(.93+.13*rnd()));
        }
        if(i)join(base-n,n);
      }
    }
    function oval(x,y,z,w,h,l,hex,n=16,paint){
      const rows=[];
      for(let i=0;i<=n/2;i++){
        const a=i*2*PI/n-PI/2;
        rows.push([z+l*sin(a),y,w*cos(a),h*cos(a),hex,x]);
      }
      loft(rows,hex,n,paint);
    }
    // Frusta along arbitrary centre lines. Parallel transport keeps tapered
    // horns and legs untwisted at joints, including nearly vertical segments.
    function tube(points,hex,n=7){
      let side=null;
      for(let i=0;i<points.length;i++){
        const [x,y,z,r,c=hex]=points[i],base=pos.length/3;
        const a=points[Math.max(i-1,0)],b=points[Math.min(i+1,points.length-1)];
        const d=vec(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
        if(!side||Math.abs(side.dot(d))>.96)side=Math.abs(d.x)>.92?vec(0,1,0):vec(1,0,0);
        const up=vec(0,0,0).crossVectors(d,side).normalize();
        side.crossVectors(up,d).normalize();
        for(let j=0;j<n;j++){
          const u=r*sin(tau*j/n),v=r*cos(tau*j/n);
          vertex(x+u*side.x+v*up.x,y+u*side.y+v*up.y,z+u*side.z+v*up.z,c);
        }
        if(i)join(base-n,n);
      }
    }
    function arc(points,hex,n=6,steps=12){
      const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)));
      const pts=[];
      for(let i=0;i<=steps;i++){
        const t=i/steps,k=t*(points.length-1),a=Math.min(points.length-2,Math.floor(k));
        const v=path.getPoint(t);
        pts.push([v.x,v.y,v.z,points[a][3]+(points[a+1][3]-points[a][3])*(k-a)]);
      }
      tube(pts,hex,n);
    }
    function down(x,y,z,w,h,l,len,count,palette){
      for(let i=0;i<count;i++){
        const a=rnd()*tau,b=rnd()*1.72-.72,k=sqrt(1-b*b);
        const u=k*cos(a),v=k*sin(a),s=.986;
        const px=x+w*u*s,py=y+h*b*s,pz=z+l*v*s;
        const d=len*(.38+.7*rnd()),r=.095*len;
        const c=palette[Math.floor(rnd()*palette.length)],j=pos.length/3;
        vertex(px-r*v,py,pz+r*u,c,.6);
        vertex(px+r*v,py,pz-r*u,c,.6);
        vertex(px+d*(u+rnd()*.34-.17),py+d*(b+.04),pz+d*(v-.47),c,1.12);
        index.push(j,j+1,j+2);
      }
    }
    function finish(){
      if(!pos.length)return;
      const geo=new T.BufferGeometry();
      geo.setIndex(index);
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals();
      const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
        specular:gloss===2?0x969496:gloss?0x766965:0x272728,shininess:gloss===2?55:gloss?30:16});
      const mesh=new T.Mesh(geo,mat);mesh.castShadow=true;
      parent.add(mesh);return mesh;
    }
    return {loft,oval,tube,arc,down,finish};
  }
  function surface(width,height){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    return canvas.getContext('2d');
  }
  function texture(ctx){
    const map=new T.CanvasTexture(ctx.canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  // A domed red wing case with six lateral spots and a central scutellar
  // spot divided between the closed elytra. UV distance follows the dome.
  function ladyShell(body,rnd,updates){
    const ctx=surface(768,768);
    const gradient=ctx.createLinearGradient(0,0,768,0);
    gradient.addColorStop(0,'#a11508');gradient.addColorStop(.18,'#ed2f09');
    gradient.addColorStop(.6,'#e92705');gradient.addColorStop(1,'#8e0b06');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,768,768);
    ctx.fillStyle='#100f14';ctx.fillRect(0,0,6,768);
    for(const [x,y,w,h] of [[0,131,117,55],[381,254,88,53],[183,429,99,56],[452,532,119,61]]){
      ctx.beginPath();ctx.ellipse(x,y,w,h,.05,0,tau);ctx.fill();
    }
    ctx.fillStyle='#ffd9ac';
    ctx.beginPath();ctx.ellipse(603,163,98,33,.3,0,tau);ctx.fill();
    for(let i=0;i<3400;i++){
      ctx.fillStyle=i%2?'#ffe09318':'#160d0e1f';ctx.fillRect(rnd()*768,rnd()*768,1.5,1.5);
    }
    const map=texture(ctx),material=new T.MeshPhongMaterial({map,side:T.DoubleSide,
      specular:0x9c8780,shininess:48});
    for(const s of sides){
      const part=group(body,0,18,24),p=[],uv=[],indices=[];
      for(let i=0;i<=32;i++)for(let j=0;j<=32;j++){
        const u=j/32,v=i/32,a=u*PI*.535,b=1.03-v*(1.03+PI/2);
        const f=cos(b)*(1-.072*sin(b));
        p.push(s*(.15+38*f*sin(a)),36*f*cos(a)-1.5,-32+41*sin(b));
        uv.push(u,1-v);
        if(i&&j){
          const k=p.length/3-1;
          indices.push(k-34,k-1,k,k-34,k,k-33);
        }
      }
      const geo=new T.BufferGeometry();
      geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,material);mesh.castShadow=true;part.add(mesh);
      updates.push((t,f)=>{
        const open=T.MathUtils.smoothstep(f,0,.38);
        part.rotation.set(open*.78,-s*open*.79,-s*open*.14);
      });
    }
  }
  function wingBrush(c){
    function path(d,fill,stroke,width=.2){
      const p=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(p)}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
      return p;
    }
    function oval(x,y,w,h,a,fill){
      c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fillStyle=fill;c.fill();
    }
    return {path,oval};
  }
  // The rigid wing cases lift first and stay clear of the beating membrane.
  // Build them only at takeoff, using the same cross sections as the back.
  function liftCases(body,rows,seam,y,color,updates){
    let covers;
    updates.push((t,f)=>{
      if(!f&&!covers)return;
      if(!covers){
        const n=14,geo=new T.PlaneGeometry(1,1,n,rows.length-1);
        rows.forEach(([z,cy,w,h],i)=>{
          for(let j=0;j<=n;j++){
            const angle=j/n*PI*.5;
            geo.attributes.position.setXYZ(i*(n+1)+j,w*sin(angle),cy+h*cos(angle)-y,z-seam);
          }
        });
        geo.computeVertexNormals();
        const shell=new T.MeshPhongMaterial({color,specular:0x766965,shininess:30,side:T.DoubleSide});
        covers=sides.map(sign=>{
          const part=new T.Mesh(geo,shell);
          part.scale.x=sign;part.position.set(0,y,seam);
          part.raycast=function(ray,hits){if(this.visible)T.Mesh.prototype.raycast.call(this,ray,hits)};
          body.add(part);return part;
        });
      }
      const open=T.MathUtils.smoothstep(f,0,.38);
      for(const part of covers){
        const side=part.scale.x;
        part.visible=open>.005;
        part.rotation.set(.85*open,-side*.64*open,-side*.12*open);
      }
    });
  }
  // The forewing overlaps the hindwing. A repeated scalloped rim, discal cell,
  // radial veins, eyespots and scale stippling remain visible in close-ups.
  function butterfly(id,rnd){
    const c=surface(640,960);
    c.scale(12.8,12.8);c.lineJoin='round';
    const {path,oval}=wingBrush(c),swallow=id===3,white=id===2,painted=id===4;
    const dark=white?'#2d3026':swallow?'#191a20':'#1e1825';
    const cream=white?'#fffef0':swallow?'#ffed9b':'#fff5df';
    const grad=c.createRadialGradient(5,31,1,13,30,34);
    const hues=white?['#b5bc7d','#fffef6','#fdf9dc']:swallow?['#776238','#ffed9e','#fff2b3']:
      painted?['#70402e','#ee7f36','#ffae79']:['#292337','#5942bc','#302756'];
    hues.forEach((color,i)=>grad.addColorStop(i*.5,color));
    const rim=swallow?
      'M1 32 C8 29 25 27 35 35 Q40 42 37 46 Q32 45 32 51 Q27 49 26 56 Q21 54 20 60 Q15 57 14 59 C14 65 15 71 12 73 C10 70 11 61 9 59 Q7 56 5 58 C1 52 1 41 1 32Z':
      'M1 32 C9 27 28 25 38 34 Q43 39 37 44 Q33 43 33 49 Q28 48 27 53 Q22 51 21 56 Q17 54 15 57 Q12 54 10 56 C3 55 2 43 1 32Z';
    c.save();c.clip(path(rim,grad));
    const hind='M42 34 Q36 41 28 46 T4 53';
    path(hind,null,dark,white?1.3:swallow?13:painted?4:9);
    if(swallow)path('M11 55 L13 74',null,dark,7);
    const rays=[[6,55],[11,57],[17,56],[23,54],[29,51],[34,46],[39,39]];
    for(const [x,y] of rays)path('M2 32 Q'+(x*.76)+' 39 '+x+' '+y,null,dark,white?.12:swallow?1.03:painted?.45:.21);
    if(swallow){
      path('M0 32 Q15 40 33 37',null,dark,1.13);
      path('M1 37 Q13 49 36 37',null,dark,1.3);
      const spots=[[9,54],[15,53],[21,51],[26.5,48],[31,44],[35,40]];
      for(const [x,y] of spots){
        oval(x,y,2.05,.94,-.55,cream);
        oval(x-2.1,y-3.4,1.86,1.05,-.68,'#67bde5');
      }
      oval(6,51,2.2,2.7,-.28,'#e76a1d');
      oval(6.8,51.2,1.6,1.5,0,dark);
      oval(31,42,1.4,1.1,0,'#fb711e');
    }else if(painted){
      for(const [x,y] of [[10,50],[16,49],[22,47],[28,44],[33,40]]){
        oval(x,y,2,2.5,.5,dark);oval(x,y,1.1,1.3,.5,'#37516b');
        oval(x-1,y+3.5,1.5,.54,-.4,cream);
      }
      path('M5 42 Q20 38 36 32',null,dark,1.6);
    }else if(!white){
      for(const [x,y] of [[10,43],[16,42],[22,40],[28,37],[33,34]]){
        oval(x,y,2.07,3,.6,cream);oval(x+2,y+7,1,.62,-.4,cream);
      }
      oval(10,52,2,2.7,.6,'#cf492b');
    }else oval(21,44,1.6,1.9,0,'#6d7042');
    c.restore();path(rim,null,dark,.57);
    const front=swallow?'M1 31 C9 19 24 10 49 2 Q47 9 47 15 Q44 17 46 21 Q42 23 43 27 Q40 27 40 31 Q37 31 37 34 Q32 37 25 34 L2 33Z':
      white?'M1 31 C15 11 37 4 44 5 Q51 6 49 15 L43 28 Q38 38 26 34 L2 33Z':
      'M1 31 C8 20 36 4 46 3 Q51 7 47 12 Q49 16 44 20 Q46 23 42 26 Q43 32 35 35 Q31 37 24 34 L2 33Z';
    c.save();c.clip(path(front,grad));
    if(swallow){
      path('M1 32 L13 21 L14 31 L17 19 L21 14 L20 28 L26 12 L30 9 L28 24 L34 6 L47 2 L48 28 L38 37 L23 35 L23 31 L32 29 L37 19 L37 11 Q34 17 31 24 L31 31 L23 32 L10 34Z',dark);
      path('M0 31 Q25 20 46 5 M4 32 Q26 29 38 13 M12 31 Q20 29 26 21',null,dark,.85);
      path('M0 30 L49 1',null,dark,1.25);
      for(const [x,y,l] of [[44,8,2.24],[43,13,2.52],[41.8,18,2.72],[39.5,23,2.65],[37.5,27.5,2.5],[34.4,31.4,2]]){
        oval(x,y,l,1.38,-.54,cream);
        oval(x+2,y+1.85,1,.43,-.65,cream);
      }
    }else if(white){
      path('M21 9 Q40 8 44 28 L53 26 L54 0 L28 3Z',dark);
      oval(31,22,3.8,3.1,-.72,dark);oval(24,31,3.1,2,-.6,dark);
    }else{
      path('M13 7 L50 0 L52 35 L38 35 L32 24 L24 25 L26 20 L20 18 L26 15Z',dark);
      for(const [x,y,w,h,a] of [[39,8,3,1,-.45],[44.5,10,1.18,1.5,0],[32,16,4.6,2.6,-.55],[41,16,2,1.65,-.55],[37.5,22,1.7,1.5,0],[40.3,26,1.8,1.3,0],[38,30,1.5,1.2,0]]){
        oval(x,y,w,h,a,cream);
      }
      if(painted){
        path('M12 21 L20 22 L16 28 L26 25 L23 32 L9 29Z',dark);
        path('M35 26 Q33 30 30 34',null,dark,2);
      }else{
        for(const [x,y] of [[22,29],[26,24],[31,26],[14,24]])oval(x,y,2.05,3.06,.5,cream);
      }
    }
    for(const [x,y] of [[45,5],[46,12],[44,18],[43,23],[40,28],[36,34],[29,35]]){
      path('M2 32 Q'+(.62*x)+' '+(22+y*.31)+' '+x+' '+y,null,white?'#665e3e8c':dark,white?.146:swallow?.66:.36);
    }
    c.restore();path(front,null,dark,.64);
    c.globalCompositeOperation='source-atop';
    for(let i=0;i<27000;i++){
      c.fillStyle=i%3?'#271c0e32':'#ffffef52';
      c.fillRect(rnd()*50,rnd()*72,.06+rnd()*.14,.045+rnd()*.07);
    }
    return texture(c);
  }
  // Transparent paired wings. The distal cells are packed more tightly,
  // with cross-veins staggered between rows and the pterostigma near the tip.
  function membrane(id,rnd){
    const c=surface(768,256);c.scale(7.5,7.5);
    const {path,oval}=wingBrush(c),dragon=id>=5&&id<=7,leaf=id===8||id===12;
    const edge=dragon?'M1 13 Q38 6 85 5 Q97 4 100 10 C100 21 63 22 40 22 Q17 22 1 15Z':
      'M1 12 Q35 4 75 2 C106 0 112 23 81 28 Q53 35 1 15Z';
    const shade=id===7?'#124f55e6':id===12||id===11?'#7d922cff':id===8?'#dfc8aa':id===13?'#b5976680':'#efe4c260';
    const gloss=c.createLinearGradient(0,1,2,29);
    for(const [p,v] of [[0,'#dac6a090'],[.28,shade],[.5,leaf?shade:'#b9cdf276'],[.8,shade],[1,'#ece5d4a9']])gloss.addColorStop(p,v);
    const vein=id===12||id===11?'#485413':'#31211c';
    c.clip(path(edge,gloss,vein,1.16));
    if(id===7)path('M27 1H77V27H27Z','#092330cc');
    if(id===8){
      path('M61 0L100 0L100 30L69 30Z','#382f2d');
      for(let i=0;i<28;i++)oval(7+rnd()*58,4+rnd()*22,2.4,1.8,.5,'#221f21');
    }
    const count=dragon?6:4,dx=dragon?3.1:id===13?6:13;
    for(let row=0;row<count;row++){
      const point=x=>{
        const b=x/100,f=sin(b*PI);
        return 14+(row/(count-1)-.5)*f*(dragon?15:25)-(dragon?4*b:0);
      };
      c.beginPath();
      for(let x=0;x<=100;x++)c.lineTo(x,point(x));
      c.lineWidth=dragon?.22:.42;c.strokeStyle=vein;c.stroke();
      for(let x=5+rnd()*dx;x<100;x+=dx*(.78+.32*rnd())){
        c.beginPath();c.moveTo(x,point(x));c.lineTo(x+dx*.36,point(x)+7);
        c.lineWidth=dragon?.14:.28;c.strokeStyle=id===8&&x>67?'#dfd5cc':vein+'ad';c.stroke();
      }
    }
    path('M0 13 Q44 6 86 5 Q99 5 100 10',null,vein,.86);
    if(dragon){
      path('M78 4 L86 4 L89 7 L80 8Z',id===6?'#8e2506':id===7?'#e9ecd0':'#322a20');
      path('M0 9 L24 9 L18 18 L11 23 L0 20Z',id===6?'#da8d249c':'#452807ad');
    }
    return texture(c);
  }
  // THREE.Mesh raycasts the whole support rectangle, even at transparent
  // pixels. Sample a small binary silhouette once, not the canvas per ray.
  function wingFocus(map){
    const w=144,h=Math.round(w*map.image.height/map.image.width),c=surface(w,h);
    c.drawImage(map.image,0,0,w,h);
    const pixels=c.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);
    for(let i=0;i<mask.length;i++)mask[i]=pixels[i*4+3]>45;
    return function(ray,hits){
      if(!this.parent.visible)return;
      const start=hits.length;
      T.Mesh.prototype.raycast.call(this,ray,hits);
      for(let i=hits.length-1;i>=start;i--){
        const {x,y}=hits[i].uv;
        if(!mask[Math.min(w-1,x*w|0)+w*Math.min(h-1,(1-y)*h|0)])hits.splice(i,1);
      }
    };
  }
  // Apparent cycles per second, slowed for continuous motion at 30 fps.
  const beats=[9.7,12.6,3.2,2.35,3.45,7.8,8.45,5.6,6.8,7.2,7.6,5.5,6.4,9.1,13.3,2.65,9.5,8.9];
  // Four successive poses of the curved wing share one draw per hinge.
  // Instancing is local to each side so the left hinge can mirror the right.
  function wingTrace(pivot,geo,map,count){
    const shade=new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,
      depthWrite:false,forceSinglePass:true});
    const trace=new T.InstancedMesh(geo,shade,count);
    trace.instanceMatrix.setUsage(T.DynamicDrawUsage);
    trace.raycast=()=>{};
    trace.renderOrder=1;
    // The pose varies between frames. Bound all poses by the wing's radius.
    const span=geo.boundingSphere;
    trace.boundingSphere=new T.Sphere(new T.Vector3(),span.radius+span.center.length()+4);
    pivot.add(trace);
    return trace;
  }
  // Bent membranes attach at the thorax. Local X runs across the span and
  // local -Z is aft. Rotating the leading edge folds the wing down the back.
  function addWings(body,id,y,z,span,width,sweep,rise,rnd,updates){
    const scale=[2,3,4,15].includes(id),dragon=id>=5&&id<=7,roof=id===8||id===13;
    const hidden=[0,9,10,16,17].includes(id),fast=id===1||id===14;
    const glider=scale||id===7||id===8||id===12;
    const rate=tau*beats[id],lag=dragon?(id===7?1.19:1.68):.12;
    const stroke=scale?.97:dragon?(id===7?.76:.56):hidden?.67:fast?.81:.71;
    const bank=scale?.35:dragon?.14:.23;
    const echoStrength=fast?.155:dragon?.135:roof||id===11||id===12?.058:.112;
    const sample=new T.Object3D(),poses=4;
    const map=scale?butterfly(id,rnd):membrane(id,rnd);
    const focus=wingFocus(map);
    const mat=new T.MeshPhongMaterial({map,side:T.DoubleSide,transparent:!scale,
      alphaTest:scale?.5:.06,depthWrite:true,forceSinglePass:true,
      specular:scale?0x201e24:0x695a4f,shininess:28});
    const pos=[],uv=[],ix=[];
    for(let i=0;i<=12;i++)for(let j=0;j<=16;j++){
      const u=j/16,v=i/12,k=i*17+j;
      pos.push(span*u,width*(.054*sin(v*PI)*u-.032*u*u),width*((roof?.68:scale?.41:.4)-v));
      uv.push(u,1-v);
      if(i&&j)ix.push(k-18,k-17,k,k-18,k,k-1);
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(ix);geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
    geo.computeBoundingSphere();
    function pose(target,i,phase,amount,drive,idle){
      const wave=drive&&sin(phase)*drive,speed=drive&&cos(phase)*drive;
      const pitch=(roof?.47:!scale&&sweep>.9?-.49:0)*(1-amount);
      const yaw=(sweep+i*(dragon?.28:.22))*(1-amount);
      // Feather the leading edge on stroke reversal. Separate the two
      // pairs on dragonflies while keeping a bee's coupled wings together.
      const swept=dragon?-.11+i*.37:hidden?-.18:.12+i*.18;
      target.rotation.set(
        pitch+speed*(scale?.17:dragon?.27:.36),
        yaw+swept*amount+speed*(scale?.1:.066),
        (rise+idle)*(1-amount)+bank*amount+wave*stroke,'YZX');
    }
    for(const sign of sides){
      const pivot=group(body,0,y,z);pivot.scale.x=sign;
      const wings=[];
      let trace;
      for(let i=0;i<(dragon||id===1?2:1);i++){
        const mesh=new T.Mesh(geo,mat);mesh.raycast=focus;
        if(i){mesh.scale.x=dragon?.94:.69;mesh.position.set(0,-.56,-3)}
        mesh.castShadow=mat.depthWrite;
        wings.push(mesh);pivot.add(mesh);
      }
      updates.push((t,f)=>{
        // In a glide, reduce stroke depth while keeping the wing extended.
        const spread=hidden?T.MathUtils.smoothstep(f,.16,.73):glider?T.MathUtils.smoothstep(f,0,.82):f;
        const drive=glider?f**7:spread;
        pivot.visible=!hidden||spread>0;
        // Box3 includes invisible children. Fold unused membranes into the
        // hinge so the guide frames the beetle and not the hidden wings.
        if(hidden)pivot.scale.x=sign*Math.max(.001,spread);
        const idle=scale?.31*sin(1.8*t+id)+.1*sin(t*4):dragon?.029*sin(5*t):
          (id===1||id===14)?.14*Math.pow(.5+.5*sin(5.3*t),5)*sin(38*t):.015*sin(2.7*t);
        const phase=t*rate+(scale?.56*sin(4*t+id):0);
        const blur=!scale&&drive>.05;
        if(blur&&!trace)trace=wingTrace(pivot,geo,map,poses*wings.length);
        if(trace){
          trace.visible=blur;
          trace.scale.setScalar(blur?1:0);
        }
        for(let i=0;i<wings.length;i++){
          const wing=wings[i],angle=phase-i*lag;
          pose(wing,i,angle,spread,drive,idle);
          if(!blur)continue;
          // Sample a short exposure in wing time, independent of frame rate.
          sample.position.copy(wing.position);sample.scale.copy(wing.scale);
          for(let j=0;j<poses;j++){
            pose(sample,i,angle-rate*(j+1)*.0024,spread,drive,idle);
            sample.updateMatrix();
            trace.setMatrixAt(i*poses+j,sample.matrix);
          }
        }
        if(blur){
          trace.material.opacity=echoStrength*drive*(.43+.57*Math.abs(cos(phase)));
          trace.instanceMatrix.needsUpdate=true;
        }
      });
    }
  }
  // Segmented legs: coxa, femur, tibia, and a pair of hooked tarsal claws.
  function legs(root,body,id,y,z,width,stride,girth,color,tip,updates,rnd){
    const compact=id===0||id===8||id===16||id===17;
    const jumping=id===12,raptorial=id===11;
    const node=group(root,0,y,z),batchLeg=batch(node,rnd,.6);
    for(const s of sides)for(let i=-1;i<=1;i++){
      const thick=jumping&&i<0||id===1&&i<0||raptorial&&i>0;
      const angle=i*stride,d=width*(i===0?1.24:1),r=girth*(thick?1.45:1);
      const base=[s*d*(raptorial?.104:jumping?.18:.28),raptorial?1.6:0,angle*.28];
      const knee=[s*d*(thick?.85:.73),y*(thick?.83:.23),angle*.71+(jumping&&i<0?stride*.96:0)];
      const ankle=[s*d,-y+r*.85,angle*.93];
      const foot=[s*d*1.18,-y+r*.28,angle*1.12+stride*.08];
      if(raptorial&&i===1){
        base.splice(0,3,s*1.4,8.7,19);
        knee.splice(0,3,s*d*.56,y*.72,24);
        ankle.splice(0,3,s*d*.64,-y*.26,33);
        foot.splice(0,3,s*d*.68,y*.22,23);
      }
      const limb=(a,b,w,h,c)=>{
        const p=(t,rad)=>[...a.map((v,j)=>v+(b[j]-v)*t),rad];
        batchLeg.tube([p(-.04,0),p(0,w*.7),p(.35,w),p(.84,h),p(1,h*.7),p(1.04,0)],c);
      };
      limb(base,knee,r*(jumping&&i<0?2.5:1.15),r*.85,color);
      limb(knee,ankle,r*(raptorial&&i===1?1.8:.67),r*(id===1&&i<0?1.95:.85),color);
      if(id===1&&i<0)batchLeg.oval(ankle[0],ankle[1]+r*2.55,ankle[2]+r*1.25,r*1.8,r*2.3,r*1.85,0xe8980e,12);
      limb(ankle,foot,r*(compact?.95:.68),r*.38,tip);
      for(const j of sides)batchLeg.tube([[...foot,r*.38],[foot[0]+s*r,foot[1],foot[2]+j*r*.46,.28*r],
        [foot[0]+s*r,foot[1]-.3*r,foot[2]+j*r*.6,0]],tip,5);
      if(thick||id===9||id===10)for(let j=1;j<=5;j++){
        const t=.24+j*.113,a=knee.map((v,k)=>v+(ankle[k]-v)*t);
        batchLeg.tube([[...a,r*.42],[a[0]+r*s*1.7,a[1]+r*.62,a[2]+r,0]],tip,5);
      }
    }
    batchLeg.finish();
    // Follow thorax pitch when airborne, especially on the long prothorax
    // of a mantis. At rest the feet stay planted through breathing motion.
    updates.push((t,f)=>{
      const a=body.rotation.x*f;
      node.position.set(0,y*cos(a)-z*sin(a)+body.position.y*f,y*sin(a)+z*cos(a));
      node.rotation.x=a;
      node.scale.set(1-.21*f,1-(raptorial?.06:.4)*f,1);
    });
  }
  function create(id){
    if(!Number.isInteger(id)||id<0||id>=sizes.length)throw new RangeError('Unknown insect');
    const rnd=generator(19263+id*811),updates=[];
    const root=new T.Group(),eye=vec(0,0,0),otherEye=vec(0,0,0),unit=sizes[id]/100;
    const base=group(root),body=group(base);
    base.scale.setScalar(unit);
    const hard=id===0||id===9||id===10||id===16||id===17;
    const bug=batch(body,rnd,hard?1:0),shine=batch(body,rnd,2);
    function head(y,z,w,h,l,hex,e,eyeColor=ink,feel=0){
      const pivot=group(body,0,y,z),skull=batch(pivot,rnd,hard?1:0),eyes=batch(pivot,rnd,2);
      const side=e>w*.54?.7:.84,a=w*side,b=.095*h,c=l*.28;
      skull.oval(0,0,0,w,h,l,hex,24);
      for(const s of sides){
        // Faceted cornea with a denser dark lower band and a soft reflected sky.
        const ew=e*.82,eh=e*1.18,el=e,highlight=eyeColor===ink?0x272236:eyeColor;
        eyes.oval(s*a,b,c,ew,eh,el,eyeColor,24,(col,u,v)=>v>.26?highlight:col);
        for(let k=-4;k<=4;k++)for(let j=-3;j<=3;j++){
          const dy=k*.183,dz=(j+(k%2)*.5)*.237,dx=sqrt(Math.max(0,1-dy*dy-dz*dz));
          if(dx<.32)continue;
          const r=e*(.021+rnd()*.027);
          eyes.oval(s*(a+dx*ew),b+dy*eh,c+dz*el,r,r,r,dy>.2?0x766752:0x090d12,6);
        }
        eyes.oval(s*(a+.42*ew),b+.67*eh,c+.62*el,e*.115,e*.097,e*.1,0xf3f1d7,8);
        if(id===0)skull.oval(s*.52*w,h*.71,l*.33,w*.22,h*.24,l*.4,ivory,12);
        skull.tube([[s*w*.31,-h*.49,l*.72,w*.15],[s*w*.27,-h*.65,l*1.14,w*.12],
          [s*w*.09,-h*.67,l*1.3,0]],ink,7);
        if(feel){
          const start=group(pivot,s*w*.31,h*.45,l*.78);
          const stem=batch(start,rnd),r=Math.max(.16,Math.min(w*.075,feel*.05));
          const club=[0,2,3,4,15,9,10,16].includes(id);
          const tip=[s*feel*.58,feel*.49,feel*.54];
          stem.arc([[0,0,0,1.55*r],[s*.17*feel,.36*feel,.17*feel,r],
            [s*.38*feel,.55*feel,.36*feel,r*.8],[...tip,r*.36]],ink);
          if(club)stem.oval(...tip,r*2.48,r*1.55,r*1.86,ink,10);
          stem.finish();
          updates.push((t,f)=>{start.rotation.set(.13*sin(4.5*t+s)-f*.32,.18*sin(t*2.4+s*.7),0)});
        }
      }
      if(id===1||id===14){
        skull.arc([[0,-h*.45,l*.85,1.3],[0,-h+1,l,1.13],[0,-y*.92,l*.78,.48]],0x462828);
        skull.down(0,0,0,w,h,l,1.05,430,[0x47312b,brass,0xc18031]);
      }
      skull.finish();eyes.finish().userData.compoundEye=true;
      const ref=vec(a+e*.45,b+e*.35,c+e*.75);
      updates.push((t,f)=>{
        pivot.rotation.y=(.115*sin(t*1.69)+.065*sin(t*4.11))*(1-f);
        pivot.rotation.x=.053*sin(t*2.37);
        eye.copy(ref).applyEuler(pivot.rotation).add(pivot.position);
        otherEye.set(-ref.x,ref.y,ref.z).applyEuler(pivot.rotation).add(pivot.position);
      });
    }
    const feet=(...args)=>legs(base,body,id,...args,updates,rnd);
    const wings=(...args)=>addWings(body,id,...args,rnd,updates);
    if(id===0){
      // Paired red elytra and the diagnostic white lateral pronotal patches.
      bug.oval(0,16,-7,37,12,40,ink,32);
      ladyShell(body,rnd,updates);
      bug.loft([[16,22,24,9],[20,23,31,15],[24,23,32,14.8],[26,23,32,14],
        [29,22,31,13.5],[32,22,29,12.5],[35,21,25,11],[39,18,15,6],[41,18,0,0]],ink,80,
        (c,x,y,z)=>z>=24&&Math.abs(x)>.47+(z<27?.16:0)&&y>-.32?ivory:c);
      head(16,37,15,11,13,ink,4.6,ink,19);
      feet(10,2,38,35,2.2,ink,0x45291d);
      wings(18,19,89,28,.5,.3);
    }else if(id===1||id===14){
      const bee=id===1,amber=bee?0xcb771f:0xffc526;
      bug.loft([[-54,17,.4,.4],[-49,18,7,7],[-44,18,11,10],[-40,18,13,11],
        [-39,18,13,12,amber],[-33,18,15,12,amber],[-32,18,15,12],[-29,18,15,12],
        [-28,18,15,12,amber],[-21,18,15,12,amber],[-20,18,14,12],[-16,18,13,11],
        [-15,18,13,11,amber],[-10,18,10,9,amber],[-9,18,9,8],[-4,18,5,5]],0x35221c,36,
        (c,x)=>!bee&&Math.abs(x)<.14?ink:c);
      const hairs=[0xe7ad52,0xd78432,0x734022,0xffdb8b,0x926130];
      bug.oval(0,20,7,15,15.5,19,bee?0xb16a2e:0x392d26,24);
      if(bee){
        bug.down(0,20,7,15,15.5,19,3.2,3800,hairs);
        bug.down(0,18,-28,14.8,12,22,1.1,1200,[0xda9b4d,0x805430]);
      }else for(const x of [-9,-4,4,9]){
        bug.arc([[x,29,-5,1],[x,35-x*x*.037,7,1.1],[x,31,16,.66]],0xdfb168);
      }
      for(const s of sides)shine.oval(s*10.5,30,9,2.9,2.1,3.6,0x6b4524);
      head(17,30,bee?12.5:14,12,12,bee?0x3d2c1b:0xffbe37,bee?7.2:10,bee?0x271f1f:0x7c301a,bee?22:6.7);
      feet(14,5,21,29,1.55,0x422922,0x52321f);
      wings(32,9,bee?69:78,bee?18:24,bee?1.11:1.2,.055);
    }else if([2,3,4,15].includes(id)){
      const white=id===2,baseColor=white?0x8c7943:0x2c2223;
      bug.loft([[-17,5,.15,.15],[-12,5,1.1,1.2],[-6,5,1.45,1.52],[-2,5,1.32,1.44],
        [0,5,1,1]],baseColor,18,(c,u,v)=>v>0&&Math.abs(u)>.57?0xebb958:c);
      bug.oval(0,5,1.4,2.3,2.38,4.45,baseColor,18);
      bug.down(0,5,1,2.3,2.38,4,.57,465,[baseColor,white?ivory:brass]);
      bug.arc([[0,5,7,.22],[0,3.4,10,.16],[0,.12,9,.06]],ink);
      head(5,6,1.93,2.1,2.1,baseColor,1.35,white?0x7d8851:0x322525,12);
      feet(4.2,.5,5.3,6.55,.31,baseColor,ink);
      wings(6.1,1.55,50,75,.05,id===3?.4:.49);
    }else if(id>=5&&id<=7){
      const blue=id===5,red=id===6,folded=id===7;
      const shell=blue?0x8caebf:red?0xdb381c:0x067773,baseColor=blue?0x2f4654:red?0x772723:0x103436;
      const step=folded?8.6:4.5,r=folded?1.28:1.8;
      for(let i=0;i<9;i++){
        const z=folded?1-i*step:-i*step,w=r*(1.35-.49*sin(i*.34));
        bug.loft([[z-step,6,w*.68,w*.61],[z-step+.45,6,w*.93,w*.81,blue&&i>=7?ink:shell],
          [z-.37,6,w,w*.9,blue&&i>=7?ink:shell],[z,6,w*.79,w*.68]],baseColor,14,
          (c,u,v)=>!blue&&v>0&&Math.abs(u)>.84?baseColor:c);
      }
      bug.oval(0,6.4,4.4,3.9,4.5,7,baseColor,20);
      for(const s of sides)for(let i=0;i<3;i++){
        bug.arc([[s*2,8.6,1+2*i,.45],[s*3.7,6,3+2*i,.73],[s*2,3.6,5+2*i,.28]],red?0xf38332:shell);
      }
      if(blue)for(const s of sides)bug.tube([[s*.5,6,-39.7,.95],[s*.82,6,-41.8,.84],[s*.86,6.2,-43.4,.18]],ivory,8);
      head(7.7,12.1,4.6,3.4,3.4,baseColor,3.35,red?0x982621:blue?0x315365:0x153231);
      feet(5,4,6,6.28,.47,ink,baseColor);
      wings(9.48,6.5,folded?73:50,folded?11:15,folded?1.38:-.09,folded?.58:.1);
    }else if(id===9||id===10||id===16||id===17){
      const rhinoceros=id===9,stag=id===10,jewel=id===16,shield=id===17;
      const elytra=jewel?0x3e733b:shield?0x83523a:rhinoceros?0x642a1b:0x302425;
      const thorax=jewel?0x43744a:shield?0x633d2a:0x25191b;
      const w=shield?33:jewel?29:20,y=shield?12:jewel?16:14;
      const back=rhinoceros?-50:stag?-51:-48;
      const seam=rhinoceros?-9:stag?-5:16;
      const height=shield?7:jewel?17:13;
      const rows=[];
      for(let i=0;i<=18;i++){
        const f=i/18,r=Math.pow(sin(f*1.91),shield?.77:.38);
        rows.push([back+(seam-back)*f,y,w*r,height*r]);
      }
      bug.loft(rows,elytra,56,(c,x,v,z,i)=>{
        if(v>.1&&Math.abs(x)<.073)return ink;
        if(shield&&Math.abs(x)>.89)return i%4===0?ivory:ink;
        if(v>.25&&Math.round(x*31)%7===0)return thorax;
        return c;
      });
      if(!shield)liftCases(body,rows,seam,y+.74*height,elytra,updates);
      bug.loft([[seam-1,y,w*.8,height*.89],[seam+1,y,w*.94,height],
        [seam+7,y,w*(shield?1.2:1),height*1.1],[seam+18,y,w*.75,height*.88],
        [seam+23,y,w*.5,height*.56]],thorax,40);
      if(shield){
        bug.loft([[-28,y+6,.1,.1],[-22,y+6.5,4,1.5],[16,y+7,19,1.8],[18,y+6,1,.2]],0x95673b);
        for(let i=0;i<135;i++){
          const z=-31+46*rnd(),r=Math.pow(sin((z-back)/(seam-back)*1.91),.77);
          const u=(rnd()-.5)*1.6,x=u*w*r;
          const h=y+height*r*sqrt(1-u*u);
          bug.oval(x,h,z,.59,.56,.71,i%4?0x402d24:0xdbb080,6);
        }
      }
      if(rhinoceros){
        // Forked cephalic horn and the shorter opposing pronotal fork.
        shine.arc([[0,14,16,5.7],[0,15,27,5.2],[0,29,37,3.1],[0,38,43,2.5]],0x362522,14);
        for(const s of sides){
          shine.arc([[0,37,42,2.78],[s*5.7,40,44,2],[s*9.4,44,49,.15]],0x362522,10);
          shine.arc([[0,22,-3,5],[0,33,7,3],[s*4,34,16,.2]],0x25191b,10);
        }
      }else if(stag)for(const s of sides){
        shine.arc([[s*8,13,21,4.6],[s*14,13,34,4.2],[s*12,15,45,2.65],[s*6,17,50,.22]],0x261c1c,12);
        for(let i=0;i<4;i++)shine.tube([[s*12,14,32+3*i,2.36],[s*(i?8:5),15,33+3*i,0]],0x261c1c,9);
      }
      head(y-3,seam+23,w*.56,shield?5:8,11,thorax,3.7,ink,shield?39:22);
      feet(y-5,seam-1,w*1.43,stag?27:32,shield?1.37:jewel?2.75:3,thorax,ink);
      wings(y+height,seam,74,30,.33,.2);
    }else if(id===11||id===12){
      const mantis=id===11,color=mantis?0x8baa28:0x819436,light=0xd5db70;
      bug.loft([[-53,13,0,.2],[-42,12,4,4],[-26,12,6,6],[-11,12,6,6.5],[4,12.5,6,6],
        [13,13,4.4,5]],color,24,(c,u,v,z,i)=>v<-.24||i===2?light:c);
      if(mantis){
        bug.arc([[0,13,9,4.65],[0,15,19,3.1],[0,20,33,3.2],[0,23,40,4]],color,15);
        bug.arc([[0,17,10,.6],[0,18,19,.48],[0,23,34,.66],[0,27,40,.3]],light);
        bug.loft([[-48,15,.1,.1],[-24,17,5,2],[5,17,5.7,2.65],[12,16,1,2]],0x73912c);
        head(24,43,7,6.2,5.2,0x88b63a,3.4,0xbaca63,33);
      }else{
        bug.oval(0,15,16,10,11,14,color,20);
        bug.arc([[0,22,6,.5],[0,26,16,1],[0,24,25,.7]],light);
        head(16,34,9.6,11,10,0x95af46,4.65,0x655337,27);
      }
      feet(10,7,mantis?27:21,34,1.3,color,0x544529);
      wings(mantis?19.5:24,mantis?11:17,68,18,1.48,-.045);
    }else{
      const cicada=id===13;
      const c=cicada?0x2d2220:0x453831;
      bug.loft([[-44,13,.3,.4],[-31,13,8,9],[-17,14,12,10],[-4,14,12,11],
        [9,15,13,12],[16,15,9,9]],c,26,(hex,x,v,z)=>v<-.69?0xbf8842:hex);
      bug.oval(0,15,21,15.3,12,14.5,c,26,(hex,x,v,z)=>{
        if(v>0&&Math.abs(x)>.54&&Math.abs(x)<.86&&z>17&&z<28)return cicada?0xb99557:0x271f21;
        return hex;
      });
      if(!cicada)for(const s of sides)for(let i=0;i<4;i++)
        bug.oval(s*(11.5-.62*i),13,3-5*i,1.7,3.6,2,0xcd3420,10);
      head(15,36,13,8.4,9,c,4.5,cicada?0x473523:0x932716,8);
      feet(11,14,22,29,1.65,c,0x3a201e);
      wings(29.2,26,82,cicada?31:35,1.55,-.075);
    }
    bug.finish();shine.finish();
    function tick(t,flight=0){
      const f=Math.max(0,Math.min(1,flight));
      body.rotation.x=.012*sin(t*3.4)-.15*f;
      body.position.y=.09*sin(t*4.1);
      for(const animate of updates)animate(t,f);
      eye.applyEuler(body.rotation).add(body.position).multiplyScalar(unit);
      otherEye.applyEuler(body.rotation).add(body.position).multiplyScalar(unit);
    }
    function dispose(){
      const materials=new Set(),geometries=new Set(),textures=new Set();
      root.traverse(m=>{
        if(m.isInstancedMesh)m.dispose();
        if(m.isMesh){materials.add(m.material);geometries.add(m.geometry)}
      });
      for(const geo of geometries)geo.dispose();
      for(const m of materials){if(m.map)textures.add(m.map);m.dispose()}
      for(const tex of textures)tex.dispose();
      root.removeFromParent();
    }
    tick(0);
    return {root,eye,otherEye,tick,dispose};
  }
  return {sizes,create};
})();
