// Run with a disposable local -db room. Both guests share the same browser storage.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=new URL(process.argv[2]);
assert.equal(base.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const ctx=await browser.newContext({viewport:{width:1100,height:710},reducedMotion:'reduce'});
    const pages=[await ctx.newPage(),await ctx.newPage()];
    const names=['林鸟甲','溪鸟乙'];
    async function open(p){
      await p.goto(base.href);
      await p.click('#enterSite');await p.click('[data-play=team]');await p.click('#setupLive');
      return p.inputValue('#liveName');
    }
    for(const [i,p] of pages.entries()){
      p.setDefaultTimeout(15000);
      assert.equal(await open(p),'');
      await p.fill('#liveName',names[i]);await p.click('#liveJoin');
      await p.waitForFunction(name=>LiveRoom.self?.name===name&&ready,names[i]);
    }
    for(const [i,p] of pages.entries()){
      await p.evaluate(()=>LiveRoom.leave());
      assert.equal(await open(p),names[i]);
    }
    console.log('PASS separate public guest names across two tabs and re-entry');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
