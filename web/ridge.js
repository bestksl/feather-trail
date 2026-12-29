// Landmarks on the Shushan walk. Bird foot positions are taken from the actual
// meshes so a change of slope or shore line also moves the corresponding perch.
const Ridge=(()=>{
  const T=THREE,V=T.Vector3,up=new V(0,1,0);
  const {sin,cos,PI,min,max,abs}=Math;
  function canvas(w,h){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c.getContext('2d');
  }

  // A cedar board with a worn edge. The individual fibres wrap around knots.
  function cedar(random){
    const g=canvas(1024,256);
    g.fillStyle='#a77951';g.fillRect(0,0,1024,256);
    const knots=[[294,127],[877,51],[671,210]];
    for(let i=0;i<640;i++){
      const y=random()*256,width=.4+2.4*random()**3;
      g.lineWidth=width;
      g.strokeStyle=random()<.55?'rgba(39,22,20,.18)':'rgba(249,220,167,.14)';
      g.beginPath();
      for(let x=0;x<=1030;x+=8){
        let offset=1.2*sin(.038*x+sin(.006*x)+y*.11)+random();
        for(const [kx,ky] of knots){
          const t=(x-kx)/56;
          offset+=Math.sign(y-ky)*11*Math.exp(-t*t-abs(y-ky)/19);
        }
        g.lineTo(x,y+offset);
      }
      g.stroke();
    }
    for(const [x,y] of knots)for(let i=0;i<9;i++){
      g.fillStyle='#2f191219';g.beginPath();g.ellipse(x+i*.53,y,32-i*3,7-i*.53,0,0,PI*2);g.fill();
    }
    for(let i=0;i<4800;i++){
      g.fillStyle=random()<.5?'#f6daaa2d':'#1b141743';
      g.fillRect(random()*1024,random()*256,1+random()**5*28,.42+random());
    }
    return g.canvas;
  }

  // Broken ridges, silver edges and lichen flecks hold detail in the finder.
  // These are tiled in the lengthwise direction on the fallen trunks.
  function oak(random){
    const g=canvas(512,1024);
    g.fillStyle='#463222';g.fillRect(0,0,512,1024);
    function scar(x,y,w,h){
      const k=random()*6.28,dx=random()*w*.65-w*.325;
      const a=[];
      for(let i=0;i<=8;i++){
        const d=i/8,s=(.93+.14*random())*(.53+.47*sin(PI*d));
        const u=x+dx*d+w*.23*sin(i*.74+k)+w*.055*random();
        a.push([u,y+h*d,u+s*w]);
      }
      function line(offset,fill){
        g.beginPath();
        for(const [u,v] of a)g.lineTo(u+offset,v);
        for(let i=8;i>=0;i--)g.lineTo(a[i][2]+offset,a[i][1]+.8);
        g.closePath();g.fillStyle=fill;g.fill();
      }
      line(w*.17,'#170f0bd1');line(-.7,'#b99d79b4');
      line(0,['#513f2a','#644e37','#584831','#372c20','#726146'][Math.floor(random()*5)]);
    }
    for(let i=0;i<1550;i++)scar(random()*527-15,random()*1130-106,3+random()*13,22+random()*118);
    for(let i=0;i<17000;i++){
      g.fillStyle=random()<.45?'#1a100e95':'#d1b58f50';
      g.fillRect(random()*512,random()*1024,.5+random(),1+random()**3*33);
    }
    for(let i=0;i<78;i++){
      const x=random()*512,y=random()*1024,w=random()*16,h=random()*22;
      for(let j=0;j<140;j++){
        const a=random()*6.28,r=random()**.63;
        g.fillStyle=['#889141ab','#d3d39c62','#20231965','#5763229c'][j%4];
        g.fillRect(x+w*r*cos(a),y+h*r*sin(a),1+random()*3,1+random()*4);
      }
    }
    return g.canvas;
  }

  // Painted front and back. The direction of the bay reverses on the back.
  function enamel(grain,random){
    const g=canvas(1024,1024);
    for(let j=0;j<4;j++){
      const y=j*256;
      g.drawImage(grain,0,y);
      g.fillStyle=['#123831d8','#2b2923a8','#332820ab','#203831ac'][j];
      g.fillRect(0,y,1024,256);
      const wash=g.createLinearGradient(0,y,0,y+256);
      wash.addColorStop(0,'#e9d49c68');wash.addColorStop(.11,'#7d683b18');
      wash.addColorStop(.74,'#2c190b04');wash.addColorStop(1,'#09070996');
      g.fillStyle=wash;g.fillRect(0,y,1024,256);
      g.lineWidth=3;g.strokeStyle='#ffe8ba94';g.strokeRect(13,y+14,998,228);
      g.fillStyle='#ffefd1';g.textAlign='center';g.textBaseline='middle';
      g.font='700 123px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillText(['大 蜀 山','环 山 路','火 山 瀑','蜀 峰 湾'][j],512,y+105);
      g.font='600 32px sans-serif';
      g.fillText(['D A S H U S H A N','M O U N T A I N   T R A I L','L A V A   F L O W','S H U F E N G   B A Y'][j],512,y+201);
      if(j===0){
        // Fine-line mountain device on each end of the header.
        for(const x of [138,886]){
          g.lineWidth=8;g.lineJoin='round';g.strokeStyle='#d3c48e';
          g.beginPath();
          for(const [a,b] of [[-71,35],[-10,-52],[13,-14],[31,-36],[72,35],[-71,35]])g.lineTo(x+a,y+130+b);
          g.stroke();g.fillStyle='#e7cc79';g.beginPath();g.arc(x-46,y+88,14,0,PI*2);g.fill();
        }
      }else{
        for(const x of [138,886]){
          g.save();g.translate(x,y+128);g.rotate([-1,-.5,1,0][j]*PI);
          g.fillStyle='#fbd687';g.beginPath();
          for(const p of [[-54,-10],[19,-10],[-13,-41],[0,-56],[58,0],[0,56],[-13,41],[19,10],[-54,10]])g.lineTo(...p);
          g.closePath();g.fill();g.restore();
        }
      }
    }
    for(let i=0;i<7300;i++){
      g.fillStyle=random()>.71?'#ecd19b48':'#1918194c';
      g.fillRect(1024*random(),1024*random(),1+11*random()**4,1.4);
    }
    return g.canvas;
  }

  function* assemble(scene,images,night,obstacles,occluders,{basalt:fracture,bark:oakMap,season,patch,summitOnly=false}){
    let seed=92861;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const {floor,bank:edge}=Shushan,low=[],bank=[],rock=[],maps=[],restPoints=[];
    const batch=()=>({p:[],n:[],c:[],uv:[],ix:[]});
    const boards=new Map(),sign=batch(),iron=new Map(),truss=batch(),bark=batch(),cut=batch();
    const basalt=batch(),litter=batch(),lights=batch();
    function tex(image){
      const t=new T.Texture(image);
      t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.MirroredRepeatWrapping;
      t.needsUpdate=true;t.anisotropy=3;maps.push(t);return t;
    }
    const grain=cedar(random),woodMap=tex(grain),labels=tex(enamel(grain,random));
    yield 77;
    // Keep whole planks and fittings together, with actual geometry bounds
    // even for rails spanning cells. Reuse materials across the entire trail.
    function trailCell(cells,x,z){
      const key=Math.floor(x/32)+','+Math.floor(z/32);
      if(!cells.has(key))cells.set(key,batch());
      return cells.get(key);
    }
    function append(b,g,tint){
      if(b instanceof Map){
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        b=trailCell(b,(min.x+max.x)/2,(min.z+max.z)/2);
      }
      const {position:p,normal:n,uv,color}=g.attributes,base=b.p.length/3;
      const rgb=new T.Color(tint);
      for(let i=0;i<p.count;i++){
        b.p.push(p.getX(i),p.getY(i),p.getZ(i));b.n.push(n.getX(i),n.getY(i),n.getZ(i));
        if(color)b.c.push(color.getX(i),color.getY(i),color.getZ(i));
        else b.c.push(rgb.r,rgb.g,rgb.b);
        if(uv)b.uv.push(uv.getX(i),uv.getY(i));
      }
      if(g.index)for(let i=0;i<g.index.count;i++)b.ix.push(base+g.index.getX(i));
      else for(let i=0;i<p.count;i++)b.ix.push(base+i);
      g.dispose();
    }
    function finish(b,mat,block=true,shadow=true){
      if(b instanceof Map){
        let sample;
        for(const cell of b.values()){
          const mesh=finish(cell,mat,block,shadow);
          sample??=mesh;
        }
        return sample;
      }
      if(!b.ix.length){mat.dispose();return}
      const g=new T.BufferGeometry();
      for(const [key,data] of [['position',b.p],['normal',b.n],['color',b.c],['uv',b.uv]])
        if(data.length)g.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3));
      g.setIndex(b.ix);
      // The finished geometry owns typed copies of all five arrays.
      b.p=b.n=b.c=b.uv=b.ix=null;
      const mesh=new T.Mesh(g,mat);
      mesh.castShadow=mesh.receiveShadow=shadow;
      if(patch){g.computeBoundingBox();patch(mesh,g.boundingBox)}
      scene.add(mesh);
      if(block)occluders.push(mesh);
      return mesh;
    }
    function bar(b,a,c,r,tint,top=r,segments=7,openEnded=false){
      const v=new V(...a),w=new V(...c);
      const g=new T.CylinderGeometry(top,r,v.distanceTo(w),segments,1,openEnded);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,w.clone().sub(v).normalize()));
      v.lerp(w,.5);append(b,g.translate(v.x,v.y,v.z),tint);
    }
    // Box bevels pick up the directional light on plank edges and exposed ends.
    function box(b,at,w,h,d,tint,angle=0,bevel=0){
      const n=bevel?3:1;
      const g=new T.BoxGeometry(w,h,d,n,n,n),{position:p,normal:norm,uv}=g.attributes;
      const half=new V(w/2,h/2,d/2),v=new V(),e=new V(),jitter=random();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);e.fromBufferAttribute(norm,i);
        if(bevel){
          for(const k of ['x','y','z']){
            e[k]=abs(v[k])>.8*half[k]?Math.sign(v[k]):0;
            v[k]=Math.sign(v[k])*(half[k]-bevel);
          }
          v.addScaledVector(e.normalize(),bevel);
          p.setXYZ(i,v.x,v.y,v.z);norm.setXYZ(i,e.x,e.y,e.z);
        }
        const along=h>w&&h>d?v.y/h:d>w?v.z/d:v.x/w;
        const across=h>w&&h>d?v.x/w+v.z/d:d>w?v.x/w+v.y/h:v.y/h+v.z/d;
        if(b===boards)uv.setXY(i,.5+.99*along,jitter+.29*across);
      }
      append(b,g.rotateY(angle).translate(...at),tint);
    }

    if(!summitOnly){
    // A sign beside the first bend, turned towards the approaching walker.
    const sx=3.42,sz=9.86,sy=floor(sx,sz),yaw=-.35;
    restPoints.push({kind:'sign',point:[sx,sy+2.405,sz]});
    const local=(x,y,z)=>[sx+x*cos(yaw)+z*sin(yaw),sy+y,sz+z*cos(yaw)-x*sin(yaw)];
    box(boards,local(0,1.12,0),.174,2.52,.174,0xc1afa0,yaw,.008);
    box(iron,local(0,.107,0),.196,.225,.196,0x373b38,yaw,.006);
    box(iron,local(0,2.38,0),.21,.049,.21,0x3b3931,yaw,.005);
    for(let i=0;i<4;i++){
      const y=2.14-i*.29,w=i===0?1.21:1.04,h=w*.25;
      for(const side of [1,-1]){
        const a=yaw+(side===1?0:PI);
        box(boards,local(0,y,side*.112),w+.024,h+.019,.05,0xb59b7a,a,.006);
        // On the reverse face rotate the arrow panels only, keeping the
        // inscription readable from both ends of the path.
        const split=side<0&&i>0?[0,.226,.774,1]:[0,1];
        for(let j=0;j<split.length-1;j++){
          const u0=split[j],u1=split[j+1],mid=(u0+u1)/2;
          const face=new T.PlaneGeometry(w*(u1-u0),h),uv=face.attributes.uv;
          const flip=split.length>2&&j!==1;
          for(let k=0;k<uv.count;k++){
            let u=uv.getX(k),v=uv.getY(k);
            if(flip){u=1-u;v=1-v}
            uv.setXY(k,u0+(u1-u0)*u,1-(i+.992-v*.984)/4);
          }
          face.translate(w*(mid-.5),0,0).rotateY(a).translate(...local(0,y,side*.138));
          append(sign,face,0xffffff);
        }
        for(const x of [-1,1]){
          const pin=(w/2-.046)*x;
          bar(iron,local(pin,y,side*.138),local(pin,y,side*.147),.017,0xb29565,.013,8);
        }
      }
    }
    for(let i=-2;i<=2;i++)obstacles.push({x:local(i*.24,0,0)[0],z:local(i*.24,0,0)[2],r:.12});

    // The deck runs parallel to the shoreline. Only the outside rail blocks
    // movement; the forest side remains open for approaching the water.
    const {x:rail,north,south}=Shushan.bayRail;
    for(let i=0;i<120;i++){
      const z=-4.925+.15*i;
      box(boards,[12,.007,z],2.37,.076,.144,[0xe1d0be,0xbcb3a7,0xe8dcd0,0xd5c2a4][i%4]);
      for(const x of [10.96,13.04])bar(iron,[x,.045,z],[x,.047,z],.009,0x674f39,.009,5);
    }
    for(let i=0;i<=9;i++){
      const z=-5+2*i;
      box(boards,[rail,.494,z],.148,1.10,.148,0xb5a093,0,.008);
      box(iron,[rail,.13,z],.163,.177,.163,0x42413b);
      box(iron,[rail,.998,z],.175,.049,.175,0x695642,0,.004);
      box(boards,[rail,1.054,z],.188,.065,.188,0xe7d2ac,0,.006);
      if(i%2===0){
        box(lights,[rail-.078,.635,z],.012,.075,.084,night?0xffce7b:0xccaf82);
        box(iron,[rail-.09,.686,z],.048,.026,.113,0x4f473c);
      }
      bank.push([rail,1.086,z]);
      if(i===9)break;
      box(boards,[rail,.872,z+1],.088,.102,1.88,0xe5c6a5,0,.006);
      box(boards,[rail,.332,z+1],.061,.069,1.88,0xbda998);
      for(const h of [.872,.332])bar(iron,[rail-.08,h,z],[rail-.071,h,z],.018,0xa48b68);
    }
    // Extend the two end bays, then turn the rails into the shore. Leave
    // the ten original post tops in the same order for the resting birds.
    for(let i=0;i<=(south-north)*3;i++)obstacles.push({x:rail,z:north+i/3,r:.079,bayRail:true});
    for(const z of [north,south]){
      const end=edge(z)-.54,back=z===north?-5:13;
      for(const x of [rail,end]){
        bar(boards,[x,-.08,z],[x,1.06,z],.093,0xb5a093,.093,8);
        bar(iron,[x,1.06,z],[x,1.09,z],.1,0x695642,.1,8);
      }
      for(const h of [.332,.872]){
        bar(boards,[rail,h,back],[rail,h,z],.053,0xe5c6a5);
        bar(boards,[rail,h,z],[end,h,z],.053,0xe5c6a5);
      }
      const count=Math.ceil((end-rail)*3);
      for(let i=0;i<=count;i++)obstacles.push({x:rail+(end-rail)*i/count,z,r:.079});
    }

    yield 77;
    // An old fallen oak. Keep the end rings aligned with the irregular rim.
    function snag(a,c,r,end){
      const start=new V(...a),tip=new V(...c),axis=tip.clone().sub(start).normalize();
      const q=new T.Quaternion().setFromUnitVectors(up,axis);
      const g=new T.CylinderGeometry(end,r,start.distanceTo(tip),14,4,true);
      const {uv,position:p}=g.attributes;
      for(let i=0;i<p.count;i++){
        const u=uv.getX(i),v=uv.getY(i),angle=2*PI*u;
        const s=1+.047*sin(angle*5+v*2)+.023*cos(angle*7-v);
        p.setXYZ(i,p.getX(i)*s,p.getY(i),p.getZ(i)*s);
        uv.setXY(i,u,v);
      }
      g.computeVertexNormals();g.applyQuaternion(q);
      append(bark,g.translate(...start.lerp(tip,.5).toArray()),0xe7e0ce);
      for(const side of [1,-1]){
        const center=(side>0?tip:new V(...a)),r0=(side>0?end:r);
        const disk=new T.CircleGeometry(r0,14),rim=disk.attributes.position;
        const offset=side>0?0:4*15;
        for(let i=1;i<rim.count;i++){
          // The cylinder and circle use different local axis conventions.
          const k=offset+(side>0?i-1:15-i);
          rim.setXYZ(i,p.getX(k)-center.x,p.getY(k)-center.y,p.getZ(k)-center.z);
        }
        disk.computeVertexNormals();
        append(cut,disk.translate(...center.toArray()),0xdcbc96);
      }
    }
    function log(x,z,yaw,length,r,tip=.21){
      const y=floor(x,z)+r*.87;
      const at=(s,h=0,v=0)=>[x+s*cos(yaw)-v*sin(yaw),y+h-s*.061,z+s*sin(yaw)+v*cos(yaw)];
      const end=length*tip,start=end-length;
      snag(at(start),at(end),r*1.21,r);
      snag(at(-length*.53,r*.61),at(-length*.60,r*2.03,-.27),r*.41,r*.26);
      snag(at(-length*.26,r*.33,.10),at(-length*.18,r*1.24,.51),r*.32,r*.21);
      for(let i=0;i<10;i++){
        const s=start+random()*length;
        const cap=new T.SphereGeometry(.029+.043*random(),11,5);
        cap.scale(1,.36,1.2);cap.rotateX(random()*.57);
        append(iron,cap.translate(...at(s,(random()-.27)*r,r*.94)),[0xa7733c,0xcba967,0x704225][i%3]);
      }
      for(let s=start;s<=end;s+=.25){
        const [x,,z]=at(s);obstacles.push({x,z,r});
      }
      // Intersect just this trunk to find the wrinkled upper surface, rather
      // than floating the feet on the nominal cylinder radius.
      {
        const ray=new T.Ray(new V(x,y+2*r,z),new V(0,-1,0));
        let height=y;
        const vertex=i=>new V().fromArray(bark.p,3*bark.ix[i]),hit=new V();
        for(let i=0;i<bark.ix.length;i+=3)
          if(ray.intersectTriangle(vertex(i),vertex(i+1),vertex(i+2),false,hit))height=max(height,hit.y);
        low.push([x,height,z]);
      }
    }
    log(-2.82,8,.51,2.57,.234,.088);
    log(-7.68,2.27,-.23,2.19,.18);
    log(-13.4,13.5,.8,2.76,.21);

    // Weathered basalt blocks spill down the slope in a winding, broken band.
    // Deform vertices in local space; broad upper facets catch moss and light.
    function stone(b,x,z,r,anchor,base=0){
      const y=floor(x,z)+base;
      const g=new T.DodecahedronGeometry(1,r>.39?1:0);
      g.rotateY(random()*PI*2);
      const {position:p}=g.attributes;
      const tint=new T.Color([0x6b6a5f,0x746e61,0x595957,0x52534e,0x656665][Math.floor(random()*5)]);
      const moss=new T.Color(0x738137),colors=[];
      const width=r*(.85+.39*random()),depth=r*(.79+.41*random());
      const height=r*(.51+.56*random()),crown=.55+.13*random();
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),h=p.getY(i),d=p.getZ(i);
        const rough=1+.10*cos(a*7+h*4)+.064*sin(d*5-h*3);
        const X=x+a*rough*width,Z=z+d*rough*depth,Y=y+height*min(crown,h*rough);
        p.setXYZ(i,X,Y,Z);
        const wet=.5+.27*cos(X*6+Z*7)+.22*sin(Y*4-X*12);
        const rgb=tint.clone().lerp(moss,max(0,wet-.16)*max(0,h)).multiplyScalar(.77+.41*h);
        colors.push(rgb.r,rgb.g,rgb.b);
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
      append(b,g,0xffffff);
      if(r>.29)obstacles.push({x,z,r:r*.91});
      if(anchor)anchor.push([x,y+crown*height,z]);
    }
    // Put the two low perches on the shoulders of the 火山瀑 footpath.
    for(const [x,z,r] of [[-5.7,-1.72,.53],[-9.5,-7.15,.62],[-7.1,17,.43],[-16,4,.47],[-20,9,.4]])
      stone(litter,x,z,r,low);
    for(const z of [-16.8,-10,17,22,29])stone(litter,edge(z)-.75,z,.56,bank);
    for(const [x,z,r] of [[-19.9,-9.4,.76],[-17.8,-16.1,.81],[-23.1,-15.6,1.17],
      [-17.1,-18.5,1.11],[-20.3,-22.4,1.19],[-24,-24.6,1.05],[-19.9,-28.2,.91]])
      stone(basalt,x,z,r,rock,r*.26);
    for(let i=0;i<295;i++){
      const z=-8.8-random()*21.7,m=sin((z+13.2)*.36);
      const dx=(random()-.5)*(7.6+1.53*m),x=-20+dx+1.45*m;
      const r=(i<80?.48+.59*random():.075+.32*random())*(.59+.45*min(1,-(z+8)*.17));
      // The final bend of the mapped spur reaches into the basalt field.
      // Its maximum grade in XZ is 1.5, so allow for the diagonal crossing.
      if(x>-20-r-.5&&abs(z-Shushan.spur(max(-20,x)))<1.81*(r+.48))continue;
      if(rock.some(([a,,b])=>(x-a)**2+(z-b)**2<(r+.61)**2))continue;
      stone(basalt,x,z,r,null,r*.19);
    }

    }
    yield 77;
    // ── 山顶观景台 ── A broad oval plaza replaces the old sliver deck.
    // Planks, rails, lamps and tree pits all sit on the same level as floor().
    const deck=Shushan.peak,cx=-45.5,rz=10.5,rx=7.4;
    // In 5.0 the stone overlook extends the timber deck to the east.
    // Leave one continuous walking surface across the old rail line.
    const plaza=summitOnly?Shushan.stations[5]:null;
    const overlaps=(x,z,margin=0)=>plaza&&Math.hypot(x-plaza.x,z-plaza.z)<5.9+margin;
    const pits=Shushan.summitPits.filter(([x,z])=>!overlaps(x,z,1.6));
    const inPit=(x,z)=>pits.some(([px,pz])=>(x-px)**2+(z-pz)**2<1.1);
    for(let z=-10.18;z<=10.18;z+=.19){
      const half=rx*Math.sqrt(max(0,1-(z/rz)**2))-.16;
      if(half<.22)continue;
      for(let x=cx-half;x<cx+half;){
        const len=min(1.45,cx+half-x);
        if(len<.06)break;
        if(!inPit(x+len/2,z))
          box(boards,[x+len/2,deck+.004,z],len-.009,.065,.178,
            (Math.round(z/.19)%3)?0xb7a18d:0xd1bdab,0,.005);
        x+=len+.003;
      }
    }
    for(const [x,z] of pits){
      for(const k of [-1,1]){
        box(boards,[x,deck+.075,z+k*1.09],2.23,.15,.09,0x846649,0,.01);
        box(boards,[x+k*1.09,deck+.075,z],.09,.15,2.23,0x846649,0,.01);
      }
    }
    const gate=a=>(a>1.02&&a<2.29)||(a>3.18&&a<4.69);
    let last=null;
    for(let i=0;i<96;i++){
      const a=i/96*2*PI;
      if(gate(a)){last=null;continue}
      const x=cx+rx*cos(a),z=rz*sin(a);
      if(overlaps(x,z,.35)){last=null;continue}
      box(boards,[x,deck+.56,z],.115,1.12,.115,0xa08a72,0,.008);
      box(iron,[x,deck+1.145,z],.145,.038,.145,0x4d463c);
      obstacles.push({x,z,r:.07});
      if(last){
        const dx=x-last.x,dz=z-last.z,len=Math.hypot(dx,dz),ang=Math.atan2(-dz,dx);
        for(const h of [.5,.93])
          box(boards,[(x+last.x)/2,deck+h,(z+last.z)/2],len-.045,.052,.072,0xc6ae8d,ang,.004);
      }
      if(i%10===0){
        bar(iron,[x,deck+.56,z],[x,deck+2.15,z],.045,0x433f36,.04,7);
        append(lights,new T.SphereGeometry(.14,8,6).translate(x,deck+2.28,z),night?0xffb057:0xd7c59c);
        box(iron,[x,deck+2.43,z],.2,.035,.2,0x3d3b33);
      }
      last={x,z};
    }
    for(const z of [-3.4,1.9]){
      const x=-50.95;
      box(boards,[x,deck+.44,z],.55,.075,1.8,0xb99e7c,0,.006);
      box(boards,[x-.31,deck+.77,z],.07,.42,1.8,0xb39770,0,.005);
      for(const k of [-1,1])box(iron,[x,deck+.21,z+k*.68],.075,.42,.08,0x474035);
    }
    // Small enamel trail marker on the eastern rail, clear of the skyline.
    {
      const g=canvas(768,196),z=plaza?plaza.z-1.9:-1.68,signX=plaza?plaza.x+5.34:-42.33;
      g.drawImage(grain,0,0,768,196);
      g.fillStyle='#123e34e0';g.fillRect(0,0,768,196);
      g.lineWidth=4;g.strokeStyle='#e3c78d';g.strokeRect(10,10,748,176);
      g.fillStyle='#ffedbe';g.textBaseline='middle';g.textAlign='center';
      g.font='700 96px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillText('蜀 山 之 巅',426,83);
      g.font='bold 25px sans-serif';g.fillText('D A S H U S H A N    /    S U M M I T',426,150);
      g.fillStyle='#ffcb5c';g.beginPath();g.arc(84,67,17,0,2*PI);g.fill();
      g.lineWidth=7;g.lineJoin='round';g.beginPath();
      for(const [a,b] of [[45,134],[85,91],[101,107],[132,63],[183,134],[45,134]])g.lineTo(a,b);
      g.stroke();
      const m=tex(g.canvas);
      const marker=new T.Mesh(new T.PlaneGeometry(1.67,.425),new T.MeshLambertMaterial({map:m,emissiveMap:m,emissive:night?0xa1b4a6:0x92928a}));
      marker.rotation.y=-PI/2;marker.position.set(signX-.065,deck+1.2,z);scene.add(marker);
      box(boards,[signX,deck+1.2,z],.118,.47,1.72,0x856947,0,.016);
      for(const a of [-.52,.52])box(iron,[signX+.08,deck+(plaza?.52:.99),z+a],.066,plaza?1.05:.44,.066,0x403d36);
    }
    if(!summitOnly){
    // Shelter on the mountain pass, with a pitched green roof, open timber
    // framing and a warm hanging lamp. Keep the carriageway unobstructed.
    const ax=-11,az=-56,ay=floor(ax,az)+.2;
    for(let i of [-1,1]){
      for(let j of [-1,1]){
        const x=ax+i*1.72,z=az+j*1.28;
        bar(boards,[x,floor(x,z)-.12,z],[x,ay+2.62,z],.115,0xba8161);
        obstacles.push({x,z,r:.15});
      }
      box(boards,[ax,ay+2.57,az+i*1.28],4.2,.18,.19,0x9d684a);
      box(boards,[ax+1.72*i,ay+2.46,az],.17,.21,3.7,0xa37d5e);
      box(boards,[ax+1.72*i,ay+.16,az],.42,.13,2.6,0xb98b6f);
      append(iron,new T.BoxGeometry(4.7,.14,2.18).rotateX(.39*i).translate(ax,ay+3.09,az+i),0x254f48);
      for(let j=-10;j<=10;j++)
        bar(iron,[ax+j*.22,ay+3.59,az],[ax+j*.22,ay+2.76,az+i*2],.039,0x42625d,.05,6);
    }
    for(let j=-8;j<=8;j++)box(boards,[ax,ay-.13,az+.174*j],3.83,.099,.167,0xc4b5a7);
    bar(iron,[ax,ay+3.3,az],[ax,ay+2.52,az],.022,0x24211c);
    bar(lights,[ax,ay+2.23,az],[ax,ay+2.53,az],.128,night?0xffb94d:0xd5b38c,.14,8);
    // Stay south of the mid-slope loop, with a gate on the jetty trail.
    for(let i=0;i<17;i++){
      const x=-35+i*1.41,z=56.5+.27*sin(i*.62),y=floor(x,z);
      if(i<9||i>=11&&i<=13)continue;
      bar(boards,[x,y-.08,z],[x,y+.89,z],.072,0xccaa88,.061);
      obstacles.push({x,z,r:.08});
      if(i===10||i===16)continue;
      const q=x+1.41,v=56.5+.27*sin((i+1)*.62);
      for(const h of [.36,.73])bar(boards,[x,y+h,z],[q,floor(q,v)+h,v],.047,0xae946f);
    }
    }
    yield 77;
    // ── 大蜀山电视发射塔 ── It stands in its own clearing west of the summit
    // plaza. The outer ring is a walkable spiral stair (see Shushan.floor),
    // the inner ring is the top gallery, and the mast carries the antennas.
    {
      const T0=Shushan.tower,tx=T0.x,tz=T0.z,base=T0.base,top=T0.top;
      // The large park has a west transmitter building. The compact map
      // keeps its original lower mast, feeder positions and bird perches.
      const station=T0.station,stationSeed=seed;
      const red=0xb6412b,white=0xede7d8,steel=0x454c50,zinc=0x858b85,ochre=0xe7ae4e;
      const at=(a,r,y)=>[tx+r*cos(a),y,tz+r*sin(a)];
      const drum=(y,h,r,color,segments=32)=>{
        append(truss,new T.CylinderGeometry(r,r,h,segments).translate(tx,y,tz),color);
      };
      // Both buildings, the dishes and the truss share the same draw call.
      // Keep the service hall outside the spiral and its core inside it.
      if(station){
        const {x,z,halfX:w,halfZ:d}=station;
        const slab=(h,t,p,c)=>box(truss,[x,base+h,z],2*(w+p),t,2*(d+p),c);
        const tile=0xecebe4,glass=0x30495a;
        slab(5.1,11.2,-.16,tile);
        slab(.33,.84,.05,0x82847e);
        for(let i=0;i<3;i++){
          const h=2.35+3.36*i;
          slab(h,1.96,0,glass);
          slab(h+.59,.61,.012,0x546f7d);
          slab(h-.98,.13,.13,zinc);
          slab(h+1.11,.28,.26,tile);
          for(const side of [-1,1]){
            for(let j=-8;j<=8;j++)box(truss,[x+side*w,base+h,z+j*(d-.1)/8],.14,2,j%4===0?.26:.066,j%4===0?tile:zinc);
            for(let j=-4;j<=4;j++)box(truss,[x+j*(w-.1)/4,base+h,z+side*d],j%4===0?.24:.065,2,.14,j%4===0?tile:zinc);
          }
          drum(base+h-.35,3.4,4.36,tile,12);
          drum(base+h,1.81,4.43,glass,12);
          drum(base+h+1,.21,4.57,tile,12);
        }
        slab(10.43,.34,.4,steel);
        slab(10.95,.94,.5,tile);
        slab(11.43,.06,.23,0x8d9694);
        // Pale panel joints along the brow and a raised perimeter coping.
        for(const side of [-1,1]){
          const edge=x+side*(w+.505);
          for(let i=-24;i<=24;i++)box(truss,[edge,base+10.95,z+i*.5],.022,.93,.018,0xbec3c4);
          box(truss,[edge,base+10.95,z],.022,.018,2*d+1,0xbec3c4);
          box(truss,[edge-side*.09,base+11.53,z],.26,.24,2*d+1,tile);
          box(truss,[x,base+11.53,z+side*(d+.39)],2*w+.75,.24,.24,tile);
        }
        // Roof access hut, ventilation plant, and a recessed service entrance.
        box(truss,[x+2,base+12.48,z-5],4,2.1,6,tile);
        box(truss,[x+2,base+13.62,z-5],4.36,.21,6.34,zinc);
        for(const j of [-1,0,1]){
          box(truss,[x+1,base+12,z+6+j*1.7],2,1.13,1.36,0xc9ceca);
          box(truss,[x-.03,base+12,z+6+j*1.7],.1,.76,1.12,steel);
        }
        box(truss,[x-w-.05,base+1.65,z],.22,3.3,3.68,steel);
        box(truss,[x-w-.18,base+1.46,z],.1,2.92,.08,tile);
        box(truss,[x-w-.74,base+3.38,z],2.1,.21,4.62,tile);
        drum(base+10.62,.67,4.66,white,12);
      }
      if(!station)for(const [h,d,r,c] of [[.36,.88,4.54,0x797875],[1.72,1.9,4.35,white],
        [1.84,1.04,4.4,0x334753],[2.15,.35,4.406,0x51636a],[1.3,.07,4.47,zinc],
        [2.42,.15,4.45,steel],[2.67,.24,4.61,white],[2.91,.25,4.47,steel],[3.09,.14,4.63,white]])
        drum(base+h,d,r,c);
      if(!station)for(let i=0;i<32;i++){
        const a=i*PI/16;
        box(truss,at(a,4.4,base+1.83),.11,1.14,.085,white,-a);
      }
      // Ends inside joints, post caps and foundations need no triangles.
      const strut=(batch,a,b,r,color,tip,sides)=>bar(batch,a,b,r,color,tip,sides,true);
      // Keep the visitor deck open from 18 to 21 m. Cantilever the
      // lower microwave rack above head height before tapering the shaft.
      const levels=station?[[10.9,2.6],[14.5,2],[18,1.46],[21,1.46],[23.5,3.48],
        [28,3.25],[32,3.04],[36,2.82],[40,2.6],[44,2.47],[48,2.34],[52,2.22],
        [56,2.09],[60,1.96],[64,1.83],[68,1.7],[72,1.57],[76,1.44],
        [79,1.34],[80,.85],[83,.81],[86,.76],[88,.72]]:[[3.13,2.72],[7,2.42],[11,2.05],[14.5,1.75],[18,1.46],
        [21,1.38],[24,1.31],[27,1.23],[30,1.16],[33,1.09],[36,1.02],[39,.95],
        [42,.87],[44.5,.61],[47,.56],[49.5,.51],[52,.46],[54,.39]];
      const corner=(i,[y,w])=>at(PI*.25+i*PI*.5,w*1.4142,base+y);
      for(let k=1;k<levels.length;k++){
        const lo=levels[k-1],hi=levels[k],r=station?.085+lo[1]*.042:.049+lo[1]*.046;
        for(let i=0;i<4;i++){
          const a=corner(i,lo),b=corner(i,hi),c=corner(i+1,hi),d=corner(i+1,lo);
          strut(truss,a,b,r,steel,r*.93,6);
          strut(truss,b,c,.064,zinc,.064,4);
          strut(truss,a,c,r*.47,station||k%3?0x6c6a61:0x844734,r*.47,4);
          strut(truss,b,d,r*.42,steel,r*.42,4);
          if(station&&lo[0]>=23.5){
            const mid=(u,v)=>u.map((q,j)=>(q+v[j])*.5);
            strut(truss,mid(a,b),mid(d,c),.057,zinc,.057,4);
          }
          if(k<5)box(truss,a,.42,.23,.42,zinc);
        }
      }
      // Square steel service stages, vertical feeders and repeated dipole
      // arrays as seen from the foot of the Dashushan transmitter. Only
      // the separate 18 m visitor deck and stairs are walkable.
      const priorSeed=station?stationSeed:seed;
      const girder=(a,b,w=.034,tint=steel)=>strut(truss,a,b,w,tint,w,4);
      const cap=levels[levels.length-1][0];
      for(const off of [-.27,0,.27])strut(truss,[tx+off,base+levels[0][0],tz],[tx+off,base+cap,tz],station?.146:.075,0x4d4840,.057,5);
      const stages=station?[[40,4.92],[79,3.02],[88,1.81]]:[[11,3.18],[30,2.14],[42,1.74],[54,1.13]];
      for(const [h,r] of stages){
        const y=base+h;
        box(truss,[tx,y,tz],2*r,station?.46:.21,2*r,steel);
        if(station)box(truss,[tx,y+.21,tz],2*r+.11,.1,2*r+.11,zinc);
        const support=levels[levels.findIndex(([height])=>height===h)-1];
        for(let i=0;i<4;i++){
          const side=(t,dh)=>[tx+[r,t,-r,-t][i],y+dh,tz+[t,-r,-t,r][i]];
          if(station){
            girder(corner(-i,support),side(r,0),.112,zinc);
            girder(side(-r,-.42),side(r,-.42),.094,steel);
            for(let j=-2;j<=2;j++)girder([tx,y-.22,tz],side(j*r*.45,-.42),.082,zinc);
          }
          for(let j=0;j<4;j++){
            const t=r*(j*.5-1);
            girder(side(t,.1),side(t,.78),.034,zinc);
          }
          girder(side(-r,.78),side(r,.78),.038,white);
          girder(side(-r,.43),side(r,.43),.023,zinc);
        }
        // A bird stands on the short return at the first east rail post.
        if(h===30)girder(at(PI/8,r,y+.78),[tx+r,y+.78,tz+r*sin(PI/8)],.038,white);
      }
      const arrays=station?[[42,10,2.54,.86],[54,10,2.24,.86],[66,11,1.86,.83],[81,5,.88,.46]]:
        [[6.1,4,2.38,1.04],[31.5,6,1.24,.71],[45,4,.65,.48]];
      for(let i=0;i<4;i++){
        const a=PI*.5*i;
        for(const [h,n,offset,reach] of arrays){
          const far=offset+reach;
          girder(at(a,offset,base+h-.47),at(a,offset,base+h+n-.32),.037,zinc);
          for(const level of [Math.ceil(h/3)*3,h+n-.5]){
            // Tie each array to a horizontal member at its lower or upper end.
            const mount=levels.reduce((p,q)=>abs(q[0]-level)<abs(p[0]-level)?q:p);
            girder(at(a,mount[1],base+mount[0]),at(a,offset,base+min(h+n-.32,max(h-.47,mount[0]))),.038,zinc);
          }
          for(let j=0;j<n;j++){
            const y=base+h+j;
            girder(at(a,offset-.33,y),at(a,far,y),.033);
            girder(at(a,far,y-.35),at(a,far,y+.35),.035,white);
          }
        }
      }
      // Slender auxiliary aerial by the summit buildings, well clear of
      // the through trail. The tall transmitter remains the dominant spire.
      {
        const x=-52.35,z=-12.2,y=floor(x,z);
        const leg=(i,h)=>[x+(.68-.041*h)*cos(i*2*PI/3),y+h,z+(.68-.041*h)*sin(i*2*PI/3)];
        box(truss,[x,y+.22,z],1.72,.78,1.72,0xb6b4ab);
        obstacles.push({x,z,r:1.05});
        for(let i=0;i<3;i++){
          girder(leg(i,.6),leg(i,9),.066,steel);
          for(let j=1;j<=7;j++){
            const h=.6+j*1.2;
            girder(leg(i,h),leg(i+1,h),.033,zinc);
            girder(leg(i,h-1.2),leg(i+1,h),.032,steel);
          }
          const tip=leg(i,9);
          girder(tip,leg(i,i?10.2:11.6),.047,white);
          if(i)box(truss,leg(i,9.56),.14,.98,.23,white);
        }
      }
      // Metal boxes do not use wood grain. Keep later landmarks on the
      // same deterministic seed regardless of antenna count.
      seed=priorSeed;
      // Large weather covers on short cylindrical microwave housings.
      // Offset in azimuth and height so the far-side units stay readable.
      if(station)for(const [a,h,r,w,tint] of [
        [2.58,26,5.93,2.42,0xfff6e2],[4.01,29.2,5.5,1.92,white],[3.12,25.6,4.54,1.26,0xbcc4c1],
        [2.23,34.7,4.78,.91,0xe6c77c],[.3,27,4.92,1.97,white],[1.38,31.5,4.76,1.35,white],
        [5.27,24.9,5.16,1.62,white],[5.89,34.1,4.42,.94,0xd9ccab]]){
        const y=base+h;
        for(const dy of [-1,1])girder(at(a,2.92,y+dy*1.35),at(a,r-.41,y),.14);
        const shell=(offset,depth,radius,col)=>{
          const g=new T.CylinderGeometry(radius,radius,depth,24);
          append(truss,g.rotateZ(-1.47).rotateY(-a).translate(...at(a,r+offset,y+.101*offset)),col);
        };
        shell(-.36,.81,w,0x969b97);
        shell(.025,.16,w*1.035,0xc9c8be);
        shell(.115,.05,w*.968,tint);
      }
      else for(const [a,h,r,w] of [[.2,4.4,3.86,.94],[1.16,4.1,3.71,.76],[3.1,4.6,3.9,1.04],
        [4.2,4.1,3.82,.73],[.62,12.1,3,.61],[2.9,14,2.63,.69],[5.4,26.3,2,.64],[1.5,31,1.9,.52]]){
        const y=base+h;
        bar(truss,at(a,r-1.8,y-.47),at(a,r,y),.076,steel);
        // A single dished profile replaces three overlapping closed
        // cylinders. Keep the outer lip proud of the concave bowl.
        const bowl=new T.LatheGeometry([[0,-.15],[.7,-.09],[1,.14],[1,.19],[.49,.058],[0,.015]]
          .map(([q,t])=>new T.Vector2(w*q,t)),14);
        bowl.rotateZ(-1.45).rotateY(-a).translate(...at(a,r,y));
        append(truss,bowl,white);
        const feed=at(a,r+.53,y+.06);
        for(let i=0;i<3;i++){
          const u=i*2*PI/3,p=at(a,r+.19,y+.02+w*.84*sin(u));
          p[0]-=w*.84*cos(u)*sin(a);p[2]+=w*.84*cos(u)*cos(a);
          strut(truss,p,feed,.018,steel,.018,4);
        }
        bar(truss,at(a,r+.46,y+.05),feed,.076,steel,.065,6);
      }
      if(station){
        const length=T0.perch-base-cap;
        for(let j=0;j<8;j++){
          const y=base+cap+j*length/8;
          bar(truss,[tx,y,tz],[tx,y+length/8,tz],.48-.043*j,j===5||j===7?white:red,.437-.043*j,8);
        }
        for(let j=0;j<3;j++)drum(T0.perch-.48-j*.77,.22,.36,red,8);
      }else for(let i=0;i<7;i++){
        const y=base+54+i*1.7;
        bar(truss,[tx,y,tz],[tx,y+1.7,tz],.33-.036*i,i%2?white:red,.294-.036*i,8);
        if(i<4)for(let j=0;j<4;j++){
          const a=j*PI/2;
          strut(truss,[tx,y+.77,tz],at(a,.53,y+.77),.037,steel,.037,4);
          box(truss,at(a,.53,y+.77),.12,1.27,.24,white,-a);
        }
      }
      box(iron,[tx,T0.perch-.055,tz],1.04,.11,.35,zinc);
      append(lights,new T.SphereGeometry(.155,8,6).translate(tx,T0.perch-.22,tz),night?0xff3823:red);
      // A braced gallery with the steel ring outside the walking
      // boundary, so the camera can look down between the rails.
      const {start,turn,entry,landing,run,rest,flights,steps,stairY}=T0;
      const inner=T0.stairIn-.12,outer=T0.stairOut+.12,rim=T0.deckOut+.12;
      const end=start+turn,gate=start-entry,head=end-landing,stop=end+landing;
      drum(top-.28,.44,rim+.055,steel,48);
      drum(top-.052,.09,rim+.055,white,48);
      for(let i=0;i<16;i++){
        const a=i*PI/8;
        strut(truss,at(a,2,top-3.5),at(a,rim-.25,top-.45),.105,zinc,.087,6);
      }
      // Keep the entire stair and gallery in the existing metal batch. A
      // trapezoid spans each tread: no rectangular gaps along the outer edge.
      const gallery=trailCell(iron,tx,tz);
      function quad(a,b,c,d,color){
        const n=new V(...b).sub(new V(...a)).cross(new V(...d).sub(new V(...a))).normalize();
        const rgb=new T.Color(color),i=gallery.p.length/3;
        for(const v of [a,b,c,d]){
          gallery.p.push(...v);gallery.n.push(n.x,n.y,n.z);gallery.c.push(rgb.r,rgb.g,rgb.b);gallery.uv.push(0,0);
        }
        gallery.ix.push(i,i+1,i+2,i,i+2,i+3);
      }
      function slab(a,b,y,low,high,ri,ro,color){
        const A=at(a,ri,y),B=at(b,ri,y),C=at(b,ro,y),D=at(a,ro,y);
        const E=at(a,ri,low),F=at(b,ri,high),G=at(b,ro,high),H=at(a,ro,low);
        quad(A,B,C,D,color);quad(E,H,G,F,0x434849);
        quad(A,D,H,E,0x686c69);quad(C,B,F,G,steel);
        quad(B,A,E,F,steel);quad(D,C,G,H,steel);
      }
      function platform(a,b,ri,ro,y,n){
        for(let j=0;j<n;j++){
          const u=a+(b-a)*j/n,v=a+(b-a)*(j+1)/n;
          slab(u,v,y,y-.24,y-.24,ri,ro,j%2?0x918e83:0x99988c);
        }
      }
      platform(gate,start+landing,inner-.06,outer+.06,base+.032,8);
      platform(head,stop,rim-.02,outer+.06,top+.014,8);
      for(const [r0,r1,c,y] of [[0,rim+.045,0x454a4b,.01],[T0.deckIn-.15,T0.deckIn-.055,ochre,.014]]){
        const g=new T.RingGeometry(r0,r1,64,1);
        append(iron,g.rotateX(-PI/2).translate(tx,top+y,tz),c);
      }
      // Seams between the two rows of deck panels follow the curved edge.
      for(let j=0;j<48;j++){
        const a=j*PI/24,b=a+PI/24-.004;
        for(const [ri,ro] of [[T0.deckIn-.05,3.55],[3.568,rim-.09]]){
          const y=top+.017;
          quad(at(a,ri,y),at(b,ri,y),at(b,ro,y),at(a,ro,y),j%3?0x969384:0x8d8a7c);
        }
      }
      // Posts are placed at flight ends and on both sides of each landing.
      // Never close off the actual entrance with the first or last rail.
      function post(a,r,y){
        strut(iron,at(a,r,y-.17),at(a,r,y+1.03),.036,steel,.033,5);
        strut(iron,at(a,r,y-.09),at(a,r,y+.12),.085,0x3b4141,.065,4);
        bar(iron,at(a,r,y+.997),at(a,r,y+1.064),.043,ochre,.043,4);
      }
      function rail(a,r,y,b,s,z){
        for(const [h,w,c] of [[.47,.018,zinc],[1.03,.032,ochre]])
          strut(iron,at(a,r,y+h),at(b,s,z+h),w,c,w,4);
      }
      function guard(a,b,r,n,y){
        for(let j=0;j<n;j++){
          const u=a+(b-a)*j/n,v=a+(b-a)*(j+1)/n;
          post(u,r,y);rail(u,r,y,v,r,y);
        }
      }
      guard(stop,head+2*PI,rim,27,top);guard(0,2*PI,T0.deckIn-.10,16,top);
      post(head,rim,top);rail(head,rim,top,head,inner,top);
      guard(head,stop,outer,3,top);post(stop,outer,top);rail(stop,outer,top,stop,rim,top);
      guard(gate,start+landing,inner,2,base);post(gate,outer,base);rail(gate,outer,base,gate,inner,base);
      // The flight ends bear on radial beams, columns and triangular braces
      // founded on the summit pad. Each beam also carries the outer stringer.
      function support(a,y){
        const leg=inner+.15;
        box(truss,at(a,leg,base+.10),.54,.32,.54,0x89857c,-a);
        strut(truss,at(a,leg,base+.2),at(a,leg,y-.24),.144,steel,.125,6);
        box(truss,at(a,T0.mid,y-.29),outer-inner+.08,.20,.19,steel,-a);
        strut(truss,at(a,leg,y-1.87),at(a,outer-.17,y-.31),.082,zinc,.082,5);
        strut(truss,at(a,leg,y-1.24),at(a,leg+.9,y-.35),.056,steel,.056,5);
      }
      const da=run/steps;
      for(let k=0;k<flights;k++){
        const t=landing+k*(run+rest),a=start+t,b=a+run,y=stairY(t+run);
        for(let j=0;j<steps;j++){
          const u=a+j*da,v=u+da,lo=stairY(t+j*da),hi=stairY(t+(j+1)*da);
          const h=(lo+hi)/2;
          slab(u,v,h,lo-.24,hi-.24,inner-.06,outer+.06,j%2?0xb3afa2:0xaba99e);
          // Raised grip on the leading edge; mark the beginning and end in amber.
          const grip=j===0||j===steps-1?ochre:0x454d50;
          quad(at(u,inner+.033,h+.005),at(u+.005,inner+.033,h+.005),
            at(u+.005,outer-.033,h+.005),at(u,outer-.033,h+.005),grip);
          // Wrap the grip over the nose so risers above eye level remain
          // distinct from below, even with mobile shadows switched off.
          quad(at(u,inner+.033,h+.005),at(u,outer-.033,h+.005),
            at(u-.001,outer-.033,h-.029),at(u-.001,inner+.033,h-.029),grip);
        }
        for(const r of [inner,outer]){
          for(let j=0;j<steps;j+=4){
            const q=min(j+4,steps),u=a+j*da,v=a+q*da;
            const lo=stairY(t+j*da),hi=stairY(t+q*da);
            post(u,r,lo);rail(u,r,lo,v,r,hi);
            strut(iron,at(u,r,lo-.12),at(v,r,hi-.12),.055,zinc,.055,4);
          }
          if(k<flights-1){
            post(b,r,y);rail(b,r,y,b+rest,r,y);
          }
        }
        support(a+run/2,stairY(t+run/2));
        if(k<flights-1){
          platform(b,b+rest,inner-.06,outer+.06,y,4);
          support(b+rest/2,y);
        }
      }
      post(head,inner,top);
      support(end,top);
      // Brass inset arrows on the flat landings point up the flight and
      // inward to the gallery. The entry can be read from the summit path.
      function arrow(a,y,rotation){
        const [x,,z]=at(a,T0.mid,y+.017);
        const point=(u,v)=>[x+u*cos(rotation)-v*sin(rotation),y+.017,z+u*sin(rotation)+v*cos(rotation)];
        for(const side of [-1,1]){
          const p=[point(.35,0),point(0,side*.38),point(-.16,side*.38),point(.19,0)];
          quad(...(side>0?p.reverse():p),ochre);
        }
      }
      arrow(start,base+.032,start+PI/2);arrow(end,top+.014,end+PI);
    }
    yield 77;
    // ── 蜀峰亭 ── A timber rest pavilion on the flat shoulder of the ridge:
    // four posts, two green roof tiers, a finial, a lamp and benches.
    {
      const pv=Shushan.pavilion,px=pv.x,pz=pv.z,y=floor(px,pz);
      box(boards,[px,y+.045,pz],5.2,.11,5.2,0x8e7b62,0,.01);
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const x=px+sx*2.05,z=pz+sz*2.05;
        bar(boards,[x,y+.08,z],[x,y+2.62,z],.13,0x9c7952,.115,9);
        box(iron,[x,y+.2,z],.21,.24,.21,0x4a4338);
        obstacles.push({x,z,r:.18});
      }
      for(const s of [-1,1]){
        box(boards,[px,y+2.6,pz+s*2.05],4.6,.17,.21,0x816444,0,.01);
        box(boards,[px+s*2.05,y+2.6,pz],.21,.17,4.6,0x816444,0,.01);
      }
      // Cross beams and brackets under the eaves.
      for(const s of [-1,1])for(const t of [-1,1]){
        bar(boards,[px+s*1.35,y+2.77,pz+t*1.35],[px+s*2.45,y+2.95,pz+t*2.45],.07,0xa88c66,.06,5);
      }
      const roof1=new T.ConeGeometry(4.35,1.45,4,1);
      roof1.rotateY(PI/4);roof1.translate(px,y+3.42,pz);append(iron,roof1,0x31564a);
      const roof2=new T.ConeGeometry(2.45,1.1,4,1);
      roof2.rotateY(PI/4);roof2.translate(px,y+4.52,pz);append(iron,roof2,0x3b6354);
      bar(iron,[px,y+5.0,pz],[px,y+5.86,pz],.09,0x3e3a30,.07,7);
      append(lights,new T.SphereGeometry(.13,7,5).translate(px,y+5.96,pz),night?0xffc267:0xb9a486);
      // Hanging lantern under the first roof.
      bar(iron,[px,y+3.0,pz],[px,y+2.5,pz],.034,0x3b352b,.03,5);
      append(lights,new T.SphereGeometry(.15,8,5).translate(px,y+2.35,pz),night?0xffb051:0xdcc59b);
      // A low rail around the three outer edges, open towards the ridge path.
      for(const s of [-1,1])for(let t=-2.55;t<=2.551;t+=.68){
        if(abs(t)<.52)continue;
        const x=px+s*2.55,z=pz+t;
        box(boards,[x,y+.52,z],.09,.98,.09,0x8a6e4f,0,.006);
        box(iron,[x,y+1.03,z],.11,.03,.11,0x463e32);
        obstacles.push({x,z,r:.075});
        const z2=z+.68;
        if(z2<=2.56&&abs(t+.68)>=.52){
          for(const h of [.42,.86])bar(iron,[x,y+h,z],[x,y+h,z2],.022,0x5e5441,.022,5);
        }
      }
      // Benches facing the view from the summit.
      for(const s of [-1,1]){
        const x=px+s*1.5,z=pz-1.6;
        box(boards,[x,y+.44,z],1.5,.075,.48,0xb59a75,0,.006);
        box(boards,[x,y+.78,z+.3],1.5,.4,.07,0xb39872,0,.006);
        for(const k of [-1,1])box(iron,[x+k*.52,y+.21,z],.07,.42,.4,0x443e33);
      }
    }
    if(!summitOnly){
    // Basalt ribs and a rest bench sit just off the higher woodland trail.
    for(let i=0;i<34;i++){
      const x=-51-random()*27,z=Shushan.ridgePath(x)+(i%2?1:-1)*(1.95+random()*2.3);
      if(abs(x+64)<2||abs(x+71)<2)continue;
      const r=.26+.69*random();
      // The southern stair and its approach overlap the old basalt band.
      // Keep the rocks and their collision footprints on the trail shoulder.
      if(Math.hypot(x-Shushan.tower.x,z-Shushan.tower.z)<Shushan.tower.stairOut+r+.5||
        Shushan.trail(x,z)<r+.85||Shushan.summitDeck(x,z,r))continue;
      stone(basalt,x,z,r,null,-.06);
    }
    {
      const x=-74,z=Shushan.ridgePath(x)-2.1,y=floor(x,z);
      for(const side of [-.8,.8]){
        const u=x+side;
        bar(iron,[u,floor(u,z)-.14,z],[u,y+.44,z],.065,0x3d4239);
        obstacles.push({x:u,z,r:.22});
      }
      for(let i=-1;i<=1;i++)box(boards,[x,y+.47,z+i*.16],2.1,.085,.146,0xb98c62);
    }
    yield 77;
    // ── 半山与外环新站的小景 ──
    // The extra stops spread the walk across the enlarged massif: a tea
    // pavilion, two rest shelters, a stone gate, a forest-side lookout and
    // simple benches/signposts beside the new mid-slope and outer trails.
    {
      const seat=(x,z,yaw=0)=>{
        const y=floor(x,z);
        box(boards,[x,y+.44,z],1.72,.075,.46,0xb59a75,yaw,.006);
        box(boards,[x+sin(yaw)*.28,y+.78,z+cos(yaw)*.28],1.72,.42,.07,0xb39872,yaw,.006);
        for(const k of [-1,1])box(iron,[x+cos(yaw)*k*.58,y+.21,z-sin(yaw)*k*.58],.07,.42,.4,0x443e33,yaw);
      };
      const signpost=(x,z,yaw=0)=>{
        const y=floor(x,z);
        box(boards,[x,y+1.18,z],.135,2.24,.135,0xb69c6d,yaw,.008);
        box(boards,[x,y+1.95,z],1.05,.42,.085,0xcdb58e,yaw,.012);
        box(boards,[x,y+1.98,z],.9,.06,.11,0x5a4a36,yaw);
        obstacles.push({x,z,r:.12});
      };
      const restStop=(x,z,w=3.4,d=3.0,roof=0x365547,crossing=false)=>{
        const y=floor(x,z);
        for(const sx of [-1,1])for(const sz of [-1,1]){
          const u=x+sx*(w/2-.28),v=z+sz*(d/2-.28);
          bar(boards,[u,floor(u,v)-.05,v],[u,y+2.34,v],.105,0x94764f,.09,8);
          box(iron,[u,floor(u,v)+.06,v],.21,.22,.21,0x4a4338);
          obstacles.push({x:u,z:v,r:.17});
        }
        for(const s of [-1,1]){
          box(boards,[x,y+2.37,z+s*(d/2-.28)],w-.14,.16,.18,0x826644,0,.01);
          box(boards,[x+s*(w/2-.28),y+2.37,z],.18,.16,d-.14,0x826644,0,.01);
        }
        for(const sx of [-1,1])for(const sz of [-1,1])
          bar(boards,[x+sx*(w/2-.75),y+2.45,z+sz*(d/2-.65)],[x+sx*(w/2-.06),y+2.76,z+sz*(d/2-.06)],.05,0xa88c66,.045,5);
        const cone=new T.ConeGeometry(Math.max(w,d)*.7,1.28,4,1);cone.rotateY(PI/4);cone.translate(x,y+2.93,z);append(iron,cone,roof);
        bar(iron,[x,y+3.58,z],[x,y+4.02,z],.055,0x3e3a30,.038,6);
        // The tea pavilion and the west shelter straddle intersecting
        // trails. Their eastern and western entrances must be clear too.
        if(crossing)return;
        for(const sx of [-1,1])for(const h of [.46,.93]){
          bar(iron,[x+sx*(w/2-.3),y+h,z-d/2+.34],[x+sx*(w/2-.3),y+h,z+d/2-.34],.023,0x554c3d,.023,5);
        }
        obstacles.push({x:x+w/2-.3,z,r:.07},{x:x-w/2+.3,z,r:.07});
      };
      const stoneGate=(x,z)=>{
        const y=floor(x,z),h=2.72;
        for(const s of [-1,1]){
          const u=x,v=z+s*1.86;
          box(iron,[u,y+.22,v],.62,.44,.62,0x817d6c);
          box(iron,[u,y+.45,v],.46,h-.42,.46,0x9b9683);
          box(iron,[u,y+h+.03,v],.62,.2,.62,0x7a7565);
          obstacles.push({x:u,z:v,r:.34});
        }
        box(iron,[x,y+h+.18,z],.42,.3,4.28,0xa49d86);
        box(iron,[x,y+h+.4,z],.62,.16,4.9,0x7f7a69);
        box(boards,[x,y+h+.4,z],.46,.06,2.4,0xb59b6c);
      };
      // 半山云径: a signpost and bench at the junction of the new mid loop.
      // The junctions and distance boards share a single sign atlas.
      const waymarks=[
        [-15,-53.4,1.07,'北山口  ·  沿宽路登顶'],
        [-16,53,2.3,'南坡花谷  ·  南湖栈桥'],
        [-108.8,-25,-1.86,'半山云径  ·  电视塔 ↑'],
        [-53.6,-7.88,1.32,'观景梯  ↖  登塔俯瞰']
      ];
      // Measure both legs independently. The reverse leg also starts at the
      // ring road, so the countdown always refers to the walk to the summit.
      const loop=Shushan.route,top=loop.findIndex(([x,z])=>x===-48&&z===0);
      const legs=[loop.slice(0,top+1),[loop[0],...loop.slice(top).reverse()]];
      for(const [leg,path] of legs.entries()){
        const arc=[0];
        for(let i=1;i<path.length;i++){
          const [x,z]=path[i],[u,v]=path[i-1];
          arc.push(arc[i-1]+Math.hypot(x-u,z-v));
        }
        const total=arc.at(-1),name=leg?'南线':'北线';
        let next=23,last=null,lastRest=-40;
        for(let i=2;i<path.length-2;i++){
          const [x,z]=path[i],[u,v]=path[i-2],[a,b]=path[i+2],remaining=total-arc[i];
          if(remaining<19)break;
          if(arc[i]<20)continue;
          const yaw=Math.atan2(a-u,v-b),dx=cos(yaw),dz=sin(yaw),y=floor(x,z);
          // Place short handrails only on exposed downhill verges and leave
          // every signed junction open. No need to fence in the forest.
          const side=floor(x-4*dx,z-4*dz)<floor(x+4*dx,z+4*dz)?-1:1;
          const px=x+side*dx*2.09,pz=z+side*dz*2.09;
          const free=(x,z)=>Shushan.trail(x,z)>1.05&&!obstacles.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+.49)**2);
          if(arc[i]>=next&&remaining>23){
            const sx=x-side*dx*2.76,sz=z-side*dz*2.76;
            if(free(sx,sz)){
              waymarks.push([sx,sz,-yaw+side*.24,name+'登山步道  ↑ '+Math.round(remaining/5)*5+' m']);
              next=arc[i]+93;
            }
          }
          const drop=y-floor(x+side*dx*4,z+side*dz*4);
          if(drop<.82||!free(px,pz)){last=null;continue}
          if(last&&last.side===side&&arc[i]-last.d<1.93)continue;
          const py=floor(px,pz);
          if(last&&last.side===side){
            for(const h of [.48,.94]){
              const r=h>.5?.059:.036;
              bar(boards,[last.x,last.y+h,last.z],[px,py+h,pz],r,0xb89974,r,6);
            }
            const n=Math.ceil(Math.hypot(px-last.x,pz-last.z)/.45);
            for(let j=1;j<n;j++)obstacles.push({x:last.x+(px-last.x)*j/n,z:last.z+(pz-last.z)*j/n,r:.06});
          }
          box(boards,[px,py+.39,pz],.145,1.34,.145,0x987b58,-yaw);
          box(iron,[px,py+1.08,pz],.155,.06,.155,0x4a4439,-yaw);
          box(iron,[px,py+.83,pz],.148,.053,.148,0xe3af59,-yaw);
          obstacles.push({x:px,z:pz,r:.09});
          if(arc[i]-lastRest>65){
            restPoints.push({kind:'rail',point:[px,py+1.11,pz]});
            lastRest=arc[i];
          }
          last={x:px,y:py,z:pz,d:arc[i],side};
        }
      }
      const faces=batch(),paint=canvas(512,128*waymarks.length);
      paint.textAlign='center';paint.textBaseline='middle';paint.font='bold 42px sans-serif';
      waymarks.forEach(([x,z,a,label],i)=>{
        const y=floor(x,z),u=i*128;
        paint.fillStyle='#13362d';paint.fillRect(0,u,512,128);
        paint.strokeStyle='#b39155';paint.lineWidth=4;paint.strokeRect(8,u+8,496,112);
        paint.fillStyle='#fff2ca';paint.fillText(label,256,u+65,472);
        box(boards,[x,y+.59,z],.115,1.36,.115,0x946640,a,.008);
        box(boards,[x,y+1.42,z],1.29,.36,.105,0x885b38,a,.012);
        restPoints.push({kind:'sign',point:[x,y+1.6,z]});
        const g=new T.PlaneGeometry(1.24,.31),uv=g.attributes.uv;
        for(let j=0;j<uv.count;j++)uv.setY(j,1-(i+1-uv.getY(j))/waymarks.length);
        append(faces,g.translate(0,0,.056).rotateY(a).translate(x,y+1.42,z),0xffffff);
        obstacles.push({x,z,r:.14});
      });
      const wayMap=tex(paint.canvas);
      finish(faces,new T.MeshLambertMaterial({map:wayMap,emissiveMap:wayMap,emissive:0x656565}));
      seat(-107.6,-26.2,1.9);
      // Slatted bins stand back from the trail at rest areas. Reuse the
      // wood and iron batches and the lid's actual top plane.
      for(const [x,z] of [[-104,-25.7],[-171.9,183.7],[-296,1.2],[-201.8,91.6]]){
        if(Shushan.trail(x,z)<1.24||obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+.77))continue;
        const y=floor(x,z);
        box(iron,[x,y+.394,z],.53,.91,.49,0x33453a);
        for(let j=-2;j<=2;j++)box(boards,[x+j*.106,y+.41,z],.085,.76,.52,0x8f7356);
        for(const u of [-.25,.25])box(iron,[x+u,y+.93,z],.054,.22,.48,0x324336);
        box(iron,[x,y+1.066,z],.64,.072,.58,0x394c41,0,.012);
        restPoints.push({kind:'bin',point:[x,y+1.102,z]});
        obstacles.push({x,z,r:.385});
      }
      // 西岭茶亭: an open tea pavilion on the long ridge path.
      restStop(-230,2.38,3.7,3.4,0x34584a,true);seat(-232.9,5.1);
      // 北麓杉谷: a small forest shelter where the north outer trail turns.
      restStop(-150,-177.85,3.4,3.0);seat(-150,-177.05,0);
      // 西谷驿站: rest shelter in the low valley between ridge and lake.
      restStop(-200,95,3.4,3.0,0x3a5a4d,true);seat(-198.6,97.2);
      // 杉岭古道: a weathered stone gate across the old ridge trail.
      stoneGate(-300,-2.76);seat(-297.4,-5.15,Math.PI);signpost(-302.5,-4.4,.2);
      // 南麓花坡: bench and sign at the flower slope above the south lake.
      seat(-167.9,181.4,Math.PI*.8);signpost(-172.4,177.6,-.15);
      // Waymarks stay beside the walking line through the west entrance.
      signpost(-522.4,3.4,.34);signpost(-480,3.3,-.2);
      // Both 西岭远眺 and 林海尽头 are through lookouts. Open both ends
      // and put the bench to the north, away from the trail and spawn.
      for(const [x,z] of Shushan.westDecks){
        const y=floor(x,z);
        box(boards,[x,y-.055,z],6.2,.11,4.6,0x8f7c62,0,.01);
        for(const s of [-1,1]){
          for(let t=-3.05;t<=3.05;t+=.68){
            const u=x+t,v=z+s*2.25;
            box(boards,[u,y+.55,v],.1,1.08,.1,0x887055,0,.005);
            box(iron,[u,y+1.11,v],.125,.03,.125,0x484035);
            obstacles.push({x:u,z:v,r:.06});
            const u2=u+.68;
            if(u2<=x+3.06)for(const h of [.45,.92])bar(iron,[u,y+h,v],[u2,y+h,v],.024,0x5c5341,.024,5);
          }
        }
        for(const s of [-1,1]){
          const u=x+s*3.05;
          for(const side of [-1,1]){
            const v=z+side*1.32;
            box(boards,[u,y+.54,v],.1,1.08,.1,0x887055,0,.005);
            for(const h of [.45,.92])bar(iron,[u,y+h,v],[u,y+h,z+side*2.25],.024,0x5c5341,.024,5);
            for(const d of [1.32,1.79])obstacles.push({x:u,z:z+side*d,r:.065});
          }
        }
        seat(x,z-1.68,Math.PI);
        for(const dx of [-.61,0,.61])obstacles.push({x:x+dx,z:z-1.68,r:.27});
      }
    }
    }
    const matte=opts=>new T.MeshLambertMaterial({vertexColors:true,...opts});
    finish(sign,matte({map:labels,emissiveMap:labels,emissive:night?0x9cacc2:0x616161}),false);
    const plank=finish(boards,new T.MeshPhongMaterial({vertexColors:true,map:woodMap,shininess:13,specular:0x392f22}));
    const rail=finish(iron,new T.MeshPhongMaterial({vertexColors:true,shininess:30,specular:0x695e49}));
    const mast=matte();
    mast.onBeforeCompile=s=>{
      // A little high-altitude haze, clear of the denser mist under the trees.
      s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',
        `#ifdef USE_FOG\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,${summitOnly?'.30*smoothstep(32.,440.,vFogDepth)':'.43*smoothstep(18.,126.,vFogDepth)'});\n#endif`);
    };
    const transmitter=finish(truss,mast,true,false);
    transmitter.name='大蜀山发射台';
    const towerLights=finish(lights,new T.MeshBasicMaterial({vertexColors:true,fog:false}),false,false);
    const rings=canvas(256,256);
    rings.fillStyle='#392418';rings.fillRect(0,0,256,256);
    for(let i=120;i>0;i-=3){
      rings.fillStyle=i>102?'#573624':['#be925e','#a47545','#aa784f'][i%7%3];
      rings.beginPath();rings.ellipse(128+4*sin(i*.14),130,i,i*.96,.6,0,2*PI);rings.fill();
    }
    rings.globalAlpha=.31;rings.drawImage(grain,0,0,256,256);rings.globalAlpha=1;
    for(let i=0;i<15;i++){
      const a=random()*6.28;let r=117;
      rings.beginPath();rings.strokeStyle='#321f1182';rings.lineWidth=.5+random()*1.6;
      for(let j=0;j<6;j++){
        rings.lineTo(128+cos(a)*r+random()*3,130+sin(a)*r+random()*2);r-=random()*14;
      }
      rings.stroke();
    }
    finish(cut,matte({map:tex(rings.canvas)}));
    const snagMat=matte({map:oakMap});
    yield 77;
    const scar=tex(oak(random));
    snagMat.onBeforeCompile=shader=>{
      shader.uniforms.scar={value:scar};
      shader.fragmentShader='uniform sampler2D scar;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        vec3 wood=texture2D(map,vMapUv*vec2(1.6,2.2)).rgb;
        vec3 cracks=texture2D(scar,vMapUv).rgb;
        diffuseColor.rgb*=wood*vec3(.69,.67,.56)*(.53+3.5*cracks.g)+cracks*.34;
      `);
    };
    finish(bark,snagMat);
    const rockMat=matte({map:fracture});
    const patina=tex(images['moss-small']);
    rockMat.onBeforeCompile=shader=>{
      shader.uniforms.patina={value:patina};
      shader.uniforms.frost={value:season===3?1:0};
      const coords='varying vec3 surface; varying vec3 axisWeight;\n';
      shader.vertexShader=coords+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nsurface=position;axisWeight=pow(abs(normal),vec3(4.));');
      shader.fragmentShader='uniform sampler2D patina;uniform float frost;\n'+coords+shader.fragmentShader.replace('#include <color_fragment>','').replace('#include <map_fragment>',`
        vec3 w=axisWeight/max(.0001,dot(axisWeight,vec3(1.)));
        vec3 bed=w.x*texture2D(map,surface.zy).rgb+w.y*texture2D(map,surface.xz).rgb+w.z*texture2D(map,surface.xy).rgb;
        vec3 fleck=texture2D(patina,(surface.xz+surface.y*.38)*.58).rgb;
        float luma=dot(bed,vec3(.38,.51,.11));
        float moss=smoothstep(-.004,.042,fleck.g-fleck.r)*(.23+.73*w.y);
        vec3 rock=bed*vec3(4.,4.26,4.66)+vec3(.022,.029,.042);
        vec3 cover=vec3(.63,1.08,.29)*(.25+luma*2.+fleck.g);
        diffuseColor.rgb*=mix(rock,cover,moss);
        #include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.71,.83)*(.65+fleck.g+luma),frost*smoothstep(.74,1.16,w.y+fleck.g*.46));
      `);
    };
    finish(basalt,rockMat);finish(litter,rockMat);
    return {low,bank,rock,restPoints,lensSamples:[plank,rail,transmitter,towerLights],dispose:()=>maps.forEach(t=>t.dispose())};
  }
  function build(...args){
    const job=assemble(...args);
    for(;;){const stage=job.next();if(stage.done)return stage.value}
  }
  return {build,assemble};
})();
