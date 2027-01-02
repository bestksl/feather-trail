// One UTF-8 JSON document, split at record boundaries. Processing a row at a
// time avoids a second album-sized JS string when importing or downloading.
const Backup=(()=>{
  'use strict';
  const MB=1024*1024, limit=512*MB, maxRow=12*MB, plans=new WeakMap();
  const format='xunyu.backup', journalStart=',"journal":[', photoStart='],"photos":[';
  const jpegPrefix='data:image/jpeg;base64,';
  const encoder=new TextEncoder();
  const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
  const invalid='备份内容不完整或格式有误，请重新选择《旷野之翼》导出的原始文件。';
  const tooLarge='备份超过 512 MB，请改用图鉴备份。';
  function check(ok,message=invalid){if(!ok)throw new Error(message)}
  const integer=(v,max,min=0)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const birdId=v=>integer(v,birds.length-1);
  const timestamp=v=>integer(v,8640000000000000,1);
  const crcTable=Uint32Array.from({length:256},(_,i)=>{
    for(let n=0;n<8;n++)i=(i>>>1)^((i&1)?0xedb88320:0);
    return i;
  });
  function updateCRC(crc,bytes){
    for(let i=0;i<bytes.length;i++)crc=(crc>>>8)^crcTable[(crc^bytes[i])&255];
    return crc;
  }
  const footer=crc=>'],"crc32":"'+((~crc)>>>0).toString(16).padStart(8,'0')+'"}';

  // The two Shushan views share one checklist. The island is independent
  // even when the same bird's best shot was taken on the mountain.
  const siteNames=['lake','mountain','island'];
  const placeSite={3:'lake',4:'mountain',5:'mountain',6:'island'};
  const siteRecords=()=>({lake:lakeRecords,mountain:mountainRecords,island:islandRecords});
  function siteSets(saved={}){
    const current=siteRecords();
    return Object.fromEntries(siteNames.map(k=>[k,new Set([...current[k],...(saved[k]??[])].filter(birdId))]));
  }
  function markSite(sites,p){
    if(p.bird!=null&&!p.guest)sites[placeSite[p.place]]?.add(p.bird);
  }
  function restoreSites(){
    const saved=db.importedSites();
    if(!saved)return;
    const current=siteRecords();
    for(const k of siteNames)for(const id of saved[k]??[])if(birdId(id))current[k].add(id);
  }

  // Never accept external URLs, HTML, arbitrary keys or raw storage keys.
  // Bound JPEG dimensions before handing any data to a browser decoder.
  function jpeg(src,edge,maxSize){
    check(typeof src==='string'&&src.length<=maxSize&&src.startsWith(jpegPrefix));
    const data=src.slice(jpegPrefix.length);
    const pad=data.indexOf('=');
    check(data.length%4===0&&!/[^A-Za-z0-9+/=]/.test(data)&&
      (pad<0||data.slice(pad)==='='||data.slice(pad)==='=='));
    let header,end;
    try{header=atob(data.slice(0,87380));end=atob(data.slice(-8))}catch{throw new Error(invalid)}
    check(header.startsWith('\xff\xd8')&&end.endsWith('\xff\xd9'));
    const word=i=>header.charCodeAt(i)*256+header.charCodeAt(i+1);
    let pos=2;
    while(pos+9<header.length&&header.charCodeAt(pos)===255){
      const tag=header.charCodeAt(pos+1),len=word(pos+2);
      check(len>=2);
      if([192,193,194].includes(tag)){
        check(len>=8&&integer(word(pos+5),edge,1)&&integer(word(pos+7),edge,1));
        return src;
      }
      pos+=2+len;
    }
    throw new Error(invalid);
  }
  async function decode(src){
    try{
      if(typeof createImageBitmap==='function'&&typeof Uint8Array.fromBase64==='function'){
        const bytes=Uint8Array.fromBase64(src.slice(jpegPrefix.length));
        const image=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}),{resizeWidth:1,resizeHeight:1});
        image.close();
        return;
      }
      const img=new Image();
      img.src=src;
      await img.decode();
      img.removeAttribute('src');
    }catch{throw new Error('备份中有损坏的照片，未写入任何记录。')}
  }
  function metadata(row,photo=false){
    check(row&&typeof row.id==='string'&&/^\d{1,17}(?:~\d{1,6})?$/.test(row.id));
    const {id,bird,place,time,score,sharp,compose,size,mm,speed,fstop,iso}=row;
    const scene=photo&&bird===null;
    if(!scene)check(birdId(bird),'备份中有当前版本不认识的鸟种，请更新游戏后再试。');
    check(integer(place,habitats.length-1)&&timestamp(time)&&(scene||integer(score,100)));
    if(!scene)check(integer(sharp,45)&&integer(compose,30)&&integer(size,25)&&sharp+compose+size===score);
    check(integer(mm,3000,1)&&integer(iso,204800,1));
    check(typeof speed==='string'&&/^1\/[1-9]\d{0,5}$/.test(speed));
    check(typeof fstop==='string'&&/^F\d{1,2}(?:\.\d)?$/.test(fstop));
    const p={id,bird,place,time,score,sharp,compose,size,mm,speed,fstop,iso,thumb:jpeg(row.thumb,512,MB)};
    if(row.series!=null){check(timestamp(row.series)&&row.series<=time);p.series=row.series}
    if(row.season!=null)check(integer(row.season,3));
    p.season=row.season??null;
    // Older remote photos recorded the handheld rig too. Accept that
    // combination while allowing only the two actual onboard cameras.
    if(row.remote!=null){check(['bird','duck'].includes(row.remote));p.remote=row.remote}
    if(row.sight==='remote'){
      check(p.remote&&row.body===p.remote&&row.optic==='onboard'&&row.rigVersion===1);
      Object.assign(p,{body:p.remote,optic:'onboard',sight:'remote',rigVersion:1});
    }else{
      const cameraBody=typeof Shelf!=='undefined'&&Shelf.bodies.find(b=>b.id===row.body);
      if(row.body!=null){check(cameraBody||['nikon','canon','sony'].includes(row.body));p.body=row.body}
      if(row.optic!=null){
        check((cameraBody&&[...Shelf.lenses(cameraBody),...(Shelf.macroLenses?.(cameraBody)||[])].some(l=>l.id===row.optic))||
          (!row.rigVersion&&['640','863','663','zoom'].includes(row.optic)));
        p.optic=row.optic;
      }
      if(row.rigVersion!=null){check(row.rigVersion===1&&cameraBody&&p.optic);p.rigVersion=1}
      if(row.sight!=null){check(['evf','dot'].includes(row.sight));p.sight=row.sight}
    }
    if(row.trigger!=null){check(['auto','manual'].includes(row.trigger));p.trigger=row.trigger}
    if(row.note!=null){
      check(typeof row.note==='string'&&row.note.length<=256&&!/[<>\x00-\x1f]/.test(row.note));
      p.note=row.note;
    }
    for(const key of ['pan','gyro','flight','guest','habitat']){
      if(row[key]!=null)check(typeof row[key]==='boolean');
      p[key]=row[key]??false;
    }
    return p;
  }

  function estimate(full){
    const size=p=>(p.thumb?.length||0)+(p.src?.length||p.srcLength||0)+380;
    return 256+(db.localJournalBytes??Object.values(journal).reduce((n,p)=>n+size(p),0))+
      (full?photos.reduce((n,p)=>n+size(p),0):0);
  }
  async function exportFile(full=false){
    const state=await db.snapshot(false),created=Date.now(),parts=[];
    const header={format,version:1,created,full:!!full,sites:{}};
    // localStorage can lose its map keys independently of the photo store.
    // Recover missing locations from the active round, excluding visitors.
    const sites=siteSets();
    for(const p of state.photos)if((p.collection??0)===state.collection)markSite(sites,p);
    for(const p of state.journal)markSite(sites,p);
    for(const k of siteNames)header.sites[k]=state.journal.filter(p=>sites[k].has(p.bird)).map(p=>p.bird);
    let total=0,crc=-1,dirty=0;
    function add(line,checksum=true){
      const bytes=encoder.encode(line+'\n');
      total+=bytes.length;dirty+=bytes.length;
      check(total<=limit&&bytes.length<=maxRow,tooLarge);
      if(checksum)crc=updateCRC(crc,bytes);
      parts.push(new Blob([bytes]));
    }
    add(JSON.stringify(header).slice(0,-1)+journalStart);
    for(const [i,item] of state.journal.entries()){
      add((i?',':'')+JSON.stringify(metadata(item)));
      if(dirty>=4*MB){dirty=0;await wait()}
    }
    add(photoStart);
    if(full)for(const [i,item] of state.photos.entries()){
      const p=metadata(item,true);
      p.active=(item.collection??0)===state.collection;
      p.src=jpeg(item.src??(await db.original(item.id))?.src,4096,10*MB);
      add((i?',':'')+JSON.stringify(p));
      if(dirty>=4*MB){dirty=0;await wait()}
    }
    add(footer(crc),false);
    const file=new Blob(parts,{type:'application/json'});
    const link=document.createElement('a'),url=URL.createObjectURL(file);
    const localTime=created-new Date(created).getTimezoneOffset()*60000;
    const stamp=new Date(localTime).toISOString().slice(0,19).replace(/[T:]/g,'-');
    const name='旷野之翼-'+(full?'完整':'图鉴')+'-'+stamp+'.json';
    link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    return {name,size:file.size,full:!!full,species:state.journal.length,photos:full?state.photos.length:0};
  }

  async function* lines(file){
    const decoder=new TextDecoder('utf-8',{fatal:true});
    let carry='';
    for(let i=0;i<file.size;i+=MB){
      let chunk;
      try{chunk=decoder.decode(await file.slice(i,i+MB).arrayBuffer(),{stream:i+MB<file.size})}
      catch{throw new Error('无法读取备份，请确认文件已完整下载到本机。')}
      const rows=(carry+chunk).split('\n');
      carry=rows.pop();
      check(carry.length<=maxRow);
      for(const line of rows){check(line.length<=maxRow);yield line}
    }
    if(carry)yield carry;
  }
  function parse(s){
    try{return JSON.parse(s)}catch{throw new Error(invalid)}
  }
  async function read(file){
    check(file instanceof Blob&&file.size>0);
    check(file.size<=limit,tooLarge);
    const records=new Map(),shots=new Map();
    let header,crc=-1,section='header';
    for await(const line of lines(file)){
      check(section!=='end');
      if(section==='photos'&&line.startsWith(']')){
        check(line===footer(crc),'备份校验失败，请选择未经修改、完整下载的文件。');
        section='end';continue;
      }
      crc=updateCRC(crc,encoder.encode(line+'\n'));
      if(section==='header'){
        check(line.length<65536&&line.endsWith(journalStart));
        header=parse(line.slice(0,-journalStart.length)+'}');
        check(header?.format===format);
        check(header.version===1,'无法识别这个备份版本，请先更新游戏。');
        check(timestamp(header.created)&&typeof header.full==='boolean');
        check(header.sites&&typeof header.sites==='object'&&!Array.isArray(header.sites));
        // Original version 1 exports predate the ferry route.
        if(header.sites.island===undefined)header.sites.island=[];
        for(const k of siteNames){
          const list=header.sites[k];
          check(Array.isArray(list)&&list.length<=birds.length&&list.every(birdId)&&new Set(list).size===list.length);
        }
        section='journal';continue;
      }
      if(section==='journal'&&line===photoStart){section='photos';continue}
      const photo=section==='photos',group=photo?shots:records;
      check(line.startsWith(group.size?',{':'{'));
      const raw=parse(group.size?line.slice(1):line),p=metadata(raw,photo);
      if(photo){
        check(header.full&&typeof raw.active==='boolean'&&!shots.has(p.id));
        p.active=raw.active;
        p.src=jpeg(raw.src,4096,10*MB);
        const best=records.get(p.bird);
        check(p.bird===null||!p.active||(best&&best.score>=p.score));
        shots.set(p.id,p);
      }else{
        check(!records.has(p.bird)&&raw.src==null);
        records.set(p.bird,p);
      }
    }
    check(section==='end');
    for(const key of siteNames)check(header.sites[key].every(id=>records.has(id)));
    return {header,records,shots};
  }

  // A photo ID used to be Date.now(). Two devices can have saved different
  // shots in the same millisecond. Preserve both, including the link from
  // each journal entry to its own original, and make a repeat import a no-op.
  const same=(a,b)=>a.bird===b.bird&&a.time===b.time&&a.place===b.place&&a.score===b.score&&
    a.thumb===b.thumb&&(!a.src||!b.src||a.src===b.src);
  function merge(state,backup){
    const {records,shots,header}=backup,sites=siteSets(header.sites);
    const batch={generation:state.generation,sites:{},journal:[],photos:[]};
    const best=new Map(state.journal.map(p=>[p.bird,p]));
    const taken=new Map([...state.journal,...state.photos].map(p=>[p.id,p]));
    const album=new Map(state.photos.map(p=>[p.id,p])),aliases=new Map();
    const byTime=new Map(),pending=new Map();
    function index(p){
      const key=p.time+'-'+p.bird;
      if(!byTime.has(key))byTime.set(key,[]);
      byTime.get(key).push(p);
    }
    state.photos.forEach(index);
    const stats={newSpecies:0,newPhotos:0,improved:0,archived:0};
    function identify(p){
      // A prior merge on another device may already have assigned a suffix.
      const match=byTime.get(p.time+'-'+p.bird)?.find(item=>same(item,p));
      if(match)return match.id;
      const base=p.id.split('~')[0];
      let id=p.id,n=0;
      while(taken.has(id)&&!same(taken.get(id),p))id=base+'~'+(++n);
      taken.set(id,p);
      return id;
    }
    for(const [key,p] of shots){
      const {active,...item}=p;
      item.id=identify(p);
      aliases.set(key,item.id);
      const old=album.get(item.id);
      if(!active)stats.archived++;
      else markSite(sites,item);
      if(!old){
        stats.newPhotos++;
        item.collection=active?state.collection:-1;
        pending.set(item.id,item);
        album.set(item.id,item);index(item);
      }else if(active&&(old.collection??0)!==state.collection){
        pending.set(item.id,{...old,collection:state.collection});
      }
    }
    batch.photos=[...pending.values()];
    for(const p of records.values()){
      markSite(sites,p);
      const old=best.get(p.bird);
      if(old&&old.score>=p.score)continue;
      if(old)stats.improved++;
      else stats.newSpecies++;
      const linked=shots.get(p.id);
      const id=linked&&same(linked,p)?aliases.get(p.id):identify(p);
      batch.journal.push({...p,id,collection:state.collection});
    }
    for(const k of siteNames)batch.sites[k]=[...sites[k]];
    return {stats,batch};
  }

  async function preview(file){
    const backup=await read(file);
    const {header,records,shots}=backup;
    // Only decode after the integrity check. Do so serially to bound memory.
    for(const p of records.values())await decode(p.thumb);
    for(const p of shots.values()){
      if(records.get(p.bird)?.thumb!==p.thumb)await decode(p.thumb);
      await decode(p.src);
    }
    const {stats,batch}=merge(await db.snapshot(),backup);
    const plan=Object.freeze({full:header.full,created:header.created,species:records.size,
      photos:shots.size,size:file.size,...stats});
    plans.set(plan,batch);
    return plan;
  }
  async function restore(plan){
    const batch=plans.get(plan);
    check(batch,'预览已失效，请重新选择备份。');
    plans.delete(plan);
    await db.commitImport(batch);
    journal=await db.journal();
    photos=await db.directory();
    restoreSites();persistSites();
    window.FieldAccount?.changed();
    return plan;
  }
  async function mergePrevious(){
    const previous=await db.previousAlbum();
    if(!previous)return;
    const {batch}=merge(await db.snapshot(),previous);
    await db.mergePrevious(batch);
  }
  async function guestPlan(){
    const old=await db.guestAlbum();
    if(!old)return null;
    const {stats,batch}=merge(await db.snapshot(),old);
    const plan=Object.freeze({species:old.records.size,photos:old.shots.size,...stats});
    plans.set(plan,batch);
    return plan;
  }
  return {estimate,exportFile,preview,restore,restoreSites,mergePrevious,guestPlan};
})();
