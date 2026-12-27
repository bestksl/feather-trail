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
  const cue=by('Cue'),review=by('Review'),routes=by('Routes'),modes=by('Modes'),map=by('Map');
  const resetZoom=FieldMedia.zoom(review);
  let burst,shots,source,lift;
  function stop(){
    clearInterval(burst);burst=null;source=null;
  }
  // Practice never writes image data. Only the count and sound change.
  function capture(id){
    if(stage!==3||!locked||source!=null)return;
    shotGesture=typeof id==='number'||id==='left';
    source=id;drag=null;
    function frame(){
      by('Signal').textContent='已拍 '+(++shots)+' 张 · 松开结束';
      BirdSound.shutter();
    }
    frame();burst=setInterval(frame,180);
  }
  function release(id){
    if(id===source&&stage===3)step(4);
  }
  function draw(){
    if(!lesson.open||!w||!h||stage>=4)return;
    const zoom=stage===3?1.48:1;
    const width=Math.max(w*1.81,h*1.87*ratio)*zoom,height=width/ratio;
    const x=clamp(dx*w*zoom,Math.max(-w*.36,w/2-(1-eye.x)*width),w*.36);
    const y=clamp(dy*h*zoom,-h*.32,Math.min(h*.32,eye.y*height-h/2));
    dx=x/w/zoom;dy=y/h/zoom;
    photo.style.width=width+'px';
    photo.style.transform='translate3d('+(w/2+x-eye.x*width)+'px,'+(h/2+y-eye.y*height)+'px,0)';
    const near=Math.hypot(x,y)<=Math.max(15,Math.min(w,h)*.078);
    by('Arrow').style.transform='rotate('+Math.atan2(y,x)+'rad)';
    by('Arrow').hidden=near||stage===1;
    const sight=by('Sight').style;
    sight.left=stage===3&&near?w/2+x+'px':'50%';
    sight.top=stage===3&&near?h/2+y+'px':'50%';
    by('Center').hidden=stage!==3||near;
    lesson.classList.toggle('aligned',near);
    if(stage===1){
      instructions('listen','听声找鸟',phone()?'左手推摇杆行走，右手滑屏转向。点「听声」，看看附近哪只鸟在叫。':'用 WASD 行走，按住左键拖动画面。点「听声」或按 H 找附近的鸟。','仙八色鸫');
    }else if(stage===2){
      const angle=Math.round(dx*185);
      cue.style.setProperty('--cue-angle',angle+'deg');
      cue.classList.toggle('centered',near);
      cue.querySelector('small').textContent=(Math.abs(angle)<12?'正前方':angle>0?'右前方':'左前方')+' · 18 米';
      raise.querySelector('span').textContent=near?'举镜':'帮我对准';
      if(near)instructions('ready','举起相机',phone()?'方向卡变绿了。点金色「举镜」放大观察。':'按 Q 或点「举镜」。也可以按住 F 或鼠标右键，松开收镜。','已对准');
      else instructions('find','跟着箭头找',phone()?'左上角看方向和距离。顺着金箭头滑动画面，把白点移到鸟眼上。':'左上角看方向和距离。按住左键把鸟眼拖到白点上，方向键可微调。','试试轻点鸟眼');
    }else if(source==null){
      if(!near){
        resetFocus();
        instructions('adjust','微调焦点',phone()?'顺着箭头慢慢滑动，让鸟眼回到框里。':'拖动画面，把鸟眼移回对焦框。','等待对准');
      }else if(locked){
        instructions('locked','试试长按连拍',phone()?'绿框亮了！按住白色快门连拍，松开就停。轻点只拍一张。':'绿框亮了！按住鼠标左键或空格连拍，松开就停。轻点快门拍一张。','鸟眼已合焦');
      }else if(!focusTimer){
        instructions('focusing','保持稳定','让鸟眼留在取景框里，等框变绿。','正在对焦');
        focusTimer=setTimeout(()=>{
          locked=true;shoot.disabled=false;lesson.classList.add('focused');
          BirdSound.focus();draw();
        },480);
      }
    }
  }
  function step(n){
    stop();drag=null;lift=null;resetFocus();stage=n;
    lesson.dataset.step=n;
    listen.hidden=n!==1;raise.hidden=n!==2;shoot.hidden=n!==3;
    cue.hidden=n!==2;by('Tag').hidden=n!==1;
    by('Center').hidden=true;
    again.hidden=review.hidden=n!==4;
    map.hidden=go.hidden=n<4;routes.hidden=n!==5;modes.hidden=true;
    map.querySelector('span').textContent=n===5?'返回照片':'试试导航';
    by('Exit').textContent=n>=4?'返回主页':'退出练习';
    by('Count').textContent=n>=4?'练习完成':'0'+n+'  /  03';
    lesson.querySelectorAll('.lessonProgress b').forEach((b,i)=>b.classList.toggle('lit',i<n));
    field.setAttribute('aria-label',n===5?'点选示意图上的目的地':n===4?'练习照，点按放大或还原':'练习取景区，可拖动或使用方向键调整视角');
    if(n===1){
      shotGesture=false;shots=0;dx=.18;dy=-.13;
      BirdSound.unlock();
      BirdSound.call(18,.55,.21,{ambient:true,valid:()=>lesson.open&&stage<4});
    }
    if(n===4){
      const img=review.querySelector('img');
      if(img.src!==photo.src)img.src=photo.src;
      resetZoom();
      instructions('review','拍到了 '+shots+' 张',(phone()?'双指放大看细节。实拍后打开相册，':'点照片放大检查。实拍后按 P 打开相册，')+'选「下载原图」保存。','练习照 · 不入册，不耗电');
    }
    if(n===5){
      delete routes.dataset.to;
      for(const btn of lesson.querySelectorAll('#lessonRoutes button,#lessonModes button'))btn.setAttribute('aria-pressed','false');
      instructions('route','想去哪里？',(phone()?'点小地图展开':'按 N 展开地图')+'，长按可放大选点。在左图点「山亭」或「湖畔」试试。','导航示意 · 请选择目的地');
    }
    draw();
    (n===1?listen:n===4?go:n===5?routes.querySelector('button'):field).focus({preventScroll:true});
  }
  map.onclick=()=>step(stage===5?4:5);
  for(const btn of routes.querySelectorAll('button'))btn.onclick=()=>{
    routes.dataset.to=btn.dataset.to;modes.hidden=false;
    for(const target of routes.querySelectorAll('button'))target.setAttribute('aria-pressed',target===btn);
    for(const mode of modes.children)mode.setAttribute('aria-pressed','false');
    instructions(btn.dataset.to,'去'+btn.textContent,'选一种出行方式，看看怎么到达。','起点 → '+btn.textContent);
  };
  const trips=['约 3 秒到附近路边，再跟箭头步行。下次乘车需等 30 秒。',
    '自动沿路骑行。途中可接管，停稳后点「下车」再举镜。',
    '跟着方向箭头自己走，路上随时可以停下拍鸟。'];
  [...modes.children].forEach((btn,i)=>btn.onclick=()=>{
    for(const mode of modes.children)mode.setAttribute('aria-pressed',mode===btn);
    instructions('trip'+i,btn.textContent,trips[i],'前往'+routes.querySelector('[aria-pressed=true]').textContent+' · '+btn.textContent);
  });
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
    stop();drag=null;lift=null;resetFocus();resetZoom();BirdSound.stop();
  });
  listen.onclick=()=>step(2);
  function center(){drag=null;dx=dy=0;draw()}
  by('Center').onclick=center;
  raise.onclick=()=>{if(lesson.classList.contains('aligned'))step(3);else center()};
  function holdLens(id){
    if(stage!==2)return;
    step(3);lift=id;
  }
  function endInput(id){
    release(id);
    if(lift===id){
      if(source!=null)release(source);
      else step(2);
    }
  }
  // Touch browsers can retarget the compatibility click to the Enter
  // button now under the finger. Require a fresh press after a shot.
  let shotGesture=false;
  lesson.addEventListener('pointerdown',()=>{shotGesture=false},true);
  lesson.addEventListener('click',e=>{
    if(shotGesture&&e.detail&&stage===4){
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  shoot.onpointerdown=e=>{
    if(e.button!==0||!locked)return;
    shoot.setPointerCapture(e.pointerId);capture(e.pointerId);
  };
  // Native keyboard and assistive activation have no pointerdown.
  shoot.onclick=()=>{if(stage===3&&locked&&source==null){capture('click');release('click')}};
  lesson.oncontextmenu=e=>e.preventDefault();
  function cancel(){
    drag=null;
    if(!lesson.open)return;
    if(source!=null)step(4);
    else if(lift!=null)step(2);
  }
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()});
  lesson.addEventListener('pointerup',e=>{
    if(e.button===2)endInput('mouse');
    else endInput(e.pointerId);
  });
  for(const type of ['pointercancel','lostpointercapture'])lesson.addEventListener(type,e=>{
    if(e.pointerId===drag?.id)drag=null;
    endInput(e.pointerId);
    if(e.pointerType==='mouse'){endInput('left');endInput('mouse')}
  });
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
    if(!practicing()||drag||source!=null)return;
    if(e.button===2&&stage===2){
      field.setPointerCapture(e.pointerId);holdLens('mouse');return;
    }
    if(e.button!==0)return;
    if(e.pointerType==='mouse'&&stage===3&&locked){
      field.setPointerCapture(e.pointerId);capture(e.pointerId);return;
    }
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
  // A second mouse button does not start another pointer sequence.
  lesson.addEventListener('mousedown',e=>{
    if(lift==='mouse'&&e.button===0&&e.target===field)capture('left');
  });
  lesson.addEventListener('mouseup',e=>{
    if(e.button===0)endInput('left');
    if(e.button===2)endInput('mouse');
  });
  lesson.addEventListener('keyup',e=>{
    if(e.code==='Space')endInput('space');
    if(e.code==='KeyF')endInput('f');
  });
  lesson.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Escape'){e.preventDefault();lesson.close();return}
    if(stage===1&&e.key.toLowerCase()==='h'){listen.click();return}
    if(!practicing())return;
    if(source!=null){e.preventDefault();return}
    if(e.code==='KeyF'){
      e.preventDefault();if(!e.repeat){if(stage===2)holdLens('f');else step(2)}return;
    }
    if(e.code==='Space'&&stage===3&&(e.target===field||e.target===shoot)){
      e.preventDefault();if(!e.repeat)capture('space');return;
    }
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
    if(e.target===field&&!e.repeat&&['Enter',' '].includes(e.key)){
      e.preventDefault();(stage===2?raise:shoot).click();
    }
  });
})();
