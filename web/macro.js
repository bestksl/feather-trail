// The macro finder borrows the walking scene. Its optics are in millimetres,
// while the bird simulation, map, renderer and clock stay live.
const Macro=(()=>{
  'use strict';
  const {species,names,patches,routes}=MacroField;
  const apertures=[2.8,4,5.6,8,11,16];
  const view={mm:100,sensor:36,ratio:1,at:new THREE.Vector3(),tilt:0,az:0,aspect:1,mix:1,origin:null};
  const af={x:.5,y:.5,hit:null,eye:false,since:0,depth:0,tapped:false};
  const track=new MicroTrack();
  const fingers=new Map(),blocked=[],approach=[];
  let root,stage,subject,site,wasInField=false,active=false,wide=false,angle=false,saving=false;
  let archiveReady,previousFocus,w,h,aperture=8,raf,t=0,prev=0,reticleTime=0,dirty=false;
  let toastTimer,disturbance=false,receiptTimer,latest,session=0;
  let raisedView,lastFrame,pending,glide=1;
  const distance=()=>view.mm*(1+1/view.ratio);
  const speed=()=>subject?.airborne?'1/125':site===5?'1/250':'1/500';
  const iso=()=>Math.max(100,Math.round((site===5?1600:400)*(aperture/8)**2*(subject?.airborne?(site===5?.5:.25):1)/50)*50);
  const locked=()=>af.hit&&(t-af.since)*CameraKit.macro.drive.af>=(af.hit.spot.airborne ? .075 : .18);
  const shortcut=(text,key)=>touchDisplay.matches?text:text+' ('+key+')';
  function mark(msg,ms=2600,keepWhilePanning=false){
    clearTimeout(toastTimer);disturbance=keepWhilePanning;
    $('microToast').textContent=msg;$('microToast').hidden=!msg;
    if(msg)toastTimer=setTimeout(()=>mark(''),ms);
  }
  function init(){
    root=document.createElement('section');root.id='microView';root.hidden=true;
    root.setAttribute('aria-label','微距取景');root.tabIndex=-1;
    camera.append(root);
    root.innerHTML=`
      <div id="microScene" aria-label="微距取景器"></div>
      <div class="miVignette"></div>
      <div id="microPins"></div><button id="microClue" hidden></button>
      <div id="microAf" hidden><i></i><i></i><i></i><i></i></div>
      <div class="miTop">
        <button id="microExit" title="${shortcut('退出微距','Esc')}" aria-label="退出微距">${icon('back')}<span>返回</span></button>
        <div class="miBrand">${icon('butterfly')}微距</div>
        <span class="miPlace" id="microPlace"></span>
        <button id="microTele" title="选择装备">${icon('swap')}<span>装备</span></button>
        <button id="microKit" title="${shortcut('选择两套器材','K')}" aria-label="选择两套器材" aria-haspopup="dialog">${icon('camera')}<span>器材</span></button>
        <button id="microGuide" title="${shortcut('昆虫图鉴','B')}">${icon('book')}<span>昆虫图鉴</span><b id="microProgress"></b></button>
        <button id="microPhotos" title="${shortcut('微距相册','P')}" aria-label="微距相册">${icon('image')}<span>相册</span></button>
        <button id="microHelp" aria-label="微距操作指南">${icon('help')}</button>
      </div>
      <div class="miTrack">
        <button id="microPrev" aria-label="${shortcut('上一处','Q')}">${icon('back')}</button>
        <button id="microInfo" title="查看昆虫资料"><small id="microPatch"></small><strong id="microName"></strong></button>
        <button id="microNext" aria-label="${shortcut('下一处','E')}">${icon('next')}</button>
      </div>
      <div class="miExposure">
        <span id="microStatus"></span>
        <div><span id="microBody"></span><button id="microLens" title="更换微距镜头"></button>
        <button id="microAperture" title="${shortcut('调整光圈','I')}"></button>
        <small id="microMeta"></small></div>
      </div>
      <div class="miRight">
        <div class="miZoom">
          <button id="microIn" aria-label="放大">${icon('plus')}</button>
          <span id="microRatio"></span>
          <button id="microOut" aria-label="缩小">${icon('minus')}</button>
        </div>
        <button id="microShoot" title="${shortcut('拍摄','空格')}" aria-label="拍摄，按住连拍">${icon('camera')}<span>连拍</span></button>
      </div>
      <div class="miTools">
        <button id="microWide" title="${shortcut('查看本地昆虫','F')}"></button>
        <button id="microMove" title="切换拖动方式" aria-pressed="false"></button>
        <button id="microReset" title="${shortcut('恢复构图','R')}" aria-label="恢复构图">${icon('focus')}</button>
      </div>
      <div id="microToast" role="status" hidden></div>
      <i class="fvCell microCell"></i>
      <div id="microFlash"></div>
      <button id="microReceipt" aria-label="查看刚拍的照片" hidden><img alt=""><span></span></button>
      <div id="microTips" hidden><div>
        <h2>${icon('butterfly')}微距取景</h2>
        <p><b>换机</b>　点「器材」分别装备 A 长焦和 B 微距。点「装备」选「长焦套装」<span class="miKeys">或按 Z</span>切回拍鸟。</p>
        <p><b>找虫</b>　走近花草，留意低处的动静。换上微距后，点虫子或对准它举镜。点「找虫」可查阅本地昆虫的习性。</p>
        <p><b>构图</b>　拖动画面平移，切到「转角」可绕虫观察。双指捏合或点 ± 调倍率<span class="miKeys">，也可用滚轮</span>。靠得太快可能惊动昆虫，稍等它会回来。</p>
        <p><b>对焦</b>　点虫身，绿框亮起后按快门。对准复眼更清晰。点焦距切换镜头，点光圈调整景深，F 值越大清晰范围越宽。</p>
        <p><b>抓拍飞行</b>　等昆虫自行起飞。滑动跟住它，让虫身留在对焦框内。绿框亮起后轻点拍一张，按住快门持续连拍，松开停止。跟丢了就缩小倍率。</p>
        <p><b>收集</b>　对焦 45 分，构图 30 分，主体大小 25 分。点虫名看资料和佳作。照片保存在本机，可在微距相册中备份。</p>
        <p class="miKeys">Q / E 换目标　W / S 调倍率　A / D 转角　R 复位　空格拍摄　Esc 返回</p>
        <button id="microGotIt">继续拍摄</button>
      </div></div>`;
    if(touchDisplay.matches)root.querySelectorAll('.miKeys,kbd').forEach(el=>el.remove());
    KitSwap.picker(switchToMacro,switchToTele);
    $('microKit').onclick=CameraKit.open;
    $('microLink').onclick=()=>archive($('panelTitle').textContent==='我的相册'?'album':'guide');
    $('microExit').onclick=back;
    $('microPrev').onclick=()=>step(-1);$('microNext').onclick=()=>step(1);
    $('microInfo').onclick=()=>archive('guide',subject.id);
    $('microGuide').onclick=()=>archive('guide');
    $('microPhotos').onclick=()=>archive('album');
    $('microReceipt').onclick=()=>archive('photo',latest);
    $('microHelp').onclick=()=>tips(true);
    $('microGotIt').onclick=()=>tips(false);
    $('microTips').onclick=e=>{if(e.target===$('microTips'))tips(false)};
    $('microWide').onclick=overview;
    $('microClue').onclick=()=>frame(subject);
    $('microReset').onclick=()=>frame(subject);
    $('microMove').onclick=()=>movement(!angle);
    $('microIn').onclick=()=>zoom(1.18);$('microOut').onclick=()=>zoom(1/1.18);
    $('microLens').onclick=()=>{
      CameraKit.cycleMacro();updateKit();
    };
    $('microAperture').onclick=()=>{
      aperture=apertures[(apertures.indexOf(aperture)+1)%apertures.length];
      change();mark('F'+aperture+(aperture<6?' · 浅景深，突出复眼':' · 扩大清晰范围，保留更多细节'),1800);
    };
    const shutter=$('microShoot');
    shutter.oncontextmenu=e=>e.preventDefault();
    shutter.onpointerdown=e=>{
      if(e.button!==0||track.burst)return;
      e.preventDefault();shutter.setPointerCapture(e.pointerId);press(e.pointerId);
    };
    shutter.onpointermove=e=>{
      if(track.burst?.source!==e.pointerId)return;
      const r=shutter.getBoundingClientRect();
      if(Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)>r.width/2)track.release(e.pointerId);
    };
    shutter.onpointerup=shutter.onpointercancel=shutter.onlostpointercapture=e=>track.release(e.pointerId);
    shutter.onclick=e=>{if(!e.detail&&!e.pointerType)shoot()};
    window.addEventListener('keydown',keyboard,true);
    window.addEventListener('keyup',e=>{if(e.key===' ')track.release('space')},true);
    const release=()=>{prev=0;fingers.clear();track.burst=null};
    window.addEventListener('blur',release);
    document.addEventListener('visibilitychange',release);
  }
  function press(source){
    // Resting a second finger on the finder while pressing the shutter
    // must never leave a stray autofocus tap when the fingers come up.
    for(const f of fingers.values())f.drag=true;
    if(!saving&&!track.burst)shoot(source);
  }
  function readKit(){
    const {body,optic}=CameraKit.macro;
    view.mm=optic.mm;view.sensor=36/body.crop;
    $('microBody').textContent=body.model;
    $('microKit').title=shortcut(body.mark+' '+body.model+' · '+optic.name,'K');
    $('microLens').title='切换微距镜头 · '+body.model+' · 等效 '+optic.spec;
    $('microTele').title='选择装备 · 当前为微距套装';
  }
  function updateKit(){
    track.burst=null;fingers.clear();
    const old=view.sensor;
    readKit();
    // A body change should preserve the subject's size in the frame.
    view.ratio=clamp(view.ratio*view.sensor/old,.07,2);
    af.hit=null;approach.length=0;change();audio.zoom();
    KitSwap.notify(true);
  }
  function visit(place,id){
    if(active){raisedView=null;close()}
    const request=pending={place,id};
    // Atlas resolves the initial visit asynchronously. A return to the
    // current site can also complete synchronously without reloading it.
    function afterArrival(){
      if(pending!==request)return;
      if(ready){arrived();return}
      if(!$('loadError').hidden||!$('atlas').hidden){pending=null;return}
      requestAnimationFrame(afterArrival);
    }
    requestAnimationFrame(afterArrival);
    if(!$('atlas').hidden)Atlas.startField(place);
    else if(ready&&place!==cam.place)locationChange(place);
    else if(ready)arrived();
  }
  function arrived(){
    const request=pending;pending=null;
    if(!request||request.place!==cam.place)return;
    FieldInsects.seek(request.id);
  }
  function switchToMacro(point=null){
    if(cam.bio){toast('收回设备后可拍摄微距');return}
    if(KitSwap.busy||active||dialog.open)return;
    if(!ready||cam.ride||cam.aboard||LiveRoom.self||shooting){
      if(cam.ride||cam.aboard)toast('下车或上岸后，沿路边花草找虫');
      return;
    }
    if(FieldInsects.searching&&!point){
      KitSwap.run(false,()=>{FieldInsects.search(false);hideTips()});return;
    }
    const searching=FieldInsects.searching;
    // nearby() may lower the B finder. Save its projection before that.
    const from=World.field.camera.clone();
    const spot=FieldInsects.nearby(point?.x,point?.y);
    if(!spot){
      if(point){toast('走近一点，再对准虫子',1350);return}
      // A telephoto discovery beyond working distance stays under the
      // sights of the B prime. Walk closer without having to find it again.
      const aimed=hold&&!travel&&FieldInsects.target(undefined,undefined,true)?
        {yaw:cam.yaw,pitch:cam.pitch}:null;
      const search=()=>{
        if(hold||travel)releaseAll();
        FieldInsects.search(true,!!aimed);
        if(aimed)lift(touchDisplay.matches?'button':'swap',cam.w/2,cam.h/2,null,aimed);
      };
      KitSwap.run(true,search);
      return;
    }
    // Reuse a composition only at the same shooting position. Allow a little
    // camera sway, but never turn back to the old side of a flower after a step.
    const saved=lastFrame?.point===spot.point&&!spot.airborne&&
      lastFrame.eye.distanceToSquared(from.position)<.05*.05?lastFrame:null;
    // Keep the walking scene live until the old lens is below the frame.
    // Store the view now, since the user can release F during the gesture.
    const viewBefore=hold?{yaw:travel?.yaw??cam.yaw,pitch:travel?.pitch??cam.pitch}:null;
    const focusSpot=()=>{
      if(!ready||FieldInsects.current!==spot||!enter())return;
      raisedView=viewBefore;
      FieldInsects.refine(spot);
      $('microAf').className='';
      open(cam.place,spot.id,saved,from);
      if(stage&&KitSwap.busy)root.inert=true;
    };
    // Focusing a camera already in your hands is not a second exchange.
    if(searching){focusSpot();return}
    KitSwap.run(true,focusSpot,()=>{
      if(stage){root.inert=false;root.focus({preventScroll:true})}
    });
  }
  function back(){
    if(KitSwap.busy)return;
    if(stage)switchToTele();
    else close();
  }
  function switchToTele(thermal=false){
    if(KitSwap.busy||!stage||dialog.open)return;
    lastFrame=subject.airborne?null:{point:subject.point,eye:view.origin.position.clone(),
      at:view.at.clone(),density:view.ratio/view.sensor,
      az:view.az,tilt:view.tilt,x:af.x,y:af.y};
    track.burst=null;fingers.clear();root.inert=true;
    const start=view.mix;
    glide=1;
    if(!raisedView||thermal)view.origin=World.field.camera.clone();
    KitSwap.run(false,()=>{
      if(thermal){raisedView=null;KitSwap.heat(true)}
      close();
    },undefined,dip=>{
      if(!stage)return;
      blend(start*(1-dip));stage.setCamera(view);paint();
    });
  }
  function albumReady(){
    return archiveReady??=MacroAlbum.init(species,seek,resume,id=>MacroStage.thumbnail(id));
  }
  async function albumPhoto(id,insect,place){
    await albumReady();
    return MacroAlbum.lookup(id,insect,place);
  }
  function enter(){
    if(cam.bio){toast('收回设备后可拍摄微距');return false}
    if(active)return true;
    if(shooting||cam.ride||LiveRoom.self){
      if(dialog.open)dialog.close();
      toast(shooting?'请稍候，正在保存照片':cam.ride?'请先下车再拍微距':'请先离开真人房再拍微距');return false;
    }
    previousFocus=dialog.open?(ready?$('macroOpen'):$('enterSite')):document.activeElement;
    if(dialog.open)dialog.close();
    wasInField=ready;
    raisedView=ready&&hold?{yaw:travel?.yaw??cam.yaw,pitch:travel?.pitch??cam.pitch}:null;
    if(ready){exitRoam();releaseAll();dismissReceipt();hideTips();Atlas.hideNote();ready=false}
    active=true;session++;
    albumReady().then(progress);
    for(const el of camera.children)if(el!==root&&el.id!=='macroArchive'&&el.id!=='frameRate'&&el.id!=='clipSave'&&!el.inert){
      el.inert=true;blocked.push(el);
    }
    return true;
  }
  function close(){
    if(!active)return;
    active=false;root.hidden=true;fingers.clear();cancelAnimationFrame(raf);
    camera.classList.remove('focusingInsect');
    track.reset();root.classList.remove('miFlying');
    if(stage){stage.dispose();stage=null}
    glide=1;view.mix=1;view.origin=null;root.style.removeProperty('opacity');
    subject=null;af.hit=null;tips(false);mark('');clearTimeout(receiptTimer);
    $('microPins').replaceChildren();$('microReceipt').hidden=true;
    for(const el of blocked.splice(0))el.inert=false;
    if(wasInField){
      World.resize();PanGyro.reset();ready=true;frameTime=performance.now();CameraKit.resume();
      if(raisedView)lift(touchDisplay.matches?'button':'swap',cam.w/2,cam.h/2,null,raisedView);
    }
    (previousFocus?.offsetWidth&&previousFocus!==document.body?previousFocus:wasInField?$('macroOpen'):$('enterSite')).focus({preventScroll:true});
  }
  function blend(value){
    view.mix=value;
    // The world canvas is a sibling. Fade in just the macro instruments.
    root.style.opacity=String(clamp((value-.42)/.58,0,1));
  }
  function open(place,id,saved,from){
    if(!enter())return;
    try{
      if(!stage){
        root.hidden=false;camera.classList.add('focusingInsect');
        stage=MacroStage.create($('scene'));input($('microScene'));
        prev=0;t=clock;resize();raf=requestAnimationFrame(loop);
      }
      root.inert=false;root.focus({preventScroll:true});
      view.origin=from;view.mix=1;
      readKit();choose(place,id);
      if(saved){
        view.at.copy(saved.at);view.az=saved.az;view.tilt=saved.tilt;
        view.ratio=clamp(saved.density*view.sensor,.07,2);
        af.x=saved.x;af.y=saved.y;af.hit=null;change();
        stage.setCamera(view);focus();status();
      }
      glide=reduced.matches||document.hidden?1:0;
      if(!glide){
        af.hit=null;af.since=t;$('microAf').hidden=true;
        blend(0);stage.setCamera(view);
      }
      paint();audio.zoom();
      mark('');
    }catch(error){
      close();console.error(error);
      alert('微距取景无法打开，请检查浏览器的 WebGL 支持后重试。');
    }
  }
  function archive(tab,id){
    if(!enter())return;
    root.inert=true;fingers.clear();track.burst=null;$('microReceipt').hidden=true;
    const from=session;
    archiveReady.then(()=>{if(active&&from===session)MacroAlbum.open(tab,id)});
  }
  function resume(){
    root.inert=false;
    if(!stage){close();return}
    prev=0;progress();root.focus({preventScroll:true});
  }
  function seek(id,selected){
    const place=stage?site:wasInField?cam.place:Atlas.selected;
    const sites=species[id].sites;
    const local=sites.includes(place)&&(place!==0||wasInField);
    visit(selected>0&&sites.includes(selected)?selected:local?place:sites[0],id);
  }
  function progress(){
    $('microProgress').textContent=MacroAlbum.count+' / '+species.length;
    if(stage&&subject)label();
  }
  function tips(on){
    $('microTips').hidden=!on;prev=0;fingers.clear();track.burst=null;
    if(active)(on?$('microGotIt'):root).focus({preventScroll:true});
  }
  function resize(){
    w=root.clientWidth;h=root.clientHeight;view.aspect=w/h;dirty=true;
  }
  function label(){
    const item=species[subject.id];
    $('microPatch').textContent=patches[site];
    $('microName').textContent=item.name+(MacroAlbum.has(item.id)?' ✓':'');
    $('microInfo').title=item.latin+' · '+item.unit+' '+item.size+' mm';
  }
  function choose(place,id=routes[place][0]){
    if(cam.place!==place||FieldInsects.current?.id!==id)throw Error('昆虫不在当前取景位置');
    site=place;$('microPlace').textContent=names[place];
    $('microReceipt').hidden=true;
    frame(stage.spots.find(s=>s.id===id));
  }
  function step(d){
    guideTo(FieldInsects.next(d));
  }
  function guideTo(id){
    if(id===subject.id){frame(subject);return}
    raisedView=null;
    close();FieldInsects.seek(id);
  }
  function frame(s){
    fingers.clear();subject=s;wide=false;label();movement(false);
    track.reset();
    approach.length=0;$('microClue').hidden=true;$('microReceipt').hidden=true;
    $('microWide').innerHTML=icon('open')+'找虫';
    root.classList.remove('miWide');$('microPins').replaceChildren();
    const item=species[s.id],spread=item.unit==='翼展';
    stage.tick(t);view.at.copy(s.center).sub(s.foot).add(s.bug.root.position);
    // Approach from the photographer's actual side of the flower. No forced
    // spin to a pre-authored angle, even when walking from behind.
    const eyeLine=s.root.worldToLocal(view.origin.position.clone()).sub(view.at);
    view.az=Math.atan2(eyeLine.x,eyeLine.z);
    view.tilt=clamp(Math.atan2(eyeLine.y,Math.hypot(eyeLine.x,eyeLine.z)),spread?.69:.34,1.32);
    // Leave room for two more fine adjustments, even on a tiny ladybird.
    view.ratio=clamp(view.sensor*(spread?.5:.37)/item.size*Math.min(1,1.86/view.aspect),.07,1.54);
    af.hit=null;af.eye=false;af.tapped=false;af.x=af.y=.5;af.depth=distance();
    mark('');change();
    // Start over the thorax. On a raised body the centre may be empty.
    stage.setCamera(view);
    const eye=stage.eye(s);
    for(const f of [0,.25,.5,.75,1]){
      const x=.5+(eye.x-.5)*f,y=.5+(eye.y-.5)*f;
      if(stage.locate(x,y)?.spot===s){af.x=x;af.y=y;break}
    }
    focus();status();
  }
  function overview(){
    if(wide){frame(subject);return}
    wide=true;track.burst=null;fingers.clear();root.classList.add('miWide');$('microAf').hidden=true;
    $('microWide').innerHTML=icon('shrink')+'取景';
    $('microReceipt').hidden=true;mark('');
    $('microClue').textContent='选一种昆虫，回到林间自己找';
    $('microClue').hidden=false;
    const pins=$('microPins');pins.replaceChildren();
    for(const id of routes[site]){
      const button=document.createElement('button');
      button.textContent=species[id].name+(MacroAlbum.has(id)?' ✓':'');
      button.title=species[id].hint;
      button.onclick=()=>guideTo(id);pins.append(button);
    }
  }
  function change(){
    dirty=true;
    $('microLens').textContent=view.mm+' mm';
    $('microAperture').textContent='F'+aperture;
    $('microMeta').textContent=speed()+'　ISO '+iso()+'　'+(distance()/10).toFixed(1)+' cm';
    $('microRatio').textContent=view.ratio.toFixed(2)+'×';
  }
  function movement(rotate){
    angle=rotate;
    $('microMove').setAttribute('aria-pressed',String(rotate));
    $('microMove').innerHTML=(rotate?icon('drag')+'平移':icon('gyro')+'转角');
  }
  function disturb(){
    if(subject.start!=null)return;
    subject.start=t;
    mark('惊动了昆虫 · 滑动跟拍或等它落回',1800,true);
  }
  function clearTip(){
    // Keep the brief disturbance warning visible through the same pinch.
    if(!disturbance&&!$('microToast').hidden)mark('');
  }
  function zoom(factor){
    if(wide)return;
    clearTip();
    const before=view.ratio;
    view.ratio=clamp(before*factor,.07,2);
    // Measure approach over a short interval, regardless of the number
    // of events sent by a wheel, pinch, keyboard or on-screen button.
    const now=performance.now();
    while(approach.length&&now-approach[0].time>240)approach.shift();
    approach.push({time:now,ratio:before});
    if(distance()<195&&view.ratio/approach[0].ratio>1.28)disturb();
    change();
  }
  function orbit(dx,dy){
    view.az=World.angle(view.az+dx);
    view.tilt=clamp(view.tilt+dy,.15,1.46);
    dirty=true;
  }
  function pan(dx,dy){
    const scale=view.sensor/view.ratio/w,sin=Math.sin(view.az),cos=Math.cos(view.az);
    view.at.x+=(-dx*cos-dy*sin*Math.sin(view.tilt))*scale;
    view.at.y+=dy*Math.cos(view.tilt)*scale;
    view.at.z+=(dx*sin-dy*cos*Math.sin(view.tilt))*scale;
    view.at.sub(subject.center).clampLength(0,Math.max(.7*view.sensor/view.ratio,species[subject.id].size*2.6)).add(subject.center);
    dirty=true;
  }
  function nearestEye(s){
    const a=stage.eye(s),b=stage.eye(s,1);
    const offset=e=>Math.hypot((e.x-af.x)*w,(e.y-af.y)*h);
    return offset(a)<offset(b)?a:b;
  }
  function pointFocus(){
    const e=nearestEye(subject);
    // Allow a fingertip to miss a tiny compound eye by a few pixels. A real
    // surface must still be visible at the eye for the higher focus score.
    const near=e.x>0&&e.x<1&&e.y>0&&e.y<1&&Math.hypot((e.x-af.x)*w,(e.y-af.y)*h)<(touchDisplay.matches?16:10);
    const precise=near&&stage.locate(e.x,e.y);
    const snap=precise&&precise.spot===subject&&precise.eye;
    const hit=snap?precise:stage.locate(af.x,af.y);
    // A finger tap may snap once. Breathing and walking never drag the
    // photographer's focus box across the frame before a take-off.
    if(snap&&af.tapped&&subject.start==null){af.x=e.x;af.y=e.y}
    af.tapped=false;
    return hit;
  }
  function focus(){
    const hit=pointFocus();
    if(af.hit?.spot!==hit?.spot||(!subject.airborne&&af.eye!==!!hit?.eye))af.since=t;
    af.hit=hit;af.eye=!!hit?.eye;
    af.depth=hit?.depth??distance();reticleTime=t;
    const box=$('microAf');
    box.hidden=false;box.style.left=af.x*100+'%';box.style.top=af.y*100+'%';
  }
  function status(){
    const color=locked()?'locked':af.hit?'tracking':'idle',box=$('microAf');
    if(box.className!==color){
      box.className=color;if(locked())audio.focus();
    }
    const flying=subject.airborne;
    if(root.classList.contains('miFlying')!==flying){
      root.classList.toggle('miFlying',flying);change();
    }
    const label=flying?(locked()?(track.burst?'连拍 '+track.burst.n:'已合焦 · 按住连拍'):af.hit?'对焦中':'滑动跟拍 · 点虫身'):
      locked()?(af.eye?'复眼合焦':'已合焦'):af.hit?'对焦中':'点昆虫对焦';
    if($('microStatus').textContent!==label)$('microStatus').textContent=label;
    $('microStatus').className=color;
  }
  function paint(){
    const high=SceneQuality.level==='high';
    const limit=touchDisplay.matches?(high?1440:1080):(high?1800:1350);
    const width=Math.round(Math.min(w*Math.min(devicePixelRatio,high?1.75:1.25),limit,limit*view.aspect));
    stage.draw(width,Math.round(width/view.aspect),af.depth,aperture);
    if(window.FieldMedia?.busy){
      const size=$('microAf').hidden?0:clamp(h*.054,24,52);
      FieldMedia.frame(performance.now(),af.x,af.y,size/w,size/h,locked());
    }
  }
  function loop(time){
    if(!stage)return;
    raf=requestAnimationFrame(loop);
    if((root.inert&&!(glide<1&&KitSwap.busy))||(dialog.open&&!FieldSettings.active())||!$('microTips').hidden||document.hidden){
      prev=0;track.burst=null;FieldSettings.pause();return;
    }
    if(dialog.open){prev=time;track.burst=null;paint();FieldSettings.frame(time);return}
    const dt=prev?Math.min(.1,(time-prev)/1000):0;
    clock+=dt;t=clock;
    BirdRace.tick(clock);
    Wildlife.step(clock,environmentalSound,cam,World.screened);
    group=World.flock(clock);
    prev=time;
    if(w!==root.clientWidth||h!==root.clientHeight){
      resize();stage.setCamera(view);
    }
    stage.tick(t);
    if(glide<1){
      glide=reduced.matches?1:Math.min(1,glide+dt/.38);
      blend(glide*glide*(3-2*glide));
      if(glide<1){
        stage.setCamera(view);paint();FieldSettings.frame(time);return;
      }
      dirty=true;
    }
    if(!wide){
      track.aim(stage,view,subject,dt);
      if(dirty||t-reticleTime>.09||subject.start!=null||root.classList.contains('miFlying'))focus();
      status();
    }
    paint();FieldSettings.frame(time);
    dirty=false;
    if(track.burst&&track.advance(t,af.hit?.spot===subject,!saving&&locked()))shoot();
  }
  function calculate(hit){
    const s=hit.spot,eye=nearestEye(s),center=stage.project(s.center.clone().sub(s.foot).add(s.bug.root.position));
    const radius=species[s.id].size*view.ratio/view.sensor;
    const miss=Math.hypot(af.x-eye.x,(af.y-eye.y)/view.aspect);
    const drift=s.airborne?Math.round(12*clamp((track.slip-.24)/.85,0,1)):0;
    const sharp=(af.eye?45:Math.round(41-17*clamp(miss/Math.max(radius*.52,.04),0,1)))-drift;
    const third=Math.min(...[1/3,.5,2/3].map(x=>Math.abs(x-center.x)));
    const offset=Math.hypot(third,Math.abs(.48-center.y)*.7);
    const cut=eye.x<.02||eye.x>.98||eye.y<.02||eye.y>.98;
    const compose=Math.round(clamp(31-65*offset-(cut?13:0),0,30));
    const fill=radius*(species[s.id].unit==='翼展'?1:1.22);
    const ideal=s.airborne?(species[s.id].unit==='翼展'?.37:.26):.51;
    const size=Math.round(25*clamp(Math.min(fill/ideal,1-(fill-.67)*1.45),0,1));
    const note=cut?'把复眼留在画面内。':drift>3?'平稳跟住飞行方向，减少主体拖影。':
      fill>.8?'稍微拉远，给触角和翅尖留白。':fill<ideal*.86?'再放大一点，表现更多纹理。':
      s.airborne&&af.eye?'复眼清晰，展翅姿态突出。':!af.eye?'对准复眼，眼部锐度还能再提高。':
      compose<26?'试着把主体移到画面三分线附近。':'复眼清晰，主体突出。';
    return {sharp,compose,size,score:sharp+compose+size,note};
  }
  async function shoot(source){
    if(!CameraPower.canShoot(true)){track.burst=null;return}
    if(!stage||glide<1||wide||saving||root.inert||dialog.open||!$('microTips').hidden)return;
    track.aim(stage,view,subject);focus();status();
    if(!af.hit){mark(subject.airborne?'滑动跟住昆虫，绿框亮起再拍':'轻点虫身重新对焦',1200);return}
    if(!locked()){mark('等对焦框变绿再按快门',900);return}
    const from=session,hit=af.hit,time=Date.now(),mail=PostOffice.frame(true);
    const photo={id:'micro-'+time,insect:hit.spot.id,place:site,time,mm:view.mm,body:CameraKit.macro.body.id,
      aperture,ratio:view.ratio,distance:+(hit.distance/10).toFixed(1),speed:speed(),iso:iso(),...calculate(hit)};
    if(hit.spot.airborne)photo.flight=hit.spot.phase;
    if(source!=null&&hit.spot===subject)track.arm(source,t,CameraKit.macro.drive.interval/1000);
    saving=true;
    try{
      tripShutter();mark('');
      const continuous=track.burst?.n>1;
      if(!continuous&&!reduced.matches)$('microFlash').animate([{opacity:photo.flight ? .2 : .72},{opacity:0}],{duration:photo.flight?95:210});
      const width=Math.round((touchDisplay.matches?1920:2400)*Math.min(1,view.aspect));
      Object.assign(photo,stage.snapshot(width,Math.round(width/view.aspect),af.depth,aperture,continuous));
      CameraPower.spend();window.PlayerActivity?.stage?.('shot');
      if(!CameraPower.left)track.burst=null;
      const result=await MacroAlbum.save(photo,{withId:true});
      photo.id=result.id;
      const traced=from===session&&Rescue.macro(photo);
      if(!result.transient)PostOffice.commit(mail,photo);
      if(!active||from!==session)return;
      if(result.transient)track.burst=null;
      progress();if(result.first||result.record)audio.success();
      if(root.inert||photo.place!==site||!subject||wide||subject!==hit.spot)return;
      latest=photo.id;
      const r=$('microReceipt');
      r.querySelector('img').src=photo.thumb;
      const record=result.first?'新图鉴':result.record?'新纪录':'已保存';
      r.querySelector('span').innerHTML='<b>'+species[photo.insect].name+(photo.flight?' · 飞版':'')+'　'+photo.score+' 分</b><small>'+
        (traced==='patrol'?'已记录昆虫 · 回到巡护查看进度':traced==='stamp'?'巡护委托已完成 · 回到主线读回信':traced?'找到食痕 · 收起微距，点「主线」翻看叶背':result.transient?'仅本次有效，请及时备份':record+' · '+photo.note)+'</small>';
      r.classList.toggle('temporary',!!result.transient);
      r.hidden=false;clearTimeout(receiptTimer);receiptTimer=setTimeout(()=>r.hidden=true,5200);
    }catch(error){
      console.error(error);
      if(active&&from===session){
        track.burst=null;
        mark('未能保存这张照片，请检查设备空间后重试');
      }
    }finally{saving=false}
  }
  function input(c){
    c.oncontextmenu=e=>e.preventDefault();
    c.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.0018,-.23,.23)))};
    c.onpointerdown=e=>{
      if(fingers.size>=2||(e.button!==0&&e.button!==2))return;
      c.setPointerCapture(e.pointerId);
      const p=position(e);
      fingers.set(e.pointerId,{...p,origin:p,drag:false,rotate:e.button===2||angle});
      if(fingers.size>1)for(const f of fingers.values())f.drag=true;
    };
    c.onpointermove=e=>{
      const f=fingers.get(e.pointerId);if(!f)return;
      const p=position(e);
      if(!f.drag&&Math.hypot(p.x-f.origin.x,p.y-f.origin.y)<(e.pointerType==='touch'?8:4))return;
      f.drag=true;
      if(wide)return;
      const dx=p.x-f.x,dy=p.y-f.y;
      if(fingers.size>1){
        const b=[...fingers.values()].find(v=>v!==f);
        const d=Math.hypot(f.x-b.x,f.y-b.y);
        if(d>8)zoom(Math.hypot(p.x-b.x,p.y-b.y)/d);
      }else{
        clearTip();
        if(f.rotate)orbit(-dx/w*3.5,dy/h*1.8);
        else pan(dx,dy);
      }
      Object.assign(f,p);
    };
    c.onlostpointercapture=c.onpointercancel=e=>fingers.delete(e.pointerId);
    c.onpointerup=e=>{
      const f=fingers.get(e.pointerId);fingers.delete(e.pointerId);
      if(!f||f.drag||e.button!==0)return;
      const p=position(e);
      // A cancelled or fast swipe may end before the first pointermove.
      // Releasing it must not select a different focus point.
      if(Math.hypot(p.x-f.origin.x,p.y-f.origin.y)>(e.pointerType==='touch'?8:4))return;
      af.x=clamp(p.x/w,0,1);af.y=clamp(p.y/h,0,1);
      if(wide)return;
      af.hit=null;af.since=t;af.tapped=true;dirty=true;mark('');
    };
  }
  function keyboard(e){
    if(!active||MacroAlbum.opened||dialog.open||e.ctrlKey||e.altKey||e.metaKey)return;
    e.stopPropagation();
    if(e.key==='Tab')return;
    if(e.key==='Enter'&&e.target.tagName==='BUTTON')return;
    e.preventDefault();
    if(root.inert)return;
    const k=e.key.toLowerCase();
    if(!$('microTips').hidden){if(k==='escape'||k==='?'||k===' ')tips(false);return}
    if(!wide){
      if(['w','+','='].includes(k))return zoom(1.11);
      if(['s','-'].includes(k))return zoom(1/1.11);
      if(k==='a'||k==='d')return orbit(k==='a'?-.1:.1,0);
    }
    if(e.repeat)return;
    if(k==='e'&&!CameraPower.left){CameraPower.change();return}
    if(k===' '&&!wide){press('space');return}
    const action={escape:back,z:switchToTele,k:CameraKit.open,q:()=>step(-1),e:()=>step(1),arrowleft:()=>step(-1),arrowright:()=>step(1),
      r:()=>frame(subject),f:overview,b:()=>archive('guide'),p:()=>archive('album'),
      i:()=>{if(!wide)$('microAperture').click()},'?':()=>tips(true)}[k];
    if(action)action();
  }
  return {init,switchToMacro,updateKit,albumPhoto,close,get saving(){return saving},get active(){return active}};
})();
