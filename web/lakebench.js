// The seat, frame and hardware are real occluders from either side of the path.
const LakeBench=(()=>{
  const T=THREE,top=1.015,back=6.35;
  const perches=()=>[-.82,.82].map(x=>[x,top,back]);

  // Eight strips of varnished grain shared by the seat and the backrest.
  function timber(random){
    const c=document.createElement('canvas');
    c.width=1024;c.height=512;
    const g=c.getContext('2d');
    g.fillStyle='#764529';g.fillRect(0,0,c.width,c.height);
    for(let strip=0;strip<8;strip++){
      const y=64*strip;
      const knot=136+730*random(),axis=y+15+34*random();
      const wash=g.createLinearGradient(0,y,0,y+64);
      wash.addColorStop(0,'#f4b77399');wash.addColorStop(.11,'#c5804630');
      wash.addColorStop(.7,'#140d100b');wash.addColorStop(1,'#04060677');
      g.fillStyle=wash;g.fillRect(0,y,1024,64);
      for(let i=0;i<115;i++){
        const v=y+64*random(),a=64*random()-75;
        const light=random()<.48;
        g.strokeStyle=light?'rgba(236,170,102,.17)':'rgba(19,11,10,.25)';
        g.lineWidth=.35+random()*1.4;
        const bend=Math.sign(v-axis)*7*Math.exp(-Math.abs(v-axis)/13);
        g.beginPath();
        for(let x=a;x<1050;x+=18){
          const d=(x-knot)/65;
          g.lineTo(x,v+Math.sin(x*.015+y)*1.8+bend*Math.exp(-d*d)+random()*.8);
        }
        g.stroke();
      }
      g.fillStyle='#3318078a';g.beginPath();g.ellipse(knot,axis,12,2.1,0,0,Math.PI*2);g.fill();
      for(let i=0;i<460;i++){
        g.fillStyle=random()>.76?'#efbf8777':'#1d100f60';
        g.fillRect(1024*random(),y+64*random(),.6+12*random()**3,.9);
      }
    }
    const map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    return map;
  }

  // Batch the static geometry by material, keeping only three draw calls.
  function create(scene,images,obstacles,occluders){
    let seed=15021;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const map=timber(random);
    const vec=(x,y,z)=>new T.Vector3(x,y,z);
    const batch=()=>({p:[],n:[],c:[],uv:[],ix:[]});
    const wood=batch(),iron=batch(),leaves=batch();
    function append(b,g,tint){
      const {position:p,normal:n,uv}=g.attributes,base=b.p.length/3;
      const rgb=new T.Color(tint);
      for(let i=0;i<p.count;i++){
        b.p.push(p.getX(i),p.getY(i),p.getZ(i));b.n.push(n.getX(i),n.getY(i),n.getZ(i));
        b.c.push(rgb.r,rgb.g,rgb.b);
        if(b===wood)b.uv.push(uv.getX(i),uv.getY(i));
      }
      for(let i=0;i<g.index.count;i++)b.ix.push(base+g.index.getX(i));
      g.dispose();
    }
    function box(b,center,w,h,d,angle,tint,r=.005,strip=0){
      const g=new T.BoxGeometry(w,h,d,3,3,3),{position,normal,uv}=g.attributes;
      // Round all three axes, including the exposed ends of the planks.
      const half=vec(w/2,h/2,d/2),v=vec(0,0,0),n=vec(0,0,0);
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i);
        for(const k of ['x','y','z']){
          const sign=Math.sign(v[k]);
          n[k]=Math.abs(v[k])>half[k]*.8?sign:0;
          v[k]=sign*(half[k]-r);
        }
        n.normalize();v.addScaledVector(n,r);
        position.setXYZ(i,v.x,v.y,v.z);normal.setXYZ(i,n.x,n.y,n.z);
        if(b===wood){
          const along=d>w?v.z/d:v.x/w,across=d>w?v.x/w:v.y/h;
          uv.setXY(i,.5+.98*along,1-(strip+.5-.9*across)/8);
        }
      }
      g.rotateX(angle).translate(...center);append(b,g,tint);
    }
    function tube(points,r,tint){
      const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)));
      append(iron,new T.TubeGeometry(path,points.length*3,r,9,false),tint);
    }
    function bolt(x,y,z,angle){
      const g=new T.CylinderGeometry(.008,.011,.005,8);
      g.rotateX(Math.PI/2+angle).translate(x,y,z);
      append(iron,g,0xb49d7d);
    }
    const pitch=-.178,s=Math.sin(pitch),c=Math.cos(pitch);
    for(let i=0;i<4;i++){
      const t=.056+.13*i,y=top-c*t,z=back-s*t;
      box(wood,[0,y,z],2.15,.112,.041,pitch,[0xf4e0c4,0xe8d4be,0xf3decd,0xd4c0b1][i],.006,i);
      for(const x of [-.915,.915])bolt(x,y-.021*s,z+.021*c,pitch);
    }
    for(let i=0;i<6;i++){
      const z=6.485+i*.086;
      box(wood,[0,.444,z],2.15,.078,.042,-Math.PI/2,0xf5e5d6,.005,4+i%4);
      for(const x of [-.915,.915])bolt(x,.465,z,-Math.PI/2);
    }
    const black=0x262723;
    for(const x of [-.915,.915]){
      box(iron,[x,.655,6.373],.06,.665,.05,pitch,black);
      box(iron,[x,.395,6.68],.067,.058,.615,0,black);
      for(const side of [-1,1]){
        const z=6.68+side*.236;
        box(iron,[x,.204,z],.064,.405,.055,-side*.145,black);
        box(iron,[x,.014,z+side*.029],.106,.036,.124,0,0x343633);
      }
      // The foot of each forged arm returns to the frame just outside the seat.
      tube([[x,.65,6.39],[x,.69,6.5],[x,.699,6.815],[x,.676,6.925],
        [x,.619,6.965],[x,.49,6.97],[x,.414,6.953],[x,.4,6.937]],.022,black);
      box(wood,[x,.721,6.707],.069,.025,.34,0,0xdeb692,.009,7);
    }
    box(iron,[0,.352,6.482],1.85,.053,.052,0,black);

    // A few folded blades on the seat, each with a distinct lit side.
    const palette=[0xeeb444,0xb86118,0xf4cc63,0xd9811c];
    for(let i=0;i<19;i++){
      const x=1.74*random()-.87,z=6.485+Math.floor(random()**1.4*6)*.086;
      const a=6.283*random(),u=Math.cos(a),v=Math.sin(a),l=.023+random()*.021;
      const tint=palette[i%4];
      for(const side of [-1,1]){
        const g=new T.BufferGeometry(),p=[];
        for(const [dx,dy,dz] of [[-1,.04,0],[.1,.065,0],[1,.17,0],[.32,.21,.36],[-.49,.08,.39]]){
          p.push(x+l*(dx*u-side*dz*v),.465+l*dy,z+l*(dx*v+side*dz*u));
        }
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setIndex([0,1,4,1,3,4,1,2,3]);g.computeVertexNormals();append(leaves,g,tint);
      }
    }
    function finish(b,material){
      const g=new T.BufferGeometry();
      for(const [name,array] of [['position',b.p],['normal',b.n],['color',b.c]]){
        g.setAttribute(name,new T.Float32BufferAttribute(array,3));
      }
      if(b.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      g.setIndex(b.ix);
      const mesh=new T.Mesh(g,material);
      mesh.castShadow=b!==leaves;mesh.receiveShadow=true;
      scene.add(mesh);
      if(b!==leaves)occluders.push(mesh);
    }
    finish(wood,new T.MeshPhongMaterial({map,vertexColors:true,shininess:19,specular:0x4c3520}));
    finish(iron,new T.MeshPhongMaterial({vertexColors:true,shininess:45,specular:0x696759}));
    finish(leaves,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    for(let i=-3;i<=3;i++)obstacles.push({x:i*.295,z:6.65,r:.337});
    return {dispose:()=>map.dispose()};
  }
  return {create,perches};
})();
