// node tests/backup.cjs — isolated browser profiles, no external site or server.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {crc32}=require('node:zlib');
const {chromium}=require('playwright');
const source=file=>fs.readFileSync(path.join(__dirname,'..','web',file),'utf8');
const shell=`<!doctype html><meta charset="utf-8"><input type=file>
<script>${source('album.js')}</script><script>${source('backup.js')}</script>
<script>
const db=BirdAlbum,birds=Array(330),habitats=Array(7),lakeRecords=new Set(),mountainRecords=new Set(),islandRecords=new Set();
let photos=[],journal={};
function persistSites(){} // Force site recovery from the same transaction as the journal.
async function sync(){journal=await db.journal();photos=await db.list();Backup.restoreSites()}
async function add(bird,place,score,n=bird,color='#087800',guest=false){
  const c=document.createElement('canvas');c.width=32;c.height=24;
  const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,32,24);
  const time=1700000000000+n,src=c.toDataURL('image/jpeg');
  await db.put({id:String(time),bird,place,score,time,src,thumb:src,
    body:'nikon',optic:'640',mm:600,iso:500,fstop:'F4',speed:'1/1250',
    sharp:score-55,compose:30,size:25,season:place===6?null:1,guest,note:'稳稳跟拍，眼睛清晰。'});
  if(!guest&&place===3)lakeRecords.add(bird);
  if(!guest&&(place===4||place===5))mountainRecords.add(bird);
  if(!guest&&place===6)islandRecords.add(bird);
  await sync();
}
async function reset(){const previous=await db.forget();lakeRecords.clear();mountainRecords.clear();islandRecords.clear();await sync();return previous}
window.ready=sync();
</script>`;

async function open(browser,mode='indexedDB'){
  const ctx=await browser.newContext({acceptDownloads:true,serviceWorkers:'block',offline:true});
  if(mode==='localStorage')await ctx.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
  if(mode==='none')await ctx.addInitScript(()=>{
    for(const key of ['indexedDB','localStorage'])Object.defineProperty(window,key,{get(){throw new Error('blocked')}});
  });
  await ctx.route('**/*',route=>route.request().url()==='https://xunyu.test/'?
    route.fulfill({contentType:'text/html',body:shell}):route.abort());
  const p=await ctx.newPage();
  p.on('pageerror',error=>{throw error});
  await p.goto('https://xunyu.test/');
  await p.evaluate(()=>ready);
  assert.equal(await p.evaluate(()=>db.mode()),mode==='none'?'memory':mode);
  return p;
}
async function exportBackup(p,full){
  const [download,details]=await Promise.all([
    p.waitForEvent('download'),p.evaluate(flag=>Backup.exportFile(flag),full)
  ]);
  const bytes=fs.readFileSync(await download.path());
  assert.equal(details.size,bytes.length);
  assert.equal(details.name,download.suggestedFilename());
  const json=JSON.parse(bytes);
  assert.equal(json.full,full);
  assert.equal(details.species,json.journal.length);
  assert.equal(details.photos,json.photos.length);
  return bytes;
}
async function preview(p,buffer){
  await p.locator('input').setInputFiles({name:'寻羽.json',mimeType:'application/json',buffer});
  return p.evaluate(async()=>window.plan=await Backup.preview(document.querySelector('input').files[0]));
}
const restore=p=>p.evaluate(()=>Backup.restore(window.plan));
const status=p=>p.evaluate(()=>({
  scores:Object.fromEntries(Object.entries(journal).map(([key,p])=>[key,p.score])),
  photos:photos.length,archived:photos.filter(p=>!db.belongs(p)).length,
  lake:[...lakeRecords].sort(),mountain:[...mountainRecords].sort(),island:[...islandRecords].sort()
}));
const empty={scores:{},photos:0,archived:0,lake:[],mountain:[],island:[]};
const expected={scores:{'18':98,'228':84,'329':91},photos:4,archived:1,lake:[228],mountain:[18],island:[]};
const reload=async p=>{await p.reload();await p.evaluate(()=>ready)};
function modify(bytes,fn){
  // Recalculate CRC to ensure untrusted input is validated even when intact.
  const data=fn(bytes.toString().split('],"crc32":')[0]);
  return Buffer.from(data+'],"crc32":"'+crc32(data).toString(16).padStart(8,'0')+'"}\n');
}

