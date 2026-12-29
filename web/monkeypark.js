// Surface rings and joint weights for the park animals. Parts share one
// indexed skin per exhibit, including the eyes, ears, paws and tails.
const ZooRig=(()=>{
  function build(T){
    const bones=[],pos=[],indices=[],colors=[],joints=[],weights=[],uv=[];
    const tone=new T.Color(),circles=[];
    function bone(parent,x=0,y=0,z=0){
      const b=new T.Bone();
      // All coordinates describe the animal at rest, in metres.
      b.userData={i:bones.length,x,y,z};
      b.position.set(x,y,z);
      if(parent){
        const p=parent.userData;
        b.position.sub(new T.Vector3(p.x,p.y,p.z));parent.add(b);
      }
      bones.push(b);return b;
    }
    // Each ring is [along, centre, halfWidth, halfDepth, joint, lateral,
    // optional second joint, blend]. Profiles run from low to high.
    function loft(axis,rows,color,n=12){
      const start=pos.length/3,paint=typeof color==='function';
      if(!paint)tone.set(color);
      const ring=circles[n]??=Array.from({length:n},(_,q)=>{
        const a=q*Math.PI*2/n;return [Math.cos(a),Math.sin(a)];
      });
      for(let i=0;i<rows.length;i++){
        const [a,b,c,d,j,e=0,k=j,w=0]=rows[i];
        for(let q=0;q<n;q++){
          const u=b+c*ring[q][0],v=e+d*ring[q][1];
          const x=axis==='x'?a:u,y=axis==='y'?a:axis==='z'?v:u,z=axis==='z'?a:v;
          pos.push(x,y,z);
          if(paint)color(tone,uv,x,y,z,i,q);
          else uv.push(.025,.025);
          colors.push(tone.r,tone.g,tone.b);
          joints.push(j.userData.i,k.userData.i,0,0);weights.push(1-w,w,0,0);
          if(!i)continue;
          const h=start+(i-1)*n+q,l=start+(i-1)*n+(q+1)%n;
          if(axis==='y')indices.push(h,h+n,l,l,h+n,l+n);
          else indices.push(h,l,h+n,l,l+n,h+n);
        }
      }
      // Close profiles even when the two end radii aren't zero (hooves).
      const end=start+(rows.length-1)*n;
      for(let q=1;q<n-1;q++){
        if(axis==='y')indices.push(start,start+q,start+q+1,end,end+q+1,end+q);
        else indices.push(start,start+q+1,start+q,end,end+q,end+q+1);
      }
    }
    function oval(b,x,y,z,rx,ry,rz,col,n=9){
      const rings=[],m=Math.ceil(n*.62);
      for(let i=0;i<=m;i++){
        const angle=(i/m-.5)*Math.PI,r=Math.max(.018,Math.cos(angle));
        rings.push([y+ry*Math.sin(angle),x,rx*r,rz*r,b,z]);
      }
      loft('y',rings,col,n);
    }
    function finish(name,[x,y,z,radius],map){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      if(map)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
      geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
      geo.setIndex(indices);geo.computeVertexNormals();
      const mat=new T.MeshLambertMaterial({vertexColors:true,map:map||null});
      const group=new T.SkinnedMesh(geo,mat);
      for(const b of bones)if(!b.parent)group.add(b);
      const pose=new T.Skeleton(bones);
      group.bind(pose);
      // The bind poses share the origin. Bound the full motion envelope in
      // enclosure space so that turning away also culls the skinned draw.
      group.boundingSphere=new T.Sphere(new T.Vector3(x,y,z),radius);
      group.name=name;
      mat.addEventListener('dispose',()=>{pose.dispose();map?.dispose()});
      return group;
    }
    return {bone,loft,oval,finish};
  }
  // Allocate the skin only when a visitor approaches. Invisible rigs detach
  // from the animation traversal, but stay owned by the scene for disposal.
  function exhibit(T,scene,name,cx,cz,radius,make){
    class Enclosure extends T.Group {
      updateMatrixWorld(force){
        if(this.visible)super.updateMatrixWorld(force);
      }
    }
    const group=new Enclosure();
    group.name=name;group.visible=false;scene.add(group);
    let step,preparation,last=-Infinity;
    return (x,z,t)=>{
      const d=(x-cx)**2+(z-cz)**2,show=d<radius*radius;
      // Warm one section per tick on approach. A direct jump into the
      // enclosure should still see the entire group on the first frame.
      if(!step&&d<(radius+38)**2){
        if(!preparation)preparation=make(group);
        do{
          const part=preparation.next();
          if(part.done){step=part.value;preparation=null;break}
        }while(show);
      }
      if(!show){
        if(group.visible){group.visible=false;last=-Infinity}
        return;
      }
      if(Math.abs(t-last)<(d>38*38?1/12:1/30))return;
      group.visible=true;last=t;step(t);
    };
  }
  return {build,exhibit};
})();


