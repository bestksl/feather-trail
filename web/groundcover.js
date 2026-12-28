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
    const tilt=34*random()-17;
    for(let j=0;j<88;j++){
      const x=10+random()*236,y=119-random()*8;
      const h=(26+random()*66)*Math.sin(Math.PI*x/256)**.44;
      const w=(.95+random()*3.2)*(k<2?.71:1),d=tilt+(random()-.5)*(k<2?21:32);
      const ink=g.createLinearGradient(x,y,x+d,y-h);
      ink.addColorStop(0,colors[0]);ink.addColorStop(.71,colors[j%3===0?1:2]);
      ink.addColorStop(1,colors[j%4?2:3]);g.fillStyle=ink;
      g.beginPath();g.moveTo(x-w,y);g.quadraticCurveTo(x+d*.26-w,y-h*.61,x+d,y-h);
      g.quadraticCurveTo(x+d*.34+w,y-h*.56,x+w,y);g.fill();
    }
    // Keep most tufts plain. The last three tiles appear in small colonies.
    for(let j=0;j<(k<5?0:k===7?9:6);j++){
      const x=29+random()*184,y=17+random()*36,bend=tilt*.64;
      g.strokeStyle=fall?'#bc954a':'#8aab45';g.lineWidth=1.7;
      g.beginPath();g.moveTo(x-bend,112);g.quadraticCurveTo(x-bend,y+25,x,y);g.stroke();
      g.save();g.translate(x,y);g.rotate(random()-.55);
      if(fall||k===5){
        // Alternate grains along the curving stem.
        for(let i=0;i<7;i++){
          const side=i%2?-1:1;
          g.fillStyle=i>3?'#fff9cc':fall?'#e6b766':'#dadd80';
          g.beginPath();g.ellipse(.64*i+side*1.5,10-i*2.6,1.35,3.9,.18+side*.51,0,Math.PI*2);g.fill();
        }
      }else{
        g.fillStyle=k===6?'#fffbea':season===0?'#ffb7d1':'#c0caff';
        const size=2.9+random()*3.2;
        g.scale(1,.53+.41*random());
        for(let i=0;i<5;i++){
          g.rotate(Math.PI*.4);g.beginPath();g.ellipse(0,size*.73,size*.46,size*.83,0,0,Math.PI*2);g.fill();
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

// Wide patches of sun travel more slowly than the wind that ripples the
// grass. Use world coordinates so the light passes over a path and the
// plants beside it together. All moving terms share the scene clock.
const gladeWindGLSL=`
  vec2 gladeWind(vec2 p,float t){
    float across=dot(p,vec2(.096,-.038));
    float light=sin(across-.225*t)+.57*sin(p.y*.132+p.x*.038+.13*t);
    float gust=sin(2.67*across+.33*light-.94*t);
    return vec2(smoothstep(-1.08,.89,light),gust);
  }
`;
// Both bands occupy a single fixed instance buffer. Each is a toroidal
// grid: only refill its leading rows/columns as the player moves. One
// wide spray replaces several fine tufts beyond the first few metres.
function mountainMeadow({T,scene,S,season,night,texture,terrainAt,canopy,cloudField,time,exclude,seats,hardscape}){
  const {abs,floor,min,max}=Math,low=typeof SceneQuality!=='undefined'&&SceneQuality.level==='low';
  function band(radius,spacing,start){
    const n=radius*2+1;
    return {radius,n,spacing,start,end:start+n*n,reach:(radius-.75)*spacing,x:Infinity,z:Infinity};
  }
  const near=band(low?8:13,.76,0),far=band(low?8:12,2.14,near.end);
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -1,0,0, 1,0,0, 1,1,0, -1,1,0, 0,0,-1, 0,0,1, 0,1,1, 0,1,-1
  ],3));
  geo.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);geo.instanceCount=far.end;
  function buffer(name){
    const attr=new T.InstancedBufferAttribute(new Float32Array(4*far.end),4);
    attr.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,attr);return attr;
  }
  const anchor=buffer('anchor'),shape=buffer('shape'),grade=buffer('grade');
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{blades:{value:meadowAtlas(season,texture)},shade:{value:canopy},
      sunPatches:cloudField,seconds:time,range2:{value:new T.Vector2(near.reach**2,far.reach**2)}},
    vertexShader:`
      uniform float seconds;
      uniform vec2 range2;
      uniform sampler2D shade,sunPatches;
      ${gladeWindGLSL}
      attribute vec4 anchor,shape,grade;
      varying vec2 tile;
      varying vec3 pigment;
      void main(){
        vec2 delta=cameraPosition.xz-anchor.xz;
        float d2=dot(delta,delta);
        // The high bit of the tile number selects the wider band on
        // both WebGL 1 (ANGLE instancing) and WebGL 2.
        bool outer=anchor.w>=8.;
        float r2=outer?range2.y:range2.x;
        float handoff=smoothstep(.18,.97,d2/range2.x);
        float fade=outer?smoothstep(.04,.68,d2/range2.x)*(1.-smoothstep(.29,.98,d2/r2)):1.-handoff;
        if(anchor.w<0.||fade<.015){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 u=position.xz;
        vec2 side=mat2(shape.x,shape.y,-shape.y,shape.x)*u;
        float tip=position.y;
        vec2 breeze=gladeWind(anchor.xz,seconds);
        float ripple=sin(grade.w-2.14*seconds);
        float wind=.09+.15*breeze.y+.105*ripple;
        vec3 p=anchor.xyz;
        p.xz+=side+vec2(wind,-.38*wind+.046*ripple)*tip*shape.z*fade;
        p.y+=dot(grade.xy,u)+shape.z*(tip-.16-.12*wind)*fade-.029;
        float index=position.z==0.?mod(anchor.w,8.):shape.w;
        tile=vec2(.25*mod(index,4.)+.125+.124*(u.x+u.y),
                   .516-.5*floor(index*.25)+tip*.474);
        vec2 uv=(anchor.xz*vec2(1.,-1.)+vec2(2480.,2000.))/4000.;
        vec2 patchUV=anchor.xz*mat2(.068,.087,-.132,.049);
        float gap=texture2D(sunPatches,patchUV).r;
        float sky=texture2D(shade,uv).r;
        ${night?`
        float lit=smoothstep(.4,.73,gap+.18*(sky-.63));
        pigment=mix(vec3(.026,.078,.186),vec3(.116,.447,.429),lit);
        pigment*=mix(.39,1.17,tip)*mix(.72,grade.z,fade);
        `:`
        float sun=smoothstep(.18,.96,sky+.56*(gap-.46));
        pigment=mix(vec3(.19,.43,.81),vec3(1.28,1.14,.69),sun);
        pigment*=mix(.59,1.45,tip)*mix(.72,grade.z,fade);
        `}
        pigment*=.78+.29*breeze.x+.086*breeze.y+.067*ripple;
        // Tips flash together as a band of bent grass catches the light.
        float glint=tip*tip*smoothstep(.44,.96,breeze.y+.12*ripple);
        pigment+=vec3(${night?'.082,.27,.265':'.59,.463,.214'})*glint;
        ${night?'':'if(outer)pigment=mix(pigment,vec3(.38,.53,.44),.24);'}
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D blades;
      varying vec2 tile;
      varying vec3 pigment;
      void main(){
        vec4 t=texture2D(blades,tile,-.54);
        if(t.a<.44)discard;
        // Restore edge light lost when transparent texels enter a mip.
        t.rgb*=1.+.83*(1.-t.a);
        ${night?'t.rgb=mix(t.rgb,vec3(.61,1.,1.42)*dot(t.rgb,vec3(.26,.62,.12)),.61);':''}
        gl_FragColor=vec4(t.rgb*pigment,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geo,material);
  mesh.name='林缘 · 风草';mesh.frustumCulled=false;mesh.renderOrder=2;scene.add(mesh);
  let count=0;
  anchor.array.fill(-1);
  const water=S.lakes.map(l=>({l,r:Math.max(...l.radial)+3}));
  // Store both feeding patches on the ground, including the alternate
  // hopping lanes. The short grass stays put when a bird leaves or AF moves.
  const feeding=new Map();
  const keyAt=(i,j)=>i*1024+j;
  for(const seat of seats)if(seat.feeding){
    for(const field of seat.fields??[seat.spots??[seat.home]]){
      const [x,,z]=field[0];
      for(let i=floor((x-7)/16);i<=floor((x+7)/16);i++)
        for(let j=floor((z-7)/16);j<=floor((z+7)/16);j++){
          const k=keyAt(i,j);
          if(!feeding.has(k))feeding.set(k,[]);
          feeding.get(k).push(field[0]);
        }
    }
  }
  function grazedHeight(x,z,w,height){
    const sites=feeding.get(keyAt(floor(x/16),floor(z/16)));
    if(!sites)return height;
    let d2=49;
    for(const [u,,v] of sites)d2=min(d2,(x-u-.26)**2+(z-v)**2);
    const t=max(0,min(1,(Math.sqrt(d2)-w-1.65)/2.6));
    return min(height,.115)+max(0,height-.115)*t*t*(3-2*t);
  }
  function fill(grid,a,b){
    const {n,spacing,start}=grid,outer=grid===far;
    const key=start+((a%n+n)%n)+n*((b%n+n)%n);
    if(anchor.getW(key)>=0)count--;
    anchor.setW(key,-1);
    let seed=Math.imul(a,73856093)^Math.imul(b,19349663);
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const x=(a+rand()*.74)*spacing,z=(b+rand()*.74)*spacing;
    let gap=S.trail(x,z,true);
    for(const pad of hardscape)if(abs(x-pad.x)<pad.r+3&&abs(z-pad.z)<pad.r+3)
      gap=min(gap,Math.hypot(x-pad.x,z-pad.z)-pad.r);
    if(gap<(outer?.94:.4)||exclude(x,z)||S.deckHeight(x,z)!=null)return;
    for(const {l,r} of water)if(abs(x-l.x)<r&&abs(z-l.z)<r){
      gap=min(gap,Math.hypot(x-l.x,z-l.z)-l.edge(Math.atan2(z-l.z,x-l.x)));
      if(gap<(outer?.94:.8))return;
    }
    const y=terrainAt(x,z);
    const w=min(outer?1.40+rand()*.49:.55+rand()*.32,gap-.16),a0=rand()*1.571;
    const dx=w*Math.cos(a0),dz=w*Math.sin(a0);
    const slopeU=terrainAt(x+dx,z+dz)-y,slopeV=terrainAt(x-dz,z+dx)-y;
    if(max(abs(slopeU),abs(slopeV))>w*(outer?.31:.43))return;
    // Don't span the drop at the downhill edge of a cut or bank.
    if(outer&&(y-slopeU-terrainAt(x-dx,z-dz)>.09||y-slopeV-terrainAt(x+dz,z-dx)>.09))return;
    const wave=Math.sin(.62*x+.35*z)+Math.sin(.93*z-.16*x)+Math.sin(.24*x-.42*z);
    const k=outer?floor(rand()*2):wave>.92&&rand()<.84?(wave>1.68?7:6):floor(rand()*6);
    const h=(outer?.376+.178*rand()+.054*wave:.26+.205*rand()+.045*wave)*(gap<1.1?.65:1);
    count++;
    anchor.setXYZW(key,x,y,z,outer?k+8:k);
    shape.setXYZW(key,dx,dz,grazedHeight(x,z,w,h),floor(rand()*(outer?2:5)));
    grade.setXYZW(key,slopeU,slopeV,.72+.30*rand(),x*.92-z*.36+rand()*.64);
  }
  function refresh(grid,x,z){
    const {spacing,radius,x:prevX,z:prevZ}=grid;
    const a=floor(x/spacing),b=floor(z/spacing);
    if(a===prevX&&b===prevZ)return false;
    for(let j=b-radius;j<=b+radius;j++){
      const row=abs(j-prevZ)>radius;
      for(let i=a-radius;i<=a+radius;i++)if(row||abs(i-prevX)>radius)fill(grid,i,j);
    }
    grid.x=a;grid.z=b;
    return true;
  }
  const lights=season===1&&(night||!low)?meadowLights(T,scene,anchor,far.end,time,far.reach,night):null;
  return function update(x,z,altitude,lightLevel=1){
    if(lights)lights.visible=false;
    if(altitude>=7||altitude<=-.2){mesh.visible=false;return}
    const nearChanged=refresh(near,x,z),farChanged=refresh(far,x,z);
    if(nearChanged||farChanged)anchor.needsUpdate=shape.needsUpdate=grade.needsUpdate=true;
    mesh.visible=count>0;
    if(lights&&mesh.visible&&lightLevel>0){
      lights.material.uniforms.level.value=lightLevel;
      lights.visible=true;
    }
  };
}

// Share the distant grass roots and their terrain/road/water exclusions.
// A stable subset of each glade pulses independently in one depth-tested
// batch. A root is already invisible by the time the grid recycles it.
function meadowLights(T,scene,anchor,count,time,reach,night){
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  geo.setAttribute('anchor',anchor);geo.instanceCount=count;
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{seconds:time,reach:{value:reach},level:{value:1}},
    vertexShader:`
      attribute vec4 anchor;
      uniform float seconds,reach,level;
      varying vec2 uvGlow;
      varying float intensity,hue;
      void main(){
        float seed=fract(dot(anchor.xz,vec2(.317,.731)));
        vec2 delta=cameraPosition.xz-anchor.xz;
        float dist=length(delta);
        if(anchor.w<8.||seed>${night?'.37':'.59'}||dist>reach||dist<1.6){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        float phase=fract(dot(anchor.xz,vec2(.43,-.29)));
        hue=phase;
        float t=seconds*(.59+.38*phase)+57.*seed;
        ${night?`
        vec3 p=anchor.xyz+vec3(.74*sin(t),.47+phase*1.43+.31*sin(1.73*t),.53*cos(t*1.29));
        `: `
        // Sunlit pollen drifts in the same direction as the moving grass.
        vec3 p=anchor.xyz+vec3(1.62*sin(t*.64),.57+phase*2.55+.38*sin(1.3*t),-.65*sin(t*.64));
        `}
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float flash=.5+.5*sin(${night?'2.65*t+2.4*sin(t*.43)':'1.45*t'});
        intensity=level*(.07+.93*flash*flash)*smoothstep(1.6,3.6,dist)*(1.-smoothstep(.63*reach,reach,dist));
        uvGlow=position.xy;
        eye.xy+=position.xy*(${night?'.128+.007*dist':'.05+.003*dist'})*(.72+.49*flash);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 uvGlow;
      varying float intensity,hue;
      void main(){
        float r=dot(uvGlow,uvGlow);
        ${night?`
        vec3 glow=mix(vec3(.22,.92,.49),vec3(1.,.793,.124),hue)*exp(-5.4*r)*.55;
        glow+=vec3(1.,.97,.56)*(1.-smoothstep(.001,.025,r));
        `: `
        vec3 glow=vec3(1.,.889,.539)*(.32*exp(-4.6*r)+.85*(1.-smoothstep(.005,.095,r)));
        `}
        gl_FragColor=vec4(glow,intensity);
      }`
  });
  const lights=new T.Mesh(geo,material);
  lights.name=night?'夏夜 · 林缘流萤':'林间 · 浮光';lights.frustumCulled=false;scene.add(lights);
  return lights;
}

// A small batch of petals or leaves released from the actual peach boughs.
// Each has a repeatable fall, with a pause between gusts. Never project
// flecks over the viewfinder, a near face or a shot in progress.
function orchardDrift(T,scene,starts,centre,season,time){
  const autumn=season===2,geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  geo.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(starts),4));
  geo.instanceCount=starts.length/4;
  const phases=Float32Array.from({length:geo.instanceCount},(_,i)=>i+1);
  geo.setAttribute('seed',new T.InstancedBufferAttribute(phases,1));
  geo.boundingSphere=new T.Sphere(new T.Vector3(centre.x,starts[1],centre.z),34);
  const strength={value:1};
  const material=new T.ShaderMaterial({
    uniforms:{seconds:time,strength},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float seconds,strength;
      attribute vec4 origin;
      attribute float seed;
      varying vec2 local;
      varying vec4 tint;
      ${gladeWindGLSL}
      void main(){
        float phase=fract(seed*.618034);
        float drift=seconds*(.084+.042*fract(seed*.4142))+phase;
        float age=fract(drift)*1.54;
        if(age>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float spin=seconds*(1.5+phase*2.1)+seed*2.1;
        vec2 gust=gladeWind(origin.xz,seconds);
        vec3 p=origin.xyz;
        p.y-=origin.w*age;
        p.xz+=vec2(1.,-.38)*(1.8+.37*gust.y)*age;
        p.xz+=vec2(sin(spin*.74),cos(spin*.51))*.29;
        vec4 eye=viewMatrix*vec4(p,1.);
        float light=.78+.22*gust.x+.18*sin(spin);
        float opacity=strength*smoothstep(1.,3.,-eye.z)*(1.-smoothstep(19.,31.,-eye.z));
        opacity*=smoothstep(.0,.15,age)*(1.-smoothstep(.78,1.,age));
        vec3 tone=${autumn?'mix(vec3(.83,.19,.024),vec3(1.,.72,.142),phase)':'mix(vec3(1.,.46,.54),vec3(1.,.91,.86),phase)'};
        tint=vec4(tone*light,opacity);
        local=position.xy;
        float s=sin(spin*.6),c=cos(spin*.6);
        vec2 turn=local*vec2(.30+.48*abs(cos(spin)),1.);
        eye.xy+=mat2(c,s,-s,c)*turn*(.024+.016*phase)*${autumn?'1.45':'1.'};
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 local;
      varying vec4 tint;
      void main(){
        vec2 uv=local;
        uv.x*=1.-.24*uv.y;
        float edge=dot(uv,uv);
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.48,1.,edge)));
        #include <colorspace_fragment>
      }`
  });
  const drift=new T.Mesh(geo,material);
  drift.name=autumn?'桃林 · 秋叶':'桃林 · 落英';
  scene.add(drift);
  return (x,z,zoom,still)=>{
    const d2=(x-centre.x)**2+(z-centre.z)**2;
    strength.value=Math.min(1,Math.max(0,2.15-zoom));
    drift.visible=!still&&d2<57*57&&strength.value>0;
  };
}

