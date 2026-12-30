// Side assignments never change a rescue's phase or its evidence. Keep this
// model independent of Three.js and the DOM so it also validates saved games.
const PatrolBook=(()=>{
  const groups=['现场巡护','生态调查','轻行巡查'];
  const people={...RescueBook.people,
    warden:{name:'许川',job:'护林员',skin:'pine',pose:0,bio:'他在观鸟点提醒车手减速，也记录你沿路慢行的每一米。'},
    skipper:{name:'周船长',job:'渡船船长',skin:'lake',pose:0,bio:'他把两岸的巡护信交给过湖的乘客。上船前别忘了接信。'}};
  const cards=[
    {id:'bank',title:'潮痕里的访客',by:'ranger',where:'北雁湖 · 望蜀台',stops:[[8,0]],goal:1,
      brief:'风把一些东西推到了岸边。找出两件人为垃圾，留住这里原有的小生境。',
      reply:'瓶子和易拉罐都带回了站里。你留下的枯枝，是小虫的家。',medal:'净滩先锋',icon:'wave'},
    {id:'pane',title:'让鸟看见窗',by:'naturalist',where:'北雁湖 · 观鸟小屋',stops:[[8,2]],goal:3,unit:'扇',
      brief:'小屋的窗上倒映着树影。帮我把三扇窗的外侧都贴上密集的防撞点阵。',
      reply:'窗外的树还在倒映，玻璃的边界也能看得清了。',medal:'窗前守望',icon:'window'},
    {id:'line',title:'河湾的两截线',by:'angler',where:'横排头 · 听瀑滩 → 白鹭洲',stops:[[7,0],[7,5]],goal:2,unit:'处',
      brief:'两处岸边都有断线。顺着线找到空线轴，把它卷好带走。遇到缠着鸟的线就留给巡护员。',
      reply:'两处断线都收齐了。钓位旁我也会再放一只废线回收筒。',medal:'清溪理线人',icon:'reel'},
    {id:'path',title:'花田让一让',by:'ranger',where:'牛角大圩 · 风车花田',stops:[[2,1]],goal:1,
      brief:'一窝地栖鸟藏在草间。请给来拍风车的游客选一条绕开草窝的路。',
      reply:'游客沿步道绕过了草窝。这里仍能看见风车，也安静了许多。',medal:'草间留白',icon:'nest'},
    {id:'trio',title:'同一片天空',by:'naturalist',where:'任选一张地图 · 三种野鸟',goal:3,unit:'种',
      brief:'在同一张地图手动拍到三种不同的野鸟。第一张确定调查地图，离开后可回来接着拍。',
      reply:'同一片地方住着三种不同的鸟。这页可以留给下一班做对照。',medal:'三羽相逢',icon:'flock'},
    {id:'flight',title:'起飞之前，落地之后',by:'doctor',where:'任一地图 · 两种姿态',goal:2,unit:'张',
      brief:'手动记录一只未起飞的野鸟，再拍一张飞行中的。先后不限，远远等它自己起飞。',
      reply:'飞行和停栖各有自己的姿态。下次我们可以用这组照片教人辨认。',medal:'动静之间',icon:'wing'},
    {id:'divide',title:'水岸与树梢',by:'ranger',where:'北雁湖 · 大蜀山',goal:2,unit:'地',
      brief:'在北雁湖拍一种水边活动的鸟，再去大蜀山拍一种非水鸟。两地都要手动拍摄，先后不限。',
      reply:'一边守着浅滩，一边守着林子。你把山和湖放进了同一份记录。',medal:'山湖双栖',icon:'ridge'},
    {id:'web',title:'小小食物网',by:'naturalist',where:'任一地图 · 微距与长焦',goal:2,unit:'张',
      brief:'用微距拍下一只昆虫，再用相机手动拍下一只野鸟。先后不限，冬天可换个季节找虫。',
      reply:'一只小虫和一只鸟，刚好可以放在自然课的两页上。',medal:'微观搭档',icon:'butterfly'},
    {id:'quiet',title:'长椅旁的八秒',by:'ranger',where:'金秋湖畔 · 湖畔长椅',stops:[[3,0]],goal:8,unit:'秒',
      brief:'到长椅旁下车，收起面板，停下脚步连续静候八秒。可以转头看鸟。走动后重新计时。',
      reply:'水边重新安静下来。你有没有发现，停下来反而看得更多？',medal:'静听湖畔',icon:'ear'},
    {id:'green',title:'不用油的路',by:'warden',where:'任一地图 · 绿色出行',goal:300,unit:'米',
      brief:'步行、骑自行车或小电驴，累计巡护 300 米。沿路骑行也算，坐直达观光车不计。',
      reply:'这一路没有引擎轰鸣，林子里还听得见鸟叫。',medal:'青径旅人',icon:'bike'},
    {id:'ferry',title:'两岸一封信',by:'skipper',where:'姥山岛 · 两岸码头',stops:[[6,0]],goal:1,unit:'程',
      brief:'在岸上接下这封信，乘游船或快艇完整过湖一次，到对岸下船交给码头值班员。往返方向都可以。',
      reply:'对岸已经收到了。船尾的浪花散了，下一班的信也快来了。',medal:'巢湖信使',icon:'ship'},
    {id:'slow',title:'慢过林间',by:'warden',where:'拉力赛车 · 道路慢行',goal:150,unit:'米',
      brief:'签署护林协议，亲自驾驶赛车。只计算在道路上以不高于 30 km/h 行驶的里程。累计 150 米，赛车导航不计。',
      reply:'这枚章是给能收住油门的人。路过观鸟点，记得把安静留给鸟。',medal:'克制的油门',icon:'wheel'}
  ];
  const tasks=new Map(cards.map((t,i)=>[t.id,{...t,group:Math.floor(i/4),unit:t.unit||'次'}]));
  const masters=[
    ['egret','白鹭归波','egret'],['tit','林间育幼','leaf'],['thrush','翻叶寻踪','worm'],['band','蓝环重逢','ring'],
    ['letters','四方回信','letter'],['warden','山湖守护者','mountain']
  ];
  const list=Array.from(tasks.values());
  const medals=masters.map(([id,title,icon],index)=>({id,title,icon,group:3,index}))
    .concat(list.map(t=>({id:t.id,title:t.medal,icon:t.icon,group:t.group,task:t})));
  const initial=()=>({version:1,revision:0,active:null,rows:{},pin:null});
  const progress=(s,id)=>s.rows[id]?.n??0;
  const count=s=>list.filter(t=>s.rows[t.id]?.done!=null).length;
  function earned(s,story){
    const won=new Map(),records=story?.records??[],letters=story?.stamps??[];
    records.forEach((r,i)=>won.set(masters[i][0],r.when));
    if(letters.length===RescueBook.jobs.length)won.set('letters',Math.max(...letters.map(r=>r.when)));
    for(const t of list)if(s.rows[t.id]?.done!=null)won.set(t.id,s.rows[t.id].done);
    if(won.size===medals.length-1)won.set('warden',Math.max(...won.values()));
    return won;
  }
  // Identify the evidence slot from the actual exposure. A burst of one bird
  // counts once. Only the album id is saved here, never another photo blob.
  function proof(id,e){
    if(!Number.isInteger(e.place)||e.place<0||e.place>8||typeof e.capture!=='string')return null;
    if(e.type==='macro'){
      if(id!=='web'||!/^micro-\d{1,16}(?:~\d{1,8})?$/.test(e.capture)||!Number.isInteger(e.insect)||e.insect<0||e.insect>9999)return null;
      return {slot:'macro',capture:e.capture,insect:e.insect,place:e.place};
    }
    if(e.type!=='photo'||e.caseBird||!/^\d{1,16}$/.test(e.capture)||!Number.isInteger(e.bird)||e.bird<0||e.bird>=420)return null;
    const slot=id==='trio'?String(e.bird):id==='flight'?(e.flying?'air':'rest'):
      id==='divide'?(e.place===8&&e.water?'lake':e.place===4&&!e.water?'hill':null):id==='web'?'bird':null;
    return slot&&{slot,capture:e.capture,bird:e.bird,place:e.place};
  }
  function acceptable(id,row,p){
    return p&&!row.some(r=>r.slot===p.slot||r.capture===p.capture||(id==='trio'&&r.place!==p.place));
  }
  function advance(s,e,story,when=Date.now()){
    if(!s||e.ticket!==s.revision||!Number.isSafeInteger(when)||when<0||when>8.64e15)return null;
    const out={...s,revision:s.revision+1};
    if(e.type==='select'){
      if(s.active===e.id||e.id!==null&&(!tasks.has(e.id)||s.rows[e.id]?.done!=null))return null;
      out.active=e.id;
    }else if(e.type==='wear'){
      if(s.pin===e.id||e.id!==null&&!earned(s,story).has(e.id))return null;
      out.pin=e.id;
    }else{
      const t=tasks.get(s.active);
      if(!t||s.active!==e.id)return null;
      const row=s.rows[t.id]??{n:0},record={...row};
      if(t.group===1){
        const picks=row.picks??[],p=proof(t.id,e);
        if(!acceptable(t.id,picks,p))return null;
        record.picks=picks.concat(p);record.n++;
      }else if(t.group===0){
        const [site,index]=t.stops[Math.min(row.n,t.stops.length-1)];
        if(e.type!=='solve'||e.site!==site||e.index!==index||e.stage!==row.n)return null;
        record.n++;
      }else if(t.id==='ferry'){
        if(e.type!=='land'||e.site!==6||![0,1].includes(e.from)||e.to!==1-e.from)return null;
        record.n++;record.from=e.from;
      }else if(t.id==='quiet'){
        if(e.type!=='wait'||e.site!==3||!(e.seconds>=t.goal)||!Number.isFinite(e.seconds))return null;
        record.n=t.goal;
      }else{
        if(e.type!=='move'||!Number.isInteger(e.metres)||e.metres<1||e.metres>25)return null;
        record.n=Math.min(t.goal,row.n+e.metres);
      }
      if(record.n===t.goal){record.done=when;out.active=null}
      out.rows={...s.rows,[t.id]:record};
    }
    return out;
  }
  function read(raw){
    if(raw==null)return initial();
    try{
      const s=JSON.parse(raw);
      if(s?.version!==1||!Number.isSafeInteger(s.revision)||s.revision<0||
         typeof s.rows!=='object'||Array.isArray(s.rows)||!s.rows||
         s.active!==null&&(!tasks.has(s.active)||s.rows[s.active]?.done!=null)||
         s.pin!==null&&!medals.some(m=>m.id===s.pin))return null;
      for(const [id,r] of Object.entries(s.rows)){
        const t=tasks.get(id);
        if(!t||!Number.isInteger(r?.n)||r.n<1||r.n>t.goal||
            ((r.done!=null)!==(r.n===t.goal))||
            r.done!=null&&(!Number.isSafeInteger(r.done)||r.done<0||r.done>8.64e15))return null;
        if(t.group===1){
          if(!Array.isArray(r.picks)||r.picks.length!==r.n)return null;
          const checked=[];
          for(const p of r.picks){
            const q=proof(id,{...p,type:p.slot==='macro'?'macro':'photo',flying:p.slot==='air',water:p.slot==='lake'});
            if(!acceptable(id,checked,q)||p.slot!==q.slot)return null;
            checked.push(q);
          }
        }
        if(id==='quiet'&&r.n!==t.goal||id==='ferry'&&![0,1].includes(r.from))return null;
      }
      return s;
    }catch{return null}
  }
  return {initial,read,advance,progress,count,earned,list,task:id=>tasks.get(id),groups,people,medals};
})();