async function roundTrip(browser,mode,full,light){
  const p=await open(browser,mode);
  const details=await preview(p,light);
  assert.equal(details.newSpecies,3);assert.equal(details.photos,0);
  assert.deepEqual(await status(p),empty);
  await restore(p);await reload(p);
  assert.deepEqual(await status(p),{...expected,photos:0,archived:0});
  const plan=await preview(p,full);
  assert.equal(plan.newSpecies,0);assert.equal(plan.newPhotos,4);assert.equal(plan.archived,1);
  await restore(p);await reload(p);
  assert.deepEqual(await status(p),expected);
  const again=await preview(p,full);
  assert.equal(again.newPhotos+again.newSpecies+again.improved,0);
  await restore(p);
  await p.evaluate(async()=>{window.old=await reset()});
  assert.deepEqual(await status(p),{...empty,photos:4,archived:4});
  await p.evaluate(async()=>{await db.restore(old);await sync()});
  await reload(p);assert.deepEqual(await status(p),expected);
  await p.evaluate(()=>reset());
  await reload(p);assert.deepEqual(await status(p),{...empty,photos:4,archived:4});
  await preview(p,full);await restore(p);await reload(p);
  assert.deepEqual(await status(p),expected);
  // Import after another shot must require a new preview.
  await preview(p,full);await p.evaluate(()=>add(200,1,99));
  await assert.rejects(()=>restore(p),/变化/);assert.equal((await status(p)).scores[200],99);
  await p.context().close();
}

async function conflict(browser,full){
  const p=await open(browser);
  await p.evaluate(async()=>{
    await add(228,3,100,228,'#001234'); // ID collision and better local score.
    await add(18,4,60,16); // Lower local best.
    await add(16,2,90,1500);
    localStorage.setItem('xy:body','sony');
  });
  const before=await p.evaluate(()=>photos.map(p=>[p.id,p.src]));
  const summary=await preview(p,full);
  assert.equal(summary.improved,1);assert.equal(summary.newSpecies,1);assert.equal(summary.newPhotos,4);
  await restore(p);await reload(p);
  assert.deepEqual(await status(p),{...expected,photos:7,scores:{...expected.scores,228:100,16:90}});
  assert.ok(await p.evaluate(list=>list.every(([id,src])=>photos.some(p=>p.id===id&&p.src===src)),before));
  assert.equal(await p.evaluate(()=>localStorage.getItem('xy:body')),'sony');
  assert.equal((await preview(p,full)).newPhotos,0);
  await restore(p);assert.equal((await status(p)).photos,7);
  const merged=await exportBackup(p,true);
  await p.context().close();
  const original=await open(browser);
  await preview(original,full);await restore(original);
  assert.equal((await preview(original,merged)).newPhotos,3);
  await restore(original);await reload(original);
  assert.equal((await status(original)).photos,7);
  assert.ok(await original.evaluate(()=>photos.find(p=>p.id===journal[228].id)?.score===100));
  await original.context().close();
}

