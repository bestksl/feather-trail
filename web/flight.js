// Flying birds are solid in world space. The two sides of the body share
// the *same individual's* plumage, including its eye, bill and folded wing.
const BirdFlight=(()=>{
  const T=THREE,{sin,cos,PI,hypot,min,max,abs}=Math;
  const clamp=(x,a=0,b=1)=>max(a,min(x,b));
  const blend=(a,b,t)=>a+(b-a)*t;
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  const rings=56,sides=16,rows=20,cols=24;
  // Canonical source space faces right, y down, measured in image widths.
  // Walk the opaque section nearest the spine, excluding disconnected feet.
  function profile(image,mask,eye,right,neck,longTail){
    const h=image.height/image.width,ex=right?eye[0]:1-eye[0],ey=eye[1]*h;
    const stride=mask?.length===9216?1:4;
    function opaque(x,y){
      if(x<0||x>=1||y<0||y>=h)return false;
      const i=(x*96)|0,j=(y/h*96)|0;
      return mask[(j*96+(right?i:95-i)+1)*stride-1]>115;
    }
    let tx=.025,ty=h*.78;
    if(mask?.length){
      for(let i=0;i<32;i++){
        let yy=0,n=0;
        for(let j=0;j<96;j++)if(opaque((i+.5)/96,(j+.5)*h/96)){yy+=j+.5;n++}
        if(n>=2){tx=(i+.5)/96;ty=yy*h/(96*n);break}
      }
    }
    const back=max(.14,ex-tx),drop=clamp(ty-ey,.02,back*1.42);
    const angle=Math.atan2(drop,back),span=hypot(back,drop);
    const length=1-ex+span;
    const head=clamp((1-ex)/length,.09,.48);
    const front=clamp(Math.round(head*rings),7,23),sections=[];
    for(let i=0;i<=rings;i++){
      const t=(i-front)/(i<front?front:rings-front);
      const x=t<0?ex-t*(.993-ex):ex-t*back;
      const y=t<0?ey:ey+t*drop;
      const px=blend(head,t<0?0:1,abs(t));
      const a=angle*ease(t/.32),nx=sin(a),ny=cos(a);
      let low=-.07,high=.095,score=-Infinity;
      // Use narrow scan intervals to retain fine bills and tail streamers.
      if(mask?.length){
        let start;
        for(let j=-144;j<=145;j++){
          const d=j/240;
          if(j<145&&opaque(x+nx*d,y+ny*d)){start??=d;continue}
          if(start==null)continue;
          const end=d-1/240;
          const value=end-start-(t<0?2.6:.97)*abs(end+start)*.5;
          if(value>score){low=start;high=end;score=value}
          start=undefined;
        }
      }
      if(score===-Infinity){
        if(!mask?.length){
          const radius=.1+.07*sin(PI*clamp(t));
          low=-radius;high=radius;
        }else{
          const p=sections[i-1];
          sections.push(p?{...p,px}:null);continue;
        }
      }
      // A column through the eye can also contain the entire upright
      // breast. Cut it at the throat before bringing the spine horizontal.
      const throat=clamp(ey*.94,.068,.137);
      // A short, deep bill starts inside the cheek. Clipping that
      // junction to the eye line can detach a parrotbill's mandible.
      const jaw=clamp((.29-head)/.14);
      const chin=t<0?throat*(1-(.94-.49*jaw)*ease((-t-.06)/.61)):throat;
      if(t<.4&&(t>=0||high-low>.071)){
        high=min(high,max(low+.008,chin*(1+.45*ease(t/.1))+.35*ease((t-.08)/.25)));
      }
      const mid=.5*(low+high),radius=max(.004,(high-low)*.5);
      sections.push({x,y,nx,ny,mid,radius,px});
    }
    const first=sections.find(Boolean);
    if(!first)return profile(image,null,eye,right,neck,longTail);
    for(let i=0;!sections[i];i++)sections[i]={...first,px:head*i/front,radius:first.radius*(.18+.82*i/front)};
    // Long-tailed birds transition from rump to rectrices much earlier.
    for(let i=0;i<=rings;i++){
      const p=sections[i],t=(i-front)/(rings-front);
      const spread=ease((t-.05)/.34),tail=longTail?ease((t-.31)/.27):ease((t-.57)/.34);
      const neckT=neck*ease((t-.065)/.1)*(1-ease((t-.37)/.21));
      const raw=p.radius/length;
      const breast=(longTail?.119:.138)*(1-.26*ease((t-.39)/.32));
      const radius=blend(clamp(raw,.004,.13),breast,spread)*(1-.89*tail)*(1-.71*neckT);
      p.tail=tail;
      p.cx=head-p.px;
      p.cy=-blend(p.mid/length,.082+.019*sin(PI*t),ease((t+.005)/.18))+.04*neckT;
      p.ry=radius*(1-.95*ease((t-.94)/.06));
      p.rz=blend(radius*.82,longTail?.043:.078,tail);
    }
    for(const attr of ['cy','ry','rz']){
      const prev=sections.map(p=>p[attr]);
      for(let i=front+1;i<rings-1;i++){
        sections[i][attr]=(prev[i-1]+2*prev[i]+prev[i+1])*.25;
      }
    }
    const at=sections[front],v=clamp(-at.mid/at.radius,-.92,.92);
    return {sections,front,h,head,eyeY:at.cy+at.ry*v*-1,eyeZ:at.rz*Math.sqrt(1-v*v)};
  }
  function make(bird,image,mask,eye,right){
    const model=bird.flight??bird.base??bird.id;
    const falcon=bird.latin?.startsWith('Falco ');
    const raptor=model===30&&!falcon,swift=model===31||model===32||/燕鸥$/.test(bird.name);
    const wader=/(鹭|鹳|鹤|鳽|彩鹮|长脚鹬|反嘴鹬|塍鹬|脚鹬|泽鹬|杓鹬)$/.test(bird.name);
    const heron=/(鹭|鳽)$/.test(bird.name);
    const neck=heron?.4:model===17||model===24||bird.latin?.startsWith('Anser ')?1:wader?.61:0;
    const longTail=[1,5,19,23].includes(model)||bird.latin?.startsWith('Motacilla ');
    const {sections:body,front,h,head,eyeY,eyeZ}=profile(image,mask,eye,right,neck,longTail);
    const osprey=bird.latin==='Pandion haliaetus';
    const hawk=bird.latin?.startsWith('Lophospiza ');
    // A perched raptor's folded secondaries inflate the apparent chest.
    // Preserve the bill and eye section, taper the breast into the rump.
    if(raptor)for(let j=front+1;j<=rings;j++){
      const p=body[j],t=(j-front)/(rings-front),w=ease(t/.16)*(1-p.tail);
      p.ry*=1-w*(osprey?.32:.25);
      p.rz*=1-w*.25;
      p.cy+=w*.028;
    }
    const swallow=model===31,scythe=model===32,king=model===0;
    const owl=model===27||model===28,duck=model===7||model===8;
    const broad=raptor||wader||owl||model===17||model===9;
    const pointed=swift||falcon||king||duck;
    // Preserve the visible eye while rounding the throat below the bill.
    // Tuck herons' necks behind the jaw, leave storks extended.
    for(let j=0;j<=rings;j++){
      const p=body[j],t=(j-front)/(rings-front);
      if(heron){
        p.cx+=.087*ease(t/.34);
        p.cy-=.047*sin(PI*clamp(t/.35));
      }
      if(!raptor){
        const breast=ease(t/.17)*(1-p.tail);
        p.ry*=1-breast*(swift?.34:king?.22:.13);
        p.cy+=breast*.018;
      }
      if(j<front&&bird.id!==245){
        const bill=ease(1-j/front);
        p.ry*=1-.16*bill;
        p.rz*=1-.21*bill;
      }
    }
    // Measure proportions in the individual source, not the category icon.
    const compact=clamp((head-.14)*.56+(.86-h)*.075,-.09,.09);
    const span=(scythe?1.26:swift?1.06:raptor?(osprey?1.48:hawk?1.17:1.34):
      owl?1.02:king?.64:duck?.79:(falcon||wader||model===17)?.9:longTail?.56:.76)*(raptor?1:1+compact);
    const chord=(raptor?(osprey?.356:hawk?.392:.43):owl?.47:broad?.42:scythe?.19:swift?.23:
      king?.28:falcon||duck?.31:longTail?.24:.34)*(raptor?1:1-compact);
    const fork=bird.id===222?.23:swallow?.145:scythe?.064:swift?.103:0;
    const pos=[],uv=[],rgb=[],indices=[];
    function vertex(x,y,z,p,v,shade){
      const d=p.mid+p.radius*v;
      const u=clamp(p.x+d*p.nx);
      uv.push(right?u:1-u,1-clamp((p.y+d*p.ny)/h));
      pos.push(x,y,z);rgb.push(shade,shade,shade);
    }
    function grid(base,n,m){
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const a=base+i*(m+1)+j,b=a+m+1;
        indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
    for(let i=0;i<=rings;i++){
      const p=body[i];
      for(let j=0;j<=sides;j++){
        const a=2*PI*j/sides;
        const tip=fork?fork*(.62-abs(sin(a))):-(longTail?.052:.023)*cos(a)**2;
        vertex(p.cx+tip*p.tail,p.cy+p.ry*cos(a),p.rz*sin(a),p,-cos(a)*.965,.93+.12*cos(a));
      }
    }
    grid(0,rings,sides);
    for(const end of [0,rings*(sides+1)]){
      for(let j=1;j<sides-1;j++)indices.push(end,end+j,end+j+1);
    }
    const root=body[front+Math.round((rings-front)*(neck>.8?.49:longTail?.23:raptor?.272:.32))];
    const hinge=root.cx+.005,top=root.cy+root.ry*(raptor?.48:.4);
    const wingStart=pos.length/3,feathers=[];
    for(const side of [-1,1]){
      const base=pos.length/3;
      for(let i=0;i<=rows;i++){
        const t=i/rows;
        for(let j=0;j<=cols;j++){
          // The span runs from the scapulars toward the tip of this bird's
          // folded wing. Use wider, separated primaries on soaring birds.
          const f=j/cols,edge=j%(broad?4:2)===0?1:0;
          const distance=(longTail?.18:.26)+(longTail?.285:.43)*t+.072*f;
          const index=front+(rings-front)*distance,k=Math.floor(index);
          const p={};
          for(const key of ['x','y','nx','ny','mid','radius'])p[key]=blend(body[k][key],body[k+1][key],index-k);
          const shade=(1.02-.14*f-.07*t)*(1-edge*(.04+.3*ease((t-.26)/.6)))*
            (raptor?1-.08*ease((t-.2)/.45)*cos(PI*j):1);
          const hand=ease((t-.42)/.58);
          vertex(0,0,0,p,-.84+(.93-.27*hand)*f,shade*(1-.13*hand*f));
          const notch=broad?(edge?(raptor?.11:.061):j%2?.015:0):.021*edge;
          const taper=pointed?.39:owl?.18:.235;
          const round=(broad?.14:pointed?.035:.097)*(1-f)**4;
          const reach=span*t*(1-hand*(taper*f*f+round+notch*hand+(raptor?.055*cos(PI*f*2):0)));
          const sweep=osprey?.17*t*t-.14*sin(PI*t)**2:
            (scythe?.4:swallow?.26:pointed?.19:longTail?.12:raptor?.14:.15)*t*t-.075*sin(PI*t);
          const width=chord*(.78+.32*sin(PI*t))*(1-hand*(scythe?.85:pointed?.54:broad?.13:.39));
          // Round the wrist over several rows so even a fully flexed wing
          // has a continuous leading edge. These distances are pose invariant.
          const d=reach-.43*span,joint=.135*span;
          const outer=abs(d)<joint?(d+joint)**2/(4*joint):max(0,d);
          feathers.push({side,t,reach,outer,inner:reach-outer,x:hinge+width*(.34-f)-sweep,
            camber:.037*sin(PI*f)*sin(PI*t),twist:width*(.38-f)*t,flex:.12*f*hand});
        }
      }
      grid(base,rows,cols);
    }
    // Extended tarsi and trailing toes. Pick a solid texel on the bird's
    // own leg, even for a left-facing source or a one-channel mask.
    const legStart=pos.length/3,hip=body[front+Math.round((rings-front)*.65)];
    if(wader){
      const stride=mask?.length===96*96?1:4;
      const leg={...hip,mid:0,radius:0};
      let best=Infinity;
      for(let y=68;y<90;y++)for(let x=0;x<96;x++){
        const d=abs(x-96*bird.fx)+abs(y-80)*.7;
        if(d>=best||!(mask?.[(y*96+x+1)*stride-1]>150))continue;
        best=d;leg.x=right?(x+.5)/96:1-(x+.5)/96;leg.y=(y+.5)*h/96;
      }
      function segment(a,b,r){
        const base=pos.length/3;
        for(const [x,y,z] of [a,b])for(let i=0;i<=6;i++){
          const t=PI*i/3;
          vertex(x,y+r*cos(t),z+r*sin(t),leg,0,.72+.16*cos(t));
        }
        grid(base,1,6);
      }
      for(const s of [-1,1]){
        const joint=[head-.98,-.176,.044*s],heel=[head-1.22,-.155,.055*s];
        segment([hip.cx,hip.cy-.055,.032*s],joint,.011);
        segment(joint,heel,.008);
        for(const k of [-1,0,1])segment(heel,[heel[0]-.07+.017*abs(k),heel[1]-.011,heel[2]+.019*k],.004);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.userData.species=bird.id;
    const positions=new T.Float32BufferAttribute(pos,3);
    positions.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',positions);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(indices);
    const screen=new Float32Array(positions.count*2);
    const q=new T.Quaternion(),origin=new T.Vector3();
    function move(action){
      const {enter=1,leave=1,pull=0,tip=0,shoulder=tip,glide=0}=action;
      const spread=enter*leave*(1-.76*(action.tuck||0));
      const arm=shoulder*(raptor?.83:.94)+.096*glide+.13*pull;
      const wrist=clamp(tip*(raptor?1.16:1.32)-.23*shoulder-.46*pull+.045*glide,-1.35,1.35);
      const c1=cos(arm),s1=sin(arm),c2=cos(wrist),s2=sin(wrist);
      const extension=.17+.83*spread,fold=blend(.41,.38*pull,spread);
      const flare=action.brake??(1-leave);
      const fan=1+.66*flare+.48*abs(action.bank||0);
      for(let i=front;i<=rings;i++){
        const tail=body[i].tail;
        if(!tail)continue;
        for(let j=0;j<=sides;j++){
          const k=i*(sides+1)+j;
          positions.setY(k,pos[k*3+1]+tail*(.018*tip-.082*flare));
          positions.setZ(k,pos[k*3+2]*(1+tail*(fan-1)));
        }
      }
      if(wader){
        const angle=1.35*max(1-enter,flare),c=cos(angle),s=sin(angle);
        for(let k=legStart;k<positions.count;k++){
          const x=pos[3*k]-hip.cx,y=pos[3*k+1]-hip.cy;
          positions.setXY(k,hip.cx+x*c-y*s,hip.cy+x*s+y*c);
        }
      }
      for(let i=0;i<feathers.length;i++){
        const f=feathers[i],{inner,outer}=f;
        const x=f.x-fold*f.reach*(raptor?.76:1)+.065*shoulder*f.t-(action.sweep||0)*f.t;
        const twist=f.twist*(.15+.35*flare+.48*(tip-shoulder));
        const y=top+f.camber+extension*(s1*inner+s2*outer-f.flex*(tip-shoulder)+twist);
        const z=f.side*(root.rz*.54+extension*(c1*inner+c2*outer*(1-pull*.28)));
        positions.setXYZ(wingStart+i,x,y,z);
      }
      positions.needsUpdate=true;
    }
    return {geometry,move,q,origin,eyeY,eyeZ,head,screen,bodyScale:wader?.84:bird.latin==='Spilornis cheela'?.92:osprey?.91:1};
  }
  const basis=new T.Matrix4(),axis=new T.Vector3(),up=new T.Vector3(),across=new T.Vector3();
  const view=new T.Matrix4(),point=new T.Vector3();
  function project(r,a,camera,cam,focal,length,footX,footY,baseHeight){
    const motion=a.action||{};
    r.move(motion);
    const mix=(motion.enter??1)*(motion.leave??1);
    const heading=Math.atan2(a.dz,a.dx),pitch=motion.pitch||0;
    axis.set(cos(heading)*cos(pitch),sin(pitch),sin(heading)*cos(pitch));
    across.set(-sin(heading),0,cos(heading)).applyAxisAngle(axis,motion.bank||0);
    up.crossVectors(across,axis);
    r.q.setFromRotationMatrix(basis.makeBasis(axis,up,across));
    r.origin.set(a.x,a.y,a.z);
    // Track the centre of the head through the small arc where the two
    // eyes exchange sides. A hard sign change here makes AF jump.
    const near=clamp(point.copy(camera.position).sub(r.origin).normalize().dot(across)/.24,-1,1);
    const eye=point.set(0,r.eyeY,near*r.eyeZ);
    r.origin.addScaledVector(axis,(.5-r.head)*length);
    r.origin.y+=motion.impact==null?baseHeight*.37+.09*length:.22*length;
    if(mix<1){
      const rest=new T.Vector3(footX,footY,0).applyQuaternion(camera.quaternion);
      rest.add(new T.Vector3(a.x,a.y,a.z)).sub(eye.clone().applyQuaternion(r.q).multiplyScalar(length));
      r.origin.lerp(rest,1-mix);
    }
    return projectMesh(r,camera,cam,focal,length,0,r.eyeY,r.eyeZ*near);
  }
  function projectMesh(r,camera,cam,focal,length,ex,ey,ez){
    view.compose(r.origin,r.q,point.setScalar(length)).premultiply(camera.matrixWorldInverse);
    const m=view.elements,v=r.geometry.attributes.position.array;
    let left=Infinity,right=-Infinity,sy=Infinity,bottom=-Infinity;
    for(let i=0,j=0;i<v.length;i+=3){
      const x=v[i],y=v[i+1],z=v[i+2];
      const scale=focal/max(.015,-(m[2]*x+m[6]*y+m[10]*z+m[14]));
      const u=cam.w/2+scale*(m[0]*x+m[4]*y+m[8]*z+m[12]);
      const w=cam.h/2-scale*(m[1]*x+m[5]*y+m[9]*z+m[13]);
      r.screen[j++]=u;r.screen[j++]=w;
      left=min(left,u);right=max(right,u);sy=min(sy,w);bottom=max(bottom,w);
    }
    const sw=right-left,sh=bottom-sy;
    const eye=point.set(ex,ey,ez).applyMatrix4(view);
    const scale=focal/max(.015,-eye.z);
    return {left,sy,sw,sh,cx:(left+right)*.5,cy:(sy+bottom)*.5,depth:-eye.z,
      visible:eye.z<-.08&&right>0&&left<cam.w&&bottom>0&&sy<cam.h,
      eye:[clamp((cam.w/2+eye.x*scale-left)/sw,.001,.999),clamp((cam.h/2-eye.y*scale-sy)/sh,.001,.999)]};
  }
  function hit(b,x,y){
    if(x<b.left-4||x>b.left+b.sw+4||y<b.sy-4||y>b.sy+b.sh+4)return false;
    const dx=b.left+b.sw*b.eye[0]-x,dy=b.sy+b.sh*b.eye[1]-y;
    if(dx*dx+dy*dy<=16)return true;
    const v=b.rig.screen,ix=b.rig.geometry.index.array;
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i]*2,k=ix[i+1]*2,c=ix[i+2]*2;
      const ax=v[a]-x,ay=v[a+1]-y,bx=v[k]-x,by=v[k+1]-y,cx=v[c]-x,cy=v[c+1]-y;
      const ab=ax*by-ay*bx,bc=bx*cy-by*cx,ca=cx*ay-cy*ax;
      if((ab>=0&&bc>=0&&ca>=0||ab<=0&&bc<=0&&ca<=0)&&abs(ab+bc+ca)>.0001)return true;
    }
    return false;
  }
  // Local axes in resting body lengths. Separate bones keep the toes planted
  // as the hips compress. The head and bill share the final neck transform.
  function thrush(){
    const pos=[],uv=[],rgb=[],ix=[],bones=[];
    function joint(){
      const o=new T.Object3D();o.userData.start=pos.length/3;bones.push(o);return o;
    }
    function oval(x,y,z,w,h,d,tex,alpha=0,n=16,m=10){
      const k=pos.length/3,c=cos(alpha),s=sin(alpha);
      for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
        const a=i*PI/m,b=j*2*PI/n,u=sin(a)*cos(b),v=cos(a),l=sin(a)*sin(b);
        const dx=u*w*c-v*h*s,dy=v*h*c+u*w*s;
        pos.push(x+dx,y+dy,z+d*l);
        const [U,V,shade=1]=tex(u,v,dx,dy,l);
        uv.push(U,1-V);
        const light=(.88+.23*v+.08*abs(l))*shade;
        rgb.push(light,light,light);
        if(i<m&&j<n){
          const p=k+i*(n+1)+j;
          ix.push(p,p+1,p+n+1,p+n+1,p+1,p+n+2);
        }
      }
    }
    const skin=()=>[.594,.907,.32],black=()=>[.784,.174,.73];
    const legs=[];
    for(const s of [-1,1]){
      const foot=joint();
      for(let j=-1;j<=1;j++){
        const tip=.105-.018*abs(j);
        oval(tip*.45,.014,s*.059+j*.015,tip*.57,.008,.006,skin,-.065,9,5);
        oval(tip,.007,s*.059+j*.015,.014,.004,.004,black,-.25,8,4);
      }
      oval(-.028,.009,s*.059,.04,.006,.006,skin,0,9,5);
      const shin=joint();
      oval(0,.111,s*.059,.013,.123,.013,skin,0,10,6);
      legs.push({foot,shin});
    }
    const torso=joint();
    oval(0,0,0,.277,.161,.144,(_,v,dx,dy)=>[.619+dx*.676-dy*.18,.437-dy*.90-dx*.52,1.16]);
    for(const side of [-1,1]){
      oval(-.084,.036,side*.104,.274,.084,.048,
        (u,v)=>[.515+.225*u-.035*v,.463-.219*u-.084*v,1.19],.057);
    }
    const tail=joint();
    for(const s of [-1,0,1])oval(-.205,0,s*.032,.225,.021,.048,(u,v)=>[.462+.082*u,.553-.078*u-.02*v,.89],.016*s,12,6);
    const neck=joint();
    oval(.5,0,0,.66,.088,.083,(u,v)=>[.732+.052*u,.29-.051*v,1.12]);
    const skull=joint();skull.scale.setScalar(.84);
    oval(0,0,0,.125,.109,.105,(u,v)=>[.749+.045*u,.157-.068*v,1.18],0,30,22);
    // Taper two mandibles separately. UVs stay inside the orange bill.
    for(const s of [-1,1]){
      const first=pos.length/3;
      for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){
        const f=i/10,a=PI*j/5,h=(1-f)**.68;
        pos.push(.061+.17*f,.010+s*.011*h+.012*h*cos(a)-.013*f*f,.03*sin(a)*h);
        uv.push(.942+.019*f,.929+.005*cos(a));const light=s>0?1.14+.19*cos(a):.7;
        rgb.push(light,light,light*.9);
        if(i<10&&j<10){const k=first+i*11+j;ix.push(k,k+1,k+11,k+11,k+1,k+12)}
      }
    }
    for(const s of [-1,1]){
      oval(.03,.025,.104*s,.023,.022,.009,()=>[.928,.923,1.12]);
      oval(.03,.025,.111*s,.019,.018,.007,black);
      oval(.034,.032,.118*s,.004,.004,.002,()=>[.631,.326,150],0,7,4);
    }
    const geometry=new T.BufferGeometry(),p=new T.Float32BufferAttribute(pos,3);
    p.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',p);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geometry.setIndex(ix);
    const rig={geometry,q:new T.Quaternion(),origin:new T.Vector3(),screen:new Float32Array(p.count*2),bill:new T.Vector3()};
    const v=new T.Vector3(),vertical=new T.Vector3(0,1,0);
    rig.project=(a,camera,cam,focal,length)=>{
      const {dip,hop,heading,nurse}=a.gait;
      rig.origin.set(a.x,a.y,a.z);rig.q.setFromAxisAngle(vertical,-heading);
      const side=point.copy(camera.position).sub(rig.origin).dot(across.set(-sin(heading),0,cos(heading)))<0?-1:1;
      const bob=(a.gait.feet?.reduce((v,f)=>v+f.y,0)||0)/length;
      const angle=.62-.715*dip+.13*hop-.33*bob;
      torso.position.set(-.019+.04*dip,.343-.104*dip-.032*hop+.19*bob,0);
      torso.rotation.z=angle;
      for(let i=0;i<legs.length;i++){
        const {foot,shin}=legs[i],step=a.gait.feet?.[i];
        foot.position.set((step?.x||0)/length-.04*hop,(step?.y||0)/length+.064*hop,0);
        foot.rotation.z=-.5*hop-.29*(step?.lift||0);
        shin.position.copy(foot.position);
        // Solve from the toes up to the compressed hip, not a shared
        // pivot: the support foot stays put while the other passes it.
        const x=-.077+.064*dip-foot.position.x,y=.211-.071*dip-.04*hop-foot.position.y;
        shin.rotation.z=Math.atan2(-x,y);
        shin.scale.y=hypot(x,y)/.222;
      }
      tail.position.set(-.198,.008,0).applyQuaternion(torso.quaternion).add(torso.position);
      tail.rotation.z=angle+.07-.21*dip-.17*hop;
      skull.position.set(.157+.193*dip+.036*sin(PI*dip),.607-(nurse?.281:.401)*dip+.018*hop+.13*bob,0);
      skull.rotation.z=.03-(nurse?.827:1.126)*dip;
      // Keep the mandible on the food at full extension.
      v.set(.231,-.003,0).multiplyScalar(.16*dip).applyQuaternion(skull.quaternion);
      skull.position.add(v);
      neck.position.set(.112,.026,0).applyQuaternion(torso.quaternion).add(torso.position);
      v.copy(skull.position).sub(neck.position);
      neck.rotation.z=Math.atan2(v.y,v.x);neck.scale.x=v.length();
      for(let j=0;j<bones.length;j++){
        const o=bones[j];o.updateMatrix();
        const end=bones[j+1]?.userData.start??p.count;
        for(let i=o.userData.start;i<end;i++){
          v.fromArray(pos,i*3).applyMatrix4(o.matrix);p.setXYZ(i,v.x,v.y,v.z);
        }
      }
      p.needsUpdate=true;
      rig.bill.set(.231,-.003,0).applyMatrix4(skull.matrix).multiplyScalar(length).applyQuaternion(rig.q).add(rig.origin);
      v.set(.03,.025,.11*side).applyMatrix4(skull.matrix);
      return projectMesh(rig,camera,cam,focal,length,v.x,v.y,v.z);
    };
    return rig;
  }
  // The resting egret image includes both feet. Keep the trailing wing
  // and replace only the portion below the feathered thighs on the shoal.
  const wingEdge=v=>.661+(v-.575)*.68;
  function egretBody(u,v){return v<.575||u>wingEdge(v)&&v<.71}
  function waderBody(){
    const g=new T.BufferGeometry(),uv=[0,0,1,0,0,.575,wingEdge(.575),.575,1,.575,wingEdge(.71),.71,1,.71];
    g.setAttribute('position',new T.Float32BufferAttribute(
      uv.flatMap((u,i)=>i%2?[.5-u,0]:[u-.5]),3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv.map((u,i)=>i%2?1-u:u),2));
    g.setIndex([0,2,3,0,3,1,1,3,4,3,5,4,4,5,6]);
    return g;
  }
  function waderLegs(parent){
    // One batch, including the bent hocks and splayed yellow toes. Solve
    // in metres so the legs don't mirror or rotate with the fishing pose.
    const legs=new T.InstancedMesh(new T.CylinderGeometry(.81,1,1,8),
      new T.MeshBasicMaterial(),12);
    legs.frustumCulled=false;legs.matrixAutoUpdate=false;
    legs.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const joint=new T.Object3D(),up=new T.Vector3(0,1,0),delta=new T.Vector3();
    const hip=new T.Vector3(),heel=new T.Vector3(),foot=new T.Vector3(),toe=new T.Vector3();
    const color=new T.Color();
    for(let i=0;i<12;i++)legs.setColorAt(i,color.setHex([0x35322e,0x232423,0xb89137,0xdbaf48,0xcaa342,0xa48138][i%6]));
    let k;
    function segment(from,to,r){
      delta.subVectors(to,from);
      joint.position.lerpVectors(from,to,.5);
      joint.scale.set(r,delta.length()+r,r);
      joint.quaternion.setFromUnitVectors(up,delta.normalize());
      joint.updateMatrix();legs.setMatrixAt(k++,joint.matrix);
    }
    parent.add(legs);
    return b=>{
      k=0;
      parent.updateMatrix();legs.matrix.copy(parent.matrix).invert();
      const d=hypot(b.dx,b.dz)||1,dx=b.dx/d,dz=b.dz/d;
      for(let i=0;i<2;i++){
        const f=b.water.feet[i];
        hip.set((i?.626:.556)-.5,.5-.55,0).applyMatrix4(parent.matrix);
        foot.set(f.x,f.y,f.z);
        const bend=.045+.11*f.lift+.07*max(0,b.tilt-.1);
        heel.lerpVectors(hip,foot,.36);
        heel.x-=dx*bend;heel.z-=dz*bend;
        segment(hip,heel,.014);segment(heel,foot,.011);
        for(let j=-1;j<=2;j++){
          const reach=j===2?-.065:j?.122:.153,spread=j===2?0:j*.045;
          toe.set(foot.x+dx*reach-dz*spread,foot.y-.008-.046*f.lift,foot.z+dz*reach+dx*spread);
          segment(foot,toe,.006);
        }
      }
      legs.instanceMatrix.needsUpdate=true;
    };
  }
  // Rear perch. The body stays in world space for this landing. The face,
  // ear tufts and pupil landmarks share one neck joint and a single draw.
  function rearOwl(id){
    const tuft=id===27,vertices=[],uv=[],colour=[],indices=[];
    const crown=tuft?.902:.887,radius=tuft?.238:.244;
    const onset=tuft?.2231:.1593,faceU=tuft?.854:.865;
    const eyeX=tuft?.7173:.7484,eyeV=tuft?.175:.149;
    const quad=(k,n)=>indices.push(k,k+1,k+n+1,k+n+1,k+1,k+n+2);
    function vertex(x,y,z,u,v,shade){
      vertices.push(x,y,z);uv.push(u,1-v);colour.push(shade,shade,shade);
    }
    function shell(n,m,fn){
      const first=vertices.length/3;
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const a=PI*j/m,h=2*PI*i/n;
        fn(sin(h)*sin(a),cos(a),cos(h)*sin(a));
        if(j<m&&i<n)quad(first+j*(n+1)+i,n);
      }
    }
    const wing=(x,y)=>[.47+.157*y+.139*x,.51-.168*y+.059*x];
    const mantle=(x,y)=>[.525+.137*x+.104*y,.496-.136*y+.044*x];
    // The tail hangs behind the perch. Keep both sets of claws wrapped
    // over the branch while the bird looks behind its shoulder.
    for(const sign of [-1,1]){
      for(let j=-1;j<=1;j++){
        shell(8,6,(x,y,z)=>vertex(sign*.081+.023*j+.012*x,.012+.018*y,.039+.069*z,.62+.026*x,.887-.02*y,.56));
      }
      shell(10,7,(x,y,z)=>vertex(sign*.081+.033*x,.102+.106*y,.031+.03*z,.61+.023*x,.762-.042*y,.55));
    }
    for(let i=-2;i<=2;i++){
      shell(10,8,(x,y,z)=>vertex(i*(.032-.009*y)+.047*x,.158+.231*y,
        -.195+.128*y+.018*z+.006*i*i,...wing(x*.28,y*.8),.62+.1*y));
    }
    shell(24,16,(x,y,z)=>vertex(x*(.226+.024*y),.463+.36*y,.209*z+.065*y,
      ...mantle(x,y),.99+.18*y));
    for(const sign of [-1,1]){
      shell(20,14,(x,y,z)=>vertex(sign*(.148+.044*y+.088*x),.435+.325*y,.146*z+.127*y-.059,
        ...wing(z*.89+.22*x,y),.87+.12*y+.18*x));
    }
    const neck=vertices.length/3,pupils=[];
    // Symmetric facial disc sampled from the unobscured cheek. Duplicate
    // the rim so the mantle texture never interpolates across the pupils.
    const n=32,m=20;
    for(const front of [false,true]){
      const first=vertices.length/3;
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const h=PI*(i/n-.5),a=PI*j/m,x=sin(h)*sin(a),y=cos(a),z=cos(h)*sin(a);
        const d=front?.194*z**.69+.02*max(0,1-abs(x)*7)*max(0,1-abs(y+.29)*3):-.214*z;
        const U=faceU-abs(x)*.245,V=onset-eyeV*y;
        // Arc-length sampling at the temples avoids stretching the last
        // column of plumage into a stripe when seen in profile.
        const arc=h;
        const grain=sin(17*i+7*j)*sin(23*j-5*i);
        const nape=[(tuft?.55:.58)+.087*arc+.064*y+.009*grain,
          (tuft?.495:.436)-.097*y+.031*arc+.011*sin(5*j+i)];
        const mix=front?ease(z/.46):0;
        const plumage=[blend(nape[0],U,mix),blend(nape[1],V,mix)];
        vertex(x*radius,y*(tuft?.204:.189),d,...plumage,.91+.18*y+.14*z+.17*grain*(1-mix));
        if(j<m&&i<n)quad(first+j*(n+1)+i,n);
      }
    }
    if(tuft)for(const sign of [-1,1]){
      shell(10,8,(x,y,z)=>vertex(sign*(.163+.047*y+.052*x*(1-.74*y)),.165+.114*y,.018+.035*z*(1-.5*y),
        .572+.026*x-.044*y,.113-.056*y,.96+.18*z));
    }
    // Hooked tip ahead of the disc. Keep the source iris outside its UVs.
    shell(12,8,(x,y,z)=>vertex(.024*x*(1+.59*y),-.065+.064*y,.202+.021*z-.014*y,
      (tuft?.844:.868)+.011*x,onset+.065-.032*y,.95+.14*y));
    const ux=(faceU-eyeX)/.245;
    for(const s of [-1,1])pupils.push(new T.Vector3(s*ux*radius,0,.194*(1-ux*ux)**.345));
    const geometry=new T.BufferGeometry(),p=new T.Float32BufferAttribute(vertices,3);
    p.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',p);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colour,3));
    geometry.setIndex(indices);geometry.userData.species=id;
    const rig={geometry,q:new T.Quaternion(),origin:new T.Vector3(),screen:new Float32Array(p.count*2)};
    const rotation=new T.Quaternion(),angles=new T.Euler(),v=new T.Vector3(),neckBase=new T.Vector3();
    const toward=new T.Vector3(),axisY=new T.Vector3(0,1,0);
    let facing,landed;
    rig.project=(a,camera,cam,focal,length,look)=>{
      rig.origin.set(a.x,a.y,a.z);
      if(facing==null||a.landed!==landed){
        facing=Math.atan2(cam.x-a.x,cam.z-a.z)+PI-.36;
        landed=a.landed;
        rig.q.setFromAxisAngle(axisY,facing);
      }
      const f=look?.amount||0;
      if(look&&look.aim==null){
        const angle=Math.atan2(cam.x-a.x,cam.z-a.z)-facing;
        look.aim=clamp(Math.atan2(sin(angle),cos(angle)),-2.71,2.71);
      }
      rotation.setFromEuler(angles.set((look?.pitch||0)*f,(look?.aim||0)*f,(look?.roll||0)*f,'YXZ'));
      neckBase.set(0,crown+f*(look?.lift||0)*.21,.065-.039*f);
      for(let i=neck;i<p.count;i++){
        v.fromArray(vertices,i*3).applyQuaternion(rotation).add(neckBase);
        p.setXYZ(i,v.x,v.y,v.z);
      }
      p.needsUpdate=true;
      const frame=projectMesh(rig,camera,cam,focal,length,0,.49,0);
      frame.body=frame.eye;
      // Reject eyes behind the tangent to the skull, even with no branch
      // in front of them. Projection uses the same matrix as the mesh.
      toward.copy(camera.position).sub(rig.origin).applyAxisAngle(axisY,-facing)
        .multiplyScalar(1/length).sub(neckBase).normalize();
      const visible=[];
      for(const pupil of pupils){
        v.copy(pupil).applyQuaternion(rotation);
        if(v.dot(toward)<.32*v.length())continue;
        v.add(neckBase).applyMatrix4(view);
        const s=focal/max(.015,-v.z);
        visible.push([(cam.w/2+s*v.x-frame.left)/frame.sw,(cam.h/2-s*v.y-frame.sy)/frame.sh]);
      }
      frame.pair=visible.sort((a,b)=>a[0]-b[0]);
      frame.eye=visible[0]||frame.body;frame.bodyFocus=!visible.length;
      return frame;
    };
    return rig;
  }
  // Resting birds use the same plumage as flight. The turned skull is
  // projected back onto the focal plane, so a twig between the bird and
  // camera still occludes the face. Coordinates are in image widths.
  // Measured pupil centres on the two owl portraits that show both eyes.
  // Never synthesize a second AF point for a one-eyed side profile.
  const otherPupil=id=>id===27?[512/566,165/753]:id===28?[565/620,115/722]:null;
  function headRig(id,eye,aspect,face){
    const [ex,ey]=eye,other=otherPupil(id),disc=!!other;
    const radius=disc?.22:clamp(ey*aspect*.91,.071,.173);
    const cx=disc?.708:ex-face*radius*.29;
    // Skull cross sections (u, depth). The two three-quarter views have
    // a visible far eye. Rotate the cheek, bill and far brow together.
    const section=disc?[[0,0],[.44,0],[.53,.101],[.623,.174],[ex,.199],
      [.792,.207],[.822,.205],[.855,.178],[.875,.15],[other[0],id===27?.094:.083],[.936,.041],[1,0]]:
      [0,ex-radius*2,ex-radius,ex,ex+radius,ex+radius*2,1]
        .filter((x,i)=>i===0||i===6||x>0&&x<1)
        .map(x=>[x,radius*max(0,1-((x-cx)/(1.8*radius))**2)]);
    const n=section.length,throat=disc?ey+.264:min(.65,ey+1.52*radius/aspect);
    const rows=[0,ey*.58,ey,...[.2,.4,.6,.8,1].map(f=>blend(ey,throat,f)),1];
    const pos=new Float32Array(n*rows.length*3),uv=[],indices=[];
    const anchor=2*n+section.findIndex(([x])=>x===ex);
    for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
      uv.push(section[i][0],1-rows[j]);
      const k=j*n+i;
      if(i&&j)indices.push(k-n-1,k-1,k-n,k-n,k-1,k);
    }
    const eyeOut=[ex,ey],far=other?.slice();
    const farAnchor=disc?2*n+section.findIndex(([x])=>x===other[0]):0;
    function project(yaw,pitch,roll,lift){
      const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll);
      let k=0;
      for(const v of rows){
        const f=ease((throat-v)/(throat-ey)*(disc?2.15:1.23));
        for(const [u,depth] of section){
          const x=u-cx,y=(v-ey)*aspect;
          // Ear tufts sit above the curved face. The short bill projects
          // in front of it and rotates as a unit down to the tip.
          const bill=disc?ease((v-ey-.02)/.075)*ease((u-.78)/.045)*ease((.936-u)/.058):0;
          const cheek=disc?blend(.116,depth,ease(v/ey)):depth;
          const z=blend(cheek,.187,bill);
          const w=f*(disc?1:ease(2.25-abs(x)/radius));
          const side=x*cy-sy*z,down=y*cp+sp*(x*sy+z*cy);
          pos[k++]=u-.5+w*(side*cr-down*sr-x);
          pos[k++]=.5-v-w*(side*sr+down*cr-y-lift)/aspect;
          k++;
        }
      }
      eyeOut[0]=pos[anchor*3]+.5;eyeOut[1]=.5-pos[anchor*3+1];
      if(far){
        // Interpolate on the same meridian as the second pupil, just
        // above the main eye row. Its parallax differs from the near eye.
        const k=farAnchor*3,f=(ey-other[1])/(ey-rows[1]);
        far[0]=.5+blend(pos[k],pos[k-3*n],f);
        far[1]=.5-blend(pos[k+1],pos[k-3*n+1],f);
      }
    }
    // Recover texture coordinates from exactly the triangle hit in the
    // viewfinder. No readback, extra draw or second silhouette at the bill.
    function source(u,v){
      if(v>throat)return [u,v];
      for(let i=0;i<indices.length;i+=3){
        const a=indices[i],b=indices[i+1],c=indices[i+2],x=pos[a*3],y=pos[a*3+1];
        const bx=pos[b*3]-x,by=pos[b*3+1]-y,cx=pos[c*3]-x,cy=pos[c*3+1]-y;
        const dx=u-.5-x,dy=.5-v-y,det=bx*cy-by*cx;
        const s=(dx*cy-dy*cx)/det,t=(dy*bx-dx*by)/det;
        if(s>=-1e-6&&t>=-1e-6&&s+t<=1.000001){
          const interp=k=>(1-s-t)*uv[a*2+k]+s*uv[b*2+k]+t*uv[c*2+k];
          return [interp(0),1-interp(1)];
        }
      }
      return [-1,-1];
    }
    return {project,source,eye:eyeOut,far,pos,uv,indices,radius,edge:n-1};
  }

  // One decision per encounter or quiet interval, independent of FPS,
  // autofocus retries and the second pass used for full-size photos.
  function attention(random=Math.random){
    const nearby=new Map();
    function look(key,id,a,t,cam,eye,aspect,face,owl,screened,eyeHeight){
      const dx=cam.x-a.x,dz=cam.z-a.z,dy=a.y+eyeHeight-cam.y;
      const distance=hypot(dx,dy,dz),limit=owl?12:8.8;
      if(distance>=limit||a.mode!=='rest'||a.feeding||a.tilt||a.trunk||a.water||a.gait||a.action){
        nearby.delete(key);return null;
      }
      let s=nearby.get(key);
      if(!s||s.id!==id||s.rear!==a.rear||s.landed!==a.landed||t<s.last||t-s.last>.75){
        s={id,rear:a.rear,landed:a.landed,last:t,next:t+.17+.35*random(),end:-1};
        nearby.set(key,s);
      }
      s.last=t;
      if(t>=s.next){
        const chance=(owl?.76:.49)*ease((limit-distance)/3);
        s.next=t+(distance>limit-2 ? .85+random() : (owl?4.8:3.2)+random()*4);
        if(random()>=chance||screened(a.x,a.z))return null;
        s.start=t;s.turn=(a.rear?.49:owl?.21:.12)+random()*.11;
        s.hold=(owl?.66:.28)+random()*(owl?1.02:.52);
        s.release=s.start+s.turn+s.hold;
        s.end=s.release+s.turn*1.54;
        s.next=max(s.next,s.end+1.4);
        const peek=random()<.26;
        s.yaw=face*((id===27||id===28)?.49:owl?.32:.23)*(peek?.41:.84+.16*random());
        s.roll=face*(random()-.5)*(owl?.105:.24);
        s.pitch=clamp(Math.atan2(dy,hypot(dx,dz)),-.24,.24)*(owl?.48:.44);
        s.lift=peek?.16:random()*.065;
        if(a.rear)s.neck={pitch:s.pitch,roll:s.roll,lift:s.lift};
        else s.rig??=headRig(id,eye,aspect,face);
      }
      if(!(t>s.start&&t<s.end))return null;
      const amount=ease((t-s.start)/s.turn)*ease((s.end-t)/(s.end-s.release))*ease((limit-distance)/1.5);
      const settle=ease((t-s.start-s.turn-.1)/.24);
      if(a.rear){
        s.neck.amount=amount;
        return s.neck;
      }
      s.rig.project(s.yaw*amount,s.pitch*amount,s.roll*amount*(1-.49*settle),
        s.lift*s.rig.radius*amount*(1-.33*settle));
      return s.rig;
    }
    return {look,clear:()=>nearby.clear(),forget:key=>nearby.delete(key)};
  }
  // Allocate only on a real glance. Once still, restore the original
  // four corners with a six-index draw, reusing the same GPU buffers.
  function poseHead(mesh,rig){
    const g=mesh.geometry;
    if(!rig&&!g.userData.head)return;
    if(!g.userData.head||rig&&g.userData.head!==rig){
      const next=new T.BufferGeometry(),last=rig.pos.length/3-1;
      const edge=rig.edge;
      next.setAttribute('position',new T.BufferAttribute(rig.pos.slice(),3).setUsage(T.DynamicDrawUsage));
      next.setAttribute('uv',new T.Float32BufferAttribute(rig.uv,2));
      next.setIndex([0,last-edge,edge,edge,last-edge,last,...rig.indices]);
      next.userData.head=rig;
      next.boundingSphere=new T.Sphere(new T.Vector3(),1);
      mesh.geometry=next;g.dispose();
    }
    const geo=mesh.geometry,p=geo.attributes.position;
    if(rig){
      p.array.set(rig.pos);geo.setDrawRange(6,rig.indices.length);
    }else{
      if(geo.drawRange.count===6)return;
      const uv=geo.attributes.uv;
      for(let i=0;i<p.count;i++)p.setXYZ(i,uv.getX(i)-.5,uv.getY(i)-.5,0);
      geo.setDrawRange(0,6);
    }
    p.needsUpdate=true;
  }
  return {rearOwl,otherPupil,attention,poseHead,make,project,hit,thrush,egretBody,waderBody,waderLegs};
})();
