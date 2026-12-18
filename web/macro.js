// A second, millimetre-scale finder. Keep the field and its simulation clock
// paused while inspecting a patch. Bird progress and race logic stay separate.
const Macro=(()=>{
  'use strict';
  const {species,names,patches,routes}=MacroField;
  const apertures=[2.8,4,5.6,8,11,16];
  const view={mm:100,sensor:36,ratio:1,at:new THREE.Vector3(),tilt:0,az:0,aspect:1};
  const af={x:.5,y:.5,hit:null,eye:false,since:0,depth:0};
  const track=new MicroTrack();
  const fingers=new Map(),blocked=[],approach=[];
  let root,stage,subject,site,wasInField=false,active=false,wide=false,angle=false,saving=false;
  let archiveReady,previousFocus,w,h,aperture=8,raf,t=0,prev=0,reticleTime=0,dirty=false;
  let toastTimer,disturbance=false,receiptTimer,latest,session=0;
  let raisedView,lastFrame;
  const distance=()=>view.mm*(1+1/view.ratio);
  const speed=()=>subject?.airborne?'1/125':site===5?'1/250':'1/500';
  const iso=()=>Math.max(100,Math.round((site===5?1600:400)*(aperture/8)**2*(subject?.airborne?(site===5?.5:.25):1)/50)*50);
  const locked=()=>af.hit&&t-af.since>=(af.hit.spot.airborne ? .075 : .18);
  const shortcut=(text,key)=>touchDisplay.matches?text:text+' ('+key+')';
  function mark(msg,ms=2600,keepWhilePanning=false){
    clearTimeout(toastTimer);disturbance=keepWhilePanning;
    $('microToast').textContent=msg;$('microToast').hidden=!msg;
    if(msg)toastTimer=setTimeout(()=>mark(''),ms);
  }
  function init(){
    root=document.createElement('section');root.id='microView';root.hidden=true;
    root.setAttribute('aria-label','微距拍虫');root.tabIndex=-1;
    camera.append(root);
    root.innerHTML=`
      <canvas id="microScene" aria-label="微距取景器"></canvas>
      <div class="miVignette"></div>
      <div id="microPins"></div><button id="microClue" hidden></button>
      <div id="microAf" hidden><i></i><i></i><i></i><i></i></div>
      <div class="miTop">
        <button id="microExit" title="${shortcut('退出微距','Esc')}" aria-label="退出微距">${icon('back')}<span>返回</span></button>
        <div class="miBrand">${icon('butterfly')}微距</div>
        <label class="miPlace"><span id="microPlace"></span>${icon('down')}
          <select id="microSite" aria-label="选择微距地点">${names.map((n,i)=>'<option value="'+i+'">'+n+' · '+patches[i]+'</option>').join('')}</select>
        </label>
        <button id="microTele" title="${shortcut('切换到长焦','Z')}">${icon('swap')}长焦<kbd>Z</kbd></button>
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
        <button id="microShoot" title="${shortcut('拍摄','空格')}" aria-label="拍摄，飞行中按住连拍">${icon('camera')}<span>连拍</span></button>
      </div>
      <div class="miTools">
        <button id="microWide" title="${shortcut('切换全景','F')}"></button>
        <button id="microMove" title="切换拖动方式" aria-pressed="false"></button>
        <button id="microReset" title="${shortcut('恢复构图','R')}" aria-label="恢复构图">${icon('focus')}</button>
      </div>
      <div id="microToast" role="status" hidden></div>
      <div id="microFlash"></div>
      <button id="microReceipt" aria-label="查看刚拍的照片" hidden><img alt=""><span></span></button>
      <div id="microTips" hidden><div>
        <h2>${icon('butterfly')}微距拍虫</h2>
        <p><b>换机</b>　点「器材」分别装备 A 长焦和 B 微距。点「长焦」<span class="miKeys">或按 Z</span>切回拍鸟。</p>
        <p><b>找虫</b>　点左上角换地点，点「找虫」观察 5 处花叶。点编号靠近，左右箭头换目标。</p>
        <p><b>构图</b>　拖动画面平移，切到「转角」可绕虫观察。双指捏合或点 ± 调倍率<span class="miKeys">，也可用滚轮</span>。靠得太快可能惊动昆虫，稍等它会回来。</p>
        <p><b>对焦</b>　点虫身，绿框亮起后按快门。对准复眼更清晰。点焦距切换镜头，点光圈调整景深，F 值越大清晰范围越宽。</p>
        <p><b>抓拍飞行</b>　等昆虫自行起飞。滑动跟住它，让虫身留在对焦框内。绿框亮起后轻点拍一张，按住快门最多连拍三张。跟丢了就缩小倍率。</p>
        <p><b>收集</b>　对焦 45 分，构图 30 分，主体大小 25 分。点虫名看资料和佳作。照片保存在本机，可在微距相册中备份。</p>
        <p class="miKeys">Q / E 换目标　W / S 调倍率　A / D 转角　R 复位　空格拍摄　Esc 返回</p>
        <button id="microGotIt">继续拍摄</button>
      </div></div>`;
    if(touchDisplay.matches)root.querySelectorAll('.miKeys,kbd').forEach(el=>el.remove());
    $('macroStart').disabled=false;
    $('macroStart').onclick=()=>{FieldScreen.enter();switchToMacro(true)};
    $('macroOpen').onclick=()=>switchToMacro();
    $('microTele').onclick=switchToTele;
    $('microKit').onclick=CameraKit.open;
    $('microLink').onclick=()=>archive($('panelTitle').textContent==='我的相册'?'album':'guide');
    $('microExit').onclick=back;
    $('microSite').onchange=e=>{choose(+e.target.value);root.focus({preventScroll:true})};
    $('microPrev').onclick=()=>step(-1);$('microNext').onclick=()=>step(1);
    $('microInfo').onclick=()=>archive('guide',subject.id);
    $('microGuide').onclick=()=>archive('guide');
    $('microPhotos').onclick=()=>archive('album');
    $('microReceipt').onclick=()=>archive('photo',latest);
    $('microHelp').onclick=()=>tips(true);
    $('microGotIt').onclick=()=>tips(false);
    $('microTips').onclick=e=>{if(e.target===$('microTips'))tips(false)};
    $('microWide').onclick=overview;
    $('microClue').onclick=()=>frame(clue);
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
    $('microTele').title=shortcut('切换到长焦','Z')+' · '+CameraKit.body.model+' · '+CameraKit.optic.spec;
  }
  function updateKit(){
    track.burst=null;fingers.clear();
    const old=view.sensor;
    readKit();
    // A body change should preserve the subject's size in the frame.
    view.ratio=clamp(view.ratio*view.sensor/old,.07,2);
    af.hit=null;approach.length=0;change();audio.zoom();
    mark('微距 · '+CameraKit.macro.body.model+' · '+view.mm+' mm');
  }
  function switchToMacro(home=false){
    if(KitSwap.busy||(!home&&!ready)||active||dialog.open)return;
    const saved=!home&&lastFrame?.origin===cam.place?lastFrame:null;
    const place=home?Atlas.selected:saved?.site??cam.place;
    // Save the eye-level view before an F-up or a released touch can lower it.
    if(!enter())return;
    $('microAf').className='';
    KitSwap.run(true,!!raisedView,home,()=>{
      open(place,saved?.id,saved);
      if(stage&&KitSwap.busy){
        root.inert=true;
        paint();
      }
    },()=>{
      if(stage){root.inert=false;prev=0;root.focus({preventScroll:true})}
    });
  }
  function back(){
    if(wasInField&&stage)switchToTele();
    else close();
  }
  function switchToTele(){
    if(KitSwap.busy||!stage||dialog.open)return;
    lastFrame={origin:wasInField?cam.place:site,site,id:subject.id,at:view.at.clone(),
      density:view.ratio/view.sensor,az:view.az,tilt:view.tilt,x:af.x,y:af.y};
    track.burst=null;fingers.clear();root.inert=true;
    KitSwap.run(false,!!raisedView,false,()=>{
      close();
      if(!wasInField)Atlas.startField(site);
    });
  }
  function enter(){
    if(active)return true;
    if(shooting||cam.ride||LiveRoom.self){
      if(dialog.open)dialog.close();
      toast(shooting?'请稍候，正在保存照片':cam.ride?'请先下车再拍微距':'请先离开真人房再拍微距');return false;
    }
    previousFocus=dialog.open?(ready?$('macroOpen'):$('macroStart')):document.activeElement;
    if(dialog.open)dialog.close();
    wasInField=ready;
    raisedView=ready&&hold?{yaw:travel?.yaw??cam.yaw,pitch:travel?.pitch??cam.pitch}:null;
    if(ready){exitRoam();releaseAll();dismissReceipt();hideTips();Atlas.hideNote();ready=false}
    audio.stop();active=true;session++;
    archiveReady??=MacroAlbum.init(species,seek,resume,id=>MacroStage.thumbnail(id));
    archiveReady.then(progress);
    for(const el of camera.children)if(el!==root&&el.id!=='macroArchive'&&!el.inert){
      el.inert=true;blocked.push(el);
    }
    return true;
  }
  function close(){
    if(!active)return;
    active=false;root.hidden=true;fingers.clear();cancelAnimationFrame(raf);
    track.reset();root.classList.remove('miFlying');
    if(stage){stage.dispose();stage=null}
    subject=clue=null;af.hit=null;tips(false);mark('');clearTimeout(receiptTimer);
    $('microPins').replaceChildren();$('microReceipt').hidden=true;
    for(const el of blocked.splice(0))el.inert=false;
    if(wasInField){
      World.resize();PanGyro.reset();ready=true;frameTime=performance.now();CameraKit.resume();
      if(raisedView)lift(touchDisplay.matches?'button':'swap',cam.w/2,cam.h/2,null,raisedView);
    }
    (previousFocus?.offsetWidth&&previousFocus!==document.body?previousFocus:wasInField?$('macroOpen'):$('macroStart')).focus({preventScroll:true});
  }
  function open(place,id,saved){
    if(!enter())return;
    try{
      if(!stage){
        root.hidden=false;
        const canvas=$('microScene').cloneNode(false);
        $('microScene').replaceWith(canvas);
        stage=MacroStage.create(canvas);input(canvas);
        prev=t=0;resize();raf=requestAnimationFrame(loop);
      }
      root.inert=false;root.focus({preventScroll:true});
      readKit();choose(place,id);
      if(saved){
        view.at.copy(saved.at);view.az=saved.az;view.tilt=saved.tilt;
        view.ratio=clamp(saved.density*view.sensor,.07,2);
        af.x=saved.x;af.y=saved.y;af.hit=null;change();
        stage.setCamera(view);focus();status();
      }
      audio.zoom();
      mark(saved?'微距 · '+CameraKit.macro.body.model+' · '+view.mm+' mm':'轻点复眼对焦 · 绿框亮起后按快门',saved?1500:3900);
    }catch(error){
      close();console.error(error);
      alert('微距场景无法打开，请检查浏览器的 WebGL 支持后重试。');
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
  function seek(id){
    const place=stage?site:wasInField?cam.place:Atlas.selected;
    open(routes[place].includes(id)?place:species[id].sites[0],id);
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
    const item=species[subject.id],n=stage.spots.indexOf(subject)+1;
    $('microPatch').textContent=patches[site]+'　0'+n+' / 05';
    $('microName').textContent=item.name+(MacroAlbum.has(item.id)?' ✓':'');
    $('microInfo').title=item.latin+' · '+item.unit+' '+item.size+' mm';
  }
  function choose(place,id=routes[place][0]){
    if(site!==place||!stage.spots.length)stage.load(place);
    site=place;$('microSite').value=place;$('microPlace').textContent=names[place];
    $('microReceipt').hidden=true;
    frame(stage.spots.find(s=>s.id===id));
  }
  function step(d){
    const items=stage.spots;
    frame(items[(items.indexOf(subject)+d+items.length)%items.length]);audio.zoom();
  }
  function frame(s){
    fingers.clear();subject=s;wide=false;label();movement(false);
    track.reset();
    approach.length=0;$('microClue').hidden=true;$('microReceipt').hidden=true;
    $('microWide').innerHTML=icon('open')+'找虫';
    root.classList.remove('miWide');$('microPins').replaceChildren();
    const item=species[s.id],spread=item.unit==='翼展';
    view.at.copy(s.center);view.az=0;view.tilt=MacroStage.elevation(s.id);
    view.ratio=clamp(view.sensor*(spread?.49:.344)/item.size*Math.min(1,1.86/view.aspect),.07,2);
    af.hit=null;af.eye=false;af.x=af.y=.5;af.depth=distance();
    s.depart??=t+9+Math.random()*9;mark('');change();
    // Start over the thorax. On a raised body the centre may be empty.
    stage.tick(t);stage.setCamera(view);
    const eye=stage.eye(s);
    for(const f of [0,.25,.5,.75,1]){
      const x=.5+(eye.x-.5)*f,y=.5+(eye.y-.5)*f;
      if(stage.locate(x,y)?.spot===s){af.x=x;af.y=y;break}
    }
    focus();status();
  }
  let clue;
  function overview(){
    if(wide){frame(subject);return}
    const missing=stage.spots.filter(s=>!MacroAlbum.has(s.id));
    const pool=missing.length?missing:stage.spots;
    const options=pool.filter(s=>s!==clue);
    clue=options.length?options[Math.floor(Math.random()*options.length)]:pool[0];
    $('microClue').innerHTML=icon('leaf')+'<span><b>'+(missing.length?'本地还差 '+missing.length+' 种':'本地已集齐')+
      '　·　'+species[clue.id].name+'</b>'+species[clue.id].hint+'</span>'+icon('next');
    $('microClue').hidden=false;
    wide=true;track.burst=null;fingers.clear();root.classList.add('miWide');$('microAf').hidden=true;
    $('microWide').innerHTML=icon('shrink')+'取景';
    $('microReceipt').hidden=true;mark('点选花叶上的编号，靠近观察');
    showPerches();
  }
  function showPerches(){
    stage.setCamera({at:new THREE.Vector3(0,3,0),mm:30,ratio:.043,tilt:.35,az:0,aspect:view.aspect});
    $('microPins').replaceChildren();
    for(const [i,s] of stage.spots.entries()){
      const pin=document.createElement('button'),q=stage.project(s.center);
      pin.style.left=q.x*100+'%';pin.style.top=q.y*100+'%';
      pin.textContent='0'+(i+1)+(MacroAlbum.has(s.id)?' ✓':'');
      pin.title=species[s.id].hint;
      pin.onclick=()=>frame(s);$('microPins').append(pin);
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
    subject.start=t;subject.depart=t+16+Math.random()*13;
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
    view.az=clamp(view.az+dx,-1.28,1.28);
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
    if(snap&&subject.start==null){af.x=e.x;af.y=e.y}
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
    const label=flying?(locked()?(track.burst?'连拍 '+track.burst.n+' / 3':'已合焦 · 按住连拍'):af.hit?'对焦中':'滑动跟拍 · 点虫身'):
      locked()?(af.eye?'复眼合焦':'已合焦'):af.hit?'对焦中':'点昆虫对焦';
    if($('microStatus').textContent!==label)$('microStatus').textContent=label;
    $('microStatus').className=color;
  }
  function paint(){
    const limit=touchDisplay.matches?1080:1500;
    const width=Math.round(Math.min(w*Math.min(devicePixelRatio,1.5),limit,limit*view.aspect));
    stage.draw(width,Math.round(width/view.aspect),wide?728:af.depth,wide?16:aperture);
  }
  function loop(time){
    if(!stage)return;
    raf=requestAnimationFrame(loop);
    if(root.inert||dialog.open||!$('microTips').hidden||document.hidden){prev=0;track.burst=null;return}
    if(time-prev<(dirty||fingers.size||subject?.start!=null?12:30))return;
    const dt=prev?Math.min(.1,(time-prev)/1000):0;
    t+=dt;
    prev=time;
    if(w!==root.clientWidth||h!==root.clientHeight){
      resize();if(wide)showPerches();
    }
    // The perch has its own departure time. Resetting the view never calls
    // the animal back or triggers a take-off.
    if(!wide&&subject.start==null&&t>=subject.depart){
      subject.start=t;subject.depart=t+16+Math.random()*13;
    }
    stage.tick(t);
    if(!wide){
      track.aim(stage,view,subject,dt);
      if(dirty||t-reticleTime>.09||subject.start!=null||root.classList.contains('miFlying'))focus();
      status();
    }
    paint();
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
    if(!stage||wide||saving||root.inert||dialog.open||!$('microTips').hidden)return;
    track.aim(stage,view,subject);focus();status();
    if(!af.hit){mark(subject.airborne?'滑动跟住昆虫，绿框亮起再拍':'轻点虫身重新对焦',1200);return}
    if(!locked()){mark('等对焦框变绿再按快门',900);return}
    const from=session,hit=af.hit,time=Date.now();
    const photo={id:'micro-'+time,insect:hit.spot.id,place:site,time,mm:view.mm,body:CameraKit.macro.body.id,
      aperture,ratio:view.ratio,distance:+(hit.distance/10).toFixed(1),speed:speed(),iso:iso(),...calculate(hit)};
    if(hit.spot.airborne){
      photo.flight=hit.spot.phase;
      // Commit the first exposure on press. Never queue a later flight when
      // the user touched the shutter on a still or unfocused insect.
      if(source!=null&&hit.spot===subject)track.arm(source,t);
    }
    saving=true;
    try{
      tripShutter();mark('');
      $('microFlash').animate([{opacity:photo.flight ? .2 : .72},{opacity:0}],{duration:photo.flight?95:210});
      const width=Math.round((touchDisplay.matches?1920:2400)*Math.min(1,view.aspect));
      Object.assign(photo,stage.snapshot(width,Math.round(width/view.aspect),af.depth,aperture));
      const result=await MacroAlbum.save(photo);
      if(!active||from!==session)return;
      progress();if(result.first||result.record)audio.success();
      if(root.inert||photo.place!==site||!subject||wide||subject!==hit.spot)return;
      latest=photo.id;
      const r=$('microReceipt');
      r.querySelector('img').src=photo.thumb;
      const record=result.first?'新图鉴':result.record?'新纪录':'已保存';
      r.querySelector('span').innerHTML='<b>'+species[photo.insect].name+(photo.flight?' · 飞版':'')+'　'+photo.score+' 分</b><small>'+
        (result.transient?'仅本次有效，请及时备份':record+' · '+photo.note)+'</small>';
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
      if(wide){
        const tapped=stage.spots.find(s=>{
          const q=stage.project(s.center);
          return Math.hypot(q.x*w-p.x,q.y*h-p.y)<Math.max(26,.066*w);
        });
        if(tapped)frame(tapped);
        return;
      }
      af.hit=null;af.since=t;dirty=true;mark('');
    };
  }
  function keyboard(e){
    if(!active||MacroAlbum.opened||dialog.open||e.ctrlKey||e.altKey||e.metaKey)return;
    e.stopPropagation();
    if(e.target===$('microSite')&&[' ','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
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
    if(k===' '&&!wide){press('space');return}
    const action={escape:back,z:switchToTele,k:CameraKit.open,q:()=>step(-1),e:()=>step(1),arrowleft:()=>step(-1),arrowright:()=>step(1),
      r:()=>frame(subject),f:overview,b:()=>archive('guide'),p:()=>archive('album'),
      i:()=>{if(!wide)$('microAperture').click()},'?':()=>tips(true)}[k];
    if(action)action();
  }
  return {init,open,switchToMacro,updateKit,get active(){return active}};
})();
