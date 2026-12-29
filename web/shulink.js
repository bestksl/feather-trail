// WGS84 -> Beiyan metres, east +x, south +z. © OpenStreetMap contributors,
// ODbL, 2026-12-28 snapshot. Way IDs below also identify the survey segments.
// The crossings at the reservoir and south gate and the grades are game design.
const ShuLink=(()=>{
  const {hypot,min,max,abs,sqrt,cos,sin,atan2,PI}=Math;
  // Match SHUSHAN5 even on a direct lake launch, before the mountain
  // bundle is requested. A build hash in v is not a map version.
  const supported=(()=>{
    if(typeof location==='undefined')return true;
    const q=new URLSearchParams(location.search),map=q.get('map'),v=q.get('v');
    return v!=='4'&&(v!=='5'||!map||map==='shushan'||map==='night'||map==='beiyanhu');
  })();
  const open=()=>supported&&(typeof Shushan==='undefined'||!!Shushan.v5)&&
    (typeof LiveRoom==='undefined'||!LiveRoom.self)&&(typeof BirdRace==='undefined'||!BirdRace.running);
  const lake=[-175,-950],gate=[2252.848472787218,-2177.618842055139];
  const fushan=[ // 321575067 from Xiyou Rd to the eastbound carriageway
    [-151.94,-987.96],[-154.52,-1384.78],[-154.94,-1450.47],[-154.98,-1456.94],
    [-155.43,-1584.3],[-155.86,-1707.42],[-154.81,-1767.13],[-154.36,-1793.26],
    [-153.57,-1838.06],[-152.6,-1893.25],[-153.14,-1938.95],[-154.21,-2029.66]
  ];
  const east=[ // 512709485, last node snapped 37 cm to station 24
    fushan.at(-1),[-104.87,-2033.81],[-29.78,-2041.19],[12.67,-2045.36],[62.76,-2049.84],
    [93.16,-2052.56],[163,-2058.8],[802.47,-2115.96],[810.74,-2116.7],[1237.96,-2154.6],
    [1295.68,-2161.37],[1431.53,-2170.72],[1742.31,-2175.57],[1747.75,-2175.68],
    [1819.71,-2177.16],[1830.32,-2177.38],[2050.85,-2177.38],[2061.59,-2177.38],
    [2084.76,-2177.38],[2169.48,-2177.38],gate
  ];
  const west=[ // 512320975
    [2261.24,-2191.06],[2151.17,-2190.8],[2087.88,-2190.66],[1739.68,-2189.87],
    [1451.61,-2187.98],[1447.87,-2187.7],[1316.87,-2178.16],[1294.06,-2176.5],
    [1238.53,-2174.06],[1065.73,-2158.14],[1007.65,-2153.61],[810.88,-2138.27],
    [808.98,-2138.1],[800.25,-2137.32],[321.22,-2094.79],[64.72,-2072.01],
    [-8.64,-2065.51],[-117.75,-2055.83],[-154.42,-2054.15]
  ];
  const entry=[lake,fushan[0]],exit=[gate,west[0]],junction=[east[0],west.at(-1)];
  // Only the visible wheels and their contact shadows need the thickness
  // of the surface. Keep the continuous survey grade for route planning.
  const lanes=[0,.048,.065];
  const aprons=[
    [[[-154.1,-2018],...junction,[-155,-2160]],5.5,.102],
    [[[-282,-1454],[-25,-1454]],7,.103],
    [[[818,-2011],[807,-2127],[790,-2245]],9.6,.104],
    [[east[10],west[7]],4.75,.08],
    [[west[0],[2216.8,-2212]],2.6,.081],
    [entry,2.53,.086],[exit,3.26,.095]
  ];
  function pavement(x,z){
    let top=z>junction[0][1]?lanes[1]:lanes[2];
    for(let i=0;i<aprons.length;i++){
      const strip=aprons[i],p=strip[0],w=strip[1];
      for(let k=1;k<p.length;k++){
        const a=p[k-1],b=p[k],u=x-a[0],v=z-a[1],dx=b[0]-a[0],dz=b[1]-a[1];
        const t=(u*dx+v*dz)/(dx*dx+dz*dz);
        // The exit seam belongs to the next lane. Junction slabs include both ends.
        if(t<0||t>1||(t===1&&(p===entry||p===exit)))continue;
        if((u-dx*t)**2+(v-dz*t)**2<=w*w)top=max(top,strip[2]);
      }
    }
    return top;
  }
  // Median openings at Fenglin Rd (305872549, 909023148) and way 320612099.
  const links=[junction,[east[7],west[13]],[east[8],west[12]],[east[10],west[7]]];
  const roads=[entry,fushan,east,west,...links,exit];
  const express=[ // G4001 decks, 93584084 and 93584089
    [[264.62,-2113],[309.17,-2054.89]],[[289.46,-2113.43],[332.05,-2057.37]]
  ];
  const length=(p,q)=>hypot(p[0]-q[0],p[1]-q[1]);
  const clamp=t=>min(1,max(0,t));
  const edges=[];
  for(const line of roads)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const r=line===entry?2.4:line===exit?3.1:line===fushan?4.3:line===east||line===west?5.5:4.4;
    edges.push({a,b,dx,dz,r,k:1/(dx*dx+dz*dz),one:line===east||line===west,
      l:min(a[0],b[0]),h:max(a[0],b[0]),n:min(a[1],b[1]),s:max(a[1],b[1])});
  }
  // No allocation on player or scenery queries. Reject the opposite leg
  // before testing individual segments on these two nearly straight roads.
  function query(x,z,margin){
    const test=margin!==undefined;
    let best=Infinity,limit=test?5.5-margin:Infinity;
    if(test&&(x< -175-limit||x>2262+limit||z< -2192-limit||z> -950+limit))return false;
    for(let i=0;i<edges.length;i++){
      const e=edges[i];
      if(x<e.l-limit||x>e.h+limit||z<e.n-limit||z>e.s+limit)continue;
      const u=x-e.a[0],v=z-e.a[1],t=clamp((u*e.dx+v*e.dz)*e.k);
      const d=(u-e.dx*t)**2+(v-e.dz*t)**2;
      if(test){
        if(e.r>=margin&&d<=(e.r-margin)**2)return true;
      }else if(d<best){
        best=d;limit=sqrt(d);
      }
    }
    return test?false:limit;
  }
  const contains=(x,z,clearance=0)=>query(x,z,clearance);
  const distance=(x,z)=>query(x,z);
  // Broad trends in N31E117, smoothing over buildings and elevated roads.
  // Anchor the last 70 m at 54.3 / .75 - 28, the lake skyline's datum.
  function ease(x,a,b){
    const t=clamp((x-a)/(b-a));
    return t*t*(3-2*t);
  }
  function floor(x,z){
    return .78+6.72*ease(-z,1020,1580)-1.5*ease(-z,1590,1790)+2*ease(-z,1800,2010)
      + (20*ease(x,-135,1700)+16.4*ease(x,1400,2180))*ease(-z,1400,1950);
  }
  // The backdrop continues past the two intersections. Only the surveyed
  // connection enters the collision graph.
  function bankDistance(x,z){
    if(x>2240)return hypot(max(0,x-2535),max(0,z+2177,-2191-z));
    if(x< -155&&z< -1900)return min(distance(x,z),hypot(max(0,-384-x),max(0,z+2026,-2054-z)));
    return distance(x,z);
  }
  function ground(x,z,d=bankDistance(x,z)){
    return .78+(floor(x,z)-.78)*(1-ease(d,32,112));
  }
  const coords=p=>Array.isArray(p)?p:[p.x,p.z];
  function snap(p){
    let best=Infinity,edge,point,t;
    for(const e of edges){
      const u=p[0]-e.a[0],v=p[1]-e.a[1],s=clamp((u*e.dx+v*e.dz)*e.k);
      const d=(u-e.dx*s)**2+(v-e.dz*s)**2;
      if(d<best){
        best=d;edge=e;t=s;
        point=s<1e-8?e.a:s>1-1e-8?e.b:[e.a[0]+e.dx*s,e.a[1]+e.dz*s];
      }
    }
    return {edge,point,t};
  }
  // Split the two occupied edges only for this request. Reversing an
  // interrupted ride must use the next real median opening, even mid-block.
  function route(origin,target){
    const a=coords(origin),b=coords(target),from=snap(a),to=snap(b),graph=new Map();
    const splits=from.t<=to.t?[from,to]:[to,from];
    const join=(u,v)=>{
      if(!graph.has(u))graph.set(u,[]);
      graph.get(u).push(v);
    };
    for(const e of edges){
      const ends=[e.a];
      for(const p of splits){
        if(p.edge===e&&p.point!==e.a&&p.point!==e.b)ends.push(p.point);
      }
      ends.push(e.b);
      for(let i=1;i<ends.length;i++){
        join(ends[i-1],ends[i]);
        if(!e.one)join(ends[i],ends[i-1]);
      }
    }
    const open=new Set([from.point]),cost=new Map([[from.point,0]]),prev=new Map();
    while(open.size){
      let p;
      for(const q of open)if(!p||cost.get(q)<cost.get(p))p=q;
      if(p===to.point){
        const path=[b];
        for(;p;p=prev.get(p))if(length(p,path.at(-1))>.001)path.push(p);
        if(length(a,path.at(-1))>.001)path.push(a);
        return path.reverse().map(([x,z])=>[x,z]);
      }
      open.delete(p);
      for(const q of graph.get(p)){
        const d=cost.get(p)+length(p,q);
        if(d>=(cost.get(q)??Infinity))continue;
        prev.set(q,p);cost.set(q,d);open.add(q);
      }
    }
    return [];
  }
  // OSM has only one centreline on Fushan Rd. Move each direction to
  // its own right lane, blending from the actual pickup/turn positions.
  // Never shift the shared survey nodes, crossings or divided carriageways.
  function rideLane(points){
    const onRoad=([x,z])=>x>=-161&&x<=-146&&z<=fushan[0][1]&&z>=fushan.at(-1)[1];
    const i=points.findIndex(onRoad);
    if(i<0)return points;
    let j=i;
    while(j+1<points.length&&onRoad(points[j+1]))j++;
    const start=points[i],end=points[j],span=abs(start[1]-end[1]);
    if(span<8)return points;
    const side=Math.sign(start[1]-end[1]),blend=min(30,span/2);
    const lane=([x,z])=>{
      const k=fushan.findIndex(p=>p[1]<=z);
      if(k<1)return x;
      const [a,b]=fushan[k-1],[c,d]=fushan[k];
      return a+(c-a)*(z-b)/(d-b);
    };
    const a=start[0]-lane(start),b=end[0]-lane(end);
    const out=points.slice(0,i+1);
    for(let n=i;n<j;n++){
      const p=points[n],q=points[n+1],count=Math.ceil(abs(p[1]-q[1])/7);
      for(let m=1;m<=count;m++){
        const z=p[1]+(q[1]-p[1])*m/count,t=(start[1]-z)*side;
        // Drop the short perpendicular snap created when picking up
        // a rider already in this lane.
        if(t<.2||span-t<.2)continue;
        const s=t<blend?a:b;
        const offset=s+(2.12*side-s)*ease(min(t,span-t),0,blend);
        out.push([lane([p[0],z])+offset,z]);
      }
    }
    return out.concat(points.slice(j));
  }
  const path=(fromLake=true)=>fromLake?route(lake,gate):route(gate,lake);
  function chart(g,px,pz,factor=1){
    g.save();g.lineCap='round';g.lineJoin='round';
    const scale=sqrt(factor);
    function stroke(lines,ink,width){
      g.beginPath();
      for(const line of lines)line.forEach(([x,z],i)=>i?g.lineTo(px(x),pz(z)):g.moveTo(px(x),pz(z)));
      g.strokeStyle=ink;g.lineWidth=width/scale;g.stroke();
    }
    stroke(roads,'#173531',6.8);stroke(roads,'#ffdc90',3.7);
    stroke([entry,exit],'#fff3d6',3.9);
    stroke(express,'#273d3a',4.5);stroke(express,'#a9bbb0',2);
    g.restore();
  }

  function create(scene,T,season=1,leaves,city,meadow){
    const tint=new T.Color(),dummy=new T.Object3D(),cube=new T.BoxGeometry();
    const blocks=[],trunks=[],crowns=[],homes=[];
    const positions=[],styles=[],faces=[],colors=[];
    const img=typeof document!=='undefined'?document.createElement('canvas'):null;
    // One lazy contact mask for the full surveyed stretch. R is cast shade,
    // G is the paved apron, with no new draws or frame-to-frame repaints.
    const mask=img&&meadow?document.createElement('canvas'):null;
    let paint,cover;
    if(mask){
      mask.width=1024;mask.height=384;
      paint=mask.getContext('2d');
      paint.setTransform(1/3,0,0,.25,136,592);
      cover=new T.CanvasTexture(mask);cover.flipY=false;
    }
    function add(mesh,name){
      mesh.name='山湖接驳 · '+name;
      scene.add(mesh);
    }
    function geometry(p,ix){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setIndex(ix);g.computeVertexNormals();
      return g;
    }
    // A continuous embankment under both carriageways, with its outermost
    // row sunk just below the level lake district. No gaps at junctions.
    function terrain(){
      const p=[],ix=[],uv=[],grid=new Map(),step=12;
      function vertex(x,z){
        const key=x*8192+z;
        if(grid.has(key))return grid.get(key);
        const i=p.length/3,d=bankDistance(x,z);
        p.push(x,ground(x,z,d)-.055,z);
        // The underlying 13.2 km meadow uses exactly this world-space UV.
        uv.push(x/7,z/7);
        grid.set(key,i);return i;
      }
      for(let z=-2328;z< -1016;z+=step)for(let x=-516;x<2676;x+=step){
        if(z> -1904&&(x> -24||x< -288)||bankDistance(x+6,z+6)>121)continue;
        const a=vertex(x,z),b=vertex(x+step,z),c=vertex(x,z+step),d=vertex(x+step,z+step);
        ix.push(a,c,b,b,c,d);
      }
      const g=geometry(p,ix);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      const mat=meadow?.clone()||new T.MeshLambertMaterial({color:[0x82a65c,0x62874b,0x999349,0x948461][season]});
      if(meadow)mat.onBeforeCompile=meadow.onBeforeCompile;
      if(cover)mat.onBeforeCompile=s=>{
        meadow.onBeforeCompile(s);
        s.uniforms.corridor={value:cover};
        s.vertexShader='varying float bankHeight;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n bankHeight=position.y;');
        s.fragmentShader='uniform sampler2D corridor;varying float bankHeight;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 uvRoad=(landXZ+vec2(408.,2368.))/vec2(3072.,1536.);
          vec2 local=texture2D(corridor,uvRoad).rg;
          float contact=smoothstep(.82,1.45,bankHeight);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.215,.19)*(.86+.25*sunlit),local.g*contact);
          diffuseColor.rgb*=1.-.76*local.r*contact;`);
      };
      add(new T.Mesh(g,mat),'路堤与林缘');
    }
    terrain();
    // A section has a mitered normal at each survey vertex. Insert stations
    // along long ways to follow grade and give the asphalt metre-based UVs.
    function sections(line,step=9){
      const walk=[],dirs=[];
      let s=0;
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[a,b]=line[i],l=hypot(a-x,b-z),n=Math.ceil(l/step);
        const u=(a-x)/l,v=(b-z)/l;dirs.push([u,v]);
        for(let j=0;j<n;j++){
          const t=j/n;
          let nx=-v,nz=u;
          if(!j&&i>1){
            const [f,g]=dirs[i-2],k=1/(1+f*u+g*v);
            nx=-(v+g)*k;nz=(u+f)*k;
          }
          walk.push({x:x+t*(a-x),z:z+t*(b-z),nx,nz,s:s+t*l});
        }
        s+=l;
      }
      const [x,z]=line.at(-1),[u,v]=dirs.at(-1);
      walk.push({x,z,nx:-v,nz:u,s});return walk;
    }
    function band(rows,a,b,y,ink,kind,surface=floor){
      tint.setHex(ink);
      for(let i=0;i<rows.length;i++){
        const t=rows[i],k=positions.length/3;
        for(const r of [a,b]){
          const x=t.x+t.nx*r,z=t.z+t.nz*r;
          positions.push(x,surface(x,z)+y,z);
          styles.push(t.s,r,kind);
          colors.push(tint.r,tint.g,tint.b);
        }
        if(i)faces.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
    function carriage(line,mode){
      const rows=sections(line);
      const r=mode===1?4.65:5.8;
      band(rows,-r,r,lanes[mode],0x656c70,mode);
      // Exterior cycle stripe, drainage channel and a continuous footway.
      for(const s of mode===1?[-1,1]:[1]){
        const extra=(a,b,y,c)=>band(rows,min(s*a,s*b),max(s*a,s*b),y,c,0);
        extra(r,r+.27,.04,0x414a50);
        extra(r+.27,r+.48,.09,0xd5d4c3);
        extra(r+.48,r+2.54,.06,0xb86a55);
        extra(r+2.54,r+2.7,.07,0xf2d6b3);
        extra(r+2.7,r+5,.055,0xb9b5a6);
      }
    }
    const eastern=[[-384,-2025.6],[-260.66,-2027.8],...east,[2313.2,-2177.38],[2442.1,-2177.38],[2539.75,-2179.4]];
    const western=[[2550.41,-2191.61],...west,[-279.97,-2050.8],[-384,-2048]];
    carriage(fushan,1);carriage(eastern,2);carriage(western,2);
    // Keep the turn apron open across the kerbs. Short sections of the
    // adjacent streets follow the drop back to the distant city plane.
    for(const [line,r,t] of aprons){
      if(line===entry||line===exit)band(sections(line),-r,r,t,0x528b80,3);
      else band(sections(line,3),-r,r,t,0x666d70,0,ground);
    }
    function paving(){
      const g=geometry(positions,faces);
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.setAttribute('road',new T.Float32BufferAttribute(styles,3));
      const m=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
      m.onBeforeCompile=s=>{
        s.vertexShader='attribute vec3 road;varying vec3 way;varying vec2 worldXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          way=road;worldXZ=position.xz;`);
        s.fragmentShader='varying vec3 way;varying vec2 worldXZ;\n'+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          float x=abs(way.y),z=way.x;
          float aa=min(.65,.55*fwidth(way.y)+.018);
          float fine=1.-smoothstep(.075,.66,fwidth(z));
          float pattern=fract(52.982*fract(dot(floor(worldXZ*37.),vec2(.06711,.00583))));
          diffuseColor.rgb*=1.+(pattern-.5)*.15*fine;
          vec3 paint=vec3(.93,.91,.78);
          if(way.z>2.5){
            float zebra=1.-smoothstep(.21,.27,abs(fract(z*.92)-.5));
            float crossing=step(2000.,worldXZ.x)+step(abs(worldXZ.y+967.),6.)+step(abs(worldXZ.y+988.),6.);
            diffuseColor.rgb=mix(diffuseColor.rgb,paint,zebra*.94*crossing);
          }else if(way.z>.5){
            bool twin=way.z>1.5;
            float edge=twin?5.48:4.34;
            float inner=twin?1.8:.135;
            float gap=1.-smoothstep(.068-aa,.068+aa,abs(x-inner));
            if(twin)gap*=step(.5,fract(z/12.));
            float border=1.-smoothstep(.085-aa,.085+aa,abs(x-edge));
            float arrows=abs(fract((z+7.)/85.)-.5)*85.;
            float head=mod(z+7.,85.)-42.5;
            float arrow=step(arrows,2.4)*step(x,max(.093,step(.55,head)*(.82-head*.34)));
            vec3 line=twin?paint:vec3(1.,.65,.12);
            diffuseColor.rgb=mix(diffuseColor.rgb,line,gap*fine);
            diffuseColor.rgb=mix(diffuseColor.rgb,paint,max(border,twin?arrow:0.)*fine);
            float verge=smoothstep(edge-1.6,edge+.4,x);
            diffuseColor.rgb*=1.-.21*verge;
          }
          float vergeTree=length(vec2(mod(z+4.,10.6)-5.3,x-9.6));
          float shadow=smoothstep(1.3,5.7,vergeTree+(pattern-.5)*1.1*fine);
          diffuseColor.rgb*=.77+.23*shadow;
          // Overhead motorway shade. Keep the riding surface at street level.
          float crossX=worldXZ.x-.761*(worldXZ.y+2113.);
          float shade=smoothstep(247.,255.,crossX)*(1.-smoothstep(301.,310.,crossX));
          diffuseColor.rgb*=1.-.48*shade;
        `);
      };
      add(new T.Mesh(g,m),'浮山路 · 望江西路');
    }
    paving();
    // Offset all furnishings beyond the swept path, including at the two
    // median cuts. The bridge is transverse and is never a route edge.
    const steel=0x47545b,stone=0xa5a09a,pearl=0xdfe0d9;
    function put(batch,x,y,z,w,h,d,c,yaw=0,roll=0,tilt=0){
      batch.push([x,y,z,w,h,d,c,yaw,roll,tilt]);
    }
    const box=(...args)=>put(blocks,...args);
    function along(line,spacing,callback){
      let next=spacing*.48,index=0;
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[a,b]=line[i],l=hypot(a-x,b-z),u=(a-x)/l,v=(b-z)/l;
        for(;next<l;next+=spacing)callback(x+next*u,z+next*v,u,v,index++);
        next-=l;
      }
    }
    function viaduct([a,b]){
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,l=length(a,b);
      const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,angle=atan2(-v,u),top=20.7;
      if(paint){
        paint.save();paint.translate(x+6,z+7);paint.rotate(-angle);
        paint.fillStyle='#bf0000';paint.fillRect(-225,-10,450,20);
        paint.restore();
      }
      function at(s,t,y,w,h,d,c,roll=0){
        box(x+u*s-v*t,y,z+v*s+u*t,w,h,d,c,angle,roll);
      }
      at(0,0,top-.38,110,.76,17.5,0x85888b);
      at(0,0,top-.99,110,.54,16.9,0x989e9d);
      for(const t of [-7.8,-4,0,4,7.8]){
        at(0,t,top-1.38,110,.94,.46,0x727b82);
        at(0,t,top-1.82,110,.16,1.1,0xb7b5ad);
      }
      for(const side of [-1,1]){
        at(0,side*8.54,top+.43,110,.88,.4,0xccc8b9);
        at(0,side*8.74,top+.61,110,.19,.05,0x4a937b);
        at(0,side*8.57,top+1.26,110,.1,.12,pearl);
        for(let i=-54;i<=54;i+=6)at(i,side*8.58,top+1.04,.098,.43,.1,steel);
        for(const t of [-5,5]){
          at(side*43,t,top/2-1,2.05,top-3.9,2.42,0xb0aba3);
          at(side*43,t,top-3.55,2.21,1.14,3.5,0x878e8e);
        }
        at(side*43,0,top-2.45,2.9,1.18,16.3,0xc6c1b2);
        // A low sloped approach returns to the existing expressway.
        const drop=top-.79,slope=atan2(-side*drop,192),len=hypot(192,drop);
        at(side*151,0,top-drop*.5-.51,len,1.06,17.5,0x818384,slope);
        for(const t of [-8.4,8.4])at(side*151,t,top-drop*.5+.38,len,.82,.6,0xc5bfb0,slope);
        // Continue the 6/14 m marking rhythm onto the inclined asphalt.
        for(let s=63;s<245;s+=14)for(const t of [-3.8,0,3.8]){
          at(side*s,t,top-(s-55)*drop/192+.048,6,.035,.15,pearl,slope);
        }
        for(let i=0;i<5;i++){
          const s=55+19.2+i*38.4,h=top-(s-55)*drop/192;
          at(side*s,0,h/2-1.14,38.5,h-1.7,16.9,0x7c806a);
        }
      }
      for(const t of [-3.8,0,3.8])for(let i=-49;i<=49;i+=14)at(i,t,top+.022,6,.04,.15,pearl);
    }
    express.forEach(viaduct);
    let seed=321575067;
    const rnd=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
    const leafPalettes=[
      [0xa8c673,0x9db574,0xc4cc8b,0x78a369],[0x7aa972,0x76a16a,0x80b377,0x6d9765],
      [0xe9b054,0xc57944,0xe09655,0x86a579],[0x998a78,0xa59582,0xae9681,0x66846e]
    ];
    function tree(x,z,h){
      const y=ground(x,z)-.17,c=leafPalettes[season][Math.floor(rnd()*4)],a=rnd()*PI;
      put(trunks,x,y+h*.32,z,h*.042,h*.65,h*.042,0x59473a);
      const w=h*(.71+.39*rnd());
      if(paint){
        paint.fillStyle=season===3?'#7a0000a0':'#c10000c0';
        paint.beginPath();paint.ellipse(x+h*.45,z+h*.41,w*.79,w*.58,.74,0,2*PI);paint.fill();
        paint.fillRect(x-1.8,z-1.8,4.6,4.6);
      }
      if(leaves){
        for(let i=0;i<2;i++)put(crowns,x,y+h*.694,z,w,h*.82,1,c,a+i*1.57,.26*rnd()-.13,-.19-.35*rnd());
        put(crowns,x,y+h*.65,z,w*.91,w*.91,1,c,a,0,-1.29);
      }else put(crowns,x,y+h*.73,z,w*.8,h*.66,w*.77,c,a);
    }
    function clear(x,z,r){
      return z< -1012&&distance(x,z)>r&&abs(x-.761*(z+2113)-277)>37&&
        abs(z+1454)>10&&abs(x-806)>13&&abs(x-1295)>8;
    }
    for(const road of [fushan,eastern,western])for(const side of road===fushan?[-1,1]:[1]){
      const r=road===fushan?10.8:12;
      along(road,10.6,(x,z,u,v,i)=>{
        const a=x-v*r*side,b=z+u*r*side;
        if(!clear(a,b,8)||a>2210&&a<2272&&b< -2190)return;
        tree(a,b,7.3+3.5*rnd());
        if(road!==fushan||side===1&&z< -1420){
          const w=17+14*rnd(),p=x-v*w*side,q=z+u*w*side;
          if(clear(p,q,12))tree(p,q,6.4+8.8*rnd());
        }
        if(i%4!==1||road===fushan&&side<0)return;
        const p=a+4.5*u,q=b+4.5*v,y=ground(p,q),yaw=atan2(-v,u);
        if(!clear(p,q,7))return;
        box(p,y+3.97,q,.17,8.16,.17,steel,yaw);
        box(p,y+.47,q,.34,1.12,.34,0x748182,yaw);
        box(p+v*1.55,y+7.9,q-u*1.55,.13,.13,3.2,steel,yaw);
        box(p+v*3.2,y+7.85,q-u*3.2,.51,.2,1.19,pearl,yaw);
      });
    }
    // Low concrete shop fronts and apartment bays fill sparse sections of
    // the urban fringe. The surveyed buildings belong to the lake scene.
    function block(x,z,w,d,h,a,i){
      const y=ground(x,z),color=[0xd4cdbe,0xbec8c8,0xe5decf,0xb2a497,0xcbd0cc][i%5];
      const axis=cos(a),across=sin(a);
      function unit(u,v,b,t,width,depth,c){
        put(homes,x+axis*u+across*v,y+(b+t)/2,z+axis*v-across*u,width,t-b,depth,c,a);
      }
      if(paint){
        paint.save();paint.translate(x,z);paint.rotate(-a);
        paint.fillStyle='#00de00';paint.fillRect(-w*.5-6,-d*.5-7,w+12,d+14);
        paint.fillStyle='#e00000a8';
        for(const t of [.22,.58,.96])paint.fillRect(-w*.5+t*h*.75,-d*.5+t*h*.82,w,d);
        paint.restore();
      }
      // Stepped wings, rooftop plant and darker stairwells break up the
      // roofline. The plinth is buried far enough to meet the sloping verge.
      unit(0,0,-5,h,w,d,color);
      unit(0,0,h-.08,h+.44,w+.7,d+.68,[0x777c7d,0x989790,0x63737b][i%3]);
      const side=i%2?1:-1;
      unit(side*w*.22,-d*.07,h+.38,h+2.4,w*.23,d*.38,0xb4afa7);
      if(i%3!==1)unit(-side*w*.22,0,-5,h+1.2,w*.18,d+1.4,0x7c8182);
      if(i%3!==2)unit(-side*w*.47,0,-5,h*.61,w*.41,d+2.1,0xc1bbb1);
      box(x,y+3.79,z,w+.25,.54,d+2.2,[0x447369,0x9e5946,0x5b7580][i%3],a);
      box(x,y+.82,z,w+.07,2.5,d+.17,0x425660,a);
    }
    for(let i=0;i<8;i++)block(-114+4*sin(i*3.68),-1497-60*i,35+6*cos(i*2.4),17,10+3*(i%3),1.563,i);
    for(let i=0;i<16;i++){
      const x=411+i*47+8*cos(i*1.7),z=-2044-.089*x-(i%2?68:-48)+6*sin(i*4.33);
      if(abs(x-806)>48)block(x,z,26+rnd()*16,15+4*rnd(),[16,24,20,13,26,17,12][i%7],.089,i);
    }
    // Irregular shelter belts along the outer cuts, leaving the planted
    // avenue, access streets and all surveyed carriageways unobstructed.
    for(let i=0;i<54;i++){
      const x=64+i*15,side=i%2?1:-1;
      const z=-2054-.089*x+side*(77+rnd()*54);
      for(let j=0;j<6;j++){
        const a=x+44*(rnd()-.5),b=z+31*(rnd()-.5);
        if(clear(a,b,54)&&a<815)tree(a,b,5+12*rnd());
      }
    }
    // Along the mountain side, smaller outlying copses carry the tree
    // line into the foot of the relief without tessellating the entire DEM.
    for(let i=0;i<27;i++){
      const x=398+i*38,z=-2281-185*rnd();
      for(let j=0;j<6;j++){
        const a=x+87*(rnd()-.5),b=z+54*(rnd()-.5);
        if(clear(a,b,102))tree(a,b,10+14*rnd());
      }
    }
    for(let i=0;i<37;i++){
      const x=1240+i*27;
      for(let j=0;j<5;j++){
        const a=x+23*rnd(),b=-2208-42*rnd();
        if(clear(a,b,13)&&a<2210)tree(a,b,8+10*rnd());
      }
    }

    // Street furniture at the lake, the turn and the mountain arrival.
    function signal(x,z,yaw){
      const y=ground(x,z);
      box(x,y+1.85,z,.15,3.88,.15,steel,yaw);
      box(x,y+3.24,z,.49,1.24,.37,0x273638,yaw);
      for(let i=-1;i<=1;i++)box(x+.195*sin(yaw),y+3.24+.37*i,z+.195*cos(yaw),
        .28,.28,.06,i<0?0x67f1c3:0x444d4a,yaw);
    }
    for(const [x,z] of [[-169,-966],[-154,-977],[-146,-994],[-164,-2019],[2268,-2198],[2247,-2170]]){
      signal(x,z,x>2000?-PI/2:0);
    }
    for(const [x,z] of [[-170,-974],[-150,-977],[2247,-2184],[2267,-2184]]){
      box(x,ground(x,z)+.26,z,4,.64,1.4,stone);
      box(x,ground(x,z)+.74,z,3.75,.61,1.21,0x658348);
    }
    for(let i=0;i<15;i++){
      tree(2180+11*i,-2223-14*rnd(),9+6*rnd());
      tree(-220+i*10,-2098-16*rnd(),8+5*rnd());
    }
    // One shared atlas and one draw for all road names and destinations.
    let atlas,updateSigns;
    if(img){
      img.width=512;img.height=1024;
      const g=img.getContext('2d'),p=[],ix=[],uv=[];
      let row=0;
      function paintSign(row,label,en,green=false){
        g.fillStyle=green?'#1f6756':'#165782';g.fillRect(0,row*128,512,128);
        g.strokeStyle='#f6f7e9';g.lineWidth=4;g.strokeRect(6,row*128+6,500,116);
        g.fillStyle='#fffce8';g.textAlign='center';g.font='bold 57px sans-serif';
        g.fillText(label,256,row*128+69,476);g.font='25px sans-serif';g.fillText(en,256,row*128+106,473);
      }
      function sign(x,z,angle,label,en,y=4.95,green=false){
        const h=1.23,w=4.86,base=ground(x,z),bottom=base+y;
        const left=cos(angle),north=-sin(angle),k=p.length/3;
        const u=sin(angle)*.1,v=cos(angle)*.1;
        paintSign(row,label,en,green);
        for(const i of [0,1,2,3]){
          const t=w*(i%2-.5),b=i<2?0:1;
          p.push(x+u+t*left,bottom+b*h,z+v+t*north);
          uv.push(i%2,(7-row+b)/8);
        }
        ix.push(k,k+1,k+2,k+1,k+3,k+2);row++;
        box(x,bottom+h*.5,z,w+.08,h+.08,.17,steel,angle);
        if(green){
          for(const d of [-1.8,1.8])box(x,bottom+h+.78,z+d,.11,1.78,.11,steel);
          return;
        }
        const r=distance(x+left*2.7,z+north*2.7)>distance(x-left*2.7,z-north*2.7)?2.7:-2.7;
        box(x+left*r,base+(y+h)*.5,z+north*r,.19,y+h+.24,.19,steel,angle);
        box(x+left*r*.5,bottom+h*.47-v,z+north*r*.5,3,.14,.14,steel,angle);
      }
      const outward=[
        ['↑ 浮山路','FUSHAN RD   /   大蜀山  3.4 km'],
        ['望江西路 →','WANGJIANG RD W   /   大蜀山'],
        ['← 大蜀山南门','DASHU MOUNTAIN   /   南门']
      ];
      sign(-147,-1008,0,...outward[0]);
      sign(-159,-1024,PI,'↑ 北雁湖','BEIYAN LAKE   /   北入口');
      sign(-148,-2007,0,...outward[1]);
      sign(-126,-2061,PI/2,'← 浮山路','FUSHAN RD   /   北雁湖');
      sign(286,-2073,-PI/2,'G4001   合肥绕城','HEFEI RING EXPRESSWAY',5.3,true);
      sign(313,-2093,PI/2,'G4001   合肥绕城','HEFEI RING EXPRESSWAY',5.3,true);
      sign(2246,-2171,-PI/2,...outward[2]);
      sign(2222,-2197,PI/2,'↑ 北雁湖','BEIYAN LAKE   /   3.5 km');
      const gSigns=geometry(p,ix);gSigns.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      atlas=new T.CanvasTexture(img);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
      // A race can start or end mid-ride. Keep the return road intact
      // and repaint only the three outbound signs on a change of mode.
      let active=true;
      updateSigns=()=>{
        const available=open();
        if(active===available)return;
        active=available;
        [0,2,6].forEach((slot,i)=>paintSign(slot,...(active?outward[i]:['南门接驳暂停','TRANSFER CLOSED'])));
        atlas.needsUpdate=true;
      };
      updateSigns();
      add(new T.Mesh(gSigns,new T.MeshBasicMaterial({map:atlas})),'指路牌');
    }
    const solid=new T.MeshLambertMaterial();
    function instances(list,shape,material,name){
      const mesh=new T.InstancedMesh(shape,material,list.length);
      list.forEach(([x,y,z,w,h,d,c,a,r,t],i)=>{
        dummy.position.set(x,y,z);dummy.rotation.set(t,a,r,'YXZ');dummy.scale.set(w,h,d);
        dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,tint.setHex(c));
      });
      mesh.computeBoundingSphere();add(mesh,name);
    }
    instances(blocks,cube,solid,'G4001 跨线桥与路灯');
    instances(homes,cube,city||solid,'沿街建筑');
    instances(trunks,new T.CylinderGeometry(.31,.52,1,4,1,true),solid,'行道树干');
    instances(crowns,leaves?new T.PlaneGeometry():new T.DodecahedronGeometry(.5),leaves||solid,'行道树冠');
    return {updateSigns,dispose(){atlas?.dispose();cover?.dispose()}};
  }
  return {supported,open,lake,gate,contains,distance,floor,pavement,ground,path,route,rideLane,chart,create};
})();
