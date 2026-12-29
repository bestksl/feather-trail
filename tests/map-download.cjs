const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const server=require('../preview/server.cjs').createServer();
server.prependListener('request',(_,res)=>res.setHeader('Content-Security-Policy',"connect-src 'self'; img-src 'self' blob: data:"));
async function run(b,w,h){
  const touch=w<1000;
  const p=await b.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors=[],seen=[];
  await p.addInitScript(()=>{
    window.violations=[];
    addEventListener('securitypolicyviolation',e=>violations.push([e.violatedDirective,e.blockedURI]));
  });
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('request',req=>seen.push(new URL(req.url()).pathname.split('/').pop()));
  const click=sel=>p.locator(sel)[touch?'tap':'click']({timeout:5000});
  const capture=label=>process.env.XY_CAPTURE&&p.screenshot({path:path.join(process.env.XY_CAPTURE,label+w+'.jpg'),quality:92});
  const home=()=>p.locator('#enterSite:enabled').waitFor({timeout:15000});
  const start=async()=>{
    await click('#enterSite');await click('[data-play=solo]');await click('#startGame');
    await p.waitForFunction(()=>window.XY_ENTERED&&ready,null,{timeout:30000});
  };
  try{
    await p.goto('http://127.0.0.1:'+server.address().port+'/');
    await home();await capture('map');
    for(const id of [1,2,3,6,7,8,4]){
      await click('[data-scene="'+id+'"]');
      assert.match(await p.innerText('#downloadMap'),/\d+.*[KM]B/);
    }
    assert.ok(!seen.some(k=>['mountsky.webp','grove.gs','lakesky.webp','poldersky.webp'].includes(k)));
    if(w===320){
      await click('[data-scene="3"]');await start();
      assert.ok(seen.includes('lakesky.webp')&&!seen.includes('grove.gs'));
    }else{
      const woods=w===1366;
      if(woods)await p.evaluate(()=>XY_BOOT.select(0)); // historic predownload manifest
      const asset=woods?'grove.gs':'mountsky.webp';
      if(!woods){
        await p.route('**/mountsky.webp*',route=>route.abort(),{times:1});
        await click('#downloadMap');
        await p.waitForFunction(()=>document.getElementById('mapHint').textContent.includes('重试'),null,{timeout:5000});
        assert.ok(await p.isEnabled('#enterSite'));
      }
      await click('#downloadMap');
      await p.waitForSelector('#downloadMap:disabled',{timeout:15000});
      assert.ok(seen.includes(asset)&&!seen.includes('lakesky.webp'));
      await p.reload();await home();
      if(woods)await p.evaluate(()=>XY_BOOT.select(0)); // historic predownload manifest
      await p.waitForSelector('#downloadMap:disabled',{timeout:5000});
      await capture('cached');seen.length=0;
      await p.context().setOffline(true);
      if(woods){
        await p.evaluate(()=>Atlas.startField(0));
        await p.waitForFunction(()=>window.XY_ENTERED&&ready,null,{timeout:30000});
      }else await start();
      assert.equal(await p.evaluate(()=>cam.place),woods?0:4);
      assert.ok(!seen.includes(asset));
      if(woods)assert.ok(await p.evaluate(()=>XY_BOOT.path('plume432.webp').startsWith('blob:')));
      assert.ok(await p.evaluate(key=>XY_BOOT.path(key).startsWith('blob:'),asset));
      if(woods){
        await p.waitForFunction(()=>TrailGS.active&&TrailGS.stats().count===GROVE.count,null,{timeout:15000});
        for(const level of ['low','high']){
          await p.keyboard.press('g');
          await p.waitForFunction(q=>TrailGS.quality===q&&TrailGS.stats().count===(q==='low'?GROVE.low:GROVE.count),level);
        }
        assert.ok(!seen.some(k=>/^grove[23]?\.gs$/.test(k)));
      }
      assert.deepEqual(await p.evaluate(()=>violations),[]);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS lazy maps',w,h);
  }catch(e){await capture('maperr');throw e}finally{await p.close()}
}
(async()=>{
  await new Promise(r=>server.listen(0,r));
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{for(const s of [[844,390],[320,568],[1366,768]])await run(b,...s)}
  finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
