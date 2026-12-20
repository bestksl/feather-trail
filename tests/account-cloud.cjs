// Use an isolated local room -static instance with a disposable -db only.
// node tests/isolated.cjs tests/account-cloud.cjs http://127.0.0.1:PORT/ [--touch]
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]),touch=process.argv.includes('--touch');
assert(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/');
const album='/api/cloud/v1/web/album';
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1366,height:768},
      hasTouch:touch,isMobile:touch,serviceWorkers:'block'});
    p.setDefaultTimeout(10000);
    let step='guest';
    const errors=[],requests=[],cloud=()=>requests.filter(r=>r.path.startsWith('/api/cloud/'));
    const rows=new Map();
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{
      const path=new URL(r.url()).pathname;
      if(!path.startsWith('/api/'))return;
      const row={step,method:r.method(),path};
      rows.set(r,row);requests.push(row);
    });
    p.on('response',r=>{const row=rows.get(r.request());if(row)row.status=r.status()});
    const press=id=>touch?p.tap('#'+id):p.click('#'+id);
    const credentials=()=>({login:'bird'+crypto.randomUUID().slice(0,12),password:crypto.randomUUID()});
    const a=credentials(),b=credentials();
    const profile=async()=>{
      await p.waitForSelector('#saveProfile');
      await p.waitForTimeout(160);
      assert.equal(await p.locator('#cloudAlbum').count(),0);
      return p.evaluate(()=>FieldAccount.key('journal'));
    };
    async function enter(label,account,register){
      step=label;
      await press('accountOpen');
      if(register){await press('newPlayer');await p.fill('#playerName','山雀')}
      await p.fill('#playerLogin',account.login);await p.fill('#playerPassword',account.password);
      await press('authSubmit');
      if(register)await press('recoveryDone');
      return profile();
    }
    async function logout(){
      step='logout';await press('signOut');await p.waitForSelector('#accountOpen:not(.signed)');
      assert.equal(await p.evaluate(()=>FieldAccount.key('journal')),'xy:journal');
    }
    await p.goto(url.href,{waitUntil:'domcontentloaded'});
    await p.waitForSelector('#accountOpen');
    const key=await enter('register-A',a,true);
    assert.match(key,/^xy:player:[a-f0-9]{32}:journal$/);
    step='save-profile';await press('saveProfile');
    await p.waitForFunction(()=>document.querySelector('#accountError')?.textContent.includes('已保存'));
    assert.equal(await profile(),key);
    step='refresh';await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForSelector('#accountOpen.signed');await press('accountOpen');
    assert.equal(await profile(),key);
    await logout();assert.equal(await enter('login-A',a,false),key);
    await logout();assert.notEqual(await enter('register-B',b,true),key);
    await logout();assert.equal(await enter('switch-to-A',a,false),key);
    console.log('DEFAULT',JSON.stringify({touch,requests}));
    assert.deepEqual(cloud(),[]);
    assert(requests.every(r=>r.status===200));
    // Keep the real Go session. Only vary the advertised capability and
    // substitute a read-only response for the optional album endpoint.
    let capability=false,uid;
    await p.route('**/api/me',async route=>{
      const response=await route.fetch(),data=await response.json();
      uid=data.user.id;
      await route.fulfill({response,json:{...data,cloudSave:capability}});
    });
    await p.route('**'+album,route=>route.fulfill({json:{enabled:true,user:{id:uid},album:{photos:[]}}}));
    for(const value of [false,'true',true,false]){
      capability=value;step='capability-'+JSON.stringify(value);
      const count=cloud().length;
      await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('#accountOpen.signed');
      await press('accountOpen');
      if(value===true)await p.waitForSelector('#cloudAlbum');
      else assert.equal(await profile(),key);
      assert.equal(cloud().length-count,value===true?1:0);
    }
    assert.deepEqual(cloud().map(r=>[r.method,r.path,r.status]),[['GET',album,200]]);
    assert.deepEqual(errors,[]);
    console.log('PASS capability',JSON.stringify({touch,requests:requests.filter(r=>r.step.startsWith('capability-'))}));
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
