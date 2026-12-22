// 大蜀山西扩景区. Compressed visitor circuit: from the west gate, branch
// at 祥云广场 for the waterfront or the flowering avenue, rejoin by bike
// at the south gate. The wetland is a second basin, above the eastern lake.
const WestPark=(()=>{
  const {abs,min,max,hypot,sin,cos,PI}=Math;
  const lake={x:-350,z:158,rx:58,rz:47},island={x:-356,z:174,rx:14,rz:12};
  const stations=[
    {name:'祥云广场',x:-456,z:110,yaw:0,pitch:.052,offset:[-38,-12],
      day:'小木屋对面有梅树。往东沿水走，往南穿过花林去桃花岛。',night:'循着木屋的暖光找到两条林间小路。'},
    {name:'滨水林',x:-321,z:111,yaw:-2.66,pitch:-.045,offset:[27,-18],
      day:'水杉环抱湿地，沿岸往南可上木栈道。',night:'沿水边慢走，月光映出对岸的树影。'},
    {name:'桃花岛',x:-356,z:174,yaw:-1.58,pitch:.01,offset:[-9,21],
      day:'桃枝间找绣眼，草地上看麻雀。往西留意木栏上的翠鸟。',night:'木栈道穿过小岛，往西回到樱花路。'},
    {name:'樱花路',x:-449,z:174,yaw:PI/2,pitch:.1,offset:[-43,17],
      day:'两排花树夹道，穿过林荫便能看见栈桥。',night:'在花树间穿行，沿长木桥前往桃花岛。'}
  ];
  const paths=[
    [[-493,52],[-493,74],[-479,94],[-456,110],[-457,141],[-449,174],[-418,174],[-356,174],[-282,174]],
    [[-456,110],[-423,100],[-372,98],[-342,103],[-321,111],[-297,119],[-282,140],[-282,174]],
    [[-449,174],[-437,200],[-412,217],[-357,226],[-308,217],[-289,202],[-282,185],[-282,174]],
    [[-282,174],[-256,202],[-217,218],[-199,205.5],[-196,205.2],[-186,202]]
  ];
  const blend=t=>{t=max(0,min(1,t));return t*t*(3-2*t)};
  const near=(x,z)=>x< -176&&x> -524&&z>=42&&z<270;
  // The western wetland was made from several ponds. Three sides of
  // 桃花岛 face water. Retain a land connection on its south side.
  // The loops are stylised game coordinates, shared with the field map.
  const shorelines=[
    {land:false,points:[
      [-443,119],[-437,113],[-430,112],[-419,116],[-410,112],[-403,115],[-397,125],
      [-391,127],[-383,116],[-372,110],[-360,111],[-349,116],[-340,115],
      [-332,118],[-322,119],[-310,125],[-306,133],[-296,138],[-292,147],
      [-294,156],[-289,164],[-292,174],[-298,181],[-297,187],[-302,196],
      [-318,200],[-329,208],[-339,206],[-346,197],[-343,182],[-341,173],
      [-345,165],[-353,162],[-363,163],[-371,170],[-370,180],[-365,189],
      [-362,203],[-368,209],[-378,207],[-386,195],[-397,191],[-401,181],
      [-407,174],[-406,166],[-409,156],[-405,144],[-416,144],[-425,151],
      [-438,150],[-445,142],[-442,134],[-446,127]
    ]},
    {land:false,points:[[-435,184],[-426,180],[-414,183],[-410,191],[-401,198],
      [-406,206],[-416,207],[-423,202],[-433,200],[-437,193]]},
    {land:true,points:[[-437,136],[-431,133],[-425,134],[-422,139],[-429,144],[-436,142]]},
    {land:true,points:[[-382,131],[-374,123],[-365,124],[-355,131],[-361,137],[-372,139],[-382,136]]},
    {land:true,points:[[-325,154],[-316,149],[-308,151],[-310,156],[-321,159]]}
  ];
  // Bin segments by latitude once. A signed distance to the same outline
  // drives terrain, shoreline planting, dry ground and the collision line.
  const rows=[];
  for(const {points} of shorelines)for(let i=0;i<points.length;i++){
    const [x,z]=points[i],[u,v]=points[(i+1)%points.length],dx=u-x,dz=v-z;
    const line={x,z,v,dx,dz,len:dx*dx+dz*dz,left:min(x,u)-7,right:max(x,u)+7};
    for(let j=min(z,v)-7;j<=max(z,v)+7;j++)(rows[j]??=[]).push(line);
  }
  function bankDistance(x,z){
    if(x< -454||x> -281)return 7;
    const list=rows[Math.floor(z)];
    if(!list)return 7;
    let wet=false,d=49;
    for(const p of list){
      if((p.z>z)!==(p.v>z)&&x<p.x+(z-p.z)*p.dx/p.dz)wet=!wet;
      if(x<p.left||x>p.right)continue;
      const a=x-p.x,b=z-p.z,t=max(0,min(1,(a*p.dx+b*p.dz)/p.len));
      d=min(d,(a-t*p.dx)**2+(b-t*p.dz)**2);
    }
    return (wet?-1:1)*Math.sqrt(d);
  }
  const walkways=[[[-439,109],[-438.818,111],[-438,120],[-430,127],[-417,127],[-407,122],[-404.375,108],[-404,106]]];
  paths.push([[-439,110-170/33],...walkways[0],[-404,100-38/51]]);
  const ramps=walkways[0].slice(1).map(([u,v],i)=>{
    const [x,z]=walkways[0][i],dx=u-x,dz=v-z,L=hypot(dx,dz);
    return {x,z,L,c:dx/L,s:dz/L};
  });
  function footbridge(x,z){
    if(x< -441||x> -402||z<104||z>129)return false;
    for(const p of ramps){
      const a=x-p.x,b=z-p.z,t=min(p.L,max(0,a*p.c+b*p.s));
      if((a-p.c*t)**2+(b-p.s*t)**2<1.43**2)return true;
    }
    return false;
  }
  const rails=[[-415,-366],[-346,-285]];
  const board=(x,z)=>x>=-418&&x<=-282&&abs(z-174)<=2.24;
  function floor(x,z){
    if(board(x,z))return 13.4+.13*blend(min(x+418,-282-x)/2);
    if(footbridge(x,z))return 13.4+.09*blend((z-(x< -420?109:106))/2);
  }
  const blocked=(x,z)=>abs(x+456)<6.1&&abs(z-97.2)<3.4||
    !board(x,z)&&!footbridge(x,z)&&(bankDistance(x,z)<1.32||
      abs(z-174)<2.68&&rails.some(([a,b])=>x>=a-.2&&x<=b+.2));
  // Index nearby path segments once. Called for terrain vertices and
  // planting clearances, never scan the entire circuit for each point.
  const cells=new Map(),key=(i,j)=>i*64+j;
  for(const p of paths)for(let i=1;i<p.length;i++){
    const [x,z]=p[i-1],[u,v]=p[i],dx=u-x,dz=v-z,len=dx*dx+dz*dz;
    const s={x,z,dx,dz,len};
    for(let a=(min(x,u)-7)>>4;a<=(max(x,u)+7)>>4;a++)
      for(let b=(min(z,v)-7)>>4;b<=(max(z,v)+7)>>4;b++){
        const k=key(a,b);
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(s);
      }
  }
  function trail(x,z){
    const pieces=cells.get(key(Math.floor(x/16),Math.floor(z/16)));
    let gap=10000;
    if(pieces)for(const p of pieces){
      const a=x-p.x,b=z-p.z,t=max(0,min(1,(a*p.dx+b*p.dz)/p.len));
      gap=min(gap,(a-t*p.dx)**2+(b-t*p.dz)**2);
    }
    return max(0,min(Math.sqrt(gap)-1.5,max(abs(x+456)-10,abs(z-110)-8)));
  }
  const clear=(x,z)=>trail(x,z)<2.9||bankDistance(x,z)<5.8||
    abs(x+456)<17&&abs(z-108)<19||x>-456&&x< -411&&abs(z-174)<9;
  function grade(x,z,y){
    // Keep the established ridge, north of the plaza, and the cut banks
    // on the old south loop. Ease into the two existing gate elevations.
    const south=blend((z-181)/15)*blend((-186-x)/11);
    const north=blend((z-49)/44);
    const west=blend((-466-x)/20)*blend((z-52)/7);
    const w=blend((x+524)/26)*blend((270-z)/39)*max(south,max(north,west)*blend((-236-x)/39));
    if(w<=0)return y;
    const inlet=blend((-455-x)/27)*blend((91-z)/34);
    const bank=13.4+2.9*inlet+1.7*blend((x+282)/79);
    const bed=blend(.5-bankDistance(x,z)/10);
    return y+(bank-2.56*bed-y)*w;
  }

  function birds({roostSeats,stopPerch,night}){
    // Two real resting branches per bird. The wetland pair stays just
    // above the bank, the island pair outside the timber walkway.
    for(const [stop,id,first,second] of [
      [25,19,[6.16,4.65,2.2,2.35],[1.04,-5.5,-1.95,2.8]],
      [26,0,[2.1,3.3,1.7,2.1],[3.5,-1.6,-1.7,2.5]],
      [27,10,[5.2,3.1,2.4,2.5],[5.3,-3.2,-2.1,2.3]],
      [28,11,[7.1,2.56,1.78,2.1],[11.6,-2.4,-1.9,2.42]]
    ]){
      const home=stopPerch(stop,...first),refuge=stopPerch(stop,...second);
      if(!night||stop===26)roostSeats.push({stop,id:night?29:id,home,refuge,size:1,face:1});
    }
  }

  function create({T,scene,night,season,owned,obstacles,occluders,grow,bush,soilY,mobile,water,twig,extraSeats,verges}){
    const spring=season===0,summer=season===1,winter=season===3;
    let seed=73514;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const mesh=(g,m,name)=>{
      const part=new T.Mesh(g,m);part.name=name;scene.add(part);return part;
    };
    const texture=(w,h,paint)=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;
      paint(c.getContext('2d'));
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      owned.push(tex);return tex;
    };
    const items=[],dummy=new T.Object3D(),ink=new T.Color();
    const box=(...args)=>items.push(args);
    function submit(name,solid=false,geometry=new T.BoxGeometry(),surface=new T.MeshLambertMaterial()){
      const part=new T.InstancedMesh(geometry,surface,items.length);
      items.forEach(([x,y,z,w,h,d,color,rx=0,ry=0,rz=0],i)=>{
        dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);
        dummy.updateMatrix();part.setMatrixAt(i,dummy.matrix);part.setColorAt(i,ink.set(color));
      });
      part.name=name;scene.add(part);if(solid)occluders.push(part);
      items.length=0;
    }
    // Use the existing animated sky reflection; no second pass or extra
    // texture. The actual terrain cuts out the shoreline and peach island.
    const pool=mesh(new T.PlaneGeometry(170,108,17,11),water,'西扩湿地');
    pool.rotation.x=-PI/2;pool.position.set(-368,12.12,159);

    // Timber deck and flush approaches, with open gaps for both island paths.
    const top=13.53,rail=winter?0xeadfd4:0x865539;
    // Represent the 340 planks with a single mapped strip and two ramps.
    const planks=texture(512,512,c=>{
      const tones=['#a47a55','#946641','#9d7150','#ac7e50'];
      c.fillStyle='#38231c';c.fillRect(0,0,512,512);
      for(let j=0;j<16;j++){
        const left=j*32;
        c.fillStyle=tones[(rand()*tones.length)|0];c.fillRect(left,0,30,512);
        c.fillStyle='rgba(255,245,216,.42)';c.fillRect(left,0,1,512);
        for(let k=0;k<51;k++){
          c.fillStyle=k%3?'rgba(49,26,18,.11)':'rgba(255,237,156,.13)';
          c.fillRect(left+rand()*29,rand()*510,.3+rand()*.85,4+rand()*165);
        }
        c.fillStyle='#593926';
        for(const v of [22,490])for(const u of [6,22])c.fillRect(left+u,v,3,3);
      }
    });
    planks.wrapS=T.RepeatWrapping;planks.repeat.x=340/16;planks.anisotropy=mobile?2:4;
    const deck=new T.PlaneGeometry(136,4.9,68,1).rotateX(-PI/2);
    const pos=deck.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,floor(pos.getX(i)-350,174)-top);
    deck.computeVertexNormals();
    const planksMaterial=new T.MeshLambertMaterial({map:planks});
    mesh(deck,planksMaterial,'木栈道桥面').position.set(-350,top,174);
    box(-350,13.32,174,136,.15,4.88,0x513729);
    for(const [a,b] of rails)for(const side of [-1,1]){
      const z=174+side*2.34,n=Math.ceil((b-a)/3.25);
      for(let i=0;i<=n;i++){
        const x=a+(b-a)*i/n;
        box(x,12.03,z,.19,5.22,.19,0x653e2a);
        box(x,14.64,z,.25,.08,.25,rail);
      }
      for(const h of [-.25,.46,1.04])box((a+b)/2,top+h,z,b-a,.12,.14,h===1.04?rail:0x633b28);
    }
    // Continuous strip with mitred corners. Both the landing gradients and
    // the rail offsets come from the same polyline as the walk collision.
    const piers=[],uv=[],index=[];
    const edges=[[],[]];
    let length=0;
    for(let i=0;i<=ramps.length;i++){
      const p=ramps[max(0,i-1)],q=ramps[min(ramps.length-1,i)];
      const [x,z]=walkways[0][i];
      if(i)length+=p.L;
      const t=1.63/(1+p.c*q.c+p.s*q.s);
      for(let side=0;side<2;side++){
        const offset=side===0?-t:t;
        const u=x-(p.s+q.s)*offset,v=z+(p.c+q.c)*offset;
        edges[side].push([u,v]);
        piers.push(u,floor(x,z),v);uv.push(length/136,side*.68);
      }
      if(i){
        const j=2*i;
        index.push(j-2,j-1,j,j,j-1,j+1);
      }
    }
    const walkway=new T.BufferGeometry();
    walkway.setAttribute('position',new T.Float32BufferAttribute(piers,3));
    walkway.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    walkway.setIndex(index);walkway.computeVertexNormals();
    mesh(walkway,planksMaterial,'祥云广场亲水栈道');
    for(const edge of edges)for(let i=1;i<edge.length;i++){
      const [x,z]=edge[i-1],[u,v]=edge[i],L=hypot(u-x,v-z),n=Math.ceil(L/3.4);
      const angle=-Math.atan2(v-z,u-x);
      for(let j=i===1?0:1;j<=n;j++){
        const a=x+(u-x)*j/n,b=z+(v-z)*j/n;
        box(a,12.31,b,.16,4.29,.16,0x61412c);
        box(a,14.46,b,.21,.06,.21,rail);
      }
      for(const h of [13.32,13.89,14.36])
        box((x+u)/2,h,(z+v)/2,L+.07,h<13.49?.31:.10,.13,h>14?rail:0x694830,0,angle);
    }
    submit('桃花岛木栈道');

    // Cedar cabin with a deep front porch, lit transoms and log siding.
    const timber=0x73412b,dark=0x462819,trim=0xcc9055;
    const cabin=(x,y,z,...dims)=>box(-456+x,13.4+y,97.2+z,...dims);
    cabin(0,1.6,0,12,3.2,6.6,timber);
    for(let i=0;i<14;i++)cabin(0,.15+.22*i,0,12.13,.188,6.67,i%3?0xac6a3a:0xa06033);
    for(const side of [-1,1]){
      cabin(side*3.28,4.28,.71,7.09,.27,9.55,winter?0xdbe4ed:0x53312a,0,0,-side*.353);
      for(let i=0;i<11;i++)cabin(side*(.29*i+.22),4.3-.105*i,3.33,.65,2.33-.21*i,.12,0x91502b);
      for(const z of [-3.35,3.4,5.14])cabin(side*5.89,1.62,z,.25,3.24,.25,dark);
      cabin(side*3.18,1.84,3.39,2.98,1.78,.19,dark);
      cabin(side*3.18,1.84,3.5,2.72,1.54,.1,night?0xffbd62:0x6b9caa);
      cabin(side*3.18,1.84,3.56,.1,1.6,.12,trim);
      cabin(side*.18,1.32,3.57,.058,.38,.11,0xf2b467);
      cabin(side*3.18,2.2,3.56,2.78,.1,.12,trim);
    }
    cabin(0,1.34,3.43,2.15,2.68,.2,dark);
    cabin(0,1.36,3.55,.084,2.61,.08,trim);
    cabin(0,3.13,5.18,12.7,.26,.3,timber);
    cabin(0,3.58,5.34,4,.96,.25,dark);
    cabin(0,.045,4.43,12.58,.09,2.4,0xad8964);
    for(const dx of [-5.89,5.89])obstacles.push({x:-456+dx,z:102.34,r:.19});
    for(const side of [-1,1]){
      box(-456+side*9,13.83,114,1.05,.13,4,0x955832);
      for(const dz of [-1.6,1.6])box(-456+side*9,13.6,114+dz,.75,.4,.27,dark);
    }
    submit('祥云广场小木屋',true);
    const plaque=texture(512,128,c=>{
      c.fillStyle='#47301e';c.fillRect(0,0,512,128);
      c.strokeStyle=c.fillStyle='#ffe2a1';c.lineWidth=3;c.strokeRect(4,4,504,120);
      c.textAlign='center';c.textBaseline='middle';c.font='bold 89px serif';c.fillText('祥 云 广 场',256,67);
    });
    mesh(new T.PlaneGeometry(3.88,.92),new T.MeshBasicMaterial({map:plaque}),'祥云广场').position.set(-456,16.98,102.68);

    // Use the mountain's existing leaf and flower atlases and culled batches.
    // A consistent set of trunks keeps the same clearances across devices.
    const peach=[],cherry=[];
    function blossom(x,z,h,stand){
      const fork=grow(x,z,h,.16);
      if(stand)stand.push(fork);
      if(spring)for(let i=0;i<4;i++){
        const a=i*1.57+.46,x1=x+cos(a)*1.42,z1=z+sin(a)*1.42;
        bush(x1,soilY(x,z)+h*.54,z1,3.36,4,true);
      }
    }
    for(const side of [-1,1]){
      for(let i=0;i<7;i++)blossom(-444+i*4.44,174+side*(3.73+.32*sin(i)),5.1+.61*cos(i*3+side),cherry);
      for(let i=0;i<3;i++)blossom(-363+i*7,174+side*(4.5+1.6*(i%2)),4.7+.7*sin(i),peach);
      for(let i=0;i<3;i++){
        const x=-456+side*(4.5+4*i),z=120.6;
        blossom(x,z,4.8);
        if(winter)bush(x,16.4,z,2.8,6,true);
      }
    }
    for(const side of [-1,1]){
      for(let i=0;i<15;i++){
        const x=-450+i*2.44,z=174+side*(4.9+sin(i*1.73)*1.3);
        bush(x,soilY(x,z)-.09,z,.84+.42*rand(),3,false);
      }
      for(let i=0;i<3;i++){
        const x=-456+side*(5+i*2.18),z=104.34;
        bush(x,13.33,z,1.18,5,spring);
      }
      for(let i=0;i<11;i++){
        const x=-365+1.8*i,z=174+side*(5.9+1.42*cos(i));
        bush(x,soilY(x,z)-.06,z,.88+rand()*.78,3,spring&&i%5===0);
      }
    }
    for(let i=0;i<22;i++){
      const a=-2.9+i*.128;
      const x=lake.x+64*cos(a),z=lake.z+52*sin(a);
      if(bankDistance(x,z)<2.5||trail(x,z)<2.5||hypot(x+321,z-111)<5)continue;
      grow(x,z,8.9+i%4,.18);
    }
    // Close the low gaps in the waterside woods and plant the islets.
    // Keep dry margins around the two stopping points on the shore.
    for(const [x,z,h] of [
      [-432,139,8.2],[-427,138,6.1],[-378,132,8.3],[-369,130,10.7],[-364,132,6.8],
      [-317,154,6.6],[-423,108,7.9],[-412,105,7.1],[-447,114,7.5],
      [-418,157,10.7],[-425,157,7.8],[-411,166,8.8],[-392,109,8.1],
      [-365,104,8.8],[-349,109,8.1],[-335,113,7.7],[-303,129,9.7],
      [-357,193,9.5],[-354,201,8.1],[-350,191,7.1],[-393,196,6.6],
      [-432,168,7.8],[-431,165,8.8],[-438,154,7.9],[-400,116,8.9]
    ]){
      if(trail(x,z)<2||bankDistance(x,z)<2||obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+2.4))continue;
      grow(x,z,h,.19);
    }
    // Short mixed stands along dry peninsulas keep the aerial silhouette
    // uneven without another tree mesh per shrub.
    for(let i=0;i<840;i++){
      const x=-444+155*rand(),z=105+104*rand();
      const margin=bankDistance(x,z);
      if(margin<1.15||margin>6.9||trail(x,z)<1.8||hypot(x+321,z-111)<6)continue;
      if(mobile&&i%2)continue;
      bush(x,soilY(x,z)-.13,z,1.24+2.8*rand(),3,spring&&i%13===0);
    }
    // Low green mass on the banks, and cover the abrupt rise uphill
    // behind the cabin. These reuse the existing culled foliage buffers.
    for(let i=0;i<280;i++){
      const x=-483+118*rand(),z=64+31*rand();
      if(trail(x,z)<4||abs(x+456)<8&&z>88||abs(x+493)<6)continue;
      bush(x,soilY(x,z)-.44,z,2.6+rand()*4.1,mobile?2:3);
    }
    for(const {land,points} of shorelines){
      for(const [x,z] of points){
        for(let i=0;i<8;i++){
          const u=x+11*rand()-5.5,v=z+11*rand()-5.5;
          if(bankDistance(u,v)<1.15||trail(u,v)<2.1||hypot(u+321,v-111)<6)continue;
          const r=(land?3.6:1.9)+3.4*rand();
          bush(u,soilY(u,v)-.24,v,r,mobile?2:3,spring&&i===3);
        }
      }
    }
    // A few crossed cutouts instead of hundreds of individual reed stems.
    const reeds=texture(256,192,c=>{
      const palette=summer||spring?['#707836','#5c682c','#8a9641']:['#9b7f4f','#a58e63','#c7aa6a'];
      for(let i=0;i<68;i++){
        const x=28+200*rand(),tip=x+rand()*53-26,y=16+rand()*123;
        c.fillStyle=c.strokeStyle=palette[i%3];
        c.lineWidth=1.65;c.beginPath();c.moveTo(x,192);c.quadraticCurveTo(x,121,tip,y);c.stroke();
        if(i%4){
          c.beginPath();c.moveTo(x,192);c.quadraticCurveTo(x+6,127,tip,y);
          c.quadraticCurveTo(x-5,142,x-1,192);c.fill();
        }else{
          c.lineWidth=4;c.strokeStyle='#8c5e3d';
          c.beginPath();c.moveTo(tip,y);c.lineTo(tip+(tip-x)*.11,y-14);c.stroke();
        }
      }
    });
    for(const {points} of shorelines)for(let j=0;j<points.length;j++){
      const [x,z]=points[j],[u,v]=points[(j+1)%points.length];
      const n=Math.ceil(hypot(x-u,z-v)/3.1);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,a=x+(u-x)*t,b=z+(v-z)*t;
        if(trail(a,b)<2.4||rand()<.28)continue;
        for(let k=0;k<(mobile?2:3);k++){
          const h=.85+rand()*1.12;
          box(a+rand()-.5,11.94,b+rand()-.5,1.7*h,h,1,0xffffff,0,k*1.53+j*.42);
        }
      }
    }
    submit('水岸芦苇',false,new T.PlaneGeometry().translate(0,.5,0),
      new T.MeshLambertMaterial({map:reeds,alphaTest:.46,side:T.DoubleSide}));
    if(summer){
      // Notched, slightly cupped pads and two rings of petals. Bake the
      // whole stand into one batch; no alpha layers or extra render pass.
      const vertices=[],colors=[],triangles=[];
      function add(x,y,z,hex,shade=1){
        ink.set(hex).multiplyScalar(shade);
        colors.push(ink.r,ink.g,ink.b);
        return vertices.push(x,y,z)/3-1;
      }
      function lotus(x,z,size,flower){
        const facing=rand()*2*PI,base=12.124+rand()*.007;
        const tint=[0x648948,0x517d39,0x82a948,0x6d984c][Math.floor(rand()*4)];
        const start=add(x,base,z,0x9dbf65);
        for(let i=0;i<=10;i++){
          const a=facing+i*.591;
          const p=add(x+cos(a)*size,base+.019+.02*sin(a*3),
            z+sin(a)*size*.95,tint,.88+.25*rand());
          if(i)triangles.push(start,p,p-1);
        }
        if(!flower)return;
        const pink=rand()>.38?0xf996ab:0xf38891;
        const width=.143+.05*rand();
        for(let i=0;i<12;i++){
          const a=facing+i*PI/3+(i>5?.52:0),dx=cos(a)*width,dz=sin(a)*width;
          const reach=i>5?.68:1,h=i>5?.23:.159;
          const b=add(x,base+.017,z,0xbe566f);
          const l=add(x+.55*dx+.39*dz,base+.072,z+.55*dz-.39*dx,0xffdedb);
          const r=add(x+.55*dx-.39*dz,base+.072,z+.55*dz+.39*dx,0xffe6e1);
          const tip=add(x+dx*reach,base+h,z+dz*reach,pink);
          triangles.push(b,r,l,l,r,tip);
        }
      }
      for(const [a,b,rx,rz] of [
        [-432,121,5,3.6],[-418,131,8,3.2],[-412,118,4,5],[-399,143,6.5,4],
        [-368,119,5,3.6],[-340,182,6,3.5],[-423,194,8,4.2],[-322,124,6,3.1]
      ])for(let i=0;i<(mobile?60:101);i++){
        const t=rand()*2*PI,r=Math.sqrt(rand());
        const x=a+(cos(t)+.22*sin(t*4))*rx*r,z=b+sin(t)*rz*r;
        // Keep the swimming and diving lanes open even at the outer rim
        // of a full-grown pad.
        if(soilY(x,z)>11.96||trail(x,z)<1||
          (abs(x+414)<3.16&&abs(z-134)<2.58)||(abs(x+326)<4.3&&abs(z-128)<2.8))continue;
        lotus(x,z,.28+.29*rand(),i%7===0);
      }
      const flowers=new T.BufferGeometry();
      flowers.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      flowers.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      flowers.setIndex(triangles);flowers.computeVertexNormals();
      mesh(flowers,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'湿地荷花');
    }
    if(night)return;
    // Attach pairs of short perches to the very forks used by the blossom
    // meshes. Keep the deck and its view down the lake clear.
    for(const [id,a,b] of [[3,0,1],[19,3,4],[10,2,5],[3,4,3],[23,1,2]]){
      const sign=a<3?1:-1;
      extraSeats.push({id,stop:27,canopy:true,face:sign,size:.98,
        home:twig(peach[a],-1.12,sign*.62,.43),refuge:twig(peach[b],1.1,b<3?-.65:.65,.61)});
    }
    for(const [id,a,b] of [[3,1,3],[19,9,11],[10,5,13]]){
      extraSeats.push({id,stop:28,canopy:true,face:-1,size:.95,
        home:twig(cherry[a],1.26,a<7?.42:-.42,.18),refuge:twig(cherry[b],-1.2,.56,.43)});
    }
    verges.push({kind:'peach',point:[-364.55,0,170.82]});
    // A dry contact just above the water, paired with a real post cap.
    // Visitors have a separate pair, leaving the resident's fishery free.
    const [start,end]=rails[0],spacing=(end-start)/Math.ceil((end-start)/3.25);
    const cap=i=>[end-i*spacing,14.68,174-2.34];
    const edge=(x,z)=>[x,soilY(x,z)+.013,z];
    const posts=[cap(2),edge(-367,167.4),cap(3),edge(-364,165)];
    extraSeats.push({id:0,stop:27,home:posts[0],refuge:posts[1],waterside:true,size:1,face:-1});
    const line=12.12,wet=(x,z)=>bankDistance(x,z)<-.45&&abs(z-174)>2.62;
    const fish=Array.from({length:10},(_,i)=>({
      cx:i<5?-373:-367.8,cz:i<5?168.65:164.3,line,r:.64+i*.072,flat:.63,
      a:i*2.4,w:i%2?.19:-.16,bob:i*1.36,size:.17+.009*i,color:i%2?'#9caea8':'#738584'
    }));
    return {fish,feeding:{line,posts,shoals:[],wet},visitor:posts.slice(2)};

  }
  return {stations,paths,near,grade,clear,trail,blocked,birds,create,lake,island,shorelines,walkways,board:(x,z)=>board(x,z)||footbridge(x,z),floor};
})();
