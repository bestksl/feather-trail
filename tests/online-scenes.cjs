// Run after build:online through tests/isolated.cjs. No external traffic.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'../dist/online'),{build}=require(base+'/version.json');
(async()=>{
  // Fresh island visits don't load the mountain bundle. Both need these materials.
  const world=fs.readFileSync(path.join(base,'boot-world.js'),'utf8');
  assert.match(world,/\bconst Patina\s*=/);
  assert.match(world,/\bfunction groundLitter\s*\(/);
  const browser=await chromium.launch();
  try{
    const sites=['woods','orchard','niujiao','autumn','shushan','night','laoshan','hengpaitou'];
    for(const [id,site] of sites.entries()){
      const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'});
      const errors=[],parts=[],pings=[],plates=[];
      p.on('pageerror',e=>errors.push(e.message));
      // WebGL compilation failures can leave just one material black while
      // the map still loads, player input works and no pageerror fires.
      p.on('console',m=>{
        if(/Shader Error|VALIDATE_STATUS|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(-600));
      });
      await p.route('**/*',r=>{
        const q=r.request(),url=new URL(q.url()),f=url.pathname;
        if(url.origin!=='https://wild.test')return r.abort();
        if(f==='/assets/18.webp')plates.push(f);
        if(f==='/api/me')return site==='shushan'?r.fulfill({status:503,json:{error:'busy'}}):
          r.fulfill({json:{enabled:true,user:null,birds:[]}});
        if(f==='/api/activity'){
          pings.push(q.headers());
          return r.fulfill({status:204,body:''});
        }
        if(f.startsWith('/api/'))return r.fulfill({json:{enabled:true}});
        if(f==='/web-update.js'){
          const js=fs.readFileSync(base+f,'utf8').replace('navigator.webdriver||','');
          return r.fulfill({contentType:'text/javascript',body:js});
        }
        if(['/boot-mountain.js','/boot-island.js','/heng.js'].includes(f))parts.push(f);
        return r.fulfill({path:path.join(base,f==='/'?'index.html':f)});
      });
      await p.goto('https://wild.test/?map='+site+'&season=summer&v='+build,{waitUntil:'domcontentloaded'});
      if(site==='shushan')await p.tap('#continueGuest');
      await p.waitForFunction(()=>window.XY_ENTERED&&ready&&!dialog.open).catch(e=>{
        if(errors.length)throw Error(site+' failed to load: '+errors.join(', '));
        throw e;
      });
      assert.equal(await p.evaluate(()=>cam.place),id);
      const expected=[];
      if([4,5,7].includes(id))expected.push('/boot-mountain.js');
      if(id===6)expected.push('/boot-island.js');
      if(id===2||id===7)expected.push('/heng.js');
      assert.deepEqual(parts.sort(),expected);
      assert.ok(pings.every(h=>h['x-activity-mode']==='progress'));
      if(site==='shushan')assert.equal(plates.length,0);
      await p.tap('#af');
      await p.waitForFunction(()=>hold&&!travel);
      if(site==='shushan'){
        await p.tap('#shutter');
        await p.waitForFunction(()=>photos.length);
        await p.waitForTimeout(3500);
        assert.ok(pings.some(h=>h['x-activity-mode']==='local'));
        assert.equal(pings.reduce((bits,h)=>bits|Number(h['x-flow']),0),63);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',site,parts,site==='shushan'?'local guest first photo':'');
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
