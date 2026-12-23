// node tests/isolated.cjs tests/voice-credits.cjs http://127.0.0.1:PORT/ [report.json]
// Read the rendered species pages, including species without a recording. Never
// substitute an audio recording, a catalog row or a call to Guide.detail.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const rows=require('../art/recordings.json'),url=new URL(process.argv[2]);
assert.ok(url.protocol==='http:'&&url.hostname==='127.0.0.1');
(async()=>{
  const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined}),report=[];
  try{
    for(const [width,height] of [[844,390],[1366,768]]){
      const isMobile=width===844,errors=[];
      const p=await b.newPage({viewport:{width,height},isMobile,hasTouch:isMobile,reducedMotion:'reduce'});
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(url.href,{waitUntil:'domcontentloaded'});
      await p.click('#homeGuide');
      const seen=new Map();
      for(;;){
        const ids=await p.locator('#guideGrid [data-id]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.id)));
        assert.ok(ids.length);
        for(const id of ids){
          assert(!seen.has(id));
          const card=await p.evaluate(id=>{
            document.querySelector('#guideGrid [data-id="'+id+'"]').click();
            const area=document.getElementById('voiceCredit');
            area.scrollIntoView({block:'center',behavior:'instant'});
            const links=[...area.querySelectorAll('a')].map(a=>({href:a.href,text:a.innerText,visible:a.getClientRects().length>0}));
            const card={id,title:document.getElementById('panelTitle').innerText,credit:area.innerText,
              audio:!!document.getElementById('hear'),links};
            document.getElementById('back').click();
            return card;
          },id);
          seen.set(id,card);
          const row=rows.find(r=>r.id===id);
          if(!row){
            assert(id>=360||[47,51].includes(id));assert(!card.audio);assert.equal(card.links.length,0);
            assert.match(card.credit,/暂无可用的同种实录/);
          }else{
            assert.ok(card.audio&&card.links.every(l=>l.visible),id+' playback and credit');
            assert.deepEqual(card.links.map(l=>l.href),[row.url,row.licenseUrl],String(id));
            assert.ok(card.links[0].text.includes(row.author)&&card.links[1].text===row.license,JSON.stringify(card));
            assert.ok(card.credit.includes(Number(row.duration).toFixed(2)+' 秒'));
            assert.match(card.credit,/截取、低频降噪、音量调整、首尾淡化/);
          }
        }
        if(await p.locator('#guideNext').isDisabled())break;
        await p.click('#guideNext');
      }
      assert.equal(seen.size,420);assert.equal(rows.length,358);assert.deepEqual(errors,[]);
      report.push({width,height,cards:[...seen.values()]});
      console.log('PASS',width,'420 rendered guide entries, 358 author and licence pairs, 62 silent');
      await p.close();
    }
    if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2));
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
