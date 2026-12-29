// The field map, minimap, collisions and renderer all read the same metre grid.
const DashuScene=(()=>{
  const T=THREE,{cos,sin,PI,floor,abs,hypot,min,max}=Math;
  function* assemble({scene,images,night,season,texture,owned,sun,uniforms,panorama,mobile,bark,basalt,soil,litter}){
    const S=Shushan,{ground,stations,anchors}=S,A={};
    let seed=932071;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const winter=season===3,obstacles=[],occluders=[],seats=[];
    const lambert=o=>new T.MeshLambertMaterial(o);
    scene.fog.density=night?.0019:.00096;
    sun.castShadow=false;
    function mesh(g,m,name,solid=false,parent=scene){
      const part=new T.Mesh(g,m);part.name=name;parent.add(part);
      if(solid)occluders.push(part);
      return part;
    }
    // Split ground on grid lines. Spend the small cells only along shores
    // with pedestrian walkways and around the nested temple courtyards.
    const terrain=lambert({map:litter,color:winter?0xe6f2ff:season===2?0xb9aa87:0x91b87e});
    // A single static canopy mask shades both shoulders and trails without
    // a second forest render on phones. Sample in terrain coordinates.
    const sheet=document.createElement('canvas');sheet.width=sheet.height=1536;
    const shade=sheet.getContext('2d');shade.fillStyle='#ffffff';shade.fillRect(0,0,1536,1536);
    const canopy=texture(sheet);
    function dapple(material,path){
      material.onBeforeCompile=shader=>{
        shader.uniforms.canopy={value:canopy};
        shader.vertexShader='varying vec2 terrainXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainXZ=position.xz;');
        shader.fragmentShader='uniform sampler2D canopy;varying vec2 terrainXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float cover=texture2D(canopy,(terrainXZ*vec2(1.,-1.)+1920.)/3840.).r;
          float fleck=.24*sin(terrainXZ.x*1.7+4.*sin(terrainXZ.y))+.17*cos(terrainXZ.y*2.3+sin(terrainXZ.x));
          diffuseColor.rgb*=.53+.47*cover+fleck*(1.-cover);
          ${path?'float verge=smoothstep(.34,.50,abs(vMapUv.x-.5));diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.65,.36),verge);':''}`);
      };
      material.customProgramCacheKey=()=>path?'dashuPath':'dashuFloor';
    }
    // Keep the leaf litter in clearings, fade to moss under the trees.
    if(!winter){
      const landShader=terrain.onBeforeCompile;
      const moss=texture('moss-small');
      terrain.customProgramCacheKey=()=> 'forestHumus';
      terrain.onBeforeCompile=shader=>{
        landShader(shader);
        shader.uniforms.mossMap={value:moss};
        shader.fragmentShader='uniform sampler2D mossMap;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          vec3 leafFloor=texture2D(map,vMapUv*1.6).rgb;
          vec3 mossFloor=texture2D(mossMap,vMapUv*.86).rgb;
          float green=smoothstep(.012,.11,texture2D(mossMap,vMapUv*.12).g);
          diffuseColor.rgb*=mix(leafFloor*1.22,mossFloor*vec3(.84,2.17,1.12),green*${season===2?'.37':'.92'});`);
      };
    }
    if(winter){terrain.map=null;terrain.color.set(0xc8d4dc)}
    const detail=lambert({map:soil,color:winter?0xe9eaed:0xc2af93,side:T.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
    dapple(terrain,false);dapple(detail,true);
    // Reuse the leaf-litter texture, with a soft grassy fringe around the visitor gardens.
    const grass=lambert({map:litter,color:0x9ea579,vertexColors:true});
    dapple(grass,false);
    const entryPath=lambert({map:soil,color:winter?0xe3e7eb:0xaaa69d,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
    dapple(entryPath,false);
    const shadePath=entryPath.onBeforeCompile;
    entryPath.customProgramCacheKey=()=> 'dashuPaved';
    entryPath.extensions={derivatives:true};
    entryPath.onBeforeCompile=shader=>{
      shadePath(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb=mix(diffuse, diffuseColor.rgb,.22);
        vec2 q=terrainXZ*vec2(.9,1.8);
        #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
        float filterWidth=max(fwidth(q.x),fwidth(q.y));
        #else
        float filterWidth=clamp(length(vViewPosition)*.003,0.,1.);
        #endif
        q.x+=.5*mod(floor(q.y),2.);
        vec2 seam=.5-abs(fract(q)-.5);
        float joint=1.-smoothstep(.005,.017+filterWidth,min(seam.x,seam.y));
        diffuseColor.rgb*=1.+(.14*(fract(dot(floor(q),vec2(.5,.373)))-.5)-.34*joint)*(1.-smoothstep(.06,.8,filterWidth));
        float vergeLine=abs(vMapUv.x-.5);
        if(abs(vergeLine-.433)<.015)diffuseColor.rgb*=.45;
      `);
    };
    function geometry(p,uv,ix){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(ix);g.computeVertexNormals();return g;
    }
    const entries=stations.slice(22,25);
    const onApron=(x,z)=>entries.some(st=>{
      const dx=x-st.x,dz=z-st.z;
      if(abs(dx)>27||abs(dz)>27)return false;
      const d=dx*sin(st.yaw)-dz*cos(st.yaw);
      return d> -5&&d<23&&abs(dx*cos(st.yaw)+dz*sin(st.yaw))<6.45;
    });
    const patches=[],cells=new Map();
    // Match the road to both the walk surface and the actual terrain
    // triangles, including the diagonal across each coarse grid square.
    function paving(x,z){
      const i=floor(x/160),j=floor(z/160),cell=cells.get(i*64+j);
      const h=ground(x,z);
      if(!cell)return h;
      const {n,p}=cell,u=(x/160-i)*n,v=(z/160-j)*n;
      const a=floor(u),b=floor(v),s=u-a,t=v-b;
      const k=3*(a+b*(n+1))+1;
      const f=p[k],g=p[k+3*(n+2)];
      return max(h,(1-max(s,t))*f+min(s,t)*g+abs(s-t)*p[k+(s>t?3:3*(n+1))]);
    }
    // A single continuous bed lies below the detailed cells. Only nearby
    // cells submit fine shoreline triangles. The overlap hides seams.
    {
      const p=[],uv=[],ix=[];
      for(let i=0;i<=140;i++)for(let j=0;j<=150;j++){
        const x=j*24-1920,z=i*24-1920,k=i*151+j;
        p.push(x,ground(x,z)-5.2,z);uv.push(x/7,z/7);
        if(i*j)ix.push(k-152,k-1,k,k-152,k,k-151);
      }
      mesh(geometry(p,uv,ix),terrain,'远山');
    }
    for(let x=-1920;x<1760;x+=160)for(let z=-1760;z<1440;z+=160){
      if(z===-1760)yield 74;
      const street=(x===0||x===160)&&z<=-1280;
      const zoo=abs(x+80-stations[36].x)<157&&abs(z+80-stations[36].z+60)<150;
      const close=street||zoo||S.court(x+80,z+80)&&KaifuPark.clear(...S.campus(x+80,z+80),100)||x===-960&&z===-480||
        x===-160&&z>=-160&&z<=0||x===480&&z===-480||x===640&&z===1120||x===-320&&z===160||
        x>=-1760&&x<=-1600&&z>=-160&&z<=0;
      const fine=close||S.basin(x+80,z+80,2)||x===0&&z===-1120;
      const n=close?80:fine?40:20;
      const templePatch=S.court(x+80,z+80)&&KaifuPark.clear(...S.campus(x+80,z+80),120);
      const gardenPatch=!winter&&(street||zoo||templePatch);
      const p=[],uv=[],ix=[],tint=[];
      for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
        const a=x+j*160/n,b=z+i*160/n,k=i*(n+1)+j;
        p.push(a,S.naturalGround(a,b)-.005-(S.yard(a,b)?KaifuPark.bed(...S.campus(a,b)):0),b);uv.push(a/7,b/7);
        if(gardenPatch){
          const garden=templePatch?KaifuPark.clear(...S.campus(a,b),15)?0:25:min(max(abs(a-stations[36].x+3)-63,abs(b-stations[36].z+60)-56),max(abs(a-145)-40,abs(b+1391)-121));
          const m=max(0,min(1,1-garden/21))*(.82+.12*cos(a*.47+b*.28)+.06*sin(b*.74));
          tint.push(1+.31*m,1+(season===2?.88:1.55)*m,1+.62*m);
        }
      }
      // The 8 m base grid misses a 2.5 m cut. Subdivide only intercepted
      // cells; taper to their original triangles outside the shoulder.
      const span=160/n;
      for(let i=1;i<=n;i++)for(let j=1;j<=n;j++){
        const a=x+j*span,b=z+i*span,k=i*(n+1)+j;
        if(gardenPatch||S.trail(a-span*.5,b-span*.5,false,true)>span*.72+9){
          ix.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
          continue;
        }
        const first=p.length/3;
        for(let l=0;l<=span;l++)for(let m=0;m<=span;m++){
          const u=a-span+m,v=b-span+l,t=first+l*(span+1)+m;
          const raw=((span-max(l,m))*p[(k-n-2)*3+1]+min(l,m)*p[k*3+1]+abs(l-m)*p[(l>m?k-1:k-n-1)*3+1])/span;
          const d=S.trail(u,v,false,true),bed=ground(u,v)-.005;
          // Keep the render mesh under both ribbons where paths cross.
          const cut=max(0,min(1,(2.45-d)*1.45));
          const apron=max(0,min(1,1-S.carriageGap(u,v)))*max(0,min(1,(9-d)*.5));
          p.push(u,raw+(bed-raw)*min(1,max(0,(9-d)*.29))-.175*cut-.23*apron,v);
          uv.push(u/7,v/7);
          if(l*m)ix.push(t-span-2,t-1,t,t-span-2,t,t-span-1);
        }
      }
      cells.set((x/160)*64+z/160,{n,p});
      const patch=geometry(p,uv,ix);
      if(gardenPatch)patch.setAttribute('color',new T.Float32BufferAttribute(tint,3));
      patches.push({x:x+80,z:z+80,part:mesh(patch,gardenPatch?grass:terrain,'林地',true)});
    }
    // A small periodic slope map, filtered by the GPU down to the horizon.
    // Use an independent seed so changing the water never moves a tree or perch.
    const size=128,heights=new Uint8Array(size*size),slopes=new Uint8Array(size*size*4);
    let waveSeed=3053;
    for(let i=0;i<heights.length;i++){
      waveSeed=(Math.imul(waveSeed,1664525)+1013904223)>>>0;
      heights[i]=waveSeed>>>24;
    }
    const level=(x,z)=>heights[(z&(size-1))*size+(x&(size-1))];
    for(let z=0;z<size;z++)for(let x=0;x<size;x++){
      const i=4*(z*size+x);
      slopes[i]=128+.5*(level(x+1,z)-level(x-1,z));
      slopes[i+1]=128+.5*(level(x,z+1)-level(x,z-1));
      slopes[i+2]=level(x,z);
      slopes[i+3]=255;
    }
    const ripples=new T.DataTexture(slopes,size,size);
    ripples.wrapS=ripples.wrapT=T.RepeatWrapping;
    ripples.generateMipmaps=true;
    ripples.minFilter=T.LinearMipmapLinearFilter;ripples.magFilter=T.LinearFilter;
    ripples.needsUpdate=true;owned.push(ripples);
    const water=new T.MeshBasicMaterial();
    water.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{sky:uniforms.sky,time:uniforms.time,waves:{value:ripples},
        deep:{value:new T.Color(night?0x102639:[0x28565a,0x205352,0x394f49,0x345369][season])},
        shallow:{value:new T.Color(night?0x1b3241:winter?0x68818a:0x4b7266)}});
      // mvPosition includes the placement of instanced pools as well as the main lakes.
      const vary='varying vec3 lakeRay;varying vec2 lakeRim;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        lakeRay=mvPosition.xyz*mat3(viewMatrix);
        lakeRim=length(modelMatrix[0].xyz)>100.?position.xy*1.06:vec2(0.);`);
      shader.fragmentShader=vary+`
        uniform sampler2D sky,waves;
        uniform vec3 deep,shallow;
        uniform float time;
        ${panorama}
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        vec3 d=normalize(lakeRay);
        vec2 p=lakeRay.xz+cameraPosition.xz;
        // Crosswind and fine capillary ripples ride a slower, irregular swell.
        vec2 wind=vec2(dot(p,vec2(.96,.28)),dot(p,vec2(-.28,.96)));
        vec3 swell=texture2D(waves,wind*vec2(.012,.005)-time*vec2(.006,.001)).rgb-.5;
        vec2 a=texture2D(waves,wind*vec2(.067,.018)+swell.xy*.009-time*vec2(.018,.002)).rg-.5;
        vec2 b=texture2D(waves,vec2(.165*p.x-.052*p.y,.023*p.x+.065*p.y)-time*vec2(.027,-.006)).rg-.5;
        vec2 slope=(swell.xy*.076+a*.178+b*.156)*(.92+.48*swell.z);
        vec3 r=reflect(d,normalize(vec3(slope.x,1.,slope.y)));
        float angle=atan(r.x,abs(r.z)<.00001?.00001:-r.z)*.15915494+.5;
        float high=smoothstep(5.,40.,cameraPosition.y);
        vec3 reflection=panorama(vec2(angle,clamp(.36+.27*high+.74*abs(r.y),.03,.994)));
        ${night?'reflection=vec3(.056,.128,.24)*dot(reflection,vec3(.26,.62,.12));':''}
        float shallows=smoothstep(.88,1.01,length(lakeRim)+swell.z*.012);
        vec3 body=mix(deep,shallow,shallows)*(1.+.10*swell.z+.13*a.y);
        float fresnel=1.-clamp(abs(r.y)*.62+abs(d.y)*.38,0.,1.);
        fresnel*=fresnel;
        float gloss=.055+.66*fresnel*fresnel;
        gloss*=1.-.29*shallows;
        vec3 lake=mix(body,reflection,gloss);
        vec3 sunRay=normalize(vec3(${night?'.44,.31':winter?'.45,.37':'.45,.45'},-1.));
        float shine=smoothstep(.994,.99995,dot(r,sunRay));
        diffuseColor.rgb=lake+${night?'vec3(.095,.155,.23)':'vec3(.58,.42,.25)'}*shine*shine;
      `);
    };
    water.customProgramCacheKey=()=>`dashu-water-${night?'night':winter?'winter':'day'}`;
    for(const l of S.lakes){
      const pool=new T.CircleGeometry(1,96),verts=pool.attributes.position;
      for(let j=1;j<verts.count;j++){
        const x=verts.getX(j),y=verts.getY(j),r=l.edge(Math.atan2(-y,x));
        verts.setXY(j,x*r,y*r);
      }
      const part=mesh(pool,water,'水岸');
      part.rotation.x=-PI/2;part.scale.set(l.rx*1.06,l.rz*1.06,1);part.position.set(l.x,l.y,l.z);
    }
    const boxes=[],rocks=[],clusters=new Map(),matrix=new T.Object3D(),ink=new T.Color();
    function instances(list,g,m,name,solid=false){
      if(!list.length)return;
      const item=new T.InstancedMesh(g,m,list.length);
      list.forEach(([x,y,z,w,h,d,color,yaw=0,tilt=0],i)=>{
        matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(0,yaw,tilt,'YXZ');matrix.updateMatrix();
        item.setMatrixAt(i,matrix.matrix);item.setColorAt(i,ink.set(color));
      });
      item.name=name;scene.add(item);if(solid)occluders.push(item);
      return item;
    }
    function box(x,y,z,w,h,d,color,a=0){boxes.push([x,y,z,w,h,d,color,a])}
    // One repeating 22 m street section with paired yellow centre lines,
    // broken lane lines and pale tiled pavements. No per-dash draw calls.
    const paint=document.createElement('canvas');paint.width=paint.height=512;
    const inkRoad=paint.getContext('2d');
    function stripe(x,w,color,y=0,h=512){
      inkRoad.fillStyle=color;inkRoad.fillRect(x,y,w,h);
    }
    stripe(0,512,winter?'#797e81':'#545b60');
    for(const x of [250,259])stripe(x,3,'#efbf5c');
    for(const side of [-1,1]){
      for(let y=0;y<512;y+=256)stripe(254+side*80,4,'#f6f2e3',y,95);
      stripe(254+side*158,4,'#f6f2e3');
      const left=side===1?427:0;
      stripe(left,85,winter?'#d2d7dc':'#b2a392');
      for(let y=0;y<512;y+=16)stripe(left,85,'#897f76',y,1);
      for(let j=0;j<5;j++)stripe(left+j*17,1,'#897f76');
      stripe(252+side*167,8,'#d7d3c7');
    }
    const asphalt=lambert({map:texture(paint),side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
    dapple(asphalt,false);
    yield 75;
    // Use the same shadow mask for the road, stone flights and forest floor.
    const stone=lambert({map:soil,vertexColors:true,side:T.DoubleSide});
    dapple(stone,false);
    const surfaceShader=stone.onBeforeCompile;
    stone.customProgramCacheKey=()=> 'granite';
    stone.onBeforeCompile=shader=>{
      surfaceShader(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        `vec2 grain=vMapUv*1.34;
          float chip=texture2D(map,grain).g;
          float edge=abs(vMapUv.x-.69);
          float joint=abs(fract(vMapUv.x*2.24+.19*floor(vMapUv.y*3.6))-.5);
          float stain=smoothstep(.39,.69,edge+.56*chip);
          diffuseColor.rgb*=mix(vec3(.64,.63,.59),vec3(.46,.51,.31),stain)+chip*1.4;
          diffuseColor.rgb*=.78+.22*smoothstep(0.,.023,joint+fwidth(vMapUv.x));`);
    };
    const drive=lambert({map:soil,color:winter?0xbac1c5:0x787976,side:T.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
    dapple(drive,false);
    const driveShader=drive.onBeforeCompile;
    drive.customProgramCacheKey=()=> 'summitRoad';
    drive.onBeforeCompile=shader=>{
      driveShader(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'float curb=abs(vMapUv.x-.5); diffuseColor.rgb*=(.64+texture2D(map,vMapUv*2.).ggg)*(curb>.47?1.38:curb>.455?.53:1.);');
    };
    // Do not submit the whole 8 km road when walking through a single bend.
    const lanes=new Map(),roadTiles=[];
    function strip(x,z,material,name){
      const key=material.id+':'+name+':'+floor(x/384)+':'+floor(z/384);
      if(!lanes.has(key))lanes.set(key,{p:[],uv:[],ix:[],colors:[],material,name});
      return lanes.get(key);
    }
    // Each slab has a level tread on the fall line and a darker exposed nose.
    // The camera follows the smooth walking grade through the middle of each step.
    function flight(x,z,u,v,width){
      const length=hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length;
      const half=width*.5,run=length-5;
      if(run<4)return;
      const n=Math.ceil(run/.46),span=run/n;
      let prior;
      for(let j=0;j<n;j++){
        const d=2.5+j*span,a=x+dx*d,b=z+dz*d;
        if(S.carriageGap(a,b)<1.35){prior=null;continue}
        const w=half-.045+.038*sin(7*d);
        const h=ground(a+dx*span*.5,b+dz*span*.5);
        const rise=ground(a+dx*span,b+dz*span)-ground(a,b);
        const top=h+.058,front=top-.5*rise,back=top+.5*rise;
        const slope=abs(rise)<.04||j%17>=15?rise:rise*.08;
        const level=top-slope*.5,end=top+slope*.5;
        const {p,uv,ix,colors}=strip(a,b,stone,'山径石阶');
        const lum=(winter?1.24:1)*(.44+.055*sin(d*9.4)+.032*cos(d*5));
        function edge(t,y,shade){
          for(const r of [-w,w]){
            p.push(a+dx*t-dz*r,y,b+dz*t+dx*r);
            uv.push((r+w)*.56,(d+t)*.6);
            colors.push(lum*shade,lum*shade*.97,lum*shade*.88);
          }
        }
        const k=p.length/3;
        edge(0,level,.88);edge(span,end,1);
        ix.push(k,k+1,k+2,k+2,k+1,k+3);
        edge(0,prior??front-.12,.37);edge(0,level,.48);
        for(let j=uv.length-8;j<uv.length;j+=2)uv[j+1]+=j<uv.length-4?-.13:0;
        ix.push(k+4,k+5,k+6,k+6,k+5,k+7);
        edge(0,front-.68,.38);edge(span,back-.68,.4);
        ix.push(k,k+2,k+8,k+8,k+2,k+10,k+1,k+9,k+3,k+3,k+9,k+11);
        prior=end;
      }
    }
    // Continuous ribbons, with shared corners and a fine transverse grid on slopes.
    for(const {points,width,kind,name} of S.roads){
      const avenue=kind==='avenue';
      if(points[0][1]===-1528)continue;
      const approach=points[0][0]===145&&points[0][1]===-1248;
      const stairs=kind==='steps';
      const surface=avenue?asphalt:approach||kind==='paving'?entryPath:
        stairs||kind==='summit'||kind==='ring'||kind==='approach'?drive:detail;
      const title=avenue?name:approach?'北门林荫道':'山路';
      let dist=0;
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[u,v]=points[i],len=hypot(u-x,v-z),n=Math.ceil(len/(kind==='summit'?1.15:1.8));
        if(!n)continue;
        if(stairs)flight(x,z,u,v,width);
        const {p,uv,ix}=strip((x+u)*.5,(z+v)*.5,surface,title);
        for(let j=0;j<=n;j++){
          const a=x+j*(u-x)/n,b=z+j*(v-z)/n;
          let angle=Math.atan2(v-z,u-x);
          const prev=j===0?points[i-2]:j===n?points[i+1]:null;
          if(prev)angle=Math.atan2((v-z)/len+(j?(prev[1]-v):(z-prev[1]))/hypot(prev[0]-a,prev[1]-b),
            (u-x)/len+(j?(prev[0]-u):(x-prev[0]))/hypot(prev[0]-a,prev[1]-b));
          // Test the centre of each strip so both approaches stop at the deck.
          const slab=stairs&&j*len/n>3&&j*len/n<len-3&&S.carriageGap(a,b)>3;
          const paved=j&&!onApron(a,b)&&!S.yard(a,b)&&!S.board(a-(u-x)/(2*n),b-(v-z)/(2*n));
          for(let k=0;k<=4;k++){
            const r=width*(k*.25-.5),xx=a-r*sin(angle),zz=b+r*cos(angle),q=p.length/3;
            // Keep the paved switchback above unpaved spurs at crossings.
            const lift=avenue?.083:kind==='summit'?.078:surface===detail?.026:.043;
            p.push(xx,stairs?ground(xx,zz)+(slab?-.11:.046):paving(xx,zz)+lift,zz);
            uv.push(k/4,(dist+len*j/n)/width);
            if(k&&paved)ix.push(q-6,q-1,q,q-6,q,q-5);
          }
        }
        dist+=len;
      }
    }
    for(const {p,uv,ix,colors,material,name} of lanes.values()){
      if(!ix.length)continue;
      const g=geometry(p,uv,ix);
      if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      const piece=mesh(g,material,name);
      g.computeBoundingBox();
      roadTiles.push({piece,box:g.boundingBox});
    }
    lanes.clear();
    cells.clear();
    const leaf=texture('bough'),leaves=lambert({map:leaf,alphaTest:.41,side:T.DoubleSide});
    const wood=lambert({map:bark});
    // Distant trees use one camera-facing leaf card per crown and a small
    // number of sector batches. The same tile decision hides close cards.
    const crown=new T.MeshBasicMaterial({map:leaf,alphaTest:.29,side:T.DoubleSide,color:night?0x506387:0xffffff});
    const nearRange={value:0};
    function foliageShader(shader){
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec4 leafTex=texture2D(map,vMapUv);
        float l=dot(leafTex.rgb,vec3(.26,.63,.11));
        ${winter?'float snow=smoothstep(.03,.24,l+.06*vMapUv.y);leafTex.rgb=mix(vec3(.05,.077,.12),vec3(.76,.84,.99),snow)*(.58+.42*snow+.31*l);':'leafTex.rgb*=1.37;'}
        diffuseColor*=leafTex;`);
    }
    leaves.onBeforeCompile=foliageShader;
    crown.onBeforeCompile=shader=>{
      foliageShader(shader);
      shader.uniforms.nearRange=nearRange;
      shader.vertexShader='uniform float nearRange;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec3 centre=instanceMatrix[3].xyz;
        vec2 tile=floor(centre.xz/128.)*128.+64.;
        vec4 mvPosition=modelViewMatrix*vec4(centre,1.);
        mvPosition.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=distance(cameraPosition.xz,tile)<nearRange?vec4(2.,2.,2.,1.):projectionMatrix*mvPosition;`);
    };
    const palette=[[0x83ad47,0x668931,0x466b2c],[0x426534,0x7e9336,0x395929],[0x9e5b22,0xd49332,0x73632f],[0xc9d6de,0xe1ebef,0x81939e]][season];
    function cell(x,z){
      const a=floor(x/128),b=floor(z/128),id=a*256+b;
      if(!clusters.has(id))clusters.set(id,{x:a*128+64,z:b*128+64,near:[],leaves:[],far:[]});
      return clusters.get(id);
    }
    function bush(x,y,z,r,n=2,bloom=false){
      const batch=cell(x,z),tint=bloom?0xffbcb4:winter?0xe4efff:0x91ad62;
      for(let j=0;j<min(3,n);j++)batch.leaves.push([x,y+r*.35,z,r*1.5,r,r,tint,j*1.56+.2]);
    }
    function grow(x,z,h,r,skip=false,wild=false){
      const y=ground(x,z),batch=cell(x,z),w=h*(.54+random()*.32);
      const tint=palette[floor(random()*3)],angle=random()*PI;
      if(skip)return;
      // The terrain seed is shared with the obstacle layout. Vary silhouettes
      // and light by stand without consuming more draws from that seed.
      const stand=sin(x*.025+cos(z*.031))+cos(z*.019+x*.012)+angle*.35;
      const pine=wild&&y>48&&stand>.78;
      const slim=wild&&!pine&&stand<-.65;
      const width=w*(pine?.61:slim?.68:1);
      const hue=!wild?(winter?0xfaffff:season===2?0xefaf54:0xbdd686):
        pine?(winter?0xacc7c4:0x719980):winter?tint:season===2?
        [0xd78659,0xf1bb65,0xb6bd6c][floor(angle*.95)]:
        [0x97bd7f,0xd1d980,0x8fb490][floor(angle*.95)];
      shade.fillStyle='rgba(14,22,15,.46)';shade.beginPath();shade.arc((x+1920-h*.21)*.4,(z+1920+h*.19)*.4,width*.31,0,2*PI);shade.fill();
      batch.near.push([x,y+h*.32-.5,z,r,h*.7+1,r,0xbba388]);
      batch.far.push([x,y+h*.68,z,width*2.17,h*(pine?1.56:slim?1.42:1.24),1,wild?hue:winter?tint:season===2?0xffac59:0xc6d891]);
      for(let i=0;i<2;i++){
        const a=angle+i*PI/2;
        batch.leaves.push([x,y+h*(pine?.64:.73),z,width*1.6,h*(pine?.7:slim?1.09:.88),width,hue,a]);
        if(pine)batch.leaves.push([x,y+h*.96,z,width*.94,h*.6,width,hue,a+.56]);
      }
      const o={x,z,r:r*1.12};
      if(h>6&&S.trail(x,z)<9){
        // Match the six-sided stem, including its buried lower end.
        const taper=-.35*r/(h*.7+1);
        o.bark=[x,y+2.5,z,r+taper*(3.5+.03*h),0,0,taper,6];
      }
      obstacles.push(o);
      return [x,y,z,h];
    }
    const treeKey=(x,z)=>Math.round(x*100)*1e6+Math.round(z*100);
    // Six leader curves × four branching patterns. Use a separate random
    // stream for each limb, leaving terrain, collisions and other trees
    // unchanged. The foot lies on the top ridge of a level saddle.
    // A new outing changes the actual branches, not the collision or path seed.
    // Build the saddle and the bird's foot anchor from the same rotated vector.
    const outing=(Math.random()*4294967296)>>>0;
    const leaders=[
      [.19,.44,.61,.14,.25],[.34,.22,.72,.09,-.16],
      [.21,.12,.55,.33,.19],[.38,.49,.74,.19,.06],
      [.23,.28,.69,-.1,-.2],[.31,.35,.56,.25,-.08]
    ];
    function limb(batch,points,radii){
      const {p,uv,ix}=batch.wood??={p:[],uv:[],ix:[]};
      const sides=6,base=p.length/3;
      for(let i=0;i<points.length;i++){
        const [x,y,z]=points[i],a=points[max(0,i-1)],b=points[min(points.length-1,i+1)];
        const dx=b[0]-a[0],dz=b[2]-a[2],n=hypot(dx,dz)||1;
        for(let j=0;j<sides;j++){
          const q=j*PI/3,r=radii[i],d=sin(q)*r/n;
          p.push(x-dz*d,y+r*cos(q),z+dx*d);
          uv.push(j/sides,i*.52);
          if(i){
            const k=base+i*sides+j,h=base+i*sides+(j+1)%sides;
            ix.push(k-sides,h-sides,k,k,h-sides,h);
          }
        }
      }
    }
    function twig([x,y,z,h],dx,dz,dy){
      let salt=outing^Math.round(sin(23*x+17*z+dx+dz*7+dy*18)*2147483647);
      const rand=()=>((salt=(Math.imul(salt,1664525)+1013904223)>>>0)/4294967296);
      const turn=(rand()-.5)*.65,reach=.87+.27*rand();
      const nx=reach*(dx*cos(turn)-dz*sin(turn));
      dz=reach*(dx*sin(turn)+dz*cos(turn));dx=nx;
      const l=hypot(dx,dz),a=y+min(3.25,h*.4)+dy+(rand()-.5)*.58,batch=cell(x,z);
      const style=floor(24*rand()),fork=style%4,side=rand()<.5?-1:1;
      const [u,b,v,c,w]=leaders[floor(style/4)];
      const s=min(l,2.8),r=.033+rand()*.017;
      // Join the stem below its visible end even for the highest tips.
      const baseY=min(a-.22-rand()*.36,y+.56*h);
      const point=(k,f,j)=>[x+k*dx-j*dz,a+f,z+k*dz+j*dx];
      const start=[x,baseY,z];
      const knee=point(u,(baseY-a)*.67-b*s*.44,w*side);
      const elbow=point(v,(baseY-a)*.28-c*s*.37,w*side*(rand()-.28));
      const contact=point(1,0,0),end=point(1.1+rand()*.24,(rand()-.25)*s*.24,side*.12);
      const heel=point(1-.12/l,0,0),toe=point(1+.1/l,0,0);
      limb(batch,[start,knee,elbow,heel,contact,toe,end],[.116,.093,.067,r+.007,r,r*.85,.009]);
      const sprout=(from,angle,length,rise,thick)=>{
        const q=Math.atan2(dz,dx)+angle;
        const b=[from[0]+length*cos(q),from[1]+rise,from[2]+length*sin(q)];
        const m=[(from[0]+b[0])*.5+.09*sin(q),(from[1]+b[1])*.5-.11,(from[2]+b[2])*.5-.09*cos(q)];
        limb(batch,[from,m,b],[thick,thick*.64,.006]);
        return b;
      };
      const bud=sprout(fork===1?elbow:knee,side*(.48+.8*rand()),s*(.32+.38*rand()),(.14+.34*rand())*s,.052);
      if(fork!==0)sprout(elbow,-side*(.35+rand()),s*.44,fork===2?-.23:.29,.034);
      if(fork>=2)sprout(bud,side*1.46,s*.18,.21,.015);
      if(fork===3)sprout(knee,-side*1.38,s*.48,.62,.043);
      if(!winter&&rand()<.62)batch.leaves.push([...bud,.84+rand()*.8,.63+rand()*.61,1,palette[floor(rand()*3)],rand()*PI]);
      const tip=point(1,r,0);
      tip.style=style;
      // Limit foot travel to this branch's heel/contact/toe saddle.
      tip.tangent=Math.atan2(dz,dx);
      tip.radius=r;
      tip.layer=a-y<2.5?'low':a-y<5?'fork':a-y<h*.84?'crown':'top';
      tip.tree=treeKey(x,z);
      return tip;
    }
    // Extend a real branch from the trunk, beyond the crown cards.
    // Preserve the terrain RNG and keep the new twigs in the same draw batch.
    function highBranch(tree,a,top){
      const h=tree[3],r=h*(top?.31:.47);
      return twig(tree,r*sin(a),-r*cos(a),h*(top?.92:.62)-min(3.25,h*.4));
    }
    function leafLitter(x,z){
      if(!S.walkable(x,z)||S.board(x,z)||S.yard(x,z)||S.trail(x,z,true)<1.8||S.basin(x,z,1.05))return;
      const h=ground(x,z);
      if(abs(ground(x+.85,z)-h)>.3||abs(ground(x-.85,z)-h)>.3)return;
      if(obstacles.some(o=>abs(o.x-x)<o.r+1.2&&abs(o.z-z)<o.r+.5))return;
      A.litter.push(Object.assign([x,h+.013,z],{layer:'ground',soil:ground}));
    }
    const entriesByStop=new Map([22,23,24,36].map(i=>[i,[]]));
    ShushanGates.create({T,scene,night,season,owned,obstacles,occluders,grow,bush,soilY:ground,
      entries:stations.slice(22,25),landing:(i,p)=>entriesByStop.get(i).push(p)});
    const zooSeats=entriesByStop.get(36);
    for(const side of [-1,1]){
      const ledge=(layer,d,h,z)=>{
        const [x,v]=Foothills.zooPoint(-570+side*d,z);
        zooSeats.push(Object.assign([x,h,v],{layer}));
      };
      for(const d of [11.5,13.1,14.8,16.4])ledge('ticket',d,40.85,584.27);
      for(let j=0;j<4;j++)ledge('rail',10+1.22*j,39.12,577);
      ledge('lamp',7.8,40.52,589);
    }
    // At the street arch use the actual ridge tiles, benches and lamp caps.
    // The temple forecourt has parked cars on both sides of the centre aisle.
    const street=[],temple=[];
    entriesByStop.set(29,street);
    entriesByStop.set(21,temple);
    for(const side of [-1,1]){
      const {x,z}=stations[29];
      street.push(Object.assign([x+side*4.4,28.09,z+6],{layer:'lamp'}),
        Object.assign([x+side*7.21+.2,24.51,z+10],{layer:'bench'}));
      for(const offset of [-1.1,0,1.1])
        street.push(Object.assign([x+5.8*side+offset,31.396,z+18],{layer:'portal'}));
      for(const j of [0,1,3,6]){
        const [u,v]=S.axis(side*(10.55+3.1*j),-9.81);
        temple.push(Object.assign([u,21.66,v],{layer:'car'}));
      }
    }
    for(let k=-3;k<=3;k++)street.push(Object.assign([145+k*1.2,33.146,stations[29].z+18],{layer:'portal'}));
    // The three gates have paved aprons or ramps instead of raw forest soil.
    for(const [i,st] of stations.slice(22,25).entries()){
      const a=st.yaw;
      for(let j=-5;j<24;j+=2){
        const x=st.x+j*sin(a),z=st.z-j*cos(a);
        const size=i===2?13:16,base=ground(x,z)+(i===2?.065:0);
        box(x,base-.137,z,size,.29,2.012,winter?0xc9d2da:j%4===1?0x9d9b91:0xaaa69b,-a);
        for(const side of [-1,1])box(x+side*2.1*cos(a),base+.012,z+side*2.1*sin(a),.17,.023,2,0x89847e,-a);
      }
    }
    const ridge=yield* Ridge.assemble(scene,images,night,obstacles,occluders,{basalt,bark,season,summitOnly:true});
    function district(place,yaw,build){
      const group=new T.Group(),localObstacles=[];
      const [x,z]=place([0,0]);group.position.set(x,0,z);group.rotation.y=-yaw;
      scene.add(group);
      build(group,localObstacles,(a,b)=>ground(...place([a,b])));
      for(const o of localObstacles){
        const [x,z]=place([o.x,o.z]);
        obstacles.push({x,z,r:o.r});
      }
      group.updateMatrixWorld(true);
    }
    const gateTrees=[];
    yield 78;
    const templeTick=KaifuPark.create({T,scene,S,season,night,water,obstacles,occluders,owned,grow,bush,gateTrees});
    yield 79;
    const west=([x,z])=>[x+S.wx,z+S.wz];
    district(west,0,(group,obs,soilY)=>{
      const extraSeats=[];
      WestPark.create({T,scene:group,night,season,owned,obstacles:obs,occluders,mobile,soilY,water,
        grow:(x,z,h,r)=>grow(x+S.wx,z+S.wz,h,r),bush:(x,y,z,...a)=>bush(x+S.wx,y,z+S.wz,...a),
        twig,extraSeats,verges:[]});
      if(!night)for(const a of extraSeats){
        if(a.waterside)for(const p of [a.home,a.refuge]){p[0]+=S.wx;p[2]+=S.wz}
        seats.push(a);
      }
    });
    // Pond jetty, roofed shopfronts at Half Street, memorial and zoo perimeter.
    for(let i=0;i<63;i++)box(-593,15.96,965+i*.30,3.25,.16,.284,0x885d3f);
    for(const d of [-1,1]){
      for(let i=0;i<=9;i++)box(-593+d*1.56,15.52,965+i*2,.13,3,.13,0x603e26);
      box(-593+d*1.56,17,974,.13,.11,18,0x81472b);
    }
    // A continuous boulder train down the eastern slope. Use a separate
    // stream so changing the talus never re-rolls a forest or a bird seat.
    let lavaSeed=3062;
    const randRock=()=>((lavaSeed=(Math.imul(lavaSeed,1664525)+1013904223)>>>0)/4294967296);
    const basaltColors=[0x797977,0x656360,0x898783,0x696c65,0x99948a,0x878775];
    for(let j=0;j<174;j++){
      const centre=237+1.96*j,span=6+5*sin(j*.037)**2+4*randRock();
      for(let i=-3;i<=3;i++){
        const x=centre+randRock()*1.85,z=S.lavaZ(x)+(i+randRock()-.5)*span/3;
        const r=(2.1+randRock()*2.3)*(1-.145*abs(i));
        if(S.trail(x,z,true)<r+.55)continue;
        const h=r*(.45+randRock()*.66),y=ground(x,z)-h*.18;
        rocks.push([x,y,z,r,h,r*.83,basaltColors[Math.floor(randRock()*6)],randRock()*PI]);
      }
    }
    // Face the rock field from a timber rail. Leave the junction and the
    // view from the marked standing point free for bikes and photography.
    for(const [x,z,yaw] of [[449,-387,-.61],[465,-391,-.44]]){
      for(let i=-4;i<=4;i++){
        const a=x+i*1.4*cos(yaw),b=z-i*1.4*sin(yaw);
        if(S.trail(a,b,true)<1.55)continue;
        const h=ground(a,b);
        box(a,h+.52,b,.16,1.22,.16,0x614928);
        box(a,h+1,b,1.46,.12,.14,0xae8962,yaw);
        box(a,h+.5,b,1.46,.08,.09,0x765436,yaw);
        obstacles.push({x:a,z:b,r:.13});
      }
    }
    // The lookout sits on a walkable mound across the avenue.
    for(let i=-7;i<=7;i++){
      const [x,z]=S.axis(i*.72,-173);
      box(x,ground(x,z)+.015,z,.696,.18,5.8,0x96734f,S.bearing);
    }
    for(const side of [-1,1])for(let j=0;j<5;j++){
      const [x,z]=S.axis(side*5.1,-170.5-j*1.25);
      box(x,ground(x,z)+.45,z,.13,1.1,.13,0x583e26);
      box(x,ground(x,z)+1,z,.16,.1,1.28,0xb89a65,S.bearing);
    }
    // Local X follows traffic, local Z crosses from each entrance to the bus stop.
    function streetStop([cx,cz],angle,lamps,name,direction){
      const c=cos(angle),s=sin(angle);
      function part(a,d,y,w,h,l,color,r=0){
        const x=cx+c*a+s*d,z=cz-s*a+c*d;
        box(x,ground(x,z)+y,z,w,h,l,color,angle);
        if(r)obstacles.push({x,z,r});
      }
      for(let j=-8;j<=8;j++)part(0,j*.82,.15,5,.02,.42,0xf5f3df);
      for(const side of [-1,1]){
        part(side*4,side*3.6,.15,.32,.02,6.7,0xf5f3df);
        for(const a of lamps){
          const d=side*7.95;
          part(a,d,3.45,.12,6.9,.12,0x424c4d,.12);
          part(a,d-side*.8,6.86,.1,.11,1.7,0x586267);
          part(a,d-side*1.7,6.8,.45,.16,1,night?0xffe6a9:0xc9cfd3);
        }
      }
      if(!name)return;
      for(const a of [-23,-20,-17])part(a,9.9,1.52,.14,3,.14,0x344848,1.53);
      part(-20,9.9,2.92,7.8,.24,2.3,0x325155);
      part(-20,10.1,1.54,6.8,1.42,.1,0x345b54);
      part(-20,9.6,.48,5.6,.14,.52,0xa47a52);
      const sign=document.createElement('canvas');sign.width=768;sign.height=128;
      const ctx=sign.getContext('2d');
      ctx.fillStyle='#184b46';ctx.fillRect(0,0,768,128);
      ctx.fillStyle='#ffefc7';ctx.textAlign='center';ctx.font='bold 78px sans-serif';
      ctx.fillText(direction,384,94,725);
      const stop=mesh(new T.PlaneGeometry(6.6,1.1),new T.MeshBasicMaterial({map:texture(sign)}),name+'站牌');
      const x=cx-20*c+10*s,z=cz+20*s+10*c;
      stop.position.set(x,ground(x,z)+1.52,z);stop.rotation.y=angle+PI;
    }
    streetStop(S.frontage(0),S.bearing,[-108,-84,-60,-36,-12,12,36,60],'开福寺','开福寺    玉兰大道');
    for(const {points,gate} of S.roads){
      if(gate===36)streetStop(points.at(-1),0,[-36,-12,12,36],'野生动物园','← 南门 · 开福寺');
      if(gate===23)streetStop(points.at(-1),0,[-36,-12,12,36]);
    }
    // Cap the T junctions so the side street's sidewalk and paint end
    // at the through lanes rather than extending into moving traffic.
    for(const [x,side] of [[350,-1],[-140,1]]){
      const z=1263,y=ground(x,z);
      box(x,y+.106,z+side*1.9,22.8,.046,18.5,winter?0x797e81:0x545b60);
      for(const offset of [-.19,.19])box(x,y+.14,z+offset,22.8,.015,.13,0xefbf5c);
      box(x+side*3.45,y+.14,z+side*9.4,6.5,.015,.28,0xf6f2e3);
    }
    // Meet the forest floor beyond the detailed terrain, below the skyline.
    box(1950,0,0,700,14,3500,0x798b79);
    const houses=[];
    for(let i=0;i<500;i++){
      const x=i<260?1670+random()*630:random()*3800-1830;
      const z=i<260?random()*3400-1700:(i%2?1:-1)*((i%2?1470:1810)+random()*510);
      const h=20+random()**2*(i<260?92+40*cos(z/182)+34*sin(z/98):125);
      houses.push([x,h/2,z,18+random()*29,h+12,20+random()*27,night?0x263a51:[0xacb2b5,0xb1b6c5,0xc9bda9][i%3]]);
    }
    const windows=document.createElement('canvas');windows.width=64;windows.height=256;
    const pen=windows.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,64,256);
    for(let i=0;i<7;i++)for(let j=0;j<27;j++){pen.fillStyle=night&&random()<.35?'#ffd083':'#758994';pen.fillRect(2+i*9,3+j*9,6,5)}
    instances(houses,new T.BoxGeometry(),lambert({map:texture(windows)}),'合肥天际线');
    Object.assign(A,{nests:[],tree:[],deep:[],water:[],rock:[],low:[],litter:[],8:[],13:[]});
    // Each outing draws fresh residents. Occupancy and species never
    // affect the seeded terrain or the roosts used by nocturnal birds.
    // Only the expanded daylight park uses these groups. Split real forks
    // between birds so a flight never ends on another flock member's seat.
    const feedingSites=new Map(),gateStops=[...entriesByStop.keys()];
    function singer(stop,branches,required=false){
      if(branches.length<2)return;
      if(!night&&branches.length>=6&&[0,6,9,12,14,15,19,25,26,27,30,32,33,35].includes(stop))feedingSites.set(stop,branches);
      const edge=gateStops.includes(stop)||[0,9,14,15,19,30].includes(stop);
      const grey=edge?.68:branches.length>=6?.28:.16;
      if(!required&&Math.random()<(edge?.05:.16))return;
      const id=Math.random()<grey?23:(season===0||season===1?[19,10,21,3]:[19,10,13,3])[floor(Math.random()*4)];
      const n=id===23&&branches.length>=6?min(gateStops.includes(stop)?3:4,floor(branches.length/3),2+floor(Math.random()*3)):1;
      // Each tree contributed a low fork followed by crown tips. Mix the
      // layers, but leave enough landing space for a ground flock below.
      const free=branches.slice();
      const draw=points=>(typeof Wildlife==='undefined'?null:Wildlife.chooseSeat?.(id,points))??points[floor(Math.random()*points.length)];
      for(let i=0;i<n;i++){
        const home=draw(free);
        free.splice(free.indexOf(home),1);
        const away=free.filter(p=>p.tree!==home.tree);
        const refuge=draw(away.length?away:free);
        free.splice(free.indexOf(refuge),1);
        const own=n===1&&!feedingSites.has(stop)?branches:[home,refuge];
        if(own!==branches&&free.length>2*(n-i-1)+(feedingSites.get(stop)===branches?6:0))own.push(free.pop());
        seats.push({id,stop,home,refuge,branches:own,flock:n>1?'magpie':null,phase:Math.random()*6.28,canopy:true,size:1,face:Math.random()<.5?-1:1});
      }
      if(feedingSites.get(stop)===branches)feedingSites.set(stop,free);
    }
    function feedGround(){
      // Sample a food patch once per outing, away from water, decks, walls
      // and steep ground. Returning birds choose a different contact in it.
      for(const [stop,tips] of feedingSites){
        const {x,z,yaw}=stations[stop];
        const flock=stop===0||stop===27||Math.random()<.31;
        if(Math.random()>(flock?.52:.6))continue;
        const id=flock?4:Math.random()<(season===3?.12:.33)?9:22;
        const count=flock?min(tips.length,6+floor(Math.random()*4)):1;
        const nearby=obstacles.filter(o=>abs(o.x-x)<o.r+26&&abs(o.z-z)<o.r+26);
        const clear=(u,v)=>S.walkable(u,v)&&!S.board(u,v)&&!S.basin(u,v,1.01)&&
          (flock||S.trail(u,v,true)>1.65)&&!S.yard(u,v)&&
          nearby.every(o=>(o.x-u)**2+(o.z-v)**2>(o.r+.33)**2);
        let best=[],other=[];
        for(let k=0;k<(flock?14:9);k++){
          const a=yaw+(Math.random()-.5)*4.8;
          const d=8.6+Math.random()*14;
          const cx=x+d*sin(a),cz=z-d*cos(a);
          if(!clear(cx,cz))continue;
          const group=[];
          for(let i=0;i<64&&group.length<count;i++){
            const u=cx+(Math.random()-.5)*5.6-.28,v=cz+(Math.random()-.5)*3.9;
            if(group.some(b=>abs(b.home[0]-u)<1.21&&abs(b.home[2]-v)<.78))continue;
            if(hypot(u-x,v-z)<7.6||!clear(u-.2,v)||!clear(u+.28,v)||!clear(u+.76,v)||
              abs(ground(u+.76,v)-ground(u-.2,v))>.23)continue;
            const spots=[[u,ground(u,v)+.013,v]];
            for(const side of [-1,1]){
              const px=u+side*.16,pz=v+(Math.random()-.5)*.52;
              if(clear(px,pz)&&clear(px+.28,pz)&&clear(px+.56,pz)&&abs(ground(px+.56,pz)-ground(px,pz))<.17)
                spots.push([px,ground(px,pz)+.013,pz]);
            }
            const refuge=tips[group.length];
            group.push({id,stop,flock:flock?'sparrow':'forager',feeding:true,home:spots[0],spots,refuge,
              phase:Math.random()*6.28,size:.91+.14*Math.random(),face:Math.random()<.5?-1:1});
          }
          if(!flock&&group.length){best=group;break}
          if(group.length<3)continue;
          if(!best.length){best=group;continue}
          const dx=best[0].home[0]-group[0].home[0],dz=best[0].home[2]-group[0].home[2];
          if(hypot(dx,dz)>6&&hypot(dx,dz)<17&&group.length>other.length)other=group;
          if(other.length===count)break;
        }
        if(other.length){
          const patch={side:0,next:0};
          best.length=min(best.length,other.length);
          best.forEach((a,i)=>{a.patch=patch;a.fields=[a.spots,other[i].spots]});
        }
        seats.push(...best);
      }
    }
    // Put birds on branch tips at the field stops, never at interpolated
    // positions inside a slope. Only the two inner forest stands host owls.
    for(const [i,stop] of stations.entries()){
      const perches=[],forks=[],{x,z,yaw}=stop;
      // A trail junction can occupy both sides of an owl stop. If the
      // forward arc is full, sample the rest of the same forest clearing.
      const owlStand=i===8||i===13;
      for(let k=0;(k<32&&perches.length<4)||(owlStand&&k<64&&perches.length<3);k++){
        const a=yaw+(k<32?[-.6,.6,-.95,.95][k%4]+.14*random():k*2.39996),d=8+random()*7;
        const u=x+sin(a)*d,v=z-cos(a)*d;
        // Frame the summit and temple from the sides. Neither view should
        // be obscured by a perch generated directly in front of the camera.
        if(i===21||(i===5&&u>x&&abs(v)<(u-x)*.92)||(i===20&&Math.abs(a-yaw)<.88))continue;
        if(Foothills.reserved(u,v)||S.trail(u,v,true)<1.6||!S.walkable(u,v)||S.board(u,v)||S.yard(u,v)||
           hypot(u+62,v+9)<9||obstacles.some(o=>hypot(o.x-u,o.z-v)<o.r+1.35))continue;
        const tree=grow(u,v,8+random()*4,.19);
        const p=twig(tree,-sin(a)*1.55,cos(a)*1.55,random()-.4);
        perches.push(p);A.tree.push(p);
        if(!night)forks.push([tree,a]);
        if(ground(u,v)>83)A.deep.push(p);
        if(owlStand&&perches.length<=3){
          A[i].push(p);
          if(!night)A[i].push(twig(tree,cos(a)*1.55,sin(a)*1.55,1.3));
        }
        bush(u,tree[1],v,2.8);
      }
      // A night stand needs independent trees for simultaneous owl
      // territories, not three competing positions on each trunk.
      if(owlStand&&night){
        const saved=seed;
        for(let j=0;j<180&&A[i].length<9;j++){
          const a=j*2.399963,d=8.7+(j*1.39)%6;
          const u=x+sin(a)*d,v=z-cos(a)*d;
          if(S.trail(u,v,true)<1.8||!S.walkable(u,v)||obstacles.some(o=>hypot(o.x-u,o.z-v)<o.r+2.55))continue;
          const tree=grow(u,v,9+random()*5,.21);
          A[i].push(twig(tree,-sin(a)*1.51,cos(a)*1.51,.6+1.95*random()));
        }
        seed=saved;
      }
      // Use the existing trees inside the gate instead of planting in parking bays.
      if(i===21)for(const tree of gateTrees){
        if(!night)temple.push(Object.assign(twig(tree,-1.45*sin(yaw),1.45*cos(yaw),1.55),{layer:'fork'}));
        const branch=twig(tree,1.5*sin(yaw),-1.5*cos(yaw),.35);
        perches.push(branch);A.tree.push(branch);
      }
      if(perches.length>=2&&(!night||i===8||i===13||i===26)){
        if(night)seats.push({id:i===26?29:i===8?28:27,stop:i,home:perches[0],refuge:perches[1],size:1,face:1});
        else{
          for(const [j,[tree,a]] of forks.entries()){
            const turn=j%2?1:-1;
            const high=highBranch(tree,a+turn*2.3,j%2===0);
            const low=twig(tree,turn*1.63*cos(a),turn*1.63*sin(a),-1.55);
            const side=highBranch(tree,a-turn*1.94,j%2!==0);
            perches.push(high);
            if(!S.nestFork(A.nests,i,tree,low,season))perches.push(low);
            A.tree.push(side);
            if(tree[1]>83)A.deep.push(side);
            leafLitter(tree[0]+2.6*sin(a),tree[2]-2.6*cos(a));
          }
          singer(i,perches);
        }
      }
      if(i===22||i===0||i===6)for(let k=0;k<4;k++){
        const a=x+(k%2?1:-1)*1.8,b=z+5+k;
        A.low.push([a,ground(a,b)+.04,b]);
      }
    }
    for(let i=0;i<rocks.length;i+=17){
      const [x,y,z,w,h]=rocks[i];
      // Seat the feet on the top edge of the instanced icosahedron.
      // At x=z=0 the unrotated cross-section reaches y=0.85065.
      A.rock.push([x,y+h*.851,z]);
    }
    for(const [i,x,z,y] of [[2,1118,12,13],[3,1110,-545,13],[7,-593,995,15],[34,-1710,-510,15],[35,-1304,608,15],[27,-1632,-49,12.12]]){
      for(const k of [-1,1]){
        if(!night)seats.push({stop:i,id:k===1?57:60,pond:[x,z+k*3,3,2,k*.13,0],
          home:[x+3,y,z+k*3],refuge:[x+5,y,z+k*6],size:1,face:k});
      }
    }
    for(let j=0;j<9;j++){
      const x=1109.5+random()*2,z=-8+j*4;
      box(x,13,z,.18,2.4,.18,0x715541);A.water.push([x,14.2,z]);
    }
    // Density is independent of phone GPU. The coarse crowns represent
    // whole stands in the distance, replaced by leaf cards along the trail.
    for(let z=S.north;z<S.limit-11;z+=13)for(let x=S.westEdge;x<S.bank(z)-11;x+=13){
      if(x===S.westEdge&&(z-S.north)%(13*10)===0)yield 80;
      const u=x+11*random(),v=z+11*random();
      const overlook=u> -47&&u<360&&abs(v)<20+(u+47)*.59;
      if((overlook&&u<35)||u>228&&u<590&&abs(v-S.lavaZ(u))<15||S.trail(u,v,true)<2||S.basin(u,v,1.03)||hypot(u+48,v)<29||
        S.court(u,v)&&KaifuPark.clear(...S.campus(u,v))||WestPark.near(u-S.wx,v-S.wz)&&WestPark.clear(u-S.wx,v-S.wz)||
        entries.some(st=>abs(u-st.x)<24&&abs(v-st.z)<32)||Foothills.reserved(u,v))continue;
      if(u>535&&u<740&&v>1060&&v<1230){
        const [along,q]=S.campus(u,v);
        if(q< -52&&abs(along)<10+(.45*(175+q)))continue;
      }
      const h=ground(u,v);
      if(random()<(h>42?.06:.32))continue;
      // Trim the west service yard, leaving the surrounding canopy intact.
      const b=S.tower.station;
      const yard=abs(u-b.x)<b.halfX+10&&abs(v-b.z)<b.halfZ+9;
      const tree=grow(u,v,overlook?min(17,2+.063*(u-30))*(.67+random()*.33):h>42?13+random()*8:9+random()*8,.19+random()*.21,yard,true);
      const edge=S.trail(u,v,true);
      if(!yard&&edge<5)bush(u,h,v,3.9);
      else if(!yard&&!overlook&&edge>6&&h>45&&sin(u*.28+v*.5)>(winter?.55:-.28))
        bush(u,h,v,2.8+1.7*sin(v*.9));
      // Use real trail trees between stations, without changing the seed
      // that positions the vegetation or adding a per-frame search.
      if(tree&&!night&&edge<22&&edge>3.5&&sin(u*.43+v*.79)>.22){
        const a=u*.13+v*.27;
        const p=cos(a)>.1?highBranch(tree,a,sin(a)>.06):twig(tree,1.64*sin(a),1.64*cos(a),1.36*cos(3*a));
        A.tree.push(p);
        if(cos(3*a)<-.35)leafLitter(u+2.3,v);
        if(h>83)A.deep.push(p);
      }
    }
    // Low shrubs frame the near lip without hiding water behind the crowns.
    for(let k=0;k<64;k++){
      const x=-25+(k%6)*4+3*cos(k*2.4),z=(k%2?1:-1)*(6+k%19);
      if(S.trail(x,z,true)>2)bush(x,ground(x,z),z,1.2+.55*cos(k*.92));
    }
    yield 81;
    const districtTick=Foothills.build({T,scene,texture,grow,bush,twig,singer,water,obstacles,occluders,seats,night,winter,season});
    if(!night){
      feedGround();
      for(const [i,contacts] of entriesByStop){
        const st=stations[i],near=obstacles.filter(o=>hypot(o.x-st.x,o.z-st.z)<o.r+24);
        const clear=(x,z)=>S.walkable(x,z)&&near.every(o=>hypot(o.x-x,o.z-z)>o.r+.27);
        const top=(x,z)=>ground(x,z)+(i===24?.073:i===36?.05:i===21?.077:i===29?.02:.008);
        seats.push(...S.entranceFlock(i,st,contacts,top,clear));
      }
    }
    // Restore the three layers missing under the tall, widely spaced crowns.
    // Sample once along the public paths. Keep the summit view, the stream of
    // basalt, feeding clearings and the sight lines at every entrance open.
    let forestSeed=753191;
    const pick=()=>((forestSeed=(Math.imul(forestSeed,1664525)+1013904223)>>>0)/4294967296);
    const hues=[[0x93bc55,0xcddd72,0x81af65],[0x7aaf56,0xa7c45b,0x6b9457],
      [0xc79255,0xe9b14c,0x98a14e],[0x8a9b92,0xcdd5cd,0xbcc5b9]][season];
    const banks=new Map();
    function bank(x,z){
      const id=floor(x/176)*64+floor(z/176);
      if(!banks.has(id))banks.set(id,{rail:[],stone:[],fern:[]});
      return banks.get(id);
    }
    function openView(x,z){
      return onApron(x,z)||entries.some(e=>hypot(x-e.x,z-e.z)<24)||
        hypot(x+48,z)<32||x> -36&&x<360&&abs(z)<20+(x+47)*.59||
        x>228&&x<590&&abs(z-S.lavaZ(x))<14||S.yard(x,z)||Foothills.reserved(x,z)||
        S.basin(x,z,1.12)||S.board(x,z);
    }
    // Cluster young trees, bushes and scree in pockets. The path runs through
    // the trees rather than along two regularly planted hedges.
    function pocket(x,z,depth){
      const margin=S.trail(x,z,true);
      if(margin<.65||openView(x,z))return;
      const y=ground(x,z);
      const near=stations.some(s=>abs(s.x-x)<14&&abs(s.z-z)<14);
      if(near&&margin>1.4)return;
      const bloom=season===0&&pick()<.055;
      const tone=bloom?0xf5b3ba:hues[floor(3*pick())];
      const patch=cell(x,z);
      if(depth>4&&margin>3.2&&!near&&pick()<.26){
        const h=5.1+5.6*pick(),r=.068+.085*pick();
        patch.near.push([x,y+h*.31-.23,z,r,h*.62+.62,r,0x9e8263]);
        obstacles.push({x,z,r:r+.02});
        for(let k=0;k<2;k++)patch.leaves.push([x,y+h*.68,z,h*.98,h*.73,1,tone,k*1.56+sin(x)]);
        shade.fillStyle='rgba(16,36,16,.48)';shade.beginPath();
        shade.arc((x+1920-1)*.4,(z+1920+1)*.4,h*.16,0,2*PI);shade.fill();
      }
      const r=min(margin*.91,near?.52:depth<3?1.26:3.4,(.46+pick()*1.48)*(depth>4?1.95:1));
      const angle=pick()*PI;
      if(winter&&pick()>.48)return;
      for(let k=0;k<2;k++)patch.leaves.push([x,y+r*.29,z,r*1.82,r*1.24,1,tone,angle+k*1.58]);
      if(depth>4&&pick()<.41)patch.leaves.push([x+.27*r,y+.84*r,z,r*1.66,r*1.22,1,tone,angle+.93]);
      if(depth<5&&pick()<.31&&margin>1.08){
        const size=min(.99,r)*(.48+pick()*.68);
        bank(x,z).stone.push([x,y,z,size,size*(.56+pick()*.54),size*.83,winter?0xd3d8d5:0x908b75,angle,.28-pick()*.56]);
        if(size>.48)obstacles.push({x,z,r:size*.71});
      }
    }
    // Broken basalt shelves on the uphill side of the tread. Group outcrops
    // by spur, reusing the local stone batches and existing shade map.
    function outcrop(x,z,dx,dz,width,length){
      const normal=Math.atan2(-dz,dx);
      for(let d=5;d<length-3;d+=2.3){
        const a=x+dx*d,b=z+dz*d;
        if(openView(a,b)||sin(a*.14+b*.062)+.53*cos(.124*b-.06*a)<-.18)continue;
        const side=ground(a-dz*4,b+dx*4)>ground(a+dz*4,b-dx*4)?1:-1;
        const shift=side*(width*.5+1.05+.45*cos(b*.47+a*.19));
        const u=a-dz*shift,v=b+dx*shift;
        if(S.trail(u,v,true)<.64||stations.some(st=>hypot(u-st.x,v-st.z)<5.5))continue;
        const y=ground(u,v),size=.88+.32*cos(u*1.73+v*.92);
        const slope=Math.atan((ground(u+dx,v+dz)-ground(u-dx,v-dz))*.5);
        const list=bank(u,v).stone;
        const stone=winter?0xc4c8cf:0x9e988a;
        list.push([u,y+.07,v,1.67*size,1.02*size,.68,stone,normal+.055*sin(v),slope]);
        list.push([u+.48*dx-side*.57*dz,y+.52*size,v+.48*dz+side*.57*dx,
          1.43,.63*size,.86,winter?0xf5f9ff:0x8d926a,normal-.14*cos(u),slope]);
        obstacles.push({x:u,z:v,r:.54});
        if(!winter)bush(u-side*dz*.77,y+.78*size,v+side*dx*.77,.63+.48*size);
        shade.fillStyle='rgba(22,34,13,.38)';
        shade.beginPath();shade.arc((u+1920)*.4,(v+1920)*.4,.98,0,2*PI);shade.fill();
      }
    }
    // Low timber barriers are restricted to the downhill side of exposed
    // runs. Leave frequent gaps, especially at crossings and landings.
    function handrail(x,z,dx,dz,len,width){
      const shoulder=width*.5+.29,posts=[];
      const side=ground(x-dz*4,z+dx*4)<ground(x+dz*4,z-dx*4)?1:-1;
      let previous;
      for(let i=0;i<=len;i+=1.85){
        const u=x+dx*i-dz*shoulder*side,v=z+dz*i+dx*shoulder*side;
        if(S.trail(u,v,true)<.19||openView(u,v)||stations.some(s=>hypot(u-s.x,v-s.z)<5)){
          previous=null;continue;
        }
        const h=ground(u,v),list=bank(u,v).rail;
        list.push([u,h+.39,v,.15,1.22,.15,0x6a4932,0],[u,h+1.02,v,.18,.058,.18,0xac8660]);
        obstacles.push({x:u,z:v,r:.105});
        if(!night)posts.push(Object.assign([u,h+1.049,v],{layer:'rail'}));
        if(previous!=null){
          const dh=h-previous;
          for(const [alt,size,color] of [[.89,.115,0x915f3b],[.38,.083,0x62412e]])
            list.push([u-dx*.925,h+alt-dh*.5,v-dz*.925,hypot(1.85,dh),size,size,color,Math.atan2(-dz,dx),Math.atan2(dh,1.85)]);
          for(let j=1;j<4;j++)obstacles.push({x:u-j*dx*.4625,z:v-j*dz*.4625,r:.07});
        }
        previous=h;
      }
      if(posts.length>=6&&Math.random()<.15){
        const choices=posts.filter((_,i)=>i%2===0);
        const home=choices[Math.floor(Math.random()*choices.length)];
        seats.push({id:Math.random()<.58?4:19,stop:0,canopy:true,west:true,home,
          refuge:choices.find(p=>p!==home),branches:choices,size:1,face:1,phase:Math.random()*6.28});
      }
    }
    for(const {points,width,kind,name} of S.roads){
      const stairs=kind==='steps',bend=kind==='summit';
      if(!(stairs||bend||name==='火山瀑林径'||['north','ring','approach'].includes(kind)))continue;
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[a,b]=points[i],length=hypot(a-x,b-z),dx=(a-x)/length,dz=(b-z)/length;
        if(length<9)continue;
        if(i%6===0)yield 81;
        if(stairs)outcrop(x,z,dx,dz,width,length);
        for(let d=1;d<length;d+=1.15+pick()*1.45){
          const t=x+dx*d,k=z+dz*d;
          const density=.66+.21*cos(t*.108+k*.19)+.19*sin(t*.27-k*.039);
          for(const side of [-1,1]){
            const pos=r=>[t-side*dz*(r+width*.5),k+side*dx*(r+width*.5)];
            for(const depth of [1+pick()*2.2,3.6+pick()*6,10+pick()*17]){
              if(pick()<density)pocket(...pos(depth),depth);
            }
            if(!winter&&pick()<density){
              const [u,v]=pos(.42+pick()*.66);
              if(S.trail(u,v,true)<.38||openView(u,v))continue;
              const scale=.25+.45*pick(),angle=pick()*PI;
              for(let j=0;j<2;j++)bank(u,v).fern.push([u,ground(u,v)+scale*.36,v,scale*1.72,scale,1,
                season===2?0xb5934f:0xb2d966,angle+1.57*j]);
            }
          }
        }
        if(stairs||bend||kind==='north'){
          const grade=abs(ground(a,b)-ground(x,z))/length;
          if(stairs&&length>14&&grade>.11&&sin(x*.36+z*.49)>-.31)
            handrail(x+dx*3,z+dz*3,dx,dz,length-6,width);
          else if(!stairs&&grade>.095&&length>27)
            for(let d=6+pick()*8;d+10<length;d+=54+pick()*38)
              handrail(x+dx*d,z+dz*d,dx,dz,min(20+pick()*21,length-d-6),width);
        }
      }
    }
    canopy.needsUpdate=true;
    const cylinder=new T.CylinderGeometry(.65,1,1,6),plane=new T.PlaneGeometry(1,1),ico=new T.IcosahedronGeometry(1,0);
    yield 82;
    const bankTiles=[];
    const cliff=lambert({map:basalt}),rails=lambert({map:bark}),beam=new T.BoxGeometry();
    const fernSheet=document.createElement('canvas');fernSheet.width=192;fernSheet.height=128;
    const ctx=fernSheet.getContext('2d'),fronds=images['leaves-small'];
    for(let i=0;i<11;i++){
      const h=64+44*pick(),angle=i*.25-1.25;
      ctx.save();ctx.translate(96,124);ctx.rotate(angle);
      ctx.drawImage(fronds,i%4*fronds.width/4,0,fronds.width/4,fronds.height,-h*.13,-h,h*.26,h);ctx.restore();
    }
    const bracken=lambert({map:texture(fernSheet),side:T.DoubleSide,alphaTest:.38,emissive:0x182107});
    for(const {rail,stone,fern} of banks.values()){
      for(const part of [instances(rail,beam,rails,'登山木栏',true),
          instances(stone,ico,cliff,'坡岸碎岩',true),instances(fern,plane,bracken,'林下蕨丛')]){
        if(part){part.computeBoundingBox();bankTiles.push(part)}
      }
    }
    banks.clear();
    // Sign heights use the playable summit datum. Keep signs clear of
    // intersecting roads, railings, the view up the steps and bike parking.
    for(const st of stations){
      if(!st.ascent)continue;
      const c=cos(st.yaw),s=sin(st.yaw);
      marker:for(const d of [7,9,11,14,17,21]){
        for(const r of [-2.38,2.38]){
          const x=st.x+s*d+c*r,z=st.z-c*d+s*r;
          if(S.trail(x,z,true)<.88||obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+.83))continue;
          const y=ground(x,z),rise=Math.round(S.peak-y);
          const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
          const g=canvas.getContext('2d');
          g.fillStyle='#243f32';g.fillRect(0,0,512,256);
          g.fillStyle='#fff1c8';g.textAlign='center';g.font='bold 72px sans-serif';
          g.fillText(st.ascent+' ↑',256,104,470);
          g.fillRect(26,133,460,3);g.font='56px sans-serif';
          g.fillText('距山顶高差 '+rise+' 米',256,212,465);
          box(x,y+.53,z,.14,1.78,.14,0x563e2b,-st.yaw);
          box(x,y+1.65,z,1.5,.78,.12,0x906e47,-st.yaw);
          const face=mesh(new T.PlaneGeometry(1.4,.7),new T.MeshBasicMaterial({map:texture(canvas)}),'登山路标');
          face.position.set(x-s*.067,y+1.65,z+c*.067);face.rotation.y=-st.yaw;
          obstacles.push({x,z,r:.15});
          if(!night&&Math.random()<.33){
            const at=r=>[x+c*r,y+2.04,z+s*r];
            const branches=[at(-.52),at(0),at(.52)];
            seats.push({id:4,stop:stations.indexOf(st),home:branches[Math.random()<.5?0:2],
              refuge:branches[1],canopy:true,branches,size:1,face:1});
          }
          break marker;
        }
      }
    }
    if(night)S.trimRoosts(clusters,[...A[8],...A[13]]);
    const regions=new Map();
    for(const a of clusters.values()){
      const id=floor(a.x/512)*32+floor(a.z/512);
      if(!regions.has(id))regions.set(id,[]);
      regions.get(id).push(...a.far);
      a.trunks=instances(a.near,cylinder,wood,'乔木',true);
      if(a.wood){
        const {p,uv,ix}=a.wood;
        a.limbs=mesh(geometry(p,uv,ix),wood,'栖枝',true);
        a.wood=null;
      }
      a.cards=instances(a.leaves,plane,leaves,'林冠');

      a.near=a.leaves=a.far=null;
    }
    for(const list of regions.values())instances(list,plane,crown,'远林');
    const lava=instances(rocks,ico,lambert({map:basalt,emissive:0x232327}),'火山瀑',true);
    instances(boxes,new T.BoxGeometry(),lambert({}),'山麓建筑',true);
    const fish=[];
    const addSchool=(cx,cz,line)=>{
      for(let i=0;i<25;i++)fish.push({cx,cz,line,r:1+random()*3,flat:.66,a:i*2.16,
        w:.09+random()*.14,size:.17+.19*random(),bob:i,color:i%3?0x5b7462:0xc88454});
    };
    addSchool(1115,4,13);addSchool(1116,16,13);addSchool(-593,990,15);addSchool(-1632,-49,12.12);
    const school=Fishing.school(scene,fish,13);
    // The same leaves provide cover points for moorhens in night mode.
    const pads=[];
    if(!winter){
      const shape=new T.CircleGeometry(1,12,.28,5.79).rotateX(-PI/2);
      const leaves=new T.InstancedMesh(shape,lambert({color:0xffffff,side:T.DoubleSide}),96);
      const dummy=new T.Object3D();
      for(let i=0;i<96;i++){
        const a=i*2.39996,r=.62*Math.sqrt(i%24);
        const x=-593+(floor(i/24)-1.5)*4.4+cos(a)*r,z=989+sin(a)*r+1.5*cos(i*.2);
        if(S.basin(x,z)!==S.lake||S.pierAt(x,z))continue;
        const s=.23+.12*cos(i*13),rot=a;
        dummy.position.set(x,15.014,z);dummy.rotation.set(.05*sin(a),rot,.04);dummy.scale.setScalar(s);dummy.updateMatrix();
        leaves.setMatrixAt(pads.length,dummy.matrix);
        leaves.setColorAt(pads.length,new T.Color(i%3===0?0x69984e:i%3===1?0x407346:0x558747));
        pads.push({x,z,s,rot});
      }
      leaves.count=pads.length;scene.add(leaves);
    }
    const lakeLife={fishMesh:school.mesh,fish,pads,cover:{line:15,wet:(x,z)=>S.basin(x,z)===S.lake&&!S.pierAt(x,z)},feeding:{posts:A.water,shoals:[[1109,13,9],[1109,13,1],[1109,13,22]],
      wet:(x,z)=>S.basin(x,z)===S.lakes[1],line:13}};
    if(!night){
      seats.push({id:0,stop:2,waterside:true,home:A.water[4],refuge:A.water[8],size:1,face:1});
      const tower=S.tower;
      if(Math.random()<.76){
        const rim=tower.deckOut+.12,end=tower.start+tower.turn;
        const start=floor(Math.random()*23);
        const branches=Array.from({length:5},(_,j)=>{
          const a=end+tower.landing+(start+j)*(2*PI-2*tower.landing)/27;
          return Object.assign([tower.x+rim*cos(a),tower.top+1.064,tower.z+rim*sin(a)],{layer:'tower'});
        });
        const i=floor(Math.random()*5);
        seats.push({id:Math.random()<.7?23:4,stop:11,towerSeat:true,branches,
          home:branches[i],refuge:branches[(i+2)%5],size:1,face:1});
      }
    }
    const localBirds=[...new Set(seats.map(a=>a.id))];
    // Publish the new perch sets together. An older scene can finish disposing later.
    Object.assign(anchors,A);
    return {obstacles,occluders,lakeLife,nests:A.nests,compact:false,localBirds,roost:S.dayFlock(seats,ground),setSplats:()=>0,
      tick(t,camera,reduce,group){
        this.tend?.(t,camera,group,reduce);
        uniforms.time.value=reduce?0:t;school.update(uniforms.time.value);
        const {x,z,y}=camera.position,range=mobile?174:218;
        districtTick(x,z,uniforms.time.value);
        templeTick(x,z);
        const altitude=y-ground(x,z);
        lava.visible=abs(x-407)<590&&abs(z+365)<560||altitude>45;
        const scenic=max(0,min(1,max(1-hypot(x-stations[20].x,z-stations[20].z)/86,(y-85)/90,(altitude-2)/17,S.court(x,z)&&KaifuPark.clear(...S.campus(x,z),28)?1:0)));
        const far=430+scenic*3570;
        if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix()}
        scene.fog.density=(night?.008:.0056)*(1-scenic)+(night?.0013:.00052)*scenic;
        nearRange.value=altitude<96?range:0;
        // Fine geometry is occluded by the forest from the path. Tower
        // views and elevated cameras still see all the way to the horizon.
        const reach=altitude>8||y>255?Infinity:300;
        for(const {piece,box} of roadTiles)piece.visible=box.distanceToPoint(camera.position)<reach;
        for(const m of bankTiles)m.visible=altitude<42&&m.boundingBox.distanceToPoint(camera.position)<(m.material===bracken?50:106);
        for(const a of patches)a.part.visible=(x-a.x)**2+(z-a.z)**2<325**2;
        for(const a of clusters.values()){
          const d=(x-a.x)**2+(z-a.z)**2,close=d<range*range&&altitude<96;
          if(a.cards)a.cards.visible=close;
          if(a.trunks)a.trunks.visible=close;
          if(a.limbs)a.limbs.visible=close;

        }
      },
      dispose(){ridge.dispose();owned.forEach(t=>t.dispose());if(anchors.tree===A.tree)for(const k of Object.keys(A))delete anchors[k]}};
  }
  return {assemble};
})();
