// XY_CAPTURE=work/real-shots node tests/isolated.cjs tests/live-shutter.cjs http://127.0.0.1:PORT
// Use an empty local game server and two clean, independent browser profiles.
// Advance walking between marked stops. Use mouse, F and Space for every actual exposure.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const base=new URL(process.argv[2]);
assert.ok(base.protocol==='http:'&&base.hostname==='127.0.0.1'&&base.port&&base.href===base.origin+'/',
  'Specify an empty local game server with an explicit port');
const out=process.env.XY_CAPTURE,names=['林间','青杉'],errors=[];
if(out)fs.mkdirSync(out,{recursive:true});
const image=(p,name)=>out?p.screenshot({path:path.join(out,'shutter-'+name+'.png')}):undefined;
async function client(browser,team){
  const ctx=await browser.newContext({viewport:{width:1366,height:768},deviceScaleFactor:1,
    reducedMotion:'reduce',serviceWorkers:'block'});
  await ctx.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===base.origin||u.protocol==='data:')return r.continue();
    errors.push('Unexpected URL '+u.origin);return r.abort();
  });
  await ctx.routeWebSocket(new RegExp('^wss?://(?!127\\.0\\.0\\.1:'+base.port+'/live(?:\\?|$))'),
    ws=>{errors.push('Unexpected socket '+ws.url());return ws.close()});
  const p=await ctx.newPage();
  p.setDefaultTimeout(40000);
  p.on('pageerror',err=>errors.push(err.message));
  p.on('console',e=>{if(/CONTEXT_LOST|GL_INVALID|Shader Error/.test(e.text()))errors.push(e.text().slice(0,160))});
  await p.goto(base.href,{waitUntil:'domcontentloaded'});
  if(process.env.XY_TEST_ACCOUNTS){
    const player=await p.evaluate(async name=>{
      const post=(path,body)=>fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());
      const join=await post('register',{login:'shot'+crypto.randomUUID().slice(0,16),password:crypto.randomUUID(),name});
      if(!join.user)throw Error(join.error);
      return post('profile',{uid:join.user.id,public:true});
    },names[team]);
    assert.equal(player.user.name,names[team]);
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForSelector('#accountOpen.signed');
    await p.click('#enterSite');await p.click('[data-play=team]');await p.click('#setupLive');
    assert.equal(await p.inputValue('#liveName'),names[team]);
    assert.equal(await p.locator('#liveName').isEditable(),false);
  }else{
    await p.click('#enterSite');await p.click('[data-play=team]');await p.click('#setupLive');await p.fill('#liveName',names[team]);
  }
  await p.click('[data-side="'+team+'"]');
  return p;
}
async function join(p,team){
  await p.click('#liveJoin');
  await p.waitForFunction(({team,name})=>typeof ready!=='undefined'&&ready&&!dialog.open&&
    cam.place===4&&cam.season===1&&LiveRoom.self?.name===name&&LiveRoom.self.team===team&&
    group.some(b=>b.key===18&&!b.flight),{team,name:names[team]});
}
const {expose}=require('./exposure.cjs');
async function verify(pages,captures){
  const teams=captures.map((ids,i)=>[...new Set(ids)].map(id=>({id,name:names[i]})));
  await Promise.all(pages.map(async (p,i)=>{
    await p.waitForFunction(counts=>LiveRoom.race?.teams.every((team,j)=>team.length>=counts[j]),
      teams.map(t=>t.length),{timeout:5000});
    const state=await p.evaluate(async()=>({
      teams:LiveRoom.race.teams,
      album:(await BirdAlbum.list()).map(x=>x.bird),
      journal:Object.keys(await BirdAlbum.journal()).map(Number),
      local:photos.map(x=>x.bird)
    }));
    assert.deepEqual(state.teams,teams,'Both clients should see the same deduplicated team lists');
    const sorted=ids=>[...ids].sort((x,y)=>x-y);
    assert.deepEqual(sorted(state.album),sorted(captures[i]),'Unexpected photo in '+names[i]+' album');
    assert.deepEqual(sorted(state.local),sorted(captures[i]));
    assert.deepEqual(sorted(state.journal),sorted(new Set(captures[i])));
  }));
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--disable-background-networking']});
  let pages=[];
  try{
    pages=await Promise.all([client(browser,0),client(browser,1)]);
    const [blue,red]=pages;
    await join(blue,0);await blue.click('#liveBadge');
    await join(red,1);
    await blue.waitForFunction(()=>LiveRoom.players.length===2&&LiveRoom.leader===LiveRoom.self.id);
    await blue.click('[data-live-time="60"]');
    const start=Date.now();
    await blue.click('#liveStart');
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!dialog.open&&LiveRoom.race?.phase==='running'&&
      LiveRoom.race.seconds===60&&LiveRoom.players.length===2)));
    const captures=[[],[]];
    await verify(pages,captures);
    // Spectate from the red-side results panel while the blue player photographs.
    await red.click('#liveScore');await red.waitForSelector('#liveResult');
    for(let n=1;n<=2;n++){
      assert.ok(await expose(blue,18,n,'blue-pitta-'+n),'Blue fairy pitta exposure '+n+' unavailable');
      captures[0].push(18);
      await verify(pages,captures);
      const list=red.locator('#liveResult .team0 .raceEntry');
      assert.equal(await list.count(),1);
      assert.match(await list.innerText(),/仙八色鸫/);
      assert.match(await list.innerText(),/林间/);
    }
    await image(red,'red-watching');
    await red.click('#liveContinue');
    // Use the same public observation stop, independently recording the same species.
    await red.click('#minimap');await red.click('#mapStops');await red.click('[data-stop="0"]');
    await require('./walk-room.cjs')(red,0);
    await red.waitForFunction(()=>!dialog.open&&Math.abs(cam.z-16)<.1);
    assert.ok(await expose(red,18,1,'red-pitta'),'Red fairy pitta unavailable');
    captures[1].push(18);
    await verify(pages,captures);
    // One more species decides the match. A moving or obstructed bird can be skipped.
    for(const id of [19,21,23,10,1,0]){
      if(Date.now()-start>44500)break;
      if(await expose(blue,id,3,'blue-next')){
        captures[0].push(id);
        await verify(pages,captures);
        break;
      }
    }
    const a=new Set(captures[0]).size,b=new Set(captures[1]).size;
    const expected=a===b?'平局':a>b?'蓝队胜出':'红队胜出';
    await Promise.all(pages.map(p=>p.click('#liveScore')));
    await Promise.all(pages.map(p=>p.waitForFunction(()=>LiveRoom.race.phase==='finished'&&
      LiveRoom.race.remaining===0,null,{timeout:80000})));
    const elapsed=Date.now()-start;
    assert.ok(elapsed>=59000,'Round ended before a full minute elapsed');
    await verify(pages,captures);
    for(const [i,p] of pages.entries()){
      assert.equal(await p.innerText('#liveTime'),expected);
      assert.deepEqual(await p.locator('#liveResult .raceList').evaluateAll(nodes=>
        nodes.map(n=>n.querySelectorAll('.raceEntry').length)),[a,b]);
      if(process.env.XY_TEST_ACCOUNTS){
        const [me,rank]=await p.evaluate(async()=>Promise.all(['me','rank'].map(path=>fetch('/api/'+path).then(r=>r.json()))));
        const expectedBirds=[...new Set(captures[i])].sort((x,y)=>x-y);
        assert.deepEqual(me.birds.map(b=>b.bird),expectedBirds);
        assert.equal(me.user.count,expectedBirds.length);
        assert.equal(rank.mine.count,expectedBirds.length);
        assert.ok(rank.mine.rank>0);
        await p.waitForFunction(async()=>{const {rows}=await fetch('/api/history').then(r=>r.json());return rows?.[0]?.match===LiveRoom.race.match});
        const history=await p.evaluate(()=>fetch('/api/history').then(r=>r.json()));
        assert.deepEqual(history.rows[0].birds.sort((x,y)=>x-y),expectedBirds);
        assert.deepEqual([history.rows[0].blue,history.rows[0].red],[a,b]);
        assert.match(await p.innerText('#liveAwards'),/至尊鸟友/);
        assert.match(await p.innerText('#livePersonal'),new RegExp(names[i]+'（我） '+expectedBirds.length+' 种'));
      }
      await image(p,i?'red-result':'blue-result');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS real-time online match',elapsed+' ms',a,b,expected,'independent albums',captures);
  }catch(e){
    console.error(errors);
    for(const [i,p] of pages.entries()){
      console.error(await p.evaluate(()=>({race:LiveRoom.race,held:!!hold,lock,clock,yaw:cam.yaw,pitch:cam.pitch,
        status:document.querySelector('#liveStatus')?.textContent,photos:photos.map(x=>x.bird)})).catch(()=>null));
      await image(p,'error-'+i)?.catch(()=>{});
    }
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
