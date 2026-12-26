// Home practice uses the existing Shushan cover and the same field recording
// as the game. It must never start a scene, open an album or award a sighting.
(()=>{
  'use strict';
  const by=id=>document.getElementById('lesson'+id);
  const lesson=by(''),field=by('Field'),photo=by('Photo'),listen=by('Listen'),
    raise=by('Raise'),shoot=by('Shoot'),again=by('Again'),go=by('Go');
  const entry=document.getElementById('enterSite');
  const phone=()=>location.protocol!=='feather:'&&matchMedia('(pointer:coarse)').matches;
  const eye={x:.68,y:.283},ratio=1672/941;
  let stage,dx,dy,w,h,drag,focusTimer,locked,caption;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  function resetFocus(){
    clearTimeout(focusTimer);focusTimer=null;locked=false;
    lesson.classList.remove('focused');shoot.disabled=true;
  }
  function instructions(name,title,text,signal){
    if(caption===name)return;
    caption=name;
    by('Title').textContent=title;
    by('Text').textContent=text;
    by('Signal').textContent=signal;
  }
  // Practice can begin while the 3D scripts are still downloading.
  FieldAccount.ready.then(()=>{by('Open').disabled=false});
  const syncEntry=()=>{
    go.disabled=entry.disabled;
    go.querySelector('span').textContent=entry.disabled?'加载中…':'进入游戏';
  };
  new MutationObserver(syncEntry).observe(entry,{attributes:true,attributeFilter:['disabled']});
  syncEntry();
  function draw(){
    if(!lesson.open||!w||!h)return;
    const zoom=stage>=3?1.48:1;
    const width=Math.max(w*1.81,h*1.87*ratio)*zoom,height=width/ratio;
    // dx/dy track the subject in field coordinates, including after rotation.
    const x=clamp(dx*w*zoom,Math.max(-w*.36,w/2-(1-eye.x)*width),w*.36);
    const y=clamp(dy*h*zoom,-h*.32,Math.min(h*.32,eye.y*height-h/2));
    dx=x/w/zoom;dy=y/h/zoom;
    photo.style.width=width+'px';
    photo.style.transform='translate3d('+(w/2+x-eye.x*width)+'px,'+(h/2+y-eye.y*height)+'px,0)';
    const distance=Math.hypot(x,y);
    const near=distance<=Math.max(15,Math.min(w,h)*.078);
    by('Arrow').style.transform='rotate('+Math.atan2(y,x)+'rad)';
    by('Arrow').hidden=near||stage===1||stage===4;
    if(stage===2)raise.querySelector('span').textContent=near?'举镜':'帮我对准';
    lesson.classList.toggle('aligned',near);
    if(stage===1){
      instructions('listen','听声找鸟',phone()?'左手推摇杆行走，右手滑屏转向。先点「听声」，看看鸟在哪个方向。':'用 WASD 行走，按住左键拖动画面。先点「听声」或按 H 找到鸟的方向。','仙八色鸫');
    }else if(stage===2){
      if(near)instructions('ready','举起相机',phone()?'白点已对准鸟眼。点金色的「举镜」，放大观察。':'按 Q 或点「举镜」放大观察。实拍时也可以按住右键或 F。','已对准');
      else instructions('find','对准鸟眼',phone()?'在左侧画面上顺着金色箭头滑动，把白点对准鸟眼。也可以轻点鸟眼。':'按住左键，把鸟眼拖到白点上。也可以用方向键微调。','仙八色鸫');
    }else if(stage===3){
      if(!near){
        resetFocus();
        instructions('adjust','微调焦点',phone()?'放大后更容易偏离。跟着金色箭头慢慢滑动，让鸟眼回到框里。':'拖动画面，把鸟眼移回对焦框。','等待对准');
      }else if(locked){
        instructions('locked','按下快门',phone()?'绿框表示已经合焦。点白色快门，拍下这只仙八色鸫。':'绿框亮了。点白色快门或按空格拍摄。','已合焦');
      }else if(!focusTimer){
        instructions('focusing','保持稳定','让鸟眼留在取景框里，等框变绿。','正在对焦');
        focusTimer=setTimeout(()=>{
          locked=true;shoot.disabled=false;lesson.classList.add('focused');
          BirdSound.focus();draw();
        },480);
      }
    }else instructions('done','拍到了！','这是练习照，不消耗电量。进地图拍清楚一种鸟，就能点亮它的图鉴。','仙八色鸫  ·  练习照');
  }
  function step(n){
    drag=null;resetFocus();stage=n;
    lesson.dataset.step=n;
    listen.hidden=n!==1;raise.hidden=n!==2;shoot.hidden=n!==3;
    again.hidden=go.hidden=n!==4;
    by('Exit').textContent=n===4?'返回主页':'退出练习';
    by('Count').textContent=n===4?'练习完成':'0'+n+'  /  03';
    lesson.querySelectorAll('.lessonProgress b').forEach((b,i)=>b.classList.toggle('lit',i<n));
    if(n===1){
      dx=.18;dy=-.13;
      BirdSound.unlock();
      BirdSound.call(18,.55,.21,{ambient:true,valid:()=>lesson.open});
    }
    if(n===4)BirdSound.shutter();
    draw();
    (n===1?listen:n===4?go:field).focus({preventScroll:true});
  }
  function fit(){
    drag=null;w=field.clientWidth;h=field.clientHeight;draw();
  }
  const retry=by('Retry');
  function loadPhoto(){
    retry.hidden=true;
    listen.disabled=true;
    by('Signal').textContent='正在准备练习画面…';
    photo.src=window.XUNYU_ASSETS?.shushan||'assets/shushan.webp?v='+window.XY_FILES.rev['shushan.webp'];
  }
  photo.onload=()=>{
    listen.disabled=false;
    if(stage===1)by('Signal').textContent='仙八色鸫';
  };
  photo.onerror=()=>{retry.hidden=false;by('Signal').textContent='可退出后再试'};
  retry.onclick=loadPhoto;
  by('Open').onclick=()=>{
    // Respect the existing audio preference even before game.js initializes.
    try{BirdSound.enable(localStorage.getItem('xy:volume')!=='off')}catch{}
    lesson.showModal();w=field.clientWidth;h=field.clientHeight;
    step(1);
    if(!photo.naturalWidth)loadPhoto();
  };
  const onResize=()=>{if(lesson.open)fit()};
  if(window.ResizeObserver)new ResizeObserver(onResize).observe(field);
  else window.addEventListener('resize',onResize);
  by('Exit').onclick=()=>lesson.close();
  lesson.addEventListener('close',()=>{
    if(lesson.open)return;
    drag=null;resetFocus();BirdSound.stop();
  });
  listen.onclick=()=>step(2);
  raise.onclick=()=>{
    if(!lesson.classList.contains('aligned')){
      drag=null;dx=dy=0;draw();return;
    }
    step(3);
  };
  shoot.onclick=()=>step(4);
  again.onclick=()=>step(1);
  go.onclick=()=>{lesson.close();entry.click()};
  const practicing=()=>stage===2||stage===3;
  function move(x,y){
    const gain=stage===3?.45:1;
    dx+=gain*x/w;dy+=gain*y/h;draw();
  }
  function point(e){
    const r=field.getBoundingClientRect();
    return document.documentElement.classList.contains('turned')
      ?[e.clientY-r.top,r.right-e.clientX]:[e.clientX-r.left,e.clientY-r.top];
  }
  field.onpointerdown=e=>{
    if(!practicing()||e.button!==0||drag)return;
    const [x,y]=point(e);
    drag={id:e.pointerId,x,y,moved:0};
    field.setPointerCapture(e.pointerId);
  };
  field.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const [x,y]=point(e),mx=x-drag.x,my=y-drag.y;
    drag.moved+=Math.hypot(mx,my);
    drag.x=x;drag.y=y;
    // Touch turns the camera. With a mouse, a left drag grabs the picture.
    const sign=e.pointerType==='mouse'?1:-1;
    move(mx*sign,my*sign);
  };
  field.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    const [x,y]=point(e);
    const zoom=stage===3?1.48:1;
    if(drag.moved<6&&Math.hypot(x-(.5+dx*zoom)*w,y-(.5+dy*zoom)*h)<Math.max(24,h*.11)){
      dx=dy=0;draw();
    }
    drag=null;
  };
  field.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null};
  lesson.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'){e.preventDefault();lesson.close();return}
    if(stage===1&&e.key.toLowerCase()==='h'){listen.click();return}
    if(!practicing())return;
    const dir={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[1,0],ArrowRight:[-1,0]}[e.key];
    if(dir){
      e.preventDefault();
      const speed=e.shiftKey?3:10;
      move(dir[0]*speed,dir[1]*speed);
    }
    if(e.code==='KeyQ'||e.key.toLowerCase()==='q'){
      e.preventDefault();
      if(!e.repeat){if(stage===2)raise.click();else step(2)}
      return;
    }
    if(e.target===field&&!e.repeat&&['Enter',' ','f','F'].includes(e.key)){
      e.preventDefault();(stage===2?raise:shoot).click();
    }
  });
})();
