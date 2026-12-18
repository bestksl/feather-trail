const CameraKit=(()=>{
  const {bodies,lenses}=Shelf;
  let body,optic,mode,zoom=new Map();
  const idPair=(b,l)=>b.id+'-'+l.id;
  const clampZoom=n=>clamp(Math.round(n),optic.near,optic.far);
  const view=()=>mode==='dot'?Math.min(tele,World.wide*1.22):tele;
  let iris=0;
  function widest(mm){
    if(!optic)return 5.6;
    const fraction=clamp((mm-optic.near)/Math.max(1,optic.far-optic.near),0,1);
    return Math.round(10*(optic.f+(optic.endF-optic.f)*Math.pow(fraction,.72)))/10;
  }
  function aperture(mm){return Math.max(widest(mm),iris)}
  function cycleAperture(){
    if(!hold||travel||dialog.open)return;
    const limit=body.fixed?(body.id==='rx10'?11:8):16;
    iris=[4,5.6,8,11,16].find(f=>f>aperture(tele)&&f<=limit)||0;
    lens();
    toast(iris?'F'+iris+' · 增加景深，保留更多生境':'最大光圈 · 突出主体',1350);
  }
  function sync(initial=0,install=false,stop=0){
    iris=stop;
    cam.focusThird=0;
    const key=idPair(body,optic);
    tele=optic.mm||clampZoom(initial||zoom.get(key)||defaultLens());
    cam.tint=body.tint;cam.swayFactor=optic.sway;
    camera.classList.toggle('prime',!!optic.mm);
    const slider=$('zoomSlider');
    slider.min=optic.near;slider.max=optic.far;slider.disabled=!!optic.mm;
    $('kitLabel').textContent=body.model+' · '+optic.spec;
    $('kitBtn').title='选择器材 (K) · '+body.model+' '+optic.name;
    $('kitBtn').setAttribute('aria-label',$('kitBtn').title);
    $('kitMeter').textContent=body.mark+'  '+(optic.factor!==1?'等效':'定焦');
    $('onboard').querySelector('.desktop').textContent=optic.mm?'Shift 微调　·　前后走动构图　·　左键拍摄':'Shift 微调　·　滚轮变焦　·　左键拍摄';
    Finder.sync(body,optic,mode);
    Handheld.mount(body,optic,mode,install);
    lens();
  }
  function init(){
    const start=Shelf.saved();
    body=start.body;optic=start.optic;
    mode=store.get('sight')==='dot'?'dot':'evf';
    $('kitBtn').onclick=open;
    sync(start.legacyMM);
  }
  const normalize=s=>s.toLowerCase().replace(/[\s–—-]/g,'');
  function open(){
    if(!ready)return;
    let b=body,l=optic,m=mode,choices=lenses(body),preset=null;
    const bodyList=bodies.map(a=>(a.id==='rx10'?'<div class="typeLabel">一体长焦</div>':'')+
      '<button data-body="'+a.id+'"><small>'+a.mark+(a.tag?' · '+a.tag:a.crop===1.5?' · DX':'')+'</small>'+
      '<strong>'+a.model+'</strong></button>').join('');
    panel('摄影器材','',
      '<div class="shelf">'+
      '<section class="bodies"><div class="rackHead">机身</div><div class="rackScroll">'+bodyList+'</div></section>'+
      '<section class="lensRack"><label class="rackHead">'+icon('search')+'<input type="search" id="lensSearch" placeholder="搜索镜头或焦段" aria-label="搜索镜头或焦段" maxlength="50"><span id="mountTag"></span></label>'+
      '<div class="kitPresets" role="group" aria-label="按题材推荐器材">'+Shelf.presets.map(p=>'<button data-preset="'+p.id+'">'+p.label+'</button>').join('')+'</div>'+
      '<div class="rackScroll" id="options"></div></section>'+
      '<section id="showroom"><div class="product"><canvas id="kitModel" aria-label="拖动旋转器材模型"></canvas><small>拖动旋转</small></div>'+
      '<div id="kitStats"></div><div class="sights"><button data-sight="evf">'+icon('focus')+'EVF</button><button data-sight="dot"><i></i>红点</button></div>'+
      '<button id="kitSave" class="primary">使用这套器材</button></section></div>','kit');
    const input=$('lensSearch'),list=$('options');
    const flag=(attr,id)=>dialog.querySelectorAll('[data-'+attr+']').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[attr]===id)));
    function preview(){
      flag('body',b.id);flag('optic',l.id);flag('sight',m);flag('preset',preset?.id);
      $('kitSave').disabled=Endurance.locked;
      $('kitSave').textContent=Endurance.locked?'战术赛中 · 已锁定器材':preset?'使用'+preset.label+'搭配 · '+preset.mm+' mm':'使用这套器材';
      const detail=b.fixed?'固定镜头':l.length+' mm 长 · Ø '+l.diameter+' mm · '+l.weight+' g';
      $('panelMeta').textContent=b.mark+' '+b.model;
      const p=Endurance.profile(b,l,m);
      $('kitStats').innerHTML='<strong>'+l.name+'</strong><span>等效 '+l.spec+'　'+(l.mm?'定焦':'变焦')+'</span><small>'+detail+'</small>'+
        '<small class="packTrial">战术赛模拟 · '+p.kg.toFixed(2)+' kg 含备电<br>举镜约 '+p.hold+' 秒 · 单电约 '+p.power+' 秒</small>';
      const cv=$('kitModel');
      try{Showcase.show(cv,b,l,m)}catch{
        cv.style.background='center / contain no-repeat url("'+file(Shelf.asset(b,l))+'")';
        cv.nextElementSibling.textContent='手持预览';
      }
    }
    function render(){
      const q=normalize(input.value);
      const subset=choices.filter(l=>normalize(l.name+' '+l.spec+' '+l.id).includes(q));
      $('mountTag').textContent=b.fixed?'内置':b.mount+' · '+subset.length;
      list.innerHTML=subset.map(o=>'<button data-optic="'+o.id+'"><strong>'+o.name+'</strong><small>等效 '+o.spec+(o.mm?'　定焦':'　变焦')+'</small></button>').join('')||
        '<div class="noOptic">没有匹配的镜头</div>';
      list.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
        preset=null;l=choices.find(o=>o.id===btn.dataset.optic);preview();
      });
      flag('optic',l.id);list.scrollTop=0;
    }
    function selectPreset(kind){
      preset=Shelf.recommend(choices,kind);
      l=preset.optic;m=preset.mode;input.value='';
      render();preview();
      list.scrollTop=list.querySelector('[aria-pressed=true]').offsetTop;
    }
    dialog.querySelectorAll('[data-preset]').forEach(btn=>btn.onclick=()=>selectPreset(btn.dataset.preset));
    input.oninput=render;
    dialog.querySelectorAll('[data-body]').forEach(btn=>btn.onclick=()=>{
      const next=bodies.find(o=>o.id===btn.dataset.body);
      choices=lenses(next);
      l=(next.id===body.id?optic:next.family===b.family&&choices.find(o=>o.id===l.id))||choices[0];
      b=next;input.value='';input.disabled=b.fixed;
      input.placeholder=b.fixed?'固定镜头':'搜索镜头或焦段';
      if(preset)selectPreset(preset.id);else{render();preview()}
    });
    dialog.querySelectorAll('[data-sight]').forEach(btn=>btn.onclick=()=>{m=btn.dataset.sight;preview()});
    $('kitSave').onclick=()=>{
      if(Endurance.locked){preview();return}
      const install=m!==mode||m==='dot'&&b!==body;
      zoom.set(idPair(body,optic),tele);
      body=b;optic=l;mode=m;
      store.set('body',b.id);store.set('optic',l.id);store.set('sight',m);
      FieldAccount.preferences({body:b.id,optic:l.id,sight:m});
      dialog.close();sync(preset?.mm,install,preset?.iris);
      if(preset){
        const pan=preset.id==='flight';
        if(pan!==Pursuit.enabled)Pursuit.toggle();
        if(!pan)toast(preset.label+' · '+tele+' mm · F'+aperture(tele),1600);
      }
    };
    input.disabled=b.fixed;input.placeholder=b.fixed?'固定镜头':'搜索镜头或焦段';
    render();preview();
    for(const btn of dialog.querySelectorAll('button[aria-pressed=true]')){
      if(btn.parentElement.classList.contains('rackScroll'))btn.parentElement.scrollTop=btn.offsetTop-5;
    }
  }
  function caption(photo){
    const b=bodies.find(item=>item.id===photo.body);
    if(!b)return '';
    const l=lenses(b).find(item=>item.id===photo.optic);
    if(!l||!photo.rigVersion)return b.name+' '+(photo.optic==='zoom'?'变焦':photo.optic||'')+'　';
    return b.mark+' '+b.model+' · '+l.name+(photo.sight==='dot'?' · 红点':'')+'　'+(l.factor===1?'':'等效 ');
  }
  return {init,open,caption,aperture,cycleAperture,view,clampZoom,bodies,lenses,get mode(){return mode},get optic(){return optic},get body(){return body}};
})();
