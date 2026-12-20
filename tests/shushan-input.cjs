// node tests/isolated.cjs tests/shushan-input.cjs http://127.0.0.1:PORT/ DIR [touch] [water|bay|lake] [shutter] [record] [solo] [audit]
// Observe only. Steering and walking use Chromium inputs, including on the stair.
const fs=require('node:fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
const [url,dir,...args]=process.argv.slice(2),touch=args.includes('touch'),only=args.find(a=>a==='bay'||a==='lake'),
  water=only||args.includes('water'),record=args.includes('record'),audit=args.includes('audit');
assert.equal(new URL(url).hostname,'127.0.0.1');
if(audit)assert.ok(only&&record&&args.includes('shutter'),'audit requires bay or lake, record and shutter');
fs.mkdirSync(dir,{recursive:true});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await chromium.launch(),p=await b.newPage({viewport:touch?{width:844,height:390}:{width:1280,height:720},
    isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  const c=await p.context().newCDPSession(p);
  const errors=[];
  let recording=false,meta,trace;
  p.on('pageerror',e=>errors.push(e.message));
  const shot=name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:90});
  try{
    await p.goto(url+'?season=summer'+(only?'':'&spot=ring'),{waitUntil:'domcontentloaded'});
    for(const id of ['[data-scene="4"]','#enterSite',...(args.includes('solo')?['[data-count="0"]']:[]),'#startGame'])await p[touch?'tap':'click'](id);
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&cam.place===4&&!dialog.open,null,{timeout:60000});
    if(only){
      const index=only==='bay'?2:7;
      for(const id of ['#minimap','#mapStops','[data-stop="'+index+'"]'])await p[touch?'tap':'click'](id);
      await require('./finish-ride.cjs')(p,index);
      await p.waitForFunction(i=>!dialog.open&&Math.abs(cam.x-Shushan.stations[i].x)<.1&&Math.abs(cam.z-Shushan.stations[i].z)<.1,index);
      await wait(250);
    }
    const {route,t,scale,w,h,stick,load}=await p.evaluate(()=>{
      const r=document.querySelector('#stick').getBoundingClientRect();
      return {route:Shushan.route,t:Shushan.tower,w:cam.w,h:cam.h,scale:World.scale(),
        stick:[r.x+r.width/2,r.y+r.height/2,r.width*.36],load:performance.now()};
    });
    trace=fs.openSync(dir+'/walk.ndjson','w');
    const version=await p.evaluate(()=>[cam.place,cam.season,document.documentElement.dataset.build||null]);
    assert.deepEqual(version.slice(0,2),[4,1]);
    console.log({version,load,stick,w,h,scale,t});
    let stage='start',moving=false;
    const read=async()=>{
      const a=await p.evaluate(()=>[performance.now(),cam.x,cam.z,cam.y-1.62,cam.yaw,cam.pitch,cam.walked,cam.blocked]);
      fs.writeSync(trace,JSON.stringify([stage,...a])+'\n');
      return a;
    };
    const finger=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:x==null?[]:[{x,y,id:1}]});
    async function stop(){
      if(moving)await (touch?finger('End'):p.keyboard.up('w'));
      moving=false;
    }
    async function look(yaw,pitch){
      await stop();
      await wait(135);
      for(let i=0;i<8;i++){
        const a=await read(),dx=wrap(yaw-a[4])*scale,dy=(pitch-a[5])*scale;
        if(Math.hypot(dx,dy)<6)break;
        const k=(touch?1:-1)*Math.min(1/(touch?1.55:1),w*.32/Math.abs(dx),h*.29/Math.abs(dy));
        if(touch){
          await finger('Start',w/2,h/2);await finger('Move',w/2+k*dx,h/2-k*dy);await finger('End');
        }else{
          await p.mouse.move(w/2,h/2);await p.mouse.down();await p.mouse.move(w/2+k*dx,h/2-k*dy,{steps:record?6:1});await p.mouse.up();
        }
      }
      await wait(100);
    }
    async function walk(name,pts,pitch=-.09){
      stage=name;
      const path=[];
      for(let i=1;i<pts.length;i++){
        const [x,z]=pts[i-1],dx=pts[i][0]-x,dz=pts[i][1]-z,n=Math.ceil(Math.hypot(dx,dz)/.22);
        for(let j=0;j<n;j++)path.push([x+dx*j/n,z+dz*j/n]);
      }
      path.push(pts.at(-1));
      let i=0,last=-1,since=Date.now(),mx=w/2,my=h/2,drag=false;
      const endDrag=async()=>{if(drag)await p.mouse.up();drag=false};
      for(;;){
        const [,x,z,y,yaw,el,d]=await read();
        const dist=([a,b])=>Math.hypot(a-x,b-z);
        if(dist(path.at(-1))<.31&&i>=path.length-10)break;
        while(i<path.length-1&&dist(path[i])<.9)i++;
        if(i!==last){since=Date.now();last=i}
        if(Date.now()-since>6500)throw Error('stuck '+JSON.stringify({name,x,z,y,yaw,d,target:path[i],i}));
        const [u,v]=path[i],angle=Math.atan2(u-x,z-v),err=wrap(angle-yaw);
        if(Math.abs(err)>(touch?.53:.47)||Math.abs(el-pitch)>.07){
          await endDrag();await look(angle,pitch);continue;
        }
        if(touch){
          const [a,b,r]=stick;
          await finger(moving?'Move':'Start',a+r*Math.sin(err),b-r*Math.cos(err));
        }else{
          if(Math.abs(err)*scale>5){
            if(mx-err*scale<w*.12||mx-err*scale>w*.88)await endDrag();
            if(!drag){mx=w/2;await p.mouse.move(mx,my);await p.mouse.down();drag=true}
            mx-=err*scale;await p.mouse.move(mx,my);
          }
          if(!moving)await p.keyboard.down('w');
        }
        moving=true;
        await wait(touch?34:48);
      }
      await stop();await endDrag();await wait(260);
      console.log(stage,(await read()).slice(0,7).map(n=>+n.toFixed(2)));await shot(name);
    }
    if(record){
      const size=touch?{width:w,height:h}:{width:960,height:540};
      await p.screencast.start({path:dir+'/walk.webm',size});
      recording=true;
      const origin=await p.evaluate(()=>{
        const start=performance.now();
        const data=window.observations=[];
        const sample=()=>data.push([performance.now()-start,cam.x,cam.z,cam.y-1.62,cam.yaw,cam.pitch,cam.walked,
          cam.mm,cam.blocked,photos.length,photos[0]?.bird,photos[0]?.score,
          group.filter(b=>b.visible&&Wildlife.duck(b.id)).map(b=>[b.id,b.x,b.y,b.z,b.mode,World.eyeVisible(b,group),b.sw,b.cx,b.sy])]);
        sample();setInterval(sample,70);
        return {start,epoch:performance.timeOrigin+start};
      });
      meta={version,origin,solo:args.includes('solo'),touch,w,h,size,station:only==='bay'?2:only==='lake'?7:0,browser:b.version(),
        columns:['ms','x','z','floorY','yaw','pitch','walked','mm','blocked','photos','species','score','ducks'],
        ducks:['id','x','y','z','mode','eyeVisible','width','centerX','topY']};
    }
    if(audit)await p.evaluate(()=>{
      // Observe manual input before its handler and the actual exposure signal
      // after shoot() has re-tested the mask. Never steer the camera or AF here.
      const events=window.shutterAudit=[];
      function observe(event){
        if(!hold||travel)return;
        const duck=group.find(b=>b.visible&&b.id===57),[x,y]=World.sight();
        events.push({event,at:performance.now(),clock,lock,acquire,progress,mm:cam.mm,frame:cam.frame,
          sight:[x,y],position:[cam.x,cam.z],direction:[cam.yaw,cam.pitch],label:$('focusState').textContent,
          bird:duck&&{key:duck.key,mode:duck.mode,eye:World.eyeVisible(duck,group),hit:World.onBird(duck,x,y),
            xyz:[duck.x,duck.y,duck.z],rect:[duck.left,duck.sy,duck.sw,duck.sh],flip:duck.flip}});
      }
      window.addEventListener('mousedown',e=>{if(e.button===0)observe('mouse')},true);
      window.addEventListener('pointerdown',e=>{if(e.target.closest('#shutter'))observe('touch')},true);
      new MutationObserver(()=>observe('flash')).observe($('flash'),{attributes:true,attributeFilter:['class']});
      function frame(){observe('frame');requestAnimationFrame(frame)}
      requestAnimationFrame(frame);
    });
    await shot('entry');
    if(record)await wait(3100);
    if(water){
      const bay=[[0,16],[0,11],[11.75,11]],south=route.slice(route.findIndex(([x,z])=>x===-18&&z===50)).reverse();
      south.unshift([0,16]);south.push([-18,54],[-20,82],[-20,88]);
      for(let k=0;k<(only?1:2);k++){
        for(const [name,way,yaw] of [['bay',bay,1.57],['lake',south,Math.PI]]){
          if(only&&name!==only)continue;
          if(!(audit&&name==='bay'))await walk(name+k,only?(name==='bay'?[[11.75,11],[11.75,9]]:[[-20,82],[-20,88]]):way);
          await look(yaw,-.12);
          const observed=[];
          for(let j=0;j<=10;j++){
            await read();
            observed.push(await p.evaluate(()=>({
              at:performance.now(),xyz:[cam.x,cam.y,cam.z],yaw:cam.yaw,pitch:cam.pitch,
              birds:group.filter(b=>b.visible&&Wildlife.duck(b.id)).map(b=>({
                id:b.id,x:b.x,y:b.y,z:b.z,mode:b.mode,visible:World.eyeVisible(b,group),px:b.sw,
                eye:[b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]]
              }))
            })));
            await shot(name+k+'-'+j);await wait(900);
          }
          fs.writeFileSync(dir+'/'+name+k+'.json',JSON.stringify(observed,null,2));
          console.log(name,k,observed.map(o=>o.birds.filter(b=>b.visible).length));
          if(args.includes('shutter'))for(let take=0;take<(audit?6:1);take++){
            const prefix=name+k+(audit?'-take'+take:'');
            if(take){await look(yaw,-.12);await wait(1250)}
            const pt=await p.evaluate(()=>{
              const b=group.find(b=>b.visible&&b.id===57&&World.eyeVisible(b,group));
              return b?[b.left+b.sw*b.eye[0],b.sy+b.sh*b.eye[1]]:null;
            });
            if(pt){
              const [x,y]=pt;
              if(touch)await finger('Start',x,y);
              else{await p.mouse.move(x,y);await p.mouse.down({button:'right'})}
              await wait(touch?770:515);
              let u=x,v=y;
              for(let n=0;n<75;n++){
                const aim=await p.evaluate(()=>{
                  const b=group.find(b=>b.visible&&b.id===57);
                  if(!b)return null;
                  if(lock===b.key)return 'locked';
                  if(acquire===b.key||travel)return [0,0];
                  return [b.cx-cam.w/2,b.sy+b.sh*.61-cam.h/2];
                });
                if(!aim||aim==='locked')break;
                if(Math.hypot(...aim)>2){
                  u=Math.max(6,Math.min(w-6,u+aim[0]));
                  v=Math.max(6,Math.min(h-6,v+aim[1]));
                  if(touch)await finger('Move',u,v);else await p.mouse.move(u,v);
                }
                await wait(70);
              }
              await shot(prefix+'-focus');
              if(touch){
                const r=await p.locator('#shutter').boundingBox();
                await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:u,y:v},{id:2,x:r.x+r.width/2,y:r.y+r.height/2}]});
              }else{await p.mouse.down({button:'left'});await p.mouse.up({button:'left'})}
              await wait(115);
              if(touch)await finger('End');else await p.mouse.up({button:'right'});
              await wait(750);await shot(prefix+'-shutter');
              console.log('shutter',name,k,await p.evaluate(()=>photos.map(f=>[f.bird,f.score])));
            }
          }
          if(!only&&(k===0||name==='bay'))await walk('back'+name+k,[...way].reverse());
        }
      }
    }else{
      const road=route.slice(0,route.findIndex(([x,z])=>x===-48&&z===0)+1);
      assert.ok(road.length>1,'missing summit');
      const old=road.length<200;
      const pts=old?[0,52,102,125,road.length-1]:[0,Math.round(road.length*.205),Math.round(road.length*.48),Math.round(road.length*.72),road.length-1];
      await look(-1.65,.49);await shot('foot');
      for(let k=1;k<pts.length;k++)await walk('up'+k,road.slice(pts[k-1],pts[k]+1),old?.16:0);
      const polar=(a,r=t.mid)=>[t.x+Math.cos(t.start+a)*r,t.z+Math.sin(t.start+a)*r];
      const approach=[road.at(-1),[-48,-5],[-50,-6.5],[-55,-6.24],polar(-.045)];
      const steps=Array.from({length:70},(_,i)=>polar(t.turn*i/69));
      const gallery=[steps.at(-1),polar(t.turn+.015,3.65)];
      await look(-1.1,.75);await shot('tower');
      await walk('approach',approach,0);
      await walk('stair',steps,.25);await walk('gallery',gallery);
      assert.ok(Math.abs((await read())[3]-t.top)<.01,'missed top platform');
      await look(1.57,-.33);await shot('view');
      await walk('exit',gallery.reverse());await walk('descent',steps.reverse(),-.48);
      assert.ok(Math.abs((await read())[3]-t.base)<(old?.25:.01),'missed bottom landing');
      await walk('return',approach.reverse());
      await walk('down',road.reverse(),old?-.42:-.18);
      const [,x,z]=await read();
      assert.ok(Math.hypot(x,z-16)<.5,'missed return to station 0');
    }
    if(record)await wait(2700);
    assert.deepEqual(errors,[]);
  }catch(e){console.error(errors);await shot('fail');throw e}finally{
    try{
      if(recording){
        const end=await p.evaluate(()=>performance.now());
        await p.screencast.stop();
        const data=await p.evaluate(()=>window.observations);
        // Capture the same start clock for a human-readable projection.
        const route=fs.readFileSync(dir+'/walk.ndjson','utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
        const csv=['sec,stage,x,z,ground_y,yaw_deg,pitch_deg,walked_m,mm,blocked,photo_count,species,score,duck_x,duck_z,duck_mode,duck_eye_visible,duck_width_px,grebe_x,grebe_z,grebe_mode,grebe_eye_visible,grebe_width_px'];
        const f=(n,p=2)=>+n.toFixed(p);
        let step=-1;
        for(const [t,x,z,y,yaw,pitch,s,mm,blocked,n,id,score,ducks] of data){
          while(route[step+1]?.[1]-meta.origin.start<=t)step++;
          const bird=species=>{
            const d=ducks.find(b=>b[0]===species);
            return d?[f(d[1],3),f(d[3],3),d[4],d[5],f(d[6])]:Array(5).fill('');
          };
          csv.push([f(t/1000,3),route[step]?.[0]??'entry',f(x,3),f(z,3),f(y,3),
            f((yaw*180/Math.PI+360)%360),f(pitch*180/Math.PI),f(s,3),f(mm),blocked,n,id,score,...bird(57),...bird(60)].join(','));
        }
        fs.writeFileSync(dir+'/timeline.csv',csv.join('\n')+'\n');
        fs.writeFileSync(dir+'/track.json',JSON.stringify({...meta,end,data}));
        console.log('Recorded seconds',(end-meta.origin.start)/1000);
      }
      if(audit){
        const events=await p.evaluate(()=>window.shutterAudit);
        fs.writeFileSync(dir+'/shutter.json',JSON.stringify(events));
      }
      if(args.includes('shutter')){
        const album=await p.evaluate(async()=>(await BirdAlbum.list()).map(({src,bird,score,time,mm})=>({src,bird,score,time,mm})));
        for(const [i,photo] of album.entries()){
          const [type,data]=photo.src.split(',');
          console.log(type,photo.bird,photo.score);
          fs.writeFileSync(dir+'/photo-'+i+'.'+type.split(/[;/]/)[1],Buffer.from(data,'base64'));
          delete photo.src;
        }
        fs.writeFileSync(dir+'/album.json',JSON.stringify(album));
      }
    }finally{
      if(trace!==undefined)fs.closeSync(trace);
      await b.close();
    }
  }
})().catch(e=>{console.error(e);process.exitCode=1});
