// Local -db instance with disposable accounts only.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.href===url.origin+'/');
(async()=>{
  const browser=await chromium.launch();
  try{
    const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(10000);
    // Do not touch the developer's clipboard.
    await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async s=>{if(window.denyCopy)throw Error('denied');window.copied=s}
    }}));
    const values=()=>p.locator('#authForm input').evaluateAll(nodes=>nodes.map(n=>n.value));
    const shot=async name=>{
      if(process.env.XY_CAPTURE)await p.screenshot({path:process.env.XY_CAPTURE+'/'+name+'.png'});
    };
    async function aligned(){
      await p.waitForFunction(()=>{
        const dialog=document.querySelector('#dialog.playerPanel[open]');
        if(!dialog)return false;
        const box=dialog.getBoundingClientRect(),v=visualViewport;
        return getComputedStyle(dialog).transform==='none'&&box.left>=0&&box.right<=innerWidth+1&&
          box.top>=v.offsetTop-1&&box.bottom<=v.offsetTop+v.height+1;
      });
      assert.ok(await p.evaluate(()=>Array.from(document.querySelectorAll('.playerForm input:not([type=checkbox])'))
        .every(el=>el.offsetWidth>el.offsetHeight*2&&el.getBoundingClientRect().width>el.getBoundingClientRect().height)));
      assert.ok(await p.evaluate(()=>$('panel').scrollWidth<=$('panel').clientWidth+1));
    }
    async function keyboard(height,top=0){
      // A simulated software keyboard changes the visual viewport only.
      await p.evaluate(([height,top])=>{
        for(const [prop,value] of [['height',height],['offsetTop',top]]){
          if(height)Object.defineProperty(visualViewport,prop,{configurable:true,value});
          else delete visualViewport[prop];
        }
        visualViewport.dispatchEvent(new Event('resize'));
        visualViewport.dispatchEvent(new Event('scroll'));
      },[height,top]);
      await aligned();
    }
    await p.goto(url.href);
    await p.tap('#accountOpen');await aligned();
    assert.equal(await p.locator('.roll').count(),0);
    await p.tap('#forgotPassword');await aligned();
    assert.equal(await p.locator('.roll').count(),0);
    await p.tap('#back');await p.tap('#newPlayer');await aligned();
    const buttons=p.locator('#authForm .roll');
    assert.equal(await buttons.count(),3);
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){
      const before=await values();await buttons.nth(i).tap();const after=await values();
      assert.ok(after.every((s,k)=>i===k?s!==before[k]:s===before[k]),'only roll the selected field');
    }
    const [login,name,password]=await values();
    assert.match(login,/^[a-z0-9_-]{3,24}$/);
    assert.match(name,/^[\u4e00-\u9fff]{1,10}$/);
    assert.ok(/^[a-zA-Z2-9]{12}$/.test(password),'12 readable characters');
    assert.equal(await p.getAttribute('#playerPassword','type'),'password');
    await p.tap('#copyPassword');
    assert.ok(await p.evaluate(()=>window.copied===$('playerPassword').value));
    await p.evaluate(()=>window.denyCopy=true);await p.tap('#copyPassword');
    await p.waitForFunction(()=>$('playerPassword').type==='text');
    assert.ok(await p.evaluate(()=>$('playerPassword').selectionEnd===12));
    await p.tap('#revealPassword');await shot('registration');
    await p.tap('#playerPassword');await keyboard(345,24);
    for(const id of ['playerLogin','playerName','playerPassword']){
      await p.focus('#'+id);
      await p.waitForFunction(id=>{
        const r=$(id).getBoundingClientRect(),a=$('panel').getBoundingClientRect();
        return r.top>=a.top-1&&r.bottom<=a.bottom+1;
      },id);
    }
    await keyboard(0);
    // The first account tap now also requests fullscreen. Chromium can
    // only emulate viewport rotation after leaving the native fullscreen.
    await p.evaluate(()=>document.fullscreenElement&&document.exitFullscreen());
    await p.waitForFunction(()=>!document.fullscreenElement);
    for(const [width,height] of [[320,568],[844,390]]){
      await p.setViewportSize({width,height});await aligned();
      if(width===844)await shot('registration-landscape');
    }
    await keyboard(162,10);
    assert.ok(await p.evaluate(()=>document.activeElement===$('playerPassword')));
    await keyboard(0);
    assert.ok((await values()).every((v,i)=>v===[login,name,password][i]),'rotation preserves all fields');
    await p.tap('#authSubmit');await p.waitForSelector('#recoveryText');await aligned();
    const id=await p.textContent('#receiptId');
    assert.match(id,/^\d+$/);assert.equal(await p.textContent('#receiptLogin'),login);
    assert.equal(await p.getAttribute('#accountCard','src'),null);
    await p.evaluate(()=>{
      const original=CanvasRenderingContext2D.prototype.fillText;
      window.labels=[];
      CanvasRenderingContext2D.prototype.fillText=function(s,...args){
        if(this.canvas.width===960)window.labels.push(s);
        return original.call(this,s,...args);
      };
    });
    await p.tap('#showAccountCard');
    await p.waitForFunction(()=>$('accountCard').naturalWidth===960);
    assert.ok(await p.evaluate(([id,login,password])=>{
      const rows=window.labels;
      return [id,login,password].every(v=>rows.includes(v))&&!rows.join('').includes($('recoveryText').textContent)
        &&!JSON.stringify([localStorage,sessionStorage]).includes(password);
    },[id,login,password]),'card has the right credentials and no recovery code');
    assert.equal(await p.isVisible('#recoveryText'),false);
    assert.equal(await p.evaluate(()=>$('accountCard').naturalHeight),732);
    const uri=await p.getAttribute('#accountCard','src');
    assert.ok(uri.startsWith('blob:'));
    const [download]=await Promise.all([p.waitForEvent('download'),p.tap('#downloadCard')]);
    assert.equal(download.suggestedFilename(),'旷野之翼-私人账号卡.png');
    const bytes=require('node:fs').readFileSync(await download.path());
    assert.ok(bytes.subarray(1,4).toString()==='PNG'&&bytes.readUInt32BE(16)===960);
    await download.delete();
    await p.setViewportSize({width:390,height:844});await aligned();
    await p.tap('#hideAccountCard');
    assert.equal(await p.getAttribute('#accountCard','src'),null);
    assert.ok(await p.evaluate(async u=>{try{await fetch(u);return false}catch{return true}},uri),'preview revoked');
    await p.evaluate(()=>window.denyCopy=false);
    await p.tap('#copyRecovery');await p.waitForFunction(()=>window.copied===$('recoveryText').textContent);
    await p.tap('#recoveryDone');await p.waitForSelector('#saveProfile');await aligned();
    await p.tap('#signOut');await p.waitForSelector('#accountOpen:not(.signed)');
    await p.setViewportSize({width:390,height:844});
    await p.tap('#accountOpen');await p.fill('#playerLogin',login);await p.fill('#playerPassword',password);
    await p.tap('#authSubmit');await p.waitForSelector('#saveProfile');
    assert.equal(await p.inputValue('#playerName'),name);
    await p.tap('#close');
    await p.waitForFunction(()=>!dialog.open&&document.documentElement.classList.contains('turned'));
    assert.deepEqual(errors,[]);
    console.log('PASS portrait, keyboard, rotation, random fields, copy fallback, PNG account card, registration and login');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
