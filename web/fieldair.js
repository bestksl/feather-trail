// A local wind field for every outing. Only the adapter in World knows which
// park is running. Geometry, placement and the audio envelope share metres,
// season and the game clock. No gameplay random numbers or collision proxies.
const FieldAir=(()=>{
  const {sin,cos,floor,min,max,abs,PI}=Math;
  const clamp=x=>min(1,max(0,x));
  // CPU sample of gladeWindGLSL (groundcover.js), at the listener only.
  function gust(x,z,t){
    const a=x*.096-z*.038,light=sin(a-.225*t)+.57*sin(z*.132+x*.038+.13*t);
    return .5+.5*sin(2.67*a+.33*light-.94*t);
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
  function lightMaterial(T,time,mask,winter){
    return new T.ShaderMaterial({
      uniforms:{seconds:time,mask:{value:mask}},depthWrite:false,transparent:true,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:`
        uniform float seconds;
        attribute vec2 cover;
        varying vec4 shade;
        varying vec4 coords;
        ${gladeWindGLSL}
        void main(){
          vec2 p=position.xz;
          vec2 wind=gladeWind(p,seconds);
          float edge=1.-smoothstep(8.,12.,length(p-cameraPosition.xz));
          shade=vec4(cover*edge,wind.x,edge);
          vec2 wave=vec2(.097,-.048)*wind.y;
          coords.xy=p*.092+wave*.087;
          coords.zw=p*mat2(.238,.121,-.121,.238)+wave*.34;
          gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D mask;
        uniform float seconds;
        varying vec4 shade;
        varying vec4 coords;
        void main(){
          float crown=texture2D(mask,coords.xy,.68).a;
          float gaps=texture2D(mask,coords.zw,1.15).a;
          float sun=smoothstep(.18,.81,1.-crown*.61-gaps*.39);
          float glade=.77*sun+.23*shade.z;
          float exposureShift=(glade-.405)*.71;
          float flicker=0.;
          if(shade.y>.01)flicker=texture2D(mask,coords.zw*vec2(1.82,4.35)+vec2(.14,.31)*seconds,.55).a;
          float amount=min(shade.w,shade.x*1.34)*exposureShift*${winter?'.42':'1.'}
             +shade.y*(.15*max(0.,flicker-.42)*(.32+.68*sun));
          vec3 tint=amount<0.?vec3(.026,.054,.11):mix(vec3(1.,.823,.407),vec3(.69,.97,1.),shade.y*.84);
          gl_FragColor=vec4(tint,abs(amount));
          #include <colorspace_fragment>
        }`
    });
  }
  // The lower half of this small atlas is a loose leaf and two grounded
  // drifts. The upper half is tussocks and flowering herbs. The latter
  // only take root off the path, close to a real trunk or bank.
  function brush(T,season){
    const c=document.createElement('canvas'),r=random(6248);
    c.width=384;c.height=192;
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
    for(let i=0;i<4;i++){
      g.save();g.translate(i*96,0);g.beginPath();g.rect(3,3,90,90);g.clip();
      const fall=season===2;
      for(let j=0;j<56;j++){
        const x=r()*77+9,h=(.34+r()*.66)*(66-abs(x-48)*.93),dx=(r()-.48)*h*.99;
        g.beginPath();g.moveTo(x,96);g.quadraticCurveTo(x+dx*.18,90-h*.68,x+dx,90-h);
        g.quadraticCurveTo(x+dx*.21+3,90-h*.72,x+4,96);
        g.fillStyle=(fall?['#774e24','#b87b31','#e7b74f','#f0cc82']:['#395523','#588432','#88ae3c','#b9ce52'])[floor(r()*4)];g.fill();
      }
      for(let j=0;j<i*2;j++){
        const x=16+r()*62,y=14+r()*40;
        g.strokeStyle='#789441';g.lineWidth=1.3;g.beginPath();g.moveTo(x-4,87);g.quadraticCurveTo(x+8,y+14,x,y);g.stroke();
        g.save();g.translate(x,y);
        g.fillStyle=i===2?'#ffe693':season===0?'#ffddec':'#fffbe4';
        for(let k=0;k<5;k++){
          g.rotate(tau/5);g.beginPath();g.ellipse(0,2,1.55,2.34,0,0,tau);g.fill();
        }
        g.fillStyle='#efac31';g.beginPath();g.arc(0,0,1.6,0,tau);g.fill();g.restore();
      }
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
  function vergeMaterial(T,time,atlas,night,motion){
    return new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{seconds:time,atlas:{value:atlas},motion},
      vertexShader:`
        uniform float seconds,motion;
        attribute vec4 anchor,shape;
        attribute vec2 grade;
        varying vec2 uvTile;
        varying float light;
        ${gladeWindGLSL}
        void main(){
          vec3 p=anchor.xyz;
          vec2 wind=gladeWind(p.xz,seconds);
          float fade=1.-smoothstep(8.5,12.,length(p.xz-cameraPosition.xz));
          vec2 across=vec2(cos(shape.z),sin(shape.z));
          float h=position.y;
          float id=anchor.w;
          bool grass=id>3.5&&id<7.5;
          vec2 v=position.xy-.5;
          float w=shape.x*fade;
          if(id>7.5){
            // A brief spiral down from the tree line. Each point is quiet
            // for most of its cycle. It cannot pass in front of a long lens.
            float age=fract(seconds*(.057+.027*shape.w)+shape.w*8.)*4.;
            float spin=shape.z+age*11.;
            float travel=(age-.5)*2.6+.28*sin(spin);
            p.xz+=vec2(.92,-.37)*travel+.28*across*cos(spin);
            p.y+=shape.y*(1.-age)+.118*sin(spin*1.46);
            float away=smoothstep(1.9,3.7,length(p.xz-cameraPosition.xz));
            w*=away*smoothstep(0.,.19,age)*(1.-smoothstep(.73,.99,age))*motion;
            w*=.79+.21*wind.y;
            p.xz+=w*(across*v.x*cos(spin)+vec2(-across.y,across.x)*v.y);
            p.y+=w*v.x*sin(spin);
            id=0.;
          }else if(grass){
            p.xz+=across*w*v.x+vec2(.14,-.061)*h*h*w*wind.y;
            p.y+=h*shape.y*fade;
          }else{
            vec2 drift=vec2(.89,-.36);
            float turn=0.;
            if(id<.5){
              // A gust lifts one of the loose leaves in place. It falls
              // back before the next gust. No looping rain of particles.
              float lift=smoothstep(.24,.97,wind.y)*smoothstep(-.42,.97,sin(.51*seconds+shape.w*17.))*motion;
              turn=lift*5.;
              p.xz+=drift*lift*.36;
              p.y+=lift*(.12+.13*shape.w)+w*v.x*sin(turn)*.72;
            }
            p.xz+=w*(across*v.x*(.28+.72*cos(turn))+vec2(-across.y,across.x)*v.y);
            p.y+=dot(grade,p.xz-anchor.xz);
          }
          uvTile=(vec2(mod(id,4.),floor(id*.25))+.032+.936*position.xy)*vec2(.25,.5);
          light=(.7+.22*wind.x+.15*shape.w)*(grass?.61+.68*h:1.);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        uniform sampler2D atlas;
        varying vec2 uvTile;
        varying float light;
        void main(){
          vec4 col=texture2D(atlas,uvTile,-.6);
          if(col.a<.38)discard;
          gl_FragColor=vec4(col.rgb*light*${night?'vec3(.117,.18,.29)':'vec3(1.,.955,.87)'},1.);
          #include <colorspace_fragment>
        }`
    });
  }
  function create({T,scene,floorAt,walkable,surface,bank=()=>Infinity,nearby,season=1,night=false,reduced=false,low=false}){
    const time={value:0},motion={value:0};
    const size=15,count=size*size,step=2,half=(size-1)/2,cap=low?176:360;
    const cells=Array.from({length:count},()=>({pieces:[]})),samples=new Array(count);
    // Fill from the centre first so a crowded edge can't starve nearby tufts.
    const order=[],radius=k=>(k%size-half+.5)**2+(floor(k/size)-half+.5)**2;
    for(let k=0;k<count-size;k++)if(k%size!==size-1&&radius(k)<49)order.push(k);
    order.sort((a,b)=>radius(a)-radius(b));
    const atlas=brush(T,season),mask=night||low?null:canopy(T);
    function attribute(geometry,name,Type,n,length){
      const data=new Type(new Float32Array(n*length),n);
      data.setUsage(T.DynamicDrawUsage);geometry.setAttribute(name,data);return data;
    }
    function attach(name,geometry,material){
      const m=new T.Mesh(geometry,material);
      m.name=name;m.visible=false;m.frustumCulled=false;scene.add(m);return m;
    }
    const gi=new T.InstancedBufferGeometry();
    gi.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3));
    gi.setIndex([0,1,2,0,2,3]);
    const anchor=attribute(gi,'anchor',T.InstancedBufferAttribute,4,cap);
    const shape=attribute(gi,'shape',T.InstancedBufferAttribute,4,cap);
    const grade=attribute(gi,'grade',T.InstancedBufferAttribute,2,cap);
    const verge=attach('FieldAir · verge',gi,vergeMaterial(T,time,atlas,night,motion));
    const geo=new T.BufferGeometry();
    const pos=attribute(geo,'position',T.BufferAttribute,3,count);
    const cover=attribute(geo,'cover',T.BufferAttribute,2,count);
    geo.setIndex(new T.BufferAttribute(new Uint16Array(count*6),1).setUsage(T.DynamicDrawUsage));
    const light=mask&&attach('FieldAir · light',geo,lightMaterial(T,time,mask,season===3));
    if(light)light.renderOrder=-4;
    let centerX,centerZ,eyeY,next=0,foliage=0,shore=0;
    // A toroidal cache. One 2 m stride replaces a single row. Rotating,
    // focusing and waiting in place make no new ground queries.
    // The route index can yield one trunk in several adjacent buckets.
    // Deduplicate once per stride instead of querying it per vertex.
    const trunks=new Set();
    function sample(cell,i,j){
      const x=i*step+1,z=j*step;
      cell.i=i;cell.j=j;cell.x=x;cell.z=z;
      cell.y=walkable(x,z)?floorAt(x,z):NaN;
      cell.tree=0;cell.bank=0;cell.soil=false;cell.ready=false;
      if(!Number.isFinite(cell.y))return;
      const kind=surface(x,z),distance=bank(x,z);
      if(distance<0&&kind!=='wood'){cell.y=NaN;return}
      cell.bank=clamp(1-max(0,distance)/6);
      cell.soil=kind==='grass'&&distance>.6;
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
    function detail(a,b,c,d){
      a.ready=true;a.flat=false;
      const hi=max(a.y,b.y,c.y,d.y),lo=min(a.y,b.y,c.y,d.y);
      // Test continuity, not just absolute rise. A plaza or lakeside path
      // can climb several centimetres per metre while remaining planar.
      if(!(hi-lo<.39)||abs(a.y+d.y-b.y-c.y)>.049)return;
      const x=a.x+1,z=a.z+1;
      if(!walkable(x,z))return;
      if(hi-lo>.09&&abs(floorAt(x,z)-(b.y+c.y)*.5)>.032)return;
      a.flat=true;
      const r=random(Math.imul(a.i,2654435761)^Math.imul(a.j,1597334677));
      const trees=(a.tree+b.tree+c.tree+d.tree)*.25;
      const pieces=a.pieces;pieces.length=0;
      if(season!==3&&a.soil&&b.soil&&c.soil&&d.soil&&max(trees,a.bank)>.18){
        const u=x-.47+r()*.94,v=z-.47+r()*.94;
        if(walkable(u,v)&&surface(u,v)==='grass'){
          const h=floorAt(u,v),angle=PI*r(),width=.66+.75*r();
          if(h>=lo-.03&&h<=hi+.03)for(let j=0;j<2;j++)
            pieces.push(u,h-.027,v,4+floor(r()**1.9*4),width,width*(.24+r()*.2),angle+j*1.57,r());
        }
      }
      if(!low&&!night&&!reduced&&season!==3&&trees>.39&&r()<(season===2?.57:.34)){
        pieces.push(x,(a.y+d.y)*.5,z,8,season===0?.084:.11+.075*r(),2.3+2*r(),r()*PI*2,r());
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
        if(o.bark||o.crown||o.r>.095&&o.r<.72&&Number.isFinite(o.top))trunks.add(o);
        return false;
      });
      let index=0,instances=0;
      for(let a=0;a<count;a++){
        const i=cx-half+a%size,j=cz-half+floor(a/size);
        const cell=cells[(i%size+size)%size+size*((j%size+size)%size)];
        if(reset||cell.i!==i||cell.j!==j)sample(cell,i,j);
        samples[a]=cell;
        pos.setXYZ(a,cell.x,Number.isFinite(cell.y)?cell.y+.015:0,cell.z);
        cover.setXY(a,cell.tree,cell.bank);
      }
      const mid=samples[(count-1)/2];
      foliage=mid.tree;shore=mid.bank;
      for(const k of order){
        const a=samples[k],b=samples[k+1],c=samples[k+size],d=samples[k+size+1];
        if(!a.ready)detail(a,b,c,d);
        if(!a.flat)continue;
        if(light&&a.tree+b.tree+c.tree+d.tree+a.bank+b.bank+c.bank+d.bank>.01){
          const idx=geo.index.array;
          idx[index++]=k;idx[index++]=k+size;idx[index++]=k+1;
          idx[index++]=k+1;idx[index++]=k+size;idx[index++]=k+size+1;
        }
        const p=a.pieces;
        for(let i=0;i<p.length&&instances<cap;i+=8){
          anchor.setXYZW(instances,p[i],p[i+1],p[i+2],p[i+3]);
          shape.setXYZW(instances,p[i+4],p[i+5],p[i+6],p[i+7]);
          grade.setXY(instances,(b.y+d.y-a.y-c.y)*.25,(c.y+d.y-a.y-b.y)*.25);
          instances++;
        }
      }
      gi.instanceCount=instances;verge.visible=instances>0;
      grade.needsUpdate=shape.needsUpdate=anchor.needsUpdate=true;
      if(light){
        geo.setDrawRange(0,index);
        pos.needsUpdate=cover.needsUpdate=geo.index.needsUpdate=true;
      }
    }
    function tick(cam,t,capture,sound,lightweight=low){
      const cx=floor(cam.x/step),cz=Math.round(cam.z/step);
      if(cx!==centerX||cz!==centerZ||abs(cam.y-eyeY)>1.8)refresh(cx,cz,cam.y);
      if(light)light.visible=!lightweight&&geo.drawRange.count>0;
      time.value=reduced?0:t;
      motion.value=reduced||low||lightweight?0:clamp((140-cam.mm)/78);
      if(!capture&&(t>=next||t<next-.201)){
        next=t+.2;
        sound?.breeze?.(gust(cam.x,cam.z,t),foliage,shore,night);
      }
    }
    function dispose(){
      for(const mesh of [light,verge])if(mesh){
        mesh.removeFromParent();mesh.material.dispose();mesh.geometry.dispose();
      }
      atlas.dispose();mask?.dispose();
    }
    return {tick,dispose};
  }
  return {create,gust};
})();
