// North-up game map with optional in-game team positions. No coordinates
// of real wildlife or wildlife locations are used here.
const FieldMap=(()=>{
  const mini=document.querySelector('#minimap canvas'),size=720;
  const touch=matchMedia('(pointer:coarse)');
  const last={x:null,z:null,yaw:null,revision:null,nearby:null,time:-Infinity};
  let layer=null,lastZone=-1,westEdge=null;
  function hint(code){
    const owl=Wildlife.owlStop(code);
    if(owl!=null)return typeof Shushan==='undefined'?'大蜀山 · 深林横枝':Shushan.stations[owl].name+' · 深林横枝';
    if(code===4)return '入口 · 路肩 · 桃花岛';
    if(code===0||code===178)return '桃花岛 · 蜀峰湾水岸';
    if(code===245)return '湖岸南侧 · 芦苇丛';
    if(code===3||code===224)return '环山路入口 · 左侧树梢';
    if(code===160)return typeof Shushan!=='undefined'&&Shushan.v5?'蜀峰湾 · 桃花岛':'蜀峰湾 · 南湖栈桥';
    if(code===22)return '环山路 · 林下地面';
    if(code===23)return '环山路 · 电视塔栏杆';
    if(typeof Soaring!=='undefined'&&Soaring.ids().includes(code))return '蜀山之巅 · 电视塔东面';
    if(code>=30&&typeof group!=='undefined'&&group.some(b=>b.key===code&&b.x<-35&&Math.abs(b.z)<25))
      return '蜀山之巅 · 西脊林道';
    return zoneHint(Wildlife.model(code));
  }
  const zoneHint=id=>[0,1,29].includes(id)?'蜀峰湾 · 水岸':[11,20,22].includes(id)?'火山瀑 · 岩坡':'环山路 · 林间';
  // Draw once per place. Use the same metre scale and axis convention
  // as the mountain, with a different origin for each park. Expanded
  // lowland parks declare their own bounds and fit the whole chart at 720 px.
  let place=-1,approach=false;
  const corridor={x0:-830,z0:-2540,x1:2490,z1:1030};
  const units=()=>typeof ParkRoute==='undefined'?1:ParkRoute.units?.(cam.place)??1;
  const extended=cam=>cam.place===8&&ShuLink.supported&&(cam.z< -965||Waypoint.goal?.crossTo===4||FieldDrive.trip?.station?.crossTo===4);
  let shushanLeft,shushanTop,shushanScale;
  // Fit both banks on the same chart without distorting the river.
  const hengScale=()=>size/Math.max(Heng.bounds.x1-Heng.bounds.x0,Heng.bounds.z1-Heng.bounds.z0);
  const hengLeft=()=>(Heng.bounds.x0+Heng.bounds.x1-size/hengScale())/2;
  const hengTop=()=>(Heng.bounds.z0+Heng.bounds.z1-size/hengScale())/2;
  const heng=()=>place===7;
  const bounds=()=>{if(approach&&place===8)return corridor;const p=Trail.parks[place];if(!p)return null;return p.bounds||{x0:-72,z0:(p.cz||0)-72,x1:72,z1:(p.cz||0)+72}};
  const lowScale=()=>{const b=bounds();return b?Math.min(size/(b.x1-b.x0),size/(b.z1-b.z0)):5};
  const lowOff=()=>{const b=bounds(),s=lowScale();return [(size-(b.x1-b.x0)*s)/2,(size-(b.z1-b.z0)*s)/2]};
  const left=()=>heng()?hengLeft():bounds()?bounds().x0:shushanLeft;
  const top=()=>heng()?hengTop():bounds()?bounds().z0:shushanTop;
  const px=x=>heng()?(x-hengLeft())*hengScale():bounds()?lowOff()[0]+(x-left())*lowScale():(x-shushanLeft)*shushanScale;
  const pz=z=>heng()?(z-hengTop())*hengScale():bounds()?lowOff()[1]+(z-top())*lowScale():(z-shushanTop)*shushanScale;
  const stops=id=>Trail.parks[id]?.stations||
    (Shushan.westBound()===-64?Shushan.stations.slice(0,20):Shushan.stations);
  const hengMajor=[17,1,6,5,3,4,11,15];
  function lowland(plan,context=null,factor=1){
    if(!context){
      layer=document.createElement('canvas');layer.width=layer.height=size;
    }
    const g=context||layer.getContext('2d'),lake=place===3,marsh=place===2,sc=lowScale(),b=bounds();
    g.fillStyle=lake?'#61442e':'#344c32';g.fillRect(0,0,size,size);
    let seed=981;
    const rnd=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
    const line=(points,w,color)=>{
      g.beginPath();for(const [x,z] of points)g.lineTo(px(x),pz(z));
      g.lineWidth=w/Math.sqrt(factor);g.strokeStyle=color;g.stroke();
    };
    const route=points=>{line(points,place===7?12:sc*2.65,'#392917');line(points,place===7?7:sc*1.55,'#e4c38b')};
    const samples=(a,b,f)=>Array.from({length:Math.ceil(b-a)+1},(_,i)=>f(Math.min(a+i,b)));
    const lakeBlue='#285968';
    if(place===8)Beiyan.chart({g,px,pz,factor});
    else if(place===7)Heng.chart({g,line,route,samples,px,pz,dots:false});
    else if(place<2){
      const grove=!place&&TrailGS.active;
      g.fillStyle='#172f29';g.fillRect(0,0,size,size);
      g.fillStyle=place?'#54633a':'#36573f';
      g.fillRect(px(b.x0),pz(b.z0),(b.x1-b.x0)*sc,(b.z1-b.z0)*sc);
      g.fillStyle=place?'#ffc2cc82':'#a3cf792f';
      for(let j=0;j<350;j++){
        const x=b.x0+rnd()*(b.x1-b.x0),z=b.z0+rnd()*(b.z1-b.z0);
        if(grove&&Math.abs(x)<1.5)continue;
        g.beginPath();g.arc(px(x),pz(z),4+12*rnd(),0,Math.PI*2);g.fill();
      }
      if(grove){
        line([[0,2.35],[0,14.1]],2.96*sc,'#ac9362');
      }else{
        const left=samples(-21,21,z=>[Trail.shore(z),z]);
        const right=samples(-21,21,z=>[Trail.far(z,place),z]);
        g.beginPath();
        for(const [x,z] of [...left,...right.reverse()])g.lineTo(px(x),pz(z));
        g.fillStyle=lakeBlue;g.fill();
        for(const points of Trail.creekLines(place,samples))route(points);
      }
    }else if(lake){
      for(let j=0;j<2800;j++){
        const x=b.x0+rnd()*(b.x1-b.x0),z=-2+rnd()*(b.z1+2);
        g.fillStyle=Math.abs(x)<8?'#ffd04259':x<-21?'#d444164c':x>26?'#8eaa515e':'#ed942340';
        g.beginPath();g.arc(px(x),pz(z),3+rnd()*11,0,Math.PI*2);g.fill();
      }
      g.fillStyle=lakeBlue;g.fillRect(0,0,size,pz(-2.5));
      for(let i=0;i<96;i++){g.fillStyle='#9bded637';g.fillRect(rnd()*size,rnd()*pz(-3),7+rnd()*42,2);}
      // 镜秋湖
      g.beginPath();for(const [x,z] of Trail.lake3.outline())g.lineTo(px(x),pz(z));g.closePath();
      g.fillStyle=lakeBlue;g.fill();
      for(let i=0;i<36;i++){
        const a=rnd()*6.283,k=.2+rnd()*.6;g.fillStyle='#9bded637';
        g.fillRect(px(Trail.lake3.x+Math.cos(a)*Trail.lake3.rx*k),pz(Trail.lake3.z+Math.sin(a)*Trail.lake3.rz*k),6+rnd()*20,2);
      }
      for(const f of [Trail.lakeRoad,Trail.parkRoad,Trail.inland])route(samples(-122,122,x=>[x,f(x)]));
      for(const s of [-1,1]){
        route(samples(9.7,196,z=>[s*Trail.avenue(z),z]));
        route([[26*s,9.7],[26*s,104]]);
        route([[48*s,10],[48*s,-17]]);
        g.fillStyle='#e9a66b';g.fillRect(px(s*48)-18,pz(-18),36,30);
      }
      route([[0,9.7],[0,116]]);route([[0,167.5],[0,196]]);
      for(const pts of Trail.outerPaths3)route(pts);
      route(samples(104,196,z=>[Trail.redTrail(z),z]));
      // 镜秋湖环湖步道与荷风栈道
      g.beginPath();for(const [x,z] of Trail.lake3.outline(1.12))g.lineTo(px(x),pz(z));g.closePath();
      g.lineWidth=sc*2.5;g.strokeStyle='#392917';g.stroke();
      g.lineWidth=sc*1.5;g.strokeStyle='#e4c38b';g.stroke();
      route([[0,115.2],[0,132.6]]);
      g.fillStyle='#e9a66b';g.fillRect(px(0)-7,pz(115.2),14,(132.6-115.2)*sc);
    }else if(marsh){
      for(let i=0;i<2500;i++){
        const x=b.x0+rnd()*(b.x1-b.x0),z=b.z0+rnd()*(b.z1-b.z0);
        g.fillStyle=x<-23?'#de916236':'#d6bc4933';g.fillRect(px(x),pz(z),6+rnd()*22,7+rnd()*18);
      }
      for(let i=0;i<24;i++){
        const z=-25+i*4;
        line(samples(-105,-55,x=>[x,z-4*Math.sin((x+97)*.19+z*.074)]),4,['#e8694b','#ffbc49','#ffe491','#f794bc','#bb91da'][i%5]);
      }
      g.fillStyle=lakeBlue;g.fillRect(px(b.x0),pz(210),240*sc,51*sc);
      for(const [x,z,w,d] of Trail.islets){
        g.fillStyle='#a29b48';g.beginPath();g.ellipse(px(x),pz(z),w*sc,d*sc,0,0,Math.PI*2);g.fill();
      }
      for(const x of [88,97]){
        g.fillStyle='#bddcc3';g.fillRect(px(x-3.6),pz(53),7.2*sc,18*sc);
      }
      for(let x=-19;x<-6;x++)line([[x,-31],[x,31]],3,'#eabc5277');
      const river=samples(-104,112,z=>[Trail.shore(z),z]).concat(samples(-104,112,z=>[Trail.far(z,2),z]).reverse());
      g.beginPath();for(const [x,z] of river)g.lineTo(px(x),pz(z));g.fillStyle=lakeBlue;g.fill();
      g.beginPath();g.ellipse(px(36),pz(-7),10*sc,10/.68*sc,0,0,Math.PI*2);g.fill();
      g.beginPath();for(const [x,z] of Trail.lake2.outline())g.lineTo(px(x),pz(z));g.closePath();g.fill();
      for(let i=0;i<40;i++){
        const a=rnd()*6.283,k=.15+rnd()*.6;g.fillStyle='#9bded637';
        g.fillRect(px(Trail.lake2.x+Math.cos(a)*Trail.lake2.rx*k),pz(Trail.lake2.z+Math.sin(a)*Trail.lake2.rz*k),6+rnd()*26,2);
      }
      for(const x of [-20.4,21.4])route(samples(-98,100,z=>[x,z]));
      route(samples(-98,100,z=>[Trail.path(z),z]));
      route(samples(-98,100,z=>[Trail.far(z,2)+2.45,z]));
      for(const pts of Trail.outerPaths2)route(pts);
      route(Trail.paiWalk);line(Trail.paiWalk,3,'#fdb377');
      // 横城湖环湖步道与横城湖栈桥
      g.beginPath();for(const [x,z] of Trail.lake2.outline(1.1))g.lineTo(px(x),pz(z));g.closePath();
      g.lineWidth=sc*2.5;g.strokeStyle='#392917';g.stroke();
      g.lineWidth=sc*1.5;g.strokeStyle='#e4c38b';g.stroke();
      route([[0,100.2],[0,118.4]]);
      g.fillStyle='#e9a66b';g.fillRect(px(0)-7,pz(100.2),14,(118.4-100.2)*sc);
      for(const z of Trail.bridgesAt(2)){
        route([[-49,z],[z===-5?21.4:49,z]]);
        line([[Trail.shore(z)-1,z],[Trail.far(z,2)+1,z]],Math.max(5,sc*2.1),'#ff944d');
      }
      for(const z of Trail.outerBridges)line([[Trail.shore(z)-1,z],[Trail.far(z,2)+1,z]],Math.max(5,sc*2.1),'#ff944d');
    }
    g.strokeStyle='#fff5c580';g.lineWidth=2;g.setLineDash([7,7]);
    if(place===7){const hb=Heng.bounds;g.strokeRect(px(hb.x0),pz(hb.z0),(hb.x1-hb.x0)*hengScale(),(hb.z1-hb.z0)*hengScale())}
    else if(place!==8)g.strokeRect(px(b.x0),pz(b.z0),(b.x1-b.x0)*sc,(b.z1-b.z0)*sc);
    g.setLineDash([]);
    if(place!==7&&place!==8)for(const s of plan.stations){
      g.beginPath();g.arc(px(s.x),pz(s.z),12,0,2*Math.PI);g.fillStyle='#26312c';g.fill();
      g.lineWidth=4;g.strokeStyle='#ffdc91';g.stroke();
    }
  }
  // The first 20 labels are packed by hand at 22 px. Later stations supply an offset.
  const offsets=[[-62,42],[-84,8],[49,45],[44,-53],[0,-56],[0,-54],[0,58],[-94,44],[-74,20],[58,-32],[-60,52],[-76,-148],[0,-28],[-84,-26],[0,-30],[-86,23],[-52,50],[26,-36],[0,38],[-10,48]];
  // March an 8 m grid into the cached map. Keep just two rows and reuse
  // the four edge crossings. Drawing the live marker never resamples the hill.
  function contours(g){
    const {westEdge,limit,tower,peak}=Shushan,step=Shushan.big?30:8,interval=Shushan.big?20:5;
    const cols=Math.ceil((size-px(westEdge))/(step*shushanScale))+1;
    const north=Shushan.north??-limit,rows=Math.ceil((limit-north)/step),temple=Shushan.westBound()!==-64;
    let prev=new Float32Array(cols),row=new Float32Array(cols);
    const u=new Float32Array(4),v=new Float32Array(4);
    function segment(a,b){
      g.moveTo(u[a],v[a]);g.lineTo(u[b],v[b]);
    }
    g.beginPath();g.lineWidth=1.35;g.lineCap='round';g.strokeStyle='#d4eba353';
    for(let j=0;j<=rows;j++){
      const z=Math.min(limit,j*step+north),shore=Shushan.bank(z);
      const bottom=pz(z),top=pz((j-1)*step+north);
      for(let i=0;i<cols;i++){
        const x=westEdge+i*step;
        // Use the foundations, not the projecting gallery or temple stairs.
        row[i]=x>=shore?0:(x-tower.x)**2+(z-tower.z)**2<=tower.stairOut**2?tower.base:
          temple&&!Shushan.big&&Kaifu.yard(x,z)?Kaifu.base:Shushan.floor(x,z);
        if(!i||!j)continue;
        const a=prev[i-1],b=prev[i],c=row[i],d=row[i-1];
        const lo=Math.max(0,Math.min(a,b,c,d)),hi=Math.min(peak,Math.max(a,b,c,d));
        for(let h=(Math.floor(lo/interval)+1)*interval;h<=hi&&h<peak;h+=interval){
          const left=px(x-step),right=px(x);
          let n=0;
          if((a<h)!==(b<h)){u[n]=left+(right-left)*(h-a)/(b-a);v[n++]=top}
          if((b<h)!==(c<h)){u[n]=right;v[n++]=top+(bottom-top)*(h-b)/(c-b)}
          if((d<h)!==(c<h)){u[n]=left+(right-left)*(h-d)/(c-d);v[n++]=bottom}
          if((a<h)!==(d<h)){u[n]=left;v[n++]=top+(bottom-top)*(h-a)/(d-a)}
          // At a saddle, connect the pair of corners spanning the pass.
          if(n===2)segment(0,1);
          else if((a-h)*(c-h)>(b-h)*(d-h)){segment(0,1);segment(2,3)}
          else{segment(0,3);segment(1,2)}
        }
      }
      const swap=prev;prev=row;row=swap;
    }
    g.stroke();
  }
  let mountainBase=null;
  function massif(g,zoom=1){
    const S=Shushan;
    if(zoom===1){
      const wash=g.createRadialGradient(px(-48),pz(0),0,px(-48),pz(0),355);
      wash.addColorStop(0,'#968f56');wash.addColorStop(.5,'#426a42');wash.addColorStop(1,'#183e34');
      g.fillStyle=wash;g.fillRect(0,0,size,size);
      contours(g);
      // Never resample terrain during pinch, follow or drag.
      mountainBase=document.createElement('canvas');
      mountainBase.width=mountainBase.height=size;
      mountainBase.getContext('2d').drawImage(layer,0,0);
    }else g.drawImage(mountainBase,0,0);
    g.lineJoin=g.lineCap='round';
    function line(points){
      g.beginPath();for(const [x,z] of points)g.lineTo(px(x),pz(z));
    }
    for(const basin of S.lakes){
      line(basin.outline);g.closePath();
      g.fillStyle='#286c80';g.fill();g.strokeStyle='#76aba8';g.lineWidth=2;g.stroke();
    }
    if(!S.v5){
      for(const {points,land} of WestPark.shorelines){
        line(points.map(([x,z])=>[x+S.wx,z+S.wz]));g.fillStyle=land?'#73965e':'#3894a6';g.fill();
      }
      Foothills.chart(g,px,pz,shushanScale);
    }
    g.beginPath();
    for(let x=237;x<580;x+=7)g.lineTo(px(x),pz(S.lavaZ(x)));
    g.strokeStyle='#949184';g.lineWidth=5;g.stroke();
    for(const shadow of [true,false])for(const {points,width,kind} of S.roads){
      line(points);g.strokeStyle=shadow?'#223525':kind==='avenue'?'#e9e5d6':kind==='steps'?'#fff4d8':width>=4?'#e7c389':'#bcc999';
      g.lineWidth=(kind==='avenue'?4:width*.69)/Math.sqrt(zoom)+(shadow?2/zoom:0);g.stroke();
    }
    if(!S.v5){
      const [gx,gz]=S.axis(0,0);
      g.save();g.translate(px(gx),pz(gz));g.rotate(-S.bearing);
      KaifuPark.chart(g,shushanScale);
      g.restore();
    }else{
      g.beginPath();g.arc(px(S.tower.x),pz(S.tower.z),5.2,0,Math.PI*2);g.fillStyle='#e7d7a4';g.fill();
      g.strokeStyle='#2b4435';g.lineWidth=2;g.stroke();
    }
    for(const {x,z} of S.stations){
      g.beginPath();g.arc(px(x),pz(z),4.4/zoom,0,Math.PI*2);
      g.fillStyle='#ffdb83';g.fill();g.strokeStyle='#122e22';g.lineWidth=2/zoom;g.stroke();
    }
  }
  function relief(){
    shushanScale=Shushan.big?(Shushan.v5?size/3880:size/3720):1.125;
    shushanLeft=Shushan.big?(Shushan.v5?-2460:-1980):Shushan.westEdge-10;
    shushanTop=Shushan.big?(Shushan.v5?-2070:-1860):-310;
    layer=document.createElement('canvas');layer.width=layer.height=size;
    const g=layer.getContext('2d');
    if(Shushan.big)return massif(g);
    g.fillStyle='#234535';g.fillRect(0,0,size,size);
    const gradient=g.createRadialGradient(518,348,10,518,348,690);
    gradient.addColorStop(0,'#828855');gradient.addColorStop(.5,'#436749');gradient.addColorStop(1,'#173d32');
    g.fillStyle=gradient;g.fillRect(0,0,size,size);
    contours(g);
    let seed=81;
    const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    for(let i=0;i<950;i++){
      g.fillStyle=i%2?'#143a2652':'#8fac6533';
      g.beginPath();g.arc(random()*size,random()*size,2+random()*10,0,Math.PI*2);g.fill();
    }
    g.beginPath();
    for(let z=-300;z<=300;z+=.25)g.lineTo(px(Shushan.bank(z)),pz(z));
    g.lineTo(size,size);g.lineTo(size,0);g.closePath();g.fillStyle='#2b6271';g.fill();
    g.lineWidth=7;g.strokeStyle='#6f9988';g.stroke();
    // The closed south lake and its ring footpath.
    g.beginPath();g.ellipse(px(Shushan.lake.x),pz(Shushan.lake.z),Shushan.lake.rx*shushanScale,Shushan.lake.rz*shushanScale,0,0,Math.PI*2);
    g.fillStyle='#2b6271';g.fill();g.lineWidth=7;g.strokeStyle='#6f9988';g.stroke();
    g.beginPath();g.ellipse(px(Shushan.lake.x),pz(Shushan.lake.z),Shushan.lake.rx*.94*shushanScale,Shushan.lake.rz*.94*shushanScale,0,0,Math.PI*2);
    g.lineWidth=4;g.strokeStyle='#eee2b2';g.stroke();
    for(let j=0;j<72;j++){
      const x=555+random()*169,y=random()*size;
      g.fillStyle='#b2eae13e';g.fillRect(x,y,6+random()*32,2);
    }
    if(typeof WestPark!=='undefined'&&Shushan.westBound()!==-64){
      for(const {land,points} of WestPark.shorelines||[]){
        g.beginPath();for(const [x,z] of points)g.lineTo(px(x),pz(z));g.closePath();
        g.fillStyle=land?'#779458':'#2b6271';g.fill();
        g.lineWidth=3;g.strokeStyle='#86aa85';g.stroke();
      }
      for(const path of WestPark.walkways||[]){
        g.beginPath();for(const [x,z] of path)g.lineTo(px(x),pz(z));
        g.lineWidth=3;g.strokeStyle='#ddc384';g.stroke();
      }
    }
    g.strokeStyle='#eee2b2';g.lineWidth=6;g.lineCap='round';
    g.beginPath();
    for(const [x,z] of Shushan.route)g.lineTo(px(x),pz(z));
    g.closePath();g.strokeStyle='#503b22';g.lineWidth=8;g.stroke();
    g.strokeStyle='#ffcd74';g.lineWidth=4;g.stroke();
    g.strokeStyle='#eee2b2';g.lineWidth=4;
    g.beginPath();for(let x=-20;x<=12;x+=.1)g.lineTo(px(x),pz(Shushan.spur(x)));g.stroke();
    g.strokeStyle='#fac681';g.lineWidth=14;g.beginPath();g.moveTo(px(12),pz(-5));g.lineTo(px(12),pz(13));g.stroke();
    g.strokeStyle='#edebc877';g.lineWidth=2;g.setLineDash([6,6]);
    const west=Shushan.westBound();
    g.beginPath();g.moveTo(px(west),pz(Shushan.limit));g.lineTo(px(west),pz(-Shushan.limit));g.lineTo(px(Shushan.bank(-Shushan.limit)),pz(-Shushan.limit));
    g.moveTo(px(west),pz(Shushan.limit));g.lineTo(px(Shushan.bank(Shushan.limit)),pz(Shushan.limit));g.stroke();g.setLineDash([]);
    g.beginPath();g.strokeStyle='#f6e2ad';g.lineWidth=4;
    for(let x=-48;x>=Math.max(-475,west);x-=.25)g.lineTo(px(x),pz(Shushan.ridgePath(x)));
    g.stroke();
    // New mid-slope loop and outer ring trails.
    g.strokeStyle='#f6e2ad';g.lineWidth=3;
    for(const path of [...(west===-64?Shushan.mapTrails.slice(0,4):Shushan.mapTrails),[[-18,-50],[-42,-89],[-52,-103]],[[-18,50],[-20,82],[-20,90]],[[-48,0],[-50,-6.5],[-57,-6.14]]]){
      g.beginPath();for(const [x,z] of path)g.lineTo(px(x),pz(z));g.stroke();
    }
    if(west!==-64){
      g.fillStyle='#417483';g.beginPath();g.ellipse(px(-48),pz(218),11,10,0,0,Math.PI*2);g.fill();
      g.save();g.translate(px(Kaifu.cx),pz(Kaifu.cz));g.rotate(Kaifu.gate.yaw);
      g.scale(Kaifu.scale*shushanScale,Kaifu.depth*shushanScale);
      g.fillStyle='#883834';g.strokeStyle='#f4d398';g.lineWidth=2;
      g.fillRect(-27,-39,54,76);g.strokeRect(-27,-39,54,76);
      g.fillStyle='#ffca8e';
      for(const z of [-30,-6,21,37])g.fillRect(-11,z-2.5,22,5);
      g.restore();
    }
    for(const {x,z} of stops(place)){
      g.beginPath();g.arc(px(x),pz(z),7,0,Math.PI*2);
      g.fillStyle='#ffdc84';g.fill();g.strokeStyle='#122e22';g.lineWidth=3;g.stroke();
    }
  }
  // Align touch targets with the actual lettering, including labels moved
  // away from a dense cluster. Layout and text rasterisation run once per map.
  let labels=null;
  function canalDots(g,dots,factor=1,left=0,top=0){
    for(const {x,y,i,s} of dots){
      const a=left+x*factor,b=top+y*factor;
      if(a<0||a>size||b<0||b>size)continue;
      const key=hengMajor.includes(i)||s===Waypoint.goal;
      g.beginPath();g.arc(a,b,key?8:factor<2?3.5:6,0,2*Math.PI);
      g.fillStyle=key?'#1c362f':'#fff2c9';g.fill();
      g.lineWidth=key?3:2;g.strokeStyle=key?'#f9d18b':'#193225';g.stroke();
    }
  }
  function lakeDots(g,dots,factor=1,left=0,top=0){
    if(factor===1)Beiyan.chart({g,px,pz,titlesOnly:true});
    g.save();g.lineWidth=3;g.strokeStyle='#12352e';g.fillStyle='#ffe7a8';
    for(const d of dots){
      g.beginPath();g.arc(left+d.x*factor,top+d.y*factor,6.4,0,2*Math.PI);g.fill();g.stroke();
    }
    g.restore();
  }
  function makeLabels(){
    const overlay=document.createElement('canvas');
    overlay.width=overlay.height=size;
    const g=overlay.getContext('2d');
    g.font=heng()?'bold 28px sans-serif':!Trail.parks[place]&&Shushan.big?'bold 17px sans-serif':'bold 23px sans-serif';g.textAlign='center';g.textBaseline='middle';
    const dots=stops(place).map((s,i)=>({s,i,x:px(s.x),y:pz(s.z),shift:s.offset||offsets[i]}));
    const boxes=[];
    if(heng())canalDots(g,dots);
    for(const {s,i,x,y,shift:[dx,dy]} of dots){
      if(heng()&&!hengMajor.includes(i))continue;
      const w=g.measureText(s.name).width/2;
      let best=Infinity,box;
      // Keep each hand-placed label as close as possible to its dot.
      for(let r=0;r<=160&&r<best;r+=16)for(let i=0;i<(r?12:1);i++){
        const tx=clamp(x+dx+r*Math.cos(i*Math.PI/6),w+10,size-w-10);
        const ty=clamp(y+dy-8+r*Math.sin(i*Math.PI/6),22,size-22);
        let cost=r+Math.hypot(tx-x,ty-y)*.55;
        if(cost>=best)continue;
        if(boxes.some(b=>Math.abs(b.tx-tx)<b.w+w+10&&Math.abs(b.ty-ty)<(heng()?41:32)))cost+=1000;
        if(dots.some(d=>Math.abs(d.x-tx)<w+9&&Math.abs(d.y-ty)<22))cost+=250;
        if(heng()&&(tx+w>582&&ty>583||ty>670))cost+=1000;
        if(cost<best){best=cost;box={s,x,y,tx,ty,w}}
      }
      boxes.push(box);
    }
    g.beginPath();
    for(const {x,y,tx,ty,w} of boxes){
      g.moveTo(x,y);g.lineTo(clamp(x,tx-w+5,tx+w-5),ty);
    }
    g.lineWidth=5;g.strokeStyle='#0e271ed9';g.stroke();
    g.lineWidth=2;g.strokeStyle='#ffe6a7';g.stroke();
    if(place===8)lakeDots(g,dots);
    g.lineJoin='round';g.lineWidth=7;g.strokeStyle='#112c22';g.fillStyle='#fff2c4';
    for(const {s,tx,ty} of boxes){
      g.strokeText(s.name,tx,ty);g.fillText(s.name,tx,ty);
    }
    // Unlabelled stops remain selectable by dot and through the full list.
    if(heng())for(const d of dots)if(!hengMajor.includes(d.i))boxes.push({...d,tx:Infinity,ty:Infinity,w:0});
    return {overlay,boxes};
  }
  function draw(canvas,cam,big){
    const plan=Trail.parks[cam.place];
    const edge=plan||Shushan.westBound();
    if(place!==cam.place||!layer||edge!==westEdge||approach!==extended(cam)){
      approach=extended(cam);
      westEdge=edge;
      place=cam.place;labels=null;mountainBase=null;
      if(plan)lowland(plan);else relief();
    }
    const g=canvas.getContext('2d'),scale=canvas.width/size;
    g.setTransform(scale,0,0,scale,0,0);
    const zoom=big?1:window.PeerDemo?.nearby?5:place===8?10:heng()?5.5:!plan&&Shushan.big?13.5:2.6;
    const sx=x=>zoom===1?px(x):360+(px(x)-px(cam.x))*zoom;
    const sz=z=>zoom===1?pz(z):360+(pz(z)-pz(cam.z))*zoom;
    if(zoom!==1){
      g.fillStyle=place===7?'#344c32':'#183928';g.fillRect(0,0,size,size);
      // Scale the whole cached square, including any letterboxing, about
      // the player. Its world-space west edge is not necessarily pixel 0.
      g.drawImage(layer,360-px(cam.x)*zoom,360-pz(cam.z)*zoom,size*zoom,size*zoom);
      if(heng()||place===8)for(const s of plan.stations){
        g.beginPath();g.arc(sx(s.x),sz(s.z),23,0,2*Math.PI);
        g.fillStyle='#253631';g.fill();g.lineWidth=7;g.strokeStyle='#ffdc91';g.stroke();
      }
    }else g.drawImage(layer,0,0);
    g.fillStyle='#fff';g.font='bold '+(big?27:63)+'px sans-serif';g.textAlign='center';
    g.fillText('N',big?656:355,big?66:95);
    if(big){
      if(place===7){
        const bar=100*hengScale();
        g.fillRect(688-bar,648,bar,3);g.font='21px sans-serif';g.fillText('100 m',688-bar/2,631);
      }else if(plan?.bounds){
        const metres=place===8?200:place<2?(lowScale()>30?3:10):40,bar=metres*lowScale();
        g.fillRect(688-bar,648,bar,3);g.font='21px sans-serif';g.fillText(metres+' m',688-bar/2,631);
      }else{
        const metres=Shushan.big?400:100,bar=metres*shushanScale*units();
        g.fillRect(694-bar,665,bar,3);g.font='21px sans-serif';g.fillText(metres+' m',694-bar/2,654);
      }
      labels??=makeLabels();
    }
    Waypoint.draw(g,sx,sz,big,1,big?labels.overlay:null);
    window.PeerDemo?.map(g,sx,sz,big);
    const r=big?1:2.45;
    g.save();g.translate(sx(cam.x),sz(cam.z));g.rotate(cam.yaw);g.scale(r,r);
    g.fillStyle='#ffdf915e';g.beginPath();g.moveTo(0,0);g.arc(0,0,67,-2.18,-.96);g.closePath();g.fill();
    g.lineWidth=4;g.strokeStyle='#142e2a';g.fillStyle='#fff5be';g.lineJoin='round';
    g.beginPath();g.moveTo(0,-21);g.lineTo(13,14);g.lineTo(0,9);g.lineTo(-13,14);g.closePath();g.stroke();g.fill();g.restore();
  }
  function paint(cam,force){
    const nearby=!!window.PeerDemo?.nearby,revision=window.PeerDemo?.revision;
    const x=Math.round(cam.x*4),z=Math.round(cam.z*4),yaw=Math.round(cam.yaw*56);
    const trip=window.FieldDrive?.trip;
    const immediate=force||place!==cam.place||nearby!==last.nearby||trip!==last.trip||last.pin!==Waypoint.revision;
    if(!immediate&&x===last.x&&z===last.z&&yaw===last.yaw&&revision===last.revision)return;
    // About 20 Hz on touch devices. Forced paints and team zoom changes bypass
    // the limit. Only remember drawn positions so the final turn isn't lost.
    const now=performance.now();
    if(!immediate&&touch.matches&&now-last.time<48)return;
    last.x=x;last.z=z;last.yaw=yaw;last.revision=revision;last.nearby=nearby;last.time=now;last.trip=trip;last.pin=Waypoint.revision;
    BirdWalk.visit();
    draw(mini,cam,false);
    const stations=stops(cam.place);
    const dist=s=>Math.hypot(cam.x-s.x,cam.z-s.z);
    const nearest=stations.reduce((best,s,i)=>dist(s)<dist(stations[best])?i:best,0);
    // Show the nearest stop for every map (new far-flung Shushan stops included);
    // keep the old 西脊林道 label on the first stretch of the western ridge.
    const zone=Trail.parks[cam.place]?null:Shushan.zone(cam.x,cam.z);
    const ridge=!Trail.parks[cam.place]&&zone===5&&cam.x<-52&&Math.abs(cam.z)<10;
    const name=ridge?'西脊林道':stations[nearest].name;
    if(force||lastZone!==name)mini.nextElementSibling.textContent=name;
    lastZone=name;
  }
  // Coordinates are always fractions of the original north-up chart,
  // independent of screen orientation, drag offset and live zoom.
  function pick(u,v,tolerance,targets=labels?.boxes){
    if(cam.place===6)return Ferry.pick(u,v,tolerance);
    const x=u*size,z=v*size;
    let nearest=null,named=null,best=tolerance;
    if(tolerance)for(const b of targets){
      const d=Math.hypot(b.x-x,b.y-z);
      if(d<best){nearest=b.s;best=d}
      if(Math.abs(b.tx-x)<=b.w+(b.pad??3)&&Math.abs(b.ty-z)<=(b.height??15))named=b.s;
    }
    // A dot always wins over the edge of another station's label.
    if(named&&(!nearest||best>10))return Waypoint.mark(named);
    if(nearest)return Waypoint.mark(nearest);
    return Waypoint.pin((x-px(0))/(px(1)-px(0)),(z-pz(0))/(pz(1)-pz(0)));
  }
  function open(cam){
    const plan=Trail.parks[cam.place],stations=stops(cam.place);
    const joined=typeof ShuRegion!=='undefined'&&ShuRegion.enabled();
    const title=(plan?.title||(Shushan.v5?'大蜀山 5.0':'大蜀山'))+' · 选站';
    panel(title,'点地名或地图选位置',
      '<div class="trailPlan"><canvas id="parkPlan" width="720" height="720" role="img" aria-label="'+title+'，北朝上，箭头为当前位置"></canvas>'+
      '<div class="stopPicker">'+(joined?'<button type="button" id="regionStops">山湖总览 · 去'+ShuRegion.title(ShuRegion.other())+' →</button>':'')+
      '<input id="findStop" type="search" placeholder="搜索站名" aria-label="搜索站名" autocomplete="off">'+
      '<div class="stationList">'+
      (cam.place===7&&Math.hypot(cam.x-24,cam.z+4)<55?
        '<button id="openSill"><strong>小坝放水</strong><small>约 10 秒</small></button>':'')+
      stations.map((s,i)=>{
        const d=Math.round(Math.hypot(s.x-cam.x,s.z-cam.z)/units());
        return '<button data-stop="'+i+'" title="'+(cam.place===5?s.night:s.day)+'"><strong>'+s.name+'</strong><small>'+d+' m</small></button>';
      }).join('')+'</div><p id="noStops" hidden>没找到这个站点</p></div></div>','parkMenu');
    const canvas=$('parkPlan'),buttons=[...dialog.querySelectorAll('[data-stop]')];
    const release=dialog.querySelector('#openSill');
    if(release)release.onclick=()=>{
      dialog.close();World.releaseWater(clock);
      toast('小坝正在放水 · 看坝脚的乱石浅滩',2000);
    };
    if(joined)$('regionStops').onclick=async e=>{
      const button=e.currentTarget;
      button.disabled=true;
      try{
        await ShuRegion.connect();
        if(dialog.open&&button.isConnected&&ShuRegion.enabled())districtPicker(cam);
      }catch{toast('暂未载入相邻区域，请稍后重试')}
      finally{button.disabled=false}
    };
    let highlighted;
    function preview(station){
      highlighted=station;
      draw(canvas,cam,true);
      if(!station)return;
      const g=canvas.getContext('2d');
      g.beginPath();g.arc(px(station.x),pz(station.z),21,0,Math.PI*2);
      g.lineWidth=11;g.strokeStyle='#11271d';g.stroke();
      g.lineWidth=6;g.strokeStyle='#ffe47c';g.stroke();
    }
    preview();
    canvas.addEventListener('presence',()=>preview(highlighted));
    canvas.onclick=e=>{
      if(pick(e.offsetX/canvas.clientWidth,e.offsetY/canvas.clientHeight,23))confirmSelection();
    };
    buttons.forEach((el,i)=>{
      el.onclick=()=>{if(Waypoint.mark(stations[i]))confirmSelection()};
      el.onpointerenter=el.onfocus=()=>preview(stations[i]);
    });
    $('findStop').oninput=e=>{
      const q=e.target.value.trim();
      if(release)release.hidden=!!q;
      buttons.forEach((el,i)=>el.hidden=!stations[i].name.includes(q));
      const matches=buttons.filter(el=>!el.hidden);
      $('noStops').hidden=!!matches.length;
      preview(matches.length===1?stations[matches[0].dataset.stop]:null);
    };
  }
  function districtPicker(cam){
    const list=[];
    for(const site of [ShuRegion.other(),cam.place]){
      ShuRegion.stations(site).forEach((point,i)=>list.push({site,i,point}));
    }
    panel('超级大蜀山','选站后可经南门沿路骑行',
      '<div class="trailPlan"><canvas id="parkPlan" width="720" height="720" aria-label="山湖总览，北朝上"></canvas>'+
      '<div class="stopPicker"><button id="regionStops">← 返回'+ShuRegion.title(cam.place)+'地图</button>'+
      '<input id="findStop" type="search" placeholder="搜索两区站名" aria-label="搜索两区站名" autocomplete="off">'+
      '<div class="stationList">'+list.map(({site,i,point})=>'<button data-region="'+site+'" data-stop="'+i+'"><strong>'+
        point.name+'</strong><small>'+ShuRegion.title(site)+'</small></button>').join('')+
      '</div><p id="noStops" hidden>没找到这个站点</p></div></div>','parkMenu');
    const canvas=$('parkPlan'),buttons=[...dialog.querySelectorAll('[data-region]')];
    const hits=ShuRegion.overview(canvas);
    function choose({site,i}){
      if(Waypoint.mark(ShuRegion.remote(site,i)))confirmSelection();
    }
    $('regionStops').onclick=()=>open(cam);
    canvas.onclick=e=>{
      const x=e.offsetX*720/canvas.clientWidth,z=e.offsetY*720/canvas.clientHeight;
      const gap=p=>Math.hypot(p.x-x,p.z-z);
      const near=hits.reduce((a,b)=>gap(a)<gap(b)?a:b);
      if(gap(near)<=22)choose(near);
    };
    buttons.forEach((el,k)=>{
      el.onclick=()=>choose(list[k]);
      el.onpointerenter=el.onfocus=()=>ShuRegion.overview(canvas,list[k]);
    });
    $('findStop').oninput=e=>{
      const q=e.target.value.trim();
      let n=0,first;
      buttons.forEach((el,k)=>{
        el.hidden=!(ShuRegion.title(list[k].site)+list[k].point.name).includes(q);
        if(!el.hidden){n++;first=list[k]}
      });
      $('noStops').hidden=!!n;
      ShuRegion.overview(canvas,n===1?first:null);
    };
  }
  // The chart and the field share one waypoint. Choosing a place only marks
  // it. The two travel controls stay beside the map until a choice is made.
  let sheet,showMap,closeMap;
  const trigger=mini.parentElement;
  function confirmSelection(){
    dialog.close();
    if(Waypoint.goal&&!LiveRoom.self)showMap();
  }
  function connect(details){
    sheet=document.createElement('section');
    sheet.id='walkMap';sheet.hidden=true;sheet.setAttribute('aria-label','实时地图');
    sheet.innerHTML='<div class="mapSurface">'+
      '<canvas id="walkChart" width="720" height="720" aria-label="点选目的地，长按放大微调，放大地图后拖动浏览"></canvas>'+
      '<canvas id="mapLoupe" width="256" height="256" hidden aria-hidden="true"></canvas>'+
      '<span class="mapScale"></span></div>'+
      '<div class="mapRail"><div class="mapTools">'+
      '<button id="mapSize" title="展开大地图" aria-label="展开大地图" aria-pressed="false">'+icon('open')+'</button>'+
      '<button id="mapStops" aria-haspopup="dialog">选站</button>'+
      '<button id="mapClose" aria-label="收起地图">'+icon('close')+'</button></div>'+
      '<div id="mapChoice"><div class="pinHint">'+icon('pin')+'<strong>点地图选目的地</strong>'+
      '<span>长按放大，拖动微调</span><small></small><button id="mapRegion" hidden></button></div></div>'+
      '<div class="mapTools"><button id="mapOut" aria-label="缩小">'+icon('minus')+'</button>'+
      '<button id="mapFollow" title="回到我的位置" aria-label="回到我的位置">'+icon('focus')+'</button>'+
      '<button id="mapIn" aria-label="放大">'+icon('plus')+'</button></div></div>';
    camera.append(sheet);
    trigger.setAttribute('aria-expanded','false');
    trigger.setAttribute('aria-controls','walkMap');
    trigger.onclick=()=>sheet.hidden?show():close();
    showMap=show;closeMap=close;
    const hud=$('waypoint'),anchor=hud.nextElementSibling,choice=$('mapChoice');
    // A second thumb does not reliably generate a click while the joystick
    // owns the primary touch. Activate on release and ignore a duplicate click.
    for(const button of [trigger,...sheet.querySelectorAll('button'),...hud.querySelectorAll('button')]){
      let second=null;
      button.addEventListener('pointerdown',e=>{
        second=e.pointerType==='touch'&&!e.isPrimary?e.pointerId:null;
      });
      button.addEventListener('pointerup',e=>{
        if(second!==e.pointerId)return;
        if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))button.click();
      });
      button.addEventListener('click',e=>{
        if(second!==null&&e.isTrusted&&e.detail)e.stopImmediatePropagation();
      },true);
    }
    const chart=$('walkChart'),g=chart.getContext('2d'),lens=$('mapLoupe');
    const source=document.createElement('canvas');
    source.width=source.height=size;
    const levels=[1,1.5,2.25,3.5,5,7,10];
    const mountain=()=>[4,5].includes(cam.place)&&Shushan.big;
    const detailMap=()=>mountain()||cam.place===7||cam.place===8;
    const maxLevel=()=>detailMap()?levels.length-1:3;
    let factor=1,pinch=null,targets,cacheKey='';
    const major=[22,23,24,29,36,5,1,21,2,25,7,30,8,0,13];
    // Cache only the visible square. Text stays screen-sized even at 10x.
    // Keep the hit rectangles in original map space, shared with long-press.
    function detailLayer(x,z){
      const width=chart.clientWidth||360;
      const key=[x,z,factor,width,place,Waypoint.revision].join('/');
      if(key===cacheKey)return;
      cacheKey=key;
      const c=source.getContext('2d'),left=size*(.5-x*factor),top=size*(.5-z*factor);
      c.setTransform(factor,0,0,factor,left,top);
      if(factor===1)c.drawImage(layer,0,0);
      else if(heng()||place===8)lowland(Trail.parks[place],c,factor);
      else massif(c,factor);
      c.setTransform(1,0,0,1,0,0);
      const font=clamp(12*size/width,17,30);
      c.font='bold '+font+'px sans-serif';c.textBaseline='middle';c.textAlign='center';
      const sites=stops(place);
      const overview=place===8?[0,1,2,3,4,5,7,8,10,11,12,14]:heng()?hengMajor:major;
      const dots=sites.map((s,i)=>({s,i,x:px(s.x),y:pz(s.z)}));
      if(heng())canalDots(c,dots,factor,left,top);
      targets=dots.map(d=>({...d,tx:Infinity,ty:Infinity,w:0}));
      const used=[],priority=[sites.indexOf(Waypoint.goal),...overview,...dots.keys()];
      for(const i of new Set(priority)){
        if(!dots[i]||factor<1.42&&!overview.includes(i)&&dots[i].s!==Waypoint.goal)continue;
        const d=dots[i],a=left+d.x*factor,b=top+d.y*factor;
        if(a<0||b<0||a>size||b>size)continue;
        const name=d.s.name,w=c.measureText(name).width/2,h=font*.72;
        const shifts=[[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,1],[1,1],[-1,-1],[0,-2],[0,2]];
        if(place===8&&factor===1){
          // Prefer labels outside the circuit so they do not conceal the bridges.
          const [dx,dy]=d.s.offset;
          const ty=i===4?73+h:i===5?83+3*h:b+dy-8;
          shifts.unshift([i===4?(w+109)/(w+12):dx/(w+12),(ty-b)/(h+10)]);
        }
        for(const [u,v] of shifts){
          const tx=a+u*(w+12),ty=b+v*(h+10);
          if((heng()||place===8)&&ty-h<70)continue;
          if(tx<w+6||tx>size-w-6||ty<h+6||ty>size-h-6||tx+w>size-148&&ty+h>size-64||tx+w>size-58&&ty-h<56)continue;
          if(used.some(p=>Math.abs(p.tx-tx)<p.w+w+10&&Math.abs(p.ty-ty)<2*h+6))continue;
          if(dots.some(p=>Math.abs(left+p.x*factor-tx)<w+7&&Math.abs(top+p.y*factor-ty)<h+6))continue;
          used.push({tx,ty,w,name,a,b});
          Object.assign(targets[i],{tx:(tx-left)/factor,ty:(ty-top)/factor,w:w/factor,pad:4/factor,height:h/factor});
          break;
        }
      }
      c.lineJoin='round';
      for(const {tx,ty,w,a,b} of used){
        c.strokeStyle='#ffeeae';c.lineWidth=1.7;
        c.beginPath();c.moveTo(a,b);c.lineTo(clamp(a,tx-w+2,tx+w-2),ty);c.stroke();
      }
      if(place===8)lakeDots(c,dots,factor,left,top);
      c.strokeStyle='#102c25';c.lineWidth=6;c.fillStyle='#fff2c4';
      for(const {tx,ty,name} of used){c.strokeText(name,tx,ty);c.fillText(name,tx,ty)}
    }
    function drawDetail(x,z){
      detailLayer(x,z);
      g.drawImage(source,0,0);
      const sx=u=>360+(px(u)-x*size)*factor,sz=v=>360+(pz(v)-z*size)*factor;
      Waypoint.draw(g,sx,sz,true,1,null);
      window.PeerDemo?.map(g,sx,sz,true);
      g.save();g.translate(sx(cam.x),sz(cam.z));g.rotate(cam.yaw);
      g.fillStyle='#ffed97';g.strokeStyle='#10271d';g.lineWidth=4;
      g.beginPath();g.moveTo(0,-18);g.lineTo(12,12);g.lineTo(0,7);g.lineTo(-12,12);g.closePath();g.stroke();g.fill();g.restore();
      const scale=(place===8?lowScale():heng()?hengScale():shushanScale*units())*factor;
      const metres=[500,250,200,100,50,25,20,10].find(m=>m*scale<125),bar=metres*scale;
      g.fillStyle='#0e261edb';g.fillRect(574,656,146,64);g.fillRect(662,0,58,56);
      g.fillStyle='#ffefc0';g.font='bold 23px sans-serif';g.textAlign='center';
      g.fillText('N',691,37);g.fillText(metres+' m',647,686);g.fillRect(647-bar/2,698,bar,3);
      if(factor>1){
        g.fillStyle='#0e261edb';g.fillRect(0,669,92,51);
        g.fillStyle='#ffefc0';g.fillText(+factor.toFixed(1)+'×',46,703);
      }
    }
    let level=0,drag=null,centre=null,frame=0,then=0,view=null;
    let joined=false,request=null,glide=null,credit='';
    const switcher=$('mapRegion');
    const canJoin=()=>typeof ShuRegion!=='undefined'&&ShuRegion.enabled();
    function syncRegion(){
      const yes=canJoin(),hint=choice.querySelector('.pinHint');
      switcher.hidden=!yes;
      sheet.querySelector('.mapScale').textContent=joined?'山湖全图 · © OpenStreetMap contributors':credit;
      if(!yes)return;
      const name=ShuRegion.title(ShuRegion.other());
      switcher.disabled=!!request;
      switcher.textContent=request?'正在连接…':joined?'回到我的位置':'查看'+name+(cam.place===8?' ↗':' ↙');
      hint.querySelector('strong').textContent=joined?'山湖全图':'点地图选目的地';
      hint.querySelector('span').textContent=joined?'点选站点或长按标记':'上下拖动 · 双指缩放';
      hint.querySelector('small').textContent=joined?'可经南门跨区导航':'大蜀山与北雁湖相连';
      sheet.classList.toggle('regionOpen',joined);
    }
    // Convert a local viewport into the shared survey without changing the
    // photographed scene or requiring a second GPU context. A stale network
    // response must never reopen a closed map or steal the next gesture.
    async function linkMap(gesture){
      if(!canJoin()||joined||request)return;
      const stamp=request={place:cam.place};
      syncRegion();
      try{
        await ShuRegion.connect();
        if(request!==stamp||sheet.hidden||!canJoin()||cam.place!==stamp.place||pinch)return;
        const kx=px(1)-px(0),kz=pz(1)-pz(0);
        joined=true;cacheKey='';targets=null;
        if(gesture){
          const [cx,cz]=gesture.view;
          const point={x:(cx*size-px(0))/kx,z:(cz*size-pz(0))/kz};
          const origin=ShuRegion.uv(...ShuRegion.coord(cam.place,point));
          factor=clamp(factor*kx*units()*ShuRegion.extent/size,1,levels[maxLevel()]);
          gesture.view=origin;
          panTo(gesture);
          if(gesture.released)finishPan(gesture);
        }else{
          cancel();factor=1;centre=[.5,.5];
        }
        syncZoom();drawLive();
      }catch(e){
        if(request===stamp){
          joined=false;centre=null;factor=1;cacheKey='';syncZoom();drawLive();
          toast('暂时无法连接两地，仍可使用当前地图');
        }
      }finally{
        if(request===stamp){request=null;syncRegion()}
      }
    }
    function panTo(gesture){
      const {point,start,width,view}=gesture,k=1/(width*factor);
      centre=[view[0]-(point.x-start.x)*k,view[1]-(point.y-start.y)*k];
      $('mapFollow').classList.remove('following');
    }
    // The mountain is north-east of the lake. One deliberate vertical
    // sweep in the overview should reach it even on a narrow phone. Slow
    // drags, diagonal gestures and close zooms keep exact finger tracking.
    function finishPan(gesture){
      const {start,point,width}=gesture,dx=point.x-start.x,dy=point.y-start.y;
      if(!joined||factor>3.1||Math.abs(dy)<width*.36||Math.abs(dx)>.36*Math.abs(dy)||
          performance.now()-gesture.began>750)return;
      const north=dy>0;
      glide={time:performance.now(),from:view||centre,zoom:factor,
        to:north?ShuRegion.uv(1670,-2960):ShuRegion.uv(0,-50),end:north?1.34:2.64};
      if(matchMedia('(prefers-reduced-motion: reduce)').matches){
        centre=glide.to;factor=glide.end;glide=null;syncZoom();
      }
    }
    function localMap(){
      request=null;joined=false;centre=null;cacheKey='';cancel();
      syncRegion();zoom(1);
    }
    switcher.onclick=()=>joined?localMap():linkMap(null);
    function drawLive(){
      if(joined){
        if(!canJoin()){localMap();return}
        const margin=.31/factor;
        view=centre.map(n=>clamp(n,margin,1-margin));
        const width=chart.clientWidth||360;
        const key=['region',...view,factor,width,Waypoint.revision].join('/');
        if(cacheKey!==key){
          targets=ShuRegion.chart(source,width,view,factor);
          cacheKey=key;
        }
        g.drawImage(source,0,0);
        ShuRegion.live(g,view,factor);
        return;
      }
      const island=cam.place===6;
      let here;
      if(island)here=Ferry.overview(source);
      else{if(!detailMap()||place!==cam.place||!layer||approach!==extended(cam))draw(source,cam,true);here=[px(cam.x)/size,pz(cam.z)/size]}
      const span=1/factor,bound=n=>clamp(n,span/2,1-span/2);
      // Do not let follow mode move a point out from under a held finger.
      const [x,z]=drag&&!drag.pan?drag.view:(centre||here).map(bound);
      view=[x,z];
      if(detailMap()){drawDetail(x,z);return}
      targets=null;cacheKey='';
      g.drawImage(source,(x-span/2)*size,(z-span/2)*size,span*size,span*size,0,0,size,size);
    }
    function tick(now){
      if(!ready||travel||hold||dialog.open||Scouting.active||document.hidden){close();return}
      if(glide){
        const t=clamp((now-glide.time)/320,0,1),f=t*t*(3-2*t);
        centre=glide.from.map((v,i)=>v+(glide.to[i]-v)*f);
        factor=glide.zoom+(glide.end-glide.zoom)*f;
        if(t===1)glide=null;
        syncZoom();
      }
      if(now-then>=50){drawLive();then=now}
      frame=requestAnimationFrame(tick);
    }
    function cancel(){
      if(drag)clearTimeout(drag.timer);
      drag=null;pinch=null;glide=null;lens.hidden=true;cacheKey="";
    }
    function zoom(next){
      cancel();
      factor=levels[clamp(next,0,maxLevel())];
      syncZoom();drawLive();
    }
    function syncZoom(){
      level=0;while(level<maxLevel()&&levels[level+1]<=factor)level++;
      if(factor===1)centre=joined?[.5,.5]:null;
      $('mapIn').disabled=factor>=levels[maxLevel()];
      $('mapOut').disabled=factor<=1&&(joined||!canJoin());
      $('mapFollow').classList.toggle('following',!centre);
      chart.dataset.zoom=String(+factor.toFixed(2));
      $('mapFollow').title='回到我的位置 · '+chart.dataset.zoom+'×';
    }
    function stepZoom(direction){
      if(direction<0&&factor<=1&&!joined&&canJoin()){linkMap(null);return}
      const next=direction>0?level+1:factor===levels[level]?level-1:level;
      zoom(next);
    }
    // Input, magnification and release all use the same north-up coordinates,
    // including when CSS rotates the entire playfield on a portrait phone.
    function locate(p){
      const {origin,width,view}=drag;
      const x=p.x-origin.x,y=p.y-origin.y,k=1/(width*factor);
      return {x,y,k,u:view[0]+(x-width/2)*k,v:view[1]+(y-width/2)*k};
    }
    function magnify(){
      const {width,point}=drag,{x,y,k,u,v}=locate(point);
      lens.hidden=false;
      const d=lens.offsetWidth,w=lens.width,span=d*k*size/2.6;
      lens.style.left=clamp(x-d/2,3,width-d-3)+'px';
      lens.style.top=clamp(y>d+20?y-d-20:y+22,3,width-d-3)+'px';
      const c=lens.getContext('2d');
      c.fillStyle='#112c23';c.fillRect(0,0,w,w);
      // Read the original chart, not the scaled screen. No new scene render.
      if(joined){
        const square=span*factor;
        c.drawImage(source,x*size/width-square/2,y*size/width-square/2,square,square,0,0,w,w);
      }else c.drawImage(cam.place===6?source:layer,u*size-span/2,v*size-span/2,span,span,0,0,w,w);
      c.beginPath();c.arc(w/2,w/2,15,0,Math.PI*2);
      c.lineWidth=10;c.strokeStyle='#11251e';c.stroke();
      c.lineWidth=5;c.strokeStyle='#ffdf78';c.stroke();
      c.fillStyle='#fff';c.fillRect(w/2-3,w/2-3,6,6);
    }
    chart.oncontextmenu=e=>e.preventDefault();
    chart.onpointerdown=e=>{
      if(e.button||pinch)return;
      if(glide){glide=null;drawLive()}
      if(drag){
        if(drag.id===e.pointerId)return;
        e.preventDefault();chart.setPointerCapture(e.pointerId);
        clearTimeout(drag.timer);lens.hidden=true;
        if(drag.pan)drag.view=view;
        const a=drag.point,b=position(e),m=locate({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
        pinch={a,b,second:e.pointerId,dist:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y)),scale:factor,u:m.u,v:m.v};
        drag.pan=true;return;
      }
      e.preventDefault();chart.setPointerCapture(e.pointerId);
      const r=chart.getBoundingClientRect(),point=position(e),width=chart.clientWidth;
      const mid=position({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
      drag={start:point,point,id:e.pointerId,view,width,began:performance.now(),origin:{x:mid.x-width/2,y:mid.y-width/2}};
      if(!cam.aboard)drag.timer=setTimeout(magnify,250);
    };
    chart.onpointermove=e=>{
      if(pinch){
        if(drag.id===e.pointerId)pinch.a=position(e);
        else if(pinch.second===e.pointerId)pinch.b=position(e);
        else return;
        const {a,b,scale,dist,u,v}=pinch,{origin,width}=drag;
        factor=clamp(scale*Math.hypot(a.x-b.x,a.y-b.y)/dist,1,levels[maxLevel()]);
        centre=[u-((a.x+b.x)/2-origin.x-width/2)/(width*factor),v-((a.y+b.y)/2-origin.y-width/2)/(width*factor)];
        syncZoom();return;
      }
      if(drag?.id!==e.pointerId)return;
      const p=drag.point=position(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y;
      if(!lens.hidden){magnify();return}
      if(!drag.pan&&Math.hypot(dx,dy)<8)return;
      clearTimeout(drag.timer);
      if(factor===1&&!cam.aboard&&!joined&&!canJoin()){magnify();return}
      drag.pan=true;
      panTo(drag);
      if(!joined&&canJoin()&&(factor===1||centre.some(n=>n<.45/factor||n>1-.45/factor)))linkMap(drag);
    };
    chart.onpointerup=e=>{
      if(pinch&&(drag.id===e.pointerId||pinch.second===e.pointerId)){
        cancel();drawLive();return;
      }
      if(drag?.id!==e.pointerId)return;
      const gesture=drag,{width,pan}=drag,{x,y,k,u,v}=locate(position(e)),precise=!lens.hidden;
      cancel();
      if(pan){gesture.released=true;drawLive();finishPan(gesture);return}
      if(x<0||y<0||x>width||y>width)return;
      if(cam.aboard)zoom((level+1)%(maxLevel()+1));
      else{
        hideTips();
        if(joined){
          if(ShuRegion.markSheet(u,v,targets,precise?0:Math.min(.036,12*k)))drawLive();
        }else if(pick(u,v,precise?0:Math.min(23,9*size*k),targets||labels?.boxes))drawLive();
      }
    };
    chart.onlostpointercapture=chart.onpointercancel=e=>{if(drag?.id===e.pointerId||pinch?.second===e.pointerId)cancel()};
    window.addEventListener('resize',cancel);
    window.addEventListener('blur',cancel);
    $('mapIn').onclick=()=>stepZoom(1);
    $('mapOut').onclick=()=>stepZoom(-1);
    chart.onwheel=e=>{
      if(!e.deltaY||drag)return;
      glide=null;
      e.preventDefault();
      const r=chart.getBoundingClientRect(),p=position(e),mid=position({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
      const next=clamp(factor*Math.exp(-e.deltaY*.002),1,levels[maxLevel()]);
      const delta=(1/factor-1/next)/chart.clientWidth;
      centre=[view[0]+(p.x-mid.x)*delta,view[1]+(p.y-mid.y)*delta];
      factor=next;syncZoom();drawLive();
    };
    $('mapFollow').onclick=()=>{
      if(joined||request){localMap();return}
      centre=null;cancel();if(factor===1)factor=1.5;syncZoom();drawLive();
    };
    $('mapClose').onclick=close;
    $('mapSize').onclick=()=>{
      cancel();
      const big=sheet.classList.toggle('large');
      const b=$('mapSize');
      b.setAttribute('aria-pressed',String(big));
      b.title=big?'恢复地图大小':'展开大地图';
      b.setAttribute('aria-label',b.title);
      b.innerHTML=icon(big?'shrink':'open');drawLive();
    };
    $('mapStops').onclick=()=>{close();details()};
    function close(){
      if(sheet.hidden)return;
      cancelAnimationFrame(frame);cancel();sheet.hidden=true;
      request=null;joined=false;sheet.classList.remove('regionOpen');
      camera.insertBefore(hud,anchor);
      trigger.setAttribute('aria-expanded','false');
      camera.classList.remove('readingMap');
    }
    function show(){
      if(!sheet.hidden)return;
      if(cam.bio){toast('收回设备后可使用地图导航');return}
      if(!ready||travel||hold||dialog.open||Scouting.active)return;
      exitRoam();hideTips();sheet.hidden=false;camera.classList.add('readingMap');
      trigger.setAttribute('aria-expanded','true');
      choice.prepend(hud);
      const hint=choice.querySelector('.pinHint');
      hint.querySelector('strong').textContent=cam.aboard?'游船航线':'点地图选目的地';
      hint.querySelector('span').textContent=cam.aboard?'点地图放大查看':'双指缩放 · 长按精调';
      hint.querySelector('small').textContent=cam.aboard?'':LiveRoom.self?'跟着箭头自己走':cam.ride?.kind==='wrc'?'可开启赛车导航':'可坐观光车或沿路骑行';
      credit=cam.place===8?'北雁湖 · © OpenStreetMap contributors · ODbL':cam.place===7?'横排头 · © OpenStreetMap contributors · ODbL':
        cam.place===6?'岛区 · © OpenStreetMap contributors':
        [4,5].includes(cam.place)&&Shushan.v5?'大蜀山 · © OpenStreetMap contributors':'游戏内尺度改编 · 非现实等比';
      $('mapStops').textContent=cam.aboard?'航线':'选站';
      syncRegion();centre=null;zoom(0);then=performance.now();
      frame=requestAnimationFrame(tick);
    }
    window.addEventListener('keydown',e=>{
      if(!sheet.hidden&&e.key==='Escape'){e.stopImmediatePropagation();close()}
    },true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
  }
  return {open,paint,hint,px,pz,connect,confirmSelection,
    close(){closeMap?.()},
    get visible(){return !!sheet&&!sheet.hidden}};
})();
