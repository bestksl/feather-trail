// Both play modes use the same preferences. Existing solo choices take priority.
try{
  for(const key of ['aiSquad','playerSkin','body','optic','volume','finderSeen','birdNotes']){
    const previous=localStorage.getItem('xy-peer-preview:'+key);
    if(previous!==null&&localStorage.getItem('xy:'+key)===null)localStorage.setItem('xy:'+key,previous);
  }
}catch{}
// The map picker can appear before the renderer and the trail have loaded.
const SceneQuality=(()=>{
  const controls=document.querySelectorAll('#qualityPicker [data-quality]');
  const hint=document.getElementById('qualityHint');
  const valid=q=>q==='low'||q==='high';
  let level='high';
  try{
    const saved=localStorage.getItem('xy:quality');
    if(valid(saved))level=saved;
  }catch{}
  function paint(){
    for(const b of controls)b.setAttribute('aria-pressed',String(b.dataset.quality===level));
    hint.textContent=level==='high'
      ?'优先保留羽毛细节，手机持续掉帧时微调预览。'
      :'优先跟拍流畅，保存原片时保持画质。';
  }
  function set(q){
    if(!valid(q)||q===level)return;
    level=q;
    try{localStorage.setItem('xy:quality',level)}catch{}
    paint();
    window.dispatchEvent(new Event('scenequalitychange'));
  }
  for(const b of controls)b.onclick=()=>set(b.dataset.quality);
  paint();
  return {get level(){return level},set};
})();

// The map picker can accept a tap before game.js or the first scene has
// loaded. Request fullscreen in that gesture, never from the loading promise.
window.FieldScreen=(()=>{
  const root=document.documentElement;
  const touch=()=>location.protocol!=='feather:'&&matchMedia('(pointer:coarse)').matches;
  const active=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
  const standalone=()=>navigator.standalone||matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  const request=root.requestFullscreen||root.webkitRequestFullscreen;
  const close=document.exitFullscreen||document.webkitExitFullscreen;
  const supported=!!request&&!!close&&(document.fullscreenEnabled??document.webkitFullscreenEnabled??true);
  let attempted=false,busy=false,landscape=false,paint;
  function sync(){
    const on=active();
    paint?.(on);
    if(on)attempted=true;
    if(on&&touch()&&!landscape&&screen.orientation?.lock){
      landscape=true;
      try{
        Promise.resolve(screen.orientation.lock('landscape')).catch(()=>{});
      }catch{/* The portrait viewport still has a rotated game layout. */}
    }else if(!on&&landscape){
      landscape=false;
      try{screen.orientation?.unlock?.()}catch{}
    }
  }
  async function change(on,manual){
    if(busy||!supported||on===active())return;
    attempted=busy=true;
    try{
      if(on)await request.call(root,{navigationUI:'hide'});
      else await close.call(document);
    }catch{
      if(manual)toast('浏览器未允许切换全屏，可以继续拍摄');
    }finally{busy=false;sync()}
  }
  function enter(){
    if(attempted||!supported||!touch()||active()||standalone()||navigator.userActivation?.isActive===false)return;
    change(true,false);
  }
  function init(render){
    paint=render;sync();
    // A direct map URL has no entrance button. Use the first completed
    // touch in the scene, preserving the gyro's own permission gesture.
    document.getElementById('camera').addEventListener('pointerup',e=>{
      if(!attempted&&e.pointerType==='touch'&&e.isPrimary&&window.XY_ENTERED&&
        document.getElementById('atlas').hidden&&!e.target.closest('#fullscreen,#gyro,[aria-haspopup=dialog],input,textarea,select'))enter();
    },true);
  }
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  return {enter,init,supported,toggle:()=>change(!active(),true)};
})();

