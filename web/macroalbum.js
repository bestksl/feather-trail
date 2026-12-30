// The macro journal is local to this device and account, separate from the
// bird guide, its backups and the species-race totals.
const MacroAlbum=(()=>{
  'use strict';
  const places=['林荫步道','春樱花径','牛角大圩','金秋湖畔','大蜀山','大蜀山夜观','姥山岛','横排头','北雁湖'];
  const photos=new Map(),champions=new Map(),temporary=new Map(),previews=new Map();
  const format='feather-trail-insects-v1';
  let insects,seek,onClose,thumbnail,root,content,ready,db,local,prefix;
  let active,filter,where,scroll,previousFocus,revision=0,busy=false,usingLocal=false;
  const el=id=>root.querySelector('#'+id);
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const stamp=ms=>new Date(ms).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
  const jpeg=s=>typeof s==='string'&&s.startsWith('data:image/jpeg;base64,/9j/')&&!/[^A-Za-z0-9+/=]/.test(s.slice(23));
  function remember(entry){
    photos.set(entry.id,entry);
    const past=champions.get(entry.insect);
    if(!past||entry.score>past.score||(entry.score===past.score&&entry.time<past.time))
      champions.set(entry.insect,entry);
  }
  function connect(name){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open(name,1);
      const timer=setTimeout(fail,3200);
      function fail(){
        clearTimeout(timer);req.onsuccess=()=>req.result.close();reject();
      }
      req.onerror=req.onblocked=fail;
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('shots');
        req.result.createObjectStore('originals');
      };
      req.onsuccess=()=>{
        clearTimeout(timer);
        const connection=req.result;
        connection.onversionchange=()=>connection.close();
        resolve(connection);
      };
    });
  }
  function transaction(stores,mode,action){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(stores,mode);
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error);
      try{action(tx)}catch(error){tx.abort();reject(error)}
    });
  }
  async function load(){
    await window.FieldAccount?.ready;
    const name='xunyu-insects-v1-'+(window.FieldAccount?.user?.albumKey||'guest');
    prefix=name+':';
    try{
      db=await connect(name);
      let request;
      // No full-resolution JPEGs are read on startup.
      await transaction('shots','readonly',tx=>{request=tx.objectStore('shots').getAll()});
      for(const row of request.result)if(valid(row))remember(row);
    }catch{db?.close();db=null}
    // Recover any shots taken when IndexedDB was out of space.
    try{
      local=window.localStorage;
      for(let i=0;i<local.length;i++){
        const key=local.key(i);
        if(!key?.startsWith(prefix))continue;
        try{
          const {src,...item}=JSON.parse(local.getItem(key));
          if(key===prefix+item.id&&valid(item)&&jpeg(src)&&!photos.has(item.id)){
            remember(item);usingLocal=true;
          }
        }catch{}
      }
    }catch{local=null}
  }
  async function original(id){
    if(temporary.has(id))return temporary.get(id);
    if(db){
      let request;
      try{
        await transaction('originals','readonly',tx=>{request=tx.objectStore('originals').get(id)});
        if(jpeg(request.result))return request.result;
      }catch{}
    }
    const src=JSON.parse(local?.getItem(prefix+id)||'{}').src;
    if(!jpeg(src))throw Error('无法读取这张照片的原片。');
    return src;
  }
  // Both stores commit together. Never discard a previous photograph to
  // recover space, even when the new one will become the species best.
  async function persist(rows){
    let storage='memory';
    if(db)try{
      await transaction(['shots','originals'],'readwrite',tx=>{
        const shots=tx.objectStore('shots'),files=tx.objectStore('originals');
        for(const {src,...item} of rows){
          shots.add(item,item.id);files.add(src,item.id);
        }
      });
      storage='indexedDB';
    }catch{}
    if(storage==='memory'&&local){
      const written=[];
      try{
        for(const p of rows){
          const key=prefix+p.id;
          if(local.getItem(key)!=null)throw Error('重复记录');
          local.setItem(key,JSON.stringify(p));written.push(key);
        }
        storage='localStorage';usingLocal=true;
      }catch{for(const key of written)local.removeItem(key)}
    }
    for(const {src,...item} of rows){
      if(storage==='memory')temporary.set(item.id,src);
      remember(item);
    }
    return {transient:storage==='memory',fallback:storage==='localStorage'};
  }
  function unused(id,taken=photos){
    let next=String(id),i=0;
    while(taken.has(next))next=id+'~'+(++i);
    return next;
  }
  async function save(photo,{withId=false}={}){
    await ready;
    const p={...photo,id:unused(photo.id)};
    const past=champions.get(p.insect);
    const stored=await persist([p]);
    if(withId)stored.id=p.id;
    return {first:!past,record:!!past&&p.score>past.score,...stored};
  }
  function download(href,name){
    const link=document.createElement('a');
    link.href=href;link.download=name;
    document.body.append(link);link.click();link.remove();
  }
  async function exportFile(){
    const now=Date.now(),parts=['{"format":"'+format+'","photos":['];
    for(const photo of photos.values()){
      if(parts.length>1)parts.push(',');
      parts.push(JSON.stringify({...photo,src:await original(photo.id)}));
    }
    parts.push(']}');
    const url=URL.createObjectURL(new Blob(parts,{type:'application/json'}));
    download(url,'旷野之翼-微距相册-'+now+'.json');
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    return '已导出 '+photos.size+' 张原片和拍摄记录。';
  }
  function valid(row){
    if(!row)return false;
    const {id,insect,place,time,mm,aperture,ratio,distance,speed,iso,score,sharp,compose,size,note,thumb}=row;
    return typeof id==='string'&&id.length>0&&Number.isInteger(insect)&&!!insects[insect]&&
      Number.isInteger(place)&&!!places[place]&&Number.isSafeInteger(time)&&time>=0&&time<=8.64e15&&
      [mm,aperture,ratio,distance,iso].every(n=>Number.isFinite(n)&&n>0)&&
      [score,sharp,compose,size].every(n=>Number.isFinite(n)&&n>=0)&&
      sharp<=45&&compose<=30&&size<=25&&sharp+compose+size===score&&
      typeof note==='string'&&note.length<=1024&&typeof speed==='string'&&speed.length<=32&&jpeg(thumb);
  }
  async function check(row){
    const bad=()=>Error('记录不完整或照片已损坏，本次未导入。');
    if(!valid(row)||!jpeg(row.src))throw bad();
    const {id,insect,place,time,mm,aperture,ratio,distance,speed,iso,score,sharp,compose,size,note,thumb,src}=row;
    for(const source of [thumb,src]){
      const image=new Image();
      try{image.src=source;await image.decode()}catch{throw bad()}
      finally{image.removeAttribute('src')}
    }
    const body=typeof row.body==='string'&&row.body.length<=32?row.body:undefined;
    const flight=typeof row.flight==='string'&&row.flight.length<=12?row.flight:undefined;
    return {id,insect,place,time,body,flight,mm,aperture,ratio,distance,speed,iso,score,sharp,compose,size,note,thumb,src};
  }
  async function importFile(file){
    const data=JSON.parse(await file.text());
    if(data?.format!==format||!Array.isArray(data.photos))throw Error('请选择由微距相册导出的 JSON 备份。');
    const ids=new Set(photos.keys()),add=[];
    const known=new Map(),key=p=>[p.time,p.insect,p.score].join('|');
    const register=p=>{
      if(!known.has(key(p)))known.set(key(p),[]);
      known.get(key(p)).push(p);
    };
    for(const shot of photos.values())register(shot);
    for(const row of data.photos){
      const p=await check(row);
      let duplicate=false;
      for(const entry of known.get(key(p))||[]){
        if((entry.src||await original(entry.id))===p.src){duplicate=true;break}
      }
      if(duplicate)continue;
      p.id=unused(p.id,ids);ids.add(p.id);register(p);add.push(p);
    }
    if(!add.length)return '没有新照片，现有记录保持不变。';
    const result=await persist(add);
    return '已合并 '+add.length+' 张新照片。'+(result.transient?'空间不足，仅本次打开有效，请保留备份。':'');
  }

  // Keep generated model portraits separate from player photographs.
  async function portraits(version){
    for(const img of content.querySelectorAll('[data-model]')){
      if(version!==revision)return;
      const id=+img.dataset.model;
      try{
        if(!previews.has(id)){
          await new Promise(requestAnimationFrame);
          if(version!==revision)return;
          const src=await thumbnail(id);
          if(src)previews.set(id,src);
        }
        if(previews.has(id))img.src=previews.get(id);
      }catch{}
    }
  }
  function count(){
    el('maCount').textContent=champions.size+' / '+insects.length+' 种';
    el('maProgress').style.width=100*champions.size/insects.length+'%';
    el('maWarning').textContent=temporary.size?'有 '+temporary.size+' 张原片仅在本次打开时可用，请及时导出备份。':
      usingLocal||!db?(local?'当前使用浏览器本地存储，建议定期备份。':'存储不可用，关闭后记录会丢失，请及时导出备份。'):'';
  }
  function replace(tab,html,back){
    active=tab;revision++;count();
    root.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(tab===b.dataset.tab)));
    const prev=el('maBack');prev.hidden=!back;prev.onclick=back?()=>{if(!busy)back()}:null;
    content.innerHTML=html;
    content.focus({preventScroll:true});
    portraits(revision);
  }
  const portrait=b=>'<img data-model="'+b.id+'" alt="'+escape(b.name)+'">';
  // Map zero remains a valid historical photo location, not a new trip
  // offered by the guide. Never renumber the saved place IDs.
  const localList=b=>b.sites.filter(i=>i!==0).map(i=>places[i]).join('、');
  const order=()=>[...photos.values()].sort((a,b)=>b.time-a.time);
  function card(b,shot){
    const p=shot||champions.get(b.id);
    const site=places[where>0?where:p?.place||b.sites[0]];
    return '<span class="maArt '+(p?'maFilled':'')+'">'+
      (p?'<img alt="" loading="lazy" src="'+p.thumb+'">':portrait(b))+
      '<span class="maMark">'+(shot?places[p.place]+(p.flight?' · 飞版':''):'NO. '+String(b.id+1).padStart(2,'0'))+'</span>'+
      (p?'<b class="maPoints">'+(shot?'':'最佳 ')+p.score+' 分</b>':'')+'</span>'+
      '<span class="maCaption"><strong>'+escape(b.name)+'</strong><small>'+
      (shot?stamp(p.time):'<span>'+site+'</span><span>'+(p?'已拍':b.size+' mm')+'</span>')+'</small></span>';
  }
  function list(tab,restore=false){
    const guide=tab==='guide';
    if(!restore)scroll=0;
    const entries=guide?insects.filter(b=>(where<0||b.sites.includes(where))&&
      (filter==='all'||champions.has(b.id)===(filter==='lit'))):order();
    const cards=entries.map((item,i)=>guide?
      '<button data-insect="'+item.id+'">'+card(item)+'</button>':
      '<button data-macro-photo="'+i+'">'+card(insects[item.insect],item)+'</button>').join('');
    const empty=guide?'没有符合条件的昆虫。':'相册还是空的。选一种昆虫，去拍第一张吧。';
    const menu=guide?'<div class="maFilters"><select id="maSite" aria-label="栖息地点"><option value="-1">全部地点</option>'+
      places.map((name,i)=>i?'<option value="'+i+'">'+name+'</option>':'').join('')+'</select>'+
      [['all','全部'],['lit','已拍'],['open','未拍']].map(([key,label])=>'<button data-view="'+key+'" aria-pressed="'+(key===filter)+'">'+label+'</button>').join('')+
      '<small>共 '+entries.length+' 种</small></div>':'';
    replace(tab,menu+'<div class="maScroll" id="maList">'+
      (cards?'<div class="maGrid">'+cards+'</div>':'<div class="maEmpty">'+icon(guide?'leaf':'image')+'<p>'+empty+'</p><button class="maGold" id="maReset">查看全部昆虫</button></div>')+'</div>');
    const wrap=el('maList');wrap.scrollTop=scroll;
    if(guide){
      const select=el('maSite');
      select.value=where;
      select.onchange=()=>{where=+select.value;list('guide')};
      content.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{filter=b.dataset.view;list('guide')});
    }
    if(!cards)el('maReset').onclick=()=>{where=-1;filter='all';list('guide')};
    wrap.onclick=e=>{
      const card=e.target.closest('[data-insect],[data-macro-photo]');
      if(!card)return;
      scroll=wrap.scrollTop;
      if(guide)detail(insects[+card.dataset.insect]);else photo(entries[+card.dataset.macroPhoto]);
    };
  }
  function seekButton(b){
    return '<button id="macroSeek" class="maGold">'+icon('focus')+'去寻找'+escape(b.name)+'</button>';
  }
  function detail(b){
    const p=champions.get(b.id);
    const hero=p?'<button class="maHero maPhoto" id="maBest"><img src="'+p.thumb+'" alt="最佳照片"><b>最佳 '+p.score+' 分　查看原片</b></button>':
      '<div class="maHero">'+portrait(b)+'<b>尚未拍摄</b></div>';
    replace('guide','<div class="maSpread">'+hero+'<div class="maSide"><div class="maScroll">'+
      '<small class="maLabel">NO. '+String(b.id+1).padStart(2,'0')+'　 /　 '+b.unit+' '+b.size+' mm</small>'+
      '<h2>'+escape(b.name)+'</h2><em>'+escape(b.latin)+'</em><p class="maSites">'+icon('pin')+localList(b)+'</p>'+
      '<h3>寻找线索</h3><p>'+escape(b.hint)+'</p><h3>观察笔记</h3><p>'+escape(b.fact)+'</p></div>'+
      '<div class="maFoot">'+seekButton(b)+'</div></div></div>',()=>list('guide',true));
    el('macroSeek').onclick=()=>leave(b.id);
    if(p){
      const best=el('maBest');
      best.onclick=()=>photo(p,()=>detail(b));
      original(p.id).then(src=>best.querySelector('img').src=src).catch(()=>{});
    }
  }
  function photo(p,back=()=>list('album',true)){
    const b=insects[p.insect];
    const body=p.body&&Shelf.bodies.find(item=>item.id===p.body);
    const shots=order(),index=shots.indexOf(p);
    const move=(delta,label,name)=>'<button data-turn="'+delta+'" aria-label="'+label+'"'+(!shots[index+delta]?' disabled':'')+'>'+icon(name)+'</button>';
    replace('album','<div class="maSpread"><button class="maHero maPhoto" id="maInspect" title="放大查看">'+
      '<img alt="'+escape(b.name)+'" src="'+p.thumb+'"><b>'+icon('open')+'查看大图</b></button>'+
      '<div class="maSide"><div class="maScroll"><div class="maFilm">'+move(-1,'上一张','back')+'<span>'+(index+1)+' / '+shots.length+'</span>'+move(1,'下一张','next')+'</div>'+
      '<h2>'+escape(b.name)+(p.flight?' · 飞版':'')+'</h2><small>'+places[p.place]+' · '+(p.flight?escape(p.flight)+' · ':'')+stamp(p.time)+'</small>'+
      '<div class="maScore"><strong>'+p.score+' <small>分</small></strong><span>对焦 '+p.sharp+'<br>构图 '+p.compose+'　主体 '+p.size+'</span></div>'+
      '<p>'+escape(p.note)+'</p><div class="maData">'+(body?body.mark+' '+body.model+' · 微距<br>':'')+p.mm+' mm　F'+p.aperture+'　'+escape(p.speed)+' s　ISO '+p.iso+
      '<br>放大 '+Number(p.ratio.toFixed(2))+'×　距离 '+Number(p.distance.toFixed(1))+' cm</div></div>'+
      '<div class="maFoot"><button class="maPlain" id="maAgain">'+icon('focus')+'再拍</button>'+
      '<button id="macroDownload" class="maGold" disabled>'+icon('download')+'保存原图</button></div></div></div>',back);
    el('maAgain').onclick=()=>leave(b.id);
    content.querySelectorAll('[data-turn]').forEach(b=>b.onclick=()=>photo(shots[index+Number(b.dataset.turn)],back));
    const button=el('macroDownload'),hero=el('maInspect'),img=hero.querySelector('img');
    window.FieldMedia?.zoom(hero);
    hero.onclick=()=>{
      const large=hero.classList.toggle('maLarge');
      hero.querySelector('b').innerHTML=large?icon('shrink')+'收起':icon('open')+'查看大图';
    };
    original(p.id).then(src=>{
      img.src=src;button.disabled=false;
      button.onclick=()=>download(src,'旷野之翼-'+b.name+'-'+p.time+'.jpg');
    }).catch(()=>{button.textContent='原片不可用'});
  }
  function backup(){
    const previous=active==='album'?'album':'guide';
    replace('backup','<div class="maScroll maBackup"><div>'+icon('restore')+'<h2>微距相册备份</h2>'+
      '<p>已拍 '+champions.size+' 种昆虫，共 '+photos.size+' 张照片。图鉴与原片保存在此设备，和鸟类图鉴分开备份。</p>'+
      '<p>导入会合并新照片，保留现有原片和每种昆虫的最高分。</p>'+
      '<div class="maFoot"><button id="maExport" class="maGold">'+icon('download')+'导出备份</button>'+
      '<button id="maImport" class="maPlain">'+icon('restore')+'导入备份</button></div>'+
      '<input type="file" hidden id="maFile" accept=".json,application/json"><p role="status" id="maStatus"></p></div></div>',()=>list(previous));
    const status=el('maStatus'),file=el('maFile'),output=el('maExport'),input=el('maImport');
    output.disabled=!photos.size;
    const run=async work=>{
      if(busy)return;
      busy=true;output.disabled=input.disabled=true;status.textContent='正在处理…';
      try{status.textContent=await work();count()}
      catch(error){status.textContent=error instanceof SyntaxError?'备份格式不正确。':error.message||'操作未完成，请重试。'}
      finally{busy=false;output.disabled=!photos.size;input.disabled=false}
    };
    output.onclick=()=>run(exportFile);
    input.onclick=()=>file.click();
    file.onchange=()=>{
      const chosen=file.files[0];file.value='';
      if(chosen)run(()=>importFile(chosen));
    };
  }
  function leave(id){
    if(!root||root.hidden||busy)return;
    root.hidden=true;content.replaceChildren();revision++;
    document.removeEventListener('keydown',keys,true);
    if(id!=null)seek(id,where);
    else{previousFocus?.focus({preventScroll:true});onClose()}
  }
  function open(tab='guide',id=null){
    if(!root)return;
    if(root.hidden)previousFocus=document.activeElement;
    document.addEventListener('keydown',keys,true);
    root.hidden=false;where=-1;filter='all';scroll=0;
    if(tab==='photo'&&photos.has(String(id)))photo(photos.get(String(id)));
    else if(tab==='guide'&&id!=null&&insects[id])detail(insects[id]);
    else list(tab==='guide'?'guide':'album');
  }
  function keys(e){
    if(e.key==='Escape'){
      e.preventDefault();e.stopPropagation();
      const large=content.querySelector('.maLarge');
      if(large)large.click();else leave();
    }else if(e.key==='Tab'){
      const buttons=[...root.querySelectorAll('button:not([disabled]):not([hidden]),select')];
      const i=buttons.indexOf(document.activeElement);
      if(i<0||i===(e.shiftKey?0:buttons.length-1)){
        e.preventDefault();buttons[e.shiftKey?buttons.length-1:0]?.focus();
      }
    }else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      content.querySelector('[data-turn="'+(e.key==='ArrowRight'?1:-1)+'"]')?.click();
    }
  }
  function init(species,onSeek,closed,portrait){
    if(ready)return ready;
    insects=species;seek=onSeek;onClose=closed;thumbnail=portrait;
    root=document.createElement('div');root.id='macroArchive';root.hidden=true;
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','昆虫图鉴与微距相册');
    document.getElementById('camera').append(root);
    root.innerHTML='<div class="maShell"><div class="maBar">'+
      '<button id="maBack" aria-label="返回列表" hidden>'+icon('back')+'</button>'+
      '<div class="maTitle"><span>微距手记</span><span id="maCount"></span></div>'+
      '<div class="maTabs"><button data-tab="guide">'+icon('book')+'昆虫图鉴</button><button data-tab="album">'+icon('image')+'相册</button></div>'+
      '<button id="macroBackup" title="备份与恢复" aria-label="备份与恢复">'+icon('restore')+'<span>备份</span></button>'+
      '<button id="macroClose" aria-label="关闭">'+icon('close')+'</button></div>'+
      '<div class="maLine"><div id="maProgress"></div></div><div id="maWarning" role="status"></div>'+
      '<div id="maContent" tabindex="-1"></div></div>';
    content=el('maContent');
    root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(!busy)list(b.dataset.tab)});
    el('macroBackup').onclick=()=>{if(!busy&&active!=='backup')backup()};
    el('macroClose').onclick=()=>leave();
    root.onclick=e=>{if(e.target===root)leave()};
    root.onkeydown=root.onkeyup=e=>{if(!root.hidden)e.stopPropagation()};
    ready=load();
    return ready;
  }
  // Only expose an exact local reference. A newer personal best of the
  // same insect must not silently replace an earlier commissioned picture.
  async function lookup(id,insect,place){
    const p=photos.get(id);
    if(!p||p.insect!==insect||p.place!==place)return null;
    try{return await original(id)}catch{return jpeg(p.thumb)?p.thumb:null}
  }
  return {init,save,lookup,open,close:()=>leave(),has:id=>champions.has(id),best:id=>champions.get(id),
    get temporary(){return temporary.size>0},get count(){return champions.size},get opened(){return !!root&&!root.hidden}};
})();
