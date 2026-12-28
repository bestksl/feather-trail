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
      for(const n of nestList)for(const angle of [.42,-.42,0,.72,-.72]){
        const x=n.x+3*Math.sin(angle),z=n.z+3*Math.cos(angle);
        if(!Shushan.walkable(x,z)||!World.clear(x,z,.34))continue;
        const y=Shushan.floor(x,z)+1.62;
        Object.assign(cam,{x,y,z,mm:225,frame:1,yaw:Math.atan2(n.x-.075-x,z-n.z),pitch:Math.atan2(n.y+.145-y,3)});
        const rows=[];
        for(const phase of [2.28,2.79,3,4.08,4.33,4.53,5.13,6.9,7.72,14,28.08,52.08,76.08]){
          const t=24+phase-n.offset,g=World.flock(t);
          const b=g.find(b=>String(b.key).startsWith('brood-'));
          const seen=b&&World.eyeVisible(b,g);
          if(phase!==14&&!seen)break;
          World.draw(t,g,b?.key??null,1,true);
          const chick=b?.action?.chick;
          const gap=b?.gait&&heads[chick].children[0].localToWorld(new THREE.Vector3(-.039,-.006,0)).distanceTo(b.rig.bill);
          const image=capture&&[2.79,3,4.08,4.53,5.13,6.9,28.08,52.08].includes(phase)?renderer.domElement.toDataURL('image/jpeg',.95):undefined;
          const mouths=heads.map(h=>+h.children[0].scale.y.toFixed(3));
          const rise=chick!=null?heads[chick].position.y-n.y:null;
          rows.push({phase,stage:b?.stage,seen,chick,gap,mouths,rise,length:b?.length,worm:worm.visible,image});
        }
        if(rows.length===13&&[3,10,11,12].every(i=>rows[i].seen&&rows[i].worm)&&rows[0].stage&&rows[8].stage)
          return {site:Shushan.stations[n.stop].name,count:nestList.length,cupScale:heads[0].scale.x,x,y,z,rows};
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
    console.log(JSON.stringify(result));
    assert.deepEqual(rows.map(r=>r.stage),['归巢','守巢','守巢','喂雏','喂雏','喂雏','守巢','守巢','离巢',undefined,'喂雏','喂雏','喂雏']);
    const contacts=[3,10,11,12].map(i=>rows[i]);
    for(const r of contacts){
      assert.ok(Math.abs(r.length-.285)<.001,'calibrated adult length');
      assert.ok(r.seen&&r.gap<.004&&r.mouths[r.chick]>.97&&r.worm);
    }
    assert.equal(new Set(contacts.slice(0,3).map(r=>r.chick)).size,3);
    assert.equal(rows[3].chick,rows[12].chick);
    assert.ok(Math.max(...rows[0].mouths)-Math.min(...rows[0].mouths)>.3);
    assert.ok(!rows[4].worm&&rows[5].mouths.every((v,j)=>j===rows[5].chick?v<.3:v>.65));
    assert.equal(result.cupScale,.62);
    assert.ok(rows[5].rise-rows[6].rise>.045*result.cupScale&&rows[7].mouths.every(v=>v<.3));
    if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],'brood.json'),JSON.stringify(result,null,2));
    console.log('PASS v'+version+' summer parent, active gape, worm handoff, eye visibility and repeat exposure');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