// Squirrel monkeys alongside the aviary. X increases away from the visitor rail.
// Coordinates are shared by the viewing strip, the moat and the climbing frames.
const MonkeyPark=(()=>{
  const {sin,cos,PI,hypot,max,abs}=Math;
  const inside=(x,z,pad=0)=>x>=-533-pad&&x<=-507+pad&&abs(z-507)<=13+pad;
  const cable=z=>39.32+.043*(z-507)**2;
  function create({T,scene,box,rod,ball,rock,pave,grow,bush,sign,solid,water,night,winter,parts}){
    const timber=0x744629,dark=0x423629,steel=0x404944,stone=0x948d7b;
    // A continuous low stone parapet lets a crouching photographer see the ropes.
    pave(-534.5,36.93,507,3,.18,22,0xaca595);
    box(-533,37.22,507,.36,.46,26,stone);
    for(let j=0;j<=13;j++){
      const z=494+2*j;
      box(-533,37.55,z,.22,1.11,.22,dark);
      box(-533,38.12,z,.31,.08,.31,0xb09057);
    }
    for(const y of [37.61,37.79,37.97])box(-533,y,507,.12,.08,26,y>37.9?timber:steel);
    for(const f of [-1,1]){
      const z=507+13*f;
      box(-520,37.31,z,26,.63,.27,stone);
      for(let i=0;i<=13;i++)box(-533+i*2,37.62,z,.16,1.25,.16,dark);
      for(const y of [37.8,38.15])box(-520,y,z,26,.11,.1,timber);
      for(let i=0;i<10;i++){
        const x=-531+2.46*i;
        if(i>2)grow(x,z-f*1.4,7+3*sin(i*1.64),.17);
        bush(x,37,z-f,2.1);
      }
    }
    for(let i=0;i<11;i++){
      const z=495+i*2.4;
      rock(-508,37.3,z,1.6,2.1+sin(i),2);
      grow(-509,z,9+3*cos(i*1.74),.23);bush(-508,37.89,z,2.64);
    }
    // Timber identification panel at the approach from the south.
    for(const z of [510.9,513.6]){
      box(-533.4,38.25,z,.16,2.5,.17,dark);solid(-533.4,z,.16);
    }
    box(-533.4,39.11,512.25,.18,.98,3.33,dark);
    box(-533.4,39.66,512.25,.77,.16,3.58,0x36534b);
    sign('松鼠猴园',-533.51,39.12,512.25,3.25,.84,-PI/2,'#ffe2a4','#285244');
    sign('请勿投喂',-533.51,38.36,512.25,2.25,.5,-PI/2,'#fff1d6','#92472c');
    // Bank, island and sloping rock shelves sit above a shallow water line.
    const pool=new T.Mesh(new T.CircleGeometry(1,54),water);
    pool.position.set(-523,37.049,507);pool.scale.set(9.7,11.6,1);pool.rotation.x=-PI/2;
    scene.add(pool);parts.push(pool);
    for(let i=0;i<53;i++){
      const a=i*2*PI/53,x=-523+9.57*cos(a),z=507+11.45*sin(a);
      rock(x,36.92,z,.53+.21*cos(i),.36+.19*cos(i*4),.98);
      if(x> -531.7)bush(x,37,z,1+sin(i*1.72)*.43);
    }
    for(let i=0;i<17;i++){
      const a=2*PI*i/17;
      rock(-521+4.3*cos(a),37.18,507+6*sin(a),2.26,.98+.39*sin(i),2.65);
      if(i%3===1)bush(-521+4.5*cos(a),37.75,507+6*sin(a),2.02);
    }
    for(let j=0;j<8;j++)rock(-521+1.31*cos(j),37.7,507+2*sin(j),2.3,2.68+.65*cos(j*3),2.53);
    for(const z of [501,513])grow(-519,z,10,.29);
    function post(x,z,y){
      rod([x,36.93,z],[x,y,z],.185,timber);
      for(const h of [y-.43,y-.33,y-.23])rod([x,h,z],[x,h+.06,z],.195,0xb09268);
      box(x,y+.04,z,.93,.08,1.14,0x95643d);
    }
    function rope(a,b,sag,r=.037){
      const pt=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t];
      for(let j=0;j<16;j++)rod(pt(j/16),pt((j+1)/16),r,dark);
    }
    for(const f of [-1,1]){
      const z=507+f*4.55;
      post(-529.6,z,cable(z)+.48);
      post(-524,z,42.1);
      rope([-529.6,cable(z),z],[-524,42,z],.43);
      rod([-524,37,z],[-521,41.7,z-f*3],.124,timber);
      // Each plank sits across two sagging side ropes, with a knotted
      // attachment at the end posts instead of floating between them.
      for(const edge of [-1,1]){
        const v=z+.316*edge;
        rope([-529.6,39.23,v],[-524,40.96,v],.18,.041);
        for(const [x,h] of [[-529.6,39.23],[-524,40.96]])rod([x,h,z],[x,h,v],.067,timber);
      }
      for(let j=0;j<13;j++){
        const u=(j+1)/14;
        box(-529.6+u*5.6,39.297+1.73*u-.72*u*(1-u),z,.329,.08,.789,j%2?0x97734d:0x8a613a,0,0,Math.atan((1.01+1.44*u)/5.6));
      }
    }
    rope([-529.6,cable(502.45),502.45],[-529.6,cable(511.55),511.55],.043*4.55**2,.043);
    rope([-524,42.04,502.45],[-524,42.04,511.55],.65);
    post(-530.9,505.27,38.58);post(-531,509.63,38.28);
    rod([-530.9,38.55,505.27],[-529.6,40.08,502.45],.088,timber);
    rod([-531,38.27,509.63],[-529.6,40.08,511.55],.088,timber);
    // Rings and a sheltered resting platform further back.
    for(const z of [505.7,508.6]){
      rope([-524,41.43,z],[-524,40.68,z],0);
      for(let j=0;j<14;j++){
        const at=i=>[-524,40.35+.33*cos(i*PI/7),z+.33*sin(i*PI/7)];
        rod(at(j),at(j+1),.051,steel);
      }
    }
    for(const f of [-1,1]){
      box(-518.9,42.62,507+f*1.26,3.6,.16,2.75,winter?0xe2e5ec:0x5a4331,0,.29*f);
      for(const x of [-520,-517.8])rod([x,37,507+f*1.72],[x,42.45,507+f*1.72],.13,timber);
    }
    box(-518.9,40.7,507,3.1,.19,4.8,timber);
    // A low cascade discharges into the gap between the two climbing frames.
    // Keep the shelf behind the ropes and the near bank clear of the camera.
    for(let i=0;i<3;i++){
      const x=-524.64-i*.61,y=38.53-.56*i;
      rock(x,y,507.44,1.04,.69,1.18);
      for(const f of [-1,1]){
        rock(x+.1,y+.09,507.44+f*(.99-i*.086),.79,.93,.68);
        bush(x+.35,y+.5,507.44+f*(1.3-i*.057),.73);
      }
    }
    // Add split timber fascia and real supports below the shade and
    // feeding platforms. All of these use the existing enclosure batches.
    for(let j=-4;j<=4;j++){
      const z=507+j*.51;
      rod([-520.41,40.85,z],[-520.41,41.29,z],.072,timber);
      box(-520.45,40.65,z,.085,.32,.45,j%2?0x946539:0x7e502d);
    }
    for(const f of [-1,1]){
      box(-518.9,42.23,507+2.53*f,3.84,.15,.14,dark);
      for(const x of [-520,-517.8]){
        rod([x,41.54,507+1.72*f],[x,42.59,507+.54*f],.067,timber);
        rod([x,39.94,507+1.72*f],[x+f*.62,40.58,507+1.72*f],.087,timber);
      }
    }
    box(-518.9,43.033,507,3.9,.14,.17,0x564434);
    for(const [x,z,h] of [[-530.9,505.27,38.66],[-531,509.63,38.36],[-524,511.55,42.18]]){
      for(const f of [-1,1]){
        rod([x,h-.62,z],[x,h-.116,z+.42*f],.046,timber);
        box(x+.45*f,h-.07,z,.062,.13,1.16,dark);
      }
      for(let j=-2;j<=2;j++)box(x,h-.013,z+.204*j,.82,.032,.197,j%2?0x95643d:0x996f40);
      for(let j=0;j<5;j++)ball(x-.19-.09*sin(j*4),h+.018,z+.25*cos(j*2.5),.032,.021,.024,j%2?0x995521:0xba8a34);
    }
    for(const side of [-1,1]){
      for(let i=0;i<14;i++){
        const x=-527.2+.277*i,u=507.44+side*(.61+.18*sin(i*1.73)**2);
        const y=37.16+i*.154;
        rock(x,y-.17,u,.241+.15*sin(i*2)**2,.24,.311);
        if(i%3!==1)bush(x,y-.01,u+side*.21,.59);
        if(i<11){
          const z=507.44+side*(1.31+i*.281);
          const h=.46+.42*cos(i*2.24)**2;
          rod([-526.83,36.99,z],[-526.75,37+h,z],.142,i%2?0x694d39:0x896447);
          if(i%3===0)bush(-526.92,37.02,z,.82);
        }
      }
    }
    const monkeys=troop(T,scene,night);
    const run=ZooRig.exhibit(T,scene,'松鼠猴园 · 假山跌水',-526,507,46,function*(g){
      // A continuous water ribbon runs across the rock lips and finishes in
      // a spreading splash. Only its clock changes, never the vertex buffer.
      const path=[
        [-524.54,39.24,.31],[-525.31,39.223,.432],[-525.59,39.156,.411],
        [-525.744,38.938,.407],[-525.83,38.617,.395],[-526.04,38.613,.523],
        [-526.214,38.518,.481],[-526.34,38.277,.469],[-526.421,38.066,.449],
        [-526.655,38.061,.472],[-526.864,37.998,.435],[-527.003,37.82,.411],
        [-527.164,37.472,.394],[-527.244,37.051,.405],[-527.429,37.086,.6],
        [-527.634,37.067,.728],[-527.955,37.045,.876]
      ],coords=[],tex=[],index=[],columns=18;
      for(let i=0;i<path.length;i++){
        const [x,y,width]=path[i];
        for(let j=0;j<=columns;j++){
          const a=j/columns,k=coords.length/3;
          coords.push(x+.035*sin(i*.47+j*2.84),y+.013*cos(i*2.78-j*2.54),
            507.44+width*(2*a-1)+.034*cos(i));
          tex.push(a,i/(path.length-1));
          if(i&&j)index.push(k-1,k,k-columns-2,k,k-columns-1,k-columns-2);
        }
      }
      const geo=new T.BufferGeometry(),time={value:0};
      geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
      geo.setIndex(index);
      const film=new T.MeshBasicMaterial({color:night?0x6b839f:0xedfffa,side:T.DoubleSide,
        transparent:true,depthWrite:false,forceSinglePass:true});
      film.onBeforeCompile=shader=>{
        shader.uniforms.fallTime=time;
        shader.vertexShader='varying vec2 fallUV;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nfallUV=uv;');
        shader.fragmentShader='uniform float fallTime; varying vec2 fallUV;\n'+shader.fragmentShader
          .replace('#include <color_fragment>',`
            #include <color_fragment>
            float u=fallUV.x, v=fallUV.y;
            float run=v*28.-fallTime*9.;
            float w=u*51.+.37*sin(run+u*9.);
            float vein=.5+.26*sin(w)+.14*sin(w*2.76)+.1*cos(w*4.+run);
            float shine=.5+.27*sin(w*.46+run)+.23*cos(run*3.13+w*.51);
            float splash=smoothstep(.79,.834,v)*(1.-smoothstep(.844,.987,v));
            float crest=.31*smoothstep(.5,.82,cos(v*25.2-1.95));
            float light=clamp(vein*.7+shine*.44+crest+splash*.55,0.,1.);
            float edge=smoothstep(.0,.094+shine*.11,min(u,1.-u));
            diffuseColor.rgb*=mix(vec3(.056,.194,.191),vec3(.95,1.,.97),light*light);
            diffuseColor.a*=edge*(.22+light*.59)*(1.-smoothstep(.91,1.,v));
          `);
      };
      const fall=new T.Mesh(geo,film);fall.name='松鼠猴园 · 流水';g.add(fall);
      return t=>{time.value=t};
    });
    return (x,z,t)=>{monkeys(x,z,t);run(x,z,t)};
  }

  // A single weighted skin. Local +X runs along the spine. Both walking
  // feet and the hands are placed against the same curves as the ropes.
  function troop(T,scene,night){
    return ZooRig.exhibit(T,scene,'松鼠猴园 · 松鼠猴群',-526,507,65,function*(group){
      const {bone,loft,oval,finish}=ZooRig.build(T),actions=[];
      const face=0xf7e9cf,black=0x201a16,hand=0x75442d,amber=0xd58d35,fur=0x817354;
      function monkey(x,y,z,k,yaw,offset,track=0){
        const walking=!!track,fruit=!track&&x< -528&&!night;
        const root=bone(null),hips=walking?.162:.092,reach=walking?.218:.067;
        const brow=walking?.249:.308,body=bone(root,0,hips),head=bone(body,reach,brow);
        const jacket=k<.93?0x8b815f:fur;
        if(walking){
          loft('x',[[-.093,.157,.024,.025,body],[-.065,.157,.06,.061,body],
            [-.018,.16,.079,.072,body],[.068,.162,.064,.059,body],[.127,.18,.071,.064,body],
            [.177,.194,.06,.057,body],[.219,.217,.042,.043,body]],jacket,12);
          oval(body,.095,.143,0,.102,.045,.05,0xd0bd8e,9);
        }else{
          loft('y',[[.02,-.017,.039,.044,body],[.045,-.026,.067,.07,body],
            [.084,-.027,.089,.082,body],[.148,-.017,.083,.072,body],
            [.212,.012,.075,.064,body],[.256,.043,.056,.053,body],[.289,.059,.05,.041,body]],jacket,14);
          loft('y',[[.047,.021,.035,.037,body],[.104,.046,.041,.061,body],
            [.178,.057,.036,.052,body],[.226,.073,.031,.046,body],[.27,.099,.026,.036,body]],0xe4d1aa,11);
        }
        // Dark crown over a pale heart-shaped mask. The eye rims are
        // narrow, with amber irises, dark pupils and a small catchlight.
        oval(head,reach-.009,brow,0,.077,.077,.078,0x645940,13);
        oval(head,reach-.013,brow+.033,0,.064,.048,.069,k<.93?0x634f3b:0x493c32,11);
        const blink=[],arms=[],feet=[];
        for(const f of [-1,1]){
          oval(head,reach-.013,brow-.006,.073*f,.023,.032,.022,face,9);
          oval(head,reach-.002,brow-.005,.082*f,.014,.019,.015,0xb77f5e,8);
          oval(head,reach+.031,brow-.009,.028*f,.042,.055,.041,face,14);
          oval(head,reach+.05,brow-.021,.032*f,.029,.032,.031,0xead7b9,10);
          const lid=bone(head,reach+.068,brow+.008,.031*f);blink.push(lid);
          oval(lid,reach+.067,brow+.009,.031*f,.01,.017,.018,0x8f7b5f,11);
          oval(lid,reach+.071,brow+.008,.031*f,.009,.013,.014,black,10);
          oval(lid,reach+.075,brow+.009,.031*f,.007,.01,.01,0x170f09,9);
          oval(lid,reach+.0815,brow+.013,.031*f+.003,.0024,.0024,.0024,0xffffe9,6);
          // Bent knee, shin, foot and a set of narrow toes.
          const leg=bone(body,-.035,hips,.041*f),foot=bone(leg,.003,.024,.035*f);
          feet.push([leg,foot]);
          const lateral=walking?.018:.048;
          loft('y',[[.016,.002,.014,.015,foot,lateral*f],[.041,-.009,.018,.016,leg,lateral*f],
            [.093,.049,.02,.019,leg,.064*f],[.108,.052,.018,.015,leg,.065*f]],amber,8);
          loft('x',[[-.077,hips,.027,.029,leg,.043*f],[-.041,hips,.051,.039,leg,.044*f],
            [.006,(hips+.108)*.5,.042,.035,leg,.053*f],[.052,.109,.029,.025,leg,.066*f],
            [.067,.1,.019,.015,leg,.066*f]],jacket,9);
          oval(foot,.017,.017,lateral*f,.041,.016,.019,hand,8);
          for(let j=-1;j<=1;j++)oval(foot,.046,.012,lateral*f+j*.009,.018,.01,.0055,0x96603b,6);
          const a=reach-.042,h=brow-.071;
          const arm=bone(body,a,h,.056*f);
          const elbow=bone(arm,a-.033,h-.085,.08*f);
          const palmX=walking?.185:.152,palmY=walking?.017:.174;
          const paw=bone(elbow,palmX,palmY,.022*f);
          arms.push([arm,elbow,paw]);
          loft('y',[[h-.093,a-.033,.018,.021,arm,.079*f],[h-.064,a-.031,.027,.027,arm,.078*f],
            [h-.021,a-.012,.031,.033,arm,.066*f],[h+.012,a,.022,.024,arm,.055*f]],jacket,9);
          const left=a-.036,right=palmX;
          loft('x',[[left,h-.085,.022,.021,elbow,.079*f],
            [left+.022,h-.085,.024,.022,elbow,.067*f],
            [(left+right)*.5,(h-.085+palmY)*.5,.02,.019,elbow,.052*f],
            [right,palmY,.013,.012,paw,.022*f]],amber,9);
          oval(paw,palmX,palmY,.022*f,.024,.018,.016,hand,8);
          for(let j=-1;j<=1;j++)oval(paw,palmX+.015,palmY+(walking?-.006:.01),.022*f+j*.007,.015,.009,.0049,0x975637,6);
        }
        oval(head,reach+.076,brow-.027,0,.029,.025,.034,0x453229,12);
        oval(head,reach+.095,brow-.019,0,.015,.013,.023,black,10);
        for(const f of [-1,1])oval(head,reach+.106,brow-.021,f*.009,.005,.005,.006,0x100c0a,7);
        oval(head,reach+.101,brow-.039,0,.007,.003,.017,0x150e09,8);
        const chin=bone(head,reach+.071,brow-.046);
        oval(chin,reach+.086,brow-.045,0,.018,.009,.023,0x674636,8);
        const snack=fruit?bone(body,.155,.178):null;
        if(snack){
          oval(snack,.155,.179,0,.023,.022,.022,x===-531?0xdaa043:0xdd6e2a,10);
          oval(snack,.156,.196,0,.016,.008,.016,0xffdb8b,8);
        }
        // One continuous tapered tail with a dark tip. Its first part
        // rests on the platform, with the distal half free to swing.
        const tail=[],rings=[];
        for(let i=0;i<=10;i++){
          const u=-.084-.042*i;
          const joint=bone(i?tail[i-1]:body,u,hips-.014);tail.push(joint);
          const r=i===10?.0035:.021-.00086*i;
          rings.unshift([u,hips-.014,r,r,joint,0,i?tail[i-1]:joint,i?.29:0]);
        }
        loft('x',rings.slice(0,4),0x3d3128,8);
        loft('x',rings.slice(3),jacket,8);
        actions.push(time=>{
          const t=night?offset:time+offset;
          let gait=0,phase=0;
          if(walking){
            // Ease into a stop before turning. Never reverse the animal's
            // heading on a single frame while it is still moving.
            const half=track===3?4.55:track===2?7.6:6.1;
            const span=track===3?4.17:7.56;
            const leg=t/half,back=Math.floor(leg)%2,progress=leg%1;
            const u=Math.min(1,progress/.852),v=u*u*(3-2*u);
            const turn=Math.max(0,(progress-.852)/.148);
            const heading=(back?1:0)+turn*turn*(3-2*turn);
            const distance=span*(back?1-v:v);
            phase=v*span*2*Math.PI/.334;
            gait=4*u*(1-u);
            let slope;
            if(track===3){
              const step=.715+distance,f=step/5.6;
              root.position.set(-529.6+step,cable(511.55)+(42-cable(511.55))*f-1.72*f*(1-f)+.034,511.55);
              slope=(42-cable(511.55)-1.72+3.44*f)/5.6;
            }else{
              const dz=distance-span/2,bend=track===1?.043:.65/4.55**2;
              const h=track===1?39.32:41.39;
              root.position.set(track===1?-529.6:-524,h+bend*dz*dz+(track===1?.04:.034),507+dz);
              slope=2*bend*dz;
            }
            root.rotation.set(0,(track===3?0:-PI/2)+heading*PI,Math.atan(slope)*cos(heading*PI),'YXZ');
          }else{
            root.position.set(x,y,z);root.rotation.y=PI+yaw;
          }
          root.scale.setScalar(k);
          const chew=fruit?Math.pow(.5+.5*sin(2.4*t),.76):0;
          const look=(walking?.45:.88)*sin(.97*t+.4*sin(t*1.8))*(1-.83*chew);
          body.position.y=hips+.003*sin(4.5*t)+.007*gait*sin(2*phase);
          body.rotation.z=walking?-.018+.032*gait*cos(2*phase):.027*sin(2.44*t)-.086*chew;
          head.rotation.set(.061*cos(t*1.73),look,night?-.61:walking?-.097+.13*sin(2*t):-.08-.305*chew+.111*sin(1.35*t),'YXZ');
          chin.rotation.z=.158*sin(t*11)*chew;
          if(snack){
            snack.position.x=.155-.002*chew;
            snack.position.y=.178-hips+.064*chew;
          }
          for(let i=0;i<2;i++){
            const f=i?1:-1,p=phase+i*PI;
            const [leg,foot]=feet[i],[arm,elbow,paw]=arms[i];
            blink[i].scale.y=night?.076:1-.95*Math.pow(.5+.5*cos(t*1.85),230);
            leg.rotation.z=.515*sin(p)*gait;foot.rotation.z=-leg.rotation.z;
            leg.position.y=.032*max(0,cos(p))*gait;
            arm.rotation.z=walking?-.487*sin(p)*gait:fruit?.093*chew:.081*f*sin(1.74*t);
            elbow.rotation.z=walking?-.16*max(0,-cos(p))*gait:fruit?.301*chew:-.43+.08*sin(2.3*t+f);
            elbow.position.y=-.085+(walking?.036*gait*max(0,-cos(p)):0);
            paw.rotation.z=-arm.rotation.z-elbow.rotation.z;
          }
          for(let i=0;i<tail.length;i++){
            const u=i/10,b=tail[i];
            b.rotation.y=(walking?.091:.068)*sin(t*2.7-.66*i)*(1+.57*u)+.037;
            b.rotation.z=walking?.025+.073*sin(t*2.46-i*.67):i===0?.345:i<3?.04:i===3?-.313:.013*sin(t*1.83-i*.43);
          }
        });
      }
      monkey(-530.9,38.66,505.27,1.03,-.49,0);yield;
      monkey(-531,38.36,509.63,.883,.31,2.8);yield;
      monkey(-524,42.18,511.55,.967,.4,4.6);yield;
      if(!night){
        monkey(0,0,0,.938,0,1.6,1);yield;
        monkey(0,0,0,.99,0,5.08,2);yield;
        monkey(0,0,0,.837,0,.6,3);yield;
      }
      const mesh=finish('松鼠猴园 · 取食与攀援',[-527,40,507,7.7]);group.add(mesh);
      return t=>{for(const act of actions)act(t)};
    });
  }
  return {inside,create};
})();
