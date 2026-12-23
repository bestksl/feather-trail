const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const server=require('../preview/server.cjs').createServer();
async function run(b,w,h){
  const touch=w<1000;
  const p=await b.newPage({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors=[],seen=[];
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
    for(const id of [0,1,2,3,6,4]){
      await click('[data-scene="'+id+'"]');
      assert.match(await p.innerText('#downloadMap'),/\d+.*[KM]B/);
    }
    assert.ok(!seen.some(k=>['mountsky.webp','grove.gs','lakesky.webp','poldersky.webp'].includes(k)));
    if(w===320){
      await click('[data-scene="3"]');await start();
      assert.ok(seen.includes('lakesky.webp')&&!seen.includes('grove.gs'));
    }else{
      const woods=w===1366;
      if(woods)await click('[data-scene="0"]');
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
      if(woods)await click('[data-scene="0"]');
      await p.waitForSelector('#downloadMap:disabled',{timeout:5000});
      await capture('cached');seen.length=0;
      await start();
      assert.equal(await p.evaluate(()=>cam.place),woods?0:4);
      assert.ok(!seen.includes(asset));
      assert.ok(await p.evaluate(key=>XY_BOOT.path(key).startsWith('blob:'),asset));
      if(woods)assert.ok(await p.evaluate(()=>TrailGS.active));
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
