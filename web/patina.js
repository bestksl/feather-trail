// Shared pigments for lime plaster, granite and painted signs. The same small
// tile is used by all LODs. No image downloads or per-frame canvas work.
const Patina=(()=>{
  const N=256;
  let field;
  function generator(seed){
    return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  }
  function pigments(){
    if(field)return field;
    const rand=generator(25491),grain=new Uint8Array(N*N);
    for(let k=0;k<grain.length;k++)grain[k]=rand()*256;
    const fade=t=>t*t*(3-2*t);
    function sample(x,y,step){
      const a=x&-step,b=y&-step,c=(a+step)&255,d=(b+step)&255;
      const u=fade((x-a)/step),v=fade((y-b)/step);
      return (1-v)*((1-u)*grain[b*N+a]+u*grain[b*N+c])+v*((1-u)*grain[d*N+a]+u*grain[d*N+c]);
    }
    // R: clouds of pigment. G: aggregate. B: vertical water marks. A: flecks.
    field=new Uint8Array(4*N*N);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=y*N+x,k=i*4;
      field[k]=.44*sample(x,y,64)+.27*sample(x,y,32)+.17*sample(x,y,16)+.12*sample(x,y,8);
      field[k+1]=.27*sample(x,y,4)+.28*sample(x,y,2)+.45*grain[i];
      field[k+2]=.66*sample(x,y>>3,4)+.34*sample(x,y>>3,2);
      field[k+3]=grain[i];
    }
    return field;
  }
  // Two lengths of limewash in a single atlas. Bake soft blooms in
  // the plaster and vertical wash below the coping, leaving the base damp.
  function limewash(g){
    const w=1024,h=128,img=g.createImageData(w,h);
    if(!img?.data?.length)return;
    const f=pigments(),p=img.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(((y+(x>>8)*37)&255)*N+(x&255)),j=4*((y+114)*N+(x>>2));
      const t=y/(h-1),cloud=(f[j]+f[i]-255)/155,run=f[i+2]/255;
      const fleck=(f[i+1]-127)*.15+(f[i+3]-127)*.072;
      const shade=49*Math.exp(-24*t)+run*42*Math.exp(-5*t);
      const wet=Math.max(0,Math.min(1,(t-.71+.12*cloud+.07*run)*5));
      const v=228+cloud*27+fleck-shade-wet*(22+run*14),k=4*(y*w+x);
      p[k]=v;p[k+1]=v+6*cloud;p[k+2]=v+5*wet;p[k+3]=255;
    }
    g.putImageData(img,0,0);
  }
  function texture(T,owned){
    const t=new T.DataTexture(pigments(),N,N,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
    t.needsUpdate=true;owned.push(t);
    return t;
  }
  // Bake the board grain once. Keep the lettering at the source canvas's
  // full resolution, even on the thin lintel of the intake building.
  const stock=new Map();
  function grainMap(stone){
    if(stock.has(stone))return stock.get(stone);
    const tile=document.createElement('canvas');
    tile.width=512;tile.height=160;
    const g=tile.getContext('2d'),image=g.createImageData(512,160);
    if(!image?.data?.length)return null; // non-rendering scene tests
    const f=pigments(),p=image.data;
    for(let y=0;y<160;y++)for(let x=0;x<512;x++){
      const k=(y*512+x)*4,i=(y*256+(x&255))*4;
      const wave=f[4*((y>>1)*256+(x>>1))]/19;
      const knot=Math.hypot((x-164)*.27,y-97);
      const v=y+wave+Math.sin(x*.032)*1.8+6*Math.exp(-knot*.13);
      const grain=f[4*((x>>2)*256+((v*1.3)&255))+2];
      const ink=stone?.57*f[i+1]+.26*f[i]+.17*f[i+3]:
        .46*grain+.19*f[i+3]+.2*f[i]+19+16*Math.sin(v*2.1)-42*Math.exp(-knot*.21);
      p[k]=p[k+1]=p[k+2]=ink;p[k+3]=255;
    }
    g.putImageData(image,0,0);stock.set(stone,tile);return tile;
  }
  function panel(g,title,kind,style={}){
    const {width:w,height:h}=g.canvas||{};
    if(!(w&&h))return;
    const temple=kind==='temple',stone=kind==='stone',lake=kind==='lake';
    const unit=Math.min(w*.25,h)/180;
    const rand=generator([...title].reduce((v,k)=>Math.imul(v,31)+k.codePointAt(0),67));
    const bg=style.bg||(temple?'#42241e':lake?'#224944':'#2f4939');
    g.save();g.fillStyle=bg;g.fillRect(0,0,w,h);
    const tile=grainMap(stone||!!style.enamel);
    if(tile){
      g.save();g.globalCompositeOperation='overlay';g.globalAlpha=temple?.76:.61;
      if(rand()<.5){g.translate(w,0);g.scale(-1,1)}
      g.drawImage(tile,0,0,w,h);g.restore();
    }
    const wash=g.createLinearGradient(0,0,0,h);
    wash.addColorStop(0,'#140e0bb0');wash.addColorStop(.12,'#3b2c1828');
    wash.addColorStop(.4,'#ffefa510');wash.addColorStop(.86,'#1d110c20');wash.addColorStop(1,'#140e0c8c');
    g.fillStyle=wash;g.fillRect(0,0,w,h);
    function rim(inset,width,color){
      g.strokeStyle=color;g.lineWidth=width*unit;
      const p=inset*unit;
      g.strokeRect(p,p,w-2*p,h-2*p);
    }
    rim(2.2,4.4,stone?'#635b4d':'#21160e');
    rim(5.3,1.8,stone?'#f5e9cc':'#bb8b51');
    rim(10.5,3.5,'#25180799');
    rim(9.7,1.8,style.bd||(temple?'#edbd69':'#bda36a'));
    if(temple)rim(14,1.1,'#ca9147');
    if(!stone){
      // The steel is exposed at the fixing holes and along the rolled
      // lower lip. Reserve the middle for the original high-contrast type.
      if(style.enamel){
        for(const x of [22*unit,w-22*unit])for(const y of [22*unit,h-22*unit]){
          for(let i=0;i<22;i++){
            g.fillStyle=i%4?'#a55e313c':'#d6986233';
            g.fillRect(x+(rand()-.5)*13*unit,y-unit*3,unit*(.2+rand()*1.7),unit*(2+rand()**3*18));
          }
        }
        for(let i=0;i<42;i++){
          g.fillStyle=i%3?'#803d25bc':'#ddd3b592';
          g.fillRect(rand()*w,h-unit*(6+rand()*5),unit*(.5+rand()**3*18),unit*(1+rand()*2));
        }
      }
      // Nicks follow the exposed rails, away from the letters.
      for(let i=0;i<105;i++){
        const x=rand()*w,y=(1+rand()**2*16)*unit;
        g.fillStyle=i%3?'#d8b88160':'#190f0e88';
        g.fillRect(x,i%2?y:h-y,(1+rand()*8)*unit,.8*unit);
      }
      for(const x of [22*unit,w-22*unit])for(const y of [22*unit,h-22*unit]){
        for(const [r,dy,c] of [[5.4,1,'#1a120dbc'],[4.1,0,'#ad864b'],[2.5,-1,'#dac583']]){
          g.fillStyle=c;g.beginPath();g.arc(x,y+dy*unit,r*unit,0,2*Math.PI);g.fill();
        }
      }
    }
    g.restore();
  }
  function sign(g,title,kind,sub='',size=0,style={}){
    const {width:w,height:h}=g.canvas||{};
    if(!(w&&h))return;
    panel(g,title,kind,style);
    const temple=kind==='temple',stone=kind==='stone',lake=kind==='lake';
    const wood=temple||lake,unit=Math.min(w*.25,h)/180;
    const ink=style.fg||(temple?'#ffce6a':lake?'#ffe9b7':'#f5e9c6');
    g.save();g.textAlign='center';g.textBaseline='middle';
    const height=size||h*(sub?.38:temple?.68:.6),cy=h*(sub?.39:.516),width=w-58*unit;
    g.font='bold '+height+'px '+(wood||stone?'"Kaiti SC","STKaiti","Songti SC","Noto Serif CJK SC",serif':'"PingFang SC","Microsoft YaHei",sans-serif');
    g.fillStyle=stone?'#fff9db':'#170d09';
    g.fillText(title,w*.5+unit,cy+2.8*unit,width);
    const pigment=g.createLinearGradient(0,cy-height*.5,0,cy+height*.5);
    pigment.addColorStop(0,stone?'#25221e':'#fff3c6');
    pigment.addColorStop(.56,ink);pigment.addColorStop(1,stone?ink:temple?'#c48334':'#d5b783');
    g.fillStyle=pigment;g.fillText(title,w*.5,cy,width);
    if(sub){
      g.font='600 '+h*(lake?.147:.176)+'px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillStyle=lake?'#eac992':'#d4d9bd';g.fillText(sub,w*.5,h*.749,width);
    }
    g.restore();
  }
  // One solid board replaces two thin faces. On the four narrow sides
  // remap the UVs into the wood rim so that no letters wrap around the edge.
  function board(T,w,h,d){
    const geo=new T.BoxGeometry(w,h,d),uv=geo.attributes.uv,n=geo.attributes.normal;
    for(let i=0;i<uv.count;i++)if(Math.abs(n.getZ(i))<.5)uv.setY(i,.018+.017*uv.getY(i));
    return geo;
  }
  // The sky is behind the depth-tested landscape. Project the cloud deck in
  // world space so the horizon wraps continuously, even at telephoto fields.
  function daylight(season){
    const high=['.069,.43,.735','.048,.375,.736','.09,.354,.595','.155,.414,.714'][season];
    const low=['.8,.935,.896','.701,.908,.92','.998,.739,.427','.856,.927,.992'][season];
    return `
      uniform sampler2D cloudField;
      vec3 daylight(vec3 source,vec3 ray,vec3 solar,float seconds){
        float h=max(0.,ray.y);
        float facing=max(0.,dot(ray,solar));
        float glow=facing*facing;glow*=glow;
        vec2 p=ray.xz*(.222/(.146+h))+vec2(-.0018,.00055)*seconds;
        float bank=texture2D(cloudField,p).r;
        // Rotate the smaller puffs so the outlines of both scales never align.
        float puff=texture2D(cloudField,mat2(3.82,-2.91,2.91,3.82)*p+vec2(.84,.56)).r;
        // Spend the third tap on depth instead of fine noise. Compare the
        // cloud to its sunward neighbour to shade the sheltered folds.
        float lee=texture2D(cloudField,p+solar.xz*.039).r;
        float cloud=.713*bank+.287*puff-.12*h;
        float body=smoothstep(.528,.554,cloud);
        float rim=smoothstep(.492,.547,cloud)-smoothstep(.547,.596,cloud);
        float light=smoothstep(-.096,.157,bank-lee+.304*(puff-.51)+.04*h);
        vec3 vapor=mix(vec3(.343,.539,.765),vec3(1.,.981,.881),light);
        vapor+=vec3(.35,.273,.125)*rim*(.22+glow+.55*light);
        vec3 blue=mix(vec3(${low}),vec3(${high}),smoothstep(-.055,.575,h));
        blue=mix(blue,vec3(.034,.178,.436),.69*smoothstep(.48,1.,h));
        vec3 day=mix(blue,vapor,(.93*body+.07*rim)*smoothstep(.057,.259,h));
        day=mix(day,vec3(1.,.903,.688),glow*(.16+.4*glow));
        vec3 edge=mix(vec3(.592,.812,.866),vec3(.997,.829,.58),glow);
        day=mix(edge,day,smoothstep(-.026,.135,h));
        return mix(source,day,.963*smoothstep(-.035,.097,ray.y));
      }`;
  }
  // Stereographic coordinates keep stars stationary across the panorama
  // seam and at the zenith. Only the low cloud bank travels with the wind.
  const moonSky=`
    uniform sampler2D cloudField;
    vec3 moonSky(vec3 source,vec3 ray,float seconds){
      vec3 moon=normalize(vec3(.44,.31,-1.));
      float h=max(0.,ray.y),m=distance(ray,moon);
      float facing=max(0.,dot(ray,moon));
      float east=facing*facing;east*=east;
      vec3 sky=mix(vec3(.018,.083,.141),vec3(.004,.016,.063),smoothstep(.02,.56,h));
      sky=mix(sky,vec3(.003,.005,.027),smoothstep(.45,1.,h));
      vec2 dome=ray.xz/(1.+h);
      float dust=texture2D(cloudField,dome*2.74).r;
      float band=dot(ray,vec3(-.52,.48,.71))+.32*(dust-.5);
      float milky=1.-smoothstep(.025,.34,abs(band));
      sky+=vec3(.027,.036,.081)*milky*(.14+.86*dust)*smoothstep(.09,.52,h);
      // One jittered candidate per cell. Feather the smaller ones at
      // walking FOV, while retaining a round core in the long lens.
      vec2 grid=dome*155.;
      vec3 hash=fract(floor(grid).xyx*vec3(.1031,.103,.0973));
      hash+=dot(hash,hash.yzx+33.33);
      hash=fract((hash.xxy+hash.yzz)*hash.zyx);
      vec2 delta=fract(grid)-.5-.68*(hash.xy-.5);
      float r2=dot(delta,delta);
      float star=smoothstep(.958-.046*milky,1.,hash.z);
      float glint=star*(1.-smoothstep(0.,.013+.018*star,r2));
      sky+=vec3(.78,.9,1.)*glint*smoothstep(.075,.285,h)*(.51+.57*star);
      sky+=vec3(.057,.165,.205)*east*(1.-smoothstep(.07,.48,h));
      vec2 p=ray.xz*(.173/(.091+h))+vec2(-.0014,.00047)*seconds;
      float bank=texture2D(cloudField,p).r;
      float curl=texture2D(cloudField,mat2(3.73,-2.03,2.03,3.73)*p+.33).r;
      float wisp=texture2D(cloudField,10.4*p+.002*seconds).r;
      float density=.64*bank+.27*curl+.09*wisp-.095*h;
      float cloud=smoothstep(.491,.592,density);
      float silver=smoothstep(.47,.536,density)*(1.-smoothstep(.54,.622,density));
      vec3 vapor=mix(vec3(.014,.027,.071),vec3(.03,.095,.17),curl+east*.42);
      sky=mix(sky,vapor,.85*cloud);
      sky+=vec3(.025,.065,.091)*silver*(.21+1.28*east)*(.56+.9*wisp);
      // Extinction protects the horizon while keeping the moon readable
      // through thin cloud. Evaluate lunar detail only inside the disc.
      float veil=1.-.59*cloud;
      sky+=veil*(vec3(.045,.175,.28)*exp(-6.8*m)+vec3(.29,.55,.66)*exp(-29.*m));
      if(m<.044){
        vec2 uv=vec2(dot(ray,vec3(.915,0.,.403)),ray.y-moon.y)*10.;
        float mare=texture2D(cloudField,uv+vec2(.11,.54)).r;
        float albedo=.73+.32*smoothstep(.35,.66,mare)-.13*smoothstep(.031,.042,m);
        sky=mix(sky,veil*albedo*vec3(.99,1.08,1.1),1.-smoothstep(.039,.041,m));
      }
      vec3 hills=vec3(.053,.174,.25)*(.26+.93*dot(source,vec3(.24,.6,.16)));
      return mix(hills,sky,smoothstep(-.045,.092,ray.y));
    }`;
  return {texture,sign,panel,board,limewash,grainMap,daylight,moonSky};
})();
