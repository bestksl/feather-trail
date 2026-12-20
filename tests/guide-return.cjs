// Run against a disposable loopback room database. Synthetic users and JPEGs only.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const url=new URL(process.argv[2]),out=process.env.XY_CAPTURE;
assert(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/');
const baseline=process.argv[3]==='--baseline',species='银喉长尾山雀';
if(out)fs.mkdirSync(out,{recursive:true});
async function check(browser,touch){
  const width=touch?844:865,events=[],errors=[];
  const p=await browser.newPage({viewport:{width,height:touch?390:907},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  p.setDefaultTimeout(14000);
  const version=await p.request.get(url.href+'version.json');
  const build=version.status()===404&&!baseline?{build:'local'}:await version.json();
  if(baseline)assert.equal(build.build,'9d4d38de11876f7b');
  const person=()=>({login:'guide'+crypto.randomUUID().slice(0,12),pass:crypto.randomUUID()});
  const A=person(),B=person();
  p.on('pageerror',()=>errors.push('pageerror'));
  p.on('request',r=>{if(r.url().includes('/api/cloud/'))errors.push('cloud')});
  const click=s=>touch?p.tap(s):p.click(s);
  const submit=async account=>{
    await p.fill('#playerLogin',account.login);await p.fill('#playerPassword',account.pass);await click('#authSubmit');
  };
  const install=async channel=>p.evaluate(async channel=>{
    const c=document.createElement('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d');ctx.fillStyle=['#e92929','#29dc29','#2929ee'][channel];ctx.fillRect(0,0,64,64);
    const time=Date.now(),src=c.toDataURL('image/jpeg',.9);
    await db.put({id:String(time),time,src,thumb:src,bird:19,place:4,score:80+channel,mm:140,season:1,sharp:40,
      compose:25,size:24,habitat:true,body:'nikon',optic:'640',fstop:'F4',iso:500,speed:'1/1250'});
  },channel);
  const logout=async()=>{
    if(await p.isVisible('#guideGrid')||await p.isVisible('#follow')){await click('#close');await click('#accountOpen')}
    await click('#signOut');await p.waitForSelector('#accountOpen:not(.signed)');
  };
  const register=async(account,channel)=>{
    await click('#accountOpen');await click('#newPlayer');await p.fill('#playerName','图鉴测试');await submit(account);
    await click('#recoveryDone');await p.waitForSelector('#signOut');await install(channel);await logout();
  };
  const inspect=async(label,channel)=>{
    await p.waitForSelector('#guideGrid,.detail');
    const item=await p.evaluate(async()=>{
      const detail=document.querySelector('.detailImg img'),get=id=>document.getElementById(id);
      const decoded=async src=>{
        const img=new Image();img.src=src;await img.decode();
        if(!src.startsWith('data:image/jpeg;')||img.width!==64||img.height!==64)return -1;
        const ctx=document.createElement('canvas').getContext('2d');ctx.drawImage(img,0,0);
        const rgb=Array.from(ctx.getImageData(2,2,1,1).data).slice(0,3);
        return rgb.findIndex(v=>v>180);
      };
      return {title:get('panelTitle').textContent,location:get('panelMeta').textContent,
        q:get('findBird')?.value,site:get('guideSite')?.value,page:get('pageJump')?.value,rank:get('guideRank')?.value,
        state:document.querySelector('[data-state][aria-pressed=true]')?.dataset.state,
        detail:detail?.alt,display:detail?await decoded(detail.src):undefined,
        cards:[...document.querySelectorAll('.birdCard strong')].map(el=>el.textContent),
        signed:!!FieldAccount.user,consumed:!sessionStorage.getItem('xy:guide-login'),
        login:!!get('guideLogin'),jpeg:await Promise.all(photos.map(r=>decoded(r.src)))};
    });
    console.log(width,label,item.title,item.site,item.q,item.jpeg);
    events.push({label,...item});
    assert.deepEqual(item.jpeg,[channel]);assert.equal(item.signed,!!channel);assert(item.consumed);
    if(item.detail){assert.equal(item.detail,species);assert.equal(item.display,channel);assert.match(item.location,/大蜀山/)}
    if(out)await p.screenshot({path:out+'/'+label+'-'+width+'.jpg',quality:90,animations:'disabled'});
    return item;
  };
  const list=(item,q='20')=>{
    assert.equal(item.title,'我的图鉴');assert.equal(item.q,q);assert.equal(item.site,'4');
    assert.equal(item.page,'0');assert.equal(item.rank,'4');assert.equal(item.state,'lit');assert.deepEqual(item.cards,[species]);
  };
  const start=async(q='20')=>{
    await click('#homeGuide');await p.selectOption('#guideSite','4');await p.selectOption('#guideRank','4');
    await click('[data-state="lit"]');await p.fill('#findBird',q);
  };
  const detail=()=>click('.birdCard[data-id="19"]');
  const signed=()=>p.waitForSelector('#accountOpen.signed');
  try{
    await p.goto(url.href);await p.waitForSelector('#accountOpen');await install(0);
    await register(A,1);await register(B,2);
    await start();list(await inspect('query',0));await detail();
    const origin=await inspect('original-detail',0);assert.equal(origin.login,!baseline);
    await click('#back');list(await inspect('back-list',0));
    await click('#guideLogin');await submit(A);await signed();
    const returned=await inspect('list-login',1);
    if(baseline){assert.equal(returned.site,'4');assert.equal(returned.q,'');assert.equal(returned.title,'我的图鉴')}
    else list(returned);
    await detail();await inspect('A-detail',1);await logout();
    if(!baseline){
      await start();await detail();await click('#guideLogin');await click('#back');
      assert.equal((await inspect('cancelled',0)).title,species);
      await click('#guideLogin');await submit(A);await signed();
      assert.equal((await inspect('detail-login',1)).title,species);
      await click('#back');list(await inspect('detail-back',1));
      await p.reload();await signed();
      assert(!await p.isVisible('#guideGrid,.detail'));await click('#accountOpen');await logout();
      await start(species);await click('#guideLogin');await submit(B);await signed();
      list(await inspect('B-direct-list',2),species);await detail();await inspect('B-detail',2);
      await logout();await start();await detail();await inspect('guest-again',0);
    }
    assert.deepEqual(errors,[]);
    console.log(width,baseline?'REPRODUCED':'PASS',build.build);
  }finally{
    if(out)fs.writeFileSync(out+'/return-'+width+'.json',JSON.stringify({build:build.build,width,touch,baseline,events,errors},null,2));
    await p.close();
  }
}
(async()=>{const b=await chromium.launch();try{for(const t of [false,true])await check(b,t)}finally{await b.close()}})()
.catch(e=>{console.error(e.name,e.stack.split('\n').filter(line=>line.includes('guide-return.cjs')).slice(0,3));process.exitCode=1});
