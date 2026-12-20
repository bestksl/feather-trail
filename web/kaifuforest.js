// South view of the summit. Beyond the detailed hiking mesh the long view
// uses a low relief canopy and a slender, reduced mast at the same bearing.
const KaifuForest=(()=>{
  function build(T,season,night,bough,mobile,halls){
    const {sin,cos,exp,min,max,abs,hypot}=Math;
    let seed=12297;
    const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const group=new T.Group(),haze=group.userData.haze={value:1};
    group.name='South slope canopy';
    const winter=season===3;
    // The bay and these trees share the same perspective depth compression.
    // This keeps the ordinary 165 m frustum for the expensive near forest.
    const project=`
      vec4 mv=viewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;
      float d=gl_Position.w;
      if(d>120.){
        float depth=120.+45.*(d-120.)/(d-120.+45.);
        gl_Position.z=(-projectionMatrix[2].z+projectionMatrix[3].z/depth)*d;
      }
      range=-mv.z;`;
    const mist=new T.Color(night?0x203555:[0xa4c4ba,0x91b6ba,0xddc7a8,0xabc5ee][season]);
    const vertexShader=`varying vec3 tone;varying vec2 v;varying float range;
      void main(){tone=color;v=uv;${project}}`;
    function mesh(p,c,uv,ix,leaf=false){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('color',new T.Float32BufferAttribute(c,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
      const material=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,vertexShader,
        uniforms:{canopy:{value:bough},mist:{value:mist},sight:haze},
        fragmentShader:`
          varying vec3 tone;varying vec2 v;varying float range;
          uniform sampler2D canopy;uniform vec3 mist;uniform float sight;
          void main(){
            // Never cover the real near forest or the hiking routes.
            if(range<126.)discard;
            vec3 c=tone;
            ${leaf?`
            vec4 b=texture2D(canopy,v);
            if(b.a<.39)discard;
            float l=dot(b.rgb,vec3(.26,.63,.11));
            ${winter?`
            float cap=smoothstep(.091,.28,l+.085*v.y-.041);
            c*=mix(vec3(.033,.068,.108),vec3(.73,.82,.96),cap)*(.56+.47*cap+.35*l);`:
            season===2?'c*=vec3(1.94,.56,.11)*(.12+l*1.6);':'c*=b.rgb*1.22;'}`:''}
            ${night?'c*=vec3(.097,.143,.226);':''}
            float fog=1.-exp(-pow(max(0.,range)*.00302,2.));
            float air=1.-(1.-fog)*sight*smoothstep(126.,167.,range);
            if(v.x<-.5)air*=.65;
            c=mix(c,mist,air);
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`});
      // Submit after the temple and the near forest, before the mobile
      // sky. Depth rejection then skips most hidden canopy fragments.
      const m=new T.Mesh(g,material);m.frustumCulled=false;
      m.renderOrder=leaf?92:91;group.add(m);
    }
    const peak=Shushan.tower;
    // Follow the hikeable summit and its half-height contour. Sample
    // once per build, outside the tree loop. The south panorama uses
    // compressed vertical relief to keep the entire mast above the roofs.
    function shoulder(sign){
      for(let d=20;d<140;d+=2)
        if(Shushan.floor(peak.x,d*sign)<peak.base*.5)return d;
      return 140;
    }
    const width=shoulder(-1)+shoulder(1),rise=peak.base*.5;
    function relief(x,z){
      const dx=x-peak.x,dz=z-peak.z;
      const r=hypot((dx-.19*dz)/(width*(dx<0?.39:.48)),dz/(width*.61));
      const y=8+rise*exp(-r*r)+1.6*cos(x*.075+.07*z)*sin(z*.064-.06*x)+
        1.8*sin(.044*x)*sin(.048*z)+5*exp(-(((dx+70)/43)**2+(dz/67)**2));
      // Let the east shoulder run out into the bay, below its waterline,
      // rather than ending the near bank with a straight cut of treetops.
      const t=min(1,max(0,(abs(dx-.16*z)-114)/55,(z-87)/38));
      return y-(y+19)*t*t*(3-2*t);
    }
    const p=[],c=[],uv=[],ix=[],trees=[],light=[],tex=[],ind=[];
    const base=new T.Color([0x486649,0x375544,0x80522c,0x6b839f][season]);
    // In the opposite direction use the same depth curve for the south
    // foothills. Only the summit and gallery can see over the near trees.
    // Reuse the real walls, courtyards and roof contours. Tiny ornaments
    // and the interior lattice are smaller than a pixel across the valley.
    if(halls){
      const cols=84,rows=57,start=-277,step=4;
      const apron=new T.Color(winter?0xb4bbbe:0x94816a);
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const x=start+i*step,z=112+j*step,k=p.length/3;
        const court=Kaifu.yard(x,z);
        // Taper the forest into a distant, uneven ridge on the far bank.
        const end=248+16*cos(x*.049)+9*sin(x*.083);
        const fall=max(0,(z-end)/66,(x+16+9*sin(z*.083))/58,(-207-x)/58);
        const y=court?Kaifu.base-.14:Shushan.floor(x,z)-1.2-48*fall*fall;
        p.push(x,y,z);uv.push(0,0);
        const f=.52+random()*.38,tint=court?apron:base;
        c.push(tint.r*f,tint.g*f,tint.b*f);
        if(i&&j)ix.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2);
      }
      const body=halls.children.find(m=>m.geometry?.attributes.ornament);
      const {position:pos,ornament:orn,color,normal}=body.geometry.attributes;
      const v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
      for(let n=0;n<pos.count;n+=4){
        const roof=orn.getZ(n)===1;
        if(!roof){
          v.fromBufferAttribute(pos,n);
          a.fromBufferAttribute(pos,n+1).sub(v);
          b.fromBufferAttribute(pos,n+3).sub(v);
          if(a.cross(b).lengthSq()<.44)continue;
        }
        const k=p.length/3;
        const sun=.49+.34*abs(normal.getY(n))-.21*abs(normal.getX(n));
        for(let j=n;j<n+4;j++){
          v.fromBufferAttribute(pos,j).applyMatrix4(body.matrixWorld);
          p.push(v.x,v.y,v.z);uv.push(-1,0);
          if(roof){
            const shade=sun*(1.14-.45*orn.getY(j));
            const snow=winter&&orn.getY(j)>.9?.25+.65*abs(sin(v.z+v.x*.59)):0;
            c.push(.53*shade+.47*snow,.058*shade+.74*snow,.025*shade+.89*snow);
          }else c.push(color.getX(j)*sun,color.getY(j)*sun,color.getZ(j)*sun);
        }
        ix.push(k,k+1,k+2,k,k+2,k+3);
      }
      mesh(p,c,uv,ix);
      for(const sign of [-1,1])for(const [u,v,h] of KaifuHalls.pines){
        const [x,z]=Kaifu.local(sign*u,v);
        for(let j=0;j<3;j++)tuft(x,Kaifu.base,z,h*.48,h*(1-.07*j),.8);
      }
      for(let i=0;i<(mobile?3600:5700);i++){
        const x=start+random()*328,z=119+random()*215;
        const [u,v]=Kaifu.layout(x,z);
        if(abs(u)<26&&abs(v)<40)continue;
        const near=abs(u)<39&&abs(v)<52;
        const h=near?4+random()*5:6+random()*7.9;
        const col=Math.round((x-start)/step),row=Math.round((z-112)/step);
        const y=p[3*(row*(cols+1)+col)+1];
        tuft(x,y,z,h*(.62+.31*random()),h,.62+.49*random()+.16*sin(x*.24+z*.13));
      }
      mesh(trees,light,tex,ind,true);
      group.name='South foothills and Kaifu Temple';
      return group;
    }
    for(let j=0;j<=38;j++)for(let i=0;i<=80;i++){
      const x=-262+i*5,z=-64+j*5,n=p.length/3;
      p.push(x,j===38?-10:relief(x,z),z);uv.push(0,0);
      const shade=.65+random()*.48;
      c.push(base.r*shade,base.g*shade,base.b*shade);
      if(i&&j)ix.push(n-82,n-81,n,n,n-1,n-82);
    }
    // Tapered truss and aerial. Its apparent height is reduced like the
    // hiking routes, while the close, climbable tower is left untouched.
    const tx=peak.x,tz=peak.z,foot=relief(tx,tz);
    function rod(x,y,z,x2,y2,z2,r,r2,col){
      const n=p.length/3,rgb=new T.Color(col);
      for(let i=0;i<=5;i++){
        const a=i*2*Math.PI/5,ca=cos(a),sa=sin(a);
        p.push(x+r*ca,foot+y,z+r*sa,x2+r2*ca,foot+y2,z2+r2*sa);
        uv.push(-1,0,-1,0);
        const v=.82-.38*ca;
        for(let j=0;j<2;j++)c.push(rgb.r*v,rgb.g*v,rgb.b*v);
        if(i){const a=n+2*i;ix.push(a-2,a-1,a,a,a-1,a+1)}
      }
    }
    for(let i=0;i<4;i++){
      let x=i%2?1:-1,z=i<2?1:-1;
      rod(tx+x*1.14,0,tz+z*1.14,tx+x*.19,15,tz+z*.19,.15,.066,0x384c5b);
    }
    rod(tx,0,tz,tx,16,tz,.49,.18,0x243145);
    for(let j=0;j<7;j++){
      const wide=1.03-.11*j,h=2.6+1.72*j;
      for(const sign of [-1,1])rod(tx+wide*sign,h,tz+wide,tx-(wide-.11)*sign,h+1.72,tz+wide-.11,.064,.067,0x314052);
    }
    for(const h of [5,5.7,7.3,11.5,14.8])rod(tx,h,tz,tx,h+.32,tz,(17-h)*.117,(17-h)*.117,0xdfecfc);
    for(let i=0;i<5;i++)rod(tx,16+i*.63,tz,tx,16.63+i*.63,tz,.136,.116,i%2?0xf9fbff:0x9b474c);
    // The low aerial frame east of the summit barely clears the canopy.
    for(const x of [-52.64,-52.06])rod(x,-2,-12.2,x,4.3,-12.2,.11,.063,0x637286);
    rod(-52.35,3.8,-12.2,-52.35,5.8,-12.2,.086,.056,0xbdc6ca);
    mesh(p,c,uv,ix);
    function tuft(x,y,z,r,h,brightness){
      const a=(random()-.5)*2.33,w=cos(a)*r,d=sin(a)*r,n=trees.length/3;
      trees.push(x-w,y,z-d,x+w,y,z+d,x+w,y+h,z+d,x-w,y+h,z-d);
      const u=random()>.5?1:0;
      tex.push(u,0,1-u,0,1-u,1,u,1);
      for(const v of [.37,.29,.87,1.15]){
        const b=brightness*v;light.push(b*.91,b*.965,b);
      }
      ind.push(n,n+1,n+2,n,n+2,n+3);
    }
    // A quilt of graduated crowns: smaller on the distant crest, larger
    // on the near slopes. Avoid a straight seam at the change of detail.
    for(let j=0;j<(mobile?3900:7700);j++){
      const x=-228+random()*350,z=-28+random()*153;
      if(mobile&&z>72&&abs(x+62)>111)continue;
      const h=3.5+random()*3.8+z*.016;
      const shade=.86+.21*cos(x*.14+z*.21)+.184*sin(x*.39-z*.15)+.41*random()-.22*sin(.053*x-.026*z)-.19*sin(.047*x+1.9);
      tuft(x,relief(x,z)-1,z,h*(.65+random()*.3),h,shade);
    }
    mesh(trees,light,tex,ind,true);
    return group;
  }
  // Four to six crossed branches per tree. One draw for trunks and one
  // for crowns, with the same tree placements on desktop and mobile.
  function grove(T,season,night,bough,soilY,obstacles,occluders,pond,mobile){
    const {cos,sin,abs,hypot,min}=Math;
    let seed=927491;
    const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const p=[],uv=[],rgb=[],indices=[],stems=[];
    const group=new T.Group();group.name='Kaifu grove';
    function tree(x,z,h,r,planted=false){
      const ground=soilY(x,z);
      const limit=z<180?29.7+.85*sin(.28*x)+1.1*cos(z)-ground:
        z>226?4.8:x< -56&&x> -100?8:14;
      if(!planted&&(z>227&&x> -94&&x< -62||z>217&&x> -57&&x< -38))return;
      if(planted&&(z>232&&Math.abs(x+61)<5+(292-z)*.47||z>216&&x> -58&&x< -42&&z<271)){
        const d=292-z;
        const cap=Kaifu.base+7.1-.049*d-ground;
        if(cap<2.25)return;
        h=min(h,cap*.85);r=min(r,h*.48);
      }
      if(!planted)h=min(h,limit*.86);
      if(h<1.95)return;
      r=min(h*.6,r);
      const thickness=.07+h*.014;
      stems.push([x,ground-.52,z,h,thickness]);
      obstacles.push({x,z,r:thickness});
      const angle=rnd()*6.28,shade=.6+rnd()*.51;
      for(let j=0;j<6;j++){
        const a=angle+j*2.4,w=r*(j===0?1:.62+.23*rnd()),dx=cos(a)*w,dz=sin(a)*w;
        const k=j/6,ox=sin(a)*r*k*.7,oz=-cos(a)*r*k*.7;
        const y=ground+h*(.53-k*.28),dy=h*(j?.43+rnd()*.25:.63);
        const i=p.length/3,l=shade*(.82+.24*rnd());
        if(mobile&&j===5)break;
        p.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx+ox,y+dy,z+dz+oz,x-dx+ox,y+dy,z-dz+oz);
        uv.push(0,0,1,0,1,1,0,1);
        for(const v of [.18,.16,.78,1.2])rgb.push(l*v*.92,l*v*.965,l*v);
        indices.push(i,i+1,i+2,i,i+2,i+3);
      }
    }
    for(let j=0;j<1420;j++){
      const x=-138+145*rnd(),z=133+rnd()*(j<850?107:61);
      if(z<146||z>237||Shushan.trail(x,z)<2.9||pond(x,z)<1.11)continue;
      const [u,v]=Kaifu.layout(x,z);
      if(abs(u)<30.3&&abs(v)<42||hypot(x-Kaifu.gate.x,z-Kaifu.gate.z)<5.6)continue;
      if(stems.some(([sx,,sz])=>(x-sx)**2+(z-sz)**2<6.25))continue;
      const h=(z<171?9.8:4.5)+rnd()*(z<173?9.5:7.2);
      tree(x,z,h,h*(.37+rnd()*.26));
    }
    // The bend in the forecourt wall and the pond edge are low enough
    // for the camera on the spur to look over.
    for(const [x,z,h] of [[-61,213,7],[-61,220,6],[-63,224,7.5],[-67,231,5],[-70,233,4],
      [-74,235,4.4],[-87,234,4.1],[-90,234,6.1],[-59,207,7.2],[-40,228,6.5]]){
      if(!Kaifu.yard(x,z)&&Shushan.trail(x,z)>2.8)tree(x,z,h,h*.59);
    }
    for(const sign of [-1,1])for(const [u,v,h] of KaifuHalls.pines){
      const [x,z]=Kaifu.local(u*sign,v);
      tree(x,z,h*.92,h*.35,true);
    }
    // Vary the bank heights: taller trees frame the pond, low coppice
    // breaks up the waterline without blocking the route through the gate.
    for(let i=0;i<78;i++){
      const a=i*2.4,r=1.12+rnd()*.62;
      const x=-48+9.7*cos(a)*r,z=218+8.7*sin(a)*r;
      if(x< -56.5||pond(x,z)<1.08||Kaifu.yard(x,z)||Shushan.trail(x,z)<2.7)continue;
      const h=z>221&&x< -43?2.5+2*rnd():3+5*rnd();
      tree(x,z,h,h*.55,true);
    }
    for(let i=0;i<129;i++){
      const x=-111+rnd()*102,z=230+rnd()*46;
      if(Kaifu.yard(x,z)||Shushan.trail(x,z)<3||hypot(x-Kaifu.gate.x,z-Kaifu.gate.z)<6)continue;
      const h=(x< -68&&x> -93?3.2:4.8)*(.63+.84*rnd());
      tree(x,z,h,h*.6,true);
    }
    // A few low, dense bushes mask the exposed roots next to the water.
    for(let j=0;j<48;j++){
      const x=-57+j*.39,z=207.3+.017*(x+47)**2+.57*sin(j*.86);
      if(pond(x,z)<1.055)continue;
      const y=soilY(x,z),h=1.1+1.9*rnd(),r=h*.75;
      for(let k=0;k<2;k++){
        const i=p.length/3,a=j*.96+k*1.57,dx=r*cos(a),dz=r*sin(a);
        p.push(x-dx,y-.47,z-dz,x+dx,y-.47,z+dz,x+dx,y+h,z+dz,x-dx,y+h,z-dz);
        uv.push(0,0,1,0,1,1,0,1);
        for(const l of [.095,.11,.82,.68])rgb.push(.86*l,.94*l,l);
        indices.push(i,i+1,i+2,i,i+2,i+3);
      }
    }
    const stem=new T.InstancedMesh(new T.CylinderGeometry(.41,1,1,5,1,true).translate(0,.5,0),
      new T.MeshLambertMaterial({color:season===3?0x484041:0x473c2f}),stems.length);
    const m=new T.Matrix4();
    stems.forEach(([x,y,z,h,r],i)=>stem.setMatrixAt(i,m.makeScale(r,h*.98,r).setPosition(x,y,z)));
    group.add(stem);occluders.push(stem);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
    const mat=new T.MeshBasicMaterial({map:bough,alphaTest:.42,side:T.DoubleSide,vertexColors:true,color:night?0x708296:0xffffff});
    mat.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        vec4 twig=texture2D(map,vMapUv);
        float l=dot(twig.rgb,vec3(.26,.63,.11));
        ${season===3?`
        float white=smoothstep(.05,.26,l+.05*vMapUv.y-.027);
        twig.rgb=mix(vec3(.024,.05,.084),vec3(.72,.79,.91),white)*(.61+.41*white+.35*l);`:
          season===2?'twig.rgb=vec3(1.94,.66,.21)*(.09+l*1.8);':'twig.rgb*=1.32;'}
        diffuseColor*=twig;
      `);
    };
    group.add(new T.Mesh(g,mat));return group;
  }
  return {build,grove};
})();
