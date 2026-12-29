// The scenery also consumes random numbers. A fixed summer visit can now
// produce a blackbird or an empty gate, both valid outcomes. Use the first
// visit with a flock, before testing distance, behaviour or camera results.
module.exports=async function visit(browser,base,site,errors){
  for(let seed=10871;seed<=10874;seed++){
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(/Shader Error|GL_INVALID|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(-240))});
    await page.addInitScript(s=>{
      Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    },seed);
    await page.goto(base.origin+'/?map='+site+'&season=summer',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:90000});
    if(site!=='shushan')return page;
    const count=await page.evaluate(async()=>{
      await World.preload([4]);
      return group.filter(b=>b.id===4&&String(b.key).startsWith('feed-')).length;
    });
    console.error('North gate',seed,'feeding sparrows',count);
    if(errors.length)throw Error(errors.join('\n'));
    if(count>=2)return page;
    await page.close();
  }
  throw Error('No feeding sparrow flock at the north gate in four summer visits');
};
