// 5.0 entrance architecture, rebuilt from real entrance photos rather than
// invented gate types. North: the grey four-column, three-bay stone archway
// at 雪霁山庄, whose frieze reads 蜀山森林公园. South: the narrow 望江西路
// lane beside 新华学院 with a timber guard booth and barrier. West: the
// 大蜀山西出入口 road gate with its blue tree sign, round kiosk and guard
// booth. Only north has a forecourt; the other two are compact road entries.
const Dashu5Gates=(()=>{
  function build({T,scene,finish,night,season,texture,mesh,lambert,geometry,entryPath,northPath,soil,ground,paving,obstacles,occluders,grow,gateSites,walkPaths,contacts,twig,lensSamples}){
    const {cos,sin,PI,abs,hypot,min,max}=Math;
    const site=i=>gateSites.find(s=>s.i===i);
    const N=site(22),S=site(23),W=site(24);
    if(!N||!S||!W)return;
    const place=(s,u,d)=>[s.x+u*cos(s.yaw)-d*sin(s.yaw),s.z+u*sin(s.yaw)+d*cos(s.yaw)];
    // Record the actual tops as the geometry is built. Never infer a
    // perch from a collision circle (the supporting prop may be offset).
    function seat(s,u,d,h,layer){
      if(night||!contacts)return;
      const [x,z]=place(s,u,d),list=contacts.get(s.i);
      if(!list.some(p=>hypot(p[0]-x,p[2]-z)<.95))list.push(Object.assign([x,gateY(s)+h,z],{layer}));
    }
    function vergeTree(s,u,d,h,r){
      const [x,z]=place(s,u,d),tree=grow(x,z,h,r);
      if(!night&&tree&&contacts&&d<s.spawn+1){
        const side=Math.sign(u);
        contacts.get(s.i).push(twig(tree,-side*1.65*cos(s.yaw),-side*1.65*sin(s.yaw),-.64));
      }
    }
    const surface=(s,u,d)=>{const q=place(s,u,d);return max(ground(q[0],q[1]),paving(q[0],q[1]));};
    const addObstacle=(s,u,d,r)=>{const q=place(s,u,d);obstacles.push({x:q[0],z:q[1],r});};
    // Sample whole runs, including their joints. These footprints go into
    // the same spatial bins for walking, vehicles and route planning.
    function blockRun(s,u,d,x,z,r=.24){
      const n=Math.ceil(hypot(x-u,z-d)/(2*r));
      for(let j=0;j<=n;j++)addObstacle(s,u+(x-u)*j/n,d+(z-d)*j/n,r);
    }
    // One static batch per entrance. Uprights stay vertical while the
    // sill, coping and rails follow the grade between consecutive posts.
    function boundary(s,g,name,lines){
      const parts=[],temp=new T.Object3D(),stone=s===N,iron=stone?0x394746:0x2c5144;
      const cap=season===3?0xe6ecee:stone?0xb1b7b3:0x546962;
      function box(x,y,z,w,h,t,c,yaw,slope=0){
        temp.position.set(x,y,z);temp.scale.set(w,h,t);
        temp.rotation.set(0,yaw,slope,'YXZ');temp.updateMatrix();
        parts.push([temp.matrix.clone(),c]);
      }
      for(const line of lines){
        let prev;
        for(let j=1;j<line.length;j++){
          const [a,b]=line[j-1],[x,z]=line[j],dx=x-a,dz=z-b;
          const n=Math.ceil(hypot(dx,dz)/2.42),yaw=Math.atan2(-dz,dx);
          const start=obstacles.length;
          blockRun(s,a,b,x,z);
          // The fence is much lower than a tree with the same radius.
          for(let i=start;i<obstacles.length;i++){
            const o=obstacles[i];
            o.top=max(ground(o.x,o.z),paving(o.x,o.z))+1.555;
          }
          for(let k=prev?1:0;k<=n;k++){
            const u=a+dx*k/n,d=b+dz*k/n,y=surface(s,u,d)-gateY(s)+.05;
            const pier=stone&&(k%3===0||k===n),w=pier?.39:.13;
            box(u,y+.61,d,w,1.67,w,pier?0x919994:iron,yaw);
            box(u,y+1.46,d,w+.06,.09,w+.06,cap,yaw);
            if(s===W&&u>4&&u<9&&d>0)seat(s,u,d,y+1.505,'rail');
            box(u,y+.14,d,w+.07,.44,w+.07,pier?0x747f80:0x81867d,yaw);
            if(prev){
              const [l,m,h]=prev,X=(l+u)/2,Z=(m+d)/2,Y=(h+y)/2;
              const length=hypot(u-l,d-m),slope=Math.atan2(y-h,length);
              const beam=(at,height,t,c)=>box(X,Y+at,Z,hypot(length,y-h)+.02,height,t,c,yaw,slope);
              beam(.02,.47,.24,stone?0x858d89:0x797e72);
              beam(.27,.075,.27,cap);
              beam(.43,.065,.08,iron);beam(1.31,.074,.095,iron);
              const count=Math.ceil(length/.215);
              for(let i=1;i<count;i++){
                const f=i/count;
                box(l+(u-l)*f,h+(y-h)*f+.88,m+(d-m)*f,.034,1.01,.042,iron,yaw);
              }
            }
            prev=[u,d,y];
          }
        }
      }
      const fence=new T.InstancedMesh(new T.BoxGeometry(),lambert({}),parts.length);
      const tint=new T.Color();
      parts.forEach(([matrix,c],i)=>{fence.setMatrixAt(i,matrix);fence.setColorAt(i,tint.setHex(c))});
      fence.name=name;g.add(fence);
    }
    const gateY=s=>ground(s.x,s.z);
    function gateGroup(s){
      const q=place(s,0,0),g=new T.Group();
      g.position.set(q[0],gateY(s),q[1]);g.rotation.y=-s.yaw;scene.add(g);return g;
    }
    // A prop group follows the gate's local u/d frame and sits on the actual
    // rendered surface (ground or raised paving), not on a fixed datum.
    function prop(s,g,u,d,dy=.08){
      const q=place(s,u,d),pg=new T.Group();
      pg.position.set(u,surface(s,u,d)+dy-gateY(s),d);g.add(pg);return pg;
    }
    function pave(s,name,u0,u1,d0,d1,mat,dy=.08,nu,nd){
      nu=nu||max(2,Math.ceil((u1-u0)/2.2));
      nd=nd||max(2,Math.ceil((d1-d0)/2.2));
      const p=[],uv=[],ix=[];
      for(let j=0;j<=nd;j++){
        const d=d0+(d1-d0)*j/nd;
        for(let k=0;k<=nu;k++){
          const u=u0+(u1-u0)*k/nu,q=place(s,u,d);
          p.push(q[0],surface(s,u,d)+dy,q[1]);
          if(mat===northPath)uv.push(.5+u/(2*s.halfW),(d-s.d0)/(s.d1-s.d0));
          else uv.push(q[0]/3.6,q[1]/3.6);
        }
      }
      for(let j=0;j<nd;j++)for(let k=0;k<nu;k++){
        const a=j*(nu+1)+k;ix.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1);
      }
      const slab=mesh(geometry(p,uv,ix),mat,name,false,scene);
      walkPaths.push(slab);return slab;
    }
    function labelTexture(text,color,w,h){
      const key=[text,color,w,h].join('|');
      if(labelCache.has(key))return labelCache.get(key);
      const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
      const q=c.getContext('2d');
      if(text==='蜀山森林公园'){
        // The north gate inscription is cut directly into the stone lintel.
        q.textAlign='center';q.textBaseline='middle';
        q.font='bold 144px "Kaiti SC","STKaiti","Songti SC","Noto Serif CJK SC",serif';
        const pigment=q.createLinearGradient(0,0,0,c.height);
        pigment.addColorStop(0,'#561e18');pigment.addColorStop(.57,color);pigment.addColorStop(1,'#8b3426');
        [...text].forEach((ch,i)=>{
          const x=18+(i+.5)*150,y=c.height*.527+sin(i*2.2)*6;
          q.save();q.translate(x,y);q.rotate(.052*cos(i*1.7));q.transform(1,-.07,-.087,i%2?.93:1.09,0,0);q.translate(-x,-y);
          q.fillStyle='#f8f1d8';q.fillText(ch,x+1,y+3);
          q.fillStyle='#50251d';q.fillText(ch,x-1,y-2);
          q.fillStyle=pigment;q.fillText(ch,x,y);q.restore();
        });
        q.font='28px "Kaiti SC",serif';q.fillStyle='#403630';
        [...'蜀山'].forEach((ch,j)=>q.fillText(ch,961,78+j*32));
        q.strokeStyle='#822820';q.lineWidth=5;q.strokeRect(946,139,33,34);
        q.fillStyle='#90332a';q.fillText('印',963,158);
      }else Patina.sign(q,text,text==='值班室'?'trail':'temple','',0,{fg:color});
      const tex=texture(c);labelCache.set(key,tex);return tex;
    }
    const labelCache=new Map();
    function textPlane(g,name,text,u,y,d,w,h,color='#ffe8a6',back=false){
      const part=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:labelTexture(text,color,w,h),
        transparent:true,alphaTest:.16,side:T.DoubleSide,depthWrite:false,forceSinglePass:true}),name,false,g);
      part.position.set(u,y+h/2,d+(back?-.008:.008));
      if(back)part.rotation.y=PI;
      return part;
    }

    // The north arch and the temple share one 256px pigment texture.
    // Stable world-space samples avoid the old grain shimmer on phones.
    function weathered(color){
      const material=lambert({color});
      material.onBeforeCompile=shader=>{
        shader.uniforms.gateGrain={value:finish};
        shader.vertexShader='varying vec3 gatePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ngatePos=position;');
        shader.fragmentShader='uniform sampler2D gateGrain;varying vec3 gatePos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 st=vec2(gatePos.x+.83*gatePos.z,gatePos.y-.21*gatePos.z);
          vec4 pigment=texture2D(gateGrain,st*.39);
          float damp=1.-smoothstep(.02,.93,gatePos.y+.39*(pigment.r-.5));
          float drip=.5-pigment.b;
          diffuseColor.rgb*=(.62+.27*pigment.r+.26*pigment.g+.11*pigment.a-.16*drip)
            *mix(vec3(1.),vec3(.67,.73,.62),damp);`);
      };
      return material;
    }
    // A window needs a sill, a reflection of the tree line and a visible
    // latch at walking height. Batch the reveals into one draw per booth.
    const panes=(()=>{
      const c=document.createElement('canvas');c.width=256;c.height=192;
      const q=c.getContext('2d'),sky=q.createLinearGradient(0,0,0,192);
      sky.addColorStop(0,'#364342');sky.addColorStop(.36,'#809090');sky.addColorStop(1,'#3c4741');
      q.fillStyle=sky;q.fillRect(0,0,256,192);
      for(let i=0;i<44;i++){
        const a=i*5.83;
        q.fillStyle=i%3?'#1c3029b0':'#33403392';q.beginPath();
        q.arc(a,105+21*sin(a*.1)+27*cos(a*.03),14+6*cos(a),0,PI*2);q.fill();
      }
      q.fillStyle='#182725bb';q.fillRect(0,121,256,71);
      q.fillStyle='#f6eab735';
      for(const x of [25,46,179])q.fillRect(x,0,3,192);
      q.fillRect(0,146,256,4);
      return lambert({map:texture(c),color:0xd2dfdc});
    })();
    function boothTrim(g,x,y,z,w,h,door,metal){
      const parts=[[x,y,z,w,.039,.049],[x,y,z,.052,h,.053],
        [x,y-h/2-.04,z,w+.14,.085,.27],[x,y+h/2+.055,z,w+.15,.1,.24],
        [door-.17,y-.43,z,.045,.25,.072],[door,y-.81,z,.49,.047,.04]];
      const bars=new T.InstancedMesh(new T.BoxGeometry(),lambert({color:metal}),parts.length);
      const temp=new T.Object3D();
      parts.forEach(([u,v,d,a,b,c],i)=>{
        temp.position.set(u,v,d);temp.scale.set(a,b,c);temp.updateMatrix();bars.setMatrixAt(i,temp.matrix);
      });
      bars.name='入口窗棂与门把';g.add(bars);
    }
    // ── shared small props ────────────────────────────────────────────────
    function notice(s,g,u,d,scale=1){
      const pg=prop(s,g,u,d);
      const board=new T.Group();board.scale.setScalar(scale);pg.add(board);
      const c=document.createElement('canvas');c.width=640;c.height=420;
      const q=c.getContext('2d'),north=s===N;Patina.panel(q,'入园须知','trail');
      if(north){
        q.fillStyle='#cec774ed';q.fillRect(11,11,618,398);
        q.fillStyle='#55753b';q.fillRect(11,354,618,55);
      }
      q.fillStyle=north?'#793f21':'#f8e5b0';q.textAlign='center';q.font='bold 48px sans-serif';q.fillText(north?'大蜀山国家森林公园':'入园须知',320,68);
      q.fillStyle=north?'#343c22':'#d4dfca';q.font='30px sans-serif';q.textAlign='left';
      ['入园游览  请沿步道通行','森林防火  请勿携带火种','文明观鸟  不投喂 · 不惊扰','需要帮助  请联系值班人员'].forEach((t,k)=>q.fillText(t,58,132+k*62,540));
      const wood=lambert({color:0x4a392a});
      for(const x of [-1.05,1.05])mesh(new T.BoxGeometry(.12,2.42,.12),wood,'入口须知柱',false,board).position.set(x,.94,0);
      mesh(new T.BoxGeometry(2.35,1.55,.12),wood,'入口须知框',false,board).position.set(0,1.65,0);
      const face=mesh(new T.PlaneGeometry(2.22,1.44),new T.MeshBasicMaterial({map:texture(c)}),'入口须知',false,board);face.position.set(0,1.65,.07);
      const back=face.clone();back.rotation.y=PI;back.position.z=-.07;board.add(back);
      mesh(new T.BoxGeometry(2.55,.1,.3),lambert({color:0x3d382d}),'入口须知檐',false,board).position.y=2.46;
      seat(s,u,d,pg.position.y+2.51*scale,'sign');
      blockRun(s,u-scale,d,u+scale,d,.24);
      return pg;
    }
    function lamp(s,g,u,d){
      const pg=prop(s,g,u,d);const metal=lambert({color:0x2d342f}),glow=lambert({color:0xffe0a3,emissive:night?0xffac50:0x3e2e16});
      mesh(new T.CylinderGeometry(.24,.31,.48,8),weathered(0x888982),'入口灯座',false,pg).position.y=.02;
      mesh(new T.CylinderGeometry(.055,.08,3.35,8),metal,'入口灯杆',false,pg).position.y=1.9;
      mesh(new T.BoxGeometry(.55,.07,.1),metal,'入口灯臂',false,pg).position.y=3.52;
      for(const x of [-.22,.22]){
        mesh(new T.BoxGeometry(.21,.14,.21),glow,'入口灯罩',false,pg).position.set(x,3.44,0);
        mesh(new T.ConeGeometry(.24,.17,4),metal,'入口灯顶',false,pg).position.set(x,3.6,0);
      }
      addObstacle(s,u,d,.26);
    }
    function bench(s,g,u,d,yaw=0){
      const pg=prop(s,g,u,d);pg.rotation.y=yaw;
      const wood=lambert({color:0x5b4732}),metal=lambert({color:0x2f3731});
      mesh(new T.BoxGeometry(1.85,.12,.48),wood,'入口长凳',false,pg).position.y=.56;
      mesh(new T.BoxGeometry(1.85,.48,.09),wood,'入口长凳靠背',false,pg).position.set(0,.84,-.23);
      for(const x of [-.7,.7])mesh(new T.BoxGeometry(.12,.78,.4),metal,'入口长凳腿',false,pg).position.set(x,.13,0);
      seat(s,u-.23*sin(yaw),d-.23*cos(yaw),pg.position.y+1.08,'bench');
      addObstacle(s,u,d,.9);
    }
    function bin(s,g,u,d){
      const pg=prop(s,g,u,d);const metal=lambert({color:0x2e3730});
      mesh(new T.CylinderGeometry(.23,.27,.84,10),metal,'入口垃圾桶',false,pg).position.y=.35;
      mesh(new T.CylinderGeometry(.25,.25,.05,10),lambert({color:0xb09258}),'入口垃圾桶沿',false,pg).position.y=.81;
      addObstacle(s,u,d,.3);
    }
    let bedSample;
    function bed(s,g,u,d,w,dpt){
      const pg=prop(s,g,u,d);
      // A level planter needs a deeper footing at the downhill corners.
      const corners=[];
      for(const x of [-w/2,w/2])for(const z of [-dpt/2,dpt/2])
        corners.push(surface(s,u+x,d+z)+.078-gateY(s)-pg.position.y);
      const lo=min(0,...corners)-.21,hi=max(0,...corners)+.27;
      const stone=weathered(0xa39c8e),earth=lambert({map:soil,color:season===3?0xd6d4c9:0x687b40});
      mesh(new T.BoxGeometry(w+.18,hi-lo,dpt+.18),stone,'入口花池沿',false,pg).position.y=(hi+lo)/2;
      mesh(new T.BoxGeometry(w+.29,.082,dpt+.29),weathered(0xdcd5c4),'入口花池压顶',false,pg).position.y=hi+.026;
      const soilTop=mesh(new T.BoxGeometry(w-.16,.09,dpt-.16),earth,'入口花池土',false,pg);
      soilTop.position.y=hi+.042;
      if(!bedSample){bedSample=soilTop;lensSamples.push(soilTop)}
      const tones=[0xffdb90,0xeebf9a,0xfbeed4,0xd0b3de,0xe6a58c],spots=[];
      for(let j=0;j<9;j++)for(let k=0;k<9;k++){
        const x=(k-4)*(w-.64)/8+.062*sin(31*j+13*k),z=(j-4)*(dpt-.64)/8+.074*cos(14*j+k);
        spots.push([x,hi+.081,z,.235+.065*cos(k*21+j*7),tones[(k+j*j)%tones.length]]);
      }
      pg.add(Dashu5Polish.flowerPatch(T,spots,season,'入口花境'));
      addObstacle(s,u,d,min(w,dpt)*.5);
    }

    // Both north forecourt buildings use the same small material sheet.
    // Bake the fine detail once, keeping the doorways legible at street level.
    const TIMBER=0,STONE=1,BRICK=2,LIME=3,TILE=4,GLASS=5,PANEL=6,SILK=7;
    function facadeSheet(){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
      const c=canvas.getContext('2d');
      const rect=(x,y,w,h,paint)=>{c.fillStyle=paint;c.fillRect(x,y,w,h)};
      function shade(x,y,dx,dy,...stops){
        const g=c.createLinearGradient(x,y,x+dx,y+dy);
        stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
        return g;
      }
      function rub(x,y,stone,opacity){
        const grain=Patina.grainMap(stone);
        if(!grain)return;
        c.save();c.globalCompositeOperation='overlay';c.globalAlpha=opacity;
        c.drawImage(grain,x,y,256,128);c.restore();
      }
      // Neutral stains are tinted per member. Rotate the grain on posts.
      rect(0,0,256,128,'#b39784');rub(0,0,false,.88);
      rect(256,0,256,128,'#bbbbb7');rub(256,0,true,.86);
      for(let j=0;j<7;j++){
        const x=12+j*38;
        rect(x,0,1,128,'#45271b18');rect(x+1,0,1,128,'#f5c38721');
      }
      // Running bond in the shop gables. Leave mortar in the joints.
      rect(0,128,256,128,'#b9b6a9');
      const clay=['#8b8983','#92918e','#858683','#90928f','#888881'];
      for(let j=0;j<16;j++)for(let i=0;i<=8;i++){
        const x=i*32-(j%2)*16,y=128+j*8;
        rect(x,y,31,7,clay[(i*i+j*7+i*j)%5]);rect(x,y,31,1,'#3b362c5c');
      }
      rub(0,128,true,.41);
      const plaster=document.createElement('canvas');plaster.width=1024;plaster.height=128;
      Patina.limewash(plaster.getContext('2d'));
      c.drawImage(plaster,64,0,430,128,256,128,256,128);
      // Eight runs of dark ceramic roof tile and the returned nose of each pan.
      rect(0,256,256,128,'#414844');
      for(let j=0;j<8;j++){
        const x=j*32;
        rect(x,256,32,128,shade(x,256,32,0,'#4a5354','#949b9a','#747e7c','#384241'));
        rect(x+10,256,11,128,shade(x+10,256,11,0,'#454d4a','#b7baba','#5d6667'));
        for(let i=0;i<5;i++){
          const y=271+i*25;
          rect(x,y,32,2,'#131b1d90');rect(x,y-1,32,1,'#ffffff58');
        }
      }
      rub(0,256,true,.25);
      // Outside reflections and a wooden transom. No transparent glazing.
      rect(256,256,256,128,shade(256,256,0,128,'#273132','#627677','#485b55','#222c2a'));
      for(let i=0;i<11;i++){
        const x=256+i*26;
        rect(x,256,3,128,'#412b20');rect(x+3,256,1,128,'#a9805a');
        rect(x+11,261,3,16,'#6a412e');rect(x+11,350,3,21,'#6a412e');
      }
      for(const y of [259,275,281,346,352,370,378]){
        rect(256,y,256,3,'#553627');rect(256,y,256,1,'#b18c61');
      }
      rub(256,256,true,.12);
      // Framed lower door panels.
      rect(0,384,256,128,'#784329');
      for(let i=0;i<2;i++){
        const x=i*128;
        rect(x+5,389,118,118,'#442a1a');rect(x+7,392,114,113,'#ad784c');
        rect(x+10,394,108,107,'#56351f');rect(x+14,398,100,99,'#874a31');
      }
      rub(0,384,false,.58);
      // Ribbed silk with two gold bands. The lid and foot are solid wood.
      rect(256,384,256,128,shade(256,384,256,0,'#8f2718','#dc4931','#ff8041','#da4226','#802619'));
      for(let j=0;j<16;j++){
        rect(256+j*16,384,3,128,'#48181258');
        rect(259+j*16,384,2,128,'#ffce7e56');
      }
      for(const y of [393,498]){
        rect(256,y,256,3,'#f4c774');rect(256,y+4,256,1,'#ffd17d');
      }
      const map=texture(canvas);map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
      return map;
    }

    // Local +Z is the shop front. A group of posts, lintels, masonry and
    // lanterns is one indexed mesh, culled as a building, not per window.
    function northBuilding(group,material,lodge){
      const p=[],uv=[],ix=[],color=[],tint=new T.Color(),w=lodge?3.6:3.3,d=lodge?2:2.26;
      const winter=season===3,floor=lodge?.62:.38,top=lodge?5.24:3.79,rise=lodge?1.32:1.13;
      const oak=0x9a7559,cedar=0xb28866,coal=0x525855,copper=0xc79954;
      let side=0;
      const point=(x,y,z)=>side===0?[x,y,z]:side===1?[z,y,-x]:side===2?[-x,y,-z]:[-z,y,x];
      function quad(t,c,a,b,e,f,rotate=false,low=1,high=1){
        const n=p.length/3;
        p.push(...a,...b,...e,...f);ix.push(n,n+1,n+2,n,n+2,n+3);
        tint.setHex(c);
        for(let k=0;k<4;k++){
          const x=k===1||k===2?1:0,y=k>=2?1:0,v=y?high:low;
          color.push(tint.r*v,tint.g*v,tint.b*v);
          uv.push(((t%2)*256+3+(rotate?y:x)*250)/512,1-((t>>1)*128+3+(rotate?x:1-y)*122)/512);
        }
      }
      function panel(t,c,x,y,z,width,h,low=1,high=1){
        const a=x-width/2,b=x+width/2;
        quad(t,c,point(a,y,z),point(b,y,z),point(b,y+h,z),point(a,y+h,z),
          t===TIMBER&&abs(width)<h,low,high);
      }
      // Blocks are specified from the bottom. The bottom face is needed
      // when looking up under a deep eave.
      function block(t,c,x,y,z,width,h,depth){
        const a=x-width/2,b=x+width/2,r=z-depth/2,s=z+depth/2,k=y+h;
        panel(t,c,x,y,s,width,h,1,.86);panel(t,c,x,y,r,-width,h,1,.86);
        for(const u of [a,b])quad(t,c,point(u,y,r),point(u,y,s),point(u,k,s),point(u,k,r),t===TIMBER&&depth<h,.89,.76);
        for(const v of [k,y])quad(t,c,point(a,v,s),point(b,v,s),point(b,v,r),point(a,v,r),false,v===k?1:.55,v===k?1:.55);
      }
      const timber=(...args)=>block(TIMBER,oak,...args);
      function windowFrame(x,y,z,width,h){
        // Frames are recessed behind the face of the sill and the head.
        timber(x,y,z+.04,width,h,.12);
        panel(GLASS,0xffffff,x,y+.064,z+.107,width-.13,h-.13,1.22,.87);
        for(const j of [-1,1])timber(x+j*width*.218,y+.045,z+.12,.046,h-.09,.044);
        timber(x,y-.07,z+.085,width+.17,.108,.26);
        timber(x,y+h-.056,z+.078,width+.12,.104,.205);
      }
      function doors(width,h){
        const z=d+.086;
        timber(0,floor,d+.029,width+.13,h+.08,.11);
        for(const s of [-1,1]){
          const x=s*width*.25;
          panel(PANEL,0xffebcd,x,floor+.043,z+.007,width*.5-.032,h*.31);
          panel(GLASS,0xe8f1e9,x,floor+h*.31+.1,z+.007,width*.5-.115,h*.69-.16);
          timber(x,floor+.058,z+.026,.041,h-.12,.047);
          timber(x,floor+.057+h*.31,z+.03,width*.5,.056,.05);
          for(const y of [.86,1.24])block(STONE,copper,s*.094,floor+y,z+.069,.055,.058,.124);
          block(STONE,0xf4ca7a,s*.094,floor+.845,z+.135,.038,.45,.047);
        }
        timber(0,floor,z+.025,.054,h,.052);
      }
      function lantern(x,y,z){
        // Suspend the paper shade from the underside of the crosspiece.
        const r=lodge?.246:.222,h=lodge?.51:.59;
        timber(x,y-.158,z,.037,.176,.037);
        for(const v of [y-.2,y-.2-h])block(TIMBER,0x6e4630,x,v,z,2*r+.046,.066,2*r+.046);
        const a=y-.14-h,b=y-.199;
        for(let j=0;j<4;j++){
          const k=j===0||j===3?-r:r,l=j<2?r:-r;
          quad(SILK,0xffffff,point(x+k,a,z+l),point(x+l,a,z-k),point(x+l,b,z-k),point(x+k,b,z+l),false,1.18,night?1.64:.82);
        }
        block(STONE,copper,x,a-.107,z,.135,.057,.14);
        block(TIMBER,0xd34423,x,a-.32,z,.048,.22,.048);
      }
      // The sloping ground falls away behind the lodge. Sink the plinth
      // below its lowest corner. Keep the steps inside the original setback.
      const foot=lodge?-1.02:-.42;
      block(STONE,0x989789,0,foot,0,2*w+.41,floor-foot-.095,2*d+.32);
      block(STONE,0xe1dece,0,floor-.10,0,2*w+.49,.1,2*d+.38);
      const steps=lodge?3:1;
      for(let j=1;j<=steps;j++){
        const h=floor-j*(lodge?.104:.116);
        block(STONE,0xdcd7c6,0,-.27,d+.028+j*.284,2.14+j*.115,h+.27,.316);
      }
      // Wrap both buildings on all four sides, including the backs facing
      // the park. Divide long walls into bays under the structural posts.
      for(side=0;side<4;side++){
        const end=side%2,z=end?w:d,half=end?d:w,columns=end?2:3,bay=2*half/columns;
        for(let i=0;i<columns;i++){
          const x=-half+(i+.5)*bay;
          if(lodge){
            panel(LIME,0xfff4dc,x,floor,z,bay,2.46);
            panel(TIMBER,cedar,x,3.07,z,bay,top-3.065,.96,.63);
            if(side||i!==1)windowFrame(x,1.41,z,bay-.63,1.24);
            windowFrame(x,3.86,z,bay-.43,1.09);
          }else{
            panel(BRICK,0xf0f4f1,x,floor,z,bay,top-floor,.87,.71);
            if(side)windowFrame(x,1.08,z,bay-.57,1.63);
          }
        }
        if(lodge){
          timber(0,3.02,z+.035,2*half+.16,.16,.17);
          timber(0,3.62,z+.037,2*half+.18,.14,.18);
          for(let j=0;j<columns;j++){
            const x=-half+j*bay;
            block(STONE,0xbab6a8,x,floor,z,.265,.19,.265);
            timber(x,floor+.19,z,.16,top-floor-.15,.16);
          }
        }
        timber(0,top-.19,z,2*half+.25,.21,.23);
      }
      side=0;
      if(lodge){
        doors(1.55,2.19);
        for(const x of [-2.4,2.4])panel(PANEL,0xe4c6a4,x,3.18,d+.022,2.18,.43);
      }else{
        doors(1.41,2.27);
        for(const s of [-1,1]){
          const x=s*1.85;
          windowFrame(x,.97,d,2.06,1.69);
          panel(PANEL,0xe7dacd,x,.416,d+.045,2.02,.46);
          for(const a of [.817,2.966]){
            block(STONE,0xb2b0a4,s*a,floor,d+.06,.182,.165,.175);
            timber(s*a,floor+.163,d+.046,.139,3.03,.177);
          }
        }
        timber(0,2.675,d+.056,6.04,.135,.208);
        timber(0,3.524,d+.066,6.26,.185,.204);
      }

      // Sloping tiled courses, a closed soffit on both sides of each roof,
      // and turned-up gable ends. Pans have roughly the same physical pitch
      // on the narrow canopy as on the main roof.
      function slope(s,half,ridgeZ,ridgeY,lipZ,lipY){
        const runs=Math.ceil(half*1.3),halfTile=half/runs;
        const p=(x,y,z)=>point(x,y+.13*(x/half)**6,s*z);
        for(let i=0;i<runs;i++){
          const a=2*i*halfTile-half,b=a+2*halfTile;
          const A=p(a,lipY,lipZ),B=p(b,lipY,lipZ),C=p(b,ridgeY,ridgeZ),D=p(a,ridgeY,ridgeZ);
          const lower=([x,y,z])=>[x,y-.123,z];
          quad(TILE,winter?0xdde4e5:0xaaaead,A,B,C,D,false,1.19,.9);
          if(winter)quad(LIME,0xffffff,p(a,lipY+.018,lipZ-.04),p(b,lipY+.018,lipZ-.04),
            p(b,ridgeY+.016,ridgeZ),p(a,ridgeY+.016,ridgeZ));
          quad(TIMBER,0x74503a,lower(A),lower(B),lower(C),lower(D));
          quad(STONE,coal,lower(A),lower(B),B,A);
          if(!i)quad(STONE,coal,lower(A),lower(D),D,A);
          if(i===runs-1)quad(STONE,coal,lower(B),lower(C),C,B);
        }
      }
      // End walls follow the roof slope; white stepped parapets rise above it.
      const lip=d+.59,eave=top+.067,peak=top+rise;
      for(const s of [-1,1]){
        side=s>0?1:3;
        quad(LIME,0xf3f0df,point(-lip,top-.13,w),point(lip,top-.13,w),
          point(.01,peak-.11,w),point(-.01,peak-.11,w));
        for(let i=0;i<3;i++){
          const at=top-.12+i*.44,len=2*d+.88-i*1.37;
          block(LIME,0xf3f2e9,0,at,w,len,.56,.286);
          block(STONE,winter?0xf3f6fa:coal,0,at+.55,w,len+.26,.104,.37);
        }
        side=0;slope(s,w+.082,0,peak,lip,eave);
        timber(0,top-.146,s*(d+.415),w*2+.11,.151,.152);
        for(const x of [-w+.12,-w*.5,0,w*.5,w-.12])timber(x,top-.174,s*(d+.202),.106,.139,.582);
      }
      block(STONE,winter?0xf8fafb:coal,0,peak-.067,0,2*w+.47,.18,.235);

      const head=lodge?3.37:3.59;
      if(lodge)slope(1,w+.17,d-.02,3.76,d+.95,3.5);
      const reach=lodge?.64:.39;
      timber(0,head,d+reach,w*2-.05,.118,.176);
      for(const s of [-1,1]){
        const x=s*(lodge?2.28:2.37);
        timber(x,head-.026,d+reach*.5,.13,.166,reach+.21);
        lantern(x,head-.022,d+reach);
      }
      const boardWidth=lodge?3.38:2.94,boardY=lodge?2.65:2.801;
      const faceZ=d+(lodge?.362:.358);
      // Give the nameboard a reverse, two oak mounting blocks and a
      // narrow highlight on the frame. Nothing crosses the lettering.
      for(const x of [-1.11,1.11])timber(x,boardY+.15,d+.1,.165,.51,.211);
      block(TIMBER,0x543326,0,boardY-.053,faceZ-.085,boardWidth,.76,.17);
      for(const y of [boardY-.057,boardY+.697])timber(0,y,faceZ-.064,boardWidth+.047,.048,.153);
      const geo=geometry(p,uv,ix);
      geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
      mesh(geo,material,lodge?'雪霁山庄':'半边街 · 街口铺面',true,group);
      const plaque=mesh(new T.BoxGeometry(boardWidth-.152,.686,.052),
        lambert({color:lodge?0x73452f:0x61422b}),lodge?'雪霁山庄匾':'半边街匾托',false,group);
      plaque.position.set(0,boardY+.325,faceZ+.024);
      textPlane(group,lodge?'雪霁山庄匾':'半边街牌',lodge?'雪霁山庄':'半边街',
        0,boardY+.009,faceZ+.048,boardWidth-.232,.631,lodge?'#ead39a':'#ffe8a6');
    }

    // ── NORTH: the real four-column, three-bay granite arch ───────────────
    // Model the 雪霁山庄 portal only here. Keep both side bays walkable.
    const gN=gateGroup(N);
    const facades=lambert({map:facadeSheet(),vertexColors:true,side:T.DoubleSide});
    if(night)facades.onBeforeCompile=shader=>{
      // Both shops hang a pair of lamps at the same local offset. Warm
      // the surrounding timber without four additional scene lights.
      const data='varying vec3 shopPosition;\n';
      shader.vertexShader=data+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nshopPosition=position;');
      shader.fragmentShader=data+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 lamp=vec3(abs(shopPosition.x),shopPosition.yz)-vec3(2.33,3.,2.65);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(2.8,1.06,.23)/(1.+dot(lamp,lamp)*2.3);
        if(vMapUv.x>.5 && vMapUv.y<.25)totalEmissiveRadiance+=diffuseColor.rgb*vec3(.8,1.32,.91);`);
    };
    (function northArch(){
      const g=gN;
      const walls={p:[],c:[],ix:[]},rgb=new T.Color();
      const point=(u,h,v)=>[u,h,-v];
      function face(col,a,b,c,d){
        const n=walls.p.length/3;walls.p.push(...a,...b,...c,...d);walls.ix.push(n,n+1,n+2,n,n+2,n+3);
        rgb.setHex(col);for(let i=0;i<4;i++)walls.c.push(rgb.r,rgb.g,rgb.b);
      }
      function slab(col,u,y,v,w,h,d,top=w){
        const a=u-w/2,b=u+w/2,A=u-top/2,B=u+top/2,o=v-d/2,f=v+d/2,t=y+h;
        for(const z of [o,f])face(col,point(a,y,z),point(b,y,z),point(B,t,z),point(A,t,z));
        for(const [x,X] of [[a,A],[b,B]])face(col,point(x,y,o),point(x,y,f),point(X,t,f),point(X,t,o));
        face(col,point(A,t,o),point(B,t,o),point(B,t,f),point(A,t,f));
        if(y>.02)face(col,point(a,y,f),point(b,y,f),point(b,y,o),point(a,y,o));
      }
      function stop(u,v,r){addObstacle(N,u,-v,r);}
      const ash=0xaba797,light=0xc5c0b3,deep=0x888378;
      const cap=season===3?0xe0e6ec:0x908f88;
      // The photo has plain square through-posts and three low curled
      // stone braces per foot, with the scrolls visible from the side.
      function stonePost(u,h){
        for(const d of [-.62,0,.62])stop(u,d,.38);
        slab(deep,u,-.41,0,.84,.57,2.06);
        slab(light,u,.16,0,.8,.21,1.96);
        slab(ash,u,.37,0,.47,h-.37,.51,.44);
        for(const s of [-1,1]){
          slab(deep,u,4.01,s*.253,.46,.021,.014);
          slab(deep,u,5.66,s*.253,.46,.021,.014);
          slab(ash,u,.37,s*.485,.31,1.03,.48);
          slab(ash,u,.37,s*.754,.32,.36,.28);
          for(let j=0;j<3;j++){
            const z=s*(.43+j*.173),y=1.58-.39*j,r=.205+j*.018;
            const arc=(a,x)=>point(u+x,y+r*sin(a),z+r*cos(a));
            for(let k=0;k<10;k++){
              const a=k*PI/5,b=a+PI/5;
              face(ash,arc(a,-.17),arc(a,.17),arc(b,.17),arc(b,-.17));
              for(const x of [-.17,.17]){
                face(light,arc(a,x),arc(b,x),point(u+x,y,z),point(u+x,y,z));
                const spiral=(v,m)=>{
                  const t=(1-.62*v/(PI*2))*r*m;
                  return point(u+x*1.01,y+t*sin(v),z+t*cos(v));
                };
                face(deep,spiral(a,.89),spiral(a,.75),spiral(b,.75),spiral(b,.89));
              }
            }
          }
        }
      }
      for(const s of [-1,1]){
        stonePost(s*2.22,10.52);stonePost(s*5.14,9.65);
        for(const u of [2.22,5.14]){
          slab(ash,s*u,3.94,0,.59,.19,.53,.89);
          slab(light,s*u,4.13,0,.89,.13,.55,1.31);
        }
      }
      // Two long stone belts with sky showing through the narrow slots.
      slab(ash,0,4.26,0,10.22,.48,.42);
      slab(deep,0,4.74,0,10.22,.045,.46);
      for(const u of [-4.38,-3.04,-1.28,0,1.28,3.04,4.38]){
        slab(light,u,4.785,0,.17,.19,.32,.24);
      }
      slab(ash,0,4.975,0,10.22,.67,.42);
      slab(deep,0,5.645,0,10.23,.048,.48);
      slab(light,0,5.693,0,10.23,.14,.53);
      slab(0xbfb7a7,0,5.833,0,4.04,.855,.46);
      slab(deep,0,6.688,0,4.24,.057,.49);
      slab(light,0,6.745,0,4.24,.15,.57);
      // Through-cut octagons. The crosses and mitres share the arch batch,
      // so three openings and the sky holes require no transparent planes.
      function grille(u,y,width,n,rows,dy){
        const dx=width/n,h=dy*rows,top=y+h;
        for(let j=0;j<=n;j++)slab(ash,u-width*.5+j*dx,y,0,.059,h,.155);
        for(let j=0;j<=rows;j++)slab(ash,u,y+j*dy-.025,0,width,.05,.155);
        for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
          const a=u-width*.5+(i+.5)*dx,b=y+(j+.5)*dy;
          slab(deep,a,b-dy*.5,0,.03,dy,.105);slab(deep,a,b-.015,0,dx,.03,.105);
          for(const s of [-1,1])for(const t of [-1,1]){
            const limb=(x,k)=>point(a+s*dx*x,b+t*dy*(.685-x),k);
            for(const k of [-.07,.07])
              face(ash,limb(.16,k),limb(.51,k),point(a+s*dx*.51,b+t*dy*.34,k),point(a+s*dx*.34,b+t*dy*.51,k));
          }
        }
        const centre=u===0,capY=centre?8.48:7.09,over=width+(centre?1.25:.88);
        slab(ash,u,top,0,width,capY-top,.44);
        for(const off of [-.49,-.21,.21,.49]){
          for(let k=0;k<3;k++)slab(0xa49f94,u+width*off,capY-.41+.13*k,0,.135,.13,.68+.26*k);
        }
        slab(deep,u,capY-.02,0,over-.18,.105,1.32,over);
        slab(ash,u,capY+.085,0,over,.105,1.37);
        slab(cap,u,capY+.19,0,over,.045,1.38);
        slab(0xa29f95,u,capY+.235,0,width+.14,.33,.49);
        if(centre)for(let j=-2;j<=2;j++)seat(N,j*.99,0,capY+.565,'portal');
        else seat(N,u,0,capY+.565,'portal');
      }
      grille(0,6.895,3.96,7,3,.313);
      for(const s of [-1,1])grille(s*3.68,5.833,2.45,4,2,.32);
      // Recessed beam shadows and short end blocks below the side caps.
      for(const [u,w,h] of [[0,3.99,8.48],[-3.68,2.46,7.09],[3.68,2.46,7.09]]){
        slab(0x716d66,u,h-.09,0,w,.11,.48);
        for(const s of [-1,1])slab(0x8c8778,u,h-.045,s*.53,w,.075,.16);
      }
      // Small service window beside the approach, separate from the inn.
      const hut=-7.78;
      slab(0x4c382c,hut,-.31,-.15,3.16,2.64,2.24);
      slab(0x342f28,hut,2.33,-.15,3.57,.18,2.63);
      slab(0x2e2926,hut,2.51,-.15,3.23,.22,2.28,2.71);
      for(const u of [hut-.96,hut,hut+.96]){
        slab(0xb5b2a7,u,1.02,-1.29,.93,1.08,.06);
        slab(0x333e3c,u,1.09,-1.34,.81,.93,.068);
        slab(0x677169,u,1.84,-1.383,.81,.18,.03);
      }
      slab(0x806347,hut,.94,-1.37,3.23,.086,.31);
      blockRun(N,-9.31,1.32,-6.21,1.32);
      for(const x of [-9.3,-6.21])blockRun(N,x,1.32,x,-.97);
      const shop=new T.Group();shop.position.set(12.48,0,4.38);g.add(shop);
      northBuilding(shop,facades,false);
      for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++)stop(12.48+i,-4.38+j,.6);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(walls.p,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(walls.c,3));
      geo.setIndex(walls.ix);geo.computeVertexNormals();
      const mat=weathered(0xffffff);
      mat.vertexColors=true;mat.side=T.DoubleSide;
      const arch=new T.Mesh(geo,mat);arch.name='北门牌坊';g.add(arch);occluders.push(arch);
      textPlane(g,'北门牌坊题字','蜀山森林公园',0,5.866,.23,3.66,.79,'#9a3027');
      textPlane(g,'北门牌坊题字','蜀山森林公园',0,5.866,-.23,3.66,.79,'#9a3027',true);
    })();

    // North forecourt: preserve the clean stone arrival square, now flanked by
    // the real archway, the 半边街 shopfront and 雪霁山庄 rather than a lonely
    // invented gate. The 8.4 m avenue / 5.4 m turnaround loop stay outside.
    (function northFront(){
      const g=gN,s=N,halfW=s.halfW,start=s.d0,d1=s.d1;
      // A single paving mesh avoids both a floating trim line across the
      // inn steps and z-fighting between the outer and centre courses.
      pave(s,'入口前场铺装',-halfW,halfW,start,d1,northPath,.078,21,16);
      // Lamps and sight lines.
      for(const [u,d] of [[-6.1,10.4],[6.1,10.4],[-8.6,22.4],[8.6,22.4]])lamp(s,g,u,d);
      notice(s,g,7.07,1.68,1.02);
      pave(s,'入口前场 · 北门三间铺砖',-5.44,5.44,-4.86,start,northPath,.079,12,10);
      bench(s,g,9.0,13.4,-PI/2);bench(s,g,-8.2,15.8,PI/2);
      bin(s,g,7.8,10.1);bin(s,g,-7.0,9.4);
      // Low planted beds where the older empty-plaza edges sit.
      bed(s,g,-12.7,17.8,4.0,4.3);bed(s,g,12.5,18.0,4.0,4.3);
      // Keep the four outer bollards away from the three openings.
      for(const [u,d,r] of [[-8.1,2.0,.32],[8.1,2.0,.32],[-9.9,4.7,.3],[9.9,4.7,.3]]){
        const pg=prop(s,g,u,d,.078);
        mesh(new T.CylinderGeometry(.31,.38,.5,10),weathered(0xa9a99f),'北门石球座',false,pg).position.y=-.03;
        mesh(new T.SphereGeometry(r,10,8),weathered(0xc4c2b7),'北门石球',false,pg).position.y=.44;
        addObstacle(s,u,d,.45);
      }
      // Keep the original footprint and collision envelope.
      northBuilding(prop(s,g,-14.6,2.6,.078),facades,true);
      addObstacle(s,-14.6,2.6,4.4);
      // Return behind the two buildings, keeping their front steps open.
      boundary(s,g,'北门石基铁艺护栏',[
        [[-5.22,0],[-9.4,0],[-10.9,-.52],[-18.7,-.52],[-22,1],[-26,15],[-25,32],[-29,45]],
        [[5.22,0],[9.4,0],[16.8,0],[21,2],[24,14],[24,30],[28,44]]
      ]);
      // A handful of trees just beyond the paving, replacing the cleared lawn
      // edges while keeping the arch view open.
      for(const [u,d,h,r] of [[-7.49,-2.38,10.14,.28],[-8.79,6.4,9.34,.25],[-17.7,27,11,.24],[7.49,-2.38,10.14,.28],[8.79,6.4,9.34,.25],[17.8,35,10.5,.24],[-8.0,37,10,.22],[8.0,37,10,.22],[-8.8,46,9.5,.22],[8.8,46,10,.22]]){
        vergeTree(s,u,d,h,r);
      }
      if(night){const warm=new T.PointLight(0xffb36e,55,26,1.8);warm.name='入口暖光';warm.position.set(0,4.4,start+6.6);g.add(warm);}
    })();

    // ── SOUTH: 望江西路 lane beside 新华学院 ─────────────────────────────
    // The real south gate is cut into the hillside: high stone banks on both
    // sides leave only one narrow lane, which climbs immediately behind the
    // gate. The timber guard booth sits on the right retaining wall and an
    // overhead name sign spans the lane.
    const gS=gateGroup(S);
    (function southEntry(){
      const g=gS,s=S;
      const trim=lambert({color:0x7d7c72,side:T.DoubleSide});
      const lane=2.35;
      pave(s,'入口前场铺装',-lane,lane,.2,10.2,entryPath,.078,4,9);
      pave(s,'入口前场边线',-lane,lane,9.92,10.2,trim,.16,4,1);
      pave(s,'入口前场边线',-lane,-lane+.26,.2,9.92,trim,.16,1,8);
      pave(s,'入口前场边线',lane-.26,lane,.2,9.92,trim,.16,1,8);
      // "Dam" banks: tall stone retaining walls with planted tops on both
      // sides of the lane. Only the centre lane is open to walk through.
      const wallH=1.95,wallD0=-.15,segs=5;
      const stone=weathered(0x9e9a86),stoneCap=weathered(0xafa992);
      // Bonded stone courses wrap around the ends of the retaining wall.
      const granite=stone.onBeforeCompile;
      stone.customProgramCacheKey=()=>'south-courses';
      stone.onBeforeCompile=shader=>{
        granite(shader);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec2 course=vec2((gatePos.x+gatePos.z)*1.27,gatePos.y*2.16);
          course.x+=mod(floor(course.y),2.)*.5;
          vec2 gap=abs(fract(course)-.5);
          float groove=smoothstep(.467,.495,max(gap.x,gap.y));
          float fleck=fract(sin(dot(floor(course),vec2(3.14,47.31)))*831.26);
          outgoingLight*=.91+.15*fleck-.24*groove;
          #include <opaque_fragment>`);
      };
      const hedgeMat=lambert({color:0x526a3d});
      for(const side of [-1,1]){
        // The asphalt crosses this frontage diagonally, very close to
        // the left post. Step back along the kerb and end before the bend.
        const wallD1=side>0?10.25:6.15,segL=(wallD1-wallD0)/segs;
        const outerAt=d=>side>0?8.15:6.25-.48*d;
        for(let k=0;k<segs;k++){
          const outer=outerAt(wallD0+(k+1)*segL),uMid=side*(lane+outer)/2,w=outer-lane;
          const dMid=wallD0+(k+.5)*segL,wg=prop(s,g,uMid,dMid,.078);
          mesh(new T.BoxGeometry(w,wallH+.63,segL+.10),stone,'南门石挡墙',false,wg).position.y=wallH/2-.315;
          mesh(new T.BoxGeometry(w+.12,.18,segL+.18),stoneCap,'南门石挡墙压顶',false,wg).position.y=wallH+.09;
          for(const yy of [.45,.93,1.41])mesh(new T.BoxGeometry(w+.03,.045,segL+.12),stoneCap,'南门石挡墙缝',false,wg).position.y=yy;
          for(const off of [-segL*.32,0,segL*.32])mesh(new T.BoxGeometry(.12,wallH*.86,.7),stoneCap,'南门石挡墙垛',false,wg).position.set(-side*(w/2-.02),wallH*.43,off);
          if(!(side>0&&k===2)){
            mesh(new T.BoxGeometry(w*.9,.4,segL*.86),hedgeMat,'南门挡墙绿篱',false,wg).position.y=wallH+.35;
            for(const j of [-1,0,1]){
              const sh=mesh(new T.IcosahedronGeometry(.35+(j+1)*.03,1),lambert({color:j===0?0x6f8a49:0x58743f}),'南门挡墙灌木',false,wg);
              sh.position.set(j*w*.25,wallH+.66,(j%2?-.36:.28));
            }
          }
        }
        // Collision: block both ends of the walls so the only way in is the
        // open centre lane. Nothing is added inside |u|<2.35.
        const outer=outerAt(wallD1);
        // Close all four sides of each stepped wall, including the
        // uphill face, where a walker could previously enter the masonry.
        const lip=side*(lane+.31);
        blockRun(s,lip,wallD0,lip,wallD1,.32);
        for(const d of [wallD0,wallD1])blockRun(s,lip,d,side*(outerAt(d)-.3),d,.32);
        blockRun(s,side*(outerAt(wallD0)-.38),wallD0,side*(outer-.38),wallD1,.38);
        if(side<0)continue;
        // Both the retaining wall and its coping climb the same hill.
        const wing=60,mid=(outer+wing)/2;
        for(let u=outer+.45;u<wing;u+=1)addObstacle(s,u,10.3,.58);
        function bank(name,mat,h,depth,y){
          const geo=new T.BoxGeometry(wing-outer,h,depth,26),p=geo.attributes.position;
          for(let i=0;i<p.count;i++){
            p.setY(i,p.getY(i)+surface(s,mid+p.getX(i),10.3)-gateY(s)+.078);
          }
          geo.computeVertexNormals();
          mesh(geo,mat,name,false,g).position.set(mid,y,10.3);
        }
        bank('南门沿路石挡墙',stone,wallH+.55,.55,(wallH-.55)/2);
        bank('南门沿路石挡墙压顶',stoneCap,.18,.72,wallH+.09);
      }
      // Follow the oblique edge of 望江西路. The opposite stone wing
      // already continues sixty metres along the other side of the lane.
      boundary(s,g,'南门沿坡护栏',[[[-5.42,0],[-8.2,-6],[-13.45,-17],[-20.9,-33],[-26.4,-45]]]);
      // Brown timber booth sitting on the right-hand retaining wall.
      const booth=prop(s,g,5.05,4.45,.078);
      booth.position.y+=wallH;
      {
        const base=lambert({color:0x8c887b}),wood=lambert({color:0x5a3828}),wood2=lambert({color:0x70462e}),glass=panes,tileM=lambert({color:0x38403c});
        mesh(new T.BoxGeometry(3.15,.38,2.7),base,'南门岗亭台基',false,booth).position.y=.19;
        mesh(new T.BoxGeometry(2.7,2.35,2.2),wood,'南门岗亭墙',false,booth).position.y=1.48;
        for(const y of [.72,1.24,2.24])mesh(new T.BoxGeometry(2.72,.055,2.23),wood2,'南门岗亭木线',false,booth).position.y=y;
        mesh(new T.BoxGeometry(1.18,.86,.07),glass,'南门岗亭窗',false,booth).position.set(-.43,1.95,1.12);
        for(const x of [-1.06,.2])mesh(new T.BoxGeometry(.075,.95,.09),wood2,'南门岗亭窗框',false,booth).position.set(x,1.95,1.15);
        for(const y of [1.49,2.4])mesh(new T.BoxGeometry(1.32,.075,.09),wood2,'南门岗亭窗框',false,booth).position.set(-.43,y,1.15);
        mesh(new T.BoxGeometry(.46,.06,1.1),wood2,'南门岗亭窗台',false,booth).position.set(-.43,1.58,1.24);
        boothTrim(booth,-.43,1.95,1.174,1.21,.86,.82,0x9d7551);
        mesh(new T.BoxGeometry(.62,1.95,.08),glass,'南门岗亭门',false,booth).position.set(.82,1.45,1.115);
        mesh(new T.BoxGeometry(.07,2.0,.1),wood2,'南门岗亭门框',false,booth).position.set(1.17,1.45,1.14);
        for(const sd of [-1,1]){
          const slope=mesh(new T.BoxGeometry(3.52,.16,1.74),tileM,'南门岗亭瓦顶',false,booth);
          slope.position.set(0,3.23,sd*.69);slope.rotation.x=sd*.5;
          mesh(new T.BoxGeometry(3.7,.12,.16),lambert({color:0x2a322e}),'南门岗亭檐口',false,booth).position.set(0,2.78,sd*1.28);
        }
        mesh(new T.BoxGeometry(3.62,.2,.28),lambert({color:0x2a322e}),'南门岗亭屋脊',false,booth).position.y=3.67;
        mesh(new T.BoxGeometry(1.25,.42,.12),lambert({color:0x26372f}),'南门岗亭牌框',false,booth).position.set(-.43,2.95,1.18);
        textPlane(booth,'南门岗亭牌','值班室',-.43,2.77,1.25,1.12,.36,'#f1dfad');
        addObstacle(s,5.05,4.45,2.05);
      }
      // Rustic overhead name sign across the lane: the clear 招牌
      // 大蜀山国家森林公园 / 南门 · 望江西路.
      const sign=prop(s,g,0,3.7,.078);
      {
        const wood=lambert({color:0x3f3025}),wood2=lambert({color:0x5a4330}),board=lambert({color:0x173a2f});
        for(const x of [-2.34,2.34]){
          mesh(new T.BoxGeometry(.2,4.05,.2),wood,'南门标识柱',false,sign).position.set(x,2.025,0);
          mesh(new T.BoxGeometry(.34,.22,.34),wood2,'南门标识柱帽',false,sign).position.set(x,4.12,0);
          mesh(new T.BoxGeometry(.4,.22,.4),wood2,'南门标识柱础',false,sign).position.set(x,.11,0);
        }
        mesh(new T.BoxGeometry(5.1,.98,.16),board,'南门标识牌',false,sign).position.y=3.48;
        mesh(new T.BoxGeometry(5.28,.12,.24),wood2,'南门标识牌檐',false,sign).position.y=4.02;
        for(let j=-1;j<=1;j++)seat(s,j*1.56,3.7,sign.position.y+4.08,'sign');
        seat(s,5.05,4.45,booth.position.y+3.77,'ridge');
        const c=document.createElement('canvas');c.width=1024;c.height=208;const q=c.getContext('2d');
        Patina.sign(q,'大蜀山国家森林公园','trail','南 门  ·  望 江 西 路',92);
        const mat=new T.MeshBasicMaterial({map:texture(c)});
        const pl=mesh(new T.PlaneGeometry(4.92,.90),mat,'南门标识牌面',false,sign);pl.position.set(0,3.48,.086);
        const bk=pl.clone();bk.rotation.y=PI;bk.position.z=-.086;sign.add(bk);
        for(const x of [-2.34,2.34])addObstacle(s,x,3.7,.38);
      }
      // Keep the trunks on the verge, clear of the street and stonework.
      for(const [u,d,h,r] of [[-6,-2,10.5,.24],[9.5,12,11,.24],[-6.6,-6.2,10.5,.24],[6.9,12.2,11,.24],[-7.7,-10.7,11,.24],[9.25,3.8,9.7,.21]]){
        vergeTree(s,u,d,h,r);
      }
      // Real south gate immediately climbs: stone steps follow the 5.0 uphill
      // road (data elevation stays untouched), with simple metal rails.
      {
        // Keep the stone and the edge at the same cross slope. The old
        // centre-only height buried half the steps under the road.
        const part=new T.Object3D();
        function run(name,mat,w,h,d,count){
          const item=new T.InstancedMesh(new T.BoxGeometry(w,h,d),mat,count);
          item.name=name;g.add(item);
          if(name.startsWith('南门登山石阶'))walkPaths.push(item);
          return (j,x,y,z,rx=0,rz=0,length=1)=>{
            part.position.set(x,y,z);part.rotation.set(rx,0,rz);part.scale.set(1,1,length);
            part.updateMatrix();item.setMatrixAt(j,part.matrix);
          };
        }
        const tread=run('南门登山石阶',weathered(0xb6ab93),3.55,.28,.56,28);
        const edge=run('南门登山石阶沿',weathered(0x8e8779),3.55,.046,.075,28);
        const railMat=lambert({color:0x2d3b36});
        const upright=run('南门登山扶手柱',railMat,.075,1.11,.075,20);
        const handrail=run('南门登山扶手',railMat,.055,.055,1,18);
        for(let k=0;k<28;k++){
          const d=-2.7-k*.56,rel=ground(...place(s,0,d))-gateY(s);
          const tilt=Math.atan2(ground(...place(s,1.6,d))-ground(...place(s,-1.6,d)),3.2);
          tread(k,0,rel-.028,d,0,tilt);
          edge(k,0,rel+.103,d+.24,0,tilt);
        }
        for(const side of [-1,1]){
          let prev=null;
          for(let k=0;k<10;k++){
            const d=-3.0-k*1.72,u=side*1.86,q=place(s,u,d),rel=ground(q[0],q[1])-gateY(s);
            upright((side>0?10:0)+k,u,rel+.4,d);
            if(k<3&&k%2===0)seat(s,u,d,rel+.955,'rail');
            if(prev){
              const dy=rel-prev.rel,dz=d-prev.d,L=Math.hypot(dy,dz);
              handrail((side>0?9:0)+k-1,u,(prev.rel+rel)/2+.88,(prev.d+d)/2,Math.atan2(-dy,dz),0,L+.07);
            }
            prev={d,rel};
          }
        }
      }
      if(night){const warm=new T.PointLight(0xffb36e,42,22,1.9);warm.name='入口暖光';warm.position.set(0,4.1,6.0);g.add(warm);}
    })();

    // ── WEST: 大蜀山西出入口 ─────────────────────────────────────────────
    // Real photo: blue 大蜀山 / 西出入口 tree sign at left, a round roofed
    // sentry kiosk and a small grey guard booth behind it, a yellow barrier
    // arm at the right, green rails and a sign board. No ceremonial arch.
    const gW=gateGroup(W);
    (function westEntry(){
      const g=gW,s=W;
      const trim=lambert({color:0x72746c,side:T.DoubleSide});
      pave(s,'入口前场铺装',-5.4,5.4,3.2,8.5,entryPath,.078,8,4);
      pave(s,'入口前场边线',-5.4,5.4,8.2,8.5,trim,.16,8,1);
      pave(s,'入口前场边线',-5.4,-5.12,3.2,8.2,trim,.16,1,4);
      pave(s,'入口前场边线',5.12,5.4,3.2,8.2,trim,.16,1,4);
      // Big tree and the blue two-line entrance sign mounted on its trunk.
      {
        const q=place(s,-4.9,7.15);grow(q[0],q[1],10.5,.31);
        const sg=prop(s,g,-4.9,7.45,.078);
        mesh(new T.BoxGeometry(1.9,1.15,.075),lambert({color:0x163e6a}),'西入口蓝牌背板',false,sg).position.y=2.28;
        const c=document.createElement('canvas');c.width=640;c.height=400;const q2=c.getContext('2d');
        q2.fillStyle='#1d5ba0';q2.fillRect(0,0,640,400);
        q2.strokeStyle='#e4edf2';q2.lineWidth=10;q2.strokeRect(10,10,620,380);
        q2.fillStyle='#ffffff';q2.textAlign='center';q2.textBaseline='middle';
        q2.font='bold 126px "Hiragino Sans GB","Microsoft YaHei",sans-serif';q2.fillText('大蜀山',320,124,560);
        q2.font='bold 104px "Hiragino Sans GB","Microsoft YaHei",sans-serif';q2.fillText('西出入口',320,268,560);
        const mat=new T.MeshBasicMaterial({map:texture(c)});
        const pl=mesh(new T.PlaneGeometry(1.76,1.08),mat,'西入口蓝牌',false,sg);pl.position.set(0,2.28,.043);
        const bk=pl.clone();bk.rotation.y=PI;bk.position.z=-.043;sg.add(bk);
        seat(s,-4.32,7.45,sg.position.y+2.855,'sign');
        addObstacle(s,-4.9,7.15,.55);
      }
      // Round dark sentry kiosk at the left, with a conical roof.
      const round=prop(s,g,-5.25,1.4,.078);
      {
        const base=lambert({color:0x77786f}),wall=lambert({color:0x5e6159}),dark=lambert({color:0x263234}),roofM=lambert({color:0x303b37});
        mesh(new T.CylinderGeometry(1.62,1.7,.28,12),base,'西入口圆岗亭台基',false,round).position.y=.14;
        mesh(new T.CylinderGeometry(1.34,1.43,2.45,12),wall,'西入口圆岗亭',false,round).position.y=1.5;
        mesh(new T.CylinderGeometry(1.355,1.37,.78,12),dark,'西入口圆岗亭窗带',false,round).position.y=2.02;
        for(let k=0;k<6;k++){const a=k*PI/3;mesh(new T.BoxGeometry(.09,.82,.09),wall,'西入口圆岗亭窗棂',false,round).position.set(cos(a)*1.36,2.02,sin(a)*1.36);}
        mesh(new T.BoxGeometry(.68,1.75,.08),dark,'西入口圆岗亭门',false,round).position.set(-.65,1.08,.99);
        mesh(new T.CylinderGeometry(.16,.38,.52,12),wall,'西入口圆岗亭檐座',false,round).position.y=2.93;
        mesh(new T.ConeGeometry(2.12,.95,12),roofM,'西入口圆岗亭瓦顶',false,round).position.y=3.67;
        mesh(new T.SphereGeometry(.14,8,6),roofM,'西入口圆岗亭顶珠',false,round).position.y=4.22;
        addObstacle(s,-5.25,1.4,1.85);
      }
      // Small light-grey guard booth in front of the round kiosk.
      const guard=prop(s,g,-4.0,4.6,.078);
      {
        const pale=weathered(0xc2bdae),dark=panes,roofM=lambert({color:0x3b4540});
        const c=document.createElement('canvas');c.width=512;c.height=96;const q=c.getContext('2d');Patina.sign(q,'西入口门亭','trail');
        mesh(new T.BoxGeometry(2.35,.24,2.12),lambert({color:0x83857d}),'西入口门亭台基',false,guard).position.y=.12;
        mesh(new T.BoxGeometry(2.05,2.38,1.84),pale,'西入口门亭',false,guard).position.y=1.43;
        mesh(new T.BoxGeometry(1.15,.82,.07),dark,'西入口门亭窗',false,guard).position.set(-.32,1.96,.95);
        for(const x of [-.94,.3])mesh(new T.BoxGeometry(.07,.92,.09),pale,'西入口门亭窗框',false,guard).position.set(x,1.96,.99);
        for(const y of [1.52,2.4])mesh(new T.BoxGeometry(1.32,.07,.09),pale,'西入口门亭窗框',false,guard).position.set(-.32,y,.99);
        mesh(new T.BoxGeometry(.6,1.95,.07),lambert({color:0x394943}),'西入口门亭门',false,guard).position.set(.68,1.35,.95);
        mesh(new T.BoxGeometry(.44,.76,.05),panes,'西入口门亭门窗',false,guard).position.set(.68,1.94,.994);
        mesh(new T.BoxGeometry(2.5,.16,2.26),roofM,'西入口门亭平顶',false,guard).position.y=2.71;
        mesh(new T.BoxGeometry(1.62,.3,.09),lambert({color:0x183a30}),'西入口门亭牌框',false,guard).position.set(0,2.87,1.12);
        const plate=mesh(new T.PlaneGeometry(1.52,.25),new T.MeshBasicMaterial({map:texture(c)}),'西入口门亭牌',false,guard);plate.position.set(0,2.87,1.18);
        boothTrim(guard,-.32,1.96,1.014,1.19,.82,.68,0x786e5c);
        seat(s,-3.44,4.6,guard.position.y+2.79,'roof');
        addObstacle(s,-4.0,4.6,1.42);
      }
      // Yellow barrier arm (raised) in its cabinet at the right of the lane.
      const barrier=prop(s,g,3.25,5.0,.078);
      {
        const yellow=lambert({color:0xe2ad25}),dark=lambert({color:0x2f322f}),metal=lambert({color:0x5c6059});
        mesh(new T.BoxGeometry(.62,1.18,.48),metal,'西入口道闸机箱',false,barrier).position.y=.59;
        mesh(new T.BoxGeometry(.68,.16,.54),dark,'西入口道闸顶盖',false,barrier).position.y=1.22;
        mesh(new T.BoxGeometry(.16,2.55,.13),yellow,'西入口道闸',false,barrier).position.set(-.46,2.47,0);
        for(const y of [1.6,2.45,3.25])mesh(new T.BoxGeometry(.167,.28,.137),dark,'西入口道闸反光条',false,barrier).position.set(-.46,y,0);
        addObstacle(s,3.25,5.0,.6);
      }
      // Join the raised boom to the existing green rail, and the booth
      // to the round kiosk. Leave the service road and its bend clear.
      boundary(s,g,'西入口林缘护栏',[
        [[3.25,5],[4.62,5]],[[4.62,8.9],[4.62,5],[4.62,.9],[10,.4],[18,2],[29,6],[38,8]],
        [[-4.1,4.6],[-5.25,1.4],[-9.5,.4],[-19,.4],[-28,5],[-39,8]]
      ]);
      notice(s,g,3.35,7.85,.72);
      bench(s,g,3.25,2.1,-PI/2);bin(s,g,3.15,6.45);
      lamp(s,g,-6.2,7.8);lamp(s,g,6.15,7.95);
      // The entrance is inside thick woodland on both sides.
      for(const [u,d,h,r] of [[-7.4,2.0,10.5,.24],[7.5,2.4,10.5,.24],[-7.7,10.5,11,.24],[7.7,11.1,11,.24],[-7.8,14.0,11,.24],[7.8,15.0,10.5,.24]]){
        vergeTree(s,u,d,h,r);
      }
      if(night){const warm=new T.PointLight(0xffb36e,42,22,1.9);warm.name='入口暖光';warm.position.set(0,4.1,5.8);g.add(warm);}
    })();

    return {north:true,south:true,west:true};
  }
  return {build};
})();
