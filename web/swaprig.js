// Millimetres in the camera mount frame. Sections are [x,y,z,width radius,
// depth radius]. A single indexed surface per finish keeps both grips cheap.
function swapHands(T, rig, length, radius, macro){
  const part=new Map(),V=T.Vector3;
  function finish(color,shine=9,specular=0x161615){
    const material=new T.MeshPhongMaterial({color,shininess:shine,specular});
    part.set(material,{p:[],i:[]});return material;
  }
  const cloth=finish(0x414939),fold=finish(0x282f27),edge=finish(0x555c4a);
  const glove=finish(0x232827),pad=finish(0x343938),trim=finish(0x151917);
  const skin=finish(0xc48c6b,14,0x1d1813),nail=finish(0xdca891,26);
  const seam=finish(0x747468),tag=finish(0xb99855);
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  function shape(mat,axis,rows,N=12){
    const {p,i}=part.get(mat),base=p.length/3,points=rows.map(r=>new V(...r));
    let last;
    for(let j=0;j<points.length;j++){
      const o=points[j],d=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(0,j-1)]).normalize();
      const a=(last||new V(...axis)).clone();
      a.addScaledVector(d,-a.dot(d)).normalize();last=a;
      const b=d.clone().cross(a),r=rows[j][3],h=rows[j][4]??r;
      for(let k=0;k<N;k++){
        const t=2*Math.PI*k/N;
        const v=o.clone().addScaledVector(a,Math.cos(t)*r).addScaledVector(b,Math.sin(t)*h);
        p.push(v.x,v.y,v.z);
        const u=base+j*N+k,w=base+j*N+(k+1)%N;
        if(j)i.push(u-N,w-N,u,u,w-N,w);
      }
    }
    const end=base+(rows.length-1)*N;
    for(let k=1;k<N-1;k++)i.push(base,base+k+1,base+k,end,end+k,end+k+1);
  }
  // The shell gathers into a tighter knitted cuff at each wrist.
  function arm(s,wrist,elbow){
    const [x,y,z]=wrist,[dx,dy,dz]=elbow;
    const ring=(t,r,h=r*.84,bias=0)=>[x+dx*t+s*bias,y+dy*t,z+dz*t,r,h];
    shape(glove,X,[ring(-.08,26),ring(0,32),ring(.12,34),ring(.17,31)]);
    shape(trim,X,[ring(.005,32),ring(.014,34),ring(.078,35),ring(.083,33)]);
    shape(pad,X,[ring(.022,34.6),ring(.069,35.5)]);
    shape(fold,X,[ring(.088,34),ring(.10,38),ring(.20,40),ring(.23,37)]);
    shape(edge,X,[ring(.104,38.2),ring(.115,39)]);
    shape(cloth,X,[ring(.14,39),ring(.16,44),ring(.18,45),ring(.205,43),
      ring(.23,47,40,2),ring(.265,49,45,4),ring(.30,46,42,2),ring(.33,49),
      ring(.37,53,47,-2),ring(.40,51),ring(.44,55),ring(.49,54),ring(.54,57),
      ring(.66,59),ring(.79,62),ring(.9,59),ring(1.1,62)],16);
  }
  arm(1,[100,-32,60],[131,-208,112]);
  // Heel of the right hand and the curved surface over the metacarpals.
  shape(glove,Y,[[95,-31,65,26,23],[95,-22,46,35,26],[98,-14,28,39,23],
    [99,-10,1,37,20],[94,-9,-12,32,15],[90,-13,-18,26,12]],16);
  shape(pad,Y,[[111,-26,52,19,7],[114,-16,35,28,9],[115,-11,14,28,8],[110,-8,-1,23,7],[105,-8,-9,19,6]]);
  shape(trim,Y,[[121,-4,40,1.4],[124,0,26,1.5],[122,4,14,1.5],[117,6,3,1.2]],7);
  shape(tag,Y,[[122,-6,39,2],[123,-5,34,2]],8);
  // Opposing thumb braced beside the LCD; index curved over the shutter.
  shape(glove,Z,[[98,-18,52,22,18],[91,0,55,19,17],[81,11,57,14,13],[76,16,57,12,12]]);
  shape(trim,Z,[[81,12,57,14,13],[76,16,57,13,12]]);
  shape(skin,Z,[[79,13,57,11],[70,19,57,12,11],[62,22,56,11,10],
    [54,23,56,10,9],[49,23,56,7,7],[47,23,56,3]]);
  shape(nail,Z,[[65,24,65,.9,2],[62,24,65.3,1.5,5],[57,24,64.7,1.6,6],[53,24,63.4,1.4,5],[51,24,62.4,.6,3]]);
  shape(glove,Z,[[100,4,19,15,16],[101,17,11,16,16],[98,26,4,14,14],[94,32,-2,12,12]]);
  shape(trim,Z,[[97,28,1,13.6],[94,32,-2,12.5]]);
  shape(skin,Z,[[96,30,0,10],[90,36,-5,11],[83,40,-9,10,10.5],[76,41,-12,9.5],
    [68,40,-13,9,9],[63,38,-13,8,8],[60,37,-13,5],[59,37,-13,2]]);
  shape(nail,Z,[[76,49,-12,2,.6],[73,49,-12,5,1.5],[70,48,-13,5.5,1.6],[65,46,-13,5,1.4],[63,45,-13,2,.7]]);
  for(let j=0;j<3;j++){
    const y=8-j*18,r=10-j*.7;
    shape(glove,Y,[[103,y,7,r+3],[100,y,-9,r+2],[93,y,-21,r+2],[86,y,-26,r+1]]);
    shape(trim,Y,[[90,y,-24,r+2],[86,y,-26,r+1.5]]);
    shape(skin,Y,[[88,y,-24,r],[79,y,-30,r],[68+j*2,y,-32,r],[57+j*4,y,-28,r*.87],[53+j*4,y,-24,r*.6]]);
  }
  const R=radius,z=-Math.min(length*.59,Math.max(36,length-44),macro?76:119),x=-R*.78;
  arm(-1,[x,-R-10,z+44],[-156,-193,155]);
  shape(glove,Z,[[x-7,-R-11,z+47,28,24],[x,-R-11,z+29,37,26],
    [-R*.35,-R-12,z+9,42,24],[5,-R-13,z,40,20],[21,-R-9,z-2,34,16]],16);
  // Left thumb lies along the focus ring. The four fingers cup the underside.
  shape(glove,Z,[[x,-R-8,z+23,25,19],[-R+1,-R*.68,z+14,21,19],
    [-R-6,-R*.39,z+4,16,16],[-R-9,-R*.22,z-7,14,14]]);
  shape(pad,Z,[[x-14,-R-8,z+25,19,8],[-R-15,-R*.72,z+12,18,8],
    [-R-18,-R*.47,z+3,13,6],[-R-19,-R*.29,z-6,9,4]]);
  shape(trim,Z,[[-R-8,-R*.30,z-3,15],[-R-10,-R*.21,z-8,14.7]]);
  shape(skin,X,[[-R-9,-R*.25,z-5,11],[-R-11,-4,z-14,12,13],[-R-10,3,z-23,11,12],
    [-R-8,8,z-32,11,11],[-R-7,11,z-39,8,9],[-R-7,12,z-43,5]]);
  shape(nail,X,[[-R-12,13,z-26,1,.7],[-R-12,15,z-29,5,1.3],[-R-11,16.5,z-33,5.5,1.5],[-R-10,17.3,z-37,5,1.2],[-R-9,17,z-38,3,.8]]);
  shape(seam,X,[[-R-24,-R*.55,z+9,.8],[-R-20,-R*.78,z+18,.8],[x-26,-R-4,z+28,.8]],6);
  for(let j=0;j<4;j++){
    const a=z-31+j*19,r=10.3-j*.53,tip=R+7-j*1.6;
    shape(glove,Z,[[-10,-R-9,a+4,r+2],[9,-R-9,a,r+1],[R*.58,-R*.96,a,r+1],[R*.87,-R*.72,a,r]]);
    shape(trim,Z,[[R*.76,-R*.82,a,r+1.3],[R*.87,-R*.72,a,r+.6]]);
    shape(skin,Z,[[R*.82,-R*.75,a,r],[R+3,-R*.51,a,r],[tip,-R*.22,a,r*.94],
      [tip,3-j*3,a,r*.9],[tip-1,10-j*4,a,r*.78],[tip-3,14-j*4,a,r*.45]]);
  }
  for(const [material,{p,i}] of part){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(i);g.computeVertexNormals();
    rig.add(new T.Mesh(g,material));
  }
}

