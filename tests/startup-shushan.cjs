// Local Web startup paths. Logs actual timing; readiness remains the gate.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const url=new URL(process.argv[2]);
assert.equal(url.hostname,'127.0.0.1');
assert.equal(url.protocol,'http:');

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    for(const [width,height] of [[844,390],[320,568]]){
      for(const entry of ['home-race','picker-explore','link']){
        const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
        try{
          await p.addInitScript(()=>{
            window.startStats={start:performance.now(),frames:[],tasks:[]};
            function frame(t){startStats.frames.push(t);requestAnimationFrame(frame)}
            requestAnimationFrame(frame);
            try{
              new PerformanceObserver(list=>startStats.tasks.push(...list.getEntries().map(e=>[e.startTime,e.duration])))
                .observe({entryTypes:['longtask']});
            }catch{}
          });
          const to=new URL(url);
          if(entry==='link')to.search='?map=shushan&season=summer';
          await p.goto(to.href,{waitUntil:'domcontentloaded'});
          if(entry!=='link'){
            if(entry==='home-race')await p.tap('#hostRace');
            else{await p.tap('[data-scene="4"]');await p.tap('#enterSite')}
            await p.evaluate(()=>document.querySelector('#startGame').addEventListener('click',()=>{
              startStats.start=performance.now();
            },{once:true,capture:true}));
            await p.tap('#startGame');
          }
          await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4&&!dialog.open,
            null,{timeout:45000});
          const data=await p.evaluate(()=>{
            const end=performance.now(),start=startStats.start;
            return {race:BirdRace.running, elapsedMs:Math.round(end-start),
              frames:startStats.frames.filter(t=>t>=start&&t<=end).length,
              longTasksMs:startStats.tasks.filter(([t])=>t>=start&&t<=end).map(([,ms])=>Math.round(ms))};
          });
          assert.equal(data.race,entry==='home-race');
          console.log(width,height,entry,data);
        }finally{await p.close()}
      }
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
