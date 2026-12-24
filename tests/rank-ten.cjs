// python3 tests/loopback.py tests/rank-ten.cjs
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const rows=Array.from({length:17},(_,i)=>({
  name:i%3?'匿名鸟友':'山***鸟',rank:i===7?7:i+1,count:210-(i===7?6:i)*10
}));
async function check(browser,width,height){
  const touch=width<1000;
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/api/me*',r=>r.fulfill({json:{enabled:true,user:null}}));
  await p.route('**/api/rank*',r=>r.fulfill({json:{enabled:true,board:r.request().url().includes('journal')?'journal':'race',participating:false,rows}}));
  try{
    await p.goto(process.argv[2],{waitUntil:'domcontentloaded'});
    await p.waitForSelector('#enterSite:enabled');
    await p.click('#rankOpen');
    for(const board of ['journal','race']){
      if(board==='race')await p.click('[data-board=race]');
      await p.waitForSelector('.playerRow');
      if(process.env.XY_CAPTURE)await p.screenshot({path:process.env.XY_CAPTURE+'/rank-'+width+'-'+board+'.png'});
      const layout=await p.evaluate(()=>{
        const list=document.querySelector('#playerRanks'),box=list.getBoundingClientRect();
        const visible=Array.from(list.querySelectorAll('.playerRow')).filter(el=>{
          const r=el.getBoundingClientRect();
          return r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1;
        });
        return [list.clientWidth,list.clientHeight,visible.map(el=>Number(el.querySelector('b').textContent))];
      });
      console.log(width,height,board,JSON.stringify(layout));
      assert.deepEqual(layout[2].slice(0,10),rows.slice(0,10).map(r=>r.rank));
      assert.equal(await p.locator('.playerRow').count(),rows.length);
      await p.locator('.playerRow').last().scrollIntoViewIfNeeded();
      assert.equal(await p.locator('.playerRow strong').last().innerText(),'50 种');
    }
    assert.deepEqual(errors,[]);
  }finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL});
  try{for(const [w,h] of [[844,390],[568,320],[390,844],[1280,750],[1024,768],[667,375],[740,460]])await check(b,w,h)}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