// The two bodies are carried separately. Work in mount coordinates so the
// shoulder turn, rear screen, fingers and optical axis move as one assembly.
function swapRig(T,body,optic,macro,mm){
  const rig=new T.Group();
  const length=macro?optic.length:Math.min(370,Math.max(137,optic.length||175));
  const radius=macro?optic.diameter/2:Math.min(72,Math.max(38,optic.diameter*.5));
  const pearl=!macro&&['camera','canonbig','canonmid','r1','sony','sonybig','a1','a7vbig','a9iiibig'].includes(Shelf.asset(body,optic));
  const black=0x222528,metal=0x44494e,rubber=0x141617,ring=0x313436;
  const band=macro?0xeba840:body.family==='nikon'?0xe2b65a:0xd34329;
  const shell=pearl?0xe5e0cf:0x313434;
  const materials=new Map();
  function material(color){
    if(color.isMaterial)return color;
    if(!materials.has(color))materials.set(color,new T.MeshPhongMaterial({color,shininess:28,specular:0x292929}));
    return materials.get(color);
  }
  function put(shape,finish,x,y,z){
    const part=new T.Mesh(shape,material(finish));
    part.position.set(x,y,z);rig.add(part);return part;
  }
  function box(x,y,z,w,h,d,r,color){
    const g=new T.BoxGeometry(w,h,d,6,6,6);
    const p=g.attributes.position,n=g.attributes.normal;
    const corner=new T.Vector3(w*.5-r,h*.5-r,d*.5-r);
    const low=corner.clone().negate(),v=new T.Vector3(),core=new T.Vector3();
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      core.copy(v).clamp(low,corner);
      v.sub(core).normalize();
      n.setXYZ(i,v.x,v.y,v.z);
      v.multiplyScalar(r).add(core);p.setXYZ(i,v.x,v.y,v.z);
    }
    return put(g,color,x,y,z);
  }
  function dial(x,y,z,r,h,c,back=false){
    const m=put(new T.CylinderGeometry(r,r,h,32),c,x,y,z);
    if(back)m.rotation.x=Math.PI/2;return m;
  }
  function texture(w,h,paint){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    paint(canvas.getContext('2d'),w,h);
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
    return t;
  }
  function panel(x,y,z,w,h,map,top=false){
    const m=put(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z);
    if(top)m.rotation.x=-Math.PI/2;
    return m;
  }
  const ribbed=new T.MeshPhongMaterial({map:texture(768,8,c=>{
    for(let i=0;i<768;i+=6){
      c.fillStyle='#121417';c.fillRect(i,0,6,8);
      c.fillStyle='#303338';c.fillRect(i+1,0,3,8);
      c.fillStyle='#505258';c.fillRect(i+1,0,1,8);
    }
  }),shininess:12,specular:0x171717});
  function tube(start,end,r,finish,front=r){
    const part=put(new T.CylinderGeometry(front,r,end-start,56),finish,0,0,-(end+start)*.5);
    part.rotation.x=-Math.PI/2;
    return part;
  }
  // Bell, rubber focus rings, gasket, identification and hood lip.
  tube(-5,6,33,metal);tube(4,9,34,band);
  tube(9,length*.28,34,shell,radius*.92);
  tube(length*.25,length*.64,radius*.94,shell);
  tube(length*.29,length*.32,radius*.975,rubber);
  tube(length*.33,length*.51,radius,ribbed);
  tube(length*.51,length*.525,radius,metal);
  tube(length*.55,length*.58,radius*.96,rubber);
  tube(length*.61,length*.74,radius*.94,shell,radius);
  tube(length*.71,length*.79,radius*1.01,ribbed);
  tube(length*.79,length*.81,radius,band);
  tube(length*.81,length*.97,radius,shell,radius*1.055);
  tube(length*.97,length,radius*1.065,rubber);
  const tag=texture(512,96,(c,w,h)=>{
    c.fillStyle='#181b1e';c.fillRect(0,0,w,h);c.textAlign='center';c.fillStyle='#f8f6ed';
    c.font='bold 51px sans-serif';
    c.fillText(macro?'MACRO   '+optic.mm+'mm':optic.spec,256,66,485);
  });
  const plaque=put(new T.CylinderGeometry(radius*.96,radius*.96,Math.min(17,length*.1),32,1,true,-.94,1.88),
    new T.MeshBasicMaterial({map:tag}),0,0,-length*.584);
  plaque.rotation.x=-Math.PI/2;
  // Rear shell, shutter shelf, mode wheel, EVF cup and recessed LCD.
  box(5,-5,27,146,77,55,10,black);
  box(64,-6,18,39,76,77,11,ring);
  box(64,26,-3,37,13,36,6,black);
  dial(65,33,-12,10,3,metal);dial(65,35,-12,8,2,rubber);
  box(0,32,26,52,30,49,10,ring);
  box(0,46,23,26,6,24,2,metal);
  box(0,49,23,19,2,24,.8,rubber);
  box(0,35,53,44,28,19,6,rubber);
  box(0,35,63,33,19,3,1,metal);
  box(0,35,65,26,15,2,1,0x10111a);
  box(0,38,66,17,4,1,.45,0x464d69);
  for(const x of [-46,47]){
    dial(x,35,26,15,8,ribbed);dial(x,39,26,14,2,rubber);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      box(x+11*Math.sin(a),40.4,26+11*Math.cos(a),1,.75,i%3===0?4:2,.29,i===0?band:0xbdbeb8).rotation.y=a;
    }
  }
  box(-12,-7,55,87,54,5,2,rubber);
  const lcd=texture(512,306,(c,w,h)=>{
    const color=macro?'#ffd38a':'#99dfce';
    const grad=c.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,'#26353b');grad.addColorStop(.5,'#10191e');grad.addColorStop(1,'#142322');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    c.fillStyle=color;c.fillRect(20,19,56,50);
    c.font='bold 37px sans-serif';c.fillStyle='#0d1a1e';c.fillText(macro?'B':'A',34,58);
    c.fillStyle='#f4f8ed';c.font='bold 31px sans-serif';c.fillText(body.model,90,56,306);
    c.strokeStyle='#d3ded8';c.lineWidth=4;c.strokeRect(426,28,54,25);
    c.fillRect(431,33,36,15);c.fillRect(482,35,5,10);
    c.fillStyle=color;c.font='bold 94px sans-serif';c.fillText(mm+' mm',20,174,465);
    c.fillStyle='#dfe4da';c.fillRect(24,203,462,2);
    c.font='bold 38px sans-serif';c.fillText(macro?'MACRO':'TELE',20,264);
    c.font='30px monospace';c.fillText('AF-C',245,263);c.fillText('JPEG',397,263);
  });
  panel(-12,-7,57.6,81,48,lcd);
  for(const [x,y,r] of [[-57,22,4],[-44,22,4],[35,21,4],[48,21,4],[41,7,5],[42,-16,11],[42,-16,5],[33,-33,3.4],[49,-33,3.4]]){
    dial(x,y,56,r+1,3,metal,true);dial(x,y,58,r,3,rubber,true);
  }
  dial(30,10,56,1.5,3,new T.MeshBasicMaterial({color:0xa6ff72}),true);
  swapHands(T,rig,length,radius,macro);
  return rig;
}
