// Short interactions at an actual shore or woodland patch. Opening a menu,
// changing maps, or hiding the page cannot complete a catch.
const RescueFood=(()=>{
  let cast=null;
  const clamp01=x=>Math.max(0,Math.min(x,1));
  function tide(elapsed,bite,window){
    return elapsed<bite?'wait':elapsed<bite+window?'strike':'escaped';
  }
  function stop(){
    if(!cast)return;
    cancelAnimationFrame(cast.frame);
    if(cast.site===cam.place){
      cam.yaw=cast.yaw;cam.pitch=cast.pitch;World.project();
    }
    cast=null;camera.classList.remove('rescueCasting');
    dialog.removeEventListener('close',stop);
    document.removeEventListener('visibilitychange',visibility);
  }
  function visibility(){
    if(cast)cast.last=null;
  }
  // Water and shoreline come from the player's camera. The tackle and the
  // float are a transparent instrument overlay like the handheld viewfinder.
  function tackle(a){
    const canvas=a.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(w!==a.width||h!==a.height){
      a.width=w;a.height=h;const r=Math.min(2,devicePixelRatio||1);
      canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);
      a.g=canvas.getContext('2d');a.g.scale(r,r);
    }
    const g=a.g,t=a.age/1000,net=a.net;
    g.clearRect(0,0,w,h);
    const thrown=a.mode==='idle'?0:clamp01(t/.65);
    const strike=a.mode==='strike',sunk=strike||a.mode==='escaped';
    const dip=clamp01((a.age-a.bite)/190);
    const x=w*(.58-.124*thrown)+Math.sin(t*2.6)*3+dip*8;
    const y=h*(.73-.22*thrown)-Math.sin(thrown*Math.PI)*h*.28+Math.sin(t*5)*1.5;
    function stroke(color,size,...pts){
      g.beginPath();g.moveTo(pts[0],pts[1]);
      for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
      g.lineWidth=size;g.strokeStyle=color;g.stroke();
    }
    g.lineCap='round';
    const tx=w*(.59+.22*(1-thrown)),ty=h*(.32+.22*(1-thrown)+.032*dip);
    if(!net){
      const x0=w*.91,y0=h*1.1;
      for(let i=0;i<9;i++){
        const u=i/9,v=(i+1)/9,d=9-8*u;
        const px=k=>x0+(tx-x0)*k,py=k=>y0+(ty-y0)*k*k*.51+(ty-y0)*k*.49;
        stroke('#111e21',d+2,px(u),py(u),px(v),py(v));
        stroke(i===1?'#bf7443':'#34545a',d*.73,px(u),py(u)-1,px(v),py(v)-1);
        stroke('#d9bb79',d+1,px(u),py(u),px(u+.007),py(u+.007));
      }
    }
    g.beginPath();g.moveTo(net?w*.82:tx,net?h:ty);
    g.quadraticCurveTo(net?w*.67:x+15,net?y+45:y+(sunk?0:16),x,y);
    g.lineWidth=net?2.6:1.35;g.strokeStyle=net?'#e2b87a':'#ffffffcf';g.stroke();
    if(thrown===1)for(let i=0;i<3;i++){
      const p=(t*(sunk?1.9:.75)+i*.333)%1;
      g.beginPath();g.ellipse(x,y,6+44*p,2+11*p,0,0,2*Math.PI);
      g.lineWidth=1.65;g.strokeStyle='rgba(246,255,245,'+(1-p)*.81+')';g.stroke();
    }
    if(net){
      g.save();g.translate(x,y+3*dip);g.rotate(-.065+Math.sin(t*3)*.04);
      g.globalAlpha=thrown<1?.85:.55;
      const ink='#173d36',twine='#b6c9ac';
      for(let j=0;j<4;j++){
        g.beginPath();g.ellipse(j*18-27,0,6.1,15,0,0,2*Math.PI);
        g.fillStyle='rgba(20,47,34,.4)';g.fill();g.strokeStyle=ink;g.lineWidth=2;g.stroke();
      }
      for(let j=-12;j<=12;j+=4)stroke(twine,1,-27,j,27,j);
      for(let j=-27;j<=16;j+=6)stroke(ink,1,j,-13,j+9,13);
      g.restore();g.beginPath();g.arc(x,y-6,6,0,2*Math.PI);g.fillStyle='#ff9c43';g.fill();
    }else if(dip<1){
      const top=y-44*(1-dip);
      stroke('#152322',5,x,y,x,top);stroke('#ff5f24',3,x,y,x,top);
      for(let j=6;j<42*(1-dip);j+=12)stroke('#fff4b7',3,x,top+j,x,top+j+4);
      stroke('#d74c22',10,x,y,x,Math.max(y-11,top));
    }
    if(strike){
      const remaining=clamp01(1-(a.age-a.bite)/a.window);
      g.beginPath();g.arc(x,y,34,-Math.PI/2,Math.PI*(2*remaining-.5));g.lineWidth=4;g.strokeStyle='#ffde81';g.stroke();
    }
  }
  function fishing(s,bank,commit,back,who){
    stop();
    const patch=s.bag.includes('fish')?1:0,net=patch===1,item=net?'shrimp':'fish';
    panel('北雁湖岸钓',who+'  /  '+(net?'小虾':'小鱼')+'  '+(patch+1)+' / 2',
      '<canvas id="rodView" aria-hidden="true"></canvas><div class="castBar"><div><small>'+who+'</small>'+
      '<strong id="rodTip" role="status"></strong></div><button class="primary" id="castLine"></button></div>',
      'rescueWater',()=>{stop();back()});
    const a=cast={net,canvas:$('rodView'),site:cam.place,yaw:cam.yaw,pitch:cam.pitch,mode:'',age:0,bite:Infinity,last:null,tries:0};
    const [x,z,dx,dz]=bank;
    cam.yaw=Math.atan2(x+dx*14-cam.x,cam.z-z-dz*14);
    cam.pitch=-.19;World.project();
    camera.classList.add('rescueCasting');
    World.draw(clock,World.flock(clock),null);
    dialog.addEventListener('close',stop);
    document.addEventListener('visibilitychange',visibility);
    const button=$('castLine'),label=$('rodTip');
    const states={
      idle:net?['虾笼放下后，等拉绳绷紧。','放下虾笼']:['等红漂完全沉没，再提竿。','抛竿'],
      wait:net?['还在沉笼，等拉绳绷紧。','提笼']:['漂还在水面，先别动。','提竿'],
      strike:net?['拉绳绷紧了！','现在提笼']:['红漂沉下去了！','现在提竿'],
      early:net?['提早了，笼口还没合上。','再放一次']:['鱼还在试探，等红漂沉下去。','重新抛竿'],
      escaped:['这次慢了一点。下一次我会多提醒一会儿。','再试一次']
    };
    function change(mode){
      if(a.mode===mode)return;
      a.mode=mode;button.dataset.mode=mode;
      [label.textContent,button.textContent]=states[mode];
    }
    function update(now){
      if(a.last!=null&&!document.hidden&&['wait','strike'].includes(a.mode)){
        a.age+=Math.max(0,Math.min(110,now-a.last));change(tide(a.age,a.bite,a.window));
      }
      a.last=now;
    }
    function frame(now){
      if(cast!==a)return;
      if(!dialog.open||!a.canvas.isConnected||cam.place!==a.site){stop();return}
      if(now-(a.drawn??-1000)>31){
        update(now);tackle(a);a.drawn=now;
      }
      a.frame=requestAnimationFrame(frame);
    }
    change('idle');
    button.onclick=()=>{
      if(a!==cast||document.hidden)return;
      const previous=a.mode;
      update(performance.now());
      if(a.mode==='strike'){
        stop();commit({kind:'collect',item,patch});return;
      }
      if(a.mode==='wait'){change('early');return}
      if(previous!==a.mode)return;
      a.tries++;a.age=0;a.bite=1650+Math.random()*1550;
      a.window=(reduced.matches?3600:1750)+Math.min(4,a.tries-1)*1050;
      change('wait');
    };
    button.focus({preventScroll:true});frame(performance.now());
  }

  const groups={
    leaf:[['缺口旁的嫩叶','叶背有一条食叶幼虫。'],['亮亮的圆斑','是瓢虫的鞘翅。让它留在这里捉蚜虫。'],
       ['挂着露珠的叶','一滴水，轻轻放回去。'],['被卷起的叶尖','卷叶里也藏了一条。']],
    litter:[['晒干的落叶','干叶底下只有细枝。找颜色更深的湿叶。'],['潮湿的腐叶','泥土下藏着蚯蚓。'],
       ['紫黑的果簇','挑一颗成熟的果实。'],['青绿的果簇','果子还没熟，留在枝头。']],
    cleanup:[['芦苇根须','根须连着岸边的植物，留在原处。'],['弯曲的短枝','枯枝是小动物的藏身处。'],
       ['透明的线圈','找到废弃的钓线了。把它收进周师傅的回收筒。'],['漂落的羽毛','让羽毛留在岸边。']]
  };
  // Draw clues once on opening, in local plate coordinates. These field
  // sketches need no additional downloads or textures in the walking scene.
  function sketch(canvas,kind,reveal){
    const g=canvas.getContext('2d');
    canvas.width=400;canvas.height=264;
    g.scale(2,2);
    const path=(d,fill,stroke,width=1)=>{
      const p=new Path2D(d);
      if(fill){g.fillStyle=fill;g.fill(p)}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p)}
    };
    const dot=(x,y,r,c)=>{
      g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    };
    g.lineJoin=g.lineCap='round';
    const leaf=(x,y,a,size,color,cut=false)=>{
      g.save();g.translate(x,y);g.rotate(a);g.scale(size,size);
      g.shadowColor='#0e220d42';g.shadowBlur=12;g.shadowOffsetY=7;
      const d='M0 0 Q-44 -47 -12 -84 L0 -105 '+(cut?'L8 -87 Q0 -73 17 -77 L24 -60 Q9 -50 27 -45':'Q32 -63 26 -40')+' Q25 -15 0 0';
      path(d,color,'#394d31',.8);
      g.shadowColor='transparent';path('M-2 14 Q4 -44 0 -100',null,'#d6d17f',1.35);
      for(let i=1;i<6;i++)for(const j of [-1,1]){
        const y=-i*14,x=j*(i===1?13:i===5?10:18);
        path('M1 '+y+' Q'+x*.6+' '+(y-6)+' '+x+' '+(y-17),null,'#fff2a665',.85);
      }
      g.restore();
    };
    if(kind<=5||kind===8){
      leaf(51,109,-.41,.78,kind<4?'#667c4b':'#897747');
      leaf(135,111,.56,.64,kind<4?'#8b9e58':'#958451');
      leaf(70,108,.61,1.12,kind<4?'#709547':kind===4?'#c49956':'#705330',kind===0);
    }
    if(kind===1){
      dot(120,53,11,'#1b2822');dot(113,60,10,'#c84320');
      for(const [x,y] of [[111,55],[117,59],[109,63],[113,68]])dot(x,y,1.9,'#212319');
    }
    if(kind===2){
      for(const [x,y,r] of [[126,51,9],[108,67,4],[91,80,5]]){
        dot(x,y,r,'#19362977');dot(x,y-1,r*.83,'#d1eee790');dot(x-2,y-3,r*.35,'#fff');
      }
    }
    if(kind===3)path('M96 67 Q108 17 143 25 Q154 42 96 67','#496c3b','#a2b567',2);
    if(kind===6||kind===7){
      path('M44 119 Q90 65 155 19 M99 64 L99 26 M106 57 L156 71',null,'#654b2c',4);
      for(let i=0;i<12;i++){
        const x=97+Math.sin(i*8)*21+i*2,y=34+(i*37)%47;
        dot(x,y,10,kind===6?'#373449':'#558249');dot(x-2,y-2,7,kind===6?'#51435c':'#789948');dot(x-4,y-4,2,'#fff6d6b0');
      }
    }
    if(kind===8)for(let i=0;i<8;i++)path('M96 57 Q'+(36+i*14)+' 81 '+(48+i*11)+' 118',null,'#dac189',1.7);
    if(kind===9)path('M24 102 L81 65 L99 61 L163 20 M79 65 L68 27 M128 42 L174 55',null,'#765938',6);
    if(kind===10){
      g.strokeStyle='#f5f6e7';g.lineWidth=1.65;g.shadowColor='#203727';g.shadowBlur=3;
      for(let i=0;i<6;i++){g.beginPath();g.ellipse(98,66,54-i*2,21+i*2,-.46+i*.16,0,Math.PI*2);g.stroke()}
      path('M66 60 Q83 111 176 113',null,'white',1.5);
    }
    if(kind===11){
      path('M32 102 Q70 42 161 16 Q147 91 32 102','#faf4d5','#bcae83',1);
      path('M15 114 L154 22',null,'#92856c',2);
    }
    if(reveal&&(kind===0||kind===3))for(let i=0;i<10;i++){
      const x=91+i*4,y=77-i*3.7+5*Math.sin(i*.63);
      dot(x,y,5.8,'#324226');dot(x,y,4.9,i===9?'#79381c':'#aaca4a');
      dot(x-1,y-2,1.3,'#e9f39b');
    }
    if(reveal&&kind===5)path('M62 100 C58 41 94 97 111 66 S163 69 141 28',null,'#e4906a',6);
  }
  function inspect(s,commit,back,season){
    const box=RescueBook.nursery(s,season);
    const method=RescueBook.list(s).method,data=groups[method],cleanup=method==='cleanup',leaf=method==='leaf';
    const offset=cleanup?8:leaf?0:4;
    const order=[0,1,2,3];
    for(let i=3;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    const hint=cleanup?'找出岸边的废钓线，其他东西留在原地。':leaf?'叶缘有咬痕，或叶尖卷起来的地方，可能藏着幼虫。':'找湿润的落叶和已经成熟的深色果子。';
    const title=box?'夏禾的饲养盒':cleanup?'收线回岸':leaf?'翻看叶背':'落叶与果枝';
    panel(title,cleanup?'望蜀台 · 钓位':s.bag.length+' / 2 份',
      '<div class="patchClues">'+order.map(i=>'<button data-patch="'+i+'" '+(s.picked.includes(i)?'disabled':'')+'><canvas aria-hidden="true"></canvas><span>'+data[i][0]+'</span></button>').join('')+
      '</div><div class="patchReview"><p id="patchHint" role="status">'+hint+'</p><button id="patchKeep" class="primary" disabled>仔细看看</button></div>','rescueLeaves',back);
    const keep=$('patchKeep');
    for(const b of $('panel').querySelectorAll('[data-patch]')){
      const i=+b.dataset.patch,item=RescueBook.source(s,i);
      sketch(b.firstChild,i+offset,b.disabled);
      if(b.disabled)b.lastChild.textContent='已收好';
      b.onclick=()=>{
        for(const other of b.parentNode.children)other.setAttribute('aria-pressed',String(other===b));
        sketch(b.firstChild,i+offset,true);
        $('patchHint').textContent=data[i][1];keep.disabled=!item&&!(cleanup&&i===2);
        keep.textContent=keep.disabled?'再找找':cleanup?'收进回收筒':'收好'+RescueBook.items[item];
        keep.onclick=()=>commit(cleanup?{kind:'recycle'}:{kind:'collect',patch:i,item,from:box?'nursery':'field',season});
      };
    }
  }
  return {stop,inspect,fishing,tide,get casting(){return !!cast}};
})();
