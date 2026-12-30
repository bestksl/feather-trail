// python3 tests/loopback.py tests/rally-drive.cjs
// Touch the real controls. Run movement at a fixed cadence so the bridge,
// skid and shift checks do not depend on the host display refresh rate.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch({args:['--mute-audio']});
  const errors=[],origin=process.argv[2];
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  try{
    const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/Shader Error|GL_INVALID|VALIDATE_STATUS|CONTEXT_LOST/.test(m.text()))errors.push(m.text().slice(0,225))});
    let downloads=0;
    p.on('request',r=>{if(r.url().includes('rally.m4a'))downloads++});
    await p.addInitScript(()=>{
      localStorage.setItem('xy:activityOff','1');
      const raf=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=f=>raf(t=>{
        if(f.name==='render'&&typeof ready!=='undefined'&&ready&&!dialog.open)return;
        f(t);
      });
      window.sounds={starts:0,playing:0,loops:0,rates:[]};
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(Math.abs(this.buffer?.duration-5.5)<.045){
          if(this.loop){
            sounds.playing++;sounds.loops++;
            sounds.context=this.context;
            sounds.rates.push(this.playbackRate);
            this.addEventListener('ended',()=>sounds.playing--);
          }else if(args[1]<.11)sounds.starts++;
        }
        return start.apply(this,args);
      };
    });
    await p.goto(origin+'?map=beiyanhu&season=summer',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:45000});
    await p.evaluate(()=>setAudio(true));
    const tap=selector=>p.tap(selector,{timeout:7000});
    await tap('#motor');
    assert.equal(downloads,0);
    assert.ok(await p.isHidden('#rallyOptions'));
    await tap('[data-car=wrc]');
    assert.equal(await p.locator('[data-rally]').count(),3);
    assert.equal(await p.locator('[data-paint]').count(),5);
    const preview=()=>p.getAttribute('[data-car=wrc] img','src');
    const first=await preview();
    await tap('[data-rally=c3]');
    assert.equal(await p.evaluate(()=>RallyPaint.active.key),'c3-red');
    assert.ok((await preview())!==first);
    await tap('[data-rally=yaris]');
    await tap('[data-paint=orange]');
    assert.equal(await p.evaluate(()=>RallyPaint.active.key),'yaris-orange');
    await tap('#close');await tap('#motor');await tap('[data-car=wrc]');
    assert.equal(await p.getAttribute('[data-paint=orange]','aria-pressed'),'true');
    await tap('[data-rally=a3]');
    assert.equal(await p.evaluate(()=>RallyPaint.active.key),'a3-pearl');
    assert.equal(await p.evaluate(()=>$('panel').scrollHeight-$('panel').clientHeight),0);
    await tap('#mountCar');
    await tap('#ecoAgree');await tap('#ecoSign');
    await p.waitForFunction(()=>cam.ride?.kind==='wrc'&&sounds.playing===3);
    assert.equal(downloads,1);
    assert.equal(await p.evaluate(()=>sounds.starts),1);
    const cdp=await p.context().newCDPSession(p);
    const point=async(selector,id)=>{
      const a=await p.locator(selector).boundingBox();
      assert.ok(a?.width>=42&&a.height>=42);
      return {x:a.x+a.width*.5,y:a.y+a.height*.5,id};
    };
    const gas=await point('#rallygas',1),stick=await point('#stick',2);
    const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:points});
    const move=n=>p.evaluate(n=>{
      for(let i=0;i<n;i++){clock+=1/60;advance(1/60,performance.now())}
      group=World.flock(clock,approachHint);World.draw(clock,group,null);
      const r=FieldDrive.rally,world=World.field.scene;
      const fx=world.getObjectByName('Rear tyre spray');
      const car=world.getObjectByName('Vehicle-wrc');
      return {x:cam.x,z:cam.z,kmh:r.speed*3.6,gear:r.gear,slip:r.slip,slide:r.slide,
        load:r.load,dirt:r.dirt,blocked:cam.blocked,edge:r.edge,count:fx?.geometry.instanceCount,
        draws:car.children.length,y:car.position.y-World.footing(cam.x,cam.z)};
    },n);
    assert.equal((await move(1)).draws,3);
    assert.equal(await p.evaluate(()=>World.field.scene.getObjectByName('Vehicle-wrc').userData.rallyFinish),'a3-pearl');
    await touch('Start',gas);
    const bridge=await move(80);
    assert.ok(bridge.kmh>29&&!bridge.dirt&&!bridge.blocked&&bridge.count===0);
    assert.ok(Math.abs(bridge.y)<.08);
    // The first bridge ends at a T junction. Holding the pedal must leave
    // the whole tyre footprint on the dam, even after a second at the kerb.
    const edge=await move(85);
    assert.ok(edge.blocked&&edge.edge===1&&edge.kmh===0&&!edge.dirt,JSON.stringify(edge));
    assert.match(await p.innerText('#ecoLimit'),/路沿.*倒车/);
    const held=await move(60);
    assert.deepEqual([held.x,held.z,held.kmh,held.blocked],[edge.x,edge.z,0,true]);
    assert.ok(await p.evaluate(()=>RallyField.clear(cam.x,cam.z,cam.yaw)&&!ForestPass.read().stop));
    await touch('Cancel');
    // Exercise the full slide at the wide junction on the north road.
    await p.evaluate(()=>{
      FieldDrive.brake();
      Object.assign(cam,{x:-156.3,z:-1984.3,yaw:0});
      cam.y=World.footing(cam.x,cam.z)+1.62;
    });
    await touch('Start',gas);
    const run=await move(165);
    assert.ok(run.kmh>63&&run.gear===2&&!run.dirt&&!run.blocked,JSON.stringify(run));
    await touch('Start',gas,stick);
    await touch('Move',gas,{...stick,x:stick.x+52});
    const drift=await move(42);
    assert.ok(drift.slip>.32&&drift.slide>.7&&drift.count>5&&drift.count<=49,JSON.stringify(drift));
    // CDP expects the released finger here. Keep the throttle depressed.
    await touch('End',stick);
    const out=await move(28);
    assert.ok(Math.abs(out.slip)<.115&&out.load>.8,JSON.stringify({drift,out}));
    await touch('Cancel');
    assert.ok((await move(20)).load<.05);
    await tap('#tripBrake');
    await tap('#rallyGear');
    assert.ok(await p.isVisible('#rallyShift'));
    await tap('#rallyShiftUp');
    assert.equal((await move(1)).gear,2);
    await tap('#rallyGear');
    assert.ok(await p.isHidden('#rallyShift'));
    await tap('#minimap');
    assert.ok(await p.isVisible('#walkMap'));
    assert.ok(await p.isHidden('#rallyPads'));
    await tap('#mapClose');
    assert.ok(await p.isVisible('#rallyPads'));
    const straight=await p.evaluate(()=>{
      FieldDrive.brake();
      Object.assign(cam,{x:-152.1,z:-1010,yaw:-.0054});
      const r=FieldDrive.rally,gears=new Set();
      let blocked=false;
      for(let i=0;i<960;i++){
        FieldDrive.step(0,1,1/60);
        gears.add(r.gear);
        if(cam.blocked){blocked=true;break}
      }
      return {gears:[...gears],blocked,v:r.speed*3.6,z:cam.z};
    });
    assert.deepEqual(straight.gears,[1,2,3,4,5,6]);
    assert.ok(straight.v>175&&!straight.blocked);
    // Follow the playback rate of the actual high-rev loop while coasting
    // in sixth. Pull away again without a fresh ignition or a new buffer.
    // move() advances simulation in batches, but Web Audio runs in real
    // time. Allow a full mixer update and its pitch ramp at each endpoint.
    const highRate=async()=>{
      const now=await p.evaluate(()=>sounds.context.currentTime);
      await p.waitForFunction(t=>sounds.context.currentTime>=t,now+.045);
      await p.evaluate(()=>BirdSound.motorTick(FieldDrive.rally));
      await p.waitForFunction(t=>sounds.context.currentTime>=t,now+.22);
      return p.evaluate(()=>sounds.rates[2].value);
    };
    const pull=await highRate();
    assert.ok(pull>1.2);
    const coast=await move(144);
    assert.ok(!coast.blocked&&coast.gear===6&&coast.kmh<straight.v-18&&coast.kmh>140);
    assert.ok(coast.y>.052&&coast.y<.09);
    const lifted=await highRate();
    assert.ok(lifted<pull-.13,JSON.stringify({pull,lifted}));
    await touch('Start',gas);
    const again=await move(70);
    assert.ok(!again.blocked&&again.kmh>coast.kmh&&again.load>.9);
    assert.ok(await highRate()>lifted+.08);
    await touch('End',gas);
    // Gameplay freezes in help. No further calls to move() or FieldDrive.step
    // should be necessary for the high-RPM layer and dashboard to settle.
    await tap('#help');
    await p.waitForFunction(()=>dialog.open&&sounds.rates[2].value<.58&&sounds.rates[0].value<1.05);
    assert.equal(await p.evaluate(()=>FieldDrive.rally.rpm),1480);
    assert.equal(await p.textContent('#rallySpeed'),'0');
    await tap('#close');
    assert.equal(await p.evaluate(()=>sounds.starts),1);
    const bank=await p.evaluate(()=>{
      FieldDrive.brake();const r=FieldDrive.rally;
      Object.assign(cam,{x:-306,z:348,yaw:.62});r.gear=6;r.speed=53;
      for(let i=0;i<3&&!cam.blocked;i++)FieldDrive.step(0,1,.08);
      return [cam.blocked,r.speed,RallyField.clear(cam.x,cam.z,cam.yaw)];
    });
    assert.deepEqual(bank,[true,0,true]);
    const brake=await point('#rallybrake',4);
    await touch('Start',brake);
    const reverse=await move(38);
    assert.ok(reverse.kmh<0&&reverse.gear===0);
    await touch('End');
    await p.evaluate(()=>setAudio(false));
    await p.waitForFunction(()=>!sounds.playing);
    await p.evaluate(()=>setAudio(true));
    await move(2);
    await p.waitForFunction(()=>sounds.playing===3);
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
    assert.equal((await move(2)).kmh,0);
    await tap('#tripWalk');
    await p.waitForFunction(()=>!cam.ride&&!sounds.playing);
    assert.deepEqual(await p.evaluate(()=>[sounds.starts,sounds.loops,FieldDrive.rally,
      !!World.field.scene.getObjectByName('Rear tyre spray')]),[1,6,null,false]);
    assert.equal(downloads,1);
    assert.deepEqual(errors,[]);
    console.log('PASS tap to ignite, dual touch, bridge to kerb, drift and recovery, six gears, bank, reverse, mute and cleanup',straight);
  }finally{await browser.close()}
})();