async function island(browser,mode,old){
  const p=await open(browser,mode);
  // Earlier v1 backups and IndexedDB records had no island field.
  const original=modify(old,s=>s.replace(',"island":[]',''));
  assert.equal(JSON.parse(original).sites.island,undefined);
  await preview(p,original);await restore(p);await reload(p);
  assert.deepEqual(await status(p),expected);
  await p.evaluate(async()=>{
    await add(18,6,71,37); // Island record, global high score stays in Shushan.
    await add(1,6,94,38);
    await add(3,6,88,39,'#443322',true); // Guest, no checklist entry.
  });
  await reload(p); // No localStorage markers: infer sites from active photos.
  const light=await exportBackup(p,false),full=await exportBackup(p,true);
  assert.deepEqual(JSON.parse(light).sites.island.sort(),[1,18]);
  assert.equal(JSON.parse(full).photos.find(p=>p.bird===1&&p.active).season,null);
  await p.context().close();
  const dest=await open(browser,mode);
  const combined={...expected,scores:{...expected.scores,1:94,3:88},island:[1,18]};
  await preview(dest,light);await restore(dest);await reload(dest);
  assert.deepEqual(await status(dest),{...combined,photos:0,archived:0});
  await preview(dest,full);await restore(dest);
  await preview(dest,original);await restore(dest);await reload(dest);
  assert.deepEqual(await status(dest),{...combined,photos:7});
  await dest.context().close();
}

async function failedExposure(browser){
  for(const key of ['p:','j:']){
    const p=await open(browser,'localStorage');
    await p.evaluate(()=>add(3,0,76));
    const before=await status(p);
    await p.evaluate(async key=>{
      const put=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k.startsWith('xunyu-v1:'+key))throw new DOMException('quota','QuotaExceededError');
        return put.call(this,k,v);
      };
      await add(3,0,98,42);
    },key);
    assert.equal(await p.evaluate(()=>db.mode()),'memory');
    assert.equal((await status(p)).photos,before.photos+1);
    await reload(p);
    assert.deepEqual(await status(p),before);
    await p.context().close();
  }
}

async function failures(browser,mode,full){
  const p=await open(browser,mode);
  if(mode!=='none'){
    await p.evaluate(()=>add(83,1,92));
    const before=await status(p);
    await preview(p,full);
    await p.evaluate(mode=>{
      let count=0;
      const prototype=mode==='indexedDB'?IDBObjectStore.prototype:Storage.prototype;
      const method=mode==='indexedDB'?'add':'setItem',original=prototype[method];
      prototype[method]=function(...args){
        if(++count===3)throw new DOMException('quota','QuotaExceededError');
        return original.apply(this,args);
      };
    },mode);
    await assert.rejects(()=>restore(p),/空间/);
    assert.deepEqual(await status(p),before);
    await reload(p);
    assert.deepEqual(await status(p),before);
  }else{
    await preview(p,full);await assert.rejects(()=>restore(p),/本地存储/);
    assert.deepEqual(await status(p),empty);
  }
  await p.context().close();
}

async function corrupt(browser,full){
  const p=await open(browser);
  for(const data of [Buffer.from('{}'),full.subarray(0,full.length-50),
    Buffer.from(full.toString().replace('稳稳','坏坏')),
    modify(full,s=>s.replace('"version":1','"version":99')),
    modify(full,s=>s.replace('"score":98','"score":102')),
    modify(full,s=>s.replace('"bird":18','"bird":330')),
    modify(full,s=>s.replace('"island":[]','"island":[18,18]')),
    modify(full,s=>s.replace('"island":[]','"island":[20]')),
    modify(full,s=>s.replace('"island":[]','"island":null')),
    modify(full,s=>s.replace('"place":4','"place":7')),
    modify(full,s=>s.replace('1/1250','<script>alert(1)</script>')),
    modify(full,s=>s.replace('data:image/jpeg','data:image/svg+xml')),
    modify(full,s=>s.replace('base64,/9j','base64,AAAA'))]){
    await assert.rejects(()=>preview(p,data));
    assert.deepEqual(await status(p),empty);
  }
  await p.context().close();
}

