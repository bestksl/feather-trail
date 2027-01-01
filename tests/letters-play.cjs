// Two regular outings. No award injection, time travel or camera / flock edits.
// node tests/isolated.cjs tests/letters-play.cjs [file:///... or http://127.0.0.1:...]
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const url=new URL(process.argv[2]||pathToFileURL(path.resolve('旷野之翼.html')));
assert.ok(url.protocol==='file:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
url.searchParams.set('season','summer');
const output=process.env.XY_CAPTURE;
if(output)fs.mkdirSync(output,{recursive:true});
async function play(browser,touch){
  const width=touch?844:1280,height=touch?390:720;
  const ctx=await browser.newContext({isMobile:touch,hasTouch:touch,viewport:{width,height},
    offline:url.protocol==='file:',serviceWorkers:'block',deviceScaleFactor:1,acceptDownloads:true});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(8500);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,300))});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))});
  const capture=async label=>{
    if(!output)return;
    await p.waitForTimeout(230);
    await p.screenshot({path:path.join(output,width+'-'+label+'.jpg'),quality:92});
  };
  const wait=(fn,data,timeout=9000)=>p.waitForFunction(fn,data,{timeout});
  const click=sel=>touch?p.tap(sel):p.click(sel);
  const button=(name,value)=>'[data-po="'+name+'"]'+(value==null?'':'[data-value="'+value+'"]');
  const act=(...args)=>click(button(...args));
  const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(FieldAccount.key('field-letters-v1'))));
  const loaded=place=>wait(i=>ready&&!dialog.open&&cam.place===i&&!travel&&!hold,place,90000);
  const home=()=>wait(()=>document.getElementById('postOpen')?.disabled===false,null,45000);
  const saved=()=>p.evaluate(()=>photos.length);
  const choose=async i=>{
    await act('go',i);
    await loaded(i);
    assert.equal(await p.isVisible('#fieldMail'),true);
  };
  const stance=async low=>{
    if(await p.evaluate(()=>cam.crouched)!==low){
      if(touch)await click('#crouch');else await p.keyboard.press('Control');
    }
    await wait(n=>Math.abs(cam.stance-n)<.01,+low);
  };
  const cdp=await ctx.newCDPSession(p);
  const drag=async(dx,dy)=>{
    const x=width*.5,y=height*.45;
    if(touch){
      const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      await send('touchStart',[{x,y,id:1}]);
      for(let i=1;i<=5;i++)await send('touchMove',[{x:x-dx*i/5/1.55,y:y-dy*i/5/1.55,id:1}]);
      await send('touchEnd',[]);
    }else{
      await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:6});await p.mouse.up();
      await p.mouse.move(width/2,height/2);
    }
    await p.waitForTimeout(95);
  };
  const portrait=async()=>{
    const before=await saved();
    const raise=()=>touch?click('#af'):p.keyboard.press('q');
    if(!touch)await p.mouse.move(width/2,height/2);
    await raise();await wait(()=>hold&&!travel);
    if(touch)await click('#shutter');else await p.keyboard.press('Space');
    await wait(n=>!shooting&&photos.length>n,before);
    await raise();await wait(()=>!hold&&!travel);
    return p.evaluate(()=>({id:photos[0].id,bird:photos[0].bird,place:photos[0].place,mm:photos[0].mm}));
  };
  // Look for a real unobstructed eye in the wide view. The ordinary mouse
  // and shutter do the work. No forced focus, pose or spawn.
  const birdPhoto=async()=>{
    for(let n=0;n<16;n++){
      const point=await p.evaluate(()=>group.filter(b=>b.visible&&!b.flight&&b.eye&&World.eyeVisible(b,group))
        .sort((a,b)=>a.depth-b.depth).map(b=>({x:b.left+b.sw*b.eye[0],y:b.sy+b.sh*b.eye[1]}))
        .find(({x,y})=>document.elementFromPoint(x,y)?.id==='scene'));
      if(point){
        await p.mouse.move(point.x,point.y);await p.mouse.down({button:'right'});
        try{
          const lockOn=await wait(()=>hold&&!travel&&lock!=null,null,1900).catch(()=>null);
          if(lockOn){
            await capture('bird');
            await p.keyboard.down('Space');
            await wait(()=>photos.slice(0,3).filter(a=>a.bird!=null&&a.series&&a.series===photos[0].series).length===3,null,3100).catch(()=>null);
            await p.keyboard.up('Space');
          }
        }finally{
          await p.mouse.up({button:'right'});await wait(()=>!hold&&!travel&&!shooting);
        }
        if((await state()).pages[3]?.bird!=null)return;
      }
      await drag(-width*.26,0);
    }
    assert.fail('Could not photograph a bird on the flower path');
  };
  const inbox=async num=>{
    const s=await state();
    assert.equal(s.pages.length,num,'missing letter '+num+' '+JSON.stringify(s.pages.at(-1)));
    assert.equal(s.page,num-1);assert.ok(await p.isHidden('#postBoard'));
    assert.match(await p.textContent('#letterCue'),/回信/);
    await click('#task');assert.match(await p.textContent('.poFrom'),/回信/);
    await capture('reply'+num);
    console.log('PASS',width,'reply',num,s.pages.at(-1).kind,s.pages.at(-1).place);
    if(num===3){
      await act('also');assert.match(await p.textContent('.poFrom'),/许姨/);
      await act('finishJob');assert.deepEqual(await state(),s);
    }
    if(num!==10)await act('next');
  };
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});await home();
    await capture('map');
    if(!touch){
      await click('#enterSite');await click('[data-count="0"]');await click('#startGame');await loaded(4);
      assert.ok(await p.isHidden('#fieldMail'));
      await portrait();assert.equal(await state(),null,'Free explorers must leave no story save');
      await click('#task');assert.equal(await p.textContent('#panelTitle'),'拍摄目标');await click('#close');
      await click('#album');await click('#postDoor');
    }else await click('#postOpen');
    assert.equal(await state(),null);
    await capture('open');await choose(4);
    await capture('hud');
    await portrait();await inbox(1);await choose(4);
    if(touch)await click('#listen');else await p.keyboard.press('h');
    if((await state()).pages.length<2){
      await drag(0,height*.35);await portrait();
    }
    await inbox(2);await choose(4);
    await stance(true);await portrait();await inbox(3);
    const gate=(await state()).receipts;
    assert.ok(gate.north&&gate.crumb,'The gate forecourt and low shot earn the first seal');
    await capture('pencil');
    await act('pause');
    const previous=await state();assert.equal(previous.pin,'');
    assert.ok(await p.isHidden('#fieldMail'));await portrait();assert.deepEqual(await state(),previous);
    await p.reload({waitUntil:'domcontentloaded',timeout:60000});await home();
    assert.deepEqual(await state(),previous);
    if(!touch)await click('[data-scene="1"]');
    await click('#postOpen');
    if(touch){
      await act('choice','red');await choose(4);
      await drag(0,height*.35);const scenic=await portrait();assert.equal(scenic.bird,null);
    }else{
      await act('choice','blue');await choose(1);await birdPhoto();
      const result=await state();assert.ok(result.pages[3].bird!=null);
      console.log('PASS real AF',result.pages[3].bird,'burst',!!result.receipts.burst);
    }
    await inbox(4);await choose(touch?3:1);await portrait();await inbox(5);
    await choose(touch?3:1);await stance(false);await portrait();
    assert.equal((await state()).pages.length,5);
    await stance(true);await portrait();await inbox(6);
    await act('choice',touch?'pier':'lake');await choose(touch?6:8);
    await portrait();await inbox(7);await choose(touch?3:5);await portrait();await inbox(8);
    const place=touch?3:5;
    await choose(place);const first=await portrait();await inbox(9);
    await capture('turn');await choose(place);
    await wait(()=>$('letterCue').textContent.includes('再转'));
    // A second press at the same heading cannot solve the pair.
    await portrait();assert.equal((await state()).pages.length,9);
    for(let n=0;n<12;n++){
      const delta=await p.evaluate(()=>{
        const previous=JSON.parse(localStorage.getItem(FieldAccount.key('field-letters-v1'))).pages[8].yaw;
        return Math.abs(World.angle(cam.yaw-previous*Math.PI/180));
      });
      if(delta>2.4)break;
      const k=await p.evaluate(()=>World.scale());
      await drag(-Math.min(.28*width,.58*k),0);
    }
    await wait(()=>$('letterCue').textContent.includes('方向合适'));
    await capture('aligned');const second=await portrait();assert.notEqual(first.id,second.id);
    await inbox(10);await act('finish',touch?1:0);
    let s=await state();assert.equal(s.ending,touch?1:0);assert.equal(s.pin,'');
    assert.deepEqual(s.pages.slice(-2).map(page=>page.id),[first.id,second.id]);
    await capture('ending');await act('develop');await capture('darkroom');
    if(touch)await act('align');
    else{
      const r=await p.locator('#poRegister').boundingBox();
      await p.mouse.click(r.x+r.width*.5,r.y+r.height*.5);
    }
    await p.waitForSelector('.poBonus');s=await state();assert.ok(s.print37);
    await capture('developed');await act('print');
    const save=button('save');await p.waitForSelector(save+':enabled');
    const seals=await p.locator('#postInk option').count();
    assert.ok(seals>2,'An outing should yield at least one regular postmark plus the keepsake');
    assert.equal(await p.inputValue('#postInk'),'together');
    if(!touch)await p.selectOption('#postInk',{index:1});
    await p.waitForSelector(save+':enabled');
    await act('caption');
    const caption=touch?'这是今天我们一起看过的两边。':'等我跑过来，我们一起看。';
    await p.fill('#poCaption',caption);await act('apply');await p.waitForSelector(save+':enabled');
    assert.equal(await p.evaluate(str=>JSON.stringify(localStorage).includes(str),caption),false);
    await capture('card');const pending=p.waitForEvent('download');
    await act('save');const file=await pending;
    const jpeg=fs.readFileSync(await file.path());
    assert.ok(jpeg.length>20000&&jpeg[0]===255&&jpeg[1]===216);
    if(output)fs.writeFileSync(path.join(output,width+'-postcard.jpg'),jpeg);
    await act('swap');await p.waitForSelector(save+':enabled');
    await act('pick',0);await p.locator('[data-po="select"]:enabled').first()[touch?'tap':'click']();
    await p.waitForSelector(save+':enabled');
    await act('seals');await capture('seals');
    await act('jobs');await act('filter','replies');await capture('inbox');
    assert.equal(await p.locator('[data-po="reply"]').count(),Object.keys(s.receipts).length);
    await act('reply','crumb');await act('finishJob');
    await act('story');await act('archive');
    assert.equal(await p.locator('[data-po="letter"]:enabled').count(),10);
    await act('ending',s.ending);await act('archive');
    await act('letter',4);assert.match(await p.textContent('.poReply'),/回信/);
    await act('story');await act('restart');await act('cancel');
    assert.deepEqual(await state(),s);
    await p.reload({waitUntil:'domcontentloaded',timeout:60000});await home();await click('#postOpen');
    await act('print');await p.waitForSelector(save+':enabled');
    assert.deepEqual(await state(),s);
    if(!touch){
      // Only this ephemeral test profile. Delete the right print via the
      // ordinary album, recover with a different picture and actually replay.
      await click('#close');await click('[data-scene="4"]');
      await click('#enterSite');await click('#startGame');await loaded(4);
      assert.equal((await p.evaluate(()=>photos[0].id)),second.id);
      await click('#album');await click('[data-shot="0"]');await click('#remove');await click('#delete');
      await p.waitForSelector('#postDoor');await click('#postDoor');await act('print');
      assert.ok(await p.isVisible('.poNoPrint'));assert.ok(await p.isDisabled(save));
      await act('pick',1);await p.locator('[data-po="select"]:enabled').first().click();
      await p.waitForSelector(save+':enabled');assert.deepEqual(await state(),s);
      await act('story');await act('restart');await act('replay');
      const fresh=await state();
      assert.equal(fresh.pages.length,0);assert.equal(fresh.ends,1);assert.ok(fresh.print37);
      assert.deepEqual(fresh.receipts,s.receipts);assert.equal(fresh.ending,null);
      console.log('PASS missing original, substitute print, archive, restart and retained bonus');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS full story + darkroom',width,'JPEG',jpeg.length,'bytes',Object.keys(s.receipts).length,'requests,',seals-2,'regular seals + 1 bonus');
  }catch(e){
    await capture('error').catch(()=>{});
    console.log('failure',width,await p.evaluate(()=>[document.getElementById('panelTitle')?.textContent,document.getElementById('letterCue')?.textContent,typeof cam!=='undefined'?[cam.place,cam.yaw,cam.pitch]:null]).catch(()=>null),errors);
    throw e;
  }finally{await ctx.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{for(const touch of [false,true])await play(browser,touch)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
