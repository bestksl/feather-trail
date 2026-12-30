// A case belongs to the current local player. Only chapter facts persist.
// Locations are authored field points, never pointers to a scene or actors.
const RescueBook=(()=>{
  const people={
    ranger:{name:'林溪',job:'巡护员',skin:'pine',pose:0,bio:'每天走一遍湖岸。她总是先看脚印，再看水面。'},
    doctor:{name:'方遥',job:'救护兽医',skin:'lake',pose:2,bio:'带着周转箱在山湖之间出诊。食物都要先交给她检查。'},
    angler:{name:'周师傅',job:'岸钓志愿者',skin:'dune',pose:3,bio:'守着望蜀台旁的钓位。收竿时一定会把断线一并带走。'},
    naturalist:{name:'夏禾',job:'林间调查员',skin:'ember',pose:5,bio:'腰包里常备一枚放大镜。她能从一片叶子读出整顿午餐。'}
  };
  const items={
    fish:'小鱼',shrimp:'小虾',larva:'食叶幼虫',worm:'蚯蚓',berry:'熟浆果'
  };
  // The need belongs to a species, not a silhouette or its broad habitat.
  // A case may deliberately override it (a healthy ringed bird needs none).
  const diets={
    6:{method:'fish',menu:['fish','shrimp'],guide:'angler'},
    10:{method:'leaf',menu:['larva','larva'],guide:'naturalist'},
    22:{method:'litter',menu:['worm','berry'],guide:'naturalist'}
  };
  const jobs=[
    {giver:'ranger',label:'飞过树梢',brief:'手动抓拍飞行中的野鸟，给下一班巡护员认鸟用。',
      tips:'听到拍翅声时，跟住飞行方向，按住快门。',reply:'翅膀的轮廓也能认鸟。这张留给下一班。'},
    {giver:'angler',label:'水边邻居',brief:'拍一只常在水边活动的野鸟。游禽、鹭、翠鸟都可以。',
      tips:'湖心看游禽，芦苇外缘看鹭，水边木桩上找翠鸟。',reply:'我把照片夹在钓箱里，提醒大家收好线。'},
    {giver:'naturalist',label:'从花朵开始',brief:'带微距镜头拍下一只昆虫，给林间的食物网补上一页。',
      tips:'换微距套装，走到花丛旁，点昆虫举镜。',reply:'一朵花旁边也有完整的世界。谢谢你的微距记录。'},
    {giver:'doctor',label:'回到野外',brief:'在野外拍到小白鹭、远东山雀或乌鸫中的任意一种。',
      tips:'三位老朋友的同类都算。看见了就记录，无需靠近。',reply:'它们在熟悉的环境里生活，正是我们希望看到的。'}
  ];
  const qualifies=(id,p)=>p?.type==='macro'?id===2:
    p?.type==='bird'&&Number.isInteger(p.bird)&&p.bird>=0&&
    (id===0?p.flying===true:id===1?p.waterside===true:id===3?Object.hasOwn(diets,p.bird):false);
  const validPhoto=id=>typeof id==='string'&&/^\d{1,16}$/.test(id);
  const validMacro=id=>typeof id==='string'&&/^micro-\d{1,16}(?:~\d{1,8})?$/.test(id);
  const validDate=n=>Number.isSafeInteger(n)&&n>=0&&n<=8.64e15;
  const isJob=i=>Number.isInteger(i)&&i>=0&&i<jobs.length;
  const cases=[
    {
      title:'钓线那头',bird:6,tag:'湖 01',site:8,index:0,place:'望蜀台',
      brief:'有只小白鹭来回抬脚，却没往前走。能从望蜀台替我看清它脚边的东西吗？',
      clue:'黑嘴、白羽，脚边拖着一截细线。站在木台上看，别下水。',
      report:'脚趾上缠了鱼线。它一挣扎，线就绷紧了。',
      responses:['下水拉住鱼线','标记位置，通知巡护员'],correct:1,
      warning:'拉紧的线可能伤到它。留出空间，让巡护员来。',
      care:'线已取下。它开始主动啄食了。你在浅水里见过它追什么？',
      diets:['小鱼和小虾','面包和饼干'],meal:0,
      food:'望蜀台旁有钓位。等浮漂整个沉下去再提竿，换虾笼时看拉绳。沿湖的钓位都能用。',
      returnLine:'我会检查这份鱼虾。等伤口长好，还要看它能不能独立走动、捕食和飞行。',
      recovery:'几天后，它已能稳稳落脚，在浅水池里自己捉到鱼。右脚的蓝环记着「湖 01」。',
      release:'方遥在浅滩打开周转箱。站在木台上，留意它怎样伸颈捕鱼。',
      note:'起飞时，两只黄脚都在身后舒展开了。周师傅说，等它再回来，岸边要干干净净。',
      reward:'浅滩守望'
    },
    {
      title:'叶背的午餐',bird:10,tag:'山 02',site:4,index:22,place:'北门',
      brief:'北门外，撞过玻璃的远东山雀还伏在路边。先记下它的位置，我带周转箱过来。',
      clue:'留意白脸颊和黑领带。守在一旁，别把它赶向车道。',
      report:'它很久没离开原地，一侧翅膀低垂。路上还有车经过。',
      responses:['请林溪隔开行人，联系方遥','把它抛起来试飞'],correct:0,
      warning:'强行试飞有二次受伤的风险。让专业人员接手。',
      care:'它醒过来了。夏禾发现北门林缘的嫩叶上有一排缺口。什么食物会藏在叶背？',
      diets:['一盒活虾','小型昆虫幼虫'],meal:1,
      food:'到北门外的花丛，用微距找到访花的凤蝶。看清它停在哪丛叶子，再检查叶背的幼虫。',
      returnLine:'两条幼虫都收到了。它自己从叶脉上叼走了第一条，接下来看短距离飞行。',
      recovery:'几天后，它已经能从低枝飞回高枝。林溪也给那扇玻璃贴上了防撞标记。',
      release:'北门林缘有连着的树冠。看，它盯上了叶子旁的小虫。',
      note:'起先只听到两声短叫。过了一会儿，树冠里有另一只山雀回答了它。',
      reward:'林间寻踪'
    },
    {
      title:'落叶底下',bird:22,tag:'山 03',site:4,index:1,place:'火山瀑',
      brief:'火山瀑的乌鸫平时翻着落叶跑。今天它拖着一只脚，几次想起飞都没成功。',
      clue:'留意火山岩上的长尾巴。停下脚步，看看它能不能稳稳落脚。',
      report:'它试着蹬地，却站不稳。附近的游人越来越多。',
      responses:['围拢拍照','请大家绕行，等巡护员接应'],correct:1,
      warning:'人群会让受伤的鸟反复惊飞。退开一些，再把位置告诉林溪。',
      care:'乌鸫会翻开湿叶，也会在果树上停留。按它的取食习惯，哪些可以一起带回来？',
      diets:['蚯蚓和成熟浆果','只带湖里的小鱼'],meal:0,
      food:'找一小片湿软的落叶，再看看林边果枝。翻完叶子放回去，留一些果子给别的鸟。',
      returnLine:'浆果和蚯蚓都齐了。它开始用嘴翻叶子了。接下来要确认它能双脚交替落地。',
      recovery:'一周后，雨停了。它能连续跳过石块，转身落地也不再偏向一侧。',
      release:'雨后的林缘留着厚厚的腐叶。看它侧过头，听一听脚下的动静。',
      note:'乌鸫在低枝停了几秒就钻进林下。对讲机里传来周师傅的声音，「湖边有只戴蓝环的鸟！」',
      reward:'听见林下'
    },
    {
      title:'又见蓝环',bird:6,tag:'湖 01',site:8,index:0,place:'望蜀台',
      brief:'它站在从前的木台旁。右脚有一圈蓝色，能帮我读清环号吗？',
      clue:'从木台远看白鹭。右脚的蓝环和它走路的姿势，都是线索。',
      report:'蓝环「湖 01」。它能稳稳走动，已经自己捉到两条鱼。要再靠近吗？',
      responses:['留在岸上记录，不打扰它','带鱼去追它'],correct:0,
      warning:'它已经能自己觅食，保持距离就好。',
      food:'白鹭在自己觅食。望蜀台的钓位还遗留了一截废线，找出它，收进回收筒。',
      method:'cleanup',guide:'angler',menu:[],note:'湖 01 自己选了这片浅水。周师傅在钓位旁放下收线筒。以后再来，记得看看伙伴们留给你的摄影委托。',
      reward:'山湖巡护员'
    }
  ].map(c=>({...diets[c.bird],...c}));
  const initial=()=>({version:1,job:null,stamps:[],capture:null,chapter:0,phase:'offer',bag:[],picked:[],trace:null,observed:'',records:[],paused:false,revision:0});
  // Persist a patch per item so the same leaf cannot be harvested twice.
  const sources={fish:['fish','shrimp'],leaf:['larva',null,null,'larva'],litter:[null,'worm','berry',null],cleanup:[]};
  const steps=['offer','observe','report','diet','gather','deliver','recover','release','done'];
  const orders=[...steps.slice(0,3),'clean','done'];
  const order=c=>c.menu.length?steps:orders;
  const names={offer:'接报',observe:'观察',report:'判断',diet:'接诊',gather:'备食',deliver:'交接',recover:'康复',release:'放归',clean:'收线',done:'回信'};
  const list=s=>cases[s.chapter];
  const source=(s,n)=>sources[list(s).method][n];
  const isLeaf=s=>list(s).method==='leaf';
  // Switching season mid-chapter must not empty a half-full nursery box.
  const nursery=(s,season)=>isLeaf(s)&&(s.trace==='nursery'||season===3);
  const complete=s=>s.phase==='done'&&s.chapter===cases.length-1;
  const validProof=e=>e==='watch'||e==='camera';
  const canTrace=id=>id===3||id===22;
  function valid(s){
    if(!s||s.version!==1||typeof s.paused!=='boolean'||!Number.isSafeInteger(s.revision)||s.revision<0||
      !Number.isInteger(s.chapter)||!list(s)||!Array.isArray(s.bag)||!Array.isArray(s.records))return false;
    const c=list(s),sequence=order(c),i=sequence.indexOf(s.phase);
    const job=s.job??null,stamps=s.stamps??[];
    if(!Array.isArray(stamps)||stamps.length>jobs.length||new Set(stamps.map(m=>m?.job)).size!==stamps.length||
       stamps.some(m=>!m||!isJob(m.job)||!validDate(m.when)||!Number.isInteger(m.place)||m.place<0||m.place>8||
         (m.micro!=null&&(m.job!==2||!validMacro(m.micro)||!Number.isInteger(m.insect)||m.insect<0||m.insect>=48))||
         (m.capture!=null&&(!validPhoto(m.capture)||m.job===2||!Number.isInteger(m.bird)||m.bird<0||m.bird>=420)))||
       (job!==null&&(!isJob(job)||stamps.some(m=>m.job===job)))||(!complete(s)&&(stamps.length||job!==null)))return false;
    if(s.paused&&(s.phase==='offer'||s.phase==='done'))return false;
    if(s.capture!=null&&(s.observed!=='camera'||!validPhoto(s.capture)))return false;
    if(i<0||s.records.length!==s.chapter+Number(s.phase==='done')||
      s.records.some((r,j)=>!r||r.chapter!==j||!validProof(r.proof)||!validDate(r.when)||
        (r.capture!=null&&(r.proof!=='camera'||!validPhoto(r.capture))))||
      (i<2?s.observed!=='':!validProof(s.observed)))return false;
    if(s.trace!==null&&(!isLeaf(s)||(!canTrace(s.trace)&&(s.trace!=='nursery'||(s.phase==='gather'&&!s.bag.length)))||i<steps.indexOf('gather')))return false;
    if(s.bag.length>c.menu.length||remaining(s)===null)return false;
    if(!Array.isArray(s.picked)||s.picked.length!==s.bag.length||new Set(s.picked).size!==s.picked.length||
       !s.picked.every((n,i)=>Number.isInteger(n)&&source(s,n)===s.bag[i]))return false;
    if(s.phase==='gather'&&s.bag.length>=c.menu.length)return false;
    if(s.phase==='deliver'&&s.bag.length!==c.menu.length)return false;
    if(s.phase!=='deliver'&&s.phase!=='gather'&&s.bag.length)return false;
    if(isLeaf(s)&&(s.bag.length||i>steps.indexOf('gather'))&&s.trace===null)return false;
    return true;
  }
  function read(value){
    if(value==null)return initial();
    try{const s=JSON.parse(value);return valid(s)?s:null}catch{return null}
  }
  // No inventory outside a case. Replaying an event or a delayed shutter
  // from a previous chapter cannot grant food or a second completion.
  function advance(s,e,when=Date.now()){
    if(!valid(s)||!e||e.revision!==s.revision)return null;
    const c=list(s),out={...s,revision:s.revision+1};
    if(e.kind==='pause'||e.kind==='resume'){
      if(s.paused===(e.kind==='pause')||s.phase==='offer'||s.phase==='done')return null;
      out.paused=!s.paused;return out;
    }
    if(s.paused)return null;
    if(complete(s)){
      const stamps=s.stamps??[];
      if(e.kind==='take'&&isJob(e.job)&&s.job!==e.job&&!stamps.some(m=>m.job===e.job))out.job=e.job;
      else if(e.kind==='withdraw'&&s.job!=null)out.job=null;
      else if(e.kind==='stamp'&&s.job!=null&&qualifies(s.job,e.proof)){
        const mark={job:s.job,place:e.place,when};
        if(e.proof.capture!=null){mark.capture=e.proof.capture;mark.bird=e.proof.bird}
        if(e.proof.micro!=null){mark.micro=e.proof.micro;mark.insect=e.proof.insect}
        out.stamps=stamps.concat(mark);out.job=null;
      }else return null;
      return valid(out)?out:null;
    }
    switch(s.phase){
      case 'offer':
        if(e.kind!=='accept')return null;
        out.phase='observe';break;
      case 'observe':
        if(e.kind!=='observe'||e.bird!==c.bird||!validProof(e.method))return null;
        out.observed=e.method;out.capture=e.capture??null;out.phase='report';break;
      case 'report':
        if(e.kind!=='answer'||e.choice!==c.correct)return null;
        out.phase=c.menu.length?'diet':'clean';break;
      case 'diet':
        if(e.kind!=='diet'||e.choice!==c.meal)return null;
        out.phase='gather';break;
      case 'gather':
        if(e.kind==='trace'&&isLeaf(s)&&s.trace===null&&canTrace(e.id)){
          out.trace=e.id;break;
        }
        if(e.kind!=='collect')return null;
        if(isLeaf(s)&&s.trace===null){
          if(e.from!=='nursery'||!nursery(s,e.season))return null;
          out.trace='nursery';
        }
        if(!Number.isInteger(e.patch)||s.picked.includes(e.patch)||source(s,e.patch)!==e.item||!remaining(s).includes(e.item))return null;
        out.picked=s.picked.concat(e.patch);
        out.bag=s.bag.concat(e.item);
        if(out.bag.length===c.menu.length)out.phase='deliver';
        break;
      case 'deliver':
        if(e.kind!=='deliver')return null;
        out.bag=[];out.picked=[];out.phase='recover';break;
      case 'recover':
        if(e.kind!=='clear')return null;
        out.phase='release';break;
      case 'release':case 'clean':
        if(e.kind!==(s.phase==='clean'?'recycle':'departed'))return null;
        out.phase='done';out.records=s.records.concat({chapter:s.chapter,proof:s.observed,capture:s.capture??null,when});break;
      case 'done':
        if(e.kind!=='next'||s.chapter>=cases.length-1)return null;
        out.phase='offer';out.chapter++;out.trace=null;out.observed='';out.capture=null;break;
    }
    return valid(out)?out:null;
  }
  function remaining(s){
    const need=list(s).menu.slice();
    for(const key of s.bag){
      const index=need.indexOf(key);
      if(index<0)return null;
      need.splice(index,1);
    }
    return need;
  }
  return {people,cases,items,source,isLeaf,nursery,jobs,qualifies,complete,names,order,list,initial,advance,read,valid,remaining,canTrace};
})();
