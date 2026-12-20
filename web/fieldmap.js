// North-up game map with optional in-game team positions. No coordinates
// of real wildlife or wildlife locations are used here.
const FieldMap=(()=>{
  const mini=document.querySelector('#minimap canvas'),size=720;
  const touch=matchMedia('(pointer:coarse)');
  const last={x:null,z:null,yaw:null,revision:null,nearby:null,time:-Infinity};
  let layer=null,lastZone=-1,westEdge=null;
  function hint(code){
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
  const zoneHint=id=>[0,1,29].includes(id)?'蜀峰湾 · 水岸':[11,20,22,28].includes(id)?'火山瀑 · 岩坡':'环山路 · 林间';
  // Draw once per place. Use the same metre scale and axis convention
  // as the mountain, with a different origin for each park. Expanded
  // lowland parks declare their own bounds and fit the whole chart at 720 px.
  let place=-1;
  const shushanLeft=Shushan.westEdge-10,shushanTop=-310,shushanScale=1.125;
  // 横排头 uses its own 2.18 px/m chart for the river-widened 272 m × 330 m map.
  const hengLeft=-164.9,hengTop=-180,hengScale=2.18;
  const heng=()=>place===7;
  const bounds=()=>{const p=Trail.parks[place];if(!p)return null;return p.bounds||{x0:-72,z0:(p.cz||0)-72,x1:72,z1:(p.cz||0)+72}};
  const lowScale=()=>{const b=bounds();return b?Math.min(size/(b.x1-b.x0),size/(b.z1-b.z0)):5};
  const lowOff=()=>{const b=bounds(),s=lowScale();return [(size-(b.x1-b.x0)*s)/2,(size-(b.z1-b.z0)*s)/2]};
  const left=()=>heng()?hengLeft:bounds()?bounds().x0:shushanLeft;
  const top=()=>heng()?hengTop:bounds()?bounds().z0:shushanTop;
  const px=x=>heng()?(x-hengLeft)*hengScale:bounds()?lowOff()[0]+(x-left())*lowScale():(x-shushanLeft)*shushanScale;
  const pz=z=>heng()?(z-hengTop)*hengScale:bounds()?lowOff()[1]+(z-top())*lowScale():(z-shushanTop)*shushanScale;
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
    else if(lake){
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
    if(place===7){const hb=Heng.bounds;g.strokeRect(px(hb.x0),pz(hb.z0),(hb.x1-hb.x0)*hengScale,(hb.z1-hb.z0)*hengScale)}
    else g.strokeRect(px(b.x0),pz(b.z0),(b.x1-b.x0)*sc,(b.z1-b.z0)*sc);
    g.setLineDash([]);
    if(place!==7)for(const s of plan.stations){
      g.beginPath();g.arc(px(s.x),pz(s.z),12,0,2*Math.PI);g.fillStyle='#26312c';g.fill();
      g.lineWidth=4;g.strokeStyle='#ffdc91';g.stroke();
    }
  }
  // The first 20 labels are packed by hand at 22 px. Later stations supply an offset.
  const offsets=[[-62,42],[-84,8],[49,45],[44,-53],[0,-56],[0,-54],[0,58],[-94,44],[-74,20],[58,-32],[-60,52],[66,-16],[0,-28],[-84,-26],[0,-30],[-86,23],[-52,50],[26,-36],[0,38],[-10,48]];
  // March an 8 m grid into the cached map. Keep just two rows and reuse
  // the four edge crossings. Drawing the live marker never resamples the hill.
  function contours(g){
    const {westEdge,limit,tower,peak}=Shushan,step=8,interval=5;
    const cols=Math.ceil((size-px(westEdge))/(step*shushanScale))+1;
    const rows=Math.ceil(2*limit/step),temple=Shushan.westBound()!==-64;
    let prev=new Float32Array(cols),row=new Float32Array(cols);
    const u=new Float32Array(4),v=new Float32Array(4);
    function segment(a,b){
      g.moveTo(u[a],v[a]);g.lineTo(u[b],v[b]);
    }
    g.beginPath();g.lineWidth=1.35;g.lineCap='round';g.strokeStyle='#d4eba353';
    for(let j=0;j<=rows;j++){
      const z=Math.min(limit,j*step-limit),shore=Shushan.bank(z);
      const bottom=pz(z),top=pz((j-1)*step-limit);
      for(let i=0;i<cols;i++){
        const x=westEdge+i*step;
        // Use the foundations, not the projecting gallery or temple stairs.
        row[i]=x>=shore?0:(x-tower.x)**2+(z-tower.z)**2<=tower.stairOut**2?tower.base:
          temple&&Kaifu.yard(x,z)?Kaifu.base:Shushan.floor(x,z);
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
  function relief(){
    layer=document.createElement('canvas');layer.width=layer.height=size;
    const g=layer.getContext('2d');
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
    stops(place).forEach(({x,z},i)=>{
      g.fillStyle='#ffc65935';g.beginPath();g.arc(px(x),pz(z),24,0,Math.PI*2);g.fill();
      g.strokeStyle='#ffdb89';g.lineWidth=3;g.stroke();
    });
  }
  function draw(canvas,cam,big){
    const plan=Trail.parks[cam.place];
    const edge=plan?null:Shushan.westBound();
    if(place!==cam.place||!layer||edge!==westEdge){
      westEdge=edge;
      place=cam.place;
      if(plan)lowland(plan);else relief();
    }
    const g=canvas.getContext('2d'),scale=canvas.width/size;
    g.setTransform(scale,0,0,scale,0,0);
    const zoom=big?1:window.PeerDemo?.nearby?5:2.6;
    const sx=x=>zoom===1?px(x):360+(px(x)-px(cam.x))*zoom;
    const sz=z=>zoom===1?pz(z):360+(pz(z)-pz(cam.z))*zoom;
    if(zoom!==1){
      g.fillStyle=place===7?'#344c32':'#183928';g.fillRect(0,0,size,size);
      g.drawImage(layer,sx(left()),sz(top()),size*zoom,size*zoom);
    }else g.drawImage(layer,0,0);
    // Project the remaining route on both the live chart and minimap.
    const trip=!plan&&window.FieldDrive?.trip;
    if(trip){
      const {path,index,station}=trip;
      g.save();g.beginPath();g.moveTo(sx(cam.x),sz(cam.z));
      for(let j=index;j<path.length;j++)g.lineTo(sx(path[j][0]),sz(path[j][1]));
      g.lineJoin='round';g.lineCap='round';
      g.strokeStyle='#102e28';g.lineWidth=big?13:28;g.stroke();
      g.strokeStyle='#72ffde';g.lineWidth=big?7:16;g.stroke();
      g.beginPath();g.arc(sx(station.x),sz(station.z),big?12:23,0,Math.PI*2);
      g.fillStyle='#153a36';g.fill();g.stroke();
      g.restore();
    }
    g.fillStyle='#fff';g.font='bold '+(big?27:63)+'px sans-serif';g.textAlign='center';
    g.fillText('N',big?656:355,big?66:95);
    if(big){
      if(place===7){
        const bar=100*hengScale;
        g.fillRect(688-bar,648,bar,3);g.font='21px sans-serif';g.fillText('100 m',688-bar/2,631);
      }else if(plan?.bounds){
        const bar=Math.min(180,40*lowScale());
        g.fillRect(688-bar,648,bar,3);g.font='21px sans-serif';g.fillText('40 m',688-bar/2,631);
      }else{
        g.fillRect(582,648,112,3);g.font='21px sans-serif';g.fillText('100 m',638,631);
      }
      const label=22;
      stops(cam.place).forEach(({x,z,name,offset},i)=>{
        const shift=offset||offsets[i];
        const tx=px(x)+shift[0],ty=pz(z)+shift[1];
        g.font='bold '+label+'px sans-serif';g.lineJoin='round';g.lineWidth=7;
        g.strokeStyle='#142c22';g.strokeText(name,tx,ty);
        g.fillStyle='#fff2be';g.fillText(name,tx,ty);
      });
    }
    Waypoint.draw(g,sx,sz,big);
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
    let nearest=null,best=tolerance;
    stops(cam.place).forEach((s,i)=>{
      const [ox,oz]=s.offset||offsets[i];
      const dx=px(s.x)-x,dz=pz(s.z)-z;
      const d=Math.min(Math.hypot(dx,dz),Math.hypot((dx+ox)*.7,(dz+oz)*1.5));
      if(d<best){nearest=s;best=d}
    });
    if(nearest)return Waypoint.mark(nearest);
    return Waypoint.pin((x-px(0))/(px(1)-px(0)),(z-pz(0))/(pz(1)-pz(0)));
  }
  function open(cam,target){
    const night=cam.place===5,plan=Trail.parks[cam.place],stations=stops(cam.place);
    const shuttle=!plan&&Shushan.westBound()!==-64;
    const title=(plan?.title||'大蜀山')+' · 选择目的地';
    const model=Wildlife.model(target);
    const where=cam.place===7?Heng.hint(target):!plan?hint(target):model===7||model===8?(cam.place===2?'木桥两侧的水道':'栈桥外的湖面'):
      cam.place===2?(model===26||model<3?'河岸的木桩':'北汊与莲塘的浅滩'):
      model===6?'长椅前的岸石':'长椅和林间低枝';
    const clue=(s,i)=>plan?s.day:night?s.night:i===0&&cam.season>=2?'留意路边树杈，找银喉长尾山雀的长尾羽。':
      i===1&&cam.season<2?'在苔石上找乌鸫，听坡边的啄木声。':s.day;
    panel(title,plan?'实时位置 · 北朝上':Atlas.caption[cam.season]+' · '+(night?'夜观':'日间'),
      '<div class="trailPlan"><canvas id="parkPlan" width="720" height="720" role="img" aria-label="'+title+'，北朝上，箭头为当前位置"></canvas><div class="stationList">'+
      '<p>点站名或地图标记目的地，跟随箭头走。'+(shuttle?'点「自动导航」沿路骑行。':'目标 · '+birds[target].name+'　'+where)+'</p>'+
      stations.map((s,i)=>'<button data-stop="'+i+'"><span><strong>'+s.name+'</strong><small>'+clue(s,i)+'</small></span>'+icon('next')+'</button>').join('')+
      '<small>'+(plan?.note||'金色环山车道全长约 '+Math.round(Shushan.roadMetres)+' 米，环湖步道约 180 米。等高线间隔 5 米。')+(shuttle?'青色显示骑行路线。':'箭头始终指向目的地。')+'</small></div></div>','parkMenu');
    const go=i=>{dialog.close();Waypoint.mark(stations[i])};
    const canvas=document.getElementById('parkPlan');
    draw(canvas,cam,true);
    canvas.addEventListener('presence',()=>draw(canvas,cam,true));
    // Make the circles themselves usable on landscape and rotated handsets.
    canvas.onclick=e=>{
      if(pick(e.offsetX/canvas.clientWidth,e.offsetY/canvas.clientHeight,31))dialog.close();
    };
    document.querySelectorAll('[data-stop]').forEach(el=>el.onclick=()=>go(+el.dataset.stop));
  }
  // A live map stays in the field input layer. Only the explicit station
  // list uses the existing paused travel dialog.
  let sheet;
  const trigger=mini.parentElement;
  function connect(details){
    sheet=document.createElement('section');
    sheet.id='walkMap';sheet.hidden=true;sheet.setAttribute('aria-label','实时地图');
    sheet.innerHTML='<span class="pinHint">点图导航</span><canvas id="walkChart" width="720" height="720" aria-label="地图，点选目的地，拖动浏览"></canvas>'+
      '<button id="mapSize" title="展开大地图" aria-label="展开大地图" aria-pressed="false">'+icon('open')+'</button>'+
      '<button id="mapClose" aria-label="收起地图">'+icon('close')+'</button>'+
      '<div class="mapTools"><button id="mapOut" aria-label="缩小">'+icon('minus')+'</button>'+
      '<button id="mapFollow" title="回到我的位置" aria-label="回到我的位置">'+icon('focus')+'</button>'+
      '<button id="mapIn" aria-label="放大">'+icon('plus')+'</button>'+
      '<button id="mapStops">站点</button></div>';
    camera.append(sheet);
    trigger.setAttribute('aria-expanded','false');
    trigger.setAttribute('aria-controls','walkMap');
    trigger.onclick=toggle;
    // A second thumb does not reliably generate a click while the joystick
    // owns the primary touch. Activate on release and ignore a duplicate click.
    for(const button of [trigger,...sheet.querySelectorAll('button')]){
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
    const chart=$('walkChart'),g=chart.getContext('2d');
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
      const [x,z]=(centre||here).map(bound);
      view=[x,z];
      g.drawImage(source,(x-span/2)*size,(z-span/2)*size,span*size,span*size,0,0,size,size);
    }
    function tick(now){
      if(!ready||travel||hold||dialog.open||cam.place<2||Scouting.active||document.hidden){close();return}
      if(now-then>=50){drawLive();then=now}
      frame=requestAnimationFrame(tick);
    }
    function zoom(next){
      level=clamp(next,0,levels.length-1);
      if(!level)centre=null;
      $('mapIn').disabled=level===levels.length-1;
      $('mapOut').disabled=!level;
      $('mapFollow').classList.toggle('following',!centre);
      drawLive();
    }
    chart.onpointerdown=e=>{
      if(e.button||drag)return;
      e.preventDefault();chart.setPointerCapture(e.pointerId);
      drag={...position(e),id:e.pointerId,view,moved:false};
    };
    chart.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const p=position(e),dx=p.x-drag.x,dy=p.y-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      drag.moved=true;
      if(!level)return;
      const k=1/(chart.clientWidth*levels[level]);
      centre=[drag.view[0]-dx*k,drag.view[1]-dy*k];
      $('mapFollow').classList.remove('following');
    };
    chart.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return;
      if(!drag.moved){
        if(cam.aboard)zoom((level+1)%levels.length);
        else{
          const r=chart.getBoundingClientRect(),p=position(e);
          const center=position({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
          const k=1/(chart.clientWidth*levels[level]);
          if(pick(view[0]+(p.x-center.x)*k,view[1]+(p.y-center.y)*k,Math.min(32,10*size*k)))close();
        }
      }
      drag=null;
    };
    chart.onlostpointercapture=chart.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null};
    $('mapIn').onclick=()=>zoom(level+1);
    $('mapOut').onclick=()=>zoom(level-1);
    $('mapFollow').onclick=()=>{centre=null;zoom(level||1)};
    $('mapClose').onclick=close;
    $('mapSize').onclick=()=>{
      const big=sheet.classList.toggle('large');
      const b=$('mapSize');
      b.setAttribute('aria-pressed',String(big));
      b.title=big?'恢复地图大小':'展开大地图';
      b.setAttribute('aria-label',b.title);
      b.innerHTML=icon(big?'shrink':'open');
    };
    $('mapStops').onclick=()=>{close();details()};
    function close(){
      cancelAnimationFrame(frame);drag=null;sheet.hidden=true;
      trigger.setAttribute('aria-expanded','false');
      camera.classList.remove('readingMap');
    }
    function toggle(){
      if(!sheet.hidden){close();return}
      if(!ready||travel||hold||dialog.open||cam.place<2||Scouting.active)return;
      hideTips();sheet.hidden=false;camera.classList.add('readingMap');
      trigger.setAttribute('aria-expanded','true');
      sheet.querySelector('.pinHint').hidden=cam.aboard;
      $('mapStops').textContent=cam.aboard?'航线':'选站';
      centre=null;zoom(0);then=performance.now();
      frame=requestAnimationFrame(tick);
    }
    window.addEventListener('keydown',e=>{
      if(!sheet.hidden&&e.key==='Escape'){e.stopImmediatePropagation();close()}
    },true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
  }
  return {open,paint,hint,px,pz,connect};
})();
