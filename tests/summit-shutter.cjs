'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const out=(process.env.XY_CAPTURE||'work/peak-raptors')+'/';
fs.mkdirSync(out,{recursive:true});
const site=new URL(process.argv[2]);
assert.equal(site.hostname,'127.0.0.1');
(async()=>{
  const browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>{if(errors.length<3)console.log(e.message);errors.push(e.message)});
  page.on('response',r=>{if(!r.ok()&&r.status()!==304)console.log(r.status(),r.url().slice(-45))});
  const screen=name=>page.screenshot({path:out+name+'.png'});
  try{
    await page.goto(site.href);
    await page.click('[data-season=summer]');await page.click('#enterSite');await page.click('#startGame');
    await page.waitForFunction(()=>ready&&!dialog.open&&cam.place===4);
    await page.click('#minimap');await page.click('#mapStops');
    await screen('map');
    await page.click('[data-stop="5"]');
    await require('./finish-ride.cjs')(page,5);
    await page.waitForFunction(()=>!dialog.open&&group.some(b=>b.key==='soar-164'));
    assert.equal(await page.locator('#flyMode').count(),0);
    await page.waitForFunction(()=>$('toast').hidden);
    await screen('summit');
    // Set the long lens before the first tracking pass. Repeated zoom key
    // events mid-pan let the bird leave the view on a slow device.
    for(let i=0;i<14;i++)await page.keyboard.press('=');
    for(const id of [164,166]){
      const key='soar-'+id;
      const top=await page.evaluate(()=>({cam:[cam.x,cam.y,cam.z,cam.yaw,cam.pitch],ready:group.filter(b=>String(b.key).startsWith('soar-')).map(b=>[b.key,b.sw,b.sh,World.eyeVisible(b,group)])}));
      console.log(top);
      let saved=false;
      for(let turn=0;turn<5&&!saved;turn++){
        const loc=await page.evaluate(key=>{
          const b=group.find(b=>b.key===key);
          if(!b||!World.eyeVisible(b,group))return;
          return {x:b.left+b.sw*b.eye[0],y:b.sy+b.sh*b.eye[1]};
        },key);
        if(!loc){await page.waitForTimeout(380);continue}
        let {x,y}=loc;
        await page.mouse.move(x,y);
        await page.mouse.down({button:'right'});
        try{
          await page.waitForFunction(()=>!!hold&&!travel,null,{timeout:2200});
          if(await page.evaluate(()=>tele!==800))for(let i=0;i<14;i++)await page.keyboard.press("=");
          let n=0,aimed=false,lastEye;
          for(let i=0;i<16;i++){
            const status=await page.evaluate(key=>{
              const b=group.find(o=>o.key===key);
              if(!b)return;
              const k=.94; // default unlocked finder pixels
              return {dx:(b.left+b.sw*b.eye[0]-cam.w/2)/k,dy:(b.sy+b.sh*b.eye[1]-cam.h/2)/k,locked:lock===key,frames:photos.length};
            },key);
            if(!status)break;
            n=status.frames;
            if(status.locked&&Math.hypot(status.dx,status.dy)<10){aimed=true;break}
            if(Math.hypot(status.dx,status.dy)>2){
              // Lead by one mouse sample. At 800 mm, aiming at the previous
              // eye position leaves a persistent error even with AF locked.
              const eye=[x+status.dx,y+status.dy];
              x=eye[0]+(lastEye?eye[0]-lastEye[0]:0);
              y=eye[1]+(lastEye?eye[1]-lastEye[1]:0);
              lastEye=eye;
              if(x<0||x>1440||y<0||y>810)break;
              await page.mouse.move(x,y);
            }
            await page.waitForTimeout(32);
          }
          if(!aimed)continue;
          await page.keyboard.press('Space');
          await screen('evf-'+id);
          try{await page.waitForFunction(n=>photos.length>n&&!shooting,n,{timeout:2100})} catch{continue}
          const shot=await page.evaluate(id=>{
            const p=photos.find(p=>p.bird===id);
            if(!p)return;
            const {bird,src,flight,score,mm,pan,place,season}=p;
            return {bird,src,flight,score,mm,pan,place,season};
          },id);
          if(!shot)continue;
          const {src,...meta}=shot;
          assert.ok(shot.mm===800&&shot.flight&&shot.pan&&shot.place===4&&shot.season===1);
          fs.writeFileSync(out+id+'.jpg',Buffer.from(src.split(',')[1],'base64'));
          console.log('Saved',meta);
          saved=true;
        }finally{
          await page.mouse.up({button:'right'});await page.waitForFunction(()=>!hold&&!travel);
          await page.mouse.move(720,405);await page.waitForTimeout(450)
        }
      }
      assert.ok(saved,'Could not photograph '+id);
    }
    assert.deepEqual(errors,[]);
  }catch(e){
    console.error(await page.evaluate(()=>({ready,place:cam.place,errors:document.querySelector('#error')?.innerText,group:group.map(b=>b.key)})).catch(()=>null));
    await screen('error');
    throw e;
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
