// A botanical landing is modelled in millimetres. Local (0,0,0) is the
// contact point, independent of head size or inclination of the stem.
const Microflora=(()=>{
  // Serve this same script as a first-party worker on the hosted game.
  // It requires neither THREE nor permission to load blob: workers there.
  if(typeof importScripts==='function'&&typeof document==='undefined'&&typeof THREE==='undefined'){
    const image=paint(new OffscreenCanvas(1,1),random('botany')).transferToImageBitmap();
    postMessage(image,[image]);return;
  }
  const T=THREE,V=T.Vector3,{sin,cos,abs,PI,pow}=Math,tau=PI*2;
  const color=c=>new T.Color(c);
  function random(seed){
    let s=2166136261;
    for(const c of String(seed))s=Math.imul(s^c.charCodeAt(0),16777619);
    return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
  }

  // One shared greyscale relief atlas. Pigments are applied in linear light
  // per vertex so the same folded lamina can be young, mature or autumnal.
  function paint(canvas,r){
    const tau=Math.PI*2;
    canvas.width=canvas.height=1024;
    const g=canvas.getContext('2d',{willReadFrequently:true});
    const grey=v=>'rgb('+v+','+v+','+v+')';
    function stroke(v,w,x,y,a,b,c,d){
      g.lineWidth=w;g.strokeStyle=grey(v);g.beginPath();
      g.moveTo(x,y);g.quadraticCurveTo(a,b,c,d);g.stroke();
    }
    for(let i=0;i<4;i++){
      g.save();g.translate(i%2*512,(i>>1)*512);
      g.beginPath();g.rect(0,0,512,512);g.clip();
      g.fillStyle=grey([205,240,179,205][i]);g.fillRect(0,0,512,512);
      if(i===0){
        // Midrib, lateral veins and fine branching capillaries.
        for(let j=0;j<400;j++){
          const x=r()*512,y=r()*512,radius=6+r()*47,value=r()>.4?255:60;
          const stain=g.createRadialGradient(x,y,0,x,y,radius);
          stain.addColorStop(0,grey(value));stain.addColorStop(1,'transparent');
          g.globalAlpha=.098;g.fillStyle=stain;g.fillRect(x-radius,y-radius,radius*2,radius*2);
        }
        g.globalAlpha=1;
        for(const sign of [-1,1]){
          for(let n=-2;n<9;n++){
            const y=(n+.36*r())*68,bend=72+81*r(),tilt=171+62*r();
            const vein=f=>y+tilt*f-bend*f*f;
            for(let j=0;j<49;j++){
              const f=r(),x=256+sign*252*f,h=vein(f);
              const dx=(r()-.54)*49,dy=28+r()*38;
              stroke(158+90*r(),.65+1.22*r(),x,h,x+dx*.25,h+13,x+dx,h+dy);
              stroke(172+59*r(),.72,x+dx*.32,h+dy*.6,x+dx*.39+8,h+dy*.78,x+dx+17,h+dy*.93);
            }
            for(const [dy,light,w] of [[-4,185,5],[-2,169,1.4],[0,242,2.3],[2,221,2]])
              stroke(light,w,256,y+dy,256+sign*126,y+tilt/2+dy,256+sign*256,vein(1)+dy);
          }
        }
        for(const [x,w,l] of [[249,14,165],[251,10,227],[253,2,246],[256,4,214],[262,2,188]]){
          g.fillStyle=grey(l);g.fillRect(x,0,w,512);
        }
        for(let j=0;j<1800;j++){
          g.fillStyle=grey(165+83*r());
          g.beginPath();g.ellipse(512*r(),512*r(),.2+1.35*r(),.25+2.8*r(),r(),0,tau);g.fill();
        }
      }else if(i===1){
        // Long narrow petal fibres and a slight pigment concentration at
        // their base. Each polygon tapers the texture with the real petals.
        for(let j=0;j<470;j++){
          const x=512*r(),y=-150+580*r(),dx=14*(r()-.5);
          stroke(201+54*r(),.35+r()*2.7,x,y,x+dx,y+130,x+dx,y+148+r()*265);
        }
        for(let i=0;i<8;i++){
          const x=i*68+12*r();
          stroke(194,2.3,x,0,x+15,194,x-4,240+255*r());
          stroke(250,1.5,x+3,0,x+18,194,x,200+248*r());
        }
      }else if(i===2){
        // Broken patches of outer bark. Avoid parallel seams or abrupt
        // rectangular line caps when projecting onto a cylindrical limb.
        g.lineCap='round';g.lineJoin='round';
        for(let j=0;j<820;j++){
          const x=r()*512,y=r()*553-41,w=1+17*r(),step=4+6*r(),n=3+Math.floor(r()*6);
          const nodes=[[x,y]];
          for(let k=1;k<=n;k++)nodes.push([nodes[k-1][0]+r()*8-4,y+k*step]);
          const dark=42+94*r(),light=145+99*r();
          for(const [width,l,dx] of [[w,dark,0],[.77*w,light,1.6],[.58*w,light*.86,2.5]]){
            g.strokeStyle=grey(l);g.lineWidth=width;g.beginPath();
            for(const [a,b] of nodes)g.lineTo(a+dx,b);
            g.stroke();
          }
        }
        for(let j=0;j<3600;j++){
          const x=r()*512,y=r()*512;
          stroke(41+209*r(),.5+r()*2,x,y,x-4+r()*8,y+7,x-5+r()*10,y+10+r()*20);
        }
      }else{
        for(let j=0;j<220;j++){
          const x=512*r();stroke(146+101*r(),.6+3*r(),x,0,x+3,210,x,512);
        }
      }
      g.restore();
    }
    const raw=g.getImageData(0,0,1024,1024);
    for(let i=0;i<raw.data.length;i+=4){
      const grit=(r()-.5)*(i<2097152?21:52);
      raw.data[i]+=grit;raw.data[i+1]+=grit;raw.data[i+2]+=grit;
    }
    g.putImageData(raw,0,0);g.fillStyle='white';g.fillRect(990,990,34,34);
    return canvas;
  }
  // Generate the relief once during map loading. Transfer the result, not
  // a million pixels through JS, and release the worker as soon as it lands.
  let master,worker;
  const pending=new Set();
  function prepare(){
    if(master||typeof document==='undefined')return;
    const canvas=document.createElement('canvas');
    // WebGL2 allocates immutable texture storage on first use. Keep the
    // dimensions fixed even if the first draw beats the worker.
    canvas.width=canvas.height=1024;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#dedede';ctx.fillRect(0,0,1024,1024);
    master=new T.CanvasTexture(canvas);master.colorSpace=T.SRGBColorSpace;
    master.flipY=false;master.anisotropy=4;
    let timer,url;
    function finish(image){
      clearTimeout(timer);worker?.terminate();worker=null;
      if(image){
        ctx.drawImage(image,0,0);image.close();
      }else paint(canvas,random('botany'));
      master.needsUpdate=true;
      for(const tex of pending)tex.needsUpdate=true;
      pending.clear();
    }
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||
       !OffscreenCanvas.prototype.transferToImageBitmap){finish();return}
    try{
      if(location.protocol==='https:'||location.protocol==='http:'){
        const build=document.documentElement.dataset.build;
        worker=new Worker(window.XY_FILES?.workers?.flora||'microflora.js'+(build?'?v='+build:''));
      }else{
        // The offline single-file build has no script URL to fetch.
        const code='const paint='+paint+',random='+random+';'+
          'const image=paint(new OffscreenCanvas(1,1),random("botany")).transferToImageBitmap();'+
          'postMessage(image,[image]);';
        url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        worker=new Worker(url);
      }
      worker.onmessage=e=>finish(e.data);
      worker.onerror=e=>{e.preventDefault();finish()};
      worker.onmessageerror=()=>finish();
      timer=setTimeout(finish,5000);
    }catch{finish()}
    finally{if(url)URL.revokeObjectURL(url)}
  }
  function atlas(){
    if(!master)prepare();
    if(!master)return null;
    const tex=master.clone();
    if(worker)pending.add(tex);
    return tex;
  }

  // Paired buffers for diffuse tissue and glossy drops. Hundreds of florets
  // and strands share a draw call, even at the highest magnification.
  function batch(group,dew=false){
    const xyz=[],rgb=[],uv=[],indices=[];
    function vertex(p,c,u=1,v=1,tile=-1){
      xyz.push(p.x,p.y,p.z);rgb.push(c.r,c.g,c.b);
      if(tile<0)uv.push(.985,.985);
      else uv.push(.005+(tile%2)*.5+.49*u,.005+(tile>>1)*.5+.49*v);
    }
    function grid(cols,rows,tile,point,wrap=false){
      const offset=xyz.length/3,w=wrap?cols:cols+1;
      for(let j=0;j<=rows;j++)for(let i=0;i<w;i++){
        const u=i/cols,v=j/rows,[p,c]=point(u,v,i,j);
        vertex(p,c,u,v,tile);
        if(!j||i>=cols)continue;
        const a=offset+(j-1)*w+i,b=i===w-1?a-i:a+1;
        indices.push(a,b,a+w,a+w,b,b+w);
      }
    }
    function grain(p,x,y,z,c,n=5,m=3){
      grid(n,m,-1,(u,v)=>{
        const radial=sin(v*PI);
        return [new V(p.x+x*radial*cos(tau*u),p.y-y*cos(v*PI),p.z-z*radial*sin(tau*u)),c];
      },true);
    }
    function stem(p,q,a,b,c,d=c,n=7,tile=3){
      const axis=q.clone().sub(p).normalize();
      const x=new V(0,0,1).cross(axis);
      if(x.lengthSq()<.01)x.set(1,0,0).cross(axis);
      x.normalize();
      const z=x.clone().cross(axis);
      grid(n,1,tile,(u,v)=>{
        const radius=v?b:a;
        return [(v?q:p).clone().addScaledVector(x,radius*cos(tau*u)).addScaledVector(z,radius*sin(tau*u)),v?d:c];
      });
    }
    function finish(shadow=false){
      if(!xyz.length)return;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setIndex(indices);geo.computeVertexNormals();
      const map=dew?null:atlas();
      const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,map,
        specular:dew?0xffffff:0x182014,shininess:dew?92:27});
      if(shadow&&map){mat.bumpMap=map;mat.bumpScale=.16}
      if(dew){
        // Use view-space normals for a moving reflection of the opening in
        // the canopy. The near rim scatters light, the equator is darker.
        mat.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            float incidence = max(dot(normalize(vViewPosition), normal), 0.);
            vec3 sky = reflect(-normalize(vViewPosition), normal);
            vec3 gleam = vec3(.91, .99, 1.) * (pow(1.-incidence, 3.)*.72
              + smoothstep(.32,.98,sky.y)*.43 + 1.7*smoothstep(.946,.986,dot(sky,normalize(vec3(-.58,.65,.47)))));
            outgoingLight = outgoingLight * (.36+pow(incidence, 4.))
              + gleam * min(1.,.24 + dot(outgoingLight,vec3(1.45)));
            #include <opaque_fragment>`);
        };
      }
      const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=shadow;mesh.castShadow=shadow&&!dew;
      group.add(mesh);
      return mesh;
    }
    return {grid,stem,grain,finish};
  }

  // Angle around the vertical; distance towards the pointed end of a blade.
  const point=(p,a,w,d,h)=>new V(p.x+w*cos(a)+d*sin(a),p.y+h,p.z+w*sin(a)-d*cos(a));
  function blade(b,base,angle,length,width,rise,sag,hue,r,detail=false){
    const curve=(r()-.5)*length*.18,twist=(r()-.5)*width*.55,phase=r()*tau;
    b.grid(detail?8:3,detail?15:5,0,(u,v)=>{
      const f=2*u-1,s=sin(PI*v);
      const x=.5*width*f*(.015+pow(s,.78)*(1.16-.37*v));
      const height=v*rise+s*sag+v*f*twist-.085*width*f*f*s;
      const p=point(base,angle,x+curve*v*v,v*length,height);
      const pigment=.58+.94*v+.09*cos(4*v+phase)+.095*f+.14*abs(f);
      return [p,hue.clone().multiplyScalar(pigment)];
    });
  }
  function landingLeaf(b,water,size,reed,r){
    const a=(r()-.5)*.86+(r()<.5?1.03:-1.03);
    const length=Math.min(reed?181:146,size*(reed?3.15:1.78));
    const hue=color(reed?0x6da055:0x579f30),tip=color(reed?0xa1be60:0xabca52);
    const half=(v,d)=>.5*size*(.008+pow(sin(PI*v),reed?.43:.74)*(1-.16*d)*(reed?.61:1))*
      (1+(reed?0:.013*sin(v*PI*42)));
    const surface=(v,d,f)=>size*(-.027*abs(f)-.029*f*f-.052*d*d+.022*f*f*sin(12*v+f)+.028*f*d);
    const shape=(u,v)=>{
      const f=2*u-1,d=2*v-1;
      return point(new V(),a,half(v,d)*f+size*.047*d*d,length*(v-.5),surface(v,d,f));
    };
    // Invert the same leaf coordinates for the walking insect's six claws.
    // No per-frame ray casts through the thousands of plant triangles.
    b.support=(x,z)=>{
      const v=Math.max(0,Math.min(1,.5+(x*sin(a)-z*cos(a))/length)),d=2*v-1;
      const f=(x*cos(a)+z*sin(a)-size*.047*d*d)/half(v,d);
      return surface(v,d,Math.min(1,Math.max(-1,f)));
    };
    b.grid(b.coarse?4:20,b.coarse?12:64,reed?3:0,(u,v)=>{
      const f=abs(2*u-1);
      const c=hue.clone().lerp(tip,.6*v+.24*f);
      const light=.86+v*.28+(u>.5?.21:0)+.13*sin(v*19+u*4)+.17*f**3;
      return [shape(u,v),c.multiplyScalar(light)];
    });
    if(b.coarse)return shape(.5,0);
    const pale=color(0xc4ce73);
    for(let j=0;j<16;j++){
      const p=shape(.5,j/16),q=shape(.5,(j+1)/16);
      const radius=size*(1-j/18)*.006;
      p.y-=radius;q.y-=radius*.94;b.stem(p,q,radius,radius*.94,pale,pale,5,-1);
    }
    const dew=color(0x759c39);
    for(let i=0;i<(reed?12:27);i++){
      const u=i%2?.09+r()*.18:.73+r()*.18,v=.13+r()*.71,p=shape(u,v);
      const radius=size*(.003+.019*pow(r(),3));
      p.y+=radius*.33;
      water.grain(p,radius,radius*.79,radius,dew,radius>.62?12:7,radius>.62?7:4);
    }
    return shape(.5,0);
  }

  function bloom(b,size,kind,r){
    const pink=kind==='pink',white=kind==='daisy';
    const petals=white?24:pink?9:15;
    const base=color(white?0xf7d579:pink?0x9a154d:0xde5320);
    const face=color(white?0xfffdf1:pink?0xfa72a1:0xffb317);
    const edge=color(white?0xfffffe:pink?0xffc3cf:0xffdd58);
    const radius=(white?.147:pink?.129:.158)*size;
    b.support=(x,z)=>-size*.022*Math.min(2.25,(Math.hypot(x,z)/radius)**3);
    const phase=r()*tau;
    for(let i=0;i<petals;i++){
      const a=phase+tau*(i+.075*r())/petals;
      const l=size*(.472+r()*.056),w=size*(white?.086:pink?.222:.151)*(.95+.09*r());
      const bend=(r()-.5)*.097,lift=.026+r()*.087,fold=(r()-.5)*.089;
      const droop=.04+r()*.108,shade=.86+.21*r();
      b.grid(b.coarse?3:pink?16:8,b.coarse?3:10,1,(u,v)=>{
        const f=u*2-1;
        const width=w*(.13+.87*pow(sin(PI*v*.91),white?.56:.81));
        const lobes=pink?.023*cos(f*PI*3):.008*cos(f*PI);
        const distance=size*.061+(l-size*.061)*v-size*pow(v,3)*(.076*f*f+lobes);
        const arch=lift*sin(PI*v*.85)-droop*v*v+fold*f*v;
        const detail=.017*f*f+.005*sin(f*PI*(pink?4:2))+bend*f*v;
        const p=point(new V(),a,f*width*.5+size*bend*v*v,distance,
          size*(-.055+arch*v+detail*v-.012*(i%2)));
        const c=base.clone().lerp(face,Math.min(1,1.75*v)).lerp(edge,.23*v+.38*v*v+.16*f*f);
        return [p,c.multiplyScalar(shade*(.61+.47*Math.min(1,2*v)+.07*cos(f*11)))];
      });
    }
    // The stamens sit on a shallow, almost flat pollen cushion. A golden
    // angle spiral naturally packs the florets around the insect's feet.
    const gold=color(0xffbb16),amber=color(0xd36e09),fringe=color(0xffe25f);
    if(b.coarse){
      b.grain(new V(0,-.056*size,0),radius,.056*size,radius,gold,10,4);
      return new V(0,-.06*size,0);
    }
    b.grain(new V(0,-.056*size,0),radius,.047*size,radius,amber,20,7);
    const n=pink?127:213;
    for(let i=0;i<n;i++){
      const f=Math.sqrt((i+.5)/n),a=i*2.399963,rad=f*radius;
      const h=size*(-.007-.022*pow(f,3)+.004*(r()-.5)),w=size*(.0077+.0025*r());
      const top=new V(sin(a)*rad,h,cos(a)*rad);
      const c=amber.clone().lerp(gold,.12+.61*f+.26*r());
      b.stem(new V(.94*top.x,h-size*.028,.94*top.z),top,w*.88,w,c,c,4,-1);
      const head=f>.87&&r()<.72?fringe:c.clone().lerp(fringe,r()*.76);
      b.grain(top,w,w*.82,w,head,5,3);
    }
    for(let i=0;i<10;i++)
      blade(b,new V(0,-size*.089,0),i*tau/10,size*.233,size*.061,-size*.057,0,color(0x689538),r);
    if(!white)for(let i=0;i<6;i++){
      // Tiny pollen grains, not dew, near the edge of the central whorl.
      const p=point(new V(),phase+i*.57,0,radius*(.7+.24*r()),-.017*size);
      const d=.004*size;
      b.grain(p,d,d,d,fringe);
    }
    return new V(0,-.06*size,0);
  }

  function limb(b,size,r){
    const radius=.29*size,angle=.73+.38*r(),length=Math.min(174,2.29*size);
    b.support=(x,z)=>{
      const d=2*(x*sin(angle)-z*cos(angle))/length;
      const w=(x*cos(angle)+z*sin(angle)-size*.075*d*d)/(radius*(1-.19*d));
      return shape(.5+Math.asin(Math.max(-.97,Math.min(.97,w)))/tau,(d+1)*.5).y;
    };
    function shape(u,v){
      const a=(u-.5)*tau,d=(v-.5)*2;
      const age=1-.19*d;
      const radiusAt=radius*age*(1+.025*sin(14*a+7*v)+.014*sin(31*a+4*v));
      const h=radiusAt*cos(a)-radius*age-size*(.12*d*d+.033*d*sin(d*11))-.33;
      return point(new V(),angle,radiusAt*sin(a)+size*.075*d*d,length*.5*d,h);
    }
    b.grid(b.coarse?12:54,b.coarse?6:22,2,(u,v)=>{
      const grain=sin(75*u+v*5);
      const c=color(0xc49669).lerp(color(0x806b56),.5+.42*grain);
      return [shape(u,v),c.multiplyScalar(.62+.85*r())];
    });
    for(const end of [0,1]){
      const origin=shape(.5,end);origin.y-=radius*(end?.81:1.19);
      b.grid(b.coarse?12:54,b.coarse?1:5,2,(u,v)=>{
        const c=color(0xe4b17e).multiplyScalar(.68+.3*cos(v*18)+r()*.1);
        return [origin.clone().lerp(shape(u,end),v),c];
      });
    }
    if(b.coarse)return shape(0,.12);
    for(let i=0;i<12;i++){
      const side=r()<.5?-1:1;
      const u=.5+side*(.046+r()*.148),v=.12+r()*.76;
      const c=color(i%3?0x8d9d49:0xc3c89a);
      for(let j=0;j<18;j++){
        const a=u+.055*(r()-.5),h=v+.105*(r()-.5),w=radius*(.013+.117*r());
        const base=c.clone().multiplyScalar(.42+r()*.77);
        b.grid(9,1,-1,(s,t)=>{
          const span=t*w*(.57+.68*r());
          const p=shape(a+sin(tau*s)*span/radius/tau,h+cos(tau*s)*span/length);
          p.y+=.012*size+.21*w*(1-t);
          return [p,base.clone().multiplyScalar(t?.98+r()*.4:.75)];
        },true);
      }
    }
    // The supporting branch forks downhill, away from the landing.
    return shape(0,.12);
  }
  function perch(kind,size=60,seed=42,soil=null,coarse=false){
    const group=new T.Group(),b=batch(group),water=batch(group,true),detail=random(seed);
    b.coarse=coarse;
    group.name='macro-'+kind;
    const bark=kind==='bark',reed=kind==='reed',leaf=kind==='leaf'||reed;
    const top=bark?limb(b,size,detail):leaf?landingLeaf(b,water,size,reed,detail):bloom(b,size,kind,detail);
    group.userData.support=b.support;
    // Keep the same stem and neighbouring blades when the player walks
    // between two patches. Pollen and bark detail consume a separate seed.
    const r=random(seed+':stem');
    const hue=color(bark?0x916945:reed?0x91aa52:0x72953f);
    const light=color(bark?0xbd986a:0xb0c972);
    const upper=bark?size*.178:1.45+.009*size,phase=r()*tau;
    const dx=(r()-.5)*36,dz=(r()-.5)*24;
    // Use the actual ground under the bent stem, not the height below the
    // insect. Sink the root slightly through the terrain on steep banks.
    const bottom=soil?Math.min(top.y-20,soil(top.x+dx+14*sin(3.2),top.z+dz)-36):-280;
    const pos=f=>new V(top.x+dx*f+14*sin(f*3.2)*f,top.y+(bottom-top.y)*f,top.z+dz*f);
    for(let j=0;j<8;j++){
      const s=j/8,rad=upper*(1+s*.48),p=pos(s),q=pos((j+1)/8);
      b.stem(p,q,rad,rad+upper*.066,hue,light.clone().lerp(hue,.86),coarse?4:10,bark?2:3);
      if(!coarse&&!bark&&j<3){
        for(let k=0;k<40;k++){
          const a=k*2.4,o=pos(s+.125*detail()),l=.6+.99*detail();
          b.stem(point(o,a,0,rad*.9,0),point(o,a,0,rad+l,l),.061,.004,light,light,3,-1);
        }
      }
      if(j>0&&j<6){
        const a=j*2.399+phase;
        blade(b,p,a,41+52*r(),reed?13:23+14*r(),-9+15*r(),10+11*r(),hue,r,!coarse);
      }
    }
    if(soil){
      // Fan a few blades out from the same tuft. Keep the side facing the
      // path low, so even subjects on fallen bark can be seen at eye level.
      const root=pos(1),green=color(reed?0x739243:0x608138);
      for(let j=0;j<(coarse?7:19);j++){
        const a=phase+2.4*j,p=point(root,a,0,12+r()*69,0);
        p.y=soil(p.x,p.z)-21;
        const ht=Math.min((-p.y)*.78,62+r()*126)*(cos(a)>0?1:.62);
        blade(b,p,a,36+r()*87,4+8*r(),ht,ht*(.14+.32*r()),green,r);
      }
    }
    const mesh=b.finish(true);
    if(coarse)mesh.castShadow=false;
    const dew=water.finish();
    if(soil&&dew)dew.visible=false;
    return group;
  }

  function garden(site=0,seed=1){
    const group=new T.Group(),b=batch(group),water=batch(group,true),r=random(seed+':'+site);
    group.name='macro-garden';
    const wet=site===2||site===3||site===6||site===7,autumn=site===3;
    const palettes=[
      [0x284b2a,0x518039,0x89ad43,0xbed754],
      [0x3d6e3d,0x629c42,0x95be54,0xd7e078],
      [0x245e4e,0x568452,0x8bb456,0xc5cd69],
      [0x635022,0xa37f26,0xe1a234,0xf1ce61],
      [0x1b5135,0x477936,0x76a84e,0xafa647],
      [0x33472d,0x486c48,0x497349,0x7aa965],
      [0x315647,0x5e8950,0x95af44,0xcbc963]
    ];
    const tint=(palettes[site]||palettes[0]).map(color);
    const paint=()=>tint[0].clone().lerp(tint[1],r()).lerp(tint[2],r()*.72);
    const soil=color(wet?autumn?0x627369:0x446c5a:0x403c1f);
    b.grid(40,25,-1,(u,v)=>{
      const z=v*1580-930;
      const ground=soil.clone().lerp(tint[0],r()*.45);
      return [new V((u-.5)*2140,-263+(wet?2:12)*(r()-.5),z),ground.multiplyScalar(.51+r()*.75)];
    });
    function spray(root,height,a,slim){
      const hue=paint();
      const tip=point(root,a,0,18+30*r(),height);
      b.stem(root,tip,2.4,.66,tint[0],hue,4,-1);
      for(let j=0;j<4;j++){
        const p=root.clone().lerp(tip,.25+.18*j);
        const length=41+77*r();
        blade(b,p,a+2.4*j,length,slim?9+r()*12:28+34*r(),(r()-.12)*length,13+13*r(),hue,r);
      }
      if(r()<.22){
        const d=.75+1.85*r();
        water.grain(tip,d,d,d,hue,6,4);
      }
      return tip;
    }
    function wildflower(p){
      const tone=r();
      const c=color(site===1?(tone<.7?0xffb0c7:0xffeee6):autumn?0xffad23:
        site===5?0xece2bc:tone<.52?0xe4d660:tone<.7?0xac82c9:0xfff9df);
      const rad=9+15*r(),phase=tau*r(),lean=(r()-.5)*.86;
      for(let i=0;i<8;i++){
        const a=i*tau/8+phase;
        b.grid(2,3,-1,(u,v)=>{
          const w=(u-.5)*rad*(.15+.63*sin(v*2.5));
          const d=(.08+.88*v)*rad-.32*w*w/rad;
          return [point(p,a,w,d,d*(lean*cos(a)+.16)+.13*rad*sin(v*PI)),c];
        });
      }
      b.grain(p,rad*.29,rad*.25,rad*.29,color(0xf5a525),6,4);
    }
    // Stagger the tall plants behind and beside the playable strip. Shorter
    // plants make a continuous understory when looking steeply down.
    for(let i=0;i<135;i++){
      const x=(r()-.5)*1460,z=-174-r()*695;
      const root=new V(x,-271,z);
      const height=155+r()*(z<-264?294:157);
      const p=spray(root,height,tau*r(),wet);
      if(wet&&i%6===0){
        const length=37+34*r();
        b.stem(p,p.clone().add(new V(3,length,-4)),4,3.5,color(0x765332),color(0xb08c51),6,-1);
      }else if(r()<(site===1?.54:wet?.12:.19))wildflower(p);
    }
    for(let i=0;i<42;i++){
      spray(new V((i%2?-1:1)*(507+165*r()),-270,435*r()-188),174+175*r(),tau*r(),wet);
    }
    for(let i=0;i<122;i++){
      const p=new V((r()-.5)*1120,-267,465*r()-189),angle=tau*r();
      for(let j=0;j<5;j++){
        const h=52+105*r(),length=42+74*r();
        blade(b,p,angle+j*2.399,length,wet?8+15*r():21+34*r(),h*.6,h*.48,paint(),r);
      }
    }
    for(let i=0;i<660;i++){
      const p=new V((r()-.5)*1290,-267,-740+1065*r()),a=tau*r();
      const h=57+r()*(p.z<-148?328:135),lean=(r()-.5)*h*.84,w=2+6*r();
      const c=tint[1].clone().lerp(tint[3],r());
      b.grid(1,4,-1,(u,v)=>[
        point(p,a,(u-.5)*w*(1-v*.994),lean*v*v,h*v),tint[0].clone().lerp(c,v)
      ]);
    }
    b.finish();water.finish();
    return group;
  }

  return {prepare,perch,garden};
})();
