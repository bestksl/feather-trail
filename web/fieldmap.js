// North-up game map with optional in-game team positions. No coordinates
// of real wildlife or wildlife locations are used here.
const FieldMap=(()=>{
  const mini=document.querySelector('#minimap canvas'),size=720;
  const touch=matchMedia('(pointer:coarse)');
  const last={x:null,z:null,yaw:null,revision:null,nearby:null,time:-Infinity};
  let layer=null,lastZone=-1,westEdge=null;
  function hint(code){
    const owl=Wildlife.owlStop(code);
    if(owl!=null)return Shushan.stations[owl].name+' · 深林横枝';
    if(code===4)return '入口 · 路肩 · 桃花岛';
    if(code===0||code===178)return '桃花岛 · 蜀峰湾水岸';
    if(code===245)return '湖岸南侧 · 芦苇丛';
    if(code===3||code===224)return '环山路入口 · 左侧树梢';
    if(code===160)return '蜀峰湾 · 南湖栈桥';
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
  let place=-1;
  let shushanLeft,shushanTop,shushanScale;
  // Fit both banks on the same chart without distorting the river.
  const hengScale=()=>size/Math.max(Heng.bounds.x1-Heng.bounds.x0,Heng.bounds.z1-Heng.bounds.z0);
  const hengLeft=()=>(Heng.bounds.x0+Heng.bounds.x1-size/hengScale())/2;
  const hengTop=()=>(Heng.bounds.z0+Heng.bounds.z1-size/hengScale())/2;
  const heng=()=>place===7;
  const bounds=()=>{const p=Trail.parks[place];if(!p)return null;return p.bounds||{x0:-72,z0:(p.cz||0)-72,x1:72,z1:(p.cz||0)+72}};
  const lowScale=()=>{const b=bounds();return b?Math.min(size/(b.x1-b.x0),size/(b.z1-b.z0)):5};
  const lowOff=()=>{const b=bounds(),s=lowScale();return [(size-(b.x1-b.x0)*s)/2,(size-(b.z1-b.z0)*s)/2]};
  const left=()=>heng()?hengLeft():bounds()?bounds().x0:shushanLeft;
  const top=()=>heng()?hengTop():bounds()?bounds().z0:shushanTop;
  const px=x=>heng()?(x-hengLeft())*hengScale():bounds()?lowOff()[0]+(x-left())*lowScale():(x-shushanLeft)*shushanScale;
  const pz=z=>heng()?(z-hengTop())*hengScale():bounds()?lowOff()[1]+(z-top())*lowScale():(z-shushanTop)*shushanScale;
  const stops=id=>Trail.parks[id]?.stations||
    (Shushan.westBound()===-64?Shushan.stations.slice(0,20):Shushan.stations);
  function lowland(plan){
    layer=document.createElement('canvas');layer.width=layer.height=size;
    const g=layer.getContext('2d'),lake=place===3,marsh=place===2,sc=lowScale(),b=bounds();
    g.fillStyle=lake?'#61442e':'#344c32';g.fillRect(0,0,size,size);
    let seed=981;
    const rnd=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
    const line=(points,w,color)=>{
      g.beginPath();for(const [x,z] of points)g.lineTo(px(x),pz(z));
      g.lineWidth=w;g.strokeStyle=color;g.stroke();
    };
    const route=points=>{line(points,place===7?12:sc*2.65,'#392917');line(points,place===7?7:sc*1.55,'#e4c38b')};
    const samples=(a,b,f)=>Array.from({length:Math.ceil(b-a)+1},(_,i)=>f(a+i));
    const lakeBlue='#285968';
    if(place===7)Heng.chart({g,line,route,samples,px,pz});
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
        route(samples(-21,21,z=>[Trail.path(z),z]));
        for(const z of Trail.bridges)route([[Trail.shore(z)-1.55,z],[Trail.far(z,place)+1.55,z]]);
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
      g.beginPath();g.ellipse(px(Trail.lake3.x),pz(Trail.lake3.z),Trail.lake3.rx*sc,Trail.lake3.rz*sc,0,0,Math.PI*2);
      g.fillStyle=lakeBlue;g.fill();
      for(let i=0;i<36;i++){
        const a=rnd()*6.283,k=.2+rnd()*.6;g.fillStyle='#9bded637';
        g.fillRect(px(Trail.lake3.x+Math.cos(a)*Trail.lake3.rx*k),pz(Trail.lake3.z+Math.sin(a)*Trail.lake3.rz*k),6+rnd()*20,2);
      }
      for(const f of [Trail.lakeRoad,Trail.parkRoad,Trail.inland])route(samples(-128,128,x=>[x,f(x)]));
      for(const s of [-1,1]){
        route(samples(10,192,z=>[s*Trail.avenue(z),z]));
        route([[26*s,10],[26*s,104]]);
        route([[48*s,10],[48*s,-17]]);
        g.fillStyle='#e9a66b';g.fillRect(px(s*48)-18,pz(-18),36,30);
      }
      route([[0,20],[0,116]]);route([[0,167.5],[0,192]]);
      for(const pts of Trail.outerPaths3)route(pts);
      route(samples(104,192,z=>[Trail.redTrail(z),z]));
      // 镜秋湖环湖步道与荷风栈道
      g.beginPath();g.ellipse(px(Trail.lake3.x),pz(Trail.lake3.z),Trail.lake3.rx*1.12*sc,Trail.lake3.rz*1.12*sc,0,0,Math.PI*2);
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
      g.beginPath();g.ellipse(px(Trail.lake2.x),pz(Trail.lake2.z),Trail.lake2.rx*sc,Trail.lake2.rz*sc,0,0,Math.PI*2);g.fill();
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
      g.beginPath();g.ellipse(px(Trail.lake2.x),pz(Trail.lake2.z),Trail.lake2.rx*1.1*sc,Trail.lake2.rz*1.1*sc,0,0,Math.PI*2);
      g.lineWidth=sc*2.5;g.strokeStyle='#392917';g.stroke();
      g.lineWidth=sc*1.5;g.strokeStyle='#e4c38b';g.stroke();
      route([[0,100.2],[0,114.6]]);
      g.fillStyle='#e9a66b';g.fillRect(px(0)-7,pz(100.2),14,(114.6-100.2)*sc);
      for(const z of Trail.bridgesAt(2)){
        route([[-49,z],[z===-5?21.4:49,z]]);
        line([[Trail.shore(z)-1,z],[Trail.far(z,2)+1,z]],Math.max(5,sc*2.1),'#ff944d');
      }
      for(const z of Trail.outerBridges)line([[Trail.shore(z)-1,z],[Trail.far(z,2)+1,z]],Math.max(5,sc*2.1),'#ff944d');
    }
    g.strokeStyle='#fff5c580';g.lineWidth=2;g.setLineDash([7,7]);
    if(place===7){const hb=Heng.bounds;g.strokeRect(px(hb.x0),pz(hb.z0),(hb.x1-hb.x0)*hengScale(),(hb.z1-hb.z0)*hengScale())}
    else g.strokeRect(px(b.x0),pz(b.z0),(b.x1-b.x0)*sc,(b.z1-b.z0)*sc);
    g.setLineDash([]);
    if(place!==7)for(const s of plan.stations){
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
  function massif(g){
    const S=Shushan;
    const wash=g.createRadialGradient(px(-48),pz(0),0,px(-48),pz(0),355);
    wash.addColorStop(0,'#968f56');wash.addColorStop(.5,'#426a42');wash.addColorStop(1,'#183e34');
    g.fillStyle=wash;g.fillRect(0,0,size,size);
    contours(g);
    g.lineJoin=g.lineCap='round';
    function line(points){
      g.beginPath();for(const [x,z] of points)g.lineTo(px(x),pz(z));
    }
    for(const {x,z,rx,rz} of S.lakes){
      g.beginPath();g.ellipse(px(x),pz(z),rx*shushanScale,rz*shushanScale,0,0,Math.PI*2);
      g.fillStyle='#286c80';g.fill();g.strokeStyle='#76aba8';g.lineWidth=2;g.stroke();
    }
    for(const {points,land} of WestPark.shorelines){
      line(points.map(([x,z])=>[x+S.wx,z+S.wz]));g.fillStyle=land?'#73965e':'#3894a6';g.fill();
    }
    Foothills.chart(g,px,pz,shushanScale);
    for(const shadow of [true,false])for(const {points,width,kind} of S.roads){
      line(points);g.strokeStyle=shadow?'#223525':kind==='avenue'?'#e9e5d6':width>=4?'#e7c389':'#bcc999';
      g.lineWidth=(kind==='avenue'?4:width*.69)+(shadow?2:0);g.stroke();
    }
    const [gx,gz]=S.axis(0,0);
    g.save();g.translate(px(gx),pz(gz));g.rotate(-S.bearing);
    KaifuPark.chart(g,shushanScale);
    g.restore();
    for(const {x,z} of S.stations){
      g.beginPath();g.arc(px(x),pz(z),4.4,0,Math.PI*2);
      g.fillStyle='#ffdb83';g.fill();g.strokeStyle='#122e22';g.lineWidth=2;g.stroke();
    }
  }
  function relief(){
    shushanScale=Shushan.big?size/3720:1.125;
    shushanLeft=Shushan.big?-1980:Shushan.westEdge-10;
    shushanTop=Shushan.big?-1860:-310;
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
  function makeLabels(){
    const overlay=document.createElement('canvas');
    overlay.width=overlay.height=size;
    const g=overlay.getContext('2d');
    g.font=!Trail.parks[place]&&Shushan.big?'bold 17px sans-serif':'bold 23px sans-serif';g.textAlign='center';g.textBaseline='middle';
    const dots=stops(place).map((s,i)=>({s,x:px(s.x),y:pz(s.z),shift:s.offset||offsets[i]}));
    const boxes=[];
    for(const {s,x,y,shift:[dx,dy]} of dots){
      const w=g.measureText(s.name).width/2;
      let best=Infinity,box;
      // Keep each hand-placed label as close as possible to its dot.
      for(let r=0;r<=160&&r<best;r+=16)for(let i=0;i<(r?12:1);i++){
        const tx=clamp(x+dx+r*Math.cos(i*Math.PI/6),w+10,size-w-10);
        const ty=clamp(y+dy-8+r*Math.sin(i*Math.PI/6),22,size-22);
        let cost=r+Math.hypot(tx-x,ty-y)*.55;
        if(cost>=best)continue;
        if(boxes.some(b=>Math.abs(b.tx-tx)<b.w+w+10&&Math.abs(b.ty-ty)<32))cost+=1000;
        if(dots.some(d=>Math.abs(d.x-tx)<w+9&&Math.abs(d.y-ty)<22))cost+=250;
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
    g.lineJoin='round';g.lineWidth=7;g.strokeStyle='#112c22';g.fillStyle='#fff2c4';
    for(const {s,tx,ty} of boxes){
      g.strokeText(s.name,tx,ty);g.fillText(s.name,tx,ty);
    }
    return {overlay,boxes};
  }
  function draw(canvas,cam,big){
    const plan=Trail.parks[cam.place];
    const edge=plan||Shushan.westBound();
    if(place!==cam.place||!layer||edge!==westEdge){
      westEdge=edge;
      place=cam.place;labels=null;
      if(plan)lowland(plan);else relief();
    }
    const g=canvas.getContext('2d'),scale=canvas.width/size;
    g.setTransform(scale,0,0,scale,0,0);
    const zoom=big?1:window.PeerDemo?.nearby?5:heng()?5.5:!plan&&Shushan.big?13.5:2.6;
    const sx=x=>zoom===1?px(x):360+(px(x)-px(cam.x))*zoom;
    const sz=z=>zoom===1?pz(z):360+(pz(z)-pz(cam.z))*zoom;
    if(zoom!==1){
      g.fillStyle=place===7?'#344c32':'#183928';g.fillRect(0,0,size,size);
      // Scale the whole cached square, including any letterboxing, about
      // the player. Its world-space west edge is not necessarily pixel 0.
      g.drawImage(layer,360-px(cam.x)*zoom,360-pz(cam.z)*zoom,size*zoom,size*zoom);
    }else g.drawImage(layer,0,0);
    g.fillStyle='#fff';g.font='bold '+(big?27:63)+'px sans-serif';g.textAlign='center';
    g.fillText('N',big?656:355,big?66:95);
    if(big){
      if(place===7){
        const bar=100*hengScale();
        g.fillRect(688-bar,648,bar,3);g.font='21px sans-serif';g.fillText('100 m',688-bar/2,631);
      }else if(plan?.bounds){
        const metres=place<2?(lowScale()>30?3:10):40,bar=metres*lowScale();
        g.fillRect(688-bar,648,bar,3);g.font='21px sans-serif';g.fillText(metres+' m',688-bar/2,631);
      }else{
        const metres=Shushan.big?400:100,bar=metres*shushanScale;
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
    const zone=Shushan.zone(cam.x,cam.z);
    const ridge=!Trail.parks[cam.place]&&zone===5&&cam.x<-52&&Math.abs(cam.z)<10;
    const name=ridge?'西脊林道':stations[nearest].name;
    if(force||lastZone!==name)mini.nextElementSibling.textContent=name;
    lastZone=name;
  }
  // Coordinates are always fractions of the original north-up chart,
  // independent of screen orientation, drag offset and live zoom.
  function pick(u,v,tolerance){
    if(cam.place===6)return Ferry.pick(u,v,tolerance);
    const x=u*size,z=v*size;
    let nearest=null,named=null,best=tolerance;
    if(tolerance)for(const b of labels.boxes){
      const d=Math.hypot(b.x-x,b.y-z);
      if(d<best){nearest=b.s;best=d}
      if(Math.abs(b.tx-x)<=b.w+3&&Math.abs(b.ty-z)<=15)named=b.s;
    }
    // A dot always wins over the edge of another station's label.
    if(named&&(!nearest||best>10))return Waypoint.mark(named);
    if(nearest)return Waypoint.mark(nearest);
    return Waypoint.pin((x-px(0))/(px(1)-px(0)),(z-pz(0))/(pz(1)-pz(0)));
  }
  function open(cam){
    const plan=Trail.parks[cam.place],stations=stops(cam.place);
    const title=(plan?.title||'大蜀山')+' · 选站';
    panel(title,'点地名或地图选位置',
      '<div class="trailPlan"><canvas id="parkPlan" width="720" height="720" role="img" aria-label="'+title+'，北朝上，箭头为当前位置"></canvas>'+
      '<div class="stopPicker"><input id="findStop" type="search" placeholder="搜索站名" aria-label="搜索站名" autocomplete="off">'+
      '<div class="stationList">'+
      (BirdWalk.available()?'<button id="walkList"><strong>'+BirdWalk.label()+'</strong><small>选路线</small></button>':'')+
      (cam.place===7&&Math.hypot(cam.x-24,cam.z+4)<55?
        '<button id="openSill"><strong>小坝放水</strong><small>约 10 秒</small></button>':'')+
      stations.map((s,i)=>{
        const d=Math.round(Math.hypot(s.x-cam.x,s.z-cam.z));
        return '<button data-stop="'+i+'" title="'+(cam.place===5?s.night:s.day)+'"><strong>'+s.name+'</strong><small>'+d+' m</small></button>';
      }).join('')+'</div><p id="noStops" hidden>没找到这个站点</p></div></div>','parkMenu');
    const canvas=$('parkPlan'),buttons=[...dialog.querySelectorAll('[data-stop]')];
    const walk=$('walkList');
    if(walk)walk.onclick=()=>BirdWalk.open();
    const release=dialog.querySelector('#openSill');
    if(release)release.onclick=()=>{
      dialog.close();World.releaseWater(clock);
      toast('小坝正在放水 · 看坝脚的乱石浅滩',2000);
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
      if(walk)walk.hidden=!!q;
      if(release)release.hidden=!!q;
      buttons.forEach((el,i)=>el.hidden=!stations[i].name.includes(q));
      const matches=buttons.filter(el=>!el.hidden);
      $('noStops').hidden=!!matches.length;
      preview(matches.length===1?stations[matches[0].dataset.stop]:null);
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
      '<canvas id="mapLoupe" width="256" height="256" hidden aria-hidden="true"></canvas></div>'+
      '<div class="mapRail"><div class="mapTools">'+
      '<button id="mapSize" title="展开大地图" aria-label="展开大地图" aria-pressed="false">'+icon('open')+'</button>'+
      '<button id="mapStops" aria-haspopup="dialog">选站</button>'+
      '<button id="mapClose" aria-label="收起地图">'+icon('close')+'</button></div>'+
      '<div id="mapChoice"><div class="pinHint">'+icon('pin')+'<strong>点地图选目的地</strong>'+
      '<span>长按放大，拖动微调</span><small></small><button id="walkOffer" aria-haspopup="dialog" hidden></button></div></div>'+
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
    const levels=[1,1.5,2.25,3.5];
    let level=0,drag=null,centre=null,frame=0,then=0,view=null;
    function drawLive(){
      const island=cam.place===6;
      let here;
      if(island)here=Ferry.overview(source);
      else{draw(source,cam,true);here=[px(cam.x)/size,pz(cam.z)/size]}
      const span=1/levels[level],bound=n=>clamp(n,span/2,1-span/2);
      // Do not let follow mode move a point out from under a held finger.
      const [x,z]=drag&&!drag.pan?drag.view:(centre||here).map(bound);
      view=[x,z];
      g.drawImage(source,(x-span/2)*size,(z-span/2)*size,span*size,span*size,0,0,size,size);
    }
    function tick(now){
      if(!ready||travel||hold||dialog.open||Scouting.active||document.hidden){close();return}
      if(now-then>=50){drawLive();then=now}
      frame=requestAnimationFrame(tick);
    }
    function cancel(){
      if(drag)clearTimeout(drag.timer);
      drag=null;lens.hidden=true;
    }
    function zoom(next){
      cancel();
      level=clamp(next,0,levels.length-1);
      if(!level)centre=null;
      $('mapIn').disabled=level===levels.length-1;
      $('mapOut').disabled=!level;
      $('mapFollow').classList.toggle('following',!centre);
      drawLive();
    }
    // Input, magnification and release all use the same north-up coordinates,
    // including when CSS rotates the entire playfield on a portrait phone.
    function locate(p){
      const {origin,width,view}=drag;
      const x=p.x-origin.x,y=p.y-origin.y,k=1/(width*levels[level]);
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
      c.drawImage(cam.place===6?source:layer,u*size-span/2,v*size-span/2,span,span,0,0,w,w);
      c.beginPath();c.arc(w/2,w/2,15,0,Math.PI*2);
      c.lineWidth=10;c.strokeStyle='#11251e';c.stroke();
      c.lineWidth=5;c.strokeStyle='#ffdf78';c.stroke();
      c.fillStyle='#fff';c.fillRect(w/2-3,w/2-3,6,6);
    }
    chart.oncontextmenu=e=>e.preventDefault();
    chart.onpointerdown=e=>{
      if(e.button||drag)return;
      e.preventDefault();chart.setPointerCapture(e.pointerId);
      const r=chart.getBoundingClientRect(),point=position(e),width=chart.clientWidth;
      const mid=position({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
      drag={start:point,point,id:e.pointerId,view,width,origin:{x:mid.x-width/2,y:mid.y-width/2}};
      if(!cam.aboard)drag.timer=setTimeout(magnify,250);
    };
    chart.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const p=drag.point=position(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y;
      if(!lens.hidden){magnify();return}
      if(!drag.pan&&Math.hypot(dx,dy)<8)return;
      clearTimeout(drag.timer);
      if(!level&&!cam.aboard){magnify();return}
      drag.pan=true;
      const k=1/(drag.width*levels[level]);
      centre=[drag.view[0]-dx*k,drag.view[1]-dy*k];
      $('mapFollow').classList.remove('following');
    };
    chart.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return;
      const {width,pan}=drag,{x,y,k,u,v}=locate(position(e)),precise=!lens.hidden;
      cancel();
      if(pan||x<0||y<0||x>width||y>width)return;
      if(cam.aboard)zoom((level+1)%levels.length);
      else{
        hideTips();
        if(pick(u,v,precise?0:Math.min(23,9*size*k)))drawLive();
      }
    };
    chart.onlostpointercapture=chart.onpointercancel=e=>{if(drag?.id===e.pointerId)cancel()};
    window.addEventListener('resize',cancel);
    window.addEventListener('blur',cancel);
    $('mapIn').onclick=()=>zoom(level+1);
    $('mapOut').onclick=()=>zoom(level-1);
    $('mapFollow').onclick=()=>{centre=null;zoom(level||1)};
    $('mapClose').onclick=close;
    $('mapSize').onclick=()=>{
      cancel();
      const big=sheet.classList.toggle('large');
      const b=$('mapSize');
      b.setAttribute('aria-pressed',String(big));
      b.title=big?'恢复地图大小':'展开大地图';
      b.setAttribute('aria-label',b.title);
      b.innerHTML=icon(big?'shrink':'open');
    };
    $('mapStops').onclick=()=>{close();details()};
    $('walkOffer').onclick=()=>{close();BirdWalk.open()};
    function close(){
      if(sheet.hidden)return;
      cancelAnimationFrame(frame);cancel();sheet.hidden=true;
      camera.insertBefore(hud,anchor);
      trigger.setAttribute('aria-expanded','false');
      camera.classList.remove('readingMap');
    }
    function show(){
      if(!sheet.hidden)return;
      if(!ready||travel||hold||dialog.open||Scouting.active)return;
      exitRoam();hideTips();sheet.hidden=false;camera.classList.add('readingMap');
      trigger.setAttribute('aria-expanded','true');
      choice.prepend(hud);
      const hint=choice.querySelector('.pinHint');
      hint.querySelector('strong').textContent=cam.aboard?'游船航线':'点地图选目的地';
      hint.querySelector('span').textContent=cam.aboard?'点地图放大查看':'长按放大，拖动微调';
      hint.querySelector('small').textContent=cam.aboard?'':LiveRoom.self?'跟着箭头自己走':cam.ride?'可自动骑行或自己骑':'可自动骑行或自己走';
      $('mapStops').textContent=cam.aboard?'航线':'选站';
      $('walkOffer').hidden=!BirdWalk.available();
      $('walkOffer').textContent=BirdWalk.label();
      centre=null;zoom(0);then=performance.now();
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
