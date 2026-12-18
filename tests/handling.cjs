const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const input=vm.runInNewContext(fs.readFileSync(__dirname+'/../web/handling.js','utf8')+'\nHandling');
const near=(x,y,tol=1e-5)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
near(input.stick(.09),0);near(input.stick(.09001),0);
near(input.stick(1.2),1);
near(input.stick(.5),.4,.01);
for(let i=0;i<=110;i++)assert.ok(input.stick(i/100)<=input.stick((i+1)/100));
near(input.drag(.4,8),input.drag(2,40));
near(input.drag(4,75),.84);
assert.ok(input.drag(1,30)<input.drag(20,30));
near(input.drag(2,40,800),input.drag(2,40,180));
near(input.drag(15,10,800),input.drag(30,20,800));
assert.ok(input.drag(30,20,800)>input.drag(30,20,380));
assert.ok(input.drag(50,10,3000)<1.8);
assert.ok(input.focusSeconds(380)<.4&&input.focusSeconds(800)<.51);
for(const hz of [15,30,60,90,120,144]){
  const rig={vx:0,vy:0},dt=1/hz;
  let distance=0,coast=0,pan=0;
  for(let i=0;i<hz;i++){
    distance+=3.05*dt*Math.hypot(...input.walk(rig,1,1,dt,false));
    pan=input.motion(pan,420*dt,dt);
  }
  for(let i=0;i<hz;i++)coast+=3.05*dt*Math.hypot(...input.walk(rig,0,0,dt,false));
  near(distance,3.05*(1-1/26),.0002);
  near(coast,3.05/46,.0002);
  near(pan,30,.0001);
  assert.equal(rig.vx,0);assert.equal(rig.vy,0);
  input.walk(rig,1,0,dt,true);
  near(input.walk(rig,0,0,dt,true)[0],0);
}
console.log('PASS radial stick, fine aim and 15–144 Hz movement, braking and AF motion');
