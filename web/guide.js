// The guide draws one page at a time. A card never warms a 3D texture.
const Guide=(()=>{
  const rarity=['常见','少见','稀有','珍稀'];
  const mountain=site=>site===4||site===5;
  // A guide filter, never a scene or a saved place. Shared species appear
  // once, with the same local completion rules as each area's own checklist.
  const combined=-2,{sites,name}=Atlas.shushanLake;
  const areas=b=>sites.filter(i=>belongsHere(i,b));
  const included=(site,b)=>site===combined?areas(b).length>0:site<0||belongsHere(site,b);
  const photographed=(site,b)=>site===combined?areas(b).some(i=>recorded(i,b)):site<0?!!journal[b.id]:recorded(site,b);
  function startArea(b){
    const available=areas(b),preferred=ready?cam.place:Atlas.selected;
    return available.includes(preferred)?preferred:available[0];
  }
  function siteOptions(){
    const option=i=>'<option value="'+i+'">'+habitats[i][0]+'</option>';
    return '<option value="-1">所有地图</option><option value="'+combined+'">'+name+'</option>'+
      '<optgroup label="分区">'+sites.map(option).join('')+'</optgroup>'+
      Atlas.otherRegions.map(option).join('');
  }
  const seasonText=(b,site)=>(mountain(site)||site===8)?({'0,1':'春夏','2,3':'秋冬','0,2':'春秋'})[Wildlife.periods(b.id)?.join()]||'四季':'';
  const number=b=>String(b.id+1).padStart(3,'0');
  const tier=b=>b.tier==null?'常驻':rarity[b.tier];
  const locationText=(b,site)=>[habitats[site][0],seasonText(b,site)].filter(Boolean).join(' · ');
  const localHint=(id,site)=>site===7?Wildlife.riverHint(id):site===6?Wildlife.islandHint(id):mountain(site)?FieldMap.hint(id):'';
  // These birds also appear in Shushan. Keep their guide IDs and sounds but
  // point photographers to the lakeshore instead of a different map.
  const islandClues={
    19:'沿登岛小路找伸向光亮处的细枝，留意白脸和比身体还长的尾羽。',
    29:'向码头周围的水岸看，找黑色的头顶和两侧的白颊。',
    83:'沿湖岸找白色从脸延伸到胸腹、尾下栗红的身影。',
    178:'从船上望向水边，黑白斑驳的大头上竖着蓬松羽冠。',
    301:'望向湖边，灰背下露出一片亮黄，尾羽格外修长。'
  };
  const beiyanClues={
    0:'站在望蜀台看荷叶旁的木桩，等蓝色身影俯冲入水。',
    6:'在望蜀台和东湾水边留意迈着黑腿、停步探鱼的小白鹭。',
    8:'从栈桥两侧向湖面看，找成对游动的绿头鸭。',
    80:'沿睡莲塘和苇岛的荷叶边缘寻找红嘴黑色的小身影。'
  };
  const clue=(b,site)=>site===8?(beiyanClues[b.id]||b.clue):site===5&&b.id>=30&&Wildlife.owlStop(b.id)!=null?
    FieldMap.hint(b.id)+'。'+b.clue:site===4&&b.id===245?'沿湖向南看芦苇穗下的细枝，找棕红色圆头和短厚的嘴。':
    site===4&&b.id===224?'从入口往左上方找一顶红棕色小帽，留意眼侧的黑纹和细长的尾羽。':
    site===4&&b.id===4?'沿入口和环山路找成群跳着啄食的树麻雀。惊飞后退开几步，等它们陆续落回地面。':
    site===4&&b.id===9?'看看山脚林缘的草地，留意戴胜走走停停，用长喙探土。':
    site===4&&b.id===18?'春夏的稀客，沿山路深入林下，在落叶和低枝间耐心守候。':
    site===4&&b.id===23?'山腰林缘和各入口常有灰喜鹊结伴换枝，留意长尾和蓝灰色翅膀。':
    site===4&&b.id===0?'南湖栈桥的木桩、桃花岛的栏杆和水边都值得等一等。':
    site===4&&b.id===3?'从入口或桃花岛看向树梢，留意橄榄绿色羽毛和一圈白色眼环。':site===4&&b.id===22?'环山路边找低头啄食、蹦跳的乌鸫。春夏白天留意低枝上的巢，远远等亲鸟送食。':
    site===4&&b.id===160?'在蜀峰湾的水边找鱼群。等鹗在水面上方悬停，跟住俯冲和出水的瞬间。':
    site===4&&Soaring.ids().includes(b.id)&&cam.place===4?'从电视塔观景台向东抬头，留意山脊上方滑翔和快速过境的身影。':site===7?Heng.hint(b.id)+(b.id>=30?'。'+b.clue:''):site===6?(islandClues[b.id]??b.clue):b.clue;
  const sizeLabel=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
  const shortDate=n=>new Date(n).toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'});
  const options=(items)=>items.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('');
  const pageSize=()=>touchDisplay.matches||innerHeight<580||innerWidth<720?8:15;
  let filter;
  function card(b,site,inGuide=false){
    const p=journal[b.id],done=photographed(site,b);
    const status=done&&p?'最佳 '+Number(p.score)+' 分':site===combined?areas(b).map(i=>habitats[i][0]).join(' / '):site<0?habitats[guidePlace(b)][0]:
      !inGuide&&b.tier!=null&&site!==7&&!(site===4&&Wildlife.grove(b.id))?'正在来访':localHint(b.id,site)||'本地待拍';
    return '<button class="birdCard '+(done?'lit':'unseen')+'" data-id="'+b.id+'" aria-label="'+b.name+'，'+(done?'已拍':'未拍')+'，'+status+'">'+
      (inGuide?'<small><b>'+number(b)+'</b><em data-tier="'+b.tier+'">'+tier(b)+'</em></small>':'')+
      '<img alt="" decoding="async" src="'+file(b.id)+'"><div><strong>'+b.name+'</strong><span>'+status+'</span></div>'+
      (done?'<i>'+icon('check')+'</i>':'')+'</button>';
  }
  const signIn='<button id="guideLogin" class="primary">登录</button>';
  // Carry only catalog searches and navigation across an explicit sign-in.
  // Photo records and all display data are read again from the current album.
  function navigation({site,q,state,rank,page,bird}){
    const index=(n,max)=>Number.isInteger(n)&&n>=0&&n<max?n:-1;
    if(site!==combined)site=index(site,habitats.length);
    const term=typeof q==='string'&&q.length<=70?q.trim().toLowerCase().replace(/^#/,''):'';
    const known=term&&birds.some(b=>b.name.includes(term)||b.latin.toLowerCase().includes(term)||
      b.family?.includes(term)||(/^\d{1,3}$/.test(term)&&Number(term)===b.id+1));
    const result={site,q:known?q:'',state:['lit','unseen','new'].includes(state)?state:'all',
      rank:index(rank,rarity.length+1),page:Math.max(0,index(page,birds.length))};
    if(index(bird,birds.length)>=0&&included(site,birds[bird]))result.bird=bird;
    return result;
  }
  function resume(target){
    const {bird,...rest}=navigation(target);
    filter=rest;
    if(bird!==undefined)detail(bird,rest.site,true);
    else show();
  }
  function open(site){resume({site})}
  function show(){
    if(!filter)return open();
    panel('我的图鉴',anyCount()+' / '+birds.length+' 种已拍',
      '<div class="guideTools"><div class="indexTabs">'+[['all','全部'],['lit','已拍'],['unseen','未拍'],['new','新增']].map(([k,v])=>'<button data-state="'+k+'">'+v+'</button>').join('')+'</div>'+
      '<label class="guideFind">'+icon('search')+'<input type="search" id="findBird" maxlength="70" placeholder="鸟名、学名、编号" aria-label="搜索鸟名、学名或编号"></label>'+
      '<select id="guideSite" aria-label="按观鸟地筛选">'+siteOptions()+'</select>'+
      '<select id="guideRank" aria-label="按稀有度筛选"><option value="-1">稀有度</option>'+options([...rarity,'常驻'])+'</select>'+
      '<button class="exportBtn" id="manageSave">'+icon('download')+'备份与恢复</button></div>'+
      '<div id="guideScroll"><div class="birdGrid" id="guideGrid"></div></div><div class="guideFoot"><span id="resultCount" aria-live="polite"></span><div class="pager">'+
      '<button id="guidePrev" aria-label="上一页">'+icon('back')+'</button><select id="pageJump" aria-label="跳到指定页"></select><button id="guideNext" aria-label="下一页">'+icon('next')+'</button></div>'+
      (FieldAccount.canLogin?signIn:'<span class="guideHint">灰色为未拍，拍到后点亮</span>')+'</div>','guide');
    if($('guideLogin'))$('guideLogin').onclick=()=>FieldAccount.loginGuide(navigation(filter));
    $('findBird').value=filter.q;$('guideSite').value=filter.site;$('guideRank').value=filter.rank;
    $('manageSave').onclick=backup;
    const set=(k,v)=>{filter[k]=v;filter.page=0;render()};
    $('findBird').oninput=e=>set('q',e.target.value);
    $('guideSite').onchange=e=>set('site',+e.target.value);
    $('guideRank').onchange=e=>set('rank',+e.target.value);
    dialog.querySelectorAll('[data-state]').forEach(el=>el.onclick=()=>set('state',el.dataset.state));
    $('guidePrev').onclick=()=>{filter.page--;render()};
    $('guideNext').onclick=()=>{filter.page++;render()};
    $('pageJump').onchange=e=>{filter.page=+e.target.value;render()};
    render();
  }
  function render(){
    const {state,site,rank}=filter,q=filter.q.toLowerCase().trim().replace(/^#/,'');
    const roster=birds.filter(b=>included(site,b));
    $('panelMeta').textContent=roster.filter(b=>photographed(site,b)).length+' / '+roster.length+' 种已拍';
    const list=roster.filter(b=>(state==='new'?b.id>=360:state==='all'||photographed(site,b)===(state==='lit'))&&
      (rank<0||(b.tier??4)===rank)&&
      (!q||b.name.includes(q)||b.latin.toLowerCase().includes(q)||b.family?.includes(q)||Number(q)===b.id+1));
    const size=pageSize(),pages=Math.max(1,Math.ceil(list.length/size));
    const page=filter.page=clamp(filter.page,0,pages-1);
    dialog.querySelectorAll('[data-state]').forEach(el=>el.setAttribute('aria-pressed',String(state===el.dataset.state)));
    $('guideGrid').innerHTML=list.slice(page*size,(page+1)*size).map(b=>card(b,site,true)).join('')||
      '<div class="noMatch">'+icon('book')+(state==='lit'?'这里还没有拍摄记录':'没有找到匹配的鸟种')+'<button id="clearFilter">查看全部鸟种</button></div>';
    if(!list.length)$('clearFilter').onclick=()=>open();
    $('guideGrid').querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>detail(+el.dataset.id,site,true));
    $('resultCount').textContent='共 '+list.length+' 种';
    $('guideScroll').scrollTop=0;
    $('guidePrev').disabled=!page;$('guideNext').disabled=page===pages-1;
    $('pageJump').innerHTML=options(Array.from({length:pages},(_,i)=>(i+1)+' / '+pages));
    $('pageJump').value=page;
  }
  // A separate local checklist per album and collection. A burst only writes
  // when a previously unseen pose is photographed, even below the best score.
  const baseForm=b=>[7,8,22].includes(b.id)?'雄鸟':b.id===136?'非繁殖羽':'成鸟';
  const keyFor=id=>'fieldNotes.'+db.collection+'.'+id;
  function notes(id){
    try{
      const a=JSON.parse(store.get(keyFor(id),'[]'));
      if(Array.isArray(a))return a.filter(s=>typeof s==='string'&&/^[一-鿿]{1,12}$/.test(s));
    }catch{}
    return [];
  }
  function collect(p){
    const b=birds[p.bird];
    if(!b||p.guest)return;
    const before=notes(b.id),seen=new Set(before);
    if(p.moment)seen.add(p.moment);
    if(b.forms)seen.add(p.plumage||baseForm(b));
    if(seen.size>before.length)store.set(keyFor(b.id),JSON.stringify([...seen]));
  }
  function checklist(b){
    const seen=notes(b.id);
    const forms=b.forms?[...new Set([baseForm(b),...b.forms.map(f=>f.label)])]:[];
    const actions=b.id===0?['守候','扎水','叼鱼出水','衔鱼']:b.id===22?['啄食','跳跃','喂雏']:
      b.id===160?['悬停','俯冲','携鱼爬升']:b.id===6?['涉水','探颈啄鱼','衔鱼']:[];
    const row=(title,a)=>a.length?'<div class="captionLine">'+title+'　'+a.map(s=>(seen.includes(s)?'✓ ':'○ ')+s).join('　')+'</div>':'';
    const moments=seen.filter(s=>!forms.includes(s)&&!actions.includes(s));
    return row('羽色',forms)+row('行为',[...actions,...moments])+
      (!actions.length&&!moments.length?'<div class="captionLine">拍摄时自动记录不同动作</div>':'');
  }
  function detail(id,selection=-1,fromGuide=false){
    const b=birds[id],site=selection===combined?startArea(b):selection>=0?selection:ready&&belongsHere(cam.place,b)?cam.place:guidePlace(b);
    const p=photographed(selection,b)?journal[id]:null,shot=p&&photos.find(x=>x.id===p.id);
    const preview=p&&validImage(shot?.src||p.thumb);
    const season=(mountain(site)||site===8)&&Wildlife.periods(id);
    const switchTo=season&&!Wildlife.present(id,Atlas.season)?'去'+Atlas.caption[season[1]]+'寻找':null;
    const nearby=site===4&&Wildlife.grove(id);
    const visitor=id>=30||Wildlife.rotatingPitta(site,id);
    const present=ready&&cam.place===site&&(nearby||Wildlife.ids().includes(id)||trailVisitor(site,id)&&World.trailFlock||site===7&&World.foragingVisitors.includes(id)||site===4&&Soaring.ids().includes(id));
    const hint=localHint(id,site);
    const clip=audio.record(id);
    const label=clip?.behavior==='bill rattling'?'试听击嘴声':clip?.behavior==='begging call'?'试听乞食声':
      clip?.behavior==='flight call'?'试听飞鸣':'试听鸟声';
    panel(b.name,locationText(b,site),
      '<div class="detail"><div class="detailImg '+(p?'lit':'unseen')+'"><img class="'+(preview?'':'cutout')+'" src="'+(preview||file(id))+'" alt="'+b.name+'"></div>'+
      '<div><small>'+number(b)+'　'+tier(b)+(b.family?' · '+b.family:'')+'</small><address>'+b.latin+'</address>'+
      checklist(b)+'<strong>'+(p?'最佳作品 · '+Number(p.score)+' 分':'待拍 · 寻鸟线索')+'</strong><p>'+clue(b,site)+'</p><div class="captionLine">'+Wildlife.behavior(id).label+'</div>'+
      (p?.cloud?'<div class="captionLine">账号记录 · 最佳原片在拍摄设备上</div>':p?'<div class="captionLine">'+shortDate(p.time)+' · '+habitats[p.place][0]+' · '+p.mm+' mm</div>':'')+
      (nearby?'<div class="captionLine">日间 · '+hint+'</div>':site===4&&id===160?'<div class="captionLine">日间 · 水面上空</div>':site===7&&(id===174||id===160)?'<div class="captionLine">分流岛朝北 · 在河面上空追拍</div>':visitor?'<div class="captionLine">'+(present?'正在附近活动':(hint?hint+' · ':'')+'本档基础权重 '+Encounters.odds[b.tier]+'% · 选作目标后最多守候 '+Encounters.limits[b.tier]+' 轮')+'</div>':'')+
      '<div class="birdActions"><button id="follow" class="primary">'+icon('focus')+(switchTo||(present||nearby?'去拍摄':visitor?'去守候':p?'再拍一张':'去找它'))+'</button>'+
      (FieldAccount.canLogin?signIn:'')+
      (clip?'<button id="hear" class="secondary" aria-pressed="false">'+icon('waves')+'<span aria-live="polite"></span></button>':'')+'</div>'+
      '<div class="voiceCredit" id="voiceCredit">'+(clip?'':'暂无可用的同种实录 · 野外仅提示方位和距离')+'</div>'+
      '<span class="sourceNote">AI 示意图 · 游戏分布含异地访客 · 行为与羽色仅保存在本机</span></div></div>','species',show);
    if(shot&&!shot.src){
      const image=$('panel').querySelector('.detailImg img');
      db.original(shot.id).then(full=>{
        if(image?.isConnected&&full?.src)image.src=validImage(full.src);
      }).catch(()=>{}); // Retain the journal thumbnail if the original is gone.
    }
    if($('guideLogin'))$('guideLogin').onclick=()=>FieldAccount.loginGuide(
      navigation({...(fromGuide?filter:{site:selection}),bird:id}));
    $('follow').onclick=()=>chooseBird(id,selection===-1?undefined:site);
    if(!clip)return;
    const link=(href,text)=>{
      const a=document.createElement('a');
      a.href=href;a.textContent=text;a.target='_blank';a.rel='noopener noreferrer';
      return a;
    };
    const origin=clip.url.includes('xeno-canto.org')?'Xeno-canto':'iNaturalist';
    const seconds=Number(clip.duration||0).toFixed(2);
    $('voiceCredit').append('实录节选 '+seconds+' 秒 · ',link(clip.url,clip.author+' / '+origin),' · 原许可声明 ',
      link(clip.licenseUrl,clip.license),' · 已调音（截取、低频降噪、音量调整、首尾淡化，沿用原许可）');
    const button=$('hear'),caption=button.querySelector('span');
    const set=(text,playing)=>{
      caption.textContent=text;
      button.setAttribute('aria-pressed',String(playing));
    };
    set(volume?label:'开启声音并试听',false);
    button.onclick=async()=>{
      if(button.getAttribute('aria-pressed')==='true'){audio.stop();return}
      if(!volume)setAudio(true);
      audio.unlock();
      set('载入中…',true);
      const state=await audio.call(id,0,1,{
        valid:()=>dialog.open&&button.isConnected,
        started:()=>set('停止试听',true)
      });
      set(state==='failed'||state==='muted'?'重新试听':label,false);
    };
  }
  function backup(){
    if(shooting){setTimeout(()=>{if($('manageSave')&&dialog.open)backup()},120);return}
    const owner=window.FieldAccount?.user;
    panel('备份与恢复',owner?'本机 · '+owner.name:'本机存档',
      '<div class="saveSummary">'+icon('book')+(owner?' 图鉴 '+anyCount()+' 种 · 本机可导出 '+db.localSpecies+' 种':' 已拍 '+anyCount()+' 种')+' · 相册 '+photos.length+' 张</div>'+
      '<div class="saveActions">'+[false,true].map(full=>'<button id="'+(full?'fullExport':'guideExport')+'">'+icon('download')+
        '<strong>'+(full?'导出完整备份':'导出图鉴')+'</strong><span>'+(full?'鸟类图鉴和拍鸟原图，含失忆前的照片':'本轮鸟种、最佳缩略图、分数和地图进度')+'</span>'+
        '<small>JSON　约 '+sizeLabel(Backup.estimate(full))+'</small></button>').join('')+'</div>'+
      '<input id="backupInput" type="file" hidden accept=".json,application/json"><button id="importFile" class="primary">'+icon('restore')+'从本地文件恢复</button>'+
      '<p class="saveInfo">仅备份本机观鸟记录。昆虫照片请在微距相册单独备份。登录后，合并的鸟种和分数同步到个人图鉴，已同步鸟种自动计入图鉴总榜。</p>'+
      '<div id="saveStatus" role="status"></div><div id="savePlan"></div>','saves',show);
    const status=$('saveStatus'),preview=$('savePlan'),input=$('backupInput');
    let busy=false;
    async function run(msg,fn){
      if(busy)return;
      busy=true;status.textContent=msg;preview.replaceChildren();
      const buttons=[...dialog.querySelectorAll('button')];
      buttons.forEach(b=>b.disabled=true);
      const stop=e=>e.preventDefault();
      dialog.addEventListener('cancel',stop);
      try{await fn()}
      catch(e){status.textContent=e.message||'操作未完成，原有存档已保留。'}
      finally{
        busy=false;buttons.forEach(b=>b.disabled=false);
        dialog.removeEventListener('cancel',stop);
        (preview.childElementCount?preview:status).scrollIntoView({block:'nearest'});
      }
    }
    const download=full=>run('正在整理备份…',async()=>{
      const data=await Backup.exportFile(full);
      status.textContent='已生成 '+data.name+'（'+sizeLabel(data.size)+'），含 '+data.species+' 种、'+data.photos+' 张原片。请保存文件。';
    });
    $('guideExport').onclick=()=>download(false);
    $('fullExport').onclick=()=>download(true);
    $('importFile').onclick=()=>{input.value='';input.click()};
    input.onchange=()=>{
      const file=input.files[0];if(!file)return;
      run('正在校验文件与照片…',async()=>{
        const plan=await Backup.preview(file);
        input.value='';
        status.textContent=(owner?'合并到 '+owner.name+' 的本机存档 · ':'')+shortDate(plan.created)+' · '+(plan.full?'完整备份':'图鉴备份')+' · '+plan.species+' 种 · '+plan.photos+' 张照片';
        preview.innerHTML='<div>本机将点亮 '+plan.newSpecies+' 种　更新 '+plan.improved+' 项最佳　新增 '+plan.newPhotos+' 张照片'+
          (plan.archived?'　含 '+plan.archived+' 张历史照片，保留原收藏状态':'')+'</div>'+
          '<button class="primary" id="confirmRestore">确认合并恢复</button> <button class="secondary" id="cancelRestore">取消</button>';
        $('cancelRestore').onclick=()=>{preview.replaceChildren();status.textContent='已取消，存档未更改。'};
        $('confirmRestore').onclick=()=>run('正在写入本机…',async()=>{
          await Backup.restore(plan);
          endMemoryNotice();showProgress();if(window.XY_ENTERED)updateGoal();
          status.textContent='恢复完成 · 已拍 '+anyCount()+' 种，照片 '+photos.length+' 张。';
          preview.innerHTML='<button id="openRestored" class="primary">查看我的图鉴</button>';
          $('openRestored').onclick=()=>open();
        });
        preview.scrollIntoView({block:'nearest'});
      });
    };
  }
  return {collect,notes,open,resume,card,detail,clue};
})();
