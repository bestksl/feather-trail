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
  // A circular height profile for the foothills beyond the playable park.
  // Three frequencies of folded slopes, one 8 KiB lookup and no extra pass.
  function skyline(T,owned){
    const n=2048,pixels=new Uint8Array(n*4),random=generator(46581);
    for(let band=0;band<3;band++){
      const profile=new Float32Array(n);
      for(let cells=8;cells<=1024;cells*=2){
        const weight=.452*(8/cells)**.662;
        const knots=Float32Array.from({length:cells},random);
        for(let i=0;i<n;i++){
          const x=i*cells/n,a=Math.floor(x),u=x-a;
          const t=u*(.72+.28*u*(3-2*u));
          profile[i]+=weight*(knots[a]*(1-t)+knots[(a+1)%cells]*t);
        }
      }
      for(let i=0;i<n;i++)pixels[i*4+band]=Math.min(255,Math.max(0,Math.round(380*profile[i]-75)));
    }
    const map=new T.DataTexture(pixels,n,1,T.RGBAFormat);
    map.wrapS=T.RepeatWrapping;
    map.magFilter=map.minFilter=T.LinearFilter;
    map.needsUpdate=true;owned.push(map);
    return map;
  }
  const distantHills=`
    uniform sampler2D ridgeMap;
    uniform vec3 valleyAir;
    vec3 ridgeline(vec3 skyColor,vec3 d,bool nocturnal){
      if(d.y<-.175||d.y>.217)return skyColor;
      float u=.5+atan(d.x,-d.z)*.15915494;
      vec3 samples=texture2D(ridgeMap,vec2(u,.5)).rgb;
      // The skyline opens into a saddle above the lake, with a longer
      // shoulder beyond each side. Use directions so the panorama wraps.
      float flank=abs(dot(d.xz,vec2(.915,.404)));
      float saddle=smoothstep(.045,.61,flank);
      vec3 heights=samples*vec3(.174,.128,.096)+vec3(.011,-.015,-.041);
      heights+=vec3(.043,.018,.028)*(saddle-.61);
      heights-=clamp(cameraPosition.y,0.,510.)*vec3(.000081,.000127,.000207);
      vec3 edge=smoothstep(vec3(-.0014),vec3(.0014),heights-d.y);
      float facing=max(0.,.404*d.x-.915*d.z);
      float wash=facing*facing;
      vec3 light=nocturnal?mix(vec3(.037,.067,.093),vec3(.078,.14,.159),wash):
        mix(vec3(.362,.554,.628),vec3(.797,.63,.46),wash);
      vec3 shade=nocturnal?vec3(.007,.014,.024):vec3(.058,.184,.255);
      // Pools of light collect between the crests and the next ridge.
      vec3 edgeLight=1.-smoothstep(vec3(0.),vec3(.062,.047,.033),heights-d.y);
      vec3 side=texture2D(ridgeMap,vec2(u+.005,.5)).rgb;
      vec3 fold=clamp((samples-side)*.77,-.085,.085)*edgeLight;
      if(nocturnal){
        // The side of a fold facing the moon catches a thin rim. The
        // inner valley picks up the warmer light below the cloud bank.
        fold*=1.9;
        light+=vec3(.021,.008,.002)*(1.-smoothstep(.01,.11,d.y));
      }
      vec3 c=mix(skyColor,mix(light,shade,.21+.19*edgeLight.r+fold.r),edge.r);
      c=mix(c,mix(light,shade,.52+.18*edgeLight.g+fold.g),edge.g);
      c=mix(c,mix(light,shade,.79+.14*edgeLight.b+fold.b),edge.b);
      // The city and the ridges share a haze at their distant feet.
      float base=d.y+cameraPosition.y*.00031;
      c=mix(valleyAir,c,smoothstep(.023,.073,base));
      return mix(skyColor,c,smoothstep(-.164,-.108,d.y));
    }`;
  function daylight(season){
    const high=['.038,.391,.713','.025,.324,.596','.062,.316,.583','.155,.414,.714'][season];
    const low=['.81,.934,.83','.55,.839,.878','.998,.739,.427','.856,.927,.992'][season];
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
        float cloud=.66*bank+.34*puff-.126*h;
        float body=smoothstep(.496,.568,cloud);
        float rim=smoothstep(.487,.533,cloud)-smoothstep(.533,.599,cloud);
        float light=smoothstep(-.096,.157,bank-lee+.304*(puff-.51)+.04*h);
        vec3 vapor=mix(vec3(.288,.449,.643),vec3(1.09,1.01,.837),light);
        vapor+=vec3(.278,.222,.13)*rim*(.19+.66*glow+.73*light);
        vec3 blue=mix(vec3(${low}),vec3(${high}),smoothstep(-.035,.452,h));
        blue=mix(blue,vec3(.034,.178,.436),.69*smoothstep(.48,1.,h));
        vec3 day=mix(blue,vapor,(.93*body+.07*rim)*smoothstep(.057,.259,h));
        day=mix(day,vec3(1.,.791,.406),glow*(.045+.18*glow));
        vec3 edge=mix(vec3(.62,.853,.884),vec3(1.,.777,.445),glow);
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
      vec3 sky=mix(vec3(.029,.083,.116),vec3(.004,.01,.028),smoothstep(.038,.463,h));
      sky=mix(sky,vec3(.0013,.0017,.0052),smoothstep(.41,.84,h));
      vec2 dome=ray.xz/(1.+h);
      float dust=texture2D(cloudField,dome*2.74).r;
      float band=dot(ray,vec3(.57,.775,.275))+.213*(dust-.5);
      float milky=1.-smoothstep(.025,.34,abs(band));

      float filament=texture2D(cloudField,dome*9.1+vec2(.21,.6)).r;
      float nebula=milky*smoothstep(.15,.38,h)*smoothstep(.26,.75,dust*.73+filament*.27);
      sky+=mix(vec3(.036,.017,.051),vec3(.008,.044,.06),smoothstep(-.16,.11,band))*nebula;
      sky+=vec3(.038,.034,.032)*nebula*nebula*(1.-smoothstep(.01,.11,abs(band+.052*filament)));
      // One jittered candidate per cell. Feather the smaller ones at
      // walking FOV, while retaining a round core in the long lens.
      vec2 grid=dome*155.;
      vec3 hash=fract(floor(grid).xyx*vec3(.1031,.103,.0973));
      hash+=dot(hash,hash.yzx+33.33);
      hash=fract((hash.xxy+hash.yzz)*hash.zyx);
      vec2 delta=fract(grid)-.5-.68*(hash.xy-.5);
      float r2=dot(delta,delta);
      float star=smoothstep(.959-.073*milky,1.,hash.z);
      float glint=star*(1.-smoothstep(.0,.013+.019*star,r2));
      // Only the brightest few stars pick up a soft halo.
      glint+=.14*smoothstep(.989,1.,hash.z)*(1.-smoothstep(.0,.22,r2));
      sky+=mix(vec3(.63,.762,1.),vec3(1.,.877,.658),hash.x)*glint*smoothstep(.074,.257,h)*(.22+.47*star)*(1.-.81*east);
      // Very low, warm light from the city. Keep the upper sky dark.
      sky+=vec3(.089,.038,.012)*(1.-smoothstep(.008,.187,h))*(.35+.65*ray.x*ray.x);
      sky+=vec3(.045,.091,.072)*east*(1.-smoothstep(.075,.35,h));
      // A brief, gently fading trail behind the clouds. With motion
      // reduction the clock is zero and the sky stays still.
      float beat=mod(seconds+15.,29.);
      if(beat<1.35 && h>.12){
        float arc=mod(floor((seconds+15.)/29.),4.);
        vec2 plane=arc<.5?ray.xz:arc<1.5?vec2(-ray.z,ray.x):arc<2.5?-ray.xz:vec2(ray.z,-ray.x);
        if(plane.y<-.35){
          vec2 v=vec2(plane.x,ray.y)/(-plane.y);
          float head=.55-beat*.65;
          float streak=v.x-head;
          float gap=abs(v.y-.375-.32*v.x);
          float tail=smoothstep(-.004,.004,streak)*(1.-smoothstep(.0,.154,streak));
          float flare=smoothstep(0.,.13,beat)*(1.-smoothstep(.61,1.22,beat));
          sky+=flare*vec3(.273,.269,.247)*(tail*(1.-smoothstep(.0,.0036,gap))
            +1.9*(1.-smoothstep(.0,.008,length(vec2(streak,gap)))));
        }
      }
      vec2 p=ray.xz*(.173/(.091+h))+vec2(-.0014,.00047)*seconds;
      float bank=texture2D(cloudField,p).r;
      float curl=texture2D(cloudField,mat2(3.73,-2.03,2.03,3.73)*p+.33).r;
      float wisp=texture2D(cloudField,10.4*p+.002*seconds).r;
      float density=.624*bank+.298*curl+.078*wisp-.166*h;
      // Looking through more air near the horizon softens the cloud
      // silhouettes, separating the lit sky from the mountain outline.
      float cloud=smoothstep(.462,.597,density)*smoothstep(.057,.21,h);
      float silver=smoothstep(.44,.524,density)*(1.-smoothstep(.524,.608,density));
      vec3 vapor=mix(vec3(.004,.006,.017),vec3(.014,.025,.043),curl+east*.12);
      sky=mix(sky,vapor,.86*cloud);
      sky+=vec3(.087,.098,.106)*silver*(.11+1.34*exp(-5.*m))*(.38+1.03*wisp)*smoothstep(.052,.169,h);
      // Extinction protects the horizon while keeping the moon readable
      // through thin cloud. Evaluate lunar detail only inside the disc.
      float veil=1.-.69*cloud;
      sky+=veil*(vec3(.102,.175,.148)*exp(-8.3*m)+vec3(.627,.582,.455)*exp(-32.*m));
      if(m<.048){
        vec2 uv=vec2(dot(ray,vec3(.915,0.,.403)),ray.y-moon.y)*10.;
        float mare=texture2D(cloudField,uv+vec2(.11,.54)).r;
        float albedo=.735+.263*smoothstep(.375,.703,mare)+.09*smoothstep(.031,.041,m);
        sky=mix(sky,veil*albedo*vec3(1.1,1.017,.822),1.-smoothstep(.037,.039,m));
      }
      vec3 hills=vec3(.032,.042,.061)*(.26+.93*dot(source,vec3(.24,.6,.16)));
      return mix(hills,sky,smoothstep(-.045,.092,ray.y));
    }`;
  return {texture,sign,panel,board,limewash,grainMap,daylight,moonSky,skyline,distantHills};
})();
