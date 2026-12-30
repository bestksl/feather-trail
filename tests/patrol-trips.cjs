// Mixed transport. Drive with real step/controller logic at a fixed tick;
// only the initial selection of an unobstructed test road is staged.
'use strict';
const assert=require('node:assert/strict');
module.exports=async({p,tap,select,open,completed,record,state,mark,wait})=>{
  await select(2,'green');
  await tap('#taskPlay');
  await p.evaluate(()=>Waypoint.mark(Beiyan.plan.stations[2]));
  await tap('#navAuto');
  await p.waitForFunction(()=>!!FieldDrive.trip,null,{timeout:30000});
  const travelled=await p.evaluate(()=>{
    for(let i=0;i<4500&&FieldDrive.cruise;i++)advance(.04,performance.now());
    return cam.walked;
  });
  await wait(350);
  console.log('riding',travelled,(await state()).rows);
  assert.ok(travelled>=300);
  if(await p.evaluate(()=>!!cam.ride))await tap('#tripWalk');
  await open();await completed('green');await tap('#seeTask');
  await select(2,'slow');await tap('#taskCar');await tap('[data-car=wrc]');
  // Find a 22 m stretch with no hazards in either direction.
  const road=await p.evaluate(()=>{
    for(const station of Beiyan.plan.stations){
      for(let i=0;i<48;i++){
        const yaw=i*Math.PI/24;
        let ok=true;
        for(let j=-11;j<=11;j++){
          const x=station.x+Math.sin(yaw)*j,z=station.z-Math.cos(yaw)*j;
          if(!RallyField.road(x,z)||!RallyField.clear(x,z,yaw)){ok=false;break}
        }
        if(ok){
          spawnPhotoView({...station,yaw,pitch:0});World.project();
          return [station.name,cam.x,cam.z,cam.yaw];
        }
      }
    }
  });
  console.log('safe stretch',road);assert.ok(road);
  await tap('#mountCar');await tap('#ecoAgree');await tap('#ecoSign');
  await p.waitForFunction(()=>cam.ride?.kind==='wrc');
  const data=await p.evaluate(()=>{
    const {x,z,yaw}=cam;
    let forward=true,peak=0,dirt=false;
    for(let i=0;i<5400;i++){
      const along=(cam.x-x)*Math.sin(yaw)-(cam.z-z)*Math.cos(yaw);
      if(along>6.5)forward=false;
      if(along< -6.5)forward=true;
      const speed=FieldDrive.rally.speed,direction=forward?1:-1;
      pad.y=speed*direction<4?-direction:0;
      clock+=.02;
      advance(.02,performance.now());
      if(!FieldDrive.rally)throw Error('lost car');
      peak=Math.max(peak,Math.abs(FieldDrive.rally.speed)*3.6);
      dirt||=FieldDrive.rally.dirt;
      if(i%50===0&&JSON.parse(localStorage.getItem(FieldAccount.key(Rescue.patrolSlot))).rows.slow?.done)break;
    }
    pad.y=0;FieldDrive.brake();
    return {peak,x,z,yaw,dirt,blocked:cam.blocked,where:[cam.x,cam.z]};
  });
  console.log('rally',data,(await state()).rows);
  assert.ok(!data.dirt&&data.peak<30);
  await tap('#tripWalk');await open();await completed('slow');
  await record('13-slow');await tap('#seeTask');
  await select(2,'ferry');await mark(6,'中庙码头');
  await tap('#taskFerry');await tap('[data-ship="1"]');await tap('[data-sail="0"]');
  await p.waitForFunction(()=>!!Ferry.voyage);
  assert.equal((await state()).rows.ferry,undefined);
  const sailed=await p.evaluate(()=>{
    const v=Ferry.voyage;
    for(let i=0;i<5000&&!v.done;i++)Ferry.step(.05);
    return [v.done,v.time,v.length];
  });
  console.log('voyage',sailed);
  assert.ok(sailed[0]);
  assert.equal((await state()).rows.ferry,undefined);
  await tap('#ferryPause');await wait(450);
  assert.equal((await state()).rows.ferry.from,0);
  await open();await completed('ferry');await record('14-delivered');
  console.log('PASS motorbike, WRC slow drive and arrival with real boat physics');
};
