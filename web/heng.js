// Playable compression of the Pi River headworks. North (-Z) is downstream.
// All spot heights are the surface under the feet, in game metres.
const Heng=(()=>{
  const {sin,cos,abs,min,max,hypot,PI}=Math,T=THREE;
  const station=(name,x,z,yaw,pitch,day,dx,dy)=>({name,x,z,yaw,pitch,day,offset:[dx,dy]});
  const plan={title:'横排头',cz:0,note:'南边是丰源湖，北边是淠河。沿岸上坡到坝顶，下游可走木桥过河。',stations:[
    station('听瀑滩',24,-15,-2.48,.093,'迎着水声看向闸孔下方，白鹭常在乱石间落脚。',69,25),
    station('横排头大坝',-6,20,.24,.39,'向北看河谷上空。先用短焦跟住黑鸢，再拉近焦距。',-46,-46),
    station('分流闸',28,20,-1.32,.18,'顺着闸楼下的长廊向西，留意掠过飞檐的猛禽。',63,46),
    station('丰源湖',-35,49,1.16,-.07,'从湖畔的亭子向东看，水鸭会游过近岸。',-56,46),
    station('西岸人家',-54,-21,2.86,.035,'沿着白墙黛瓦的小巷散步，听树麻雀的叫声。',0,45),
    station('白鹭洲',-23,-34,1.67,-.09,'在河心的砾石洲找白鹭、苍鹭和鸬鹚。',-29,-42),
    station('淠河木桥',0,-48,PI,.035,'站在桥上望向大坝，等水鸟沿河道飞来。',0,-45),
    station('东岸村口',51,-44,-.71,.025,'从村口穿过水杉林，沿河步道可回到听瀑滩。',0,-45)
  ]};
  const bank=z=>z<7?19.7+sin(z*.16)*1.2+cos(z*.27)*.62:z<=22?21:21+min(10,(z-22)*.42)+2*sin((z-22)*.19);
  const floor=(x,z)=>abs(z+48)<1.8&&abs(x)<23?1.36*min(1,(23-abs(x))/4):6*max(0,min(1,(z-2)/16));
  const walkable=(x,z)=>abs(x)<69&&abs(z)<68&&(abs(x)>bank(z)+.55||abs(z-20)<1.53||abs(z+48)<1.53);
  const road=(x,z)=>min(abs(abs(x)-bank(z)-4),abs(abs(x)-52),abs(z+48),abs(z-20),abs(z+9),abs(z-50));
  const rocks=[],posts=[],pools=[];
  for(const z of [-3,-24,-38,-59,34,57])for(const s of [-1,1]){
    const x=s*(bank(z)-2.3),y=z>20?6:0;
    rocks.push([x,y+.17,z],[x-s*2.2,y+.09,z+2]);
    posts.push([x+s*.8,y+1.13,z-4]);
    pools.push([x-s*5,y-.27,z+2],[x-s*8,y-.27,z-3]);
  }
  for(let i=0;i<14;i++)rocks.push([-11+i*.93,.08+.1*cos(i*3),-32+1.53*sin(i*1.5)]);
  for(const s of [-1,1])for(const z of [-54,-36,-19,-5,32,57])posts.push([s*(z<0?31:39),floor(0,z)+1.4,z]);
  const wetPosts=posts.filter(p=>abs(p[0])<bank(p[2]));
  const birds=id=>id===7||id===8?pools:id===26?wetPosts:id===0||id===1||id===4||id===13?posts:rocks;
  const hint=id=>id===174||id===160?'坝顶北侧 · 河谷上空':id===7||id===8?'丰源湖与木桥水面':id===26||id<5||id===13?'两岸木桩':'坝下浅滩与白鹭洲';
  function chart({g,line,route,samples,px,pz}){
    for(const s of [-1,1]){
      for(let i=0;i<15;i++)line([[s*(35+i),-68],[s*(35+i),68]],5,i%2?'#6b7a42':'#647941');
      route(samples(-68,68,z=>[s*(bank(z)+4),z]));route([[52*s,-68],[52*s,68]]);
      for(const z of [-9,50])route([[s*24,z],[s*65,z]]);
      for(const [x,z] of houses)if(x*s>0)line([[x-3,z],[x+3,z]],22,'#b67b52');
    }
    const outline=samples(-72,72,z=>[-bank(z),z]).concat(samples(-72,72,z=>[bank(z),z]).reverse());
    g.beginPath();for(const [x,z] of outline)g.lineTo(px(x),pz(z));g.fillStyle='#226374';g.fill();
    for(let z=10;z<19;z++)line([[-21,z],[21,z]],5,z%2?'#92ccd5':'#63a6b3');
    line([[-10,-32],[2,-32]],17,'#a9a177');
    for(const z of [-48,20])route([[-68,z],[68,z]]);
    line([[-21,20],[21,20]],14,'#e59d52');line([[1,20],[21,20]],20,'#b6492c');
  }
  const houses=[[-60,-12],[-45,-14],[-39,-23],[-63,-29],[-44,-32],[42,-53],[60,-55],[39,-37],[56,-31],[65,-38],[48,39],[-60,56]];
  function furnish({box,add,post,lodge,tree,shelter,sign,obstacles,rand,random,level}){
    const brick=0xa6452b,stone=0xbeb8a6,trim=0xe2cc9d,iron=0x35454a;
    for(const [x,z] of houses){level(floor(x,z));lodge(x,z,rand(6,9),random()<.5?0xfff6dc:0xe6dec9)}
    level(6);shelter(-39,48,6,5);shelter(36,30,5,5);
    for(let i=0;i<470;i++){
      const x=rand(-79,79),z=rand(-79,79);
      if(abs(x)<bank(z)+7||road(x,z)<2.4||z>1&&z<22||obstacles.some(o=>hypot(o.x-x,o.z-z)<4.25))continue;
      level(floor(x,z));tree(x,z,rand(4.2,10.2),[0x708841,0x9ba945,0x507342,0x8caa58][i%4]);
    }
    for(const [x,y,z] of posts){level(y>5?6:0);post(x,z,y-(y>5?6:0),.148)}
    level(0);
    for(const [x,y,z] of rocks)add('petal',x,y-.63,z,.98,.63,.81,0x8b867c,rand(0,6));
    for(let j=0;j<530;j++){
      const z=rand(-70,70),x=(j%2?1:-1)*(bank(z)-rand(.1,2.3));
      if(z>0&&z<26||abs(z+48)<2)continue;
      const y=z>20?6:0;
      add('petal',x,y-.39,z,rand(.1,.51),rand(.12,.42),rand(.17,.65),j%3?0x726e60:0xa99e83);
      for(let i=0;i<3;i++)add('grass',x+i*.06,y+.13,z,.062,rand(.54,1.23),.06,j%3?0x9c993a:0x71862b,rand(0,6),rand(-.42,.42));
    }
    // Sluice hall and overflow crest share the same visitor walkway.
    box(0,2.72,20,43,6.54,4.4,stone);
    for(let i=0;i<5;i++){
      const x=2+i*4.04;
      box(x,2.6,17.55,3.9,6.3,.46,iron);
      for(let k=0;k<9;k++)box(x,1+k*.55,17.28,3.86,.13,.16,0x678680);
      for(const z of [17.94,22.07])box(x,10.67,z,3.84,2.55,.32,0xf0e6ce);
      for(const z of [17.74,22.27])for(let j=-1;j<=1;j++)box(x+j*.94,10.68,z,.8,1.52,.17,0x294954);
    }
    for(let i=0;i<=5;i++){
      const x=i*4.04;
      box(x,2.6,16.45,.69,6.8,4.18,stone);
      for(const z of [17.94,22.07]){box(x,8.94,z,.55,6.13,.54,brick);box(x,8.98,z,1.03,.56,.87,trim)}
    }
    box(10.1,9.38,20,21.52,.45,5.22,brick);
    for(const s of [-1,1]){
      box(10.1,12.64,20+s*1.59,22.9,.28,3.54,iron,0,s*.39);
      box(10.1,12,20+s*3.16,23.25,.2,.18,brick);
      for(let j=-1;j<=21;j++)box(j,12.78,20+s*1.59,.1,.08,3.54,0x687077,0,s*.39);
      for(let i=-21;i<=21;i+=2)box(i,6.49,20+s*1.83,.19,1,.19,stone);
      for(const y of [6.52,6.97])box(0,y,20+s*1.83,42,.1,.11,stone);
    }
    box(10.1,13.38,20,23.3,.29,.31,iron);
    for(let i=-21;i<=0;i+=3)box(i,2.81,14,.34,.37,10.28,stone,0,-.656);
    for(const s of [-1,1]){
      box(s*20.94,2.6,14,.59,7,8.8,stone);
      box(s*20.94,6.19,14,.78,.21,9,trim);
    }
    for(let i=-46;i<=46;i++){
      const x=i*.49,h=floor(x,-48),angle=abs(x)>19?Math.sign(x)*-.328:0;
      box(x,h-.096,-48,.5,.17,3.8,i%2?0x965e37:0xb67c46,0,0,angle);
      for(const s of [-1,1]){
        if(i%4===0)box(x,h-.27,-48+s*1.78,.17,2.63,.17,iron);
        box(x,h+.9,-48+s*1.78,.54,.086,.11,0x7c4627,0,0,angle);
      }
    }
    for(const [x,z,i] of [[26,-5,0],[-27,53,3],[-57,-17,4],[-26,-31,5],[55,-40,7]]){
      level(floor(x,z));sign(x,z,plan.stations[i].name,Math.PI);
    }
    level(0);
  }
  function create(scene,images){
    const obstacles=[],occluders=[],textures=[];
    const tex=(source,n=1)=>{
      const m=new T.Texture(source);m.colorSpace=T.SRGBColorSpace;
      m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(n,n);m.needsUpdate=true;textures.push(m);return m;
    };
    scene.fog=new T.FogExp2(0xcadbd4,.0096);
    scene.add(new T.HemisphereLight(0xe4f4ff,0xc6a970,1.62));
    const sun=new T.DirectionalLight(0xffe5b2,2.32);sun.position.set(-83,97,-46);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?1024:2048);
    Object.assign(sun.shadow.camera,{left:-94,right:94,top:91,bottom:-91,near:5,far:255});
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00022;sun.shadow.normalBias=.038;scene.add(sun);
    const pan=tex(images.mountsky),time={value:0};
    const sky=new T.Mesh(new T.SphereGeometry(148,32,16),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{pan:{value:pan}},
      vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:`uniform sampler2D pan;varying vec3 ray;
        void main(){
          vec3 v=normalize(ray);float a=atan(v.x,-v.z),h=v.y;
          vec3 c=texture2D(pan,vec2(.65+.3*sin(a),clamp(.616+h*.69,.61,.993))).rgb;
          c=mix(c,vec3(.13,.34,.59),.79*smoothstep(.04,.62,h));
          c=mix(vec3(.79,.84,.78),c,smoothstep(.01,.29,h));
          for(int i=0;i<4;i++){
            float k=float(i),u=a+.63*k;
            float ridge=.126-.029*k+.023*sin(6.*u)+.009*sin(15.*u)+.004*cos(47.*u)+.002*sin(u*156.);
            c=mix(c,vec3(.45,.56,.56)-vec3(.108,.106,.116)*k,1.-smoothstep(ridge-.003,ridge+.002,h));
          }
          float r=length(v-normalize(vec3(-.8,.32,-.48)));
          c+=vec3(1.,.68,.31)*(.62*exp(-r*6.)+1.-smoothstep(.016,.017,r));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.frustumCulled=false;sky.renderOrder=4;scene.add(sky);
    const soil=tex(images['soil-small'],15);
    soil.colorSpace=T.NoColorSpace;
    const plaque=document.createElement('canvas');plaque.width=768;plaque.height=208;
    const g=plaque.getContext('2d');
    g.fillStyle='#1c3b3b';g.fillRect(0,0,768,208);g.lineWidth=6;g.strokeStyle='#ddbc76';
    g.strokeRect(9,9,750,190);g.font='bold 147px serif';g.fillStyle='#f9dc91';g.textAlign='center';
    g.fillText('横 排 头',384,154);
    for(const s of [-1,1]){
      const board=new T.Mesh(new T.PlaneGeometry(6.66,1.8),new T.MeshBasicMaterial({map:tex(plaque)}));
      board.position.set(10.1,10.61,20+2.48*s);board.rotation.y=s<0?PI:0;scene.add(board);
    }
    // Build the ground from the same shoreline and path functions as the chart.
    for(const s of [-1,1]){
      const geo=new T.PlaneGeometry(1,1,88,202),p=geo.attributes.position,colors=[];
      for(let i=0;i<p.count;i++){
        const z=Math.floor(i/89)-101,u=i%89;
        const x=s*(bank(z)+u-1),y=u===0?-.95:floor(40,z);
        p.setXYZ(i,x,y,z);
        const d=road(x,z),c=new T.Color(0x9dae54).lerp(new T.Color(0xf5d193),max(0,min(1,2.25-d)));
        if(u===1)c.setHex(0xb3a484);
        c.multiplyScalar(1.33+.18*cos(.96*x+sin(z*.44))+.09*sin(x*.6-z*2.21));
        colors.push(c.r,c.g,c.b);
      }
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
      const ground=new T.Mesh(geo,new T.MeshLambertMaterial({map:soil,vertexColors:true,side:T.DoubleSide}));
      ground.receiveShadow=true;scene.add(ground);occluders.push(ground);
    }
    function water(w,d,x,y,z,slope){
      const mat=new T.ShaderMaterial({uniforms:{t:time,rush:{value:slope?1:0}},
        vertexShader:`varying vec3 p;void main(){vec4 a=modelMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,
        fragmentShader:`uniform float t,rush;varying vec3 p;
          float rnd(vec2 v){return fract(sin(dot(v,vec2(41.31,78.21)))*43758.54);}
          float noise(vec2 v){
            vec2 q=floor(v),f=fract(v);f=f*f*(3.-2.*f);
            return mix(mix(rnd(q),rnd(q+vec2(1,0)),f.x),mix(rnd(q+vec2(0,1)),rnd(q+1.),f.x),f.y);
          }
          void main(){
            vec3 v=normalize(cameraPosition-p);
            float w=noise(vec2(p.x*1.4,p.z*7.+t*2.))+noise(vec2(p.x*3.+t*.42,p.z*13.-t*1.6))*.55;
            float r=clamp(1.-abs(v.y)+.17*(w-.75),0.,1.);
            vec3 col=mix(vec3(.025,.137,.13),vec3(.48,.68,.74),r*r*r);
            col+=vec3(1.,.86,.53)*smoothstep(1.1,1.46,w)*(.14+1.5*pow(max(dot(v.xz,vec2(.85,.52)),0.),32.));
            float foam=noise(vec2(p.x*3.,p.z*.9+t*5.))+.43*noise(vec2(p.x*12.,p.z*2.+t*8.));
            float edge=smoothstep(5.6,10.3,p.z+w*1.4)*(1.-step(19.,p.z));
            float streak=noise(vec2(p.x*6.,p.z*.4+t*2.4));
            float stream=clamp(rush*(.05+.39*foam+.29*streak)+edge*(.21+.48*foam),0.,1.);
            col=mix(col,vec3(.68,.85,.9)*(.66+.34*w),stream);
            col=mix(col,vec3(.54,.69,.69),smoothstep(58.,132.,length(cameraPosition-p)));
            gl_FragColor=vec4(col,1.);
            #include <colorspace_fragment>
          }`});
      const mesh=new T.Mesh(new T.PlaneGeometry(w,d),mat);
      mesh.rotation.x=-PI/2-(slope?Math.atan2(6.15,8):0);mesh.position.set(x,y,z);scene.add(mesh);
    }
    water(46,133,0,-.27,-49,false);water(76,100,0,5.73,72,false);
    water(21,hypot(8,6.15),-10.5,2.805,14,true);
    for(let i=0;i<5;i++)water(3.44,hypot(8,6.15)*.56,2+i*4.04,1.45,12.24,true);
    let seed=774;
    const unit=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const froth=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshLambertMaterial({color:0xe4f9ff,transparent:true,opacity:.48,depthWrite:false}),450);
    const o=new T.Object3D();
    for(let i=0;i<froth.count;i++){
      o.position.set(unit()*41-20.5,-.28,10.1-unit()**2*3);
      o.scale.set(.23+unit()*.65,.11+unit()*.28,.19+unit()*.41);
      o.updateMatrix();froth.setMatrixAt(i,o.matrix);
    }
    scene.add(froth);
    const town=Lowlands.build(scene,7,obstacles,occluders);
    return {obstacles,occluders,setSplats:()=>0,tick(t,camera){time.value=t;froth.position.y=.044*sin(7*t);town.tick(camera)},
      dispose(){town.dispose();textures.forEach(t=>t.dispose())}};
  }
  return {plan,chart,create,bank,walkable,floor,road,birds,hint,furnish,spots:[...rocks,...posts]};
})();
