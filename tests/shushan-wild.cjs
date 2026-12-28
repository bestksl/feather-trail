// node tests/isolated.cjs tests/shushan-wild.cjs [optional capture directory]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch();
  const out=process.argv[2];
  if(out)fs.mkdirSync(out,{recursive:true});
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('https://wild.test/**',r=>{
      const file=new URL(r.request().url()).pathname;
      // This route tests the original room forest and its brood clock.
      // v=4 selects the expanded map, which has no nests at these coordinates.
      if(file==='/dashu.js')return r.fulfill({contentType:'application/javascript',body:'/* local forest */'});
      return file==='/api/me'?r.fulfill({json:{enabled:false}}):r.fulfill({path:path.join('web',file==='/'?'index.html':file)});
    });
    await p.goto('https://wild.test/?map=shushan&v=4&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4);
    await p.evaluate(()=>World.preload([22,23,1,10,18,160,164,166]));
    const rows=await p.evaluate(()=>{
      const rows=[];
      const move=(x,z)=>Object.assign(cam,{x,z,y:Shushan.floor(x,z)+1.62,frame:1,mm:World.wide});
      const capture=(name,t,x,y,z,mm,key)=>{
        const dx=x-cam.x,dz=z-cam.z;
        cam.yaw=Math.atan2(dx,-dz);cam.pitch=Math.atan2(y-cam.y,Math.hypot(dx,dz));cam.mm=mm;
        const g=World.flock(t);
        const bird=g.find(b=>b.key===key);
        if(!bird)throw Error('lost '+key+' at '+t);
        const seen=World.eyeVisible(bird,g);
        World.draw(t,g,key,1,true);
        rows.push({name,id:bird.id,seen,stage:bird.stage,depth:bird.depth,
          image:World.field.renderer.domElement.toDataURL('image/jpeg',.95)});
      };
      const aim=(key,t,mm,name)=>{
        const candidates=[];
        Soaring.append(candidates,t,cam,(_,t,a,k)=>({...a,visible:true,key:k}),birds);
        const b=candidates.find(a=>a.key===key);
        capture(name,t,b.x,b.y+.24,b.z,mm,key);
      };
      // This feeding patch faces north. The new default gate faces south.
      move(0,16);cam.yaw=Shushan.stations[0].yaw;cam.pitch=Shushan.stations[0].pitch;
      const food=World.flock(.01).find(a=>String(a.key).startsWith('feed-')&&a.id===22);
      if(!food)throw Error('no bird on forest floor');
      for(const [i,t] of [.155,.465].entries()){
        capture('walk'+i,t,food.x+.065,food.y+.18,food.z,380,food.key);
        const step=World.flock(t).find(b=>b.key===food.key);
        if(step.stage!=='行走'||step.gait.feet[i].lift<.5||step.gait.feet[1-i].lift)
          throw Error('missing alternating steps');
      }
      capture('forage',.86,food.x,food.y+.18,food.z,380,food.key);
      const peck=World.flock(.86).find(b=>b.key===food.key);
      if(peck.stage!=='啄食'||Math.abs(peck.rig.bill.y-peck.y)>.018||
        Math.abs(peck.y-food.y)>.001||!World.eyeVisible(peck,[peck]))
        throw Error('bill missed ground or foot contact drifted');
      const hop=World.flock(1.92).find(b=>b.key===food.key);
      if(!hop||hop.stage!=='跳跃'||hop.y<food.y+.04||hop.x<=food.x||!World.eyeVisible(hop,[hop]))
        throw Error('missing forward hop or AF');
      move(-1,13.5);
      const flee=World.flock(1.4).find(b=>b.key===food.key);
      if(!flee?.flight)throw Error('feeding bird failed to flush');
      move(12,3);
      for(const [n,t] of [['dive',10.42],['strike',11.19],['fish',11.37]])aim('hunt-160',t,310,n);
      move(-20,89);
      aim('hunt-160',7.76,315,'lake');
      const tower=Shushan.tower;
      move(tower.x+4,tower.z);
      const angle=tower.start+tower.turn+tower.landing+20*(2*Math.PI-2*tower.landing)/27;
      const x=tower.x+(tower.deckOut+.12)*Math.cos(angle),z=tower.z+(tower.deckOut+.12)*Math.sin(angle);
      cam.yaw=Math.atan2(x-cam.x,cam.z-z);cam.pitch=-.07;cam.mm=World.wide;
      const cap=World.flock(12).find(b=>b.id===23&&String(b.key).startsWith('rail-'));
      if(!cap)throw Error('no magpie on tower');
      capture('rail',12,x,tower.top+1.25,z,150,cap.key);
      aim('pass-166',15,420,'pass');
      const nest=Shushan.nests()[0];
      if(nest){
        move(0,nest.z+2);
        cam.mm=290;cam.pitch=Math.atan2(nest.y+.08-cam.y,Math.hypot(nest.x,2));cam.yaw=Math.atan2(nest.x,2);
        World.project();World.draw(15,World.flock(15),null,1,true);
        rows.push({name:'nest',seen:true,depth:Math.hypot(nest.x,2),image:World.field.renderer.domElement.toDataURL('image/jpeg',.95)});
      }
      const brood=Shushan.nests()[1];
      if(nest?.brood!=='eggs'||brood?.brood!=='young')throw Error('missing summer broods');
      move(brood.x+.22,brood.z+2.62);
      cam.y=brood.y+.72;cam.mm=144;
      cam.pitch=Math.atan2(brood.y+.135-cam.y,2.62);
      cam.yaw=Math.atan2(brood.x-.09-cam.x,cam.z-brood.z);
      for(const [t,stage] of [[2.22,'归巢'],[3,'守巢'],[4.07,'喂雏'],[7.72,'离巢'],[12,undefined],[28.07,'喂雏']]){
        const g=World.flock(t),parent=g.find(b=>b.key==='brood-1');
        if(parent?.stage!==stage)throw Error('brood clock '+t+' '+parent?.stage);
        if(stage==='喂雏'&&(!World.eyeVisible(parent,[parent])||
           Math.abs(parent.length-.285)>.001||
           Math.hypot(parent.rig.bill.x-brood.x+brood.radius-.153,
             parent.rig.bill.y-brood.y-.135,parent.rig.bill.z-brood.z)>.012))throw Error('feeding missed gape or AF');
        World.draw(t,g,parent?.key??null,1,true);
      }
      return rows;
    });
    for(const {name,id,seen,depth,stage,image} of rows){
      if(out)fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(image.split(',')[1],'base64'));
      console.log(name,id,seen,depth.toFixed(2),stage||'rest');
    }
    assert.deepEqual(errors,[]);
    assert.ok(rows.every(r=>r.seen),'in focus from the trail, gallery and both piers');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
