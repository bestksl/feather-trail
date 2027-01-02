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
    let depthMax=0;
    // Preserve the visible eye while rounding the throat below the bill.
    // Tuck herons' necks behind the jaw, leave storks extended.
    for(let j=0;j<=rings;j++){
      const p=body[j],t=(j-front)/(rings-front);
      const chest=ease(t*5);
      p.foldedDepth=chest*min(.195,.2*(body[max(0,j-1)].radius+2*p.radius+body[min(rings,j+1)].radius));
      p.skull=1-chest;
      depthMax=max(depthMax,p.foldedDepth);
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
    const wingStart=pos.length/3,wingCount=(rows+1)*(cols+1);
    // Store the bind pose and bending weights once for both hands. Paired
    // transforms below retain the original triangle order for the AF mesh.
    const feathers=new Float32Array(wingCount*7);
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
        const off=(i*(cols+1)+j)*7;
        feathers[off]=hinge+width*(.34-f)-sweep;
        feathers[off+1]=reach-outer;
        feathers[off+2]=outer;
        feathers[off+3]=t;
        feathers[off+4]=.037*sin(PI*f)*sin(PI*t);
        feathers[off+5]=width*(.38-f)*t;
        // The shafts bow progressively past the wrist. Long, slotted
        // primaries have more give than the shorter neighbouring vanes.
        feathers[off+6]=(outer/(.57*span))**2*(.83+.37*f-(broad?.16:.05)*edge);
      }
    }
    grid(wingStart,rows,cols);
    const opposite=wingStart+wingCount;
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
    const flex=span*(broad?.23:gull?.21:swift?.117:.166);
    const vertices=positions.array,src=geometry.attributes.uv.array;
    let seated=false;
    function move(action,weight=0,unit=0,pupil=0,breadth=0){
      // At the perch turn the same cross-sections back along the bent
      // spine of this individual's original profile. Fold the hand into
      // the mantle, keeping the 3D breast and cheek intact.
      const sx=weight*unit*(right?1:-1),sy=weight*unit*h;
      const ox=-eye[0]*sx,oy=eyeY*weight-(1-eye[1])*sy;
      const air=1-weight;
      const {enter=1,leave=1,pull=0,tip=0,shoulder=tip,glide=0}=action;
      const spread=action.spread??enter*leave*(1-.76*(action.tuck||0));
      const arm=gull?.68*shoulder+.146*glide+.095*pull:shoulder*(raptor?.83:.94)+.096*glide+.13*pull;
      const wrist=gull?clamp(1.03*tip-.18*shoulder-.39*pull-.112*glide,-1.14,1.13):clamp(tip*(raptor?1.16:1.32)-.23*shoulder-.46*pull+.045*glide,-1.35,1.35);
      const c1=cos(arm),s1=sin(arm),c2=cos(wrist),s2=sin(wrist);
      const flare=action.brake??(1-leave),bank=clamp(action.bank||0,-.72,.72);
      const launch=4*enter*(1-enter),lag=tip-shoulder;
      // Tail opens as the bird pushes off. Brake against the air before
      // touching down, then gather the fan at contact. Steer into a bank.
      const fan=.94*flare*(.24+.76*leave)+.48*launch+.54*abs(bank)+.1*lag+(action.fan||0);
      const rudder=(longTail?.132:gull?.078:.088)*bank;
      const tailY=.019*tip+.021*lag-.096*flare-.054*launch+(gull?.034*(action.pitch||0):0);
      // Write the torso only at contact and once to restore its bind
      // pose. Never use last frame's vertices as the start of a blend.
      const whole=weight>0||seated,depth=pupil/max(.001,eyeZ);
      const chest=breadth>0?breadth/max(.001,depthMax):unit;
      const limit=breadth>0?max(breadth,pupil):Infinity;
      seated=weight>0;
      for(let i=whole?0:front;i<=rings;i++){
        const row=body[i],tail=row.tail;
        if(!tail&&!whole)continue;
        const y=air*tail*tailY+oy,twist=air*tail*bank*.59,z=air*rudder*tail;
        let wide=air*(1+tail*fan);
        if(whole){
          const r=row.rz*depth*row.skull+row.foldedDepth*chest;
          wide+=weight*min(limit,r)/row.rz;
        }
        for(let s=0,k=3*i*(sides+1),j=2*i*(sides+1);s<=sides;s++,k+=3,j+=2){
          if(whole)vertices[k]=air*pos[k]+ox+sx*src[j];
          vertices[k+1]=air*pos[k+1]+y+pos[k+2]*twist+(whole?sy*src[j+1]:0);
          vertices[k+2]=pos[k+2]*wide+z;
        }
      }
      if(wader){
        // One foot reaches first, returning to even extension at contact.
        const reach=max(1-enter,flare),stride=.49*reach*(1-reach);
        const legCount=(positions.count-legStart)/2;
        for(let i=0;i<2;i++){
          const angle=1.35*reach+(i?stride:-stride),c=cos(angle),s=sin(angle);
          for(let k=legStart+i*legCount;k<legStart+(i+1)*legCount;k++){
            const x=pos[3*k]-hip.cx,y=pos[3*k+1]-hip.cy;
            positions.setXY(k,hip.cx+x*c-y*s,hip.cy+x*s+y*c);
          }
        }
      }
      // Open at the elbow first. On recovery the hand sweeps back, twists
      // and bends under load before the next downstroke. Derive the load
      // from the same shoulder/wrist phase difference even on a still shot.
      const elbow=.17+.83*spread,hand=.1+.9*spread*spread;
      const fold=blend(.41,.38*pull,spread)*(raptor?.76:1);
      const sweep=.065*shoulder-(action.sweep||0);
      const draw=fold+.39*(elbow-hand)+.099*pull*spread;
      const twist=elbow*(.13+.43*flare-.42*lag+.35*pull);
      const bend=hand*flex*(lag-.18*tip+.18*flare);
      const y1=s1*elbow,y2=s2*hand,y3=c2*bend;
      const z1=c1*elbow,z2=c2*hand*(1-pull*.28),z3=-s2*bend,base=root.rz*.54;
      // +Z is the inside wing for positive bank. Draw it back and shorten
      // its reach while the outside hand stays extended. The shoulders
      // share one beat and the roots remain fixed to the same body.
      const turn=bank*spread,back=.28*turn,rise=.14*turn,trim=.175*turn;
      const out=z2*(1-.175*abs(turn)),bias=z2*trim;
      for(let i=0,k=wingStart*3,m=opposite*3,j=wingStart*2;i<feathers.length;i+=7,k+=3,m+=3,j+=2){
        const inner=feathers[i+1],outer=feathers[i+2],chord=feathers[i+5],tipWeight=feathers[i+6];
        let x=feathers[i]+sweep*feathers[i+3]-fold*inner-draw*outer;
        let y=top+feathers[i+4]+y1*inner+y2*outer+y3*tipWeight+twist*chord;
        if(seated){
          x=air*x+ox+sx*src[j];y=air*y+oy+sy*src[j+1];
        }
        const z=air*(base+z1*inner+out*outer+z3*tipWeight);
        const dx=air*back*outer,dy=air*(rise*outer+trim*chord),dz=air*bias*outer;
        vertices[k]=x+dx;vertices[k+1]=y-dy;vertices[k+2]=-z-dz;
        vertices[m]=x-dx;vertices[m+1]=y+dy;vertices[m+2]=z-dz;
      }
      positions.needsUpdate=true;
    }
    const bill=body[Math.round(front*.27)];
    return {geometry,move,q,origin,eyeY,eyeZ,head,bill,screen,aspect:h,bodyScale:wader?.84:bird.latin==='Spilornis cheela'?.92:osprey?.91:1};
  }
  const basis=new T.Matrix4(),axis=new T.Vector3(),up=new T.Vector3(),across=new T.Vector3();
  const view=new T.Matrix4(),point=new T.Vector3();
  // Use the head's local axes. A bird can look back over its shoulder;
  // the direction of travel alone cannot tell us which pupil we can see.
  const skullInverse=new T.Quaternion();
  function skullView(rig,skull,camera,unit){
    return point.copy(camera.position).sub(rig.origin).applyQuaternion(skullInverse.copy(rig.q).invert())
      .addScaledVector(skull.position,-unit).normalize().applyQuaternion(skullInverse.copy(skull.quaternion).invert());
  }
  function behindHead(lateral,forward){return abs(lateral)<.36&&forward<-.5}
  function project(r,a,camera,cam,focal,length,footX,footY,baseHeight,contact){
    const motion=a.action||{};
    const mix=(motion.enter??1)*(motion.leave??1);
    let heading=Math.atan2(a.dz,a.dx),pitch=motion.pitch||0,bank=motion.bank||0,eyeZ=r.eyeZ;
    const seated=contact&&mix<1;
    if(seated){
      // A world-space contact supplies the heading and midpoint of both
      // eyes. Follow the short arc, even across the +/- pi seam.
      const delta=heading-contact.heading;
      heading=contact.heading+mix*Math.atan2(sin(delta),cos(delta));
      pitch*=mix;bank*=mix;
      const pupil=contact.eyeZ==null?r.eyeZ:contact.eyeZ/length;
      eyeZ=blend(pupil,r.eyeZ,mix);
      r.move(motion,1-mix,baseHeight/(length*r.aspect),pupil,(contact.depth||0)/length);
    }else r.move(motion);
    axis.set(cos(heading)*cos(pitch),sin(pitch),sin(heading)*cos(pitch));
    across.set(-sin(heading),0,cos(heading)).applyAxisAngle(axis,bank);
    up.crossVectors(across,axis);
    r.q.setFromRotationMatrix(basis.makeBasis(axis,up,across));
    r.origin.set(a.x,a.y,a.z);
    // Track the centre of the head through the small arc where the two
    // eyes exchange sides. A hard sign change here makes AF jump.
    if(seated)point.set(contact.ex,contact.ey,contact.ez).lerp(r.origin,mix).sub(camera.position).negate();
    else point.copy(camera.position).sub(r.origin);
    const lateral=point.normalize().dot(across),near=clamp(lateral/.24,-1,1);
    const hidden=behindHead(lateral,point.dot(axis));
    r.origin.addScaledVector(axis,(.5-r.head)*length);
    if(!motion.plunge)r.origin.y+=motion.impact==null?baseHeight*.37+.09*length:.22*length;
    if(seated){
      const rest=point.set(contact.ex,contact.ey,contact.ez).addScaledVector(up,-r.eyeY*length);
      r.origin.lerp(rest,1-mix);
    }else if(mix<1){
      const eye=point.set(0,r.eyeY,near*r.eyeZ);
      const rest=up.set(footX,footY,0).applyQuaternion(camera.quaternion);
      rest.add(axis.set(a.x,a.y,a.z)).sub(eye.applyQuaternion(r.q).multiplyScalar(length));
      r.origin.lerp(rest,1-mix);
    }
    return projectMesh(r,camera,cam,focal,length,0,r.eyeY,eyeZ*near,hidden);
  }
  function projectMesh(r,camera,cam,focal,length,ex,ey,ez,eyeHidden=false){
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
    return {left,sy,sw,sh,cx:(left+right)*.5,cy:(sy+bottom)*.5,depth:-eye.z,eyeHidden,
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
  // The stride clock measures distance in footfalls. The neck cancels
  // forward travel while the gaze holds, then catches up in mid-stride.
  // A running wagtail takes two fast steps per glance. No time integration:
  // a repeated exposure, a seek and a dropped frame give the same pose.
  function groundBeat(m,g,unit,running){
    const stride=g.stride||0,remaining=(g.steps||0)-stride;
    const phase=(running?stride*.5:stride)%1;
    const lift=(g.feet?.[0]?.lift||0)-(g.feet?.[1]?.lift||0);
    const active=g.clock!=null;
    m.drive=active?ease(min(stride,remaining)/.73):0;
    m.sway=lift*abs(lift)*(running?.46:1);
    m.rise=abs(m.sway);
    m.reach=(ease((phase-.25)*2)-phase)*(g.stepSize||0)/unit*(running?1.08:.9)*(active?1:0);
    m.brake=remaining<1?m.drive*(1-remaining):0;
    m.sweep=g.hop*(2*(g.jump??.5)-1);
    m.lag=m.drive*sin(2*PI*(phase-.18))-1.35*(g.tailFlick||0);
    m.breath=active?(1-g.dip)*(1-g.hop)*(1-m.drive)*sin(g.clock*(running?9.3:7.1)+.68*sin(g.clock*1.73)):0;
  }
  // The rump is lower on the braking step. Lift the tip progressively
  // rather than clipping the vane into the ground. Reuse the planted
  // toe's grade unless it is under the hip or both feet are in the air.
  function clearTail(g,origin,p,unit,span,drop,pitch){
    if(g.nurse||p.y-drop-pitch*span>.76*span)return pitch;
    const back=(p.x-span)*unit;
    let ground=0;
    if(g.soil){
      const foot=g.feet?.[g.feet[0]?.lift?1:0];
      if(!g.hop&&foot&&!foot.lift&&foot.pivot==null&&abs(foot.x)>.004)
        ground=back*foot.y/foot.x;
      else ground=g.soil(origin.x+back*cos(g.heading),origin.z+back*sin(g.heading))-origin.y;
      // The support toe can straddle a kerb. Don't extrapolate its step
      // as a near-vertical incline over the full length of the tail.
      ground=clamp(ground,-abs(back)*.42,abs(back)*.42);
    }
    const margin=(p.y-drop-ground/unit)/span-.055-pitch;
    return pitch+.5*(margin-Math.sqrt(margin*margin+.0025));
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
    const beat={};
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
      groundBeat(beat,g,unit,id===1);
      const {sway,rise,drive,brake,reach:thrust,sweep,lag,breath}=beat;
      const hipY=f.foot-hy-f.knee*dip-16*hop+5*alert-13*load;
      const pelvis=hipY+9*rise+1.8*breath-8*brake;
      for(let i=0;i<2;i++){
        const foot=g.feet?.[i],leg=legs[i];
        const pivot=foot?.pivot||0,X=(foot?foot.x/unit:(i-.5)*35)+45*sweep;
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
        const ankleX=x*.6-18-16*dip,ankleY=y+.51*(pelvis-y),ankleZ=(z+leg.z+8*sway)*.5;
        for(const toe of leg.toes){toe.position.set(x,y,z);toe.rotation.set(0,-pivot,-.39*hop+.58*sweep-.29*(foot?.lift||0))}
        span(leg.lower,x,y,z,ankleX,ankleY,ankleZ);
        span(leg.upper,ankleX,ankleY,ankleZ,8,pelvis,leg.z+8*sway);
      }
      // The sternum pivots around the seated hip. Tail and cheek inherit
      // this rotation; the last centimetres are neck extension, not sliding.
      // The crouch shifts the weight over the planted feet. On an incline,
      // pitch relative to the ground to keep breast and tail clear of it.
      const reach=length*.4;
      const slope=dip&&g.soil?clamp(Math.atan2(g.soil(a.x+reach*cos(heading),a.z+reach*sin(heading))-rig.origin.y,reach),-.3,.3):0;
      const pitch=(slope-f.pitch)*dip+.097*swallow+.088*hop+.06*alert;
      torso.rotation.set(.043*sway,0,pitch-.078*drive+.041*rise+.14*brake+.18*sweep);
      torso.position.set(-f.pivot,0,0).applyQuaternion(torso.quaternion);
      torso.position.x+=f.pivot*(1-dip);torso.position.y+=pelvis;torso.position.z+=8*sway;
      tail.position.set(125-hx,hy-(id===9?239:id===4?186:172),0).applyQuaternion(torso.quaternion).add(torso.position);
      const tailPitch=pitch-.13*dip-.18*(a.action?.tail||0)+.21*load
        -(id===9?.23:id===1?.16:.06)*(1-dip)-.072*drive+.068*lag-.23*sweep-.025*breath;
      tail.rotation.set(0,-.082*sway,clearTail(g,rig.origin,tail.position,unit,id===1?119:105,
        id===9?91:id===1?81:111,tailPitch));
      // Pose the cheek from the task pitch alone. Hip roll and knee
      // extension pass under the head rather than bouncing the pupil.
      const dx=cx-hx-f.pivot,dy=hy-cy,c=cos(pitch),s=sin(pitch);
      skull.position.set(dx*c-dy*s+f.pivot*(1-dip)+thrust+11*(g.inspect||0)-9*sweep,
        dx*s+dy*c+hipY+7*swallow-18*(g.inspect||0)+rise+.42*breath,2*sway);
      // These rotations also drive the pupil, bill and food contact below.
      skull.rotation.set(.1*scan+.26*(g.cheek||0),.32*scan+.19*(g.cheek||0),(slope-f.probe)*dip+.34*swallow+.18*alert-.012*rise-.12*husk-.11*load-.23*(g.inspect||0)+.09*(g.shake||0));
      if(a.notice){
        skull.position.y+=7*a.notice.amount;
        skull.rotation.y-=.86*a.notice.yaw;skull.rotation.z+=.47*a.notice.pitch;
      }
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
      const look=skullView(rig,skull,camera,unit),side=look.z<0?-1:1;
      v.set(ex-cx,cy-ey,ez*side).applyMatrix4(skull.matrix).multiplyScalar(k);
      return projectMesh(rig,camera,cam,focal,length,v.x,v.y,v.z,behindHead(look.z,look.x));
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
    const v=new T.Vector3(),vertical=new T.Vector3(0,1,0),beat={};
    rig.project=(a,camera,cam,focal,length)=>{
      const {dip,hop,heading,nurse,swallow=0}=a.gait;
      rig.origin.set(a.x,a.y-(a.gait.clearance||0),a.z);rig.q.setFromAxisAngle(vertical,-heading);
      groundBeat(beat,a.gait,length,false);
      const {sway,rise,drive,brake,reach,sweep,lag,breath}=beat;
      const angle=.62-(nurse?.715:1.01)*dip+.13*hop+.09*swallow;
      const lift=.026*rise-.024*brake+.005*breath;
      torso.position.set(-.019+.04*dip,.343-.104*dip-.032*hop,0);
      torso.rotation.set(.058*sway,0,angle-.12*drive+.05*rise+.21*brake+.23*sweep);
      if(!nurse)torso.position.set(.073,.051,0).applyQuaternion(torso.quaternion)
        .add(v.set(-.049+.014*dip,.259-.062*dip-.032*hop+lift,.02*sway));
      for(let i=0;i<legs.length;i++){
        const {foot,shin,thigh}=legs[i],step=a.gait.feet?.[i];
        foot.position.set((step?.x||0)/length-.04*hop+.19*sweep,(step?.y||0)/length+.064*hop,0);
        foot.rotation.z=-.5*hop+.82*sweep-.29*(step?.lift||0);
        shin.position.copy(foot.position);
        // Solve from the toes up to the compressed hip, not a shared
        // pivot: the support foot stays put while the other passes it.
        const x=-.077+.064*dip-foot.position.x,y=.211-.071*dip-.04*hop-foot.position.y+lift;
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
      const tailPitch=angle+.07-.21*dip-.17*hop+.17*pull
        -(nurse?0:.205*(1-dip))-.08*drive+.077*lag-.24*sweep-.024*breath;
      tail.rotation.set(0,-.064*sway,clearTail(a.gait,rig.origin,tail.position,length,.43,.021,tailPitch));
      skull.position.set(.157+.193*dip+.036*sin(PI*dip)+reach-.035*sweep,
        .607-(nurse?.281:.401)*dip+.018*hop+.003*rise+.001*breath,.004*sway);
      // Listen with one side of the head, then rake backwards with the
      // bill. The eye and beak below are sampled from this same bone.
      const {cock=0,flick=0,inspect=0}=a.gait;
      skull.position.x+=.051*inspect;
      skull.position.y-=.049*inspect;
      skull.position.z+=.019*cock;
      skull.rotation.set(.41*cock,.22*cock-.29*flick,.03-(nurse?.827:1.126)*dip-.18*abs(cock)+.12*flick);
      // Keep the cheek ahead of the breast when pulling back a leaf.
      skull.position.x-=.041*flick;skull.position.y-=.064*abs(cock)+.076*flick;
      // Keep the mandible on the food at full extension.
      v.set(.231,-.003,0).multiplyScalar(.16*dip).applyQuaternion(skull.quaternion);
      skull.position.add(v);
      if(!nurse){
        skull.position.y+=.025*swallow+.039*pull;
        skull.position.x-=.034*pull;skull.rotation.z+=.33*swallow+.13*pull;
        if(a.notice){
          skull.position.y+=.042*a.notice.amount;
          skull.rotation.y-=.92*a.notice.yaw;skull.rotation.z+=a.notice.pitch;
        }
        reachSoil(rig,a.gait,skull,v.set(.231,-.003,0).multiply(skull.scale),length);
      }
      neck.position.set(.112,.026,0).applyQuaternion(torso.quaternion).add(torso.position);
      v.copy(skull.position).sub(neck.position);
      neck.rotation.set(0,v.z?-Math.atan2(v.z,v.x):0,Math.atan2(v.y,v.z?Math.sqrt(v.x*v.x+v.z*v.z):v.x));
      neck.scale.x=v.length();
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
      const look=skullView(rig,skull,camera,length),side=look.z<0?-1:1;
      v.set(.03,.025,.11*side).applyMatrix4(skull.matrix);
      return projectMesh(rig,camera,cam,focal,length,v.x,v.y,v.z,behindHead(look.z,look.x));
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
    const colour=grain?0xddad56:fly?0x363129:id===22?0xaa6650:id===10?0x9cbe5a:0xd8b36d;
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
      const {gait=bird.nibble,rig}=bird;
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
      new T.MeshBasicMaterial(),13);
    legs.frustumCulled=false;legs.matrixAutoUpdate=false;
    legs.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const joint=new T.Object3D(),up=new T.Vector3(0,1,0),delta=new T.Vector3();
    const hip=new T.Vector3(),heel=new T.Vector3(),foot=new T.Vector3(),toe=new T.Vector3();
    const color=new T.Color();
    for(let i=0;i<12;i++)legs.setColorAt(i,color.setHex([0x35322e,0x232423,0xb89137,0xdbaf48,0xcaa342,0xa48138][i%6]));
    legs.setColorAt(12,color.setHex(0x0a83ce));
    const bandA=new T.Vector3(),bandB=new T.Vector3();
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
        if(!i&&b.water.ring){
          bandA.lerpVectors(foot,heel,.42);bandB.lerpVectors(foot,heel,.61);
        }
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
      if(b.water.ring)segment(bandA,bandB,.017*size);
      legs.count=k;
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
      const idle=look?.listen,weight=idle?(1-f)*(1-push):0;
      rotation.setFromEuler(angles.set((look?.pitch||0)*f+.045*swing+.027*tilt-tiltForward*.81+(idle?.pitch||0)*weight,
        rest+(look?.aim||0)*f-.052*tilt+.24*open+(idle?.yaw||0)*weight*2.4,
        (look?.roll||0)*f-.069*swing+.123*tilt+(idle?.roll||0)*weight,'YXZ'));
      // Lean towards the near shoulder on the turn, then settle back
      // into the ruff. Feet and folded wings remain planted on the perch.
      const lean=f*ease((look?.pitch||0)/.36);
      neckBase.set(23+24*swing+5*f,(foot-eyeY)*crouch+5+8*swing+f*(9+(look?.lift||0)*43)-5*tilt+19*lean-58*push,
        -24+63*f+24*lean-62*push).multiplyScalar(1/size);
      if(weight){neckBase.x+=idle.slide*weight;neckBase.y+=idle.lift*weight}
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
    const owl=owlScore[id]!=null;
    const radius=disc?.22:id===418?.15:clamp(ey*aspect*.91,owl?.147:.071,owl?.185:.173);
    const cx=disc?.708:ex-face*radius*.29;
    // Skull cross sections (u, depth). The two three-quarter views have
    // a visible far eye. Rotate the cheek, bill and far brow together.
    const section=disc?[[0,0],[.44,0],[.53,.101],[.623,.174],[ex,.199],
      [.792,.207],[.822,.205],[.855,.178],[.875,.15],[other[0],id===27?.094:.083],[.936,.041],[1,0]]:
      [0,ex-radius*2,ex-radius,ex,ex+radius,ex+radius*2,1]
        .filter((x,i)=>i===0||i===6||x>0&&x<1)
        .map(x=>[x,radius*max(0,1-((x-cx)/(1.8*radius))**2)]);
    const n=section.length,throat=disc?ey+.264:id===418?.51:min(.65,ey+1.52*radius/aspect);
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
    function project(yaw,pitch,roll,lift,hop,slide=0,ears=0){
      spring=!!hop;
      const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll);
      let k=0;
      for(const v of rows){
        const f=ease((throat-v)/(throat-ey)*(disc?1.35:1.23));
        const tip=ears?ears*ease(1-v/(ey*.78)):0;
        for(const [u,depth] of section){
          const x=u-cx,y=(v-ey)*aspect;
          // Ear tufts sit above the curved face. The short bill projects
          // in front of it and rotates as a unit down to the tip.
          const bill=disc?ease((v-ey-.02)/.075)*ease((u-.78)/.045)*ease((.936-u)/.058):0;
          const cheek=disc?blend(.116,depth,ease(v/ey)):depth;
          const z=blend(cheek,.187,bill);
          const w=f*(disc?ease((u-.11)/.42):ease(2.25-abs(x)/radius));
          const ear=tip*ease((abs(x)-.035)/.11);
          const side=x*cy-sy*z,down=y*cp+sp*(x*sy+z*cy);
          pos[k++]=u-.5+w*(side*cr-down*sr-x+slide-ear*x*.065);
          pos[k++]=.5-v-w*(side*sr+down*cr-y-lift-ear*.023)/aspect;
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

  function darter(eye,aspect){
    const rig=headRig(418,eye,aspect,1);
    rig.sunning=true;
    return rig;
  }

  const pulse=(u,start,rise,hold,release)=>
    ease((u-start)/rise)*ease((start+rise+hold+release-u)/release);
  // One camera-independent woodpecker. Body and tail use horizontal
  // slices through the plumage, the independently moving head uses columns
  // through the eye and bill. All joints share one buffer and one draw.
  function climber(bird,image,mask,eye,compact){
    const pos=[],uv=[],rgb=[],ix=[];
    const sides=compact?7:14,knot=compact?3:5;
    const stride=mask.length===9216?1:4;
    const solid=(i,j)=>i>=0&&j>=0&&i<96&&j<96&&mask[((j*96+i+1)*stride)-1]>128;
    function vertex(x,y,z,u,v,light){
      pos.push(x,y,z);uv.push(u,1-v);rgb.push(light,light,light);
    }
    function tube(start,n,count=sides){
      for(let i=0;i<=n;i++){
        const row=start+i*count;
        if(i)for(let j=0;j<count;j++){
          const a=row+j,b=row+(j+1)%count;
          ix.push(a-count,a,b,b,b-count,a-count);
        }
        if(i===0||i===n)for(let j=1;j<count-1;j++)ix.push(row,row+j,row+j+1);
      }
    }
    // Stay inside the same connected patch of feathers. At the level
    // of the legs the leftmost patch is the tail, not the toes.
    function slice(y,tail){
      const j=clamp(Math.floor(y*96),0,95);
      let left=0,span=0;
      for(let i=0;i<96;i++)if(solid(i,j)){
        const x=i;
        while(solid(i,j))i++;
        if(i-x>span){left=x;span=i-x}
        if(tail&&span>=2)break;
      }
      return {lo:(left+.49)/96,hi:(left+span-.49)/96};
    }
    const broad=bird.id===184||bird.id===352;
    const bodyRows=compact?10:18,neckRows=compact?3:6,tailRows=compact?4:7;
    const [ex,ey]=eye,hip=min(.784,bird.fy-.083);
    for(let i=0;i<=bodyRows;i++){
      const f=i/bodyRows,y=blend(hip,ey+.125,f),row=slice(y,false);
      const r=Math.sqrt(max(.035,1-(f*1.93-.981)**2));
      const centre=-.296+.069*sin(PI*f*.88);
      for(let j=0;j<sides;j++){
        const v=cos(j*2*PI/sides),z=sin(j*2*PI/sides);
        vertex(centre+v*r*(broad?.181:.169),-.101+.515*f,z*r*(broad?.151:.135),
          blend(row.lo,row.hi,.5+.476*v),y,.9+.12*abs(z)+.064*f);
      }
    }
    tube(0,bodyRows);
    const tail=pos.length/3;
    for(let i=0;i<=tailRows;i++){
      const f=i/tailRows,y=blend(hip-.136,.963,f),row=slice(y,true);
      for(let j=0;j<sides;j++){
        const v=cos(j*2*PI/sides),z=sin(j*2*PI/sides);
        vertex(v*blend(.058,.006,f),f,z*blend(.069,.016,f),blend(row.lo,row.hi,(.26+.22*f)*(1+.78*v)),y,.89+.115*abs(z));
      }
    }
    tube(tail,tailRows);
    const neck=pos.length/3;
    for(let i=0;i<=neckRows;i++){
      const f=i/neckRows,y=blend(ey+.253,ey+.042,f),row=slice(y,false);
      const r=.143-.045*f;
      for(let j=0;j<sides;j++){
        const v=cos(j*2*PI/sides),z=sin(j*2*PI/sides);
        vertex(v*r,f,z*r*.89,blend(row.lo,row.hi,.5+.455*v),y,.89+.115*abs(z));
      }
    }
    tube(neck,neckRows);
    const headStart=pos.length/3,skull=compact?14:26,pupil=compact?7:13;
    const scale=bird.plateMm*.001/bird.length,aspect=image.height/image.width;
    let back=Math.floor(ex*96),front=back;
    const row=Math.floor(ey*96);
    while(solid(back-1,row))back--;
    for(let i=95;i>back;i--){
      let found=false;
      for(let j=0;j<=row+9;j++)if(solid(i,j)){found=true;break}
      if(found){front=i;break}
    }
    let depth=0,billX=0,billY=0;
    for(let i=0;i<=skull;i++){
      const u=i<=pupil?blend((back+.5)/96,ex,i/pupil):blend(ex,(front+.47)/96,(i-pupil)/(skull-pupil));
      const x=clamp(Math.floor(u*96),0,95);
      const bottom=ey+.122-.074*ease((u-ex)/.18);
      let lo=0;
      while(lo<96*bottom&&!solid(x,lo))lo++;
      let hi=lo;
      while(hi<96*bottom&&solid(x,hi))hi++;
      const top=(lo+.19)/96,low=(hi-.19)/96,mid=(top+low)*.5;
      const r=max(.004,(low-top)*.5);
      const wide=min(.106,r*aspect*scale*(u>ex+.084?.7:.99))*(.18+.82*ease(i/(.69*pupil)));
      if(i===pupil)depth=wide*Math.sqrt(max(.1,1-((ey-mid)/r)**2));
      if(i===skull){billX=(u-ex)*scale;billY=(ey-mid)*scale*aspect}
      for(let j=0;j<sides;j++){
        const v=cos(j*2*PI/sides),z=sin(j*2*PI/sides);
        vertex((u-ex)*scale,(ey-mid+r*v)*scale*aspect,z*wide,
          u,mid-.94*r*v,.94+.093*v+.038*abs(z));
      }
    }
    tube(headStart,skull);
    const feetStart=pos.length/3;
    let toeX=bird.fx,toeY=bird.fy,best=Infinity;
    for(let j=67;j<94;j++)for(let i=26;i<87;i++){
      const d=abs(i-96*bird.fx)+abs(j-96*bird.fy);
      if(d<best&&solid(i,j)&&solid(i+1,j)&&solid(i,j-1)){
        best=d;toeX=(i+.52)/96;toeY=(j+.22)/96;
      }
    }
    for(let leg=0;leg<2;leg++)for(let digit=0;digit<=4;digit++){
      const offset=pos.length/3,n=digit?3:2;
      for(let i=0;i<=n;i++)for(let j=0;j<knot;j++){
        const v=cos(j*2*PI/knot),z=sin(j*2*PI/knot);
        const r=digit?(i===3?.0016:.008):.017-i*.003;
        vertex(r*v,digit?0:r*v,z*r,toeX,toeY,(i===3?.35:.68)+.23*v);
      }
      tube(offset,n,knot);
    }
    const geometry=new T.BufferGeometry(),rest=new Float32Array(pos);
    geometry.setIndex(ix);geometry.userData.species=bird.id;
    const attr=new T.BufferAttribute(rest.slice(),3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',attr);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    const p=attr.array,origin=new T.Vector3(),q=new T.Quaternion();
    const rig={geometry,q,origin,screen:new Float32Array(rest.length/3*2),
      headStart,feetStart,tail,neck,knot,bill:new T.Vector3(),pose};
    // Intersect the slope of the tree with a line through each claw.
    // A polygonal trunk is the intersection of its inward half-planes.
    // Compute the normals only when the grip moves around the bole.
    const planes=new Float64Array(24);
    let lastHeading,profile,facets=0,rx,rz,radius,taper,centre;
    const axis=new T.Vector3(),up=new T.Vector3(),sideways=new T.Vector3(),frame=new T.Matrix4();
    let cut,bodyLength,heightRow,planted=false,reuse=false,lastHeight,lastLength;
    const contacts=new Float64Array(10);
    function barkRadius(row,angle){
      const u=((angle+cut.yaw+4*PI)*48/PI)%96;
      const k=Math.floor(row)*96,f=row%1,r=cut.rims;
      const a=k+Math.floor(u),b=a===k+95?k:a+1;
      return cut.k*blend(blend(r[a],r[b],u%1),blend(r[a+96],r[b+96],u%1),f);
    }
    // Resolve a short distance along the actual normal of a leaning
    // stem. Only visible close birds on the scanned trail take this path.
    function scanned(y,z,slot){
      if(reuse&&slot>=0)return contacts[slot];
      const ux=origin.x+bodyLength*(up.x*y+sideways.x*z);
      const uz=origin.z+bodyLength*(up.z*y+sideways.z*z);
      const row=heightRow+bodyLength*cut.perMetre*(up.y*y+sideways.y*z);
      let q=0;
      for(let i=0;i<3;i++){
        const t=clamp(row+cut.perMetre*axis.y*q,0,35.9999),c=cut.centres;
        const k=Math.floor(t)*2,f=t%1;
        const x=ux+axis.x*q-blend(c[k],c[k+2],f);
        const d=uz+axis.z*q-blend(c[k+1],c[k+3],f);
        q+=(hypot(x,d)-barkRadius(t,Math.atan2(d,x)))*up.y;
      }
      if(planted&&slot>=0){
        const uy=origin.y+bodyLength*(up.y*y+sideways.y*z);
        q+=cut.contact(ux+q*axis.x,uy+q*axis.y,uz+q*axis.z,axis);
        return contacts[slot]=clamp(q/bodyLength,-.19,.19);
      }
      return clamp(q/bodyLength,-.155,.155);
    }
    function surface(y,z,slot=-1){
      if(cut)return scanned(y,z,slot);
      const x=centre+rx*y,lateral=z-rz*y,r=radius+taper*y;
      if(!facets)return x-Math.sqrt(max(.001,r*r-lateral*lateral));
      let near=-Infinity;
      for(let i=0;i<facets;i+=2)near=max(near,planes[i]*r+planes[i+1]*lateral);
      return x+near;
    }
    let index=0;
    function joint(x,y,z,leg=false){
      for(let j=0;j<knot;j++,index+=3){
        p[index]=x+rest[index];p[index+1]=y+rest[index+1];
        p[index+2]=z+rest[index+2];
        if(leg)p[index]-=rest[index+1]*.66;
      }
    }
    const billAngle=-Math.atan2(billY,billX);
    function pose(a,camera,cam,focal,length){
      const g=a.climb,b=g.profile,X=a.trunk[0]-a.x,Z=a.trunk[1]-a.z;
      const r=hypot(X,Z)||.001,vx=X/r,vz=Z/r,heading=Math.atan2(vz,vx);
      const height=b?a.y-b[1]:0,leanX=b?.[4]||0,leanZ=b?.[5]||0;
      cut=b?.skin;bodyLength=length;
      taper=b?.[6]||0;
      rx=leanX*vx+leanZ*vz;rz=-leanX*vz+leanZ*vx;
      radius=((b?.[3]||r)+height*taper)/length;
      centre=r/length;
      origin.set(a.x+height*leanX,a.y,a.z+height*leanZ);
      if(cut){
        // Ray-test a toe tip or the tail just once per planted grip.
        reuse=planted&&!g.reach&&lastHeight===height&&lastLength===length&&lastHeading===heading&&profile===b;
        planted=!g.reach;lastHeight=height;lastLength=length;
        heightRow=9+cut.perMetre*height;
        const above=heightRow+cut.perMetre*.15,c=cut.centres;
        const k=Math.floor(above)*2,f=above%1,outward=Math.atan2(-vz,-vx);
        const r0=barkRadius(heightRow,outward),r1=barkRadius(above,outward);
        const back=blend(c[k],c[k+2],f),far=blend(c[k+1],c[k+3],f);
        origin.set(a.trunk[0]-r0*vx,a.y,a.trunk[1]-r0*vz);
        up.set(back-r1*vx-origin.x,.15,far-r1*vz-origin.z).normalize();
        axis.set(vx,0,vz);
        sideways.crossVectors(axis,up).normalize();
        axis.crossVectors(up,sideways);
        q.setFromRotationMatrix(frame.makeBasis(axis,up,sideways));
      }else q.set(0,-sin(heading*.5),0,cos(heading*.5));
      if(heading!==lastHeading||profile!==b){
        const n=b?.[7]||0,angle=b?.[8]||0;
        profile=b;lastHeading=heading;facets=0;
        for(let j=0;j<n;j++){
          const normal=PI/2-angle+(2*j+1)*PI/n-heading,c=cos(normal);
          if(c<-.001){
            planes[facets++]=cos(PI/n)/c;
            planes[facets++]=-sin(normal)/c;
          }
        }
      }
      const toe=surface(0,0,9),alert=a.notice?.amount||0;
      const hit=g.strike*(1-alert),load=g.brace||0;
      const press=.031*hit-.023*load-.067*g.reach;
      const front=toe+press;
      for(let k=0;k<tail*3;k+=3){
        const y=rest[k+1];
        p[k]=front+rest[k]+y*.043*hit;
        p[k+1]=y-.019*load+.015*g.reach;
        p[k+2]=rest[k+2];
      }
      // Stiff rectrices form the third support. The tip stays planted
      // during the entire strike, separate from recoil of the rump.
      const tailY=-.366+.022*g.reach,tailX=surface(tailY,0,8);
      for(let k=tail*3;k<neck*3;k+=3){
        const f=rest[k+1];
        p[k]=blend(front-.278,tailX-.004,f)+rest[k]-.042*f*(1-f);
        p[k+1]=blend(.099-.019*load,tailY,f);
        p[k+2]=rest[k+2];
      }
      const scan=g.scan*(1-hit)*(1-alert);
      const pitch=billAngle+(.106+.078*scan+.13*g.wind)*(1-hit)+(a.notice?.pitch||0);
      const yaw=.32*scan+clamp((a.notice?.yaw||0)*.79,-1.43,1.43);
      const c=cos(pitch),s=sin(pitch),cy=cos(yaw),sy=sin(yaw);
      const hy=.483+.011*scan-.018*hit+.022*alert-.012*load;
      const tipY=hy+billX*s+billY*c,reach=billX*c-billY*s;
      const gap=(.115+.061*g.wind+.012*scan)*(1-hit)+.014*g.reach;
      const hx=surface(tipY,reach*sy)-reach*cy-gap-
        max(0,.147-reach*cy-gap)*(1-hit);
      for(let k=neck*3;k<headStart*3;k+=3){
        const f=rest[k+1];
        p[k]=blend(front-.214,hx-.039,f)+rest[k];
        p[k+1]=blend(.277,hy-.01,f);
        p[k+2]=rest[k+2]-.043*sy*f;
      }
      for(let k=headStart*3;k<feetStart*3;k+=3){
        const x=rest[k]*c-rest[k+1]*s;
        p[k]=hx+x*cy-rest[k+2]*sy;
        p[k+1]=hy+rest[k]*s+rest[k+1]*c;
        p[k+2]=x*sy+rest[k+2]*cy;
      }
      rig.bill.set(hx+reach*cy,tipY,reach*sy).applyQuaternion(q).multiplyScalar(length).add(origin);
      index=feetStart*3;
      for(let leg=0;leg<2;leg++){
        const side=leg?1:-1;
        // The leading foot releases first. Both feet tuck briefly during
        // a short bound. The second grip closes as the tail braces again.
        const v=ease((g.grip-((leg+g.step)%2?.184:.037))/.735);
        const lift=4*v*(1-v),offset=v-g.grip;
        const y=side*.042+(offset*g.rise-.008*g.reach)/length+.036*lift;
        const z=side*min(.075,.34*radius)-radius*sin(g.angle*offset);
        const x=surface(y,z)-.018-.079*lift;
        joint(front-.164,.108+side*.018,side*.063,true);
        joint((front+x)*.5-.089-.054*lift,y-.012+.051*lift,z*.94,true);
        joint(x,y,z,true);
        for(let toe=0;toe<4;toe++){
          const up=toe<2?1:-1,outer=toe%2;
          const dy=up*(outer?.066:.109),dz=side*(outer?.053:-.023);
          for(let j=0;j<=3;j++){
            const f=j/3,h=y+dy*f,w=z+dz*f;
            joint(surface(h,w,j===3?leg*4+toe:-1)-.079*lift-(j===3?0:j===2?.024:.018),h,w);
          }
        }
      }
      attr.needsUpdate=true;
      point.set(hx,hy,0).multiplyScalar(length).applyQuaternion(q).add(origin).sub(camera.position).normalize();
      const lateral=-point.dot(across.set(-sy,0,cy).applyQuaternion(q)),near=lateral<0?-depth:depth;
      const hidden=behindHead(lateral,-point.dot(across.set(cy*c,s,sy*c).applyQuaternion(q)));
      return projectMesh(rig,camera,cam,focal,length,hx-sy*near,hy,cy*near,hidden);
    }
    return rig;
  }
  // Bank birds have long tarsi and very different bill lengths. Locate the
  // belly, nape, eye and bill on each silhouette once, then keep them as
  // separate sections of one indexed mesh. No extra per-bird draw calls.
  function bankBird(bird,compact,parts){
    const {fx,fy,ex,ey,cell,opaque,column,vertex,tube,sides,pos,index,uv,color}=parts;
    const key=Wildlife.behavior(bird.id).key,tall=key==='stalk'||key==='stride'||key==='sweep';
    const radius=clamp(ey*1.08,.054,tall?.108:.14);
    const skull=ex-.51*radius;
    const rowMax=Math.floor(fy/cell);
    let hem=fy*.63,toneX=fx,toneY=hem,thick=0;
    for(let j=Math.floor(rowMax*.868);j>rowMax*.4;j--){
      // Reject the trailing edge of a long wing, and find a texel in
      // the actual leg rather than tinting it with a breast feather.
      let widest=0;
      for(let i=0;i<96;i++)if(opaque(i,j)){
        const x=i;
        while(opaque(i,j))i++;
        if(i<fx*96-5||x>fx*96+6)continue;
        widest=max(widest,i-x);
        if(j>rowMax*.713&&i-x<8&&i-x>thick){
          toneX=(x+i)/192;toneY=(j+.5)*cell;thick=i-x;
        }
      }
      if(widest>14){hem=(j+.5)*cell;break}
    }
    const height=fy-hem;
    const backY=ey+(hem-ey)*(tall?.402:.189);
    const sections=[];
    for(let i=0;i<96;i++){
      const x=(i+.5)/96;
      const shoulder=ease((x-fx+.27)/.38);
      const lo=backY*(.698+.302*shoulder);
      const hi=x<fx-.16?min(fy*.88,hem+.21):hem;
      const col=column(x,lo,hi,hem*.78);
      if(!col||col.bottom-col.top<.012||col.bottom<backY+.076)continue;
      if(x>ex+.058&&col.bottom<hem-.102)continue;
      if(x>ex+.126)break;
      const prev=sections.at(-1);
      if(prev&&x-prev.x>.04&&x>skull)break;
      sections.push({x,...col});
    }
    if(sections.length<8)return null;
    const first=sections[0].x,last=sections.at(-1).x,span=last-first;
    const count=compact?16:30;
    let depth=0;
    for(let i=0;i<=count;i++){
      const f=i/count,n=Math.round(f*(sections.length-1)),col=sections[n];
      const a=sections[max(0,n-3)],b=sections[min(n+3,sections.length-1)];
      const mid=(col.top+col.bottom)*.5;
      const y=blend(mid,(a.top+a.bottom+b.top+b.bottom)*.25,.58);
      const r=blend((col.bottom-col.top)*.5,(a.bottom-a.top+b.bottom-b.top)*.25,.42);
      const rim=Math.sqrt(min(1,.025+(last-col.x)/.105,.08+(col.x-first)/.097));
      const d=min(.198,r*.87,span*.272)*rim;
      depth=max(d,depth);
      for(let j=0;j<sides;j++){
        const v=cos(2*PI*j/sides),z=sin(2*PI*j/sides);
        vertex(col.x-fx,fy-y+v*r*(.57+.43*rim),z*d,col.x,mid-v*(col.bottom-col.top)*.451,.926+.083*abs(z)+.052*v);
      }
    }
    tube(0,count,sides);
    const seat=sections[Math.floor(.757*(sections.length-1))];
    const bx=seat.x-fx,by=fy-blend(seat.top,seat.bottom,.35);
    const neck=pos.length/3,n=compact?8:14;
    const centres=new Float32Array(3*(n+1)),guide=new Float32Array(n+1);
    let previous=skull;
    for(let i=0;i<=n;i++){
      const f=i/n,y=blend(ey+.27*radius,fy-by,f);
      const row=Math.round(y/cell-.5);
      let lo=skull-.04,hi=skull+.04,best=-Infinity;
      for(let j=0;j<96;j++)if(opaque(j,row)){
        const x=j;
        while(opaque(j,row))j++;
        const d=abs((x+j)/192-previous);
        const score=min(j-x,12)-112*d;
        if(score>best){best=score;lo=(x+.39)/96;hi=(j-.39)/96}
      }
      const width=max(0,(hi-lo)*.5);
      // Hide the first and last rings in the skull and chest. A
      // slimmer mid-neck and gradual flare avoid square cut ends on
      // cranes and spoonbills at full extension.
      const stem=radius*(tall?.717:.883);
      const r=stem*(.85+.15*ease(f/.27))+
        ease((f-.38)/.62)*min(depth*.223,.036)-stem*.36*ease((f-.79)/.21);
      const u=clamp(previous,lo+min(r,width),hi-min(r,width));
      previous=u;
      guide[i]=blend(blend(skull-fx,bx,f),u-fx,ease(f/.31)*ease((1-f)/.39));
      for(let j=0;j<sides;j++){
        const v=cos(j*2*PI/sides),z=sin(j*2*PI/sides);
        vertex(v*r,f,z*r*.91,clamp(u+v*r*.81,lo,hi),y,.92+.091*abs(z));
      }
    }
    for(let k=0;k<2;k++)for(let i=1;i<n;i++)guide[i]=(guide[i-1]+2*guide[i]+guide[i+1])*.25;
    tube(neck,n,sides);
    // Follow the bill in the image. In a spoonbill the tip may lie
    // several eye heights below the crown, with air above the spoon.
    const headStart=pos.length/3,head=compact?14:24,pupil=compact?6:10;
    let front=.994,tipY=ey;
    outer:for(let i=95;i>=Math.floor(ex*96);i--){
      for(let j=0;j<min(94,hem*.88/cell);j++)if(opaque(i,j)){
        let end=j+1;
        while(opaque(i,end))end++;
        front=(i+.47)/96;tipY=(j+end)*.5*cell;break outer;
      }
    }
    let back=Math.floor(ex*96);
    while(opaque(back-1,Math.floor(ey/cell))&&back>96*(ex-.236))back--;
    let eyeDepth=radius*.71,tipX=front-skull,billY=ey-tipY;
    for(let i=0;i<=head;i++){
      const f=max(0,(i-pupil)/(head-pupil));
      const x=i<=pupil?blend((back+.49)/96,ex,i/pupil):blend(ex,front,f);
      const h=blend(ey,tipY,f),chin=h+radius*blend(1.09,.66,ease(f/.55));
      const col=column(x,max(0,h-radius*1.55),chin,h);
      const top=col?.top??h-.006,bottom=col?.bottom??h+.006;
      const cap=Math.sqrt(.018+.982*ease(i/(pupil*.752)));
      const mid=(top+bottom)*.5,r=max(.003,(bottom-top)*.5)*cap;
      const width=min(radius,r*(1.04-.43*ease(f/.6)));
      if(i===pupil)eyeDepth=width*Math.sqrt(max(.08,1-((ey-mid)/r)**2));
      if(i===head)billY=ey-mid;
      for(let j=0;j<sides;j++){
        const v=cos(2*PI*j/sides),z=sin(2*PI*j/sides);
        vertex(x-skull,ey-mid+v*r,z*width,x,mid-.94*v*r,.951+.049*abs(z)+.047*v);
      }
    }
    tube(headStart,head,sides);
    const feetStart=pos.length/3,knot=compact?3:5,rad=clamp(.0041*thick,.006,tall?.013:.016);
    for(let leg=0;leg<2;leg++)for(let digit=0;digit<3;digit++){
      const offset=pos.length/3;
      for(let i=0;i<3;i++)for(let j=0;j<knot;j++){
        const v=cos(2*PI*j/knot),z=sin(2*PI*j/knot);
        const r=rad*(digit?(i===2?.18:.59):i===1?1.09:.89);
        vertex(digit?0:v*r,digit?v*r:0,z*r,toneX,toneY,.751+.176*v);
      }
      tube(offset,2,knot);
    }
    const geometry=new T.BufferGeometry(),rest=new Float32Array(pos);
    const attr=new T.BufferAttribute(rest.slice(),3).setUsage(T.DynamicDrawUsage);
    geometry.setIndex(index);geometry.userData.species=bird.id;
    geometry.setAttribute('position',attr);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
    const p=attr.array,q=new T.Quaternion(),origin=new T.Vector3(),bill=new T.Vector3();
    const grip=new T.Vector3();
    const rig={geometry,origin,q,screen:new Float32Array(2*attr.count),neck,headStart,feetStart,bill,grip,knot,pose};
    let k;
    function joint(x,y,z){
      for(let j=0;j<knot;j++,k+=3){
        p[k]=x+rest[k];p[k+1]=y+rest[k+1];p[k+2]=z+rest[k+2];
      }
    }
    const tipAngle=Math.atan2(billY,tipX),neckLength=fy-ey-by;
    const axis=new T.Vector3(),rightAxis=new T.Vector3(),normal=new T.Vector3();
    function pose(a,camera,cam,focal,length,detail){
      const g=a.reach,d=g.amount,w=g.swallow,watch=a.notice?.amount||0;
      const sight=g.check,settle=g.settle,sign=g.lead?1:-1;
      const pick=g.pick||0,freeze=(g.freeze||0)*(1-watch),rock=g.rock||0;
      const idle=detail*(1-d)*(1-watch),beat=a.time*(a.tempo?.tempo||1)+a.phase;
      const shift=idle*.006*sin(beat*3.26)+.039*d;
      const sway=-sign*.031*settle;
      const drop=height*(.107*d+.048*settle)+idle*.004*sin(beat*2.68);
      const lean=-g.lean*d-.057*sight+.047*watch+(.102*freeze-.149*rock+.075*pick)*(1-d);
      const c=cos(lean),s=sin(lean);
      origin.set(a.x,a.y,a.z);
      q.set(0,-sin(a.bearing*.5),0,cos(a.bearing*.5));
      for(k=0;k<3*neck;k+=3){
        const x=rest[k],y=rest[k+1]-height;
        p[k]=x*c-y*s+shift;p[k+1]=height+y*c+x*s-drop;p[k+2]=rest[k+2]+sway;
      }
      const ax=bx*c-(by-height)*s+shift,ay=height+(by-height)*c+bx*s-drop;
      const yaw=(a.notice?.yaw||0)+g.side*.83+idle*(.223*sin(beat*2.38)+.126*sin(beat*1.03));
      const pitch=blend(.042*idle*sin(beat*3.14)-.24*sight+.34*w+.64*pick+1.02*freeze+
        (a.notice?.pitch||0),-g.angle-tipAngle,d);
      const ch=cos(yaw),sh=sin(yaw),cp=cos(pitch),sp=sin(pitch);
      const reach=tipX*cp-billY*sp,tipHeight=tipX*sp+billY*cp;
      const neckDrop=fy-ey-drop-.055*sight+.075*watch+.046*w+.124*freeze+.044*pick;
      const reachAtContact=bx*cos(g.lean)+(by-height)*sin(g.lean)+.039;
      const billSpan=hypot(tipX,billY)*cos(g.angle);
      const extend=g.hunt&&a.water.remaining!=null?
        clamp(a.water.remaining/length-reachAtContact-billSpan,.12,min(.56,.21+.65*neckLength)):tall?.31:.196;
      const hx=blend(skull-fx+.109*sight+.037*w-.056*watch+shift-.068*freeze+.061*pick,ax+extend*ch,d);
      const target=a.water?(a.water.line-a.y)/length:0;
      const hy=blend(neckDrop,target-tipHeight-.007,d),hz=sway+(.051+extend*d)*sh;
      if(g.hunt&&a.spray){
        // The strike is attached to the *world* tip at full reach.
        // It must not follow a retracting neck, the lens or the fish.
        const offset=(reachAtContact+extend+billSpan)*length-a.water.remaining;
        a.spray.x=a.water.contact[0]+offset*cos(a.bearing);
        a.spray.z=a.water.contact[2]+offset*sin(a.bearing);
      }else if(!g.hunt&&a.water?.wavePhase!=null){
        const h=.83*g.mark,dist=extend+billSpan;
        const u=reachAtContact+dist*cos(h);
        const v=(.051+dist)*sin(h);
        a.water.impact={x:a.x+length*(u*cos(a.bearing)-v*sin(a.bearing)),
          z:a.z+length*(u*sin(a.bearing)+v*cos(a.bearing))};
      }
      // Rotate each cross-section with the changing neck tangent.
      // A short folded S straightens during the strike.
      for(let i=0;i<=n;i++){
        const f=i/n,bend=4*f*(1-f),j=i*3;
        const curve=(guide[i]-blend(skull-fx,bx,f))*(1-d)*(1-.85*watch)*(tall?.78:1);
        const arch=neckLength*bend*d*(tall?.217:.175);
        centres[j]=blend(hx,ax,f)+curve+arch*ch;
        centres[j+1]=blend(hy,ay,f)+arch*.27;
        centres[j+2]=blend(hz,sway,f)+arch*.768*sh;
      }
      k=neck*3;
      for(let i=0;i<=n;i++){
        const l=max(0,i-1)*3,r=min(n,i+1)*3,j=i*3;
        axis.set(centres[l]-centres[r],centres[l+1]-centres[r+1],centres[l+2]-centres[r+2]).normalize();
        normal.set(axis.y,-axis.x,0).normalize();
        rightAxis.crossVectors(normal,axis);
        for(let u=0;u<sides;u++,k+=3){
          p[k]=centres[j]+rest[k]*normal.x+rest[k+2]*rightAxis.x;
          p[k+1]=centres[j+1]+rest[k]*normal.y+rest[k+2]*rightAxis.y;
          p[k+2]=centres[j+2]+rest[k+2]*rightAxis.z;
        }
      }
      for(;k<3*feetStart;k+=3){
        const x=rest[k]*cp-rest[k+1]*sp;
        p[k]=hx+x*ch-rest[k+2]*sh;
        p[k+1]=hy+rest[k]*sp+rest[k+1]*cp;
        p[k+2]=hz+x*sh+rest[k+2]*ch;
      }
      bill.set(hx+reach*ch,hy+tipHeight,hz+reach*sh).multiplyScalar(length).applyQuaternion(q).add(origin);
      if(a.fish){
        const slide=.89-.646*(a.action?.swallow||0);
        grip.set(hx+slide*reach*ch,hy+slide*tipHeight,hz+slide*reach*sh);
      }
      for(let leg=0;leg<2;leg++){
        const side=leg?1:-1,foot=g.hunt&&a.water.feet?.[leg];
        const lift=foot?foot.lift:leg===g.lead?settle:0;
        let x=side*.051+.042*lift,y=.004+.22*height*lift,z=side*.38*depth;
        if(g.stir&&leg===g.lead){
          x+=.092*g.stir;z+=side*.046*g.stir;
        }
        if(foot){
          const u=(foot.x-a.x)/length,v=(foot.z-a.z)/length;
          x=u*cos(a.bearing)+v*sin(a.bearing);
          z=v*cos(a.bearing)-u*sin(a.bearing);
          y=.004+(foot.y-a.y)/length;
        }else if(g.hunt&&bird.id===6){
          x=side*.0465/length;z=side*.043/length;
        }
        joint(.024+shift+.016*side,height+.055-drop,z*.65+sway);
        joint(-.036+.041*side+.42*shift-.052*lift+(foot?.42*x:0),
          height*.545-.55*drop+.073*lift,z+.43*sway);
        joint(x,y,z);
        const fold=foot?lift:0;
        for(const toe of [-1,1]){
          joint(x-.016,y,z);joint(x+.051-.014*fold,y+.006-.028*fold,z+toe*.022);
          joint(x+.097-.036*fold,y-.004-.057*fold,z+toe*(.039-.013*fold));
        }
      }
      attr.needsUpdate=true;
      const eyeX=hx+(ex-skull)*cp*ch,eyeY=hy+(ex-skull)*sp,eyeZ=hz+(ex-skull)*cp*sh;
      point.set(eyeX,eyeY,eyeZ).multiplyScalar(length).applyQuaternion(q).add(origin);
      const lateral=-across.set(-sh,0,ch).applyQuaternion(q).dot(point.sub(camera.position).normalize());
      const near=lateral<0?-eyeDepth:eyeDepth;
      const hidden=behindHead(lateral,-point.dot(across.set(ch*cp,sp,sh*cp).applyQuaternion(q)));
      return projectMesh(rig,camera,cam,focal,length,eyeX-near*sh,eyeY,eyeZ+near*ch,hidden);
    }
    return rig;
  }
  // Sculpt a folded bird from the same plumage and alpha mask used by the
  // flight rig. Sample once, in bill-right image widths, relative to its feet.
  // The head has its own mesh rings so looking back never turns the breast.
  // Complement the primary gait or feeding action. Local translations are
  // in skull radii. One scratch pose belongs to the rig, not to the species:
  // comparing, focusing and exposing a frame cannot advance any clock.
  function fieldPose(m,kind,u,amount,variation,turn,follow,flick){
    let yaw=0,pitch=0,roll=0,lean=0,reach=0,lift=0,tail=0,fan=0,swing=0,cover=0,jaw=0;
    if(amount>.002){
      const side=variation>0?1:-1;
      // Approach, precise contact, follow-through. A second smaller motion
      // is offset from the first, leaving a quiet interval before the repeat.
      const a=follow,b=pulse(u,1.09,.19,.085,.26),c=pulse(u,1.61,.13,.036,.21);
      switch(kind){
        case 'hang':
          lean=-.12*a;pitch=-.51*a+.14*b;roll=side*.42*a;reach=.42*a;tail=.18*a;break;
        case 'balance':
          lean=-.08*a;pitch=-.27*a+.14*b;tail=-.28*a+.16*b;swing=.082*side*b;cover=.15*c;break;
        case 'leaflet':case 'peek':
          roll=.35*side*turn;pitch=-.21*a-.26*c;reach=.47*b+.21*c;lift=.25*a;cover=.18*flick;break;
        case 'reed':
          lift=.32*a-.18*b;yaw=side*(.46*turn-.29*b);pitch=-.39*b;tail=.17*a;lean=-.06*b;break;
        case 'twitch':case 'sally':case 'air':
          pitch=.27*turn+.17*a-.17*b;lift=.19*a;reach=.39*b;lean=-.085*b;
          cover=.44*c+.31*max(0,flick);fan=.3*c;break;
        case 'nectar':
          pitch=-.29*turn-.23*b;reach=.55*a+.36*b;lift=-.19*a;lean=-.091*a;tail=.16*b;break;
        case 'fruit':case 'toss':
          pitch=-.29*a+(kind==='toss'?.63:.47)*c;
          lean=-.06*a;reach=.34*a-.17*c;lift=.24*c;jaw=.58*b+.42*c;break;
        case 'crack':case 'husk':case 'seed':{
          const nip=b*(.5+.5*cos((kind==='crack'?41:59)*u));
          pitch=-.15*a+.13*c+.08*nip;roll=.19*side*a;jaw=.64*nip+.38*c;lift=.092*nip;break;
        }
        case 'quiver':case 'cock':
          tail=(kind==='cock'?.31:.16)*a+.105*a*sin(u*32)+.1*c;fan=.3*a;
          pitch=-.22*turn;cover=.18*max(0,flick);break;
        case 'fork':
          fan=.72*turn+.35*c;tail=.21*b;swing=.059*side*b;pitch=.17*turn-.19*b;break;
        case 'swing':case 'streamer':case 'brush':
          swing=side*(.096*a-.071*b);tail=.14*turn-.1*b;lean=-.087*turn;cover=.17*c;break;
        case 'wag':case 'rock':case 'march':
          tail=.23*turn-.12*a+.15*c;lift=.18*b;roll=side*.15*b;pitch=-.15*a;break;
        case 'listen':case 'leaf':case 'crow':case 'pry':
          roll=side*(kind==='listen'?.41:.28)*a;pitch=-.17*a-.37*b+.085*c;
          yaw=side*(.25*turn-.43*b);lean=-.069*b;reach=.41*b;lift=.18*c;jaw=.31*c;break;
        case 'bob':
          reach=.48*turn-.18*a+.33*c;lift=-.12*b;lean=-.065*a;pitch=.1*a-.2*b;break;
        case 'scratch':case 'train':case 'probe':case 'sew':
          lean=-.095*a;reach=.39*a;pitch=-.26*a+.23*b;
          swing=(kind==='train'?.106:.043)*side*a;tail=.095*b;fan=.16*c;break;
        case 'twist':
          roll=.37*side*a;yaw=side*(.69*turn-.71*b);pitch=.21*a-.25*c;lift=.23*a;break;
        case 'cuckoo':
          lean=.12*a;lift=.26*a;fan=.59*b;tail=-.17*turn;jaw=.39*c;break;
        case 'sight':case 'stake':case 'watch':case 'quarter':case 'track':case 'hover':
          // Head first, then shoulders. A hunting bird keeps its gaze
          // almost fixed while the body shifts along the observation line.
          yaw=.29*side*turn;pitch=-.31*turn-.16*b;roll=.148*side*a;
          reach=.42*a;lift=kind==='sight'?.24*(c-b):.13*b;lean=-.094*a;fan=kind==='hover'?.38*b:0;break;
        case 'flick':
          yaw=side*(.72*b-.58*c);pitch=.29*max(0,flick);reach=.25*a;jaw=.62*c;break;
        case 'dip':case 'skim':case 'float':case 'scoop':
          pitch=-.31*turn+.17*b;reach=.32*a;lift=.17*b;roll=side*.17*a;break;
        case 'coot':case 'lily':case 'sneak':case 'pair':
          reach=.33*turn+.19*c;lift=.18*b;tail=.23*c;pitch=-.16*a;break;
        case 'bottom':case 'dabchick':case 'pursuit':
          reach=.42*a;lift=-.23*a;pitch=-.33*turn+.12*c;lean=-.07*a;break;
        case 'swan':case 'graze':case 'crop':case 'upend':case 'filter':
          lift=.21*a;yaw=side*.32*turn;pitch=-.13*b+.12*c;jaw=.33*b;break;
        case 'dry':case 'still':
          yaw=side*.38*turn;lift=.18*a;pitch=.15*b;break;
      }
    }
    m.yaw=yaw*amount;m.pitch=pitch*amount;m.roll=roll*amount;
    m.reach=reach*amount;m.lift=lift*amount;m.lean=lean*amount;
    m.tail=tail*amount;m.fan=fan*amount;m.swing=swing*amount;
    m.cover=cover*amount;m.jaw=jaw*amount;
  }
  const swimBelly=id=>id===80?.685:id===81?.704:id===109?.74:0;
  const swimDepth=run=>.094-(run?run.drive*(.294+.056*run.spring):0);
  function folded(bird,image,mask,eye,right,water,compact=false,bank=false){
    const aspect=image.height/image.width;
    // Standing plates need a belly pivot on the water. Only the two
    // rails can raise their legs above it. Phalaropes keep paddling.
    const skimmer=water&&[30,51,52,53,56,59,331].includes(bird.id);
    const grazer=skimmer||water&&typeof Wildlife!=='undefined'&&Wildlife.behavior(bird.id).key==='graze';
    const belly=water&&swimBelly(bird.id),rail=water&&(bird.id===80||bird.id===81);
    let fx=right?bird.fx:1-bird.fx,fy=(belly||bird.fy)*aspect;
    const ex=right?eye[0]:1-eye[0],ey=eye[1]*aspect;
    const stride=mask.length===9216?1:4;
    const opaque=(i,j)=>i>=0&&i<96&&j>=0&&j<96&&mask[(j*96+(right?i:95-i)+1)*stride-1]>115;
    const pos=[],uv=[],color=[],index=[],weights=[];
    // The running rails share the same mesh budget as a perched bird,
    // including toes and flight feathers. Thin the contour rings first.
    const sides=rail?(compact?6:14):compact?8:16;
    function vertex(x,y,z,u,v,luma,tail=0,wing=0,neck=0){
      pos.push(x,y,z);
      uv.push(right?u:1-u,1-v/aspect);
      color.push(luma,luma,luma);
      weights.push(tail,wing,neck);
    }
    function tube(offset,count,n){
      for(let i=offset,end=offset+count*n;i<end;i+=n)
        for(let j=0;j<n;j++){
          const a=i+j,b=i+(j+1)%n;
          index.push(a,b,a+n,b,b+n,a+n);
        }
      for(const i of [offset,offset+count*n])
        for(let j=1;j<n-1;j++)index.push(i,i+j,i+j+1);
    }
    const cell=aspect/96;
    function column(x,lo,hi,anchor){
      const i=clamp(Math.floor(96*x),0,95),stop=min(96,Math.floor(hi/cell));
      let first=-1,best=-Infinity,top=0,bottom=0;
      for(let j=max(0,Math.floor(lo/cell));j<=stop;j++){
        if(j<stop&&opaque(i,j)){if(first<0)first=j;continue}
        if(first<0)continue;
        const score=j-first-.76*abs((first+j)*.5-anchor/cell);
        if(score>best){best=score;top=(first+.24)*cell;bottom=(j-.24)*cell}
        first=-1;
      }
      return bottom?{top,bottom}:null;
    }
    if(bank)return bankBird(bird,compact,{fx,fy,ex,ey,cell,opaque,column,vertex,tube,sides,pos,index,uv,color});
    // Some long-tailed plates name the very bottom of the tail as the
    // anchor. Locate the actual toes under the breast for these plates.
    if(!water&&(fx<.25||fx>.83)){
      fx=clamp(ex-.168,.43,.73);
      for(let j=94;j>47;j--){
        let n=0,sum=0;
        for(let i=Math.round(fx*96)-9;i<fx*96+9;i++)if(opaque(i,j)){sum+=i+.5;n++}
        if(n){fy=(j+.65)*cell;fx=sum/(96*n);break}
      }
    }
    const radius=clamp(ey*1.16,.063,min(.178,(fy-ey)*.41));
    const skull=ex-radius*.44,hinge=skull-fx;
    const leg=water?0:clamp((fy-ey)*.163,.04,.153);
    // Locate the chest separately from the bill and ignore stray toes.
    const breastY=water?max(ey+radius*.83,fy*.51):ey+radius*.79;
    // Keep the upper nape out of the shoulder mesh. A short tapered
    // neck joins the same photographed plumage to the mobile skull.
    const jointed=!water&&fy-ey>1.98*radius&&typeof Wildlife!=='undefined'&&
      (Wildlife.habit(bird.id)[0].includes('ground')||bird.id===23);
    const baseY=jointed?ey+.44*(fy-ey):breastY;
    let front=0;
    for(let i=95;i>0&&!front;i--)for(let j=Math.ceil(breastY/cell);j<(fy-leg)/cell-1;j++)
      if(opaque(i,j)&&opaque(i,j+1)){front=(i+.57)/96;break}
    front=front||ex;
    const profiles=[];
    let depth=0;
    for(let i=0;i<96;i++){
      const x=(i+.5)/96;
      if(x>front)break;
      const throat=ease((x-skull+1.35*radius)/(1.19*radius));
      const cut=grazer?fy*.62*ease((x-fx+.115)/.245):
        water?breastY*ease((x-fx+.026)/max(.05,ex-fx-radius)):jointed?
        baseY*(.83+.14*ease((x-skull+.63*radius)/radius))*ease((x-skull+3.72*radius)/(2.38*radius)):breastY*throat;
      const chest=column(x,cut,x<fx-.15&&!belly?aspect:fy-leg,fy*.68);
      if(!chest)continue;
      const r=.5*(chest.bottom-chest.top);
      const z=min(.195,r*.85,(fy-ey)*.34);
      profiles.push({x,...chest,z,throat});
      depth=max(depth,z);
    }
    if(grazer){
      // Isolated, sub-pixel tail barbs do not form a solid primary.
      while(profiles.length>4&&profiles[0].x<.11&&profiles[0].bottom-profiles[0].top<.036)profiles.shift();
    }
    if(profiles.length<4)return null;
    const first=profiles[0].x,last=profiles.at(-1).x;
    const span=last-first;
    const root=fx-.17;
    const count=rail?(compact?12:33):compact?20:36;
    for(let i=0;i<=count;i++){
      const n=Math.round((profiles.length-1)*i/count),p=profiles[n];
      const l=profiles[max(0,n-1)],r=profiles[min(profiles.length-1,n+1)];
      let top=p.top,bottom=p.bottom;
      if(jointed||grazer){
        // Smooth a sharp shoulder left by removing the head from the
        // silhouette. Keep texture coordinates on the original feather.
        const a=profiles[max(0,n-8)],b=profiles[min(profiles.length-1,n+8)];
        top=min(bottom-.002,max(top,(a.top+2*top+b.top)*.25));
        if(p.x<root&&bottom-p.top<.039){
          const l=profiles[max(0,n-3)],r=profiles[min(profiles.length-1,n+3)];
          top=blend(top,(l.top+r.top)*.5,.65);
          bottom=blend(bottom,(l.bottom+r.bottom)*.5,.65);
        }
      }
      const h=(top+bottom)*.5;
      const tail=ease((root-p.x)/max(.06,root-first));
      const rim=Math.sqrt(min(1,(last-p.x+.001)/(depth*.6)));
      const z=blend((l.z+2*p.z+r.z)*.25*rim,max(.019,.24*depth),tail);
      for(let j=0;j<sides;j++){
        const v=cos(2*PI*j/sides),d=sin(2*PI*j/sides);
        const y=h+(h-top)*v;
        const wing=ease((skull-p.x)/.21)*ease((p.x-first)/(.36*span))*max(0,1-v*v);
        const neck=water||jointed?0:p.throat*ease((breastY+radius-y)/(radius*1.3));
        const inset=(1-rim)*.028*(1-v*v);
        const tex=jointed||grazer?clamp(y,p.top,p.bottom):y;
        vertex(p.x-fx,fy-y,d*z,p.x-inset,blend(tex,(p.top+p.bottom)*.5,water?.089:tail>.43?.34:.062),
          .91-.12*v+.089*abs(d),tail,wing,neck);
      }
    }
    tube(0,count,sides);
    const shoulder=pos.length/3;
    if(jointed){
      const offset=pos.length/3,n=compact?3:7;
      for(let i=0;i<=n;i++){
        const f=i/n,y=blend(ey+.32*radius,baseY+.67*radius,f);
        const row=Math.round(y/cell-.5);
        let left=95,right=0;
        for(let j=0;j<96;j++)if(opaque(j,row)){left=min(left,j);right=j}
        const lo=(left+.48)/96,hi=(right+.52)/96;
        const r=max(.01,min((hi-lo)*.5,radius*(.8+1.03*f)));
        const mid=clamp(skull-.67*f*f*radius,lo+r,hi-r);
        const d=blend(radius*.72,min(depth*.77,r*.87),f);
        for(let j=0;j<sides;j++){
          const v=cos(2*PI*j/sides),z=sin(2*PI*j/sides);
          vertex(v*r,f,z*d,mid+v*r*.91,y,.916+.082*abs(z));
        }
      }
      tube(offset,n,sides);
    }
    const stemX=front-fx-.162,stemY=fy*.163;
    const neckAxis=grazer?new Float32Array(26):null;
    const neckRest=grazer?new Float32Array(26):null;
    if(water){
      // A vertical column cuts through the bill, empty air and the breast
      // on long-necked swimmers. Trace the neck horizontally instead.
      const offset=pos.length/3;
      let centre=skull;
      const neckRings=rail?(compact?6:11):12;
      for(let i=0;i<=neckRings;i++){
        const f=i/neckRings,y=blend(ey+.27*radius,fy*(grazer?.69:.89),f),row=Math.round(y/cell-.5);
        let closest=95,distance=96;
        for(let j=0;j<96;j++)if(opaque(j,row)&&abs(j+.5-centre*96)<distance){
          closest=j;distance=abs(j+.5-centre*96);
        }
        let left=closest,right=closest;
        while(opaque(left-1,row))left--;
        while(opaque(right+1,row))right++;
        const low=(left+.5)/96,high=(right+.5)/96;
        const neckRadius=min((high-low)*.5,radius*(.94+f*.53));
        centre=clamp(centre,low+neckRadius,high-neckRadius);
        const join=ease((f-.61)/.39);
        const width=min(neckRadius*(.9+.09*f),depth*(.78-.47*join));
        if(grazer){
          // Keep the first section inside the cheek and bury the last
          // inside the breast. A broad shoulder must not widen the nape.
          const seat=blend(hinge,stemX,f);
          neckRest[2*i]=blend(seat,centre-fx,ease(f/.32)*(1-join));
          neckRest[2*i+1]=blend(fy-ey,stemY,f);
        }
        const r=grazer?min(.078,radius*.90)*(.3+.66*ease(f/.22)+.79*f*f-.51*ease((f-.78)/.22)):0;
        for(let j=0;j<sides;j++){
          const v=cos(2*PI*j/sides),d=sin(2*PI*j/sides);
          const x=centre+v*neckRadius;
          if(grazer)vertex(v*r,f,d*r*.865,
            centre+v*min(r+.013,neckRadius)*.79,y,.932+.068*abs(d));
          else vertex(x-fx+min(0,v)*neckRadius*.91*join,fy-y-.135*fy*join,d*width,
            blend(x,centre,.105),y,.87+.1*abs(d),0,0,1-ease(f));
        }
      }
      if(grazer){
        for(let j=0;j<3;j++)for(let i=2;i<24;i+=2)
          neckRest[i]=(neckRest[i-2]+2*neckRest[i]+neckRest[i+2])*.25;
      }
      tube(offset,neckRings,sides);
    }
    const headStart=pos.length/3;
    const headRings=compact?(rail?8:14):24,pupil=compact?(rail?4:6):11;
    const back=max(.01,skull-1.16*radius);
    let eyeZ=radius*.85;
    for(let i=0;i<=headRings;i++){
      const x=i<=pupil?blend(back,ex,i/pupil):blend(ex,.995,(i-pupil)/(headRings-pupil));
      const chin=water?blend(ey+1.17*radius,max(ey+1.36*radius,fy*.48),ease((x-ex)/radius)):
        ey+radius*(1.05-.45*ease((x-ex)/radius));
      const p=column(x,0,min(chin,fy),ey);
      const cap=Math.sqrt(max(.015,1-((x-skull)/(radius*1.12))**2));
      const top=p?.top??ey-.02*radius,bottom=p?.bottom??ey+.02*radius;
      const mid=(top+bottom)*.5;
      const z=min(max(cap*radius*.97,(bottom-top)*(water?.39:.14)),(bottom-top)*(water?.83:.59));
      if(i===pupil)eyeZ=z*Math.sqrt(max(0,1-((ey-mid)/(mid-top))**2));
      for(let j=0;j<sides;j++){
        const v=cos(2*PI*j/sides),d=sin(2*PI*j/sides);
        const y=mid+(mid-top)*v;
        // The unused head weight stores the lower mandible's influence.
        // It is exactly zero at the pupil and the maxilla.
        const bill=ease((x-ex-radius*.35)/max(.03,.98-ex-radius*.35))*max(0,v);
        vertex(x-skull,ey-y,z*d,x,blend(y,mid,.096*abs(v)),.955-.073*v+.032*abs(d),bill);
      }
    }
    tube(headStart,headRings,sides);
    const feetStart=pos.length/3;
    // Each leg bends at its hock. Toes keep their two separate contacts
    // while the chest rotates, retracting only during the airborne beat.
    if(!water){
      const hue=profiles[Math.floor(profiles.length*.59)];
      const tone=(hue.top+hue.bottom)*.5;
      const hip=profiles.reduce((best,p)=>p.z-1.3*abs(p.x-fx)>best.z-1.3*abs(best.x-fx)?p:best);
      for(const side of [-1,1]){
        const z=side*depth*.39,x=side*.022;
        const toe=(cx,y,cz,r,vertical)=>{
          for(let j=0;j<5;j++){
            const c=cos(j*2*PI/5)*r,d=sin(j*2*PI/5)*r;
            vertex(cx+(vertical?c:0),y+(vertical?0:c),cz+d,hue.x,tone,.36+.06*cos(j*2*PI/5));
          }
        };
        const offset=pos.length/3,rad=clamp(depth*.059,.004,.011);
        toe(hip.x-fx+x*.44,fy-(hip.top+hip.bottom)*.5,z*.65,rad*1.24,true);
        toe(x-.035,leg*.6,z,rad,true);
        toe(x,.004,z,rad*.81,true);
        tube(offset,2,5);
        for(const dir of [-1,1]){
          const origin=pos.length/3;
          toe(x-.025,.003,z,rad*.62,false);
          toe(x+.045,.006,z+dir*.015,rad*.67,false);
          toe(x+.063,-.008,z+dir*.021,rad*.18,false);
          tube(origin,2,5);
        }
      }
    }
    // Add both hocks, long splayed toes and primary feathers to the same
    // draw as the bird. Resting birds exclude them from the draw range.
    const bodyIndices=index.length;
    const feathers=compact?5:8;
    if(rail){
      // Sample the centre of each plate's own tarsus, not the transparent
      // gap between the grey coot leg and the yellow-green moorhen leg.
      const legU=bird.id===81?.365:.391;
      for(const side of [-1,1]){
        for(let part=0;part<5;part++){
          const start=pos.length/3;
          for(let k=0;k<15;k++){
            const rad=(part?(bird.id===81?.016:.008):.015)*(k>=10?.59:1);
            const c=cos(k*2*PI/5),s=sin(k*2*PI/5);
            vertex(part?0:c*rad,part?c*rad:0,s*rad,legU,.825*aspect,.82+.21*c);
          }
          tube(start,2,5);
        }
      }
      // Each flight feather is a tapered ribbon. The roots overlap,
      // the tips separate as the wrist extends.
      for(const side of [-1,1])for(let n=0;n<feathers;n++){
        const start=pos.length/3,f=n/(feathers-1);
        for(let k=0;k<4;k++)for(const edge of [-1,1]){
          const r=k/3,width=(k===3?.38:.69)/feathers;
          const chord=f+edge*width;
          vertex(r,chord,side,.56-.25*r-.127*chord,(.317+.139*chord)*aspect,.96-.19*r);
          const i=pos.length/3-1;
          if(k&&edge===1)index.push(i-3,i-2,i-1,i-1,i-2,i);
        }
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.userData.species=bird.id;
    geometry.setIndex(index);
    const rest=new Float32Array(pos),w=new Float32Array(weights);
    const attr=new T.BufferAttribute(rest.slice(),3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',attr);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
    const q=new T.Quaternion(),origin=new T.Vector3(),screen=new Float32Array(rest.length/3*2);
    const contact={heading:0,ex:0,ey:0,ez:0,eyeZ:0};
    const rig={geometry,q,origin,screen,contact,pose,headStart,feetStart};
    function patter(run,waterY,p,drive,stroke){
      let k=feetStart*3;
      geometry.setDrawRange(0,drive>0?index.length:bodyIndices);
      if(!drive){
        // projectMesh and the eye mask also see the position buffer.
        p.fill(0,k);return;
      }
      function joint(x,y,z){
        for(let i=0;i<5;i++,k+=3){
          p[k]=x+rest[k];p[k+1]=y+rest[k+1];p[k+2]=z+rest[k+2];
        }
      }
      for(let side=-1;side<=1;side+=2){
        // Zero phase is the instant this foot strikes. The toe sweeps
        // backwards at contact while the other leg recovers above water.
        const phase=PI*(run.phase+(side===run.side?0:1));
        const sweep=-sin(phase),raise=(1-cos(phase))*.5;
        const z=side*(bird.id===81?.134:.123),x=sweep*.37*drive;
        const y=waterY-.009+.168*raise*drive;
        joint(-.055,.106,z*.53);
        joint(x*.52-.119,blend(.105,y,.53)+.036*raise,z*.85);
        joint(x,y,z);
        for(let toe=-1;toe<=2;toe++){
          const reach=toe===2?-.07:toe===0?.215:.164;
          const dx=reach*(1-.77*raise),dz=toe===2?0:toe*.081*(1-.66*raise);
          joint(x,y,z);joint(x+dx*.54,y+.012,z+dz*.51);
          joint(x+dx,y+.005+.032*raise,z+dz);
        }
      }
      for(;k<p.length;k+=3){
        const r=rest[k],chord=rest[k+1],side=rest[k+2];
        const sweep=drive*(.82+.14*stroke);
        const extension=r*(.66+.22*sin(PI*chord)-.36*chord);
        const flap=.68+.62*stroke-.19*r;
        const reach=extension*sweep;
        p[k]=.12-.303*chord-r*(.131+.218*(1-drive))+.175*reach;
        p[k+1]=.238+.045*sin(PI*r)-.074*chord+reach*sin(flap)-.038*r*r;
        p[k+2]=side*(.09+.047*sin(PI*chord)+reach*cos(flap));
      }
    }
    // Each foot has three five-sided joints and two three-ring toes.
    // The planted foot stays in world space as the hip passes over it.
    // The same vertices are used for the live view, exposure and AF mask.
    function walkFeet(g,p,length,vx,vy,ca,sa,sway,rise,detail){
      for(let i=0;i<2;i++){
        const foot=g.feet?.[i],side=i?1:-1,turn=foot?.pivot||0;
        const x=foot?foot.x/length:side*.022,z=side*depth*.39;
        const c=cos(turn),s=sin(turn),lift=foot?.lift||0;
        const dx=x*c-z*s,dz=x*s+z*c;
        const floor=detail>.23?g.soil(origin.x+(dx*vx-dz*vy)*length,origin.z+(dx*vy+dz*vx)*length):origin.y-(g.rise||0);
        const y=(floor-origin.y+(g.rise||0))/length+.006+lift*clamp(leg*.58,.049,.11);
        const start=3*(feetStart+45*i);
        for(let k=start;k<start+135;k+=3){
          const X=rest[k],Y=rest[k+1],Z=rest[k+2];
          if(k<start+15){
            p[k]=X*ca-Y*sa+sway;p[k+1]=X*sa+Y*ca+rise;p[k+2]=Z;
          }else if(k<start+30){
            p[k]=X+.53*(dx-side*.022)-.033*lift+.38*sway;
            p[k+1]=Y+.57*y+.43*rise;p[k+2]=Z+.52*(dz-z);
          }else{
            const u=X-side*.022,w=Z-z;
            p[k]=dx+u*c-w*s;
            p[k+1]=Y+y-u*.38*lift;
            p[k+2]=dz+u*s+w*c;
          }
        }
      }
    }
    const tip=3*(feetStart-sides);
    const peckAngle=clamp(Math.atan2(fy-ey,.995-fx)-.43,.14,.56);
    const m={},mark=typeof Wildlife!=='undefined'&&Wildlife.signature?.(bird.id);
    function pose(a,camera,cam,focal,length,detail,calling,edge=false){
      const heading=a.bearing,vy=sin(heading),vx=cos(heading);
      const feet=a.footwork,peck=feet?.dip||0,alert=a.notice?.amount||0;
      const stretchUp=alert*(a.tempo?.reach||1);
      origin.set(a.x,a.y-(feet?.013:0),a.z);
      const run=a.water?.run,drive=run?.drive||0,stroke=run?.stroke||0;
      const floatDepth=(belly?swimDepth(run):.045)+.164*(a.water?.feed||0);
      if(water&&!edge)origin.y-=length*floatDepth;
      q.set(0,-sin(heading*.5),0,cos(heading*.5));
      if(edge){
        contact.heading=heading;contact.eyeZ=length*eyeZ;contact.depth=length*depth;
        contact.ex=a.x+vx*(ex-fx)*length;contact.ey=a.y+(fy-ey-(water?floatDepth:0))*length;contact.ez=a.z+vy*(ex-fx)*length;
        return contact;
      }
      const phase=a.phase||0,t=a.time||0,id=bird.id;
      const action=a.action,hop=action?.hop,fast=a.tempo?.quick;
      const clock=t*(a.tempo?.tempo||1)+(phase*1.73+id*.419);
      const tempo=water?.76:fast?1.26:clamp(.68+(a.tempo?.hz||5)*.057,.7,1.1);
      const pace=mark?mark.period:3.18/tempo;
      const beat=clock/(pace*(1+.126*sin(phase*2.27+id))),cycle=Math.floor(beat),u=(beat-cycle)*3.12;
      const variation=sin(phase*3.41+cycle*4.36+id);
      const start=.16+.24*(1+variation),hold=.23+.32*abs(variation);
      const watch=variation>(mark?.kind==='still'? .45:-.83);
      const turn=watch?pulse(u,start,.105,hold,.18):0;
      const again=watch&&variation<.32?pulse(u,start+hold+.27,.13,.21,.22):0;
      const follow=watch?pulse(u,start+.077,.19,hold,.28):0;
      const flickAt=1.97+.27*variation;
      const flick=variation<.54?pulse(u,flickAt,.082,.036,.21)-.37*pulse(u,flickAt+.25,.092,.02,.16):0;
      const rustle=variation>.41?detail*pulse(u,2.2-.21*variation,.19,.12,.37):0;
      const breathe=sin(clock*(fast?5.4:3.8)+.45*sin(1.6*clock));
      const lower=a.water?.lower||0,swallow=a.water?.swallow||0;
      const sweep=a.water?.sweep||0,scout=a.water?.scout||0;
      const dipping=water?clamp((a.water?.feed||0)*3.3+lower*2+swallow):clamp(abs(a.tilt||0)*1.8);
      const settling=a.impact!=null?ease(a.impact/.25):a.untilFlight!=null?ease(a.untilFlight/.25):1;
      const active=run?0:detail*(1-dipping)*settling*(1-alert)*(feet?1-.67*(feet.beat||0):1);
      const gesture=action?.display,h=action?.progress||0,style=action?.style||0;
      const occupied=gesture?pulse(h,0,.13,.69,.18):0;
      const free=active*(1-occupied)*(hop?1-.8*max(hop.push,hop.tuck,hop.load,hop.reach,hop.land):1);
      const scan=(action?.scan||0)*active;
      // Give priority to footing, prey contact, vigilance and takeoff.
      // Tiny silhouettes never enter this part of the rig.
      const accent=mark&&!a.fish&&!action?.bow&&!(feet?.bite>=0)&&!calling?
        free*(1-peck)*(1-.83*abs(scan)):0;
      fieldPose(m,mark?.kind,u,accent,variation,turn,follow,flick);
      const seek=(free-.53*accent)*((variation<0?-1:1)*turn-.72*again);
      const call=calling?free*(.53+.47*cos(23*t+phase)):0;
      const steady=free*follow;
      const waterBeat=water&&a.mode==='swim'?active*(a.water?.nod??sin(6.35*clock+.5*sin(clock*2.24))):0;
      const scull=(a.water?.scull||0)*active;
      const land=a.impact==null?0:detail*(pulse(a.impact,0,.068,.02,.136)-.21*pulse(a.impact,.16,.055,0,.097));
      const launch=a.untilFlight==null?0:detail*pulse(.26-a.untilFlight,.02,.13,.04,.07);
      const crouch=hop?max(hop.load,hop.land):0;
      const load=(land+.81*launch)*(1-.92*crouch)+.94*crouch;
      const tuck=hop?.tuck||0,push=hop?.push||0;
      // A preening bout: look back, raise the coverts on one side, draw
      // the bill down them repeatedly, then let the feathers settle.
      const g=action?.groomTime||0,side=action?.side||1;
      const turnBack=pulse(g,0,.226,.457,.184)*(1-alert);
      const wing=pulse(g,.115,.21,.33,.193)*(1-alert);
      const n=action?.strokes;
      const strokes=(!g?0:n===1?pulse(g,.24,.275,.061,.119):n===2?
        pulse(g,.19,.16,.021,.084)+pulse(g,.536,.126,.036,.059):
        pulse(g,.19,.161,.021,.061)+pulse(g,.42,.112,.01,.055)+pulse(g,.589,.106,.011,.045))*(1-alert);
      // Head leads the shake. Shoulders and rectrices catch up later.
      const ruffle=gesture==='抖松羽毛'?pulse(h,.06,.26,.34,.27):0;
      const shake=ruffle+(style===1?0:pulse(g,.771,.085,.045,.099));
      const wave=ruffle?h*(42+style*7):g*135,flutter=shake*sin(wave);
      const stretch=gesture==='舒展翅膀'?pulse(h,.04,.31,.27,.31):0;
      const cock=gesture==='侧头细听'?pulse(h,.01,.14,.42,.19)+
        (style===2?.56*pulse(h,.715,.063,.067,.117):0):0;
      const sky=gesture==='仰头张望'?pulse(h,.055,.182,.365,.23):0;
      const relax=1-turnBack;
      const puff=.022*active*breathe+.081*rustle*free+.097*shake+.057*call;
      const lean=feet?-peckAngle*peck-.056*(feet.lean||0):(a.tilt||0)*(right?1:-1);
      // Shift the crown toward food while the shoulder stays over
      // the branch. Preserve the independent walking and swimming rigs.
      const inspect=!water&&!feet?clamp(-lean*1.63,0,1):0;
      const bow=(water||feet?1:.33)*lean-.088*load-.039*steady+.048*push+.051*flutter-.089*stretch+.05*sky+m.lean;
      const ca=cos(bow),sa=sin(bow);
      const rise=radius*(.041*active*breathe-.46*load+.18*push+.07*rustle+.073*waterBeat+
        (feet?.105*(feet.beat||0)-.23*(feet.load||0):0));
      const sway=radius*(.14*load+.13*steady+.094*waterBeat);
      const tailAngle=m.tail+(free-.52*accent)*(water?.07:.19)*(flick-.27*follow)+.134*load-.114*push+
        (shake?.075*shake*sin(wave-1.28):0)-.124*stretch+
        .16*(action?.tail||0)+.036*rustle*sin(39*t+phase)+drive*(.115+.061*stroke);
      const headYaw=m.yaw+sweep+(a.notice?.yaw||0)-.033*scull+relax*(.83*seek+.51*scan)+side*(2.39*turnBack+.295*strokes+
        cock*.73+sky*(.36+style*.24)-.58*stretch)+.18*flutter;
      const headPitch=bow+m.pitch+(a.notice?.pitch||0)-.32*scout-(skimmer?.44:.99)*lower+.29*swallow+.133*drive+(feet?-(1.17-peckAngle)*peck:water?0:.67*lean)+relax*(.106*seek+.071*scan+.052*waterBeat+.117*call)+
        .167*turnBack-.69*strokes-.34*wing+.056*flutter+sky*.61-cock*.22+.16*stretch;
      const roll=m.roll+side*(cock*(.37+.132*style)-.17*sky+.117*stretch)+.09*seek+.38*(feet?.cock||0);
      const cr=cos(roll),sr=sin(roll);
      const ch=cos(headYaw),sh=sin(headYaw),cp=cos(headPitch),sp=sin(headPitch);
      const neckX=hinge*ca-(fy-ey)*sa+sway;
      const neckY=(fy-ey)*ca+hinge*sa+rise;
      const reach=rail?.051*waterBeat+.103*drive:(feet?.reach||0)/length;
      let hx=neckX+radius*(.43*scout+m.reach+.17*steady-.16*again*free-.74*turnBack-.56*strokes+.64*peck-.29*alert+.46*inspect)+reach;
      let hy=neckY+radius*(m.lift+.075*abs(seek)+.123*call+.065*waterBeat-.18*strokes+.12*turnBack+.47*stretchUp);
      // Reach with the neck. The breast settles only a little. Locate the
      // actual bill tip of this plate and sample the soil *below the bill*.
      let neckDrop=(m.lift+.47*stretchUp-.49*inspect)*radius;
      hy-=.49*radius*inspect;
      if(peck>0){
        const ahead=(hx+rest[tip]*cp-rest[tip+1]*sp)*length;
        const floor=feet.soil(origin.x+vx*ahead,origin.z+vy*ahead);
        const contact=(floor-origin.y)/length-rest[tip]*sp-rest[tip+1]*cp;
        neckDrop=(contact-hy)*ease(peck);
        hy+=neckDrop;
      }
      let hz=side*depth*(.57*turnBack+.19*strokes)+.16*radius*sh-.022*scull*depth;
      // Use one position buffer and one draw for neck, torso, feet and tail.
      const p=attr.array;
      if(grazer){
        // The head follows a curved reach, while the lower end stays
        // attached to the breast. At full reach the actual bill tip,
        // including the species' bill angle, meets the water.
        const depth=fy-ey,reach=stemX+.79*depth;
        hx=blend(hx,stemX+(reach-stemX)*cos(sweep),lower)+.09*depth*sin(PI*lower);
        if(skimmer)hz=blend(hz,(reach-stemX)*sin(sweep),lower);
        const billY=(rest[tip+1]+rest[tip+1+3*sides/2])*.5;
        const surface=((a.water?.line??a.y)-origin.y)/length;
        hy=blend(hy,surface-rest[tip]*sp-billY*cp-.009,lower)+.056*depth*swallow;
        if(a.water?.wavePhase!=null){
          const pitch=skimmer?.512:1.075,azimuth=a.water.mark||0;
          const r=reach-stemX+rest[tip]*cos(pitch)+billY*sin(pitch);
          const offset=length*(stemX+r*cos(azimuth)),lateral=length*r*sin(azimuth);
          a.water.impact={x:a.x+vx*offset-vy*lateral,z:a.z+vy*offset+vx*lateral};
        }
        const bx=stemX*ca-stemY*sa+sway,by=stemY*ca+stemX*sa+rise;
        for(let i=0;i<=12;i++){
          const f=i/12,bend=4*f*(1-f);
          const x=neckRest[2*i],y=neckRest[2*i+1];
          const nx=x*ca-y*sa+sway,ny=y*ca+x*sa+rise;
          const curve=(1-f)*(.84+.16*(1-f));
          neckAxis[i*2]=blend(nx,blend(neckX,bx,f),lower)+(hx-neckX)*curve+.04*bend*depth*lower;
          neckAxis[i*2+1]=blend(ny,blend(neckY,by,f),lower)+(hy-neckY)*(1-f)+.221*bend*depth*lower;
        }
        for(let i=0,k=shoulder*3;i<=12;i++){
          const a=max(i-1,0)*2,b=min(i+1,12)*2;
          const dx=neckAxis[a]-neckAxis[b],dy=neckAxis[a+1]-neckAxis[b+1];
          const m=1/max(.001,hypot(dx,dy));
          for(let j=0;j<sides;j++,k+=3){
            p[k]=neckAxis[2*i]+rest[k]*dy*m;
            p[k+1]=neckAxis[2*i+1]-rest[k]*dx*m;
            p[k+2]=rest[k+2]+hz*(1-i/12);
          }
        }
      }else if(jointed){
        // Rotate the cross-sections with the reaching neck. Translating
        // them vertically makes the throat collapse at a low probe.
        const root=skull-fx-1.01*radius,height=fy-baseY-.36*radius;
        const bx=root*ca-height*sa+sway-1.12*radius*peck,by=height*ca+root*sa+rise+.24*radius*peck;
        const dx=hx-bx,dy=hy-by,m=1/max(.01,hypot(dx,dy));
        for(let k=shoulder*3;k<headStart*3;k+=3){
          const r=rest[k],f=rest[k+1],bend=4*f*(1-f)*radius;
          p[k]=hx-dx*f+r*dy*m+.27*peck*bend;
          p[k+1]=hy-dy*f-r*dx*m+.45*peck*bend;
          p[k+2]=rest[k+2]+hz*(1-f);
        }
      }
      for(let k=0,end=3*(jointed||grazer?shoulder:headStart);k<end;k+=3){
        const x=rest[k],y=rest[k+1],z=rest[k+2];
        const tail=w[k],coverts=w[k+1],throat=w[k+2];
        const out=side*z>0?coverts:0,lift=out*wing+coverts*m.cover,open=out*stretch;
        p[k]=x*ca-y*sa+sway+(hx-neckX)*throat-radius*(lift*.33+open*.83);
        p[k+1]=x*sa+y*ca+rise+neckDrop*throat+tail*tailAngle*span+lift*depth*(.46+.15*strokes)+
          (puff*coverts-open*.37)*radius;
        p[k+2]=z*(1+puff+lift*.34+open*.61+tail*(.46*stretch+m.fan))+hz*throat+
          tail*(m.swing+.033*seek+.046*flutter+side*.062*stretch+.018*scull);
      }
      const openBill=radius*(m.jaw*.14+call*.19);
      for(let k=headStart*3;k<feetStart*3;k+=3){
        const jaw=rest[k+1]-openBill*w[k];
        const y=jaw*cr-rest[k+2]*sr,z=rest[k+2]*cr+jaw*sr;
        const x=rest[k]*cp-y*sp;
        p[k]=hx+x*ch-z*sh;p[k+1]=hy+rest[k]*sp+y*cp;p[k+2]=hz+x*sh+z*ch;
      }
      // Folded birds can pick up a morsel too. Sample the animated tip
      // only for that action and keep the mouth in mesh-local units.
      if(feet?.bite>=0&&feet.bite<1){
        const bill=rig.bill??=new T.Vector3(),mouth=rig.mouth??=new T.Vector3();
        bill.fromArray(p,tip);
        mouth.set(hx,hy,hz).lerp(bill,.4);
        bill.applyQuaternion(q).multiplyScalar(length).add(origin);
      }
      if(rail)patter(run,run?(a.water.line-origin.y)/length:0,p,drive,stroke);
      else if(feet?.feet)walkFeet(feet,p,length,vx,vy,ca,sa,sway,rise,detail);
      else for(let k=feetStart*3;k<p.length;k+=3){
        const x=rest[k],y=rest[k+1],knee=clamp((y-.019)/(leg+.031));
        p[k]=x+knee*(x*(ca-1)+sway-y*sa)-.025*load*knee*(1-knee)+.037*tuck*(1-knee);
        p[k+1]=y+knee*(rise+x*sa+y*(ca-1))+.085*tuck*(1-knee);
        p[k+2]=rest[k+2];
      }
      attr.needsUpdate=true;
      const ox=hx+(ex-skull)*ch*cp,oy=hy+(ex-skull)*sp,oz=hz+(ex-skull)*sh*cp;
      point.set(ox,oy,oz).applyQuaternion(q).multiplyScalar(length).add(origin);
      const zx=sr*sp*ch-cr*sh,zy=-sr*cp,zz=sr*sp*sh+cr*ch;
      across.set(zx,zy,zz).applyQuaternion(q);
      const lateral=-point.sub(camera.position).normalize().dot(across),near=clamp(lateral/.24,-1,1);
      const hidden=behindHead(lateral,-point.dot(across.set(ch*cp,sp,sh*cp).applyQuaternion(q)));
      return projectMesh(rig,camera,cam,focal,length,ox+near*eyeZ*zx,oy+near*eyeZ*zy,oz+near*eyeZ*zz,hidden);
    }
    return rig;
  }

  // A perched owl can listen without detecting a photographer. Rows are
  // seconds, yaw/pitch/roll (rad), lift/slide (body widths), ear feather
  // extension. Author timing separately from the distance/escape simulation.
  // In particular a bob is a change of viewpoint, not a nod in place.
  const owlScore={
    27:['侧耳辨声',5.1,.98,[
      [.34,.12,.02,.06,.017,0,.35],[.66,.18,.08,.28,.021,-.014,.82],
      [1.17,.18,.08,.28,.021,-.014,.82],[1.42,.23,.045,.14,.028,0,.76],
      [1.79,.23,.045,.14,.028,0,.76],[2.32]]],
    28:['左右探看',3.3,.82,[
      [.16,.21,.02,-.08,.019,-.014],[.45,.21,.02,-.08,.019,-.014],
      [.65,.08,.04,.09,-.012,.022],[.79,.07,-.04,.04,.023,.022],
      [1.02,.23,-.06,-.09,.017,-.005],[1.46]]],
    155:['高枝远眺',4.4,.89,[
      [.25,.29,-.09,-.04,.036,-.008],[.96,.3,-.13,-.06,.036,-.008],
      [1.21,-.09,-.06,.055,.029,.014],[1.73,-.09,-.06,.055,.029,.014],[2.22]]],
    156:['探肩回望',3.7,.76,[
      [.14,.24,.025,.12,0,-.017],[.39,.24,.025,.12,0,-.017],
      [.58,.09,.15,.19,-.015,.008],[.73,.16,.08,.12,.008,.018],
      [1.12,.16,.08,.12,.008,.018],[1.45]]],
    157:['竖耳隐蔽',6.3,1.04,[
      [.44,.1,-.025,-.07,.033,0,.92],[.77,.12,-.07,-.07,.042,-.009,1],
      [2.13,.12,-.07,-.07,.042,-.009,1],[2.58,.1,.015,.02,.021,0,.61],[3.17]]],
    158:['仰头追虫',4.2,.92,[
      [.19,.07,-.04,.045,.012,0,.18],[.52,.22,-.19,-.11,.022,-.004,.34],
      [.82,.27,-.19,-.11,.022,-.004,.34],[1.18,.09,-.12,.12,.007,.014,.05],
      [1.39,-.1,-.07,.16,0,.017],[1.78]]],
    159:['俯察草丛',4.8,.97,[
      [.42,.27,.18,.06,-.007,-.014],[1.03,.29,.19,.08,-.011,-.013],
      [1.59,.03,.17,-.11,-.019,.026],[2.15,-.11,.16,-.08,-.011,.026],[2.77]]],
    370:['缓转巡视',7.6,1.31,[
      [.65,.25,.02,-.015,.018,-.023,.26],[.94,.34,.045,-.025,.022,-.025,.33],
      [2.1,.34,.045,-.025,.022,-.025,.33],[2.6,.31,.16,.085,.003,-.008,.13],
      [3.18,.31,.16,.085,.003,-.008,.13],[4.04]]],
    371:['伸颈竖耳',5.9,1.12,[
      [.23,.16,-.01,.01,.027,-.005,.5],[.53,.15,-.035,-.04,.046,-.005,1],
      [1.6,.15,-.035,-.04,.046,-.005,1],[1.93,.27,.015,.06,.041,-.007,.83],
      [2.4,.27,.015,.06,.041,-.007,.83],[3.03]]],
    372:['起伏测距',3.55,.78,[
      [.16,.08,.055,.04,-.039,.015],[.38,.09,-.02,.016,.049,.02],
      [.55,.10,.065,-.02,-.023,.009],[.75,.15,0,-.065,.033,-.012],
      [1.13,.15,0,-.065,.033,-.012],[1.55]]],
    373:['倾听林下',6.1,1.15,[
      [.45,.12,.09,.23,.005,-.011],[1.13,.12,.09,.23,.005,-.011],
      [1.52,.19,.23,.12,-.016,.016],[2.15,.19,.23,.12,-.016,.016],
      [2.58,.15,.08,-.055,.009,0],[3.28]]],
    402:['侧移定位',4.9,1.02,[
      [.27,.03,.095,-.09,.005,.041],[.61,.04,.095,-.09,.005,.041],
      [1.11,.1,.1,.12,.003,-.037],[1.36,.1,.1,.12,.003,-.037],
      [1.83,.07,.22,.035,-.016,.018],[2.06,.07,.22,.035,-.016,.018],[2.61]]]
  };
  const neutral=[0];
  function listenPose(out,score,a,t){
    // Vary the interval, direction of tilt and extent each time. No
    // per-frame random draws or timers in the focus / photo paths.
    const time=t-a.landed,phase=a.owlPhase;
    if(time<.7)return false;
    const cycle=score[1],age=time-.7+cycle*(.17+.16*sin(phase*5.28));
    const index=Math.floor(age/cycle);
    const n=sin(phase*3.61+index*7.35+a.landed*.23);
    const u=(age-index*cycle-.26*(1+n))*(1+.092*n);
    const keys=score[3];
    if(u<=0||u>=keys[keys.length-1][0])return false;
    let k=0;
    while(u>keys[k][0])k++;
    const prev=keys[k-1]||neutral,next=keys[k];
    const f=ease((u-prev[0])/(next[0]-prev[0]));
    const amplitude=(.87+.13*n)*ease((time-.7)/.43);
    // Keep the face on the visible side; alternate the listening shoulder.
    const sign=cos(phase+index*2.42)<0?-1:1;
    out.yaw=blend(prev[1]||0,next[1]||0,f)*amplitude;
    out.pitch=blend(prev[2]||0,next[2]||0,f)*amplitude;
    out.roll=blend(prev[3]||0,next[3]||0,f)*amplitude*sign;
    out.lift=blend(prev[4]||0,next[4]||0,f)*amplitude;
    out.slide=blend(prev[5]||0,next[5]||0,f)*amplitude*sign;
    out.ears=blend(prev[6]||0,next[6]||0,f)*amplitude;
    return true;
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
      const score=owl&&a.owlPhase!=null?owlScore[id]:null;
      const inReach=distance<limit;
      if((!inReach&&!score)||a.mode!=='rest'||a.feeding||a.trunk||a.water||a.gait||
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
        s={id,rear:a.rear,landed:a.landed,last:t,next:Infinity,end:-1};
        nearby.set(key,s);
      }
      // A long lens sees the ambient pose too. It cannot consume a
      // proximity roll, start a scare or keep an old alarm alive.
      if(!inReach){s.flush=s.next=Infinity;s.end=-1;s.prepare=false}
      else if(s.next===Infinity)s.next=t+.17+.35*random();
      s.last=t;
      if(t>=s.next){
        const chance=(owl?.76:.49)*ease((limit-distance)/3);
        s.next=t+(distance>limit-2 ? .85+random() : (owl?4.8:3.2)+random()*4);
        if(random()<chance&&!screened(a.x,a.z))react(s,id,a,t,face,owl,score,dx,dy,dz,distance);
      }
      const active=t>s.start&&t<s.end;
      const idle=score&&listenPose(s.listen??={},score,a,t)?s.listen:null;
      if(!active&&!idle)return null;
      const amount=active?ease((t-s.start)/s.turn)*ease((s.end-t)/(s.end-s.release))*ease((limit-distance)/1.5):0;
      const settle=active?ease((t-s.start-s.turn-.1)/.24):0;
      const stage=owl?(amount>.25?'回望':idle?score[0]:undefined):undefined;
      if(a.rear){
        // Look back along the branch before pushing off. The foot
        // vertices stay on the wood until the flight rig takes over.
        s.neck??={};
        s.neck.listen=idle;s.neck.stage=stage;
        s.neck.push=s.prepare?ease(1-(s.flush-t)/.19):0;
        s.neck.amount=amount*(1-s.neck.push);
        s.neck.settle=active?amount*(settle-.56*ease((t-s.start-s.turn-.49)/.36)):0;
        return s.neck;
      }
      const rig=s.rig??=headRig(id,eye,aspect,face);
      rig.stage=stage;
      const k=idle?1-amount:0;
      rig.project((s.yaw||0)*amount+(idle?.yaw||0)*k,(s.pitch||0)*amount+(idle?.pitch||0)*k,
        (s.roll||0)*amount*(1-.49*settle)+(idle?.roll||0)*k,
        (s.lift||0)*rig.radius*amount*(1-.33*settle)+(idle?.lift||0)*k,
        null,(idle?.slide||0)*k,(idle?.ears||0)*k);
      return rig;
    }
    function react(s,id,a,t,face,owl,score,dx,dy,dz,distance){
      s.start=t;s.turn=(a.rear?.54:owl?.21:.12)+random()*.11;
      s.hold=(a.rear?1.12:owl?.66:.28)+random()*(owl?1.02:.52);
      if(score){s.turn*=score[2];s.hold*=.5+.5*score[2]}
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
  return {forageTrace,morsel,plumage,darter,climber,folded,swimBelly,swimDepth,owlProfile,rearOwl,otherPupil,attention,poseHead,make,project,projectMesh,hit,forager,thrush,egretBody,waderBody,waderLegs};
})();