// The picker is usable while the engine downloads. Only commit to a scene's
// large textures and point data once the visitor has chosen a destination.
const Atlas=(()=>{
  const el=id=>document.getElementById(id),root=el('atlas');
  const url=new URLSearchParams(location.search);
  const path=key=>window.XUNYU_ASSETS?.[key]||'assets/'+key+'.webp?v='+window.XY_FILES?.rev[key+'.webp'];
  const routes=['woods','orchard','niujiao','autumn','shushan','night','laoshan','hengpaitou'];
  const data=[
    ['林荫步道','林间晨光  /  3D 高斯泼溅','在斑驳的树影下慢慢走，听大斑啄木鸟敲击树干。','menuwoods','woods-small'],
    ['春樱花径','花林  /  午后','穿过花树和木桥，在粉白花簇间找暗绿绣眼鸟的白色眼圈。','menuorchard','orchard'],
    ['牛角大圩','合肥 · 包河区  /  湿地','穿过丙子河拱桥，在风车下看五色花田。沿横城湖向南翻过派河大堤，走上湿地栈道，等白鹭在芦洲间落脚。','menumarsh','marsh'],
    ['金秋湖畔','湖岸  /  落日','穿过银杏长廊，沿湖走到望湖亭；再往南过红枫岗、芦苇湾和荷风栈道，绕镜秋湖走一整圈。','autumn','autumn'],
    ['大蜀山','合肥 · 蜀山区  /  山林','沿环山路走进古火山的阔叶林，在覆苔的倒木旁寻觅仙八色鸫。穿过林间小径，去蜀峰湾等一只翠鸟。','kaifusnow','shushan'],
    ['大蜀山','合肥 · 蜀山区  /  夜观','沿半山云径听领角鸮低鸣，在西峰云台的密林里找斑头鸺鹠。山下可到蜀峰湾等夜鹭。','night','night'],
    ['姥山岛','合肥 · 巢湖  /  湖岛','从湖街浮码头乘游船或快艇横渡巢湖。到小渔村听鸟，循山径去文峰塔，或绕到旧酒店的中庭。','menulaoshan','laoshan'],
    ['横排头','六安 · 裕安区  /  淠河','从听瀑滩看小坝放水，等小白鹭涉水追鱼。沿坝顶走到白色闸楼，再去分流堤凉亭看河心草滩和远处的淠河木桥。','hengpaitou','hengpaitou']
  ];
  const ids=[4,7,6,2,3,0,1];
  const seasonal=i=>i===4||i===5||i===7;
  const seasons=['spring','summer','autumn','winter'];
  const caption=['春日','盛夏','金秋','冬雪'];
  const draw=n=>Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]*n/4294967296);
  const preset=seasons.indexOf(url.get('season'));
  let season=preset<0?draw(4):preset,draft=preset,visited=false;
  // Stable guide IDs let the notes follow the same seasonal roster as the game.
  const facts=[
    [0,'普通翠鸟吞鱼时，鱼头先入口，鱼鳍就不容易卡喉。'],
    [1,'白鹡鸰走路时爱摆尾，刚落地时摆得更快。'],
    [2,'北红尾鸲雌雄羽色不同，翅上却通常都有一块白斑。'],
    [3,'暗绿绣眼鸟在花间忙着吸蜜，也会吃花粉。'],
    [4,'树麻雀的白脸颊上有一对黑斑，雌雄都有。'],
    [5,'红嘴蓝鹊的食谱很杂，既捉蝉，也吃木瓜。'],
    [6,'小白鹭会在浅水里抖脚，惊出躲藏的猎物。'],
    [7,'小鸳鸯出壳不久，就会应着妈妈的呼唤跳出树洞。'],
    [8,'绿头鸭响亮的「嘎嘎」声，其实是雌鸭发出的。'],
    [9,'戴胜会把弯弯的长嘴探进松土里找食物。'],
    [10,'远东山雀会把两种叫声连起来，提醒同伴警戒并靠拢。'],
    [11,'大斑啄木鸟敲树也能宣示领地，雌鸟雄鸟都会敲。'],
    [12,'红耳鹎小时候，脸颊上还没有那抹招牌红。'],
    [13,'白头鹎爱吃果子，也会飞到半空追捕长翅的白蚁。'],
    [14,'红嘴相思鸟有时会加入其他鸟群，一起在林间觅食。'],
    [15,'苍鹭飞起来会缩起长脖子，双腿却向后伸得笔直。'],
    [16,'黑翅长脚鹬的长腿常泛着粉红色，幼鸟的腿要暗些。'],
    [17,'白琵鹭的长嘴像把扁勺，能感知水里细微的振动。'],
    [18,'仙八色鸫常在湿润的林下落叶间寻找蚯蚓。'],
    [19,'银喉长尾山雀爱结伴，常成群穿梭在灌木间。'],
    [20,'灰翅鸫的翼斑有两种颜色，雄鸟银灰，雌鸟浅红褐。'],
    [21,'黑枕黄鹂有一种叫声，听起来很像猫叫。'],
    [22,'有些城市里的乌鸫，连电动车的警报声都能学会。'],
    [23,'实验中，灰喜鹊学会了往水里投放重物，让水面升高。'],
    [24,'东方白鹳飞行时会伸直脖子，还能借着气流翱翔。'],
    [25,'反嘴鹬用上翘的长嘴，在浅水里左右扫着找吃的。'],
    [26,'普通鸬鹚潜水捕鱼后，常张开双翅晾干羽毛。'],
    [27,'领角鸮头顶的两只小「耳朵」，其实是两簇羽毛。'],
    [28,'斑头鸺鹠白天也会活动，有时能见它在树间飞翔。'],
    [29,'夜鹭白天常藏在枝叶间休息，天黑了才忙着觅食。'],
    [27,'领角鸮的幼鸟会发出响亮的嘶嘶声。'],
    [28,'斑头鸺鹠个头虽小，既能捉蝉，也能捕蛙。'],
    [29,'夜鹭幼鸟一身褐色，翅上还点缀着白斑。']
  ];
  let seen=[],noteTimer,noteSince;
  try{seen=(localStorage.getItem('xy:birdNotes')||'').split(',').filter(Boolean).map(Number)}catch{}
  function showNote(site){
    clearTimeout(noteTimer);
    const local=Wildlife.lineup(site,season);
    const pool=facts.map((_,i)=>i).filter(i=>local.includes(facts[i][0]));
    if(!pool.length)return hideNote();
    const last=seen.at(-1);
    let choices=pool.filter(i=>!seen.includes(i));
    if(!choices.length){
      seen=seen.filter(i=>!pool.includes(i));
      choices=pool.length===1?pool:pool.filter(i=>i!==last);
    }
    const other=choices.filter(i=>facts[i][0]!==facts[last]?.[0]);
    if(other.length)choices=other;
    const next=choices[draw(choices.length)];
    seen.push(next);
    try{localStorage.setItem('xy:birdNotes',seen.join(','))}catch{}
    el('birdFact').textContent=facts[next][1];
    el('birdNote').hidden=false;
    noteSince=performance.now();
    noteTimer=setTimeout(()=>showNote(site),7000);
  }
  function hideNote(){
    clearTimeout(noteTimer);
    el('birdNote').hidden=true;
  }
  function arrived(){
    clearTimeout(noteTimer);
    window.FieldLoad?.finish();
    el('loading').hidden=true;
    // Keep the same sentence readable on cached and offline visits without
    // holding up the camera or intercepting the player's first input.
    const left=4500-(performance.now()-noteSince);
    if(left>0)noteTimer=setTimeout(hideNote,left);
    else hideNote();
  }
  const buttons=Array.from(root.querySelectorAll('[data-season]'));
  function pickSeason(choice){
    draft=choice;description(selected);
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',choice===i-1));
  }
  buttons.forEach((b,i)=>b.onclick=()=>pickSeason(i-1));
  let selected=4,current,resolveFirst,enterGoal,enterLive,enterSelected;
  const first=new Promise(resolve=>{resolveFirst=resolve});
  // A wardrobe visit rebuilds the mode dialog. Keep the draft across that
  // redraw, and expose a starting point only after a local trip is confirmed.
  const gates=[[22,'北门','半边街'],[23,'南门','望江西路'],[24,'西入口','蜀山西']];
  let draftGate=null,pendingGate=null;
  function mountGates(){
    if(draftGate==null)return;
    const choices=el('panel').querySelector('.playChoices');
    choices.insertAdjacentHTML('beforebegin',
      '<div id="entryGates" role="group" aria-labelledby="gateTitle"><strong id="gateTitle">入园口</strong>'+
      gates.map(([id,name,near])=>'<button type="button" data-gate="'+id+'"><span>'+name+'</span><small>'+near+'</small></button>').join('')+'</div>');
    if(current===selected&&draft===season)el('gateTitle').textContent='导航至';
    const options=el('entryGates').querySelectorAll('button');
    const choose=id=>{
      draftGate=id;
      for(const b of options)b.setAttribute('aria-pressed',String(Number(b.dataset.gate)===id));
    };
    for(const b of options)b.onclick=()=>choose(Number(b.dataset.gate));
    choose(draftGate);
  }
  function hasGate(){return pendingGate!=null}
  function takeGate(){
    const index=pendingGate;
    pendingGate=null;
    return index;
  }
  function cover(i,season){
    if(i===4){
      if(season===3||season<0)return 'kaifusnow';
      if(season===2)return 'coolridge';
    }
    return data[i][4];
  }
  function description(i){
    const image=cover(i,draft);
    if(i===4||i===5){
      const card=root.querySelector('[data-scene="4"] img');
      if(card&&card.getAttribute('src')!==path(image))card.src=path(image);
    }
    const old=el('atlasView');
    if(old.dataset.cover!==image||old.dataset.failed){
      // A reused <img> keeps painting the previous map until the new image
      // decodes. A fresh element also isolates late load/error callbacks.
      const view=new Image();
      view.id='atlasView';view.alt='';view.fetchPriority='high';
      view.dataset.cover=image;view.hidden=true;
      old.replaceWith(view);
      el('coverState').textContent='加载中…';
      view.onload=()=>{
        if(view!==el('atlasView'))return;
        view.hidden=false;
        el('coverState').textContent='';
      };
      view.onerror=()=>{
        if(view!==el('atlasView'))return;
        view.dataset.failed='1';
        el('coverState').textContent='封面加载失败';
      };
      view.src=path(image);
    }
    el('featureBird').textContent=i===4?(draft>=2?'银喉长尾山雀':'仙八色鸫'):i===5?'领角鸮':i===6?'文峰塔 · 巢湖':i===7?'小白鹭 · 听瀑滩':'';
    if(i===4&&draft===3){
      el('aboutSite').textContent='在环山路听银喉长尾山雀。打开地图，去「开福寺观景台」拍雪山红瓦，或从山门进院。';
      return;
    }
    if(i===4&&draft<0){
      el('aboutSite').textContent='沿环山路走进古火山的阔叶林。春夏在倒木旁寻觅仙八色鸫，秋冬去火山瀑的苔石间找灰翅鸫。';
      return;
    }
    el('aboutSite').textContent=i===4&&draft>=2?
      '环山路上，银喉长尾山雀在细枝间跳跃。沿岔路走向火山瀑，留心苔石上的灰翅鸫。':data[i][2];
  }
  function follow(id){
    if(!Wildlife.present(id,season))season=Wildlife.periods(id)[1];
    visited=true;
  }
  function select(i){
    selected=i;window.XY_BOOT?.select(i);
    const [name,location]=data[i];
    el('destination').textContent=name;
    el('district').textContent=location;
    description(i);
    el('period').hidden=i!==4&&i!==5;
    el('seasons').hidden=!seasonal(i);
    el('sunrise').setAttribute('aria-pressed',i===4);
    el('moonlight').setAttribute('aria-pressed',i===5);
    root.dispatchEvent(new Event('sitechange'));
    el('featureBird').hidden=i<4;
    root.classList.toggle('isleCover',i===6);
    root.querySelectorAll('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.scene)===(i===5?4:i)));
  }
  // The picker is interactive before the main icon library has loaded.
  const excavator='<svg viewBox="0 0 30 22" fill="currentColor" aria-hidden="true">'+
    '<path fill-rule="evenodd" d="M4 16h12a3 3 0 0 1 0 6H4a3 3 0 0 1 0-6Zm0 2a1 1 0 0 0 0 2h12a1 1 0 0 0 0-2ZM1 15V9h5V4h7l3 6v5Zm7-9v4h5.5l-2-4Z"/>'+
    '<path d="m14 5 7-5 2 .5 5 12-2.5 1L21 4l-5.5 5ZM28 11l2 5-4 4h-6l-1-2 6-3Z"/></svg>';
  const summit='<svg viewBox="0 0 24 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">'+
    '<path d="M2 20 12 7l10 13H2ZM12 7V2l8 2.5-8 2M8 13l3 1 2-2 3 1"/></svg>';
  function regionCard(i,place){
    const art=i===4?cover(place===5?5:4,visited?season:preset):data[i][3];
    return '<button class="region" data-scene="'+i+'"><img alt="" src="'+path(art)+'">'+
      '<span>'+data[i][0]+'</span><b class="mapStage">'+
      (i===4?summit+'接近施工完成':excavator+'半施工中')+'</b></button>';
  }
  function open(place,enter){
    current=place;
    if(!el('regions').children.length){
      el('atlasBrand').innerHTML=document.querySelector('header .brand').innerHTML;
      el('regions').innerHTML=ids.map(i=>regionCard(i,place)).join('');
      root.querySelectorAll('[data-scene]').forEach(b=>b.onclick=()=>select(+b.dataset.scene));
      el('sunrise').onclick=()=>select(4);el('moonlight').onclick=()=>select(5);
    }
    el('returnSite').hidden=place==null;
    root.hidden=false;
    selected=place??4;
    pickSeason(visited?season:preset);
    select(place??4);
    function go(i,gate=null){
      if(el('enterSite').disabled)return;
      pendingGate=gate;
      FieldScreen.enter();
      if(seasonal(i)){
        if(draft===-1&&visited)season=(season+1+draw(3))%4;
        else if(draft>=0)season=draft;
        visited=true;
      }
      root.hidden=true;root.dispatchEvent(new Event('depart'));
      enter(i);
    }
    enterLive=()=>{select(4);pickSeason(1);go(4)};
    enterGoal=(place,id)=>{if(place!==6)follow(id);draft=season;go(place)};
    enterSelected=()=>go(selected);
    function chooseGame(host){
      draftGate=selected===4||selected===5
        ?(current===selected&&draft===season&&cam.entrance||gates[0][0]):null;
      PeerDemo.chooseGame(()=>go(selected,draftGate),host);
    }
    el('hostRace').onclick=()=>chooseGame(true);
    el('enterSite').onclick=()=>chooseGame(false);
    el('returnSite').onclick=()=>{draft=season;go(current)};
    if(place!=null)el('enterSite').focus({preventScroll:true});
  }
  document.addEventListener('keydown',e=>{
    if(!root.hidden&&!el('dialog').open&&!el('lesson').open&&e.key==='Escape'&&current!=null)el('returnSite').click();
  });
  const direct=url.has('classic')||url.has('splat')?0:routes.indexOf(url.get('map'));
  if(direct>=0){resolveFirst(direct)}
  else{open(null,resolveFirst);window.FieldLoad?.picker()}
  function loading(i,initial=false){
    const classic=i===0&&(url.has('classic')||!window.WebGL2RenderingContext);
    const progress=initial&&!window.XUNYU_ASSETS;
    el('loading').classList.toggle('entering',!progress);
    el('loading').classList.toggle('lakeLoading',i===3);
    el('loadError').hidden=true;
    el('loadPlace').textContent=data[i][0];
    el('loadTech').textContent=i===7?'淠河 · 坝顶观鹰':i===6?'巢湖 · 水上观鸟':i>=4?caption[season]+' · '+(i===5?'夜观':'日间'):classic?'自然观察':i===0?'3D 高斯泼溅':data[i][1];
    el('loadStage').textContent=progress&&!i&&!classic?'正在加载高斯林景':'正在准备观鸟地';
    el('loadState').textContent='加载中…';
    const image=cover(i,season),panel=el('loadView');
    panel.style.backgroundImage='none';
    panel.dataset.cover=image;
    const art=new Image();
    art.onload=()=>{
      if(panel.dataset.cover===image)panel.style.backgroundImage='url("'+art.src+'")';
    };
    art.src=path(image);
    document.querySelector('.loadArt').hidden=i!==0;
    showNote(i);
    el('loading').hidden=false;
    window.FieldLoad?.scene();
  }
  first.then(i=>{
    if(seasonal(i))visited=true;
    loading(i,true);
  });
  function startField(place){
    select(place);
    enterSelected();
  }
  return {seasonal,first,open,startField,mountGates,hasGate,takeGate,joinField:()=>enterLive(),summer:()=>{season=1;visited=true},loading,arrived,hideNote,go:(place,id)=>enterGoal(place,id),caption,follow,get season(){return season},get selected(){return selected}};
})();
