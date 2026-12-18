// node tests/isolated.cjs tests/field-insects.cjs [--desktop|--touch]
// TEST_URL overrides the built offline game. Each run uses an empty guest profile.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

const url=new URL(process.env.TEST_URL||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
assert.ok(['file:','https:','http:'].includes(url.protocol));
url.search='?season=summer'; // Use the map picker, not the direct-entry route.

async function walkBack(p,touch){
  const start=await p.evaluate(()=>cam.z);
  let release;
  if(touch){
    const cdp=await p.context().newCDPSession(p);
    const input=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const r=await p.locator('#stick').boundingBox();
    assert.ok(r,'walking stick not visible');
    const at={x:r.x+r.width/2,y:r.y+r.height/2,id:1};
    await input('touchStart',[at]);
    await input('touchMove',[{...at,y:at.y+r.height*.32}]);
    release=()=>input('touchEnd',[]);
  }else{
    await p.keyboard.down('s');
    release=()=>p.keyboard.up('s');
  }
  try{
    await p.waitForFunction(z=>cam.z>z+4,start);
  }finally{await release()}
  await p.waitForFunction(()=>!rig.vx&&!rig.vy);
  await p.locator('#insectHint').waitFor({state:'hidden'});
}

async function exercise(browser,touch){
  const viewport=touch?{width:844,height:390}:{width:1366,height:768};
  const context=await browser.newContext({viewport,isMobile:touch,hasTouch:touch,serviceWorkers:'block',
    ignoreHTTPSErrors:true,offline:url.protocol==='file:'});
  const errors=[];
  // Keep all photos in the temporary browser profile, even on the live host.
  await context.routeWebSocket('**/*',ws=>{errors.push('unexpected live connection');return ws.close()});
  await context.route('**/*',route=>{
    const req=route.request(),target=new URL(req.url());
    if(!['GET','HEAD'].includes(req.method())||target.origin!==url.origin){
      errors.push('blocked '+req.method()+' '+target.pathname);
      return route.abort();
    }
    if(target.pathname==='/api/me')return route.fulfill({json:{enabled:false}});
    if(/^\/(api|live)(\/|$)/.test(target.pathname))return route.abort();
    return route.continue();
  });
  const p=await context.newPage();
  p.setDefaultTimeout(16000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/GL_INVALID|CONTEXT_LOST|Shader Error/.test(m.text()))errors.push(m.text().slice(0,160))});
  const tap=selector=>touch?p.tap(selector):p.click(selector);
  const field=()=>p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!Macro.active&&!KitSwap.busy&&!travel&&!dialog.open,null,{timeout:85000});
  const capture=async tag=>{
    if(process.env.XY_CAPTURE)await p.screenshot({path:path.join(process.env.XY_CAPTURE,'field-'+tag+'-'+viewport.width+'.jpg'),quality:92});
  };
  try{
    await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
    await tap('[data-scene="4"]');
    await tap('#enterSite:enabled');await tap('#startGame');
    await field();
    await p.locator('#insectHint').waitFor({state:'visible'});
    const ref=await p.evaluateHandle(()=>{
      const scene=World.field.scene,canvas=document.getElementById('scene');
      const insects=()=>{
        const visible=[];
        scene.traverseVisible(o=>{if(o.name==='field-insect')visible.push(o)});
        return visible;
      };
      const pose=()=>[cam.x,cam.y,cam.z,cam.yaw,cam.pitch];
      return {canvas,scene,insects,subject:insects()[0],pose,origin:pose()};
    });
    const sameField=async (label,checkPose)=>{
      const state=await ref.evaluate(r=>{
        const visible=r.insects();
        return {place:cam.place,canvas:r.canvas===document.getElementById('scene')&&r.canvas.isConnected,
          scene:r.scene===World.field.scene,count:visible.length,subject:visible.includes(r.subject),
          birds:group.some(b=>Number.isInteger(b.id)&&birds[b.id]),samePose:r.pose().every((v,i)=>Math.abs(v-r.origin[i])<1e-6)};
      });
      assert.equal(state.place,4,label+' left Shushan');
      assert.ok(state.canvas&&state.scene,label+' replaced the canvas or scene');
      assert.equal(state.count,1,label+' visible insect count');
      assert.ok(state.subject,label+' replaced the insect');
      assert.ok(state.birds,label+' lost the bird population');
      if(checkPose)assert.ok(state.samePose,label+' moved or turned the player');
    };
    await sameField('near',true);
    await capture('near');
    // Look down towards the flower. The marker must follow its projected
    // position, not the centre of the HUD. Restore the view for the swap.
    await ref.evaluate(r=>{
      const a=FieldInsects.current.point;
      cam.yaw=Math.atan2(a.x-cam.x,cam.z-a.z)-.2;
      cam.pitch=-.6;World.project();
    });
    await p.locator('#insectMark').waitFor({state:'visible'});
    await capture('flower');
    await ref.evaluate(r=>{[, , , cam.yaw,cam.pitch]=r.origin;World.project()});
    await tap('#insectHint');
    await p.waitForFunction(()=>Macro.active&&!KitSwap.busy&&document.querySelector('#microAf.locked')?.offsetWidth);
    await sameField('macro',false);
    // A separate frozen bird scene would also preserve identity. Check the live clock.
    const t=await p.evaluate(()=>clock);
    await p.waitForFunction(t=>Macro.active&&clock>t+.2&&group.length>0,t);
    await capture('macro');
    await p.locator('#microAf.locked').waitFor({state:'visible'});
    await tap('#microShoot');
    await p.locator('#microReceipt').waitFor({state:'visible'});
    await p.waitForFunction(()=>document.querySelector('#microReceipt img')?.naturalWidth>0);
    assert.equal(await p.evaluate(()=>MacroAlbum.count),1);
    await sameField('photo',false);
    await tap('#microTele');
    await field();
    await sameField('tele',true);

    assert.ok(await p.locator('#insectHint').isHidden(),'repeat notification after shooting');
    await walkBack(p,touch);
    const far=await p.evaluate(()=>[cam.x,cam.z,cam.yaw,cam.pitch]);
    await tap('#macroOpen');
    await p.waitForFunction(()=>['toast','insectHint'].some(id=>{
      const el=document.getElementById(id);
      return el?.offsetWidth&&/前方|后方|左侧|右侧|左边|右边|往前|向前/.test(el.textContent);
    }));
    await capture('direction');
    assert.ok(await ref.evaluate(r=>ready&&!Macro.active&&!KitSwap.busy&&cam.place===4&&
      World.field.scene===r.scene&&document.getElementById('scene')===r.canvas),'distant macro opened a separate scene');
    assert.deepEqual(await p.evaluate(()=>[cam.x,cam.z,cam.yaw,cam.pitch]),far);
    await tap('#insectHint');
    assert.ok(await p.locator('#insectHint').isHidden(),'cannot dismiss manual directions');
    assert.deepEqual(errors,[]);
    console.log('PASS',url.protocol,touch?'touch':'desktop','shared field, one insect, moving clock, local photo, return and distance hint');
  }finally{await context.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    if(!process.argv.includes('--touch'))await exercise(browser,false);
    if(!process.argv.includes('--desktop'))await exercise(browser,true);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