async function legacy(browser,full){
  const p=await open(browser);
  await p.evaluate(async()=>{
    // A photo from the first release, saved to the localStorage fallback,
    // with no camera body or collection marker and no separate journal row.
    await add(18,4,80);
    const {collection,body,optic,season,guest,...old}=photos[0];
    await db.remove(old.id);
    localStorage.setItem('xunyu-v1:p:'+old.id,JSON.stringify(old));
    await new Promise(resolve=>{
      const req=indexedDB.open('xunyu-v1',1);
      req.onsuccess=()=>{
        const tx=req.result.transaction('album','readwrite');
        tx.objectStore('album').delete('j:18');
        tx.oncomplete=()=>{req.result.close();resolve(true)};
      };
    });
  });
  await reload(p);
  const old=await exportBackup(p,true);
  assert.equal(JSON.parse(old).journal[0].score,80);
  const stats=await preview(p,full);
  assert.equal(stats.improved,1);
  await restore(p);await reload(p);
  assert.equal((await status(p)).scores[18],98);
  assert.equal((await status(p)).photos,5);
  assert.equal((await preview(p,old)).newPhotos,0);
  await p.context().close();
}

async function concurrent(browser,full){
  const p=await open(browser);
  const other=await p.context().newPage();
  await other.goto('https://xunyu.test/');await other.evaluate(()=>ready);
  await preview(p,full);
  await other.evaluate(()=>add(228,3,100,228,'#abc123'));
  await assert.rejects(()=>restore(p),/变化/);
  await reload(p);assert.equal((await status(p)).photos,1);
  assert.equal((await status(p)).scores[228],100);
  await preview(p,full);
  await other.evaluate(()=>reset());
  await assert.rejects(()=>restore(p),/变化/);
  await reload(p);
  assert.deepEqual(await status(p),{...empty,photos:1,archived:1});
  await p.context().close();
}

async function large(browser){
  const p=await open(browser);
  await p.evaluate(async()=>{
    function jpeg(w,h){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const g=c.getContext('2d'),image=g.createImageData(w,h);
      let seed=12345;
      for(let n=0;n<image.data.length;n++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        image.data[n]=n%4===3?255:seed>>>24;
      }
      g.putImageData(image,0,0);
      return c.toDataURL('image/jpeg',.85);
    }
    const src=jpeg(220,150),big=jpeg(1560,1170),thumb=jpeg(130,82);
    for(let bird=0;bird<330;bird++){
      const time=1700000000000+bird;
      await db.put({bird,place:3,id:String(time),time,score:95,sharp:40,compose:30,size:25,
        note:'一张清晰的追焦照片。',mm:400,iso:100,speed:'1/80',fstop:'F6.3',thumb,src:bird?src:big});
      lakeRecords.add(bird);
    }
    await sync();
  });
  const bytes=await exportBackup(p,true);
  assert.ok(bytes.length>16*1024*1024);
  await p.context().close();
  const dest=await open(browser);
  const start=Date.now(),info=await preview(dest,bytes);
  assert.equal(info.newSpecies,330);assert.equal(info.newPhotos,330);
  await restore(dest);await reload(dest);
  const imported=await status(dest);
  assert.equal(imported.photos,330);assert.equal(imported.lake.length,330);
  assert.equal(Object.keys(imported.scores).length,330);
  console.log('330 birds restored from '+(bytes.length/1048576).toFixed(1)+' MiB in '+(Date.now()-start)+' ms including upload and reload.');
  await dest.context().close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  try{
    const seed=await open(browser);
    await seed.evaluate(async()=>{
      await add(1,3,100);await reset();
      await add(18,4,98);await db.remove(String(1700000000018));
      await add(18,4,80,19);
      await add(228,3,84);await add(329,5,91,329,'#abc',true);
    });
    const full=await exportBackup(seed,true),light=await exportBackup(seed,false);
    assert.ok(light.length<full.length);await seed.context().close();
    for(const mode of ['indexedDB','localStorage']){
      await roundTrip(browser,mode,full,light);
      await failures(browser,mode,full);
      await island(browser,mode,full);
    }
    await failures(browser,'none',full);await failedExposure(browser);
    await conflict(browser,full);await corrupt(browser,full);
    await legacy(browser,full);await concurrent(browser,full);await large(browser);
    console.log('Backup round-trip, merge, collision, archive, rollback and malformed file tests passed.');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
