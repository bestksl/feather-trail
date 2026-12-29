// The field map, minimap, collisions and renderer all read the same metre grid.
const Dashu5Scene=(()=>{
  const T=THREE,{cos,sin,PI,floor,abs,hypot,min,max}=Math;
  function* assemble({scene,images,night,season,texture,owned,sun,uniforms,panorama,mobile,bark,basalt,soil,litter,moss}){
    const S=Shushan,{ground,stations,anchors}=S,A={};
    // 5.0 keeps the terrain, canopy and wildlife systems. The old four-site
    // built set has its own 4.0 coordinates, so it is not created here.
    let seed=932071;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const winter=season===3,obstacles=[],occluders=[],seats=[];
    const lambert=o=>new T.MeshLambertMaterial(o);
    scene.fog.density=night?.0019:.00096;
    sun.castShadow=false;
    const fixtures=[];
    function mesh(g,m,name,solid=false,parent=scene){
      const part=new T.Mesh(g,m);part.name=name;parent.add(part);
      fixtures.push(part);
      if(solid){
        if(parent===scene)part.userData.fixedOccluder=true;
        occluders.push(part);
      }
      return part;
    }
    // Bake a detached group of untextured, opaque props with private
    // geometries. Keep separate bounds for each animal, not a single
    // zoo-sized mesh visible from every path and from the temple.
    function bakePaint(source,name,parent=scene){
      const p=[],n=[],rgb=[],ix=[];
      source.updateMatrixWorld(true);
      source.traverse(o=>{
        if(!o.isMesh)return;
        const geo=o.geometry.applyMatrix4(o.matrixWorld);
        const {position,normal}=geo.attributes,base=p.length/3;
        p.push(...position.array);n.push(...normal.array);
        const {r,g,b}=o.material.color;
        for(let i=0;i<position.count;i++)rgb.push(r,g,b);
        for(let i=0;i<(geo.index?.count??position.count);i++)ix.push(base+(geo.index?geo.index.getX(i):i));
        geo.dispose();
      });
      const pool=new T.BufferGeometry();
      for(const [key,data] of [['position',p],['normal',n],['color',rgb]])
        pool.setAttribute(key,new T.Float32BufferAttribute(data,3));
      pool.setIndex(ix);
      return mesh(pool,lambert({vertexColors:true}),name,false,parent);
    }
    // Split ground on grid lines. Spend the small cells only along shores
    // with pedestrian walkways and around the nested temple courtyards.
    const terrain=lambert({map:litter});
    const duff=groundLitter(season,texture);
    // One static shadow mask covers the park, including the western lakes.
    const sheet=document.createElement('canvas');sheet.width=sheet.height=1536;
    const shade=sheet.getContext('2d');shade.fillStyle='#ffffff';shade.fillRect(0,0,1536,1536);
    const canopy=texture(sheet);
    canopy.wrapS=canopy.wrapT=T.ClampToEdgeWrapping;
    const seasonKey=(night?'night':'day')+season;
    // Low woodland haze. Compute scattering at the vertices of terrain and
    // forest batches, so wildlife and the optical path never get a tint.
    function woodlandAir(shader){
      const data='varying vec4 airLight;\n';
      shader.uniforms.airAxis={value:scene.userData.skyAxis};
      shader.vertexShader='uniform vec3 airAxis;\n'+data+shader.vertexShader.replace('#include <fog_vertex>',`#include <fog_vertex>
        vec3 viewRay=mvPosition.xyz*mat3(viewMatrix);
        float range2=dot(viewRay,viewRay);
        vec3 toSurface=viewRay*inversesqrt(max(.01,range2));
        float facing=max(0.,dot(toSurface,airAxis));
        float amber=facing*facing;
        float belt=1.-smoothstep(.04,.62,abs(toSurface.y));
        ${night?`
        // Moonlit air between the trees is brightest near the forest
        // floor. At summit height, leave the foreground ridges in shadow.
        float dist=sqrt(range2);
        float reach=smoothstep(8.,71.,dist);
        float low=1.-smoothstep(-1.,8.,viewRay.y);
        float veil=reach*(.046+.18*low+.054*amber)*belt;
        vec3 air=mix(vec3(.026,.063,.093),vec3(.059,.159,.153),amber);
        airLight=vec4(air,veil*(1.-.61*smoothstep(90.,225.,cameraPosition.y)));
        `:`
        float dist=sqrt(range2);
        float reach=smoothstep(6.,86.,dist);
        // Separate successive ridges even when looking down from the tower.
        // Keep the local foreground clear and let scene fog handle the horizon.
        float ridge=smoothstep(105.,630.,dist);
        vec3 air=mix(${winter?'vec3(.425,.535,.61),vec3(1.,.787,.465)':'vec3(.234,.41,.539),vec3(.914,.773,.486)'},amber*amber);
        airLight=vec4(air,reach*(.021+.093*belt+.082*amber*amber)+ridge*${winter?'.155':'.075'});
        `}
      `);
      shader.fragmentShader=data+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,airLight.rgb,airLight.w);
        #include <opaque_fragment>`);
    }
    // The canopy atlas covers four kilometres. A separate, snapped 128 m
    // square resolves bare feet of trunks and their narrow cast shadows.
    // Reuse the same 64 KiB at every stop. Walking across the update
    // boundary shifts by whole texels, beyond the outer fade.
    const footData=new Uint8Array(256*256),footMap=new T.DataTexture(footData,256,256,T.RedFormat);
    footMap.minFilter=footMap.magFilter=T.LinearFilter;
    owned.push(footMap);
    const footCenter=new T.Vector2(Infinity,Infinity);
    function treeShadows(x,z){
      if(abs(x-footCenter.x)<12&&abs(z-footCenter.y)<12)return;
      const u=Math.round(x/16)*16,v=Math.round(z/16)*16;
      footCenter.set(u,v);
      footData.fill(0);
      for(let i=floor((u-77)/128);i<=floor((u+77)/128);i++)
        for(let j=floor((v-77)/128);j<=floor((v+77)/128);j++){
          const trunks=clusters.get(i*256+j)?.trunks;
          if(!trunks)continue;
          const a=trunks.instanceMatrix.array;
          for(let k=0;k<a.length;k+=16){
            const px=(a[k+12]-u)*2+127.5,pz=(a[k+14]-v)*2+127.5;
            if(px< -5||px>272||pz< -24||pz>261)continue;
            const width=.78+a[k]*2.22,length=min(21,a[k+5]*1.76);
            const lo=max(0,floor(px-.41*length-5)),hi=min(255,px+5);
            const top=max(0,floor(pz-5)),bottom=min(255,pz+length+4);
            const scale=1/(width*width),spread=1/(3.59+width*width);
            for(let b=top;b<=bottom;b++)for(let col=lo;col<=hi;col++){
              const dx=col-px,dz=b-pz,d2=dx*dx+dz*dz;
              const cross=.915*dx+.404*dz,along=.915*dz-.404*dx;
              const root=max(0,1-d2*spread*.36);
              const cast=along>0&&along<length?max(0,1-cross*cross*scale)*(1-along/length):0;
              const l=b*256+col;
              footData[l]=max(footData[l],max(227*root*root,180*cast));
            }
          }
        }
      footMap.needsUpdate=true;
    }
    function dapple(material,type){
      const floorMap=type==='forest'||type==='garden';
      material.customProgramCacheKey=()=> 'dashu5-'+type+'-'+seasonKey;
      material.onBeforeCompile=shader=>{
        woodlandAir(shader);
        Object.assign(shader.uniforms,{canopy:{value:canopy},duff:{value:duff},mossMap:{value:moss},
          trunkMatte:{value:footMap},shadowOrigin:{value:footCenter},
          sunPatches:uniforms.cloudField,gladeClock:uniforms.time,
          litterMap:{value:litter},rockMap:{value:basalt}});
        const data='varying vec2 terrainXZ; varying float incline; varying vec2 breeze; varying float groundDetail;\n';
        shader.vertexShader='uniform float gladeClock;\n'+gladeWindGLSL+shader.vertexShader;
        shader.vertexShader=data+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          terrainXZ=position.xz;incline=1.-abs(normal.y);
          breeze=gladeWind(position.xz,gladeClock);`).replace('#include <project_vertex>',`#include <project_vertex>
          // A telephoto view resolves finer snow and shadows than a panorama
          // at the same distance. Include height for steep aerial views.
          groundDetail=1.-smoothstep(13.,65.,length(mvPosition.xyz)/projectionMatrix[1][1]);`);
        shader.fragmentShader=data+(night?moonPatchGLSL:gladeSunGLSL)+'uniform vec2 shadowOrigin; uniform sampler2D canopy,duff,mossMap,rockMap,litterMap,sunPatches,trunkMatte;\n'+shader.fragmentShader;
        // Replace the map and shading chunks together. Installing a second
        // onBeforeCompile used to erase the entire moss / litter mix.
        const forest=`
          vec3 humus=texture2D(map,terrainXZ*.315).rgb;
          vec3 mossy=texture2D(mossMap,terrainXZ*mat2(.143,.073,-.073,.143)).rgb;
          vec3 strata=texture2D(rockMap,terrainXZ*.27).rgb;
          // Open lakeside glades stay grassy. Leaf litter and moss dominate
          // progressively under the denser crowns, rather than one brown mat.
          float park=1.-smoothstep(-1150.,-830.,terrainXZ.x+45.*mosaic);
          float clearing=1.-smoothstep(.04,.72,mask);
          float wet=smoothstep(.065,.32,mossy.g*.54+mosaic*.16+mask*.052);
          float grassland=clearing*(.26+.55*park);
          float faceWeight=smoothstep(.025,.162,incline+.034*(mosaic-.48));
          float exposed=faceWeight*smoothstep(.18,.66,mosaic+.47*strata.r);
          vec3 loam=humus*vec3(.76,.80,.72);
          vec3 turf=mossy*vec3(.42,.63,.36)+vec3(.015,.019,.006);
          vec3 turfBase=mix(vec3(.066,.088,.026),vec3(.126,.16,.049),mosaic);
          turf=mix(turf,turf*.54+turfBase,grassland);
          vec3 carpet=mix(loam,turf,max(wet,grassland)*${season===2?'.43':'.91'});
          // Keep the photographic grain but let sunlit clearings read as
          // meadows. Older growth, scree and shaded duff keep their own hues.
          ${night||winter?'':season===2?`
          carpet=mix(carpet,vec3(.28,.165,.052)+mossy*vec3(.49,.55,.37),.34*clearing);
          `:`
          vec3 grass=mix(vec3(.112,.224,.072),vec3(.244,.416,.11),mosaic);
          grass+=mossy*vec3(.13,.22,.18);
          carpet=mix(carpet*vec3(.63,1.3,1.15),grass,.36+.48*clearing);
          `}
          ${night||winter?'':`
          // The same two channels carry the larger islands of sunshine
          // and the fine flicker of blades where the last tufts thin out.
          float fleck=smoothstep(.54,.69,leafGap.y+.14*breeze.y+.18*(mosaic-.5));
          carpet*=1.+clearing*(.19*fleck+.085*breeze.y);
          `}
          vec3 scree=strata*vec3(.71,.76,.72)+vec3(.026);
          carpet=mix(carpet,scree,exposed*${night||winter?'1.':'(.61+.39*faceWeight)'});
          ${winter?`
          // Continuous snow on gentle ground. Rocks emerge on steep faces,
          // independent of the cast shadows moving over the snow.
          vec3 powder=vec3(.705,.732,.748)*(.95+.12*humus.r+.085*(mosaic-.5));
          carpet=mix(powder,carpet,smoothstep(.055,.22,incline+.029*(strata.r-.3)));`:''}
          diffuseColor.rgb*=carpet;`;
        const path=`
          vec3 earth=texture2D(map,terrainXZ*.36).rgb;
          float wear=abs(vMapUv.x-.5);
          // Let the same moss and soil as the clearing creep into the
          // margins, without disturbing the continuous walkable ribbon.
          float rough=.174*(mosaic-.5)+.14*(leafGap.y-.5)+.12*(earth.g-.23);
          float margin=smoothstep(.232,.451,wear+rough*(1.-smoothstep(.36,.47,wear)));
          vec3 gravel=earth*vec3(.69,.75,.77)+vec3(.026,.028,.026);
          vec3 leafBed=texture2D(litterMap,terrainXZ*.315).rgb;
          vec3 turf=texture2D(mossMap,terrainXZ*mat2(.143,.073,-.073,.143)).rgb;
          vec3 verge=mix(leafBed*vec3(.76,.80,.72),turf*vec3(.42,.63,.36)+vec3(.015,.019,.006),.8);
          ${night||winter?'':season===2?`
          verge=mix(verge,vec3(.28,.165,.052)+turf*vec3(.49,.55,.37),.34*(1.-mask));
          `:`
          vec3 grass=mix(vec3(.112,.224,.072),vec3(.244,.416,.11),mosaic)+turf*vec3(.13,.22,.18);
          verge=mix(verge*vec3(.63,1.3,1.15),grass,.36+.48*(1.-smoothstep(.04,.72,mask)));
          `}
          if(wear>.451+rough*.39)discard;
          diffuseColor.rgb=mix(gravel*(1.10-.42*wear),verge,margin);
          ${winter?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.54,.56)*(.68+.48*mosaic+earth.r),.46+.48*margin);':''}`;
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          float distant=1.-groundDetail;
          float mask=1.-texture2D(canopy,(terrainXZ*vec2(1.,-1.)+vec2(2480.,2000.))/4000.,distant*${winter?'1.05':'.7'}).r;
          // A slight sway opens gaps in the shadows. Ground, steps and
          // paths share the same phase, even where their edges overlap.
          vec2 patchUV=terrainXZ*mat2(.068,.087,-.132,.049);
          patchUV+=vec2(.009,-.006)*breeze.y;
          // Sample independently of the canopy lookup on mobile GPUs.
          vec2 leafGap=texture2D(sunPatches,patchUV,2.4*distant).rg;
          float mosaic=mix(smoothstep(.22,.76,leafGap.x),.5,distant*.82);
          ${floorMap?forest:type==='path'?path:'#include <map_fragment>'}`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec2 leafUV=terrainXZ*mat2(.198,.117,-.117,.198);
          vec4 flecks=texture2D(duff,leafUV);
          ${night||season!==0?'':`
          vec2 toOrchard=terrainXZ-vec2(${stations[27].x.toFixed(2)},${stations[27].z.toFixed(2)});
          float blossom=1.-smoothstep(330.,630.,dot(toOrchard,toOrchard));
          flecks.rgb=mix(flecks.rgb,vec3(.89,.421,.535),blossom*.89);
          flecks.a*=1.+blossom*(.93*mosaic-.53);
          `}
          float rim=${floorMap?'1.':type==='steps'?'smoothstep(.06,.72,abs(vMapUv.x-.69))':'smoothstep(.18,.44,abs(vMapUv.x-.5))'};
          float scatter=(.12+rim*.88)*(.24+.79*mask+.68*mosaic)*${winter?'.18':season===2?'1.62':'.89'};
          diffuseColor.rgb=mix(diffuseColor.rgb,flecks.rgb,clamp(flecks.a*scatter*(1.-smoothstep(.15,.56,incline)),0.,.92));
          float sunbreak=smoothstep(.12,.63,mosaic+.24*(flecks.a-.5));
          ${night?`
          // Moonlight is broken by the real canopy, with a softer pool in
          // each clearing. Let path and litter retain their own colours.
          float gap=moonPatch(leafGap,breeze);
          float moon=(.09+.91*gap)*(1.-.69*mask);
          vec3 pool=mix(vec3(.31,.435,.555),vec3(1.47,2.06,1.94),moon);
          float value=dot(diffuseColor.rgb,vec3(.23,.61,.16));
          diffuseColor.rgb=mix(diffuseColor.rgb,value*vec3(.88,1.,1.06),.32)*pool;
          diffuseColor.rgb+=vec3(.012,.026,.039)*(.56+.61*moon);
          // Raking light runs across the tops of the moving grass.
          float crest=smoothstep(.50,.92,breeze.y+.28*(leafGap.y-.5));
          diffuseColor.rgb+=vec3(.084,.12,.077)*moon*crest;
          // Exposed gravel picks up the moon. Blend through the mossy
          // margins rather than drawing a bright stripe along the trail.
          ${type==='path'?`
          diffuseColor.rgb+=vec3(.24,.191,.127)*(.58+.42*gap)*(1.-.86*margin);
          `:floorMap?'':'diffuseColor.rgb+=vec3(.059,.057,.051)*(.55+.45*gap);'}
          `:winter?`
          float gap=smoothstep(.35,.79,leafGap.x+.17*(leafGap.y-.5));
          float shade=smoothstep(.01,.87,mask+.075*groundDetail*(.5-sunbreak))*(1.-.62*gap*groundDetail);
          vec3 warm=mix(vec3(1.,.994,.985),vec3(1.21,1.065,.877),breeze.x);
          diffuseColor.rgb*=mix(warm,vec3(.535,.637,.765),shade);
          `:`
          float shade=mix(smoothstep(.055,.71,mask),1.-gladeSun(1.-mask,leafGap,breeze),groundDetail);
          vec3 warm=mix(vec3(.91,.962,.998),vec3(1.39,1.19,.92),breeze.x);
          diffuseColor.rgb*=mix(warm,vec3(.195,.36,.61),shade*(1.-.28*distant))*(.89+.22*mosaic);
          `}
          vec2 groundOffset=terrainXZ-cameraPosition.xz;
          float nearWood=1.-smoothstep(1225.,2500.,dot(groundOffset,groundOffset));
          float contact=texture2D(trunkMatte,.5+(terrainXZ-shadowOrigin)/128.).r;
          diffuseColor.rgb*=1.-vec3(.99,.921,.793)*contact*nearWood*groundDetail;`);
      };
    }
    const detail=lambert({map:soil,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
    dapple(terrain,'forest');dapple(detail,'path');
    const grass=lambert({map:litter,color:0x9ea579,vertexColors:true});
    dapple(grass,'garden');
    function stonePath(court,plaza=false){
      const mat=lambert({map:soil,color:winter?0xe3e7eb:0xaaa69d,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
      dapple(mat,'paving');
      const shadePath=mat.onBeforeCompile;
      mat.customProgramCacheKey=()=> 'dashuPaved-'+(court?'court-':plaza?'plaza-':'')+seasonKey;
      mat.extensions={derivatives:true};
      mat.onBeforeCompile=shader=>{
        shadePath(shader);
        // North forecourt UVs follow the gate, not the world axes. The
        // walk, edging and paving joints all lie on one continuous surface.
        const bands=court?`
          vec2 local=vec2((vMapUv.x-.5)*${(2*court.halfW).toFixed(2)},vMapUv.y*${(court.d1-court.d0).toFixed(2)});
          float side=abs(local.x);
          float edge=min(${court.halfW.toFixed(2)}-side,${(court.d1-court.d0).toFixed(2)}-local.y);
          float centre=1.-smoothstep(2.94,3.,side);
          float trim=1.-smoothstep(.06,.10,abs(side-3.07));
          float border=1.-smoothstep(.24,.27,edge);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.73,.82,.89),centre);
          diffuseColor.rgb*=1.-.42*max(trim,border);
          vec2 q=local*mix(vec2(1.25,2.5),vec2(1.,1.65),centre);
        `:'vec2 q=terrainXZ*vec2(.9,1.8);';
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          diffuseColor.rgb=mix(diffuse, diffuseColor.rgb,.22);
          ${bands}
          #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
          float filterWidth=max(fwidth(q.x),fwidth(q.y));
          #else
          float filterWidth=clamp(length(vViewPosition)*.003,0.,1.);
          #endif
          q.x+=.5*mod(floor(q.y),2.);
          vec2 seam=.5-abs(fract(q)-.5);
          float joint=1.-smoothstep(.005,.017+filterWidth,min(seam.x,seam.y));
          diffuseColor.rgb*=1.+(.14*(fract(dot(floor(q),vec2(.5,.373)))-.5)-.34*joint)*(1.-smoothstep(.06,.8,filterWidth));
          ${court||plaza?'':'if(abs(abs(vMapUv.x-.5)-.433)<.015)diffuseColor.rgb*=.45;'}
        `);
      };
      return mat;
    }
    const north=S.gateSites.find(s=>s.i===22),nc=cos(north.yaw),ns=sin(north.yaw);
    const entryPath=stonePath(),northPath=stonePath(north);
    function geometry(p,uv,ix){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(ix);g.computeVertexNormals();return g;
    }
    const entries=stations.slice(22,25);
    // 5.0 draws the entrance paths right up to each gate; the old 4.0
    // apron paving is gone, so do not punch a hole in those road ribbons.
    const onApron=()=>false;
    const patches=[],cells=new Map(),walkPaths=[],hardscape=[];
    // The coarse cell diagonal runs NW to SE. Steps replace a subset of
    // cells with one-metre cuts. Sample those exact vertices on both LODs.
    function terrainAt(x,z){
      const deck=S.deckHeight(x,z);
      if(deck!=null)return deck;
      const i=floor(x/160),j=floor(z/160),cell=cells.get(i*64+j);
      if(!cell)return S.ground(x,z);
      const {p,n,sub}=cell,span=160/n;
      let u=(x-i*160)/span,v=(z-j*160)/span;
      const a=min(n-1,floor(u)),b=min(n-1,floor(v));
      let start=a+b*(n+1),w=n+1;
      u-=a;v-=b;
      const first=sub?.[a+b*n];
      if(first){
        u*=span;v*=span;w=span+1;
        const col=min(span-1,floor(u)),row=min(span-1,floor(v));
        start=first+row*w+col;u-=col;v-=row;
      }
      const k=3*start+1;
      const y=(1-max(u,v))*p[k]+min(u,v)*p[k+3*(w+1)]+abs(u-v)*p[k+(u>v?3:3*w)];
      // The temple cuts the soil below its raised paving and stone steps.
      return S.yard(x,z)?max(y,S.ground(x,z)):y;
    }
    // The short flight at the south gate is built in the entrance frame,
    // not tagged as steps in the route data. Refine just its approach with
    // the same one-metre samples as the longer mountain flights.
    const south=S.gateSites.find(s=>s.i===23),sc=cos(south.yaw),ss=sin(south.yaw);
    function southSteps(x,z){
      const a=x-south.x,b=z-south.z;
      if(abs(a)>36||abs(b)>36)return Infinity;
      const d=b*sc-a*ss;
      return hypot(a*sc+b*ss,max(0,d+3,-17.5-d));
    }
    const stairGap=(x,z)=>min(S.trail(x,z,false,true),southSteps(x,z));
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
      const coarse=(1-max(s,t))*f+min(s,t)*g+abs(s-t)*p[k+(s>t?3:3*(n+1))];
      const southGap=southSteps(x,z);
      return h+max(0,coarse-h)*min(1,max(0,(southGap-6)/3));
    }
    // A single continuous bed lies below the detailed cells. Only nearby
    // cells submit fine shoreline triangles. The overlap hides seams.
    {
      const p=[],uv=[],ix=[];
      // Retain the 24 m pitch on the summit. Coarser plains free up
      // triangles for trail detail. A low skirt meets the city at its feet.
      const axis=(from,to)=>{
        const a=[-3500,from-130];
        for(let i=from;i<to;i+=abs(i)<540?24:48)a.push(i);
        return a.concat(to,to+130,3100);
      };
      const xs=axis(-2520,1512),zs=axis(-1452,1344),w=xs.length;
      for(let i=0;i<zs.length;i++)for(let j=0;j<w;j++){
        const x=xs[j],z=zs[i],k=i*w+j;
        const rim=i<2||j<2||i>=zs.length-2||j>=w-2;
        // The coarse backfill used to protrude through the zoo's cut banks.
        const zoo=x> -820&&x< -370&&z> -44&&z<450;
        p.push(x,rim?5:ground(x,z)-(zoo?9:5.2),z);uv.push(x/7,z/7);
        if(i*j)ix.push(k-w-1,k-1,k,k-w-1,k,k-w);
      }
      mesh(geometry(p,uv,ix),terrain,'远山');
    }
    // Mark only coarse cells along the surveyed waterline. Long spokes on
    // shallow coves can otherwise skip several cells between radial samples.
    const shoreCells=new Set();
    for(const lake of S.lakes){
      const ring=lake.outline;
      for(let i=0;i<ring.length;i++){
        const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
        const steps=max(1,Math.ceil(hypot(u-x,v-z)/2));
        for(let k=0;k<steps;k++){
          const a=x+(u-x)*k/steps,b=z+(v-z)*k/steps;
          for(let m=floor((a-1.25)/8);m<=floor((a+1.25)/8);m++)
            for(let n=floor((b-1.25)/8);n<=floor((b+1.25)/8);n++)shoreCells.add(m*1024+n);
        }
      }
    }
    const shoreline=(x,z)=>shoreCells.has(floor(x/8)*1024+floor(z/8));
    // On an internal grid line both adjacent cells must sample the same
    // bank height. Only join the coarse triangle at the outermost edge.
    function bankWeight(x,z){
      if(x%8===0&&(!shoreline(x-1,z)||!shoreline(x,z)))return 0;
      if(z%8===0&&(!shoreline(x,z-1)||!shoreline(x,z)))return 0;
      return 1;
    }
    for(let x=-2560;x<1440;x+=160)for(let z=-1760;z<1440;z+=160){
      if(z===-1760)yield 74;
      const street=(x===0||x===160)&&z<=-1280;
      const zoo=abs(x+80-stations[36].x)<157&&abs(z+80-stations[36].z+60)<150;
      const close=street||zoo||S.court(x+80,z+80)&&KaifuPark.clear(...S.campus(x+80,z+80),100)||x===-960&&z===-480||
        x===-160&&z>=-160&&z<=0||x===480&&z===-480||x===640&&z===1120||x===-320&&z===160||
        x>=-1760&&x<=-1600&&z>=-160&&z<=0;
      const fine=close||x===-1600&&z===-320||S.basin(x+80,z+80,2)||x===0&&z===-1120;
      const n=close?80:fine?40:20;
      const templePatch=S.court(x+80,z+80)&&KaifuPark.clear(...S.campus(x+80,z+80),120);
      const gardenPatch=!winter&&(street||zoo||templePatch);
      const p=[],uv=[],ix=[],tint=[];
      for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
        const a=x+j*160/n,b=z+i*160/n,k=i*(n+1)+j;
        let bed=S.yard(a,b)?KaifuPark.bed(...S.campus(a,b)):0;
        if(templePatch){
          const [u,q]=S.campus(a,b);
          if(abs(u)<36.5&&q>=-21&&q<6)bed=.14;
        }
        p.push(a,S.naturalGround(a,b)-.005-bed,b);uv.push(a/7,b/7);
        if(gardenPatch){
          const garden=templePatch?KaifuPark.clear(...S.campus(a,b),15)?0:25:min(max(abs(a-stations[36].x+3)-63,abs(b-stations[36].z+60)-56),max(abs(a-145)-40,abs(b+1391)-121));
          const m=max(0,min(1,1-garden/21))*(.82+.12*cos(a*.47+b*.28)+.06*sin(b*.74));
          tint.push(1+.31*m,1+(season===2?.88:1.55)*m,1+.62*m);
        }
      }
      // The 8 m base grid misses a 2.5 m cut. Subdivide only intercepted
      // cells; taper to their original triangles outside the shoulder.
      const span=160/n;
      let sub;
      for(let i=1;i<=n;i++)for(let j=1;j<=n;j++){
        const a=x+j*span,b=z+i*span,k=i*(n+1)+j;
        const shore=shoreline(a-span*.5,b-span*.5);
        const steps=!gardenPatch&&stairGap(a-span*.5,b-span*.5)<=span*.72+9;
        if(!steps&&(!shore||gardenPatch)){
          ix.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
          continue;
        }
        const first=p.length/3;
        (sub??=new Uint32Array(n*n))[(i-1)*n+j-1]=first;
        for(let l=0;l<=span;l++)for(let m=0;m<=span;m++){
          const u=a-span+m,v=b-span+l,t=first+l*(span+1)+m;
          const raw=((span-max(l,m))*p[(k-n-2)*3+1]+min(l,m)*p[k*3+1]+abs(l-m)*p[(l>m?k-1:k-n-1)*3+1])/span;
          const d=steps?stairGap(u,v):Infinity,bed=ground(u,v)-.005;
          // Keep the render mesh under both ribbons where paths cross.
          const cut=max(0,min(1,(2.45-d)*1.45));
          const apron=steps?max(0,min(1,1-S.carriageGap(u,v)))*max(0,min(1,(9-d)*.5)):0;
          const bank=shore?bankWeight(u,v):0;
          p.push(u,raw+(bed-raw)*min(1,max(bank,(9-d)*.29))-.175*cut-.23*apron,v);
          uv.push(u/7,v/7);
          if(l*m)ix.push(t-span-2,t-1,t,t-span-2,t,t-span-1);
        }
      }
      const patch=geometry(p,uv,ix);
      cells.set((x/160)*64+z/160,{n,p:patch.attributes.position.array,sub});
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
    // Only the actual lake mesh may sample the projected shore. Nearby
    // paths, snow, waterfowl and reeds can share its height, never its tint.
    const shoreLight=water.userData.shoreLight={
      shoreImage:{value:null},shoreClip:{value:new T.Matrix4()},
      shoreHeight:{value:0},shoreBlend:{value:0}
    };
    water.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,shoreLight);
      Object.assign(shader.uniforms,{sky:uniforms.sky,time:uniforms.time,waves:{value:ripples},
        deep:{value:new T.Color(night?0x152530:[0x0c7886,0x086484,0x235e73,0x2f5c82][season])},
        shallow:{value:new T.Color(night?0x2d4b4b:winter?0x77acc4:0x46bc9f)}});
      // mvPosition includes the placement of instanced pools as well as the main lakes.
      const vary='varying vec3 lakeRay;varying vec2 lakeRim;\n';
      shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        lakeRay=mvPosition.xyz*mat3(viewMatrix);
        // A circle's UV remains a unit disk even after its rim is moved
        // onto the survey. The mesh scale is in metres, not a lake radius.
        lakeRim=(uv-.5)*2.12;`);
      shader.fragmentShader=vary+`
        uniform sampler2D sky,waves,shoreImage;
        uniform mat4 shoreClip;
        uniform float shoreHeight,shoreBlend;
        uniform vec3 deep,shallow;
        uniform float time;
        ${panorama}
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        vec3 d=normalize(lakeRay);
        vec2 p=lakeRay.xz+cameraPosition.xz;
        // Crosswind and fine capillary ripples ride a slower, irregular swell.
        vec2 wind=vec2(dot(p,vec2(.96,.28)),dot(p,vec2(-.28,.96)));
        vec3 swell=texture2D(waves,wind*vec2(.012,.005)-time*vec2(.006,.001)).rgb-.5;
        // Long wave fronts across the light. Their heights share the
        // filtered blue channel of each slope sample, even at the horizon.
        vec2 flow=wind+vec2(3.2*swell.x+1.3*swell.z,1.4*swell.y);
        vec3 a=texture2D(waves,flow*vec2(.009,.054)-time*vec2(.001,.009)).rgb-.5;
        vec3 b=texture2D(waves,vec2(.043*p.x-.016*p.y,.017*p.x+.113*p.y)+a.xy*.017-time*vec2(.008,-.018)).rgb-.5;
        vec2 slope=(swell.xy*.078+a.xy*.144+b.xy*.134)*(.92+.48*swell.z);
        vec3 r=reflect(d,normalize(vec3(slope.x,1.,slope.y)));
        float angle=atan(r.x,abs(r.z)<.00001?.00001:-r.z)*.15915494+.5;
        float high=smoothstep(5.,40.,cameraPosition.y);
        vec3 reflection=panorama(vec2(angle,clamp(.36+.27*high+.74*abs(r.y),.03,.994)));
        ${night?'reflection=vec3(.036,.098,.138)*dot(reflection,vec3(.26,.62,.12));':
          'reflection=mix(reflection,vec3(.072,.54,.84),.55);'}
        float shallows=smoothstep(.77,1.03,length(lakeRim)+swell.z*.044+a.x*.018);
        float pool=smoothstep(-.21,.28,swell.z+.26*a.z);
        vec3 body=mix(deep,shallow,shallows+.11*pool*(1.-shallows))*(.91+.15*pool+.15*a.y+.08*b.x);
        float fresnel=1.-clamp(abs(r.y)*.62+abs(d.y)*.38,0.,1.);
        fresnel*=fresnel;
        float gloss=.055+.66*fresnel*fresnel;
        gloss*=1.-.29*shallows;
        vec3 lake=mix(body,reflection,gloss);
        vec3 surfacePoint=lakeRay+cameraPosition;
        if(shoreBlend>0.&&abs(surfacePoint.y-shoreHeight)<.02){
          vec4 clip=shoreClip*vec4(surfacePoint,1.);
          vec2 coord=.5+.5*clip.xy/max(.01,clip.w);
          coord+=(slope+vec2(a.z,b.z)*.034)*vec2(.095,.37);
          vec2 rim=min(coord,1.-coord);
          float k=shoreBlend*smoothstep(0.,.055,min(rim.x,rim.y));
          vec3 bank=texture2D(shoreImage,coord).rgb;
          vec3 blue=mix(body,vec3(.042,.168,.209),.32);
          lake=mix(lake,mix(blue,bank,.31+.46*fresnel),k);
        }
        vec3 sunRay=normalize(vec3(${night?'.44,.31':winter?'.45,.37':'.45,.45'},-1.));
        // A soft shaft in the water and broken, much brighter facets on
        // its crests. Keep both tied to the sky, including when panning.
        float crosswind=dot(r.xz,normalize(vec2(1.,${night?'.44':'.45'})));
        float facing=max(0.,dot(d.xz,sunRay.xz));
        float lane=facing*exp(-11.*abs(crosswind)-3.8*abs(abs(r.y)-sunRay.y));
        float crest=smoothstep(.114,.24,a.z+.38*b.z+.24*swell.z);
        float fleck=smoothstep(.23,.35,b.z+.29*a.z);
        float shine=smoothstep(.992,.9998,dot(r,sunRay));
        float spark=lane*(crest*.77+fleck*.88)+shine*shine*(.23+.77*crest);
        ${night?`
        lake+=vec3(.139,.145,.124)*lane*(.19+.81*pool)+vec3(.004,.012,.013)*crest;
        lake+=vec3(.038,.078,.058)*facing*facing*fleck*crest*(1.-shallows);
        diffuseColor.rgb=lake+vec3(.99,.931,.78)*spark;
        `:`
        lake+=vec3(.4,.27,.083)*lane+vec3(.055,.123,.106)*crest;
        diffuseColor.rgb=lake+vec3(1.06,.81,.415)*spark;
        `}
      `);
    };
    water.customProgramCacheKey=()=>`dashu-water-${night?'night':winter?'winter':'day'}`;
    let shoreSample;
    for(const l of S.lakes){
      // Keep the measured rays, including empty sectors at the mouth of a cove.
      const count=l.radial.length*4,p=[0,0,0],uv=[.5,.5],ix=[];
      for(let j=0;j<count;j++){
        const a=2*PI*j/count,x=cos(a),y=sin(a),r=l.edge(-a);
        let end=r>.01?r:0;
        while(end>0&&end<r+9){
          const u=l.x+x*end,v=l.z-y*end;
          if(terrainAt(u,v)>l.y+.025||(end>=r*1.06&&S.trail(u,v,true)<.35))break;
          end+=.25;
        }
        p.push(x*end,y*end,0);uv.push(.5+x*.5,.5+y*.5);
      }
      // Two dry vertices can still span a deep notch. The terrain is planar
      // between grid lines and their NW-SE diagonals, so only inspect those
      // crossings. Extend toward the bank normal instead of along a long ray.
      function seal(i,j,depth){
        const x=l.x+p[3*i],z=l.z-p[3*i+1],dx=p[3*j]-p[3*i],dz=p[3*i+1]-p[3*j+1];
        let low=0,at;
        function cuts(start,delta){
          for(let k=floor(min(start,start+delta))+1;k<max(start,start+delta);k++){
            const t=(k-start)/delta,h=terrainAt(x+dx*t,z+dz*t)-l.y;
            if(h<low){low=h;at=t}
          }
        }
        cuts(x,dx);cuts(z,dz);cuts(x-z,dx-dz);
        if(low>=0)return;
        const len=hypot(dx,dz);
        for(let d=.45;d<2.6;d+=.15){
          const u=x+dx*at-dz*d/len,v=z+dz*at+dx*d/len;
          if(S.trail(u,v,true)<.35)return;
          if(terrainAt(u,v)<l.y+.04)continue;
          const k=p.length/3;
          p.push(u-l.x,l.z-v,0);
          for(let c=0;c<2;c++)uv.push(uv[2*i+c]*(1-at)+uv[2*j+c]*at);
          ix.push(j,i,k);
          if(depth<3){seal(i,k,depth+1);seal(k,j,depth+1)}
          return;
        }
      }
      for(let i=1;i<=count;i++){
        const j=i%count+1;
        if((!p[i*3]&&!p[i*3+1])||(!p[j*3]&&!p[j*3+1]))continue;
        ix.push(0,i,j);
        seal(i,j,0);
      }
      const part=mesh(geometry(p,uv,ix),water,'水岸');
      shoreSample??=part;
      part.rotation.x=-PI/2;part.position.set(l.x,l.y,l.z);
    }
    const boxes=[],rocks=[],clusters=new Map(),matrix=new T.Object3D(),ink=new T.Color();
    function instances(list,g,m,name,solid=false){
      if(!list.length)return;
      const item=new T.InstancedMesh(g,m,list.length);
      list.forEach(([x,y,z,w,h,d,color,yaw=0,tilt=0],i)=>{
        matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(0,yaw,tilt,'YXZ');matrix.updateMatrix();
        item.setMatrixAt(i,matrix.matrix);item.setColorAt(i,ink.set(color));
      });
      // These batches store world positions in the instances themselves.
      item.matrixAutoUpdate=item.matrixWorldAutoUpdate=false;
      item.name=name;scene.add(item);
      if(solid){item.userData.fixedOccluder=true;occluders.push(item)}
      return item;
    }
    // A few low, curved rushes break up the two most visible bare banks in
    // the west. The fishing lake and feeding perches have their own cover.
    const rushes=[];
    if(!winter){
      const blades=[],shadeKey=[],faces=[];
      for(let i=0;i<11;i++){
        const a=i*2.4,dx=cos(a),dz=sin(a),stalk=i===0||i===5;
        const h=stalk?1.11-.031*i:.53+.28*sin(i*1.87);
        const curve=stalk?.14:.36+.13*sin(i*.93);
        const u=.31*dx,v=.28*dz;
        for(let k=0;k<4;k++){
          const t=stalk?[0,.76,.92,1][k]:k/3;
          const reach=t*t*curve+.07*t;
          const w=stalk?[.016,.012,.042,.002][k]:[.052,.049,.033,.001][k];
          const y=t*h-(stalk?0:.13*t*t*t);
          const first=blades.length/3;
          for(const s of [-1,1]){
            blades.push(u+dx*reach-s*dz*w,y,v+dz*reach+s*dx*w);
            shadeKey.push(stalk&&k>1?1:0,.58+.23*t+.16*s);
          }
          if(k)faces.push(first-2,first-1,first,first,first-1,first+1);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(blades,3));
      g.setAttribute('blade',new T.Float32BufferAttribute(shadeKey,2));g.setIndex(faces);
      const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{seconds:uniforms.time},
        vertexShader:`
          attribute vec2 blade;
          uniform float seconds;
          varying vec3 tint;
          ${gladeWindGLSL}
          void main(){
            vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
            float tip=max(0.,position.y);
            vec2 wind=gladeWind(p.xz,seconds);
            p.xz+=vec2(.23,-.09)*gladeFlow(wind)*tip*tip;
            float bright=blade.y*(.47+.67*tip)*(.84+.16*wind.x);
            tint=mix(vec3(${night?'.021,.031,.019':season===2?'.39,.235,.061':'.146,.28,.046'}),
                     vec3(${night?'.079,.073,.044':'.76,.475,.157'}),blade.x)*bright;
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          }`,
        fragmentShader:`
          varying vec3 tint;
          void main(){
            gl_FragColor=vec4(tint,1.);
            #include <colorspace_fragment>
          }`});
      for(const l of S.lakes){
        if(hypot(l.x+1482,l.z+404)>2&&hypot(l.x+1594,l.z+300)>2)continue;
        const bunches=[];
        for(let i=0;i<96;i++){
          const a=i*PI/48;
          if(sin(6*a+.036*l.z)+.59*cos(13*a)<.46)continue;
          for(let j=0;j<4;j++){
            const q=a+j*.014,r=l.edge(q)-.45-.37*cos(i*37+j*21);
            const x=l.x+r*cos(q),z=l.z+r*sin(q);
            if(S.board(x,z)||S.trail(x,z,true)<1.35)continue;
            const h=.83+.28*sin(i*13+j*17);
            bunches.push([x,l.y-.14,z,h+.24,h,h+.24,0xffffff,i+j*1.83]);
          }
        }
        const part=instances(bunches,g,mat,'西扩 · 水岸灯心草');
        if(part)rushes.push(part);
      }
    }
    function box(x,y,z,w,h,d,color,a=0){boxes.push([x,y,z,w,h,d,color,a])}
    // The survey has a separate way for each direction. Give each way
    // only its own lanes, a centre-side stripe and one outer sidewalk.
    const paint=document.createElement('canvas');paint.width=paint.height=512;
    const inkRoad=paint.getContext('2d');
    function stripe(x,w,color,y=0,h=512){
      inkRoad.fillStyle=color;inkRoad.fillRect(x,y,w,h);
    }
    stripe(0,512,winter?'#797e81':'#56595a');
    stripe(22,4,'#c1a66c');
    for(const x of [155,285])for(let y=0;y<512;y+=256)stripe(x,5,'#dad8cc',y,92);
    stripe(415,5,'#dfded7');
    stripe(426,86,winter?'#ced2d6':'#a49481');
    for(let y=0;y<512;y+=16)stripe(426,86,'#756e64',y,1);
    for(let j=0;j<5;j++)stripe(426+j*17,1,'#897f76');
    stripe(423,9,'#c7c2b9');
    const avenues=S.roads.filter(r=>r.kind==='avenue');
    function medianOffset(road,[x,z],j){
      const pts=road.points,[a,b]=pts[max(0,j-1)],[c,d]=pts[min(j+1,pts.length-1)];
      const dx=c-a,dz=d-b,len=hypot(dx,dz);
      let gap=Infinity;
      for(const other of avenues){
        if(other===road||other.name&&road.name&&other.name!==road.name)continue;
        for(let k=1;k<other.points.length;k++){
          const [u,v]=other.points[k-1],[s,t]=other.points[k],ex=s-u,ez=t-v;
          if(dx*ex+dz*ez>=0)continue;
          const r=max(0,min(1,((x-u)*ex+(z-v)*ez)/(ex*ex+ez*ez)));
          const rx=u+ex*r-x,rz=v+ez*r-z;
          if(dz*rx-dx*rz>len*2)gap=min(gap,hypot(rx,rz));
        }
      }
      return max(3,min(road.width*.39,gap*.5+.34));
    }
    const asphalt=lambert({map:texture(paint),side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
    dapple(asphalt,'avenue');
    const shadeAvenue=asphalt.onBeforeCompile;
    const [crossX,crossZ]=S.axis(0,-39);
    const [[ax,az],[bx,bz]]=S.southCrossing,span=hypot(bx-ax,bz-az);
    asphalt.onBeforeCompile=shader=>{
      shadeAvenue(shader);
      shader.uniforms.grit={value:soil};
      shader.uniforms.gateCrossing={value:new T.Vector4(crossX,crossZ,cos(S.bearing),-sin(S.bearing))};
      shader.uniforms.southCrossing={value:new T.Vector4((ax+bx)/2,(az+bz)/2,(bz-az)/span,(ax-bx)/span)};
      shader.fragmentShader='uniform sampler2D grit;uniform vec4 gateCrossing,southCrossing;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float speckle=texture2D(grit,terrainXZ*.66).g;
        vec4 crossing=terrainXZ.x<0.?southCrossing:gateCrossing;
        vec2 delta=terrainXZ-crossing.xy;
        float along=dot(delta,crossing.zw);
        float across=dot(delta,vec2(-crossing.w,crossing.z));
        if(abs(along)<2.95&&abs(across)<(terrainXZ.x<0.?14.:17.)&&vMapUv.x<.81){
          float bar=1.-smoothstep(.215,.28,abs(fract(across)-.5));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.61,.52),bar);
        }
        diffuseColor.rgb*=.72+.96*speckle;`);
    };
    yield 75;
    // Use the same shadow mask for the road, stone flights and forest floor.
    const stone=lambert({map:soil,vertexColors:true,side:T.DoubleSide});
    dapple(stone,'steps');
    const surfaceShader=stone.onBeforeCompile;
    stone.customProgramCacheKey=()=> 'granite-'+seasonKey;
    stone.onBeforeCompile=shader=>{
      surfaceShader(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        `vec2 grain=vMapUv*1.34;
          float chip=texture2D(map,grain).g;
          float edge=abs(vMapUv.x-.69);
          float faceGrit=texture2D(map,vMapUv*vec2(4.1,6.7)).g;
          diffuseColor.rgb*=.78+.69*faceGrit;
          float joint=abs(fract(vMapUv.x*2.24+.19*floor(vMapUv.y*3.6))-.5);
          float stain=smoothstep(.39,.69,edge+.56*chip);
          diffuseColor.rgb*=mix(vec3(.64,.63,.59),vec3(.46,.51,.31),stain)+chip*1.4;
          diffuseColor.rgb*=.78+.22*smoothstep(0.,.023,joint+fwidth(vMapUv.x));`);
    };
    const drive=lambert({map:soil,color:winter?0xbac1c5:0x787976,side:T.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3});
    dapple(drive,'drive');
    const driveShader=drive.onBeforeCompile;
    drive.customProgramCacheKey=()=> 'summitRoad-'+seasonKey;
    drive.onBeforeCompile=shader=>{
      driveShader(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        `float curb=abs(vMapUv.x-.5);
        float grit=texture2D(map,terrainXZ*.63).g;
        float chip=texture2D(map,terrainXZ*.19).g;
        float polish=1.-smoothstep(.038,.13,abs(curb-.22));
        diffuseColor.rgb*=(.47+grit*1.09+chip*.44)*(.94+.13*polish);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.124,.115,.085),smoothstep(.365,.46,curb+.052*(chip-.22))*.58);
        if(curb>.447)diffuseColor.rgb*=curb>.465?1.46:.49;
        if(curb>.465&&fract(vMapUv.y*4.6)<.024)diffuseColor.rgb*=.63;`);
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
    for(const road of S.roads){
      const {points,width,kind,name,raised}=road;
      if(raised)continue;
      const avenue=kind==='avenue',forecourt=name==='山门前场';
      const median=avenue&&points.map((point,i)=>medianOffset(road,point,i));
      if(points[0][1]===-1528)continue;
      const approach=points[0][0]===145&&points[0][1]===-1248;
      const stairs=kind==='steps';
      // Surface follows road use. Most park drives have no name, including
      // the continuations of the north, west and south gate approaches.
      const pavedLane=kind==='service';
      const surface=avenue?asphalt:approach||kind==='paving'?entryPath:
        stairs||pavedLane||kind==='summit'||kind==='ring'||kind==='approach'?drive:detail;
      const title=avenue?name:approach?'北门林荫道':'山路';
      let dist=0;
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[u,v]=points[i],len=hypot(u-x,v-z),n=Math.ceil(len/(road.templeRamp?.65:pavedLane&&name||kind==='summit'?1.12:1.8));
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
          const slab=stairs&&len>=9&&j*len/n>3&&j*len/n<len-3&&S.carriageGap(a,b)>3;
          const underGate=abs(a-stations[36].x)<6.3&&b>stations[36].z-31.3&&b<stations[36].z+6;
          const throughLot=kind==='service'&&Foothills5.inLot(a-(u-x)/(2*n)-S.zooDx,b-(v-z)/(2*n)-S.zooDz);
          const paved=j&&!underGate&&!throughLot&&!onApron(a,b)&&(road.templeRamp||!S.yard(a,b))&&(forecourt||!S.board(a-(u-x)/(2*n),b-(v-z)/(2*n)));
          const inside=avenue?median[i-1]+(median[i]-median[i-1])*j/n:width*.5;
          for(let k=0;k<=4;k++){
            const r=(inside+(avenue?width*.32:width*.5))*k*.25-inside,xx=a-r*sin(angle),zz=b+r*cos(angle),q=p.length/3;
            // Keep the paved switchback above unpaved spurs at crossings.
            const lift=pavedLane?.062:(avenue||surface===drive)?.083:surface===detail?.054:.043;
            const deck=S.lookouts.some(o=>abs(o.x-xx)<3.9&&abs(o.z-zz)<3.9);
            const surfaceY=deck?ground(xx,zz)+.018:stairs?ground(xx,zz)+(slab?-.11:.046):paving(xx,zz)+lift;
            const underDeck=S.summitDeck(xx,zz,.25)||hypot(xx-stations[5].x,zz-stations[5].z)<5.4;
            const recess=.155*min(1,max(0,(2.15-southSteps(xx,zz))*1.26));
            p.push(xx,underDeck?min(surfaceY,S.peak-.03):surfaceY-recess,zz);
            const open=surface===drive&&(k===0||k===4)&&S.joined(xx,zz,road);
            uv.push(open?(k?.81:.19):k/4,(dist+len*j/n)/width);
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
      roadTiles.push({piece,box:g.boundingBox});walkPaths.push(piece);
    }
    lanes.clear();
    const leaf=texture('bough'),leaves=lambert({map:leaf,alphaTest:.41,side:T.DoubleSide});
    leaf.wrapS=leaf.wrapT=T.ClampToEdgeWrapping;
    const bough=ForestLOD.bough();
    const wood=lambert({map:bark});
    // Keep the original material for decks and buildings. Only forest
    // meshes participate in the per-tree distance test.
    const crown=new T.MeshBasicMaterial({map:leaf,alphaTest:.29,side:T.DoubleSide,color:night?0x424e5b:0xffffff});
    const perchRoots=new Map();
    function foliageShader(shader){
      if(this!==crown)gladeBranches(shader,scene,'crown',night,season);
      woodlandAir(shader);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        // Use the existing mip chain to filter sub-pixel leaves in motion.
        vec4 leafTex=texture2D(map,vMapUv,.36);
        float l=dot(leafTex.rgb,vec3(.26,.63,.11));
        ${winter?`
        // Powder catches the upper, exposed sprays first. Keep the inner
        // foliage visible under the cap, even in the single-card far stand.
        float snow=smoothstep(.052,.247,l+.149*(vMapUv.y-.36));
        vec3 frost=mix(vec3(.42,.535,.68),vec3(.99,.945,.858),snow*vMapUv.y);
        leafTex.rgb=mix(vec3(.052,.095,.136)+.29*leafTex.rgb,frost,snow);
        `:night?`
        float silver=smoothstep(.052,.23,l+.17*(vMapUv.y-.57));
        leafTex.rgb=mix(leafTex.rgb*.93,vec3(.78,1.03,1.16)*l,.63)
          +mix(vec3(.021,.027,.066),vec3(.117,.194,.232),silver);
        `:season===2?`
        // Golden leaves should not inherit summer green from the texture.
        leafTex.rgb=vec3(.026,.032,.046)+vec3(2.84,1.91,.94)*l;
        `:`
        // Broad planes of cool shadow and warm light keep distant crowns
        // legible without relying on extra lights, meshes or shadow maps.
        // The linear ramp rolls off before backlit yellow leaves clip in the lens.
        float sunlit=clamp((l+.117*(vMapUv.y-.5)-.049)*5.32,0.,1.);
        leafTex.rgb=leafTex.rgb*mix(vec3(.72,1.19,1.97),${season===0?'vec3(2.19,1.78,1.06)':'vec3(1.85,1.59,1.19)'},sunlit)
          +mix(vec3(.018,.033,.071),vec3(.092,.076,.023),sunlit);
        `}
        diffuseColor*=leafTex;`);
      if(night&&!winter){
        // Transmitted light on the thin upper fans. Use the same mask
        // for the distant trees and the nearby crossed branches.
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float tone=dot(diffuseColor.rgb,vec3(.25,.63,.12));
          diffuseColor.rgb=mix(diffuseColor.rgb,tone*vec3(.68,.98,1.12),.24);
          diffuseColor.rgb+=tone*silver*vec3(.215,.27,.146);
        `);
      }
    }
    leaves.onBeforeCompile=foliageShader;
    crown.onBeforeCompile=foliageShader;
    const palette=[[0x83ad47,0x668931,0x466b2c],[0x388a62,0x8aba53,0x30695c],[0x9e5b22,0xd49332,0x73632f],[0xd5dfe4,0xf6f3e9,0xadbfc6]][season];
    const spruceSnow=[0x98b7af,0xc9d8d0,0x829f99];
    function cell(x,z){
      const a=floor(x/128),b=floor(z/128),id=a*256+b;
      if(!clusters.has(id))clusters.set(id,{x:a*128+64,z:b*128+64,near:[],leaves:[],far:[]});
      return clusters.get(id);
    }
    // The original planting coordinates also drive close roots. Don't infer
    // ground level from the different trunk offsets of saplings and orchards.
    function addTrunk(batch,transform,y,h,kind){
      batch.near.push(transform);
      (batch.forms??=[]).push(y,h,kind);
    }
    function plaza(x,z){
      const st=stations[25];
      return abs(x-st.x)<13&&(x-st.x)**2+(z-st.z)**2<13**2;
    }
    function bush(x,y,z,r,n=2,bloom=false){
      if(plaza(x,z))return;
      const batch=cell(x,z),tint=bloom?0xffbcb4:winter?0xe4efff:0x91ad62;
      for(let j=0;j<min(3,n);j++)batch.leaves.push([x,y+r*.35,z,r*1.5,r,r,tint,j*1.56+.2]);
    }
    // Keep the 诺亚方舟 walkway above the canopy. A tall tree whose trunk
    // stands beside the deck can still spread its crown across the whole
    // railing; turn those trunks into low scrub so the walk stays clear.
    function bridgeNear(x,z){
      const b=S.zooBridge;
      if(!b||x<-900||x>-690||z<-180||z>300)return false;
      const pts=b.pts;
      for(let i=1;i<pts.length;i++){
        const a=pts[i-1],c=pts[i],dx=c[0]-a[0],dz=c[1]-a[1],l=dx*dx+dz*dz;
        const t=l?max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
        const qx=x-a[0]-dx*t,qz=z-a[1]-dz*t;
        if(qx*qx+qz*qz<15*15)return true;
      }
      return false;
    }
    function grow(x,z,h,r,skip=false,wild=false){
      const oldH=h,y=ground(x,z),batch=cell(x,z),w0=h*(.54+random()*.32);
      const tint=palette[floor(random()*3)],angle=random()*PI;
      if(skip||wild&&plaza(x,z))return;
      let w=w0;
      if(bridgeNear(x,z)){h=min(h,4.5);w*=h/oldH}
      // The terrain seed is shared with the obstacle layout. Vary silhouettes
      // and light by stand without consuming more draws from that seed.
      const stand=sin(x*.025+cos(z*.031))+cos(z*.019+x*.012);
      // Mix isolated broadleaf crowns into stands of conifers, and vary
      // their spread in small groups. The trunks and bird anchors stay put.
      const vigor=wild?sin(x*.081+z*.027+cos(z*.106)*1.7):0;
      const form=stand*.68+angle*.78-.67;
      const pine=wild&&y>48&&form>.88;
      const slim=wild&&!pine&&form<-.53;
      // A sheltered crown grows upright, an exposed one spreads. Vary the
      // two fans independently but keep their common trunk and lower edge.
      // The same shortening reaches the distant stand and its baked shadow.
      const exposure=wild?.5+.5*sin(x*.71+z*1.17):0;
      const fork=wild?sin(z*.53-x*1.31):0;
      const width=w*(pine?.68:slim?.72:1)*(wild?.81+.27*exposure+.175*vigor:1);
      const cut=exposure*(pine?.2:slim?.22:.265)-.119*vigor;
      const hue=!wild?(winter?0xfaffff:season===2?0xffac43:0xbbeab6):
        pine?(winter?spruceSnow[floor(exposure*2.99)]:0x68a7ae):winter?tint:season===2?
        [0xef6b32,0xffb132,0xb2bc6a][floor(angle*.95)]:
        [0x80d3ad,0xe0ed85,0x8bd5da][floor(angle*.95)];
      // Project the crown away from the sun and keep a small shadow at
      // the stem. This stays in the park's existing baked canopy mask.
      shade.fillStyle=winter?'rgba(21,27,32,.36)':'rgba(14,22,15,.48)';shade.beginPath();
      shade.ellipse((x+2480-h*.28)*.384,(z+2000+h*.61)*.384,width*.31,width*.43,.42,0,2*PI);
      shade.fill();
      shade.fillRect((x+2480)*.384-.52,(z+2000)*.384-.52,1.04,1.04);
      addTrunk(batch,[x,y+h*.32-.5,z,r,h*.7+1,r,0xbba388],y,h,pine?2:slim?3:1);
      batch.far.push([x,y+h*((pine?.67:.63)-cut*.5),z,width*1.78,h*((pine?1.36:slim?1.32:1.24)-cut),1,hue]);
      for(let i=0;i<2;i++){
        const a=angle+i*PI/2,short=max(0,i?fork:-fork);
        const lost=cut+short*(pine?.08:.14);
        const spread=width*(1-.19*short);
        batch.leaves.push([x,y+h*((pine?.64:.73)-lost*.5),z,spread*1.6,h*((pine?.7:slim?1.09:.88)-lost),width,hue,a]);
        if(pine)batch.leaves.push([x,y+h*(.96-lost*.7),z,spread*.94,h*(.6-lost*.6),width,hue,a+.56]);
      }
      const o={x,z,r:r*1.12,top:y+h*.7};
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
    function limb(batch,points,radii,root=points[0]){
      const {p,uv,ix,roots,offsets}=batch.wood??={p:[],uv:[],ix:[],roots:[],offsets:[]};
      const sides=6,base=p.length/3;
      for(let i=0;i<points.length;i++){
        const [x,y,z]=points[i],a=points[max(0,i-1)],b=points[min(points.length-1,i+1)];
        const dx=b[0]-a[0],dz=b[2]-a[2],n=hypot(dx,dz)||1;
        for(let j=0;j<sides;j++){
          const q=j*PI/3,r=radii[i],d=sin(q)*r/n;
          // Keep the perch centreline fixed while the branch thins with its trunk.
          const rx=-dz*d,ry=r*cos(q),rz=dx*d;
          p.push(x+rx,y+ry,z+rz);
          offsets.push(Math.round(rx*32767),Math.round(ry*32767),Math.round(rz*32767));
          roots.push(root[0],root[2]);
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
        limb(batch,[from,m,b],[thick,thick*.64,.006],start);
        return b;
      };
      const bud=sprout(fork===1?elbow:knee,side*(.48+.8*rand()),s*(.32+.38*rand()),(.14+.34*rand())*s,.052);
      if(fork!==0)sprout(elbow,-side*(.35+rand()),s*.44,fork===2?-.23:.29,.034);
      if(fork>=2)sprout(bud,side*1.46,s*.18,.21,.015);
      if(fork===3)sprout(knee,-side*1.38,s*.48,.62,.043);
      if(!winter&&rand()<.62)batch.leaves.push([...bud,.84+rand()*.8,.63+rand()*.61,1,palette[floor(rand()*3)],rand()*PI,0,x,z]);
      const tip=point(1,r,0);
      tip.style=style;
      // Limit foot travel to this branch's heel/contact/toe saddle.
      tip.tangent=Math.atan2(dz,dx);
      tip.radius=r;
      tip.layer=a-y<2.5?'low':a-y<5?'fork':a-y<h*.84?'crown':'top';
      tip.tree=treeKey(x,z);
      // Index by the same float32 coordinates later read from the mesh.
      // The wildlife key stays unchanged even next to a rounding boundary.
      const key=treeKey(Math.fround(x),Math.fround(z));
      const root=perchRoots.get(key)||{x,z,bud};
      perchRoots.set(key,root);
      if(key!==tip.tree)perchRoots.set(tip.tree,root);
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
    const entriesByStop=new Map(S.gateSites.map(g=>[g.i,[]]));
    const street=[],temple=[],gateTrees=[];
    let templeTick=()=>{},districtTick=()=>{};
    let ridge,orchard,drift;
    yield 78;
    const finish=uniforms.cloudField?.value??Patina.texture(T,owned);
    templeTick=KaifuPark.create({T,scene,S,finish,season,night,water,obstacles,occluders,owned,grow,bush,gateTrees});
    const kaifuGroup=scene.getObjectByName('开福寺 · 五进院落');
    if(kaifuGroup)kaifuGroup.position.y=S.templeLift;
    // Shade the edges without moving bird trees when adding avenue planting.
    {
      const previous=seed;
      for(const side of [-1,1]){
        for(let i=0;i<10;i++){
          const [x,z]=S.axis(side*(6+i*2.1),-22.8);
          if(S.trail(x,z,true)>1.2)bush(x,ground(x,z),z,1.3+.22*sin(i*2),3);
        }
        for(let i=0;i<13;i++){
          const [x,z]=S.axis(side*(40+i*5.6),-10-4*sin(i*1.7));
          if(S.trail(x,z,true)<2.1||obstacles.some(o=>hypot(o.x-x,o.z-z)<2.8))continue;
          grow(x,z,6.4+2.1*sin(i*.8),.17);
          bush(x,ground(x,z),z,1.65);
        }
      }
      seed=previous;
    }
    yield 79;
    function district(place,yaw,build,lift=0){
      const group=new T.Group(),localObstacles=[];
      const [x,z]=place([0,0]);group.position.set(x,lift,z);group.rotation.y=-yaw;scene.add(group);
      build(group,localObstacles,(a,b)=>ground(...place([a,b]))-lift);
      for(const o of localObstacles){const [x,z]=place([o.x,o.z]);obstacles.push({x,z,r:o.r});}
      group.updateMatrixWorld(true);return group;
    }
    // 5.0 西扩不再叠加 4.0 的 WestPark 布景：那套湖泊、长栈道、广场和
    // 观景台是按 4.0 的游戏化坐标做的，和 5.0 的 29 个真实水体对不上，
    // 会把一个 ~2.5 公顷的旧湖叠在祥云广场北侧的林地上。5.0 的九个西扩
    // 站点已有各自按真实坐标重建的站牌、广场、花境、湖岸与亲水台。
    // Meet the forest floor beyond the detailed terrain, below the skyline.
    box(1950,0,0,700,14,3500,0x798b79);
    // Use the existing set of boxes as neighbourhoods along the valley,
    // with low podiums between the taller clusters. Preserve the shared RNG.
    const houses=[];
    for(let i=0;i<500;i++){
      const x=i<260?1670+random()*630:random()*3800-1830;
      const z=i<260?random()*3400-1700:(i%2?1:-1)*((i%2?1470:1810)+random()*510);
      const belt=i<260?z:x;
      const centre=.48+.31*cos(belt*.009)+.21*sin(belt*.017);
      const h=9+random()**2*(30+135*centre*centre);
      const w=18+random()*23,d=20+random()*21;
      const block=h<39?2.7:1;
      houses.push([x,h/2,z,w*block,h+12,d*block,night?0x21232b:[0x93999b,0x989a9a,0xabaca9][i%3]]);
    }
    const windows=document.createElement('canvas');windows.width=64;windows.height=256;
    const pen=windows.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,64,256);
    for(let i=0;i<7;i++)for(let j=0;j<27;j++){pen.fillStyle=night&&random()<.35?'#ffd083':'#758994';pen.fillRect(2+i*9,3+j*9,6,5)}
    const city=lambert({map:texture(windows)});
    // Fade the bottom storeys into the same air as the valley. Street
    // lights face sideways and never illuminate entire rooftops.
    city.onBeforeCompile=shader=>{
      const data='varying vec4 cityLight;\n';
      shader.vertexShader=data+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        float block=fract(dot(instanceMatrix[3].xz,vec2(.159,.273)));
        cityLight=vec4(block,1.-abs(normal.y),-mvPosition.z,instanceMatrix[1].y*(position.y+.5));`);
      shader.fragmentShader=data+shader.fragmentShader.replace('#include <map_fragment>',`
        vec4 pane=texture2D(map,vMapUv);
        diffuseColor*=pane;
      `).replace('#include <fog_fragment>',`#include <fog_fragment>
        float height=smoothstep(2.,53.,cityLight.w);
        float valley=smoothstep(570.,1370.,cityLight.z);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,(.89-.6*height)*valley);
        ${night?`
        float lamp=max(0.,pane.r-pane.b-.039);
        float lit=(.18+.82*smoothstep(.16,.94,cityLight.x))*cityLight.y;
        float row=.61+.39*cos(13.*vMapUv.y+57.*cityLight.x);
        float extinction=1.-smoothstep(1720.,2950.,cityLight.z);
        gl_FragColor.rgb+=vec3(1.,.621,.211)*lamp*lit*row*extinction*3.01;
        `:''}`);
    };
    instances(houses,new T.BoxGeometry(),city,'合肥天际线');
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
      if(i===22||i===23||i===24)continue; // keep the three gate approaches clear
      const perches=[],forks=[],{x,z,yaw}=stop;
      // A trail junction can occupy both sides of an owl stop. If the
      // forward arc is full, sample the rest of the same forest clearing.
      const owlStand=i===8||i===13;
      for(let k=0;(k<32&&perches.length<4)||(owlStand&&k<64&&perches.length<3);k++){
        const a=yaw+(k<32?[-.6,.6,-.95,.95][k%4]+.14*random():k*2.39996),d=(i===25?14:8)+random()*7;
        const u=x+sin(a)*d,v=z-cos(a)*d;
        // Frame the summit and temple from the sides. Neither view should
        // be obscured by a perch generated directly in front of the camera.
        if(i===21||(i===5&&u>x&&abs(v)<(u-x)*.92)||(i===20&&Math.abs(a-yaw)<.88))continue;
        if(Foothills5.reserved(u-S.zooDx,v-S.zooDz)||S.trail(u,v,true)<1.6||!S.walkable(u,v)||S.board(u,v)||S.yard(u,v)||
           hypot(u-S.tower.x,v-S.tower.z)<9||obstacles.some(o=>hypot(o.x-u,o.z-v)<o.r+1.35))continue;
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
    // The old 4.0 rock field was outside the 5.0 grid. Follow the current
    // 火山瀑 clearing across the slope, leaving trails and bird trees open.
    // Treat this as a broken scree field, not a wall or a water feature.
    {
      const colors=[0xb5a790,0xb9c893,0x787c71,0x918b7d,0xc8c6b8,0x838979];
      const near=obstacles.filter(o=>o.x>140&&o.x<458&&abs(o.z-S.lavaZ(o.x))<38);
      const seats=[];
      let state=30121;
      const draw=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
      for(let along=155;along<439;along+=1.62){
        const fan=sin(PI*(along-155)/284);
        const width=2.8+9.8*fan+1.6*sin(along*.23);
        const offset=2.1*cos(along*.135)+3.6*sin(along*.057);
        for(let col=-width;col<width;col+=1.52){
          const x=along+draw()*1.85,z=S.lavaZ(x)+offset+col+draw()*1.48;
          const core=1-abs(col)/width;
          if(draw()>.56+.43*core||S.trail(x,z,true)<1.68||hypot(x-stations[1].x,z-stations[1].z)<5)continue;
          const r=(.54+draw()*1.01)*(.74+core*.5);
          if(near.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+r*.78)**2))continue;
          const h=r*(.48+draw()*.72)*(.86+.18*sin(x*.48+z*.33)),y=paving(x,z)-h*.19;
          const tint=colors[floor(draw()*colors.length)];
          const rock=[x,y,z,r,h,r*(.64+draw()*.38),tint,draw()*PI];
          rocks.push(rock);
          if(r>1.11&&h>.86)obstacles.push({x,z,r:r*.64});
          // The centre section of the unpitched unit icosahedron has
          // exact height .85065, independent of the rock's yaw.
          if(h>1.18&&core>.52)seats.push(rock);
          shade.fillStyle='rgba(24,25,19,.61)';
          shade.fillRect((x+2480-r)*.384,(z+2000-r)*.384,r*.768,r*.768);
          if(core<.34&&draw()<.23)bush(x,y+.09,z,.86+draw()*.68);
        }
      }
      const topOf=([,y,,,h])=>y+h*.8506508;
      for(const seat of seats){
        const [x,,z]=seat,top=topOf(seat);
        if(A.rock.some(p=>(p[0]-x)**2+(p[2]-z)**2<38))continue;
        if(rocks.some(p=>topOf(p)>top&&(x-p[0])**2+(z-p[2])**2<(p[3]+.25)**2))continue;
        A.rock.push([x,top,z]);
      }
    }
    for(let j=0;j<9;j++){
      const L=S.lake,a=j*2.39996,e=L.edge(a),r=e*(.48+.12*sin(j*2.1));
      const x=L.x+cos(a)*r,z=L.z+sin(a)*r;
      box(x,L.y-.01,z,.18,2.4,.18,0x715541);A.water.push([x,L.y+1.2,z]);
    }
    // Keep the view through the first canopy layers. Use the original
    // random draws for skipped trunks so later areas retain their trees.
    function sightline(x,z){
      if(plaza(x,z))return true;
      if(x< -266||x>99||z< -30||z>95)return false;
      for(const p of S.lookouts){
        const u=x-p.x,v=z-p.z,d=u*p.dx+v*p.dz;
        if(d> -6&&d<135&&abs(u*p.dz-v*p.dx)<6+.28*d)return true;
      }
      return false;
    }
    // Density is independent of phone GPU. The coarse crowns represent
    // whole stands in the distance, replaced by leaf cards along the trail.
    for(let z=S.north;z<S.limit-11;z+=13)for(let x=S.westEdge;x<S.bank(z)-11;x+=13){
      if(x===S.westEdge&&(z-S.north)%(13*10)===0)yield 80;
      const u=x+11*random(),v=z+11*random();
      const overlook=u> -47&&u<360&&abs(v)<20+(u+47)*.59;
      if((overlook&&u<35)||u>228&&u<590&&abs(v-S.lavaZ(u))<15||S.trail(u,v,true)<2||S.basin(u,v,1.03)||hypot(u+48,v)<29||hypot(u-S.tower.x,v-S.tower.z)<13||
        S.court(u,v)&&KaifuPark.clear(...S.campus(u,v))||
        entries.some(st=>abs(u-st.x)<24&&abs(v-st.z)<32)||S.entranceYard?.(u,v)||Foothills5.reserved(u-S.zooDx,v-S.zooDz))continue;
      if(u>535&&u<740&&v>1060&&v<1230){
        const [along,q]=S.campus(u,v);
        if(q< -52&&abs(along)<10+(.45*(175+q)))continue;
      }
      const h=ground(u,v);
      if(random()<(h>42?.06:.32))continue;
      // Trim the west service yard, leaving the surrounding canopy intact.
      const b=S.tower.station;
      const yard=sightline(u,v)||abs(u-b.x)<b.halfX+10&&abs(v-b.z)<b.halfZ+9;
      // Limit trees by the local fall below the summit. A cap based on
      // X alone cut a straight triangular swathe out of the eastern face.
      const clearance=max(3,min(18,S.peak-h-4,5+.28*(u-30)));
      const tree=grow(u,v,overlook?clearance*(.73+random()*.27):h>42?13+random()*8:9+random()*8,.19+random()*.21,yard,true);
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
    // Low, distant thickets in the lookout clearings. The viewing ray
    // stays above the scrub, even on the steeper side of the shoulder.
    for(let x=9;x<140;x+=6.5)for(let z=-50;z<72;z+=6.5){
      const a=x+2.6*sin(x*17+z),b=z+2.8*cos(z*3-x);
      if(!(sightline(a,b)||a<35&&abs(b)<20+(a+47)*.59)||S.trail(a,b,true)<2.4)continue;
      const y=ground(a,b),h=min(7.5,max(1.45,(S.peak-y)*.38))*(.83+.17*cos(a+b));
      bush(a,y,b,h);
      cell(a,b).far.push([a,y+h*.46,b,h*2,h*1.35,1,palette[floor(x+z+60)%3]]);
    }
    // Low shrubs frame the near lip without hiding water behind the crowns.
    for(let k=0;k<64;k++){
      const x=-25+(k%6)*4+3*cos(k*2.4),z=(k%2?1:-1)*(6+k%19);
      if(S.trail(x,z,true)>2)bush(x,ground(x,z),z,1.2+.55*cos(k*.92));
    }
    yield 81;
    if(!night)feedGround();
    {
      const zooGroup=new T.Group();zooGroup.position.set(S.zooDx,S.zooLift,S.zooDz);scene.add(zooGroup);
      // Bake the shade cast by the arch and kiosks into the terrain's
      // existing canopy mask, shared with the paving under the arch.
      shade.save();
      shade.scale(.384,.384);
      shade.translate(2480+stations[36].x,2000+stations[36].z-19);
      for(const [x,z,w,d] of [[-1,1.4,12,4.4],[-8.6,0,5,5],[8.6,0,5,5],[-14,6,7,5],[14,6,7,5]]){
        shade.save();shade.translate(x,z);shade.scale(w,d);
        const shadow=shade.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,'rgba(19,24,16,.84)');shadow.addColorStop(.68,'rgba(19,24,16,.57)');
        shadow.addColorStop(1,'rgba(19,24,16,0)');
        shade.fillStyle=shadow;shade.fillRect(-1,-1,2,2);shade.restore();
      }
      shade.restore();
      const localObstacles=[];
      districtTick=Foothills5.build({
        T,scene:zooGroup,texture,finish,canopy,duff,
        grow:(x,z,...args)=>grow(x+S.zooDx,z+S.zooDz,...args),
        bush:(x,y,z,...args)=>bush(x+S.zooDx,y+S.zooLift,z+S.zooDz,...args),
        twig,singer,water,obstacles:localObstacles,occluders,seats,night,winter,season,
        worldS:{lift:i=>stations[i].H-37-S.zooLift,world:(x,y,z)=>[x+S.zooDx,y+S.zooLift,z+S.zooDz],
          ground:(x,z)=>S.ground(x+S.zooDx,z+S.zooDz)-S.zooLift,trail:(x,z,m)=>S.trail(x+S.zooDx,z+S.zooDz,m)}
      });
      for(const o of localObstacles){
        const ox=o.x+S.zooDx,oz=o.z+S.zooDz;
        if(S.trail(ox,oz,true)<o.r+.08)continue;
        obstacles.push({x:ox,z:oz,r:o.r});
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
      if(sightline(x,z))return true;
      if(x>174&&x<212&&z> -1093&&z< -1043&&S.trail(x,z,true)<2.2)return true;
      return onApron(x,z)||entries.some(e=>hypot(x-e.x,z-e.z)<24)||S.entranceYard?.(x,z)||
        hypot(x+48,z)<32||x> -36&&x<360&&abs(z)<20+(x+47)*.59||
        x>228&&x<590&&abs(z-S.lavaZ(x))<14||S.yard(x,z)||Foothills5.reserved(x-S.zooDx,z-S.zooDz)||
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
      // Seasonal colour and leaf loss must not advance the layout stream.
      // Keep the summer draws for every trunk, rock and trail shoulder.
      const tint=pick(),bloom=season===0&&tint<.055;
      const tone=bloom?0xf5b3ba:hues[floor(3*tint)];
      const patch=cell(x,z);
      if(depth>4&&margin>3.2&&!near&&pick()<.26){
        const h=5.1+5.6*pick(),r=.068+.085*pick();
        addTrunk(patch,[x,y+h*.31-.23,z,r,h*.62+.62,r,0x9e8263],y,h,0);
        obstacles.push({x,z,r:r+.02});
        for(let k=0;k<2;k++)patch.leaves.push([x,y+h*.68,z,h*.98,h*.73,1,tone,k*1.56+sin(x)]);
        shade.fillStyle='rgba(16,36,16,.48)';shade.beginPath();
        shade.arc((x+2480-1)*.384,(z+2000+1)*.384,h*.16,0,2*PI);shade.fill();
      }
      const r=min(margin*.91,near?.52:depth<3?1.26:3.4,(.46+pick()*1.48)*(depth>4?1.95:1));
      const angle=pick()*PI;
      const leafy=!winter||(forestSeed&255)<123;
      if(leafy)for(let k=0;k<2;k++)patch.leaves.push([x,y+r*.29,z,r*1.82,r*1.24,1,tone,angle+k*1.58]);
      if(depth>4&&pick()<.41&&leafy)patch.leaves.push([x+.27*r,y+.84*r,z,r*1.66,r*1.22,1,tone,angle+.93,0,x,z]);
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
        shade.beginPath();shade.arc((u+2480)*.384,(v+2000)*.384,.98,0,2*PI);shade.fill();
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
    for(const {points,width,kind,name,raised} of S.roads){
      if(raised)continue;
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
            if(pick()<density){
              const [u,v]=pos(.42+pick()*.66);
              if(S.trail(u,v,true)<.38||openView(u,v))continue;
              const scale=.25+.45*pick(),angle=pick()*PI;
              if(winter)continue;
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
    // Break up the long service roads with small groups rather than two
    // continuous hedges. Only use the existing local bank and crown batches.
    // Keep the planting seed independent of bird trees, animals and weather.
    {
      let state=817521;
      const draw=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      const sprig=(x,z,h,angle,color)=>{
        const y=ground(x,z),list=bank(x,z).fern;
        for(const a of [angle,angle+1.63])list.push([x,y+h*.38,z,1.68*h,h,1,color,a]);
      };
      for(const {points,width,kind,name,raised} of S.roads){
        if(raised||kind==='avenue'||kind==='paving'||kind==='ring'||kind==='approach')continue;
        const major=kind==='service'&&!!name;
        let d=draw()*5;
        for(let j=1;j<points.length;j++){
          const [x,z]=points[j-1],[u,v]=points[j],l=hypot(u-x,v-z);
          for(;d<l;d+=(major?3.7:8.8)*(1+draw())){
            const dx=(u-x)/l,dz=(v-z)/l,side=draw()<.5?-1:1;
            const shift=side*(width*.5+.66+draw()*1.8);
            const a=x+dx*d-dz*shift,b=z+dz*d+dx*shift;
            if(a<S.westEdge||a>S.bank(b)||b<S.north||b>S.limit||S.trail(a,b,true)<.58||
              sightline(a,b)||hypot(a+48,b)<31||S.entranceYard(a,b)||S.basin(a,b,1.01)||S.yard(a,b)||
              S.board(a,b)||Foothills5.reserved(a-S.zooDx,b-S.zooDz))continue;
            const h=ground(a,b),size=.42+draw()*.91;
            const tall=major&&draw()<.67;
            if(tall){
              const xx=a-2*side*dz,zz=b+2*side*dx;
              if(S.trail(xx,zz,true)>1.65&&!S.basin(xx,zz,1.03))bush(xx,ground(xx,zz),zz,1.63*size);
            }
            if(draw()<.43)bank(a,b).stone.push([a,h-.06,b,size*.69,size*.46,size*.58,
              winter?0xdadadb:0x9a9888,d,.2*sin(a)]);
            shade.fillStyle='rgba(14,26,12,.44)';
            shade.fillRect((a+2479)*.384,(b+1999)*.384,.91,.94);
            for(let i=-1;i<=1;i++){
              const offset=i*(.58+.66*draw()),colorIndex=floor(draw()*3);
              const r=size*(.34+.34*draw());
              if(!winter)sprig(a+dx*offset,b+dz*offset,r,b+i,hues[colorIndex]);
            }
          }
          d-=l;
        }
      }
      // Small talus and hardy tufts along the volcanic flow's margins.
      for(const [x,y,z,r,h] of rocks){
        if(draw()>.23&&abs(x-223)>14)continue;
        const a=x+sin(z*3)*r,b=z+cos(x)*r;
        if(S.trail(a,b,true)<.55)continue;
        const size=.16+.32*draw(),color=draw()<.43?0x95947a:0xb2a389;
        bank(a,b).stone.push([a,paving(a,b)-.03,b,size*1.32,size*.95,size,color,b]);
        if(!winter&&size>.27)sprig(a+.13,b-.16,.51+size*.49,x,hues[1]);
      }
    }
    // Fill isolated holes between stands, keeping the lake views and
    // volcanic ridge clear. Index the established trunks just for this pass.
    {
      const saved=seed;
      seed=174491;
      const grid=new Map();
      function mark(x,z){
        const key=floor(x/12)*1024+floor(z/12);
        if(!grid.has(key))grid.set(key,[]);
        grid.get(key).push(x,z);
      }
      for(const o of obstacles)mark(o.x,o.z);
      function gap(x,z,r){
        const key=floor(x/12)*1024+floor(z/12);
        for(let a=-1024;a<=1024;a+=1024)for(let b=-1;b<=1;b++){
          const p=grid.get(key+a+b);
          if(!p)continue;
          for(let k=0;k<p.length;k+=2)if((x-p[k])**2+(z-p[k+1])**2<r*r)return false;
        }
        return true;
      }
      for(let row=S.north+8;row<S.limit-20;row+=15){
        if((row-S.north-8)%360===0)yield 82;
        for(let col=S.westEdge+8;col<S.bank(row)-20;col+=15){
          const x=col+13*random(),z=row+13*random(),west=x< -980;
          if(!gap(x,z,west?9.6:10.1))continue;
          const y=ground(x,z);
          if(y>=182||(!west&&y<56&&random()<.67)||S.trail(x,z,true)<3.2||
             openView(x,z)||S.court(x,z)||!S.walkable(x,z)||
             stations.some(st=>abs(st.x-x)<17&&abs(st.z-z)<17))continue;
          // Leave scalloped meadow edges and occasional low coppices.
          const stand=sin(x*.037+cos(z*.068))+cos(z*.046+x*.015);
          if(stand<-.73)continue;
          grow(x,z,(west?6.2:8.4)+random()*4.7,.125+random()*.083,false,true);
          mark(x,z);
          const angle=2*PI*random();
          for(let j=0;j<3;j++){
            const u=x+cos(angle+j*.98)*(1.3+j*.8),v=z+sin(angle+j*.98)*(1.3+j*.8);
            if(S.trail(u,v,true)<1.5||S.basin(u,v,1.04)||S.board(u,v))continue;
            if(j===0||stand>1)bush(u,ground(u,v),v,.95+random()*1.47);
            else{
              // Keep the planted trunks in the same places in winter.
              const h=.41+random()*.56;
              if(!winter)bank(u,v).fern.push([u,ground(u,v)+h*.38,v,1.72*h,h,1,hues[j],angle+j]);
            }
          }
        }
      }
      seed=saved;
    }
    canopy.needsUpdate=true;
    ridge=yield* Ridge.assemble(scene,images,night,obstacles,occluders,{basalt,bark,season,summitOnly:true});
    // Keep meadow clumps rooted next to the pad off the first landing.
    hardscape.push({x:S.tower.x,z:S.tower.z,r:S.tower.stairOut+.68});
    for(const o of scene.children)if(o.name==='大蜀山发射台')o.name='大蜀山电视塔';
    // 5.0 entrance architecture rebuilt from real entrance photos: north's
    // grey four-column, three-bay 蜀山森林公园 arch plus 雪霁山庄/半边街;
    // south and west are the actual compact road entries with booths/barriers.
    const lensSamples=[];
    Dashu5Gates.build({T,scene,finish,night,season,texture,mesh,lambert,geometry,entryPath,northPath,soil,ground,paving,obstacles,occluders,grow,gateSites:S.gateSites,walkPaths,contacts:entriesByStop,twig,lensSamples});
    let pathAt;
    if(!night){
      // Use the outside spawn, not the survey pin behind the gate. Cache
      // just the paving triangles so a hop follows the same slope as a shoe.
      const surface=Trail.pathIndex(T,walkPaths.filter(m=>m.name==='入口前场铺装'));
      const top=(x,z)=>(pathAt||surface)(x,z,terrainAt(x,z));
      for(const g of S.gateSites){
        const st=S.entranceSpawn(g.i),near=obstacles.filter(o=>hypot(o.x-st.x,o.z-st.z)<o.r+24);
        const clear=(x,z)=>surface(x,z,-Infinity)>-Infinity&&S.walkable(x,z)&&
          near.every(o=>hypot(o.x-x,o.z-z)>o.r+.37);
        const origin={...st,halfW:g.halfW,depth:min(11,g.spawn-g.d0-.15)};
        seats.push(...S.entranceFlock(g.i,origin,entriesByStop.get(g.i),top,clear));
      }
    }
    const verge=[];
    {
      // One shared box and material, batched by locality. No per-post nodes
      // or raycasts. Anchor posts to the same tessellated slope people see.
      const batches=new Map(),box=new T.BoxGeometry(),painted=lambert({});
      for(const e of S.perimeter){
        const span=Math.sqrt(e.d),n=Math.ceil(span/3),yaw=-Math.atan2(e.b,e.a);
        let y0;
        for(let k=0;k<=n;k++){
          const x=e.x+e.a*k/n,z=e.z+e.b*k/n,y=terrainAt(x,z);
          const id=floor(x/128)*64+floor(z/128);
          if(!batches.has(id))batches.set(id,[]);
          const parts=batches.get(id);
          if(!k||k===n||k%4===0)parts.push([x,y+.08,z,.22,.47,.22,0x81867d,yaw,0]);
          parts.push([x,y+.6,z,.13,1.62,.13,0x38534a,yaw,0]);
          if(k){
            const a=x-e.a/(2*n),b=z-e.b/(2*n),h=(y+y0)/2;
            const pitch=Math.atan2(y-y0,span/n),len=hypot(span/n,y-y0)+.015;
            parts.push([a,h+1.29,b,len,.105,.128,winter?0xe0e5df:0x496358,yaw,pitch],
                       [a,h+.74,b,len,.067,.078,0x2d4b40,yaw,pitch],
                       [a,h+.23,b,len,.095,.095,0x38534a,yaw,pitch]);
          }
          y0=y;
        }
      }
      const post=new T.Object3D(),tint=new T.Color();
      for(const parts of batches.values()){
        const fence=new T.InstancedMesh(box,painted,parts.length);
        fence.name='大蜀山 · 林缘围栏';
        parts.forEach(([x,y,z,w,h,d,c,yaw,pitch],i)=>{
          post.position.set(x,y,z);post.scale.set(w,h,d);
          post.rotation.set(0,yaw,pitch,'YXZ');post.updateMatrix();
          fence.setMatrixAt(i,post.matrix);fence.setColorAt(i,tint.setHex(c));
        });
        fence.computeBoundingSphere();
        fence.matrixAutoUpdate=fence.matrixWorldAutoUpdate=false;
        scene.add(fence);verge.push(fence);
      }
      batches.clear();
    }
    // 5.0 动物园 1:1 轮廓：按完整园区边界每 3 m 一根木桩、两道横栏。
    // 步道穿过的位置自动留出豁口；这是外轮廓，不参与碰撞。
    if(typeof Dashu5Data!=='undefined'&&Dashu5Data.zooBoundary){
      const b=Dashu5Data.zooBoundary,dummy=new T.Object3D(),unit=new T.Vector3(1,0,0),vec=new T.Vector3();
      const chain=[];
      for(let i=1;i<b.length;i++){
        const [ax,az]=b[i-1],[bx,bz]=b[i],L=hypot(bx-ax,bz-az),n=max(1,Math.round(L/3.1));
        for(let k=(i===1?0:1);k<=n;k++){
          const t=k/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
          chain.push({x,z,ok:S.trail(x,z,true)>1.35&&!S.basin(x,z,1.02)&&
            !Foothills5.reserved(x-S.zooDx,z-S.zooDz)});
        }
      }
      const posts=chain.filter(p=>p.ok);
      const pm=new T.InstancedMesh(new T.BoxGeometry(.19,1.42,.19),lambert({color:0x5e4938}),Math.max(1,posts.length));
      pm.name='动物园 · 边界木桩';pm.count=posts.length;
      posts.forEach((p,i)=>{dummy.position.set(p.x,ground(p.x,p.z)+.71,p.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();pm.setMatrixAt(i,dummy.matrix)});
      pm.instanceMatrix.needsUpdate=true;scene.add(pm);
      const rails=[];
      for(let i=1;i<chain.length;i++){
        const a=chain[i-1],c=chain[i];if(!a.ok||!c.ok)continue;
        const L=hypot(c.x-a.x,c.z-a.z);if(L>3.8)continue;
        rails.push([a,c,L]);
      }
      const rm=new T.InstancedMesh(new T.BoxGeometry(1,1,1),lambert({color:0x806952}),Math.max(1,rails.length*2));
      rm.name='动物园 · 边界横栏';rm.count=rails.length*2;let ri=0;
      for(const [a,c,L] of rails)for(const hh of [.62,1.04]){
        const ya=ground(a.x,a.z)+hh,yc=ground(c.x,c.z)+hh;
        dummy.position.set((a.x+c.x)/2,(ya+yc)/2,(a.z+c.z)/2);
        dummy.rotation.set(0,0,0);
        vec.set(c.x-a.x,yc-ya,c.z-a.z).normalize();dummy.quaternion.setFromUnitVectors(unit,vec);
        dummy.scale.set(L,.085,.085);dummy.updateMatrix();rm.setMatrixAt(ri++,dummy.matrix);
      }
      rm.instanceMatrix.needsUpdate=true;scene.add(rm);
    }
    function signLeg(g,px,width,top,material,name){
      const x=g.position.x+cos(g.rotation.y)*px,z=g.position.z-sin(g.rotation.y)*px;
      const bottom=min(0,ground(x,z)-g.position.y)-.16;
      mesh(new T.BoxGeometry(width,top-bottom,width),material,name,false,g).position.set(px,(top+bottom)/2,0);
    }
    // 5.0 西扩：把地图上 8 个有名字的站点做成可辨认的小地块，而不是纯林地。
    // Coordinates are exactly the 44-station targets; all decorations stay off
    // the mapped trail centreline so the route graph is untouched.
    {
      const capitals={26:'滨水林',27:'桃花岛',28:'樱花路',33:'枫林路',34:'西扩北塘',35:'西扩南塘',15:'月季园',19:'苇荡渔音'};
      const subs={26:'水杉林荫 · 亲水步道',27:'春水花岛 · 桃林栈道',28:'春樱夹道 · 沿湖慢行',33:'秋色林道 · 西岭山脚',34:'北塘观鸟 · 环塘步道',35:'南塘岸线 · 湿地栈道',15:'四时花境 · 月季园',19:'湿地苇荡 · 观鸟听音'};
      const wood=lambert({color:0x5b4735}),cream=lambert({color:0xe6dbc1}),slate=lambert({color:0x9f998b});
      for(const k of Object.keys(capitals)){
        const i=+k,st=stations[i],fw=[sin(st.yaw),-cos(st.yaw)],rt=[cos(st.yaw),sin(st.yaw)];
        let sx=st.x+rt[0]*2.5+fw[0]*2.2,sz=st.z+rt[1]*2.5+fw[1]*2.2,placed=false;
        // Find a verge spot that satisfies the actual 18–22 m major-road widths.
        for(const d of [2.5,4.5,6.5,8.5,11,14,17,20]){
          // The first verge at 滨水林 is under a low bough.
          if(i===26&&d<4.5)continue;
          for(const side of i===26?[-1,1]:[1,-1]){
            const ahead=max(5.1,(d+1.1)*1.08);
            const xx=st.x+rt[0]*d*side+fw[0]*ahead,zz=st.z+rt[1]*d*side+fw[1]*ahead;
            if(S.trail(xx,zz,true)>1.0&&S.walkable(xx,zz)&&!S.board(xx,zz)&&
               !obstacles.some(o=>hypot(o.x-xx,o.z-zz)<o.r+1.4)){sx=xx;sz=zz;placed=true;break}
          }
          if(placed)break;
        }
        const sy=ground(sx,sz),g=new T.Group();g.position.set(sx,sy,sz);g.rotation.y=Math.atan2(st.x-sx,st.z-sz);scene.add(g);
        for(const px of [-.82,.82])signLeg(g,px,.11,1.62,wood,'西扩 · '+capitals[k]+' · 牌柱');
        const c=document.createElement('canvas');c.width=512;c.height=220;const q=c.getContext('2d');
        Patina.sign(q,capitals[k],'trail',subs[k]+' · '+st.H.toFixed(0)+' m');
        const b=mesh(Patina.board(T,2.15,.93,.13),new T.MeshBasicMaterial({map:texture(c)}),'西扩 · '+capitals[k]+' · 站牌',false,g);
        b.position.set(0,1.31,0);
      }
      // 祥云广场：西扩主入口的游客广场。石铺圆场、游客服务木屋、
      // 花池、坐凳和灯柱都避开步道；它现在是西扩最明确的到达节点。
      {
        const st=stations[25],cy=ground(st.x,st.z);
        const pad=mesh(new T.CylinderGeometry(5.2,5.38,.13,40),stonePath(null,true),'祥云广场 · 石台',false);pad.position.set(st.x,cy+.065,st.z);
        const step=mesh(new T.CylinderGeometry(5.7,5.92,.07,40),cream,'祥云广场 · 台阶',false);step.position.set(st.x,cy-.025,st.z);
        walkPaths.push(pad,step);
        hardscape.push({x:st.x,z:st.z,r:step.geometry.parameters.radiusBottom});
        const ringMat=lambert({color:0xc2a66e});
        const rim=mesh(new T.TorusGeometry(5.2,.085,6,40),ringMat,'祥云广场 · 石缘',false);rim.rotation.x=PI/2;rim.position.set(st.x,cy+.142,st.z);
        for(const r of [1.6,3.5]){const rr=mesh(new T.TorusGeometry(r,.035,5,36),ringMat,'祥云广场 · 铺装环',false);rr.rotation.x=PI/2;rr.position.set(st.x,cy+.137,st.z);}
        const safe=(x,z,m=1.2)=>S.trail(x,z,true)>m&&S.walkable(x,z)&&!S.board(x,z);
        const sxx=st.x+3.8,szz=st.z-1.62,sy0=cy+.13,sg=new T.Group();sg.position.set(sxx,sy0,szz);sg.rotation.y=Math.atan2(st.x-sxx,st.z-szz);scene.add(sg);
        mesh(new T.BoxGeometry(1.05,1.95,.42),lambert({color:0xc6bfa7}),'祥云广场 · 石碑',false,sg).position.y=1.0;
        mesh(new T.BoxGeometry(1.3,.22,.62),slate,'祥云广场 · 石碑座',false,sg).position.y=.11;
        const sc=document.createElement('canvas');sc.width=128;sc.height=420;const sq=sc.getContext('2d');Patina.panel(sq,'祥云广场','stone',{bg:'#e4d7b9'});sq.fillStyle='#3d2d22';sq.font='bold 62px serif';sq.textAlign='center';sq.textBaseline='middle';['祥','云','广','场'].forEach((ch,j)=>sq.fillText(ch,64,70+j*91));
        const sp=mesh(new T.PlaneGeometry(.61,1.72),new T.MeshBasicMaterial({map:texture(sc)}),'祥云广场 · 石碑字',false,sg);sp.position.set(0,1.02,.217);
        const sb=sp.clone();sb.position.z=-.217;sb.rotation.y=Math.PI;sg.add(sb);
        for(const a of [1.55,2.75,3.9,5.15]){
          const bx=st.x+cos(a)*4.05,bz=st.z+sin(a)*4.05;
          if(!safe(bx,bz,.1))continue;
          const bg=new T.Group();bg.position.set(bx,sy0,bz);bg.rotation.y=Math.atan2(st.x-bx,st.z-bz);scene.add(bg);
          mesh(new T.BoxGeometry(1.7,.12,.45),wood,'祥云广场 · 长凳',false,bg).position.y=.48;
          for(const lx of [-.62,.62])mesh(new T.BoxGeometry(.12,.46,.36),slate,'祥云广场 · 长凳腿',false,bg).position.set(lx,.23,0);
        }
        const pet=[0xe86f83,0xf3cf78,0xf1eee0,0xb686c7,0xe59a5e];
        for(const a of [.99,2.1,3.35,4.55]){
          const fx=st.x+cos(a)*4.55,fz=st.z+sin(a)*4.55;
          if(!safe(fx,fz,.1))continue;
          mesh(new T.CylinderGeometry(.62,.5,.42,10),slate,'祥云广场 · 花池',false).position.set(fx,cy+.26,fz);
          for(let k=0;k<6;k++){const fl=mesh(new T.IcosahedronGeometry(.19+(k%3)*.035,0),lambert({color:pet[k%pet.length]}),'祥云广场 · 花境',false);fl.position.set(fx+(k-2.5)*.16,cy+.58+(k%2)*.08,fz+((k*3)%5-2)*.12);}
        }
        for(const a of [1.28,2.43,3.6,5.4]){
          const lx=st.x+cos(a)*5.35,lz=st.z+sin(a)*5.35;
          if(!safe(lx,lz,.2))continue;
          mesh(new T.CylinderGeometry(.06,.085,2.62,8),lambert({color:0x2d3530}),'祥云广场 · 灯柱',false).position.set(lx,cy+1.19,lz);
          mesh(new T.SphereGeometry(.17,8,6),lambert({color:0xffdd9c,emissive:night?0x80511e:0x4b361b}),'祥云广场 · 灯',false).position.set(lx,cy+2.56,lz);
        }
        let cab=null;
        outer: for(const rad of [8.0,8.7,9.4,10.1])for(let k=0;k<24;k++){
          const a=(k+.37)/24*2*PI,px=st.x+cos(a)*rad,pz=st.z+sin(a)*rad;
          if(safe(px,pz,3.0)&&safe(st.x+cos(a)*(rad-2.7),st.z+sin(a)*(rad-2.7),1.2)){cab={x:px,z:pz,a};break outer}
        }
        if(cab){
          hardscape.push({x:cab.x,z:cab.z,r:2.8});
          const cg=new T.Group();cg.position.set(cab.x,ground(cab.x,cab.z),cab.z);cg.rotation.y=Math.atan2(st.x-cab.x,st.z-cab.z);scene.add(cg);
          const wallM=lambert({color:0x594633}),trimM=lambert({color:0x3c2d22}),roofM=lambert({color:0x3b4a44}),glass=lambert({color:0x203234});
          mesh(new T.BoxGeometry(4.35,.35,3.05),slate,'祥云广场 · 服务木屋台基',false,cg).position.y=.175;
          mesh(new T.BoxGeometry(3.95,2.55,2.7),wallM,'祥云广场 · 服务木屋',false,cg).position.y=1.62;
          for(const x of [-1.85,1.85])for(const z of [-1.3,1.3])mesh(new T.BoxGeometry(.16,2.7,.16),trimM,'祥云广场 · 木屋柱',false,cg).position.set(x,1.62,z);
          for(const y of [.7,1.35,2.57])mesh(new T.BoxGeometry(4.02,.075,2.77),trimM,'祥云广场 · 木屋木线',false,cg).position.y=y;
          for(const x of [-.92,.92]){
            mesh(new T.BoxGeometry(1.45,.9,.07),glass,'祥云广场 · 木屋窗',false,cg).position.set(x,1.92,1.36);
            for(const dx of [-.72,0,.72])mesh(new T.BoxGeometry(.06,.92,.08),trimM,'祥云广场 · 木屋窗棂',false,cg).position.set(x+dx,1.92,1.39);
            mesh(new T.BoxGeometry(1.55,.11,.25),trimM,'祥云广场 · 木屋窗台',false,cg).position.set(x,1.43,1.44);
          }
          mesh(new T.BoxGeometry(.86,1.95,.07),trimM,'祥云广场 · 木屋门',false,cg).position.set(0,1.28,1.37);
          for(const sd of [-1,1]){const sl=mesh(new T.BoxGeometry(4.75,.18,1.95),roofM,'祥云广场 · 服务木屋瓦顶',false,cg);sl.position.set(0,3.33,sd*.79);sl.rotation.x=sd*.42;}
          mesh(new T.BoxGeometry(4.85,.22,.3),roofM,'祥云广场 · 服务木屋屋脊',false,cg).position.y=3.85;
          const bc=document.createElement('canvas');bc.width=768;bc.height=190;const bq=bc.getContext('2d');Patina.sign(bq,'西扩景区 · 游客服务','trail','祥云广场  ·  咨询 / 导览 / 饮水',72);
          const bm=mesh(Patina.board(T,2.42,.56,.11),new T.MeshBasicMaterial({map:texture(bc)}),'祥云广场 · 服务木屋招牌',false,cg);bm.position.set(0,2.61,1.47);
          obstacles.push({x:cab.x,z:cab.z,r:2.7});
        }
      }
      // Flower drifts for 月季园 / 桃花岛 / 樱花路 / 枫林路, placed only where
      // they do not encroach on the official trail (trail(margin=true) < 0).
      const plant=(i,n,rad,bloom,hgt)=>{
        const st=stations[i];let made=0;
        for(let k=0;k<n;k++){
          const a=k*2.399,rr=rad*(.65+.36*((k*7)%11)/10),x=st.x+cos(a)*rr,z=st.z+sin(a)*rr;
          if(S.trail(x,z,true)<.25||!S.walkable(x,z)||S.board(x,z))continue;
          if(hgt)grow(x,z,hgt,.15);else bush(x,ground(x,z),z,1.05+(k%4)*.2,3,bloom);
          made++;
        }
        return made;
      };
      plant(28,28,14,true,0);       // 樱花路
      plant(33,16,12,true,0);       // 枫林路
      // 月季园：多色月季花丛沿环路散布，取代原先的黄色灌木点。
      {
        const st=stations[15],cols=[0xd84f64,0xed7f8d,0xf4b7c1,0xf0d079,0xffffff,0xc878ad],blooms=[];
        for(let k=0;k<300;k++){
          const a=k*2.399,rr=4.2+10.5*((k*17)%29)/28,x=st.x+cos(a)*rr,z=st.z+sin(a)*rr;
          if(S.trail(x,z,true)<1.05||!S.walkable(x,z)||S.board(x,z))continue;
          const y=ground(x,z);
          bush(x,y,z,.65+.3*((k*5)%7)/6,3,false);
          for(let j=0;j<4;j++){
            const aa=j*1.571+k*.47,rd=.18+.25*((k*3)%5)/4;
            blooms.push([x+cos(aa)*rd,y+.55+.12*((k+j)%3)/2,z+sin(aa)*rd,.085+.035*((k+j)%3),cols[(k+j*2)%cols.length]]);
          }
        }
        if(blooms.length){
          const im=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),lambert({color:0xffffff}),blooms.length);
          im.name='月季园 · 月季花丛';const dm=new T.Object3D(),col=new T.Color();
          blooms.forEach((b,i)=>{dm.position.set(b[0],b[1],b[2]);dm.scale.setScalar(b[3]);dm.rotation.set(0,i*.9,0);dm.updateMatrix();im.setMatrixAt(i,dm.matrix);im.setColorAt(i,col.setHex(b[4]));});
          im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;scene.add(im);
        }
      }
      // Stable orchard spacing and forks, independent of the wildlife seed.
      {
        const st=stations[27],sprays=[],roots=[],settling=[];
        const colours=[[0xffc4bd,0xee98a1,0xffe2d1],[0xb1ca68,0x99b762,0x759449],
          [0xd9ac51,0xca7738,0xc98746],[0xc4cfce,0x94a4a5,0xdadede]][season];
        const nearby=[];
        for(const b of clusters.values())if(abs(b.x-st.x)<90&&abs(b.z-st.z)<90)
          for(const [x,,z] of b.near)if(abs(x-st.x)<24&&abs(z-st.z)<24)nearby.push([x,z]);
        for(let k=0;k<90;k++){
          const a=k*2.399,rr=7.2+14*((k*13)%23)/22,x=st.x+cos(a)*rr,z=st.z+sin(a)*rr;
          if(S.trail(x,z,true)<1.4||!S.walkable(x,z)||S.board(x,z)||
             nearby.some(([u,v])=>(x-u)**2+(z-v)**2<2.1**2))continue;
          nearby.push([x,z]);
          const y=terrainAt(x,z),h=3.32+.64*sin(3.79*k),batch=cell(x,z);
          shade.fillStyle='rgba(17,24,19,.53)';shade.beginPath();
          shade.ellipse((x+2480-h*.24)*.384,(z+2000+h*.47)*.384,.82,1.04,.42,0,PI*2);
          shade.fill();
          addTrunk(batch,[x,y+h*.21-.08,z,.16,h*.42+.2,.16,0x99735c],y,h,4);
          batch.far.push([x,y+h*.68,z,4.9,h*1.3,1,colours[k%3]]);
          const forks=3+k%3;
          for(let j=0;j<forks;j++){
            const seed=2.71*k+5.12*j,aa=j*2*PI/forks+k*.4+.21*sin(seed),rd=.98+.31*cos(seed*2.4);
            const u=x+cos(aa)*rd,v=z+sin(aa)*rd,t=y+h*(.74+.14*sin(seed*1.71));
            limb(batch,[[x,y+h*.39,z],[x+.36*(u-x),y*.48+t*.52+.21,z+.36*(v-z)],[u,t,v]],[.082,.06,.018]);
            if(!night&&(season===0||season===2))settling.push(u,t,v,t-terrainAt(u+1.8,v-.68));
            const size=(winter?.72:1)*(.98+.15*sin(seed+.63));
            for(let l=0;l<3;l++){
              const yaw=aa+2*PI*l/3+.17*sin(seed+l),offset=.22*size;
              roots.push(x,z);
              sprays.push([u+sin(yaw)*offset,t+.08+.15*cos(seed+l),v+cos(yaw)*offset,
                1.87*size,1.46*size,size,colours[(k+j+l)%3],yaw,.32*sin(seed+l)]);
            }
          }
        }
        canopy.needsUpdate=true;
        if(settling.length)drift=orchardDrift(T,scene,settling,st,season,uniforms.time);
        // Retain the cutout and fine leaf shading without multiplying
        // the pink blossom colour by the source texture's green channel.
        const bloom=leaves.clone();
        bloom.onBeforeCompile=foliageShader;
        if(season===0)bloom.onBeforeCompile=shader=>{
          gladeBranches(shader,scene,'crown',night,season);
          woodlandAir(shader);
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            vec4 flower=texture2D(map,vMapUv);
            float shade=dot(flower.rgb,vec3(.26,.63,.11));
            float petal=smoothstep(.01,.32,shade+.14*(vMapUv.y-.53));
            vec3 blossom=mix(vec3(.51,.41,.42),vec3(1.32,1.27,1.19),petal);
            diffuseColor*=vec4(blossom,flower.a);
          `);
        };
        // Each bough curves around its own tip. Three lobes share a single
        // instanced draw and the same LOD anchor as their trunk and forks.
        const flowers=new T.PlaneGeometry(1,1,2,2),pos=flowers.attributes.position;
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),y=pos.getY(i);
          pos.setXYZ(i,x*(1-.24*y),y-.24*x*x,.16+.13*y-1.12*x*x-.74*y*y);
        }
        flowers.computeVertexNormals();
        flowers.setAttribute('trunkXZ',new T.InstancedBufferAttribute(new Float32Array(roots),2));
        orchard=instances(sprays,flowers,bloom,'桃花岛 · 花冠');
      }
      // Natural drifts along the shoulders of the south trail. A local
      // sequence keeps the route, wildlife and forest seeds unchanged.
      if(!winter){
        const st=stations[6],blooms=[],petals=season===2?[0xf3ab45,0xe99942,0xf3dc84]:[0xfa97a0,0xffc969,0xf9ebd6,0xe97c8b];
        for(let i=0;i<132;i++){
          const a=i*2.4,d=3.8+13*(i%23)/23,x=st.x+cos(a)*d,z=st.z+sin(a)*d;
          if(S.trail(x,z,true)<1.25||!S.walkable(x,z)||S.board(x,z))continue;
          const y=ground(x,z);
          bush(x,y,z,1.32,3);
          for(let j=0;j<9;j++){
            const r=.14+.32*(j%4)/3,h=.52+.13*sin(i+j*3.3);
            blooms.push([x+r*cos(a+j*2.4),y+h,z+r*sin(a+j*2.4),.093,.063,.093,petals[i%petals.length],j,.34*sin(j)]);
          }
        }
        instances(blooms,new T.IcosahedronGeometry(1,0),lambert({color:0xffffff}),'南坡花谷 · 林下花带');
      }
      // Two timber pond-side decks (北塘 / 南塘), with a low rail and a bench.
      for(const i of [34,35]){
        const st=stations[i],fw=[sin(st.yaw),-cos(st.yaw)],rt=[cos(st.yaw),sin(st.yaw)];
        for(const side of [-1,1]){
          const dx=st.x+rt[0]*4.4*side+fw[0]*1.2,dz=st.z+rt[1]*4.4*side+fw[1]*1.2;
          if(S.trail(dx,dz,true)<.2||!S.walkable(dx,dz)||S.board(dx,dz))continue;
          const y=ground(dx,dz),g=new T.Group();g.position.set(dx,y,dz);g.rotation.y=-st.yaw;scene.add(g);
          const deck=mesh(new T.BoxGeometry(2.7,.16,2.0),wood,'西扩 · '+(i===34?'北塘':'南塘')+' · 观景台',false,g);deck.position.y=.12;
          for(const hx of [-1.2,1.2]){const rail=mesh(new T.BoxGeometry(.10,.55,1.5),wood,'观景台 · 木栏',false,g);rail.position.set(hx,.46,-.25);}
          const bench=mesh(new T.BoxGeometry(1.62,.12,.42),cream,'观景台 · 长凳',false,g);bench.position.set(0,.47,-.62);
          break;
        }
      }
      // 苇荡渔音：密一点的芦苇丛、香蒲穗和一块临水观鸟木台，取代稀疏绿锥。
      {
        const st=stations[19],rng=n=>((Math.imul(n,1103515245)+12345)>>>0)/4294967296;
        const stalks=[],heads=[];
        for(let k=0;k<420;k++){
          const a=k*2.399,rr=3.4+rng(k)*14,x=st.x+cos(a)*rr,z=st.z+sin(a)*rr;
          if(S.trail(x,z,true)<.75||!S.walkable(x,z)||S.board(x,z))continue;
          const hh=1.05+rng(k+7)*1.05;
          stalks.push([x,ground(x,z)+hh/2,z,hh]);
          if(k%3===0)heads.push([x,ground(x,z)+hh+.09,z]);
        }
        const si=new T.InstancedMesh(new T.CylinderGeometry(.025,.04,1,5),lambert({color:0x8d9b56}),stalks.length);si.name='苇荡渔音 · 芦苇';const sm=new T.Object3D();
        stalks.forEach((p,i)=>{sm.position.set(p[0],p[1],p[2]);sm.scale.set(1,p[3],1);sm.rotation.set(0,i*1.7,.07*((i%3)-1));sm.updateMatrix();si.setMatrixAt(i,sm.matrix);});si.instanceMatrix.needsUpdate=true;scene.add(si);
        if(heads.length){
          const hi=new T.InstancedMesh(new T.CylinderGeometry(.065,.05,.42,6),lambert({color:0x5d4430}),heads.length);hi.name='苇荡渔音 · 香蒲穗';const hm=new T.Object3D();
          heads.forEach((p,i)=>{hm.position.set(p[0],p[1],p[2]);hm.rotation.set(0,i*1.3,.12*((i%3)-1));hm.updateMatrix();hi.setMatrixAt(i,hm.matrix);});hi.instanceMatrix.needsUpdate=true;scene.add(hi);
        }
        let spot=null;
        for(const rr of [5.8,6.8,7.8,8.8])for(let k=0;k<16;k++){
          const a=(k+.4)/16*2*PI,x=st.x+cos(a)*rr,z=st.z+sin(a)*rr;
          if(S.trail(x,z,true)>2.2&&S.walkable(x,z)&&!S.board(x,z)&&S.trail(x+cos(a)*1.4,z+sin(a)*1.4,true)>1){spot={x,z,a};break}
          if(spot)break;
        }
        if(spot){
          const g=new T.Group();g.position.set(spot.x,ground(spot.x,spot.z),spot.z);g.rotation.y=Math.atan2(st.x-spot.x,st.z-spot.z);scene.add(g);
          mesh(new T.BoxGeometry(2.8,.16,2.2),wood,'苇荡渔音 · 观鸟木台',false,g).position.y=.1;
          for(const x of [-1.25,1.25])mesh(new T.BoxGeometry(.12,.5,.12),wood,'苇荡渔音 · 木台柱',false,g).position.set(x,.35,1.0);
          mesh(new T.BoxGeometry(2.75,.12,.14),wood,'苇荡渔音 · 木台栏',false,g).position.set(0,.67,1.0);
          for(const x of [-1.0,1.0])mesh(new T.BoxGeometry(.12,.42,.12),wood,'苇荡渔音 · 木台栏柱',false,g).position.set(x,.47,-.8);
          mesh(new T.BoxGeometry(2.2,.1,.12),wood,'苇荡渔音 · 木台栏',false,g).position.set(0,.7,-.8);
          mesh(new T.BoxGeometry(1.55,.11,.4),cream,'苇荡渔音 · 观鸟凳',false,g).position.set(0,.5,-.35);
          obstacles.push({x:spot.x,z:spot.z,r:1.4});
        }
      }
    }
    // 5.0 动物园的“大骨架”：诺亚方舟观景桥及两端引桥，
    // S 形、单臂斜拉主塔、帐篷式遮阳篷；桥下是猛兽散放区（东北虎/狮/豹/羊），
    // 并在入口放一块总导览牌列出其余展区——只做整体，不逐馆建模。
    if(S.zooBridge){
      const zb=S.zooBridge,bp=zb.pts,by=zb.ys,zn=bp.length-1,zhalf=zb.width*.5;
      // Project the span and piers into the same low-resolution mask as
      // the trees. A change in deck elevation also moves its cast shadow.
      shade.save();
      shade.scale(.384,.384);shade.translate(2480,2000);
      shade.lineCap=shade.lineJoin='round';
      shade.beginPath();
      for(let i=0;i<=zn;i++){
        const [x,z]=bp[i],h=max(0,by[i]-ground(x,z));
        shade.lineTo(x-.28*h,z+.61*h);
      }
      shade.strokeStyle='rgba(21,27,32,.27)';shade.lineWidth=zb.width;shade.stroke();
      function pierShadow(x,z,h,r){
        shade.beginPath();shade.moveTo(x,z);shade.lineTo(x-.28*h,z+.61*h);
        shade.lineWidth=2*r;shade.strokeStyle='rgba(21,27,32,.38)';shade.stroke();
        shade.beginPath();shade.arc(x,z,1.65*r,0,2*PI);
        shade.fillStyle='rgba(21,27,32,.51)';shade.fill();
      }
      const nrm=bp.map((p,i)=>{
        const a=bp[max(0,i-1)],b=bp[min(zn,i+1)],tx=b[0]-a[0],tz=b[1]-a[1],l=hypot(tx,tz)||1;
        return [-tz/l,tx/l];
      });
      const ledge=bp.map((p,i)=>[p[0]+nrm[i][0]*zhalf,p[1]+nrm[i][1]*zhalf]);
      const redge=bp.map((p,i)=>[p[0]-nrm[i][0]*zhalf,p[1]-nrm[i][1]*zhalf]);
      // Only the deck is a walking surface. Use its exact triangles for feet,
      // while excluding the rail caps and shelters from the height index.
      const vp=[],vix=[],rgb=[],deckUV=[],metres=zb.distance;
      function ribbon(u0,h0,u1,h1,paint){
        const color=new T.Color(paint);
        for(let i=0;i<=zn;i++){
          const [x,z]=bp[i],[nx,nz]=nrm[i],k=vp.length/3;
          // Meet the +.125 m stone landing at either end.
          const base=by[i]+((i===0||i===zn) ? .085 : 0);
          vp.push(x+nx*u0,base+h0,z+nz*u0,x+nx*u1,base+h1,z+nz*u1);
          deckUV.push(u0,metres[i],u1,metres[i]);
          rgb.push(color.r,color.g,color.b,color.r,color.g,color.b);
          if(i<zn)vix.push(k,k+1,k+2,k+1,k+3,k+2);
        }
      }
      const inset=zhalf-.19,lip=winter?0xe2ebf1:0xb3a791,steel=0x546472;
      ribbon(-inset,.04,inset,.04,winter?0xadb2af:0x978977);
      for(const side of [-1,1]){
        ribbon(inset*side,.04,zhalf*side,.04,lip);
        ribbon(zhalf*side,.04,zhalf*side,-.39,steel);
      }
      ribbon(zhalf,-.39,-zhalf,-.39,0x3e4851);
      const dg=new T.BufferGeometry();
      dg.setAttribute('position',new T.Float32BufferAttribute(vp,3));
      dg.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      dg.setAttribute('uv',new T.Float32BufferAttribute(deckUV,2));
      dg.setIndex(vix);dg.computeVertexNormals();
      // Transverse boards follow the bend in metre coordinates. Filter the
      // seams out at grazing angles instead of layering extra geometry.
      const boards=lambert({map:soil,vertexColors:true,side:T.DoubleSide});
      boards.customProgramCacheKey=()=> 'ark-deck-'+seasonKey;
      boards.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          `float grit=texture2D(map,vMapUv*vec2(.31,1.35)).g;
          float row=vMapUv.y*3.125;
          float footprint=fwidth(row);
          float detail=1.-smoothstep(.04,.4,footprint);
          float seam=1.-smoothstep(.007,.027+.5*footprint,abs(fract(row+.5)-.5));
          float tone=fract(floor(row)*.618+.27)-.5;
          float edge=abs(vMapUv.x);
          float wear=smoothstep(.82,1.34,edge+.15*grit);
          float channel=1.-smoothstep(.009,.024+fwidth(edge),abs(edge-1.295));
          diffuseColor.rgb*=clamp(.82+.66*grit,.81,1.22);
          if(edge<1.36){
            diffuseColor.rgb*=1.+detail*(.125*tone-.42*seam)-.14*wear-.29*channel;
            ${winter?'diffuseColor.rgb+=vec3(.26,.29,.32)*smoothstep(1.19,1.4,edge+.19*(grit-.24));':''}
          }`);
      };
      walkPaths.push(mesh(dg,boards,'诺亚方舟观景桥 · 桥面'));

      // Build all rigid details once. Piers, crossheads, railings and the
      // four shelters share one static draw. Keep the 3.1 m walkway clear.
      const frame=new T.Group(),metal=lambert({color:steel}),concrete=lambert({color:0x999c98});
      const trim=lambert({color:lip}),canvas=lambert({color:winter?0xe5eef5:0xe8dcc2});
      function part(i,u,h,g,m){
        const [x,z]=bp[i],[nx,nz]=nrm[i],o=new T.Mesh(g,m);
        o.position.set(x+nx*u,by[i]+h,z+nz*u);
        o.rotation.y=Math.atan2(-nz,nx);frame.add(o);return o;
      }
      const mi=zb.mast,offset=zhalf+.98;
      for(const i of [4,9,14,19,23,25,38,43,48,53,57]){
        const h=by[i]-ground(...bp[i]);
        if(h<.85)continue;
        pierShadow(...bp[i],h,.82);
        part(i,0,-.55,new T.BoxGeometry(2.85,.45,1.12),concrete);
        part(i,0,-(h+1)/2,new T.CylinderGeometry(.48,.63,h-.42,6,1,true),concrete);
      }
      const rail=[];
      for(const edges of [ledge,redge]){
        for(let i=0;i<=zn;i++){
          part(i,edges===ledge?zhalf:-zhalf,.59,new T.CylinderGeometry(.065,.065,1.12,4,1,true),metal);
          if(i===0)continue;
          const [ax,az]=edges[i-1],[bx,bz]=edges[i];
          rail.push(ax,by[i-1]+.62,az,bx,by[i]+.62,bz);
          const dir=new T.Vector3(bx-ax,by[i]-by[i-1],bz-az);
          const bar=new T.Mesh(new T.BoxGeometry(.13,.105,dir.length()+.02),trim);
          bar.position.set((ax+bx)/2,(by[i-1]+by[i])/2+1.12,(az+bz)/2);
          bar.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir.normalize());
          frame.add(bar);
        }
      }
      for(const i of [8,17,45,52]){
        for(const s of [-1,1])part(i,s*zhalf,2,new T.CylinderGeometry(.08,.09,4,5,1,true),metal);
        part(i,0,3.96,new T.BoxGeometry(4.65,.17,.2),metal);
        part(i,0,4.58,new T.ConeGeometry(3.35,1.15,4),canvas).rotation.y+=PI/4;
      }

      // Lean the upper pylon 30 degrees toward the short span. Its lower
      // pier stays upright. Keep cable anchors outside the curved walkway.
      const [ux,uz]=nrm[mi],mx=bp[mi][0]+ux*offset,mz=bp[mi][1]+uz*offset;
      const my=ground(mx,mz),base=by[mi]+.04,stem=base-my,lean=zb.towerHeight*Math.tan(PI/6);
      const axis=new T.Vector3(uz*lean,zb.towerHeight,-ux*lean),tip=new T.Vector3(mx,base,mz).add(axis);
      pierShadow(mx,mz,stem,1.12);
      shade.beginPath();shade.moveTo(mx-.28*stem,mz+.61*stem);
      shade.lineTo(tip.x-.28*(tip.y-my),tip.z+.61*(tip.y-my));shade.lineWidth=1;shade.stroke();
      shade.restore();canopy.needsUpdate=true;
      part(mi,offset,.04-stem/2,new T.CylinderGeometry(.81,1,stem+.36,8),concrete);
      const mast=part(mi,offset,.04,new T.CylinderGeometry(.32,.8,axis.length(),8),concrete);
      mast.position.addScaledVector(axis,.5);
      mast.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize());
      part(mi,(offset-zhalf)/2,-.59,new T.BoxGeometry(offset+zhalf+.26,.55,1.22),metal);
      const beacon=new T.Mesh(new T.SphereGeometry(.36,8,6),lambert({color:0xe14e35,emissive:night?0x9e2d17:0x3a100a}));
      beacon.name='观景桥 · 塔顶灯';beacon.position.copy(tip);beacon.position.y+=.3;scene.add(beacon);
      function stay(j,side){
        const anchor=part(j,side*(zhalf+.31),-.11,new T.BoxGeometry(.8,.47,.62),metal);
        const [nx,nz]=nrm[j],end=anchor.position;
        const start=tip.clone().addScaledVector(axis,j<mi?-.025*(j-24):-.02);
        rail.push(start.x,start.y,start.z,end.x+side*.26*nx,end.y+.23,end.z+side*.26*nz);
      }
      for(let j=25;j<mi;j++)stay(j,1);
      stay(38,-1);stay(38,1);
      bakePaint(frame,'诺亚方舟观景桥 · 桥墩与上部结构');
      const wires=new T.BufferGeometry();
      wires.setAttribute('position',new T.Float32BufferAttribute(rail,3));
      const lines=new T.LineSegments(wires,new T.LineBasicMaterial({color:0xafb4b1,transparent:true,opacity:.85}));
      lines.name='诺亚方舟观景桥 · 护索与斜拉索';scene.add(lines);

      // 低多边形猛兽：有辨识度即可，不逐只做细。它们都在桥下的草地。
      function zooBeast(kind,x,z,yaw){
        const bg=new T.Group();bg.position.set(x,ground(x,z),z);bg.rotation.y=yaw;
        const colors={tiger:0xce8030,lion:0xc7a05d,leopard:0xd9b56c,sheep:0xe7dfcf,bear:0x3d352c,wolf:0x7d8388,whitetiger:0xf0ede4};
        const coat=lambert({color:colors[kind]||0xce8030}),dark=lambert({color:kind==='tiger'?0x2e241b:kind==='whitetiger'?0x66635e:kind==='bear'?0x1c1a17:kind==='wolf'?0x555b5e:0x4a4036});
        const body=new T.Mesh(new T.SphereGeometry(1,12,8),coat);body.name='动物园 · '+kind;body.scale.set(1.12,.5,.46);body.position.y=.86;bg.add(body);
        if(kind==='bear')body.scale.set(1.25,.62,.58);
        if(kind==='wolf')body.scale.set(.95,.44,.4);
        const head=new T.Mesh(new T.SphereGeometry(.31,10,7),coat);head.scale.set(1.04,.92,.95);head.position.set(.98,1.08,0);bg.add(head);
        if(kind==='lion'){const mane=new T.Mesh(new T.SphereGeometry(.43,10,7),dark);mane.scale.set(.9,1.05,.95);mane.position.set(.86,1.08,0);bg.add(mane);head.position.x=1.03}
        for(const zz of [-.19,.19]){const ear=new T.Mesh(new T.SphereGeometry(.09,6,5),coat);ear.position.set(.96,1.33,zz);bg.add(ear)}
        for(const xx of [-.62,.62])for(const zz of [-.36,.36]){const leg=mesh(new T.BoxGeometry(.17,.58,.18),coat,'动物园 · 猛兽腿',false,bg);leg.position.set(xx,.3,zz)}
        const tail=mesh(new T.BoxGeometry(.66,.09,.1),dark,'动物园 · 尾巴',false,bg);tail.position.set(-1.22,.94,.13);tail.rotation.z=.42;
        if(kind==='tiger'||kind==='whitetiger')for(let k=-3;k<=3;k++){const sp=mesh(new T.BoxGeometry(.06,.42,.86),dark,'动物园 · 虎纹',false,bg);sp.position.set(k*.27,1.05,0)}
        if(kind==='leopard')for(let k=0;k<7;k++){const sp=new T.Mesh(new T.SphereGeometry(.075,5,4),dark);sp.name='动物园 · 豹斑';sp.position.set(-.72+k*.25,1.02,(k%2?.32:-.32));bg.add(sp)}
        if(kind==='sheep'){head.scale.set(.78,.75,.8);head.position.y=1.0;body.scale.set(1.0,.48,.42)}
        return bakePaint(bg,body.name);
      }
      zooBeast('tiger',-741,145,.8);zooBeast('tiger',-796,86,-1.5);
      zooBeast('lion',-792,32,2.4);zooBeast('leopard',-839,12,-.4);zooBeast('sheep',-802,-20,.7);
      zooBeast('bear',-820,55,-.7);zooBeast('bear',-806,73,1.8);zooBeast('wolf',-771,107,2.8);zooBeast('wolf',-812,-12,1.2);zooBeast('whitetiger',-759,116,-.8);
      // The bear pool makes the bridge-understory scene legible from above.
      {
        const poolX=-816,poolZ=62,poolY=ground(poolX,poolZ);
        const poolMat=new T.MeshLambertMaterial({color:0x3d7473,transparent:true,opacity:.86,side:T.DoubleSide});
        const pool=mesh(new T.CircleGeometry(1,24),poolMat,'动物园 · 黑熊水池',false);pool.rotation.x=-PI/2;pool.scale.set(4.1,2.6,1);pool.position.set(poolX,poolY+.045,poolZ);
        const poolRim=mesh(new T.TorusGeometry(1,.11,5,28),lambert({color:0x8e8b7e}),'动物园 · 黑熊水池沿',false);poolRim.rotation.x=PI/2;poolRim.scale.set(4.1,2.6,1);poolRim.position.set(poolX,poolY+.05,poolZ);
        for(let k=0;k<10;k++){const a=k*.628,rx=poolX+cos(a)*4.0,rz=poolZ+sin(a)*2.55;const rk=mesh(new T.IcosahedronGeometry(.45+(k%3)*.18,0),lambert({color:k%2?0x8f8b7c:0x9f9987}),'动物园 · 黑熊水池石',false);rk.position.set(rx,ground(rx,rz)+.25,rz);rk.scale.set(1,.7,1);}
      }

      // 双面看板的立柱收进木框，正反两面都能读全正文。
      function zooSign(px,pz,facex,facez,title,lines,w,h){
        const gy=ground(px,pz),grp=new T.Group();grp.position.set(px,gy,pz);grp.rotation.y=Math.atan2(facex-px,facez-pz);scene.add(grp);
        const cw=1024,ch=Math.max(420,Math.round(cw*h/w));const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const zc=cv.getContext('2d');
        Patina.panel(zc,title,'trail');
        zc.fillStyle='#f8e5ae';zc.textAlign='left';zc.font='bold 58px sans-serif';zc.fillText(title,46,81);
        zc.fillStyle='#c7a968';zc.fillRect(42,100,cw-84,3);
        zc.fillStyle='#d8e1cb';zc.font='36px sans-serif';
        const gap=Math.min(72,(ch-160)/Math.max(1,lines.length));
        lines.forEach((ln,j)=>zc.fillText(ln,44,151+j*gap, cw-88));
        const mat=new T.MeshBasicMaterial({map:texture(cv)});
        const board=mesh(Patina.board(T,w,h,.19),mat,'动物园 · 导览牌 · '+title,false,grp);board.position.set(0,h*.5+1.05,0);
        for(const u of [-w*.34,w*.34]){
          const y=ground(px+u*cos(grp.rotation.y),pz-u*sin(grp.rotation.y))-gy-.15;
          const pole=mesh(new T.BoxGeometry(.16,2.25-y,.16),lambert({color:0x5c4a38}),'动物园 · 导览牌柱',false,grp);
          pole.position.set(u,(2.25+y)/2,0);
        }
        return grp;
      }
      // 桥头说明（起点外侧）
      // Put the panel between rail posts (which occupy even stations).
      const bpt=bp[1],bn=nrm[1];
      let bsx=bpt[0]+bn[0]*5.0,bsz=bpt[1]+bn[1]*5.0;
      if(S.trail(bsx,bsz,true)<1.0||!S.walkable(bsx,bsz)){bsx=bpt[0]-bn[0]*5.0;bsz=bpt[1]-bn[1]*5.0}
      zooSign(bsx,bsz,bpt[0],bpt[1],'诺亚方舟 · 观景桥',[
        '单塔斜拉桥 · 步道约 '+zb.metres+' 米 · 桥面以上塔高 '+Math.round(zb.towerHeight/S.scale)+' 米',
        'S 形桥身 · 帐篷式遮阳篷 · 4 顶',
        '桥下猛兽散放区：东北虎 · 非洲狮 · 豹 · 羊',
        '在桥上可俯瞰猛兽在林中穿行。'
      ],3.8,1.9);
      // Read from the west side of the plaza. Keep the main arch and
      // the ticket queue visible when approaching from the station.
      const zs=stations[36];
      zooSign(zs.x-7.8,zs.z+1.4,zs.x,zs.z+9.5,'合肥野生动物园 · 园区导览',[
        '穿过石门向左，沿林间石径走到分岔口。',
        '向北　长颈鹿园　看长颈鹿从高架上取食',
        '向南　松鼠猴园　沿步道走到木栏边看索桥',
        '向西　百鸟园　沿水边找黑天鹅与白鹈鹕',
        '诺亚方舟观景桥　从高处俯瞰猛兽区',
        '请在护栏外观察，保持安静，请勿投喂。'
      ],4.14,2.35);
    }
    // 5.0 百鸟园扩展：官方介绍是「40 种 200 余只」，由天鹅湖、湿地区、
    // 山林和上方笼养区组成。网棚/水池已在 Foothills5 放大到 30×26 / 17×15 m；
    // 这里补池中假山、廊桥、池亭、栖枝、小窝、游禽与飞鸟。
    {
      const st=stations[41],cx=st.x,cz=st.z-26,wy=st.H-.23;
      const pond=new T.Group();
      const rockA=lambert({color:0x8f8e80}),rockB=lambert({color:0x777a6f}),rockC=lambert({color:0xa39e8b});
      const woodA=lambert({color:0x6f5238}),woodB=lambert({color:0x98774e}),roofA=lambert({color:0x4c5b50}),roofB=lambert({color:0x73806e});
      // 池西北的假山：多块叠石从水里长出来，岸上一段小石坡。
      for(const [dx,dz,rx,hh,rz,ry] of [[-4,-11,3.5,2.4,2.7,.4],[-7,-10,2.4,1.6,2.1,1.2],[-2,-12,2.0,1.4,1.8,2.0],[-6,-12,1.9,1.2,1.7,2.4],[-1,-9,1.4,1.0,1.3,3.2],[1,-11,1.1,.8,1.0,2.8]]){
        const r=new T.Mesh(new T.DodecahedronGeometry(1,0),[-1,1,2][Math.round(dx)%3+1]?rockA:rockB);
        r.name='百鸟园 · 池中假山';r.position.set(cx+dx,wy+hh*.28,cz+dz);r.scale.set(rx,hh,rz);r.rotation.set(.2*dx,ry,ry*.6);pond.add(r);
      }
      // 池心小岛 + 亭。
      const ix=cx+6,iz=cz+4;
      const isle=mesh(new T.CylinderGeometry(2.5,2.9,.28,18),lambert({color:0x81955f}),'百鸟园 · 池心岛',false,pond);isle.position.set(ix,wy+.17,iz);
      const rim=mesh(new T.TorusGeometry(2.55,.16,5,20),rockA,'百鸟园 · 池心岛沿',false,pond);rim.rotation.x=PI/2;rim.position.set(ix,wy+.29,iz);
      const pavY=wy+.33;
      for(const [dx,dz] of [[-1.05,-1.05],[1.05,-1.05],[-1.05,1.05],[1.05,1.05]]){
        const p=mesh(new T.CylinderGeometry(.075,.085,2.25,6),woodA,'百鸟园 · 池亭柱',false,pond);p.position.set(ix+dx,pavY+1.125,iz+dz);
      }
      const pavRoof=new T.Mesh(new T.ConeGeometry(2.1,.85,6),lambert({color:0x4f5f52}));pavRoof.name='百鸟园 · 池中亭';pavRoof.position.set(ix,pavY+2.65,iz);pond.add(pavRoof);
      // 夏木塘上有名的池中廊桥：小屋脊、木栏、四对廊柱。
      const bx0=ix+2.0,bx1=cx+17.0,bw=bx1-bx0,bxm=(bx0+bx1)/2,bz=iz;
      const deckY=wy+.22;
      for(const f of [-1,1]){
        mesh(new T.BoxGeometry(bw,.21,.16),woodA,'百鸟园 · 廊桥 · 纵梁',false,pond)
          .position.set(bxm,deckY-.19,bz+f*.91);
        for(const k of [-.36,0,.36])
          mesh(new T.CylinderGeometry(.12,.14,.81,7),woodA,'百鸟园 · 廊桥 · 木桩',false,pond)
            .position.set(bxm+k*bw,deckY-.59,bz+f*.91);
      }
      mesh(new T.BoxGeometry(bw,.2,2.25),woodB,'百鸟园 · 廊桥 · 桥板',false,pond).position.set(bxm,deckY,bz);
      for(const zz of [-1.08,1.08]){
        mesh(new T.BoxGeometry(bw,.11,.1),woodA,'百鸟园 · 廊桥 · 木栏',false,pond).position.set(bxm,deckY+.72,bz+zz);
        for(const k of [-1,1])mesh(new T.BoxGeometry(.12,.72,.12),woodA,'百鸟园 · 廊桥 · 栏柱',false,pond).position.set(bxm+k*(bw/2-.08),deckY+.38,bz+zz);
      }
      for(const k of [-.36,0,.36]){
        for(const zz of [-.95,.95]){
          const p=mesh(new T.CylinderGeometry(.075,.09,2.25,6),woodA,'百鸟园 · 廊桥 · 廊柱',false,pond);p.position.set(bxm+k*bw,deckY+1.1,bz+zz);
        }
      }
      for(const sd of [-1,1]){
        const rs=mesh(new T.BoxGeometry(bw+.8,.16,1.45),roofA,'百鸟园 · 廊桥 · 瓦顶',false,pond);
        rs.position.set(bxm,deckY+2.55,bz+sd*.66);rs.rotation.x=sd*.38;
        const eave=mesh(new T.BoxGeometry(bw+1.0,.08,.13),woodA,'百鸟园 · 廊桥 · 檐口',false,pond);eave.position.set(bxm,deckY+2.29,bz+sd*1.28);
      }
      mesh(new T.BoxGeometry(bw+1.0,.16,.24),roofB,'百鸟园 · 廊桥 · 屋脊',false,pond).position.set(bxm,deckY+2.84,bz);

      // Small helper: woven nest with eggs.
      const straw=lambert({color:0xb59a63});
      function nest(x,y,z,s=.21){
        y+=.12*s; // bottom of the cup rests on the ridge
        const n=mesh(new T.CylinderGeometry(.34*s,.18*s,.24*s,10,1,true),straw,'百鸟园 · 小窝',false,pond);n.position.set(x,y,z);
        const rimn=mesh(new T.TorusGeometry(.33*s,.055*s,5,12),lambert({color:0x8b6d3f}),'百鸟园 · 窝沿',false,pond);rimn.rotation.x=PI/2;rimn.position.set(x,y+.12*s,z);
        for(let i=0;i<3;i++){const egg=new T.Mesh(new T.SphereGeometry(.062*s,8,6),lambert({color:0xf0e7d1}));egg.name='百鸟园 · 蛋';egg.position.set(x+(i-1)*.15*s,y+.096*s,z+(i%2?.08:-.04));egg.scale.set(1,.8,.9);pond.add(egg)}
      }
      nest(bxm+1.2,deckY+2.92,bz);nest(bxm-1.3,deckY+2.92,bz);nest(ix,pavY+3.065,iz);

      // Low-poly birds: small silhouettes but readable colors.
      const white=lambert({color:0xefede2}),dark=lambert({color:0x1e2321}),gold=lambert({color:0xe3a62e}),redcap=lambert({color:0xcf3e2e}),blue=lambert({color:0x326a8b});
      function body(g,mat,sx,sy,sz,x,y,z){const o=new T.Mesh(new T.SphereGeometry(1,9,6),mat);o.name='百鸟园 · 鸟';o.scale.set(sx,sy,sz);o.position.set(x,y,z);g.add(o);return o}
      function bill(g,mat,x,y,z,sx,sy,sz,ry=0){const b=new T.Mesh(new T.ConeGeometry(.5,1,5),mat);b.name='百鸟园 · 鸟喙';b.rotation.z=-PI/2;b.rotation.y=ry;b.position.set(x,y,z);b.scale.set(sx,sy,sz);g.add(b);return b}
      function leg(g,mat,x,y,z,h){const l=mesh(new T.CylinderGeometry(.025,.032,h,5),mat,'百鸟园 · 鸟腿',false,g);l.position.set(x,y,z);return l}
      // Work in metres, scaling all joints about the feet. Scaling
      // individual heights left beaks and toes behind on small birds.
      function wader(kind,x,z,yaw,height){
        const g=new T.Group();g.position.set(x,ground(x,z),z);g.rotation.y=yaw;pond.add(g);
        g.scale.setScalar(height/(kind==='crane'?2.17:2.06));
        const coat=white;
        body(g,coat,.38,.25,.24,0,1.05,0);
        // S neck: 3 tapered segments
        const neck=mesh(new T.CylinderGeometry(.055,.075,.58,6),coat,'百鸟园 · 鸟颈',false,g);neck.position.set(.02,1.42,.02);neck.rotation.z=-.3;
        const neck2=mesh(new T.CylinderGeometry(.048,.06,.4,6),coat,'百鸟园 · 鸟颈',false,g);neck2.position.set(.17,1.72,.03);neck2.rotation.z=.45;
        body(g,coat,.12,.12,.12,.29,1.94,0);
        bill(g,gold,.46,1.92,0,.07,.32,.08);
        // use wading legs without shadows
        const lm=kind==='egret'?dark:lambert({color:0x242622});
        for(const zz of [-.1,.1]){const l=mesh(new T.CylinderGeometry(.024,.03,.95,5),lm,'百鸟园 · 鸟腿',false,g);l.position.set(0,.47,zz)}
        if(kind==='crane'){const cap=new T.Mesh(new T.SphereGeometry(.1,8,6),redcap);cap.name='百鸟园 · 丹顶鹤红顶';cap.position.set(.29,2.07,0);g.add(cap);body(g,dark,.1,.16,.12,.07,1.35,0)}
        if(kind==='stork'||kind==='crane'){ // black wing tips
          const wt=body(g,dark,.28,.08,.19,-.08,1.14,0);wt.position.z=.13;
        }
        return g;
      }
      function swimmer(kind,x,z,yaw,s=1){
        const g=new T.Group();g.position.set(x,wy,z);g.rotation.y=yaw;pond.add(g);
        const coat=kind==='blackswan'?dark:white;
        if(kind==='mandarin'){
          body(g,coat,.54*s,.26*s,.32*s,0,.16*s,0);
          body(g,dark,.26*s,.3*s,.24*s,.34*s,.31*s,0);
          body(g,blue,.18*s,.17*s,.17*s,.43*s,.51*s,0);
          for(const f of [-1,1]){
            const fan=body(g,gold,.19*s,.18*s,.055*s,-.23*s,.39*s,f*.18*s);
            fan.rotation.z=-.52;
            body(g,redcap,.21*s,.09*s,.067*s,.32*s,.43*s,f*.156*s);
            body(g,white,.12*s,.036*s,.037*s,.48*s,.55*s,f*.139*s);
            body(g,dark,.025*s,.025*s,.022*s,.497*s,.55*s,f*.173*s);
          }
          bill(g,redcap,.67*s,.485*s,0,.08*s,.25*s,.13*s);
          return g;
        }
        body(g,coat,.78*s,.37*s,.48*s,0,.22*s,0);
        if(kind==='blackswan'||kind==='swan'){
          const pts=[[.53*s,.45*s,0],[.7*s,.78*s,0],[.7*s,1.1*s,0],[.58*s,1.35*s,0],[.72*s,1.42*s,0]];
          const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
          const nk=new T.Mesh(new T.TubeGeometry(curve,8,.07*s,5),coat);nk.name='百鸟园 · 黑天鹅颈';g.add(nk);
          body(g,coat,.14*s,.16*s,.14*s,.73*s,1.45*s,0);
          bill(g,kind==='blackswan'?redcap:gold,.9*s,1.4*s,0,.12*s,.22*s,.15*s);
        }else if(kind==='pelican'){
          const nk=mesh(new T.CylinderGeometry(.07*s,.11*s,.6*s,6),coat,'百鸟园 · 鹈鹕颈',false,g);nk.position.set(.55*s,.85*s,0);nk.rotation.z=-.35;
          body(g,coat,.17*s,.16*s,.16*s,.7*s,1.15*s,0);
          const pouch=body(g,gold,.48*s,.16*s,.16*s,1.02*s,1.02*s,0);pouch.rotation.z=-.12;
          bill(g,lambert({color:0xdb8f30}),1.4*s,1.02*s,0,.13*s,.78*s,.16*s);
        }
        return g;
      }
      // 黑天鹅、疣鼻天鹅、白鹈鹕、鸳鸯；小白鹭与丹顶鹤在岸边。
      // Divide visible side lengths by the sculpted bill-to-tail span.
      swimmer('blackswan',cx-8,cz-5,.3,1.16/1.79);
      swimmer('swan',cx-1,cz-4,-.5,1.30/1.79);
      swimmer('pelican',cx-9,cz+7,2.6,1.20/2.57);
      swimmer('mandarin',cx+1,cz+9,-.2,.39/1.335);
      wader('egret',cx-17.5,cz-2.4,1.1,.56);
      wader('egret',cx+10,cz+15.2,2.5,.53);
      wader('crane',cx+13.5,cz-10,-.7,1.45);
      // 栖在廊桥屋脊/栏杆上的小鸟 + 小窝
      function percher(x,y,z,yaw,coat,sc=.22){
        const g=new T.Group();g.position.set(x,y,z);g.rotation.y=yaw;pond.add(g);
        body(g,coat,.15*sc,.12*sc,.11*sc,0,.12*sc,0);body(g,coat,.07*sc,.07*sc,.07*sc,.14*sc,.23*sc,0);bill(g,gold,.23*sc,.22*sc,0,.025*sc,.15*sc,.03*sc);
        const tail=mesh(new T.BoxGeometry(.24*sc,.035*sc,.07*sc),coat,'百鸟园 · 尾羽',false,g);tail.position.set(-.19*sc,.15*sc,0);
      }
      percher(bxm-2.6,deckY+2.92,bz,1.4,white);percher(bxm+.2,deckY+2.33,bz-1.28,2.1,blue);percher(bxm+2.1,deckY+.775,bz+1.08,-1.1,white);percher(ix-1.05,pavY+2.585,iz,1.6,white);

      // Static, opaque pond ornaments share vertex colours. This avoids
      // separate submissions for every egg, column and silhouette. Keep
      // live birds, the sign and the flock out of this batch.
      bakePaint(pond,'百鸟园 · 岛亭与廊桥');
      // 飞鸟群：10 只绕网棚盘旋，翅膀会扇动，位置也随时间变化。
      // The model faces +X, with wings spreading along Z. Orbit along
      // the ellipse tangent and lower the widest loops below the net.
      const count=10,plumage=lambert({}),pose=new T.Object3D(),flock=[];
      function batch(shape,name,n){
        const m=new T.InstancedMesh(shape,plumage,n);m.name='百鸟园 · '+name;
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        m.boundingSphere=new T.Sphere(new T.Vector3(cx,wy+12,cz),29);
        scene.add(m);return m;
      }
      const bodies=batch(new T.SphereGeometry(1,8,5),'飞鸟',count);
      const heads=batch(new T.SphereGeometry(.09,6,5),'飞鸟头',count);
      const wings=batch(new T.BoxGeometry(.28,.035,.74),'飞鸟翼',count*2);
      for(let i=0;i<count;i++){
        const color=i%8===4?new T.Color(0xe5d7ac):(i%8===2||i%8===6?dark:white).color;
        bodies.setColorAt(i,color);heads.setColorAt(i,color);
        wings.setColorAt(i*2,color);wings.setColorAt(i*2+1,color);
        // Nested circuits and two flight levels keep passing pairs apart
        // even when the faster bird laps its neighbour. The outermost
        // wing still clears the curved net at the top of the glide.
        const lane=i%5,rx=11+lane*3.5,rz=9+lane*2.25;
        const roof=18*Math.sqrt(1-Math.max((rx+1)/30,(rz+1)/26)**2);
        const size=.60+.045*lane;
        flock.push({phase:i*1.37,speed:.28+(i%4)*.045,rx,rz,
          h:wy+min(9+lane*2.8,roof+2.4)-(i<5?2.9:0),
          size,beat:2.72/size*(1+.037*sin(i*2.37)),period:7+i%3,off:i*.47});
      }
      const prevTick=districtTick;
      districtTick=(lx,lz,t)=>{
        prevTick(lx,lz,t);
        const show=hypot(lx+S.zooDx-cx,lz+S.zooDz-cz)<175;
        bodies.visible=heads.visible=wings.visible=show;
        if(!show)return;
        for(let i=0;i<count;i++){
          const f=flock[i],a=f.phase+t*f.speed,y=f.h+sin(t*.8+f.phase)*.8;
          const x=cx+cos(a)*f.rx,z=cz+sin(a)*f.rz,angle=Math.atan2(-cos(a)*f.rz,-sin(a)*f.rx);
          const size=f.size;
          pose.position.set(x,y,z);pose.rotation.set(0,angle,0,'YXZ');pose.scale.set(.304,.088,.088).multiplyScalar(size);
          pose.updateMatrix();bodies.setMatrixAt(i,pose.matrix);
          pose.position.set(x+.25*size*cos(angle),y,z-.25*size*sin(angle));pose.scale.setScalar(size);
          pose.updateMatrix();heads.setMatrixAt(i,pose.matrix);
          // Short glides between bouts, without changing the orbit.
          const cycles=t*f.beat+f.off;
          const power=min(1,max(0,abs(cycles%f.period-2)-.54));
          const flap=sin(cycles*2*PI)*.48*power+.09*(1-power);
          for(let j=0;j<2;j++){
            const side=j*2-1,w=side*.37*size*cos(flap);
            pose.position.set(x+w*sin(angle),y+.37*size*sin(flap),z+w*cos(angle));
            pose.rotation.x=-side*flap;pose.updateMatrix();wings.setMatrixAt(i*2+j,pose.matrix);
          }
        }
        bodies.instanceMatrix.needsUpdate=heads.instanceMatrix.needsUpdate=wings.instanceMatrix.needsUpdate=true;
      };
      // Species guide at the south entrance.
      const birdC=document.createElement('canvas');birdC.width=1024;birdC.height=640;const bq=birdC.getContext('2d');
      Patina.panel(bq,'百鸟园','trail');
      bq.fillStyle='#f8e5ae';bq.font='bold 56px sans-serif';bq.fillText('百鸟园 · 天网鸟园',44,78);bq.fillStyle='#c7a968';bq.fillRect(42,98,940,3);
      bq.fillStyle='#d6e2cf';bq.font='38px sans-serif';
      ['先看水面，再抬头看看树梢。','水禽　黑天鹅 · 疣鼻天鹅 · 鸳鸯 · 白鹈鹕','涉禽　小白鹭 · 丹顶鹤','岸边的石头、芦苇和树枝都是观察的好地方。','请留在步道上，安静拍摄，请勿投喂。'].forEach((ln,i)=>bq.fillText(ln,44,162+i*90,914));
      const bmat=new T.MeshBasicMaterial({map:texture(birdC)});
      // Keep the reading bay to one side of the cage entrance. Each
      // post follows the slope up to the same rail at the back of the sign.
      const bx=cx+6.55,bz0=cz+27.8,base=ground(bx,bz0);
      const bsign=mesh(Patina.board(T,4,2.5,.2),bmat,'百鸟园 · 物种导览牌',false);
      bsign.position.set(bx,base+2,bz0);
      for(const dx of [-1.48,1.48]){
        const floor=ground(bx+dx,bz0-.16),height=base+2.89-floor;
        const p=mesh(new T.BoxGeometry(.16,height+.12,.16),woodA,'百鸟园 · 导览牌柱',false);
        p.position.set(bx+dx,floor+height*.5-.06,bz0-.16);
        obstacles.push({x:p.position.x,z:p.position.z,r:.15});
      }
    }
    // 5.0 scenic polish: summit square, bridge lookouts/interpretation, zoo
    // peacock garden + info boards, and light trailside flowers. Kept off the
    // mapped trails; no height/grid or route changes.
    Dashu5Polish.build({T,scene,bakePaint,night,season,texture,mesh,lambert,ground,S,stations,obstacles,bush,walkPaths,hardscape,terrainAt,lensSamples});
    yield 83;
    // 全山定位：其余还没有站牌的站，各立一块小木牌（站名 + 海拔）。
    // 西扩、山门、开福寺、动物园已有设计过的牌，不重复；6 个登山路标站沿用原路标。
    {
      const have=new Set([5,15,19,21,22,23,24,25,26,27,28,33,34,35,36,41,42,43]);
      const postMat=lambert({color:0x5b4735}),plateMat=new T.MeshBasicMaterial();
      for(let i=0;i<stations.length;i++){
        const st=stations[i];if(have.has(i)||st.ascent)continue;
        // 环形搜索最近的真正路肩：离所有车行道≥1 m、可走、避树避牌，
        // 找不到就不立，绝不回落到车道中心。
        let sx=null,sz=null;
        for(let d=3;d<=40&&sx===null;d+=1.5){
          for(let a=0;a<48;a++){
            const ang=a*PI/24,xx=st.x+cos(ang)*d,zz=st.z+sin(ang)*d;
            if(S.trail(xx,zz,true)<1.0||!S.walkable(xx,zz)||S.board(xx,zz))continue;
            if(obstacles.some(o=>hypot(o.x-xx,o.z-zz)<o.r+.65))continue;
            sx=xx;sz=zz;break;
          }
        }
        if(sx===null)continue;
        const gy=ground(sx,sz),g=new T.Group();g.position.set(sx,gy,sz);g.rotation.y=Math.atan2(st.x-sx,st.z-sz);scene.add(g);
        for(const px of [-.61,.61])signLeg(g,px,.09,1.28,postMat,'站点牌 · '+st.name+' · 柱');
        const c=document.createElement('canvas');c.width=512;c.height=196;const q=c.getContext('2d');
        Patina.sign(q,st.name,'trail','海拔 '+(st.H/S.scale).toFixed(1)+' m');
        const b=mesh(Patina.board(T,1.5,.575,.108),new T.MeshBasicMaterial({map:texture(c)}),'站点牌 · '+st.name,false,g);b.position.set(0,1.34,0);
      }
    }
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
    const bracken=lambert({map:texture(fernSheet),side:T.DoubleSide,alphaTest:.38,emissive:night?0x182107:0x274125});
    if(night)bracken.onBeforeCompile=cliff.onBeforeCompile=rails.onBeforeCompile=woodlandAir;
    for(const {rail,stone,fern} of banks.values()){
      for(const part of [instances(rail,beam,rails,'登山木栏',true),
          instances(stone,ico,cliff,'坡岸碎岩',true),instances(fern,plane,bracken,'林下蕨丛')]){
        if(part){part.computeBoundingBox();bankTiles.push(part)}
      }
    }
    banks.clear();
    // Face the incoming walk, beyond the far kerb and outside the loop.
    // Both directions stay readable from the apron without a HUD overlay.
    {
      const x=423.1,z=-796.3,y=ground(x,z),yaw=1.13;
      const board=document.createElement('canvas');board.width=512;board.height=144;
      Patina.sign(board.getContext('2d'),'← 登山道    环山路 →','trail','',49);
      for(const d of [-.72,.72])box(x+d*cos(yaw),y+.68,z-d*sin(yaw),.105,1.85,.105,0x53402e,yaw);
      box(x,y+1.64,z,2.34,.69,.107,0x80664c,yaw);
      const face=mesh(new T.PlaneGeometry(2.24,.63),new T.MeshBasicMaterial({map:texture(board)}),'站点牌 · 北门岔口');
      face.position.set(x+.06*sin(yaw),y+1.64,z+.06*cos(yaw));face.rotation.y=yaw;
      for(const d of [-.72,.72])obstacles.push({x:x+d*cos(yaw),z:z-d*sin(yaw),r:.08});
    }
    // Sign heights use the playable summit datum. Keep signs clear of
    // intersecting roads, railings, the view up the steps and bike parking.
    for(const st of stations){
      if(!st.ascent)continue;
      const c=cos(st.yaw),s=sin(st.yaw);
      marker:for(const d of [7,9,11,14,17,21]){
        for(const r of [-2.38,2.38]){
          const x=st.x+s*d+c*r,z=st.z-c*d+s*r;
          if(S.trail(x,z,true)<.88||obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+.83))continue;
          const y=ground(x,z),rise=Math.round((S.peak-y)/S.scale);
          const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
          const g=canvas.getContext('2d');
          Patina.sign(g,st.ascent+' ↑','trail','距山顶高差 '+rise+' 米',72);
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
    const trunk=lambert({map:bark}),branches=lambert({map:bark}),tips=leaves.clone();
    tips.onBeforeCompile=foliageShader;
    trunk.onBeforeCompile=branches.onBeforeCompile=shader=>{
      woodlandAir(shader);
      // Let only the lit, grazing side of the trunk catch the sky. Bark
      // breaks up the narrow rim without another texture lookup.
      shader.fragmentShader='uniform vec3 airAxis;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 direction=mat3(viewMatrix)*airAxis;
        float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        float light=smoothstep(-.068,.48,dot(normal,direction));
        float relief=smoothstep(.008,.21,diffuseColor.r);
        outgoingLight+=${night?'vec3(.019,.036,.039)':'vec3(.32,.204,.071)'}
          *light*(.045+edge*edge)*(.29+.71*relief)*(1.-airLight.w);
        #include <opaque_fragment>`);
    };
    const forest=ForestLOD.create({scene,clusters,ground,mobile,wood:rails,season,seasonKey,treeKey,perchRoots,fronds:bracken,canopy:tips});
    forest.install(leaves,'leaves');
    forest.install(crown,'far');
    forest.install(trunk,'trunk');
    forest.install(branches,'limb');
    if(orchard)forest.install(orchard.material,'orchard');
    if(night)S.trimRoosts(clusters,[...A[8],...A[13]]);
    const regions=new Map();
    for(const a of clusters.values()){
      const id=floor(a.x/512)*32+floor(a.z/512);
      if(!regions.has(id))regions.set(id,[]);
      regions.get(id).push(...a.far);
      if(a.forms)a.forms=new Float32Array(a.forms);
      a.trunks=instances(a.near,cylinder,trunk,'乔木',true);
      if(a.wood){
        const {p,uv,ix,roots}=a.wood;
        const sticks=geometry(p,uv,ix);
        sticks.setAttribute('trunkXZ',new T.Float32BufferAttribute(roots,2));
        sticks.setAttribute('branchOffset',new T.Int16BufferAttribute(a.wood.offsets,3,true));
        a.limbs=mesh(sticks,branches,'栖枝',true);
        a.wood=null;
      }
      // Resolve after night-time pruning so branch-tip sprays cannot lose
      // their parent index. Only the two root coordinates vary per instance.
      if(a.leaves.length){
        const roots=new Float32Array(2*a.leaves.length);
        for(let i=0;i<a.leaves.length;i++){
          const fan=a.leaves[i];
          roots[2*i]=fan[9]??fan[0];roots[2*i+1]=fan[10]??fan[2];
        }
        const foliage=bough.clone();
        foliage.setAttribute('trunkXZ',new T.InstancedBufferAttribute(roots,2));
        a.cards=instances(a.leaves,foliage,leaves,'林冠');
      }

      a.parts=[a.trunks,a.limbs,a.cards].filter(Boolean);
      for(const m of a.parts)m.visible=false;
      a.near=a.leaves=a.far=null;
    }
    for(const list of regions.values())instances(list,plane,crown,'远林');
    const lavaMaterial=lambert({map:basalt,emissive:0x232327});
    // Only the upward faces collect snow. Reuse the basalt grain to break
    // the snow line, without another texture read or shell of geometry.
    if(winter)lavaMaterial.onBeforeCompile=shader=>{
      const v='varying float snowCover;\n';
      shader.vertexShader=v+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float up=dot(normalize(transformedNormal),viewMatrix[1].xyz);
        snowCover=up*.26+position.y*.74;`);
      shader.fragmentShader=v+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float powder=smoothstep(.43,.79,snowCover+clamp(diffuseColor.g*3.1,0.,.29));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.64,.69)*(.81+1.42*diffuseColor.g),powder);`);
    };
    const lava=instances(rocks,ico,lavaMaterial,'火山瀑',true)||{visible:false};
    instances(boxes,new T.BoxGeometry(),lambert({}),'山麓建筑',true);
    const fish=[];
    const addSchool=(cx,cz,line)=>{
      for(let i=0;i<25;i++)fish.push({cx,cz,line,r:1+random()*3,flat:.66,a:i*2.16,
        w:.09+random()*.14,size:.17+.19*random(),bob:i,color:i%3?0x5b7462:0xc88454});
    };
    for(const l of [S.lake,...S.lakes.filter(x=>x!==S.lake).slice(0,2)])addSchool(l.x,l.z,l.y);
    const school=Fishing.school(scene,fish,S.lake.y);
    // The same leaves provide cover points for moorhens in night mode.
    const pads=[];const TL=S.lake;
    if(!winter){
      const shape=new T.CircleGeometry(1,12,.28,5.79).rotateX(-PI/2);
      const leaves=new T.InstancedMesh(shape,lambert({color:0xffffff,side:T.DoubleSide}),96);
      const dummy=new T.Object3D();
      for(let i=0;i<96;i++){
        const a=i*2.39996,e=TL.edge(a),r=e*(.16+.5*((i*37)%97)/97);
        const x=TL.x+cos(a)*r,z=TL.z+sin(a)*r;
        if(S.basin(x,z)!==S.lake||S.pierAt(x,z))continue;
        const sm=.23+.12*cos(i*13),rot=a;
        dummy.position.set(x,TL.y+.014,z);dummy.rotation.set(.05*sin(a),rot,.04);dummy.scale.setScalar(sm);dummy.updateMatrix();
        leaves.setMatrixAt(pads.length,dummy.matrix);
        leaves.setColorAt(pads.length,new T.Color(i%3===0?0x69984e:i%3===1?0x407346:0x558747));
        pads.push({x,z,s:sm,rot});
      }
      leaves.count=pads.length;scene.add(leaves);
    }
    const fishingWater=(x,z)=>S.basin(x,z)===S.lake&&!S.pierAt(x,z);
    const shoals=Fishing.margins(scene,TL,TL.y,S.lakeD,fishingWater,[0,2.23,4.46]);
    const lakeLife={fishMesh:school.mesh,fish,pads,
      cover:{line:TL.y,wet:(x,z)=>S.basin(x,z)===S.lake&&!S.pierAt(x,z)},
      feeding:{posts:A.water,shoals,wet:fishingWater,line:TL.y}};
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
    // Long views from the temple and summit used to submit hundreds of
    // individual sign legs, flower heads and lamp parts across the valley.
    // Only opt in fixed props. Never hide a moving subject or a ray blocker.
    const smallProps=[],solids=new Set(occluders);
    const ornament=/^(祥云广场 · |西扩 · |站点牌 · |山顶广场 · |观景桥 · |山顶许愿|山顶小卖铺|西入口|入口灯|入口须知|入口长凳|入口垃圾桶|南门石挡墙|南门挡墙|登山路标|环山路 · |桃花岛 · |苇荡渔音 · )/;
    scene.traverse(part=>{
      if(!part.isMesh||part.isInstancedMesh||!part.visible||solids.has(part)||!ornament.test(part.name))return;
      const g=part.geometry;
      if(!g.boundingSphere)g.computeBoundingSphere();
      part.updateWorldMatrix(true,false);
      const {center,radius}=g.boundingSphere.clone().applyMatrix4(part.matrixWorld);
      if(radius<5)smallProps.push({part,center,range:max(300,radius*560)**2});
    });
    const forestLight=woodlandLight({T,scene,S,night,winter,uniforms,canopy});
    const meadow=winter?null:mountainMeadow({T,scene,S,season,night,texture,terrainAt,canopy,seats,hardscape,cloudField:uniforms.cloudField,time:uniforms.time,
      // The north lawn starts just inside the arch. Keep the paved forecourt bare.
      exclude:(x,z)=>(S.entranceYard(x,z)&&
        (abs(x-north.x)>30||abs(z-north.z)>30||
          (z-north.z)*nc-(x-north.x)*ns>-.6-.76*sin(x)))||S.yard(x,z)||S.board(x,z)||southSteps(x,z)<4||
        Foothills5.reserved(x-S.zooDx,z-S.zooDz)||hypot(x+48,z)<27||
        x>228&&x<590&&abs(z-S.lavaZ(x))<12||abs(x-145)<35&&abs(z+1391)<126
    });
    // Paths, terrain, perches and props receive their final local transforms
    // during construction. Keep parent motion, shader wind and LOD switches.
    for(const part of fixtures){
      part.updateMatrix();part.matrixAutoUpdate=false;
      if(part.parent===scene&&!part.children.length)part.matrixWorldAutoUpdate=false;
    }
    fixtures.length=0;
    const localBirds=[...new Set(seats.map(a=>a.id))];
    // Publish the new perch sets together. An older scene can finish disposing later.
    Object.assign(anchors,A);
    // At a road crossing the pedestrian paving may be below another
    // ribbon. Share the complete shoe-contact index with feeding birds.
    pathAt=Trail.pathIndex(T,walkPaths);
    for(const seat of seats)if(seat.spots&&seat.flock){
      for(const spots of seat.fields||[seat.spots])for(const p of spots)
        if(p.soil)p[1]=p.soil(p[0],p[2])+.013;
    }
    // These programs first come into view together on a turn from the gate.
    for(const sample of [...ridge.lensSamples,shoreSample,rushes[0],patches.find(t=>t.part.material===grass)?.part,
        roadTiles.find(t=>t.piece.material===asphalt)?.piece])
      if(sample)lensSamples.push(sample);
    return {terrainAt,walkPaths,pathAt,obstacles,occluders,lakeLife,lensSamples,nests:A.nests,compact:false,localBirds,roost:S.dayFlock(seats,ground),setSplats:()=>0,
      tick(t,camera,reduce,group,output,locked,capture,frame=1){
        this.tend?.(t,camera,group,reduce);
        uniforms.time.value=reduce?0:t;school.update(uniforms.time.value);
        const {x,z,y}=camera.position;
        districtTick(x-S.zooDx,z-S.zooDz,uniforms.time.value);
        templeTick(x,z);
        const altitude=y-ground(x,z);
        treeShadows(x,z);
        for(const part of rushes){
          if(!part.boundingSphere)part.computeBoundingSphere();
          part.visible=camera.position.distanceToSquared(part.boundingSphere.center)<
            (part.boundingSphere.radius+95*max(1,camera.zoom))**2;
        }
        // Fade on the actual lift, including short lenses with little zoom.
        const level=reduce||capture?0:max(0,min(1,(frame-.72)*4,(1.45-camera.zoom)*2.5));
        meadow?.(x,z,altitude,level);
        forestLight(x,z,altitude,level);
        drift?.(x,z,camera.zoom,reduce||capture||altitude>7);
        lava.visible=abs(x-296)<364&&abs(z+280)<324||altitude>45;
        const scenic=max(0,min(1,max(1-hypot(x-stations[20].x,z-stations[20].z)/86,(y-85)/90,(altitude-2)/17,S.court(x,z)&&KaifuPark.clear(...S.campus(x,z),28)?1:0)));
        const far=430+scenic*3570;
        const zoom2=max(1,camera.zoom||1)**2;
        for(const fence of verge){
          const {center,radius}=fence.boundingSphere;
          fence.visible=camera.position.distanceToSquared(center)<(radius+min(far,185*Math.sqrt(zoom2)))**2;
        }
        for(const {part,center,range} of smallProps)
          part.visible=camera.position.distanceToSquared(center)<min(far*far,range*zoom2);
        if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix()}
        scene.fog.density=(night?.0068:.0047)*(1-scenic)+(night?.00068:.00067)*scenic;
        const bird=group?.find(b=>b.visible&&(locked==null?b.afSubject:b.key===locked));
        forest.update(camera,altitude,bird,capture||(typeof Pursuit!=='undefined'&&Pursuit.bursting));
        // Fine geometry is occluded by the forest from the path. Tower
        // views and elevated cameras still see all the way to the horizon.
        const reach=altitude>8||y>255?Infinity:300;
        for(const {piece,box} of roadTiles)piece.visible=box.distanceToPoint(camera.position)<reach;
        for(const m of bankTiles)m.visible=altitude<42&&m.boundingBox.distanceToPoint(camera.position)<(m.material===bracken?50:106);
        for(const a of patches)a.part.visible=(x-a.x)**2+(z-a.z)**2<325**2;
      },
      dispose(){ridge.dispose();owned.forEach(t=>t.dispose());if(anchors.tree===A.tree)for(const k of Object.keys(A))delete anchors[k]}};
  }
  return {assemble};
})();
