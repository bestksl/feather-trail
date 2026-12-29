// node tests/isolated.cjs tests/field-insects.cjs [--desktop|--touch] [--heng]
// TEST_URL overrides the built offline game. Each run uses an empty guest profile.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

const url=new URL(process.env.TEST_URL||pathToFileURL(path.resolve(__dirname,'../旷野之翼.html')));
assert.ok(['file:','https:','http:'].includes(url.protocol));
// The first mountain patch is at the north gate, not the old ring-road viewpoint.
const place=process.argv.includes('--heng')?7:4;
url.search='?season=summer';

async function walkBack(p,touch){
  const start=await p.evaluate(()=>[cam.x,cam.z]);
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
    await p.waitForFunction(([x,z])=>Math.hypot(cam.x-x,cam.z-z)>4,start);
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
    await tap('[data-scene="'+place+'"]');
    await tap('#enterSite:enabled');await tap('#startGame');
    await field();
    await p.waitForFunction(()=>clock>1.8);
    assert.equal(await p.locator('#insectHint,#insectMark').count(),0);
    // Face the mountain flower away from the minimap before recording
    // the starting pose. At Heng keep the unmodified spawn orientation.
    if(place===4)await p.evaluate(()=>{
      if(!FieldInsects.current?.root.visible)throw Error('No insect at the mountain entrance');
      const {x,z}=FieldInsects.current.point;
      cam.yaw=Math.atan2(x-cam.x,cam.z-z);World.project();
      // 5.0 starts on a wide, paved forecourt. Walk to the lawn, using
      // normal collision checks instead of placing a flower in the road.
      if(Shushan.v5){
        const distance=()=>Math.hypot(x-cam.x,z-cam.z);
        for(let i=0;i<180&&distance()>2.55;i++)World.walk(0,1,1/60,false);
        World.walk(0,0,1/60,false);
        if(distance()>2.55)throw Error('The new gate blocks the first insect');
      }
    });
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
      assert.equal(state.place,place,label+' changed map');
      assert.ok(state.canvas&&state.scene,label+' replaced the canvas or scene');
      assert.equal(state.count,1,label+' visible insect count');
      assert.ok(state.subject,label+' replaced the insect');
      assert.ok(state.birds,label+' lost the bird population');
      if(checkPose)assert.ok(state.samePose,label+' moved or turned the player');
    };
    await sameField('near',true);
    await capture('near');
    await tap('#macroOpen');await tap('[data-loadout=macro]');
    await p.waitForFunction(()=>!KitSwap.busy&&FieldInsects.searching&&!Macro.active);
    await p.waitForFunction(()=>Math.abs(cam.pitch+.42)<1e-5&&$('toast').offsetWidth>0);
    const hint=await p.locator('#toast').boundingBox();
    assert.ok(hint.x+hint.width<viewport.width*.35||hint.x>viewport.width*.65,'hint in central view');
    await capture('flower');
    const pos=await p.evaluate(()=>{
      const v=FieldInsects.current.bug.root.getWorldPosition(new THREE.Vector3()).project(World.field.camera);
      return [cam.w*(1+v.x)/2,cam.h*(1-v.y)/2];
    });
    await ref.evaluate(r=>{r.origin=r.pose()});
    if(touch)await p.touchscreen.tap(...pos);else await p.mouse.click(...pos);
    await p.waitForFunction(()=>Macro.active&&!KitSwap.busy&&document.querySelector('#microAf.locked')?.offsetWidth);
    await sameField('macro',false);
    // A separate frozen bird scene would also preserve identity. Check the live clock.
    const t=await p.evaluate(()=>clock);
    await p.waitForFunction(t=>Macro.active&&clock>t+.2&&group.length>0,t);
    await capture('macro');
    await p.locator('#microAf.locked').waitFor({state:'visible'});
    const charge=await p.evaluate(()=>CameraPower.left);
    await tap('#microShoot');
    await p.locator('#microReceipt').waitFor({state:'visible'});
    await p.waitForFunction(()=>document.querySelector('#microReceipt img')?.naturalWidth>0);
    assert.equal(await p.evaluate(()=>MacroAlbum.count),1);
    await sameField('photo',false);
    await tap('#microTele');await tap('[data-loadout=tele]');
    await field();
    await sameField('tele',true);
    assert.equal(await p.evaluate(()=>CameraPower.left),charge-1,'both cameras share one pack');

    assert.ok(await p.locator('#insectHint').isHidden(),'repeat notification after shooting');
    assert.ok(await p.evaluate(()=>{
      const v=FieldInsects.current.bug.root.getWorldPosition(new THREE.Vector3()).project(World.field.camera);
      return FieldInsects.focusDistance(cam.w*(1+v.x)/2,cam.h*(1-v.y)/2,8.6)<4&&
        FieldInsects.focusDistance(cam.w,0,8.6)===8.6;
    }),'lens should only resolve an insect under the focus point');
    await walkBack(p,touch);
    const far=await p.evaluate(()=>[cam.x,cam.z,cam.yaw,cam.pitch]);
    await tap('#macroOpen');await tap('[data-loadout=macro]');
    await p.waitForFunction(()=>!KitSwap.busy&&FieldInsects.searching&&!Macro.active);
    assert.doesNotMatch(await p.textContent('#toast'),/前方|身后|左侧|右侧|[0-9] m/);
    await capture('search');
    assert.ok(await ref.evaluate((r,id)=>ready&&!Macro.active&&!KitSwap.busy&&cam.place===id&&
      World.field.scene===r.scene&&document.getElementById('scene')===r.canvas,place),'distant macro opened a separate scene');
    assert.deepEqual(await p.evaluate(()=>[cam.x,cam.z,cam.yaw,cam.pitch]),far);
    await tap('#macroOpen');await tap('[data-loadout=tele]');
    await field();
    assert.ok(await p.evaluate(()=>!FieldInsects.searching),'cannot stow macro');
    assert.deepEqual(errors,[]);
    console.log('PASS',place,url.protocol,touch?'touch':'desktop','shared field, one insect, moving clock, local photo, return and manual search');
  }finally{await context.close()}
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined});
  try{
    if(!process.argv.includes('--touch'))await exercise(browser,false);
    if(!process.argv.includes('--desktop'))await exercise(browser,true);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
