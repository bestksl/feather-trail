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

  function build(scene,images,night,obstacles,occluders,{basalt:fracture,bark:oakMap,season}){
    let seed=92861;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const {floor,bank:edge}=Shushan,low=[],bank=[],rock=[],maps=[];
    const batch=()=>({p:[],n:[],c:[],uv:[],ix:[]});
    const boards=batch(),sign=batch(),iron=batch(),truss=batch(),bark=batch(),cut=batch();
    const basalt=batch(),litter=batch(),lights=batch();
    function tex(image){
      const t=new T.Texture(image);
      t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.MirroredRepeatWrapping;
      t.needsUpdate=true;t.anisotropy=3;maps.push(t);return t;
    }
    const grain=cedar(random),woodMap=tex(grain),labels=tex(enamel(grain,random));
    function append(b,g,tint){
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
      if(!b.ix.length){mat.dispose();return}
      const g=new T.BufferGeometry();
      for(const [key,data] of [['position',b.p],['normal',b.n],['color',b.c],['uv',b.uv]])
        if(data.length)g.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3));
      g.setIndex(b.ix);
      const mesh=new T.Mesh(g,mat);
      mesh.castShadow=mesh.receiveShadow=shadow;
      scene.add(mesh);
      if(block)occluders.push(mesh);
    }
    function bar(b,a,c,r,tint,top=r,segments=7){
      const v=new V(...a),w=new V(...c);
      const g=new T.CylinderGeometry(top,r,v.distanceTo(w),segments);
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

    // A sign beside the first bend, turned towards the approaching walker.
    const sx=3,sz=10,sy=floor(sx,sz),yaw=-.35;
    const local=(x,y,z)=>[sx+x*cos(yaw)+z*sin(yaw),sy+y,sz+z*cos(yaw)-x*sin(yaw)];
    box(boards,local(0,1.12,0),.174,2.52,.174,0xc1afa0,yaw,.008);
    box(iron,local(0,.107,0),.196,.225,.196,0x373b38,yaw,.006);
    box(iron,local(0,2.38,0),.21,.049,.21,0x3b3931,yaw,.005);
    for(let i=0;i<4;i++){
      const y=2.155-i*.334,w=i===0?1.42:1.21,h=w*.25;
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
    const rail=13.06;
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
    for(let i=0;i<=54;i++)obstacles.push({x:rail,z:-5+i/3,r:.079});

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
    for(const [x,z,r] of [[-4.9,-3.4,.53],[-9.76,-5.82,.62],[-7.1,17,.43],[-16,4,.47],[-20,9,.4]])
      stone(litter,x,z,r,low);
    for(const z of [-16.8,-10,17,22,29])stone(litter,edge(z)-.75,z,.56,bank);
    for(const [x,z,r] of [[-19.9,-9.4,.76],[-17.8,-13.8,.81],[-23.1,-15.6,1.17],
      [-17.1,-18.5,1.11],[-20.3,-22.4,1.19],[-24,-24.6,1.05],[-19.9,-28.2,.91]])
      stone(basalt,x,z,r,rock,r*.26);
    for(let i=0;i<295;i++){
      const z=-8.8-random()*21.7,m=sin((z+13.2)*.36);
      const dx=(random()-.5)*(7.6+1.53*m),x=-20+dx+1.45*m;
      const r=(i<80?.48+.59*random():.075+.32*random())*(.59+.45*min(1,-(z+8)*.17));
      if(rock.some(([a,,b])=>(x-a)**2+(z-b)**2<(r+.61)**2))continue;
      stone(basalt,x,z,r,null,r*.19);
    }

    // Along the higher ring the trail opens onto a timber lookout. Flush
    // central planks use the same level grade as the walkable summit.
    const deck=Shushan.peak;
    for(let i=0;i<25;i++){
      const x=-45.79+.15*i;
      box(boards,[x,deck+.003,0],.144,.073,8.5,i%3?0xb7a18d:0xd1bdab);
    }
    for(let i=0;i<=6;i++){
      const x=-42.25,z=(i-3)*1.4;
      box(boards,[x,deck+.48,z],.124,1.06,.124,0x967359,0,.009);
      box(iron,[x,deck+1.031,z],.148,.062,.148,0x514336);
      if(i%2===0)box(lights,[x-.07,deck+.77,z],.012,.095,.086,night?0xffb466:0xc3b582);
      if(i<6)for(const h of [.37,.9])box(boards,[x,deck+h,z+.7],.08,.09,1.34,0xdac0a1);
    }
    for(let k=-12;k<=12;k++)obstacles.push({x:-42.25,z:k*.35,r:.084});
    // Small enamel trail marker on the actual observation rail, visible on
    // approach as well as from the portrait camera. Leave the eastern sky clear.
    {
      const g=canvas(768,196),z=-1.68;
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
      marker.rotation.y=-PI/2;marker.position.set(-42.395,deck+1.2,z);scene.add(marker);
      box(boards,[-42.33,deck+1.2,z],.118,.47,1.72,0x856947,0,.016);
      for(const a of [-.52,.52])box(iron,[-42.25,deck+.99,z+a],.066,.44,.066,0x403d36);
    }
    // Shelter on the mountain pass, with a pitched green roof, open timber
    // framing and a warm hanging lamp. Keep the carriageway unobstructed.
    const ax=-11,az=-56,ay=floor(ax,az)+.56;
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
    // A low split-rail fence follows the meadows at the southern bend.
    for(let i=0;i<17;i++){
      const x=-35+i*1.41,z=53.95+.27*sin(i*.62),y=floor(x,z);
      if(i===9||i===10||i===11)continue;
      bar(boards,[x,y-.08,z],[x,y+.89,z],.072,0xccaa88,.061);
      obstacles.push({x,z,r:.08});
      if(i===8||i===16)continue;
      const q=x+1.41,v=53.95+.27*sin((i+1)*.62);
      for(const h of [.36,.73])bar(boards,[x,y+h,z],[q,floor(q,v)+h,v],.047,0xae946f);
    }
    // The relay mast is distant, so use four tapered lattice legs and a few
    // carefully placed platforms rather than a full set of antenna hardware.
    const red=0xbc3528,white=0xe4e0cb,tx=-62,tz=-9;
    const footing=floor(tx,tz)-3.75;
    function corner(i,y){
      const half=.162+.078*(19.5-y);
      return [tx+(i===0||i===3?1:-1)*half,y+footing,tz+(i<2?1:-1)*half];
    }
    for(let i=0;i<4;i++){
      const [x,y,z]=corner(i,3.75);
      const foot=floor(x,z);
      bar(truss,[x,foot-.18,z],[x,y+.24,z],.18,0x55585b,.14,8);
      obstacles.push({x,z,r:.23});
    }
    for(let j=-5;j<10;j++){
      const y=9+1.05*j,tint=(j+8)%4<2?white:red;
      for(let i=0;i<4;i++){
        const a=corner(i,y),b=corner(i,y+1.05),c=corner((i+1)%4,y+1.05);
        bar(truss,a,b,.054,tint,.05,5);
        bar(truss,b,c,.032,tint,.032,4);
        bar(truss,a,c,.023,tint,.023,4);
        bar(truss,b,corner((i+1)%4,y),.023,tint,.023,4);
      }
      if([4,7,9].includes(j))bar(truss,[tx,footing+y,tz],[tx,footing+y+.12,tz],j===4?1.17:.76,white,j===4?1.17:.76,12);
    }
    for(let i=0;i<7;i++)bar(truss,[tx,footing+19.5+i*.5,tz],[tx,footing+20+i*.5,tz],.138-i*.012,i%2?white:red,.13-i*.012);
    if(night)append(lights,new T.SphereGeometry(.124,6,4).translate(tx,footing+23,tz),0xff3923);

    // Basalt ribs and a rest bench sit just off the higher woodland trail.
    for(let i=0;i<34;i++){
      const x=-51-random()*27,z=Shushan.ridgePath(x)+(i%2?1:-1)*(1.95+random()*2.3);
      if(abs(x+64)<2||abs(x+71)<2)continue;
      stone(basalt,x,z,.26+.69*random(),null,-.06);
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
    const matte=opts=>new T.MeshLambertMaterial({vertexColors:true,...opts});
    finish(sign,matte({map:labels,emissiveMap:labels,emissive:night?0x9cacc2:0x616161}),false);
    finish(boards,new T.MeshPhongMaterial({vertexColors:true,map:woodMap,shininess:13,specular:0x392f22}));
    finish(iron,new T.MeshPhongMaterial({vertexColors:true,shininess:30,specular:0x695e49}));
    const mast=matte();
    mast.onBeforeCompile=s=>{
      // A little high-altitude haze, clear of the denser mist under the trees.
      s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',
        '#ifdef USE_FOG\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.43);\n#endif');
    };
    finish(truss,mast,false,false);
    finish(lights,new T.MeshBasicMaterial({vertexColors:true,fog:false}),false,false);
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
    return {low,bank,rock,dispose:()=>maps.forEach(t=>t.dispose())};
  }
  return {build};
})();
