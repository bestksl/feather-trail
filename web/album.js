(() => {
  'use strict';
  let name='xunyu-v1', prefix=name+':';
  const mergeKey='!merged-peer-v1';
  let merged=false;
  const photos = new Map(), best = new Map();
  let db, local, storage = 'memory', generation = 0;

  // Each collection has its own identity. Unlabelled photos belong to the
  // original collection. Switching the identity never rewrites the archive.
  const roundKey='!collection',sitesKey='!sites';
  const siteFields=['lake','mountain','island'];
  let importedSites={collection:0,lake:[],mountain:[],island:[]};
  let round={id:0,revision:0};
  const belongs=p=>(p.collection??0)===round.id;
  function remember(key, value) {
    if(key===sitesKey){
      if(belongs(value))importedSites=value;
      return;
    }
    if (key.startsWith('p:')) photos.set(value.id, value);
    if (!belongs(value) || !Number.isInteger(value.bird) || value.bird < 0) return;
    const current = best.get(value.bird);
    if (!current || current.score < value.score) {
      const { src, srcLength, ...entry } = value;
      best.set(value.bird, entry);
    }
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      const fail = () => {
        clearTimeout(timer);
        req.onsuccess = () => req.result.close();
        reject(new Error('Storage unavailable'));
      };
      const timer = setTimeout(fail, 3000);
      req.onupgradeneeded = () => req.result.createObjectStore('album');
      req.onerror = req.onblocked = fail;
      req.onsuccess = () => {
        clearTimeout(timer);
        const connection = req.result;
        connection.onversionchange = () => connection.close();
        resolve(connection);
      };
    });
  }

  function transaction(connection, mode, run, timeout=0) {
    return new Promise((resolve, reject) => {
      const tx = connection.transaction('album', mode);
      // A stalled photo transaction must not hold the album queue forever.
      // Aborting uses the normal localStorage / memory fallback in put().
      const timer=timeout&&setTimeout(()=>{
        try{tx.abort()}catch{}
        reject(new Error('Photo write timed out'));
      },timeout);
      tx.oncomplete = () => {clearTimeout(timer);resolve()};
      tx.onabort = () => {clearTimeout(timer);reject(tx.error)};
      try { run(tx.objectStore('album')); }
      catch (err) { tx.abort(); reject(err); }
    });
  }

  // Keep p: rows compatible with older builds. i: is disposable and is
  // committed in the same transaction. Never copy an original into i:.
  function previewOf({src,...item}){
    return {...item,srcLength:src?.length||0};
  }
  function readDirectory(store,load,legacy){
    const ids=store.getAllKeys(IDBKeyRange.bound('p:','p;'));
    const rows=store.getAll(IDBKeyRange.bound('i:','i;'));
    rows.onsuccess=()=>{
      const index=new Map(rows.result.map(p=>['p:'+p.id,p]));
      const missing=[];
      for(const key of ids.result){
        if(index.has(key))load(key,index.get(key));
        else missing.push(key);
      }
      if(!missing.length)return;
      // First launch after upgrade. Seek only to missing originals,
      // releasing each JPEG before asking for the next one.
      let i=0;
      store.openCursor(IDBKeyRange.bound(missing[0],missing.at(-1))).onsuccess=e=>{
        const row=e.target.result;
        if(!row)return;
        const item=previewOf(row.value);
        load(row.key,item);legacy.push(item);
        if(++i<missing.length)row.continue(missing[i]);
      };
    };
    store.openCursor(IDBKeyRange.upperBound('i:',true)).onsuccess=e=>{
      const row=e.target.result;
      if(row){load(row.key,row.value);row.continue()}
    };
    store.getAll(IDBKeyRange.bound('j:','j;')).onsuccess=e=>{
      for(const value of e.target.result)load('j:'+value.bird,value);
    };
  }
  function backfill(connection,legacy){
    if(!legacy.length)return;
    const next=async()=>{
      try{
        const batch=legacy.splice(-12);
        await transaction(connection,'readwrite',store=>{
          for(const item of batch){
            const key='i:'+item.id;
            store.getKey(key).onsuccess=e=>{
              if(e.target.result!==undefined)return;
              store.getKey('p:'+item.id).onsuccess=p=>{
                if(p.target.result!==undefined)store.put(item,key);
              };
            };
          }
        });
        if(legacy.length)schedule();
      }catch{} // Cache quota is optional. Never change the source album.
    };
    const schedule=()=>window.requestIdleCallback?window.requestIdleCallback(next,{timeout:700}):setTimeout(next,45);
    schedule();
  }
  async function original(id){
    const row=photos.get(id);
    if(!row)return null;
    if(row.src)return {...row};
    let value;
    await transaction(db,'readonly',s=>{s.get('p:'+id).onsuccess=e=>{value=e.target.result}});
    if(!value?.src)throw Error('未找到这张照片的原片，请刷新相册。');
    return value;
  }
  const directory=()=>Array.from(photos.values(),p=>({...p})).sort((a,b)=>b.time-a.time);
  async function hydrate(rows){
    for(let i=0;i<rows.length;i+=8){
      await Promise.all(rows.slice(i,i+8).map(async(p,j)=>{
        if(!p.src)rows[i+j]=await original(p.id);
      }));
    }
    return rows;
  }

  async function init() {
    await window.FieldAccount?.ready;
    const account=window.FieldAccount?.user;
    if(account){
      name='xunyu-player-'+account.albumKey;
      prefix=name+':';
    }
    const entries=[];
    function load(key,value){
      if(key===mergeKey&&value?.done)merged=true;
      if(key===roundKey){
        if(Number.isSafeInteger(value?.id)&&value.revision>round.revision)round=value;
      }else if(value && (key===sitesKey||key.startsWith('p:')||key.startsWith('j:')))entries.push([key,value]);
    }
    try {
      const connection = await openDB();
      const legacy=[];
      await transaction(connection,'readonly',store=>readDirectory(store,load,legacy));
      db = connection;
      backfill(connection,legacy);
    } catch {}
    // Earlier quota failures can leave a few photos in the fallback store.
    try {
      const ls = window.localStorage;
      for (let i = 0; i < ls.length; i++) {
        const key = ls.key(i);
        if (!key || !key.startsWith(prefix)) continue;
        try { load(key.slice(prefix.length), JSON.parse(ls.getItem(key))); }
        catch {}
      }
      local = ls;
    } catch {}
    if(account && round.epoch!==account.generation){
      // Keep archived JPEGs when a different device starts a new collection.
      round={id:-2-account.generation,revision:Math.max(Date.now(),round.revision+1),epoch:account.generation};
      if(db)try{await transaction(db,'readwrite',s=>s.put(round,roundKey))}catch{storage='memory'}
      if(local)try{local.setItem(prefix+roundKey,JSON.stringify(round))}catch{}
    }
    for(const [key,value] of entries)remember(key,value);
    storage = db ? 'indexedDB' : local ? 'localStorage' : 'memory';
  }

  // Read the old /ai/ album without ever upgrading, deleting or mutating it.
  // If the database does not exist, abort the creation in older WebKit.
  async function previousAlbum(guest=false,preview=false){
    if(!preview&&((!guest&&(merged||window.FieldAccount?.user))||(!db&&!local)))return null;
    // Startup can be waiting on an identity decision. Read only the guest
    // index, never open the active account or decode the photo archive here.
    let source=local;
    if(preview){
      try{source=window.localStorage}catch{}
      if(!source&&!window.indexedDB)throw Error('本机存储不可用');
    }
    const old=guest?'xunyu-v1':'xunyu-peer-preview-v1', entries=new Map();
    let current={id:0,revision:0};
    function add(k,v){
      if(!v)return;
      if(k===roundKey){
        if(Number.isSafeInteger(v.id)&&v.revision>current.revision)current=v;
      }else if(k===sitesKey||k.startsWith('j:')||k.startsWith('p:'))entries.set(k,v);
    }
    if(db||preview&&window.indexedDB){
      const databases=await indexedDB.databases?.().catch(()=>null);
      if(!databases||databases.some(item=>item.name===old)){
        const prior=await new Promise((resolve,reject)=>{
          const r=indexedDB.open(old);
          const timer=setTimeout(()=>{r.onsuccess=()=>r.result.close();reject(new Error('组队相册暂时不可用'))},4000);
          r.onupgradeneeded=()=>{r.transaction.abort();clearTimeout(timer);resolve(null)};
          r.onerror=()=>{clearTimeout(timer);reject(r.error)};
          r.onsuccess=()=>{clearTimeout(timer);resolve(r.result)};
        });
        if(prior){
          try{
            await transaction(prior,'readonly',s=>{
              if(preview){
                s.get(roundKey).onsuccess=e=>add(roundKey,e.target.result);
                s.getAllKeys(IDBKeyRange.bound('p:','p;')).onsuccess=e=>{
                  for(const key of e.target.result)add(key,{id:key.slice(2)});
                };
              }
              s.openCursor(preview?IDBKeyRange.bound('j:','j;'):undefined).onsuccess=e=>{
                const row=e.target.result;
                if(row){add(row.key,row.value);row.continue()}
              };
            });
          }finally{prior.close()}
        }
      }
    }
    if(source){
      for(let i=0;i<source.length;i++){
        const k=source.key(i);
        if(!k?.startsWith(old+':'))continue;
        const key=k.slice(old.length+1);
        add(key,preview&&key.startsWith('p:')?{id:key.slice(2)}:JSON.parse(source.getItem(k)));
      }
    }
    if(!entries.size)return null;
    if(preview){
      let species=0,photos=0;
      for(const [key,value] of entries){
        if(key.startsWith('j:')&&(value.collection??0)===current.id)species++;
        if(key.startsWith('p:'))photos++;
      }
      return {species,photos};
    }
    const sites={lake:[],mountain:[],island:[]},records=new Map(),shots=new Map();
    const active=p=>(p.collection??0)===current.id;
    for(const [key,p] of entries){
      if(key===sitesKey){
        if(active(p))for(const k of siteFields)sites[k].push(...(p[k]??[]));
        continue;
      }
      if(key.startsWith('p:'))shots.set(p.id,{...p,active:active(p)});
      if(Number.isInteger(p.bird)&&active(p)&&(!records.has(p.bird)||records.get(p.bird).score<p.score)){
        const {src,...entry}=p;
        records.set(p.bird,entry);
      }
    }
    for(const site of siteFields){
      const key=(guest?'xy:':'xy-peer-preview:')+site+'Birds';
      if((local?.getItem(key+'Collection')||'0')===String(current.id))
        sites[site].push(...(local?.getItem(key)||'').split(',').filter(Boolean).map(Number));
      sites[site]=[...new Set(sites[site].filter(id=>records.has(id)))];
    }
    return {header:{sites},records,shots};
  }


  async function changeCollection(previous){
    const saved={id:round.id,records:new Map(best)};
    const revision=Math.max(Date.now(),round.revision+1);
    const next={id:previous?.id??revision,revision};
    if(window.FieldAccount?.user)next.epoch=FieldAccount.user.generation;
    // Commit to durable storage before clearing anything in memory.
    if(db)await transaction(db,'readwrite',s=>s.put(next,roundKey));
    if(local){
      try{local.setItem(prefix+roundKey,JSON.stringify(next))}
      catch(e){if(!db)throw e}
    }
    generation++;round=next;
    best.clear();
    if(previous)for(const [key,entry] of previous.records)best.set(key,entry);
    return saved;
  }

  async function put(photo) {
    generation++;photo.collection=round.id;
    const previous = best.get(photo.bird), key = 'p:' + photo.id;
    remember(key, photo);
    const winner = best.get(photo.bird);
    const entryKey = 'j:' + photo.bird;
    if (db) {
      try {
        await transaction(db, 'readwrite', store => {
          store.put(photo, key);
          store.put(previewOf(photo),'i:'+photo.id);
          if (winner !== previous) {
            // Check the latest record inside this transaction in case another tab won.
            store.get(entryKey).onsuccess = e => {
              const other = e.target.result;
              if (other && belongs(other) && other.score >= winner.score) remember(entryKey, other);
              else store.put(winner, entryKey);
            };
          }
        },5000);
        photos.set(photo.id,previewOf(photo));
        try {
          local?.removeItem(prefix + key);
          if (winner !== previous) local?.removeItem(prefix + entryKey);
        } catch {}
        return true;
      } catch {}
    }
    // Never evict earlier photos to make space for a new shot.
    if (local) {
      try {
        // Never publish the best score before its original can be saved.
        // If the second write fails, keep this exposure in memory for export.
        const original=local.getItem(prefix+key),encoded=JSON.stringify(photo);
        local.setItem(prefix+key,encoded);
        try{
          if(winner!==previous){
            const prior=local.getItem(prefix+entryKey);
            if(prior)remember(entryKey,JSON.parse(prior));
            local.setItem(prefix+entryKey,JSON.stringify(best.get(photo.bird)));
          }
        }catch(err){
          if(local.getItem(prefix+key)===encoded){
            if(original===null)local.removeItem(prefix+key);
            else local.setItem(prefix+key,original);
          }
          throw err;
        }
        if (storage !== 'memory') storage = 'localStorage';
        return true;
      } catch {}
    }
    storage = 'memory';
    return false; // Keep this original for export, but stop the current burst.
  }

  async function remove(id) {
    const key = 'p:' + id;
    if (db) await transaction(db, 'readwrite', store => {store.delete(key);store.delete('i:'+id)});
    if (local) local.removeItem(prefix + key);
    generation++;photos.delete(id);
  }

  // An import is prepared against one snapshot. Reject a stale preview
  // instead of overwriting a newer shot, a deletion or a change of round.
  async function snapshot(full=true){
    return {
      generation,collection:round.id,
      journal:[...best.values()].map(p=>({...p})),
      photos:full?await hydrate(directory()):directory()
    };
  }

  const changed=()=>new Error('存档已有变化，请刷新页面后重新选择备份。');
  function reconcile(key,value,prior){
    if(key===mergeKey&&prior?.done)throw changed();
    if(key===roundKey){
      if(prior?.revision>round.revision)throw changed();
      return;
    }
    if(!prior)return value;
    if(key.startsWith('p:')){
      // The only update allowed on a duplicate is rejoining the current
      // collection when that exact photograph is active in the backup.
      if(prior.src!==value.src||prior.bird!==value.bird||prior.time!==value.time)throw changed();
      return {...prior,collection:belongs(prior)?round.id:value.collection};
    }
    if(key.startsWith('j:')&&belongs(prior)&&prior.score>=value.score)return prior;
    if(key===sitesKey&&belongs(prior)){
      for(const field of siteFields)
        value[field]=[...new Set([...(prior[field]??[]),...(value[field]??[])])];
    }
    return value;
  }

  async function commitImport(batch,fromPeer=false){
    if(batch.generation!==generation)throw changed();
    if(!db&&!local)throw new Error('本地存储不可用，无法持久恢复。');
    const writes=new Map([[sitesKey,{collection:round.id,...batch.sites}]]);
    for(const p of batch.journal)writes.set('j:'+p.bird,p);
    for(const p of batch.photos)writes.set('p:'+p.id,p);
    // The receipt must commit with the photos, even if space runs out.
    // It survives a later 'forget' so old progress won't light up again.
    if(fromPeer)writes.set(mergeKey,{done:true});
    if(db){
      let conflict;
      const fallback=new Map();
      // A second tab may have saved to localStorage while this tab was
      // previewing. Migrate only the exact values included in this commit.
      if(local){
        try{
          const current=local.getItem(prefix+roundKey);
          reconcile(roundKey,null,current&&JSON.parse(current));
          for(const [key,value] of writes){
            const previous=local.getItem(prefix+key);
            if(!previous)continue;
            writes.set(key,reconcile(key,value,JSON.parse(previous)));
            fallback.set(key,previous);
          }
        }catch{throw changed()}
      }
      try{
        await transaction(db,'readwrite',store=>{
          function fail(err){conflict=err;store.transaction.abort()}
          function check(key,value){
            store.get(key).onsuccess=e=>{
              try{
                const item=reconcile(key,value,e.target.result);
                if(!item)return;
                writes.set(key,item);store.put(item,key);
                if(key.startsWith('p:'))store.put(previewOf(item),'i:'+item.id);
              }catch(err){fail(err)}
            };
          }
          check(roundKey);
          // Keep a single atomic transaction, but limit outstanding original
          // images so that large albums don't all get cloned at once.
          const originals=[];
          for(const [key,value] of writes){
            if(key.startsWith('p:')&&!photos.has(value.id))originals.push([key,value]);
            else check(key,value);
          }
          let at=0;
          function enqueue(){
            let bytes=0,request;
            try{
              while(at<originals.length&&bytes<4*1024*1024){
                const [key,value]=originals[at++];
                request=store.add(value,key);
                store.put(previewOf(value),'i:'+value.id);
                bytes+=value.src.length;
              }
              if(at<originals.length)request.onsuccess=enqueue;
            }catch(err){fail(err)}
          }
          enqueue();
        });
      }catch(err){
        if(conflict?.message===changed().message)throw conflict;
        if(err?.name==='ConstraintError')throw changed();
        throw new Error('未能写入备份，请检查本机剩余空间。原存档未改动。');
      }
      try{
        for(const [key,previous] of fallback){
          if(local.getItem(prefix+key)===previous)local.removeItem(prefix+key);
        }
      }catch{}
    }else{
      // localStorage has no transactions. Keep prior strings until every
      // write succeeds and unwind in reverse order on any quota failure.
      const undo=[];
      try{
        const current=local.getItem(prefix+roundKey);
        reconcile(roundKey,null,current&&JSON.parse(current));
        for(const [key,value] of writes){
          const k=prefix+key,prior=local.getItem(k);
          const item=reconcile(key,value,prior&&JSON.parse(prior));
          local.setItem(k,JSON.stringify(item));
          undo.push([k,prior]);writes.set(key,item);
        }
      }catch(err){
        for(const [key,prior] of undo.reverse()){
          if(prior===null)local.removeItem(key);
          else local.setItem(key,prior);
        }
        if(err?.message===changed().message)throw err;
        throw new Error('本机空间不足，恢复已取消。可尝试仅导入图鉴备份。');
      }
    }
    if(fromPeer)merged=true;
    for(const [key,item] of writes)remember(key,db&&key.startsWith('p:')?previewOf(item):item);
    generation++;
  }

  let pending = init();
  function queue(operation) {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  }
  window.BirdAlbum = {
    get collection(){return round.id},
    get localSpecies(){return best.size},
    get localJournalBytes(){
      let size=0;
      for(const record of best.values())size+=(record.thumb?.length||0)+380;
      return size;
    },
    belongs,
    importedSites:()=>belongs(importedSites)?importedSites:null,
    snapshot:full=>queue(()=>snapshot(full)),
    original:id=>queue(()=>original(id)),
    directory:()=>queue(directory),
    record:id=>queue(()=>best.has(id)?{...best.get(id)}:null),
    previousAlbum:()=>queue(()=>previousAlbum()),
    guestSummary:()=>previousAlbum(true,true),
    guestAlbum:()=>queue(()=>previousAlbum(true)),
    mergePrevious:batch=>queue(()=>commitImport(batch,true)),
    commitImport:batch=>queue(()=>commitImport(batch)),
    forget: () => queue(() => changeCollection()),
    restore: saved => queue(() => changeCollection(saved)),
    mode: () => queue(() => storage),
    put: photo => queue(() => put({ ...photo })),
    remove: id => queue(() => remove(id)),
    list: () => queue(() => hydrate(directory())),
    journal: () => queue(() => Object.fromEntries(Array.from(best, ([id, p]) => [id, { ...p }])))
  };
})();
