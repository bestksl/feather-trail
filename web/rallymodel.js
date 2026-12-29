// C3 rally body. One indexed shell including glass, lamps, aero and livery.
// The small paint sheet is made once, only when the garage first needs it.
const RallyModel=(()=>{
  const T=THREE,red=0xe21c28,scarlet=0xfa2630,wine=0x8d0b19,black=0x13171d,coal=0x252b32,
    carbon=0x32373d,rubber=0x111317,white=0xfcfcf7,alum=0xbcc9ce,amber=0xffad4b,
    lens=0xe5f7fc,hot=0xff3b26,shade=0x071017,sides=[-1,1];
  let sheet;
  const decals={
    total:[0,0,256,53],front:[256,0,256,53],hood:[0,54,256,99],wing:[256,54,256,41],
    rear:[256,96,256,57],door:[0,154,200,116],plate:[200,154,126,38],tyre:[327,154,185,38],
    grille:[200,193,154,77],stripe:[355,193,157,77],
    screen:[0,271,256,123],hatch:[256,271,256,123],
    side:[0,395,185,108],number:[186,395,164,108],roof:[351,395,137,96]
  };
  function artwork(){
    if(sheet||typeof document==='undefined')return sheet;
    const a=document.createElement('canvas');a.width=a.height=512;
    const c=a.getContext('2d');
    if(!c)return;
    c.fillStyle='#fff';c.fillRect(0,0,512,512);
    function tile(id,bg,draw){
      const [x,y,w,h]=decals[id];
      c.save();c.translate(x,y);
      c.beginPath();c.rect(0,0,w,h);c.clip();
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      function text(label,size,u,v,color='#fff',width=w-8,italic=false){
        c.fillStyle=color;c.font=(italic?'italic ':'')+'900 '+size+'px Arial,sans-serif';
        c.textBaseline='middle';c.textAlign='center';
        c.fillText(label,u,v,width);
      }
      draw(text,w,h);c.restore();
    }
    tile('front','#10161c',t=>t('CITROËN',48,128,29));
    tile('rear','#b91121',t=>{t('C I T R O Ë N',32,128,18);t('R A C I N G',16,128,45,'#ffdfcf')});
    tile('wing','#17191e',t=>t('C I T R O Ë N',35,128,22));
    tile('total','#d41022',t=>t('TOTAL',55,128,29));
    tile('hood','#f8f8f4',t=>{
      t('CITROËN',36,128,21,'#202633');t('R A C I N G',19,128,49,'#cf1628');
      c.fillStyle='#161c22';c.fillRect(0,63,256,36);t('WRC',36,128,84,'#fff',204,true);
    });
    tile('door','#eef0ec',t=>{
      c.fillStyle='#171c22';c.fillRect(0,0,200,35);t('RALLY',26,64,18,'#fff',125,true);
      c.fillStyle='#d41422';c.fillRect(0,38,200,78);t('TOTAL',54,100,79);
      c.fillStyle='#151b20';c.fillRect(151,0,49,42);t('7',38,175,23,'#ffc043');
    });
    tile('plate','#f0f0df',t=>{c.fillStyle='#124391';c.fillRect(0,0,16,38);t('C3 • 2017',25,70,21,'#1f2629',100)});
    tile('tyre','#234c92',t=>{c.fillStyle='#ffe04c';c.fillRect(0,34,185,4);t('MICHELIN',29,93,20,'#fff',166,true)});
    tile('grille','#070a10',()=>{
      c.fillStyle='#272c30';
      for(let i=0;i<17;i++)for(let j=0;j<26;j++)c.fillRect(j*6+i%2*3,i*5,4,2);
    });
    tile('stripe','#c61922',t=>t('C3',69,78,41,'#fff',110,true));
    tile('roof','#fff',t=>t('7',106,69,52,'#121a23',121,true));
    function glass(t,w,h,id){
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#13212e');g.addColorStop(.42,'#415865');g.addColorStop(.55,'#283d49');g.addColorStop(1,'#0b121a');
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
          for(const side of sides)line(x+side*12,96,x+side*18,h,'#691722',6);
        }
        line(2,94,62,20,'#d0eaff28',36);
        c.fillStyle='#253c5680';c.fillRect(0,0,w,h);
        line(-11,100,w+5,30,'#c3e7fa21',30);
        line(-11,112,w+5,42,'#c3e7fa1c',4);
        if(id==='screen'){line(0,115,w,113,'#121b27',21);line(117,39,137,39,'#17222c',8)}
      }
      line(w*.74,h,w*1.16,0,'#d0eaff38',33);line(w*.62,h,w*1.04,0,'#d0eaff25',8);
      if(id==='number'){t('7',82,49,57,'#ff9e11',64,true);t('WRC',21,114,82,'#fff',74,true)}
      if(id==='hatch'){t('7',44,222,33,'#ffad28',48,true);t('CITROËN',21,128,18)}
      if(id==='screen'){
        c.fillStyle='#1b2737';c.fillRect(0,0,w,29);t('WRC  •  ALL LIVE',23,128,16,'#fafefe',214,true);
        line(8,116,114,112,'#070f14',4);line(126,111,237,117,'#070e16',4);
      }
    }
    for(const id of ['screen','hatch','side','number'])tile(id,'#1a2830',(...args)=>glass(...args,id));
    sheet=a;return a;
  }
  function wrap(geo,{marks}){
    const uv=new Float32Array(geo.attributes.position.count*2);
    for(let i=0;i<uv.length;i+=2){uv[i]=.977;uv[i+1]=.019}
    for(const [offset,id] of marks){
      const [x,y,w,h]=decals[id],l=(x+2)/512,r=(x+w-2)/512,b=1-(y+h-2)/512,t=1-(y+2)/512;
      uv.set([l,t,r,t,r,b,l,b],offset*2);
    }
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  }
  function paint(){
    const a=artwork(),map=a?new T.CanvasTexture(a):null;
    if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=2}
    return new T.MeshPhongMaterial({map,vertexColors:true,side:T.DoubleSide,specular:0x212328,shininess:30});
  }
  function body(b){
    const {box,rod,bubble,polygon}=b,marks=[];
    function face(color,...pts){
      if(typeof color==='string'){marks.push([b.vertices,color]);color=white}
      polygon(pts.map(p=>new T.Vector3(...p)),color);
    }
    function panel(color,z,top,bottom,half,base=half){
      const x=z<0?half:-half,v=z<0?base:-base;
      face(color,[x,top,z],[-x,top,z],[-v,bottom,z],[v,bottom,z]);
    }
    // Swept lower panels and upper belt line. Recessed tub behind the arches.
    box(shade,0,.32,-.01,1.39,.36,3.82,.15,.06);
    const rails=[[-1.985,.60,.64],[-1.90,.73,.735],[-1.60,.806,.805],[-1.06,.825,.866],[-.84,.822,.895],
      [-.22,.812,.935],[.51,.814,.961],[1.25,.826,.98],[1.64,.79,.945],[1.828,.706,.925],[1.88,.58,.87]];
    for(let i=1;i<rails.length;i++){
      const [z,x,y]=rails[i-1],[Z,X,Y]=rails[i];
      for(const s of sides){
        face(i<5?red:i===5?white:red,[s*x,y,z],[s*X,Y,Z],[s*(X-.044),Y-.21,Z],[s*(x-.044),y-.21,z]);
        face(i<5&&i>1?white:red,[s*x,y,z],[s*(x-.105),y+.044,z],[s*(X-.105),Y+.044,Z],[s*X,Y,Z]);
        face(i<5?red:coal,[s*(x-.105),y+.044,z],[0,y+.061,z],[0,Y+.061,Z],[s*(X-.105),Y+.044,Z]);
      }
    }
    // Bonnet number field, louvres and fasteners.
    const bonnet=(id,back,front,w,f,y,Y)=>face(id,[w,y,back],[-w,y,back],[-f,Y,front],[f,Y,front]);
    bonnet('total',-1.587,-1.86,.565,.539,.88,.817);
    bonnet('hood',-.995,-1.58,.407,.375,.942,.883);
    for(const s of sides){
      box(black,s*.554,.909,-1.248,.205,.022,.417,.033,0,-.105,0,s*-.033);
      for(let i=0;i<5;i++)box(carbon,s*.554,.903+i*.0074,-1.397+i*.071,.19,.025,.024,0,0,.31);
      box(alum,s*.62,.843,-1.691,.048,.02,.031,.005);
    }
    // Curved roof line, steep windscreen and short rear hatch.
    box(black,0,.965,.33,1.465,.159,2.225,.126,.06);
    const roof=[[-.225,.548,1.378],[-.083,.627,1.438],[.38,.65,1.474],[1.055,.638,1.456],[1.286,.593,1.41]];
    for(let i=1;i<roof.length;i++){
      const [z,x,y]=roof[i-1],[Z,X,Y]=roof[i];
      face(white,[-x,y,z],[x,y,z],[X,Y,Z],[-X,Y,Z]);
      for(const s of sides){
        face(white,[s*x,y,z],[s*X,Y,Z],[s*(X+.022),Y-.041,Z],[s*(x+.022),y-.041,z]);
        face(black,[s*(x+.022),y-.041,z],[s*(X+.022),Y-.041,Z],[s*.655,1.311,Z],[s*.655,1.311,z]);
      }
    }
    face('screen',[.569,1.399,-.182],[-.569,1.399,-.182],[-.743,.939,-.915],[.743,.939,-.915]);
    face('hatch',[-.592,1.408,1.286],[.592,1.408,1.286],[.701,.979,1.773],[-.701,.979,1.773]);
    face('roof',[-.257,1.478,.516],[.257,1.478,.516],[.257,1.468,.889],[-.257,1.468,.889]);
    box(black,0,1.476,.177,.386,.044,.415,.051,.018,-.048);
    box(red,0,1.512,.184,.355,.094,.38,.041,.032,.09);
    box(shade,0,1.493,-.011,.294,.06,.037,.014);
    rod(black,[-.232,1.46,.6],[-.232,1.669,.68],.009,6,.004);
    rod(black,[.214,1.45,.931],[.214,1.61,1.04],.008,6,.003);
    for(const s of sides){
      const side=(color,...pts)=>face(color,...pts.map(([z,y,x])=>[x*s,y,z]));
      const glass=(id,a,d,e,f)=>side(id,...(s===1?[d,a,f,e]:[a,d,e,f]));
      side(black,[-.91,.932,.745],[-.18,1.39,.57],[1.31,1.411,.598],[1.76,.951,.71]);
      side(black,[-.962,.914,.785],[-.158,1.413,.622],[1.21,1.394,.641],[1.67,.958,.769]);
      glass('side',[-.108,1.362,.655],[.415,1.39,.673],[.389,.984,.797],[-.751,.95,.793]);
      glass('number',[.495,1.381,.672],[1.083,1.363,.664],[1.363,1.01,.779],[.473,.985,.796]);
      side(white,[-.943,.908,.764],[-.184,1.403,.569],[-.11,1.424,.637],[-.76,.943,.79]);
      side(black,[-.763,.934,.787],[-.107,1.407,.638],[-.086,1.393,.662],[-.718,.942,.804]);
      side(black,[.395,.976,.801],[.408,1.395,.674],[.503,1.399,.683],[.478,.982,.806]);
      side(red,[1.088,1.382,.676],[1.295,1.421,.611],[1.777,.969,.728],[1.309,.973,.802]);
      side(red,[1.286,1.412,.59],[1.775,.969,.692],[1.826,.942,.745],[1.28,1.424,.621]);
      side(black,[-.87,.907,.799],[-.762,.936,.802],[1.35,.989,.796],[1.37,.917,.831]);
      // Door skins, flying stripes, sill and mirror.
      side(red,[-.888,.187,.843],[-.881,.884,.824],[.891,.947,.826],[.898,.19,.842]);
      side(black,[-.932,.19,.852],[-.926,.427,.852],[.824,.821,.843],[.913,.196,.85]);
      side(white,[-.884,.456,.853],[.607,.834,.851],[.842,.825,.846],[-.885,.379,.853]);
      side(scarlet,[-.889,.328,.862],[.897,.762,.853],[.896,.685,.853],[-.884,.306,.862]);
      side(white,[-.311,.29,.866],[.887,.574,.859],[.893,.554,.86],[-.309,.269,.865]);
      glass('door',[-.707,.875,.854],[.276,.901,.852],[.276,.459,.87],[-.707,.388,.871]);
      side(coal,[.374,.31,.858],[.37,.974,.836],[.386,.974,.836],[.389,.31,.858]);
      box(black,s*.848,.885,.191,.027,.034,.126,.009);
      box(black,s*.839,.157,0,.192,.115,1.848,.024,.012);
      box(red,s*.934,.177,-.028,.015,.034,1.662);
      rod(black,[s*.743,.945,-.605],[s*.898,1.037,-.514],.024,6);
      bubble(black,s*.909,1.048,-.52,.215,.112,.142,0,10);
      box(alum,s*.918,1.047,-.46,.149,.059,.015,.005);
      box(red,s*.927,1.079,-.537,.158,.043,.093,.021,.015);
      // Projecting wide body wings with genuine cutouts, black liners and lips.
      for(const axle of [-1.27,1.27]){
        let last;
        const front=axle<0;
        for(let j=0;j<=14;j++){
          const a=j*Math.PI/14,cos=Math.cos(a),sin=Math.sin(a);
          const z=axle-.392*cos,y=.332+.402*sin;
          const high=(front?.837:.928)+.043*sin+.036*(front?-cos:cos);
          const row=[[z,y,.702],[z,y,.936],[z-.029*cos,y+.031*sin,.936],
            [z-.073*cos,high-.084,.923],[z-.082*cos,high,.806]];
          if(last)for(let k=1;k<row.length;k++){
            const color=k<3?black:k===3?(front&&j>=12||!front&&j<=3?coal:red):front?scarlet:red;
            side(color,last[k-1],last[k],row[k],row[k-1]);
          }
          last=row;
        }
        for(const t of sides){
          const z=axle+t*.393;
          box(front&&t<0||!front&&t>0?red:black,s*.871,.279,z+t*.042,.125,.258,.086,.009);
          box(rubber,s*.831,.191,axle+.414,.204,.231,.022);
          const u=axle+t*.44;
          side(front&&t>0||!front&&t<0?coal:red,[u,.26,.911],[u,.762,.918],[u+t*.241,.692,.809],[u+t*.125,.203,.836]);
        }
        for(let j=0;j<3;j++)box(black,s*.872,(front?.844:.935),axle-.092+j*.082,.108,.017,.04,0,0,0,0,-s*.61);
      }
    }
    frontEnd(b,face,panel);
    const lamps=rearEnd(b,face,panel);
    return {marks,...lamps};
  }
  function frontEnd(b,face,panel){
    const {box,rod}=b;
    box(black,0,.135,-1.757,1.867,.087,.593,.121,.022);
    box(red,0,.427,-1.769,1.678,.544,.46,.163,.065);
    box(black,0,.581,-1.986,1.126,.118,.106,.043,.014);
    box(black,0,.429,-2.018,.935,.168,.06,.025,.021);
    panel('front',-2.051,.492,.37,.416);
    panel('grille',-2.035,.368,.172,.485,.421);
    panel('total',-2.056,.177,.102,.211);
    panel('plate',-2.054,.102,.049,.105);
    for(const s of sides){
      const stripe=(color,a,d,h)=>face(color,a,d,[d[0],d[1]-h,d[2]],[a[0],a[1]-h,a[2]]);
      for(const dy of [0,.05]){
        stripe(alum,[0,.63+dy,-2.051],[s*.112,.585+dy,-2.047],.019);
        stripe(alum,[s*.112,.585+dy,-2.047],[s*.439,.595+dy,-2.039],.019);
      }
      box(red,s*.68,.441,-1.79,.415,.472,.332,.082,.041,0,s*.178);
      box(rubber,s*.668,.445,-1.97,.334,.19,.091,.041,.03,0,-s*.16);
      box(coal,s*.666,.451,-1.99,.26,.124,.06,.027,.014,0,-s*.16);
      for(const k of [-1,1]){
        const x=s*(.668+k*.068),z=-2.037+k*.011;
        rod(alum,[x,.45,z+.04],[x,.45,z],.052,10);
        rod(shade,[x,.45,z+.019],[x,.45,z-.004],.042,10);
        rod(0xc2dddd,[x,.464,z+.009],[x,.464,z-.006],.026,8);
      }
      box(coal,s*.623,.619,-1.961,.415,.091,.075,.024,.009,0,-s*.116,s*.089);
      stripe(lens,[s*.435,.645,-2.055],[s*.808,.676,-1.991],.037);
      stripe(white,[s*.43,.591,-2.056],[s*.733,.618,-2.001],.014);
      box(amber,s*.784,.653,-1.976,.036,.032,.031,.01);
      face(black,[s*.867,.524,-1.882],[s*.915,.314,-1.909],[s*.894,.12,-1.952],[s*.685,.165,-2.035]);
      for(let i=0;i<2;i++)box(black,s*.821,.182+i*.094,-1.931,.203,.034,.222,.02,0,.02,s*.282,s*.08);
      box(alum,s*.492,.254,-2.032,.026,.174,.023,0,0,0,0,-s*.206);
      const l=s>0?.79:-.548,r=s>0?.548:-.79;
      face('tyre',[l,.178,-2.058],[r,.178,-2.058],[r,.122,-2.058],[l,.122,-2.058]);
    }
  }
  function rearEnd(b,face,panel){
    const {box,rod}=b;
    box(red,0,.619,1.656,1.602,.658,.49,.121,.041);
    box(wine,0,.744,1.809,1.452,.357,.208,.083,.022);
    box(black,0,.35,1.778,1.748,.242,.354,.09,.036);
    panel('grille',1.963,.417,.29,.756);
    panel('plate',1.931,.692,.591,.194);
    panel('rear',1.925,.872,.703,.379);
    box(black,0,.194,1.734,1.84,.156,.506,.119,.028,-.128);
    for(let i=-3;i<=3;i++)if(i!==0)box(coal,i*.198,.169,1.893,.018,.185,.275,0,0,.16);
    box(alum,0,.237,1.948,.291,.182,.097,.031,.019);
    rod(carbon,[0,.239,1.994],[0,.239,2.051],.085,14);
    rod(shade,[0,.239,2.044],[0,.239,2.054],.067,14);
    box(black,0,1.425,1.481,1.366,.075,.449,.072,.018,.078);
    box(carbon,0,1.488,1.823,1.786,.065,.426,.019,.011,-.112);
    box(black,0,1.541,1.965,1.775,.058,.178,.024,.011,-.213);
    panel('wing',2.061,1.587,1.516,.43);
    box(rubber,0,1.454,1.666,1.609,.032,.144,.019);
    for(const s of sides){
      box(black,s*.356,1.31,1.643,.054,.404,.159,.019,0,.624);
      box(coal,s*.879,1.465,1.822,.034,.242,.445,.012,.009,-.04);
      box(red,s*.857,1.575,1.821,.062,.029,.44,.01,0,-.046);
      face('stripe',[s*.899,1.56,1.693],[s*.899,1.56,1.979],[s*.899,1.419,1.979],[s*.899,1.419,1.693]);
      box(black,s*.599,.818,1.846,.392,.213,.169,.063,.032,0,s*.212);
      box(0x8b0816,s*.597,.817,1.873,.357,.169,.147,.05,.03,0,s*.212);
      face(red,[s*.755,.773,1.817],[s*.899,.708,1.703],[s*.916,.276,1.690],[s*.752,.339,1.908]);
      for(let i=0;i<3;i++)box(carbon,s*.808,.45+i*.079,1.85,.205,.048,.088,.015,0,0,s*.45);
      box(red,s*.805,.501,1.836,.13,.052,.125,.028,.01,0,s*.28);
      panelSide(s);
    }
    function panelSide(s){
      const f=x=>[s*x,1.919-.116*(x-.6)];
      const [l,y]=f(s<0?.684:.341),[r,Y]=f(s<0?.341:.684);
      face('tyre',[l,.566,y],[r,.566,Y],[r,.488,Y],[l,.488,y]);
    }
    const start=b.vertices;
    for(const s of sides){
      for(const y of [.763,.87])box(hot,s*.589,y,1.954,.304,.027,.023,.01,0,s*.212);
      for(const x of [.448,.73])box(hot,s*x,.817,1.953-(x-.589)*.212,.031,.122,.021,.009);
    }
    box(hot,0,1.392,1.698,.482,.022,.026);
    const stop=b.vertices;
    for(const s of sides)box(lens,s*.528,.806,1.969,.133,.036,.022,.009,0,s*.212);
    return {brake:[start,stop],reverse:[stop,b.vertices]};
  }
  function suspension(hull,{brake,reverse}){
    let lit=-1;
    const attr=hull.geometry.attributes.color;
    return r=>{
      hull.rotation.set(r.pitch,0,r.roll);
      hull.position.y=r.rumble*.007*Math.sin(r.elapsed*47);
      const on=r.braking>.12,back=r.gear===0,mode=(back?2:0)+(on?1:0);
      if(lit===mode)return;
      lit=mode;
      for(let i=brake[0];i<brake[1];i++)attr.setXYZ(i,on?1:.58,on?.215:.017,on?.075:.012);
      for(let i=reverse[0];i<reverse[1];i++)attr.setXYZ(i,back?.95:.185,back?1:.18,back?1:.17);
      attr.addUpdateRange?.(brake[0]*3,3*(reverse[1]-brake[0]));attr.needsUpdate=true;
    };
  }
  function wheel(b){
    const {annulus,rod,box}=b;
    annulus(0x17191d,1,-.082,.082,.335,.335,24);
    for(const s of sides){
      annulus(rubber,s,.082,.102,.335,.31,24);
      annulus(coal,s,.102,.101,.31,.273,24);
      annulus(rubber,s,.101,.101,.273,.249,24);
      annulus(white,s,.101,.101,.249,.226,24);
      annulus(alum,s,.101,.076,.226,.211,24);
      annulus(black,s,.076,.054,.211,.194,24);
      annulus(0x52565c,s,.054,.054,.194,.062,18);
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        box(white,s*.084,.142*Math.cos(a),.142*Math.sin(a),.025,.188,.03,0,0,a);
      }
      rod(white,[s*.039,0,0],[s*.098,0,0],.081,12);
      rod(coal,[s*.093,0,0],[s*.102,0,0],.035,8);
    }
    return b.geometry();
  }
  return {body,wrap,paint,wheel,suspension};
})();
