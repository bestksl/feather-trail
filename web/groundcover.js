// Bake clusters of leaves and twigs once on the map's independent seed.
// No individual leaf meshes, texture transfers or per-frame generation.
function groundLitter(season,texture,blossom=false){
  const {floor,min,PI}=Math;
  const tile=document.createElement('canvas'),n=512;
  tile.width=tile.height=n;
  const c=tile.getContext('2d');
  let state=167;
  const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const colors=[['#947040','#795334','#bca866','#737338','#ceaf70'],
    ['#91623a','#b38549','#785839','#bca25d','#8c8239'],
    ['#c97028','#a45125','#eeb848','#c59647','#994927'],
    ['#a17c56','#a79076','#997353','#855939','#a57248']][season];
  for(let i=0;i<180;i++){
    const x=rand()*n,y=rand()*n,count=i<82?1:3+floor(rand()*6);
    for(let j=0;j<count;j++){
      const l=5+rand()*13,w=l*(.17+.26*rand());
      const u=(x+rand()*58)%n,v=(y+rand()*58)%n;
      if(min(u,v,n-u,n-v)<l*.63)continue;
      c.save();c.translate(u,v);c.rotate(rand()*2*PI);
      if(blossom&&i%4){
        // Paired lobes at the tip and a translucent folded base.
        const d=l*.32;
        c.beginPath();c.moveTo(-d,0);
        c.bezierCurveTo(-d*.18,-d*.75,d*1.32,-d*.8,d*.72,0);
        c.bezierCurveTo(d*1.3,d*.78,-d*.11,d*.73,-d,0);
        c.fillStyle=i%3?'#ffccd6':'#fff1e9';c.fill();
        c.strokeStyle='rgba(152,73,65,.48)';c.lineWidth=.8;c.stroke();
        c.restore();continue;
      }
      c.strokeStyle='rgba(39,26,12,.69)';c.lineWidth=.9;
      c.beginPath();c.moveTo(-.61*l,0);c.lineTo(0,.65);c.lineTo(l*.45,-.55);c.stroke();
      if(i%9){
        c.beginPath();c.moveTo(-l*.4,0);
        c.bezierCurveTo(-l*.17,w,l*.13,w*.55,l*.51,-.55);
        c.quadraticCurveTo(0,-w,-l*.4,0);
        c.fillStyle=colors[floor(rand()*colors.length)];c.fill();c.stroke();
        c.strokeStyle='rgba(255,229,161,.51)';c.lineWidth=.65;
        c.beginPath();c.moveTo(-l*.4,.2);c.lineTo(l*.35,-.5);c.stroke();
      }
      c.restore();
    }
  }
  return texture(tile);
}

// Two crossed sprays per clump. An atlas of hand-shaped blades, seed heads
// and tiny flowers is generated once, then all nearby grass uses one draw.
function meadowAtlas(season,texture){
  const c=document.createElement('canvas');
  c.width=1024;c.height=256;
  const g=c.getContext('2d'),fall=season===2;
  let seed=672193;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let k=0;k<8;k++){
    g.save();g.translate((k%4)*256,(k>>2)*128);
    g.beginPath();g.rect(8,6,240,116);g.clip();
    const colors=fall?['#91753d','#c59a4b','#e3bc67','#fae3a5']:
      ['#71984d','#93bb51','#bfdb75','#fffabf'];
    const tilt=28*random()-7;
    for(let j=0;j<88;j++){
      const x=10+random()*236,y=119-random()*8;
      const h=(26+random()*66)*Math.sin(Math.PI*x/256)**.44;
      const w=1.15+random()*3.6,d=tilt+(random()-.49)*37;
      const ink=g.createLinearGradient(x,y,x+d,y-h);
      ink.addColorStop(0,colors[0]);ink.addColorStop(.71,colors[j%3===0?1:2]);
      ink.addColorStop(1,colors[j%4?2:3]);g.fillStyle=ink;
      g.beginPath();g.moveTo(x-w,y);g.quadraticCurveTo(x+d*.26-w,y-h*.61,x+d,y-h);
      g.quadraticCurveTo(x+d*.34+w,y-h*.56,x+w,y);g.fill();
    }
    // Keep most tufts plain. The last three tiles appear in small colonies.
    for(let j=0;j<(k<5?0:k===7?9:6);j++){
      const x=29+random()*184,y=16+random()*44,bend=tilt*.64;
      g.strokeStyle=fall?'#bc954a':'#8aab45';g.lineWidth=1.7;
      g.beginPath();g.moveTo(x-bend,112);g.quadraticCurveTo(x-bend,y+25,x,y);g.stroke();
      g.save();g.translate(x,y);g.rotate(random()-.55);
      if(fall||k===5){
        g.fillStyle=fall?'#ffedc5':'#faf3aa';
        g.beginPath();g.ellipse(0,1,2.15,7.8,.33,0,Math.PI*2);g.fill();
      }else{
        g.fillStyle=k===6?'#fffbea':season===0?'#ffb7d1':'#c0caff';
        const size=3.2+random()*3.4;
        for(let i=0;i<5;i++){
          g.rotate(Math.PI*.4);g.beginPath();g.ellipse(0,size*.69,size*.48,size*.72,0,0,Math.PI*2);g.fill();
        }
        g.fillStyle='#ffcb4d';g.beginPath();g.arc(0,0,size*.43,0,Math.PI*2);g.fill();
      }
      g.restore();
    }
    g.restore();
  }
  const map=texture(c);map.anisotropy=1;
  return map;
}

