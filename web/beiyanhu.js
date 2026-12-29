// WGS84 origin 31.814 N 117.147 E. X east, -Z north. One unit is a metre.
// Survey data is split out so it can be regenerated without moving gameplay code.
const Beiyan=(()=>{
  const G=BeiyanGeo,{hypot,sin,cos,atan2,PI}=Math;
  const grade=.78,edges=[...G.pools,...G.islands],ring=G.paths[0];
  // Access spurs and viewing decks are reconstructions, separate from surveyed ways.
  const spurs=[
    [[-319,365],[-306,348]],
    [ring[164],[-428,-163],[-379,-156],[-356,-140]],
    [ring[179],[-386,-495],[-310,-495]],
    [ring[51],[21,175],[-6,199],[-6,218]],
    [ring[8],[28,-769],[4,-770]],
    [ring[127],[46,558],[32,548]],
    [[-175,-950],[-168,-926]],
    [ring[138],[-569,374],[-523,514],[-388,626],[-146,728],[82,738],[108,632],ring[124]]
  ];
  const roads=G.paths.concat(spurs);
  const decks=spurs.slice(0,7).map(p=>p.at(-1));
  const peak=[2242,-2948];
  const stops=[
    ['望蜀台',decks[0],peak],['西岸芦湾',decks[1],peak],['观鸟小屋',decks[2],[-140,-510]],
    ['睡莲塘',G.paths[3][24],[-452,-764]],['北入口景观桥',decks[6],[-172,-550]],
    ['东岸栈桥',decks[4],[-130,-650]],['林间花径',ring[22],[5,-444]],
    ['半岛观景台',decks[3],[-108,333]],['三桥湿地',G.paths[8][0],[505,-101]],
    ['苇岛',G.paths[11][4],[486,30]],['东湾浅滩',ring[114],[318,234]],
    ['落日栈桥',decks[5],[-245,349]],['南岸草坪',spurs[7][3],peak],
    ['斑鸠堰河坝',ring[132],peak],['西门营地',G.paths[1][0],[-414,-62]]
  ];
  const notes=[
    '向东北看大蜀山，近处木桩等翠鸟','芦苇丛旁找小白鹭','借木窗观察湖面','贴着荷叶找黑水鸡',
    '沿步道下到北湾','向西看湖面','在树梢听鸟声','向西南看开阔水面','从三座桥穿过两座小岛',
    '看湿地浅滩','沿岸找涉禽','向西看落日','草地上找戴胜和乌鸫','向东北看电视塔','树荫下找林鸟'
  ];
  const offsets=[[-50,46],[-72,-6],[-68,0],[-63,6],[44,-16],[78,-4],[65,12],[-70,-15],
    [-78,-26],[72,21],[68,14],[24,39],[-70,14],[-85,-14],[-54,28]];
  const stations=stops.map(([name,[x,z],[u,v]],i)=>({
    name,x,z,yaw:atan2(u-x,z-v),pitch:0,day:notes[i],offset:offsets[i]
  }));
  const plan={title:'北雁湖',note:'沿湖骑行约 5.6 公里，西南岸向东北可远望大蜀山。',stations,spawn:stations[0],
    bounds:{x0:-765,z0:-1030,x1:765,z1:1010}};
  // Row buckets keep water tests cheap even for a large flock.
  function polygon(poly){
    const rows=new Map();
    for(let i=1;i<poly.length;i++){
      const [x,z]=poly[i-1],[u,v]=poly[i];
      for(let k=Math.floor(Math.min(z,v)/32);k<=Math.floor(Math.max(z,v)/32);k++){
        if(!rows.has(k))rows.set(k,[]);
        rows.get(k).push([x,z,u,v]);
      }
    }
    return (x,z)=>{
      let odd=false;
      const segments=rows.get(Math.floor(z/32));
      if(segments)for(const [a,b,c,d] of segments)
        if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))odd=!odd;
      return odd;
    };
  }
  const lakes=G.pools.map(polygon),islets=G.islands.map(polygon),inPark=polygon(G.park);
  const wet=(x,z)=>lakes.some(test=>test(x,z))&&!islets.some(test=>test(x,z));
  const timber=(id,i)=>G.bridges.includes(id)||id>=G.paths.length&&id<G.paths.length+7&&i===roads[id].length-1;
  function index(lines,radius){
    const bins=new Map(),key=(x,z)=>x*256+z;
    lines.forEach((l,id)=>{
      for(let i=1;i<l.length;i++){
        const [x,z]=l[i-1],[u,v]=l[i],dx=u-x,dz=v-z;
        const edge={x,z,dx,dz,k:1/(dx*dx+dz*dz||1),wood:lines===roads&&timber(id,i)};
        for(let a=Math.floor((Math.min(x,u)-radius)/32);a<=Math.floor((Math.max(x,u)+radius)/32);a++)
          for(let b=Math.floor((Math.min(z,v)-radius)/32);b<=Math.floor((Math.max(z,v)+radius)/32);b++){
            const n=key(a,b);
            if(!bins.has(n))bins.set(n,[]);
            bins.get(n).push(edge);
          }
      }
    });
    return (x,z,wood=false)=>{
      let best=radius*radius;
      const list=bins.get(key(Math.floor(x/32),Math.floor(z/32)));
      if(list)for(const e of list){
        if(wood&&!e.wood)continue;
        const a=x-e.x,b=z-e.z,t=Math.max(0,Math.min(1,(a*e.dx+b*e.dz)*e.k));
        best=Math.min(best,(a-t*e.dx)**2+(b-t*e.dz)**2);
      }
      return Math.sqrt(best);
    };
  }
  const road=index(roads,24),shore=index(edges,55);
  const platform=(x,z,r=0)=>decks.some(([u,v])=>Math.abs(u-x)<5+r&&Math.abs(v-z)<3.6+r);
  const board=(x,z)=>road(x,z,true)<1.67||platform(x,z);
  const walkable=(x,z)=>board(x,z)||road(x,z)<1.65||inPark(x,z)&&!wet(x,z)&&shore(x,z)>.35;
  const swimmingWater=(x,z)=>wet(x,z)&&shore(x,z)>1.7&&road(x,z)>2.8&&!platform(x,z,1);
  const floor=(x,z)=>board(x,z)?grade+.045:grade;
  const waterDist=(x,z)=>wet(x,z)?0:shore(x,z);
  // Split long embankments at access junctions. Preserve every turn on the
  // islands so the drive controller never interpolates across open water.
  let network;
  function graph(){
    const nodes=new Map(),tips=roads.flatMap(l=>[l[0],l.at(-1)]);
    function node(x,z){
      const key=x+','+z;
      if(!nodes.has(key))nodes.set(key,{x,z,links:new Map()});
      return nodes.get(key);
    }
    function join(a,b){
      const d=hypot(a.x-b.x,a.z-b.z);
      if(d){a.links.set(b,d);b.links.set(a,d)}
    }
    for(const line of roads){
      let last=node(...line[0]);
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[u,v]=line[i],dx=u-x,dz=v-z,n=Math.ceil(hypot(dx,dz)/14);
        const steps=Array.from({length:n},(_,j)=>node(x+dx*((j+1)/n),z+dz*((j+1)/n)));
        for(const [a,b] of tips){
          const t=((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz);
          if(t>0&&t<1&&hypot(x+t*dx-a,z+t*dz-b)<1.5)steps.push(node(a,b));
        }
        steps.sort((a,b)=>(a.x-b.x)*dx+(a.z-b.z)*dz);
        for(const p of steps){join(last,p);last=p}
      }
    }
    return [...nodes.values()];
  }
  function route(start,end){
    network??=graph();
    const nearest=p=>network.reduce((a,b)=>hypot(p.x-b.x,p.z-b.z)<hypot(p.x-a.x,p.z-a.z)?b:a);
    const from=nearest(start),to=nearest(end),cost=new Map([[from,0]]),prev=new Map(),open=new Set([from]);
    while(open.size){
      let p;
      for(const q of open)if(!p||cost.get(q)<cost.get(p))p=q;
      open.delete(p);
      if(p===to){
        const path=[];
        for(;p;p=prev.get(p))path.push({x:p.x,z:p.z});
        return path.reverse();
      }
      for(const [q,d] of p.links){
        const c=cost.get(p)+d;
        if(c<(cost.get(q)??Infinity)){cost.set(q,c);prev.set(q,p);open.add(q)}
      }
    }
    return [];
  }
  function chart({g,line,px,pz}){
    const fill=(poly,color)=>{
      g.beginPath();for(const [x,z] of poly)g.lineTo(px(x),pz(z));
      g.closePath();g.fillStyle=color;g.fill();
    };
    g.fillStyle='#263e38';g.fillRect(0,0,g.canvas.width,g.canvas.height);
    fill(G.park,'#496348');
    for(const l of G.pools){fill(l,'#285a70');line(l,2,'#79a8a0')}
    for(const l of G.islands)fill(l,'#63855b');
    for(const [i,l] of roads.entries()){
      line(l,i?3:5,'#28352b');line(l,i?1.65:3.2,G.bridges.includes(i)?'#ffb553':'#edd39b');
    }
    for(const [x,z] of decks)g.fillRect(px(x)-2,pz(z)-2,4,4);
    g.font='bold 21px sans-serif';g.fillStyle='#bce2de';g.textAlign='center';
    g.fillText('大蜀山 ↗',px(484),pz(-615));g.fillText('北雁湖',px(-168),pz(-238));
  }
  const spots=[],posts=[],pools=[],flats=[];
  const birds=(id,water)=>!water?spots:id===7||id===8?pools:id===26||id===0?posts:flats;

  // A single distant relief mesh, with independent aerial perspective. No
  // Shushan scene, buildings, physics, terrain textures or actors are loaded.
  function skyline(scene,T,pigment){
    const [dx,dz]=G.step,[x0,z0]=G.origin,rows=G.relief,w=rows[0].length;
    const pos=[],colors=[],faces=[];
    let top=0;
    rows.forEach((row,j)=>row.forEach((h,i)=>{
      const k=j*w+i,edge=Math.min(i,j,w-1-i,rows.length-1-j);
      const y=edge?Math.max(-8,(h-28)*Math.min(1,edge/5)):-65;
      if(h>top)top=h;
      pos.push(x0+i*dx,y,z0+j*dz);
      const gradient=((row[i+1]??h)-(row[i-1]??h))*.009+((rows[j+1]?.[i]??h)-(rows[j-1]?.[i]??h))*.004;
      const shade=new T.Color(0xb3cbd1).lerp(new T.Color(0x41687a),Math.min(1,Math.max(0,(y+5)/185)));
      shade.multiplyScalar(.99+gradient*.82+.041*sin(i*2.3+j*8.1));
      colors.push(shade.r,shade.g,shade.b);
      if(i&&j)faces.push(k-w-1,k-1,k,k,k-w,k-w-1);
    }));
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(faces);
    const mat=new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide});
    mat.onBeforeCompile=s=>{
      s.uniforms.pigment={value:pigment};
      s.vertexShader='varying vec3 hillside;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n hillside=position;');
      s.fragmentShader='uniform sampler2D pigment;varying vec3 hillside;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvh=hillside.xz*.0018+hillside.y*.0004;
        vec2 trees=texture2D(pigment,uvh).rg-.5;
        diffuseColor.rgb*=1.+(.17*trees.x+.105*trees.y)*smoothstep(20.,115.,hillside.y);`);
    };
    const hill=new T.Mesh(geo,mat);hill.name='大蜀山 · 东北远眺';scene.add(hill);
    const tower=new T.Group();tower.position.set(peak[0],top-29,peak[1]);tower.name='蜀山电视塔';
    function cylinder(a,b,y,h,color){
      const c=new T.Mesh(new T.CylinderGeometry(a,b,h,8),new T.MeshBasicMaterial({color,fog:false}));
      c.position.y=y;tower.add(c);
    }
    cylinder(1.05,3.1,22,44,0x405669);
    for(const y of [14,28,43])cylinder(y===14?6:3.5,y===14?6:3.5,y,1.9,0x35495d);
    for(let i=0;i<5;i++)cylinder(.44,.57,46+i*4.5,4.5,i%2?0xa5b4bb:0x914944);
    scene.add(tower);
  }
  function create(scene,images,season){
    const T=THREE,obstacles=[],occluders=[],textures=[],pads=[];
    for(const a of [spots,posts,pools,flats])a.length=0;
    let seed=875295672;
    const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
    const pick=l=>l[Math.floor(random()*l.length)];
    function texture(img){
      const t=new T.Texture(img);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;
      t.needsUpdate=true;textures.push(t);return t;
    }
    const time={value:0},winter=season===3,autumn=season===2;
    const air=new T.Color([0xc6dfe8,0xbad7e7,0xf3dac0,0xd3dee4][season]);
    scene.fog=new T.FogExp2(air,.00098);
    scene.add(new T.HemisphereLight(0xfff9ec,0xb2cabf,1.97));
    const sun=new T.DirectionalLight(autumn?0xffdda1:0xfff2d2,1.42);
    sun.position.set(-.66,.52,-.59).normalize();scene.add(sun);
    const pigment=Patina.texture(T,textures);
    const uniforms={grain:{value:pigment},t:time,pan:{value:texture(images.mountsky)},air:{value:air},sun:{value:sun.position}};
    const sky=new T.Mesh(new T.SphereGeometry(10,24,12),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms,
      vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position.z=gl_Position.w;}',
      fragmentShader:`uniform sampler2D pan;uniform float t;uniform vec3 air,sun;varying vec3 ray;
        void main(){
          vec3 d=normalize(ray);
          vec3 c=texture2D(pan,vec2(.59+.32*d.x+.04*d.z,clamp(.616+d.y*.68,.61,.992))).rgb;
          c=mix(air,c,smoothstep(.018,.42,d.y));
          float r=length(d-sun);
          c+=vec3(1.,.78,.47)*(.47*exp(-r*4.)+.68*exp(-r*30.)+1.-smoothstep(.011,.013,r));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.frustumCulled=false;sky.renderOrder=6;scene.add(sky);
    skyline(scene,T,pigment);
    // Water stays in world space across camera zooms. Per-pixel ripples
    // fade before undersampling, keeping the horizon stable on phone screens.
    const lakeSurface=new T.ShaderMaterial({
      uniforms:{...uniforms,deep:{value:new T.Color(winter?0x3d666c:0x236362)}},
      vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader:`varying vec3 p;uniform sampler2D grain;uniform float t;uniform vec3 air,sun,deep;
        void main(){
          vec3 d=normalize(cameraPosition-p);float r=distance(cameraPosition,p);
          vec2 q=vec2(p.x+.26*p.z,p.z-.26*p.x);
          float footprint=length(fwidth(q));
          vec2 slow=texture2D(grain,q*vec2(.056,.021)+vec2(.001*t,.009*t)).rg-.5;
          vec2 chop=texture2D(grain,q*vec2( .11,.043)+ .063*slow.x+vec2(-.006*t,.026*t)).rg-.5;
          vec2 fine=texture2D(grain,q.yx*vec2(.16,.068)-.022*slow.y+vec2(-.036*t,.006*t)).rg-.5;
          vec2 wind=texture2D(grain,vec2(dot(q,vec2(.074,-.017)),dot(q,vec2(.008,.035)))+vec2(-t*.014,.007*t),-1.7).rg-.5;
          float a=.31*slow.x+.44*chop.x+.50*fine.y+.56*wind.y;
          float b=.54*slow.y+.61*chop.y+.32*fine.x+.54*wind.x;
          float calm=1.-smoothstep(.06,1.6,footprint);
          vec3 n=normalize(vec3(.081*b,1.,.115*a+.17*b));
          float h=clamp(dot(n,d),.0,1.);
          vec3 v=reflect(-d,n);
          vec3 sky=mix(vec3(.095,.21,.23),air,smoothstep(-.09,.158,v.y));
          sky=mix(sky,vec3(.17,.4,.56),smoothstep(.18,.75,v.y));
          vec3 c=mix(deep,sky,.14+.54*pow(1.-h,3.));
          c*=.96+(.15*a+.15*b)*calm+.12*slow.x;
          c+=vec3(1.,.86,.59)*pow(max(.0,dot(v,sun)),270.)*1.16;
          c=mix(c,vec3(.099,.232,.252)+.08*slow.x,.63*smoothstep(58.,460.,r));
          gl_FragColor=vec4(mix(c,air,.27*smoothstep(155.,1350.,r)),1.);
          #include <colorspace_fragment>
        }`
    });
    const soil=texture(images['soil-small']);
    const summer=season===1;
    const grass=new T.MeshLambertMaterial({map:soil,color:[0xc4df88,0xa7ca79,0xe0c779,0xcac4a1][season]});
    grass.onBeforeCompile=s=>{
      s.uniforms.grain={value:pigment};
      s.fragmentShader='uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        vec3 soil=texture2D(map,vMapUv).rgb;
        float patchiness=texture2D(grain,vMapUv*.071).r;
        diffuseColor.rgb*=vec3(.20,.315,.138)*(.38+patchiness*.95)+soil*.42;
        diffuseColor.rgb*=.82+.43*texture2D(grain,vMapUv*.34).r;`);
    };
    // Cut holes in one continuous ground surface, then restore the three islands.
    function surface(ring,holes,water=false){
      const vec=l=>l.slice(0,-1).map(([x,z])=>new T.Vector2(x,z));
      const a=vec(ring),h=holes.map(vec),tri=T.ShapeUtils.triangulateShape(a,h);
      const pts=a.concat(...h),g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(p=>[p.x,water?0:grade,p.y]),3));
      g.setAttribute('uv',new T.Float32BufferAttribute(pts.flatMap(p=>[p.x/7,p.y/7]),2));
      g.setIndex(tri.flatMap(([i,j,k])=>[k,j,i]));g.computeVertexNormals();
      const m=new T.Mesh(g,water?lakeSurface:grass);
      m.name=water?'北雁湖 · 风纹':'北雁湖 · 草甸';scene.add(m);
    }
    surface([[-1950,-1700],[1950,-1700],[1950,1700],[-1950,1700],[-1950,-1700]],G.pools);
    for(const island of G.islands)surface(island,[]);
    G.pools.forEach((l,i)=>surface(l,i?[]:G.islands,true));


    // Batch by material. Detailed trim, branches and piles live only in
    // nearby cells, with permanent silhouettes on the opposite bank.
    const solid=new T.MeshLambertMaterial(),cube=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(.5,0);
    const pole=new T.CylinderGeometry(.35,.54,1,6),card=new T.PlaneGeometry();
    const leaves=new T.MeshLambertMaterial({map:texture(images.bough),side:T.DoubleSide,alphaTest:.4});
    const brush=document.createElement('canvas');brush.width=brush.height=64;
    const ctx=brush.getContext('2d'),fade=ctx.createRadialGradient(32,32,2,32,32,32);
    fade.addColorStop(0,'#1423109c');fade.addColorStop(1,'#14231000');ctx.fillStyle=fade;ctx.fillRect(0,0,64,64);
    const shade=new T.MeshBasicMaterial({map:texture(brush),transparent:true,depthWrite:false});
    const batches=new Map(),dummy=new T.Object3D(),near=[];
    // Preserve narrow silhouettes against the water even in telephoto frames.
    // The distant crossed planes use just four triangles per bole.
    const farPole=new T.BufferGeometry();
    farPole.setAttribute('position',new T.Float32BufferAttribute([
      -.54,-.5,0,.54,-.5,0,.35,.5,0,-.35,.5,0,
      0,-.5,-.54,0,-.5,.54,0,.5,.35,0,.5,-.35
    ],3));
    farPole.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);farPole.computeVertexNormals();
    const stem=new T.MeshLambertMaterial({side:T.DoubleSide});
    const forms={block:[cube,solid],stone:[rock,solid],trunk:[pole,solid],leaf:[card,leaves],shadow:[card,shade],
      detail:[cube,solid],branch:[pole,solid],bud:[card,leaves],reed:[new T.ConeGeometry(.5,1,4),solid]};
    function put(k,x,y,z,w,h,d,color,yaw=0,tilt=0,roll=0,local=false){
      const span=local?160:k==='leaf'||k==='block'?448:288;
      const i=Math.floor(x/span),j=Math.floor(z/span),key=k+i+'/'+j;
      if(!batches.has(key))batches.set(key,{k,local,x:(i+.5)*span,z:(j+.5)*span,items:[]});
      dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(tilt,yaw,roll,'YXZ');dummy.updateMatrix();
      batches.get(key).items.push([dummy.matrix.clone(),color]);
    }
    function box(x,y,z,w,h,d,tint,ry=0,tilt=0,local=false){
      put(local?'detail':'block',x,y,z,w,h,d,tint,ry,tilt,0,local);
    }
    function shadow(x,z,w,h=w,y=grade+.03){
      put('shadow',x,y,z,w,h,1,0xffffff,0,-PI/2,0,true);
    }
    // The two contours of a bank share the survey vertices. Extend the
    // underwater toe a short way into the water rather than a vertical cut.
    for(const line of edges){
      const pos=[],col=[],idx=[];
      for(let j=0;j<line.length;j++){
        const [x,z]=line[j],prev=line[(j+line.length-2)%(line.length-1)],next=line[(j+1)%(line.length-1)];
        let a=atan2(next[1]-prev[1],next[0]-prev[0]);
        if(!wet(x-sin(a)*.9,z+cos(a)*.9))a+=PI;
        pos.push(x,grade,z,x-1.55*sin(a),-.17,z+1.55*cos(a));
        col.push(.32,.28,.15,.115,.126,.081);
        if(j){const k=j*2;idx.push(k-2,k-1,k,k,k-1,k+1)}
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);
      scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
    }
    // Draw a fine aggregate on the greenway and grain on the timber runs.
    solid.onBeforeCompile=s=>{
      s.uniforms.grain={value:pigment};
      s.vertexShader='varying vec3 metres;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        metres=position;
        #ifdef USE_INSTANCING
          metres=(instanceMatrix*vec4(position,1.)).xyz;
        #endif`);
      s.fragmentShader='varying vec3 metres;uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 pos=metres.xz+metres.y*.38;
        vec3 speck=texture2D(grain,pos*.32).rgb-.5;
        diffuseColor.rgb*=1.+dot(speck,vec3(.19,.38,.11));`);
    };
    const iron=0x424b45,cedar=0x865738,pale=0xb3865f,limestone=0xbab49d;
    function rail(x,z,u,v,y=grade){
      const d=hypot(u-x,v-z),a=atan2(u-x,v-z),n=Math.ceil(d/2.3);
      for(const b of [.4,.74,1.05])box((x+u)/2,y+b,(z+v)/2,.08,b===1.05?.1:.052,d,b===1.05?cedar:iron,a,0,true);
      for(let i=0;i<=n;i++){
        const p=x+(u-x)*i/n,q=z+(v-z)*i/n;
        box(p,y+.53,q,.11,1.12,.11,iron,a);
        box(p,.31,q,.22,1.18,.22,0x4a4038,a,0,true);
      }
    }
    roads.forEach((l,id)=>{
      for(let i=1;i<l.length;i++){
        const [x,z]=l[i-1],[u,v]=l[i],d=hypot(u-x,v-z),a=atan2(u-x,v-z),deck=timber(id,i);
        const main=!id||id===15,w=deck?3.8:main?5.4:3.7;
        const m=(x+u)/2,n=(z+v)/2;
        box(m,grade+(deck?-.086:-.049),n,w,deck?.26:.132,d+Math.min(w*.52,d*.34),deck?0xb4885d:main?0xa09884:0xbfb399,a);
        if(deck){
          for(let k=.18;k<d;k+=.28)box(x+k*sin(a),grade+.05,z+k*cos(a),w,.012,.018,cedar,a,0,true);
        }
        for(const sign of [-1,1]){
          const f=sign*(w/2-.09)*cos(a),g=-sign*(w/2-.09)*sin(a);
          if(deck){
            const start=platform(x,z)?5.5:0,end=platform(u,v)?5.5:0;
            if(d>start+end)rail(x+f+start*sin(a),z+g+start*cos(a),u+f-end*sin(a),v+g-end*cos(a));
          }else box(m+f,grade+.012,n+g,.18,.044,d+.03,main?0xdbbc8c:limestone,a,0,true);
        }
      }
    });
    for(const [i,[x,z]] of decks.entries()){
      box(x,grade-.11,z,10,.31,7.2,cedar);
      for(let k=-17;k<=17;k++)box(x+k*.283,grade+.047,z,.271,.019,7.18,pick([pale,0xb08257,0xa67c56]),0,0,true);
      const [u,v]=spurs[i].at(-2);
      for(const sign of [-1,1]){
        if((u-x)*sign<=0)rail(x+5*sign,z-3.6,x+5*sign,z+3.6);
        if((v-z)*sign<=0)rail(x-5,z+3.6*sign,x+5,z+3.6*sign);
      }
      for(const side of [-1,1])for(const a of [-4,0,4])box(x+a,.18,z+side*3.1,.32,1.28,.32,iron);
      if(i===2||i===3||i===6){
        // Open slatted viewing shelter with a cantilevered pitched roof.
        for(const sign of [-1,1]){
          for(const end of [-1,1]){
            box(x+4*end,2.49,z+sign*2.6,.2,3.43,.2,cedar);
            obstacles.push({x:x+4*end,z:z+sign*2.6,r:.17});
          }
          box(x,4.18,z+sign*1.78,10.25,.19,3.82,0x434946,0,sign*.22);
          for(let k=-5;k<=5;k++)box(x+k*.89,3.96,z+sign*1.55,.12,.19,3.5,cedar,0,sign*.22,true);
          box(x,3.69,z+sign*2.6,9.65,.23,.17,pale);
          for(let k=0;k<7;k++)box(x+sign*(2.8+.27*k),2.24,z+sign*2.65,.14,2.75,.13,cedar,0,0,true);
        }
        shadow(x,z,13,9,grade+.066);
      }
    }
    // One texture atlas for all wayfinding posts.
    const signs=document.createElement('canvas');signs.width=512;signs.height=2048;
    const ink=signs.getContext('2d'),signTex=texture(signs);
    const names=new T.MeshBasicMaterial({map:signTex,side:T.DoubleSide});
    const stopsToMark=[[0,-320,361,.64],[1,-424,-167,.93],[2,-342,-499,-1.48],
      [3,-475,-829,.5],[4,-182,-947,.25],[5,38,-771,.6],[6,80,-412,2.9],
      [7,24,174,-.13],[8,421,-110,-1.34],[9,531,-16,-.75],[10,402,310,-2],
      [11,51,562,.2],[12,-382,625,-.65],[13,-435,285,1.4],[14,-585,-23,.1]];
    for(const [i,x,z,a] of stopsToMark){
      if(wet(x,z)||road(x,z)<2.72)continue;
      ink.fillStyle='#264943';ink.fillRect(0,i*128,512,128);
      ink.fillStyle='#e5b870';ink.fillRect(11,i*128+15,7,98);
      ink.font='bold 49px sans-serif';ink.fillStyle='#fcf1d8';ink.fillText(stations[i].name,40,i*128+68);
      ink.font='22px sans-serif';ink.fillStyle='#b9d8cb';ink.fillText('北雁湖   /   环湖绿道',42,i*128+105);
      ink.fillStyle='#e5b870';ink.font='bold 38px sans-serif';ink.fillText(String(i+1).padStart(2,'0'),434,i*128+69);
      const g=new T.PlaneGeometry(1.94,.46),uv=g.attributes.uv;
      for(let k=0;k<4;k++)uv.setY(k,(15-i+uv.getY(k))/16);
      const label=new T.Mesh(g,names);label.position.set(x+.065*sin(a),2.32,z+.065*cos(a));
      label.rotation.y=a;scene.add(label);
      box(x,2.32,z,2,.52,.11,cedar,a);
      for(const side of [-.81,.81])box(x+side*cos(a),1.43,z-side*sin(a),.082,1.48,.087,iron,a);
      obstacles.push({x,z,r:.32});shadow(x,z,2.4);
    }
    // River control structure by the southwest dyke, west lawn and tent field.
    box(-425,.93,308,28,.38,34,limestone,-.58);
    for(let j=-2;j<=2;j++){
      box(-425+j*4.3,2.27,308+j*2.8,.74,3.4,7.3,0xa8a595,-.58);
      box(-425+j*4.3,4.1,308+j*2.8,4.94,.53,4.1,0x546560,-.58);
    }
    for(let j=0;j<8;j++){
      const x=-578+random()*61,z=-12+random()*49;
      if(road(x,z)<7)continue;
      for(const s of [-1,1])box(x,1.64,z+s*.95,4.65,.078,2.68,pick([0xdeb575,0xf3daaf,0xc9b988]),0,s*.77);
      box(x,.84,z,4.7,.14,4.2,0x82775d);obstacles.push({x,z,r:2.08});shadow(x,z,8);
    }
    // Neighbouring roof footprints; floors are illustrative where OSM lacks heights.
    for(const [x,z,dx,dz,w] of G.buildings){
      const d=hypot(dx,dz),a=atan2(dx,dz),h=(z<-976||x< -690?12:5)+random()*(z<-976?23:8);
      box(x,h/2,z,w,h,d,pick([0xc6c6b7,0xc1beb1,0xacbabc]),a);
      box(x,h,z,w+.24,.44,d+.26,0x72848b,a);
      if(w>9&&d>12)for(let k=4;k<h;k+=3.3)box(x,k,z,w+.05,1.35,d+.05,0x77868a,a);
    }


    // Keep permanent crowns inexpensive. Individual forks, undergrowth,
    // grass seed heads and dappled contact shadows are culled in cells.
    const palette=[
      [0x95ba64,0xb0c65a,0x64924a,0x709851],
      [0x648843,0x819d4f,0x4a733c,0x4f804a],
      [0xc48939,0xbbaa45,0xcf633c,0x667737],
      [0x7b8866,0x654f3d,0x82947b,0x516857]
    ][season];
    function tree(x,z,h,perch){
      if(!inPark(x,z)||road(x,z)<4.2||platform(x,z,4)||wet(x,z)||shore(x,z)<2.3)return;
      const r=.09+.012*h,angle=random()*PI,tint=pick(palette);
      obstacles.push({x,z,r,bark:[x,grade+h*.32,z,r]});
      put('trunk',x,grade+.33*h,z,2*r,.69*h,2*r,0x584734);
      for(let i=0;i<3;i++)
        put('leaf',x,grade+h*.77,z,h*(.99+.19*random()),h*.93,1,tint,angle+i*PI/3,.18*(random()-.5));
      if(sin(x*.21)+cos(z*.226)>.03){
        const h0=1.2+random()*2.2;
        for(const a of [angle,angle+PI/2])
          put('leaf',x+1,grade+h0*.28,z,h0*2.2,h0*1.55,1,tint,a,0);
      }
      if(road(x,z)>23&&!perch)return;
      shadow(x+1.2,z+.9,h*1.38,h*1.12);
      for(let j=0;j<3;j++){
        const a=angle+j*2.1,len=1.6+random()*1.4,u=len*sin(a),v=len*cos(a),y=grade+h*(.29+.086*j);
        put('branch',x+u/2,y+.33,z+v/2,.12,hypot(len,.66),.12,0x57442b,a,atan2(len,.66),0,true);
        if(j===0&&spots.length<460)spots.push([x+u*.77,y+.57,z+v*.77]);
        put('bud',x+u,y+1.59,z+v,3.18,2.72,1,tint,a,.21,0,true);
      }
    }
    for(const [x,z] of [[-327,346],[-307,367],[-323,366],[-302,376],[-362,-155],[-332,-505],[-24,190],[26,-784]])
      tree(x,z,7.6,true);
    for(const [x,z] of ring)tree(x-6,z-3,6+random()*6,true);
    for(let i=0;i<18700;i++){
      const x=random()*1400-710,z=random()*1900-956;
      if(z>400&&x<10&&x> -520&&sin(.017*x)+cos(.024*z)>.05)continue;
      if(sin(x*.036+z*.018)+sin(z*.046)<-.82&&shore(x,z)>22)continue;
      tree(x,z,5+random()*10,false);
    }
    // Irregular ground cover breaks up the broad lawn and filters distant streets.
    for(let i=0;i<9200;i++){
      const x=random()*1340-690,z=random()*1880-954;
      if(!inPark(x,z)||wet(x,z)||road(x,z)<3.5||platform(x,z,4))continue;
      const h=.6+random()*(shore(x,z)<18?2.6:1.35);
      put('leaf',x,grade+h*.42,z,h*3,h*1.75,1,pick(palette),random()*PI);
    }
    for(const line of [ring,...spurs])for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i],a=atan2(u-x,v-z),d=hypot(u-x,v-z);
      for(let j=0;j<d;j+=1.2+random()*3){
        const k=(random()>.5?1:-1)*(3.7+random()*2);
        const h=.4+random()*.93,cx=x+sin(a)*j+k*cos(a),cz=z+cos(a)*j-k*sin(a);
        if(shore(cx,cz)<2||wet(cx,cz)||platform(cx,cz,1)||road(cx,cz)<3)continue;
        for(const t of [0,PI/2])put('bud',cx,grade+h*.27,cz,h*2,h*1.7,1,pick(palette),a+t,0,0,true);
      }
    }
    // Fine grasses and flowers along the woodland bend and southern lawn.
    for(const [x,z] of [ring[22],ring[23],ring[24],ring[138],ring[150],[-388,626],[-426,-163],[-320,364]]){
      for(let j=0;j<142;j++){
        const u=x+random()*28-14,v=z+random()*37-18;
        if(road(u,v)<3.2||wet(u,v)||platform(u,v,2))continue;
        const h=.21+random()*.35;
        put('reed',u,grade+h/2,v,.072,h,.093,0x88a158,random()*PI,.27,0,true);
        if(!winter&&j%2)put('reed',u,grade+h,v,.14,.16,.15,pick([0xfff4de,0xf0ba52,0xeea9ab]),0,.17,0,true);
      }
    }
    // Scatter reed beds by arclength on both shores of each surveyed bay.
    function reeds(x,z){
      if(road(x,z)<3||platform(x,z,2))return;
      const h=.76+random()*1.12,c=winter||autumn?0xc5a256:0x8a9e48;
      for(let k=0;k<13;k++){
        const u=x+random()*1.7-.85,v=z+random()*1.6-.8,len=h*(.74+random()*.54);
        put('reed',u,len*.46,v,.123,len,.113,k%2?c:0x989447,random()*PI,(random()-.5)*.62,0,true);
        if(k%4===0)put('reed',u,len*.95,v,.085,.28,.09,0xe6d4a1,0,-.1,0,true);
      }
    }
    for(const l of edges)for(let j=1;j<l.length;j++){
      const [x,z]=l[j-1],[u,v]=l[j],d=hypot(u-x,v-z);
      const a=atan2(v-z,u-x);
      for(let k=0;k<d;k+=2.1+random()*2.7){
        const cx=x+k*cos(a),cz=z+k*sin(a),s=wet(cx-sin(a),cz+cos(a))?1:-1;
        const ex=-s*sin(a),ez=s*cos(a);
        if(road(cx,cz)<3||platform(cx,cz,3))continue;
        if(sin(cx*.116)+cos(cz*.057)>.26)reeds(cx+ex*1.6,cz+ez*1.6);
        put('stone',cx+ex*.72,.29,cz+ez*.72,1+random()*2,.58+random()*.71,1.48,
          pick([0x75634c,0x898574,0xb2a998]),-a);
        if(j%3===0&&k<1){
          const bx=cx+ex*3.2,bz=cz+ez*3.2;
          if(swimmingWater(bx,bz))flats.push([bx,-.025,bz]);
          if(swimmingWater(bx+ex*8,bz+ez*8))pools.push([bx+ex*8,.018,bz+ez*8]);
        }
      }
    }
    const lookouts=[[-297,334],[-310,331],[-348,-150],[-295,-489],[-19,223],[-12,-769],
      [-153,-914],[27,536],[439,-93],[504,-31],[474,22],[-456,-761]];
    for(const [x,z] of lookouts){
      if(!swimmingWater(x,z))continue;
      const h=.81+random()*.39;
      posts.push([x,h,z]);put('trunk',x,h/2,z,.23,h,.23,0x675444);
      for(let j=0;j<10;j++){
        const a=2.4*j,u=x+7*sin(a),v=z+7*cos(a);
        if(swimmingWater(u,v))pools.push([u,.018,v]);
        if(swimmingWater(u+2,v))flats.push([u+2,-.025,v]);
      }
      if(winter)continue;
      for(let i=0;i<23;i++){
        const u=x+random()*8-4,v=z+random()*6-3,s=.13+.24*random();
        if(!swimmingWater(u,v)||hypot(u-x,v-z)<1.5)continue;
        const y=.021+random()*.024;
        pads.push({x:u,y,z:v,s,rot:i*2.4});
        put('stone',u,y,v,s*2,.05,s*1.76,autumn?0x949346:0x59924d,i*2.4,.07);
        if(i%7===0&&summer)for(let j=0;j<7;j++){
          const a=j*PI*2/7;
          put('reed',u+.052*sin(a),y+.1,v+.052*cos(a),.096,.18,.062,j%2?0xf7a3ac:0xffd6d8,a,.42,0,true);
        }
      }
    }
    for(const [x,z] of [[-316,342],[-315,344],[-313,344],[-311,340],[-296,345],[-294,343],
      [463,-96],[457,-100],[473,-95],[458,-98],[444,-112],[443,-111],[438,-109]]){
      for(let i=0;i<14;i++)reeds(x+random()*3.5-1.7,z+random()*4-2);
    }
    // Keep the first wetland encounter in the approach to the observation deck.
    pools.unshift([-293,.018,336],[-295,.018,333]);flats.unshift([-300,-.025,337],[-314,-.025,333]);
    for(const {k,items,local,x,z} of batches.values()){
      const mesh=new T.InstancedMesh(...forms[k],items.length);
      const c=new T.Color();
      items.forEach(([m,tint],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c.setHex(tint))});
      mesh.name='北雁湖 · '+k;mesh.computeBoundingSphere();scene.add(mesh);
      if(k==='trunk'||k==='block'||k==='detail')occluders.push(mesh);
      if(k==='trunk'){
        mesh.material=stem;
        near.push({mesh,x,z,bark:true});
      }else if(local||k==='stone')near.push({mesh,x,z,radius:local?238:445});
    }
    // Only schools beside the observer need live transforms. Feeding and
    // photographed prey use the same orbits, including the return to the post.
    const fish=[];
    for(const [cx,,cz] of posts)for(let j=0;j<7;j++){
      const r=1.1+random()*2.7;
      if(shore(cx,cz)<r+1.8||road(cx,cz)<r+3)continue;
      fish.push({cx,cz,r,flat:.6+random()*.28,a:random()*6.28,w:(j%2?1:-1)*(.14+.06*random()),
        size:.13+random()*.17,bob:random()*6.28,color:pick(['#93ab88','#adab7d','#7e876a'])});
    }
    const school=Fishing.school(scene,fish,0);
    const feeding={line:0,wet:swimmingWater,posts,shoals:flats};
    const lakeLife={pads,feeding,fish,fishMesh:school.mesh};
    let lastX=Infinity,lastZ=Infinity;
    return {obstacles,occluders,lakeLife,setSplats:()=>0,
      tick(t,camera,reduce){
        time.value=reduce?0:t;
        const {x,z}=camera.position;
        if(school.mesh.visible)school.update(time.value);
        if(Math.abs(x-lastX)+Math.abs(z-lastZ)<8)return;
        lastX=x;lastZ=z;
        school.mesh.visible=posts.some(([a,,b])=>(a-x)**2+(b-z)**2<66**2);
        for(const cell of near){
          const d2=(x-cell.x)**2+(z-cell.z)**2;
          if(cell.bark)cell.mesh.geometry=d2<365**2?pole:farPole;
          else cell.mesh.visible=d2<cell.radius**2;
        }
      },
      dispose(){textures.forEach(t=>t.dispose());farPole.dispose()}};
  }
  return {plan,chart,board,walkable,floor,road,waterDist,swimmingWater,spots,birds,route,create};
})();
