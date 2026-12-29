// /usr/bin/python3 tests/loopback.py tests/field-metres.cjs
// Fixed survey probes exercise real listener, cue and passenger controls.
'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--mute-audio']});
  try{
    for(const [map,version,place,scale] of [
      ['shushan',5,4,.75],['night',5,5,.75],['beiyanhu',5,8,1],['shushan',4,4,1]
    ]){
      const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      await p.goto(process.argv[2]+'?map='+map+'&v='+version+'&season=summer',{waitUntil:'domcontentloaded'});
      await p.waitForFunction(()=>typeof ready!=='undefined'&&ready&&!dialog.open,null,{timeout:60000});
      const result=await p.evaluate(scale=>{
        const probe=d=>({id:4,key:'survey',x:cam.x+d*scale,y:cam.y,z:cam.z});
        const b=probe(40),previous=group;
        group=[b];CallTrail.reset();CallTrail.heard(b.id,b.key,2);drawOptions();
        const label=$('lockSong').getAttribute('aria-label');
        listenTo(b);
        const hint=$('callCueText').textContent;
        const edge=[60,60.01,79].map(n=>CallTrail.local(probe(n)));
        const tracked=CallTrail.cue([probe(72)],clock)?.range;
        const released=!CallTrail.cue([probe(72.01)],clock)&&!CallTrail.active();
        group=previous;CallTrail.reset();drawCaller();
        const slope=World.bearing(cam.x+24*scale,cam.y+32*scale,cam.z);
        let seats=[],room;
        if(cam.place===4||cam.place===5){
          panel('搭乘','', '<div id="rideOptions"></div>','garagePanel');
          const self={id:1,team:0},driver={id:2,driver:2,team:0,kind:'bike',name:'同伴',z:cam.z};
          const board=dx=>{
            driver.x=cam.x+dx;FieldDrive.receive([self,driver],self);
            const button=$('rideOptions').firstElementChild;
            return [button.disabled,button.textContent];
          };
          seats=[4,7.99,8,8.01].map(d=>board(d*scale));
          // A real room switches to the server's compact, unscaled map.
          // Use its normal proxy without connecting to a public room.
          const saved=Object.getOwnPropertyDescriptor(LiveRoom,'self');
          Object.defineProperty(LiveRoom,'self',{get:()=>self});
          try{room=[World.metres(8),board(7.99)[0],board(8)[0]]}
          finally{Object.defineProperty(LiveRoom,'self',saved)}
          dialog.close();
        }
        return {site:cam.place,scale:ParkRoute.units(cam.place),label,hint,edge,tracked,released,range:slope.range,seats,room};
      },scale);
      assert.equal(result.site,place);assert.equal(result.scale,scale);
      assert.match(result.label,/40米/);assert.match(result.hint,/40 米$/);
      assert.deepEqual(result.edge,[true,false,false]);
      assert.ok(Math.abs(result.tracked-72)<1e-6&&result.released);
      assert.ok(Math.abs(result.range-40)<1e-6);
      if(place!==8){
        assert.deepEqual(result.seats.map(row=>row[0]),[false,false,true,true]);
        assert.match(result.seats[0][1],/4 m$/);
        assert.deepEqual(result.room,[8,false,true]);
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',map,version,result);
      await p.close();
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