// Fixed-size circular grid, anchored to the world. Moving by a cell only
// fills the newly exposed row/column. No rebuild for camera turns or zooms.
function mountainMeadow({T,scene,S,season,texture,terrainAt,canopy,time,exclude}){
  const {abs,floor,min,max}=Math,low=typeof SceneQuality!=='undefined'&&SceneQuality.level==='low';
  const radius=low?12:19,n=radius*2+1,spacing=.76,reach=(radius-1)*spacing;
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -1,0,0, 1,0,0, 1,1,0, -1,1,0, 0,0,-1, 0,0,1, 0,1,1, 0,1,-1
  ],3));
  geo.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);geo.instanceCount=n*n;
  function buffer(name){
    const attr=new T.InstancedBufferAttribute(new Float32Array(4*n*n),4);
    attr.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,attr);return attr;
  }
  const anchor=buffer('anchor'),shape=buffer('shape'),grade=buffer('grade');
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{blades:{value:meadowAtlas(season,texture)},shade:{value:canopy},
      seconds:time,reach:{value:reach}},
    vertexShader:`
      uniform float seconds,reach;
      uniform sampler2D shade;
      attribute vec4 anchor,shape,grade;
      varying vec2 tile;
      varying vec3 pigment;
      void main(){
        vec2 delta=cameraPosition.xz-anchor.xz;
        float d2=dot(delta,delta);
        if(anchor.w<0.||d2>reach*reach){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 u=position.xz;
        vec2 side=mat2(shape.x,shape.y,-shape.y,shape.x)*u;
        float tip=position.y;
        float fade=1.-smoothstep(.105,.97,d2/(reach*reach));
        float wind=sin(grade.w-1.53*seconds)*.18+sin(grade.w*2.6-2.76*seconds)*.066;
        vec3 p=anchor.xyz;
        p.xz+=side+vec2(1.,-.38)*wind*tip*shape.z*fade;
        p.y+=dot(grade.xy,u)+shape.z*(tip-.18)*fade-.032;
        float index=position.z==0.?anchor.w:shape.w;
        tile=vec2(.25*mod(index,4.)+.125+.124*(u.x+u.y),
                   .516-.5*floor(index*.25)+tip*.474);
        vec2 uv=(anchor.xz*vec2(1.,-1.)+vec2(2480.,2000.))/4000.;
        float sky=texture2D(shade,uv).r;
        pigment=mix(vec3(.34,.57,.72),vec3(1.22,1.12,1.),sky);
        pigment*=mix(.76,1.28,tip)*mix(.72,grade.z,fade);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D blades;
      varying vec2 tile;
      varying vec3 pigment;
      void main(){
        vec4 t=texture2D(blades,tile);
        if(t.a<.44)discard;
        // Restore edge light lost when transparent texels enter a mip.
        t.rgb*=1.+.83*(1.-t.a);
        gl_FragColor=vec4(t.rgb*pigment,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.name='林缘 · 风草';mesh.frustumCulled=false;mesh.renderOrder=2;scene.add(mesh);
  let count=0;
  anchor.array.fill(-1);
  const water=S.lakes.map(l=>({l,r:Math.max(...l.radial)+2}));
  function fill(a,b){
    const key=((a%n+n)%n)+n*((b%n+n)%n);
    if(anchor.getW(key)>=0)count--;
    anchor.setW(key,-1);
    let seed=Math.imul(a,73856093)^Math.imul(b,19349663);
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const x=(a+rand()*.74)*spacing,z=(b+rand()*.74)*spacing;
    const gap=S.trail(x,z,true);
    if(gap<.4||exclude(x,z)||S.deckHeight(x,z)!=null)return;
    for(const {l,r} of water)if(abs(x-l.x)<r&&abs(z-l.z)<r&&
      Math.hypot(x-l.x,z-l.z)<l.edge(Math.atan2(z-l.z,x-l.x))+.8)return;
    const y=terrainAt(x,z);
    const w=min(.55+rand()*.32,gap-.15),a0=rand()*1.571;
    const dx=w*Math.cos(a0),dz=w*Math.sin(a0);
    const slopeU=terrainAt(x+dx,z+dz)-y,slopeV=terrainAt(x-dz,z+dx)-y;
    if(max(abs(slopeU),abs(slopeV))>w*.43)return;
    const wave=Math.sin(.62*x+.35*z)+Math.sin(.93*z-.16*x)+Math.sin(.24*x-.42*z);
    const k=wave>1.07&&rand()<.78?(wave>1.82?7:6):floor(rand()*6);
    const h=(.255+.20*rand()+.046*wave)*(gap<1?.7:1);
    count++;
    anchor.setXYZW(key,x,y,z,k);
    shape.setXYZW(key,dx,dz,h,floor(rand()*5));
    grade.setXYZW(key,slopeU,slopeV,.71+.37*rand(),x*.78+z*.48+rand()*.45);
  }
  let prevX=Infinity,prevZ=Infinity;
  return function update(x,z,altitude){
    mesh.visible=altitude<7&&altitude>-.2;
    if(!mesh.visible)return;
    const a=floor(x/spacing),b=floor(z/spacing);
    if(a===prevX&&b===prevZ){mesh.visible=count>0;return}
    for(let j=b-radius;j<=b+radius;j++){
      const row=abs(j-prevZ)>radius;
      for(let i=a-radius;i<=a+radius;i++)if(row||abs(i-prevX)>radius)fill(i,j);
    }
    anchor.needsUpdate=shape.needsUpdate=grade.needsUpdate=true;
    mesh.visible=count>0;prevX=a;prevZ=b;
  };
}
