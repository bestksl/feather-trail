// node tests/isolated.cjs tests/patrol-field.cjs [--online|--offline] [--compact|--portrait] [--ride] [--full] [--together] [--storage] [--camera|--trips]
// Only local assets are served. The short path checks the UI at actual stations
// after relocating to verified pins. --ride traverses real routes.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const on=flag=>process.argv.includes('--'+flag);
const dir=path.resolve(__dirname,on('online')?'../dist/online':'../web');
const build=on('online')?'&v='+require(dir+'/version.json').build:'';
const viewport=on('portrait')?{width:390,height:844}:on('compact')?{width:568,height:320}:{width:844,height:390};
const base='https://wild.test',save='xy:wing-patrol-v1';
const url=on('offline')?require('node:url').pathToFileURL(path.join(__dirname,'../旷野之翼.html')).href:base+'/';
async function test(existing){
  // In a marathon keep the actual account, journal and photos collected by
  // rescue-field. Never seed rewards, edit missions, or reset the collection.
  const shots=process.env.XY_RESCUE_SHOTS&&path.join(process.env.XY_RESCUE_SHOTS,existing?'assignments':'');
  if(shots)fs.mkdirSync(shots,{recursive:true});
  const browser=existing?null:await chromium.launch({headless:true});
  const ctx=existing?.context()||await browser.newContext({viewport,hasTouch:true,isMobile:true,offline:on('offline'),serviceWorkers:'block'});
  const p=existing||await ctx.newPage(),errors=[];
  await p.addInitScript(()=>{
    let seed=7103;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    localStorage.setItem('xy:activityOff','1');
  });
  p.on('pageerror',e=>{errors.push(e.stack);console.log('error',e.stack)});
  p.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|CONTEXT_LOST|GL_INVALID/.test(m.text()))errors.push(m.text().slice(-450))});
  if(!existing)await p.routeWebSocket('**/*',ws=>ws.close());
  let downloads=0;
  if(!existing&&!on('offline'))await p.route('**/*',async route=>{
    const u=new URL(route.request().url()),file=u.pathname;
    if(u.origin!==base)return route.abort();
    if(file==='/boot-rescue.js')downloads++;
    if(file==='/api/me')return route.fulfill({json:{enabled:false}});
    if(file.startsWith('/api/'))return route.fulfill({status:204,body:''});
    const full=path.join(dir,file==='/'?'index.html':file);
    if(!full.startsWith(dir+path.sep)||!fs.existsSync(full))return route.fulfill({status:404,body:''});
    return route.fulfill({path:full});
  });
  p.setDefaultTimeout(12000);
  const wait=ms=>p.waitForTimeout(ms);
  const tap=async selector=>{await p.tap(selector);await wait(100)};
  const state=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),save);
  const open=()=>tap('#rescueOpen');
  const close=()=>tap('#close');
  const exists=sel=>p.locator(sel).isVisible();
  const waitScene=i=>p.waitForFunction(i=>window.XY_ENTERED&&ready&&!dialog.open&&cam.place===i,i,{timeout:90000});
  async function record(name){
    await wait(220);
    if(shots)await p.screenshot({path:path.join(shots,name+'.jpg'),quality:92});
    const dims=await p.evaluate(()=>{
      const node=$('panel'),b=dialog.getBoundingClientRect();
      return [node.scrollWidth-node.clientWidth,node.scrollHeight-node.clientHeight,b.left,b.top,innerWidth-b.right,innerHeight-b.bottom];
    });
    console.log('layout',name,dims.map(Math.floor));
    assert.ok(dims[0]<=1&&dims.slice(2).every(n=>n>=-1),name+' overflow '+dims);
  }
  async function select(group,id){
    await tap('[data-section="'+group+'"]');await tap('[data-assignment="'+id+'"]');
    await tap('#taskAccept');
    assert.equal((await state()).active,id);
  }
  async function list(){
    if(await exists('#patrolList'))await tap('#patrolList');
    else if(!await exists('[data-section]'))await tap('#back');
    await p.waitForSelector('[data-section]');
  }
  async function storage(){
    assert.ok(!on('offline'));
    const peer=await ctx.newPage();
    await peer.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<title>Other tab</title>'}));
    await peer.goto(base+'/other-window');await p.bringToFront();
    async function replace(v){
      await peer.evaluate(([key,next])=>{
        if(next===null)localStorage.removeItem(key);
        else localStorage.setItem(key,JSON.stringify(next));
      },[save,v]);
      await wait(150);
    }
    await select(0,'bank');await tap('#taskWork');await pick('bottle');
    const old=await p.locator('[data-pick=can]').elementHandle();
    const future={version:900,rows:{},active:'new-task'};
    await replace(future);
    await p.waitForFunction(()=>!dialog.open);
    await old.evaluate(b=>b.click());
    assert.deepEqual(await state(),future,'stale task cannot rewrite another tab');
    await open();await list();await selectWithoutWrite();
    assert.match(await p.innerText('#storyHint'),/原记录|旧档/);
    assert.deepEqual(await state(),future,'do not overwrite unknown schema');
    await replace(null);await open();await list();
    await p.evaluate(k=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(key===k)throw new DOMException('full','QuotaExceededError');
        return write.call(this,key,value);
      };
      window.restorePatrol=()=>{Storage.prototype.setItem=write};
    },save);
    await selectWithoutWrite();
    assert.equal(await state(),null);
    assert.match(await p.innerText('#storyHint'),/无法保存/);
    await p.evaluate(()=>{window.restorePatrol();delete window.restorePatrol});
    await tap('#taskPause');
    assert.equal((await state()).active,null);
    await list();await replace(null);await peer.close();
    await open();await list();
    console.log('PASS patrol storage quota, future version, stale second tab, restore');
    async function selectWithoutWrite(){
      await tap('[data-section="0"]');await tap('[data-assignment=bank]');await tap('#taskAccept');
    }
  }
  async function mark(site,station){
    if(await exists('#taskTravel')){
      await tap('#taskTravel');await waitScene(site);await wait(500);await open();
    }
    if(await exists('#taskRoute')){
      await tap('#taskRoute');
      const pin=await p.evaluate(()=>{
        const g=Waypoint.goal;
        return g&&[g.name,World.clear(g.x,g.z)];
      });
      assert.ok(pin?.[1],'walkable navigation pin '+JSON.stringify(pin));
      assert.equal(pin[0],station);
      if(on('ride')){
        await tap('#navAuto');
        await p.waitForFunction(()=>!Waypoint.goal&&!Waypoint.planning&&!FieldDrive.cruise,null,{timeout:190000});
        if(await p.evaluate(()=>!!cam.ride))await tap('#tripWalk');
      }else await p.evaluate(()=>{
        const g=Waypoint.goal;
        spawnPhotoView({...g,yaw:g.yaw??0,pitch:g.pitch??0});World.project();
      });
      await wait(500);await open();
    }
    console.log('at',station,(await p.locator('#storyHint').innerText()).slice(0,48));
    assert.ok(await exists('#taskWork')||await exists('#taskPlay')||await exists('#taskFerry'));
  }
  const pick=i=>tap('[data-pick="'+i+'"]');
  const completed=async id=>{
    const s=await state();
    assert.equal(s.active,null);assert.ok(s.rows[id].done>0);
    assert.ok(await exists('#wearPin'));
  };
  async function go(){
    await p.goto(url+'?map=beiyanhu&season=summer'+build,{waitUntil:'domcontentloaded'});
    await waitScene(8);
  }
  try{
    await go();
    assert.equal(downloads,0);
    await open();await p.waitForSelector('#patrolList');
    if(on('online')&&!existing)assert.equal(downloads,1);
    await record('01-story');
    await tap('#patrolMedals');
    assert.equal(await p.locator('[data-medal]').count(),18);
    assert.equal(await p.locator('button.lit[data-medal]').count(),existing?5:0);
    await record('02-cabinet');
    await tap('[data-medal=warden]');assert.equal(await exists('#wearPin'),false);
    await tap('#back');await tap('#awardTasks');
    await record('03-board');
    if(existing)assert.deepEqual((await state()).rows,{});
    else assert.equal(await state(),null);
    if(!existing&&on('storage'))await storage();
    if(on('trips')||on('camera')){
      const test=on('trips')?'./patrol-trips.cjs':'./patrol-camera.cjs';
      await require(test)({p,tap,open,close,select,record,mark,completed,state,wait,save,url,build,waitScene});
      assert.deepEqual(errors,[]);return;
    }
    if(on('together')){
      await tap('#back');await tap('#storyAct');
      await tap('#patrolList');
    }
    await select(0,'bank');await mark(8,'望蜀台');
    await record('04-detail');
    await close();await wait(480);
    assert.ok(await p.evaluate(()=>RescueScene.dispatched&&RescueScene.person.person.name==='林溪'));
    await open();await tap('#taskWork');
    await record('05-shore');await pick('shell');
    assert.match(await p.innerText('#workHint'),/螺壳/);
    await pick('can');assert.equal((await state()).rows.bank,undefined);
    await pick('bottle');await completed('bank');
    await tap('#wearPin');await record('06-award');
    assert.equal((await state()).pin,'bank');
    await close();await go();
    await p.waitForFunction(()=>$('rescueOpen').dataset.worn==='bank');
    await open();await tap('#patrolMedals');await record('07-worn');
    assert.equal(await p.locator('[data-medal=bank]').getAttribute('aria-pressed'),'true');
    await tap('#awardTasks');await select(0,'pane');await mark(8,'观鸟小屋');
    if(on('together')){
      await close();await wait(470);
      assert.ok(await p.evaluate(()=>RescueScene.dispatched&&RescueScene.person.person.name==='夏禾'));
      await open();
    }
    await tap('#taskWork');await pick(1);
    assert.match(await p.innerText('#workHint'),/左窗/);
    await pick(0);await record('08-pane');await close();
    assert.equal((await state()).rows.pane.n,1);
    await open();await tap('#back');await select(1,'trio');await tap('#back');
    await select(0,'pane');await tap('#taskWork');await pick(1);await pick(2);await completed('pane');
    await tap('#seeTask');
    if(existing||on('full')){
      await select(0,'line');await mark(7,'听瀑滩');await tap('#taskWork');await record('09-line');
      await pick(1);assert.match(await p.innerText('#workHint'),/交叉/);
      await pick(2);assert.equal((await state()).rows.line.n,1);
      await mark(7,'白鹭洲');await tap('#taskWork');await pick(0);await completed('line');await tap('#seeTask');
      await select(0,'path');await mark(2,'风车花田');await tap('#taskWork');await record('10-path');
      await pick(1);assert.match(await p.innerText('#workHint'),/草窝/);
      await pick(2);await completed('path');await tap('#seeTask');
      await select(2,'quiet');await mark(3,'湖畔长椅');await tap('#taskPlay');
      await wait(720);await open();await wait(800);
      assert.equal((await state()).rows.quiet,undefined);
      await close();
      await p.waitForFunction(k=>!!JSON.parse(localStorage.getItem(k))?.rows.quiet?.done,save,{timeout:65000});
      await open();await completed('quiet');await tap('#seeTask');
    }
    await tap('[data-section="1"]');await record('11-survey');
    await tap('[data-section="2"]');await record('12-travel');
    await select(2,'green');await tap('#taskPlay');
    await p.evaluate(()=>{
      // Replay real movement events through the public bridge. A giant
      // teleport and an ordinary refresh must not grant any metres.
      Rescue.motion(.02,2150);
    });
    assert.equal((await state()).rows.green,undefined);
    await open();await tap('#taskPause');
    assert.equal((await state()).active,null);
    await close();
    if(on('together')){
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem(FieldAccount.key(Rescue.slot))).phase),'observe');
    }
    if(existing){
      const suite={p,tap,open,close,select,record,mark,completed,state,wait,save,url,build,waitScene};
      await go();await open();await tap('#patrolList');
      await require('./patrol-trips.cjs')(suite);
      await tap('#seeTask');
      await require('./patrol-camera.cjs')({...suite,finale:true});
      await tap('#wearPin');
      assert.equal((await state()).pin,'warden');
      await record('17-guardian');await tap('#back');
      assert.equal(await p.locator('[data-medal].lit').count(),18);
      assert.equal(await p.getAttribute('[data-medal=warden]','aria-pressed'),'true');
      await record('18-all');
      await close();await go();await open();
      assert.equal(await p.evaluate(()=>PatrolBoard.title),'山湖守护者');
      assert.ok(Object.values((await state()).rows).every(row=>!!row.done));
      await tap('#storyCard');await p.locator('#cardSave:enabled').waitFor();
      await record('19-guardian-card');
      console.log('PASS 20 assignments together, final 18/18 earned, equipped and reloaded on the same save');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS patrol board, field stations, medals, navigation and restore',Object.keys((await state()).rows));
  }catch(e){
    console.log('diagnostic',await p.evaluate(()=>[cam.place,document.querySelector('#panel')?.innerText?.slice(-380),$('rescueOpen')?.outerHTML.slice(0,160)]).catch(()=>null));
    if(shots)await p.screenshot({path:path.join(shots,'error.jpg'),quality:90}).catch(()=>{});
    throw e;
  }finally{if(browser)await browser.close()}
}
module.exports=test;
if(path.resolve(process.argv[1])===__filename)test().catch(e=>{console.error(e);process.exitCode=1});
