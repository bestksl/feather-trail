// Three shots on one outing. Only album IDs are kept, never copies of photos.
const BirdWalk=(()=>{
  // Curated neighbours, using the same survey points as the map and navigator.
  const routes=[
    ['街巷到松林',29,22,4],['北岭听风',22,4,9],['林荫环山',4,0,1],
    ['半山寻声',9,13,8],['云径登顶',13,5,10],['东坡拾级',1,39,11],
    ['湖畔掠影',3,2,31],['湾畔长焦',2,31,40],['林间望水',37,2,3],
    ['西园花影',24,28,27],['桃岛水色',25,27,26],['北塘寻声',24,34,33],
    ['桥边林语',32,30,12],['西脊穿林',18,17,8],['茶亭歇脚',8,16,19],
    ['南塘漫步',35,38,7],['南门花径',23,15,6],['南湖听水',23,7,15],
    ['寺外山色',20,6,15],['南麓访寺',23,6,21],
    ['园中探羽',36,42,41],['林下探园',36,41,43],['从栈桥到鸟园',7,36,41]
  ];
  let active=null,inside=null;
  const available=()=> (cam.place===4||cam.place===5)&&Shushan.big&&!LiveRoom.self&&!BirdRace.running;
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const count=()=>active.stops.filter(s=>s.id).length;
  const hasBird=()=>active.stops.some(s=>s.bird!=null);
  const complete=()=>count()===3&&hasBird();
  function label(){
    if(!active)return '三站组照';
    return complete()?'回看三站':count()===3?'寻羽 · 补拍鸟':'三站组照 · '+count()+'/3';
  }
  function propose(previous){
    const plans=routes.filter(route=>route!==previous).map(route=>{
      const stops=route.slice(1).map(i=>({point:Shushan.stations[i]}));
      const nearest=Math.min(...stops.map(s=>dist(cam,s.point)));
      if(dist(cam,stops[2].point)<dist(cam,stops[0].point))stops.reverse();
      // Shrink the capture circles in tight quarters such as the zoo. A burst
      // from one position must never count towards two neighbouring stops.
      for(const s of stops)s.radius=Math.floor(Math.min(90,...stops.filter(t=>t!==s).map(t=>.46*dist(s.point,t.point))));
      return {route,stops,nearest};
    }).sort((a,b)=>a.nearest-b.nearest);
    const nearby=plans.filter(p=>p.nearest<=plans[0].nearest+180).slice(0,4);
    return nearby[Math.floor(Math.random()*nearby.length)];
  }
  function frame(){
    if(!active||!available()||complete())return null;
    return active.stops.find(s=>dist(cam,s.point)<=s.radius)||null;
  }
  function visit(){
    if(!active)return;
    const s=frame();
    if(s&&s!==inside&&(!s.id||!hasBird()))
      toast(s.point.name+' · '+(s.id||count()===2&&!hasBird()?'试着拍一只鸟':'举镜拍下这里的鸟或风景'),2800);
    inside=s;
  }
  // The stop object is captured at shutter release. Saving can finish much
  // later, even after switching parks, changing route or riding elsewhere.
  function record(s,p){
    if(!s||!active?.stops.includes(s)||!available()||p.place!==cam.place||complete())return;
    if(s.id&&(s.bird!=null||p.bird==null))return;
    s.id=p.id;s.bird=p.bird;
    const next=active.stops.find(t=>!t.id);
    const message=complete()?'三站组照完成 · 到相册回看':
      next?'寻羽 '+count()+'/3 · 可去'+next.point.name:'三站风景已齐 · 任一站再拍只鸟';
    // A touch toast would dismiss the clickable photo preview while aiming.
    if(!$('receipt').hidden)$('receiptText').textContent=message;
    else if(!dialog.open)toast(message,3500);
  }
  function reset(){
    if(active?.pin&&Waypoint.goal===active.pin)Waypoint.clear();
    active=inside=null;
  }
  function open(plan=active||propose()){
    if(!available())return;
    const current=plan===active;
    const done=current&&complete();
    const rows=plan.stops.map(({point,id,bird,radius},i)=>{
      const distance=Math.round(World.metres(dist(cam,point)));
      const note=id?(bird==null?'已拍风景':'已拍 · '+birds[bird].name):cam.place===5?point.night:point.day;
      return '<button data-walk="'+i+'"><b>'+(id?'✓':i+1)+'</b><span><strong>'+point.name+'</strong><small>'+note+'</small></span><em>'+
        (dist(cam,point)<=radius?'已到站':distance+' m')+'</em></button>';
    });
    panel('三站组照',plan.route[0],'<p>'+(done?'三站组照已完成，照片可在相册查看。':
      current&&count()===3?'三站风景已齐，任选一站补拍一只鸟。':'点站名标记位置。每站拍一张，其中至少一张拍到鸟，顺序不限。')+'</p>'+
      '<div class="walkStops">'+rows.join('')+'</div><div class="walkActions">'+
      '<button id="rerollWalk">'+(current?'看看别的路线':'换条路线')+'</button>'+
      (active?'<button id="endWalk">'+(current?'结束散步':'返回当前路线')+'</button>':'')+
      '<small>'+(current?'本次散步 · '+count()+'/3':'点站名'+(active?'替换当前路线':'开始散步'))+'</small></div>','walkPanel');
    dialog.querySelectorAll('[data-walk]').forEach((button,i)=>{
      const stop=plan.stops[i],photo=stop.id&&photos.find(p=>p.id===stop.id);
      if(photo){
        const img=document.createElement('img');
        img.alt='';img.src=photo.thumb;
        button.querySelector('b').replaceWith(img);
      }
      button.onclick=()=>{
        if(!available()||!Waypoint.mark(stop.point))return;
        active=plan;active.pin=stop.point;inside=null;
        FieldMap.confirmSelection();
        visit();
      };
    });
    $('rerollWalk').onclick=()=>open(propose(plan.route));
    if(active)$('endWalk').onclick=()=>{
      if(!current)return open(active);
      reset();dialog.close();toast('散步结束 · 拍过的照片仍在相册');
    };
  }
  return {available,label,open,frame,record,visit,reset};
})();
