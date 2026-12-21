// Rotate the same field between the four CSS sizes in the playtest notes.
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=new URL(process.argv[2]);
assert.equal(base.hostname,'127.0.0.1');
async function inspect(p,aim){
  await p.waitForFunction(aim=>ready&&!travel&&!!hold===aim,aim);
  await p.waitForTimeout(280);
  const problems=await p.evaluate(aim=>{
    const errors=[];
    const ids=['jump','af',...(aim?['finderSettings','shutter']:['place','settingsBtn','album'])];
    const bounds=id=>$(id).getBoundingClientRect();
    for(const id of ids){
      const {x,y,width:w,height:h}=bounds(id);
      if(x<-.5||y<-.5||x+w>innerWidth+.5||y+h>innerHeight+.5||!w||!h)errors.push('bounds '+id);
      for(const r of [.2,.5,.8]){
        const hit=document.elementFromPoint(x+w*r,y+h/2);
        if(!$(id).contains(hit))errors.push(id+' covered by '+hit?.id);
      }
    }
    if(aim){
      $('place').focus();
      if(document.activeElement===$('place'))errors.push('hidden header focusable');
    }else{
      const a=bounds('jump'),b=bounds('place');
      if(a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom)errors.push('jump on title');
    }
    return errors;
  },aim);
  assert.deepEqual(problems,[],JSON.stringify([p.viewportSize(),aim,problems]));
}
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    const p=await b.newPage({hasTouch:true,isMobile:true,viewport:{width:844,height:390},reducedMotion:'reduce'});
    p.setDefaultTimeout(16000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    for(const site of ['shushan','night','hengpaitou','woods']){
      await p.goto(base.href+'?map='+site);
      await p.waitForFunction(()=>typeof ready!=='undefined'&&ready);
      for(const [width,height] of [[844,390],[390,844],[639,677],[1280,720]]){
        await p.setViewportSize({width,height});await inspect(p,false);
        await p.tap('#af');await inspect(p,true);
        await p.tap('#af');await inspect(p,false);
        await p.tap('#album');await p.tap('#close');await inspect(p,false);
      }
      console.log('PASS',site,'four rotations, finder, lower and album');
    }
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
