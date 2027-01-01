// A local wind field for every outing. Only the adapter in World knows which
// park is running. Geometry, placement and the audio envelope share metres,
// season and the game clock. No gameplay random numbers or collision proxies.
const FieldAir=(()=>{
  const {sin,cos,floor,min,max,abs,PI}=Math;
  const clamp=x=>min(1,max(0,x));
  // CPU sample of gladeWindGLSL (groundcover.js), at the listener only.
  function gust(x,z,t){
    const a=x*.096-z*.038,light=sin(a-.225*t)+.57*sin(z*.132+x*.038+.13*t);
    return .5+.5*sin(2.67*a+.33*light-.94*t)*(.67+.33*sin(.64*a+.35*light-.43*t));
  }
  function random(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  // Draw clustered boughs, not uniform noise. Repeated edges must wrap at
  // all mip levels, especially when looking down a long paved avenue.
  function canopy(T){
    const c=document.createElement('canvas'),r=random(12562);
    c.width=c.height=384;
    const g=c.getContext('2d');
    g.fillStyle='#fff';
    for(let n=0;n<38;n++){
      const x=r()*384,y=r()*384,spread=15+35*r();
      for(let j=0;j<12;j++){
        const a=r()*PI*2,u=x+spread*sin(a)*r(),v=y+spread*cos(a)*r();
        for(let k=0;k<14;k++){
          const l=2+10*r(),s=u+(r()-.5)*30,b=v+(r()-.5)*28;
          g.globalAlpha=.29+r()*.46;
          const angle=a+r()*2;
          for(let px=(s+396)%384-12;px<396;px+=384)
            for(let py=(b+396)%384-12;py<396;py+=384){
              g.beginPath();g.ellipse(px,py,l,l*.52,angle,0,2*PI);g.fill();
            }
        }
      }
    }
    const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;
    return tex;
  }
  // One transparent surface for sun flecks and light bounced up from the
  // water. Cover only nearly planar walkable cells. Don't span a staircase,
  // a gap, the underside of a bridge or the edge of a landing.
  function lightMaterial(T,time,mask,winter,ripple){
    return new T.ShaderMaterial({
      uniforms:{seconds:time,mask:{value:mask},ripple},depthWrite:false,transparent:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:`
        uniform float seconds;
        uniform vec4 ripple;
        attribute vec2 cover;
        varying vec4 shade;
        varying vec4 coords;
        ${gladeWindGLSL}
        void main(){
          if(cover.x<0.){
            shade=vec4(0.,0.,ripple.w,-1.);
            coords=vec4(position.xz,0.,0.);
            gl_Position=projectionMatrix*viewMatrix*vec4(ripple.xyz+.76*position,1.);
            return;
          }
          vec2 p=position.xz;
          vec2 wind=gladeWind(p,seconds);
          float edge=1.-smoothstep(8.,12.,length(p-cameraPosition.xz));
          shade=vec4(cover*edge,wind.x,edge);
          vec2 wave=vec2(.126,-.056)*wind.y;
          coords.xy=p*.092+wave*.087;
          coords.zw=p*mat2(.238,.121,-.121,.238)+wave*.4;
          // Reuse the fine canopy sample for reflected light near water.
          coords.zw+=vec2(.21,-.13)*sin(seconds*2.7+wind.x*3.)*cover.y;
          gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D mask;
        varying vec4 shade;
        varying vec4 coords;
        void main(){
          if(shade.w<0.){
            float age=shade.z;
            vec2 p=coords.xy;
            float d=length(p);
            float radius=age*(1.38-.44*age);
            float width=clamp(fwidth(d),.014,.085);
            float arc=abs(d-radius);
            float wake=abs(d-radius+.17);
            float ring=1.-smoothstep(0.,width*1.35,arc);
            ring+=.55*smoothstep(.15,.33,age)*(1.-smoothstep(0.,width,wake));
            float glint=.58+.42*sin(p.x*16.+p.y*7.+age*4.);
            float opacity=smoothstep(0.,.075,age)*(1.-smoothstep(.28,1.,age));
            gl_FragColor=vec4(.74,.93,1.,.74*ring*opacity*glint);
          }else{
          float crown=texture2D(mask,coords.xy,.68).a;
          float gaps=texture2D(mask,coords.zw,1.15).a;
          float sun=smoothstep(.18,.81,1.-mix(crown,gaps,.4-.31*shade.y));
          float glade=.7*sun+.30*shade.z;
          float exposureShift=(glade-.46)*.65;
          float amount=min(shade.w,shade.x*1.34)*exposureShift*${winter?'.42':'1.'}
             +shade.y*(.22*max(0.,gaps-.39)*(.36+.64*sun));
          vec3 tint=amount<0.?vec3(.026,.054,.11):mix(vec3(1.,.823,.407),vec3(.69,.97,1.),shade.y*.84);
          gl_FragColor=vec4(tint,abs(amount));
          }
          #include <colorspace_fragment>
        }`
    });
  }
  // The lower half of this small atlas is a loose leaf and two grounded
  // drifts. The upper half is tussocks and flowering herbs. The latter
  // only take root off the path, close to a real trunk or bank.
  function brush(T,season,lush){
    const c=document.createElement('canvas'),r=random(6248);
    c.width=lush?1024:384;c.height=lush?256:192;
    const g=c.getContext('2d'),tau=2*PI;
    const palette=[['#efb6b7','#ffdace','#ffd5ee','#fff8ed'],['#a99040','#adbd49','#d9af45','#e6cf71'],
      ['#af4820','#dc7222','#ffc139','#efac28'],['#775742','#9d7043','#856134','#c29362']][season];
    function leaf(x,y,len,angle){
      g.save();g.translate(x,y);g.rotate(angle);g.scale(len,len);
      g.beginPath();g.moveTo(-.5,0);
      g.bezierCurveTo(-.23,-.33,.12,-.32,.5,0);
      g.bezierCurveTo(.26,.11,-.19,.42,-.5,0);
      g.fillStyle=palette[floor(r()*4)];g.fill();
      g.beginPath();g.moveTo(-.56,.02);g.quadraticCurveTo(0,-.014,.46,0);
      g.strokeStyle='rgba(86,43,17,.49)';g.lineWidth=.032;g.stroke();
      g.restore();
    }
    // Use the same blade shapes as the mountain. Most fans are plain;
    // only a few carry seed heads or flowers.
    g.scale(c.width/384,c.height/192);
    if(season!==3){
      g.save();g.scale(96/256,96/128);
      paintMeadow(g,season,[1,3,5,6],lush);
      g.restore();
    }
    leaf(48,144,78,0);
    for(let i=1;i<4;i++){
      for(let j=0;j<i*4;j++){
        const x=48+96*i+(r()+r()-1)*32,z=144+(r()+r()-1)*32,length=9+14*r();
        g.fillStyle='rgba(45,25,11,.39)';g.beginPath();g.ellipse(x+1,z+1,length*.44,length*.24,r()*tau,0,tau);g.fill();
        leaf(x,z,length,r()*tau);
      }
    }
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
  }
  function vergeMaterial(T,time,atlas,night,motion,downwash,tread,interactive,lush){
    return new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{seconds:time,atlas:{value:atlas},motion,downwash,tread},
      vertexShader:`
        uniform float seconds,motion;
        ${gladeContactGLSL}
        attribute vec4 anchor,shape;
        attribute vec2 grade;
        varying vec2 uvTile;
        varying float light;
        ${gladeWindGLSL}
        void main(){
          vec3 p=anchor.xyz;
          float distanceXZ=length(p.xz-cameraPosition.xz);
          float fade=1.-smoothstep(${lush?'7.8,13.8':'8.5,12.'},distanceXZ);
          ${lush?'if(shape.z<0.)fade*=1.-smoothstep(4.2,7.3,distanceXZ);':''}
          if(fade<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
          vec2 across=vec2(cos(shape.z),sin(shape.z));
          float h=position.y;
          float id=anchor.w;
          bool grass=id>3.5&&id<7.5;
          vec2 v=position.xy-.5;
          float w=shape.x*(grass?.79+.21*fade:fade);
          vec2 wind=gladeWind(p.xz+across*w*v.x,seconds);
          vec2 push=vec2(0.);
          ${interactive?`if(motion>0.&&(grass||id<.5)){
            push=motion*(disturbance(p,downwash,.29)+1.4*disturbance(p,tread,.76));
          }`:''}
          if(id>7.5){
            // A leaf turns over on its way down, gliding further in a gust.
            // A short flush from neighbouring crowns, with long lulls.
            float age=fract(seconds*(.034+.011*shape.w)+shape.w*8.)*2.73;
            if(age>=1.||motion<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
            float spin=shape.z+age*9.+.79*wind.y;
            float travel=(age-.5)*3.6+.31*sin(spin)-.24*cos(8.*age+shape.z)+.54*wind.y;
            p.xz+=vec2(.92,-.37)*travel+.42*across*cos(spin);
            p.y+=shape.y*(1.-age)+.147*sin(spin*1.46)+.24*gladeFlow(wind);
            float away=smoothstep(1.9,3.7,length(p.xz-cameraPosition.xz));
            w*=away*smoothstep(0.,.19,age)*(1.-smoothstep(.73,.99,age))*motion;
            w*=.89+.19*wind.y;
            p.xz+=w*(across*v.x*cos(spin)+vec2(-across.y,across.x)*v.y);
            p.y+=w*v.x*sin(spin);
            id=0.;
          }else if(grass){
            vec2 foot=across*w*v.x;
            float wave=sin(dot(p.xz+foot,vec2(1.24,-.45))-3.37*seconds);
            float bend=gladeFlow(wind)+(.12+.10*abs(wind.y))*wave;
            ${lush?`// A curved fan, so an edge-on clump keeps some depth.
            foot+=vec2(-across.y,across.x)*(v.x*v.x-.105)*w*(.69+.27*shape.w);`:''}
            vec2 lean=vec2(.55,-.215)*bend+.39*v.x*across;
            p.xz+=foot+.38*push*h*w+lean*h*h*shape.y*fade;
            p.y+=dot(grade,foot)+shape.y*(h*fade*(1.-.14*bend*bend*h)-.104);
          }else{
            vec2 drift=vec2(.89,-.36);
            float turn=0.;
            if(id<.5){
              // A gust lifts one of the loose leaves in place. It falls
              // back before the next gust. No looping rain of particles.
              float lift=smoothstep(.24,.97,wind.y)*smoothstep(-.42,.97,sin(.51*seconds+shape.w*17.))*motion;
              p.xz+=drift*lift*.36+push*.58;
              lift=min(1.,lift+dot(push,push)*2.);
              turn=lift*5.;
              p.y+=lift*(.12+.13*shape.w)+w*v.x*sin(turn)*.72;
            }
            p.xz+=w*(across*v.x*(.28+.72*cos(turn))+vec2(-across.y,across.x)*v.y);
            p.y+=dot(grade,p.xz-anchor.xz);
          }
          uvTile=(vec2(mod(id,4.),floor(id*.25))+.032+.936*position.xy)*vec2(.25,.5);
          light=grass?(.39+.24*wind.x+.49*shape.w)*(.65+.54*h+.42*h*h*smoothstep(.10,.83,wind.y)):
            .7+.22*wind.x+.15*shape.w;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        uniform sampler2D atlas;
        varying vec2 uvTile;
        varying float light;
        void main(){
          vec4 col=texture2D(atlas,uvTile,${lush?'-.56':'-.6'});
          if(col.a<.38)discard;
          col.rgb*=1.+.82*(1.-col.a);
          ${lush?`if(uvTile.y>.5){
            // Cool roots unite the clumps with the shaded forest floor.
            // Only the windlit tips keep their warm yellow.
            col.rgb*=mix(vec3(.82,.92,1.23),vec3(1.12,1.,.86),smoothstep(.52,.92,uvTile.y));
          }`:''}
          gl_FragColor=vec4(col.rgb*light*${night?'vec3(.117,.18,.29)':'vec3(1.,.955,.87)'},1.);
          #include <colorspace_fragment>
        }`
    });
  }
  // A 512 x 128 atlas. Transparent seed filaments, a folded blossom and
  // the five parts of a dragonfly share one draw, with depth testing.
  function airAtlas(T){
    const c=document.createElement('canvas');c.width=512;c.height=128;
    const g=c.getContext('2d'),r=random(752431);
    function oval(x,y,w,h,ink,angle=0){
      g.fillStyle=ink;g.beginPath();g.ellipse(x,y,w,h,angle,0,2*PI);g.fill();
    }
    function line(x,y,u,v,width,ink){
      g.strokeStyle=ink;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
    }
    // The seed hangs below the meeting point of the fine white hairs.
    line(63,47,55,104,2.7,'#fffadb');oval(54,105,4,13,'#ac7936',.15);
    for(let j=0;j<58;j++){
      const a=j*2.39996,d=39+17*r(),x=63+cos(a)*d,y=31+sin(a)*d*.39-7*r();
      line(63,50,x,y,1.5,'rgba(255,254,235,.81)');
      oval(x,y,2.3,3.7,'rgba(255,255,252,.67)',cos(a)*1.42);
    }
    oval(63,49,5,4,'#fffad8');
    g.beginPath();g.moveTo(187,114);
    g.bezierCurveTo(107,58,163,-15,192,27);
    g.bezierCurveTo(226,-16,267,68,187,114);
    g.fillStyle='#ffe7ef';g.fill();
    g.beginPath();g.moveTo(187,114);g.quadraticCurveTo(215,81,192,27);
    g.quadraticCurveTo(178,78,187,114);g.fillStyle='#f4a8b7';g.fill();
    // Dark joints between reflective bands remain visible at a distance.
    oval(320,77,9,48,'#103035');
    for(let j=0;j<8;j++)oval(319,51+j*9,6,3.3,j%3?'#3ccac8':'#26858c');
    oval(320,36,18,24,'#173336');oval(318,35,10,20,'#28b8ca');
    for(const x of [309,331]){
      oval(x,16,12,11,'#133330');oval(x-2,13,8,6,'#69dfcf');oval(x-4,10,3,2,'#f8fffc');
    }
    g.beginPath();g.moveTo(389,64);
    g.bezierCurveTo(440,15,513,27,506,54);
    g.bezierCurveTo(488,98,423,94,389,64);
    g.fillStyle='rgba(223,252,255,.58)';g.fill();
    g.lineWidth=3;g.strokeStyle='#718990';g.stroke();
    line(393,64,501,49,2,'#51737a');
    for(let j=0;j<7;j++)line(417+11*j,60-j,430+11*j,86-j*3,1.6,'#9db6bb');
    oval(485,35,9,3.7,'#34383a',.14);
    const atlas=new T.CanvasTexture(c);atlas.colorSpace=T.SRGBColorSpace;
    return atlas;
  }
  function drifting(T,time,motion){
    return new T.ShaderMaterial({
      uniforms:{seconds:time,motion,atlas:{value:airAtlas(T)}},
      transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
      vertexShader:`
        uniform float seconds,motion;
        attribute vec4 origin;
        varying vec2 tile;
        varying float strength,gleam;
        ${gladeWindGLSL}
        void main(){
          vec3 p=origin.xyz;
          float kind=floor(origin.w),seed=fract(origin.w);
          vec2 uv0=position.xy,u=uv0-.5;
          tile=vec2((min(3.,kind)+uv0.x)*.25,uv0.y);
          vec2 delta=p.xz-cameraPosition.xz;
          float fade=motion*(1.-smoothstep(64.,121.,dot(delta,delta)));
          vec2 air=gladeWind(p.xz,seconds);
          float phase=6.283185*seed;
          vec4 eye;
          gleam=1.;
          if(kind<1.5){
            bool blossom=kind>.5;
            float age=fract(seed+seconds*(blossom?.071+.027*seed:.041+.017*seed));
            float turn=phase+age*(blossom?15.:7.)+.57*air.y;
            float lift=.24*gladeFlow(air)+.21*sin(turn*1.41);
            float drift=(age-.5)*(blossom?4.4:6.2)-.25*cos(turn)+.48*air.y;
            p.xz+=vec2(1.,-.39)*drift+vec2(.16,.34)*sin(turn);
            p.y+=lift+(blossom?(.23+(2.9+seed*1.86)*(1.-age)):
              (.47+seed*1.45+.82*sin(age*3.14159)));
            fade*=smoothstep(0.,.18,age)*(1.-smoothstep(.79,1.,age));
            // A nearby tuft should read as fine silk, not a white flash.
            float size=blossom?.064+.045*seed:.073+.045*seed;
            fade*=.68+.32*smoothstep(-.44,.45,air.y);
            float angle=blossom?turn:.37*sin(turn)-.47*gladeFlow(air);
            float c=cos(angle),s=sin(angle);
            if(blossom)u.x*=.19+.81*abs(cos(turn*.72));
            eye=viewMatrix*vec4(p,1.);
            eye.xy+=mat2(c,s,-s,c)*u*size;
            gleam=blossom?.77+.27*sin(turn):.92+.43*air.x;
          }else{
            // Two resting points, a quick change of course, then a hover.
            // The wing pairs pivot at the thorax, slightly out of phase.
            float cycle=phase*3.+seconds*(.69+.35*seed);
            vec2 course=vec2(cos(phase),sin(phase));
            float dart=smoothstep(-.26,.24,sin(cycle));
            float crossStep=smoothstep(-.21,.24,sin(cycle*.74+1.1));
            p.xz+=course*((dart-.5)*2.13+.058*sin(cycle*4.4));
            p.xz+=vec2(-course.y,course.x)*(crossStep-.5)*1.35;
            p.y+=.52+seed*.86+.19*sin(cycle*1.42)+.045*sin(cycle*5.);
            float heading=phase+3.14159*smoothstep(-.62,.67,-cos(cycle))+.28*sin(cycle*2.);
            vec3 forward=vec3(cos(heading),.075,sin(heading));
            vec3 right=vec3(-forward.z,0.,forward.x);
            float scale=.88+.3*seed;
            if(kind<2.5){
              vec3 side=cross(forward,cameraPosition-p);
              side*=inversesqrt(max(.0001,dot(side,side)));
              p+=scale*(forward*(u.y-.19)*.132+side*u.x*.075);
            }else{
              float rear=step(4.5,kind);
              float beat=sin(seconds*(79.+13.*seed)+phase+rear*1.3)*.57+.16;
              vec3 wing=right*sign(mod(kind,2.)-.5)*cos(beat)+vec3(0.,sin(beat),0.);
              p+=scale*(wing*uv0.x*.106+forward*(.007-.017*rear+u.y*.044+(.018-.039*rear)*uv0.x));
              gleam=.98+.51*sin(beat+1.);
            }
            eye=viewMatrix*vec4(p,1.);
          }
          // Cut the near plane softly and never let a single seed fill a lens.
          strength=fade*smoothstep(1.,2.18,-eye.z);
          gl_Position=strength<.003?vec4(2.,2.,2.,1.):projectionMatrix*eye;
        }`,
      fragmentShader:`
        uniform sampler2D atlas;
        varying vec2 tile;
        varying float strength,gleam;
        void main(){
          vec4 ink=texture2D(atlas,tile,-.47);
          // Unassociated mips mix clear black into the fine filaments.
          // Preserve their ivory colour while retaining translucent tips.
          if(tile.x<.25){
            ink.rgb*=1.+1.62*(1.-ink.a);
            ink.a=min(.82,1.26*ink.a);
          }
          gl_FragColor=vec4(ink.rgb*gleam,ink.a*strength);
          #include <colorspace_fragment>
        }`
    });
  }
  function create({T,scene,floorAt,walkable,surface,bank=()=>Infinity,nearby,season=1,night=false,reduced=false,low=false,shadedGround=false,treeTops=false,meadow=false,feeding=[]}){
    const time=gladeClock(scene),{motion,downwash,tread}=gladeContact(T,scene);
    const ripple={value:new T.Vector4(0,0,0,-1)};
    downwash.value.w=tread.value.w=-10;
    const lush=meadow&&season!==3&&!low;
    const size=lush?19:15,count=size*size,step=2,half=(size-1)/2,cap=low?176:lush?2250:360;
    const cells=Array.from({length:count},()=>({pieces:[],paved:false})),samples=new Array(count);
    // Fill from the centre first so a crowded edge can't starve nearby tufts.
    const order=[],radius=k=>(k%size-half+.5)**2+(floor(k/size)-half+.5)**2;
    for(let k=0;k<count-size;k++)if(k%size!==size-1&&radius(k)<half*half)order.push(k);
    order.sort((a,b)=>radius(a)-radius(b));
    const atlas=brush(T,season,lush),mask=night||low?null:canopy(T);
    function attribute(geometry,name,Type,n,length){
      const data=new Type(new Float32Array(n*length),n);
      data.setUsage(T.DynamicDrawUsage);geometry.setAttribute(name,data);return data;
    }
    function attach(name,geometry,material){
      const m=new T.Mesh(geometry,material);
      m.name=name;m.visible=false;m.frustumCulled=false;scene.add(m);return m;
    }
    const gi=new T.InstancedBufferGeometry();
    const panel=[0,0,0,1,0,0,1,1,0,0,1,0];
    gi.setAttribute('position',new T.Float32BufferAttribute(lush?[...panel,0,.5,0,1,.5,0,.5,0,0,.5,1,0,.5,.5,0]:panel,3));
    gi.setIndex(lush?[0,6,8,0,8,4,6,1,5,6,5,8,4,8,7,4,7,3,8,5,2,8,2,7]:[0,1,2,0,2,3]);
    const anchor=attribute(gi,'anchor',T.InstancedBufferAttribute,4,cap);
    const shape=attribute(gi,'shape',T.InstancedBufferAttribute,4,cap);
    const grade=attribute(gi,'grade',T.InstancedBufferAttribute,2,cap);
    const verge=attach('FieldAir · verge',gi,vergeMaterial(T,time,atlas,night,motion,downwash,tread,!low&&!reduced&&season!==3,lush));
    const geo=new T.BufferGeometry();
    const pos=attribute(geo,'position',T.BufferAttribute,3,count+4);
    const cover=attribute(geo,'cover',T.BufferAttribute,2,count+4);
    // Fade light to zero at exposed edges of this moving grid. A sloped
    // path often supports just one quad, which otherwise reads as a bright tile.
    const neighbours=mask?new Uint8Array(count):null;
    // Four spare vertices share the light pass. Only their uniform changes.
    for(let i=0;i<4;i++){
      pos.setXYZ(count+i,i&1?1:-1,0,i&2?1:-1);
      cover.setXY(count+i,-1,0);
    }
    geo.setIndex(new T.BufferAttribute(new Uint16Array(count*6),1).setUsage(T.DynamicDrawUsage));
    const light=mask&&attach('FieldAir · light',geo,lightMaterial(T,time,mask,season===3,ripple));
    if(light)light.renderOrder=-4;
    // Reuse the same terrain samples. Refill only on a two metre stride,
    // never in response to a pan or the shutter. Keep the cold season clear.
    let drift,origins;
    if(!low&&!reduced&&!night&&season<2){
      const g=new T.InstancedBufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(panel,3));
      g.setIndex([0,1,2,0,2,3]);
      origins=attribute(g,'origin',T.InstancedBufferAttribute,4,count);
      drift=attach('FieldAir · drift',g,drifting(T,time,motion));
      drift.renderOrder=3;
    }
    function scatter(){
      let total=0;
      for(const k of order){
        if(radius(k)>49)break;
        const a=samples[k];
        if(!Number.isFinite(a.y))continue;
        // The integer part selects a tile or a wing. Ten fractional
        // bits are exactly representable across all five body parts.
        let id=Math.imul(a.i,189721)^Math.imul(a.j,244703)^37199;
        id=Math.imul(id^(id>>>13),0x85ebca6b);
        id^=id>>>16;
        const seed=(id&1023)/1024,x=a.x+((id>>>10&63)-31)*.022,z=a.z+((id>>>16&63)-31)*.022;
        // Fixed, separated territories. Changing which bank is closest
        // must not teleport a dragonfly that is already in view.
        if(a.bank>.38&&!a.paved&&(a.i+4*a.j)%19===0&&!scene.userData.trailSplats){
          for(let i=2;i<=6;i++)origins.setXYZW(total++,x,a.y,z,i+seed);
        }else if(season===0&&a.tree>.38&&(id>>>22)<(meadow?758:548)){
          origins.setXYZW(total++,x,a.y,z,1+seed);
          // Occasionally release a pair, with a different fall and spin.
          // Stable cell keys keep the second petal in place across strides.
          if((id&7)===0)origins.setXYZW(total++,x+.36,a.y+.22,z-.42,1+((id+109)&1023)/1024);
        }else if((a.soil||a.tree>.62&&!a.paved)&&(id>>>22)<(season===0?588:527)){
          origins.setXYZW(total++,x,a.y,z,seed);
        }
        if(total>origins.count-5)break;
      }
      drift.geometry.instanceCount=total;
      origins.needsUpdate=true;
    }
    let centerX,centerZ,eyeY,next=0,foliage=0,shore=0,surfaceIndices=0;
    // A toroidal cache. One 2 m stride replaces a single row. Rotating,
    // focusing and waiting in place make no new ground queries.
    // The route index can yield one trunk in several adjacent buckets.
    // Deduplicate once per stride instead of querying it per vertex.
    const trunks=new Set(),root={paved:false};
    // Cache canopy density at the four corners of the viewer's 2 m cell.
    // A lone tree (or a row of distant trees across a plaza) isn't a wood.
    const woodCorners=low?null:new Float32Array(4);
    let woodland=0;
    function canopyAt(x,z,y){
      let density=0;
      for(const o of trunks){
        // Only the mountain and island also store trees as tall cylinders.
        // Elsewhere those can be lamp posts or bridge supports.
        if(!o.bark&&!o.crown&&!o.isTree&&!(treeTops&&o.top>y+1.6))continue;
        density+=max(0,1-((o.x-x)**2+(o.z-z)**2)/256);
        if(density>=1.7)return 1;
      }
      const u=clamp((density-1)/.7);
      return u*u*(3-2*u);
    }
    function sample(cell,i,j){
      const x=i*step+1,z=j*step;
      cell.i=i;cell.j=j;cell.x=x;cell.z=z;
      cell.y=walkable(x,z)?floorAt(x,z,cell):NaN;
      cell.tree=0;cell.bank=0;cell.soil=false;cell.ready=false;
      if(!Number.isFinite(cell.y))return;
      const distance=bank(x,z);
      const kind=cell.paved&&distance>=0?'gravel':surface(x,z);
      if(distance<0&&kind!=='wood'){cell.y=NaN;return}
      cell.bank=clamp(1-max(0,distance)/6);
      cell.soil=!cell.paved&&kind==='grass'&&distance>.6;
      for(const o of trunks){
        if(!o.bark&&!o.crown&&!(o.top-cell.y>3.25))continue;
        const d2=(o.x-x)**2+(o.z-z)**2;
        // Include windward crowns and the long penumbra beyond their
        // trunks. At the outermost edge only a few scattered leaves reach.
        const reach=min(24,12+o.r*38);
        cell.tree=max(cell.tree,1-d2/(reach*reach));
        if(cell.tree>.99)break;
      }
    }
    // Hold short turf around potential feeding spots even while no bird
    // is there. Pick the nearest spot once per recycled cell, never while
    // panning or focusing. A soft margin avoids a square two-metre cut.
    function grazed(site,x,z,h){
      if(!site)return h;
      const r2=(x-site[0])**2+(z-site[1])**2;
      const t=clamp((r2-2.56)/8);
      return min(.13,h)+max(0,h-.13)*t*t*(3-2*t);
    }
    function detail(a,b,c,d){
      a.ready=true;a.flat=false;
      const pieces=a.pieces;pieces.length=0;
      const hi=max(a.y,b.y,c.y,d.y),lo=min(a.y,b.y,c.y,d.y);
      const meadowCell=lush&&a.soil&&b.soil&&c.soil&&d.soil;
      const twist=abs(a.y+d.y-b.y-c.y);
      // Test continuity, not just absolute rise. A plaza or lakeside path
      // can climb several centimetres per metre while remaining planar.
      const flat=hi-lo<.39&&twist<=.049;
      if(!flat&&!(meadowCell&&hi-lo<1.09&&twist<.162))return;
      const x=a.x+1,z=a.z+1;
      if(!walkable(x,z))return;
      const mid=(a.y+b.y+c.y+d.y)*.25;
      if(hi-lo>.09&&abs(floorAt(x,z)-(flat?(b.y+c.y)*.5:mid))>(flat?.032:.058))return;
      a.flat=flat;
      const r=random(Math.imul(a.i,2654435761)^Math.imul(a.j,1597334677));
      const trees=(a.tree+b.tree+c.tree+d.tree)*.25;
      let site=null,closest=25;
      if(feeding.length&&a.soil)for(const spot of feeding){
        const d2=(x-spot[0])**2+(z-spot[1])**2;
        if(d2<closest){site=spot;closest=d2}
      }
      if(meadowCell&&surface(x,z)==='grass'){
        // Offset each fan independently. Even from above, the roots don't
        // intersect in a repeating X. Reuse one grade per two-metre cell.
        const dx=(b.y+d.y-a.y-c.y)*.25,dz=(c.y+d.y-a.y-b.y)*.25;
        const height=.86+.15*sin(.68*x-.41*z)+.19*cos(z*.71+x*.36);
        for(let k=0;k<12;k++){
          const du=(k&1?.49:-.49)+(r()-.5)*.82,dv=(k&2?.49:-.49)+(r()-.5)*.82;
          // The last four short-range fans use a negative angle to mark
          // the inner band. Rotation stays uniform in both bands.
          const width=1.36+.58*r(),angle=2*PI*(r()-(k>=8?1:0)),h=(.49+.37*r())*height;
          const light=.79-.5*trees+.18*r();
          const y=mid+dx*du+dz*dv-.031;
          pieces.push(x+du,y,z+dv,4+(r()<.094?2+floor(r()*2):floor(r()*2)),width,grazed(site,x+du,z+dv,h),angle,light);
        }
      }else if(flat&&season!==3&&a.soil&&b.soil&&c.soil&&d.soil&&max(trees,a.bank)>.18){
        const u=x-.47+r()*.94,v=z-.47+r()*.94;
        if(walkable(u,v)&&surface(u,v)==='grass'){
          const h=floorAt(u,v,root),angle=PI*r(),width=.66+.75*r();
          if(!root.paved&&h>=lo-.03&&h<=hi+.03)for(let j=0;j<2;j++)
            pieces.push(u,h-.027,v,4+floor(r()**1.9*4),width,grazed(site,u,v,width*(.24+r()*.2)),angle+j*1.57,r());
        }
      }
      // A sloping meadow may support rooted grass. Loose leaves and the
      // projected light still require the stricter continuous surface.
      if(!flat)return;
      if(!low&&!night&&!reduced&&season!==3&&trees>.35&&r()<(season===2?.72:.42)){
        pieces.push(x,(a.y+d.y)*.5,z,8,season===0?.084:.11+.071*r(),2.8+2.7*r(),r()*PI*2,r());
      }
      if(r()>trees*(season===2?1.12:season===3?.17:.73))return;
      const u=x-.6+1.2*r(),v=z-.6+1.2*r(),h=floorAt(u,v);
      const dx=(b.y+d.y-a.y-c.y)*.25,dz=(c.y+d.y-a.y-b.y)*.25;
      if(!walkable(u,v)||abs(h-a.y-dx*(u-a.x)-dz*(v-a.z))>.027)return;
      pieces.push(u,h+.012,v,1+floor(r()*3),.56+r()*.46,0,r()*PI*2,r());
      if(!low&&r()<.57)pieces.push(u+.13,h+.015+.13*dx,v,0,.114+r()*.086,0,r()*PI*2,r());
    }
    function refresh(cx,cz,y){
      const reset=eyeY===undefined||abs(y-eyeY)>1.8;
      centerX=cx;centerZ=cz;eyeY=y;
      const x=cx*step+1,z=cz*step;
      trunks.clear();
      nearby?.(x-38,z-38,x+38,z+38,o=>{
        if(o.bark||o.crown||o.isTree||o.r>.095&&o.r<.72&&Number.isFinite(o.top))trunks.add(o);
        return false;
      });
      if(woodCorners)for(let k=0;k<4;k++)
        woodCorners[k]=canopyAt(x+(k&1?1:-1),z+(k&2?1:-1),y);
      let index=0,instances=0;
      neighbours?.fill(0);
      for(let a=0;a<count;a++){
        const i=cx-half+a%size,j=cz-half+floor(a/size);
        const cell=cells[(i%size+size)%size+size*((j%size+size)%size)];
        if(reset||cell.i!==i||cell.j!==j)sample(cell,i,j);
        samples[a]=cell;
        pos.setXYZ(a,cell.x,Number.isFinite(cell.y)?cell.y+.015:0,cell.z);
      }
      const mid=samples[(count-1)/2];
      foliage=mid.tree;shore=mid.bank;
      if(drift)scatter();
      for(const k of order){
        const a=samples[k],b=samples[k+1],c=samples[k+size],d=samples[k+size+1];
        if(!a.ready)detail(a,b,c,d);
        if(!a.flat&&!a.pieces.length)continue;
        if(a.flat&&light&&a.paved===b.paved&&a.paved===c.paved&&a.paved===d.paved&&
            a.tree+b.tree+c.tree+d.tree+a.bank+b.bank+c.bank+d.bank>.01){
          neighbours[k]++;neighbours[k+1]++;neighbours[k+size]++;neighbours[k+size+1]++;
          const idx=geo.index.array;
          idx[index++]=k;idx[index++]=k+size;idx[index++]=k+1;
          idx[index++]=k+1;idx[index++]=k+size;idx[index++]=k+size+1;
        }
        const p=a.pieces;
        for(let i=0;i<p.length&&instances<cap;i+=8){
          // Cull on a stride, allowing for the far corner of the cell.
          // The shader fully fades each root before it leaves the cache.
          if(lush&&(p[i]-x)**2+(p[i+2]-z)**2>(p[i+6]<0?8.8**2:15.3**2))continue;
          anchor.setXYZW(instances,p[i],p[i+1],p[i+2],p[i+3]);
          shape.setXYZW(instances,p[i+4],p[i+5],p[i+6],p[i+7]);
          grade.setXY(instances,(b.y+d.y-a.y-c.y)*.25,(c.y+d.y-a.y-b.y)*.25);
          instances++;
        }
      }
      gi.instanceCount=instances;verge.visible=instances>0;
      grade.needsUpdate=shape.needsUpdate=anchor.needsUpdate=true;
      if(light){
        for(let k=0;k<count;k++){
          const cell=samples[k];
          // All four quads must meet. Keep the existing paving shader's
          // dapple dominant on roads and avoid spanning different heights.
          const gain=neighbours[k]===4?(cell.paved?.22:.68):0;
          // Mountain and lakeside paths already have baked canopy shadows.
          // Let the coarse overlay suggest breeze without lighting each
          // two-metre ground cell again. Keep reflected water independent.
          cover.setXY(k,cell.tree*gain*(shadedGround?.24:1),cell.bank*gain);
        }
        surfaceIndices=index;
        geo.index.array.set([count,count+2,count+1,count+1,count+2,count+3],index);
        pos.needsUpdate=cover.needsUpdate=geo.index.needsUpdate=true;
      }
    }
    // Gate the occasional contact before calling the terrain adapter.
    // Repeated reports of a flock taking flight should feel like one puff.
    let viewer;
    function stir(x,y,z,t=time.value,wing=false){
      if(!viewer||!motion.value||season===3||!Number.isFinite(x+z+t))return;
      const event=wing?downwash.value:tread.value;
      if(t-event.w<(wing?.72:.41)||(x-viewer.x)**2+(z-viewer.z)**2>144)return;
      if(y===undefined&&!wing)y=floorAt(x,z);
      if(Number.isFinite(y)&&abs(y-viewer.y)<4)event.set(x,y,z,t);
    }
    // Draw an occasional ring over an actual fish. Leave it at the
    // point of origin as the fish swims on. Never search the whole school.
    const roll=random(893251);
    let nextRise=0,start=-10,cursor=0;
    function openWater(x,z){
      return bank(x,z)<=0&&surface(x,z)!=='wood';
    }
    function rise(cam,t,fish){
      nextRise=t+1.1+roll()*.9;
      if(!fish?.visible||!fish.count||!fish.instanceMatrix?.version)return;
      const a=fish.instanceMatrix.array;
      let checked=0;
      for(let i=0,n=min(24,fish.count);i<n;i++){
        cursor=(cursor+1)%fish.count;
        const j=16*cursor+12,x=a[j],y=a[j+1],z=a[j+2];
        if((x-cam.x)**2+(z-cam.z)**2+(y-cam.y)**2>324||!Number.isFinite(x+y+z))continue;
        // Cap more expensive shore and boardwalk checks even at a dense pier.
        if(++checked>2)break;
        if(!openWater(x,z)||!openWater(x-.74,z)||!openWater(x+.74,z)
           ||!openWater(x,z-.74)||!openWater(x,z+.74))continue;
        ripple.value.set(x,y+.012,z,0);
        start=t;nextRise=t+3.6+roll()*4.2;
        break;
      }
    }
    function tick(cam,t,capture,sound,lightweight=low,fish){
      const cx=floor(cam.x/step),cz=Math.round(cam.z/step);
      if(cx!==centerX||cz!==centerZ||abs(cam.y-eyeY)>1.8)refresh(cx,cz,cam.y);
      if(woodCorners){
        const u=cam.x/step-cx,v=cam.z/step-cz+.5;
        woodland=(1-v)*((1-u)*woodCorners[0]+u*woodCorners[1])+v*((1-u)*woodCorners[2]+u*woodCorners[3]);
      }
      viewer=cam;
      if(t<time.value){start=-10;nextRise=0;downwash.value.w=tread.value.w=-10}
      time.value=reduced?0:t;
      motion.value=reduced||low||lightweight?0:clamp(min((140-cam.mm)/78,((cam.frame??1)-.78)*5));
      if(drift)drift.visible=drift.geometry.instanceCount>0&&motion.value>0&&!cam.ride&&!cam.binocular&&!capture;
      if(light){
        if(!capture&&motion.value>0&&t>=nextRise)rise(cam,t,fish);
        const age=(t-start)/1.55;
        const show=motion.value>0&&age>=0&&age<1;
        ripple.value.w=show?age:-1;
        const indices=surfaceIndices+(show?6:0);
        if(geo.drawRange.count!==indices)geo.setDrawRange(0,indices);
        light.visible=!lightweight&&indices>0;
      }
      if(!capture&&(t>=next||t<next-.201)){
        next=t+.2;
        sound?.breeze?.(gust(cam.x,cam.z,t),foliage,shore,night);
      }
    }
    function dispose(){
      if(drift)drift.material.uniforms.atlas.value.dispose();
      for(const mesh of [light,verge,drift])if(mesh){
        mesh.removeFromParent();mesh.material.dispose();mesh.geometry.dispose();
      }
      atlas.dispose();mask?.dispose();
    }
    return {tick,stir,dispose,get woodland(){return woodland}};
  }
  return {create,gust};
})();
