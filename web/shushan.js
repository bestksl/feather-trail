// A walkable interpretation of the mountain, not a georeferenced hiking map.
// Metres, +X east and -Z north. Routes, terrain, plants and map use one surface.
const Shushan=(()=>{
  const T=THREE,V=T.Vector3,{abs,min,max,sin,cos,hypot}=Math;
  const path=z=>1.72*sin((z-12)*.129);
  const bank=z=>15.5+1.12*sin(z*.21)+.67*cos(z*.34);
  const floor=(x,z)=>.095*max(0,8-x)*(.72+.24*cos(.1*z))
    +.156*max(0,-z-5)*min(1,max(0,(11-x)/12))-.57*max(0,x-bank(z)+.49);
  const walkable=(x,z)=>x>-36&&x<bank(z)-.6&&abs(z)<36;
  const board=(x,z)=>abs(x-12)<1.19&&abs(z-4)<9;
  const spur=x=>3+x*.92+1.65*sin(x*.35);
  const trail=(x,z)=>min(abs(x-path(z)),x<12&&x>-20?abs(z-spur(x))*.95+.36:100);
  const stations=[
    {name:'环山路',x:0,z:16,yaw:0,pitch:-.012,day:'沿倒木找仙八色鸫，枝梢上有银喉长尾山雀。',night:'顺着低沉的叫声，在路旁横枝上寻找领角鸮。'},
    {name:'火山瀑',x:-13,z:spur(-13),yaw:-.66,pitch:.14,day:'在玄武岩缝隙和林下落叶间找灰翅鸫。',night:'留心岩坡旁的矮枝，寻找圆头的斑头鸺鹠。'},
    {name:'蜀峰湾',x:11.75,z:11,yaw:.43,pitch:-.09,day:'沿栈道看水边的木桩，找亮蓝色的普通翠鸟。',night:'从木栏望向浅水区，留意夜鹭的白色脸颊。'}
  ];
  const zone=(x,z)=>x>8?2:x<-9&&z<1?1:0;
  let anchors;
  function spots(id){
    if(id===18)return anchors.low;
    if(id===20||id===22)return anchors.rock;
    if(id===0||id===1||id===29)return anchors.bank;
    if(id===28||id===11)return anchors.hill;
    return anchors.tree;
  }
  const resources=['mountsky','bough','shushan-detail','leaves-small','moss-small'];
  function create(scene,images,night,season=1){
    const spring=season===0,summer=season===1,autumn=season===2,winter=season===3;
    const obstacles=[],occluders=[],owned=[],mobile=matchMedia('(pointer:coarse)').matches;
    let seed=428171;
    const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    function texture(key){
      const tex=new T.Texture(typeof key==='string'?images[key]:key);tex.colorSpace=T.SRGBColorSpace;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=mobile?2:4;tex.needsUpdate=true;owned.push(tex);return tex;
    }
    // Keep the four photographic materials in one small transfer. Isolate each
    // quadrant before making mipmaps, so distant stone never bleeds into bark.
    const atlas=images['shushan-detail'];
    function swatch(x,y){
      const sheet=document.createElement('canvas'),n=atlas.width/2;
      sheet.width=sheet.height=n-6;
      sheet.getContext('2d').drawImage(atlas,x*n+3,y*n+3,n-6,n-6,0,0,n-6,n-6);
      const map=texture(sheet);
      map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
      return map;
    }
    const bark=swatch(0,0),basalt=swatch(1,0),litter=swatch(0,1),soil=swatch(1,1);
    const sky=texture('mountsky'),moss=texture('moss-small');
    sky.wrapS=sky.wrapT=T.ClampToEdgeWrapping;
    const sun=new T.DirectionalLight(night?0xbad8ff:[0xffeed6,0xffe6a8,0xffc276,0xfff3e6][season],night?1.22:winter?2.25:3.6);
    sun.position.set(29,32,-28);sun.target.position.set(-6,0,0);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1024:2048);
    Object.assign(sun.shadow.camera,{left:-42,right:42,top:34,bottom:-34,near:1,far:110});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00018;sun.shadow.normalBias=.028;
    scene.add(sun,sun.target,new T.HemisphereLight(night?0x92b0e4:0xe2efff,night?0x384862:0x9d956d,night?1.16:winter?1.9:1.72));
    scene.fog=new T.FogExp2(night?0x213b58:[0xa0b9b3,0x90aba7,0xd3ae88,0xb6cfe4][season],night?.023:winter?.020:.014);
    const uniforms={season:{value:season},sky:{value:sky},time:{value:0},night:{value:night},strength:{value:1}};
    const common=`
      varying vec3 ray;
      uniform int season;
      uniform sampler2D sky;
      uniform bool night;
      uniform float time;
      // The sunset and cool ends of this landscape do not tile. Overlap
      // just the southern sector, with continuous coordinates across +/-pi
      // so the texture filter never treats a pixel as a whole panorama.
      vec3 panorama(vec2 uv){
        float s=fract(uv.x+.5)-.5;
        // A narrower blend near the tree line keeps the buildings sharp.
        float width=mix(.026,.075,smoothstep(.02,.15,abs(uv.y-.36)));
        float edge=abs(s);
        float tail=max(width-edge,0.);
        float inset=.25*tail*tail/width;
        // Keep both lookups continuous at north too. Sampling inside a
        // varying branch can leave one-pixel mip lines at either boundary.
        float opposite=edge*smoothstep(.1,.48,edge);
        float west=1.-max(-s,opposite)-inset;
        float east=max(s,opposite)+inset;
        vec3 dusk=texture2D(sky,vec2(west,uv.y)).rgb;
        vec3 haze=texture2D(sky,vec2(east,uv.y)).rgb;
        return mix(dusk,haze,smoothstep(-width,width,s));
      }
      vec3 sampleSky(vec3 d,vec2 wave){
        float a=atan(d.x,-d.z);
        vec2 uv=vec2(.5+.159154943*a,.36+.79*asin(clamp(d.y,-1.,1.)))+wave;
        vec3 c=panorama(vec2(uv.x,clamp(uv.y,.03,.998)));
        c=mix(c,vec3(.125,.34,.57),smoothstep(.78,1.19,uv.y));
        if(season>=2){
          float y=dot(c,vec3(.28,.58,.14));
          // Apply the same palette to the far foliage and its reflection.
          float woods=(1.-smoothstep(.48,.62,uv.y))*smoothstep(-.036,.025,c.g-c.b);
          vec3 ochre=vec3(1.88,.77,.21)*y;
          vec3 frost=vec3(.79,.89,1.)*pow(y,.62);
          c=mix(c,season==2?ochre:frost,woods*.91);
        }
        if(!night){
          // The far side of the bay recedes into blue air, including its
          // reflection. Keep the pink sky where it meets the treetops.
          float fog=1.-smoothstep(.38,.64,uv.y);
          c=mix(c,season==2?vec3(.47,.37,.27):vec3(.31,.41,.47),.19*fog);
        }
        if(night){
          float h=max(0.,d.y);
          c=vec3(.035,.092,.202)*dot(c,vec3(.24,.6,.16))*(1.-smoothstep(.11,.8,h)*.8);
          vec3 axis=normalize(vec3(.44,.31,-1.));
          float m=distance(d,axis);
          // A moon path on the water, broken up by capillary waves.
          if(d.y<0.){
            vec2 q=vec2(d.x-axis.x+wave.y*2.,d.y+axis.y);
            c+=vec3(.17,.25,.34)*exp(-abs(q.x)*63.-abs(q.y)*9.);
          }
          c+=vec3(.18,.29,.41)*exp(-m*14.)+vec3(1.,.96,.8)*(1.-smoothstep(.029,.031,m));
          vec2 p=floor(vec2(a,h)*360.);
          float s=fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);
          c+=smoothstep(.996,1.,s)*smoothstep(.14,.5,h)*.55;
        }
        return c;
      }`;
    const vertexShader='varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}';
    const box=new T.BoxGeometry(4,4,4);
    function shell(shader,order){
      const mesh=new T.Mesh(box,new T.ShaderMaterial({side:T.BackSide,uniforms,vertexShader,
        transparent:order>0,depthWrite:false,depthTest:false,fragmentShader:common+shader}));
      mesh.renderOrder=order;mesh.frustumCulled=false;scene.add(mesh);
    }
    shell(`void main(){gl_FragColor=vec4(sampleSky(normalize(ray),vec2(0.)),1.);
       #include <colorspace_fragment>
    }`,-99);
    if(!night)shell(`
      uniform float strength;
      void main(){
        vec3 d=normalize(ray);
        vec3 axis=normalize(vec3(.45,.411,-1.));
        vec2 p=vec2(dot(d,vec3(.912,0.,.41)),d.y-axis.y);
        float r=distance(d,axis);
        if(r>.81)discard;
        float a=atan(p.y,p.x);
        float bands=pow(.5+.5*sin(a*17.+sin(a*9.)*1.7),4.)+.36*pow(.5+.5*sin(a*56.),5.);
        float glare=.38*exp(-r*5.5)+.46*exp(-r*24.)+.65*exp(-r*66.);
        float shaft=bands*.116*(1.-smoothstep(.0,.77,r))*(1.-smoothstep(-.24,.08,p.y));
        gl_FragColor=vec4(1.,.78,.36,min(.91,strength*(glare+shaft)));
        #include <colorspace_fragment>
      }`,10);
    const water=new T.Mesh(new T.PlaneGeometry(128,192),new T.ShaderMaterial({
      uniforms,vertexShader:`varying vec3 ray;void main(){vec4 p=modelMatrix*vec4(position,1.);ray=p.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader:common+`
        void main(){
          vec2 p=ray.xz+cameraPosition.xz;
          float a=sin(8.*p.x+sin(p.y*5.+time)+time*.82);
          float b=sin(p.x*16.2+sin(p.y*2.54+time*.79+a*.8));
          float c=sin(p.x*23.+b*1.31+p.y*.34+time*1.56);
          vec3 d=normalize(ray);
          vec2 wave=vec2(.001*b,.004*(a+b+c))*(1.-smoothstep(8.,39.,length(ray)));
          vec3 color=sampleSky(d,wave);
          color=mix(color,night?vec3(.01,.046,.068):vec3(.065,.21,.17),smoothstep(.05,.54,-d.y)*.71);
          color+=smoothstep(1.98,2.87,a+b+c)*(night?.026:.068)*vec3(1.,.9,.67);
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`}));
    water.rotation.x=-Math.PI/2;water.position.set(72,-.24,0);scene.add(water);

    // Sample the rolling slope and path in metres. The shoreline shares the
    // collision function, so the ground dips below water only outside the path.
    const g=new T.PlaneGeometry(76,120,152,240);g.rotateX(-Math.PI/2);g.translate(-18,0,0);
    const pos=g.attributes.position,colors=[];
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      pos.setY(i,floor(x,z));
      colors.push(min(1,trail(x,z)/2.8),min(1,max(0,bank(z)-x)/2),rnd());
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({map:soil,vertexColors:true});
    mat.onBeforeCompile=s=>{
      s.uniforms.moss={value:moss};s.uniforms.duff={value:litter};s.uniforms.season=uniforms.season;
      s.vertexShader='varying vec2 coord;attribute float shade;varying float contact;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoord=position.xz;contact=shade;');
      s.fragmentShader='varying vec2 coord;varying float contact;uniform sampler2D moss,duff;uniform int season;\n'+s.fragmentShader.replace('#include <color_fragment>','').replace('#include <map_fragment>',`
        vec2 p=coord;
        vec2 uv=p*.46+.034*vec2(sin(p.y*1.6),cos(p.x*1.7));
        vec3 soil=texture2D(map,uv).rgb;
        vec3 leaf=texture2D(duff,mat2(.81,-.59,.59,.81)*uv).rgb;
        vec3 mossy=texture2D(moss,p.yx*.24).rgb;
        float grain=vColor.b*.23+.085*sin(p.x*4.4+p.y*2.7)+.075*cos(p.y*5.);
        float green=smoothstep(.13,.29,mossy.g*1.4-.47*mossy.r+grain*.46);
        float shore=smoothstep(.04,.71,vColor.g);
        float edge=smoothstep(.42,.71,vColor.r+grain*.72+leaf.r*.35)*shore;
        float shaftLight=.5+.2*sin(p.x*.95+p.y*1.2)+.24*sin(p.y*.68+sin(p.x*1.03)*4.);
        float sun=smoothstep(.34,.81,shaftLight+.14*grain+.55*(mossy.g-.17));
        vec3 earth=soil*vec3(.64,.74,.80)*(.58+.45*shore);
        vec3 floorColor=mix(earth,mix(leaf*vec3(.82,.99,.82),mossy*vec3(.48,.9,.42),green*.88),edge);
        float light=(.61+sun*.66)*contact;
        if(season==2){
          vec3 fallen=leaf*vec3(1.34,.87,.31)+vec3(.031,.009,.001);
          floorColor=mix(floorColor,fallen,edge*.89);
        }
        if(season==3){
          vec3 snow=vec3(.61,.74,.88)*(.74+.18*vColor.b+.31*mossy.g+.17*leaf.r);
          float snowLine=vColor.r+.16*vColor.b+.12*sin(1.3*p.y+.4*p.x)+.22*leaf.r+.1*grain;
          float amount=smoothstep(.244,.75,snowLine);
          floorColor=mix(floorColor*vec3(.92,.96,1.14),snow,amount);
          light=(.78+.23*shaftLight)*(.66+.34*contact);
        }
        diffuseColor.rgb*=floorColor*light;
      `);
    };
    const ground=new T.Mesh(g,mat);ground.receiveShadow=true;scene.add(ground);
    const ridge=Ridge.build(scene,images,night,obstacles,occluders,{basalt,bark,season});
    const tree=[],hill=[];
    anchors={...ridge,tree,hill};
    const trunks=[],crowns=[],blooms=[],ferns=[],reeds=[],flowers=[];
    // Decorative growth has its own stream, separate from bird anchors.
    let detailSeed=55321;
    const detail=()=>((detailSeed=(Math.imul(1664525,detailSeed)+1013904223)>>>0)/4294967296);
    const twigs=[],leaves=[];
    const dummy=new T.Object3D(),up=new V(0,1,0);
    function add(list,x,y,z,w,h,d,pitch,yaw,roll,tone=1){
      if(!list)return;
      dummy.position.set(x,y,z);dummy.rotation.set(pitch,yaw,roll,'YXZ');dummy.scale.set(w,h,d);
      dummy.updateMatrix();list.push([dummy.matrix.clone(),tone]);
    }
    function branch(a,b,r,tone=.65+rnd()*.48,target=trunks){
      dummy.position.copy(a).lerp(b,.5);
      dummy.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize());
      dummy.scale.set(r,a.distanceTo(b)+.01,r);dummy.updateMatrix();target.push([dummy.matrix.clone(),tone]);
    }
    function bush(x,y,z,r,n,flowering=false,bare=false){
      for(let k=0;k<n;k++){
        const a=rnd()*6.283;
        add(bare?null:flowering?blooms:crowns,x+r*.16*cos(a),y-.18*r,z+r*.16*sin(a),r*(.91+rnd()*.55),r*(.62+.44*rnd()),1,-.33-rnd()*.93,a,rnd()*.7-.35,.51+rnd()*.76);
      }
    }
    // The horizontal tangent at each landing keeps both feet on the same
    // continuous surface. A tapered ring mesh avoids a seam exactly at the
    // feet when the rest of the tree is made from instanced cylinders.
    const limbs={p:[],uv:[],ix:[]};
    function perchLimb(pivot,knot,seat,tip){
      const axis=seat.clone().sub(knot);axis.y=0;axis.normalize();
      const heel=seat.clone().addScaledVector(axis,-.19);heel.y-=.004;
      const toe=seat.clone().addScaledVector(axis,.18);toe.y+=.003;
      const path=new T.CatmullRomCurve3([pivot,knot,heel,seat,toe,tip]).getPoints(20);
      const sizes=[.113,.073,.043,.039,.036,.014],sides=12;
      // Consume the same three seed values as the former three cylinders.
      const phase=rnd()*6.28,roll=rnd()*6.28;let drift=rnd();
      for(let i=0;i<path.length;i++){
        const p=path[i],prev=path[max(0,i-1)],next=path[min(20,i+1)];
        const forward=next.clone().sub(prev).normalize();
        const side=new V().crossVectors(up,forward).normalize();
        const crown=new V().crossVectors(forward,side);
        const n=min(4,i>>2),r=sizes[n]+(sizes[n+1]-sizes[n])*(i/4-n);
        drift+=p.distanceTo(prev)*2.25;
        for(let j=0;j<=sides;j++){
          const a=Math.PI*2*j/sides;
          const radius=r*(1+.029*sin(phase+5*a+.16*i)+.018*cos(roll+3*a-.11*i));
          const v=p.clone().addScaledVector(side,radius*cos(a)).addScaledVector(crown,radius*sin(a));
          const k=limbs.p.length/3;
          limbs.p.push(v.x,v.y,v.z);limbs.uv.push(j/sides,drift);
          if(i&&j)limbs.ix.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1);
        }
      }
    }
    // Two small sprays leave a clear landing area either side of the feet.
    // Slim, folded blades pick up sky light even in a close side view.
    function spray(start,axis,direction){
      const off=new V(axis.z,0,-axis.x);
      const side=detail()<.5?-1:1;
      let fork=start;
      for(let n=0;n<4;n++){
        const next=fork.clone().addScaledVector(axis,.061+.055*detail()).addScaledVector(off,side*(.035+detail()*.06));
        next.y+=direction*(.034+detail()*.058);
        branch(fork,next,.012-.002*n,.86,twigs);
        const wing=side*(n%2?1:-1);
        const tip=next.clone().addScaledVector(off,.095*wing).addScaledVector(axis,.035);
        tip.y+=.04*direction;
        branch(next,tip,.004,.78,twigs);
        if(!winter)for(let i=0;i<4;i++){
          const p=i===1?next:tip,size=.085+detail()*.105;
          add(leaves,p.x,p.y,p.z,size*(.32+.2*detail()),size,size,
            -.26-detail()*1.65,2.39*i+n,.25-detail()*.5,.65+.93*detail());
        }
        fork=next;
      }
    }
    function grow(x,z,h,r,seat){
      const y=floor(x,z),base=new V(x,y-.22,z);
      const mid=new V(x+(rnd()-.5)*.48,y+h*.45,z+(rnd()-.5)*.5);
      const top=new V(mid.x+rnd()-.5,y+h*.87,mid.z+rnd()-.5);
      const deep=hypot(x,z)>38;
      const deciduous=sin(x*1.67+z*3.9)>.08||!!seat;
      const flowering=spring&&deciduous&&(abs(x)>4&&x<0||cos(x*1.5+z)>.15);
      branch(base,mid,r);branch(mid,top,r*.63);
      obstacles.push({x,z,r:r*1.14});
      for(let j=0;j<(deep?3:6);j++){
        const a=j*2.39+x+z,s=h*(.13+.16*rnd()),p=mid.clone().lerp(top,rnd()*.88);
        const q=p.clone().add(new V(cos(a)*s,h*(.1+.2*rnd()),sin(a)*s));
        const joint=p.clone().lerp(q,.57);joint.y-=.25;
        branch(p,joint,r*.46);branch(joint,q,r*.27);
        // Sample every crown before suppressing winter leaves. This keeps
        // tree placement and the route clearances the same in every season.
        bush(q.x,q.y,q.z,h*(.31+.14*rnd()),deep?2:3,flowering,winter&&deciduous);
        if(winter&&deciduous){
          // Fine winter branching is geometry, extending the exposed limbs.
          const tip=q.clone().add(new V(.5*cos(a),h*.078,.56*sin(a)));
          branch(q,tip,.026,.8);
          branch(q,tip.clone().add(new V(.45,.09,.36)),.019,.8);
          branch(joint,q.clone().add(new V(-.68,.22,.54)),.02,.8);
        }
      }
      if(!winter||!deciduous)bush(top.x,top.y,top.z,h*.46,4,flowering);
      if(seat){
        const [px,pz,height,slope]=seat;
        const end=new V(px,floor(px,pz)+height-.039,pz);
        const pivot=base.clone().lerp(mid,.42);pivot.y=end.y-.47;
        const knot=pivot.clone().lerp(end,.4);knot.y+=.17;
        const tip=end.clone().add(end.clone().sub(knot).multiplyScalar(.5));tip.y+=.18;
        perchLimb(pivot,knot,end,tip);
        const axis=tip.clone().sub(end).normalize();
        spray(tip,axis,1);
        spray(knot.clone().lerp(end,.15),axis.clone().negate(),-1);
        // Keep the seed progression, replacing the tiny flat crown at each tip.
        bush(tip.x,tip.y+.06,tip.z,.55,2,false,true);
        (slope?hill:tree).push([px,end.y+.039,pz]);
      }
    }
    // Strong silhouettes on either side of the first sightline. Branch ends
    // are permanent anchors, independent of device-dependent foliage density.
    for(const [x,z,px,pz,h,m] of [
      [5.5,5.6,2.5,5.95,2.39],[-5.9,3,-3.25,3.3,2.02],
      [-5.4,12.4,-3.81,11.6,2.78],[5.7,17.2,3.9,16.4,2.66],
      [-4.9,-4,-2.32,-3.7,1.92],[4.4,-9,2.1,-8.2,2.62],
      [-7,23,-4.4,22,3.3],[6.65,-20,4.22,-19.2,2.53],
      [-8.5,-14,-6.3,-13,2.68],[5.2,27.2,3.97,26.3,1.8],
      [-11,7,-9.25,7.51,2.31],[-15,21,-13.3,19.46,2.8],
      [-14.84,-16.6,-16.7,-16,1.9,1],[-25,-13,-22.9,-12.6,2.5,1],
      [-11.9,-5.1,-10.5,-3.7,1.71,1],[-15.2,-24,-17.38,-23,2.5,1],
      [-26,-25,-24.3,-24.6,2.2,1],[-28,-4,-25.4,-5,2.5,1],
      [-8.4,-22.4,-10.9,-21.4,2.54,1]
    ])grow(x,z,8+rnd()*4,.22+.21*rnd(),[px,pz,h,m]);
    for(let j=0;j<435;j++){
      const x=rnd()*56-44,z=rnd()*88-44;
      if(trail(x,z)<2.38||x>9||abs(x-1)<4.8&&z<18||abs(x)<7&&abs(z-10)<7||
        abs(x+20)<5&&abs(z+19)<10||obstacles.some(o=>hypot(o.x-x,o.z-z)<2.6+o.r))continue;
      grow(x,z,6.6+rnd()*8.2,.14+.29*rnd());
    }
    // Hide the far terrain edge behind a broken line of forest, including
    // the opposite banks. Keep the summit tower visible over the low crowns.
    for(let j=0;j<105;j++){
      const x=-48+rnd()*62,z=j%2?40+rnd()*14:-40-rnd()*14;
      if(x>bank(z)-1)continue;
      const k=4.6+rnd()*6;
      bush(x,floor(x,z)-.36,z,k,4);
    }
    for(let j=0;j<55;j++){
      const z=-53+rnd()*100;
      bush(-39-rnd()*9,floor(-39,z)-.24,z,4+rnd()*6,3);
    }
    for(let j=0;j<(mobile?900:1530);j++){
      const x=rnd()*52-38,z=rnd()*78-39;
      if(x>10||trail(x,z)<1.51||abs(x-3)<1.4&&abs(z-10)<1.6||
          abs(x+2.6)<2.28&&abs(z-8)<1.8||abs(x+20)<4&&abs(z+19)<9)continue;
      const size=.64+rnd()**2*1.5;
      if(size>1.65&&abs(x)>5)bush(x,floor(x,z),z,size,3);
      else add(ferns,x,floor(x,z)-.02,z,size,size,size,0,rnd()*6.28,0,.61+rnd()*.65);
    }
    for(let j=0;j<(mobile?182:320);j++){
      const z=-36+rnd()*72,x=path(z)+(j%2?-1:1)*(1.8+rnd()*2.8);
      if(trail(x,z)<1.49||abs(z-8)<1.1&&x<0||abs(z-10)<.9&&x>0)continue;
      const sz=1.09+rnd()*1.35;
      add(ferns,x,floor(x,z)-.02,z,sz,sz,sz,0,rnd()*6.28,0,.8+rnd()*.45);
    }
    // Narrow riparian bands follow the bends of the bay. Keep a break
    // around the pier so reeds never cover a bird on the rail.
    for(let j=0;j<130;j++){
      const z=rnd()*78-39;
      if(z>-7&&z<16)continue;
      const x=bank(z)-.9-rnd()*1.48;
      if(rnd()<.22)bush(x,floor(x,z),z,1+rnd(),3);
      else add(ferns,x,floor(x,z),z,2,2,2,0,rnd()*6.28,0,.8);
    }
    for(let j=0;j<(mobile?5600:13900);j++){
      const z=rnd()*80-40,shore=j%3===0;
      const x=shore?bank(z)+rnd()*.85-.59:rnd()*46-36;
      if(!shore&&trail(x,z)<1.24+rnd()*.53)continue;
      const h=shore?.22+(.53+.38*cos(z*1.45))*rnd():.06+.26*rnd();
      add(reeds,x,floor(x,z)+h*.37,z,.008+rnd()*.013,h,.012,rnd()*.86-.43,rnd()*6.,rnd()-.5,.64+rnd()*.72);
      if(!shore&&rnd()<.052)add(flowers,x,floor(x,z)+h*.84,z,.018,.013,.018,0,rnd()*6,0);
    }
    // Broken, layered shrubs beyond the path. Each card is anchored at the
    // woody base of the cutout. Keep the waterfall, rail and perches clear.
    const protectedSeats=[...tree,...hill,...ridge.low,...ridge.bank,...ridge.rock];
    const lines=stations.flatMap(p=>protectedSeats.map(([x,,z])=>{
      const dx=x-p.x,dz=z-p.z;
      return {p,dx,dz,l:dx*dx+dz*dz};
    }).filter(line=>line.l<16*16));
    function clearSight(x,z,r){
      for(const {p,dx,dz,l} of lines){
        const a=x-p.x,b=z-p.z,t=max(0,min(1,(a*dx+b*dz)/l));
        if((a-t*dx)**2+(b-t*dz)**2<r*r)return false;
      }
      return true;
    }
    for(let i=0;i<(mobile?225:366);i++){
      const x=detail()*48-38,z=detail()*82-41;
      if(trail(x,z)<3||abs(x-1)<6&&z>-25&&z<18||abs(x+20)<5&&abs(z+19)<11)continue;
      if(protectedSeats.some(([a,,b])=>(a-x)**2+(b-z)**2<6.25))continue;
      const size=(.85+detail()**2*3.3)*(winter?.66:1);
      if(!clearSight(x,z,size*.92+.55))continue;
      for(let j=0;j<2;j++)
        add(crowns,x,floor(x,z)-.2*size,z,size*1.26,size,1,-.13-detail()*.21,detail()*3+j*1.5,detail()*.42-.21,.64+.55*detail());
    }
    // Use a mixture of fern rosettes and young woody plants. This also
    // avoids drawing 784 triangles per tiny fern in the background.
    const fronds=[];
    for(const item of ferns){
      const p=item[0].elements;
      if(detail()<(mobile?.52:.65)||!clearSight(p[12],p[14],1.12))fronds.push(item);
      else if(!winter)add(crowns,p[12],p[13]-.11,p[14],p[5]*.68,p[5]*.59,1,-.36,detail()*6.28,.2-detail()*.4,.7+detail()*.57);
    }
    function batch(data,geometry,material,cast=false){
      const mesh=new T.InstancedMesh(geometry,material,data.length);
      data.forEach(([m,f],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(f,f,f))});
      mesh.castShadow=cast;mesh.receiveShadow=true;scene.add(mesh);return mesh;
    }
    // Keep a shared mesh and texture per plant species, but let the
    // renderer and the AF ray reject entire cells beyond the current view.
    function tiles(list,span,geometry,material,cast=false){
      const cells=new Map();
      for(const item of list){
        const p=item[0].elements,key=100*Math.floor(p[12]/span)+Math.floor(p[14]/span);
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(item);
      }
      return Array.from(cells.values(),data=>batch(data,geometry,material,cast));
    }

    // Bake the soft contact from trees, the log, rocks and rail into the
    // terrain once. Evaluate only the tiny grid neighbourhood of each base.
    const ambient=new Float32Array(pos.count).fill(1);
    for(const {x,z,r} of obstacles){
      const span=.39+r*2,ix=Math.round((x+56)*2),iz=Math.round((z+60)*2);
      const k=Math.ceil(span*2);
      for(let b=max(0,iz-k);b<=min(240,iz+k);b++)for(let a=max(0,ix-k);a<=min(152,ix+k);a++){
        const u=b*153+a,dx=pos.getX(u)-x,dz=pos.getZ(u)-z;
        ambient[u]=min(ambient[u],.38+.62*min(1,(dx*dx+dz*dz)/(span*span)));
      }
    }
    g.setAttribute('shade',new T.BufferAttribute(ambient,1));
    const cylinder=new T.CylinderGeometry(.62,1,1,8,1,true);
    cylinder.attributes.uv.array.forEach((v,i,a)=>{if(i%2)a[i]*=2.75});
    const wood=new T.MeshLambertMaterial({map:bark,color:0xd1c8b6});
    const trees=tiles(trunks,15,cylinder,wood,true);
    const branches=new T.BufferGeometry();
    branches.setAttribute('position',new T.Float32BufferAttribute(limbs.p,3));
    branches.setAttribute('uv',new T.Float32BufferAttribute(limbs.uv,2));
    branches.setIndex(limbs.ix);branches.computeVertexNormals();
    const seats=new T.Mesh(branches,wood);
    seats.castShadow=seats.receiveShadow=true;
    scene.add(seats);occluders.push(...trees,seats);
    batch(twigs,cylinder,wood);
    if(leaves.length){
      const blade=new T.BufferGeometry();
      blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.4,.26,.03,0,.41,.075,.45,.26,.03,-.35,.65,-.04,.31,.65,-.04,0,1,-.13],3));
      const vein=[.35,.62,1.61,.73,.78,.9,1.47];
      blade.setAttribute('color',new T.Float32BufferAttribute(vein.flatMap(f=>[f,f,f*.78]),3));
      blade.setIndex([0,2,1,0,3,2,1,2,4,2,3,5,4,2,6,2,5,6]);
      blade.computeVertexNormals();
      batch(leaves,blade,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,color:autumn?0xd47d21:spring?0xa8bc54:0x799134,emissive:night?0:autumn?0x431800:0x192508}));
    }
    const leafy=new T.PlaneGeometry(1,1).translate(0,.5,0);
    const leafyMat=new T.MeshLambertMaterial({map:texture('bough'),alphaTest:.41,side:T.DoubleSide,color:0xd3e4ad});
    if(autumn||winter){
      leafyMat.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          vec4 c=texture2D(map,vMapUv);
          float l=dot(c.rgb,vec3(.28,.61,.11));
          vec3 tint=${autumn?'vec3(2.88,.26+1.1*l,.066)*l':'mix(vec3(.22,.38,.31)*l,vec3(.71,.81,.89),smoothstep(.066,.39,l))'};
          diffuseColor*=vec4(tint,c.a);
        `);
      };
    }
    tiles(crowns,21,leafy,leafyMat,true);
    if(blooms.length){
      const blossom=new T.MeshLambertMaterial({map:texture('blossom'),alphaTest:.42,side:T.DoubleSide,emissive:night?0x100913:0x622634});
      blossom.emissiveMap=blossom.map;
      tiles(blooms,21,new T.PlaneGeometry(1.25,.81).translate(0,.405,0),blossom,true);
    }
    if(!winter)tiles(fronds,10,Woodland.shape(2),new T.MeshLambertMaterial({map:texture('leaves-small'),side:T.DoubleSide,alphaTest:.46,color:autumn?0xffad50:0xd5e7ad}));
    // Tapered grass tufts instead of single floating spikes. Shape follows
    // the previous pitch and yaw of each shoreline or forest-floor clump.
    const grass=new T.BufferGeometry(),bladePos=[],bladeColor=[];
    for(let i=0;i<5;i++){
      const angle=i*2.4,x=cos(angle),z=sin(angle),k=1+i*.49;
      bladePos.push(x*k-z*.4,-.62,z*k+x*.4,x*k+z*.4,-.62,z*k-x*.4,x*k*2.3,.63-.1*i,z*k*2.3);
      bladeColor.push(.41,.45,.29,.41,.45,.29,1.29,1.23,.94);
    }
    grass.setAttribute('position',new T.Float32BufferAttribute(bladePos,3));
    grass.setAttribute('color',new T.Float32BufferAttribute(bladeColor,3));grass.computeVertexNormals();
    tiles(reeds,18,grass,new T.MeshLambertMaterial({vertexColors:true,color:winter?0xb0b7b2:autumn?0xd8a159:0x899744,side:T.DoubleSide}));
    if(season<2)batch(flowers,new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xffe89d}));
    // Dust in the sun or slow, independently pulsing fireflies in the shade.
    const particles=new T.BufferGeometry(),dots=[];
    for(let i=0;i<(winter?3600:summer?340:1120);i++)dots.push(rnd()*47-32,rnd()*7+.22,rnd()*68-34);
    particles.setAttribute('position',new T.Float32BufferAttribute(dots,3));
    const lights=new T.Points(particles,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
      vertexShader:`uniform int season;uniform float time;uniform bool night;varying float k;
        void main(){float f=time*.72+position.x*6.;k=pow(.5+.5*sin(f),3.);
          vec3 p=position+vec3(cos(f)*.42,.3*sin(f),.42*sin(.73*f));
          if(season!=1){
            p.y=mod(position.y-time*(season==3?.69:.49),7.);
            p.x+=.5*sin(f*.93);k=.74+.24*sin(f*2.);
          }
          vec4 eye=modelViewMatrix*vec4(p,1.);
          gl_PointSize=clamp((season!=1?48.:night?96.:33.)/max(1.,-eye.z),1.,night?15.:6.);
          gl_Position=projectionMatrix*eye;}`,
      fragmentShader:`uniform int season;uniform bool night;varying float k;
        void main(){float d=distance(gl_PointCoord,vec2(.5));
          vec3 c=season==0?vec3(1.,.62,.69):season==2?vec3(.94,.38,.02):season==3?vec3(.87,.92,1.):night?vec3(.8,1.,.24):vec3(1.,.86,.49);
          gl_FragColor=vec4(c,season==1?k*exp(-d*8.):k*(night?.43:.71)*(1.-smoothstep(.07,.47,d)));}`
    }));scene.add(lights);
    return {obstacles,occluders,setSplats:()=>0,
      tick(t,camera,reduce){
        uniforms.time.value=reduce?0:t;lights.visible=!reduce;
        uniforms.strength.value=camera.zoom>1.2?.26:1.;
      },
      dispose(){ridge.dispose?.();owned.forEach(t=>t.dispose());anchors=null}};
  }
  const perches=()=>anchors.tree;
  return {create,path,spur,bank,board,trail,floor,walkable,perches,spots,stations,zone,resources};
})();
