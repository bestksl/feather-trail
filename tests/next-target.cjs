// python3 tests/loopback.py tests/next-target.cjs   (or node tests/isolated.cjs tests/next-target.cjs http://127.0.0.1:8765/)
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
  const base=new URL(process.argv[2]);
  const browser=await chromium.launch();
  try{
    for(const [w,h] of [[1280,720],[844,390]]){
      const touch=w<1000;
      const p=await browser.newPage({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
      p.setDefaultTimeout(60000);
      const errors=[];p.on('pageerror',e=>errors.push(e.message));
      try{
        const u=new URL(base);u.searchParams.set('map','shushan');u.searchParams.set('season','summer');
        await p.goto(u.href,{waitUntil:'domcontentloaded'});
        await p.waitForFunction(()=>typeof ready!=='undefined'&&ready,null,{timeout:90000});
        const r=await p.evaluate(async()=>{
          const lb=localBirds(4), ids=new Set(Wildlife.ids());
          const initial={pending:pending(4),resident:residentGoal(4)};
          const cands=lb.filter(b=>b.id>=30&&targetable(4,b)&&!ids.has(b.id)&&!recorded(4,b))
            .sort((a,b)=>(a.tier??0)-(b.tier??0)||a.id-b.id);
          const picks=cands.slice(0,2).map(b=>b.id);
          // Leave exactly two unrecorded targetable visitors (not currently
          // on stage); every other local bird is already in the guide.
          mountainRecords.clear();
          for(const b of lb)if(!picks.includes(b.id)&&Wildlife.present(b.id,Atlas.season))mountainRecords.add(b.id);
          const first=pending(4);
          chosenSpecies=null;target=first;updateGoal();requestTarget(first);
          const s1=Encounters.state(),t1=document.querySelector('#goalTitle').textContent;
          const l1=Encounters.limits[birds[first].tier??0];
          // Photographing the first target must hand out the next missing one.
          mountainRecords.add(first);
          const second=pending(4);
          chosenSpecies=null;target=second;updateGoal();requestTarget(second);
          const s2=Encounters.state(),t2=document.querySelector('#goalTitle').textContent;
          const l2=Encounters.limits[birds[second].tier??0];
          const name=birds[second].name;
          targets(4);
          const dialog=document.querySelector('#dialog');
          const panel=dialog.innerText;
          const hasNext=panel.includes('下一只未拍 · '+name);
          const hasUnseenBtn=!!document.querySelector('#browseUnseen');
          const progress=panel.includes(lb.filter(b=>!recorded(4,b)).length?'未拍 '+lb.filter(b=>!recorded(4,b)).length:'');
          document.querySelector('#browseUnseen').click();
          await new Promise(r=>setTimeout(r,60));
          const cards=[...document.querySelectorAll('#guideGrid .birdCard')];
          return {initial,first,second,picks,t1,t2,s1,s2,l1,l2,hasNext,hasUnseenBtn,progress,
            guide:{count:cards.length,allUnseen:cards.length>0&&cards.every(c=>c.classList.contains('unseen'))}};
        });
        assert.ok(r.initial.resident!=null,'no resident target on a fresh guide');
        assert.equal(r.initial.pending,r.initial.resident,'fresh target should start with the first resident');
        assert.equal(r.picks.length,2,'not enough off-stage visitors to test');
        assert.equal(r.first,r.picks[0],'pending should pick the first missing off-stage visitor');
        assert.equal(r.second,r.picks[1],'after photographing it, pending should advance to the next missing visitor');
        assert.equal(r.s1.watch,r.first);assert.equal(r.s1.limit,r.l1);assert.ok(r.l1>=5&&r.l1<=16);
        assert.equal(r.s2.watch,r.second);assert.equal(r.s2.limit,r.l2);
        assert.match(r.t1,new RegExp('守候中 · \\d+/'+r.l1+' 轮'));
        assert.match(r.t2,new RegExp('守候中 · \\d+/'+r.l2+' 轮'));
        assert.equal(r.hasNext,true,'target panel should offer 下一只未拍');
        assert.equal(r.hasUnseenBtn,true,'target panel should offer 只看未拍');
        assert.equal(r.progress,true,'target panel should show the unseen count');
        assert.equal(r.guide.allUnseen,true,'只看未拍 should list only unseen cards');
        // Gate rules: with only 稀有/珍稀 left, the gate hands out no auto
        // target and no rare daily tip; walking into the mountain restores both.
        const g=await p.evaluate(()=>{
          if(dialog.open)dialog.close();
          const lb=localBirds(4);
          mountainRecords.clear();
          for(const b of lb)if(Wildlife.present(b.id,Atlas.season)&&(b.tier??0)<2)mountainRecords.add(b.id);
          const tip=Encounters.bulletin();
          const gate={zone:Shushan.zone(cam.x,cam.z),hab:Encounters.habitat(cam),atGate:Encounters.atGate(),
            pending:pending(4)??null,tipTier:tip?tip.tier:null};
          targets(4);
          const panelEvery=document.querySelector('#dialog').innerText;
          const hint=panelEvery.includes('山门口只有常见和少见鸟');
          if(dialog.open)dialog.close();
          cam.x=Shushan.stations[13].x;cam.z=Shushan.stations[13].z;cam.y=Shushan.floor(cam.x,cam.z)+1.72;
          const dp=pending(4)??null;
          return {gate,hint,deep:{zone:Shushan.zone(cam.x,cam.z),hab:Encounters.habitat(cam),atGate:Encounters.atGate(),pending:dp,
            tier:dp!=null?birds[dp].tier:null}};
        });
        assert.equal(g.gate.zone,22,'fresh Shushan entry should be 北门');
        assert.equal(g.gate.hab,'gate');assert.equal(g.gate.atGate,true);
        assert.equal(g.gate.pending,null,'gate must not auto-target a 稀有/珍稀 bird');
        assert.ok(g.gate.tipTier==null||g.gate.tipTier<2,'gate daily tip must stay common/uncommon');
        assert.equal(g.hint,true,'gate target panel should explain the rarity pause');
        assert.equal(g.deep.hab,'deep');assert.equal(g.deep.atGate,false);
        assert.ok(g.deep.tier>=2,'leaving the gate should restore a 稀有/珍稀 target');
        assert.deepEqual(errors,[]);
        console.log(w+'x'+h,'PASS next target: pending resumes off-stage visitors, watch progress, unseen guide and gate rarity',JSON.stringify({first:r.first,second:r.second,limits:[r.l1,r.l2],guide:r.guide.count,gateTier:g.deep.tier}));
      }finally{await p.close()}
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
