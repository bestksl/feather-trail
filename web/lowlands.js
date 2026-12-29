// The two lowland parks share timber construction and vegetation rendering.
// Keep planting independent of screen density so collisions agree across devices.
const Lowlands=(()=>{
  const T=THREE,V=T.Vector3,{sin,cos,abs,hypot,min,max,PI}=Math;
  const wood=0x714428,trim=0xbc854b,tile=0x344047;
  // Split only the indices of a finished heightfield. UVs, vertex colours
  // and smooth normals on a seam still refer to the very same vertices.
  function ground(scene,geo,material,occluders,cols=5,rows=7){
    const {widthSegments:nx,heightSegments:nz}=geo.parameters;
    const source=geo.index.array,p=geo.attributes.position,v=new V();
    let root;
    for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){
      const x0=Math.floor(nx*x/cols),x1=Math.floor(nx*(x+1)/cols);
      const z0=Math.floor(nz*z/rows),z1=Math.floor(nz*(z+1)/rows);
      const indices=new source.constructor((x1-x0)*(z1-z0)*6),bounds=new T.Box3();
      for(let row=z0;row<=z1;row++){
        if(row<z1)indices.set(source.subarray((row*nx+x0)*6,(row*nx+x1)*6),(row-z0)*(x1-x0)*6);
        for(let col=x0;col<=x1;col++)bounds.expandByPoint(v.fromBufferAttribute(p,row*(nx+1)+col));
      }
      const cell=root?new T.BufferGeometry():geo;
      if(root)for(const [key,attr] of Object.entries(geo.attributes))cell.setAttribute(key,attr);
      cell.setIndex(new T.BufferAttribute(indices,1));
      cell.boundingBox=bounds;cell.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      const mesh=new T.Mesh(cell,material);
      mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
      // Keep one terrain root for recursive raycasts, but index each patch
      // exactly once for non-recursive AF and Three's per-mesh culling.
      if(root)root.add(mesh);
      else{root=mesh;scene.add(root)}
      if(occluders)occluders.push(mesh);
    }
  }
  // Both windmills share one instanced rotor each. The solid tower and
  // railings go into the ordinary static spatial batches below.
  function polder({scene,box,add,stick,post,sign,tree,shelter,obstacles,touch,level,assets}){
    const cream=0xffefd5,iron=0x373637,stone=0xb8afa0;
    let seed=7216;
    const rnd=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    const rotors=[];
    function rotor(x,y,z,size){
      const pieces=[],obj=new T.Object3D();
      for(let k=0;k<4;k++){
        const a=k*PI/2;
        function plank(u,v,w,h,d,c,depth=0){
          obj.position.set(u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),depth);
          obj.scale.set(w,h,d);obj.rotation.z=a;obj.updateMatrix();
          pieces.push([obj.matrix.clone(),new T.Color(c)]);
        }
        plank(2.5,0,5.2,.17,.2,0x52281a);
        plank(3.52,.48,3.1,.84,.044,0xe8be84,-.07);
        for(let j=0;j<4;j++)plank(3.19,j*.29,3.91,.059,.07,cream,.08);
        for(let j=0;j<14;j++)plank(1.24+j*.296,.44,.052,.96,.05,cream,.11);
      }
      const blades=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),pieces.length);
      pieces.forEach(([m,c],i)=>{blades.setMatrixAt(i,m);blades.setColorAt(i,c)});
      blades.position.set(x,y,z);blades.scale.setScalar(size); // moving parts stay out of the cached shadow map
      scene.add(blades);rotors.push(blades);
    }
    rotor(-8.8,5.76,-17.7+2.38,.77);
    const x=-91,z=7;
    obstacles.push({x,z,r:2.56});
    const drum=(y,r,h,c,kind='pad')=>add(kind,x,y,z,r,h,r,c);
    drum(.28,2.68,.62,stone);
    drum(2.22,2.57,3.43,0x9c4229,'pole');
    drum(5.63,2.12,3.42,0xa34b33,'pole');
    drum(7.56,1.86,.56,iron);drum(8.75,2.25,2.1,tile,'grass');
    drum(9.83,.12,.42,cream);
    for(const y of [.62,3.38,3.88,6.94,7.32])drum(y,2.69-y*.114,.14,cream);
    drum(3.64,3.05,.21,wood);
    for(let i=0;i<24;i++){
      const a=i*PI/12,C=cos(a),S=sin(a);
      box(x+S*2.93,4.13,z+C*2.93,.082,.98,.082,cream,a);
      for(const h of [3.97,4.62])box(x+sin(a+PI/24)*2.91,h,z+cos(a+PI/24)*2.91,.79,.076,.09,cream,a+PI/24);
      if(i%2===0)stick(new V(x+S*2.08,2.37,z+C*2.08),new V(x+S*2.98,3.55,z+C*2.98),.071,wood);
      if(i%3)continue;
      for(const y of [1.76,5.43]){
        const door=i===0&&y<2,r=2.61-y*.137,w=door?1.22:.72,h=door?2.66:1.34;
        const pane=(v,b,d,c)=>box(x+S*v,door?1.34:y,z+C*v,b,d,.16,c,a);
        pane(r,w+.22,h+.25,cream);pane(r+.055,w,h,door?wood:0x2e393c);
        pane(r+.085,.052,h,cream);pane(r+.09,w,.06,cream);
      }
    }
    add('pad',x,7.57,z+1.69,.31,3.3,.31,wood,0,PI/2);
    add('petal',x,7.57,z+3.32,.4,.4,.34,0xa45b26);
    rotor(x,7.57,z+3.17,1.06);

    // Cut stone voussoirs over a single clear span. The top of each
    // deck segment follows the very same arch as the player's feet.
    for(const z of Trail.bridgesAt(2)){
      if(!Trail.archAt(z))continue;
      const l=Trail.shore(z)-1.55,r=Trail.far(z,2)+1.55,n=32,dx=(r-l)/n;
      const cap=z===16?0x88502f:z===51?0x47535a:0xcfc5b3;
      for(let j=0;j<n;j++){
        const x=l+j*dx,y=Trail.archY(x,z),v=Trail.archY(x+dx,z),a=Math.atan2(v-y,dx),w=hypot(dx,v-y);
        box(x+dx/2,(y+v)/2-.16,z,w+.008,.32,2.78,j%3?stone:0xc9bdad,0,0,a);
        for(const s of [-1,1]){
          const b=z+1.22*s;
          if(j%4===0||j===n-1){
            const u=j===n-1?r:x,h=Trail.archY(u,z);
            box(u,h+.47,b,.19,1,.19,cap);
            box(u,h+.99,b,.25,.09,.25,stone);
            add('petal',u,h+1.13,b,.13,.16,.13,cap);
          }
          for(const h of [.12,.82])box(x+dx/2,(y+v)/2+h,b,w+.013,.11,.13,cap,0,0,a);
          if(j%4)box(x,y+.47,b,.07,.68,.075,cap);
        }
      }
      for(const u of [l+.95,r-.95])box(u,-.23,z,1.82,.75,2.75,stone);
    }
    sign(-1.1,-27.4,'丙子河',-PI/2);
    // Golden rain avenue and vineyard market.
    for(let i=0;i<10;i++)for(const s of [-1,1]){
      const x=-80+s*3.45,z=-90+i*6.7,h=5.2+rnd()*1.7;
      tree(x,z,h,0xb1b446);
      for(let j=0;j<22;j++){
        const a=rnd()*6.28,d=h*(.11+rnd()*.22);
        add('petal',x+d*sin(a),h*(.79+rnd()*.24),z+d*cos(a),.22,.19,.23,j%4?0xe7ad39:0xda6537,a);
      }
    }
    sign(-82.8,-54,'栾树大道',PI);
    sign(83.6,46,'果蔬采摘园',-PI/2);
    for(const x of [88,97]){
      // Arched crop houses with open central aisles and narrow planting beds.
      for(let i=0;i<12;i++){
        const a=(i+.5)*PI/12,u=x+3.6*cos(a),y=1.1+3.6*sin(a);
        if(i>1&&i<10)box(u,y,62,.955,.034,18,0xabc6b4,0,0,a+PI/2);
        for(let j=0;j<=6;j++)box(u,y+.03,53+3*j,.973,.083,.09,cream,0,0,a+PI/2);
      }
      for(const s of [-1,1]){
        for(let j=0;j<=6;j++)post(x+s*3.59,53+3*j,1.15,.069,iron);
        for(const d of [1.34,2.74]){
          const u=x+s*d;
          box(u,.18,62,1.03,.35,17.6,wood);
          for(let k=0;k<24;k++){
            const z=53.6+k*.728;
            add('petal',u,.53,z,.56,.29,.49,k%2?0x7d9834:0x528040,k);
            for(let j=0;j<3;j++)add('petal',u+rnd()*.7-.35,.78,z+rnd()*.44,.1,.111,.1,j?0xd33b1a:0xff9926);
          }
        }
      }
    }
    for(const x of [87,93]){
      for(const d of [-1,1])post(x+d*1.81,48,2.72,.08);
      for(let i=0;i<12;i++){
        const u=x+(i-5.5)*.37,c=i%2?cream:0xb94931;
        box(u,2.58,48,.372,.065,2.35,c,0,-.18);
        box(u,2.21,49.15,.372,.34,.055,c);
      }
      box(x,.43,48.4,3.82,.86,1.08,wood);
      for(let i=-1;i<=1;i++){
        const u=x+i*1.22;
        obstacles.push({x:u,z:48.4,r:.62});
        for(let j=0;j<4;j++)box(u,.93,48+j*.29,1.17,.14,.05,trim);
        for(let j=0;j<12;j++)add('petal',u+(j%4-1.5)*.27,1.06,48.16+Math.floor(j/4)*.29,.146,.14,.14,[0xe77713,0x87a039,0xce372b][i+1],j);
      }
    }
    // Blueberry rows and pick-your-own baskets south of the glasshouses.
    sign(83,78,'蓝莓园',-PI/2);
    for(let x=85;x<=103;x+=3.6){
      for(let j=0;j<=12;j++){
        const z=80+j*1.26,y=.54+.12*sin(x*j);
        add('petal',x,y,z,.82,y+.17,.79,j%2?0x506423:0x63792e,j);
        for(let i=0;i<13;i++){
          const a=rnd()*6.28,u=x+.56*cos(a),v=z+.56*sin(a);
          for(let k=0;k<3;k++)add('petal',u+.072*k,y*1.83-k*.052,v,.061,.065,.061,k?0x2b2541:0x51517d,a);
        }
      }
    }
    // The boardwalk uses the same centreline for planking, HUD and movement.
    // Fill each turn with a low, round landing so no gaps show at the mitres.
    const route=Trail.paiWalk;
    for(let i=1;i<route.length;i++){
      const [x,z]=route[i-1],[u,v]=route[i],len=hypot(u-x,v-z),a=Math.atan2(u-x,v-z);
      const S=sin(a),C=cos(a),n=Math.ceil(len/.29),bays=Math.ceil(len/2.45);
      if(i>1)add('pad',x,.076,z,1.65,.18,1.65,wood);
      for(let j=0;j<n;j++){
        const k=len*(j+.5)/n;
        box(x+k*S,.115+i*.0004,z+k*C,3,.13,len/n-.008,j%3?0x926042:0xa7724c,a);
      }
      for(const s of [-1,1]){
        const X=x+1.42*C*s,Z=z-1.42*S*s;
        box(X+len*S*.5,-.074,Z+len*C*.5,.16,.32,len,wood,a);
        for(let j=0;j<bays;j++){
          const k=len*(j+.5)/bays;
          box(X+k*S,.045,Z+k*C,.13,2.12,.13,wood,a);
          box(X+k*S,1.13,Z+k*C,.16,.1,.16,trim,a);
        }
        for(const h of [.52,1.02])box(X+len*S*.5,h,Z+len*C*.5,.09,.09,len-1.55,h>1?trim:wood,a);
      }
    }
    level(.18);
    shelter(37,254,4.04,3.94);
    shelter(-11,238,6.74,3.94);
    for(let j=0;j<25;j++){
      const x=-13.4+j*.2;
      for(const [y,h] of [[.46,.92],[2.34,1.03]])box(x,y,239.32,.189,h,.075,j%4?wood:trim);
    }
    box(-11,.94,239.25,5.1,.09,.25,trim);
    level(1.65);
    sign(-52.2,201.4,'派河湿地',PI);sign(83,201.4,'湿地栈道',PI);
    level(0);
    for(let x=-116;x<=116;x+=6.2){
      if(abs(x+49)>3&&abs(x-80)>3)tree(x,193,4.4+rnd()*3,0x9a993e);
    }
    // The old map ended at bare soil beside the flower field. A belt of
    // poplars screens that boundary from both the gallery and the dike.
    for(const side of [-1,1])for(let i=0;i<48;i++){
      const z=-97+i*6.25;
      tree(side*(116+rnd()*3),z,5+rnd()*6,i%3?0x697632:0xaf852c);
    }
    const beds=[];
    // A single locally drawn plant atlas keeps petal edges, stems and
    // different bloom angles even at eye level. Two triangles per clump.
    const cards=document.createElement('canvas');cards.width=1024;cards.height=512;
    const g=cards.getContext('2d');
    function oval(x,y,w,h,a,c){
      g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,a,0,2*PI);g.fill();
    }
    const colors=['#ff5631','#ffad1e','#ffde49','#fff6dc','#fd6194','#bb80f1'];
    for(let k=0;k<8;k++){
      g.save();g.translate(k*128,0);
      for(let j=0;j<8;j++){
        const x=19+rnd()*90,y=24+rnd()*127,leaf=j%2?'#677025':'#465924';
        g.strokeStyle=leaf;g.lineWidth=2.2;
        g.beginPath();g.moveTo(x,258);g.quadraticCurveTo(x+12,188,x,y);g.stroke();
        for(let l=0;l<4;l++){
          const s=l%2?1:-1;
          oval(x+s*9+5,y+37+l*28,18,5,s*.68,leaf);
        }
        if(k>=6)continue;
        const c=colors[k],r=5+rnd()*3.5;
        for(let i=0;i<9;i++){
          const a=i*.698;
          oval(x+r*cos(a),y+r*sin(a)*.76,r,.52*r,a,c);
        }
        oval(x,y,r*.62,r*.51,0,k===2?'#874015':'#f6c12b');
        oval(x-1,y-1,2,1,0,'#fff291');
      }
      // Slender seed heads for the reed banks.
      if(k>=6)for(let i=0;i<9;i++){
        const x=20+rnd()*88,y=15+rnd()*90;
        g.strokeStyle='#9a8434';g.lineWidth=1.1;g.beginPath();g.moveTo(x-11,258);g.lineTo(x,y);g.stroke();
        for(let n=0;n<15;n++)oval(x-4+rnd()*7,y+n*2,1,6,.43-rnd(),n%2?'#e8cb94':'#dfbd73');
      }
      g.restore();
    }
    // One tall sunflower per card, facing roughly east along the lane.
    g.save();g.translate(0,256);
    oval(64,154,3.1,116,0,'#67711e');
    for(let i=0;i<5;i++)oval(64+(i%2?20:-20),121+i*27,26,11,i%2?-.5:.5,i%2?'#697822':'#45541b');
    for(let i=0;i<36;i++){
      const a=i*PI/18;
      oval(64+34*cos(a),59+34*sin(a),21,6,a,i%2?'#ffd338':'#ffa916');
    }
    oval(64,59,24,24,0,'#693415');
    for(let i=0;i<100;i++){
      const a=i*2.4,r=2.24*Math.sqrt(i);
      oval(64+r*cos(a),59+r*sin(a),1.65,1.65,a,i%3?'#472916':'#96642c');
    }
    g.restore();
    const atlas=new T.CanvasTexture(cards);atlas.colorSpace=T.SRGBColorSpace;assets.push(atlas);
    const blooms=new T.MeshBasicMaterial({map:atlas,alphaTest:.33,side:T.DoubleSide,vertexColors:true});
    function bed(count,plant){
      const xyz=[],uv=[],rgb=[],indices=[];
      function clump(x,z,y,h,w,k,brightness){
        const a=k===8?1.07+rnd()*.63:rnd()*PI,u=cos(a)*w,v=sin(a)*w,b=.29*h,idx=xyz.length/3;
        xyz.push(x-u,y,z-v,x+u,y,z+v,x+u-b*sin(a),y+h,z+v+b*cos(a),x-u-b*sin(a),y+h,z-v+b*cos(a));
        const l=k%8/8+.001,r=l+.123,v0=k===8?0:.5;
        uv.push(l,v0,r,v0,r,v0+.5,l,v0+.5);
        for(const t of [.54,.54,1,1])rgb.push(brightness*t,brightness*t,brightness*t);
        indices.push(idx,idx+1,idx+2,idx,idx+2,idx+3);
      }
      for(let i=0;i<count;i++)plant(clump,i);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(indices);
      geo.computeBoundingSphere();
      const m=new T.Mesh(geo,blooms);scene.add(m);beds.push(m);
    }
    for(let j=0;j<6;j++)bed(touch?3300:5000,clump=>{
      const x=-105+50*rnd(),z=-28+j*19+rnd()*19;
      if(abs(x+80)<1.55||abs(z-40)<1.6||abs(z+24)<1.65||hypot(x+91,z-7)<3.3)return;
      const f=(z+30+4*sin((x+97)*.19+z*.074))/3.9;
      clump(x,z,-.026,.44+rnd()*.27+.075*sin(x+z),.25+rnd()*.13,Math.floor(f+12+(rnd()-.5)*.5)%6,.6+rnd()*.55);
    });
    for(const start of [-19,24,44]){
      bed(176,(clump,i)=>{
        const z=start+Math.floor(i/4)*.31+rnd()*.21;
        clump(-82.3-i%4*.53+rnd()*.2,z,-.02,.84+rnd()*.5,.27,8,.68+rnd()*.44);
      });
    }
    for(const [x,z,w,d] of Trail.islets){
      add('petal',x,-.67,z,w,.63,d,0x766641);
      bed(touch?540:780,(clump,i)=>{
        const a=rnd()*6.28,r=Math.sqrt(rnd()),u=x+w*r*sin(a),v=z+d*r*cos(a);
        clump(u,v,-.32,.4+(1-r*.82)*(.74+rnd()*1.43),.28+rnd()*.35,6+i%2,.58+rnd()*.59);
      });
    }
    // Keep sightlines open at both ramps and at the egret windows.
    for(let j=0;j<6;j++)bed(460,(clump,i)=>{
      const x=-120+j*40+rnd()*40;
      if(abs(x+49)<4||abs(x-80)<4||sin(.25*x)<-.55)return;
      clump(x,211+rnd()*3,-.36,.73+rnd()*.98,.41,6+i%2,.7+rnd()*.44);
    });
    return (camera,t,reduce)=>{
      for(let i=0;i<rotors.length;i++)rotors[i].rotation.z=.48+(reduce?0:t*(i?.127:.183));
      for(const b of beds){
        const s=b.geometry.boundingSphere;
        b.visible=s.center.distanceTo(camera.position)<s.radius+(touch?53:78);
      }
    };
  }
  function build(scene,id,obstacles,occluders,images,season=1){
    const lake=id===3,touch=matchMedia('(pointer:coarse)').matches;
    let seed=39247+id;
    const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const rand=(a,b)=>a+random()*(b-a);
    const obj=new T.Object3D(),up=new V(0,1,0);
    const batches={},assets=[];
    let base=0;
    // Codes shared with Heng.finishBanks. Stems use the same bark as
    // distant trunks but keep their original tapered pole geometry.
    const finishes={lane:1,walk:2,pavers:3,road:4,verge:5,trunk:6,stem:6,
      revetment:7,plaster:8,pane:9,concrete:10,glazing:11,ashlar:12,deckRoad:13,deckWalk:14,
      pantile:15,joinery:16,flagstone:17,slat:18,planking:19,lacquer:20};
    function add(kind,x,y,z,w,h,d,c,ry=0,rx=0,rz=0,dx=0){
      const finish=id===7&&finishes[kind]||0;
      if(finish)kind=kind==='stem'||kind==='lacquer'?'pole':'beam';
      obj.position.set(x,y+base,z);obj.scale.set(w,h,d);
      if(ry?.isQuaternion)obj.quaternion.copy(ry);
      else obj.rotation.set(rx,ry,rz,'YXZ');
      obj.updateMatrix();
      // Fit a diamond cross section under both roof slopes. The lower
      // half sits inside the wall, so this shares the ordinary box batch.
      if(kind==='endWall'){
        // Same diamond section across X for canal houses with a north-south ridge.
        kind='beam';
        obj.matrix.set(w/2,-w/2,0,x, h/2,h/2,0,y+base, 0,0,d,z, 0,0,0,1);
      }else if(kind==='gable'){
        kind='beam';
        obj.matrix.set(w,0,0,x, 0,h/2,-h/2,y+base, 0,d/2,d/2,z, 0,0,0,1);
      }
      // Offset the two Z ends of a unit box by ±dx/2 for joined road bends.
      if(dx)obj.matrix.elements[8]+=dx;
      (batches[kind]??=[]).push([obj.matrix.clone(),new T.Color(c),finish]);
    }
    const box=(...a)=>add('beam',...a);
    function stick(a,b,r,c=wood,kind="pole"){
      const v=b.clone().sub(a),mid=b.clone().lerp(a,.5);
      add(kind,mid.x,mid.y,mid.z,r,v.length(),r,c,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
    }
    function post(x,z,h,r=.105,c=wood,kind='pole'){
      add(kind,x,h*.5-.15,z,r,h+.3,r,c);
      obstacles.push({x,z,r});
    }
    function roof(x,z,y,w,d,c){
      const rise=w*.21;
      for(const s of [-1,1]){
        add(id===7?'pantile':'beam',x,y+rise/2,z+s*d*.25,w,.15,hypot(d/2,rise),c,0,s*Math.atan2(rise,d/2));
        box(x,y,z+s*d*.5,w,.17,.16,wood);
        for(const u of [-1,1])stick(new V(x+u*w*.42,y,z+s*d/2),new V(x+u*w*.42,y+rise,z),.096);
      }
      box(x,y+rise+.06,z,w+.4,.19,.23,c);
      // On the canal the pantile material already follows both pitches.
      // Only the eaves and ridge need their own geometry in that scene.
      if(id!==7)for(let k=-w/2;k<w/2;k+=.26)for(const s of [-1,1])
        stick(new V(x+k,y+.064,z+s*d*.5),new V(x+k,y+rise+.08,z),.043,0x515456);
    }
    function shelter(x,z,w=6,d=5){
      for(const u of [-1,1])for(const v of [-1,1]){
        const a=x+u*(w/2-.67),b=z+v*(d/2-.63);
        post(a,b,3,.14,0x773724,id===7?'lacquer':'pole');
        for(const y of [.3,2.57])add('pole',a,y,b,.175,.13,.175,trim);
        stick(new V(a,2.14,b),new V(a-u*.86,2.96,b),.09);
        stick(new V(a,2.14,b),new V(a,2.96,b-v*.82),.09);
      }
      for(const v of [-1,1]){
        box(x,2.85,z+v*(d/2-.63),w-.28,.24,.22,0x843825);
        box(x+v*(w/2-.67),2.86,z,.2,.25,d-.32,trim);
        if(id===7){
          // Meet the roof at the actual inset of the post, not at the
          // lower edge of the eaves beyond it.
          const rise=w*.21*1.26/d;
          box(x,2.955+rise/2,z+v*(d/2-.63),w-.55,rise,.19,0x653d2b);
        }
      }
      roof(x,z,3,w,d,tile);
    }
    function lodge(x,z,w,c){
      if(id===7){
        add('plaster',x,1.38,z,w,3.44,4,c);
        add('gable',x,3.1,z,w-.06,2*(w+1)*.21,5,c);
        add('ashlar',x,.018,z,w+.116,.87,4.09,0x766d59);
      }else{
        box(x,1.55,z,w,3.1,4,c);
        // The gable follows the two roof pitches. Keep its lower half
        // inside the walls, and leave the overhang clear at each end.
        add('gable',x,3.1,z,w-.04,2*(w+1)*.21,5,c);
      }
      roof(x,z,3.1,w+1,5,tile);
      for(const s of [-1,1]){
        if(id!==7)box(x,.25,z+s*2,w,.5,.14,0x766d59);
        add(id===7?'joinery':'beam',x,1.13,z+s*2.04,1.18,2.26,.16,wood);
        if(id!==7){
          for(const u of [-.61,.61])box(x+u,1.15,z+s*2.125,.09,2.3,.12,0x473328);
          box(x,2.32,z+s*2.125,1.51,.14,.26,0x4a3628);
          box(x,1.14,z+s*2.121,.019,2.26,.009,0x37291f);
          for(const u of [-.104,.104])box(x+u,1.09,z+s*2.15,.04,.18,.064,0xc29d61);
          box(x,.04,z+s*2.28,1.53,.10,.42,0x84786a);
        }
        for(const side of [-1,1]){
          const a=x+side*w*.31;
          if(id===7){
            add('pane',a,1.67,z+s*2.065,1.26,1.3,.1,0x364650);
            continue;
          }
          box(a,1.67,z+s*2.065,1.26,1.3,.1,0x212b2d);
          for(let k=-2;k<=2;k++)box(a+k*.29,1.67,z+s*2.14,.05,1.31,.06,trim);
          for(let k=-1;k<=1;k++)box(a,1.67+k*.61,z+s*2.14,1.27,.06,.06,trim);
        }
      }
      for(let i=-w/2+.38;i<w/2;i+=.67)for(const v of [-1.68,-.56,.56,1.68])obstacles.push({x:x+i,z:z+v,r:.56});
    }
    function sign(x,z,text,angle,style){
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=144;
      const g=canvas.getContext('2d');
      const finish=style||(lake?{bg:'#633e2c',bd:'#d6b572'}:id===2?{bg:'#25473e',enamel:true}:{});
      Patina.sign(g,text,finish.kind||(lake?'lake':'trail'),'',id===7?0:76,finish);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;assets.push(map);
      const mesh=new T.Mesh(Patina.board(T,1.88,.53,.085),new T.MeshBasicMaterial({map}));
      mesh.name=(id===7?'横排头':Trail.parks[id].title)+' · '+text;
      if(id===7){
        if(style?.shoe){
          add('ashlar',x,.08,z,.29,.28,.29,0x948e7e);
          add('pole',x,.26,z,.112,.18,.112,0x3f4a45);
          box(x,1.235,z,1.07,.066,.114,0x524334,angle);
        }
      }else{
        // The old post poked through the writing on both sides. Sit the
        // board on a crosspiece and pin it into a low stone or iron shoe.
        box(x,1.212,z,1.19,.072,.126,lake?0x533c2a:0x36433b,angle);
        box(x,.075,z,.255,.23,.255,0x776f5f,angle);
        add('pole',x,.239,z,.089,.136,.089,lake?0x49372b:0x41473e);
      }
      mesh.position.set(x,1.51+base,z);mesh.rotation.y=angle;scene.add(mesh);occluders.push(mesh);
      post(x,z,id===7?1.26:1.21,id===7?.053:.08);
    }
    function bench(x,z,ry=0){
      const C=cos(ry),S=sin(ry),at=(u,v)=>[x+u*C+v*S,z-u*S+v*C];
      let q=at(0,0);box(q[0],.44,q[1],1.8,.1,.54,0xb78351,ry);
      q=at(0,-.27);box(q[0],.74,q[1],1.8,.45,.09,0xa16f43,ry);
      for(const u of [-.68,.68]){
        q=at(u,0);box(q[0],.22,q[1],.09,.44,.46,0x6e4a2d,ry);
        q=at(u,-.28);box(q[0],.62,q[1],.08,.7,.08,0x6e4a2d,ry);
      }
      obstacles.push({x,z,r:.42});
    }
    const nearStop=(x,z,r)=>Trail.parks[id].stations.some(s=>hypot(s.x-x,s.z-z)<r);
    // Water and food sources shared by residents and visiting birds.
    function ecology(cfg){
      const W=Trail.water;
      let fishSeed=cfg.seed;
      const fr=()=>((fishSeed=(Math.imul(fishSeed,1664525)+1013904223)>>>0)/4294967296);
      const fish=[];
      for(const [cx,cz,n,spread,palette,s0,s1] of cfg.schools)for(let i=0;i<n;i++){
        const a=fr()*6.283,r=1.1+fr()*spread;
        fish.push({cx,cz,r,flat:.55+fr()*.35,a,w:(fr()<.5?-1:1)*(.09+fr()*.17),
          size:s0+fr()*(s1-s0),bob:fr()*6.283,color:palette[i%palette.length]});
      }
      const school=Fishing.school(scene,fish,W),fishMesh=school.mesh;
      const tint=new T.Color();
      const padShape=new T.CircleGeometry(1,14,.32,5.82);padShape.rotateX(-Math.PI/2);
      const pads=[],L=cfg.lake;
      for(let i=0;i<cfg.pads;i++){
        const a=fr()*6.283,k=cfg.padK+fr()*cfg.padSpread;
        pads.push({x:L.x+cos(a)*L.rx*k,z:L.z+sin(a)*L.rz*k,
          s:.26+fr()*.43,rot:fr()*6.283,c:fr()<.14?'#e9c7ce':fr()<.3?'#7cab57':'#4c8748'});
      }
      const padMesh=new T.InstancedMesh(padShape,new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}),pads.length);
      padMesh.frustumCulled=false;const pd=new T.Object3D();
      pads.forEach((p,i)=>{
        pd.position.set(p.x,W+.012,p.z);pd.rotation.set(0,p.rot,0);pd.scale.setScalar(p.s);
        pd.updateMatrix();padMesh.setMatrixAt(i,pd.matrix);padMesh.setColorAt(i,tint.set(p.c));
      });
      padMesh.instanceColor.needsUpdate=true;scene.add(padMesh);
      // 横城湖 has a sloping bed. Its actual water edge is inside the
      // nominal lake outline, whereas 镜秋湖 uses a cut-out water plane.
      const radius=lake?Trail.lake3D:(x,z)=>Math.max(Trail.lake2D(x,z),1+Trail.elevation(x,z,id)-W);
      const wet=(x,z)=>radius(x,z)<.98&&!Trail.board(x,z,id);
      const shoals=Fishing.margins(scene,L,W,radius,wet,cfg.bays);
      const feeding={line:W,posts:cfg.posts,shoals,wet};
      return {update:school.update,feeding,fish,fishMesh,pads,padMesh};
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
    function tree(x,z,h,tint,grove=false){
      // Bake seasonal colour into the existing leaf instances. Keep some
      // evergreens on the slopes and preserve the layout across seasons.
      if(id===7&&season!==1){
        const n=Math.floor(abs(sin(x*4.1+z*2.7))*13)%5;
        tint=[[0x789b51,0x95ac5e,0x7f9c49,0x639355,0x517448],null,
          [0xb37c3e,0xd9a348,0xae5e35,0x9f9544,0x537045],
          [0x8f8872,0x96917c,0x878068,0x738273,0x456350]][season][n];
      }
      const r=.023*h+.037;
      // Use crossed seasonal crowns for the extended riparian belts.
      if(grove==='woods'||grove==='orchard'){
        const orchard=grove==='orchard',wild=id===7&&!orchard;
        const lean=wild?.104*sin(x*1.53-z*.69):0,w=h*(orchard?1.01:.94)+(wild?h*.14*cos(z*.81+x):0);
        add(id===7?'trunk':'beam',x-lean*h*.23,h*.23,z,r*1.5,h*.91,r*1.5,
          lean>.05?0x51432f:lean<-.05?0x493c2e:0x5a4029,0,0,lean);
        obstacles.push({x,z,r,crown:w,top:base+h*.69});
        // Three intersecting crowns, including a high-angle card visible
        // from the pagoda and hill. No per-frame billboard rotations.
        for(let k=0;k<3;k++){
          const a=x+k*2.09;
          add('spray',x-lean*h*.61+w*.086*cos(a),h*(k===2?.83:.64),z+w*.086*sin(a),
            w,w*(orchard?.81:.96),1,tint,a,k===2?-1.02:k?.38:-.24);
        }
        return;
      }
      if(grove){
        add(id===7?'trunk':'beam',x,h*.31,z,r*1.6,h*.65,r*1.6,0x5a3927);
        obstacles.push({x,z,r,crown:h*.73,top:base+h*.64});
        for(let j=0;j<3;j++){
          const a=x+2.1*j;
          crowns.push([new V(x+cos(a)*h*.14,base+h*(j?.66:.86),z+sin(a)*h*.14),tint,h*.69,a]);
        }
        return;
      }
      const foot=new V(x,-.06,z),fork=new V(x+.22,h*.43,z-.19);
      stick(foot,fork,r,0x5a3927,id===7?'stem':'pole');
      const dy=fork.y-foot.y,t=(h*.28-foot.y)/dy;
      obstacles.push({x,z,r,top:base+h*.68,bark:[x+.22*t,h*.28+base,z-.19*t,
        r*(1-.18*t),.22/dy,-.19/dy,-.18*r/dy,9]});
      for(let j=0;j<7;j++){
        // Preserve the trunk and bark seats. Vary only the tips of the
        // riparian trees, with a stable bearing even after a season change.
        const phase=id===7?sin(z*.7+x*.23+j*7.8):0;
        const a=j*2.4+x+.56*phase,k=h*(j===0?.04:.19+.13*sin(a*1.3));
        const tip=new V(x+k*cos(a),h*(j===0?1:.67+.22*cos(a)+.06*phase),z+k*sin(a));
        if(id===7)stick(fork,tip,.096,0x5c412c,"beam");
        else stick(fork,tip,.058,0x5c412c);
        tip.y+=base;crowns.push([tip,tint,h*.48,a]);
      }
    }
    const color=x=>lake?(x<-20?0xe6571b:x>32?0xf39725:0xffcc2e):0x9eaa43;
    let shrubShadows;
    if(id===7)shrubShadows=Heng.furnish({box,add,season,post,lodge,tree,shelter,sign,obstacles,rand,random,level:y=>base=y});
    else if(lake){
      for(const [x,y,z] of Trail.lakeBranches){
        const s=x>0?1:-1;
        tree(x+1.62*s,z,6.2+random()*3,color(x));
        stick(new V(x+1.71*s,y-.38,z-.08),new V(x+.28*s,y-.063,z),.064);
        box(x,y-.044,z,.67,.088,.126,0x684730);
      }
      for(const [x,h,z] of [...Trail.lakePosts,...Trail.lake3Posts])post(x,z,h,.16);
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
      for(let z=28;z<75;z+=5.6)for(const x of [-4.3,4.3])tree(x,abs(z-Trail.inland(x))<2?z-2.35:z,rand(7,11),0xffd531);
      for(let i=0;i<330;i++){
        const x=rand(-77,77),z=rand(.65,86);
        if((abs(x)<19&&z<26)||abs(x)<6||abs(abs(x)-48)<5&&z<12||
          (x>31&&x<57&&z>29&&z<49)||Trail.parkPath(x,z)<2.7||hypot(x+48,z-27)<7||
          obstacles.some(o=>hypot(x-o.x,z-o.z)<4.2))continue;
        tree(x,z,rand(5,10.8),random()<.3?0xdf8a1c:color(x));
      }
      for(const [x,z,i] of [[-51,35,3],[3.05,46.2,4],[50,37,5],[-28,65,6],[-45,-.5,1],[44,3,2]]){
        sign(x,z,Trail.parks[id].stations[i].name,i===4?PI:0);
      }
      // ── 金秋湖畔扩建：银杏林道、红枫岗、芦苇湾与镜秋湖 ─────────────────
      // 荷风栈道：从环湖步道北端伸进镜秋湖的木栈道（pier3At / floor .13）。
      for(let i=0,z=115.2;z<132.6;z+=.25,i++)box(0,.058,z,3.46,.125,.238,i%3?0xba8150:0xb6753e);
      for(const s of [-1,1]){
        for(let z=117.9;z<132.8;z+=3.3)post(s*1.68,z,1.02,.1);
        for(const h of [.42,.9])box(s*1.68,h,125.1,.07,.075,14.4,wood);
        box(s*1.66,.14,123.9,.1,.16,17,trim);
      }
      // 红枫岗观景亭、四个新站点木牌。
      shelter(-119,146,5.6,4.6);
      for(const [sx,sz,i] of [[3.5,88.2,7],[-108.2,135.4,8],[42.4,124.3,9],[-3.8,113.8,10]])
        sign(sx,sz,Trail.parks[id].stations[i].name,0);
      // 银杏林道：两排银杏沿中轴向南接到镜秋湖，湖南岸再续一段。
      for(let z=80;z<113;z+=5.6)for(const x of [-4.3,4.3])tree(x,z,rand(7,11),0xffd531);
      for(let z=172;z<193;z+=5.6)for(const x of [-4.3,4.3])tree(x,z,rand(7,11),0xffd531);
      // 红枫岗：西南片区的红枫林，以及东侧的金色秋林。
      const maples=[0xd8431b,0xe56a1f,0xc22e19,0xe8a13a,0xb5301c];
      for(let n=0;n<(touch?46:86);n++){
        const x=rand(-132,-74),z=rand(106,191);
        if(Trail.parkPath(x,z)<2.9||Trail.lake3D(x,z)<1.2||hypot(x+109.3,z-140)<4.6||
           obstacles.some(o=>hypot(o.x-x,o.z-z)<4.2))continue;
        tree(x,z,rand(5.4,9.6),maples[n%maples.length]);
      }
      for(let n=0;n<(touch?40:72);n++){
        const x=rand(56,132),z=rand(106,191);
        if(Trail.parkPath(x,z)<2.9||Trail.lake3D(x,z)<1.2||hypot(x-36.7,z-127.2)<4.6||
           obstacles.some(o=>hypot(o.x-x,o.z-z)<4.2))continue;
        tree(x,z,rand(5.2,9.4),n%3?0xf3a52f:n%2?0xffcc2e:0xd77a1e);
      }
      // 环湖外侧的秋树，给镜秋湖一圈疏朗的树冠线。
      for(let n=0;n<20;n++){
        const a=(n+.5)*Math.PI/10,D=1.27+(n%3)*.05,x=40*D*cos(a),z=142+23*D*sin(a);
        if(Trail.parkPath(x,z)<2.5||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.2))continue;
        tree(x,z,rand(5,8.8),color(x));
      }
      // 外圈疏林：填补新堤、新径与田边。
      for(let n=0;n<(touch?46:86);n++){
        const x=rand(-132,132),z=rand(2,206);
        if(abs(x)<72&&z<80)continue;
        if(x<-72&&z>104||x>54&&z>104||z<12)continue;
        if(Trail.parkPath(x,z)<2.9||Trail.lake3D(x,z)<1.18||obstacles.some(o=>hypot(o.x-x,o.z-z)<4.2))continue;
        if(nearStop(x,z,5))continue;
        tree(x,z,rand(4.8,8.6),color(x));
      }
      // Anchor the ring perches after both density variants have planted
      // their groves. The first eight forks belong to the existing avenue.
      const roots=[[4.3,85.6],[-4.3,91.2],[4.3,96.8],[-4.3,96.8],
        [4.3,102.4],[-4.3,85.6],[4.3,108],[-4.3,108],
        [49.1,132.1],[30.8,119.5],[48.4,148.8],[-30.7,119.8],[-45.7,132.1],
        [-45.7,151.9],[-30.7,164.2],[-7.1,170.6],[18.8,169.3],[40.3,160.6],
        [-106.2,133.3],[-113.4,140.2],[-102.9,146],[-112.9,152.9],[-107.6,158.7],
        [-119,142.6],[-102.6,130.4],[-113.5,160.8],[-99.9,168.4],[-110.3,178.9]];
      Trail.lake3Branches.forEach(([x,y,z],i)=>{
        const [u,v]=roots[i];
        if(i>=8)tree(u,v,6.6+1.14*sin(i*2.13),i>=18?maples[i%5]:color(x));
        const a=Math.atan2(z-v,x-u),dx=cos(a),dz=sin(a),bend=.19*sin(i*4.13);
        const elbow=new V((x+u)*.5-bend*dz,y-.21+.09*cos(i),(z+v)*.5+bend*dx);
        stick(new V(u+.1,y-.48,v-.08),elbow,.077,0x594030);
        stick(elbow,new V(x-.16*dx,y-.068,z-.16*dz),.056,0x684730);
        // Both feet sit on the level last span, even on the slanted forks.
        box(x,y-.043,z,.51,.086,.116,0x65432e,-a);
        stick(elbow,new V(elbow.x-.31*dz,y+.18,elbow.z+.31*dx),.022,0x694836);
      });
      // 芦苇湾的芦苇和南岸香蒲：沿镜秋湖浅水边缘成丛。
      for(let n=0;n<(touch?420:760);n++){
        const a=(n%3===0?-0.75:0.4)+rand(0,3.4),D=rand(.86,1.02);
        const x=40*D*cos(a)+rand(-.3,.3),z=142+23*D*sin(a)+rand(-.3,.3);
        if(Trail.parkPath(x,z)<1.45||Trail.lake3D(x,z)>1.04)continue;
        const h=rand(.62,1.55);
        add('grass',x,h*.32,z,rand(.026,.06),h,rand(.025,.05),n%3?0xcfa961:0x9a9149,rand(0,6),.42);
        if(n%5===0)add('pad',x,h*.85,z,.04,.11,.04,0x8d6b3c,rand(0,6));
      }
      // 落叶与新草坪：让新扩展的秋林与环湖路铺满落叶色。
      for(let i=0;i<(touch?1500:3000);i++){
        const x=rand(-134,134),z=rand(1,208);
        if(abs(x)<72&&z<80||Trail.parkPath(x,z)<1.9||Trail.lake3D(x,z)<1)continue;
        if(i%4===0)add('grass',x,rand(.13,.38)*.33,z,.066,rand(.3,.7),.045,0x8b8a3a,i,.35);
        add('petal',x,.014,z,rand(.045,.09),.012,rand(.07,.12),i%4?0xf29a24:0xd7641b,i);
      }
      // 环湖长椅：镜秋湖南岸、东岸、西岸和芦苇湾。
      bench(3.6,170.9,0);bench(48.4,138,-PI/2);bench(-48.4,142,PI/2);bench(40,125.9,-1.95);
    }else{
      lodge(-40,-61,7,0xfff6de);lodge(-30,-58,6,0xe9dcc3);lodge(-42,-44,6,0xf0e6d1);
      shelter(-5.5,-57,6.6,5);
      for(const s of [-1,1]){
        for(let i=0;i<8;i++)box(-5.5+s*2.61,.16+i*.18,-57,.13,.17,3.8,i%2?wood:trim);
        box(-5.5+s*2.61,2.44,-57,.12,.66,3.8,wood);
      }
      for(let i=0;i<7;i++)box(-5.5,.1+i*.15,-58.87,5.2,.14,.12,wood);
      for(let i=-2;i<=2;i++)obstacles.push({x:-5.5+i,z:-58.87,r:.49});
      for(const x of [-8.11,-2.89])for(let i=-1.5;i<=1.5;i+=.75)obstacles.push({x,z:-57+i,r:.34});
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
      box(x+.78,y,z,3.3,.21,.24,wood);post(x+2.1,z,2.25,.19);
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
      // ── 牛角大圩扩建：横城湖、四季花海、葡萄长廊与稻浪亭 ──────────────
      // 横城湖栈桥：跨过湖岸伸向湖心（pier2At / floor .13）。
      for(let i=0,z=100.2;z<118.4;z+=.25,i++)box(0,.058,z,3.46,.125,.238,i%3?0xba8150:0xb6753e);
      for(const s of [-1,1]){
        for(let z=101;z<118.6;z+=3.36)post(s*1.68,z,1.02,.1);
        for(const h of [.42,.9])box(s*1.68,h,109.3,.07,.075,18.1,wood);
        box(s*1.66,.14,109.3,.1,.16,18.2,trim);
      }
      // 横城湖观景亭与稻浪亭。
      shelter(-11,95.8,5.8,4.6);
      shelter(-88,152,5.6,4.6);
      for(const [sx,sz,i] of [[-4,97.6,7],[-76.2,22.8,8],[83.8,22.6,9],[-76.4,151.2,10]])
        sign(sx,sz,Trail.parks[id].stations[i].name,0);
      // 葡萄长廊：沿东堤葡萄架的一列藤荫。
      {
        for(let z=8;z<=34;z+=4.33){
          post(78.58,z,2.62,.105,0x773724);post(81.42,z,2.62,.105,0x773724);
          box(80,2.68,z,3.35,.13,.17,wood);
        }
        for(let z=8.5;z<=34;z+=.83)box(80,2.79,z,3.5,.055,.085,trim);
        for(let i=0;i<(touch?170:320);i++){
          const z=rand(8,34),side=random()<.5?-1:1,x=80+side*rand(.3,1.62),y=2.58+rand(0,.36);
          add('petal',x,y,z,rand(.14,.34),rand(.1,.2),rand(.14,.32),i%3?0x6d8b3a:0x9aa84a,rand(0,6));
          if(i%3===0)add('petal',x-.12,y-.24,z+.1,rand(.08,.14),rand(.13,.2),rand(.08,.14),0x6c3b78);
        }
      }
      // 稻浪：四片金色稻田。
      {
        const plots=[[-100,-60,106,182],[60,100,106,182],[-100,-58,-96,-70],[58,100,-96,-70]];
        const per=touch?900:1700;
        for(const [x0,x1,z0,z1] of plots)for(let i=0;i<per;i++){
          const x=rand(x0,x1),z=rand(z0,z1);
          if(Trail.dike(x,z)<1.8||Trail.elevation(x,z,2)<-.03||hypot(x+88,z-152)<4.6)continue;
          const h=.52+random()*.4;
          add('grass',x,h*.33,z,.1,h,.065,i%3?0xd9b44b:0xc9a23a,rand(0,6),.36);
        }
      }
      // 蓝莓、葡萄采摘园：东堤内的果树。
      for(let z=-74;z<0;z+=5.2)for(let x=63;x<99;x+=5.4){
        if(Trail.dike(x,z)<2.6||nearStop(x,z,6)||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.1))continue;
        tree(x+rand(-.7,.7),z+rand(-.6,.6),rand(2.6,3.7),random()<.28?0xd77b7b:random()<.5?0xa7b34a:0xcf9b4a);
      }
      // 环湖柳树与外围林带。
      for(let n=0;n<20;n++){
        const a=(n+.5)*PI/10,D=1.24+(n%2)*.06,x=46*D*cos(a),z=138+26*D*sin(a);
        if(Trail.dike(x,z)<2.4||Trail.elevation(x,z,2)<-.04||Trail.pier2At(x,z)||
           nearStop(x,z,3.6)||obstacles.some(o=>hypot(o.x-x,o.z-z)<3.2))continue;
        tree(x,z,rand(4.8,7.8),n%4?0xb7ab45:0xd59a35);
      }
      for(let n=0;n<(touch?90:165);n++){
        const x=rand(-113,113),z=rand(-100,192);
        if(abs(x)<57&&abs(z)<68)continue;
        if(x<-58&&z>-88&&z<96||x>58&&z>-80&&z<98||x>54&&z>104||x<-58&&z>104||z>188||z<-84)continue;
        if(Trail.dike(x,z)<2.8||Trail.elevation(x,z,2)<-.04||nearStop(x,z,5)||
           obstacles.some(o=>hypot(o.x-x,o.z-z)<3.8))continue;
        tree(x,z,rand(4.7,8.4),n%5===0?0xc99b3d:color(x));
      }
      // 湖岸芦苇、河口水草和新草地。
      for(let n=0;n<(touch?420:760);n++){
        const a=rand(0,6.283),D=rand(.87,1.02),x=46*D*cos(a),z=138+26*D*sin(a);
        if(Trail.dike(x,z)<1.5||Trail.pier2At(x,z)||Trail.elevation(x,z,2)<-.6)continue;
        const h=rand(.55,1.35);
        add('grass',x,h*.33,z,rand(.03,.06),h,rand(.03,.05),n%3?0xc7a35b:0x9f984c,rand(0,6),.42);
      }
      for(let n=0;n<(touch?240:450);n++){
        const z=rand(-100,102);if(z>-62&&z<64)continue;
        const side=random()<.5,x=side?Trail.shore(z)+rand(-1.1,.5):Trail.far(z,2)+rand(-.5,1.1);
        const h=rand(.55,1.3);
        add('grass',x,h*.33,z,rand(.03,.06),h,rand(.03,.05),n%3?0xc7a35b:0x9f984c,rand(0,6),.42);
      }
      for(let i=0;i<(touch?2000:4000);i++){
        const x=rand(-113,113),z=rand(-100,192);
        if(abs(x)<57&&abs(z)<68||Trail.dike(x,z)<1.55||Trail.elevation(x,z,2)<-.04)continue;
        if(x<-57&&z>-86&&z<94||x>58&&z>-82&&z<4||x>54&&z>104||x<-58&&z>104||z>186||z<-82)continue;
        if(i%3===0)add('petal',x,.014,z,.055,.012,.085,i%3?0xf6a02b:0xe5c34d,i);
        const h=.18+.55*random();
        add('grass',x,h*.33,z,.085,h,.055,x<0?0xc69320:0x909239,i,.36);
      }
      bench(53.4,138,-PI/2);bench(3.6,171,0);
    }
    // Soft ground shadows and flowers are decoration only. Generate them
    // after the trunk positions, never changing the walkable route on mobile.
    const shade=document.createElement('canvas');shade.width=shade.height=128;
    const ctx=shade.getContext('2d'),fade=ctx.createRadialGradient(64,64,1,64,64,63);
    fade.addColorStop(0,'#241b11ad');fade.addColorStop(1,'#25130600');
    ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
    const shadow=new T.CanvasTexture(shade);assets.push(shadow);
    for(const o of obstacles)if(o.bark)add('shade',o.x-1,(id===7?Heng.floor(o.x,o.z):0)+.013,o.z+1,6.6,8,1,0xffffff,0,-PI/2);
    const fields=id===2&&polder({scene,box,add,stick,post,sign,tree,shelter,obstacles,touch,level:y=>base=y,assets});
    for(const [v,tint,w,a] of crowns){
      add('spray',v.x,v.y,v.z,w,w*.81,1,tint,a,-.42);
      add('spray',v.x,v.y-.37,v.z,w,w*.77,1,tint,a+1.6,.69);
      if(!touch)add('spray',v.x,v.y-.56,v.z,w,w,1,tint,a,-1.48);
    }
    for(let i=0;i<(touch?3100:6200);i++){
      const x=rand(lake?-73:id===7?Heng.bounds.x0+9:-58,lake?73:id===7?127:58),z=lake?rand(-1,80):id===7?rand(-177,147):rand(-68,68);
      if(id===7){
        // The widened river, the 总干渠 and the lake are excluded by dry().
        if(Heng.road(x,z)>1.65&&Heng.dry(x,z,.85)){
          const h=rand(.23,.61);
          if(!Heng.onForecourt(x,z))add('grass',x,Heng.floor(x,z)+.12,z,.075,h,.064,0x8c983d,i,.3);
        }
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
    if(id===2||id===3){
      // One shared tile for the wood and plaster. Project in local metres
      // so long posts and short planks don't stretch the same UV rectangle.
      const grain=Patina.texture(T,assets);
      basic.onBeforeCompile=shader=>{
        shader.uniforms.grainTile={value:grain};
        shader.vertexShader='varying vec2 grainUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vec3 local=position*size;
          vec2 face=abs(normal.y)>.7 ? local.xz : vec2(local.x+local.z,local.y);
          grainUV=face*(size.y>size.x&&size.y>size.z?vec2(1.6,.26):vec2(.32,1.18))+instanceMatrix[3].xz*.17;`);
        shader.fragmentShader='uniform sampler2D grainTile; varying vec2 grainUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec4 dye=texture2D(grainTile,grainUV);
          diffuseColor.rgb*=.64+dot(dye,vec4(.34,.17,.26,.08));`);
      };
    }
    const kinds={beam:new T.BoxGeometry(),pole:new T.CylinderGeometry(.82,1,1,id===7&&touch?6:9),
      spray:new T.PlaneGeometry(),shade:new T.PlaneGeometry(),pad:new T.CylinderGeometry(1,1,1,9),
      petal:new T.IcosahedronGeometry(1),grass:new T.ConeGeometry(1,1,4)};
    // Six-sided post caps are flat. Fan each from a rim vertex rather
    // than the centre, preserving both closed faces with four fewer triangles.
    if(id===7&&touch){
      const g=kinds.pole,ix=g.index.array;
      const [wall,top,bottom]=g.groups;
      const indices=Array.from(ix.subarray(0,wall.count));
      for(const cap of [top,bottom]){
        const rim=ix[cap.start+(cap===top?0:1)];
        cap.start=indices.length;
        for(let i=1;i<g.parameters.radialSegments-1;i++){
          if(cap===top)indices.push(rim,rim+i,rim+i+1);
          else indices.push(rim,rim+i+1,rim+i);
        }
        cap.count=indices.length-cap.start;
      }
      g.setIndex(indices);
    }
    leaf.onBeforeCompile=s=>gladeBranches(s,scene,'crown',false,season);
    let reeds;
    if(batches.rush){
      const map=Heng.reedTexture();
      assets.push(map);
      reeds=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.33});
      reeds.onBeforeCompile=s=>gladeBranches(s,scene,'reed');
      kinds.rush=kinds.spray;
    }
    const cells=[];
    for(const [kind,list] of Object.entries(batches)){
      const solid=kind==='beam'||kind==='pole',groups=new Map();
      // At the canal bridge entire trees are seen in silhouette. Batch
      // their leaves like the trunks and let the same frustum cull both.
      const canopy=id===7&&kind==='spray';
      // The busy intake only needs small cells. In the outer valley group
      // widely spaced trunks and houses together. Bin the railings around
      // the lakeside path separately from beams around the spillway.
      const span=canopy?125:kind==='beam'?92:46;
      for(const item of list){
        const m=item[0].elements;
        let k;
        // All five small reed beds share one inexpensive cutout draw.
        if(kind==='rush')k=0;
        else if(id===7&&solid){
          // Centre the thin post batches on the footbridges. Wider
          // outlying cells join isolated poles without inflating beam bounds.
          const beam=kind==='beam',x=m[12]-(beam?40:0),z=m[14]-(beam?20:50);
          const core=abs(x)<120&&abs(z)<120,size=core?80:beam?175:200;
          k=Math.round(x/size)+65536*Math.round(z/size)+(core?0:1e7);
        }else if(solid||canopy){
          k=Math.round(m[12]/span)+65536*Math.round((m[14]-(canopy?20:0))/span);
        }else k=Math.floor(m[12]/32)+65536*Math.floor(m[14]/32);
        if(!groups.has(k))groups.set(k,[]);
        groups.get(k).push(item);
      }
      for(const items of groups.values()){
        const material=kind==='spray'?leaf:kind==='rush'?reeds:kind==='shade'?shadowMat:basic;
        let shape=kinds[kind];
        // Keep the pavement in the existing solid batches. Each cell has
        // its own one-byte finish per instance; other parks share shapes.
        if(id===7&&material===basic){
          shape=shape.clone();
          shape.setAttribute('finish',new T.InstancedBufferAttribute(Uint8Array.from(items,o=>o[2]),1));
        }
        const mesh=new T.InstancedMesh(shape,material,items.length);
        items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
        mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false; // All placements are in the instance buffer.
        mesh.receiveShadow=kind!=='shade';
        if(solid){
          // Enclose the full transformed beams, including ends crossing a
          // cell boundary. Never distance-hide a blocker or shadow caster.
          mesh.computeBoundingBox();mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere());
          mesh.castShadow=true;mesh.userData.fixedOccluder=true;occluders.push(mesh);
        }
        else if(canopy)mesh.castShadow=true; // cached once on map entry
        else{mesh.computeBoundingSphere();cells.push(mesh)}
        scene.add(mesh);
      }
    }
    const W=Trail.water;
    const lakeLife=(lake||id===2)?ecology(lake?{
      seed:68421,lake:Trail.lake3,pads:56,padK:.6,padSpread:.27,
      schools:[
        [0,140,14,11,['#e88122','#f0c14b','#b74a19','#8e2f16'],.28,.48],
        [-16,134,10,7,['#e88122','#f0c14b','#b74a19'],.24,.4],
        [16,148,10,7,['#c9d5d2','#8ea3a3','#5e7777'],.22,.36],
        [-12,150,8,6,['#e88122','#f0c14b','#d97c2d'],.26,.42],
        [24,134,8,5,['#c9d5d2','#8ea3a3','#e88122'],.22,.36],
        [-24,145,8,5,['#e88122','#d97c2d','#5e7777'],.22,.36]
      ],
      posts:Trail.lake3Posts,bays:[-2.13,.57]
    }:{
      seed:31977,lake:Trail.lake2,pads:56,padK:.6,padSpread:.27,
      schools:[
        [0,140,14,11,['#e88122','#f0c14b','#b74a19','#8e2f16'],.28,.48],
        [-18,133,10,7,['#e88122','#f0c14b','#b74a19'],.24,.4],
        [16,146,10,7,['#c9d5d2','#8ea3a3','#5e7777'],.22,.36],
        [-12,150,8,6,['#e88122','#f0c14b','#d97c2d'],.26,.42],
        [27,136,8,5,['#c9d5d2','#8ea3a3','#e88122'],.22,.36],
        [-28,143,8,5,['#e88122','#d97c2d','#5e7777'],.22,.36]
      ],
      posts:Trail.perches(2).filter(([x,y,z])=>y>.65&&Trail.lake2D(x,z)<.97),bays:[-2.3,.51]
    }):null;
    return {basic,shrubShadows,tick(camera,time,reduce){
      const reach=id===7?touch?93:168:touch?44:61;
      for(const m of cells)m.visible=m.boundingSphere.center.distanceTo(camera.position)<reach+m.boundingSphere.radius;
      if(fields)fields(camera,time||0,reduce);
      if(lakeLife)lakeLife.update(reduce?0:time||0,camera);
    },dispose(){assets.forEach(t=>t.dispose())},lakeLife};
  }
  return {build,ground};
})();
