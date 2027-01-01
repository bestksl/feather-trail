// Garage livery and painted surfaces. One CPU-side canvas for the active car,
// shared by the garage, cockpit portraits and the outdoor mesh.
const RallyPaint=(()=>{
  const T=THREE;
  const cars=[
    {id:'a3',name:'奥迪 A3',badge:'A3 · 20',brand:'Audi Sport',number:'20',finish:'pearl'},
    {id:'c3',name:'雪铁龙 C3',badge:'C3 WRC',brand:'CITROËN',number:'7',finish:'red'},
    {id:'yaris',name:'丰田 Yaris',badge:'Yaris WRC',brand:'TOYOTA',number:'10',finish:'blue'}
  ];
  const colors=[
    {id:'pearl',name:'珍珠白',body:0xe9e8d9,accent:0xe24324,trim:0x41474b},
    {id:'red',name:'拉力红',body:0xdb1726,accent:0xf6f5ee,trim:0x1a1e25},
    {id:'blue',name:'深海蓝',body:0x1749a0,accent:0xc9f5ff,trim:0x111a30},
    {id:'orange',name:'日落橙',body:0xf77918,accent:0xfff1d3,trim:0x292c34},
    {id:'dark',name:'石墨灰',body:0x343b43,accent:0xff5a23,trim:0x101418}
  ];
  let sheet,active,soil;
  const low=()=>typeof SceneQuality!=='undefined'&&SceneQuality.level==='low';
  const hex=n=>'#'+n.toString(16).padStart(6,'0');
  function select(id,finish){
    const car=cars.find(a=>a.id===id)||cars[0];
    const color=colors.find(a=>a.id===finish)||colors.find(a=>a.id===car.finish);
    const key=car.id+'-'+color.id;
    if(active?.key!==key){
      sheet=null;
      active={key,car,color,audi:car.id==='a3',citroen:car.id==='c3',toyota:car.id==='yaris'};
    }
    return active;
  }
  select('a3');
  // Garage previews can change colour while a different finish is parked.
  // Resolve a parked template only on creation, never during each draw.
  function withFinish(finish,make){
    if(!finish||finish===active)return make();
    const current=active,canvas=sheet;
    active=finish;sheet=null;
    try{return make()}finally{active=current;sheet=canvas}
  }
  const decals={
    total:[0,0,256,53],front:[256,0,256,53],hood:[0,54,256,99],wing:[256,54,256,41],
    rear:[256,96,256,57],door:[0,154,200,116],plate:[200,154,126,38],tyre:[327,154,185,38],
    grille:[200,193,154,77],stripe:[355,193,157,77],
    screen:[0,271,256,123],hatch:[256,271,256,123],
    side:[0,395,185,108],number:[186,395,164,108],roof:[351,395,137,96]
  };
  function artwork(){
    const scale=low()?1:2;
    if(sheet?.width===512*scale||typeof document==='undefined')return sheet;
    const {car,color,audi,citroen,toyota}=active;
    const base=hex(color.body),accent=hex(color.accent),trim=hex(color.trim);
    const ink=color.id==='pearl'||color.id==='orange'?trim:'#f3f4ea';
    const a=document.createElement('canvas');a.width=a.height=512*scale;
    const c=a.getContext('2d');
    if(!c)return;
    c.scale(scale,scale);c.fillStyle='#fff';c.fillRect(0,0,512,512);
    const shape=(color,...pts)=>{
      c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();
      c.fillStyle=color;c.fill();
    };
    function tile(id,bg,draw){
      const [x,y,w,h]=decals[id];
      c.save();c.translate(x,y);
      c.beginPath();c.rect(0,0,w,h);c.clip();
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      function text(label,size,u,v,color='#fff',width=w-8,italic=false){
        c.fillStyle=color;c.font=(italic?'italic ':'')+'900 '+size+'px Arial,"PingFang SC",sans-serif';
        c.textBaseline='middle';c.textAlign='center';c.fillText(label,u,v,width);
      }
      draw(text,w,h);c.restore();
    }
    const mark=citroen?'TOTAL':audi?'quattro':'DENSO';
    tile('front','#10161c',t=>t(car.brand,45,128,29));
    tile('rear',audi?base:trim,t=>{
      if(audi){t('星 羽 汽 修',28,128,18,ink);t('A U D I   S P O R T',15,128,43,ink)}
      else{t(car.brand,33,128,18);t(toyota?'GAZOO Racing':'R A C I N G',16,128,44,'#faf1ea')}
    });
    tile('wing','#14191f',t=>t(audi?'quattro':car.brand.split('').join(' '),34,128,22,'#e7ecec',232,audi));
    tile('total',base,t=>t(mark,49,128,29,accent));
    tile('hood',audi?base:'#fbfaf4',t=>{
      if(audi){
        // Two wings and the red forward slash follow the bonnet's camber.
        shape(trim,[4,47],[80,47],[127,16],[115,48],[205,43],[81,84],[96,57]);
        shape(accent,[147,11],[244,5],[119,90],[40,93]);
        shape(trim,[18,52],[119,48],[143,35],[111,56],[74,56]);
        shape('#ffffff73',[99,66],[165,30],[168,31],[118,67]);
      }else{
        t(car.brand,38,128,23,'#1a2027');
        t(toyota?'GAZOO Racing':'R A C I N G',20,128,50,'#d21a26');
        c.fillStyle='#151a21';c.fillRect(0,63,256,36);t('WRC',36,128,84,'#fff',204,true);
      }
    });
    tile('door',base,t=>{
      if(audi){
        shape(trim,[0,31],[50,29],[70,50],[80,51],[110,4],[105,62],[61,103],[62,67]);
        shape(accent,[37,116],[115,0],[158,0],[102,116]);
        shape('#101418',[17,5],[99,5],[94,25],[17,25]);
        t('沐尘100',12,49,16,'#fff',54,true);t('20',18,84,16,'#ff9530',22);
        // Leave a clear margin at both wheel arch vents, also at oblique angles.
        shape('#e8e6dc',[115,45],[200,45],[200,82],[108,82]);
        t('辛地机械',16,142,57,'#12161a',54);
        t('quattro',11,142,73,'#15191e',52,true);
        t('Audi Sport',10,51,84,ink,56,true);
      }else{
        shape(trim,[0,56],[200,27],[200,116],[0,116]);
        shape(accent,[0,72],[200,9],[200,23],[0,81]);
        shape(base,[0,101],[200,43],[200,63],[0,106]);
        shape('#16191e',[7,8],[145,8],[145,35],[7,35]);
        t('WRC',21,46,23,'#fff',61,true);t('RALLY',10,90,24,'#fff',29);
        t(car.number,23,120,22,'#ffc043',24,true);
        shape('#f6f6f2',[7,35],[145,35],[145,82],[7,82]);
        t(mark,36,78,61,'#c8172a',109,true);t(car.brand,11,59,88,'#fff',60);
      }
      const shade=c.createLinearGradient(0,0,0,116);
      for(const [k,col] of [[0,'#02091166'],[.18,'#e0f7ff05'],[.53,'#1816230c'],[.89,'#050f2370'],[1,'#0a111e91']])shade.addColorStop(k,col);
      c.fillStyle=shade;c.fillRect(0,0,200,116);
    });
    tile('plate','#f0f0df',t=>{c.fillStyle='#16478f';c.fillRect(0,0,16,38);t(audi?'A3  •  020':citroen?'C3  •  017':'GR  •  010',23,70,21,'#141b21',100)});
    tile('tyre',audi?'#ffd348':'#214685',t=>{
      c.fillStyle=audi?'#e23c22':'#ffe04c';c.fillRect(0,34,185,4);
      t(audi?'PIRELLI':'MICHELIN',29,92,20,audi?'#c71d17':'#fff',164,true);
    });
    tile('grille','#070a0f',()=>{
      // Offset expanded metal, with the light falling off inside the intake.
      const g=c.createLinearGradient(0,0,0,77);
      g.addColorStop(0,audi?'#a5b5be':'#67717b');g.addColorStop(.45,'#3b444b');g.addColorStop(.92,'#191d21');
      c.lineWidth=audi?.99:.75;c.strokeStyle=g;
      const d=audi?7.9:5,pitch=audi?.49:.62;
      c.beginPath();
      for(let j=-1;j<=80/(d*pitch);j++)for(let i=-2;i<=156/d;i++){
        const x=(i+(j&1)*.5)*d,y=j*d*pitch;
        c.moveTo(x,y);c.lineTo(x+d*.5,y+d*pitch);c.lineTo(x+d,y);
      }
      c.stroke();
    });
    tile('stripe',audi?base:trim,t=>{
      if(audi){t('1981 – 1984',23,78,24,ink,143);t('quattro',33,78,53,ink,128,true)}
      else t(citroen?'C3':'GR',63,78,41,accent,118,true);
    });
    tile('roof',base,t=>t(car.number,99,69,52,trim===base?'#fff':accent,117,true));
    function glass(t,w,h,id){
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#081018');g.addColorStop(.42,'#23343f');g.addColorStop(.55,'#13222c');g.addColorStop(1,'#070c12');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      function line(x,y,u,v,col,b){
        c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=b;c.strokeStyle=col;c.stroke();
      }
      if(id==='hatch'||id==='number'){
        line(25,0,w-29,h,'#8ba3ae66',6);line(22,h,w-22,0,'#a4b2bd55',6);
      }
      if(id==='screen'||id==='side'){
        for(const x of id==='side'?[89]:[68,188]){
          c.fillStyle='#111a24';c.beginPath();c.ellipse(x,108,40,46,0,0,7);c.fill();
          const shell=c.createRadialGradient(x-6,61,2,x,72,26);
          shell.addColorStop(0,'#a3b1bc');shell.addColorStop(.55,'#657887');shell.addColorStop(1,'#182636');
          c.fillStyle=shell;c.beginPath();c.ellipse(x,76,18,22,0,0,7);c.fill();
          c.fillStyle='#14202d';c.beginPath();c.ellipse(x-(id==='side'?7:0),76,id==='side'?11:17,8,0,0,7);c.fill();
          line(x-13,71,x+11,72,'#aecee0a0',2);
          line(x-13,87,x+8,89,'#a02e32',2);
          for(const side of [-1,1])line(x+side*12,96,x+side*18,h,'#691722',6);
        }
        line(2,94,62,20,'#d0eaff28',36);
        c.fillStyle='#253c5680';c.fillRect(0,0,w,h);
        line(-11,100,w+5,30,'#c3e7fa21',30);
        line(-11,112,w+5,42,'#c3e7fa1c',4);
        if(id==='screen'){line(0,115,w,113,'#121b27',21);line(117,39,137,39,'#17222c',8)}
      }
      line(w*.74,h,w*1.16,0,'#d0eaff0d',26);line(w*.62,h,w*1.04,0,'#d0eaff12',5);
      if(id==='number'){
        t(car.number,audi?76:81,46,57,audi?'#ff631f':'#ff9e11',74,true);
        if(audi){
          for(const [i,name] of ['张驰','孙宇强'].entries()){
            const y=49+i*23;
            c.fillStyle='#eb3d20';c.fillRect(88,y-6,12,9);t(name,15,128,y,'#fff',51);
          }
        }else t('WRC',21,119,82,'#fff',68,true);
      }
      if(id==='hatch'){t(car.number,39,219,39,'#ffad28',55,true);t(audi?'星羽汽修':car.brand,20,126,22)}
      if(id==='screen'){
        c.fillStyle='#1b2737';c.fillRect(0,0,w,29);if(audi){
          t('Audi Sport',10,42,15,'#fcfdfd',65,true);t('沐尘100',19,131,15,'#fff',89,true);
          t('quattro',12,214,15,'#f9fafa',52,true);
        }else t('WRC  •  ALL LIVE',23,128,16,'#fafefe',214,true);
        line(8,116,114,112,'#070f14',4);line(126,111,237,117,'#070e16',4);
      }
    }
    for(const id of ['screen','hatch','side','number'])tile(id,'#1a2830',(...args)=>glass(...args,id));
    sheet=a;return a;
  }

  // Two halves of one 128 KiB single-channel texture. The first is a local
  // spray mask, the other a prefiltered horizon used by the clear coat.
  function dirt(){
    if(!soil){
      const w=512,h=128;
      soil=new Uint8Array(w*h*2);
      let seed=461;
      const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const s=1-Math.min(1,y/(32+10*Math.sin(x*.024)));
        soil[x+w*y]=s*s*(71+rnd()*67);
      }
      function dot(cx,cy,rx,ry,amount){
        const y0=Math.max(0,Math.floor(cy-ry)),y1=Math.min(h,Math.ceil(cy+ry));
        for(let y=y0;y<y1;y++){
          const mid=cx+(y-cy)*.95;
          for(let x=Math.floor(mid-rx);x<mid+rx;x++){
            const f=(x-mid)**2/(rx*rx)+(y-cy)**2/(ry*ry);
            const k=(x+512)%512+w*y;
            if(f<1)soil[k]=Math.max(soil[k],amount*(1-f*f));
          }
        }
      }
      for(let i=0;i<2450;i++){
        const a=rnd(),s=.61+1.45*rnd()**4;
        const x=rnd()*512,y=6+Math.pow(a,3)*(rnd()>.96?101:56);
        dot(x,y,s*(1+rnd()),s,45+rnd()*168);
      }
      for(let i=0;i<125;i++){
        const run=rnd(),x=(i%2?149:422)+105*run;
        const y=15+(20+run*43)*rnd();
        for(let j=0;j<12;j++){
          const s=.49+rnd()*.96;
          dot(x+20*rnd(),y+rnd()*10,s*1.3,s,90+150*rnd());
        }
      }
      // Store brightness across the treeline and the sky. The lookup moves
      // with the reflection direction. No scene copies, cube map or passes.
      for(let x=0;x<w;x++){
        const a=x/w*2-1,trees=.08+.039*Math.sin(x*.061)+.035*Math.sin(x*.188)+.023*Math.sin(x*.425)+.043*rnd();
        const seam=.32+.101*a+.031*Math.sin(x*.048),glint=.076*Math.sin(x*.012);
        for(let y=0;y<h;y++){
          const k=y/(h-1)*2-1;
          let l=k<-.16?.081+.098*(-k):k<trees?.035+.052*rnd():.51-.29*k;
          l+=.4*Math.exp(-(((k-seam)/.05)**2))+.23*Math.exp(-(((k-.7-glint)/.064)**2));
          l+=.31*Math.exp(-(((k+.2+.075*a)/.026)**2));
          soil[w*h+x+y*w]=255*Math.min(1,l);
        }
      }
    }
    const mask=new T.DataTexture(soil,512,256,T.RedFormat);
    mask.wrapS=T.RepeatWrapping;mask.generateMipmaps=true;
    mask.minFilter=T.LinearMipmapLinearFilter;mask.magFilter=T.LinearFilter;
    mask.needsUpdate=true;
    return mask;
  }
  function wrap(geo,{marks,brake,reverse}){
    const uv=new Float32Array(geo.attributes.position.count*2);
    // One byte per vertex keeps trim, enamel, glass and the lamp lenses in
    // one draw. No per-frame material or texture swaps when the driver exits.
    const panel=new Uint8Array(geo.attributes.position.count);
    const rgb=geo.attributes.color.array,pos=geo.attributes.position.array;
    for(let i=0,j=0;i<panel.length;i++,j+=3){
      const peak=Math.max(rgb[j],rgb[j+1],rgb[j+2]);
      panel[i]=peak>12?1:0;
      if(pos[j+2]<-1.88&&rgb[j+2]===255&&rgb[j]>180&&rgb[j]<212)panel[i]=5;
    }
    panel.fill(4,...brake);panel.fill(6,...reverse);
    for(let i=0;i<uv.length;i+=2){uv[i]=.977;uv[i+1]=.019}
    for(const [offset,id,u=0,v=0,U=1,V=1] of marks){
      const [x,y,w,h]=decals[id];
      const l=(x+2+u*(w-4))/512,r=(x+2+U*(w-4))/512;
      const t=1-(y+2+v*(h-4))/512,b=1-(y+2+V*(h-4))/512;
      uv.set([l,t,r,t,r,b,l,b],offset*2);
      const kind=id==='screen'||id==='side'?3:id==='number'||id==='hatch'?2:id==='grille'?0:1;
      panel.fill(kind,offset,offset+4);
    }
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    geo.setAttribute('panelKind',new T.Uint8BufferAttribute(panel,1));
  }
  function paint(){
    const canvas=artwork(),map=canvas?new T.CanvasTexture(canvas):null;
    if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=2}
    const mat=new T.MeshPhongMaterial({map,vertexColors:true,side:T.DoubleSide,specular:0x555d69,shininess:78});
    mat.userData.vacant={value:0};
    const mask=dirt();
    mat.addEventListener('dispose',()=>{mask.dispose();map?.dispose()});
    // Pseudo sky reflection only on the car, without rendering a cube map
    // or capturing an extra frame. Match the scene's own illumination.
    mat.onBeforeCompile=shader=>{
      shader.uniforms.sprayMask={value:mask};
      shader.uniforms.vacant=mat.userData.vacant;
      shader.vertexShader='attribute float panelKind; varying vec4 rallyPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nrallyPos=vec4(position,panelKind);');
      shader.fragmentShader='varying vec4 rallyPos; uniform float vacant; uniform sampler2D sprayMask;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          float endCap=smoothstep(1.65,1.96,abs(rallyPos.z));
          float u=.5+rallyPos.z*.205+rallyPos.x*mix(.018,.27,endCap);
          float wear=texture2D(sprayMask,vec2(u,clamp(rallyPos.y*.47,.003,.49))).r;
          wear*=.61*(1.-smoothstep(.43,.81,rallyPos.y))*mix(1.,.25,endCap);
          vec3 dirtColor=mix(vec3(.261,.151,.067),vec3(.117,.066,.037),wear);
          diffuseColor.rgb=mix(diffuseColor.rgb,dirtColor,wear);
          float kind=rallyPos.w;
          float glass=step(1.5,kind)*(1.-step(3.5,kind));
          #ifdef USE_MAP
            if(vacant>.5 && abs(kind-3.)<.1 && vMapUv.y<.405) {
              float edge=smoothstep(.97,1.34,rallyPos.y);
              diffuseColor.rgb=mix(vec3(.004,.009,.016),vec3(.021,.035,.047),edge);
            }
          #endif
          float groundShade=mix(.47,1.,smoothstep(.08,.74,rallyPos.y));
          diffuseColor.rgb*=groundShade;
        `)
        .replace('#include <opaque_fragment>',`
          vec3 toEye=normalize(vViewPosition);
          vec3 R=inverseTransformDirection(reflect(-toEye,normal),viewMatrix);
          float env=texture2D(sprayMask,vec2(.5+dot(R.xz,vec2(.414,.223)),.75+.241*R.y)).r;
          float fresnel=1.-abs(dot(toEye,normal));
          float paint=step(.5,kind);
          float light=clamp(.055+dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,
            vec3(.25,.62,.13))/(.032+dot(diffuseColor.rgb,vec3(.25,.62,.13))),.04,1.);
          float coat=(.048+.135*paint+.23*glass+(.13+.34*paint)*fresnel*fresnel)*(1.-wear);
          outgoingLight-=reflectedLight.directSpecular*(.86-.52*paint-.12*glass);
          outgoingLight*=1.-.19*paint-.16*glass;
          outgoingLight+=vec3(.76,.88,1.)*env*coat*light*groundShade;
          if(kind>3.5) {
            float tail=1.-step(4.5,kind),brake=smoothstep(.6,.98,diffuseColor.r);
            vec3 emit=mix(vec3(.04,.057,.08),vec3(.82,1.,1.),smoothstep(.39,.68,diffuseColor.b));
            emit=mix(emit,mix(vec3(.55,.008,.002),vec3(1.6,.106,.022),brake),tail);
            outgoingLight+=emit*(1.-.83*vacant);
          }
          #include <opaque_fragment>
        `);
    };
    return mat;
  }
  return {cars,colors,hex,select,withFinish,low,get active(){return active},wrap,paint};
})();
