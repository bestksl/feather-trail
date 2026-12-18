// North-up game map with optional in-game team positions. No coordinates
// of real wildlife or wildlife locations are used here.
const FieldMap=(()=>{
  const mini=document.querySelector('#minimap canvas'),size=720;
  const touch=matchMedia('(pointer:coarse)');
  const last={x:null,z:null,yaw:null,revision:null,nearby:null,time:-Infinity};
  let layer=null,lastZone=-1;
  const hint=code=>zoneHint(Wildlife.model(code));
  const zoneHint=id=>[0,1,29].includes(id)?'蜀峰湾 · 水岸':[11,20,22,28].includes(id)?'火山瀑 · 岩坡':'环山路 · 林间';
  const px=x=>(x+89)*5,pz=z=>(z+72)*5;
  const offsets=[[-61,44],[-66,-37],[84,35],[78,-40],[0,-53],[0,-54],[0,56]];
  function relief(){
    layer=document.createElement('canvas');layer.width=layer.height=size;
    const g=layer.getContext('2d');
    g.fillStyle='#234535';g.fillRect(0,0,size,size);
    const gradient=g.createRadialGradient(138,-12,10,145,-20,690);
    gradient.addColorStop(0,'#828855');gradient.addColorStop(.5,'#436749');gradient.addColorStop(1,'#173d32');
    g.fillStyle=gradient;g.fillRect(0,0,size,size);
    g.strokeStyle='#c1df8c4f';g.lineWidth=1.8;
    for(let i=1;i<29;i++){
      g.beginPath();
      for(let a=0;a<=6.3;a+=.017){
        let r=i*27+13*Math.sin(4*a+i*.19)+7*Math.sin(9*a)+4*Math.cos(a*13+i*.45);
        g.lineTo(156+.45*r*Math.cos(a),351+r*1.1*Math.sin(a));
      }
      g.stroke();
    }
    let seed=81;
    const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    for(let i=0;i<950;i++){
      g.fillStyle=i%2?'#143a2652':'#8fac6533';
      g.beginPath();g.arc(random()*size,random()*size,2+random()*10,0,Math.PI*2);g.fill();
    }
    g.beginPath();
    for(let z=-72;z<=72;z+=.25)g.lineTo(px(Shushan.bank(z)),pz(z));
    g.lineTo(size,size);g.lineTo(size,0);g.closePath();g.fillStyle='#2b6271';g.fill();
    g.lineWidth=7;g.strokeStyle='#6f9988';g.stroke();
    for(let j=0;j<72;j++){
      const x=555+random()*169,y=random()*size;
      g.fillStyle='#b2eae13e';g.fillRect(x,y,6+random()*32,2);
    }
    g.strokeStyle='#eee2b2';g.lineWidth=6;g.lineCap='round';
    g.beginPath();
    for(const [x,z] of Shushan.route)g.lineTo(px(x),pz(z));
    g.closePath();g.strokeStyle='#503b22';g.lineWidth=15;g.stroke();
    g.strokeStyle='#ffcd74';g.lineWidth=9;g.stroke();
    g.strokeStyle='#eee2b2';g.lineWidth=4;
    g.beginPath();for(let x=-20;x<=12;x+=.1)g.lineTo(px(x),pz(Shushan.spur(x)));g.stroke();
    g.strokeStyle='#fac681';g.lineWidth=14;g.beginPath();g.moveTo(px(12),pz(-5));g.lineTo(px(12),pz(13));g.stroke();
    g.strokeStyle='#edebc877';g.lineWidth=2;g.setLineDash([6,6]);
    g.beginPath();g.moveTo(px(-64),pz(-64));g.lineTo(px(-64),pz(64));g.lineTo(px(Shushan.bank(64)),pz(64));
    g.moveTo(px(-64),pz(-64));g.lineTo(px(Shushan.bank(-64)),pz(-64));g.stroke();g.setLineDash([]);
    Shushan.stations.forEach(({x,z},i)=>{
      g.fillStyle='#ffc65935';g.beginPath();g.arc(px(x),pz(z),31,0,Math.PI*2);g.fill();
      g.strokeStyle='#ffdb89';g.lineWidth=3;g.stroke();
    });
  }
  function draw(canvas,cam,big){
    if(!layer)relief();
    const g=canvas.getContext('2d'),scale=canvas.width/size;
    g.setTransform(scale,0,0,scale,0,0);
    const zoom=big?1:window.PeerDemo?.nearby?5:2.6;
    const sx=x=>zoom===1?px(x):360+(px(x)-px(cam.x))*zoom;
    const sz=z=>zoom===1?pz(z):360+(pz(z)-pz(cam.z))*zoom;
    if(zoom!==1){
      g.fillStyle='#183928';g.fillRect(0,0,size,size);
      g.drawImage(layer,sx(-89),sz(-72),size*zoom,size*zoom);
    }else g.drawImage(layer,0,0);
    g.fillStyle='#fff';g.font='bold '+(big?27:63)+'px sans-serif';g.textAlign='center';
    g.fillText('N',big?656:355,big?66:95);
    if(big){
      g.fillRect(588,648,100,3);g.font='21px sans-serif';g.fillText('20 m',638,631);
      Shushan.stations.forEach(({x,z,name},i)=>{
        const tx=px(x)+offsets[i][0],ty=pz(z)+offsets[i][1];
        g.font='bold 29px sans-serif';g.lineJoin='round';g.lineWidth=9;
        g.strokeStyle='#142c22';g.strokeText(name,tx,ty);
        g.fillStyle='#fff2be';g.fillText(name,tx,ty);
      });
    }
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
    const immediate=force||nearby!==last.nearby;
    if(!immediate&&x===last.x&&z===last.z&&yaw===last.yaw&&revision===last.revision)return;
    // About 20 Hz on touch devices. Forced paints and team zoom changes bypass
    // the limit. Only remember drawn positions so the final turn isn't lost.
    const now=performance.now();
    if(!immediate&&touch.matches&&now-last.time<48)return;
    last.x=x;last.z=z;last.yaw=yaw;last.revision=revision;last.nearby=nearby;last.time=now;
    draw(mini,cam,false);
    const zone=Shushan.zone(cam.x,cam.z);
    if(force||lastZone!==zone)mini.nextElementSibling.textContent=Shushan.stations[zone].name;
    lastZone=zone;
  }
  function open(cam,target,move){
    const night=cam.place===5;
    const clue=(s,i)=>night?s.night:i===0&&cam.season>=2?'留意路边树杈，找银喉长尾山雀的长尾羽。':
      i===1&&cam.season<2?'在苔石上找乌鸫，听坡边的啄木声。':s.day;
    panel('大蜀山地图',Atlas.caption[cam.season]+' · '+(night?'夜观':'日间'),
      '<div class="trailPlan"><canvas id="parkPlan" width="720" height="720" role="img" aria-label="大蜀山游戏地图，北朝上，箭头为当前位置"></canvas><div class="stationList">'+
      '<p>目标 · '+birds[target].name+'　'+hint(target)+'</p>'+
      Shushan.stations.map((s,i)=>'<button data-stop="'+i+'"><span><strong>'+s.name+'</strong><small>'+clue(s,i)+'</small></span>'+icon('next')+'</button>').join('')+
      '<small>金色为环山车道，约 293 米。点站名或地图前往。</small></div></div>','parkMenu');
    const go=i=>move(i,clue(Shushan.stations[i],i));
    const canvas=document.getElementById('parkPlan');
    draw(canvas,cam,true);
    canvas.addEventListener('presence',()=>draw(canvas,cam,true));
    // Make the circles themselves usable on landscape and rotated handsets.
    canvas.onclick=e=>{
      const x=e.offsetX*size/canvas.clientWidth,y=e.offsetY*size/canvas.clientHeight;
      let stop=-1,closest=51;
      Shushan.stations.forEach((s,i)=>{
        const dx=px(s.x)-x,dy=pz(s.z)-y;
        const d=Math.min(Math.hypot(dx,dy),Math.hypot((dx+offsets[i][0])*.7,(dy+offsets[i][1])*1.7));
        if(d<closest){stop=i;closest=d}
      });
      if(stop>=0)go(stop);
    };
    document.querySelectorAll('[data-stop]').forEach(el=>el.onclick=()=>go(+el.dataset.stop));
  }
  return {open,paint,hint,px,pz};
})();
