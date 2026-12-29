// 5.0 scenic polish: summit viewing square, bridgehead lookouts and
// interpretation, zoo peacock garden/info boards, and light trailside flowers.
// Everything is placed from the real 5.0 station/bridge coordinates and is
// tested against S.trail / S.walkable / S.board so the walk graph stays clear.
const Dashu5Polish=(()=>{
  // One rooted sprig per instance, replacing the 20-triangle floating
  // icosahedron. A slight lean and the varying leaf heights break up rows.
  function flowerPatch(T,spots,season,name){
    const p=[],rgb=[],tint=new T.Color(),winter=season===3;
    const tri=(a,b,c,col)=>{
      tint.setHex(col);p.push(...a,...b,...c);
      for(let i=0;i<3;i++)rgb.push(tint.r,tint.g,tint.b);
    };
    const head=[.18,1.72,0],leaf=winter?0x968357:0x609748;
    tri([-.067,-1,0],[.085,-1,0],head,leaf);
    tri([0,-1,-.088],[0,-1,.088],head,leaf);
    for(let j=0;j<5;j++){
      const a=j*2*Math.PI/5,x=Math.cos(a),z=Math.sin(a),k=j*.13;
      const root=[k*.093,-.21+k,0],tip=[x*1.16,.47+k,z*1.16];
      const l=[.59*x-.28*z,.51+k,.59*z+.28*x],r=[.59*x+.28*z,.51+k,.59*z-.28*x];
      tri(root,l,r,leaf);
      tri(l,tip,r,winter?0xb7a773:0x769f4b);
      const f=winter?.19:.5;
      tri(head,[.18+x*f-.27*z,1.87,z*f+.27*x],[.18+x*f+.27*z,1.87,z*f-.27*x],winter?0xb78e68:0xffdfbd);
    }
    tri([-.016,1.795,-.096],[.36,1.795,-.12],[.19,1.795,.195],0xffbf48);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
    const patch=new T.InstancedMesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),spots.length);
    const o=new T.Object3D();patch.name=name;
    spots.forEach(([x,y,z,size,col],i)=>{
      o.position.set(x,y,z);o.scale.set(size,size*(.68+.21*Math.sin(i*14.1)),size);
      o.rotation.y=i*2.4;o.updateMatrix();
      patch.setMatrixAt(i,o.matrix);patch.setColorAt(i,tint.setHex(winter?0xfff1e1:col));
    });
    return patch;
  }
  function build({T,scene,bakePaint,night,season,texture,mesh,lambert,ground,S,stations,obstacles,bush,walkPaths,hardscape,terrainAt,lensSamples}){
    const {sin,cos,PI,abs,hypot,min,max}=Math;
    const wood=lambert({color:0x56412f}),wood2=lambert({color:0x6b5038}),stone=lambert({color:0xb3aa95}),stone2=lambert({color:0xc6bea8}),gold=lambert({color:0xba9a5d});
    const metal=lambert({color:0x2e3835});
    const safe=(x,z,m=1)=>S.trail(x,z,true)>m&&S.walkable(x,z)&&!S.board(x,z);
    const clear=(x,z,m=1)=>safe(x,z,m)&&!obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+.35);
    function findSpot(st,rads,minTrail,extra=0){
      for(const rr of rads)for(let k=0;k<32;k++){
        const a=(k+.37)/32*2*PI,x=st.x+cos(a)*rr,z=st.z+sin(a)*rr;
        if(st===stations[5]&&(cos(a)>.6||S.summitDeck(x,z,2.1)))continue;
        if(clear(x,z,minTrail)&&!obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+extra))return {x,z,a};
      }
      return null;
    }
    function addBench(x,z,yaw,prefix='山道'){
      const g=new T.Group();g.position.set(x,ground(x,z),z);g.rotation.y=yaw;scene.add(g);
      mesh(new T.BoxGeometry(1.65,.12,.44),wood,prefix+' · 长凳',false,g).position.y=.48;
      for(const lx of [-.62,.62])mesh(new T.BoxGeometry(.12,.46,.35),stone,prefix+' · 长凳腿',false,g).position.set(lx,.23,0);
      mesh(new T.BoxGeometry(1.65,.43,.08),wood2,prefix+' · 靠背',false,g).position.set(0,.74,-.19);
      return g;
    }
    function addLamp(x,z,prefix='山道',h=2.5){
      const g=new T.Group();g.position.set(x,ground(x,z),z);scene.add(g);
      mesh(new T.CylinderGeometry(.055,.08,h,8),metal,prefix+' · 灯柱',false,g).position.y=h/2;
      mesh(new T.BoxGeometry(.52,.06,.08),metal,prefix+' · 灯臂',false,g).position.y=h;
      for(const dx of [-.2,.2])mesh(new T.SphereGeometry(.13,8,6),lambert({color:0xffdca0,emissive:night?0x80511e:0x46341a}),prefix+' · 灯',false,g).position.set(dx,h+.1,0);
      return g;
    }

    // A single instanced draw per lookout or crossing, culled independently.
    function kit(name,draw){
      const parts=[],part=(x,y,z,w,h,d,col,yaw=0,roll=0)=>parts.push([x,y,z,w,h,d,col,yaw,roll]);
      draw(part);
      const group=new T.InstancedMesh(new T.BoxGeometry(),lambert({color:0xffffff}),parts.length);
      const obj=new T.Object3D(),color=new T.Color();
      parts.forEach(([x,y,z,w,h,d,col,yaw,roll],i)=>{
        obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(0,yaw,roll,'YXZ');obj.updateMatrix();
        group.setMatrixAt(i,obj.matrix);group.setColorAt(i,color.setHex(col));
      });
      group.name=name;group.computeBoundingSphere();scene.add(group);
    }
    const iron=0x394443,cap=0x946236;
    kit('北麓林廊 · 三向步阶',part=>{
      function rail(x,z,u,v,a,b){
        const len=hypot(u-x,v-z),yaw=Math.atan2(z-v,u-x),roll=Math.atan2(b-a,len);
        for(const h of [.33,.65,1.03])
          part((x+u)/2,(a+b)/2+h,(z+v)/2,hypot(len,b-a),.067,h===1.03?.115:.05,h===1.03?cap:iron,yaw,roll);
        const n=Math.ceil(len/1.5);
        for(let i=0;i<=n*3;i++){
          const t=i/(n*3),px=x+(u-x)*t,pz=z+(v-z)*t;
          if(i%3===0)part(px,a+(b-a)*t+.5,pz,.087,1.08,.087,iron);
          obstacles.push({x:px,z:pz,r:.105,overhead:S.underpass(px,pz)});
        }
      }
      for(const f of S.crossing){
        const span=(f.u-f.x)/f.count;
        for(let i=0;i<f.count;i++){
          const x=f.x+(i+.5)*span,y=f.start+(f.end-f.start)*(i+.5)/f.count+.035;
          part(x,y-.21,f.z,span+.002,.42,2.42,i%3?0xbcb8a9:0xb1ad9d);
          part(x+Math.sign(f.start-f.end)*(span*.5-.045),y+.005,f.z,.062,.016,2.24,0x787363);
        }
        for(const s of [-1,1])rail(f.x,f.z+1.17*s,f.u,f.z+1.17*s,f.start,f.end);
      }
      // Abutments and low planting beds break up the long approach.
      for(const [x,z] of [[178,-1088],[209,-1088],[205,-1047]]){
        for(const side of [-1,1])for(let i=0;i<7;i++){
          const u=x+side*(3.4+.42*i),v=z+1.9*sin(i*1.4);
          if(S.trail(u,v,true)>1.25)bush(u,ground(u,v),v,.79+.16*(i%4),3,season===0&&i%3===0);
        }
      }
      const h=32.86;
      part(193.375,h-.17,-1087.79,15.31,.4,2.46,0xaca694);
      rail(185.72,-1088.96,201.03,-1088.96,h,h);
      rail(185.72,-1086.62,191.4,-1086.62,h,h);
      rail(193.74,-1086.62,201.03,-1086.62,h,h);
      part(192.8,h-.18,-1066.61,2.45,.4,40.09,0x9b998a,.011);
      for(let i=0;i<95;i++)part(192.59+.0046*i,h+.033,-1086.4+.421*i,2.36,.042,.413,i%3===0?0x956c49:0xa9815c,.011);
      rail(191.4,-1086.62,191.84,-1046.6,h,h);
      rail(193.74,-1086.62,194.17,-1048.95,h,h);
      rail(191.84,-1046.6,194.18,-1046.6,h,h);
      for(const [x,z] of [[186,-1087.79],[200.7,-1087.79],[192.57,-1087.79],...[0,5].map(i=>[192.65+i*.07,-1081+i*6.5])]){
        // Keep the entire avenue clear, with supports at both abutments.
        const y=ground(x,z)-.52;
        part(x,(h+y)/2-.2,z,.64,h-y-.38,.64,0x8b8b80);
        part(x,y+.52,z,1.04,.53,1.04,0x666a61);
        part(x,h-.51,z,2.18,.28,.69,0x727971);
      }
    });
    for(const p of S.lookouts)kit('山顶眺台 · '+p.bearing+'°',part=>{
      const {x,z,y,dx,dz}=p,yaw=Math.atan2(dx,dz);
      const offset=p.bearing===275?1.65:0;
      const at=(u,v)=>[x+dz*u+dx*(v+offset),z-dx*u+dz*(v+offset)];
      function piece(u,v,h,w,t,d,col){
        const [a,b]=at(u,v);part(a,y+h,b,w,t,d,col,yaw);
      }
      piece(0,0,-.65,5.88,1.30,4.48,0x766f61);
      for(let j=0;j<17;j++)piece(0,(j-8)*.265,.032,5.94,.07,.259,[0x976f4e,0xa47e56,0x936844][j%3]);
      // Keep side entries and both sides of the existing switchback free.
      for(let i=-2;i<=2;i++){
        const u=i*1.36,[a,b]=at(u,2.1);
        if(S.trail(a,b,true)<.06)continue;
        piece(u,2.1,.56,.12,1.09,.12,iron);
        piece(u,2.1,1.135,.16,.065,.16,0xd1ac69);
        obstacles.push({x:a,z:b,r:.14});
        if(i===-2||S.trail(...at(u-1.36,2.1),true)<.06)continue;
        for(const h of [.37,.67,1.04])piece(u-.68,2.1,h,1.36,.068,.095,h>1?cap:iron);
        for(const k of [.34,.68,1.02]){
          const [x,z]=at(u-k,2.1);obstacles.push({x,z,r:.09});
        }
      }
      for(const side of [1,-1]){
        const [a,b]=at(2.53*side,-.4);
        if(S.trail(a,b,true)<1.05)continue;
        for(const k of [-.16,0,.16])piece(2.53*side+k,-.4,.5,.145,.076,1.82,cap);
        for(const k of [-1,.2])piece(2.53*side,k,.26,.42,.45,.23,iron);
        for(const k of [-1,-.4,.2]){
          const [x,z]=at(2.53*side,k);obstacles.push({x,z,r:.26});
        }
        break;
      }
    });

    // ── 1. 山顶观景小广场 ─────────────────────────────────────────────
    {
      const st=stations[5],cx=st.x,cz=st.z,cy=ground(cx,cz);
      // Stone joints align with the compass. Bake the variation once,
      // without an extra draw call for each slab.
      const tiles=document.createElement('canvas');tiles.width=tiles.height=512;
      const ink=tiles.getContext('2d');
      ink.fillStyle='#968d7d';ink.fillRect(0,0,512,512);
      for(let j=0;j<16;j++)for(let i=-1;i<16;i++){
        ink.fillStyle=['#c3baa8','#bbb29f','#c8bfad','#beb5a3'][(i+17+j*7+i*j)%4];
        ink.fillRect(i*32+(j%2)*16,j*32,31,31);
      }
      const tileMap=texture(tiles);tileMap.anisotropy=2;
      const pavingY=cy+.058; // 2 cm above the adjacent timber boards
      const pad=mesh(new T.CylinderGeometry(5.2,5.4,.14,40),lambert({map:tileMap}),'山顶广场 · 石台');pad.position.set(cx,pavingY-.07,cz);
      const step=mesh(new T.CylinderGeometry(5.68,5.88,.08,40),stone2,'山顶广场 · 台阶');step.position.set(cx,cy-.035,cz);
      for(const r of [5.2,3.2,1.55]){
        const rg=mesh(new T.TorusGeometry(r,.04,6,72),gold,'山顶广场 · 石缘');rg.rotation.x=PI/2;rg.position.set(cx,pavingY,cz);rg.scale.z=.22;
      }
      // Fill the remaining timber planters, leaving the viewing axis open.
      for(const [x,z] of S.summitPits){
        if(hypot(x-cx,z-cz)<7.5)continue;
        for(let k=0;k<5;k++)
          bush(x+.48*cos(k*2.4),cy+.06,z+.48*sin(k*2.4),.78+.14*(k%2),3,season===0&&k===3);
      }
      // east-side viewing rail: only where no trail enters the circle
      let prev=null;
      for(let k=0;k<=14;k++){
        const a=-1.05+k*2.1/14,x=cx+cos(a)*5.8,z=cz+sin(a)*5.8;
        if(!safe(x,z,.45)){prev=null;continue;}
        mesh(new T.BoxGeometry(.13,1.05,.13),lambert({color:0x5f6058}),'山顶广场 · 观景栏柱',false).position.set(x,cy+.58,z);
        mesh(new T.BoxGeometry(.22,.12,.22),stone2,'山顶广场 · 观景栏帽',false).position.set(x,cy+1.18,z);
        if(prev){
          const dx=x-prev.x,dz=z-prev.z,L=hypot(dx,dz),rl=mesh(new T.BoxGeometry(.08,.08,L),gold,'山顶广场 · 观景栏',false);
          rl.position.set((x+prev.x)/2,cy+1.04,(z+prev.z)/2);rl.rotation.y=Math.atan2(dx,dz);
        }
        prev={x,z};
      }
      for(const a of [2.2,4.35]){
        const bx=cx+cos(a)*3.8,bz=cz+sin(a)*3.8;
        if(clear(bx,bz,.2))addBench(bx,bz,Math.atan2(cx-bx,cz-bz),'山顶广场').position.y=pavingY;
      }
      for(const a of [.35,2.75,4.65]){
        const lx=cx+cos(a)*4.9,lz=cz+sin(a)*4.9;
        if(clear(lx,lz,.2))addLamp(lx,lz,'山顶广场',2.7).position.y=pavingY;
      }
      // Coin telescope on the city-facing side.
      {
        const a=.045,x=cx+cos(a)*4.7,z=cz+sin(a)*4.7;
        if(clear(x,z,.4)){
          const g=new T.Group();g.position.set(x,pavingY,z);g.rotation.y=Math.atan2(cos(a),sin(a));scene.add(g);
          mesh(new T.CylinderGeometry(.07,.1,1.15,8),metal,'山顶广场 · 望远镜柱',false,g).position.y=.58;
          mesh(new T.BoxGeometry(.2,.22,.62),metal,'山顶广场 · 望远镜',false,g).position.set(0,1.32,0);
          for(const side of [-1,1]){
            const rim=mesh(new T.CylinderGeometry(.13,.16,.12,8),metal,'山顶广场 · 望远镜口',false,g);
            rim.position.set(0,1.32,side*.34);rim.rotation.x=side*PI/2;
          }
        }
      }
      // Summit marker: bronze compass rose in the paving.
      {
        const tick=lambert({color:0xb29158});
        for(let k=0;k<8;k++){const a=k*PI/4,ll=k%2?.62:1.15,bar=mesh(new T.BoxGeometry(.055,.025,ll),tick,'山顶广场 · 方位针',false);bar.position.set(cx+sin(a)*ll*.56,pavingY+.003,cz+cos(a)*ll*.56);bar.rotation.y=a;}
      }
      // small shop on a trail-free side + a wish-tag rack (real summit has a kiosk)
      const kp=findSpot(st,[7.4,8.3,9.2,10.1,11.2,12.2],3.0,3.2);
      if(kp){
        const kg=new T.Group();kg.position.set(kp.x,ground(kp.x,kp.z),kp.z);kg.rotation.y=Math.atan2(cx-kp.x,cz-kp.z);scene.add(kg);
        mesh(new T.BoxGeometry(2.9,.88,2.25),stone,'山顶小卖铺 · 台基',false,kg).position.y=-.28;
        mesh(new T.BoxGeometry(2.5,2.52,1.7),lambert({color:0xeadcc0}),'山顶小卖铺 · 墙',false,kg).position.y=1.4;
        for(const x of [-1.18,1.18])for(const z of [-.76,.76])mesh(new T.BoxGeometry(.12,2.55,.12),wood,'山顶小卖铺 · 木柱',false,kg).position.set(x,1.58,z);
        mesh(new T.BoxGeometry(2.35,.11,.62),wood,'山顶小卖铺 · 柜台',false,kg).position.set(0,.92,1.12);
        mesh(new T.BoxGeometry(2.0,.9,.07),lambert({color:0x263a35}),'山顶小卖铺 · 窗口',false,kg).position.set(0,1.65,.88);
        for(const sd of [-1,1]){const rf=mesh(new T.BoxGeometry(3.35,.15,1.45),lambert({color:0x46534a}),'山顶小卖铺 · 瓦顶',false,kg);rf.position.set(0,2.95,sd*.62);rf.rotation.x=sd*.4;}
        mesh(new T.BoxGeometry(3.45,.18,.25),lambert({color:0x33403a}),'山顶小卖铺 · 脊',false,kg).position.y=3.24;
        const c=document.createElement('canvas');c.width=512;c.height=150;const q=c.getContext('2d');Patina.sign(q,'山顶小卖铺','trail','',68);
        const pl=mesh(new T.PlaneGeometry(1.78,.49),new T.MeshBasicMaterial({map:texture(c)}),'山顶小卖铺 · 招牌',false,kg);pl.position.set(0,2.39,.87);
        // wish-tag rack beside the stall
        for(const x of [-2.1,-3.4])mesh(new T.BoxGeometry(.12,2.1,.12),wood,'山顶许愿架 · 柱',false,kg).position.set(x,.6,.6);
        for(const y of [1.34,1.55])mesh(new T.BoxGeometry(1.35,.07,.07),wood,'山顶许愿架 · 横杆',false,kg).position.set(-2.76,y,.6);
        for(let j=0;j<7;j++){const tag=mesh(new T.BoxGeometry(.15,.30,.045),lambert({color:j%2?0xb8392e:0xd7a55a}),'山顶许愿牌',false,kg);tag.position.set(-3.33+j*.19,1.22+(j%3)*.07,.66);tag.rotation.z=(j%3-1)*.08;}
        obstacles.push({x:kp.x,z:kp.z,r:1.9});
      }
    }

    // ── 2. 诺亚方舟观景桥：桥头平台、桥面解说、望远镜与桥灯 ──────────
    if(S.zooBridge){
      const zb=S.zooBridge,bp=zb.pts,by=zb.ys,zn=bp.length-1,zh=zb.width*.5;
      for(const [e,label] of [[0,'桥首'],[zn,'桥尾']]){
        const p=bp[e],px=p[0],pz=p[1],py=ground(px,pz);
        const pad=mesh(new T.CylinderGeometry(3.35,3.55,.13,28),stone,'观景桥 · '+label+'石台',false);pad.position.set(px,py+.06,pz);
        const rg=mesh(new T.TorusGeometry(3.35,.07,5,30),gold,'观景桥 · '+label+'石缘',false);rg.rotation.x=PI/2;rg.position.set(px,py+.135,pz);
        for(const a of [.5,2.4,4.2]){
          const bx=px+cos(a)*2.7,bz=pz+sin(a)*2.7;
          if(clear(bx,bz,.4))addBench(bx,bz,Math.atan2(px-bx,pz-bz),'观景桥 '+label);
        }
      }
      // Face the deck from the outside of the rail, above the cap even
      // on the sloped approaches. Use the same normal as the rail posts.
      const panels=[
        [13,'桥下 · 猛兽散放区',['东北虎 · 非洲狮 · 豹 · 羊','在桥上俯瞰林间行进的猛兽。','请留在栏杆内，不投喂、不喧哗。']],
        [29,'林下 · 黑熊与狼',['黑熊、狼和白虎也在这片林子安家。','黑熊偶尔会爬树、在水池里嬉水。']],
        [42,'诺亚方舟 · 观景桥',['沿着弯曲的桥面，可以俯瞰林下的猛兽。','步道全长约 '+zb.metres+' 米，沿途有四处遮阳篷。']]
      ];
      for(const [i,title,lines] of panels){
        const a=bp[max(0,i-1)],b=bp[min(zn,i+1)],tx=b[0]-a[0],tz=b[1]-a[1],tl=hypot(tx,tz)||1;
        const nx=-tz/tl,nz=tx/tl,px=bp[i][0]+nx*(zh+.10),pz=bp[i][1]+nz*(zh+.10);
        const grp=new T.Group();grp.position.set(px,by[i]+1.77,pz);grp.rotation.y=Math.atan2(-nx,-nz);scene.add(grp);
        // A short guard on the rail lets a visitor approach from either end
        // without crossing the sign plane. It adds no scene raycasts.
        for(let k=-2;k<=2;k++)obstacles.push({x:px+.36*k*nz,z:pz-.36*k*nx,r:.09});
        const c=document.createElement('canvas');c.width=640;c.height=300;const q=c.getContext('2d');
        Patina.panel(q,title,'trail');
        q.fillStyle='#f8e5ae';q.font='bold 41px sans-serif';q.textAlign='left';q.fillText(title,28,56,586);q.fillStyle='#c7a968';q.fillRect(26,70,588,2);
        q.fillStyle='#d8e1cb';q.font='22px sans-serif';lines.forEach((l,j)=>q.fillText(l,28,112+j*47,584));
        const mat=new T.MeshBasicMaterial({map:texture(c)});
        const bd=mesh(new T.PlaneGeometry(1.6,.75),mat,'观景桥 · 解说牌',false,grp);bd.position.set(0,0,.04);
        mesh(new T.BoxGeometry(.105,.29,.17),metal,'观景桥 · 托架',false,grp).position.set(0,-.53,.037);
        mesh(new T.BoxGeometry(1.66,.81,.06),wood,'观景桥 · 解说牌框',false,grp).position.z=0;
      }
      // bridge lamps + one coin telescope at a canopy bay
      for(const i of [6,21,38,54]){
        const ax=bp[max(0,i-1)],bx=bp[min(zn,i+1)],tx=bx[0]-ax[0],tz=bx[1]-ax[1],tl=hypot(tx,tz)||1,nx=-tz/tl,nz=tx/tl;
        const px=bp[i][0]+nx*(zh+.06),pz=bp[i][1]+nz*(zh+.06),py=by[i];
        mesh(new T.CylinderGeometry(.055,.07,1.35,8),metal,'观景桥 · 灯柱',false).position.set(px,py+.67,pz);
        mesh(new T.SphereGeometry(.14,8,6),lambert({color:0xffdd9e,emissive:night?0x80511e:0x49351a}),'观景桥 · 灯',false).position.set(px,py+1.42,pz);
      }
      {
        const i=20,ax=bp[i-1],bx=bp[i+1],tx=bx[0]-ax[0],tz=bx[1]-ax[1],tl=hypot(tx,tz)||1,nx=-tz/tl,nz=tx/tl;
        const px=bp[i][0]-nx*(zh-.18),pz=bp[i][1]-nz*(zh-.18),grp=new T.Group();grp.position.set(px,by[i],pz);grp.rotation.y=Math.atan2(tx,tz);scene.add(grp);
        mesh(new T.CylinderGeometry(.06,.09,1.05,8),metal,'观景桥 · 望远镜柱',false,grp).position.y=.52;
        mesh(new T.BoxGeometry(.2,.22,.54),metal,'观景桥 · 望远镜',false,grp).position.set(0,1.12,.12);
        mesh(new T.CylinderGeometry(.11,.14,.12,8),metal,'观景桥 · 望远镜口',false,grp).position.set(0,1.12,.4);
      }
    }

    // ── 3. 动物园：入口孔雀园 + 长颈鹿/松鼠猴科普牌 ────────────────

    // The old eyespots were back-facing behind a translucent disc. One
    // alpha-tested fan serves all four ornamental birds from either side.
    let fanMaterial;
    function plumage(){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
      const ctx=canvas.getContext('2d');
      ctx.translate(128,182);ctx.scale(1,1.4);
      function oval(y,w,h,fill){
        ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(0,-y,w,h,0,0,PI*2);ctx.fill();
      }
      for(const [r,n] of [[116,23],[84,17],[53,11]]){
        for(let i=0;i<n;i++){
          ctx.save();ctx.rotate(1.72*(2*i/(n-1)-1));
          const length=r+2.1*sin(i*7.3);
          oval(length/2,11,length/2,['#21543b','#27624a','#376e4d'][i%3]);
          oval(length*.66,9,length*.34,'#337555');
          oval(length*.45,.87,length*.45,'#a4ae62');
          oval(length-11,7.5,9,'#be8839');oval(length-11,6.1,7.1,'#acc85e');
          oval(length-10,5.7,5.6,'#149790');oval(length-9,4.1,4.2,'#173d70');
          oval(length-8,2.7,2.6,'#191b38');
          ctx.restore();
        }
      }
      const map=texture(canvas);map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
      return lambert({map,alphaTest:.48,side:T.DoubleSide});
    }
    function peacock(px,pz,yaw,s){
      const perch=new T.Group(),g=new T.Group();
      perch.position.set(px,ground(px,pz),pz);perch.rotation.y=yaw;perch.scale.setScalar(s);scene.add(perch);
      const blue=lambert({color:0x1e5fa3}),deep=lambert({color:0x173e6c}),teal=lambert({color:0x2e8b83}),pale=lambert({color:0x9bd6ce}),goldb=lambert({color:0xd3ae5d});
      mesh(new T.SphereGeometry(.30,10,7),blue,'孔雀园 · 孔雀身',false,g).position.set(0,.78,0);g.children.at(-1).scale.set(1,1.05,1.55);
      mesh(new T.SphereGeometry(.13,8,6),blue,'孔雀园 · 孔雀头',false,g).position.set(0,1.29,.25);
      mesh(new T.CylinderGeometry(.075,.1,.38,7),teal,'孔雀园 · 孔雀颈',false,g).position.set(0,1.06,.14);
      mesh(new T.ConeGeometry(.045,.16,6),goldb,'孔雀园 · 孔雀喙',false,g).position.set(0,1.27,.42);g.children.at(-1).rotation.x=PI/2;

      for(const a of [-1,1]){
        mesh(new T.BoxGeometry(.04,.55,.045),wood2,'腿',false,g).position.set(.115*a,.25,0);
        mesh(new T.BoxGeometry(.063,.05,.19),wood2,'趾',false,g).position.set(.115*a,.025,.06);
        const wing=mesh(new T.SphereGeometry(1,8,5),deep,'翼',false,g);
        wing.scale.set(.115,.18,.33);wing.position.set(.226*a,.79,-.06);
        mesh(new T.SphereGeometry(.045,7,5),pale,'眼周',false,g).position.set(.107*a,1.3,.288);
        mesh(new T.SphereGeometry(.023,6,4),deep,'眼',false,g).position.set(.137*a,1.305,.303);
      }
      for(const a of [-1,0,1]){
        const stalk=mesh(new T.CylinderGeometry(.009,.006,.15,4),deep,'羽冠',false,g);
        stalk.position.set(a*.027,1.466,.23);stalk.rotation.z=-a*.38;
        mesh(new T.SphereGeometry(.031,5,4),teal,'羽尖',false,g).position.set(a*.055,1.54,.23);
      }
      bakePaint(g,'孔雀园 · 孔雀身',perch);
      const fan=mesh(new T.PlaneGeometry(2.32,2.32),fanMaterial??=plumage(),'孔雀园 · 尾屏',false,perch);
      fan.position.set(0,1.14,-.482);fan.rotation.x=-.21;
    }
    function infoBoard(st,title,lines,name){
      const sp=findSpot(st,[5.5,6.5,7.5,8.5,9.5],1.8,1.0);if(!sp)return;
      const g=new T.Group();g.position.set(sp.x,ground(sp.x,sp.z),sp.z);g.rotation.y=Math.atan2(st.x-sp.x,st.z-sp.z);scene.add(g);
      for(const x of [-1.05,1.05]){
        const y=ground(sp.x+x*cos(g.rotation.y),sp.z-x*sin(g.rotation.y))-g.position.y-.15;
        mesh(new T.BoxGeometry(.12,1.8-y,.12),wood,name+' · 柱',false,g).position.set(x,(1.8+y)/2,0);
      }
      mesh(new T.BoxGeometry(2.5,.9,.14),lambert({color:0x173a2f}),name+' · 框',false,g).position.y=1.85;
      const c=document.createElement('canvas');c.width=768;c.height=276;const q=c.getContext('2d');Patina.panel(q,title,'trail');q.fillStyle='#f4e1a9';q.textAlign='left';q.font='bold 58px sans-serif';q.fillText(title,34,72,690);q.fillStyle='#c4a361';q.fillRect(30,92,708,2);q.fillStyle='#d6e0ce';q.font='28px sans-serif';lines.forEach((l,j)=>q.fillText(l,34,134+j*38,690));
      const bd=mesh(new T.PlaneGeometry(2.3,.83),new T.MeshBasicMaterial({map:texture(c)}),name,false,g);bd.position.set(0,1.85,.073);const bk=bd.clone();bk.rotation.y=PI;bk.position.z=-.073;g.add(bk);
    }
    {
      const zs=stations[36];
      let pc=null;
      for(const rr of [22,23,24,25.5,27]){for(const da of [0,.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4,1.75,-1.75]){
        const a=-PI/2+da,x=zs.x+cos(a)*rr,z=zs.z+sin(a)*rr;
        if(Math.abs(x-zs.x)<21&&z>zs.z-21)continue;
        if(clear(x,z,3.0)&&!obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+3.2)){pc={x,z,a};break}
      }if(pc)break;}
      if(pc){
        const g=new T.Group();g.position.set(pc.x,ground(pc.x,pc.z),pc.z);g.rotation.y=Math.atan2(zs.x-pc.x,zs.z-pc.z);scene.add(g);
        // Thai-inspired open pavilion: four posts, two red-gold roofs, teal trim.
        mesh(new T.BoxGeometry(4.4,.24,3.18),stone,'孔雀园 · 台基',false,g).position.set(0,.12,0);
        for(const x of [-1.5,1.5])for(const z of [-.9,.9])mesh(new T.BoxGeometry(.18,2.8,.18),lambert({color:0xd8c28e}),'孔雀园 · 柱',false,g).position.set(x,1.55,z);
        for(const y of [2.82,2.54])for(const side of [-1,1])mesh(new T.BoxGeometry(3.6,.11,.2),lambert({color:0x9b3a2e}),'孔雀园 · 檐梁',false,g).position.set(0,y,side*.9);
        const r1=mesh(new T.ConeGeometry(3.2,.9,4),lambert({color:0x9e3a2d}),'孔雀园 · 屋顶',false,g);r1.rotation.y=PI/4;r1.position.y=3.45;
        const r2=mesh(new T.ConeGeometry(2.25,.8,4),gold,'孔雀园 · 屋顶',false,g);r2.rotation.y=PI/4;r2.position.y=4.13;
        mesh(new T.SphereGeometry(.18,8,6),gold,'孔雀园 · 顶珠',false,g).position.y=4.7;
        for(const z of [-.98,.98])mesh(new T.BoxGeometry(3.3,.35,.12),lambert({color:0xb24a30}),'孔雀园 · 栏板',false,g).position.set(0,.55,z);
        const c=document.createElement('canvas');c.width=768;c.height=190;const q=c.getContext('2d');Patina.sign(q,'孔 雀 园','trail','蓝孔雀 · 白孔雀 · 泰国风格孔雀园',82);
        const pl=mesh(Patina.board(T,2.7,.67,.102),new T.MeshBasicMaterial({map:texture(c)}),'孔雀园 · 招牌',false,g);pl.position.set(0,2.73,1.04);
        obstacles.push({x:pc.x,z:pc.z,r:2.6});
        const oyaw=Math.atan2(zs.x-pc.x,zs.z-pc.z);
        for(const [lx,lz,ry,ss] of [[3.1,1.3,.7,.95],[-2.4,1.8,-.4,.82],[2.9,-2.1,2.0,.78],[-2.6,-2.2,2.7,.9]]){
          const wx=pc.x+lx*cos(oyaw)+lz*sin(oyaw),wz=pc.z-lx*sin(oyaw)+lz*cos(oyaw);
          if(S.trail(wx,wz,true)>.7&&S.walkable(wx,wz))peacock(wx,wz,ry,ss);
        }
      }
      infoBoard(stations[42],'长颈鹿 · 疏林草原的巨人',['陆地上最高的动物，成年约 4–5 米高。','以树叶为主食，舌头可达 45 厘米。','请勿投喂，拍照时保持安静。'],'动物园 · 长颈鹿科普牌');
      infoBoard(stations[43],'松鼠猴 · 树冠上的小精灵',['来自中南美洲，体重约 1 公斤。','群居、善攀爬，常在树冠与绳索间跳跃。','请勿投喂，也不要伸手逗弄。'],'动物园 · 松鼠猴科普牌');
    }

    // ── 5. 西扩小湖岸线：睡莲/荷叶、香蒲、岸石与桃花岛亲水木台 ─────
    {
      const westLakes=S.lakes.filter(l=>l.x<-900&&l.x>-2150&&l.area>2500);
      const pads=[],blooms=[],reeds=[],stones=[],sectorChord=2*sin(PI/72);
      for(const l of westLakes){
        for(let k=0;k<72;k++){
          const a=k/72*2*PI,r=l.edge(a);
          // In narrow coves several survey rays converge on the same
          // stone-sized patch. Keep room for foliage and its shoreline.
          if(r*sectorChord<.55)continue;
          if(season!==3&&k%(season===1?2:4)===0){
            const rr=r*(.82+.1*((k*3)%5)/4),x=l.x+cos(a)*rr,z=l.z+sin(a)*rr;
            // Inlet banks can cross a radial sample well inside the lake.
            if(terrainAt(x,z)<l.y-.12){
              pads.push([x,l.y+.035,z,.28+.16*((k*5)%4)/3]);
              if(season===1&&k%8===0)blooms.push([x,l.y+.09,z,.14]);
            }
          }
          // Root each stand below the waterline. Vary the offsets within
          // a pocket instead of stamping one regular ring around the lake.
          if(k%5===0){
            const q=a+.033*sin(k*1.73+l.z),rr=l.edge(q)*(.975+.017*cos(k+l.x));
            const x=l.x+cos(q)*rr,z=l.z+sin(q)*rr,bed=terrainAt(x,z);
            if(bed<l.y+.08&&S.trail(x,z,true)>.55){
              const h=l.y-bed+1.07+.23*sin(k*3.72+l.z);
              reeds.push([x,bed-.08,z,h]);
            }
          }
          if(k%4===0){
            const q=a+.054*sin(k*2.54+l.x),rr=l.edge(q);
            for(let offset=.1;offset<3;offset+=.25){
              const x=l.x+cos(q)*(rr+offset),z=l.z+sin(q)*(rr+offset);
              if(S.trail(x,z,true)<.68)break;
              const y=terrainAt(x,z);
              if(y<l.y-.055)continue;
              stones.push([x,y,z]);break;
            }
          }
        }
      }
      if(pads.length){
        const im=new T.InstancedMesh(new T.CircleGeometry(1,10),lambert({color:0xffffff,side:T.DoubleSide}),pads.length);im.name='西扩湖岸 · 睡莲叶';const dm=new T.Object3D(),col=new T.Color(),cs=season===2?[0x8b8345,0x807440,0x736335,0x847c42]:[0x4f7b51,0x5e8b54,0x436b47,0x6c915a];
        lensSamples.push(im);
        pads.forEach((p,i)=>{dm.position.set(p[0],p[1],p[2]);dm.rotation.set(-PI/2,0,i*.7);dm.scale.set(p[3],p[3]*.8,1);dm.updateMatrix();im.setMatrixAt(i,dm.matrix);im.setColorAt(i,col.setHex(cs[i%4]));});im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;scene.add(im);
      }
      if(blooms.length){const im=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),lambert({color:0xffffff}),blooms.length);im.name='西扩湖岸 · 睡莲花';const dm=new T.Object3D(),col=new T.Color(),cs=[0xf4c9d4,0xf0a9ba,0xf7e4e8];blooms.forEach((p,i)=>{dm.position.set(p[0],p[1],p[2]);dm.scale.setScalar(p[3]);dm.updateMatrix();im.setMatrixAt(i,dm.matrix);im.setColorAt(i,col.setHex(cs[i%3]));});im.instanceMatrix.needsUpdate=true;if(im.instanceColor)im.instanceColor.needsUpdate=true;scene.add(im);}
      if(reeds.length){
        const tint=[0x89a163,0x70894c,0xb39b5e,0x998262][season];
        const im=new T.InstancedMesh(new T.ConeGeometry(.045,1,5),lambert({color:tint}),reeds.length);
        im.name='西扩湖岸 · 香蒲芦苇';
        lensSamples.push(im);
        const dm=new T.Object3D();
        reeds.forEach(([x,y,z,h],i)=>{
          dm.position.set(x,y+h/2,z);dm.scale.set(1,h,1);
          dm.rotation.set(0,i*1.4,.06*((i%3)-1));dm.updateMatrix();im.setMatrixAt(i,dm.matrix);
        });
        scene.add(im);
      }
      if(stones.length){
        const im=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),lambert({color:0x8e8b7f}),stones.length);
        im.name='西扩湖岸 · 岸石';
        const dm=new T.Object3D();
        stones.forEach(([x,y,z],i)=>{
          const s=.39+.13*cos(i*1.79);
          dm.position.set(x,y+s*.13,z);dm.scale.set(s,.55*s,s*1.15);
          dm.rotation.set(0,i*1.1,0);dm.updateMatrix();im.setMatrixAt(i,dm.matrix);
        });
        scene.add(im);
      }
      // 桃花岛小湖：伸向水面的木质亲水台，和岸线植物一起补全“小湖边”的近景。
      const st=stations[27],lk=westLakes.slice().sort((a,b)=>hypot(a.x-st.x,a.z-st.z)-hypot(b.x-st.x,b.z-st.z))[0];
      if(lk){
        // +v points uphill to the path. Stay on the walkable lip of the
        // bank, with a level floor over the slope and an open inland end.
        const angle=Math.atan2(st.z-lk.z,st.x-lk.x),r=lk.edge(angle),dx=cos(angle),dz=sin(angle);
        const at=(u,v)=>[lk.x+dx*(r+v)+dz*u,lk.z+dz*(r+v)-dx*u];
        const yaw=Math.atan2(dx,dz),top=st.H+.09,[cx,cz]=at(0,3.25);
        // Index the visible boards themselves for footsteps, with no raised
        // cosmetic layer above the collision surface.
        const deck=new T.InstancedMesh(new T.BoxGeometry(4.2,.16,1/6),lambert({color:0xffffff}),21);
        deck.name='桃花岛 · 亲水木台';
        const matrix=new T.Matrix4(),tint=new T.Color();
        for(let i=0;i<deck.count;i++){
          deck.setMatrixAt(i,matrix.makeTranslation(0,0,(i-10)/6));
          deck.setColorAt(i,tint.setHex([0x805c41,0x916c4c,0x886345,0x89674c,0x805e45][i%5]));
        }
        deck.position.set(cx,top-.08,cz);deck.rotation.y=yaw;
        scene.add(deck);
        walkPaths.push(deck);
        hardscape.push({x:cx,z:cz,r:2.55});
        kit('桃花岛 · 亲水台梁柱与围栏',part=>{
          function block(u,v,y,w,h,d,color){
            const [x,z]=at(u,v);
            part(x,top+y,z,w,h,d,color,yaw);
          }
          function stop(u,v,r=.11){
            const [x,z]=at(u,v);
            obstacles.push({x,z,r});
          }
          const dark=0x503a2b,oak=0x805c3e;
          for(const u of [-1.86,0,1.86]){
            // Inset the beam ends and seat the posts inside each beam.
            // No dark timber face should coincide with a visible plank.
            block(u,3.25,-.25,.2,.22,3.42,dark);
            for(const v of [1.75,3.36]){
              const cap=-.31,h=top+cap-lk.y+.25;
              block(u,v,cap-h/2,.18,h,.22,dark);
            }
          }
          // Keep the lakeside rail back from the steep drop. Its posts and
          // collision samples use the same coordinates, including corners.
          function rail(u,v,x,z,join=false){
            const w=abs(x-u),d=abs(z-v),n=Math.ceil((w+d)/.36);
            for(const h of [.39,.83])block((x+u)/2,(z+v)/2,h,w+.09,.082,d+.09,h>.5?oak:dark);
            for(let i=join?1:0;i<=n;i++){
              const a=u+(x-u)*i/n,b=v+(z-v)*i/n;
              stop(a,b);
              if(i%3===0||i===n)block(a,b,.45,.11,.9,.11,dark);
            }
          }
          rail(-1.98,1.78,1.98,1.78);
          // The trail bends away from the left corner. Close that drop
          // and leave the level, paved 3.2 m approach open to the station.
          for(const u of [-1.98,1.98])rail(u,1.78,u,4.94,true);
          rail(-1.98,4.94,-1.21,4.94,true);
          block(-1.63,2.94,.38,.46,.095,1.45,oak);
          for(const v of [2.41,3.47])block(-1.63,v,.17,.39,.34,.11,dark);
          for(let i=0;i<=4;i++)stop(-1.63,2.36+i*.29,.21);
        });
      }
    }

    // ── 4. 环山路/登顶路：低矮路肩野花、少量长凳与灯 ───────────────
    {
      const flowerCols=[0xffdf9c,0xfab0b5,0xf6edf0,0xd5a8d3,0xf6ae7d];
      const flowers=[];let bi=0,li=0;
      function plantFlower(x,z){flowers.push([x,ground(x,z),z,.16+(flowers.length%3)*.05,flowerCols[flowers.length%flowerCols.length]]);}
      for(const rd of S.roads){
        if(!(rd.kind==='ring'||rd.kind==='summit'||rd.kind==='north'||rd.name==='北门入口大道'))continue;
        const pts=rd.points,off=rd.width*.5+1.25;let run=0;
        for(let i=1;i<pts.length;i++){
          const ax=pts[i-1][0],az=pts[i-1][1],bx=pts[i][0],bz=pts[i][1],L=hypot(bx-ax,bz-az),dx=(bx-ax)/L,dz=(bz-az)/L;
          for(let t=run;t<L;t+=19){
            for(const side of [-1,1]){
              const x=ax+dx*t-dz*off*side,z=az+dz*t+dx*off*side;
              if(S.trail(x,z,true)<.9||!S.walkable(x,z)||S.board(x,z))continue;
              if(obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+.5))continue;
              if(flowers.length<760&&!S.entranceYard(x,z)){plantFlower(x,z);plantFlower(x+.3,z+.22);plantFlower(x-.27,z-.2);if(flowers.length%3===0)plantFlower(x+.12,z-.28);}
              if((bi++%119)===0)addBench(x+dx*1.2,z+dz*1.2,Math.atan2(-dz,dx),'环山路');
              if((li++%173)===0)addLamp(x-dx*1.2,z-dz*1.2,'环山路',2.3);
            }
          }
          run=(run+ (L-run)%26+26)%26; // keep spacing roughly regular across bend
          if(run===0)run=6;
        }
      }
      if(flowers.length)scene.add(flowerPatch(T,flowers,season,'山路花境'));
    }
  }
  return {build,flowerPatch};
})();
