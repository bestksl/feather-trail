// Chaohu launch. Origin at the waterline, bow along local -Z.
// The visitor stands just ahead of the covered rear benches.
const ChaohuBoat=(()=>{
  const T=THREE,{PI,sin,cos,abs,min,max}=Math;
  const V=(...xyz)=>new T.Vector3(...xyz);
  const ivory=0xfff6db,hull=0x136964,deep=0x10484c,white=0xfffdfa,
    orange=0xf45221,rust=0xb32c14,gold=0xffb845,teak=0xad5728,timber=0x693922,
    steel=0x71878c,navy=0x182d36,rope=0xe3bc80;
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
    function ring(x,y,z,r,thick,tilt,life){
      // In-plane basis at tilt=0 is the local (Z,Y) plane.
      const edge=a=>Array.from({length:life?9:5},(_,i)=>{
        const b=i*2*PI/(life?9:5),rho=r+thick*sin(b),u=thick*cos(b),v=rho*sin(a);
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
    strip(hull,green,loop(.415,.955,.978,.68));
    strip(ivory,loop(.415,.955,.978,.68),loop(.77));
    strip(gold,loop(.77),loop(.814));strip(deep,loop(.814),loop(.88));
    strip(timber,loop(.88),loop(.88,.93,.975));strip(white,loop(.88,.93,.975),loop(.77,.93,.975,.018));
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
      rod(rope,[s*1.4,1.86,2.17],[s*1.25,2.34,2.17],.019);
      // Raised bench planks and staggered brackets under the awning.
      for(const z of [.51,1.60,2.70]){
        box(hull,.93*s,1,z,.42,.42,.085);
        rod(teak,[s*1.15,1.05,z],[s*1.24,1.98,z],.042);
        rod(ivory,[s*1.25,.85,z],[s*1.25,2.96,z],.046);
        rod(hull,[s*1.25,1.42,z],[s*1.25,1.58,z],.058);
        for(const h of [2.25,2.76])rod(gold,[s*1.25,h,z],[s*1.25,h+.055,z],.051);
        rod(hull,[s*1.25,2.51,z],[s*.79,2.97,z],.043);
      }
      for(let j=0;j<4;j++){
        box(0xb77542,s*(.756+.123*j),1.238,1.62,.113,.061,2.48);
        box(teak,1.196*s,1.48+.111*j,1.62,.07,.096,2.46);
      }
      // Two navigation lamps and a jacket of brass around the bow posts.
      const lamp=1.15*s;
      rod(steel,[lamp,1.445,-2.65],[lamp,1.5,-2.65],.082);
      rod(s<0?0xf5321d:0x54de98,[lamp,1.5,-2.65],[lamp,1.58,-2.65],.067,8,.052);
      rod(gold,[lamp,1.58,-2.65],[lamp,1.606,-2.65],.067);
    }
    for(let i=0;i<4;i++)ring(-.54,.823,-2.62,.124+i*.046,.022,PI*.5,false);
    box(steel,0,.81,-3.34,.41,.064,.23);
    for(const s of [-1,1])rod(navy,[s*.11,.824,-3.34],[s*.11,1,-3.34],.05);
    rod(steel,[-.28,1,-3.34],[.28,1,-3.34],.044);
    box(teak,0,1.434,4.03,1.92,.075,.076);box(white,0,1.184,4.03,1.91,.034,.042);
    // Arched, striped awning with a burnished edge and boarding signs.
    for(const s of [-1,1]){
      const point=(x,z,h)=>V(s*x,h+.22*(1-(x/1.47)**2),z);
      for(let j=0;j<9;j++){
        const x=j*1.47/9,r=(j+1)*1.47/9;
        const roof=(z,h)=>[point(x,z,h),point(r,z,h)];
        panel(j%2?0x297870:0x19635f,[...roof(.08,2.952),...roof(3.52,2.952).reverse()]);
        for(const z of [.08,3.52])panel(teak,[...roof(z,2.952),...roof(z,2.879).reverse()]);
        if(j%2===0)rod(hull,point(r,.08,2.956).toArray(),point(r,3.52,2.956).toArray(),.018);
      }
      const x=1.47*s;
      box(hull,x,2.828,1.8,.083,.243,3.46);
      for(const h of [2.699,2.947])box(gold,x,h,1.8,.093,.032,3.46);
      panel(white,[V(1.519*s,2.942,1.8+s*.55),V(1.519*s,2.942,1.8-s*.55),
        V(1.519*s,2.706,1.8-s*.55),V(1.519*s,2.706,1.8+s*.55)],[0,0,512,110]);
      const z=s<0?.102:3.498;
      box(hull,0,2.838,z,2.95,.316,.062);
      const f=z+s*.034;
      panel(white,[V(-s*.66,2.979,f),V(s*.66,2.979,f),V(s*.66,2.697,f),V(-s*.66,2.697,f)],[0,0,512,110]);
      // Signal pennants above the aft edge.
      rod(steel,[s*1.19,2.99,3.2],[s*1.19,3.58,3.2],.019);
      panel(orange,[V(s*1.19,3.58,3.2),V(s*1.19,3.33,3.2),V(s*1.28,3.39,3.7)]);
    }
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
    const frames=[[-6.55,.12],[-6,1.06],[-4.45,1.62],[-2,1.78],[4.8,1.78],[6.3,1.54]];
    const outline=(y,k)=>[...frames.map(([z,w])=>V(-w*k,y,z)),...frames.slice().reverse().map(([z,w])=>V(w*k,y,z))];
    for(const [a,b,k,l,c] of [[-.74,.29,.72,.97,deep],[.29,.48,.97,1,orange],[.48,1.1,1,1,ivory],[1.1,1.18,1,1,navy]])
      strip(c,outline(a,k),outline(b,l));
    panel(teak,outline(1.18,1));
    box(white,0,1.57,2.7,3.24,.8,6.74);
    box(steel,0,2.5,2.7,3.13,1.18,6.56);
    box(white,0,3.21,2.7,3.48,.24,6.97);
    box(deep,0,3.36,2.7,3.55,.13,7.05);
    for(const side of [-1,1]){
      for(let j=0;j<7;j++)box(ivory,1.59*side,2.54,-.52+j*1.09,.1,1.27,.092);
      for(let j=0;j<frames.length;j++){
        const [z,w]=frames[j];
        rod(white,[w*side,1.18,z],[w*side,2.12,z],.031);
        if(j){
          const [u,r]=frames[j-1];
          for(const h of [1.64,2.11])rod(h>2?teak:white,[r*side,h,u],[w*side,h,z],.044);
        }
      }
      for(let j=0;j<6;j++)box(white,side*1.4,3.89,j+.24,.069,1.05,.069);
      box(orange,side*.87,3.74,3.1,.69,.51,4.7);
    }
    box(ivory,0,4.46,2.72,3.34,.15,6.07);
    box(hull,0,4.58,2.72,3.39,.11,6.14);
    rod(white,[0,4.6,2],[0,5.75,2],.054);
    box(white,0,5.68,2,1.22,.21,.23);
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
    return {vessel,body,captain,hand,select(fastMode){
      fast.visible=fastMode;cruise.visible=!fastMode;
      body.position.set(fastMode?px:0,fastMode?.78:1.18,fastMode?pz:-1.13);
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
      pix[p+2]=max(0,min(255,Math.round((Laoshan.bed(x,Laoshan.worldZ(z))+4)*255/chart.depth)));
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
    uniform float throttle;
    uniform vec4 course;
    uniform sampler2D lake;
    varying vec3 world;
    float bed(vec2 p){
      if(p.y<144.-${Laoshan.gap}.)p.y+=${Laoshan.gap}.;
      else if(p.y<144.)return -4.;
      vec2 uv=(p-vec2(${chart.xmin}.,${chart.zmin}.))/vec2(${chart.width}.,${chart.length}.);
      vec2 edge=min(uv,1.-uv);
      // Only periodic wave samples may wrap. Fade terrain back to deep lake
      // at the chart margins, even at telephoto focal lengths.
      float h=texture2D(lake,clamp(uv,.006,.994),-2.).b*${chart.depth}.;
      return h*smoothstep(.003,.041,min(edge.x,edge.y))-4.;
    }
    void main(){
      vec2 p=world.xz;
      vec3 ray=world-cameraPosition;
      float dist=length(ray);
      vec3 view=-ray/dist;
      vec3 sun=normalize(vec3(.47,.25,-.85));
      // Long wavelets crossed by two fields of shorter wind wrinkles.
      // Break the regular sampling grid in distant oblique views.
      vec2 swell=texture2D(lake,mat2(.0013,-.0021,.0017,.0023)*p+time*.002).rg-.5;
      vec2 wind=p+swell*19.;
      vec2 q=mat2(.078,-.034,.056,.212)*p+swell*2.3;
      // Retain some anisotropic chop beyond the near normal map.
      // Reuse both channels to break up long streaks at glancing angles.
      vec3 a=texture2D(lake,.5*(q+vec2(.021,-.097)*time),-.78).rga;
      vec3 b=texture2D(lake,.5*(mat2(2.28,.53,-.53,2.28)*q+vec2(-.057,.139)*time)).rga;
      vec3 c=texture2D(lake,.5*(mat2(6.7,-1.08,1.08,6.7)*q-vec2(.083,.262)*time)).rga;
      vec3 noise=a+.69*b+.38*c-1.035+vec3(swell*.43,0.);
      vec2 chop=texture2D(lake,mat2(.0042,.013,-.0063,.019)*wind+time*vec2(.008,-.013),-.45).rg-.5;
      chop*=1.-.83*smoothstep(95.,460.,cameraPosition.y);
      noise.xy+=chop*mix(.19,.64,smoothstep(20.,220.,dist));
      float shore=bed(p);
      float shallows=smoothstep(-3.65,.95,shore);
      vec2 tilt=noise.xy*vec2(.183,.316);
      vec3 normal=normalize(vec3(tilt.x,1.,tilt.y));
      vec3 reflected=reflect(-view,normal);
      vec2 dir=normalize(ray.xz+vec2(.00001));
      float slope=max(.011,view.y/max(.001,length(view.xz))+tilt.y*1.19+tilt.x*.51);
      float fresnel=pow(1.-clamp(dot(normal,view),.0,1.),3.);
      vec3 sky=mix(vec3(.322,.465,.52),vec3(.126,.294,.451),smoothstep(.01,.36,reflected.y));
      float beam=max(0.,dot(reflected,sun));
      sky+=vec3(.30,.15,.045)*pow(beam,12.);
      // March only three fixed heights against a low-res island silhouette.
      // Sampling reciprocal elevation also works from high up on the island.
      vec2 stepXZ=(dir+tilt*.72)/slope;
      float tree=bed(p+stepXZ*2.1);
      float land=max(tree+.51,max(bed(p+stepXZ*10.5)-7.3,bed(p+stepXZ*22.)-18.6));
      float mirror=smoothstep(-1.28,1.8,land+noise.z*2.2);
      vec2 toTower=vec2(${Laoshan.towerX}.,${Laoshan.islandZ}.)-p;
      float towerY=dot(toTower,dir)*slope;
      float towerX=abs(dot(toTower,vec2(-dir.y,dir.x))+tilt.x*25.);
      float tower=(1.-smoothstep(3.8,6.1,towerX))*smoothstep(99.,105.,towerY)*(1.-smoothstep(144.,150.,towerY));
      vec3 trees=mix(vec3(.084,.139,.116),vec3(.235,.277,.188),clamp(.38+noise.z*.67-tree*.06,0.,1.));
      sky=mix(sky,trees,mirror*.85);
      sky=mix(sky,vec3(.53,.45,.38),tower*.82);
      vec3 base=mix(vec3(.014,.084,.103),vec3(.086,.229,.163),shallows);
      vec3 col=mix(base,sky,.085+.35*fresnel);
      col+=noise.y*.095+chop.y*.05;
      col+=vec3(.24,.167,.063)*pow(beam,12.)*fresnel*(.48+noise.y);
      col*=1.-.21*mirror;
      // Warm, broken sun path, visible at glancing angles.
      col+=vec3(1.,.655,.276)*(pow(beam,80.)*.18+pow(beam,790.)*.70+pow(beam,2600.)*3.0)*(1.-.88*mirror);
      vec2 dock=p+stepXZ*1.05;
      float d=max(abs(dock.x)-1.5,min(abs(dock.y+${Laoshan.gap}.-86.5)-7.5,abs(dock.y-199.5)-6.5));
      col=mix(col,vec3(.064,.051,.032),.55*(1.-smoothstep(-.12,.24,d)));
      // A soft hull reflection and froth along the bow blend into a V wake.
      vec2 rel=p-course.xy;
      if(dot(rel,rel)<4096.){
        vec2 local=vec2(dot(rel,course.zw),dot(rel,vec2(-course.w,course.z)));
        float x=abs(local.x),z=local.y;
        float hull=max(x-(1.39-1.18*smoothstep(1.5,4.3,-z)),abs(z)-4.);
        vec2 drift=vec2(dot(stepXZ,course.zw),dot(stepXZ,vec2(-course.w,course.z)));
        vec2 side=abs(local+.53*drift);
        float mirrorHull=max(side.x-1.34+smoothstep(2.5,4.1,side.y),side.y-4.1);
        vec2 shade=abs(local+2.94*drift-vec2(0.,1.8));
        float awning=max(shade.x-1.48,shade.y-1.7);
        col=mix(col,vec3(.039,.113,.113),.69*(1.-smoothstep(-.18,.21,awning)));
        col=mix(col,vec3(.382,.333,.228),.63*(1.-smoothstep(-.09,.14,mirrorHull)));
        col=mix(col,vec3(.015,.069,.064),.89*(1.-smoothstep(.13,.89,hull+noise.z*.46)));
        float m=noise.z+.5;
        float reach=mix(10.,32.,throttle);
        float wake=abs(x-1.18-max(0.,z+.9)*(.31-.075*throttle)+noise.x*.71);
        float foam=(1.-smoothstep(.025,.32+max(0.,z)*.052,wake))*smoothstep(-2.,.3,z)*(1.-smoothstep(1.,reach,z));
        foam+=.81*(1.-smoothstep(.68,1.5,x))*smoothstep(3.5,4.3,z)*(1.-smoothstep(4.,reach*.65,z));
        foam+=(1.-smoothstep(.0,.48,abs(hull)))*smoothstep(-4.3,-1.62,z)*(1.-smoothstep(1.35,4.,z));
        col=mix(col,vec3(.74,.835,.78),clamp(foam*throttle*(.23+m),0.,.87));
      }
      // Match the adjacent terrain's exponential fog at long distances.
      float haze=dist*.000143;
      col=mix(vec3(.32,.454,.52),col,exp(-haze*haze));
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
  function create(scene,images){
    const boat=new T.Group(),map=paint(),{vessel,body,captain,hand,select}=launch(map),lake=lakeMap();
    let last=null,greeting=0;
    boat.userData.captain=captain;
    boat.name='Chaohu ferry';vessel.name='Wings of the Wild 07';boat.add(vessel);
    const uniforms={time:{value:0},throttle:{value:0},lake:{value:lake},course:{value:new T.Vector4()}};
    // At the 14 km far plane an ultrawide landscape view can see 31.6 km
    // diagonally. Keep all four corners over the same two water triangles.
    const water=new T.Mesh(new T.PlaneGeometry(72000,72000),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}));
    water.name='Chaohu lake';water.rotation.x=-PI/2;water.position.z=-1900;
    water.renderOrder=2;scene.add(water,boat,pilings(uniforms));
    function tick(t,camera,reduce,speed=0){
      const clock=reduce?0:t;
      const aboard=!!boat.userData.aboard;
      const dx=camera.position.x-boat.position.x,dz=camera.position.z-boat.position.z;
      const nearby=!aboard&&dx<-.9&&dx*dx+dz*dz<80;
      const turn=boat.rotation.y;
      const aim=nearby?Math.atan2(-dx-1.01*cos(turn)-.4*sin(turn),-dz+1.01*sin(turn)-.4*cos(turn)):PI*.5;
      const yaw=aboard?0:aim-turn;
      const factor=reduce||last===null||t<last?1:1-Math.exp(-8*(t-last));
      last=t;
      body.rotation.y+=Math.atan2(sin(yaw-body.rotation.y),cos(yaw-body.rotation.y))*factor;
      captain.rotation.x=nearby?.083+.033*sin(3*clock):-.04;
      greeting+=((nearby?1:0)-greeting)*factor;
      hand.rotation.set(greeting*(1.99+.05*sin(5*clock)),0,-greeting*(.37+.21*sin(6*clock)),'ZXY');
      uniforms.time.value=clock;
      uniforms.throttle.value+=(min(1,abs(speed)/10.5)-uniforms.throttle.value)*factor;
      uniforms.course.value.set(boat.position.x,boat.position.z,cos(boat.rotation.y),-sin(boat.rotation.y));
      vessel.position.y=.019*sin(clock*1.72);
      vessel.rotation.set(.006*sin(clock*1.52)+.015*uniforms.throttle.value,0,.012*sin(clock*1.17));
    }
    function dispose(){map.dispose();lake.dispose()}
    return {boat,tick,dispose,select};
  }
  return {create};
})();
