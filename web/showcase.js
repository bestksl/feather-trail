// Millimetres, with the flange at z=0 and the optical axis pointing along +Z.
// This viewer uses a separate context: it never changes the field camera.
const Showcase=(()=>{
  let view;
  const pi=Math.PI,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const bodies={
    nikon:[149,149.5,90.5],z8:[144,118.5,83],z70:[131.9,98.9,88.8],
    canon:[138.5,101.2,93.5],r1:[157.6,149.5,87.3],
    sony:[136.1,96.9,82.9],a1:[128.9,96.9,80.8],a7v:[130.3,96.4,82.4],a9iii:[136.1,96.9,82.9],
    om:[134.8,91.6,72.7],p1000:[146.3,118.8,181.3],p1100:[146.3,118.8,181.3],
    rx10:[136.4,94.5,151.3]
  };
  function build(T,b,o,dot){
    const group=new T.Group(),ink=new Map();
    const family=b.family||b.id,fixed=!!b.fixed;
    const nik=family==='nikon',sony=family==='sony',canon=family==='canon',om=family==='om';
    const [w,h,depth]=bodies[b.id]||bodies[family]||bodies.canon;
    const vertical=b.id==='nikon'||b.id==='r1',back=fixed?49:depth*.58;
    const top=vertical?47:h*.55,bottom=top-h,shoulder=top-(fixed?18:19);
    const left=-w*.565,right=left+w,centre=(left+right)/2;
    const name=o.name||'',long=o.max>=200,prime=o.max===o.min;
    const white=!fixed&&(
      (canon&&(/RF(70-200|100-500|200-800)/.test(name)||(/ L\b/.test(name)&&o.max>=400)))||
      (sony&&!name.startsWith('FE 100-400mm F5.6-8')&&/^FE (70-200|100-400|200-600|400-800|300mm|400mm|600mm)/.test(name))||
      (om&&/150-400/.test(name)));
    const L=fixed?(depth-back-7)*({p1000:1.42,p1100:1.42}[b.id]||1.13):o.length||110;
    const R=fixed?({p1000:45,p1100:45,rx10:39}[b.id]||38):(o.diameter||76)/2;
    function mat(color,shine=28,highlight=0x33363b){
      const key=color+'/'+shine+'/'+highlight;
      if(!ink.has(key))ink.set(key,new T.MeshPhongMaterial({color,shininess:shine,specular:highlight}));
      return ink.get(key);
    }
    const paint=mat(0x2a2d32,26),black=mat(0x0c0e11,18,0x17191b),rubber=mat(0x202226,14,0x26292b);
    const dark=mat(0x080a0d,10,0x0b0d0f),alu=mat(0x696e73,66,0x999da2),silver=mat(0xadb3b7,64,0xc7cace);
    const ceramic=mat(sony?0xd7d5cd:0xe2ded4,36,0x4c4a47),shell=white?ceramic:paint;
    const red=mat(0xc2261b,28),gold=mat(0xc49944,60,0xd5c191);
    const trim=nik?gold:om?mat(0x2175ab):canon?red:sony?mat(0xe36327):alu;
    function mesh(g,m,x,y,z){
      const item=new T.Mesh(g,m);
      item.position.set(x,y,z);group.add(item);
      return item;
    }
    // Subdivide only the fillets. The large faces stay flat under hard lights.
    function box(x,y,z,a,b,c,m,r=1.5){
      const q=Math.min(a/2,b/2,c/2,r),geo=new T.BoxGeometry(2,2,2,5,5,5);
      const p=geo.attributes.position,n=geo.attributes.normal;
      const v=new T.Vector3(),u=new T.Vector3();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);
        u.set(Math.sign(v.x)*(a*.5-q),Math.sign(v.y)*(b*.5-q),Math.sign(v.z)*(c*.5-q));
        v.set(...v.toArray().map(t=>Math.sign(t)*Math.max(0,Math.abs(t)-.201))).normalize();
        n.setXYZ(i,v.x,v.y,v.z);
        u.addScaledVector(v,q);p.setXYZ(i,u.x,u.y,u.z);
      }
      return mesh(geo,m,x,y,z);
    }
    function cylinder(x,y,z,r,d,m,axis='z',segments=32){
      const item=mesh(new T.CylinderGeometry(r,r,d,segments),m,x,y,z);
      if(axis==='z')item.rotation.x=pi/2;
      if(axis==='x')item.rotation.z=pi/2;
      return item;
    }
    // Radius / axial distance cross-sections make the hood hollow and keep
    // the stepped barrel, bevels and concentric recesses visible from the front.
    function turn(points,m){
      const geo=new T.LatheGeometry(points.map(([z,r])=>new T.Vector2(r,z)),64);
      geo.rotateX(pi/2);
      return mesh(geo,m,0,0,0);
    }
    function band(a,z,r,m,bevel=.65){
      const d=Math.min((z-a)*.46,bevel);
      return turn([[a,r-d],[a+d,r],[z-d,r],[z,r-d]],m);
    }
    // Knurling on the two rubber rings and the top controls shares one
    // continuous faceted surface instead of hundreds of separate draw calls.
    function grooves(x,y,z,r,d,count,axis='z'){
      const geo=new T.CylinderGeometry(r,r,d,count*4,1,true),p=geo.attributes.position;
      const relief=Math.min(.68,r*.052);
      for(let i=0;i<p.count;i++){
        const s=i%(4*count+1)%4>1?1-relief/r:1;
        p.setXYZ(i,p.getX(i)*s,p.getY(i),p.getZ(i)*s);
      }
      geo.computeVertexNormals();
      const part=mesh(geo,rubber,x,y,z);
      if(axis==='z')part.rotation.x=pi/2;
      return part;
    }
    function swatch(a,b,draw){
      const c=document.createElement('canvas');
      c.width=a;c.height=b;const g=c.getContext('2d');draw(g);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
      return map;
    }
    const skin=rubber.clone();
    skin.bumpMap=swatch(128,128,g=>{
      const d=g.createImageData(128,128);let k=57;
      for(let i=0;i<d.data.length;i+=4){
        k=(1664525*k+1013904223)>>>0;
        d.data[i]=d.data[i+1]=d.data[i+2]=(k>>>24);d.data[i+3]=255;
      }
      g.putImageData(d,0,0);
    });
    skin.bumpMap.wrapS=skin.bumpMap.wrapT=T.RepeatWrapping;skin.bumpMap.repeat.set(2,2);
    skin.bumpScale=.75;
    function label(str,x,y,z,a,b,side=0,fg='#f0f1ee',bg='',font='bold 60px Arial'){
      const W=clamp(Math.round(100*a/b),96,640);
      const map=swatch(W,100,g=>{
        if(bg){g.fillStyle=bg;g.fillRect(0,0,W,100)}
        g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=font;
        g.fillText(str,W*.5,53,W*.95);
      });
      const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,alphaTest:.03});
      const item=mesh(new T.PlaneGeometry(a,b),m,x,y,z);
      item.rotation.y=side;
      return item;
    }
    const glass=mat(0x112231,82,0x536f8a);
    // Sculpt the body around the grip, finder housing and lens mount.
    box(centre,(bottom+shoulder)/2,-back/2-2,w,shoulder-bottom,back-5,skin,canon?9:6);
    box(centre,shoulder-7,-back/2-2,w-1,18,back-1,paint,canon?8:5);
    const gx=left+19;
    const hand=fixed?22:depth-back-5;
    box(gx,(shoulder+bottom)/2-2,(hand-back+3)/2,38,shoulder-bottom-3,hand+back-3,skin,13);
    box(gx,shoulder-6,hand-8,38,22,27,paint,10).rotation.x=.22;
    // Shutter-side card door and rear thumb rest.
    const coverY=vertical?-7:bottom+30;
    box(left-.2,coverY,-back*.49,1.8,42,28,black,.8);
    box(left-.9,coverY,-back*.49,1.3,40,26,skin,.6);
    for(let i=0;i<5;i++)box(left-1.6,coverY+9,-back*.49+(i-2)*2.1,1,8,.85,paint,.3);
    box(left+8,shoulder-8,-back-1,15,20,8,rubber,3);
    if(vertical){
      box(centre,bottom+17,-13,w-3,34,59,skin,10);
      box(centre,bottom+1,-16,w-7,4,54,paint,1.8);
      cylinder(right-7,bottom+16,1,6,9,black,'x');
    }
    if(nik&&!fixed)box(gx+3,shoulder-15,hand+5.3,25,3.5,1.6,red,1).rotation.z=.14;
    const crown=box(0,top-12,-back*.44,47,24,back+11,paint,6);
    const p=crown.geometry.attributes.position;
    for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(1-p.getY(i)*.019));
    crown.geometry.computeVertexNormals();
    const mark=om?'OM SYSTEM':family==='panasonic'?'LUMIX':nik?'Nikon':sony?'SONY':'Canon';
    const brandFont=nik?'italic 900 80px Arial':sony?'bold 74px Georgia':canon?'bold 83px Georgia':'bold 65px Arial';
    label(mark,0,top-8,back*.06+5.8,om?36:32,12,0,'#fafafa','',brandFont);
    const short=(b.model||'').replace(/^(Nikon|Canon|SONY|COOLPIX|PowerShot|DSC-|OM SYSTEM)\s*/i,'').replace('Mark II','II');
    label(sony&&!fixed?'α':short,right-14,shoulder-9,-1.2,22,10,0,'#ebebe9','',sony?'bold 80px Arial':'bold 65px Arial');
    // Side plate is readable at the initial angle even with a long telephoto.
    label(short,-24.7,top-13,-back*.42,34,10,-pi/2,'#dedfdc','','bold 72px Arial');
    const mount=fixed?R*.86:om?27:35.5;
    cylinder(0,0,-1,mount+2,8,black);
    cylinder(0,0,2,mount+1,2,sony&&!fixed?trim:alu);
    cylinder(0,0,3,mount,2,paint);
    cylinder(0,mount-4,4,1.5,1,red);
    cylinder(right-11,-14,-1,5,8,paint);
    for(const x of [left+1,right-1])box(x,shoulder-7,-back*.62,8,8,11,alu,3);
    const singleDial=b.id==='a7v'||(canon&&!fixed);
    const dialX=singleDial?[left+20]:[left+20,right-18];
    if(singleDial){
      box(right-18,shoulder+2.3,-back*.5,25,2,21,black,.7);
      box(right-18,shoulder+3.25,-back*.5,21,1,17,glass,.4);
      label('1/2000',right-18,shoulder+3.9,-back*.56,20,8).rotation.x=-pi/2;
    }
    for(const x of dialX){
      cylinder(x,shoulder+4,-back*.53,13,7,black,'y');
      grooves(x,shoulder+4,-back*.53,13.3,6,38,'y');
      cylinder(x,shoulder+7.5,-back*.53,11.8,1,paint,'y');
      label(x<0?'ISO  ±':'M  A  S',x,shoulder+8.15,-back*.53,19,7).rotation.x=-pi/2;
    }
    if(b.id==='a9iii')cylinder(gx+11,shoulder-3,hand+5,3.5,2.2,alu);
    cylinder(gx,shoulder+4,hand-7,9,3,black,'y');
    cylinder(gx,shoulder+6,hand-7,6.9,2.2,alu,'y');
    cylinder(gx+15,shoulder+4,-3,3,3,red,'y');
    // Rear display, rubber eyepiece, command dial, directional pad and keys.
    const sy=shoulder-39,sx=centre+9;
    box(sx,sy,-back,79,55,6,black,3);
    box(sx,sy+1,-back-3.1,73,47,1.3,glass,.5);
    label(mark,sx,sy-24.4,-back-3.25,18,4,pi,'#bcc3c9');
    box(0,top-14,-back-5,37,25,13,black,6);
    box(0,top-14,-back-11,28,18,3,paint,1.4);
    box(0,top-14,-back-12.5,22,14,2,glass,1);
    const dx=left+16;
    cylinder(dx,sy-5,-back,12,4,black);
    cylinder(dx,sy-5,-back-3,10,3,alu);
    cylinder(dx,sy-5,-back-5,8.8,2,paint);
    cylinder(dx,sy-5,-back-6,4.8,2,rubber);
    for(const [x,y] of [[dx,sy+15],[dx,sy-21],[dx-6,sy+26],[dx+6,sy+26],[right-8,sy+18],[right-8,sy+6],[right-8,sy-8]]){
      cylinder(x,y,-back,3.8,4,black);cylinder(x,y,-back-2,3,2,paint);
    }
    label('OK',dx,sy-5,-back-7.1,8,6,pi);
    label('MENU',right-8,sy+18,-back-3.1,7,4,pi);
    label('AF-ON',dx+6,sy+26,-back-3.1,7,4,pi);
    if(vertical)for(let i=0;i<5;i++)cylinder(centre+(i-2)*16,bottom+15,-back,4,4,black);
    // Keep hot-shoe rails visible even with the sight removed.
    box(0,top+1,-back*.45,23,3,21,black,.7);
    for(const sign of [-1,1])box(sign*9,top+3,-back*.45,3,2,20,silver,.6);
    if(dot){
      const az=-back*.43,ay=top+30;
      box(0,top+8,az,29,10,39,paint,3);
      box(0,top+14,az,39,8,49,black,3);
      for(const s of [-1,1]){
        box(17*s,ay,az+14,4,31,8,paint,1.8);
        cylinder(20*s,top+13,az-4,7,6,alu,'x');
      }
      box(0,ay+15,az+14,37,5,8,paint,2);
      const lens=new T.MeshPhongMaterial({color:0x70cedd,transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false});
      const laser=new T.MeshBasicMaterial({color:0xff3620});
      mesh(new T.PlaneGeometry(31,27),lens,0,ay,az+14);
      mesh(new T.TorusGeometry(6.8,.95,6,40),laser,0,ay,az+14);
      mesh(new T.SphereGeometry(2.25,12,8),laser,0,ay,az+14);
    }

    // The interchangeable barrels follow the published length and outer
    // diameter. Bridge-camera tubes are shown part-way through their travel.
    const fat=!fixed&&prime&&o.max>=300;
    const rear=Math.min(R,Math.max(Math.min(mount,R*.9),R*(fat?.6:.79)));
    const mid=R*(fat?.68:fixed?.995:.93),front=R*(fixed?.78:1);
    const range=[[0,rear*.95],[.04,rear],[.18,rear],[.23,mid],[.58,mid],[.67,front*.985],[.94,front*.985],[1,front*.98]];
    let fabric=shell;
    if(typeof Wardrobe!=='undefined'&&Wardrobe.wrap&&Wardrobe.supportsWrap(b,o)){
      const map=new T.CanvasTexture(Wardrobe.fabric());
      map.colorSpace=T.SRGBColorSpace;
      fabric=new T.MeshPhongMaterial({map,shininess:5,specular:0x141414});
    }
    turn(range.map(([p,r])=>[p*L,r]),fabric);
    const ring=(a,z,r,material)=>band(L*a,L*z,r,material);
    const focus=(a,z,r)=>{
      ring(a,z,r,black);
      grooves(0,0,L*(a+z)/2,r+.68,L*(z-a)*.92,clamp(Math.round(r*2.8),54,154));
      ring(a-.012,a,r-.15,black);ring(z,z+.012,r-.15,black);
    };
    const tiny=L<55;
    if(tiny){
      focus(.32,.72,mid+.4);ring(.83,.91,front,alu);
    }else if(fixed){
      focus(.1,.26,mid);
      focus(.31,.49,mid);
      ring(.53,.56,R,nik?alu:black);
      ring(.57,.64,mid,paint);
      ring(.64,.7,R*.94,black);
      for(const f of [.74,.83,.92])ring(f,f+.017,front+.5,black);
    }else{
      ring(.025,.06,rear+.5,black);
      ring(.072,.088,rear+.4,alu);
      ring(.178,.193,rear+.4,black);
      if(!prime)focus(.32,.54,mid+.4);
      else if(long)focus(.34,.49,mid+.6);
      if(!fat&&(!long||!prime))focus(prime?.52:.685,prime?.59:.815,prime?mid+.7:front);
      if(prime&&!long)focus(.67,.845,front);
      if(fat){
        ring(.51,.547,mid+1,black);
        ring(.683,.75,front,fabric);
        ring(.756,.794,front,black);
        ring(.806,.822,front,alu);
      }
      if(nik||om||(canon&&/ L\b/.test(name)))ring(.894,.91,front+.1,trim);
      ring(.92,.932,front,black);
      if(!long&&L>=80)ring(.106,.13,rear+.3,rubber);
    }
    // Label and focus controls on both sides remain legible while orbiting.
    const zoomText=fixed?(nik?'125× OPTICAL':'ZEISS 25×'):String(o.min||'')+(prime?'':'–'+o.max)+'mm';
    if(!tiny)for(const s of [-1,1]){
      const axis=s*pi/2;
      if(sony&&!fixed&&/ G(M)?\b/.test(name)){
        const z=.245*L,gm=/ GM\b/.test(name);
        const edge=(mid+1.2)*.8,y=(mid+1.2)*.6;
        const badge=label('G',s*edge,y,z,13,13,axis,'#fff',gm?'#df4e17':'#2a2e31','bold 86px Arial');
        badge.rotation.order='YXZ';badge.rotation.x=-.644;
      }else if(nik&&!fixed&&/ S\b/.test(name))
        label('S',s*(rear+.8),0,.134*L,11,11,axis,'#fafafa','#51545a','italic bold 82px Arial');
      const z=.25*L;
      if(L>=120){
        box(s*(mid+.65),-4,z,3,23,Math.min(22,L*.105),rubber,1);
        for(const y of [1,-8])box(s*(mid+2.5),y,z,2,4,Math.min(12,L*.06),alu,.8);
        cylinder(s*(front+1),0,L*.856,Math.min(R*.11,L*.029),3,black,'x');
      }
      if(L>=84){
        const a=Math.min(L*.2,49),y=mid*.65;
        const lab=label(zoomText,s*(mid*.765+.9),y,L*.439,a,Math.min(10,a*.28),axis,'#ecebe6','#1d1d1e');
        lab.rotation.order='YXZ';lab.rotation.x=-.71;
      }
    }
    if(!fixed&&long&&(o.weight>=1000||L>=200)){
      const z=.15*L;
      band(.11*L,.19*L,rear+2.8,shell);
      const tall=Math.max(R+7,rear+20);
      box(0,-(rear+tall)*.5,z,23,tall-rear+6,27,shell,4);
      box(0,-tall,z+13,31,9,Math.min(96,L*.34),shell,4);
      box(0,-tall-4,z+13,26,3,Math.min(88,L*.30),black,1);
      cylinder(rear+4,0,z,7,9,shell,'x');
    }
    band(L*.945,L,front,black);
    turn([[L,front-.5],[L,front*.88],[L-2,front*.86],[L-2,front*.79]],black);
    cylinder(0,0,L-4,front*.84,3,dark);
    // A curved front element with view-dependent reflections from studio
    // softboxes. The coating and pupil are kept separate from the lens hood.
    const fresnel=new T.ShaderMaterial({
      vertexShader:`
        varying vec2 st;
        varying vec3 N;
        void main(){
          st=position.xy;
          N=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        varying vec3 N;
        void main(){
          vec3 n=normalize(N);
          float r=length(st);
          vec3 c=mix(vec3(.001,.003,.009),vec3(.007,.035,.068),smoothstep(.18,.6,r));
          c+=vec3(.003,.08,.087)*exp(-30.*abs(r-.77));
          c+=vec3(.035,.012,.044)*pow(r,4.);
          c+=vec3(.018,.025,.04)*(.5+.5*cos(96.*r))*smoothstep(.65,.98,r);
          float u=n.x*.38+n.y*.22;
          float v=st.x*.36+st.y*.82-u;
          float t=st.x-.4*st.y+n.x*.25;
          c+=vec3(.05,.21,.17)*smoothstep(.11,.56,v)*(1.-smoothstep(.58,.85,v));
          c+=vec3(.1,.06,.16)*exp(-9.*abs(v+.51));
          c+=vec3(.48,.62,.7)*smoothstep(.36,.41,v)*(1.-smoothstep(.5,.55,v))*(1.-smoothstep(.36,.51,abs(t)));
          c+=vec3(.24,.48,.62)*exp(-32.*length(vec2(t+.4,v-.22)));
          c+=vec3(.058,.073,.096)*pow(1.-abs(n.z),3.);
          c*=1.-.88*smoothstep(.84,1.,r);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    });
    const lensGeo=new T.RingGeometry(0,1,56,8),lp=lensGeo.attributes.position;
    for(let i=0;i<lp.count;i++){
      const radiusSq=lp.getX(i)**2+lp.getY(i)**2;
      lp.setZ(i,.065*(1-radiusSq));
    }
    lensGeo.computeVertexNormals();
    const glassFront=mesh(lensGeo,fresnel,0,0,L-2.28);
    glassFront.scale.setScalar(front*.81);
    if(!tiny&&!fixed&&long){
      const rim=front*1.09,span=Math.min(front*(fat?.91:.64),L*.19);
      const edge=L+span;
      turn([[L-3,front*.992],[L+1,rim-.9],[edge-1,rim],[edge,rim-.5],[edge,rim-2]],fabric);
      turn([[edge,rim-1.95],[L+1,front*.964],[L,front*.93]],black);
      band(edge-3,edge+.1,rim+.15,rubber);
      if(white)band(L+3,L+4,rim-.52,alu);
    }
    return group;
  }
  function release(group){
    if(!group)return;
    const materials=new Set(),textures=new Set();
    group.traverse(node=>{
      node.geometry?.dispose();
      if(node.material)materials.add(node.material);
    });
    for(const material of materials){
      if(material.map)textures.add(material.map);
      if(material.bumpMap)textures.add(material.bumpMap);
      material.dispose();
    }
    for(const texture of textures)texture.dispose();
    group.removeFromParent();
  }
  function create(canvas){
    const T=THREE,scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,4200);
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
    const original=[canvas.style.touchAction,canvas.style.cursor];
    canvas.style.touchAction='none';canvas.style.cursor='grab';
    scene.add(new T.HemisphereLight(0xf3f6ff,0xb7aaa0,1.16));
    const light=(color,power,x,y,z)=>{
      const lamp=new T.DirectionalLight(color,power);
      lamp.position.set(x,y,z);scene.add(lamp);
    };
    light(0xffedd8,2.34,-3,5,2);
    light(0xc1dbff,2.9,4,2,-4);
    light(0xe1efff,.85,-2,-1,-3);
    const up=new T.Vector3(0,1,0),right=new T.Vector3(),vertical=new T.Vector3();
    let rig,points=[],yaw=-.93,pitch=.29,drag,raf=0,key='';
    // Project a sparse hull when the angle changes so the long hoods and
    // the eyepiece both remain in frame, including narrow phone layouts.
    function fit(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!rig||!w||!h)return;
      const dpr=Math.min(2,window.devicePixelRatio||1,1024/Math.max(w,h));
      const pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
      if(canvas.width!==pw||canvas.height!==ph)renderer.setSize(pw,ph,false);
      camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(2000);
      camera.lookAt(0,0,0);
      right.crossVectors(up,camera.position).normalize();
      vertical.crossVectors(camera.position,right).normalize();
      let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      for(const p of points){
        const x=p.dot(right),y=p.dot(vertical);
        x0=Math.min(x0,x);x1=Math.max(x1,x);
        y0=Math.min(y0,y);y1=Math.max(y1,y);
      }
      const s=Math.max((x1-x0)/w,(y1-y0)/h)*.552;
      camera.left=(x1+x0)*.5-w*s;camera.right=(x1+x0)*.5+w*s;
      camera.bottom=(y1+y0)*.5-h*s;camera.top=(y1+y0)*.5+h*s;
      camera.updateProjectionMatrix();renderer.render(scene,camera);
    }
    function refresh(){
      if(!raf)raf=requestAnimationFrame(()=>{raf=0;fit()});
    }
    function show(b,o,mode){
      const next=[b.id,b.model,o.name,o.length,o.diameter,mode].join('|');
      if(next===key){refresh();return}
      const first=!rig;
      release(rig);key=next;points=[];
      rig=build(T,b,o,mode==='dot');scene.add(rig);rig.updateMatrixWorld(true);
      if(first)yaw=o.max>=200?-.79:-.68;
      rig.traverse(node=>{
        if(!node.isMesh)return;
        const p=node.geometry.attributes.position;
        for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/95))){
          points.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(node.matrixWorld));
        }
      });
      refresh();
    }
    function down(e){
      if(e.button!==0||drag)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
      canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
      e.preventDefault();
    }
    function move(e){
      if(!drag||drag.id!==e.pointerId)return;
      yaw=drag.yaw-(e.clientX-drag.x)*pi/Math.max(130,canvas.clientWidth*.86);
      pitch=clamp(drag.pitch+(e.clientY-drag.y)*1.8/Math.max(100,canvas.clientHeight),-.52,.95);
      refresh();
    }
    function end(e){
      if(!drag||drag.id!==e.pointerId)return;
      drag=null;canvas.style.cursor='grab';
    }
    const handlers={pointerdown:down,pointermove:move,pointerup:end,pointercancel:end,lostpointercapture:end,webglcontextrestored:refresh};
    for(const [type,fn] of Object.entries(handlers))canvas.addEventListener(type,fn);
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(refresh):null;
    if(observer)observer.observe(canvas);else window.addEventListener('resize',refresh);
    return {canvas,show,dispose(){
      for(const [type,fn] of Object.entries(handlers))canvas.removeEventListener(type,fn);
      if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
      if(observer)observer.disconnect();else window.removeEventListener('resize',refresh);
      if(raf)cancelAnimationFrame(raf);
      release(rig);rig=null;points=[];scene.clear();
      // A menu can reopen using the same canvas. Restore pixel unpack flags
      // before Three initializes its empty 3D textures on that context.
      const gl=renderer.getContext();
      if(!gl.isContextLost()){
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        renderer.clear();
      }
      renderer.dispose();
      [canvas.style.touchAction,canvas.style.cursor]=original;
    }};
  }
  function dispose(){view?.dispose();view=null}
  function show(canvas,body,optic,mode='evf'){
    if(!canvas||!body||!optic||typeof THREE==='undefined')return;
    if(view?.canvas!==canvas){dispose();view=create(canvas)}
    view.show(body,optic,mode);
  }
  return {show,dispose};
})();