// A fixed grid of clearings shared by sun shafts and banks of mist. One
// transparent draw. Billboard axes follow the light or the horizontal, so
// trees and birds can pass between the observer and individual layers.
function woodlandLight({T,scene,S,night,winter,uniforms}){
  const low=typeof SceneQuality!=='undefined'&&SceneQuality.level==='low';
  const radius=low?3:4,spacing=low?21:16,n=radius*2+1;
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([
    -1,0,0, 1,0,0, 1,1,0,-1,1,0,
    -1,0,1, 1,0,1, 1,1,1,-1,1,1
  ],3));
  geo.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  geo.instanceCount=n*n;
  const root=new T.InstancedBufferAttribute(new Float32Array(4*n*n),4);
  root.setUsage(T.DynamicDrawUsage);geo.setAttribute('root',root);
  const level={value:0};
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthTest:true,depthWrite:false,
    uniforms:{level,clock:uniforms.time,pattern:uniforms.cloudField},
    vertexShader:`
      attribute vec4 root;
      uniform float clock,level;
      varying vec4 patchData;
      varying vec2 tex;
      ${gladeWindGLSL}
      void main(){
        float seed=abs(root.w);
        vec3 eye=cameraPosition-root.xyz;
        float range=length(eye);
        float light=level*(1.-smoothstep(36.,60.,range));
        vec3 sun=normalize(vec3(${night?'.44,.31':winter?'.45,.37':'.45,.45'},-1.));
        vec3 p=root.xyz;
        vec2 uv=position.xy;
        if(position.z<.5){
          // Fade the entire shaft before its nearest point reaches the eye.
          float span=23.+10.*seed;
          vec3 nearRay=eye-sun*clamp(dot(eye,sun),0.,span);
          vec3 side=cross(sun,eye);
          float len=length(side);
          float across=len/max(1.,range);
          light*=smoothstep(6.,15.,length(nearRay))*smoothstep(.08,.33,across);
          if(root.w<0.||seed<.27)light=0.;
          vec2 wind=gladeWind(p.xz,clock);
          light*=(.36+.54*wind.x)*(.91+.09*wind.y);
          float width=(2.7+seed*2.75)*(1.-uv.y*.46);
          p.y-=.65;
          p+=sun*(span*uv.y)+side*(width*uv.x/max(.01,len));
          tex=vec2(uv.x*.48+seed*4.+.017*wind.y,seed+.043*uv.y);
        }else{
          // Cool air stays at water level and never tilts with the lens.
          vec3 side=vec3(eye.z,0.,-eye.x);
          float away=length(side);
          light*=smoothstep(8.,19.,away)*(1.-smoothstep(4.,16.,abs(eye.y)));
          light*=root.w<0.?1.:.74;
          p+=side*((13.+5.*seed)*uv.x/max(.01,away));
          p.y+=(uv.y-.31)*(2.2+seed*2.65);
          tex=vec2(.84*uv.x+2.*seed-.019*clock,uv.y*.42+3.*seed+.003*clock);
        }
        patchData=vec4(uv,position.z,light);
        gl_Position=light<.002?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D pattern;
      varying vec4 patchData;
      varying vec2 tex;
      void main(){
        vec2 uv=patchData.xy;
        float pigment=texture2D(pattern,tex).r;
        float edge=1.-smoothstep(.31,1.,abs(uv.x));
        float alpha=patchData.w*edge;
        vec3 tint;
        if(patchData.z<.5){
          float reaches=smoothstep(.0,.35,uv.y)*(1.-smoothstep(.46,1.,uv.y));
          float slit=smoothstep(.43,.67,pigment);
          float shaft=1.-smoothstep(.004,.076,abs(uv.x-.17));
          alpha*=reaches*(.063+.55*slit+.12*shaft);
          tint=vec3(${night?'.118,.205,.301':'.412,.31,.159'});
        }else{
          float y=abs(uv.y-.44+(pigment-.49)*.39);
          alpha*=smoothstep(.29,.69,pigment)*(1.-smoothstep(.016,.39,y));
          tint=vec3(${night?'.062,.121,.19':'.129,.152,.142'});
        }
        gl_FragColor=vec4(tint,alpha);
      }`
  });
  const veil=new T.Mesh(geo,mat);
  veil.name='林间 · 光束与流雾';veil.frustumCulled=false;scene.add(veil);
  let oldA=Infinity,oldB=Infinity;
  return (x,z,altitude,intensity)=>{
    level.value=intensity*Math.max(0,Math.min(1,(10-altitude)/6));
    veil.visible=level.value>0;
    if(!veil.visible)return;
    const a=Math.floor(x/spacing),b=Math.floor(z/spacing);
    if(a===oldA&&b===oldB)return;
    for(let i=a-radius;i<=a+radius;i++)for(let j=b-radius;j<=b+radius;j++){
      if(Math.abs(i-oldA)<=radius&&Math.abs(j-oldB)<=radius)continue;
      const k=(i%n+n)%n+n*((j%n+n)%n);
      let seed=Math.imul(i,71975039)^Math.imul(j,12621527)^421;
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      const px=(i+.06+.88*rand())*spacing,pz=(j+.06+.88*rand())*spacing;
      const lake=S.basin(px,pz);
      root.setXYZW(k,px,lake?lake.y:S.ground(px,pz),pz,(lake?-1:1)*(.01+.98*rand()));
    }
    oldA=a;oldB=b;root.needsUpdate=true;
  };
}
