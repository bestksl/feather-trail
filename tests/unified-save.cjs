// node tests/isolated.cjs tests/unified-save.cjs
// An empty profile, an ephemeral loopback origin and two genuine legacy databases.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('../preview/server.cjs');

async function seed(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=36;canvas.height=24;
  const root=1700000000000,ai=root+500;
  function entry(collection,n,bird,place,score){
    ctx.fillStyle='hsl('+n*55+' 70% 50%)';ctx.fillRect(0,0,36,24);
    const time=ai+n,thumb=canvas.toDataURL('image/jpeg');
    return {collection,id:String(time),bird,place,time,score,thumb,mm:400,iso:800,speed:'1/1250',
      fstop:'F6.3',sharp:score-55,compose:30,size:25,season:1};
  }
  async function save(name,collection,rows){
    await new Promise((resolve,reject)=>{
      const req=indexedDB.open(name,1);
      req.onupgradeneeded=()=>req.result.createObjectStore('album');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('album','readwrite'),os=tx.objectStore('album');
        os.put({id:collection,revision:collection},'!collection');
        for(const [key,value] of rows)os.put(value,key);
        tx.oncomplete=()=>{db.close();resolve()};
        tx.onabort=()=>{db.close();reject(tx.error)};
      };
    });
  }
  const shot=e=>['p:'+e.id,{...e,src:e.thumb}];
  const journal=e=>['j:'+e.bird,e];
  const same=entry(root,1,18,4,80),solo=entry(root,2,0,3,88),peer=entry(ai,3,19,4,91);
  // !sites carries progress for journal-only birds after their photos were deleted.
  await save('xunyu-v1',root,[
    shot(same),journal(same),shot(solo),journal(solo),journal(entry(root,4,6,3,87)),
    ['!sites',{collection:root,lake:[6],mountain:[]}]
  ]);
  const archive=entry(0,5,15,2,98);
  await save('xunyu-peer-preview-v1',ai,[
    shot({...same,collection:ai}),journal(entry(ai,6,18,4,97)),shot(peer),journal(peer),
    journal(entry(ai,7,27,5,94)),['!sites',{collection:ai,lake:[],mountain:[27]}],
    shot(archive),journal(archive)
  ]);
  localStorage.setItem('xy:volume','off');
  localStorage.setItem('xy-peer-preview:volume','on');
  localStorage.setItem('xy-peer-preview:playerSkin','mist');
  localStorage.setItem('untouched','OK');
  return [same,solo,peer,archive].map(e=>e.thumb);
}

async function inspect(){
  const scores=j=>Object.fromEntries(Object.entries(j).map(([key,e])=>[key,e.score]));
  const ids=values=>[...values].sort((a,b)=>a-b);
  const rows=await BirdAlbum.list(),lit=await BirdAlbum.journal();
  // Check the durable root store as well as the view loaded into the current tab.
  const stored=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('xunyu-v1',1);
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('album','readonly');
      const shots=tx.objectStore('album').getAll(IDBKeyRange.bound('p:','p;',false,true));
      tx.oncomplete=()=>{db.close();resolve(shots.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
  return {
    mode:await BirdAlbum.mode(),journal:scores(lit),shown:scores(journal),
    birds:ids(rows.map(p=>p.bird)),active:ids(rows.filter(p=>BirdAlbum.belongs(p)).map(p=>p.bird)),
    files:rows.map(p=>p.src),saved:stored.map(p=>p.src),lake:ids(lakeRecords),mountain:ids(mountainRecords),
    volume:localStorage.getItem('xy:volume'),unrelated:localStorage.getItem('untouched')
  };
}

(async()=>{
  const server=createServer(),browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true});
  try{
    await new Promise(resolve=>server.listen(0,resolve));
    const origin='http://127.0.0.1:'+server.address().port,errors=[];
    const ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block',reducedMotion:'reduce'});
    await ctx.route('**/*',route=>{
      const r=route.request();
      if(r.method()==='GET'&&new URL(r.url()).origin===origin)return route.continue();
      errors.push(r.url());return route.abort();
    });
    await ctx.routeWebSocket('**/*',ws=>{errors.push('WebSocket');ws.close()});
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(18000);
    await p.goto(origin+'/files.js');
    const originals=(await p.evaluate(seed)).sort();
    const expected={0:88,6:87,18:97,19:91,27:94};
    async function check(forgotten=false){
      await p.waitForSelector('#forget:enabled');
      const state=await p.evaluate(inspect);
      assert.equal(state.mode,'indexedDB');
      assert.deepEqual(state.journal,forgotten?{}:expected);
      assert.deepEqual(state.shown,state.journal);
      assert.deepEqual(state.birds,[0,15,18,19]);
      assert.deepEqual(state.active,forgotten?[]:[0,18,19]);
      assert.deepEqual(state.files.sort(),originals);
      assert.deepEqual(state.saved.sort(),originals);
      assert.deepEqual(state.lake,forgotten?[]:[0,6]);
      assert.deepEqual(state.mountain,forgotten?[]:[18,19,27]);
      assert.equal(state.volume,'off');assert.equal(state.unrelated,'OK');
      await p.click('#setupTeam');await p.click('#skinPick');
      assert.equal(await p.getAttribute('[data-skin][aria-pressed="true"]','data-skin'),'mist');
      await p.click('#skinDone');await p.click('#peerDone');
    }
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await check();
    await p.reload({waitUntil:'domcontentloaded'});
    await check();
    await p.click('#forget');await p.waitForSelector('#undoForget:enabled');
    await p.reload({waitUntil:'domcontentloaded'});
    await check(true);
    assert.deepEqual(errors,[]);
    console.log('PASS unified root: original JPEGs, deduplication, best scores, both site histories, archived shots, skin, reload and forget');
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(e=>{console.error(e);process.exitCode=1});
