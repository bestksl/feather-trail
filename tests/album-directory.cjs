// Reopen legacy IndexedDB data on an isolated origin, never a player's album.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(__dirname,'../web/album.js'),'utf8');
const src='data:image/jpeg;base64,'+fs.readFileSync(path.join(__dirname,'../docs/screenshots/kingfisher-flight.jpg')).toString('base64');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL});
  try{
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
    await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>album</title>'}));
    await page.goto('https://album.invalid/');
    await page.evaluate(async src=>{
      const db=await new Promise(resolve=>{
        const req=indexedDB.open('xunyu-v1',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('album');
        req.onsuccess=()=>resolve(req.result);
      });
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('album','readwrite'),store=tx.objectStore('album');
        tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
        for(let i=0;i<400;i++){
          const id=String(1700000000000+i);
          store.put({id,time:Number(id),score:1+Math.floor(i/40),bird:i%40,thumb:src.slice(0,12288),src},'p:'+id);
        }
      });
      db.close();
    },src);
    async function open(){
      await page.reload();
      await page.addScriptTag({content:'window.started=performance.now();\n'+source});
      return page.evaluate(async()=>{
        const rows=await BirdAlbum.directory(),journal=Object.values(await BirdAlbum.journal());
        return {time:performance.now()-started,n:rows.length,photos:rows.filter(p=>p.src).length,
          birds:journal.length,score:Math.min(...journal.map(p=>p.score))};
      });
    }
    const first=await open();
    assert.deepEqual({...first,time:0},{time:0,n:400,photos:0,birds:40,score:10});
    await page.waitForFunction(async()=>{
      const db=await new Promise(ok=>{const r=indexedDB.open('xunyu-v1');r.onsuccess=()=>ok(r.result)});
      const n=await new Promise(ok=>{const r=db.transaction('album').objectStore('album').count(IDBKeyRange.bound('i:','i;'));r.onsuccess=()=>ok(r.result)});
      db.close();return n===400;
    },null,{timeout:30000,polling:150});
    const warm=[];
    for(let i=0;i<5;i++){
      const r=await open();
      assert.deepEqual({...r,time:0},{...first,time:0});
      warm.push(r.time);
    }
    const restored=await page.evaluate(async src=>{
      const db=BirdAlbum,rows=await db.directory();
      for(const p of rows)if(p.srcLength!==src.length||(await db.original(p.id)).src!==src)return false;
      const last=rows[0];
      await db.remove(last.id);
      if(await db.original(last.id))return false;
      const extra={...last,id:'1700000000400',time:1700000000400,score:22,src};
      return db.put(extra);
    },src);
    assert.ok(restored);
    const final=await open();
    assert.equal(final.n,400);assert.equal(final.photos,0);
    assert.deepEqual(await page.evaluate(async()=>[(await BirdAlbum.record(39)).score,await BirdAlbum.original('1700000000399')]),[22,null]);
    console.log('PASS 400/400 originals, 40 species, best scores, migration, delete, save, reopen',{firstMs:first.time,medianMs:warm.sort((a,b)=>a-b)[2]});
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
