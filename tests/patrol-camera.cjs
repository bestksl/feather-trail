// UI and album integration. Only rotate the camera and use the game's
// viewfinder, autofocus, exposure and macro tools. No spawned birds.
'use strict';
const assert=require('node:assert/strict');
module.exports=async({finale,p,tap,open,close,select,record,completed,state,wait,save,url,build,waitScene})=>{
  async function visit(map,i){
    await p.goto(url+'?map='+map+'&season=summer'+build,{waitUntil:'domcontentloaded'});
    await waitScene(i);
    if(await p.evaluate(()=>AutoShot.active))await tap('#autoShot');
  }
  async function capture(what,omit=[]){
    const photo=await p.evaluate(async({what,omit})=>{
      const frame=()=>new Promise(r=>requestAnimationFrame(r));
      const start=performance.now(),initial=cam.yaw;
      const meets=b=>b&&!b.caseBird&&!omit.includes(b.id)&&
        (what==='fly'?b.flight:what==='rest'?!b.flight:what==='water'?Wildlife.waterside(b.id):
          what==='forest'?!Wildlife.waterside(b.id):true);
      let turns=0;
      const seen=new Set(),events={tries:0,lifted:0,finder:0,snaps:0};
      const eye=b=>[b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]];
      while(performance.now()-start<22500){
        lower(true);
        cam.yaw=[initial,0,1.19,Math.PI,-Math.PI/2,2.39,-2.39,-.8][turns%8];
        cam.pitch=what==='fly'?.11:turns%3===1?.17:.005;
        turns++;World.project();await frame();await frame();
        const options=group.filter(b=>meets(b)&&b.visible&&World.eyeVisible(b,group)).sort((a,b)=>b.sw-a.sw);
        options.forEach(o=>seen.add(o.id));
        const b=options.find(o=>o.key===6)??options[turns%options.length];if(!b)continue;
        events.tries++;lift('toggle',...eye(b));if(hold)events.lifted++;
        for(let i=0;i<82&&(hold||travel);i++){
          await frame();
          if(travel)continue;
          events.finder++;
          if(what==='fly'&&(i<4||i===10))setZoom(Math.round(b.depth*20));
          const v=group.find(o=>o.key===b.key);
          if(!v)break;
          if(lock===b.key&&meets(v)&&World.eyeVisible(v,group)&&!shooting){
            events.snaps++;
            const old=photos[0]?.id;
            await shoot(false);
            const actual=photos[0];
            if(actual?.id&&actual.id!==old&&actual.trigger==='manual'&&actual.bird===b.id){
              lower(true);return {turns,id:actual.id,bird:actual.bird,place:actual.place};
            }
          }
          if(v.flight){[cam.yaw,cam.pitch]=World.point(...eye(v));World.project()}
        }
      }
      lower(true);return {error:[what,turns,Array.from(seen),events,ready,Endurance.canAim(),AutoShot.active,CameraPower.left,photos[0]?.bird]};
    },{what,omit});
    assert.ok(photo.id,JSON.stringify(photo));console.log('manual',what,photo.bird,photo.place);
    await wait(430);
    return photo;
  }
  await select(1,'web');
  await visit('laoshan',6);
  const bird=await capture('rest');
  await p.waitForFunction(k=>!!JSON.parse(localStorage.getItem(k)).rows.web,save);
  assert.equal((await state()).rows.web.picks[0].capture,bird.id);
  await visit('shushan',4);
  await require('./find-insect.cjs')(p);
  await tap('#macroOpen');await tap('[data-loadout=macro]');
  await p.waitForFunction(()=>!KitSwap.busy&&(Macro.active||FieldInsects.searching));
  if(!await p.evaluate(()=>Macro.active)){
    const [x,y]=await p.evaluate(()=>{
      const v=FieldInsects.current.bug.root.getWorldPosition(new THREE.Vector3()).project(World.field.camera);
      return [cam.w*(1+v.x)/2,cam.h*(1-v.y)/2];
    });
    await p.touchscreen.tap(...(p.viewportSize().width<p.viewportSize().height?[p.viewportSize().width-y,x]:[x,y]));
  }
  await p.locator('#microAf.locked').waitFor({state:'visible'});
  await tap('#microShoot');
  await p.waitForFunction(k=>!!JSON.parse(localStorage.getItem(k)).rows.web.done,save);
  assert.match((await state()).rows.web.picks[1].capture,/^micro-/);
  await tap('#microTele');await tap('[data-loadout=tele]');
  await p.waitForFunction(()=>!KitSwap.busy&&!Macro.active);
  await open();await completed('web');await record('15-foodweb');await tap('#seeTask');
  await select(1,'divide');await close();
  await capture('forest');
  await visit('beiyanhu',8);
  await capture('water');
  await open();await completed('divide');await tap('#seeTask');
  await select(1,'flight');await visit('laoshan',6);
  await capture('rest');await capture('fly');
  await open();await completed('flight');await tap('#seeTask');
  await select(1,'trio');await close();
  const ids=[];
  for(let i=0;i<3;i++){
    ids.push((await capture('any',ids)).bird);
    assert.equal((await state()).rows.trio.n,i+1);
  }
  await open();await completed('trio');await tap('#seeTask');await record('16-survey-done');
  if(finale)assert.match(await p.innerText('#panel'),/山湖守护者/);
  assert.equal(new Set(ids).size,3);
  console.log('PASS four surveys with real exposures from three maps and the macro album');
};
