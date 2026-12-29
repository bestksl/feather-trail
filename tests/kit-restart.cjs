// Use an isolated Chrome profile and a disposable loopback account DB.
// Crash only the test page, with no unload, pagehide or successful POST.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=new URL(process.argv[2]);
assert(base.protocol==='http:'&&base.hostname==='127.0.0.1'&&base.port);
const starter=['z8','863','evf',800,6.3],alt=['canon','640','dot',600,4];
const kit=p=>p.evaluate(()=>[CameraKit.body.id,CameraKit.optic.id,CameraKit.mode,tele,CameraKit.aperture(tele)]);
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,reducedMotion:'reduce',serviceWorkers:'block'});
    ctx.setDefaultTimeout(45000);
    const errors=[];
    ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    async function field(){
      const p=await ctx.newPage();
      await p.goto(base.href+'?map=orchard',{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open);
      return p;
    }
    async function crash(p){
      const session=await ctx.newCDPSession(p);
      const crashed=p.waitForEvent('crash');
      session.send('Page.crash').catch(()=>{});
      await crashed;
      await p.close().catch(()=>{});
    }
    for(const signed of [false,true]){
      if(signed){
        const r=await ctx.request.post(base.href+'api/register',{headers:{Origin:base.origin},
          data:{name:'微距测试',login:'kit'+crypto.randomUUID().slice(0,12),password:crypto.randomUUID()}});
        assert.equal(r.status(),200);
      }
      let p=await field();
      assert.equal(await p.evaluate(()=>!!FieldAccount.user),signed);
      assert.deepEqual(await kit(p),starter);
      assert.deepEqual(await p.evaluate(()=>[CameraKit.macro.body.id,CameraKit.macro.optic.mm]),['z8',100]);
      assert.equal(await p.evaluate(()=>localStorage.getItem(FieldAccount.key('body'))),null);
      assert.match(await p.getAttribute('#kitBtn','title'),/Z8.*800mm f\/6\.3/);
      await p.tap('#af');await p.waitForFunction(()=>!!hold&&!travel);
      assert.equal(await p.evaluate(()=>cam.mm),800);
      await p.tap('#af');await p.waitForFunction(()=>!hold&&!travel);
      await p.tap('#kitBtn');await p.tap('[data-body=canon]');await p.tap('[data-optic="640"]');await p.tap('[data-sight=dot]');
      await p.tap('[data-slot=macro]');await p.tap('[data-body=sony]');await p.tap('[data-optic=macro180]');
      await p.route('**/api/preferences',r=>r.abort());
      await p.tap('#kitSave');
      await crash(p);
      p=await field();
      assert.deepEqual(await kit(p),alt);
      assert.deepEqual(await p.evaluate(()=>[CameraKit.macro.body.id,CameraKit.macro.optic.mm]),['sony',180]);
      if(signed){
        await p.evaluate(()=>FieldAccount.whenSaved());
        const {user}=await (await ctx.request.get(base.href+'api/me')).json();
        const {body,optic,sight}=user.preferences;
        assert.deepEqual([body,optic,sight],alt.slice(0,3));
      }
      await p.tap('#kitBtn');await p.tap('[data-body=z8]');await p.tap('[data-optic="863"]');await p.tap('#close');
      await crash(p);
      p=await field();assert.deepEqual(await kit(p),alt);await p.close();
      console.log('PASS',signed?'account':'guest','Z8 800/6.3, confirmed choice survives crash, canceled draft ignored');
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
