// Original millimetre-scale field models. +Y is dorsal, +Z faces forward.
// Each part is one indexed mesh, including all its small appendages. Wings,
// head and feelers are hinged separately. No downloads or extra renderer.
const Insects=(()=>{
  'use strict';
  const T=THREE,PI=Math.PI,tau=PI*2,{sin,cos,sqrt}=Math;
  // Adult length, except the open-wing butterflies and dragonflies (span).
  const sizes=[8,13,50,98,55,79,66,55,24,62,47,76,38,42,12,80,19,15,
    78,68,43,52,104,94,118,112,88,23,49,42, 81,72,77,63,31,54,
    7,5,32,43,15,14,13,47,29,24,22,21];
  // Share an articulated body plan, never the journal ID, texture or proportions.
  const forms=[3,4,2,4,3,3,3,3,3,2,4,1, 5,6,5,6,7,6, 0,0,16,16,17,17,13,12,12,1,1,16];
  const form=id=>forms[id-18]??id;
  const span=id=>[2,3,4,5,6,15].includes(form(id));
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
    return {loft,oval,tube,arc,down,finish,get count(){return pos.length/3}};
  }
  function surface(width,height,read=false){
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    return canvas.getContext('2d',{willReadFrequently:read});
  }
  function texture(ctx){
    const map=new T.CanvasTexture(ctx.canvas);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }
  // A domed red wing case with six lateral spots and a central scutellar
  // spot divided between the closed elytra. UV distance follows the dome.
  function ladyShell(body,rnd,updates,species){
    const ctx=surface(768,768);
    const gradient=ctx.createLinearGradient(0,0,768,0);
    gradient.addColorStop(0,'#a11508');gradient.addColorStop(.18,'#ed2f09');
    gradient.addColorStop(.6,'#e92705');gradient.addColorStop(1,'#8e0b06');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,768,768);
    if(species===36||species===37){
      ctx.fillStyle=species===36?'#18151e':'#efb530';ctx.fillRect(0,0,768,768);
    }
    ctx.fillStyle='#100f14';ctx.fillRect(0,0,6,768);
    if(species===37){
      ctx.strokeStyle='#291b14';ctx.lineWidth=67;ctx.lineJoin='round';
      ctx.beginPath();ctx.moveTo(0,124);ctx.lineTo(244,158);ctx.lineTo(370,295);
      ctx.lineTo(184,381);ctx.lineTo(292,460);ctx.lineTo(0,589);ctx.stroke();
    }
    if(species===36)ctx.fillStyle='#fa411b';
    const spots=species===36?[[300,230,163,89],[304,494,117,68]]:species===37?[[451,264,93,46],[348,482,97,45]]:
      [[0,131,117,55],[381,254,88,53],[183,429,99,56],[452,532,119,61]];
    for(const [x,y,w,h] of spots){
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
  // Lay down scales in one pixel pass. Tens of thousands of tiny source-atop
  // canvas fills can stall the first step into a butterfly's patch.
  function scales(ctx,rnd,n){
    const {width,height}=ctx.canvas,image=ctx.getImageData(0,0,width,height),p=image.data;
    for(let i=0;i<n;i++){
      const x=Math.floor(rnd()*(width-1)),y=Math.floor(rnd()*height);
      const off=4*(y*width+x),bright=i%3===0,value=bright?251:31;
      const alpha=bright?.31:.19;
      // Keep alpha (including the transparent scalloped rim) intact.
      if(!p[off+3])continue;
      for(let k=0;k<3;k++){
        p[off+k]+=(value-p[off+k])*alpha;
        if(p[off+7])p[off+4+k]+=(value-p[off+4+k])*alpha*.67;
      }
    }
    ctx.putImageData(image,0,0);
  }
  // The forewing overlaps the hindwing. A repeated scalloped rim, discal cell,
  // radial veins, eyespots and scale stippling remain visible in close-ups.
  function butterfly(id,rnd){
    const c=surface(640,960,true);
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
    scales(c,rnd,27000);
    return texture(c);
  }
  // The two lobes occupy one membrane at the same hinge. Paint in local
  // millimetres so spots and transverse bands meet across the two wings.
  function patternedWing(id,rnd){
    const c=surface(512,768,true),{path,oval}=wingBrush(c);
    c.scale(10.24,10.24);c.lineJoin='round';
    const moth=id===24||id===25,tail=[22,23,25,26].includes(id),round=id===20||id===27;
    const [root,middle,rim]=[
      ['#314743','#142829','#151a23'],['#744a2c','#ef9437','#f0b457'],['#ddad37','#ffeb44','#ffed6a'],
      ['#33252c','#2d2021','#482e23'],['#083537','#135969','#081d30'],['#33343c','#24242b','#131318'],
      ['#965d2a','#d89e58','#9b5238'],['#87b384','#c4f1bd','#b2e8c5'],['#34252c','#16181d','#25212b'],
      ['#544271','#869ddd','#b6bdde'],['#281c1a','#372b2d','#181b20']
    ][id-18];
    const dark='#191820',milk='#fff5d8',red='#f34735',teal='#65ebcf';
    const grad=c.createRadialGradient(3,31,1,6,32,46);
    grad.addColorStop(0,root);grad.addColorStop(.61,middle);grad.addColorStop(1,rim);
    const hind=tail?
      'M1 32 Q21 23 36 34 Q40 39 35 45 Q31 44 30 51 Q25 49 23 54 Q18 52 17 56 C15 63 16 70 12 73 Q10 71 11 56 Q8 54 6 55 Q1 50 1 32Z':
      'M1 31 Q24 23 37 34 C43 43 27 57 14 56 Q1 57 1 31Z';
    const fore=round?'M1 32 Q19 8 39 7 C53 6 52 25 39 32 Q27 37 1 32Z':
      moth?'M1 32 Q9 13 35 6 Q48 2 50 9 Q43 10 43 23 Q43 33 30 35 L1 32Z':
      'M1 32 Q21 7 49 3 L46 17 Q43 17 45 23 Q42 23 42 28 Q40 27 38 33 Q25 36 1 32Z';
    function disc(x,y,r){
      for(const [k,fill] of [[1,dark],[.84,'#eeab46'],[.64,'#4d1928'],[.47,'#181728'],[.25,'#89d6fb']])
        oval(x,y,r*k,r*k*.91,-.3,fill);
      oval(x-.17*r,y-.21*r,r*.11,r*.09,0,'#fff');
    }
    for(const back of [true,false]){
      const d=back?hind:fore;
      c.save();const outline=path(d,grad);c.clip(outline);
      const arc=back?'M2 54 Q24 61 40 35':'M50 3 Q48 32 36 34 L27 35';
      if(id===18){
        path(back?'M0 45 Q18 43 34 30':'M17 36 Q32 22 43 6',null,teal,back?8.7:6.4);
        path(back?'M0 46 Q18 45 34 32':'M17 37 L43 6',null,'#80bfe3',1.7);
      }else if(id===19){
        const rows=back?[[7,36],[14,39],[23,38],[12,46],[22,44],[30,39],[12,52],[19,51],[26,47],[33,42]]:
          [[15,18],[20,16],[13,26],[21,24],[26,29],[28,19],[32,12],[37,9],[38,16],[39,21],[36,28]];
        for(const [x,y] of rows)oval(x,y,1.04+rnd(),.85+rnd(),-.56,dark);
        path(arc,null,dark,2.3);
      }else if(id===20){
        if(!back)path('M14 8 L33 10 Q42 15 38 23 L36 24 L36 29 L28 30 L27 37 L54 36 L54 2Z',dark);
        else path(arc,null,dark,3.8);
      }else if(id===21){
        if(back){
          path('M0 28 Q17 35 38 28 L39 39 Q23 57 1 56Z','#3975bd');
          disc(13,46,3);disc(27,43,5.1);
        }else{
          path('M17 8 L25 23 L28 21 L24 6ZM30 5 L31 14 L39 22 L44 19 L35 4Z',milk);
          disc(32,26,4.8);disc(39,13,2.6);
        }
        path(arc,null,'#e7ab60',2.5);
      }else if(id===22){
        path(back?'M2 44 Q18 47 31 30':'M10 32 L43 10',null,'#19827b',5.2);
        for(let n=0;n<2900;n++){
          c.fillStyle=n%3?'#62e6bd90':'#508dfaaf';c.fillRect(rnd()*49,rnd()*56,.21,.17);
        }
      }else if(id===23||id===26){
        if(back){
          for(const [x,y] of [[7,42],[12,42],[17,41],[22,39],[27,37],[31,34]])
            oval(x,y,id===23?2.3:1.7,id===23?4.35:3.45,.54,milk);
        }else if(id===26){
          for(let i=0;i<6;i++)path('M5 31 L'+(43-i*.63)+' '+(5+i*5),null,'#858190',1.2);
        }
      }else if(moth){
        const x=back?20:29,y=back?43:21;
        path(back?'M3 50 Q18 56 37 37':'M38 4 Q37 16 27 34',null,id===24?'#7a3b32':'#b09186',1.1);
        path(back?'M2 49 Q18 55 37 36':'M37 4 Q36 15 26 34',null,'#fff3ce',.64);
        if(!back)path('M1 31 Q16 8 49 6',null,id===25?'#88364f':'#794133',3.4);
        if(id===25&&back)path('M14 54 Q11 63 14 73',null,'#e4b598',2.45);
        const r=id===25?3.3:4.6;
        for(const [k,fill] of [[1.17,'#eee3cd'],[1,'#582536'],[.78,'#db9964'],[.58,'#c8d6ca']])
          oval(x,y,k*r,k*r*.79,-.5,fill);
        oval(x-.8,y-.5,.95,.4,-.4,'#ffffef');
      }else if(id===27){
        path(arc,null,'#544637',5);path(arc,null,'#e5e6df',1.1);
      }else{
        path(back?'M1 41 Q20 45 37 32':'M2 31 L32 14 M29 34 Q32 18 49 15',null,milk,4.4);
        path(back?'M1 49 Q20 54 40 36':'M35 34 Q37 24 49 20',null,milk,1.5);
      }
      // Veins break up bands into contiguous, mirrored cells.
      const ribs=back?[[6,55],[12,57],[18,55],[24,53],[31,48],[39,41]]:[[49,3],[47,12],[46,18],[44,24],[41,29],[36,35]];
      for(const [x,y] of ribs)path('M2 32 Q'+(x*.5)+' '+(back?39:28)+' '+x+' '+y,null,moth?'#70484062':'#241f25aa',id===18?.61:.23);
      if(back&&[22,23,26].includes(id)){
        for(const [x,y] of [[7,51],[13,52],[19,51],[25,48],[30,44],[34,39]]){
          oval(x,y,2,1.52,-.44,id===22?'#52a9c9':red);
          oval(x-.55,y-.68,1.67,1.05,-.44,dark);
        }
        oval(6,48,1.8,2.2,0,red);
      }
      if(id===18||id===23||id===26)for(const [x,y] of ribs)oval(x*.93,y*.91+2,.87,.53,-.4,milk);
      c.restore();path(d,null,moth?'#975c53':dark,.54);
    }
    scales(c,rnd,6300);
    return texture(c);
  }
  // Transparent paired wings. The distal cells are packed more tightly,
  // with cross-veins staggered between rows and the pterostigma near the tip.
  function membrane(id,rnd,species){
    const c=surface(768,256);c.scale(7.5,7.5);
    const {path,oval}=wingBrush(c),dragon=id>=5&&id<=7,leaf=id===8||id===12;
    const edge=dragon?'M1 13 Q38 6 85 5 Q97 4 100 10 C100 21 63 22 40 22 Q17 22 1 15Z':
      'M1 12 Q35 4 75 2 C106 0 112 23 81 28 Q53 35 1 15Z';
    const shades={29:'#eddab944',31:'#ffbe3295',34:'#b2e4ff48',42:'#cbe4a562',43:'#a88545',44:'#54a62c',45:'#bf68348e',46:'#3e3263d9'};
    const shade=shades[species]||(id===7?'#124f55e6':id===12||id===11?'#7d922cff':id===8?'#dfc8aa':id===13?'#b5976680':'#efe4c260');
    const gloss=c.createLinearGradient(0,1,2,29);
    for(const [p,v] of [[0,'#dac6a090'],[.28,shade],[.5,leaf?shade:'#b9cdf276'],[.8,shade],[1,'#ece5d4a9']])gloss.addColorStop(p,v);
    const vein=species===33?'#b61440':species===42?'#56843a':id===12||id===11?'#485413':'#31211c';
    c.clip(path(edge,gloss,vein,1.16));
    if(species===31){
      path('M0 0H100V27H0Z','#eda82ca6');
      path('M6 3 L21 4 L24 15 L35 9 L40 22 L16 24Z M48 2 L64 4 L59 18 L51 24Z M78 3 L99 3 L102 11 L88 11 L84 22 L73 17Z','#362735e3');
    }else if(species===35)path('M2 1H67L74 27H2Z','#ec7821c9');
    else if(id===7&&species!==34)path('M27 1H77V27H27Z','#092330cc');
    if(species===29)path(edge,null,'#562f22',3.2);
    if(species===43)for(let n=0;n<20;n++)oval(10+rnd()*83,7+rnd()*15,1.4,.98,0,'#402d1d');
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
  const beats=[9.7,12.6,3.2,2.35,3.45,7.8,8.45,5.6,6.8,7.2,7.6,5.5,6.4,9.1,13.3,2.65,9.5,8.9,
    3.28,2.9,3.81,3.04,2.46,2.62,2.05,2.15,2.82,4.3,3.05,13.8, 7.65,5.9,8.2,8.6,6.3,8.8,
    9.8,10.1,7.8,6.8,9.2,9.1,5.7,6.4,6.6,12.8,11.8,8.9];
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
  function addWings(body,species,y,z,span,width,sweep,rise,rnd,updates){
    const id=form(species);
    const scale=[2,3,4,15].includes(id),dragon=id>=5&&id<=7,roof=id===8||id===13;
    const hidden=[0,9,10,16,17].includes(id),fast=id===1||id===14;
    const glider=scale||id===7||id===8||id===12;
    const rate=tau*beats[species],lag=dragon?(id===7?1.19:1.68):.12;
    const stroke=scale?.97:dragon?(id===7?.76:.56):hidden?.67:fast?.81:.71;
    const bank=scale?.35:dragon?.14:.23;
    const echoStrength=fast?.155:dragon?.135:roof||id===11||id===12?.058:.112;
    const sample=new T.Object3D(),poses=4;
    const map=scale?(species>=18?patternedWing(species,rnd):butterfly(id,rnd)):membrane(id,rnd,species);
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
        const idle=species===24||species===25?.056*sin(1.3*t):scale?.31*sin(1.8*t+species)+.1*sin(t*4):dragon?.029*sin(5*t):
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
  function legs(root,body,species,y,z,width,stride,girth,color,tip,updates,rnd){
    const id=form(species);
    const compact=id===0||id===8||id===16||id===17;
    const jumping=id===12,raptorial=id===11;
    const node=group(root,0,y,z),batchLeg=batch(node,rnd,.6),claws=[];
    for(const s of sides)for(let i=-1;i<=1;i++){
      const start=batchLeg.count;
      const pollen=species===1&&i<0;
      const thick=jumping&&i<0||pollen||raptorial&&i>0;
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
      limb(knee,ankle,r*(raptorial&&i===1?1.8:.67),r*(pollen?1.95:.85),color);
      if(pollen)batchLeg.oval(ankle[0],ankle[1]+r*2.55,ankle[2]+r*1.25,r*1.8,r*2.3,r*1.85,0xe8980e,12);
      if(species===40){
        const ring=t=>[...knee.map((x,j)=>x+(ankle[j]-x)*t),.98*r];
        batchLeg.tube([ring(.45),ring(.7)],0xd0af7f);
      }
      limb(ankle,foot,r*(compact?.95:.68),r*.38,tip);
      for(const j of sides)batchLeg.tube([[...foot,r*.38],[foot[0]+s*r,foot[1],foot[2]+j*r*.46,.28*r],
        [foot[0]+s*r,foot[1]-.3*r,foot[2]+j*r*.6,0]],tip,5);
      if(thick||id===9||id===10)for(let j=1;j<=5;j++){
        const t=.24+j*.113,a=knee.map((v,k)=>v+(ankle[k]-v)*t);
        batchLeg.tube([[...a,r*.42],[a[0]+r*s*1.7,a[1]+r*.62,a[2]+r,0]],tip,5);
      }
      if(!raptorial||i!==1)claws.push({start,end:batchLeg.count,x:foot[0]+s*r,z:z+foot[2],
        side:(s<0)!==(i!==0)?1:-1});
    }
    batchLeg.finish().userData.claws=claws;
    // Follow thorax pitch when airborne, especially on the long prothorax
    // of a mantis. At rest the feet stay planted through breathing motion.
    updates.push((t,f)=>{
      const a=body.rotation.x*f;
      node.position.set(0,y*cos(a)-z*sin(a)+body.position.y*f,y*sin(a)+z*cos(a));
      node.rotation.x=a;
      node.scale.set(1-.21*f,1-(raptorial?.06:.4)*f,1);
    });
  }
  function create(species,detail=true){
    if(!Number.isInteger(species)||species<0||species>=sizes.length)throw new RangeError('Unknown insect');
    const id=form(species),rnd=generator(19263+species*811),updates=[];
    const root=new T.Group(),eye=vec(0,0,0),otherEye=vec(0,0,0),unit=sizes[species]/100;
    const base=group(root),body=group(base);
    base.scale.setScalar(unit);
    const hard=id===0||id===9||id===10||id===16||id===17;
    // A subpixel cornea or a pollen hair needs no triangles on a distant
    // walker. Attach them to the existing moving joints as they become visible.
    let close=[];
    function refine(){
      if(!close)return;
      for(const add of close)add();
      close=null;root.updateMatrixWorld(true);
    }
    const longhorn=species===38||species===39,moth=species===24||species===25;
    const bug=batch(body,rnd,hard?1:0),shine=batch(body,rnd,2);
    function head(y,z,w,h,l,hex,e,eyeColor=ink,feel=0){
      const pivot=group(body,0,y,z),skull=batch(pivot,rnd,hard?1:0),eyes=batch(pivot,rnd,2);
      const side=e>w*.54?.7:.84,a=w*side,b=.095*h,c=l*.28;
      skull.oval(0,0,0,w,h,l,hex,24);
      for(const s of sides){
        // Faceted cornea with a denser dark lower band and a soft reflected sky.
        const ew=e*.82,eh=e*1.18,el=e,highlight=eyeColor===ink?0x272236:eyeColor;
        eyes.oval(s*a,b,c,ew,eh,el,eyeColor,24,(col,u,v)=>v>.26?highlight:col);
        eyes.oval(s*(a+.42*ew),b+.67*eh,c+.62*el,e*.115,e*.097,e*.1,0xf3f1d7,8);
        if(id===0)skull.oval(s*.52*w,h*.71,l*.33,w*.22,h*.24,l*.4,ivory,12);
        skull.tube([[s*w*.31,-h*.49,l*.72,w*.15],[s*w*.27,-h*.65,l*1.14,w*.12],
          [s*w*.09,-h*.67,l*1.3,0]],ink,7);
        if(feel){
          const start=group(pivot,s*w*.31,h*.45,l*.78);
          const stem=batch(start,rnd),r=Math.max(.16,Math.min(w*.075,feel*.05));
          const club=[0,2,3,4,15,9,10,16].includes(id);
          const tip=[s*feel*.58,feel*.49,feel*.54];
          const antenna=[[0,0,0,1.55*r],[s*.17*feel,.36*feel,.17*feel,r],
            [s*.38*feel,.55*feel,.36*feel,r*.8],[...tip,r*.36]];
          stem.arc(antenna,ink);
          if(species===40){
            const path=new T.CatmullRomCurve3(antenna.map(p=>vec(...p)));
            for(const t of [.47,.79]){
              const ring=u=>[...path.getPoint(u).toArray(),r*(1.33-.57*u)];
              stem.tube([ring(t),ring(t+.05),ring(t+.1)],ivory);
            }
          }
          if(longhorn){
            const ivoryBand=species===38?0xb2c9cf:0xc3aa77;
            for(let j=0;j<10;j++){
              const joint=f=>[s*(tip[0]*s+f*43),tip[1]+sin(f*PI)*14-14*f,tip[2]+f*9-f*f*90,(1.24-f*.76)*r];
              stem.tube([joint(j/10),joint((j+.24)/10)],ivoryBand);
              stem.tube([joint((j+.24)/10),joint((j+1)/10)],ink);
            }
          }else if(moth){
            for(let j=1;j<14;j++){
              const u=j/14,x=s*feel*(u*.58),y=feel*Math.sin(u*1.76)*.55,z=u*feel*.54;
              for(const side of sides)stem.tube([[x,y,z,.12],[x+s*side*1.45*sin(PI*u),y-.37,z-side*1.1,.04]],0x916538,4);
            }
          }else if(club)stem.oval(...tip,r*2.48,r*1.55,r*1.86,ink,10);
          stem.finish();
          updates.push((t,f)=>{start.rotation.set(.13*sin(4.5*t+s)-f*.32,.18*sin(t*2.4+s*.7),0)});
        }
      }
      close.push(()=>{
        const fine=generator(3179+species),facets=batch(pivot,fine,2);
        for(const s of sides)for(let k=-4;k<=4;k++)for(let j=-3;j<=3;j++){
          const dy=k*.183,dz=(j+(k%2)*.5)*.237,dx=sqrt(Math.max(0,1-dy*dy-dz*dz));
          if(dx<.32)continue;
          const r=e*(.021+fine()*.027);
          facets.oval(s*(a+dx*e*.82),b+dy*e*1.18,c+dz*e,r,r,r,dy>.2?0x766752:0x090d12,6);
        }
        facets.finish().userData.compoundEye=true;
      });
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
    const feet=(...args)=>legs(base,body,species,...args,updates,rnd);
    const wings=(...args)=>addWings(body,species,...args,rnd,updates);
    if(id===0){
      // Paired red elytra and the diagnostic white lateral pronotal patches.
      bug.oval(0,16,-7,37,12,40,ink,32);
      ladyShell(body,rnd,updates,species);
      bug.loft([[16,22,24,9],[20,23,31,15],[24,23,32,14.8],[26,23,32,14],
        [29,22,31,13.5],[32,22,29,12.5],[35,21,25,11],[39,18,15,6],[41,18,0,0]],ink,80,
        (c,x,y,z)=>z>=24&&Math.abs(x)>.47+(z<27?.16:0)&&y>-.32?ivory:c);
      head(16,37,15,11,13,ink,4.6,ink,19);
      feet(10,2,38,35,2.2,ink,0x45291d);
      wings(18,19,89,28,.5,.3);
    }else if(species===45||species===46||species===29){
      const hornet=species===45,clear=species===29,hue=hornet?0x42231c:clear?0x7da538:0x22202b;
      const band=hornet?0xff9431:clear?0x982728:0x252436;
      const y=hornet?18:15,w=hornet?11:clear?12:16;
      bug.loft([[-52,y,.1,.2],[-47,y,w*.47,5],[-40,y,w*.83,9],[-38,y,w*.91,10,band],[-30,y,w,11,band],
        [-28,y,w,11],[-20,y,w,11],[-19,y,w,11,clear?band:hue],[-13,y,w*.88,10],[-9,y,w*.63,7],
        [-5,y,hornet?2:9,hornet?2:9],[1,y,6,6]],hue,32,(col,x,v,z)=>v<-.5&&clear?ivory:col);
      bug.oval(0,y+2,11,w+1,12,16,hue,26);
      if(clear)for(let i=-4;i<=4;i++)bug.tube([[i,y,-43,1.9],[i*2.1,y+1,-53,1.27,ink],[i*2.5,y,-57,.2,ink]],ink);
      if(!hornet)close.push(()=>{
        const fur=batch(body,generator(191+species));
        fur.down(0,y+2,11,w+1,12,16,clear?1.1:2.7,2200,clear?[0x94af36,0xa6c44a]:[ink,0x443b49,0x696068]);
        fur.finish();
      });
      head(y,32,clear?9:12,10,11,hornet?0xe57820:hue,clear?5.1:6.85,ink,clear?19:hornet?33:19);
      feet(y-4,8,hornet?24:21,hornet?34:24,1.47,hue,hornet?0xffd044:ink);
      wings(y+12.2,14,clear?74:68,clear?26:21,clear?.48:hornet?1.25:.97,.14);
    }else if(id===1||id===14){
      const bee=id===1,amber=bee?0xcb771f:0xffc526;
      bug.loft([[-54,17,.4,.4],[-49,18,7,7],[-44,18,11,10],[-40,18,13,11],
        [-39,18,13,12,amber],[-33,18,15,12,amber],[-32,18,15,12],[-29,18,15,12],
        [-28,18,15,12,amber],[-21,18,15,12,amber],[-20,18,14,12],[-16,18,13,11],
        [-15,18,13,11,amber],[-10,18,10,9,amber],[-9,18,9,8],[-4,18,5,5]],0x35221c,36,
        (c,x)=>!bee&&Math.abs(x)<.14?ink:c);
      const hairs=[0xe7ad52,0xd78432,0x734022,0xffdb8b,0x926130];
      bug.oval(0,20,7,15,15.5,19,bee?0xb16a2e:0x392d26,24);
      if(bee)close.push(()=>{
        const fur=batch(body,generator(941));
        fur.down(0,20,7,15,15.5,19,3.2,3800,hairs);
        fur.down(0,18,-28,14.8,12,22,1.1,1200,[0xda9b4d,0x805430]);
        fur.finish();
      });else for(const x of [-9,-4,4,9]){
        bug.arc([[x,29,-5,1],[x,35-x*x*.037,7,1.1],[x,31,16,.66]],0xdfb168);
      }
      for(const s of sides)shine.oval(s*10.5,30,9,2.9,2.1,3.6,0x6b4524);
      head(17,30,bee?12.5:14,12,12,bee?0x3d2c1b:0xffbe37,bee?7.2:10,bee?0x271f1f:0x7c301a,bee?22:6.7);
      feet(14,5,21,29,1.55,0x422922,0x52321f);
      wings(32,9,bee?69:78,bee?18:24,bee?1.11:1.2,.055);
    }else if([2,3,4,15].includes(id)){
      const white=id===2,baseColor=species===26?0xcd3226:species===25?0xcde8b6:species===24?0x946538:white?0x8c7943:0x2c2223;
      bug.loft([[-17,5,.15,.15],[-12,5,1.1,1.2],[-6,5,1.45,1.52],[-2,5,1.32,1.44],
        [0,5,1,1]],baseColor,18,(c,u,v)=>v>0&&Math.abs(u)>.57?0xebb958:c);
      const width=moth?3.6:2.3;
      bug.oval(0,5,1.4,width,2.38,4.45,baseColor,18);
      close.push(()=>{
        const hairs=batch(body,generator(961+species));
        hairs.down(0,5,1,width,2.38,4,moth?1.14:.57,moth?1300:465,[baseColor,white||moth?ivory:brass]);
        hairs.finish();
      });
      bug.arc([[0,5,7,.22],[0,3.4,10,.16],[0,.12,9,.06]],ink);
      head(5,6,moth?2.7:1.93,2.1,2.1,baseColor,1.35,white?0x7d8851:0x322525,moth?9:12);
      feet(4.2,.5,5.3,6.55,.31,baseColor,ink);
      wings(6.1,1.55,50,75,species===27?.14:.05,moth?.14:id===3?.4:.49);
    }else if(id>=5&&id<=7){
      const blue=id===5,red=id===6,folded=id===7;
      const [shell,baseColor,eyes]=({
        30:[0xebb342,0x98661b,0x974d26],31:[0x77612b,0x2e2823,0x544231],
        32:[0x23202b,0x141522,0x344445],33:[0xc3428f,0x8a183b,0xa22e50],
        34:[0x132437,0x3287a1,0x39929b],35:[0xf0781a,0xa54417,0xc56329]
      })[species]||[blue?0x8caebf:red?0xdb381c:0x067773,blue?0x2f4654:red?0x772723:0x103436,red?0x982621:blue?0x315365:0x153231];
      const step=folded?8.6:4.5,r=species===34?.97:folded?1.28:species===30?2.25:1.8;
      for(let i=0;i<9;i++){
        const z=folded?1-i*step:-i*step,w=r*(1.35-.49*sin(i*.34));
        const segment=species===32&&i<2?ivory:species===34&&i===7?0x30cbff:species===5&&i>=7?ink:shell;
        bug.loft([[z-step,6,w*.68,w*.61],[z-step+.45,6,w*.93,w*.81,segment],
          [z-.37,6,w,w*.9,segment],[z,6,w*.79,w*.68]],baseColor,14,
          (c,u,v)=>species===30&&v>.9?0x492d16:!blue&&v>0&&Math.abs(u)>.84?baseColor:c);
      }
      bug.oval(0,6.4,4.4,3.9,4.5,7,baseColor,20);
      for(const s of sides)for(let i=0;i<3;i++){
        bug.arc([[s*2,8.6,1+2*i,.45],[s*3.7,6,3+2*i,.73],[s*2,3.6,5+2*i,.28]],species===6?0xf38332:species===34?0x54bdd2:shell);
      }
      if(species===5)for(const s of sides)bug.tube([[s*.5,6,-39.7,.95],[s*.82,6,-41.8,.84],[s*.86,6.2,-43.4,.18]],ivory,8);
      head(7.7,12.1,4.6,3.4,3.4,baseColor,folded?2.42:3.35,eyes);
      feet(5,4,6,6.28,.47,ink,baseColor);
      wings(9.48,6.5,folded?73:50,folded?11:species===31?21:16,folded?1.38:-.09,folded?.58:.1);
    }else if(id===9||id===10||id===16||id===17){
      const rhinoceros=id===9,stag=id===10,jewel=id===16,shield=id===17;
      const green=species===41,star=species===47;
      const elytra=species===38?0x17191d:species===39?0xb69c65:star?0x77653b:
        green?0x72a537:species===40?0x806f5e:jewel?0x3e733b:shield?0x83523a:rhinoceros?0x642a1b:0x302425;
      const thorax=longhorn||star||green||species===40?elytra:jewel?0x43744a:shield?0x633d2a:0x25191b;
      const w=longhorn?16:shield?33:jewel?29:20,y=longhorn?13:shield?12:jewel?16:14;
      const back=rhinoceros?-50:stag?-51:-48;
      const seam=rhinoceros?-9:stag?-5:16;
      const height=longhorn?10:shield?7:jewel?17:13;
      const rows=[];
      for(let i=0;i<=18;i++){
        const f=i/18,r=Math.pow(sin(f*1.91),shield?.77:.38);
        rows.push([back+(seam-back)*f,y,w*r,height*r]);
      }
      bug.loft(rows,elytra,56,(c,x,v,z,i)=>{
        if(v>.1&&Math.abs(x)<.073)return ink;
        if(shield&&Math.abs(x)>.89)return green?0xbaca5b:i%4===0?ivory:ink;
        if(v>.25&&Math.round(x*31)%7===0)return thorax;
        return c;
      });
      if(!shield&&!star)liftCases(body,rows,seam,y+.74*height,elytra,updates);
      if(longhorn||star){
        for(const s of sides){
          if(longhorn)bug.tube([[s*10,y,23,4],[s*23,y+1,24,0]],thorax,9);
          if(species===39)continue;
          for(let k=0;k<(star?17:11);k++){
            const f=.18+rnd()*.77,z=back+(seam-back)*f,r=Math.pow(sin(f*1.91),.38),u=.19+rnd()*.63;
            const yy=y+height*r*sqrt(1-u*u);
            bug.oval(s*u*w*r,yy,z,star?2.5:1.5,1.1,star?.93:1.62,ivory,10);
          }
        }
        if(species===39)bug.down(0,y,-14,16,10,30,.8,830,[0xc2ac79,0x786543]);
      }
      bug.loft([[seam-1,y,w*.8,height*.89],[seam+1,y,w*.94,height],
        [seam+7,y,w*(shield?1.2:1),height*1.1],[seam+18,y,w*.75,height*.88],
        [seam+23,y,w*.5,height*.56]],thorax,40);
      if(shield){
        bug.loft([[-28,y+6,.1,.1],[-22,y+6.5,4,1.5],[16,y+7,19,1.8],[18,y+6,1,.2]],green?0x95b744:species===40?0x706055:0x95673b);
        if(species===40)for(const s of sides){
          bug.arc([[s*4,y+7.9,24,1.6],[s*17,y+7.1,23,1.65],[s*30,y+4.7,23,.5]],0xb9a588);
        }
        if(green)for(const x of [-5,0,5])bug.oval(x,20.6,13.5,.9,.82,.9,ivory,8);
        else for(let i=0;i<135;i++){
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
      head(y-3,seam+23,w*.56,shield?5:8,11,thorax,3.7,ink,longhorn?39:shield?39:22);
      feet(y-5,seam-1,w*1.43,stag?27:32,shield?1.37:jewel?2.75:3,thorax,ink);
      wings(y+height,seam,74,30,.33,.2);
    }else if(id===11||id===12){
      const mantis=id===11,color=mantis?0x8baa28:species===43?0x9e7843:species===44?0x5ea232:0x819436,light=0xd5db70;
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
        if(species===44)bug.tube([[0,16,27,7],[0,21,39,5],[0,29,53,.5]],color,14);
        head(16,34,species===44?6.2:9.6,species===44?8:11,10,species===12?0x95af46:color,4.65,0x655337,species===44?15:27);
      }
      feet(10,7,mantis?27:21,34,1.3,color,0x544529);
      wings(mantis?19.5:24,mantis?11:17,68,18,1.48,-.045);
    }else if(species===42){
      bug.loft([[-48,9,.2,.1],[-32,9,3.7,4],[-4,10,4.6,4.8],[22,12,5.4,6],[34,13,4,4]],0x81ac46);
      bug.arc([[0,13,-36,.31],[0,16,16,1],[0,18,32,.68]],0xe5ed83);
      head(13,39,6.8,6,6,0xa4c454,4.2,0xd99926,72);
      feet(10,15,18,25,.69,0xa1b455,0x6f6c35);
      wings(20,23,103,28,1.48,-.07);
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
    if(detail)refine();
    tick(0);
    return {root,eye,otherEye,tick,dispose,refine,get detailed(){return !close}};
  }
  return {sizes,create,span,form};
})();
