// Chaohu launch. Origin at the waterline, bow along local -Z.
// Two passenger vessels share the lake shader, captain and fittings atlas.
const ChaohuBoat=(()=>{
  const T=THREE,{PI,sin,cos,abs,min,max}=Math;
  const V=(...xyz)=>new T.Vector3(...xyz);
  const ivory=0xfff6db,hull=0x136964,deep=0x10484c,white=0xfffdfa,
    orange=0xf45221,rust=0xb32c14,gold=0xffb845,teak=0xad5728,timber=0x693922,
    steel=0x71878c,navy=0x182d36,rope=0xe3bc80;
  // All walking is in the vessel's frame: x starboard, z aft. The flight
  // occupies a single well; a passenger may only switch floors at a landing.
  const stairs={low:3.28,high:8.48,half:1.08,count:16};
  const seats=[-8,-6.65,-5.3,-3.95,-1.36,0,1.36];
  const passengers=[
    [-3.22,3.98,9.66,1.76,0x373844],[-3.25,3.98,10.4,1.57,0xa33930],
    [3.22,3.98,11.38,1.71,0x303942],[-3.24,1.36,13.68,1.68,0xede2ce],
    [3.21,1.36,14.07,1.63,0x236786]
  ];
  function walkDeck(d,side,forward,heading,dt,aim){
    const oldX=d.x,oldZ=d.z,a=stairs.low,b=stairs.high;
    const stride=min(.1,dt)*(aim?.83:d.level%1?1.96:3.04)/max(1,Math.hypot(side,forward));
    const dx=(side*cos(heading)+forward*sin(heading))*stride;
    const dz=(side*sin(heading)-forward*cos(heading))*stride;
    function clear(x,z){
      const r=abs(x),upper=d.level===2,half=stairs.half;
      if(d.level%1)return r<half-.25;
      const bow=upper?-9.87:-11.72,stern=upper?8.48:12.58;
      if(r>3.38||z<(upper?-12.49:-14.5)||z>(upper?13.04:15.12))return false;
      if(!upper&&z< -12&&r>3.16+.34*(z+12))return false;
      // The helm, aft pennant, and small groups leaning on the rails.
      if(upper&&((z< -9.9&&z> -11.62&&r<.88)||(z>12.28&&r<.33)))return false;
      for(const [px,y,pz] of passengers)
        if((y>3)===upper&&abs(px-x)<.5&&abs(pz-z)<.53)return false;
      const wall=upper?2.42:2.52;
      if(abs(r-wall)<.31&&z>bow-.26&&z<stern+.26&&abs(z+2.7)>.65&&(!upper?abs(z-8.65)>.65:true))return false;
      if(abs(z-bow)<.29&&r<wall+.27&&(upper?r<1.03||r>1.89:r>.76))return false;
      if(!upper&&abs(z-stern)<.29&&r<wall+.27&&r>.76)return false;
      if(upper&&abs(z-stern)<.29&&r<wall+.27&&r>half-.25)return false;
      // No entry sideways through handrails or through the back of the flight.
      if(z>a-.27&&z<b+.27&&r<half+.27){
        if(r>half-.25)return false;
        if(upper?z<b-.1:z>a+.1)return false;
      }
      if(r>1.14&&r<wall)for(const u of seats)if(abs(u-z)<.59)return false;
      return true;
    }
    const n=max(1,Math.ceil(Math.hypot(dx,dz)/.07));
    if(dx||dz)for(let i=0;i<n;i++){
      if(clear(d.x+dx/n,d.z))d.x+=dx/n;
      if(clear(d.x,d.z+dz/n)){
        d.z+=dz/n;
        if(d.level%1||abs(d.x)<stairs.half-.25&&d.z>=a&&d.z<=b)
          d.level=d.z<=a?1:d.z>=b?2:1+(d.z-a)/(b-a);
      }
    }
    d.zone=d.level%1?'楼梯':d.level===2?
      (d.z>b?'二层后甲板':d.z< -9.87?'二层船头':abs(d.x)>2.42?'二层舷廊':'二层客舱'):
      d.z>12.58?'一层后甲板':d.z< -11.72?'一层船头':abs(d.x)>2.52?'一层舷廊':'一层客舱';
    return Math.hypot(d.x-oldX,d.z-oldZ);
  }
  function paint(){
    // Both nameboards and deck grain are packed into the same small map.
    const skin=document.createElement('canvas');skin.width=skin.height=512;
    const g=skin.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,512,512);
    g.fillStyle='#fcf0cf';g.fillRect(0,0,512,110);
    g.strokeStyle='#a77c46';g.lineWidth=3;g.strokeRect(7,7,498,96);
    g.textBaseline='middle';g.textAlign='center';
    g.fillStyle='#10484c';
    g.font='bold 74px "Songti SC", "SimSun", serif';g.fillText('巢 湖 姥 山 岛',256,58,470);
    g.fillRect(0,126,368,94);
    g.fillStyle='#ffdd92';
    g.beginPath();g.moveTo(18,198);g.quadraticCurveTo(30,183,48,177);
    g.quadraticCurveTo(36,156,15,149);g.quadraticCurveTo(34,148,56,157);
    g.quadraticCurveTo(74,139,96,138);g.lineTo(79,160);g.lineTo(98,157);
    g.quadraticCurveTo(82,180,60,181);g.closePath();g.fill();
    g.font='bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';g.fillText('旷野之翼 07',229,175,244);
    g.fillStyle='#f6fafb';g.fillRect(0,221,512,36);
    g.fillStyle='#155371';g.font='bold 27px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('中  庙  旅  游    ZHONG  MIAO  TOURS',256,240,493);
    let seed=574;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let k=0;k<600;k++){
      const y=258+rand()*253,x=rand()*600-140;
      g.strokeStyle='rgba(89,45,17,'+(.02+rand()*.17)+')';g.lineWidth=.4+rand()*1.1;
      g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+36,y+rand()*3,x+59,y-rand()*4,x+rand()*206,y);
      g.stroke();
    }
    const map=new T.CanvasTexture(skin);map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
    return map;
  }
  function launch(map){
    // All rails, paint, fittings, rope and letters are one opaque batch.
    const pos=[],indices=[],normal=[],color=[],uv=[],palette=new Map();
    function panel(c,pts,rect){
      const [a,b,d]=pts,n=V().subVectors(b,a).cross(V().subVectors(d,a)).normalize(),o=pos.length/3;
      if(!palette.has(c))palette.set(c,new T.Color(c));
      const rgb=palette.get(c);
      for(let i=0;i<pts.length;i++){
        const p=pts[i];pos.push(p.x,p.y,p.z);color.push(rgb.r,rgb.g,rgb.b);
        normal.push(Math.round(n.x*127),Math.round(n.y*127),Math.round(n.z*127));
        if(rect)uv.push(rect[i===1||i===2?2:0]/512,1-rect[i>1?3:1]/512);
        else uv.push(.88,.64);
        if(i>1)indices.push(o,o+i-1,o+i);
      }
    }
    function strip(c,lower,upper){
      for(let j=0;j<lower.length;j++){
        const k=(j+1)%lower.length;
        panel(c,[lower[j],lower[k],upper[k],upper[j]]);
      }
    }
    function box(c,x,y,z,w,h,d){
      const rim=Y=>[V(x-w*.5,Y,z-d*.5),V(x-w*.5,Y,z+d*.5),V(x+w*.5,Y,z+d*.5),V(x+w*.5,Y,z-d*.5)];
      const a=rim(y-h*.5),b=rim(y+h*.5);
      strip(c,a,b);panel(c,a);panel(c,b);
    }
    function rod(c,p,q,r,N=7,end=r){
      const a=V(...p),b=V(...q),dir=V().subVectors(b,a).normalize();
      const t=V().crossVectors(abs(dir.x)>.65?V(0,1,0):V(1,0,0),dir).normalize();
      const u=V().crossVectors(dir,t);
      const loop=(v,k)=>Array.from({length:N},(_,i)=>{
        const theta=2*PI*i/N;
        return v.clone().addScaledVector(t,k*cos(theta)).addScaledVector(u,k*sin(theta));
      });
      const f=loop(a,r),l=loop(b,end);strip(c,f,l);panel(c,f);panel(c,l);
    }
    function ring(x,y,z,r,thick,tilt,life,transom=false){
      // In-plane basis at tilt=0 is the local (Z,Y) plane.
      const edge=a=>Array.from({length:life?9:5},(_,i)=>{
        const b=i*2*PI/(life?9:5),rho=r+thick*sin(b),u=thick*cos(b),v=rho*sin(a);
        if(transom)return V(x+rho*cos(a),y+v,z+u);
        return V(x+u*cos(tilt)-v*sin(tilt),y+u*sin(tilt)+v*cos(tilt),z+rho*cos(a));
      });
      const count=life?36:20;
      let last=edge(0);
      for(let j=1;j<=count;j++){
        const next=edge(j*2*PI/count);
        strip(life?((j+1)%9<3?white:orange):rope,last,next);
        last=next;
      }
    }
    // Chine, plimsoll line, ivory strake and sheer rise towards the bow.
    const profile=[[0,-4.18,.27],[.42,-3.94,.19],[.89,-3.4,.105],[1.21,-2.68,.048],
      [1.37,-1.76,.012],[1.41,-.65,0],[1.41,1.6,0],[1.36,3.32,.029],[1.20,3.93,.046],[.97,4.08,.058]];
    function loop(y,w=1,l=1,slope=1){
      const right=profile.map(([x,z,lift])=>V(x*w,y+lift*slope,z*l));
      return right.concat(right.slice(1).reverse().map(v=>V(-v.x,v.y,v.z)));
    }
    const chine=loop(-.33,.72,.84,0),red=loop(.083,.886,.952,.13),green=loop(.157,.904,.96,.17);
    strip(rust,chine,red);strip(orange,red,green);
    strip(0xffbf1c,green,loop(.415,.955,.978,.68));
    strip(0xffcd28,loop(.415,.955,.978,.68),loop(.77));
    strip(white,loop(.77),loop(.814));strip(navy,loop(.814),loop(.88));
    strip(gold,loop(.88),loop(.88,.93,.975));strip(white,loop(.88,.93,.975),loop(.77,.93,.975,.018));
    panel(timber,loop(.768,1,1,0));
    for(let i=1;i<profile.length;i++){
      const [w0,z0]=profile[i-1],[w1,z1]=profile[i];
      const n=Math.ceil((z1-z0)/.18);
      for(let j=0;j<n;j++){
        const w=k=>w0+(w1-w0)*k/n,z=k=>z0+(z1-z0)*k/n;
        const plank=[V(-w(j),.78,z(j)+.004),V(w(j),.78,z(j)+.004),
          V(w(j+1),.78,z(j+1)-.004),V(-w(j+1),.78,z(j+1)-.004)];
        const v=258+((i*89+j*37)%210);
        if(i===1&&j===0)plank.shift();
        panel((z(j)>.24&&z(j)<3.5)?0x986543:[0xbc7951,0xce8958,0xc48047,0xcd8352][(i+j)%4],
          plank,[10,v,500,v+23]);
      }
    }
    for(const s of [-1,1]){
      // Hull lettering, rubber fenders and a gap in the rails for boarding.
      const plate=z=>V(s*1.412,0,.48-z);
      panel(white,[plate(-s*.81).setY(.719),plate(s*.81).setY(.719),
        plate(s*.81).setY(.5),plate(-s*.81).setY(.5)],[0,126,368,220]);
      for(const z of [-1.45,1.95,3.18]){
        rod(rope,[s*1.33,1.02,z],[1.426*s,.75,z],.019);
        rod(navy,[s*1.426,.71,z],[s*1.44,.302,z],.092,9,.097);
        rod(steel,[s*1.426,.7,z],[s*1.426,.793,z],.092,9,.056);
        rod(navy,[s*1.44,.302,z],[s*1.44,.243,z],.097,9,.055);
      }
      for(const section of [profile.slice(0,5),[[1.41,.04,0],...profile.slice(6)]]){
        let prev;
        for(const [w,z,b] of section){
          const x=w*s*.961,v=.88+b,top=1.43+.33*b;
          if(x||s===1){
            rod(ivory,[x,v,z*.988],[x,top,z*.988],.029);
            rod(steel,[x,v-.02,z*.988],[x,v+.052,z*.988],.043);
          }
          const upper=[x,top,z*.988],mid=[x,(v+top)*.5,z*.988];
          if(prev){rod(teak,prev.upper,upper,.047);rod(white,prev.mid,mid,.018)}
          prev={upper,mid};
        }
      }
      const x=s*1.31;
      ring(x,1.31,-2.17,.287,.067,.085*s,true);
      rod(rope,[x,1.61,-2.16],[x,1.41,-2.43],.014);
      rod(rope,[x,1.61,-2.16],[x,1.41,-1.89],.014);
      ring(s*1.44,1.54,2.17,.32,.073,0,true);
      // Two navigation lamps and a jacket of brass around the bow posts.
      const lamp=1.15*s;
      rod(steel,[lamp,1.445,-2.65],[lamp,1.5,-2.65],.082);
      rod(s<0?0xf5321d:0x54de98,[lamp,1.5,-2.65],[lamp,1.58,-2.65],.067,8,.052);
      rod(gold,[lamp,1.58,-2.65],[lamp,1.606,-2.65],.067);
    }
    // Low forward hatch. Raised centre rib and raked sheer on both sides.
    for(const s of [-1,1]){
      const edge=i=>V(s*.958*profile[i][0],.886+profile[i][2],profile[i][1]*.99);
      const rib=i=>V(0,edge(i).y+.033*i,edge(i).z);
      panel(gold,[edge(0),edge(1),rib(1)]);
      for(let j=1;j<3;j++)panel(gold,[edge(j),edge(j+1),rib(j+1),rib(j)]);
      panel(white,[edge(3),rib(3),V(0,.78,edge(3).z),V(edge(3).x,.78,edge(3).z)]);
    }
    for(let i=0;i<3;i++)ring(-.5,.818,-2.32,.109+i*.041,.021,PI*.5,false);
    box(steel,0,1.05,-3.34,.41,.064,.23);
    for(const s of [-1,1])rod(navy,[s*.11,1.04,-3.34],[s*.11,1.16,-3.34],.05);
    rod(steel,[-.28,1.16,-3.34],[.28,1.16,-3.34],.044);
    box(teak,0,1.434,4.03,1.92,.075,.076);box(white,0,1.184,4.03,1.91,.034,.042);
    // Low open cockpit, swept windshield and two outboards. Keep the
    // photographer in front of the glass, with an unobstructed horizon.
    for(const s of [-1,1]){
      const a=s*1.28,b=s*.16;
      panel(0x507684,[V(a,1.12,-1),V(b,1.12,-1.29),V(b,1.68,-.87),V(a,1.63,-.62)]);
      rod(white,[a,1.63,-.62],[b,1.68,-.87],.036);
      rod(steel,[a,1.63,-.62],[a,1.07,.26],.027);
      for(const z of [.58,1.74,2.9]){
        box(0xe4e5cf,s*.64,1.06,z,.89,.34,.64);
        box(orange,s*.64,1.29,z+.24,.89,.6,.18);
        box(white,s*.64,1.56,z+.24,.88,.1,.19);
      }
      const x=s*.48;
      box(navy,x,.44,4.24,.73,.96,.52);
      box(steel,x,.96,4.23,.64,.15,.46);
      box(0x202c38,x,.06,4.52,.39,.86,.27);
      box(white,x,.77,4.52,.63,.1,.025);
    }
    rod(white,[1.13,.91,3.54],[1.13,2.06,3.54],.024);
    panel(orange,[V(1.13,2.06,3.54),V(1.13,1.73,3.54),V(1.37,1.85,4.06)]);
    // Pilot console to port, beside the photographer. Six teak spokes and
    // brass ends, with the right hand meeting the wheel at two o'clock.
    const px=-1.01,pz=-.4;
    box(hull,px,1.205,pz-.565,.457,.844,.286);
    box(ivory,px,1.652,pz-.565,.49,.098,.308);
    rod(steel,[px,1.76,pz-.568],[px,1.76,pz-.369],.046);
    const spoke=(a,r)=>[px+r*cos(a),1.76+r*sin(a),pz-.387];
    for(let i=0;i<24;i++){
      const a=PI*i/12;
      rod(teak,spoke(a,.204),spoke(a+PI/12,.204),.022);
      if(i%4===2){
        rod(teak,spoke(a,.02),spoke(a,.245),.016);
        rod(gold,spoke(a,.24),spoke(a,.262),.02);
      }
    }
    const material=new T.MeshPhongMaterial({vertexColors:true,map,side:T.DoubleSide,
      shininess:22,specular:0x1e1e1e});
    function part(name){
      const geo=new T.BufferGeometry();
      geo.setIndex(indices.slice());
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('normal',new T.Int8BufferAttribute(normal,3,true));
      geo.setAttribute('color',new T.Float32BufferAttribute(color,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      const mesh=new T.Mesh(geo,material);
      mesh.name=name;
      pos.length=indices.length=normal.length=color.length=uv.length=0;
      return mesh;
    }
    const fast=part('快艇');
    // Separate low-speed passenger boat. Keep the helm, captain and rail
    // height life-size rather than scaling the entire speedboat.
    // Zhongmiao's two-deck tour boat. Dimensions derived from the supplied
    // side elevation, using guardrails and people as scale references.
    // Paired arches over the aft deck; a swept mast rises over the saloon.
    const porcelain=0xf5f8fc,blue=0x136387,glass=0x102937,rubber=0x142331,bright=0xfffef9;
    const sections=[[-16.1,.09],[-15.72,1.43],[-14.64,2.77],[-12.34,3.54],[-9.57,3.78],
      [10.7,3.78],[14.79,3.61],[15.83,3.36]];
    const contour=(y,w=1,l=1)=>[...sections.map(([z,x])=>V(-x*w,y,z*l)),
      ...sections.slice().reverse().map(([z,x])=>V(x*w,y,z*l))];
    for(const [a,b,k,l,r,q,color] of [
      [-.85,.06,.75,.93,.91,.962,0x444e51],[.06,.96,.93,1,.962,1,0xc0ced1],
      [.96,1.075,1,1.007,1,1,navy],[1.075,1.17,1.007,1,1,1,blue],
      [1.17,1.36,1,.988,1,.996,porcelain]])
      strip(color,contour(a,k,r),contour(b,l,q));
    panel(0x9ca8a3,contour(1.36,.988,.996));

    // Open windows, doors and aisles. Keep the chairs, joinery and stair
    // treads in the hull batch, including their interior-facing surfaces.
    function saloon(y,front,rear,x,upper){
      const h=upper?2.22:2.28;
      const span=(lo,hi,fn)=>fn((lo+hi)*.5,hi-lo);
      for(const s of [-1,1]){
        const c=s*x;
        for(const [lo,hi] of upper?[[front,-3.65],[-1.75,rear]]:[[front,-3.65],[-1.75,7.7],[9.6,rear]]){
          span(lo,hi,(z,w)=>{
            box(porcelain,c,y+.415,z,.112,.83,w);
            box(navy,c,y+.855,z,.16,.05,w);
            box(white,c,y+h-.125,z,.134,.25,w);
            box(blue,c,y+h-.284,z,.15,.07,w);
          });
          const n=Math.ceil((hi-lo)/1.6);
          for(let i=0;i<=n;i++)box(i%3?steel:bright,c,y+h*.5,lo+(hi-lo)*i/n,.137,h,i%3?.055:.14);
        }
        for(const z of upper?[-2.7]:[-2.7,8.65]){
          box(steel,c,y+h-.08,z,.18,.16,1.9);
          for(const u of [-.93,.93])box(blue,c,y+1,z+u,.16,2,.06);
        }
        for(const z of [front,rear]){
          const lo=upper?(z===front?2.15:stairs.half):1.05;
          span(lo,x,(m,w)=>{
            box(porcelain,s*m,y+.422,z,w,.844,.122);
            box(blue,s*m,y+.881,z,w,.074,.138);
            box(white,s*m,y+h-.16,z,w,.32,.158);
            box(steel,s*lo,y+h*.5,z,.1,h,.134);
          });
          if(upper&&z===front)box(porcelain,s*.395,y+h*.5,z,.79,h,.12);
        }
        for(const z of seats){
          const u=s*1.78;
          box(steel,u,y+.215,z,.59,.43,.31);
          box(0x1e536e,u,y+.48,z,.82,.16,.6);
          box(0x235e79,u,y+.84,z+.25,.81,.71,.135);
          box(ivory,u,y+1.161,z+.243,.82,.16,.16);
          box(teak,s*1.39,y+.715,z,.071,.065,.56);
        }
        for(let z=front+2;z<rear-1;z+=3.7)box(ivory,s*1.77,y+h-.04,z,.17,.048,1.28);
      }
    }
    saloon(1.36,-11.72,12.58,2.52,false);
    saloon(3.98,-9.87,8.48,2.42,true);
    // Split the upper deck around the stairwell. A continuous deck collider
    // follows the tread nosings so the walking camera doesn't judder.
    const {low,high,half,count}=stairs;
    function slab(l,r,a,b){
      box(porcelain,(l+r)/2,3.8,(a+b)/2,r-l,.32,b-a);
      box(0xadafa6,(l+r)/2,3.968,(a+b)/2,r-l,.016,b-a);
    }
    slab(-3.81,3.81,-13.35,low);
    slab(-3.81,3.81,high,13.93);
    slab(-3.81,-half,low,high);slab(half,3.81,low,high);
    const run=(high-low)/count,rise=2.62/count;
    for(let i=0;i<count;i++){
      const z=low+run*(i+.5),y=1.36+rise*(i+1);
      box(steel,0,y-rise/2,z,half*2,rise,run);
      box(i%2?0x905733:0xa8683d,0,y+.006,z,half*2,.012,run);
      box(rope,0,y+.016,z-run*.46,half*2,.012,.026);
    }
    for(const s of [-1,1]){
      const x=s*half;
      box(porcelain,x,2.5,(low+high)/2,.11,2.28,high-low);
      box(blue,x,4.37,(low+high)/2,.081,.81,high-low);
      box(teak,x,4.81,(low+high)/2,.11,.08,high-low);
      rod(teak,[x*.9,2.36,low],[x*.9,4.98,high],.047);
      for(let i=0;i<=4;i++)rod(steel,[x*.9,1.36+.655*i,low+1.3*i],[x*.9,2.36+.655*i,low+1.3*i],.026,5);
    }
    box(porcelain,0,2.5,high,half*2,2.28,.1);
    box(blue,0,4.37,low,half*2,.81,.09);
    box(teak,0,4.81,low,half*2,.08,.11);
    box(white,0,6.32,-1.82,7.31,.23,21.98);
    box(0x8c9797,0,6.451,-1.82,7.05,.035,21.63);
    // Sheer and quarter panels are specified as [longitudinal, height].
    for(const s of [-1,1]){
      const flank=(x,color,points)=>panel(color,points.map(([z,y])=>V(s*x,y,z)));
      const band=(x,z0,z1,a,b,col)=>flank(x,col,[[z0,a],[z1,a],[z1,b],[z0,b]]);
      for(const [start,end] of [[-11.82,-3.3],[-2.15,8.1],[9.2,15.1]]){
        band(3.69,start,end,1.17,1.93,porcelain);
        for(let z=start;z<end;z+=.91)box(steel,s*3.67,2.1,z,.037,.39,.039);
        box(steel,s*3.67,2.32,(start+end)/2,.049,.048,end-start);
      }
      for(const [u,v] of [[-3.3,-2.15],[8.1,9.2]]){
        band(3.67,u,v,1.18,1.94,0x72828c);
        box(steel,s*3.67,2.31,(u+v)/2,.06,.058,v-u);
      }
      for(let j=0;j<4;j++){
        const [z,w]=sections[j];
        const [v,b]=sections[j+1];
        const pt=(x,y,t)=>V(s*x*.979,y,t*.994);
        panel(white,[pt(w,1.27,z),pt(b,1.27,v),pt(b,1.93,v),pt(w,1.93,z)]);
        rod(steel,[s*w*.979,1.93,z*.994],[s*w*.979,2.35,z*.994],.03,5);
        rod(steel,[s*w*.979,2.35,z*.994],[s*b*.979,2.35,v*.994],.034,5);
      }
      flank(3.83,bright,[[-14.28,3.56],[14.15,3.56],[13.46,4.27],[-13.66,4.27]]);
      flank(3.68,white,[[-13.08,6.18],[9.07,6.18],[8.79,6.48],[-12.76,6.48]]);
      // Slanting white Y brace on the upper promenade and its roundel.
      flank(3.84,porcelain,[[-.56,4.25],[4.74,8.32],[5.16,8.19],[3.3,4.21]]);
      flank(3.84,porcelain,[[3.29,4.28],[6.79,1.85],[4.69,1.85],[2.12,3.65],[.01,4.25]]);
      flank(3.65,porcelain,[[6.83,6.43],[10.61,8.11],[10.17,8.26],[8.59,6.43]]);
      rod(blue,[s*3.841,4.99,2.53],[s*3.89,4.99,2.53],.52,24);
      flank(3.90,white,[[2.17,5.05],[2.48,4.99],[2.82,5.27],[2.63,4.91],[2.36,4.89]]);
      const u=s>0?-.91:-11.32,v=s>0?-11.32:-.91;
      panel(white,[V(s*3.85,4.24,u),V(s*3.85,4.24,v),V(s*3.85,3.61,v),V(s*3.85,3.61,u)],[2,222,510,255]);
      for(let j=0;j<=29;j++)box(steel,s*3.68,4.54,-13.53+.93*j,.04,.65,.045);
      for(const y of [4.52,4.85])box(steel,s*3.68,y,0,.048,.045,27.09);
      for(const z of [-11.5,-6.14,1.5,9.52,13.2]){
        box(0x173040,s*3.53,.61,z,.12,.43,.48);
        rod(rubber,[s*3.78,1.32,z],[s*3.78,.53,z],.089,6);
      }
      for(const z of [-10.91,10.48])ring(s*3.72,2.03,z,.296,.06,0,true);
      ring(s*3.72,4.45,12.14,.316,.065,0,true);
      // Sweep back along each gunwale from the Y brace to the stern fin.
      let prev;
      for(let j=0;j<=12;j++){
        const u=j/12,x=s*(3.84-.19*u),z=4.83+5.57*u,y=8.29-.14*u+3.04*u*(1-u);
        const ab=[V(x,y,z),V(x-s*.32,y,z),V(x-s*.32,y-.116,z),V(x,y-.116,z)];
        if(prev)strip(bright,prev,ab);
        prev=ab;
      }
      for(const z of [-12.86,13.41])for(const y of [4.5,4.85])
        box(steel,s*1.83,y,z,3.68,.041,.045);
      for(const y of [4.46,4.84])for(const x of [1,2,3])
        box(steel,s*x,y-.13,-12.86,.037,.52,.034);
      box(white,s*1.74,4.15,-12.87,3.54,.34,.15);
      box(porcelain,s*1.8,1.57,15.61,3.61,.72,.24);
      box(steel,s*1.76,2.34,15.53,3.55,.055,.05);
      ring(s*1.87,2.02,15.78,.31,.061,0,true,true);
      box(white,s*1.7,6.81,-7.87,1.45,.74,1.01);
      box(glass,s*1.7,6.91,-8.41,1.2,.43,.1);
      box(s>0?hull:rust,s*3.37,6.61,-12.14,.13,.21,.23);
    }
    // Raked mast, VHF aerials, radar crossbar, stern pennant.
    for(const s of [-1,1]){
      for(const pts of [[[-5.58,6.45],[-2.78,11.43],[-2.49,11.43],[-4.26,6.45]],
        [[-5.31,6.46],[-4.1,7.85],[-3.14,6.46]]])
        panel(white,pts.map(([z,y])=>V(s*.16,y,z)));
      rod(white,[s*.14,6.46,-5.43],[s*.14,11.42,-2.64],.127);
      rod(steel,[s*2,6.45,-9.33],[s*2,7.48,-9.33],.017,5);
    }
    box(white,0,10.49,-3.06,1.38,.2,1.37);
    rod(white,[0,6.45,-11.16],[0,7.14,-11.16],.22,10);
    rod(steel,[0,3.98,12.63],[0,6.08,12.63],.036);
    panel(rust,[V(0,6.08,12.63),V(.23,5.96,13.62),V(.18,5.21,13.59),V(0,5.32,12.63)]);
    box(porcelain,0,4.49,-11.08,1.03,1.02,.37);
    box(navy,0,5.07,-11.08,1.08,.14,.49);
    for(let i=0;i<14;i++){
      const rim=a=>[.22*cos(a),4.97+.22*sin(a),-10.69],a=PI*i/7;
      rod(teak,rim(a),rim(a+PI/7),.023,5);
      if(i%3===0)rod(steel,[0,4.97,-10.69],rim(a),.017,5);
    }
    // Passengers share the hull batch. Keep the bow lookout, sightlines
    // and boarding gaps clear. Heights are relative to the deck surface.
    for(const [x,y,z,h,coat] of passengers){
      const s=Math.sign(x),face=0xe6ae80;
      for(const a of [-1,1]){
        const v=z+a*.106;
        rod(0x24313d,[x,y,v],[x,y+h*.51,v],.066,5,.095);
        box(rubber,x+s*.035,y+.047,v,.237,.094,.132);
        rod(coat,[x,y+h*.75,z+a*.183],[x+s*.145,y+.97,z+a*.22],.073,5,.059);
        rod(face,[x+s*.145,y+.97,z+a*.22],[s*3.68,y+.92,z+a*.16],.052,5,.041);
      }
      loft(coat,x,z,[[y+h*.45,.156,.186],[y+h*.74,.157,.239],[y+h*.83,.105,.133]],7);
      bead(face,x+.048*s,y+h-.164,z,.128,.16,.122,6);
      loft(0x322c2c,x+.021*s,z,[[y+h-.13,.146,.133],[y+h-.041,.126,.115],[y+h,.065,.054]],7);
    }
    const cruise=part('观鸟游船'),vessel=new T.Group();
    vessel.add(fast,cruise);cruise.visible=false;
    // Captain's local origin is at his feet. He turns to the visitor in
    // port and lowers the greeting hand to the helm once under way.
    const uniform=0x1b3a5c,lapel=0x2a5374,suit=0x162b42,skin=0xffba84,
          hair=0x493538,black=0x171423,salt=0x8c7d72;
    function loft(c,x,z,shape,N=12){
      let last;
      for(const [y,w,d,shift=0] of shape){
        const rim=Array.from({length:N},(_,i)=>{
          const a=2*PI*i/N;
          return V(x+w*sin(a),y,z-d*cos(a)+shift);
        });
        if(last)strip(c,last,rim);else panel(c,rim);
        last=rim;
      }
      panel(c,last);
    }
    function bead(c,x,y,z,w,h,d,N=8){
      loft(c,x,z,[-.98,-.62,.05,.68,.98].map(a=>[y+a*h,w*Math.sqrt(1-a*a),d*Math.sqrt(1-a*a)]),N);
    }
    for(const s of [-1,1]){
      const x=s*.125;
      loft(suit,x,0,[[.079,.074,.077],[.404,.093,.093,-.029],[.74,.098,.12],[.86,.11,.119]],8);
      loft(navy,x,-.044,[[.009,.089,.149],[.081,.087,.147],[.146,.071,.086,.05]],8);
      loft(0x191b26,x,-.044,[[.002,.089,.149],[.024,.092,.15]],8);
    }
    loft(uniform,0,0,[[.767,.209,.137],[.92,.214,.156],[1.245,.237,.143],[1.336,.242,.119],[1.403,.115,.095]]);
    // Breton stripes show through the open jacket.
    for(let j=0;j<11;j++){
      const y=.895+.043*j;
      panel(j%2?lapel:ivory,[V(-.089,y,-.159),V(.089,y,-.159),V(.089,y+.043,-.159),V(-.089,y+.043,-.159)]);
    }
    for(const s of [-1,1]){
      rod(lapel,[s*.096,.88,-.139],[s*.119,1.396,-.118],.034);
      for(let i=0;i<3;i++)rod(gold,[s*.14,.93+.12*i,-.117],[s*.14,.93+.12*i,-.141],.016);
      rod(gold,[s*.136,1.381,-.017],[s*.251,1.332,-.012],.039);
    }
    rod(orange,[0,1.39,0],[0,1.43,0],.12,12,.094);
    rod(skin,[0,1.421,0],[0,1.52,0],.077,10,.081);
    // Rest one hand at the belt.
    rod(uniform,[-.195,1.307,0],[-.33,1.063,.038],.092,9,.076);
    rod(uniform,[-.33,1.063,.038],[-.236,.953,-.139],.075,9,.066);
    rod(gold,[-.259,.978,-.101],[-.249,.971,-.117],.07);
    bead(skin,-.213,.92,-.148,.063,.071,.049);
    const body=part('Ferry captain');body.position.set(px,.78,pz);vessel.add(body);
    // Head pivot doubles as the anchor for the boarding prompt.
    loft(skin,0,0,[[-.155,.066,.079,-.029],[-.126,.113,.107,-.02],[-.068,.149,.136,-.004],
      [.011,.152,.146],[.089,.144,.139],[.137,.107,.097]],16);
    loft(hair,0,.062,[[-.115,.064,.042],[-.081,.132,.097],[.051,.166,.114],[.12,.127,.103]]);
    for(const s of [-1,1]){
      bead(skin,s*.15,-.016,.001,.037,.056,.032);
      bead(0xd98b60,s*.163,-.015,-.023,.016,.033,.011,6);
      rod(salt,[s*.147,.062,-.025],[s*.141,-.033,-.044],.026,7,.014);
      bead(black,s*.065,.004,-.131,.018,.024,.016);
      bead(white,s*.066,.013,-.146,.005,.006,.003,5);
      rod(hair,[s*.041,.044,-.142],[s*.089,.052,-.126],.009,6,.011);
      rod(hair,[s*.089,.052,-.126],[s*.1,.039,-.112],.01,5,.005);
      bead(0xea9769,s*.096,-.042,-.107,.023,.01,.01);
      rod(hair,[0,-.066,-.146],[s*.081,-.075,-.129],.019,7,.01);
      rod(hair,[s*.077,-.076,-.129],[s*.095,-.061,-.123],.011,6,.003);
      rod(0x8a3925,[0,-.105,-.122],[s*.046,-.094,-.123],.007,6,.005);
    }
    bead(0xf6a46c,0,-.038,-.151,.034,.03,.036);
    bead(hair,0,-.142,-.105,.038,.024,.018);
    // Ivory peaked cap, brass cord and a tiny anchor badge.
    loft(suit,0,0,[[.068,.163,.171],[.127,.178,.189]],16);
    loft(ivory,0,0,[[.114,.174,.186],[.178,.208,.216],[.214,.159,.189],[.222,.092,.114]],16);
    loft(gold,0,0,[[.077,.17,.181],[.087,.174,.181]],16);
    loft(navy,0,-.09,[[.056,.152,.161],[.071,.156,.168]],16);
    rod(uniform,[0,.151,-.197],[0,.151,-.219],.049,12);
    rod(gold,[0,.172,-.221],[0,.124,-.221],.005);
    rod(gold,[-.019,.159,-.221],[.019,.159,-.221],.005);
    for(const s of [-1,1])rod(gold,[0,.124,-.221],[s*.024,.144,-.221],.005);
    const captain=part('Captain gaze');captain.position.set(0,1.58,0);body.add(captain);
    rod(uniform,[0,0,0],[.065,-.253,-.119],.097,9,.079);
    rod(uniform,[.065,-.245,-.113],[-.012,-.238,-.314],.081,9,.06);
    for(const z of [-.252,-.287])rod(gold,[.005,-.238,z],[.001,-.238,z-.014],.068);
    bead(skin,-.029,-.236,-.36,.064,.046,.068);
    for(let j=0;j<4;j++){
      const x=-.068+.024*j;
      rod(skin,[x,-.237,-.38],[x,-.244,-.441+.011*abs(j-1)],.014,6,.012);
    }
    rod(skin,[-.061,-.24,-.335],[-.109,-.25,-.38],.019,6,.016);
    const hand=part('Pilot right arm');hand.position.set(.206,1.318,0);body.add(hand);
    return {vessel,body,captain,hand,fast,cruise,choose(fastMode){
      fast.visible=fastMode;cruise.visible=!fastMode;
      body.position.set(fastMode?px:0,fastMode?.78:3.98,fastMode?pz:-10.32);
    }};
  }
  // Keep the wind ripples at their original scale. Four repeats occupy
  // the red/green/alpha channels, while the blue channel stores one depth
  // chart for both land masses. No extra texture or reflection pass.
  const chart={xmin:-630,zmin:-970,width:1500,length:1500,depth:108};
  function lakeMap(){
    const tile=128,n=tile*4,pix=new Uint8Array(n*n*4),fields=new Float32Array(tile*tile*3);
    let seed=67482;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
    for(let tiles=4;tiles<=64;tiles*=2){
      const noise=Float32Array.from({length:tiles*tiles*3},rand);
      for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
        const x=i*tiles/tile,y=j*tiles/tile;
        for(let k=0;k<3;k++){
          let sum=0;
          for(let u=x|0;u<=(x|0)+1;u++)for(let v=y|0;v<=(y|0)+1;v++){
            const a=abs(x-u),b=abs(y-v);
            sum+=noise[((u%tiles)+(v%tiles)*tiles)*3+k]*(1-a*a*(3-2*a))*(1-b*b*(3-2*b));
          }
          fields[(i+j*tile)*3+k]+=sum*(k===2?1/Math.sqrt(tiles):.33);
        }
      }
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const p=(i+j*n)*4,q=3*((i%tile)+(j%tile)*tile);
      for(let k=0;k<3;k++)pix[p+(k===2?3:k)]=max(0,min(255,(.5+fields[q+k])*255));
      const x=chart.xmin+(i+.5)*chart.width/n,z=chart.zmin+(j+.5)*chart.length/n;
      // Encode the sheltered green shallows in the existing lake chart.
      // Raising the rendered lake bed here leaks mud through the surface
      // on phones with a 16-bit depth buffer.
      const wz=Laoshan.worldZ(z);
      let depth=Laoshan.bed(x,wz);
      // The 1:1 Terrarium DEM reports open lake as height 0, not as a
      // negative depth. The water shader reads this chart as a lake bed,
      // so zero would make the entire chart rectangle look like a shallow
      // green flat and mirror fake land. Write real negative depths beyond
      // the OSM shore, fading from a shallow rim to the open lake.
      // Only the island part of the chart uses the island shoreline.
      // z>=144 is the mainland shore, whose own bed values are already
      // signed (deep water = -5) and must stay untouched.
      if(z<144&&depth===0){
        const outside=Laoshan.radius(x,wz);
        if(outside>=1)depth=-1.15-2.85*min(1,(outside-1)*438/46);
      }
      if(depth<0&&x< -134&&x> -406&&z> -240&&z<64){
        const shelter=min(1,max(0,(.86*x+201-z)/29),(x+406)/45,(-134-x)/36);
        depth+=shelter*max(0,-.72+.31*cos(.054*x+.037*z)+.18*sin(.12*z)-depth);
      }
      if(depth<0&&x> -310&&x< -212&&z> -688&&z< -610){
        const shelter=max(0,min(1,(z+679)/16,(x+304)/24,(-219-x)/33));
        depth+=shelter*max(0,-.85+.27*sin(x*.12+z*.08)-depth);
      }
      pix[p+2]=max(0,min(255,Math.round((depth+4)*255/chart.depth)));
    }
    const tex=new T.DataTexture(pix,n,n);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;
    return tex;
  }
  const vertexShader=`
    varying vec3 world;
    void main(){
      vec4 pt=modelMatrix*vec4(position,1.);
      world=pt.xyz;
      gl_Position=projectionMatrix*viewMatrix*pt;
    }`;
  const fragmentShader=`
    uniform float time;
    uniform float throttle,cruise,astern;
    uniform vec3 sun;
    uniform vec4 course,moored;
    uniform sampler2D lake;
    varying vec3 world;
    float bed(vec2 p){
      if(p.y<144.-${Laoshan.gap}.)p.y+=${Laoshan.gap}.;
      else if(p.y<144.)return -4.;
      vec2 uv=(p-vec2(${chart.xmin}.,${chart.zmin}.))/vec2(${chart.width}.,${chart.length}.);
      vec2 edge=min(uv,1.-uv);
      // Only periodic wave samples may wrap. Fade terrain back to deep lake
      // at the chart margins, even at telephoto focal lengths.
      // Blue is a height field, not a tiling wave. Derivatives of the
      // reflected ray jump across cells and otherwise pull the distant
      // coast into open water through coarse mip levels.
      #if __VERSION__ >= 300
        float h=textureLod(lake,clamp(uv,.006,.994),0.).b;
      #else
        float h=texture2D(lake,clamp(uv,.006,.994),-9.).b;
      #endif
      h*=${chart.depth}.;
      return h*smoothstep(.003,.041,min(edge.x,edge.y))-4.;
    }
    void main(){
      vec2 p=world.xz;
      vec3 ray=world-cameraPosition;
      float dist=length(ray);
      vec3 view=-ray/dist;
      // Long wavelets crossed by two fields of shorter wind wrinkles.
      // Break the regular sampling grid in distant oblique views.
      vec2 swell=texture2D(lake,mat2(.0013,-.0021,.0017,.0023)*p+time*.002).rg-.5;
      vec2 wind=p+swell*1.6;
      vec2 q=mat2(.058,-.017,.041,.219)*p+swell*.074;
      // Retain some anisotropic chop beyond the near normal map.
      // Reuse both channels to break up long streaks at glancing angles.
      vec3 a=texture2D(lake,.5*(q+vec2(.021,-.097)*time),-.78).rga;
      vec3 b=texture2D(lake,.5*(mat2(2.28,.53,-.53,2.28)*q+vec2(-.057,.139)*time)).rga;
      vec3 c=texture2D(lake,.5*(mat2(6.7,-1.08,1.08,6.7)*q-vec2(.083,.262)*time)).rga;
      vec3 noise=a+.69*b+.38*c-1.035+vec3(swell*.205,0.);
      vec2 chop=texture2D(lake,mat2(.0042,.013,-.0063,.019)*wind+time*vec2(.008,-.013),-.45).rg-.5;
      chop*=1.-.83*smoothstep(95.,460.,cameraPosition.y);
      noise.xy+=chop*mix(.19,.64,smoothstep(20.,220.,dist));
      float shore=bed(p);
      float shallows=smoothstep(-3.65,.95,shore);
      vec2 tilt=noise.xy*vec2(.183,.316);
      vec3 normal=normalize(vec3(tilt.x,1.,tilt.y));
      vec3 reflected=reflect(-view,normal);
      vec2 dir=normalize(ray.xz+vec2(.00001));
      float pitch=view.y/max(.001,length(view.xz));
      float slope=max(.011,pitch+(tilt.y*1.19+tilt.x*.51)*clamp(pitch*7.,.19,1.));
      float fresnel=pow(1.-clamp(dot(normal,view),.0,1.),3.);
      vec3 sky=mix(vec3(.406,.734,.814),vec3(.059,.307,.551),smoothstep(.015,.41,reflected.y));
      float beam=clamp(dot(reflected,sun),0.,1.);
      float gold=pow(beam,12.);
      sky+=vec3(.44,.192,.046)*gold;
      // March only three fixed heights against a low-res island silhouette.
      // Sampling reciprocal elevation also works from high up on the island.
      vec2 stepXZ=(dir+tilt*.72)/slope;
      float tree=bed(p+stepXZ*2.1);
      float land=max(tree+.51,max(bed(p+stepXZ*10.5)-7.3,bed(p+stepXZ*22.)-18.6));
      float mirror=smoothstep(-1.38,2.52,land+noise.z*2.2);
      // A nearly horizontal ray can leap a kilometre between adjacent
      // pixels. Soften those probes to prevent flicker at the waterline.
      mirror*=smoothstep(.006,.081,slope)*(1.-.61*smoothstep(64.,320.,dist));
      vec2 toTower=vec2(${Laoshan.towerX}.,${Laoshan.islandZ}.)-p;
      float towerY=dot(toTower,dir)*slope;
      float towerX=abs(dot(toTower,vec2(-dir.y,dir.x))+tilt.x*25.);
      float tower=(1.-smoothstep(3.8,6.1,towerX))*smoothstep(99.,105.,towerY)*(1.-smoothstep(144.,150.,towerY));
      vec3 trees=mix(vec3(.041,.146,.143),vec3(.169,.307,.183),clamp(.38+noise.z*.67-tree*.06,0.,1.));
      sky=mix(sky,trees,mirror*.71);
      sky=mix(sky,vec3(.53,.45,.38),tower*.82);
      vec3 base=mix(vec3(.012,.176,.248),vec3(.068,.367,.282),shallows);
      vec3 col=mix(base,sky,.068+.388*fresnel);
      col+=noise.y*.066+chop.y*.053;
      col+=vec3(.23,.159,.062)*gold*fresnel*(.48+noise.y);
      // Wide sky flecks and narrow gold facets ride the same filtered
      // ripple field as the hull reflections. No extra noise or textures.
      float fleck=smoothstep(.312,.528,noise.z+.58*chop.y+.29*noise.y);
      float gleam=.32*fleck*(.38+.62*fresnel)+pow(beam,80.)*.16+pow(beam,740.)*.65+pow(beam,2310.)*1.84;
      col+=mix(vec3(.53,.834,.885),vec3(1.,.791,.435),gold)*gleam*(1.-.89*mirror);
      vec2 dock=p+stepXZ*1.05;
      float d=max(abs(dock.x)-1.5,abs(dock.y+${Laoshan.gap}.-86.5)-7.5);
      d=min(d,max(abs(dock.x+21.5)-19.5,abs(dock.y-27.)-4.5));
      col=mix(col,vec3(.064,.051,.032),.55*(1.-smoothstep(-.12,.24,d)));
      if(moored.w>0.&&abs(p.y-moored.y)<22.){
        vec2 side=abs(p-moored.xy+stepXZ*.82);
        float shade=max(side.x-moored.z,side.y-moored.w);
        col=mix(col,vec3(.039,.081,.076),.76*(1.-smoothstep(-.16,.5,shade+noise.y*.65)));
      }
      // A soft hull reflection and froth along the bow blend into a V wake.
      vec2 rel=p-course.xy;
      if(dot(rel,rel)<mix(4096.,16384.,cruise)){
        vec2 local=vec2(dot(rel,course.zw),dot(rel,vec2(-course.w,course.z)));
        local/=mix(vec2(1.),vec2(2.72,3.91),cruise);
        float x=abs(local.x),z=local.y;
        float hull=max(x-(1.39-1.18*smoothstep(mix(1.5,3.1,cruise),4.3,-z)),abs(z)-4.);
        vec2 drift=vec2(dot(stepXZ,course.zw),dot(stepXZ,vec2(-course.w,course.z)));
        drift/=mix(vec2(1.),vec2(2.72,3.91),cruise);
        vec2 side=abs(local+.53*drift);
        float mirrorHull=max(side.x-1.34+smoothstep(2.5,4.1,side.y),side.y-4.1);
        vec2 shade=abs(local+2.94*drift-vec2(0.,1.8));
        float awning=max(shade.x-1.48,shade.y-1.7);
        col=mix(col,vec3(.039,.113,.113),.69*(1.-smoothstep(-.18,.21,awning)));
        col=mix(col,vec3(.382,.333,.228),.63*(1.-smoothstep(-.09,.14,mirrorHull)));
        col=mix(col,vec3(.015,.069,.064),.89*(1.-smoothstep(.13,.89,hull+noise.z*.46)));
        float m=noise.z+.5;
        float reach=mix(10.,32.-cruise*10.,throttle);
        float wake=abs(x-1.18-max(0.,z+.9)*(.31-.075*throttle)+noise.x*.71);
        float foam=(1.-smoothstep(.025,.32+max(0.,z)*.052,wake))*smoothstep(-2.,.3,z)*(1.-smoothstep(1.,reach,z));
        float propwash=x+noise.x*.84+chop.y*.3;
        foam+=.82*(1.-smoothstep(.49,1.39,propwash))*smoothstep(3.5,4.3,z)*(1.-smoothstep(4.,reach*.65,z));
        foam*=1.+.38*chop.x+.24*noise.y;
        foam+=(1.-smoothstep(.0,.48,abs(hull)))*smoothstep(-4.3,-1.62,z)*(1.-smoothstep(1.35,4.,z));
        // When backing, the stern pushes up a short, broken rim of water.
        float rim=abs(length(vec2(max(0.,x-1.05),z-3.84))-.42+noise.y*.24);
        float reverse=(1.-smoothstep(.02,.43,rim))*smoothstep(3.4,4.,z)*astern;
        col=mix(col,vec3(.74,.835,.78),clamp((foam*throttle+.55*reverse)*(.23+m),0.,.87));
      }
      // Match the adjacent terrain's exponential fog at long distances.
      float haze=dist*.000177;
      col=mix(vec3(.341,.622,.714)+vec3(.112,.071,.023)*gold,col,exp(-haze*haze));
      gl_FragColor=vec4(max(vec3(.001),col),1.);
      #include <colorspace_fragment>
    }`;
  // Reflections of the waterbird posts. Project each flipped piling onto
  // the water plane, then break up its edges using the lake's ripple field.
  function pilings(uniforms){
    const pos=[],coords=[],idx=[];
    for(const point of Laoshan.spots(6)){
      const n=pos.length/3;
      for(let i=0;i<4;i++)pos.push(...point);
      coords.push(-1,0,1,0,-1,1,1,1);
      idx.push(n,n+1,n+2,n+1,n+3,n+2);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));geo.setIndex(idx);
    const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 q,p;
        void main(){
          vec2 v=cameraPosition.xz-position.xz;
          vec2 side=normalize(vec2(-v.y,v.x)+vec2(.00001));
          float h=uv.y*position.y;
          float f=h/(cameraPosition.y+h);
          p=position.xz+f*v+side*uv.x*(1.-f)*.44;
          q=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.007,p.y,1.);
        }`,
      fragmentShader:`
        varying vec2 q,p;
        uniform float time;
        uniform sampler2D lake;
        void main(){
          vec2 a=texture2D(lake,.5*(vec2(.39,.97)*p+vec2(.081,-.31)*time)).rg-.5;
          float x=abs(q.x+a.x*(.32+1.89*q.y));
          float opacity=(1.-smoothstep(.19,.43,x))*(.67+a.y-.54*q.y);
          opacity*=1.-smoothstep(35.,110.,length(cameraPosition.xz-p));
          gl_FragColor=vec4(.055,.068,.054,max(0.,opacity));
          #include <colorspace_fragment>
        }`
    });
    mat.forceSinglePass=true;
    const reflections=new T.Mesh(geo,mat);
    reflections.frustumCulled=false;return reflections;
  }
  // Model -Z points to the bow. The liner lies bow-in beside the long
  // north edge of the pontoon, so the stern is already facing open water.
  function berth(port,fast,islandZ){
    // The new 1:1 shoreline puts the headland where the old berths were.
    // Ease both berths 10-14 m seaward along their old channel lanes.
    // One lane (-5.72) clears the channel stakes for both hulls, so both
    // berths sit 14 m seaward of the old headland position.
    if(port)return {x:-5.72,z:islandZ+14,yaw:PI};
    return fast?{x:-8,z:33.6,yaw:PI/2}:{x:-23,z:18,yaw:-PI/2};
  }
  function create(scene,images,docks){
    const boat=new T.Group(),map=paint(),{vessel,body,captain,hand,fast,cruise,choose}=launch(map),lake=lakeMap();
    let last=null,greeting=0;
    boat.userData.captain=captain;
    boat.name='Chaohu ferry';vessel.name='Wings of the Wild 07';boat.add(vessel);
    const uniforms={time:{value:0},sun:{value:Laoshan.sunDirection()},throttle:{value:0},astern:{value:0},cruise:{value:0},lake:{value:lake},course:{value:new T.Vector4()},moored:{value:new T.Vector4(0,0,0,0)}};
    // At the 14 km far plane an ultrawide landscape view can see 31.6 km
    // diagonally. Keep that footprint, but use short triangles over the
    // harbours. Clipping one lake-sized triangle on mobile GPUs can put
    // the water in front of the quays. One mesh, still a single draw.
    const lakePlane=new T.PlaneGeometry(72000,72000,18,42);
    const vertices=lakePlane.attributes.position;
    for(let i=0;i<vertices.count;i++){
      if(i%19!==0&&i%19!==18)vertices.setX(i,(i%19-9)*150);
      if(i>=19&&i<19*42)vertices.setY(i,(21-Math.floor(i/19))*150);
    }
    const water=new T.Mesh(lakePlane,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}));
    water.name='Chaohu lake';water.rotation.x=-PI/2;water.position.z=-1900;
    water.renderOrder=2;scene.add(water,boat,pilings(uniforms));
    // Spare launches lie stern-to on the south face in two small rafts.
    // All six share the same geometry and material as the working launch.
    const exhibits=[];
    if(docks)for(const x of [-38,-34.5,-31,-25.8,-22.3,-18.8]){
      const m=fast.clone(false);
      m.name='中庙浮码头 · 备用艇';m.position.set(x,0,36.55+.17*cos(x));
      m.rotation.y=PI+.027*sin(x);scene.add(m);exhibits.push(m);
    }
    let idle=null,fastMode=true;
    function select(isFast){
      fastMode=isFast;
      const active=isFast?fast:cruise;
      // The standby hull was in world space. Reset both transforms when
      // returning it to the moving boat, including after an island return.
      active.position.set(0,0,0);active.rotation.set(0,0,0);
      vessel.add(active);
      choose(isFast);
      uniforms.cruise.value=isFast?0:1;
      if(docks){
        idle=isFast?cruise:fast;
        scene.add(idle);
        idle.visible=false;
      }
    }
    function tick(t,camera,reduce,speed=0){
      const clock=reduce?0:t;
      if(idle){
        const z=camera.position.z;
        const range=200*min(4,max(1,camera.zoom||1));
        for(const m of exhibits){
          const dx=camera.position.x-m.position.x,dz=z-m.position.z;
          m.visible=dx*dx+dz*dz<range*range;
          if(m.visible)m.position.y=.018*sin(clock*1.35+m.position.x);
        }
        const port=abs(z-docks[0].z)<abs(z-docks[1].z)?0:1;
        const bank=berth(port,!fastMode,docks[1].z);
        idle.visible=abs(z-bank.z)<470*min(3,max(1,camera.zoom||1));
        idle.position.set(bank.x,.016*cos(clock*1.6),bank.z);
        const w=fastMode?3.77:1.41,l=fastMode?15.96:4.08;
        uniforms.moored.value.set(bank.x,bank.z,port?w:l,idle.visible?(port?l:w):0);
        idle.rotation.set(.004*sin(clock*1.15),-bank.yaw,.009*cos(clock*1.07));
      }
      const aboard=!!boat.userData.aboard;
      const dx=camera.position.x-boat.position.x,dz=camera.position.z-boat.position.z;
      // The jetty is on the other side after turning around on the island.
      const quaySide=boat.position.z< -1600||abs(sin(boat.rotation.y))>.9?-1:1;
      // At the island the fast launch now moors on the west side of the pier,
      // so use the same quay-facing side as the cabin boat (aboard: helm).
      if(fastMode)body.position.x=aboard?-1.01:1.01*quaySide;
      else if(aboard)body.position.set(0,3.98,-10.32);
      else body.position.set(3.21*quaySide,1.36,8.68);
      const turn=boat.rotation.y;
      const {x,z}=body.position;
      const toX=dx-x*cos(turn)-z*sin(turn),toZ=dz+x*sin(turn)-z*cos(turn);
      const nearby=!aboard&&toX*toX+toZ*toZ<256;
      const aim=nearby?Math.atan2(-toX,-toZ):PI*.5;
      const yaw=aboard?0:aim-turn;
      const factor=reduce||last===null||t<last?1:1-Math.exp(-8*(t-last));
      last=t;
      body.rotation.y+=Math.atan2(sin(yaw-body.rotation.y),cos(yaw-body.rotation.y))*factor;
      captain.rotation.x=nearby?.083+.033*sin(3*clock):-.04;
      greeting+=((nearby?1:0)-greeting)*factor;
      hand.rotation.set(greeting*(1.99+.05*sin(5*clock)),0,-greeting*(.37+.21*sin(6*clock)),'ZXY');
      uniforms.time.value=clock;
      uniforms.astern.value+=(min(1,max(0,-speed)/2.7)-uniforms.astern.value)*factor;
      uniforms.throttle.value+=(min(1,max(0,speed)/(fastMode?10.5:13.6))-uniforms.throttle.value)*factor;
      uniforms.course.value.set(boat.position.x,boat.position.z,cos(boat.rotation.y),-sin(boat.rotation.y));
      vessel.position.y=.019*sin(clock*1.72);
      const roll=fastMode?1:.42;
      vessel.rotation.set(roll*(.006*sin(clock*1.52)+.015*uniforms.throttle.value),0,roll*.012*sin(clock*1.17));
    }
    function dispose(){map.dispose();lake.dispose()}
    // Each rigid hull, including its roof and railings, only needs one
    // local-space index. The six spare launches reuse the fast boat's mesh.
    const inverse=new T.Matrix4(),local=new T.Raycaster(),indices=new Map();
    function hitsHull(mesh,probe){
      if(!mesh.visible||!probe.layers.test(mesh.layers))return false;
      const g=mesh.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      mesh.updateWorldMatrix(true,false);
      local.ray.copy(probe.ray).applyMatrix4(inverse.copy(mesh.matrixWorld).invert());
      if(!local.ray.intersectsBox(g.boundingBox)||g.boundingBox.distanceToPoint(local.ray.origin)>probe.far)return false;
      local.near=probe.near;local.far=probe.far;
      let test=indices.get(g);
      if(!test){
        const proxy=new T.Mesh(g,mesh.material);
        test=typeof SightIndex==='undefined'?ray=>ray.intersectObject(proxy,false).length>0:SightIndex.build([proxy]);
        indices.set(g,test);
      }
      return test(local);
    }
    function blocks(probe){
      if(hitsHull(fast,probe)||hitsHull(cruise,probe))return true;
      for(const m of exhibits)if(hitsHull(m,probe))return true;
      return false;
    }
    return {boat,tick,dispose,select,blocks};
  }
  return {create,berth,walkDeck};
})();
