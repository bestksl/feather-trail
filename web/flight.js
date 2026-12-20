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
          const value=end-start-.97*abs(end+start)*.5;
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
          sections.push(p?{...p}:null);continue;
        }
      }
      const px=blend(head, t<0?0:1,abs(t));
      // A column through the eye can also contain the entire upright
      // breast. Cut it at the throat before bringing the spine horizontal.
      const throat=clamp(ey*1.12,.08,.16);
      if(t<.4){
        high=min(high,max(low+.008,throat*(1+.45*ease(t/.1))+.35*ease((t-.08)/.25)));
      }
      const mid=.5*(low+high),radius=max(.004,(high-low)*.5);
      sections.push({x,y,nx,ny,mid,radius,px});
    }
    const first=sections.find(Boolean);
    if(!first)return profile(image,null,eye,right,neck,longTail);
    for(let i=0;!sections[i];i++)sections[i]={...first};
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
    const neck=model===17||model===24||bird.latin?.startsWith('Anser ')?1:wader?.46:0;
    const longTail=[5,19,23].includes(model)||bird.latin?.startsWith('Motacilla ');
    const {sections:body,front,h,head,eyeY,eyeZ}=profile(image,mask,eye,right,neck,longTail);
    const broad=raptor||wader||model===27||model===28||model===17;
    const pointed=swift||falcon;
    const span=swift?1.12:raptor?.95:(falcon||wader||model===17)?.9:longTail?.56:.76;
    const chord=broad?.42:swift?.245:falcon?.31:longTail?.26:.36;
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
        const tip=swift?.12*(1-abs(sin(a))):-.023*cos(a)**2;
        vertex(p.cx+tip*p.tail,p.cy+p.ry*cos(a),p.rz*sin(a),p,-cos(a)*.965,.93+.12*cos(a));
      }
    }
    grid(0,rings,sides);
    for(const end of [0,rings*(sides+1)]){
      for(let j=1;j<sides-1;j++)indices.push(end,end+j,end+j+1);
    }
    const root=body[front+Math.round((rings-front)*(neck>.8?.49:longTail?.23:.32))];
    const hinge=root.cx+.005,top=root.cy+root.ry*.4;
    const wingStart=pos.length/3,feathers=[];
    for(const side of [-1,1]){
      const base=pos.length/3;
      for(let i=0;i<=rows;i++){
        const t=i/rows;
        for(let j=0;j<=cols;j++){
          // The span runs from the scapulars toward the tip of this bird's
          // folded wing. Use wider, separated primaries on soaring birds.
          const f=j/cols,edge=j%(broad?4:2)===0?1:0;
          const distance=(longTail?.19:.27)+(longTail?.29:.48)*t+.09*f;
          const index=front+(rings-front)*distance,k=Math.floor(index);
          const p={};
          for(const key of ['x','y','nx','ny','mid','radius'])p[key]=blend(body[k][key],body[k+1][key],index-k);
          const shade=(1.02-.14*f-.07*t)*(1-edge*(.04+.38*ease((t-.26)/.6)));
          vertex(0,0,0,p,-.87+.97*f,shade);
          const hand=ease((t-.42)/.58);
          const notch=broad?(edge?.11:j%2?.018:0):.024*edge;
          const taper=pointed?.45:.22;
          const reach=span*t*(1-hand*(taper*f*f+.076*(1-f)**4+notch*hand));
          const sweep=(pointed?.37:longTail?.16:raptor?.14:.22)*t*t-.08*sin(PI*t);
          const width=chord*(.76+.32*sin(PI*t))*(1-hand*(pointed?.82:broad?.07:.35));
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
      const arm=shoulder*.94+.096*glide+.13*pull;
      const wrist=clamp(tip*1.32-.23*shoulder-.46*pull+.045*glide,-1.35,1.35);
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
        const x=f.x-fold*f.reach+.065*shoulder*f.t;
        const twist=f.twist*(.15+.35*flare+.48*(tip-shoulder));
        const y=top+f.camber+extension*(s1*inner+s2*outer-f.flex*(tip-shoulder)+twist);
        const z=f.side*(root.rz*.54+extension*(c1*inner+c2*outer*(1-pull*.28)));
        positions.setXYZ(wingStart+i,x,y,z);
      }
      positions.needsUpdate=true;
    }
    return {geometry,move,q,origin,eyeY,eyeZ,head,screen,bodyScale:wader?.84:1};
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
    eye.set(0,r.eyeY,r.eyeZ*near).applyMatrix4(view);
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
  return {make,project,hit};
})();
