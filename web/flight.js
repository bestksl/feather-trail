// Flying birds are solid in world space. The two sides of the body share
// the *same individual's* plumage, including its eye, bill and folded wing.
const BirdFlight=(()=>{
  const T=THREE,{sin,cos,PI,hypot,min,max,abs}=Math;
  const clamp=(x,a=0,b=1)=>max(a,min(x,b));
  const blend=(a,b,t)=>a+(b-a)*t;
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  // Canonical source space faces right, y down, measured in image widths.
  // Walk the opaque section nearest the spine, excluding disconnected feet.
  function profile(image,mask,eye,right,neck,longTail,rings){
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
    if(!first)return profile(image,null,eye,right,neck,longTail,rings);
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
    // The two harbour species share the aerodynamic profile, not their
    // size or plumage. Roughly half the ordinary vertex budget per gull.
    const gull=bird.id===136||bird.id===138,largeGull=bird.id===138;
    const rings=gull?36:56,sides=gull?12:16,rows=gull?14:20,cols=gull?14:24;
    const falcon=bird.latin?.startsWith('Falco ');
    const raptor=model===30&&!falcon,swift=model===31||model===32||/燕鸥$/.test(bird.name);
    const wader=/(鹭|鹳|鹤|鳽|彩鹮|长脚鹬|反嘴鹬|塍鹬|脚鹬|泽鹬|杓鹬)$/.test(bird.name);
    const heron=/(鹭|鳽)$/.test(bird.name);
    const neck=heron?.4:model===17||model===24||bird.latin?.startsWith('Anser ')?1:wader?.61:0;
    const longTail=[1,5,19,23].includes(model)||bird.latin?.startsWith('Motacilla ');
    const {sections:body,front,h,head,eyeY,eyeZ}=profile(image,mask,eye,right,neck,longTail,rings);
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
    const pointed=swift||falcon||king||duck||gull;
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
      if(gull&&j>front){
        p.ry*=1-.18*ease(t/.23)*(1-p.tail);
        p.rz*=1+.34*p.tail;
      }
      if(j<front&&bird.id!==245){
        const bill=ease(1-j/front);
        p.ry*=1-.16*bill;
        p.rz*=1-.21*bill;
      }
    }
    // Measure proportions in the individual source, not the category icon.
    const compact=clamp((head-.14)*.56+(.86-h)*.075,-.09,.09);
    // Half span in bill-to-tail lengths. The wrist turns forward and the
    // outer hand sweeps back in the characteristic shallow gull arc.
    const span=gull?(largeGull?1.18:1.29):(scythe?1.26:swift?1.06:raptor?(osprey?1.48:hawk?1.17:1.34):
      owl?1.02:king?.64:duck?.79:(falcon||wader||model===17)?.9:longTail?.56:.76)*(raptor?1:1+compact);
    const chord=gull?(largeGull?.38:.339):(raptor?(osprey?.356:hawk?.392:.43):owl?.47:broad?.42:scythe?.19:swift?.23:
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
        const tip=gull?.037*sin(a)**2:fork?fork*(.62-abs(sin(a))):-(longTail?.052:.023)*cos(a)**2;
        vertex(p.cx+tip*p.tail,p.cy+p.ry*cos(a),p.rz*sin(a),p,-cos(a)*.965,.93+.12*cos(a));
        // The dark tip of the folded wing printed over the tail belongs
        // on the outstretched hand. Sample the pale underside here.
        if(gull&&i>front){
          const tail=ease(((i-front)/(rings-front)-.43)/.28);
          uv[uv.length-2]=blend(uv[uv.length-2],.758+.019*sin(a),tail);
          uv[uv.length-1]=blend(uv[uv.length-1],.47+.024*cos(a),tail);
        }
      }
    }
    grid(0,rings,sides);
    for(const end of [0,rings*(sides+1)]){
      for(let j=1;j<sides-1;j++)indices.push(end,end+j,end+j+1);
    }
    const root=body[front+Math.round((rings-front)*(neck>.8?.49:longTail?.23:raptor?.272:.32))];
    const hinge=root.cx+(gull?-.04:.005),top=root.cy+root.ry*(raptor?.48:.4);
    const wingStart=pos.length/3,feathers=[];
    // Left and right use the same source, joints and feather motion. Store
    // each sample once, retaining separate vertices and triangle ordering.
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
        if(gull){
          // Sample the mantle inside the folded plate. A pale leading edge
          // meets black outer primaries with small white terminal mirrors.
          const cap=ease((t-(largeGull?.69:.735)+.11*f)/.15);
          const mirror=t>.97&&j%4===1?1:0;
          const dark=cap*(1-mirror)*(largeGull?1:ease(f/.26));
          const light=blend(1.08+.13*(1-f)-.12*t,largeGull?.034:.055,dark)*(edge?.92:1);
          uv[uv.length-2]=.71-.404*t-.029*f;
          uv[uv.length-1]=1-(.344+.189*t+.067*t*t+(.23-.174*t)*f);
          rgb.fill(light,rgb.length-3);
        }
        const notch=broad?(edge?(raptor?.11:.061):j%2?.015:0):.021*edge;
        const taper=gull?.096:pointed?.39:owl?.18:.235;
        const round=(broad?.14:pointed?.035:.097)*(1-f)**4;
        const reach=span*t*(1-hand*(taper*f*f+round+notch*hand+(raptor?.055*cos(PI*f*2):0)));
        const sweep=gull?.235*t*t-.099*sin(PI*t):osprey?.17*t*t-.14*sin(PI*t)**2:
          (scythe?.4:swallow?.26:pointed?.19:longTail?.12:raptor?.14:.15)*t*t-.075*sin(PI*t);
        const width=chord*(.78+.32*sin(PI*t))*(1-hand*(scythe?.85:gull?.85:pointed?.54:broad?.13:.39));
        // Round the wrist over several rows so even a fully flexed wing
        // has a continuous leading edge. These distances are pose invariant.
        const d=reach-.43*span,joint=.135*span;
        const outer=abs(d)<joint?(d+joint)**2/(4*joint):max(0,d);
        feathers.push({t,reach,outer,inner:reach-outer,x:hinge+width*(.34-f)-sweep,
          camber:.037*sin(PI*f)*sin(PI*t),twist:width*(.38-f)*t,flex:.12*f*hand});
      }
    }
    grid(wingStart,rows,cols);
    const opposite=wingStart+feathers.length;
    for(let i=wingStart;i<opposite;i++){
      pos.push(0,0,0);
      uv.push(uv[2*i],uv[2*i+1]);
      rgb.push(rgb[3*i],rgb[3*i+1],rgb[3*i+2]);
    }
    grid(opposite,rows,cols);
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
      const spread=action.spread??enter*leave*(1-.76*(action.tuck||0));
      const arm=gull?.68*shoulder+.146*glide+.095*pull:shoulder*(raptor?.83:.94)+.096*glide+.13*pull;
      const wrist=gull?clamp(1.03*tip-.18*shoulder-.39*pull-.112*glide,-1.14,1.13):clamp(tip*(raptor?1.16:1.32)-.23*shoulder-.46*pull+.045*glide,-1.35,1.35);
      const c1=cos(arm),s1=sin(arm),c2=cos(wrist),s2=sin(wrist);
      const extension=.17+.83*spread,fold=blend(.41,.38*pull,spread);
      const flare=action.brake??(1-leave);
      const fan=1+.66*flare+.48*abs(action.bank||0);
      const rudder=gull?.078*clamp(action.bank||0,-.72,.72):0;
      const tailY=.018*tip-.082*flare+(gull?.034*(action.pitch||0):0);
      for(let i=front;i<=rings;i++){
        const tail=body[i].tail;
        if(!tail)continue;
        for(let j=0;j<=sides;j++){
          const k=i*(sides+1)+j;
          positions.setY(k,pos[k*3+1]+tail*tailY);
          positions.setZ(k,pos[k*3+2]*(1+tail*(fan-1))+rudder*tail);
        }
      }
      if(wader){
        const angle=1.35*max(1-enter,flare),c=cos(angle),s=sin(angle);
        for(let k=legStart;k<positions.count;k++){
          const x=pos[3*k]-hip.cx,y=pos[3*k+1]-hip.cy;
          positions.setXY(k,hip.cx+x*c-y*s,hip.cy+x*s+y*c);
        }
      }
      const twistScale=.15+.35*flare+.48*(tip-shoulder),sweep=action.sweep||0;
      for(let i=0;i<feathers.length;i++){
        const f=feathers[i],{inner,outer}=f;
        const x=f.x-fold*f.reach*(raptor?.76:1)+.065*shoulder*f.t-sweep*f.t;
        const twist=f.twist*twistScale;
        const y=top+f.camber+extension*(s1*inner+s2*outer-f.flex*(tip-shoulder)+twist);
        const z=root.rz*.54+extension*(c1*inner+c2*outer*(1-pull*.28));
        positions.setXYZ(wingStart+i,x,y,-z);
        positions.setXYZ(opposite+i,x,y,z);
      }
      positions.needsUpdate=true;
    }
    const bill=body[Math.round(front*.27)];
    return {geometry,move,q,origin,eyeY,eyeZ,head,bill,screen,bodyScale:wader?.84:bird.latin==='Spilornis cheela'?.92:osprey?.91:1};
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
    if(!motion.plunge)r.origin.y+=motion.impact==null?baseHeight*.37+.09*length:.22*length;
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
  // Folded-wing profile rings in the native plumage plate, normalized to 370
  // pixels wide and facing right. Axes are hip, cheek, pupil and bill tip.
  // Only the landmarks are shared; every bird uses its own texture and scale.
  const forageProfiles={
    4:{height:341,hip:[215,216],foot:300,knee:20,pivot:37,pitch:.99,cheek:[277,65],eye:[290,53,52],bill:[366,65],probe:1.25,
      body:[[69,218,254],[95,164,240],[125,131,238],[165,89,255],[195,67,261],[225,66,257],[255,75,245],[285,89,224],[315,90,194],[331,116,164],[340,143,150]],
      tail:[[6,285,292],[25,262,297],[45,243,282],[75,206,252],[105,162,236],[138,155,226]],
      head:[[200,62,86],[215,40,102],[235,20,113],[255,9,123],[275,5,126],[291,5,127],[307,8,123],[325,22,113],[337,37,83],[344,49,72],[355,56,69],[366,64,66]]},
    9:{height:339,hip:[184,240],foot:317,knee:18,pivot:14,pitch:.89,cheek:[237,76],eye:[247,73,42],bill:[367,96],probe:1.02,
      body:[[65,271,306],[95,229,285],[125,194,277],[155,154,279],[185,128,280],[205,100,270],[225,94,257],[255,95,230],[272,126,208],[283,155,177]],
      tail:[[5,325,330],[25,307,330],[65,271,306],[95,231,282],[135,189,272]],
      head:[[193,42,74],[201,30,104],[222,18,123],[244,23,130],[265,38,125],[275,54,104],[283,72,87],[305,75,84],[325,79,85],[345,85,90],[363,94,96],[367,95,97]],
      crest:true},
    1:{height:281,hip:[223,157],foot:258,knee:32,pivot:41,pitch:1.02,cheek:[292,35],eye:[303,30,34],bill:[366,30],probe:1.2,
      body:[[110,184,196],[135,151,190],[165,119,185],[195,96,190],[225,69,196],[255,62,195],[285,61,181],[305,62,164],[324,82,138],[332,103,114]],
      tail:[[6,250,253],[25,236,245],[65,209,221],[105,184,198],[145,151,181],[173,135,163]],
      head:[[240,51,67],[251,30,81],[267,12,86],[287,5,87],[305,5,82],[321,10,76],[331,19,52],[342,24,36],[356,27,32],[366,29,31]]}
  };
  // The ground contact point comes from the beak, including yaw and the
  // slope a few centimetres ahead of the bird. The feet never move to solve it.
  function reachSoil(r,g,head,tip,unit){
    if(g.dip<=.54)return;
    tip.applyQuaternion(head.quaternion).add(head.position).multiplyScalar(unit).applyQuaternion(r.q);
    const h=g.soil?g.soil(r.origin.x+tip.x,r.origin.z+tip.z):r.origin.y;
    head.position.y+=ease((g.dip-.54)/.46)*(h-r.origin.y-tip.y)/unit;
  }
  function forager(id,form,plateRatio){
    const f=forageProfiles[id],juvenile=form?.key==='plume432';
    const [hx,hy]=f.hip,[cx,cy]=f.cheek,[bx,by]=juvenile?[366,37]:f.bill;
    const [ex,ey,ez]=juvenile?[305,34,31]:f.eye;
    const pos=[],uv=[],rgb=[],ix=[],bones=[],k=plateRatio/370;
    function joint(){
      const b=new T.Object3D();b.userData.first=pos.length/3;bones.push(b);return b;
    }
    function ring(x,y,z,u,v,c,j,n,i){
      const a=pos.length/3;
      pos.push(x,y,z);
      uv.push(id===4?1-u/370:u/370,1-v/f.height);
      rgb.push(c,c,c);
      if(i){const d=j===0?n-1:-1;ix.push(a-n,a-n+d,a,a,a-n+d,a+d)}
    }
    function shell(rows,ox,oy,width,n){
      const b=joint();
      for(let i=0;i<rows.length;i++){
        const [x,top,bottom]=rows[i],r=(bottom-top)/2;
        for(let j=0;j<n;j++){
          const a=j*2*PI/n,y=top+r*(1-cos(a));
          ring(x-ox,oy-y,r*sin(a)*width,x,y,.94+.14*cos(a)+.08*abs(sin(a)),j,n,i);
        }
      }
      return b;
    }
    // A four-sided tapered link is enough for toes and shanks even in macro.
    function link(x,y,z,r,c){
      const b=joint();
      for(let i=0;i<=1;i++)for(let j=0;j<4;j++){
        const angle=j*PI/2,rad=r*(1-.32*i);
        ring(i*x,i*y+rad*cos(angle),z+rad*sin(angle),hx,hy-14,c*(1+.18*cos(angle)),j,4,i);
      }
      return b;
    }
    const legs=[-1,1].map(s=>{
      const z=s*19,shade=(id===1?.21:id===4?.74:.58);
      return {z,lower:link(1,0,0,4.1,shade),upper:link(1,0,0,6.4,.65),
        toes:[link(29,-1,-5,2.9,shade),link(34,-2,2,3,shade),link(-18,-2,0,3.2,shade)]};
    });
    const torso=shell(f.body,hx,hy,.85,12),tail=shell(f.tail,125,id===9?239:id===4?186:172,.84,8);
    const skull=shell(juvenile?[[240,53,67],[251,32,82],[267,15,87],[287,7,87],[305,7,79],[320,13,72],[329,23,54],[342,31,42],[356,34,40],[366,36,38]]:f.head,cx,cy,.92,16);
    // A fan of overlapping vanes. Read the buff bar and black tip from
    // the bird's own crest. The keel gives each vane thickness edge-on.
    const crest=f.crest&&Array.from({length:11},(_,i)=>{
      const feather=joint(),u=i/10,shade=.88+.1*sin(i*7.6);
      const shape=[[0,3],[.36,7],[.7,9],[.86,8.5],[.96,6],[1,1.3]];
      const length=80+15*sin(u*PI)+3*cos(i*3);
      for(let j=0;j<shape.length;j++){
        const [t,w]=shape[j],x=-t*length;
        for(let h=0;h<4;h++){
          const y=[-w,.4,w,0][h],z=[0,2,0,-2][h];
          ring(x,y+t*t*3,z,223-77*t,49-9*t-y*.65,shade+(h===1?.14:.03),h,4,j);
        }
      }
      return feather;
    });
    const geometry=new T.BufferGeometry(),p=new T.Float32BufferAttribute(pos,3);
    p.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',p);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geometry.setIndex(ix);
    const rig={geometry,q:new T.Quaternion(),origin:new T.Vector3(),screen:new Float32Array(p.count*2),bill:new T.Vector3()};
    rig.mouth=new T.Vector3();
    rig.plateUnit=k;
    const v=new T.Vector3(),vertical=new T.Vector3(0,1,0);
    const axis=new T.Vector3(1,0,0);
    function span(b,x,y,z,X,Y,Z){
      b.position.set(x,y,z);
      v.set(X-x,Y-y,Z-z);
      b.scale.x=v.length();b.quaternion.setFromUnitVectors(axis,v.normalize());
    }
    rig.project=(a,camera,cam,focal,length)=>{
      const g=a.gait,{heading,dip,hop,swallow=0,alert=0,load=0,husk=0,scan=0}=g;
      const unit=k*length;
      rig.origin.set(a.x,a.y-(g.clearance||0),a.z);rig.q.setFromAxisAngle(vertical,-heading);
      const side=point.copy(camera.position).sub(rig.origin).dot(across.set(-sin(heading),0,cos(heading)))<0?-1:1;
      const bob=(g.feet?.[0].lift||0)+(g.feet?.[1].lift||0);
      const hipY=f.foot-hy-f.knee*dip-16*hop+7*bob+5*alert-13*load;
      for(let i=0;i<2;i++){
        const foot=g.feet?.[i],leg=legs[i];
        const pivot=foot?.pivot||0,X=foot?foot.x/unit:(i-.5)*35;
        const x=pivot?X*cos(pivot)-leg.z*sin(pivot):X;
        const z=pivot?X*sin(pivot)+leg.z*cos(pivot):leg.z;
        let y=(foot?.y||0)/unit+4+hop*19;
        if(foot?.pivot!=null&&g.soil){
          const c=cos(heading),s=sin(heading);
          // Sample height at the planted toe, including the lateral
          // displacement as the other ankle passes it on a bank.
          const h=g.soil(a.x+(x*c-z*s)*unit,a.z+(x*s+z*c)*unit);
          y=4+(h-rig.origin.y+.014*foot.lift)/unit;
        }
        const ankleX=x*.6-18-16*dip,ankleY=y+.51*(hipY-y),ankleZ=(z+leg.z)*.5;
        for(const toe of leg.toes){toe.position.set(x,y,z);toe.rotation.set(0,-pivot,-.39*hop-.29*(foot?.lift||0))}
        span(leg.lower,x,y,z,ankleX,ankleY,ankleZ);
        span(leg.upper,ankleX,ankleY,ankleZ,8,hipY,leg.z);
      }
      // The sternum pivots around the seated hip. Tail and cheek inherit
      // this rotation; the last centimetres are neck extension, not sliding.
      // The crouch shifts the weight over the planted feet. On an incline,
      // pitch relative to the ground to keep breast and tail clear of it.
      const reach=length*.4;
      const slope=dip&&g.soil?clamp(Math.atan2(g.soil(a.x+reach*cos(heading),a.z+reach*sin(heading))-rig.origin.y,reach),-.3,.3):0;
      torso.rotation.z=(slope-f.pitch)*dip+.097*swallow+.088*hop-.045*bob+.06*alert;
      torso.position.set(-f.pivot,0,0).applyQuaternion(torso.quaternion);
      torso.position.x+=f.pivot*(1-dip);torso.position.y+=hipY;
      tail.position.set(125-hx,hy-(id===9?239:id===4?186:172),0).applyQuaternion(torso.quaternion).add(torso.position);
      tail.rotation.z=torso.rotation.z-.13*dip-.18*(a.action?.tail||0)+.21*load;
      skull.position.set(cx-hx,hy-cy,0).applyQuaternion(torso.quaternion).add(torso.position);
      skull.position.x+=6*bob+11*(g.inspect||0);skull.position.y+=7*swallow-18*(g.inspect||0);
      // These rotations also drive the pupil, bill and food contact below.
      skull.rotation.set(.1*scan,.32*scan,(slope-f.probe)*dip+.34*swallow+.18*alert-.06*bob-.12*husk-.11*load-.23*(g.inspect||0)+.09*(g.shake||0));
      reachSoil(rig,g,skull,v.set(bx-cx,cy-by,0),unit);
      if(crest){
        for(let j=0;j<crest.length;j++){
          const vane=crest[j],u=j/10;
          const lift=clamp((a.action?.crest||0)+(g.fanLag||0)*(u-.5)*3.8);
          const angle=-.07+.67*u+lift*(.25+1.25*u);
          vane.position.set(221+27*u-cx,cy-52,3*sin(7*j)).applyQuaternion(skull.quaternion).add(skull.position);
          // Start from a fresh orientation even on repeated shutter reads.
          vane.quaternion.setFromAxisAngle(v.set(0,0,1),-angle).premultiply(skull.quaternion);
        }
      }
      for(let j=0;j<bones.length;j++){
        const o=bones[j];o.updateMatrix();
        const end=bones[j+1]?.userData.first??p.count;
        for(let i=o.userData.first;i<end;i++){
          v.fromArray(pos,i*3).applyMatrix4(o.matrix);p.setXYZ(i,v.x*k,v.y*k,v.z*k);
        }
      }
      p.needsUpdate=true;
      if(g.midge!=null){
        // Predict the stop on the same slope and with the same bird size
        // as the eventual full probe, independently of the current dip.
        const grade=g.soil?clamp(Math.atan2(g.soil(a.x+reach*cos(heading),a.z+reach*sin(heading))-rig.origin.y,reach),-.3,.3):0;
        const theta=grade-f.pitch,beta=grade-f.probe;
        const x=((cx-hx-f.pivot)*cos(theta)-(hy-cy)*sin(theta)+(bx-cx)*cos(beta)-(cy-by)*sin(beta))*k;
        const ground=g.soil?g.soil(a.x+x*length*cos(heading),a.z+x*length*sin(heading)):rig.origin.y;
        (rig.target??=new T.Vector3()).set(x,(ground-rig.origin.y)/length,0);
      }
      rig.mouth.set((bx-cx)*.45,(cy-by)*.45,0).applyMatrix4(skull.matrix).multiplyScalar(k);
      rig.bill.set(bx-cx,cy-by,0).applyMatrix4(skull.matrix).multiplyScalar(unit).applyQuaternion(rig.q).add(rig.origin);
      v.set(ex-cx,cy-ey,ez*side).applyMatrix4(skull.matrix).multiplyScalar(k);
      return projectMesh(rig,camera,cam,focal,length,v.x,v.y,v.z);
    };
    return rig;
  }
  // Local axes in resting body lengths. Separate bones keep the toes planted
  // as the hips compress. The head and bill share the final neck transform.
  function thrush(form){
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
    // Alternate blackbirds keep the same articulated gait. Sample the
    // head and bill relative to that bird's eye, not the male's orange bill.
    const skin=()=>form?[.60,.51,.42]:[.594,.907,.32];
    const black=()=>form?[...form.eye,.58]:[.784,.174,.73];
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
      const thigh=joint();
      oval(0,.056,s*.059,.018,.07,.017,skin,0,8,4);
      legs.push({foot,shin,thigh});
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
    const lower=pos.length/3;
    for(const s of [-1,1]){
      const first=pos.length/3;
      for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){
        const f=i/10,a=PI*j/5,h=(1-f)**.68;
        pos.push(.061+.17*f,.010+s*.011*h+.012*h*cos(a)-.013*f*f,.03*sin(a)*h);
        if(form)uv.push(form.eye[0]+.055+.025*f,1-form.eye[1]-.014+.004*cos(a));
        else uv.push(.942+.019*f,.929+.005*cos(a));
        const light=s>0?1.14+.19*cos(a):.7;
        rgb.push(light,light,light*.9);
        if(i<10&&j<10){const k=first+i*11+j;ix.push(k,k+1,k+11,k+11,k+1,k+12)}
      }
    }
    for(const s of [-1,1]){
      oval(.03,.025,.104*s,.023,.022,.009,()=>form?[.74,.20,1.3]:[.928,.923,1.12]);
      oval(.03,.025,.111*s,.019,.018,.007,black);
      oval(.034,.032,.118*s,.004,.004,.002,()=>[.631,.326,150],0,7,4);
    }
    const geometry=new T.BufferGeometry(),p=new T.Float32BufferAttribute(pos,3);
    p.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',p);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geometry.setIndex(ix);
    const rig={geometry,q:new T.Quaternion(),origin:new T.Vector3(),screen:new Float32Array(p.count*2),bill:new T.Vector3()};
    rig.mouth=new T.Vector3();
    const v=new T.Vector3(),vertical=new T.Vector3(0,1,0);
    rig.project=(a,camera,cam,focal,length)=>{
      const {dip,hop,heading,nurse,swallow=0}=a.gait;
      rig.origin.set(a.x,a.y-(a.gait.clearance||0),a.z);rig.q.setFromAxisAngle(vertical,-heading);
      const side=point.copy(camera.position).sub(rig.origin).dot(across.set(-sin(heading),0,cos(heading)))<0?-1:1;
      const bob=(a.gait.feet?.reduce((v,f)=>v+f.y,0)||0)/length;
      const angle=.62-(nurse?.715:1.01)*dip+.13*hop-.33*bob+.09*swallow;
      torso.position.set(-.019+.04*dip,.343-.104*dip-.032*hop+.19*bob,0);
      torso.rotation.z=angle;
      if(!nurse)torso.position.set(.073,.051,0).applyQuaternion(torso.quaternion)
        .add(v.set(-.049+.014*dip,.259-.062*dip-.032*hop+.19*bob,0));
      for(let i=0;i<legs.length;i++){
        const {foot,shin,thigh}=legs[i],step=a.gait.feet?.[i];
        foot.position.set((step?.x||0)/length-.04*hop,(step?.y||0)/length+.064*hop,0);
        foot.rotation.z=-.5*hop-.29*(step?.lift||0);
        shin.position.copy(foot.position);
        // Solve from the toes up to the compressed hip, not a shared
        // pivot: the support foot stays put while the other passes it.
        const x=-.077+.064*dip-foot.position.x,y=.211-.071*dip-.04*hop-foot.position.y;
        // Fold each hock back as the hip descends. Keep the original
        // nest stance intact when reaching out to feed the chicks.
        const hockX=nurse?x:x*.68-.036*dip,hockY=nurse?y:y*.68;
        shin.rotation.z=Math.atan2(-hockX,hockY);
        shin.scale.y=hypot(hockX,hockY)/.222;
        thigh.position.copy(foot.position).add(v.set(hockX,hockY,0));
        const upperX=x-hockX+.036,upperY=y-hockY+.047;
        thigh.rotation.z=Math.atan2(-upperX,upperY);
        thigh.scale.setScalar(nurse?0:1);thigh.scale.y=nurse?0:hypot(upperX,upperY)/.112;
      }
      tail.position.set(-.198,.008,0).applyQuaternion(torso.quaternion).add(torso.position);
      const pull=a.gait.pull||0;
      tail.rotation.z=angle+.07-.21*dip-.17*hop+.17*pull;
      skull.position.set(.157+.193*dip+.036*sin(PI*dip),.607-(nurse?.281:.401)*dip+.018*hop+.13*bob,0);
      // Listen with one side of the head, then rake backwards with the
      // bill. The eye and beak below are sampled from this same bone.
      const {cock=0,flick=0}=a.gait;
      skull.rotation.set(.41*cock,.22*cock-.29*flick,.03-(nurse?.827:1.126)*dip-.18*abs(cock)+.12*flick);
      // Keep the cheek ahead of the breast when pulling back a leaf.
      skull.position.x-=.041*flick;skull.position.y-=.064*abs(cock)+.076*flick;
      // Keep the mandible on the food at full extension.
      v.set(.231,-.003,0).multiplyScalar(.16*dip).applyQuaternion(skull.quaternion);
      skull.position.add(v);
      if(!nurse){
        skull.position.y+=.025*swallow+.039*pull;
        skull.position.x-=.034*pull;skull.rotation.z+=.33*swallow+.13*pull;
        reachSoil(rig,a.gait,skull,v.set(.231,-.003,0).multiply(skull.scale),length);
      }
      neck.position.set(.112,.026,0).applyQuaternion(torso.quaternion).add(torso.position);
      v.copy(skull.position).sub(neck.position);
      neck.rotation.z=Math.atan2(v.y,v.x);neck.scale.x=v.length();
      for(let j=0;j<bones.length;j++){
        const o=bones[j];o.updateMatrix();
        const end=bones[j+1]?.userData.start??p.count;
        for(let i=o.userData.start;i<end;i++){
          v.fromArray(pos,i*3);
          if(i>=lower&&i<lower+121&&!nurse){
            const open=.048*pull+.155*swallow;
            v.y-=open*(v.x-.061);
          }
          v.applyMatrix4(o.matrix);p.setXYZ(i,v.x,v.y,v.z);
        }
      }
      p.needsUpdate=true;
      rig.mouth.set(.098,.006,0).applyMatrix4(skull.matrix);
      rig.bill.set(.231,-.003,0).applyMatrix4(skull.matrix).multiplyScalar(length).applyQuaternion(rig.q).add(rig.origin);
      v.set(.03,.025,.11*side).applyMatrix4(skull.matrix);
      return projectMesh(rig,camera,cam,focal,length,v.x,v.y,v.z);
    };
    return rig;
  }
  // One close-up mesh per visitor, in the same body axes as the bill.
  // Sample analytically so reframing a shot cannot move a loose hull or bug.
  function forageTrace(id){
    const points=[],colors=[],faces=[],c=new T.Color();
    function vertex(x,y,z,color){
      points.push(x,y,z);c.setHex(color);colors.push(c.r,c.g,c.b);
    }
    if(id===1){
      // Slim abdomen and a translucent-looking pair of pale swept wings.
      for(const side of [-1,1]){
        const start=points.length/3;
        vertex(.012,.001,0,0x352b20);vertex(-.019,-.001,0,0x1c1b19);
        vertex(.003,.008,.006*side,0x2b3026);vertex(.003,-.006,.006*side,0x2f291b);
        vertex(-.017,.022,.019*side,0xa7a77b);
        faces.push(start,start+1,start+2,start,start+3,start+1,start,start+2,start+3,
          start,start+4,start+2,start+2,start+4,start+1);
      }
    }else{
      // Raised midrib, curled halves, stem and a tapered tip.
      const husk=id===4,w=husk?.009:.054,h=husk?.019:.118;
      for(let j=0;j<=10;j++){
        const u=j/10,x=h*(2*u-1),width=w*Math.pow(sin(PI*u),.7);
        const ridge=w*(.25*sin(PI*u)+.21*u*u);
        for(let k=-2;k<=2;k++){
          const v=k/2;
          const groove=abs(v)*width*(husk?.64:.26);
          vertex(x,ridge-groove+.12*width*v*sin(6*u),v*width*(1+.17*v),
            husk?(k?0xb47933:0xffdd82):!k?0xe7b759:abs(k)===2?0x784120:j%2?0xb26831:0xbd803a);
          if(j&&k>-2){
            const i=points.length/3-1;
            faces.push(i-6,i-5,i,i-6,i,i-1);
          }
        }
      }
      if(!husk){
        vertex(-h*1.51,.009,.005,0x785028);
        faces.push(55,6,8);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(faces);
    const item=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
    item.name=id===4?'种壳':id===1?'飞虫':'卷叶';
    item.userData.pose=b=>{
      const {gait:g,length,rig}=b;
      item.visible=true;
      if(id===1){
        const age=g.midge,side=g.escape;
        // The same insect vanishes into the grip or veers away just
        // before impact. A failed strike never shows food in the mouth.
        const out=side?clamp((age+.057)/.577):0;
        const close=ease(-age/.17);
        item.position.copy(rig.target);
        item.position.x+=.14*close+.76*out;
        item.position.y+=.009+.039*close+out*(.86+.09*sin(14*out));
        item.position.z+=.07*close-side*.57*out;
        item.rotation.set(.66*sin(163*age),side*.74,.36*cos(56*age));
        item.scale.setScalar(ease((age+.17)/.05)*(1-ease((out-.70)/.30)));
      }else if(id===4){
        const u=g.shell;
        const f=forageProfiles[4],k=rig.plateUnit;
        const x=(f.bill[0]-f.hip[0])*k,y=(f.foot-f.bill[1])*k;
        item.position.set(x+.24*u,y*(1-u)+.147/length*u*(1-u),.13*u);
        item.rotation.set(4*u,2*u,-8*u);
        item.scale.setScalar(1-ease((u-.83)/.17));
      }else{
        const u=clamp(g.rake),air=4*u*(1-u);
        // A dry leaf flips backwards and sideways as the bill rakes.
        const x=.46-.31*u,z=.02+.175*u;
        const s=sin(g.heading),c=cos(g.heading);
        const soil=g.soil?g.soil(rig.origin.x+(c*x-s*z)*length,rig.origin.z+(s*x+c*z)*length):rig.origin.y;
        item.position.set(x,(soil-rig.origin.y)/length+.016+.204*air,z);
        item.rotation.set(PI*u,.53+2*u,-PI*u);
        item.scale.setScalar(ease((g.rake+.49)/.23)*(1-ease((u-.82)/.18)));
      }
    };
    return item;
  }
  // Only a close shot needs a food mesh. Work in body lengths so the
  // mouth, bill and prey retain their scale on both the live and print pass.
  function morsel(id){
    const grain=id===4,fly=id===1;
    const colour=grain?0xddad56:fly?0x363129:id===22?0xaa6650:0xd8b36d;
    const material=new T.MeshBasicMaterial({color:colour,side:T.DoubleSide});
    const geometry=new T.SphereGeometry(1,8,grain?5:10);
    const food=new T.Mesh(geometry,material);
    const attr=geometry.attributes.position,base=attr.array.slice();
    if(!grain&&!fly){
      const rgb=[],c=new T.Color();
      for(let i=0;i<attr.count;i++){
        const ring=Math.floor(i/9);
        c.setScalar(ring%2?.77:1);
        if(ring>=9)c.setRGB(.46,.28,.21);
        rgb.push(c.r,c.g,c.b);
      }
      geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geometry.boundingSphere=new T.Sphere(new T.Vector3(),.16);
      attr.setUsage(T.DynamicDrawUsage);material.vertexColors=true;
    }
    food.name=grain?'草籽':fly?'小飞虫':id===22?'蚯蚓':'幼虫';
    food.userData.hold=(bird,bite)=>{
      const {gait,rig}=bird;
      food.visible=true;
      food.position.copy(rig.bill).sub(rig.origin).multiplyScalar(1/bird.length);
      const x=food.position.x,z=food.position.z;
      const c=cos(gait.heading),s=sin(gait.heading);
      food.position.x=x*c+z*s;food.position.z=z*c-x*s;
      const size=min(1,.3+bite*9,(1-bite)*5);
      if(grain){
        food.rotation.set(.36,.46+.72*(gait.husk||0),.58);
        food.scale.set(.013,.009,.018).multiplyScalar(size);
      }else if(fly){
        food.rotation.set(.55,1.18,.36+.3*sin(24*bite));
        food.scale.set(.009,.008,.03).multiplyScalar(size);
      }else{
        // A worm bends about the point pinched by the bill. Its free ends
        // trail behind the pull, then hang down as the bird raises its head.
        const length=id===22?.102:.061,phase=10*bite;
        for(let i=0;i<base.length;i+=3){
          const u=base[i+1],f=u*u,thick=.011*(1+.12*cos(26*u));
          attr.array[i]=base[i]*thick+u*length*.58+.021*f*sin(phase+4*u);
          attr.array[i+1]=base[i+2]*thick-f*length*(.38+.36*bite)*ease(bite*4)+.01*f*sin(phase-4*u);
          attr.array[i+2]=u*length*.74;
        }
        attr.needsUpdate=true;food.scale.setScalar(size);
        if(id===9){
          const toss=clamp((bite-.54)/.34);
          food.position.y+=.07*4*toss*(1-toss);
          food.rotation.x=PI*toss;
        }
      }
      food.position.lerp(rig.mouth,ease((bite-.76)/.24));
    };
    return food;
  }
  // The resting egret image includes both feet. Keep the trailing wing
  // and replace only the portion below the feathered thighs on the shoal.
  // The breeding plate faces right and its trailing feathers are lower.
  // Use the same cut for the AF mask and the rendered silhouette.
  const plainEgret={cut:.575,tail:.71,edge:.661,slope:.68};
  const breedingEgret={cut:.612,tail:.79,edge:.616,slope:.66};
  function egretBody(u,v,right=false){
    const {cut,tail,edge,slope}=right?breedingEgret:plainEgret;
    return v<cut||v<tail&&(right?1-u:u)>edge+(v-cut)*slope;
  }
  function waderBody(right=false){
    const {cut,tail,edge,slope}=right?breedingEgret:plainEgret;
    const g=new T.BufferGeometry(),uv=[0,0,1,0,0,cut,edge,cut,1,cut,edge+(tail-cut)*slope,tail,1,tail];
    if(right)for(let i=0;i<uv.length;i+=2)uv[i]=1-uv[i];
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
      // Both the bill and the hocks must follow the *visible* profile. The
      // unscaled normal survives mirroring and the rotation of a bill strike.
      // Keep some depth in oblique views without letting the toes turn edge-on.
      const m=parent.matrix.elements,side=(parent.scale.x<0)!==!!b.egretRight?1:-1;
      const norm=hypot(m[10],m[8])||1,rx=side*m[10]/norm,rz=-side*m[8]/norm;
      const depth=clamp((b.dz*rx-b.dx*rz)/(hypot(b.dx,b.dz)||1),-.76,.76);
      const profile=Math.sqrt(1-depth*depth);
      const dx=rx*profile-rz*depth,dz=rz*profile+rx*depth;
      const size=abs(parent.scale.x)/.84*(b.egretRight?.84:1);
      for(let i=0;i<2;i++){
        const f=b.water.feet[i];
        foot.set(f.x,f.y,f.z);
        // Anchor under the feathers. Follow the planted foot's own lane,
        // rather than assigning one leg permanently to the front of the body.
        hip.set(b.egretRight?-.056:.084,b.egretRight?-.073:-.037,0).applyMatrix4(parent.matrix);
        const lane=clamp((f.z-hip.z)*dx-(f.x-hip.x)*dz,-.04*size,.04*size);
        const swing=clamp(((f.x-hip.x)*dx+(f.z-hip.z)*dz)*.21,-.035*size,.035*size);
        hip.x+=dx*swing-dz*lane;hip.z+=dz*swing+dx*lane;
        // Two links in the stride plane. Choose the rear solution for the
        // exposed joint, easing to a small flex at full extension.
        const run=(f.x-hip.x)*dx+(f.z-hip.z)*dz,drop=hip.y-f.y;
        const span=max(.001,hypot(drop,run)),upper=.178*size,lower=.233*size;
        const along=clamp(.5+(upper*upper-lower*lower)/(2*span*span),.32,.46);
        const flex=Math.sqrt(max(0,upper*upper-(span*along)**2)+(.027*size)**2);
        const back=flex*drop/span;
        heel.lerpVectors(hip,foot,along);
        heel.x-=dx*back;heel.z-=dz*back;
        heel.y=hip.y-clamp(drop*along+flex*run/span,drop*.29,drop*.63);
        segment(hip,heel,.012*size);segment(heel,foot,.0095*size);
        // The three front toes gather and point down as the foot clears
        // the water, then open before contact. The short hind toe trails.
        const fold=f.lift*(.7-.25*clamp(run/(.17*size),-1,1));
        for(let j=-1;j<=2;j++){
          const reach=(j===2?-.053:(j?.111:.139)*(1-fold*.52))*size;
          const spread=j===2?0:j*.042*size*(1-fold);
          toe.set(foot.x+dx*reach-dz*spread,foot.y-size*(.008+(j===2?.02:.085)*fold),foot.z+dz*reach+dx*spread);
          segment(foot,toe,.005*size);
        }
      }
      legs.instanceMatrix.needsUpdate=true;
    };
  }
  // Measurements in pixels on the three-view plates. Skull rows run from
  // crown to throat: height below pupils, half width, sagittal radius.
  // The atlas baker reads these same sections to unwrap the temple feathers.
  function owlProfile(id){
    return id===27?{
      eyeY:178,foot:882,size:812,eyes:[[-64,0],[63,-3]],
      skull:[[-108,0,0],[-105,38,42],[-98,71,77],[-87,100,100],[-71,124,125],
        [-54,139,143],[-34,149,156],[-15,155,163],[0,158,165],[20,160,167],[41,162,166],
        [62,162,161],[83,159,152],[98,154,142],[112,145,126],[126,124,103],[143,85,66],[155,0,0]],
      // y, left/right edges, z of spine, thickness of folded wings
      mantle:[[212,268,268,-40,0],[232,190,349,-32,60],[254,139,395,-26,98],
        [280,116,422,-20,133],[302,111,432,-14,148],[330,95,448,-7,165],
        [370,71,456,0,183],[415,55,460,4,195],[460,44,462,6,199],[510,40,457,9,202],
        [566,42,447,19,195],[625,47,434,27,183],[684,55,412,39,164],[746,64,381,56,141],
        [795,79,350,71,112],[829,93,321,86,88],[848,107,293,97,62],[862,149,237,107,26],[865,166,176,109,0]],
      tail:[[690,102,276,122,42],[783,104,269,146,36],[848,111,263,167,28],
        [901,114,252,177,20],[954,122,239,190,16],[983,141,224,194,10],[1002,165,208,197,4]]
    }:{
      eyeY:135,foot:755,size:841,eyes:[[-65,-1],[65,3]],
      skull:[[-118,0,0],[-115,39,41],[-108,70,73],[-98,93,99],[-85,113,118],
        [-67,132,139],[-47,147,156],[-23,157,166],[0,165,172],[24,169,175],[50,172,173],
        [70,171,165],[90,169,154],[106,160,143],[119,148,125],[135,117,96],[145,78,61],[150,0,0]],
      mantle:[[154,275,275,-37,0],[173,189,373,-32,64],[199,140,410,-26,112],
        [232,110,433,-19,149],[260,95,441,-12,169],[302,68,452,-7,189],
        [338,48,464,0,202],[380,39,470,4,209],[436,34,470,9,212],[491,40,464,18,206],
        [550,46,448,29,188],[614,53,419,45,161],[663,75,390,63,135],[689,88,372,75,108],
        [708,114,343,86,85],[727,137,301,103,56],[740,161,258,115,31],[745,184,211,116,0]],
      tail:[[620,122,298,131,43],[717,127,294,152,37],[781,135,278,175,26],
        [844,132,270,192,20],[918,127,266,211,17],[965,134,258,219,13],
        [989,147,244,221,9],[1004,169,225,223,5]]
    };
  }
  function rearOwl(id,airborne=false){
    const {eyeY,foot,size,eyes,skull,mantle,tail}=owlProfile(id);
    const tuft=id===27,vertices=[],uv=[],colour=[],indices=[];
    // The plates show a stretched posture. At rest the folded wings sit
    // lower, and the ruff overlaps the shoulders even at full extension.
    const crouch=tuft?.91:.94,headScale=tuft?1.115:1.09;
    // Fixed body in perch coordinates. The neck and its landmarks rotate
    // together about the head joint. One indexed mesh and one material.
    function vertex(x,y,z,u,v,light,rim=0){
      vertices.push(x/size,y/size,z/size);
      uv.push(u/1024,1-v/1024);
      // Warm shafts in the plumage, cool grazing light at the silhouette.
      colour.push(light*1.19+rim*.78,light*1.05+rim,light*.92+rim*1.32);
    }
    function surface(rows,n,fn){
      const start=vertices.length/3;
      for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
        const k=start+j*(n+1)+i;
        fn(rows[j],i/n,j,i%n);
        if(j&&i)indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
      }
    }
    // Tapered feather tips break the hard silhouette at seams. Their
    // roots and UVs stay on the same shell even when the head turns.
    function fringe(index,dx,dy,dz,w,angle=0){
      const x=vertices[index*3]*size,y=vertices[index*3+1]*size,z=vertices[index*3+2]*size;
      const u=uv[2*index]*1024,v=(1-uv[2*index+1])*1024,light=colour[index*3+1];
      const k=vertices.length/3;
      const tx=w*cos(angle),tz=-w*sin(angle);
      vertex(x-tx,y,z-tz,u-w,v,light);
      vertex(x+tx,y,z+tz,u+w,v,light);
      vertex(x+dx,y+dy,z+dz,u,v+9,light*.81);
      indices.push(k,k+1,k+2);
    }
    const centre=244;
    for(const part of [mantle,tail]){
      const body=part===mantle,start=vertices.length/3;
      surface(part,40,([y,l,r,z,d],u,j,i)=>{
        const h=u*2*PI,side=sin(h),back=cos(h),x=(l+r+(r-l)*side)/2;
        const edge=sin(i*17+j*45)*sin(j*13-i)*min(2,d*.1);
        const shoulder=body?1-ease((y-eyeY-92)/175):0;
        const ao=body?.45+.65*ease((y-eyeY-123)/110):.59+.28*ease((y-foot+32)/105);
        const rim=(1-ease(abs(back)/.46))*(.41-.22*side)*min(1,d/80);
        vertex(x-centre+edge+side*shoulder*9,(foot-y)*(y>foot?1:crouch),z+d*back-shoulder*18,
          body?x-4*side**3:x,y,ao*(.62+.37*abs(back)-.17*side),rim);
      });
      if(body)for(let j=5;j<part.length-3;j++)for(const side of [-1,1]){
        const root=start+41*j+(side>0?10:30);
        for(let i=-1;i<=1;i++)fringe(root+i,side*(3+2*sin(j*42+i)),-14+5*cos(j*9+i),4,2.2,side*PI/2);
      }
    }
    // Two feathered tarsi, each with a pair of hind toes curling around
    // the branch. The tail extends behind and below the claws.
    for(const side of [-1,1]){
      const leg=side*(tuft?67:88);
      const patch=tuft?[300,868]:[330,741];
      surface([[156,39],[78,34],[37,27],[14,21],[-6,16]],12,([y,r],u)=>{
        const h=u*2*PI;
        vertex(leg+r*sin(h),y,r*cos(h),patch[0]+9*sin(h),patch[1]-min(115,y),.58+cos(h)*.16);
      });
      for(const finger of [-1,1])for(const dir of [-1,1]){
        const path=[[0,16,14],[18,13,12],[35,7,10],[42,-1,7],[46,-11,6],[45,-21,4],[40,-32,.6]];
        surface(path,8,([z,y,r],u,j)=>{
          const a=u*2*PI,b=j*.3;
          vertex(leg+finger*(10+z*.33)+r*sin(a)+dir*z*.17,y+r*cos(a)*cos(b)-dir*3-5,dir*(z+r*cos(a)*sin(b)),
            patch[0]+sin(a)*6,patch[1]+cos(a)*4,(j<3?.84:.12)*(.8+.2*cos(a)));
        });
      }
    }
    // The folded mantle, talons and facial disc continue into the first
    // wingbeat. Only the airborne rig pays for the two feather fans.
    const wingBase=vertices.length/3,fan=[];
    if(airborne)for(const side of [-1,1]){
      const span=Array.from({length:17},(_,i)=>i/16);
      surface(span,32,(t,u,j,i)=>{
        const hand=ease((t-.46)/.54),quill=i%4===0;
        const edge=hand*(.17*(1-u)**4+.22*u*u+(quill?.056:.006));
        const r=t*(1-edge)*(tuft?1.27:1.19);
        // Banded mantle feathers on the upper arm, long barred primaries
        // tapered and slightly slotted beyond the wrist.
        const chord=(.39+.067*sin(t*PI)-.093*hand)*(.36-u);
        fan.push({side,r,wrist:max(0,r-.49),chord,sweep:.25*t*t-.091*sin(t*PI),
          camber:.053*sin(u*PI)*sin(t*PI)});
        vertex(0,0,0,244+side*(44+109*u-20*hand)-32*hand,
          301+332*t+24*u,(quill?.69:.97)*(1-.25*t)+.13*sin(i*PI/2));
      });
    }
    const neck=vertices.length/3;
    // A broad facial plane with recessed eye sockets, raised corneas and
    // a domed occiput. Feathered sides extend down over the shoulders.
    function depth(x,y,c,r){
      if(c<0)return r*c;
      const orbit=((abs(x)-64)/34)**2+(y/32)**2;
      return r*.87*c**.64-10*Math.exp(-orbit*.59)+11*Math.exp(-orbit*2.9)
        +9*Math.exp(-((x/31)**2+((y-42)/44)**2));
    }
    const crown=vertices.length/3;
    for(const rear of [0,1])surface(skull,40,([y,r,d],u,j,i)=>{
      const h=(u-.5+rear)*PI,x=sin(h)*r,c=cos(h),z=depth(x,y,c,d);
      const edge=sin(i*157+j*57)*sin(i*21-j)*ease(abs(x)/134)*min(1,r/12);
      const ruff=ease((y-50)/64)*ease((155-y)/32);
      const drape=ruff*((tuft?28:15)*c*c-9+3.2*sin(19*h)+2*cos(31*h));
      const face=rear?0:ease(c/.75)*ease((y+98)/66);
      const rim=(1-ease(abs(c)/.48))*.32+.36*ease((-y-61)/43);
      vertex(x+edge-9*sin(h)*ruff,-y-drape,z+c*ruff*17,522+492*u,146+y+rear*344,
        (1.06-.002*y+.38*face-.11*sin(h))*(1-.43*ease((y-74)/68)),rim);
    });
    for(const rear of [0,1])for(let i=0;i<40;i++){
      const h=(i/40-.5+rear)*PI,start=crown+rear*skull.length*41+i;
      const spread=4+2*sin(119*i+7);
      for(let row=11;row<=14;row++){
        const tip=spread+(row-11)*1.5;
        fringe(start+41*row,sin(h)*tip,-10-5*sin(i*29+row*5),cos(h)*tip,2.2+(row-11)*.8,h);
      }
      if(i%2)fringe(start+41*2,sin(h)*4,2+3*cos(17*i),cos(h)*4,1.6,h);
    }
    if(tuft)for(const side of [-1,1]){
      // Swept, tapered ear feathers rooted behind the brow.
      const plumes=[[-144,143,2,3],[-140,139,9,7],[-133,132,17,11],[-121,125,26,15],
        [-110,117,33,19],[-94,108,41,23],[-74,98,46,26],[-48,91,35,21]];
      const root=vertices.length/3;
      surface(plumes,14,([y,x,w,d],u,j,i)=>{
        const h=u*2*PI,k=x+w*sin(h);
        vertex(side*k,-y+side*4+sin(i*16+j)*2,27+.62*(y+90)+d*cos(h),
          272+side*(.68*x+23+.59*w*sin(h)),eyeY+y+4,1.03+.32*cos(h),.34*ease((-y-92)/46));
      });
      for(let j=1;j<5;j++)for(const i of [1,2,3,4,5,6,9,11,13]){
        fringe(root+j*15+i,side*(9+sin(i*17+j)*4),10+7*cos(91*i-j),2*cos(i*7),1.8);
      }
    }
    // Narrow, curved upper mandible standing clear of the facial disc.
    const bill=tuft?[[24,128,8,9],[42,139,16,24],[57,145,16,30],[71,148,12,31],
      [81,159,10,20],[93,165,6,11],[106,165,.6,1]]:
      [[18,129,7,15],[35,141,17,24],[48,147,18,35],[62,148,16,39],
      [75,159,12,28],[87,174,7,11],[98,171,.6,1]];
    surface(bill,16,([y,z,w,d],u)=>{
      const h=u*2*PI,shine=.47+.55*max(0,cos(h))**3-.19*sin(h);
      vertex(w*sin(h),-y,z+d*cos(h),512+(tuft?287:290)+w*sin(h)*.78,700+eyeY+y,shine*(1-.46*ease((y-64)/37)));
    });
    // Reuse the original iris markings on a curved cornea. Sample in
    // angular atlas coordinates so the edge meets the orbit in profile.
    function cornea(x,y,r){
      const k=skull.findIndex(row=>row[0]>=y),a=skull[k-1],b=skull[k],p=(y-a[0])/(b[0]-a[0]);
      const h=Math.asin(x/blend(a[1],b[1],p));
      return {u:768+492*h/PI,z:depth(x,y,cos(h),blend(a[2],b[2],p))+7*(1-r*r)};
    }
    const pupils=eyes.map(([x,y])=>{
      const radius=tuft?23:22;
      surface([0,.43,.62,.8,1],20,(r,u)=>{
        const h=u*2*PI,px=x+radius*r*sin(h),py=y+radius*r*cos(h);
        const eye=cornea(px,py,r);
        const iris=ease((r-.41)/.24)*(1-ease((r-.8)/.2));
        vertex(px,-py,eye.z,eye.u,146+py,1.34+iris*(tuft?2.45:.86)*(.78+.36*cos(h)));
      });
      // Small reflection of the sky in the upper pupil. The top left of
      // both plates is neutral white, so this still uses the one atlas.
      surface([0,.56,1],10,(r,u)=>{
        const dx=-5+3.8*r*sin(2*PI*u),dy=-7+2.9*r*cos(2*PI*u);
        const eye=cornea(x+dx,y+dy,hypot(dx,dy)/radius);
        vertex(x+dx,-y-dy,eye.z+.75,20,20,.13,.1+1.9*(1-r*r));
      });
      return new T.Vector3(x,-y,cornea(x,y,0).z).multiplyScalar(headScale/size);
    });
    for(let i=neck*3;i<vertices.length;i++)vertices[i]*=headScale;
    const geometry=new T.BufferGeometry(),p=new T.Float32BufferAttribute(vertices,3);
    p.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',p);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colour,3));
    geometry.setIndex(indices);geometry.userData.species=id;
    const rig={geometry,neck,plumage:'owl'+id,q:new T.Quaternion(),origin:new T.Vector3(),screen:new Float32Array(p.count*2)};
    const rotation=new T.Quaternion(),angles=new T.Euler(),v=new T.Vector3(),neckBase=new T.Vector3();
    const lastRotation=new T.Quaternion(),lastBase=new T.Vector3();
    const toward=new T.Vector3(),axisY=new T.Vector3(0,1,0),inverseBody=new T.Quaternion();
    let facing,landed;
    rig.project=(a,camera,cam,focal,length,look)=>{
      rig.origin.set(a.x,a.y,a.z);
      if(facing==null||a.landed!==landed){
        facing=Math.atan2(cam.x-a.x,cam.z-a.z);
        landed=a.landed;
        rig.q.setFromAxisAngle(axisY,facing);rig.perchYaw=facing;
      }
      const motion=airborne?a.action:null,load=look?.push||0;
      const open=motion?motion.enter*motion.leave:0;
      const tiltForward=motion?blend(.26,PI/2-motion.pitch,open):.26*load;
      if(motion){
        const launch=look?.perchYaw??facing;
        const turn=Math.atan2(-a.dx,-a.dz)-launch;
        const heading=launch+Math.atan2(sin(turn),cos(turn))*ease(motion.enter*1.4);
        rig.q.setFromEuler(angles.set(-tiltForward,heading,0,'YXZ'));
        rig.q.multiply(rotation.setFromAxisAngle(axisY,motion.bank*open));
        rig.origin.y+=.29*length*open;
        // Lead with the elbows, then let the primaries lag the wrist.
        const spread=ease(Math.sqrt(open)*1.95),arm=.9*motion.shoulder+.11*motion.pull;
        const wrist=clamp(1.18*motion.tip-.38*motion.pull,-1.24,1.24);
        const c=cos(arm),s=sin(arm),cw=cos(wrist),sw=sin(wrist);
        for(let j=0;j<fan.length;j++){
          const f=fan[j],inner=f.r-f.wrist;
          p.setXYZ(wingBase+j,f.side*(.10+spread*(inner*c+f.wrist*cw)),
            .42+spread*(f.chord-f.sweep-.23*motion.pull*f.r),
            .055+spread*(inner*s+f.wrist*sw+f.camber));
        }
      }else rig.q.setFromEuler(angles.set(-tiltForward,facing,0,'YXZ'));
      const f=look?.amount||0,rest=PI-.24;
      if(look&&look.aim==null){
        const angle=Math.atan2(cam.x-a.x,cam.z-a.z)-facing-rest;
        look.aim=clamp(Math.atan2(sin(angle),cos(angle)),-3.05,3.05);
      }
      const swing=sin(f*PI),tilt=look?.settle||0,push=motion?1-open:load;
      rotation.setFromEuler(angles.set((look?.pitch||0)*f+.045*swing+.027*tilt-tiltForward*.81,
        rest+(look?.aim||0)*f-.052*tilt+.24*open,(look?.roll||0)*f-.069*swing+.123*tilt,'YXZ'));
      // Lean towards the near shoulder on the turn, then settle back
      // into the ruff. Feet and folded wings remain planted on the perch.
      const lean=f*ease((look?.pitch||0)/.36);
      neckBase.set(23+24*swing+5*f,(foot-eyeY)*crouch+5+8*swing+f*(9+(look?.lift||0)*43)-5*tilt+19*lean-58*push,
        -24+63*f+24*lean-62*push).multiplyScalar(1/size);
      // AF and capture may project the same pose several times. Only
      // upload the moving part, and skip the upload while the bird rests.
      if(!rotation.equals(lastRotation)||!neckBase.equals(lastBase)){
        lastRotation.copy(rotation);lastBase.copy(neckBase);
        for(let i=neck;i<p.count;i++){
          v.fromArray(vertices,i*3).applyQuaternion(rotation).add(neckBase);
          p.setXYZ(i,v.x,v.y,v.z);
        }
        if(!motion){p.clearUpdateRanges();p.addUpdateRange(neck*3,(p.count-neck)*3)}
        p.needsUpdate=true;
      }
      if(motion){
        p.clearUpdateRanges();p.addUpdateRange(wingBase*3,(p.count-wingBase)*3);
        p.needsUpdate=true;
      }
      const frame=projectMesh(rig,camera,cam,focal,length,0,.49,0);
      frame.body=frame.eye;
      // Focus at the mantle surface or at the chosen cornea. The origin
      // is deep inside the torso, outside the DOF at long focal lengths.
      frame.body.plane=frame.depth-.24*length;
      // Evaluate visibility in head space. The far eye disappears behind
      // the nasal bridge before the nearer one rounds the edge of the disc.
      toward.copy(camera.position).sub(rig.origin).applyQuaternion(inverseBody.copy(rig.q).invert())
        .multiplyScalar(1/length).sub(neckBase).normalize();
      const visible=[];
      for(const pupil of pupils){
        v.set(pupil.x<0?-.35:.35,0,.94).applyQuaternion(rotation);
        if(v.dot(toward)<.31)continue;
        v.copy(pupil).applyQuaternion(rotation).add(neckBase).applyMatrix4(view);
        const s=focal/max(.015,-v.z);
        const eye=[(cam.w/2+s*v.x-frame.left)/frame.sw,(cam.h/2-s*v.y-frame.sy)/frame.sh];
        eye.plane=-v.z;
        visible.push(eye);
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
  // Only displace the crest above the brow or tail behind the rump.
  // The vertical deformation is linear between grid columns and the
  // inverse at AF hits uses the same triangles as the colour pass.
  function inverse(u,v,pos,indices,uv){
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
  function plumage(id,eye){
    const hoopoe=id===9,cols=hoopoe?[0,.32,.44,.56,.65,.72,1]:[0,.14,.26,.39,.49,.58,1];
    const rows=hoopoe?[0,.08,.16,.21,.28,.45,.72,.9,1]:[0,.36,.65,.74,.82,.94,1];
    const n=cols.length,uv=[],indices=[],pos=new Float32Array(rows.length*n*3);
    for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
      const k=j*n+i;
      uv.push(cols[i],1-rows[j]);
      if(i&&j)indices.push(k-n-1,k-1,k-n,k-n,k-1,k);
    }
    function project(action){
      const {tail=0,crest=0,feet=0}=action;
      for(let i=0,k=0;i<uv.length;i+=2,k+=3){
        const u=uv[i],v=1-uv[i+1];
        const step=ease((v-.74)/.19)*ease((u-.41)/.13)*feet;
        const fan=hoopoe?ease((.65-u)/.25)*ease((.28-v)/.2):0;
        pos[k]=u-.5+.018*step;
        pos[k+1]=.5-v+fan*(.155*crest-.07)+tail*.19*ease((.46-u)/.46)+.017*Math.abs(step);
      }
    }
    const source=(u,v)=>inverse(u,v,pos,indices,uv);
    return {project,source,eye,pos,uv,indices,edge:n-1};
  }
  function headRig(id,eye,aspect,face,foot){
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
    // Split the legs from the trunk of the body. The ankle row stays
    // locked to the branch while the torso rotates above bent legs.
    const ankle=foot?.fy??.9,hip=ankle-.21;
    if(foot&&!disc){
      for(const y of [hip,ankle-.123,ankle-.058,ankle])
        if(y>rows.at(-2)+.005&&y<1)rows.splice(-1,0,y);
    }
    const pos=new Float32Array(n*rows.length*3),uv=[],indices=[];
    const anchor=2*n+section.findIndex(([x])=>x===ex);
    for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
      uv.push(section[i][0],1-rows[j]);
      const k=j*n+i;
      if(i&&j)indices.push(k-n-1,k-1,k-n,k-n,k-1,k);
    }
    const eyeOut=[ex,ey],far=other?.slice();
    const farAnchor=disc?2*n+section.findIndex(([x])=>x===other[0]):0;
    let spring=false;
    function project(yaw,pitch,roll,lift,hop){
      spring=!!hop;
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
      if(hop){
        const {load,push,tuck,reach,land}=hop;
        const compress=load+.74*land;
        const angle=face*(.123*compress-.078*push-.049*tuck+.044*reach);
        const c=cos(angle),s=sin(angle),px=foot.fx;
        // Crouch, drive, draw in the toes, reach for the landing and
        // yield under the new weight. The tail counters the pitch.
        for(let j=0;j<rows.length;j++){
          const v=rows[j],shin=ease((v-hip)/.164);
          for(let i=0;i<n;i++){
            const k=3*(j*n+i),x=pos[k]+.5-px,y=(.5-pos[k+1]-hip)*aspect;
            const tail=ease((-face*x-.13)/.31),leg=shin*(1-tail);
            const body=1-leg;
            const shift=.024*compress+.012*push;
            const knee=4*leg*body;
            pos[k]+=body*(x*(c-1)-y*s+face*shift)
              +face*(leg*(.041*reach-.033*tuck)-.025*compress*knee);
            pos[k+1]-=body*((x*s+y*(c-1))/aspect+.071*compress-.028*push)
              -.052*leg*tuck+tail*(.043*push-.045*land);
          }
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
      if(!spring&&v>throat)return [u,v];
      return inverse(u,v,pos,indices,uv);
    }
    return {project,source,eye:eyeOut,far,pos,uv,indices,radius,edge:n-1};
  }

  // One decision per encounter or quiet interval, independent of FPS,
  // autofocus retries and the second pass used for full-size photos.
  function attention(random=Math.random){
    const nearby=new Map();
    function look(key,id,a,t,cam,eye,aspect,face,owl,screened,eyeHeight,foot){
      const dx=cam.x-a.x,dz=cam.z-a.z,dy=a.y+eyeHeight-cam.y;
      const distance=hypot(dx,dy,dz),limit=owl?12:8.8;
      const hop=foot&&a.action?.hop;
      const scan=a.action?.scan??(hop?0:undefined);
      if(distance>=limit||a.mode!=='rest'||a.feeding||a.trunk||a.water||a.gait||
         (a.action&&(scan==null||owl||a.rear))){
        nearby.delete(key);return null;
      }
      let s=nearby.get(key);
      if(scan!=null){
        // Only turn the head between bouts. Reuse the same small mesh for
        // the finder, AF and shutter, including after a hop or a lean.
        if(!hop&&(!scan||a.tilt))return null;
        if(!s||s.id!==id||s.anchor!==eye){
          s={id,anchor:eye,rig:headRig(id,eye,aspect,face,foot)};
          nearby.set(key,s);
        }
        const k=scan*ease((limit-distance)/1.5);
        s.rig.project(.21*face*k,.083*k,.093*face*k,.065*s.rig.radius*abs(k),hop);
        return s.rig;
      }
      if(a.tilt){nearby.delete(key);return null}
      if(!s||s.anchor||s.id!==id||s.rear!==a.rear||s.landed!==a.landed||t<s.last||t-s.last>.75){
        s={id,rear:a.rear,landed:a.landed,last:t,next:t+.17+.35*random(),end:-1};
        nearby.set(key,s);
      }
      s.last=t;
      if(t>=s.next){
        const chance=(owl?.76:.49)*ease((limit-distance)/3);
        s.next=t+(distance>limit-2 ? .85+random() : (owl?4.8:3.2)+random()*4);
        if(random()>=chance||screened(a.x,a.z))return null;
        s.start=t;s.turn=(a.rear?.54:owl?.21:.12)+random()*.11;
        s.hold=(a.rear?1.12:owl?.66:.28)+random()*(owl?1.02:.52);
        s.release=s.start+s.turn+s.hold;
        // One response per sighting. Keep the original glance probability
        // and random stream. Only a completed look can start a departure.
        s.flush=owl&&distance<10.5?s.start+s.turn+.52+.15*s.hold:Infinity;
        s.prepare=false;
        s.end=s.release+s.turn*1.54;
        s.next=max(s.next,s.end+1.4);
        const peek=random()<.26;
        s.yaw=face*((id===27||id===28)?.49:owl?.32:.23)*(peek?.41:.84+.16*random());
        s.roll=face*(random()-.5)*(owl?.105:.24);
        const pitch=Math.atan2(dy,hypot(dx,dz));
        s.pitch=a.rear?clamp(pitch,-.48,.48)*.84:clamp(pitch,-.24,.24)*(owl?.48:.44);
        s.lift=peek?.16:random()*.065;
        if(a.rear)s.neck={pitch:s.pitch,roll:s.roll,lift:s.lift};
        else s.rig??=headRig(id,eye,aspect,face);
      }
      if(!(t>s.start&&t<s.end))return null;
      const amount=ease((t-s.start)/s.turn)*ease((s.end-t)/(s.end-s.release))*ease((limit-distance)/1.5);
      const settle=ease((t-s.start-s.turn-.1)/.24);
      if(a.rear){
        // Look back along the branch before pushing off. The foot
        // vertices stay on the wood until the flight rig takes over.
        s.neck.push=s.prepare?ease(1-(s.flush-t)/.19):0;
        s.neck.amount=amount*(1-s.neck.push);
        s.neck.settle=amount*(settle-.56*ease((t-s.start-s.turn-.49)/.36));
        return s.neck;
      }
      s.rig.project(s.yaw*amount,s.pitch*amount,s.roll*amount*(1-.49*settle),
        s.lift*s.rig.radius*amount*(1-.33*settle));
      return s.rig;
    }
    // Polled by the simulation, never by autofocus or the shutter.
    // A stale view, another individual or a new landing cannot inherit it.
    function owlAlarm(a,t,cam,screened){
      const s=nearby.get(a.key??a.id);
      if(!s||!Number.isFinite(s.flush)||s.id!==a.id||s.landed!==a.landed||
          t<s.start||t-s.last>.75||t>s.end||a.trip||!cam)return 0;
      const [x,y,z]=a.at;
      if(hypot(x-cam.x,y-cam.y,z-cam.z)>10.5||screened?.(x,z)){
        s.prepare=false;s.flush=Infinity;
        return 0;
      }
      s.prepare=true;
      return t>=s.flush?2:1;
    }
    return {look,owlAlarm,clear:()=>nearby.clear(),forget:key=>nearby.delete(key)};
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
  return {forageTrace,morsel,plumage,owlProfile,rearOwl,otherPupil,attention,poseHead,make,project,projectMesh,hit,forager,thrush,egretBody,waderBody,waderLegs};
})();
