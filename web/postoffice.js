// A voluntary field journal. No per-frame proximity checks, unrequested
// routing, cloud writes or additional photo copies.
window.PostOffice=(()=>{
  'use strict';
  const {title,chapters,chapter,sets,jobs,byId,stops,endings,art}=Letters;
  const storeKey='field-letters-v1',num=n=>String(n).padStart(2,'0');
  const setFor=key=>sets.find(s=>s.key===key);
  const at=()=>ready?cam.place:Atlas.selected;
  const where=i=>habitats[i][0],pic=p=>p?.kind==='photo'&&photos.find(row=>row.id===p.id);
  const mark=PostPrint.mark;
  const stopsAt=art.map((_,place)=>stops.filter(row=>row.sites[0]===place));
  let book,returnTo=null,redraw=null,onBearing=null;
  const state=()=>book.state;
  const competing=()=>!!LiveRoom.self||BirdRace.running;
  const tracking=()=>!!book?.state.pin&&!competing();
  function init(){
    book=Correspondence.open(store.get(storeKey,''),value=>store.set(storeKey,value));
    $('postOpen').disabled=false;
    $('postOpen').onclick=()=>open();
    window.addEventListener('pagehide',()=>book.retry());
    paint();
  }
  function stopHere(name){
    const list=(cam.place===4||cam.place===5)?Shushan.stations:Trail.parks[cam.place]?.stations;
    return list?.find(p=>p.name===name);
  }
  // Capture pose, station distances, ferry side and sound trail now.
  // The player may stand up, change sites or open another letter during JPEG encoding.
  function frame(micro=false){
    if(!tracking())return null;
    const tag=book.ticket();
    if(micro)return {tag,kind:'macro',place:cam.place};
    let distances;
    for(const job of stopsAt[cam.place])if(!state().receipts[job.id]){
      const point=stopHere(job.stop);
      if(point)(distances??={})[job.stop]=World.metres(Math.hypot(point.x-cam.x,point.z-cam.z));
    }
    return {tag,kind:'photo',place:cam.place,stops:distances,up:cam.pitch>=.08,low:cam.crouched&&cam.stance>.5,
      yaw:(Math.round(cam.yaw*180/Math.PI)+360)%360,aboard:!!cam.aboard,
      isle:cam.place===6&&Ferry.port===1,call:CallTrail.active()?.id};
  }
  function heard(bird){
    if(tracking())record(book.ticket(),{kind:'hear',bird,place:cam.place,id:String(Date.now())});
  }
  function commit(exposure,p){
    if(!exposure||exposure.place!==p.place)return;
    const {id,bird,season,series,flight,pan,habitat,moment,insect}=p;
    record(exposure.tag,Object.assign(exposure,{id,bird,season,series,flight,pan,habitat,moment,insect,
      followed:bird!=null&&exposure.call===bird}));
  }
  function record(tag,event){
    if(!book.record(tag,event))return;
    paint();
    if(dialog.open&&dialog.classList.contains('postPanel'))redraw?.();
  }
  function status(){
    const s=state(),main=s.pin==='main',job=byId.get(s.pin);
    const done=main?book.pending():!!s.receipts[s.pin];
    const row=main?chapter(s):job;
    let cue=done?'拆开回信':main?row.cue:job.stop?'去'+job.stop:Letters.cues[job.id]||job.title;
    if(!done&&job?.need)cue+=' '+book.value(job)+'/'+job.need;
    if(!done&&row?.sites&&!row.sites.includes(at()))cue='去'+where(row.sites[0]);
    return {done,cue,number:main?'来信 '+num(s.page+1)+' / '+chapters.length:'支线 · '+setFor(job?.group)?.stamp};
  }
  function paint(){
    if(!book)return;
    const show=tracking(),task=$('task'),door=$('postOpen'),hud=$('fieldMail');
    const pinned=show?status():null;
    onBearing=null;
    hud.hidden=!show;
    task.classList.toggle('hasMail',show);
    task.classList.toggle('replyReady',!!pinned?.done);
    if(show){
      setLine($('letterNumber'),pinned.number);
      setLine($('letterCue'),pinned.cue);
      task.title='山湖来信 (J) · '+pinned.number+' · '+pinned.cue;
      task.setAttribute('aria-label',task.title);
      // Only the last exposure needs a compass. Reuse its degree-change signal
      // instead of polling, and update the display in ten-degree increments.
      const s=state(),first=s.pages[8];
      if(ready&&!pinned.done&&s.pin==='main'&&s.page===9&&first?.place===cam.place){
        const label=$('letterCue');
        let last=null;
        onBearing=deg=>{
          const left=Math.max(0,Math.ceil((110-Letters.distance(first.yaw,deg))/10)*10);
          if(left===last)return;
          last=left;
          const cue=left?'再转 '+left+'°':'方向合适 · 拍照';
          setLine(label,cue);
          task.title='山湖来信 (J) · '+pinned.number+' · '+cue;
          task.setAttribute('aria-label',task.title);
        };
        onBearing((Math.round(cam.yaw*180/Math.PI)+360)%360);
      }
    }else{
      task.title='选择本地点的拍摄目标';task.removeAttribute('aria-label');
    }
    setLine(door.querySelector('span'),pinned?.done?'拆开回信':show?(state().pin==='main'?'继续故事':'继续委托'):'故事 · 山湖来信');
    door.title='山湖来信 · 主线、委托与邮戳';
    door.classList.toggle('replyReady',!!pinned?.done);
  }
  function door(back){
    if(competing())return;
    const btn=document.createElement('button');
    btn.id='postDoor';
    const s=state(),last=byId.get(s.last);
    btn.innerHTML=icon('mail')+'<b>山湖来信</b><span>'+
      (tracking()?status().cue:last&&!s.receipts[last.id]?'继续委托 · '+last.title:s.ending!=null?'回看合影 · 制作明信片':s.pages.length?'继续故事 · '+s.pages.length+' / '+chapters.length:'可选故事 · 支线委托 · 集邮')+'</span>'+
      (!touchDisplay.matches?'<kbd>J</kbd>':'')+icon('next');
    btn.onclick=()=>open(back);
    $('panel').prepend(btn);
  }
  function open(back){
    if(!book||Macro.active||FieldMap.visible)return;
    returnTo=typeof back==='function'?back:null;
    book.retry();
    const s=state(),focus=s.pin||s.last;
    if(byId.has(focus)&&(s.pin||!s.receipts[focus]))request(focus);
    else story();
  }
  function freeStart(){
    if(book?.state.pin){book.pin('');paint()}
  }
  function pause(){
    freeStart();dialog.close();
    if(ready)toast('自由拍摄 · 进度已保留，从相册可以继续',2400);
  }
  // Scoped delegation on a newly mounted page only. No event handlers on
  // the game canvas, the document, or another modal's close button.
  function show(tab,body,actions,back=returnTo,refresh=null){
    const s=state(),completed=Object.keys(s.receipts).length;
    const tabs=[['story','主线',s.pages.length+'/'+chapters.length],['jobs','支线',completed+'/'+jobs.length],['seals','邮戳',book.seals().length+'/'+sets.length]];
    const menu=tabs.map(([v,t,n])=>'<button data-po="'+v+'" aria-pressed="'+(tab===v)+'">'+t+' <small>'+n+'</small></button>').join('');
    const target=ready&&!competing()?'<button data-po="birds">'+icon('wing')+'选鸟</button>':'';
    const mode=s.pin?'<button data-po="pause" title="停下来拍摄，保留故事和所有委托进度">'+icon('camera')+'自由拍摄</button>':'';
    const alert=book.dirty?'进度仅本次有效，请检查存储空间':competing()?'比赛和真人房中暂停记录':
      s.pin?(touchDisplay.matches?'收镜后点信封继续':'收镜后点信封或按 J 继续'):
      s.ending!=null?'故事已读完 · 可随时接支线':s.pages.length?'进度已保留 · 继续拍摄后记录':'接信后记录 · 本机保存，随时可停';
    panel('山湖来信',alert,
      '<section id="postBoard"><div class="poTabs"><div role="group" aria-label="来信分类">'+menu+'</div><div>'+target+mode+'</div></div>'+
      body+'<div id="postError" role="status" hidden></div></section>','postPanel',back);
    redraw=refresh;
    if(competing())for(const b of $('postBoard').querySelectorAll('button[data-po]')){
      if(['choice','next','finish','replay','mark','find','go','season','places','align'].includes(b.dataset.po)&&
        (b.dataset.po!=='next'||tab==='story'))b.disabled=true;
    }
    const handlers={story:()=>story(),jobs:()=>list(),seals:()=>collection(),pause,birds:()=>targets(cam.place),...actions};
    $('postBoard').onclick=e=>{
      const b=e.target.closest('button[data-po]');
      if(b&&!b.disabled&&Object.hasOwn(handlers,b.dataset.po))handlers[b.dataset.po](b.dataset.value,b);
    };
  }
  function error(message){
    if(!$('postError'))return;
    $('postError').hidden=false;$('postError').textContent=message;
  }
  function pin(id){
    if(competing()){error('先结束鸟赛或退出真人房，再回来接信。');return false}
    if(!book.pin(id))return false;
    paint();return true;
  }
  function go(id,site,season){
    const place=site==null?at():+site;
    if(ready&&(cam.ride||cam.aboard)&&(cam.place!==place||season!=null&&cam.season!==season))
      return error('换地图前，请先下车或下船。');
    if(!pin(id))return;
    dialog.close();
    if(ready&&place===cam.place&&(season==null||season===cam.season))return;
    if(ready)locations();
    if(!$('atlas').hidden)Atlas.startField(place,season);
  }
  function placeFor(row){
    return !row.sites||row.sites.includes(at())?at():row.sites[0];
  }
  const btn=(event,label,value='',style='')=>'<button class="poBtn '+style+'" data-po="'+event+'" data-value="'+value+'">'+label+'</button>';
  function depart(row,id){
    const place=placeFor(row);
    const label=ready&&at()===place?state().pin===id?'继续拍摄':id==='main'?'接信拍摄':'跟拍这件':(place===at()&&!state().pin&&id==='main'?'接信 · ':'去')+where(place);
    return btn('go',label+icon('next'),place,'poPrimary');
  }
  function alternate(row){
    const available=row.sites?.filter(i=>i!==placeFor(row));
    if(!available?.length||row.seasons)return '';
    return available.map(i=>btn('go','去'+where(i),i)).join('');
  }
  function left(asset,content,photo=null,group=null){
    const source=photo&&validImage(photo.thumb);
    return '<aside class="poArt"><img class="poPlate" alt="'+(source?'我的照片':'')+'" src="'+(source||file(asset))+'">'+
      '<div class="poWash"></div><span class="poStamp">'+mark(group)+'</span><div class="poLegend">'+content+'</div></aside>';
  }
  const note=(who,label)=>'<div class="poFrom">'+icon('mail')+'<span>'+who+'</span><small>'+label+'</small></div>';
  const leaf=(body,actions)=>'<article class="poLeaf"><div class="poText" tabindex="0">'+body+'</div><div class="poActions">'+actions+'</div></article>';
  const spread=(a,b)=>'<div class="poSpread">'+a+b+'</div>';
  function subject(e){
    if(!e)return '';
    if(e.kind==='hear')return '听见'+(birds[e.bird]?.name||'鸟鸣');
    if(e.kind==='macro')return MacroField.species[e.insect]?.name||'微距照片';
    return e.bird==null?'风景':(birds[e.bird]?.name||'鸟类');
  }
  function evidence(e){
    return '<div class="poProof">'+icon('check')+where(e.place)+' · '+subject(e)+'</div>';
  }
  // Keep discoveries inside the envelope instead of showing alerts over the
  // viewfinder. A single picture can earn a reply and a new postmark at once.
  function related(p){
    if(!p?.id)return '';
    const s=state(),linked=jobs.filter(j=>{
      const receipt=s.receipts[j.id];
      return receipt?.id===p.id&&receipt.kind===p.kind;
    });
    if(!linked.length)return '';
    const first=linked[0],set=setFor(first.group);
    const more=linked.length>1?'等 '+linked.length+' 件':'';
    return '<button class="poFound" data-po="also" data-value="'+first.id+'">'+icon('mail')+
      '<span>'+set.who+'的回信 · '+first.title+more+'</span>'+icon('next')+'</button>';
  }
  function story(index=state().page,read=false){
    const s=state();
    if(index>=chapters.length)return finale();
    const row=chapter(s,index),p=s.pages[index],proof=pic(p);
    if(p){
      row.reply=row.reply.replace('{place}',where(p.place)).replace('{subject}',subject(p));
      if(index===1&&p.kind==='hear')row.reply='你说'+subject(p)+'。'+row.reply;
      if(index===2&&p.kind==='macro')row.reply='我把你拍的'+subject(p)+'放大了看，才想起那双鞋。'+row.reply;
    }
    const label='第 '+num(index+1)+' 封　/　'+chapters.length;
    const cover=left(row.art,'<small>'+label+'</small><h3>'+title+'</h3>'+
      btn('archive',icon('book')+'信件夹　'+s.pages.length+' / '+chapters.length),proof);
    let text=note(row.from,p&&!read?'回信':'来信')+'<h3>'+row.title+'</h3>',buttons='';
    if(p&&!read){
      text+='<p>'+row.reply+'</p>'+evidence(p);
      if(index===5&&s.first)text+=evidence(s.first);
      text+=related(p);
      buttons=btn('read','看来信');
      if(index===chapters.length-1){
        text+='<div class="poGoal"><b>你想把合影送到哪儿？</b><small>选一个去向，展开结局。只留在游戏里。</small></div>';
        buttons+=endings.map((end,i)=>btn('finish',end.action,i,i?'':'poPrimary')).join('');
      }else buttons+=btn('next','下一封'+icon('next'),'','poPrimary');
    }else{
      text+='<p>'+row.letter+'</p>';
      if(row.choice){
        text+='<div class="poChoices" role="group" aria-label="选择线索">'+row.options.map(([v,name])=>
          '<button data-po="choice" data-value="'+v+'" aria-pressed="'+(s[row.choice]===v)+'"'+(read?' disabled':'')+'>'+name+'</button>').join('')+'</div>';
      }
      if(index===0)row.tip=(touchDisplay.matches?'点「举镜」，再点「快门」。':'按 Q 举镜，按空格拍照。')+'鸟和风景都算。若开了自动拍摄，先切回手动。收镜后点信封。';
      if(row.goal)text+='<div class="poGoal"><b>'+row.goal+'</b><small>'+row.tip+'</small></div>';
      if(read){
        if(p)text+='<div class="poReply"><b>收到的回信</b><p>'+row.reply+'</p>'+evidence(p)+'</div>';
        buttons=btn('archive','返回信件夹');
        if(s.ending!=null)buttons+=btn('story','回看结局','','poPrimary');
      }else if(row.test){
        if(!s.pin&&!s.pages.length)text+='<p class="poFine poWelcome">来信保存在本机。想歇一歇，随时切回自由拍摄。</p>';
        buttons=(ready&&index===8&&!cam.ride&&!cam.aboard?btn('places','换个地方'):'')+alternate(row)+depart(row,'main');
      }else buttons=btn('leave','稍后再选');
    }
    const current=()=>story(index,read);
    show('story',spread(cover,leaf(text,buttons)),{
      archive,read:()=>story(index,true),leave:()=>dialog.close(),
      also:id=>request(id,current),places:()=>{if(pin('main'))locations()},
      choice:v=>{if(competing())return error('比赛和真人房中暂停记录。');if(book.choose(v)){paint();story()}},
      go:site=>go('main',site),
      next:()=>{if(book.advance()){paint();story()}},
      finish:n=>{if(book.finish(+n)){paint();finale()}}
    },read?archive:returnTo,current);
  }
  function archive(){
    const s=state();
    const rows=chapters.map((_,i)=>{
      const locked=i>s.page,c=chapter(s,i),p=s.pages[i],thumb=pic(p)?.thumb;
      const detail=locked?'待拆封':p?subject(p)+' · '+where(p.place):'正在寻找';
      return '<button data-po="letter" data-value="'+i+'" '+(locked?'disabled':'')+'><b>'+num(i+1)+'</b>'+
        (locked?icon('mail'):'<img alt="" src="'+(validImage(thumb)||file(c.art))+'">')+
        '<span><strong>'+(locked?'未拆的信':c.title)+'</strong><small>'+detail+'</small></span>'+(!locked?icon('next'):'')+'</button>';
    });
    const read=endings.map((end,i)=>s.ends&(1<<i)?'<button data-po="ending" data-value="'+i+'">'+
      '<b>✓</b>'+icon('mail')+'<span><strong>'+end.title+'</strong><small>已读结局 · '+end.action+'</small></span>'+icon('next')+'</button>':'');
    show('story','<div class="poScroll"><div class="poIntro"><h3>信件夹</h3><p>照片只引用本机相册，删掉原片会保留信件和邮戳。</p></div>'+
      '<div class="poArchive">'+rows.join('')+read.join('')+'</div></div>',
      {letter:i=>story(+i,+i<state().page),ending:i=>pastEnding(+i)},()=>story(),archive);
  }
  function pastEnding(i){
    const end=endings[i];
    const content=note('小禾','结局 · '+end.action)+'<h3>'+end.title+'</h3><p>'+end.text+'</p><div class="poGoal"><b>'+end.quote+'</b></div>';
    show('story',spread(left(i?'orchard':'coolridge','<h3>'+title+'</h3>'),
      leaf(content,btn('archive','回到信件夹')+btn('story','当前故事','','poPrimary'))),
      {archive},archive);
  }

  function list(filter='all'){
    const here=at(),s=state();
    const filters=[['all','全部'],['near','此地'],['any','跨地图'],['open','未完成']];
    const count=Object.keys(s.receipts).length;
    if(count)filters.push(['replies','回信箱 '+count]);
    const menu='<div class="poSubnav">'+filters.map(([v,name])=>'<button data-po="filter" data-value="'+v+'" aria-pressed="'+(v===filter)+'">'+name+'</button>').join('');
    const back=()=>list(filter);
    if(filter==='replies'){
      const time=j=>Number(s.receipts[j.id].id?.replace(/^micro-/,'').split('~')[0])||0;
      const rows=jobs.filter(j=>s.receipts[j.id]).sort((a,b)=>time(b)-time(a)).map(j=>{
        const p=s.receipts[j.id],thumb=pic(p)?.thumb,set=setFor(j.group);
        return '<button data-po="reply" data-value="'+j.id+'"><img loading="lazy" alt="" src="'+
          (validImage(thumb)||file(set.art||art[p.place]))+'"><span><strong>'+j.title+'</strong><small>'+
          set.who+' · '+subject(p)+'</small></span>'+icon('next')+'</button>';
      }).join('');
      show('jobs',menu+'<small>最近收到的回信排在前面</small></div><div class="poScroll"><div class="poArchive">'+rows+'</div></div>',
        {filter:list,reply:id=>request(id,back)},()=>list(),back);
      return;
    }
    const groups=sets.filter(set=>filter==='near'?set.place===here:filter==='any'?set.place==null:
      filter==='open'?book.counts(set)<set.jobs.length:true);
    const rank=set=>set.key===byId.get(s.pin)?.group?-1:set.place===here?0:1;
    groups.sort((a,b)=>rank(a)-rank(b));
    const cards=groups.map(set=>{
      const n=book.counts(set),focus=set.key===byId.get(s.pin)?.group;
      return '<button class="poCard'+(focus?' selected':'')+'" data-po="group" data-value="'+set.key+'">'+
        '<img loading="lazy" alt="" src="'+file(set.art||art[set.place])+'"><span class="poTag">'+(focus?'跟拍中':set.place==null?'随处可接':where(set.place))+'</span>'+
        '<span class="poCardCopy"><b>'+set.name+'</b><small>'+set.who+'</small></span><strong>'+(n>=2?icon('check'):'')+n+'/4</strong></button>';
    });
    show('jobs',menu+'<small>跟拍支线时暂存主线，其他委托同步记录</small></div><div class="poScroll"><div class="poCards">'+cards.join('')+'</div>'+
      (!cards.length?'<p class="poEmpty">'+(filter==='near'?'这里没有驻地来信。跨地图委托照常记录。':'所有委托都已完成。翻开邮戳册，看看最后的回信。')+'</p>':'')+'</div>',
      {filter:list,group:k=>group(k,back)},returnTo,back);
  }
  function progress(j){
    if(state().receipts[j.id])return '已回信';
    const max=j.need||((j.pairKind||j.compare)?2:0);
    if(max)return book.value(j)+' / '+max;
    return j.hard?'挑战':'可接';
  }
  function group(key,back=()=>list()){
    const set=setFor(key),s=state(),n=book.counts(set),current=()=>group(key,back);
    const list=set.jobs.map(j=>{
      const done=!!s.receipts[j.id],pinned=s.pin===j.id;
      return '<button class="poRequest'+(done?' done':'')+(pinned?' selected':'')+'" data-po="job" data-value="'+j.id+'">'+
        '<i>'+icon(done?'check':pinned?'camera':'mail')+'</i><span><b>'+j.title+'</b><small>'+j.goal+'</small></span>'+
        '<em>'+(pinned&&!done?'跟拍中':progress(j))+'</em>'+icon('next')+'</button>';
    }).join('');
    const info=left(set.art||art[set.place],'<small>'+(set.place==null?'跨地图来信':where(set.place))+'　·　'+n+' / 4</small><h3>'+set.name+'</h3>'+
      '<p>'+set.intro+'</p><small>— '+set.who+'</small>',null,set);
    show('jobs',spread(info,'<article class="poLeaf"><div class="poText poRequests">'+list+'</div>'+
      '<div class="poActions"><small>'+(n<2?'再完成 '+(2-n)+' 件可盖「'+set.stamp+'」邮戳':n===4?'四件都完成了，收到尾声':'「'+set.stamp+'」已点亮')+'</small>'+
      btn('stamp',n===4?'读尾声':'查看邮戳')+'</div></article>'),
      {job:id=>request(id,current),stamp:()=>seal(key,current)},back,current);
  }
  function request(id,back=null){
    const j=byId.get(id),s=state(),set=setFor(j.group),p=s.receipts[id];
    const current=()=>request(id,back),up=back||(()=>group(set.key));
    const plate=left(set.art||art[set.place],'<small>'+set.name+'　·　'+progress(j)+'</small><h3>'+j.title+'</h3>'+
      btn('family',icon('book')+'这组委托　'+book.counts(set)+' / 4'),pic(p),set);
    let copy=note(set.who,p?'回信':j.hard?'挑战委托':'委托'),actions='';
    if(p){
      copy+='<p>'+j.reply+'</p>'+evidence(p)+'<div class="poGoal poDone"><b>已完成</b><small>'+j.goal+'</small></div>';
      if(book.counts(set)>=2)copy+='<button class="poFound" data-po="stamp">'+mark(set)+'<span>已点亮「'+set.stamp+'」邮戳</span>'+icon('next')+'</button>';
      const next=set.jobs.find(row=>!s.receipts[row.id]);
      actions=btn('finishJob','收好回信')+(next?btn('sibling','下一件'+icon('next'),next.id,'poPrimary'):btn('stamp','读尾声','','poPrimary'));
    }else{
      copy+='<p>'+j.letter+'</p><div class="poGoal"><b>'+j.goal+'</b><small>'+j.tip+'</small></div>';
      const values=s.tallies[id];
      if(j.distinct&&values?.length){
        const labels=values.map(v=>j.distinct==='season'?Atlas.caption[v]:j.distinct==='place'?where(v):j.distinct==='bird'?birds[v]?.name:'第 '+(v+1)+' 种');
        copy+='<p class="poFine">已有　'+labels.filter(Boolean).join(' · ')+'</p>';
      }
      if(j.stop&&ready&&cam.place===set.place){
        const pt=stopHere(j.stop);
        if(pt){
          const d=World.metres(Math.hypot(pt.x-cam.x,pt.z-cam.z));
          copy+='<p class="poFine">'+(d<=j.r?'已在拍摄范围内':'距'+j.stop+'约 '+Math.ceil(d)+' 米')+'</p>';
          if(d>j.r)actions+=btn('mark',icon('pin')+'标记位置');
        }
      }
      if(j.seasons){
        const place=placeFor(j),used=s.tallies[id]||[];
        const sel=id==='snow'?3:Math.max(0,Atlas.caption.findIndex((_,i)=>!used.includes(i)));
        copy+='<div class="poPick"><select id="postSite" aria-label="选择地点">'+j.sites.map(i=>'<option value="'+i+'"'+(i===place?' selected':'')+'>'+where(i)+'</option>').join('')+
          '</select><select id="postSeason" aria-label="选择季节">'+Atlas.caption.map((name,i)=>'<option value="'+i+'"'+(i===sel?' selected':'')+(id==='snow'&&i!==3?' disabled':'')+'>'+name+'</option>').join('')+'</select></div>';
        actions+=btn('season','按选择出发'+icon('next'),'','poPrimary');
      }else{
        if(j.seek!=null)actions+=btn('find','找'+birds[j.seek].name);
        actions+=alternate(j)+depart(j,id);
      }
    }
    show('jobs',spread(plate,leaf(copy,actions)),{
      family:()=>group(set.key),go:site=>go(id,site),season:()=>go(id,+$('postSite').value,+$('postSeason').value),
      mark:()=>{
        if(!pin(id))return;
        if(Waypoint.mark(stopHere(j.stop)))FieldMap.confirmSelection();
        else error('现在无法导航，请先下车或下船。');
      },
      find:()=>{
        if(ready&&(cam.ride||cam.aboard))return error('请先下车或下船再选择鸟种。');
        if(pin(id))chooseBird(j.seek,set.place);
      },
      stamp:()=>seal(set.key,current),
      sibling:next=>request(next,up),
      finishJob:()=>{if(state().pin===id){book.pin('');paint()}up()}
    },up,current);
  }
  function collection(){
    const cards=sets.map(set=>{
      const n=book.counts(set);
      return '<button class="poEdition'+(n>=2?' ink':'')+'" data-po="seal" data-value="'+set.key+'">'+mark(set)+
        '<b>'+set.stamp+'</b><small>'+(n===4?'尾声已寄达':n>=2?'已点亮 · '+n+'/4':n+' / 2')+'</small></button>';
    }).join('');
    const extra=state().ends?btn('develop',state().print37?'特别邮戳 · 同框':'进暗房'):'';
    show('seals','<div class="poSubnav poStampHelp"><span>每组完成两件可盖戳，四件读尾声。</span>'+
      extra+(book.seals().length||state().ends?btn('print','制作明信片','','poPrimary'):'')+'</div>'+
      '<div class="poScroll"><div class="poAlbum">'+cards+'</div>'+
      '<p class="poFine">只在此浏览器和当前账号保存进度，独立于图鉴、图鉴备份和失忆。清除站点数据会丢失进度。</p></div>',
      {seal:key=>seal(key,collection),print:()=>compose(collection),develop:()=>darkroom(collection)},returnTo,collection);
  }
  function seal(key,back=collection){
    const set=setFor(key),n=book.counts(set),current=()=>seal(key,back);
    const print='<aside class="poSealSheet'+(n>=2?' ink':'')+'">'+mark(set)+'<h3>'+set.stamp+'</h3><small>山湖邮路　/　'+num(1+sets.indexOf(set))+'</small></aside>';
    let text=note(set.who,n===4?'尾声':'集邮册')+'<h3>'+set.name+'</h3><p>'+(n===4?set.end:set.intro)+'</p>';
    text+='<div class="poGoal"><b>完成 '+n+' / 4 件</b><small>'+(n>=2?'邮戳已点亮，可以盖在双幅明信片上。':'再完成 '+(2-n)+' 件，即可盖上这枚邮戳。')+(n===4?'':'全部完成还有一封回信。')+'</small></div>';
    show('seals',spread(print,leaf(text,btn('group','查看委托')+(n>=2?btn('print','盖在明信片上','','poPrimary'):''))),
      {group:()=>group(key,current),print:()=>compose(current,{seal:key})},back,current);
  }
  function finale(){
    const s=state(),end=endings[s.ending],hasCard=[8,9].every(i=>pic(s.pages[i]));
    const cover=left('coolridge','<small>终章　/　'+(s.ends===3?'两种结局均已读':'已读 1 种结局')+'</small><h3>'+end.title+'</h3>'+
      btn('archive',icon('book')+'重读信件'),pic(s.pages[9]));
    const text=note('小禾','结局')+'<p>'+end.text+'</p><div class="poGoal"><b>'+end.quote+'</b><small>'+
      (hasCard?'两张照片已经并排放好。你可以挑一枚邮戳，把明信片留在本机。':'有合影原片已移除。来信仍在，可以从现有相册重新选两张。')+'</small></div>';
    show('story',spread(cover,leaf(text,btn('restart','重走故事')+btn('develop',s.print37?'第 37 格':'进暗房')+btn('print','看合影'+icon('next'),'','poPrimary'))),
      {archive,restart,develop:()=>darkroom(finale),print:()=>compose(finale,editionPair())},returnTo,finale);
  }
  function editionPair(){
    const s=state();
    return s.ending==null?{}:{edition:s.ending,ids:s.pages.slice(8).map(p=>p.id)};
  }
  function darkroom(back){
    const s=state(),done=s.print37;
    if(!s.ends)return;
    const cover='<aside class="poNegative">'+PostPrint.keepsake()+'<small>山 湖 照 相 馆　 /　 3 7</small></aside>';
    let body=note('禾妈妈','暗房 · 番外')+'<h3>第三十七格</h3>';
    if(done){
      body+='<p>小禾，那卷胶卷只剩两格，你一张，我一张。回家后我总在想，要是还有一格就好了。于是我在信封里画了这张。</p>'+
        '<p>今天把相机放在石头上，定时十秒。这回我跑过去，你给我留个位置。</p>'+
        '<div class="poBonus">'+mark(PostPrint.bonus)+'<span>特别邮戳 · 同框<small>现在可以盖在明信片上了</small></span></div>';
    }else{
      body+='<p>老周说，牛皮纸袋里还藏着一幅画。我把它拆成两片收着。你看，水面该是一条直线。</p>'+
        '<label class="poRegister">移动右半边，拼好画面<input id="poRegister" type="range" min="0" max="100" value="6" step="1">'+
        '<small id="poAlignHint" aria-live="polite"></small></label>';
    }
    const again=()=>darkroom(back);
    const buttons=btn('return',done?'返回':'稍后再拼')+(done?btn('print','盖上同框邮戳','','poPrimary'):btn('align','帮我拼好','','poPrimary'));
    function align(){
      if(!competing()&&book.develop())again();
    }
    show(back===collection?'seals':'story','<div class="poSpread poLab">'+cover+leaf(body,buttons)+'</div>',
      {return:back,align,print:()=>compose(again,{...editionPair(),seal:PostPrint.bonus.key})},back);
    if(done)return;
    const slide=$('poRegister'),right=$('poFragment'),hint=$('poAlignHint');
    slide.disabled=competing();
    slide.oninput=()=>{
      const shift=50-slide.valueAsNumber,matched=Math.abs(shift)<=8;
      right.setAttribute('transform','translate(0 '+(matched?0:shift*1.9)+')');
      setLine(hint,matched?'两边对齐了，松手看看':shift>0?'往右滑，画面会上移':'往左滑，画面会下移');
    };
    slide.onchange=()=>{if(Math.abs(slide.valueAsNumber-50)<=8)align()};
    slide.oninput();
  }
  function restart(){
    const leafText=note('山湖照相馆','重走故事')+'<h3>换一条线索？</h3><p>这次的十封信和合影选片会从头开始。已读结局的标记、委托、邮戳和相册原片都保留。想留下这张合影，可以先回去下载。</p>';
    show('story',spread(left('dashutrip','<h3>'+title+'</h3>'),leaf(leafText,
      btn('cancel','保留这次故事')+btn('replay','重新开始','','poPrimary'))),{
      cancel:finale,replay:()=>{if(book.replay()){paint();story()}}
    },finale);
  }

  function compose(back,opts={}){
    const seals=book.seals(),edition=endings[opts.edition];
    if(state().print37)seals.push(PostPrint.bonus);
    const seal=seals.find(set=>set.key===opts.seal);
    const ids=opts.ids||photos.slice(0,2).reverse().map(p=>p.id);
    const rows=[0,1].map(i=>photos.find(p=>p.id===ids[i]));
    const canPrint=rows.every(Boolean);
    const change=fields=>compose(back,{...opts,ids,...fields});
    const stamps='<select aria-label="选一枚邮戳" id="postInk"><option value="">山湖</option>'+
      seals.map(set=>'<option value="'+set.key+'"'+(seal===set?' selected':'')+'>'+set.stamp+'</option>').join('')+'</select>';
    const plate=canPrint?'<canvas id="postCanvas" aria-label="双幅明信片预览"></canvas>':
      '<p class="poNoPrint">'+(photos.length<2?'相册里还需要 '+(2-photos.length)+' 张照片。拍完后从邮戳册回来。':'合影原片已移除。点下方选片，从相册补一张吧。')+'</p>';
    show(edition?'story':'seals','<div class="poPrint"><div class="poPreview">'+plate+'</div><div class="poTools">'+
      btn('pick','选左图',0)+btn('swap',icon('swap')+'对调')+btn('pick','选右图',1)+btn('caption','题字')+stamps+
      btn('save','下载明信片','','poPrimary')+'</div></div>',{
      pick:i=>picker(+i,ids,(newIds)=>change({ids:newIds}),()=>change({})),
      caption:()=>inscribe(edition,opts.caption,change),
      swap:()=>change({ids:[ids[1],ids[0]]}),
      save:async(_,b)=>{
        if(b.disabled)return;
        b.disabled=true;b.textContent='正在冲印…';
        try{
          await PostPrint.download(rows,edition,seal,()=>b.isConnected&&dialog.open,opts.caption);
        }catch{
          if(b.isConnected)error('读取原片失败，请重新选片后再试。');
        }finally{b.disabled=false;b.textContent='下载明信片'}
      }
    },back);
    $('postInk').onchange=e=>change({seal:e.target.value});
    const save=$('postBoard').querySelector('[data-po="save"]');
    save.disabled=true;
    if(!canPrint)$('postBoard').querySelector('[data-po="swap"]').disabled=true;
    if(canPrint)PostPrint.render($('postCanvas'),rows,edition,seal,false,opts.caption).then(()=>{
      save.disabled=false;
    }).catch(()=>{if(save.isConnected)error('缩略图无法读取，请重新选片。')});
  }
  function inscribe(edition,caption,change){
    const art=left('coolridge','<small>山湖照相馆</small><h3>'+(edition?.title||'在山湖之间')+'</h3>');
    const content=note('给这一天','明信片')+'<h3>给照片留一句话</h3>'+
      '<input type="text" id="poCaption" maxlength="30" aria-label="题字" autocomplete="off">'+
      '<p class="poFine">最多 30 字，留空恢复原句。题字只印在本次下载的明信片上。</p>';
    const cancel=()=>change({});
    // Never interpolate a player's text into HTML, the filename or the save.
    const confirm=()=>change({caption:$('poCaption').value.trim().slice(0,30)});
    show(edition?'story':'seals',spread(art,leaf(content,btn('cancel','取消')+btn('apply','预览题字','','poPrimary'))),
      {cancel,apply:confirm},cancel);
    const input=$('poCaption');input.placeholder=PostPrint.line(edition);input.value=caption||'';
    input.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();confirm()}};
  }
  function picker(slot,ids,apply,back,page=0){
    const size=12,from=page*size,rows=photos.slice(from,from+size);
    const nav=dir=>picker(slot,ids,apply,back,page+dir);
    const cards=rows.map((p,i)=>'<button data-po="select" data-value="'+i+'"'+(p.id===ids[1-slot]?' disabled':'')+'>'+
      '<img alt="" loading="lazy" src="'+validImage(p.thumb)+'"><span>'+where(p.place)+' · '+subject({...p,kind:'photo'})+'</span></button>');
    show('seals','<div class="poSubnav"><span>选择'+(slot?'右':'左')+'侧照片　'+(page+1)+' / '+Math.max(1,Math.ceil(photos.length/size))+'</span>'+
      (from?btn('prev','上一页'):'')+(from+size<photos.length?btn('next','下一页'):'')+'</div>'+
      '<div class="poScroll"><div class="poPicker">'+cards.join('')+'</div>'+
      (!cards.length?'<p class="poFine">拍下第一张照片后就可以在这里选片。</p>':'')+'</div>',{
      prev:()=>nav(-1),next:()=>nav(1),select:i=>{const pair=ids.slice();pair[slot]=rows[+i].id;apply(pair)}
    },back);
  }
  return {init,paint,open,door,frame,heard,commit,tracking,freeStart,get onBearing(){return onBearing}};
})();
