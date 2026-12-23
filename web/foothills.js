// North approach, west hillside and southwest zoo. All distances are in game metres.
const Foothills=(()=>{
  const {abs,hypot,sin,cos,PI,min,max}=Math;
  const stream=z=>157+1.45*sin((z+1090)*.075);
  const bridges=[-1040,-965,-897];
  const bridge=z=>bridges.some(v=>abs(v-z)<2);
  const pool=(x,z)=>hypot((x+554)/10,(z-508)/9);
  const channel=(x,z)=>z< -853&&z> -1090&&abs(x-stream(z))<2.38;
  const street=[0,-416],zoo=[-285,604],ridge=[-273,-120];
  // Zoo geometry, station pins, habitat and collision checks share this origin.
  const zooPoint=(x,z)=>[x+zoo[0],z+zoo[1]];
  // Move whole exhibits as rigid groups. Do not scale animals, rails or visitors.
  const giraffeOrigin=[-415,577],monkeyOrigin=[-308,416];
  const savanna=(x,z)=>[x+giraffeOrigin[0],z+giraffeOrigin[1]];
  const primate=(x,z)=>[x+monkeyOrigin[0],z+monkeyOrigin[1]];
  const inSavanna=(x,z)=>x>-627&&x< -598&&z>492&&z<538;
  const [gx,gz]=savanna(-612,515),[mx,mz]=primate(-520,507);
  const reserved=(x,z)=>abs(x-gx)<22&&abs(z-gz)<29||abs(x-mx)<19&&abs(z-mz)<18||
    x>107&&x<186&&z< -1256||x>zoo[0]-648&&x<zoo[0]-502&&z>zoo[1]+468&&z<zoo[1]+604||
    x>zoo[0]-701&&x<zoo[0]-539&&z>zoo[1]+592&&z<zoo[1]+651||
    abs(x+818)<21&&abs(z+360)<17||abs(x+975)<14&&abs(z+434)<14;
  function grade(x,z,h){
    // Limit the fall on approaches without flattening the rest of the hill.
    if(z< -1213&&x>12&&x<277){
      z-=street[1];
      const d=hypot(max(0,abs(x-145)-37),max(0,z+838));
      h=max(h,24-.34*d);
      if(z< -848&&x>149&&x<165){
        const q=min(z+1092,-851-z,3.5-abs(x-stream(z)));
        if(q>0)h-=min(1.1,q*.9);
      }
    }
    else if(x<zoo[0]-300&&z>zoo[1]+255){
      const exhibits=min(hypot(max(0,abs(x-gx)-22),max(0,abs(z-gz)-30)),
        hypot(max(0,abs(x-mx)-21),max(0,abs(z-mz)-19)));
      x-=zoo[0];z-=zoo[1];
      const d=min(hypot(max(0,abs(x+573)-76),max(0,abs(z-536)-69)),
        hypot(max(0,abs(x+619)-84),max(0,abs(z-623)-38)));
      // Feather the edge of the monkey grove into the slope above South Lake.
      const pad=min(d,exhibits),blend=min(1,(z-255)/24,(-300-x)/24);
      h+=(max(37-pad*.28,min(37+pad*.28,h))-h)*blend*blend*(3-2*blend);
      if(abs(x+554)<13&&abs(z-508)<12)h-=min(1.2,max(0,1.1-pool(x,z))*7);
    }
    // Blend back into the natural slope past the bridge approaches.
    // The former 70 m crop left a nine-metre step on the summit road.
    else if(abs(x+818)<230&&abs(z+360)<230){
      x-=ridge[0];z-=ridge[1];
      const rise=max(0,hypot(x+545,z+240)-14)*.35;
      h=max(98-rise,min(98+rise,h));
      if(abs(x+545)<3&&abs(z+240)<11)h-=min(2.6,3-abs(x+545),11-abs(z+240));
    }
    return h;
  }
  function blocked(x,z){
    if(z< -1258){
      z-=street[1];
      if(channel(x,z)&&!bridge(z))return true;
      if(x>=124&&x<138&&z>=-1088&&z< -856&&abs((z+1088)%29-13)<12.5)return true;
    }
    if(MonkeyPark.inside(x-monkeyOrigin[0],z-monkeyOrigin[1])||
       inSavanna(x-giraffeOrigin[0],z-giraffeOrigin[1]))return true;
    if(z>zoo[1]+452&&x<zoo[0]-475){
      x-=zoo[0];z-=zoo[1];
      if(x> -566&&x< -542&&z>498&&z<518&&pool(x,z)<1.015)return true;
    }
    x-=ridge[0];z-=ridge[1];
    return abs(x+545)<3&&abs(z+240)<11&&abs(z+240-.37*(x+545))>2.1;
  }
  const deck=(x,z)=>z< -1266?bridge(z-street[1])&&abs(x-stream(z-street[1]))<=3.8:
    abs(x+818)<6.5&&abs(z+360)<4.3&&
    abs((x+818)*cos(.35)+(z+360)*sin(.35))<=6&&
    abs((z+360)*cos(.35)-(x+818)*sin(.35))<=2.2;
  function chart(g,px,pz,s){
    g.fillStyle='#d79a68';
    for(let j=0;j<8;j++)g.fillRect(px(122),pz(-1504+j*29),s*17,s*22);
    g.fillStyle='#c8b99b';g.fillRect(px(zoo[0]-598),pz(zoo[1]+596),56*s,52*s);
    g.fillStyle='#878c88';g.fillRect(px(zoo[0]-697),pz(zoo[1]+600),72*s,42*s);
    g.fillStyle='#275b51';g.fillRect(px(zoo[0]-644),pz(zoo[1]+468),145*s,133*s);
    g.fillStyle='#c18c54';g.fillRect(px(monkeyOrigin[0]-533),pz(monkeyOrigin[1]+494),27*s,26*s);
    g.fillRect(px(giraffeOrigin[0]-627),pz(giraffeOrigin[1]+492),29*s,46*s);
    g.fillStyle='#639abd';g.fillRect(px(154),pz(-1506),3,236*s);
    g.beginPath();g.arc(px(zoo[0]-554),pz(zoo[1]+508),5,0,PI*2);g.fill();
  }
  function build({T,scene,texture,grow,bush,twig,singer,water,obstacles,occluders,seats,night,winter,season}){
    const S=Shushan,world=scene,tree=grow,shrub=bush;
    let dx,dz;
    function place(offset){
      [dx,dz]=offset;
      scene=new T.Group();scene.position.set(dx,0,dz);world.add(scene);scene.updateMatrixWorld();
    }
    place(street);
    const ground=(x,z)=>S.ground(x+dx,z+dz),trail=(x,z,margin)=>S.trail(x+dx,z+dz,margin);
    grow=(x,z,...args)=>tree(x+dx,z+dz,...args);
    bush=(x,y,z,...args)=>shrub(x+dx,y,z+dz,...args);
    let seed=3108;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const boxG=new T.BoxGeometry(),ballG=new T.SphereGeometry(1,10,7),
      poleG=new T.CylinderGeometry(1,1,1,8),rockG=new T.DodecahedronGeometry(1,0);
    const wall=new T.MeshLambertMaterial(),lit=new T.MeshBasicMaterial(),tile=winter?0xd8e2ef:0x323e47;
    // Repeating mortar and staggered joints on masonry and stone paving.
    // Compute in world coordinates so differently scaled instances line up.
    function courses(width,height){
      const material=new T.MeshLambertMaterial();
      material.customProgramCacheKey=()=> 'courses-'+width;
      material.extensions={derivatives:true};
      material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 joint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
          joint=abs(normal.y)>.5?p.xz:vec2(p.x+p.z,p.y);
        `);
        shader.fragmentShader='varying vec2 joint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 q=joint/vec2(${width},${height});
          #if __VERSION__ >= 300 || defined(GL_OES_standard_derivatives)
          float footprint=max(fwidth(q.x),fwidth(q.y));
          #else
          float footprint=clamp(length(vViewPosition)*.005,0.,1.);
          #endif
          q.x+=.5*mod(floor(q.y),2.);
          vec2 dist=.5-abs(fract(q)-.5);
          float shade=fract(dot(floor(q),vec2(.6321,.3415)));
          float edge=1.-smoothstep(.004,.024+footprint,min(dist.x,dist.y));
          diffuseColor.rgb*=1.+(.15*(shade-.5)-.31*edge)*(1.-smoothstep(.07,.75,footprint));
        `);
      };
      return material;
    }
    const brick=courses(.41,.17),pavers=courses(1.12,.5);
    const groups=[],obj=new T.Object3D(),ink=new T.Color();
    let bins=new Map(),location;
    function begin(name,x,z,r){location={name,x:x+dx,z:z+dz,r,parts:[]};groups.push(location);bins=new Map()}
    function put(geo,mat,x,y,z,w,h,d,color,ry=0,rx=0,rz=0){
      const key=geo.id+':'+mat.id;
      if(!bins.has(key))bins.set(key,{geo,mat,items:[]});
      obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz,'YXZ');obj.updateMatrix();
      bins.get(key).items.push([obj.matrix.clone(),color]);
    }
    const box=(...a)=>put(boxG,wall,...a),glow=(...a)=>put(boxG,lit,...a),ball=(...a)=>put(ballG,wall,...a);
    const masonry=(...a)=>put(boxG,brick,...a),pave=(...a)=>put(boxG,pavers,...a);
    const solid=(x,z,r)=>obstacles.push({x:x+dx,z:z+dz,r});
    function rod(a,b,r,color){
      const v=new T.Vector3(...a),u=new T.Vector3(...b),len=u.distanceTo(v);
      const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize()),'YXZ');
      put(poleG,wall,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,color,rot.y,rot.x,rot.z);
    }
    function end(){
      for(const batch of bins.values()){
        const {geo,mat,items}=batch;
        const part=new T.InstancedMesh(geo,mat,items.length);
        items.forEach(([m,color],i)=>{part.setMatrixAt(i,m);part.setColorAt(i,ink.set(color))});
        batch.part=part;part.name=location.name;scene.add(part);location.parts.push(part);
        if((mat===wall||mat===brick)&&geo!==ballG&&geo!==poleG)occluders.push(part);
      }
    }
    // One atlas for the entire set of plaques. The shop names are fictional.
    const paint=document.createElement('canvas');paint.width=2048;paint.height=1024;
    const ctx=paint.getContext('2d'),vertices=[],uv=[],indices=[],atlas=texture(paint);
    let count=0;
    function sign(label,x,y,z,width,height,yaw=0,fg='#ffdfa2',bg='#49291d'){
      if(count>=40)throw new RangeError('Mountain sign atlas full');
      const a=count%5*512,b=Math.floor(count/5)*128;count++;
      const vertical=height>width;
      ctx.save();ctx.scale(.8,1);
      if(bg){
        ctx.fillStyle=bg;ctx.fillRect(a,b,512,128);
        ctx.strokeStyle=fg;ctx.lineWidth=3;ctx.strokeRect(a+10,b+9,492,110);
      }
      ctx.fillStyle=fg;ctx.font='bold 80px "Kaiti SC","STKaiti","Microsoft YaHei",serif';ctx.textAlign='center';ctx.textBaseline='middle';
      if(vertical){
        ctx.fillStyle=fg;ctx.font='bold 88px "Kaiti SC","STKaiti",serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.translate(a,b+64);ctx.rotate(-PI/2);
        for(let j=0;j<label.length;j++)ctx.fillText(label[j],0,512*(j+.5)/label.length,92);
      }else{
        if(!bg){ctx.shadowColor='#381805';ctx.shadowBlur=2;ctx.shadowOffsetY=5;ctx.font='bold 110px "Kaiti SC","STKaiti",serif'}
        ctx.fillText(label,a+256,b+67,464);
      }
      ctx.restore();
      if(location.start===undefined)location.start=indices.length;
      location.length=(location.length||0)+6;
      const i=vertices.length/3;
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        vertices.push(x+dx+(u-.5)*width*cos(yaw),y+(v-.5)*height,z+dz-(u-.5)*width*sin(yaw));
        uv.push((a+3+(vertical?1-v:u)*506)/2560,1-(b+3+(vertical?1-u:1-v)*122)/1024);
      }
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    const ebony=0x44281c,red=0x923323,stone=0x98968c,brass=0xe1ae52;
    function lantern(x,y,z,r=.28){
      put(ballG,lit,x,y,z,r,r*1.22,r,night?0xff5427:0xdb331e);
      for(const f of [-1,1])box(x,y+r*1.13*f,z,r*1.06,.08,r*1.06,brass);
      box(x,y-r*1.65,z,.067,r*.92,.067,0xc12a1a);
      box(x,y+r*1.52,z,.027,r*.92,.027,ebony);
    }
    function roof(x,y,z,w,d,dir=0){
      for(const f of [-1,1]){
        const off=d*.25*f;
        box(x+sin(dir)*off,y,z+cos(dir)*off,w,.24,d*.54,tile,dir,f*.32);
        box(x+sin(dir)*off*2,y-d*.077,z+cos(dir)*off*2,w+.1,.21,.23,0x283037,dir);
      }
      box(x,y+d*.085+.09,z,w+.46,.27,.3,0x394047,dir);
      for(const f of [-1,1])box(x+f*cos(dir)*w*.49,y+d*.085+.27,z-f*sin(dir)*w*.49,1.1,.16,.28,0x3c4246,dir,0,f*.42);
    }
    function bench(x,y,z){
      for(let j=0;j<4;j++)box(x+j*.13,y+.47,z,.12,.08,2,0xa87148);
      for(const f of [-1,1])box(x+.2,y+.22,z+f*.77,.48,.45,.12,0x353d3c);
      for(let j=-1;j<=1;j++)solid(x+.18,z+j*.65,.34);
    }
    // Low granite edging, seasonal colour and ground lights frame the clear lane.
    function flowerBed(x,z,n,w=1.72){
      masonry(x,24.21,z,w,.44,n,0x807970);
      box(x,24.46,z,w+.13,.11,n+.12,0xc8bca4);
      box(x,24.52,z,w-.18,.04,n-.16,0x453628);
      for(let j=0;j<n;j++){
        const v=z-n/2+.5+j;
        bush(x,24.53,v,1.03,3);solid(x,v,w*.5);
        for(let i=0;i<10;i++){
          const u=x+(rand()-.5)*(w-.28);
          put(rockG,wall,u,24.94+rand()*.19,v+rand()-.5,.15,.14,.15,
            winter?0xf3f5fb:i%3===1?0xffc450:j%2?0xdc4c5d:0xff9271,i);
        }
      }
    }
    function pathLamp(x,z){
      solid(x,z,.21);
      box(x,25.62,z,.14,3.24,.14,0x39423f);
      box(x,24.33,z,.35,.66,.35,0x565856);
      glow(x,27.54,z,.37,.68,.37,night?0xffc15a:0xffe2ac);
      for(const f of [-1,1]){
        box(x,27.54+f*.37,z,.54,.09,.54,ebony);
        for(const b of [-1,1])box(x+.19*f,27.54,z+.19*b,.045,.7,.045,ebony);
      }
      box(x,28.02,z,.32,.14,.32,tile);
    }
    begin('半边街 · 北牌楼',145,-1094,240);
    // North-facing grey-brick gateway, three bays with open passages.
    for(const d of [-7.5,-4.1,4.1,7.5]){
      const x=145+d,h=abs(d)<6?8.4:6.6;
      masonry(x,24+h*.5,-1094,1.05,h,1.2,0x707474);solid(x,-1094,.69);
      box(x,24.62,-1094,1.6,1.27,1.73,0x5d6060);
      for(const y of [25.3,28.5,29])box(x,y,-1094,1.36,.18,1.54,0xadb0a7);
      if(abs(d)<6)box(x,27,-1094.63,.54,3.16,.065,red);
    }
    for(const d of [-5.8,0,5.8]){
      const x=145+d,y=d?29.4:31.15,w=d?3.85:9.25;
      masonry(x,y,-1094,w,2.1,1.26,0x777e7b);
      for(const dh of [-1.05,1])box(x,y+dh,-1094,w+.36,.17,1.67,0x434d4e);
      roof(x,y+1.52,-1094,w+.95,2.95);
      for(const f of [-1,1])lantern(x+f*w*.34,y-1.68,-1094.53,.37);
    }
    for(const f of [-1,1]){
      const x=145+4.1*f;
      sign(f<0?'一街涵古韵':'半岭听松风',x,27,-1094.68,.63,3.42,PI,'#ffe093','#8e241d');
      for(let i=0;i<4;i++)box(x,28.46+i*.23,-1094,1.3+i*.44,.12,1.67+i*.12,0x50524e);
      // Wing walls with inset timber lattice and pale stone surrounds.
      for(let j=0;j<2;j++){
        const a=145+f*(10+j*4.55),z=-1093.76;
        masonry(a,25.68,z,4.56,3.45,.63,0x858989);
        box(a,24.29,z,4.56,.58,.88,0x515654);
        roof(a,27.55,z,4.56,1.26);
        box(a,26,z-.35,2.86,1.86,.15,0xc4c1b1);
        box(a,26,z-.45,2.55,1.55,.12,0x323e39);
        for(let i=-3;i<=3;i++)box(a+i*.36,26,z-.55,.055,1.58,.08,0xba9c75);
        for(const dy of [-.46,0,.46])box(a,26+dy,z-.55,2.57,.055,.08,0xba9c75);
        for(let i=-2;i<=2;i++)solid(a+i,z,.54);
        grow(a, -1097-j*2,8+j*3,.21);bush(a,24,-1095,2);
      }
      flowerBed(145+f*5.5,-1101,8,2.25);
      pathLamp(145+f*4.4,-1106);
      bench(145+f*7.21,24,-1102);
      for(let i=0;i<4;i++)bush(145+f*(8.2+i*1.8),24,-1095.8,2.2,3,season===0);
      if(f===1)for(let j=-4;j<=4;j++)box(145+j*.86,32.38,-1094.72,.22,.25,.44,0x383934);
    }
    sign('半 边 街',145,31.16,-1094.68,6.24,1.64,PI,'#ffdc86','#771f16');
    sign('蜀 山 雪 霁',145,31.16,-1093.32,6.24,1.64);
    end();
    begin('半边街 · 石板路与水巷',145,-978,260);
    for(let j=0;j<144;j++){
      const z=-1124+j*2;
      for(const [x,w] of [[141,7],[147,5],[151,3]]){
        pave(x,23.967,z,w,.105,1.99,[0xada79c,0xb8b1a4,0xa9a494,0xb5afa1][j%4]);
      }
      for(const x of [139,150])box(x,24.032,z,.26,.04,2,0x77776b);
    }
    for(let z=-1090;z< -853;z+=2){
      const x=stream(z),a=Math.atan2(stream(z+1)-stream(z-1),2);
      put(boxG,water,x,23.61,z,5,.12,2.18,0xffffff,a);
      for(const f of [-1,1]){
        box(x+f*2.5,23.71,z,.44,.91,2.15,0x696f64,a);
        if(!bridge(z))box(x+f*2.5,24.18,z,.61,.12,2.15,0xb0ad98,a);
      }
    }
    for(const z of bridges){
      const x=stream(z);
      box(x,23.92,z,7.6,.26,4,0xb5ad98);
      for(const f of [-1,1]){
        box(x,24.83,z+1.94*f,7.6,.13,.14,0xb0aca2);
        for(let i=-3;i<=3;i++){box(x+i,24.51,z+1.94*f,.15,1.1,.16,0x9c9a94);solid(x+i,z+1.94*f,.1)}
      }
    }
    const streetTrees=[];
    for(let j=0;j<19;j++){
      const z=-1084+j*12.2;
      if(bridges.some(v=>abs(z-v)<5))continue;
      const tree=grow(151,z,7.5+rand()*3,.19);
      if(!night){
        streetTrees.push(twig(tree,-1.33,.54,-.47),twig(tree,.86,.74,.45));
        if(streetTrees.length===4)singer(29,streetTrees.splice(0),j<4);
      }
      bush(151,24,z,2.2,3,season===0);
      box(151,24.17,z,2,.34,2,0x777670);solid(151,z,1);
      if(j%2===0)bench(150.8,24,z+2.95);
    }
    for(let j=0;j<39;j++){
      const z=-1104+j*6.56;
      if(trail(163,z,true)>2.1&&abs(z+997)>5){
        bush(162,24,z,2.1+rand(),3,season===0);
        if(j%3===0)grow(163,z,6+rand()*3,.16);
      }
      grow(114+rand()*4,z,10+rand()*6,.25);
    }
    for(let j=0;j<75;j++){
      const x=174+rand()*23,z=-1110+rand()*265;
      if(trail(x,z)<3)continue;
      grow(x,z,8+rand()*8,.24);bush(x,ground(x,z),z,2+rand()*3);
    }
    for(const dx of [-2,2])for(const dz of [-2,2]){
      box(167+dx,25.82,-997+dz,.31,3.66,.31,red);solid(167+dx,-997+dz,.23);
    }
    roof(167,27.97,-997,6.4,6.3);roof(167,29.1,-997,4.4,4.1);
    // Open-sided waterside pavilion. Leave the east and west approaches clear.
    pave(167,23.96,-997,5.86,.18,5.86,0xad9d84);
    for(const f of [-1,1]){
      box(167,27.21,-997+f*2,4.85,.31,.35,ebony);
      box(167+2*f,27.21,-997,.35,.31,4.85,ebony);
      box(167,24.51,-997+f*2,4.05,.14,.58,0x844327);
      box(167,24.97,-997+f*2,4.05,.11,.13,red);
      for(let j=-4;j<=4;j++){
        box(167+j*.43,24.56,-997+f*2,.08,.79,.09,ebony);
        box(167+j*.43,26.94,-997+f*2,.08,.39,.09,red);
        box(167+2*f,26.94,-997+j*.43,.09,.39,.08,red);
        solid(167+j*.43,-997+f*2,.22);
      }
      lantern(164.67,26.38,-997+1.7*f,.31);
      for(let j=0;j<6;j++){
        const z=-997+f*(3.9+j*1.23);
        put(rockG,wall,161+.2*sin(j),24.19,z,.84,.4+.57*abs(sin(j)),.94,0x797973,j);
        bush(162,24,z,1.42,3,season===0);
      }
    }
    // A shallow metal relief of the ridge, pines and flying birds facing the park.
    const metal=0x303331;
    masonry(132,25.91,-850,9.8,3.89,.59,0x828686);
    box(132,26,-849.65,9.15,3.16,.19,0xeee6d0);
    roof(132,28.12,-850,10.62,1.66);
    for(let i=-5;i<=5;i++)solid(132+i,-850,.5);
    for(let j=0;j<3;j++){
      const trace=i=>[127.62+i*.217,24.75+(.31+j*.14)*sin(.141*i+j)+.094*cos(.85*i)+.77+1.18*Math.exp(-(((i-25+j*5)/6)**2)),-849.48+j*.019];
      for(let i=0;i<40;i++)rod(trace(i),trace(i+1),.039,[0x6e7366,metal,0x474f49][j]);
    }
    for(const f of [-1,1]){
      const x=132+f*3.7;
      rod([x,24.6,-849.4],[x-f*.34,26.55,-849.4],.075,metal);
      for(let j=0;j<4;j++)ball(x-.14*f*j,25.62+j*.31,-849.4,.75-j*.08,.14,.074,metal);
      for(let j=0;j<3;j++){
        const u=133+j*.76,y=26.96-.22*j;
        rod([u,y,-849.37],[u+.23*f,y+.13,-849.37],.031,metal);
      }
      lantern(132+f*4.24,27.09,-849.13,.27);
    }
    // The last shop and the park share a paved forecourt down to the bike stands.
    for(const f of [-1,1]){
      const forks=[];
      flowerBed(145+f*6,-841,6);
      pathLamp(145+f*4.5,-845);
      bench(145+8.4*f,24,-842);
      for(let j=0;j<4;j++){
        const x=145+f*(11+2.4*j);
        const t=grow(x,-842+f*j,7.4+rand()*4,.26);
        bush(x,24,-842+f*j,2.45);
        if(!night)forks.push(twig(t,-1.27*f,.71,.6*sin(j*2)));
      }
      if(!night)singer(22,forks);
      // Geometric edging in the stone, with a break at the lateral cycle path.
      for(let j=0;j<15;j++){
        const z=-837+2*j;
        if(f>0&&z>-834&&z< -826)continue;
        for(let k=0;k<4;k++)box(145+3.05*f,24.036,z+k*.5,.27,.02,.27,0x77746a,PI/4);
      }
    }
    // Granite bands and small flowering plants on the north gate forecourt.
    for(let j=0;j<15;j++)
      pave(145,24.017,-837+j*2,15.98,.014,2,0xb6aea2);
    for(const f of [-1,1])for(let j=0;j<64;j++){
      const x=145+f*(4.62+j%5*.4),z=-825.56+j*.071;
      put(rockG,wall,x,24.91+.16*sin(j*3),z,.17,.136,.19,winter?0xe4ebef:j%3?0xfabb63:0xec6c67,j);
    }
    sign('半边街 ↑',151,26.5,-845.99,3,.89,0,'#fcead0','#203734');
    sign('北门 ↑',151,26.5,-846.14,3,.89,PI,'#fcead0','#203734');
    box(151,26.5,-846.07,3.1,.98,.12,ebony);
    box(151,25.27,-846,.17,2.63,.17,ebony);solid(151,-846,.16);
    end();
    const shops=['蜀山茶舍','竹里书屋','庐州点心','山野手作','听泉茶馆','林间小铺','青瓦客栈','山门驿站'];
    for(let j=0;j<8;j++){
      const z=-1075+j*29,high=j%3!==1,y=high?31.6:29.05;
      begin('半边街 · '+shops[j],132,z,144);
      box(131,y*.5+12,z,13.6,y-24,24.8,[0xe1d8c5,0xbdbab1,0xdfd6bf][j%3]);
      roof(131,y+.66,z,25.25,15.5,PI/2);
      if(j===0||j===7){
        const f=j===0?-1:1,v=z+12.48*f;
        masonry(131,25.68,v,14.8,3.38,.38,0x878b86);
        box(131,27.41,v,15.1,.17,.7,0x555a53);
        for(const a of [127,131,135]){
          box(a,26,v+f*.21,2.7,1.91,.16,0xdbd6bd);
          box(a,26,v+f*.32,2.43,1.64,.11,0x46504a);
          for(let i=-3;i<=3;i++)box(a+i*.35,26,v+f*.41,.06,1.68,.08,0xc39767);
          for(const dy of [-.52,0,.52])box(a,26+dy,v+f*.41,2.42,.06,.08,0xc39767);
          bush(a,24,v+f*1.5,1.85);
        }
        if(high)for(const x of [128,134]){
          box(x,29.66,v,2.11,2.27,.51,0x39423c);
          for(let i=-2;i<=2;i++)box(x+i*.38,29.66,v+.3*f,.11,2.28,.13,ebony);
        }
      }
      for(const f of [-1,1])for(let k=0;k<3;k++){
        const x=131+(k-1)*4.9,h=y-23+(k===1?1.88:.59);
        box(x,24+h*.5,z+f*12.1,5,h,.57,0xd8d3be);
        box(x,24+h,z+f*12.1,5.15,.24,.78,0x414743);
      }
      box(138.76,28.13,z,3.9,.22,24.8,tile,0,0,-.2);
      box(140.53,27.79,z,.24,.21,24.9,ebony);
      for(let i=-3;i<=3;i++){
        const p=z+i*3.77;
        box(139.89,25.92,p,.27,3.84,.27,red);solid(139.89,p,.19);
        box(139.89,24.24,p,.42,.48,.42,stone);
        if(i<3){
          const t=p+1.89;
          box(137.91,25.72,t,.22,3.37,3.62,ebony);
          put(boxG,night?lit:wall,138.04,25.97,t,.07,2.16,3.35,night?0xffbf68:0x846842);
          for(let k=-3;k<=3;k++)box(138.1,25.95,t+k*.51,.12,2.28,.073,ebony);
          for(let k=-1;k<=1;k++)box(138.1,26.5+k*.48,t,.11,.056,3.38,ebony);
          if(high){
            box(137.91,29.71,t,.13,2.19,3.3,0x553625);
            for(let f=-2;f<=2;f++)box(138.01,29.75,t+f*.59,.12,1.83,.43,night?0xc18743:0x545350);
          }
          if(i%2===0)lantern(140.58,27.11,t,.33);
        }
      }
      // Projecting lattice display bays and low stone planters under the eaves.
      for(const f of [-1,1]){
        const p=z+f*7.54;
        box(138.63,24.27,p,1.04,.54,2.36,0x65584c);
        bush(138.67,24.52,p,.99,3,j%2===0&&!winter);
        box(138.57,26.99,p,1.07,.14,2.86,j%2?0x83502a:0x315949,0,0,-.2);
        box(139.1,26.74,p,.05,.31,2.86,j%2?0xc99554:0x48756d);
        if(j%2===0){
          box(140.4,24.58,p+f*2.1,.14,1.27,.96,ebony,0,0,.18);
          box(140.68,24.58,p+f*2.1,.14,1.27,.96,ebony,0,0,-.18);
          box(140.82,24.66,p+f*2.1,.05,.88,.74,0xe3c798,0,0,-.18);
          solid(140.55,p+f*2.1,.49);
        }
      }
      sign(shops[j],140.72,27.89,z,4.04,.96,PI/2);
      sign(shops[j].slice(-2),140.21,26.92,z-10.9,1.28,.77,PI,'#572717','#ffdb9c');
      end();
    }
    // The southwest entrance and the two visitor circuits share one terrace.
    place(zoo);
    begin('合肥野生动物园 · 藤蔓石门',-570,577,275);
    function rock(x,y,z,w,h,d){
      put(rockG,wall,x,y,z,w,h,d,[0x826957,0xa2886e,0xa99a82,0x776858][floorRand(4)],rand(),rand()*.4,rand()*.25);
    }
    function floorRand(n){return Math.floor(rand()*n)}
    // Keep the sight lines from the arch and the two public paths open.
    for(let j=0;j<360;j++){
      const x=-644+rand()*140,z=472+rand()*128;
      if(z>592||trail(x,z,true)<2.65||abs(x+570)<19&&z>554||hypot(x+554,z-508)<20)continue;
      grow(x,z,7+rand()*9,.15+rand()*.16);
      if(j%3!==1)bush(x,37,z,1.7+rand()*2.1);
    }
    function bed(x,z,length){
      box(x,37.23,z,1.56,.46,length,0x81786b);
      box(x,37.46,z,1.67,.1,length+.1,0xd1c4a5);
      for(let i=0;i<length;i++){
        const v=z-length*.5+i+.5;
        bush(x,37.5,v,1.35,3,season===0);solid(x,v,.8);
        if(!winter)for(let j=0;j<5;j++)
          put(rockG,wall,x+rand()*1.36-.68,38.1+rand()*.35,v+rand()-.5,.16,.15,.16,j%2?0xffc85b:0xf28a61);
      }
    }
    for(const side of [-1,1]){
      bed(-570+side*9,587,8);
      bed(-570+side*6.8,568,8);
      const forks=[];
      for(const z of [566,571,589]){
        const x=-570+side*(z>580?9:6.8);
        const t=grow(x,z,8.7+rand()*2,.18);
        if(!night)forks.push(twig(t,side*1.24,.55,cos(z)*.48));
        box(x-side*1.2,38.55,z,.11,3.1,.11,0x304439);
        put(ballG,lit,x-side*1.2,40.2,z,.23,.32,.23,0xffe8af);
      }
      if(!night)singer(36,forks);
      bench(-570+side*5.2,37,568);
      for(let i=0;i<8;i++)bush(-570+side*(11+i*1.9),37,579,2.1);
    }
    for(const [x,z] of [[-579,561],[-562,562],[-572,549],[-568,551],[-575,548],[-566,547]]){
      if(trail(x,z,true)>2.4){grow(x,z,9+rand()*3,.22);bush(x,37,z,2.7)}
    }
    for(const f of [-1,1]){
      const x=-570+f*7;
      for(let i=0;i<17;i++){
        const y=i*.47;
        rock(x+f*(rand()*2.2-y*.29),37.45+y,577+rand()*1.1,1.45+rand(),1.76,2.3);
      }
      solid(x,577,3.5);solid(x+f*3,577,2.25);
      for(let i=0;i<9;i++)bush(x+rand()*3-1.3,37+rand()*6,579.2,2.45);
      for(let j=0;j<16;j++){
        const u=-570+f*(10+j*1.22);
        box(u,38.06,577,.17,2.12,.17,ebony);solid(u,577,.14);
        for(const y of [37.44,38.32,38.96])box(u,y,577,1.23,.12,.14,0x554833);
      }
      const desk=x+f*7;
      box(desk,38.75,582,6.1,3.5,3.3,0xb1a388);
      box(desk,40.65,582,7.15,.4,4.7,0x40584a);
      for(let j=-1;j<=1;j++){
        box(desk+j*1.8,38.74,583.72,1.56,1.66,.1,0x25403f);
        solid(desk+j*1.8,582,1.92);
      }
      box(desk,37.93,583.91,5.9,.18,.52,0x69513e);
      sign(f===1?'游客服务':'售票处',desk,40.05,583.84,4.3,.79,0,'#fde6a3','#284033');
    }
    for(let i=-8;i<=8;i++){
      rock(-570+i,44.77-.018*i*i,577,1.85,1.85+rand()*.77,2.47);
      bush(-570+i,46.03-.017*i*i,578,2.1+rand()*.9);
    }
    // Red lettering follows a broad dressed face in the rock, beneath hanging vines.
    for(let i=-7;i<=7;i++){
      const y=44.5-.015*i*i;
      put(rockG,wall,-570+i,y,578.1,1.86,1.94,1.54,0xb89e7d,i*.35);
      if(abs(i)>4||i%2===0){
        for(let j=0;j<(abs(i)>4?8:3);j++){
          const u=-570+i+.27*sin(j+i);
          bush(u,46.34-.36*j-.012*i*i,579.43,.83);
        }
      }
    }
    sign('合肥野生动物园',-570,44.58,579.84,11.86,2.13,0,'#d43120',null);
    for(const f of [-1,1]){
      const x=-570+f*14;
      for(let i=-3;i<=3;i++){
        box(x+i,40.58,584.23,.999,.14,1.64,i%2?0xf0deac:0x546b57,0,.25);
        box(x+i,40.22,585.01,.999,.28,.072,i%2?0xf0deac:0x546b57);
      }
      for(const u of [-2.8,2.8]){
        box(x+u,38.68,584.86,.11,3.4,.11,0x3c4d42);solid(x+u,584.86,.12);
      }
      for(let i=0;i<=3;i++){
        const u=-570+f*3.2,z=581+i*1.75;
        rod([u,37,z],[u,37.91,z],.065,0x454447);
        ball(u,37.95,z,.1,.1,.1,brass);solid(u,z,.12);
        if(i<3){
          rod([u,37.84,z],[u,37.67,z+.875],.035,0xa94c31);
          rod([u,37.67,z+.875],[u,37.84,z+1.75],.035,0xa94c31);
        }
      }
    }
    for(let i=-6;i<=6;i++)for(let j=0;j<15;j++)
      box(-570+i*2,36.949,574+j*2,1.989,.19,1.989,(i+j)%2?0xb5aa96:0xbab19d);
    for(const f of [-1,1])for(let k=0;k<3;k++){
      const x=-570+f*(2.8+k*.69);
      box(x,37.59,576,.21,1.18,1.2,0x3d514c);solid(x,576,.25);
      glow(x,38.19,576.25,.19,.06,.3,0x85df9e);
    }
    const green='#1f4d40';
    // Forecourt and west car park use the entrance's local coordinate frame.
    // Keep small details in the same instanced batches as the ticket booths.
    pave(-570,36.914,625.5,56,.21,45, winter?0xcdd4d5:0xc6b89e);
    for(const side of [-1,1]){
      const x=-570+side*20;
      for(const z of [611,622,633,644]){
        pave(x,37.044,z,3.4,.09,3.4,0x817d70);
        grow(x,z,7.6+1.1*cos(z),.19);
        for(const a of [-1,1])bush(x+a,37.1,z,1.55,3,season===0);
      }
      for(const z of [616,628,639]){
        bench(x-.2,37,z);
        const u=x+side*3;
        box(u,39,z,.13,4,.13,0x324d43);
        glow(u,41,z,.43,.63,.43,night?0xffda95:0xe5ebdf);
        box(u,41.36,z,.58,.12,.58,0x324d43);solid(u,z,.14);
      }
      for(const z of [615,630,642]){
        const u=-570+side*8;
        box(u,38.83,z,.085,3.64,.085,0x424948);solid(u,z,.1);
        box(u+.5*side,39.81,z,.95,1.36,.07,side===1?0xb26040:0x266d62);
        ball(u+.5*side,39.98,z+.045,.24,.24,.02,0xefdba3);
      }
    }
    // A low, planted traffic island leaves the stone arch visible from the street.
    put(poleG,wall,-570,37.23,624,4.25,.44,4.25,0xa59a83);
    put(poleG,wall,-570,37.47,624,4.32,.11,4.32,0xe3d6b9);
    solid(-570,624,4.28);
    for(let j=0;j<28;j++){
      const a=j*PI/14;
      bush(-570+3.36*cos(a),37.5,624+3.36*sin(a),1.32,2,season===0);
      if(!winter)ball(-570+3.56*cos(a),38.24,624+3.56*sin(a),.31,.2,.34,j%3?0xffc554:0xd65d36);
    }
    rock(-570,38.17,624,2.9,1.18,1.34);
    sign('合肥野生动物园',-570,38.98,625.42,4.78,.73,0,'#fff5c9',green);
    // Shaded wayfinding boards face the arriving visitors.
    for(const [x,label] of [[-594,'← 停车场'],[-546,'售票处  ↑']]){
      for(const f of [-1,1]){
        box(x+f*1.54,38.31,606,.17,2.62,.17,ebony);solid(x+f*1.54,606,.16);
      }
      box(x,38.82,606,3.6,1.14,.15,ebony);
      sign(label,x,38.82,606.1,3.44,1,0,'#f9edc9',green);
      roof(x,39.64,606,4.13,1.47);
    }
    for(const x of [-621,-613,-605])for(const z of [605,615]){
      grow(x,z,8+sin(x+z),.2);
      bush(x,37,z,2.9);
    }
    const lot=winter?0x919799:0x676b69;
    box(-661,36.93,621,72,.18,42,lot);
    box(-656,36.93,647,7,.18,10,lot);
    for(const z of [603,615,625,637]){
      for(let j=0;j<=20;j++)if(abs(-690+j*2.9+656)>1.6&&z!==615)box(-690+j*2.9,37.031,z,.097,.015,5.3,0xe5dfc7);
      if(z!==615)for(const [x,w] of [[-673.8,32.4],[-643.2,22.4]])box(x,37.031,z+2.61,w,.015,.09,0xe5dfc7);
    }
    for(const z of [598,620,644])for(let j=0;j<8;j++){
      if(j===4||z===644&&j===5)continue;
      const x=-693+j*9;
      grow(x,z,6.5+sin(j*2+z),.17);bush(x,37,z,1.6);
    }
    const carPaint=[0xe1e0db,0x395066,0x862e29,0xadb6b8,0x27303b];
    for(let i=0;i<4;i++)for(let j=0;j<20;j++){
      // Keep the accessible 3 m walkway and its cross aisle clear.
      if((j*13+i*7)%17>5||abs(-688.55+j*2.9+656)<2.6||i===1)continue;
      const x=-688.55+j*2.9,z=[603,615,625,637][i],color=carPaint[(j+2*i)%5];
      box(x,37.57,z,1.84,.71,4.35,color);
      box(x,38.18,z,1.64,.67,2.62,0x344248);
      box(x,38.54,z,1.67,.09,2.51,color);
      for(const f of [-1,1]){
        solid(x,z+f*1.13,1.11);
        for(const k of [-1,1])rod([x+f*.8,37.34,z+k*1.39],[x+f*.98,37.34,z+k*1.39],.32,0x22282d);
        box(x+f*.58,37.74,z+2.18,.49,.18,.04,0xc74737);
      }
    }
    box(-650,38.55,644,.13,3.1,.13,0x3a4547);solid(-650,644,.15);
    sign('P  停车场',-650,39.8,644.13,3.6,1.16,0,'#ffffff','#245782');
    sign('← 长颈鹿园',-572.7,39.85,561,4.35,.84,0,'#fff1c8',green);
    sign('百鸟园 →',-567.3,39.85,561,4.35,.84,0,'#fff1c8',green);
    sign('松鼠猴园 →',-567.3,38.85,561,4.35,.84,0,'#fff1c8',green);
    for(const f of [-1,1]){
      box(-570+3*f,38.33,560.9,.21,2.7,.25,ebony);
      solid(-570+3*f,560.9,.19);
    }
    end();
    begin('百鸟园 · 水禽池',-554,508,175);
    // Ribbed aviary with an open lower gallery and a fine transparent net.
    const roofMat=new T.MeshBasicMaterial({wireframe:true,color:night?0x476457:0x293b36,transparent:true,opacity:.25,depthWrite:false});
    const cage=new T.Mesh(new T.SphereGeometry(1,48,16,0,PI*2,0,PI/2),roofMat);
    cage.position.set(-554,41,508);cage.scale.set(18,13,17);scene.add(cage);location.parts.push(cage);
    const point=(a,b)=>[-554+18*cos(a)*cos(b),41+13*sin(b),508+17*sin(a)*cos(b)];
    for(let i=0;i<16;i++){
      const a=(i+.5)*PI/8,p=point(a,0);
      rod([p[0],37,p[2]],p,.115,0x364d46);solid(p[0],p[2],.14);
      for(let j=0;j<9;j++)rod(point(a,j*PI/18),point(a,(j+1)*PI/18),.076,0x455950);
      for(const b of [0,.62,1.18])rod(point(a,b),point(a+PI/8,b),.085,0x344a42);
    }
    sign('百 鸟 园',-554,41.14,525.7,4.95,1.21,0,'#f6da9b',green);
    const pond=new T.Mesh(new T.CircleGeometry(1,52),water);
    pond.position.set(-554,36.77,508);pond.scale.set(10.8,9.8,1);pond.rotation.x=-PI/2;scene.add(pond);location.parts.push(pond);
    for(let i=0;i<45;i++){
      const a=i*2.4;
      rock(-554+10.2*cos(a),36.74,508+9.2*sin(a),.37+rand(),.45+rand()*.49,.66);
    }
    for(const [x,z] of [[-566,507],[-548,497],[-560,518]]){
      const tree=grow(x,z,6.1,.145);
      const home=twig(tree,.95,.87,-.75),refuge=twig(tree,-1.25,.65,-.14);
      if(!night||x===-566)seats.push({stop:41,id:night?29:x===-560?0:10,home,refuge,face:1,size:1});
    }
    if(!night)for(const f of [-1,1])seats.push({stop:41,id:f>0?57:60,home:[-551+dx,36.77,508+dz+f*2],
      refuge:[-557+dx,36.77,508+dz+f*2],pond:[-554+dx,508+dz+2*f,3,1.8,.14*f,0],size:1,face:f});
    // Reeds, willow branches and small resting logs on the north side of the pool.
    for(let i=0;i<38;i++){
      const a=i*.111+2.88;
      const x=-554+10.85*cos(a),z=508+9.86*sin(a);
      if(i%3===0)bush(x,36.91,z,1.5+rand(),3,season===0);
      for(let j=0;j<6;j++){
        const u=x+rand()-.5,v=z+rand()-.5;
        rod([u,36.65,v],[u+.21*rand(),37.33+rand()*.85,v+.2],.025,winter?0xc8ac71:0x849c41);
      }
    }
    for(const [x,z] of [[-561,502],[-559,502],[-549,501]]){
      rod([x,36.6,z],[x+.13,37.73,z],.145,0x6a5034);
      rod([x-1,37.79,z-.3],[x+.48,37.84,z+.1],.087,0x675242);
    }
    for(let i=0;i<9;i++)bush(-563+rand()*17,37,496+rand()*2,1.4+rand());
    end();
    place(giraffeOrigin);
    begin('长颈鹿园 · 木栈栏',-612,521,185);
    for(let i=0;i<=14;i++){
      const x=-626+i*2;
      box(x,37.69,538,.19,1.38,.18,ebony);
      for(const y of [37.46,38.24])box(x,y,538,2,.16,.15,0x99643c);
    }
    for(const x of [-626,-598]){
      for(let i=0;i<=23;i++)box(x,37.65,492+i*2,.18,1.3,.18,ebony);
      for(const y of [37.46,38.24])box(x,y,515,.17,.16,46,0x99643c);
    }
    for(const y of [37.46,38.24])box(-612,y,492,28,.18,.16,0x99643c);
    sign('长颈鹿园',-601,38.32,538.2,3,.71,0,'#ffe6b3',green);
    for(const x of [-623,-614])for(const z of [498,504])box(x,40.6,z,.47,7.2,.47,0x684b35);
    roof(-618.5,44.9,501,12,9);
    for(let i=0;i<9;i++)bush(-624+rand()*24,37,495+rand()*3,1.4+rand()*2);
    for(const [x,z] of [[-623,512],[-620,515],[-602,499],[-601,506],[-621,531],[-610,495],[-608,508]]){
      grow(x,z,8+rand()*4,.24);bush(x,37,z,2.7);
    }
    for(let j=0;j<42;j++){
      const x=-624+rand()*24,z=498+rand()*37;
      if(x< -617||z<517||x> -601){
        bush(x,37,z,1.23+rand());
        if(j%2===0)rock(x,37,z,1.2,.87,.9);
      }
    }
    // A raised feeding rack between the adult and calf.
    const rack=-607.45;
    for(const f of [-1,1]){
      box(rack+f*.86,39,529,.15,4,.17,0x63452e);
      box(rack,40.96,529+f*.47,2.1,.19,.16,0x8d643c);
      for(let j=-4;j<=4;j++)box(rack+j*.23,40.6,529+f*.36,.08,.8,.09,0x8b6039,0,f*.31);
    }
    box(rack,40.25,529,1.99,.16,.57,0x795133);
    for(let j=0;j<12;j++)put(rockG,wall,rack+rand()*1.6-.8,40.99+rand()*.16,529+rand()*.53-.26,.43,.32,.33,j%2?0x7c9e41:0x537c37);
    const animals=[];
    const shadow=new T.MeshBasicMaterial({color:0x1d2417,transparent:true,opacity:.31,depthWrite:false});
    const ovalShade=new T.CircleGeometry(1,18);
    function giraffe(x,z,k,dir){
      // Local +X faces the browse pole. Coat markings share the body's pose.
      const coat=0xd7a05a,spot=0x864523,skin=0xffdf9d,black=0x382a1f;
      put(ovalShade,shadow,x-.37*k,37.009,z+.26*k,1.58*k,.65*k,1,0xffffff,.22,-PI/2);
      const at=(a,h,b)=>[x+dir*k*a,37+k*h,z+k*b];
      function oval(a,h,b,u,v,w,t,r=0){ball(...at(a,h,b),k*u,k*v,k*w,t,0,0,r*dir)}
      function limb(a,b,r,color){rod(at(...a),at(...b),k*r,color)}
      for(const side of [-1,1])for(const f of [-1,1]){
        const a=.67*f,b=.23*side,t=.16*f*side;
        put(ovalShade,shadow,x+dir*k*(a+t*.25),37.011,z+k*b,.26*k,.15*k,1,0xffffff,0,-PI/2);
        limb([a,2.23,b],[a+t,1.21,b],.129,coat);
        limb([a+t,1.21,b],[a+t*.25,.14,b],.079,skin);
        oval(a+t,1.21,b,.116,.144,.126,coat);oval(a+t*.25,.08,b,.132,.098,.107,black);
      }
      oval(0,2.24,0,1.08,.53,.404,coat,.14);
      oval(-.06,2.025,0,.89,.326,.332,skin,.1);
      for(let i=0;i<15;i++){
        const a=(i%5-2)*.37,h=(floorRand(2)-.5)*.05+(Math.floor(i/5)-1)*.265;
        const b=.404*Math.sqrt(max(0,1-a*a/1.166-h*h/.281));
        for(const f of [-1,1])oval(a,2.24+h+a*.14,f*b,.156,.105,.028,spot,i*.49);
      }
      limb([-.94,2.42,0],[-1.24,1.63,.09],.044,coat);
      oval(-1.25,1.52,.1,.068,.23,.075,black,-.2);
      const parts=[];
      // Store the neck and head together for a small grazing motion.
      const first=new Map([...bins].map(([key,b])=>[key,b.items.length]));
      limb([.66,2.49,0],[1.31,4.88,0],.184,coat);
      oval(.779,2.945,0,.28,.79,.27,coat,-.29);
      for(let j=0;j<9;j++){
        const h=2.8+j*.237,a=.66+.27*(h-2.49);
        oval(a-.189,h,0,.07,.155,.061,black,-.22);
        for(const f of [-1,1])oval(a+(j%2?.046:-.031),h,.177*f,.113,.095,.026,spot,-.31);
      }
      oval(1.4,4.91,0,.355,.24,.207,coat,-.22);
      oval(1.73,4.79,0,.247,.139,.175,skin,-.18);
      for(const f of [-1,1]){
        oval(1.49,4.99,.191*f,.054,.062,.041,black);
        oval(1.16,5.045,.22*f,.155,.073,.118,skin,-.36);
        limb([1.31,5, .093*f],[1.26,5.27,.118*f],.044,coat);
        oval(1.26,5.29,.118*f,.06,.065,.06,black);
        oval(1.86,4.824,.153*f,.039,.023,.018,black);
      }
      for(const [key,b] of bins)for(let j=first.get(key)||0;j<b.items.length;j++)parts.push([b,j,b.items[j][0]]);
      animals.push({parts,pivot:at(.66,2.49,0),dir});
    }
    giraffe(-610.5,532,1,1);giraffe(-604,528,.78,-1);
    end();
    place(monkeyOrigin);
    begin('松鼠猴园 · 林间索桥',-520,507,139);
    const monkeys=MonkeyPark.create({T,scene,box,rod,ball,rock,pave,grow,bush,sign,solid,water,night,winter,parts:location.parts});
    end();
    place([0,0]);
    begin('东坡 · 火山瀑观景道',463,-390,155);
    const signY=ground(463,-390);
    for(const x of [462.24,463.76]){
      box(x,signY+.72,-390,.13,1.86,.14,ebony);
      solid(x,-390,.1);
    }
    box(463,signY+1.48,-390,2.48,.82,.15,ebony);
    box(463,signY+1.93,-390,2.67,.11,.39,0x715138);
    sign('火 山 瀑',463,signY+1.49,-389.91,2.28,.65,0,'#ffe4a0','#20423a');
    end();
    place(ridge);
    begin('西坡 · 龙王桥与丰碑园外',-606,-265,295);
    box(-545,97.84,-240,12,.34,4.4,0xaaa495,-.35);
    for(const f of [-1,1])for(let j=-5;j<=5;j++){
      const x=-545+j,z=-240+j*.365+f*2.15;
      box(x,98.48,z,.17,1.21,.17,0xb8b5aa);
      box(x,98.93,z,1.12,.13,.14,0xb8b5aa,-.35);solid(x,z,.1);
    }
    // Tuck both ends of the pool under boulders and understory. The
    // planting shares the forest batches and leaves both paths clear.
    box(-545,96.56,-240,5,.1,19,0x366762);
    const brook=[];
    for(const side of [-1,1]){
      for(let i=0;i<24;i++){
        const z=-250+i*.87,x=-545+side*(1.9+.58*sin(i*.81+side));
        if(abs(z+240-.37*(x+545))<2.6)continue;
        const r=.43+rand()*.79;
        rock(x,96.51+rand()*.39,z,r,r*.87,r*1.28);
        if(i%3===0)bush(x+side,97.39,z,1.4+rand()*.83);
      }
      for(let i=0;i<7;i++){
        const x=-548+i;
        const z=-240+side*(9.8+.7*sin(i));
        rock(x,97.08,z,1,.85,1.17);
        if(trail(x,z,true)>1)bush(x,97.65,z,2.4);
      }
      for(let i=0;i<40;i++){
        const x=-545+side*(4+rand()*16),z=-256+32*rand();
        if(trail(x,z,true)<1.8)continue;
        bush(x,ground(x,z),z,1.5+2*rand(),2,season===0&&i%7===0);
        if(i%3===0){
          const t=grow(x,z,7+rand()*7,.2,false,true);
          if(abs(x+545)<13)brook.push(twig(t,-1.42*side,.44,rand()-.45));
        }
      }
    }
    if(!night&&brook.length>=3)singer(30,brook);
    const y=ground(-711,-324);
    box(-711,y+8,-324,2.9,17,2.9,0xe0dccb);box(-711,y,-324,8,2.3,8,0xb3ae9e);
    solid(-711,-324,3.8);
    end();
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    atlas.needsUpdate=true;
    const plaques=new T.Mesh(geo,new T.MeshBasicMaterial({map:atlas,alphaTest:.36,color:night?0xffd19c:0xffffff}));
    plaques.name='山麓牌匾';world.add(plaques);
    const visibleSigns=new Uint16Array(indices.length);
    geo.setIndex(new T.BufferAttribute(visibleSigns,1));
    const matrix=new T.Matrix4(),pivot=new T.Matrix4(),out=new T.Matrix4();
    let last=-1;
    return (x,z,t)=>{
      let refresh=false;
      for(const g of groups){
        const show=(x-g.x)**2+(z-g.z)**2<g.r*g.r;
        if(show===g.show)continue;
        g.show=show;
        if(g.length)refresh=true;
        for(const part of g.parts)part.visible=show;
      }
      if(refresh){
        let n=0;
        for(const g of groups)if(g.show&&g.length){
          for(let i=0;i<g.length;i++)visibleSigns[n++]=indices[g.start+i];
        }
        geo.setDrawRange(0,n);geo.index.needsUpdate=true;plaques.visible=n>0;
      }
      monkeys(x-monkeyOrigin[0],z-monkeyOrigin[1],t);
      if(hypot(x-giraffeOrigin[0]+612,z-giraffeOrigin[1]-521)>70||Math.abs(t-last)<1/24)return;
      last=t;
      for(const {parts,pivot:[a,h,b],dir} of animals){
        matrix.makeTranslation(a,h,b).multiply(pivot.makeRotationZ(dir*(.061*sin(t*.74+dir)-.23*(1+sin(t*.24+dir)))));
        matrix.multiply(pivot.makeTranslation(-a,-h,-b));
        for(const [batch,j,m] of parts){
          batch.part.setMatrixAt(j,out.multiplyMatrices(matrix,m));
          batch.part.instanceMatrix.needsUpdate=true;
        }
      }
    };
  }
  return {build,grade,zooPoint,primate,savanna,board:deck,blocked,reserved,chart};
})();
