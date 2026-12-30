const CameraKit=(()=>{
  const {bodies,lenses,macroLenses}=Shelf;
  let macro,field=null,initialMM=0,mounted=false,pendingPreset=null;
  let body,optic,mode,drive,zoom=new Map();
  const idPair=(b,l)=>b.id+'-'+l.id;
  const current=()=>cam.bio?.optic??field?.optic??optic;
  const clampZoom=n=>{
    const l=current();
    return clamp(Math.round(n),l.near,l.far);
  };
  const view=()=>!cam.bio&&!field&&mode==='dot'?Math.min(tele,World.wide*1.22):tele;
  let iris=0;
  function widest(mm){
    if(field)return field.optic.f;
    if(!optic)return 5.6;
    const fraction=clamp((mm-optic.near)/Math.max(1,optic.far-optic.near),0,1);
    return Math.round(10*(optic.f+(optic.endF-optic.f)*Math.pow(fraction,.72)))/10;
  }
  function aperture(mm){return cam.bio?.optic.f??Math.max(widest(mm),iris)}
  function cycleAperture(){
    if(!hold||travel||dialog.open||cam.bio)return;
    const limit=!field&&body.fixed?(body.id==='rx10'?11:8):16;
    iris=[4,5.6,8,11,16].find(f=>f>aperture(tele)&&f<=limit)||0;
    lens();
    toast(iris?'F'+iris+' · 增加景深，保留更多生境':'最大光圈 · 突出主体',1350);
  }
  function sync(initial=0,install=false,stop=0){
    iris=stop;
    cam.focusThird=0;
    const key=idPair(body,optic);
    tele=optic.mm||clampZoom(initial||zoom.get(key)||defaultLens());
    apply(body,optic,mode,install);
  }
  // Keep A's zoom, aperture and sight intact. MacroStage uses physical mm,
  // while the walking camera and its recorded frame use 35 mm equivalents.
  function fieldMacro(on){
    if(!on&&!field)return;
    if(on){
      const b=macro.body,l=macro.optic,mm=Math.round(l.mm*b.crop);
      const weight=l.mm===60?350:l.mm===100?650:1050;
      field={saved:field?.saved??{tele,iris},body:b,optic:{...l,weight,near:mm,far:mm,mm,
        factor:b.crop,endF:l.f,sway:.54+weight/4300}};
      tele=mm;iris=0;cam.focusThird=0;
      apply(b,field.optic,'evf',false);
    }else{
      ({tele,iris}=field.saved);field=null;cam.focusThird=0;
      apply(body,optic,mode,false);
    }
  }
  function apply(body,optic,mode,install){
    drive=Endurance.drive(body,optic);
    cam.tint=body.tint;cam.swayFactor=optic.sway;
    camera.classList.toggle('prime',!!optic.mm);
    const slider=$('zoomSlider');
    slider.min=optic.near;slider.max=optic.far;slider.disabled=!!optic.mm;
    $('kitLabel').textContent=body.model+' · '+optic.spec;
    $('kitBtn').title='选择器材 (K) · '+body.model+' '+optic.name;
    $('kitBtn').setAttribute('aria-label',$('kitBtn').title);
    $('kitMeter').textContent=body.mark+'  '+(optic.factor!==1?'等效':'定焦');
    $('onboard').querySelector('.zoomHint').textContent=optic.mm?'Shift 微调':'滚轮 / 双指变焦';
    Finder.sync(body,optic,mode,drive);
    Handheld.mount(body,optic,mode,install);
    lens();
  }
  const macroKit=(body,optic)=>({body,optic,drive:Endurance.drive(body,optic)});
  function setMacro(b,l){
    macro=macroKit(b,l);
    store.set('macroBody',b.id);store.set('macroMM',l.mm);
    shortcut();
  }
  function shortcut(){
    KitSwap.prepare();
    $('macroOpen').title='选择装备'+(touchDisplay.matches?'':' · Z 快切长焦和微距');
    $('macroOpen').setAttribute('aria-label',$('macroOpen').title);
  }
  function cycleMacro(){
    const choices=macroLenses(macro.body);
    setMacro(macro.body,choices[(choices.findIndex(o=>o.id===macro.optic.id)+1)%choices.length]);
  }
  // The map can launch macro before the bird scene has loaded its assets.
  function prepare(){
    const start=Shelf.saved();
    body=start.body;optic=start.optic;initialMM=start.legacyMM;
    mode=start.sight;
    const id=store.get('macroBody',body.id);
    const b=bodies.find(o=>o.id===id&&!o.fixed)||Shelf.choose().body;
    const choices=macroLenses(b);
    macro=macroKit(b,choices.find(o=>o.mm===Number(store.get('macroMM',100)))||choices[1]);
    shortcut();
  }
  function init(){
    mounted=true;
    $('kitBtn').onclick=open;
    sync(pendingPreset?.mm||initialMM,false,pendingPreset?.iris);
  }
  function resume(){
    if(!ready||!pendingPreset)return;
    const preset=pendingPreset;pendingPreset=null;
    toast(preset.label+' · '+tele+' mm · F'+aperture(tele),1600);
  }
  const normalize=s=>s.toLowerCase().replace(/[\s–—-]/g,'');
  function open(){
    if((!ready&&!Macro.active)||dialog.open)return;
    if(cam.bio){toast('收回设备后可更换器材');return}
    let isMacro=Macro.active||FieldInsects.searching;
    const drafts={tele:{b:body,l:optic,m:mode,preset:null},macro:{b:macro.body,l:macro.optic,m:'evf',preset:null}};
    let b,l,m,choices,preset;
    const bodyList=bodies.map(a=>(a.id==='rx10'?'<div class="typeLabel">一体长焦</div>':'')+
      '<button data-body="'+a.id+'"><small>'+a.mark+(a.tag?' · '+a.tag:a.crop===1.6?' · APS-C':a.crop===1.5?' · DX':'')+'</small>'+
      '<strong>'+a.model+'</strong></button>').join('');
    panel('摄影器材','',
      '<div class="shelf">'+
      '<section class="bodies"><div class="rackHead">机身</div><div class="rackScroll">'+bodyList+'</div></section>'+
      '<section class="lensRack"><label class="rackHead">'+icon('search')+'<input type="search" id="lensSearch" placeholder="搜索镜头或焦段" aria-label="搜索镜头或焦段" maxlength="50"><span id="mountTag"></span></label>'+
      '<div class="kitPresets" role="group" aria-label="按题材推荐器材">'+Shelf.presets.map(p=>'<button data-preset="'+p.id+'">'+(p.id==='flight'?'红点追拍套装':p.label)+'</button>').join('')+'</div>'+
      '<div class="rackScroll" id="options"></div></section>'+
      '<section id="showroom"><div class="product"><canvas id="kitModel" aria-label="拖动旋转器材模型"></canvas><small>拖动旋转</small></div>'+
      '<div id="kitStats"></div><div class="sights"><button data-sight="evf">'+icon('focus')+'EVF</button><button data-sight="dot"><i></i>红点取景器</button></div>'+
      '<button id="kitSave" class="primary">使用这套器材</button></section></div>','kit');
    const input=$('lensSearch'),list=$('options');
    $('panelMeta').innerHTML='<button data-slot="tele"><b>A　长焦</b><span></span></button>'+
      '<button data-slot="macro"><b>B　微距</b><span></span></button>';
    const current=()=>isMacro?'macro':'tele';
    const compatible=o=>isMacro?macroLenses(o):lenses(o);
    const flag=(attr,id)=>dialog.querySelectorAll('[data-'+attr+']').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[attr]===id)));
    function preview(){
      drafts[current()]={b,l,m,preset};
      flag('slot',current());
      for(const [slot,d] of Object.entries(drafts)){
        const tab=dialog.querySelector('[data-slot="'+slot+'"]');
        tab.querySelector('span').textContent=d.b.model+' · '+(slot==='macro'?d.l.mm+' mm':d.l.spec);
        tab.title=d.b.mark+' '+d.b.model+' · '+d.l.name;
      }
      flag('body',b.id);flag('optic',l.id);flag('sight',m);flag('preset',preset?.id);
      $('kitSave').disabled=Endurance.locked;
      $('kitSave').textContent=Endurance.locked?'战术赛中 · 已锁定器材':preset?'装备两套 · '+preset.label+' '+preset.mm+' mm':'装备两套器材';
      if(isMacro){
        $('kitStats').innerHTML='<strong>'+b.model+' · '+l.name+'</strong><span>'+b.mount+' 卡口　等效 '+l.spec+'</span>'+
          '<small>模拟微距定焦 · 最高 2× · 1× 时约 '+l.mm/5+' cm</small>'+
          '<small class="packTrial">同倍率下，长焦距可离昆虫更远。<br>点「装备」切换套装。'+(touchDisplay.matches?'':'也可按 Z。')+'</small>';
      }else{
        const detail=b.fixed?'固定镜头':l.length+' mm 长 · Ø '+l.diameter+' mm · '+l.weight+' g';
        const p=Endurance.profile(b,l,m);
        $('kitStats').innerHTML='<strong>'+l.name+'</strong><span>等效 '+l.spec+'　'+(l.mm?'定焦':'变焦')+'</span><small>'+detail+'</small>'+
          '<small class="packTrial">战术赛模拟 · '+p.kg.toFixed(2)+' kg 含备电<br>举镜约 '+p.hold+' 秒，每块电池 '+CameraPower.capacity+' 张</small>';
      }
      const spec=Endurance.drive(b,l);
      const pace=document.createElement('small');
      pace.className='kitPace';
      pace.textContent='模拟连拍 '+spec.fps+' 张/秒 · 镜头对焦'+Endurance.motorLabel(spec.motor);
      $('kitStats').querySelector('.packTrial').before(pace);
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
      list.innerHTML=subset.map(o=>'<button data-optic="'+o.id+'"><strong>'+o.name+'</strong><small>'+(isMacro?o.hint:'等效 '+o.spec+(o.mm?'　定焦':'　变焦'))+' · AF '+Endurance.motorLabel(Endurance.drive(b,o).motor)+'</small></button>').join('')||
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
      choices=compatible(next);
      l=(isMacro?choices.find(o=>o.id===l.id):next.id===body.id?optic:next.family===b.family&&choices.find(o=>o.id===l.id))||choices[0];
      b=next;input.value='';input.disabled=b.fixed;
      input.placeholder=b.fixed?'固定镜头':'搜索镜头或焦段';
      if(preset)selectPreset(preset.id);else{render();preview()}
    });
    dialog.querySelectorAll('[data-sight]').forEach(btn=>btn.onclick=()=>{m=btn.dataset.sight;preview()});
    $('kitSave').onclick=()=>{
      if(Endurance.locked){preview();return}
      const a=drafts.tele,wasField=!!field;
      const changed=a.b!==body||a.l.id!==optic.id||a.m!==mode||a.preset;
      // Checkpoint the confirmed kit before mounting assets. A phone can
      // terminate a background tab without a pagehide or unload event.
      if(changed||(!isMacro&&!FieldAccount.camera)){
        FieldAccount.preferences({body:a.b.id,optic:a.l.id,sight:a.m});
        store.set('body',a.b.id);store.set('optic',a.l.id);store.set('sight',a.m);
      }
      if(wasField)fieldMacro(false);
      setMacro(drafts.macro.b,drafts.macro.l);
      if(changed){
        const install=a.m!==mode||a.m==='dot'&&a.b!==body;
        if(mounted)zoom.set(idPair(body,optic),tele);
        body=a.b;optic=a.l;mode=a.m;pendingPreset=a.preset;initialMM=0;
        if(mounted)sync(a.preset?.mm,install,a.preset?.iris);
      }
      if(wasField)fieldMacro(true);
      dialog.close();resume();
      if(Macro.active)Macro.updateKit();
      else KitSwap.notify(FieldInsects.searching);
    };
    function edit(slot){
      isMacro=slot==='macro';
      ({b,l,m,preset}=drafts[slot]);choices=compatible(b);
      input.value='';input.disabled=b.fixed;input.placeholder=b.fixed?'固定镜头':'搜索镜头或焦段';
      dialog.querySelectorAll('.typeLabel,.kitPresets,.sights').forEach(el=>el.hidden=isMacro);
      for(const o of bodies)if(o.fixed)dialog.querySelector('[data-body="'+o.id+'"]').hidden=isMacro;
      render();preview();
      for(const btn of dialog.querySelectorAll('.rackScroll button[aria-pressed=true]')){
        btn.parentElement.scrollTop=btn.offsetTop-5;
      }
    }
    dialog.querySelectorAll('[data-slot]').forEach(btn=>btn.onclick=()=>edit(btn.dataset.slot));
    edit(current());
  }
  function caption(photo){
    const b=bodies.find(item=>item.id===photo.body);
    if(!b)return '';
    const l=lenses(b).find(item=>item.id===photo.optic);
    const prime=!l&&macroLenses(b).find(item=>item.id===photo.optic);
    if(prime)return b.mark+' '+b.model+' · '+prime.name+'　'+(b.crop===1?'':'等效 ');
    if(!l||!photo.rigVersion)return b.name+' '+(photo.optic==='zoom'?'变焦':photo.optic||'')+'　';
    return b.mark+' '+b.model+' · '+l.name+(photo.sight==='dot'?' · 红点':'')+'　'+(l.factor===1?'':'等效 ');
  }
  return {prepare,init,open,resume,fieldMacro,cycleMacro,caption,aperture,cycleAperture,view,clampZoom,bodies,lenses,
    get drive(){return cam.bio?.drive??drive},get teleMM(){return mounted?tele:optic.mm||clampZoom(pendingPreset?.mm||initialMM||defaultLens())},
    get longKit(){return {body,optic}},get macro(){return macro},get mode(){return cam.bio?'remote':field?'evf':mode},get optic(){return current()},get body(){return field?.body??body}};
})();
