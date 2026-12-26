// Real curve and walking index. Dense sampling here only, never in the frame loop.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['catalog','wildlife','parkroute'].map(n=>fs.readFileSync(path.join(__dirname,'../web/'+n+'.js'),'utf8')).join('\n');
const seats=Array.from({length:16},(_,i)=>[2*i,1,15]);
const {Wildlife,ParkRoute}=vm.runInNewContext(source+'\n({Wildlife,ParkRoute})',{
  Shushan:{spots:()=>seats},Trail:{perches:()=>seats}
});
let queries=0,lookups=0;
const ridge=(x,z)=>3.6*Math.exp(-x*x*.46);
function fly(obstacles,floor=()=>0,options={},id=4){
  const from=[-6,.82,0],to=[6,.82,0];
  ParkRoute.reset(obstacles);
  Wildlife.reset(4,false,1,[],null,[],{
    someInBox(...args){queries++;return ParkRoute.someInBox(...args)},
    floor(x,z){lookups++;return floor(x,z)}
  });
  const trip={from,to,type:'flight',start:0,duration:1,height:.78,bend:0,rate:5,...options};
  const a={at:trip.from,id,phase:Math.PI-5,face:1,landed:0,look:10,span:1,trip};
  const at=t=>Wildlife.sample(id,t,a);
  const first=at(0),cost=queries+lookups;
  const points=Array.from({length:601},(_,i)=>at(i/600)),last=at(1);
  const distance=(p,q)=>Math.hypot(p.x-q[0],p.y-q[1],p.z-q[2]);
  assert.ok(distance(first,trip.from)<1e-6&&distance(last,trip.to)<1e-6);
  assert.deepEqual(at(.5),points[300]);
  assert.equal(queries+lookups,cost,'repeat samples must not survey the scene again');
  assert.ok(points.every(p=>Number.isFinite(p.y)&&p.y>=floor(p.x,p.z)-.01));
  for(const o of obstacles)assert.ok(points.every(p=>p.y>o.top||Math.hypot(p.x-o.x,p.z-o.z)>o.r+.06),'intersected trunk');
  return points;
}
const original=fly([]);
const low=fly([],()=>0,{},0);
assert.ok(Math.max(...low.map(p=>p.y))<2,'kingfisher lost low flight');
const trunk={x:-.41,z:0,r:.14,top:12};
const detour=fly([trunk]);
assert.ok(Math.max(...detour.map(p=>Math.abs(p.z)))>1);
assert.ok(Math.max(...detour.map(p=>p.y))<2.5);
assert.deepEqual(fly([{...trunk,z:8}]),original);
fly([],ridge);
fly(Array.from({length:13},(_,i)=>({x:0,z:i-6,r:.62,top:4.8})));
fly([{x:0,z:-3,r:.22,top:6}],()=>0,{from:[-3,1,0],to:[3,1,0],
  pass:{cx:0,cz:0,yaw:-Math.PI/2,sweep:Math.PI,r:3,end:3,bow:0}});
ParkRoute.reset([{x:0,z:0,r:8,top:15}]);
const blocked={type:'flight',from:[-10,1,0],to:[10,1,0],height:1,rate:5,duration:1,bend:0};
assert.equal(Wildlife.flightAllowed({id:4,phase:1},blocked),false);
console.log('PASS swept trunks, rising slopes, crest, arc, low skim and repeated exact AF/landing samples',{queries,lookups});
