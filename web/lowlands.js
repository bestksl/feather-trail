// The two lowland parks share timber construction and vegetation rendering.
// Keep planting independent of screen density so collisions agree across devices.
const Lowlands=(()=>{
  const T=THREE,V=T.Vector3,{sin,cos,abs,hypot,PI}=Math;
  const wood=0x714428,trim=0xbc854b,tile=0x344047;
  function build(scene,id,obstacles,occluders){
    const lake=id===3,touch=matchMedia('(pointer:coarse)').matches;
    let seed=39247+id;
    const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const rand=(a,b)=>a+random()*(b-a);
    const obj=new T.Object3D(),up=new V(0,1,0);
    const batches={},assets=[];
    let base=0;
    function add(kind,x,y,z,w,h,d,c,ry=0,rx=0,rz=0){
      obj.position.set(x,y+base,z);obj.scale.set(w,h,d);
      if(ry?.isQuaternion)obj.quaternion.copy(ry);
      else obj.rotation.set(rx,ry,rz,'YXZ');
      obj.updateMatrix();
      (batches[kind]??=[]).push([obj.matrix.clone(),new T.Color(c)]);
    }
    const box=(...a)=>add('beam',...a);
    function stick(a,b,r,c=wood){
      const v=b.clone().sub(a),mid=b.clone().lerp(a,.5);
      add('pole',mid.x,mid.y,mid.z,r,v.length(),r,c,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
    }
    function post(x,z,h,r=.105,c=wood){
      add('pole',x,h*.5-.15,z,r,h+.3,r,c);
      obstacles.push({x,z,r});
    }
    function roof(x,z,y,w,d,c){
      const rise=w*.21;
      for(const s of [-1,1]){
        box(x,y+rise/2,z+s*d*.25,w,.15,hypot(d/2,rise),c,0,s*Math.atan2(rise,d/2));
        box(x,y,z+s*d*.5,w,.17,.16,wood);
        for(const u of [-1,1])stick(new V(x+u*w*.42,y,z+s*d/2),new V(x+u*w*.42,y+rise,z),.096);
      }
      box(x,y+rise+.06,z,w+.4,.19,.23,c);
      for(let k=-w/2;k<w/2;k+=.26)for(const s of [-1,1])
        stick(new V(x+k,y+.064,z+s*d*.5),new V(x+k,y+rise+.08,z),.043,0x515456);
    }
    function shelter(x,z,w=6,d=5){
      for(const u of [-1,1])for(const v of [-1,1]){
        const a=x+u*(w/2-.67),b=z+v*(d/2-.63);
        post(a,b,3,.14,0x773724);
        for(const y of [.3,2.57])add('pole',a,y,b,.175,.13,.175,trim);
        stick(new V(a,2.14,b),new V(a-u*.86,2.96,b),.09);
        stick(new V(a,2.14,b),new V(a,2.96,b-v*.82),.09);
      }
      for(const v of [-1,1]){
        box(x,2.85,z+v*(d/2-.63),w-.28,.24,.22,0x843825);
        box(x+v*(w/2-.67),2.86,z,.2,.25,d-.32,trim);
      }
      roof(x,z,3,w,d,tile);
    }
    function lodge(x,z,w,c){
      box(x,1.55,z,w,3.1,4,c);
      roof(x,z,3.1,w+1,5,tile);
      for(const s of [-1,1]){
        box(x,.25,z+s*2,w,.5,.14,0x766d59);
        box(x,1.13,z+s*2.04,1.18,2.26,.16,wood);
        for(const side of [-1,1]){
          const a=x+side*w*.31;
          box(a,1.67,z+s*2.065,1.26,1.3,.1,0x212b2d);
          for(let k=-2;k<=2;k++)box(a+k*.29,1.67,z+s*2.14,.05,1.31,.06,trim);
          for(let k=-1;k<=1;k++)box(a,1.67+k*.61,z+s*2.14,1.27,.06,.06,trim);
        }
      }
      for(let i=-w/2+.38;i<w/2;i+=.67)for(const v of [-1.68,-.56,.56,1.68])obstacles.push({x:x+i,z:z+v,r:.56});
    }
    function sign(x,z,text,angle){
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=144;
      const g=canvas.getContext('2d');
      g.fillStyle=lake?'#533120':'#214033';g.fillRect(0,0,512,144);
      g.strokeStyle='#d9ad66';g.lineWidth=4;g.strokeRect(7,7,498,130);
      g.fillStyle='#fff3c6';g.font='bold '+Math.min(68,Math.floor(430/text.length))+'px sans-serif';g.textAlign='center';g.fillText(text,256,96);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;assets.push(map);
      const mesh=new T.Mesh(new T.BoxGeometry(1.88,.53,.085),new T.MeshBasicMaterial({map}));
      mesh.position.set(x,1.51+base,z);mesh.rotation.y=angle;scene.add(mesh);occluders.push(mesh);
      post(x,z,1.31,.08);
    }
    // Each card is a cutout of a branched spray with individually lit leaves.
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const g=canvas.getContext('2d');
    for(let i=0;i<46;i++){
      const a=i*2.4,l=rand(26,106),x=128+cos(a)*l,y=128+sin(a)*l;
      g.strokeStyle='#71523c';g.lineWidth=1.6;g.beginPath();g.moveTo(128,128);g.lineTo(x,y);g.stroke();
      for(let j=0;j<26;j++){
        const u=rand(.31,1.06),light=Math.floor(rand(123,255));
        g.fillStyle='rgb('+light+','+light+','+light+')';
        g.beginPath();g.ellipse(128+(x-128)*u+rand(-12,12),128+(y-128)*u+rand(-12,12),rand(3,8),rand(1.3,3.4),a+rand(-1.2,1.2),0,2*PI);g.fill();
      }
    }
    const leaves=new T.CanvasTexture(canvas);leaves.colorSpace=T.SRGBColorSpace;assets.push(leaves);
    const crowns=[];
    function tree(x,z,h,tint){
      const r=.023*h+.037;
      const foot=new V(x,-.06,z),fork=new V(x+.22,h*.43,z-.19);
      stick(foot,fork,r,0x5a3927);obstacles.push({x,z,r,bark:[x+.14,h*.28+base,z-.12,r*.92]});
      for(let j=0;j<7;j++){
        const a=j*2.4+x,k=h*(j===0?.04:.19+.13*sin(a*1.3));
        const tip=new V(x+k*cos(a),h*(j===0?1:.67+.22*cos(a)),z+k*sin(a));
        stick(fork,tip,.058,0x5c412c);
        tip.y+=base;crowns.push([tip,tint,h*.48,a]);
      }
    }
    const color=x=>lake?(x<-20?0xe6571b:x>32?0xf39725:0xffcc2e):0x9eaa43;
    if(id===7)Heng.furnish({box,add,post,lodge,tree,shelter,sign,obstacles,rand,random,level:y=>base=y});
    else if(lake){
      for(const [x,y,z] of Trail.lakeBranches){
        const s=x>0?1:-1;
        tree(x+1.62*s,z,6.2+random()*3,color(x));
        stick(new V(x+1.71*s,y-.38,z-.08),new V(x+.28*s,y-.063,z),.064);
        box(x,y-.044,z,.67,.088,.126,0x684730);
      }
      for(const [x,h,z] of Trail.lakePosts)post(x,z,h,.16);
      for(const x of [-48,48]){
        for(let j=0;j<76;j++){
          const z=.7-j*.246;
          box(x,.053,z,z<-12?7.2:3.3,.154,.237,j%3?0xba8150:0xb6753e);
        }
        for(const s of [-1,1]){
          for(let k=0;k<=6;k++)post(x+s*1.57,-.3-1.91*k,1.01);
          for(const h of [.45,.94])box(x+1.57*s,h,-6,.083,.085,11.55,wood);
          box(x+s*3.5,.1,-15,.16,.19,6,wood);
          for(const v of [-12.3,-17.72])post(x+s*3.48,v,.68);
        }
      }
      shelter(48,-15,6.2,5.75);lodge(-48,27,6.8,0xcc9e64);
      for(let z=28;z<75;z+=5.6)for(const x of [-4.3,4.3])tree(x,z,rand(7,11),0xffd531);
      for(let i=0;i<330;i++){
        const x=rand(-77,77),z=rand(.65,86);
        if((abs(x)<19&&z<26)||abs(x)<6||abs(abs(x)-48)<5&&z<12||
          (x>31&&x<57&&z>29&&z<49)||Trail.parkPath(x,z)<2.7||hypot(x+48,z-27)<7||
          obstacles.some(o=>hypot(x-o.x,z-o.z)<4.2))continue;
        tree(x,z,rand(5,10.8),random()<.3?0xdf8a1c:color(x));
      }
      for(const [x,z,i] of [[-51,35,3],[4,46,4],[50,37,5],[-28,65,6],[-45,-.5,1],[44,3,2]]){
        sign(x,z,Trail.parks[id].stations[i].name,i===4?PI:0);
      }
    }else{
      lodge(-40,-61,7,0xfff6de);lodge(-30,-58,6,0xe9dcc3);lodge(-42,-44,6,0xf0e6d1);
      shelter(-4,-57,6.6,5);
      for(const s of [-1,1]){
        for(let i=0;i<8;i++)box(-4+s*2.61,.16+i*.18,-57,.13,.17,3.8,i%2?wood:trim);
        box(-4+s*2.61,2.44,-57,.12,.66,3.8,wood);
      }
      for(let i=0;i<7;i++)box(-4,.1+i*.15,-58.87,5.2,.14,.12,wood);
      for(let i=-2;i<=2;i++)obstacles.push({x:-4+i,z:-58.87,r:.49});
      for(const x of [-6.61,-1.39])for(let i=-1.5;i<=1.5;i+=.75)obstacles.push({x,z:-57+i,r:.34});
      // The wheel dips into the side of the channel.
      const x=Trail.far(34,2)-.95,z=34,y=2.1;
      for(let j=0;j<24;j++){
        const a=j*PI/12,b=(j+1)*PI/12;
        for(const dx of [-.62,.62]){
          const point=t=>new V(x+dx,y+2.58*cos(t),z+2.58*sin(t));
          stick(point(a),point(b),.108);
          if(j%3===0)stick(new V(x+dx,y,z),point(a),.081,trim);
        }
        box(x,y+2.48*cos(a),z+2.48*sin(a),1.5,.55,.12,trim,0,a);
      }
      box(x+1.35,y,z,4.5,.21,.24,wood);post(x+3.36,z,2.25,.19);
      for(const [sx,sz,i] of [[-42,-56,2],[-.6,-55.8,3],[39,9,4],[21,39,5],[-15,49,6]])sign(sx,sz,Trail.parks[id].stations[i].name,0);
      for(let n=0;n<112;n++){
        const x=rand(-56,56),z=rand(-70,70);
        if(abs(x)<24&&abs(z)<35||abs(x)<17||Trail.pond(x,z)<2.8||x<-23&&z<-36||
           Trail.dike(x,z)<2.5||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.8))continue;
        tree(x,z,rand(4.7,8.3),color(x));
      }
      for(let j=0;j<280;j++){
        const a=j*2.4,r=rand(.8,9.6),x=36+r*cos(a),z=-7+r*sin(a)/.68;
        const radius=rand(.16,.51);
        add('pad',x,-.234+random()*.05,z,radius,.03,radius,0x5e933b,a,rand(-.22,.22));
        if(j%6)continue;
        const h=rand(.18,.63);add('pad',x,h/2-.13,z,.017,h+.3,.017,0x719543);
        for(let k=0;k<7;k++)add('petal',x+.067*cos(k*.9),h,z+.067*sin(k*.9),.064,.133,.053,k%2?0xffb2a6:0xff6487,-k*.9,0,.78);
      }
    }
    // Soft ground shadows and flowers are decoration only. Generate them
    // after the trunk positions, never changing the walkable route on mobile.
    const shade=document.createElement('canvas');shade.width=shade.height=128;
    const ctx=shade.getContext('2d'),fade=ctx.createRadialGradient(64,64,1,64,64,63);
    fade.addColorStop(0,'#241b11ad');fade.addColorStop(1,'#25130600');
    ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
    const shadow=new T.CanvasTexture(shade);assets.push(shadow);
    for(const o of obstacles)if(o.bark)add('shade',o.x-1,(id===7?Heng.floor(o.x,o.z):0)+.013,o.z+1,6.6,8,1,0xffffff,0,-PI/2);
    for(const [v,tint,w,a] of crowns){
      add('spray',v.x,v.y,v.z,w,w*.81,1,tint,a,-.42);
      add('spray',v.x,v.y-.37,v.z,w,w*.77,1,tint,a+1.6,.69);
      if(!touch)add('spray',v.x,v.y-.56,v.z,w,w,1,tint,a,-1.48);
    }
    for(let i=0;i<(touch?3100:6200);i++){
      const x=rand(lake?-73:id===7?-120:-58,lake?73:id===7?120:58),z=lake?rand(-1,80):id===7?rand(-140,145):rand(-68,68);
      if(id===7){
        if(Heng.road(x,z)>1.65&&(z>68?Heng.lakeD(x,z)>1.02&&!Heng.deckAt(x,z)&&Heng.floor(x,z)>5.75:abs(x)>Heng.bank(z)+.8))
          add('grass',x,Heng.floor(x,z)+.12,z,.075,rand(.23,.61),.064,0x8c983d,i,.3);
      }else if(lake){
        if(abs(x)<17&&z<20)continue;
        const flower=x>31&&x<55&&z>29&&z<49;
        if(flower&&Trail.parkPath(x,z)>1.55){
          const h=rand(.16,.63);add('pad',x,h*.49,z,.014,h,.014,0x797519);
          add('petal',x,h,z,.095,.047,.095,i%2?0xffb845:0xffeed4);
        }else add('petal',x,.014,z,.05,.012,.094,i%3?0xfdb017:0xbb490b,i);
      }else{
        if(abs(x)<24&&abs(z)<34||Trail.dike(x,z)<1.47||Trail.elevation(x,z,id)<-.04)continue;
        const h=.18+.58*random();
        add('grass',x,h*.33,z,.09,h,.057,x<0?0xc69320:0x909239,i,.36);
        if(x< -27&&z> -22&&z<22)add('petal',x,h*.79,z,.086,.066,.077,i%3?0xf78777:0xfff1be);
      }
    }
    // A pocket of late flowers between the two paths, clear of the trail.
    if(lake)for(let j=0;j<(touch?740:1350);j++){
      const x=rand(31,55),z=rand(30,49);
      if(Trail.parkPath(x,z)<1.42)continue;
      const ang=rand(0,6.28),h=rand(.22,.7);
      add('grass',x,h*.34,z,.071,h*.7,.04,0x878327,ang,.36);
      if(j%4)continue;
      add('pad',x,h*.5,z,.009,h,.009,0x6e7419);
      const c=j%12?0xffb916:0xfff1d0;
      for(let i=0;i<6;i++)add('petal',x+.053*cos(i*1.047),h,z+.053*sin(i*1.047),.072,.019,.038,c,-i*1.047);
      add('petal',x,h+.02,z,.045,.035,.045,0x713018);
    }
    const basic=new T.MeshLambertMaterial(),leaf=new T.MeshLambertMaterial({map:leaves,alphaTest:.39,side:T.DoubleSide}),
      shadowMat=new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false});
    const kinds={beam:new T.BoxGeometry(),pole:new T.CylinderGeometry(.82,1,1,9),
      spray:new T.PlaneGeometry(),shade:new T.PlaneGeometry(),pad:new T.CylinderGeometry(1,1,1,9),
      petal:new T.IcosahedronGeometry(1),grass:new T.ConeGeometry(1,1,4)};
    const cells=[];
    for(const [kind,list] of Object.entries(batches)){
      const solid=kind==='beam'||kind==='pole',groups=new Map();
      for(const item of list){
        const m=item[0].elements;
        const k=solid?0:Math.floor(m[12]/32)+10*Math.floor(m[14]/32);
        if(!groups.has(k))groups.set(k,[]);
        groups.get(k).push(item);
      }
      for(const items of groups.values()){
        const mesh=new T.InstancedMesh(kinds[kind],kind==='spray'?leaf:kind==='shade'?shadowMat:basic,items.length);
        items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
        mesh.receiveShadow=kind!=='shade';
        if(solid){mesh.castShadow=true;occluders.push(mesh)}
        else{mesh.computeBoundingSphere();cells.push(mesh)}
        scene.add(mesh);
      }
    }
    return {tick(camera){
      const reach=id===7?touch?68:168:touch?44:61;
      for(const m of cells)m.visible=m.boundingSphere.center.distanceTo(camera.position)<reach+m.boundingSphere.radius;
    },dispose(){assets.forEach(t=>t.dispose())}};
  }
  return {build};
})();
