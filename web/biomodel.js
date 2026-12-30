// Small remote cameras. Authored in mm, emitted in metres with the nose along -Z.
// Only articulated parts are separate meshes. Both wings share their buffers.
const BioModel=(()=>{
  const T=THREE,{sin,cos,PI,abs,min}=Math;
  const ink=0x172731,black=0x091722,slate=0x395266,steel=0x87a1ab,white=0xe7eadd,
    cream=0xfff2cf,orange=0xf49a29,brass=0xb36828,blue=0x67e5ed,sides=[-1,1];
  function batch(){
    const p=[],tint=[],indices=[],color=new T.Color();
    function point(x,y,z,c){
      p.push(x*.001,y*.001,z*.001);
      color.setHex(c);
      tint.push(Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255));
      return p.length/3-1;
    }
    // A loft starts and ends either on a pole or inside another part.
    function loft(rows,n,at){
      let prev;
      for(const row of rows){
        const ring=[];
        const count=row[2]===0?1:n;
        for(let i=0;i<count;i++){
          const a=i*PI*2/n;
          ring.push(point(...at(row,cos(a),sin(a),i)));
        }
        if(prev)for(let i=0;i<n;i++){
          const j=(i+1)%n;
          if(prev.length>1)indices.push(prev[i],prev[j],ring[i%count]);
          if(count>1)indices.push(ring[i],prev[j%prev.length],ring[j]);
        }
        prev=ring;
      }
    }
    // [longitudinal position, height, half width, half depth, finish]
    function shell(rows,n=14,x=0,upright=false){
      loft(rows,n,([z,y,w,h,c],a,b)=>upright?[x+w*a,z,y-h*b,c]:[x+w*a,y+h*b,z,c]);
    }
    function ball(c,x,y,z,w,h,d,n=10){
      shell([-1,-.76,-.32,.32,.76,1].map(f=>{
        const k=Math.sqrt(1-f*f);return [z+d*f,y,w*k,h*k,c];
      }),n,x);
    }
    function rod(c,from,to,r,t=r,n=8){
      const a=new T.Vector3(...from),z=new T.Vector3(...to).sub(a);
      const x=new T.Vector3(0,1,0);
      if(abs(z.y)>.9*z.length())x.set(1,0,0);
      x.cross(z).normalize();
      const y=new T.Vector3().crossVectors(z,x).normalize();
      loft([[0,0,0],[0,0,r],[1,0,t],[1,0,0]],n,([f,_,w],u,v)=>{
        const q=a.clone().addScaledVector(z,f).addScaledVector(x,u*w).addScaledVector(y,v*w);
        return [q.x,q.y,q.z,c];
      });
    }
    function geometry(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('color',new T.Uint8BufferAttribute(tint,3,true));
      g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
      return g;
    }
    return {loft,shell,ball,rod,geometry};
  }
  // The objective's stepped bezel, recessed glass and glints share the shell draw.
  function optics(b,y,z,r){
    b.shell([[-.4,0,0,blue],[-.39,.24,.24,0x12788f],[-.31,.55,.55,black],
      [-.43,.69,.69,ink],[-.43,.79,.79,steel],[-.4,.82,.82,black],[-.33,.94,.94,ink],
      [-.27,.96,.96,orange],[-.16,.96,.96,orange],[-.14,1,1,slate],[.25,1,1,black],
      [.35,1.12,1.12,steel],[1,1.12,1.12,ink]].map(([d,w,h,c])=>[z+d*r,y,w*r,h*r,c]),20);
    b.ball(white,-.23*r,y+.27*r,z-.4*r,.13*r,.084*r,.06*r,6);
    b.ball(blue,.34*r,y-.2*r,z-.4*r,.067*r,.067*r,.05*r,5);
  }
  function body(){
    const b=batch();
    b.shell([[-238,4,0,0,ink],[-221,3,38,42,ink],[-190,7,53,54,slate],
      [-169,8,57,56,white],[-119,5,66,68,white],[-63,2,80,80,white],
      [2,0,78,76,0xabc0c4],[94,-6,53,51,slate],[185,5,25,18,ink],[207,9,0,0,slate]]);
    optics(b,0,-236,36);
    b.ball(slate,0,66,-32,35,21,79);
    b.ball(ink,0,76,-32,27,12,62);
    for(let k=0;k<3;k++)b.ball(k===2?blue:steel,0,87-k,-47+k*17,17-k*2,2,3,6);
    for(const s of sides){
      b.ball(ink,48*s,17,-161,16,23,53);
      b.ball(orange,61*s,21,-173,5,10,16,8);
      b.ball(black,65*s,22,-175,3,7,9,8);
      b.rod(ink,[s*48,16,-19],[s*91,32,-30],28,20);
      b.rod(steel,[s*49,1,61],[s*101,32,31],10,7);
      b.ball(brass,s*79,29,-26,19,19,24,8);
    }
    for(let k=-3;k<=3;k++){
      const z=344-abs(k)*12,y=14-abs(k)*3;
      b.loft([[122,0,0,0,slate],[178,3,22,7,ink],[z-40,y,22,4,slate],
        [z-29,y+2,21,4,white],[z-18,y+4,20,3,white],[z-12,y+5,19,3,ink],
        [z,y+6,0,0,slate]],6,([d,h,r,w,c],a,v)=>[k*(d-122)*.163+r*a,h+w*v,d,c]);
    }
    b.ball(orange,0,28,162,11,5,19,8);
    return b.geometry();
  }
  function wing(outer){
    const b=batch();
    // Positive-X wing. Elliptic cross sections roll over the leading edge.
    function blade(rows){
      b.loft(rows,8,([x,y,d,w,z,c],a,v)=>[x,y+w*v,z-d*a,c]);
    }
    if(!outer){
      blade([[0,0,0,0,0,ink],[17,0,85,16,4,slate],[37,5,101,20,7,white],
        [113,10,99,19,7,white],[221,6,88,14,2,0xcad9d3],
        [234,5,87,13,2,orange],[255,4,84,12,0,orange],[266,3,81,11,0,slate],
        [299,1,74,9,2,ink],[310,1,0,0,0,ink]]);
      for(let i=0;i<8;i++){
        const x=22+i*33,z=139-i*3;
        blade([[x,-3,0,0,34,slate],[x+17,-4,56,9,64,slate],
          [x+38,-6,53,7,z-47,i%2?0x576e7d:0x4f6575],[x+65,-6,28,5,z-22,ink],
          [x+78,-8,0,0,z,ink]]);
      }
      b.rod(ink,[0,16,-36],[79,25,-42],12,8);
      b.rod(steel,[79,25,-42],[176,20,-43],6,5);
      b.rod(slate,[34,17,-35],[34,31,-35],13);
      b.rod(orange,[34,31,-35],[34,33,-35],7);
      b.rod(ink,[272,-6,-48],[296,9,-51],12,10);
      b.rod(steel,[291,8,-50],[291,15,-50],8);
    }else{
      for(let i=0;i<7;i++){
        const length=325-i*34,tip=54+27*i,lift=22-i*5;
        blade([[0,0,0,0,i*16-58,ink],[33,-2-i,33,8,i*16-53,steel],
          [length*.50,2-i,31,7,tip*.46+i*7-37,i%2?slate:0x465d71],
          [length*.79,lift*.35,21,5,tip-40,ink],[length*.92,lift*.73,12,3,tip-14,ink],
          [length,lift,0,0,tip,black]]);
      }
      blade([[-21,0,0,0,0,slate],[5,2,74,11,0,slate],[83,7,68,13,-5,white],
        [146,7,56,11,-7,white],[158,7,51,10,-9,orange],[178,8,48,9,-7,orange],
        [190,9,40,8,-6,ink],[256,14,0,0,0,ink]]);
      b.ball(blue,175,13,-44,11,4,5,6);
    }
    return b.geometry();
  }
  function mallard(){
    const b=batch(),green=0x135244,emerald=0x208260,chest=0x793d25,grey=0xa8a799;
    b.shell([[-241,60,0,0,chest],[-236,60,29,28,chest],[-219,58,56,54,chest],[-190,55,80,77,chest],[-162,54,94,87,chest],
      [-111,51,107,99,chest],[-91,48,110,101,0x754631],[-65,44,111,98,grey],
      [35,41,107,94,0xc7c8b7],[149,42,81,79,grey],[201,61,56,49,ink],
      [260,86,27,18,ink],[287,103,0,0,cream]],18);
    // Profile from breast to crown, with a narrow white drake collar.
    b.shell([[85,-136,70,72,chest],[131,-147,62,63,chest],[154,-156,52,57,cream],
      [162,-158,51,57,cream],[166,-158,51,56,green],[190,-158,55,58,green],
      [216,-166,65,67,emerald],[254,-169,68,73,green],[284,-166,60,62,0x154639],
      [305,-166,38,44,0x143c35],[313,-165,0,0,ink]],16,0,true);
    b.shell([[-333,192,0,0,ink],[-329,193,16,7,brass],[-311,194,31,8,0xf4b83d],
      [-272,197,28,12,0xeeb634],[-237,202,37,15,0xd89a23],[-201,206,41,16,brass]],12);
    b.ball(ink,0,198,-324,9,4,9,8);
    b.ball(brass,0,191,-283,30,3,39,10);
    optics(b,245,-247,25);
    for(const s of sides){
      b.ball(ink,s*14,210,-263,3,2,6,6);
      b.ball(brass,s*57,251,-204,6,11,11,8);
      b.ball(black,s*60,251,-204,6,9,9,8);
      b.ball(white,s*65,254,-205,2,3,3,6);
      // Layered folded coverts with the blue speculum bordered in white.
      for(let i=0;i<4;i++){
        const x=s*(81-i*16),h=72+i*15;
        b.loft([[-88+i*9,h-7,0,0,grey],[-37+i*6,h,29,23,grey],[-10,h+7,33,27,i===0?0x68584a:0x918777],
          [57,h+8,33,24,i===0?0xb2aa95:0x776c5e],[88,h+6,31,22,cream],
          [96,h+6,30,21,i<2?0x364baa:ink],[158,h+7,23,16,i<2?0x253977:slate],
          [165,h+8,22,15,cream],[174,h+7,22,14,ink],[246-i*12,104+i*4,0,0,ink]],
          9,([d,y,w,r,c],a,v)=>[x*(1-.48*Math.max(0,d)/250)+a*w,y+r*v,d,c]);
      }
      b.rod(ink,[s*38,110,148],[s*30,141,198],8,7);
      b.rod(ink,[s*30,141,198],[s*26,153,183],7,2);
      b.ball(steel,s*56,56,191,17,15,28,8);
      b.rod(black,[s*56,56,207],[s*56,56,223],12,10);
    }
    b.ball(ink,0,138,43,25,14,50);
    b.ball(blue,0,151,55,13,2,5,6);
    return b.geometry();
  }
  // Two narrow Kelvin-wave crests plus the bow line. Vertex alpha fades
  // the trailing edge without textures, particles or per-frame buffer writes.
  function wake(){
    const pos=[],colors=[],idx=[];
    function strip(n,at){
      for(let i=0;i<=n;i++){
        const [x,z,width,alpha]=at(i/n),k=pos.length/3;
        for(let j=-1;j<=1;j++){
          pos.push(x+j*width,.007,z);colors.push(.8,.98,1,j===0?alpha:0);
        }
        if(i)idx.push(k-3,k-2,k,k-2,k+1,k,k-2,k-1,k+1,k-1,k+2,k+1);
      }
    }
    for(const s of sides){
      strip(18,t=>[s*(.02+.14*Math.sqrt(t)+.09*t),-.228+.73*t,.024,Math.sin(PI*t)**.5]);
      for(let i=0;i<2;i++)strip(16,t=>[s*(.084+.24*t+.02*i),.11+.15*i+.74*t,.034,.72*sin(PI*t)]);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,4));g.setIndex(idx);
    const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false});
    m.forceSinglePass=true;
    const mesh=new T.Mesh(g,m);mesh.visible=false;
    return mesh;
  }
  function create(kind){
    const root=new T.Group(),bird=kind==='bird';
    root.name='BioModel-'+kind;
    const mat=new T.MeshPhongMaterial({vertexColors:true,shininess:24,specular:0x202021});
    const hull=new T.Mesh(bird?body():mallard(),mat);
    root.add(hull);
    if(bird){
      const arm=wing(false),hand=wing(true);
      for(const side of sides){
        const a=new T.Mesh(arm,mat),b=new T.Mesh(hand,mat);
        a.position.set(side*.067,.023,-.033);a.scale.x=side;
        b.position.set(.287,.002,0);a.add(b);hull.add(a);
      }
    }else root.add(wake());
    return root;
  }
  function update(group,time,speed,turn){
    const hull=group.children[0];
    if(group.children.length===1){
      // Deep hovering strokes give way to a short glide at cruising speed.
      const t=time*12.5,beat=sin(t),glide=.5+.5*sin(time*2.4);
      const drive=1-(.53+.44*glide)*min(1,speed/11);
      hull.position.y=.009*drive*sin(t-.7);
      hull.rotation.x=.024*drive*cos(t)-min(.075,.008*speed);
      for(let i=0;i<2;i++){
        const arm=hull.children[i],hand=arm.children[0],s=i?1:-1;
        arm.rotation.z=s*(.09+.40*drive*beat)+turn*.06;
        hand.rotation.z=.025+drive*(.28*sin(t-.91)-.18*beat);
        hand.rotation.x=.09*drive*cos(t-.5);
      }
    }else{
      hull.position.y=.004*sin(time*3.4);
      hull.rotation.x=.022*sin(time*2.2)+min(.06,.022*speed);
      hull.rotation.z=.018*sin(time*3.4-.7)-turn*.05;
      const spray=group.children[1],flow=min(1,speed/1.8);
      spray.visible=flow>.018;
      if(spray.visible){
        spray.rotation.y=-turn*.22;
        spray.scale.x=1+.025*sin(time*5);
        spray.material.opacity=.12+.48*flow;
      }
    }
  }
  function dispose(group){
    const resources=new Set();
    group.traverse(part=>{if(part.isMesh){resources.add(part.geometry);resources.add(part.material)}});
    for(const r of resources)r.dispose();
    group.clear();
  }
  return {create,update,dispose};
})();
