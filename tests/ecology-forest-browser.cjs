// node tests/isolated.cjs tests/ecology-forest-browser.cjs [capture directory]
// Look for a real summer nest and an unobstructed, walkable camera position.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const version=process.env.XY_V4?4:5;
  const browser=await chromium.launch({headless:true,args:['--mute-audio']});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.host!=='forest.test')return r.abort();
      if(u.pathname.startsWith('/api/'))return r.fulfill({json:{enabled:false}});
      const file=path.join('web',u.pathname==='/'?'index.html':u.pathname);
      return fs.existsSync(file)?r.fulfill({path:file}):r.fulfill({status:404});
    });
    await page.goto('https://forest.test/?map=shushan&v='+version+'&season=summer',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4,null,{timeout:100000});
    await page.evaluate(()=>World.preload([22]));
    const result=await page.evaluate(({version,capture})=>{
      const nestList=Shushan.nests();
      if(!!Shushan.v5!==(version===5)||!nestList.length)throw Error('wrong survey or missing summer nests');
      const {scene,renderer}=World.field;
      const heads=scene.children.filter(o=>o.name==='乌鸫雏鸟');
      const worm=scene.getObjectByName('亲鸟衔虫');
      for(const n of nestList)for(const angle of [0,.36,-.36,.72,-.72]){
        const x=n.x+3*Math.sin(angle),z=n.z+3*Math.cos(angle);
        if(!Shushan.walkable(x,z)||!World.clear(x,z,.34))continue;
        const y=Shushan.floor(x,z)+1.62;
        Object.assign(cam,{x,y,z,mm:135,frame:1,yaw:Math.atan2(n.x-.1-x,z-n.z),pitch:Math.atan2(n.y+.24-y,3)});
        const rows=[];
        for(const phase of [2.28,3,4.08,4.33,6.9,7.72,14,28.08]){
          const t=24+phase-n.offset,g=World.flock(t);
          const b=g.find(b=>String(b.key).startsWith('brood-'));
          const seen=b&&World.eyeVisible(b,g);
          World.draw(t,g,b?.key??null,1,true);
          const gap=b?.gait&&heads[0].localToWorld(new THREE.Vector3(-.039,-.006,0)).distanceTo(b.rig.bill);
          const image=capture&&[3,4.08,6.9].includes(phase)?renderer.domElement.toDataURL('image/jpeg',.92):undefined;
          rows.push({phase,stage:b?.stage,seen,gap,gape:heads[0].children[0].scale.y,worm:worm.visible,image});
        }
        if(rows[2].seen&&rows[2].worm&&rows[0].stage&&rows[5].stage)
          return {site:Shushan.stations[n.stop].name,count:nestList.length,x,y,z,rows};
      }
      throw Error('no clear view across '+nestList.length+' broods');
    },{version,capture:!!process.argv[2]});
    assert.deepEqual(errors,[]);
    const {rows}=result;
    if(process.argv[2]){
      fs.mkdirSync(process.argv[2],{recursive:true});
      for(const row of rows)if(row.image){
        fs.writeFileSync(path.join(process.argv[2],'brood-'+row.phase+'.jpg'),Buffer.from(row.image.split(',')[1],'base64'));
        delete row.image;
      }
    }
    console.log(result);
    assert.deepEqual(rows.map(r=>r.stage),['归巢','守巢','喂雏','喂雏','守巢','离巢',undefined,'喂雏']);
    for(const i of [2,7])assert.ok(rows[i].seen&&rows[i].gap<.004&&rows[i].gape>.97&&rows[i].worm);
    assert.ok(!rows[3].worm&&rows[4].gape<.3);
    console.log('PASS v'+version+' summer parent, active gape, worm handoff, eye visibility and repeat exposure');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
